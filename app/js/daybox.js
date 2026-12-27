// The boxes of the store report, for the owner app (storeday.js) and the staff app (me.js).
import * as C from './core.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), inr = v => `${Math.round(C.num(v)) < 0 ? '−' : ''}₹${Math.abs(Math.round(C.num(v))).toLocaleString('en-IN')}`;

const GROUPS = ['sale', 'out', 'loss', 'speed', 'dash', 'own'], val = v => (v == null ? '' : v), LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11h14v10H5zM8 11V8a4 4 0 018 0v3M12 15v2.500"/></svg>';
// Zepto's Outbound screen is long, so a small heading stands before these boxes.
const HEAD = { pat80: 'dh_speed', manual: 'dh_def', rets: 'dh_back' };
// Items sold: OPD × U2O. Nobody can type it, and it follows the two boxes. list: the orders of the packers' list, used while OPD is empty.
export const soldText = (n, list) => { const x = C.withSold(plain(n), list).items; return C.has(x) ? C.num(x).toLocaleString('en-IN') : '–'; };
/* The boxes. n: the numbers so far, cfg: the settings (for the owner's own numbers), t: the words, extra: what comes after the last group, ph: a number that is used while a box is empty, sales: this store needs its sales, read and odd: boxes that came from the photo, and those that were not clear. */
export function dayBoxes({ n, cfg, t, extra = '', open = {}, ph = {}, sales = false, read = [], odd = [] }) {
  const all = C.dayNums(cfg).filter(x => x[0] !== 'sales' || sales), one = ([k, g, kind, name, more]) => k === 'items' ? `<label for="dn-items"><b>${t('d_items')}</b><span class="dnb lk"><output id="dn-items" for="dn-orders dn-upo" data-sold>${soldText(n, ph.orders)}</output>${LOCK}</span><small>${t('dx_items')}</small></label>` : `${HEAD[k] ? `<h4>${t(HEAD[k])}</h4>` : ''}<label for="dn-${esc(k)}"><b>${g === 'own' ? esc(name) : t('d_' + k)}</b><span class="dnb${odd.includes(k) ? ' odd' : read.includes(k) ? ' read' : ''}">${kind === 'rs' ? '<i>₹</i>' : ''}<input id="dn-${esc(k)}" inputmode="${C.UNDER0.includes(k) ? 'text' : 'decimal'}" autocomplete="off" data-dn="${esc(k)}" value="${esc(val(n[k]))}"${C.has(ph[k]) ? ` placeholder="${C.num(ph[k])}"` : ''}>${kind === 'pct' ? '<i>%</i>' : kind === 'min' ? `<i>${t('dmin')}</i>` : ''}</span>${more ? `<small>${t('dx_' + k)}</small>` : ''}</label>`;
  return GROUPS.map(g => { const L = all.filter(x => x[1] === g), grid = `<div class="dnums">${L.map(one).join('')}</div>`, some = L.some(x => C.has(n[x[0]])); if (g === 'own') return L.length || extra ? `<div class="dcard"><h3>${t('dg_own')}</h3>${L.length ? grid : ''}${extra}</div>` : ''; return g === 'dash' ? `<details class="dcard" data-k="dash"${open.dash || some ? ' open' : ''}><summary><h3>${t('dg_dash')}</h3></summary>${grid}</details>` : `<div class="dcard"><h3>${t('dg_' + g)}</h3>${grid}${g === 'loss' ? `<p class="dsum" data-dsum>${lossText(n, t)}</p>` : ''}</div>`; }).join('');
}
/* The days side by side, to slide and to tap. L: [[date, class, how it stands], ...], on: the day that is open, act: the attribute of a button, dt: how a date is written, ic: the icons. */
export const dayStrip = (L, on, act, dt, ic) => `<div class="odays" role="group">${L.map(([d, c, s]) => `<button ${act} data-v="${esc(d)}" aria-pressed="${d === on}"><small>${esc(dt(d, { weekday: 'short' }))}</small><b>${esc(dt(d, { day: 'numeric', month: 'short' }))}</b><span class="${c}">${c === 'good' ? ic('ok') : ''}${esc(s)}</span></button>`).join('')}</div>`;
// Puts the open day in the middle. When the same day is drawn again, the strip stays where the finger left it.
let slid = {};
export function showDay(el) {
  const b = el && el.querySelector('.odays [aria-pressed=true]'), p = b && b.parentNode, d = b && b.dataset.v; if (!b) return; p.scrollLeft = slid.d === d ? slid.x : b.offsetLeft - (p.clientWidth - b.offsetWidth) / 2;
  slid = { d, x: p.scrollLeft }; p.onscroll = () => { if (p.isConnected) slid = { d, x: p.scrollLeft }; };
}
export const lossText = (n, t) => { const L = C.LOSSES.filter(k => C.has(n[k])); return L.length ? t('dlossall', { x: inr(C.sum(L.map(k => n[k]))) }) : ''; };
// The numbers as lines to read, for a report that is already in.
export const dayLines = (n, cfg, t) => C.dayNums(cfg).filter(x => C.has(n[x[0]])).map(([k, g, kind, name]) => [g === 'own' ? name : t('d_' + k), kind === 'rs' ? inr(C.num(n[k])) : `${C.num(n[k]).toLocaleString('en-IN', { maximumFractionDigits: 2 })}${kind === 'pct' ? '%' : kind === 'min' ? ` ${t('dmin')}` : ''}`]);
// Reads one box. Empty is fine, a dash is 0 as in Zepto, anything else must be a number.
const DASH = /^[-–—−]+$/, bare = v => { const x = v.replace(/[₹,%\s]/g, ''); return DASH.test(x) ? '0' : x.replace(/^[–—−]/, '-'); };
export const plain = n => Object.fromEntries(Object.entries(n).map(([k, v]) => [k, typeof v === 'string' ? bare(v) : v]));
// Someone typed a dash and leaves the box: it shows the 0 that is saved.
export const showZero = el => { if (DASH.test(el.value.trim())) { el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })); } };
export const readNums = (n, cfg, some) => C.cleanNums(cfg, plain(n), some);

/* ---------- the two lists of the whole store ----------
   As they are in Zepto: the packers with IPP and orders, then putaway with the quantity. ppl: {id: {ipp, orders, defPct, units}}, rest: people who are not in the staff list,
   staff: [{id, name}], read and odd: boxes that came from the photo, and those that were not clear, as 'id.key'. edit: false only shows them.
   The two lists stand side by side: a tap on the name or a swipe goes from one to the other. tabs: the swipe of kit.js, id: where the open one is remembered.
   Zepto's whole list has no Defect %. Its boxes are empty and can stay so. */
const LISTS = [['packer', ['ipp', 'orders', 'defPct']], ['putaway', ['units']]], PARTS = [['packer', ['ipp', 'orders']], ['putaway', ['units']]], there = (m, K) => K.some(k => m[k] !== undefined && m[k] !== null);
const LABEL = { ipp: 'c_ipp', orders: 'c_orders', defPct: 'c_defPct', units: 'c_put' }, isPct = k => k === 'defPct';
export const wholeLabel = (k, t) => t(LABEL[k]);
// Which list a new photo opens: the one that was read. With both, the packers.
export const listAt = kinds => (kinds.putaway && !kinds.packer ? 1 : 0);
export function wholeLists({ ppl, rest, staff, t, read = [], odd = [], edit = true, tabs = null, id = 'wlist' }) {
  const nm = id => (staff.find(s => s.id === id) || {}).name || '', nf = v => (C.has(v) ? C.num(v).toLocaleString('en-IN') : '–');
  const both = LISTS.map(([team, K0]) => {
    const K = edit || [...Object.values(ppl), ...rest].some(m => m && C.has(m.defPct)) ? K0 : K0.filter(k => !isPct(k));
    const L = [...Object.entries(ppl).filter(([id, m]) => m && nm(id) && there(m, K)).map(([id, m]) => [id, nm(id), m]), ...rest.filter(m => there(m, K)).map(m => ['', m.name, m])].sort((a, b) => C.num(b[2][K[0]]) - C.num(a[2][K[0]]) || C.num(b[2].orders) - C.num(a[2].orders)), left = edit ? staff.filter(s => ['packer', 'putaway'].includes(s.team) && !there(ppl[s.id] || {}, K)).sort((a, b) => a.name.localeCompare(b.name)) : [], sum = team === 'packer' ? 'orders' : 'units';
    if (!L.length && !edit) return null; const name = `${t(team)} <span>${L.length}</span>`; const add = left.length ? `<label class="f wadd">${t('wadd')}<select class="in" data-ch="wadd" data-wadd="${team}"><option value="">${t('choose')}</option>${left.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></label>` : ''; if (!L.length) return [name, `<div class="dcard wl" data-l="${team}"><p class="mut">${t('znot')}</p>${add}</div>`];
    const cell = (id, name, m, k) => (id && edit ? `<input inputmode="decimal" autocomplete="off" id="w-${esc(id)}-${k}" data-wk="${k}" value="${esc(val(m[k]))}"${isPct(k) ? ` placeholder="${esc(wholeLabel(k, t))}"` : ''} aria-label="${esc(`${name}, ${wholeLabel(k, t)}`)}"${odd.includes(`${id}.${k}`) ? ' class="read odd"' : read.includes(`${id}.${k}`) ? ' class="read"' : ''}>` : `<span>${nf(m[k])}${isPct(k) && C.has(m[k]) ? '%' : ''}</span>`);
    const row = ([id, name, m]) => `<div class="wr${id ? '' : ' wo'}"${id ? ` data-wp="${esc(id)}"` : ''}><b>${esc(name)}${id ? '' : `<small>${t('wnot')}</small>`}</b>${K.map(k => cell(id, name, m, k)).join('')}</div>`;
    return [name, `<div class="dcard wl" data-l="${team}"><div class="wt n${K.length}${edit ? '' : ' ro'}"><div class="wr wh"><span>${t('c_name')}</span>${K.map(k => `<span>${wholeLabel(k, t)}</span>`).join('')}</div>${L.map(row).join('')}<div class="wr ws"><b>${t('wtot')}</b>${K.map(k => (k === sum ? `<span data-ws="${k}">${nf(C.sum(L.map(x => (C.has(x[2][k]) ? x[2][k] : 0))))}</span>` : '<span></span>')).join('')}</div></div>${add}</div>`];
  }).filter(Boolean);
  return (both.length < 2 || !tabs ? both.map(([n, h]) => `<h3 class="wn">${n}</h3>${h}`).join('') : `<div class="wlt">${tabs(id, both.map(x => x[0]), both.map(x => x[1]), `${t('packer')}, ${t('putaway')}`)}</div>`) + (edit && rest.length ? `<p class="mut sm">${t('wrest')}</p>` : '');
}
// Which of the two is in already.
export function wholeParts(ppl, rest, t, ic) {
  const s = C.wholeSum({ people: ppl, rest }), nf = v => C.num(v).toLocaleString('en-IN'), one = (have, name, text) => `<li${have ? ' class="on"' : ''}>${ic(have ? 'ok' : 'clock')}<span><b>${t(name)}</b><br>${have ? text : t('znot')}</span></li>`;
  return `<ul class="zst">${one(s.packers, 'zpk', t('wpkx', { n: s.packers, x: nf(s.orders) }))}${one(s.putters, 'zpt', t('zptx', { n: s.putters, x: nf(s.units) }))}</ul>`;
}
/* What was read goes into the lists. A new photo of the same list takes the place of the old one; the second half of a long list is added to the first.
   old and x: {people, rest}, kinds: what x has. Gives {people, rest}. */
export function joinWhole(old, x, kinds) {
  const ppl = Object.fromEntries(Object.entries(old.people).map(([id, m]) => [id, { ...m }])), rest = old.rest.map(m => ({ ...m })), same = n => String(n).toLowerCase().replace(/\s+/g, ' ').trim();
  for (const [part, K] of PARTS) {
    if (!kinds[part]) continue; const has2 = Object.entries(x.people).filter(([, m]) => there(m, K)).map(q => q[0]), seen = has2.filter(id => ppl[id] && there(ppl[id], K)).length + x.rest.filter(m => there(m, K) && rest.some(o => same(o.name) === same(m.name) && there(o, K))).length, n = has2.length + x.rest.filter(m => there(m, K)).length;
    if (seen * 2 >= n) for (const m of [...Object.values(ppl), ...rest]) for (const k of K) delete m[k];
  }
  for (const [id, { a, ...m }] of Object.entries(x.people)) ppl[id] = { ...(ppl[id] || {}), ...m }; for (const m of x.rest) { const o = rest.find(q => same(q.name) === same(m.name)); o ? Object.assign(o, m, { name: o.name }) : rest.push({ ...m }); }
  return { people: Object.fromEntries(Object.entries(ppl).filter(([, m]) => Object.keys(m).length)), rest: rest.filter(m => LISTS.some(([, K]) => there(m, K))) };
}
