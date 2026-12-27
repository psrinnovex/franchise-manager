// Finds the account number, IFSC and holder's name in the words of a passbook, cheque, statement, bank letter or bank app screen.
// Words and their places go in, fields come out, so every rule here can be tested on its own.
// The rule that matters most: a number is only called sure when nothing speaks against it. Everything else is marked to be checked.
import { IFSC } from './core.js';

/* ---------- letters, digits and names ---------- */
export const L2D = { O: '0', Q: '0', D: '0', U: '0', I: '1', L: '1', '|': '1', '!': '1', Z: '2', E: '3', A: '4', S: '5', $: '5', G: '6', T: '7', B: '8' }, D2L = { 0: 'O', 1: 'I', 2: 'Z', 4: 'A', 5: 'S', 6: 'G', 8: 'B' };
export const toD = c => (/\d/.test(c) ? c : L2D[c] || ''), toL = c => (/[A-Z]/.test(c) ? c : D2L[c] || '');
const STOP = /income|tax|depart|govt|govern|india|permanent|account|number|card|signature|male|female|birth|date|dob|year|father|name|address|bank|branch|ifsc|micr|valid|issue|unique|identif|authority|help|www|customer|savings|passbook|nominee|cheque|bearer|rupees|please|code|state|limited|\bltd\b|mobile|phone|e-?mail|enrol|aadha|proof|citizen|download|photo/i;
// Words that stand on bank papers and are never a person's name.
const PLACE = /\b(cust?|cusy|cif|ib|id|ip|sol|mop|nom|reg|road|rd|nagar|layout|cross|main|street|circle|colony|extension|complex|building|floor|karnataka|bengaluru|bangalore|kerala|odisha|assam|bengal|district|dist|taluk|tq|post|po|near|opp|village|vill|city|town|state|joint|single|either|survivor|former|nil|na|self|resident|statement|details|holder|type|scheme|status|active|opened|open|rules|deposit|withdrawal|balance|particulars|amount|total|page|please|sign|above|only|pay|rtgs|neft|imps|upi|debit|credit|transaction|dear|sir|madam|welcome|home|share|copy|payments?|grameena|gramin|gold|regular|general|normal|digital|insta|zero|minor|major|mode|operation|registered|not|yes|no|your|and|the|for|from|with|this|that|hon|services?|toll|free|call|visit|website)\b/i;
export const tidy = s => String(s || '').replace(/[^\p{L}\p{M} .']/gu, ' ').replace(/\s+/g, ' ').replace(/(^| )[a-z]{1,2}(?= |$)/g, ' ').replace(/\s+/g, ' ').trim();
// In print a big I looks like a small l. No name begins with a small l and a consonant, so there it is an I: Iyer, Irfan, Indira. Lakshmi stays.
export const bigI = s => String(s).replace(/(^|[\s.])l(?=[b-df-hj-np-tv-zlA-Z])/g, '$1I');
export const nameLike = s => { const x = bigI(tidy(s)), w = x.split(' ').filter(y => /^[A-Za-z.']+$/.test(y)); return w.length >= 1 && w.length <= 6 && x.replace(/[^A-Za-z]/g, '').length >= 4 && !STOP.test(x) && w.some(y => y.replace(/\W/g, '').length >= 3) && !/[^A-Za-z .']/.test(x) ? w.join(' ').replace(/^(mr|mrs|ms|shri|smt|kum|sri|km)\.?\s+/i, '') : ''; };
export const proper = s => s.toLowerCase().replace(/(^|[ .'])([a-z])/g, (_, a, b) => a + b.toUpperCase());

/* ---------- banks ---------- */
export const BANKS = { SBIN: 'State Bank of India', HDFC: 'HDFC Bank', ICIC: 'ICICI Bank', UTIB: 'Axis Bank', KKBK: 'Kotak Mahindra Bank', CNRB: 'Canara Bank', BARB: 'Bank of Baroda', PUNB: 'Punjab National Bank', UBIN: 'Union Bank of India', IOBA: 'Indian Overseas Bank', IDIB: 'Indian Bank', BKID: 'Bank of India', CBIN: 'Central Bank of India', UCBA: 'UCO Bank', MAHB: 'Bank of Maharashtra', PSIB: 'Punjab and Sind Bank', IBKL: 'IDBI Bank', YESB: 'Yes Bank', INDB: 'IndusInd Bank', IDFB: 'IDFC First Bank', FDRL: 'Federal Bank', KARB: 'Karnataka Bank', KVBL: 'Karur Vysya Bank', SIBL: 'South Indian Bank', CIUB: 'City Union Bank', TMBL: 'Tamilnad Mercantile Bank', RATN: 'RBL Bank', BDBL: 'Bandhan Bank', AUBL: 'AU Small Finance Bank', ESFB: 'Equitas Small Finance Bank', UJVN: 'Ujjivan Small Finance Bank', JSFB: 'Jana Small Finance Bank', ESMF: 'ESAF Small Finance Bank', FSFB: 'Fincare Small Finance Bank', SURY: 'Suryoday Small Finance Bank', UTKS: 'Utkarsh Small Finance Bank', IPOS: 'India Post Payments Bank', AIRP: 'Airtel Payments Bank', PYTM: 'Paytm Payments Bank', FINO: 'Fino Payments Bank', JIOP: 'Jio Payments Bank', NSPB: 'NSDL Payments Bank', DLXB: 'Dhanlaxmi Bank', JAKA: 'Jammu and Kashmir Bank', CSBK: 'CSB Bank', DCBL: 'DCB Bank', NKGS: 'NKGSB Bank', SRCB: 'Saraswat Bank', SVCB: 'SVC Bank', COSB: 'Cosmos Bank', PKGB: 'Karnataka Gramin Bank', KVGB: 'Karnataka Vikas Grameena Bank', APGV: 'Andhra Pradesh Grameena Vikas Bank', APGB: 'Andhra Pragathi Grameena Bank', CITI: 'Citibank', HSBC: 'HSBC', SCBL: 'Standard Chartered Bank', DBSS: 'DBS Bank', KSCB: 'Karnataka State Co-operative Apex Bank' };
// Banks that became part of another bank. Their old codes no longer work for sending money.
export const MERGED = { SYNB: ['Syndicate Bank', 'Canara Bank'], ORBC: ['Oriental Bank of Commerce', 'Punjab National Bank'], UTBI: ['United Bank of India', 'Punjab National Bank'], ANDB: ['Andhra Bank', 'Union Bank of India'], CORP: ['Corporation Bank', 'Union Bank of India'], ALLA: ['Allahabad Bank', 'Indian Bank'], VIJB: ['Vijaya Bank', 'Bank of Baroda'], BKDN: ['Dena Bank', 'Bank of Baroda'], LAVB: ['Lakshmi Vilas Bank', 'DBS Bank'], SBMY: ['State Bank of Mysore', 'State Bank of India'], SBHY: ['State Bank of Hyderabad', 'State Bank of India'], SBTR: ['State Bank of Travancore', 'State Bank of India'], SBBJ: ['State Bank of Bikaner and Jaipur', 'State Bank of India'], STBP: ['State Bank of Patiala', 'State Bank of India'] };
export const bankOf = ifsc => { const h = String(ifsc).slice(0, 4); return BANKS[h] || (MERGED[h] || [''])[0]; };
const known = h => !!(BANKS[h] || MERGED[h]);
// How many digits an account of this bank has. Another length is not refused, only marked to be checked.
const LONG = { SBIN: [11], HDFC: [14], ICIC: [12], UTIB: [15], KKBK: [10, 14], CNRB: [12, 13, 14], BARB: [14], PUNB: [13, 14, 16], UBIN: [15], IOBA: [15], IDIB: [9, 10, 11], BKID: [15], CBIN: [10], UCBA: [14], MAHB: [11], PSIB: [14], YESB: [15], INDB: [12], IDFB: [11], FDRL: [14], KARB: [16], KVBL: [16], SIBL: [16], IPOS: [12], AIRP: [10], SYNB: [14] };
const SAID = [['SBIN', /state bank of india|\bonlinesbi|\bsbi\b/i], ['HDFC', /hdfc/i], ['ICIC', /icici/i], ['UTIB', /axis bank/i], ['KKBK', /kotak/i], ['CNRB', /canara bank/i], ['BARB', /bank of baroda|\bbaroda\b/i], ['PUNB', /punjab national/i], ['UBIN', /union bank/i], ['IOBA', /indian overseas/i], ['IPOS', /india post payment/i], ['IDIB', /\bindian bank/i], ['CBIN', /central bank of/i], ['BKID', /(?<!state |central |union )bank of india/i], ['UCBA', /uco bank/i], ['MAHB', /bank of maharashtra/i], ['IBKL', /idbi/i], ['YESB', /yes bank/i], ['INDB', /indusind/i], ['IDFB', /idfc/i], ['FDRL', /federal bank/i], ['KARB', /karnataka bank/i], ['KVBL', /karur vysya/i], ['SIBL', /south indian bank/i], ['CIUB', /city union/i], ['RATN', /\brbl\b/i], ['BDBL', /bandhan/i], ['AUBL', /au small/i], ['ESFB', /equitas/i], ['UJVN', /ujjivan/i], ['AIRP', /airtel payment/i], ['SYNB', /syndicate bank/i], ['CORP', /corporation bank/i], ['VIJB', /vijaya bank/i], ['ANDB', /andhra bank/i], ['ALLA', /allahabad bank/i]];

/* ---------- rows ----------
   A row is {s: its words with three spaces where there is a gap, x: the place of every letter, y0, y1}. */
const H = r => Math.max(1, r.y1 - r.y0);
// From plain text, such as the words inside a PDF: the place is counted in letters.
export const rowsText = text => String(text || '').split(/\r?\n/).map((l, i) => { const s = l.replace(/[‘’`]/g, "'").replace(/\t/g, '   ').replace(/\s+$/, ''); return { s, x: Array.from(s, (_, k) => k), xe: Array.from(s, (_, k) => k + 1), y0: i * 2, y1: i * 2 + 1.6, w: 1.2 }; }).filter(r => r.s.replace(/\W/g, '').length > 1);
// From the words a camera reading gives, with their boxes. Pieces that stand side by side become one row, however the reader split them.
export function rowsFrom(lines) {
  const P = lines.map(L => L.filter(w => w.t && w.t.trim())).filter(L => L.length).map(L => { const hs = L.map(w => w.y1 - w.y0).sort((a, b) => a - b); return { L, y0: Math.min(...L.map(w => w.y0)), y1: Math.max(...L.map(w => w.y1)), x0: L[0].x0, x1: L[L.length - 1].x1, h: hs[hs.length >> 1], c: L.reduce((s, w) => s + w.y0 + w.y1, 0) / (2 * L.length) }; }).sort((a, b) => a.c - b.c), R = [];
  for (const p of P) { let b = null; for (const r of R.slice(-6)) { const near = r.P.reduce((q, o) => (Math.min(Math.abs(o.x1 - p.x0), Math.abs(p.x1 - o.x0)) < Math.min(Math.abs(q.x1 - p.x0), Math.abs(p.x1 - q.x0)) ? o : q)); if (Math.abs(near.c - p.c) < Math.min(near.h, p.h) * 0.62 && Math.max(near.h, p.h) < Math.min(near.h, p.h) * 2.4 && !r.P.some(o => Math.min(o.x1, p.x1) - Math.max(o.x0, p.x0) > Math.min(o.h, p.h) * 0.8)) b = r; } b ? b.P.push(p) : R.push({ P: [p] }); }
  return R.map(r => { const W = r.P.flatMap(p => p.L).sort((a, b) => a.x0 - b.x0), hs = W.map(w => w.y1 - w.y0).sort((a, b) => a - b), h = hs[hs.length >> 1]; let s = ''; const x = [], xe = []; let end = null; for (const w of W) { if (end !== null) { const g = w.x0 - end > h * 1.7 ? '   ' : ' '; for (const _ of g) { x.push(end); xe.push(w.x0); } s += g; } const t = w.t.replace(/[‘’`]/g, "'"), k = (w.x1 - w.x0) / t.length; for (let i = 0; i < t.length; i++) { x.push(w.x0 + i * k); xe.push(w.x0 + (i + 1) * k); } s += t; end = Math.max(end ?? 0, w.x1); } return { s, x, xe, y0: Math.min(...W.map(w => w.y0)), y1: Math.max(...W.map(w => w.y1)), w: h, W }; });
}

/* ---------- labels ----------
   Tried in this order at each place, so "A/c Type" is not taken for the account number, and "Branch Code" not for the account. */
const NO = '(?:n[o0u]s?|num|number|nmbr|nurnber|#)\\b\\.?', AC = '(?:a\\s?[/\\\\|l1i]\\s?c|a\\.c|acc(?:oun)?t|acnt|acc|ac)(?![a-z])\\.?s?';
const LABELS = [
  ['other', `${AC}\\s*(?:type|open(?:ed|ing)?|status|since|variant|category|class|scheme|currency|summary|details|statement|description|branch|to\\b|pay)`], ['pan', 'permanent account|\\bpan\\b'], ['name', `(?:${AC}|customer'?s?|cust|depositor'?s?|holder'?s?|primary|applicant'?s?|first|beneficiary|payee)\\s*(?:holder'?s?|holder\\(s\\))?\\s*names?\\b`], ['joint', '(?:joint|second|2nd)\\s*(?:holder|name|applicant)s?|jt\\.? holder'], ['name', `${AC}\\s*holders?\\b(?!'?s? (?:add|pan|mob))|names?\\s*(?:\\(s\\))?\\s*of\\s*(?:the\\s*)?(?:${AC}|customer|depositors?|holders?|member)[a-z ]{0,12}|in the name of`],
  ['branch', '(?:home |base )?branch\\s*(?:names?|address|office)|br\\.? name|bank\\s*(?:&|and)?\\s*branch|bank names?'], ['code', '(?:branch|br|bank|sol|dp|service outlet)\\.?\\s*(?:code|id|no|c[o0]de)\\b\\.?|\\bsol\\b'], ['ifsc', "(?:rtgs|neft|imps|branch|bank)?\\s*[/&,-]*\\s*\\b[i1l|!]\\s?f\\s?[s5]\\s?[ceg(]?(?:\\s*(?:c[o0]de|no))?\\b(?=\\W|$)"], ['cif', "\\bc[i1l|]f\\b\\s*(?:no|number|id|key)?\\.?|\\bc[i1l]f(?:no|id)\\b"], ['cust', `\\b(?:cust(?:omer)?|client|user|crn|cr|cust)\\.?\\s*(?:id|${NO}|code|ref(?:erence)?|relationship)|\\bcrn\\b|\\bucic\\b|customer\\s*(?=[:;]?\\s*\\d)`],
  ['micr', '\\bm[i1l|]cr\\b\\s*(?:c[o0]de|no)?'], ['kyc', '\\bc?-?kyc\\b\\s*(?:id|no|number)?|\\bckycr?\\b'], ['card', `(?:debit|atm|credit|rupay|visa)?\\s*card\\s*${NO}|(?:debit|atm|credit)\\s*card`], ['cheque', `(?:cheque|chq|book|leaf|passbook|serial|sr|sl|pb|receipt|folio|nom(?:ination)?|reg|registration|nominee)\\.?\\s*(?:reg\\.?)?\\s*${NO}|nominee|\\bnom\\b`], ['loan', `(?:loan|od|cc|deposit|fd|rd|tdr|locker)\\s*${AC}\\s*${NO}`],
  ['acct', `(?:sb|savings?|s\\.b\\.?|bank|ca|current)?\\s*${AC}\\s*(?:[(]\\w+[)]\\s*)?${NO}|\\bsb\\s*${NO}|(?:account|acct)\\s*(?:id|code)\\b`], ['phone', "(?:regd?\\.?|registered)?\\s*(?:mob(?:ile)?|phone|ph|tel(?:ephone)?|cell|contact|fax|whatsapp|toll|helpline|help|call|sms|missed)\\b\\.?(?:\\s*(?:no|number|free|us|line)\\b)?\\.?"], ['id', 'aadha+r|adhar|\\buid(?:ai)?\\b|\\buan\\b|gst(?:in)?|\\btan\\b|voter|passport no'], ['date', '(?:date|d[o0]b|dated|birth|issue[d]?|opened|opening|valid|since|w\\.?e\\.?f)\\b(?: of (?:birth|issue|opening))?'], ['pin', '\\bpin(?:\\s*code)?\\b|\\bzip\\b'], ['money', '\\b(?:bal(?:ance)?|amount|amt|rs|inr|total|drawing|limit|interest|rate)\\b\\.?|[₹]'], ['ref', '\\b(?:utr|ref(?:erence)?|txn|transaction|upi|imps|neft|rtgs|nach|ecs|voucher)\\b\\.?(?:\\s*(?:id|no|number)\\b)?'], ['rel', "\\b(?:s\\s?/\\s?[o0]|d\\s?/\\s?[o0]|w\\s?/\\s?[o0]|c\\s?/\\s?[o0]|s/d/w(?:/h)?(?:/[o0])?|father|mother|husband|spouse|guardian|son of|wife of|daughter of)\\b'?s?(?:\\s*names?)?"], ['adr', '\\b(?:address|addr|residence|city|state|district|email|e-mail|mail id|occupation|gender|nationality|constitution|mop|mode(?: of operation)?|currency|scheme|product|type|status|category|language)\\b'],
  ['branch', '\\bbranch\\b|\\bbr\\b\\.?'], ['name', "\\bnames?\\b"], ['acctw', `(?:sb|savings?|s\\.b\\.?|bank)?\\s*${AC}`]
].map(([k, r]) => [k, new RegExp(r, 'iy')]);
function labels(s) {
  const L = []; for (let i = 0; i < s.length; i++) { if (i && /[A-Za-z0-9]/.test(s[i - 1]) && /[A-Za-z0-9]/.test(s[i])) continue; for (const [k, r] of LABELS) { r.lastIndex = i; const m = r.exec(s); if (!m || !m[0].trim()) continue; const e = i + m[0].length; if (/[A-Za-z]/.test(s[e - 1]) && /[A-Za-z]/.test(s[e] || '')) continue; const a = i + (m[0].length - m[0].trimStart().length); L.push({ k, a, e }); i = e - 1; break; } } return L;
}

/* ---------- the numbers in a row ---------- */
const DLIKE = /^[0-9OoQDIl|!SsZzBGTAE]+$/;
// Runs of digits, also when they are printed in groups. With `loose`, a few letters that look like digits are allowed.
function numbers(s, loose) {
  const T = [...s.matchAll(/[^\s:;,()=]+/g)].map(m => { let t = m[0], a = m.index; const lead = t.match(/^[^A-Za-z0-9|!]+/); if (lead) { a += lead[0].length; t = t.slice(lead[0].length); } t = t.replace(/[^A-Za-z0-9|!]+$/, ''); return { t, a, e: a + t.length }; }).filter(t => t.t), O = [];
  const ok = t => /^\d+(?:[-/]\d+)*$/.test(t) || (loose && t.length > 2 && DLIKE.test(t) && (t.match(/\d/g) || []).length >= t.length * 0.6);
  for (let i = 0; i < T.length; i++) {
    if (!ok(T[i].t)) { const m = T[i].t.match(/^\D{0,3}[^\w]?(\d{9,18})\D{0,2}$/); if (m && !/^[A-Z]{3,4}/i.test(T[i].t)) { const a = T[i].a + T[i].t.indexOf(m[1]); O.push({ raw: m[1], v: m[1], a, e: a + m[1].length, fix: 0, parts: 1, stuck: true }); } continue; }
    let j = i; while (j + 1 < T.length && ok(T[j + 1].t) && /^[ .-]?$/.test(s.slice(T[j].e, T[j + 1].a)) && !/^\d{1,2}[-/]\d/.test(T[j + 1].t)) j++;
    const G = T.slice(i, j + 1), raw = G.map(t => t.t).join(' '); if (!/^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/.test(raw)) { const up = raw.toUpperCase().replace(/[\s/-]/g, ''), v = [...up].map(toD).join(''); O.push({ raw, v, a: G[0].a, e: G[G.length - 1].e, fix: [...up].filter(c => !/\d/.test(c)).length, parts: G.length, G }); } i = j;
  }
  return O;
}
const BARE = 'acctw';
/* What one reading of a paper says. Gives {acct: [{v, w, row, …}], ifsc: […], names: […], …}. w: how well the label fits, 3 is best. */
export function bankIn(rows) {
  const R = rows.map(r => ({ ...r, L: labels(r.s) })), all = R.map(r => r.s).join('\n'), out = { acct: [], ifsc: [], holder: [], names: [], codes: [], spots: {}, colons: [], n: rows.length };
  // Where the ":" stand under each other. A ":" that was read as a 1 is found by its place.
  const colons = []; for (const r of R) for (const m of r.s.matchAll(/(?<=[A-Za-z.)] ?\s{0,3})[:;](?=\s|\d)/g)) colons.push(r.x[m.index]);
  out.colons = colons; const colonAt = (x, h) => colons.filter(c => Math.abs(c - x) < h * 0.75).length;
  // The label of a value: the nearest one to its left, or else the one above it.
  const labelOf = (r, i, a) => {
    const left = r.L.filter(l => l.e <= a).pop(); if (left) { const between = r.s.slice(left.e, a); return { k: left.k, d: 0, own: !/\d{5,}/.test(between), far: /[A-Za-z]{3,}.*[A-Za-z]{3,}/.test(between) }; }
    const x = r.x[a], h = Math.max(r.w, 1); for (let k = i - 1; k >= Math.max(0, i - 3); k--) { const q = R[k]; if (r.y0 - q.y1 > Math.max(h, q.w) * 4.2) break; const over = q.L.filter(l => { const next = q.L.find(n => n.a >= l.e), val = q.s.slice(l.e, next ? next.a : undefined).replace(/[\s:;.|-]/g, ''); return (val.length < 4 || !/\d{5}|[A-Z]{4}[0O]/.test(val)) && !/[A-Za-z]{4,}\s[A-Za-z]{3,}/.test(q.s.slice(l.e, next ? next.a : undefined)) && q.x[l.a] < x + h * 9 && q.xe[l.e - 1] > x - h * 5; }).sort((m, n) => Math.abs(q.x[m.a] - x) - Math.abs(q.x[n.a] - x))[0]; if (over) return { k: over.k, d: i - k, own: true }; if (/\d{6,}/.test(q.s) && q.L.length) break; } return null;
  };
  R.forEach((r, i) => {
    const text = r.s, lab = r.L.some(l => l.k === 'acct' || l.k === BARE) || (R[i - 1] && R[i - 1].L.some(l => l.k === 'acct')) || (R[i - 2] && R[i - 2].L.some(l => l.k === 'acct'));
    const chain = (text.match(/\d{2,}/g) || []).map(x => x.length), micr = /^\D*\d{6}\D{1,4}\d{9}\D/.test(text) || (chain.length >= 3 && chain[0] === 6 && chain[1] >= 8 && chain[1] <= 10 && chain[2] <= 7 && !r.L.length);
    if (!micr) for (const n of numbers(text, lab)) {
      let { v, fix } = n, colon = 0; const L = labelOf(r, i, n.a); if (!L || !['acct', BARE].includes(L.k)) { if (fix) continue; }
      // "1 20381945267": a lone 1 where the other rows have their ":" is that ":".
      const g0 = n.G && n.G[0]; if (g0 && /^[1Il|!]$/.test(g0.t) && n.parts > 1 && v.length > 9) { v = v.slice(1); if (/\D/.test(g0.t)) fix--; colon = L && L.d === 0 && (colonAt(r.x[g0.a], r.w) || r.xe[g0.a] - r.x[g0.a] < r.w * 0.32) ? 0 : 1; }
      if (/^x|\*{2,}|x{2,}/i.test(text.slice(Math.max(0, n.a - 4), n.a))) continue; if (v.length < 9 || v.length > 18) continue; if (/^0+$/.test(v)) continue;
      // The ":" is stuck to the number: it looks like one more digit in front.
      if (v[0] === '1' && L && L.d === 0 && L.k === 'acct' && !/[:;.\-|©]/.test(text.slice(r.L.filter(l => l.e <= n.a).pop().e, n.a)) && colons.length > 1) colon = 1;
      const money = /^\s?[.,]\d{2}\b/.test(text.slice(n.e)), day = /\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}/.test(text.slice(0, n.a)) && !(L && L.k === 'acct' && L.d === 0); if (money || day) continue;
      let w = !L ? 0.6 : L.k === 'acct' ? (L.d === 0 ? (L.own ? 3 : 0.5) : 3 - L.d * 0.2) : L.k === BARE ? (L.d === 0 && L.own && !L.far ? 2.2 : 0.8) : 0; if (!w) continue; if (w < 1 && (/^\d{4}\s\d{4}\s\d{4}(\s\d{4})?$/.test(n.raw) || /^[6-9]\d{9}$/.test(v) || /^0{2}/.test(v) || v.length === 9 || chain.length > 4)) continue;
      out.acct.push({ v, w: w - (n.stuck ? 0.3 : 0), fix, colon, row: r, a: n.a, e: n.e });
    }
    // IFSC: four letters, a zero, six more. Its row may say IFSC, or it stands alone.
    const li = r.L.find(l => l.k === 'ifsc'), up = !li && R[i - 1] && (() => { const q = R[i - 1], l = q.L.find(l => l.k === 'ifsc'); return l && !q.s.slice(l.e).replace(/[^A-Za-z0-9]/g, '').match(/.{8}/) && r.y0 - q.y1 < Math.max(r.w, q.w) * 4.2 ? l : null; })() || (!li && R[i - 2] && R[i - 2].L.some(l => l.k === 'ifsc') && !/[A-Z0-9]{9}/.test(R[i - 1].s)), W = [...text.matchAll(/[^\s:;,()[\]{}=]+/g)].map(m => [m[0], m.index]);
    for (let k = 0; k < W.length; k++) for (let n = 1; n < 4 && k + n <= W.length; n++) { const a = W[k][1], z = W[k + n - 1], e = z[1] + z[0].length, w = text.slice(a, e); if (n > 1 && /\s{3}/.test(w)) break; if (li && a < li.e && a >= li.a) break; const x = ifscIn(w, !!(li || up)); if (x) out.ifsc.push({ ...x, w: li && li.e <= a ? 3 : up ? 2.6 : 1.2, row: r, a, e }); }
    // The label is there but what stands behind it could not be read: the place is kept, for a closer look.
    for (const l of r.L) if (['acct', 'ifsc'].includes(l.k) && r.W) { const m = text.slice(l.e).match(/^([\s:.\-|©]*)([A-Za-z0-9|$!@&§]{7,19}(?: [A-Za-z0-9|$!@&§]{2,8}){0,3})/); if (m && /\d/.test(m[2])) { const a = l.e + m[1].length; out.spots[l.k] ??= { row: r, a, e: a + m[2].length, w: 1.5 }; } }
    for (const l of r.L) if (l.k === 'code') { const m = text.slice(l.e).match(/^([\s:.\-|©]*)(\d{3,6})\b/); if (m) { out.codes.push(m[2]); const a = l.e + m[1].length; out.code ??= { row: r, a, e: a + m[2].length, w: 3 }; } } for (const m of text.matchAll(/\((\d{3,6})\)/g)) out.codes.push(m[1]);
  });
  // Names: behind or under a label, after Mr. or Shri, and every row that could be a name.
  const cut = (r, l) => { const next = r.L.find(n => n.a >= l.e && n.k !== 'other'); return r.s.slice(l.e, next ? next.a : undefined).replace(/^[^A-Za-z]+/, '').split(/\s{3,}/)[0]; }, good = s => { const n = nameLike(s); return n && !PLACE.test(n) && !/\d/.test(s) ? n : ''; };
  R.forEach((r, i) => {
    for (const l of r.L) if (l.k === 'name') { let n = good(cut(r, l)), d = 0; if (!n && !/[A-Za-z]{3}/.test(cut(r, l))) for (let k = i + 1; k <= i + 2 && k < R.length && !n; k++) { const q = R[k]; if (q.L.length && !/[a-z]/i.test(q.s.slice(0, q.L[0].a))) break; const near = q.s.split(/(\s{3,})/); let p = 0; for (const c of near) { if (c.trim() && Math.abs(q.x[p] - r.x[l.a]) < r.w * 9) { n = good(c); if (n) break; } p += c.length; } d = 1; } if (n) out.holder.push({ v: n, w: (/acc|a\/c|cust|holder/i.test(r.s.slice(l.a, l.e)) ? 3 : 2.6) - d * 0.3 }); }
    const m = r.s.match(/(?:^|\s{2}|\W)(?:m[r5]s?|ms|miss|shri|smt|sri|kum|kumari)[. ]\s*([A-Za-z][A-Za-z .']{2,40})/i); if (m && !(r.L[0] && ['rel', 'joint'].includes(r.L[0].k))) { const n = good(m[1].split(/\s{3,}/)[0]); if (n) out.holder.push({ v: n, w: 2 }); }
    let p = 0; for (const c of r.s.split(/(\s{3,}|[:;|])/)) { const l = r.L.filter(l => l.e <= p + 1).pop(); if (c.trim() && !(l && ['rel', 'joint', 'branch', 'adr'].includes(l.k)) && !/\d/.test(c)) { const n = good(c); if (n && n.split(' ').length > 1) { out.names.push(n); if (R[i + 1] && /sign(?:ature)?\s*(?:above|here)|authori[sz]ed sign/i.test(R[i + 1].s) && Math.abs(r.x[p] - R[i + 1].x[0]) < r.w * 14) out.holder.push({ v: n, w: 1.8 }); } } p += c.length; }
  });
  const br = R.map(r => { const l = r.L.find(l => l.k === 'branch'); return l ? nameLike(cut(r, l).replace(/[-,(].*$/, m => (/^[-,]\s*[A-Za-z]/.test(m) ? m : ''))) || '' : ''; }).filter(Boolean)[0]; if (br && br.length < 40) out.branch = br;
  out.said = SAID.filter(([, r]) => r.test(all)).map(x => x[0]); out.masked = (all.match(/(?:a\/?c|account)[^\n]{0,24}?[xX*•]{3,}[\s-]*(\d{3,4})\b/i) || [])[1] || '';
  const up = all.match(/\b([a-z0-9][a-z0-9._-]{1,40}@(?:ok[a-z]+|ybl|ibl|axl|upi|paytm|apl|sbi|hdfcbank|icici|axisbank|kotak|[a-z]{3,12}))\b(?!\.)/i); if (up) out.upi = up[1].toLowerCase();
  out.signs = signs(all, out); out.card = isCard(all, out); return out;
}

/* ---------- IFSC ---------- */
function ifscIn(w, tagged) {
  let s = w.toUpperCase().replace(/[^A-Z0-9|!$]/g, ''), more = 0; if (s.length < 11 || s.length > 14) return null; let best = null;
  // An IFSC has 11 letters. When the camera saw one zero too many or two, the row of zeros is made as long as it must be.
  const z = s.match(/^([A-Z0-9|]{4})([0OQD]{2,})([1-9A-Z][A-Z0-9]*)$/); if (s.length > 11 && z && z[3].length < 7 && known([...z[1]].map(toL).join(''))) { more = s.length > 12 ? 0.5 : 0; s = z[1] + '0'.repeat(7 - z[3].length) + z[3]; }
  for (let i = 0; i + 11 <= s.length; i++) {
    const x = s.slice(i, i + 11); let head = [...x.slice(0, 4)].map(toL).join(''), risk = more; if (head.length !== 4) continue; let ok = known(head);
    if (!ok && tagged) { const N = [...Object.keys(BANKS), ...Object.keys(MERGED)].filter(k => [...k].filter((c, j) => c !== head[j]).length === 1); if (N.length === 1) { head = N[0]; ok = true; risk += 1; } }
    // The fifth letter is always 0, whatever the camera made of it.
    if (!/[0OQDU]/.test(x[4])) { if (!ok || !tagged || !/[GC698B]/.test(x[4])) continue; } let raw = x.slice(5), tail = raw, L = [...raw].filter(c => !/\d/.test(c));
    if (head === 'BARB') { tail = [...raw].map(c => D2L[c] || c).join(''); if (L.length < 3) tail = raw; risk += [...raw].filter((c, j) => c !== tail[j] && c !== '0').length; }
    else if (head === 'IDIB') { const T = [...raw].map((c, j) => (j === 3 ? c : toD(c) || c)); tail = T.join(''); risk += [...raw].filter((c, j) => c !== tail[j] && !/[OQDUIL|]/.test(c)).length; if (/[A-Z].*[A-Z]|^[A-Z]/.test(tail.slice(0, 3) + tail.slice(4))) risk += 1; }
    else if (L.length && L.length <= 3 && L.every(c => L2D[c])) { tail = [...raw].map(toD).join(''); risk += L.filter(c => !/[OQDUIL|]/.test(c)).length; }
    if (/[^A-Z0-9]/.test(tail)) continue; const letters = tail.replace(/\d/g, '').length; if (head !== 'BARB' && !(head === 'IDIB' && letters === 1) && letters && !tagged) continue; if (letters && head !== 'BARB' && !(head === 'IDIB' && letters === 1) && !/^RR[A-Z]{2}GB$|^RR[A-Z]{4}$/.test(tail)) risk += 0.5; if (!ok && (!tagged || !/\d{4}/.test(tail))) continue;
    const v = `${head}0${tail}`, cost = risk + (ok ? 0 : 5) + (s.length - 11) + (tagged ? 0 : 0.2); if (IFSC.test(v) && (!best || cost < best.cost)) best = { v, risk: risk + (s.length > 11 ? 1 : 0), fix: [...v].filter((c, j) => c !== x[j]).length, cost, ok };
  }
  return best && best.cost < 6 ? best : null;
}
/* ---------- is this a bank paper at all ---------- */
function signs(all, o) {
  let n = 0; const t = all.replace(/permanent account number/gi, ''); if (o.ifsc.some(x => x.ok && x.risk < 1)) n += 3; else if (o.ifsc.length) n += 1; if (/\bifs\s?c?\b|ifsc/i.test(t)) n += 2; if (o.acct.some(x => x.w >= 2)) n += 2; if (/pass\s?book/i.test(t)) n += 1; if (/\bcif\b|customer id|\bcrn\b/i.test(t)) n += 1; if (/\bmicr\b/i.test(t)) n += 1; if (/sav[i1]ngs? (bank|account|a\/c)|current account|\bsb a\/?c/i.test(t)) n += 1; if (/a\/c payee|or bearer|\bcheque\b/i.test(t)) n += 2; if (/account (number|no|holder)|a\/c (no|number)/i.test(t)) n += 1; if (/statement of account|account statement|\bwithdrawal/i.test(t)) n += 1; if (o.said.length) n += 1; if (/\bbranch\b/i.test(t)) n += 0.5; return n;
}
// A debit card has a 16 digit number and a "valid thru", and no account number. Its number is never taken.
const luhn = s => [...s].reverse().reduce((t, c, i) => { let d = +c; if (i % 2) { d *= 2; if (d > 9) d -= 9; } return t + d; }, 0) % 10 === 0;
// An Aadhaar card is none: its virtual ID has 16 digits too, and specks of its square code can look like the word Visa.
const isCard = (all, o) => { if (/un[il1]que\s*[il1]dent|u[il1]da[il1]|mera aadhaar|\bvid\s*:|virtual id/i.test(all)) return false; if (/valid\s*(thru|from|upto|till|up to)/i.test(all) && !o.ifsc.length && !o.acct.some(x => x.w >= 2) && /(\d{4}\s){2,3}\d{4}|\d{15,16}/.test(all)) return true; const m = all.match(/(?<!\d)(\d{4})\s(\d{4})\s(\d{4})\s(\d{4})(?!\d)/), v = /valid\s*(thru|from|upto|till|up to)|expires|\b(rupay|visa|master\s?card|maestro)\b|\bcvv\b/i.test(all); return !o.ifsc.length && !o.acct.some(x => x.w >= 2 && x.v.length !== 16) && ((!!m && (v || luhn(m.slice(1).join(''))) && !/account (no|number)|a\/c no/i.test(all)) || (/debit card|credit card|atm card/i.test(all) && v && !/passbook|account (no|number)/i.test(all))); };

/* What several enlarged looks at one number say. key: 'acct' or 'ifsc'. Gives the number, or '' for a look that shows none. */
export const lookAt = (text, key) => { if (key === 'ifsc') { const W = String(text).split(/[\s:;,()]+/).filter(Boolean); let b = null; for (let k = 0; k < W.length; k++) for (let n = 1; n < 4 && k + n <= W.length; n++) { const x = ifscIn(W.slice(k, k + n).join(''), true); if (x && (!b || x.cost < b.cost)) b = x; } return b ? b.v : ''; } const N = numbers(String(text), true).filter(n => n.v.length > 8 && n.v.length < 19).sort((a, b) => b.v.length - a.v.length)[0]; return N ? N.v : ''; };
/* ---------- many readings make one answer ----------
   L: what bankIn gave for each reading. need: how many readings must agree before a number is sure (1 for the words inside a PDF, 2 for a photo).
   near: {acct: […], ifsc: […]}: what the enlarged looks said. They count more than the readings of the whole page. */
export function settle(L, need = 2, near = {}) {
  const got = {}, unsure = [], O = { got, unsure }, said = [...new Set(L.flatMap(o => o.said || []))], codes = [...L.flatMap(o => o.codes || []), ...(near.code || []).filter(Boolean).flatMap(c => [c, c])];
  const vote = (key, weigh) => { const M = new Map(); for (const o of L) { const best = new Map(); for (const x of o[key]) { const w = weigh(x); if (w > 0 && w > (best.get(x.v) || [0])[0]) best.set(x.v, [w, x]); } for (const [v, [w, x]] of best) { const m = M.get(v) || { v, sum: 0, top: 0, n: 0, clean: 0, x }; m.sum += w; m.n++; if (w > m.top) { m.top = w; m.x = x; } if (!x.fix && !x.colon && !x.risk) m.clean++; M.set(v, m); } } for (const v of near[key] || []) if (v) { const m = M.get(v) || { v, sum: 0, top: 0, n: 0, clean: 0, close: 0, x: {} }; m.close = (m.close || 0) + 1; m.sum += 3; M.set(v, m); } return [...M.values()].sort((a, b) => b.sum - a.sum); };
  // Sure: most of the enlarged looks say the same, and no other number was seen more than once or twice. Without them, the readings of the page must agree.
  const firm = (key, a, B) => { const C = (near[key] || []).filter(Boolean); return C.length ? (a.close || 0) >= Math.max(3, C.length * 0.62) && !B.some(b => (b.close || 0) > C.length * 0.2 || (b.close || 0) * 3 > a.close) : null; };
  const I = vote('ifsc', x => (x.ok ? 1 : 0.3) * x.w * (x.risk ? 0.45 / Math.max(1, x.risk) : 1)); let ifsc = null; if (I.length) {
    for (const m of I) { const t = m.v.slice(5).replace(/\D/g, ''), hit = codes.some(c => +c > 9 && m.v.endsWith(c.padStart(Math.min(6, Math.max(4, c.length)), '0'))); m.code = hit; if (hit) m.sum *= 1.6; if (said.includes(m.v.slice(0, 4))) m.sum *= 1.3; } I.sort((a, b) => b.sum - a.sum); const a = I[0], b = I[1]; const f = firm('ifsc', a, I.slice(1)), ok = known(a.v.slice(0, 4)); ifsc = { v: a.v, sure: ok && (f === null ? a.clean + (a.code ? 1 : 0) >= need && a.clean >= 1 && (!b || a.sum > b.sum * 2.2) : f || (a.code && (a.close || 0) >= 3 && (!b || a.sum > b.sum * 3))) };
  }
  const head = ifsc ? ifsc.v.slice(0, 4) : said.length === 1 ? said[0] : '', long = LONG[head];
  const A = vote('acct', x => x.w * (x.fix ? 0.5 : 1) * (x.colon ? 0.6 : 1) * (long && long.includes(x.v.length) ? 1.5 : 1)); let acct = null; if (A.length) {
    // SBI prints 11 digits, sometimes with zeros in front to make 17.
    const same = (p, q) => p.replace(/^0+/, '') === q.replace(/^0+/, ''); let a = A[0]; const rest = A.slice(1).filter(m => !same(m.v, a.v)), b = rest[0], zero = A.slice(1).find(m => same(m.v, a.v)); if (zero && zero.v.length > a.v.length && long && long.includes(zero.v.length) && !long.includes(a.v.length)) a = zero; let v = a.v; if (head === 'SBIN' && v.length > 11 && /^0+$/.test(v.slice(0, -11))) v = v.slice(-11);
    const S = L.flatMap(o => o.acct.filter(x => x.w >= 2.4 && !x.colon).map(x => x.v.length)), usual = S.length > 1 && S.every(n => n === S[0]) ? S[0] : 0, f = usual && usual !== v.length && (near.acct || []).length && !(long && long.includes(v.length) && !long.includes(usual)) ? false : firm('acct', a, A.filter(m => m !== a && !(v.length === 11 && head === 'SBIN' && same(m.v, a.v)))), lab = Math.max(...A.map(m => m.top)); acct = { v, sure: lab >= 2 && !(long && !long.includes(v.length)) && (f === null ? a.clean >= need && a.top >= 2 && !zero && (!b || a.sum > b.sum * 2.2) : f) };
  }
  if (!ifsc && codes.length && said.includes('SBIN') && said.every(h => h === 'SBIN')) { const N = {}; for (const c of codes) if (+c > 0) N[c] = (N[c] || 0) + 1; const c = Object.keys(N).sort((p, q) => N[q] - N[p])[0]; if (c) { ifsc = { v: `SBIN0${c.padStart(6, '0')}`, sure: false }; O.worked = true; } }
  const put = (k, r) => { if (r) { got[k] = r.v; if (!r.sure) unsure.push(k); } }; put('ifsc', ifsc); put('acct', acct); if (ifsc && MERGED[ifsc.v.slice(0, 4)]) { O.old = MERGED[ifsc.v.slice(0, 4)]; if (!unsure.includes('ifsc')) unsure.push('ifsc'); }
  if (ifsc && bankOf(ifsc.v)) { const br = most(L.map(o => o.branch).filter(Boolean)); got.bank = bankOf(ifsc.v) + (br ? `, ${proper(tidy(br))}` : ''); }
  const N = new Map(); for (const o of L) { const seen = new Set(); for (const h of o.holder) { const k = h.v.toLowerCase(); if (seen.has(k)) continue; seen.add(k); const m = N.get(k) || { v: h.v, s: 0 }; m.s += h.w; N.set(k, m); } } let h = [...N.values()].sort((a, b) => b.s - a.s || b.v.length - a.v.length)[0]; if (!h && (got.acct || got.ifsc)) { const f = most(L.map(o => o.names[0]).filter(Boolean)); if (f) h = { v: f }; } if (h) { got.holder = proper(h.v); unsure.push('holder'); }
  const upi = most(L.map(o => o.upi).filter(Boolean)); if (upi) got.upi = upi; O.names = [...new Set(L.flatMap(o => [...o.holder.map(x => x.v), ...o.names]).map(proper))].slice(0, 40); O.signs = Math.max(0, ...L.map(o => o.signs)); if (!acct) { const m = most(L.map(o => o.masked).filter(Boolean)); if (m) O.masked = m; } if (L.some(o => o.card) && !got.ifsc && !L.some(o => o.acct.some(x => x.w >= 2))) { O.card = true; delete got.acct; O.unsure = unsure.filter(k => k !== 'acct'); } return O;
}
const most = L => { const N = {}; for (const x of L) N[x] = (N[x] || 0) + 1; return Object.keys(N).sort((a, b) => N[b] - N[a])[0] || ''; };
