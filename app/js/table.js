// Reads a coloured table in a screenshot, such as the payout bill in Zepto's email, on this phone.
// It finds every cell by its own background, turns each one into black words on white, and only then reads it.
// So red numbers on a dark row are read as well as white ones on pink.
import { drawnPicture, readCanvas } from './sheet.js';
import { straighten, pixels } from './grid.js';

const far = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
const mid = L => { L.sort((a, b) => a - b); return L[L.length >> 1]; };
// The usual colour of a set of points.
const usual = (d, at) => { const r = [], g = [], b = []; for (const i of at) { r.push(d[i]); g.push(d[i + 1]); b.push(d[i + 2]); } return [mid(r), mid(g), mid(b)]; };
// Splits a run of colours into bands of one colour. Thin bands are the lines between cells.
function bands(col, n, tight) { const out = []; let from = 0; for (let i = 1; i <= n; i++) if (i === n || far(col[i], col[i - 1]) > tight || far(col[i], col[from]) > tight * 2) { out.push([from, i, col[(from + i) >> 1]]); from = i; } return out; }

export function findCells(px, w, h) {
  const d = px.data, step = Math.max(1, Math.round(w / 220));
  // The table's left and right edge: tried from the middle of the picture outwards, row by row.
  const colour = []; for (let y = 0; y < h; y++) { const at = []; for (let x = Math.round(w * 0.1); x < w * 0.9; x += step) at.push((y * w + x) * 4); colour.push(usual(d, at)); }
  const least = Math.round(w * 0.022), row = [];
  for (const [a, b] of bands(colour, h, 7)) {
    if (b - a < least || b - a > w * 0.4) continue; const top = a + 1, end = b - 1, at = []; for (let y = top; y < end; y += 2) for (let x = Math.round(w * 0.1); x < w * 0.9; x += step) at.push((y * w + x) * 4); const bg = usual(d, at);
    // Where the row's own colour is seen, and the upright line between its two cells: a thin line of another colour from top to bottom.
    const cols = []; for (let x = 0; x < w; x++) { const c = []; for (let y = top; y < end; y += 2) c.push((y * w + x) * 4); cols.push(usual(d, c)); }
    const B = bands(cols, w, 9), own = B.filter(([p, q, c]) => q - p > 2 && far(c, bg) < 14), wide = B.filter(([p, q, c]) => q - p >= w * 0.05 && far(c, bg) < 40); if (!own.length || !wide.length) continue;
    const walls = []; for (let x = Math.round(w * 0.2); x < w * 0.92; x++) { let hit = 0, all = 0; for (let y = top; y < end; y += 2) { all++; const i = (y * w + x) * 4; if (far([d[i], d[i + 1], d[i + 2]], bg) > 14) hit++; } if (hit / all > 0.9) walls.push(x); }
    // Only a thin line can part two cells. The page beside the table is wide.
    for (let i = 0; i < walls.length;) { let j = i; while (j + 1 < walls.length && walls[j + 1] - walls[j] <= 2) j++; if (walls[j] - walls[i] > w * 0.012) walls.splice(i, j - i + 1); else i = j + 1; }
    row.push({ y: top, h: end - top, bg, left: own[0][0], right: own[own.length - 1][1], walls });
  }
  // The table is where most rows agree on the left edge, the line in the middle and the right edge.
  const most = L => { let best = [0, 0]; for (const x of L) { const n = L.filter(y => Math.abs(x - y) <= 3).length; if (n > best[1]) best = [x, n]; } return best; };
  const [line, nl] = most(row.flatMap(r => r.walls.filter(x => x > r.left + w * 0.15 && x < r.right - w * 0.06))); if (nl < 4) return [];
  const T = row.filter(r => r.walls.some(x => Math.abs(x - line) <= 3)), edge = (k, out) => { const L = T.map(r => r[k]), E = L.filter(x => !out(x)), m = most(E); return m[1] >= 3 ? m[0] : most(L)[0]; }, sides = (from, to) => {
    // In a photo the light changes across a row, so its colour does not tell where it ends. But only the side of the table is a step in colour over the whole height of a row: a letter never is.
    const V = []; for (const r of row) { if (r.h > w * 0.12) continue; let run = null; for (let x = Math.max(3, from); x < Math.min(w - 3, to); x++) { let n = 0, all = 0; for (let y = r.y + 2; y < r.y + r.h - 2; y += 2) { const i = (y * w + x - 3) * 4, j = (y * w + x + 3) * 4; all++; if (far([d[i], d[i + 1], d[i + 2]], [d[j], d[j + 1], d[j + 2]]) > 10) n++; } if (n >= all * 0.9) { if (run && x - run[1] <= 2) run[1] = x; else { run = [x, x]; V.push(run); } } } } const m = most(V.map(([p, q]) => Math.round((p + q) / 2))); return m[1] >= 3 ? m[0] : null;
  }, left = sides(0, Math.round(line - w * 0.1)) ?? edge('left', x => x < 4), right = sides(Math.round(line + w * 0.06), w) ?? edge('right', x => x > w - 4);   // a dark row can look like the dark page around it
  // Two rows of nearly the page's colour can look like one. They are parted where a faint line is seen.
  let size = mid(row.map(r => r.h)); for (let i = row.length; i--;) {
    // Many rows of one dark colour in a soft photo have no line that can be seen between them. They are parted in the gaps between their words.
    const r = row[i], guess = Math.round(r.h / size); let n = guess; if (n < 2 || n > 16) continue; const E = [], x0 = left + 4, x1 = line - 4; for (let y = r.y; y < r.y + r.h; y++) { let s = 0, c = 0; for (let x = x0; x < x1; x += 2) { const j = (y * w + x) * 4; s += far([d[j], d[j + 1], d[j + 2]], r.bg); c++; } E.push(s / Math.max(1, c)); }
    // The place and the pitch of the lines of words: where the words are darkest and the gaps between them lightest.
    let best = null; for (let m = Math.max(2, Math.floor(r.h / size / 1.3)); m <= Math.min(16, Math.ceil(guess * 1.5)); m++) for (let p = r.h / m * 0.96; p <= r.h / m * 1.04; p += 0.25) for (let o = -size * 0.3; o <= size * 0.3; o++) { let on = 0, off = 0; for (let k = 0; k < m; k++) for (let e = -2; e <= 2; e++) { on += E[Math.round(o + p * (k + 0.5) + e * size * 0.07)] || 0; if (k) off += E[Math.round(o + p * k + e * size * 0.04)] || 0; } const v = on / (m * 5) - off / ((m - 1) * 5); if (!best || v > best.v) best = { v, p, o, m }; }
    if (best.v > 5) n = best.m;
    const hi = [...E].sort((p, q) => p - q)[Math.floor(E.length * 0.9)]; if (n > 2 && best.v > 5 && best.v > hi * 0.4) { const cut = Array.from({ length: n - 1 }, (_, k) => Math.round(r.y + best.o + best.p * (k + 1))); row.splice(i, 1, ...[...cut, r.y + r.h].map((y, k) => { const a = k ? cut[k - 1] + 1 : r.y; return { ...r, y: a, h: y - 1 - a }; })); continue; } if (n > 4) continue; const cut = []; for (let k = 1; k < n; k++) { let b = 0, s = 0; const y0 = r.y + (r.h * k) / n; for (let y = Math.round(y0 - 5); y <= y0 + 5; y++) { const f = Math.min(far(colour[y], colour[Math.max(0, y - 4)]), far(colour[y], colour[Math.min(h - 1, y + 4)])); if (f > s) { s = f; b = y; } } if (s >= 3) cut.push(b); } if (cut.length === n - 1) row.splice(i, 1, ...[...cut, r.y + r.h].map((y, k) => { const a = k ? cut[k - 1] + 2 : r.y; return { ...r, y: a, h: y - 1 - a }; })); }
  // A photo that is not quite flat moves the line a little from row to row.
  size = mid(row.map(r => r.h)); const near = Math.max(3, w * 0.006), out = row.filter(r => r.walls.some(x => Math.abs(x - line) <= near) || (Math.abs(r.left - left) < 5 && Math.abs(r.right - right) < 5)).sort((p, q) => p.y - q.y);
  // Between two rows of the table there is always a row: one that was seen only in part gets its whole height, and one that was missed is put in.
  for (let i = 1; i < out.length; i++) { const p = out[i - 1], r = out[i], y0 = p.y + p.h, free = r.y - y0; if (free < size * 0.25) continue; const low = p.h < size * 0.8 && i > 1, up = r.h < size * 0.8 && i < out.length - 1;
    if (up && free + r.h < size * 1.4) { r.h += free - 3; r.y = y0 + 3; } else if (low && free + p.h < size * 1.4) p.h += free - 3; else { const n = Math.round(free / size); if (n < 1 || n > 8 || Math.abs(free / n - size) > size * 0.35) continue; out.splice(i, 0, ...Array.from({ length: n }, (_, k) => ({ ...r, y: Math.round(y0 + (free * k) / n) + 2, h: Math.round(free / n) - 4 }))); i += n; } }
  return out.map(r => ({ ...r, cells: [[left + Math.max(2, Math.round(w * 0.004)), line - Math.max(2, Math.round(w * 0.004))], [line + Math.max(4, Math.round(w * 0.005)), right - Math.max(3, Math.round(w * 0.007))]] }));
}
// One column of cells drawn again as black on white, with room between the rows.
function column(px, w, rows, k, scale) {
  const d = px.data, pad = 14, wide = Math.max(...rows.map(r => r.cells[k][1] - r.cells[k][0])), tall = rows.reduce((s, r) => s + r.h + pad, pad), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = wide + 40; c.height = tall; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  let y0 = pad; const at = []; for (const r of rows) {
    const [p, q] = r.cells[k], W = Math.max(1, q - p), I = g.createImageData(W, r.h), pts = []; for (let y = 0; y < r.h; y += 2) for (let x = p; x < q; x += 3) pts.push(((r.y + y) * w + x) * 4); const bg = usual(d, pts); let most = 40; const v = new Uint8Array(W * r.h);
    for (let y = 0, i = 0; y < r.h; y++) for (let x = p; x < q; x++, i++) { const j = ((r.y + y) * w + x) * 4, f = far([d[j], d[j + 1], d[j + 2]], bg); v[i] = f; if (f > most) most = f; }
    for (let i = 0; i < v.length; i++) { const t = 255 - Math.min(255, (v[i] / (most * 0.92)) * 255); I.data[i * 4] = I.data[i * 4 + 1] = I.data[i * 4 + 2] = t; I.data[i * 4 + 3] = 255; }
    g.putImageData(I, 20, y0); at.push([y0, y0 + r.h]); y0 += r.h + pad;
  }
  const o = document.createElement('canvas'); o.width = Math.round(c.width * scale); o.height = Math.round(c.height * scale); const G = o.getContext('2d'); G.imageSmoothingQuality = 'high'; G.drawImage(c, 0, 0, o.width, o.height); return { canvas: o, at: at.map(([a, b]) => [a * scale, b * scale]) };
}
const lay = (lines, at) => at.map(([a, b]) => lines.filter(l => l.length && (l[0].y0 + l[0].y1) / 2 >= a - 2 && (l[0].y0 + l[0].y1) / 2 <= b + 2).map(l => l.map(x => x.t).join(' ')).join(' ').replace(/\s+/g, ' ').trim());
/* Gives [[label, value, sure]] from the top down, or null when the picture has no such table.
   Every value is read twice in different sizes. If the two differ, `sure` is false. */
export async function readTable(file, onStep = () => {}, straight = false) {
  let img = await drawnPicture(file); if (straight) { const S = straighten(pixels(img, 1600)); if (!S) return null; const q = document.createElement('canvas'); q.width = S.px.w; q.height = S.px.h; q.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(S.px.d), S.px.w, S.px.h), 0, 0); img = q; }
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.min(1, 1600 / iw), w = Math.round(iw * k), h = Math.round(ih * k), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h; g.drawImage(img, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h), rows = findCells(px, w, h); if (rows.length < 5) return null;
  const size = mid(rows.map(r => r.h)); for (const i of [0, rows.length - 1]) if (rows[i].h < size * 0.8) rows[i].part = true; for (let i = rows.length; i--;) if (rows[i].part) { if (i && rows[i].h > size * 0.5 && rows[i].y + size < h) rows[i].h = Math.round(size); else rows.splice(i, 1); }   // a row cut off by the edge of the screen
  const s = Math.min(2.4, Math.max(0.8, 58 / size)), A = column(px, w, rows, 0, s), B = column(px, w, rows, 1, s), B2 = column(px, w, rows, 1, s * 1.35);
  const a = lay(await readCanvas(A.canvas, p => onStep(p / 4), {}), A.at), b = lay(await readCanvas(B.canvas, p => onStep(0.25 + p / 4), {}), B.at), n1 = lay(await readCanvas(B.canvas, p => onStep(0.5 + p / 4), { digits: true }), B.at), n2 = lay(await readCanvas(B2.canvas, p => onStep(0.75 + p / 4), { digits: true }), B2.at);
  // The last row is kept only when it is surely the end of the bill, the net payout. Another row that was seen in part is cut off, and the next picture has it.
  return rows.map((r, i) => ({ label: a[i], text: b[i], n: [n1[i], n2[i]], y: r.y / h, h: r.h / h, part: r.part })).filter(r => !r.part || (/net\s*pay/i.test(r.label) && [r.text, ...r.n].filter(t => /\d,?\d{3}$/.test(t.trim())).length > 1)).map(({ part, ...r }) => r);
}
