// Reads a person's own screenshot of Zepto's Thor app, the screen "Shift Details": Orders, IPP, Defect count, Defect Rate, and the time it was refreshed.
// The labels are found first. Then every number is cut out below its label, made black on white and read again three ways.
// One plain look is not enough: it can take a 90 for a 20 and be sure of it. So each reading must also fit the shapes that are there: how many digits, where the point is, and the holes in them (a 9 has one, a 2 has none).
// A number that is not clear is marked for the person to look at. Nothing is guessed.
export const THOR = ['orders', 'ipp', 'defects', 'defPct'];
const WIDE = 1080, LOOK = [[WIDE, '11'], [1500, '11'], [WIDE, '6'], [760, '11']], mid = w => (w.y0 + w.y1) / 2, tall = w => w.y1 - w.y0, plain = t => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');
// One letter may be wrong in a longer word.
const like = (t, want) => { const a = plain(t); if (a === want) return true; if (want.length < 5 || Math.abs(a.length - want.length) > 1) return false; let i = 0; while (i < a.length && a[i] === want[i]) i++; let j = 0; while (j < a.length - i && j < want.length - i && a[a.length - 1 - j] === want[want.length - 1 - j]) j++; return Math.max(a.length, want.length) - i - j <= 1; };

/* Where the four numbers are. words: [{t, x0, y0, x1, y1}] of the whole picture, w: its width.
   Orders is on the left and IPP on the right of one line, Defect count and Defect Rate on the line below. Anything else is not this screen: a table of many people has the same words. */
export function thorPlaces(words, w) {
  const L = words.filter(x => String(x.t).trim()), O = L.filter(x => like(x.t, 'orders') || plain(x.t) === 'order'), I = L.filter(x => /^[il1|!]pp$/i.test(String(x.t).replace(/[^a-z0-9|!]/gi, ''))), F = L.filter(x => like(x.t, 'defect'));
  // A photo of the screen can lean a little, so words far apart on one line may be a bit higher or lower.
  const level = (a, b, h) => Math.abs(mid(a) - mid(b)) < h * 0.8 + Math.max(0, Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1)) * 0.07;
  for (const i of I) for (const o of O) {
    const h = Math.max(tall(o), tall(i)); if (o.x1 >= i.x0 || !level(o, i, h) || i.x0 - o.x1 < w * 0.2) continue;
    const row = F.filter(f => mid(f) > mid(o) + h * 2 && mid(f) < mid(o) + h * 14), pair = (f, t) => L.some(x => like(x.t, t) && x.x0 >= f.x1 - 2 && x.x0 - f.x1 < h * 2 && level(x, f, h));
    const a = row.find(f => f.x0 < i.x0 - w * 0.2 && (pair(f, 'count') || Math.abs(f.x0 - o.x0) < h * 2)), b = row.find(f => f !== a && f.x1 > (o.x1 + i.x0) / 2 && (pair(f, 'rate') || i.x1 - f.x0 < w * 0.4) && (!a || level(a, f, h)));
    if (!a && !b) continue;
    // More than one IPP or Orders on that line is the heading of a table.
    if (L.filter(x => level(x, x.x0 < (o.x1 + i.x0) / 2 ? o : i, h)).length > 3) continue;
    const step = a ? mid(a) - mid(o) : mid(b) - mid(i), half = (o.x0 + i.x1) / 2, pad = h * 1.2, lean = mid(i) - mid(o),
      // The right side ends with the label that goes furthest, as a number below a short word can be longer than the word.
      rate = b && L.find(x => like(x.t, 'rate') && x.x0 >= b.x1 - 2 && x.x0 - b.x1 < h * 2 && level(x, b, h)), end = Math.max(i.x1, b ? b.x1 : 0, rate ? rate.x1 : 0), box = (left, y) => ({ x0: Math.max(0, left ? o.x0 - pad : half), x1: Math.min(w, left ? half : end + pad), y0: y + h * 0.18, y1: y + step * 0.74 - h });
    return { orders: box(true, o.y1), ipp: box(false, i.y1), defects: box(true, a ? a.y1 : b.y1 - lean), defPct: box(false, b ? b.y1 : a.y1 + lean) };
  }
  return null;
}
// "refreshed at 04:37 pm" as 16:37, or ''. The clock of the phone at the very top is not used: it has no am or pm.
export function thorTime(text) {
  const t = String(text).replace(/\s+/g, ' '), m = t.match(/\b([0-1]?\d)\s*[:.;]?\s*([0-5]\d)\s*([ap])\s*\.?\s*[mn]\b/i); if (!m) return '';
  const h = Number(m[1]); return h < 1 || h > 12 ? '' : `${String((h % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0)).padStart(2, '0')}:${m[2]}`;
}
// The holes that each digit has: [how few, how many, where: -1 above the middle, 1 below it]. Some letters have an open 4.
const HOLES = [[1, 1, 0], [0, 0], [0, 0], [0, 0], [0, 1], [0, 0], [1, 1, 1], [0, 0], [2, 2], [1, 1, -1]];
// Do these digits fit the shapes? shape: from left to right 'd' a digit with {n: holes, y: where the first one is, 0 to 1}, '.' a point, 'o' a part of %.
export function thorFits(s, shape, key) {
  if (!shape) return true; let i = 0;
  for (const c of s) { const q = shape[i++]; if (!q) return false; if (c === '.') { if (q.k !== '.') return false; continue; } if (q.k !== 'd') return false; const [a, b, y] = HOLES[c]; if (q.n < a || q.n > b || (y && q.n && (q.y - 0.5) * y < 0)) return false; }
  const rest = shape.slice(i); return key === 'defPct' ? rest.length === 1 ? rest[0].wide || rest[0].n > 1 : rest.length > 1 && rest.length < 4 && rest[0].k === 'o' : !rest.length;
}
/* From the readings of one number to its value. reads: texts. shape: what thorFits needs, or null when the digits touch each other.
   {v, sure}: v is null when no two readings agree. */
export function thorValue(reads, key, shape = null) {
  const one = t => { let s = String(t).replace(/\s/g, ''); if (key === 'defPct') { if (!/%$/.test(s)) return null; s = s.replace(/%+$/, ''); } return /^\d{1,5}(\.\d{1,2})?$/.test(s) && !/^0\d/.test(s) && !((key === 'orders' || key === 'defects') && /\./.test(s)) ? s : null; };
  const V = reads.map(one), best = L => { const n = v => L.filter(x => x === v).length, t = [...L].sort((a, b) => n(b) - n(a))[0]; return t !== undefined && n(t) > 1 ? t : undefined; }, F = V.filter(v => v !== null && thorFits(v, shape, key));
  let top = best(F), sure = !!top && F.every(x => x === top) && (!!shape || V.every(x => x === top));
  // Every reading lost the point, but the point is there to see: it is put back, and the person looks at it.
  if (top === undefined && shape && (key === 'ipp' || key === 'defPct')) { const at = shape.findIndex(q => q.k === '.'); if (at > 0) top = best(reads.map(t => String(t).replace(/[\s%]/g, '')).filter(t => /^\d{2,6}$/.test(t)).map(t => `${t.slice(0, at)}.${t.slice(at)}`).filter(t => /^\d{1,5}\.\d{1,2}$/.test(t) && !/^0\d/.test(t) && thorFits(t, shape, key))); }
  const v = Number(top), most = { orders: 2000, ipp: 1500, defects: 500, defPct: 100 }[key]; return top === undefined || v > most ? { v: null, sure: false } : { v, sure };
}

/* ---------- looking at the picture ---------- */
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return [c, g]; };
const grey = (g, w, h) => { const d = g.getImageData(0, 0, w, h).data, L = new Uint8Array(w * h); for (let i = 0; i < L.length; i++) L[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8; return L; };
const middle = L => { const n = new Uint32Array(256); for (const v of L) n[v]++; let s = 0; for (let i = 0; i < 256; i++) if ((s += n[i]) >= L.length / 2) return i; return 255; };
// The ink inside a box: what differs from the background, without specks and lines. Works on white and on a dark screen.
function ink(pic, size, box) {
  const z = Math.max(1, 140 / Math.max(1, box.y1 - box.y0)), [c, g] = sheet((box.x1 - box.x0) * z, (box.y1 - box.y0) * z), w = c.width, h = c.height; g.drawImage(pic, box.x0 * size, box.y0 * size, (box.x1 - box.x0) * size, (box.y1 - box.y0) * size, 0, 0, w, h);
  const L = grey(g, w, h), bg = middle(L); let top = 0; for (const v of L) top = Math.max(top, Math.abs(v - bg)); if (top < 50) return null;
  const on = new Uint8Array(w * h), seen = new Int32Array(w * h); for (let i = 0; i < on.length; i++) on[i] = Math.abs(L[i] - bg) > top * 0.45 ? 1 : 0;
  const B = []; for (let i = 0; i < on.length; i++) { if (!on[i] || seen[i]) continue; const q = [i], b = { x0: w, y0: h, x1: 0, y1: 0, n: 0, id: B.length + 1 }; seen[i] = b.id; while (q.length) { const p = q.pop(), x = p % w, y = (p / w) | 0; b.n++; if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y; for (const [r, ok] of [[p - 1, x > 0], [p + 1, x < w - 1], [p - w, y > 0], [p + w, y < h - 1]]) if (ok && on[r] && !seen[r]) { seen[r] = b.id; q.push(r); } } B.push(b); }
  // The number is made of the tall shapes. A dot or a part of % belongs to it when it stands between or right beside them.
  const big = Math.max(0, ...B.filter(b => b.x1 - b.x0 < w * 0.25 && b.y0 > 0 && b.y1 < h - 1).map(b => b.y1 - b.y0 + 1)); if (big < h * 0.12) return null;
  const T = B.filter(b => b.y1 - b.y0 + 1 >= big * 0.75 && b.x1 - b.x0 < w * 0.25 && b.y0 > 0 && b.y1 < h - 1), y0 = Math.min(...T.map(b => b.y0)), y1 = Math.max(...T.map(b => b.y1)); if (y1 - y0 > big * 1.4) return null;
  const x0 = Math.min(...T.map(b => b.x0)), x1 = Math.max(...T.map(b => b.x1)), P = B.filter(b => b.n > big * big * 0.008 && b.y0 >= y0 - 3 && b.y1 <= y1 + 3 && b.x0 >= x0 - big * 0.9 && b.x1 <= x1 + big * 0.9), a = Math.min(...P.map(b => b.x0)), e = Math.max(...P.map(b => b.x1));
  const high = y1 - y0 + 1, shape = P.sort((p, q) => p.x0 - q.x0).map(b => { const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1; if (bh < high * 0.75) return { k: bh < high * 0.35 && b.y1 > y1 - high * 0.15 && bw < high * 0.35 ? '.' : 'o' }; const o = holes(seen, w, b, high); return { k: 'd', n: o.length, y: o.length ? o[0] : 0, ...(bw > high * 0.95 ? { wide: true } : {}) }; });
  return { L, w, bg, top, at: [a, y0, e - a + 1, high], shape: shape.some((q, i) => q.wide && i < shape.length - 1) || (shape.length === 1 && shape[0].wide) ? null : shape };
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
const thrice = t => { const s = t.replace(/\s/g, ''), n = s.length / 3; return s && Number.isInteger(n) && s === s.slice(0, n).repeat(3) ? s.slice(0, n) : s; };

/* pic: the drawn picture. read(canvas, step, {mode, letters}): the text engine, gives lines of words.
   Gives {v: {orders, ipp, defects, defPct}, odd: [keys to look at], rt: '16:37', part: [x, y, width, height] of the four numbers with their labels} or null when it is not this screen. */
export async function thorPhoto(pic, read, onStep = () => {}) {
  const iw = pic.naturalWidth || pic.width, ih = pic.naturalHeight || pic.height, text = L => L.map(l => l.map(w => w.t).join(' ')).join('\n'); let at = null, size = 1, seen = '', T = [];
  for (const [n, [wide, mode]] of LOOK.entries()) {
    const k = wide / iw; if (ih * k > 6000) continue; const [c, g] = sheet(iw * k, ih * k); g.drawImage(pic, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height), L = grey(g, c.width, c.height), dark = middle(L) < 110; for (let i = 0; i < L.length; i++) d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = dark ? 255 - L[i] : L[i]; g.putImageData(d, 0, 0);
    const R = await read(c, p => onStep(((n ? 0.35 : 0) + p * 0.35) * (n ? 0.6 : 1)), { mode }); seen += `\n${text(R)}`; T.push(...R.flat().map(w => ({ ...w, x0: w.x0 / k, x1: w.x1 / k, y0: w.y0 / k, y1: w.y1 / k }))); at = thorPlaces(R.flat(), c.width); if (at) { size = 1 / k; break; }
  }
  if (!at) return null;
  const v = {}; let done = 0;
  const odd = (await Promise.all(THOR.map(async key => {
    const k = ink(pic, size, at[key]), letters = key === 'defPct' ? '0123456789.%' : '0123456789.', look = async (high, times = 1) => { const L = (await read(closeUp(k, high, times), () => {}, { mode: '7', letters })).flat().map(w => w.t).join(''); return times > 1 ? thrice(L) : L; };
    const R = k ? await Promise.all([look(32), look(24), look(32, 3)]) : []; let x = thorValue(R, key, k && k.shape); if (k && !x.sure) { R.push(...(await Promise.all([look(44), look(28)]))); x = thorValue(R, key, k.shape); }
    v[key] = x.v; onStep(0.4 + (++done / 4) * 0.5); return x.sure ? '' : key;
  }))).filter(Boolean);
  // No wrong order, but a rate above 0, cannot be: one of the two was read wrong.
  if (v.defects === 0 && v.defPct > 0) for (const q of ['defects', 'defPct']) if (!odd.includes(q)) odd.push(q);
  // The time is small print, so its line is read again from close by. Only the same time twice is taken.
  let rt = thorTime(seen); const r = T.find(w => like(w.t, 'refreshed'));
  if (r) { const h = r.y1 - r.y0, b = [Math.max(0, r.x0 - h), Math.max(0, r.y0 - h * 0.6), Math.min(iw, r.x0 + (r.x1 - r.x0) * 2.7), Math.min(ih, r.y1 + h * 0.6)], again = []; for (const high of [34, 46]) { const z = high / h, [c, g] = sheet((b[2] - b[0]) * z, (b[3] - b[1]) * z); g.drawImage(pic, b[0], b[1], b[2] - b[0], b[3] - b[1], 0, 0, c.width, c.height); again.push(thorTime(text(await read(c, () => {}, { mode: '7' })))); } const all = [rt, ...again].filter(Boolean); rt = all.find(x => all.filter(q => q === x).length > 1) || ''; } else rt = '';
  const B = Object.values(at), up = (at.defects.y0 - at.orders.y0) * 0.42, x0 = Math.max(0, Math.min(...B.map(b => b.x0)) * size), y0 = Math.max(0, (at.orders.y0 - up) * size), x1 = Math.min(iw, Math.max(...B.map(b => b.x1)) * size), y1 = Math.min(ih, Math.max(...B.map(b => b.y1)) * size);
  onStep(1); return { v, odd, rt, part: [x0, y0, x1 - x0, y1 - y0].map(Math.round) };
}
