// The front door of the online version: log in, join from a link, then open the right app for that person.
import { createClient } from '../vendor/supabase.js';
import { connect } from './cloud.js';
import { tr, LANGS } from './lang.js';
import { esc, ic, toast, saveBlob, $ } from './ui.js';
import { proofBox } from './proof.js';
import { heroPlace, poster, yearAt } from './friend.js';
import * as nav from './nav.js';
import { phoneAlerts, whichApp, inShell } from './alerts.js';
import { readGo } from './alert-go.js';
import { appUpdate } from './update.js';
import { makeQueue } from './queue.js';

// The Owner app opens /owner and the Staff app opens /staff. Each keeps its own login, so both can be on one phone.
const app = document.documentElement.dataset.app || '';
const { url, key } = window.FM, sb = createClient(url, key, { auth: { storageKey: app === 'staff' ? 'fm-staff' : 'fm-login', detectSessionInUrl: false } }), root = $('#me');
const code = (/[#&]join=([A-Za-z0-9_-]{32,64})/.exec(location.hash) || [])[1]; if (code) history.replaceState(null, '', location.pathname);
whichApp(app); let later = readGo((/[#&]go=([^&]+)/.exec(location.hash) || [])[1]); if (later) history.replaceState(null, '', location.pathname);   // opened by a tap on an alert
addEventListener('hashchange', () => /[#&](join|go)=/.test(location.hash) && location.reload());   // a link tapped while this page is already open
let lang = 0; try { lang = Math.max(0, LANGS.findIndex(l => l[0] === localStorage.getItem('staff-lang'))); } catch {}
const t = k => tr(lang, k), staffMode = on => document.body.classList.toggle('staff', on);
// Chinni and Rocky stand at the front door.
const door = (h, body) => { staffMode(true); root.lang = LANGS[lang][0]; root.innerHTML = `<main class="mview"><header class="mhero hb door"><h1>${h}</h1>${heroPlace()}</header>${body}</main>`; poster(root.querySelector('[data-hero]'), yearAt(new Date().toLocaleDateString('en-CA'))); };
const chips = () => `<div class="mlangs">${LANGS.map((l, i) => `<button type="button" data-l="${i}" aria-pressed="${i === lang}">${l[1]}</button>`).join('')}</div>`;
const pick = again => root.querySelectorAll('[data-l]').forEach(b => (b.onclick = () => { lang = Number(b.dataset.l); try { localStorage.setItem('staff-lang', LANGS[lang][0]); } catch {} again(); }));
const say = m => { const e = $('#m-err'); if (e) e.textContent = m; };
const busy = (b, on) => { b.disabled = on; b.style.opacity = on ? 0.6 : 1; };
// One call to a service. null means the internet did not answer.
async function post(body, service = 'join') {
  const me = (await sb.auth.getSession()).data.session;
  const r = await fetch(`${url}/functions/v1/${service}`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: key, ...(me ? { authorization: `Bearer ${me.access_token}` } : {}) }, body: JSON.stringify(body) }).catch(() => null);
  if (!r) return null; const j = await r.json().catch(() => ({ error: 'busy' }));
  if (j.access_token) { const { error } = await sb.auth.setSession(j); if (error) return { error: 'busy' }; }
  return j;
}
// The staff app's own work (a report, a check, a roster, the details) waits in the queue when there is no internet, and goes when there is.
// Reading (a day's sheet, the checks, a roster) is never queued: it has to be answered now.
const QUEUE_ONLY = new Set(['day-save', 'checks', 'tick', 'roster-save', 'own-save', 'details-save', 'refresh', 'racks-save', 'help-del']);
let queue = null, netOff = false;
const qShow = () => { const e = $('#net'); if (!e) return; const n = queue ? queue.count() : 0; if (n) { e.hidden = false; e.textContent = tr(lang, 'qwait', { n }); } else if (netOff) { e.hidden = false; e.textContent = t('jnet'); } else e.hidden = true; };
async function call(body, service = 'join') {
  const j = await post(body, service);
  const mayWait = !!queue && service === 'join' && body && QUEUE_ONLY.has(body.do);
  if (j === null || j.error === 'net' || j.error === 'busy') {
    if (mayWait) { queue.push({ k: 'call', s: service, b: body }); toast(tr(lang, 'qsave')); return { ok: true, queued: true }; }
    return j === null ? { error: 'net' } : j;
  }
  if (mayWait && queue.count()) setTimeout(flushQueue, 40);
  return j;
}
// Sends what waits. Nothing is sent twice: a call sets a value, a message keeps its id.
async function flushQueue() {
  if (!queue || !queue.count() || !navigator.onLine) return;
  const r = await queue.flush();
  if (r.sent && !r.left) toast(tr(lang, 'qsent'));
}
const join = body => call({ code, ...body });
// Photos and files go straight to the closed folder through a one-time link that the service gives.
const proof = proofBox(call, (path, token, blob, type) => sb.storage.from('proof').uploadToSignedUrl(path, token, blob, { contentType: type }));

// The help desk: every write goes through a rule in the database that knows who is asking.
// A store manager has one app, the Staff app, with two sides: the store, and their own salary, letter and details. The store opens first.
const SIDE = 'fm-side', side = () => { try { return sessionStorage.getItem(SIDE); } catch { return ''; } }, turn = (to, g) => { try { sessionStorage.setItem(SIDE, to); } catch {} if (g) history.replaceState(history.state, '', `${location.pathname}#go=${encodeURIComponent(JSON.stringify(g))}`); location.reload(); };
const deskOf = db => ({
  open: async q => { const { data, error } = await sb.rpc('help_open', { q }); if (error) console.warn(error); return error ? '' : data; }, say: async (ticket, words, state) => { const { data, error } = await sb.rpc('help_say', { ticket, words, state }); if (error) console.warn(error); return error ? { error: 'net' } : data; },
  seen: ticket => sb.rpc('help_seen', { ticket }).then(() => {}, () => {}), drop: ticket => call({ do: 'help-del', ticket }), thread: (t, run) => db.thread(t, run),
});

/* ---------- staff: Staff ID and password ---------- */
const eye = () => { const b = $('#o-eye'), p = $('#o-pass'); b.onclick = () => { const on = p.type === 'password'; p.type = on ? 'text' : 'password'; b.textContent = t(on ? 'lhide' : 'lshow'); p.focus(); }; };
const passBox = (label, auto) => `<label>${label}<span class="mpw"><input id="o-pass" type="password" autocomplete="${auto}" autocapitalize="none" spellcheck="false" required><button type="button" id="o-eye">${t('lshow')}</button></span></label>`;
const mailOf = id => `${id.toLowerCase()}@id.pshr-franchise-manager.netlify.app`;
const cleanId = v => { const x = v.toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^\d{6}$/.test(x) ? 'FM' + x : x; };
const idBox = () => { let last = ''; try { last = localStorage.getItem('staff-id') || ''; } catch {} return `<label>${t('lid')}<input id="o-id" value="${esc($('#o-id') ? $('#o-id').value : last)}" autocomplete="username" autocapitalize="characters" spellcheck="false" placeholder="FM000000" required></label>`; };
function staffLogin() {
  door(t('jhead'), `<form class="mform msec">${chips()}${idBox()}${passBox(t('lpw'), 'current-password')}<p class="merr" id="m-err" role="alert"></p><button class="mbtn">${t('llog')}</button><p class="mmut">${t('lhelp')}</p></form>`); pick(staffLogin); eye();
  root.querySelector('form').onsubmit = async e => {
    e.preventDefault(); const b = root.querySelector('.mbtn'), id = cleanId($('#o-id').value), p = $('#o-pass').value.trim(); if (!/^FM\d{6}$/.test(id)) return say(t('lbad')); busy(b, true);
    const go = password => sb.auth.signInWithPassword({ email: mailOf(id), password });
    let { error } = await go(p); if (error && error.status === 400 && p.length === 8 && p !== p.toUpperCase()) ({ error } = await go(p.toUpperCase()));   // the first password is in capitals
    if (error) { busy(b, false); return say(t(error.status === 429 ? 'lmany' : error.status ? 'lbad' : 'jnet')); }
    try { localStorage.setItem('staff-id', id); } catch {} fresh1 = true; enter();
  };
}
function newPassword() {
  door(t('lnew'), `<form class="mform msec">${chips()}<p>${t('lnewx')}</p>${passBox(t('lnewp'), 'new-password')}<p class="merr" id="m-err" role="alert"></p><button class="mbtn">${t('lsave')}</button></form>`); pick(newPassword); eye();
  root.querySelector('form').onsubmit = async e => {
    e.preventDefault(); const b = root.querySelector('.mbtn'), password = $('#o-pass').value; if (password.length < 8) return say(t('lshort')); busy(b, true);
    const r = await call({ do: 'password', password }); if (r.ok) { newHere = true; return enter(); }
    if (r.error === 'old') { await sb.auth.signOut({ scope: 'local' }).catch(() => {}); door(t('lnew'), `<section><p class="mtip" style="margin-inline:0">${t('lold')}</p><button class="mbtn" id="o-back">${t('back')}</button></section>`); $('#o-back').onclick = () => location.replace(location.pathname); return; }
    busy(b, false); say(t({ short: 'lshort' }[r.error] || 'jnet'));
  };
}

function welcome() {
  if (app === 'owner') return login(); if (app === 'staff') return staffLogin();
  door('Franchise Manager', '<section><button class="mbtn" id="o-staff">Staff login</button><button class="mbtn ghost" id="o-in">Owner login</button></section>'); $('#o-staff').onclick = () => location.assign('/staff'); $('#o-in').onclick = login;
}
function login() {
  door('Owner login', `<form class="mform msec"><p>For owners. Store managers and staff use the Store Staff app.</p><label>Email<input id="o-mail" autocomplete="username" autocapitalize="none" spellcheck="false" required></label><label>Password<input id="o-pass" type="password" autocomplete="current-password" required></label><p class="merr" id="m-err" role="alert"></p><button class="mbtn">Log in</button>${app ? '' : '<button type="button" class="mbtn ghost" id="o-back">Back</button>'}</form>`);
  if ($('#o-back')) $('#o-back').onclick = welcome;
  root.querySelector('form').onsubmit = async e => { e.preventDefault(); const b = root.querySelector('.mbtn'); busy(b, true); const v = $('#o-mail').value.trim(), id = cleanId(v), isId = /^FM\d{6}$/.test(id), p = $('#o-pass').value, go = password => sb.auth.signInWithPassword({ email: isId ? mailOf(id) : v, password }); let { error } = await go(p); if (error && isId && error.status === 400 && p.trim().length === 8 && p !== p.toUpperCase()) ({ error } = await go(p.trim().toUpperCase())); if (error) { busy(b, false); return say(error.status === 429 ? 'Too many tries. Wait a few minutes.' : error.status ? 'The email or password is not right.' : 'No internet. Check it and try again.'); } fresh1 = true; enter(); };
}
async function joining() {
  door('…', ''); const r = await join({});
  if (r.role === 'owner' && app === 'staff') return location.replace(`/owner#join=${code}`);
  if (r.role === 'owner') {
    const what = (r.names || []).length ? r.names.map(esc).join(' and ') : 'every store', s = (await sb.auth.getSession()).data.session, me = s && (await sb.from('members').select('role,main').eq('user_id', s.user.id).maybeSingle()).data;
    // Already logged in as an owner on this phone: one tap adds the store to the same login. The main account made the link for somebody else.
    if (me && me.role === 'owner') {
      const mail = `<b style="overflow-wrap:anywhere">${esc(s.user.email || '')}</b>`;
      door(me.main ? 'This link is for another owner' : `Add ${what}`, `<section class="msec"><p>${me.main ? `You are logged in as the main account, ${mail}. Send the link to the new owner and let them open it on their own phone. It works once.` : `It is added to the login you have, ${mail}. Your email and password stay the same, and you switch between your stores at the top of the app.`}</p><p class="merr" id="m-err" role="alert"></p><button class="mbtn" id="o-yes">${me.main ? 'Back to my app' : 'Add it to my login'}</button><button class="mbtn ghost" id="o-new">Use another login</button></section>`);
      $('#o-new').onclick = () => setUp(what); $('#o-yes').onclick = async () => { if (me.main) return enter(); const b = $('#o-yes'); busy(b, true); const x = await join({ add: 1 }); if (x.ok) return enter(); busy(b, false); say({ have: 'You have this already. Log in as usual.', old: 'This link has been used or is too old.', locked: 'This link is locked. Ask for a new one.', net: 'No internet. Check it and try again.' }[x.error] || 'It did not work. Try again in a minute.'); if (x.error === 'have') { b.textContent = 'Open the app'; b.onclick = enter; } };
      return;
    }
    return setUp(what);
  }
  if ((await sb.auth.getSession()).data.session) return enter();
  const net = r.error === 'net' || r.error === 'busy'; door('Owner login', `<section><p class="mtip" style="margin-inline:0">${net ? 'No internet. Check it and try again.' : 'This link has been used or is too old.'}</p><button class="mbtn" id="o-again">${net ? 'Try again' : 'Log in'}</button></section>`); $('#o-again').onclick = net ? joining : welcome;
}
function setUp(what) {
    door('Set up your owner login', `<form class="mform msec"><p>For <b>${what}</b>. Choose the email and password you will log in with. Do not use a password from another app.</p><p class="note" style="margin:0">Do you have an owner login here already? Type the same email and password. The store is added to it, and you keep one login.</p><label>Email<input id="o-mail" type="email" autocomplete="username" required></label><label>New password, 10 letters or more<input id="o-pass" type="password" autocomplete="new-password" minlength="10" required></label><p class="merr" id="m-err" role="alert"></p><button class="mbtn">Create my login</button></form>`);
    root.querySelector('form').onsubmit = async e => { e.preventDefault(); const b = root.querySelector('.mbtn'); busy(b, true); const x = await join({ email: $('#o-mail').value, password: $('#o-pass').value }); if (x.ok) return enter(); busy(b, false); say({ email: 'Check the email address.', short: 'Use a longer or less common password.', taken: 'This email has a login already. Type the password of that login, and the store is added to it.', locked: 'Too many wrong passwords. Ask for a new link.', old: 'This link has been used or is too old.', net: 'No internet. Check it and try again.' }[x.error] || 'It did not work. Try again in a minute.'); };
}
// The phone's own "install" offer. It becomes a button inside the app, and goes away once the app is installed.
// "Get the new icon", only for someone inside the installed Android app file. "Not now" is for three days.
const newIcon = () => { const K = 'fm-icon-later'; return { pic: '/staff-192.png', go: () => { location.href = '/get-staff'; }, later: () => { try { localStorage.setItem(K, String(Date.now())); } catch {} }, due: () => { try { return Date.now() - Number(localStorage.getItem(K) || 0) > 3 * 864e5; } catch { return true; } } }; };
let offer = null, repaint = () => {}; const install = { can: () => !!offer, go: async () => { const o = offer; if (!o) return; offer = null; o.prompt(); await o.userChoice.catch(() => {}); repaint(); } };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; repaint(); }); addEventListener('appinstalled', () => { offer = null; repaint(); });
// The activity log notes when an app is opened, logged in to or logged out of.
let fresh1 = false, newHere = false, last = 0; const seen = what => { if (what === 'open' && Date.now() - last < 18e5) return; last = Date.now(); return sb.rpc('seen', { a: document.body.classList.contains('staff') || document.body.classList.contains('manager') ? 'staff' : 'owner', what }).then(() => {}, () => {}); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && last) seen('open'); });
const DROP = 'fm-logins-', forget = () => { try { Object.keys(localStorage).filter(k => k.startsWith(DROP)).forEach(k => localStorage.removeItem(k)); } catch {} };   // first passwords not yet used, kept on the phone that made them
let alerts = null; async function logout() { if (app === 'staff') try { localStorage.removeItem(DROP + uid); } catch {} else forget(); try { sessionStorage.removeItem(SIDE); } catch {} if (alerts && alerts.state() === 'on') await Promise.race([alerts.off(), new Promise(r => setTimeout(r, 2500))]); await Promise.race([seen('out'), new Promise(r => setTimeout(r, 1500))]); await sb.auth.signOut({ scope: 'local' }).catch(() => {}); location.reload(); }

let uid = '';
async function enter() {
  const { data: { session } } = await sb.auth.getSession(); if (!session) return welcome();
  uid = session.user.id; const who = () => sb.from('members').select('role,staff_id,must_change,level,stores,main').eq('user_id', session.user.id).maybeSingle();
  const { data: m, error } = await who();
  if (error) { door(t('jhead'), `<section><p class="mtip" style="margin-inline:0">${t('jnet')}</p><button class="mbtn" id="o-again">${t('jgo')}</button></section>`); $('#o-again').onclick = enter; return; }
  if (!m) { await sb.auth.signOut({ scope: 'local' }).catch(() => {}); return welcome(); }
  if (m.role === 'owner') return owner(null, who, m);
  if (m.must_change) return newPassword();
  if (app !== 'owner') {
    // Someone's first time starts on their own side, where they fill in what is missing about them.
    const boss = await sb.from('docs').select('id').eq('coll', 'managers').eq('id', m.staff_id).eq('gone', false).maybeSingle(); if (newHere) try { sessionStorage.setItem(SIDE, 'me'); } catch {}
    return boss.data && (later ? later.m : side() !== 'me') ? owner(m.staff_id, who) : staff(m.staff_id, who);
  }
  door('This app is for the owners', `<section><p class="mtip" style="margin-inline:0">Staff and store managers use the Store Staff app, with the same Staff ID and password. A manager runs the store there too.</p><button class="mbtn" id="o-staffapp">Open the Staff app</button><button class="mbtn ghost" id="o-out">Log out</button></section>`); $('#o-staffapp').onclick = () => location.assign('/staff'); $('#o-out').onclick = logout;
}

/* ---------- one person's app: it can only ever fetch their own record ---------- */
async function staff(id, who) {
  staffMode(true); seen(fresh1 ? 'in' : 'open');
  const { me, openMe, refreshMe, openAlert, wantsDetails, oldFeed, tidyFeed } = await import('./me.js'), C = await import('./core.js'); staffMode(true);
  const db = connect(sb, { colls: ['feed', 'notices', 'policy', 'replies', 'ids', 'managers', 'tickets'], filters: tb => (tb === 'docs' ? [`id=eq.${id}`] : tb === 'help' ? [`staff_id=eq.${id}`] : [`staff_id=eq.${id}`, 'coll=eq.notices', 'coll=eq.policy']), onState: s => { netOff = s === 'off'; qShow(); } });
  queue = makeQueue({ post: (b, s) => post(b, s || 'join'), add: (rid, d) => db.add('replies', rid, d), onCount: () => qShow() });
  addEventListener('online', flushQueue); document.addEventListener('visibilitychange', () => { if (!document.hidden) flushQueue(); }); setInterval(() => { if (!document.hidden) flushQueue(); }, 15000); setTimeout(flushQueue, 1200);
  const check = async () => { const { data, error } = await who(); if (!error && (!data || data.must_change)) logout(); };
  // F, M or nothing, from the person's own record: which character celebrates with them. Without the function in the database (019) they choose one.
  me.sexed = sb.rpc('my_sex').then(({ data }) => { me.sex = data || ''; if (open) refreshMe(); }, () => {});
  me.logout = logout; me.manage = () => turn('desk'); me.install = install; me.icon = inShell() && window.FM.icon ? newIcon() : null; me.call = call; me.proof = proof; me.saveFile = saveBlob; me.desk = deskOf(db); me.send = async (kind, ref, data) => { const rid = Date.now().toString(36) + crypto.randomUUID().slice(0, 8), d = { staffId: id, kind, ref, data }; try { await db.add('replies', rid, d); return true; } catch (e) { console.warn(e); if (e.code === 'permission_denied') { check(); toast(t('jnet'), true); return false; } if (e.code === 'unavailable' && queue) { queue.push({ k: 'send', id: rid, d }); toast(tr(lang, 'qsave')); return 'queued'; } toast(t('jnet'), true); return false; } };
  let open = false; const got = {}, paint = k => { got[k] = true; if (!got.feed || !got.notices || !got.policy || !got.replies || !got.ids) return; if (!open) { open = true; openMe(root, { esc, toast, ic, view: newHere && wantsDetails() ? 'details' : 'home' });   // the first time, what is missing about the person is asked for before anything else
    newHere = false; nav.start('me', uid, () => toast(t('backagain'))); repaint = refreshMe; update.start(byAlert || !!(me.icon && me.icon.due())); if (later) { const g = later; later = null; const wait = n => (n && g.v === 'ticket' && !got.tickets ? setTimeout(() => wait(n - 1), 100) : openAlert(g)); wait(30); } } else refreshMe(); };
  alerts = me.alerts = phoneAlerts({ sb, call, app: 'staff', uid, lang: () => Math.max(0, LANGS.findIndex(l => l[0] === (localStorage.getItem('staff-lang') || 'en'))), changed: () => open && refreshMe() }); alerts.open = g => (g && g.m ? turn('desk', g) : openAlert(g)); alerts.start();
  const update = me.update = appUpdate({ app: 'staff', lang: () => Math.max(0, LANGS.findIndex(l => l[0] === (localStorage.getItem('staff-lang') || 'en'))), changed: () => open && refreshMe() }), byAlert = !!later;
  // At the start of a new week or month, or after an update of the app, the record is worked out again.
  let asked = 0, before = false; const stale = f => { return before || !f || !f.rules || !f.rules.prizes || f.pm !== C.payMonth(f.rules, C.iso(new Date())) || (f.week[0] || {}).from !== C.weekStart(C.iso(new Date())); };
  const renew = () => { if (stale(me.feed) && Date.now() - asked > 6e5) { asked = Date.now(); call({ do: 'refresh' }); } };
  db.doc(`feed/${id}`).onSnapshot(s => { const f = s.exists ? s.data() : null; before = oldFeed(f); me.feed = tidyFeed(f); paint('feed'); renew(); });
  db.doc(`ids/${id}`).onSnapshot(s => { me.ids = s.exists ? s.data() : null; paint('ids'); }); db.doc(`managers/${id}`).onSnapshot(s => { me.boss = s.exists; paint('boss'); });
  db.collection('notices').onSnapshot(s => { me.notices = s.docs.map(d => ({ ...d.data(), id: d.id })); paint('notices'); });
  db.doc('policy/rules').onSnapshot(s => { const p = s.exists ? s.data() : null; me.policy = p && p.v ? p : null; paint('policy'); });
  db.collection('replies').onSnapshot(s => { me.replies = s.docs.map(d => ({ ...d.data(), id: d.id })); paint('replies'); });
  db.collection('tickets').onSnapshot(s => { me.tickets = s.docs.map(d => ({ ...d.data(), id: d.id })).filter(t => t.kind === 'ask' && t.staffId === id); paint('tickets'); });
  setInterval(() => document.hidden || check(), 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) { check(); renew(); } });
}

/* ---------- the owner's app, and the same app for one store's manager ---------- */
const peeking = () => { try { return sessionStorage.getItem('fm-peek') === '1'; } catch { return false; } };
async function owner(boss, who, own = {}) {
  const { level, stores = null, main = false } = own;
  staffMode(false); if (boss) document.body.classList.add('manager'); seen(fresh1 ? 'in' : 'open'); root.innerHTML = '';
  const { box, daysFrom } = await import('./data.js'), { confirm, render, A, today, open, copy, message, waTo, waLink } = await import('./ui.js'), C = await import('./core.js');
  let list = {}; const load = async () => { const at = Date.now(), { data } = await sb.rpc('access_list'); if (data) { list = Object.fromEntries(data.map(x => [x.staff_id, x])); tidy(at); render(); } };
  const day = x => new Date(x).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  box.saveFile = saveBlob; let gone = false; // The main owner can look at the app as the other owners see it, in this tab only.
  box.peek = !boss && main && peeking(); box.view = !boss && (level === 'view' || box.peek); box.main = !boss && main && !box.peek; box.only = stores; document.body.classList.toggle('look', box.view);
  // Their language is there while the stores open, not only after it.
  if (box.view) import('./speak.js').then(s => s.langNow() || s.speak(s.langSaved(box.peek))).catch(() => {});
  // When another owner changes what this one may do, the app opens again with it.
  if (!boss) { const same = async () => { const { data, error } = await who(); if (!error && (!data || data.level !== level || String(data.stores || '') !== String(stores || '') || data.main !== main)) location.reload(); }; setInterval(() => document.hidden || same(), 60000); document.addEventListener('visibilitychange', () => document.hidden || same()); }
  if (boss) {
    box.admin = false; box.me = { id: boss, get name() { return (C.staffOf(box.D, boss) || {}).name || ''; } }; document.body.classList.add('manager'); let wait; const push = () => { clearTimeout(wait); wait = setTimeout(async () => { const r = await call({ do: 'refresh', now: 1 }); if (r.error) wait = setTimeout(push, 20000); }, 1200); };
    box.touchLater = push; const still = async () => { if (gone) return; const { data, error } = await who(), m = !error && data && !data.must_change && (await sb.from('docs').select('id').eq('coll', 'managers').eq('id', boss).eq('gone', false).maybeSingle()); if (!error && !m) { gone = true; logout(); } else if (!error && !m.error && !m.data) { gone = true; location.reload(); } }; setInterval(() => document.hidden || still(), 60000); document.addEventListener('visibilitychange', () => document.hidden || still());
  }
  const why = e => ({ person: 'This person is marked as left.', owner: 'You cannot make a login for this person. Ask an owner.', net: 'No internet. Check it and try again.' })[e] || 'The login was not made. Try again in a minute.';
  // A first password is kept only on the phone that made it, so it can be copied or sent later. It goes when the person has logged in,
  // when its 7 days are over, when a newer one was made, or when this phone logs out. It is never kept online.
  const KEPT = DROP + uid, fresh = new Map(), keep = () => { try { fresh.size ? localStorage.setItem(KEPT, JSON.stringify([...fresh])) : localStorage.removeItem(KEPT); } catch {} };
  try { for (const [k, x] of JSON.parse(localStorage.getItem(KEPT) || '[]')) if (x && x.id && x.password) fresh.set(k, x); } catch {}
  function tidy(at) { for (const [id, x] of fresh) { const l = list[id]; if (x.t > at) continue; if (!l || l.login_id !== x.id || l.joined_at || !l.temp_until || new Date(l.temp_until) < new Date() || (x.made && x.made !== l.made_at)) fresh.delete(id); else x.made = l.made_at; } keep(); }
  const has = id => list[id] && list[id].login_id, waiting = id => fresh.has(id) && !(list[id] && list[id].joined_at), state = id => { const l = list[id]; return !l || !l.login_id ? 'none' : l.joined_at && !l.temp_until ? 'in' : l.temp_until && new Date(l.temp_until) < new Date() ? 'late' : 'wait'; };
  // The Android app is offered only when its file was on the site at the last build.
  const apk = !!window.FM.apk;
  const words = id => {
    const x = waiting(id) && fresh.get(id), s = C.staffOf(box.D, id) || {}, st = (C.storeOf(box.D, s.storeId) || {}).name, web = `${location.origin}/staff`, get = apk ? `Install the app (Android phone):\n${location.origin}/store-staff.apk\nIf the phone asks, allow the install, then tap Install.` : `Open the app:\n${web}`;
    return `Hi ${s.name}, this is your Store Staff app${st ? ` for ${st}` : ''}.\n\n1. ${get}\n\n2. ${apk ? 'Open Store Staff and log in' : 'Log in'}:\nStaff ID: ${x ? x.id : (list[id] || {}).login_id}\n${x ? `First password: ${x.password}\n\n3. Choose your own password when the app asks. The first password works for 7 days.` : 'Use the password you chose. If you forgot it, ask me for a new one.'}${apk ? `\n\niPhone, or if it does not install, open:\n${web}` : ''}${box.D.managers[id] ? '\n\nYou manage this store. It opens in the same app: tap Manage the store.' : ''}\n\nNever share your password with anyone.`;
  };
  const phoneOf = id => (C.staffOf(box.D, id) || {}).phone, waBtn = (id, cls) => (waTo(phoneOf(id)) ? `<a class="btn${cls}" data-wa="${esc(id)}" target="_blank" rel="noopener" href="${esc(waLink(phoneOf(id), words(id)))}">${ic('send')}${(fresh.get(id) || {}).sent ? 'Send again' : 'WhatsApp'}</a>` : `<button class="btn${cls}" data-do="walogin" data-id="${esc(id)}">Add number</button>`);
  let group = [];
  const showLogins = ids => { ids = ids.filter(id => fresh.has(id)); if (!ids.length) return; group = ids; const one = ids.length === 1, n = id => esc((C.staffOf(box.D, id) || {}).name);
    open(`<div class="in2"><h2 id="dlgt">${one ? `${n(ids[0])}’s login` : `${ids.length} new logins`}</h2><p class="mut">${one ? 'Send it to their own number, or copy it.' : 'Send each one to that person’s own number, or copy it.'} The first password works for 7 days, and they choose their own when they log in.</p><div class="logins">${ids.map(id => `<div class="lgn"><div>${one ? '' : `<b>${n(id)}</b>`}<span class="mut sm">Staff ID</span><strong>${fresh.get(id).id}</strong><span class="mut sm">First password</span><strong>${fresh.get(id).password}</strong></div>${one ? '' : `<div class="lgb">${waBtn(id, ' main')}<button class="btn" data-do="copylogin" data-id="${esc(id)}">Copy</button></div>`}</div>`).join('')}</div><p class="note">WhatsApp opens the chat with the message written. You tap send. These logins also stay on each person’s page on this phone until they log in.</p><div class="foot">${one ? `${waBtn(ids[0], ' main')}<button class="btn" data-do="copylogin" data-id="${esc(ids[0])}">Copy login</button>` : '<button class="btn main" data-do="copyall">Copy all</button>'}<button class="btn line" data-do="close">Done</button></div></div>`);
    A.copyall = () => copy(ids.map(words).join('\n\n'), `${ids.length} logins copied`); };
  A.copylogin = el => copy(words(el.dataset.id), 'Login copied'); A.showlogins = () => showLogins([...fresh.keys()].filter(waiting));
  const make = async id => { const x = await call({ do: 'make', person: id }); if (x.ok) { fresh.set(id, { id: x.id, password: x.password, t: Date.now() }); keep(); } return x; };
  // Everything that is missing is asked for first: the number, then the login. Then the message is ready to send.
  A.walogin = el => { const id = el.dataset.id, many = el.closest('#dlg') && group.length > 1 ? group : null, go = () => (many ? showLogins(many) : waiting(id) ? showLogins([id]) : state(id) === 'in' ? message('Send the app link', words(id), 'It goes to their own number.', phoneOf(id)) : box.cloud.invite(id)); if (waTo(phoneOf(id))) go(); else box.phoneForm(id, go); };
  document.addEventListener('click', e => { const a = e.target.closest('[data-wa]'); if (!a) return; const x = fresh.get(a.dataset.wa); if (x) { x.sent = Date.now(); keep(); } setTimeout(() => { if (a.closest('#dlg') && x) a.lastChild.textContent = 'Send again'; else render(true); }, 400); });
  box.cloud = { logout, mine: boss ? () => turn('me') : null, has, waiting, state, words, pass: id => (waiting(id) ? fresh.get(id).password : ''), sent: id => (waiting(id) && fresh.get(id).sent) || 0, proof, touch: () => box.touchLater && box.touchLater(), loginId: id => (list[id] || {}).login_id || '',
    // The owners' activity log, one page at a time. The database gives it only to an owner.
    logs: async f => {
      const COL = { new: ['id', false], old: ['id', true], who: ['who_name', true], kind: ['kind', true] }, [c, up] = COL[f.sort] || COL.new, q = String(f.q || '').replace(/[^\p{L}\p{M}\p{N} .@-]/gu, '').trim();
      let x = sb.from('logs').select('id,at,day,app,kind,act,status,who,who_name,role,about,about_name,store_id,d', { count: 'exact' }).gte('day', f.from).lte('day', f.to);
      for (const [k, v] of [['kind', f.kind], ['status', f.status], ['app', f.app], ['store_id', f.store]]) if (v) x = x.eq(k, v);
      if (f.who) x = x.or(`who.eq."${f.who}",about.eq."${f.who}"`); if (q) x = x.or(`who_name.ilike."*${q}*",about_name.ilike."*${q}*"`);
      x = x.order(c, { ascending: up }); if (c !== 'id') x = x.order('id', { ascending: false }); const { data, error, count } = await x.range(f.page * f.size, (f.page + 1) * f.size - 1);
      return error ? (error.code === 'PGRST103' ? { rows: [], total: 0 } : { error: 1 }) : { rows: data, total: count || 0 };
    },
    owners: async () => { const { data } = await sb.from('logs').select('who,who_name').eq('role', 'owner').order('id', { ascending: false }).limit(1000); return [...new Map((data || []).filter(r => r.who).map(r => [r.who, r.who_name])).entries()]; },
    total: async () => { const { data } = await sb.rpc('proof_total'); return data && data[0] ? { files: Number(data[0].files), bytes: Number(data[0].bytes) } : null; }, clean: async before => { const r = await call({ do: 'proof-clean', before }); return r.ok ? r.n : null; }, count: () => [...fresh.keys()].filter(waiting).length, status: id => { const x = list[id]; if (!x || !x.login_id) return 'No login yet';
      return !x.temp_until ? `<span class="good b">Using the app since <span class="nb">${day(x.joined_at)}</span></span>` : new Date(x.temp_until) < new Date() ? '<span class="watch b">Did not log in within 7 days</span>' : 'Not opened yet'; },
    // Makes the Staff ID and first password, and shows them once to copy.
    invite: async id => { await load(); const s = C.staffOf(box.D, id), go = async () => { toast('Making the login'); const x = await make(id); await load(); if (x.ok) { $('#toast').hidden = true; showLogins([id]); } else toast(why(x.error), true); };
      if (has(id)) confirm(state(id) === 'in' ? `Make a new password for ${s.name}? The old one stops, and their phone is logged out.` : `Make a new first password for ${s.name}? The one made before stops working.`, 'Make it', go); else go(); },
    many: async ids => { const ok = []; let bad = ''; for (const [i, id] of ids.entries()) { toast(`Making login ${i + 1} of ${ids.length}`); const x = await make(id); if (x.ok) ok.push(id); else { bad = why(x.error); if (x.error === 'net' || x.error === 'owner') break; } } await load(); if (bad) toast(`${ok.length} of ${ids.length} made. ${bad}`, true); else $('#toast').hidden = true; showLogins(ok); } };
  A.endlogin = el => confirm('Stop their login? Their phone is logged out within a minute, and nothing more reaches it.', 'Stop login', async () => { const { error } = await sb.rpc('end_login', { person: el.dataset.id }); toast(error ? 'It did not work. Try again.' : 'Their login has stopped', !!error); if (!error) { fresh.delete(el.dataset.id); keep(); } load(); });
  window.STORE_DB = connect(sb, { colls: boss ? ['stores', 'staff', 'replies', 'ids', 'managers', 'settings', 'days', 'pay', 'advances', 'papers', 'final', 'tickets', 'rosters', 'notices'] : ['papers', 'final', 'tickets', 'rosters', 'stores', 'staff', 'tasks', 'licences', 'notices', 'replies', 'costs', 'payouts', 'advances', 'warnings', 'pay', 'money', 'closed', 'letters', 'feed', 'ids', 'managers', 'wins', 'policy', 'settings', 'handled', 'bills', 'invoices', 'wages', 'biz', 'days'], days: daysFrom(today()), onState: s => { $('#net').hidden = s !== 'off'; $('#net').textContent = 'No internet. You are looking at the last saved numbers.'; } });
  box.cloud.desk = deskOf(window.STORE_DB); box.cloud.roster = (store, week, part, marks, codes) => call({ do: 'roster-save', store, week, part, marks, codes });
  box.cloud.owner = { list: async () => { const { data, error } = await sb.rpc('owner_list'); return error ? [] : data; }, set: async (who, lvl, st) => !(await sb.rpc('owner_set', { who, lvl, st: st || null })).error, drop: async who => !(await sb.rpc('owner_drop', { who })).error,
    // The link holds a random code. Only its fingerprint is kept, so the link cannot be read back later.
    link: async (lvl, st) => { const b = crypto.getRandomValues(new Uint8Array(32)), c = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(c)))].map(x => x.toString(16).padStart(2, '0')).join(''), { error } = await sb.rpc('owner_link', { h, lvl, st: st || null }); return error ? '' : `${location.origin}/owner#join=${c}`; } }; box.install = install; box.uid = uid; const { openGo } = await import('./alerts-view.js'); alerts = box.cloud.alerts = phoneAlerts({ sb, call, app: 'owner', at: boss ? 'staff' : 'owner', uid, lang: () => 0, changed: () => render(), skip: box.view && !box.peek ? ['ask', 'due'] : [] }); alerts.open = g => (boss && g && !g.m ? turn('me', g) : openGo(g)); const update = box.cloud.update = appUpdate({ app: boss ? 'staff' : 'owner', lang: () => box.lang || 0, changed: () => render() }); await import('./app.js'); alerts.start(); update.start(!!later); setTimeout(() => import('./reader.js').then(r => r.readerAhead(true)).catch(() => {}), 9000); if (later) { openGo(later); later = null; } repaint = render; load(); setInterval(() => document.hidden || load(), 60000);
  const see = A.person; A.person = el => { see(el); load(); };
}
sb.auth.onAuthStateChange(e => { if (e === 'SIGNED_OUT' && document.body.dataset.in) location.reload(); });
code ? joining() : enter();
// Each app has its own helper in the background, so that an alert shows with the name of that app. The old shared one goes.
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js', { scope: app ? `/${app}` : '/' }).then(async r => { if (!app) return; for (const x of await navigator.serviceWorker.getRegistrations()) if (x !== r && new URL(x.scope).pathname === '/') await x.unregister(); }).then(() => navigator.serviceWorker.ready).then(r => r.active.postMessage({ fm: 'copy' })).catch(() => {});   // `copy`: it now takes its copy of the whole app, if it has none
