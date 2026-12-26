// Brings the numbers of a day in from Zepto's files, photos and screenshots. Used by owners, managers and shift incharges.
import * as C from './core.js';
import { fileTables, photoWords, isPhoto, drawnPicture, readCanvas } from './sheet.js';
import { zeptoTables, zeptoPhoto, zeptoPeople, twoReports, nameKey } from './readzepto.js';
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
/* files: from a file box. list: the people of this store. got: which of the two lists are in already.
   What it knows: the two lists of the whole store (Packer, IPP, Orders and the putaway list with the quantity), photos of the Outbound screen, and Zepto's shrinkage and DQ loss files. All of them can be added together, or one after the other.
   Gives {people, rest, said, odd, kinds, warn, days} or {error}. people: {id: numbers}, rest: the people of the lists who are not in the staff list, kinds: which lists were read, warn: what a person has to know before saving,
   days: the numbers of each day from the Outbound screen and the loss files. store: {mine: names of this store, others: [[name, names], ...]}, to notice a file of another store.
   A packer report of one shift can come with them: {side} has the Defect % and IPP of each person in it. Zepto's list of the whole store has no Defect %.
   Nothing is sent anywhere: files and photos are read on this phone. */
// The boxes that an upload filled, as 'id.key'.
export const readKeys = x => [...Object.entries(x.people), ...(x.side || []).filter(m => m.id).map(({ id, ipp, ...m }) => [id, m])].flatMap(([id, m]) => Object.keys(m).filter(k => k !== 'a').map(k => `${id}.${k}`));
// Reading several photos takes a while. The phone must not switch its screen off meanwhile.
export async function intake(files, o) { let on = null; try { if ([...files].some(isPhoto) && navigator.wakeLock) on = await navigator.wakeLock.request('screen').catch(() => null); return await readAll(files, o); } finally { if (on) on.release().catch(() => {}); } }
async function readAll(files, { list, lang = 0, step = () => {}, got = {}, own = [], store = {} }) {
  const t = (k, v) => tr(lang, k, v), out = { people: {}, kinds: {}, warn: [], rest: [], side: [], days: [], bad: [] }, Z = [], most = 10; let odd = new Set(), any = false, error = '', none = 0;
  for (const [i, f] of [...files].slice(0, most).entries()) {
    const many = files.length > 1 ? ` (${i + 1}/${Math.min(most, files.length)})` : '';
    try {
      const photo = isPhoto(f); step(t(photo ? 'uphoto' : 'ufile') + many); readerNews(x => step(getting(t, x) + many));
      if (!photo) {
        const tabs = await fileTables(f), L = await import('./losses.js'), x = L.lossFile(tabs, store); if (x && x.err) { out.bad.push(i); throw { kind: x.err, x: x.x }; } if (x) { out.days.push({ days: L.asRead(x.days), loss: x.loss, store: x.store, of: x.of, other: [], file: i }); any = true; continue; }
        const z = tabs.flatMap(zeptoTables); if (!z.length) throw { kind: 'wnone' }; Z.push(...z); continue;
      }
      // Zepto's Outbound screen: the numbers of the store for the last 7 days. If it is not that one, it can be one of the lists.
      const pic = await drawnPicture(f), pct = p => step(`${t('uphoto')}${many} ${Math.round(p * 100)}%`), m = await metricsPhoto(pic, { words: photoWords, read: readCanvas }, { own, step: pct }); if (m && m.err) throw { kind: m.err }; if (m) { out.days.push({ ...m, file: i }); any = true; continue; }
      const z = await zeptoPhoto(pic, (c, s, o) => readCanvas(c, s, o), pct); if (!z) throw { kind: 'wnone' }; Z.push(z);
    } catch (e) { console.warn(e); if (e && e.kind === 'wnone') none++; else error = t({ old: 'uold', lock: 'ulock', big: 'ubig', empty: 'unone', image: 'uimg', net: 'jnet', mdates: 'mdates', mweeks: 'mweeks', mnames: 'mnames', lempty: 'lempty', lstore: 'lstore' }[e && e.kind] || 'uopen', { x: (e && e.x) || '' }); }
  }
  if (Z.length) {
    const shifts = T => T.kind === 'packer' && !T.whole && !T.rows.some(p => p.v.orders !== undefined), both1 = new Map();
    // Two putaway lists (or two packer lists) that say different things are from two shifts. Nothing is mixed up: the person is told.
    for (const [i, a] of Z.entries()) for (const b of Z.slice(i + 1)) if (!shifts(a) && !shifts(b) && twoReports(a, b)) return { error: t('w2') };
    const who = keep('sheet-who'); let R = Z.map(T => [T, zeptoPeople(T, list, who)]); const ask1 = [...new Set(R.flatMap(x => x[1].unknown))];
    if (ask1.length && ask1.length <= 40) {
      const G = Object.assign({}, ...R.map(x => x[1].guess)), o = [['', t('uskip')], ['-', t('unever')], ...[...list].sort((a, b) => a.name.localeCompare(b.name)).map(s => [s.id, s.name])], a = await ask(t('uwho'), t('uwhoz'), ask1.map(n => ({ k: n, l: n, o, v: G[n] || '' })), t('uuse'), t('uskipall'));
      if (a && Object.values(a).some(Boolean)) { for (const n in a) if (a[n]) who[nameKey(n)] = a[n]; keep('sheet-who', who); R = Z.map(T => [T, zeptoPeople(T, list, who)]); }
    }
    for (const [T, x] of R) {
      // Someone who is in the packer reports of two shifts gets the average of both.
      if (shifts(T)) { any = true; const put = (key, who1, v) => { const o = both1.get(key) || [who1, []]; o[1].push(v); both1.set(key, o); }; for (const id in x.people) put(id, { id }, x.people[id]); for (const { name, ...v } of x.rest) put(`-${nameKey(name)}`, { name }, v); x.odd.filter(k => /\.defPct$/.test(k)).forEach(k => odd.add(k)); (out.kinds.packs ??= { n: 0 }).n += T.rows.length; continue; }
      any = true; for (const { name, ...v } of x.rest) { const o = out.rest.find(q => nameKey(q.name) === nameKey(name)); o ? Object.assign(o, v) : out.rest.push({ name, ...v }); }
      for (const id in x.people) out.people[id] = { ...(out.people[id] || {}), a: 'P', ...x.people[id] }; x.odd.forEach(k => odd.add(k));
      const k = (out.kinds[T.kind] ??= { n: 0, sum: 0, total: null, skip: 0 }); k.n += T.rows.length; k.skip += x.skip.length; if (T.kind === 'putaway') { k.sum += T.sum || 0; if (T.total != null) k.total = T.total; }
    }
    for (const [who1, L] of both1.values()) out.side.push({ ...who1, ...Object.fromEntries(['ipp', 'defPct'].map(k => [k, L.map(v => v[k]).filter(v => v !== undefined)]).filter(x => x[1].length).map(([k, V]) => [k, Math.round((V.reduce((a, b) => a + b, 0) / V.length) * (k === 'ipp' ? 1 : 100)) / (k === 'ipp' ? 1 : 100)])) });
    const p = out.kinds.packer, q = out.kinds.putaway, nf = v => Number(v).toLocaleString('en-IN'); if (q && q.total != null && q.sum !== q.total) out.warn.push(t('zsum', { a: nf(q.sum), b: nf(q.total) })); else if (q && q.total == null) out.warn.push(t('znosum')); if (Z.some(T => T.kind === 'packer' && T.short)) out.warn.push(t('wshort'));
    out.said = [p && t('zpack', { n: p.n }), out.kinds.packs && t('zpacks', { n: out.kinds.packs.n }), q && t(q.total != null && q.sum === q.total ? 'zputok' : 'zput', { n: q.n, x: nf(q.sum) }), !p && !got.packer && t('zneedpack'), !q && !got.putaway && got.wantPut !== false && t('zneedput')].filter(Boolean).join(' ');
  }
  if (!any) return { bad: out.bad, error: error || t(none ? 'wnone' : files.length === 1 && isPhoto(files[0]) ? 'uphotono' : 'unone') };
  // Which days the photos of the Outbound screen have.
  const M = [...new Set(out.days.filter(m => !m.loss).flatMap(m => Object.keys(m.days)))].sort(), dw = d => C.toDate(d).toLocaleDateString(LOCALE[lang] || 'en-IN', { day: 'numeric', month: 'short' }), mets = [M.length ? t(M.length === 1 ? 'mread1' : 'mread', { n: M.length, a: dw(M[0]), b: dw(M[M.length - 1]) }) : '', ...out.days.flatMap(m => (m.loss || []).map(q => t(q.n === 1 ? 'lread1' : 'lread', { x: t(`d_${q.kind}`), n: q.n, a: dw(q.from), b: dw(q.to) })))].filter(Boolean).join(' '), other = [...new Set(out.days.flatMap(m => m.other))]; if (other.length) out.warn.push(t('mother', { x: other.slice(0, 5).join(', ') }));
  out.said = `${mets}${mets && Z.length ? ' ' : ''}${Z.length ? out.said : ''}${odd.size ? ` ${t(odd.size === 1 ? 'uodd1' : 'uodd', { n: odd.size })}` : ''}${error ? ` ${error}` : ''}${none ? ` ${t('mrest', { n: none })}` : ''}`; out.odd = [...odd]; return out;
}
