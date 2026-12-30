// Chinni or Rocky all over the app. On the first screen they are big, in a picture of their own (`big`); everywhere else a small one walks along the bottom of the screen.
// On each screen they say something that cheers the person up, chosen by what the screen shows about them (`show`), sometimes something funny. The words are in coach-words.js.
// They answer to a tap, react to what the person does (`react`), and stay away for whoever sent them away.
import { bring, PALS, MOVES } from './buddy.js';
import { LIKES, LITTLE } from './acts.js';
import { play, sfx, canRing, atTouch } from './chime.js';
import { speak, hush, speaking, recorded } from './voice.js';
import { hushVoice, stopTalk } from './palvoice.js';
import { fw, answer } from './fest-words.js';
import { TIPS } from './coach-words.js';
import { celebrating, palOf, setPal, TOWN, LIGHTS } from './fest.js';
import { LANGS } from './lang.js';
import { EMO, emoteFor } from './emotes.js';

const AWAY = 'fm-pal-away', get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches, html = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), any = L => L[Math.floor(Math.random() * L.length)];
// What happens in the app: the movement, and the words with it.
const SAY = { pay: k => (k === 'girl' ? 'look' : 'lookboy'), sent: () => 'sent', news: () => 'news', prize: () => 'prize', woke: k => (k === 'girl' ? 'woke' : 'wokeboy') }, DOES = { pay: () => 'cover', paid: () => 'peek', sent: () => 'thumbs', news: () => 'point', prize: () => 'cheer', woke: () => 'oh', shut: () => 'peek', saved: () => 'thumbs', came: () => 'point' };
// The new year that is celebrated on a day: from 20 December to 10 January.
export const yearAt = d => { const [y, m, dd] = d.split('-').map(Number); return m === 12 && dd >= 20 ? y + 1 : m === 1 && dd <= 10 ? y : 0; };
// A firework that opens and fades by itself, drawn once.
const FIRE = c => `<svg viewBox="-50 -50 100 100" aria-hidden="true"><g stroke="${c}" stroke-width="3.500" stroke-linecap="round">${Array.from({ length: 14 }, (_, i) => `<path d="M0-${i % 2 ? 13 : 9}V-${i % 2 ? 44 : 33}" transform="rotate(${(i * 360) / 14})"/>`).join('')}</g><g fill="#fff">${Array.from({ length: 7 }, (_, i) => `<circle cy="-46" r="2.600" transform="rotate(${(i * 360) / 7 + 26})"/>`).join('')}</g></svg>`, COL = ['#ffd21e', '#ff5aa5', '#6ff0ff', '#9dff8a', '#ff8a3c'];
// The string of lights, as often as the screen is wide.
const STRING = () => { const n = Math.max(1, Math.round((document.body.classList.contains('staff') ? Math.min(innerWidth, 560) : innerWidth) / 420)), [, open, body] = LIGHTS.match(/^(<svg[^>]*>)(.*)<\/svg>$/s); return `${open.replace('0 0 400', `0 0 ${400 * n}`)}${Array.from({ length: n }, (_, i) => `<g transform="translate(${400 * i} 0)">${body}</g>`).join('')}</svg>`; };
const SCENE = y => `<span class="hsky" aria-hidden="true">${y ? COL.map((c, i) => `<i class="hfw f${i}">${FIRE(c)}</i>`).join('') : ''}</span>${TOWN}${y ? `${STRING()}<span class="hyear" aria-hidden="true">${y}</span>` : ''}`;
/* Where the big one goes: an empty place on the page. It is filled by `show`, and the same picture moves into the new place when the page is drawn again. */
export const heroPlace = () => '<div class="hero" data-hero></div>';

function mate(big) {
  let e = null, pal = null, c = null, look = null, i = 0, idle = 0, shut = 0, asleep = false, met = false, x = 0, leg = null, step = 0, ends = 0, off = false; const pokes = [], act = (m, vol = 0.4) => { pal.do(m); sfx(c.kind, m, vol); }, $ = s => e.querySelector(s), who = () => (big ? $('.plb') : e);
  // They walk from the right side to the left and back, and do something small at each end. x: how far they are from their place on the right, 0 or less.
  const SPEED = big ? 52 : 46, size = () => $('.plb').offsetWidth || 90, room = () => Math.max(0, big ? e.clientWidth - size() - 20 : Math.min(innerWidth, 560) - size() - 16), side = () => e && e.classList.toggle('lft', big ? x < -room() / 2 : x < (innerWidth - size()) / 2);
  // The small one lives on the bar at the bottom: it walks along the bar's top edge and stops under the tab that is open.
  // In the owner's wide screen the bar is a column at the side, and it sits at the foot of it.
  const bar = () => document.querySelector('.mnav') || document.querySelector('#nav:not([hidden])');
  const tabNow = () => { const n = bar(); if (!n) return null; const r = n.getBoundingClientRect(), b = n.querySelector('[aria-current="page"]'), s = size(), v = (b && b.dataset.v) || ''; if (r.height > r.width * 1.6) return { v, x: Math.max(0, r.width / 2 - s / 2), y: Math.round(innerHeight - r.bottom + 12) }; const c = b ? b.getBoundingClientRect().left + b.getBoundingClientRect().width / 2 : innerWidth / 2; return { v, x: Math.max(4, Math.min(innerWidth - s - 4, c - s / 2)), y: null }; };
  // A small picture that pops above the head for a moment: the tab just opened, a win, a yawn (emotes.js).
  let emo = null, emoT = 0, snore = 0;
  const emote = (name, ms = 1800) => { if (!e || big || !EMO[name]) return; if (!emo || !emo.isConnected) { emo = document.createElement('span'); emo.className = 'ple'; emo.setAttribute('aria-hidden', 'true'); e.append(emo); } emo.innerHTML = EMO[name]; emo.classList.remove('in'); void emo.offsetWidth; emo.classList.add('in'); clearTimeout(emoT); emoT = setTimeout(() => emo && emo.classList.remove('in'), ms); };
  const ENDS = big ? { girl: ['twirl', 'wave', 'kiss', 'giggle', 'dance', 'jump', 'love', ...LIKES.girl], boy: ['flex', 'cool', 'wave', 'dance', 'jump', ...LIKES.boy] } : { girl: ['twirl', 'wave', 'kiss', 'giggle', ...LITTLE.girl], boy: ['flex', 'cool', 'thumbs', 'wave', ...LITTLE.boy] };
  // Everything they can do comes once, in a new order each time, before anything comes again.
  let deck = [], of = ''; const next1 = () => { if (!deck.length || of !== c.kind) { of = c.kind; deck = [...ENDS[c.kind]]; for (let j = deck.length - 1; j > 0; j--) { const r = Math.floor(Math.random() * (j + 1)); [deck[j], deck[r]] = [deck[r], deck[j]]; } } return deck.pop(); };
  const halt = () => { clearTimeout(step); if (!leg) return; x = parseFloat(getComputedStyle(who()).translate) || 0; who().style.translate = `${x}px 0`; leg.cancel(); leg = null; pal.walk(0); side(); }, next = ms => { clearTimeout(step); step = setTimeout(stroll, ms); };
  const go = (to, speed, then) => { const from = x; leg = who().animate([{ translate: `${from}px 0` }, { translate: `${to}px 0` }], { duration: Math.max(200, (Math.abs(to - from) / speed) * 1000), fill: 'forwards' }); pal.walk(to > from ? 1 : -1, speed); const mine = leg; leg.onfinish = () => { if (leg !== mine) return; halt(); x = to; who().style.translate = `${x}px 0`; side(); if (then) then(); }; };
  const trick = () => { const m = c.waiting ? any(['wave', 'jump']) : next1(); if (ends++ < 6) act(m, 0.14); else pal.do(m); };
  // Now and then the other one walks by in the street behind, does something and goes on.
  let pass = 0, guest = null; const home = () => { clearTimeout(pass); if (guest) { guest.p.stop(); guest.g.remove(); guest = null; } }, soon = ms => { clearTimeout(pass); pass = setTimeout(walkBy, ms); };
  async function walkBy() {
    soon(34000 + Math.random() * 18000); if (!e || !pal || guest || !e.isConnected || document.hidden || still() || !c.kind || celebrating() || speaking() || e.classList.contains('away') || document.querySelector('dialog[open]') || document.body.matches('.showing,.talk,.picking,.typing')) return;
    const g = document.createElement('div'), k = c.kind === 'girl' ? 'boy' : 'girl', W = e.clientWidth; g.className = 'hguest'; g.setAttribute('aria-hidden', 'true'); e.append(g); const p = bring(g, k, { eyes: false }), me = (guest = { g, p }), w = g.offsetWidth, right = Math.random() < 0.5, from = right ? -w - 30 : W + 30, to = right ? W + 30 : -w - 30, mid = Math.min(W - w - 8, Math.max(8, W * (x < -room() / 2 ? 0.74 : 0.16)));
    const run = (a, b) => { p.walk(b > a ? 1 : -1, 46); return g.animate([{ transform: `translateX(${a}px)` }, { transform: `translateX(${b}px)` }], { duration: (Math.abs(b - a) / 46) * 1000, fill: 'forwards' }).finished.catch(() => {}); }, wait = ms => new Promise(r => setTimeout(r, ms)), here = () => guest === me;
    await run(from, mid); if (!here()) return; p.walk(0); p.do('wave'); await wait(1200); if (!here()) return; if (!pal.busy && !leg && !speaking() && !c.waiting) pal.do('wave'); await wait(1300); if (!here()) return; const m = any(LIKES[k]); p.do(m); await wait(MOVES[m][0] + 300); if (!here()) return; await run(mid, to); if (here()) { p.stop(); g.remove(); guest = null; }
  }
  function stroll() {
    if (!pal || !e || asleep || leg || off || hear || still()) return; if (!e.isConnected || document.hidden || pal.busy || speaking() || !$('.pls').hidden || document.body.matches('.showing,.talk,.picking') || celebrating() || e.classList.contains('away')) return next(1500);
    if (!big) {
      const T = tabNow(); if (!T) return next(2500); if (T.y != null) e.style.bottom = `${T.y}px`;
      if (Math.abs(T.x - x) > 2) return go(T.x, SPEED, () => { trick(); next(4200 + Math.random() * 2400); });
      trick(); return next(5200 + Math.random() * 3500);
    }
    if (room() < 60 || Math.random() < 0.6) { trick(); return next(4300 + Math.random() * 1800); } x = Math.max(x, -room()); go(x < -room() / 2 ? 0 : -room(), SPEED, () => { trick(); next(3900 + Math.random() * 1500); });
  }
  const nap = () => { clearTimeout(idle); idle = setTimeout(() => { if (pal && !document.hidden && !speaking() && !hear) { halt(); asleep = true; pal.rest('sleep'); emote('zzz', 4200); clearInterval(snore); snore = setInterval(() => asleep && !document.hidden && emote('zzz', 4200), 6000); } }, 90000); }, base = () => (c.waiting ? 'hold' : 'idle'), up = () => { if (asleep) { asleep = false; pal.rest(base()); } nap(); };
  // While the microphone is open (palvoice.js): it wakes, stands still and listens — hand at the ear, the lines moving.
  let hear = false; const listen = on => { if (!pal || !e) return; hear = !!on; pal.listen(hear); if (hear) { up(); halt(); clearTimeout(step); } else if (e.isConnected && !off) { nap(); next(2600); } };
  const wake = ev => { if (!pal) return; nap(); if (!asleep) return; asleep = false; clearInterval(snore); pal.rest(base()); next(2500); if (ev && ev.target && e.contains(ev.target)) return; act('oh', 0.2); };
  // The words stand in a bubble: above the small one, beside the big one, who steps aside for it. o: {sub: a second line, hide: with the button that sends them away, ms}
  const say = (text, o = {}) => {
    if (big || !leg) halt(); next((o.ms || 3400) + 1400); clearTimeout(emoT); if (emo) emo.classList.remove('in'); if (big && room() > 60) { const to = x < -room() / 2 ? -room() : 0; if (Math.abs(to - x) > 4) go(to, 420); else { x = to; who().style.translate = `${x}px 0`; } e.classList.toggle('lft', to < 0); }
    const b = $('.pls'); b.innerHTML = `<span role="status">${html(text)}</span>${o.sub ? `<small>${html(o.sub)}</small>` : ''}${o.hide ? `<button type="button" data-p="off">${fw(c.l, 'hide', { p: fw(c.l, c.kind) })}</button>` : ''}`; b.hidden = false; b.classList.remove('in'); void b.offsetWidth; b.classList.add('in'); clearTimeout(shut); shut = setTimeout(() => { if (e) $('.pls').hidden = true; }, o.ms || 3400);
  };
  const poke = () => {
    halt(); next(4500); if (c.waiting) return c.open(); const T = Date.now(); while (pokes.length && T - pokes[0] > 3500) pokes.shift(); pokes.push(T); const many = pokes.length > 5; if (many) pokes.length = 0; else if (pal.busy === 'dizzy') return; const was = asleep; up(); talking++; const tell = w => { say(w, { hide: !big, ms: 4400 }); speak(w, { l: c.l, kind: c.kind, pal }); };
    emote(any(['heart', 'laugh', 'star', 'spark', 'note']), 1400);
    if (was) { act('oh'); return tell(fw(c.l, SAY.woke(c.kind))); } if (!met && c.name) { met = true; act('wave'); return tell(fw(c.l, 'hey', { n: c.name })); } const [m, w] = answer(c.l, c.kind, many ? 'many' : 'tap', i++, { n: c.name }); act(m); tell(w);
  };
  const tap = ev => {
    const b = ev.target.closest('[data-p]'); if (!b) { if (big && !ev.target.closest('.pls') && c.year && !still()) { const r = $('.hsky').getBoundingClientRect(), f = document.createElement('i'); f.className = 'hfw one'; f.innerHTML = FIRE(any(COL)); f.style.cssText = `left:${ev.clientX - r.left}px;top:${ev.clientY - r.top}px`; $('.hsky').append(f); setTimeout(() => f.remove(), 1300); play('boom', false, 0.5); } return; }
    if (b.dataset.p === 'pick') { setPal(b.dataset.v); return c.picked && c.picked(); } if (b.dataset.p === 'off') { put(AWAY, '1'); hush(); return c.off && c.off(fw(c.l, 'hid', { p: fw(c.l, c.kind) })); } if (b.dataset.p === 'poke' && talkFn && talkFn() !== false) return; poke();
  };
  const FIG = (p, v) => `<button type="button" class="plb" data-p="${p}"${v ? ` data-v="${v}"` : ''}><span class="plx"></span></button>`, stop = () => { if (!e) return; if (!celebrating()) hush(); if (pal) halt(); clearTimeout(step); clearTimeout(emoT); clearInterval(snore); x = 0; emo = null; clearTimeout(idle); clearTimeout(shut); home(); if (pal) pal.stop(); if (look) look.disconnect(); e.remove(); e = pal = null; if (!big) document.body.classList.remove('haspal'); removeEventListener('pointerdown', wake); removeEventListener('scroll', wake); };
  return {
    // o: {kind, l, name, year, waiting: the gift is still closed, open, off, picked}. Without a kind the big place shows both, and the person takes one.
    sync(o, place) {
      const same = c && e && (!big || place || e.isConnected) && c.kind === o.kind && c.none === o.none && c.waiting === o.waiting && c.l === o.l && c.year === o.year, back = e && c && c.kind === o.kind && c.none === o.none && c.year === o.year; c = o; if (big && e && place) place.replaceWith(e); if (same) return;
      if (e && !back) { const at = big && document.createElement('div'); if (at) { e.replaceWith(at); place = at; } stop(); }
      if (!e) {
        e = document.createElement('div'); e.setAttribute('translate', 'no'); e.addEventListener('click', tap); const figs = c.none ? '' : c.kind ? FIG('poke') : FIG('pick', 'girl') + FIG('pick', 'boy');
        if (big) { e.className = `hero${c.year ? ' ny' : ''}${c.kind || c.none ? '' : ' two'}`; e.innerHTML = `${SCENE(c.year)}<div class="pls" hidden></div>${figs}`; place.replaceWith(e); look = 'IntersectionObserver' in window ? new IntersectionObserver(([x]) => x.target.classList.toggle('away', !x.isIntersecting)) : null; if (look) look.observe(e); } else { e.id = 'pal'; e.innerHTML = `<div class="pls" hidden></div>${figs}`; document.body.append(e); document.body.classList.add('haspal'); const T = tabNow(); x = T ? T.x : innerWidth - size() - 8; e.style.translate = `${x}px 0`; if (T && T.y != null) e.style.bottom = `${T.y}px`; side(); }
        addEventListener('pointerdown', wake, { passive: true }); addEventListener('scroll', wake, { passive: true });
      }
      e.lang = LANGS[c.l][0]; off = false; asleep = false; for (const b of e.querySelectorAll('.plb')) b.setAttribute('aria-label', fw(c.l, c.waiting ? 'waiting' : b.dataset.v || c.kind)); if (pal) { halt(); pal.stop(); pal = null; } if (c.none) return;
      if (!c.kind) { const L = [...e.querySelectorAll('.plb')].map(b => bring(b.firstChild, b.dataset.v)); L.forEach((p, j) => setTimeout(() => p.svg.isConnected && p.do('wave'), 700 + j * 900)); pal = { stop: () => L.forEach(p => p.stop()) }; const b = $('.pls'); b.innerHTML = `<span>${fw(c.l, 'pickx')}</span>`; b.hidden = false; return; }
      pal = bring($('.plx'), c.kind, { rest: base() }); nap(); next(2600); if (big) { home(); soon(20000 + Math.random() * 9000); }
      if (big && !landed) { landed = true; if (!still() && !c.waiting && !celebrating()) { e.classList.add('drop'); act('land', 0.3); } }
    },
    // Says lines one after the other: [movement, words, second line]. Gives back nothing; `done` is called after the last one.
    tell(L, aloud, done) { const id = ++talking; L = [...L]; up(); const one = () => { if (id !== talking || !e || !pal) return; const y = L.shift(); if (!y) return done && done(); const [m, w, sub] = y, ms = Math.max(3400, w.length * 85); if (aloud) act(m, 0.32); else pal.do(m); say(w, { sub, ms: ms + 900 }); const t0 = performance.now(), then = () => setTimeout(one, Math.max(350, (L.length ? 1500 : ms) - (performance.now() - t0))); if (aloud) speak(w, { l: c.l, kind: c.kind, pal, done: then }); else setTimeout(one, ms); }; one(); },
    // Something happened in the app. `quietly` moves without words.
    react(what, quietly) { if (!pal || !e || !c.kind || off || celebrating() || !DOES[what]) return; up(); halt(); next(4000); talking++; $('.pls').hidden = true; act(DOES[what](c.kind)); const w = TIPS[what] && !SAY[what] ? (pickOne(what, c.l) || [])[1] : SAY[what] && fw(c.l, SAY[what](c.kind)); if (w && !quietly) { remember(w); hushVoice(); say(w); speak(w, { l: c.l, kind: c.kind, pal }); } },
    // A screen where people read and write: they walk out of the picture when they have said their line.
    leave() { if (!e || !pal || big) return; halt(); clearTimeout(step); $('.pls').hidden = true; off = true; const gone = () => { if (off && e) stop(); }; if (still()) return gone(); go(innerWidth + 40, 190, gone); },
    stop, listen, emote: name => emote(name), bubble(text, ms = 5000) { if (!e || !pal) return; up(); say(text, { ms }); },
    // The character's own recorded voice for an answer of the voice chat (palvoice.js): true when it has a recording of the words.
    async voice(text, l, done) { if (!pal || !e || !text) return false; const lg = l == null ? c.l : l; if (!(await recorded(text, lg, c.kind))) return false; if (!pal || !e) return false; up(); next(4500); talking++; const shown = text.replace(/\u0001/g, ' '); say(shown, { ms: Math.max(3400, shown.length * 85) + 700 }); speak(text, { l: lg, kind: c.kind, pal, done: () => done && done() }); return true; }, toTab() { if (big || !e || !pal || off) return; const T = tabNow(); if (!T) return; if (asleep) { asleep = false; clearInterval(snore); pal.rest(base()); nap(); } if (T.y != null) e.style.bottom = `${T.y}px`; halt(); if (Math.abs(T.x - x) <= 2) return; if (still()) { x = T.x; e.style.translate = `${x}px 0`; side(); } else go(T.x, SPEED); }, get there() { return !!e; }, get kind() { return c && c.kind; },
  };
}
// The tab that is open on the bottom bar: its emote pops above the character whenever it changes (the walk to it is in stroll).
let tabSeen = '';
const tabKey = () => { const n = document.querySelector('.mnav') || document.querySelector('#nav:not([hidden])'), b = n && n.querySelector('[aria-current="page"]'); return (b && b.dataset.v) || ''; };
let talking = 0, landed = false, talkFn = null; const small = mate(false), large = mate(true), act = () => (large.there ? large : small);
// What happens when the character is tapped: it listens and answers aloud (palvoice.js, set by each app with its own data).
export const setTalk = fn => { talkFn = fn; };

/* ---------- which line, on which screen ---------- */
const seen = new Map(), used = {}, voiced = new Map(), QUIET = 3 * 6e4, AGAIN = 30 * 6e4; let cur = { key: '' }, timer = 0, met = 0, left = 0, silent = false;
const busy = () => celebrating() || document.hidden || !!document.querySelector('dialog[open]') || document.body.matches('.showing,.talk,.picking,.typing');
// The strongest line the first time, then the others, and after them something funny.
// The lines said lately: a line that was just said is not said again while its key has another one, so moving between the screens
// does not bring the same words twice.
const recent = [], remember = w => { if (!w) return; recent.push(w); if (recent.length > 40) recent.shift(); };
// A line of a key that was not said lately, picked at random: what they say when a button is tapped.
const pickOne = (k, l) => { const V = TIPS[k]; if (!V || !V.length) return null; const s = Math.floor(Math.random() * V.length); for (let i = 0; i < V.length; i++) { const x = V[(s + i) % V.length], w = x[l + 1] || x[1]; if (!recent.includes(w)) { remember(w); return [x[0], w]; } } const x = V[s], w = x[l + 1] || x[1]; remember(w); return [x[0], w]; };
const pick = (o, n) => { const L = [...o.tips.filter(k => TIPS[k]), o.fun], k = L[n % L.length], V = TIPS[k]; if (!V) return null; const start = (used[k] = (used[k] ?? (k === o.fun ? Math.floor(Math.random() * V.length) - 1 : -1)) + 1); let j = -1; for (let i = 0; i < V.length; i++) { const x = (start + i) % V.length, w = V[x][o.l + 1] || V[x][1]; if (!recent.includes(w)) { j = x; break; } } if (j < 0) j = start % V.length; used[k] = j; const w = V[j][o.l + 1] || V[j][1]; remember(w); return [V[j][0], w, k === L[0] ? o.sub : '']; };
function speakUp() {
  const o = cur.o; if (!o || cur.told) return; if (busy() || speaking()) { timer = setTimeout(speakUp, 700); return; } cur.told = true; const m = act(), n = seen.get(o.view) || 0, now = Date.now(); seen.set(o.view, n + 1); if (!m.there || !m.kind) return; let L;
  if (o.waiting && o.hero) L = [['jump', fw(o.l, 'waiting')]]; else { L = [pick(o, n)]; if (now - met > AGAIN) { const g = TIPS[o.hello], hey = o.name ? `${fw(o.l, 'hey', { n: o.name })} ` : ''; if (g && o.tips[0] !== o.hello) L.unshift([g[0][0], hey + (g[0][o.l + 1] || g[0][1])]); else L[0][1] = hey + L[0][1]; } } met = now;
  remember(L[0][1]); cur.lines = L; const loud = now - (voiced.get(cur.key) || 0) > QUIET; if (loud) voiced.set(cur.key, now); if (!canRing()) wait(); m.tell(L, loud, ended);
}
const ended = () => { const o = cur.o; if (!o || !cur.told) return; clearTimeout(timer); if (o.visit) { timer = setTimeout(() => small.leave(), 700); return; } if (o.hero && !o.waiting) timer = setTimeout(() => { if (cur.o === o && !busy() && large.there && !speaking() && !document.querySelector('.hero.away')) { const n = seen.get(o.view) || 0; seen.set(o.view, n + 1); large.tell([pick(o, n)], false, ended); } else if (cur.o === o) ended(); }, 24000 + Math.random() * 9000); };
// A phone lets nothing sound before the first touch. What was only shown is said then, if the person is still on that screen.
let waits = null, quietUntil = 0; const wait = () => { if (waits) return; waits = atTouch(() => { waits = null; const o = cur.o; if (o && cur.told && cur.lines && !busy() && act().there) setTimeout(() => Date.now() > quietUntil && cur.o === o && !speaking() && act().tell(cur.lines, true, ended), 250); }); };
export const friend = {
  // Each time a screen is drawn. o: {on, view, about: what of it is open, tips: the lines that fit, best first, sub, fun, hello: the greeting, hero: the place of the big one, visit: they go again, kind, l, name, year, waiting, open, off, picked}
  show(o) {
    if (door.length) shutDoor();
    const away = this.away, place = o.hero, alone = !o.kind || away, first0 = o.hero && !landed && !still() ? 1250 : 750; let first = first0; if (!o.on) { small.stop(); if (!o.hero) large.stop(); if (!o.hero) { cur = { key: '' }; clearTimeout(timer); return; } }
    const c = { kind: o.kind, none: away, l: o.l, name: o.name, year: o.year, waiting: !!o.waiting, open: o.open, off: o.off, picked: o.picked }, key = `${o.view}|${o.about || ''}|${o.kind}|${o.l}|${!!o.waiting}|${away}`, news = key !== cur.key; if (news) { clearTimeout(timer); talking++; hushVoice(); stopTalk(false, true); if (speaking() && !celebrating()) hush(); }
    if (place) { small.stop(); large.sync(c, place === true ? null : place); } else { large.stop(); if (alone) small.stop(); else if (news || !o.visit) { small.sync(c); const tk = tabKey(); if (tk && tk !== tabSeen) { tabSeen = tk; if (!still()) small.emote(emoteFor(tk)); small.toTab(); first = Math.max(first, 1900); } } }
    if (!news) { if (cur.o) Object.assign(cur.o, { open: o.open, off: o.off, picked: o.picked, tips: o.tips, sub: o.sub }); return; } cur = { key, o: { ...o, hero: !!place }, told: false }; if (alone || !o.on) return; timer = setTimeout(speakUp, first);
  },
  react: (what, quietly) => { if (!friend.away) act().react(what, quietly); },
  emote: name => { if (!friend.away) act().emote(name); },
  // The microphone is open (palvoice.js): the character stands and listens, hand at the ear.
  listen: on => { if (!friend.away) act().listen(on); },
  // What the character heard and what it answers, in its bubble (palvoice.js).
  bubble: (text, ms) => { if (!friend.away) act().bubble(text, ms); },
  // An answer said in the character's own recorded voice (palvoice.js); false when it has no recording of the words.
  voice: (text, l, done) => (friend.away ? Promise.resolve(false) : act().voice(text, l, done)),
  // No screen line comes over the top while the person is talking to the character.
  quiet: () => { clearTimeout(timer); if (cur) cur.told = true; if (waits) { waits(); waits = null; } quietUntil = Date.now() + 9000; talking++; },
  // Something was done on a screen where nobody stands: they look in, say it, and go again.
  drop(what) { const o = cur.o; if (friend.away || !o || !o.kind || busy()) return; if (large.there) return large.react(what); clearTimeout(timer); small.sync({ kind: o.kind, l: o.l, name: o.name, year: o.year, waiting: false, open: o.open, off: o.off }); small.react(what); if (o.visit) timer = setTimeout(() => small.leave(), 3600); },
  // Someone chose Chinni, Rocky or nobody.
  choose(v) { if (PALS[v]) { setPal(v); put(AWAY, null); voiced.clear(); cur.key = ''; met = 0; } else { put(AWAY, '1'); small.stop(); hush(); } },
  // The person sent them away: then nobody comes with a message either.
  get away() { return !!get(AWAY); }, stop() { small.stop(); large.stop(); clearTimeout(timer); cur = { key: '' }; seen.clear(); }, get there() { return act().there; },
};
// Nobody stands in the way of someone who types.
const FIELD = e => e.target && e.target.matches && e.target.matches('textarea,select,input:not([type=checkbox],[type=radio],[type=file],[type=range])'); document.addEventListener('focusin', e => document.body.classList.toggle('typing', FIELD(e))); document.addEventListener('focusout', () => document.body.classList.remove('typing'));
document.addEventListener('visibilitychange', () => { if (document.hidden) left = Date.now(); else if (left && Date.now() - left > AGAIN) { cur.told = false; voiced.clear(); met = 0; clearTimeout(timer); timer = setTimeout(speakUp, 1200); } });
// The three buttons to choose who comes along. `at` is what a button does in this app.
export const chooser = (l, kind, at) => `<div class="palc" role="group" aria-label="${fw(l, 'with')}" translate="no">${['girl', 'boy', ''].map(k => `<button type="button" ${at} data-v="${k || 'none'}" aria-pressed="${friend.away ? !k : k === kind}">${k ? `<span class="fcp" data-pal="${k}" data-rest="idle" aria-hidden="true"></span>` : '<span class="pno" aria-hidden="true"></span>'}<b>${fw(l, k || 'nobody')}</b></button>`).join('')}</div>`;
// The street with both of them, for a page before anybody is logged in. They do something in turns, and a tap makes them do something too.
let door = [], turns = 0; const shutDoor = () => { clearInterval(turns); door.forEach(p => p.stop()); door = []; };
export const poster = (place, year) => {
  shutDoor(); place.className = `hero two${year ? ' ny' : ''}`; place.innerHTML = `${SCENE(year)}${['girl', 'boy'].map(k => `<button type="button" class="plb" tabindex="-1" aria-label="${PALS[k]}"><span class="plx"></span></button>`).join('')}`; const B = [...place.querySelectorAll('.plb')], mine = (door = B.map((b, i) => bring(b.firstChild, i ? 'boy' : 'girl')));
  B.forEach((b, i) => { b.onclick = () => { const m = any(['wave', 'dance', 'jump', ...LIKES[mine[i].kind]]); mine[i].do(m); sfx(mine[i].kind, m, 0.4); }; }); mine.forEach((p, i) => setTimeout(() => p.svg.isConnected && p.do('wave'), 600 + i * 800));
  let n = 0; turns = setInterval(() => { if (door !== mine || !place.isConnected) { if (door === mine) shutDoor(); return; } const p = mine[n++ % 2]; if (!document.hidden && !still() && !p.busy) p.do(any(LIKES[p.kind])); }, 4300);
};
export { palOf };
