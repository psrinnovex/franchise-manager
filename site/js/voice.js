// The voice of the two characters. The phone itself speaks (speech synthesis of the browser), so it can say every name, needs no sound file, and no name goes to another service from here.
// The mouth follows the words: every letter becomes a shape of the mouth, and the phone's own word marks keep both together.
// A phone without a voice for the language gets a cheerful babble in the pitch of the character, with the same mouth.
import { sound, chatter, active } from './chime.js';

const TAG = ['en-IN', 'hi-IN', 'kn-IN', 'te-IN'], SY = () => globalThis.speechSynthesis, low = s => String(s || '').toLowerCase().replace('_', '-');
const HE = /\bmale\b|ravi|hemant|rishi|prabhat|madhur|gagan|mohan|aaron|daniel|david|mark|george/i, SHE = /female|heera|kalpana|veena|isha|lekha|geeta|soumya|neerja|swara|sapna|shruti|samantha|zira/i;
// The best voice of this phone for the language, of the right kind if there is one. Only voices that are on the phone itself: another one would send the name away. null: the phone does not say. false: it has none.
export function pick(list, l, kind) {
  if (!list || !list.length) return null; list = list.filter(v => v.localService !== false); const t = low(TAG[l]), L = list.filter(v => low(v.lang) === t), M = L.length ? L : list.filter(v => low(v.lang).split('-')[0] === t.split('-')[0]); if (!M.length) return false;
  const mark = v => (kind === 'boy' ? HE : SHE).test(v.name) * 4 - (kind === 'boy' ? SHE : HE).test(v.name) * 2; return [...M].sort((a, b) => mark(b) - mark(a))[0];
}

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

/* ---------- speaking ---------- */
const UNIT = 0.088, KEY = 'fm-pace', learned = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, pace = learned(); let job = null, opened = false, cut = -1e9;   // pace: how fast this phone really speaks, learned from what it said before. opened: this page has spoken. cut: when it was last told to stop
// A voice that did not come, for each language: how often one after another, and until when nobody asks for it again. A slow start of the phone's speech is not the end of it.
let deaf = {}; const failed = (l, never) => { const x = deaf[l] || { n: 0, till: 0 }; x.n++; if (never || x.n > 1) x.till = never ? Infinity : performance.now() + 60000; deaf[l] = x; }, isDeaf = l => !!deaf[l] && performance.now() < deaf[l].till;
const quit = () => { cut = performance.now(); try { SY().cancel(); } catch {} };
export const speaking = () => !!(job && job.on), busy = () => !!job;   // busy: also while the voice is still on its way
const over = (me, said) => { if (job !== me) return; job = null; cancelAnimationFrame(me.raf); clearTimeout(me.late); clearTimeout(me.wait); if (me.pal) { me.pal.mouth(0, 13, 0); me.pal.talk(false); } if (me.done) me.done(said); };
export { active };
export function hush() { const me = job; job = null; if (!me) return; cancelAnimationFrame(me.raf); clearTimeout(me.late); clearTimeout(me.wait); if (me.pal) me.pal.talk(false); if (me.u) quit(); if (me.stop) me.stop(); }
// Moves the mouth from now on. `unit` is how many seconds one beat of length 1 takes.
function lips(me, unit) {
  cancelAnimationFrame(me.raf); me.on = true; me.cap = me.last = null; me.unit = unit; me.tail = Math.min(me.beats.end, 9);   // a voice that is slower than expected: the mouth goes on until it ends
  me.pos = 0; me.from = performance.now(); let o = 0, w = 13, nod = 0, k = 0, was = -1; const B = me.beats.list; if (me.pal) me.pal.talk(true);
  const frame = now => {
    if (job !== me) return; let x = me.pos + (now - me.from) / 1000 / me.unit; if (me.cap != null) x = Math.min(x, me.cap); else if (me.t0 && x > me.beats.end) x = me.beats.end - me.tail + ((x - me.beats.end) % me.tail); while (k < B.length - 1 && B[k + 1].t <= x) k++; while (k > 0 && B[k].t > x) k--;
    const b = B[k], talk = b && x < b.t + b.len ? b.s : SHUT; if (b && b.word && k !== was) nod = 1; was = k; o += (talk[0] - o) * 0.42; w += (talk[1] - w) * 0.42; nod *= 0.9; if (me.pal) me.pal.mouth(o, w, nod); me.raf = requestAnimationFrame(frame);
  };
  me.raf = requestAnimationFrame(frame);
}
// The phone says that it is at this letter now: the mouth goes there too, and waits before the word after it.
function mark(me, at) { const B = me.beats.list, i = B.findIndex(b => b.word && b.at >= at); if (i < 0) return; const next = B.findIndex((b, j) => j > i && b.word), now = performance.now(); if (i > 0 && me.last && B[i].t > me.last.t) { const real = (now - me.last.now) / 1000 / (B[i].t - me.last.t); if (real > UNIT * 0.35 && real < UNIT * 3) me.unit = me.unit * 0.5 + real * 0.5; } me.last = { t: B[i].t, now }; me.pos = B[i].t; me.from = now; me.cap = next < 0 ? null : B[next].t - 0.01; }
// Only the mouth, without a sound: the sound is off, or the phone lets nothing sound before the first touch. If the voice comes after all, it takes the mouth over.
function mime(me) { lips(me, UNIT); me.late = setTimeout(() => { if (job !== me) return; if (me.u) quit(); over(me, false); }, me.beats.end * UNIT * 1000 + 500); }
const tell = (me, yes) => { if (me.told === yes) return; me.told = yes; if (me.heard) me.heard(yes); }, refused = me => { tell(me, false); if (job === me && !me.on) mime(me); };
async function babble(me) {
  me.u = me.stop = null; const u = 0.074, L = me.beats.list.filter(b => b.s[0] > 0.25).slice(0, 60).map(b => ({ t: b.t * u, len: Math.min(0.2, b.len * u), v: b.s }));
  const stop = await chatter(me.kind, L); if (job !== me) return stop && stop(); if (!stop) return refused(me); tell(me, true); me.stop = stop; lips(me, u); me.late = setTimeout(() => over(me, true), me.beats.end * u * 1000 + 250);
}
// Says the text. o: {l: language, kind: 'girl' or 'boy', pal: who moves the mouth, heard(yes): the voice begins, or the phone waits for a touch, done(said: whether it could be heard)}
// It is always tried. Nobody can ask a phone beforehand if it lets this page speak, but it says so when it refuses.
export function speak(text, { l = 0, kind = 'girl', pal, heard, done } = {}) {
  hush(); const said = text.replace(/₹\s?/g, '').replace(/[^\p{L}\p{M}\p{N}\s.,!?।'’-]/gu, ' '), me = (job = { beats: beats(said), pal, kind, heard, done, on: false }); if (document.hidden || !me.beats.list.length) return over(me, false); if (!sound.on) return mime(me);
  const S = SY(), v = S ? pick(S.getVoices(), l, kind) : false, key = `${l}${kind}`; if (!S || v === false || isDeaf(l)) return void babble(me);
  const U = new SpeechSynthesisUtterance(said), fit = v && (kind === 'boy' ? HE : SHE).test(v.name); U.lang = v ? v.lang.replace('_', '-') : TAG[l]; if (v) U.voice = v; U.pitch = kind === 'girl' ? (fit ? 1.45 : 1.65) : fit ? 0.85 : 0.5; U.rate = kind === 'girl' ? 1.05 : 0.98; U.volume = 1; me.u = U;   // kept here, or the browser forgets it while it speaks
  const drop = () => { U.onstart = U.onend = U.onerror = U.onboundary = null; me.u = null; }, none = never => { drop(); quit(); failed(l, never); if (me.on) return; babble(me); };
  U.onstart = () => { if (job !== me || me.t0) return; clearTimeout(me.wait); clearTimeout(me.late); opened = true; delete deaf[l]; me.t0 = performance.now(); tell(me, true); lips(me, UNIT * (pace[key] || 1)); me.late = setTimeout(() => { if (job !== me) return; hush(); if (me.done) me.done(true); }, me.beats.end * UNIT * 3000 + 5000); };
  U.onboundary = e => { if (job === me && me.t0 && (!e.name || e.name === 'word')) mark(me, e.charIndex); };
  U.onend = () => { if (job !== me) return; if (!me.t0) return over(me, false); pace[key] = Math.min(2.2, Math.max(0.5, (performance.now() - me.t0) / 1000 / (me.beats.end * UNIT))); try { localStorage.setItem(KEY, JSON.stringify(pace)); } catch {} over(me, true); };
  U.onerror = e => {
    if (job !== me) return; const stopped = e.error === 'canceled' || e.error === 'interrupted'; if (me.t0) return over(me, true);
    if (e.error === 'not-allowed') { clearTimeout(me.wait); me.u = null; return refused(me); }
    if (stopped) { if (me.again) return; me.again = true; return void setTimeout(() => job === me && !me.t0 && me.u && say(), 250); }   // the phone was still busy with stopping the line before: once more
    clearTimeout(me.wait); none(/^(language|voice)-unavailable$/.test(e.error));
  };
  const say = () => { try { S.resume(); S.speak(U); me.sent = true; } catch { clearTimeout(me.wait); none(); } };
  // The first time a phone gets its voice ready, which takes a moment. If nothing comes after a touch, this line is babbled. Before a touch an iPhone says nothing at all: then the mouth moves, and the voice may still come.
  const wait = ms => { const sure = active(); me.wait = setTimeout(() => { if (job !== me || me.t0) return; if (!active()) refused(me); else if (sure) none(); else wait(2800); }, ms); }; wait(!active() ? 700 : deaf[l] ? 2000 : 3500);
  // A phone that has just been stopped, or still speaks, needs a moment. Otherwise at once: an iPhone wants the first words inside the touch.
  if (S.speaking || S.pending) quit(); if (performance.now() - cut < 40) setTimeout(() => job === me && say(), 40); else say();
}
// Called inside a touch, until the page has spoken once. An iPhone lets a page speak only when it began inside a touch: a line that it swallowed is said again, or a word without a sound opens the voice for the lines that come later.
export function touch() {
  const S = SY(), me = job; if (opened || !S || !sound.on || S.speaking || S.pending || (me && me.u && (!me.sent || me.t0))) return;
  try { let U = me && me.u; if (!U) { U = new SpeechSynthesisUtterance(' '); U.volume = 0; } S.speak(U); } catch {}
}
if (typeof document !== 'undefined') { document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); else for (const l in deaf) if (deaf[l].till !== Infinity) delete deaf[l]; }); try { SY() && SY().getVoices(); } catch {} }

/* ---------- what they call someone ---------- */
// The own name, not the name of the family: "Putha Sri Hari Reddy" is Sri, "S Naveen Rao" is Naveen, "SUSHIL KUMAR SINGH" is Sushil. Written as a name, so that nobody spells it letter by letter.
const FAMILY = new Set('reddy rao naidu raju goud gowda gouda chowdary chowdhary chowdhury choudhary varma verma sharma shetty setty singh chetri chettri chhetri das sahoo sahu sah shah yadav patel patil khan ali ahmed ahamed hussain shaikh sheikh behera nayak naik roy mandal mondal pradhan barman thapa gurung rai tamang gupta mishra jha tiwari pandey nair pillai iyer sarkar ghosh biswas'.split(' '));
const TITLE = new Set('shaik shaikh sheikh sk syed md mohd mohammed mohammad muhammad bibi mr mrs ms kumari'.split(' '));   // said before or between names
export function callName(full) {
  const all = String(full || '').trim().split(/\s+/), low1 = x => x.replace(/\./g, '').toLowerCase(), w = all.filter(x => low1(x).length > 1), own = w.filter(x => !TITLE.has(low1(x))), core = own.length ? own : w, before = w.length > 2 && !(w.length === 3 && FAMILY.has(low1(w[2])));
  const n = (before && core[1]) || core[0] || all[0] || ''; return n === n.toUpperCase() && n.length > 1 ? n[0] + n.slice(1).toLowerCase() : n;
}
