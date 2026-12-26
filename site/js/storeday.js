// The store report: what Zepto gives once a day for the whole store. First the two lists with everyone in them (packers: IPP and orders, putaway: quantity), read from photos or files,
// then the numbers of the day, such as orders, items in one order, losses and late orders.
// This is the owner's and the manager's screen. In the staff app any shift incharge can send it.
import * as C from './core.js';
import { box, saveDay, saveCfg, newId } from './data.js';
import { tr } from './lang.js';
import { dayBoxes, lossText, soldText, readNums, plain, wholeLists, wholeParts, wholeLabel, ratesText, joinWhole } from './daybox.js';
import { intake, readKeys } from './intake.js';
import { addOutbound, outDays, outNums, outOdd, outDiff, outFix, outDrop, outProof, outCheck, numName } from './outbound.js';
import { strip, fill, ACCEPT } from './proof.js';
import { A, ui, esc, n0, n1, inr, dayName, ic, plural, stores, close, form, confirm, render, save, toast, now, today, $, opt, hint } from './ui.js';

const T = (k, v) => tr(0, k, v), R = () => ui.rep, st = () => C.storeOf(box.D, R().storeId), rec = () => C.storeRep(box.D, R().storeId, R().date), lastDay = () => (C.dayReady(today(), now()) ? today() : C.addDays(today(), -1));
const proofs = () => ((box.D.days.find(d => d.storeId === R().storeId && d.date === R().date) || {}).proof || {})[C.STORE] || [], where = () => ({ store: R().storeId, date: R().date, slot: C.STORE });
export function openDay() {
  const r = R(); if (!st() || st().active === false) r.storeId = (ui.store !== 'all' && C.storeOf(box.D, ui.store) ? ui.store : (stores()[0] || {}).id) || '';
  if (!r.date || r.date > lastDay()) r.date = lastDay(); const s = rec(), k = `${r.storeId}|${r.date}`, at = (s && s.done) || 0; if (r.dayKey === k && r.day && (r.dayDirty || at <= (r.dayBase || 0))) return;
  Object.assign(r, { dayKey: k, day: Object.fromEntries(Object.entries((s && s.done && s.n) || {}).filter(x => x[1] !== null)), dayDirty: false, dayBase: at, ...(w => ({ ppl: w ? w.people : {}, rest: w ? w.rest : [] }))(C.wholeOf(box.D, st(), r.date)), wread: [], wodd: [], wwarn: [], wsaid: '', outOnly: true }); fromOut();
}
// The numbers of the Outbound photos for the day on the screen go into its boxes. outOnly: nothing else on the screen waits to be saved.
function fromOut() {
  const r = R(), o = r.outb; r.oread = []; if (!o || !o.j.days[r.date]) return; const odd = outOdd(o, r.date);
  for (const [k, v] of Object.entries(outNums(o, r.date))) { r.oread.push(k); if (String(plain({ v: r.day[k] ?? '' }).v) === String(v)) continue; r.day[k] = v; if (!odd.includes(k)) { if (!r.dayDirty) r.outOnly = true; r.dayDirty = true; } }
}
const typed = () => { R().dayDirty = true; R().outOnly = false; }, dword = d => C.toDate(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }), numsOf = d => { const s = C.storeRep(box.D, R().storeId, d); return s && s.done ? s.n || {} : {}; }, theDays = () => outDays(R().outb, d => d <= lastDay());
// The card of Zepto's Outbound screen: how to add it, and what was read for every day.
function outCard() {
  const r = R(), L = theDays(), X = L.map(d => [d, outDiff(r.outb, d, numsOf(d))]), todo = X.filter(([, x]) => x.fresh || x.change.length), odd = X.flatMap(([d, x]) => x.odd.map(k => [d, k])), late = r.outb ? outDays(r.outb).length - L.length : 0;
  const what = x => [x.fresh ? `${x.fresh} new` : '', x.change.length ? `${x.change.length} change` : '', x.odd.length ? `${x.odd.length} to check` : ''].filter(Boolean).join(', ') || 'Saved';
  return `<h2 class="h2s">${T('mtitle')}${hint(T('mwhy'))}</h2><p class="mut sm">${T('mhow')}</p><label class="btn upb" tabindex="0" style="margin-top:12px">${ic('photo')}${T('mbtn')}<input type="file" id="ophoto" accept="image/*" multiple data-ch="wholeup" hidden></label><p class="mut sm" id="oread" role="status" style="margin-top:10px">${esc(r.osaid || '')}</p>
  ${L.length ? `<div class="odays">${X.map(([d, x]) => `<button data-do="outday" data-v="${d}" aria-pressed="${d === r.date}"><b>${dword(d)}</b><span class="tag ${x.odd.length ? 'watch' : x.fresh || x.change.length ? 'mutt' : 'good'}">${what(x)}</span></button>${x.change.length ? `<p class="mut sm">${esc(x.change.slice(0, 4).map(([k, a, b]) => `${numName(k, box.D.cfg, T)} ${n1x(a)} → ${n1x(b)}`).join(', '))}${x.change.length > 4 ? ` and ${x.change.length - 4} more` : ''}</p>` : ''}`).join('')}</div>${late ? `<p class="mut sm">${plural(late, 'day')} in the photo ${late === 1 ? 'is' : 'are'} not over yet and ${late === 1 ? 'is' : 'are'} left out.</p>` : ''}${outCheck(r.outb, odd, { t: T, act: 'data-do', ic, dt: dword, cfg: box.D.cfg })}
  ${todo.length ? `<button class="btn main" data-do="outsave" style="margin-top:12px;width:100%">${todo.length === 1 ? `Save ${dword(todo[0][0])}` : `Save all ${todo.length} days`}</button>` : ''}` : ''}`;
}
const n1x = v => C.num(v).toLocaleString('en-IN', { maximumFractionDigits: 2 }), outAgain = () => { const e = $('#outcard'); if (e) e.innerHTML = outCard(); };
// The people of the store who can be in the lists, and anyone who is in them already.
const crew = () => box.D.staff.filter(p => p.storeId === R().storeId && !C.isSupport(p) && (p.active !== false || R().ppl[p.id])), lists = () => ({ people: R().ppl, rest: R().rest }), rates = () => C.shiftRates(box.D, st(), R().date);
// The choice between one shift and the whole store, above both reports.
export const kindTabs = whole => `<div class="cseg" role="group" aria-label="Report"><button data-do="repkind" data-v="" aria-pressed="${!whole}">${T('dshift')}</button><button data-do="repkind" data-v="1" aria-pressed="${!!whole}">${T('dwhole')}</button></div>`;
export function dayView() {
  openDay(); const r = R(), s = rec(), done = !!(s && s.done), by = done && s.by && s.by.k !== 'o' ? s.by : null, more = box.D.cfg.dayMore || [], wait = by && !s.ok, odd = wait ? C.oddText(C.dayOdd(s.n || {})) : [];
  return `<div class="wrap"><section class="sec"><div class="head"><h1>${T('dstore')}</h1>${done && !r.dayDirty ? `<span class="tag good" id="savedtag">${ic('ok')} Saved</span>` : ''}</div>${kindTabs(1)}
  <div class="g2" style="margin-top:16px">${stores().length > 1 ? `<label class="f w">Store<select class="in" id="r-store" data-ch="dstoreset">${stores().map(x => opt(x.id, x.name, r.storeId)).join('')}</select></label>` : ''}<label class="f">Date<input type="date" id="r-date" data-ch="ddateset" value="${r.date}" max="${lastDay()}" data-req></label></div>
  <p class="mut sm" style="margin-top:10px">${T('dhow')} A shift incharge, the manager or you can add it.</p>
  ${by ? `<div class="note" style="margin-top:14px"><b>${esc(by.name)} sent this report</b> on ${new Date(s.done).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}. ${s.ok ? 'It is checked.' : 'It already counts.'}${odd.length ? `<br><b class="fix">Looks odd:</b> ${esc(odd.join(' '))}` : ''}${wait && box.admin && !r.dayDirty ? '<div class="acts"><button class="btn main" data-do="dayok">Numbers are right</button></div>' : ''}</div>` : ''}
  <div class="card" style="margin-top:16px"><h2 class="h2s">${T('wtitle')}${hint(T('wwhy'))}</h2><div id="wparts">${wholeParts(r.ppl, r.rest, T, ic)}</div>
  <div class="up2"><label tabindex="0"><span class="ic1 g">${ic('list')}</span><b>Excel or CSV</b><input type="file" id="wfile" accept=".xlsx,.xlsm,.xls,.csv,.tsv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" multiple data-ch="wholeup" hidden></label><label tabindex="0"><span class="ic1 b">${ic('photo')}</span><b>Photo or screenshot</b><input type="file" id="wphoto" accept="image/*" multiple data-ch="wholeup" hidden></label></div>
  <p class="mut sm" id="reading" role="status">${esc(r.wsaid || T('whint'))}</p>${(r.wwarn || []).map(w => `<p class="note bad"><b class="fix">Look here:</b> ${esc(w)}</p>`).join('')}<div id="wodd">${oddOnes()}</div></div>
  <div class="dgrid">${wholeLists({ ...lists(), ppl: r.ppl, staff: crew(), rates: rates(), min: box.D.cfg.minUtil, t: T, read: r.wread, odd: r.wodd })}</div>
  <h2 style="margin-top:26px">${T('wother')}</h2>
  <div class="card" id="outcard" style="margin:12px 0 14px">${outCard()}</div>
  <div class="dgrid">${dayBoxes({ n: r.day, cfg: box.D.cfg, t: T, ph: { orders: C.wholeSum(lists()).orders }, sales: C.wantSales(box.D, r.storeId), read: r.oread || [], odd: r.outb ? outOdd(r.outb, r.date) : [], extra: box.admin && !box.view ? `<div class="acts" style="margin-top:${more.length ? 14 : 4}px"><button class="btn half" data-do="dayadd">${ic('plus')}Add your own number</button>${more.length ? '<button class="btn half" data-do="dayless">Change these</button>' : ''}</div>` : '' })}</div>
  ${box.cloud && box.cloud.proof ? `<div class="card" style="margin-top:14px"><div class="pfrow" style="margin-top:0"><h3>Proof${box.admin || box.D.cfg.proof === false ? '' : hint('At least one photo or file of the Zepto screen is needed. The owners check it.')}</h3><label class="link" tabindex="0">${ic('plus')}Add photo or file<input type="file" accept="${ACCEPT}" multiple data-ch="dayproof" hidden></label></div>${proofs().length ? strip(proofs(), where(), 'data-do') : `<p class="mut sm">${box.admin || box.D.cfg.proof === false ? 'None yet. You do not need one.' : '<b class="watch">None yet.</b> One photo or file is needed.'}</p>`}</div>` : ''}
  ${done && box.admin && !box.view ? '<button class="link fix" data-do="daydel" style="margin-top:14px">Remove this store report</button>' : ''}</section><div class="pad"></div></div>
  <div class="save"><div><p id="live">${liveText()}</p><button class="btn on" data-do="saveday">Save report</button></div></div>`;
}
const oddOnes = () => { const L = R().wodd || []; return !L.length ? '' : `<div class="gap odd"><b>${plural(L.length, 'number')} not clear in the photo</b><p>Look at the photo and check ${L.length === 1 ? 'it' : 'each one'}. The mark goes when you open the box.</p><div class="gapc">${L.slice(0, 8).map(k => { const i = k.lastIndexOf('.'), id = k.slice(0, i), q = k.slice(i + 1); return `<button data-do="gapto" data-to="w-${esc(id)}-${q}">${esc((C.staffOf(box.D, id) || {}).name || '')}: ${wholeLabel(q, T)}</button>`; }).join('')}${L.length > 8 ? `<span>and ${L.length - 8} more</span>` : ''}</div></div>`; };
export const dayAfter = () => fill($('#view'), box.cloud && box.cloud.proof);
function liveText() {
  const n = R().day, x = C.dayOf(box.D, st(), { date: R().date, shifts: { [C.STORE]: { done: 1, n, ...lists() } } }), w = C.wholeSum(lists()), L = C.LOSSES.some(k => C.has(n[k])) ? x.loss : null;
  return `<b>${x.orders != null ? `${n0(x.orders)} orders` : 'No orders yet'}</b><br>${[w.packers ? plural(w.packers, 'packer') : '', w.units != null ? `${n0(w.units)} put away` : '', x.upo != null ? `${C.r2(x.upo)} items an order` : '', x.ontime != null ? `${n1(x.ontime)}% on time` : '', L != null ? `${inr(L)} lost` : ''].filter(Boolean).slice(0, 3).join(', ') || 'Add the photos or fill the numbers you have'}`;
}
const soldNow = () => { const e = $('[data-sold]'); if (e) e.textContent = soldText(R().day, C.wholeSum(lists()).orders); };
document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.dn; if (!k || ui.view !== 'report' || !R().day) return; R().day[k] = e.target.value; if (R().outb && R().outb.j.days[R().date]) { const v = plain({ v: e.target.value }).v; outFix(R().outb, R().date, k, v === '' ? null : C.has(v) ? Number(v) : v); R().dayDirty = true; outAgain(); } else typed(); clean(e.target); $('#live').innerHTML = liveText(); soldNow(); const d = $('[data-dsum]'); if (d) d.textContent = lossText(plain(R().day), T); const tag = $('#savedtag'); if (tag) tag.remove(); });
// The boxes of the two lists.
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.wk; if (!k || ui.view !== 'report' || !R().ppl) return; const id = e.target.closest('[data-wp]').dataset.wp; R().ppl[id] = { ...(R().ppl[id] || {}), [k]: e.target.value }; typed(); seen(e.target); e.target.classList.remove('read'); drawn();
});
// A box of the numbers: the mark goes when a person has looked at it.
const clean = el => { const b = el.closest('.dnb'); if (b) b.classList.remove('odd', 'read'); };
document.addEventListener('focusout', e => { const k = e.target.dataset && e.target.dataset.dn; if (!k || ui.view !== 'report' || !R().outb || !e.target.closest('.dnb.odd')) return; outFix(R().outb, R().date, k); clean(e.target); if (C.has(plain({ v: R().day[k] }).v)) R().dayDirty = true; outAgain(); });
document.addEventListener('change', e => { const w = e.target.dataset && e.target.dataset.ov; if (w && ui.view === 'report') looked(w, e.target.value); });
function looked(w, val) {
  const [d, k] = w.split('|'), r = R(), v = plain({ v: String(val).trim() }).v; if (v !== '' && !(C.has(v) && C.num(v) >= 0)) return toast('It must be a number', true); outFix(r.outb, d, k, v === '' ? null : Number(v));
  if (d === r.date) { r.day[k] = v; r.dayDirty = true; const e = $(`#dn-${CSS.escape(k)}`); if (e) { e.value = v; clean(e); } $('#live').innerHTML = liveText(); soldNow(); } outAgain();
}
A.outok = el => { const i = el.closest('.ock').querySelector('input'); looked(el.dataset.v, i.value); };
A.outday = el => { const v = el.dataset.v; if (v === R().date) { const e = $('#outcard + .dcard') || $('#outcard').nextElementSibling; return e && e.scrollIntoView({ block: 'start', behavior: 'smooth' }); } leave(() => { R().date = v; }); };
// Every day of the photos is saved at once. The lists of a day stay as they are, and numbers that were not clear are left out until somebody has looked at them.
A.outsave = () => {
  const r = R(), o = r.outb, L = theDays().map(d => [d, outDiff(o, d, numsOf(d))]).filter(([, x]) => x.fresh || x.change.length); if (!L.length) return; if (r.dayDirty && !r.outOnly && L.some(([d]) => d === r.date)) return toast('Save the report on the screen first. The button is at the bottom.', true);
  const P = []; for (const [d, x] of L) { const c = readNums({ ...numsOf(d), items: null, ...x.use }, box.D.cfg, true); if (c.error) return toast(`${dword(d)}, "${c.name}": it must be a number${c.kind === 'pct' ? ', at most 100 for a percent' : ''}`, true); P.push([d, c.n, x]); }
  const left = P.reduce((a, [, , x]) => a + x.odd.length, 0), ch = P.reduce((a, [, , x]) => a + x.change.length, 0), odd = P.flatMap(([d, n]) => C.oddText(C.dayOdd(n)).map(q => `${dword(d)}: ${q}`)), ask = [...(ch ? [`${plural(ch, 'saved number')} will change.`] : []), ...(left ? [`${plural(left, 'number')} not clear in the photo ${left === 1 ? 'is' : 'are'} left out. You can add ${left === 1 ? 'it' : 'them'} later.`] : []), ...odd];
  const write = async () => {
    // A manager gives a photo with every report, so each day gets the photos that show it.
    const pf = box.cloud && box.cloud.proof, need = !box.admin && pf && box.D.cfg.proof !== false, has = d => (((box.D.days.find(q => q.storeId === r.storeId && q.date === d) || {}).proof || {})[C.STORE] || []).length;
    if (need) for (const [i, [d]] of P.entries()) if (!has(d)) { const F = outProof(o, d).map(j => o.photos[j].f).filter(Boolean), q = F.length ? await pf.add(F, { store: r.storeId, date: d, slot: C.STORE }, (a, b) => osay(`Sending proof for ${dword(d)}: ${a} of ${b} (day ${i + 1} of ${P.length})`)) : { error: 'none' }; if (q.error) { osay(''); return toast(BAD[q.error] || 'The proof did not send. Check your internet and try again.', true); } }
    const at = Date.now(), by = { k: box.admin ? 'o' : 'm', id: null, name: box.admin ? null : (box.me || {}).name || 'Manager' };
    const ok = await save(async () => { for (const [d, n] of P) await saveDay(r.storeId, d, { shifts: { [C.STORE]: { done: at, by, ok: null, n, orders: n.orders ?? (C.storeRep(box.D, r.storeId, d) || {}).orders ?? null } } }); }, P.length === 1 ? `Saved: ${dword(P[0][0])}` : `${P.length} days saved`);
    if (ok) { r.osaid = P.length === 1 ? `${dword(P[0][0])} is saved.` : `${P.length} days are saved.`; if (P.some(([d]) => d === r.date)) { r.dayDirty = false; r.day = null; } render(true); }
  };
  if (ask.length) confirm(`${P.length === 1 ? dword(P[0][0]) : `${P.length} days`}: ${ask.join(' ')} Save?`, 'Save', write); else write();
};
const osay = m => { R().osaid = m; const e = $('#oread'); if (e) e.textContent = m; };
document.addEventListener('focusout', e => { if (ui.view === 'report' && e.target.dataset && e.target.dataset.wk) seen(e.target); });
const seen = el => { if (!el.classList.contains('odd')) return; el.classList.remove('odd'); const k = `${el.closest('[data-wp]').dataset.wp}.${el.dataset.wk}`; R().wodd = R().wodd.filter(x => x !== k); $('#wodd').innerHTML = oddOnes(); };
function drawn() { const w = C.wholeSum(lists()); $('#wparts').innerHTML = wholeParts(R().ppl, R().rest, T, ic); for (const k of ['orders', 'units']) { const e = $(`[data-ws="${k}"]`); if (e) e.textContent = n0(w[k] || 0); } const o = $('#dn-orders'), l = $('[data-wleft]'); if (o) o.placeholder = w.orders ?? ''; soldNow(); if (l) l.innerHTML = ratesText(R().ppl, rates(), crew(), T, box.D.cfg.minUtil); $('#live').innerHTML = liveText(); const tag = $('#savedtag'); if (tag) tag.remove(); }
A.wadd = el => { const id = el.value; if (!id) return; R().ppl[id] = { ...(R().ppl[id] || {}), ...(el.dataset.wadd === 'packer' ? { ipp: '', orders: '' } : { units: '' }) }; typed(); render(true); const e = $(`#w-${CSS.escape(id)}-${el.dataset.wadd === 'packer' ? 'ipp' : 'units'}`); if (e) { e.scrollIntoView({ block: 'center' }); e.focus({ preventScroll: true }); } };
A.wholeup = async el => {
  const files = [...el.files], r = R(), key = r.dayKey, w0 = where(), low = el.id === 'ophoto'; el.value = ''; if (!files.length || r.wbusy) return; const say = m => { if (low) return osay(m); r.wsaid = m; const e = $('#reading'); if (e) e.textContent = m; }; r.wbusy = true;
  const now2 = C.wholeSum(lists()), x = await intake(files, { list: crew().filter(p => p.active !== false), whole: true, own: box.D.cfg.dayMore || [], step: say, got: { packer: now2.packers > 0, putaway: now2.putters > 0, wantPut: true } }).finally(() => { r.wbusy = false; }), days = x.days || [];
  // Proof of the day on the screen. Photos of the Outbound screen without this day are not proof for it.
  const mine = files.filter((f, i) => { const m = days.find(q => q.file === i); return !m || m.days[w0.date]; }); if (mine.length && box.cloud && box.cloud.proof) { const p = await box.cloud.proof.add(mine, w0, (i, n) => say(`Sending proof ${i} of ${n}`)); if (p.error) toast(BAD[p.error] || 'The proof did not send. Check your internet and add it again.', true); }
  if (key.split('|')[0] !== r.storeId) return; if (days.length) { r.outb = addOutbound(r.outb, days.map(m => ({ ...m, f: files[m.file] })), Object.fromEntries([...new Set(days.flatMap(m => Object.keys(m.days)))].map(d => [d, numsOf(d).orders])), box.D.cfg); if (r.day) fromOut(); }
  const lists2 = Object.keys(x.kinds || {}).length > 0; if (r.dayKey !== key) { if (days.length) render(true); return; }
  if (x.error) { say(x.error); r.wwarn = []; return render(true); }
  if (lists2) { const j = joinWhole(lists(), x, x.kinds), had = new Set(r.wread), now1 = readKeys(x); Object.assign(r, { ppl: j.people, rest: j.rest, wread: [...new Set([...had, ...now1])], wodd: [...new Set([...r.wodd.filter(k => !now1.includes(k)), ...(x.odd || [])])] }); typed(); }
  r.wwarn = x.warn || []; const said = `${x.said} Compare with the photo, then save.`; r.osaid = days.length ? said : ''; r.wsaid = lists2 ? said : low ? '' : x.said;
  render(true); const g = lists2 ? $('.note.bad') || $('.gap.odd') || $('#reading') : $('#outcard'); if (g) g.scrollIntoView({ block: lists2 ? 'center' : 'start', behavior: 'smooth' });
};
const BAD = { file: 'That kind of file cannot be added. Use a photo, PDF, Excel or CSV.', big: 'That file is too big.', many: 'There are already 12 files here.', image: 'That photo could not be opened.' };
const leave = next => { const f = () => { R().day = null; R().dayDirty = false; next(); render(true); }; if (R().dayDirty && !R().outOnly) { confirm('You have numbers here that are not saved. Leave without saving?', 'Leave', f); render(true); } else f(); };
A.dstoreset = el => { const v = el.value; leave(() => { R().storeId = v; R().outb = null; R().osaid = ''; }); };
A.ddateset = el => { const v = el.value; if (v && v <= lastDay()) leave(() => { R().date = v; }); else { toast('The store report comes after the day ends', true); render(true); } };
// Both reports keep what is typed when the choice changes, so nothing is lost by looking at the other one.
A.repkind = el => {
  const w = !!el.dataset.v, r = R(), to = k => { const [a, d] = String(k || '').split('|'); if (a && d) { r.storeId = a; r.date = d; } }; if (w === C.isStore(r.shift)) return;
  if (w) { r.back = r.shift; r.shift = C.STORE; if (r.dayDirty) to(r.dayKey); if (!r.date || r.date > lastDay()) r.date = lastDay(); }
  else { r.shift = r.back || (st() ? C.shiftsOf(st())[0].name : ''); if (r.dirty && r.key) { to(r.key); r.shift = r.key.split('|')[2]; } }
  render(true); scrollTo(0, 0);
};
A.dayok = () => save(() => saveDay(R().storeId, R().date, { shifts: { [C.STORE]: { ok: Date.now() } } }), 'Checked').then(() => render(true));
A.dayproof = async el => { const f = [...el.files]; el.value = ''; if (!f.length) return; const r = await box.cloud.proof.add(f, where(), (i, n) => toast(`Sending proof ${i} of ${n}`)); if (r.error) toast(BAD[r.error] || 'The proof did not send. Check your internet and add it again.', true); else toast('Proof added'); render(true); };
A.saveday = () => {
  const r = R(), w = C.cleanWhole(box.D, st(), r.ppl, r.rest); if (w.error) return toast(w.name ? `Check ${w.name}: it must be a number, at most 100 for a percent` : 'Someone in the lists is not in this store', true); const some = Object.keys(w.people).length + w.rest.length > 0, x = readNums(r.day, box.D.cfg, some); if (x.error === 'empty') return toast('Add the two photos, or fill at least one number', true); if (x.error) return toast(`Check "${C.DAYNUMS.some(q => q[3] === x.name) ? T('d_' + C.DAYNUMS.find(q => q[3] === x.name)[0]) : x.name}": it must be a number${x.kind === 'pct' ? ', at most 100 for a percent' : ''}`, true);
  if (!box.admin && box.cloud && box.D.cfg.proof !== false && !proofs().length) return toast('Add a photo or file of the Zepto screen first. The owners check it.', true);
  const odd = [...C.sameDayText(C.sameWhole(box.D, st(), r.date, w.people)), ...(r.outb && outOdd(r.outb, r.date).length ? [`${plural(outOdd(r.outb, r.date).length, 'number')} from the Outbound photo ${outOdd(r.outb, r.date).length === 1 ? 'was' : 'were'} not clear and not looked at yet.`] : []), ...(r.wodd.length ? [`${plural(r.wodd.length, 'number')} from the photo ${r.wodd.length === 1 ? 'was' : 'were'} not clear and not looked at yet.`] : []), ...C.ownText(C.ownDiffs(C.ownList(box.D, st(), r.date, C.STORE), C.STORE, some ? id => w.people[id] : undefined)), ...C.oddText(C.dayOdd(x.n))], wait = r.outb ? theDays().filter(d => d !== r.date && (x2 => x2.fresh || x2.change.length)(outDiff(r.outb, d, numsOf(d)))).length : 0, write = async () => { const at = Date.now(), gone = Object.fromEntries(Object.keys((rec() || {}).people || {}).map(id => [id, null])); if (await save(() => saveDay(r.storeId, r.date, { shifts: { [C.STORE]: { done: at, by: { k: box.admin ? 'o' : 'm', id: null, name: box.admin ? null : (box.me || {}).name || 'Manager' }, ok: null, n: x.n, orders: x.n.orders ?? C.wholeSum(w).orders, people: { ...gone, ...w.people }, rest: w.rest } } }), `${some ? `Saved. ${plural(Object.keys(w.people).length, 'person').replace('persons', 'people')} updated` : 'Store report saved'}${wait ? `. ${wait === 1 ? 'One more day from the photo is' : `${wait} more days from the photos are`} ready to save above` : ''}`)) { r.dayDirty = false; r.day = null; render(true); } };
  if (odd.length) confirm(`Please look again. ${odd.join(' ')} Save anyway?`, 'Save anyway', write); else write();
};
A.daydel = () => confirm(`Remove the store report of ${dayName(R().date).toLowerCase()}? Its numbers no longer count. The photos stay.`, 'Remove', () => save(() => saveDay(R().storeId, R().date, { shifts: { [C.STORE]: { done: 0, by: null, ok: null, orders: null, n: Object.fromEntries(C.dayNums(box.D.cfg).map(x => [x[0], null])), people: Object.fromEntries(Object.keys((rec() || {}).people || {}).map(id => [id, null])), rest: [] } } }), 'Removed').then(() => { outDrop(R().outb, R().date); R().day = null; R().dayDirty = false; render(true); }));
const KIND = [['n', 'A count'], ['rs', 'Rupees'], ['pct', 'A percent'], ['min', 'Minutes'], ['d', 'A number with decimals']];
const ownForm = x => form({ title: x ? 'Change this number' : 'Add your own number', intro: 'A number of the whole store that Zepto shows you each day. It gets its own box here and in the staff app.', v: x || { kind: 'n' }, f: [{ k: 'name', l: 'Name', req: true, wide: true, p: 'As it is written in Zepto' }, { k: 'kind', l: 'What it is', t: 'select', wide: true, o: KIND }], del: x ? { label: 'Remove', ask: `Remove the box "${x.name}"? Numbers already saved stay in the reports.`, sure: 'Remove', run: () => save(() => saveCfg({ dayMore: (box.D.cfg.dayMore || []).filter(y => y.id !== x.id) }), 'Removed').then(() => render(true)) } : null, done: async v => { const name = v.name.trim().replace(/[<>"]/g, '').slice(0, 40), L = box.D.cfg.dayMore || []; if (!name) return 'Write a name.'; if (L.some(y => y.name.toLowerCase() === name.toLowerCase() && (!x || y.id !== x.id)) || C.DAYNUMS.some(q => T('d_' + q[0]).toLowerCase() === name.toLowerCase())) return 'There is already a box with this name.'; if (!x && L.length >= 12) return 'There can be up to 12 of your own numbers.'; if (await save(() => saveCfg({ dayMore: x ? L.map(y => (y.id === x.id ? { ...y, name, kind: v.kind } : y)) : [...L, { id: 'x' + newId(), name, kind: v.kind }] }), 'Saved')) { close(); render(true); } } });
A.dayadd = () => ownForm(null);
A.dayless = () => { const L = box.D.cfg.dayMore || []; if (L.length === 1) return ownForm(L[0]); form({ title: 'Your own numbers', intro: 'Which one do you want to change or remove?', ok: 'Open', f: [{ k: 'id', l: 'Number', t: 'select', wide: true, o: L.map(x => [x.id, x.name]) }], v: { id: L[0].id }, done: async v => { close(); setTimeout(() => ownForm(L.find(x => x.id === v.id)), 60); } }); };
