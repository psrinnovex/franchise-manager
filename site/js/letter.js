// Offer letter: fills the owner's own Word file and shows the same words on screen.
import * as C from './core.js';
import TEXT from './letter-text.js';
export const LETTER_DEFAULTS = { owner: 'Vanki Reddy Madhusudhan Reddy', reporting: 'Mr. Vanki Reddy Madhusudhan Reddy', reportTime: '9:00 am', probation: '3', extend: '3', incentive: 'As per policy, up to ₹2,500', hours: '9', break: '1', days: '6', casual: '12', earned: '15', absent: '3', notice1: '7', notice2: '30', court: 'Bengaluru, Karnataka', prefix: 'OL/DDK/' };
export const JOBS = ['Picker-Packer', 'Putaway Executive', 'Shift Incharge', 'Inventory Executive', 'Store Manager', 'Delivery Partner', 'Housekeeping'];
const JOB_OF = { packer: 'Picker-Packer', putaway: 'Putaway Executive', si: 'Shift Incharge', other: 'Housekeeping' }, WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const dmy = d => (d ? d.split('-').reverse().join('/') : '');
const time = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ':00'} ${h < 12 ? 'am' : 'pm'}`; };
export const clock = time;
const rs = n => Math.round(n).toLocaleString('en-IN');
export const NEED = [['name', 'Full name'], ['parent', 'Parent’s name'], ['address', 'Home address'], ['phone', 'Mobile number'], ['designation', 'Job'], ['joining', 'Joining date'], ['lastDate', 'Last date to join'], ['basic', 'Basic salary'], ['branchAddress', 'Store address'], ['pin', 'Store PIN code'], ['earned', 'Earned leave days'], ['casual', 'Casual and sick leave days']];

// Everything the letter needs, from the person, the store and the owner's settings. `own` holds what was typed for this letter.
export function lettersFields(D, s, own = {}, today) {
  const st = C.storeOf(D, s.storeId) || {}, set = { ...LETTER_DEFAULTS, ...(D.cfg.letter || {}) }, sl = st.letter || {}, pay = D.pay[s.id] || {}, sh = C.shiftsOf(st).find(x => x.name === s.shift) || C.shiftsOf(st)[0], amt = C.num(pay.amount) * (pay.mode === 'daily' ? 26 : 1);
  const f = {
    title: s.title || (s.parentOf === 'D' ? 'Ms.' : 'Mr.'), name: s.name, parent: s.parent ? `${s.parentOf === 'D' ? 'D/o' : 'S/o'} ${s.parent}` : '', address: s.address || '', phone: s.phone || '',
    designation: s.job || JOB_OF[s.team], reporting: set.reporting, date: dmy(today), ref: '', interview: '', joining: dmy(s.joined), reportTime: s.shift ? time(sh.start) : set.reportTime, lastDate: s.joined ? dmy(C.addDays(s.joined, 7)) : '',
    probation: set.probation, extend: set.extend, basic: amt ? rs(amt) : '', gross: amt ? rs(amt) : '', incentive: set.incentive, payDay: C.ordinal(D.cfg.payDay), shift: `${sh.name}, ${time(sh.start)} to ${time(sh.end)}`, hours: set.hours, break: set.break, days: set.days, off: C.has(s.off) && s.off !== '' ? WD[C.num(s.off)] : 'by roster',
    casual: set.casual, earned: set.earned, absent: set.absent, notice1: set.notice1, notice2: set.notice2, owner: set.owner, court: set.court, branch: sl.branch || st.name || '', branchAddress: sl.address || '', city: sl.city || 'Bengaluru', pin: sl.pin || '', sealed: '',
  };
  for (const k in own) if (own[k] !== undefined && own[k] !== '') f[k] = own[k];
  f.first = (own.first || f.name || '').split(' ')[0]; if (!f.interview) f.interview = f.date;
  return f;
}
export const missing = f => NEED.filter(([k]) => !String(f[k] || '').trim()).map(x => x[1]);
const put = (t, f, blank) => t.replace(/\{\{(\w+)\}\}/g, (_, k) => (k === 'sealed' ? '' : String(f[k] ?? '').trim() || blank(k)));

// On screen. `esc` makes every value safe to show.
export function letterHTML(f, esc, done) {
  const cell = t => esc(put(t, f, () => '\u0001')).replace(/\u0001/g, '<mark>to fill</mark>'), run = r => r.map(([t, b]) => (b ? `<b>${cell(t)}</b>` : cell(t))).join('');
  let h = '', li = false;
  for (const [k, v] of TEXT) {
    if (k === 'li' && !li) { h += '<ul>'; li = true; } if (k !== 'li' && li) { h += '</ul>'; li = false; }
    if (k === 't') h += `<table>${v.map((r, i) => `<tr>${r.map((c, j) => `<${i ? 'td' : 'th'}${j ? ' class="n"' : ''}>${cell(c)}</${i ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</table>`;
    else if (k === 'li') h += `<li>${run(v)}</li>`;
    else if (v[0] && String(v[0][0]).startsWith('Signature:')) h += done ? `<p class="signed">${done.sign ? `<svg viewBox="0 0 300 110" aria-label="Signature"><path d="${esc(done.sign)}"/></svg>` : ''}<b>${esc(done.name)}</b><br>${done.paper ? 'Signed on paper' : 'Accepted in the staff app'} on ${esc(done.when)}</p>` : `<p>${run(v)}</p>`;
    else h += k === 'h' ? `<h3>${run(v)}</h3>` : `<p>${run(v)}</p>`;
  }
  return h + (li ? '</ul>' : '');
}
// The Word file. Only the blanks change, so the layout stays exactly as the owner made it.
export async function letterDocx(f, done) {
  const { unzipSync, zipSync, strToU8, strFromU8 } = await import('../vendor/fflate.js');
  const { default: file } = await import('./letter-file.js'), z = unzipSync(Uint8Array.from(atob(file), c => c.charCodeAt(0)));
  const x = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const safe = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, x(v)]));
  let d = put(strFromU8(z['word/document.xml']), safe, () => '____________');
  if (done) d = d.replace(/Signature: _{5,}/, `Signature: ${done.paper ? 'Signed on paper' : 'Accepted in the staff app'}`).replace(/Date: _{5,}/, `Date: ${x(done.when)}`).replace(/Place: _{5,}/, `Place: ${x(f.city)}`);
  z['word/document.xml'] = strToU8(d);
  return zipSync(z, { level: 6 });
}
