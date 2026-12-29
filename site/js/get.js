// "Put the app on this phone": /get-staff and /get-owner. The app that the phone makes from the site shows the icon of the site, and gets a new one when the site has a new one.
// (An installed Android app file keeps its icon until a new file is installed.) The page lies outside /staff and /owner, so that a link to it opens in Chrome and not in the old app.
import { LANGS } from './lang.js';
import { inShell } from './alerts.js';
import { poster, yearAt, heroPlace } from './friend.js';
const app = document.documentElement.dataset.app, boss = app === 'owner', root = document.querySelector('#me'), pic = document.querySelector('link[rel=icon]').href.replace('-192', '-512'), name = boss ? 'Store Owner' : 'Store Staff';
const W = {
  head: ['Get the new icon', 'नया आइकन पाएँ', 'ಹೊಸ ಐಕಾನ್ ಪಡೆಯಿರಿ', 'కొత్త ఐకాన్ పొందండి'],
  lead: ['Chinni and Rocky on your home screen. No file to download.', 'आपकी होम स्क्रीन पर चिन्नी और रॉकी। कोई फ़ाइल डाउनलोड नहीं करनी है।', 'ನಿಮ್ಮ ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿ ಚಿನ್ನಿ ಮತ್ತು ರಾಕಿ. ಯಾವ ಫೈಲ್ ಕೂಡ ಡೌನ್‌ಲೋಡ್ ಬೇಡ.', 'మీ హోమ్ స్క్రీన్‌పై చిన్ని, రాకీ. ఏ ఫైల్ డౌన్‌లోడ్ అవసరం లేదు.'],
  put: ['Put it on my phone', 'मेरे फ़ोन पर लगाएँ', 'ನನ್ನ ಫೋನ್‌ಗೆ ಹಾಕಿ', 'నా ఫోన్‌లో పెట్టండి'],
  inapp: ['You are in the old app now. The new icon comes from Chrome.', 'अभी आप पुराने ऐप में हैं। नया आइकन Chrome से मिलेगा।', 'ನೀವು ಈಗ ಹಳೆಯ ಆ್ಯಪ್‌ನಲ್ಲಿದ್ದೀರಿ. ಹೊಸ ಐಕಾನ್ Chrome ನಿಂದ ಬರುತ್ತದೆ.', 'మీరు ఇప్పుడు పాత యాప్‌లో ఉన్నారు. కొత్త ఐకాన్ Chrome నుండి వస్తుంది.'],
  msg: ['Send me the link', 'मुझे लिंक भेजें', 'ನನಗೆ ಲಿಂಕ್ ಕಳುಹಿಸಿ', 'నాకు లింక్ పంపండి'],
  sent: ['Sent! Pull down from the top of the phone and tap “Get the new icon”.', 'भेज दिया! फ़ोन को ऊपर से नीचे खींचें और “नया आइकन पाएँ” दबाएँ।', 'ಕಳುಹಿಸಲಾಗಿದೆ! ಫೋನ್‌ನ ಮೇಲಿನಿಂದ ಕೆಳಗೆ ಎಳೆದು “ಹೊಸ ಐಕಾನ್ ಪಡೆಯಿರಿ” ಒತ್ತಿ.', 'పంపాము! ఫోన్ పైనుండి కిందికి లాగి “కొత్త ఐకాన్ పొందండి” నొక్కండి.'],
  tapme: ['Tap here. It opens in Chrome.', 'यहाँ दबाएँ। यह Chrome में खुलेगा।', 'ಇಲ್ಲಿ ಒತ್ತಿ. ಇದು Chrome ನಲ್ಲಿ ತೆರೆಯುತ್ತದೆ.', 'ఇక్కడ నొక్కండి. ఇది Chrome లో తెరుచుకుంటుంది.'],
  other: ['Another way', 'दूसरा तरीका', 'ಇನ್ನೊಂದು ವಿಧಾನ', 'ఇంకో మార్గం'],
  copy: ['Copy the link', 'लिंक कॉपी करें', 'ಲಿಂಕ್ ಕಾಪಿ ಮಾಡಿ', 'లింక్ కాపీ చేయండి'],
  copied: ['Copied. Now open Chrome.', 'कॉपी हो गया। अब Chrome खोलें।', 'ಕಾಪಿ ಆಯಿತು. ಈಗ Chrome ತೆರೆಯಿರಿ.', 'కాపీ అయింది. ఇప్పుడు Chrome తెరవండి.'],
  c1: ['Tap Copy the link.', '“लिंक कॉपी करें” दबाएँ।', '“ಲಿಂಕ್ ಕಾಪಿ ಮಾಡಿ” ಒತ್ತಿ.', '“లింక్ కాపీ చేయండి” నొక్కండి.'],
  c2: ['Go to your home screen and open Chrome.', 'होम स्क्रीन पर जाएँ और Chrome खोलें।', 'ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ಗೆ ಹೋಗಿ Chrome ತೆರೆಯಿರಿ.', 'హోమ్ స్క్రీన్‌కు వెళ్లి Chrome తెరవండి.'],
  c3: ['Hold the address box at the top, tap Paste, then Go.', 'ऊपर पते वाले बॉक्स को दबाकर रखें, Paste दबाएँ, फिर Go।', 'ಮೇಲಿನ ವಿಳಾಸದ ಬಾಕ್ಸ್ ಒತ್ತಿ ಹಿಡಿದು, Paste ಒತ್ತಿ, ನಂತರ Go.', 'పైన ఉన్న చిరునామా బాక్స్‌ను నొక్కి పట్టుకుని, Paste నొక్కి, తర్వాత Go నొక్కండి.'],
  back: ['Back to the app', 'ऐप पर वापस जाएँ', 'ಆ್ಯಪ್‌ಗೆ ಹಿಂತಿರುಗಿ', 'యాప్‌కు తిరిగి వెళ్లండి'],
  hand: ['No button? Do it by hand', 'बटन नहीं दिख रहा? ऐसे करें', 'ಬಟನ್ ಕಾಣುತ್ತಿಲ್ಲವೇ? ಹೀಗೆ ಮಾಡಿ', 'బటన్ కనిపించడం లేదా? ఇలా చేయండి'],
  steps: ['How to do it', 'ऐसे करें', 'ಹೀಗೆ ಮಾಡಿ', 'ఇలా చేయండి'],
  a1: ['In Chrome, tap ⋮ at the top right.', 'Chrome में ऊपर दाईं ओर ⋮ दबाएँ।', 'Chrome ನಲ್ಲಿ ಮೇಲೆ ಬಲಗಡೆ ⋮ ಒತ್ತಿ.', 'Chrome లో పైన కుడివైపు ⋮ నొక్కండి.'],
  a2: ['Tap Add to Home screen, then Install.', 'Add to Home screen दबाएँ, फिर Install।', 'Add to Home screen ಒತ್ತಿ, ನಂತರ Install.', 'Add to Home screen నొక్కి, తర్వాత Install నొక్కండి.'],
  i1: ['In Safari, tap the Share button.', 'Safari में Share बटन दबाएँ।', 'Safari ನಲ್ಲಿ Share ಬಟನ್ ಒತ್ತಿ.', 'Safari లో Share బటన్ నొక్కండి.'],
  i2: ['Tap Add to Home Screen, then Add.', 'Add to Home Screen दबाएँ, फिर Add।', 'Add to Home Screen ಒತ್ತಿ, ನಂತರ Add.', 'Add to Home Screen నొక్కి, తర్వాత Add నొక్కండి.'],
  then: ['After that', 'इसके बाद', 'ಅದರ ನಂತರ', 'ఆ తర్వాత'],
  t1: ['Open the app from the new icon. Log in if it asks.', 'नए आइकन से ऐप खोलें। पूछे तो लॉग इन करें।', 'ಹೊಸ ಐಕಾನ್‌ನಿಂದ ಆ್ಯಪ್ ತೆರೆಯಿರಿ. ಕೇಳಿದರೆ ಲಾಗಿನ್ ಮಾಡಿ.', 'కొత్త ఐకాన్ నుండి యాప్ తెరవండి. అడిగితే లాగిన్ అవ్వండి.'],
  t2: ['Turn on alerts in the new app, and send yourself a test alert.', 'नए ऐप में अलर्ट चालू करें और खुद को एक टेस्ट अलर्ट भेजें।', 'ಹೊಸ ಆ್ಯಪ್‌ನಲ್ಲಿ ಅಲರ್ಟ್ ಆನ್ ಮಾಡಿ, ನಿಮಗೇ ಒಂದು ಟೆಸ್ಟ್ ಅಲರ್ಟ್ ಕಳುಹಿಸಿ.', 'కొత్త యాప్‌లో అలర్ట్‌లు ఆన్ చేసి, మీకే ఒక టెస్ట్ అలర్ట్ పంపుకోండి.'],
  t3: ['Then hold the old icon and tap Uninstall. If the phone asks to clear data, choose No.', 'फिर पुराने आइकन को दबाकर रखें और Uninstall दबाएँ। फ़ोन डेटा हटाने को पूछे तो No चुनें।', 'ನಂತರ ಹಳೆಯ ಐಕಾನ್ ಒತ್ತಿ ಹಿಡಿದು Uninstall ಒತ್ತಿ. ಡೇಟಾ ಅಳಿಸಬೇಕೇ ಎಂದು ಫೋನ್ ಕೇಳಿದರೆ No ಆರಿಸಿ.', 'తర్వాత పాత ఐకాన్‌ను నొక్కి పట్టుకుని Uninstall నొక్కండి. డేటా తొలగించాలా అని ఫోన్ అడిగితే No ఎంచుకోండి.'],
  done: ['Done! Look at your home screen.', 'हो गया! अपनी होम स्क्रीन देखें।', 'ಆಯಿತು! ನಿಮ್ಮ ಹೋಮ್ ಸ್ಕ್ರೀನ್ ನೋಡಿ.', 'అయింది! మీ హోమ్ స్క్రీన్ చూడండి.'],
  wait: ['The phone needs up to a minute.', 'फ़ोन को एक मिनट तक लग सकता है।', 'ಫೋನ್‌ಗೆ ಒಂದು ನಿಮಿಷ ಬೇಕಾಗಬಹುದು.', 'ఫోన్‌కు ఒక నిమిషం వరకు పట్టవచ్చు.'],
};
let lang = 0, offer = null, done = false, sent = false, copied = false, reg = null; try { lang = Math.max(0, LANGS.findIndex(l => l[0] === localStorage.getItem('staff-lang'))); } catch {}
const t = k => W[k][lang], ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), droid = /Android/.test(navigator.userAgent), inside = inShell() || (droid && ['standalone', 'fullscreen', 'minimal-ui'].some(m => matchMedia(`(display-mode: ${m})`).matches)), link = location.origin + location.pathname;
// Inside the Android app no link and no button can open Chrome: Chrome keeps a page that leads to Chrome in the same window (ExternalNavigationHandler.isNavigationToSelf). A tap on a message of the app does open it (ServiceTabLauncher), because no app has claimed /get-staff.
const rings = () => !!reg && 'Notification' in window && Notification.permission === 'granted';
const list = (...k) => `<ol class="gsteps">${k.map(x => `<li>${t(x)}</li>`).join('')}</ol>`;
function draw() {
  document.body.classList.add('staff'); root.lang = LANGS[lang][0]; document.title = `${name}: ${t('head')}`;
  const act = inside ? `<p>${t('inapp')}</p>${rings() ? (sent ? `<p class="gdone" role="status">${t('sent')}</p>` : `<button type="button" class="mbtn" data-g="msg">${t('msg')}</button>`) + `<h2>${t('other')}</h2>` : ''}${list('c1', 'c2', 'c3')}<button type="button" class="mbtn${rings() ? ' ghost' : ''}" data-g="copy">${t('copy')}</button><p class="glink"${copied ? '' : ' hidden'} role="status"><b>${t('copied')}</b><span>${link}</span></p>` : done ? `<p class="gdone" role="status">${t('done')}<small>${t('wait')}</small></p>` : offer ? `<button type="button" class="mbtn" data-g="put">${t('put')}</button>` : '';
  root.innerHTML = `<main class="mview gview"><header class="mhero hb door"><h1>${t('head')}</h1>${heroPlace()}</header><section class="msec gsec"><div class="mlangs">${LANGS.map((l, i) => `<button type="button" data-l="${i}" aria-pressed="${i === lang}">${l[1]}</button>`).join('')}</div>`
    + `<div class="gicon"><img src="${pic}" width="104" height="104" alt=""><p><b>${name}</b>${t('lead')}</p></div>${act}${done || inside ? '' : `<h2>${t(offer ? 'hand' : 'steps')}</h2>${ios ? list('i1', 'i2') : list('a1', 'a2')}`}<h2>${t('then')}</h2>${ios ? list('t1', 't2') : list('t1', 't2', 't3')}${inside ? `<a class="mbtn ghost" href="/${app}">${t('back')}</a>` : ''}</section></main>`;
  poster(root.querySelector('[data-hero]'), yearAt(new Date().toLocaleDateString('en-CA')));
}
root.addEventListener('click', async e => {
  const l = e.target.closest('[data-l]'); if (l) { lang = Number(l.dataset.l); try { localStorage.setItem('staff-lang', LANGS[lang][0]); } catch {} return draw(); }
  if (e.target.closest('[data-g=copy]')) { try { await navigator.clipboard.writeText(link); copied = true; } catch { const r = document.createRange(), p = root.querySelector('.glink'); p.hidden = false; p.firstChild.hidden = true; r.selectNodeContents(p.lastChild); getSelection().removeAllRanges(); getSelection().addRange(r); return; } return draw(); }
  if (e.target.closest('[data-g=msg]')) { try { await reg.showNotification(t('head'), { body: t('tapme'), icon: pic, badge: '/badge-96.png', tag: 'get-icon', data: { app, get: location.pathname } }); sent = true; } catch (x) { console.warn(x); reg = null; } return draw(); }
  if (e.target.closest('[data-g=put]') && offer) { const o = offer; offer = null; o.prompt(); const r = await o.userChoice.catch(() => ({})); if (r.outcome === 'accepted') done = true; draw(); }
});
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; draw(); }); addEventListener('appinstalled', () => { offer = null; done = true; draw(); });
draw();
// The helper of the app shows the message. It has to be the newest one, which knows what a tap on it means.
if (inside && navigator.serviceWorker) navigator.serviceWorker.getRegistration(`/${app}`).then(async r => { if (!r || new URL(r.scope).pathname !== `/${app}`) return; await Promise.race([r.update().catch(() => {}), new Promise(f => setTimeout(f, 4000))]); const n = r.installing || r.waiting; if (n) await new Promise(f => { n.addEventListener('statechange', () => n.state === 'activated' && f()); setTimeout(f, 6000); }); if (r.active) { reg = r; draw(); } }).catch(() => {});
