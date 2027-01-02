// Reads Zepto's reports from a photo, a screenshot, Excel, CSV or PDF:
//  - the packer report of one shift: Packer, Shift (how much of the shift was used, in %), IPP, Defect (%)
//  - the packer report of the whole store, once a day: Packer, IPP, Orders. `whole` is set on it
//  - the putaway report, of a shift or of the whole store: user, Sum of transactionQty, with a Grand Total at the end
// grid.js finds the boxes of the table. Every number is read three times or more. Then it is checked against what the report itself says:
// the putaway numbers must add up to the Grand Total, both lists run from the highest number to the lowest, and Zepto colours every number by its size.
// What does not agree is marked for a person to look at. Nothing is guessed, and nothing leaves the phone.
import { pixels, straighten, findGrid, softness, sheetOf, ground } from './grid.js';
import { nearName, near, flat } from './readshift.js';

const abc = v => String(v ?? '').toLowerCase().replace(/[^a-z]/g, ''), low = v => String(v ?? '').toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
const has = v => v !== null && v !== undefined, blank = v => v === null || v === undefined || String(v).trim() === '', r2 = n => Math.round(n * 100) / 100;

/* ---------- headings ---------- */
export function headKind(t) {
  const x = abc(t); if (!x || x.length > 40) return '';
  // A photo takes 1 for I, 0 for O, 5 for S and a small l for a capital I: "1PP" is IPP, "0rders" is Orders, "ltems" is Items.
  // Those are read again with the letters they stand for, so a column is not lost because of one such letter.
  const y = String(t ?? '').toLowerCase().replace(/[^a-z0-9]/g, '').replace(/1/g, 'l').replace(/0/g, 'o').replace(/5/g, 's'), z = y.replace(/l/g, 'i'), W = [x, y, z], any = re => W.some(s => re.test(s));
  if (/transactionqty|transactionquantity|^sumof.*(qty|quantity|units?)$|^put(ter|away)?(qty|quantity|units?|done)$|^putaway$|^(qty|quantity|units?)$/.test(x) || near(x, 'sumoftransactionqty') > 0.72 || near(x, 'transactionqty') > 0.76) return 'units';
  if (any(/^[il]?pp[a-z]{0,4}$|^avgipp|^ippavg|itemsper(hour|packer|person)/)) return 'ipp';   // the I is often lost or read as 1: "PP H" is IPP
  if (any(/^(no|number|count|total|sum)?(of)?orders?(packed|picked|done|count|qty)?$/) || (any(/^orders?[a-z]{0,4}$/) && !any(/^orders?(date|day|time|id|no|name|wise|hour|item)s?$/)) || (x.length > 4 && x.length < 9 && near(x, 'orders') >= 0.8)) return 'orders';
  if (/^shift(util\w*|usage|used|pct|percent\w*)?$|utili[sz]ation|^util$/.test(x) || (x.length > 3 && x.length < 8 && near(x, 'shift') >= 0.8)) return 'util';
  if (/^defects?(pct|percent\w*|rate)?$/.test(x) || (x.length > 4 && x.length < 9 && near(x, 'defect') >= 0.8)) return 'defPct';
  if (any(/^(report|shift|work|entry)?date$|^day$|^dateofreport$/) || (x.length > 2 && x.length < 7 && near(x, 'date') >= 0.8)) return 'date';
  if (any(/^(hours?|hrs?)(worked|work|put|done)?$|^(worked|total)hours?$|^hoursworked$|^hours$/) || near(x, 'hoursworked') >= 0.8) return 'hours';
  if (any(/^(total|sum|no|number)?o?f?items?(packed|picked|done|count|total)?$/) || (x.length > 3 && x.length < 9 && near(x, 'items') >= 0.85)) return 'items';
  if (/^(packer|picker|putter|putawayuser|user|staff|associate|employee|person|rowlabels)(name)?$|^name$|^fullname$/.test(x) || (x.length > 3 && x.length < 9 && (near(x, 'packer') >= 0.8 || near(x, 'user') >= 0.75))) return 'name';
  return '';
}
// perf: Zepto's packer performance by date — Packer, Date, Hours Worked, Orders, Items, IPP. IPP is Items ÷ Hours Worked.
const KEYS = { packer: ['util', 'ipp', 'defPct', 'orders'], putaway: ['units'], perf: ['hours', 'orders', 'items', 'ipp'] }, COUNT = ['units', 'orders', 'items'], DEC = ['ipp', 'hours'], PCT = ['util', 'defPct'], isTotal = t => /^(grand)?totai?l?$/.test(abc(t)) || (abc(t).length > 6 && near(abc(t), 'grandtotal') > 0.75);
// Orders alone, or orders with defects, are in lists that someone typed. IPP or Shift % makes it Zepto's.
const kindBy = K => (K.includes('hours') && (K.includes('items') || K.includes('orders')) ? 'perf' : KEYS.packer.filter(k => K.includes(k)).length > 1 && (K.includes('ipp') || K.includes('util')) ? 'packer' : K.includes('units') ? 'putaway' : ''), isWhole = at => at.orders !== undefined && at.util === undefined && at.defPct === undefined && at.hours === undefined;
/* "28 Dec 2026", "28/12/2026", "2026-12-28", "Dec 28, 2026" → '2026-12-28'. '' when it is not a day. */
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function dateISO(t) {
  const T = String(t ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean); if (T.length < 3) return '';
  const mon = w => MON.indexOf(String(w).replace(/0/g, 'o').replace(/1/g, 'l').slice(0, 3));
  let y = 0, m = -1, d = 0;
  if (/^\d{4}$/.test(T[0]) && /^\d{1,2}$/.test(T[1]) && /^\d{1,2}$/.test(T[2])) { y = +T[0]; m = +T[1] - 1; d = +T[2]; }
  else if (/^\d{1,2}$/.test(T[0]) && mon(T[1]) >= 0 && /^\d{2,4}$/.test(T[2])) { d = +T[0]; m = mon(T[1]); y = +T[2]; }
  else if (mon(T[0]) >= 0 && /^\d{1,2}$/.test(T[1]) && /^\d{4}$/.test(T[2])) { m = mon(T[0]); d = +T[1]; y = +T[2]; }
  else if (/^\d{1,2}$/.test(T[0]) && /^\d{1,2}$/.test(T[1]) && /^\d{2,4}$/.test(T[2])) { d = +T[0]; m = +T[1] - 1; y = +T[2]; }
  else return '';
  if (y < 100) y += 2000; if (y < 2000 || y > 2100 || m < 0 || m > 11 || d < 1 || d > 31) return '';
  const x = new Date(Date.UTC(y, m, d)); if (x.getUTCMonth() !== m || x.getUTCDate() !== d) return '';
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/* ---------- Excel, CSV and PDF ----------
   Gives every one of these tables that is in the rows, also when two stand side by side or one under the other. */
export function zeptoTables(rows) {
  const out = [], R = rows.map(r => (r || []).map(c => (blank(c) ? '' : c)));
  R.forEach((r, i) => {
    const K = r.map(c => (typeof c === 'number' ? '' : headKind(c))), names = K.map((k, j) => (k === 'name' ? j : -1)).filter(j => j >= 0);
    names.forEach((n, x) => {
      const end = names[x + 1] ?? r.length, at = {}; for (let j = n + 1; j < end; j++) if (K[j] && K[j] !== 'name' && at[K[j]] === undefined) at[K[j]] = j; const kind = kindBy(Object.keys(at)); if (!kind || (kind !== 'perf' && at.orders !== undefined && at.util === undefined && r.some(c => /^items?(packed|picked)?$/.test(abc(c))))) return;   // a list with items is not Zepto's, unless it is the packer performance
      const T = { kind, rows: [], total: null, ...(kind === 'packer' && isWhole(at) ? { whole: true } : {}) }, by = new Map(); let gap = 0;
      for (const b of R.slice(i + 1)) {
        const nm = String(b[n] ?? '').trim(), any = KEYS[kind].some(k => at[k] !== undefined && !blank(b[at[k]])); if (!nm && !any) { if (++gap > 2) break; continue; } gap = 0; if (headKind(nm) === 'name') break;
        if (isTotal(nm)) { if (kind === 'putaway') T.total = number(b[at.units]); break; } if (!nm || !/\p{L}/u.test(nm)) continue;
        // One line for each stock movement, not added up yet: the lines of a person are added.
        const v = Object.fromEntries(KEYS[kind].filter(k => at[k] !== undefined && !blank(b[at[k]])).map(k => [k, b[at[k]]])), old = by.get(low(nm)); if (old && kind === 'putaway') { old.v.units = num0(old.v.units) + num0(v.units); continue; } const row = { name: nm, names: [nm], v, odd: [], ...(at.date !== undefined && !blank(b[at.date]) ? { d: String(b[at.date]).trim() } : {}) }; by.set(low(nm), row); T.rows.push(row);
      }
      if (!T.rows.length) return;
      // A percent in Excel is 0.36 for 36%. When no number of the column is above 1, that is what it is.
      if (kind === 'packer') { const S = T.rows.flatMap(p => ['util', 'defPct'].map(k => p.v[k])).filter(v => typeof v === 'number'), part = S.length > 0 && Math.max(...S) <= 1; for (const p of T.rows) for (const k of ['util', 'defPct']) if (part && typeof p.v[k] === 'number') p.v[k] = r2(p.v[k] * 100); }
      for (const p of T.rows) for (const k in p.v) { const q = number(p.v[k]), over = k === 'ipp' ? 5000 : k === 'hours' ? 24 : PCT.includes(k) ? 100 : 1e6; if (q === null || q > over) { delete p.v[k]; p.odd.push(k); } else p.v[k] = COUNT.includes(k) ? Math.round(q) : r2(q); }
      out.push(proof(T, false));
    });
  }); return out;
}
const number = v => { if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? v : null; const t = String(v ?? '').replace(/[,\s%]/g, ''); return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null; }, num0 = v => number(v) || 0;
// What the report says about itself.
function proof(T, photo) {
  const L = T.rows; if (T.kind === 'putaway') { T.sum = L.reduce((s, p) => s + (p.v.units || 0), 0); T.ok = has(T.total) && T.sum === T.total && L.every(p => p.v.units !== undefined); }
  // IPP is Items ÷ Hours Worked, to one decimal. A row that does not fit was read wrong in one of the three, and is looked at.
  if (T.kind === 'perf') { let bad = 0; for (const p of L) { const { hours, items, ipp } = p.v; if (!has(hours) || !has(items) || !has(ipp)) { bad++; continue; } if (hours > 0 && Math.abs(Math.round((items / hours) * 10) / 10 - ipp) <= 0.051) { if (photo) p.odd = p.odd.filter(q => q !== 'hours' && q !== 'items' && q !== 'ipp'); continue; }   // the three agree, so they are right
      bad++; if (photo) for (const q of ['hours', 'items', 'ipp']) if (p.v[q] !== undefined && !p.odd.includes(q)) p.odd.push(q); } T.ok = L.length > 0 && bad === 0; }
  const k = T.kind === 'putaway' ? 'units' : 'ipp', V = L.map(p => p.v[k]), up = V.filter((v, i) => i && v !== undefined && V[i - 1] !== undefined && v > V[i - 1]).length; T.sorted = V.length > 3 && up <= Math.max(1, Math.floor(V.length * 0.15));
  // One number that breaks a list from high to low was probably read wrong.
  if (photo && T.sorted && !T.ok) V.forEach((v, i) => { if (v === undefined) return; const a = V[i - 1], b = V[i + 1]; if ((a !== undefined && v > a && (b === undefined || b <= a)) || (b !== undefined && v < b && (a === undefined || b <= a))) if (!L[i].odd.includes(k)) L[i].odd.push(k); });
  // The numbers do not add up to the Grand Total, so at least one of them is wrong: every one has to be looked at.
  if (photo && T.kind === 'putaway' && has(T.total) && !T.ok) for (const p of L) if (p.v.units !== undefined && !p.odd.includes('units')) p.odd.push('units');
  return T;
}

/* ---------- a photo or screenshot ---------- */
const WAYS = [{ tall: 64, sharp: 0.8 }, { tall: 48, sharp: 0.5 }, { tall: 80, sharp: 0.3 }, { tall: 56, sharp: 1.3 }, { tall: 40, sharp: 0 }];
const MORE = [{ tall: 40, sharp: 0 }, { tall: 100, sharp: 0 }, { tall: 40, sharp: 0.5 }, { tall: 72, sharp: 0.3 }, { tall: 40, sharp: 0.9 }, { tall: 120, sharp: 0.5 }];
const softWays = sf => [{ tall: 64, blur: sf, turns: 14 }, { tall: 56, sharp: 1.2 }, { tall: 64, blur: sf, turns: 30 }, { tall: 48, blur: sf, turns: 22 }, { tall: 80, sharp: 0.8 }];
/* read(canvas, step, {letters}) gives lines of words with their places. Gives one table, or null when the picture has none of the two. */
export async function zeptoPhoto(img, read, step = () => {}) {
  // A small picture whose table or headings were not seen is drawn larger and tried again.
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height; for (const k of w < 1000 ? [1, 2, 3] : [1]) { const r = await onePhoto(k > 1 ? larger(img, k) : img, read, step); if (r) return r; }
  for (const a of w > h * 1.1 || h > w * 1.1 ? [90, -90] : []) { const c = document.createElement('canvas'), k = Math.min(1, 2600 / Math.max(w, h)); c.width = Math.round(h * k); c.height = Math.round(w * k); const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.rotate((a * Math.PI) / 180); g.drawImage(img, (-w * k) / 2, (-h * k) / 2, w * k, h * k); const q = await onePhoto(c, read, step); if (q) return q; }
  return null;
}
const larger = (img, k) => { const c = document.createElement('canvas'); c.width = (img.naturalWidth || img.width) * k; c.height = (img.naturalHeight || img.height) * k; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); return c; };
async function onePhoto(img, read, step) {
  const px0 = pixels(img); let S = null, g = null; for (const dark of [false, true]) { const s = straighten(px0, dark), q = s && findGrid(s, true); if (q && q.cols.length >= 3 && q.rows.length >= 4 && (!g || q.cols.length * q.rows.length > g.cols.length * g.rows.length * 1.5)) { S = s; g = q; } } if (!g) return null; g = trueLines(S, g);
  const { px } = S; { const z = g.rows, i = z.length - 1, last = z[i] - z[i - 1]; if (last > g.pitch * 0.6 && last < g.pitch * 0.95) z[i] = Math.min(px.h - 1, z[i - 1] + g.pitch); }   // the edge of the picture hides the last line
  const sf = softness(S, g), soft = Math.max(sf.sx, sf.sy), dull = soft >= 0.9, ways = dull ? softWays(sf) : WAYS, nc = g.cols.length - 1, nr = g.rows.length - 1, mx = Math.min(6, sf.sx * 1.2), my = Math.min(4, sf.sy * 0.6);
  const box = (r, c) => { const y0 = g.rows[r], y1 = g.rows[r + 1], q = Math.max(1.6, (y1 - y0) * 0.07); return [g.cols[c] + q * 1.2 + mx, y0 + q + my, g.cols[c + 1] - q * 1.2 - mx, y1 - q - my]; };
  // Looks that do not wait for one another are given out together: a phone that is strong enough reads two at a time.
  let done = 0, all = 9, far = 0; const lines = async (B, way, o = {}) => { if (!B.length) return []; const s = sheetOf(px, B, way), L = await read(s.canvas, p => step((far = Math.max(far, Math.min(0.99, (done + p) / all)))), o); done++; return s.at.map(([a, b]) => L.filter(l => l.length && (l[0].y0 + l[0].y1) / 2 >= a - 4 && (l[0].y0 + l[0].y1) / 2 <= b + 4).flat().sort((p, q) => p.x0 - q.x0).map(x => x.t).join(' ').replace(/\s+/g, ' ').trim()); };

  /* The headings are in one of the first rows. */
  const top = Math.min(nr - 1, g.head + 3), H = []; for (let r = 0; r < top; r++) for (let c = 0; c < nc; c++) H.push([r, c]); let hr = -1, at = {};
  for (const way of [ways[1], ways[0]]) { const ht = await lines(H.map(([r, c]) => box(r, c)), way); for (let r = 0; r < top; r++) { const q = {}; H.forEach(([a, c], i) => { if (a === r) { const k = headKind(ht[i]); if (k && q[k] === undefined) q[k] = c; } }); if (kindBy(Object.keys(q)) && Object.keys(q).length > Object.keys(at).length) { at = q; hr = r; } } if (kindBy(Object.keys(at)) && at.name !== undefined && (at.units !== undefined || Object.keys(at).length > 3)) break; }
  let kind = kindBy(Object.keys(at));
  // The packer report always has the same order: Packer, Shift, IPP, Defect. One heading that was not read is filled in from its place.
  if (kind === 'packer' && !isWhole(at)) { const O = ['name', 'util', 'ipp', 'defPct'], base = O.map((k, i) => (at[k] === undefined ? null : at[k] - i)).filter(v => v !== null); if (base.length > 1 && base.every(v => v === base[0]) && base[0] >= 0 && base[0] + 3 < nc) O.forEach((k, i) => { at[k] ??= base[0] + i; }); }
  let mustAdd = false, mustSort = false; const body = from => Array.from({ length: nr }, (_, i) => i).slice(from).filter(r => g.rows[r + 1] - g.rows[r] > g.pitch * 0.45);
  // The headings were cut off or not clear: the packer report is known by its shape, two columns with % and one without between them.
  if (!kind || at.name === undefined) {
    const B = body(hr >= 0 ? hr + 1 : g.head).slice(0, 6), P = []; for (let c = 0; c < Math.min(nc, 6); c++) for (const r of B) P.push([c, box(r, c)]); const t = await lines(P.map(p => p[1]), ways[0]), K = Array.from({ length: Math.min(nc, 6) }, (_, c) => { const L = t.filter((_, i) => P[i][0] === c), n = re => L.filter(x => re.test(x)).length; return n(/^\d[\d.,]*\s*%$/) >= L.length * 0.6 ? '%' : n(/^\d[\d,]*$/) >= L.length * 0.6 ? '9' : n(/\p{L}{3}/u) >= L.length * 0.6 ? 'a' : ''; });
    const s = K.join(''), i = K.length === nc ? s.indexOf('a%9%') : -1; if (!kind && nc === 2 && s === 'a9') { kind = 'putaway'; at = { name: 0, units: 1 }; mustAdd = true; } else if (i >= 0) { kind = 'packer'; at = { name: i, util: i + 1, ipp: i + 2, defPct: i + 3 }; } else if (!kind && nc === 3 && s === 'a99' && (at.ipp ?? 1) === 1 && (at.orders ?? 2) === 2) { mustSort = at.ipp === undefined && at.orders === undefined; kind = 'packer'; at = { name: 0, ipp: 1, orders: 2 }; } else if (kind === 'putaway' && at.units > 0 && K[at.units - 1] === 'a') at.name = at.units - 1; else if (kind === 'packer' && K.includes('a')) at.name = K.indexOf('a'); else return null;
  }
  const keys = KEYS[kind].filter(k => at[k] !== undefined), rowsAt = body(hr >= 0 ? hr + 1 : g.head); all = 3 + 2 + keys.length * 3;

  /* Names twice, numbers three times. Then only what is not clear, in more ways. */
  const NB = rowsAt.map(r => box(r, at.name)), names = (await Promise.all(ways.slice(0, 2).map(way => lines(NB, way)))).map(L => L.map(clean));
  // The day of each line, when this is the packer performance by date (Packer, Date, Hours Worked, Orders, Items, IPP).
  const DB = kind === 'perf' && at.date !== undefined ? rowsAt.map(r => box(r, at.date)) : null;
  const dates = DB ? (await Promise.all(ways.slice(0, 2).map(way => lines(DB, way)))).map(L => L.map(x => String(x || '').replace(/[^A-Za-z0-9/\-., ]/g, ' ').replace(/\s+/g, ' ').trim())) : null;
  const cut = rowsAt.map((r, i) => full(px, [g.cols[at.name], g.rows[r], g.cols[at.name + 1], g.rows[r + 1]]) && (names[0][i] || '').length > 8), T = { kind, rows: [], total: null, soft, ...(kind === 'packer' && isWhole(at) ? { whole: true } : {}) };
  const V = {}, shade = {}; for (const k of keys) { const pct = PCT.includes(k), dec = DEC.includes(k), B = rowsAt.map(r => box(r, at[k])), o = { letters: pct ? '0123456789.%' : dec ? '0123456789,.' : '0123456789,' }, one = v => cell(v, pct ? 'pct' : dec ? 'dec' : 'int'); V[k] = rowsAt.map(() => []); for (const L of await Promise.all(ways.slice(0, 3).map(way => lines(B, way, o)))) L.forEach((t, i) => V[k][i].push(one(t)));
    for (const [n, way] of [...ways.slice(3), ways[0], ways[1]].entries()) { const left = rowsAt.map((_, i) => i).filter(i => !sure(V[k][i])); if (!left.length) break; (await lines(left.map(i => B[i]), way, n > 1 ? {} : o)).forEach((t, j) => V[k][left[j]].push(one(t))); }
    // The colour behind a number says how high it is. One that does not fit its colour is read in more ways, and a reading that does fit is used.
    let S1 = shades(px, B, V[k]); if (S1) { for (const way of MORE) { const left = rowsAt.map((_, i) => i).filter(i => S1.at(i) !== null && !settled(V[k][i], S1.at(i), S1.off)); if (!left.length) break; (await lines(left.map(i => B[i]), way, o)).forEach((t, j) => V[k][left[j]].push(one(t))); }
      S1 = shades(px, B, V[k]) || S1; } rowsAt.forEach((_, i) => { const p = S1 ? S1.at(i) : null; if (p === null) { if (k === 'orders' && g.pitch < 15) shade[`${i}.${k}`] = false; return; }   // nothing else can check the orders, and in letters this small a digit gets lost
       const L = V[k][i], fit = L.filter(v => v !== null && Math.abs(v - p) <= S1.off(p)); shade[`${i}.${k}`] = fit.length ? settled(L, p, S1.off) : false; if (fit.length) V[k][i] = fit; }); }
  rowsAt.forEach((r, i) => {
    const N = names.map(L => L[i]), nm = N.find(x => abc(x).length > 1) || ''; if (N.some(isTotal)) { if (kind === 'putaway') { T.total = best(V.units[i]); T.totalFirm = firm(V.units[i]); } return; } const got = keys.map(k => best(V[k][i])); if (!nm && got.every(v => v === null)) return;
    T.rows.push({ at: r, name: nm, names: N.filter(Boolean), cut: cut[i], v: Object.fromEntries(keys.map((k, j) => [k, got[j]]).filter(x => x[1] !== null)), odd: keys.filter(k => !(shade[`${i}.${k}`] ?? sure(V[k][i]))), alt: V.units ? others(V.units[i]) : [], ...(dates ? { d: (dates.map(L => L[i]).find(x => dateISO(x)) || dates.map(L => L[i]).find(Boolean) || '') } : {}) });
  });
  if (T.rows.length < 2 || T.rows.filter(p => abc(p.name).length > 2).length < T.rows.length * 0.5) return null;
  // A last row that the edge of the picture cuts through is not used, and the person is told that the list may go on.
  if (kind === 'putaway') T.short = T.total === null; if (g.rows[nr] - g.rows[nr - 1] < g.pitch * 0.8 && T.total === null) { const z = T.rows[T.rows.length - 1]; T.short = true; if (z && z.at === nr - 1) T.rows.pop(); else T.short = kind === 'putaway'; }
  if (mustAdd && T.total === null) return null;   // two columns with no heading: only the Grand Total shows what they are
  if (kind === 'putaway') mend(T); step(1); proof(T, true); return mustSort && !T.sorted ? null : T;   // no heading at all: only the order of the list, from the highest IPP down, shows what it is
}
// Numbers that stand exactly under one another ("0.00%" in every row) can look like an upright line. A true line also goes through the empty strip above and below the words.
function trueLines({ px: { w, h }, g }, G) {
  const rows = G.rows.slice(Math.max(0, G.rows.indexOf(G.first))), at = x => { let n = 0, all = 0, sum = 0; for (let i = 1; i < rows.length; i++) { const a = rows[i - 1], p = rows[i] - a; for (const [q, e] of [[0.1, 0.2], [0.8, 0.9]]) { let v = 0, k = 0; for (let y = Math.round(a + p * q); y <= Math.round(a + p * e) && y < h; y++) { let top = 0; for (let d = -1; d <= 1; d++) { const X = x + d; if (X < 5 || X > w - 6) continue; const c = Math.min(g[y * w + X - 4], g[y * w + X + 4]) - g[y * w + X]; if (c > top) top = c; } v += top; k++; } if (!k) continue; v /= k; all++; sum += v; if (v > 7) n++; } } return { share: all ? n / all : 1, mean: all ? sum / all : 0 }; };
  const M = G.cols.map(at), most = Math.max(...M.map(m => m.mean)), cols = G.cols.filter((x, i) => i === 0 || i === G.cols.length - 1 || (M[i].share > 0.55 && M[i].mean > most * 0.3)); return cols.length >= 3 ? { ...G, cols } : G;
}
/* Excel colours each number between red, white and green, evenly by its size. So the colour of a box gives its number once more, apart from the reading: 48 cannot be 43.
   B: the boxes of one column, V: what was read in each. Gives {at(i): what the colour says, off(v): how far a number may be from it}, or null when the colours do not run like that. */
function shades({ w, d }, B, V) {
  const P = B.map(b => { const [r, g] = ground(d, w, ...b.map(Math.round)).c; return r < g ? (252 - r) / 153 : (g - 252) / 147; }), Q = P.map((p, i) => [p, best(V[i])]).filter(x => x[1] !== null), mid = L => [...L].sort((a, b) => a - b)[L.length >> 1];
  const side = up => {
    const L = Q.filter(([p]) => (up ? p > -0.015 : p < 0.015)), sl = []; if (L.length < 5 || Math.max(...L.map(x => x[0])) - Math.min(...L.map(x => x[0])) < 0.25) return null;
    for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) if (Math.abs(L[i][0] - L[j][0]) > 0.08) sl.push((L[i][1] - L[j][1]) / (L[i][0] - L[j][0])); if (sl.length < 6) return null;
    const m = mid(sl), a = mid(L.map(([p, v]) => v - m * p)), R = L.map(([p, v]) => Math.abs(v - a - m * p)), off = Math.max(6 * mid(R), Math.abs(m) * 0.022); return !m || off > Math.abs(m) * 0.1 || R.filter(x => x <= off).length < L.length * 0.7 ? null : { m, a, off };
  }, U = side(true), D = side(false); if (!U && !D) return null;
  const of = p => (p >= 0 ? U : D), f = i => of(P[i]); return { at: i => (f(i) ? f(i).a + f(i).m * P[i] : null), off: p => Math.max(...[U, D].filter(Boolean).map(x => x.off)) };
}
// Read at least twice, it fits the colour, and nothing else that fits was read as often.
const settled = (L, p, off) => { const T = tally(L.filter(v => v !== null && Math.abs(v - p) <= off(p))); return !!T.length && T[0][1] >= 2 && (T.length < 2 || T[0][1] >= 3 * T[1][1]); };
const clean = t => String(t).replace(/[^\p{L}\p{M}. ]+/gu, ' ').replace(/\s+/g, ' ').trim();
// One box as a number. kind: 'int' a count, 'dec' with a point (IPP, Hours Worked), 'pct' a percent. "3600%" is 36.00% with a point that was too small to see.
function cell(t, kind) {
  const x = String(t).replace(/[oO]/g, '0').replace(/[lI|]/g, '1').replace(/\s/g, '');
  if (kind === 'int') { const d = x.replace(/[,.]/g, ''); return /^\d{1,6}$/.test(d) ? Number(d) : null; }
  if (kind === 'dec') { const m = x.replace(/[^\d.,]/g, '').match(/^(\d{1,4})(?:[.,](\d{1,2}))?$/); return m ? Number(`${m[1]}.${m[2] || 0}`) : null; }
  const m = x.replace(/[%*]+.*$/, '').match(/^(\d{1,3})(?:[.,](\d{1,2}))?$|^(\d{1,3})(\d\d)$/); if (!m) return null; const v = m[1] !== undefined ? Number(`${m[1]}.${m[2] || 0}`) : Number(`${m[3]}.${m[4]}`); if (v <= 100) return v; const d = m[0].replace(/\D/g, ''), q = d.length > 2 ? Number(d) / 100 : 101; return q <= 100 ? q : null;
}
const tally = L => { const N = new Map(); for (const v of L) if (v !== null) N.set(v, (N.get(v) || 0) + 1); return [...N].sort((a, b) => b[1] - a[1]); }, best = L => (tally(L)[0] || [null])[0], others = L => tally(L).slice(1).map(x => x[0]);
// Clear: at least two readings say the same, and three times as many as say anything else.
const firm = L => { const [a, b] = tally(L); return !!a && a[1] >= 2 && a[1] >= 3 * (b ? b[1] : 0) && a[1] >= L.length / 2; };
// A number that nothing else can check has to come out the same every time, or five times against one.
const sure = L => { const [a, b] = tally(L), n = L.filter(v => v !== null).length; return !!a && a[1] >= 3 && (b ? a[1] >= 5 * b[1] : a[1] >= n) && n >= L.length * 0.6; };
/* The Grand Total is the best check there is. When the numbers add up to it, all of them are right.
   When they do not, but one number (or two) that was read in two ways makes it add up, that one is used. */
function mend(T) {
  const L = T.rows, sum = () => L.reduce((s, p) => s + (p.v.units ?? 0), 0); if (T.total === null) return; const right = () => { for (const p of L) p.odd = []; };
  const gone = L.filter(p => p.v.units === undefined), off = T.total - sum(); if (!gone.length && !off) return right();
  if (gone.length === 1 && T.totalFirm && off >= 0 && L.filter(p => p !== gone[0]).every(p => !p.odd.length)) { const i = L.indexOf(gone[0]), a = L[i - 1], b = L[i + 1]; if ((!a || off <= a.v.units) && (!b || off >= b.v.units)) { gone[0].v.units = off; gone[0].odd = []; gone[0].worked = true; } return; }
  if (gone.length) return; const C = L.flatMap(p => p.alt.map(v => [p, v, v - p.v.units])), one = C.filter(c => c[2] === off); if (one.length === 1) { one[0][0].v.units = one[0][1]; return right(); }
  const two = []; for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) if (C[i][0] !== C[j][0] && C[i][2] + C[j][2] === off) two.push([C[i], C[j]]); if (!one.length && two.length === 1) { for (const c of two[0]) c[0].v.units = c[1]; right(); }
}
// Whether the words of a box run on to its right edge, so the end of the name is probably cut off.
function full({ w, h, d }, [x0, y0, x1, y1]) { const a = Math.max(0, Math.round(x1 - (y1 - y0) * 0.32)), b = Math.min(w, Math.round(x1 - 2)), p = Math.max(0, Math.round(y0 + (y1 - y0) * 0.25)), q = Math.min(h, Math.round(y1 - (y1 - y0) * 0.25)); let lo = 255, hi = 0; for (let y = p; y < q; y++) for (let x = a; x < b; x++) { const i = (y * w + x) * 4, v = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; if (v < lo) lo = v; if (v > hi) hi = v; } return hi - lo > 90; }

/* ---------- who is who ----------
   list: the people of the store. who: answers given on this phone before: {name: id, or '-' for someone who is not our staff}.
   Gives {people: {id: numbers}, odd: ['id.key'], unknown: [names to ask], skip: [names that are not our staff], names: {id: the name in the report},
   rest: [{name, ...numbers}] of everyone who is not one of ours, so that the totals of the report still come out}. */
export const nameKey = low;
export function zeptoPeople(T, list, who = {}) {
  const out = { people: {}, odd: [], unknown: [], skip: [], names: {}, guess: {}, rest: [] }, used = new Map(), other = p => out.rest.push({ name: p.name, ...p.v });
  for (const p of T.rows) {
    const said = p.names.map(n => who[low(n)]).find(Boolean); if (said === '-') { out.skip.push(p.name); other(p); continue; } let s = said && list.find(x => x.id === said), sure = !!s, g = null;
    if (!s) { const M = p.names.map(n => nearName(list, n)), ok = M.filter(m => m.sure); if (ok.length && ok.every(m => m.s === ok[0].s)) { s = ok[0].s; sure = true; } else { const c = p.names.map(n => cutName(list, n, p.cut)), k = c.filter(x => x && x.sure); if (k.length && k.every(x => x.s === k[0].s)) { s = k[0].s; sure = true; } else g = (M.find(m => m.guess) || {}).guess || (c.find(Boolean) || {}).s || null; } }
    if (s && used.has(s.id)) { if (low(used.get(s.id)) !== low(p.name)) { out.unknown.push(p.name); other(p); continue; } }
    if (!s || !sure) { if (p.name) { out.unknown.push(p.name); if (g) out.guess[p.name] = g.id; other(p); } continue; }
    used.set(s.id, p.name); out.names[s.id] = p.name; out.people[s.id] = { ...(out.people[s.id] || {}), ...p.v }; for (const k of p.odd) out.odd.push(`${s.id}.${k}`);
  }
  return out;
}
// "KARTHIKEYA SUBRAI" is Karthikeya Subramanyam with its end cut off by the edge of the box, and half a letter at the edge.
function cutName(list, text, cut) {
  const f = flat(text); if (f.length < 6) return null; const L = list.map(s => { const n = flat(s.name); return [Math.max(...[0, 1, 2].filter(d => f.length - d >= 6 && n.length >= f.length - d).map(d => near(f.slice(0, f.length - d), n.slice(0, f.length - d)) - d * 0.02), 0), s]; }).sort((a, b) => b[0] - a[0]), [a, b] = L;
  if (!a || a[0] < 0.75) return null; return { s: a[1], sure: a[0] >= (cut ? 0.86 : 0.93) && (!b || a[0] - b[0] >= 0.12) };
}
// Two reports of the same kind that do not say the same. Two halves of one long list are fine.
export function twoReports(A, B) { if (A.kind !== B.kind || !A.whole !== !B.whole) return false; const k = A.kind === 'putaway' ? 'units' : 'ipp', M = new Map(A.rows.map(p => [flat(p.name), p.v[k]])); let same = 0, not = 0; for (const p of B.rows) { const v = M.get(flat(p.name)); if (v === undefined || p.v[k] === undefined) continue; v === p.v[k] ? same++ : not++; } return not > 1 && not > same; }
