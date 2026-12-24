// Shared pieces: state, escaping, dialogs, forms, saving, copying.
import * as C from './core.js';
import { box } from './data.js';

export const V = {}, A = {};                     // views and actions, filled in by the view files
export const now = () => new Date();
export const today = () => C.iso(now());
export const ui = { view: 'today', store: 'all', month: C.monthOf(today()), staffTab: 'rank', moneyTab: 'profit', kind: 'week', week: C.weekStart(today()), all: false, rep: { storeId: '', date: today(), shift: '' }, checkDate: today(), plan: null };
export const $ = (s, r = document) => r.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const inr = n => (n < 0 ? '−₹' : '₹') + Math.abs(Math.round(n || 0)).toLocaleString('en-IN');
export const n0 = n => Math.round(n || 0).toLocaleString('en-IN');
export const n1 = n => (Math.round((n || 0) * 10) / 10).toLocaleString('en-IN', { minimumFractionDigits: 1 });
export const short = n => { const a = Math.abs(n), s = n < 0 ? '−₹' : '₹'; return a >= 1e7 ? `${s}${(a / 1e7).toFixed(2)} crore` : a >= 1e5 ? `${s}${(a / 1e5).toFixed(2)} lakh` : s + Math.round(a).toLocaleString('en-IN'); };
export const day = (s, o = { day: 'numeric', month: 'short' }) => C.toDate(s).toLocaleDateString('en-IN', o);
export const dayName = s => (s === today() ? 'Today' : s === C.addDays(today(), -1) ? 'Yesterday' : day(s, { weekday: 'short', day: 'numeric', month: 'short' }));
export const monthName = m => C.toDate(m + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
export const plural = (n, w) => `${n0(n)} ${w}${n === 1 ? '' : 's'}`;

const P = {
  today: '<path d="M3 5h7v5H3zM14 5h7v5h-7zM3 14h7v5H3zM14 14h7v5h-7z"/>', report: '<path d="M8 4H5v17h14V4h-3M8 3h8v4H8zM12 11v6M9 14h6"/>',
  staff: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.500-6s6 2 6.500 6M16 5a3.500 3.500 0 010 6.500M18 14.500c2 .8 3.200 2.700 3.500 5.500"/>', money: '<path d="M6 4h12M6 9h12M6 4h4.500a4.500 4.500 0 010 9H6l8.500 8"/>',
  more: '<path d="M4 6h16M4 12h16M4 18h16"/>', alert: '<path d="M12 3L1.800 20.500h20.400zM12 10v5M12 17.800v.2"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.500l3.500 2"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.500v.2"/>',
  ok: '<path d="M4 12.500l5.500 5.500L20 6.500"/>', next: '<path d="M9 5l7 7-7 7"/>', back: '<path d="M15 5l-7 7 7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', photo: '<path d="M4 7h4l1.500-2.500h5L16 7h4v12H4z"/><circle cx="12" cy="13" r="3.500"/>', paste: '<path d="M8 4H5v17h14V4h-3M8 3h8v4H8zM8.500 12h7M8.500 16h5"/>', send: '<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>',
};
export const ic = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`;
export const team = t => `<span class="sq ${esc(t)}"></span>`;
export const stores = () => box.D.stores.filter(s => s.active !== false);
export const scope = () => (ui.store === 'all' ? stores() : stores().filter(s => s.id === ui.store));
export const oneStore = () => C.storeOf(box.D, ui.store) || stores()[0];
export const seg = (act, opts, cur) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button data-do="${act}" data-v="${esc(v)}" aria-pressed="${v === cur}">${esc(l)}</button>`).join('')}</div>`;
const EMPTY = [[/staff|people/i, 'team-other'], [/score|winner/i, 'trophy'], [/warning/i, 'medal'], [/payout|Zepto pay/i, 'crate'], [/task|clear|due/i, 'clipboard'], [/message|request|here/i, 'megaphone'], [/letter|added yet/i, 'letter']];
export const empty = (t, s, btn = '') => `<div class="empty">${(a => (a ? `<img src="art/${a[1]}.webp" alt="">` : ''))(EMPTY.find(x => x[0].test(t)))}<b>${esc(t)}</b>${esc(s)}${btn ? `<div class="acts">${btn}</div>` : ''}</div>`;
export const opt = (v, l, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`;
export const storeSelect = (id, cur, act) => `<label class="f">Store<select class="in" id="${id}" data-ch="${act}">${stores().map(s => opt(s.id, s.name, cur)).join('')}</select></label>`;
export const monthSelect = () => { const t = C.monthOf(today()), L = []; const first = stores().map(s => C.monthOf(s.since || today())).sort()[0] || t; for (let m = t, i = 0; i < 13 && m >= first; i++, m = C.addMonths(m, -1)) L.push(m); if (!L.includes(ui.month)) ui.month = t; return `<label class="f"><span class="mut sm">Month</span><select class="in" id="month" data-ch="month">${L.map(m => opt(m, monthName(m), ui.month)).join('')}</select></label>`; };

/* ---------- feedback ---------- */
let tt;
export function toast(m, bad) { const t = $('#toast'); t.textContent = m; t.className = bad ? 'bad' : ''; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => (t.hidden = true), bad ? 5200 : 2800); }
const WHY = { invalid_argument: 'You can look at this but not change it. Ask the owner for Editor access.', quota_exceeded: 'Storage is full. Download your data, then delete old records.', resource_exhausted: 'Too many changes at once. Wait a moment and try again.', revoked: 'Your access has changed. Close the page and open it again.', offline: 'Open this in Claude while signed in to save.' };
export async function save(fn, ok) { try { await fn(); if (ok) toast(box.mode === 'sample' ? `${ok} (sample only)` : ok); return true; } catch (e) { console.warn(e); toast(WHY[e && e.code] || 'It did not save. Check your internet and try again.', true); return false; } }
export async function copy(text, ok = 'Copied') { try { await navigator.clipboard.writeText(text); toast(ok); } catch { const t = $('#dlg textarea'); if (t) { t.focus(); t.select(); } toast('Press and hold the text to copy it', true); } }
export async function download(filename, data) {
  if (box.saveFile) return box.saveFile(filename, data);
  const d = window.claude && window.claude.use ? await window.claude.use('downloads').catch(() => null) : null;
  if (!d) return copy(data, 'Downloads are not available here, so it was copied');
  try { await d.save({ filename, data }); toast('Saved'); } catch (e) { if (e.code !== 'declined') copy(data, 'The file could not be saved, so it was copied'); }
}
export const csv = rows => '\ufeff' + rows.map(r => r.map(c => { let s = String(c ?? ''); if (/^[=+@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\n');

/* ---------- dialogs ---------- */
const dlg = () => $('#dlg');
export const close = () => dlg().open && dlg().close();
export function open(html) { const d = dlg(); d.innerHTML = html; if (!d.open) d.showModal(); d.scrollTop = 0; }
let onSave = null, fields = [];
const field = (f, v) => {
  const id = `f-${f.k}`, w = f.wide || ['textarea', 'toggle', 'note'].includes(f.t) ? ' w' : '', val = v ?? f.d ?? '';
  if (f.t === 'note') return `<p class="note${w}">${esc(f.l)}</p>`;
  if (f.t === 'toggle') return `<label class="sw${w}"><input type="checkbox" id="${id}"${val ? ' checked' : ''}><span>${esc(f.l)}${f.h ? `<br><small class="mut sm" style="font-weight:400">${esc(f.h)}</small>` : ''}</span></label>`;
  const box = f.t === 'select' ? `<select class="in" id="${id}">${f.o.map(([a, b]) => opt(a, b, String(val))).join('')}</select>` : f.t === 'textarea' ? `<textarea id="${id}" placeholder="${esc(f.p || '')}">${esc(val)}</textarea>`
    : `<input id="${id}" type="${f.t === 'date' ? 'date' : 'text'}"${f.t === 'number' ? ' inputmode="decimal"' : ''} value="${esc(val)}" placeholder="${esc(f.p || '')}" autocomplete="off">`;
  return `<label class="f${w}">${esc(f.l)}${box}${f.h ? `<small>${esc(f.h)}</small>` : ''}</label>`;
};
export function form({ title, intro, f, v = {}, ok = 'Save', del, done }) {
  fields = f; onSave = done;
  open(`<div class="in2"><h2 id="dlgt">${esc(title)}</h2>${intro ? `<p class="mut">${esc(intro)}</p>` : ''}<div class="g2">${f.map(x => field(x, v[x.k])).join('')}</div><p class="fix b" id="ferr" role="alert" hidden></p>
    <div class="foot"><button class="btn main" data-do="formok">${esc(ok)}</button><button type="button" class="btn line" data-do="close">Cancel</button>${del ? `<button type="button" class="btn bad" data-do="formdel">${esc(del.label || 'Delete')}</button>` : ''}</div></div>`);
  A.formdel = del ? () => confirm(del.ask, del.sure || 'Delete', del.run) : null;
}
// The button saves directly, so a dialog works the same in every viewer.
let saving = false;
A.formok = async () => {
  if (!onSave || saving) return;
  const v = {}, err = $('#ferr');
  for (const f of fields) {
    if (f.t === 'note') continue;
    const el = $(`#f-${f.k}`); v[f.k] = f.t === 'toggle' ? el.checked : f.t === 'number' ? (C.has(el.value) ? C.num(el.value) : null) : el.value.trim();
    const bad = f.req && (v[f.k] === '' || v[f.k] == null) ? `Fill in "${f.l}".` : f.t === 'number' && el.value.trim() && !C.has(el.value) ? `"${f.l}" must be a number.` : f.t === 'number' && v[f.k] < 0 && !f.neg ? `"${f.l}" cannot be below zero.` : '';
    if (bad) { err.textContent = bad; err.hidden = false; el.focus(); return; }
  }
  const b = $('#dlg .foot .main'); b.disabled = saving = true; err.hidden = true;
  try { const r = await onSave(v); if (typeof r === 'string') { err.textContent = r; err.hidden = false; err.scrollIntoView({ block: 'nearest' }); } } finally { saving = false; b.disabled = false; }
};
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('#dlg .g2 input:not([type=checkbox])')) { e.preventDefault(); A.formok(); } });
export function confirm(text, yes, run) { onSave = null; open(`<div class="in2"><h2 id="dlgt">Are you sure?</h2><p>${esc(text)}</p><div class="foot"><button class="btn main" data-do="yes">${esc(yes)}</button><button class="btn line" data-do="close">Cancel</button></div></div>`); A.yes = async () => { close(); await run(); }; }
export function message(title, text, hint = 'Change anything you like before sending.') {
  onSave = null;
  open(`<div class="in2"><h2 id="dlgt">${esc(title)}</h2><label class="f"><small>${esc(hint)}</small><textarea id="msg" style="min-height:${Math.min(380, 90 + text.split('\n').length * 24)}px">${esc(text)}</textarea></label><div class="foot"><a class="btn main" id="wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text)}">${ic('send')}Open WhatsApp</a><button class="btn" data-do="copymsg">Copy</button><button class="btn line" data-do="close">Close</button></div></div>`);
  $('#msg').oninput = e => { $('#wa').href = `https://wa.me/?text=${encodeURIComponent(e.target.value)}`; };
}
A.close = close; A.copymsg = () => copy($('#msg').value);

/* ---------- drawing ---------- */
let wait = false;
const typing = () => { const a = document.activeElement; return a && $('#view').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.type !== 'checkbox'; };
export function render(force) {
  if (!force && typing()) { wait = true; return; }
  wait = false; V.frame();
  const main = $('#view'), keep = document.activeElement && document.activeElement.id;
  main.innerHTML = ['loading', 'error', 'locked', 'new'].includes(box.mode) ? V.wait() : (V[ui.view] || V.today)();
  if (V.after[ui.view]) V.after[ui.view]();
  if (keep && !dlg().open) { const k = document.getElementById(keep); if (k && main.contains(k)) k.focus({ preventScroll: true }); }
  snap();
}
V.after = {};
document.addEventListener('focusout', () => setTimeout(() => wait && !typing() && render(), 60));
export function go(view, o = {}) { Object.assign(ui, o); ui.view = view; if (location.hash.slice(1) !== view) history.replaceState(null, '', '#' + view); render(true); scrollTo(0, 0); }
export function snap() { try { window.claude && window.claude.hot && window.claude.hot.snapshot && window.claude.hot.snapshot(() => JSON.parse(JSON.stringify(ui))); } catch {} }
