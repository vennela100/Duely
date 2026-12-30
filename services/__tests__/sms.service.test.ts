const mockSendDirectSms = jest.fn();
let mockDirectAvailable = false;
jest.mock('../directSms', () => ({
  isDirectSmsAvailable: () => mockDirectAvailable,
  sendDirectSms: (...args: unknown[]) => mockSendDirectSms(...args),
}));

import {
  buildCollectionMessage,
  buildLoanMessage,
  sendCollectionSMS,
  sendLoanSMS,
} from '../sms.service';

const LINK = 'https://duely-d2e9d.web.app/s/AbCdEfGhIjKlMnOpQrSt';

describe('statement link in SMS', () => {
  const loan = { customerName: 'Ravi', phone: '+919876543210', givenAmount: 10000, date: '2026-12-30' };

  it('opening SMS ends with the link once, before the signature', () => {
    const msg = buildLoanMessage({ ...loan, lang: 'te', link: LINK });
    expect(msg.split(LINK)).toHaveLength(2);
    expect(msg).toContain(`అన్ని లావాదేవీలు చూడండి / View all transactions:\n${LINK}\n\n- Duely`);
  });

  it('opening SMS has no link line when cloud sync is off', () => {
    const msg = buildLoanMessage({ ...loan, lang: 'te', link: null });
    expect(msg).not.toContain('View all transactions');
  });

  const receipt = {
    customerName: 'Ravi', phone: '1', amountCollected: 200, totalCollected: 200,
    dealAmount: 12000, dayNumber: 1, totalDays: 100, date: '2026-12-30',
  };

  it('payment receipt ends with the link once, before the signature', () => {
    const msg = buildCollectionMessage({ ...receipt, lang: 'hi', link: LINK });
    expect(msg.split(LINK)).toHaveLength(2);
    expect(msg).toContain('Payment received: ₹200');
    expect(msg).toContain(`सभी लेनदेन देखें / View all transactions:\n${LINK}\n\n- Duely`);
  });

  it('payment receipt has no link line when cloud sync is off', () => {
    expect(buildCollectionMessage({ ...receipt, link: null })).not.toContain('http');
  });
});

const params = {
  customerName: 'Ravi',
  phone: '9876543210',
  amountCollected: 500,
  totalCollected: 2500,
  dealAmount: 10000,
  dayNumber: 5,
  totalDays: 100,
  date: '2026-10-17',
};

describe('buildCollectionMessage', () => {
  it('sends Telugu and English when English is selected', () => {
    const msg = buildCollectionMessage({ ...params, lang: 'en' });
    expect(msg).toContain('ప్రియ Ravi,');
    expect(msg).toContain('Dear Ravi,');
  });

  it('sends Telugu and English when Telugu is selected', () => {
    const msg = buildCollectionMessage({ ...params, lang: 'te' });
    expect(msg).toContain('మిగిలింది: ₹7,500');
    expect(msg).toContain('Remaining: ₹7,500');
  });

  it('defaults to Telugu and English when no language is given', () => {
    const msg = buildCollectionMessage(params);
    expect(msg).toContain('ప్రియ Ravi,');
    expect(msg).toContain('Dear Ravi,');
  });
});

describe('sendLoanSMS', () => {
  const params = {
    customerName: 'Ravi', phone: '+919876543210', givenAmount: 10000,
    date: '2026-12-30', lang: 'te' as const, simSubscriptionId: 2,
  };

  beforeEach(() => mockSendDirectSms.mockReset());

  it('sends the loan message from the chosen SIM', async () => {
    mockDirectAvailable = true;
    mockSendDirectSms.mockResolvedValue({ ok: true });
    await expect(sendLoanSMS(params)).resolves.toEqual({ ok: true });
    expect(mockSendDirectSms).toHaveBeenCalledWith('+919876543210', buildLoanMessage(params), 2);
  });

  it('reports failure (no crash) when no SMS method is available', async () => {
    mockDirectAvailable = false;
    const res = await sendLoanSMS(params);
    expect(res.ok).toBe(false);
    expect(mockSendDirectSms).not.toHaveBeenCalled();
  });

  it('payment receipts still go through the same sender', async () => {
    mockDirectAvailable = true;
    mockSendDirectSms.mockResolvedValue({ ok: true });
    await sendCollectionSMS({
      customerName: 'Ravi', phone: '+919876543210', amountCollected: 200, totalCollected: 200,
      dealAmount: 12000, dayNumber: 1, totalDays: 100, date: '2026-12-30', simSubscriptionId: null,
    });
    expect(mockSendDirectSms).toHaveBeenCalledWith('+919876543210', expect.stringContaining('₹200'), null);
  });
});

describe('buildLoanMessage', () => {
  const base = {
    customerName: 'Ravi',
    phone: '+919876543210',
    givenAmount: 10000,
    date: '2026-12-30',
  };

  it('contains only the amount taken and the date', () => {
    const msg = buildLoanMessage({ ...base, lang: 'en' });
    const english = msg.split('\n\n')[1];
    expect(english).toBe('Dear Ravi,\nAmount taken: ₹10,000\nDate: 30 Dec 2026');
    expect(msg.endsWith('- Duely')).toBe(true);
  });

  it('is bilingual: Telugu block first when English is chosen', () => {
    const msg = buildLoanMessage({ ...base, lang: 'en' });
    expect(msg.indexOf('తీసుకున్న మొత్తం: ₹10,000')).toBeGreaterThanOrEqual(0);
    expect(msg.indexOf('తీసుకున్న మొత్తం')).toBeLessThan(msg.indexOf('Amount taken'));
  });

  it('uses Hindi labels for Hindi', () => {
    expect(buildLoanMessage({ ...base, lang: 'hi' })).toContain('ली गई राशि: ₹10,000');
  });
});
