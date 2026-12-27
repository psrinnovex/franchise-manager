// The report of a day: what Zepto gives once a day for the whole store. It has two screens. Tap or swipe to go from one to the other.
//   Whole store: the two lists with everyone in them (packers: IPP and orders, putaway: quantity), read from photos or files.
//   Store metrics: the numbers of the day, such as orders, RTO, losses and Zepto's Outbound screen. Its photos fill up to 7 days at once.
// Both are one record of the day. A save takes along what is not saved on the other screen, so nothing typed is left behind.
// This is the owner's and the manager's screen. In the staff app any shift incharge can add what is missing.
import * as C from './core.js';
import { box, saveDay, saveCfg, newId, hasDays } from './data.js';
import { tr } from './lang.js';
import { dayBoxes, dayStrip, showDay, lossText, soldText, readNums, plain, showZero, wholeLists, wholeParts, wholeLabel, joinWhole } from './daybox.js';
import { intake, readKeys } from './intake.js';
import { addOutbound, outDays, outNums, outOdd, outDiff, outFix, outDrop, outFiles, proofNow, goodNum, outCheck, numName } from './outbound.js';
import { strip, fill, ACCEPT } from './proof.js';
import { enter, sideways, swipeTip } from './kit.js';
import { V, A, ui, esc, n0, n1, inr, lostText, dayName, ic, plural, stores, close, form, confirm, go, render, save, toast, now, today, $, opt, hint, notHere } from './ui.js';

const T = (k, v) => tr(0, k, v), R = () => ui.rep, st = () => C.storeOf(box.D, R().storeId), rec = () => C.storeRep(box.D, R().storeId, R().date), lastDay = () => (C.dayReady(today(), now()) ? today() : C.addDays(today(), -1));
const proofsOf = d => ((box.D.days.find(q => q.storeId === R().storeId && q.date === d) || {}).proof || {})[C.STORE] || [], proofs = () => proofsOf(R().date), where = () => ({ store: R().storeId, date: R().date, slot: C.STORE });
const filled = n => Object.values(n || {}).some(v => v !== null && v !== ''), listsIn = s => !!s && !!s.done && C.wholeSum(s).packers + C.wholeSum(s).putters > 0, numsIn = s => !!s && !!s.done && filled(s.n);

/* ---------- the day on the screen ----------
   R().day: the numbers, R().ppl and R().rest: the two lists, each with its own mark of what is not saved (dayDirty, listDirty). What someone else saves meanwhile is taken over as long as nothing is typed in that part. */
export function openDay() {
  const r = R(); if (!st() || st().active === false) r.storeId = (ui.store !== 'all' && C.storeOf(box.D, ui.store) ? ui.store : (stores()[0] || {}).id) || '';
  if (!r.date || r.date > lastDay()) r.date = lastDay(); const s = rec(), n = (s && s.done && s.n) || {}, w = C.wholeOf(box.D, st(), r.date), k = `${r.storeId}|${r.date}`, nb = JSON.stringify(n), lb = JSON.stringify(w ? [w.people, w.rest] : []), other = r.dayKey !== k || !r.day;
  if (other) Object.assign(r, { dayKey: k, dayDirty: false, listDirty: false, wsaid: '' });
  if (other || (!r.listDirty && r.listBase !== lb)) Object.assign(r, { listBase: lb, ppl: w ? { ...w.people } : {}, rest: w ? w.rest : [], wread: [], wodd: [], wwarn: [] });
  if (other || (!r.dayDirty && r.dayBase !== nb)) { Object.assign(r, { dayBase: nb, day: Object.fromEntries(Object.entries(n).filter(x => x[1] !== null)), dayDirty: false, outOnly: true }); fromOut(); }
}
// The numbers of the Outbound photos for the day on the screen go into its boxes. outOnly: every number that is not saved is kept with the photos, so another day can be opened without losing it.
function fromOut() {
  const r = R(), o = r.outb; r.oread = []; if (!inOut(r.date)) return; const odd = outOdd(o, r.date);
  for (const [k, v] of Object.entries(outNums(o, r.date))) { r.oread.push(k); if (String(plain({ v: r.day[k] ?? '' }).v) === String(v)) continue; r.day[k] = v; if (!odd.includes(k)) { if (!r.dayDirty) r.outOnly = true; r.dayDirty = true; } }
}
const inOut = d => !!(R().outb && R().outb.j.days[d]), typed = () => { const r = R(); if (!inOut(r.date)) r.outOnly = false; r.dayDirty = true; }, listed = () => { R().listDirty = true; };
const dword = d => C.toDate(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }), numsOf = d => { const s = C.storeRep(box.D, R().storeId, d); return s && s.done ? s.n || {} : {}; };
// The days of the photos that can be saved, and what saving each would change.
const theDays = () => outDays(R().outb, d => d <= lastDay() && hasDays(d) === true), diff = d => outDiff(R().outb, d, numsOf(d)), waits = d => (x => x.fresh || x.change.length)(diff(d)), others = () => theDays().filter(d => d !== R().date && waits(d)), oddHere = () => (inOut(R().date) ? outOdd(R().outb, R().date) : []);
const lost = () => R().listDirty || (R().dayDirty && !R().outOnly);
export const unsaved = () => !!(R().dayDirty || R().listDirty || (R().outb && st() && others().length));
// The people of the store who can be in the lists, and anyone who is in them already.
const crew = () => box.D.staff.filter(p => p.storeId === R().storeId && !C.isSupport(p) && (p.active !== false || R().ppl[p.id])), lists = () => ({ people: R().ppl, rest: R().rest }), rates = () => C.shiftRates(box.D, st(), R().date);

/* ---------- the two parts of the report ---------- */
const KINDS = [['1', 'dwhole'], ['m', 'dmet']], part = () => (R().met ? 'm' : '1');
const kindTabs = () => `<div class="cseg k2" role="group" aria-label="Report">${KINDS.map(([v, k]) => `<button data-do="repkind" data-v="${v}" aria-pressed="${v === part()}">${T(k)}</button>`).join('')}</div>${swipeTip(T('swh'))}`;
// Each part keeps what is typed in it, so nothing is lost by looking at the other one.
function openPart(v) { const r = R(), i = x => KINDS.findIndex(k => k[0] === x), was = part(); if (v === was || i(v) < 0) return; r.met = v === 'm'; render(true); scrollTo(0, 0); enter($('#view .sidew'), i(v) < i(was)); }
A.repkind = el => openPart(el.dataset.v || '1');
sideways(el => (ui.view === 'report' && !box.view && el.closest('#view') ? $('#view .sidew') : null), (step, look) => { const k = KINDS[KINDS.findIndex(x => x[0] === part()) + step]; if (k && !look) openPart(k[0]); return !!k; });
/* Opens the report from another screen. data-s: the store, data-d: the day (or the last one that is over), data-p: 'm' for Store metrics.
   What is typed and not saved is never thrown away silently. */
A.edrep = el => {
  const r = R(), { s, d, p } = el.dataset, met = p === 'm', wait = unsaved(), [a, b] = String(r.dayKey || '').split('|');
  if (wait && (!s || s === r.storeId) && (!d || d === b)) { if (r.dayDirty || r.listDirty) Object.assign(r, { storeId: a, date: b }); r.met = met; return go('report'); }
  const next = () => go('report', { rep: { storeId: s || '', date: d || lastDay(), met } }); if (wait) confirm('You have a report that is not saved. Leave it?', 'Leave it', next); else next();
};

/* ---------- the screens ---------- */
V.report = () => { if (!stores().length) return V.today(); openDay(); return R().met ? metView() : listView(); };
V.after.report = () => { fill($('#view'), box.cloud && box.cloud.proof); showDay($('#outdays')); };
const top = (title, ok) => `<div class="wrap sidew"><section class="sec"><div class="head"><h1>${title}</h1>${ok ? `<span class="tag good" id="savedtag">${ic('ok')} Saved</span>` : ''}</div>${kindTabs()}`, shop = () => (stores().length > 1 ? `<label class="f w">Store<select class="in" id="r-store" data-ch="dstoreset">${stores().map(x => opt(x.id, x.name, R().storeId)).join('')}</select></label>` : ''), dateBox = () => `<input type="date" id="r-date" data-ch="ddateset" aria-label="Date" value="${R().date}" max="${lastDay()}" data-req>`;
// Who sent the report, and the owner's check. It is one check for both screens, so each says what else is in it.
function sentNote() {
  const r = R(), s = rec(), by = s && s.done && s.by && s.by.k !== 'o' ? s.by : null; if (!by) return ''; const wait = !s.ok, odd = wait ? C.oddText(C.dayOdd(s.n || {})) : [], also = r.met ? listsIn(s) : numsIn(s), o = wait && s.open, part1 = o ? [(o.l || []).length ? 'the lists' : '', (o.n || []).length ? 'Store metrics' : ''].filter(Boolean) : [], all = !part1.length || (part1.length > 1 ? true : !!(o.n || []).length ? !listsIn(s) : !numsIn(s));
  return `<div class="note" style="margin-top:14px"><b>${esc(by.name)} sent ${all ? 'this report' : part1[0]}</b> on ${new Date(s.done).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}. ${s.ok ? 'It is checked.' : 'It already counts.'}${odd.length ? `<br><b class="fix">Looks odd:</b> ${esc(odd.join(' '))}` : ''}${wait && box.admin && !r.dayDirty && !r.listDirty ? `<div class="acts"><button class="btn main" data-do="dayok">Numbers are right</button>${also ? `<button class="btn" data-do="repkind" data-v="${r.met ? '1' : 'm'}">${r.met ? 'See the lists too' : 'See Store metrics too'}</button>` : ''}</div>` : ''}</div>`;
}
const proofCard = () => (!box.cloud || !box.cloud.proof ? '' : `<div class="card" style="margin-top:14px"><div class="pfrow" style="margin-top:0"><h3>Proof${box.admin || box.D.cfg.proof === false ? '' : hint('At least one photo or file of the Zepto screen is needed. The owners check it.')}</h3><label class="link" tabindex="0">${ic('plus')}Add photo or file<input type="file" accept="${ACCEPT}" multiple data-ch="dayproof" hidden></label></div>${proofs().length ? strip(proofs(), where(), 'data-do') : `<p class="mut sm">${box.admin || box.D.cfg.proof === false ? 'None yet. You do not need one.' : '<b class="watch">None yet.</b> One photo or file is needed.'}</p>`}</div>`);
const foot = () => `</section><div class="pad"></div></div><div class="save"><div><p id="live">${liveText()}</p><button class="btn on" data-do="saveday">${saveText()}</button></div></div>`;
const away = got => `</div><div class="shs">${notHere(got)}</div></section><div class="pad"></div></div>`;

function listView() {
  const r = R(), s = rec(), got = hasDays(r.date), row = `<div class="g2" style="margin-top:16px">${shop()}<label class="f">Date${dateBox()}</label>`; if (got !== true) return `${top(T('dstore'))}${row}${away(got)}`; const n = others().length + (r.dayDirty || oddHere().length ? 1 : 0);
  return `${top(T('dstore'), listsIn(s) && !r.listDirty)}${row}</div>
  <p class="mut sm" style="margin-top:10px">Once a day, after the day ends. You, the manager or a shift incharge can add it. An incharge can add only what is still missing.</p>${sentNote()}
  <div class="card" style="margin-top:16px"><h2 class="h2s">${T('wtitle')}${hint(T('wwhy'))}</h2><div id="wparts">${wholeParts(r.ppl, r.rest, T, ic)}</div>
  <div class="up2"><label tabindex="0"><span class="ic1 g">${ic('list')}</span><b>Excel or CSV</b><input type="file" id="wfile" accept=".xlsx,.xlsm,.xls,.csv,.tsv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" multiple data-ch="wholeup" hidden></label><label tabindex="0"><span class="ic1 b">${ic('photo')}</span><b>Photo or screenshot</b><input type="file" id="wphoto" accept="image/*" multiple data-ch="wholeup" hidden></label></div>
  <p class="mut sm" id="reading" role="status">${esc(r.wsaid || T('whint'))}</p>${(r.wwarn || []).map(w => `<p class="note bad"><b class="fix">Look here:</b> ${esc(w)}</p>`).join('')}<div id="wodd">${oddOnes()}</div></div>
  <div class="dgrid">${wholeLists({ ...lists(), ppl: r.ppl, staff: crew(), rates: rates(), t: T, read: r.wread, odd: r.wodd })}</div>
  <button class="nextp" id="tomet" data-do="repkind" data-v="m"><span class="ic1 v">${ic('gauge')}</span><span><b>${T('dmet')}</b><br><span class="mut sm">${r.outb && n ? `${plural(n, 'day')} from the photos ${n === 1 ? 'waits' : 'wait'} there` : numsIn(s) ? 'Saved for this day' : `${T('dmetx')}. Not added yet`}</span></span>${ic('next')}</button>
  ${proofCard()}${s && s.done && box.admin && !box.view && (listsIn(s) || !numsIn(s)) ? `<button class="link fix" data-do="daydel" style="margin-top:14px">${numsIn(s) ? 'Remove the lists of this day' : 'Remove this report'}</button>` : ''}${foot()}`;
}
function metView() {
  const r = R(), s = rec(), got = hasDays(r.date), more = box.D.cfg.dayMore || [], row = `${shop() ? `<div class="g2" style="margin-top:16px">${shop()}</div>` : ''}`, head = `<div class="head dayh"><h2>${T('mpick')}</h2>${dateBox()}</div>`; if (got !== true) return `${top(T('dmet'))}${row}<div class="g2">${head}${away(got)}`;
  return `${top(T('dmet'), numsIn(s) && !r.dayDirty)}${row}
  <div class="card" id="outcard" style="margin-top:16px"><h2 class="h2s">${T('mtitle')}${hint(`${T('mwhy')}\n${T('lhow')}`)}</h2><p class="mut sm">${T('mhow')}</p><div class="up2"><label tabindex="0"><span class="ic1 b">${ic('photo')}</span><b>${T('mbtn')}</b><input type="file" id="ophoto" accept="image/*" multiple data-ch="wholeup" hidden></label><label tabindex="0"><span class="ic1 g">${ic('list')}</span><b>${T('lbtn')}</b><input type="file" id="lossfile" accept=".xlsx,.xlsm,.xls,.csv,.tsv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" multiple data-ch="wholeup" hidden></label></div><p class="mut sm" id="oread" role="status">${esc(r.osaid || '')}</p></div>
  ${head}<div id="outdays">${daysPart()}</div>
  <h2 id="dayname" class="dayn">${dword(r.date)}</h2>${sentNote()}${r.listDirty ? `<p class="note">${ic('list')} The lists of the whole store are filled in too. Both are saved together. <button class="link" data-do="repkind" data-v="1">See the lists</button></p>` : ''}
  <div class="dgrid">${dayBoxes({ n: r.day, cfg: box.D.cfg, t: T, ph: { orders: C.wholeSum(lists()).orders }, sales: C.wantSales(box.D, r.storeId), read: r.oread || [], odd: oddHere(), extra: box.admin && !box.view ? `<div class="acts" style="margin-top:${more.length ? 14 : 4}px"><button class="btn half" data-do="dayadd">${ic('plus')}Add your own number</button>${more.length ? '<button class="btn half" data-do="dayless">Change these</button>' : ''}</div>` : '' })}</div>
  ${proofCard()}${numsIn(s) && box.admin && !box.view ? `<button class="link fix" data-do="daydel" style="margin-top:14px">${listsIn(s) ? 'Remove the store metrics of this day' : 'Remove this report'}</button>` : ''}${foot()}`;
}
// The days side by side, each with how it stands. Below them what the photos change and what is not clear.
function daysPart() {
  const r = R(), last = lastDay(), P = theDays(), D = [...new Set([...Array.from({ length: 7 }, (_, i) => C.addDays(last, -i)), ...P, r.date])].sort().reverse(), late = r.outb ? outDays(r.outb).filter(d => d > last).length : 0, ch = P.map(d => [d, diff(d).change]).filter(x => x[1].length);
  const say = d => { const x = P.includes(d) ? diff(d) : null; return x && x.odd.length ? ['fix', T('mchk', { n: x.odd.length })] : x && x.fresh ? ['watch', T('mnew', { n: x.fresh })] : x && x.change.length ? ['watch', T('mchg', { n: x.change.length })] : d === r.date && r.dayDirty ? ['watch', T('mnot')] : filled(numsOf(d)) ? ['good', T('mhas')] : ['mut', T('mnil')]; };
  return `${dayStrip(D.map(d => [d, ...say(d)]), r.date, 'data-do="outday"', (d, o) => C.toDate(d).toLocaleDateString('en-IN', o), ic)}${late ? `<p class="mut sm">${plural(late, 'day')} that ${late === 1 ? 'was' : 'were'} read ${late === 1 ? 'is' : 'are'} not over yet and ${late === 1 ? 'is' : 'are'} left out.</p>` : ''}
  ${ch.length ? `<div class="note"><b>These saved numbers will change</b>${ch.slice(0, 7).map(([d, L]) => `<br>${dword(d)}: ${esc(L.slice(0, 4).map(([k, a, b]) => `${numName(k, box.D.cfg, T)} ${nx(a)} → ${nx(b)}`).join(', '))}${L.length > 4 ? ` and ${L.length - 4} more` : ''}`).join('')}${ch.length > 7 ? `<br>and in ${plural(ch.length - 7, 'more day')}` : ''}</div>` : ''}${outCheck(r.outb, P.flatMap(d => outOdd(r.outb, d).map(k => [d, k])), { t: T, act: 'data-do', ic, dt: dword, cfg: box.D.cfg })}${P.length && unsaved() ? `<button class="link" data-do="outclear">Do not use what was read</button>` : ''}`;
}
const nx = v => C.num(v).toLocaleString('en-IN', { maximumFractionDigits: 2 });
// Only the days are drawn again, so a box that is being typed in stays.
const outAgain = () => { const e = $('#outdays'); if (e) { e.innerHTML = daysPart(); showDay(e); } bar(); };
const oddOnes = () => { const L = R().wodd || []; return !L.length ? '' : `<div class="gap odd"><b>${plural(L.length, 'number')} not clear in the photo</b><p>Look at the photo and check ${L.length === 1 ? 'it' : 'each one'}. The mark goes when you open the box.</p><div class="gapc">${L.slice(0, 8).map(k => { const i = k.lastIndexOf('.'), id = k.slice(0, i), q = k.slice(i + 1); return `<button data-do="gapto" data-to="w-${esc(id)}-${q}">${esc((C.staffOf(box.D, id) || {}).name || '')}: ${wholeLabel(q, T)}</button>`; }).join('')}${L.length > 8 ? `<span>and ${L.length - 8} more</span>` : ''}</div></div>`; };
A.gapto = el => { const e = document.getElementById(el.dataset.to); if (e) { const f = e.closest('details'); if (f) f.open = true; e.scrollIntoView({ block: 'center', behavior: 'smooth' }); e.focus({ preventScroll: true }); } };
/* ---------- the bar at the bottom: what is there, and one button that saves it ---------- */
const ready = () => [...(R().met ? others() : []), ...(R().dayDirty || !R().met ? [R().date] : [])], saveText = () => (ready().length > 1 ? `Save all ${ready().length} days` : 'Save');
function liveText() {
  const r = R(), n = r.day, x = C.dayOf(box.D, st(), { date: r.date, shifts: { [C.STORE]: { done: 1, n, ...lists() } } }), w = C.wholeSum(lists()), L = C.LOSSES.some(k => C.has(n[k])) ? x.loss : null, k = ready(), odd = r.met ? theDays().reduce((a, d) => a + outOdd(r.outb, d).length, 0) : 0, line = (b, L2, no) => `<b>${b}</b><br>${L2.filter(Boolean).slice(0, 3).join(', ') || no}`;
  if (k.length > 1 || (k.length && k[0] !== r.date)) return `<b>${k.length > 1 ? `${k.length} days are` : `${dword(k[0])} is`} ready</b><br>${odd ? `<button class="link" data-do="tocheck">${plural(odd, 'number')} to check</button>` : 'Nothing is saved yet'}`;
  if (r.met) return line(x.orders != null ? `${n0(x.orders)} orders` : 'No orders yet', [x.upo != null ? `${C.r2(x.upo)} items an order` : '', C.has(n.rto) ? `${n0(C.num(plain(n).rto))} RTO` : '', x.ontime != null ? `${n1(x.ontime)}% on time` : '', L != null ? lostText(L) : ''], 'Add photos or type numbers');
  return line(w.packers ? plural(w.packers, 'packer') : 'No lists yet', [w.orders != null ? `${n0(w.orders)} orders` : '', w.units != null ? `${n0(w.units)} put away` : ''], 'Add the two photos');
}
const bar = () => { const l = $('#live'), b = $('.save [data-do=saveday]'), tag = $('#savedtag'); if (l) l.innerHTML = liveText(); if (b) b.textContent = saveText(); if (tag && (R().met ? R().dayDirty : R().listDirty)) tag.remove(); };
A.tocheck = () => { const e = $('#outodd'); if (e) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
const soldNow = () => { const e = $('[data-sold]'); if (e) e.textContent = soldText(R().day, C.wholeSum(lists()).orders); }, inStore = () => ui.view === 'report' && !!R().day;

/* ---------- typing ---------- */
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.dn; if (!k || !inStore()) return; const r = R(), v = plain({ v: e.target.value }).v; r.day[k] = e.target.value; if (inOut(r.date)) outFix(r.outb, r.date, k, v === '' ? null : C.has(v) ? C.kept(k, Number(v)) : v);
  typed(); clean(e.target); outAgain(); soldNow(); const d = $('[data-dsum]'); if (d) d.textContent = lossText(plain(r.day), T);
});
// The boxes of the two lists.
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.wk; if (!k || !inStore()) return; const id = e.target.closest('[data-wp]').dataset.wp; R().ppl[id] = { ...(R().ppl[id] || {}), [k]: e.target.value }; listed(); seen(e.target); e.target.classList.remove('read'); drawn();
});
// A box of the numbers: the mark goes when a person has looked at it.
const clean = el => { const b = el.closest('.dnb'); if (b) b.classList.remove('odd', 'read'); };
document.addEventListener('focusout', e => { const k = e.target.dataset && e.target.dataset.dn; if (k && inStore()) showZero(e.target); if (!k || !inStore() || !R().outb || !e.target.closest('.dnb.odd')) return; outFix(R().outb, R().date, k); clean(e.target); if (C.has(plain({ v: R().day[k] }).v)) typed(); outAgain(); });
document.addEventListener('change', e => { const w = e.target.dataset && e.target.dataset.ov; if (w && inStore()) looked(w, e.target.value); });
function looked(w, val) {
  const [d, k] = w.split('|'), r = R(), v = plain({ v: String(val).trim() }).v; if (v !== '' && !goodNum(k, v)) return toast('It must be a number', true); outFix(r.outb, d, k, v === '' ? null : Number(v));
  if (d === r.date) { r.day[k] = v; typed(); const e = $(`#dn-${CSS.escape(k)}`); if (e) { e.value = v; clean(e); } soldNow(); } outAgain();
}
A.outok = el => { const i = el.closest('.ock').querySelector('input'); looked(el.dataset.v, i.value); };
A.outday = el => { const v = el.dataset.v; if (v !== R().date) return leave(() => { R().date = v; }); const e = $('#dayname'); if (e) e.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
A.outclear = () => confirm('Forget what was read from the photos and files? What is saved already stays.', 'Do not use them', () => { const r = R(); r.outb = null; r.osaid = ''; r.day = null; const l = [r.listDirty, r.ppl, r.rest]; openDay(); if (l[0]) [r.listDirty, r.ppl, r.rest] = l; render(true); });
const osay = m => { R().osaid = m; const e = $('#oread'); if (e) e.textContent = m; };
document.addEventListener('focusout', e => { if (ui.view === 'report' && e.target.dataset && e.target.dataset.wk) seen(e.target); });
const seen = el => { if (!el.classList.contains('odd')) return; el.classList.remove('odd'); const k = `${el.closest('[data-wp]').dataset.wp}.${el.dataset.wk}`; R().wodd = R().wodd.filter(x => x !== k); $('#wodd').innerHTML = oddOnes(); };
function drawn() { const w = C.wholeSum(lists()); $('#wparts').innerHTML = wholeParts(R().ppl, R().rest, T, ic); for (const k of ['orders', 'units']) { const e = $(`[data-ws="${k}"]`); if (e) e.textContent = n0(w[k] || 0); } bar(); }
A.wadd = el => { const id = el.value; if (!id) return; R().ppl[id] = { ...(R().ppl[id] || {}), ...(el.dataset.wadd === 'packer' ? { ipp: '', orders: '' } : { units: '' }) }; listed(); render(true); const e = $(`#w-${CSS.escape(id)}-${el.dataset.wadd === 'packer' ? 'ipp' : 'units'}`); if (e) { e.scrollIntoView({ block: 'center' }); e.focus({ preventScroll: true }); } };

/* ---------- photos and files ----------
   Each screen has its own button, but either one takes everything: the lists go to Whole store, the Outbound screen to Store metrics, and the screen that got something opens. */
A.wholeup = async el => {
  const files = [...el.files], r = R(), key = r.dayKey, w0 = where(), low = el.id !== 'wfile' && el.id !== 'wphoto'; el.value = ''; if (!files.length || r.wbusy) return; const say = m => { if (low) return osay(m); r.wsaid = m; const e = $('#reading'); if (e) e.textContent = m; }; r.wbusy = true;
  const now2 = C.wholeSum(lists()), x = await intake(files, { list: crew().filter(p => p.active !== false), own: box.D.cfg.dayMore || [], store: { mine: namesOf(st()), others: stores().filter(s => s.id !== r.storeId).map(s => [s.name, namesOf(s)]) }, step: say, got: { packer: now2.packers > 0, putaway: now2.putters > 0, wantPut: true } }).finally(() => { r.wbusy = false; }), days = x.days || [];
  // Proof of the day on the screen. Photos and files without this day are not proof for it.
  const mine = proofNow(files, x, w0.date); if (mine.length && box.cloud && box.cloud.proof) { const p = await box.cloud.proof.add(mine, w0, (i, n) => say(`Sending proof ${i} of ${n}`)); if (p.error) toast(BAD[p.error] || 'The proof did not send. Check your internet and add it again.', true); }
  if (key.split('|')[0] !== r.storeId) return; if (days.length) { r.outb = addOutbound(r.outb, days.map(m => ({ ...m, f: m.of || files[m.file] })), Object.fromEntries([...new Set(days.flatMap(m => Object.keys(m.days)))].map(d => [d, numsOf(d).orders])), box.D.cfg); if (r.day) fromOut(); }
  const got = Object.keys(x.kinds || {}).length > 0; if (r.dayKey !== key) { if (days.length) render(true); return; }
  if (x.error) { say(x.error); if (!low) r.wwarn = []; return render(true); }
  if (got) { const j = joinWhole(lists(), x, x.kinds), had = new Set(r.wread), now1 = readKeys(x); Object.assign(r, { ppl: j.people, rest: j.rest, wread: [...new Set([...had, ...now1])], wodd: [...new Set([...r.wodd.filter(k => !now1.includes(k)), ...(x.odd || [])])] }); listed(); }
  r.wwarn = x.warn || []; const said = `${x.said} ${days.length && days.every(m => m.loss) && !got ? T('lcheck') : 'Compare with the photo, then save.'}`; if (days.length || low) r.osaid = days.length ? said : ''; if (got || !low) r.wsaid = got ? said : days.length ? '' : x.said;
  const here = inStore(), to = got && days.length ? part() : days.length ? 'm' : got ? '1' : part(); if (here && to !== part()) openPart(to); else render(true); if (!here) return;
  const g = to === 'm' ? $('#oread') : $('.note.bad') || $('.gap.odd') || $('#reading'); if (g) g.scrollIntoView({ block: to === 'm' ? 'start' : 'center', behavior: 'smooth' });
};
const namesOf = s => [s.zname, s.name, (s.letter || {}).branch];
const BAD = { file: 'That kind of file cannot be added. Use a photo, PDF, Excel or CSV.', big: 'That file is too big.', many: 'There are already 12 files here.', image: 'That photo could not be opened.' };
const leave = next => { const f = () => { R().day = null; next(); render(true); }; if (lost()) { confirm(`You have ${R().dayDirty && !R().outOnly ? 'numbers' : 'lists'} here that are not saved. Leave without saving?`, 'Leave', f); render(true); } else f(); };
A.dstoreset = el => { const v = el.value; leave(() => { R().storeId = v; R().outb = null; R().osaid = ''; }); };
A.ddateset = el => { const v = el.value; if (v && v <= lastDay()) leave(() => { R().date = v; }); else { toast('The report comes after the day ends', true); render(true); } };
A.dayok = () => save(() => saveDay(R().storeId, R().date, { shifts: { [C.STORE]: { ok: Date.now() } } }), 'Checked').then(() => render(true));
A.dayproof = async el => { const f = [...el.files]; el.value = ''; if (!f.length) return; const r = await box.cloud.proof.add(f, where(), (i, n) => toast(`Sending proof ${i} of ${n}`)); if (r.error) toast(BAD[r.error] || 'The proof did not send. Check your internet and add it again.', true); else toast('Proof added'); render(true); };

/* ---------- saving ----------
   Whole store saves its lists, Store metrics its numbers, for every day that was read. Each takes along what is not saved of the day on the other screen.
   Numbers that are not clear in a photo are never saved until somebody has looked at them. The other part of a day that is saved already stays as it is. */
A.saveday = () => {
  const r = R(), more = r.met ? others() : [], withLists = !r.met || r.listDirty, withNums = r.dayDirty || (r.met && !more.length), many = more.length > 0, P = [], old = rec(), stop = (p, m) => { openPart(p); toast(m, true); };
  const w = withLists ? C.cleanWhole(box.D, st(), r.ppl, r.rest) : null; if (w && w.error) return stop('1', w.name ? `Check ${w.name}: it must be a number, at most 100 for a percent` : 'Someone in the lists is not in this store');
  const some = w ? Object.keys(w.people).length + w.rest.length > 0 : listsIn(old); if (!r.met && !some && !listsIn(old) && !r.dayDirty) return stop('1', 'Add the two photos first');
  const odd0 = oddHere(), was = numsOf(r.date), number = (x, d) => `${d ? `${dword(d)}, ` : 'Check '}"${C.DAYNUMS.some(q => q[3] === x.name) ? T('d_' + C.DAYNUMS.find(q => q[3] === x.name)[0]) : x.name}": it must be a number${x.kind === 'pct' ? ', at most 100 for a percent' : ''}`;
  if (withNums || w) {
    let x = null; if (withNums) { if (!r.dayDirty && !filled(r.day)) return toast('Add the photos, or fill at least one number', true); x = readNums({ ...r.day, ...Object.fromEntries(odd0.map(k => [k, was[k] ?? null])) }, box.D.cfg, some); if (x.error === 'empty') return stop('m', odd0.length ? 'Look at the numbers that are not clear first' : 'Fill at least one number'); if (x.error) return stop('m', number(x)); }
    P.push({ d: r.date, n: x && x.n, w, left: withNums ? odd0.length : 0, ch: inOut(r.date) ? diff(r.date).change.length : 0 });
  }
  for (const d of more) { const q = diff(d), x = readNums({ ...numsOf(d), items: null, ...q.use }, box.D.cfg, true); if (x.error) return toast(number(x, d), true); P.push({ d, n: x.n, w: null, left: q.odd.length, ch: q.change.length }); }
  // A manager gives a photo with every report. Each day of the Outbound photos gets the ones that show it.
  const pf = box.cloud && box.cloud.proof, need = !box.admin && pf && box.D.cfg.proof !== false, files = d => (inOut(d) ? outFiles(r.outb, d) : []); if (need && P.some(({ d }) => !proofsOf(d).length && !files(d).length)) return toast('Add a photo or file of the Zepto screen first. The owners check it.', true);
  const left = C.sum(P.map(x => x.left)), ch = C.sum(P.map(x => x.ch)), look = [...(w ? [...C.sameDayText(C.sameWhole(box.D, st(), r.date, w.people)), ...(r.wodd.length ? [`${plural(r.wodd.length, 'number')} in the lists ${r.wodd.length === 1 ? 'was' : 'were'} not clear and not looked at yet.`] : []), ...C.ownText(C.ownDiffs(C.ownList(box.D, st(), r.date, C.STORE), C.STORE, some ? id => w.people[id] : undefined))] : []), ...P.filter(x => x.n).flatMap(x => C.oddText(C.dayOdd(x.n)).map(q => (many ? `${dword(x.d)}: ${q}` : q)))];
  const ask = [...look, ...(ch ? [`${plural(ch, 'saved number')} will change.`] : []), ...(left ? [`${plural(left, 'number')} not clear in the photo ${left === 1 ? 'is' : 'are'} left out. You can add ${left === 1 ? 'it' : 'them'} later.`] : [])];
  const by = { k: box.admin ? 'o' : 'm', id: null, name: box.admin ? null : (box.me || {}).name || 'Manager' }, one = ({ d, n, w }, at) => {
    const o = C.storeRep(box.D, r.storeId, d) || {}, sum = C.wholeSum(w || (o.done ? o : null)).orders, nn = n || (o.done && o.n) || {};
    /* Numbers that the owner adds are no check of the lists that someone else sent, and the other way round: that report stays theirs, and still waits for its check.
       open: what an incharge may still change. What is saved here by an owner or manager is no longer in it. */
    const theirs = box.admin && o.done && o.by && o.by.k !== 'o' && ((!w && listsIn(o)) || (!n && numsIn(o))), H = C.dayHands(o), left = { n: n ? [] : H.n, l: w ? [] : H.l }, gone = w ? Object.fromEntries(Object.keys(o.people || {}).map(id => [id, null])) : null;
    return { ...(theirs ? {} : { done: at, by, ok: null }), open: left.n.length + left.l.length ? left : null, ...(n ? { n } : {}), orders: nn.orders ?? sum ?? null, ...(w ? { people: { ...gone, ...w.people }, rest: w.rest } : {}) };
  };
  const write = async () => {
    if (need) for (const [i, { d }] of P.entries()) if (!proofsOf(d).length) { const q = await pf.add(files(d), { store: r.storeId, date: d, slot: C.STORE }, (a, b) => osay(`Sending proof for ${dword(d)}: ${a} of ${b}${many ? ` (day ${i + 1} of ${P.length})` : ''}`)); if (q.error) { osay(''); return toast(BAD[q.error] || 'The proof did not send. Check your internet and try again.', true); } }
    const at = Date.now(), next = r.met ? 0 : others().length, names = w && some ? `${plural(Object.keys(w.people).length, 'person').replace('persons', 'people')} updated` : '', said = P.length > 1 ? `${P.length} days are saved` : names ? `Saved. ${names}` : `${dword(P[0].d)} is saved`;
    if (!(await save(async () => { for (const x of P) await saveDay(r.storeId, x.d, { shifts: { [C.STORE]: one(x, at) } }); }, `${said}${next ? `. ${next === 1 ? 'One more day' : `${next} more days`} from the photos ${next === 1 ? 'waits' : 'wait'} in ${T('dmet')}` : ''}`))) return;
    if (P.some(x => x.d === r.date)) { if (withNums) { r.dayDirty = false; r.dayBase = null; } if (w) { r.listDirty = false; r.listBase = null; r.wsaid = ''; } } if (r.met) r.osaid = `${said}.`; render(true);
  };
  if (ask.length) confirm(`${look.length ? 'Please look again. ' : ''}${ask.join(' ')} Save${look.length ? ' anyway' : ''}?`, look.length ? 'Save anyway' : 'Save', write); else write();
};
// Removes what this screen shows of the day. The other screen's part stays.
A.daydel = () => {
  const r = R(), s = rec() || {}, met = !!r.met, both = listsIn(s) && numsIn(s), day = dayName(r.date).toLowerCase(), nums = { n: Object.fromEntries([...new Set([...C.dayNums(box.D.cfg).map(x => x[0]), ...Object.keys(s.n || {})])].map(k => [k, null])) }, ppl = { people: Object.fromEntries(Object.keys(s.people || {}).map(id => [id, null])), rest: [] };
  const H = C.dayHands(s), open = met ? { n: [], l: H.l } : { n: H.n, l: [] }, part2 = !both ? { done: 0, by: null, ok: null, open: null, orders: null, ...nums, ...ppl } : { open: open.n.length + open.l.length ? open : null, ...(met ? { ...nums, orders: C.wholeSum(s).orders } : { ...ppl, orders: s.n.orders ?? null }) };
  confirm(both ? `Remove the ${met ? 'store metrics' : 'lists'} of ${day}? ${met ? 'The lists of the whole store' : 'The store metrics'} and the photos stay.` : `Remove the report of ${day}? Its numbers no longer count. The photos stay.`, 'Remove', () => save(() => saveDay(r.storeId, r.date, { shifts: { [C.STORE]: part2 } }), 'Removed').then(() => { if (met || !both) outDrop(r.outb, r.date); r.day = null; render(true); }));
};
const KIND = [['n', 'A count'], ['rs', 'Rupees'], ['pct', 'A percent'], ['min', 'Minutes'], ['d', 'A number with decimals']];
const ownForm = x => form({ title: x ? 'Change this number' : 'Add your own number', intro: 'A number of the whole store that Zepto shows you each day. It gets its own box here and in the staff app.', v: x || { kind: 'n' }, f: [{ k: 'name', l: 'Name', req: true, wide: true, p: 'As it is written in Zepto' }, { k: 'kind', l: 'What it is', t: 'select', wide: true, o: KIND }], del: x ? { label: 'Remove', ask: `Remove the box "${x.name}"? Numbers already saved stay in the reports.`, sure: 'Remove', run: () => save(() => saveCfg({ dayMore: (box.D.cfg.dayMore || []).filter(y => y.id !== x.id) }), 'Removed').then(() => render(true)) } : null, done: async v => { const name = v.name.trim().replace(/[<>"]/g, '').slice(0, 40), L = box.D.cfg.dayMore || []; if (!name) return 'Write a name.'; if (L.some(y => y.name.toLowerCase() === name.toLowerCase() && (!x || y.id !== x.id)) || C.DAYNUMS.some(q => T('d_' + q[0]).toLowerCase() === name.toLowerCase())) return 'There is already a box with this name.'; if (!x && L.length >= 12) return 'There can be up to 12 of your own numbers.'; if (await save(() => saveCfg({ dayMore: x ? L.map(y => (y.id === x.id ? { ...y, name, kind: v.kind } : y)) : [...L, { id: 'x' + newId(), name, kind: v.kind }] }), 'Saved')) { close(); render(true); } } });
A.dayadd = () => ownForm(null);
A.dayless = () => { const L = box.D.cfg.dayMore || []; if (L.length === 1) return ownForm(L[0]); form({ title: 'Your own numbers', intro: 'Which one do you want to change or remove?', ok: 'Open', f: [{ k: 'id', l: 'Number', t: 'select', wide: true, o: L.map(x => [x.id, x.name]) }], v: { id: L[0].id }, done: async v => { close(); setTimeout(() => ownForm(L.find(x => x.id === v.id)), 60); } }); };
