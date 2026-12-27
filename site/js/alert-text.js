// The words of every alert: [title, text]. Used by the service, which sends them to phones, and by the list in the Owner app.
// Staff read them in their own language: English, Hindi, Kannada, Telugu. The Owner app is in English.
// Never put a salary, an account number or a PAN here: an alert can be read on a locked phone.
import { toDate, addDays, REQ } from './core.js';
const LOCALE = ['en-IN', 'hi-IN', 'kn-IN', 'te-IN'];   // as in lang.js, which is too big for the service

const day = (l, s, o = { day: 'numeric', month: 'short' }) => (/^\d{4}-\d\d(-\d\d)?$/.test(s || '') ? toDate(s.length === 7 ? s + '-01' : s).toLocaleDateString(LOCALE[l], o) : '');
const week = (l, s) => (s ? `${day(l, s)} – ${day(l, addDays(s, 6))}` : ''), mon = (l, s) => day(l, s, { month: 'long' });
const span = (l, d) => (d.from ? (d.to && d.to !== d.from ? `${day(l, d.from)} – ${day(l, d.to)}` : day(l, d.from)) : '');
const hour = (l, s) => { const [h, m] = String(s || '0:0').split(':').map(Number); return new Date(2026, 0, 1, h, m).toLocaleTimeString(LOCALE[l], { hour: 'numeric', minute: '2-digit' }); };
const dots = (...a) => a.filter(Boolean).join('. ') + (a.filter(Boolean).length ? '.' : ''), n0 = n => Number(n || 0).toLocaleString('en-IN'), many = (n, w) => `${n0(n)} ${w}${Number(n) === 1 ? '' : 's'}`;
/* No salary amount, PAN or account number is ever shown in an alert, also when someone types one into a message.
   Hidden: money (₹500, Rs 500, 500 rupees, 5k), PAN, IFSC, UPI and email addresses, any number of 5 digits or more, and next to words about pay, 4 digits too. Dates and times stay. */
const DOT = '•••', N = '\\p{Nd}', NUM = `${N}(?:[ ,.\\-]?${N})*`, re = (s, f = 'giu') => new RegExp(s, f);
const MONEY = [re(`(?:₹|(?<![\\p{L}\\p{M}])(?:rs|inr|rupees?)\\.?|रु(?:पये|पए|पया)?\\.?|ರೂ(?:ಪಾಯಿ)?\\.?|రూ(?:పాయలు|పాయల)?\\.?)[ :\\-]*${NUM}(?:\\s*(?:k|lakhs?|lacs?|l|crores?|cr|thousand)(?![\\p{L}\\p{M}]))?(?:\\s*\\/-)?`),
  re(`${NUM}\\s*(?:\\/-|₹|(?:rs|inr|rupees?|bucks)(?![\\p{L}\\p{M}])\\.?|रु(?:पये|पए|पया)?|ರೂ(?:ಪಾಯಿ)?|రూ(?:పాయలు|పాయల)?|(?:k|lakhs?|lacs?|crores?|thousand|हज़ार|हजार|लाख|ಸಾವಿರ|ಲಕ್ಷ|వేలు|వేల|లక్షలు|లక్ష)(?![\\p{L}\\p{M}]))`)];
const CODES = [re('(?<![A-Z0-9])[A-Z]{5}[ -]?\\d{4}[ -]?[A-Z](?![A-Z0-9])'), re('(?<![A-Z0-9])[A-Z]{4}0[A-Z0-9]{6}(?![A-Z0-9])'), re('[^\\s@]+@[^\\s@]+')], LONG = re(`${N}(?:[ ,.\\-]?${N}){3,}`);
const PAY = /salar|\bpay|\bpaid|wage|advance|bonus|incentive|\bnet\b|\bamount|deduct|\bcut\b|fine\b|सैलरी|वेतन|पगार|एडवांस|बोनस|कट|ಸಂಬಳ|ಮುಂಗಡ|ಬೋನಸ್|ಕಡಿತ|జీతం|అడ్వాన్స్|బోనస్|కోత/iu;
const isDate = x => /^(?:\d{4}[-.]\d{1,2}[-.]\d{1,2}|\d{1,2}[-. ]\d{1,2}[-. ](?:20)?\d\d)$/.test(x) || /^20[2-4]\d$/.test(x);
const WON = /^You won ₹[\d,]+$/;   // the app's own words for a prize. A prize is not a salary, so it may be read.
export function mask(text) {
  let s = String(text ?? '').normalize('NFC').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, m => (m === '\u200c' || m === '\u200d' ? m : '')); const pay = PAY.test(s);
  for (const r of [...MONEY, ...CODES]) s = s.replace(r, DOT);
  return s.replace(LONG, m => (isDate(m) ? m : [...m].filter(c => /\p{Nd}/u.test(c)).length >= (pay ? 4 : 5) ? DOT : m)).replace(/\s+/g, ' ').trim();
}

// The store report comes once a day for the whole store. Its name in the records is '*'.
const STORE_REP = ['Store report', 'स्टोर रिपोर्ट', 'ಅಂಗಡಿ ವರದಿ', 'స్టోర్ రిపోర్ట్'], repOf = s => (s === '*' ? STORE_REP[0] : `${s} report`);
const shift = s => (/shift$/i.test(s || '') ? s : `${s} shift`), late = n => (n < 0 ? 'has expired' : n === 0 ? 'is due today' : n === 1 ? 'is due tomorrow' : `is due in ${n} days`);

// One text for each language, in the order of LANGS.
const S = {
  letter: [['Your offer letter is ready', 'Open it, read it and accept it.'], ['आपका ऑफर लेटर आ गया है', 'खोलकर पढ़ें और स्वीकार करें।'], ['ನಿಮ್ಮ ಆಫರ್ ಲೆಟರ್ ಬಂದಿದೆ', 'ತೆರೆದು ಓದಿ ಮತ್ತು ಒಪ್ಪಿಕೊಳ್ಳಿ.'], ['మీ ఆఫర్ లెటర్ వచ్చింది', 'తెరిచి చదివి అంగీకరించండి.']],
  rules: [['New store rules', 'Read them and tap Agree.'], ['स्टोर के नए नियम', 'पढ़ें और सहमति दें।'], ['ಸ್ಟೋರ್‌ನ ಹೊಸ ನಿಯಮಗಳು', 'ಓದಿ ಮತ್ತು ಒಪ್ಪಿಗೆ ಕೊಡಿ.'], ['స్టోర్ కొత్త నియమాలు', 'చదివి అంగీకారం తెలపండి.']],
  warn: [['You have a warning', 'Open the app to read it. You can write your side.'], ['आपको एक चेतावनी मिली है', 'ऐप खोलकर पढ़ें। आप अपनी बात भी लिख सकते हैं।'], ['ನಿಮಗೆ ಒಂದು ಎಚ್ಚರಿಕೆ ಬಂದಿದೆ', 'ಆ್ಯಪ್ ತೆರೆದು ಓದಿ. ನಿಮ್ಮ ಮಾತನ್ನೂ ಬರೆಯಬಹುದು.'], ['మీకు ఒక హెచ్చరిక వచ్చింది', 'యాప్ తెరిచి చదవండి. మీ వైపు మాట కూడా రాయవచ్చు.']],
  ids: [['Your PAN or bank details were changed', 'Open the app and check that they are right.'], ['आपका PAN या बैंक विवरण बदला गया है', 'ऐप खोलकर जाँच लें कि सब सही है।'], ['ನಿಮ್ಮ PAN ಅಥವಾ ಬ್ಯಾಂಕ್ ವಿವರ ಬದಲಾಗಿದೆ', 'ಆ್ಯಪ್ ತೆರೆದು ಸರಿಯಾಗಿದೆಯೇ ನೋಡಿ.'], ['మీ PAN లేదా బ్యాంక్ వివరాలు మార్చబడ్డాయి', 'యాప్ తెరిచి సరిగ్గా ఉన్నాయో చూడండి.']],
  prize: [['Your prize has been paid', 'Well done. Open the app to see it.'], ['आपका इनाम दे दिया गया है', 'शाबाश। ऐप खोलकर देखें।'], ['ನಿಮ್ಮ ಬಹುಮಾನ ಪಾವತಿಯಾಗಿದೆ', 'ಅಭಿನಂದನೆ. ಆ್ಯಪ್ ತೆರೆದು ನೋಡಿ.'], ['మీ బహుమతి చెల్లించబడింది', 'అభినందనలు. యాప్ తెరిచి చూడండి.']],
  test: [['Alerts are working', 'You will get alerts like this one on this phone.'], ['सूचनाएँ काम कर रही हैं', 'इस फोन पर ऐसी ही सूचनाएँ आएँगी।'], ['ಸೂಚನೆಗಳು ಕೆಲಸ ಮಾಡುತ್ತಿವೆ', 'ಈ ಫೋನ್‌ಗೆ ಇಂತಹ ಸೂಚನೆಗಳು ಬರುತ್ತವೆ.'], ['నోటిఫికేషన్లు పనిచేస్తున్నాయి', 'ఈ ఫోన్‌కు ఇలాంటి నోటిఫికేషన్లు వస్తాయి.']],
  paid: [['Your salary has been paid', '{m}. Open the app to see it.'], ['आपका वेतन दे दिया गया है', '{m}। ऐप खोलकर देखें।'], ['ನಿಮ್ಮ ಸಂಬಳ ಪಾವತಿಯಾಗಿದೆ', '{m}. ಆ್ಯಪ್ ತೆರೆದು ನೋಡಿ.'], ['మీ జీతం చెల్లించబడింది', '{m}. యాప్ తెరిచి చూడండి.']],
  slip: [['Your {m} salary is ready', 'Open the app to see your payslip.'], ['{m} का आपका वेतन तैयार है', 'ऐप खोलकर अपनी पे-स्लिप देखें।'], ['ನಿಮ್ಮ {m} ಸಂಬಳ ಸಿದ್ಧವಾಗಿದೆ', 'ಆ್ಯಪ್ ತೆರೆದು ಪೇಸ್ಲಿಪ್ ನೋಡಿ.'], ['మీ {m} జీతం సిద్ధంగా ఉంది', 'యాప్ తెరిచి మీ పేస్లిప్ చూడండి.']],
  ros: [['Your shifts are ready', '{w}. Open the app to see your days.'], ['आपकी शिफ्ट तय हो गई है', '{w}। ऐप खोलकर अपने दिन देखें।'], ['ನಿಮ್ಮ ಶಿಫ್ಟ್‌ಗಳು ಸಿದ್ಧವಾಗಿವೆ', '{w}. ಆ್ಯಪ್ ತೆರೆದು ನಿಮ್ಮ ದಿನಗಳನ್ನು ನೋಡಿ.'], ['మీ షిఫ్ట్‌లు సిద్ధంగా ఉన్నాయి', '{w}. యాప్ తెరిచి మీ రోజులు చూడండి.']],
  shift: [['Your shift has changed', 'Your usual shift is now {s}.'], ['आपकी शिफ्ट बदल गई है', 'अब आपकी शिफ्ट {s} है।'], ['ನಿಮ್ಮ ಶಿಫ್ಟ್ ಬದಲಾಗಿದೆ', 'ಈಗ ನಿಮ್ಮ ಶಿಫ್ಟ್ {s}.'], ['మీ షిఫ్ట్ మారింది', 'ఇప్పుడు మీ షిఫ్ట్ {s}.']],
  start: [['Your shift starts at {at}', '{s}. Please come on time.'], ['आपकी शिफ्ट शुरू: {at}', '{s}। कृपया समय पर आएँ।'], ['ನಿಮ್ಮ ಶಿಫ್ಟ್ ಶುರು: {at}', '{s}. ದಯವಿಟ್ಟು ಸಮಯಕ್ಕೆ ಬನ್ನಿ.'], ['మీ షిఫ్ట్ మొదలు: {at}', '{s}. దయచేసి సమయానికి రండి.']],
  repdue: [['Send the {s} report', '{date}. It has not come yet.'], ['{s} की रिपोर्ट भेजें', '{date}। अभी तक नहीं आई है।'], ['{s} ವರದಿ ಕಳುಹಿಸಿ', '{date}. ಇನ್ನೂ ಬಂದಿಲ್ಲ.'], ['{s} రిపోర్ట్ పంపండి', '{date}. ఇంకా రాలేదు.']],
  repday: [['Send the store report', '{date}. It has not come yet.'], ['स्टोर रिपोर्ट भेजें', '{date}। अभी तक नहीं आई है।'], ['ಅಂಗಡಿ ವರದಿ ಕಳುಹಿಸಿ', '{date}. ಇನ್ನೂ ಬಂದಿಲ್ಲ.'], ['స్టోర్ రిపోర్ట్ పంపండి', '{date}. ఇంకా రాలేదు.']],
  repok: [['Your report was checked', '{s}, {date}.'], ['आपकी रिपोर्ट जाँच ली गई है', '{s}, {date}।'], ['ನಿಮ್ಮ ವರದಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ', '{s}, {date}.'], ['మీ రిపోర్ట్ పరిశీలించబడింది', '{s}, {date}.']],
  rosdue: [['Upload next week’s roster', '{w}. It is not there yet.'], ['अगले हफ्ते का रोस्टर अपलोड करें', '{w}। अभी तक नहीं डाला गया है।'], ['ಮುಂದಿನ ವಾರದ ರೋಸ್ಟರ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ', '{w}. ಇನ್ನೂ ಹಾಕಿಲ್ಲ.'], ['వచ్చే వారం రోస్టర్ అప్‌లోడ్ చేయండి', '{w}. ఇంకా పెట్టలేదు.']],
  hans: [['{n} answered you', '{x}'], ['{n} ने आपको जवाब दिया', '{x}'], ['{n} ನಿಮಗೆ ಉತ್ತರಿಸಿದ್ದಾರೆ', '{x}'], ['{n} మీకు జవాబిచ్చారు', '{x}']],
  hdone: [['Your question is solved', 'If it is not, write again in the help desk.'], ['आपका सवाल हल हो गया है', 'अगर नहीं हुआ, तो हेल्प डेस्क में फिर लिखें।'], ['ನಿಮ್ಮ ಪ್ರಶ್ನೆ ಪರಿಹಾರವಾಗಿದೆ', 'ಆಗಿಲ್ಲದಿದ್ದರೆ ಸಹಾಯ ಕೇಂದ್ರದಲ್ಲಿ ಮತ್ತೆ ಬರೆಯಿರಿ.'], ['మీ ప్రశ్న పరిష్కరించబడింది', 'కాకపోతే హెల్ప్ డెస్క్‌లో మళ్లీ రాయండి.']],
  reqyes: [['Your request was approved', '{r}'], ['आपका अनुरोध मंज़ूर हो गया', '{r}'], ['ನಿಮ್ಮ ವಿನಂತಿ ಒಪ್ಪಿಗೆಯಾಗಿದೆ', '{r}'], ['మీ అభ్యర్థన ఆమోదించబడింది', '{r}']],
  reqno: [['Your request was not approved', '{r}'], ['आपका अनुरोध मंज़ूर नहीं हुआ', '{r}'], ['ನಿಮ್ಮ ವಿನಂತಿ ಒಪ್ಪಿಗೆಯಾಗಿಲ್ಲ', '{r}'], ['మీ అభ్యర్థన ఆమోదించబడలేదు', '{r}']],
};
const OWNER = ['The owner', 'मालिक', 'ಮಾಲೀಕರು', 'యజమాని'], SEE = ['Open the app to read it.', 'ऐप खोलकर पढ़ें।', 'ಆ್ಯಪ್ ತೆರೆದು ಓದಿ.', 'యాప్ తెరిచి చదవండి.'], ANSWER = ['Open the app to see the answer.', 'जवाब देखने के लिए ऐप खोलें।', 'ಉತ್ತರ ನೋಡಲು ಆ್ಯಪ್ ತೆರೆಯಿರಿ.', 'జవాబు చూడటానికి యాప్ తెరవండి.'];
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '').replace(/^[.,।\s]+/, '').trim();

const O = {
  req: d => [`${d.n} asks for ${REQ[d.t] || 'help'}`, dots(span(0, d), d.st, 'Tap to answer')],
  rep: d => [`${repOf(d.s)} has come`, dots(day(0, d.date), d.o ? `${n0(d.o)} orders` : '', `From ${d.n}`, d.st)], repchg: d => [`${repOf(d.s)} was changed`, dots(day(0, d.date), d.o ? `${n0(d.o)} orders` : '', `By ${d.n}`, d.st)],
  replate: d => [`${repOf(d.s)} is missing`, dots(day(0, d.date), d.st, 'Nobody has sent it yet')], letok: d => [`${d.n} accepted the offer letter`, dots(d.st)],
  bank: d => [`Check ${d.n}’s bank details`, dots(d.by && d.by === d.n ? 'They added them in the staff app' : `${d.by || 'The manager'} changed them`, 'Confirm with the person before you pay')], stadded: d => ['New staff added', dots(`${d.by} added ${d.n}`, d.st)], stleft: d => [`${d.n} has left`, dots(`Marked by ${d.by}`, d.st)], stnotice: d => [`${d.n} is leaving`, dots(`Noted by ${d.by}`, d.st)],
  rosin: d => ['Roster uploaded', dots(week(0, d.w), `By ${d.n || 'the store'}`, d.st)], attin: d => ['Attendance uploaded', dots(`By ${d.n || 'the store'}`, d.st)], rosmiss: d => ['Next week has no roster yet', dots(week(0, d.w), d.st)],
  lic: d => [`${d.t} ${late(d.days)}`, dots(d.st)], task: d => ['Task due today', dots(mask(d.t), d.st)], salday: d => [`Salary day is ${d.days ? 'tomorrow' : 'today'}`, dots(`${mon(0, d.m)} salary`, 'Check that everyone is paid')],
  morning: d => ['Waiting for you', dots([d.r && many(d.r, 'request'), d.p && many(d.p, 'report') + ' to check', d.h && many(d.h, 'question')].filter(Boolean).join(', '))],
  hask: d => [`${d.n} asks`, d.x || 'A private message. Open the app to read it.'], hmsg: d => [`${d.n} wrote`, d.x || (d.pic ? 'Sent a photo.' : 'A private message. Open the app to read it.')], hissue: d => [`${d.side === 'o' ? 'The owner' : d.n} noted an issue`, d.x || 'Open the app to read it.'],
};
export function say(lang, kind, d = {}) {
  const l = S.letter[lang] ? lang : 0; if (kind === 'note') return [WON.test(d.t) ? d.t : mask(d.t), mask(d.b)]; if (d.x) d = { ...d, x: mask(d.x) };
  if (O[kind]) return O[kind](d); const w = S[kind === 'repdue' && d.s === '*' ? 'repday' : kind]; if (!w) return ['Store', SEE[l]];
  const v = { m: mon(l, d.m), w: week(l, d.w), s: d.s === '*' ? STORE_REP[l] : l ? d.s : kind === 'start' ? shift(d.s) : d.s, at: hour(l, d.at), date: day(l, d.date), n: d.side === 'o' ? OWNER[l] : d.n, x: d.x || SEE[l], r: span(l, d) || ANSWER[l] };
  return w[l].map(x => fill(x, v));
}
// Alerts of the same thing replace each other on the phone, so a chat does not fill the screen.
export const tagOf = (kind, g = {}) => (/^h/.test(kind) && g.id ? `help-${g.id}` : kind === 'note' ? `note-${g.id}` : ['ros', 'shift', 'morning', 'test'].includes(kind) ? kind : '');
