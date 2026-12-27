// Reads a roster that is a table in a photo or screenshot: names, employee codes, roles, shift, and what each day says:
// Present, Absent, Leave, Half day or Week Off. grid.js finds the boxes; this file reads them and checks every answer in two ways.
//  - Names and codes are read two or three times and compared with the staff list. Both must point at the same person.
//  - A day's mark is known by its colour and by its word. All boxes of one colour say the same, so one blurred word does no harm.
// What does not agree is never used by itself: it is given back as not sure, with a cut-out of the photo for a person to look at.
import { addDays, diffDays, weekStart } from './core.js';
import { findTable, softness, sheetOf, ground, cutOut } from './grid.js';
import { nearName, codeOf, shiftSaid, near, flat } from './readshift.js';
import { headKind, headRow, countUp, dayRow, dateRow, dayParts, cellSays, offSays, offDates, offDays, asMark, weekOf, twoRows, finish, tableRoster } from './readsheet.js';
import { headOf } from './readroster.js';
import { alike, solo } from './alike.js';
export { dateRow };

const low = v => String(v ?? '').toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim(), abc = v => String(v ?? '').toLowerCase().replace(/[^a-z]/g, ''), mid = L => { const S = [...L].sort((a, b) => a - b); return S.length ? S[S.length >> 1] : 0; }, most = L => { const N = new Map(); for (const v of L) N.set(v, (N.get(v) || 0) + 1); return [...N].sort((a, b) => b[1] - a[1])[0] || ['', 0]; };

/* ---------- the word of a day ---------- */
// What each word means in the app: P present, H half day, A absent, L leave, O weekly off.
const SAYS = [['P', ['present', 'prsnt', 'pr', 'p', 'fullday', 'onduty', 'yes']], ['A', ['absent', 'absnt', 'ab', 'a', 'abs', 'noshow', 'ncns', 'lop', 'lwp', 'uninformed', 'absconding', 'absconded', 'unpaidleave']], ['O', ['weekoff', 'weeklyoff', 'wo', 'woff', 'off', 'weekof', 'wkoff', 'dayoff', 'offday', 'compoff']], ['L', ['leave', 'l', 'cl', 'sl', 'pl', 'el', 'casualleave', 'sickleave', 'paidleave', 'onleave', 'plannedleave', 'leav']], ['H', ['halfday', 'hd', 'half', 'h', 'hday']]];
// {v, k}: the mark and how close the word is, from 0 to 1. v is null when it is no such word.
export function markWord(t) {
  const x = abc(String(t).replace(/0/g, 'o').replace(/1|\|/g, 'l')); if (!x) return { v: '', k: 0 }; for (const [v, W] of SAYS) if (W.includes(x) && (x.length > 2 || /^[\W_]*[A-Za-z]{1,2}[\W_]?$|^w\W?o\W?$/i.test(String(t).trim()))) return { v, k: x.length > 2 ? 1 : 0.85 }; let b = [null, 0], c = 0;
  if (x.length >= 3) for (const [v, W] of SAYS) for (const w of W) { if (w.length < 5) continue; const k = Math.max(near(x, w), x.length > w.length ? near(x.slice(0, w.length), w) - 0.06 : 0); if (k > b[1]) { if (b[0] !== v) c = b[1]; b = [v, k]; } else if (v !== b[0] && k > c) c = k; } return b[1] >= 0.6 && b[1] - c >= 0.15 ? { v: b[0], k: b[1] } : { v: null, k: b[1] };
}
// The colours these marks have in Google Sheets. Used only when no word could be read.
const TINT = [['P', [212, 237, 188]], ['A', [177, 2, 2]], ['O', [191, 225, 246]], ['L', [230, 207, 242]], ['', [232, 234, 237]], ['', [255, 255, 255]], ['H', [255, 229, 160]]];
const hue = ([r, g, b]) => [r - g, g - b, (r * 0.3 + g * 0.59 + b * 0.11) * 0.45], apart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));

/* ---------- who a row is ---------- */
const digits = c => String(c || '').replace(/\D/g, ''), sameDigits = (a, b) => { if (a.length !== b.length || !a) return near(a, b); let n = 0; for (let i = 0; i < a.length; i++) if (a[i] === b[i]) n++; return n / a.length; };
/* names, codes: the readings of one row. Gives {id, sure, guess, k}. byCode: {code: person} that people chose or the app saw before. */
export function whoIs(names, codes, { list, known = {}, who = {} }) {
  const N = names.filter(Boolean), K = codes.filter(Boolean), find = id => list.find(s => s.id === id), exact = most(K), all = [];
  for (const n of N) { const w = who[low(n)]; if (w === '-') return { skip: true, sure: true, k: 1 }; if (w && find(w)) return { id: w, sure: true, k: 1 }; } if (exact[1] && known[exact[0]] === '-') return { skip: true, sure: true, k: 1 };
  for (const s of list) { const c = codeOf(s.code) || Object.keys(known).find(q => known[q] === s.id) || '', cs = c ? Math.max(0, ...K.map(q => sameDigits(digits(q), digits(c)))) : null, f = flat(s.name), ns = Math.max(0, ...N.map(n => { const g = flat(n), P = low(s.name).split(' ').filter(w => w.length > 2), W = low(n).split(' ').filter(Boolean), part = P.length && P.every(p => W.some(w => near(flat(w), flat(p)) >= 0.8)) ? 0.86 : 0; return Math.max(near(g, f), part); })); all.push({ s, cs, ns, c, k: cs === null ? ns : cs * 0.55 + ns * 0.45 }); }
  all.sort((a, b) => b.k - a.k); const [a, b] = all; if (!a) return {};
  const code = all.find(x => x.cs === 1), twin = N.length > 1 && low(N[0]) === low(N[1]), NM = N.map(n => nearName(list, n)).filter(m => m.sure), sureN = NM.map(m => m.s.id), alike = NM.length > 0 && NM.every(m => m.near), agree = new Set(sureN).size === 1 ? sureN[0] : '';
  // The code is the best proof. A name that clearly is someone else's makes it doubtful.
  if (code) { if (agree && agree !== code.s.id && code.ns < 0.6) return { guess: code.s.id, other: agree, k: 0.6 }; return code.ns >= 0.45 || K.filter(q => q === exact[0]).length > 1 || !N.length ? { id: code.s.id, sure: true, k: 1 } : { guess: code.s.id, k: 0.7 }; }
  // Two names can differ by one letter and still be two people. When both readings say the same, the letter is no slip, so without the code it is asked.
  if (agree && alike && twin && !((all.find(q => q.s.id === agree) || {}).cs >= 0.7)) return { guess: agree, k: 0.8 };
  if (agree) { const x = all.find(q => q.s.id === agree); if (x.cs === null || x.cs >= 0.7 || !K.length) return { id: agree, sure: true, k: Math.max(0.9, x.ns) }; return x.cs >= 0.4 || new Set(K).size > 1 ? { guess: agree, k: 0.8 } : { guess: agree, k: 0.75, code: x.c }; }
  if (a.cs !== null && a.cs >= 0.85 && a.ns >= 0.7 && (!b || a.k - b.k > 0.12)) return { id: a.s.id, sure: true, k: a.k };
  return a.k >= 0.62 && (!b || a.k - b.k > 0.03) ? { guess: a.s.id, k: a.k } : {};
}
// The reading that is most like the others, and whether two were the same.
export function vote(L) { const T = L.filter(Boolean); if (!T.length) return ['', false]; const [t, n] = most(T.map(low)); if (n > 1) return [T.find(x => low(x) === t), true]; const S = T.map(x => T.reduce((a, y) => a + near(low(x), low(y)), 0)); return [T[S.indexOf(Math.max(...S))], false]; }
// Seven digits, each decided by most readings.
export function voteCode(L) { const T = L.filter(Boolean); if (!T.length) return ['', false]; const [t, n] = most(T); if (n > 1 && n >= T.length / 2) return [t, true]; const D = T.map(digits).filter(x => x.length === 7); if (D.length < 3) return [t, false]; let s = '', all = true; for (let i = 0; i < 7; i++) { const [c, k] = most(D.map(x => x[i])); if (k < 2) all = false; s += c; } return [`EMP${s}`, all && D.length > 2]; }

/* ---------- the table ---------- */
/* img: a picture. read(canvas, step, {letters}) gives lines of words with their places. today: for dates with no year.
   Gives null when there is no table with names and codes in it. */
export async function readGrid(img, opt, read, step = () => {}) {
  const F = findTable(img); if (!F) return null; const { S, g } = F, { px } = S, sf = softness(S, g), soft = Math.max(sf.sx, sf.sy), dull = soft >= 0.7, nc = g.cols.length - 1, nr = g.rows.length - 1, mx = Math.min(8, sf.sx * 1.7), my = Math.min(5, sf.sy * 0.8);
  // When a picture is cut right at the table, the first letters of the names stand so well below each other that they look like its left line. The real one is further left, or cut off.
  { const top = Math.ceil(g.rows[0]), end = Math.floor(g.rows[nr]), W = px.w, side = (at, out, far) => { const dir = Math.sign(out - at), back = [...Array(far)].map((_, k) => at - dir * k).filter(x => x >= 0 && x < W), dark = x => { if (x < 0 || x >= W) return 0; let n = 0; for (let y = top; y < end; y++) { let m = 0; for (const b of back) m = Math.max(m, S.g[y * W + b]); if (m - S.g[y * W + x] > 28) n++; } return n / Math.max(1, end - top); }; if (Math.max(dark(at), dark(at - 1), dark(at + 1)) >= 0.85) return null; for (let x = out; x !== at; x -= dir) if (dark(x) >= 0.85) return x; return out + dir * 2; }, far = Math.round(g.pitch * 0.7), a = Math.round(g.cols[0]), b = Math.round(g.cols[nc]);
    if (a > 2 && a < g.pitch * 0.45) g.cols[0] = side(a, 0, far) ?? g.cols[0]; if (b < W - 3 && W - 1 - b < g.pitch * 0.45) g.cols[nc] = side(b, W - 1, far) ?? g.cols[nc]; }
  const box = (r, c) => { const y0 = g.rows[r], y1 = g.rows[r + 1], q = Math.max(1.5, (y1 - y0) * 0.09); return [g.cols[c] + q * 1.3 + mx, y0 + q + my, g.cols[c + 1] - q * 1.3 - mx, y1 - q - my]; };
  // How each box is drawn before it is read: as it is, or with the blur undone.
  const WAYS = dull && soft < 1 ? [{ tall: 64, sharp: 1 }, { tall: 48, blur: sf, turns: 20 }, { tall: 80, sharp: 0.6 }, { tall: 64, blur: sf, turns: 40 }] : dull ? [{ tall: 48, blur: sf, turns: 30 }, { tall: 64, blur: sf, turns: 50 }, { tall: 56, sharp: 1 }, { tall: 48, sharp: 0.5, blur: sf, turns: 20 }] : [{ tall: 64, sharp: 1 }, { tall: 48, sharp: 1 }, { tall: 80, sharp: 0.4 }];
  let done = 0; const total = 13, lines = async (B, way, o = {}) => { if (!B.length) return []; const s = sheetOf(px, B, way), L = await read(s.canvas, p => step(Math.min(0.99, (done + p) / total)), o); done++; return s.at.map(([a, b]) => L.filter(l => l.length && (l[0].y0 + l[0].y1) / 2 >= a - 4 && (l[0].y0 + l[0].y1) / 2 <= b + 4).flatMap(l => l).sort((p, q) => p.x0 - q.x0)); }, text = L => L.map(l => l.map(w => w.t).join(' ').replace(/[|_~=\[\]{}«»]+(?=\s|$)|(?:^|\s)[|_~=\[\]{}«»]+/g, ' ').replace(/\s+/g, ' ').trim());
  /* The headings: the row that says name, code, role or has dates. */
  const top = Math.min(nr - 1, g.head + 3), inkOf = b => ink(px, b), H = []; for (let r = 0; r < top; r++) for (let c = 0; c < nc; c++) { const b = box(r, c); if (inkOf(b) > 0.012) H.push([r, c, b]); } const ht = text(await lines(H.map(h => h[2]), { tall: 52, sharp: 0.6, ...(dull ? { blur: sf, turns: 25 } : {}) }));
  const kind = headKind, rowT = Array.from({ length: top }, () => Array(nc).fill('')); H.forEach(([r, c], i) => { rowT[r][c] = ht[i]; }); const KR = rowT.map(r => { const k = r.map(kind); for (const c of countUp(r)) if (!k[c] || k[c] === 'no') k[c] = 'day'; return k; });
  const sc = KR.map(k => k.reduce((a, x) => a + (!x || x === '-' ? 0 : x === 'timing' ? 0.6 : 1), 0)); let hr = sc.indexOf(Math.max(...sc)); if (sc[hr] < 2) hr = -1;
  // The headings can stand in two rows: the dates, and below them the days of the week.
  const HR = hr < 0 ? [] : [hr]; if (hr >= 0) for (const r of [hr - 1, hr + 1]) if (KR[r]) { const n = rowT[r].filter(Boolean).length; if (n > 1 && KR[r].filter(Boolean).length >= Math.max(2, n * 0.6) && twoRows(KR[hr], KR[r]) && headRow(rowT[r].filter((_, c) => KR[r][c] === 'day'))) HR.push(r); }
  const role = {}, dayCols = new Set(); for (const r of HR) KR[r].forEach((k, c) => { if (k === 'day') dayCols.add(c); else if (k && k !== '-' && role[k] === undefined) role[k] = c; }); for (const k in role) if (dayCols.has(role[k])) delete role[k]; if (dayCols.size) role.day = [...dayCols].sort((a, b) => a - b);
  const body = Array.from({ length: nr }, (_, i) => i).slice(hr >= 0 ? Math.max(...HR) + 1 : g.head).filter(r => g.rows[r + 1] - g.rows[r] > g.pitch * 0.45);
  // Codes tell by themselves where they are, also when the headings were not read.
  let C1 = null; const codesIn = async (c, way) => text(await lines(body.map(r => box(r, c)), way, { letters: 'EMP0123456789' })).map(t => codeOf(t.replace(/\s/g, '')) || '');
  const clear = role.name !== undefined && role.day && HR.length && rowT[hr].slice(0, role.day[0]).every((t, c) => HR.some(r => KR[r][c])); if (!clear && (role.code === undefined || role.code >= (role.day ? Math.min(...role.day) : nc))) { delete role.code; const probe = body.slice(0, 6), P = []; for (let c = 0; c < Math.min(nc, 6); c++) for (const r of probe) P.push([c, box(r, c)]); const t = text(await lines(P.map(p => p[1]), WAYS[0])), N = {}; t.forEach((x, i) => { if (codeOf(x.replace(/\s/g, ''))) N[P[i][0]] = (N[P[i][0]] || 0) + 1; }); const b = Object.entries(N).sort((a, q) => q[1] - a[1])[0]; if (b && b[1] >= Math.min(3, probe.length)) role.code = Number(b[0]); }
  if (role.name !== undefined && role.name === role.code) delete role.name;
  if (role.name === undefined && role.code !== undefined) role.name = role.code > 0 ? role.code - 1 : role.code + 1;
  // No heading says where the names are: they are where people of this store are found.
  if (role.name === undefined) { const probe = body.slice(0, 12), n = Math.min(nc, role.day ? role.day[0] : nc, 5), P = []; for (let c = 0; c < n; c++) for (const r of probe) P.push([c, box(r, c)]); const t = text(await lines(P.map(p => p[1]), WAYS[0])).map(cleanName), N = Array(n).fill(0); t.forEach((x, i) => { if (abc(x).length > 3 && nearName(opt.list, x).sure) N[P[i][0]]++; }); const m = Math.max(0, ...N); if (m < 2) return null; role.name = N.indexOf(m); }
  // Every column from the first date on is a day, also when its heading was not clear.
  // A heading of a day that was not clear, just before the first one that was: the column is as wide as the others, and nothing else is known about it.
  const firstDay = () => { let c = Math.min(...role.day); const W = mid(role.day.map(x => g.cols[x + 1] - g.cols[x])), used = Object.entries(role).filter(([k]) => k !== 'day').map(([, v]) => v); while (role.day.length > 1 && c - 1 > Math.max(role.name, role.code ?? -1) && !used.includes(c - 1) && inkH(c - 1) && !notDay(c - 1) && Math.abs(g.cols[c] - g.cols[c - 1] - W) < W * 0.15) c--; return c; };
  const inkH = c => HR.some(r => rowT[r][c] || H.some(x => x[0] === r && x[1] === c)), notDay = c => HR.some(r => KR[r][c] && KR[r][c] !== 'day'), lastDay = role.day ? Math.max(...role.day) : 0, first = role.day && role.day.length ? firstDay() : Math.max(role.name, role.code ?? 0, role.role ?? 0, role.timing ?? 0) + 1, D = role.day && role.day.length >= 2 ? Array.from({ length: nc - first }, (_, i) => first + i).filter(c => g.cols[c + 1] - g.cols[c] > (mid(role.day.map(x => g.cols[x + 1] - g.cols[x])) || 1) * 0.6 && (role.day.includes(c) || !notDay(c)) && (c <= lastDay || inkH(c))) : [];
  // Only the part with words in it is shown to the reader, for a title in a long empty row. What is behind the words is the usual brightness of each column of points.
  const wordsAt = r => { const y0 = Math.round(g.rows[r] + 2), y1 = Math.round(g.rows[r + 1] - 2), x0 = Math.max(0, Math.round(g.cols[0] + 4)), x1 = Math.min(px.w, Math.round(g.cols[nc] - 4)), V = []; for (let x = x0; x < x1; x++) { const L = []; for (let y = y0; y < y1; y++) L.push(S.g[y * px.w + x]); const m = mid(L); let t = 0; for (const v of L) t = Math.max(t, Math.abs(m - v)); V.push(t); } const top = [...V].sort((a, b) => b - a)[Math.floor(V.length * 0.02)] || 0, on = V.map((v, i) => i).filter(i => V[i] > Math.max(18, top * 0.45)); if (on.length < 6) return null; const q = (y1 - y0) * 0.5; return [Math.max(x0, x0 + on[0] - q), y0, Math.min(x1, x0 + on[on.length - 1] + q), y1]; };
  // The words above the table: the shift, or the month. Read in two ways.
  const T = []; for (let r = 0; r < (hr >= 0 ? Math.min(...HR) : g.head); r++) { const b = wordsAt(r); if (b) T.push(b); } const TT = [...text(await lines(T, { tall: 44, sharp: 0.6 })), ...text(await lines(T, WAYS[0]))], title = TT.map(t => shiftSaid(t, opt.shifts)).find(Boolean) || '';
  // Boxes that say the same few things again and again.
  const few = (B, says, way = WAYS) => alike(px, B, says, async (P, n) => text(await lines(P, n === 0 ? { ...way[0], tall: 52 } : n === 1 ? { ...way[1], tall: 40 } : way[2])));

  /* Names and codes: two readings, and a third one when they differ or fit nobody. */
  const NB = body.map(r => box(r, role.name)), names = [], codes = []; for (const w of WAYS.slice(0, 2)) { names.push(text(await lines(NB, w)).map(cleanName)); if (role.code !== undefined) codes.push(await codesIn(role.code, w)); }
  const at = i => [names.map(L => L[i]), codes.map(L => L[i])], who = i => whoIs(...at(i), opt), done1 = i => { const [n, c] = at(i); const w = who(i), k = role.code === undefined || w.skip || voteCode(c)[1] || c.some(q => q && q === codeOf((opt.list.find(s => s.id === w.id) || {}).code)); return (w.sure && k) || (vote(n)[1] && (role.code === undefined || voteCode(c)[1])); };
  for (const w of WAYS.slice(2)) { const left = body.map((_, i) => i).filter(i => (names.some(L => L[i]) || codes.some(L => L[i])) && !done1(i)); if (!left.length) break; const n = text(await lines(left.map(i => NB[i]), w)).map(cleanName), N = Array(body.length).fill(''), K = Array(body.length).fill(''); left.forEach((i, j) => { N[i] = n[j]; }); names.push(N); if (role.code !== undefined) { const c = text(await lines(left.map(i => box(body[i], role.code)), w, { letters: 'EMP0123456789' })); left.forEach((i, j) => { K[i] = codeOf(c[j].replace(/\s/g, '')) || ''; }); codes.push(K); } }
  // The weekly off of each person. A date is read on its own, because 21-12 and 22-12 look the same. A day of the week can also be known by its form.
  const offCol = async B => { const N = { letters: '0123456789-/.' }, L = [[WAYS[0]], [WAYS[1]], [WAYS[2]], [WAYS[0], N], [WAYS[1], N], [WAYS[3] || { tall: 40, sharp: 1.4 }, N]], a = await solo(px, B, offSays, async (P, n) => text(await lines(P, ...L[n])), 3), nums = a.filter(x => /\d/.test(x.text)).length > a.filter(x => x.on).length * 0.3;
    const left = a.map((x, i) => i).filter(i => a[i].on && !a[i].sure); if (!left.length) return a; if (nums) { const q = await solo(px, left.map(i => B[i]), offSays, async (P, n) => text(await lines(P, ...L[n + 3])), 3); left.forEach((i, j) => { if (q[j].on && q[j].sure && (a[i].m === null || a[i].m === q[j].m || !a[i].m)) a[i] = q[j]; }); return a; }
    const q = await few(B, offSays); left.forEach(i => { if (q[i].sure && q[i].m !== null && (a[i].m === null || a[i].m === q[i].m)) a[i] = q[i]; }); return a; };
  const more = async c => (c === undefined ? body.map(() => '') : text(await lines(body.map(r => box(r, c)), WAYS[0]))), roles = await more(role.role), hours = role.timing === undefined && role.in !== undefined && role.out !== undefined, both = hours ? [await more(role.in), await more(role.out)] : null, words = opt.words || {}, says = t => { const q = String(t).replace(/[^\p{L}\d]/gu, ''); return /^(w|vv)[ocgq0]$/i.test(q) && !words[q.toLowerCase()] ? 'O' : /^n[o0]$/i.test(q) ? null : cellSays(t, opt.shifts, words); }, odd = new Set();
  const times = role.timing !== undefined ? await few(body.map(r => box(r, role.timing)), t => { const m = says(t); return m === null || m === '' || m.startsWith('s:') ? m : null; }) : body.map((_, i) => { const t = hours ? `${both[0][i]} - ${both[1][i]}` : '', m = hours ? says(t) : ''; return { m, sure: !!m, text: t }; }), offs = role.off !== undefined ? await offCol(body.map(r => box(r, role.off))) : null;
  // A row that is only the name of a shift: everyone below it has that shift. It has no upright lines in it, or nothing but its first box.
  const dx = Math.max(3, Math.round(g.pitch * 0.09)), reach = Math.max(1, Math.round(g.pitch * 0.28)), line = (r, x0) => { const y0 = g.rows[r], y1 = g.rows[r + 1], a = Math.round(y0 + (y1 - y0) * 0.22), b = Math.round(y0 + (y1 - y0) * 0.78); let m = 0; for (let e = -reach; e <= reach; e++) { const x = Math.round(x0) + e; if (x < dx || x >= px.w - dx) continue; let s = 0; for (let y = a; y < b; y++) { const i = y * px.w + x; s += (S.g[i - dx] + S.g[i + dx]) / 2 - S.g[i]; } m = Math.max(m, Math.abs(s) / Math.max(1, b - a)); } return m; }, inner = g.cols.slice(1, -1), LN = new Map(body.map(r => [r, inner.map(x => line(r, x))])), usualL = inner.map((_, c) => mid([...LN.values()].map(L => L[c]))), upright = r => LN.get(r).filter((v, c) => v > usualL[c] * 0.5).length / Math.max(1, inner.length);
  const part = body.map(() => ''), cand = role.timing !== undefined ? [] : body.map((r, i) => i).filter(i => { const w = who(i); return !(w.sure && w.id) && !voteCode(at(i)[1])[0]; }).filter(i => { const r = body[i]; return upright(r) < 0.75 || Array.from({ length: nc }, (_, c) => c).filter(c => c !== role.no && inkOf(box(r, c)) > 0.012).length < 2; }).slice(0, 24);
  const heads = cand.map(i => ({ i, b: wordsAt(body[i]), t: [] })).filter(x => x.b); for (const w of [{ tall: 48, sharp: 0.6, ...(dull ? { blur: sf, turns: 25 } : {}) }, WAYS[0], WAYS[1], { tall: 40, sharp: 0.3 }]) { const L = heads.filter(x => !part[x.i]); if (!L.length) break; const t = text(await lines(L.map(x => x.b), w)); L.forEach((x, j) => { x.t.push(t[j]); const m = cellSays(t[j].replace(/[(:].*$/, ''), opt.shifts) || cellSays(t[j], opt.shifts); if (m && m.startsWith('s:')) part[x.i] = m.slice(2); }); }
  // A title that could not be read may be the name of another shift. Then the people below it are asked. Words that were read the same twice and name no shift change nothing.
  for (const x of heads) if (!part[x.i]) { const T = x.t.map(abc).filter(v => v.length > 3); if (T.some(v => /sh[il1]ft/.test(v)) || !T.some((v, k) => T.some((u, z) => z > k && near(u, v) > 0.8))) part[x.i] = '?'; }
  const under = i => { for (; i >= 0; i--) if (part[i]) return part[i] === '?' ? '' : part[i]; return ''; }, unsaid = i => { for (; i >= 0; i--) if (part[i]) return part[i] === '?'; return false; };

  /* Rows that are people: a code, or a name with something else beside it. */
  const rows = []; body.forEach((r, i) => { if (part[i]) return; const [n, c] = at(i), [name, ns] = vote(n), [code, cs] = voteCode(c); if (!code && (abc(name).length < 3 || /^(total|grand|present|absent|count)/.test(low(name)))) return; const w = who(i); rows.push({ r, name, nameSure: ns, code, codeSure: cs, role: roles[i], timing: times[i].text, shift: times[i].m && times[i].sure ? times[i].m.slice(2) : under(i), at: i, lost: unsaid(i), id: w.sure && w.id ? w.id : '', skip: !!w.skip, guess: w.guess || '', other: w.other || '', k: w.k || 0, names: n, codes: c }); });
  if (!rows.length || (role.code !== undefined && rows.filter(p => p.code).length < rows.length * 0.3 && !rows.some(p => p.id))) return null;
  // One person cannot stand in two rows. The better one keeps the name, the other is asked.
  const seen = new Map(); for (const p of [...rows].sort((a, b) => b.k - a.k)) if (p.id) { if (seen.has(p.id)) { p.guess = p.id; p.id = ''; p.twice = true; } else seen.set(p.id, p); }

  /* The days. */
  let days = [], free = false; if (D.length) {
    // Dates that are written out are read as numbers. Others, such as Mon 21 or 21-Dec, as words, and all of them together say which day the first one is.
    const HT = D.map(c => HR.map(r => rowT[r][c]).filter(Boolean)), long = HT.filter(L => L.some(t => /\d{1,2}\D{1,3}\d{1,2}\D{0,3}\d{2,4}|\d{8}/.test(t))).length; let q = null;
    if (long >= D.length * 0.5) { const hd = HR.find(r => D.filter(c => /\d{1,2}\D{1,3}\d{1,2}\D{0,3}\d{2,4}|\d{8}/.test(rowT[r][c])).length >= D.length * 0.4) ?? hr, HB = D.map(c => box(hd, c)), O = { letters: '0123456789-/.' }, a = text(await lines(HB, WAYS[0], O)), b = text(await lines(HB, WAYS[1], O)), h = D.map(c => rowT[hd][c]); days = dateRow(D.map((_, i) => [a[i], b[i], h[i]]), opt.today) || []; if (!days.length || days.some(x => !x.sure)) { const c = text(await lines(HB, WAYS[2], O)), e = text(await lines(HB, WAYS[3] || { tall: 40, sharp: 1.4 }, O)), q = dateRow(D.map((_, i) => [a[i], b[i], h[i], c[i], e[i]]), opt.today); if (q) days = q; } }
    if (!days.length) { const A = HT.map(L => [...L]), o = { today: opt.today, week: opt.week, title: TT.join(' ') }; for (const [n, w] of WAYS.slice(0, 3).entries()) { q = dayRow(A, o); if (q && n && q.dates.every(d => d.sure)) break; const B = HR.flatMap(r => D.map((c, i) => [i, box(r, c)])).filter(x => inkOf(x[1]) > 0.012), t = text(await lines(B.map(x => x[1]), w)); B.forEach(([i], j) => A[i].push(t[j])); } q = dayRow(A, o); if (!q) return null; days = q.dates; free = q.free; }
  }
  const chips = days.length > 0 && (await readMarks(px, rows, D, box, lines, text, dull, sf)), known = rows.flatMap(p => p.marks || []), lost = known.filter(m => m.v === null && abc(m.text).length > 1).length;
  // Boxes without coloured buttons, or buttons that name a shift: read by what they look like.
  if (days.length && (!chips || (lost > 3 && lost > known.filter(m => m.v).length * 0.5))) {
    // Boxes that are only painted can look like buttons. So the whole box is read first, and the part inside a button only when that gives little.
    let A = await few(rows.flatMap(p => D.map(c => box(p.r, c))), says); const good = L => L.filter(a => a.on && a.m && a.sure).length; if (chips && good(A) < A.filter(a => a.on).length * 0.6) { const Q = await few(rows.flatMap(p => p.marks.map(m => m.box)), says); if (good(Q) > good(A)) A = Q; }
    const sure = A.filter(a => a.on), aft = !sure.some(a => a.m === 's:Evening') && sure.filter(a => a.m === 'A').length > sure.length * 0.12 && sure.some(a => a.m && a.m.startsWith('s:'));
    rows.forEach((p, i) => { p.marks = D.map((_, j) => { const a = A[i * D.length + j], m = aft && a.m === 'A' ? cellSays('afternoon', opt.shifts) : a.m; if (a.word) odd.add(a.word); return { ...asMark(m, a.sure, a.text), ...(a.word ? { word: a.word } : {}) }; }); }); const M = A.filter(a => a.on); if (M.length && M.filter(a => a.m).length < M.length * 0.3 && !odd.size) return null;
  }
  if (offs && !rows.some(p => (p.marks || []).some(m => m.v === 'O'))) for (const p of rows) { const o = offs[p.at]; if (o.m === null || !o.sure) p.odd = true; else { const on = offDates(o.m, opt); if (on.length) p.on = on; else p.off = offDays(o.m); } }
  times.forEach(t => { if (t.word) odd.add(t.word); });

  /* Which shift: the title above the table, else what most rows say. */
  const V = most(rows.map(p => p.shift).filter(Boolean)), says1 = rows.some(p => p.lost) ? '' : title || (V[1] >= rows.length * 0.5 && new Set(rows.map(p => p.shift).filter(Boolean)).size < 2 ? V[0] : '');
  for (const p of rows) { const y0 = g.rows[p.r], y1 = g.rows[p.r + 1], a = Math.min(role.name, role.code ?? role.name), b = Math.max(role.name, role.code ?? role.name); p.pic = () => cutOut(px, [g.cols[a], y0, g.cols[b + 1], y1]).toDataURL('image/jpeg', 0.82); p.line = () => cutOut(px, [g.cols[a], y0, g.cols[nc], y1], 1400).toDataURL('image/jpeg', 0.82); if (D.length) p.from = (g.cols[D[0]] - g.cols[a]) / (g.cols[nc] - g.cols[a]); if (p.marks) p.marks.forEach((m, i) => { m.pic = () => cutOut(px, [g.cols[D[i]], y0, g.cols[D[i] + 1], y1], 300).toDataURL('image/jpeg', 0.85); }); }
  step(1); return { rows, days, free, says: says1, codes: [...odd], title: TT.filter(Boolean).join(' '), soft, turned: S.turned, unsure: rows.filter(p => !p.id && !p.skip).length };
}
const cleanName = t => String(t).replace(/[^\p{L}\p{M}. ]+/gu, ' ').replace(/\s+/g, ' ').trim();
// How much of a box is covered by words.
function ink({ w, h, d }, [x0, y0, x1, y1]) { x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0)); x1 = Math.min(w, Math.round(x1)); y1 = Math.min(h, Math.round(y1)); if (x1 - x0 < 3 || y1 - y0 < 3) return 0; const c = ground(d, w, x0, y0, x1, y1).c, Y = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * w + x) * 4; if (Math.abs(d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 - Y) > 38) n++; } return n / ((x1 - x0) * (y1 - y0)); }

/* Fills p.marks: [{v, sure, text}] for each day. v is null when a word is there that the app does not know. */
async function readMarks(px, rows, D, box, lines, text, dull, sf) {
  const { w, h, d } = px, L = [];
  for (const p of rows) { p.marks = []; D.forEach((c, j) => { const [x0, y0, x1, y1] = box(p.r, c), W = x1 - x0, T = y1 - y0, m = { v: '', sure: false, text: '' }; const inn = [x0 + W * 0.06, y0 + T * 0.2, x0 + W * 0.8, y0 + T * 0.92]; m.box = inn; p.marks.push(m); L.push({ m, p, j, b: [x0, y0, x1, y1], in: inn }); }); }
  // The coloured button of a box may stand high or low in it. It is where the middle has another colour than the left edge.
  const M = 16, hit = new Float32Array(M); for (const q of L) { const [x0, y0, x1, y1] = q.b, W = x1 - x0, T = y1 - y0; for (let i = 0; i < M; i++) { const y = Math.round(y0 + (T * (i + 0.5)) / M), a = ground(d, w, Math.round(x0 + W * 0.12), y, Math.round(x0 + W * 0.75), y + 1).c, e = ground(d, w, Math.max(0, Math.round(x0 - 1)), y, Math.round(x0 + Math.max(2, W * 0.02)), y + 1).c; if (apart(hue(a), hue(e)) > 6) hit[i]++; } }
  const on = Array.from(hit, v => v > L.length * 0.55); let run = [0, 0]; for (let i = 0; i < M; i++) if (on[i]) { let j = i; while (j < M && on[j]) j++; if (j - i > run[1] - run[0]) run = [i, j]; i = j; } const chips = run[1] - run[0] >= 5; if (!chips) return false; for (const q of L) { const T = q.b[3] - q.b[1], a = q.b[1] + (T * run[0]) / M, e = q.b[1] + (T * run[1]) / M, c = (e - a) * 0.08; q.in[1] = a + c; q.in[3] = e - c; }
  // Light falls unevenly on a photo. The brightest part of each box tells how much, and its neighbours smooth it out.
  const lit = L.map(q => { const V = []; const [x0, y0, x1, y1] = q.b.map(Math.round); for (let y = Math.max(0, y0); y < Math.min(h, y1); y += 2) for (let x = Math.max(0, x0); x < Math.min(w, x1); x += 3) { const i = (y * w + x) * 4; V.push(Math.min(d[i], d[i + 1], d[i + 2])); } V.sort((a, b) => a - b); return V[Math.floor(V.length * 0.93)] || 0; }), n = D.length;
  const all = mid(lit), light = L.map((q, i) => { const r = Math.floor(i / n), N = []; for (let a = -3; a <= 3; a++) for (let b = -1; b <= 1; b++) { const R = r + a, c = q.j + b; if (R >= 0 && R < rows.length && c >= 0 && c < n) N.push(lit[R * n + c]); } N.sort((a, b) => a - b); return Math.max(60, N[Math.floor(N.length * 0.7)] || all); });
  L.forEach((q, i) => { const [x0, y0, x1, y1] = q.in.map(Math.round), G = ground(d, w, Math.max(0, x0), Math.max(0, y0), Math.min(w, x1), Math.min(h, y1)); q.c = G.c.map(v => Math.min(255, (v * 250) / light[i])); q.f = hue(q.c); const a = q.in[2] - q.in[0], e = q.in[3] - q.in[1]; q.ink = ink(px, [q.in[0] + a * 0.04, q.in[1] + e * 0.2, q.in[0] + a * 0.78, q.in[3] - e * 0.2]); });
  const tintOf = k => { const b = TINT.map(([t, c]) => [t, apart(hue(c), k.f)]).sort((a, b) => a[1] - b[1])[0]; return b[1] < 26 ? b : null; };
  // Boxes of the same colour belong together.
  const K = []; for (const q of L) { let b = null; for (const k of K) { const a = apart(k.f, q.f); if (a < 17 && (!b || a < b[0])) b = [a, k]; } if (b) { const k = b[1]; k.L.push(q); k.f = k.f.map((v, i) => v + (q.f[i] - v) / k.L.length); } else K.push({ f: [...q.f], L: [q] }); }
  for (let t = 0; t < 4; t++) { for (const k of K) k.L = []; for (const q of L) { const k = K.reduce((a, b) => (apart(b.f, q.f) < apart(a.f, q.f) ? b : a)); k.L.push(q); q.k = k; } for (const k of K) if (k.L.length) k.f = [0, 1, 2].map(i => mid(k.L.map(q => q.f[i]))); }
  // A few boxes whose colour came out a little different, because blurred words cover it, belong to the large group of the same usual colour.
  for (const k of [...K].sort((a, b) => a.L.length - b.L.length)) { const t = tintOf(k); if (!k.L.length || !t || !t[0]) continue; const big = K.find(q => q !== k && q.L.length > k.L.length * 1.5 && (tintOf(q) || [])[0] === t[0] && apart(q.f, k.f) < 32); if (big) { big.L.push(...k.L); k.L = []; } }
  for (let i = K.length; i--;) if (!K[i].L.length) K.splice(i, 1);
  // Read every box that has a word in it, all in one go.
  const inked = L.filter(q => q.ink > 0.03), way = dull ? { tall: 44, blur: sf, turns: 25 } : { tall: 44, sharp: 0.7 }; for (let i = 0; i < inked.length; i += 90) { const P = inked.slice(i, i + 90), t = text(await lines(P.map(q => q.in), way)); P.forEach((q, j) => { q.t = t[j]; q.w = markWord(t[j]); }); }
  // A colour with no word that could be read is read once more in another way.
  const dumb = K.filter(k => k.L.some(q => q.t !== undefined) && !k.L.some(q => q.w && q.w.v && q.w.k >= 0.6)).flatMap(k => k.L.filter(q => q.t !== undefined)).slice(0, 60); if (dumb.length) { const t = text(await lines(dumb.map(q => q.in), dull ? { tall: 60, blur: sf, turns: 50 } : { tall: 64, sharp: 0.3 })); dumb.forEach((q, j) => { const m = markWord(t[j]); if (m.v) { q.t = t[j]; q.w = m; } }); }
  // Words and colours that agree elsewhere in this photo show that it has the usual colours.
  const usual = K.filter(k => { const t = tintOf(k), W = k.L.filter(q => q.w && q.w.v && q.w.k >= 0.7); return t && t[0] && W.length > 2 && W.filter(q => q.w.v === t[0]).length > W.length * 0.8; }).length;
  // Without coloured buttons a box counts for itself, so its word is read twice.
  const solo = K.filter(k => k.L.some(q => q.t !== undefined) && (!chips || Math.max(Math.abs(k.f[0]), Math.abs(k.f[1])) < 14)).flatMap(k => k.L.filter(q => q.t !== undefined)); for (let i = 0; i < solo.length; i += 90) { const P = solo.slice(i, i + 90), t = text(await lines(P.map(q => q.in), dull ? { tall: 60, blur: sf, turns: 40 } : { tall: 58, sharp: 0.3 }, { letters: 'PALHWOFDSCEprsntabekofhlvydcwi-/ ' })); P.forEach((q, j) => { q.w2 = markWord(t[j]); if (!q.w.v && q.w2.v) { q.w = { ...q.w2, k: 0.5 }; q.t = t[j]; } }); }
  for (const k of K) {
    const I = k.L.filter(q => q.t !== undefined), W = I.filter(q => q.w.v && q.w.k >= 0.6), [v, m] = most(W.map(q => q.w.v)), near1 = tintOf(k), tint = near1 ? near1[0] : null, pale = Math.max(Math.abs(k.f[0]), Math.abs(k.f[1])) < 14;
    // `one`: a colour of its own for one word. Without coloured buttons, each box counts for itself.
    const one = m >= 1 && m >= W.length * 0.8 && ((chips && !pale) || k.L.filter(q => q.t === undefined).length < Math.max(1, I.length * 0.15));
    for (const q of k.L) {
      const r = q.m; r.text = q.t || ''; if (q.t === undefined || (!abc(q.t) && pale && !W.length)) { r.v = one && !pale ? v : ''; r.sure = pale || one; if (one && !pale) r.sure = m > 2; continue; }
      if (one && (!pale || m > 2)) { r.v = v; r.sure = (m > 1 || tint === v || q.w.k > 0.9) && !(q.w.v && q.w.v !== v && q.w.k >= 0.8); continue; }
      if (q.w.v) { r.v = q.w.v; r.sure = q.w2 && q.w2.v ? q.w2.v === q.w.v && q.w.k >= 0.6 : q.w.k >= 0.95 || (q.w.k >= 0.7 && tint === q.w.v); } else if (tint && !pale) { r.v = tint; r.sure = usual > 0 && near1[1] < 15 && !W.length; } else if (pale && abc(q.t).length < 2) { r.v = ''; r.sure = q.ink < 0.05; } else { r.v = null; r.sure = false; }
    }
  }
  return true;
}

/* ---------- in the form that roster.js uses ----------
   {rows: [{name, code, role, id, skip, guess, shift, marks: {date: {v, sure, pic}}, pic, line, codeSure}], says, week, dates, gaps, soft, exact}. */
const shape = (r, exact, opt = {}) => {
  const D = r.days.map(d => d.date), rows = r.rows.map(p => { const marks = Object.fromEntries((p.marks || []).map((m, i) => [D[i], m]).filter(([d]) => d)); for (const d of p.on || []) if (!marks[d] || !marks[d].v) marks[d] = { v: 'O', sure: true, text: '' }; const S = Object.values(marks).filter(m => m.s && m.sure).map(m => m.s); return { name: p.name, code: p.code, codeSure: !!p.codeSure && (r.soft || 0) < 0.9, role: p.role || '', id: p.id, skip: p.skip, guess: p.guess, lost: !!p.lost, shift: (S.length && most(S)[0]) || p.shift, off: p.off || null, odd: !!p.odd, days: {}, pic: p.pic, line: p.line, from: p.from, clear: !!p.nameSure && (r.soft || 0) < 0.7, marks }; });
  const on = D.length ? D : rows.flatMap(p => Object.keys(p.marks)), plan = rows.some(p => Object.values(p.marks).some(m => m.s)), W = on.length && !r.free ? weekOf(on, opt) : '', V = most(rows.map(p => p.shift).filter(Boolean));
  return { says: r.says || (plan && V[1] === rows.length ? V[0] : ''), week: W, dates: r.days, gaps: r.days.filter((d, i) => i && d.gap).map(d => ({ date: d.date, before: addDays(d.date, -d.gap - 1), miss: d.gap })), soft: r.soft || 0, exact, plan, free: !!r.free, codes: r.codes || [], rows };
};
// A photo. When it was taken sideways it is turned. Null when it is no such table.
export async function photoRoster(img, opt, read, step) {
  const r = await readGrid(img, opt, read, step); if (r) return shape(r, false, opt); const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height; if (h < w * 1.15) return null;
  for (const a of [90, -90]) { const c = document.createElement('canvas'), k = Math.min(1, 2600 / h); c.width = Math.round(h * k); c.height = Math.round(w * k); const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.rotate((a * Math.PI) / 180); g.drawImage(img, (-w * k) / 2, (-h * k) / 2, w * k, h * k); const q = await readGrid(c, opt, read, step); if (q) return shape(q, false, opt); } return null;
}
/* An Excel, CSV or PDF file of the same sheet. Nothing has to be guessed here: the words are exact. rows: from fileTables. */
export function fileRoster(rows, opt) {
  const R = rows.map(r => r.map(c => (typeof c === 'number' ? c : String(c ?? '').trim()))), day = c => (typeof c === 'number' ? (c > 40000 && c < 60000 ? headOf(c, weekStart(opt.today)) : null) : /\d/.test(c) ? headOf(c, weekStart(opt.today)) : null); let hr = -1, D = []; R.slice(0, 25).forEach((r, i) => { const L = r.map((c, j) => [j, day(c)]).filter(x => x[1] && x[1].date); if (L.length >= 2 && L.length > D.length) { hr = i; D = L.map(([j, d]) => [j, d.date]); } });
  if (hr < 0) return null; const H = R[hr].map(c => abc(c)), nc0 = H.findIndex(x => /name/.test(x)), body = R.slice(hr + 1), cc0 = H.findIndex((x, j) => j !== nc0 && /code|id$/.test(x)), cc = cc0 >= 0 ? cc0 : Math.max(-1, ...R[hr].map((_, j) => (body.filter(r => codeOf(r[j])).length > body.length * 0.4 ? j : -1))), nc = nc0 >= 0 ? nc0 : cc > 0 ? cc - 1 : -1; if (nc < 0) return null;
  const rc = H.findIndex(x => /role|designation/.test(x)), tc = H.findIndex(x => /timing|^shift/.test(x)), out = []; let words = 0;
  for (const r of body) { const name = String(r[nc] ?? ''), code = cc >= 0 ? codeOf(r[cc]) || '' : ''; if (abc(name).length < 2 || (!code && /^(total|grand|count|present|absent)/.test(low(name)))) continue; const w = whoIs([name, name], code ? [code, code] : [], opt), marks = {}; for (const [j, d] of D) { const t = String(r[j] ?? '').trim(), m = markWord(t); if (m.v) words++; marks[d] = { v: t && !abc(t) ? '' : m.v, sure: m.v !== null, text: t }; } out.push({ name, code, codeSure: !!code, nameSure: true, role: rc >= 0 ? String(r[rc] ?? '') : '', shift: tc >= 0 ? shiftSaid(r[tc], opt.shifts) || '' : '', id: w.sure && w.id ? w.id : '', skip: !!w.skip, guess: w.guess || '', k: w.k || 0, marksBy: marks }); }
  const odd = out.reduce((a, p) => a + Object.values(p.marksBy).filter(m => m.v === null).length, 0); if (!out.length || words < Math.max(2, out.length * 0.3) || odd > words * 0.35) return null;   // boxes that name shifts are read by readroster.js const seen = new Set(); for (const p of out) if (p.id) { if (seen.has(p.id)) { p.guess = p.id; p.id = ''; } else seen.add(p.id); }
  const title = R.slice(0, hr).flat().map(c => shiftSaid(c, opt.shifts)).find(Boolean) || '', V = most(out.map(p => p.shift).filter(Boolean)), dates = D.map(([, d], i) => ({ date: d, sure: true, gap: i ? Math.max(0, diffDays(D[i - 1][1], d) - 1) : 0 }));
  const r = shape({ rows: out, days: dates, says: title || (V[1] >= out.length * 0.5 ? V[0] : '') }, true); r.rows.forEach((p, i) => { p.marks = out[i].marksBy; }); return r;
}
// The same for a sheet with shifts, hours or a column for the weekly off.
export const fileTable = (rows, opt) => tableRoster(rows, opt, whoIs);
