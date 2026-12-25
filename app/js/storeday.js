// The store report: the numbers that Zepto gives once a day for the whole store, such as orders, items in one order, losses and late orders.
// This is the owner's and the manager's screen. In the staff app any shift incharge can send it.
import * as C from './core.js';
import { box, saveDay, saveCfg, newId } from './data.js';
import { tr } from './lang.js';
import { dayBoxes, lossText, readNums, plain } from './daybox.js';
import { strip, fill, ACCEPT } from './proof.js';
import { A, ui, esc, n0, n1, inr, dayName, ic, stores, close, form, confirm, render, save, toast, now, today, $, opt, hint } from './ui.js';

const T = (k, v) => tr(0, k, v), R = () => ui.rep, st = () => C.storeOf(box.D, R().storeId), rec = () => C.storeRep(box.D, R().storeId, R().date), lastDay = () => (C.dayReady(today(), now()) ? today() : C.addDays(today(), -1));
const proofs = () => ((box.D.days.find(d => d.storeId === R().storeId && d.date === R().date) || {}).proof || {})[C.STORE] || [], where = () => ({ store: R().storeId, date: R().date, slot: C.STORE });
export function openDay() {
  const r = R(); if (!st() || st().active === false) r.storeId = (ui.store !== 'all' && C.storeOf(box.D, ui.store) ? ui.store : (stores()[0] || {}).id) || '';
  if (!r.date || r.date > lastDay()) r.date = lastDay(); const s = rec(), k = `${r.storeId}|${r.date}`, at = (s && s.done) || 0; if (r.dayKey === k && r.day && (r.dayDirty || at <= (r.dayBase || 0))) return;
  Object.assign(r, { dayKey: k, day: Object.fromEntries(Object.entries((s && s.done && s.n) || {}).filter(x => x[1] !== null)), dayDirty: false, dayBase: at });
}
// The choice between one shift and the whole store, above both reports.
export const kindTabs = whole => `<div class="cseg" role="group" aria-label="Report"><button data-do="repkind" data-v="" aria-pressed="${!whole}">${T('dshift')}</button><button data-do="repkind" data-v="1" aria-pressed="${!!whole}">${T('dwhole')}</button></div>`;
export function dayView() {
  openDay(); const r = R(), s = rec(), done = !!(s && s.done), by = done && s.by && s.by.k !== 'o' ? s.by : null, more = box.D.cfg.dayMore || [], wait = by && !s.ok, odd = wait ? C.oddText(C.dayOdd(s.n || {})) : [];
  return `<div class="wrap"><section class="sec"><div class="head"><h1>${T('dstore')}</h1>${done && !r.dayDirty ? `<span class="tag good" id="savedtag">${ic('ok')} Saved</span>` : ''}</div>${kindTabs(1)}
  <div class="g2" style="margin-top:16px">${stores().length > 1 ? `<label class="f w">Store<select class="in" id="r-store" data-ch="dstoreset">${stores().map(x => opt(x.id, x.name, r.storeId)).join('')}</select></label>` : ''}<label class="f">Date<input type="date" id="r-date" data-ch="ddateset" value="${r.date}" max="${lastDay()}" data-req></label></div>
  <p class="mut sm" style="margin-top:10px">${T('dhow')} A shift incharge, the manager or you can add it.</p>
  ${by ? `<div class="note" style="margin-top:14px"><b>${esc(by.name)} sent this report</b> on ${new Date(s.done).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}. ${s.ok ? 'It is checked.' : 'It already counts.'}${odd.length ? `<br><b class="fix">Looks odd:</b> ${esc(odd.join(' '))}` : ''}${wait && box.admin && !r.dayDirty ? '<div class="acts"><button class="btn main" data-do="dayok">Numbers are right</button></div>' : ''}</div>` : ''}
  <div class="dgrid">${dayBoxes({ n: r.day, cfg: box.D.cfg, t: T, extra: box.admin && !box.view ? `<div class="acts" style="margin-top:${more.length ? 14 : 4}px"><button class="btn half" data-do="dayadd">${ic('plus')}Add your own number</button>${more.length ? '<button class="btn half" data-do="dayless">Change these</button>' : ''}</div>` : '' })}</div>
  ${box.cloud && box.cloud.proof ? `<div class="card" style="margin-top:14px"><div class="pfrow" style="margin-top:0"><h3>Proof${box.admin || box.D.cfg.proof === false ? '' : hint('At least one photo or file of the Zepto screen is needed. The owners check it.')}</h3><label class="link" tabindex="0">${ic('plus')}Add photo or file<input type="file" accept="${ACCEPT}" multiple data-ch="dayproof" hidden></label></div>${proofs().length ? strip(proofs(), where(), 'data-do') : `<p class="mut sm">${box.admin || box.D.cfg.proof === false ? 'None yet. You do not need one.' : '<b class="watch">None yet.</b> One photo or file is needed.'}</p>`}</div>` : ''}
  ${done && box.admin && !box.view ? '<button class="link fix" data-do="daydel" style="margin-top:14px">Remove this store report</button>' : ''}</section><div class="pad"></div></div>
  <div class="save"><div><p id="live">${liveText()}</p><button class="btn on" data-do="saveday">Save report</button></div></div>`;
}
export const dayAfter = () => fill($('#view'), box.cloud && box.cloud.proof);
function liveText() {
  const n = R().day, x = C.dayOf(box.D, st(), { date: R().date, shifts: { [C.STORE]: { done: 1, n } } }), L = C.LOSSES.some(k => C.has(n[k])) ? x.loss : null;
  return `<b>${x.orders != null ? `${n0(x.orders)} orders` : 'No orders yet'}</b><br>${[x.upo != null ? `${n1(x.upo)} items an order` : '', x.ontime != null ? `${n1(x.ontime)}% on time` : '', L != null ? `${inr(L)} lost` : ''].filter(Boolean).join(', ') || 'Fill the numbers you have'}`;
}
document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.dn; if (!k || ui.view !== 'report' || !R().day) return; R().day[k] = e.target.value; R().dayDirty = true; $('#live').innerHTML = liveText(); const d = $('[data-dsum]'); if (d) d.textContent = lossText(plain(R().day), T); const tag = $('#savedtag'); if (tag) tag.remove(); });
const leave = next => { const f = () => { R().day = null; R().dayDirty = false; next(); render(true); }; if (R().dayDirty) { confirm('You have numbers here that are not saved. Leave without saving?', 'Leave', f); render(true); } else f(); };
A.dstoreset = el => { const v = el.value; leave(() => { R().storeId = v; }); };
A.ddateset = el => { const v = el.value; if (v && v <= lastDay()) leave(() => { R().date = v; }); else { toast('The store report comes after the day ends', true); render(true); } };
// Both reports keep what is typed when the choice changes, so nothing is lost by looking at the other one.
A.repkind = el => {
  const w = !!el.dataset.v, r = R(), to = k => { const [a, d] = String(k || '').split('|'); if (a && d) { r.storeId = a; r.date = d; } }; if (w === C.isStore(r.shift)) return;
  if (w) { r.back = r.shift; r.shift = C.STORE; if (r.dayDirty) to(r.dayKey); if (!r.date || r.date > lastDay()) r.date = lastDay(); }
  else { r.shift = r.back || (st() ? C.shiftsOf(st())[0].name : ''); if (r.dirty && r.key) { to(r.key); r.shift = r.key.split('|')[2]; } }
  render(true); scrollTo(0, 0);
};
A.dayok = () => save(() => saveDay(R().storeId, R().date, { shifts: { [C.STORE]: { ok: Date.now() } } }), 'Checked').then(() => render(true));
A.dayproof = async el => { const f = [...el.files]; el.value = ''; if (!f.length) return; const r = await box.cloud.proof.add(f, where(), (i, n) => toast(`Sending proof ${i} of ${n}`)); if (r.error) toast({ file: 'That kind of file cannot be added. Use a photo, PDF, Excel or CSV.', big: 'That file is too big.', many: 'There are already 12 files here.', image: 'That photo could not be opened.' }[r.error] || 'The proof did not send. Check your internet and add it again.', true); else toast('Proof added'); render(true); };
A.saveday = () => {
  const r = R(), x = readNums(r.day, box.D.cfg); if (x.error === 'empty') return toast('Fill at least one number', true); if (x.error) return toast(`Check "${C.DAYNUMS.some(q => q[3] === x.name) ? T('d_' + C.DAYNUMS.find(q => q[3] === x.name)[0]) : x.name}": it must be a number${/%|time|util|adher/i.test(x.name) ? ', at most 100 for a percent' : ''}`, true);
  if (!box.admin && box.cloud && box.D.cfg.proof !== false && !proofs().length) return toast('Add a photo or file of the Zepto screen first. The owners check it.', true);
  const odd = C.oddText(C.dayOdd(x.n)), write = async () => { const at = Date.now(); if (await save(() => saveDay(r.storeId, r.date, { shifts: { [C.STORE]: { done: at, by: { k: box.admin ? 'o' : 'm', id: null, name: box.admin ? null : (box.me || {}).name || 'Manager' }, ok: null, n: x.n, orders: x.n.orders } } }), 'Store report saved')) { r.dayDirty = false; r.day = null; render(true); } };
  if (odd.length) confirm(`Please look again. ${odd.join(' ')} Save anyway?`, 'Save anyway', write); else write();
};
A.daydel = () => confirm(`Remove the store report of ${dayName(R().date).toLowerCase()}? Its numbers no longer count. The photos stay.`, 'Remove', () => save(() => saveDay(R().storeId, R().date, { shifts: { [C.STORE]: { done: 0, by: null, ok: null, orders: null, n: Object.fromEntries(C.dayNums(box.D.cfg).map(x => [x[0], null])) } } }), 'Removed').then(() => { R().day = null; R().dayDirty = false; render(true); }));
const KIND = [['n', 'A count'], ['rs', 'Rupees'], ['pct', 'A percent'], ['min', 'Minutes'], ['d', 'A number with decimals']];
const ownForm = x => form({ title: x ? 'Change this number' : 'Add your own number', intro: 'A number of the whole store that Zepto shows you each day. It gets its own box here and in the staff app.', v: x || { kind: 'n' }, f: [{ k: 'name', l: 'Name', req: true, wide: true, p: 'As it is written in Zepto' }, { k: 'kind', l: 'What it is', t: 'select', wide: true, o: KIND }], del: x ? { label: 'Remove', ask: `Remove the box "${x.name}"? Numbers already saved stay in the reports.`, sure: 'Remove', run: () => save(() => saveCfg({ dayMore: (box.D.cfg.dayMore || []).filter(y => y.id !== x.id) }), 'Removed').then(() => render(true)) } : null, done: async v => { const name = v.name.trim().replace(/[<>"]/g, '').slice(0, 40), L = box.D.cfg.dayMore || []; if (!name) return 'Write a name.'; if (L.some(y => y.name.toLowerCase() === name.toLowerCase() && (!x || y.id !== x.id)) || C.DAYNUMS.some(q => T('d_' + q[0]).toLowerCase() === name.toLowerCase())) return 'There is already a box with this name.'; if (!x && L.length >= 12) return 'There can be up to 12 of your own numbers.'; if (await save(() => saveCfg({ dayMore: x ? L.map(y => (y.id === x.id ? { ...y, name, kind: v.kind } : y)) : [...L, { id: 'x' + newId(), name, kind: v.kind }] }), 'Saved')) { close(); render(true); } } });
A.dayadd = () => ownForm(null);
A.dayless = () => { const L = box.D.cfg.dayMore || []; if (L.length === 1) return ownForm(L[0]); form({ title: 'Your own numbers', intro: 'Which one do you want to change or remove?', ok: 'Open', f: [{ k: 'id', l: 'Number', t: 'select', wide: true, o: L.map(x => [x.id, x.name]) }], v: { id: L[0].id }, done: async v => { close(); setTimeout(() => ownForm(L.find(x => x.id === v.id)), 60); } }); };
