// Help desk: questions from staff with live messages, and issues noted by managers and owners.
import * as C from './core.js';
import { box } from './data.js';
import { V, A, ui, esc, day, ic, stores, scope, oneStore, empty, form, close, confirm, go, render, toast, today, opt, seg, $, hint, paged, search } from './ui.js';
import { bubbles, photos, unread, TYPE, ASK, ISSUE } from './chat.js';

export const side = () => (box.admin ? 'o' : 'm');
const W = { photo: 'Photo', open: 'Opened again', work: 'Being looked at', done: 'Solved', you: 'You', seen: 'seen', manager: 'manager', owner: 'Owner' };
const ST = { open: ['Open', 'fix'], work: ['Working on it', 'watch'], done: ['Solved', 'good'] }, chip = t => `<span class="lgs ${ST[t.status][1]}">${ST[t.status][0]}</span>`;
const hour = ts => new Date(ts).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }), dayOf = ts => { const d = C.iso(new Date(ts)); return d === today() ? 'Today' : d === C.addDays(today(), -1) ? 'Yesterday' : day(d, { day: 'numeric', month: 'short', year: 'numeric' }); }, when = ts => (C.iso(new Date(ts)) === today() ? hour(ts) : dayOf(ts));
const all = () => (box.D.tickets || []).filter(t => scope().some(s => s.id === t.storeId)), nameOf = t => t.name || (C.storeOf(box.D, t.storeId) || {}).name || 'The store';
export const newHelp = () => (box.D.tickets || []).filter(t => t.status !== 'done' && unread(t, side()) && C.storeOf(box.D, t.storeId)).length;

V.desk = () => {
  const f = (ui.desk ??= { st: 'now', kind: 'all', q: '' }), L = all(), n = k => L.filter(t => (k === 'now' ? t.status !== 'done' : k === 'done' ? t.status === 'done' : true)).length, q = f.q.toLowerCase();
  const X = L.filter(t => (f.st === 'all' || (f.st === 'now' ? t.status !== 'done' : t.status === 'done')) && (f.kind === 'all' || t.kind === f.kind) && (!q || `${nameOf(t)} ${t.text} ${TYPE[t.type] || ''} ${t.no}`.toLowerCase().includes(q))).sort((a, b) => (b.status !== 'done' && unread(b, side())) - (a.status !== 'done' && unread(a, side())) || b.last.ts - a.last.ts), P = paged('desk', X, `${f.st}${f.kind}${q}${ui.store}`);
  return `<div class="wrap"><section style="padding-top:12px"><button class="link" data-do="nav" data-v="more">${ic('back')}More</button><div class="pic"><div><h1>Help desk${hint('Staff write from their app and get your answer at once. You can also note an issue about a person or the store. The person does not see an issue you note.')}</h1><p class="mut" style="margin-top:6px">${n('now') ? `${n('now')} not solved yet` : 'Everything is solved'}</p></div><img src="art/megaphone.webp" alt=""></div>
  <div class="acts"><button class="btn main" data-do="addissue">${ic('plus')}Note an issue</button><button class="btn" data-do="file" data-k="help">${ic('down')}Excel</button></div>
  <div style="margin-top:16px">${seg('deskst', [['now', `Not solved ${n('now')}`], ['done', `Solved ${n('done')}`], ['all', 'All']], f.st)}</div><div class="fbar">${search('dkfind', 'dkfind', f.q, 'Search')}<select class="in" id="dkkind" data-ch="dkkind" aria-label="Show">${opt('all', 'Everything', f.kind)}${opt('ask', 'Asked by staff', f.kind)}${opt('issue', 'Issues noted', f.kind)}</select></div></section>
  <div class="list people" data-list="desk" style="margin-top:14px">${P.rows.map(t => `<button class="row tk" data-do="ticket" data-id="${esc(t.id)}"><span class="ic1 ${t.kind === 'ask' ? 'v' : 'o'}">${ic(t.kind === 'ask' ? 'chat' : 'alert')}</span><span><b>${esc(nameOf(t))}</b>${t.status !== 'done' && unread(t, side()) ? '<i class="dot" aria-label="New"></i>' : ''}<br><span class="mut sm">${esc(TYPE[t.type] || '')}, ${when(t.last.ts)}${t.priv && box.admin ? ', only owners' : ''}</span><span class="tkx">${t.last.ts !== t.ts && t.last.side !== t.by.side ? `${t.last.side === 's' ? '' : `${esc(t.last.name || '')}: `}` : ''}${esc(t.last.text || (t.last.photo ? 'Photo' : ''))}</span></span>${chip(t)}</button>`).join('') || `<div>${L.length ? empty('Nothing here', 'Try another filter.') : empty('No messages yet', box.cloud ? 'When someone asks for help in the Staff app, it shows here at once.' : 'This starts when the app goes online.')}</div>`}</div>${P.nav}</div>`;
};
A.deskst = el => { ui.desk.st = el.dataset.v; render(true); }; A.dkfind = el => { ui.desk.q = el.value; render(true); }; A.dkkind = el => { ui.desk.kind = el.value; render(true); };
A.ticket = el => go('ticket', { ticket: el.dataset.id });

/* ---------- one conversation ---------- */
let live = null, chats = null, on = '', draft = '';
const QUICK = ['I am looking into it.', 'Please send a photo.', 'Please call me when you are free.', 'This is fixed now. Please check.'];
const leave = () => { if (live) { live.stop(); live = null; } on = ''; chats = null; draft = ''; };
V.ticket = () => {
  const t = (box.D.tickets || []).find(x => x.id === ui.ticket), back = `<button class="link" data-do="nav" data-v="desk">${ic('back')}Help desk</button>`; if (!t) return `<div class="wrap"><section style="padding-top:12px">${back}${empty('This is not here any more', 'It may have been removed by an owner.')}</section></div>`;
  const s = t.staffId && C.staffOf(box.D, t.staffId), st = C.storeOf(box.D, t.storeId) || {};
  return `<div class="wrap chat"><section style="padding-top:12px">${back}<div class="head" style="margin:4px 0 0"><h1 style="font-size:30px">${esc(nameOf(t))}</h1>${chip(t)}</div><p class="mut sm" style="margin-top:6px">No. ${t.no}, ${esc(TYPE[t.type] || '')}. ${s ? `${C.TEAM_ONE[s.team]}, ` : ''}${esc(st.name || '')}.${t.kind === 'issue' ? ` Noted by ${esc(t.by.side === 'o' ? 'the owner' : t.by.name)}. ${t.staffId ? 'The person does not see this.' : ''}` : ''}${t.priv ? ' Only the owners can see this.' : ''}</p>
  <div class="acts">${t.status === 'done' ? '<button class="btn" data-do="tkstate" data-v="work">Open again</button>' : `<button class="btn main" data-do="tkstate" data-v="done">${ic('ok')}Mark solved</button>${t.status === 'open' ? '<button class="btn" data-do="tkstate" data-v="work">Working on it</button>' : ''}`}${s ? `<button class="btn line" data-do="person" data-id="${esc(s.id)}">Open person</button>` : ''}${box.admin ? '<button class="btn line" data-do="tkdrop">Delete</button>' : ''}</div></section>
  <div class="chx" id="chx" aria-live="polite">${bubbles(t, chats, side(), { w: W, day: dayOf, time: hour })}${chats ? '' : box.cloud ? '<p class="chd">…</p>' : ''}</div></div>
  <div class="chf"><div class="chq">${t.kind === 'ask' && t.status !== 'done' ? QUICK.map((q, i) => `<button data-do="tkquick" data-i="${i}">${esc(q)}</button>`).join('') : ''}</div><form class="chw" data-do="none"><label class="chc" tabindex="0" aria-label="Add a photo">${ic('photo')}<input type="file" accept="image/*,.pdf" multiple data-ch="tkphoto" hidden></label><textarea id="chat" rows="1" maxlength="2000" placeholder="${t.kind === 'ask' ? 'Write an answer' : 'Add a note'}" aria-label="Message">${esc(draft)}</textarea><button class="chn" type="button" data-do="tksend" aria-label="Send">${ic('send')}</button></form></div>`;
};
V.after.ticket = () => {
  const t = (box.D.tickets || []).find(x => x.id === ui.ticket), c = $('#chat'); if (!t || !box.cloud) return; grow(c);
  if (on !== t.id) { leave(); on = t.id; live = box.cloud.desk.thread(t.id, L => { if (on !== t.id) return; const was = chats && chats.length; chats = L || []; paint(was !== chats.length); }); setTimeout(() => scrollTo(0, document.documentElement.scrollHeight), 60); }
  photos($('#chx'), box.cloud.proof, { area: 'help', ticket: t.id }); if (unread(t, side()) && !document.hidden) box.cloud.desk.seen(t.id);
};
// New messages go in without touching what is being typed.
function paint(more) { const x = $('#chx'), t = (box.D.tickets || []).find(y => y.id === ui.ticket); if (ui.view !== 'ticket' || !x || !t) return; const low = scrollY + innerHeight > document.documentElement.scrollHeight - 220; x.innerHTML = bubbles(t, chats, side(), { w: W, day: dayOf, time: hour }); photos(x, box.cloud.proof, { area: 'help', ticket: t.id }); if (more && low) scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' }); if (unread(t, side()) && !document.hidden) box.cloud.desk.seen(t.id); }
export const chatLive = () => { if (ui.view !== 'ticket' && live) leave(); if (ui.view === 'ticket' && document.activeElement && document.activeElement.id === 'chat') paint(false); };
const grow = c => { if (!c) return; c.style.height = 'auto'; c.style.height = `${Math.min(140, c.scrollHeight)}px`; };
document.addEventListener('input', e => { if (e.target.id === 'chat') { draft = e.target.value; grow(e.target); } });
const say = async (text, state) => { const r = await box.cloud.desk.say(ui.ticket, text, state); if (!r.ok) toast(r.error === 'many' ? 'Too many messages at once. Wait a little.' : r.error === 'owner' ? 'You can no longer write here.' : 'It did not send. Check your internet and try again.', true); return !!r.ok; };
let busy = false; const need = () => (box.cloud ? true : (toast('This starts when the app goes online.', true), false));
A.tksend = async () => { const c = $('#chat'), x = c.value.trim(); if (!x || busy || !need()) return; busy = true; const b = $('.chn'); b.disabled = true; if (await say(x, null)) { draft = ''; const y = $('#chat'); if (y) { y.value = ''; grow(y); } scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' }); } busy = false; if ($('.chn')) $('.chn').disabled = false; };
A.tkquick = el => { const c = $('#chat'); c.value = draft = QUICK[el.dataset.i]; grow(c); c.focus(); };
A.tkstate = async el => { if (need() && (await say('', el.dataset.v))) { toast(el.dataset.v === 'done' ? 'Solved' : 'Saved'); render(true); } };
A.tkphoto = async el => { const f = [...el.files]; el.value = ''; if (!f.length || !need()) return; const x = $('#chat').value.trim(), r = await box.cloud.proof.add(f, { area: 'help', ticket: ui.ticket, text: x }, (i, n) => toast(`Sending ${i} of ${n}`)); if (r.error) toast(r.error === 'file' || r.error === 'image' ? 'Send a photo or a PDF.' : 'It did not send. Check your internet and try again.', true); else { draft = ''; if ($('#chat')) $('#chat').value = ''; toast('Sent'); } };
A.tkdrop = () => confirm('Delete this conversation and its photos for everyone? This cannot be undone.', 'Delete', async () => { const r = await box.cloud.desk.drop(ui.ticket); if (r.ok) { toast('Deleted'); leave(); A.goback({ dataset: { v: 'desk' } }); } else toast('It was not deleted. Try again.', true); });

/* ---------- a new issue ---------- */
export function issueForm(staffId = '', team = null) {
  if (!need()) return; const L = box.D.staff.filter(p => p.active !== false && scope().some(s => s.id === p.storeId) && (!team || team.includes(p.team))).sort((a, b) => a.name.localeCompare(b.name));
  form({ title: 'Note an issue', intro: staffId ? `About ${(C.staffOf(box.D, staffId) || {}).name}. Only managers and owners see it.` : 'Only managers and owners see it.', ok: 'Save', v: { staffId, storeId: (oneStore() || {}).id }, f: [...(staffId ? [] : [{ k: 'staffId', l: 'About', t: 'select', o: [['', 'The store, nobody in particular'], ...L.map(p => [p.id, `${p.name}, ${C.TEAM_ONE[p.team]}`])], wide: true }, ...(stores().length > 1 ? [{ k: 'storeId', l: 'Store', t: 'select', o: stores().map(s => [s.id, s.name]), wide: true, on: ['staffId', ''] }] : [])]), { k: 'type', l: 'What kind', t: 'select', o: ISSUE.map(k => [k, TYPE[k]]), wide: true }, { k: 'text', l: 'What happened', t: 'textarea', req: true, p: 'Floor near the cold room was not cleaned in the morning.' }, ...(box.admin ? [{ k: 'priv', l: 'Only the owners can see it', t: 'toggle' }] : [])],
    done: async v => { const id = await box.cloud.desk.open({ kind: 'issue', type: v.type, text: v.text, staffId: staffId || v.staffId || '', storeId: v.storeId || (oneStore() || {}).id, priv: !!v.priv }); if (!id) return 'It did not save. Check your internet and try again.'; close(); toast('Issue noted'); go('ticket', { ticket: id }); } });
}
A.addissue = el => issueForm((el && el.dataset.id) || '', el && el.dataset.t === 'support' ? C.SUPPORT : null);

/* ---------- a new message shows wherever the owner is in the app ---------- */
let known = null;
export function watchDesk() {
  if (box.mode !== 'live') return; const L = (box.D.tickets || []).filter(t => t.last && t.last.side !== side() && C.storeOf(box.D, t.storeId)), key = t => `${t.id}|${t.last.ts}`;
  if (known) { const f = L.filter(t => !known.has(key(t)) && Date.now() - t.last.ts < 6e5 && !(ui.view === 'ticket' && ui.ticket === t.id && !document.hidden)).sort((a, b) => b.last.ts - a.last.ts)[0]; if (f) { toast(`${nameOf(f)}: ${f.last.text || 'Photo'}`.slice(0, 120)); try { navigator.vibrate && navigator.vibrate(120); } catch {} } }
  known = new Set(L.map(key));
}
export { TYPE, ASK, ISSUE, ST };
