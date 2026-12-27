// Reads a person's own screenshot of Zepto's Thor app, the screen "Shift Details": Orders, IPP, Defect count, Defect Rate, and the time it was refreshed.
// The labels are found first. Then every number is cut out below its label, made black on white and read again three ways.
// One plain look is not enough: it can take a 90 for a 20 and be sure of it. So each reading must also fit the shapes that are there: how many digits, where the point is, and the holes in them (a 9 has one, a 2 has none).
// A number that is not clear is marked for the person to look at. Nothing is guessed.
// The app uses Orders and IPP. The two defect labels only show that this is the right screen; the functions below could read their numbers too.
import { level } from './level.js';
import { inkOf, smooth } from './readmetrics.js';
const OWN = ['orders', 'ipp'];
const WIDE = 1080, LOOK = [[WIDE, '11'], [1500, '11'], [WIDE, '6'], [760, '11']], mid = w => (w.y0 + w.y1) / 2, tall = w => w.y1 - w.y0, plain = t => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');
// One letter may be wrong in a longer word.
const like = (t, want) => { const a = plain(t); if (a === want) return true; if (want.length < 5 || Math.abs(a.length - want.length) > 1) return false; let i = 0; while (i < a.length && a[i] === want[i]) i++; let j = 0; while (j < a.length - i && j < want.length - i && a[a.length - 1 - j] === want[want.length - 1 - j]) j++; return Math.max(a.length, want.length) - i - j <= 1; };

/* Where the four numbers are. words: [{t, x0, y0, x1, y1}] of the whole picture, w: its width. In a photo of a phone the screen is only a part of the picture, so distances are measured in heights of the letters.
   Orders is on the left and IPP on the right of one line, Defect count and Defect Rate on the line below. Anything else is not this screen: a table of many people has the same words. */
export function thorPlaces(words, w) {
  const L = words.filter(x => String(x.t).trim()), O = L.filter(x => like(x.t, 'orders') || plain(x.t) === 'order'), I = L.filter(x => /^[il1|!]pp$/i.test(String(x.t).replace(/[^a-z0-9|!]/gi, ''))), F = L.filter(x => like(x.t, 'defect'));
  // A photo of the screen can lean a little, so words far apart on one line may be a bit higher or lower.
  const level = (a, b, h) => Math.abs(mid(a) - mid(b)) < h * 0.8 + Math.max(0, Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1)) * 0.07;
  for (const i of I) for (const o of O) {
    const h = Math.max(tall(o), tall(i)); if (o.x1 >= i.x0 || !level(o, i, h) || i.x0 - o.x1 < Math.min(w * 0.2, h * 6)) continue; const half0 = Math.min(w * 0.2, h * 6);
    const row = F.filter(f => mid(f) > mid(o) + h * 2 && mid(f) < mid(o) + h * 14), pair = (f, t) => L.some(x => like(x.t, t) && x.x0 >= f.x1 - 2 && x.x0 - f.x1 < h * 2 && level(x, f, h));
    const a = row.find(f => f.x0 < i.x0 - half0 && (pair(f, 'count') || Math.abs(f.x0 - o.x0) < h * 2)), b = row.find(f => f !== a && f.x1 > (o.x1 + i.x0) / 2 && (pair(f, 'rate') || i.x1 - f.x0 < half0 * 2) && (!a || level(a, f, h)));
    if (!a && !b) continue;
    // More than one IPP or Orders on that line is the heading of a table.
    if (L.filter(x => level(x, x.x0 < (o.x1 + i.x0) / 2 ? o : i, h)).length > 3) continue;
    const step = a ? mid(a) - mid(o) : mid(b) - mid(i), half = (o.x0 + i.x1) / 2, pad = h * 1.2, lean = mid(i) - mid(o),
      // The right side ends with the label that goes furthest, as a number below a short word can be longer than the word.
      rate = b && L.find(x => like(x.t, 'rate') && x.x0 >= b.x1 - 2 && x.x0 - b.x1 < h * 2 && level(x, b, h)), end = Math.max(i.x1, b ? b.x1 : 0, rate ? rate.x1 : 0, i.x0 + h * 8), box = (left, y) => ({ x0: Math.max(0, left ? o.x0 - pad : half), x1: Math.min(w, left ? half : end + pad), y0: y + h * 0.18, y1: y + step * 0.74 - h });
    return { orders: box(true, o.y1), ipp: box(false, i.y1), defects: box(true, a ? a.y1 : b.y1 - lean), defPct: box(false, b ? b.y1 : a.y1 + lean), lean: lean / (i.x0 - o.x0) };
  }
  return null;
}
// The words of this screen. How many letters are different in two words.
const SIGN = ['shift', 'details', 'performance', 'today', 'defect', 'count', 'rate', 'packman', 'previous'], apart = (a, b) => { let L = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const N = [i]; for (let j = 1; j <= b.length; j++) N.push(Math.min(L[j] + 1, N[j - 1] + 1, L[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))); L = N; } return L[b.length]; };
// Is this what stands above a number: Orders on the left, IPP on the right? For a label that was read close up, by itself.
export const thorLabel = (t, key) => { const a = plain(t); return key === 'orders' ? a.length > 3 && apart(a, 'orders') < 3 : /^[il1]?p[pf]$|^[il1](p[pfre]|[fr]p)$/.test(a); };
/* Where Orders and IPP are when their labels could not be read in the whole picture: by the other words of this screen, which always stand in the same places. words: of all looks together.
   The two numbers stand side by side above the line "Defect count, Defect Rate" and below "Performance (Today)". name: where their labels are, to be read close up. */
export function thorGuess(words) {
  const L = words.filter(x => String(x.t).trim()), is = (x, t) => like(x.t, t) || (t.length > 5 && plain(x.t).length > 4 && apart(plain(x.t), t) < 3); if (SIGN.filter(t => L.some(x => is(x, t))).length < 5) return null;
  const P = L.find(x => is(x, 'performance')), D = L.filter(x => ['defect', 'count', 'rate'].some(t => is(x, t)) && (!P || mid(x) > mid(P))); if (!P || D.length < 2) return null; const hs = D.map(tall).sort((a, b) => a - b), h = hs[hs.length >> 1], dy = D.map(mid).sort((a, b) => a - b)[D.length >> 1];
  if (D.some(x => Math.abs(mid(x) - dy) > h * 3) || dy - mid(P) < h * 5 || dy - mid(P) > h * 16) return null;
  const N = L.filter(x => /^\d{1,4}([.,]\d{1,2})?$/.test(String(x.t).trim()) && tall(x) > h * 0.8 && tall(x) < h * 3 && mid(x) > mid(P) + h * 2 && mid(x) < dy - h * 1.6), sets = []; for (const x of N) { const s = sets.find(q => Math.abs(q[0].x0 - x.x0) < h * 3 && Math.abs(mid(q[0]) - mid(x)) < h * 1.2); if (s) s.push(x); else sets.push([x]); }
  // A stray stroke read as one digit is not a third number.
  if (sets.length > 2) sets.splice(0, sets.length, ...sets.filter(q => q.some(x => String(x.t).trim().length > 1)));
  const of = q => { const m = k => q.map(x => x[k]).sort((a, b) => a - b)[q.length >> 1]; return { x0: m('x0'), x1: m('x1'), y0: m('y0'), y1: m('y1') }; }, B = sets.map(of).sort((a, b) => a.x0 - b.x0), left = Math.min(...D.map(x => x.x0), P.x0 + h * 3); if (!B.length || B.length > 2) return null;
  // One of the two can be missing. Its place is below its own part of the heading, as high as the other one.
  let [a, b] = B; if (!b) { const R = D.filter(x => x.x0 > left + h * 8).map(x => (is(x, 'rate') ? x.x0 - h * 4.6 : is(x, 'count') ? 1e9 : x.x0)), x = Math.min(...R); if (Math.abs(a.x0 - left) < h * 3) { if (!(x < 1e8)) return null; b = { ...a, x0: x, x1: x + h * 7 }; } else { b = a; a = { ...b, x0: left, x1: left + h * 4 }; } }
  if (Math.abs(a.x0 - left) > h * 3.5 || b.x0 - a.x1 < h * 4 || Math.abs(mid(a) - mid(b)) > h * 0.8 + (b.x0 - a.x1) * 0.07) return null; const half = Math.max(a.x1 + h, b.x0 - h * 2), n = Math.max(tall(a), tall(b)), box = (q, x0, x1) => ({ x0: Math.max(0, x0), x1, y0: q.y0 - n * 0.35, y1: q.y1 + n * 0.45 }), name = (q, x1) => ({ x0: Math.max(0, q.x0 - h), x1, y0: q.y0 - n * 0.35 - h * 1.7, y1: q.y0 - n * 0.12 });
  const orders = box(a, a.x0 - h, half), ipp = box(b, half, b.x1 + h * 6), down = dy - mid(a) + h * 2; return { orders, ipp, defects: { ...orders, y0: orders.y0 + down, y1: orders.y1 + down }, defPct: { ...ipp, y0: ipp.y0 + down, y1: ipp.y1 + down }, name: { orders: name(a, half), ipp: name(b, b.x0 + h * 5) } };
}
// "refreshed at 04:37 pm" as 16:37, or ''. The clock of the phone at the very top is not used: it has no am or pm.
export function thorTime(text) {
  const t = String(text).replace(/\s+/g, ' '), m = t.match(/\b([0-1]?\d)\s*[:.;]?\s*([0-5]\d)\s*([ap])\s*\.?\s*[mn]\b/i); if (!m) return '';
  const h = Number(m[1]); return h < 1 || h > 12 ? '' : `${String((h % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0)).padStart(2, '0')}:${m[2]}`;
}
// The holes that each digit has: [how few, how many, where: -1 above the middle, 1 below it]. Some letters have an open 4.
const HOLES = [[1, 1, 0], [0, 0], [0, 0], [0, 0], [0, 1], [0, 0], [1, 1, 1], [0, 0], [2, 2], [1, 1, -1]];
// Do these digits fit the shapes? shape: from left to right 'd' a digit with {n: holes, y: where the first one is, 0 to 1, many: how few and how many digits when they touch each other}, '.' a point, 'o' a part of %.
export function thorFits(s, shape, key) {
  if (!shape) return true; let i = 0;
  // In a soft photo two digits can touch. How wide they are together says how many there can be; their holes say nothing then.
  if (key !== 'defPct' && shape.some(q => q.many)) { const go = (a, b) => { if (b === shape.length) return a === s.length; const q = shape[b]; if (q.many) { for (let n = q.many[0]; n <= q.many[1]; n++) if (/^\d+$/.test(s.slice(a, a + n)) && a + n <= s.length && go(a + n, b + 1)) return true; return false; } return a < s.length && (s[a] === '.') === (q.k === '.') && thorFits(s[a], [q], key) && go(a + 1, b + 1); }; return go(0, 0); }
  for (const c of s) { const q = shape[i++]; if (!q) return false; if (c === '.') { if (q.k !== '.') return false; continue; } if (q.k !== 'd') return false; const [a, b, y] = HOLES[c]; if (q.n < a || q.n > b || (y && q.n && (q.y - 0.5) * y < 0)) return false; }
  const rest = shape.slice(i); return key === 'defPct' ? rest.length === 1 ? rest[0].wide || rest[0].n > 1 : rest.length > 1 && rest.length < 4 && rest[0].k === 'o' : !rest.length;
}
/* From the readings of one number to its value. reads: texts. shape: what thorFits needs, or null when the digits touch each other.
   {v, sure}: v is null when no two readings agree. */
export function thorValue(reads, key, shape = null) {
  const one = t => { let s = String(t).replace(/\s/g, ''); if (key === 'defPct') { if (!/%$/.test(s)) return null; s = s.replace(/%+$/, ''); } return /^\d{1,5}(\.\d{1,2})?$/.test(s) && !/^0\d/.test(s) && !((key === 'orders' || key === 'defects') && /\./.test(s)) ? s : null; };
  const V = reads.map(one), best = L => { const n = v => L.filter(x => x === v).length, t = [...L].sort((a, b) => n(b) - n(a))[0]; return t !== undefined && n(t) > 1 ? t : undefined; }, F = V.filter(v => v !== null && thorFits(v, shape, key));
  let top = best(F), sure = !!top && F.every(x => x === top) && ((!!shape && !shape.some(q => q.many)) || V.every(x => x === top));
  // Every reading lost the point, but the point is there to see: it is put back, and the person looks at it.
  if (top === undefined && shape && (key === 'ipp' || key === 'defPct')) { const at = shape.findIndex(q => q.k === '.'); if (at > 0) top = best(reads.map(t => String(t).replace(/[\s%]/g, '')).filter(t => /^\d{2,6}$/.test(t)).map(t => `${t.slice(0, at)}.${t.slice(at)}`).filter(t => /^\d{1,5}\.\d{1,2}$/.test(t) && !/^0\d/.test(t) && thorFits(t, shape, key))); }
  const v = Number(top), most = { orders: 2000, ipp: 1500, defects: 500, defPct: 100 }[key]; return top === undefined || v > most ? { v: null, sure: false } : { v, sure };
}

/* Many readings of one number whose shapes are not clear. R: black and white, G: with all greys. shapes: what is there with less and with more ink.
   Five have to agree, and nearly all others that have as many digits as can be seen. Such a reading always counts, also when its holes do not fit: in a soft picture the holes are what is wrong. */
export function thorAgree(R, G, shapes, key) {
  const S = shapes.filter(Boolean), long = (t, q) => thorFits(t.replace(/\d/g, '1'), q.map(x => ({ ...x, n: 0 })), key), fit = [...R, ...G].filter(t => /^\d+(\.\d+)?$/.test(t) && S.some(q => long(t, q))), n = v => fit.filter(t => Number(t) === v).length;
  for (const q of S) { const y = thorValue(G, key, q); if (y.sure && n(y.v) >= 5 && n(y.v) >= fit.length * 0.75) return y; }
  const v = fit.map(Number).sort((a, b) => n(b) - n(a))[0]; return n(v) > 3 && n(v) > fit.length / 2 ? { ...thorValue([String(v), String(v)], key), sure: false } : { v: null, sure: false };
}

/* ---------- looking at the picture ---------- */
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return [c, g]; };
const grey = (g, w, h) => { const d = g.getImageData(0, 0, w, h).data, L = new Uint8Array(w * h); for (let i = 0; i < L.length; i++) L[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8; return L; };
const middle = L => { const n = new Uint32Array(256); for (const v of L) n[v]++; let s = 0; for (let i = 0; i < 256; i++) if ((s += n[i]) >= L.length / 2) return i; return 255; };
// Is it a dark screen? Seen in the middle of the picture: around a phone in a photo there can be anything. There is more empty place than words, so the middle grey is near the dark end or near the bright one.
const darkOne = (L, w, h) => { const n = new Uint32Array(256); let all = 0; for (let y = Math.round(h * 0.2); y < h * 0.8; y++) for (let x = Math.round(w * 0.3); x < w * 0.7; x++) { n[L[y * w + x]]++; all++; } const at = p => { let s = 0; for (let i = 0; i < 256; i++) if ((s += n[i]) >= all * p) return i; return 255; }, m = at(0.5); return m - at(0.02) < at(0.98) - m; };
// The ink inside a box: what differs from the background, without specks and lines. Works on white and on a dark screen.
// word: the box holds a word, whose letters are not all as tall. least: how dark ink is, as a part of the darkest.
function ink(pic, size, box, word = false, least = 0.45) {
  const z = Math.max(1, 140 / Math.max(1, box.y1 - box.y0)), [c, g] = sheet((box.x1 - box.x0) * z, (box.y1 - box.y0) * z), w = c.width, h = c.height; g.drawImage(pic, box.x0 * size, box.y0 * size, (box.x1 - box.x0) * size, (box.y1 - box.y0) * size, 0, 0, w, h);
  const L = grey(g, w, h), bg = middle(L); let top = 0; for (const v of L) top = Math.max(top, Math.abs(v - bg)); if (top < (word ? 14 : 50)) return null;
  const on = new Uint8Array(w * h), seen = new Int32Array(w * h); for (let i = 0; i < on.length; i++) on[i] = Math.abs(L[i] - bg) > top * (word ? 0.35 : least) ? 1 : 0;
  const B = []; for (let i = 0; i < on.length; i++) { if (!on[i] || seen[i]) continue; const q = [i], b = { x0: w, y0: h, x1: 0, y1: 0, n: 0, id: B.length + 1 }; seen[i] = b.id; while (q.length) { const p = q.pop(), x = p % w, y = (p / w) | 0; b.n++; if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y; for (const [r, ok] of [[p - 1, x > 0], [p + 1, x < w - 1], [p - w, y > 0], [p + w, y < h - 1]]) if (ok && on[r] && !seen[r]) { seen[r] = b.id; q.push(r); } } B.push(b); }
  // The number is made of the tall shapes. A dot or a part of % belongs to it when it stands between or right beside them.
  const big = Math.max(0, ...B.filter(b => b.x1 - b.x0 < w * (word ? 0.9 : 0.25) && b.y0 > 0 && b.y1 < h - 1).map(b => b.y1 - b.y0 + 1)); if (big < h * 0.12) return null;
  if (word) { const O = B.filter(b => b.y0 > 0 && b.y1 < h - 1 && b.y1 - b.y0 + 1 > big * 0.3 && b.x1 - b.x0 < w * 0.9), t = O.find(b => b.y1 - b.y0 + 1 === big); if (!t) return null; const R = O.filter(b => b.y0 < t.y1 - big * 0.3 && b.y1 > t.y0 + big * 0.3).sort((a, b) => a.x0 - b.x0), M = [R[0]]; for (const b of R.slice(1)) if (b.x0 - Math.max(...M.map(q => q.x1)) < big * (word === 'line' ? 1.6 : 0.7)) M.push(b); const u = f => M.map(q => q[f]), x0 = Math.min(...u('x0')), y0 = Math.min(...u('y0')); return { L, w, bg, top, at: [x0, y0, Math.max(...u('x1')) - x0 + 1, Math.max(...u('y1')) - y0 + 1] }; }
  const T = B.filter(b => b.y1 - b.y0 + 1 >= big * 0.75 && b.x1 - b.x0 < w * 0.25 && b.y0 > 0 && b.y1 < h - 1), y0 = Math.min(...T.map(b => b.y0)), y1 = Math.max(...T.map(b => b.y1)); if (y1 - y0 > big * 1.4) return null;
  const x0 = Math.min(...T.map(b => b.x0)), x1 = Math.max(...T.map(b => b.x1)), P = B.filter(b => b.n > big * big * 0.008 && b.y0 >= y0 - 3 && b.y1 <= y1 + 3 && b.x0 >= x0 - big * 0.9 && b.x1 <= x1 + big * 0.9), a = Math.min(...P.map(b => b.x0)), e = Math.max(...P.map(b => b.x1));
  // Ink that goes on past the edge of the box right beside the number: a part of it may be missing.
  const cut = B.some(b => b.n > big * big * 0.004 && (b.x1 >= w - 1 || b.x0 <= 0) && b.y1 > y0 && b.y0 < y1 && b.x0 - x1 < big * 1.2 && x0 - b.x1 < big * 1.2);
  const high = y1 - y0 + 1, shape = P.sort((p, q) => p.x0 - q.x0).map(b => { const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1; if (bh < high * 0.75) return { k: bh < high * 0.35 && b.y1 > y1 - high * 0.15 && bw < high * 0.35 ? '.' : 'o' }; const o = holes(seen, w, b, high); return { k: 'd', n: o.length, y: o.length ? o[0] : 0, ...(bw > high * 0.95 ? { wide: true, many: [Math.max(2, Math.ceil(bw / (high * 0.95))), Math.max(2, Math.floor(bw / (high * 0.42)))] } : {}) }; });
  return { L, w, bg, top, at: [a, y0, e - a + 1, high], shape, cut, bits: P.map(b => [b.x0, b.x1]) };
}
// The holes of one shape: background that cannot be reached from outside it. Gives how far down each one is, 0 to 1.
function holes(seen, w, b, high) {
  const W = b.x1 - b.x0 + 3, H = b.y1 - b.y0 + 3, f = new Uint8Array(W * H), out = [], ink = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1 && seen[(b.y0 + y - 1) * w + b.x0 + x - 1] === b.id;
  const fill = s => { const q = [s]; let n = 0, sy = 0; f[s] = 1; while (q.length) { const p = q.pop(), x = p % W, y = (p / W) | 0; n++; sy += y; for (const [X, Y] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (X >= 0 && Y >= 0 && X < W && Y < H && !f[Y * W + X] && !ink(X, Y)) { f[Y * W + X] = 1; q.push(Y * W + X); } } return [n, sy / n]; };
  fill(0); for (let i = 0; i < f.length; i++) if (!f[i] && !ink(i % W, (i / W) | 0)) { const [n, y] = fill(i); if (n > high * high * 0.006) out.push(y / H); } return out;
}
// The number alone, black on white, `high` dots tall, once or several times in a row.
function closeUp(k, high, times = 1) {
  const [x, y, w, h] = k.at, [s, g] = sheet(w + 2, h + 2), d = g.createImageData(w + 2, h + 2); for (let j = 0; j < h + 2; j++) for (let i = 0; i < w + 2; i++) { const X = x + i - 1, Y = y + j - 1, v = X < 0 || Y < 0 || X >= k.w || Y * k.w + X >= k.L.length ? 0 : Math.min(1, Math.abs(k.L[Y * k.w + X] - k.bg) / k.top), o = (j * (w + 2) + i) * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = Math.round(255 * (1 - v)); d.data[o + 3] = 255; } g.putImageData(d, 0, 0);
  const pad = Math.round(high * 0.7), cw = Math.round((w + 2) * (high / h)), ch = Math.round((h + 2) * (high / h)), gap = Math.round(high * 1.6), [c, q] = sheet(cw * times + gap * (times - 1) + pad * 2, ch + pad * 2); q.fillStyle = '#fff'; q.fillRect(0, 0, c.width, c.height); for (let t = 0; t < times; t++) q.drawImage(s, pad + t * (cw + gap), pad, cw, ch);
  const e = q.getImageData(0, 0, c.width, c.height); for (let i = 0; i < e.data.length; i += 4) e.data[i] = e.data[i + 1] = e.data[i + 2] = e.data[i] < 140 ? 0 : 255; q.putImageData(e, 0, 0); return c;
}
// The words of a photo, level and by themselves, black on an even white: light, shade and shine around a word are taken away, and grey words become as dark as black ones.
export function evenOut(c, soft = 1) {
  const w = c.width, h = c.height, g = c.getContext('2d', { willReadFrequently: true }), I = g.getImageData(0, 0, w, h), d = I.data, L = grey(g, w, h); if (darkOne(L, w, h)) for (let i = 0; i < d.length; i += 4) for (let e = 0; e < 3; e++) d[i + e] = 255 - d[i + e];
  const em = Math.max(8, Math.round(w / 24)), { o } = smooth(inkOf({ w, h, d }, em), soft), B = Math.max(8, em), W = Math.ceil(w / B), H = Math.ceil(h / B), M = new Float32Array(W * H), some = []; for (let i = 0; i < o.length; i += 53) some.push(Math.abs(o[i]));
  // The darkest ink near each place. What is hardly darker than the roughness of an empty place is no ink.
  some.sort((a, b) => a - b); const rough = some[some.length >> 1]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((y / B) | 0) * W + ((x / B) | 0), v = o[y * w + x]; if (v > M[i]) M[i] = v; } const all = [...M].sort((a, b) => a - b), least = Math.max(12, rough * 7, all[Math.floor(all.length * 0.9)] * 0.22);
  const N = M.map((_, i) => { const x = i % W, y = (i - x) / W; let m = least; for (let e = -1; e < 2; e++) for (let f = -1; f < 2; f++) { const X = x + e, Y = y + f; if (X >= 0 && Y >= 0 && X < W && Y < H) m = Math.max(m, M[Y * W + X] * (e || f ? 0.55 : 1)); } return m; });
  for (let y = 0; y < h; y++) { const v = Math.max(0, Math.min(H - 1.001, y / B - 0.5)), y0 = v | 0, q = v - y0, y1 = Math.min(H - 1, y0 + 1); for (let x = 0; x < w; x++) { const u = Math.max(0, Math.min(W - 1.001, x / B - 0.5)), x0 = u | 0, p = u - x0, x1 = Math.min(W - 1, x0 + 1), m = (N[y0 * W + x0] * (1 - p) + N[y0 * W + x1] * p) * (1 - q) + (N[y1 * W + x0] * (1 - p) + N[y1 * W + x1] * p) * q, i = (y * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255 - 255 * Math.min(1, Math.max(0, (o[y * w + x] / m - 0.18) / 0.62)); d[i + 3] = 255; } }
  const [q, r] = sheet(w, h); r.putImageData(I, 0, 0); return q;
}
function straight(pic) { const l = level(pic, { wide: true, most: 2000 }); return l && Math.abs(l.angle) < 30 ? { scale: l.scale, raw: l.canvas, even: evenOut(l.canvas, Math.max(0.8, l.canvas.width / 1100)) } : null; }
// A small word with all its greys, sharpened: made black and white, its soft letters would run into one another.
function sharpUp(k, high, much) {
  const [x, y, w, h] = k.at, m = Math.round(h * 0.5), W = w + 2 * m, H = h + 2 * m, a = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const X = x + i - m, Y = y + j - m; a[j * W + i] = X < 0 || Y < 0 || X >= k.w || Y * k.w + X >= k.L.length ? 0 : Math.min(1.2, Math.abs(k.L[Y * k.w + X] - k.bg) / k.top); }
  const b = smooth({ w: W, h: H, o: a }, h * 0.09).o, [s, g] = sheet(W, H), d = g.createImageData(W, H); for (let i = 0; i < a.length; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 255 * (1 - Math.max(0, Math.min(1, a[i] + (a[i] - b[i]) * much))); d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0);
  const z = high / h, [c, q] = sheet(W * z, H * z); q.drawImage(s, 0, 0, c.width, c.height); return c;
}
const thrice = t => { const s = t.replace(/\s/g, ''), n = s.length / 3; return s && Number.isInteger(n) && s === s.slice(0, n).repeat(3) ? s.slice(0, n) : s; };

/* pic: the drawn picture. read(canvas, step, {mode, letters}): the text engine, gives lines of words.
   Gives {v: {orders, ipp}, odd: [keys to look at], rt: '16:37', pic: the picture that was read, which is a level one when it was a photo, part: [x, y, width, height] of the two numbers with their labels in it} or null when it is not this screen. */
export async function thorPhoto(pic, read, onStep = () => {}) {
  const text = L => L.map(l => l.map(w => w.t).join(' ')).join('\n'); let iw, ih, at = null, size = 1, seen = '', T = [], tries = 0, known = 0;
  const find = async (from, looks) => {
    iw = from.naturalWidth || from.width; ih = from.naturalHeight || from.height; seen = ''; T = [];
    for (const [wide, mode] of looks) {
      const k = wide / iw; if (ih * k > 6000) continue; const [c, g] = sheet(iw * k, ih * k); g.drawImage(from, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height), L = grey(g, c.width, c.height), dark = darkOne(L, c.width, c.height); for (let i = 0; i < L.length; i++) d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = dark ? 255 - L[i] : L[i]; g.putImageData(d, 0, 0);
      const n = tries++, R = await read(c, p => onStep(((n ? 0.35 : 0) + p * 0.35) * (n ? 0.6 : 1)), { mode }); seen += `\n${text(R)}`; T.push(...R.flat().map(w => ({ ...w, x0: w.x0 / k, x1: w.x1 / k, y0: w.y0 / k, y1: w.y1 / k }))); known = Math.max(known, SIGN.filter(t => T.some(x => like(x.t, t))).length); at = thorPlaces(R.flat(), c.width); if (at) { size = 1 / k; return true; }
    } return false;
  };
  // A photo of the phone: its words are turned level, what is around them is cut away, and they are made larger.
  let raw = pic, photo = false, large = 1; const guess = () => { at = thorGuess(T); size = 1; return !!at; }, flat = async () => { const l = straight(pic); if (!l || !((await find(l.even, [LOOK[0], LOOK[2]])) || guess())) return false; pic = l.even; raw = l.raw; large = l.scale; return (photo = true); };
  if (await find(pic, LOOK.slice(0, 1))) { if (Math.abs(at.lean) > 0.02) { const was = [iw, ih, at, size, seen, T]; if (!(await flat())) [iw, ih, at, size, seen, T] = was; } } else if (!(await flat()) && (known < 2 || (!(await find(pic, LOOK.slice(1))) && !guess()))) return null;   // hardly a word of this screen in all looks: it is another picture
  // The labels of numbers that were found by their place are read close up: 2 it was read, 1 it is as long as its word, 0 neither, -1 another word is clearly there, so it is another screen. One of the two has to be read, and the other at least as long as it should be: this screen always has the same places. Otherwise both numbers are marked. A number whose label does not even have the length stays empty. When neither could be read, only a photo is taken for this screen: a plain screenshot would show other words there.
  const named = async key => { const b = at.name && at.name[key]; if (!b) return 2; let fits = 0, other = 0; for (const from of raw === pic ? [pic] : [raw, pic]) { const said = [], k = ink(from, size, b, true), [lo, hi] = key === 'orders' ? [3.4, 5.4] : [1.5, 2.5]; if (k && k.at[2] > k.at[3] * lo && k.at[2] < k.at[3] * hi) fits = 1; if (k) for (const [high, much] of [[44, 1.5], [32, 3], [60, 3]]) { const x = text(await read(sharpUp(k, high, much), () => {}, { mode: '7' })); if (thorLabel(x, key)) return 2; said.push(plain(x)); } if (said.length && said[0].length > 2 && said.every(x => x === said[0])) other = 1; } return other ? -1 : fits; };
  const v = {}, names = {}; let done = 0;
  const odd = (await Promise.all(OWN.map(async key => {
    const src = ink(pic, size, at[key]) ? pic : raw, k = ink(src, size, at[key]), letters = '0123456789.', one = async (c, times = 1, mode = '7') => { const L = (await read(c, () => {}, { mode, letters })).flat().map(w => w.t).join(''); return times > 1 ? thrice(L) : L; }, look = (high, times = 1) => one(closeUp(k, high, times), times);
    const R = k ? await Promise.all([look(32), look(24), look(32, 3)]) : []; let x = thorValue(R, key, k && k.shape); if (k && !x.sure) { R.push(...(await Promise.all([look(44), look(28)]))); x = thorValue(R, key, k.shape); }
    // Digits that touch, or holes that come and go with a little less or more ink: the shapes prove little, so more readings are needed.
    const pale = k && k.shape && (ink(src, size, at[key], false, 0.3) || {}).shape, vague = k && (!k.shape || k.shape.some(q => q.many) || !pale || pale.map(q => q.k + q.n).join() !== k.shape.map(q => q.k + q.n).join());
    if (vague) x = { ...x, sure: false };
    // Soft digits run together when they are made black and white, and a soft 9 closes at its open end. So they are also read with all their greys, and their shapes are looked at with less ink.
    if (k && !x.sure) {
      const G = [], S = [k.shape, pale, ...[0.6, 0.72].map(q => (ink(src, size, at[key], false, q) || {}).shape)].filter(Boolean);
      for (const some of [[[40, 1.5], [56, 1.5], [32, 3], [48, 3]], [[64, 1.5], [80, 1.5], [72, 3]], null]) {
        // At last digit by digit: two thin ones side by side, as in 11, are often read as one.
        if (!some && (!k.shape || k.shape.some(q => q.many || q.k === 'o'))) break; const whole = [...R, ...G];
        G.push(...(await Promise.all(some ? some.map(([high, much]) => one(sharpUp(k, high, much))) : [28, 36, 44, 52, 60].map(async high => (await Promise.all(k.bits.map(([a, b], i) => (k.shape[i].k === '.' ? '.' : one(closeUp({ ...k, at: [a, k.at[1], b - a + 1, k.at[3]] }, high), 1, '10'))))).join('')))));
        const y = thorAgree(R, G, S, key); if (y.v !== null) x = { ...y, sure: y.sure && (!!some || !vague || whole.filter(t => Number(t) === y.v).length > 1) }; if (x.sure) break;
      }
    }
    if (k && k.cut) x = { ...x, sure: false };
    v[key] = x.v; names[key] = await named(key); onStep(0.4 + (++done / OWN.length) * 0.5); return x.sure ? '' : key;
  }))).filter(Boolean);
  const least = Math.min(...OWN.map(k => names[k])), best = Math.max(...OWN.map(k => names[k])); if (least < 0 || (best < 2 && (least < 1 || !photo))) return null;
  if (best < 2 || least < 1) for (const k of OWN) { if (!names[k]) v[k] = null; if (!odd.includes(k)) odd.push(k); }
  // The time is small print, so its line is read again from close by. Only the same time twice is taken.
  // In a photo three have to agree and none may say something else.
  // Where its letters are only a few dots tall, a 1 can look like a 3 every time: then it stays empty.
  const step = ((at.defects.y0 - at.orders.y0) * size) / large, tinyPrint = photo && step < 130;
  let rt = ''; const need = photo ? 3 : 2, r = !tinyPrint && T.find(w => like(w.t, 'refreshed')), all = [thorTime(seen)].filter(Boolean), again = async L => { for (const f of L) { const x = thorTime(text(await f())); if (x) all.push(x); rt = all.find(x => all.filter(q => q === x).length >= need) || ''; if (rt && (!photo || all.every(x => x === rt))) return; rt = photo ? '' : rt; } };
  if (r) { const h = r.y1 - r.y0, b = [Math.max(0, r.x0 - h), Math.max(0, r.y0 - h * 0.6), Math.min(iw, r.x0 + (r.x1 - r.x0) * 2.7), Math.min(ih, r.y1 + h * 0.6)]; await again([34, 46].map(high => async () => { const z = high / h, [c, g] = sheet((b[2] - b[0]) * z, (b[3] - b[1]) * z); g.drawImage(pic, b[0], b[1], b[2] - b[0], b[3] - b[1], 0, 0, c.width, c.height); return read(c, () => {}, { mode: '7' }); })); }
  // It could not be read there: it stands right below the title.
  const d = !rt && !tinyPrint && new Set(all).size < 2 && T.find(w => like(w.t, 'details')), a = d && T.find(w => like(w.t, 'shift') && w.x1 <= d.x0 + 3 && Math.abs(mid(w) - mid(d)) < tall(d)); if (a) { const h = tall(a), k = ink(raw, 1, { x0: Math.max(0, a.x0 - h), x1: Math.min(iw, d.x1 + h), y0: Math.max(a.y1, d.y1) + h * 0.05, y1: Math.max(a.y1, d.y1) + h * 1.35 }, 'line'); if (k) await again([[44, 1.5], [32, 3], [32, 1.5], [60, 3]].map(([high, much]) => () => read(sharpUp(k, high, much), () => {}, { mode: '7' }))); }
  const B = OWN.map(k => at[k]), up = (at.defects.y0 - at.orders.y0) * 0.42, x0 = Math.max(0, Math.min(...B.map(b => b.x0)) * size), y0 = Math.max(0, (at.orders.y0 - up) * size), x1 = Math.min(iw, Math.max(...B.map(b => b.x1)) * size), y1 = Math.min(ih, Math.max(...B.map(b => b.y1)) * size);
  onStep(1); return { v, odd, rt, pic: raw, part: [x0, y0, x1 - x0, y1 - y0].map(Math.round) };
}
