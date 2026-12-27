// A staff list from any table: Excel, CSV, PDF, a photo or pasted text. readpeople.js finds out which column is what, and here each detail is checked.
// A detail that is missing or not clear stays blank. Nothing is guessed. A shift is not read: it comes from the roster.
import * as C from './core.js';
import { nameLike, proper, sameName, aadhaarOk } from './readid.js';
import { readPeople as readList } from './readpeople.js';
const norm = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const phoneOf = C.phoneOf;
const dateOf = t => { const s = String(t ?? '').trim(), M = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' '); if (/^\d{5}(\.\d+)?$/.test(s) && +s > 18000 && +s < 60000) return C.iso(new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5 + 432e5)); let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/); if (m) return ok(m[1], m[2], m[3]); m = s.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{2,4})$/); if (m) return ok(yr(m[3]), m[2], m[1]); m = s.match(/^(\d{1,2})[-/. ]*([a-z]{3})[a-z]*[-/., ]*(\d{2,4})$/i); if (m) { const i = M.indexOf(m[2].toLowerCase()); return i < 0 ? '' : ok(yr(m[3]), i + 1, m[1]); } return ''; };
const yr = y => (String(y).length === 2 ? (+y > 40 ? `19${y}` : `20${y}`) : y), ok = (y, m, d) => (+m >= 1 && +m <= 12 && +d >= 1 && +d <= C.daysIn(`${y}-${String(m).padStart(2, '0')}`) ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '');
const payOf = t => { const s = String(t ?? '').replace(/[₹,\s]|rs\.?|inr|\/-|per month|pm$/gi, ''), k = s.match(/^(\d+(?:\.\d+)?)k$/i), n = k ? Number(k[1]) * 1000 : Number(s); return Number.isFinite(n) && n >= 100 && n <= 500000 ? Math.round(n) : null; };
const WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], offOf = t => { const s = norm(t).slice(0, 3); const i = s.length === 3 ? WEEK.findIndex(w => w.startsWith(s)) : -1; return i < 0 ? '' : String(i); };

/* table: rows of cells. names: the store's shifts. Gives {list: [person], skipped, shift: was there a shift column, twice: names that stood there twice}. person.no: what could not be used. */
export function readPeople(table, names, { photo = false, today = C.iso(new Date()) } = {}) {
  const R = readList(table.map(r => r.map(c => c ?? '')), { today, shifts: names }), out = [], skipped = [], twice = [];
  for (const q of R.people) {
    const nm = q.name; if (!nm || (photo && !nameLike(nm))) { const w = [nm, q.t.team, q.t.phone].filter(Boolean).join(', '); if (w) skipped.push(w); continue; }
    const no = [], x = q.x || {}, p = { name: nm === nm.toUpperCase() ? proper(nm) : nm }, take = (k, w, f, l) => { if (!w) return; const v = f(w); if (v || v === 0) p[k] = v; else no.push(`${l}: ${w}`); };
    if (q.team) p.team = q.team; else if (q.t.team) no.push(`Work type: ${q.t.team}`); if (q.team === 'other' && q.t.team !== C.TEAM_ONE.other) p.job = q.t.team.slice(0, 40);
    take('phone', q.t.phone, phoneOf, 'Mobile'); take('pay', q.t.pay, payOf, 'Salary'); if (p.pay && q.daily) p.daily = true; take('joined', q.t.joined, () => q.joined || dateOf(q.t.joined), 'Joined on'); take('born', x.born, dateOf, 'Date of birth'); take('off', x.off, offOf, 'Weekly off'); take('gender', x.gender, t => (/^f|wom|girl/i.test(t) ? 'F' : /^m|^boy/i.test(t) ? 'M' : /trans|other/i.test(t) ? 'O' : ''), 'Gender');
    for (const k of ['parent', 'address', 'edu']) if (x[k]) p[k] = x[k].slice(0, k === 'address' ? 260 : 80); const code = q.code || x.code; if (code) p.code = code.slice(0, 40);
    if (p.parent) { const m = p.parent.match(/^\s*([SDWC])\s*[/]\s*[O0]\s*[:.,-]?\s*(.+)$/i); if (m) { p.parent = m[2]; p.parentOf = m[1].toUpperCase(); } else p.parentOf = p.gender === 'F' ? 'D' : 'S'; }
    const ids = {}; if (x.aadhaar) { const d = x.aadhaar.replace(/\D/g, ''); if (d.length === 4 || aadhaarOk(d)) ids.aadhaar = d.slice(-4); else no.push('Aadhaar number is not right'); } for (const k of ['pan', 'acct', 'ifsc', 'upi', 'uan', 'esi', 'bank', 'holder']) if (x[k]) { const v = C.cleanIds({ [k]: x[k], ...(k === 'acct' ? { ifsc: 'SBIN0001234', holder: 'Name' } : k === 'ifsc' ? { acct: '123456789', holder: 'Name' } : {}) }); if (v.error) no.push(`${{ pan: 'PAN', acct: 'Account number', ifsc: 'IFSC', upi: 'UPI', uan: 'UAN', esi: 'ESI number' }[k] || k}: ${x[k]}`); else if (v.ids[k]) ids[k] = v.ids[k]; }
    if (Object.keys(ids).length) p.ids = ids; if (no.length) p.no = no; out.push(p);
  }
  // The same person twice in one list: joined into one, and said.
  const list = []; for (const p of out) { const q = list.find(o => same(o, p)); if (!q) { list.push(p); continue; } twice.push(p.name); for (const k in p) if (k === 'ids') q.ids = { ...p.ids, ...(q.ids || {}) }; else q[k] ??= p[k]; } return { list, skipped, shift: R.shift, twice };
}
// Two people can have one name. A different mobile number, Zepto ID or work type says that they are two.
const flat = s => norm(s).replace(/ /g, ''), same = (a, b) => (a.phone && b.phone ? a.phone === b.phone : flat(a.name) === flat(b.name) && !['code', 'team', 'pay', 'joined', 'parent'].some(k => a[k] && b[k] && a[k] !== b[k]));
// Someone in the app with the same name in the same store, but another mobile number or Zepto ID: perhaps the same person, perhaps not. Also someone who left.
export const twin = (D, storeId, p) => D.staff.filter(s => s.storeId === storeId && flat(s.name) === flat(p.name)).sort((a, b) => (b.active !== false) - (a.active !== false))[0] || null;
// Is this person in the app already? The same mobile number, or in the same store the same Zepto ID or the same name.
export const already = (D, storeId, p) => D.staff.find(s => s.active !== false && ((p.phone && phoneOf(s.phone) === p.phone) || (s.storeId === storeId && ((p.code && norm(s.code) === norm(p.code)) || (flat(s.name) === flat(p.name) && !(p.code && s.code && norm(p.code) !== norm(s.code)) && !(p.phone && phoneOf(s.phone) && phoneOf(s.phone) !== p.phone)) || (p.ids && p.ids.aadhaar && ((D.ids || {})[s.id] || {}).aadhaar === p.ids.aadhaar && sameName(s.name, p.name) >= 0.99))))) || null;
/* Who in the app looks like this person: [the person, why], or null. Those who work now come first, then those who left. The why is one of C.SAME,
   or a sentence: the same name with another number or Zepto ID, or a name that differs in one letter or in the order of its words. */
export function likely(D, p, id = '', ids = {}) {
  const S = D.staff.filter(s => s.id !== id).sort((a, b) => (b.active !== false) - (a.active !== false)), I = D.ids || {}, nm = flat(p.name), turned = s => norm(s).split(' ').sort().join(' ');
  for (const s of S) { const w = C.sameAs(p, s, ids, I[s.id]); if (w) return [s, w]; }
  const near = s => { const b = flat(s.name); return nm === b ? 'the same name' : turned(p.name) === turned(s.name) || (Math.min(nm.length, b.length) > 5 && apart(nm, b) < 2) ? 'almost the same name' : ''; };
  for (const s of S) if (s.storeId === p.storeId) { const w = near(s); if (w) return [s, w]; } return null;
}
// How many letters differ between two names, up to 2: one that is missing, added or another one.
function apart(a, b) { if (Math.abs(a.length - b.length) > 1) return 2; let i = 0, j = 0; while (i < a.length && a[i] === b[i]) i++; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++; return Math.max(a.length, b.length) - i - j; }
export const blanks = p => [!p.team && 'work type', !p.phone && 'mobile', !p.pay && 'salary', !p.joined && 'joining date'].filter(Boolean);
// What is still blank for one person, for the list "still to add" on their page.
export function lacks(D, s, admin) { const x = (D.ids || {})[s.id], sup = C.isSupport(s); return [s.todo && !sup && 'team', !s.phone && 'mobile number', !s.joined && 'joining date', admin && C.rollOpen(D, s) && 'who pays the salary', admin && !C.zeptoPaid(s) && !C.rollOpen(D, s) && !C.num(((D.pay || {})[s.id] || {}).amount) && 'salary', !C.zeptoPaid(s) && !s.parent && 'parent’s name', !C.zeptoPaid(s) && !s.address && 'home address', !s.born && 'date of birth', ...C.idsLeft(x, s)].filter(Boolean); }
