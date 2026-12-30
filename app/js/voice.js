// The voice of the two characters: recordings in four languages (app/voice, made by tools/voices.py), a sweet one for Chinni and a cheerful one for Rocky.
// A line can begin with "Hey Sri!": that is a recording of its own, one for each of many first names, so nothing about a person is in the files or leaves the app.
// The mouth is moved by the sound itself: how loud it is at this moment is how far it opens, and the letters give its shape. Without a recording they babble, with the same mouth.
import { sound, chatter, wakeUp, clock, duck } from './chime.js';
import { NAMES } from './names.js';

/* ---------- what the mouth does ---------- */
// A shape is [how open, half its width]. Vowels are long, lips close for m, b and p.
const A = [1, 14], E = [0.55, 16], I = [0.42, 17], O = [0.8, 9], U = [0.42, 7], SHUT = [0, 13], F = [0.14, 14], C = [0.24, 14];
const LATIN = { a: A, e: E, i: I, y: I, o: O, u: U, w: U, m: SHUT, b: SHUT, p: SHUT, f: F, v: F };
// Devanagari, Telugu and Kannada have their letters in the same order, each from its own start.
const VOW = o => ([5, 6].includes(o) ? A : [7, 8].includes(o) ? I : [9, 10].includes(o) ? U : o >= 14 && o <= 16 ? E : o >= 17 && o <= 20 ? O : null), SIGN = o => (o === 0x3e ? A : o === 0x3f || o === 0x40 ? I : o === 0x41 || o === 0x42 ? U : o >= 0x46 && o <= 0x48 ? E : o >= 0x4a && o <= 0x4c ? O : null);
export function beats(text) {
  const out = []; let t = 0; const add = (s, len, at, word) => { out.push({ t, len, s, at, word: !!word }); t += len; }; let fresh = true; const S = [...text]; let at = 0;
  for (let i = 0; i < S.length; i++) {
    const ch = S[i], p = ch.codePointAt(0), base = p >= 0x900 && p < 0x980 ? 0x900 : p >= 0xc00 && p < 0xc80 ? 0xc00 : p >= 0xc80 && p < 0xd00 ? 0xc80 : 0, here = at; at += ch.length;
    if (/[.!?।]/.test(ch) && !base) { if (out.length && !out[out.length - 1].rest) { add(SHUT, 3.4, here); out[out.length - 1].rest = true; } fresh = true; continue; }
    if (/,/.test(ch)) { add(SHUT, 1.8, here); fresh = true; continue; } if (/[\s-]/.test(ch)) { fresh = true; continue; }
    if (base) { const o = p - base, v = VOW(o), sg = SIGN(o); if (v) { add(v, 1.3, here, fresh); fresh = false; } else if (sg) { if (out.length) { const last = out[out.length - 1]; if (last.own) { last.s = sg; last.own = false; } } } else if (o === 0x4d) { const last = out[out.length - 1]; if (last && last.own) { out.pop(); t = last.t; } } else if (o >= 0x15 && o <= 0x39) { add(o >= 0x2a && o <= 0x2e ? SHUT : o === 0x35 ? F : C, 0.6, here, fresh); fresh = false; add(A, 1.1, here); out[out.length - 1].own = true; } continue; }
    const c = ch.toLowerCase(); if (/\d/.test(c)) { add(C, 0.6, here, fresh); add(E, 1.2, here); add(SHUT, 0.5, here); fresh = false; continue; } if (!/[a-z]/.test(c)) continue; const s = LATIN[c] || C, vowel = 'aeiouy'.includes(c); if (vowel && out.length && !fresh && 'aeiou'.includes((S[i - 1] || '').toLowerCase())) { out[out.length - 1].len += 0.5; t += 0.5; continue; } add(s, vowel ? 1.2 : 0.62, here, fresh); fresh = false;
  }
  return { list: out, end: t };
}
// How open the mouth is in each 1/40 second of a recording, from 0 to 1, and how much of it was heard until then.
const STEP = 1 / 40;
export function curve(d, rate) {
  const n = Math.max(1, Math.ceil(d.length / rate / STEP)), k = rate * STEP, L = []; let top = 0; for (let i = 0; i < n; i++) { let s = 0, m = 0; for (let j = Math.floor(i * k); j < Math.min(d.length, (i + 1) * k); j += 3) { s += d[j] * d[j]; m++; } const v = Math.sqrt(s / (m || 1)); L.push(v); top = Math.max(top, v); }
  const open = L.map(v => { const x = v / (top || 1); return x < 0.07 ? 0 : Math.min(1, 0.16 + x * 1.05); }); let sum = 0; const heard = open.map(x => (sum += x)); return { open, heard: heard.map(x => x / (sum || 1)) };
}

/* ---------- the recordings ---------- */
const HEY = /^(?:Hey|अरे|ಹೇ|హేయ్) ([^!]+)!\s*/, slug = s => s.toLowerCase().replace(/[^a-z]/g, '');
// A short number for a line, the same as in tools/voices.py: the name of its file.
export const mark = s => { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(s)) h = Math.imul(h ^ b, 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
// A line can be said as several recordings, one after the other, joined by the mark `SEP` (say-words.js: the pieces of a
// sentence and the words of a number). Each piece has its own recording, named by its words.
export const SEP = '\u0001';
export const parts = (text, l, kind) => {
  const m = text.match(HEY), rest = m ? text.slice(m[0].length) : text;
  const out = m ? [{ text: m[0].trim(), urls: [...(NAMES.has(slug(m[1])) ? [`voice/n/${kind}-${slug(m[1])}.mp3`] : []), `voice/hey-${kind}.mp3`] }] : [];
  for (const piece of rest.split(SEP)) { const t = piece.trim(); if (t) out.push({ text: t, urls: [`voice/${mark(`${kind}|${l}|${t}`)}.mp3`] }); }
  return out;
};
// Every clip is cut to the words (no silence before and after) and brought to the same loudness, so that a sentence said
// in pieces sounds like one sentence and as loud as the lines of the screens: one voice, the voice of the opening.
const LOUD = 0.12;
function level(b) {
  const d = b.getChannelData(0), sr = b.sampleRate, thr = 0.01; let a = 0, z = d.length - 1;
  while (a < z && Math.abs(d[a]) < thr) a++;
  while (z > a && Math.abs(d[z]) < thr) z--;
  a = Math.max(0, a - Math.round(sr * 0.008)); z = Math.min(d.length, z + Math.round(sr * 0.02));
  if (z - a < 400) { a = 0; z = d.length; }
  const n = z - a; let sum = 0, k = 0; for (let i = a; i < z; i += 3) { sum += d[i] * d[i]; k++; }
  const rms = Math.sqrt(sum / (k || 1)), gain = Math.min(2.6, Math.max(0.4, LOUD / (rms || LOUD)));
  return { a, z, gain, dur: n / sr, ...curve(d.subarray(a, z), sr) };
}
const got = new Map(), load = url => { if (!got.has(url)) got.set(url, fetch(url).then(r => (r.ok && !/html/.test(r.headers.get('content-type')) ? r.arrayBuffer() : null)).then(async a => { const c = a && clock(); if (!c) return null; const b = await c.decodeAudioData(a); return { b, ...level(b) }; }).then(x => x || (got.delete(url), null), () => { got.delete(url); return null; })); return got.get(url); };
const first = async urls => { for (const u of urls) { const x = await load(u); if (x) return x; } return null; }, soon = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
// Gets lines ready before they are said.
export const prepare = (lines, l, kind) => { if (sound.on && clock()) for (const t of lines) for (const p of parts(t, l, kind)) first(p.urls); };

/* ---------- speaking ---------- */
const UNIT = 0.088; let job = null; export const speaking = () => !!(job && job.on);
const over = (me, said) => { if (job !== me) return; job = null; cancelAnimationFrame(me.raf); clearTimeout(me.late); duck(false); if (me.pal) { me.pal.mouth(0, 13, 0); me.pal.talk(false); } if (me.done) me.done(said); };
export function hush() { const me = job; job = null; if (!me) return; cancelAnimationFrame(me.raf); clearTimeout(me.late); duck(false); if (me.pal) me.pal.talk(false); if (me.stop) me.stop(); }
// `where(now)` gives [how open or null, which place in the beats] for this moment.
function lips(me, where) {
  me.on = true; let o = 0, w = 13, nod = 0, k = 0, was = -1; const B = me.beats.list; if (me.pal) me.pal.talk(true);
  const frame = () => { if (job !== me) return; const [loud, x] = where(); while (k < B.length - 1 && B[k + 1].t <= x) k++; while (k > 0 && B[k].t > x) k--; const b = B[k], s = b && x < b.t + b.len ? b.s : SHUT, open = loud == null ? s[0] : loud * (s === SHUT ? 0.35 : 0.45 + s[0] * 0.55); if (b && b.word && k !== was) nod = 1; was = k; o += (open - o) * 0.55; w += (s[1] - w) * 0.4; nod *= 0.9; if (me.pal) me.pal.mouth(o < 0.03 ? 0 : o, w, nod); me.raf = requestAnimationFrame(frame); };
  me.raf = requestAnimationFrame(frame);
}
// Only the mouth, without a sound: the sound is off, or the phone lets nothing sound before the first touch.
function mime(me) { const t0 = performance.now(); lips(me, () => [null, (performance.now() - t0) / 1000 / UNIT]); me.late = setTimeout(() => over(me, false), me.beats.end * UNIT * 1000 + 500); }
async function babble(me) {
  const u = 0.074, stop = await chatter(me.kind, me.beats.list.filter(b => b.s[0] > 0.25).slice(0, 60).map(b => ({ t: b.t * u, len: Math.min(0.2, b.len * u), v: b.s }))); if (job !== me) return stop && stop(); if (!stop) return mime(me);
  const t0 = performance.now(); me.stop = stop; lips(me, () => [null, (performance.now() - t0) / 1000 / u]); me.late = setTimeout(() => over(me, true), me.beats.end * u * 1000 + 250);
}
// Says the text. o: {l: language, kind: 'girl' or 'boy', pal: who moves the mouth, done(said: whether it could be heard)}
export async function speak(text, { l = 0, kind = 'girl', pal, done } = {}) {
  hush(); const me = (job = { beats: beats(text), pal, kind, done, on: false }); if (document.hidden || !me.beats.list.length) return over(me, false); if (!sound.on || !(await wakeUp())) return job === me && mime(me); if (job !== me) return;
  const P = parts(text, l, kind), R = await Promise.all(P.map(p => soon(first(p.urls), 2600))); if (job !== me) return; const c = clock(); if (!R.length || !R[R.length - 1] || !c) return babble(me);
  // One after the other, on the clock of the sound. The picture waits as long as the loudspeaker does.
  let at = c.currentTime + 0.04; const L = [], bs = P.map(p => beats(p.text)); let off = 0; me.beats = { list: [], end: 0 }; duck(true, R.reduce((s, r) => s + (r ? r.dur : 0), 1));
  R.forEach((r, i) => { if (r) { const s = c.createBufferSource(), g = c.createGain(); g.gain.value = 1.15 * r.gain; s.buffer = r.b; s.connect(g).connect(clock.out()); s.start(at, r.a / r.b.sampleRate, r.dur); L.push({ s, r, at, off, end: bs[i].end }); at += r.dur + (i < R.length - 1 ? 0.035 : 0); } me.beats.list.push(...bs[i].list.map(b => ({ ...b, t: b.t + off }))); off += bs[i].end; }); me.beats.end = off;
  me.stop = () => L.forEach(x => { try { x.s.stop(); } catch {} }); const late = Math.min(0.25, c.outputLatency || c.baseLatency || 0);
  lips(me, () => { const t = c.currentTime - late, x = L.findLast(q => t >= q.at) || L[0], i = Math.floor((t - x.at) / STEP); return i < 0 || i >= x.r.open.length ? [0, x.off + (i < 0 ? 0 : x.end)] : [x.r.open[i], x.off + x.r.heard[i] * x.end * 0.999]; });
  me.late = setTimeout(() => over(me, true), (at - c.currentTime + late) * 1000 + 60);
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => document.hidden && hush());

/* ---------- what they call someone ---------- */
// The own name, not the name of the family: "Putha Sri Hari Reddy" is Sri, "S Naveen Rao" is Naveen, "SUSHIL KUMAR SINGH" is Sushil. Written as a name, so that nobody spells it letter by letter.
const FAMILY = new Set('reddy rao naidu raju goud gowda gouda chowdary chowdhary chowdhury choudhary varma verma sharma shetty setty singh chetri chettri chhetri das sahoo sahu sah shah yadav patel patil khan ali ahmed ahamed hussain shaikh sheikh behera nayak naik roy mandal mondal pradhan barman thapa gurung rai tamang gupta mishra jha tiwari pandey nair pillai iyer sarkar ghosh biswas'.split(' '));
const TITLE = new Set('shaik shaikh sheikh sk syed md mohd mohammed mohammad muhammad bibi mr mrs ms kumari'.split(' '));   // said before or between names
// Whether these words have a recording (tools/voices-sarvam.py), so the character can say them aloud instead of only moving its lips.
// A line with a number or a name in it has none: it is shown, not said.
export async function recorded(text, l = 0, kind = 'girl') {
  if (!text || !clock()) return false;
  const P = parts(text, l, kind); if (!P.length) return false;
  // All the pieces at once, and a slow phone is given time: a piece that comes late is better than another voice.
  const R = await Promise.all(P.map(p => soon(first(p.urls), 4000)));
  return R.every(Boolean);
}
export function callName(full) {
  const all = String(full || '').trim().split(/\s+/), low1 = x => x.replace(/\./g, '').toLowerCase(), w = all.filter(x => low1(x).length > 1), own = w.filter(x => !TITLE.has(low1(x))), core = own.length ? own : w, before = w.length > 2 && !(w.length === 3 && FAMILY.has(low1(w[2])));
  // Many write the name of the family first. The one that is known as a first name is taken then.
  const known = x => NAMES.has(slug(x)) && !FAMILY.has(low1(x)), one = (before && core[1]) || core[0] || all[0] || '', n = known(one) ? one : core.find(known) || one; return n === n.toUpperCase() && n.length > 1 ? n[0] + n.slice(1).toLowerCase() : n;
}
