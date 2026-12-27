// The square code on an Aadhaar card holds the name, birth date, gender, "care of" and the whole address, so nothing has to be guessed from a photo.
// It is opened on this phone only. Of the number, only the last 4 digits are in the new codes, and only those are ever given back.
import { exactHome, relation } from './home.js';
import { blank } from './codebox.js';
const cap = s => String(s || '').toLowerCase().replace(/(^|[\s.,'/(-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()), tidy = s => String(s || '').replace(/\s+/g, ' ').replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, '');
const date = t => { const m = String(t || '').match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/), n = String(t || '').match(/^(\d{4})-(\d\d)-(\d\d)$/); return n ? n[0] : m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };
// "S/O: Ramesh Kumar", "D/O Ramesh" or only a name.
// "SO Ramesh" and "S.O. Ramesh" are read too, but "Soman Nair" or "Dominic" is a name. A code can also say C/O: S/O Ramesh: the one closer to the name counts.
export function careOf(t) {
  let s = tidy(t), side = 'C'; for (let i = 0; i < 2; i++) { const c = relation(s), m = c ? null : s.match(/^([SDWCH])(?:\s*\.\s*O\b\.?|O(?=\s|:))\s*[:.,-]*\s*/); if (!c && !m) break; side = c ? c.side : m[1] === 'H' ? 'C' : m[1]; s = s.slice(c ? c.n : m[0].length); }
  s = tidy(s); return /\p{L}{2}/u.test(s) && !/^(na|nil|null|none|not available|[SDWCH]\/O)$/i.test(s) ? { parent: cap(s), parentOf: side } : {};
}
function person(x) {
  // The post office and the taluk are left out when they only repeat the town in another spelling.
  const parts = [['house', x.house], ['street', x.street], ['lm', x.lm], ['loc', x.loc], ['vtc', x.vtc], ['po', x.po], ['sub', x.sub], ['dist', x.dist], ['state', x.state]].map(([k, t]) => [k, tidy(t)]).filter(p => p[1]), g = String(x.gender || '')[0], home = seen => { const list = exactHome({ parts }, seen); return list.length > 1 ? cap(list.join(', ')).replace(/\bPo\b/g, 'PO') + (/^\d{6}$/.test(x.pc) ? ` - ${x.pc}` : '') : ''; }, adr = home('');
  // home: the same address, held against what is printed on the card. extra: it holds a post office or taluk that the card may not print.
  return Object.defineProperties({ name: cap(tidy(x.name)), birth: date(x.dob), gender: /[MFmf]/.test(g) ? g.toUpperCase() : g ? 'O' : '', got: { ...(/^\d{4}$/.test(x.last4) ? { aadhaar: x.last4 } : {}), ...careOf(x.co), ...(adr ? { address: adr } : {}) } }, { home: { value: home }, extra: { value: exactHome({ parts }).length > exactHome({ parts: parts.filter(q => !['po', 'sub'].includes(q[0])) }).length } });
}
/* text: what the code says. The old code is XML. The new one is one very long number: gzip data, its fields parted by the byte 255. */
export async function openQr(text) {
  const t = String(text || '').trim(); if (/<\w*(PrintLetterBarcodeData|QDA|QPDB)/i.test(t)) { const a = k => { const m = t.match(new RegExp(`\\b${k}\\s*=\\s*"([^"]*)"`, 'i')); return m ? m[1].replace(/&amp;/g, '&').replace(/&#?\w+;/g, ' ') : ''; }; return person({ name: a('name') || a('n'), dob: a('dob') || a('d'), gender: a('gender') || a('g'), co: a('co') || a('gname'), house: a('house'), street: a('street'), lm: a('lm'), loc: a('loc'), vtc: a('vtc'), po: a('po'), sub: a('subdist'), dist: a('dist'), state: a('state'), pc: a('pc'), last4: (a('uid') || a('u')).replace(/\D/g, '').slice(-4) }); }
  if (!/^\d{400,8000}$/.test(t)) return null;
  let h = BigInt(t).toString(16); if (h.length % 2) h = '0' + h; const b = new Uint8Array(h.length / 2); for (let i = 0; i < b.length; i++) b[i] = parseInt(h.substr(i * 2, 2), 16);
  let raw = null; const { gunzipSync, unzlibSync, inflateSync } = await import('../vendor/fflate.js'); for (const f of [gunzipSync, unzlibSync, inflateSync]) if (f) try { raw = f(b); if (raw && raw.length > 100) break; } catch { raw = null; } if (!raw) return null;
  // The code ends with a check sum over everything in it. One wrong letter, and nothing is taken.
  if (b[0] === 31 && b[1] === 139 && b.length > 18) { const want = (b[b.length - 8] | (b[b.length - 7] << 8) | (b[b.length - 6] << 16) | (b[b.length - 5] << 24)) >>> 0; let c = ~0; for (const x of raw) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } if ((~c >>> 0) !== want) return null; }
  const F = []; let from = 0; for (let i = 0; i < raw.length && F.length < 19; i++) if (raw[i] === 255) { F.push(new TextDecoder('iso-8859-1').decode(raw.subarray(from, i))); from = i + 1; }
  const o = /^V\d/.test(F[0]) ? 1 : 0; if (F.length < o + 16 || !/^\d{4}/.test(F[o + 1])) return null;
  const [, ref, name, dob, gender, co, dist, lm, house, loc, pc, po, state, street, sub, vtc] = F.slice(o); return person({ last4: ref.slice(0, 4), name, dob, gender, co, dist, lm, house, loc, pc, po, state, street, sub, vtc });
}
/* Looks for the code in a picture. The phone's own reader is used when it has one.
   slow: when that finds nothing, it is searched with patience. rest: called now and then meanwhile; an error from it ends the search. */
export async function findQr(canvas, slow, rest = () => new Promise(k => setTimeout(k))) {
  const D = globalThis.BarcodeDetector; if (D) try { if ((await D.getSupportedFormats()).includes('qr_code')) { for (const q of await new D({ formats: ['qr_code'] }).detect(canvas)) { const r = await openQr(q.rawValue); if (r) return r; } } } catch (e) { console.warn('qr', e); }
  if (!slow) return null; let r = await aside(canvas, rest); if (r === undefined) r = await slowQr(canvas, rest); return r ? openQr(r) : null;
}
// The patient search, away from the screen: the words can be read at the same time, and the screen does not stand still. undefined: this phone cannot do that, or it did not start in time.
async function aside(canvas, rest) {
  if (!globalThis.OffscreenCanvas || !globalThis.Worker || !globalThis.createImageBitmap) return undefined; let w, t, n = 0, on = false; try { const pic = await createImageBitmap(canvas); w = new Worker(new URL('./qrwork.js', import.meta.url), { type: 'module' });
    return await new Promise((ok, no) => { w.onmessage = e => { if (e.data.on) on = true; else ok(e.data.bad ? undefined : e.data.r); }; w.onerror = e => { e.preventDefault(); ok(undefined); }; t = setInterval(() => { rest().catch(no); if (++n > 24 && !on) ok(undefined); }, 250); w.postMessage({ pic }, [pic]); });
  } catch (e) { if (e && e.kind) throw e; console.warn('qr', e); return undefined; } finally { clearInterval(t); if (w) w.terminate(); }
}
// Gives the text of the code, or ''.
export async function slowQr(canvas, rest = () => new Promise(k => setTimeout(k))) {
  const { default: jsQR } = await import('../vendor/jsqr.js'), W = canvas.width, H = canvas.height, big = Math.max(W, H);
  for (const [size, x, y, w, h] of [[Math.min(big, 1600), 0, 0, 1, 1], [1000, 0, 0, 1, 1], [1500, 0.5, 0, 0.5, 1], [1500, 0, 0, 0.5, 1]]) {
    const cw = W * w, ch = H * h, z = size / Math.max(cw, ch), c = blank(Math.round(cw * z), Math.round(ch * z)), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(canvas, W * x, H * y, cw, ch, 0, 0, c.width, c.height);
    const q = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' }), r = q && (await openQr(q.data)); if (r) return q.data; await rest();
  }
  // A worn or squeezed code needs the patient reader.
  const { openHard } = await import('./qrhard.js'), x = await openHard(canvas, { rest }); return x && (await openQr(x)) ? x : '';
}
