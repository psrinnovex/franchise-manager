// Brings numbers in from an Excel or CSV file, a photo or a screenshot. Used by owners, managers and shift incharges.
import * as C from './core.js';
import { fileTables, photoWords, isPhoto, LOOKS } from './sheet.js';
import { tr } from './lang.js';
import { esc, $ } from './ui.js';
import { dress } from './kit.js';

export const keep = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || '{}'); const e = Object.entries(v).slice(-300); localStorage.setItem(k, JSON.stringify(Object.fromEntries(e))); } catch {} return {}; };
const sig = h => h.map(x => String(x).trim().toLowerCase()).join('|').slice(0, 300), norm = s => String(s).toLowerCase().replace(/[^a-z0-9\u0900-\u097f\u0c00-\u0c7f ]/g, ' ').replace(/\s+/g, ' ').trim();
// A question in the app's own dialog. Gives back the chosen values, or null when it is closed.
export function ask(title, intro, rows, ok, no) {
  return new Promise(done => {
    const d = $('#dlg'); let out = null;
    d.innerHTML = `<div class="in2"><h2 id="dlgt">${esc(title)}</h2><p class="mut">${esc(intro)}</p><div class="g2">${rows.map(r => `<label class="f w">${esc(r.l)}<select class="in" data-k="${esc(r.k)}">${r.o.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(r.v ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`).join('')}</div><div class="foot"><button class="btn main" data-y>${esc(ok)}</button><button class="btn line" data-n>${esc(no)}</button></div></div>`;
    dress(d); d.querySelector('[data-y]').onclick = () => { out = Object.fromEntries([...d.querySelectorAll('select')].map(s => [s.dataset.k, s.value])); d.close(); }; d.querySelector('[data-n]').onclick = () => d.close();
    d.addEventListener('close', () => done(out), { once: true }); if (!d.open) d.showModal(); d.scrollTop = 0;
  });
}
/* files: from a file box. list: the people of this store. both: a night shift, where packers also do putaway.
   Gives {people, fields, said} or {error}. Nothing is sent anywhere: files and photos are read on this phone. */
export async function intake(files, { list, both, lang = 0, step = () => {} }) {
  const t = (k, v) => tr(lang, k, v), out = { people: {}, fields: {} }; let left = new Set(), odd = new Set(), any = false, error = '';
  for (const [i, f] of [...files].slice(0, 6).entries()) {
    const many = files.length > 1 ? ` (${i + 1}/${Math.min(6, files.length)})` : '';
    try {
      const photo = isPhoto(f); step(t(photo ? 'uphoto' : 'ufile') + many); const who = keep('sheet-who'), opt = { who, both };
      const read = (rows, o) => { const x = C.readTable(list, rows, { ...opt, ...o }); return { x, rows, n: Object.keys(x.people).length * 3 + Object.keys(x.fields).length }; };
      let tabs = []; if (!photo) tabs = await fileTables(f); else for (const [j, o] of LOOKS.entries()) { const w = await photoWords(f, p => step(`${t('uphoto')}${many} ${Math.round(((j + p) / 3) * 100)}%`), o); tabs.push(C.photoRows(w.lines, w.text)); } if (photo) C.sameHead(tabs); if (!tabs.length) throw { kind: 'empty' };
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
    } catch (e) { console.warn(e); error = t({ old: 'uold', lock: 'ulock', big: 'ubig', empty: 'unone', image: 'uimg', net: 'jnet' }[e && e.kind] || 'uopen'); }
  }
  if (!any) return { error: error || t(files.length === 1 && isPhoto(files[0]) ? 'uphotono' : 'unone') };
  out.said = `${t('uread', { n: Object.keys(out.people).length, t: Object.keys(out.fields).length })}${left.size ? ` ${t('uleft', { x: [...left].slice(0, 5).join(', ') })}` : ''}${odd.size ? ` ${t(odd.size === 1 ? 'uodd1' : 'uodd', { n: odd.size })}` : ''}${error ? ` ${error}` : ''}`; out.odd = [...odd]; return out;
}
