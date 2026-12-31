// The Happy New Year wish for everyone: a card on the first screen of the Staff app and of the Owner app,
// and a greeting over the whole screen, with fireworks, the year, and Chinni or Rocky.
// It shows from 6 in the evening of 31 December to the end of 2 January, and opens by itself once a day
// on 31 December and on 1 January. Nothing here is money: the New Year bonus is fest.js.
import { sky, TOWN, LIGHTS } from './fest.js';
import { bring } from './buddy.js';
import { play, music, wakeUp, atTouch } from './chime.js';
import { speak, hush } from './voice.js';
import { fw } from './fest-words.js';
import { LANGS, tr } from './lang.js';

// The wish is on from 6 in the evening of 31 December to the end of 2 January. auto: the greeting opens by itself that day.
export const wishAt = (date, hour = 0) => {
  const [y, m, d] = String(date || '').split('-').map(Number);
  if (m === 12 && d === 31) return hour >= 18 ? { y: y + 1, auto: true } : null;
  if (m === 1 && d <= 2) return { y, auto: d === 1 };
  return null;
};
// The day on which the greeting already opened by itself, so that it comes once a day.
const KEY = 'fm-wish';
const done = k => { try { return localStorage.getItem(KEY) === k; } catch { return false; } };
const mark = k => { try { localStorage.setItem(KEY, k); } catch {} };

// The card on the first screen: the Staff app's home and the Owner app's Today.
export const wishCard = ({ l = 0, act = '', date, hour = new Date().getHours() } = {}) => {
  const w = wishAt(date, hour); if (!w) return '';
  return `<button type="button" class="wcard" ${act}><span class="wnum" aria-hidden="true">${w.y}</span><span class="wct"><b>${fw(l, 'happy', { y: w.y })}</b><small>${fw(l, 'wishc')}</small></span></button>`;
};

let open = null, timer = 0;
export const wishing = () => !!open;

// Opens the greeting by itself, once a day, on the evening of 31 December and on 1 January, when the screen is free.
// `can` is asked again when the moment comes: a dialog that is open then sends it back to the next draw.
export function wishAuto(o) {
  const w = wishAt(o.date, o.hour ?? new Date().getHours());
  if (!w || !w.auto || open || timer || done(`${w.y}|${o.date}`)) return false;
  timer = setTimeout(() => {
    timer = 0; if (open || done(`${w.y}|${o.date}`) || (o.can && !o.can())) return;
    mark(`${w.y}|${o.date}`); openWish({ y: w.y, l: o.l, kind: o.kind, onShut: o.onShut });
  }, o.delay ?? 700);
  return true;
}

const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

// The greeting: the sky of fireworks, the street, the string of lights, the year, and one of the two who says it aloud.
export function openWish({ y = 2027, l = 0, kind = 'girl', onShut } = {}) {
  if (open) return;
  const d = document.createElement('dialog'), timers = [], $ = s => d.querySelector(s), later = (f, ms) => timers.push(setTimeout(f, ms));
  d.id = 'wish'; d.lang = LANGS[l][0]; d.setAttribute('aria-labelledby', 'wishh'); open = d;
  d.innerHTML = `<canvas class="fsky" aria-hidden="true"></canvas>${TOWN}<canvas class="froad" aria-hidden="true"></canvas>${LIGHTS}
    <div class="ftop"><span class="fbr"><button type="button" data-f="shut" aria-label="${tr(l, 'close')}">${X}</button></span></div>
    <div class="fmain"><h2 id="wishh" tabindex="-1">${fw(l, 'happy', { y })}</h2><p class="fsay">${fw(l, 'wishx')}</p>
      <div class="fpal"><span class="wyear" aria-hidden="true">${y}</span><div class="fbud"></div></div>
      <p class="wsig">${fw(l, 'wishfrom')}</p>
      <div class="fact"><button type="button" class="fbtn" data-f="shut">${fw(l, 'toapp')}</button></div></div>
    <canvas class="fpaper" aria-hidden="true"></canvas>`;
  document.body.append(d); d.showModal(); $('#wishh').focus({ preventScroll: true });
  const pal = bring($('.fbud'), kind, { rest: 'idle' });
  const S = sky($('.fsky'), $('.froad'), $('.fpaper')); S.heavy(true);
  const face = { mouth: (...a) => pal.mouth && pal.mouth(...a), talk: on => pal.talk && pal.talk(on) };
  pal.do('wave'); speak(fw(l, 'happy', { y }), { l, kind, pal: face });
  later(() => { if (open === d) pal.do(kind === 'girl' ? 'cheer' : 'flex'); }, 2400);
  later(() => { const r = $('.wyear').getBoundingClientRect(); S.paper(r.left + r.width / 2, r.top + r.height * 0.55); }, 500);
  let untouch = () => {};
  const begin = () => { if (open !== d) return; play('fest', false, 0.5); music('party'); };
  wakeUp().then(ok => { if (open !== d) return; if (ok) return begin(); untouch = atTouch(begin); });
  d.addEventListener('click', e => { if (e.target.closest('[data-f="shut"]')) d.close(); });
  d.addEventListener('pointerdown', e => { if (e.target.closest('[data-f],.fact')) return; if (e.clientY < innerHeight * 0.62) S.rocket(e.clientX, e.clientY, true); });
  d.addEventListener('close', () => {
    open = null; timers.forEach(clearTimeout); untouch(); hush(); music(null); S.stop(); pal.stop(); d.remove(); if (onShut) onShut();
  });
}
export const stopWish = () => open && open.close();
