// Proof for each report: photos and files from the shift incharge or manager, for the owners to check.
// Photos are made smaller on the phone first, which also removes the place and time hidden inside them.
import { esc, ic, $ } from './ui.js';
export const PAPER = { pan: 'PAN', bank: 'Bank paper', photos: 'Passport photos', address: 'Address proof', education: 'Education certificate', relieving: 'Relieving letter or payslip', uan: 'UAN or ESI', police: 'Police verification', resign: 'Resignation letter' };
const TYPE = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf', csv: 'text/csv', tsv: 'text/plain', txt: 'text/plain', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xlsm: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
export const ACCEPT = 'image/*,.pdf,.xlsx,.xlsm,.xls,.csv,.tsv,.txt', isPic = f => /^image\//.test(f.t || '') || /\.(jpe?g|png|webp)$/i.test(f.p || '');
async function small(file) {
  const url = URL.createObjectURL(file), img = new Image(); img.src = url; try { await img.decode(); } catch { throw { kind: 'image' }; }
  const k = Math.min(1, 1700 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
  return new Promise(r => c.toBlob(r, 'image/jpeg', 0.78));
}
/* where can also be {area: 'paper', person, kind} for a copy of someone's paper, {area: 'help', ticket, text} for a photo in a chat, {area: 'roster', store, week, slot} for the photo of a roster, or {area: 'self', date, person} for a person's own Zepto screen.
   call: talks to the service. send(path, token, blob): puts the file in its place. where: {store, date, slot}. Gives the new list, or {error}. */
export function proofBox(call, send) {
  const seen = new Map(), key = w => (w.area === 'roster' ? `roster|${w.store || ''}|${w.week}` : w.area === 'self' ? `self|${w.date}|${w.person || ''}` : w.area ? `${w.area}|${w.person || w.ticket}` : `${w.store || ''}|${w.date}|${w.slot}`);
  return {
    async add(files, where, step = () => {}) {
      let list = null, error = ''; const L = [...files].slice(0, 6);
      for (const [i, f] of L.entries()) {
        step(i + 1, L.length); try {
          const ext = (f.name.split('.').pop() || '').toLowerCase(), pic = /^image\//.test(f.type) || ['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(ext), data = pic ? await small(f) : f, type = pic ? 'image/jpeg' : TYPE[ext]; if (!type) throw { kind: 'file' }; if (data.size > 10485760) throw { kind: 'big' };
          const a = await call({ do: 'put-url', ...where, type, size: data.size }); if (!a.ok) throw { kind: a.error }; const { error: e } = await send(a.path, a.token, new Blob([data], { type }), type); if (e) throw { kind: 'net' };
          const b = await call({ do: 'put-done', ...where, path: a.path, name: f.name }); if (!b.ok) throw { kind: b.error }; list = b.list;
        } catch (e) { console.warn('proof', e); error = (e && e.kind) || 'net'; }
      }
      seen.delete(key(where)); return { list, error };
    },
    // Links to the files last 15 minutes, so they are asked for again after 10.
    async look(where) { const k = key(where), old = seen.get(k); if (old && Date.now() - old.at < 6e5) return old.files; const r = await call({ do: 'look', ...where }); if (!r.ok) return null; seen.set(k, { at: Date.now(), files: r.files }); return r.files; },
    async del(where, path) { const r = await call({ do: 'put-del', ...where, path }); seen.delete(key(where)); return r.ok ? r.list : null; },
    forget: where => seen.delete(key(where)), has: (where, path) => { const x = seen.get(key(where)); return !!x && x.files.some(f => f.p === path); },
  };
}
// Each photo is fetched once while the app is open and kept in memory, never on the phone. Before, every drawing of a screen fetched its photos again, and that used up the free limit of Supabase.
const pics = new Map(), pic = f => {
  if (!pics.has(f.p)) pics.set(f.p, fetch(f.url).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then(b => URL.createObjectURL(b)).catch(e => { console.warn('photo', e); pics.delete(f.p); return f.url; }));
  if (pics.size > 80) { const [k, old] = pics.entries().next().value; pics.delete(k); old.then(u => setTimeout(() => URL.revokeObjectURL(u), 60000)); } return pics.get(f.p);
};
// A row of small pictures. They fill in once the links arrive.
export const strip = (list, where, act) => `<div class="pfs" data-pf="${esc(JSON.stringify(where))}" data-n="${list.length}">${list.map((f, i) => `<button ${act}="proofview" data-i="${i}" class="pf" aria-label="${esc(f.k ? PAPER[f.k] || 'Paper' : f.n || 'Proof')}">${isPic(f) ? ic('photo') : `${ic('report')}<small>${esc((f.p.split('.').pop() || '').toUpperCase())}</small>`}</button>`).join('')}</div>`;
export async function fill(root, box) { for (const el of root.querySelectorAll('.pfs[data-pf]:not([data-on])')) { if (!Number(el.dataset.n) || !box || el.closest('details:not([open])')) continue; el.dataset.on = 1; const w = JSON.parse(el.dataset.pf), L = await box.look(w); if (!L) { delete el.dataset.on; continue; } el.querySelectorAll('.pf').forEach((b, i) => { if (L[i] && isPic(L[i]) && L[i].url) { const img = new Image(); img.alt = ''; img.onload = () => b.replaceChildren(img); pic(L[i]).then(u => { img.src = u; }); } }); } }
// Opens one proof large, with the next and previous. `can(file)` says who may remove it.
export async function view(box, where, i, { t, can, onDel }) {
  const L = await box.look(where), d = $('#dlg'); if (!L || !L.length) return false; let at = Math.max(0, Math.min(i, L.length - 1));
  const draw = () => { const f = L[at], when = f.at ? new Date(f.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''; d.innerHTML = `<div class="in2 pfv"><h2 id="dlgt">${esc(where.area === 'paper' ? PAPER[f.k] || 'Paper' : where.area === 'self' ? t('ownmine') : where.slot === 'checks' ? t('checks') : where.slot === '*' && !where.area ? t('dstore') : f.slot || where.slot || t('ros'))}, ${at + 1}/${L.length}</h2><p class="mut sm">${esc([f.by, when, f.n].filter(Boolean).join(', '))}</p>${isPic(f) ? `<div class="pfbig"><img alt=""></div>` : `<div class="pfbig file">${ic('report')}<b>${esc(f.n || '')}</b></div>`}<div class="foot">${L.length > 1 ? `<button class="btn" data-g="-1" aria-label="${t('pprev')}">‹</button><button class="btn" data-g="1" aria-label="${t('pnext')}">›</button>` : ''}<a class="btn main" href="${esc(f.url || '#')}" target="_blank" rel="noopener">${t('pfopen')}</a>${can && can(f) ? `<button class="btn bad" data-x>${t('pfdel')}</button>` : ''}<button class="btn line" data-c>${t('pfclose')}</button></div></div>`;
    if (isPic(f) && f.url) { const img = d.querySelector('.pfbig img'); pic(f).then(u => { img.src = u; }); }
    d.querySelectorAll('[data-g]').forEach(b => (b.onclick = () => { at = (at + Number(b.dataset.g) + L.length) % L.length; draw(); })); d.querySelector('[data-c]').onclick = () => d.close(); const x = d.querySelector('[data-x]'); if (x) x.onclick = async () => { x.disabled = true; const r = await box.del(where, f.p); d.close(); onDel && onDel(r); }; };
  draw(); if (!d.open) d.showModal(); d.scrollTop = 0; return true;
}
