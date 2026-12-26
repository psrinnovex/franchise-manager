// Reads Zepto's screen "Metrics", tab "Outbound", from a screenshot or from a photo of the laptop: one line for each number of the store report, one column for each of the last 7 days.
// A photo is taken from the side, so the table is found by its words first: the dates of the heading, then the numbers below them. From those the angle of the camera is worked out and the table is laid flat.
// Every box is then read several times. What was read must fit what the screen says about itself: the dates are days in a row, a percent is a whole number of orders, and the totals are the sum of their parts.
// What does not agree is marked for a person to look at. Nothing is guessed, and nothing leaves the phone.
import { pixels } from './grid.js';
import { near } from './readshift.js';
import { together } from './reader.js';

/* ---------- the lines of the screen ----------
   [key of the store report, the words on the screen, what it is: n a count, d with decimals, pct percent] in the order of the screen. */
export const LINES = [
  ['orders', 'Orders (Daily Average)', 'n'], ['upo', 'U2O', 'd'], ['pat80', 'PAT (80th Percentile)', 'n'], ['packt', 'Packing Time', 'n'], ['hand', 'Handshake Time', 'n'], ['sipp', 'Outbound IPP', 'n'], ['rto', 'RTO', 'n'],
  ['manual', 'Manual Packed Orders', 'pct'], ['tdef', 'Total Defects', 'pct'], ['dhdef', 'DH Defects', 'pct'], ['missing', 'Missing', 'pct'], ['expiry', 'Expiry', 'pct'], ['crush', 'Crush Damage', 'pct'], ['melted', 'Melted', 'pct'],
  ['cfcc', 'Complete Manual FCC', 'pct'], ['afcc', 'Auto FCC', 'pct'], ['mfcc', 'Manual FCC', 'pct'], ['catdef', 'CAT Defects', 'pct'], ['stale', 'Stale Rotten', 'pct'], ['othdef', 'Others', 'pct'],
  ['rets', 'Return Orders', 'n'], ['repl', 'Replacement Orders', 'n'], ['rbsug', 'RB Bag Suggested', 'pct'], ['rbscan', 'RB Bag Scanned', 'pct'],
];
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], DAY = 864e5, mid = L => { const S = [...L].sort((a, b) => a - b); return S.length ? S[S.length >> 1] : 0; };
const word = t => String(t ?? '').toLowerCase().replace(/\(?%\)?/g, '').replace(/[^\p{L}\p{N}]/gu, '');

/* "25 Dec" as {d: 25, m: 11}, or null. The text engine takes a D for a 0 or an O now and then. */
export function dateOf(t) {
  const x = String(t ?? '').toLowerCase().replace(/[^a-z0-9]/g, ''), m = x.match(/^([0-3oilzs]?[0-9oilzsb])([a-z0-9]{3,4})$/); if (!m) return null; const d = Number(m[1].replace(/o/g, '0').replace(/[il]/g, '1').replace(/z/g, '2').replace(/s/g, '5').replace(/b/g, '8')); if (!(d >= 1 && d <= 31)) return null;
  const w = m[2].replace(/0/g, 'o').replace(/1/g, 'l').replace(/5/g, 's').slice(0, 3), T = w === 'oec' || w === 'bec' || w === 'dcc' || w === 'ded' ? 'dec' : w, i = MON.indexOf(T); return i < 0 ? null : { d, m: i };
}
// The day as a number, in the year that puts it nearest before `now`. Zepto shows no year.
export function dayNo({ d, m }, now) { const y = now.getFullYear(), t = Date.UTC(y, now.getMonth(), now.getDate()) / DAY; for (const k of [y, y - 1]) { const n = Date.UTC(k, m, d) / DAY; if (new Date(n * DAY).getUTCDate() === d && n <= t) return n; } return null; }
export const isoOf = n => new Date(n * DAY).toISOString().slice(0, 10);
/* Which day each column is. seen: for each column the dates that were read there. The columns are days in a row, the newest first.
   Gives {first: day number of column 0, step: 1}, {step: 7 or more} for the weeks and months, or null. */
export function daysOf(seen, now) {
  const V = new Map(), G = new Map(); let cols = 0; const L = seen.map(S => [...new Set(S.map(x => x && dayNo(x, now)).filter(x => x !== null && x !== undefined))]);
  L.forEach((S, i) => { if (S.length) cols++; for (const n of S) V.set(n + i, (V.get(n + i) || 0) + 1); L.slice(i + 1).forEach((Q, j) => { for (const a of S) for (const b of Q) { const g = (a - b) / (j + 1); if (g > 1) G.set(g, (G.get(g) || 0) + 1); } }); });
  const [a, b] = [...V].sort((p, q) => q[1] - p[1]), w = [...G].sort((p, q) => q[1] - p[1])[0]; if (w && w[0] >= 6 && w[1] >= 3 && (!a || a[1] < 3)) return { step: w[0] }; if (!a || a[1] < 2 || a[1] < cols * 0.5 || (b && b[1] >= a[1])) return null; return { first: a[0], step: 1, votes: a[1] };
}

/* Which line of the screen this text is. own: the owner's own numbers [{id, name, kind}], which are named as in Zepto. Gives [[key, how sure 0 to 1], ...], the best first. */
export function lineOf(t, own = []) {
  const x = word(t); if (x.length < 2) return []; const all = [...LINES.map(l => [l[0], word(l[1]), l[0] === 'orders' ? 'orders' : '']), ...own.map(o => [o.id, word(o.name), ''])];
  // The end of a name, such as "Defects" or "FCC", fits several lines. Then it says nothing for sure.
  const cut = x.length > 2 && all.filter(([, w]) => w.length > x.length && near(x, w.slice(-x.length)) >= 0.7).length > 1 && !all.some(([, w, short]) => near(x, w) >= 0.9 || (short && x === short));
  return all.map(([k, w, short]) => { const s = Math.min(cut ? 0.5 : 1, Math.max(near(x, w), short ? near(x, short) : 0)); return [k, w.length < 5 && x !== w && x.replace(/0/g, 'o') !== w.replace(/0/g, 'o') ? Math.min(s, 0.5) : s]; }).sort((a, b) => b[1] - a[1]).slice(0, 3);
}
/* The name of every row. texts: for each row what was read of its name, more than once. The lines come in the order of the screen, so a name that is not clear can be known by its place, but only when a good part of it was read too.
   Gives [{key} or {name} for a line the app does not have, or null]. */
export function nameRows(texts, own = []) {
  const pos = new Map(LINES.map((l, i) => [l[0], i])), R = texts.map(S => { const T = new Map(); for (const t of S) for (const [k, s] of lineOf(t, own)) T.set(k, Math.max(T.get(k) || 0, s)); return [...T].sort((a, b) => b[1] - a[1]); });
  const out = R.map(T => (T[0] && T[0][1] >= 0.8 && (!T[1] || T[0][1] - T[1][1] >= 0.06) ? { key: T[0][0], s: T[0][1] } : null));
  // The same line twice, or out of its order: the one that was read better stays.
  const at = o => pos.get(o.key); for (let go = true; go;) { go = false; for (let i = 0; i < out.length && !go; i++) for (let j = i + 1; j < out.length && !go; j++) { const a = out[i], b = out[j]; if (a && b && (a.key === b.key || (at(a) !== undefined && at(b) !== undefined && at(a) > at(b)))) { const bad = k => out.filter((o, n) => o && n !== k && at(o) !== undefined && at(out[k]) !== undefined && (n < k ? at(o) >= at(out[k]) : at(o) <= at(out[k]))).length, x = bad(i), y = bad(j); out[x > y || (x === y && a.s < b.s) ? i : j] = null; go = true; } } }
  // The screen shows all of its lines, also empty ones. So from one row to a later one there cannot be more lines than rows, unless both names are read without a doubt.
  for (let go = true; go;) { go = false; const L = out.map((o, i) => [o, i]).filter(([o]) => o && at(o) !== undefined), sure = o => o.s >= 0.95 && !(o.key === 'mfcc' || o.key === 'orders'); for (let n = 1; n < L.length && !go; n++) { const [a, i] = L[n - 1], [b, j] = L[n]; if (at(b) - at(a) <= j - i || (sure(a) && sure(b))) continue; const other = k => L.filter(([o, q]) => q !== i && q !== j && (q < k ? at(out[k]) - at(o) > k - q : at(o) - at(out[k]) > q - k)).length, x = other(i), y = other(j); out[x > y || (x === y && (sure(b) || (!sure(a) && a.s < b.s))) ? i : j] = null; go = true; } }
  R.forEach((T, i) => { if (out[i]) return; const lo = Math.max(-1, ...out.slice(0, i).filter(Boolean).map(o => at(o) ?? -1)), hi = Math.min(99, ...out.slice(i + 1).filter(Boolean).map(o => at(o) ?? 99)), F = T.filter(([k, s]) => s >= 0.55 && pos.get(k) > lo && pos.get(k) < hi); if (F[0] && (!F[1] || F[0][1] - F[1][1] >= 0.1)) out[i] = { key: F[0][0], s: F[0][1] }; });
  // As many rows between two known lines as the screen has lines there: they are those lines, when what was read is not against it.
  for (let i = 0; i < out.length; i++) { if (!out[i] || at(out[i]) === undefined) continue; let j = i + 1; while (j < out.length && !out[j]) j++; const n = j - i - 1; if (!n || n > 3 || !out[j] || at(out[j]) !== at(out[i]) + n + 1) continue; const K = LINES.slice(at(out[i]) + 1, at(out[j])).map(l => l[0]); if (K.every((k, x) => { const T = R[i + 1 + x], s = T.find(q => q[0] === k)?.[1] || 0; return (s >= 0.3 || n === 1) && !(T[0] && T[0][0] !== k && T[0][1] >= (s >= 0.3 ? 0.75 : 0.5)); })) K.forEach((k, x) => { out[i + 1 + x] = { key: k, s: 0.6 }; }); }
  // "Others" stands below CAT Defects. A line with the same name higher up is another one.
  const cat = Math.max(...out.map((o, i) => (o && ['catdef', 'stale'].includes(o.key) ? i : -1))); out.forEach((o, i) => { if (o && o.key === 'othdef' && (cat < 0 ? out.slice(i + 1).some(q => q && at(q) < pos.get('rets')) || !out.slice(i + 1).some(q => q && q.key === 'rets') : i < cat)) out[i] = null; });
  return out.map((o, i) => o || (() => { const t = texts[i].map(s => String(s).replace(/^[\s\-–—~_.#=]+/, '').replace(/\s+/g, ' ').trim()).filter(s => /\p{L}{3}/u.test(s)).sort((a, b) => b.length - a.length)[0]; return t ? { name: t } : null; })());
}

/* ---------- where the table is ---------- */
// The view of a flat table in the photo: x = (a·u + b·v + c) / (g·u + h·v + 1), the same for y. P: [[u, v, x, y], ...].
export function fitView(P) {
  if (P.length < 4) return null; const K = 1000, A = Array.from({ length: 8 }, () => new Float64Array(9)), add = r => { for (let i = 0; i < 8; i++) for (let j = 0; j < 9; j++) A[i][j] += r[i] * r[j]; };
  for (const [u, v, X, Y] of P) { const x = X / K, y = Y / K; add([u, v, 1, 0, 0, 0, -u * x, -v * x, x]); add([0, 0, 0, u, v, 1, -u * y, -v * y, y]); }
  for (let i = 0; i < 8; i++) { let p = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; if (Math.abs(A[p][i]) < 1e-12) return null; [A[i], A[p]] = [A[p], A[i]]; for (let r = 0; r < 8; r++) { if (r === i) continue; const f = A[r][i] / A[i][i]; for (let c = i; c < 9; c++) A[r][c] -= f * A[i][c]; } }
  const h = A.map((r, i) => r[8] / r[i]); return [h[0] * K, h[1] * K, h[2] * K, h[3] * K, h[4] * K, h[5] * K, h[6], h[7], 1];
}
export const see = (H, u, v) => { const w = H[6] * u + H[7] * v + H[8]; return [(H[0] * u + H[1] * v + H[2]) / w, (H[3] * u + H[4] * v + H[5]) / w]; };
export function turnRound([a, b, c, d, e, f, g, h, i]) { const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C; return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(x => x / D); }

/* From the words of the whole picture to the table. W: [{t, x, y, x1, h}] with x the left edge, y the middle and x1 the right edge, h the height.
   Gives {H, head: where the heading is, rows: how many rows below it are known, left: where the names start, bucket}. u counts the days from the newest on, v the rows. Or null. */
export function findTable(W) {
  const D = W.map(w => ({ ...w, date: dateOf(w.t) })).filter(w => w.date); if (D.length < 2) return null;
  // The heading: dates in one line, one day older with each step.
  const N = D.map(w => ({ ...w, n: Date.UTC(w.date.m > 5 ? 2023 : 2024, w.date.m, w.date.d) / DAY })), step = (a, b) => [(b.x - a.x) / (a.n - b.n), (b.y - a.y) / (a.n - b.n)]; let best = [];
  for (const a of N) for (const b of N) { if (a.n <= b.n || b.x <= a.x || a.n - b.n > 62) continue; const [sx, sy] = step(a, b); if (sx < a.h * 1.5 || Math.abs(sy) > sx * 0.5) continue; const L = N.filter(c => { const k = a.n - c.n; return Math.abs(c.x - a.x - k * sx) < sx * 0.35 && Math.abs(c.y - a.y - k * sy) < a.h * 1.6; }); if (L.length > best.length || (L.length === best.length && L.length && Math.abs(a.n - b.n) > Math.abs(best.a.n - best.b.n))) { best = L; best.a = a; best.b = b; } }
  if (best.length < 2) return null; const top = Math.max(...best.map(b => b.n)), [sx, sy] = step(best.a, best.b), at0 = [best.a.x - (top - best.a.n) * sx, best.a.y - (top - best.a.n) * sy], tall = mid(best.map(b => b.h));
  // Numbers below it, by column. Rows are followed from one column to the next, because lines that are level on the screen fan out in the photo.
  const isNo = t => /^\d{1,6}([.,]\d{1,2})?$/.test(t) || /^[.,]\d+$/.test(t), len = Math.hypot(sx, sy), ex = [sx / len, sy / len], M0 = W.filter(w => isNo(String(w.t).trim()) && w.h > tall * 0.5 && w.h < tall * 1.8), M = M0.map(w => { const dx = w.x - at0[0], dy = w.y - at0[1], u = (dx * ex[0] + dy * ex[1]) / len, down = dy * ex[0] - dx * ex[1]; return { ...w, u, c: Math.round(u), down }; }).filter(w => w.down > tall * 1.2 && w.c >= 0 && w.c < 9 && Math.abs(w.u - w.c) < 0.36);
  if (M.length < 6) return null; const gaps = []; for (let c = 0; c < 9; c++) { const L = M.filter(w => w.c === c).sort((a, b) => a.down - b.down); for (let i = 1; i < L.length; i++) if (L[i].down - L[i - 1].down > tall * 1.1) gaps.push(L[i].down - L[i - 1].down); } if (gaps.length < 2) return null;
  const small = mid(gaps.filter(g => g < Math.min(...gaps) * 1.6)), pitch = small, link = M.map((_, i) => i), root = i => (link[i] === i ? i : (link[i] = root(link[i])));
  for (const far of [1, 2, 3]) M.forEach((a, i) => { const q = M.map((b, j) => [Math.abs(b.down - a.down), j]).filter(([d, j]) => M[j].c === a.c + far && d < pitch * 0.4).sort((x, y) => x[0] - y[0])[0]; if (!q) return; const A = root(i), B = root(q[1]); if (A === B) return; const cols = r => M.filter((_, k) => root(k) === r).map(w => w.c), ca = cols(A); if (!cols(B).some(c => ca.includes(c))) link[A] = B; });
  const G = new Map(); M.forEach((w, i) => { const r = root(i); G.has(r) ? G.get(r).push(w) : G.set(r, [w]); }); const rows = [...G.values()].filter(L => L.length > 1); if (rows.length < 2) return null;
  // Each row as a line, compared at the middle of the table, gives how many rows are between two of them.
  const slope = L => { const mx = L.reduce((s, w) => s + w.u, 0) / L.length, my = L.reduce((s, w) => s + w.down, 0) / L.length, q = L.reduce((s, w) => s + (w.u - mx) ** 2, 0); return [q ? L.reduce((s, w) => s + (w.u - mx) * (w.down - my), 0) / q : 0, mx, my]; }, uc = mid(M.map(w => w.u)), Q = rows.map(L => { const [m, mx, my] = slope(L); return { L, m, y: my + m * (uc - mx) }; }).sort((a, b) => a.y - b.y); let j = 0; Q.forEach((q, i) => { if (i) j += Math.max(0, Math.round((q.y - Q[i - 1].y) / pitch)); q.j = j; });
  let P = Q.flatMap(q => q.L.map(w => [w.c, q.j, w.x, w.y])), H = null; for (let n = 0; n < 6; n++) { H = fitView(P); if (!H) return null; const I = turnRound(H), all = M.map(w => { const [u, v] = see(I, w.x, w.y); return [Math.round(u), Math.round(v), w.x, w.y, Math.abs(u - Math.round(u)), Math.abs(v - Math.round(v))]; }), good = all.filter(p => p[0] >= 0 && p[4] < 0.22 && p[5] < 0.25).map(p => p.slice(0, 4)); const have = new Set(good.map(p => p[1])), start = Math.min(...have); let end = start; for (let v = start; v <= end + 4; v++) if (good.filter(p => p[1] === v).length > 1) end = v; for (let k = good.length - 1; k >= 0; k--) if (good[k][1] > end) good.splice(k, 1); if (good.length < 6 || new Set(good.map(p => p[0])).size < 2 || new Set(good.map(p => p[1])).size < 2) return n ? { H } : null; P = good; }
  // The newest day can stand left of the first date that was read: its numbers are there.
  { const I = turnRound(H), more = M0.filter(w => { const [u, v] = see(I, w.x, w.y); return Math.abs(u + 1) < 0.14 && Math.abs(v - Math.round(v)) < 0.2 && P.some(p => p[1] === Math.round(v)); }); if (new Set(more.map(w => Math.round(see(I, w.x, w.y)[1]))).size > 2) { P = P.map(([c, r, x, y]) => [c + 1, r, x, y]); H = fitView(P) || H; } }
  const I = turnRound(H), to = (x, y) => see(I, x, y), head = mid(best.map(b => to(b.x, b.y)[1])), B = W.filter(w => /^(bucket|overall|bags|speed|[o0]b|cx)$/i.test(String(w.t).trim())).map(w => [w, to(w.x, w.y)]).filter(([w, [u]]) => u > -3 && u < -0.3 && !/^(speed|cx)$/i.test(w.t)), bucket = B.length > 1 ? mid(B.map(x => x[1][0])) : null;
  // Where the names start: below the word Metric. Without it, where Zepto puts them, or from words that only the table has, because the menu on the left has Orders and Returns too.
  const M1 = W.filter(w => /^metric$/i.test(w.t)).map(w => to(w.x, w.y)).filter(([u, v]) => Math.abs(v - head) < 0.45 && u < -1.6 && u > -9), nm = W.filter(w => /^(defects|melted|expiry|crush|stale|rotten|fcc|percentile\)?|handshake|missing|packed|replacement|suggested|scanned)$/i.test(String(w.t).replace(/[^a-z]/gi, ''))).map(w => to(w.x, w.y)).filter(([u, v]) => v > head && u < (bucket ?? -1) - 0.4 && u > -9), left = M1.length ? mid(M1.map(p => p[0])) : nm.some(p => p[0] > -4.4 && p[0] < -2.4) || !nm.length ? -4.12 : Math.min(...nm.map(p => p[0])) - 0.75;
  const off = P.map(([c, r, x, y]) => { const [u, v] = to(x, y); return Math.hypot(u - c, v - r); }); return { H, head, first: Math.min(...P.map(p => p[1])), last: Math.max(...P.map(p => p[1])), left, bucket, cols: Math.max(...P.map(p => p[0]), Math.round(Math.max(...best.map(b => to(b.x, b.y)[0])))) + 1, off: mid(off), n: P.length, dates: best.length };
}

/* ---------- looking at the picture ---------- */
const sizeOf = img => [img.naturalWidth || img.width, img.naturalHeight || img.height];
// All words of the picture, looked at after turning it by `deg`. Places are those of the picture itself.
async function lookAt(img, words, deg, wide, step) {
  const [w, h] = sizeOf(img), k = wide / Math.max(w, h), a = (deg * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a), W = Math.round((Math.abs(w * cos) + Math.abs(h * sin)) * k), Hh = Math.round((Math.abs(w * sin) + Math.abs(h * cos)) * k), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = Hh; g.imageSmoothingQuality = 'high'; g.translate(W / 2, Hh / 2); g.rotate(a); g.scale(k, k); g.drawImage(img, -w / 2, -h / 2);
  // The pattern of the screen is taken off first: only what is darker than the page around it stays.
  const P = g.getImageData(0, 0, W, Hh), I = smooth(inkOf({ w: W, h: Hh, d: P.data }, Math.round(wide / 80)), 1.2); for (let i = 0, j = 0; j < I.o.length; i += 4, j++) { P.data[i] = P.data[i + 1] = P.data[i + 2] = 255 - Math.max(0, Math.min(255, (I.o[j] - 6) * 4)); P.data[i + 3] = 255; } g.putImageData(P, 0, 0);
  const r = await words(c, step, { mode: '11', wide, plain: true }), z = W / r.w, back = (x, y) => { const X = (x * z - W / 2) / k, Y = (y * z - Hh / 2) / k; return [X * cos + Y * sin + w / 2, -X * sin + Y * cos + h / 2]; }, out = [], lean = [];
  for (const L of r.lines) { const Q = L.filter(q => String(q.t).trim()).sort((p, q) => p.x0 - q.x0).map(q => { const m = (q.y0 + q.y1) / 2, [x, y] = back(q.x0, m), [x1, y1] = back(q.x1, m); return { t: String(q.t).trim(), x, y, x1, y1, h: ((q.y1 - q.y0) * z) / k, a: q.x0, b: q.x1, m }; });
    Q.forEach((q, i) => { out.push(q); const n = Q[i + 1]; if (n && n.a - q.b < (q.b - q.a) * 0.8 && /^[0-3oilzs]?[0-9oilzsb]$/i.test(q.t) && /^[a-z0-9]{3,4}[.,]?$/i.test(n.t)) out.push({ ...q, t: `${q.t}${n.t}`, x1: n.x1 }); }); const A = Q[0], B = Q[Q.length - 1]; if (A && B !== A && B.b - A.a > (B.x1 - A.x > 0 ? 6 : 1e9) * (B.h / z) * k) lean.push([(Math.atan2(B.y - A.y, B.x - A.x) * 180) / Math.PI, B.b - A.a]); }
  return { W: out, lean: lean.length ? mid(lean.map(x => x[0])) : null };
}
// The table laid flat: kx points for one day, ky for one row.
function layFlat({ w, h, d }, H, [u0, v0, u1, v1], kx, ky) {
  const W = Math.round((u1 - u0) * kx), Hh = Math.round((v1 - v0) * ky), o = new Uint8ClampedArray(W * Hh * 4).fill(255); for (let Y = 0, j = 0; Y < Hh; Y++) for (let X = 0; X < W; X++, j += 4) { const [x, y] = see(H, u0 + (X + 0.5) / kx, v0 + (Y + 0.5) / ky), a = Math.floor(x - 0.5), b = Math.floor(y - 0.5); if (a < 0 || b < 0 || a >= w - 1 || b >= h - 1) continue; const p = x - 0.5 - a, q = y - 0.5 - b, i = (b * w + a) * 4, n = i + w * 4; for (let e = 0; e < 3; e++) o[j + e] = (d[i + e] * (1 - p) + d[i + 4 + e] * p) * (1 - q) + (d[n + e] * (1 - p) + d[n + 4 + e] * p) * q; }
  return { w: W, h: Hh, d: o };
}
/* How much darker than the page every point is, without shadows and glare. The page itself is the middle of what is around a point, leaving out the words.
   What is brighter than the page (the shimmer of a screen in a photo) does not count as ink. */
export function inkOf({ w, h, d }, r = 26) {
  const g = new Float32Array(w * h); for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = d[j] * 0.3 + d[j + 1] * 0.59 + d[j + 2] * 0.11;
  const mean = (a, m) => { const S = new Float64Array((w + 1) * (h + 1)), N = new Float64Array((w + 1) * (h + 1)), o = new Float32Array(w * h); for (let y = 0; y < h; y++) { let s = 0, n = 0; for (let x = 0; x < w; x++) { const i = y * w + x; if (!m || m[i]) { s += a[i]; n++; } S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + s; N[(y + 1) * (w + 1) + x + 1] = N[y * (w + 1) + x + 1] + n; } }
    for (let y = 0; y < h; y++) { const a0 = Math.max(0, y - r) * (w + 1), a1 = Math.min(h, y + r + 1) * (w + 1); for (let x = 0; x < w; x++) { const b0 = Math.max(0, x - r), b1 = Math.min(w, x + r + 1), n = N[a1 + b1] - N[a0 + b1] - N[a1 + b0] + N[a0 + b0]; o[y * w + x] = n ? (S[a1 + b1] - S[a0 + b1] - S[a1 + b0] + S[a0 + b0]) / n : a[y * w + x]; } } return o; };
  let bg = mean(g, null); for (const cut of [6, 9]) { const m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = g[i] > bg[i] - cut ? 1 : 0; bg = mean(g, m); } const o = new Float32Array(w * h); for (let i = 0; i < o.length; i++) o[i] = bg[i] - g[i]; return { w, h, o };
}
// Smoothed by s points: it takes away the fine pattern that a screen makes in a photo.
export function smooth({ w, h, o }, s) {
  if (!s) return { w, h, o }; const R = Math.ceil(s * 2.5), K = Array.from({ length: R * 2 + 1 }, (_, i) => Math.exp(-((i - R) ** 2) / (2 * s * s))), sum = K.reduce((a, b) => a + b, 0), a = new Float32Array(w * h), b = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let e = -R; e <= R; e++) v += K[e + R] * o[y * w + Math.min(w - 1, Math.max(0, x + e))]; a[y * w + x] = v / sum; } for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let e = -R; e <= R; e++) v += K[e + R] * a[Math.min(h - 1, Math.max(0, y + e)) * w + x]; b[y * w + x] = v / sum; } return { w, h, o: b };
}
// Boxes one under the other as black words on white, each `tall` high. lo and hi: what counts as white and as black, as a part of the darkest ink of the box.
export function inkSheet({ w, h, o }, B, { tall = 56, lo = 0.3, hi = 0.85, gap = 0.5 }) {
  const pad = Math.round(tall * gap), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = Math.round(Math.max(...B.map(b => ((b[2] - b[0]) * tall) / (b[3] - b[1])))) + pad * 2; c.height = B.length * (tall + pad) + pad; const I = g.createImageData(c.width, c.height), q = I.data, at = []; q.fill(255);
  B.forEach((b, n) => { const k = (b[3] - b[1]) / tall, W = Math.round((b[2] - b[0]) / k), top = pad + n * (tall + pad); at.push([top, top + tall]); const H = new Uint32Array(256); let all = 0; for (let y = Math.max(0, Math.round(b[1])); y < Math.min(h, b[3]); y++) for (let x = Math.max(0, Math.round(b[0])); x < Math.min(w, b[2]); x++) { H[Math.min(255, Math.max(0, o[y * w + x] | 0))]++; all++; } let far = 255, m = 0; while (far > 12 && (m += H[far]) < all * 0.012) far--;
    for (let Y = 0; Y < tall; Y++) for (let X = 0; X < W; X++) { const x = b[0] + (X + 0.5) * k - 0.5, y = b[1] + (Y + 0.5) * k - 0.5, x0 = Math.floor(x), y0 = Math.floor(y); if (x0 < 0 || y0 < 0 || x0 >= w - 1 || y0 >= h - 1) continue; const p = x - x0, r = y - y0, i = y0 * w + x0, v = (o[i] * (1 - p) + o[i + 1] * p) * (1 - r) + (o[i + w] * (1 - p) + o[i + w + 1] * p) * r, t = Math.min(1, Math.max(0, (v / far - lo) / (hi - lo))), j = ((top + Y) * c.width + X + pad) * 4; q[j] = q[j + 1] = q[j + 2] = 255 - 255 * t; } });
  g.putImageData(I, 0, 0); return { canvas: c, at };
}
const WAYS = [{ s: 0.6, tall: 64, up: 0.3 }, { s: 0.6, tall: 44, up: 0.28 }, { s: 0.4, tall: 52, up: 0.31 }, { s: 0.9, tall: 84, up: 0.33 }, { s: 0.6, tall: 90, up: 0.38 }], MORE = [{ s: 0.3, tall: 72, up: 0.29 }, { s: 0.8, tall: 56, up: 0.29 }, { s: 1.1, tall: 64, up: 0.32 }];

/* ---------- one box as a number ----------
   A point is small and gets lost, but no number of Zepto starts with a 0 that is not followed by one: "03" is 0.3. kind: n a count, d and pct with decimals. Gives the text of the number, or ''. */
export function tidy(t, kind) {
  let x = String(t ?? '').replace(/[oO]/g, '0').replace(/,/g, '.').replace(/[^0-9.]/g, '').replace(/^\.+|\.+$/g, ''); if (!x) return ''; if (kind === 'n') { x = x.replace(/\./g, ''); return /^(0|[1-9]\d{0,5})$/.test(x) ? x : ''; }
  if (/^0\d+$/.test(x)) x = `0.${x.slice(1)}`; if (!/^\d{1,3}(\.\d{1,2})?$/.test(x) || /^0\d/.test(x)) return ''; if (/\.\d0$|\.0$/.test(x)) return ''; return Number(x) > (kind === 'pct' ? 100 : 60) ? '' : x;
}
// 232 in a line of percents can only be 2.32 or 23.2 with its point lost.
const lost = (t, kind) => { const x = String(t ?? '').replace(/[^0-9]/g, ''); return kind === 'n' || x.length < 2 || x.length > 4 || x[0] === '0' ? [] : [1, 2].map(k => (x.length - k > 0 && x.length - k < 3 ? tidy(`${x.slice(0, -k)}.${x.slice(-k)}`, kind) : '')).filter(Boolean); };
const tally = L => { const N = new Map(); for (const v of L) if (v) N.set(v, (N.get(v) || 0) + 1); return [...N].sort((a, b) => b[1] - a[1]); };

// Least squares: the m for which the rows of A times m come nearest to b. Null when they do not decide it.
function solve(A, b) {
  const n = A[0].length, M = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => A.reduce((a, r, k) => a + r[i] * (j < n ? r[j] : b[k]), 0)));
  for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; if (Math.abs(M[p][i]) < 1e-9) return null; [M[i], M[p]] = [M[p], M[i]]; for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; } }
  return M.map((r, i) => r[n] / r[i]);
}

/* A lens bends straight lines a little, and the first look is not exact, so the boxes can lie some points beside the print. The print itself shows by how much: for each box where its ink starts and where its middle is.
   One box can be wrong (a dash, a stripe, a smear), but the shift changes smoothly over the table, so one smooth surface is laid through all boxes and those far from it do not count. Moves x and y of the boxes. terms: what the surface is made of. */
const BENT = (c, r) => [1, c, r, c * r, r * r, c * c], LINE = (c, r) => [1, r, r * r];
function settle({ w, h, o }, C, kx, ky, terms = BENT) {
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : Math.max(0, o[y * w + x] - 8)), half = Math.round(ky * 0.17), far = Math.round(ky * 0.24), wide = Math.round(ky * 1), back = Math.round(kx * 0.27);
  const surface = P => { const f = terms, n = f(1, 1).length; let use = P, m = null; for (let k = 0; k < 7; k++) { if (use.length < n + 3) break; const got = solve(use.map(p => f(p.c, p.r)), use.map(p => p.d)); if (!got) break; m = got; const e = P.map(p => Math.abs(f(p.c, p.r).reduce((a, v, i) => a + v * m[i], 0) - p.d)), lim = Math.max(1.5, mid(e) * 2.5); use = P.filter((p, i) => e[i] <= lim); } const lo = Math.min(...use.map(p => p.d)) - 2, hi = Math.max(...use.map(p => p.d)) + 2; return m && Object.assign((c, r) => Math.max(lo, Math.min(hi, f(c, r).reduce((a, v, i) => a + v * m[i], 0))), { n: use.length }); };
  for (let turn = 0; turn < 2; turn++) {
    const X = [], Y = []; for (const q of C) {
      const x = Math.round(q.x), y = Math.round(q.y), p = new Float32Array((far + half) * 2 + 1); for (let j = 0; j < p.length; j++) for (let i = -8; i < wide * 0.75; i++) p[j] += at(x + i, y - far - half + j); let all = 0, best = null; for (const v of p) all += v; for (let d = 0; d <= far * 2; d++) { let s = 0; for (let j = d; j <= d + half * 2; j++) s += p[j]; if (!best || s > best[0] * 1.001) best = [s, d, d]; else if (s > best[0] * 0.995) best[2] = d; } if (!best || best[0] < 900 || best[0] < all * 0.62) continue;
      const dy = (best[1] + best[2]) / 2 - far; Y.push({ c: q.c, r: q.r, d: dy, q }); const y1 = Math.round(y + dy), L = new Float32Array(back + wide); let top = 0; for (let i = 0; i < L.length; i++) { for (let j = -half; j <= half; j++) L[i] += at(x - back + i, y1 + j); if (i > 2) top = Math.max(top, L[i]); }
      // The first dark column after a clean gap.
      let i = 0; while (i < L.length - 4 && !(L[i] > top * 0.3 && L[i + 1] > top * 0.3 && Math.max(...L.slice(Math.max(0, i - 5), Math.max(1, i - 1))) < top * 0.2)) i++; if (i < L.length - 4) X.push({ c: q.c, r: q.r, d: i - back, q });
    }
    const fx = surface(X), fy = surface(Y), sure = (f, L) => new Map(f ? L.map(p => [p.q, p.d - f(p.c, p.r)]).filter(p => Math.abs(p[1]) < Math.max(2, ky * 0.05)) : []), sx = sure(fx, X), sy = sure(fy, Y); for (const q of C) { q.met = sx.has(q) && sy.has(q) ? [q.x + fx(q.c, q.r) + sx.get(q), q.y + fy(q.c, q.r) + sy.get(q)] : null; if (fx) q.x += fx(q.c, q.r); if (fy) q.y += fy(q.c, q.r); } settle.last = [sx.size, X.length, sy.size, Y.length];
  }
}

/* How much ink a box has above and below the middle of its first digit (ink), and in the middle (dash). A dash has none above and below, every digit has. Compared with the boxes that were read clearly: 1 is a usual digit. */
function inkAround({ w, h, o }, C, ky) {
  const D = Math.round(ky * 0.18), a = Math.round(ky * 0.06), b = Math.round(ky * 0.16), sum = (q, y0, y1) => { let s = 0; for (let j = y0; j <= y1; j++) for (let i = -1; i < D; i++) { const X = Math.round(q.x) + i, Y = Math.round(q.y) + j; if (X >= 0 && Y >= 0 && X < w && Y < h) s += Math.max(0, o[Y * w + X] - 8); } return s; };
  for (const q of C) { q.ink = Math.max(sum(q, -b, -a), sum(q, a, b)); q.dash = sum(q, -a, a); } const all = mid(C.filter(q => q.best).map(q => q.ink)) || 1, row = new Map(); for (const q of C) if (q.best) (row.get(q.r) || row.set(q.r, []).get(q.r)).push(q.ink); for (const q of C) { const L = row.get(q.r) || []; q.dash /= L.length > 2 ? mid(L) : all; q.ink /= L.length > 2 ? mid(L) : all; }
}

/* The second reader. All numbers of the screen are printed with the same digits, so the shape of each digit is learned from the boxes that were read clearly, and every box is compared with those shapes.
   I: the ink of the flat table, C: [{x, y: the left edge of the text and the middle of the row, kind, best: the text read clearly or ''}], ky: the height of a row.
   Gives a function that reads a box: [[text, how well it fits 0 to 1], ...], the best first. Or null when there is not enough to learn from. */
export function learnDigits(I, C, ky) {
  const { w, h, o } = I, hh = Math.round(ky * 0.25), LEFT = 12, UP = 4, PW = Math.round(ky * 1.2) + LEFT, PH = (hh + UP) * 2 + 1, good = C.filter(c => c.best); if (good.length < 12) return null;
  // One box, with its darkest ink as 1 and the paper as 0, so that faint and strong rows are alike.
  const patch = c => { const v = new Float32Array(PW * PH), H = new Uint32Array(256), x0 = Math.round(c.x) - LEFT, y0 = Math.round(c.y) - hh - UP; let n = 0; for (let j = 0; j < PH; j++) for (let i = 0; i < PW; i++) { const X = x0 + i, Y = y0 + j, q = X < 0 || Y < 0 || X >= w || Y >= h ? 0 : Math.max(0, o[Y * w + X]); v[j * PW + i] = q; H[Math.min(255, q | 0)]++; n++; } let far = 255, m = 0; while (far > 6 && (m += H[far]) < n * 0.012) far--; for (let k = 0; k < n; k++) v[k] = Math.min(1, Math.max(0, (v[k] / far - 0.22) / 0.6)); return v; };
  const B = new Map(C.map(c => [c, patch(c)])), cut = (v, x, y, n) => { const u = new Float32Array(n * (hh * 2 + 1)), x0 = Math.floor(x), p = x - x0; for (let j = 0, k = 0; j <= hh * 2; j++) { const r = (UP + y + j) * PW + LEFT + x0; for (let i = 0; i < n; i++, k++) { const q = LEFT + x0 + i; u[k] = q < 0 || q >= PW - 1 ? 0 : v[r + i] * (1 - p) + v[r + i + 1] * p; } } return u; }, dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  // The shapes for one width of a digit and of a point, made better in rounds: each box is moved to where it fits best.
  const make = (D, P, rounds, many = 40) => {
    const W = Math.round(D), pw = Math.max(2, Math.round(P)), size = ch => (ch === '.' ? pw : W), places = (s, e = 0) => { let x = 0; return [...s].map(ch => { const a = x; x += ch === '.' ? P : D + e; return [ch, a]; }); }, L = good.filter((_, i) => i % Math.ceil(good.length / many) === 0), pos = L.map(() => [0, 0]); let S = {}, fine = 0;
    for (let r = 0; r <= rounds; r++) {
      let sum = 0, cnt = 0; const N = {}; L.forEach((c, i) => { const v = B.get(c); let q0 = 1; if (r) { let b = null; const [px, py] = r > 1 ? pos[i] : [0, 0], R = r > 1 ? 1 : 3; for (let dy = -R; dy <= R; dy++) for (let dx = -R * 2; dx <= R * 2; dx++) { const x = px + dx, y = py + dy; if (Math.abs(y) > UP || Math.abs(x) > 8) continue; let ab = 0, aa = 0, bb = 0; for (const [ch, a] of places(c.best)) { const t = S[ch]; if (!t) { aa = 0; break; } const u = cut(v, x + a, y, size(ch)); ab += dot(u, t.v); aa += dot(u, u); bb += t.e; } if (!aa) continue; const q = ab / Math.sqrt(aa * bb); if (!b || q > b[0]) b = [q, x, y]; } if (!b) return; pos[i] = [b[1], b[2]]; q0 = b[0]; sum += q0; cnt++; if (q0 < 0.55) return; }
        for (const [ch, a] of places(c.best)) { const u = cut(v, pos[i][0] + a, pos[i][1], size(ch)), t = (N[ch] ??= { v: new Float32Array(u.length), n: 0 }); for (let k = 0; k < u.length; k++) t.v[k] += u[k] * q0; t.n++; } });
      S = Object.fromEntries(Object.entries(N).map(([ch, t]) => { for (let k = 0; k < t.v.length; k++) t.v[k] /= t.n; return [ch, { ...t, e: dot(t.v, t.v) + 1e-6 }]; })); fine = cnt ? sum / cnt : 0;
    } return { S, D, P, W, pw, places, fine, xs: mid(pos.map(p => p[0])), ys: mid(pos.map(p => p[1])) };
  };
  // The width that makes the shapes sharpest is the right one. The point is looked for after the digits.
  const pick = (L, f) => { let b = null; for (const x of L) { const m = f(x); if (!b || m.fine > b.fine) b = m; } return b; }, D0 = ky * 0.187; let M = pick([-2, -1, 0, 1, 2].map(k => D0 + k * 0.7), D => make(D, D * 0.55, 1)); M = pick([-0.4, 0, 0.4], k => make(M.D + k, M.P, 1)); M = pick([-0.2, 0, 0.2], k => make(M.D + k, M.P, 1)); M = pick([0.4, 0.48, 0.56, 0.64], k => make(M.D, M.D * k, 1)); M = make(M.D, M.P, 3, 90);
  const { D, P, W, pw, places } = M, known = Object.keys(M.S).filter(c => c !== '.' && M.S[c].n > 1); if (known.length < 7) return null; const point = M.S['.'] && M.S['.'].n > 2, y0 = Math.max(-UP + 2, Math.min(UP - 2, M.ys)), tall = hh * 2 + 1;
  // A part of the photo can be less sharp than the rest. For each column the shapes are softened as much as its clear boxes ask for.
  const soften = q => (q ? Object.fromEntries(Object.entries(M.S).map(([ch, t]) => { const n = t.v.length / tall, k = Math.ceil(q * 2), g = Array.from({ length: k * 2 + 1 }, (_, i) => Math.exp(-((i - k) ** 2) / (2 * q * q))), z = g.reduce((a, b) => a + b), v = new Float32Array(t.v.length); for (let j = 0; j < tall; j++) for (let i = 0; i < n; i++) { let a = 0; for (let d = -k; d <= k; d++) if (i + d >= 0 && i + d < n) a += t.v[j * n + i + d] * g[d + k]; v[j * n + i] = a / z; } return [ch, { v, n: t.n, e: dot(v, v) + 1e-6 }]; })) : M.S), SETS = [0, 0.9, 1.5, 2.2].map(soften);
  // Over three digits and more a small error of the width adds up, so there the width may give a little.
  const wider = s => (s.replace('.', '').length > 2 ? [-0.35, 0, 0.35] : [0]), score = (c, s, S) => { const v = B.get(c); let top = 0; for (let y = y0 - 2; y <= y0 + 2; y++) { const all = cut(v, 3 - LEFT, y, PW - 5), aa = dot(all, all) + 1e-6; for (let dx = -8; dx <= 8; dx++) { const x = M.xs + dx / 2; for (const e of wider(s)) { let ab = 0, bb = 0; for (const [ch, a] of places(s, e)) { const t = S[ch]; if (!t) return 0; const n = ch === '.' ? pw : W; if (x + a + n > PW - LEFT - 2) return 0; ab += dot(cut(v, x + a, y, n), t.v); bb += t.e; } top = Math.max(top, ab / Math.sqrt(aa * bb)); } } } return top; };
  const cols = [...new Set(C.map(c => c.c))], pick2 = new Map(cols.map(c => { const L = good.filter(q => q.c === c && q.best.length > 1).slice(0, 5); if (L.length < 2) return [c, null]; const F = SETS.map(S => L.reduce((a, q) => a + score(q, q.best, S), 0)); return [c, F.indexOf(Math.max(...F))]; })), setOf = c => { for (let d = 0; d < 7; d++) for (const k of [c - d, c + d]) if (pick2.get(k) != null) return SETS[pick2.get(k)]; return SETS[0]; };
  const read = c => {
    // Every pattern: how many digits, and where the point is. In each place the digit that fits best; then all patterns are compared over the same stretch, so ink that is left over counts against a pattern.
    const S = setOf(c.c), v = B.get(c), pats = c.kind === 'n' ? ['9', '99', '999', '9999', '99999'] : point ? ['9', '9.9', '9.99', '99', '99.9', '99.99'] : ['9', '99'], out = new Map(), room = PW - LEFT - 3;
    for (let y = y0 - 2; y <= y0 + 2; y++) {
      const all = cut(v, 3 - LEFT, y, PW - 5), aa = dot(all, all) + 1e-6, memo = new Map(), dots = new Map(), here = x => { const k = Math.round(x * 2); if (!memo.has(k)) { const u = cut(v, k / 2, y, W); memo.set(k, known.map(q => { const d = dot(u, S[q].v); return [q, d, S[q].e, d / Math.sqrt(S[q].e)]; }).sort((p, q) => q[3] - p[3])); } return memo.get(k); }, pt1 = x => { const k = Math.round(x * 2); if (!dots.has(k)) dots.set(k, dot(cut(v, k / 2, y, pw), S['.'].v)); return dots.get(k); };
      for (let dx = -4; dx <= 4; dx++) { const x = M.xs + dx;
        for (const pt of pats) for (const e of wider(pt)) { let ab = 0, bb = 0, t = ''; const slots = []; for (const [ch, a] of places(pt, e)) { if (x + a + D > room) { bb = 0; break; } if (ch === '.') { ab += pt1(x + a); bb += S['.'].e; t += '.'; continue; } const R = here(x + a); ab += R[0][1]; bb += R[0][2]; slots.push([t.length, R]); t += R[0][0]; } if (!bb) continue;
          const put = (s, a1, b1) => { if (tidy(s, c.kind) !== s) return; const q = a1 / Math.sqrt(aa * b1); if (q > (out.get(s) || 0)) out.set(s, q); }; put(t, ab, bb); for (const [i, R] of slots) for (const r of R.slice(1, 4)) put(t.slice(0, i) + r[0] + t.slice(i + 1), ab - R[0][1] + r[1], bb - R[0][2] + r[2]); } } }
    for (const s of new Set([...c.got, ...c.more])) if (s && !out.has(s)) out.set(s, score(c, s, S));
    return [...out].sort((a, b) => b[1] - a[1]).slice(0, 12);
  };
  const softOf = c => { const S = setOf(c); return SETS.indexOf(S); };
  return Object.assign(read, { softOf, D, P, fine: M.fine, xs: M.xs, soft: [...pick2], n: Object.fromEntries(Object.entries(M.S).map(([k, t]) => [k, t.n])) });
}
/* pic: the drawn picture. words: photoWords of sheet.js, read: readCanvas. */
async function* looks(pic, words, step) {
  let T = null, all = [], turn = 0; const tried = [];
  for (const [deg0, wide] of [[0, 2400], [null, 2400], [null, 2800], [null, 2000]]) {
    const deg = deg0 ?? turn; if (tried.some(x => Math.abs(x[0] - deg) < 0.4 && x[1] === wide)) continue; const n = tried.push([deg, wide]), L = await lookAt(pic, words, deg, wide, step); all.push(...L.W.map(w => ({ ...w, look: n }))); if (L.lean !== null && Math.abs(L.lean) < 25) turn = -L.lean; const t = findTable(L.W) || findTable(all); if (t && t.off < 0.08 && (!T || t.n > T.n)) T = t; yield T ? { ...T, words: all } : { words: all };
  }
}
/* The first look knows the table only as well as the words it found, and a small error grows with every row below them, until a number stands in the next line. So the table is laid flat, the print is measured, and the view is worked out again from the print itself,
   adding two rows at a time. T: what findTable gave, px: the pixels, z: how much smaller they are than the picture. Gives {H, r0, r1, cols, left, bucket, head} for the pixels, or null when the print does not lie on a table. */
function refine(px, T, z) {
  let H = T.H.map((v, i) => (i < 6 ? v * z : v)), last = T.last, cols = 0; const H0 = H, inside = (u, v) => { const [x, y] = see(H, u, v); return x > 2 && y > 2 && x < px.w - 2 && y < px.h - 2; }, r0 = Math.ceil(T.head + 0.55), ky = 48; let r1 = last, near1 = 0;
  for (let n = 0; n < 7; n++) {
    cols = 0; while (cols < 7 && inside(cols + 0.3, Math.max(r0, T.first))) cols++; if (cols < 2) return null; const more = r1; r1 = last; while (r1 < last + 2 && inside(0, r1 + 1.35)) r1++; if (n > 1 && r1 <= more && near1 < 0.02) break;
    const um = (cols - 1) / 2, vm = (r0 + r1) / 2, [ax, ay] = see(H, um, vm), [bx, by] = see(H, um + 1, vm), [cx, cy] = see(H, um, vm + 1), kx = (Math.hypot(bx - ax, by - ay) / Math.hypot(cx - ax, cy - ay)) * ky; if (!(kx > ky && kx < ky * 8)) return null;
    const I = smooth(inkOf(layFlat(px, H, [-0.35, r0 - 0.7, cols + 0.05, r1 + 0.7], kx, ky), 20), 0.6), C = []; for (let r = r0; r <= r1; r++) for (let c = 0; c < cols; c++) C.push({ c, r, x: (c + 0.35) * kx, y: (r - r0 + 0.7) * ky }); settle(I, C, kx, ky); const L = C.filter(q => q.met), full = r => L.filter(q => q.r === r).length > 1; if (L.length < 8 || new Set(L.map(q => q.r)).size < 3 || new Set(L.map(q => q.c)).size < 2) return null;
    while (last < r1 && full(last + 1)) last++; if (last < r1 && last + 2 <= r1 && full(last + 2)) last += 2; const G = fitView(L.filter(q => q.r <= Math.max(last, T.last)).map(q => [q.c, q.r, ...see(H, q.met[0] / kx - 0.35, q.met[1] / ky + r0 - 0.7)])); if (!G) return null; near1 = Math.max(...[[0, r0], [cols - 1, r0], [0, r1], [cols - 1, r1]].map(([c, r]) => { const [u, v] = see(turnRound(G), ...see(H, c, r)); return Math.hypot(u - c, v - r); })); H = G;
  }
  // The newest day can stand left of the first date that was read. Its numbers start exactly one column before the others.
  { const [ax, ay] = see(H, 0, r0 + 1), [bx, by] = see(H, 1, r0 + 1), [cx, cy] = see(H, 0, r0 + 2), kx = (Math.hypot(bx - ax, by - ay) / Math.hypot(cx - ax, cy - ay)) * ky, I = smooth(inkOf(layFlat(px, H, [-1.45, r0 - 0.7, -0.2, last + 0.7], kx, ky), 20), 0.6), C = []; for (let r = r0; r <= last; r++) C.push({ c: 0, r, x: 0.45 * kx, y: (r - r0 + 0.7) * ky }); settle(I, C, kx, ky, LINE); const L = C.filter(q => q.met), on = L.filter(q => Math.abs(q.met[0] / kx - 0.45) < 0.045);
    if (on.length > 2 && on.length > L.length * 0.6) { const Q = []; for (let c = -1; c < cols; c++) for (let r = r0; r <= last; r++) Q.push([c + 1, r, ...see(H, c, r)]); const G = fitView(Q); if (G) { H = G; cols = Math.min(7, cols + 1); } } }
  const B = turnRound(H), to = (u, v) => see(B, ...see(H0, u, v)), left = to(T.left, T.head)[0]; let end = last; while (end < last + 4 && inside(0, end + 1.35) && inside(left + 1, end + 1.35)) end++; return { H, r0, r1: end, last, cols, left, head: mid(Array.from({ length: cols }, (_, c) => to(c, T.head)[1])), bucket: T.bucket === null ? left * 0.3 : to(T.bucket, r0)[0] };
}
export async function metricsCells(pic, px, T, F, { read }, own = [], now = new Date(), step = () => {}) {
  const z = px.w / sizeOf(pic)[0], { H, r0, r1, cols, bucket } = F, back = turnRound(H), W0 = (T.words || []).map(w => [w, ...see(back, w.x * z, w.y * z)]); let left = F.left;
  // Where the names start, now that the table is known exactly: below the word Metric, or where the lines that are not set in start. How far that is from the numbers depends on the width of the laptop's screen.
  { const M = W0.filter(([w, u, v]) => /^metric$/i.test(w.t) && Math.abs(v - F.head) < 0.32 && u < bucket - 0.5 && u > -12).map(q => q[1]), N = W0.filter(([w, u, v]) => /^(manual|total|outbound|pat|rb|u2[o0])$/i.test(w.t) && v > r0 - 0.4 && v < r1 + 0.4 && Math.abs(v - Math.round(v)) < 0.25 && u < bucket - 0.8 && u > -12).map(q => q[1]).sort((a, b) => a - b);
    if (M.length) left = mid(M); else { const a = Math.max(-9, left - 3.5), h = layFlat(px, H, [a, F.head - 0.5, bucket + 0.2, F.head + 0.5], 170, 64), I = inkOf(h); let u = null; for (const way of [{ s: 0.6, tall: 64 }, { s: 0, tall: 48 }, { s: 1.2, tall: 72 }]) { const S = inkSheet(smooth(I, way.s), [[2, 8, h.w - 2, 56]], way), L = (await read(S.canvas, () => {}, {})).flat().find(w => /^.?metric$/i.test(w.t)); if (L) { u = a + (2 + (L.x0 - Math.round(way.tall * 0.5)) * 48 / way.tall) / 170; break; } } if (u !== null) left = u; else if (N.length > 1 && N[N.length - 1] - N[0] < 1.2) left = N[0]; } }
  const um = (cols - 1) / 2, vm = (r0 + r1) / 2, [ax, ay] = see(H, um, vm), [bx, by] = see(H, um + 1, vm), [cx, cy] = see(H, um, vm + 1), ky = 64, kx = (Math.hypot(bx - ax, by - ay) / Math.hypot(cx - ax, cy - ay)) * ky, u0 = left - 0.4, v0 = Math.min(F.head, r0) - 0.7, flat = layFlat(px, H, [u0, v0, cols + 0.05, r1 + 0.7], kx, ky), box = (u, v, a, b, up = 0.4) => [(u + a - u0) * kx, (v - up - v0) * ky, (u + b - u0) * kx, (v + up - v0) * ky];
  const ink = inkOf(flat), soft = {}, softly = q => (soft[q] ??= smooth(ink, q)), lines = async (B, way, o, trim = L => L) => { if (!B.length) return []; const s = inkSheet(softly(way.s), B, way), L = await read(s.canvas, () => {}, o); return s.at.map(([a, b]) => trim(L.filter(l => l.length && (l[0].y0 + l[0].y1) / 2 >= a - 4 && (l[0].y0 + l[0].y1) / 2 <= b + 4).flat().sort((p, q) => p.x0 - q.x0)).map(x => x.t).join(' ').trim()); };
  const I = softly(0.6), rows = Array.from({ length: r1 - r0 + 1 }, (_, i) => r0 + i), place = (c, r, x) => ({ c, r, x: (x - u0) * kx, y: (r - v0) * ky }), A = rows.map(r => Array.from({ length: cols }, (_, c) => place(c, r, c))), NM = rows.map(r => place(0, r, left)); settle(I, A.flat(), kx, ky); const move = settle.last; settle(I, NM, kx, ky, LINE); const move2 = settle.last;
  // The dates and the names first. Only rows whose name is known are read. A name ends where a wide gap follows it: what comes after is the pattern of the screen, not text.
  step(0.05); const hd = Array.from({ length: cols }, (_, c) => box(c, F.head, -0.08, 0.6, 0.3)), long = (bucket - left - 0.1) * kx, dates = Array.from({ length: cols }, () => []), names = rows.map(() => []), upto = L => { const T = L.filter(w => /[\p{L}\p{N}]/u.test(w.t)).map(w => w.y1 - w.y0), tall = T.length ? mid(T) : 0, i = L.findIndex((w, k) => k && w.x0 - L[k - 1].x1 > Math.max(tall * 2, w.y1 - w.y0 + L[k - 1].y1 - L[k - 1].y0) * 0.75); return i < 0 ? L : L.slice(0, i); };
  for (const k of new Set((T.words || []).map(w => w.look))) { const R = rows.map(() => []); for (const w of T.words) if (w.look === k) { const [u, v] = see(back, w.x * z, w.y * z), i = Math.round(v) - r0; if (R[i] && Math.abs(v - Math.round(v)) < 0.3 && u > left - 0.35 && u < bucket - 0.12) R[i].push({ t: w.t, x0: w.x, x1: w.x1, y0: 0, y1: w.h }); } R.forEach((L, i) => { if (L.length) names[i].push(upto(L.sort((a, b) => a.x0 - b.x0)).map(w => w.t).join(' ')); }); }
  const NW = [{ s: 0.6, tall: 64, up: 0.34 }, { s: 0, tall: 48, up: 0.3 }, { s: 1, tall: 80, up: 0.38 }], nameAt = async L => { for (const R of await together(NW, way => lines(L.map(q => [q.x - 6, q.y - way.up * ky, q.x + long, q.y + way.up * ky]), way, {}, upto))) R.forEach((t, i) => names[L[i].r - r0].push(t)); };
  for (const R of await together(NW, way => lines(hd, way, {}))) R.forEach((t, i) => dates[i].push(t)); await nameAt(NM);
  // The dates of the first look count too. When the days are still not clear, the heading is read in more ways.
  for (const w of T.words || []) if (dateOf(w.t)) { const [u, v] = see(back, w.x * z, w.y * z), i = Math.round(u); if (dates[i] && Math.abs(u - i) < 0.2 && Math.abs(v - F.head) < 0.4) dates[i].push(w.t); }
  for (const way of [{ s: 0.4, tall: 80 }, { s: 1.3, tall: 64 }, { s: 0.8, tall: 44 }, { s: 1.6, tall: 96 }]) { const D = daysOf(dates.map(L => L.map(dateOf)), now); if (D && (D.votes ?? 9) > 3) break; (await lines(hd.map(([a, b, x, y]) => [a - 4, b - 3, x, y + 3]), way, {})).forEach((t, i) => dates[i].push(t)); }
  // Names that are still not known: once more where the table says they are.
  { const K = nameRows(names, own), L = rows.map(r => place(0, r, left)).filter((q, i) => !K[i]?.key); if (L.length && L.length < rows.length) await nameAt(L); }
  const named = nameRows(names, own), kindOf = k => (LINES.find(l => l[0] === k) || own.map(q => [q.id, q.name, ['pct', 'd'].includes(q.kind) ? q.kind : q.kind === 'n' ? 'n' : 'd']).find(l => l[0] === k))[2], C = rows.flatMap((r, i) => (named[i] && named[i].key ? A[i].map(q => ({ ...q, key: named[i].key, kind: kindOf(named[i].key), got: [], more: [], raw: [] })) : []));
  let k = 0; const look = async (L, ways, a, b) => { k = 0; for (const R of await together(ways, async way => { const R = await lines(L.map(q => [q.x - 0.1 * kx, q.y - way.up * ky, q.x + 0.62 * kx, q.y + way.up * ky]), way, { letters: '0123456789.-' }); step(a + (b - a) * (++k / ways.length)); return R; })) R.forEach((t, i) => { const q = L[i], v = tidy(t, q.kind); q.got.push(v); q.raw.push(t.replace(/[oO]/g, '0').replace(/[^0-9]/g, '')); if (!v) q.more.push(...lost(t, q.kind)); }); };
  step(0.3);
  // Three looks at every box, then the shapes. Boxes on which not all agree are looked at in more ways.
  await look(C, WAYS.slice(0, 3), 0.3, 0.6); for (const q of C) { const T1 = tally(q.got); q.best = T1.length === 1 && T1[0][1] === 3 ? T1[0][0] : ''; }
  step(0.6); inkAround(I, C, ky); const t0 = performance.now(), learn = learnDigits(I, C, ky), shape = q => { q.seen = learn ? learn(q) : []; q.soft = learn ? learn.softOf(q.c) : 0; }; C.forEach(shape); const tl = Math.round(performance.now() - t0), agreed = q => q.best && q.seen[0] && q.seen[0][0] === q.best && q.seen[0][1] > 0.8 && q.seen[0][1] - (q.seen[1]?.[1] || 0) > 0.008, void1 = q => q.got.every(v => !v) && !q.more.length && learn && !(q.seen[0]?.[1] > 0.6);
  step(0.8);
  const rest = C.filter(q => !agreed(q) && !void1(q)); await look(rest, [...WAYS.slice(3), ...MORE], 0.8, 1); for (const q of rest) { const was = q.seen.map(s => s[0]); if ([...q.got, ...q.more].some(v => v && !was.includes(v))) shape(q); } const nrest = rest.length;
  for (const r of new Set(C.map(q => q.r))) { const L = C.filter(q => q.r === r); if (L.every(q => q.ink < 0.2 || (q.ink < 0.45 && noNumber(q)))) L.forEach(q => { q.bare = true; }); }
  return { cols, rows, flat, dates, names, named, C, learn: learn && { D: learn.D, P: learn.P, n: learn.n, xs: learn.xs, fine: learn.fine, soft: learn.soft }, tl, nrest, move, move2, F, pitch: Math.hypot(cx - ax, cy - ay), geo: { kx, ky, u0, v0 } };
}

/* ---------- from what was read to numbers ---------- */
const bare = v => v.replace('.', ''), same = (raw, v) => raw === bare(v) || (v[0] === '0' && v.length > 1 && raw === bare(v).replace(/^0+/, ''));
// The grain of a photo: no digit fits, and what was read there is not the same twice or thrice.
const noNumber = q => (q.seen[0]?.[1] || 0) < 0.6 && (tally(q.got.filter(Boolean))[0]?.[1] || 0) <= Math.max(1, q.got.length * 0.25);
/* What speaks for each value of one box: how well the shapes of its digits fit and how often it was read. Gives {cand: [[value, weight], ...] the best first, share: how many of the looks saw its digits, fit, empty: the screen shows a dash there}. */
export function weigh(q) {
  const n = q.raw.filter(Boolean).length || 1, top = q.seen[0]?.[1] || 0, V = new Map(tally(q.got)), share = v => q.raw.filter(r => same(r, v)).length / n, E = new Map(); for (const [v, f] of q.seen) E.set(v, (f - top) * 60 + share(v) * 0.7 + (V.get(v) || 0) / n * 0.3); if (!q.seen.length) for (const [v, k] of V) E.set(v, k / n);
  const cand = [...E].sort((a, b) => b[1] - a[1]).slice(0, 8);
  // A dash: ink in the middle, none above and below. Nothing at all in a line that has numbers can also be glare.
  if (q.ink !== undefined ? q.ink < 0.2 || (noNumber(q) && q.ink < 0.45) : top < 0.56) return { empty: true, sure: !!q.bare || (q.dash > 0.04 && !(q.ink > 0.3)), cand: [] }; if (noNumber(q)) return { cand: [], fit: top, share: 0, soft: q.soft || 0 };
  return { cand, fit: q.ink !== undefined && q.ink < 0.35 ? Math.min(top, 0.5) : top, share: cand[0] ? share(cand[0][0]) : 0, soft: q.soft || 0 };
}
// How many of the words that only this screen has are among these. Words like Orders stand on other screens of Zepto too.
const ONLY = ['average', 'percentile', 'packing', 'handshake', 'manual', 'packed', 'defects', 'missing', 'expiry', 'damage', 'melted', 'complete', 'stale', 'rotten', 'replacement', 'suggested', 'scanned', 'outbound', 'bucket'], knownIn = all => new Set(all.map(w => word(w.t)).filter(x => ONLY.includes(x))).size;
/* One photo. pic: the drawn picture. io: {words: photoWords, read: readCanvas} of sheet.js. own: the owner's own numbers [{id, name, kind}]. now: today.
   Gives {days: {day: {key: what weigh gives}}, from, to, other: [lines the app has no place for]}, or {err}: mdates (the dates were not read), mweeks (weeks or months are shown, not days), mnames (no line was known). Null when it is no photo of this screen. */
export async function metricsPhoto(pic, io, { own = [], now = new Date(), step = () => {}, dbg } = {}) {
  let T = null, F = null, all = [], px = null, n = 0; for await (const t of looks(pic, io.words, x => step((n + (x || 0)) * 0.12))) { n++; all = t.words; step(n * 0.12); if (!t.H) { if (knownIn(all) < 3 && all.filter(w => dateOf(w.t)).length < 2) return null; continue; } px ??= pixels(pic, 3200); const f = refine(px, t, px.w / sizeOf(pic)[0]); if (f) { T = t; F = f; break; } }
  if (!F) { if (knownIn(all) < 5) return null; for (const k of new Set(all.map(w => w.look))) { const L = all.filter(w => w.look === k && dateOf(w.t)).sort((a, b) => a.x - b.x); if (L.length > 3 && (daysOf(L.map(w => [dateOf(w.t)]), now) || {}).step > 5) return { err: 'mweeks' }; } return { err: 'mdates' }; }
  const c = await metricsCells(pic, px, T, F, io, own, now, x => step(n * 0.12 + x * (1 - n * 0.12))); if (dbg) dbg({ c }); const known = c.named.filter(q => q && q.key).length, D = daysOf(c.dates.map(L => L.map(dateOf)), now); if (!known) return c.rows.length > 4 && D ? { err: 'mnames' } : null; if (!D) return { err: 'mdates' }; if (D.step !== 1) return { err: 'mweeks' };
  // Columns that are not there (beside the table) or not over yet: no date and no ink at all, or a day after today.
  const today = dayNo({ d: now.getDate(), m: now.getMonth() }, now), real = Array.from({ length: c.cols }, (_, i) => D.first - i <= today && (c.dates[i].some(dateOf) || c.C.some(q => q.c === i && (q.ink > 0.35 || q.dash > 0.08)))), ends = real.reduce((a, v, i) => (v ? i : a), -1);
  const days = {}; for (const q of c.C) if (q.c <= ends && D.first - q.c <= today) (days[isoOf(D.first - q.c)] ??= {})[q.key] = weigh(q);
  // A line with a clear name that the app does not know, for the owner to add if they want it.
  const other = c.named.map((q, i) => (q && !q.key ? c.names[i].map(t => t.replace(/^[^\p{L}]+/u, '').trim()) : [])).map(L => L.find((t, i) => word(t).length > 4 && L.some((u, j) => j > i && near(word(t), word(u)) > 0.85))).filter(Boolean);
  // A small picture of every box, with clear black and white, to look at when its number was not clear.
  const { kx, ky } = c.geo, fl = c.flat, cw = Math.round(kx * 0.56), ch = Math.round(ky * 0.68), cut = document.createElement('canvas'); cut.width = cw * 2; cut.height = ch * 2; const g = cut.getContext('2d');
  for (const q of c.C) {
    const w = days[isoOf(D.first - q.c)]?.[q.key]; if (!w) continue; const x0 = Math.round(q.x - kx * 0.1), y0 = Math.round(q.y - ch / 2), V = new Uint8Array(cw * ch).fill(255), one = document.createElement('canvas'); one.width = cw; one.height = ch; const h = one.getContext('2d'), I = h.createImageData(cw, ch);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const X = x0 + x, Y = y0 + y, i = (Y * fl.w + X) * 4; if (X >= 0 && Y >= 0 && X < fl.w && Y < fl.h) V[y * cw + x] = fl.d[i] * 0.3 + fl.d[i + 1] * 0.59 + fl.d[i + 2] * 0.11; }
    const S = [...V].sort((m, n) => m - n), lo = S[Math.floor(S.length * 0.01)], hi = Math.max(lo + 40, S[Math.floor(S.length * 0.6)]); V.forEach((v, i) => { const t = Math.max(0, Math.min(255, ((v - lo) / (hi - lo)) * 235 + 20)); I.data[i * 4] = I.data[i * 4 + 1] = I.data[i * 4 + 2] = t; I.data[i * 4 + 3] = 255; });
    h.putImageData(I, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(one, 0, 0, cut.width, cut.height); w.pic = cut.toDataURL('image/jpeg', 0.7);
  }
  return { days, from: isoOf(D.first - ends), to: isoOf(Math.min(today, D.first)), other };
}

// A percent of the screen is a whole number of orders out of all orders of the day, with two decimals. A total is the sum of its parts as they are shown, so it can be one hundredth beside that.
export const wholeOrders = (v, orders, total = false) => { const x = Number(v), k = Math.round((x * orders) / 100); return [k - 1, k, k + 1].some(j => j >= 0 && Math.abs(Math.round((j / orders) * 1e4) / 100 - x) < (total ? 0.0151 : 0.0051)); };
const PARTS = [['tdef', 'dhdef', 'catdef'], ['cfcc', 'afcc', 'mfcc']], NEED = 1, TOTAL = new Set(PARTS.map(t => t[0]));
/* All photos together. photos: what metricsPhoto gave. orders: {day: the orders of a day that are known already}. kinds: the kinds of the owner's own numbers {id: kind}.
   Gives {days: {day: {key: value}}, odd: {day: [keys to look at]}, none: {day: [keys with a dash]}}. A key that was seen but not read at all is in odd and has no value.
   A dash in Zepto means 0, so its value is 0. Only a day that has nothing but dashes has no numbers at all: Zepto has no report for it. */
export function joinMetrics(photos, orders = {}, kinds = {}) {
  const kind = k => LINES.find(l => l[0] === k)?.[2] || kinds[k] || 'n', D = {}; for (const p of photos) for (const [iso, R] of Object.entries(p.days)) for (const [k, w] of Object.entries(R)) ((D[iso] ??= {})[k] ??= []).push(w);
  const out = { days: {}, odd: {}, none: {} };
  for (const [iso, R] of Object.entries(D)) {
    // Each number for itself, from every photo that shows it.
    const N = {}; for (const [k, L] of Object.entries(R)) {
      const seen = L.filter(w => !w.empty), E = new Map(); if (!seen.length) { N[k] = { empty: true, sure: L.some(w => w.sure) }; continue; } for (const v of new Set(seen.flatMap(w => w.cand.map(c => c[0])))) E.set(v, seen.reduce((a, w) => a + Math.max(-3, (w.cand.find(c => c[0] === v)?.[1] ?? -9) - (w.cand[0]?.[1] ?? 0)) + (w.cand[0]?.[1] ?? 0) / seen.length, 0));
      const cand = [...E].sort((a, b) => b[1] - a[1]), v = cand[0]?.[0]; N[k] = { cand, twice: seen.length > 1 && seen.every(w => w.cand[0]?.[0] === v), clash: seen.length < L.length, soft: Math.min(...seen.map(w => w.soft || 0)), fit: Math.max(...seen.map(w => (w.cand[0]?.[0] === v ? w.fit : 0))), share: Math.max(...seen.map(w => (w.cand[0]?.[0] === v ? w.share : 0))) };
    }
    const gap = x => (x.cand.length > 1 ? x.cand[0][1] - x.cand[1][1] : 9), firm = x => !x.clash && (x.twice ? x.share >= 0.3 && gap(x) > 0.2 : x.fit >= 0.8 && x.share >= 0.45 && gap(x) >= (x.soft > 1 ? NEED * 1.3 : NEED)); for (const x of Object.values(N)) if (!x.empty) x.sure = !!x.cand.length && firm(x);
    // The orders of the day, and every percent against them. When most of the clear percents do not fit the orders, the rule says nothing.
    const P = Object.entries(N).filter(([k, x]) => !x.empty && x.cand.length && kind(k) === 'pct'), clear = P.filter(([, x]) => x.sure), miss = n => clear.filter(([k, x]) => !wholeOrders(x.cand[0][0], n, TOTAL.has(k))).length; let n = 0; const O = N.orders;
    if (O && !O.empty && O.cand.length) { const L = O.cand.filter(c => O.cand[0][1] - c[1] < 1.6 && Number(c[0]) > 50).map(c => [Number(c[0]), miss(Number(c[0]))]), best = [...L].sort((a, b) => a[1] - b[1])[0]; if (clear.length > 3 && best && !O.sure && best[1] <= clear.length * 0.15 && L.every(l => l === best || l[1] >= best[1] + 2)) { O.cand.sort((a, b) => (Number(b[0]) === best[0]) - (Number(a[0]) === best[0]) || b[1] - a[1]); O.sure = true; O.proved = true; } n = Number(O.cand[0][0]); } else n = Number(orders[iso]) || 0;
    if (n > 50 && miss(n) <= Math.max(1, clear.length * 0.2)) for (const [k, x] of P) { for (const c of x.cand) if (!wholeOrders(c[0], n, TOTAL.has(k))) c[1] -= 2; x.cand.sort((a, b) => b[1] - a[1]); const ok = wholeOrders(x.cand[0][0], n, TOTAL.has(k)); x.fits = ok; x.sure = ok && !x.clash && x.fit >= 0.8 && gap(x) >= NEED && (x.share >= 0.3 || gap(x) > 1.5 || x.twice); }
    // The totals and their parts.
    for (const T of PARTS) { const X = T.map(k => N[k]); if (X.some(x => !x || (!x.empty && !x.cand.length)) || X[0].empty) continue; const opts = X.map(x => (x.empty ? [['0', 0]] : x.cand.filter(c => x.cand[0][1] - c[1] < 2.2))), F = []; for (const a of opts[0]) for (const b of opts[1]) for (const c of opts[2]) { const d = Math.abs(Number(a[0]) - Number(b[0]) - Number(c[0])); if (d < 0.0111) F.push([a[1] + b[1] + c[1] - (d > 0.001 ? 0.6 : 0), a, b, c]); }
      F.sort((a, b) => b[0] - a[0]); const now = X.reduce((a, x) => a + (x.empty ? 0 : x.cand[0][1]), 0), f = F[0]; if (!f || f[0] < now - 2.2) { X.forEach(x => { if (!x.empty) x.sure = false; }); continue; } const alone = !F[1] || f[0] - F[1][0] > 0.35; X.forEach((x, i) => { if (x.empty) return; const c = f[i + 1], moved = c !== x.cand[0]; if (moved && x.sure) x.shaken = true; x.cand = [c, ...x.cand.filter(q => q !== c)]; if (alone && !x.clash && x.fit >= 0.7 && x.fits !== false && !x.shaken) x.sure = true; else if (moved) x.sure = false; }); }
    // No orders on a day with other numbers cannot be, so a dash there is asked about.
    const some = Number(orders[iso]) > 0 || Object.values(N).some(x => !x.empty);
    for (const [k, x] of Object.entries(N)) { if (x.empty) { if (some) (out.days[iso] ??= {})[k] = 0; if (x.sure) (out.none[iso] ??= []).push(k); if (!x.sure || (some && (k === 'orders' || k === 'upo'))) (out.odd[iso] ??= []).push(k); continue; } if (x.cand.length) (out.days[iso] ??= {})[k] = Number(x.cand[0][0]); if (!x.sure) (out.odd[iso] ??= []).push(k); }
    out.days[iso] ??= {};
  }
  return out;
}
