// The New Year bonus: the message of the owner as a celebration, with a character who brings it as a gift.
// A message is a celebration when it has `fest: {k: 'ny', y: the new year, until: the last day it is shown, rows: [{w, t, a}], note}`. w is what the money is for:
// 'nt', 's3' and 's5' are the bonuses that Zepto pays (fest-zepto.js). The others come from the owner: 'd31' work on 31 December, 'd1' work on 1 January, 'both' an extra for both days, 'all' everyone, '' the owner's own words in t.
// Nothing here adds them to a salary.
import { bring, PALS } from './buddy.js';
import { play, sound, sfx, music, canRing, wakeUp, atTouch } from './chime.js';
import { speak, hush, speaking, prepare } from './voice.js';
import { fw, answer } from './fest-words.js';
import { genie, genieOpen, genieTap, genieShut, letters, LAMP } from './genie.js';
import { LANGS, tr } from './lang.js';
import { ZNY, KINDS, kindOf, nightNow } from './fest-zepto.js';

// Only what this app knows: a year, and rows of a known kind. Everything else in a message is a person's own text, and is written as text.
const ROWS = ['', ...KINDS.flatMap(k => ZNY[k].rows.map(r => r.w)), 'd31', 'd1', 'both', 'all'];
export const isFest = n => !!(n && n.fest && n.fest.k === 'ny' && Number.isInteger(n.fest.y) && Array.isArray(n.fest.rows) && n.fest.rows.every(r => r && ROWS.includes(r.w || '') && typeof r.a === 'number'));
export const festOn = (n, today) => isFest(n) && today <= (n.fest.until || '');
const PAL = 'fm-pal', AWAY = 'fm-pal-away', get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
// Who celebrates: the one the person chose on this phone, or by what their record says. Nobody guesses it from a name: without a record the person is asked.
export const palOf = sex => { const p = get(PAL); return PALS[p] ? p : { F: 'girl', M: 'boy' }[sex] || ''; };
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const inr = n => '₹' + Math.round(n || 0).toLocaleString('en-IN'), html = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rowsOf = n => n.fest.rows.filter(r => r.a > 0), rowName = (l, r) => (r.w ? fw(l, r.w) : html(r.t)), rowShort = (l, r) => (r.w === 'd31' ? fw(l, 's31') : r.w === 'd1' ? fw(l, 's1') : r.w === 'both' ? fw(l, 'sboth') : kindOf(r.w) ? fw(l, `s${r.w}`) : r.w ? fw(l, r.w) : html(r.t));
const SND = { on: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/></svg>', off: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/></svg>', x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' };

/* ---------- the card on the first screen ---------- */
// How long it is until 9 PM on 31 December. It goes on counting while it is on the screen.
const clock = (l, rows) => { const x = nightNow(rows); return x ? fw(l, x[0], x[1]) : ''; }, tick = (l, rows) => { const s = clock(l, rows); return s ? `<span class="fcw" data-fw="${l}|${rows.some(r => r.w === 'nt') ? 'nt' : 's3'}">${s}</span>` : ''; };
if (typeof document !== 'undefined') setInterval(() => { for (const e of document.querySelectorAll('[data-fw]')) { const [l, w] = e.dataset.fw.split('|'), s = clock(Number(l), [{ w }]); if (e.textContent !== s) { e.textContent = s; e.hidden = !s; } } }, 20000);
export const festCard = (n, { l, opened, sex, act }) => { const p = palOf(sex), R = rowsOf(n); return `<section class="fcs"><button class="fcard${opened ? ' got' : ''}" ${act}><span class="fcp" data-pal="${p || 'girl'}" data-rest="${opened ? 'idle' : 'hold'}" aria-hidden="true"></span><span class="fct"><b>${fw(l, opened ? 'got' : 'cardh')}</b>${tick(l, R)}${opened ? `<span class="fcr">${R.slice(0, 4).map(r => `<span>${rowShort(l, r)}<strong>${inr(r.a)}</strong></span>`).join('')}</span>` : `<small>${p ? fw(l, 'cardx', { p: fw(l, p) }) : fw(l, 'cardw')}</small>`}</span></button></section>`; };
// The character of the card moves too. The card is drawn again and again, so the old ones are stopped.
let small = []; export function fillPals(root) { small = small.filter(p => p.svg.isConnected || (p.stop(), false)); for (const e of root.querySelectorAll('.fcp:empty')) small.push(bring(e, e.dataset.pal, { rest: e.dataset.rest, eyes: false })); }

/* ---------- the sky and the road: fireworks, stars and paper ---------- */
// A few small ones while the gift is closed. When it opens, the big ones: in the sky, and on the road flower pots, wheels and strings of crackers.
const COL = ['#ffd21e', '#ff5aa5', '#6ff0ff', '#9dff8a', '#ff8a3c', '#c79bff', '#ffffff'], GLOW = {}, any = L => L[Math.floor(Math.random() * L.length)];
const glow = c => GLOW[c] || (GLOW[c] = (() => { const e = document.createElement('canvas'), x = e.getContext('2d'); e.width = e.height = 32; const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(0.2, c); g.addColorStop(0.5, `${c}55`); g.addColorStop(1, `${c}00`); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return e; })());
// The shapes of a firework: for each spark [angle, speed from 0 to 1].
const SHAPES = {
  ball: n => Array.from({ length: n }, (_, i) => [i * 2.4, Math.sqrt((i + 1) / n)]), ring: n => Array.from({ length: n }, (_, i) => [(i / n) * 6.283, i % 4 ? 1 : 0.45]), willow: n => Array.from({ length: n }, (_, i) => [i * 2.4, 0.25 + 0.75 * Math.sqrt((i + 1) / n)]), palm: n => Array.from({ length: n }, (_, i) => [((i % 9) / 9) * 6.283 - 1.57, 0.35 + 0.65 * (Math.floor(i / 9) / Math.ceil(n / 9))]),
  heart: n => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283, x = 16 * Math.sin(a) ** 3, y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)); return [Math.atan2(y, x), Math.hypot(x, y) / 16]; }), star: n => Array.from({ length: n }, (_, i) => { const u = (i / n) * 10, k = Math.floor(u), f = u - k, r = q => (q % 2 ? 0.42 : 1), P = q => [Math.sin((q * Math.PI) / 5) * r(q), -Math.cos((q * Math.PI) / 5) * r(q)], [a, b] = P(k), [c, d] = P(k + 1), x = a + (c - a) * f, y = b + (d - b) * f; return [Math.atan2(y, x), Math.hypot(x, y)]; }),
};
function sky(back, road, front) {
  const B = back.getContext('2d'), G = road.getContext('2d'), Fr = front.getContext('2d'), quietly = still(); let w = 0, h = 0, gh = 0, base = 0, P = [], D = [], born = [], R = [], Q = [], E = [], raf = 0, last = 0, next = 0, nextG = 900, hot = false, peak = 0, slow = 16, q = 1, banged = 0, over = false;
  const stars = Array.from({ length: 60 }, () => [Math.random(), Math.random() * 0.62, 0.5 + Math.random() * 1.300, Math.random() * 6]);
  const size = () => { w = back.clientWidth; h = back.clientHeight; gh = road.clientHeight; base = gh - 42 * Math.max(w / 400, Math.min(h * 0.34, 250) / 190) * 0.62; for (const [c, m] of [[back, 1.5], [road, 1.5], [front, 2]]) { const k = Math.min(m, devicePixelRatio || 1); c.width = c.clientWidth * k; c.height = c.clientHeight * k; c.getContext('2d').setTransform(k, 0, 0, k, 0, 0); } if (quietly) frame(0); };
  // While the character speaks, the fireworks are softer.
  const noise = (name, vol) => { const t = performance.now(); if (quietly || t - banged < (hot ? 380 : 200)) return; banged = t; play(name, false, vol * (speaking() ? 0.3 : 1)); };
  const burst = (x, y, big = hot, kind = any(big ? ['ball', 'ball', 'willow', 'palm', 'ring', 'heart', 'star'] : ['ball', 'ring', 'heart', 'star'])) => {
    const room = (hot ? 950 : 300) * q - P.length; if (room < 24) return; const c = kind === 'willow' ? '#ffcf5a' : kind === 'heart' ? '#ff5aa5' : any(COL), c2 = any(COL), S = SHAPES[kind](Math.round(Math.min(room, big ? { heart: 56, star: 60, palm: 63, willow: 84 }[kind] || 96 : 34))), V = (big ? 300 : 150) * Math.max(0.85, Math.min(1.5, w / 430)), long = kind === 'willow' ? 1 : 0, crack = big && kind === 'ball' && Math.random() < 0.5;
    P.push({ x, y, vx: 0, vy: 0, t: 0, l: 0.3, c, s: big ? 95 : 50, g: 0, d: 0 }); S.forEach(([a, v], i) => { v *= V * (0.94 + Math.random() * 0.12); P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, l: (long ? 2.1 : 1.15) + Math.random() * 0.6, c: i % 3 ? c : kind === 'heart' ? '#ffffff' : c2, s: (big ? 4.6 : 3.400) + Math.random() * 1.800, g: long ? 85 : 62, d: long ? 1.7 : 2.1, w: long || i % 2, k: crack && i % 3 === 0 }); });
  };
  const rocket = (x = w * (0.08 + Math.random() * 0.84), y = h * (0.06 + Math.random() * (hot ? 0.34 : 0.24)), loud, big) => { R.push({ x0: x + (Math.random() - 0.5) * 90, x, y, t: 0, d: 0.62 + Math.random() * 0.25, loud, big: big ?? hot }); if (loud || Math.random() < 0.4) noise('rise', 0.5); };
  // On the road, left and right of the character: a flower pot, a wheel, or a string of crackers.
  const ground = (k = any(hot ? ['pot', 'pot', 'wheel', 'string'] : ['pot', 'string', 'pot']), x = w * (Math.random() < 0.5 ? 0.04 + Math.random() * 0.19 : 0.77 + Math.random() * 0.19)) => { if (E.length > (hot ? 7 : 1)) return; E.push({ k, x, t: 0, l: { pot: hot ? 3.4 : 2.2, wheel: 2.8, string: 1.4 }[k], c: any(COL), big: hot, out: 0, dir: x < w / 2 ? 1 : -1 }); if (k === 'string') noise('string', hot ? 0.5 : 0.3); };
  const spark = (x, y, a, v, l, c, s, g = 340, d = 0.7) => D.length < (hot ? 620 : 200) * q && D.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, l, c, s, g, d, w: 1 });
  const burn = (e, dt) => {
    e.t += dt; if (e.t > e.l) return false; const f = Math.min(1, e.t * 3, (e.l - e.t) * 2.2), y = base;
    if (e.k === 'pot') { e.out += dt * (e.big ? 105 : 48) * f * q; while (e.out > 1) { e.out--; spark(e.x, y - 13, -1.571 + (Math.random() - 0.5) * 0.52, (e.big ? 395 : 255) * f * (0.5 + Math.random() * 0.5), 0.7 + Math.random() * 0.6, Math.random() < 0.5 ? '#ffcf5a' : Math.random() < 0.6 ? e.c : '#ffffff', 2.6 + Math.random() * 2.600); } G.globalCompositeOperation = 'source-over'; G.globalAlpha = 1; G.fillStyle = '#c4166c'; G.beginPath(); G.moveTo(e.x - 4, y - 14); G.lineTo(e.x + 4, y - 14); G.lineTo(e.x + 10, y + 3); G.lineTo(e.x - 10, y + 3); G.fill(); G.globalCompositeOperation = 'lighter'; G.globalAlpha = 0.8 * f; G.drawImage(glow('#ffcf5a'), e.x - 26, y - 40, 52, 52); }
    else if (e.k === 'wheel') { e.x += e.dir * 16 * dt; e.out += dt * 130 * f * q; while (e.out > 1) { e.out--; const a = e.t * 24 + (e.out % 2 ? Math.PI : 0) + Math.random() * 0.5, v = 190 * (0.6 + Math.random() * 0.4); D.length < 620 * q && D.push({ x: e.x, y: y + 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.3, t: 0, l: 0.25 + Math.random() * 0.35, c: Math.random() < 0.6 ? '#ffd21e' : e.c, s: 3 + Math.random() * 2, g: 30, d: 1.6, w: 0 }); } G.globalAlpha = f; G.drawImage(glow(e.c), e.x - 24, y - 14, 48, 32); }
    else { e.out += dt * 12; while (e.out > 1) { e.out--; const x = e.x + e.dir * (e.t / e.l) * w * 0.14 + (Math.random() - 0.5) * 10, yy = y + (Math.random() - 0.5) * 10; D.push({ x, y: yy, vx: 0, vy: 0, t: 0, l: 0.14, c: '#ffcf5a', s: e.big ? 40 : 24, g: 0, d: 0, w: 0 }); for (let i = 0; i < (e.big ? 7 : 4); i++) spark(x, yy, -Math.random() * Math.PI, 90 + Math.random() * 150, 0.25 + Math.random() * 0.3, i % 2 ? '#ffffff' : e.c, 2.4 + Math.random() * 2); } }
    return true;
  };
  // Paper, stars and coins jump out of the gift.
  const paper = (x, y) => { if (quietly) return; for (let i = 0; i < 90; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.200, v = 240 + Math.random() * 430; Q.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 12, t: 0, l: 2.300 + Math.random() * 1.200, c: COL[i % 6], k: i % 7 === 0 ? 'coin' : i % 5 === 0 ? 'star' : 'bit', s: 5 + Math.random() * 5 }); } };
  const shape = q => { Fr.save(); Fr.translate(q.x, q.y); Fr.rotate(q.r); Fr.globalAlpha = Math.min(1, (q.l - q.t) * 2); if (q.k === 'coin') { Fr.scale(Math.cos(q.r * 1.500) || 0.1, 1); Fr.fillStyle = '#f7a908'; Fr.beginPath(); Fr.arc(0, 0, 11, 0, 7); Fr.fill(); Fr.fillStyle = '#ffe37a'; Fr.beginPath(); Fr.arc(0, 0, 8.500, 0, 7); Fr.fill(); Fr.fillStyle = '#9a5b00'; Fr.font = '700 12px sans-serif'; Fr.textAlign = 'center'; Fr.textBaseline = 'middle'; Fr.fillText('₹', 0, 1); } else if (q.k === 'star') { Fr.fillStyle = '#ffd21e'; Fr.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, r = i % 2 ? 4 : 9; Fr.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } Fr.fill(); } else { Fr.fillStyle = q.c; Fr.fillRect(-q.s / 2, -q.s / 4, q.s, q.s / 2 + 2); } Fr.restore(); };
  // The picture before fades instead of being wiped, so every spark draws a tail.
  const fade = (c, H, dt, empty) => { if (quietly || empty) return c.clearRect(0, 0, w, H); c.globalCompositeOperation = 'destination-out'; c.globalAlpha = 1 - Math.exp(-dt * 13); c.fillStyle = '#000'; c.fillRect(0, 0, w, H); c.globalCompositeOperation = 'source-over'; };
  const fly = (L, c, dt) => L.filter(p => { p.t += dt; if (p.t > p.l) { if (p.k) for (let i = 0; i < 2; i++) born.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90, t: 0, l: 0.2 + Math.random() * 0.3, c: '#ffffff', s: 4, g: 40, d: 2, w: 1 }); return false; } const f = Math.exp(-p.d * dt), a = 1 - p.t / p.l, z = p.s * (0.55 + a * 0.45); p.vx *= f; p.vy = p.vy * f + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; c.globalAlpha = Math.min(1, a * 1.5, p.g > 0 && p.d > 1.65 ? 0.12 + p.t * 4 : 1) * (p.w && a < 0.5 ? 0.25 + Math.random() * 0.75 : 1) * (p.g || !p.d ? (p.s > 45 ? 0.4 : 1) : 0.6); c.drawImage(glow(p.c), p.x - z, p.y - z, z * 2, z * 2); return true; });
  const frame = at => {
    if (over) return; const raw = Math.min(100, at - last || 16), dt = Math.min(0.05, raw / 1000); last = at; slow = slow * 0.96 + raw * 0.04; q = slow > 38 ? 0.4 : slow > 27 ? 0.65 : 1;   // a slow phone gets fewer sparks
    fade(B, h, dt, !P.length && !R.length); fade(G, gh, dt, !D.length && !E.length); Fr.clearRect(0, 0, w, h);
    for (const [x, y, s, p] of stars) { B.globalAlpha = quietly ? 0.7 : 0.2 + 0.4 * Math.abs(Math.sin(at / 900 + p)); B.fillStyle = '#fff'; B.fillRect(x * w, y * h, s, s); }
    if (!quietly) { const calm = hot && at > peak + 40000 ? 2 : 1; if (at > next) { rocket(); if (hot && Math.random() < 0.4) rocket(); next = at + (hot ? (at < peak ? 130 + Math.random() * 170 : (280 + Math.random() * 380) * calm) : 1100 + Math.random() * 1300); } if (at > nextG) { ground(); nextG = at + (hot ? (at < peak ? 260 + Math.random() * 320 : (800 + Math.random() * 900) * calm) : 2300 + Math.random() * 1700); } }
    B.globalCompositeOperation = 'lighter'; R = R.filter(r => { r.t += dt / r.d; if (r.t >= 1) { burst(r.x, r.y, r.big); noise(r.big ? 'bang' : 'boom', r.loud ? 1 : r.big ? 0.6 : 0.4); return false; } const e = 1 - (1 - r.t) ** 2, x = r.x0 + (r.x - r.x0) * e, y = h * 0.86 + (r.y - h * 0.86) * e; B.globalAlpha = 1; B.drawImage(glow('#ffcf5a'), x - 7, y - 7, 14, 14); if (Math.random() < 0.5) P.push({ x, y: y + 6, vx: (Math.random() - 0.5) * 26, vy: 40, t: 0, l: 0.35, c: '#ff8a3c', s: 3, g: 60, d: 1, w: 1 }); return true; });
    P = fly(P, B, dt); if (born.length) { P.push(...born); born = []; } B.globalCompositeOperation = 'source-over'; B.globalAlpha = 1;
    G.globalCompositeOperation = 'lighter'; E = E.filter(e => burn(e, dt)); D = fly(D, G, dt); G.globalCompositeOperation = 'source-over'; G.globalAlpha = 1;
    Q = Q.filter(q => { q.t += dt; if (q.t > q.l || q.y > h + 30) return false; q.vx *= 0.985; q.vy = q.vy * 0.985 + 520 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.vr * dt; shape(q); return true; });
    if (!quietly) raf = requestAnimationFrame(frame);
  };
  // Without movement: some fireworks stand still in the sky.
  const stand = L => { for (const [x, y, k] of L) { const from = P.length; burst(w * x, h * y, hot, k); for (const p of P.slice(from)) { p.x += p.vx * 0.32; p.y += p.vy * 0.32; p.t = 0.2; } } };
  const eye = new ResizeObserver(size); eye.observe(back); size(); if (quietly) { stand([[0.18, 0.14, 'ball'], [0.8, 0.1, 'ring'], [0.6, 0.26, 'ball']]); frame(0); } else raf = requestAnimationFrame(frame);
  return { rocket, paper, count: () => [P.length, D.length, E.length], heavy: on => { if (on === hot) return; hot = on; if (!on) return; if (quietly) { stand([[0.12, 0.3, 'willow'], [0.88, 0.28, 'heart'], [0.45, 0.08, 'ball'], [0.7, 0.4, 'star']]); return frame(0); } peak = last + 9000; next = nextG = 0; burst(w * 0.2, h * 0.24, true, 'ball'); burst(w * 0.82, h * 0.2, true, 'willow'); noise('bang', 0.8); for (const x of [0.1, 0.22, 0.78, 0.9]) ground('pot', w * x); }, stop: () => { over = true; cancelAnimationFrame(raf); eye.disconnect(); } };
}
// The street at night, with the store in the middle.
const TOWN = (() => { const H = [[0, 70, 62], [58, 104, 50], [104, 52, 46], [262, 58, 44], [302, 112, 52], [350, 78, 54]], win = H.flatMap(([x, h, b], i) => Array.from({ length: Math.floor(h / 19) }, (_, r) => Array.from({ length: 3 }, (_, c) => ((i * 7 + r * 5 + c * 3) % 4 ? `<rect${(i + r + c) % 5 ? '' : ' class="fwin"'} x="${x + 8 + c * ((b - 16) / 3)}" y="${150 - h + 9 + r * 18}" width="7" height="9" rx="1"/>` : '')).join('')).flat()).join('');
  return `<svg class="ftown" viewBox="0 0 400 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g fill="#1d0b45">${H.map(([x, h, b]) => `<path d="M${x} ${150 - h}h${b}v${h + 40}h-${b}z"/>`).join('')}</g><g fill="#ffcf5a" opacity=".85">${win}</g><path d="M0 148h400v42H0z" fill="#2a1060"/><path d="M138 92h124v60H138z" fill="#33146f"/><path d="M130 84h140l8 20H122z" fill="#ff4f9a"/><path d="M150 84h20l-2 20h-22zM190 84h20v20h-20zM230 84h20l4 20h-22z" fill="#fff" opacity=".92"/><g fill="#ffe08a"><rect x="150" y="112" width="32" height="36" rx="2"/><rect x="218" y="112" width="32" height="36" rx="2"/></g><rect x="188" y="110" width="24" height="42" rx="2" fill="#150637"/></svg>`; })();
const LIGHTS = `<svg class="flights" viewBox="0 0 400 46" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><path d="M-10 4Q60 44 130 10T270 10T410 4" stroke="#0d0428" stroke-width="2" fill="none"/>${[[14, 17], [46, 25], [80, 24], [112, 16], [146, 6], [180, 9], [214, 13], [248, 12], [282, 6], [316, 6], [350, 8], [384, 7]].map(([x, y], i) => `<circle style="--d:${i * 0.17}s" cx="${x}" cy="${y + 5}" r="5" fill="${COL[i % 6]}"/>`).join('')}</svg>`;

/* ---------- the celebration, over the whole screen ---------- */
// what: { n: the message, l: language, name, sex, opened, today, by: who wrote it, alerts: {state, on}, onOpen, onShut, look: the owner is trying it out }
let now = null; export const celebrating = () => !!now;
export function celebrate(what) {
  if (now) return; const { n, name = '', sex, today, alerts, onOpen, onShut, look } = what, f = n.fest; if (!look) put(AWAY, null); let l = what.l || 0, kind = look ? look.kind : palOf(sex), opened = !!what.opened, pal = null, S = null, step = kind ? (opened ? 'open' : 'gift') : 'pick', hits = 0, i = Math.floor(Math.random() * 7), pokes = [], timers = [], told = opened, asked = false, met = false, dumb = false, woke = -1e9, run = 0, line = '';
  const d = document.createElement('dialog'), $ = s => d.querySelector(s), v = () => ({ n: name, y: f.y, p: fw(l, kind || 'girl') }), t = (k, x) => fw(l, k, { ...v(), ...x }), later = (fn, ms) => timers.push(setTimeout(fn, ms)); d.id = 'fest'; now = d; d.setAttribute('aria-labelledby', 'festh');
  d.innerHTML = `<canvas class="fsky" aria-hidden="true"></canvas>${TOWN}<canvas class="froad" aria-hidden="true"></canvas>${LIGHTS}<div class="fbar"></div><div class="fmain"></div><canvas class="fpaper" aria-hidden="true"></canvas>`;
  const say = text => { line = text; const b = $('.fsay'); if (!b) return; b.textContent = text; b.classList.remove('in'); void b.offsetWidth; b.classList.add('in'); };
  // They say these lines one after another: [words, movement]. The mouth goes with the voice, also after the picture was drawn again.
  // The first time that they can be heard they begin with the name.
  const face = { mouth: (...a) => { if (pal && pal.mouth) { pal.talk(true); pal.mouth(...a); } }, talk: on => pal && pal.talk && pal.talk(on) };
  const talk = (L, end) => { const id = ++run; L = [...L]; if (canRing()) { if (!met && !L[0][0].startsWith(t('hey'))) L.unshift([t('hey'), 'wave']); met = true; } const go = () => { if (id !== run || now !== d) return; const x = L.shift(); if (!x) return end && end(); say(x[0]); if (x[1]) act(x[1]); speak(x[0], { l, kind, pal: face, done: () => later(go, 260) }); }; go(); };
  // Each movement has its own sound, and there is music: a music box while the gift is closed, a party after it.
  const act = (m, vol = 0.45) => { pal.do(m); sfx(kind, m, vol); }, tune = () => music(step === 'open' ? 'party' : 'box');
  const greet = () => talk([[t(kind === 'girl' ? 'higirl' : 'hiboy'), 'wave']], () => { if (step === 'gift' && !hits) say(t('tapgift')); });
  const proud = () => (kind === 'girl' ? 'cheer' : 'flex'), playing = () => step === 'open' && say(t('play'));
  // What they say when the gift is open: whose it is, what to do for it, and a happy new year.
  const news = () => { const eve = `${f.y - 1}-12-31`, on = today === eve && zepto.length; return [[t(on ? 'tonight' : 'yours')], ...(zepto.length && today < eve ? [[t('tell'), 'point']] : []), [t('happy'), kind === 'girl' ? 'kiss' : 'thumbs']]; };
  const bar = () => { $('.fbar').innerHTML = `${look ? `<div class="ftry"><div role="group" aria-label="Character">${['girl', 'boy'].map(k => `<button type="button" data-f="as" data-v="${k}" aria-pressed="${k === kind}">${PALS[k]}</button>`).join('')}</div><div role="group" aria-label="Language">${LANGS.map((x, j) => `<button type="button" data-f="lang" data-v="${j}" aria-pressed="${j === l}">${x[1]}</button>`).join('')}</div></div>` : ''}<span class="fbr"><button type="button" class="fsnd" data-f="sound">${SND.on}${SND.off}<span>${t('sndtap')}</span></button><button type="button" data-f="shut" aria-label="${tr(l, 'close')}">${SND.x}</button></span>`; tone(); };
  // The button of the sound says what is true: on, off, or on but waiting for a touch (dumb). It is changed and not made again, or a tap on it could get lost.
  const tone = () => { const b = $('.fsnd'); if (!b) return; const s = !sound.on ? 'off' : dumb ? 'wait' : 'on'; b.dataset.s = s; b.setAttribute('aria-pressed', String(s === 'on')); b.setAttribute('aria-label', t(s === 'wait' ? 'sndtap' : 'snd')); };
  const head = () => `<h2 id="festh" tabindex="-1">${t(today >= `${f.y}-01-01` ? 'happy' : 'soon')}</h2>`;
  const askRing = () => !look && alerts && alerts.state() === 'off' && !asked;
  const acts = () => (step === 'gift' ? `<button type="button" class="fbtn" data-f="open">${t('open')}</button>` : `${askRing() ? `<div class="fring"><p>${t('ring')}</p><button type="button" class="fbtn" data-f="ring">${tr(l, 'alon')}</button></div>` : ''}<button type="button" class="fbtn${askRing() ? ' two' : ''}" data-f="shut">${look ? 'Close the preview' : t('toapp')}</button>`) + (look ? '' : `<button type="button" class="flink" data-f="other">${t('other')}</button>`);
  const R = rowsOf(n), ours = R.filter(r => !kindOf(r.w)), zepto = KINDS.map(k => [k, R.filter(r => kindOf(r.w) === k)]).filter(x => x[1].length); let j = 0;
  const lines = L => `<ul>${L.map(r => `<li style="--i:${j++}"><span>${rowName(l, r)}</span><b data-n="${r.a}">${inr(r.a)}</b></li>`).join('')}</ul>`;
  // Each bonus of Zepto with what one has to do for it, and its poster. What the owner gives comes after it.
  const prize = () => (j = 0, `<div class="fgot"><h3>${t('can')}</h3>${tick(l, R)}${zepto.map(([k, L]) => `<section class="fz"><h4>${t(k)}</h4>${lines(L)}<ul class="fwhat">${ZNY[k].say.map(s => `<li>${t(s)}</li>`).join('')}</ul><button type="button" class="fposter" data-f="genie" data-v="${k}">${LAMP}${letters(t('poster'), l)}</button></section>`).join('')}${zepto.length ? `<p class="fsla"><b>${t('zpay')}</b> ${t('sla')}</p>` : ''}${ours.length ? `<section class="fz">${zepto.length ? `<h4>${t('own')}</h4>` : ''}${lines(ours)}</section>` : ''}${f.note ? `<div class="fnote"><small>${what.by ? t('fromm', { n: html(what.by) }) : t('from')}</small><p>${html(f.note).replace(/\n/g, '<br>')}</p></div>` : ''}</div>`);
  function draw(keep) {
    if (!keep) { run++; hush(); } d.lang = LANGS[l][0]; d.className = `f-${step} ${kind || ''}`; if (pal) pal.stop(); pal = null; bar(); if (S) S.heavy(step === 'open'); if (canRing()) tune();
    if (step === 'pick') { $('.fmain').innerHTML = `<h2 id="festh" tabindex="-1">${t('pickh')}</h2><p class="fx">${t('pickx')}</p><div class="fpick">${['girl', 'boy'].map(k => `<button type="button" data-f="pick" data-v="${k}"><span class="fcp" data-pal="${k}" data-rest="idle"></span><b>${t(k)}</b></button>`).join('')}</div>`; const two = [...d.querySelectorAll('.fpick .fcp')].map(e => bring(e, e.dataset.pal)); pal = { stop: () => two.forEach(x => x.stop()) }; two.forEach((x, j) => later(() => x.svg.isConnected && x.do('wave'), 500 + j * 900)); return; }
    $('.fmain').innerHTML = `${head()}<p class="fsay" role="status"></p><div class="fpal"><span class="fyear" aria-hidden="true">${f.y}</span><div class="fbud"></div>${step === 'gift' ? '<i class="fhint" aria-hidden="true"></i>' : ''}</div>${step === 'open' ? prize() : ''}<div class="fact">${acts()}</div>`;
    pal = bring($('.fbud'), kind, { rest: step === 'gift' ? 'hold' : 'idle' });
    if (keep) say(line); else if (step === 'gift') greet(); else talk(news(), playing);
  }
  const box = () => { const g = d.querySelector('.fbud .gift'), r = g && g.getBoundingClientRect(); return r && r.width ? r : $('.fbud').getBoundingClientRect(); };
  function shake() { hits++; pal.svg.classList.remove('shake'); void pal.svg.getBoundingClientRect(); pal.svg.classList.add('shake'); play('shake'); try { navigator.vibrate && navigator.vibrate(40 + hits * 25); } catch {} if (hits >= 3) { run++; hush(); return later(unwrap, 330); } talk([[t(hits === 1 ? 'again' : 'once')]]); }
  function unwrap() {
    if (step !== 'gift') return; step = 'open'; const r = box(); d.classList.add('flash'); pal.do('pop'); play('pop'); if (canRing()) tune(); S.paper(r.left + r.width / 2, r.top + r.height * 0.3); S.heavy(true); try { navigator.vibrate && navigator.vibrate([60, 40, 160]); } catch {} say(met ? news()[0][0] : t('hey')); $('.fact').inert = true; d.classList.add('boom'); later(() => step === 'open' && talk(news(), playing), 650);
    if (!told) { told = true; opened = true; if (onOpen) onOpen(); }
    // First the fireworks alone, then the amounts.
    if (!still()) later(() => step === 'open' && act(proud(), 0.6), 1500); later(() => { if (now !== d || step !== 'open') return; draw(true); count(); act(proud(), 0.3); $('#festh').focus({ preventScroll: true }); }, still() ? 300 : 2900);
  }
  // The amounts run up to what they are.
  const count = () => { if (still()) return; for (const e of d.querySelectorAll('.fgot b[data-n]')) { const to = Number(e.dataset.n), t0 = performance.now(), run = x => { const q = Math.min(1, (x - t0) / 900); e.textContent = inr(to * (1 - (1 - q) ** 3)); if (q < 1 && e.isConnected) requestAnimationFrame(run); else e.textContent = inr(to); }; requestAnimationFrame(run); } later(() => play('coin'), 500); };
  const react = how => { const T = Date.now(); pokes = [...pokes.filter(x => T - x < 3500), T]; if (pokes.length > 5) { how = 'many'; pokes = []; } else if (pal.busy === 'dizzy') return; const [m, w] = answer(l, kind, how, how === 'tap' ? i++ : 0, v()); talk([[w, m]], () => later(playing, 900)); if (['jump', 'cheer', 'dance'].includes(m) && S && !still()) S.rocket(); };
  // The genie with the poster. The character below him talks with the same voice.
  const lamp = b => { run++; hush(); const w = t('wow'); genie({ from: b, img: `art/${ZNY[b.dataset.v].poster}.webp`, alt: t(b.dataset.v), kind, words: { close: tr(l, 'close'), big: t('big') }, into: d, hush, busy: on => { for (const s of ['.fmain', '.fbar']) if ($(s)) $(s).inert = on; if (!on) playing(); }, wow: (p, e) => { e.textContent = w; e.hidden = false; e.classList.add('in'); if (canRing()) met = true; p.do('point'); sfx(kind, 'point', 0.4); speak(w, { l, kind, pal: p }); } }); };
  const DO = {
    genie: lamp, shut: () => d.close(), sound: () => {
      // Nothing was heard yet: this tap is the first touch, which brings the voice (see below), and must not switch it off. Nor does a second tap right after it, from the habit of switching off and on.
      if (sound.on && (dumb || performance.now() - woke < 1500)) return; sound.set(!sound.on); dumb = false; tone(); if (!sound.on) { music(null); return hush(); } play('tap'); tune(); if (step === 'gift') greet(); else if (step === 'open') talk([[t('happy'), proud()]], playing); }, open: () => { if (step !== 'gift' || hits >= 3) return; hits = 2; shake(); },
    pick: b => { kind = b.dataset.v; if (!look) put(PAL, kind); step = opened ? 'open' : 'gift'; draw(); $('#festh').focus({ preventScroll: true }); }, other: () => { step = 'pick'; hits = 0; draw(); $('#festh').focus({ preventScroll: true }); },
    as: b => { kind = b.dataset.v; hits = 0; draw(); }, lang: b => { l = Number(b.dataset.v); draw(); },
    ring: async b => { b.disabled = true; const r = await alerts.on(); if (now !== d) return; asked = r !== 'net'; $('.fact').innerHTML = acts(); if (r === 'on') play('fest', false, 0.5); talk([[tr(l, r === 'on' ? 'alyes' : r === 'net' ? 'jnet' : 'alblockx'), r === 'on' ? 'cheer' : '']], playing); },
  };
  d.back = () => genieShut(); d.addEventListener('cancel', e => { if (genieOpen()) { e.preventDefault(); genieShut(); } });
  d.addEventListener('click', e => { if (genieOpen()) { const g = e.target.closest('[data-g]'); return g ? genieTap(g) : e.target.closest('.gen') && !e.target.closest('.gfig,.gpal') && genieShut(); } const b = e.target.closest('[data-f]'); if (b) DO[b.dataset.f](b); });
  // A tap, a swipe and a long press on the character are three different things. A tap on the sky sends up a rocket.
  let at = null, held = 0;
  d.addEventListener('pointerdown', e => { if (genieOpen() || e.target.closest('[data-f],.fgot,.fact') || step === 'pick') return; if (e.target.closest('.fpal')) { at = [e.clientX, e.clientY]; clearTimeout(held); held = setTimeout(() => { if (at && step === 'open') { at = null; react('hold'); } }, 560); } else if (e.clientY < innerHeight * 0.6 && S && !still()) S.rocket(e.clientX, e.clientY, true); });
  d.addEventListener('pointerup', e => { if (!at) return; const dx = e.clientX - at[0], dy = e.clientY - at[1]; at = null; clearTimeout(held); if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx)) return; if (step === 'gift') { const g = box(); if (hits < 3 && (e.clientY > g.top - 26 || Math.abs(dx) > 40)) shake(); else if (hits < 3 && met) talk([[t('tapgift'), 'jump']]); } else if (step === 'open' && !(pal.busy === 'pop')) react(Math.abs(dx) > 40 ? 'swipe' : 'tap'); });
  d.addEventListener('pointercancel', () => { at = null; clearTimeout(held); }); d.addEventListener('contextmenu', e => e.target.closest('.fpal') && e.preventDefault());
  // Back in the app with the gift still closed: they say hello again.
  const back = () => { if (document.hidden) return; later(async () => { if (now === d && (await wakeUp()) && now === d) tune(); if (now === d && step === 'gift' && !hits) greet(); }, 500); }; document.addEventListener('visibilitychange', back);
  d.addEventListener('close', () => { now = null; run++; hush(); music(null); untouch(); genieShut(true); document.removeEventListener('visibilitychange', back); timers.forEach(clearTimeout); if (pal) pal.stop(); if (S) S.stop(); d.remove(); if (onShut) onShut({ opened, kind }); });
  // The sound. An app that is installed may sound at once. Everywhere else the first touch of the screen, wherever it is, starts the music and the voice.
  let untouch = () => {}; const begin = () => { if (now !== d) return; play('fest', false, 0.5); tune(); };
  document.body.append(d); draw(); d.showModal(); $('#festh').focus({ preventScroll: true }); S = sky($('.fsky'), $('.froad'), $('.fpaper')); if (step === 'open') { S.heavy(true); count(); }
  if (kind) prepare([t(kind === 'girl' ? 'higirl' : 'hiboy'), t('again'), t('once'), ...news().map(x => x[0])], l, kind); wakeUp().then(ok => { if (now !== d) return; if (ok) return begin(); dumb = true; tone(); untouch = atTouch(() => { dumb = false; woke = performance.now(); if (now === d) tone(); begin(); if (now !== d || met) return; if (step === 'gift' && !hits) greet(); else if (step === 'open' && told) talk(news(), playing); }); });
}
export const stopFest = () => now && now.close();

/* ---------- the small friend at the edge of the screen ---------- */
// They stay on the main screens until the last day of the celebration, and answer to what the person does there.
const SAY = { pay: k => (k === 'girl' ? 'look' : 'lookboy'), sent: () => 'sent', news: () => 'news', prize: () => 'prize', goal: () => 'goal', woke: k => (k === 'girl' ? 'woke' : 'wokeboy'), waiting: () => 'waiting' };
const DOES = { pay: () => 'cover', paid: () => 'peek', sent: () => 'thumbs', news: () => 'point', prize: () => 'cheer', goal: k => (k === 'girl' ? 'jump' : 'flex'), woke: () => 'oh', waiting: () => 'point', tab: () => 'wave' };
export const friend = (() => {
  let e = null, pal = null, c = null, i = 0, idle = 0, shut = 0, asleep = false, met = false, x = 0, leg = null, step = 0, ends = 0; const pokes = [], act = (m, vol = 0.4) => { pal.do(m); sfx(c.kind, m, vol); };
  // They walk along the bottom of the screen, from the right side to the left and back, and do something small at each end. x: how far they are from their place on the right, 0 or less.
  const SPEED = 26, room = () => Math.max(0, Math.min(innerWidth, 560) - 90), side = () => e && e.classList.toggle('lft', x < -room() / 2), ENDS = { girl: ['twirl', 'wave', 'kiss', 'giggle'], boy: ['flex', 'cool', 'thumbs', 'wave'] };
  const halt = () => { clearTimeout(step); if (!leg) return; x = parseFloat(getComputedStyle(e).translate) || 0; e.style.translate = `${x}px 0`; leg.cancel(); leg = null; pal.walk(0); side(); }, next = ms => { clearTimeout(step); step = setTimeout(stroll, ms); };
  function stroll() {
    if (!pal || !e || asleep || leg || still()) return; if (room() < 60 || document.hidden || pal.busy || speaking() || document.body.matches('.showing,.talk,.picking') || celebrating()) return next(1500); x = Math.max(x, -room()); const to = x < -room() / 2 ? 0 : -room() * (0.8 + Math.random() * 0.2), from = x; e.querySelector('.pls').hidden = true;
    leg = e.animate([{ translate: `${from}px 0` }, { translate: `${to}px 0` }], { duration: (Math.abs(to - from) / SPEED) * 1000, fill: 'forwards' }); pal.walk(to > from ? 1 : -1); const mine = leg; leg.onfinish = () => { if (leg !== mine) return; halt(); x = to; e.style.translate = `${x}px 0`; side(); const L = c.waiting ? ['wave', 'jump'] : ENDS[c.kind]; const m = L[Math.floor(Math.random() * L.length)]; if (ends++ < 2) act(m, 0.14); else pal.do(m); next(4200 + Math.random() * 2500); };
  }
  const nap = () => { clearTimeout(idle); idle = setTimeout(() => { if (pal && !document.hidden) { halt(); asleep = true; pal.rest('sleep'); } }, 90000); }, base = () => (c.waiting ? 'hold' : 'idle');
  const wake = ev => { if (!pal) return; nap(); if (!asleep) return; asleep = false; pal.rest(base()); next(2500); if (ev && ev.target && e.contains(ev.target)) return; act('oh', 0.2); };
  const say = (text, off) => { halt(); next(off ? 5200 : 3800); const b = e.querySelector('.pls'); b.innerHTML = `<span role="status">${html(text)}</span>${off ? `<button type="button" data-p="off">${fw(c.l, 'hide', { p: fw(c.l, c.kind) })}</button>` : ''}`; b.hidden = false; b.classList.remove('in'); void b.offsetWidth; b.classList.add('in'); clearTimeout(shut); shut = setTimeout(() => { b.hidden = true; }, off ? 4200 : 3000); };
  // An answer to a tap can be heard too.
  const tell = w => { say(w, true); speak(w, { l: c.l, kind: c.kind, pal }); };
  const poke = () => { halt(); next(4500); if (c.waiting) return c.open(); const T = Date.now(); while (pokes.length && T - pokes[0] > 3500) pokes.shift(); pokes.push(T); const many = pokes.length > 5; if (many) pokes.length = 0; else if (pal.busy === 'dizzy') return; const was = asleep; if (asleep) { asleep = false; pal.rest(base()); } nap(); if (was) { act('oh'); return tell(fw(c.l, SAY.woke(c.kind))); } if (!met && c.name) { met = true; act('wave'); return tell(fw(c.l, 'hey', { n: c.name })); } const [m, w] = answer(c.l, c.kind, many ? 'many' : 'tap', i++, { n: c.name }); act(m); tell(w); };
  const end = () => { if (!e) return; if (!celebrating()) hush(); halt(); x = 0; clearTimeout(idle); clearTimeout(shut); pal.stop(); e.remove(); e = pal = null; document.body.classList.remove('haspal'); removeEventListener('pointerdown', wake); removeEventListener('scroll', wake); };
  return {
    // c: {on, kind, l, name, waiting: the gift is still closed, open, off}
    sync(x) {
      if (!x.on || !x.kind || get(AWAY) === x.id) return end(); const same = c && e && c.kind === x.kind && c.waiting === x.waiting && c.l === x.l; c = x; if (same) return;
      if (!e) { e = document.createElement('div'); e.id = 'pal'; e.innerHTML = '<div class="pls" hidden></div><button type="button" class="plb" data-p="poke"><span class="plx"></span></button>'; e.addEventListener('click', ev => { const b = ev.target.closest('[data-p]'); if (!b) return; if (b.dataset.p === 'off') { put(AWAY, c.id); end(); return c.off && c.off(); } poke(); }); document.body.append(e); document.body.classList.add('haspal'); addEventListener('pointerdown', wake, { passive: true }); addEventListener('scroll', wake, { passive: true }); }
      e.lang = LANGS[c.l][0]; e.querySelector('.plb').setAttribute('aria-label', fw(c.l, c.waiting ? 'waiting' : c.kind)); if (pal) { halt(); pal.stop(); } asleep = false; pal = bring(e.querySelector('.plx'), c.kind, { rest: base() }); nap(); next(2600); if (c.waiting) setTimeout(() => pal && c.waiting && !celebrating() && say(fw(c.l, 'waiting')), 1200);
    },
    // Something happened in the app. `quietly` moves without words.
    react(what, quietly) { if (!pal || !e || celebrating() || !DOES[what]) return; if (asleep) { asleep = false; pal.rest(base()); } nap(); halt(); next(4000); e.querySelector('.pls').hidden = true; act(DOES[what](c.kind)); if (SAY[what] && !quietly) { const w = fw(c.l, SAY[what](c.kind)); say(w); speak(w, { l: c.l, kind: c.kind, pal }); } },
    // The person sent them away: then nobody comes with a message either.
    get away() { return !!get(AWAY); }, stop: end, get there() { return !!e; },
  };
})();
