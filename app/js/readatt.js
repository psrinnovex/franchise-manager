// Reads Zepto's attendance report: one row for each person and each day, with the headings in any order.
// Nothing is saved here. attup.js shows what was found and saves it.
import * as C from './core.js';
import { workType } from './readpeople.js';

const low = v => String(v ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), key = v => low(v).split(' ').sort().join(' ');
// 'Asha Rao' and 'Asha Rao K', or 'Asha' and 'Asha R': every word of the shorter name stands in the longer one, and what is left over is an initial or the shorter one has two words or more.
const alike = (a, b) => { let x = low(a).split(' '), y = low(b).split(' '); if (x.length > y.length) [x, y] = [y, x]; const rest = [...y]; for (const w of x) { const i = rest.indexOf(w); if (i < 0) return false; rest.splice(i, 1); } return x.some(w => w.length > 2) && (rest.every(w => w.length === 1) || x.filter(w => w.length > 1).length > 1); };
// What each heading means. The first line that fits wins, so the more exact ones stand first.
const HEAD = [
  ['joined', /^doj$|join/], ['h', /\bthor\b/], ['day', /^((scheduled|shift|attendance|muster|work|roster|report) ?)?(date|day)$/], ['pay', /payable|paid days?/],
  ['w', /packman|punch.*(hour|hrs)|in ?store.*(hour|hrs)|^(total |work(ing|ed)? )?(hours?|hrs?)( worked)?$/], ['active', /(user|employee|employment|staff) status/],
  ['z', /muster|attendance|^status$|present|^marks?$/], ['role', /role|designation|work type|^team$|department/], ['store', /^store( name)?$/], ['home', /store/],
  ['code', /^((employee|emp|staff|user|person|associate|zepto) ?)(code|id|no|number)$|^code$/], ['name', /^((full|employee|emp|staff|associate|user|person) ?)?name$/],
];
export const headOf = v => (typeof v === 'number' ? null : (HEAD.find(([, re]) => re.test(low(v))) || [null])[0]);
// '7.53', 7.53 and '07:32' are all hours. Empty means nobody measured them.
export function hoursOf(v) { if (v === null || v === undefined || String(v).trim() === '') return null; const m = String(v).trim().match(/^(\d{1,2}):(\d{2})(:\d{2})?$/); if (m) return Math.round((Number(m[1]) + Number(m[2]) / 60) * 100) / 100; return C.has(v) && C.num(v) >= 0 && C.num(v) <= 24 ? Math.round(C.num(v) * 100) / 100 : null; }
// DH_ people are on Zepto's own roll and FLEX people come for a few hours. The franchise does not pay them a salary. Only a shift incharge or manager who is in the app as paid by Zepto is read from there.
export const zeptoOwn = role => /^(dh|flex)([ _-]|$)/i.test(String(role ?? '').trim());

export function readAtt(rows, today) {
  const at = rows.slice(0, 30).findIndex(r => { const k = r.map(headOf); return k.includes('day') && (k.includes('code') || k.includes('name')) && (k.includes('z') || k.includes('h') || k.includes('pay')); });
  if (at < 0) return { rows: [], error: 'head' };
  const col = {}; rows[at].forEach((c, i) => { const k = headOf(c); if (k && col[k] === undefined) col[k] = i; }); if (col.store === undefined) col.store = col.home;
  const get = (r, k) => (col[k] === undefined ? '' : r[col[k]] ?? ''), out = [], bad = [], seen = new Map();
  rows.slice(at + 1).forEach((r, i) => {
    if (!r.some(c => String(c ?? '').trim() !== '')) return; const name = String(get(r, 'name')).replace(/\s+/g, ' ').trim(), code = String(get(r, 'code')).trim(), d = C.readDate(get(r, 'day'), today);
    if (!name && !code) return; if (/^(grand )?total/i.test(name)) return; if (!d) { bad.push(at + i + 2); return; }
    const x = { d, name, code, joined: C.readDate(get(r, 'joined'), today) || '', role: String(get(r, 'role')).trim(), active: !/in ?active|left|exit|resign|terminat/i.test(get(r, 'active')), z: String(get(r, 'z')).trim(), pay: C.has(get(r, 'pay')) ? C.num(get(r, 'pay')) : null, h: hoursOf(get(r, 'h')), w: hoursOf(get(r, 'w')), store: String(get(r, 'store')).trim() };
    // The same person twice on one day: the row that pays more stays, then the one with more hours.
    const k = `${(code || key(name)).toLowerCase()}|${d}`, old = seen.get(k); if (old !== undefined) { const o = out[old], more = (x.pay ?? -1) - (o.pay ?? -1); if (more > 0 || (!more && (x.h ?? -1) > (o.h ?? -1))) out[old] = x; return; } seen.set(k, out.length); out.push(x);
  });
  return { rows: out, bad, stores: [...new Set(out.map(x => x.store).filter(Boolean))], payable: col.pay !== undefined, from: out.reduce((a, x) => (a && a < x.d ? a : x.d), ''), to: out.reduce((a, x) => (a > x.d ? a : x.d), '') };
}

/* Puts the rows beside the people of one store. `who` = {row key: staff id} chosen by hand, `only` = the store in the file.
   people: [{s, code, joined, was, early, days: {date: {a, p, h, w, z}}, n}], extra: people who are not in the app, own: how many are on Zepto's roll. */
export function planAtt(D, st, R, { today, only = '', who = {} } = {}) {
  const staff = D.staff.filter(s => s.storeId === st.id), rows = R.rows.filter(r => r.d <= today && (!only || r.store === only)), zp = staff.filter(s => s.active !== false && C.zeptoPaid(s)), ours = r => zp.some(s => (r.code && String(s.code || '').trim().toLowerCase() === r.code.toLowerCase()) || key(s.name) === key(r.name)), mine = rows.filter(r => !zeptoOwn(r.role) || ours(r)), G = new Map();
  for (const r of mine) { const k = (r.code || key(r.name)).toLowerCase(); (G.get(k) || G.set(k, { k, name: r.name, code: r.code, rows: [] }).get(k)).rows.push(r); }
  const L = [...G.values()], taken = new Set(), people = [], extra = [];
  const pick = g => {
    if (who[g.k]) return staff.filter(s => s.id === who[g.k]); const by = staff.filter(s => g.code && String(s.code || '').trim().toLowerCase() === g.code.toLowerCase()); if (by.length) return by;
    // Two people with one name in the file, or a name that only looks like another one, are never guessed.
    const free = staff.filter(s => !/^emp\d+$/i.test(String(s.code || '').trim()) || !g.code), same = free.filter(s => key(s.name) === key(g.name)); if (same.length) return L.filter(x => key(x.name) === key(g.name)).length > 1 ? [] : same;
    const near = free.filter(s => alike(s.name, g.name)), back = near.length === 1 ? L.filter(x => alike(near[0].name, x.name)) : []; return near.length === 1 && back.length === 1 ? near : [];
  };
  const found = L.map(g => [g, pick(g)]);
  for (const [g, S] of found) {
    g.rows.sort((a, b) => a.d.localeCompare(b.d)); const joined = g.rows.map(r => r.joined).filter(Boolean).sort()[0] || '', last = g.rows[g.rows.length - 1], role = last.role;
    if (!S.length) { extra.push({ k: g.k, name: g.name, code: g.code, role, team: workType(role) || 'other', joined, active: last.active, n: g.rows.length, came: g.rows.filter(r => C.dayMark(r) === 'P').length }); continue; }
    for (const s of S) {
      if (taken.has(s.id)) continue; taken.add(s.id); const days = {}, n = { P: 0, H: 0, A: 0, L: 0, O: 0 };
      for (const r of g.rows) { const a = C.dayMark(r); if (a) days[r.d] = { a, p: r.pay, h: r.h, w: r.w, z: r.z }; }   // the payable decides, never the hours. Which leave is paid is settled in core.js, over all months
      // Not in the report between two of their own days: there is no payable, so the day is not reported: nothing is paid for it and nothing is cut. It is kept to be named among the days to look at.
      for (let d = g.rows[0].d; d < last.d; d = C.addDays(d, 1)) if (!g.rows.some(r => r.d === d)) days[d] = { a: '', p: null, h: null, w: null, z: '-' };
      for (const d in days) if (days[d].a) n[days[d].a]++; const came = Object.keys(days).filter(d => days[d].a === 'P' || days[d].a === 'H').sort()[0] || '';
      // A joining date is filled when it is empty. One that is later than a day they already worked cannot be right.
      const early = !!(s.joined && joined && joined < s.joined && came && came < s.joined);
      people.push({ s, name: g.name, code: g.code, was: s.joined || '', joined, fill: !s.joined && !!joined, early, codeFill: !s.code && !!g.code, twin: S.length > 1, days, n });
    }
  }
  people.sort((a, b) => a.s.name.localeCompare(b.s.name)); extra.sort((a, b) => b.active - a.active || b.came - a.came || a.name.localeCompare(b.name));
  const dates = [...new Set(people.flatMap(p => Object.keys(p.days)))].sort();
  const zep = new Set(rows.filter(r => zeptoOwn(r.role) && !ours(r)).map(r => (r.code || key(r.name)).toLowerCase()));
  // own: only on Zepto's roll. moved: came over from Zepto's roll during these days, so their earlier days are not the franchise's.
  return { people, extra, gone: C.sum(people.map(p => Object.values(p.days).filter(x => x.z === '-').length)), own: [...zep].filter(k => !G.has(k)).length, moved: [...zep].filter(k => G.has(k)).length, dates, wait: mine.filter(r => !C.dayMark(r)).length, late: R.rows.filter(r => r.d > today).length };
}
