// Is the Android app on this phone older than the one on the site? Then the person is told when the app opens, once a day, and a card stays on
// the first screen until the new one is installed. An iPhone, a computer and a phone without the app are never asked.
// Chrome says which version is installed, because the app and the site name each other (assetlinks.json here, asset_statements in the app, related_applications
// in the web manifest). online/web/tell.txt switches the message on (1) or off (0) for everyone. Where Chrome does not say, the first app is known by how it opens the page: it comes from Android, without ?v=.
import { tr, LANGS } from './lang.js';
import { firstShell, webApk } from './alerts.js';
// 3.1 and on is a new app beside the old 3.0 one (its key is gone), so both packages are looked at and the newest one that is installed counts.
const PKG = { staff: ['com.pshrinnovex.franchisestaff2', 'com.pshrinnovex.franchisestaff'], owner: ['com.pshrinnovex.franchisemanager2', 'com.pshrinnovex.franchisemanager'] };
const nums = v => String(v || '').split('.').map(x => parseInt(x, 10) || 0);
export const older = (a, b) => { const x = nums(a), y = nums(b); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); return false; };

export function appUpdate({ app, lang, changed }) {
  const F = window.FM || {}, [kind, offer] = app === 'staff' ? [F.apk, F.apkv] : [F.ownerapk, F.ownerapkv], file = `/store-${app}.apk`, KEY = `fm-upd-${app}`, u = { need: false, have: '', offer: offer || '' };
  const mark = () => `${u.offer}|${new Date().toDateString()}`, asked = () => { try { return localStorage.getItem(KEY) === mark(); } catch { return false; } }, note = () => { try { localStorage.setItem(KEY, mark()); } catch {} };
  const look = async () => {
    let have = '';
    try { if (navigator.getInstalledRelatedApps) { const all = await Promise.race([navigator.getInstalledRelatedApps(), new Promise(r => setTimeout(() => r([]), 5000))]), got = (all || []).filter(x => PKG[app].includes(x.id)).map(x => String(x.version || '')).filter(Boolean).sort((a, b) => (older(a, b) ? 1 : -1)); have = got[0] || ''; } } catch (e) { console.warn(e); }
    u.have = have; if (!F.tell || !(kind >= 2)) return false; return have && offer ? older(have, offer) : firstShell(app) || webApk(app);
  };
  const box = () => document.getElementById('upd'), shut = () => { const d = box(); if (d) { d.close(); d.remove(); } };
  // The message, with the steps. After the tap it says where the file is, because that is where people stop.
  u.ask = () => {
    shut(); const l = lang(), t = k => tr(l, k), own = app === 'owner', d = document.createElement('dialog'); d.id = 'upd'; d.lang = LANGS[l][0]; d.setAttribute('aria-labelledby', 'updh');
    d.innerHTML = `<div class="in2"><img src="/art/bell.webp" alt=""><h2 id="updh" tabindex="-1">${t('updh')}</h2><p>${t(own ? 'updo' : 'updx')}</p><ol><li>${t('upd1')}</li><li>${t('upd2')}</li><li>${t('upd3')}</li><li>${t('upd4')}</li></ol><p class="updn" role="status" hidden>${t('updd')}</p><div><a class="mbtn" href="${file}" download>${t('updb')}</a><button type="button" class="mbtn ghost">${t('updl')}</button></div></div>`;
    d.querySelector('a').onclick = () => { note(); setTimeout(() => { d.querySelector('ol').hidden = true; d.querySelector('.updn').hidden = false; d.querySelector('a').textContent = t('upda'); d.querySelector('button').textContent = t('updc'); }, 300); };
    d.querySelector('button').onclick = () => d.close(); d.onclose = () => { note(); d.remove(); }; document.body.append(d); d.showModal(); d.querySelector('h2').focus();
  };
  // `quiet`: the app was opened by a tap on an alert, so that comes first. The card is there all the same.
  u.start = async quiet => { u.need = await look(); if (u.need || u.have) changed(); if (!u.need) return; if (!quiet && !asked()) setTimeout(() => { if (u.need && !document.querySelector('dialog[open]')) u.ask(); }, 700); };
  // Someone installed the new app and came back to this page.
  document.addEventListener('visibilitychange', async () => { if (document.hidden) return; const was = u.need; u.need = await look(); if (was !== u.need) { if (!u.need) shut(); changed(); } });
  return u;
}
