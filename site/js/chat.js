// The look of one help desk conversation, the same in the staff app and the owner's app.
// side is who is reading: s (the person), m (store manager), o (owner).
import { ic, esc } from './ui.js';
export const ASK = ['pay', 'attendance', 'shift', 'app', 'people', 'safety', 'other'], ISSUE = ['late', 'absent', 'work', 'behave', 'damage', 'missing', 'other'];
export const TYPE = { pay: 'Salary', attendance: 'Attendance', shift: 'Shift or leave', app: 'App problem', people: 'Problem with someone', safety: 'Safety', other: 'Something else', late: 'Came late', absent: 'Absent without telling', work: 'Work not done', behave: 'Behaviour', damage: 'Damage', missing: 'Something missing' };
// Is there something this side has not read yet?
export const unread = (t, side) => !!t.last && t.last.side !== side && t.last.ts > ((t.seen || {})[side] || 0);
const mine = (a, side) => a === side;
/* w: words {photo, open, work, done, you, seen, manager, owner}. day(ts), time(ts): how to write a date and an hour. */
export function bubbles(t, chats, side, { w, day, time }) {
  const L = [{ id: 'first', ts: t.ts, side: t.by.side, name: t.by.name, text: t.text }, ...(chats || [])], out = []; let d = '';
  const others = Object.entries(t.seen || {}).filter(([k]) => (side === 's' ? k !== 's' : k === 's')).map(x => x[1]), last = L.filter(x => mine(x.side, side) && !x.state).pop();
  for (const m of L) {
    const k = day(m.ts); if (k !== d) { d = k; out.push(`<p class="chd">${esc(k)}</p>`); }
    if (m.state) { out.push(`<p class="chs ${m.state}">${esc(w[m.state])}${m.name && m.side !== 's' ? `, ${esc(m.name)}` : ''}, ${esc(time(m.ts))}</p>`); continue; }
    const me = mine(m.side, side), who = me ? '' : m.side === 'o' ? w.owner : m.side === 'm' ? `${m.name || ''}, ${w.manager}` : m.name;
    out.push(`<div class="chb${me ? ' me' : ''}" id="ch-${esc(m.id)}">${who ? `<b>${esc(who)}</b>` : ''}${m.file ? `<button class="chp" data-chp="${esc(m.file.p)}" aria-label="${esc(w.photo)}">${ic(/pdf/.test(m.file.t || '') ? 'report' : 'photo')}<span>${esc(/pdf/.test(m.file.t || '') ? m.file.n || 'PDF' : w.photo)}</span></button>` : ''}${m.text ? `<p>${esc(m.text).replace(/\n/g, '<br>')}</p>` : ''}<small>${esc(time(m.ts))}${m === last && others.some(s => s >= m.ts) ? `, ${esc(w.seen)}` : ''}</small></div>`);
  }
  return out.join('');
}
/* ---------- only the messages move ----------
   The name above and the box below stand still, and `#chx` between them scrolls by itself (`body.talk` in kit.css). `at` is the conversation
   on the screen: whether its last message is in sight, or how far up someone is reading. A new message, a photo that arrives or the keyboard
   keep the last message in sight, and never pull away someone who reads older ones. */
const at = { x: null, key: '', end: true, top: 0 }, calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export const toEnd = soft => { const x = at.x; if (!x) return; at.end = true; x.scrollTo({ top: x.scrollHeight, behavior: soft && !calm() ? 'smooth' : 'instant' }); at.top = x.scrollTop; };
const moved = () => { const x = at.x; if (x.scrollHeight - x.clientHeight - x.scrollTop < 60) at.end = true; else if (x.scrollTop < at.top - 1) at.end = false; at.top = x.scrollTop; };
const sized = new ResizeObserver(() => { if (at.x && at.x.isConnected && at.end) toEnd(); });
// Puts the messages in. What is there already stays as it is, with its photo, so nothing blinks or jumps.
function fill(x, html) {
  if (x.was === html) return false; const first = x.was === undefined, box = document.createElement('div'); x.was = html; box.innerHTML = html; const have = new Map([...x.children].map(e => [e.was, e]));
  const L = [...box.children].map(e => { const k = e.outerHTML, same = have.get(k); if (same) { have.delete(k); return same; } e.was = k; const old = e.id && x.querySelector(`#${CSS.escape(e.id)}`); if (old) { const a = old.querySelector('.chp[data-on]'), b = e.querySelector('.chp'); if (a && b && a.dataset.chp === b.dataset.chp) b.replaceWith(a); } else if (!first && e.id) e.classList.add('new'); return e; });
  let p = x.firstElementChild; for (const e of L) { if (e === p) p = p.nextElementSibling; else x.insertBefore(e, p); } while (p) { const n = p.nextElementSibling; p.remove(); p = n; } return !first;
}
// Shows a conversation in the empty `#chx` that a screen has drawn. `key`: which one it is. `here`: its messages have arrived.
export function talk(root, key, html, here) {
  let x = root.querySelector('#chx'); if (!x) return; const open = document.body.classList.contains('talk') && at.x && at.key === key, again = open && at.x !== x; document.body.classList.add('talk');
  if (again) { x.replaceWith(at.x); x = at.x; } else if (!open) { if (at.x) sized.unobserve(at.x); Object.assign(at, { x, key, end: true, top: 0, here: false }); x.addEventListener('scroll', moved, { passive: true }); sized.observe(x); }
  const more = fill(x, html); if (!at.end) { if (again) x.scrollTop = at.top; } else if (more || again || !open) toEnd(more && at.here && !again); if (here) at.here = true;
}
// Puts the real pictures in once their links arrive. Tapping one opens it large.
export async function photos(root, proof, where) {
  const B = [...root.querySelectorAll('.chp:not([data-on])')]; if (!B.length || !proof) return; if (B.some(b => !(proof.has && proof.has(where, b.dataset.chp)))) proof.forget(where); const L = await proof.look(where); if (!L) return;
  for (const b of B) { const f = L.find(x => x.p === b.dataset.chp); if (!f || !f.url) continue; b.dataset.on = 1; b.onclick = () => open(f.url, '_blank', 'noopener'); if (/^image\//.test(f.t || '')) { const img = new Image(); img.alt = ''; img.onload = () => { b.replaceChildren(img); b.classList.add('pic1'); if (at.end) toEnd(); }; img.src = f.url; } }
}
