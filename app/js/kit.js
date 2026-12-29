// The touch parts that both apps share: date, time and list pickers, hints, flip cards, swipe cards, and what happens on scroll.
// Every picker sits on top of a normal field. The field keeps the value, so forms, saving and screen readers work as usual.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ENGLISH = { loc: 'en-IN', today: 'Today', yest: 'Yesterday', tom: 'Tomorrow', clear: 'Clear', set: 'Set time', close: 'Close', find: 'Search', none: 'Nothing found', help: 'Help', turn: 'Turn over', prev: 'Before', next: 'After', choose: 'Choose', time: 'Time', date: 'Date', hour: 'Hour', minute: 'Minute', top: 'Back to top' };
let W = { ...ENGLISH };
export const setWords = w => { W = { ...ENGLISH, ...(w || {}) }; };
const pad = n => String(n).padStart(2, '0'), iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, dateOf = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const I = { cal: '<path d="M4 6h16v14H4zM4 10.500h16M8.500 3v5M15.500 3v5"/>', clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>', down: '<path d="M6 9l6 6 6-6"/>', ok: '<path d="M4 12.500l5.500 5.500L20 6.500"/>', left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', turn: '<path d="M4 11a8 8 0 0114-4.500L20 9M20 4v5h-5M20 13a8 8 0 01-14 4.500L4 15M4 20v-5h5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>' };
const svg = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
export const clock12 = t => { if (!/^\d{1,2}:\d{2}/.test(t || '')) return ''; const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'am' : 'pm'}`; };

/* ---------- the picker sheet ---------- */
let sheet = null, field = null, byTouch = false, touched = 0;
addEventListener('pointerdown', () => { touched = performance.now(); }, { capture: true, passive: true });
export const picking = () => !!(sheet && sheet.open);
function show(title, html, cls = '') {
  if (!sheet || !sheet.isConnected) {
    sheet = document.createElement('dialog'); sheet.id = 'kp'; document.body.append(sheet);
    sheet.addEventListener('click', e => { if (e.target === sheet || e.target.closest('[data-kx]')) sheet.close(); });
    sheet.addEventListener('close', () => { if (byTouch && field) field.blur(); document.dispatchEvent(new Event('picked')); });
  }
  sheet.className = cls; sheet.setAttribute('aria-label', title); sheet.lang = W.loc.slice(0, 2);
  sheet.innerHTML = `<div class="kin"><header><h2>${esc(title)}</h2><button type="button" class="kx" data-kx aria-label="${esc(W.close)}">${svg('x')}</button></header>${html}</div>`;
  if (!sheet.open) sheet.showModal();
}
const nameOf = el => { const l = el.closest('label'), t = l && (l.querySelector('.fl') || l).firstChild; return (el.getAttribute('aria-label') || (t && t.nodeType === 3 ? t.textContent : t ? t.textContent : '') || W.choose).replace(/[₹:]\s*$/, '').trim(); };
// A live update can redraw the page while the sheet is open, so the field is looked up again before the value goes in.
function give(value) { const el = field && field.isConnected ? field : field && field.id && document.getElementById(field.id); sheet.close(); if (!el) return; el.dataset.own = ''; if (el.value === value) return; el.value = value; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }

function pickList(el) {
  const O = [...el.options].filter(o => !o.disabled), row = o => `<button type="button" role="option" aria-selected="${o.selected}" data-v="${esc(o.value)}"><span>${esc(o.textContent)}</span>${o.selected ? svg('ok') : ''}</button>`;
  show(nameOf(el), `${O.length > 9 ? `<input type="search" class="kfind" placeholder="${esc(W.find)}" aria-label="${esc(W.find)}" autocomplete="off">` : ''}<div class="klist" role="listbox">${O.map(row).join('')}</div>`);
  const L = sheet.querySelector('.klist'), on = L.querySelector('[aria-selected=true]'), f = sheet.querySelector('.kfind');
  L.onclick = e => { const b = e.target.closest('[data-v]'); if (b) give(b.dataset.v); };
  L.onkeydown = e => { const B = [...L.children].filter(b => !b.hidden), i = B.indexOf(document.activeElement), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: B.length - 1 }[e.key]; if (to !== undefined && B[to]) { e.preventDefault(); B[to].focus(); } };
  if (f) f.oninput = () => { const q = f.value.trim().toLowerCase(); let n = 0; for (const b of L.querySelectorAll('[data-v]')) { b.hidden = !!q && !b.textContent.toLowerCase().includes(q); n += b.hidden ? 0 : 1; } let e = L.querySelector('.knone'); if (!n && !e) { e = document.createElement('p'); e.className = 'knone'; e.textContent = W.none; L.append(e); } else if (n && e) e.remove(); };
  if (on) { on.focus({ preventScroll: true }); L.scrollTop = on.offsetTop - L.clientHeight / 2 + on.offsetHeight / 2; }
}

function pickDate(el) {
  const now = iso(new Date()), min = el.min || '', max = el.max || '', ok = d => (!min || d >= min) && (!max || d <= max), days = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  let at = el.value || el.dataset.at || (ok(now) ? now : max || min), y = +at.slice(0, 4), m = +at.slice(5, 7) - 1, years = !el.value && !!el.dataset.at, way = '';
  const chips = [[now, W.today], max && max <= now ? [days(-1), W.yest] : [days(1), W.tom]].filter(c => ok(c[0])), wd = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(W.loc, { weekday: 'narrow' }));
  show(nameOf(el), `<div class="kmon"><button type="button" data-go="-1" aria-label="${esc(W.prev)}">${svg('left')}</button><button type="button" data-yr></button><button type="button" data-go="1" aria-label="${esc(W.next)}">${svg('right')}</button></div><div class="kday"></div><div class="kchips">${chips.map(c => `<button type="button" data-d="${c[0]}">${esc(c[1])}</button>`).join('')}${el.dataset.clear !== undefined && el.value ? `<button type="button" data-d="">${esc(W.clear)}</button>` : ''}</div>`, 'kdate');
  const box = sheet.querySelector('.kday'), head = sheet.querySelector('[data-yr]'), can = (yy, mm) => ok(`${yy}-${pad(mm + 1)}-01`) || ok(iso(new Date(yy, mm + 1, 0))) || (min && max && min >= `${yy}-${pad(mm + 1)}-01` && min <= iso(new Date(yy, mm + 1, 0)));
  const draw = () => {
    head.innerHTML = `${esc(years ? String(y) : new Date(y, m, 1).toLocaleDateString(W.loc, { month: 'long', year: 'numeric' }))}${svg('down')}`; head.setAttribute('aria-expanded', years);
    const [a, b] = sheet.querySelectorAll('[data-go]'); a.disabled = years ? !can(y - 1, 11) : !can(m ? y : y - 1, (m + 11) % 12); b.disabled = years ? !can(y + 1, 0) : !can(m === 11 ? y + 1 : y, (m + 1) % 12);
    if (years) box.innerHTML = `<div class="kmonths ${way}">${Array.from({ length: 12 }, (_, i) => `<button type="button" data-m="${i}"${can(y, i) ? '' : ' disabled'} aria-pressed="${el.value.startsWith(`${y}-${pad(i + 1)}`)}">${esc(new Date(y, i, 1).toLocaleDateString(W.loc, { month: 'short' }))}</button>`).join('')}</div>`;
    else { const first = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate(); box.innerHTML = `<div class="kwd" aria-hidden="true">${wd.map(x => `<span>${esc(x)}</span>`).join('')}</div><div class="kgrid ${way}">${'<i></i>'.repeat(first)}${Array.from({ length: n }, (_, i) => { const d = `${y}-${pad(m + 1)}-${pad(i + 1)}`; return `<button type="button" data-d="${d}"${ok(d) ? '' : ' disabled'} aria-pressed="${d === el.value}"${d === now ? ' class="now"' : ''} aria-label="${esc(dateOf(d).toLocaleDateString(W.loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}">${i + 1}</button>`; }).join('')}</div>`; }
  };
  const step = n => { const b = sheet.querySelector(`[data-go="${n}"]`); if (b.disabled) return; way = n < 0 ? 'l' : 'r'; if (years) y += n; else { m += n; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } } draw(); };
  sheet.querySelector('.kin').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.go) step(+b.dataset.go); else if (b.dataset.yr !== undefined) { years = !years; way = ''; draw(); } else if (b.dataset.m) { m = +b.dataset.m; years = false; way = ''; draw(); } else if (b.dataset.d !== undefined) give(b.dataset.d); };
  let x0 = null; box.onpointerdown = e => { x0 = e.clientX; }; box.onpointerup = e => { if (x0 !== null && Math.abs(e.clientX - x0) > 48) step(e.clientX < x0 ? 1 : -1); x0 = null; };
  box.addEventListener('click', e => { if (e.detail && box.moved) e.stopPropagation(); }, true); box.onpointermove = e => { box.moved = x0 !== null && Math.abs(e.clientX - x0) > 12; };
  draw(); (box.querySelector('[aria-pressed=true]') || box.querySelector('.now') || head).focus({ preventScroll: true });
}

function pickTime(el) {
  const [h, mi] = (el.value || el.dataset.start || '09:00').split(':').map(Number), H = Array.from({ length: 12 }, (_, i) => i + 1), M = [...new Set([...Array.from({ length: 12 }, (_, i) => i * 5), mi])].sort((a, b) => a - b), A = ['am', 'pm'], R = 46;
  const col = (k, L, label) => `<div class="kwheel" data-w="${k}" tabindex="0" role="listbox" aria-label="${esc(label)}">${L.map((x, i) => `<button type="button" tabindex="-1" role="option" data-i="${i}">${k === 'm' ? pad(x) : x}</button>`).join('')}</div>`;
  show(nameOf(el), `<div class="kwheels">${col('h', H, W.hour)}<b>:</b>${col('m', M, W.minute)}${col('a', A, 'am, pm')}</div><div class="kfoot"><button type="button" class="btn main" data-set></button>${el.dataset.clear !== undefined && el.value ? `<button type="button" class="btn line" data-off>${esc(W.clear)}</button>` : ''}</div>`, 'ktime');
  const w = k => sheet.querySelector(`[data-w=${k}]`), idx = k => Math.max(0, Math.min({ h: 11, m: M.length - 1, a: 1 }[k], Math.round(w(k).scrollTop / R))), set = sheet.querySelector('[data-set]');
  const read = () => { const hh = H[idx('h')] % 12 + (idx('a') ? 12 : 0); for (const k of 'hma') [...w(k).children].forEach((b, i) => b.setAttribute('aria-selected', i === idx(k))); const v = `${pad(hh)}:${pad(M[idx('m')])}`; set.textContent = `${W.set}: ${clock12(v)}`; return v; };
  w('h').scrollTop = H.indexOf(h % 12 || 12) * R; w('m').scrollTop = M.indexOf(mi) * R; w('a').scrollTop = h >= 12 ? R : 0;
  for (const k of 'hma') { w(k).onscroll = read; w(k).onclick = e => { const b = e.target.closest('[data-i]'); if (b) w(k).scrollTo({ top: b.dataset.i * R, behavior: 'smooth' }); }; }
  set.onclick = () => give(read()); const off = sheet.querySelector('[data-off]'); if (off) off.onclick = () => give(''); read(); set.focus({ preventScroll: true });
}

/* ---------- putting the pickers on the fields ---------- */
const FIELDS = 'select:not([multiple]),input[type=date],input[type=time]';
const text = el => (el.type === 'time' ? clock12(el.value) : el.value ? dateOf(el.value).toLocaleDateString(W.loc, { weekday: 'short', day: 'numeric', month: 'short', ...(el.value.slice(0, 4) === String(new Date().getFullYear()) ? {} : { year: 'numeric' }) }) : '');
const face = el => { const f = el.parentNode.querySelector('.kf'); if (f) { const t = text(el); f.firstChild.textContent = t || el.dataset.empty || (el.type === 'time' ? W.time : W.date); f.classList.toggle('none', !t); } };
export function dress(root) {
  for (const el of root.querySelectorAll(FIELDS)) {
    if (el.parentNode.classList.contains('kw')) { face(el); continue; }
    const w = document.createElement('span'); w.className = `kw ${el.tagName === 'SELECT' ? 'ks' : 'kd'}`; el.before(w); w.append(el);
    if (el.tagName !== 'SELECT') { w.insertAdjacentHTML('beforeend', `<span class="kf" aria-hidden="true"><b></b>${svg(el.type === 'time' ? 'clock' : 'cal')}</span>`); face(el); } else w.insertAdjacentHTML('beforeend', svg('down'));
  }
  for (const s of root.querySelectorAll('.swp:not([data-on])')) startSwipe(s);
}
const openFor = el => { if (el.disabled || picking()) return; field = el; hideHint(); if (el.tagName === 'SELECT') pickList(el); else if (el.type === 'time') pickTime(el); else pickDate(el); };
document.addEventListener('click', e => { const w = e.target.closest && e.target.closest('.kw'); if (!w) return; e.preventDefault(); byTouch = performance.now() - touched < 900; openFor(w.querySelector('select,input')); }, true);
document.addEventListener('keydown', e => { const el = e.target; if (el.matches && el.matches('.kw select,.kw input') && (['Enter', ' ', 'F4'].includes(e.key) || (e.altKey && e.key === 'ArrowDown'))) { e.preventDefault(); e.stopPropagation(); byTouch = false; openFor(el); } }, true);
for (const k of ['input', 'change']) document.addEventListener(k, e => { if (e.target.matches && e.target.matches('.kd input')) face(e.target); }, true);
new MutationObserver(L => { for (const x of L) for (const n of x.addedNodes) if (n.nodeType === 1 && n.isConnected && !n.closest('#kp')) { if (n.matches(FIELDS) && !n.parentNode.classList.contains('kw')) dress(n.parentNode); else if (n.querySelector(FIELDS + ',.swp:not([data-on])')) dress(n); else if (n.matches('.swp:not([data-on])')) startSwipe(n); } }).observe(document.documentElement, { childList: true, subtree: true });

/* ---------- hints ---------- */
// A small ? beside a heading or a field. Tapping it opens a bright note next to it; tapping anywhere closes it.
export const hint = (t, cls = '') => (t ? `<button type="button" class="hq ${cls}" data-hint="${esc(t)}" aria-expanded="false" aria-label="${esc(W.help)}"></button>` : '');
let bub = null, from = null, since = 0;
export function hideHint() { if (bub) { bub.remove(); bub = null; } if (from) { from.setAttribute('aria-expanded', 'false'); from = null; } }
function showHint(b) {
  const again = b === from; hideHint(); if (again) return; from = b; since = Date.now(); b.setAttribute('aria-expanded', 'true');
  bub = document.createElement('div'); bub.className = 'hb'; bub.setAttribute('role', 'status'); bub.innerHTML = `<i></i>${esc(b.dataset.hint).replace(/\n/g, '<br>')}`; (b.closest('dialog') || document.body).append(bub);
  if (bub.showPopover) { bub.popover = 'manual'; bub.showPopover(); }
  const r = b.getBoundingClientRect(), w = Math.min(320, innerWidth - 24); bub.style.width = `${w}px`; const h = bub.offsetHeight, x = Math.max(12, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 12)), under = r.bottom + h + 20 < innerHeight || r.top < h + 20;
  bub.style.left = `${x}px`; bub.style.top = `${under ? r.bottom + 10 : r.top - h - 10}px`; bub.classList.toggle('above', !under); bub.style.setProperty('--x', `${r.left + r.width / 2 - x}px`);
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-hint]'); if (b) { e.preventDefault(); e.stopPropagation(); showHint(b); } else hideHint(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && bub) { e.preventDefault(); hideHint(); } }, true);
addEventListener('scroll', e => { if (bub && Date.now() - since > 400 && (!from.isConnected || (e.target.contains && e.target.contains(from)))) hideHint(); }, { capture: true, passive: true });

/* ---------- flip cards ---------- */
const turned = new Set();
export const flip = (id, front, back, cls = '') => { const on = turned.has(id), b = `<button type="button" class="flt" aria-label="${esc(W.turn)}">${svg('turn')}</button>`; return `<div class="flip ${cls}${on ? ' on' : ''}" data-flip="${esc(id)}"><div class="fli"><div class="flf"${on ? ' inert' : ''}>${front}${b}</div><div class="flb"${on ? '' : ' inert'}>${back}${b}</div></div></div>`; };
document.addEventListener('click', e => { const f = e.target.closest && e.target.closest('.flip'); if (!f) return; const b = e.target.closest('button,a,input,label,summary'); if (b && f.contains(b) && !b.classList.contains('flt')) return; const on = f.classList.toggle('on'), id = f.dataset.flip; on ? turned.add(id) : turned.delete(id); f.querySelector('.flf').inert = on; f.querySelector('.flb').inert = !on; });

/* ---------- swipe cards ---------- */
// swipe: cards side by side with dots under them. tabs: the same, with names on top that follow the finger.
const place = new Map();
const track = (id, L, label) => `<div class="swt" tabindex="0" role="group" aria-label="${esc(label)}">${L.map(x => `<div class="swi">${x}</div>`).join('')}</div>`;
export const swipe = (id, L, label = '') => (L.length < 2 ? `<div class="swone">${L.join('')}</div>` : `<div class="swp" data-swp="${esc(id)}">${track(id, L, label)}<div class="swd"><button type="button" data-sw="-1" aria-label="${esc(W.prev)}">${svg('left')}</button><span>${L.length < 9 ? L.map(() => '<i></i>').join('') : ''}</span><b></b><button type="button" data-sw="1" aria-label="${esc(W.next)}">${svg('right')}</button></div></div>`);
export const tabs = (id, names, L, label = '') => (L.length < 2 ? L.join('') : `<div class="swp fit" data-swp="${esc(id)}"><div class="swn" role="tablist">${names.map((n, i) => `<button type="button" role="tab" data-to="${i}">${n}</button>`).join('')}</div>${track(id, L, label)}</div>`);
export const setPlace = (id, i) => place.set(id, i);
const at = t => { const w = t.firstElementChild ? t.firstElementChild.offsetWidth + (parseFloat(getComputedStyle(t).columnGap) || 0) : 1; return Math.max(0, Math.min(t.children.length - 1, Math.round(t.scrollLeft / (w || 1)))); };
const moveTo = (t, i, smooth = true) => { const c = t.children[i]; if (c) t.scrollTo({ left: c.offsetLeft - t.children[0].offsetLeft, behavior: smooth ? 'smooth' : 'instant' }); };
// The row is exactly as high as the open card, so nothing in it can be pushed up or down.
const tall = (t, c) => { const q = getComputedStyle(t); t.style.height = `${c.offsetHeight + parseFloat(q.paddingTop) + parseFloat(q.paddingBottom)}px`; t.style.setProperty('--h', `${c.offsetHeight}px`); };
const fit = new ResizeObserver(L => { for (const x of L) { const t = x.target.parentNode, s = t && t.closest('.fit'); if (s && [...t.children].indexOf(x.target) === (place.get(s.dataset.swp) || 0)) tall(t, x.target); } });
function mark(s, i) {
  const t = s.querySelector('.swt'), n = t.children.length, was = place.get(s.dataset.swp) || 0; place.set(s.dataset.swp, i); s.querySelectorAll('.swd i').forEach((d, j) => d.classList.toggle('on', j === i)); const b = s.querySelector('.swd b'); if (b) { b.textContent = `${i + 1} / ${n}`; s.querySelector('[data-sw="-1"]').disabled = !i; s.querySelector('[data-sw="1"]').disabled = i === n - 1; }
  [...s.querySelectorAll('.swn [data-to]')].forEach((b, j) => { const on = j === i; if ((b.getAttribute('aria-selected') === 'true') !== on && on) { const h = b.parentNode; h.scrollTo({ left: b.offsetLeft - h.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' }); } b.setAttribute('aria-selected', on); });
  if (s.classList.contains('fit')) { [...t.children].forEach((c, j) => c.classList.toggle('off', j !== i)); tall(t, t.children[i]); }
  // The names of the two long lists stay on top. The other list opens at its first line, not in its middle.
  const p = was !== i && s.parentNode; if (p && p.classList.contains('wlt') && p.getBoundingClientRect().top < 0) scrollBy({ top: p.getBoundingClientRect().top, behavior: 'instant' });
}
// A box in a card that is not the open one: that card opens first, at once.
export function reveal(el) {
  const c = el.closest('.swi'), s = c && c.closest('.swp'); if (!s) return; const t = c.parentNode, i = [...t.children].indexOf(c); if (i === (place.get(s.dataset.swp) || 0)) return;
  t.style.transition = 'none'; mark(s, i); moveTo(t, i, false); void t.offsetHeight; t.style.transition = '';
}
function startSwipe(s) {
  s.dataset.on = 1; const t = s.querySelector('.swt'), i = Math.min(place.get(s.dataset.swp) || 0, t.children.length - 1); if (i) moveTo(t, i, false); mark(s, i);
  if (s.classList.contains('fit')) [...t.children].forEach(c => fit.observe(c));
  // A tapped card counts at once, so a live update in the middle of the slide does not take the person back.
  let aim = null, late, wide = t.clientWidth; const free = () => { aim = null; };
  // A phone that is turned changes the width of the cards: the same card stays open.
  const still = () => { if (!t.clientWidth || t.clientWidth === wide) return true; wide = t.clientWidth; moveTo(t, place.get(s.dataset.swp) || 0, false); return false; }; new ResizeObserver(still).observe(t);
  t.addEventListener('scroll', () => { if (t.scrollTop && s.classList.contains('fit')) t.scrollTop = 0; if (!still()) return; const j = at(t); if (aim !== null) { if (j === aim) free(); return; } if (j !== place.get(s.dataset.swp)) mark(s, j); }, { passive: true });
  t.addEventListener('pointerdown', free, { passive: true });
  s.addEventListener('click', e => { const b = e.target.closest('[data-sw],[data-to]'); if (!b || b.closest('.swp') !== s) return; e.stopPropagation(); const j = Math.max(0, Math.min(t.children.length - 1, b.dataset.to !== undefined ? +b.dataset.to : (place.get(s.dataset.swp) || 0) + +b.dataset.sw)); aim = j; clearTimeout(late); late = setTimeout(() => { free(); if (t.isConnected && at(t) !== j) mark(s, at(t)); }, 1200); mark(s, j); moveTo(t, j); });
}

/* ---------- swiping from one part of a page to the next ----------
   part(el): the element that moves when a finger on `el` goes sideways, or nothing where swiping does not count. go(step, look): opens the part on the left (-1) or the right (1). With look it only says whether there is one.
   A finger on something that moves sideways itself, in a box that is being typed in, or at the very edge, where the phone has its own back gesture, is left alone. */
export function sideways(part, go) {
  let s = null; const stop = () => { if (s && s.on) { const e = s.e; e.style.transition = 'transform .2s'; e.style.transform = ''; setTimeout(() => { e.style.transition = ''; }, 220); } s = null; };
  const own = (n, e) => { for (; n && n !== e; n = n.parentElement) if (n.scrollWidth > n.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true; return false; };
  document.addEventListener('touchstart', ev => {
    stop(); const p = ev.touches[0], e = ev.touches.length === 1 && !document.querySelector('dialog[open]') && ev.target.closest && part(ev.target); if (!e || p.clientX < 24 || p.clientX > innerWidth - 24 || ev.target === document.activeElement || own(ev.target, e.parentElement)) return;
    s = { e, x: p.clientX, y: p.clientY, t: Date.now(), dx: 0, on: false };
  }, { passive: true });
  document.addEventListener('touchmove', ev => {
    if (!s) return; if (ev.touches.length > 1 || !s.e.isConnected) return stop(); const p = ev.touches[0], dx = p.clientX - s.x, dy = p.clientY - s.y; if (!s.on) { if (Math.hypot(dx, dy) < 10) return; if (Math.abs(dx) < 1.6 * Math.abs(dy)) { s = null; return; } s.on = true; }
    s.dx = dx; if (moves()) s.e.style.transform = `translateX(${Math.round(dx * (go(dx < 0 ? 1 : -1, true) ? 0.45 : 0.12))}px)`;
  }, { passive: true });
  document.addEventListener('touchend', () => { if (!s) return; const { dx, t, on, e } = s, step = dx < 0 ? 1 : -1, far = on && (Math.abs(dx) > 90 || (Math.abs(dx) > 45 && Date.now() - t < 350)) && !String(getSelection() || ''); if (!far || !go(step, true)) return stop(); e.style.transform = ''; s = null; try { localStorage.setItem('fm-swiped', '1'); } catch {} go(step); }, { passive: true });
  document.addEventListener('touchcancel', stop, { passive: true });
}
// A row that slides, such as the days: pulled past its first or last item, the browser would go back a page. At each end only the way that is left can be pulled.
document.addEventListener('scroll', ev => { const e = ev.target; if (e.classList && e.classList.contains('odays')) e.style.touchAction = `pan-y pinch-zoom ${e.scrollLeft < 2 ? 'pan-right' : e.scrollLeft > e.scrollWidth - e.clientWidth - 2 ? 'pan-left' : 'pan-x'}`; }, { capture: true, passive: true });
// One line that tells of it, on a phone, until the first swipe.
export const swipeTip = text => { try { if (localStorage.getItem('fm-swiped')) return ''; } catch {} return `<p class="swh">${svg('left')}<span>${esc(text)}</span>${svg('right')}</p>`; };

/* ---------- movement ---------- */
// A new page slides in from the side it was opened to. Redrawing the same page never moves anything.
let gone; const moves = () => !matchMedia('(prefers-reduced-motion:reduce)').matches;
export function enter(el, back) { hideHint(); if (!moves()) return; el.classList.remove('enter', 'enterb'); void el.offsetWidth; el.classList.add(back ? 'enterb' : 'enter'); clearTimeout(gone); gone = setTimeout(() => el.classList.remove('enter', 'enterb'), 700); }
export function cheer() { if (!moves()) return; const b = document.createElement('div'); b.className = 'cheer'; b.setAttribute('aria-hidden', 'true'); b.innerHTML = Array.from({ length: 34 }, (_, i) => `<i style="left:${(i * 37) % 100}%;--d:${(i % 9) * 90}ms;--r:${(i * 83) % 360}deg;--s:${((i * 29) % 80) - 40}px;background:${['#ffd21e', '#7af0b4', '#ff7452', '#8e62d9', '#4f8bff'][i % 5]}"></i>`).join(''); document.body.append(b); setTimeout(() => b.remove(), 3200); }
let topb = null;
addEventListener('scroll', () => { document.body.classList.toggle('down', scrollY > 12); const far = scrollY > 1100; if (far && !topb) { topb = document.createElement('button'); topb.id = 'totop'; topb.type = 'button'; topb.setAttribute('aria-label', W.top); topb.innerHTML = svg('up'); topb.onclick = () => scrollTo({ top: 0, behavior: 'smooth' }); document.body.append(topb); } if (topb) topb.classList.toggle('on', far); }, { passive: true });

/* ---------- a conversation fills the screen ----------
   `body.talk` is on while the screen has a conversation (`talk` in chat.js), and off as soon as another one is drawn. The keyboard covers the page
   without making it shorter. So while someone writes, the page gets the height that is left (--vh) and its place (--vt): the name stays at the top
   and the box stands on the keyboard. The bottom menu makes room until the keyboard is gone. */
const vv = window.visualViewport, most = {};
const room = () => { if (!vv) return; const b = document.body, w = Math.round(vv.width), f = document.activeElement; if (vv.scale < 1.05) most[w] = Math.max(most[w] || 0, vv.height); const on = b.classList.contains('talk') && vv.scale < 1.05 && !!f && f.id === 'chat' && vv.height < most[w] - 120; b.classList.toggle('kb', on); for (const [k, v] of [['--vh', vv.height], ['--vt', vv.offsetTop]]) on ? b.style.setProperty(k, `${Math.round(v)}px`) : b.style.removeProperty(k); };
if (vv) { room(); for (const e of ['resize', 'scroll']) vv.addEventListener(e, room); for (const e of ['focusin', 'focusout']) document.addEventListener(e, () => setTimeout(room, 60)); }
export const talkOff = () => { const b = document.body; if (b.classList.contains('talk') && !document.querySelector(`${b.classList.contains('staff') ? '#me' : '#view'} #chx`)) { b.classList.remove('talk'); room(); } };

/* ---------- 25 on a page ---------- */
export const PAGE = 25;
// act(n): the attributes that make a button open page n. Shows the first, the last and the pages near this one.
export function pager(total, page, act) {
  const n = Math.ceil(total / PAGE); if (n < 2) return ''; const near = [...new Set([0, page - 1, page, page + 1, n - 1])].filter(i => i >= 0 && i < n).sort((a, b) => a - b);
  return `<nav class="pgs" aria-label="Pages"><p>${page * PAGE + 1}–${Math.min(total, (page + 1) * PAGE)} / ${total.toLocaleString('en-IN')}</p><div><button type="button" ${act(page - 1)}${page ? '' : ' disabled'} aria-label="${esc(W.prev)}">${svg('left')}</button>${near.map((i, j) => `${j && i - near[j - 1] > 1 ? '<i>…</i>' : ''}<button type="button" ${act(i)}${i === page ? ' aria-current="true"' : ''}>${i + 1}</button>`).join('')}<button type="button" ${act(page + 1)}${page < n - 1 ? '' : ' disabled'} aria-label="${esc(W.next)}">${svg('right')}</button></div></nav>`;
}

/* ---------- a file picked while the screen changes ----------
   New numbers can redraw the screen while someone is choosing a photo. The box that was tapped is then gone from the page,
   so its files are handed to the new screen instead of being lost. */
document.addEventListener('click', e => {
  const i = e.target; if (!(i instanceof HTMLInputElement) || i.type !== 'file' || i.dataset.held) return; i.dataset.held = 1; const at = ['dlg', 'view', 'me'].find(x => i.closest('#' + x));
  i.addEventListener('change', () => { if (i.isConnected || !i.files.length) return; i.hidden = true; (document.getElementById(at) || document.body).append(i); i.dispatchEvent(new Event('change', { bubbles: true })); i.remove(); });
}, true);

/* ---------- a finger on the screen ----------
   New numbers wait until the finger lifts. Otherwise the button under it could be drawn again and the tap would be lost. */
let finger = 0;
export const pressing = () => finger > 0 && Date.now() - finger < 2000;
document.addEventListener('pointerdown', () => { finger = Date.now(); }, true); document.addEventListener('click', () => { finger = 0; }, true);
for (const e of ['pointerup', 'pointercancel']) document.addEventListener(e, () => setTimeout(() => { finger = 0; document.dispatchEvent(new Event('picked')); }, 40), true);
