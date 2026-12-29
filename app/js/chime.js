// The sounds of both apps. They are made here, note by note, so there is no sound file to load and they work without internet.
// `ring()` is the notification sound of an open app. When the app is closed, the phone rings with its own sound, or with the tone file made from the same notes (art/store-tone.mp3).
// A phone lets a page make a sound only after it has been touched once, so the first touch gets it ready.
const KEY = 'fm-sound', AC = globalThis.AudioContext || globalThis.webkitAudioContext;
const get = () => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } };
let ctx = null, out = null, touched = false, rest = 0; const rung = new Map();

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
  // One sound for each movement of the characters (MOVES in buddy.js). k: 1 for her, lower for him.
  wave: (c, o, t, k) => [[C6, 0], [E6, 0.1], [G6, 0.2]].forEach(([f, d]) => bell(c, o, f * k, t + d, 0.35, 0.22)),
  cheer: (c, o, t, k) => { [[G5, 0], [G5, 0.12], [G5, 0.24], [C6, 0.36], [E6, 0.36], [G6, 0.36]].forEach(([f, d]) => { tone(c, o, f * k, t + d, d ? 0.4 : 0.1, 0.13, 'triangle'); bell(c, o, f * k, t + d, 0.4, 0.12); }); for (let i = 0; i < 14; i++) noise(c, o, t + 0.4 + i * 0.08 + Math.random() * 0.03, 0.045, 0.3, 1500, 1100, 1.2); },
  dance: (c, o, t, k) => { for (let i = 0; i < 12; i++) { const d = i * 0.3; tone(c, o, 130, t + d, 0.14, 0.45, 'sine', 48); noise(c, o, t + d + 0.15, 0.05, 0.2, 7000, 9000, 1); tone(c, o, [C6, E6, G6, E6, A5, C6, E6, C6, G5, D6, G6, C7][i] * k, t + d, 0.16, 0.13, 'triangle'); tone(c, o, [C6, C6, A5, A5, G5, G5][i >> 1] / 8, t + d, 0.24, 0.25, 'triangle'); } },
  jump: (c, o, t, k) => { tone(c, o, 260 * k, t, 0.22, 0.35, 'sine', 980 * k); tone(c, o, 900 * k, t + 0.42, 0.3, 0.25, 'sine', 240 * k); tone(c, o, 110, t + 0.78, 0.12, 0.4, 'sine', 60); },
  love: (c, o, t, k) => [C6 / 2, E6 / 2, G5, C6, E6, G6, C7].forEach((f, i) => bell(c, o, f * k, t + i * 0.1, 1, 0.17)),
  kiss: (c, o, t, k) => { tone(c, o, 520 * k, t + 0.75, 0.16, 0.3, 'sine', 1500 * k); noise(c, o, t + 0.88, 0.06, 0.6, 3200, 5200, 3); [E6, G6, C7].forEach((f, i) => bell(c, o, f * k, t + 1.05 + i * 0.09, 0.5, 0.14)); },
  cover: (c, o, t, k) => { tone(c, o, 980 * k, t, 0.35, 0.22, 'sine', 330 * k); tone(c, o, 300 * k, t + 0.36, 0.09, 0.25, 'triangle'); },
  peek: (c, o, t, k) => [[E6, 0.9], [G6, 1.06]].forEach(([f, d]) => tone(c, o, f * k, t + d, 0.1, 0.2, 'triangle')),
  thumbs: (c, o, t, k) => { noise(c, o, t, 0.05, 0.4, 2600, 1400, 2); bell(c, o, G5 * k, t + 0.05, 0.4, 0.25); bell(c, o, C6 * k * 1.5, t + 0.17, 0.8, 0.3); },
  twirl: (c, o, t, k) => { noise(c, o, t, 0.55, 0.22, 700, 4200, 1.4); noise(c, o, t + 0.5, 0.5, 0.18, 900, 4800, 1.4); [C6, D6, E6, G6, A5 * 2, C7, D6 * 2, E6 * 2].forEach((f, i) => bell(c, o, f * k, t + i * 0.085, 0.4, 0.11)); },
  flex: (c, o, t, k) => { for (const d of [0, 0.5, 1]) { tone(c, o, 120, t + d, 0.3, 0.6, 'sine', 42); noise(c, o, t + d, 0.12, 0.3, 500, 160, 0.8); } const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; f.connect(o); for (const [n, d, l] of [[C6 / 4, 0.02, 0.3], [C6 / 4, 0.52, 0.3], [G5 / 2, 1.02, 0.8], [C6 / 2, 1.02, 0.8]]) for (const q of [1, 1.006]) tone(c, f, n * k * 2 * q, t + d, l, 0.12, 'sawtooth'); },
  cool: (c, o, t, k) => { const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.5; f.frequency.value = 1100; f.connect(o); [[E6 / 4, 0], [G5 / 2, 0.18], [A5 / 2, 0.36], [G5 / 2, 0.62], [A5 / 2, 0.8], [C6 / 2, 0.98]].forEach(([n, d]) => tone(c, f, n * k * 2, t + d, 0.26, 0.5, 'sawtooth', n * k * 2.02)); for (let i = 0; i < 6; i++) noise(c, o, t + i * 0.18, 0.03, 0.16, 7000, 9000, 1); noise(c, o, t + 1.25, 0.05, 0.4, 4000, 7000, 3); },
  oh: (c, o, t, k) => { tone(c, o, 480 * k, t, 0.2, 0.3, 'sine', 1150 * k); bell(c, o, G6 * k, t + 0.2, 0.4, 0.18); },
  giggle: (c, o, t, k) => { for (let i = 0; i < 7; i++) tone(c, o, (1050 + (i % 2) * 180 - i * 25) * k, t + i * 0.12, 0.09, 0.2, 'triangle', (1300 - i * 30) * k); },
  sad: (c, o, t, k) => [[466, 0], [440, 0.35], [415, 0.7], [392, 1.05]].forEach(([f, d], i) => tone(c, o, f * k, t + d, i === 3 ? 0.8 : 0.3, 0.25, 'triangle', f * k * 0.96)),
  point: (c, o, t, k) => [0, 0.16].forEach(d => bell(c, o, E6 * k, t + d, 0.25, 0.25)),
  // The acts with something in the hands (acts.js), at the pace of the pictures.
  sparkler: (c, o, t, k) => { noise(c, o, t, 3.3, 0.1, 6200, 7600, 0.9); for (let i = 0; i < 34; i++) noise(c, o, t + i * 0.095 + Math.random() * 0.05, 0.03, 0.2 + Math.random() * 0.22, 5200, 8200, 2); [C6, E6, G6, C7, G6, E6].forEach((f, i) => bell(c, o, f * k, t + 0.2 + i * 0.35, 0.5, 0.12)); },
  popper: (c, o, t, k) => { tone(c, o, 300, t + 0.1, 0.36, 0.12, 'sine', 620); tone(c, o, 170, t + 0.48, 0.16, 0.7, 'sine', 60); noise(c, o, t + 0.48, 0.3, 0.6, 2800, 700, 0.7); for (let i = 0; i < 16; i++) noise(c, o, t + 0.75 + i * 0.07, 0.04, 0.09, 6500, 8800, 2); [C6, E6, G6].forEach((f, i) => bell(c, o, f * k, t + 0.62 + i * 0.09, 0.7, 0.2)); },
  balloons: (c, o, t, k) => { tone(c, o, 330 * k, t + 0.4, 1.1, 0.16, 'sine', 990 * k); [G5, C6, D6, E6, G6, E6, D6, C6].forEach((f, i) => bell(c, o, f * k, t + 0.7 + i * 0.32, 0.8, 0.13)); tone(c, o, 700 * k, t + 3.3, 0.5, 0.16, 'sine', 260 * k); },
  chai: (c, o, t, k) => { for (const d of [0.75, 2.65]) { noise(c, o, t + d, 0.5, 0.3, 900, 3000, 5); tone(c, o, 392 * k, t + d + 0.62, 0.42, 0.18, 'triangle', 300 * k); } bell(c, o, G6, t, 0.3, 0.12); },
  parcel: (c, o, t, k) => { for (const d of [0, 1, 2]) { noise(c, o, t + d + 0.05, 0.3, 0.2, 700, 2800, 1.2); tone(c, o, 420 * k, t + d + 0.05, 0.4, 0.12, 'sine', 980 * k); tone(c, o, 140, t + d + 0.92, 0.12, 0.45, 'sine', 70); noise(c, o, t + d + 0.92, 0.06, 0.25, 900, 400, 1); } },
  selfie: (c, o, t, k) => { for (const d of [1.22, 2.1]) { noise(c, o, t + d, 0.035, 0.7, 3800, 2600, 2); noise(c, o, t + d + 0.08, 0.05, 0.6, 2600, 4200, 2); bell(c, o, G6 * k, t + d + 0.14, 0.4, 0.14); } bell(c, o, E6, t + 0.35, 0.12, 0.14); bell(c, o, E6, t + 0.75, 0.12, 0.14); },
  clap: (c, o, t) => { for (let i = 0; i < 7; i++) for (const x of [0, 0.012, 0.022]) noise(c, o, t + 0.28 + i * 0.3 + x, 0.05, i % 2 ? 0.3 : 0.6, 1700, 1100, 1.2); },
  namaste: (c, o, t, k) => { bell(c, o, C6 / 2, t + 0.3, 2.2, 0.3); bell(c, o, G5, t + 0.32, 2, 0.16); [C6, E6].forEach((f, i) => bell(c, o, f * k, t + 1.3 + i * 0.2, 0.9, 0.12)); },
  stretch: (c, o, t, k) => { tone(c, o, 300 * k, t + 0.2, 0.9, 0.24, 'triangle', 640 * k); tone(c, o, 640 * k, t + 1.1, 1.1, 0.24, 'triangle', 210 * k); noise(c, o, t + 1.1, 1, 0.07, 1500, 700, 1); },
  coins: (c, o, t) => { for (let i = 0; i < 13; i++) { const d = 0.35 + i * 0.17; bell(c, o, [A5, D6, E6, G6][i % 4] * 1.5, t + d, 0.35, 0.15); tone(c, o, 3100 + (i % 3) * 420, t + d + 0.04, 0.12, 0.06, 'sine'); } },
  trophy: (c, o, t, k) => { [[G5, 0, 0.16], [G5, 0.18, 0.16], [G5, 0.36, 0.16], [C6, 0.54, 0.5], [A5, 1.08, 0.3], [C6, 1.4, 1.1]].forEach(([f, d, l]) => { for (const q of [0.5, 0.75]) tone(c, o, f * q * (k < 1 ? 0.75 : 1), t + d, l, 0.13, 'sawtooth'); bell(c, o, f, t + d, l, 0.12); }); for (let i = 0; i < 14; i++) noise(c, o, t + 1.5 + i * 0.09, 0.045, 0.25, 1500, 1100, 1.2); },
  kite: (c, o, t, k) => { noise(c, o, t, 3.6, 0.13, 500, 1300, 1.4); noise(c, o, t + 1.2, 1.6, 0.1, 1500, 700, 2); [G5, C6, E6, D6, G6, E6, C6].forEach((f, i) => bell(c, o, f * k, t + 0.2 + i * 0.45, 0.7, 0.11)); },
  cake: (c, o, t, k) => { [[G5, 0], [G5, 0.2], [A5, 0.36], [G5, 0.7], [C6, 1.04], [G5 * 1.26, 1.4]].forEach(([f, d]) => bell(c, o, f * k, t + d, 0.5, 0.2)); noise(c, o, t + 2.35, 0.35, 0.45, 2200, 900, 0.8); [E6, G6, C7].forEach((f, i) => bell(c, o, f * k, t + 2.8 + i * 0.09, 0.5, 0.16)); },
  clip: (c, o, t, k) => { for (let i = 0; i < 3; i++) { for (let j = 0; j < 4; j++) noise(c, o, t + i * 0.8 + j * 0.11, 0.07, 0.12, 3600, 5200, 3); bell(c, o, [C6, E6, G6][i] * k, t + 0.55 + i * 0.8, 0.4, 0.22); } },
  shout: (c, o, t, k) => { for (const d of [0.05, 0.75, 1.45]) { tone(c, o, 392 * k, t + d, 0.2, 0.15, 'square', 420 * k); tone(c, o, 523 * k, t + d + 0.2, 0.34, 0.15, 'square', 540 * k); } },
  land: (c, o, t, k) => { tone(c, o, 1300 * k, t, 0.46, 0.2, 'sine', 260 * k); tone(c, o, 130, t + 0.5, 0.2, 0.7, 'sine', 48); noise(c, o, t + 0.5, 0.16, 0.3, 700, 250, 0.8); tone(c, o, 300 * k, t + 0.62, 0.22, 0.2, 'sine', 800 * k); },
  bubbles: (c, o, t) => { for (let i = 0; i < 10; i++) { tone(c, o, 500 + (i % 4) * 120, t + 0.1 + i * 0.24, 0.12, 0.16, 'sine', 1200 + (i % 3) * 200); if (i > 2) tone(c, o, 1500, t + 0.6 + i * 0.3, 0.05, 0.2, 'sine', 700); } },
  skip: (c, o, t, k) => { for (let i = 0; i < 6; i++) { noise(c, o, t + i * 0.55, 0.26, 0.2, 600, 2200, 1.6); tone(c, o, 150, t + i * 0.55 + 0.24, 0.07, 0.35, 'sine', 80); bell(c, o, [C6, E6, G6, E6, C6, G6][i] * k, t + i * 0.55 + 0.24, 0.3, 0.13); } },
  hoop: (c, o, t, k) => { for (let i = 0; i < 6; i++) { noise(c, o, t + i * 0.56, 0.5, 0.13, i % 2 ? 2600 : 900, i % 2 ? 900 : 2600, 2.5); tone(c, o, 130, t + i * 0.56, 0.12, 0.35, 'sine', 55); tone(c, o, [C6, G6, E6, A5, D6, G6][i] * k, t + i * 0.56 + 0.14, 0.2, 0.12, 'triangle'); } },
  flower: (c, o, t, k) => { [C6 / 2, E6 / 2, G5, C6, E6, G6].forEach((f, i) => bell(c, o, f * k, t + i * 0.07, 1.1, 0.18)); bell(c, o, C7 * k, t + 0.9, 1, 0.12); },
  guitar: (c, o, t) => { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2300; f.connect(o); [[164.8, 0, 0.24], [164.8, 0.25, 0.12], [196, 0.5, 0.24], [220, 0.75, 0.4], [164.8, 1.25, 0.12], [196, 1.5, 0.24], [233, 1.75, 0.12], [220, 2, 0.45], [164.8, 2.5, 0.24], [196, 2.75, 0.24], [220, 3, 0.2], [196, 3.25, 0.2], [164.8, 3.5, 0.5]].forEach(([n, d, l]) => { for (const q of [1, 1.5, 2.004]) tone(c, f, n * q, t + d, l + 0.06, 0.15, q > 1.8 ? 'square' : 'sawtooth'); }); for (let i = 0; i < 8; i++) { tone(c, o, 120, t + i * 0.5, 0.12, 0.4, 'sine', 45); noise(c, o, t + i * 0.5 + 0.25, 0.08, 0.2, 2400, 1500, 0.8); } },
  football: (c, o, t) => { for (let i = 0; i < 4; i++) { tone(c, o, 190, t + i * 0.9, 0.13, 0.6, 'sine', 70); noise(c, o, t + i * 0.9, 0.05, 0.3, 900, 400, 1); noise(c, o, t + i * 0.9 + 0.06, 0.34, 0.07, 600, 1800, 1.4); } },
  skate: (c, o, t) => { for (const d of [0, 1.8]) { noise(c, o, t + d, 0.95, 0.24, 260, 520, 1.2); noise(c, o, t + d + 0.98, 0.05, 0.6, 1600, 900, 2); noise(c, o, t + d + 1.3, 0.09, 0.6, 700, 300, 1); noise(c, o, t + d + 1.34, 0.4, 0.22, 300, 480, 1.2); } },
  lift: (c, o, t, k) => { for (const d of [0, 1.1, 2.2]) { tone(c, o, 150 * k, t + d + 0.08, 0.42, 0.3, 'sawtooth', 235 * k); noise(c, o, t + d + 0.86, 0.09, 0.35, 2600, 1800, 6); tone(c, o, 90, t + d + 0.9, 0.16, 0.5, 'sine', 50); } },
  boxing: (c, o, t) => { for (let i = 0; i < 10; i++) { const d = 0.12 + i * 0.3; noise(c, o, t + d, 0.08, 0.25, 700, 2200, 1.5); tone(c, o, 170, t + d + 0.06, 0.1, 0.55, 'sine', 60); } bell(c, o, A5, t, 0.7, 0.2); },
  moonwalk: (c, o, t) => { for (let i = 0; i < 7; i++) { const d = i * 0.55; tone(c, o, 115, t + d, 0.15, 0.55, 'sine', 46); noise(c, o, t + d + 0.275, 0.1, 0.28, 2000, 1400, 0.8); for (const x of [0, 0.1375, 0.275, 0.4125]) noise(c, o, t + d + x, 0.03, 0.1, 7500, 9500, 1); tone(c, o, [110, 110, 131, 147, 131, 98, 110][i], t + d, 0.22, 0.3, 'triangle'); tone(c, o, [220, 262, 294, 262, 220, 196, 220][i] * 2, t + d + 0.275, 0.12, 0.09, 'square'); } },
  // The poster: the letters shine, and the genie comes out of them.
  magic: (c, o, t) => { [G5, A5, C6, D6, E6, G6, A5 * 2, C7].forEach((f, i) => bell(c, o, f, t + i * 0.07, 0.5, 0.22)); noise(c, o, t + 0.2, 0.9, 0.07, 6000, 9500, 0.8); },
  genie: (c, o, t) => { noise(c, o, t, 1, 0.4, 260, 2600, 0.9); tone(c, o, 110, t, 1, 0.3, 'triangle', 440); [E6 / 2, G6 / 2, C7 / 2].forEach((f, i) => bell(c, o, f, t + 0.55 + i * 0.09, 0.8, 0.2)); },
  // Rocky's motorbike: two short pulls and a long one, and the tyres at the end.
  bike: (c, o, t) => { const g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0.5; f.connect(g).connect(o); [[0, 0.24, 58, 120], [0.24, 0.22, 66, 140], [0.46, 0.75, 70, 190]].forEach(([d, l, a, b]) => { tone(c, f, a, t + d, l + 0.08, 0.7, 'sawtooth', b); tone(c, f, a / 2, t + d, l + 0.08, 0.6, 'square', b / 2); }); noise(c, o, t, 1.1, 0.12, 300, 900, 0.6); noise(c, o, t + 0.7, 0.4, 0.16, 2600, 1500, 5); },
  coin: (c, o, t) => { bell(c, o, A5, t, 0.16, 0.3); bell(c, o, D6 * 1.5, t + 0.07, 0.42, 0.28); },
  girl: (c, o, t) => { [E6, G6, C7].forEach((f, i) => tone(c, o, f * 0.94, t + i * 0.085, 0.11, 0.26, 'sine', f)); },
  boy: (c, o, t) => { tone(c, o, 150, t, 0.13, 0.5, 'triangle', 235); tone(c, o, 205, t + 0.13, 0.2, 0.5, 'triangle', 140); },
  dizzy: (c, o, t) => { for (let i = 0; i < 5; i++) tone(c, o, 620 - i * 60, t + i * 0.14, 0.16, 0.24, 'sine', 450 - i * 40); },
  tap: (c, o, t) => tone(c, o, 640, t, 0.07, 0.2, 'sine', 900),
};
const LEN = { alert: 1.7, hot: 1.4, fest: 3, pop: 3.2, bang: 1.4, string: 1.5, dance: 3.8, love: 1.8, kiss: 1.8, sad: 2, flex: 2, cool: 1.5, cheer: 1.7, twirl: 1.3, peek: 1.3, magic: 1.4, genie: 1.6, bike: 1.4, sparkler: 3.6, popper: 2.2, balloons: 4, chai: 3.8, parcel: 3.2, selfie: 2.8, clap: 2.4, namaste: 2.6, stretch: 2.4, coins: 3, trophy: 3, kite: 3.8, cake: 3.6, clip: 2.8, shout: 2.2, bubbles: 3.6, skip: 3.4, hoop: 3.6, flower: 2, guitar: 4.2, football: 3.4, skate: 3.7, lift: 3.4, boxing: 3.2, moonwalk: 4 };
export const draw = (c, to, name, t = 0, k = 1) => SOUNDS[name](c, to, t, k);

/* ---------- playing them ---------- */
const start = () => { if (!AC) return null; if (!ctx) { ctx = new AC(); const k = ctx.createDynamicsCompressor(); out = ctx.createGain(); out.gain.value = 0.9; out.connect(k).connect(ctx.destination); } return ctx; };
export const sound = { get on() { return get(); }, set(on) { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch {} } };
// The sound rests when nothing needs it, which saves the battery. What was asked first is never cut short by what comes after it.
let until = 0, tune = null; const awake = sec => { until = Math.max(until, performance.now() + (sec + 1.2) * 1000); clearTimeout(rest); rest = setTimeout(() => { if (tune) return awake(5); if (ctx) ctx.suspend().catch(() => {}); }, until - performance.now()); };
export const clock = () => start(); clock.out = () => out;
// Can it sound now? A phone may allow it before the first touch, for an app that is installed. Only trying tells. After a touch a slow phone gets more time, or that touch would be lost.
export async function wakeUp() { try { const c = start(); if (!c) return false; if (c.state !== 'running') await Promise.race([c.resume(), new Promise(r => setTimeout(r, navigator.userActivation && navigator.userActivation.hasBeenActive ? 1500 : 400))]); if (c.state !== 'running') return false; touched = true; awake(4); return true; } catch { return false; } }
// Calls this at the first touch of the page, when the sound was not allowed until then.
const waits = new Set(); export const atTouch = f => { waits.add(f); return () => waits.delete(f); };
// Plays a sound, also a small one of the characters. `always` is for the button that lets someone hear it, `vol` makes it softer.
// The sound of a movement ends when the next movement begins: no guitar goes on while he is already on the skateboard.
let moving = null; export const hushMove = () => { if (!moving) return; const { c, to } = moving; moving = null; try { to.gain.setTargetAtTime(0, c.currentTime, 0.05); setTimeout(() => to.disconnect(), 400); } catch {} };
export async function play(name, always, vol, k, move) {
  if (!SOUNDS[name] || (!always && (!get() || !ready())) || document.hidden) return false;
  try { const c = start(); if (!c) return false; if (c.state !== 'running') await Promise.race([c.resume(), new Promise(r => setTimeout(r, 400))]); if (c.state !== 'running') return false; let to = out; if (vol) { to = c.createGain(); to.gain.value = vol; to.connect(out); } if (move) { hushMove(); moving = { c, to, name }; } draw(c, to, name, c.currentTime + 0.02, k); awake(LEN[name] || 1); return true; } catch (e) { console.warn('sound', e); return false; }
}
// The babble of a character, when the phone has no voice for the language: one short sound for each open mouth. Gives back how to stop it, or nothing when it cannot sound.
// The sound of a movement of a character: higher for her, lower for him.
export const sfx = (kind, move, vol = 0.5) => play(move, false, vol, kind === 'boy' ? 0.67 : 1, true);
export async function chatter(kind, L) {
  if (!get() || !ready() || document.hidden) return null;
  try { const c = start(); if (!c) return null; if (c.state !== 'running') await Promise.race([c.resume(), new Promise(r => setTimeout(r, 400))]); if (c.state !== 'running') return null; const g = c.createGain(), f = c.createBiquadFilter(), t0 = c.currentTime + 0.03, hi = kind === 'girl' ? 430 : 135; g.gain.value = 0.55; f.type = 'lowpass'; f.frequency.value = kind === 'girl' ? 3200 : 1500; f.connect(g).connect(out);
    L.forEach((b, i) => { const p = hi * (1 + 0.16 * Math.sin(i * 1.7) + (i % 5 === 0 ? 0.12 : 0)) * (b.v[1] > 14 ? 1.12 : 1); tone(c, f, p, t0 + b.t, b.len + 0.03, 0.4, kind === 'girl' ? 'triangle' : 'sawtooth', p * (i % 3 ? 1.08 : 0.92)); }); awake(L.length ? L[L.length - 1].t + 1 : 1); return () => { try { g.disconnect(); } catch {} }; } catch (e) { console.warn('sound', e); return null; }
}
export const ready = () => !!AC && (touched || !!(navigator.userActivation && navigator.userActivation.hasBeenActive));
// Can this page ring now? The helper in the background asks this, and lets the phone ring when the answer is no.
export const canRing = () => get() && ready() && !document.hidden;
// The same news can come twice, from the live channel and as an alert. It rings once.
export function ring(key = '', { hot, fest } = {}) {
  const now = Date.now(); for (const [k, at] of rung) if (now - at > 3e5) rung.delete(k); if ((key && rung.has(key)) || (!hot && now - (rung.get('') || 0) < 12000)) { if (key) rung.set(key, now); return true; }
  if (!canRing()) return false; if (key) rung.set(key, now); rung.set('', now); play(fest ? 'fest' : hot ? 'hot' : 'alert'); try { navigator.vibrate && navigator.vibrate(hot ? [180, 90, 180, 90, 180] : [120, 70, 120]); } catch {} return true;
}
// From 10 pm to 7 am only what is urgent rings, when the person chose that.
export const quietNow = (on, d = new Date()) => !!on && (d.getHours() >= 22 || d.getHours() < 7);
if (AC && typeof addEventListener === 'function') for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, () => { if (touched && !waits.size) return; const L = [...waits]; waits.clear(); if (!get()) { touched = true; return; } wakeUp().then(ok => (ok ? setTimeout(() => L.forEach(f => f())) : L.forEach(f => waits.add(f)))); }, { capture: true, passive: true });

/* ---------- the music of the celebration ---------- */
// Two pieces of 8 seconds that go on and on, made here from notes: a music box while the gift is closed, and a party when it is open. It is soft, and softer still while somebody speaks.
const BAR = 60 / 112 * 4, made = {}; let level = null;
const score = (c, o, party) => {
  const ch = [[C6, E6, G6], [G5, D6, G6], [A5, C6, E6], [698.46, C6, A5 * 2]], bass = [C6 / 8, G5 / 8, A5 / 8, 698.46 / 8], q = BAR / 8;
  for (let b = 0; b < 4; b++) for (let i = 0; i < 8; i++) { const t = b * BAR + i * q, n = ch[b][[0, 1, 2, 1, 0, 2, 1, 2][i]]; if (!party) { bell(c, o, n * (i % 4 ? 1 : 2), t, 1, 0.2); if (i === 0) tone(c, o, bass[b] * 4, t, BAR * 0.95, 0.12, 'sine'); continue; }
    if (i % 2 === 0) tone(c, o, 135, t, 0.16, 0.55, 'sine', 46); else noise(c, o, t, 0.05, 0.16, 7500, 9500, 1); if (i % 4 === 2) noise(c, o, t, 0.13, 0.3, 1900, 1200, 0.8); tone(c, o, bass[b] * (i % 2 ? 4 : 2), t, q * 0.9, 0.3, 'triangle'); bell(c, o, n, t, 0.3, 0.13); if (i % 2) for (const f of ch[b]) tone(c, o, f / 2, t, q * 0.5, 0.05, 'sawtooth'); }
  if (party) [[E6, 0, 1], [G6, 1, 1], [A5 * 2, 2, 2], [G6, 4, 1], [E6, 5, 1], [D6, 6, 2], [D6, 8, 1], [E6, 9, 1], [G6, 10, 2], [D6, 12, 3], [C6, 16, 1], [E6, 17, 1], [A5 * 2, 18, 2], [G6, 20, 1], [E6, 21, 1], [C6, 22, 2], [A5, 24, 1], [C6, 25, 1], [E6, 26, 2], [D6, 28, 3]].forEach(([f, i, l]) => { tone(c, o, f, i * q, l * q * 0.95, 0.14, 'triangle'); tone(c, o, f * 1.004, i * q, l * q * 0.95, 0.05, 'square'); });
};
const compose = async party => { const k = party ? 'p' : 'b'; if (!made[k]) made[k] = (async () => { const c = new OfflineAudioContext(1, Math.round(BAR * 4 * 24000), 24000); score(c, c.destination, party); return c.startRendering(); })(); return made[k]; };
// what: 'box', 'party' or nothing. Starts only when the phone lets it sound.
export async function music(what) {
  const old = tune; if (old && old.what === what) return; tune = null; if (old) { const t = ctx.currentTime; old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0, t, 0.25); setTimeout(() => { try { old.s.stop(); } catch {} }, 1200); } if (!what || !get() || document.hidden) return;
  const me = (tune = { what, s: null, g: null }), c = start(); if (!c) return; me.g = c.createGain(); me.g.gain.value = 0; me.s = c.createBufferSource(); try { const b = await compose(what === 'party'); if (tune !== me || c.state !== 'running') { if (tune === me) tune = null; return; } me.s.buffer = b; me.s.loop = true; me.g.connect(out); me.s.connect(me.g); me.s.start(); me.full = what === 'party' ? 0.24 : 0.3; me.g.gain.setTargetAtTime(me.full * (low ? 0.35 : 1), c.currentTime, 0.4); awake(5); } catch (e) { if (tune === me) tune = null; console.warn('sound', e); }
}
// While somebody speaks, the music is softer. `sec`: how long the voice needs the sound.
let low = false; export const duck = (on, sec) => { low = on; if (sec) awake(sec); if (tune && tune.g && tune.full) tune.g.gain.setTargetAtTime(tune.full * (on ? 0.35 : 1), ctx.currentTime, 0.15); };
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => document.hidden && music(null));
