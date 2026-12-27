// Finds a table in a photo or screenshot by its lines, also when the photo is tilted, dark or a little blurred, and gives every box of it
// as clean black words on white. It knows nothing about rosters: readgrid.js decides what the boxes mean. Everything runs on the phone.
const mid = L => { const S = Float64Array.from(L).sort(); return S.length ? S[S.length >> 1] : 0; }, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* ---------- the picture ---------- */
export function pixels(img, most = 2600) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.min(1, most / Math.max(iw, ih)), w = Math.max(1, Math.round(iw * k)), h = Math.max(1, Math.round(ih * k)), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  c.width = w; c.height = h; g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h); return { w, h, d: g.getImageData(0, 0, w, h).data };
}
const greyOf = ({ w, h, d }) => { const g = new Float32Array(w * h); for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = d[j] * 0.3 + d[j + 1] * 0.59 + d[j + 2] * 0.11; return g; };

/* ---------- lines ----------
   ridge: how much darker a point is than the points a little above and below it (across = 1), or left and right of it (across = 0). */
function ridge(g, w, h, across, r) {
  const o = new Float32Array(w * h), s = across ? w : 1, e = r * s;
  for (let y = across ? r : 0; y < h - (across ? r : 0); y++) for (let x = across ? 0 : r, i = y * w + x; x < w - (across ? 0 : r); x++, i++) { const v = Math.min(g[i - e], g[i + e]) - g[i]; if (v > 0) o[i] = v > 60 ? 60 : v; }
  return o;
}
// Lines followed from the middle of the picture to both sides. Gives [{c: place at the middle, b: slope, n: how much of the way it was seen, from, to}].
function follow(R, w, h, across, lo, hi) {
  // Turned so that a line always runs along u, and its place is v.
  const U = across ? w : h, Vn = across ? h : w, at = across ? (u, v) => v * w + u : (u, v) => u * w + v, S = 48, step = (hi - lo) / S, P = [];
  for (let s = 0; s < S; s++) {
    const a = Math.round(lo + s * step), b = Math.max(a + 1, Math.round(lo + (s + 1) * step)), p = new Float32Array(Vn); for (let u = a; u < b && u < U; u++) for (let v = 0; v < Vn; v++) p[v] += R[at(u, v)]; const L = []; for (let v = 0; v < Vn; v++) p[v] /= b - a;
    for (let v = 2; v < Vn - 2; v++) if (p[v] > 3 && p[v] >= p[v - 1] && p[v] > p[v + 1] && p[v] >= p[v - 2] && p[v] > p[v + 2]) { const q = p[v - 1] + p[v] + p[v + 1]; L.push([(p[v - 1] * (v - 1) + p[v] * v + p[v + 1] * (v + 1)) / q, p[v]]); } P.push(L);
  }
  const near = (s, v, tol) => { let b = null; for (const q of P[s]) { const d = Math.abs(q[0] - v); if (d <= tol && (!b || d - q[1] * 0.02 < Math.abs(b[0] - v) - b[1] * 0.02)) b = q; } return b; }, out = [], mu = s => lo + (s + 0.5) * step, C = (lo + hi) / 2;
  const fit = L => { let n = 0, sx = 0, sy = 0, xx = 0, xy = 0; for (const [s, v] of L) { const x = mu(s) - C; n++; sx += x; sy += v; xx += x * x; xy += x * v; } const q = n * xx - sx * sx, b = q ? (n * xy - sx * sy) / q : 0; return { c: (sy - b * sx) / n, b }; };
  for (const s0 of [24, 12, 36, 18, 30, 6, 42]) for (const [v0, p0] of P[s0]) {
    if (out.some(l => Math.abs(l.c + l.b * (mu(s0) - C) - v0) < 2.5)) continue; const L = [[s0, v0]], power = new Map([[s0, p0]]);
    for (const dir of [1, -1]) { let miss = 0, tail = [[s0, v0]]; for (let s = s0 + dir; s >= 0 && s < S && miss < 5; s += dir) { const T = L.length > 5 ? fit(L) : null, last = tail[tail.length - 1], guess = T ? T.c + T.b * (mu(s) - C) : last[1], q = near(s, guess, T ? 1.6 + miss * 0.4 : 2.5 + step * 0.13); if (q) { tail.push([s, q[0]]); L.push([s, q[0]]); power.set(s, q[1]); miss = 0; } else miss++; } }
    if (L.length < 14) continue; let f = fit(L), K = L.filter(([s, v]) => Math.abs(f.c + f.b * (mu(s) - C) - v) < 1.5); if (K.length < 12) continue; f = fit(K); const ss = K.map(q => q[0]); out.push({ ...f, n: K.length / S, p: mid(ss.map(s => power.get(s))), from: mu(Math.min(...ss)), to: mu(Math.max(...ss)) });
  }
  const best = []; for (const l of out.sort((a, b) => b.n - a.n)) if (!best.some(q => Math.abs(q.c - l.c) < 3 && Math.abs(q.b - l.b) < 0.02)) best.push(l); const top = best.map(l => l.p).sort((a, b) => b - a)[Math.floor(best.length * 0.15)] || 1; return { lines: best.filter(l => l.p > top * 0.3).sort((a, b) => b.n * b.p - a.n * a.p), C };   // the pattern that a screen makes in a photo is faint
}
// The slope of a line depends on where it is: b = p + q * c. Found by trying pairs, so a few wrong lines do no harm.
function pencil(L, size) {
  if (L.length < 3) return { p: L.length ? mid(L.map(l => l.b)) : 0, q: 0 }; let best = { n: -1, p: 0, q: 0 }; const A = L.slice(0, 40), tol = 1.6 / size;
  for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const dc = A[j].c - A[i].c; if (Math.abs(dc) < size * 0.06) continue; const q = (A[j].b - A[i].b) / dc, p = A[i].b - q * A[i].c; if (Math.abs(q * size) > 0.6) continue; let n = 0; for (const l of A) if (Math.abs(p + q * l.c - l.b) < tol) n += l.n * l.p; if (n > best.n) best = { n, p, q }; }
  const I = A.filter(l => Math.abs(best.p + best.q * l.c - l.b) < tol * 1.5); if (I.length < 3) return best.n < 0 ? { p: mid(A.map(l => l.b)), q: 0 } : best; let n = 0, sx = 0, sy = 0, xx = 0, xy = 0; for (const l of I) { n += l.n; sx += l.n * l.c; sy += l.n * l.b; xx += l.n * l.c * l.c; xy += l.n * l.c * l.b; } const d = n * xx - sx * sx, q = d > 1e-6 ? (n * xy - sx * sy) / d : 0; return { p: (sy - q * sx) / n, q };
}
/* Draws the picture again so that the table's lines are level and upright. */
export function straighten(px, dark = false) {
  const grey = q => { const g = greyOf(q); return dark ? g.map(v => 255 - v) : g; }, { w, h, d } = px, g = grey(px), H = follow(ridge(g, w, h, 1, 2), w, h, 1, 0, w), good = H.lines.filter(l => l.n > 0.3 && l.to - l.from > w * 0.3); if (good.length < 4) return null;
  const A = pencil(good, w), on = good.filter(l => Math.abs(A.p + A.q * l.c - l.b) < 3 / w), top = Math.max(0, Math.min(...on.map(l => l.c)) - h * 0.02), end = Math.min(h, Math.max(...on.map(l => l.c)) + h * 0.02);
  const V = follow(ridge(g, w, h, 0, 2), w, h, 0, top, end), up = V.lines.filter(l => l.n > 0.45), B = pencil(up, h), yc = V.C, xc = H.C;
  // t: height of a level line at the middle of the picture. u: place of an upright line at the middle of the table.
  const back = (u, t) => { const m = A.p + A.q * t, k = B.p + B.q * u, X = (u - xc + k * (t - yc)) / (1 - k * m); return [X + xc, t + m * X]; }, off = Math.max(...[[0, top], [w, top], [0, end], [w, end]].map(([u, t]) => { const [x, y] = back(u, t); return Math.max(Math.abs(x - u), Math.abs(y - t)); }));
  if (off < 1.2) return { px, g, turned: 0 };
  // Corners of the photo may move out of the frame, so the new picture is as large as it must be.
  const o = new Uint8ClampedArray(w * h * 4).fill(255); for (let t = 0, j = 0; t < h; t++) for (let u = 0; u < w; u++, j += 4) { const [x, y] = back(u, t); if (x < 0 || y < 0 || x >= w - 1 || y >= h - 1) continue; const x0 = x | 0, y0 = y | 0, a = x - x0, b = y - y0, i = (y0 * w + x0) * 4, s = w * 4; for (let c = 0; c < 3; c++) o[j + c] = (d[i + c] * (1 - a) + d[i + 4 + c] * a) * (1 - b) + (d[i + s + c] * (1 - a) + d[i + s + 4 + c] * a) * b; }
  const q = { w, h, d: o }; return { px: q, g: grey(q), turned: off };
}
// The straight picture and its table. A sheet in dark mode has light lines on a dark page, so that is tried too. Null when there is no table.
// least: how many lines down the table there must be.
export function findTable(img, least = 4) { const px = pixels(img); let best = null; for (const dark of [false, true]) { const S = straighten(px, dark), g = S && (findGrid(S) || (least < 4 && findGrid(S, true))); if (g && g.cols.length >= least && g.rows.length > 4 && (!best || g.cols.length * g.rows.length > best.g.cols.length * best.g.rows.length * 1.5)) best = { S, g }; if (best && !dark && best.g.cols.length > 4) break; } return best; }

/* ---------- rows and columns ---------- */
// Peaks of a profile that are lines: [place, strength].
function peaks(p, least, gap) { const L = []; for (let i = 1; i < p.length - 1; i++) if (p[i] >= least && p[i] >= p[i - 1] && p[i] > p[i + 1]) { const l = L[L.length - 1]; if (l && i - l[0] < gap) { if (p[i] > l[1]) L[L.length - 1] = [i, p[i]]; } else L.push([i, p[i]]); } return L; }
// How much of the way across a line is seen at each place. A faint line that is always there counts more than a dark word.
const seen = (R, w, across, [x0, y0, x1, y1], least = 5) => { const n = across ? y1 - y0 : x1 - x0, p = new Float32Array(n); for (let y = y0; y < y1; y++) for (let x = x0, i = y * w + x0; x < x1; x++, i++) if (R[i] > least) p[across ? y - y0 : x - x0]++; const all = across ? x1 - x0 : y1 - y0; return p.map(v => v / all); };
// Where the picture changes from one colour to another all the way across, such as the edge of a coloured heading.
const steps = (g, w, h, [x0, y0, x1, y1]) => { const p = new Float32Array(y1 - y0); for (let y = Math.max(2, y0); y < Math.min(h - 2, y1); y++) { let up = 0, dn = 0; for (let x = x0; x < x1; x++) { const v = g[(y + 2) * w + x] - g[(y - 2) * w + x]; if (v > 7) dn++; else if (v < -7) up++; } p[y - y0] = Math.max(up, dn) / (x1 - x0); } return p; };
/* Thin lines first. When the picture was shaken or is very soft, a line is wide and faint, so it is looked for in a wider way. */
// few: a table of two columns may show only the one line between them.
export function findGrid(S, few = false) {
  let best = null; for (const [r, least] of [[2, 5], [4, 5], [4, 2.5], [6, 4]]) { const q = gridBy(S, r, least, few); if (!q || q.firm < 0.6 || q.cols.length < 3 || q.rows.length < 4) continue; q.score = q.firm * q.cols.length * Math.min(1, q.rows.length / 6); if (q.firm > 0.9 && q.cols.length > 5 && r === 2) return q; if (!best || q.score > best.score * 1.05) best = q; } return best;   // columns of letters are never as firm as real lines
}
function gridBy({ px: { w, h }, g }, wide, least, few) {
  const Rh = ridge(g, w, h, 1, Math.min(wide, 3)), Rv = ridge(g, w, h, 0, wide);
  // First the part of the picture where the table is: where upright lines cross level ones.
  let box = [0, 0, w, h], rows = [], cols = [];
  for (let turn = 0; turn < 3; turn++) {
    const ph = seen(Rh, w, 1, box, least), sm = i => Math.max(ph[i - 1] || 0, ph[i], ph[i + 1] || 0), pr = Float32Array.from(ph, (_, i) => sm(i)), top = Math.max(...pr); if (top < 0.3) return null;
    rows = peaks(pr, Math.max(0.28, top * 0.55), 7).map(([y, s]) => [y + box[1], s]); if (rows.length < 3) return null;
    const y0 = rows[0][0], y1 = rows[rows.length - 1][0], pv = seen(Rv, w, 0, [box[0], y0, box[2], y1], least), pc = Float32Array.from(pv, (_, i) => Math.max(pv[i - 1] || 0, pv[i], pv[i + 1] || 0)), tc = Math.max(...pc); if (tc < 0.35) return null;
    cols = peaks(pc, Math.max(0.4, tc * 0.6), 7).map(([x, s]) => [x + box[0], s]); if (cols.length < (few ? 1 : 2)) return null;
    const next = [Math.max(0, cols[0][0] - 4), Math.max(0, y0 - 4), Math.min(w, cols[cols.length - 1][0] + 5), Math.min(h, y1 + 5)];
    // A table that is cut off by the edge of the picture has no line there: go on to the edge while the level lines go on.
    const goes = (a, b) => { let n = 0; for (const [y] of rows) { let hit = 0; for (let x = a; x < b; x++) if (Math.max(Rh[y * w + x], Rh[Math.min(h - 1, y + 1) * w + x], Rh[Math.max(0, y - 1) * w + x]) > 5) hit++; if (hit / (b - a) > 0.5) n++; } return n / rows.length > 0.5; };
    let L = next[0]; while (L > 6 && goes(Math.max(0, L - 12), L)) L = Math.max(0, L - 12); if (cols[0][0] - L > 14) cols.unshift([L, 0]); let E = next[2]; while (E < w - 6 && goes(E, Math.min(w, E + 12))) E = Math.min(w, E + 12); if (E - cols[cols.length - 1][0] > 14) cols.push([E - 1, 0]); next[0] = Math.max(0, L - 2); next[2] = Math.min(w, E + 2);
    if (next.every((v, i) => Math.abs(v - box[i]) < 4)) break; box = next;
  }
  // Rows are nearly the same height. A line that was missed is put back, and one that is no line is taken away.
  let Y = rows.map(r => r[0]), D = Y.slice(1).map((y, i) => y - Y[i]), best = 0, pitch = mid(D); for (const p of D) { if (p < 10) continue; const n = D.filter(q => Math.abs(q - p) <= Math.max(2, p * 0.08)).length; if (n > best || (n === best && p > pitch)) { best = n; pitch = mid(D.filter(q => Math.abs(q - p) <= Math.max(2, p * 0.08))); } }
  // The lower edge of smeared headings can look like a line. The first line is the one that the next lines follow in even steps.
  while (Y.length > 3 && Y[1] - Y[0] < pitch * 0.62 && Math.abs(Y[2] - Y[1] - pitch) < Math.min(pitch * 0.15, Math.abs(Y[2] - Y[0] - pitch))) Y = Y.slice(1);
  const S = new Map(rows), out = [Y[0]]; for (let i = 1; i < Y.length; i++) { const last = out[out.length - 1], gap = Y[i] - last; if (gap < pitch * 0.62) { if (i < Y.length - 1 && out.length > 1 && S.get(Y[i]) > S.get(last) * 1.25) out[out.length - 1] = Y[i]; continue; } const n = Math.round(gap / pitch); if (n > 1 && Math.abs(gap / n - pitch) < pitch * 0.12) for (let k = 1; k < n; k++) out.push(Math.round(last + (gap * k) / n)); out.push(Y[i]); }
  // The table goes on above and below the lines that were found, as long as its upright lines go on. Its last row often has no line of its own.
  const X = cols.filter(c => c[1]).map(c => c[0]), stand = (a, b) => { a = Math.max(0, Math.round(a)); b = Math.min(h, Math.round(b)); if (b - a < pitch * 0.4) return 0; let n = 0; for (const x of X) { let hit = 0; for (let y = a; y < b; y++) if (Math.max(Rv[y * w + x], Rv[y * w + Math.max(0, x - 1)], Rv[y * w + Math.min(w - 1, x + 1)]) > least) hit++; if (hit / (b - a) > 0.6) n++; } return n / X.length; };
  const sp = steps(g, w, h, [box[0], 0, box[2], h]), edge = y => { let b = null; for (let i = Math.max(0, Math.round(y - pitch * 0.3)); i <= Math.min(h - 1, y + pitch * 0.3); i++) if (sp[i] > 0.55 && (!b || sp[i] > sp[b])) b = i; return b; };
  // Two rows in one, such as headings on a colour of their own: parted where the colour changes.
  for (let i = out.length - 1; i > 0; i--) { const a = out[i - 1], b = out[i]; if (b - a < pitch * 1.45) continue; let k = 0; for (let y = Math.round(a + pitch * 0.6); y <= b - pitch * 0.6; y++) if (sp[y] > 0.55 && (!k || sp[y] > sp[k])) k = y; if (k) { out.splice(i, 0, k); i++; } }
  for (let n = 0; n < 60; n++) { const a = out[out.length - 1]; if (a + pitch * 0.55 > h || stand(a + pitch * 0.12, a + pitch * 0.8) < 0.5) break; out.push(edge(a + pitch) ?? Math.min(h - 1, Math.round(a + pitch))); if (out[out.length - 1] <= a + 4) { out.pop(); break; } }
  for (let n = 0; n < 60; n++) { const a = out[0]; if (a - pitch * 0.55 < 0 || stand(a - pitch * 0.8, a - pitch * 0.12) < 0.5) break; out.unshift(edge(a - pitch) ?? Math.max(0, Math.round(a - pitch))); }
  // Up to three more rows above: the headings and the title, which often have no lines in them.
  let first = out[0], head = 0; for (; head < 3; head++) { const a = out[0]; if (a - pitch * 0.55 < 0) break; const e = edge(a - pitch * 0.92); out.unshift(e !== null && a - e > pitch * 0.55 ? e : Math.max(0, Math.round(a - pitch))); }
  // The rows of people are the ones of the usual height.
  while (out.indexOf(first) < out.length - 3 && Math.abs(out[out.indexOf(first) + 1] - first - pitch) > pitch * 0.3) first = out[out.indexOf(first) + 1];
  return { rows: out, cols: cols.map(c => c[0]), pitch, head, first, firm: mid(cols.filter(c => c[1]).map(c => c[1])) };
}

/* ---------- boxes ---------- */
// The colour behind the words: the one most points have.
export function ground(d, w, x0, y0, x1, y1) {
  const N = new Map(), st = Math.max(1, Math.round(((x1 - x0) * (y1 - y0)) / 900) ** 0.5 | 0); let n = 0; for (let y = y0; y < y1; y += st) for (let x = x0; x < x1; x += st) { const i = (y * w + x) * 4, k = (d[i] >> 4 << 8) | (d[i + 1] >> 4 << 4) | (d[i + 2] >> 4), q = N.get(k); n++; if (q) { q[0]++; q[1] += d[i]; q[2] += d[i + 1]; q[3] += d[i + 2]; } else N.set(k, [1, d[i], d[i + 1], d[i + 2]]); }
  let b = null; for (const q of N.values()) if (!b || q[0] > b[0]) b = q; if (!b) return { c: [255, 255, 255], share: 0 }; const c0 = [b[1] / b[0], b[2] / b[0], b[3] / b[0]]; let s = [0, 0, 0, 0]; for (const q of N.values()) { const m = [q[1] / q[0], q[2] / q[0], q[3] / q[0]]; if (Math.max(Math.abs(m[0] - c0[0]), Math.abs(m[1] - c0[1]), Math.abs(m[2] - c0[2])) < 20) { s[0] += q[0]; s[1] += q[1]; s[2] += q[2]; s[3] += q[3]; } }
  return { c: [s[1] / s[0], s[2] / s[0], s[3] / s[0]], share: s[0] / n };
}
/* Boxes drawn one under the other as black words on white, each at the same height, so they can be read in one go.
   L: [[x0, y0, x1, y1]]. tall: height of one box when drawn. sharp: 0 to 2. blur: how the photo is smeared (from softness), so that it can be undone. Gives {canvas, at: [[top, bottom]]}. */
export function sheetOf({ w, h, d }, L, { tall = 64, sharp = 0, blur = null, turns = 14, gap = 0.35 } = {}) {
  const K = L.map(b => tall / Math.max(4, b[3] - b[1])), wide = Math.round(Math.max(...L.map((b, i) => (b[2] - b[0]) * K[i]))) + tall, pad = Math.round(tall * gap), c = document.createElement('canvas'), H = L.length * (tall + pad) + pad * 2; c.width = Math.min(4000, wide); c.height = H; const g = c.getContext('2d', { willReadFrequently: true }), I = g.createImageData(c.width, H), o = I.data; o.fill(255); const at = [];
  L.forEach((b, n) => {
    const [x0, y0, x1, y1] = b.map(Math.round), k = K[n], bw = x1 - x0, bh = y1 - y0, top = pad + n * (tall + pad); at.push([top, top + tall]); if (bw < 3 || bh < 3) return; const bg = ground(d, w, x0, y0, x1, y1).c;
    // How far each point is from the colour behind it. The words are what is furthest away.
    // Brightness is sharp in a photo and colour is not, so colour counts only when the words are as bright as what is behind them.
    let f = new Float32Array(bw * bh); const tint = new Float32Array(bw * bh), top1 = a => { const H = new Uint32Array(256); for (const v of a) H[v > 255 ? 255 : v | 0]++; let q = 255, m = 0; while (q > 24 && (m += H[q]) < bw * bh * 0.012) q--; return q; }, yb = bg[0] * 0.3 + bg[1] * 0.59 + bg[2] * 0.11;
    for (let y = 0, i = 0; y < bh; y++) for (let x = 0; x < bw; x++, i++) { const j = ((clamp(y0 + y, 0, h - 1)) * w + clamp(x0 + x, 0, w - 1)) * 4; f[i] = Math.abs(d[j] * 0.3 + d[j + 1] * 0.59 + d[j + 2] * 0.11 - yb); tint[i] = Math.abs(d[j] - bg[0]) * 0.3 + Math.abs(d[j + 1] - bg[1]) * 0.5 + Math.abs(d[j + 2] - bg[2]) * 0.2; }
    let far = top1(f); const ft = top1(tint); if (far < 40 && ft > far * 1.8) { f = tint; far = ft; } if (blur) { f = unblur(f, bw, bh, blur, turns); far = top1(f); } const lo = far * 0.2, hi = far * 0.95, W = Math.min(c.width - (tall >> 1), Math.round(bw * k)), tmp = new Float32Array(W * tall);
    // Drawn larger with a soft curve (Catmull-Rom), which keeps thin strokes.
    const cr = t => { const a = Math.abs(t); return a < 1 ? 1.5 * a * a * a - 2.5 * a * a + 1 : a < 2 ? -0.5 * a * a * a + 2.5 * a * a - 4 * a + 2 : 0; }, col = new Float32Array(W * bh);
    for (let X = 0; X < W; X++) { const s = (X + 0.5) / k - 0.5, i0 = Math.floor(s), c4 = [-1, 0, 1, 2].map(e => cr(s - i0 - e)); for (let y = 0; y < bh; y++) { let v = 0; for (let e = -1; e < 3; e++) v += c4[e + 1] * f[y * bw + clamp(i0 + e, 0, bw - 1)]; col[y * W + X] = v; } }
    for (let Y = 0; Y < tall; Y++) { const s = (Y + 0.5) / k - 0.5, i0 = Math.floor(s), c4 = [-1, 0, 1, 2].map(e => cr(s - i0 - e)); for (let X = 0; X < W; X++) { let v = 0; for (let e = -1; e < 3; e++) v += c4[e + 1] * col[clamp(i0 + e, 0, bh - 1) * W + X]; tmp[Y * W + X] = v; } }
    let src = tmp; if (sharp) { const r = Math.max(1, Math.round(tall * 0.06)), bl = soft(tmp, W, tall, r); src = tmp.map((v, i) => v + sharp * (v - bl[i])); }
    for (let Y = 0; Y < tall; Y++) for (let X = 0; X < W; X++) { const t = clamp((src[Y * W + X] - lo) / (hi - lo), 0, 1), j = ((top + Y) * c.width + X + (tall >> 2)) * 4; o[j] = o[j + 1] = o[j + 2] = 255 - 255 * t; }
  });
  g.putImageData(I, 0, 0); return { canvas: c, at };
}
/* How much the photo is smeared, across and down, measured on the thinnest lines of the table itself (two lines close together look wide): a thin line that was photographed out of
   focus, or with a shaking hand, is as wide as the smear. Gives {x, y: the shape of a line, sx, sy: how wide it is, in points}. */
export function softness({ px: { w, h }, g }, { rows, cols, first }) {
  const R = 9, one = (at, along, lines, spans) => {
    const all = [];
    for (const c of lines) for (const [a, b] of spans) {
      const p = new Float64Array(2 * R + 5); for (let v = a; v < b; v++) for (let e = -R - 2; e <= R + 2; e++) p[e + R + 2] += at(c + e, v); for (let e = 0; e < p.length; e++) p[e] /= b - a;
      const l = (p[0] + p[1] + p[2]) / 3, r = (p[p.length - 1] + p[p.length - 2] + p[p.length - 3]) / 3; if (Math.abs(l - r) > 25) continue; const q = Array.from(p, (v, e) => l + ((r - l) * e) / (p.length - 1) - v); let top = R + 2; for (let e = 4; e < q.length - 4; e++) if (q[e] > q[top]) top = e; if (q[top] < 8) continue;
      let m = 0, mx = 0; for (let e = Math.max(0, top - 4); e <= Math.min(q.length - 1, top + 4); e++) if (q[e] > q[top] * 0.15) { m += q[e]; mx += q[e] * e; } const mid0 = mx / m, k = []; for (let e = -R; e <= R; e++) { const x = mid0 + e, i = Math.floor(x), f = x - i; k.push(i < 0 || i + 1 >= q.length ? 0 : q[i] * (1 - f) + q[i + 1] * f); } const pk = Math.max(...k); if (k.some((v, e) => Math.abs(e - R) > 6 && v > pk * 0.35)) continue; let t = 0, tt = 0; k.forEach((v, e) => { v = v > pk * 0.05 ? v : 0; t += v; tt += v * (e - R) ** 2; }); all.push([tt / t, k.map(v => Math.max(0, v) / pk)]);
    }
    if (all.length < 4) return { k: [1], s: 0 }; all.sort((p, q) => p[0] - q[0]); const some = all.slice(Math.floor(all.length * 0.1), Math.max(3, Math.ceil(all.length * 0.45))), sum = new Float64Array(2 * R + 1); for (const [, k] of some) k.forEach((v, e) => (sum[e] += v)); const pk = Math.max(...sum); let k = Array.from(sum, v => Math.max(0, v / pk - 0.025)); for (let e = R; e >= 0; e--) if (k[e] === 0) for (let z = e; z >= 0; z--) k[z] = 0; for (let e = R; e <= 2 * R; e++) if (k[e] === 0) for (let z = e; z <= 2 * R; z++) k[z] = 0; const t = k.reduce((x, y) => x + y, 0); k = k.map(v => v / t); const m = k.reduce((x, v, e) => x + v * e, 0), s = Math.sqrt(k.reduce((x, v, e) => x + v * (e - m) ** 2, 0)); return { k, s };
  };
  const body = rows.filter(y => y >= first), bands = body.slice(1).map((y, i) => [Math.round(body[i] + (y - body[i]) * 0.3), Math.round(body[i] + (y - body[i]) * 0.75)]).filter(b => b[1] - b[0] > 3), L = cols.slice(1, -1).filter(x => x > R + 3 && x < w - R - 3), G = [];
  for (let i = 1; i < cols.length; i++) { const a = cols[i - 1], b = cols[i]; for (const [p, q] of [[0.12, 0.3], [0.4, 0.6], [0.7, 0.88]]) G.push([Math.round(a + (b - a) * p), Math.round(a + (b - a) * q)]); }
  const x = one((u, v) => g[v * w + u], 0, L, bands), y = one((v, u) => g[v * w + u], 1, body.slice(1, -1).filter(v => v > R + 3 && v < h - R - 3), G); return { x: x.k, y: y.k, sx: x.s, sy: y.s };
}
/* The first letters of the names stand so well below each other that they can look like the left line of the table, above all when the picture is cut right at it. A real line is dark in nearly every row of points.
   When the outer line is no real one, the nearest real one further out is taken. When there is none, it was cut off, and the edge of the picture is taken. */
export function trueSides({ px: { w }, g: G }, g) {
  const nc = g.cols.length - 1, top = Math.ceil(g.rows[0]), end = Math.floor(g.rows[g.rows.length - 1]), far = Math.round(g.pitch * 0.7), reach = g.pitch * 0.45;
  const side = (at, dir) => { const back = [...Array(far)].map((_, k) => at - dir * k).filter(x => x >= 0 && x < w), dark = x => { if (x < 0 || x >= w) return 0; let n = 0; for (let y = top; y < end; y++) { let m = 0; for (const e of back) m = Math.max(m, G[y * w + e]); if (m - G[y * w + x] > 28) n++; } return n / Math.max(1, end - top); }; if (Math.max(dark(at), dark(at - 1), dark(at + 1)) >= 0.85) return at; const edge = dir < 0 ? 0 : w - 1; for (let k = 2; k <= reach; k++) if (dark(at + dir * k) >= 0.85) return at + dir * k; return Math.abs(edge - at) < reach ? edge + dir * 2 : at; };
  const a = Math.round(g.cols[0]), b = Math.round(g.cols[nc]), l = a > 2 ? side(a, -1) : a, r = b < w - 3 ? side(b, 1) : b; if (l !== a) g.cols[0] = l; if (r !== b) g.cols[nc] = r;
}
/* How far into the boxes of each column the lines beside it reach: to where fewer than half of the points are as dark as the line. Words often stand close to the line on their left, and their first letter must not be cut off.
   Gives {left, right}, in points, for each column. */
export function lineEnds({ px, g: G }, { rows, cols, pitch }, sf) {
  const nc = cols.length - 1, nr = rows.length - 1, most = Math.max(2, Math.min(10, sf.sx * 1.7 + pitch * 0.12)), edge = (c, way) => {
    const x = Math.round(cols[c]), V = []; if (x < 1 || x >= px.w - 1) return 1.5; for (let r = 0; r < nr; r++) { const a = rows[r], b = rows[r + 1], o = Math.round(way > 0 ? Math.min(px.w - 1, (cols[c] + cols[Math.min(nc, c + 1)]) / 2) : Math.max(0, (cols[c] + cols[Math.max(0, c - 1)]) / 2)); for (let y = Math.round(a + (b - a) * 0.25); y < a + (b - a) * 0.8; y += 2) { const R = []; for (let e = -2; e <= most; e++) R.push(G[y * px.w + clamp(x + e * way, 0, px.w - 1)]); const N = []; for (let z = -6; z <= 6; z += 2) N.push(G[y * px.w + clamp(o + z, 0, px.w - 1)]); V.push([R, Math.max(...N)]); } }
    const dark = V.map(([R, b]) => Math.max(...R.slice(0, 5).map(v => b - v))), pk = dark.slice().sort((p, q) => p - q)[dark.length >> 1]; if (!(pk > 12)) return Math.min(most, 2); for (let e = 1; e <= most; e++) { const n = V.filter(([R, b]) => b - R[e + 2] > pk * 0.3).length; if (n < V.length * 0.5) return e + 0.5; } return most;
  }; return { left: Array.from({ length: nc }, (_, c) => edge(c, 1)), right: Array.from({ length: nc }, (_, c) => edge(c + 1, -1)) };
}
// Undoes that smear step by step (Richardson and Lucy's way).
function unblur(a, w, h, { x: Kx, y: Ky }, turns) {
  const Rx = Kx.length >> 1, Ry = Ky.length >> 1, T = new Float32Array(w * h), smear = (x, o) => { for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { let v = 0; for (let e = -Rx; e <= Rx; e++) if (Kx[e + Rx]) v += Kx[e + Rx] * x[y * w + clamp(i + e, 0, w - 1)]; T[y * w + i] = v; } for (let i = 0; i < w; i++) for (let y = 0; y < h; y++) { let v = 0; for (let e = -Ry; e <= Ry; e++) if (Ky[e + Ry]) v += Ky[e + Ry] * T[clamp(y + e, 0, h - 1) * w + i]; o[y * w + i] = v; } };
  const A = a.map(v => v + 4), x = Float32Array.from(A), b = new Float32Array(w * h), q = new Float32Array(w * h), c = new Float32Array(w * h); for (let n = 0; n < turns; n++) { smear(x, b); for (let i = 0; i < b.length; i++) q[i] = A[i] / Math.max(1, b[i]); smear(q, c); for (let i = 0; i < x.length; i++) x[i] = Math.min(400, x[i] * c[i]); } return x.map(v => Math.max(0, v - 4));
}
function soft(a, w, h, r) { let s = a; for (let n = 0; n < 2; n++) { const o = new Float32Array(w * h), q = new Float32Array(w * h); for (let y = 0; y < h; y++) { let m = 0; for (let x = -r; x <= r; x++) m += s[y * w + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { o[y * w + x] = m / (2 * r + 1); m += s[y * w + clamp(x + r + 1, 0, w - 1)] - s[y * w + clamp(x - r, 0, w - 1)]; } } for (let x = 0; x < w; x++) { let m = 0; for (let y = -r; y <= r; y++) m += o[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { q[y * w + x] = m / (2 * r + 1); m += o[clamp(y + r + 1, 0, h - 1) * w + x] - o[clamp(y - r, 0, h - 1) * w + x]; } } s = q; } return s; }
// A part of the straightened picture as it is, to show to a person.
export function cutOut({ w, h, d }, [x0, y0, x1, y1], most = 900) { const a = clamp(Math.round(x0), 0, w - 1), b = clamp(Math.round(y0), 0, h - 1), W = Math.max(1, Math.min(w, Math.round(x1)) - a), H = Math.max(1, Math.min(h, Math.round(y1)) - b), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), I = g.createImageData(W, H); for (let y = 0; y < H; y++) I.data.set(d.subarray(((b + y) * w + a) * 4, ((b + y) * w + a + W) * 4), y * W * 4); g.putImageData(I, 0, 0); if (W <= most) return c; const o = document.createElement('canvas'); o.width = most; o.height = Math.max(1, Math.round((H * most) / W)); const q = o.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, o.width, o.height); return o; }
