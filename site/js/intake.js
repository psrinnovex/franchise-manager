// Brings numbers in from an Excel or CSV file, a photo or a screenshot. Used by owners, managers and shift incharges.
import * as C from './core.js';
import { fileTables, photoWords, isPhoto, drawnPicture, readCanvas, LOOKS } from './sheet.js';
import { zeptoTables, zeptoPhoto, zeptoPeople, twoReports, nameKey } from './readzepto.js';
import { metricsPhoto } from './readmetrics.js';
import { readerNews, together, mb } from './reader.js';
import { tr, LOCALE } from './lang.js';
import { esc, $ } from './ui.js';
import { dress } from './kit.js';

export const keep = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || '{}'); const e = Object.entries(v).slice(-300); localStorage.setItem(k, JSON.stringify(Object.fromEntries(e))); } catch {} return {}; };
const sig = h => h.map(x => String(x).trim().toLowerCase()).join('|').slice(0, 300), norm = s => String(s).toLowerCase().replace(/[^a-z0-9\u0900-\u097f\u0c00-\u0c7f ]/g, ' ').replace(/\s+/g, ' ').trim();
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
/* files: from a file box. list: the people of this store. both: a night shift, where packers also do putaway. got: which of Zepto's two reports are in the shift already.
   Zepto's packer report (Shift %, IPP, defects) and putaway report (quantity) are known by their headings: both can be added together, or one after the other.
   Gives {people, fields, said, odd, kinds, warn} or {error}. kinds: what was read of each report. warn: what a person has to know before saving.
   whole: the two lists of the whole store are expected (Packer, IPP, Orders and the putaway list of the day), photos of the Outbound screen, or Zepto's shrinkage and DQ loss files. {days} has the numbers of each day from the last two. store: {mine: names of this store, others: [[name, names], ...]}, to notice a file of another store. Then {rest} has the people of the lists who are not in the staff list.
   The packer reports of the shifts can be added with them, all at once: {side} has the Shift %, Defect % and IPP of each person in those.
   Nothing is sent anywhere: files and photos are read on this phone. */
// The boxes that an upload filled, as 'id.key'.
export const readKeys = x => [...Object.entries(x.people), ...(x.side || []).filter(m => m.id).map(({ id, ipp, ...m }) => [id, m])].flatMap(([id, m]) => Object.keys(m).filter(k => k !== 'a').map(k => `${id}.${k}`));
// Reading several photos takes a while. The phone must not switch its screen off meanwhile.
export async function intake(files, o) { let on = null; try { if ([...files].some(isPhoto) && navigator.wakeLock) on = await navigator.wakeLock.request('screen').catch(() => null); return await readAll(files, o); } finally { if (on) on.release().catch(() => {}); } }
async function readAll(files, { list, both, lang = 0, step = () => {}, got = {}, whole = false, own = [], store = {} }) {
  const t = (k, v) => tr(lang, k, v), out = { people: {}, fields: {}, kinds: {}, warn: [], rest: [], side: [], days: [], bad: [] }, Z = [], most = whole ? 10 : 6; let left = new Set(), odd = new Set(), any = false, error = '', none = 0;
  for (const [i, f] of [...files].slice(0, most).entries()) {
    const many = files.length > 1 ? ` (${i + 1}/${Math.min(most, files.length)})` : '';
    try {
      const photo = isPhoto(f); step(t(photo ? 'uphoto' : 'ufile') + many); readerNews(x => step(getting(t, x) + many)); const who = keep('sheet-who'), opt = { who, both };
      const read = (rows, o) => { const x = C.readTable(list, rows, { ...opt, ...o }); return { x, rows, n: Object.keys(x.people).length * 3 + Object.keys(x.fields).length }; };
      let tabs = [], pic = null; if (!photo) { tabs = await fileTables(f); if (whole) { const L = (await import('./losses.js')), x = L.lossFile(tabs, store); if (x && x.err) { out.bad.push(i); throw { kind: x.err, x: x.x }; } if (x) { out.days.push({ days: L.asRead(x.days), loss: x.loss, store: x.store, of: x.of, other: [], file: i }); any = true; continue; } }
        const z = tabs.flatMap(zeptoTables); if (z.length) { Z.push(...z); continue; } if (whole) throw { kind: 'wnone' }; } else {
        pic = await drawnPicture(f); const pct = p => step(`${t('uphoto')}${many} ${Math.round(p * 100)}%`);
        // Zepto's Outbound screen: the numbers of the store for the last 7 days.
        if (whole) { const m = await metricsPhoto(pic, { words: photoWords, read: readCanvas }, { own, step: pct }); if (m && m.err) throw { kind: m.err }; if (m) { out.days.push({ ...m, file: i }); any = true; continue; } }
        const z = await zeptoPhoto(pic, (c, s, o) => readCanvas(c, s, o), pct); if (z) { Z.push(z); continue; } if (whole) throw { kind: 'wnone' };
      }
      const seen = []; if (photo) { const P = LOOKS.map(() => 0), W = await together(LOOKS, (o, j) => photoWords(pic, p => { P[j] = Math.max(P[j], p); step(`${t('uphoto')}${many} ${Math.round(((P[0] + P[1] + P[2]) / 3) * 100)}%`); }, o)); for (const w of W) { tabs.push(C.photoRows(w.lines, w.text)); seen.push(w.text); } C.sameHead(tabs); } if (!tabs.length) throw { kind: 'empty' };
      if (photo && ['handshake', 'percentile', 'defects', 'outbound', 'melted'].filter(w => seen.join(' ').toLowerCase().includes(w)).length > 1) throw { kind: 'mwhole' };
      // Zepto's report, but its table could not be made out: a word like IPP or transactionQty, or many numbers with %. Such a photo is not half used.
      if (photo && (/\b[il1]pp\b|transaction ?q|grand ?total/i.test(seen.join(' ')) || tabs.some(r => { const N = r.flat().filter(c => /^\d[\d.,]*\s*%?$/.test(String(c).trim())); return N.length > 5 && N.filter(c => /%/.test(c)).length > N.length * 0.3; }))) throw { kind: 'ztab' };
      let best = tabs.map(rows => { const a = read(rows), saved = a.x.head.length && keep('sheet-cols')[sig(a.x.head)]; return saved ? read(rows, { cols: saved }) : a; }).sort((a, b) => b.n - a.n || b.rows.length - a.rows.length)[0];
      // The headings were not clear: ask once, and remember the answer for the next file with the same headings.
      const got = x => Object.values(x.people).some(m => Object.keys(m).length > 1);
      if (!photo && !got(best.x) && !Object.keys(best.x.fields).length && best.rows.length > 1 && best.rows.some(r => r.length > 1)) {
        const wide = best.rows.slice(0, 20).reduce((a, r) => (r.filter(c => String(c).trim()).length > a.filter(c => String(c).trim()).length ? r : a), []), head = best.x.head.length ? best.x.head : wide.map(String), o = [['', '–'], ...head.map((h, j) => [j, h || `${j + 1}`])];
        const a = await ask(t('ucols'), t('ucolsx'), C.COLS.map(([k]) => ({ k, l: t('c_' + k), o, v: (best.x.cols || {})[k] })), t('uuse'), t('cancel'));
        if (a && a.name !== '') { const cols = Object.fromEntries(Object.entries(a).filter(x => x[1] !== '').map(([k, v]) => [k, Number(v)])); const all = keep('sheet-cols'); all[sig(head)] = cols; keep('sheet-cols', all); best = read(best.rows, { cols }); }
      }
      // Names the app does not know: ask who they are, and remember that too.
      if (best.x.unknown.length && best.x.unknown.length <= 40 && !(photo && best.x.unknown.length > 12)) {
        const o = [['', t('uskip')], ...[...list].sort((a, b) => a.name.localeCompare(b.name)).map(s => [s.id, s.name]), ['-', t('unever')]], a = await ask(t('uwho'), t('uwhox'), best.x.unknown.map(n => ({ k: n, l: n, o })), t('uuse'), t('uskipall'));
        if (a && Object.values(a).some(Boolean)) { for (const n in a) if (a[n]) who[norm(n)] = a[n]; keep('sheet-who', who); best = read(best.rows, { cols: best.x.cols }); }
      }
      // A photo is read two or three times. A number that did not come out the same each time is marked.
      if (photo && best.n) { const v = C.vote([best.x, ...tabs.filter(rows => rows !== best.rows).map(rows => read(rows).x)]); Object.assign(best.x, { people: v.people, fields: v.fields }); v.odd.forEach(k => odd.add(k)); }
      if (best.n) any = true; for (const id in best.x.people) { const { a, ...m } = best.x.people[id], old = out.people[id]; out.people[id] = { ...(old || {}), ...m, a: old && a === 'P' ? old.a : a }; } Object.assign(out.fields, best.x.fields); best.x.unknown.forEach(n => left.add(n));
    } catch (e) { console.warn(e); if (e && e.kind === 'wnone') none++; else error = t({ old: 'uold', lock: 'ulock', big: 'ubig', empty: 'unone', image: 'uimg', net: 'jnet', ztab: 'ztab', mdates: 'mdates', mweeks: 'mweeks', mnames: 'mnames', mwhole: 'mwhole', lempty: 'lempty', lstore: 'lstore' }[e && e.kind] || 'uopen', { x: (e && e.x) || '' }); }
  }
  if (Z.length) {
    // A list of the whole store in one shift's report would give people wrong numbers. It is not used, and the person is told where it belongs.
    if (!whole && Z.some(T => T.kind === 'packer' && T.whole)) return { error: t('wwhole'), wrong: true };
    const shifts = T => whole && T.kind === 'packer' && !T.whole && !T.rows.some(p => p.v.orders !== undefined), both1 = new Map();
    // Two putaway lists (or two packer lists) that say different things are from two shifts. Nothing is mixed up: the person is told.
    for (const [i, a] of Z.entries()) for (const b of Z.slice(i + 1)) if (!shifts(a) && !shifts(b) && twoReports(a, b)) return { error: t(whole ? 'w2' : a.kind === 'putaway' ? 'z2put' : 'z2pack') };
    const who = keep('sheet-who'); let R = Z.map(T => [T, zeptoPeople(T, list, who)]); const ask1 = [...new Set(R.flatMap(x => x[1].unknown))];
    if (ask1.length && ask1.length <= 40) {
      const G = Object.assign({}, ...R.map(x => x[1].guess)), o = [['', t('uskip')], ['-', t('unever')], ...[...list].sort((a, b) => a.name.localeCompare(b.name)).map(s => [s.id, s.name])], a = await ask(t('uwho'), t('uwhoz'), ask1.map(n => ({ k: n, l: n, o, v: G[n] || '' })), t('uuse'), t('uskipall'));
      if (a && Object.values(a).some(Boolean)) { for (const n in a) if (a[n]) who[nameKey(n)] = a[n]; keep('sheet-who', who); R = Z.map(T => [T, zeptoPeople(T, list, who)]); }
    }
    for (const [T, x] of R) {
      // Someone who is in the packer reports of two shifts gets the average of both.
      if (shifts(T)) { any = true; const put = (key, who1, v) => { const o = both1.get(key) || [who1, []]; o[1].push(v); both1.set(key, o); }; for (const id in x.people) put(id, { id }, x.people[id]); for (const { name, ...v } of x.rest) put(`-${nameKey(name)}`, { name }, v); x.odd.filter(k => !/\.ipp$/.test(k)).forEach(k => odd.add(k)); x.unknown.forEach(n => left.add(n)); (out.kinds.packs ??= { n: 0 }).n += T.rows.length; continue; }
      any = true; if (whole) for (const { name, ...v } of x.rest) { const o = out.rest.find(q => nameKey(q.name) === nameKey(name)); o ? Object.assign(o, v) : out.rest.push({ name, ...v }); }
      for (const id in x.people) out.people[id] = { ...(out.people[id] || {}), a: 'P', ...x.people[id] }; x.odd.forEach(k => odd.add(k)); x.unknown.forEach(n => left.add(n));
      const k = (out.kinds[T.kind] ??= { n: 0, sum: 0, total: null, skip: 0 }); k.n += T.rows.length; k.skip += x.skip.length; if (T.kind === 'putaway') { k.sum += T.sum || 0; if (T.total != null) k.total = T.total; }
    }
    for (const [who1, L] of both1.values()) out.side.push({ ...who1, ...Object.fromEntries(['ipp', 'util', 'defPct'].map(k => [k, L.map(v => v[k]).filter(v => v !== undefined)]).filter(x => x[1].length).map(([k, V]) => [k, Math.round((V.reduce((a, b) => a + b, 0) / V.length) * (k === 'ipp' ? 1 : 100)) / (k === 'ipp' ? 1 : 100)])) });
    const p = out.kinds.packer, q = out.kinds.putaway, nf = v => Number(v).toLocaleString('en-IN'); if (q && q.total != null && q.sum !== q.total) out.warn.push(t('zsum', { a: nf(q.sum), b: nf(q.total) })); else if (q && q.total == null) out.warn.push(t('znosum')); if (whole && Z.some(T => T.kind === 'packer' && T.short)) out.warn.push(t('wshort'));
    out.said = [p && t('zpack', { n: p.n }), out.kinds.packs && t('zpacks', { n: out.kinds.packs.n }), q && t(q.total != null && q.sum === q.total ? 'zputok' : 'zput', { n: q.n, x: nf(q.sum) }), !p && !got.packer && t('zneedpack'), !q && !got.putaway && got.wantPut !== false && t('zneedput')].filter(Boolean).join(' ');
  }
  if (!any) return { bad: out.bad, error: error || t(none ? 'wnone' : files.length === 1 && isPhoto(files[0]) ? 'uphotono' : 'unone') };
  // Which days the photos of the Outbound screen have.
  const M = [...new Set(out.days.filter(m => !m.loss).flatMap(m => Object.keys(m.days)))].sort(), dw = d => C.toDate(d).toLocaleDateString(LOCALE[lang] || 'en-IN', { day: 'numeric', month: 'short' }), mets = [M.length ? t(M.length === 1 ? 'mread1' : 'mread', { n: M.length, a: dw(M[0]), b: dw(M[M.length - 1]) }) : '', ...out.days.flatMap(m => (m.loss || []).map(q => t(q.n === 1 ? 'lread1' : 'lread', { x: t(`d_${q.kind}`), n: q.n, a: dw(q.from), b: dw(q.to) })))].filter(Boolean).join(' '), other = [...new Set(out.days.flatMap(m => m.other))]; if (other.length) out.warn.push(t('mother', { x: other.slice(0, 5).join(', ') }));
  out.said = `${mets}${mets && Z.length ? ' ' : ''}${Z.length ? out.said : mets ? '' : t('uread', { n: Object.keys(out.people).length, t: Object.keys(out.fields).length })}${left.size && !whole ? ` ${t('uleft', { x: [...left].slice(0, 5).join(', ') })}` : ''}${odd.size ? ` ${t(odd.size === 1 ? 'uodd1' : 'uodd', { n: odd.size })}` : ''}${error ? ` ${error}` : ''}${none ? ` ${t('mrest', { n: none })}` : ''}`; out.odd = [...odd]; return out;
}
