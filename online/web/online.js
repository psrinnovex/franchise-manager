// The front door of the online version: log in, join from a link, then open the right app for that person.
import { createClient } from '../vendor/supabase.js';
import { connect } from './cloud.js';
import { tr, LANGS } from './lang.js';
import { esc, ic, toast, $ } from './ui.js';

// The Owner app opens /owner and the Staff app opens /staff. Each keeps its own login, so both can be on one phone.
const app = document.documentElement.dataset.app || '';
const { url, key } = window.FM, sb = createClient(url, key, { auth: { storageKey: app === 'staff' ? 'fm-staff' : 'fm-login', detectSessionInUrl: false } }), root = $('#me');
const code = (/[#&]join=([A-Za-z0-9_-]{32,64})/.exec(location.hash) || [])[1]; if (code) history.replaceState(null, '', location.pathname);
addEventListener('hashchange', () => /[#&]join=/.test(location.hash) && location.reload());   // a link tapped while this page is already open
let lang = 0; try { lang = Math.max(0, LANGS.findIndex(l => l[0] === localStorage.getItem('staff-lang'))); } catch {}
const t = k => tr(lang, k), staffMode = on => document.body.classList.toggle('staff', on);
const door = (art, h, body) => { staffMode(true); root.lang = LANGS[lang][0]; root.innerHTML = `<main class="mview"><header class="mhero t-other" style="--c:#097d70"><h1>${h}</h1><img src="art/${art}.webp" alt=""></header>${body}</main>`; };
const chips = () => `<div class="mlangs">${LANGS.map((l, i) => `<button type="button" data-l="${i}" aria-pressed="${i === lang}">${l[1]}</button>`).join('')}</div>`;
const pick = again => root.querySelectorAll('[data-l]').forEach(b => (b.onclick = () => { lang = Number(b.dataset.l); try { localStorage.setItem('staff-lang', LANGS[lang][0]); } catch {} again(); }));
const say = m => { const e = $('#m-err'); if (e) e.textContent = m; };
const busy = (b, on) => { b.disabled = on; b.style.opacity = on ? 0.6 : 1; };
async function call(body) {
  const me = (await sb.auth.getSession()).data.session;
  const r = await fetch(`${url}/functions/v1/join`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: key, ...(me ? { authorization: `Bearer ${me.access_token}` } : {}) }, body: JSON.stringify(body) }).catch(() => null);
  if (!r) return { error: 'net' }; const j = await r.json().catch(() => ({ error: 'busy' }));
  if (j.access_token) { const { error } = await sb.auth.setSession(j); if (error) return { error: 'busy' }; }
  return j;
}
const join = body => call({ code, ...body });

/* ---------- staff: Staff ID and password ---------- */
const eye = () => { const b = $('#o-eye'), p = $('#o-pass'); b.onclick = () => { const on = p.type === 'password'; p.type = on ? 'text' : 'password'; b.textContent = t(on ? 'lhide' : 'lshow'); p.focus(); }; };
const passBox = (label, auto) => `<label>${label}<span class="mpw"><input id="o-pass" type="password" autocomplete="${auto}" autocapitalize="none" spellcheck="false" required><button type="button" id="o-eye">${t('lshow')}</button></span></label>`;
const cleanId = v => { const x = v.toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^\d{6}$/.test(x) ? 'FM' + x : x; };
const idBox = () => { let last = ''; try { last = localStorage.getItem('staff-id') || ''; } catch {} return `<label>${t('lid')}<input id="o-id" value="${esc($('#o-id') ? $('#o-id').value : last)}" autocomplete="username" autocapitalize="characters" spellcheck="false" placeholder="FM000000" required></label>`; };
function staffLogin() {
  door('team-other', t('jhead'), `<form class="mform msec">${chips()}${idBox()}${passBox(t('lpw'), 'current-password')}<p class="merr" id="m-err" role="alert"></p><button class="mbtn">${t('llog')}</button><p class="mmut">${t('lhelp')}</p></form>`); pick(staffLogin); eye();
  root.querySelector('form').onsubmit = async e => {
    e.preventDefault(); const b = root.querySelector('.mbtn'), id = cleanId($('#o-id').value), p = $('#o-pass').value.trim(); if (!/^FM\d{6}$/.test(id)) return say(t('lbad')); busy(b, true);
    const go = password => sb.auth.signInWithPassword({ email: `${id.toLowerCase()}@id.pshr-franchise-manager.netlify.app`, password });
    let { error } = await go(p); if (error && error.status === 400 && p.length === 8 && p !== p.toUpperCase()) ({ error } = await go(p.toUpperCase()));   // the first password is in capitals
    if (error) { busy(b, false); return say(t(error.status === 429 ? 'lmany' : error.status ? 'lbad' : 'jnet')); }
    try { localStorage.setItem('staff-id', id); } catch {} enter();
  };
}
function newPassword() {
  door('lock', t('lnew'), `<form class="mform msec">${chips()}<p>${t('lnewx')}</p>${passBox(t('lnewp'), 'new-password')}<p class="merr" id="m-err" role="alert"></p><button class="mbtn">${t('lsave')}</button></form>`); pick(newPassword); eye();
  root.querySelector('form').onsubmit = async e => {
    e.preventDefault(); const b = root.querySelector('.mbtn'), password = $('#o-pass').value; if (password.length < 8) return say(t('lshort')); busy(b, true);
    const r = await call({ do: 'password', password }); if (r.ok) return enter();
    if (r.error === 'old') { await sb.auth.signOut({ scope: 'local' }).catch(() => {}); door('lock', t('lnew'), `<section><p class="mtip" style="margin-inline:0">${t('lold')}</p><button class="mbtn" id="o-back">${t('back')}</button></section>`); $('#o-back').onclick = () => location.replace(location.pathname); return; }
    busy(b, false); say(t({ short: 'lshort' }[r.error] || 'jnet'));
  };
}

function welcome() {
  if (app === 'owner') return login(); if (app === 'staff') return staffLogin();
  door('team-other', 'Franchise Manager', '<section><button class="mbtn" id="o-staff">Staff login</button><button class="mbtn ghost" id="o-in">Owner login</button></section>'); $('#o-staff').onclick = () => location.assign('/staff'); $('#o-in').onclick = login;
}
function login() {
  door('crate', 'Owner login', `<form class="mform msec"><label>Email<input id="o-mail" type="email" autocomplete="username" required></label><label>Password<input id="o-pass" type="password" autocomplete="current-password" required></label><p class="merr" id="m-err" role="alert"></p><button class="mbtn">Log in</button>${app ? '' : '<button type="button" class="mbtn ghost" id="o-back">Back</button>'}</form>`);
  if ($('#o-back')) $('#o-back').onclick = welcome;
  root.querySelector('form').onsubmit = async e => { e.preventDefault(); const b = root.querySelector('.mbtn'); busy(b, true); const { error } = await sb.auth.signInWithPassword({ email: $('#o-mail').value.trim(), password: $('#o-pass').value }); if (error) { busy(b, false); return say(error.status === 429 ? 'Too many tries. Wait a few minutes.' : error.status ? 'The email or password is not right.' : 'No internet. Check it and try again.'); } enter(); };
}
async function joining() {
  door('letter', '…', ''); const r = await join({});
  if (r.role === 'owner' && app === 'staff') return location.replace(`/owner#join=${code}`);
  if (r.role === 'owner') {
    door('crate', 'Set up your owner login', `<form class="mform msec"><p>Choose the email and password you will log in with. Do not use a password from another app.</p><label>Email<input id="o-mail" type="email" autocomplete="username" required></label><label>New password, 10 letters or more<input id="o-pass" type="password" autocomplete="new-password" minlength="10" required></label><p class="merr" id="m-err" role="alert"></p><button class="mbtn">Create my login</button></form>`);
    root.querySelector('form').onsubmit = async e => { e.preventDefault(); const b = root.querySelector('.mbtn'); busy(b, true); const x = await join({ email: $('#o-mail').value, password: $('#o-pass').value }); if (x.ok) return enter(); busy(b, false); say({ email: 'Check the email address.', short: 'Use a longer or less common password.', taken: 'This email already has a login. Use another one.', old: 'This link has been used or is too old.', net: 'No internet. Check it and try again.' }[x.error] || 'It did not work. Try again in a minute.'); };
    return;
  }
  if ((await sb.auth.getSession()).data.session) return enter();
  const net = r.error === 'net' || r.error === 'busy'; door('crate', 'Owner login', `<section><p class="mtip" style="margin-inline:0">${net ? 'No internet. Check it and try again.' : 'This link has been used or is too old.'}</p><button class="mbtn" id="o-again">${net ? 'Try again' : 'Log in'}</button></section>`); $('#o-again').onclick = net ? joining : welcome;
}
// The phone's own "install" offer. It becomes a button inside the app, and goes away once the app is installed.
let offer = null, repaint = () => {}; const install = { can: () => !!offer, go: async () => { const o = offer; if (!o) return; offer = null; o.prompt(); await o.userChoice.catch(() => {}); repaint(); } };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; repaint(); }); addEventListener('appinstalled', () => { offer = null; repaint(); });
async function logout() { await sb.auth.signOut({ scope: 'local' }).catch(() => {}); location.reload(); }

async function enter() {
  const { data: { session } } = await sb.auth.getSession(); if (!session) return welcome();
  const who = () => sb.from('members').select('role,staff_id,must_change').eq('user_id', session.user.id).maybeSingle();
  const { data: m, error } = await who();
  if (error) { door('team-other', t('jhead'), `<section><p class="mtip" style="margin-inline:0">${t('jnet')}</p><button class="mbtn" id="o-again">${t('jgo')}</button></section>`); $('#o-again').onclick = enter; return; }
  if (!m) { await sb.auth.signOut({ scope: 'local' }).catch(() => {}); return welcome(); }
  if (m.role === 'owner') return owner();
  if (m.must_change) return newPassword();
  staff(m.staff_id, who);
}

/* ---------- one person's app: it can only ever fetch their own record ---------- */
async function staff(id, who) {
  const { me, openMe, refreshMe } = await import('./me.js'); staffMode(true);
  const db = connect(sb, { colls: ['feed', 'notices', 'policy', 'replies'], filters: () => [`staff_id=eq.${id}`, 'coll=eq.notices', 'coll=eq.policy'], onState: s => { $('#net').hidden = s !== 'off'; $('#net').textContent = t('jnet'); } });
  const check = async () => { const { data, error } = await who(); if (!error && (!data || data.must_change)) logout(); };
  me.logout = logout; me.install = install; me.send = async (kind, ref, data) => { try { await db.add('replies', Date.now().toString(36) + crypto.randomUUID().slice(0, 8), { staffId: id, kind, ref, data }); return true; } catch (e) { console.warn(e); if (e.code === 'permission_denied') check(); toast(t('jnet'), true); return false; } };
  let open = false; const got = {}, paint = k => { got[k] = true; if (!got.feed || !got.notices || !got.policy || !got.replies) return; if (!open) { open = true; openMe(root, { esc, toast, ic }); repaint = refreshMe; } else refreshMe(); };
  db.doc(`feed/${id}`).onSnapshot(s => { me.feed = s.exists ? s.data() : null; paint('feed'); });
  db.collection('notices').onSnapshot(s => { me.notices = s.docs.map(d => ({ ...d.data(), id: d.id })); paint('notices'); });
  db.doc('policy/rules').onSnapshot(s => { const p = s.exists ? s.data() : null; me.policy = p && p.v ? p : null; paint('policy'); });
  db.collection('replies').onSnapshot(s => { me.replies = s.docs.map(d => ({ ...d.data(), id: d.id })); paint('replies'); });
  setInterval(() => document.hidden || check(), 60000); document.addEventListener('visibilitychange', () => document.hidden || check());
}

/* ---------- the owner's app ---------- */
async function owner() {
  staffMode(false); root.innerHTML = '';
  const { box } = await import('./data.js'), { confirm, render, A, today, open, copy } = await import('./ui.js'), C = await import('./core.js');
  let list = {}; const load = async () => { const { data } = await sb.rpc('access_list'); if (data) { list = Object.fromEntries(data.map(x => [x.staff_id, x])); render(); } };
  const day = x => new Date(x).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  box.saveFile = (name, data) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); toast('Saved'); };
  const why = e => ({ person: 'This person is marked as left.', owner: 'Log in again, then try once more.', net: 'No internet. Check it and try again.' })[e] || 'The login was not made. Try again in a minute.';
  // New logins are kept only while this page is open, so the owner can copy them again. They are never saved.
  const fresh = new Map(), has = id => list[id] && list[id].login_id, waiting = id => fresh.has(id) && !(list[id] && list[id].joined_at);
  const words = id => { const x = fresh.get(id); return `${(C.staffOf(box.D, id) || {}).name}\nStaff ID: ${x.id}\nFirst password: ${x.password}\nOpen: ${location.origin}/staff\nChoose your own password when you log in. Never share it with anyone.`; };
  const showLogins = ids => { ids = ids.filter(id => fresh.has(id)); if (!ids.length) return; const one = ids.length === 1, n = id => esc((C.staffOf(box.D, id) || {}).name);
    open(`<div class="in2"><h2 id="dlgt">${one ? `${n(ids[0])}’s login` : `${ids.length} new logins`}</h2><p class="mut">${one ? 'Copy this and give it only to them.' : 'Copy each one and give it only to that person.'} The first password works for 7 days, and they choose their own when they log in.</p><div class="logins">${ids.map(id => `<div class="lgn"><div>${one ? '' : `<b>${n(id)}</b>`}<span class="mut sm">Staff ID</span><strong>${fresh.get(id).id}</strong><span class="mut sm">First password</span><strong>${fresh.get(id).password}</strong></div>${one ? '' : `<button class="btn" data-do="copylogin" data-id="${esc(id)}">Copy</button>`}</div>`).join('')}</div><p class="note">If you close the app before copying, tap New password on the person’s page to make another.</p><div class="foot">${one ? `<button class="btn main" data-do="copylogin" data-id="${esc(ids[0])}">Copy login</button>` : '<button class="btn main" data-do="copyall">Copy all</button>'}<button class="btn line" data-do="close">Done</button></div></div>`);
    A.copyall = () => copy(ids.map(words).join('\n\n'), `${ids.length} logins copied`); };
  A.copylogin = el => copy(words(el.dataset.id), 'Login copied'); A.showlogin = el => showLogins([el.dataset.id]); A.showlogins = () => showLogins([...fresh.keys()].filter(waiting));
  const make = async id => { const x = await call({ do: 'make', person: id }); if (x.ok) fresh.set(id, { id: x.id, password: x.password }); return x; };
  box.cloud = { logout, has, waiting, count: () => [...fresh.keys()].filter(waiting).length, status: id => { const x = list[id]; if (!x || !x.login_id) return 'No login yet';
      return `<b>${x.login_id}</b>, ${!x.temp_until ? `<span class="good b">using the app since ${day(x.joined_at)}</span>` : new Date(x.temp_until) < new Date() ? '<span class="watch b">did not log in within 7 days</span>' : 'not opened yet'}`; },
    // Makes the Staff ID and first password, and shows them once to copy.
    invite: async id => { await load(); const s = C.staffOf(box.D, id), go = async () => { toast('Making the login'); const x = await make(id); await load(); if (x.ok) { $('#toast').hidden = true; showLogins([id]); } else toast(why(x.error), true); };
      if (has(id)) confirm(`Make a new password for ${s.name}? The old one stops, and their phone is logged out.`, 'Make it', go); else go(); },
    many: async ids => { const ok = []; let bad = ''; for (const [i, id] of ids.entries()) { toast(`Making login ${i + 1} of ${ids.length}`); const x = await make(id); if (x.ok) ok.push(id); else { bad = why(x.error); if (x.error === 'net' || x.error === 'owner') break; } } await load(); if (bad) toast(`${ok.length} of ${ids.length} made. ${bad}`, true); else $('#toast').hidden = true; showLogins(ok); } };
  A.endlogin = el => confirm('Stop their login? Their phone is logged out within a minute, and nothing more reaches it.', 'Stop login', async () => { const { error } = await sb.rpc('end_login', { person: el.dataset.id }); toast(error ? 'It did not work. Try again.' : 'Their login has stopped', !!error); if (!error) fresh.delete(el.dataset.id); load(); });
  window.STORE_DB = connect(sb, { colls: ['stores', 'staff', 'tasks', 'licences', 'notices', 'replies', 'costs', 'payouts', 'advances', 'warnings', 'pay', 'money', 'closed', 'letters', 'feed', 'policy', 'settings', 'handled', 'days'], days: `${C.addMonths(C.monthOf(today()), -1)}-01`, onState: s => { $('#net').hidden = s !== 'off'; $('#net').textContent = 'No internet. You are looking at the last saved numbers.'; } });
  box.install = install; await import('./app.js'); repaint = render; load(); setInterval(() => document.hidden || load(), 60000);
  const see = A.person; A.person = el => { see(el); load(); };
}
sb.auth.onAuthStateChange(e => { if (e === 'SIGNED_OUT' && document.body.dataset.in) location.reload(); });
code ? joining() : enter();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
