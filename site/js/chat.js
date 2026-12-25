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
// Puts the real pictures in once their links arrive. Tapping one opens it large.
export async function photos(root, proof, where) {
  const B = [...root.querySelectorAll('.chp:not([data-on])')]; if (!B.length || !proof) return; if (B.some(b => !(proof.has && proof.has(where, b.dataset.chp)))) proof.forget(where); const L = await proof.look(where); if (!L) return;
  for (const b of B) { const f = L.find(x => x.p === b.dataset.chp); if (!f || !f.url) continue; b.dataset.on = 1; b.onclick = () => open(f.url, '_blank', 'noopener'); if (/^image\//.test(f.t || '')) { const img = new Image(); img.alt = ''; img.onload = () => { const low = scrollY + innerHeight > document.documentElement.scrollHeight - 160; b.replaceChildren(img); b.classList.add('pic1'); if (low) scrollTo(0, document.documentElement.scrollHeight); }; img.src = f.url; } }
}
