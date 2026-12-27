// Boxes that hold one of a few words again and again, such as M, E, WO or the hours of a shift. Boxes that look the same say the same: they are put in groups,
// a few of each group are read in two ways, and the readings vote. That is quicker than reading every box, and one that was read wrong does no harm.
import { ground } from './grid.js';
const W = 64, H = 16, mid = L => { const S = [...L].sort((a, b) => a - b); return S.length ? S[S.length >> 1] : 0; };

// The form of the words in a box, always drawn in the same size: {top: how much they stand out, v: the form, ar: how wide it is for its height}.
function form({ w, h, d }, b) {
  const x0 = Math.max(0, Math.round(b[0])), y0 = Math.max(0, Math.round(b[1])), x1 = Math.min(w, Math.round(b[2])), y1 = Math.min(h, Math.round(b[3])), bw = x1 - x0, bh = y1 - y0; if (bw < 5 || bh < 5) return { top: 0 };
  const c = ground(d, w, x0, y0, x1, y1).c, L = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, raw = new Float32Array(bw * bh), tint = new Float32Array(bw * bh), f = new Float32Array(bw * bh);
  for (let y = 0, i = 0; y < bh; y++) for (let x = 0; x < bw; x++, i++) { const j = ((y0 + y) * w + x0 + x) * 4; raw[i] = Math.abs(d[j] * 0.3 + d[j + 1] * 0.59 + d[j + 2] * 0.11 - L); tint[i] = Math.abs(d[j] - c[0]) * 0.3 + Math.abs(d[j + 1] - c[1]) * 0.5 + Math.abs(d[j + 2] - c[2]) * 0.2; }
  const soft = (a, o) => { let t = 0; for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { let s = 0, n = 0; for (let e = -1; e < 2; e++) for (let g = -1; g < 2; g++) { const X = x + g, Y = y + e; if (X >= 0 && Y >= 0 && X < bw && Y < bh) { s += a[Y * bw + X]; n++; } } o[y * bw + x] = s / n; if (s / n > t) t = s / n; } return t; };
  let t = soft(raw, f); const f2 = new Float32Array(bw * bh), t2 = soft(tint, f2); let use = f; if (t < 26 && t2 > t * 1.6) { use = f2; t = t2; } if (t < 14) return { top: t, c };
  // Where the words are. A thin rest of a line at the edge is not a part of them.
  const cut = t * 0.42, C = new Uint16Array(bw), R = new Uint16Array(bh); for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (use[y * bw + x] > cut) { C[x]++; R[y]++; }
  const span = (P, n) => { const S = []; for (let i = 0; i < n; i++) if (P[i]) { let j = i; while (j < n && P[j]) j++; S.push([i, j]); i = j; } while (S.length > 1 && S[0][0] < 1 && S[0][1] <= 3 && S[1][0] - S[0][1] > 2) S.shift(); while (S.length > 1 && S[S.length - 1][1] >= n && S[S.length - 1][1] - S[S.length - 1][0] <= 3 && S[S.length - 1][0] - S[S.length - 2][1] > 2) S.pop(); return S.length ? [S[0][0], S[S.length - 1][1]] : null; }, X = span(C, bw), Y = span(R, bh); if (!X || !Y) return { top: 0, c };
  if (Y[1] - Y[0] < bh * 0.3 && X[1] - X[0] < bh) return { top: 0, c }; // only a dash or a dot, which means nothing
  const v = new Float32Array(W * H), sx = (X[1] - X[0]) / W, sy = (Y[1] - Y[0]) / H, at = (x, y) => { x = Math.max(0, Math.min(bw - 1.001, x)); y = Math.max(0, Math.min(bh - 1.001, y)); const a = x | 0, e = y | 0, u = x - a, q = y - e, i = e * bw + a; return (use[i] * (1 - u) + use[i + 1] * u) * (1 - q) + (use[i + bw] * (1 - u) + use[i + bw + 1] * u) * q; };
  let m = 0; for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { let s = 0; for (const a of [0.25, 0.75]) for (const e of [0.25, 0.75]) s += Math.min(1, at(X[0] + (x + a) * sx - 0.5, Y[0] + (y + e) * sy - 0.5) / t); v[i] = s / 4; m += v[i]; } m /= W * H; let q = 0; for (let i = 0; i < v.length; i++) { v[i] -= m; q += v[i] * v[i]; } q = Math.sqrt(q) || 1; for (let i = 0; i < v.length; i++) v[i] /= q;
  return { top: t, c, v, ar: (X[1] - X[0]) / (Y[1] - Y[0]), size: (X[1] - X[0]) * (Y[1] - Y[0]) };
}
const like = (a, b) => { let s = 0; for (let i = 0; i < a.v.length; i++) s += a.v[i] * b.v[i]; return s - 0.4 * Math.abs(Math.log(a.ar / b.ar)); };
const mean = L => { const v = new Float32Array(W * H); for (const f of L) for (let i = 0; i < v.length; i++) v[i] += f.v[i]; let q = 0; for (const x of v) q += x * x; q = Math.sqrt(q) || 1; for (let i = 0; i < v.length; i++) v[i] /= q; return { v, ar: mid(L.map(f => f.ar)) }; };

/* px: the picture. B: the boxes [[x0, y0, x1, y1]]. says(text) gives what a text means, '' for nothing and null when it is not known. look(boxes, n) reads boxes in way n and gives their texts.
   Gives for each box {m: what it means or null, sure, text, on: has words in it}. */
export async function alike(px, B, says, look) {
  const F = B.map(b => form(px, b)), tops = F.map(f => f.top).sort((a, b) => b - a), usual = tops[Math.floor(Math.min(tops.length * 0.1, 12))] || 0, out = F.map(f => ({ m: '', sure: true, text: '', on: false, c: f.c })), on = F.map((f, i) => i).filter(i => F[i].v && F[i].top > Math.max(24, usual * 0.38)); if (!on.length) return out;
  const G = []; for (const i of on) { out[i].on = true; let b = null; for (const g of G) { const s = like(F[i], g); if (!b || s > b[0]) b = [s, g]; } if (b && b[0] > 0.9) { b[1].L.push(i); if (b[1].L.length < 12) Object.assign(b[1], mean(b[1].L.map(j => F[j]))); } else G.push({ L: [i], ...mean([F[i]]) }); }
  for (let t = 0; t < 3; t++) { for (const g of G) g.L = []; for (const i of on) { let b = null; for (const g of G) { const s = like(F[i], g); if (!b || s > b[0]) b = [s, g]; } b[1].L.push(i); } for (let k = G.length; k--;) if (!G[k].L.length) G.splice(k, 1); else Object.assign(G[k], mean(G[k].L.map(j => F[j]))); }
  // A few of each group, the ones that look most like the group.
  const said = new Map(), ask = async (I, ways) => { for (const n of ways) { const N = [...new Set(I)].filter(i => !(said.get(i) || []).some(r => r.n === n)); for (let a = 0; a < N.length; a += 80) { const P = N.slice(a, a + 80), T = await look(P.map(i => B[i]), n); P.forEach((i, j) => { if (!said.has(i)) said.set(i, []); said.get(i).push({ n, t: T[j], m: says(T[j]) }); }); } } }, R = i => said.get(i) || [];
  for (const g of G) g.L.sort((a, b) => like(F[b], g) - like(F[a], g)); const some = g => (g.L.length <= 4 ? g.L : [g.L[0], g.L[1], g.L[2], g.L[g.L.length >> 1], g.L[g.L.length - 1]]); await ask(G.flatMap(some), [0, 1]);
  const count = g => { const V = g.L.flatMap(R).filter(r => r.m !== ''), N = new Map(); for (const r of V) if (r.m !== null) N.set(r.m, (N.get(r.m) || 0) + 1); const S = [...N].sort((a, b) => b[1] - a[1]), [a, b] = S; g.all = V.length; g.m = a ? a[0] : null; g.n = a ? a[1] : 0; g.b = b ? b[1] : 0; g.ok = g.n >= 2 && g.n >= g.all * 0.4 && g.n >= g.b * 3 + 1; g.mixed = g.b > 1; }; G.forEach(count);
  const weak = G.filter(g => !g.ok); if (weak.length) { await ask(weak.flatMap(g => (g.mixed ? g.L.slice(0, 40) : g.L.slice(0, 6))), [2]); const more = weak.filter(g => g.mixed); if (more.length) await ask(more.flatMap(g => g.L.slice(0, 40)), [0, 1]); weak.forEach(count); }
  const sureG = G.filter(g => g.ok), rival = (f, m) => Math.max(-1, ...sureG.filter(q => q.m !== m).map(q => like(f, q))), best = f => { let b = null; for (const q of sureG) { const s = like(f, q); if (!b || s > b[0]) b = [s, q]; } return b; };
  // Someone who hardly looks like the group, or as much like another one, is read alone.
  const lone = []; for (const g of sureG) for (const i of g.L) { const s = like(F[i], g); if (g.L.length > 1 && (s - rival(F[i], g.m) < 0.05 || s < 0.72)) lone.push(i); } if (lone.length) await ask(lone.slice(0, 160), [0, 1]); const L1 = new Set(lone);
  // Two words can differ in one letter only, such as M and N or 6-3 and 8-5. So each box is also read once by itself. In a very big table only those that look the least like their group.
  const one = []; for (const g of sureG) { const Q = g.L.map(i => like(F[i], g)), usual1 = mid(Q); g.L.forEach((i, k) => { if (!R(i).length && (on.length <= 170 || Q[k] < usual1 - 0.025)) one.push(i); }); } if (one.length) await ask(one, [0]);
  const other = sureG.flatMap(g => g.L.filter(i => R(i).some(r => r.m && r.m !== g.m))); if (other.length) { await ask(other, [0, 1, 2]); other.forEach(i => L1.add(i)); }
  for (const g of G) for (const i of g.L) {
    const V = R(i).filter(r => r.m !== null && r.m !== ''), own = V.length && V.every(r => r.m === V[0].m) ? V[0].m : null, o = out[i], word = (R(i).find(r => r.t) || R(g.L[0]).find(r => r.t) || {}).t || '';
    o.text = word; if (g.ok) { o.m = g.m; o.sure = true; if (L1.has(i)) { const N = V.filter(r => r.m !== g.m), s = like(F[i], g), q = Math.max(-1, ...sureG.filter(x => x.m === own).map(x => like(F[i], x))); if (own && own !== g.m && g.L.length > 4 && s > 0.9 && q > -1 && s - q > 0.2) o.sure = s > 0.93 && s - rival(F[i], g.m) > 0.2; else if (own && own !== g.m) { if (V.length > 1) o.m = own; else o.sure = false; } else if (N.length) { o.sure = N.length < 2 && V.length > 2 && like(F[i], g) - rival(F[i], g.m) > 0.03; } else if (!V.length || own === null) o.sure = V.some(r => r.m === g.m) && like(F[i], g) - rival(F[i], g.m) > 0; } continue; }
    const b = best(F[i]), lead = b ? b[0] - rival(F[i], b[1].m) : 0, near = b && b[0] > 0.8 && lead > 0.06;
    if (own && V.length > 1 && !(near && b[1].m !== own)) { o.m = own; o.sure = true; } else if (near) { o.m = b[1].m; o.sure = own ? own === o.m : b[0] > 0.87 && !V.some(r => r.m !== o.m); } else if (own) { o.m = own; o.sure = false; } else { o.m = null; o.sure = false; }
  }
  // Words that nobody knows but that were read the same each time are named, so that someone can say once what they mean.
  for (const g of G) if (!g.ok && !g.n) { const T = g.L.flatMap(R).map(r => String(r.t).trim()).filter(Boolean), N = new Map(); T.forEach(t => N.set(t, (N.get(t) || 0) + 1)); const a = [...N].sort((x, y) => y[1] - x[1])[0]; if (a && a[1] >= 2 && a[1] >= T.length * 0.6) for (const i of g.L) if (out[i].m === null) { out[i].text = a[0]; out[i].word = a[0]; } }
  // An empty box in the colour that always stands for one word, such as a weekly off that is only painted.
  const hue = c => [c[0] - c[1], c[1] - c[2]], apart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])), paint = on.filter(i => out[i].sure && out[i].m && Math.max(...hue(F[i].c).map(Math.abs)) > 22); for (const [i, f] of F.entries()) if (!out[i].on && f.c && Math.max(...hue(f.c).map(Math.abs)) > 22) { const S = paint.filter(j => apart(hue(F[j].c), hue(f.c)) < 12); if (S.length > 2 && S.every(j => out[j].m === out[S[0]].m)) { out[i].m = out[S[0]].m; out[i].sure = S.length > 4; } }
  return out;
}

/* Boxes that must not be put in groups, because one digit makes the difference, such as dates. Each one is read on its own in many ways, and two readings have to say the same. */
export async function solo(px, B, says, look, ways) {
  const F = B.map(b => form(px, b)), tops = F.map(f => f.top).sort((a, b) => b - a), usual = tops[Math.floor(Math.min(tops.length * 0.1, 12))] || 0, out = F.map(f => ({ m: '', sure: true, text: '', on: !!f.v && f.top > Math.max(24, usual * 0.38) })), said = out.map(() => []);
  const vote = i => { const N = new Map(); for (const r of said[i]) if (r.m !== null && r.t) N.set(r.m, (N.get(r.m) || 0) + 1); const [a, b] = [...N].sort((x, y) => y[1] - x[1]); return { a, ok: !!a && a[1] > 1 && a[1] >= (b ? b[1] : 0) * 2 + (b ? 1 : 0) }; };
  for (let n = 0; n < ways; n++) { const L = out.map((_, i) => i).filter(i => out[i].on && (n < 2 || !vote(i).ok)); if (!L.length) break; const T = await look(L.map(i => B[i]), n); L.forEach((i, j) => said[i].push({ t: T[j], m: says(T[j]) })); }
  out.forEach((o, i) => { if (!o.on) return; const { a, ok } = vote(i); o.m = a ? a[0] : null; o.sure = ok; o.text = (said[i].find(r => r.t && r.m === o.m) || said[i].find(r => r.t) || {}).t || ''; }); return out;
}
