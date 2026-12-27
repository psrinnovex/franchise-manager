// Reads a photo of a paper closely: turns it upright, finds where the numbers stand, and looks at them again, enlarged, in several ways.
// Everything runs on this phone. The rules for what the words mean are in bankread.js, home.js and readid.js.
import { photoWords, readCanvas } from './sheet.js';
import { together, hands } from './reader.js';
import { level, closeUp } from './level.js';
import { bankIn, rowsFrom, settle, lookAt } from './bankread.js';
import { block, agree, steady, tellHome, apart, clip } from './home.js';

// How many real words and numbers were read: a photo that lies on its side or upside down gives almost none.
export const plenty = r => r.lines.flat().filter(w => w.c > 65 && /^[A-Za-z]{4,}[:.,]?$|^\d{5,}$/.test(w.t)).length;
/* The paper by itself, upright and level. known: the words were readable as the photo is, so it is only a little askew. Gives {canvas, words} or null. */
export async function upright(pic, step = () => {}, known = false) {
  const first = level(pic, { wide: true }); if (!first) return null; const near = [first.angle, first.other].find(a => Math.abs(a) < 30); if (known) return { ...(near === first.angle ? first : level(pic, { angle: near ?? 0, seen: first.seen })), words: null };
  const A = first.sure >= 1.5 ? [first.angle, first.angle + 180, first.other, first.other + 180] : [first.angle, first.other, first.angle + 180, first.other + 180]; let best = null; const turned = angle => { const l = angle === first.angle ? first : level(pic, { angle, seen: first.seen }), words = photoWords(l.canvas, step, { mode: '11', wide: 1300 }); words.catch(() => {}); return { l, words }; }, T = [];
  // Where two readers can work, the next turn is read at the same time.
  for (const [i, angle] of A.entries()) { for (let j = i; j < Math.min(A.length, i + (i % 2 ? 1 : hands())); j++) T[j] ||= turned(A[j]); const { l } = T[i], words = await T[i].words, n = plenty(words); T[i] = 1; if (!best || n > best.n) best = { ...l, words, n, angle }; if (n >= 14) break; } return best.n >= 3 ? best : null;
}

/* ---------- account number and IFSC ---------- */
const WAYS = [[40, 1, 0], [48, 0, 1], [56, 1, 0], [44, 0, 0]], MORE = [[60, 0, 1], [48, 1, 0], [66, 1, 0], [36, 1, 0]];
async function looks(canvas, box, key, ways, step) {
  const Z = closeUp(canvas, [box], ways), out = []; for (const T of await together(['', key === 'ifsc' ? '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ ' : '0123456789 '], letters => readCanvas(Z.canvas, step, { letters }))) { const rows = Z.at.map(() => ''); for (const w of T) { if (!w.length) continue; const y = (w[0].y0 + w[0].y1) / 2, k = Z.at.findIndex(a => y >= a.top - 6 && y <= a.bottom + 6); if (k >= 0) rows[k] += (rows[k] ? '   ' : '') + w.map(x => x.t).join(' '); } out.push(...rows.map(r => (key === 'code' ? (r.replace(/[OoQD]/g, '0').match(/\d{3,6}/) || [''])[0] : lookAt(r, key)))); } return out;
}
/* canvas: the level paper. first: words that were read from it already. Gives what settle gives. */
export async function bankPhoto(canvas, first, step = () => {}) {
  const L = [], add = w => L.push({ w, b: bankIn(rowsFrom(w.lines)) }), look = async (...O) => (await together(O, o => photoWords(canvas, step, o))).forEach(add), all = () => L.map(x => x.b);
  // The place of a number: from the reading whose label fits best.
  const spot = key => { let b = null; for (const { w, b: q } of L) for (const x of key === 'code' ? (q.code ? [q.code] : []) : [...q[key], ...(q.spots[key] ? [q.spots[key]] : [])]) if (!b || x.w > b.x.w) b = { x, w, q }; if (!b || b.x.w < 1) return null; const { x, w, q: w0 } = b, R = x.row, a = R.x[x.a], e = R.xe[x.e - 1], W = R.W.filter(q => q.x1 > a - 1 && q.x0 < e + 1); if (!W.length) return null; const y0 = Math.min(...W.map(q => q.y0)), y1 = Math.max(...W.map(q => q.y1)), h = Math.min(y1 - y0, R.w * 1.6), k = canvas.width / w.w, m = canvas.height / w.h, next = R.W.filter(q => q.x0 > e + 1).map(q => q.x0)[0]; 
    // The first digits may have been missed, so the box starts further to the left, but not before the label or its ":".
    const lab = R.L ? Math.max(0, ...R.L.filter(l => l.e <= x.a).map(l => R.xe[l.e - 1] + h * 0.25)) : 0; let left = a - h * 0.5; if (key !== 'code') { const c = Math.max(0, ...w0.colons.filter(q => q < a - h * 0.1 && q > a - h * 5).map(q => q + h * 0.4)), marks = R.W.filter(q => q.x1 < a && !/[A-Za-z0-9]/.test(q.t)).map(q => q.x1 + h * 0.1), stop = Math.max(lab, c, ...marks); left = Math.min(a - h * 0.25, Math.max(stop, a - h * 2.6)); } return [left * k, (y0 - h * 0.45) * m, Math.min(e + h * 0.9, next ? next - h * 0.15 : 1e9) * k, (y1 + h * 0.45) * m]; };
  if (first) add(first); await look({ mode: '6', wide: 1300 }, ...(first ? [] : [{ mode: '11', wide: 1300 }])); if (settle(all()).card) return settle(all());
  if (!spot('acct') || !spot('ifsc')) { await look({ mode: '6', wide: 1900 }); if (!spot('acct') || (!spot('ifsc') && !spot('code'))) await look({ mode: '11', wide: 1900, plain: true }); }
  const near = { acct: [], ifsc: [], code: [] }; const near1 = (keys, ways) => together(keys.map(key => [key, spot(key)]).filter(x => x[1]), async ([key, b]) => near[key].push(...(await looks(canvas, b, key, ways, step)))); await near1(['acct', spot('ifsc') ? 'ifsc' : 'code'], WAYS);
  let r = settle(all(), 2, near); await near1(['acct', 'ifsc'].filter(key => r.unsure.includes(key) && near[key].length && !(key === 'ifsc' && r.old)), MORE); r = settle(all(), 2, near); r.text = L.map(x => x.w.text).join('\n'); if (globalThis.DBG) r.near = near; return r;
}

/* ---------- the address ---------- */
export async function homePhoto(canvas, first, step = () => {}) {
  let b = null, S = null; const seek = w => { const q = block(rowsFrom(w.lines)); if (q && (!b || q.score > b.score)) { b = q; S = w; } }; if (first) seek(first); if (!b || !b.pin) seek(await photoWords(canvas, step, { mode: '6', wide: 1500 })); if (!b || !b.pin) seek(await photoWords(canvas, step, { mode: '6', wide: 2200 })); if (!b) return null;
  const k = canvas.width / S.w, m = canvas.height / S.h, h = b.h, P = [Math.max(0, (b.x0 - h * 0.35) * k), Math.max(0, (b.y0 - h * 0.7) * m), Math.min(canvas.width, (b.x1 + h * 1.6) * k), Math.min(canvas.height, (b.y1 + h * (b.pin ? 0.7 : 4)) * m)], c0 = document.createElement('canvas'); c0.width = Math.round(P[2] - P[0]); c0.height = Math.round(P[3] - P[1]); c0.getContext('2d', { willReadFrequently: true }).drawImage(canvas, P[0], P[1], c0.width, c0.height, 0, 0, c0.width, c0.height);
  // The card may be bent or seen from the side, so these few lines are made level once more by themselves.
  let c = c0, big = 1; const v = level(c0); if (v) { const a = [v.angle, v.other].find(x => Math.abs(x) < 9), q = a === undefined ? null : a === v.angle ? v : level(c0, { angle: a, seen: v.seen }); if (q && Math.abs(a) > 0.3) { c = q.canvas; big = q.scale; } }
  const H = h * m * big, L = [], line = (r, W) => { const g = H * (r.w / c.width), M = []; for (const w of W) { if (!M.length ? w.x0 > g * 5 : w.x0 - M[M.length - 1].x1 > g * 2.4) { if (M.length) break; continue; } M.push(w); } M.splice(clip(M, g).length); while (M.length > 1 && /^\W?[A-Za-z\d]?\W?$/.test(M[M.length - 1].t) && !/^[-–,]$/.test(M[M.length - 1].t) && M[M.length - 1].x0 - M[M.length - 2].x1 > g * 0.7) M.pop(); return M.map(w => ({ t: w.t, c: w.c, x0: w.x0 / r.w, x1: w.x1 / r.w })); }, wide = tall => Math.min(3, tall / H) * Math.max(c.width, 700);
  for (const r of await together([[30, false], [30, true], [42, false]], ([tall, plain]) => photoWords(c, step, { mode: '6', plain, wide: wide(tall) }))) L.push(rowsFrom(r.lines).map(q => ({ y: (Math.min(...q.W.map(w => w.y0)) + Math.max(...q.W.map(w => w.y1))) / 2 / r.h, W: line(r, q.W) })).filter(q => q.W.some(w => /[A-Za-z0-9]{2}/.test(w.t))));
  // The label above the first line is cut through by the edge: what was made of it is not a part of the address.
  const top = (0.75 * h) / (b.y1 - b.y0 + h * (b.pin ? 1.4 : 4.7)); if (b.label) L.forEach((l, i) => { if (l.filter(q => q.y >= top).length) L[i] = l.filter(q => q.y >= top); });
  // Then every line by itself, also the ones between that no look has seen: short lines that stand close to the next one are often passed over.
  const Y = steady(L); if (Y.length > 1) { const gap = (Y[Y.length - 1] - Y[0]) / (Y.length - 1), one = [[], [], [], []], R = await together([[34, false, 0.56], [34, true, 0.56], [26, false, 0.62], [44, false, 0.5]].flatMap((o, i) => Y.map(y => [i, y, ...o])), async ([i, y, tall, plain, more]) => { const r = await photoWords(c, step, { mode: '7', plain, wide: wide(tall), part: [0, Math.max(0, y - gap * more), 1, Math.min(1, y + gap * more)] }); return { i, y, W: line(r, r.lines.flat().filter(w => /[A-Za-z0-9-]/.test(w.t)).sort((p, z) => p.x0 - z.x0)) }; }); for (const { i, y, W } of R) if (W.length) one[i].push({ y, W }); L.push(...one); }
  const A = agree(L, Y);
  let t = tellHome(A.text), gone = false;
  // Clear words that stood under Address on the whole card must be in the result too. Are many of them missing, a line was lost: then the words of the whole card are taken, and a person looks at them.
  { const low = x => x.toLowerCase().replace(/[^a-z0-9]/g, ''), T = A.text.split(/[\s,./:-]+/).map(low), W = b.lines.flat().filter(w => w.c > 72 && /[A-Za-z]{4}/.test(w.t)).flatMap(w => w.t.split(/[,./:-]+/)).map(low).filter(x => x.length > 3 && apart(x, 'address', 2) > 2), lost = W.filter(x => !T.some(y => apart(x, y, 2) <= (x.length > 6 ? 2 : 1))).length; if (lost > Math.max(1, W.length * 0.15) || !t.pin) { gone = true; const o = tellHome(b.lines.map(l => l.map(w => w.t).join(' ')).join('\n')); if (o.address && o.address.length > (t.address || '').length) t = o; } } // known: every word of the name was read the same way by nearly all looks. A name goes into letters and registers, so it is held to more than the address.
  const known = !t.long && !String(t.who || '').split(/\s+/).some(x => A.soft.includes(x.toLowerCase().replace(/[^a-z0-9]/g, ''))); return t.pin ? { ...t, sure: A.sure && !!t.state && !t.ask && !gone, known: known && !gone, text: A.text } : null;
}
