// The sounds of both apps. They are made here, note by note, so there is no sound file to load and they work without internet.
// `ring()` is the notification sound of an open app. When the app is closed, the phone rings with its own sound, or with the tone file made from the same notes (art/store-tone.mp3).
// Most phones let a page make a sound only after it has been touched once. So a sound is tried, and when the phone refuses, the first touch gets it ready.
const KEY = 'fm-sound', AC = globalThis.AudioContext || globalThis.webkitAudioContext;
const get = () => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } };
let ctx = null, out = null, touched = false, denied = false, rest = 0, until = 0; const rung = new Map();

/* ---------- the instruments ---------- */
const env = (g, t, vol, len, up = 0.004) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + up); g.gain.exponentialRampToValueAtTime(0.0001, t + len); };
const tone = (c, to, f, t, len, vol, type = 'sine', f2 = 0) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len * 0.9); env(g, t, vol, len); o.connect(g).connect(to); o.start(t); o.stop(t + len + 0.02); };
// A small bell: one clear note with two higher ones that fade sooner.
const bell = (c, to, f, t, len = 0.9, vol = 0.5) => { tone(c, to, f, t, len, vol); tone(c, to, f * 2, t, len * 0.55, vol * 0.42); tone(c, to, f * 3.01, t, len * 0.28, vol * 0.2); };
const noise = (c, to, t, len, vol, from, till, q = 1) => { const n = Math.ceil(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(till, t + len); env(g, t, vol, len, 0.008); s.connect(f).connect(g).connect(to); s.start(t); };

/* ---------- the sounds: what each one plays, from the moment t ---------- */
const G5 = 783.99, A5 = 880, C6 = 1046.5, D6 = 1174.66, E6 = 1318.51, G6 = 1567.98, C7 = 2093;
const SOUNDS = {
  // Four quick notes upwards, the last one stays: clear in a loud store, and not shrill.
  alert: (c, o, t) => { [[G5, 0, 0.5], [C6, 0.11, 0.5], [E6, 0.22, 0.6], [G6, 0.36, 1.3]].forEach(([f, d, l]) => bell(c, o, f, t + d, l, 0.5)); tone(c, o, C6 / 2, t + 0.36, 0.7, 0.16, 'triangle'); },
  // Urgent: two pairs, twice.
  hot: (c, o, t) => { for (const d of [0, 0.62]) for (const [f, x] of [[E6, 0], [C6, 0.13], [E6, 0.26], [C6, 0.39]]) bell(c, o, f, t + d + x, 0.34, 0.55); },
  // The celebration: a run upwards, then a chord with small bells above it.
  fest: (c, o, t) => { [G5 / 2, C6 / 2, E6 / 2, G5, C6, E6].forEach((f, i) => bell(c, o, f, t + i * 0.085, 0.5, 0.36)); for (const f of [C6 / 2, G5, C6, E6]) bell(c, o, f, t + 0.6, 2, 0.26); [G6, C7, E6, D6, G6, C7].forEach((f, i) => bell(c, o, f, t + 0.84 + i * 0.13, 0.5, 0.15)); noise(c, o, t + 0.55, 1.1, 0.1, 5200, 9000, 0.7); },
  shake: (c, o, t) => { for (let i = 0; i < 4; i++) noise(c, o, t + i * 0.075, 0.07, 0.95, 1900 + i * 220, 2600, 2); },
  pop: (c, o, t) => { tone(c, o, 190, t, 0.17, 0.7, 'sine', 760); noise(c, o, t, 0.28, 0.45, 2600, 700, 0.8); SOUNDS.fest(c, o, t + 0.13); },
  boom: (c, o, t) => { tone(c, o, 130, t, 0.35, 0.3, 'sine', 44); noise(c, o, t + 0.02, 0.6, 0.13, 3200, 900, 0.6); },
  // Fireworks: a rocket goes up, a big one far away, and a string of crackers on the road.
  rise: (c, o, t) => { tone(c, o, 620, t, 0.6, 0.09, 'sine', 1900); noise(c, o, t, 0.6, 0.05, 1800, 5200, 1.500); },
  bang: (c, o, t) => { tone(c, o, 95, t, 0.6, 0.6, 'sine', 32); noise(c, o, t, 0.9, 0.3, 1500, 260, 0.5); for (let i = 0; i < 9; i++) noise(c, o, t + 0.28 + Math.random() * 0.7, 0.03, 0.14, 5200, 7600, 1); },
  string: (c, o, t) => { for (let i = 0; i < 15; i++) noise(c, o, t + i * 0.085 + Math.random() * 0.03, 0.055, 0.4 + Math.random() * 0.3, 2400, 900, 0.7); },
  // The poster: the letters shine, and the genie comes out of them.
  magic: (c, o, t) => { [G5, A5, C6, D6, E6, G6, A5 * 2, C7].forEach((f, i) => bell(c, o, f, t + i * 0.07, 0.5, 0.22)); noise(c, o, t + 0.2, 0.9, 0.07, 6000, 9500, 0.8); },
  genie: (c, o, t) => { noise(c, o, t, 1, 0.4, 260, 2600, 0.9); tone(c, o, 110, t, 1, 0.3, 'triangle', 440); [E6 / 2, G6 / 2, C7 / 2].forEach((f, i) => bell(c, o, f, t + 0.55 + i * 0.09, 0.8, 0.2)); },
  coin: (c, o, t) => { bell(c, o, A5, t, 0.16, 0.3); bell(c, o, D6 * 1.5, t + 0.07, 0.42, 0.28); },
  girl: (c, o, t) => { [E6, G6, C7].forEach((f, i) => tone(c, o, f * 0.94, t + i * 0.085, 0.11, 0.26, 'sine', f)); },
  boy: (c, o, t) => { tone(c, o, 150, t, 0.13, 0.5, 'triangle', 235); tone(c, o, 205, t + 0.13, 0.2, 0.5, 'triangle', 140); },
  dizzy: (c, o, t) => { for (let i = 0; i < 5; i++) tone(c, o, 620 - i * 60, t + i * 0.14, 0.16, 0.24, 'sine', 450 - i * 40); },
  tap: (c, o, t) => tone(c, o, 640, t, 0.07, 0.2, 'sine', 900),
};
const LEN = { alert: 1.7, hot: 1.4, fest: 3, pop: 3.2, bang: 1.4, string: 1.5 };
export const draw = (c, to, name, t = 0) => SOUNDS[name](c, to, t);

/* ---------- playing them ---------- */
const start = () => { if (!AC) return null; if (!ctx) { ctx = new AC(); const k = ctx.createDynamicsCompressor(); out = ctx.createGain(); out.gain.value = 0.9; out.connect(k).connect(ctx.destination); } return ctx; };
// The sound goes to sleep when the last thing that plays is over. A short sound never ends a longer one.
const sleep = sec => { const t = performance.now(); until = Math.max(until, t + sec * 1000); clearTimeout(rest); rest = setTimeout(() => ctx && ctx.suspend().catch(() => {}), until - t); };
// Was the page touched, in the eyes of the browser? Only then it is sure that a sound may play.
export const active = () => (navigator.userActivation ? navigator.userActivation.hasBeenActive : touched);
// Gets the sound running, or gives nothing. A page that nobody touched tries it once: some phones allow it, for example when the app was added to the home screen.
async function wake() { if (denied && !active()) return null; const c = start(); if (!c) return null; if (c.state !== 'running') await Promise.race([c.resume(), new Promise(r => setTimeout(r, active() ? 900 : 400))]); if (c.state === 'running') return c; denied = !active(); return null; }
export const sound = { get on() { return get(); }, set(on) { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch {} } };
// Plays a sound, also a small one of the characters. `always` is for the button that lets someone hear it, `vol` makes it softer.
export async function play(name, always, vol) {
  if (!SOUNDS[name] || (!always && !get()) || document.hidden) return false;
  try { const c = await wake(); if (!c) return false; let to = out; if (vol) { to = c.createGain(); to.gain.value = vol; to.connect(out); } draw(c, to, name, c.currentTime + 0.02); sleep((LEN[name] || 1) + 1.5); return true; } catch (e) { console.warn('sound', e); return false; }
}
// The babble of a character, when the phone has no voice for the language: one short sound for each open mouth. Gives back how to stop it, or nothing when it cannot sound.
export async function chatter(kind, L) {
  if (!get() || document.hidden) return null;
  try { const c = await wake(); if (!c) return null; const g = c.createGain(), f = c.createBiquadFilter(), t0 = c.currentTime + 0.03, hi = kind === 'girl' ? 430 : 135; g.gain.value = 0.55; f.type = 'lowpass'; f.frequency.value = kind === 'girl' ? 3200 : 1500; f.connect(g).connect(out);
    L.forEach((b, i) => { const p = hi * (1 + 0.16 * Math.sin(i * 1.7) + (i % 5 === 0 ? 0.12 : 0)) * (b.v[1] > 14 ? 1.12 : 1); tone(c, f, p, t0 + b.t, b.len + 0.03, 0.4, kind === 'girl' ? 'triangle' : 'sawtooth', p * (i % 3 ? 1.08 : 0.92)); }); sleep((L.length ? L[L.length - 1].t + 1 : 1) + 2.5); return () => { try { g.disconnect(); } catch {} }; } catch (e) { console.warn('sound', e); return null; }
}
export const ready = () => !!AC && active();
// Can this page ring now? The helper in the background asks this, and lets the phone ring when the answer is no.
export const canRing = () => get() && ready() && !document.hidden;
// The same news can come twice, from the live channel and as an alert. It rings once.
export function ring(key = '', { hot, fest } = {}) {
  const now = Date.now(); for (const [k, at] of rung) if (now - at > 3e5) rung.delete(k); if ((key && rung.has(key)) || (!hot && now - (rung.get('') || 0) < 12000)) { if (key) rung.set(key, now); return true; }
  if (!canRing()) return false; if (key) rung.set(key, now); rung.set('', now); play(fest ? 'fest' : hot ? 'hot' : 'alert'); try { navigator.vibrate && navigator.vibrate(hot ? [180, 90, 180, 90, 180] : [120, 70, 120]); } catch {} return true;
}
// From 10 pm to 7 am only what is urgent rings, when the person chose that.
export const quietNow = (on, d = new Date()) => !!on && (d.getHours() >= 22 || d.getHours() < 7);
// Until the sound has run once, every touch gets it ready again: a phone does not count each of them, for example not the one that scrolls.
let warm = false; if (typeof addEventListener === 'function') for (const e of ['pointerup', 'keydown', 'touchend', 'click']) addEventListener(e, () => { touched = true; if (warm || !AC || !get() || !active()) return; try { const c = start(); c.resume().then(() => { warm = true; sleep(1.2); }, () => {}); } catch {} }, { capture: true, passive: true });
