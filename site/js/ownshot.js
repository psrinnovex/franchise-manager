// A person's own screenshot of Zepto's app: reading it on the phone, and showing it beside the reports. The staff app and the owner's app both use this.
import * as C from './core.js';
import { esc, ic } from './ui.js';
import { strip } from './proof.js';
import { clock } from './letter.js';

// The names as they are on Zepto's screen, so that a person can compare them.
export const OWNNAME = { orders: 'c_orders', ipp: 'c_ipp', defects: 'own_defects', defPct: 'own_defPct' };
const LOOK = { wait: '', same: 'good', part: 'watch', diff: 'fix', none: 'fix' }, SORT = ['diff', 'none', 'part', 'wait', 'same'], nf = v => (Math.round(v * 100) / 100).toLocaleString('en-IN'), show = (k, v) => `${nf(v)}${k === 'defPct' ? '%' : ''}`;
export const ownChip = (st, t) => `<span class="lgs ${LOOK[st]}">${st === 'same' ? ic('ok') : ''}${t('own_' + st)}</span>`;
// Why a screen can hold less than the report, or what the result means for the person.
export const ownWhy = (r, t) => t(r.st === 'part' ? `ownx_${r.why}` : `ownx_${r.st}`);
// The four numbers, and next to them what the report has.
export function ownTable(r, t) {
  const rep = Object.fromEntries(r.rows.map(x => [x[0], x])), two = r.rows.length > 0;
  return `<table class="owt"><thead><tr><th></th><th>${t('ownmine')}</th>${two ? `<th>${t('ownrep')}</th>` : ''}</tr></thead><tbody>${C.OWN.map(k => { const x = rep[k], off = x && x[3] === 'diff'; return `<tr${off ? ` class="${r.st === 'part' ? 'watch' : 'fix'}"` : ''}><th scope="row">${t(OWNNAME[k]).replace(/ %/, '')}</th><td>${show(k, r.v[k])}</td>${two ? `<td>${x ? show(k, x[2]) : '–'}</td>` : ''}</tr>`; }).join('')}</tbody></table>`;
}
export const ownPhotos = (n, where, act) => (n ? strip(Array.from({ length: n }, () => ({ t: 'image/jpeg', p: 'x.jpg' })), { area: 'self', ...where }, act) : '');
/* Everyone's screenshots of one shift or of the whole store, for the shift incharge and the owner. list: from ownList. pick(id): that person's numbers in a report that is not sent yet.
   open(key): is this line open. store: only for an owner. act: how a tap is named in this app. */
export function ownTeam({ list, name, pick, t, dt, date, store, open, act }) {
  const L = list.L.map(x => ({ ...x, r: { ...C.ownResult(x.F, pick ? [name, pick(x.id)] : undefined), v: x.F.own.v } })).sort((a, b) => SORT.indexOf(a.r.st) - SORT.indexOf(b.r.st) || a.name.localeCompare(b.name));
  const row = x => { const o = x.F.own, k = `own|${date}|${name}|${x.id}`; return `<details class="owr" data-k="${esc(k)}"${open(k) ? ' open' : ''}><summary><span><b>${esc(x.name)}</b><small>${t('c_ipp')} ${nf(o.v.ipp)}, ${nf(o.v.orders)} ${t('c_orders').toLowerCase()}</small>${x.odd.length ? `<small class="fix">${x.odd.map(([q, a]) => (q === 'twin' ? t('owntwin', { n: esc(a) }) : t('ownagain', { d: dt(a) }))).join(' ')}</small>` : ''}</span>${ownChip(x.r.st, t)}</summary>
    ${ownTable(x.r, t)}<p class="sm">${[x.r.st === 'part' ? ownWhy(x.r, t) : '', o.rt ? `${t('ownat', { h: clock(o.rt) })}.` : '', o.hand ? `${t('ownhand', { x: o.hand.map(q => t(OWNNAME[q])).join(', ') })}.` : ''].filter(Boolean).join(' ')}</p>${ownPhotos(o.f, { ...(store ? { store } : {}), date, person: x.id }, act)}</details>`; };
  return `${L.length ? L.map(row).join('') : `<p class="sm">${t('ownzero')}</p>`}${list.left.length ? `<p class="sm"><b>${t('ownleft')}:</b> ${esc(list.left.slice(0, 30).map(x => x.name).join(', '))}${list.left.length > 30 ? ` +${list.left.length - 30}` : ''}</p>` : ''}`;
}

/* ---------- on the person's phone ---------- */
/* When a picture was taken: from its name, as phones and WhatsApp give it, or from the file. sure: it can be relied on. A picture that was chosen just now often has the time of now. */
export function whenOf(file, now = new Date()) {
  const m = String((file && file.name) || '').match(/(?:^|\D)(20\d\d)[-_.]?(0[1-9]|1[0-2])[-_.]?(0[1-9]|[12]\d|3[01])(?:[-_ .T]*(?:at )?([01]\d|2[0-3])[-_.:]?([0-5]\d))?/); if (m) { const d = new Date(+m[1], m[2] - 1, +m[3], m[4] === undefined ? 23 : +m[4], m[5] === undefined ? 59 : +m[5]); if (C.iso(d) <= C.iso(now)) return { at: d > now ? now : d, sure: true }; }
  const x = Number(file && file.lastModified); return x > 0 && x < now - 6e5 ? { at: new Date(x), sure: true } : { at: now, sure: false };
}
// Reads the picture. {v, odd, rt, part: a picture of the numbers alone}, or null when it is not the screen "Shift Details".
// news: hears how much of the reader's files has come, when they are not on the phone yet.
export async function readShot(file, step, news = null) {
  const [{ thorPhoto }, S, { readerNews }] = await Promise.all([import('./readthor.js'), import('./sheet.js'), import('./reader.js')]); readerNews(news);
  try {
    const pic = await S.drawnPicture(file), r = await thorPhoto(pic, (c, s, o) => S.readCanvas(c, s, o), step); if (!r) return null;
    // The part with the numbers, large enough to compare with the boxes.
    const [x, y, w, h] = r.part, k = Math.min(1, 900 / w), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(pic, x, y, w, h, 0, 0, c.width, c.height); return { ...r, part: c.toDataURL('image/jpeg', 0.85) };
  } finally { readerNews(null); }
}
