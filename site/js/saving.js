// What Zepto gives for the staff, what the staff costs, and what is left of it. The main owner and the other owners see the same numbers, and only the main owner can set the amounts.
// The numbers are made in zpay.js. Nothing of this is in the staff app.
import * as C from './core.js';
import * as Z from './zpay.js';
import { box, put, hasDays } from './data.js';
import { sheetOf } from './files.js';
import { daysSay } from './bank.js';
import { each, wide } from './storebar.js';
import { A, ui, esc, inr, day, ic, stores, oneStore, empty, form, close, render, save, today, team, seg, payMonthSelect, spanText, monthName, plural, hint, paged, search, notHere } from './ui.js';

const people = n => plural(n, 'person').replace('persons', 'people'), one = v => (v && v.pay ? C.num(v.pay) + C.num(v.att) : 0), roleName = t => (t === 'other' ? 'Other staff' : C.TEAM_ONE[t]);
const days = n => (n === 1 ? '1 day' : `${n} days`), left = n => `<b class="${n < 0 ? 'fix' : 'good'}">${inr(n)}</b>`, setBtn = (s, l, c = 'main') => (box.view ? '' : `<button class="btn ${c}" data-do="manform" data-s="${esc(s.id)}">${l}</button>`);
export const hasSaving = sts => sts.some(s => Z.hasRates(box.D, s.id));
const month1 = (s, m) => Z.saving(box.D, s.id, m, today(), sheetOf(s, m));

/* ---------- the tab under Money ---------- */
A.sview = el => { ui.sview = el.dataset.v; render(true); }; A.sshow = el => { ui.sshow = el.dataset.v; render(true); }; A.svfind = el => { ui.svq = el.value; };
export function savingTab(sts) {
  if (!sts.length) return empty('No store yet', 'Add a store first.'); if (!hasSaving(sts)) return `<section class="sec"><h1>Saving on salaries</h1>${empty('What does Zepto pay for each person?', box.view ? 'The main owner has not written it yet.' : 'Write it once for a store: packer, shift incharge, guard and so on. The app then shows what each person brings, what they cost, and what is left.', setBtn(sts[0], 'Set Zepto’s amounts'))}</section>`;
  const full = ui.sview === 'full', m = ui.sal, sp = C.paySpan(box.D.cfg, m), t = today(), sel = `<div class="g2" style="margin-top:14px">${wide(payMonthSelect())}</div>`, tabs = `<div style="max-width:420px;margin-top:14px">${seg('sview', [['att', 'By attendance'], ['full', 'A full month']], full ? 'full' : 'att')}</div>`;
  const got = full ? true : hasDays(sp.from, sp.to < t ? sp.to : t); if (got !== true) return `<section class="sec"><h1>Saving on salaries</h1>${tabs}${sel}${notHere(got)}</section>`;
  const X = sts.map(s => ({ s, x: Z.hasRates(box.D, s.id) ? (full ? Z.wholeMonth(box.D, s.id, t) : month1(s, m)) : null })), on = X.filter(q => q.x && q.x.on), L = on.flatMap(q => q.x.rows), T = Z.totals(L), run = !full && on.some(q => q.x.run), lots = sts.length > 1;
  const head = `<span class="big ${T.left < 0 ? 'fix' : ''}">${inr(Math.abs(T.left))}</span><p class="lead">${full ? (T.left < 0 ? 'short each month, if everyone comes every day' : 'left each month, if everyone comes every day') : `${T.left < 0 ? 'short: the staff costs more than Zepto gives' : 'left from what Zepto gives for the staff'}${run ? ', so far' : ''}`}</p>`;
  if (!on.length) return `<section class="sec"><h1>Saving on salaries</h1>${tabs}${full ? '' : sel}<p class="note">Zepto’s amounts start after ${spanText(m)}. Choose a newer month.</p></section>${rates(sts)}`;
  if (!L.length) return `<section class="sec"><h1>Saving on salaries</h1>${tabs}${full ? '' : sel}<p class="note">${lots ? 'These stores have' : `${esc(sts[0].name)} has`} no staff ${full ? 'yet' : `in ${spanText(m)}`}. The amounts of Zepto are ready, and the saving shows as soon as there are people.</p></section>${rates(sts)}`;
  return `<section class="sec">${head}${tabs}${full ? '' : sel}</section>
  <div class="half"><section class="sec"><div class="card"><h2>${full ? 'A full month' : 'What it is made of'}${hint(full ? 'The people, salaries and Zepto amounts of today, with everyone at work every day and off once a week. Weekly prizes, overtime and one-time bonuses are not in it.' : `Both sides are for the same days, ${spanText(m)}. Zepto’s amount for a day is the monthly amount ÷ the days of the month. Weekly offs are paid, half a day is half, and an absence is not paid. A day that is not reported yet counts as a normal day on both sides. One absence loses Zepto’s attendance bonus of the month. The salaries are the ones on the Salary page, with your prizes. An advance is part of the salary.`)}</h2>${flow(T, full)}${notes(T, on, full, m, L)}</div></section>
  <section class="sec"><div class="card"><h2>By the work they do</h2>${roles(L, full)}</div></section></div>
  ${lots ? `<section class="sec"><h2>Each store</h2>${each(s => { const q = X.find(y => y.s.id === s.id), x = q && q.x; return x && x.on && !x.rows.length ? { say: 'No staff yet. The amounts are ready' } : x && x.on ? { say: `${people(x.n)}<br>Zepto gives ${inr(x.give)}, the staff costs ${inr(x.cost)}`, v: inr(x.left), c: x.left < 0 ? 'fix' : 'good', sub: x.left < 0 ? 'short' : 'left' } : { say: box.view ? 'Zepto’s amounts are not written yet' : 'Set Zepto’s amounts first' }; })}</section>` : ''}
  ${persons(L, lots, full, m)}${rates(sts)}
  <div class="acts" style="margin-top:16px"><button class="btn" data-do="file" data-k="saving">${ic('down')}Excel</button><button class="btn" data-do="file" data-k="saving" data-h="pdf">${ic('down')}PDF</button></div>`;
}
const parts = L => `<div class="mparts">${L.map(([l, n]) => `<span>${l}</span><span>${n}</span>`).join('')}</div>`;
// Zepto's money first, then every line of what the staff costs, then what is left.
const costLines = x => [['Salaries', x.sal], ['Weekly prizes', x.prize], ['Overtime', x.ot], ['Extras and bonuses', x.more], ['Your PF and ESI share', x.er], ['Cuts', -x.less]].filter(r => Math.round(r[1]));
const flow = (T, full) => { const mx = Math.max(T.give, T.cost, 1); return `<div class="flow svf"><div><b>Zepto gives</b><b>${inr(T.give)}</b><div class="bar"><i class="good" style="width:${(T.give / mx) * 100}%"></i></div>${T.att ? parts([[full ? 'Monthly amounts' : 'For the days', inr(T.base)], ['Attendance bonus', inr(T.att)]]) : ''}</div>${costLines(T).map(([l, n]) => `<div><span>${l}</span><span>${inr(-n)}</span><div class="bar"><i style="width:${(Math.max(0, n) / mx) * 100}%"></i></div></div>`).join('')}<div class="tot"><b>${T.left < 0 ? 'Short' : 'Left'}</b><b class="big2 ${T.left < 0 ? 'fix' : 'good'}">${inr(T.left)}</b></div></div>`; };
// What someone should know before trusting the number.
function notes(T, on, full, m, L) {
  const out = [], n = L.filter(x => x.z.lost).length, sum = f => C.sum(on.map(q => f(q)));
  if (T.open) out.push(`<b class="watch">${people(T.open)} without a salary ${T.open === 1 ? 'is' : 'are'} left out.</b>${box.view ? '' : ' <button class="link" data-do="nav" data-v="pays">Set it now</button>'}`);
  if (T.lost) out.push(`Absences lost ${inr(T.lost)} of Zepto’s attendance bonus, for ${people(n)}.`);
  if (T.off) out.push(`${days(T.off)} of paid leave ${T.off === 1 ? 'is' : 'are'} in the salaries, and Zepto does not pay ${T.off === 1 ? 'it' : 'them'}.`);
  if (T.none) out.push(`Zepto has no amount for the work of ${people(T.none)}, so their whole salary is a cost.`);
  if (T.zepto) out.push(`${people(T.zepto)} ${T.zepto === 1 ? 'is' : 'are'} on Zepto’s payroll: Zepto pays them directly.`);
  if (full) { const sp = C.paySpan(box.D.cfg, m), t = today(), p = hasDays(sp.from, sp.to < t ? sp.to : t) === true ? sum(q => (x => x.prize + x.ot)(month1(q.s, m))) : 0; out.push(`Weekly prizes and overtime are not in this.${p ? ` In ${monthName(m)} they are ${inr(p)}${m === C.payMonth(box.D.cfg, today()) ? ' so far.' : `, and with them the month is ${inr(Math.abs(T.left - p))} ${T.left < p ? 'short' : 'in plus'}.`}` : ''}`); }
  else { const w = sum(q => Z.wholeMonth(box.D, q.s.id, today()).left); out.push(`If everyone comes every day, ${w < 0 ? `the month is ${inr(-w)} short` : `${inr(w)} is left in a month`}, before prizes.<br><button class="link" data-do="sview" data-v="full">See a full month</button>`); }
  return out.map(x => `<p class="mut sm" style="margin-top:10px">${x}</p>`).join('');
}
const roles = (L, full) => `<div class="cwrap"><table class="ctab ppl svt"><thead><tr><th>Work</th><th>Zepto gives</th><th>Staff cost</th><th>Left</th></tr></thead><tbody>${Z.byTeam(L).map(x => { const n = x.n - x.open - x.zepto, e = v => (full && n > 1 ? `<br><small class="mut">${inr(v / n)}</small>` : ''); return `<tr><th scope="row">${team(x.team)}${C.TEAM_NAME[x.team]}<br><small class="mut">${people(x.n)}</small></th><td>${inr(x.give)}${e(x.give)}</td><td>${inr(x.cost)}${e(x.cost)}</td><td>${left(x.left)}${e(x.left)}</td></tr>`; }).join('')}</tbody></table></div>${full ? '<p class="mut sm" style="margin-top:10px">The small numbers are for one person, on average.</p>' : ''}`;

/* ---------- each person ---------- */
const about = x => (x.kind === 'zepto' ? `On Zepto’s payroll${x.cost ? `, costs ${inr(x.cost)}` : ''}` : x.kind === 'open' ? '<span class="watch b">No salary set yet</span>' : `${x.kind === 'none' ? 'Zepto gives nothing' : `Zepto gives ${inr(x.give)}`}, costs ${inr(x.cost)}`);
function lines(x, full) {
  const { z } = x, L = []; if (x.kind === 'ok') { L.push([full ? 'Zepto, for a month' : `Zepto, ${inr(z.rate.pay)} a month, for ${n1(z.paid)} of ${z.dim} days`, z.base]); if (z.att) L.push(['Zepto’s attendance bonus', z.att]); if (z.lost) L.push([z.off && z.off === z.away ? 'Zepto’s attendance bonus, lost by leave' : 'Zepto’s attendance bonus, lost by an absence', 0]); }
  else L.push([x.kind === 'zepto' ? 'Zepto pays this person directly' : x.kind === 'open' ? 'Left out until a salary is set' : 'Zepto has no amount for this work', 0]);
  return [...L, ...costLines(x).map(([l, n]) => [l === 'Salaries' ? 'Salary' : l, -n]), [x.left < 0 ? '<b>Short</b>' : '<b>Left</b>', x.left, 1]];
}
const n1 = v => (Math.round(v * 10) / 10).toLocaleString('en-IN');
function persons(L, lots, full, m) {
  const q = (ui.svq || '').trim().toLowerCase(), over = L.filter(x => x.left < 0), cur = ui.sshow === 'over' && over.length ? 'over' : 'all', F = (cur === 'over' ? [...over].sort((a, b) => a.left - b.left) : L).filter(x => x.name.toLowerCase().includes(q)), P = paged('saving', F, `${full}${m}${cur}${q}${ui.store}`), name = id => (C.storeOf(box.D, id) || {}).name || '';
  return `<section class="sec"><h2>Each person</h2>${over.length ? `<div style="max-width:420px;margin-bottom:12px">${seg('sshow', [['all', `Everyone, ${L.length}`], ['over', `Cost more, ${over.length}`]], cur)}</div>` : ''}${L.length > 8 ? search('svfind', 'svfind', ui.svq, 'Search a name') : ''}<div class="list people" data-list="saving">${P.rows.map(x => `<details data-k="sv${esc(x.id)}"><summary style="color:inherit"><span class="row"><span><b>${esc(x.name)}</b><br><span class="mut sm" style="font-weight:400">${team(x.team)}${roleName(x.team)}${lots ? `, ${esc(name(x.storeId))}` : ''}<br>${about(x)}</span></span><span class="r">${x.kind === 'open' ? '<span class="mut">–</span>' : `${left(x.left)}<br><span class="mut sm" style="font-weight:400">${x.left < 0 ? 'short' : 'left'}</span>`}</span></span></summary><table class="sm"><tbody>${lines(x, full).map(([a, b, tot]) => `<tr><td>${a}</td><td class="n">${tot ? left(b) : inr(b)}</td></tr>`).join('')}</tbody></table><div class="acts">${box.view || x.kind === 'zepto' ? '' : `<button class="btn" data-do="payform" data-id="${esc(x.id)}">${x.kind === 'open' ? 'Set the salary' : 'Change salary'}</button>`}<button class="btn line" data-do="person" data-id="${esc(x.id)}">Open ${esc(x.name.split(' ')[0])}</button></div></details>`).join('') || `<div>${empty('Nobody here', 'Try another name or month.')}</div>`}</div>${P.nav}</section>`;
}

/* ---------- what Zepto pays, for each kind of work ---------- */
const rates = sts => sts.filter(s => sts.length < 2 || Z.hasRates(box.D, s.id)).map(s => {
  const L = Z.versions((box.D.money[s.id] || {}).man), v = Z.ratesAt(box.D, s.id, today()) || L[0], next = L.find(x => x.from > today()); if (!v) return ''; const r = C.TEAMS.filter(t => v.r[t]);
  return `<section class="sec"><details class="acc" data-k="svr${esc(s.id)}"${sts.length < 2 ? ' open' : ''}><summary>${sts.length > 1 ? `<span><b>What Zepto pays, ${esc(s.name)}</b><br><span class="mut sm" style="font-weight:400">${esc(ratesSay(s.id))}</span></span>` : '<b>What Zepto pays for each person</b>'}</summary><div class="list">${r.map(t => `<div class="row"><span>${team(t)}${roleName(t)}${v.r[t].att ? `<br><span class="mut sm">${inr(v.r[t].pay)} and ${inr(v.r[t].att)} attendance bonus</span>` : ''}</span><b>${inr(one(v.r[t]))}</b></div>`).join('')}</div><p class="mut sm" style="margin-top:10px">A month, before GST${v.from ? `, from ${day(v.from)}` : ''}. Paid leave is ${v.leave ? 'paid by Zepto too' : 'not paid by Zepto'}.${next ? ` New amounts start on ${day(next.from)}.` : ''}</p>${box.view ? '' : `<div class="acts">${setBtn(s, 'Change', '')}</div>`}</details></section>`;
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
// One line under the salaries: what Zepto gives for them. It opens the tab.
export function savingLine(sts, m, act = box.view ? 'lmtab' : 'moneytab') {
  const X = sts.map(s => month1(s, m)).filter(x => x.rows.length); if (!X.length || !X.every(x => x.on)) return ''; const T = Z.totals(X.flatMap(x => x.rows)); if (!T.give) return '';
  return `<p style="margin-top:12px"><button class="link" data-do="${act}" data-v="saving" style="text-align:left"><span>Zepto gives ${inr(T.give)} for them. ${T.left < 0 ? `<b class="fix">${inr(-T.left)} short</b>` : `<b class="good">${inr(T.left)} left</b>`}</span>${ic('next')}</button></p>`;
}
// For the profit of a month. The money for the staff is already inside what Zepto pays on the bill, so it is never added to the profit.
export function savingBox(p) {
  const x = Z.inMonth(box.D, p.st.id, p.month, today(), p); if (!x) return ''; const b = x.bill, near = b && Math.abs(b.gap) <= Math.max(1, x.give * 0.01);
  return `<div class="note svb"><p class="row"><b>${x.left < 0 ? 'Short' : 'Saved'} on salaries, ${daysSay(x.from, x.to)}</b><b class="${x.left < 0 ? 'fix' : 'good'}">${inr(x.left)}</b></p>Zepto gives ${inr(x.give)} for the staff by your amounts, and the salaries of these days are ${inr(x.cost)}. ${p.bill ? 'This is a part of Zepto’s bill, so it is already in the profit.' : p.was ? 'This is a part of the estimate above, so it is already in the profit.' : p.ready ? 'It is not added to the profit, which follows the payment terms you typed.' : 'This is not the profit yet: rent, electricity and the other parts come with Zepto’s bill.'}${x.open ? ` ${people(x.open)} without a salary ${x.open === 1 ? 'is' : 'are'} left out.` : ''}${b && !b.part ? `<br><b>On Zepto’s bill:</b> ${inr(b.sum)} for staff${b.inc || b.back ? ` (manpower ${inr(b.man)}${b.inc ? `, incentive ${inr(b.inc)}` : ''}${b.back ? `, taken back ${inr(b.back)}` : ''})` : ''}. ${near ? '<span class="good b">It matches your amounts.</span>' : b.gap < 0 ? `<span class="fix b">${inr(-b.gap)} less than your amounts. Ask Zepto why.</span>` : `<span class="b">${inr(b.gap)} more than your amounts.</span>`}` : ''}</div>`;
}
