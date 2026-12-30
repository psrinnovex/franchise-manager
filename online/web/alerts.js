// Alerts on this phone: turning them on and off, and knowing what this phone can do.
// `state` is one of: on, off, home (an iPhone needs the app on its Home Screen first), update (the installed Android app is too old to show alerts),
// blocked (the person or the phone said no), none (this phone cannot).
import { u8 } from './bytes.js';
import { ring, canRing, quietNow } from './chime.js';
const nav = navigator, ios = /iP(hone|ad|od)/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1), full = () => matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
// The new Android apps open the site with ?v=2, and Android says which app opened the page. Both are remembered, because a tap on an alert opens it without them.
export function whichApp(app) {
  const v = Number(new URLSearchParams(location.search).get('v')) || 0; if (v) { put(`fm-shell-${app}`, String(v)); try { history.replaceState(history.state, '', location.pathname + location.hash); } catch {} }
  try { if (/^android-app:\/\/com\.pshrinnovex\./.test(document.referrer)) sessionStorage.setItem('fm-shell', '1'); } catch {}
}
export const inShell = () => { try { return sessionStorage.getItem('fm-shell') === '1'; } catch { return false; } };
// Chrome's own "Install app" from the browser (a WebAPK): the page runs on its own, on Android, and the app never says ?v=.
// It is not our app and can never use the microphone, so it is told to install the new one.
export const webApk = () => { try {
  if (/^android-app:\/\/org\.chromium\.webapk\./.test(document.referrer)) return true;
  // On its own on Android and not opened by our app. The fm-shell note is not used here: our own app writes it on the same site and would hide a WebAPK.
  return full() && /Android/.test(nav.userAgent) && !inShell() && !/^android-app:\/\/com\.pshrinnovex\./.test(document.referrer);
} catch { return false; } };

// The first Android app: it opened this page, and it does not say ?v=.
export const firstShell = app => inShell() && !get(`fm-shell-${app}`);

// `skip` are the kinds that this person has no screen for. They are not in the list, not counted, and they do not ring.
// `app` is whose list it is, and `at` the app on this phone that rings. They differ for a store manager: the store's alerts ring in the Staff app.
export function phoneAlerts({ sb, call, app, at = app, uid, lang, changed, skip = [] }) {
  const FLAG = `fm-alerts-${at}`, scope = `/${at}`, has = 'serviceWorker' in nav && 'PushManager' in window && 'Notification' in window; let on = false, android = 0, chrome = '', refused = false;
  const flag = () => { try { return JSON.parse(get(FLAG) || 'null'); } catch { return null; } }, old = () => firstShell(at) && !(android && android < 13);
  const me = { info: { fresh: 0, off: [], quiet: app === 'owner', phones: 0, rows: [] }, ios, busy: false };
  // The sound of the open app. `id` is the message or the talk that it is about, so that the same news does not ring twice.
  let newest = -1; const bell = me.bell = (id, hot, quiet = me.info.quiet) => (!hot && quietNow(quiet) ? false : ring(id, { hot, fest: /^fest-/.test(id) }));
  me.state = () => (ios && !full() ? 'home' : !has ? 'none' : on && Notification.permission === 'granted' ? 'on' : old() ? 'update' : Notification.permission === 'denied' || refused ? 'blocked' : 'off');
  const worker = async () => { const r = (await nav.serviceWorker.getRegistration(scope)) || null; const ok = r && new URL(r.scope).pathname === scope ? r : await nav.serviceWorker.register('/sw.js', { scope }); if (ok.active) return ok; const w = ok.installing || ok.waiting; await new Promise(res => { if (!w || w.state === 'activated') return res(); w.addEventListener('statechange', () => w.state === 'activated' && res()); setTimeout(res, 8000); }); return ok; };
  const same = (s, key) => { const k = s.options && s.options.applicationServerKey; if (!k) return true; const a = new Uint8Array(k), b = u8(key); return a.length === b.length && a.every((x, i) => x === b[i]); };
  async function join() {
    const r = await call({ do: 'push-key' }, 'alerts'); if (!r.ok) return false; const w = await worker(); let s = await w.pushManager.getSubscription(); if (s && !same(s, r.key)) { await s.unsubscribe(); s = null; }
    s ||= await w.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(r.key) }); const j = s.toJSON();
    const { error } = await sb.rpc('push_on', { ap: at, q: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, lang: String(lang()) } }); if (error) { console.warn(error); return false; }
    put(FLAG, JSON.stringify({ u: uid, l: lang(), t: Date.now(), e: j.endpoint })); on = true; return true;
  }
  // Only from a tap: phones show their question only then.
  me.on = async () => { if (me.busy) return ''; me.busy = true; try { const p = await Notification.requestPermission(); if (p !== 'granted') { refused = p === 'denied'; return me.state(); } refused = false; const ok = await join(); if (ok) await me.load(); return ok ? 'on' : 'net'; } catch (e) { console.warn(e); return Notification.permission === 'granted' ? 'net' : me.state(); } finally { me.busy = false; changed(); } };
  me.off = async () => { const f = flag(); put(FLAG, null); on = false; try { const w = await nav.serviceWorker.getRegistration(scope), s = w && (await w.pushManager.getSubscription()), e = (s && s.endpoint) || (f && f.e); if (e) await sb.rpc('push_off', { ap: at, e }).then(() => {}, () => {}); if (s) await s.unsubscribe().catch(() => {}); } catch (e) { console.warn(e); } changed(); };
  me.load = async () => { const { data, error } = await sb.rpc('alert_list', { ap: app }); if (error || !data) return false; const was = JSON.stringify(me.info); const rows = (data.rows || []).filter(x => !skip.includes(x.cat)), top = Math.max(0, ...rows.map(x => Number(x.id) || 0)); if (newest >= 0) for (const x of rows) if (Number(x.id) > newest && !x.read && !(data.off || []).includes(x.cat)) { bell(`a${x.id}`, x.hot, data.quiet); if (me.came) me.came(x); break; } newest = Math.max(newest, top); me.info = { ...data, rows, fresh: skip.length ? rows.filter(x => !x.read).length : data.fresh }; if (nav.setAppBadge && at === 'owner') (me.info.fresh ? nav.setAppBadge(me.info.fresh) : nav.clearAppBadge()).catch(() => {}); if (JSON.stringify(me.info) !== was) changed(); return true; };
  me.set = async (off, quiet) => { const was = me.info; me.info = { ...was, off, quiet }; changed(); const { error } = await sb.rpc('alert_set', { ap: app, o: off, q: quiet }); if (error) { me.info = was; changed(); } return !error; };
  me.read = async (one, upto) => { const F = me.info.rows; me.info = { ...me.info, rows: F.map(x => (x.id === one || (!one && x.id <= upto) ? { ...x, read: true } : x)) }; me.info.fresh = me.info.rows.filter(x => !x.read).length; changed(); await sb.rpc('alert_read', { ap: app, upto: upto || 0, ...(one ? { one } : {}) }).then(() => {}, () => {}); };
  // After a test the page says how far it got: `wait`, `came` (this phone has it and handed it to Android), `bad` (the phone refused to show it) or `late`.
  me.tried = null; let clock = 0; const step = (s, why) => { clearTimeout(clock); me.tried = { s, why: why || '', at: new Date() }; changed(); };
  me.test = async () => { step('wait'); const { data, error } = await sb.rpc('alert_test', { ap: app }), ok = !error && data === true; if (!ok) { me.tried = null; changed(); } else if (me.tried.s === 'wait') clock = setTimeout(() => step('late'), 25000); return ok; };
  // What this phone has, for a screenshot when something does not work.
  me.about = have => [have && `App ${have}`, android && `Android ${android}`, chrome && `Chrome ${chrome}`].filter(Boolean).join(' · ');
  // Each time the app opens: the phone may have a new address, the person may have changed the language, or got a new password.
  me.start = async () => {
    try { if (nav.userAgentData) android = parseInt((await nav.userAgentData.getHighEntropyValues(['platformVersion'])).platformVersion, 10) || 0; if (nav.userAgentData && nav.userAgentData.platform !== 'Android') android = 0; chrome = ((nav.userAgentData && nav.userAgentData.brands) || []).filter(x => /Chrome|Chromium/.test(x.brand)).map(x => x.version)[0] || ''; } catch {}
    const f = flag(); on = !!f && f.u === uid && has && Notification.permission === 'granted'; changed(); const ok = await me.load(); if (ok) quietly(); if (f && f.u !== uid) put(FLAG, null); if (!on) return;
    try { const w = await worker(), s = await w.pushManager.getSubscription(); if (!s || s.endpoint !== f.e || f.l !== lang() || Date.now() - f.t > 3 * 864e5 || (ok && !me.info.phones)) await join(); } catch (e) { console.warn(e); }
  };
  // The kinds in `skip` are switched off once. When the same person gets full control later, they are switched on again.
  const LOOK = `fm-look-${uid}`, quietly = () => { const { off, quiet } = me.info; if (skip.some(k => !off.includes(k))) { put(LOOK, skip.join()); me.set([...new Set([...off, ...skip])], quiet); } else if (!skip.length && get(LOOK)) { const back = get(LOOK).split(','); put(LOOK, null); me.set(off.filter(k => !back.includes(k)), quiet); } };
  me.lang = () => { const f = flag(); if (on && f && f.l !== lang()) join().catch(e => console.warn(e)); };
  // The helper asks if this page plays the sound itself. On an iPhone it never does, because its silent switch would swallow it.
  if (has) nav.serviceWorker.addEventListener('message', e => { if (e.data && e.data.fm === 'ring' && e.ports[0]) { const yes = !ios && canRing(); e.ports[0].postMessage(yes); if (yes) ring(e.data.id, { hot: e.data.hot, fest: e.data.fest }); return; } if (e.data && e.data.fm === 'alert') { me.load(); if (e.data.came && me.tried && me.tried.s !== 'came') step(e.data.bad ? 'bad' : 'came', e.data.bad); if (e.data.go && me.open) me.open(e.data.go); } });
  // Someone may have allowed or blocked alerts in the phone's settings and come back.
  let perm = has && Notification.permission; const look = () => { if (has && Notification.permission !== perm) { perm = Notification.permission; refused = false; if (perm === 'granted' && flag()) me.start(); changed(); } };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { look(); me.load(); } }); setInterval(() => document.hidden || me.load(), 60000);
  return me;
}
