// Reads one photo or file of a roster, whatever it looks like, and says how sure it is. roster.js shows what came out and saves it.
// First box by box (readgrid.js). A photo of a table without lines is put into columns by where its words stand. Only then the words alone are used (readshift.js).
import { photoRoster, fileRoster, fileTable, ink } from './readgrid.js';
import { cellsOfPhoto, shiftPhoto, underTitles, titleOf, oneTitle } from './readshift.js';
import { findTable, sheetOf, softness, trueSides, lineEnds, cutOut } from './grid.js';
import { realCols, gapTable } from './readlist.js';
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
// A box cut to where its words end. The empty dark rest of it would be read as letters.
function wordsOf({ w, d }, [x0, y0, x1, y1]) {
  const X0 = Math.round(x0), X1 = Math.round(x1), Y0 = Math.round(y0), Y1 = Math.round(y1), V = []; for (let x = X0; x < X1; x++) { let lo = 255, hi = 0; for (let y = Y0; y < Y1; y++) { const i = (y * w + x) * 4, v = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; if (v < lo) lo = v; if (v > hi) hi = v; } V.push(hi - lo); }
  const top = [...V].sort((a, b) => b - a)[Math.floor(V.length * 0.04)] || 0, on = V.map(v => v > top * 0.35), h = Y1 - Y0; let a = on.findIndex((v, i) => v && on[i + 1]), b = on.length - 1; while (b > 0 && !(on[b] && on[b - 1])) b--; if (a < 0 || b <= a) return [x0, y0, x1, y1]; return [Math.max(x0, X0 + a - h * 0.35), y0, Math.min(x1, X0 + b + h * 0.35), y1];
}
// The boxes of a small table, each read in several ways. After each way it gives [its number, for every row and column what was read so far, how many ways there are, a picture of a row]. Nothing comes when there is no table.
// more: further ways for boxes that are still not clear, want(row, column) says which.
export async function* boxWords(img, read, step, { more = [], want = null } = {}) {
  // The dots of a screen in a photo can look like very many thin lines. In a softer copy they are gone.
  const soften = () => { const w = img.width, h = img.height, c = [0.5, 1].map(k => Object.assign(document.createElement('canvas'), { width: Math.round(w * k), height: Math.round(h * k) })); c[0].getContext('2d').drawImage(img, 0, 0, c[0].width, c[0].height); c[1].getContext('2d').drawImage(c[0], 0, 0, w, h); return c[1]; }, fits = F => F && F.g.cols.length < 10 && F;
  const F = fits(findTable(img, 3)) || fits(findTable(soften(), 3)) || fits(gapTable(img)); if (!F) return; const { S, g, bare } = F, { px } = S; if (!bare) { g.cols = realCols(S, g); trueSides(S, g); } const nc = g.cols.length - 1, nr = g.rows.length - 1; if (nr < 4 || nc > 8 || nc * nr > 400) return;
  const sf = bare ? { x: [1], y: [1], sx: 0.4, sy: 0.4 } : softness(S, g), soft = Math.max(sf.sx, sf.sy), IN = bare ? null : lineEnds(S, g, sf), my = Math.min(5, sf.sy * 0.8), B = [], at = []; for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) { const a = g.rows[r], h = g.rows[r + 1] - a, q = Math.max(1.5, h * 0.09) + my, b = [g.cols[c] + (IN ? IN.left[c] : 0), a + q, g.cols[c + 1] - (IN ? IN.right[c] : 0), a + h - q]; if (h > g.pitch * 0.45 && ink(px, b) > 0.008) { B.push(b); at.push([r, c]); } }
  if (B.length < 4) return; const T = Array.from({ length: nr }, () => Array.from({ length: nc }, () => [])), WAYS = soft < 0.7 ? [{ tall: 56, sharp: 1 }, { tall: 44, sharp: 0.6 }, { tall: 72, sharp: 0.4 }, { tall: 60, sharp: 0 }] : [{ tall: 52, blur: sf, turns: 25 }, { tall: 60, sharp: 1 }, { tall: 68, blur: sf, turns: 40 }, { tall: 48, sharp: 0.5 }], first = WAYS.length; for (const w of more) WAYS.push(w.blur ? { ...w, blur: sf } : w);
  for (const [n, w] of WAYS.entries()) {
    // Each column on a sheet of its own: next to wide boxes the narrow ones make the reader miss lines.
    await Promise.all([...new Set(at.map(a => a[1]))].map(async c => { const I = at.map((_, i) => i).filter(i => at[i][1] === c && (n < first || !want || want(at[i][0], c))); if (!I.length) return; const s = sheetOf(px, I.map(i => wordsOf(px, n % 2 ? B[i] : [Math.max(B[i][0], g.cols[c] + (bare ? 0 : (B[i][3] - B[i][1]) * 0.14 + sf.sx * 1.7)), B[i][1], B[i][2] - (bare ? 0 : 2), B[i][3]])), w), L = await read(s.canvas, p => step((n + p) / WAYS.length), w.letters ? { letters: w.letters } : {}); s.at.forEach(([a, b], k) => T[at[I[k]][0]][c].push(L.filter(l => l.length && (l[0].y0 + l[0].y1) / 2 >= a - 4 && (l[0].y0 + l[0].y1) / 2 <= b + 4).flatMap(l => l).sort((p, q) => p.x0 - q.x0).map(x => x.t).join(' ').replace(/[|_~=\[\]{}«»]+(?=\s|$)|(?:^|\s)[|_~=\[\]{}«»]+/g, ' ').replace(/\s+/g, ' ').trim())); }));
    yield [n, T, first, r => cutOut(px, [g.cols[0], g.rows[r], g.cols[nc], g.rows[r + 1]], 700)];
  }
}
// underTitles decides what the boxes say. The first way shows quickly whether there is a title at all.
async function titlePhoto(img, opt, read, step) {
  let out = null; for await (const [n, T] of boxWords(img, read, step)) {
    const says = L => L.some(t => titleOf(t, opt.shifts)); if (n === 1 && !T.some(r => r.some(says) && r.every(L => says(L) || !L.some(t => /[a-z]{3}/i.test(t))))) return null; if (n) { out = underTitles(T, opt); if (out && out.rows.every(p => p.id && p.shift)) return out; }
  } return out;
}
/* img: the drawn picture. io.read: readCanvas, io.words: photoWords of this picture. Gives {rows, says, week, dates, gaps, plan, free, codes, how}. */
export async function rosterPhoto(img, opt, io, step = () => {}) {
  const net = e => { if (e && e.kind) throw e; console.warn(e); return null; }; let r = await photoRoster(img, opt, io.read, step).catch(net);
  // No days and no weekly offs were found, and not everyone has a shift: perhaps the shifts are titles with the names below them.
  if (!r || r.rows.some(p => !p.shift) && !r.rows.some(p => (p.off && p.off.length) || Object.keys(p.marks || {}).length)) { const u = await titlePhoto(img, opt, io.read, step).catch(net); if (u) return { ...u, how: 'titles' }; }
  if (r) return { ...r, how: 'grid' };
  const L = [], seen = []; let week = false; for (const o of [{ wide: 1700, plain: true }, { wide: 2100 }, { wide: 2100, plain: true }, { wide: 1500 }]) { const R = cellsOfPhoto(await io.words(o, step)), T = (seen.push(R), wordTable(R)), t = T && await Promise.resolve(fileTable(T.rows, opt)).catch(net); week ||= hasDays(R); if (t && t.rows.some(p => p.id)) L.push(t); if (L.length > 1 && settled(together(L.map(x => structuredClone(x))))) break; } if (L.length > 1) { const t = together(L); if (t.rows.filter(p => p.id).length > 1) return { ...t, how: 'columns' }; }
  r = await shiftPhoto(io.words, opt, step); if (!r) return null;
  if (r.says && seen.some(R => !oneTitle(R, opt))) { r.says = ''; for (const p of r.rows) { p.shift = ''; p.lost = true; } }
  // The sheet has days or weekly offs, but they could not be put to a person. So nothing is taken from a line of it but the names.
  if (week) for (const p of r.rows) if (!p.marks || !Object.keys(p.marks).length) { p.odd = !p.off; if (!r.says) { p.shift = ''; p.lost = true; } } return { codes: [], gaps: [], dates: [], ...r, how: 'words' };
}
// Excel, CSV and PDF: every table of the file. The words are exact, so nothing has to be guessed.
export function rosterTables(tables, opt) {
  for (const one of [fileRoster, fileTable, (rows, o) => underTitles(rows.map(r => r.map(v => [String(v ?? '').replace(/\s+/g, ' ').trim()])), o)]) { const E = tables.map(rows => one(rows, opt)).filter(x => x && x.rows.some(p => p.id || p.guess)).sort((a, b) => b.rows.length - a.rows.length); if (!E.length) continue; const same = E.filter(x => x.week === E[0].week); return { codes: [], ...E[0], says: same.length === 1 ? E[0].says : '', codes: [...new Set(same.flatMap(x => x.codes || []))], rows: same.flatMap(x => x.rows.map(r => ({ ...r, shift: r.shift || (same.length > 1 ? x.says : '') }))), how: 'file' }; } return null;
}
