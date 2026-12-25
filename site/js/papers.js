// Papers: a photo or PDF of a PAN, Aadhaar, passbook or other paper is read on this phone, and its details fill the boxes.
// An Aadhaar photo is only read. It is never sent or kept anywhere.
import * as C from './core.js';
import { box, put } from './data.js';
import { V, A, ui, esc, ic, stores, scope, open, close, form, render, save, toast, today, plural, opt, $, hint } from './ui.js';
import { photoText, pdfPages, isPhoto, freePhoto } from './sheet.js';
import { readDoc, found, mix, sameName, years } from './readid.js';
import { PAPER, strip, fill } from './proof.js';
import { dress } from './kit.js';

export const KIND = [['pan', 'PAN card'], ['aadhaar', 'Aadhaar'], ['bank', 'Passbook, cheque or bank details'], ['uan', 'UAN or ESI'], ['photos', 'Passport photo'], ['address', 'Address proof'], ['education', 'Education certificate'], ['relieving', 'Relieving letter or payslip'], ['police', 'Police verification'], ['resign', 'Resignation letter']];
const LAB = { pan: 'PAN', aadhaar: 'Aadhaar, last 4 digits', holder: 'Name on the bank account', acct: 'Account number', ifsc: 'IFSC', bank: 'Bank and branch', upi: 'UPI ID', uan: 'UAN', esi: 'ESI number', parent: 'Parent’s name', address: 'Home address' }, first = s => s.name.split(' ')[0];
const WHY = { lock: 'This PDF has a password. Open it, take a screenshot, and add the screenshot.', image: 'This photo could not be opened.', net: 'The reader did not load. Check your internet and try again.', big: 'This file is too big.', type: 'Use a photo or a PDF.' };

/* ---------- reading ---------- */
// Tries the photo as it is, then in another way, then turned on its side, until everything on that kind of paper is found.
const CARD = ['pan', 'aadhaar', 'bank'], NUM = ['pan', 'aadhaar', 'acct', 'ifsc', 'uan', 'esi'];
export async function readPhoto(src, step) {
  let best = null, all = '', n = 0, at = {}; const look = async o => { const i = n++, t = await photoText(src, p => step(i, p), o), r = readDoc(t); if (r.kind || Object.keys(r.got).length) at = o; all += '\n' + t; best = mix(best, r); return r; }, done = () => found(best) >= 1 || (best.kind && !CARD.includes(best.kind));
  await look({ mode: '6', wide: 1200 }); if (!done()) await look({ mode: '11', wide: 1900 }); if (!done() && best.kind) { await look({ mode: '11', wide: 900 }); if (!done()) await look({ mode: '6', wide: 2600 }); }
  if (!best.kind) for (const turn of [90, 270, 180]) { const r = await look({ mode: '11', turn, wide: 1200 }); if (r.kind || Object.keys(r.got).length) { for (const wide of [1900, 900]) if (!done()) await look({ mode: '6', turn, wide }); break; } }
  // The numbers are read once more in another size. If the two readings differ, a third one decides and the box is marked.
  const nums = NUM.filter(k => best.got[k] && !best.unsure.includes(k)); if (nums.length) {
    const again = readDoc(await photoText(src, p => step(n, p), { mode: at.mode === '6' ? '11' : '6', turn: at.turn, wide: at.wide === 1200 ? 1500 : 1300, plain: true })), odd = nums.filter(k => again.got[k] && again.got[k] !== best.got[k]);
    if (odd.length) { const third = readDoc(await photoText(src, p => step(n, p), { mode: '6', turn: at.turn, wide: 1000 })); for (const k of odd) { if (third.got[k] === again.got[k]) best.got[k] = again.got[k]; best.unsure.push(k); } }
  }
  return { ...best, closed: /aadha+r|uidai|unique identif/i.test(all) || !!best.got.aadhaar };
}
async function readFile(file, step) {
  const pdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf'; if (!pdf && !isPhoto(file)) throw { kind: 'type' }; if (file.size > 25e6) throw { kind: 'big' };
  if (!pdf) return readPhoto(file, step);
  let best = null, closed = false; for (const p of await pdfPages(new Uint8Array(await file.arrayBuffer()), 4)) { let r; if (p.rows) { const t = p.rows.map(x => x.join('   ')).join('\n'); r = { ...readDoc(t), closed: /aadha+r|uidai|unique identif/i.test(t) }; if (!r.kind && p.canvas) r = await readPhoto(p.canvas, step); } else r = await readPhoto(p.canvas, step); closed ||= !!r.closed || !!r.got.aadhaar; best = mix(best, r); if (found(best) >= 1) break; }
  return { ...(best || readDoc('')), closed };
}
let stop = false;
export async function readAll(files, most = 8) {
  const L = [...files].slice(0, most), out = []; stop = false;
  open(`<div class="in2 rdg"><h2 id="dlgt">Reading ${L.length === 1 ? 'the paper' : plural(L.length, 'paper')}</h2><p class="mut" id="rdt">This happens on your phone. It can take a few seconds for each photo.</p><div class="bar" style="height:12px;border-radius:6px;overflow:hidden"><i id="rdb" style="width:3%"></i></div><div class="foot"><button class="btn line" data-do="rdstop">Stop</button></div></div>`);
  A.rdstop = () => { stop = true; close(); }; const over = () => { stop = true; }; $('#dlg').addEventListener('close', over, { once: true });
  for (const [i, f] of L.entries()) {
    if (stop) break; const step = (n, p) => { const b = $('#rdb'), t = $('#rdt'); if (!b) return; b.style.width = `${Math.max(3, ((i + Math.min(0.95, (n + p) / 3)) / L.length) * 100)}%`; t.textContent = `${L.length > 1 ? `${i + 1} of ${L.length}. ` : ''}${n ? 'Looking more closely' : 'Reading the words'}`; };
    try { out.push({ file: f, ...(await readFile(f, step)) }); } catch (e) { console.warn('paper', e); out.push({ file: f, kind: '', got: {}, unsure: [], name: '', birth: '', error: WHY[e && e.kind] || 'This file could not be read.' }); }
  }
  $('#dlg').removeEventListener('close', over); freePhoto(); return stop ? null : out;
}
const pics = L => `<div class="pcs">${L.map((d, i) => `<figure>${isPhoto(d.file) ? `<button type="button" data-do="pczoom" data-i="${i}" aria-label="Make it larger"><img src="${URL.createObjectURL(d.file)}" alt=""></button>` : `<span class="pdfx">${ic('report')}PDF</span>`}<figcaption><select class="in" data-pk="${i}" aria-label="What is this paper">${opt('', 'What is it?', d.kind)}${KIND.map(([k, l]) => opt(k, l, d.kind)).join('')}</select></figcaption></figure>`).join('')}</div>`;
A.pczoom = el => el.closest('figure').classList.toggle('zoom');
const kept = d => !!d.kind && d.kind !== 'aadhaar' && !d.closed;

/* ---------- one person ---------- */
A.paperfile = async el => {
  const s = C.staffOf(box.D, el.dataset.id || ui.person), f = [...el.files]; el.value = ''; if (!f.length || !s) return; const L = await readAll(f); if (!L) return; review(s, L);
};
function review(s, L) {
  const old = box.D.ids[s.id] || {}, got = {}, odd = new Set(); for (const d of L) for (const k in d.got) if (!got[k] || (odd.has(k) && !d.unsure.includes(k))) { got[k] = d.got[k]; d.unsure.includes(k) ? odd.add(k) : odd.delete(k); }
  const v = { ...old }; for (const k of C.IDS) if (got[k]) v[k] = got[k]; if (!got.parent || s.parent) delete got.parent; if (!got.address || s.address) delete got.address;
  if (got.holder && sameName(got.holder, s.name) >= 0.99) odd.delete('holder'); const notes = [], names = L.filter(d => d.name && !['relieving', 'education'].includes(d.kind)); for (const d of names) if (!sameName(d.name, s.name)) notes.push(`<b class="fix">The name on the ${esc((KIND.find(k => k[0] === d.kind) || [0, 'paper'])[1])} is ${esc(d.name)}, not ${esc(s.name)}.</b> Check that this is the right person.`);
  const born = L.map(d => d.birth).find(Boolean), age = born ? years(born, today()) : null; if (age !== null && age < 18 && age > 5) notes.push(`<b class="fix">The date of birth shows ${age} years.</b> Nobody under 14 may work, and under 18 no night work and shorter hours. Check before you go on.`);
  L.filter(d => d.error).forEach(d => notes.push(`${esc(d.file.name)}: ${esc(d.error)}`)); const n = C.IDS.filter(k => got[k]).length, clash = C.IDS.filter(k => got[k] && old[k] && old[k] !== got[k]);
  const F = [['pan', 'ABCDE1234F'], ['aadhaar', '1234'], ['holder', '', 1], ['acct', '', 1], ['ifsc', 'SBIN0001234'], ['bank'], ['upi'], ['uan'], ['esi', '', 1]], show = F.filter(([k]) => v[k] || ['pan', 'aadhaar', 'holder', 'acct', 'ifsc', 'bank'].includes(k));
  form({ title: s.name, intro: n ? 'Yellow boxes were filled from the paper. Compare them with the photo, then save.' : 'No details were found on this paper. You can type them here, or save only the copy.', v: { ...v, parent: got.parent, address: got.address }, ok: 'Save',
    f: [...show.map(([k, p, w]) => ({ k, l: LAB[k], p, wide: !!w })), ...(got.parent ? [{ k: 'parent', l: 'Parent’s name, for the letter', wide: true }] : []), ...(got.address ? [{ k: 'address', l: 'Home address, for the letter', wide: true }] : [])],
    done: async v => {
      const r = C.cleanIds({ ...old, ...v }); if (r.error) return r.error; const docs = { ...(s.docs || {}) }; for (const d of L) if (d.kind && d.kind !== 'resign') docs[d.kind] = true; if (r.ids.acct) docs.bank = true;
      const changed = C.IDS.some(k => (r.ids[k] || '') !== (old[k] || '')); if (!(await save(async () => { if (changed) await put('ids', s.id, r.ids); await put('staff', s.id, { ...s, docs, ...(v.parent ? { parent: v.parent } : {}), ...(got.parentOf && v.parent ? { parentOf: got.parentOf } : {}), ...(v.address ? { address: v.address } : {}) }); }, changed ? `Saved. ${C.isSupport(s) ? 'The details are in.' : `${first(s)} can see it now.`}` : 'Saved'))) return; close(); await keep(s, L); render(true);
    } });
  const g = $('#dlg .g2'); g.insertAdjacentHTML('beforebegin', `${pics(L)}<p class="mut sm" id="pckeep"></p>${notes.map(x => `<p class="note">${x}</p>`).join('')}`); dress($('#dlg'));
  for (const k in { ...got }) { const e = document.getElementById(`f-${k}`); if (!e) continue; e.classList.add('read'); const say = [odd.has(k) ? 'Not clear in the photo. Check every letter.' : '', clash.includes(k) ? `Before: ${old[k]}` : ''].filter(Boolean).join(' '); if (say) e.closest('.f').querySelector('.fl').insertAdjacentHTML('beforeend', `<small class="${odd.has(k) ? 'watch b' : ''}">${esc(say)}</small>`); }
  const say = () => { const no = L.filter(d => !kept(d) && (d.kind === 'aadhaar' || d.closed)).length, un = L.filter(d => !d.kind && !d.closed && !d.error).length; $('#pckeep').textContent = [box.cloud && L.some(kept) ? 'A copy is kept safely with this person.' : '', no ? 'The Aadhaar photo is not kept. Only the last 4 digits are.' : '', un ? 'Choose what the paper is to keep a copy.' : ''].filter(Boolean).join(' '); };
  document.querySelectorAll('#dlg [data-pk]').forEach(e => e.addEventListener('change', () => { L[e.dataset.pk].kind = e.value; say(); })); say();
}
async function keep(s, L) {
  if (!box.cloud) return; const K = L.filter(d => kept(d) && !d.error); let bad = '';
  for (const [i, d] of K.entries()) { toast(`Keeping copy ${i + 1} of ${K.length}`); const r = await box.cloud.proof.add([d.file], { area: 'paper', person: s.id, kind: d.kind }); if (r.error) bad = r.error; }
  if (K.length) toast(bad ? (bad === 'many' ? 'This person already has 20 copies. Remove one first.' : 'The details are saved, but the copy did not send. Add it again when the internet is good.') : 'Saved, with a copy', !!bad);
}
// The copies kept for one person, on their page.
export function copies(s, can) {
  const L = ((box.D.papers || {})[s.id] || {}).list || []; return `${L.length ? `<div class="cps">${strip(L, { area: 'paper', person: s.id }, 'data-do')}<p class="mut sm">${esc([...new Set(L.map(x => PAPER[x.k] || 'Paper'))].join(', '))}</p></div>` : ''}${can ? `<div class="acts"><label class="btn main" tabindex="0">${ic('photo')}Add photo or file<input type="file" accept="image/*,.pdf" multiple data-ch="paperfile" data-id="${esc(s.id)}" hidden></label></div>` : ''}`;
}

/* ---------- papers of many people at once ---------- */
A.papersmany = async el => {
  const f = [...el.files]; el.value = ''; if (!f.length) return; const L = await readAll(f, 30); if (!L) return; const P = box.D.staff.filter(p => p.active !== false && scope().some(s => s.id === p.storeId) && (box.admin || !box.D.managers[p.id] || (box.me && box.me.id === p.id))).sort((a, b) => a.name.localeCompare(b.name));
  for (const d of L) { const n = d.name || d.got.holder || '', S = n ? P.map(p => [p, sameName(n, p.name)]).filter(x => x[1] >= 0.99) : []; d.who = S.length === 1 ? S[0][0].id : ''; }
  // A second paper of the same person, such as the back of a card with no name, goes with the one before it only when the owner says so.
  const show = d => ({ pan: ['pan'], aadhaar: ['aadhaar'], bank: ['holder', 'acct', 'ifsc'], uan: ['uan', 'esi'] })[d.kind] || Object.keys(d.got).filter(k => C.IDS.includes(k));
  open(`<div class="in2"><h2 id="dlgt">Check ${plural(L.length, 'paper')}</h2><p class="mut">Each paper is matched to a person by its name. Compare the yellow boxes with the photo, then save.</p><div class="pml">${L.map((d, i) => `<article data-pm="${i}"><div class="pmt">${isPhoto(d.file) ? `<button type="button" data-do="pmzoom" aria-label="Make it larger"><img src="${URL.createObjectURL(d.file)}" alt=""></button>` : `<span class="pdfx">${ic('report')}PDF</span>`}<div>${d.error ? `<p class="fix b">${esc(d.error)}</p>` : ''}<select class="in" data-pw aria-label="Whose paper">${opt('', d.name ? `${d.name}: who is this?` : 'Whose is it?', d.who)}${P.map(p => opt(p.id, p.name, d.who)).join('')}${opt('-', 'Leave this one out', d.who)}</select><select class="in" data-pk aria-label="What is this paper">${opt('', 'What is it?', d.kind)}${KIND.map(([k, l]) => opt(k, l, d.kind)).join('')}</select></div></div><div class="g2">${show(d).map(k => `<label class="f${['acct', 'holder'].includes(k) ? ' w' : ''}"><span class="fl">${LAB[k]}${d.unsure.includes(k) && k !== 'holder' ? '<small class="watch b">Not clear. Check it.</small>' : ''}</span><input class="${d.got[k] ? 'read' : ''}" data-pv="${k}" value="${esc(d.got[k] || '')}" autocomplete="off"></label>`).join('')}</div><p class="fix sm b" data-pe hidden></p></article>`).join('')}</div><p class="fix b" id="ferr" role="alert" hidden></p><div class="foot"><button class="btn main" data-do="pmsave">Save all</button><button class="btn line" data-do="close">Cancel</button></div></div>`); dress($('#dlg'));
  dress($('#dlg'));
  A.pmzoom = el => el.closest('article').classList.toggle('zoom');
  A.pmsave = async el => {
    const by = {}, E = [...document.querySelectorAll('#dlg [data-pm]')]; let bad = 0;
    for (const e of E) { const d = L[e.dataset.pm], w = e.querySelector('[data-pw]').value, err = e.querySelector('[data-pe]'); err.hidden = true; d.kind = e.querySelector('[data-pk]').value; if (w === '-') continue; const vals = Object.fromEntries([...e.querySelectorAll('[data-pv]')].map(x => [x.dataset.pv, x.value.trim()]).filter(x => x[1])); if (!w) { if (Object.keys(vals).length || kept(d)) { err.textContent = 'Choose whose paper this is, or leave it out.'; err.hidden = false; bad++; } continue; } (by[w] ??= { v: {}, L: [], e: err }); Object.assign(by[w].v, vals); if (d.got.bank && vals.ifsc) by[w].v.bank = d.got.bank; if (d.got.upi) by[w].v.upi ??= d.got.upi; by[w].L.push(d); }
    for (const id in by) { const r = C.cleanIds({ ...(box.D.ids[id] || {}), ...by[id].v }); if (r.error) { by[id].e.textContent = r.error; by[id].e.hidden = false; bad++; } else by[id].ids = r.ids; }
    if (bad) { const x = E.find(e => !e.querySelector('[data-pe]').hidden); x.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; } if (!Object.keys(by).length) return close(); el.disabled = true;
    const ok = await save(async () => { for (const id in by) { const s = C.staffOf(box.D, id), old = box.D.ids[id] || {}, docs = { ...(s.docs || {}) }; for (const d of by[id].L) if (d.kind && d.kind !== 'resign') docs[d.kind] = true; if (C.IDS.some(k => (by[id].ids[k] || '') !== (old[k] || ''))) await put('ids', id, by[id].ids); await put('staff', id, { ...s, docs }); } }, `Saved for ${plural(Object.keys(by).length, 'person').replace('persons', 'people')}`); if (!ok) return (el.disabled = false); close(); for (const id in by) await keep(C.staffOf(box.D, id), by[id].L); render(true);
  };
};
// The small pictures of the copies load after the page is drawn.
V.after.person = () => fill($('#view'), box.cloud && box.cloud.proof);
