// Reads the list of who cleans which racks: a photo, a PDF, an Excel or CSV file, or words that were pasted. racks.js shows what came out, and a person saves it.
// It finds the name in each line, whatever the order of the columns, and matches it to the people of the store. A name that is not certain is asked, never guessed.
import { nearName, flat, near, codeOf, cellsOfPhoto } from './readshift.js';
import { readRacks, rackSpan, rackSort } from './rackplan.js';
import { boxWords } from './rosterfile.js';

const tidy = v => String(v ?? '').normalize('NFKC').replace(/[\u200b\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
const NAME = /\b(name|employee|staff|person|associate|packer|who)\b/i, RACK = /\b(racks?|bins?|assigned|area|zone|location|aisle|place|cleaning|duty|section)\b/i;
// Lines that stand around a list, and what a cell can hold besides names and racks.
const AROUND = /\b(total|date|dated|supervisor|in ?-?charge|manager|notice|note|must|report|sign(ature|ed)?|prepared|approved|remarks?|roster|schedule|duty|shift|store|page|s\.? ?no|sr\.? ?no|sl\.? ?no|cleaning list|daily|weekly|monthly)\b/i;
const NONE = /^(-+|n\/?a|nil|none|no rack|off|w\/?o|week ?off|leave|absent|holiday|l|a)$/i, SIDE = /^(\d{1,4}[.)]?|\d{6,}|\+?\d[\d ]{8,}|\d{1,2}[/.-]\d{1,2}([/.-]\d{2,4})?|\d{1,2}([:.]\d\d)?\s*(am|pm)?\s*(-|to)\s*\d{1,2}([:.]\d\d)?\s*(am|pm)|(general|morning|evening|afternoon|night|first|second|third|late|early)( shift)?|packers?|pickers?|put ?-?away|returns?|return associate|si|shift ?-?incharge|done|yes|ok|pending|✓|✔)$/i;
const isSide = v => SIDE.test(v) || (!/\s/.test(v) && codeOf(v) !== null), hasRack = v => readRacks(v).racks.some(r => /\d$/.test(r)), wordy = v => /\p{L}{3}/u.test(v);
const serial = v => tidy(v).replace(/^\(?\d{1,3}\s*[.):\-–]\s*(?=\p{L})/u, '').replace(/^\d{1,3}\s+(?=\p{L}{2})/u, '');
// Where a rack begins in a line: "M2", "K-15", "Rack 4".
const START = /(^|[\s,:;|(-])((?:rack|bin|bulk|shelf|aisle|row|bay|zone|chiller|freezer|cage)s?\s*[-#]?\s*\d{1,3}|[A-Za-z]{1,2}\s?-?\s?\d{1,3})(?![A-Za-z0-9])/i;

/* A name: {id, name, sure}. id is '' when nobody fits, or '-' when it was said before that this is nobody of the store. */
export function whoSaid(text, { list, who = {} }) {
  const t = serial(text).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{M}\p{N})]+$/gu, '').trim(), old = who[flat(t)]; if (old === '-') return { id: '-', name: t, sure: true, k: 1 }; const s = old && list.find(x => x.id === old); if (s) return { id: s.id, name: t, sure: true, k: 1 };
  const m = t ? nearName(list, t) : {}; if (m.s) return { id: m.s.id, name: t, sure: !!m.sure, k: m.k || 0.9 }; return { id: '', name: t, sure: false, k: 0, ...(m.guess ? { guess: m.guess.id } : {}) };
}
// "Abhi, Amar & Rabi" in one box: all of them, when every one is known.
function several(text, opt) { const P = serial(text).split(/\s*(?:,|\/|&|\+|\band\b)\s*/i).filter(x => /\p{L}{2}/u.test(x)); if (P.length < 2 || P.length > 8) return null; const W = P.map(p => whoSaid(p, opt)); return W.every(w => w.id && w.id !== '-') && new Set(W.map(w => w.id)).size === W.length ? W : null; }
// One line with everything in it: "1. Abhi Kumar - M2 to M10", or the racks first. The best place to cut it is where a known name ends.
function cut(line, opt) {
  const t = serial(line), W = t.split(' '), at = t.search(START); let best = null;
  const take = (a, b, plus = 0) => { const n = a.replace(/[\s:;,|–-]+$/, '').replace(/^[\s:;,|–-]+/, ''), r = b.replace(/^[\s:;,|–-]+/, ''); if (!wordy(n) || !tidy(r)) return; const w = whoSaid(n, opt), R = readRacks(r), num = R.racks.some(x => /\d$/.test(x)); if (!w.id || !R.racks.length || (!num && AROUND.test(r))) return; const s = opt.list.find(x => x.id === w.id), v = (w.sure ? 1 : 0) + (s ? near(flat(n), flat(s.name)) * 1.5 : 1.5) + (R.odd ? 0 : 0.2) + (num ? 0.3 : 0) + plus; if (!best || v > best.v) best = { v, who: w, text: r }; };
  for (let i = 1; i < W.length && i < 9; i++) take(W.slice(0, i).join(' '), W.slice(i).join(' ')); for (let i = Math.max(1, W.length - 6); i < W.length; i++) take(W.slice(i).join(' '), W.slice(0, i).join(' '), -0.1);
  if (best) return best; const s = t.match(/^(.{3,60}?)\s*(?:[:=|–]|\s-\s|->)\s*(.+)$/), n = at > 2 ? [t.slice(0, at), t.slice(at)] : s ? [s[1], s[2]] : null; if (!n || !wordy(n[0]) || AROUND.test(n[0]) || !readRacks(n[1]).racks.length) return null; return { who: whoSaid(n[0], opt), text: tidy(n[1].replace(/^[\s:;,|–-]+/, '')) };
}
/* rows: lines of boxes, each box a text. opt: {list: the people of the store, who: names that were answered before}.
   Gives a line for each person: {id, name, sure, guess, r: [racks], text, odd, line}. */
export function rackRows(rows, opt) {
  const R = rows.map(r => r.map(tidy)), out = []; let head = null, last = null;
  const score = (r, c) => { const v = serial(r[c] || ''); if (!wordy(v) || isSide(v)) return 0; const w = whoSaid(v, opt); return w.id ? w.k + (w.sure ? 0.5 : 0) : several(v, opt) ? 1.2 : 0; };
  // The names stand in the column where most of them are known.
  const wide = Math.max(0, ...R.map(r => r.length)), sums = Array.from({ length: wide }, (_, c) => R.reduce((n, r) => n + score(r, c), 0)), known = sums.length ? sums.indexOf(Math.max(...sums)) : -1;
  const add = (w, text, line, odd = false) => { const none = NONE.test(tidy(text)), x = none ? { racks: [], odd: false } : readRacks(text); if (w.id === '-') { last = null; return; } last = { ...w, r: x.racks, text: tidy(text), odd: odd || x.odd || (!x.racks.length && !none), line }; out.push(last); };
  for (const [line, r] of R.entries()) {
    const F = r.map((v, c) => [v, c]).filter(x => x[0]); if (!F.length) continue; const all = F.map(x => x[0]).join(' ');
    if (F.length > 1 && F.some(x => NAME.test(x[0]) && !whoSaid(x[0], opt).id) && F.some(x => RACK.test(x[0]) && !NAME.test(x[0]))) { const n = F.find(x => NAME.test(x[0]) && !whoSaid(x[0], opt).id)[1], q = F.filter(x => RACK.test(x[0]) && x[1] !== n && !NAME.test(x[0])).map(x => x[1]); head = { n, q }; last = null; continue; }
    if (F.length === 1 || (F.length === 2 && isSide(F[0][0]))) {
      const v = F[F.length - 1][0], one = cut(v, opt); if (one && (one.who.id || !AROUND.test(v))) { add(one.who, one.text, line); continue; }
      // Only racks: the line above went on. Only a name of the store: the racks are missing or stand below.
      const racks = hasRack(v) && !AROUND.test(v), w = whoSaid(v, opt); if (w.id && w.sure && !racks && !AROUND.test(v)) { add(w, '', line); continue; } if (racks && last && line - last.line < 3) { const x = readRacks(v); last.r = rackSort([...new Set([...last.r, ...x.racks])]); last.text = tidy(`${last.text}, ${v}`); last.odd = last.odd || x.odd || !!last.text.match(/^,/); last.line = line; if (last.text.startsWith(', ')) { last.text = last.text.slice(2); last.odd = x.odd; } } continue;
    }
    // Which box is the name: under the heading or in the column of names, else the box that fits somebody best.
    const S = F.map(x => [score(r, x[1]) + (x[1] === known && sums[known] > 0 ? 0.3 : 0) + (head && x[1] === head.n ? 0.3 : 0), x[1]]).filter(x => x[0] > 0.6).sort((a, b) => b[0] - a[0]), c = S.length ? S[0][1] : head && r[head.n] ? head.n : known >= 0 && sums[known] > 0 && r[known] ? known : F.find(x => wordy(serial(x[0])) && !isSide(x[0]) && !hasRack(x[0]))?.[1];
    const rest = F.filter(x => x[1] !== c && !isSide(x[0])), under = head && head.q.length ? rest.filter(x => head.q.includes(x[1])) : [], q = under.length ? under : rest.filter(x => !(head && x[1] < head.n)), text = q.map(x => x[0]).join(', ');
    if (c === undefined || !wordy(serial(r[c]))) { if (hasRack(text || all) && last && !AROUND.test(all)) { const x = readRacks(text || all); last.r = rackSort([...new Set([...last.r, ...x.racks])]); last.text = tidy(`${last.text}, ${text || all}`).replace(/^, /, ''); last.odd = last.odd || x.odd; last.line = line; } continue; }
    const many = several(r[c], opt); if (many) { for (const w of many) add(w, text, line); continue; } const w = whoSaid(r[c], opt);
    if (!w.id && !w.guess && (AROUND.test(all) || !text || !(hasRack(text) || head))) continue; if (!text) { const one = cut(r[c], opt); if (one) { add(one.who, one.text, line); continue; } if (AROUND.test(all)) continue; } add(w, text, line);
  }
  return join(out);
}
// One line for each person: more racks further down are added. When two lines fit the same person, the better one keeps the name.
function join(L) {
  const out = []; for (const x of L) { const o = x.id && out.find(y => y.id === x.id); if (!o) { out.push({ ...x }); continue; } if (flat(o.name) === flat(x.name) || near(flat(o.name), flat(x.name)) > 0.9) { if (x.r.length) { o.r = rackSort([...new Set([...o.r, ...x.r])]); o.text = [o.text, x.text].filter(Boolean).join(', '); o.odd = x.odd || (o.odd && o.r.length > x.r.length); } continue; } const worse = x.k > o.k ? o : x; if (worse === o) { const was = o.id; out.push({ ...x }); o.guess = was; o.id = ''; o.sure = false; } else out.push({ ...x, id: '', guess: x.id, sure: false }); }
  return out;
}
// What one reading of a box in a photo can mean: [[racks, how clear]]. A capital I or J often looks like 1, | or ), and TO like T0 or 70, so "1270 114" is most likely I2 to I14.
const SIGN = '1|!\\[\\](){}/\\\\';
function side(v) {
  let m; if (/^[NH]$/.test(v)) return [['?', 1, 0.5]]; if ((m = v.match(/^[NH](\d)$/))) return [[v[0], +m[1], 1], ['?', 10 + +m[1], 0.5]]; if ((m = v.match(/^([A-Z])-?(\d{1,2})$/))) return [[m[1], +m[2], 1]]; const o = [];   // I and 1 close together look like an N
  if ((m = v.match(new RegExp(`^[${SIGN}]-?(\\d{1,2})$`)))) o.push(['?', +m[1], 0.9]); if ((m = v.match(/^[OQ](\d{1,2})$/))) o.push(['?', +m[1], 0.6]); if (/^\d{1,2}$/.test(v)) o.push(['', +v, v.length > 1 ? 0.6 : 0.3]); if (v === '1') o.push(['?', 1, 0.6]); return o;
}
export function boxSays(text) {
  const t = tidy(text), c = t.toUpperCase().replace(/[‐-―−]/g, '-').replace(/\s+/g, ''), O = new Map(); if (!c) return [];
  if (c.length < 14 && !/,/.test(c)) for (const m of c.matchAll(/T[O0Q]|7[O0Q]|-/g)) for (const [p, a, x] of side(c.slice(0, m.index).replace(/-$/, ''))) for (const [q, b, y] of side(c.slice(m.index + m[0].length).replace(/^-/, ''))) {
    if (!p) continue; const k = /[A-Z]/.test(p) ? p : /[A-Z]/.test(q) ? q : 'I', w = x * y * (p !== q && /[A-Z]/.test(q) && (/[A-Z]/.test(p) || /[NH]/.test(q)) ? 0.15 : 1) * (a > b ? 0.15 : a === b ? 0.3 : 1), [lo, hi] = a > b ? [b, a] : [a, b]; if (hi - lo > 59) continue; const r = Array.from({ length: hi - lo + 1 }, (_, i) => `${k}${lo + i}`), s = rackSpan(r); if (!O.has(s) || O.get(s)[1] < w) O.set(s, [r, w]);
  }
  if (O.size) return [...O.values()]; const x = readRacks(t); if (!x.racks.length) return [];
  // "nToN3" was meant to be a range, but its letters are lost. It counts only when nothing better was read.
  const lost = /^[^,]{1,3}T[O0Q][^,]{1,4}$/.test(c) || (/\d/.test(t) && !x.racks.some(r => /^[A-Za-z ]+\d+$/.test(r))); return [[x.racks, lost ? 0.05 : x.odd ? 0.5 : 1]];
}
// Several readings of one photo: what most of them say. What is still not clear is shown, to look at once.
export function agree(L) {
  const T = L.filter(x => x && x.length); if (!T.length) return []; const base = [...T].sort((a, b) => b.filter(p => p.id && p.r.length).length - a.filter(p => p.id && p.r.length).length)[0], P = [];
  for (const t of [base, ...T.filter(x => x !== base)]) for (const p of t) { const o = P.find(x => (p.id && x.some(y => y.id === p.id)) || ((!p.id || x.every(y => !y.id)) && x.some(y => near(flat(y.name), flat(p.name)) >= 0.72))); if (o) o.push(p); else P.push([p]); }
  return P.map(X => {
    const id = X.find(p => p.id && p.sure) || X.find(p => p.id) || X.find(p => p.guess) || X[0], N = new Map(), same = !!id.id || X.filter(p => flat(p.name) === flat(id.name)).length > 1;
    for (const p of X) for (const [r, w] of boxSays(p.text)) { const k = rackSpan(r), o = N.get(k) || { n: 0, best: 0, r, text: p.text }; o.n += w; if (w > o.best) { o.best = w; o.text = p.text; } N.set(k, o); }
    const [a, b] = [...N.values()].sort((x, y) => y.n - x.n); if (!a) return { ...id, r: [], text: '', odd: !X.every(p => NONE.test(p.text)), seen: X.length, same }; return { ...id, r: rackSort(a.r), text: a.text, odd: !(a.n >= 1.5 && (!b || a.n > b.n * 1.7)), seen: X.length, same };
  }).filter(p => p.id || (p.r.length && (T.length < 3 || p.seen > 1)));
}
const clear = p => p.same && p.r.length > 0 && !p.odd, settled = L => L.length > 0 && L.every(clear), ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-,&/ ', CLOSER = [{ tall: 90, sharp: 0.5 }, { tall: 80, sharp: 0, letters: ABC }, { tall: 56, sharp: 1, gap: 1, letters: ABC }, { tall: 64, blur: true, turns: 20 }];
/* img: the drawn picture. io.read: readCanvas, io.words: photoWords of this picture. First box by box, then by where the words stand.
   Gives the lines of rackRows. pic() draws the line as it is in the photo. */
export async function rackPhoto(img, opt, io, step = () => {}) {
  const net = e => { if (e && e.kind) throw e; console.warn(e); return null; }; let boxes = [], pic = null, open = new Set();
  try {
    for await (const [n, T, first, cut] of boxWords(img, io.read, p => step(p * 0.7), { more: CLOSER, want: r => open.has(r) })) {
      const most = Math.max(...T.flat().map(c => c.length)), V = Array.from({ length: most }, (_, i) => rackRows(T.map(r => r.map(c => c[i] ?? c[0] ?? '')), opt).filter(p => i < first || open.has(p.line))); boxes = agree(V); pic = cut; if (n && settled(boxes)) break; if (n === 1 && !boxes.some(p => p.id)) break; open = new Set(boxes.filter(p => !clear(p)).map(p => p.line));
    }
  } catch (e) { net(e); } const done = L => L.map(p => (pic && p.box ? { ...p, pic: () => pic(p.line) } : p)); for (const p of boxes) p.box = true; const good = boxes.filter(p => p.id && p.r.length).length; if (good && settled(boxes)) return done(boxes);
  const V = []; for (const [i, o] of [{ wide: 1900, mode: '4' }, { wide: 1700, plain: true }, { wide: 2100 }, { wide: 1400, plain: true }].entries()) { const w = await io.words(o, p => step(0.7 + (i + p) * 0.075)).catch(net); if (!w) continue; V.push(rackRows(cellsOfPhoto(w).map(r => r.cells.map(c => c.t)), opt)); if ((V.length > 1 && settled(agree(V))) || (boxes.length && V.length > 1)) break; }
  const words = agree(V); if (!boxes.length) return words; if (!words.length) return done(boxes);
  // What the boxes left open is taken from the words of the page.
  for (const p of words) { if (!p.id || !p.r.length) continue; const o = boxes.find(x => x.id === p.id); if (!o) { const e = boxes.find(x => !x.id && (x.guess === p.id || near(flat(x.name), flat(p.name)) > 0.7)); if (e) Object.assign(e, { id: p.id, sure: p.sure, r: e.r.length ? e.r : p.r }); else if (good < 3) boxes.push(p); } else if (!o.r.length) Object.assign(o, { r: p.r, text: p.text, odd: true }); else if (o.odd && rackSpan(o.r) === rackSpan(p.r)) o.odd = false; } return done(boxes);
}
// Words that were pasted: every line, with its boxes when it was copied from a table.
export const rackText = (text, opt) => rackRows(String(text || '').split(/\r?\n/).map(l => l.split(/\t|\s*\|\s*| {3,}/).filter((x, i, a) => x.trim() || a.length > 1)), opt);
// A file with tables. Every page or sheet is read, a person's racks from all of them are put together.
export const rackTables = (tables, opt) => join(tables.flatMap(rows => rackRows(rows.map(r => r.map(v => (v instanceof Date ? '' : String(v ?? '')))), opt)));
