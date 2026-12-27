// Zepto's monthly payout bill and the tax invoice made from it. Only calculations here, so every rule can be tested on its own.
import { num, has, sum, daysIn, gstOf, r2 } from './core.js';
export { gstOf };

/* A bill is kept as docs 'bills/<store>_<month>':
   {storeId, month, zone, city, name, model, launch, code, vendor, orders, opd, gsv, plus: {key: ₹}, minus: {key: ₹}, xplus: [[name, ₹]], xminus: [[name, ₹]], heads: {key: n}, att: {key: ₹}, adj, net, got: {amount, date, tds, ref}} */
export const TOP = [['zone', 'Zone'], ['city', 'City'], ['name', 'Store Name'], ['model', 'Franchise Models'], ['launch', 'Date of Launch - FR'], ['code', 'Vendor Code'], ['vendor', 'Vendor Name'], ['month', 'Payout Month'], ['orders', 'Orders'], ['opd', 'OPD'], ['gsv', 'GSV']];
export const PLUS = [['rent', 'Rent'], ['power', 'Electricity'], ['man', 'Manpower Costs'], ['si', 'SI Training Cost'], ['loader', 'Additional Loader- Pre Transition'], ['inc', 'Total Incentive'], ['opex', 'Opex Reimbursement'], ['cafe', 'Cafe Water'], ['shrink', 'Shrinkage Payback'], ['prev', 'Previous Month Payout'], ['travel', 'Travelling Allowance'], ['misc', 'Other Miscellaneous Expenses'], ['capex', 'Capex Amort'], ['slab', 'Cost plus OPD Model Slab Payout'], ['sla', 'SLA Payout']];
export const MINUS = [['dg', 'DG Capex Deduction'], ['water', 'Water Deduction'], ['net', 'Internet Deduction'], ['pest', 'Pest Control Deduction'], ['manr', 'Manpower Recovery'], ['ins', 'Insurance Debit'], ['flex', 'Flex recovery'], ['shr', 'Shrinkage Debit'], ['dq', 'DQ Debit'], ['ol', 'OL Penalty 0.01% of Actual OL'], ['slar', 'SLA Recovery'], ['oth', 'Other Deductions']];
export const HEADS = [['assoc', 'Associates'], ['load', 'Loaders'], ['sinc', 'Shift Incharge'], ['guard', 'Security Guards'], ['park', 'Parking Martial'], ['house', 'Housekeeping'], ['dsm', 'DSM']];
export const ATT = [['delhi', 'Delhi Attendance & Performance Incentive'], ['blr', 'Bengaluru Attendance Incentive'], ['amd', 'Ahmedabad Attendance Incentive'], ['ggn', 'Gurugram & Faridabad Attendance Incentive'], ['chn', 'Chennai Attendance Incentive'], ['cbe', 'Coimbatore Attendance Incentive'], ['ddn', 'Dehradun Attendance Incentive'], ['pnp', 'Panipat & Sonipat Attendance Incentive'], ['jbs', 'Joining Bonus- South'], ['jbn', 'Joining Bonus- North']];
const TOTALS = [['adj', 'Final Adjusted Payout'], ['netpay', 'Final Net Payout']];
const ALL = [...TOP.map(x => ['top', ...x]), ...PLUS.map(x => ['plus', ...x]), ...TOTALS.map(x => ['tot', ...x]), ...MINUS.map(x => ['minus', ...x]), ...HEADS.map(x => ['heads', ...x]), ...ATT.map(x => ['att', ...x])];
// How each line reads on the invoice.
export const SAY = { rent: 'Rent', power: 'Electricity', man: 'Manpower costs', si: 'SI training cost', loader: 'Additional loader – pre transition', inc: 'Total incentive', opex: 'Opex reimbursement', cafe: 'Cafe water', shrink: 'Shrinkage payback', prev: 'Previous month payout', travel: 'Travelling allowance', misc: 'Other miscellaneous expenses', capex: 'Capex amort', slab: 'Cost plus OPD model slab payout', sla: 'SLA payout', dg: 'DG capex deduction', water: 'Water deduction', net: 'Internet deduction', pest: 'Pest control deduction', manr: 'Manpower recovery', ins: 'Insurance debit', flex: 'Flex recovery', shr: 'Shrinkage debit', dq: 'DQ debit', ol: 'OL penalty 0.01% of actual OL', slar: 'SLA recovery', oth: 'Other deductions' };
const DATED = ['sla', 'shr', 'dq'];   // these carry the month on Zepto's bill
export const money2 = n => { const v = r2(Math.abs(n)), [a, b] = v.toFixed(2).split('.'); return `${n < 0 ? '−' : ''}${Number(a).toLocaleString('en-IN')}.${b}`; };

/* ---------- finding each line by its name ---------- */
const bare = s => String(s || '').toLowerCase().replace(/'?\b\d{2}\b/g, ' ').replace(/[^a-z]/g, '');
const near = (a, b) => { if (a === b) return 1; if (a.length < 3 || b.length < 3) return 0; const g = s => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const k = s.slice(i, i + 2); m.set(k, (m.get(k) || 0) + 1); } return m; }, A = g(a), B = g(b); let n = 0; for (const [k, v] of A) n += Math.min(v, B.get(k) || 0); return (2 * n) / (a.length + b.length - 2); };
const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
export function monthIn(t) { const s = String(t || ''), m = s.match(/([a-z]{3})[a-z]*[\s'’.,-]*((?:20)?\d{2})\b/i), i = m ? MON.indexOf(m[1].toLowerCase()) : -1; if (i >= 0) return `${m[2].length === 4 ? m[2] : `20${m[2]}`}-${String(i + 1).padStart(2, '0')}`; const n = s.match(/\b(20\d{2})[-/](0[1-9]|1[0-2])\b/) || (x => x && [0, x[2], x[1]])(s.match(/\b(0[1-9]|1[0-2])[-/](20\d{2})\b/)); return n ? `${n[1]}-${n[2]}` : ''; }
const nameOf = label => {
  const x = bare(label).replace(/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)$/, m => (/(sla|shrink|dq|debit|payout)/.test(bare(label)) ? '' : m)); if (!x) return null; let best = null;
  for (const [sec, k, l] of ALL) { const y = bare(l), s = near(x, y); if (!best || s > best.s) best = { sec, k, s, l }; } return best.s >= (x.length < 5 ? 0.99 : 0.74) ? best : null;
};
// A soft comma is often read as a point: 7.08,845 and 7.,08,845 are 7,08,845, and 24.135 is 24,135, since money never has three places after the point.
export const numIn = t => { const s = String(t ?? '').replace(/[₹\s]|rs\.?|inr/gi, '').replace(/[−–]/g, '-').replace(/^\((.*)\)$/, '-$1').replace(/[.,]{2,}/g, ',').replace(/[.,](?=\d{2}[.,]\d)|[.,](?=\d{3,}(?!\d))/g, ','); if (!/\d/.test(s)) return null; const m = s.match(/-?[\d,]*\d(?:\.\d+)?/); return m ? Number(m[0].replace(/,/g, '')) : null; };
// Zepto writes dates as month-day-year. When that cannot be right, day-month-year is used.
export const dateIn = t => { const m = String(t || '').match(/(\d{1,4})[-/. ](\d{1,2}|[a-z]{3})[a-z]*[-/. ](\d{2,4})/i); if (!m) return ''; let [, a, b, c] = m; const mm = MON.indexOf(b.toLowerCase()); if (mm >= 0) return `${c.length === 2 ? `20${c}` : c}-${String(mm + 1).padStart(2, '0')}-${a.padStart(2, '0')}`; if (a.length === 4) return `${a}-${b.padStart(2, '0')}-${c.padStart(2, '0')}`; if (c.length === 2) c = `20${c}`; if (Number(a) > 12) [a, b] = [b, a]; return Number(a) > 12 ? '' : `${c}-${a.padStart(2, '0')}-${b.padStart(2, '0')}`; };

/* rows: [{label, text, n: [reading, reading]}] from a picture, or [[label, value]] from a file or pasted text.
   Gives the bill and `odd`: the numbers that were not read the same every time. */
export function readBill(rows) {
  const b = { plus: {}, minus: {}, xplus: [], xminus: [], heads: {}, att: {} }, odd = new Set(), seen = new Set(); let at = 'top', hits = 0;
  for (const q of rows) {
    const label = Array.isArray(q) ? q[0] : q.label, text = Array.isArray(q) ? q[1] : q.text, looks = Array.isArray(q) ? [] : q.n || [], f = nameOf(label);
    const v = numIn(text), all = [v, ...looks.map(numIn)], agree = all.every(x => x === v), pick = agree ? v : [v, ...all.slice(1)].find(x => x !== null && all.filter(y => y === x).length > 1) ?? v;
    if (!f) {
      // A line that Zepto added later: kept with its own name, on the side of the bill where it stands.
      const n = String(label || '').replace(/\s+/g, ' ').trim(); if (n.replace(/[^a-z]/gi, '').length < 4 || pick === null || !['plus', 'minus'].includes(at) || seen.has(bare(n))) continue;
      seen.add(bare(n)); b[at === 'plus' ? 'xplus' : 'xminus'].push([n.slice(0, 60), Math.abs(pick), 1]); odd.add(`${at === 'plus' ? 'xplus' : 'xminus'}.${b[at === 'plus' ? 'xplus' : 'xminus'].length - 1}`); continue;
    }
    hits++; if (f.sec === 'top') { const t = String(text ?? '').replace(/\s+/g, ' ').trim(); if (['orders', 'opd', 'gsv'].includes(f.k)) { if (b[f.k] === undefined && pick !== null) { b[f.k] = pick; if (!agree) odd.add(f.k); } if (f.k === 'gsv') at = 'plus'; } else if (t && !b[f.k]) b[f.k] = f.k === 'month' ? monthIn(t) : f.k === 'launch' ? dateIn(t) : t.slice(0, 80); continue; }
    if (f.sec === 'tot') { const k = f.k === 'adj' ? 'adj' : 'net'; if (b[k] === undefined && pick !== null) { b[k] = pick; if (!agree) odd.add(k); } at = f.k === 'adj' ? 'minus' : 'after'; continue; }
    if (f.sec === 'plus' || f.sec === 'minus') at = f.sec; const key = `${f.sec}.${f.k}`; if (seen.has(key) && (b[f.sec][f.k] || pick === null)) continue; seen.add(key); b[f.sec][f.k] = pick === null ? 0 : Math.abs(pick); if (!agree) odd.add(key); else odd.delete(key);
  }
  return { bill: b, odd: [...odd], hits };
}
/* The same picture read twice, as it is and drawn straight: the lines of both together, each with all its readings. */
export function joinRows(A, B) {
  const key = q => { const f = nameOf(q.label); return f ? `${f.sec}.${f.k}` : ''; }, at = q => ALL.findIndex(x => `${x[0]}.${x[1]}` === key(q)); if (!A || !B) return A || B; const n = L => new Set(L.map(key).filter(Boolean)).size; if (n(B) > n(A)) [A, B] = [B, A];
  const out = A.map(q => ({ ...q, n: [...(q.n || [])] })); for (const q of B) { const k = key(q); if (!k) continue; const o = out.find(x => key(x) === k); if (o) { o.n.push(q.text, ...(q.n || [])); if (numIn(o.text) === null && !String(o.text).trim()) o.text = q.text; } else { const i = out.findIndex(x => key(x) && at(x) > at(q)); out.splice(i < 0 ? out.length : i, 0, { ...q, n: [...(q.n || [])] }); } } return out;
}
/* Where the readings of a number differ, the two sums of the bill say which one is right. Up to two numbers are changed, and only when a single way makes both sums fit. They stay marked, so that they are looked at. */
export function settleBill(rows) {
  const R = readBill(rows), whole = b => has(b.adj) && has(b.net); if (whole(R.bill) && checkBill(R.bill).ok) return R;
  // Only the adjusted payout is missing, and all other lines together give the net payout: then it is their sum. It stays marked.
  const c0 = checkBill(R.bill); if (!has(R.bill.adj) && has(R.bill.net) && c0.plus > 0 && c0.minus > 0 && Math.abs(c0.plus - c0.minus - c0.net) < 1) return { ...R, bill: { ...R.bill, adj: c0.plus }, odd: [...new Set([...R.odd, 'adj'])] };
  const L = rows.map((q, i) => { if (Array.isArray(q)) return null; const f = nameOf(q.label); if (!f || !['plus', 'minus', 'tot'].includes(f.sec)) return null; const c = [...new Set([q.text, ...(q.n || [])].map(numIn).filter(v => v !== null))]; return c.length > 1 ? { i, c, k: f.sec === 'tot' ? (f.k === 'adj' ? 'adj' : 'net') : `${f.sec}.${f.k}` } : null; }).filter(Boolean);
  const one = L.flatMap(x => x.c.map(v => [x, v])), put = (T, [x, v]) => T.map((q, i) => (i === x.i ? { ...q, text: String(v), n: [] } : q)), found = new Map(), look = W => { const q = readBill(W.reduce(put, rows)); if (whole(q.bill) && checkBill(q.bill).ok) found.set(JSON.stringify([q.bill.plus, q.bill.minus, q.bill.adj, q.bill.net]), { ...q, odd: [...new Set([...q.odd, ...W.map(([x]) => x.k)])] }); };
  for (const a of one) look([a]); if (!found.size && one.length < 40) for (let i = 0; i < one.length; i++) for (let j = i + 1; j < one.length; j++) if (one[i][0] !== one[j][0]) look([one[i], one[j]]); return found.size === 1 ? [...found.values()][0] : R;
}
// Several pictures of one bill can come in any order. The one that starts higher on the bill goes first.
export const startsAt = rows => Math.min(999, ...rows.map(q => { const f = nameOf(Array.isArray(q) ? q[0] : q.label); return f ? ALL.findIndex(x => x[0] === f.sec && x[1] === f.k) : 999; }));
export const billStore = rows => { const q = rows.find(q => { const f = nameOf(Array.isArray(q) ? q[0] : q.label); return f && f.sec === 'top' && f.k === 'name'; }); return q ? String(Array.isArray(q) ? q[1] : q.text || '').trim() : ''; };
export const alike = (a, b) => near(bare(a).replace(/^blr|^bengaluru|^bangalore/, ''), bare(b).replace(/^blr|^bengaluru|^bangalore/, ''));
/* A sheet from Excel or CSV: one line for each item, or one line for each store with the items as column names. Gives one list of rows for each store. */
export function sheetBills(table) {
  const t = table.map(r => r.map(x => String(x ?? '').trim())), head = t.findIndex(r => r.filter(c => c && nameOf(c)).length >= 8);
  if (head >= 0) return t.slice(head + 1).filter(r => r.filter(Boolean).length >= 5).map(r => t[head].map((h, i) => [h, r[i] || '']).filter(x => x[0]));
  const L = t.map(r => { const c = r.filter(Boolean); return c.length > 1 ? [c.find(x => nameOf(x)) || c[0], c[c.length - 1]] : null; }).filter(Boolean); return L.length ? [L] : [];
}
// Lines of plain text, from a PDF or a message: the name first, the value last.
export const textRows = lines => lines.map(l => { const s = (Array.isArray(l) ? l.filter(Boolean).join('  ') : String(l)).trim(), m = s.match(/^(.*?[A-Za-z%).].*?)(?:\t+|\s{2,}|\s*[:=]\s*|\s+(?=[-−(₹]?\s*[\d,]+(?:\.\d+)?\)?$))(.+)$/); return m ? [m[1].trim(), m[2].trim()] : null; }).filter(Boolean);
export const plusOf = b => r2(sum(PLUS.map(([k]) => (b.plus || {})[k])) + sum((b.xplus || []).map(x => x[1]))), minusOf = b => r2(sum(MINUS.map(([k]) => (b.minus || {})[k])) + sum((b.xminus || []).map(x => x[1])));
// Does the bill add up? Two sums must be right: the lines make the adjusted payout, and that less the deductions makes the net.
export function checkBill(b) { const p = plusOf(b), m = minusOf(b), adj = has(b.adj) ? num(b.adj) : p, net = has(b.net) ? num(b.net) : r2(p - m); return { plus: p, minus: m, adj, net, offA: r2(adj - p), offB: r2(adj - m - net), ok: Math.abs(adj - p) < 1 && Math.abs(adj - m - net) < 1 && net > 0 }; }
export const linesOf = (b, side) => { const L = side === 'plus' ? PLUS : MINUS, o = b[side] || {}, mon = shortMonth(b.month); return { on: [...L.filter(([k]) => num(o[k])).map(([k]) => [k, SAY[k] + (DATED.includes(k) ? ` – ${mon}` : ''), num(o[k])]), ...(b[side === 'plus' ? 'xplus' : 'xminus'] || []).filter(x => num(x[1])).map(([n, v], i) => [`x${i}`, n, num(v)])], nil: L.filter(([k]) => !num(o[k])).map(([k]) => SAY[k] + (DATED.includes(k) ? ` – ${mon}` : '')) }; };
const NAMES = 'January February March April May June July August September October November December'.split(' ');
export const longMonth = m => (m ? `${NAMES[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}` : ''), shortMonth = m => (m ? `${NAMES[Number(m.slice(5)) - 1].slice(0, 3)}'${m.slice(2, 4)}` : ''), dmyLong = d => (d ? `${d.slice(8)}-${NAMES[Number(d.slice(5, 7)) - 1].slice(0, 3)}-${d.slice(0, 4)}` : '');

/* ---------- GST and the invoice ---------- */
export const STATES = { 1: 'Jammu and Kashmir', 2: 'Himachal Pradesh', 3: 'Punjab', 4: 'Chandigarh', 5: 'Uttarakhand', 6: 'Haryana', 7: 'Delhi', 8: 'Rajasthan', 9: 'Uttar Pradesh', 10: 'Bihar', 18: 'Assam', 19: 'West Bengal', 20: 'Jharkhand', 21: 'Odisha', 22: 'Chhattisgarh', 23: 'Madhya Pradesh', 24: 'Gujarat', 27: 'Maharashtra', 29: 'Karnataka', 30: 'Goa', 32: 'Kerala', 33: 'Tamil Nadu', 34: 'Puducherry', 36: 'Telangana', 37: 'Andhra Pradesh' };
export const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
// The last letter of a GSTIN is worked out from the others, so a wrong one is noticed.
export function gstinOk(s) { if (!GSTIN.test(s)) return false; const abc = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'; let t = 0; for (let i = 0; i < 14; i++) { const p = abc.indexOf(s[i]) * (i % 2 ? 2 : 1); t += Math.floor(p / 36) + (p % 36); } return abc[(36 - (t % 36)) % 36] === s[14]; }
const code = g => String(g || '').slice(0, 2);
export const fyOf = d => { const [y, m] = d.split('-').map(Number), a = m >= 4 ? y : y - 1; return `${String(a).slice(2)}-${String(a + 1).slice(2)}`; };
export const splitNo = no => { const m = String(no || '').match(/^(.*?)(\d+)$/); return m ? { head: m[1], n: Number(m[2]), pad: m[2].length } : null; };
// Numbers run on without a gap inside one financial year and start again at 1 in April.
export function nextNo(biz, invoices, date) {
  const fy = fyOf(date), pat = (biz && biz.series) || 'INV/{fy}/', head = pat.replace('{fy}', fy), used = invoices.filter(x => String(x.no).startsWith(head)).map(x => (splitNo(x.no) || {}).n || 0), last = biz && biz.last && String(biz.last).startsWith(head) ? (splitNo(biz.last) || {}).n || 0 : 0;
  return head + String(Math.max(0, last, ...used) + 1).padStart(3, '0');
}
// An invoice is deleted, but Zepto has it: its number must never be given again. What to change in the business details for that, or null.
export function closeNo(biz, rest, no, date) {
  const a = splitNo(no), n = splitNo(nextNo(biz, rest, date)), o = { ...(a && n && a.head === n.head && n.n <= a.n ? { last: no } : {}), ...(biz.old && biz.old.no === no ? { old: null } : {}) };
  return Object.keys(o).length ? o : null;
}
export const seriesOf = no => { const s = splitNo(no); return s ? s.head.replace(/\d{2}-\d{2}(?=[/-]?$)/, '{fy}') : ''; };
export const noOk = no => /^[A-Za-z0-9/-]{1,16}$/.test(no) && /\d$/.test(no);
const ONE = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'], TEN = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const two = n => (n < 20 ? ONE[n] : TEN[Math.floor(n / 10)] + (n % 10 ? `-${ONE[n % 10]}` : '')), three = n => [n >= 100 ? `${ONE[Math.floor(n / 100)]} Hundred` : '', two(n % 100)].filter(Boolean).join(' ');
export function inWords(v) { const t = Math.round(num(v) * 100), rs = Math.floor(t / 100), ps = t % 100, w = [[1e7, 'Crore'], [1e5, 'Lakh'], [1e3, 'Thousand']]; let n = rs, out = []; for (const [k, l] of w) { const q = Math.floor(n / k); if (q) out.push(`${q > 99 ? inWords0(q) : two(q)} ${l}`); n %= k; } if (n) out.push(three(n)); return `Indian Rupees ${out.join(' ') || 'Zero'}${ps ? ` and ${two(ps)} Paise` : ''} Only`; }
const inWords0 = q => [q >= 1000 ? `${two(Math.floor(q / 1000))} Thousand` : '', three(q % 1000)].filter(Boolean).join(' ');

// What is still missing before an invoice can be made.
export const needs = (biz, st) => { const b = biz || {}, y = b.buyer || {}, l = (st && st.letter) || {}; return [[b.name, 'Business name'], [b.address, 'Business address'], [b.gstin, 'Your GSTIN'], [y.name, 'Zepto’s name'], [y.address, 'Zepto’s address'], [y.gstin, 'Zepto’s GSTIN'], [l.address, 'Store address']].filter(x => !x[0]).map(x => x[1]); };
/* Everything the invoice prints, fixed at the moment it is made. */
export function makeInvoice({ biz, st, bill, no, date }) {
  const c = checkBill(bill), b = biz, y = b.buyer || {}, l = st.letter || {}, g = gstOf(c.net, { rate: num(b.rate) || 18, from: b.gstin, to: y.gstin }), last = `${bill.month}-${String(daysIn(bill.month)).padStart(2, '0')}`, start = st.launch && st.launch.slice(0, 7) === bill.month ? st.launch : `${bill.month}-01`;
  const { sign, last: _l, series, ...seller } = b, { got, at, by, src, ...kept } = bill;
  return { biz: b.id, storeId: bill.storeId, month: bill.month, no, date, seller, store: { name: bill.name || l.branch || st.name, address: [l.address, [l.city, STATES[Number(code(b.gstin))]].filter(Boolean).join(', ')].filter(Boolean).join(', ') + (l.pin ? ` – ${l.pin}` : ''), code: bill.code || st.vendor || '', agreement: st.agreement || '', poc: st.poc || y.poc || '' }, period: [start, last], bill: { ...kept, adj: c.adj, net: c.net }, ...g };
}
/* ---------- filling the details from an old invoice ----------
   lines: the words of the PDF from the top down, each line as its pieces from left to right. */
export function readInvoice(lines) {
  const L = lines.map(r => r.map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean)).filter(r => r.length), flat = L.map(r => r.join(' ')), all = flat.join('\n'), out = { biz: { buyer: {} }, store: {} }, gst = [...new Set((all.match(/\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]/g) || []))];
  const from = re => { const i = flat.findIndex(x => re.test(x)); return i; }, val = re => { const m = all.match(re); return m ? m[1].replace(/\s+/g, ' ').trim() : ''; };
  const bill = from(/bill\s*to/i), g0 = from(/GSTIN/); if (!gst.length || bill < 0) return null;
  const left = i => (L[i] || [])[0] || '', skip = /tax invoice|original for|invoice no|invoice date|place of supply|reverse charge|payout month|service period|agreement|agmt|franchisee|duplicate|^\d{2}-[A-Z][a-z]{2}-\d{4}$/i, cut = s => s.replace(/\s*(TAX INVOICE|ORIGINAL FOR.*|Invoice No\..*|Invoice Date.*|Place of Supply.*|Reverse Charge.*|Payout Month.*|Service Period.*|Agreement.*)$/i, '').trim();
  const top = []; for (let i = 0; i < g0; i++) { const s = cut(left(i)); if (s && !skip.test(s)) top.push(s); } Object.assign(out.biz, { name: top[0] || '', address: top.slice(1).join('\n').replace(/,\s*$/, ''), gstin: gst[0], pan: gst[0].slice(2, 12) });
  const y = []; for (let i = bill + 1; i < L.length; i++) { const s = cut(left(i)); if (/GSTIN/.test(s) || /GSTIN/.test(flat[i])) break; if (s && !skip.test(s)) y.push(s); } const nm = (y[0] || '').match(/^(.*?)\s*(\(.*\))?$/) || []; Object.assign(out.biz.buyer, { name: nm[1] || '', was: nm[2] || '', address: y.slice(1).join('\n'), gstin: gst[1] || '', pan: gst[1] ? gst[1].slice(2, 12) : '', cin: val(/CIN:?\s*([A-Z]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6})/) });
  const no = val(/Invoice No\.?\s*:?\s*([A-Za-z0-9/-]+\d)/i), date = dateIn2(val(/Invoice Date\s*:?\s*(\d{1,2}[-/. ][A-Za-z0-9]{2,9}[-/. ]\d{4})/i)), agr = all.match(/(?:agmt|agreement)[\s\S]{0,160}?(\d{1,2}-[A-Za-z]{3}-\d{4})/i);
  out.biz.last = no; out.biz.series = seriesOf(no); out.date = date; out.no = no; out.biz.sac = val(/\b(99\d{4})\b/) || '998599'; out.biz.court = val(/Subject to\s+([A-Za-z ]+?)\s+jurisdiction/i); out.biz.buyer.poc = val(/([\w.+-]+@[\w-]+\.[\w.]+)/);
  out.store = { vendor: val(/Vendor Code:?\s*([A-Z]{1,4}-?\d+)/i), agreement: agr ? dateIn2(agr[1]) : '', name: val(/Zepto store\s+(\S.*?)\s+[–-]\s+[A-Z][a-z]+\s+\d{4}/), month: monthIn(val(/Payout Month\s*:?\s*([A-Za-z]+ \d{4})/i)), premises: val(/Store premises:?\s*([\s\S]*?\d{6})/i) };
  const sl = all.match(/slab\s+([\d,]+)\s+to\s+([\d,]+)\s*(\([^)]*\))?/i); if (sl) out.store.slab = { from: numIn(sl[1]), to: numIn(sl[2]), note: sl[3] || '' };
  const p = out.store.premises.match(/^(.*?),\s*([A-Za-z ]+),\s*([A-Za-z ]+?)\s*[–-]\s*(\d{6})$/); if (p) Object.assign(out.store, { address: p[1], city: p[2].trim(), pin: p[4] }); return out;
}
const dateIn2 = t => { const m = String(t || '').match(/(\d{1,2})[-/. ]([A-Za-z]{3})[a-z]*[-/. ](\d{4})/); if (m) { const i = MON.indexOf(m[2].toLowerCase()); return i < 0 ? '' : `${m[3]}-${String(i + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`; } const n = String(t || '').match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/); return n ? `${n[3]}-${n[2].padStart(2, '0')}-${n[1].padStart(2, '0')}` : ''; };
