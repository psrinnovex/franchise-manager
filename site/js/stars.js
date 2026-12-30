// The star lists: who did best on a day, in a week or in a month, in one shift or in the whole store. Packers, putaway and return associates each have their own list.
// One small record for each store goes to the phones of its people (see buildFeeds in core.js), and each phone makes every list from it by itself, so a tap needs no waiting.
// It holds names, points, IPP, orders and quantity. Never what somebody earns.
export const STAR_TEAMS = ['packer', 'putaway', 'ret'], STAR_ROOM = 120000;   // letters: the database takes up to 200,000
const DAY = 864e5, day = d => Date.parse(`${d}T00:00:00Z`), plus = (d, n) => new Date(day(d) + n * DAY).toISOString().slice(0, 10), gone = (a, b) => Math.round((day(b) - day(a)) / DAY), r1 = v => Math.round(v * 10) / 10, sum = L => L.reduce((a, x) => a + (x || 0), 0);
/* One shift of one person as a short text: person, shift, points and how far over the target for packing, the same for putaway, IPP, orders, quantity, items.
   L: [{date, id, sh, p: [points, over], u: [points, over], ipp, orders, units, items}] */
const num = v => (v === null || v === undefined || !Number.isFinite(v) ? '' : String(Math.round(v)));
export function starPack(storeId, store, shifts, who, L, weekShifts) {
  const ids = Object.keys(who).filter(id => L.some(x => x.id === id)).sort(), at = Object.fromEntries(ids.map((id, i) => [id, i])), d = {};
  for (const x of [...L].sort((a, b) => a.date.localeCompare(b.date) || at[a.id] - at[b.id] || a.sh - b.sh)) if (at[x.id] !== undefined) (d[x.date] ??= []).push([at[x.id], x.sh, ...[x.p, x.u].flatMap(q => (q ? [num(q[0] * 10), num(q[1])] : ['', ''])), num(x.ipp), num(x.orders), num(x.units), num(x.items)].join(','));
  // Newest days first. When the room runs out the older days are left out, and the record says so (cut) and from which day it still holds (from), so the screen can say it too.
  const days = Object.entries(d).sort((a, b) => b[0].localeCompare(a[0])), out = {}; let room = STAR_ROOM, cut = 0; for (const [k, v] of days) { const t = v.join(';'); room -= t.length + 20; if (room < 0) { cut = 1; break; } out[k] = t; }
  return { stars: 1, storeId, store, sh: shifts, who: ids.map(id => [id, who[id][0], who[id][1]]), need: weekShifts, ...(cut ? { cut: 1, from: Object.keys(out).sort()[0] || '' } : {}), d: Object.fromEntries(Object.entries(out).reverse()) };
}
export function starRead(S) {
  const n = v => (v === '' || v === undefined ? null : Number(v)), out = []; for (const [date, t] of Object.entries((S && S.d) || {})) for (const e of t.split(';')) { const [i, sh, pr, po, ur, uo, ipp, orders, units, items] = e.split(',').map(n), w = S.who[i]; if (w) out.push({ date, id: w[0], name: w[1], team: w[2], sh, p: pr === null ? null : [pr / 10, po || 0], u: ur === null ? null : [ur / 10, uo || 0], ipp, orders, units, items }); } return out;
}
// The points of one shift for the list of somebody's own work. A return associate does both, so the better one counts.
const got = x => (x.team === 'packer' ? x.p : x.team === 'putaway' ? x.u : x.p && x.u ? (x.u[0] > x.p[0] || (x.u[0] === x.p[0] && x.u[1] > x.p[1]) ? x.u : x.p) : x.p || x.u), main = x => (x.team === 'packer' ? x.orders : x.team === 'putaway' ? x.units : (x.orders || 0) + (x.units || 0)) || 0;
const better = (a, b) => (b.pts === null) - (a.pts === null) ? (a.pts === null) - (b.pts === null) : b.pts - a.pts || b.over - a.over || main(b) - main(a) || a.name.localeCompare(b.name);
// How many shifts somebody needs to be in a list. One good shift is not better than six.
export const starNeed = (kind, days, week) => (kind === 'week' ? Math.max(1, Math.ceil((week || 3) * (Math.min(7, days) / 7))) : kind === 'month' ? Math.max(1, Math.ceil(days * 0.3)) : 1);
/* One list, best first: [{id, name, team, rank, n: shifts, pts, over, ipp, orders, units, few: shifts still missing, best, gold, top}]. sh: a shift, or null for the whole store.
   In a week or a month somebody belongs to the shift they worked most. gold: how often they were the best of their shift that day, top: how often in the best three. */
export function starList(R, { team, from, to, sh = null, need = 1 }) {
  const all = R.filter(x => x.team === team && x.date >= from && x.date <= to), by = {}; for (const x of all) (by[x.id] ??= []).push(x); const out = [], cups = {};
  const G = {}; for (const x of all) if (got(x)) (G[`${x.date}|${x.sh}`] ??= []).push({ id: x.id, name: x.name, team, pts: Math.min(100, got(x)[0]), over: got(x)[1], orders: x.orders, units: x.units }); for (const L of Object.values(G)) L.sort(better).slice(0, 3).forEach((x, i) => { const c = (cups[x.id] ??= [0, 0]); if (!i) c[0]++; c[1]++; });
  for (const [id, L] of Object.entries(by)) {
    if (sh !== null) { const N = {}; for (const x of L) N[x.sh] = (N[x.sh] || 0) + 1; const most = Number(Object.entries(N).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0]); if (most !== sh) continue; }
    const P = L.map(got).filter(Boolean), I = L.filter(x => x.ipp), w = x => (x.items ? x.items / x.ipp : 1), top = k => L.filter(x => x[k]).sort((a, b) => b[k] - a[k])[0], total = k => (L.some(x => x[k] !== null) ? sum(L.map(x => x[k])) : null), best = Object.fromEntries(['ipp', 'orders', 'units'].map(k => [k, top(k)]).filter(x => x[1]).map(([k, x]) => [k, [x[k], x.date]])), n = L.length;
    out.push({ id, name: L[0].name, team, n, pts: P.length ? Math.min(100, r1(sum(P.map(x => x[0])) / P.length)) : null, over: P.length ? sum(P.map(x => x[1])) / P.length : 0, ipp: I.length ? Math.round(sum(I.map(x => x.ipp * w(x))) / sum(I.map(w))) : null, orders: total('orders'), units: total('units'), best, gold: (cups[id] || [0, 0])[0], top: (cups[id] || [0, 0])[1], few: Math.max(0, need - n) });
  }
  return out.sort((a, b) => !!a.few - !!b.few || better(a, b)).map((x, i) => ({ ...x, rank: i + 1 }));
}
const short = x => [x.name, x.pts, x.ipp, x.orders, x.units];
/* What the first screen shows somebody: the best three of the last day that has numbers, which is yesterday most of the time, and of the week: last week, until this one has two days. Of their own shift, or of the whole store when the shift has nobody else.
   {d: {on, sh, top: [[name, points, ipp, orders, quantity, 1 if it is them]], me: [rank, of, points, ipp, orders, quantity]}, w: the same with the Monday} */
export function podium(S, R, { id = '', team, shift, today }) {
  const i = S.sh.indexOf(shift), mine = R.filter(x => x.team === team && x.date < today && got(x)), one = (from, to, need, sh) => starList(R, { team, from, to, sh, need }).filter(x => x.pts !== null && !x.few);
  const pick = (from, to, need, on) => { let L = i < 0 ? [] : one(from, to, need, i), sh = shift; if (L.filter(x => x.id !== id).length < 2) { const all = one(from, to, need, null); if (all.length > L.length) { L = all; sh = ''; } } if (!L.length) return null; const m = L.findIndex(x => x.id === id); return { on, sh, top: L.slice(0, 3).map(x => [...short(x), x.id === id ? 1 : 0]), me: m < 0 ? null : [m + 1, L.length, ...short(L[m]).slice(1)] }; };
  const dates = [...new Set(mine.filter(x => i < 0 || x.sh === i).map(x => x.date))].sort(), last = dates[dates.length - 1] || [...new Set(mine.map(x => x.date))].sort().pop(), out = {}; if (last && gone(last, today) <= 7) { const d = pick(last, last, 1, last); if (d) out.d = d; }
  const dow = (new Date(day(today)).getUTCDay() + 6) % 7, w0 = plus(today, -dow); for (const w of [w0, plus(w0, -7)]) { if (w === w0 && dates.filter(d => d >= w0).length < 2) continue; const x = pick(w, plus(w, 6), starNeed('week', w === w0 ? dow + 1 : 7, S.need), w); if (x) { out.w = x; break; } } return out.d || out.w ? out : null;
}
