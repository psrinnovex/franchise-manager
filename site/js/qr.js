// The square code on an Aadhaar card holds the name, birth date, gender, "care of" and the whole address, so nothing has to be guessed from a photo.
// It is opened on this phone only. Of the number, only the last 4 digits are in the new codes, and only those are ever given back.
const cap = s => String(s || '').toLowerCase().replace(/(^|[\s.,'/(-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()), tidy = s => String(s || '').replace(/\s+/g, ' ').replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, '');
const date = t => { const m = String(t || '').match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/), n = String(t || '').match(/^(\d{4})-(\d\d)-(\d\d)$/); return n ? n[0] : m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };
// "S/O: Ramesh Kumar", "D/O Ramesh" or only a name.
export function careOf(t) { const s = tidy(t), m = s.match(/^([SDWCH])\s*[/.]?\s*[O0]\s*[:.,-]?\s*(.+)$/i); if (!s) return {}; if (!m) return { parent: cap(s), parentOf: 'C' }; const k = m[1].toUpperCase(); return { parent: cap(tidy(m[2])), parentOf: k === 'H' ? 'C' : k }; }
function person(x) {
  const parts = [x.house, x.street, x.lm, x.loc, x.vtc, x.po && x.po !== x.vtc ? x.po : '', x.sub && x.sub !== x.vtc && x.sub !== x.dist ? x.sub : '', x.dist, x.state].map(tidy).filter(Boolean), seen = new Set(), list = parts.filter(p => { const k = p.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }), g = String(x.gender || '')[0];
  return { name: cap(tidy(x.name)), birth: date(x.dob), gender: /[MFmf]/.test(g) ? g.toUpperCase() : g ? 'O' : '', got: { ...(/^\d{4}$/.test(x.last4) ? { aadhaar: x.last4 } : {}), ...careOf(x.co), ...(list.length > 1 ? { address: cap(list.join(', ')).replace(/\bPo\b/g, 'PO') + (/^\d{6}$/.test(x.pc) ? ` - ${x.pc}` : '') } : {}) } };
}
/* text: what the code says. The old code is XML. The new one is one very long number: gzip data, its fields parted by the byte 255. */
export async function openQr(text) {
  const t = String(text || '').trim(); if (/<\w*(PrintLetterBarcodeData|QDA|QPDB)/i.test(t)) { const a = k => { const m = t.match(new RegExp(`\\b${k}\\s*=\\s*"([^"]*)"`, 'i')); return m ? m[1].replace(/&amp;/g, '&').replace(/&#?\w+;/g, ' ') : ''; }; return person({ name: a('name') || a('n'), dob: a('dob') || a('d'), gender: a('gender') || a('g'), co: a('co') || a('gname'), house: a('house'), street: a('street'), lm: a('lm'), loc: a('loc'), vtc: a('vtc'), po: a('po'), sub: a('subdist'), dist: a('dist'), state: a('state'), pc: a('pc'), last4: (a('uid') || a('u')).replace(/\D/g, '').slice(-4) }); }
  if (!/^\d{400,8000}$/.test(t)) return null;
  let h = BigInt(t).toString(16); if (h.length % 2) h = '0' + h; const b = new Uint8Array(h.length / 2); for (let i = 0; i < b.length; i++) b[i] = parseInt(h.substr(i * 2, 2), 16);
  let raw = null; const { gunzipSync, unzlibSync, inflateSync } = await import('../vendor/fflate.js'); for (const f of [gunzipSync, unzlibSync, inflateSync]) if (f) try { raw = f(b); if (raw && raw.length > 100) break; } catch { raw = null; } if (!raw) return null;
  const F = []; let from = 0; for (let i = 0; i < raw.length && F.length < 19; i++) if (raw[i] === 255) { F.push(new TextDecoder('iso-8859-1').decode(raw.subarray(from, i))); from = i + 1; }
  const o = /^V\d/.test(F[0]) ? 1 : 0; if (F.length < o + 16 || !/^\d{4}/.test(F[o + 1])) return null;
  const [, ref, name, dob, gender, co, dist, lm, house, loc, pc, po, state, street, sub, vtc] = F.slice(o); return person({ last4: ref.slice(0, 4), name, dob, gender, co, dist, lm, house, loc, pc, po, state, street, sub, vtc });
}
/* Looks for the code in a picture. The phone's own reader is used when it has one. */
export async function findQr(canvas, slow) {
  const D = globalThis.BarcodeDetector; if (D) try { if ((await D.getSupportedFormats()).includes('qr_code')) { for (const q of await new D({ formats: ['qr_code'] }).detect(canvas)) { const r = await openQr(q.rawValue); if (r) return r; } } } catch (e) { console.warn('qr', e); }
  if (!slow) return null; const { default: jsQR } = await import('../vendor/jsqr.js'), W = canvas.width, H = canvas.height, big = Math.max(W, H);
  for (const [size, x, y, w, h] of [[Math.min(big, 1600), 0, 0, 1, 1], [1000, 0, 0, 1, 1], [1500, 0.5, 0, 0.5, 1], [1500, 0, 0, 0.5, 1]]) {
    const cw = W * w, ch = H * h, z = size / Math.max(cw, ch), c = document.createElement('canvas'); c.width = Math.round(cw * z); c.height = Math.round(ch * z); const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(canvas, W * x, H * y, cw, ch, 0, 0, c.width, c.height);
    const q = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' }), r = q && (await openQr(q.data)); if (r) return r; await new Promise(k => setTimeout(k));
  }
  return null;
}
