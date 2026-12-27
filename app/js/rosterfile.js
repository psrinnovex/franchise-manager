// Reads one photo or file of a roster, whatever it looks like, and says how sure it is. roster.js shows what came out and saves it.
// First box by box (readgrid.js). A photo of a table without lines is put into columns by where its words stand. Only then the words alone are used (readshift.js).
import { photoRoster, fileRoster, fileTable } from './readgrid.js';
import { cellsOfPhoto, shiftPhoto } from './readshift.js';
import { headKind, countUp } from './readsheet.js';

const mid = L => { const S = [...L].sort((a, b) => a - b); return S.length ? S[S.length >> 1] : 0; };
// The words of a photo as a table: the headings say where the columns are.
export function wordTable(R) {
  let h = -1, best = 0; R.slice(0, 14).forEach((r, i) => { const T = r.cells.map(c => c.t), n = T.map(headKind).filter(k => k && k !== '-').length + (countUp(T).length >= 5 ? 3 : 0); if (n > best) { best = n; h = i; } }); if (h < 0 || best < 2) return null;
  const C = R[h].cells.map(c => (c.x0 + c.x1) / 2); if (C.length < 2) return null; const rows = [];
  for (const r of R) { const o = Array(C.length).fill(''); for (const c of r.cells) { const x = (c.x0 + c.x1) / 2; let j = 0; C.forEach((v, i) => { if (Math.abs(v - x) < Math.abs(C[j] - x)) j = i; }); if (r === R[h] && o[j]) continue; o[j] = `${o[j]} ${c.t}`.trim(); } rows.push(o); } return { rows, n: C.length, gap: mid(C.slice(1).map((x, i) => x - C[i])) };
}
// Several readings of one photo vote: what two of them say, and no other one denies more often, is sure.
const says = m => (!m || m.v === null || !m.sure ? null : `${m.v}|${m.s || ''}`), top = L => { const N = new Map(); for (const x of L) if (x !== null && x !== undefined) N.set(x, (N.get(x) || 0) + 1); const [a, b] = [...N].sort((x, y) => y[1] - x[1]); return a ? { v: a[0], n: a[1], ok: a[1] > 1 && a[1] > (b ? b[1] : 0) } : null; };
function together(L) {
  const base = [...L].sort((a, b) => b.rows.filter(r => r.id).length - a.rows.filter(r => r.id).length)[0], rows = [...base.rows]; for (const t of L) if (t !== base) for (const r of t.rows) if (r.id && !rows.some(x => x.id === r.id)) rows.push(r);
  for (const r of rows) {
    const S = L.map(t => (r.id ? t.rows.find(x => x.id === r.id) : t.rows.find(x => x.name === r.name))).filter(Boolean), marks = {};
    for (const d of new Set(S.flatMap(x => Object.keys(x.marks || {})))) { const M = S.map(x => (x.marks || {})[d]).filter(Boolean), t = top(M.map(says)); marks[d] = t ? { ...M.find(m => says(m) === t.v), sure: t.ok } : { ...M[0], sure: false }; } r.marks = marks;
    const o = top(S.map(x => (x.odd || !x.off ? null : JSON.stringify(x.off)))), h = top(S.map(x => x.shift || null)); if (S.some(x => x.off || x.odd)) { r.off = o && o.ok ? JSON.parse(o.v) : null; r.odd = !(o && o.ok); } r.shift = h && (h.ok || Object.keys(marks).length) ? h.v : '';
  } const W = top(L.map(t => t.week || null)); return { ...base, rows, week: W ? W.v : '', codes: [...new Set(L.flatMap(t => t.codes || []))] };
}
// Whether a photo has a column for each day in it, or people with a weekly off.
const hasDays = R => R.some(r => r.cells.map(c => headKind(c.t)).filter(k => k === 'day').length >= 4) || R.filter(r => r.cells.some(c => /^(w[\s./]?[o0]|(week(ly)?[\s-]?)?off)$/i.test(c.t.trim()))).length > 2;
const settled = r => r.rows.filter(p => p.id).every(p => !p.odd && Object.values(p.marks || {}).every(m => m.sure) && (p.shift || Object.keys(p.marks || {}).length));
/* img: the drawn picture. io.read: readCanvas, io.words: photoWords of this picture. Gives {rows, says, week, dates, gaps, plan, free, codes, how}. */
export async function rosterPhoto(img, opt, io, step = () => {}) {
  const net = e => { if (e && e.kind) throw e; console.warn(e); return null; }; let r = await photoRoster(img, opt, io.read, step).catch(net); if (r) return { ...r, how: 'grid' };
  const L = []; let week = false; for (const o of [{ wide: 1700, plain: true }, { wide: 2100 }, { wide: 2100, plain: true }, { wide: 1500 }]) { const R = cellsOfPhoto(await io.words(o, step)), T = wordTable(R), t = T && await Promise.resolve(fileTable(T.rows, opt)).catch(net); week ||= hasDays(R); if (t && t.rows.some(p => p.id)) L.push(t); if (L.length > 1 && settled(together(L.map(x => structuredClone(x))))) break; } if (L.length > 1) { const t = together(L); if (t.rows.filter(p => p.id).length > 1) return { ...t, how: 'columns' }; }
  r = await shiftPhoto(io.words, opt, step); if (!r) return null;
  // The sheet has days or weekly offs, but they could not be put to a person. So nothing is taken from a line of it but the names.
  if (week) for (const p of r.rows) if (!p.marks || !Object.keys(p.marks).length) { p.odd = !p.off; if (!r.says) { p.shift = ''; p.lost = true; } } return { codes: [], gaps: [], dates: [], ...r, how: 'words' };
}
// Excel, CSV and PDF: every table of the file. The words are exact, so nothing has to be guessed.
export function rosterTables(tables, opt) {
  for (const one of [fileRoster, fileTable]) { const E = tables.map(rows => one(rows, opt)).filter(x => x && x.rows.some(p => p.id || p.guess)).sort((a, b) => b.rows.length - a.rows.length); if (!E.length) continue; const same = E.filter(x => x.week === E[0].week); return { codes: [], ...E[0], says: same.length === 1 ? E[0].says : '', codes: [...new Set(same.flatMap(x => x.codes || []))], rows: same.flatMap(x => x.rows.map(r => ({ ...r, shift: r.shift || (same.length > 1 ? x.says : '') }))), how: 'file' }; } return null;
}
