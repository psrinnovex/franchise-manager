// Reads the roster of one shift: a photo, a screenshot or a file with the people of that shift in rows, as Zepto shows it:
// name, employee code, role, the shift, and sometimes a column for each day. A photo is read by where each word stands on it.
// Every name is matched to the staff list, also when a letter was read wrong. A name that is not certain is never used by
// itself: it is given back with a guess, for a person to confirm. Only words go in and rows come out, so it can be tested alone.
import { weekStart, matchStaff } from './core.js';
import { shiftWord, headOf, weekFor } from './readroster.js';
import { workType } from './readpeople.js';

const low = v => String(v ?? '').toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim(), letters = v => (String(v).match(/\p{L}/gu) || []).length, mid = L => { const S = [...L].sort((a, b) => a - b); return S.length ? S[S.length >> 1] : 0; };

/* ---------- names ---------- */
// Letters that a photo often mixes up become the same letter, and spaces do not count.
export const flat = v => String(v ?? '').toLowerCase().replace(/[!|]/g, 'i').replace(/0/g, 'o').replace(/1/g, 'i').replace(/5/g, 's').replace(/8/g, 'b').replace(/6/g, 'g').replace(/[^\p{L}\p{M}]/gu, '').replace(/l/g, 'i').replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/ii/g, 'u');
function steps(a, b) { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; }
export const near = (a, b) => (a && b ? 1 - steps(a, b) / Math.max(a.length, b.length) : 0);
// Who a name is: {s, sure} or {guess}. Sure means the same name, a shorter or longer form that fits one person only, or a letter or two read wrong with nobody else close.
export function nearName(list, text) {
  const n = low(text), f = flat(text); if (f.length < 2) return {};
  const same = list.filter(s => low(s.name) === n || flat(s.name) === f); if (same.length === 1) return { s: same[0], sure: true, k: 1 }; if (same.length) return { guess: same[0], k: 0.9, many: true };
  const g = v => flat(v).replace(/q/g, 'g'), tail = f.length > 4 ? list.filter(s => g(s.name) === g(text)) : []; if (tail.length === 1) return { s: tail[0], sure: true, k: 0.98 };   // a small g is often read as q
  const W = n.split(' ').filter(w => letters(w)), part = matchStaff(list, n); if (part && (W.filter(w => w.length > 1).length > 1 || (W[0].length > 4 && low(part.name).split(' ')[0] === W[0]))) return { s: part, sure: true, k: 0.97 };
  const longer = list.filter(s => { const P = low(s.name).split(' '); return P.filter(w => w.length > 1).length > 1 && P.every(w => W.includes(w)); }); if (longer.length === 1) return { s: longer[0], sure: true, k: 0.96 };
  const L = list.map(s => [near(f, flat(s.name)), s]).sort((a, b) => b[0] - a[0]), [a, b] = L; if (!a || a[0] < 0.7) return part ? { guess: part, k: 0.6 } : {};
  return a[0] >= 0.86 && (!b || a[0] - b[0] >= 0.1) ? { s: a[1], sure: true, k: a[0], near: true } : !b || a[0] - b[0] >= 0.04 ? { guess: a[1], k: a[0] } : {};
}
// "EMPOO00I53" is EMP0000153. Gives '' when the numbers could not be read, and null when it is not a code at all.
export function codeOf(v) {
  const x = String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''), num = t => t.replace(/[OQD]/g, '0').replace(/[IL]/g, '1').replace(/S/g, '5').replace(/B/g, '8').replace(/Z/g, '2').replace(/G/g, '6'), m = x.match(/^[EF][MN][PRF](.{4,9})$/);
  if (m) { const d = num(m[1]); return /^\d{5,9}$/.test(d) ? `EMP${d}` : /\d/.test(m[1]) ? '' : null; } return /^[A-Z]{1,5}\d{4,10}$/.test(x) ? x : null;
}
const ROLE = /^(fr|dh|oh|0h|fk)[_\s]/i, isRole = v => ROLE.test(String(v).trim()) || /^(fr|dh)$/i.test(String(v).trim());

/* ---------- the shift ---------- */
// The shift that a few words name: "First Shift Roster", "2nd Shift B 3PM 12AM", "NIGHT", "11 PM to 8 AM". Null when they do not.
export function shiftSaid(v, shifts) {
  const x = low(v); if (!x) return null; let i = /\b(1 ?st|first|shift (1|i|a|one))\b/.test(x) && /\bsh/.test(x) ? 0 : /\b(2 ?nd|second|shift (2|ii|two))\b/.test(x) && /\bsh/.test(x) ? 1 : /\b(3 ?rd|third|shift (3|iii|three))\b/.test(x) && /\bsh/.test(x) ? 2 : -1; if (i >= 0) return shifts[i] ? shifts[i].name : null;
  const by = shifts.find(s => new RegExp(`(^| )${low(s.name)}( |$)`).test(x)); if (by) return by.name; if (/\b(afternoon|evening|noon)\b/.test(x)) { const s = shifts.find(s => /after|noon|even/i.test(s.name)); if (s) return s.name; }
  const t = String(v).toLowerCase().replace(/g(?=\s?am)/g, '6').match(/(\d{1,2}(?:[:.]\d\d)?)\s*([ap]\.?m\.?)\s*(?:-|–|to|\s)\s*(\d{1,2}(?:[:.]\d\d)?)\s*([ap]\.?m\.?)/); if (t) { const w = shiftWord(`${t[1]} ${t[2].replace(/\./g, '')} - ${t[3]} ${t[4].replace(/\./g, '')}`, shifts); return w && w !== 'O' ? w : null; } return null;
}
const offText = v => { const x = low(v); return /\bw ?o\b|week ?(ly)? ?o[fl1]?|\bw(ee|e)k ?of|\boff?\b/.test(x) && !/\d ?[ap]m|shift/.test(x); };

/* ---------- a photo: words to rows of cells ---------- */
// lines: from photoWords. w, h: the size it was read at. at: [left, top, right, bottom], the part of the picture that was read.
export function cellsOfPhoto({ lines, w, h }, at = [0, 0, 1, 1]) {
  const X = v => at[0] + (v / w) * (at[2] - at[0]), Y = v => at[1] + (v / h) * (at[3] - at[1]), out = [];
  for (const l of lines) {
    const W = l.filter(q => /[\p{L}\p{N}]/u.test(q.t)).sort((a, b) => a.x0 - b.x0); if (!W.length) continue; const tall = mid(W.map(q => q.y1 - q.y0)) || 1, cells = []; let end = null, last = '';
    for (const q of W) { const t = q.t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}!.]+$/gu, ''), code = codeOf(t) !== null, role = isRole(t), c = cells[cells.length - 1]; if (!t) continue; if (!c || q.x0 - end > tall * 1.15 || code || role || last === 'code') cells.push({ t, x0: X(q.x0), x1: X(q.x1), w: [[t, X(q.x0)]] }); else { c.t += ` ${t}`; c.x1 = X(q.x1); c.w.push([t, X(q.x0)]); } end = q.x1; last = code ? 'code' : ''; }
    if (cells.length) out.push({ y: Y((mid(W.map(q => q.y0)) + mid(W.map(q => q.y1))) / 2), tall: tall / h * (at[3] - at[1]), cells });
  }
  return out.sort((a, b) => a.y - b.y);
}
// The rows of an Excel, CSV or PDF file in the same form. Each column has its own place.
export const cellsOfTable = rows => rows.map((r, i) => ({ y: i, tall: 0.4, cells: r.map((v, j) => ({ t: String(v ?? '').replace(/\s+/g, ' ').trim(), v, x0: j, x1: j + 0.5 })).filter(c => c.t) })).filter(r => r.cells.length);

/* ---------- rows to people ---------- */
const HEAD = /^(s ?no|sl ?no|sr ?no|no|name|names|employee|emp|staff|code|id|role|roles|shift|shifts|designation|date|day|store|roster|total|count|present|week|weekly|off|status|remarks?|timing|time|phone|mobile|first|second|third|1st|2nd|3rd|morning|evening|afternoon|night|zepto|list|of|the|for|to|and|details)$/;
const isHead = t => { const W = low(t).split(' ').filter(w => letters(w)); return !W.length || W.filter(w => HEAD.test(w)).length >= Math.max(1, W.length * 0.6); };
// The days stand at even distances, so a heading that was not read is put where it must be.
export function evenHeads(H) {
  const L = H.filter(h => h.wd >= 0), n = L.length; if (n < 3 || n > 7) return H; const mx = L.reduce((a, h) => a + h.wd, 0) / n, my = L.reduce((a, h) => a + h.x, 0) / n, vx = L.reduce((a, h) => a + (h.wd - mx) ** 2, 0); if (!vx) return H; const k = L.reduce((a, h) => a + (h.wd - mx) * (h.x - my), 0) / vx, at = d => my + (d - mx) * k; if (k <= 0 || L.some(h => Math.abs(at(h.wd) - h.x) > k * 0.25)) return H;
  const half = mid(L.map(h => h.x - h.x0)); return Array.from({ length: 7 }, (_, d) => L.find(h => h.wd === d) || { x: at(d), x0: at(d) - half, wd: d, n: 0, y: L[0].y, week: L[0].week }).filter(h => h.x > 0 && h.x < 1.02);
}
export function dayHeads(R, week) {
  let best = []; for (const r of R.slice(0, 14)) { const H = r.cells.map(c => { const h = headOf(c.v !== undefined ? c.v : c.t, week); return h && !(h.wd === -1) ? { x: (c.x0 + c.x1) / 2, x0: c.x0, ...h, y: r.y } : null; }).filter(Boolean); if (H.length >= 3 && H.length > best.length) best = H; }
  if (best.length) { const w = weekFor(best, week); best = best.map(h => ({ ...h, wd: h.date ? (new Date(`${h.date}T12:00:00`).getDay() + 6) % 7 : h.wd, week: w })); } return best;
}
/* Every person in one reading. codes: {employee code: person or '-'} and who: {name: person or '-'}, both chosen or seen before on this phone. */
export function readRows(R, { list, shifts, codes = {}, who = {}, heads = [] }) {
  const edge = heads.length ? Math.min(...heads.map(h => h.x0)) - 0.004 : Infinity, top = heads.length ? heads[0].y : -1, byCode = new Map(list.filter(s => codeOf(s.code)).map(s => [codeOf(s.code), s])), out = [], votes = [], find = id => list.find(s => s.id === id);
  const look = t => { const k = low(t); if (who[k] === '-') return { skip: true, k: 1 }; if (who[k] && find(who[k])) return { s: find(who[k]), sure: true, k: 1 }; const a = nearName(list, t); if (a.sure && a.k === 1) return a; const m = String(t).match(/^\S{1,2}\s+(.{3,})$/), b = m ? nearName(list, m[1]) : {}; return (b.k || 0) > (a.k || 0) && (b.sure || !a.sure) ? b : a; };
  for (const r of R) {
    const line = r.cells.map(c => c.t).join('  '), said = shiftSaid(line, shifts), P = r.cells.filter(c => c.x0 < edge), ci = P.findIndex(c => codeOf(c.t) !== null), ri = P.findIndex(c => isRole(c.t)), code = ci >= 0 ? codeOf(P[ci].t) : '', role = ri >= 0 ? P[ri].t : '';
    if (said) votes.push([said, ci >= 0 || ri >= 0 ? 1 : 2]); if (r.y <= top && ci < 0) continue;
    const word = c => letters(c.t) >= 2 && codeOf(c.t) === null && !isRole(c.t) && !isHead(c.t) && !shiftSaid(c.t, shifts) && !offText(c.t) && !headOf(c.t, '2026-01-05'), T = P.filter(word), pick = []; let known = code && (codes[code] === '-' ? '-' : find(codes[code]) || byCode.get(code));
    if (ci >= 0) { const b = P.slice(0, ci).filter(word), a = P.slice(ci + 1, ri > ci ? ri : undefined).filter(word); if (b.length) { pick.push({ t: b.map(c => c.t).join(' '), x0: b[0].x0, w: b.flatMap(c => c.w || []) }); if (b.length > 1) pick.push(b[b.length - 1]); } else if (a.length) pick.push(a[0]); } else { pick.push(...T); for (let i = 1; i < T.length; i++) pick.push({ t: `${T[i - 1].t} ${T[i].t}`, x0: T[i - 1].x0 }); }
    let best = null; for (const c of pick) { const m = look(c.t); if (!best || (m.k || 0) + (m.sure ? 1 : 0) > (best.m.k || 0) + (best.m.sure ? 1 : 0)) best = { c, m }; } if (!best && !known) { if (ci < 0 && ri < 0) continue; best = { c: { t: '', x0: 0 }, m: {} }; }
    const m = known === '-' ? { skip: true } : known ? { s: known, sure: true, k: 1 } : best.m; out.push({ y: r.y, x: best ? best.c.x0 : 0, w: (best && best.c.w) || [], name: best ? best.c.t : known.name || '', code, role, s: m.sure ? m.s : null, guess: m.sure ? null : m.guess || null, skip: !!m.skip, k: m.k || 0, shift: shiftSaid(P.filter(c => c !== (best || {}).c).map(c => c.t).join('  '), shifts) || '', tag: ci >= 0 || ri >= 0 });
  }
  // Without codes and roles, a line is a person only when it stands where the names stand.
  const sure = out.filter(p => p.s || p.skip), tags = out.filter(p => p.tag).length, x = mid((sure.length ? sure : out.filter(p => p.tag)).map(p => p.x)), wide = heads.length || R.some(r => r.cells.some(c => c.x1 > 1)) ? 0.6 : 0.045;
  // A serial number or a line of the table that was read as letters stands left of the names, and is not a part of the name.
  if (sure.length) for (const p of out) if (!p.s && !p.skip && p.w.length > 1 && x - p.x > 0.012) { const W = p.w.filter(q => q[1] > x - 0.012); if (W.length && W.length < p.w.length) { p.name = W.map(q => q[0]).join(' '); p.x = W[0][1]; const m = look(p.name); if (m.sure) { p.s = m.s; p.k = m.k; } else if (m.guess) { p.guess = m.guess; p.k = m.k; } p.skip = !!m.skip; } }
  const keep = out.filter(p => p.s || p.skip || (tags >= 2 && tags >= out.length * 0.4 ? p.tag : sure.length ? Math.abs(p.x - x) < wide && letters(p.name) >= 4 : letters(p.name) >= 4));
  return { rows: keep, votes };
}
// Two or three readings of the same photo together: each person's best reading counts. A line that says two different people is left for a person to choose.
export function together(A) {
  const gap = L => { const D = L.slice(1).map((p, i) => p.y - L[i].y).filter(d => d > 0); return D.length ? mid(D) : 0.02; }, G = [], pitch = Math.min(...A.filter(L => L.length).map(gap), 0.2) * 0.45;
  for (const L of A) for (const p of L) { const g = G.find(q => Math.abs(q.y - p.y) < pitch); if (g) g.all.push(p); else G.push({ y: p.y, all: [p] }); }
  return G.sort((a, b) => a.y - b.y).map(g => { const S = g.all.filter(p => p.s || p.skip).sort((a, b) => b.k - a.k), ids = new Set(S.map(p => (p.s ? p.s.id : '-'))), best = S[0] || [...g.all].sort((a, b) => (b.guess ? b.k : 0) - (a.guess ? a.k : 0) || letters(b.name) - letters(a.name))[0], one = k => (g.all.find(p => p[k]) || {})[k] || ''; const two = ids.size > 1 && S[0].k < 1; return { ...best, s: two ? null : best.s, guess: two ? best.s : best.guess, code: one('code'), role: one('role'), shift: one('shift'), tag: g.all.some(p => p.tag), seen: g.all.length }; });
}
// The weekly off and any other shift of each person, from the columns of the days. `T` are rows of cells of that part of the photo or file.
export function readDays(rows, T, heads, shifts, slot) {
  const gapY = mid(rows.slice(1).map((p, i) => p.y - rows[i].y)) || 0.03, gapX = heads.length > 1 ? mid(heads.slice(1).map((h, i) => h.x - heads[i].x)) : 0.1, C = T.flatMap(r => r.cells.map(c => ({ y: r.y, x: (c.x0 + c.x1) / 2, t: c.t }))).filter(c => c.y > heads[0].y + 1e-6);
  return rows.map(p => { const day = heads.map(h => [h.wd, C.filter(c => Math.abs(c.y - p.y) < gapY * 0.5 && Math.abs(c.x - h.x) < gapX * 0.5).sort((a, b) => a.y - b.y || a.x - b.x).map(c => c.t).join(' ')]), off = day.filter(d => offText(d[1])).map(d => d[0]), says = day.map(([d, t]) => [d, !offText(t) && shiftSaid(t, shifts)]).filter(q => q[1]), main = mostSaid(says.map(q => [q[1], 1])) || p.shift || slot, other = Object.fromEntries(says.filter(q => q[1] !== main));
    const said = day.filter(d => /\d ?[ap]m|shi|\bsh|[ap]m\b/i.test(d[1])).length; return { ...p, shift: says.length ? main : p.shift, off: off.length === 1 || off.length === 2 ? off : null, odd: !off.length && said < heads.length && said >= 3, days: other }; });
}
// The shift that most of the photo talks about, or ''.
export const mostSaid = V => { const N = {}; let all = 0; for (const [n, k] of V) { N[n] = (N[n] || 0) + k; all += k; } const top = Object.entries(N).sort((a, b) => b[1] - a[1])[0]; return top && top[1] >= all * 0.6 ? top[0] : ''; };
export const teamOf = role => { const t = workType(role); return t && t !== 'other' ? t : ''; };

/* ---------- one file ---------- */
const tidy = (rows, extra) => { const seen = new Set(), L = rows.filter(p => { if (!p.s) return true; if (seen.has(p.s.id)) return false; seen.add(p.s.id); return true; }).map(p => ({ name: String(p.name || '').replace(/\s+/g, ' ').trim(), code: p.code || '', role: p.role || '', id: p.s ? p.s.id : '', skip: p.skip, guess: p.guess && !seen.has(p.guess.id) ? p.guess.id : '', shift: p.shift || '', off: p.off || null, odd: !!p.odd, days: p.days || {} })); return { rows: L, ...extra }; };
const cellVotes = (R, shifts) => R.flatMap(r => r.cells.map(c => shiftSaid(c.t, shifts))).filter(Boolean).map(n => [n, 1]);
export function shiftTable(rows, opt) {
  const R = cellsOfTable(rows), heads = dayHeads(R, opt.week), A = readRows(R, { ...opt, heads }), V = heads.length ? cellVotes(R, opt.shifts) : A.votes, L = heads.length ? readDays(A.rows, R, heads, opt.shifts, opt.slot || mostSaid(V)) : A.rows;
  return tidy(L, { says: mostSaid(V), week: (heads[0] || {}).week || '', days: heads.length > 0 });
}
/* Names below the name of their shift: Morning, Evening and Night side by side with the people under each, or one shift after the other down the sheet. Null when it is no such sheet.
   T: rows of boxes, each box is a list of its readings: one for a file, several for a photo. A title counts when two readings of a photo say it and none says another one. Below a title that is not clear nobody gets a shift: they are asked. */
const YEARS = '2026-01-05', plainOf = t => low(t).replace(/\b\d+ ?(am|pm)?\b|\b(am|pm|to|people|persons?|staff|team)\b/g, ' ').replace(/\s+/g, ' ').trim();
export function titleOf(t, shifts) { const s = shiftSaid(t, shifts), k = plainOf(t); return s && (!k || k.split(' ').every(w => w.length < 3 || HEAD.test(w) || shifts.some(x => low(x.name).split(' ').includes(w)))) ? s : null; }
// Words that could be a title nobody can read: like Shift or the name of one, or with hours.
const titleish = (t, shifts) => /\d ?[ap]\.?m|\(.*\d.*\)|\d{1,2}[:.]\d\d/i.test(t) || low(t).split(' ').some(w => w.length > 3 && ['shift', ...shifts.map(s => low(s.name))].some(x => near(w, x) >= 0.6));
export function underTitles(T, opt) {
  const { shifts } = opt, out = [], nc = Math.max(0, ...T.map(r => r.length)), photo = T.some(r => r.some(L => L.length > 1)); if (!nc || T.some(r => r.filter(L => L[0] && headOf(L[0], YEARS)).length >= 3)) return null;
  const box = L => {
    const W = L.filter(t => letters(t) >= 2 || /\d ?[ap]m/i.test(t)); if (!W.length) return null; const need = photo ? 2 : 1, S = W.map(t => titleOf(t, shifts)), said = [...new Set(S.filter(Boolean))]; if (said.length) return said.length === 1 && S.filter(Boolean).length >= need ? { title: said[0] } : { dim: true };
    const P = W.flatMap(t => readRows([{ y: 0, tall: 0.4, cells: [{ t, v: t, x0: 0, x1: 0.5 }] }], opt).rows), F = P.filter(p => p.s), ids = [...new Set(F.map(p => p.s.id))]; if (ids.length === 1 && F.length >= need) return { p: F[0] }; if (ids.length > 1) return { p: { ...F[0], s: null, guess: null } };
    if (W.some(t => titleish(t, shifts))) return { dim: true }; if (F.length) return { p: { ...F[0], s: null, guess: F[0].s } }; if (W.every(t => isHead(t) || isRole(t) || offText(t))) return null; const same = W.filter(t => low(t) === low(W[0])).length; return P.length && P[0].skip ? { p: P[0] } : P.length && same >= Math.max(need, W.length * 0.5) ? { p: P[0] } : { dim: photo };
  };
  let at = Array(nc).fill(''), any = false, dark = false;
  for (const r of T) {
    const B = Array.from({ length: nc }, (_, c) => box(r[c] || [])), who = B.some(b => b && b.p), t = B.filter(b => b && b.title), odd = B.some(b => b && b.dim);
    if (t.length && !who) { any = true; if (t.length === 1 && !odd) at = Array(nc).fill(t[0].title); else { let last = ''; at = B.map(b => (b && b.title ? (last = b.title) : b && b.dim ? (last = '') : photo ? '' : last)); } continue; }
    // A line with nobody in it that cannot be read may be the title of the next shift.
    if (odd && !who) { if (any || out.length) dark = true; at = Array(nc).fill(''); continue; }
    B.forEach((b, c) => { if (b && b.p) out.push({ ...b.p, shift: at[c] }); });
  }
  if (!any) return null; const F = out.filter(p => p.s), by = {}; for (const p of F) (by[p.s.id] ||= new Set()).add(p.shift); const N = new Set(F.map(p => p.shift)); if (F.length < 2 || (N.size < 2 && !dark) || (N.size === 2 && N.has('') && !photo)) return null;
  const res = tidy(out, { says: '', week: '', days: false, dates: [], gaps: [], codes: [] }); for (const p of res.rows) if (!p.shift || (by[p.id] && by[p.id].size > 1)) { p.shift = ''; p.lost = true; } return res;
}
/* A photo where one title was read: does it hold for everyone in it? Not when people stand above it, when two shifts are titles, or when there is a line or a gap between the people where another title may be that could not be read. R: the lines of a photo. */
export function oneTitle(R, opt) {
  const K = R.map(r => { const T = r.cells.map(c => titleOf(c.t, opt.shifts)), t = T.find(Boolean); if (t && r.cells.every((c, i) => T[i] || isHead(c.t))) return { y: r.y, t }; return readRows([r], opt).rows.some(p => p.s) ? { y: r.y, p: true } : { y: r.y, dim: r.cells.some(c => titleish(c.t, opt.shifts)) }; }), W = K.filter(k => k.t), P = K.filter(k => k.p);
  if (!W.length || P.length < 2) return true; if (new Set(W.map(k => k.t)).size > 1 || P.some(k => k.y < W[0].y)) return false; const Y = P.map(k => k.y).sort((a, b) => a - b), D = Y.slice(1).map((y, i) => y - Y[i]).sort((a, b) => a - b), step = D[D.length >> 2]; return !K.some(k => k.dim && k.y > Y[0] && k.y < Y[Y.length - 1]) && !(P.length > 3 && D[D.length - 1] > step * 1.7);
}
// read(options) gives the words of the photo. It is read again, in another way, only when something was not clear.
export async function shiftPhoto(read, opt, step = () => {}) {
  const first = await read({ wide: 1400, plain: true }, p => step(p * 0.4)), R1 = cellsOfPhoto(first), heads = dayHeads(R1, opt.week), A1 = readRows(R1, { ...opt, heads }), V = [...A1.votes], all = [A1.rows]; let days = null, rows, week = (heads[0] || {}).week;
  const open = L => L.filter(p => !p.s && !p.skip).length;
  if (heads.length >= 3) {
    // A week in columns has two lines in each box, which mixes up the names. So the names and the days are read apart.
    const x = Math.max(0.12, Math.min(...heads.map(h => h.x0)) - 0.008), L = [0, 0, x, 1], D = [x, 0, 1, 1], a = readRows(cellsOfPhoto(await read({ wide: 1700, plain: true, part: L }, p => step(0.4 + p * 0.25)), L), opt); all.length = 0; all.push(a.rows);
    if (open(a.rows) || a.rows.length < 2) all.push(readRows(cellsOfPhoto(await read({ wide: 1900, part: L }, p => step(0.65 + p * 0.15)), L), opt).rows); days = cellsOfPhoto(await read({ wide: 2200, plain: true, mode: '11', part: D }, p => step(0.8 + p * 0.2)), D); rows = together(all); V.push(...cellVotes(days, opt.shifts)); const h2 = dayHeads(days, opt.week), full = evenHeads(h2.length > heads.length ? h2 : heads); week = week || (h2[0] || {}).week;
    if (rows.length > 1) rows = readDays(rows, days, full, opt.shifts, opt.slot || mostSaid(V));
  } else {
    if (open(A1.rows) || A1.rows.length < 2) { const b = readRows(cellsOfPhoto(await read({ wide: 1900, plain: true }, p => step(0.4 + p * 0.3))), opt); all.push(b.rows); V.push(...b.votes); }
    if (all.length > 1 && (open(together(all)) || together(all).length < 2)) { const c = readRows(cellsOfPhoto(await read({ wide: 1900 }, p => step(0.7 + p * 0.3))), opt); all.push(c.rows); V.push(...c.votes); } rows = together(all);
  }
  return tidy(rows, { says: mostSaid(V), week: week || '', days: heads.length > 0 });
}
