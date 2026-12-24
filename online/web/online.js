// The front door of the online version: log in, join from a link, then open the right app for that person.
import { createClient } from '../vendor/supabase.js';
import { connect } from './cloud.js';
import { tr, LANGS } from './lang.js';
import { esc, ic, toast, $ } from './ui.js';

// The Owner app opens /owner and the Staff app opens /staff. Each keeps its own login, so both can be on one phone.
const app = document.documentElement.dataset.app || '';
const { url, key } = window.FM, sb = createClient(url, key, { auth: { storageKey: app === 'staff' ? 'fm-staff' : 'fm-login', detectSessionInUrl: false } }), root = $('#me');
const code = (/[#&]join=([A-Za-z0-9_-]{32,64})/.exec(location.hash) || [])[1]; if (code) history.replaceState(null, '', location.pathname);
addEventListener('hashchange', () => /[#&]join=/.test(location.hash) && location.reload());   // a joining link tapped while this page is already open
let lang = 0; try { lang = Math.max(0, LANGS.findIndex(l => l[0] === localStorage.getItem('staff-lang'))); } catch {}
const t = k => tr(lang, k), staffMode = on => document.body.classList.toggle('staff', on);
const door = (art, h, body) => { staffMode(true); root.lang = LANGS[lang][0]; root.innerHTML = `<main class="mview"><header class="mhero t-other" style="--c:#097d70"><h1>${h}</h1><img src="art/${art}.webp" alt=""></header>${body}</main>`; };
const chips = () => `<div class="mlangs">${LANGS.map((l, i) => `<button type="button" data-l="${i}" aria-pressed="${i === lang}">${l[1]}</button>`).join('')}</div>`;
const pick = again => root.querySelectorAll('[data-l]').forEach(b => (b.onclick = () => { lang = Number(b.dataset.l); try { localStorage.setItem('staff-lang', LANGS[lang][0]); } catch {} again(); }));
const say = m => { const e = $('#m-err'); if (e) e.textContent = m; };
const busy = (b, on) => { b.disabled = on; b.style.opacity = on ? 0.6 : 1; };
async function join(body) {
  const r = await fetch(`${url}/functions/v1/join`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: key }, body: JSON.stringify({ code, ...body }) }).catch(() => null);
  if (!r) return { error: 'net' }; const j = await r.json().catch(() => ({ error: 'busy' }));
  if (j.ok) { const { error } = await sb.auth.setSession(j); if (error) return { error: 'busy' }; }
  return j;
}
const WHY = { digits: 'jwrong', locked: 'jold', old: 'jold', net: 'jnet', busy: 'jnet' };

function welcome() {
  if (app === 'owner') return login();
  door('team-other', t('jhead'), `<section><p class="mlead" style="padding-inline:0">${t('jnone')}</p>${chips()}${app === 'staff' ? '' : '<button class="mbtn ghost" id="o-in">Owner login</button>'}</section>`); pick(welcome); if ($('#o-in')) $('#o-in').onclick = login;
}
function login() {
  door('crate', 'Owner login', `<form class="mform msec"><label>Email<input id="o-mail" type="email" autocomplete="username" required></label><label>Password<input id="o-pass" type="password" autocomplete="current-password" required></label><p class="merr" id="m-err" role="alert"></p><button class="mbtn">Log in</button>${app ? '' : '<button type="button" class="mbtn ghost" id="o-back">Back</button>'}</form>`);
  if ($('#o-back')) $('#o-back').onclick = welcome;
  root.querySelector('form').onsubmit = async e => { e.preventDefault(); const b = root.querySelector('.mbtn'); busy(b, true); const { error } = await sb.auth.signInWithPassword({ email: $('#o-mail').value.trim(), password: $('#o-pass').value }); if (error) { busy(b, false); return say(error.status === 429 ? 'Too many tries. Wait a few minutes.' : error.status ? 'The email or password is not right.' : 'No internet. Check it and try again.'); } enter(); };
}
async function joining() {
  door('letter', '…', ''); const r = await join({});
  if ((r.role === 'owner' && app === 'staff') || (r.role === 'staff' && app !== 'staff')) return location.replace(`/${r.role}#join=${code}`);
  if (r.role === 'owner') {
    door('crate', 'Set up your owner login', `<form class="mform msec"><p>Choose the email and password you will log in with. Do not use a password from another app.</p><label>Email<input id="o-mail" type="email" autocomplete="username" required></label><label>New password, 10 letters or more<input id="o-pass" type="password" autocomplete="new-password" minlength="10" required></label><p class="merr" id="m-err" role="alert"></p><button class="mbtn">Create my login</button></form>`);
    root.querySelector('form').onsubmit = async e => { e.preventDefault(); const b = root.querySelector('.mbtn'); busy(b, true); const x = await join({ email: $('#o-mail').value, password: $('#o-pass').value }); if (x.ok) return enter(); busy(b, false); say({ email: 'Check the email address.', short: 'Use a longer or less common password.', taken: 'This email already has a login. Use another one.', old: 'This link has been used or is too old.', net: 'No internet. Check it and try again.' }[x.error] || 'It did not work. Try again in a minute.'); };
    return;
  }
  if (r.role !== 'staff') { const me = (await sb.auth.getSession()).data.session; if (me) return enter(); door('team-other', t('jhead'), `<section><p class="mtip" style="margin-inline:0">${t(WHY[r.error] || 'jold')}</p>${chips()}${r.error === 'net' ? `<button class="mbtn" id="o-again">${t('jgo')}</button>` : ''}</section>`); pick(joining); if ($('#o-again')) $('#o-again').onclick = joining; return; }
  const form = () => {
    door('team-other', t('jhead'), `<form class="mform msec">${chips()}<label>${t('jask')}<input id="o-dig" class="mdig" inputmode="numeric" autocomplete="off" maxlength="4" pattern="[0-9]{4}" required></label><p class="merr" id="m-err" role="alert"></p><button class="mbtn">${t('jgo')}</button></form>`); pick(form);
    root.querySelector('form').onsubmit = async e => { e.preventDefault(); const b = root.querySelector('.mbtn'); busy(b, true); const x = await join({ digits: $('#o-dig').value }); if (x.ok) return enter(); busy(b, false); say(t(WHY[x.error] || 'jnet')); };
  }; form();
}
// The phone's own "install" offer. It becomes a button inside the app, and goes away once the app is installed.
let offer = null, repaint = () => {}; const install = { can: () => !!offer, go: async () => { const o = offer; if (!o) return; offer = null; o.prompt(); await o.userChoice.catch(() => {}); repaint(); } };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; repaint(); }); addEventListener('appinstalled', () => { offer = null; repaint(); });
async function logout() { await sb.auth.signOut({ scope: 'local' }).catch(() => {}); location.reload(); }

async function enter() {
  const { data: { session } } = await sb.auth.getSession(); if (!session) return welcome();
  const who = () => sb.from('members').select('role,staff_id').eq('user_id', session.user.id).maybeSingle();
  const { data: m, error } = await who();
  if (error) { door('team-other', t('jhead'), `<section><p class="mtip" style="margin-inline:0">${t('jnet')}</p><button class="mbtn" id="o-again">${t('jgo')}</button></section>`); $('#o-again').onclick = enter; return; }
  if (!m) { await sb.auth.signOut({ scope: 'local' }).catch(() => {}); return welcome(); }
  if (m.role === 'owner') return owner();
  staff(m.staff_id, who);
}

/* ---------- one person's app: it can only ever fetch their own record ---------- */
async function staff(id, who) {
  const { me, openMe, refreshMe } = await import('./me.js'); staffMode(true);
  const db = connect(sb, { colls: ['feed', 'notices', 'policy', 'replies'], filters: () => [`staff_id=eq.${id}`, 'coll=eq.notices', 'coll=eq.policy'], onState: s => { $('#net').hidden = s !== 'off'; $('#net').textContent = t('jnet'); } });
  const check = async () => { const { data, error } = await who(); if (!error && !data) logout(); };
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
  const { box } = await import('./data.js'), { open, render, A, today } = await import('./ui.js'), C = await import('./core.js');
  let list = {}; const load = async () => { const { data } = await sb.rpc('access_list'); if (data) { list = Object.fromEntries(data.map(x => [x.staff_id, x])); render(); } };
  const day = x => new Date(x).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  box.saveFile = (name, data) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); toast('Saved'); };
  box.cloud = { logout, status: id => { const x = list[id]; return !x ? 'No login yet' : x.joined_at ? `<span class="good b">Using the app since ${day(x.joined_at)}</span>` : `Link made, works until ${day(x.link_until)}`; },
    invite: async id => {
      await load();
      const s = C.staffOf(box.D, id), ph = String(s.phone || '').replace(/\D/g, ''); if (ph.length < 10) return toast('Add their mobile number first. Tap Edit.', true);
      const c = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g, '-').replace(/\//g, '_'), h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(c)))].map(b => b.toString(16).padStart(2, '0')).join('');
      const { error } = await sb.rpc('make_link', { person: id, h }); if (error) return toast(error.message === 'Person not found' ? 'This person is marked as left.' : 'The link could not be made. Check your internet and try again.', true);
      const link = `${location.origin}/staff#join=${c}`, text = `${s.name}, this is your staff app: score, salary, messages, offer letter and store rules. Open this link on your own phone: ${link}`, wa = `https://wa.me/${ph.length === 10 ? '91' + ph : ph}?text=${encodeURIComponent(text)}`;
      open(`<div class="in2"><h2 id="dlgt">Login link for ${esc(s.name)}</h2><p class="mut">It works once, for 7 days, and asks for the last 4 digits of ${esc(s.phone)}. ${(list[id] || {}).joined_at ? 'Their old phone stops working when they use it.' : 'Send it only to them.'}</p><textarea readonly style="min-height:120px">${esc(text)}</textarea><div class="acts"><a class="btn main" href="${esc(wa)}" target="_blank" rel="noopener">Open WhatsApp</a><button class="btn" data-do="copylink">Copy</button><button class="btn line" data-do="close">Close</button></div>${(list[id] || {}).joined_at ? `<div class="acts"><button class="btn line" data-do="endlogin" data-id="${esc(id)}">Stop their login now</button></div>` : ''}</div>`); load();
    } };
  A.copylink = () => { const x = $('#dlg textarea'); navigator.clipboard.writeText(x.value).then(() => toast('Copied'), () => { x.select(); toast('Press and hold the text to copy it', true); }); };
  A.endlogin = async el => { const { error } = await sb.rpc('end_login', { person: el.dataset.id }); toast(error ? 'It did not work. Try again.' : 'Their login has stopped', !!error); $('#dlg').close(); load(); };
  window.STORE_DB = connect(sb, { colls: ['stores', 'staff', 'tasks', 'licences', 'notices', 'replies', 'costs', 'payouts', 'advances', 'warnings', 'pay', 'money', 'closed', 'letters', 'feed', 'policy', 'settings', 'handled', 'days'], days: `${C.addMonths(C.monthOf(today()), -1)}-01`, onState: s => { $('#net').hidden = s !== 'off'; $('#net').textContent = 'No internet. You are looking at the last saved numbers.'; } });
  box.install = install; await import('./app.js'); repaint = render; load(); setInterval(() => document.hidden || load(), 60000);
  const see = A.person; A.person = el => { see(el); load(); };
}
sb.auth.onAuthStateChange(e => { if (e === 'SIGNED_OUT' && document.body.dataset.in) location.reload(); });
code ? joining() : enter();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
