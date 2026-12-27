// The stores of an owner: one switch at the top of every screen, in the main app and in the app of the other owners.
// All stores together, or one by one. A screen that is about a single store shows all of them side by side first (`each`), and a tap opens one.
import * as C from './core.js';
import { box } from './data.js';
import { A, ui, $, esc, ic, stores, oneStore, render, go, STORE } from './ui.js';

// No switch: a page of one person or one conversation, and pages that are the same for every store.
const NONE = new Set(['person', 'one', 'leave', 'letter', 'ticket', 'stores', 'biz', 'rules', 'auto', 'data', 'policy', 'account', 'alerts']);
// What is typed, uploaded or compared here belongs to one store, so there is no "All stores".
const SINGLE = new Set(['report', 'day', 'store', 'compare', 'plan', 'pays', 'many', 'attup']);

// The store that was chosen is there again when the app is opened the next time. It stays on this phone, for this login only.
const key = () => `fm-store-${box.uid || ''}`;
export const lastStore = () => { try { return localStorage.getItem(key()) || ''; } catch { return ''; } };
STORE.take = v => { ui.store = v; ui.all = false; try { localStorage.setItem(key(), v); } catch {} if (STORE.took) STORE.took(v); };
// The store on the screen. A half-typed report or a list that is being added keeps its own until it is saved.
const here = () => (STORE.at[ui.view] ? STORE.at[ui.view]() : SINGLE.has(ui.view) ? (oneStore() || {}).id : ui.store);

STORE.draw = () => {
  const bar = $('#stbar'); if (!bar) return; const L = stores(), on = L.length > 1 && !['loading', 'error', 'locked', 'new'].includes(box.mode) && !NONE.has(ui.view); bar.hidden = !on; document.body.classList.toggle('sts', on); if (!on) return;
  const cur = here(), n = box.view || !STORE.count ? {} : STORE.count(), one = (id, name) => `<button data-do="pickst" data-v="${esc(id)}" aria-pressed="${id === cur}"><span>${esc(name)}</span>${n[id] ? `<i aria-label="${n[id]} urgent">${n[id]}</i>` : ''}</button>`;
  const html = `<div class="stl" role="group" aria-label="Store">${SINGLE.has(ui.view) ? '' : one('all', 'All stores')}${L.map(s => one(s.id, s.name)).join('')}</div>`; if (bar.dataset.was === html) return;
  const old = bar.querySelector('.stl'), x = old ? old.scrollLeft : 0, f = document.activeElement, was = f && bar.contains(f) && f.dataset.v; bar.innerHTML = html; bar.dataset.was = html;
  const row = bar.querySelector('.stl'), b = row.querySelector('[aria-pressed=true]'); row.scrollLeft = x; if (was) { const k = [...row.children].find(e => e.dataset.v === was); if (k) k.focus({ preventScroll: true }); }
  if (b && (b.offsetLeft < row.scrollLeft + 16 || b.offsetLeft + b.offsetWidth > row.scrollLeft + row.clientWidth - 16)) row.scrollLeft = b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2;
};
A.pickst = el => { const v = el.dataset.v, f = STORE.set[ui.view]; if (v === ui.store && v === here()) return; if (f && v !== here()) f(v); else { STORE.take(v); render(true); } };

// All stores on a screen that is about one store: a line for each, with what matters there. `f` gives {say, v, sub, c}: the words, the number, what is under it, and its colour.
export const allStores = () => ui.store === 'all' && stores().length > 1;
export const each = f => `<div class="list people stall">${stores().map(s => { const x = f(s); return `<button class="row" data-do="tostore" data-s="${esc(s.id)}"><span><h3>${esc(s.name)}</h3><span class="mut sm">${x.say}</span></span>${x.v == null ? '' : `<span class="r"><b class="${x.c || ''}">${x.v}</b>${x.sub ? `<br><span class="sm ${x.sc || 'mut'}">${x.sub}</span>` : ''}</span>`}${ic('next')}</button>`; }).join('')}</div>`;
A.tostore = el => go(ui.view, { store: el.dataset.s });
export const wide = html => html.replace('class="f"', 'class="f w"');
