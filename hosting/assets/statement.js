// Read-only customer statement page. Reads one Firestore document by its secret
// id over the public REST API — security rules allow `get` of a single
// statement but never listing. All text is inserted with textContent (never
// innerHTML), so nothing in a name or amount can run as code.
'use strict';

(function () {
  var PROJECT = 'duely-d2e9d';
  var API_KEY = 'AIzaSyDJMCQ7n5ResZ5WylFjRwCHZOzX_59oCuk'; // public web key (same as the app)

  var L = {
    en: {
      due: 'Balance due', settled: 'Fully paid', taken: 'Total taken', paid: 'Total paid',
      txns: 'All transactions', r: 'Received', g: 'Given', o: 'Amount taken', after: 'due after',
      today: 'Today', yesterday: 'Yesterday', updated: 'Last updated',
      notFound: 'This link is not valid or has been turned off.',
      error: 'Could not load the statement. Check your internet and try again.',
      foot: 'Read-only statement. For any questions, contact your lender.'
    },
    te: {
      due: 'బాకీ ఉంది', settled: 'పూర్తిగా చెల్లించారు', taken: 'మొత్తం తీసుకున్నది', paid: 'మొత్తం చెల్లించింది',
      txns: 'అన్ని లావాదేవీలు', r: 'అందింది', g: 'ఇచ్చింది', o: 'తీసుకున్న మొత్తం', after: 'తర్వాత బాకీ',
      today: 'ఈరోజు', yesterday: 'నిన్న', updated: 'చివరిగా నవీకరించబడింది',
      notFound: 'ఈ లింక్ చెల్లదు లేదా ఆపివేయబడింది.',
      error: 'స్టేట్‌మెంట్ లోడ్ కాలేదు. ఇంటర్నెట్ చూసి మళ్లీ ప్రయత్నించండి.',
      foot: 'ఇది చదవడానికి మాత్రమే. ప్రశ్నలకు మీకు డబ్బు ఇచ్చిన వారిని సంప్రదించండి.'
    },
    hi: {
      due: 'बकाया राशि', settled: 'पूरा भुगतान हो गया', taken: 'कुल ली गई राशि', paid: 'कुल भुगतान',
      txns: 'सभी लेनदेन', r: 'प्राप्त', g: 'दिया गया', o: 'ली गई राशि', after: 'के बाद बकाया',
      today: 'आज', yesterday: 'कल', updated: 'अंतिम अपडेट',
      notFound: 'यह लिंक मान्य नहीं है या बंद कर दिया गया है।',
      error: 'स्टेटमेंट लोड नहीं हुआ। इंटरनेट जांचें और फिर कोशिश करें।',
      foot: 'यह केवल देखने के लिए है। किसी भी सवाल के लिए अपने ऋणदाता से संपर्क करें।'
    }
  };
  var LOCALE = { en: 'en-IN', te: 'te-IN', hi: 'hi-IN' };

  var app = document.getElementById('app');
  var foot = document.getElementById('foot');

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  // Telugu/Hindi text with the English version on a smaller line below.
  function bi(tag, cls, main, english) {
    var n = el(tag, cls, main);
    if (english && english !== main) n.append(el('span', 'en', english));
    return n;
  }

  function showStatus(key) {
    app.replaceChildren(bi('p', 'status', L.te[key], L.en[key]));
  }

  // Indian grouping: 1234567 -> 12,34,567 (same rule as the app).
  function inr(n) {
    var safe = Math.round(Number(n) || 0);
    var neg = safe < 0;
    var s = String(Math.abs(safe));
    if (s.length > 3) {
      var last3 = s.slice(-3);
      s = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3;
    }
    return (neg ? '-' : '') + '₹' + s;
  }

  // Returns [localized, English], e.g. ['ఈరోజు', 'Today'] or ['29 డిసెం 2026', '29 Dec 2026'].
  function dayLabel(iso, t, locale) {
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return [iso, ''];
    var now = new Date();
    var start = function (x) { return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); };
    var diff = Math.round((start(now) - start(d)) / 86400000);
    if (diff === 0) return [t.today, L.en.today];
    if (diff === 1) return [t.yesterday, L.en.yesterday];
    var opts = { day: 'numeric', month: 'short', year: 'numeric' };
    return [d.toLocaleDateString(locale, opts), d.toLocaleDateString('en-IN', opts)];
  }

  function render(p) {
    // Same rule as the SMS: always bilingual, English alone becomes Telugu + English.
    var lang = p.lang === 'hi' ? 'hi' : 'te';
    var t = L[lang];
    var en = L.en;
    var locale = LOCALE[lang];
    document.documentElement.lang = lang;

    var card = el('section', 'card');
    card.append(el('p', 'name', String(p.name || '')));
    var settled = !(p.balance > 0);
    card.append(bi('p', 'label', settled ? t.settled : t.due, settled ? en.settled : en.due));
    card.append(el('p', 'due' + (settled ? ' settled' : ''), inr(p.balance)));

    var totals = el('div', 'totals');
    var tk = el('div', 'total');
    tk.append(bi('p', 'label', t.taken, en.taken), el('p', 'value red', inr(p.totalTaken)));
    var pd = el('div', 'total');
    pd.append(bi('p', 'label', t.paid, en.paid), el('p', 'value green', inr(p.totalPaid)));
    totals.append(tk, pd);
    card.append(totals);

    var upd = new Date(p.updatedAt);
    if (!isNaN(upd.getTime())) {
      var opts = { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' };
      card.append(bi('p', 'updated',
        t.updated + ': ' + upd.toLocaleString(locale, opts),
        en.updated + ': ' + upd.toLocaleString('en-IN', opts)));
    }

    var list = el('section');
    list.append(bi('h2', '', t.txns, en.txns));
    var lastDay = '';
    (Array.isArray(p.rows) ? p.rows : []).forEach(function (r) {
      var k = r.k === 'g' || r.k === 'o' ? r.k : 'r';
      var day = dayLabel(String(r.d || ''), t, locale);
      if (day[0] !== lastDay) {
        list.append(bi('div', 'day', day[0], day[1]));
        lastDay = day[0];
      }
      var row = el('div', 'row');
      row.append(el('div', 'icon ' + k, k === 'r' ? '↓' : '↑'));
      var mid = el('div', 'mid');
      mid.append(
        bi('p', 'kind ' + k, t[k], en[k]),
        bi('p', 'after', inr(r.b) + ' ' + t.after, inr(r.b) + ' ' + en.after)
      );
      row.append(mid, el('div', 'amt ' + k, inr(r.a)));
      list.append(row);
    });

    app.replaceChildren(card, list);
    foot.replaceChildren(bi('span', '', t.foot, en.foot));
  }

  var token = (location.pathname.split('/s/')[1] || '').replace(/\/$/, '');
  if (!/^[A-Za-z0-9]{20,40}$/.test(token)) {
    showStatus('notFound');
    return;
  }

  var url = 'https://firestore.googleapis.com/v1/projects/' + PROJECT +
    '/databases/(default)/documents/statements/' + token + '?key=' + API_KEY;

  fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' })
    .then(function (res) {
      if (res.status === 404 || res.status === 403) throw new Error('notFound');
      if (!res.ok) throw new Error('error');
      return res.json();
    })
    .then(function (docJson) {
      var raw = docJson && docJson.fields && docJson.fields.payload && docJson.fields.payload.stringValue;
      if (!raw) throw new Error('notFound');
      render(JSON.parse(raw));
    })
    .catch(function (e) {
      showStatus(e && e.message === 'notFound' ? 'notFound' : 'error');
    });
})();
