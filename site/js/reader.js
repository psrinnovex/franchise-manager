// The reader of words in photos (Tesseract). Every screen that takes a photo uses this one.
// Its files are big, about 4.4 MB. They come once, in pieces, and each piece stays on the phone: when the internet breaks off, when the app is closed and when the app is updated.
const AT = new URL('../vendor/ocr/', import.meta.url).href, E = kind => ({ kind }), wait = ms => new Promise(k => setTimeout(k, ms));
// Phones keep these files for a year (online/web/_headers). So a file in vendor/ocr that changes gets a new name, and KEEP the next number.
// The numbers are the sizes of the files: a piece that is cut short is not used. test/reader.test.mjs checks them. worker-code.min.js is Tesseract's own worker with one word put right: it now takes the words given to it (t.code, not t.data). worker.min.js is only for pages that were open before the update of December 2026.
const KEEP = 'reader-1', PIECE = 524288; export const WORDS = ['eng.traineddata.gz', 2952873], CORES = { relaxed: ['core-relaxedsimd.gz', 1463546], simd: ['core-simd.gz', 1462417], plain: ['core.gz', 1461006] };
const can = b => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, ...b])); } catch { return false; } };
const core = () => CORES[can([15, 1, 13, 0, 65, 1, 253, 15, 65, 2, 253, 15, 253, 128, 2, 11]) ? 'relaxed' : can([10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]) ? 'simd' : 'plain'];

/* ---------- its files ---------- */
let files = null, tell = null, got = 0, all = 0, coming = false; const news = () => { if (tell && coming && crew.some(w => w.job)) try { tell({ got, all }); } catch (e) { console.warn(e); } };
// fn({got, all}) hears how much has come, in bytes, while a reading waits for the files. One screen at a time.
export const readerNews = fn => { tell = fn; };
export const mb = n => (n / 1048576).toFixed(1);
// One piece. When nothing comes for 25 seconds it is asked for again, three times in all.
async function piece(url, a, b) {
  for (let n = 0; ; n++) {
    const off = new AbortController(); let t = 0, mine = 0; const alive = () => { clearTimeout(t); t = setTimeout(() => off.abort(), 25000); };
    try {
      alive(); const r = await fetch(url, { headers: { Range: `bytes=${a}-${b - 1}` }, signal: off.signal }); if (!r.ok || !r.body) throw E('net'); const whole = r.status !== 206, L = [], R = r.body.getReader();
      for (;;) { const { done, value } = await R.read(); if (done) break; alive(); L.push(value); if (!whole) { mine += value.length; got += value.length; news(); } }
      let x = new Blob(L); if (whole) x = x.slice(a, b); if (x.size !== b - a) throw E('net'); got += b - a - mine; news(); return x;
    } catch (e) { got -= mine; if (n > 1) throw E('net'); await wait(800 * (n + 1)); } finally { clearTimeout(t); }
  }
}
async function fetchFiles() {
  fetch(AT + 'worker-code.min.js').then(r => r.arrayBuffer()).catch(() => {}); import('../vendor/ocr/tesseract.esm.min.js').catch(() => {});   // the small ones: the browser keeps them itself
  const F = [core(), WORDS], box = await caches.open(KEEP).catch(() => null), Q = [], out = F.map(() => []); got = 0; all = F.reduce((n, f) => n + f[1], 0);
  for (const [i, [name, size]] of F.entries()) for (let a = 0, k = 0; a < size; a += PIECE, k++) Q.push({ i, k, a, b: Math.min(size, a + PIECE), url: AT + name });
  // What is on the phone already is not fetched again. The rest comes two pieces at a time.
  const left = []; await Promise.all(Q.map(async q => { const r = box && await box.match(`${q.url}?part=${q.k}`).catch(() => null), x = r && await r.blob().catch(() => null); if (x && x.size === q.b - q.a) { out[q.i][q.k] = x; got += x.size; } else left.push(q); })); left.sort((x, y) => x.i - y.i || x.k - y.k); coming = left.length > 0; news();
  await Promise.all([0, 1].map(async () => { for (let q; (q = left.shift()); ) { const x = out[q.i][q.k] = await piece(q.url, q.a, q.b).catch(e => { left.length = 0; throw e; }); if (box) await box.put(`${q.url}?part=${q.k}`, new Response(x)).catch(e => console.warn('keep', e)); } }));
  coming = false; const [c, w] = out.map(L => new Blob(L)); let link = AT;   // an old browser that cannot unpack takes the unpacked file from the website
  if (globalThis.DecompressionStream) link = URL.createObjectURL(new Blob([await new Response(c.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()], { type: 'text/javascript' })) + '#.js';
  if (globalThis.caches) caches.keys().then(L => L.filter(x => /^reader-/.test(x) && x !== KEEP).forEach(x => caches.delete(x))).catch(() => {});
  return { core: link, words: w };
}
const ready = () => files || (files = fetchFiles().catch(e => { console.warn('reader', e); files = null; throw e && e.kind ? e : E('net'); }));
// Fetches the files ahead, so that the first photo does not wait for them. easy: only on a good connection that does not save data.
export const readerAhead = easy => { const n = navigator.connection || {}; if (!easy || !(n.saveData || /2g|3g/.test(n.effectiveType || ''))) ready().catch(() => {}); };

/* ---------- reading ----------
   A reading is a job. On a phone that is strong enough two jobs run at the same time. They stay open for the next photo, and close when nothing is read for a minute or the app is put away. */
export const hands = () => { const n = navigator.hardwareConcurrency || 2, m = navigator.deviceMemory || 4; return n >= 8 && m >= 8 ? 3 : n >= 6 && m >= 4 ? 2 : 1; };
let crew = [], line = [], idle = 0, watch = 0, done = 0;
const fire = w => { w.gone = true; crew = crew.filter(x => x !== w); if (w.at) w.at.terminate(); };
const closeIdle = () => { if (!line.length && !crew.some(w => w.job)) crew.forEach(fire); };
if (globalThis.document) document.addEventListener('visibilitychange', () => { if (document.hidden) closeIdle(); });
async function open(w) {
  w.waits = true; news(); const F = await ready(); w.waits = false; w.quiet = 0; if (w.gone) throw E('stop'); const T = await import('../vendor/ocr/tesseract.esm.min.js'), mk = T.createWorker || T.default.createWorker, data = new Uint8Array(await F.words.arrayBuffer());
  const at = await mk([{ code: 'eng', data }], 1, { workerPath: AT + 'worker-code.min.js', corePath: F.core, langPath: AT, cacheMethod: 'none', workerBlobURL: false, logger: m => { w.quiet = 0; if (m.status === 'recognizing text' && w.job && !w.gone) { w.job.p = m.progress; try { w.job.on(m.progress); } catch {} } } });
  if (w.gone) { at.terminate(); throw E('stop'); } w.at = at; w.mode = '';
}
async function work(w, j) {
  try {
    if (!w.at) await open(w); const now = j.mode + j.letters; if (w.mode !== now) { await w.at.setParameters({ tessedit_pageseg_mode: j.mode, user_defined_dpi: '200', preserve_interword_spaces: '1', tessedit_char_whitelist: j.letters }); w.mode = now; }
    const { data } = await w.at.recognize(j.canvas, {}, { text: true, blocks: true }); if (w.gone) return; done++; w.job = null; j.ok(data);
  } catch (e) { if (w.gone) return; console.warn('reader', e); lost(w, e && e.kind === 'net' ? e : null); }
  run();
}
// A reader that broke or fell silent is closed, and its job goes to a new one, once.
const lost = (w, e) => { const j = w.job; w.job = null; fire(w); if (!e && j.again++ < 1) { j.p = 0; line.unshift(j); return; } const L = [j, ...(e ? line : [])]; if (e) line = []; L.forEach(x => x.no(e || E('slow'))); };
function run() {
  clearTimeout(idle); while (line.length) { let w = crew.find(x => !x.job); if (!w) { if (crew.length >= hands()) break; crew.push(w = { job: null, at: null, quiet: 0 }); } w.job = line.shift(); w.quiet = 0; work(w, w.job); }
  const busy = crew.some(w => w.job); if (!busy) idle = setTimeout(closeIdle, 60000);
  if (busy && !watch) watch = setInterval(() => { for (const w of [...crew]) if (w.job && !w.waits && ++w.quiet > 9) { lost(w); run(); } }, 5000); else if (!busy) { clearInterval(watch); watch = 0; }
}
/* Reads one drawn picture. mode: how the words stand on it. letters: only these are looked for. on(p): how far it is, 0 to 1. Fails with {kind}: net (the files did not come), slow (it does not work on this phone now), stop. */
export const read = (canvas, { mode = '6', letters = '' } = {}, on = () => {}) => { const p = new Promise((ok, no) => { line.push({ canvas, mode, letters, on, ok, no, again: 0, p: 0 }); run(); }); p.catch(() => {}); return p; };
// Several looks at one photo: fn is called for each of L, and the answers come in the order of L. One more than can be read at a time is made ready, so that no reader waits.
export async function together(L, fn) { const out = [], Q = [...L.entries()]; await Promise.all(Array.from({ length: hands() + 1 }, async () => { for (let q; (q = Q.shift()); ) out[q[0]] = await fn(q[1], q[0]).catch(e => { Q.length = 0; throw e; }); })); return out; }
// How many looks are finished, with the part of those that run. Only for a bar that shows how far it is.
export const looksDone = () => done + crew.reduce((n, w) => n + (w.job ? w.job.p : 0), 0);
// Stops every reading at once. The files that are on their way still come, so that the next photo is quicker.
export const stopReading = () => { const L = [...crew.filter(w => w.job).map(w => { const j = w.job; w.job = null; fire(w); return j; }), ...line]; line = []; run(); L.forEach(j => j.no(E('stop'))); };
