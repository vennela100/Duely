import React, { useMemo, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { Colors, Spacing, Typography } from '@/constants/theme';
import { formatINR } from '@/utils/format';

export interface CashFlowPoint {
  label: string;
  received: number;
  given: number;
}

export interface CashFlowChartProps {
  data: CashFlowPoint[];
  height?: number;
  receivedLabel: string;
  givenLabel: string;
}

const PAD_L = 48;
const PAD_R = 8;
const PAD_T = 12;
const PAD_B = 28;
const TICKS = 4;

const shortINR = (n: number): string => {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(n % 1e7 === 0 ? 0 : 1)}Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(n % 1e5 === 0 ? 0 : 1)}L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(n % 1e3 === 0 ? 0 : 1)}k`;
  return `₹${Math.round(n)}`;
};

// Round axis max up so the TICKS gridlines land on friendly numbers.
const niceMax = (v: number): number => {
  if (v <= 0) return 100 * TICKS;
  const raw = v / TICKS;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * pow * TICKS;
};

// Money in (green) vs money out (red) per day/month, side by side.
// Tap a bar group to see its exact amounts.
export function CashFlowChart({ data, height = 230, receivedLabel, givenLabel }: CashFlowChartProps) {
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w && w !== width) setWidth(w);
  };

  const max = useMemo(
    () => niceMax(Math.max(0, ...data.map((d) => Math.max(d.received, d.given)))),
    [data],
  );
  const plotW = Math.max(width - PAD_L - PAD_R, 1);
  const plotH = height - PAD_T - PAD_B;
  const n = Math.max(data.length, 1);
  const groupW = plotW / n;
  const barW = Math.max(Math.min(groupW * 0.36, 16), 1.5);
  const labelEvery = Math.max(1, Math.ceil(data.length / 7));
  const yOf = (v: number) => PAD_T + plotH - (v / max) * plotH;

  const sel = selected !== null ? data[selected] : undefined;

  return (
    <View>
      {/* Legend, or the tapped bar's details */}
      <View style={styles.legend}>
        {sel ? (
          <Text style={styles.legendText}>
            <Text style={styles.legendStrong}>{sel.label}</Text>
            {'   '}
            <Text style={{ color: Colors.amountPositive }}>{receivedLabel} {formatINR(sel.received)}</Text>
            {'   '}
            <Text style={{ color: Colors.amountNegative }}>{givenLabel} {formatINR(sel.given)}</Text>
          </Text>
        ) : (
          <>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: Colors.amountPositive }]} />
              <Text style={styles.legendText}>{receivedLabel}</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: Colors.amountNegative }]} />
              <Text style={styles.legendText}>{givenLabel}</Text>
            </View>
          </>
        )}
      </View>

      <View onLayout={onLayout} style={styles.wrap}>
        {width > 0 ? (
          <Svg width={width} height={height}>
            {/* gridlines + y-axis amounts */}
            {Array.from({ length: TICKS + 1 }).map((_, i) => {
              const val = (max / TICKS) * i;
              const y = yOf(val);
              return (
                <React.Fragment key={i}>
                  <Line
                    x1={PAD_L}
                    x2={width - PAD_R}
                    y1={y}
                    y2={y}
                    stroke={i === 0 ? Colors.border : Colors.borderLight}
                    strokeWidth={1}
                  />
                  <SvgText
                    x={PAD_L - 8}
                    y={y + 4}
                    fontSize={12}
                    fill={Colors.textSecondary}
                    textAnchor="end"
                    fontFamily={Typography.body}
                  >
                    {shortINR(val)}
                  </SvgText>
                </React.Fragment>
              );
            })}

            {/* bars */}
            {data.map((d, i) => {
              const gx = PAD_L + i * groupW;
              const cx = gx + groupW / 2;
              const dim = selected !== null && selected !== i;
              return (
                <React.Fragment key={i}>
                  {selected === i ? (
                    <Rect x={gx} y={PAD_T} width={groupW} height={plotH} fill={Colors.surfaceElevated} />
                  ) : null}
                  {d.received > 0 ? (
                    <Rect
                      x={cx - barW - 1}
                      y={yOf(d.received)}
                      width={barW}
                      height={Math.max(PAD_T + plotH - yOf(d.received), 1)}
                      rx={Math.min(3, barW / 2)}
                      fill={Colors.amountPositive}
                      opacity={dim ? 0.35 : 1}
                    />
                  ) : null}
                  {d.given > 0 ? (
                    <Rect
                      x={cx + 1}
                      y={yOf(d.given)}
                      width={barW}
                      height={Math.max(PAD_T + plotH - yOf(d.given), 1)}
                      rx={Math.min(3, barW / 2)}
                      fill={Colors.amountNegative}
                      opacity={dim ? 0.35 : 1}
                    />
                  ) : null}
                  {/* full-height invisible tap target for the group */}
                  <Rect
                    x={gx}
                    y={PAD_T}
                    width={groupW}
                    height={plotH + PAD_B}
                    fill="transparent"
                    onPress={() => setSelected((s) => (s === i ? null : i))}
                  />
                </React.Fragment>
              );
            })}

            {/* x-axis labels */}
            {data.map((d, i) =>
              i % labelEvery === 0 || i === data.length - 1 ? (
                <SvgText
                  key={`x${i}`}
                  x={PAD_L + i * groupW + groupW / 2}
                  y={height - 8}
                  fontSize={12}
                  fill={Colors.textSecondary}
                  textAnchor="middle"
                  fontFamily={Typography.body}
                >
                  {d.label}
                </SvgText>
              ) : null,
            )}
          </Svg>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, minHeight: 22, marginBottom: Spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontFamily: Typography.bodyMedium, fontSize: 14, color: Colors.textSecondary },
  legendStrong: { fontFamily: Typography.heading, color: Colors.textPrimary },
});
