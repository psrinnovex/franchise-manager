// The address printed on the back of an Aadhaar card or another paper, read by the places of its words: only the words that stand under "Address:" count, not what is beside them.
// Words and their places go in, so every rule here can be tested on its own.
import { bigI } from './bankread.js';
// Each state with the first two digits of its PIN codes. Old names stay as they are printed. Cards from before 2014 say Andhra Pradesh for places that are in Telangana now.
const ZONE = { 'Andhra Pradesh': '50 51 52 53', 'Arunachal Pradesh': '79 78', 'Assam': '78 79', 'Bihar': '80 81 82 84 85', 'Chhattisgarh': '49 46 48', 'Goa': '40', 'Gujarat': '36 37 38 39', 'Haryana': '12 13', 'Himachal Pradesh': '17', 'Jharkhand': '81 82 83 84', 'Karnataka': '56 57 58 59', 'Kerala': '67 68 69', 'Madhya Pradesh': '45 46 47 48 49', 'Maharashtra': '40 41 42 43 44', 'Manipur': '79', 'Meghalaya': '79', 'Mizoram': '79', 'Nagaland': '79', 'Odisha': '75 76 77', 'Punjab': '14 15 16', 'Rajasthan': '30 31 32 33 34', 'Sikkim': '73', 'Tamil Nadu': '60 61 62 63 64', 'Telangana': '50', 'Tripura': '79', 'Uttar Pradesh': '20 21 22 23 24 25 26 27 28', 'Uttarakhand': '24 26', 'West Bengal': '70 71 72 73 74', 'Delhi': '11', 'Puducherry': '53 60 67', 'Chandigarh': '14 16', 'Jammu and Kashmir': '18 19', 'Ladakh': '19', 'Andaman and Nicobar Islands': '74', 'Dadra and Nagar Haveli': '39', 'Daman and Diu': '36 39', 'Dadra and Nagar Haveli and Daman and Diu': '36 39', 'Lakshadweep': '68', 'Orissa': '75 76 77', 'Pondicherry': '53 60 67', 'Uttaranchal': '24 26' }, STATES = Object.keys(ZONE);
const END = /\b(vid|virtual)\b|help@|www\.|uidai|\b1947\b|1800[\s-]?300|\d{4}\s\d{4}\s\d{4}|unique\s*ident|download\s*date|issue\s*date|details\s*as\s*on|generation/i, PIN = /(?<!\d)[1-9]\d{2}\s?\d{3}(?!\d)/;
/* Who the card names before the address: "S/O: Ramesh", as a camera may read it ("5/0", "$/O", "SIO", "VV/O"), or in words ("Father: Ramesh", "Care of Ramesh").
   Gives {n: how long it is, side}: S son of, D daughter of, W wife of, C care of, '' the father or mother is named, and the gender says which of the first two it is. */
const SLASH = /^[\s"'.,:;-]*(VV|[SsDdWwCcHhMmFfG5$§(¢€V])\s*[/|\\]\s*[O0oQ](?![a-z])\s*[:;.,=-]*\s*/, STICK = /^[\s"'.,:;-]*([SDWCHsdwch])(?:\s*[l1I!]\s*[O0oQ]\b\s*[:.,;-]+|[l1I][O0](?=\s+[A-Z]))\s*/, SAID = /^[\s"'.,:;-]*(?:(son|daughter|wife|husband|care|guardian)\s+of\b|(father|mother|parent|husband|spouse|guardian)(?:\s?['’]?\s?s)?(?:\s+name\b\s*[:;.=-]*|\s*[:;=]))\s*[:;.=-]*\s*/i;
export function relation(t) {
  const m = String(t).match(SLASH) || String(t).match(STICK); if (m) { const k = m[1].toUpperCase(); return { n: m[0].length, side: /^[S5$§]/.test(k) ? 'S' : k === 'D' ? 'D' : /^[WV]/.test(k) ? 'W' : 'C' }; }
  const w = String(t).match(SAID); if (!w) return null; const a = (w[1] || '').toLowerCase(), b = (w[2] || '').toLowerCase(); return { n: w[0].length, side: a ? { son: 'S', daughter: 'D', wife: 'W' }[a] || 'C' : b === 'guardian' ? 'C' : b === 'husband' || b === 'spouse' ? 'W' : '' };
}
const key = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
// How many letters must change to make one word from the other, up to `most`.
export function apart(a, b, most = 4) { if (Math.abs(a.length - b.length) > most) return most + 1; let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q.push(Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))); p = q; } return p[b.length]; }
// The word Address, also with a wrong letter or two in it.
export const isLabel = w => /^\W*ad{1,2}r?e[s5]{1,2}[s5]?\b/i.test(w) || (/^\W*[A-Za-z]{6,8}\W*$/.test(w) && apart(key(w), 'address', 2) <= 2);
// Two spellings of one place, such as "Vemula Palle" and "Vemulapalli".
export const alike = (a, b) => { const x = key(a), y = key(b); return !!x && !!y && (x === y || (Math.min(x.length, y.length) > 4 && apart(x, y) <= Math.max(1, Math.floor(Math.max(x.length, y.length) * 0.2)))); };

/* What the camera makes of the square code stands at the end of a line, and is far less clear than the words before it: it is cut off. h: how tall the letters are. A PIN code is never cut. */
export function clip(W, h) {
  const mean = L => L.reduce((s, w) => s + w.c, 0) / L.length; for (let k = 1; k < W.length; k++) { const end = W.slice(k), front = W.slice(0, k); if (mean(end) < 52 && end.every(w => w.c < 68 && !/\d{5}|^\W*\d{3}\W*$/.test(w.t)) && mean(front) > 70 && (end.length > 1 || W[k].x0 - W[k - 1].x1 > h * 0.6)) return front; }
  return W;
}
/* Where the address stands. R: rows from rowsFrom. Gives {x0, y0, x1, y1, h, lines: [[words]]} or null. */
export function block(R) {
  let best = null; R.forEach((r, i) => {
    const m = r.W.find(w => isLabel(w.t)), c = r.W.findIndex((w, k) => { const t = r.W.slice(k, k + 2).map(q => q.t).join(' '); return SLASH.test(t) || STICK.test(t); }), at = m || r.W[c]; if (!at) return; const h = Math.max(6, at.y1 - at.y0), lines = []; let x0 = at.x0, last = r.y0, pin = false;
    for (let k = i; k < Math.min(R.length, i + 14) && !pin; k++) {
      const q = R[k]; let W = q.W.filter(w => w.x1 > x0 - h * 0.4 && w.x0 > x0 - h * 1.3); if (k === i) W = W.filter(w => m ? w.x0 >= at.x1 - 2 : w.x0 >= at.x0 - 2); else if (q.y0 < r.y0 + h * 0.4) continue; if (!W.length) continue; if (W[0].x0 > x0 + h * (k === i ? 14 : 3.2)) continue;
      // The line ends where there is a wide empty place: beyond it is another column or the square code.
      let L = [W[0]]; for (const w of W.slice(1)) { if (w.x0 - L[L.length - 1].x1 > h * 2.4) break; L.push(w); } L = clip(L, h); if (k === i && m && L.every(w => w.c < 60)) continue; const t = L.map(w => w.t).join(' '); if (END.test(t) && !PIN.test(t.replace(/\d{4}\s\d{4}\s\d{4}/, ''))) break; const y = Math.min(...L.map(w => w.y0)); if (lines.length && y - last > h * 4.2) break; if (!/[A-Za-z0-9]{2}/.test(t)) continue; lines.push(L); last = Math.max(...L.map(w => w.y1)); if (PIN.test(t) && t.replace(/\D/g, '').length < 12) pin = true;
    }
    if (!lines.length) return; const all = lines.flat(), b = { x0: Math.min(x0, ...all.map(w => w.x0)), x1: Math.max(...all.map(w => w.x1)), y0: Math.min(...all.map(w => w.y0)), y1: Math.max(...all.map(w => w.y1)), h, lines, pin, label: !!m, score: (pin ? 4 : 0) + (m ? 2 : 0) + Math.min(3, lines.length) + all.reduce((s, w) => s + w.c, 0) / all.length / 50 }; if (!best || b.score > best.score) best = b;
  }); return best;
}
/* Where the lines stand, from several looks. L: for each look, its lines as [{y, W: words}] with y from 0 to 1. Lines have even distances, so one that no look has seen is found by its gap. */
export function steady(L) {
  const good = x => score([x]) > 55 || PIN.test(x.W.map(w => w.t).join(' ')), all = L.flat().filter(good).map(x => x.y).sort((a, b) => a - b); if (!all.length) return [];
  // An address of two or three lines fills the picture with few, tall lines: there the looks may lie further apart and still mean the same line.
  const own = L.flatMap(l => { const y = l.filter(good).map(x => x.y).sort((a, b) => a - b); return y.slice(1).map((v, i) => v - y[i]); }).filter(d => d > 0.03).sort((a, b) => a - b), near = Math.max(0.045, (own[own.length >> 2] || 0) * 0.3), G = []; for (const y of all) { const g = G[G.length - 1]; if (g && y - g.s / g.n < near) { g.s += y; g.n++; } else G.push({ s: y, n: 1 }); } let Y = G.filter(g => g.n > 1 || G.length < 3).map(g => g.s / g.n); if (Y.length < 2) return Y;
  const D = Y.slice(1).map((y, i) => y - Y[i]).sort((a, b) => a - b), gap = D[D.length >> 2] || D[0], out = [Y[0]]; for (let i = 1; i < Y.length; i++) { const n = Math.min(4, Math.round((Y[i] - Y[i - 1]) / gap)); for (let k = 1; k < n; k++) out.push(Y[i - 1] + ((Y[i] - Y[i - 1]) * k) / n); out.push(Y[i]); } return out.slice(0, 14);
}
// A PIN code in which letters were read instead of digits, such as 802i01. Gives its six digits, or ''.
const digits = t => { const s = String(t).replace(/^\W+|\W+$/g, ''), d = s.replace(/[OoQD]/g, '0').replace(/[Iil|!]/g, '1').replace(/[Zz]/g, '2').replace(/[Ss]/g, '5').replace(/B/g, '8'); return s.length === 6 && s.replace(/\D/g, '').length >= 4 && /^[1-9]\d{5}$/.test(d) ? d : ''; };
/* Several looks at the same lines make one text, word by word. Y: where the lines stand. Gives {text, sure, odd: the words that the looks do not agree on, soft: the ones that not nearly all of them read the same way}. */
export function agree(L, Y = steady(L)) {
  const gap = Y.length > 1 ? (Y[Y.length - 1] - Y[0]) / (Y.length - 1) : 1; let doubt = 0, n = 0, hole = false; const out = [], odd = [], soft = [];
  for (const y of Y) {
    const V = L.map(q => q.reduce((m, x) => (Math.abs(x.y - y) < gap * 0.42 && (!m || Math.abs(x.y - y) < Math.abs(m.y - y)) ? x : m), null)).filter(Boolean); if (!V.length) { hole = true; continue; }
    // The look that is clearest, like the others, and lacks none of the words that at least half of them have leads. Each of its words is held against the same place in the others.
    const has = (v, a) => v.W.some(b => Math.abs(a.x0 + a.x1 - b.x0 - b.x1) < Math.max(a.x1 - a.x0, 0.01));
    const lead = V.map(v => [v, score([v]) + 14 * V.filter(o => o !== v && Math.abs(o.W[o.W.length - 1].x1 - v.W[v.W.length - 1].x1) < 0.05).length / V.length - 12 * Math.min(3, Math.max(...V.map(o => o.W.filter(a => !has(v, a) && V.filter(q => has(q, a)).length >= V.length / 2).length)))]).sort((a, b) => b[1] - a[1])[0][0]; if (score([lead]) < 40) { hole = true; if (score([lead]) < 25) continue; }
    out.push(lead.W.map(w => { const S = new Map(); for (const v of V) { const m = v.W.map(x => [x, Math.abs((x.x0 + x.x1) / 2 - (w.x0 + w.x1) / 2)]).sort((p, q) => p[1] - q[1])[0]; if (!m || m[1] > (w.x1 - w.x0) * 0.6) continue; const t = m[0].t, z = S.get(t) || [0, 0]; z[0] += 0.2 + m[0].c / 100; z[1] = Math.max(z[1], m[0].c); S.set(t, z); } const six = /^\W*[1-9]\d{5}\W*$/, T = [...S].sort((p, q) => q[1][0] - p[1][0]); if (!six.test(T[0][0]) && digits(T[0][0])) T.sort((p, q) => six.test(q[0]) - six.test(p[0])); const all = T.reduce((s, x) => s + x[1][0], 0); n++; if (key(T[0][0]) && ((T[1] && key(T[1][0]) !== key(T[0][0]) && T[0][1][0] < all * 0.5) || T[0][1][1] < 50)) { doubt++; odd.push(key(T[0][0])); } const t = T[0][0], own = T.filter(x => key(x[0]) === key(t)); if (own.reduce((s, x) => s + x[1][0], 0) < all * 0.87 || Math.max(...own.map(x => x[1][1])) < 65) soft.push(key(t)); return /[A-Za-z]{3}\.$/.test(t) && T.some(x => x[0] === `${t.slice(0, -1)},`) ? `${t.slice(0, -1)},` : t; }).join(' '));   // a comma is often taken for a point, a point hardly for a comma
  }
  return { text: out.join('\n'), sure: doubt <= n * 0.12 && !hole, odd, soft };
}
const score = l => (l.length ? l.reduce((s, x) => s + x.W.reduce((a, w) => a + w.c, 0) / x.W.length, 0) / l.length : 0);
// Where a name ends when no comma was seen: at a number, or at a word that begins an address. "Ramesh Kumar. Lake Road": the point was a comma, unless it belongs to a short form.
const STOPS = /^(h\.?no|d\.?no|house|flat|door|plot|room|qtr|quarter|near|opp|opposite|behind|beside|ward|village|vill|at|at-?post|post|po|block|shop|survey|sy|street|road|main|cross)\b/i, SHORT = /^(late|lt|sri|shri|smt|sh|mr|mrs|ms|dr|md|mohd|moha?m+[ae]?d|sk|st|kr|km|[a-z]{1,2})\.$/i;
export function nameIn(t) {
  const W = t.split(' '), out = []; let n = 0; for (const w of W) { if (/\d|#/.test(w) || (out.length && STOPS.test(w)) || (out.length && /^no\.?$/i.test(w))) break; n += w.length + 1; const x = w.replace(/[^A-Za-z.']/g, ''); if (x) out.push(x); if (/,/.test(w) || (/^[A-Za-z']{3,}\.$/.test(w) && !SHORT.test(w) && out.length)) break; }
  // "Ramesh Kumar H No 12": the H belongs to the house.
  if (/^no\.?$/i.test(W[out.length] || '') && /^[hd]\.?$/i.test(out[out.length - 1] || '')) { n -= out.pop().length + 1; } const who = bigI(out.join(' ')).replace(/^[.' ]+|[.' ]+$/g, '').replace(/\s+/g, ' '); return who.replace(/[^A-Za-z]/g, '').length > 1 && who.length < 70 ? { who, rest: t.slice(n) } : null;
}
const COMMON = ['temple', 'street', 'colony', 'station', 'school', 'behind', 'hospital', 'college', 'layout', 'village', 'building', 'opposite', 'railway', 'extension'];
const PART = { house: 'house', building: 'house', street: 'street', landmark: 'lm', locality: 'loc', vtc: 'vtc', vic: 'vtc', village: 'vtc', po: 'po', 'post office': 'po', 'sub district': 'sub', 'subdistrict': 'sub', taluk: 'sub', district: 'dist', dist: 'dist', state: 'state', 'pin code': 'pin', pincode: 'pin', pin: 'pin' };
/* From the lines to the fields. Gives {address, parent, parentOf, careOf, pin} as they are printed, with clear slips of the camera put right. ask: something does not fit together, so a person must look at it. */
export function tellHome(text) {
  // The line above the relation is the label, however badly it was read.
  const rows = String(text || '').split('\n'); if (rows.length > 1 && SLASH.test(rows[1]) && !relation(rows[0]) && !/[,\d]/.test(rows[0])) rows.shift();
  let t = rows.join('\n').replace(/[|_~*«»©®°"“”\\]/g, ' ').replace(/[;]/g, ',').replace(/\n/g, ' ').replace(/\s+/g, ' ').trim(); { const w = t.match(/^\W*\S+/); if (w && isLabel(w[0].replace(/[:.,].*$/, ''))) t = t.replace(/^\W*[A-Za-z5]+\s*[:.,]?\s*/, ''); } let ask = false; if (!PIN.test(t)) t = t.replace(/[-–—,\s]([^\s,]{6})\W*$/, (m, x) => { const d = digits(x); if (d) ask = true; return d ? ` - ${d}` : m; });   // letters in the PIN code are put right, and it is marked
  const p = t.match(PIN), out = {}; if (!p) return {}; out.pin = p[0].replace(/\s/, ''); t = t.slice(0, p.index) + out.pin;
  // The relation comes first. What the camera saw in front of it, without a comma or a number, is rubbish.
  let c = relation(t); if (!c) for (const m of t.slice(0, 60).matchAll(/[\s.](?=\S{1,2}\s?[/|]\s?[O0oQ])/g)) { const x = relation(t.slice(m.index + 1)); if (x && /^[SDWC]/i.test(t.slice(m.index + 1)) && !/[,\d]/.test(t.slice(0, m.index))) { t = t.slice(m.index + 1); c = x; ask = true; break; } }
  if (c) { const q = nameIn(t.slice(c.n)); if (q) { out.who = q.who; out.side = c.side; t = q.rest; if (q.who.split(' ').length > 5) out.long = true; } else { t = t.slice(c.n); ask = true; } }
  // Some cards have the relation behind the house. S/O, D/O and W/O can only be a person; C/O there can be a house, such as C/O Sai PG, and stays in the address.
  if (!c) { const m = t.match(/, ?(?=[SDWsdw]\s?[/|]\s?[O0oQ](?![a-z]))/), x = m && relation(t.slice(m.index + m[0].length)), q = x && nameIn(t.slice(m.index + m[0].length + x.n)); if (q) { out.who = q.who; out.side = x.side; t = `${t.slice(0, m.index)}, ${q.rest.replace(/^[\s,]+/, '')}`; } }
  t = t.replace(/([a-z\d]{2})\.? (?=(?:near|behind|opp|opposite|beside)\b\.? )/gi, '$1, ');   // a comma belongs before a landmark, and is easily lost
  t = t.replace(/\s*([,.])\s*(?=[,.])/g, '').replace(/\s+,/g, ',').replace(/,(?=\S)/g, ', ').replace(/\bP[O0]\s*[:.]\s*/g, 'PO: ').replace(/\b(D[I1l]ST|VTC|Sub D[i1l]strict|D[i1l]strict)\s*[:.]\s*/gi, m => m.replace(/[1l]/g, 'I').replace(/\s*[:.]\s*$/, ': ').replace(/^dist: /i, 'DIST: ')).replace(/^[\s,.:;'-]+/, '');
  // A letter names every part: "VTC: …, District: …, State: …, PIN Code: …". The names go, and a post office or taluk that only repeats the town goes with them.
  if (/\bstate\s*:/i.test(t) || /\bv[ti]c\s*:/i.test(t)) { const parts = t.split(/,\s*|\s+(?=(?:PO|VTC|Sub District|(?<!Sub )District|State|PIN ?Code)\s*:)/i).map(x => { const m = x.match(/^\s*([A-Za-z][A-Za-z ]{1,12}?)\s*[:.]\s*(.*)$/), k = m && PART[m[1].toLowerCase().replace(/\s+/g, ' ')]; return k ? [k, m[2].trim()] : ['', x.trim()]; }).filter(x => x[1] && x[0] !== 'pin' && !/^\d{6}$/.test(x[1])); t = `${exactHome({ parts }).join(', ')} - ${out.pin}`; }
  t = t.replace(/\s*[-–—,.:]*\s*(\d{6})$/, ' - $1');
  // The state: one or two wrong letters are put right, and rubbish in front of it goes. Without a state that can be read, the PIN code tells it, when it can only be one.
  const m = t.match(/^(.*?)[,\s]*([^,]+) - (\d{6})$/); if (m) { const plain = x => key(String(x).replace(/&/g, 'and')), S = STATES.map(s => { const w = m[2].trim().split(' '); let b = null; for (let k = 0; k < w.length; k++) { const x = w.slice(k).join(' '), d = apart(plain(x), key(s), 3); if (d <= (s.length > 6 ? 2 : 1) && (!b || d < b[0])) b = [d, w.slice(0, k).join(' ')]; } return b && [b[0], s, b[1]]; }).filter(Boolean).sort((a, b) => a[0] - b[0])[0]; if (S) { out.state = S[1]; const front = [m[1], S[2]].map(x => x.trim().replace(/,$/, '')).filter(Boolean).join(S[2] && !/,$/.test(m[1].trim()) && m[1] ? (S[2] ? ', ' : ' ') : ', '); t = `${front}, ${S[1]} - ${m[3]}`; } else if (key(m[2]).length < 3 && m[1]) { const Z = STATES.slice(0, STATES.indexOf('Orissa')).filter(s => ZONE[s].split(' ').includes(m[3].slice(0, 2))); t = `${m[1].trim().replace(/,$/, '')}, ${Z.length === 1 ? `${Z[0]} ` : ''}- ${m[3]}`; ask = true; } }
  if (out.state && !ZONE[out.state].split(' ').includes(out.pin.slice(0, 2))) ask = true;   // the PIN code is not one of this state
  t = t.replace(/\s+/g, ' ').replace(/^[\s,.-]+/, '');
  // A small r at the end of a worn word looks like a colon: Baza: Street. Only the names of the parts, such as PO, have a real one.
  t = t.replace(/\b([A-Za-z]{3,}):(?=[\s,])/g, (m, w) => { if (PART[w.toLowerCase()]) return m; ask = true; return `${w}r`; }).replace(/\bFiat(?= (?:no\b|\d))/gi, m => (m === 'FIAT' ? 'FLAT' : 'Flat'));
  // Slips that cannot be right: $/16 for S/16, lndira for Indira, and one wrong letter in a word that stands in every second address.
  t = t.replace(/\$(?=\/?\d)|\$(?=\/)/g, 'S').replace(/\bl(?=[b-df-hj-np-tvwxz][a-z])/g, 'I').replace(/\b[A-Za-z]{6,9}\b/g, w => { const c = COMMON.find(c => c.length === w.length && apart(w.toLowerCase(), c, 1) === 1); return !c || COMMON.includes(w.toLowerCase()) ? w : w === w.toUpperCase() ? c.toUpperCase() : /^[A-Z]/.test(w) ? c[0].toUpperCase() + c.slice(1) : c; });
  // The town and the district often have the same name: once is enough. When only one letter differs, one of the two was read wrong.
  { const L = t.replace(/ - \d{6}$/, '').split(', '), K = L.filter((x, i) => !i || key(x) !== key(L[i - 1])); if (K.length < L.length) t = `${K.join(', ')} - ${out.pin}`; if (K.some((x, i) => i && x.length > 4 && !/\d/.test(x) && key(x).length === key(K[i - 1]).length && apart(key(x), key(K[i - 1]), 1) === 1) || K.length < 3 || K.some(x => /[A-Za-z]\.[a-z]|[^\p{L}\p{M}\d\s,./#()&'’:+-]/u.test(x))) ask = true; }
  if (t.length > 14 && t.length < 260 && t.split(' ').length >= 4) out.address = t; if (ask) out.ask = true; return out;
}
/* The square code and the printed words together: the code spells every word right, and the print says which of them belong to the address.
   Q: {parts: [[kind, text]], pc}. seen: what the print says, or ''. */
export function exactHome(Q, seen = '') {
  const s = key(seen), has = t => { const k = key(t); if (!k) return false; if (s.includes(k)) return true; const w = String(t).split(/[\s,]+/).map(key).filter(x => x.length > 2), T = seen.split(/[\s,:-]+/).map(key); return w.length > 0 && w.filter(x => T.some(y => apart(x, y) <= (x.length > 6 ? 2 : 1))).length >= w.length * 0.6; }, main = Q.parts.filter(p => !['po', 'sub'].includes(p[0])), read = s.length > 12 && main.filter(p => has(p[1])).length >= Math.max(2, main.length * 0.7), L = [];
  for (const [k, t] of Q.parts) { if (L.some(x => key(x[1]) === key(t))) continue; if (['po', 'sub'].includes(k) && (L.some(x => alike(x[1], t) || key(x[1]).startsWith(key(t))) || (read && !has(t)))) continue; L.push([k, t]); } return L.map(x => x[1]);
}
