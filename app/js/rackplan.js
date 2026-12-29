// Which racks and bins each person keeps clean, and how far a day is. Rules only: words go in, racks come out. The service works with the same file.
// "M2 TO M10" is nine racks: M2, M3, M4 up to M10. A place without a number ("Full bulk rack") is one place with its own name.
import { shiftsOf, shiftOn, isSupport, weekStart, addDays } from './core.js';

export const RACK_MOST = 60, RACK_NAME = 40, RACK_KEEP = 7;   // racks of one person, letters of a name, days that the photos stay
const WORDS = 'rack|bin|bulk|shelf|aisle|row|bay|zone|chiller|freezer|cage|pallet', NUM = '[0-9OoQIil|!SsBb]{1,3}', PRE = `(${WORDS}|[A-Za-z]{1,2}|[|!1])`, JOIN = '(?:to|till|until|upto|up to|thru|through|[-~>]+|\\.{2,})';
// Short words that are no rack: "to 5", "no 5".
const NOT = /^(to|and|no|of|in|at|on|by|or|up|is|as|am|pm|dt|sr|sl|st|nd|rd|th|kg|gm|pc)$/i, FILL = /^(and|&|to|rack|racks|bin|bins|no|nos|number|only|area|areas|assigned|location|locations|loc|all|from|the|clean|cleaning|also|plus|with|is|-+)$/i;
const RANGE = new RegExp(`${PRE}[ .-]{0,2}(${NUM})\\s*${JOIN}\\s*(?:${PRE}[ .-]{0,2})?(${NUM})(?![A-Za-z0-9])`, 'iy'), ONE = new RegExp(`${PRE}[ .-]{0,2}(${NUM})(?![A-Za-z0-9])`, 'iy'), MORE = /\s*(?:,|&|\/|\band\b)\s*(\d{1,3})(?:\s*(?:to|-)\s*(\d{1,3}))?(?![A-Za-z0-9]|\s*(?:to|-)\s*[A-Za-z])/iy;
// A photo often shows O for 0, and I or l for 1.
const digits = v => v.replace(/[OoQ]/g, '0').replace(/[IilL|!]/g, '1').replace(/[Ss]/g, '5').replace(/[Bb]/g, '8'), isNum = v => /^\d+$/.test(v);
const cap = t => (t && (t === t.toUpperCase() || t === t.toLowerCase()) ? t.toLowerCase().replace(/^\p{L}/u, c => c.toUpperCase()).replace(/(^|\s)(\p{L})(?=\s|$)/gu, (m, a, b) => a + b.toUpperCase()) : t.replace(/^\p{L}/u, c => c.toUpperCase()));
// One name as it is kept: no signs that could break a page, and never too long.
export const rackName = v => cap(String(v ?? '').normalize('NFKC').replace(/[^\p{L}\p{M}\p{N} .,&()+/-]/gu, ' ').replace(/\s+/g, ' ').replace(/^[\s.,&+/)-]+|[\s.,&+/(-]+$/g, '').slice(0, RACK_NAME).trim());
const parts = r => { const m = String(r).match(/^(.*?)\s?(\d{1,3})$/); return m && m[1] ? [m[1], Number(m[2])] : [String(r), null]; };
// Racks of one letter by their number, then the next letter. Places with a name come last.
export const rackSort = L => [...L].sort((a, b) => { const [p, m] = parts(a), [q, n] = parts(b); return (m === null) - (n === null) || p.length - q.length || p.localeCompare(q) || m - n; });
// "M2, M3, M4 … M10" as "M2–M10".
export function rackSpan(L) {
  const out = []; let a = null, p = null; const end = () => { if (a) out.push(a[1] === p[1] ? a[2] : p[1] - a[1] === 1 ? `${a[2]}, ${p[2]}` : `${a[2]}–${p[2]}`); };
  for (const r of rackSort(L)) { const [k, n] = parts(r); if (n === null) { end(); a = null; out.push(r); continue; } if (a && k === a[0] && n === p[1] + 1) { p = [k, n, r]; continue; } end(); a = p = [k, n, r]; } end(); return out.join(', ');
}
/* The racks that a few words name: {racks, odd}. odd: something was not clear, so a person should look at it once. */
export function readRacks(text) {
  const t = String(text ?? '').normalize('NFKC').replace(/[‐-―−]/g, '-').replace(/[\r\n;]+/g, ' , ').replace(/\s+/g, ' ').trim(), racks = [], rest = []; let odd = false, i = 0, last = null, dash = false, free = '';
  const add = k => { if (k && !racks.includes(k)) racks.push(k); }, name = (p, n) => (p.length > 2 ? `${cap(p.toLowerCase())} ${n}` : `${p}${n}`), upper = t.replace(/\b(to|and|till|upto)\b/gi, '').replace(/[^A-Za-z]/g, ''), loud = upper.replace(/l/g, '') === upper.replace(/l/g, '').toUpperCase();
  // The letter in front. In a line of capitals a small l, a stroke or a 1 is the letter I.
  const front = p => { const q = p.length > 2 ? p : p.replace(/[|!1]/g, 'I'); if (q !== p) odd = true; if (q === 'l' && loud) { odd = true; return 'I'; } return q.length > 2 ? q : q.toUpperCase(); };
  // "K2 TO KI4" is K2 to K14: the second letter is a 1 when the other end has one letter only.
  const both = (p, q) => { const one = (a, b) => (a.length === 2 && b.length === 1 && a[0].toUpperCase() === b.toUpperCase() && /[IlO]/.test(a[1]) ? a[0] : a); return [one(p, q), one(q, p)]; };
  const flush = () => { const W = free.split(' ').filter(Boolean); free = ''; while (W.length && /^(and|&|also|plus|with|to|-+)$/i.test(W[0])) W.shift(); if (!W.length || W.every(w => FILL.test(w.replace(/[.,:/]+$/, '')))) return; rest.push(W.join(' ')); };
  const span = (p, a, b) => { let [x, y] = [Number(a), Number(b)]; if (x > y) { [x, y] = [y, x]; odd = true; } if (y - x >= RACK_MOST) { odd = true; add(name(p, x)); add(name(p, y)); return; } for (let n = x; n <= y; n++) add(name(p, n)); last = p; };
  // "12 TO 114" next to other racks is I2 to I14: a capital I looks like a 1.
  const only = t.match(/^[1Il|!][ .-]?(\d{1,2})\s*(?:to|-)\s*[1Il|!][ .-]?(\d{1,2})$/i); if (only && !/^[A-Za-z]/.test(t.replace(/^[Il]/, '')) && Number(only[1]) < Number(only[2])) { span('I', only[1], only[2]); return { racks, odd: !/^I.*I/.test(t.replace(/to/i, '')) }; }
  while (i < t.length) {
    const start = i === 0 || /[^A-Za-z0-9]/.test(t[i - 1]); let m = null; if (start) {
      RANGE.lastIndex = i; m = RANGE.exec(t);
      if (m && m[3] === '1' && !/^[Il|!1]$/.test(m[1])) { m[4] = `1${m[4]}`; m[3] = undefined; } if (m && m[3] !== undefined) { const [x, y] = both(m[1], m[3]); if (x !== m[1]) { odd = true; m[2] = m[1][1] + m[2]; m[1] = x; } if (y !== m[3]) { odd = true; m[4] = m[3][1] + m[4]; m[3] = y; } }
      if (m && !NOT.test(m[1]) && /\d/.test(m[2]) && /\d/.test(m[4]) && !(/^1/.test(m[1]) && !m[3])) { const a = digits(m[2]), b = digits(m[4]); if (isNum(a) && isNum(b)) { if (a !== m[2] || b !== m[4]) odd = true; const p = front(m[1]), q = m[3] ? front(m[3]) : p; flush(); if (p !== q) { odd = true; add(name(p, Number(a))); add(name(q, Number(b))); last = q; } else span(p, a, b); i = RANGE.lastIndex; continue; } }
      ONE.lastIndex = i; m = ONE.exec(t); if (m && !NOT.test(m[1]) && /\d/.test(m[2]) && !(m[1] === '1' && !/^1\s?-/.test(m[0]))) { const a = digits(m[2]); if (isNum(a)) { if (a !== m[2]) odd = true; const p = front(m[1]); flush(); add(name(p, Number(a))); last = p; dash = /^..?-/.test(m[0]); i = ONE.lastIndex; continue; } }
    }
    if (last) { MORE.lastIndex = i; m = MORE.exec(t); if (m && dash && m[1] === '1' && m[2]) { odd = true; add(name('I', Number(m[2]))); i = MORE.lastIndex; continue; }   // "J-15, 1-15": the 1 is the letter I
      if (m) { m[2] ? span(last, m[1], m[2]) : add(name(last, Number(m[1]))); i = MORE.lastIndex; continue; } }
    if (/[,+]/.test(t[i])) { flush(); i++; continue; } free += t[i++];
  }
  flush(); for (const r of rest) { const n = rackName(r); if (!/\p{L}{2}/u.test(n)) { if (/\d/.test(n)) odd = true; continue; } if (/\d\s*(to|-)\s*\d/i.test(n)) odd = true; add(n); }
  if (racks.length > RACK_MOST) odd = true; return { racks: racks.slice(0, RACK_MOST), odd };
}

/* ---------- the plan and a day ----------
   rackplan, one record for each store: {storeId, p: {person: {r: [racks], t}}, at, by}. It stays until the next list is uploaded.
   clean, one record for each store and day: {storeId, date, c: {person: {rack: {s: sent, ok or no, at, f: photo, by, byAt, why, n}}}}. The day of a night shift is the day it began. */
export const planOf = (D, storeId) => (((D.rackplan || {})[storeId] || {}).p) || {};
export const racksOf = (D, s) => ((planOf(D, s.storeId)[s.id] || {}).r) || [];
// How far somebody is: r their racks, c what happened to each of them.
export const rackCount = (r, c) => { const n = { all: r.length, ok: 0, sent: 0, no: 0 }; for (const x of r) { const s = ((c || {})[x] || {}).s; if (n[s] !== undefined) n[s]++; } return { ...n, left: n.all - n.ok - n.sent }; };
export const rackDays = today => [today, addDays(today, -1)];   // the days for which a photo can still be sent
export const rackSeen = today => addDays(today, -RACK_KEEP);
// Everything a shift incharge, a manager or an owner needs to see one day of a store.
export function rackSheet(D, st, date, today) {
  const plan = (D.rackplan || {})[st.id] || {}, day = (D.clean || {})[`${st.id}_${date}`] || {}, marks = (((D.rosters || {})[`${st.id}_${weekStart(date)}`] || {}).m) || {};
  const people = D.staff.filter(s => s.storeId === st.id && s.active !== false && !isSupport(s)).map(s => { const x = shiftOn(D, s, date), a = ((marks[s.id] || {})[date] || {}).a || ''; return { id: s.id, name: s.name, team: s.team, shift: x.shift, ...(x.off || a === 'O' || a === 'L' || a === 'A' ? { off: a && a !== 'O' ? a : 'O' } : {}), r: racksOf(D, s), c: Object.fromEntries(Object.entries((day.c || {})[s.id] || {}).map(([k, { f, ...v }]) => [k, { ...v, ...(f ? { f: 1 } : {}) }])) }; });
  return { store: st.name, storeId: st.id, date, today, shifts: shiftsOf(st).map(x => ({ name: x.name, start: x.start, end: x.end })), people, at: plan.at || 0, by: plan.by || null };
}
// Only people of this store and names of racks may be saved. part: {person: [racks], or null to take them away}.
export function cleanRacks(D, st, part) {
  const L = Object.entries(part && typeof part === 'object' && !Array.isArray(part) ? part : {}), out = {}; if (!L.length || L.length > 300) return { error: 'people' };
  for (const [id, r] of L) { if (!D.staff.some(s => s.id === id && s.storeId === st.id && s.active !== false && !isSupport(s))) return { error: 'people' }; if (r === null) { out[id] = null; continue; } if (!Array.isArray(r) || r.length > RACK_MOST) return { error: 'racks' }; const R = [...new Set(r.map(rackName))]; if (R.some(x => !x)) return { error: 'racks' }; out[id] = R.length ? rackSort(R) : null; } return { part: out };
}
// Two people with one rack in one shift. It can be meant so, so it is only said.
export function rackTwice(people) { const by = {}, out = []; for (const p of people) for (const r of p.r) (by[`${p.shift}|${r}`] ??= []).push(p); for (const [k, L] of Object.entries(by)) if (L.length > 1) out.push({ rack: k.slice(k.indexOf('|') + 1), shift: L[0].shift, who: L.map(p => p.name) }); return out; }
