// The New Year bonus: the message of the owner as a celebration, with a character who brings it as a gift.
// A message is a celebration when it has `fest: {k: 'ny', y: the new year, until: the last day it is shown, rows: [{w, t, a}], note}`. w is what the money is for:
// 'nt', 's3' and 's5' are the bonuses that Zepto pays (fest-zepto.js). The others come from the owner: 'd31' work on 31 December, 'd1' work on 1 January, 'both' an extra for both days, 'all' everyone, '' the owner's own words in t.
// Nothing here adds them to a salary.
import { bring, PALS } from './buddy.js';
import { play, sound } from './chime.js';
import { fw, answer } from './fest-words.js';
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

/* ---------- the sky: rockets, stars and paper ---------- */
const COL = ['#ffd21e', '#ff5aa5', '#6ff0ff', '#9dff8a', '#ff8a3c', '#c79bff', '#ffffff'];
function sky(back, front) {
  const B = back.getContext('2d'), Fr = front.getContext('2d'); let w = 0, h = 0, k = 1, P = [], R = [], Q = [], raf = 0, last = 0, next = 0, over = false, quietly = still();
  const stars = Array.from({ length: 60 }, () => [Math.random(), Math.random() * 0.62, 0.5 + Math.random() * 1.300, Math.random() * 6]);
  const size = () => { k = Math.min(2, devicePixelRatio || 1); w = back.clientWidth; h = back.clientHeight; for (const c of [back, front]) { c.width = w * k; c.height = h * k; c.getContext('2d').setTransform(k, 0, 0, k, 0, 0); } if (quietly) frame(0); };
  const burst = (x, y, c = COL[Math.floor(Math.random() * COL.length)], n = 38) => { if (P.length > 420) return; const c2 = COL[Math.floor(Math.random() * COL.length)], ring = Math.random() < 0.35; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + Math.random() * 0.12, v = ring ? 118 : 50 + Math.random() * 110; P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, l: 1.1 + Math.random() * 0.6, c: i % 3 ? c : c2, s: 1.500 + Math.random() * 1.500 }); } };
  const rocket = (x = w * (0.12 + Math.random() * 0.76), y = h * (0.08 + Math.random() * 0.3), loud) => R.push({ x0: x + (Math.random() - 0.5) * 60, x, y, t: 0, d: 0.75, loud });
  // Paper, stars and coins jump out of the gift.
  const paper = (x, y) => { if (quietly) return; for (let i = 0; i < 90; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.200, v = 240 + Math.random() * 430; Q.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 12, t: 0, l: 2.300 + Math.random() * 1.200, c: COL[i % 6], k: i % 7 === 0 ? 'coin' : i % 5 === 0 ? 'star' : 'bit', s: 5 + Math.random() * 5 }); } };
  const shape = q => { Fr.save(); Fr.translate(q.x, q.y); Fr.rotate(q.r); Fr.globalAlpha = Math.min(1, (q.l - q.t) * 2); if (q.k === 'coin') { Fr.scale(Math.cos(q.r * 1.500) || 0.1, 1); Fr.fillStyle = '#f7a908'; Fr.beginPath(); Fr.arc(0, 0, 11, 0, 7); Fr.fill(); Fr.fillStyle = '#ffe37a'; Fr.beginPath(); Fr.arc(0, 0, 8.500, 0, 7); Fr.fill(); Fr.fillStyle = '#9a5b00'; Fr.font = '700 12px sans-serif'; Fr.textAlign = 'center'; Fr.textBaseline = 'middle'; Fr.fillText('₹', 0, 1); } else if (q.k === 'star') { Fr.fillStyle = '#ffd21e'; Fr.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, r = i % 2 ? 4 : 9; Fr.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } Fr.fill(); } else { Fr.fillStyle = q.c; Fr.fillRect(-q.s / 2, -q.s / 4, q.s, q.s / 2 + 2); } Fr.restore(); };
  const frame = at => {
    if (over) return; const dt = Math.min(0.05, (at - last) / 1000 || 0.016); last = at; B.clearRect(0, 0, w, h); Fr.clearRect(0, 0, w, h);
    for (const [x, y, s, p] of stars) { B.globalAlpha = quietly ? 0.7 : 0.35 + 0.65 * Math.abs(Math.sin(at / 900 + p)); B.fillStyle = '#fff'; B.fillRect(x * w, y * h, s, s); }
    if (at > next && !quietly) { rocket(); next = at + 700 + Math.random() * 1100; }
    R = R.filter(r => { r.t += dt / r.d; if (r.t >= 1) { burst(r.x, r.y); if (r.loud) play('boom'); return false; } const e = 1 - (1 - r.t) ** 2, x = r.x0 + (r.x - r.x0) * e, y = h * 0.86 + (r.y - h * 0.86) * e; B.globalAlpha = 1; B.strokeStyle = '#ffe9a8'; B.lineWidth = 2; B.beginPath(); B.moveTo(x, y); B.lineTo(x, y + 14 * (1 - r.t) + 3); B.stroke(); return true; });
    B.globalCompositeOperation = 'lighter'; P = P.filter(p => { p.t += dt; if (p.t > p.l) return false; p.vx *= 0.982; p.vy = p.vy * 0.982 + 46 * dt; p.x += p.vx * dt; p.y += p.vy * dt; const a = 1 - p.t / p.l; B.globalAlpha = a * (p.t > p.l * 0.6 ? 0.5 + Math.random() * 0.5 : 1); B.fillStyle = p.c; B.beginPath(); B.arc(p.x, p.y, p.s * (0.5 + a * 0.6), 0, 7); B.fill(); return true; }); B.globalCompositeOperation = 'source-over'; B.globalAlpha = 1;
    Q = Q.filter(q => { q.t += dt; if (q.t > q.l || q.y > h + 30) return false; q.vx *= 0.985; q.vy = q.vy * 0.985 + 520 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.vr * dt; shape(q); return true; });
    if (!quietly) raf = requestAnimationFrame(frame);
  };
  const eye = new ResizeObserver(size); eye.observe(back); size(); if (quietly) { for (const [x, y] of [[0.18, 0.14], [0.8, 0.1], [0.6, 0.26]]) { burst(w * x, h * y, undefined, 30); for (const p of P) if (!p.t) { p.x += p.vx * 0.4; p.y += p.vy * 0.4; p.t = 0.2; } } frame(0); } else raf = requestAnimationFrame(frame);
  return { rocket, paper, stop: () => { over = true; cancelAnimationFrame(raf); eye.disconnect(); } };
}
// The street at night, with the store in the middle.
const TOWN = (() => { const H = [[0, 70, 62], [58, 104, 50], [104, 52, 46], [262, 58, 44], [302, 112, 52], [350, 78, 54]], win = H.flatMap(([x, h, b], i) => Array.from({ length: Math.floor(h / 19) }, (_, r) => Array.from({ length: 3 }, (_, c) => ((i * 7 + r * 5 + c * 3) % 4 ? `<rect${(i + r + c) % 5 ? '' : ' class="fwin"'} x="${x + 8 + c * ((b - 16) / 3)}" y="${150 - h + 9 + r * 18}" width="7" height="9" rx="1"/>` : '')).join('')).flat()).join('');
  return `<svg class="ftown" viewBox="0 0 400 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g fill="#1d0b45">${H.map(([x, h, b]) => `<path d="M${x} ${150 - h}h${b}v${h + 40}h-${b}z"/>`).join('')}</g><g fill="#ffcf5a" opacity=".85">${win}</g><path d="M0 148h400v42H0z" fill="#2a1060"/><path d="M138 92h124v60H138z" fill="#33146f"/><path d="M130 84h140l8 20H122z" fill="#ff4f9a"/><path d="M150 84h20l-2 20h-22zM190 84h20v20h-20zM230 84h20l4 20h-22z" fill="#fff" opacity=".92"/><g fill="#ffe08a"><rect x="150" y="112" width="32" height="36" rx="2"/><rect x="218" y="112" width="32" height="36" rx="2"/></g><rect x="188" y="110" width="24" height="42" rx="2" fill="#150637"/></svg>`; })();
const LIGHTS = `<svg class="flights" viewBox="0 0 400 46" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><path d="M-10 4Q60 44 130 10T270 10T410 4" stroke="#0d0428" stroke-width="2" fill="none"/>${[[14, 17], [46, 25], [80, 24], [112, 16], [146, 6], [180, 9], [214, 13], [248, 12], [282, 6], [316, 6], [350, 8], [384, 7]].map(([x, y], i) => `<circle style="--d:${i * 0.17}s" cx="${x}" cy="${y + 5}" r="5" fill="${COL[i % 6]}"/>`).join('')}</svg>`;

/* ---------- the celebration, over the whole screen ---------- */
// what: { n: the message, l: language, name, sex, opened, today, by: who wrote it, alerts: {state, on}, onOpen, onShut, look: the owner is trying it out }
let now = null; export const celebrating = () => !!now;
export function celebrate(what) {
  if (now) return; const { n, name = '', sex, today, alerts, onOpen, onShut, look } = what, f = n.fest; if (!look) put(AWAY, null); let l = what.l || 0, kind = look ? look.kind : palOf(sex), opened = !!what.opened, pal = null, S = null, step = kind ? (opened ? 'open' : 'gift') : 'pick', hits = 0, i = Math.floor(Math.random() * 7), pokes = [], timers = [], told = opened, asked = false;
  const d = document.createElement('dialog'), $ = s => d.querySelector(s), v = () => ({ n: name, y: f.y, p: fw(l, kind || 'girl') }), t = (k, x) => fw(l, k, { ...v(), ...x }), later = (fn, ms) => timers.push(setTimeout(fn, ms)); d.id = 'fest'; now = d; d.setAttribute('aria-labelledby', 'festh');
  d.innerHTML = `<canvas class="fsky" aria-hidden="true"></canvas>${TOWN}${LIGHTS}<div class="fbar"></div><div class="fmain"></div><canvas class="fpaper" aria-hidden="true"></canvas>`;
  const say = (text, ms = 0) => { const b = $('.fsay'); if (!b) return; b.textContent = text; b.classList.remove('in'); void b.offsetWidth; b.classList.add('in'); clearTimeout(say.t); if (ms) say.t = setTimeout(() => { if (step === 'open' && b.isConnected) say(t('play')); }, ms); };
  const bar = () => { $('.fbar').innerHTML = `${look ? `<div class="ftry"><div role="group" aria-label="Character">${['girl', 'boy'].map(k => `<button type="button" data-f="as" data-v="${k}" aria-pressed="${k === kind}">${PALS[k]}</button>`).join('')}</div><div role="group" aria-label="Language">${LANGS.map((x, j) => `<button type="button" data-f="lang" data-v="${j}" aria-pressed="${j === l}">${x[1]}</button>`).join('')}</div></div>` : ''}<span class="fbr"><button type="button" data-f="sound" aria-pressed="${sound.on}" aria-label="${t('snd')}">${sound.on ? SND.on : SND.off}</button><button type="button" data-f="shut" aria-label="${tr(l, 'close')}">${SND.x}</button></span>`; };
  const head = () => `<h2 id="festh" tabindex="-1">${t(today >= `${f.y}-01-01` ? 'happy' : 'soon')}</h2>`;
  const askRing = () => !look && alerts && alerts.state() === 'off' && !asked;
  const acts = () => (step === 'gift' ? `<button type="button" class="fbtn" data-f="open">${t('open')}</button>` : `${askRing() ? `<div class="fring"><p>${t('ring')}</p><button type="button" class="fbtn" data-f="ring">${tr(l, 'alon')}</button></div>` : ''}<button type="button" class="fbtn${askRing() ? ' two' : ''}" data-f="shut">${look ? 'Close the preview' : t('toapp')}</button>`) + (look ? '' : `<button type="button" class="flink" data-f="other">${t('other')}</button>`);
  const R = rowsOf(n), ours = R.filter(r => !kindOf(r.w)), zepto = KINDS.map(k => [k, R.filter(r => kindOf(r.w) === k)]).filter(x => x[1].length); let j = 0;
  const lines = L => `<ul>${L.map(r => `<li style="--i:${j++}"><span>${rowName(l, r)}</span><b data-n="${r.a}">${inr(r.a)}</b></li>`).join('')}</ul>`;
  // Each bonus of Zepto with what one has to do for it, and its poster. What the owner gives comes after it.
  const prize = () => (j = 0, `<div class="fgot"><h3>${t('can')}</h3>${tick(l, R)}${zepto.map(([k, L]) => `<section class="fz"><h4>${t(k)}</h4>${lines(L)}<ul class="fwhat">${ZNY[k].say.map(s => `<li>${t(s)}</li>`).join('')}</ul><details><summary>${t('poster')}</summary><img src="art/${ZNY[k].poster}.webp" alt="${t(k)}" loading="lazy" width="900" height="1360"></details></section>`).join('')}${zepto.length ? `<p class="fsla"><b>${t('zpay')}</b> ${t('sla')}</p>` : ''}${ours.length ? `<section class="fz">${zepto.length ? `<h4>${t('own')}</h4>` : ''}${lines(ours)}</section>` : ''}${f.note ? `<div class="fnote"><small>${what.by ? t('fromm', { n: html(what.by) }) : t('from')}</small><p>${html(f.note).replace(/\n/g, '<br>')}</p></div>` : ''}</div>`);
  function draw() {
    d.lang = LANGS[l][0]; d.className = `f-${step} ${kind || ''}`; if (pal) pal.stop(); pal = null; bar();
    if (step === 'pick') { $('.fmain').innerHTML = `<h2 id="festh" tabindex="-1">${t('pickh')}</h2><p class="fx">${t('pickx')}</p><div class="fpick">${['girl', 'boy'].map(k => `<button type="button" data-f="pick" data-v="${k}"><span class="fcp" data-pal="${k}" data-rest="idle"></span><b>${t(k)}</b></button>`).join('')}</div>`; const two = [...d.querySelectorAll('.fpick .fcp')].map(e => bring(e, e.dataset.pal)); pal = { stop: () => two.forEach(x => x.stop()) }; two.forEach((x, j) => later(() => x.svg.isConnected && x.do('wave'), 500 + j * 900)); return; }
    $('.fmain').innerHTML = `${head()}<p class="fsay" role="status"></p><div class="fpal"><span class="fyear" aria-hidden="true">${f.y}</span><div class="fbud"></div>${step === 'gift' ? '<i class="fhint" aria-hidden="true"></i>' : ''}</div>${step === 'open' ? prize() : ''}<div class="fact">${acts()}</div>`;
    pal = bring($('.fbud'), kind, { rest: step === 'gift' ? 'hold' : 'idle' });
    if (step === 'gift') { say(t(kind === 'girl' ? 'higirl' : 'hiboy')); later(() => { if (step === 'gift' && !hits) say(t('tapgift')); }, 4200); } else say(t(zepto.length && today === `${f.y - 1}-12-31` ? 'tonight' : 'yours'), 3800);
  }
  const box = () => { const g = d.querySelector('.fbud .gift'), r = g && g.getBoundingClientRect(); return r && r.width ? r : $('.fbud').getBoundingClientRect(); };
  function shake() { hits++; pal.svg.classList.remove('shake'); void pal.svg.getBoundingClientRect(); pal.svg.classList.add('shake'); play('shake'); try { navigator.vibrate && navigator.vibrate(40 + hits * 25); } catch {} if (hits >= 3) return later(unwrap, 330); say(t(hits === 1 ? 'again' : 'once')); }
  function unwrap() {
    if (step !== 'gift') return; step = 'open'; const r = box(); d.classList.add('flash'); pal.do('pop'); play('pop'); S.paper(r.left + r.width / 2, r.top + r.height * 0.3); for (let j = 0; j < 4; j++) later(() => S && !still() && S.rocket(), j * 180); try { navigator.vibrate && navigator.vibrate([60, 40, 160]); } catch {} say(t('yours'));
    if (!told) { told = true; opened = true; if (onOpen) onOpen(); }
    later(() => { if (now !== d) return; draw(); count(); pal.do(kind === 'girl' ? 'cheer' : 'flex'); $('#festh').focus({ preventScroll: true }); }, still() ? 300 : 1150);
  }
  // The amounts run up to what they are.
  const count = () => { if (still()) return; for (const e of d.querySelectorAll('.fgot b[data-n]')) { const to = Number(e.dataset.n), t0 = performance.now(), run = x => { const q = Math.min(1, (x - t0) / 900); e.textContent = inr(to * (1 - (1 - q) ** 3)); if (q < 1 && e.isConnected) requestAnimationFrame(run); else e.textContent = inr(to); }; requestAnimationFrame(run); } later(() => play('coin'), 500); };
  const react = how => { const T = Date.now(); pokes = [...pokes.filter(x => T - x < 3500), T]; if (pokes.length > 5) { how = 'many'; pokes = []; } else if (pal.busy === 'dizzy') return; const [m, w] = answer(l, kind, how, how === 'tap' ? i++ : 0, v()); pal.do(m); say(w, 2600); play(how === 'many' ? 'dizzy' : kind); if (['jump', 'cheer', 'dance'].includes(m) && S && !still()) S.rocket(); };
  const DO = {
    shut: () => d.close(), sound: () => { sound.set(!sound.on); bar(); if (sound.on) play('tap'); }, open: () => { if (step !== 'gift' || hits >= 3) return; hits = 2; shake(); },
    pick: b => { kind = b.dataset.v; if (!look) put(PAL, kind); play(kind); step = opened ? 'open' : 'gift'; draw(); pal.do('wave'); $('#festh').focus({ preventScroll: true }); }, other: () => { step = 'pick'; hits = 0; draw(); $('#festh').focus({ preventScroll: true }); },
    as: b => { kind = b.dataset.v; hits = 0; draw(); play(kind); }, lang: b => { l = Number(b.dataset.v); draw(); },
    ring: async b => { b.disabled = true; const r = await alerts.on(); if (now !== d) return; asked = r !== 'net'; $('.fact').innerHTML = acts(); if (r === 'on') { pal.do('cheer'); say(tr(l, 'alyes')); play('fest'); } else say(tr(l, r === 'net' ? 'jnet' : 'alblockx')); },
  };
  d.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) DO[b.dataset.f](b); });
  // A tap, a swipe and a long press on the character are three different things. A tap on the sky sends up a rocket.
  let at = null, held = 0;
  d.addEventListener('pointerdown', e => { if (e.target.closest('[data-f],.fgot,.fact') || step === 'pick') return; if (e.target.closest('.fpal')) { at = [e.clientX, e.clientY]; clearTimeout(held); held = setTimeout(() => { if (at && step === 'open') { at = null; react('hold'); } }, 560); } else if (e.clientY < innerHeight * 0.6 && S && !still()) S.rocket(e.clientX, e.clientY, true); });
  d.addEventListener('pointerup', e => { if (!at) return; const dx = e.clientX - at[0], dy = e.clientY - at[1]; at = null; clearTimeout(held); if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx)) return; if (step === 'gift') { const g = box(); if (hits < 3 && (e.clientY > g.top - 26 || Math.abs(dx) > 40)) shake(); else if (hits < 3) { pal.do('jump'); play(kind); say(t('tapgift')); } } else if (step === 'open' && !(pal.busy === 'pop')) react(Math.abs(dx) > 40 ? 'swipe' : 'tap'); });
  d.addEventListener('pointercancel', () => { at = null; clearTimeout(held); }); d.addEventListener('contextmenu', e => e.target.closest('.fpal') && e.preventDefault());
  d.addEventListener('close', () => { now = null; timers.forEach(clearTimeout); clearTimeout(say.t); if (pal) pal.stop(); if (S) S.stop(); d.remove(); if (onShut) onShut({ opened, kind }); });
  document.body.append(d); draw(); d.showModal(); $('#festh').focus({ preventScroll: true }); S = sky($('.fsky'), $('.fpaper')); if (step === 'open') count(); else if (step === 'gift') pal.do('wave'); play('fest');
}
export const stopFest = () => now && now.close();

/* ---------- the small friend at the edge of the screen ---------- */
// They stay on the main screens until the last day of the celebration, and answer to what the person does there.
const SAY = { pay: k => (k === 'girl' ? 'look' : 'lookboy'), sent: () => 'sent', news: () => 'news', prize: () => 'prize', goal: () => 'goal', woke: k => (k === 'girl' ? 'woke' : 'wokeboy'), waiting: () => 'waiting' };
const DOES = { pay: () => 'cover', paid: () => 'peek', sent: () => 'thumbs', news: () => 'point', prize: () => 'cheer', goal: k => (k === 'girl' ? 'jump' : 'flex'), woke: () => 'oh', waiting: () => 'point', tab: () => 'wave' };
export const friend = (() => {
  let e = null, pal = null, c = null, i = 0, idle = 0, shut = 0, asleep = false; const pokes = [];
  const nap = () => { clearTimeout(idle); idle = setTimeout(() => { if (pal && !document.hidden) { asleep = true; pal.rest('sleep'); } }, 28000); }, base = () => (c.waiting ? 'hold' : 'idle');
  const wake = ev => { if (!pal) return; nap(); if (!asleep) return; asleep = false; pal.rest(base()); if (ev && ev.target && e.contains(ev.target)) return; pal.do('oh'); };
  const say = (text, off) => { const b = e.querySelector('.pls'); b.innerHTML = `<span role="status">${html(text)}</span>${off ? `<button type="button" data-p="off">${fw(c.l, 'hide', { p: fw(c.l, c.kind) })}</button>` : ''}`; b.hidden = false; b.classList.remove('in'); void b.offsetWidth; b.classList.add('in'); clearTimeout(shut); shut = setTimeout(() => { b.hidden = true; }, off ? 4200 : 3000); };
  const poke = () => { if (c.waiting) return c.open(); const T = Date.now(); while (pokes.length && T - pokes[0] > 3500) pokes.shift(); pokes.push(T); const many = pokes.length > 5; if (many) pokes.length = 0; else if (pal.busy === 'dizzy') return; const was = asleep; if (asleep) { asleep = false; pal.rest(base()); } nap(); if (was) { pal.do('oh'); say(fw(c.l, SAY.woke(c.kind)), true); return play(c.kind); } const [m, w] = answer(c.l, c.kind, many ? 'many' : 'tap', i++, { n: c.name }); pal.do(m); say(w, true); play(many ? 'dizzy' : c.kind); };
  const end = () => { if (!e) return; clearTimeout(idle); clearTimeout(shut); pal.stop(); e.remove(); e = pal = null; document.body.classList.remove('haspal'); removeEventListener('pointerdown', wake); removeEventListener('scroll', wake); };
  return {
    // c: {on, kind, l, name, waiting: the gift is still closed, open, off}
    sync(x) {
      if (!x.on || !x.kind || get(AWAY) === x.id) return end(); const same = c && e && c.kind === x.kind && c.waiting === x.waiting && c.l === x.l; c = x; if (same) return;
      if (!e) { e = document.createElement('div'); e.id = 'pal'; e.innerHTML = '<div class="pls" hidden></div><button type="button" class="plb" data-p="poke"><span class="plx"></span></button>'; e.addEventListener('click', ev => { const b = ev.target.closest('[data-p]'); if (!b) return; if (b.dataset.p === 'off') { put(AWAY, c.id); end(); return c.off && c.off(); } poke(); }); document.body.append(e); document.body.classList.add('haspal'); addEventListener('pointerdown', wake, { passive: true }); addEventListener('scroll', wake, { passive: true }); }
      e.lang = LANGS[c.l][0]; e.querySelector('.plb').setAttribute('aria-label', fw(c.l, c.waiting ? 'waiting' : c.kind)); if (pal) pal.stop(); asleep = false; pal = bring(e.querySelector('.plx'), c.kind, { rest: base() }); nap(); if (c.waiting) setTimeout(() => pal && c.waiting && !celebrating() && say(fw(c.l, 'waiting')), 1200);
    },
    // Something happened in the app. `quietly` moves without words.
    react(what, quietly) { if (!pal || !e || celebrating() || !DOES[what]) return; if (asleep) { asleep = false; pal.rest(base()); } nap(); e.querySelector('.pls').hidden = true; pal.do(DOES[what](c.kind)); if (SAY[what] && !quietly) say(fw(c.l, SAY[what](c.kind))); },
    stop: end, get there() { return !!e; },
  };
})();
