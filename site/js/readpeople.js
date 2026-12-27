// Reads a list of people from the rows of an Excel or CSV file, a PDF, a photographed list, or pasted text.
// The headings say what each column is, in any order: Name, Work type, Monthly pay, Mobile. The work type can also be the
// heading itself: names under "Packers" and "Putaway", side by side or one below the other. A shift is never read here,
// because it comes from the roster. Only rows go in and people come out, so it can be tested on its own.
import { TEAMS, TEAM_ONE, PAN, IFSC, readDate } from './core.js';

const low = v => String(v ?? '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}%₹ ]/gu, ' ').replace(/\s+/g, ' ').trim(), str = v => String(v ?? '').replace(/\s+/g, ' ').trim(), blank = v => str(v) === '';
const digits = v => str(v).replace(/\D/g, ''), letters = v => /\p{L}/u.test(str(v));

/* ---------- the work type ---------- */
// Zepto's own roles: FR_IB Associate is putaway, FR_Return Associate is a return associate, and FR_Associate, FR_Associate_R and FR_Packer are packers. A photo can say Retum for Return.
const WORK = [['si', /in ?charge|\bsi\b|super ?vis|\blead(er)?\b/], ['ret', /\bretu(rn|m)s?( ?assoc|\b)|\brto\b/], ['putaway', /^fr ib\b/], ['packer', /pack|pick|^fr associate\b/], ['putaway', /\bput/], ['house', /house ?keep|\bhouse$|clean|sweep/], ['guard', /guard|security|watch ?m[ae]n|loss prevention/]];
// "Picker", "Put away", "Shift in-charge": the team, 'other' for any other work, or null when nothing is written.
export const workType = v => { const w = low(v); return !letters(w) ? null : (WORK.find(([, re]) => re.test(w)) || ['other'])[0]; };
// A heading that is itself a work type, such as "Packers", "PUTAWAY:" or "Packing team (12)".
const HEADS = [['packer', /^(pack|pick)(ers?|ing)?( (pack|pick)(ers?|ing)?)?$/], ['putaway', /^put ?(aways?|ters?|ting)( ?away)?$/], ['si', /^(shift )?in ?charges?$|^sis?$|^super ?visors?$|^(team|shift) lead(er)?s?$/], ['ret', /^(returns?|rto) (associates?|teams?|staff|people)$/], ['house', /^house ?keep(ing|ers?)$|^cleaners?$|^sweepers?$/], ['guard', /^security$|^(security )?guards?$|^watch ?m[ae]n$/], ['other', /^others?$/]];
const workHead = v => { const w = low(v).replace(/\d+/g, ' ').replace(/\band\b/g, ' ').replace(/\s+/g, ' ').trim(), x = w.replace(/\b(teams?|staff|list|names?|people|members?|department|dept|section)\b/g, ' ').replace(/\s+/g, ' ').trim(); return (HEADS.find(([, re]) => re.test(w) || re.test(x)) || [null])[0]; };

/* ---------- what a heading means ---------- */
const NOT = /account|\ba c\b|\bacc?\b|bank|ifsc|\bupi\b|holder|nominee|father|mother|husband|wife|spouse|parent|guardian|emergency|alternat|store|company|branch|relation|reference|\bold\b|previous|advance|bonus/;
export function headKind(v) {
  if (typeof v === 'number') return null; const w = low(v); if (!letters(w) || w.length > 44 || digits(v).length > 6) return null; if (NOT.test(w)) return 'skip';
  if (/zepto/.test(w)) return 'code'; if (/\bjoin|\bdoj\b/.test(w)) return 'joined'; if (/\bshifts?\b|\btimings?\b|week(ly)? ?off/.test(w)) return 'shift';
  if (/^first ?name$/.test(w)) return 'first'; if (/^(last|sur) ?name$/.test(w)) return 'last';
  if (/^((full|staff|employee|emp|worker|person|people|member|associate|candidate) ?s? )*names?( as (per|in|on) .+)?$|^names? of (the |all )?\p{L}+$|^(employee|staff|worker|person|associate|candidate)s?$/u.test(w)) return 'name';
  if (/mobile|\bmob\b|phone|\bph\b|contact|whats ?app|\bcell\b/.test(w)) return /name|person|mail/.test(w) ? 'skip' : 'phone';
  if (/salary|\bpay\b|\bwages?\b|\bctc\b|\bgross\b|stipend/.test(w)) return /\b(mode|date|type|status|slip|method|by|no|number|cycle)\b/.test(w) || /^pay ?day$/.test(w) ? 'skip' : /\bdaily\b|\b(per|a|each) day\b/.test(w) ? 'daily' : 'pay';
  if (/^(staff |worker )?types?$|\bwork(s|ing) as\b|\b(work|job|role|teams?|designation|department|dept|position|post|profile|category|function)\b/.test(w)) return /\b(id|no|number|code|date|time|hours?|days?|experience|location|place|address|status|e?mail|order)\b/.test(w) ? 'skip' : 'team';
  return null;
}
const KNOWN = ['name', 'first', 'last', 'team', 'phone', 'pay', 'daily', 'joined', 'code', 'shift'];
// The other details of a person. They are kept as they are written, and people.js checks each one.
const MORE = [['aadhaar', /aadh?aa?r|\buid\b|adhar/], ['pan', /\bpan\b/], ['ifsc', /ifsc/], ['upi', /\bupi\b/], ['uan', /\buan\b/], ['esi', /\besic?\b/], ['holder', /holder|name (on|as per|in) .*(bank|account)/], ['acct', /account|\ba ?c( no| number)?$|\bacc no|\bbank a ?c/], ['bank', /^bank|branch/], ['parent', /father|mother|parent|spouse|husband|wife|guardian/], ['address', /address/], ['born', /birth|\bdob\b/], ['gender', /gender|\bsex\b/], ['edu', /educat|qualif/], ['off', /week(ly)? ?off|off day/], ['code', /^(emp(loyee)?|staff|associate) ?(id|code|no|number)$/]];
export const moreKind = v => { if (typeof v === 'number') return null; const w = low(v); return !letters(w) || w.length > 60 || digits(v).length > 6 || /nominee|emergency|alternat|\bold\b|previous/.test(w) ? null : (MORE.find(([, re]) => re.test(w)) || [null])[0]; };
// Is this row a heading? Gives {cols} for ordinary headings, {groups} when the headings are work types, {team} for one work type on its own line.
function heading(r) {
  const c = r.map((v, i) => [i, v]).filter(x => !blank(x[1])), said = c.filter(x => letters(x[1])); if (!said.length) return null;
  if (said.length === 1 && workHead(said[0][1]) && c.every(([, v]) => letters(v) || digits(v).length <= 3)) return { team: workHead(said[0][1]) };     // "Packers", or "Packers | 12"
  if (c.some(([, v]) => typeof v === 'number' || digits(v).length > (letters(v) ? 6 : 3))) return null;
  const work = c.map(([i, v]) => [i, workHead(v)]).filter(x => x[1]), kinds = c.filter(([i]) => !work.some(w => w[0] === i)).map(([i, v]) => [i, headKind(v)]), has = k => kinds.some(x => x[1] === k), known = new Set(kinds.map(x => x[1]).filter(k => KNOWN.includes(k)));
  // "Ravi, Packer, Night shift" is a person, not a heading: a name comes before the work there.
  const odd = kinds.filter(([i, k]) => !k && !/^(s|sl|sr|serial)?( ?(no|number))?$/.test(low(r[i]))).map(x => x[0]);
  if (work.length && !has('name') && !has('first') && !has('team') && (work.length >= 2 ? !odd.some(i => i < work[0][0]) : !odd.length && known.size)) {
    const groups = work.map(([i, team]) => ({ team, name: i })); for (const [i, k] of kinds) { const g = groups.filter(g => g.name < i).pop(); if (g && KNOWN.includes(k) && g[k] === undefined) g[k] = i; } return { groups };
  }
  if (!((has('name') && (c.length > 1 || /name/.test(low(c[0][1])))) || has('first') || known.size >= 2)) return null;
  const all = {}, more = {}; for (const [i, k] of kinds) { const m = k === null || k === 'skip' || k === 'shift' ? moreKind(r[i]) : null; if (m) more[m] ??= i; else if (KNOWN.includes(k)) (all[k] ??= []).push(i); } return { cols: all, more };
}

/* ---------- one cell ---------- */
const MOBILE = /^[6-9]\d{9}$/;
const NONE = /^(n ?a|nil|none|no|tbd)?$/;
function readPhone(v) {
  if (blank(v) || NONE.test(low(v))) return { t: '' }; const one = typeof v === 'number' ? String(Math.round(v)) : str(v).split(/\s*(?:[\/,;]|\bor\b)\s*/i)[0]; let d = digits(one); if (d.length > 10) d = d.replace(/^0*(91)?(?=\d{10}$)/, '');
  return d.length === 10 ? { t: one, v: one } : { t: str(v), bad: 1 };
}
function readPay(v) {
  if (blank(v) || NONE.test(low(v))) return { t: '' }; const m = str(v).toLowerCase().replace(/,/g, '').match(/^(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(k\b)?(?:[\s/.-]|per|a|month|monthly|day|daily|pm|only|rs|rupees|inr)*$/), n = m ? Math.round(Number(m[1]) * (m[2] ? 1000 : 1)) : NaN;
  return n === 0 ? { t: '' } : n > 0 && n < 1e6 ? { t: String(n), v: n } : { t: str(v), bad: 1 };       // a longer number is an account or mobile number
}
const readJoined = (v, today) => { if (blank(v) || NONE.test(low(v))) return { t: '' }; const d = readDate(v, today); return d ? { t: d.split('-').reverse().join('/'), v: d } : { t: str(v), bad: 1 }; };
const readName = v => (typeof v === 'number' ? '' : str(v).replace(/^\d{1,3}(\s*[.)-]\s*|\s+)(?=\p{L})/u, '')), isTotal = n => /^(grand )?total\b/i.test(n);

/* rows: cells from a file, or from cellsOf(). opt: {today, shifts: the store's shift names}.
   Gives {people: [{name, team, pay, daily, phone, joined, code, t: the words as they were written, x: the other details as written, bad: what is wrong or missing}], shift: was there a shift column}. */
export function readPeople(rows, opt = {}) {
  const today = opt.today || new Date().toISOString().slice(0, 10), names = (opt.shifts || []).map(low), out = { people: [], shift: false }; let cols = null, groups = null, team = null, more = {};
  const isShift = v => { const w = low(v).replace(/ ?shift$/, ''); return names.includes(w) || /^(morning|afternoon|evening|night|general)$/.test(w); };
  const add = (name, work, x) => {
    const own = blank(work) ? null : workType(work), tm = own || team, ph = readPhone(x.phone), pay = readPay(x.pay), jo = readJoined(x.joined, today), bad = !name ? 'name' : !tm ? 'team' : ph.bad ? 'phone' : pay.bad ? 'pay' : jo.bad ? 'joined' : null;
    out.people.push({ name, team: tm, pay: pay.v || 0, daily: !!x.daily, phone: ph.v || '', joined: jo.v || '', code: str(x.code), ...(x.more && Object.keys(x.more).length ? { x: x.more } : {}), bad, t: { team: tm === 'other' && own ? str(work) : tm ? TEAM_ONE[tm] : str(work), pay: pay.t, phone: ph.t, joined: jo.t } });
  };
  // Two columns can have the same meaning. The work is the one headed "Work type" when it is filled in, or the one with the most work types
  // in it, and the pay is the gross amount.
  const choose = (all, at, body) => {
    const one = Object.fromEntries(Object.entries(all).map(([k, L]) => [k, L[0]])), score = i => body.filter(r => r[i] !== undefined && !['other', null].includes(workType(r[i]))).length;
    if (all.team && all.team.length > 1) { const best = all.team.reduce((a, i) => (score(i) > score(a) ? i : a)), own = all.team.find(i => /\bwork\b/.test(low(at[i]))); one.team = own !== undefined && (score(own) || !score(best)) ? own : best; } if (all.pay && all.pay.length > 1) one.pay = all.pay.find(i => /gross/.test(low(at[i]))) ?? all.pay.find(i => /month|total/.test(low(at[i]))) ?? one.pay; if (all.name && all.name.length > 1) one.name = all.name.find(i => /name/.test(low(at[i]))) ?? one.name; return one;
  };
  const first = rows.slice(0, 20).findIndex(r => { const h = heading(r); return h && !h.team; });
  rows.forEach((r, n) => {
    if (!r.some(c => !blank(c))) return; const h = heading(r);
    if (n < first && !(h && h.team) && !r.some(v => digits(v).length >= 10)) return;         // a title above the headings
    if (h && h.team) { team = h.team; groups = null; return; } if (h && h.groups) { groups = h.groups; cols = null; team = null; return; } if (h) { cols = choose(h.cols, r, rows.slice(n + 1)); more = h.more || {}; groups = null; if (cols.shift !== undefined) out.shift = true; if (cols.team !== undefined) team = null; return; }
    const at = i => (i === undefined ? '' : r[i] ?? '');
    if (groups) { for (const g of groups) { const nm = readName(at(g.name)); if (nm && letters(nm) && !isTotal(nm)) add(nm, TEAM_ONE[g.team], { phone: at(g.phone), pay: at(g.pay ?? g.daily), daily: g.pay === undefined && g.daily !== undefined, joined: at(g.joined), code: at(g.code) }); } return; }
    if (cols && (cols.name !== undefined || cols.first !== undefined)) {
      const nm = cols.name !== undefined ? readName(at(cols.name)) : str(`${readName(at(cols.first))} ${readName(at(cols.last))}`); if (isTotal(nm) || (!letters(nm) && blank(at(cols.phone)) && blank(at(cols.team)))) return;
      return add(letters(nm) ? nm : '', at(cols.team), { phone: at(cols.phone), pay: at(cols.pay ?? cols.daily), daily: cols.pay === undefined && cols.daily !== undefined, joined: at(cols.joined), code: at(cols.code), more: Object.fromEntries(Object.entries(more).map(([k, i]) => [k, str(at(i))]).filter(x => x[1])) });
    }
    // No headings: the name is the first word, the work is the next, and the numbers tell themselves apart.
    const x = {}, tight = v => str(v).replace(/\s/g, '').toUpperCase(), mob = r.some(v => MOBILE.test(digits(v).slice(-10)) && digits(v).length <= 12);
    r = r.filter(v => { const k = blank(v) ? null : PAN.test(tight(v)) ? 'pan' : IFSC.test(tight(v)) ? 'ifsc' : !letters(v) && /^\d{9,18}$/.test(tight(v)) && !(MOBILE.test(digits(v).slice(-10)) && digits(v).length <= 12) && mob ? 'acct' : /^\d{1,4}[-/. ]\w{1,9}[-/. ]\d{2,4}$/.test(str(v)) && readDate(v, today) ? 'joined' : null; if (!k || x[k]) return true; x[k] = str(v); return false; });
    const c = r.filter(v => !blank(v) && !/@/.test(str(v))), phone = c.find(v => digits(v).length >= 10), text = c.filter(v => v !== phone && letters(v) && !readPay(v).v).filter(v => !isShift(v) || (out.shift = true, false)), nm = readName(text.find(v => !workHead(v))), rest = text.filter(v => readName(v) !== nm), work = rest.find(v => !['other', null].includes(workType(v))) ?? rest[0];
    if (!nm || isTotal(nm)) return; const pay = c.filter(v => v !== phone).map(v => readPay(v).v || 0).filter(v => v >= 100).sort((a, b) => b - a)[0];
    const { joined, ...more1 } = x; add(nm, work, { phone: phone ?? c.find(v => v !== phone && digits(v).length > 6), pay, joined, more: more1 });
  });
  return out;
}

/* ---------- text ---------- */
// The cells of pasted lines. A copy from Excel has tabs; a typed line has commas, and 16,000 stays one number.
export const cellsOf = text => String(text || '').split(/\r?\n/).map(l => (l.includes('\t') ? l.split('\t') : l.replace(/(^|[^\d])(\d{1,3}(?:,\d{2,3})*,\d{3})(?!\d)/g, (_, a, b) => a + b.replace(/,/g, '')).split(/[,;|]/)).map(c => c.trim())).map(r => (r.length === 1 ? r[0].split(/\s+[-–]\s+/) : r));
const MANY = { packer: ['packer', 'packers'], putaway: ['putaway', 'putaway'], si: ['shift incharge', 'shift incharges'], other: ['other staff', 'other staff'], house: ['housekeeping', 'housekeeping'], guard: ['security guard', 'security guards'] };
export const countText = L => TEAMS.map(t => [t, L.filter(p => p.team === t).length]).filter(x => x[1]).map(([t, n]) => `${n} ${MANY[t][n === 1 ? 0 : 1]}`).join(', ');
