// "Put the app on this phone": /get-staff and /get-owner. The app that the phone makes from the site shows the icon of the site, and gets a new one when the site has a new one.
// (An installed Android app file keeps its icon until a new file is installed.) The page lies outside /staff and /owner, so that a link to it opens in Chrome and not in the old app.
import { LANGS } from './lang.js';
import { poster, yearAt, heroPlace } from './friend.js';
const app = document.documentElement.dataset.app, boss = app === 'owner', root = document.querySelector('#me'), pic = document.querySelector('link[rel=icon]').href.replace('-192', '-512'), name = boss ? 'Store Owner' : 'Store Staff';
const W = {
  head: ['Get the new icon', 'नया आइकन पाएँ', 'ಹೊಸ ಐಕಾನ್ ಪಡೆಯಿರಿ', 'కొత్త ఐకాన్ పొందండి'],
  lead: ['Chinni and Rocky on your home screen. No file to download.', 'आपकी होम स्क्रीन पर चिन्नी और रॉकी। कोई फ़ाइल डाउनलोड नहीं करनी है।', 'ನಿಮ್ಮ ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿ ಚಿನ್ನಿ ಮತ್ತು ರಾಕಿ. ಯಾವ ಫೈಲ್ ಕೂಡ ಡೌನ್‌ಲೋಡ್ ಬೇಡ.', 'మీ హోమ్ స్క్రీన్‌పై చిన్ని, రాకీ. ఏ ఫైల్ డౌన్‌లోడ్ అవసరం లేదు.'],
  put: ['Put it on my phone', 'मेरे फ़ोन पर लगाएँ', 'ನನ್ನ ಫೋನ್‌ಗೆ ಹಾಕಿ', 'నా ఫోన్‌లో పెట్టండి'],
  chrome: ['Open this page in Chrome', 'यह पेज Chrome में खोलें', 'ಈ ಪುಟವನ್ನು Chrome ನಲ್ಲಿ ತೆರೆಯಿರಿ', 'ఈ పేజీని Chrome లో తెరవండి'],
  inapp: ['You are inside the old app now. The new icon can only be added from Chrome.', 'अभी आप पुराने ऐप में हैं। नया आइकन सिर्फ़ Chrome से लगता है।', 'ನೀವು ಈಗ ಹಳೆಯ ಆ್ಯಪ್‌ನಲ್ಲಿದ್ದೀರಿ. ಹೊಸ ಐಕಾನ್ Chrome ನಿಂದ ಮಾತ್ರ ಸೇರಿಸಬಹುದು.', 'మీరు ఇప్పుడు పాత యాప్‌లో ఉన్నారు. కొత్త ఐకాన్ Chrome నుండి మాత్రమే పెట్టగలరు.'],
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
let lang = 0, offer = null, done = false; try { lang = Math.max(0, LANGS.findIndex(l => l[0] === localStorage.getItem('staff-lang'))); } catch {}
const t = k => W[k][lang], ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), droid = /Android/.test(navigator.userAgent), inside = ['standalone', 'fullscreen', 'minimal-ui'].some(m => matchMedia(`(display-mode: ${m})`).matches);
const list = (...k) => `<ol class="gsteps">${k.map(x => `<li>${t(x)}</li>`).join('')}</ol>`;
function draw() {
  document.body.classList.add('staff'); root.lang = LANGS[lang][0]; document.title = `${name}: ${t('head')}`;
  const act = done ? `<p class="gdone" role="status">${t('done')}<small>${t('wait')}</small></p>` : inside && droid ? `<p>${t('inapp')}</p><a class="mbtn" href="intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end">${t('chrome')}</a>` : offer ? `<button type="button" class="mbtn" data-g="put">${t('put')}</button>` : '';
  root.innerHTML = `<main class="mview gview"><header class="mhero hb door"><h1>${t('head')}</h1>${heroPlace()}</header><section class="msec gsec"><div class="mlangs">${LANGS.map((l, i) => `<button type="button" data-l="${i}" aria-pressed="${i === lang}">${l[1]}</button>`).join('')}</div>`
    + `<div class="gicon"><img src="${pic}" width="104" height="104" alt=""><p><b>${name}</b>${t('lead')}</p></div>${act}${done || (inside && droid) ? '' : `<h2>${t(offer ? 'hand' : 'steps')}</h2>${ios ? list('i1', 'i2') : list('a1', 'a2')}`}<h2>${t('then')}</h2>${ios ? list('t1', 't2') : list('t1', 't2', 't3')}</section></main>`;
  poster(root.querySelector('[data-hero]'), yearAt(new Date().toLocaleDateString('en-CA')));
}
root.addEventListener('click', async e => {
  const l = e.target.closest('[data-l]'); if (l) { lang = Number(l.dataset.l); try { localStorage.setItem('staff-lang', LANGS[lang][0]); } catch {} return draw(); }
  if (e.target.closest('[data-g=put]') && offer) { const o = offer; offer = null; o.prompt(); const r = await o.userChoice.catch(() => ({})); if (r.outcome === 'accepted') done = true; draw(); }
});
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; draw(); }); addEventListener('appinstalled', () => { offer = null; done = true; draw(); });
draw();
