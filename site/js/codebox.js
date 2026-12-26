// Finds where a square code (QR) is in a photo, also when a flash shines on a part of it: a large, nearly square place that is full of tiny dark and light squares, as many side by side as one under the other.
// Rows of words have empty paper between them, and cloth or wood has no such even pattern.
// An empty picture to draw on, on the screen's side or beside it.
export const blank = (w, h) => { if (!globalThis.document) return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/* g: brightness of every point, w and h: its size. Gives {x0, y0, x1, y1, on, bw, bh, B} in the same points, or null. on: which squares of B points belong to it. */
export function codeBox({ g, w, h }) {
  const B = 20, bw = Math.floor(w / B), bh = Math.floor(h / B); if (bw < 6 || bh < 6) return null; const kind = new Uint8Array(bw * bh);   // 1: code, 2: too bright to see
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    let s = 0, q = 0, lit = 0; for (let y = by * B; y < by * B + B; y++) for (let x = bx * B; x < bx * B + B; x++) { const v = g[y * w + x]; s += v; q += v * v; if (v > 243) lit++; } const m = s / (B * B), sd = Math.sqrt(Math.max(0, q / (B * B) - m * m)); if (lit > B * B * 0.3) { kind[by * bw + bx] = 2; continue; } if (sd < 7 || sd < m * 0.075) continue;
    let u = 0, v = 0, l = 0, d = 0; const t = sd * 0.35; for (let y = 0; y < B; y++) { let a = 0, b = 0; for (let x = 0; x < B; x++) { const p = g[(by * B + y) * w + bx * B + x] - m, r = g[(by * B + x) * w + bx * B + y] - m; if (Math.abs(p) > t) { const c = p > 0 ? 1 : -1; if (a && c !== a) u++; a = c; c > 0 ? l++ : d++; } if (Math.abs(r) > t) { const c = r > 0 ? 1 : -1; if (b && c !== b) v++; b = c; } } }
    u /= B * B; v /= B * B; if (Math.min(u, v) > 0.085 && Math.max(u, v) < Math.min(u, v) * 1.9 && Math.min(l, d) > (l + d) * 0.24) kind[by * bw + bx] = 1;
  }
  // Squares with enough neighbours of their kind. A bright spot counts when it touches the code.
  const near = (i, f) => { const x = i % bw, y = (i - x) / bw; let n = 0; for (let e = -1; e < 2; e++) for (let k = -1; k < 2; k++) if (e || k) { const X = x + k, Y = y + e; if (X >= 0 && Y >= 0 && X < bw && Y < bh && f(kind[Y * bw + X])) n++; } return n; }, on = new Uint8Array(bw * bh); for (let i = 0; i < on.length; i++) on[i] = kind[i] === 1 ? (near(i, k => k > 0) >= 3 ? 1 : 0) : kind[i] === 2 ? 1 : near(i, k => k === 1) >= 5 ? 1 : 0;
  const seen = new Uint8Array(on.length); let best = null; for (let s = 0; s < on.length; s++) if (on[s] && !seen[s]) { const Q = [s], L = []; seen[s] = 1; let c = 0; const b = [bw, bh, 0, 0]; while (Q.length) { const i = Q.pop(), x = i % bw, y = (i - x) / bw; L.push(i); if (kind[i] === 1) c++; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); for (const [e, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + e, Y = y + k; if (X >= 0 && Y >= 0 && X < bw && Y < bh && on[Y * bw + X] && !seen[Y * bw + X]) { seen[Y * bw + X] = 1; Q.push(Y * bw + X); } } }
    // Thin tails, such as a line of words that touches the code, are cut off: only columns and rows that are mostly full count.
    if (c < 24) continue; const cx = new Uint16Array(bw), cy = new Uint16Array(bh); for (const i of L) { cx[i % bw]++; cy[(i / bw) | 0]++; } const top = a => Float64Array.from(a).sort()[Math.floor(a.length - 1)], cut = (a, lo, hi) => { const t = top(a) * 0.45; while (lo < hi && a[lo] < t) lo++; while (hi > lo && a[hi] < t) hi--; return [lo, hi]; }, [x0, x1] = cut(cx, b[0], b[2]), [y0, y1] = cut(cy, b[1], b[3]), W = x1 - x0 + 1, H = y1 - y0 + 1; const n = L.filter(i => i % bw >= x0 && i % bw <= x1 && i / bw >= y0 && Math.floor(i / bw) <= y1).length;
    if (Math.min(W, H) < 5 || Math.min(W, H) < Math.max(W, H) * 0.68 || n < W * H * 0.55) continue; if (!best || c > best.c) best = { c, x0: x0 * B, y0: y0 * B, x1: (x1 + 1) * B, y1: (y1 + 1) * B, L }; }
  if (!best) return null; const mine = new Uint8Array(bw * bh); for (const i of best.L) mine[i] = 1; return { x0: best.x0, y0: best.y0, x1: best.x1, y1: best.y1, on: mine, bw, bh, B };
}
/* The same for a picture. Tried in two sizes, because the tiny squares may be large or small. Gives {x0, y0, x1, y1} as parts of the picture from 0 to 1, how full it is, and the squares that belong to it. */
export function codeIn(img) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height; let best = null;
  for (const most of [1600, 1000, 640]) { const z = Math.min(1, most / Math.max(iw, ih)), w = Math.round(iw * z), h = Math.round(ih * z), c = blank(w, h), q = c.getContext('2d', { willReadFrequently: true }); q.imageSmoothingQuality = 'high'; q.drawImage(img, 0, 0, w, h); const d = q.getImageData(0, 0, w, h).data, g = new Float32Array(w * h); for (let k = 0; k < g.length; k++) g[k] = d[k * 4] * 0.3 + d[k * 4 + 1] * 0.59 + d[k * 4 + 2] * 0.11;
    const b = codeBox({ g, w, h }); if (!b) continue; const W = b.x1 - b.x0, H = b.y1 - b.y0, area = (W * H) / (w * h), r = { x0: b.x0 / w, y0: b.y0 / h, x1: b.x1 / w, y1: b.y1 / h, area, even: Math.min(W, H) / Math.max(W, H), full: b.on.reduce((s, v) => s + v, 0) * b.B * b.B / (W * H) }; if (!best || r.area > best.area * 1.25) best = r; }
  return best;
}
