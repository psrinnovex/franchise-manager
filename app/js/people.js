// Reads a staff list from any table: Excel, CSV, PDF, a photo or pasted text. Only words go in and only people come out, so it can be tested on its own.
// A detail that is missing or not clear stays blank. Nothing is guessed.
import * as C from './core.js';
import { nameLike, proper, sameName, aadhaarOk } from './readid.js';
const COL = [['aadhaar', /aadh?aa?r|\buid\b|adhar/], ['pan', /\bpan\b/], ['acct', /account( no| number|$)|\ba ?c no|acc no|bank a ?c/], ['ifsc', /ifsc/], ['upi', /\bupi\b/], ['uan', /\buan\b/], ['esi', /\besic?\b/], ['holder', /account holder|holder name|name (on|as per|in) .*(bank|account)/], ['bank', /^bank|branch/], ['parent', /father|mother|parent|spouse|husband|guardian/], ['address', /address/], ['born', /birth|\bdob\b/], ['joined', /join|\bdoj\b|start date/], ['gender', /gender|\bsex\b/], ['edu', /educat|qualif/], ['phone', /mobile|phone|contact|whats ?app/], ['pay', /salary|\bpay\b|wage|\bctc\b|amount|gross/], ['shift', /shift|timing/], ['off', /week(ly)? ?off|off day/], ['team', /team|role|job|designation|position|department|category|work$/], ['code', /zepto|emp(loyee)? ?(id|code|no)|staff ?(id|code)|^id$|^code$/], ['name', /name|employee|staff|person/]];
const norm = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
export const teamOf = t => { const s = norm(t); return !s ? '' : /in ?charge|\bsi\b|super|lead|captain/.test(s) ? 'si' : /put/.test(s) ? 'putaway' : /pack|pick/.test(s) ? 'packer' : /house|clean|sweep|keeping/.test(s) ? 'house' : /guard|security|watch/.test(s) ? 'guard' : /other|loader|manager|inventory|helper|executive|associate/.test(s) ? 'other' : ''; };
const shiftOf = (t, names) => { const s = norm(t); if (s.length < 2) return ''; const full = names.find(n => norm(n) === s) || names.find(n => s.includes(norm(n))) || (s.length > 2 && names.find(n => norm(n).startsWith(s.slice(0, 3)))); if (full) return full; const like = { afternoon: /noon|evening|eve|second|2nd/, evening: /noon|afternoon|second|2nd/, morning: /first|1st|day/, night: /third|3rd/ }; return names.find(n => like[norm(n)] && like[norm(n)].test(s)) || ''; };
const phoneOf = t => { const d = String(t ?? '').replace(/\D/g, ''), n = d.length === 12 && d.startsWith('91') ? d.slice(2) : d.length === 11 && d[0] === '0' ? d.slice(1) : d; return /^[6-9]\d{9}$/.test(n) ? n : ''; };
const dateOf = t => { const s = String(t ?? '').trim(), M = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' '); if (/^\d{5}(\.\d+)?$/.test(s) && +s > 18000 && +s < 60000) return C.iso(new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5 + 432e5)); let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/); if (m) return ok(m[1], m[2], m[3]); m = s.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{2,4})$/); if (m) return ok(yr(m[3]), m[2], m[1]); m = s.match(/^(\d{1,2})[-/. ]*([a-z]{3})[a-z]*[-/., ]*(\d{2,4})$/i); if (m) { const i = M.indexOf(m[2].toLowerCase()); return i < 0 ? '' : ok(yr(m[3]), i + 1, m[1]); } return ''; };
const yr = y => (String(y).length === 2 ? (+y > 40 ? `19${y}` : `20${y}`) : y), ok = (y, m, d) => (+m >= 1 && +m <= 12 && +d >= 1 && +d <= C.daysIn(`${y}-${String(m).padStart(2, '0')}`) ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '');
const payOf = t => { const s = String(t ?? '').replace(/[₹,\s]|rs\.?|inr|\/-|per month|pm$/gi, ''), k = s.match(/^(\d+(?:\.\d+)?)k$/i), n = k ? Number(k[1]) * 1000 : Number(s); return Number.isFinite(n) && n >= 100 && n <= 500000 ? Math.round(n) : null; };
const WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], offOf = t => { const s = norm(t).slice(0, 3); const i = s.length === 3 ? WEEK.findIndex(w => w.startsWith(s)) : -1; return i < 0 ? '' : String(i); };
const kindOf = h => { const s = norm(h); if (!s || s.length > 60) return null; const f = COL.find(([, re]) => re.test(s)); return f ? f[0] : null; };

/* table: rows of cells. names: the store's shifts. Gives {list: [person], cols, skipped}. person.no: what could not be used, person.miss: what is still blank. */
export function readPeople(table, names, { photo = false } = {}) {
  const T = table.map(r => r.map(c => String(c ?? '').trim())).filter(r => r.some(Boolean)); let at = -1, cols = null;
  let best = 1; for (let i = 0; i < Math.min(T.length, 12); i++) { const k = T[i].map(kindOf), n = new Set(k.filter(Boolean)); if (n.has('name') && n.size > best) { best = n.size; at = i; cols = k; } }
  if (!cols) { const i = T.slice(0, 3).findIndex(r => r.filter(Boolean).length === 1 && /^(staff |employee )?names?$/.test(norm(r.find(Boolean)))); if (i >= 0) { at = i; cols = T[i].map(kindOf); } }
  if (cols) { const seen = new Set(); cols = cols.map(k => (k && !seen.has(k) ? (seen.add(k), k) : null)); }
  const out = [], skipped = [];
  for (const r of T.slice(at + 1)) {
    const v = {}, no = [];
    if (cols) cols.forEach((k, i) => { if (k && r[i]) v[k] = r[i]; });
    else for (const c of r) {   // a list with no headings: each cell says by its look what it is
      const s = c.replace(/\s/g, ''); if (!c) continue; if (!v.phone && phoneOf(c)) v.phone = c; else if (!v.pan && C.PAN.test(s.toUpperCase())) v.pan = c; else if (!v.ifsc && C.IFSC.test(s.toUpperCase())) v.ifsc = c; else if (!v.shift && shiftOf(c, names) && norm(c).length < 16) v.shift = c; else if (!v.team && teamOf(c) && norm(c).length < 24) v.team = c; else if (!v.joined && dateOf(c) && /[-/. ]/.test(c)) v.joined = c; else if (!v.pay && /^[₹\d,.\s/k-]+$|^rs/i.test(c) && payOf(c)) v.pay = c; else if (!v.acct && /^\d{9,18}$/.test(s)) v.acct = c; else if (!v.name && /\p{L}{2}/u.test(c)) v.name = c;
    }
    const nm = String(v.name || '').replace(/^\d+[.)]?\s*/, '').replace(/\s+/g, ' ').trim(); if (!nm || /^(total|sum|grand total|name|s\.? ?no)/i.test(nm)) { if (r.filter(Boolean).length > 1 && !/^total|^sum/i.test(r.find(Boolean))) skipped.push(r.filter(Boolean).slice(0, 4).join(', ')); continue; }
    if (photo && !nameLike(nm)) { skipped.push(nm); continue; }
    const p = { name: nm === nm.toUpperCase() ? proper(nm) : nm }, take = (k, f, l) => { if (!v[k]) return; const x = f(v[k]); if (x || x === 0) p[k] = x; else no.push(`${l}: ${v[k]}`); };
    take('team', teamOf, 'Team'); take('shift', t => shiftOf(t, names), 'Shift'); take('phone', phoneOf, 'Mobile'); take('pay', payOf, 'Salary'); take('joined', dateOf, 'Joined on'); take('born', dateOf, 'Date of birth'); take('off', offOf, 'Weekly off'); take('gender', t => (/^f|wom|girl/i.test(t) ? 'F' : /^m|^boy/i.test(t) ? 'M' : /trans|other/i.test(t) ? 'O' : ''), 'Gender');
    for (const k of ['parent', 'address', 'edu', 'code']) if (v[k]) p[k] = v[k].replace(/\s+/g, ' ').slice(0, k === 'address' ? 260 : 80);
    if (p.parent) { const m = p.parent.match(/^\s*([SDWC])\s*[/]\s*[O0]\s*[:.,-]?\s*(.+)$/i); if (m) { p.parent = m[2]; p.parentOf = m[1].toUpperCase(); } else p.parentOf = p.gender === 'F' ? 'D' : 'S'; }
    const ids = {}; if (v.aadhaar) { const d = v.aadhaar.replace(/\D/g, ''); if (d.length === 4 || aadhaarOk(d)) ids.aadhaar = d.slice(-4); else no.push('Aadhaar number is not right'); } for (const k of ['pan', 'acct', 'ifsc', 'upi', 'uan', 'esi', 'bank', 'holder']) if (v[k]) { const x = C.cleanIds({ [k]: v[k], ...(k === 'acct' ? { ifsc: 'SBIN0001234', holder: 'Name' } : k === 'ifsc' ? { acct: '123456789', holder: 'Name' } : {}) }); if (x.error) no.push(`${{ pan: 'PAN', acct: 'Account number', ifsc: 'IFSC', upi: 'UPI', uan: 'UAN', esi: 'ESI number' }[k] || k}: ${v[k]}`); else if (x.ids[k]) ids[k] = x.ids[k]; }
    if (Object.keys(ids).length) p.ids = ids; if (no.length) p.no = no; out.push(p);
  }
  // The same person twice in one list: joined into one.
  const list = []; for (const p of out) { const q = list.find(x => sure(x, p)); if (!q) list.push(p); else for (const k in p) if (k === 'ids') q.ids = { ...p.ids, ...(q.ids || {}) }; else q[k] ??= p[k]; } return { list, cols, skipped };
}
const sure = (a, b) => (a.phone && b.phone ? a.phone === b.phone : norm(a.name) === norm(b.name));
// Is this person in the app already? The same mobile number, or the same name in the same store.
export const already = (D, storeId, p) => D.staff.find(s => s.active !== false && ((p.phone && phoneOf(s.phone) === p.phone) || (s.storeId === storeId && (norm(s.name) === norm(p.name) || (p.ids && p.ids.aadhaar && ((D.ids || {})[s.id] || {}).aadhaar === p.ids.aadhaar && sameName(s.name, p.name) >= 0.99))))) || null;
export const blanks = p => [!p.team && 'team', !p.shift && !C.SUPPORT.includes(p.team) && 'shift', !p.phone && 'mobile', !p.pay && 'salary', !p.joined && 'joining date'].filter(Boolean);
// What is still blank for one person, for the list "still to add" on their page.
export function lacks(D, s, admin) { const x = (D.ids || {})[s.id], sup = C.isSupport(s); return [s.todo && !sup && 'team', !sup && !s.shift && 'shift', !s.phone && 'mobile number', !s.joined && 'joining date', admin && !C.num(((D.pay || {})[s.id] || {}).amount) && 'salary', !s.parent && 'parent’s name', !s.address && 'home address', !s.born && 'date of birth', ...C.idsLeft(x)].filter(Boolean); }
