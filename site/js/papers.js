// Papers: a photo or PDF of a PAN, Aadhaar, passbook or other paper is read on this phone, and its details fill the boxes.
// An Aadhaar photo is only read. It is never sent or kept anywhere.
import * as C from './core.js';
import { box, put } from './data.js';
import { V, A, ui, esc, ic, stores, scope, open, close, form, render, save, toast, today, plural, opt, $, hint } from './ui.js';
import { photoText, photoWords, pdfPages, isPhoto, drawnPicture } from './sheet.js';
import { readerNews, readerAhead, stopReading, looksDone, hands, mb } from './reader.js';
import { readDoc, found, mix, sameName, years, gather, showsAadhaar } from './readid.js';
import { upright, plenty, bankPhoto, homePhoto } from './readphoto.js';
import { findQr } from './qr.js';
import { apart } from './home.js';
import { codeIn } from './codebox.js';
import { PAPER, strip, fill } from './proof.js';
import { dress } from './kit.js';

export const KIND = [['pan', 'PAN card'], ['aadhaar', 'Aadhaar'], ['bank', 'Passbook, cheque or bank details'], ['uan', 'UAN or ESI'], ['photos', 'Passport photo'], ['address', 'Address proof'], ['education', 'Education certificate'], ['relieving', 'Relieving letter or payslip'], ['police', 'Police verification'], ['resign', 'Resignation letter']];
const LAB = { pan: 'PAN', aadhaar: 'Aadhaar, last 4 digits', holder: 'Name on the bank account', acct: 'Account number', ifsc: 'IFSC', bank: 'Bank and branch', upi: 'UPI ID', uan: 'UAN', esi: 'ESI number', parent: 'Father’s, mother’s or spouse’s name', address: 'Home address' }, first = s => s.name.split(' ')[0];
const WHY = { lock: 'This PDF has a password. Open it, take a screenshot, and add the screenshot.', image: 'This photo could not be opened.', net: 'The internet is too slow, so the photo reader could not come. What has come is kept. Try again where the internet is better.', slow: 'The photo reader stopped. Check the internet, close the other apps on the phone and try again.', big: 'This file is too big.', type: 'Use a photo or a PDF.' };

/* ---------- reading ---------- */
// Tries the photo as it is, then in another way, then turned on its side, until everything on that kind of paper is found.
const CARD = ['pan', 'aadhaar', 'bank'], NUM = ['pan', 'aadhaar', 'acct', 'ifsc', 'uan', 'esi'];
// The square code on an Aadhaar card is tried first: it holds the name, parent, birth date and address without any reading mistakes.
const shrunk = async src => { const i = await drawnPicture(src), w = i.naturalWidth || i.width, h = i.naturalHeight || i.height, z = Math.min(1, 3200 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * z); c.height = Math.round(h * z); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c; };
const big = s => String(s).toLowerCase().replace(/(^|[ .'])([a-z])/g, (_, a, b) => a + b.toUpperCase());
const fromQr = q => ({ kind: 'aadhaar', got: q.got, unsure: [], name: q.name, birth: q.birth, ...(q.gender ? { gender: q.gender } : {}), qr: true, closed: true });
const BK = ['acct', 'ifsc', 'holder', 'bank', 'upi'], UID = /uidai|unique identif|mera aadhaar/i;
// The address as it is printed on the card: the square code spells it, and the print decides about the post office and taluk, which not every card shows.
// seen: what homePhoto gave for this picture already.
const asPrinted = async (q, pic, step, seen) => { const r = fromQr(q); if (q.extra) try { let h = seen; if (h === undefined) { const U = await upright(pic, step); h = U && (await homePhoto(U.canvas, U.words, step)); } if (h && h.pin && r.got.address.endsWith(h.pin)) r.got.address = q.home(h.text) || r.got.address; } catch (e) { if (e && e.kind) throw e; console.warn('home', e); } return r; };
export async function readPhoto(src, step) { const end = { over: false }; try { return await readIt(src, step, end); } finally { end.over = true; } }
async function readIt(src, step, end) {
  const pic = await shrunk(src); let best = null, all = '', at = {}, from = pic, say = ''; const go = () => step(say), rest = async () => { await new Promise(k => setTimeout(k)); if (end.over) throw { kind: 'stop' }; go(); }, START = { mode: '6', wide: 1200 }, TWICE = { mode: '11', wide: 1500, plain: true };
  // A square code that can be seen is opened first, also when it needs patience: it is quicker and surer than reading the words. When it takes long, the words are read meanwhile.
  const code = codeIn(pic), sees = !!code && code.even > 0.7, find = slow => { const p = findQr(pic, slow, rest).catch(e => { if (e && e.kind) throw e; console.warn('qr', e); return null; }); p.catch(() => {}); return p; }, hunt = find(sees); let late = null; const seek = () => (late ||= sees ? hunt : find(true));
  { const q = await Promise.race([hunt, new Promise(k => setTimeout(k, 2500))]); if (q && q.got.address) return asPrinted(q, pic, go); }
  const take = (t, o) => { const r = readDoc(t); if (r.kind || Object.keys(r.got).length) at = o; all += '\n' + t; best = mix(best, r); return r; }, look = async o => { const w = await photoWords(from, go, o); say ||= 'Looking more closely'; take(w.text, o); return w; }, done = () => found(best) >= 1 || (best.kind && !best.weak && !CARD.includes(best.kind)), bankish = () => !best.card && (best.kind === 'bank' || best.signs >= 5);
  // An Aadhaar card has no account number: a number on it that looks like one is dropped.
  const whole = r => { if (r.kind === 'aadhaar') for (const k of BK) { delete r.got[k]; r.unsure = r.unsure.filter(u => u !== k); } return { ...r, closed: r.kind === 'aadhaar' || UID.test(all) || showsAadhaar(all) || !!r.got.aadhaar || !!r.card }; };
  // Where two readers can work, the second reading of the numbers starts together with the first one.
  const early = hands() > 1 ? photoText(from, go, TWICE) : null; if (early) early.catch(() => {}); const w = await look(START); if (best.kind === 'aadhaar') seek(); let U = null, up = plenty(w) >= 10; if (!done() && !bankish()) await look({ mode: '11', wide: 1900 });
  // Nothing known yet, or only a part of it: the paper is turned upright first.
  if (!bankish() && !best.card && !done()) { if (!best.kind) up = false; U = await upright(pic, go, up); if (U) { from = U.canvas; if (U.words) take(U.words.text, { mode: '11', wide: 1300 }); if (!bankish() && !best.card) for (const o of [{ mode: '6', wide: 1300 }, { mode: '11', wide: 1900 }, { mode: '6', wide: 2600 }]) if (!done() && !bankish()) await look(o); } }
  if (best.card) return whole({ ...best, kind: '', got: {}, unsure: [] });
  // A passbook, cheque, statement or bank app screen: its numbers are looked at closely.
  if (bankish()) {
    say = 'Reading the account number and IFSC'; if (!U) U = await upright(pic, go, up); const r = U ? await bankPhoto(U.canvas, U.words, go) : null;
    if (r && r.card) return whole({ kind: '', got: {}, unsure: [], name: '', birth: '', card: true }); if (r && (r.got.acct || r.got.ifsc || r.signs >= 3)) { all += '\n' + (r.text || ''); const got = { ...best.got }, un = best.unsure.filter(k => !BK.includes(k)); for (const k of BK) delete got[k]; Object.assign(got, r.got); const kind = best.kind === 'relieving' ? best.kind : 'bank'; if (kind === 'bank') for (const k of ['parent', 'parentOf', 'address', 'careOf', ...(UID.test(all) ? [] : ['aadhaar', 'uan', 'esi'])]) delete got[k]; return whole({ kind, got, unsure: [...new Set([...un.filter(k => got[k]), ...r.unsure])], name: kind === 'bank' ? r.got.holder || '' : best.name, birth: kind === 'bank' ? '' : best.birth, names: r.names, ...(r.old ? { old: r.old } : {}), ...(r.worked ? { worked: true } : {}), ...(r.masked ? { masked: r.masked } : {}) }); }
  }
  // The numbers are read once more in another size. If the two readings differ, a third one decides and the box is marked.
  const nums = NUM.filter(k => best.got[k] && !best.unsure.includes(k)), twice = () => (early && from === pic && at === START ? early : photoText(from, go, { mode: at.mode === '6' ? '11' : '6', wide: at.wide === 1200 ? 1500 : 1300, plain: true })); let again = null; const check = () => { if (nums.length && !again) { again = twice(); again.catch(() => {}); } };
  // An Aadhaar card: its square code is looked for more slowly, because it is always spelled right. Without it the printed address is read by itself, away from everything beside it. All of this goes on at the same time.
  if (best.kind === 'aadhaar' || /\baddress\b|\b[SDWC]\s*\/\s*O\b/i.test(all)) {
    if (best.kind === 'aadhaar' && !best.got.address && /\baddress\b/i.test(all)) best.back = true; say = 'Reading the address'; go();
    const home = best.kind === 'aadhaar' && (best.got.address || /address|\b[SDWC]\s*\/\s*O\b|unique identif/i.test(all)) ? (async () => { if (!U) U = await upright(pic, go, up); return U && homePhoto(U.canvas, U.words, go); })().catch(e => { if (e && e.kind) return Promise.reject(e); console.warn('home', e); return null; }) : null; if (home) home.catch(() => {}); check();
    // The search for a code ends when the words were surely enough: a card without a code would only cost time.
    const h = home ? await home : undefined, enough = home ? h && h.sure : best.got.aadhaar && best.name && best.birth, q = await (enough ? Promise.race([seek(), new Promise(k => setTimeout(k, 0, null))]) : seek()); if (q && (!sees || q.got.address)) { const r = await asPrinted(q, pic, go, h); return whole({ ...r, got: { ...best.got, ...r.got } }); }
    // seen: a name that another look at the whole card saw. When the close look has none, its first line may be missing: the name is offered, and both are marked.
    if (home) { const seen = ['parent', 'parentOf', 'careOf'].filter(k => k in best.got).map(k => [k, best.got[k]]); for (const k of ['address', 'parent', 'parentOf', 'careOf']) if (h || k === 'address') delete best.got[k]; if (h) { if (h.address) { best.got.address = h.address; delete best.back; if (!h.sure) best.unsure.push('address'); } if (h.who) { h.side === 'C' ? (best.got.careOf = big(h.who)) : Object.assign(best.got, { parent: big(h.who), parentOf: h.side }); if (!h.known) best.unsure.push('parent'); } else if (seen.length) { Object.assign(best.got, Object.fromEntries(seen)); best.unsure.push('parent', ...(h.address ? ['address'] : [])); const low = x => String(x || '').toLowerCase().replace(/[^a-z]/g, ''), [one, ...rest] = (h.address || '').split(', '), nm = low(best.got.parent || best.got.careOf); if (rest.length > 2 && nm.length > 3 && !/\d/.test(one) && low(one).endsWith(nm)) best.got.address = rest.join(', '); } } }
  }
  check(); if (again) { say = 'Checking the numbers once more'; go(); const r = readDoc(await again), odd = nums.filter(k => r.got[k] && r.got[k] !== best.got[k]); if (odd.length) { const third = readDoc(await photoText(from, go, { mode: '6', wide: 1000 })); for (const k of odd) { if (third.got[k] === r.got[k]) best.got[k] = r.got[k]; best.unsure.push(k); } } }
  return whole(best);
}
async function readFile(file, step) {
  const pdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf'; if (!pdf && !isPhoto(file)) throw { kind: 'type' }; if (file.size > 25e6) throw { kind: 'big' };
  if (!pdf) return readPhoto(file, step);
  let best = null, closed = false; for (const p of await pdfPages(new Uint8Array(await file.arrayBuffer()), 4)) { let r; if (p.rows) { const t = p.rows.map(x => x.join('   ')).join('\n'); const d = readDoc(t); r = { ...d, closed: d.kind === 'aadhaar' || UID.test(t) || showsAadhaar(t) }; if (!r.kind && p.canvas) r = await readPhoto(p.canvas, step); } else r = await readPhoto(p.canvas, step); closed ||= !!r.closed || !!r.got.aadhaar; best = mix(best, r); if (found(best) >= 1) break; }
  return { ...(best || readDoc('')), closed };
}
// How far one paper is after n looks, 0 to 1. Nobody knows before how many it needs, so each look moves the bar a little less.
const along = n => n / (n + 2);
/* Reads the papers and shows how far it is. The bar moves with every look, so it never stands still while something is read. While the reader's files come, it shows how much has come. */
export async function readAll(files, most = 8) {
  const L = [...files].slice(0, most), out = [], me = { stop: false }; let i = 0, was = looksDone(), load = null, say = '';
  open(`<div class="in2 rdg"><h2 id="dlgt">Reading ${L.length === 1 ? 'the paper' : plural(L.length, 'paper')}</h2><p class="mut" id="rdt" role="status">This happens on your phone. It can take a few seconds for each photo.</p><div class="bar" style="height:12px;border-radius:6px;overflow:hidden"><i id="rdb" style="width:3%"></i></div><div class="foot"><button class="btn line" data-do="rdstop">Stop</button></div></div>`);
  const over = () => { if (!me.stop) { me.stop = true; stopReading(); } }, shut = () => { if (!$('#dlg').open) over(); }, mine = $('#rdt'); A.rdstop = () => { over(); close(); }; $('#dlg').addEventListener('close', shut);
  const show = () => { const b = $('#rdb'), t = $('#rdt'); if (!b || t !== mine) return; const wait = load && load.got < load.all, p = wait ? load.got / load.all : (i + along(looksDone() - was)) / L.length; b.style.width = `${Math.max(3, Math.min(98, p * 100))}%`; const x = wait ? `Getting the photo reader. This is needed only once on this phone: ${mb(load.got)} of ${mb(load.all)} MB.` : `${L.length > 1 ? `${i + 1} of ${L.length}. ` : ''}${say || 'Reading the words'}`; if (t.textContent !== x) t.textContent = x; };
  const step = s => { if (me.stop) throw { kind: 'stop' }; say = s; show(); }; readerNews(x => { load = x; show(); }); readerAhead();
  try { for (; i < L.length && !me.stop; i++) { was = looksDone(); say = ''; const f = L[i]; try { out.push({ file: f, ...(await readFile(f, step)) }); } catch (e) { if (me.stop) break; console.warn('paper', e); out.push({ file: f, kind: '', got: {}, unsure: [], name: '', birth: '', error: WHY[e && e.kind] || 'This file could not be read.' }); if (e && e.kind === 'net') { for (const g of L.slice(i + 1)) out.push({ ...out[out.length - 1], file: g }); break; } } } }
  finally { $('#dlg').removeEventListener('close', shut); if (!me.stop) readerNews(null); }
  return me.stop ? null : out;
}
const pics = L => `<div class="pcs">${L.map((d, i) => `<figure>${isPhoto(d.file) ? `<button type="button" data-do="pczoom" data-i="${i}" aria-label="Make it larger"><img src="${URL.createObjectURL(d.file)}" alt=""></button>` : `<span class="pdfx">${ic('report')}PDF</span>`}<figcaption><select class="in" data-pk="${i}" aria-label="What is this paper">${opt('', 'What is it?', d.kind)}${KIND.map(([k, l]) => opt(k, l, d.kind)).join('')}</select></figcaption></figure>`).join('')}</div>`;
A.pczoom = el => el.closest('figure').classList.toggle('zoom');
// Which papers a person has given. An Aadhaar card that shows the address is the address proof too, as the offer letter says.
export const given = (docs, L) => { for (const d of L) { if (d.kind && d.kind !== 'resign') docs[d.kind] = true; if (d.kind === 'aadhaar' && d.got && d.got.address) docs.address = true; } return docs; };
const kept = d => !!d.kind && d.kind !== 'aadhaar' && !d.closed;

/* ---------- bank papers ---------- */
// The name on the account, held against the person: one wrong letter in the photo is put right, and another person's name is left as it is.
export function holderFor(L, G, name) {
  if (!name) return G.got.holder || ''; const N = [G.got.holder, ...L.flatMap(d => (d.kind === 'bank' || d.got.acct ? d.names || [] : []))].filter(Boolean), hit = N.find(n => sameName(n, name) >= 0.99); if (!hit) return G.got.holder || '';
  const T = name.split(/\s+/); return hit.split(/\s+/).map(w => T.find(t => t.length > 3 && w.length > 3 && apart(w.toLowerCase(), t.toLowerCase(), 1) === 1) || w).join(' ');
}
// What a person must know about the bank papers that were read. Plain sentences, the most important first.
export function bankSays(L, got) {
  const O = [], B = L.filter(d => d.kind === 'bank'), d = B[0]; if (L.some(x => x.card) && !got.acct) O.push('<b class="fix">This is a debit card.</b> The number on it is not the account number. Add a photo of the first page of the passbook, or of a cancelled cheque.');
  const old = L.find(x => x.old && x.got.ifsc === got.ifsc); if (old) O.push(`<b class="fix">${esc(old.old[0])} is now ${esc(old.old[1])}.</b> Its old IFSC codes no longer work for sending money. Ask for the new IFSC, or look at a new passbook or cheque.`);
  if (L.some(x => x.worked) && got.ifsc) O.push('This passbook shows no IFSC. It was worked out from the branch code. Check it with the bank’s message or a cheque.');
  if (d && !got.acct) { const m = L.find(x => x.masked); O.push(m ? `<b class="fix">The account number is partly hidden on this paper.</b> It ends in ${esc(m.masked)}. Add a photo that shows the whole number.` : '<b class="fix">The account number could not be read.</b> Type it from the photo, or take the photo again: close, straight and in good light.'); }
  if (d && got.acct && !got.ifsc) O.push('<b class="fix">The IFSC could not be read.</b> Type it from the passbook or a cheque. It has 11 letters and numbers, such as SBIN0001234.'); return O;
}

/* ---------- one person ---------- */
A.paperfile = async el => {
  const s = C.staffOf(box.D, el.dataset.id || ui.person), f = [...el.files]; el.value = ''; if (!f.length || !s) return; const L = await readAll(f); if (!L) return; review(s, L);
};
export const PARENT = [['S', 'Son of (S/o)'], ['D', 'Daughter of (D/o)'], ['W', 'Wife of (W/o)'], ['C', 'Care of (C/o)']], SEX = [['', 'Not given'], ['M', 'Male'], ['F', 'Female'], ['O', 'Transgender']];
const ageNote = b => { const a = b ? years(b, today()) : null; return a !== null && a < 18 && a > 5 ? `<b class="fix">The date of birth shows ${a} years.</b> Nobody under 14 may work, and under 18 no night work and shorter hours. Check before you go on.` : ''; };
// What the papers say about the person, without the numbers: fills these parts of the staff record.
const about = (v, title) => ({ ...(v.parent ? { parent: v.parent, parentOf: v.parentOf || 'S' } : {}), ...(v.address ? { address: v.address } : {}), ...(v.born ? { born: v.born } : {}), ...(v.gender ? { gender: v.gender, ...(title ? {} : { title: v.gender === 'F' ? (v.parentOf === 'W' ? 'Mrs.' : 'Ms.') : v.gender === 'M' ? 'Mr.' : '' }) } : {}) });
const unclear = (k, odd) => (odd.has(k) ? `Not clear in the photo. Check every ${k === 'address' ? 'word' : 'letter'}.` : 'Read from the photo. Check the spelling.');
const mark = (id, words, cls) => { const e = document.getElementById(`f-${id}`); if (!e) return; e.classList.add('read'); if (words) e.closest('.f').querySelector('.fl').insertAdjacentHTML('beforeend', `<small class="${cls || ''}">${esc(words)}</small>`); };
function review(s, L) {
  const old = box.D.ids[s.id] || {}, G = gather(L), { got, odd } = G, was = { parent: s.parent, parentOf: s.parentOf, address: s.address, born: s.born, gender: s.gender };
  const v = { ...old, ...was, parentOf: got.parent ? got.parentOf : s.parentOf || 'S' }; for (const k of C.IDS) if (got[k]) v[k] = got[k]; for (const [k, x] of [['parent', got.parent], ['address', got.address], ['born', G.born], ['gender', G.gender]]) if (x) v[k] = x;
  const bankish = L.some(d => d.kind === 'bank') || !!got.acct, hold = holderFor(L, G, s.name); if (hold) v.holder = got.holder = hold; if (got.holder && sameName(got.holder, s.name) >= 0.99) odd.delete('holder'); if (bankish && !v.holder) { v.holder = got.holder = s.name; odd.add('holder'); }
  if (L.some(d => d.old && d.got.ifsc === got.ifsc)) odd.delete('ifsc');   // it was read well, but it no longer works: the note says so
  const notes = bankSays(L, got), names = L.filter(d => d.name && !['relieving', 'education'].includes(d.kind)); for (const d of names) if (!sameName(d.name, s.name) && !(d.names || []).some(n => sameName(n, s.name) >= 0.99)) notes.push(`<b class="fix">The name on the ${esc((KIND.find(k => k[0] === d.kind) || [0, 'paper'])[1])} is ${esc(d.name)}, not ${esc(s.name)}.</b> Check that this is the right person.`);
  const four = [...new Set(L.map(d => d.got.aadhaar).filter(Boolean))]; if (four.length > 1) notes.push('<b class="fix">The two Aadhaar photos show different numbers.</b> Check that both sides are of the same card.'); if (ageNote(G.year)) notes.push(ageNote(G.year)); if (L.some(d => d.kind === 'aadhaar') && !got.address) notes.push(L.some(d => d.back) ? '<b class="fix">The address could not be read.</b> Type it from the card, or take the photo again: close and straight, with the whole square code in it.' : 'The address is on the back of the Aadhaar card. Add a photo of the back too.');
  L.filter(d => d.error).forEach(d => notes.push(`${esc(d.file.name)}: ${esc(d.error)}`)); const n = C.IDS.filter(k => got[k]).length + (got.parent ? 1 : 0) + (got.address ? 1 : 0), clash = C.IDS.filter(k => got[k] && old[k] && old[k] !== got[k]);
  const F = [['pan', 'ABCDE1234F'], ['aadhaar', '1234'], ['holder', '', 1], ['acct', '', 1], ['ifsc', 'SBIN0001234'], ['bank'], ['upi'], ['uan'], ['esi', '', 1]], card = L.some(d => ['pan', 'aadhaar'].includes(d.kind)), bank = bankish || L.some(d => d.card), show = F.filter(([k]) => v[k] || (['pan', 'aadhaar'].includes(k) ? card || !n : ['holder', 'acct', 'ifsc', 'bank'].includes(k) ? bank || !n : false));
  form({ title: s.name, intro: n ? 'Yellow boxes were filled from the paper. Compare them with the photo, then save.' : 'No details were found on this paper. You can type them here, or save only the copy.', v, ok: 'Save',
    f: [...show.map(([k, p, w]) => ({ k, l: LAB[k], p, wide: !!w })), { k: 'hp', t: 'head', l: 'About the person', h: 'Used in the offer letter, the payslip and the employee register.' }, { k: 'parent', l: LAB.parent, wide: true }, { k: 'parentOf', l: 'Who is it', t: 'select', o: PARENT }, { k: 'gender', l: 'Gender', t: 'select', o: SEX }, { k: 'born', l: 'Date of birth', t: 'date', wide: true }, { k: 'address', l: LAB.address, t: 'textarea' }],
    done: async v => {
      const r = C.cleanIds({ ...old, ...v }); if (r.error) return r.error; const p = C.staffOf(box.D, s.id) || s, docs = { ...(p.docs || {}) }; given(docs, L); if (r.ids.acct) docs.bank = true;
      const changed = C.IDS.some(k => (r.ids[k] || '') !== (old[k] || '')); if (!(await save(async () => { if (changed) await put('ids', s.id, r.ids); await put('staff', s.id, { ...p, docs, parent: v.parent, address: v.address, born: v.born, gender: v.gender, ...about(v, p.title) }); }, changed ? `Saved. ${C.isSupport(s) ? 'The details are in.' : `${first(s)} can see it now.`}` : 'Saved'))) return; close(); await keep(s, L); render(true);
    } });
  const g = $('#dlg .g2'); g.insertAdjacentHTML('beforebegin', `${pics(L)}<p class="mut sm" id="pckeep"></p>${notes.map(x => `<p class="note">${x}</p>`).join('')}`); dress($('#dlg'));
  for (const k of C.IDS) if (got[k]) mark(k, [odd.has(k) ? 'Not clear in the photo. Check every letter.' : '', clash.includes(k) ? `Before: ${old[k]}` : ''].filter(Boolean).join(' '), odd.has(k) ? 'watch b' : ''); const qr = L.some(d => d.qr);
  for (const [k, x] of [['parent', got.parent], ['address', got.address], ['born', G.born], ['gender', G.gender], ['parentOf', got.parent && got.parentOf]]) if (x) { const before = was[k] && was[k] !== x && k !== 'parentOf' ? `Before: ${k === 'gender' ? (SEX.find(y => y[0] === was[k]) || [])[1] : k === 'born' ? was[k].split('-').reverse().join('-') : was[k]}` : ''; mark(k, [['address', 'parent'].includes(k) && (odd.has(k) || (!qr && !before)) ? unclear(k, odd) : '', before].filter(Boolean).join(' '), odd.has(k) ? 'watch b' : ''); }
  const say = () => { const no = L.filter(d => !kept(d) && (d.kind === 'aadhaar' || (d.closed && !d.card))).length, un = L.filter(d => !d.kind && !d.closed && !d.error).length, dc = L.some(d => d.card); $('#pckeep').textContent = [box.cloud && L.some(kept) ? 'A copy is kept safely with this person.' : '', no ? 'The Aadhaar photo is not kept. Only the last 4 digits are.' : '', dc ? 'The photo of the debit card is not kept.' : '', un ? 'Choose what the paper is to keep a copy.' : ''].filter(Boolean).join(' '); };
  document.querySelectorAll('#dlg [data-pk]').forEach(e => e.addEventListener('change', () => { L[e.dataset.pk].kind = e.value; say(); })); say();
}
/* In any open form with these boxes: a button that fills them from photos of the Aadhaar, PAN or passbook. The form stays as it was typed.
   What has no box in the form, such as the PAN, is given back in `more`, to be saved with the person. */
export function fillFrom(s, more = {}) {
  const g = $('#dlg .g2'); if (!g) return more; readerAhead(); g.insertAdjacentHTML('beforebegin', `<div class="fillp"><label class="btn" tabindex="0">${ic('photo')}Fill from Aadhaar, PAN or passbook<input type="file" accept="image/*,.pdf" multiple hidden></label><p class="mut sm" role="status">Aadhaar front and back, PAN card, passbook. Choose them together.</p></div>`);
  // The bank details have no box in this form, so their own boxes come up here: what was read is seen, compared and put right before it is saved.
  const bank = (G, who) => { const has = more.L.some(d => d.kind === 'bank' || d.card) || G.got.acct || G.got.ifsc; let e = $('#dlg .fillb'); if (!has) return; const hold = holderFor(more.L, G, who) || (G.got.acct ? who : ''); if (hold) more.ids.holder = hold; const sure = hold && who && sameName(hold, who) >= 0.99, B = [['holder', 1], ['acct', 1], ['ifsc'], ['bank']], says = bankSays(more.L, G.got); if (!e) { $('#dlg .fillp').insertAdjacentHTML('beforeend', '<div class="fillb"></div>'); e = $('#dlg .fillb'); }
    e.innerHTML = `<h3>Bank details</h3>${says.map(x => `<p class="note">${x}</p>`).join('')}<div class="g2">${B.map(([k, w]) => `<label class="f${w ? ' w' : ''}"><span class="fl">${LAB[k]}${more.ids[k] && k !== 'bank' && G.odd.has(k) && !(k === 'holder' && sure) ? '<small class="watch b">Not clear in the photo. Check every letter.</small>' : ''}</span><input class="in${more.ids[k] ? ' read' : ''}" data-fb="${k}" value="${esc(more.ids[k] || '')}" autocomplete="off"${k === 'acct' ? ' inputmode="numeric"' : k === 'ifsc' ? ' autocapitalize="characters"' : ''}></label>`).join('')}</div>`; e.querySelectorAll('[data-fb]').forEach(i => i.addEventListener('input', () => { const x = i.value.trim(); x ? (more.ids[i.dataset.fb] = x) : delete more.ids[i.dataset.fb]; })); };
  const inp = $('#dlg .fillp input'), say = (t, c) => { const e = $('#dlg .fillp p'); if (e) { e.textContent = t; e.className = `sm ${c || 'mut'}`; } };
  inp.addEventListener('change', async () => {
    const F = [...inp.files].slice(0, 8), out = []; inp.value = ''; if (!F.length) return; const lab = $('#dlg .fillp label'); lab.classList.add('off'); let load = null, was = 0, no = 0; const told = () => { if (!inp.isConnected) throw { kind: 'stop' }; say(load && load.got < load.all ? `Getting the photo reader. This is needed only once on this phone: ${mb(load.got)} of ${mb(load.all)} MB.` : `Reading ${no} of ${F.length}: ${Math.round(along(looksDone() - was) * 100)}%. This happens on your phone.`); }; readerNews(x => { load = x; told(); });
    try { for (const f of F) { no++; was = looksDone(); say(`Reading ${no} of ${F.length}. This happens on your phone.`); try { out.push({ file: f, ...(await readFile(f, told)) }); } catch (e) { if (!inp.isConnected) return; console.warn('paper', e); say(WHY[e && e.kind] || 'One photo could not be read.', 'fix b'); if (e && e.kind === 'net') return; } } } finally { lab.classList.remove('off'); readerNews(null); }
    if (!inp.isConnected || !out.length) return; more.L = [...(more.L || []), ...out]; const G = gather(more.L), put1 = (k, x) => { const e = document.getElementById(`f-${k}`); if (!e || !x) return 0; e.value = x; e.classList.add('read'); const f = e.closest('.f'); f.querySelectorAll('.fl .odd').forEach(q => q.remove()); if (['address', 'parent'].includes(k) && G.odd.has(k)) f.querySelector('.fl').insertAdjacentHTML('beforeend', `<small class="odd watch b">${unclear(k, G.odd)}</small>`); e.dispatchEvent(new Event('change', { bubbles: true })); return 1; };
    let n = 0; const nm = document.getElementById('f-name'); if (nm && !nm.value.trim() && G.name) n += put1('name', G.name); n += put1('parent', G.got.parent); if (G.got.parent) put1('parentOf', G.got.parentOf); n += put1('address', G.got.address) + put1('born', G.born) + put1('gender', G.gender); if (G.gender) put1('title', G.gender === 'F' ? (G.got.parentOf === 'W' ? 'Mrs.' : 'Ms.') : 'Mr.'); dress($('#dlg'));
    more.ids = Object.fromEntries(C.IDS.filter(k => G.got[k]).map(k => [k, G.got[k]])); more.odd = [...G.odd]; const who = (nm && nm.value) || (s && s.name) || ''; bank(G, who); dress($('#dlg')); const I = Object.keys(more.ids).filter(k => LAB[k]), wrong = more.L.find(d => d.name && who && !sameName(d.name, who) && !(d.names || []).some(n => sameName(n, who) >= 0.99)), adr = more.L.some(d => d.back) && !G.got.address;
    say(wrong ? `The paper says ${wrong.name}. Check that it is the same person.` : n || I.length ? `Filled ${[n ? 'the yellow boxes' : '', I.length ? I.map(k => `${LAB[k].replace(', last 4 digits', '')}`).join(', ') : ''].filter(Boolean).join(' and ')}. Check them before you save.` : more.L.some(d => d.card) ? 'This is a debit card. Add the first page of the passbook, or a cancelled cheque.' : 'Nothing could be read. Try a clearer photo, straight and close.', wrong || !(n || I.length) ? 'fix b' : 'good b'); const a = ageNote(G.year); if (a) say('The date of birth shows less than 18 years. Check before you go on.', 'fix b'); else if (adr && !wrong) say('The address could not be read. Type it, or take the photo again: close and straight, with the whole square code in it.', 'fix b');
  });
  return more;
}
// Is something wrong with the numbers that fillFrom gave back? A form asks this before it saves, so nothing is left out unseen.
export function moreBad(s, more) { if (!more || !more.L || !more.ids) return ''; const I = more.ids, B = ['acct', 'ifsc', 'holder', 'bank']; if (!I.acct && !I.ifsc) for (const k of ['holder', 'bank']) delete I[k]; const r = C.cleanIds({ ...(s && box.D.ids[s.id]), ...I }); return r.error ? `${B.some(k => I[k]) && /account|IFSC/.test(r.error) ? 'Bank details: ' : ''}${r.error}${/^Add the (IFSC|account)/.test(r.error) ? ' Or empty the bank boxes and add them later.' : ''}` : ''; }
// Saves what fillFrom gave back: the numbers and the copies.
export async function saveMore(s, more) {
  if (!more || !more.L) return; const old = box.D.ids[s.id] || {}; let r = C.cleanIds({ ...old, ...more.ids }); const bad = r.error; if (bad) { const { acct, ifsc, holder, ...rest } = more.ids; r = C.cleanIds({ ...old, ...rest }); } if (!r.error && C.IDS.some(k => (r.ids[k] || '') !== (old[k] || ''))) await put('ids', s.id, r.ids); if (bad) toast(`${bad} Add it on their page.`, true);
  const docs = { ...(s.docs || {}) }; given(docs, more.L); if (!r.error && r.ids.acct) docs.bank = true; await put('staff', s.id, { ...s, docs }); keep(s, more.L).catch(e => console.warn(e));
}
async function keep(s, L) {
  if (!box.cloud) return; const K = L.filter(d => kept(d) && !d.error); let bad = '';
  for (const [i, d] of K.entries()) { toast(`Keeping copy ${i + 1} of ${K.length}`); const r = await box.cloud.proof.add([d.file], { area: 'paper', person: s.id, kind: d.kind }); if (r.error) bad = r.error; }
  if (K.length) toast(bad ? (bad === 'many' ? 'This person already has 20 copies. Remove one first.' : 'The details are saved, but the copy did not send. Add it again when the internet is good.') : 'Saved, with a copy', !!bad);
}
// The copies kept for one person, on their page.
export function copies(s, can) {
  if (can) readerAhead(); const L = ((box.D.papers || {})[s.id] || {}).list || []; return `${L.length ? `<div class="cps">${strip(L, { area: 'paper', person: s.id }, 'data-do')}<p class="mut sm">${esc([...new Set(L.map(x => PAPER[x.k] || 'Paper'))].join(', '))}</p></div>` : ''}${can ? `<div class="acts"><label class="btn main" tabindex="0">${ic('photo')}Add photo or file<input type="file" accept="image/*,.pdf" multiple data-ch="paperfile" data-id="${esc(s.id)}" hidden></label></div>` : ''}`;
}

/* ---------- papers of many people at once ---------- */
A.papersmany = async el => {
  const f = [...el.files]; el.value = ''; if (!f.length) return; const L = await readAll(f, 30); if (!L) return; const P = box.D.staff.filter(p => p.active !== false && scope().some(s => s.id === p.storeId) && (box.admin || !box.D.managers[p.id] || (box.me && box.me.id === p.id))).sort((a, b) => a.name.localeCompare(b.name));
  for (const d of L) { const n = d.name || d.got.holder || '', fit = x => P.filter(p => sameName(x, p.name) >= 0.99); let S = n ? fit(n) : []; if (!S.length && d.names) S = [...new Set(d.names.flatMap(fit))]; d.who = S.length === 1 ? S[0].id : ''; if (d.kind === 'bank' && S.length === 1) { const h = holderFor([d], { got: d.got }, S[0].name); if (h) d.got.holder = h; } }
  // The back of an Aadhaar has no name. It belongs to the front with the same last 4 digits, or to the person who has these digits already.
  for (const d of L) if (!d.who && !d.name && d.got.aadhaar) { const f = L.find(x => x !== d && x.who && x.got.aadhaar === d.got.aadhaar), P4 = P.filter(p => (box.D.ids[p.id] || {}).aadhaar === d.got.aadhaar); d.who = f ? f.who : P4.length === 1 ? P4[0].id : ''; }
  // A second paper of the same person, such as the back of a card with no name, goes with the one before it only when the owner says so.
  const show = d => ({ pan: ['pan', ...(d.got.parent ? ['parent'] : [])], aadhaar: ['aadhaar', ...(d.got.parent ? ['parent'] : []), ...(d.got.address ? ['address'] : [])], bank: ['holder', 'acct', 'ifsc'], uan: ['uan', 'esi'] })[d.kind] || Object.keys(d.got).filter(k => C.IDS.includes(k));
  open(`<div class="in2"><h2 id="dlgt">Check ${plural(L.length, 'paper')}</h2><p class="mut">Each paper is matched to a person by its name. Compare the yellow boxes with the photo, then save.</p><div class="pml">${L.map((d, i) => `<article data-pm="${i}"><div class="pmt">${isPhoto(d.file) ? `<button type="button" data-do="pmzoom" aria-label="Make it larger"><img src="${URL.createObjectURL(d.file)}" alt=""></button>` : `<span class="pdfx">${ic('report')}PDF</span>`}<div>${d.error ? `<p class="fix b">${esc(d.error)}</p>` : ''}<select class="in" data-pw aria-label="Whose paper">${opt('', d.name ? `${d.name}: who is this?` : 'Whose is it?', d.who)}${P.map(p => opt(p.id, p.name, d.who)).join('')}${opt('-', 'Leave this one out', d.who)}</select><select class="in" data-pk aria-label="What is this paper">${opt('', 'What is it?', d.kind)}${KIND.map(([k, l]) => opt(k, l, d.kind)).join('')}</select></div></div><div class="g2">${show(d).map(k => `<label class="f${['acct', 'holder', 'parent', 'address'].includes(k) ? ' w' : ''}"><span class="fl">${LAB[k]}${d.unsure.includes(k) && k !== 'holder' ? '<small class="watch b">Not clear. Check it.</small>' : ''}</span><input class="${d.got[k] ? 'read' : ''}" data-pv="${k}" value="${esc(d.got[k] || '')}" autocomplete="off"></label>`).join('')}</div>${bankSays([d], d.got).map(x => `<p class="note">${x}</p>`).join('')}<p class="fix sm b" data-pe hidden></p></article>`).join('')}</div><p class="fix b" id="ferr" role="alert" hidden></p><div class="foot"><button class="btn main" data-do="pmsave">Save all</button><button class="btn line" data-do="close">Cancel</button></div></div>`); dress($('#dlg'));
  dress($('#dlg'));
  A.pmzoom = el => el.closest('article').classList.toggle('zoom');
  A.pmsave = async el => {
    const by = {}, E = [...document.querySelectorAll('#dlg [data-pm]')]; let bad = 0;
    for (const e of E) { const d = L[e.dataset.pm], w = e.querySelector('[data-pw]').value, err = e.querySelector('[data-pe]'); err.hidden = true; d.kind = e.querySelector('[data-pk]').value; if (w === '-') continue; const vals = Object.fromEntries([...e.querySelectorAll('[data-pv]')].map(x => [x.dataset.pv, x.value.trim()]).filter(x => x[1])); if (!w) { if (Object.keys(vals).length || kept(d)) { err.textContent = 'Choose whose paper this is, or leave it out.'; err.hidden = false; bad++; } continue; } (by[w] ??= { v: {}, L: [], e: err }); Object.assign(by[w].v, vals); if (d.got.bank && vals.ifsc) by[w].v.bank = d.got.bank; if (d.got.upi) by[w].v.upi ??= d.got.upi; by[w].L.push(d); }
    for (const id in by) { const { parent, address, ...nums } = by[id].v, G = gather(by[id].L); by[id].home = about({ parent, parentOf: G.got.parentOf, address, born: G.born, gender: G.gender }, (C.staffOf(box.D, id) || {}).title); by[id].v = nums; const r = C.cleanIds({ ...(box.D.ids[id] || {}), ...by[id].v }); if (r.error) { by[id].e.textContent = r.error; by[id].e.hidden = false; bad++; } else by[id].ids = r.ids; }
    if (bad) { const x = E.find(e => !e.querySelector('[data-pe]').hidden); x.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; } if (!Object.keys(by).length) return close(); el.disabled = true;
    const ok = await save(async () => { for (const id in by) { const s = C.staffOf(box.D, id), old = box.D.ids[id] || {}, docs = { ...(s.docs || {}) }; given(docs, by[id].L); if (C.IDS.some(k => (by[id].ids[k] || '') !== (old[k] || ''))) await put('ids', id, by[id].ids); await put('staff', id, { ...s, docs, ...by[id].home }); } }, `Saved for ${plural(Object.keys(by).length, 'person').replace('persons', 'people')}`); if (!ok) return (el.disabled = false); close(); for (const id in by) await keep(C.staffOf(box.D, id), by[id].L); render(true);
  };
};
// The small pictures of the copies load after the page is drawn.
V.after.person = () => fill($('#view'), box.cloud && box.cloud.proof);
