// The boxes of the store report, for the owner app (storeday.js) and the staff app (me.js).
import * as C from './core.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), inr = v => `${Math.round(C.num(v)) < 0 ? '−' : ''}₹${Math.abs(Math.round(C.num(v))).toLocaleString('en-IN')}`;

const GROUPS = ['sale', 'out', 'loss', 'speed', 'dash', 'own'], val = v => (v == null ? '' : v), LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11h14v10H5zM8 11V8a4 4 0 018 0v3M12 15v2.500"/></svg>';
// Zepto's Outbound screen is long, so a small heading stands before these boxes.
const HEAD = { pat80: 'dh_speed', manual: 'dh_def', rets: 'dh_back' };
// Items sold: OPD × U2O. Nobody can type it, and it follows the two boxes. list: the orders of the packers' list, used while OPD is empty.
export const soldText = (n, list) => { const x = C.withSold(plain(n), list).items; return C.has(x) ? C.num(x).toLocaleString('en-IN') : '–'; };
// What stands in a box: a loss with its minus, whatever is typed that is no number as it is.
const boxed = (k, v) => (C.has(v) && C.MINUS.includes(k) ? C.shown(k, v) : val(v));
/* The boxes. n: the numbers so far, cfg: the settings (for the owner's own numbers), t: the words, extra: what comes after the last group, ph: a number that is used while a box is empty, sales: this store needs its sales, read and odd: boxes that came from the photo, and those that were not clear, lock: numbers that can only be looked at. */
export function dayBoxes({ n, cfg, t, extra = '', open = {}, ph = {}, sales = false, read = [], odd = [], lock = [] }) {
  const shut = (k, kind) => `<span class="dnb lk"><output id="dn-${esc(k)}">${numText(C.shown(k, n[k]), kind, t)}</output>${LOCK}</span>`;
  const all = C.dayNums(cfg).filter(x => x[0] !== 'sales' || sales), one = ([k, g, kind, name, more]) => k === 'items' ? `<label for="dn-items"><b>${t('d_items')}</b><span class="dnb lk"><output id="dn-items" for="dn-orders dn-upo" data-sold>${soldText(n, ph.orders)}</output>${LOCK}</span><small>${t('dx_items')}</small></label>` : `${HEAD[k] ? `<h4>${t(HEAD[k])}</h4>` : ''}<label for="dn-${esc(k)}"><b>${g === 'own' ? esc(name) : t('d_' + k)}</b>${lock.includes(k) && C.has(n[k]) ? shut(k, kind) : `<span class="dnb${odd.includes(k) ? ' odd' : read.includes(k) ? ' read' : ''}">${kind === 'rs' ? '<i>₹</i>' : ''}<input id="dn-${esc(k)}" inputmode="${C.UNDER0.includes(k) ? 'text' : 'decimal'}" autocomplete="off" data-dn="${esc(k)}" value="${esc(boxed(k, n[k]))}"${C.has(ph[k]) ? ` placeholder="${C.num(ph[k])}"` : ''}>${kind === 'pct' ? '<i>%</i>' : kind === 'min' ? `<i>${t('dmin')}</i>` : ''}</span>`}${more ? `<small>${t('dx_' + k)}</small>` : ''}</label>`;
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
export const lossText = (n, t) => { const L = C.LOSSES.filter(k => C.has(n[k])); return L.length ? t('dlossall', { x: inr(C.sum(L.map(k => C.shown(k, n[k])))) }) : ''; };
// One number as it is read, and the numbers as lines, for a report that is already in.
const numText = (v, kind, t) => (kind === 'rs' ? inr(C.num(v)) : `${C.num(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })}${kind === 'pct' ? '%' : kind === 'min' ? ` ${t('dmin')}` : ''}`);
export const dayLines = (n, cfg, t) => C.dayNums(cfg).filter(x => C.has(n[x[0]])).map(([k, g, kind, name]) => [g === 'own' ? name : t('d_' + k), numText(C.shown(k, n[k]), kind, t)]);
// Reads one box. Empty is fine, a dash is 0 as in Zepto, anything else must be a number.
const DASH = /^[-–—−]+$/, bare = v => { const x = v.replace(/[₹,%\s]/g, ''); return DASH.test(x) ? '0' : x.replace(/^[–—−]/, '-'); };
export const plain = n => Object.fromEntries(Object.entries(n).map(([k, v]) => [k, typeof v === 'string' ? bare(v) : v]));
// Someone typed a dash and leaves the box: it shows the 0 that is saved.
export const showZero = el => { if (DASH.test(el.value.trim())) { el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })); } else if (C.MINUS.includes(el.dataset.dn)) el.value = boxed(el.dataset.dn, plain({ v: el.value }).v); };
export const readNums = (n, cfg, some) => C.cleanNums(cfg, plain(n), some);

/* ---------- the two lists of the whole store ----------
   As they are in Zepto: the packers with IPP and orders, then putaway with the quantity. ppl: {id: {ipp, orders, defPct, units}}, rest: people who are not in the staff list,
   staff: [{id, name}], read and odd: boxes that came from the photo, and those that were not clear, as 'id.key'. edit: false only shows them, lock: ['packer', 'putaway'] only shows those.
   Zepto's whole list has no Defect %. Its column is there only when someone has one. rates: {id: {defPct}} from older reports of single shifts of the day, shown without a box. */
const LISTS = [['packer', ['ipp', 'orders', 'defPct']], ['putaway', ['units']]], PARTS = [['packer', ['ipp', 'orders']], ['putaway', ['units']]], there = (m, K) => K.some(k => m[k] !== undefined && m[k] !== null);
const LABEL = { ipp: 'c_ipp', orders: 'c_orders', defPct: 'c_defPct', units: 'c_put' }, isRate = k => C.RATES.includes(k);
export const wholeLabel = (k, t) => t(LABEL[k]);
export function wholeLists({ ppl, rest, staff, t, rates = {}, read = [], odd = [], edit = true, lock = [] }) {
  const nm = id => (staff.find(s => s.id === id) || {}).name || '', nf = v => (C.has(v) ? C.num(v).toLocaleString('en-IN') : '–'), fromShift = (id, m, k) => isRate(k) && !C.has(m[k]) && C.has((rates[id] || {})[k]);
  return LISTS.map(([team, all]) => {
    const can = edit && !lock.includes(team), L = [...Object.entries(ppl).filter(([id, m]) => m && nm(id) && there(m, all)).map(([id, m]) => [id, nm(id), m]), ...rest.filter(m => there(m, all)).map(m => ['', m.name, m])].sort((a, b) => C.num(b[2][all[0]]) - C.num(a[2][all[0]]) || C.num(b[2].orders) - C.num(a[2].orders)), K = all.filter(k => !isRate(k) || L.some(([id, , m]) => C.has(m[k]) || fromShift(id, m, k))), left = can ? staff.filter(s => ['packer', 'putaway'].includes(s.team) && !there(ppl[s.id] || {}, all)).sort((a, b) => a.name.localeCompare(b.name)) : [], sum = team === 'packer' ? 'orders' : 'units';
    if (!L.length && !can) return ''; const add = left.length ? `<label class="f wadd">${t('wadd')}<select class="in" data-ch="wadd" data-wadd="${team}"><option value="">${t('choose')}</option>${left.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></label>` : ''; if (!L.length) return `<details class="dcard wl" data-k="w${team}"><summary><h3>${t(team)}</h3></summary><p class="mut sm">${t('znot')}</p>${add}</details>`;
    const cell = (id, name, m, k) => (fromShift(id, m, k) ? `<span class="ws1">${nf(rates[id][k])}%</span>` : id && can ? `<input inputmode="decimal" autocomplete="off" id="w-${esc(id)}-${k}" data-wk="${k}" value="${esc(val(m[k]))}" aria-label="${esc(`${name}, ${wholeLabel(k, t)}`)}"${odd.includes(`${id}.${k}`) ? ' class="read odd"' : read.includes(`${id}.${k}`) ? ' class="read"' : ''}>` : `<span>${nf(m[k])}${isRate(k) && C.has(m[k]) ? '%' : ''}</span>`);
    const row = ([id, name, m]) => `<div class="wr${id ? '' : ' wo'}"${id ? ` data-wp="${esc(id)}"` : ''}><b>${esc(name)}${id ? '' : `<small>${t('wnot')}</small>`}</b>${K.map(k => cell(id, name, m, k)).join('')}</div>`;
    return `<div class="dcard wl" data-l="${team}"><h3>${t(team)} <span class="mut" style="font-weight:400">${L.length}</span>${edit && !can ? `<span class="lkd">${LOCK}${t('lksaved')}</span>` : ''}</h3><div class="wt n${K.length}"><div class="wr wh"><span>${t('c_name')}</span>${K.map(k => `<span>${wholeLabel(k, t)}</span>`).join('')}</div>${L.map(row).join('')}<div class="wr ws"><b>${t('wtot')}</b>${K.map(k => (k === sum ? `<span data-ws="${k}">${nf(C.sum(L.map(x => (C.has(x[2][k]) ? x[2][k] : 0))))}</span>` : '<span></span>')).join('')}</div></div>${add}</div>`;
  }).join('') + (edit && rest.length ? `<p class="mut sm">${t('wrest')}</p>` : '');
}
// Which of the two is in already.
export function wholeParts(ppl, rest, t, ic) {
  const s = C.wholeSum({ people: ppl, rest }), nf = v => C.num(v).toLocaleString('en-IN'), one = (have, name, text) => `<li${have ? ' class="on"' : ''}>${ic(have ? 'ok' : 'clock')}<span><b>${t(name)}</b><br>${have ? text : t('znot')}</span></li>`;
  return `<ul class="zst">${one(s.packers, 'zpk', t('wpkx', { n: s.packers, x: nf(s.orders) }))}${one(s.putters, 'zpt', t('zptx', { n: s.putters, x: nf(s.units) }))}</ul>`;
}
/* What was read goes into the lists. A new photo of the same list takes the place of the old one; the second half of a long list is added to the first.
   old and x: {people, rest, side}, kinds: what x has. side: [{id or name, ipp, defPct}] from the packer report of one shift: it gives the Defect %, and the IPP only where the whole list has none.
   Gives {people, rest}. */
export function joinWhole(old, x, kinds) {
  const ppl = Object.fromEntries(Object.entries(old.people).map(([id, m]) => [id, { ...m }])), rest = old.rest.map(m => ({ ...m })), same = n => String(n).toLowerCase().replace(/\s+/g, ' ').trim();
  for (const [part, K] of PARTS) {
    if (!kinds[part]) continue; const has2 = Object.entries(x.people).filter(([, m]) => there(m, K)).map(q => q[0]), seen = has2.filter(id => ppl[id] && there(ppl[id], K)).length + x.rest.filter(m => there(m, K) && rest.some(o => same(o.name) === same(m.name) && there(o, K))).length, n = has2.length + x.rest.filter(m => there(m, K)).length;
    if (seen * 2 >= n) for (const m of [...Object.values(ppl), ...rest]) for (const k of K) delete m[k];
  }
  for (const [id, { a, ...m }] of Object.entries(x.people)) ppl[id] = { ...(ppl[id] || {}), ...m }; for (const m of x.rest) { const o = rest.find(q => same(q.name) === same(m.name)); o ? Object.assign(o, m, { name: o.name }) : rest.push({ ...m }); }
  for (const { id, name, ipp, defPct } of x.side || []) { const m = id ? (ppl[id] ??= {}) : rest.find(q => same(q.name) === same(name)) || rest[rest.push({ name }) - 1]; if (C.has(defPct)) m.defPct = defPct; if (!C.has(m.ipp) && C.has(ipp)) m.ipp = ipp; }
  return { people: Object.fromEntries(Object.entries(ppl).filter(([, m]) => Object.keys(m).length)), rest: rest.filter(m => LISTS.some(([, K]) => there(m, K))) };
}
