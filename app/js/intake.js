// Brings the numbers of the store report in from an Excel or CSV file, a photo or a screenshot. Used by owners, managers and shift incharges.
import * as C from './core.js';
import { fileTables, photoWords, isPhoto, drawnPicture, readCanvas } from './sheet.js';
import { zeptoTables, zeptoPhoto, zeptoPeople, twoReports, nameKey, dateISO } from './readzepto.js';
import { metricsPhoto } from './readmetrics.js';
import { readerNews, mb } from './reader.js';
import { tr, LOCALE } from './lang.js';
import { esc, $ } from './ui.js';
import { dress } from './kit.js';

export const keep = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || '{}'); const e = Object.entries(v).slice(-300); localStorage.setItem(k, JSON.stringify(Object.fromEntries(e))); } catch {} return {}; };
// What is said while the reader's files come: how much of them is here.
export const getting = (t, x) => t('rdget', { a: mb(x.got), b: mb(x.all) });
// A question in the app's own dialog. Gives back the chosen values, or null when it is closed.
export function ask(title, intro, rows, ok, no) {
  return new Promise(done => {
    const d = $('#dlg'); let out = null;
    d.innerHTML = `<div class="in2"><h2 id="dlgt">${esc(title)}</h2><p class="mut">${esc(intro)}</p><div class="g2">${rows.map(r => `<label class="f w">${esc(r.l)}<select class="in" data-k="${esc(r.k)}">${r.o.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(r.v ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`).join('')}</div><div class="foot"><button class="btn main" data-y>${esc(ok)}</button><button class="btn line" data-n>${esc(no)}</button></div></div>`;
    dress(d); d.querySelector('[data-y]').onclick = () => { out = Object.fromEntries([...d.querySelectorAll('select')].map(s => [s.dataset.k, s.value])); d.close(); }; d.querySelector('[data-n]').onclick = () => d.close();
    d.addEventListener('close', () => done(out), { once: true }); if (!d.open) d.showModal(); d.scrollTop = 0;
  });
}
/* files: from a file box. list: the people of this store. got: which of Zepto's two lists are in the report already. own: the names of the owner's own numbers. store: {mine: names of this store, others: [[name, names], ...]}, to notice a file of another store.
   Zepto's two lists of the whole store (Packer, IPP, Orders and the putaway list of the day) are known by their headings: both can be added together, or one after the other.
   Gives {people, rest, days, said, odd, kinds, warn} or {error}. kinds: what was read of each list. rest: the people of the lists who are not in the staff list. days: the numbers of each day from photos of the Outbound screen and from Zepto's shrinkage and DQ loss files. bad: the files that were not used, by their place. warn: what a person has to know before saving.
   Nothing is sent anywhere: files and photos are read on this phone. */
// The boxes that an upload filled, as 'id.key'.
export const readKeys = x => Object.entries(x.people).flatMap(([id, m]) => Object.keys(m).filter(k => k !== 'a').map(k => `${id}.${k}`));
// Reading several photos takes a while. The phone must not switch its screen off meanwhile.
export async function intake(files, o) { let on = null; try { if ([...files].some(isPhoto) && navigator.wakeLock) on = await navigator.wakeLock.request('screen').catch(() => null); return await readAll(files, o); } finally { if (on) on.release().catch(() => {}); } }
async function readAll(files, { list, lang = 0, step = () => {}, got = {}, own = [], store = {}, date = '' }) {
  const t = (k, v) => tr(lang, k, v), out = { people: {}, kinds: {}, warn: [], rest: [], days: [], bad: [], day: '' }, Z = [], most = 10; const odd = new Set(); let any = false, error = '', none = 0;
  for (const [i, f] of [...files].slice(0, most).entries()) {
    const many = files.length > 1 ? ` (${i + 1}/${Math.min(most, files.length)})` : '';
    try {
      const photo = isPhoto(f); step(t(photo ? 'uphoto' : 'ufile') + many); readerNews(x => step(getting(t, x) + many));
      if (!photo) {
        const tabs = await fileTables(f), L = await import('./losses.js'), x = L.lossFile(tabs, store); if (x && x.err) { out.bad.push(i); throw { kind: x.err, x: x.x }; } if (x) { out.days.push({ days: L.asRead(x.days), loss: x.loss, store: x.store, of: x.of, other: [], file: i }); any = true; continue; }
        const z = tabs.flatMap(zeptoTables); if (!z.length) throw { kind: 'wnone' }; Z.push(...z.map(T => Object.assign(T, { file: i }))); continue;
      }
      const pic = await drawnPicture(f), pct = p => step(`${t('uphoto')}${many} ${Math.round(p * 100)}%`);
      // Zepto's Outbound screen: the numbers of the store for the last 7 days.
      const m = await metricsPhoto(pic, { words: photoWords, read: readCanvas }, { own, step: pct }); if (m && m.err) throw { kind: m.err }; if (m) { out.days.push({ ...m, file: i }); any = true; continue; }
      const z = await zeptoPhoto(pic, (c, s, o) => readCanvas(c, s, o), pct); if (!z) throw { kind: 'wnone' }; Z.push(Object.assign(z, { file: i }));
    } catch (e) { console.warn(e); if (e && e.kind === 'wnone') none++; else error = t({ old: 'uold', lock: 'ulock', big: 'ubig', empty: 'unone', image: 'uimg', net: 'jnet', mdates: 'mdates', mweeks: 'mweeks', mnames: 'mnames', lempty: 'lempty', lstore: 'lstore' }[e && e.kind] || 'uopen', { x: (e && e.x) || '' }); }
  }
  // Zepto's packer performance by date (Packer, Date, Hours Worked, Orders, Items, IPP) is a packer list of the whole store for its day.
  // IPP and Orders go into the report; Hours Worked and Items were read and checked against IPP (Items ÷ Hours).
  const perf = Z.filter(T => T.kind === 'perf'); if (perf.length) {
    for (let i = Z.length - 1; i >= 0; i--) if (Z[i].kind === 'perf') Z.splice(i, 1);
    const dd = d => C.toDate(d).toLocaleDateString(LOCALE[lang] || 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    for (const T of perf) {
      any = true; const by = {}; for (const p of T.rows) { const d = dateISO(p.d); if (d) (by[d] ??= []).push(p); }
      const days = Object.keys(by).sort();
      const notFor = () => { if (T.file !== undefined && !out.bad.includes(T.file)) out.bad.push(T.file); };
      if (!days.length) { out.warn.push(t('wnodate')); notFor(); continue; }
      // A year that was read wrong is still the same day of the month: the day on the screen decides it.
      const hit = date && (days.includes(date) ? date : days.find(d => d.slice(5) === date.slice(5)));
      if (!hit) { if (days.length === 1) out.day = days[0]; out.warn.push(t(days.length === 1 ? 'wdayx' : 'wdaysx', { d: days.length === 1 ? dd(days[0]) : days.map(dd).join(', ') })); notFor(); continue; }
      const rows = by[hit].map(p => ({ ...p, v: { ipp: p.v.ipp, orders: p.v.orders }, odd: p.odd.filter(k => k !== 'hours' && k !== 'items') })).filter(p => p.v.ipp !== undefined || p.v.orders !== undefined);
      if (!rows.length) { out.warn.push(t('wdayx', { d: dd(hit) })); notFor(); continue; }
      if (!rows.some(p => p.v.ipp !== undefined)) out.warn.push(t('wnoipp'));
      Z.push({ kind: 'packer', whole: true, rows, total: null, ok: T.ok, sorted: T.sorted, file: T.file });
    }
  }
  // The packer report of a single shift has Shift % and no orders. The store report does not use it, so nothing of it goes in and the person is told.
  const oneShift = T => T.kind === 'packer' && !T.whole && !T.rows.some(p => p.v.orders !== undefined), shift1 = Z.some(oneShift); for (let i = Z.length - 1; i >= 0; i--) if (oneShift(Z[i])) { const f = Z.splice(i, 1)[0].file; if (!Z.some(T => T.file === f)) out.bad.push(f); } if (shift1 && !Z.length && !any) return { bad: out.bad, error: t('wone') };
  if (shift1) out.warn.push(t('wone'));
  if (Z.length) {
    // Two putaway lists (or two packer lists) that say different things are from two days or two shifts. Nothing is mixed up: the person is told.
    for (const [i, a] of Z.entries()) for (const b of Z.slice(i + 1)) if (twoReports(a, b)) return { error: t('w2') };
    const who = keep('sheet-who'); let R = Z.map(T => [T, zeptoPeople(T, list, who)]); const ask1 = [...new Set(R.flatMap(x => x[1].unknown))];
    if (ask1.length && ask1.length <= 40) {
      const G = Object.assign({}, ...R.map(x => x[1].guess)), o = [['', t('uskip')], ['-', t('unever')], ...[...list].sort((a, b) => a.name.localeCompare(b.name)).map(s => [s.id, s.name])], a = await ask(t('uwho'), t('uwhoz'), ask1.map(n => ({ k: n, l: n, o, v: G[n] || '' })), t('uuse'), t('uskipall'));
      if (a && Object.values(a).some(Boolean)) { for (const n in a) if (a[n]) who[nameKey(n)] = a[n]; keep('sheet-who', who); R = Z.map(T => [T, zeptoPeople(T, list, who)]); }
    }
    for (const [T, x] of R) {
      any = true; for (const { name, util, defPct, ...v } of x.rest) { const o = out.rest.find(q => nameKey(q.name) === nameKey(name)); o ? Object.assign(o, v) : out.rest.push({ name, ...v }); }
      for (const id in x.people) { const { util, defPct, ...v } = x.people[id]; out.people[id] = { ...(out.people[id] || {}), a: 'P', ...v }; } x.odd.filter(k => !/\.(util|defPct)$/.test(k)).forEach(k => odd.add(k));
      const k = (out.kinds[T.kind] ??= { n: 0, sum: 0, total: null, skip: 0 }); k.n += T.rows.length; k.skip += x.skip.length; if (T.kind === 'putaway') { k.sum += T.sum || 0; if (T.total != null) k.total = T.total; }
    }
    const p = out.kinds.packer, q = out.kinds.putaway, nf = v => Number(v).toLocaleString('en-IN'); if (q && q.total != null && q.sum !== q.total) out.warn.push(t('zsum', { a: nf(q.sum), b: nf(q.total) })); else if (q && q.total == null) out.warn.push(t('znosum')); if (Z.some(T => T.kind === 'packer' && T.short)) out.warn.push(t('wshort'));
    out.said = [p && t('zpack', { n: p.n }), q && t(q.total != null && q.sum === q.total ? 'zputok' : 'zput', { n: q.n, x: nf(q.sum) }), !p && !got.packer && t('zneedpack'), !q && !got.putaway && t('zneedput')].filter(Boolean).join(' ');
  }
  if (!any) return { bad: out.bad, error: error || t('wnone') };
  // Which days the photos of the Outbound screen have.
  const M = [...new Set(out.days.filter(m => !m.loss).flatMap(m => Object.keys(m.days)))].sort(), dw = d => C.toDate(d).toLocaleDateString(LOCALE[lang] || 'en-IN', { day: 'numeric', month: 'short' }), mets = [M.length ? t(M.length === 1 ? 'mread1' : 'mread', { n: M.length, a: dw(M[0]), b: dw(M[M.length - 1]) }) : '', ...out.days.flatMap(m => (m.loss || []).map(q => t(q.n === 1 ? 'lread1' : 'lread', { x: t(`d_${q.kind}`), n: q.n, a: dw(q.from), b: dw(q.to) })))].filter(Boolean).join(' '), other = [...new Set(out.days.flatMap(m => m.other))]; if (other.length) out.warn.push(t('mother', { x: other.slice(0, 5).join(', ') }));
  out.said = `${mets}${mets && Z.length ? ' ' : ''}${Z.length ? out.said : ''}${odd.size ? ` ${t(odd.size === 1 ? 'uodd1' : 'uodd', { n: odd.size })}` : ''}${error ? ` ${error}` : ''}${none ? ` ${t('mrest', { n: none })}` : ''}`; out.odd = [...odd]; return out;
}
