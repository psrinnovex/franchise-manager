// The address printed on the back of an Aadhaar card or another paper, read by the places of its words: only the words that stand under "Address:" count, not what is beside them.
// Words and their places go in, so every rule here can be tested on its own.
const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Delhi', 'Puducherry', 'Chandigarh', 'Jammu and Kashmir', 'Ladakh'];
const END = /\b(vid|virtual)\b|help@|www\.|uidai|\b1947\b|1800[\s-]?300|\d{4}\s\d{4}\s\d{4}|unique\s*ident|download\s*date|issue\s*date|details\s*as\s*on|generation/i, PIN = /(?<!\d)[1-9]\d{2}\s?\d{3}(?!\d)/, CARE = /^\s*(?:([SDWCH5])\s*[/|]\s*[O0oQ]\b\s*[:.,;-]*|([SDWCH])\s*[l1I]\s*[O0oQ]\b\s*[:.,;-]+)\s*/i, side = m => { const k = (m[1] || m[2]).toUpperCase(); return k === '5' ? 'S' : k === 'H' ? 'C' : k; };
const key = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
// How many letters must change to make one word from the other, up to `most`.
export function apart(a, b, most = 4) { if (Math.abs(a.length - b.length) > most) return most + 1; let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q.push(Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))); p = q; } return p[b.length]; }
// Two spellings of one place, such as "Vemula Palle" and "Vemulapalli".
export const alike = (a, b) => { const x = key(a), y = key(b); return !!x && !!y && (x === y || (Math.min(x.length, y.length) > 4 && apart(x, y) <= Math.max(1, Math.floor(Math.max(x.length, y.length) * 0.2)))); };

/* Where the address stands. R: rows from rowsFrom. Gives {x0, y0, x1, y1, h, lines: [[words]]} or null. */
export function block(R) {
  let best = null; R.forEach((r, i) => {
    const m = r.s.match(/\bad{1,2}r?e[s5]{1,2}[s5]?\b\s*[:;.]?/i), c = r.W.findIndex((w, k) => CARE.test(r.W.slice(k, k + 2).map(q => q.t).join('')) || /^[SDWC5][/|][O0]/i.test(w.t)); if (!m && c < 0) return; const at = m ? r.W.find(w => /ad{1,2}r?e/i.test(w.t)) : r.W[c]; if (!at) return; const h = Math.max(6, at.y1 - at.y0), lines = []; let x0 = at.x0, last = r.y0, pin = false;
    for (let k = i; k < Math.min(R.length, i + 14) && !pin; k++) {
      const q = R[k]; let W = q.W.filter(w => w.x1 > x0 - h * 0.4 && w.x0 > x0 - h * 1.3); if (k === i) W = W.filter(w => m ? w.x0 >= at.x1 - 2 : w.x0 >= at.x0 - 2); else if (q.y0 < r.y0 + h * 0.4) continue; if (!W.length) continue; if (W[0].x0 > x0 + h * (k === i ? 14 : 3.2)) continue;
      // The line ends where there is a wide empty place: beyond it is another column or the square code.
      const L = [W[0]]; for (const w of W.slice(1)) { if (w.x0 - L[L.length - 1].x1 > h * 2.4) break; L.push(w); } const t = L.map(w => w.t).join(' '); if (END.test(t) && !PIN.test(t.replace(/\d{4}\s\d{4}\s\d{4}/, ''))) break; const y = Math.min(...L.map(w => w.y0)); if (lines.length && y - last > h * 4.2) break; if (!/[A-Za-z0-9]{2}/.test(t)) continue; lines.push(L); last = Math.max(...L.map(w => w.y1)); if (PIN.test(t) && t.replace(/\D/g, '').length < 12) pin = true;
    }
    if (!lines.length) return; const all = lines.flat(), b = { x0: Math.min(x0, ...all.map(w => w.x0)), x1: Math.max(...all.map(w => w.x1)), y0: Math.min(...all.map(w => w.y0)), y1: Math.max(...all.map(w => w.y1)), h, lines, pin, score: (pin ? 4 : 0) + (m ? 2 : 0) + Math.min(3, lines.length) + all.reduce((s, w) => s + w.c, 0) / all.length / 50 }; if (!best || b.score > best.score) best = b;
  }); return best;
}
/* Where the lines stand, from several looks. L: for each look, its lines as [{y, W: words}] with y from 0 to 1. Lines have even distances, so one that no look has seen is found by its gap. */
export function steady(L) {
  const all = L.flat().filter(x => score([x]) > 55).map(x => x.y).sort((a, b) => a - b); if (!all.length) return []; const near = 0.045, G = []; for (const y of all) { const g = G[G.length - 1]; if (g && y - g.s / g.n < near) { g.s += y; g.n++; } else G.push({ s: y, n: 1 }); } let Y = G.filter(g => g.n > 1 || G.length < 3).map(g => g.s / g.n); if (Y.length < 2) return Y;
  const D = Y.slice(1).map((y, i) => y - Y[i]).sort((a, b) => a - b), gap = D[D.length >> 2] || D[0], out = [Y[0]]; for (let i = 1; i < Y.length; i++) { const n = Math.min(4, Math.round((Y[i] - Y[i - 1]) / gap)); for (let k = 1; k < n; k++) out.push(Y[i - 1] + ((Y[i] - Y[i - 1]) * k) / n); out.push(Y[i]); } return out.slice(0, 14);
}
/* Several looks at the same lines make one text, word by word. Y: where the lines stand. Gives {text, sure}. */
export function agree(L, Y = steady(L)) {
  const gap = Y.length > 1 ? (Y[Y.length - 1] - Y[0]) / (Y.length - 1) : 1; let doubt = 0, n = 0, hole = false; const out = [];
  for (const y of Y) {
    const V = L.map(q => q.reduce((m, x) => (Math.abs(x.y - y) < gap * 0.42 && (!m || Math.abs(x.y - y) < Math.abs(m.y - y)) ? x : m), null)).filter(Boolean); if (!V.length) { hole = true; continue; }
    // The look that is clearest and like the others leads. Each of its words is held against the same place in the others.
    const lead = V.map(v => [v, score([v]) + 14 * V.filter(o => o !== v && Math.abs(o.W[o.W.length - 1].x1 - v.W[v.W.length - 1].x1) < 0.05).length / V.length]).sort((a, b) => b[1] - a[1])[0][0]; if (score([lead]) < 40) { hole = true; if (score([lead]) < 25) continue; }
    out.push(lead.W.map(w => { const S = new Map(); for (const v of V) { const m = v.W.map(x => [x, Math.abs((x.x0 + x.x1) / 2 - (w.x0 + w.x1) / 2)]).sort((p, q) => p[1] - q[1])[0]; if (!m || m[1] > (w.x1 - w.x0) * 0.6) continue; const t = m[0].t, z = S.get(t) || [0, 0]; z[0] += 0.2 + m[0].c / 100; z[1] = Math.max(z[1], m[0].c); S.set(t, z); } const T = [...S].sort((p, q) => q[1][0] - p[1][0]), all = T.reduce((s, x) => s + x[1][0], 0); n++; if (key(T[0][0]) && ((T[1] && key(T[1][0]) !== key(T[0][0]) && T[0][1][0] < all * 0.5) || T[0][1][1] < 50)) doubt++; return T[0][0]; }).join(' '));
  }
  return { text: out.join('\n'), sure: doubt <= n * 0.12 && !hole };
}
const score = l => (l.length ? l.reduce((s, x) => s + x.W.reduce((a, w) => a + w.c, 0) / x.W.length, 0) / l.length : 0);
/* From the lines to the fields. Gives {address, parent, parentOf, careOf, pin} as they are printed, with clear slips of the camera put right. */
export function tellHome(text) {
  let t = String(text || '').replace(/[|_~*«»©®°"“”\\]/g, ' ').replace(/[;]/g, ',').replace(/\n/g, ' ').replace(/^\s*ad{1,2}r?e[s5]+\s*[:.]?/i, '').replace(/\s+/g, ' ').trim(); const p = t.match(PIN), out = {}; if (!p) return {}; out.pin = p[0].replace(/\s/, ''); t = t.slice(0, p.index) + out.pin;
  const c = t.match(CARE); if (c) { const e = t.indexOf(','), who = (e < 0 ? '' : t.slice(c[0].length, e)).replace(/[^A-Za-z .']/g, ' ').replace(/\s+/g, ' ').trim(); if (who.length > 2 && who.length < 45) { out.who = who; out.side = side(c); t = t.slice(e + 1); } else t = t.slice(c[0].length); }
  t = t.replace(/\s*([,.])\s*(?=[,.])/g, '').replace(/\s+,/g, ',').replace(/,(?=\S)/g, ', ').replace(/\bP[O0]\s*[:.]\s*/g, 'PO: ').replace(/\b(D[I1l]ST|VTC|Sub D[i1l]strict|D[i1l]strict)\s*[:.]\s*/gi, m => m.replace(/[1l]/g, 'I').replace(/\s*[:.]\s*$/, ': ').replace(/^dist: /i, 'DIST: ')).replace(/^[\s,.:;'-]+/, '').replace(/\s*[-–—,.:]*\s*(\d{6})$/, ' - $1');
  // The state: one or two wrong letters are put right, and rubbish in front of it goes.
  const m = t.match(/^(.*?)[,\s]*([^,]+) - (\d{6})$/); if (m) { const S = STATES.map(s => { const w = m[2].trim().split(' '); let b = null; for (let k = 0; k < w.length; k++) { const x = w.slice(k).join(' '), d = apart(key(x), key(s), 3); if (d <= (s.length > 6 ? 2 : 1) && (!b || d < b[0])) b = [d, w.slice(0, k).join(' ')]; } return b && [b[0], s, b[1]]; }).filter(Boolean).sort((a, b) => a[0] - b[0])[0]; if (S) { out.state = S[1]; const front = [m[1], S[2]].map(x => x.trim().replace(/,$/, '')).filter(Boolean).join(S[2] && !/,$/.test(m[1].trim()) && m[1] ? (S[2] ? ', ' : ' ') : ', '); t = `${front}, ${S[1]} - ${m[3]}`; } }
  t = t.replace(/\s+/g, ' ').replace(/^[\s,.-]+/, ''); if (t.length > 14 && t.length < 260 && t.split(' ').length >= 4) out.address = t; return out;
}
/* The square code and the printed words together: the code spells every word right, and the print says which of them belong to the address.
   Q: {parts: [[kind, text]], pc}. seen: what the print says, or ''. */
export function exactHome(Q, seen = '') {
  const s = key(seen), has = t => { const k = key(t); if (!k) return false; if (s.includes(k)) return true; const w = String(t).split(/[\s,]+/).map(key).filter(x => x.length > 2), T = seen.split(/[\s,:-]+/).map(key); return w.length > 0 && w.filter(x => T.some(y => apart(x, y) <= (x.length > 6 ? 2 : 1))).length >= w.length * 0.6; }, main = Q.parts.filter(p => !['po', 'sub'].includes(p[0])), read = s.length > 12 && main.filter(p => has(p[1])).length >= Math.max(2, main.length * 0.7), L = [];
  for (const [k, t] of Q.parts) { if (L.some(x => key(x[1]) === key(t))) continue; if (['po', 'sub'].includes(k) && (L.some(x => alike(x[1], t) || key(x[1]).startsWith(key(t))) || (read && !has(t)))) continue; L.push([k, t]); } return L.map(x => x[1]);
}
