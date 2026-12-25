// The boxes of the store report, for the owner app (storeday.js) and the staff app (me.js).
import * as C from './core.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), inr = v => `₹${Math.round(C.num(v)).toLocaleString('en-IN')}`;

const GROUPS = ['sale', 'loss', 'speed', 'dash', 'own'], val = v => (v == null ? '' : v);
/* The boxes. n: the numbers so far, cfg: the settings (for the owner's own numbers), t: the words, extra: what comes after the last group. */
export function dayBoxes({ n, cfg, t, extra = '', open = {} }) {
  const all = C.dayNums(cfg), one = ([k, g, kind, name, more]) => `<label for="dn-${esc(k)}"><b>${g === 'own' ? esc(name) : t('d_' + k)}</b><span class="dnb">${kind === 'rs' ? '<i>₹</i>' : ''}<input id="dn-${esc(k)}" inputmode="decimal" autocomplete="off" data-dn="${esc(k)}" value="${esc(val(n[k]))}">${kind === 'pct' ? '<i>%</i>' : kind === 'min' ? `<i>${t('dmin')}</i>` : ''}</span>${more ? `<small>${t('dx_' + k)}</small>` : ''}</label>`;
  return GROUPS.map(g => { const L = all.filter(x => x[1] === g), grid = `<div class="dnums">${L.map(one).join('')}</div>`, some = L.some(x => C.has(n[x[0]])); if (g === 'own') return L.length || extra ? `<div class="dcard"><h3>${t('dg_own')}</h3>${L.length ? grid : ''}${extra}</div>` : ''; return g === 'dash' ? `<details class="dcard" data-k="dash"${open.dash || some ? ' open' : ''}><summary><h3>${t('dg_dash')}</h3></summary>${grid}</details>` : `<div class="dcard"><h3>${t('dg_' + g)}</h3>${grid}${g === 'loss' ? `<p class="dsum" data-dsum>${lossText(n, t)}</p>` : ''}</div>`; }).join('');
}
export const lossText = (n, t) => { const L = C.LOSSES.filter(k => C.has(n[k])); return L.length ? t('dlossall', { x: inr(C.sum(L.map(k => n[k]))) }) : ''; };
// The numbers as lines to read, for a report that is already in.
export const dayLines = (n, cfg, t) => C.dayNums(cfg).filter(x => C.has(n[x[0]])).map(([k, g, kind, name]) => [g === 'own' ? name : t('d_' + k), kind === 'rs' ? inr(C.num(n[k])) : `${C.num(n[k]).toLocaleString('en-IN', { maximumFractionDigits: 2 })}${kind === 'pct' ? '%' : kind === 'min' ? ` ${t('dmin')}` : ''}`]);
// Reads one box. Empty is fine, anything else must be a number.
export const plain = n => Object.fromEntries(Object.entries(n).map(([k, v]) => [k, typeof v === 'string' ? v.replace(/[₹,%\s]/g, '') : v]));
export const readNums = (n, cfg) => C.cleanNums(cfg, plain(n));
