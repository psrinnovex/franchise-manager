// One history for both apps. The phone's back gesture, the browser's back button and the back buttons inside the app
// all return to the screen that was open before, exactly as it was left: same tab, filters, page and place on the page.
// Back closes an open dialog first. On the first screen, a second back is needed to close the app.
const H = {}, line = []; let i = 0, kind = '', base = -1, prev = '', who = '', busy = null, safety = 0, armed = false, edge = 0, tell = () => {};
const st = () => { try { return history.state && history.state.fm ? history.state : null; } catch { return null; } };
const mk = more => ({ fm: 1, i, k: kind, b: base, p: prev, u: who, a: armed ? 1 : 0, s: H[kind].snap(), y: Math.round(scrollY), ...more });
const put = (how, s, url) => { try { url ? history[how](s, '', url) : history[how](s, ''); } catch (e) { console.warn('history', e); } };
const q = fn => { if (busy) line.push(fn); else fn(); }, done = () => { const f = busy; busy = null; clearTimeout(safety); if (f) f(); while (line.length && !busy) line.shift()(); };
// Moves in the history without showing anything, then runs `then`.
const move = (n, then = () => {}) => { if (!n) return then(); busy = then; safety = setTimeout(done, 700); history.go(n); };

// {snap(), show(state, y, back), name(), hide()}: how one app saves, shows and names its screens.
export const on = (k, h) => { H[k] = h; };
export const deep = () => i > 0, prevName = () => prev;
export function start(k, user, say) {
  try { history.scrollRestoration = 'manual'; } catch {} const s = st(); kind = k; who = user || ''; if (say) tell = say;
  if (s && s.u === who && !s.g) { i = s.i; armed = !!s.a; if (s.k === k) { base = s.b; prev = s.p || ''; H[k].show(s.s, s.y, true); return; } } else { i = 0; armed = false; } base = -1; prev = ''; put('replaceState', mk());
}
// Opens a new screen on top of this one. `change` puts the new screen in place.
export function open(k, change, url) {
  if (!kind) return change(); const from = mk(), old = [i, kind, base, prev], n = H[kind].name(); if (k !== kind) base = i; i++; kind = k; prev = n; change(); const to = mk({ y: 0 });
  if (k === from.k && JSON.stringify(to.s) === JSON.stringify(from.s)) { [i, kind, base, prev] = old; return H[k].again && H[k].again(); }
  q(() => { put('replaceState', from); put('pushState', to, url); });
}
// Puts another screen in the place of this one.
export function swap(change, url) { change(); const to = mk({ y: 0 }); q(() => put('replaceState', to, url)); }
// The buttons of the bottom bar. The first screen is always at the bottom, and one other tab can be above it.
export function tab(change, url, home) {
  const n = i, t = base + 1 + (home ? 0 : 1), from = mk(), first = n < t ? H[kind].name() : H[kind].home || ''; i = Math.min(n + 1, t); prev = home ? '' : first; change(); const to = mk({ y: 0 });
  q(n < t ? () => { put('replaceState', from); put('pushState', to, url); } : () => move(t - n, () => put('replaceState', to, url)));
}
export const back = other => { if (i > 0) q(() => history.back()); else if (other) other(); };
// Leaves the other app that was opened on top, such as looking at a person's staff app.
export const leave = () => { if (base >= 0) q(() => history.go(base - i)); };
// An address typed by hand, or a link inside the page.
export const byHand = change => { prev = H[kind].name(); i++; change(); put('replaceState', mk({ y: 0 })); };

addEventListener('popstate', () => {
  const s = st(); if (busy) return done(); if (!kind) return;
  const D = [...document.querySelectorAll('dialog[open]')].pop(); if (D && s && (s.g || s.i < i)) { if (!D.back || !D.back()) D.close(); return move(i - (s.g ? -1 : s.i)); }   // back: closes only what is on top inside it
  if (!s) return; if (s.g) { tell(); clearTimeout(edge); edge = setTimeout(() => { edge = 0; move(1); }, 2200); return; }
  if (s.u !== who) { i = 0; base = -1; prev = ''; return put('replaceState', mk()); }
  if (s.k !== kind && s.i > i) return move(i - s.i);
  const was = kind, goes = s.i < i; i = s.i; kind = s.k; base = s.b; prev = s.p || ''; if (was !== kind && H[was].hide) H[was].hide(); H[kind].show(s.s, s.y, goes);
});
// The first tap puts a step under the first screen, so one back gesture there does not close the app at once.
addEventListener('click', () => { if (edge) { clearTimeout(edge); edge = 0; return move(1); } if (!armed && kind && i === 0 && !busy && matchMedia('(pointer:coarse)').matches) { armed = true; put('replaceState', { fm: 1, g: 1, u: who }); put('pushState', mk()); } }, true);
