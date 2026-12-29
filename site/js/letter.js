// Offer letter: fills the Word file and shows the same words on screen.
import * as C from './core.js';
import TEXT from './letter-text.js';
export const LETTER_DEFAULTS = { owner: 'Vanki Reddy Madhusudhan Reddy', reporting: 'Mr. Vanki Reddy Madhusudhan Reddy', reportTime: '9:00 am', probation: '3', extend: '3', incentive: 'As per the store’s weekly policy', hours: '9', break: '1', days: '6', casual: '12', earned: '15', absent: '3', notice1: '7', notice2: '30', court: 'Bengaluru, Karnataka', prefix: 'OL/DDK/' };
export const JOBS = ['Picker-Packer', 'Putaway Executive', 'Shift Incharge', 'Return Associate', 'Inventory Executive', 'Store Manager', 'Delivery Partner', 'Housekeeping'];
export const JOB_OF = { packer: 'Picker-Packer', putaway: 'Putaway Executive', si: 'Shift Incharge', ret: 'Return Associate', other: 'Housekeeping' };
// Someone who moves to another team does not keep the title of the old one, such as Picker-Packer. A title of their own stays.
export const oldTitle = (job, team) => !!job && Object.entries(JOB_OF).some(([t, j]) => t !== team && j.toLowerCase() === String(job).trim().toLowerCase());
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const dmy = d => (d ? d.split('-').reverse().join('/') : '');
const time = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ':00'} ${h < 12 ? 'am' : 'pm'}`; };
export const clock = time;
const rs = n => Math.round(n).toLocaleString('en-IN');
export const NEED = [['name', 'Full name'], ['parent', 'Parent’s name'], ['address', 'Home address'], ['phone', 'Mobile number'], ['designation', 'Job'], ['joining', 'Joining date'], ['lastDate', 'Last date to join'], ['basic', 'Basic salary'], ['branchAddress', 'Store address'], ['pin', 'Store PIN code'], ['earned', 'Earned leave days'], ['casual', 'Casual and sick leave days']];

// Everything the letter needs, from the person, the store and the owner's settings. `own` holds what was typed for this letter.
export function lettersFields(D, s, own = {}, today) {
  const st = C.storeOf(D, s.storeId) || {}, set = { ...LETTER_DEFAULTS, ...(D.cfg.letter || {}) }, sl = st.letter || {}, pay = C.rateOn(D.pay[s.id] || {}, s.joined && s.joined > today ? s.joined : today), sh = C.shiftsOf(st).find(x => x.name === s.shift) || C.shiftsOf(st)[0], amt = C.num(pay.amount) * (pay.mode === 'daily' ? 26 : 1), att = C.attOf(C.cfgOf(D, s), pay);
  const f = {
    title: s.title || (s.parentOf === 'D' || s.parentOf === 'W' || s.gender === 'F' ? 'Ms.' : 'Mr.'), name: s.name, parent: s.parent ? `${C.REL[s.parentOf] || 'S/o'} ${s.parent}` : '', address: s.address || '', phone: s.phone || '',
    designation: s.job || (C.isManager(D, s) ? C.jobOf(D, s) : JOB_OF[s.team]), reporting: set.reporting, date: dmy(today), ref: '', interview: '', joining: dmy(s.joined), reportTime: s.shift ? time(sh.start) : set.reportTime, lastDate: s.joined ? dmy(C.addDays(s.joined, 7)) : '',
    probation: set.probation, extend: set.extend, basic: amt ? rs(amt - att) : '', attbonus: att ? rs(att) : '', ...(att ? { attname: ATT2 } : {}), gross: amt ? rs(amt) : '', incentive: set.incentive, payDay: C.ordinal(D.cfg.payDay), shift: s.shift ? `${sh.name}, ${time(sh.start)} to ${time(sh.end)}` : 'as given in the roster', hours: set.hours, break: set.break, days: set.days, off: C.has(s.off) && s.off !== '' ? WD[C.num(s.off)] : 'by roster',
    casual: set.casual, earned: set.earned, absent: set.absent, notice1: set.notice1, notice2: set.notice2, ...(C.noSalaryRule(D) && !C.zeptoPaid(s) ? { nonotice: NONOTICE } : {}), owner: C.employer(D, s.storeId).owner || set.owner, court: set.court, branch: sl.branch || st.name || '', branchAddress: sl.address || '', city: sl.city || 'Bengaluru', pin: sl.pin || '', sealed: '',
  };
  for (const k in own) if (own[k] !== undefined && own[k] !== '') f[k] = own[k];
  f.first = (own.first || f.name || '').split(' ')[0]; if (!f.interview) f.interview = f.date;
  return f;
}
// The line of the attendance bonus. A new letter says the rule of today in its own field (`attname`). A letter without that field was made before 28 December 2026 and keeps its words.
const ATT = 'Attendance Bonus (not earned in a month with an absence)', ATT2 = `Attendance Bonus (₹${C.ABSENT_CUT} less for each of the first ${C.ABSENT_FEW} days absent in a salary month. From the ${C.ordinal(C.ABSENT_FEW + 1)} one on, each takes off one day’s salary)`;
// Leaving without the notice. A new letter says it in its own field (`nonotice`), as one more line of clause 12, after CLAUSE. A letter without that field keeps its words.
const CLAUSE = 'We may terminate your services without notice for serious misconduct', NONOTICE = 'If you leave without serving this notice in full, salary that has not been paid to you by then will not be paid, as far as the law allows.';
export const missing = f => NEED.filter(([k]) => !String(f[k] || '').trim()).map(x => x[1]);
const put = (t, f, blank) => t.replace(/\{\{(\w+)\}\}/g, (_, k) => (k === 'sealed' ? '' : String(f[k] ?? '').trim() || blank(k)));

/* On screen. `esc` makes every value safe to show. The words are the ones of the Word file, in the same order; only the look is made for a phone:
   a head like the one of the payslips, a card for the salary, a number for each clause, and boxes to tick for the papers (.mletter in kit.css). */
export function letterHTML(f, esc, done) {
  const cell = t => esc(put(t, f, () => '\u0001')).replace(/\u0001/g, '<mark>to fill</mark>'), run = r => r.map(([t, b]) => (b ? `<b>${cell(t)}</b>` : cell(t))).join('');
  const two = t => t.split('\n').map(l => { const k = l.indexOf(': '), v = l.slice(k + 2); return `<p><span>${cell(l.slice(0, k + 1))}</span> ${/^_+$/.test(v) ? '<u></u>' : `<b>${cell(v)}</b>`}</p>`; }).join('');   // "Date: 28/12/2026", or a line to write on
  const name = t => { const k = t.indexOf(' ('); return k < 0 ? cell(t) : `${cell(t.slice(0, k))} <small>${cell(t.slice(k + 1))}</small>`; };   // what a part of the salary is called, and the rule behind it in smaller letters
  let h = '', li = false, part = false; const end = () => { if (li) h += '</ul>'; li = false; }, begin = c => { end(); h += `${part ? '</div>' : ''}<div class="olp${c ? ` ${c}` : ''}">`; part = true; };
  for (const [k, v0, is] of TEXT) {
    const v = k === 't' ? v0.flatMap(r => (r[1] === '{{incentive}}' && f.attbonus ? [[put(f.attname || ATT, f, () => ''), '{{attbonus}}'], r] : [r])) : v0;
    if (k === 'li' && !li) { h += '<ul>'; li = true; } if (k !== 'li') end();
    if (is === 'title') h += `<header class="olh"><h2>${run(v)}</h2>`; else if (is === 'from') h += `<p>${run(v)}</p></header>`; else if (is === 'meta') { h += `<div class="olm">${two(v[0][0])}</div>`; begin('olto'); }
    else if (is === 'to') { const [, who, ...rest] = v[1][0].split('\n'); h += `<p>${run([v[0]])}\n<strong>${cell(who)}</strong>\n${cell(rest.join('\n'))}</p>`; } else if (is === 'subject') h += `<p class="ols">${run(v)}</p>`;
    else if (k === 't') h += `<table>${v.map((r, i) => `<tr${i === v.length - 1 ? ' class="sum"' : ''}>${r.map((c, j) => `<${i ? 'td' : 'th'}${j ? ` class="n${i && /^[\d,]+$/.test(put(c, f, () => '')) ? ' num' : ''}"` : ''}>${j || !i ? cell(c) : name(c)}</${i ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</table>`;
    else if (k === 'li') h += `<li>${run(v)}</li>${f.nonotice && String(v[0][0]).startsWith(CLAUSE) ? `<li>${cell('{{nonotice}}')}</li>` : ''}`;
    else if (is === 'sign') h += done ? `<div class="signed"><p>${done.sign ? `<svg viewBox="0 0 300 110" role="img" aria-label="Signature"><path d="${esc(done.sign)}"/></svg>` : ''}<b>${esc(done.name)}</b><br>${done.paper ? 'Signed on paper' : 'Accepted in the staff app'} on ${esc(done.when)}</p></div>` : `<div class="olg">${two(v[0][0])}</div>`;
    else if (k === 'h') { begin(is ? `ol-${is}` : ''); const t = v[0][0], [, no, rest] = /^(\d+)\. (.*)$/.exec(t) || []; h += `<h3>${no ? `<i>${no}<span class="vh">.</span></i> <span>${cell(rest)}</span>` : run(v)}</h3>`; }
    else { if (is === 'end') begin('ol-end'); h += `<p${is === 'owner' ? ' class="olo"' : ''}>${run(v)}</p>`; }
  }
  end(); return `${h}</div>`;
}
// The offer in short, above the letter: the job, the salary and when to come. Everything in it is also in the letter. `w`: the words, in the language of the app. `day` writes a date.
export function letterShort(f, esc, ic, w, day) {
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1).replace(/ (am|pm)\b/g, '\u00a0$1'), on = /^\d\d\/\d\d\/\d{4}$/.test(f.joining || '') ? day(f.joining.split('/').reverse().join('-')) : f.joining, L = [['store', w.joining, on], ['clock', w.shift, f.shift], ['calendar', w.off, f.off]].filter(x => x[2]);
  return `<section class="olf" aria-label="${esc(w.short)}"><p class="olj"><b>${esc(f.designation || '')}</b><span>${esc(f.branch || '')}</span></p>${f.gross ? `<p class="olr"><b>₹${esc(f.gross)}</b><span>${esc(w.gross)}${f.attbonus ? `<br>${esc(w.bonus)}: ₹${esc(f.attbonus)}` : ''}</span></p>` : ''}<dl>${L.map(([i, k, v]) => `<div>${ic(i)}<dt>${esc(k)}</dt><dd>${esc(cap(v))}</dd></div>`).join('')}</dl></section>`;
}
// The Word file, made by online/letter-make.mjs from the same words. Only the blanks change here.
export async function letterDocx(f, done) {
  const { unzipSync, zipSync, strToU8, strFromU8 } = await import('../vendor/fflate.js');
  const { default: file } = await import('./letter-file.js'), z = unzipSync(Uint8Array.from(atob(file), c => c.charCodeAt(0)));
  const x = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const safe = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, x(v)]));
  let w = strFromU8(z['word/document.xml']);
  if (f.attbonus) { const i = w.indexOf('{{incentive}}'), a = w.lastIndexOf('<w:tr ', i), e = w.indexOf('</w:tr>', i) + 7, row = w.slice(a, e); w = w.slice(0, a) + row.replace('Performance Incentive (if applicable)', f.attname ? '{{attname}}' : ATT).replace('{{incentive}}', '{{attbonus}}').replace(/ w14:(paraId|textId)="[^"]*"/g, '') + w.slice(a); }
  if (f.nonotice) { const i = w.indexOf(CLAUSE), a = w.lastIndexOf('<w:p ', i), e = w.indexOf('</w:p>', i) + 6; if (i > 0 && a > 0) w = w.slice(0, e) + w.slice(a, e).replace(/(<w:t[^>]*>)[^<]*(?=<\/w:t>)/, '$1{{nonotice}}').replace(/ w14:(paraId|textId)="[^"]*"/g, '') + w.slice(e); }
  let d = put(w, safe, () => '____________');
  if (done) d = d.replace(/Signature: _{5,}/, `Signature: ${done.paper ? 'Signed on paper' : 'Accepted in the staff app'}`).replace(/Date: _{5,}/, `Date: ${x(done.when)}`).replace(/Place: _{5,}/, `Place: ${x(f.city)}`);
  z['word/document.xml'] = strToU8(d);
  return zipSync(z, { level: 6 });
}
