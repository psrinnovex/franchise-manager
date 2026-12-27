// What the parts of a roster sheet mean, whoever made it: its headings, its dates, and boxes that hold a shift, its hours, a weekly off or a leave.
// readgrid.js uses it for photos, and tableRoster reads Excel, CSV and PDF files with the same rules. Only words go in, so it can be tested alone.
import { addDays, diffDays, weekStart, toDate } from './core.js';
import { shiftWord, headOf } from './readroster.js';
import { codeOf, shiftSaid, near, nearName } from './readshift.js';

const low = v => String(v ?? '').toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim(), abc = v => String(v ?? '').toLowerCase().replace(/[^a-z]/g, '');
const DAY = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'], MON = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const top = L => { const N = new Map(); for (const v of L) N.set(v, (N.get(v) || 0) + 1); return [...N].sort((a, b) => b[1] - a[1])[0] || ['', 0]; };
// A word that is a weekday or a month: Mon, Tues, Weds, Thurs, Wednesday, also with a letter read wrong when it is long.
const wdOf = w => { if (w.length < 3) return -1; const i = DAY.findIndex(d => d === w || d.slice(0, 3) === w || (w.length < 6 && d.startsWith(w)) || (w === 'weds' && d[0] === 'w')); return i >= 0 || w.length < 6 ? i : DAY.findIndex(d => near(w, d) >= 0.77 || (w.length === d.length && [...w].sort().join('') === [...d].sort().join(''))); };
const monOf = w => (w.length < 3 ? -1 : MON.findIndex(m => m === w || m.slice(0, 3) === w || (w === 'sept' && m[0] === 's' && m[2] === 'p') || (w.length > 4 && near(w, m) >= 0.8)));
// Numbers that a photo often shows as letters.
const num = t => t.replace(/[oOQD]/g, '0').replace(/[lI|!]/g, '1').replace(/[zZ]/g, '2').replace(/[sS]/g, '5').replace(/B/g, '8');

/* ---------- headings ---------- */
// What a date heading says: {n: day of the month, m: month 0 to 11 or -1, wd: weekday 0 to 6 or -1}. Null when it is no day.
export function dayParts(t) {
  const s = String(t ?? '').replace(/[()[\],|]/g, ' ').replace(/['’`]/g, ' ').trim(); if (!s || s.length > 26 || /\d\s?:\s?\d|\d\s?[ap]\.?m\b/i.test(s)) return null; const D = num(s.replace(/([A-Za-z]{3,})/g, ' ')).match(/(?:^|\D)(\d{1,2})\s?[-/.–]\s?(\d{1,2})(?:\s?[-/.–]\s?(\d{4}|\d{2}))?(?!\d)/), iso = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/); let n = 0, m = -1, wd = -1, other = 0;
  if (iso) { n = +iso[3]; m = +iso[2] - 1; } else if (D && +D[1] >= 1 && +D[1] <= 31 && +D[2] >= 1 && +D[2] <= 12) { n = +D[1]; m = +D[2] - 1; }
  for (const w of s.replace(/(\d)(st|nd|rd|th)\b/gi, '$1 ').replace(/([A-Za-z]{3,})(\d)/g, '$1 $2').replace(/(\d)([A-Za-z]{3,})/g, '$1 $2').split(/[\s\-/.–_:]+/).filter(Boolean)) {
    const a = abc(w), i = /^[A-Za-z]+$/.test(w) ? wdOf(a) : -1, j = i < 0 && /^[A-Za-z]+$/.test(w) ? monOf(a) : -1; if (i >= 0) wd = i; else if (j >= 0) m = j; else if (/^\d{4}$/.test(w)) continue; else { const q = /\d/.test(w) || w.length < 3 ? num(w) : ''; if (/^\d{1,2}$/.test(q)) { if (!n && +q >= 1 && +q <= 31) n = +q; } else if (a.length > 2 && !/^(date|day)$/.test(a)) other++; }
  }
  if (other || (!n && wd < 0)) return null; return { n, m, wd };
}
/* What a heading is: name, code, role, timing, in, out, off (the weekly off), no (a serial number), day, or '-' for one that does not matter here. '' when it is not known. */
export function headKind(t) {
  const s = String(t ?? '').trim(), x = abc(s); if (!s) return ''; if (x.length > 2) {
    const a = near(x, 'employeecode'), b = near(x, 'employeename'); if (b > 0.7 && b > a) return 'name'; if (a > 0.7) return 'code';
    if (/^(week|wk)(ly)?(off|of|0ff)|^w(ee)?kof|^offday|^off(date|on)?$|dayoff$|^wo(day|date)|restday/.test(x) || (x.length > 5 && near(x, 'weeklyoff') > 0.72) || near(x, 'weekoff') > 0.8) return 'off';
    if (/^(staff|full|emp|employees?|associates?|packers?|members?|persons?|team)?names?(of.{0,12})?$|^(staff|employees?|associates?)$/.test(x) || (/name/.test(x) && x.length < 22 && !/store|shift|father|user/.test(x))) return 'name'; if (/emp.{0,3}(code|id|no)$|^code|zeptoid|^(staff|associate|user|employee)?id$/.test(x)) return 'code';
    if (/^rol|designation|^(position|category|department|jobtitle)$/.test(x) || near(x, 'role') >= 0.75) return 'role'; if (/^(in|start|login|from)(time|ing)?$|^shiftstart/.test(x) && x !== 'in') return 'in'; if (/^(out|end|logout|to)(time|ing)?$|^shiftend/.test(x) && x.length > 2) return 'out';
    if (/timing|^shift|^(duty|working)?(time|hours)$/.test(x) || near(x, 'shifttiming') > 0.7 || near(x, 'shift') >= 0.8) return 'timing'; if (/^(total|remarks?|sign|signature|count|present|absent|status|mobile|phone|contact|store|grand|leaves?|days|worked|attendance)/.test(x)) return '-'; if (/^s(l|r|erial)?(no|num)|^serial/.test(x)) return 'no';
  }
  if (dayParts(s) && (/\d{1,2}\D{1,3}\d{1,2}/.test(s) || dayParts(s).wd >= 0 || dayParts(s).m >= 0)) return 'day'; if (/^\d{8}$/.test(s)) return 'day'; if (/^w ?\/? ?o$/i.test(s)) return 'off'; return /^(s\.?\s?l?r?\.?\s?no?\.?|no\.?|#|sl\.?|sr\.?)$/i.test(s) ? 'no' : /^id$/i.test(s) ? 'code' : '';
}
// A second row of headings names every day once. A row of a person says the same again and again, such as 6-3 for the hours.
// a, b: the kinds of two rows of headings. The second one belongs to the first when it names about as many days. A title with a date in it does not.
export const twoRows = (a, b) => { const n = L => L.filter(k => k === 'day').length; return n(b) >= Math.max(2, n(a) * 0.5) || (n(b) === 0 && b.filter(k => k && k !== '-').length > 1); };
export const headRow = L => { const D = L.filter(Boolean).map(low); return !D.length || new Set(D).size > D.length * 0.7; };
// Which of these headings are only day numbers that count up, as in the sheet of a month: 1, 2, 3 ... Gives their places.
export function countUp(L) {
  const N = L.map(t => { const q = num(String(t ?? '').trim()); return /^\d{1,2}$/.test(q) && +q >= 1 && +q <= 31 ? +q : 0; }); let best = null; for (let i = 0; i < N.length; i++) if (N[i]) { const hit = []; for (let j = i; j < N.length; j++) { const want = N[i] + j - i; if (N[j] === want || (want > 28 && N[j] && N[j] <= want - 28 && N[j] >= want - 31)) hit.push(j); } if (hit.length >= 5 && (!best || hit.length > best.length)) best = hit; }
  return best && best.length >= (best[best.length - 1] - best[0] + 1) * 0.5 ? Array.from({ length: best[best.length - 1] - best[0] + 1 }, (_, i) => best[0] + i) : [];
}

// A title such as 21 DEC TO 27 DEC names the week. Its first day must be the weekday of the first heading, or its last day that of the last one. Else a digit was read wrong: odd.
function titleWeek(title, wd, n, today) {
  const L = [...String(title).matchAll(/(\d{1,2})\s*(?:st|nd|rd|th)?[\s\-/.]*([A-Za-z]{3,9}|\d{1,2})(?:[\s\-/.]+(\d{4}|\d{2})(?!\d))?/gi)].map(m => dayParts(m[0].trim())).filter(p => p && p.n && p.m >= 0).map(p => [-1, 0, 1].map(k => `${Number(today.slice(0, 4)) + k}-${String(p.m + 1).padStart(2, '0')}-${String(p.n).padStart(2, '0')}`).sort((a, b) => Math.abs(diffDays(today, a)) - Math.abs(diffDays(today, b)))[0]).filter(d => { const x = toDate(d); return !Number.isNaN(x.getTime()) && x.getDate() === Number(d.slice(8)); }); if (!L.length) return { week: '', odd: false };
  const day = d => (toDate(d).getDay() + 6) % 7, W = [...new Set(L.flatMap(d => [...(day(d) === wd ? [weekStart(d)] : []), ...(day(d) === (wd + n - 1) % 7 ? [weekStart(addDays(d, 1 - n))] : [])]))]; return W.length === 1 ? { week: W[0], odd: false } : { week: '', odd: true };
}
/* ---------- dates ----------
   T: for each column, every reading of its headings (Mon, 21, 21-Dec ...). The columns are days one after the other, so all of them together say which day the first one is.
   title: the words above the table, for the month. Gives {dates: [{date, sure, gap}], free}: free when the headings name only weekdays, so the week is the one on the screen. Null when it is not clear at all. */
export function dayRow(T, { today, week, title = '' }) {
  const P = T.map(L => L.map(dayParts).filter(Boolean)), has = f => P.filter(L => L.some(f)).length, words = low(title).split(' '), tm = new Set(words.map(w => (/^[a-z]+$/.test(w) ? monOf(w) : -1)).filter(m => m >= 0)), n = T.length, base = week || weekStart(today); if (has(() => true) < Math.max(2, n * 0.5)) return null;
  const nums = has(p => p.n), wds = has(p => p.wd >= 0), ms = has(p => p.m >= 0);
  if (!nums || (nums < n * 0.3 && wds >= n * 0.6)) { const first = (() => { let b = null; for (let s = 0; s < 7; s++) { const hit = P.filter((L, i) => L.some(p => p.wd === (s + i) % 7)).length; if (!b || hit > b[1]) b = [s, hit]; } return b; })(); if (first[1] < Math.max(2, n * 0.6)) return null; const W0 = titleWeek(title, first[0], n, today); return { dates: T.map((_, i) => ({ date: addDays(W0.week || base, first[0] + i), sure: first[1] >= n * 0.7 && !W0.odd, gap: 0 })), free: !W0.week && !W0.odd }; }
  let best = [], full = P.reduce((a, L) => a + (L.length ? Math.max(...L.map(p => (p.n ? 2 : 0) + (p.m >= 0 ? 1 : 0) + (p.wd >= 0 ? 1.5 : 0))) : 0), 0);
  for (let k = -62; k <= 62; k++) { const s = addDays(today, k); let v = 0; for (let i = 0; i < n; i++) { if (!P[i].length) continue; const d = addDays(s, i), dn = Number(d.slice(8)), dm = Number(d.slice(5, 7)) - 1, dw = (toDate(d).getDay() + 6) % 7; v += Math.max(...P[i].map(p => (p.n ? (p.n === dn ? 2 : -1.5) : 0) + (p.m >= 0 ? (p.m === dm ? 1 : -1) : 0) + (p.wd >= 0 ? (p.wd === dw ? 1.5 : -1) : 0))); } const far = today >= s && today <= addDays(s, n - 1) ? 0 : Math.min(Math.abs(diffDays(today, s)), Math.abs(diffDays(today, addDays(s, n - 1)))), in1 = tm.size && [...tm].some(m => (n > 10 ? [addDays(s, n >> 1)] : [s, addDays(s, n - 1)]).some(d => Number(d.slice(5, 7)) - 1 === m)); best.push([v + (tm.size ? (in1 ? 3 : -3) : 0), far, s, in1]); }
  best.sort((a, b) => b[0] - a[0] || a[1] - b[1]); const [a] = best, b = best.find(x => x[2] !== a[2] && x[0] >= a[0] - 1), v = a[0] - (tm.size ? (a[3] ? 3 : -3) : 0); if (v < full * 0.5) return null;
  // Only numbers and no month: 1 to 31 can be this month or the next one, so that is asked.
  const sure = v >= full * 0.6 && !(b && !ms && b[1] <= 14 && !(b[1] - a[1] > 10 && n <= 14)); // Each heading is now a whole date, the one closest to where it stands. So a day that is missing in between is noticed.
  const O = P.map((L, i) => L.filter(p => p.n).map(p => { const at = addDays(a[2], i), D = Array.from({ length: 24 }, (_, k) => addDays(at, k - 8)).filter(d => Number(d.slice(8)) === p.n && (p.m < 0 || Number(d.slice(5, 7)) - 1 === p.m) && (p.wd < 0 || (toDate(d).getDay() + 6) % 7 === p.wd)).sort((x, y) => Math.abs(diffDays(at, x)) - Math.abs(diffDays(at, y)))[0]; return D ? D.split('-').reverse().join('-') : ''; }).filter(Boolean)), C = dateRow(O.map(L => (L.length ? L : [''])), addDays(a[2], n >> 1)); if (!C) return null;
  // A heading that was not clear is certain all the same when the clear ones on both sides leave room for one day only. At the end of the row four clear ones in a step before it are needed.
  const okD = C.map(d => d.sure), step = (i, j) => diffDays(C[i].date, C[j].date) === j - i, fits = i => { let l = i - 1, r = i + 1; while (l >= 0 && !okD[l]) l--; while (r < C.length && !okD[r]) r++; if (l >= 0 && r < C.length) return step(l, r) && step(l, i); const L = r >= C.length ? [1, 2, 3, 4].map(k => l + 1 - k) : [0, 1, 2, 3].map(k => r + k); return L.every(k => okD[k]) && step(Math.min(...L), Math.max(...L)) && Math.abs(diffDays(C[L[0]].date, C[i].date)) === Math.abs(L[0] - i); };
  C.forEach((d, i) => { if (!okD[i] && fits(i)) d.sure = true; });
  return { dates: C.map(d => ({ ...d, sure: d.sure && sure })), free: false };
}

/* ---------- dates that are written out ----------
   T: for each column, the readings of its heading. Gives [{date, sure, gap}]: gap is the number of days that are missing before it. */
export function dateRow(T, today) {
  // A roster is never a year old, so the year is the one that brings the date closest to today, also when a digit of it was read wrong.
  const year = md => [-1, 0, 1].map(k => `${Number(today.slice(0, 4)) + k}-${md}`).sort((a, b) => Math.abs(diffDays(today, a)) - Math.abs(diffDays(today, b)))[0];
  const one = t => { const x = String(t).replace(/[oO]/g, '0').replace(/[lI|]/g, '1').replace(/\s+/g, ' '), m = x.match(/(\d{1,2})\s?[-/.–]\s?(\d{1,2})\s?[-/.–]\s?(\d{4}|\d{2})(?!\d)/); if (m) return +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31 && Math.abs(Number(m[3].slice(-2)) - Number(today.slice(2, 4))) < 9 ? year(`${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`) : null; const h = headOf(t, weekStart(today)); return h && h.date ? year(h.date.slice(5)) : null; };
  const R = T.map(L => { const D = L.map(one).filter(Boolean), [d, n] = top(D); return { date: d || '', n, two: new Set(D).size > 1 }; }), known = R.filter(r => r.date).map(r => r.date).sort(); if (!known.length) return null; const base = known[known.length >> 1];
  // Dates go on from left to right, mostly a day at a time. The longest row of dates that does so is right, and one that breaks it was read wrong.
  const near1 = R.map(r => !!r.date && Math.abs(diffDays(base, r.date)) <= 40), B = R.map(() => [0, -1]); let end = -1; for (let i = 0; i < R.length; i++) if (near1[i]) { B[i] = [1 + (R[i].n > 1 ? 0.2 : 0), -1]; for (let j = 0; j < i; j++) if (near1[j]) { const a = diffDays(R[j].date, R[i].date), k = i - j; if (a < k || a > k * 3 + 2) continue; const v = B[j][0] + 1 + (R[i].n > 1 ? 0.2 : 0) + (a === k ? 0.5 : 0) - (a - k) * 0.05; if (v > B[i][0]) B[i] = [v, j]; } if (end < 0 || B[i][0] > B[end][0]) end = i; }
  const ok = R.map(() => false); for (let i = end; i >= 0; i = B[i][1]) ok[i] = true;
  const out = R.map((r, i) => (ok[i] ? { date: r.date, sure: r.n > 1 || (!r.two && T[i].length < 2) } : { date: '', sure: false }));
  for (let i = 0; i < out.length; i++) if (!out[i].date) { let a = i - 1, b = i + 1; while (a >= 0 && !out[a].date) a--; while (b < out.length && !out[b].date) b++; if (a >= 0 && b < out.length && diffDays(out[a].date, out[b].date) === b - a) out[i] = { date: addDays(out[a].date, i - a), sure: true }; else if (a >= 0) out[i] = { date: addDays(out[a].date, i - a), sure: false }; else if (b < out.length) out[i] = { date: addDays(out[b].date, i - b), sure: false }; }
  // A single reading is trusted when it stands exactly between its neighbours.
  out.forEach((r, i) => { if (!r.sure && ok[i] && ((out[i - 1] && diffDays(out[i - 1].date, r.date) === 1) || (out[i + 1] && diffDays(r.date, out[i + 1].date) === 1))) r.sure = true; r.gap = i ? Math.max(0, diffDays(out[i - 1].date, r.date) - 1) : 0; }); return out;
}

/* ---------- hours ---------- */
const clock = t => { const m = String(t).toLowerCase().replace(/\s+/g, '').match(/^([\doliqszgb|]{1,2})(?:[:.]([\doliqszgb|]{2}))?(?::\d\d)?(am|pm|a|p|noon|n)?$/); if (!m) return null; const f = q => Number(q.replace(/[oq]/g, '0').replace(/[li|]/g, '1').replace(/z/g, '2').replace(/s/g, '5').replace(/g/g, '6').replace(/b/g, '8')), h0 = f(m[1]), mn = m[2] ? f(m[2]) : 0; if (h0 > 24 || mn > 59 || !/\d/.test(m[1] + (m[3] ? '1' : ''))) return null; let h = h0; if (m[3]) { if (h0 > 12) return null; if (m[3][0] === 'p' && h < 12) h += 12; if (m[3][0] === 'a' && h === 12) h = 0; } return { t: h * 60 + mn, ap: !!m[3], bare: !m[2] && !m[3] }; };
// The hours in a few words: {from, to} in minutes, or null. A shift is 5 to 13 hours long, so hours that are read wrong are noticed.
// In a time some letters can only be one digit: TAM is 7AM, TOPM and LOPM are 10PM, L2AM is 12AM, 0PM has lost its 1, and APM is 4PM.
const mend = t => t.replace(/(^|[^\da-z])[tliy1]\s?[o0]\s*(?=[ap]\.?m)/g, '$110').replace(/(^|[^\da-z])[tliy1][2z]\s*(?=[ap]\.?m)/g, '$112').replace(/(^|[^\da-z])[tliy1][l1i]\s*(?=[ap]\.?m)/g, '$111').replace(/(^|[^\da-z])0\s*(?=[ap]\.?m)/g, '$110').replace(/(^|[^\da-z])[t?]\s*(?=[ap]\.?m)/g, '$17').replace(/(^|[^\da-z])a\s*(?=p\.?m)/g, '$14');
export function hoursOf(v) {
  const x = mend(String(v ?? '').toLowerCase().replace(/([ap]m)\s*[:;.,'"]*\s*(?=[\dtlia])/g, '$1 ')).replace(/^.{0,3}?(?=\d{1,2}\s?[ap]\.?m)/, m => (/\d/.test(m) ? m : '')).replace(/([ap])\s*\.?\s*m\b\.?/g, '$1m').replace(/hrs?|hours?/g, ' ').replace(/[–—−~_]/g, '-').replace(/\bto\b|\btill\b/g, '-').replace(/\s+/g, ' ').trim(), T = '([\\doliszgbq|]{1,2}(?:[:.][\\doliszgbq|]{2})?(?::\\d\\d)?\\s?(?:am|pm)?)', m = x.match(new RegExp(`(?:^|[^\\da-z])${T}\\s*-\\s*${T}(?![\\da-z])`)) || x.match(/(?:^|[^\da-z])([\doliszgbq|]{1,2}(?:[:.]\d\d)?\s?(?:am|pm))\s+([\doliszgbq|]{1,2}(?:[:.]\d\d)?\s?(?:am|pm))(?![\da-z])/); if (!m) return null;
  const a = clock(m[1]), b = clock(m[2]); if (!a || !b) return null; const fit = [], A = a.ap || a.t >= 780 ? [a.t] : [a.t, a.t + 720], B = b.ap || b.t >= 780 ? [b.t] : [b.t, b.t + 720], exact = a.ap || b.ap || (/[:.]/.test(m[1]) && /[:.]/.test(m[2]) && (/^0/.test(m[1].trim()) || a.t >= 780 || b.t >= 780 || b.t === 0)); for (const p of exact && !a.ap && !b.ap ? [a.t] : A) for (const q of exact && !a.ap && !b.ap ? [b.t] : B) { const l = (((q - p) % 1440) + 1440) % 1440; if (l >= 300 && l <= 780) fit.push([p % 1440, l]); }
  if (!fit.length) return null; fit.sort((p, q) => Math.abs(p[1] - 540) - Math.abs(q[1] - 540)); return fit.map(([p, l]) => ({ from: p, to: p + l }));
}
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); }, ring = (a, b) => { const d = Math.abs(a - b) % 1440; return Math.min(d, 1440 - d); };
// The shift of the store that has most of these hours. '' when two of them fit as well.
export function shiftAt(v, shifts) {
  const F = hoursOf(v); if (!F) return ''; const L = []; for (const { from, to } of F) for (const s of shifts) { const a = toMin(s.start); let b = toMin(s.end); if (b <= a) b += 1440; L.push([ring((from + to) / 2, (a + b) / 2) + ring(from, a) * 0.5, s.name]); }
  L.sort((p, q) => p[0] - q[0]); const o = L.find(q => q[1] !== L[0][1]); return !o || o[0] - L[0][0] >= 45 ? L[0][1] : '';
}

/* ---------- boxes ---------- */
const LEAVE = /^(l|lv|cl|el|pl|sl|al|ml|leave|on leave|casual leave|sick leave|paid leave|earned leave|planned leave|medical leave|holiday|leav)$/, OFF = /^(w ?o|w ?off|week ?(ly)? ?off|wk ?off|off|off ?day|day ?off|o|rest|comp ?off|c ?off)$/;
/* What a box of the days says: 'O' weekly off, 'L' leave, 'P', 'A', 'H', or 's:Morning' for a shift. '' for nothing, null when it is not known.
   codes: letters that someone explained before. aft: A means afternoon in this sheet, not absent. */
export function cellSays(t, shifts, codes = {}, aft = false) {
  const x = low(t), y = x.replace(/\s/g, ''); if (!y || /^(na|nil|none|x)$/.test(y)) return ''; const own = codes[String(t).toLowerCase().replace(/[.\u200b]/g, '').replace(/\s+/g, ' ').trim()] ?? codes[x]; if (own !== undefined) return own === 'O' || !own ? own : `s:${own}`; const z = y.replace(/0/g, 'o');
  if (LEAVE.test(x)) return 'L'; if (OFF.test(x) || /^(wo|w[o0]|off|weekoff|weeklyoff|0ff|vvo)$/.test(z)) return 'O'; if (/^(present|p|pr)$/.test(y)) return 'P'; if (/^(absent|ab|abs)$/.test(y) || (y === 'a' && !aft)) return 'A'; if (/^(halfday|hd|half)$/.test(y)) return 'H';
  const h = shiftAt(t, shifts); if (h) return `s:${h}`; if (hoursOf(t)) return null; const said = shiftSaid(t, shifts); if (said) return `s:${said}`; if (/\d/.test(y) && !/^[123]$|^(1st|2nd|3rd)/.test(y)) return null; const w = shiftWord(t, shifts); if (w && w !== 'O') return `s:${w}`; const a = abc(t);
  if (a.length > 3) { const L = [...shifts.map(s => [near(a, abc(s.name)), `s:${s.name}`]), ...(shifts.some(s => /even/i.test(s.name)) ? [[near(a, 'afternoon'), `s:${shifts.find(s => /even/i.test(s.name)).name}`]] : []), [Math.max(near(a, 'weekoff'), near(a, 'weeklyoff')), 'O'], [near(a, 'leave'), 'L']].sort((p, q) => q[0] - p[0]); if (L[0][0] >= 0.7 && L[0][0] - (L.find(q => q[1] !== L[0][1]) || [0])[0] >= 0.15) return L[0][1]; } return null;
}
/* What a box of the column Weekly Off says: 'wd:6' for a weekday, 'on:21-12' for a date, '' for none, null when it is not clear. Two days are joined with a comma. */
export function offSays(t) {
  const s = String(t ?? '').trim(), x = low(s); if (!x || /^(na|n a|no|nil|none|not? off|no week ?(ly)? ?off|x)$/.test(x)) return ''; const L = [...new Set(s.split(/\s*(?:,|&|\+|\band\b|(?<=[a-z])\/(?=[a-z]))\s*/i).filter(Boolean).map(q => { const p = dayParts(q.replace(/\b(w\/?o|week(ly)?|off|on|every)\b/gi, ' ')); return !p ? null : p.n && p.m >= 0 ? `on:${p.n}-${p.m + 1}` : p.wd >= 0 ? `wd:${p.wd}` : p.n ? `on:${p.n}-0` : null; }))]; return !L.length || L.includes(null) || L.length > 2 ? null : L.join();
}
// The dates of such a day. days: the dates of the sheet, or none; then a date without a month is the one closest to the week on the screen.
export function offDates(m, { today, week }) { return m.split(',').filter(q => q.startsWith('on:')).map(q => { const [n, mo] = q.slice(3).split('-').map(Number); if (mo) return [-1, 0, 1].map(k => `${Number(today.slice(0, 4)) + k}-${String(mo).padStart(2, '0')}-${String(n).padStart(2, '0')}`).sort((a, b) => Math.abs(diffDays(today, a)) - Math.abs(diffDays(today, b)))[0]; const w = Array.from({ length: 28 }, (_, i) => addDays(week, i - 7)).filter(d => Number(d.slice(8)) === n); return w.sort((a, b) => Math.abs(diffDays(week, a)) - Math.abs(diffDays(week, b)))[0] || ''; }).filter(Boolean); }
export const offDays = m => m.split(',').filter(q => q.startsWith('wd:')).map(q => Number(q.slice(3)));
// Puts what a box says into the form that roster.js uses.
export const asMark = (m, sure, text) => (m === null ? { v: null, sure: false, text } : m.startsWith('s:') ? { v: '', s: m.slice(2), sure, text } : { v: m, sure, text });

/* ---------- a table of words, from Excel, CSV or PDF ----------
   Gives {rows, says, week, dates, gaps, plan, codes, free}, or null when it is no such sheet. whoIs comes from readgrid.js. */
export function tableRoster(rows, opt, whoIs) {
  const serial = n => { const d = new Date(Math.round((n - 25569) * 864e5)); return `${d.getUTCDate()}-${d.getUTCMonth() + 1}-${d.getUTCFullYear()}`; }, hm = n => { const m = Math.round(n * 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
  const R = rows.map(r => (Array.isArray(r) ? r : [r]).map(c => (typeof c === 'number' ? (c > 40000 && c < 60000 ? serial(c) : c > 0 && c < 1 ? hm(c) : String(c)) : String(c ?? '').replace(/\s+/g, ' ').trim()))).filter(r => r.some(Boolean)), nc = Math.max(0, ...R.map(r => r.length)); if (R.length < 2 || nc < 2) return null;
  let hr = -1, best = 0; const K = R.slice(0, 25).map(r => { const k = r.map(headKind); for (const j of countUp(r)) if (!k[j]) k[j] = 'day'; return k; }); K.forEach((k, i) => { const n = k.filter(x => x && x !== '-').length + (k.includes('name') ? 0.5 : 0); if (n > best) { best = n; hr = i; } }); if (hr < 0 || best < 2) return null;
  const HR = [hr]; for (const i of [hr - 1, hr + 1]) if (K[i]) { const n = R[i].filter(Boolean).length; if (n > 1 && K[i].filter(Boolean).length >= Math.max(2, n * 0.6) && twoRows(K[hr], K[i]) && headRow(K[i].map((k, j) => (k === 'day' ? R[i][j] : '')))) HR.push(i); } const role = {}, days = []; for (const i of HR) K[i].forEach((k, j) => { if (k === 'day') { if (!days.includes(j)) days.push(j); } else if (k && role[k] === undefined && !days.includes(j)) role[k] = j; }); days.sort((a, b) => a - b);
  const last = Math.max(...HR), body = R.slice(last + 1), list = opt.list; if (role.name === undefined) { const S = Array.from({ length: Math.min(nc, days[0] ?? 6, 6) }, (_, j) => body.filter(r => { const m = nearName(list, r[j] || ''); return m.sure; }).length), m = Math.max(0, ...S); if (!m) return null; role.name = S.indexOf(m); }
  const title = R.slice(0, Math.min(...HR)).flat().join(' '), D = days.length > 1 ? dayRow(days.map(j => HR.map(i => R[i][j] || '')), { ...opt, title }) : null, said = R.slice(0, Math.min(...HR)).flat().map(c => shiftSaid(c, opt.shifts)).filter(Boolean), out = [], odd = new Map(); let part = '', lost = false; if (days.length > 1 && !D) return null;
  const T = D ? body.flatMap(r => days.map(j => r[j] || '')).filter(Boolean) : [], aft = !T.some(t => /^e(ve(ning)?)?$/i.test(t)) && T.filter(t => /^a$/i.test(t)).length > T.length * 0.12;
  for (const r of body) {
    const name = String(r[role.name] ?? '').replace(/^\s*\d{1,3}\s*[.)-]\s*/, ''), code = role.code !== undefined ? codeOf(r[role.code]) || '' : '', cells = r.filter(Boolean), who = whoIs([name, name], code ? [code, code] : [], opt), own = abc(name).length > 1 && (!!who.id || !!who.skip || (!shiftSaid(name, opt.shifts) && !shiftWord(name.replace(/[(:].*$/, ''), opt.shifts) && !/\bshift\b/i.test(name))), sec = cells.length <= 2 && !code && !own && (shiftSaid(cells.join(' '), opt.shifts) || (s => (s && s !== 'O' ? s : ''))(shiftWord(cells[0].replace(/[(:].*$/, ''), opt.shifts))); if (sec) { part = sec; lost = false; continue; } if (cells.length <= 2 && !code && !own && /\bshift\b/i.test(cells.join(' '))) { part = ''; lost = true; continue; }
    if (abc(name).length < 2 || (!code && /^(total|grand|count|present|absent|name|employee|note|legend|week ?off|morning|evening|night)\b/.test(low(name)))) continue; const w = who; if (!w.id && !w.skip && !w.guess && !code && cells.length < 2) continue;
    const time = role.timing !== undefined ? r[role.timing] : role.in !== undefined && role.out !== undefined ? `${r[role.in] || ''} - ${r[role.out] || ''}` : '', ts = time && cellSays(time, opt.shifts, opt.words || {}), row = { name, code, codeSure: !!code, nameSure: true, role: role.role !== undefined ? r[role.role] || '' : '', shift: ts && ts.startsWith('s:') ? ts.slice(2) : part, lost: lost && !ts, id: w.sure && w.id ? w.id : '', skip: !!w.skip, guess: w.guess || '', off: null, odd: false, days: {}, marks: {} }; if (time && ts === null) odd.set(low(time), time);
    if (D) days.forEach((j, i) => { const t = r[j] || '', m = cellSays(t, opt.shifts, opt.words || {}, aft); if (m === null) odd.set(low(t), t); row.marks[D.dates[i].date] = asMark(m, true, t); });
    if (role.off !== undefined && !Object.values(row.marks).some(m => m.v === 'O')) { const m = offSays(r[role.off]); if (m === null) row.odd = true; else { const on = offDates(m, opt); if (on.length) for (const d of on) row.marks[d] = { v: 'O', sure: true, text: r[role.off] }; else row.off = offDays(m); } }
    out.push(row);
  }
  return finish(out, { at: opt, says: said[0] || '', dates: D ? D.dates : [], free: !D || D.free, codes: [...odd.values()] });
}
/* The end is the same for photos and files. The shift of a person is the one of most days, unless the sheet says it in a column of its own.
   A sheet that says nothing about shifts or days is not a roster of a week. */
// The week that a sheet is about: the one with the most days in it. A sheet of a month has several whole weeks. Then it is the one on the screen, or this week, or the next one that comes.
export function weekOf(D, { week = '', today = '' } = {}) {
  const N = new Map(); for (const d of new Set(D)) N.set(weekStart(d), (N.get(weekStart(d)) || 0) + 1); const most = Math.max(0, ...N.values()), L = [...N].filter(x => x[1] === most).map(x => x[0]).sort(); if (!L.length) return ''; const now = today && weekStart(today); return L.includes(week) ? week : L.includes(now) ? now : (now && L.find(w => w > now)) || L[now ? L.length - 1 : 0];
}
export function finish(rows, x) {
  for (const p of rows) { const S = Object.values(p.marks || {}).map(m => m.s).filter(Boolean); if (S.length) p.shift = top(S)[0] || p.shift; } const seen = new Set(); for (const p of [...rows].sort((a, b) => (b.k || 1) - (a.k || 1))) if (p.id) { if (seen.has(p.id)) { p.guess = p.id; p.id = ''; } else seen.add(p.id); }
  const M = rows.flatMap(p => Object.values(p.marks || {})), plan = M.some(m => m.s), told = rows.some(p => p.shift), known = rows.filter(p => p.id || p.skip || p.guess).length; if (!rows.length || !known || !(told || x.says || M.some(m => m.v))) return null;
  const V = top(rows.map(p => p.shift).filter(Boolean)), on = x.dates.length ? x.dates.map(d => d.date) : M.length ? rows.flatMap(p => Object.keys(p.marks || {})) : [], week = !on.length || (x.dates.length && x.free) ? '' : weekOf(on, x.at); if (!x.dates.length) for (const p of rows) if (!Object.keys(p.marks || {}).length) p.marks = undefined;
  const { at: _, ...rest } = x; return { ...rest, rows, plan, says: x.says || (V[1] === rows.length ? V[0] : ''), week, dates: x.dates, gaps: x.dates.filter((d, i) => i && d.gap).map(d => ({ date: d.date, before: addDays(d.date, -d.gap - 1), miss: d.gap })), codes: [...new Set(x.codes || [])].filter(c => String(c).trim().length < 24).slice(0, 12) };
}
