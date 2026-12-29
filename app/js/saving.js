// What Zepto gives for the staff, what the staff costs, and what is saved. The main owner and the other owners see the same numbers, and only the main owner can set the amounts.
// The numbers are made in zpay.js. Nothing of this is in the staff app.
import * as C from './core.js';
import * as Z from './zpay.js';
import { box, put, hasDays, hasMonth } from './data.js';
import { sheetOf } from './files.js';
import { each, wide } from './storebar.js';
import { headline, sumBox, parts, rowsBox, fold } from './plain.js';
import { A, ui, esc, inr, day, ic, stores, oneStore, empty, form, close, go, render, save, today, team, seg, payMonthSelect, spanText, listSpan, monthName, plural, hint, paged, search, notHere, profitOf } from './ui.js';

const people = n => plural(n, 'person').replace('persons', 'people'), one = v => (v && v.pay ? C.num(v.pay) + C.num(v.att) : 0), roleName = t => (t === 'other' ? 'Other staff' : C.TEAM_ONE[t]);
const days = n => (n === 1 ? '1 day' : `${n} days`), setBtn = (s, l, c = 'main') => (box.view ? '' : `<button class="btn ${c}" data-do="manform" data-s="${esc(s.id)}">${l}</button>`);
// The same two words everywhere: saved, in green, when Zepto gives more than the staff costs. Paid extra, in red, when it gives less. So no amount needs a minus.
const word = n => (n < 0 ? 'paid extra' : 'saved'), Word = n => (n < 0 ? 'Paid extra' : 'Saved'), tone = n => (n < 0 ? 'fix' : 'good'), result = n => ({ v: inr(Math.abs(n)), c: tone(Math.round(n)), w: word(Math.round(n)) });
export const hasSaving = sts => sts.some(s => Z.hasRates(box.D, s.id));
const month1 = (s, m) => Z.saving(box.D, s.id, m, today(), sheetOf(s, m));

/* ---------- the tab under Money ---------- */
A.sview = el => { ui.sview = el.dataset.v; render(true); }; A.sshow = el => { ui.sshow = el.dataset.v; render(true); }; A.svfind = el => { ui.svq = el.value; };
export function savingTab(sts) {
  const page = body => `<section class="sec mny">${body}</section>`, none = (sel, t) => page(`<h1>Saving on salaries</h1>${sel}${t}`);
  if (!sts.length) return empty('No store yet', 'Add a store first.'); if (!hasSaving(sts)) return none('', empty('What does Zepto pay for each person?', box.view ? 'The main owner has not written it yet.' : 'Write it once for a store: packer, shift incharge, guard and so on. The app then shows what Zepto gives, what the staff costs, and what you save.', setBtn(sts[0], 'Set Zepto’s amounts')));
  const full = ui.sview === 'full', m = ui.sal, sp = C.paySpan(box.D.cfg, m), t = today(), sel = `<div class="mpick">${full ? '' : wide(payMonthSelect())}${seg('sview', [['att', 'By attendance'], ['full', 'A full month']], full ? 'full' : 'att')}</div>`;
  const got = full ? true : hasDays(sp.from, sp.to < t ? sp.to : t); if (got !== true) return none(sel, notHere(got));
  const X = sts.map(s => ({ s, x: Z.hasRates(box.D, s.id) ? (full ? Z.wholeMonth(box.D, s.id, t) : month1(s, m)) : null })), on = X.filter(q => q.x && q.x.on), L = on.flatMap(q => q.x.rows), T = Z.totals(L), run = !full && on.some(q => q.x.run), lots = sts.length > 1, adv = full ? 0 : Math.round(C.sum(L.map(x => C.num((x.r || {}).advance))));
  if (!on.length) return none(sel, `<p class="note">Zepto’s amounts start after ${spanText(m)}. Choose a newer month.</p>${rates(sts)}`);
  if (!L.length) return none(sel, `<p class="note">${lots ? 'These stores have' : `${esc(sts[0].name)} has`} no staff ${full ? 'yet' : `in ${spanText(m)}`}. The amounts of Zepto are ready, and the saving shows as soon as there are people.</p>${rates(sts)}`);
  const tip = hint(full ? 'The people, salaries and Zepto amounts of today, with everyone at work every day and off once a week. Weekly incentives, overtime and one-time bonuses are not in it.' : `Both sides are for the same days, ${listSpan(m, L)}. Zepto’s amount for a day is the monthly amount ÷ the days of the month. Weekly offs are paid, half a day is half, and an absence is not paid. A day that is not reported counts on neither side. One absence loses Zepto’s attendance bonus of the month. The salaries are the ones on the Salary page, with the weekly incentives. An advance is part of the salary.`);
  return page(`${headline({ name: `${Word(T.left)} on salaries${tip}`, n: Math.abs(T.left), c: tone(T.left), say: `${T.left < 0 ? 'The staff costs more than Zepto gives for it' : 'Zepto gives more than the staff costs'}${full ? ', when everyone comes every day' : run ? ', so far' : ''}.` })}${sel}
  ${sumBox([{ l: 'Zepto gives', s: full ? 'For a whole month' : 'For the days they came', n: T.give, k: 'svg', more: parts([[full ? 'Monthly amounts' : 'For the days', '', T.base], ['Attendance bonus', T.lost ? `${inr(T.lost)} lost by absences` : '', T.att]]) }, { l: 'The staff costs', s: 'Everything you pay for them', n: -T.cost, k: 'svc', more: parts(costLines(T).map(([l, n]) => [l, '', n])) + (adv ? `<p class="mut sm">${inr(adv)} of this was given before as an advance. So the Salary page has ${inr(adv)} less to pay.</p>` : '') }], { l: Word(T.left), n: Math.abs(T.left), c: tone(T.left) })}
  ${T.open ? `<p class="note"><b class="watch">${people(T.open)} without a salary ${T.open === 1 ? 'is' : 'are'} left out.</b>${box.view ? '' : ' <button class="link" data-do="nav" data-v="pays">Set it now</button>'}</p>` : ''}
  ${lots ? `<h2 class="mh2">Each store</h2>${each(s => { const q = X.find(y => y.s.id === s.id), x = q && q.x; return x && x.on && !x.rows.length ? { say: 'No staff yet. The amounts are ready' } : x && x.on ? (r => ({ say: people(x.n), v: r.v, c: r.c, sub: r.w }))(result(x.left)) : { say: box.view ? 'Zepto’s amounts are not written yet' : 'Set Zepto’s amounts first' }; })}` : ''}
  <h2 class="mh2">By work</h2>${sumBox(Z.byTeam(L).map(x => { const n = x.n - x.open - x.zepto; return { l: `${team(x.team)}${C.TEAM_NAME[x.team]}`, s: people(x.n), ...result(x.left), k: `svt${x.team}`, more: parts([['Zepto gives', full && n > 1 ? `${inr(x.give / n)} for each person` : '', x.give], ['The staff costs', full && n > 1 ? `${inr(x.cost / n)} for each person` : '', x.cost]]) }; }))}
  ${persons(L, lots, full, m)}
  <div class="folds">${full ? '' : onBill(sts, m)}${rates(sts)}${fold('svn', 'Good to know', notes(T, on, full, m, L))}${fold('svd', 'Downloads', `<div class="acts"><button class="btn" data-do="file" data-k="saving">${ic('down')}Excel</button><button class="btn" data-do="file" data-k="saving" data-h="pdf">${ic('down')}PDF</button></div>`)}</div>`);
}
// With Zepto's bill of that month: is there as much for the staff on it as in the amounts here?
const onBill = (sts, m) => sts.map(s => { if (!C.billOf(box.D, s.id, m) || hasMonth(m) !== true) return ''; const q = staffOnBill(profitOf(s, m)); return q ? fold(`svb${s.id}`, `Zepto’s bill of ${day(`${m}-01`, { month: 'long' })}${sts.length > 1 ? `, ${esc(s.name)}` : ''}`, `${parts([['For the staff on the bill', '', q.n]])}${q.more}`, `<span class="${q.c} b">${q.say}</span>`) : ''; }).join('');
// Every line of what the staff costs.
const costLines = x => [['Salaries', x.sal], ['Weekly incentives', x.prize], ['Overtime', x.ot], ['Extras and bonuses', x.more], ['Your PF and ESI share', x.er], ['Kept back or cut', -x.less]].filter(r => Math.round(r[1]));
// What someone may ask about the number.
function notes(T, on, full, m, L) {
  const out = [], n = L.filter(x => x.z.lost).length, sum = f => C.sum(on.map(q => f(q)));
  if (T.lost) out.push(`Absences lost ${inr(T.lost)} of Zepto’s attendance bonus, for ${people(n)}.`);
  if (T.off) out.push(`${days(T.off)} of paid leave ${T.off === 1 ? 'is' : 'are'} in the salaries, and Zepto does not pay ${T.off === 1 ? 'it' : 'them'}.`);
  if (T.none) out.push(`Zepto has no amount for the work of ${people(T.none)}, so their whole salary is a cost.`);
  if (T.zepto) out.push(`${people(T.zepto)} ${T.zepto === 1 ? 'is' : 'are'} on Zepto’s payroll: Zepto pays them directly.`);
  if (full) { const sp = C.paySpan(box.D.cfg, m), t = today(), p = hasDays(sp.from, sp.to < t ? sp.to : t) === true ? sum(q => (x => x.prize + x.ot)(month1(q.s, m))) : 0; out.push(`Weekly incentives and overtime are not in this.${p ? ` In ${monthName(m)} they are ${inr(p)}${m === C.payMonth(box.D.cfg, today()) ? ' so far.' : `, and with them ${inr(Math.abs(T.left - p))} is ${word(T.left - p)}.`}` : ''}`); }
  else { const w = sum(q => Z.wholeMonth(box.D, q.s.id, today()).left); out.push(`If everyone comes every day, ${inr(Math.abs(w))} is ${word(w)} in a month, before the weekly incentives. <button class="link" data-do="sview" data-v="full">See a full month</button>`); }
  out.push('This is a part of what Zepto pays on its bill, so it is already in the profit and is not added to it.');
  return out.map(x => `<p>${x}</p>`).join('');
}

/* ---------- each person ---------- */
const about = x => (x.kind === 'zepto' ? ', on Zepto’s payroll' : x.kind === 'open' ? ', <span class="watch b">no salary set yet</span>' : x.kind === 'none' ? ', Zepto gives nothing' : '');
function lines(x, full) {
  const { z } = x, L = []; if (x.kind === 'ok') { L.push([full ? 'Zepto, for a month' : `Zepto, ${inr(z.rate.pay)} a month, for ${n1(z.paid)} of ${z.dim} days`, z.base]); if (z.att) L.push(['Zepto’s attendance bonus', z.att]); if (z.lost) L.push([z.off && z.off === z.away ? 'Zepto’s attendance bonus, lost by leave' : 'Zepto’s attendance bonus, lost by an absence', 0]); }
  else L.push([x.kind === 'zepto' ? 'Zepto pays this person directly' : x.kind === 'open' ? 'Left out until a salary is set' : 'Zepto has no amount for this work', 0]);
  return [...L, ...costLines(x).map(([l, n]) => [l === 'Salaries' ? 'Salary' : l, -n]), [`<b>${Word(x.left)}</b>`, x.left, 1]];
}
const n1 = v => (Math.round(v * 10) / 10).toLocaleString('en-IN');
function persons(L, lots, full, m) {
  const q = (ui.svq || '').trim().toLowerCase(), over = L.filter(x => x.left < 0), cur = ui.sshow === 'over' && over.length ? 'over' : 'all', F = (cur === 'over' ? [...over].sort((a, b) => a.left - b.left) : L).filter(x => x.name.toLowerCase().includes(q)), P = paged('saving', F, `${full}${m}${cur}${q}${ui.store}`), name = id => (C.storeOf(box.D, id) || {}).name || '';
  const right = x => (x.kind === 'open' ? '<span class="mut">–</span>' : (r => `<b class="${r.c}">${r.v}</b><small>${r.w}</small>`)(result(x.left)));
  return `<h2 class="mh2">Each person</h2>${over.length ? `<div class="mpick">${seg('sshow', [['all', `Everyone, ${L.length}`], ['over', `Paid extra, ${over.length}`]], cur)}</div>` : ''}${L.length > 8 ? search('svfind', 'svfind', ui.svq, 'Search a name') : ''}<div class="list people plist" data-list="saving">${P.rows.map(x => `<details data-k="sv${esc(x.id)}"><summary><span class="pl"><b>${esc(x.name)}</b><small>${team(x.team)}${roleName(x.team)}${lots ? `, ${esc(name(x.storeId))}` : ''}${about(x)}</small></span><span class="pr">${right(x)}</span></summary><table class="sm"><tbody>${lines(x, full).map(([a, b, tot]) => `<tr><td>${a}</td><td class="n">${tot ? `<b class="${tone(b)}">${inr(Math.abs(b))}</b>` : inr(b)}</td></tr>`).join('')}</tbody></table><div class="acts">${box.view || x.kind === 'zepto' ? '' : `<button class="btn" data-do="payform" data-id="${esc(x.id)}">${x.kind === 'open' ? 'Set the salary' : 'Change salary'}</button>`}<button class="btn line" data-do="person" data-id="${esc(x.id)}">Open ${esc(x.name.split(' ')[0])}</button></div></details>`).join('') || `<div>${empty('Nobody here', 'Try another name or month.')}</div>`}</div>${P.nav}`;
}

/* ---------- what Zepto pays, for each kind of work ---------- */
const rates = sts => sts.filter(s => sts.length < 2 || Z.hasRates(box.D, s.id)).map(s => {
  const L = Z.versions((box.D.money[s.id] || {}).man), v = Z.ratesAt(box.D, s.id, today()) || L[0], next = L.find(x => x.from > today()); if (!v) return ''; const r = C.TEAMS.filter(t => v.r[t]);
  return fold(`svr${s.id}`, `What Zepto pays for each person${sts.length > 1 ? `, ${esc(s.name)}` : ''}`, `${parts(r.map(t => [`${team(t)}${roleName(t)}`, v.r[t].att ? `${inr(v.r[t].pay)} and ${inr(v.r[t].att)} attendance bonus` : '', one(v.r[t])]))}<p>A month, before GST${v.from ? `, from ${day(v.from)}` : ''}. Paid leave is ${v.leave ? 'paid by Zepto too' : 'not paid by Zepto'}.${next ? ` New amounts start on ${day(next.from)}.` : ''}</p>${box.view ? '' : `<div class="acts">${setBtn(s, 'Change', '')}</div>`}`);
}).join('');
// In a few words, for a line in a list.
export const ratesSay = storeId => { const v = Z.ratesAt(box.D, storeId, today()) || Z.versions((box.D.money[storeId] || {}).man)[0]; return v ? C.TEAMS.filter(t => v.r[t]).map(t => `${roleName(t)} ${inr(one(v.r[t]))}`).join(', ') : ''; };
A.manform = el => {
  // An empty form: the files of the app are public, so no real amount stands in the code.
  const s = C.storeOf(box.D, el && el.dataset.s) || oneStore(); if (!s) return; const L = Z.versions((box.D.money[s.id] || {}).man), old = L[L.length - 1], last = x => Z.versions((box.D.money[x.id] || {}).man).pop(), rest = stores().filter(x => x.id !== s.id), other = rest.map(last).find(Boolean);
  // Stores with the same amounts, or none, can be changed along with one tick. A store with amounts of its own has a tick that names it, so they are never lost by accident.
  const base = old || other, own = rest.filter(x => last(x) && base && !Z.sameRates(last(x), base)), like = rest.filter(x => !own.includes(x)), names = L => L.map(x => x.name).join(', ');
  const r = base ? base.r : {}, first = `${C.monthOf(today())}-01`, v = { leave: !!(base && base.leave), from: old ? old.from || '' : '', all: !base && like.length > 0, over: false };
  for (const t of C.TEAMS) { v[`p_${t}`] = r[t] ? r[t].pay : ''; v[`a_${t}`] = r[t] && r[t].att ? r[t].att : ''; }
  const rates = v => Object.fromEntries(C.TEAMS.map(t => [t, { pay: v[`p_${t}`], att: v[`a_${t}`] }]));
  // The date opens as it was saved. Other amounts start with this month, unless a day is picked.
  const start = w => (Z.sameRates(old, { r: rates(w), leave: w.leave }) ? old.from || '' : [first, old.from || ''].sort()[1]), words = (from, w) => (x => (x.from ? `These amounts count from ${day(x.from, { day: 'numeric', month: 'short', year: 'numeric' })}. The days before keep the ones from before.` : 'These amounts count for all days.'))(Z.newRates((box.D.money[s.id] || {}).man, rates(w), w.leave, from));
  form({ title: `What Zepto pays for staff, ${s.name}`, intro: 'For one person who comes the whole month, before GST. Leave a box empty if Zepto gives nothing for that work.', tip: 'Only the owners see this. It is not in the staff app, and store managers cannot open it.', v, f: [
    ...C.TEAMS.flatMap(t => [{ k: `p_${t}`, l: `${roleName(t)} ₹`, t: 'number' }, { k: `a_${t}`, l: 'Attendance bonus ₹', t: 'number' }]),
    { k: 'leave', l: 'Zepto also pays for paid leave', t: 'toggle', h: 'Zepto’s attendance report has nothing to pay for a day of leave, so it counts as a day away for Zepto. Turn this on only if Zepto pays you for it.' },
    ...(old ? [{ k: 'from', l: 'Starts from', t: 'date', wide: true, none: 'The beginning', auto: start, say: words, h: 'Days before this keep the old amounts. Leave it empty to correct a mistake from the beginning.' }] : []), ...(like.length ? [{ k: 'all', l: own.length ? `The same for ${names(like)}` : `The same for all ${stores().length} stores`, t: 'toggle' }] : []),
    ...(own.length ? [{ k: 'over', l: `Also replace the amounts of ${names(own)}`, t: 'toggle', h: `${own.length === 1 ? 'This store has' : 'These stores have'} other amounts than ${s.name}. Leave this off to keep them.` }] : [])],
  done: async v => {
    const r = rates(v), bare = C.TEAMS.find(t => C.num(r[t].att) > 0 && !(C.num(r[t].pay) > 0)); if (bare) return `Write the monthly amount for ${roleName(bare).toLowerCase()} too.`; if (!C.TEAMS.some(t => C.num(r[t].pay) > 0)) return 'Write at least one amount.';
    const to = [s, ...(v.all ? like : []), ...(v.over ? own : [])]; if (await save(async () => { for (const x of to) { const m = box.D.money[x.id] || {}; await put('money', x.id, { ...m, man: Z.newRates(m.man, r, v.leave, v.from) }); } }, 'Zepto’s amounts are saved')) { close(); render(true); } } });
};

/* ---------- in other places ---------- */
// One line on the Profit and the Salary page: what is saved with the salary list of a month. It is the number of this tab, and a tap opens it there.
export function savedRow(sts, m) {
  const sp = C.paySpan(box.D.cfg, m), t = today(); if (!hasSaving(sts) || sp.from > t || hasDays(sp.from, sp.to < t ? sp.to : t) !== true) return '';
  const X = sts.map(s => month1(s, m)).filter(x => x.rows.length); if (!X.length || !X.every(x => x.on)) return ''; const T = Z.totals(X.flatMap(x => x.rows)); if (!T.give) return '';
  return rowsBox([{ l: 'Saving on salaries', s: `Zepto gives ${inr(T.give)} for the ${day(`${m}-01`, { month: 'long' })} list${X.some(x => x.run) ? ' so far' : ''}`, ...result(T.left), act: `data-do="savego" data-m="${m}"` }]);
}
A.savego = el => go(box.view ? 'cash' : 'money', { moneyTab: 'saving', pm: el.dataset.m });
// What a bill has for the staff, next to the amounts that were written: {n, c, say, more}, or null when there is nothing to compare. The money for the staff is already inside what Zepto pays, so it is never added to the profit.
export function staffOnBill(p) {
  const x = p.bill && Z.inMonth(box.D, p.st.id, p.month, today(), p), b = x && x.bill; if (!b || b.part) return null; const near = Math.abs(b.gap) <= Math.max(1, x.give * 0.01);
  return { n: b.sum, c: near ? 'good' : b.gap < 0 ? 'fix' : '', say: near ? 'It matches your amounts' : b.gap < 0 ? `${inr(-b.gap)} less than your amounts. Ask Zepto why` : `${inr(b.gap)} more than your amounts`, more: parts([['By your amounts', '', x.give], ['Manpower on the bill', '', b.man], ...(b.inc ? [['Incentive on the bill', '', b.inc]] : []), ...(b.back ? [['Taken back on the bill', '', -b.back]] : [])]) };
}
