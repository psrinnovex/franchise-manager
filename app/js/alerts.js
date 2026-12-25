// Alerts on this phone, for both apps: turns them on and off, keeps the list, and tells the app which screen a tap should open.
// The words are in alertwords.js, showing them is done by sw.js, and who is told what is decided in the database (011-alerts.sql).
// Without that part of the database nothing here shows: `ready` stays false.
import { alertWords } from './alertwords.js';

const keep = { get: k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} } };
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), text = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const IOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), ANDROID = () => /Android/.test(navigator.userAgent);
const alone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const slow = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);

/* Which app opened this page. The Android app says so when it opens the page, and since version 3.0 it also gives its number. */
export function openedBy(app) {
  const q = new URLSearchParams(location.search).get('apk'); if (/^\d{1,6}$/.test(q || '')) keep.set(`fm-apk-${app}`, q);
  try { if (/^android-app:\/\/com\.pshrinnovex\./.test(document.referrer) || q) sessionStorage.setItem('fm-twa', '1'); return { twa: sessionStorage.getItem('fm-twa') === '1', apk: Number(keep.get(`fm-apk-${app}`)) || 0 }; } catch { return { twa: false, apk: 0 }; }
}
/* What was tapped, when the tap opened this page: #tap=[alert, kind, screen] */
export function tapIn() { const m = /[#&]tap=([^&]+)/.exec(location.hash); if (!m) return null; try { const [i, kind, go] = JSON.parse(decodeURIComponent(m[1])); return { i: Number(i), kind: String(kind), go: String(go) }; } catch { return null; } }

// app: 'owner', 'staff', or '' for the front page. work: the promise of the service worker. ask: the public key, from the sending service.
export function alertBox({ app, uid, sb, ask, work, lang, paint, from = {}, tap = null }) {
  const FLAG = `fm-alerts-${app}`, LATER = `fm-alerts-later-${app}`, can = () => 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator && !!work;
  let sub = null, pub = '', last = null, tied = 0, ver = 0, route = null, wait = tap, did = [0, 0], timer = 0, old = false, lost = false;
  const wants = () => keep.get(FLAG) === uid, allowed = () => can() && Notification.permission === 'granted', rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a); if (error) throw error; return data; };
  const reg = async () => { const r = await work; if (!r) throw new Error('worker'); if (r.active) return r; const w = r.installing || r.waiting; await slow(new Promise(ok => { if (w.state === 'activated') ok(); w.addEventListener('statechange', () => w.state === 'activated' && ok()); }), 15000); return r; };
  if (from.twa && !from.apk && navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) navigator.userAgentData.getHighEntropyValues(['platformVersion']).then(v => { ver = v.platform === 'Android' ? parseInt(v.platformVersion, 10) || 0 : 0; paint(); }, () => {});

  const box = {
    app, ready: false, fresh: 0, rows: null, busy: false, trip: '', bad: '',
    // on, off, or why it cannot be turned on: page (open the app's own page), home (iPhone, not on the Home Screen), ios (iPhone too old), old (the Android app needs its new version), blocked, none
    get how() {
      if (!app) return 'page'; if (!can()) return IOS() ? (alone() ? 'ios' : 'home') : 'none'; if (IOS() && !alone()) return 'home';
      if (Notification.permission === 'denied') return 'blocked'; if (Notification.permission === 'default' && (old || (from.twa && !from.apk && ver >= 13))) return 'old';
      return wants() && allowed() && !lost ? 'on' : 'off';
    },
    get place() { return IOS() ? 'ios' : from.twa ? 'app' : ANDROID() ? 'android' : 'web'; },
    // The first screen offers alerts, until they are on or the person says "not now" (asked again after two weeks).
    get offer() { return box.ready && ['off', 'home', 'old', 'page'].includes(box.how) && !box.busy && !(Number(keep.get(LATER)) > Date.now()); }, later() { keep.set(LATER, String(Date.now() + 12096e5)); paint(); },
    words: r => alertWords(r.kind, r.p, lang(), app || 'owner'),

    async on() {
      if (box.busy) return; box.busy = true; box.bad = ''; box.trip = '';
      try {   // the question comes first, because a phone allows it only straight after a tap
        const p = await Notification.requestPermission(); if (p !== 'granted') { if (p === 'denied' && Notification.permission === 'default' && ANDROID()) old = true; return; }
        paint(); keep.set(FLAG, uid); await tie(); keep.set(LATER, '');
      } catch (e) { console.warn('alerts', e); keep.set(FLAG, ''); box.bad = e.code === '22023' ? 'phone' : 'net'; } finally { box.busy = false; paint(); }
    },
    async off() { box.busy = true; box.trip = ''; paint(); await quit(); box.later(); box.busy = false; paint(); },
    // Before logging out: this phone stops getting alerts, and those still showing on it go away.
    async leave() { if (can() && app) await slow(quit(), 2500).catch(() => {}); },
    async test() {
      if (['going', 'sent'].includes(box.trip)) return; box.trip = 'going'; box.bad = ''; paint(); clearTimeout(timer);
      try { if (!sub) await tie(); let r = await rpc('alerts_test', { e: sub.endpoint }); if (r === 'off') { await tie(); r = await rpc('alerts_test', { e: sub.endpoint }); } if (box.trip === 'going') box.trip = r === 'ok' ? 'sent' : r === 'many' ? 'many' : 'late'; } catch (e) { console.warn('alerts', e); box.trip = 'net'; }
      if (box.trip === 'sent') timer = setTimeout(() => { if (box.trip === 'sent') { box.trip = 'late'; paint(); } }, 25000); paint();
    },
    // The new language counts for the next alert on.
    async again() { if (wants() && allowed()) await tie().catch(() => {}); },

    // Marks alerts as read: some of them, or all.
    async read(ids) {
      const L = (box.rows || []).filter(r => !r.read_at && (!ids || ids.includes(r.id))), at = new Date().toISOString(); for (const r of L) r.read_at = at; box.fresh = ids ? Math.max(0, box.fresh - L.length) : 0; paint();
      try { box.fresh = await rpc('alerts_read', { a: app || 'owner', ids: ids || null }); } catch (e) { console.warn('alerts', e); last = null; } count(); tidy(ids); paint();
    },
    // The screen an alert is about is open, so that alert has been seen. fits(go): is this alert about it?
    saw(fits) { if (!box.ready || document.hidden || !box.rows) return; const L = box.rows.filter(r => !r.read_at && fits(r.go)).map(r => r.id); if (L.length) Promise.resolve().then(() => box.read(L)); },
    // The app can show its screens now. to(go, kind) opens one; here(go) says whether it is on the screen.
    start(to, here) { if (route) return; route = to; box.here = here; if (wait) { const x = wait; wait = null; open(x); } fetchTap(); },
    open: x => open(x, true),
  };

  // Ties this phone to this person: asks the phone's own browser for an address, and gives it to the database.
  async function tie() {
    const r = await reg(); if (!pub) pub = await ask(); if (!pub) throw new Error('no key'); let s = await r.pushManager.getSubscription();
    const had = s && s.options && s.options.applicationServerKey; if (had && text(had) !== pub) { await s.unsubscribe(); s = null; }
    s ||= await slow(r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(pub) }), 30000); const k = s.toJSON().keys;
    await rpc('alerts_on', { a: app, e: s.endpoint, k: k.p256dh, s: k.auth, l: app === 'owner' ? 'en' : lang() }); sub = s; tied = Date.now(); lost = false;
  }
  async function quit() {
    keep.set(FLAG, ''); keep.set(LATER, ''); const s = sub; sub = null;
    try { const r = await reg(), x = s || (await r.pushManager.getSubscription()); if (x) await Promise.allSettled([rpc('alerts_off', { e: x.endpoint }), x.unsubscribe()]); for (const n of await r.getNotifications()) n.close(); } catch (e) { console.warn('alerts', e); } if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {});
  }
  // The number on the app's icon, and the alerts still showing on the phone.
  const count = () => { if (app && allowed() && navigator.setAppBadge) (box.fresh ? navigator.setAppBadge(box.fresh) : navigator.clearAppBadge()).catch(() => {}); };
  const tidy = async ids => { if (!allowed()) return; try { for (const n of await (await reg()).getNotifications()) if (!ids || (n.data && ids.includes(n.data.i))) n.close(); } catch {} };
  const load = async () => { const { data, error } = await sb.from('alerts').select('id,kind,p,go,at,read_at').eq('app', app || 'owner').neq('kind', 'test').order('id', { ascending: false }).limit(100); if (!error) box.rows = data; };
  // What is new, and whether this phone is still tied. Phones change their address now and then, so it is given again on opening.
  let looking = false;
  async function look() {
    if (looking) return; looking = true;
    try {
      const { data, error } = await sb.rpc('alerts_info', { a: app || 'owner' }); if (error) return; if (!data) { box.ready = false; return; }
      if (data.key) pub = data.key; if (data.last !== last || data.new !== box.fresh) { await load(); last = data.last; } box.fresh = data.new; box.ready = true; count();
      if (can() && app && !box.busy) {
        if (wants() && allowed()) { if (!sub || !data.phones || Date.now() - tied > 216e5) await tie().catch(e => { lost = !sub && navigator.onLine; throw e; }); }
        else { sub = null; const r = await reg(), s = await r.pushManager.getSubscription(); if (s && !wants()) await s.unsubscribe(); }   // someone else was logged in here before
      }
    } catch (e) { console.warn('alerts', e); } finally { looking = false; paint(); }
  }
  // A tap opens its screen once, also when the phone tells of it in more than one way.
  function open(x, sure) {
    if (!x || (!sure && x.i && did[0] === x.i && Date.now() - did[1] < 15000)) return; if (!route) { wait = x; return; }
    did = [x.i, Date.now()]; route(String(x.go || ''), String(x.kind || '')); if (x.i) box.read([x.i]);
  }
  // Some iPhones open the app but forget which alert was tapped, so sw.js also writes it down.
  async function fetchTap() { if (!app || !route || !('caches' in window)) return; try { const c = await caches.open('fm-tap'), r = await c.match(`/tap-${app}`); if (!r) return; const x = await r.json(); await c.delete(`/tap-${app}`); if (Date.now() - x.t < 60000) open(x); } catch {} }

  if ('serviceWorker' in navigator && app) navigator.serviceWorker.addEventListener('message', e => {
    const d = e.data || {}; if (d.app !== app) return;
    if (d.on && e.ports[0]) e.ports[0].postMessage(!document.hidden && !!box.here && box.here(String(d.on)));   // sw.js asks whether that screen is open, so a chat that is being read makes no sound
    if (d.alert) { if (d.alert.kind === 'test' && box.trip) { clearTimeout(timer); box.trip = 'came'; paint(); } look(); }
    if (d.tap) { open(d.tap); fetchTap(); } if (d.again) { tied = 0; look(); }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { fetchTap(); look(); } }); setInterval(() => document.hidden || look(), 60000); look();
  return box;
}
