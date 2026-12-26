// The boxes of the store report, for the owner app (storeday.js) and the staff app (me.js).
import * as C from './core.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), inr = v => `₹${Math.round(C.num(v)).toLocaleString('en-IN')}`;

const GROUPS = ['sale', 'loss', 'speed', 'dash', 'own'], val = v => (v == null ? '' : v);
/* The boxes. n: the numbers so far, cfg: the settings (for the owner's own numbers), t: the words, extra: what comes after the last group, ph: a number that is used while a box is empty. */
export function dayBoxes({ n, cfg, t, extra = '', open = {}, ph = {} }) {
  const all = C.dayNums(cfg), one = ([k, g, kind, name, more]) => `<label for="dn-${esc(k)}"><b>${g === 'own' ? esc(name) : t('d_' + k)}</b><span class="dnb">${kind === 'rs' ? '<i>₹</i>' : ''}<input id="dn-${esc(k)}" inputmode="decimal" autocomplete="off" data-dn="${esc(k)}" value="${esc(val(n[k]))}"${C.has(ph[k]) ? ` placeholder="${C.num(ph[k])}"` : ''}>${kind === 'pct' ? '<i>%</i>' : kind === 'min' ? `<i>${t('dmin')}</i>` : ''}</span>${more ? `<small>${t('dx_' + k)}</small>` : ''}</label>`;
  return GROUPS.map(g => { const L = all.filter(x => x[1] === g), grid = `<div class="dnums">${L.map(one).join('')}</div>`, some = L.some(x => C.has(n[x[0]])); if (g === 'own') return L.length || extra ? `<div class="dcard"><h3>${t('dg_own')}</h3>${L.length ? grid : ''}${extra}</div>` : ''; return g === 'dash' ? `<details class="dcard" data-k="dash"${open.dash || some ? ' open' : ''}><summary><h3>${t('dg_dash')}</h3></summary>${grid}</details>` : `<div class="dcard"><h3>${t('dg_' + g)}</h3>${grid}${g === 'loss' ? `<p class="dsum" data-dsum>${lossText(n, t)}</p>` : ''}</div>`; }).join('');
}
export const lossText = (n, t) => { const L = C.LOSSES.filter(k => C.has(n[k])); return L.length ? t('dlossall', { x: inr(C.sum(L.map(k => n[k]))) }) : ''; };
// The numbers as lines to read, for a report that is already in.
export const dayLines = (n, cfg, t) => C.dayNums(cfg).filter(x => C.has(n[x[0]])).map(([k, g, kind, name]) => [g === 'own' ? name : t('d_' + k), kind === 'rs' ? inr(C.num(n[k])) : `${C.num(n[k]).toLocaleString('en-IN', { maximumFractionDigits: 2 })}${kind === 'pct' ? '%' : kind === 'min' ? ` ${t('dmin')}` : ''}`]);
// Reads one box. Empty is fine, anything else must be a number.
export const plain = n => Object.fromEntries(Object.entries(n).map(([k, v]) => [k, typeof v === 'string' ? v.replace(/[₹,%\s]/g, '') : v]));
export const readNums = (n, cfg, some) => C.cleanNums(cfg, plain(n), some);

/* ---------- the two lists of the whole store ----------
   As they are in Zepto: the packers with IPP and orders, then putaway with the quantity. ppl: {id: {ipp, orders, units}}, rest: people who are not in the staff list,
   staff: [{id, name}], read and odd: boxes that came from the photo, and those that were not clear, as 'id.key'. edit: false only shows them. */
const LISTS = [['packer', [['ipp', 'IPP'], ['orders', '']]], ['putaway', [['units', '']]]], there = (m, K) => K.some(([k]) => m[k] !== undefined && m[k] !== null);
export function wholeLists({ ppl, rest, staff, t, read = [], odd = [], edit = true }) {
  const nm = id => (staff.find(s => s.id === id) || {}).name || '', nf = v => (C.has(v) ? C.num(v).toLocaleString('en-IN') : '–'), say = (k, l) => l || t(k === 'orders' ? 'c_orders' : 'c_put');
  return LISTS.map(([team, K]) => {
    const L = [...Object.entries(ppl).filter(([id, m]) => m && nm(id) && there(m, K)).map(([id, m]) => [id, nm(id), m]), ...rest.filter(m => there(m, K)).map(m => ['', m.name, m])].sort((a, b) => C.num(b[2][K[0][0]]) - C.num(a[2][K[0][0]]) || C.num(b[2].orders) - C.num(a[2].orders)), left = edit ? staff.filter(s => ['packer', 'putaway'].includes(s.team) && !there(ppl[s.id] || {}, K)).sort((a, b) => a.name.localeCompare(b.name)) : [], last = K[K.length - 1][0];
    if (!L.length && !edit) return ''; const add = left.length ? `<label class="f wadd">${t('wadd')}<select class="in" data-ch="wadd" data-wadd="${team}"><option value="">${t('choose')}</option>${left.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></label>` : ''; if (!L.length) return `<details class="dcard wl" data-k="w${team}"><summary><h3>${t(team)}</h3></summary><p class="mut sm">${t('znot')}</p>${add}</details>`;
    const row = ([id, name, m]) => `<div class="wr${id ? '' : ' wo'}"${id ? ` data-wp="${esc(id)}"` : ''}><b>${esc(name)}${id ? '' : `<small>${t('wnot')}</small>`}</b>${K.map(([k, l]) => (id && edit ? `<input inputmode="decimal" autocomplete="off" id="w-${esc(id)}-${k}" data-wk="${k}" value="${esc(val(m[k]))}" aria-label="${esc(`${name}, ${say(k, l)}`)}"${odd.includes(`${id}.${k}`) ? ' class="read odd"' : read.includes(`${id}.${k}`) ? ' class="read"' : ''}>` : `<span>${nf(m[k])}</span>`)).join('')}</div>`;
    return `<div class="dcard wl" data-l="${team}"><h3>${t(team)} <span class="mut" style="font-weight:400">${L.length}</span></h3><div class="wt n${K.length}"><div class="wr wh"><span>${t('c_name')}</span>${K.map(([k, l]) => `<span>${say(k, l)}</span>`).join('')}</div>${L.map(row).join('')}<div class="wr ws"><b>${t('wtot')}</b>${K.length > 1 ? '<span></span>' : ''}<span data-ws="${last}">${nf(C.sum(L.map(x => (C.has(x[2][last]) ? x[2][last] : 0))))}</span></div></div>${add}</div>`;
  }).join('') + (edit && rest.length ? `<p class="mut sm">${t('wrest')}</p>` : '');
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
  for (const [team, K] of LISTS) {
    if (!kinds[team]) continue; const has2 = Object.entries(x.people).filter(([, m]) => there(m, K)).map(q => q[0]), seen = has2.filter(id => ppl[id] && there(ppl[id], K)).length + x.rest.filter(m => there(m, K) && rest.some(o => same(o.name) === same(m.name) && there(o, K))).length, n = has2.length + x.rest.filter(m => there(m, K)).length;
    if (seen * 2 >= n) for (const m of [...Object.values(ppl), ...rest]) for (const [k] of K) delete m[k];
  }
  for (const [id, { a, ...m }] of Object.entries(x.people)) ppl[id] = { ...(ppl[id] || {}), ...m }; for (const m of x.rest) { const o = rest.find(q => same(q.name) === same(m.name)); o ? Object.assign(o, m, { name: o.name }) : rest.push({ ...m }); }
  return { people: Object.fromEntries(Object.entries(ppl).filter(([, m]) => Object.keys(m).length)), rest: rest.filter(m => LISTS.some(([, K]) => there(m, K))) };
}
