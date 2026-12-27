// Photos of Zepto's Outbound screen and its loss reports (losses.js) in the store report. One photo shows the last 7 days and one file a whole month, so what was read is kept here for all days until it is saved, for the owner's and the manager's screen (storeday.js) and the staff app (me.js).
import * as C from './core.js';
import { joinMetrics } from './readmetrics.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), same = (a, b) => (C.has(a) ? Math.abs(C.num(a) - C.num(b)) < 1e-9 && C.has(b) : !C.has(b));
/* o: {photos: what was read, from files too (loss, and f gives the proof of a day), fixed: {day: {key: what a person typed}}, seen: {day: [keys a person looked at]}, j: all photos together}. Photos add to those before them.
   orders: {day: orders that are saved already}, cfg: the settings, for the owner's own numbers. */
export function addOutbound(o, photos, orders, cfg) { const x = o || { photos: [], fixed: {}, seen: {} };
  // A loss report has the whole month and is downloaded again every day, so the newest one counts. What a person typed stays, unless the newest one has another number than before.
  const val = w => w && w.cand[0][0];
  for (const p of photos) { if (p.loss) for (const q of x.photos) if (q.loss) for (const [d, N] of Object.entries(p.days)) for (const k in N) if (q.days[d] && q.days[d][k]) { if (val(q.days[d][k]) !== val(N[k]) && x.fixed[d]) delete x.fixed[d][k]; delete q.days[d][k]; } x.photos.push(p); }
  x.j = joinMetrics(x.photos, orders, Object.fromEntries(((cfg || {}).dayMore || []).map(q => [q.id, q.kind]))); return x; }
// The days, the newest first. ok: which days may be used.
export const outDays = (o, ok = () => true) => (o ? Object.keys(o.j.days).filter(d => ok(d) && Object.keys(outNums(o, d)).length).sort().reverse() : []);
// The numbers of a day. What a person typed goes before the photo.
export const outNums = (o, d) => ({ ...(o.j.days[d] || {}), ...(o.fixed[d] || {}) });
// The numbers of a day that were not clear and that nobody has looked at yet, in the order of the screen.
export const outOdd = (o, d) => { const S = o.seen[d] || []; return C.DAYNUMS.map(x => x[0]).concat(o.j.odd[d] || []).filter((k, i, L) => L.indexOf(k) === i && (o.j.odd[d] || []).includes(k) && !S.includes(k)); };
export const outPic = (o, d, k) => o.photos.map(p => (p.days[d] || {})[k]).filter(w => w && w.pic).sort((a, b) => (b.fit || 0) - (a.fit || 0)).map(w => w.pic)[0] || '';
// A person looked at a number, and may have typed another one. undefined leaves the number as it is.
export function outFix(o, d, k, v) { if (!o || !o.j.days[d]) return; if (v !== undefined) (o.fixed[d] ??= {})[k] = v; const S = (o.seen[d] ??= []); if (!S.includes(k)) S.push(k); }
export const outDrop = (o, d) => { if (o) { delete o.j.days[d]; for (const p of o.photos) delete p.days[d]; } };
// What saving a day would change. n: the numbers saved now. Numbers that are not clear are left out.
export function outDiff(o, d, n) { const odd = outOdd(o, d), V = Object.entries(outNums(o, d)).filter(([k, v]) => !odd.includes(k) && C.has(v)), old = n || {}; return { odd, use: Object.fromEntries(V), fresh: V.filter(([k]) => !C.has(old[k])).length, change: V.filter(([k, v]) => C.has(old[k]) && !same(old[k], v)).map(([k, v]) => [k, old[k], v]) }; }
/* The fewest photos that together show every line of a day, for the proof of that day. Gives their places in o.photos. */
export function outProof(o, d) { const all = o.photos.map(p => Object.keys(p.days[d] || {})), left = new Set(all.flat()), out = []; while (left.size) { const i = all.map((L, j) => [L.filter(k => left.has(k)).length, j]).sort((a, b) => b[0] - a[0])[0]; if (!i || !i[0]) break; out.push(i[1]); all[i[1]].forEach(k => left.delete(k)); } return out; }
// The files that prove a day: the photos that show it, and from a loss report only the items of that day.
export const outFiles = (o, d) => outProof(o, d).map(i => { const f = o.photos[i].f; return typeof f === 'function' ? f(d) : f; }).filter(Boolean);
// The files that were just picked, as proof of the day on the screen. Those that do not have this day, or were not used, are left out. x: what intake gave.
export const proofNow = (files, x, d) => files.flatMap((f, i) => { const m = (x.days || []).find(q => q.file === i); return (x.bad || []).includes(i) || (m && !Object.keys(m.days[d] || {}).length) ? [] : [m && m.of ? m.of(d) : f]; });
// What a person typed for a number of a day: null when it cannot be right.
export const goodNum = (k, v) => C.has(v) && (C.num(v) >= 0 || C.UNDER0.includes(k) || C.MINUS.includes(k));
export const numName = (k, cfg, t) => { const x = C.dayNums(cfg).find(q => q[0] === k); return x ? (x[1] === 'own' ? x[3] : t(`d_${k}`)) : k; };
/* The numbers that are not clear, each with its small picture. L: [[day, key], ...], act: the attribute of a button, ic: the icons, dt: how a day is written. */
export function outCheck(o, L, { t, act, ic, dt, cfg }) {
  return L.length ? `<div class="gap odd" id="outodd"><b>${t(L.length === 1 ? 'uodd1' : 'uodd', { n: L.length })}</b><p>${t('mcheck')}</p>${L.map(([d, k]) => { const p = outPic(o, d, k), v = outNums(o, d)[k], l = numName(k, cfg, t); return `<div class="ock"><span><b>${esc(l)}</b><small>${esc(dt(d))}</small></span>${p ? `<img src="${p}" alt="">` : '<i></i>'}<input inputmode="${C.UNDER0.includes(k) ? 'text' : 'decimal'}" autocomplete="off" data-ov="${esc(d)}|${esc(k)}" value="${esc(v ?? '')}" aria-label="${esc(`${l}, ${dt(d)}`)}"><button ${act}="outok" data-v="${esc(d)}|${esc(k)}" aria-label="${esc(`${t('mright')}: ${l}, ${dt(d)}`)}">${ic('ok')}</button></div>`; }).join('')}</div>` : '';
}
