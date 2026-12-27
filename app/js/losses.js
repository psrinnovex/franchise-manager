// Zepto's two loss reports of a month, as Excel or CSV: the shrinkage report and the DQ loss report, both with one row for each item and day. Every day gets its own two numbers. They are for the daily store metrics: Zepto's monthly bill has all losses in it already. The files are read on this phone and sent nowhere.
import * as C from './core.js';
import { alike } from './bill.js';

const low = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, ''), two = n => String(n).padStart(2, '0'), r2 = v => Math.round(v * 100) / 100 || 0;
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
// The day of a row: a date of Excel, 2026-12-25, 25/12/2026 or 25 Dec 2026.
export function dayIn(v) {
  const day = (y, m, d) => { const s = `${y}-${two(m)}-${two(d)}`, x = new Date(`${s}T00:00:00Z`); return Number.isNaN(x.getTime()) || x.getUTCDate() !== Number(d) ? '' : s; }, s = String(v ?? '').trim(), n = Number(s);
  if (s && n > 40000 && n < 60000) return new Date((Math.floor(n) - 25569) * 864e5).toISOString().slice(0, 10); let m = s.match(/^(20\d\d)[-/.](\d\d?)[-/.](\d\d?)(?!\d)/); if (m) return day(m[1], m[2], m[3]);
  m = s.match(/^(\d\d?)[-/. ](\d\d?)[-/. ](20\d\d)(?!\d)/); if (m) return day(m[3], m[2], m[1]); m = s.toLowerCase().match(/^(\d\d?)[-/. ]*([a-z]{3})[a-z]*[-/., ]*(20\d\d)(?!\d)/); return m && MON.includes(m[2]) ? day(m[3], MON.indexOf(m[2]) + 1, m[1]) : '';
}
const money = v => { if (typeof v === 'number') return v; const s = String(v ?? '').replace(/[₹,\s]/g, '').replace(/^[–—−]/, '-').replace(/^\((.*)\)$/, '-$1'), n = Number(s); return s && Number.isFinite(n) ? n : 0; };
/* One table of a file, or null when it is not one of these reports.
   Shrinkage by day has a date and inhouse_net_amount: it can be plus or minus, and it is kept with the sign of the file. DQ loss has no sign in the file. It is money lost, so the app shows it with a minus. Its second sheet, the summary of the month, has no days and is not used.
   DQ loss has a date and dq_value. */
export function lossTable(rows) {
  for (let h = 0; h < Math.min(12, rows.length); h++) {
    const H = rows[h].map(low), at = f => H.findIndex(f), is = (...L) => at(x => L.includes(x)), day = at(x => /^(crt|created?|report|order)?(date|day)$/.test(x)), dq = is('dqvalue', 'dqamount', 'dqloss', 'dqlossamount', 'dqlossvalue'), net = is('inhousenetamount'), all = is('shrinkageamount', 'shrinkagevalue', 'shrinkageloss');
    const kind = day >= 0 && dq >= 0 ? 'defLoss' : day >= 0 && (net >= 0 || all >= 0) ? 'shrink' : day < 0 && all >= 0 && net >= 0 ? 'month' : ''; if (!kind) continue;
    const amt = kind === 'defLoss' ? dq : kind === 'month' ? all : net >= 0 ? net : all, store = is('storename', 'store', 'mhname', 'darkstore'), item = is('skuname', 'itemname', 'productname', 'item'), qty = kind === 'defLoss' ? is('dq', 'dqqty', 'qty', 'quantity') : is('inhousenet', 'inhousenetqty', 'shrinkageqty', 'qty'), made = at(x => /updatets$|updatedat$/.test(x));
    return { kind, L: rows.slice(h + 1).filter(r => r.some(c => c !== '' && c != null)).map(r => ({ d: day >= 0 ? dayIn(r[day]) : '', v: money(r[amt]), q: qty >= 0 ? money(r[qty]) : null, n: item >= 0 ? String(r[item] ?? '').trim() : '', s: store >= 0 ? String(r[store] ?? '').trim() : '' })).filter(r => r.d || kind === 'month'), made: made >= 0 ? rows.slice(h + 1).map(r => dayIn(r[made])).sort().pop() || '' : '' };
  }
  return null;
}
/* All tables of one file. mine: the names of the store that is open. others: [[name, names], ...] of the other stores, so a file of another store is not put into this one.
   Gives null when it is another kind of file, {err, x} or {days: {day: {shrink or defLoss: rupees}}, loss: [{kind, n: days, from, to}], store, of(day): the items of that day as a small file}. */
export function lossFile(tabs, { mine = [], others = [] } = {}) {
  let T = tabs.map(lossTable).filter(Boolean); if (!T.some(t => t.kind !== 'month' && t.L.length)) return T.length ? { err: 'lempty' } : null;
  const names = [...new Set(T.flatMap(t => t.L.map(r => r.s)))].filter(Boolean), fit = (n, L) => Math.max(0, ...L.filter(Boolean).map(m => alike(m, n))), best = names.map(n => [fit(n, mine), n]).sort((a, b) => b[0] - a[0])[0] || [0, ''];
  const other = others.map(([name, L]) => [fit(best[1], L), name]).sort((a, b) => b[0] - a[0])[0]; if (names.length > 1 ? best[0] < 0.6 : other && other[0] > 0.7 && other[0] > best[0]) return { err: 'lstore', x: names.length > 1 ? names.slice(0, 3).join(', ') : best[1] };
  if (names.length > 1) T = T.map(t => ({ ...t, L: t.L.filter(r => r.s === best[1]) }));
  const days = {}, loss = [], rows = new Map();
  for (const kind of ['shrink', 'defLoss']) {
    const P = T.filter(t => t.kind === kind), made = P.map(t => t.made).sort().pop() || '', L = P.flatMap(t => t.L).filter(r => !made || r.d < made); if (!L.length) continue;   // The day on which the file was made was not over yet.
    const S = new Map(); for (const r of L) { S.set(r.d, (S.get(r.d) || 0) + r.v); const k = `${kind}|${r.d}`; (rows.get(k) || rows.set(k, []).get(k)).push(r); }
    // A day in between without a row had no loss.
    const D = [...S.keys()].sort(), from = D[0], to = D[D.length - 1]; let n = 0; for (let d = from; d <= to; d = C.addDays(d, 1)) { (days[d] ??= {})[kind] = r2(S.get(d) || 0); n++; }
    loss.push({ kind, n, from, to });
  }
  if (!loss.length) return { err: 'lempty' };
  const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`, of = d => { const K = ['shrink', 'defLoss'].filter(k => days[d] && k in days[d]); return K.length ? new File(['\ufeff', ['Report,Date,Store,Item,Quantity,Amount', ...K.flatMap(k => { const w = k === 'shrink' ? 'Shrinkage' : 'DQ loss', at = n => [w, d, best[1], ...n].map(cell).join(','); return [...(rows.get(`${k}|${d}`) || []).sort((a, b) => b.v - a.v).map(r => at([r.n, r.q ?? '', r2(r.v)])), at(['Total', '', days[d][k]])]; })].join('\r\n')], `${K.map(k => (k === 'shrink' ? 'Shrinkage' : 'DQ loss')).join(' and ')} ${d}.csv`, { type: 'text/csv' }) : null; };
  return { days, loss, store: best[1], of };
}
// For the boxes of a day the numbers of a file are as sure as if a person had typed them.
export const asRead = days => Object.fromEntries(Object.entries(days).map(([d, n]) => [d, Object.fromEntries(Object.entries(n).map(([k, v]) => [k, { cand: [[String(v), 2]], fit: 1, share: 1, soft: 0 }]))]));
