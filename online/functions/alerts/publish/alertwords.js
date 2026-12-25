// The words of every alert, in one place. The service that sends alerts and both apps use this same file,
// so the list in the app always says what the phone said. Staff: English, Hindi, Kannada, Telugu. The owner app: English.
const LANG = ['en', 'hi', 'kn', 'te'], LOC = ['en-IN', 'hi-IN', 'kn-IN', 'te-IN'];

/* No salary amount, PAN or account number is ever shown in an alert, also when someone types one into a message.
   Hidden: money (₹500, Rs 500, 500 rupees, 5k), PAN, IFSC, UPI and email addresses, any number of 5 digits or more, and next to words about pay, 4 digits too. Dates and times stay. */
const DOT = '•••', N = '\\p{Nd}', NUM = `${N}(?:[ ,.\\-]?${N})*`, re = (s, f = 'giu') => new RegExp(s, f);
const MONEY = [re(`(?:₹|(?<![\\p{L}\\p{M}])(?:rs|inr|rupees?)\\.?|रु(?:पये|पए|पया)?\\.?|ರೂ(?:ಪಾಯಿ)?\\.?|రూ(?:పాయలు|పాయల)?\\.?)[ :\\-]*${NUM}(?:\\s*(?:k|lakhs?|lacs?|l|crores?|cr|thousand)(?![\\p{L}\\p{M}]))?(?:\\s*\\/-)?`),
  re(`${NUM}\\s*(?:\\/-|₹|(?:rs|inr|rupees?|bucks)(?![\\p{L}\\p{M}])\\.?|रु(?:पये|पए|पया)?|ರೂ(?:ಪಾಯಿ)?|రూ(?:పాయలు|పాయల)?|(?:k|lakhs?|lacs?|crores?|thousand|हज़ार|हजार|लाख|ಸಾವಿರ|ಲಕ್ಷ|వేలు|వేల|లక్షలు|లక్ష)(?![\\p{L}\\p{M}]))`)];
const CODES = [re('(?<![A-Z0-9])[A-Z]{5}[ -]?\\d{4}[ -]?[A-Z](?![A-Z0-9])'), re('(?<![A-Z0-9])[A-Z]{4}0[A-Z0-9]{6}(?![A-Z0-9])'), re('[^\\s@]+@[^\\s@]+')], LONG = re(`${N}(?:[ ,.\\-]?${N}){3,}`);
const PAY = /salar|\bpay|\bpaid|wage|advance|bonus|incentive|\bnet\b|\bamount|deduct|\bcut\b|fine\b|सैलरी|वेतन|पगार|एडवांस|बोनस|कट|ಸಂಬಳ|ಮುಂಗಡ|ಬೋನಸ್|ಕಡಿತ|జీతం|అడ్వాన్స్|బోనస్|కోత/iu;
const isDate = x => /^(?:\d{4}[-.]\d{1,2}[-.]\d{1,2}|\d{1,2}[-. ]\d{1,2}[-. ](?:20)?\d\d)$/.test(x) || /^20[2-4]\d$/.test(x);
export function mask(text) {
  let s = String(text ?? '').normalize('NFC').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, m => (m === '\u200c' || m === '\u200d' ? m : '')); const pay = PAY.test(s);
  for (const r of [...MONEY, ...CODES]) s = s.replace(r, DOT);
  return s.replace(LONG, m => (isDate(m) ? m : [...m].filter(c => /\p{Nd}/u.test(c)).length >= (pay ? 4 : 5) ? DOT : m)).replace(/\s+/g, ' ').trim();
}
const cut = (s, n) => { const a = [...s]; return a.length > n ? a.slice(0, n - 1).join('').trimEnd() + '…' : s; };

const W = {
  test: [['Alerts are on', 'You will get alerts on this phone, also when the app is closed.'], ['सूचना चालू है', 'ऐप बंद होने पर भी इस फोन पर सूचना आएगी।'], ['ಸೂಚನೆ ಆನ್ ಆಗಿದೆ', 'ಆ್ಯಪ್ ಮುಚ್ಚಿದ್ದರೂ ಈ ಫೋನ್‌ಗೆ ಸೂಚನೆ ಬರುತ್ತದೆ.'], ['నోటిఫికేషన్లు ఆన్ అయ్యాయి', 'యాప్ మూసి ఉన్నా ఈ ఫోన్‌కు నోటిఫికేషన్ వస్తుంది.']],
  msg: [['New message from the store', 'Tap to read it.'], ['स्टोर से नया संदेश', 'पढ़ने के लिए टैप करें।'], ['ಅಂಗಡಿಯಿಂದ ಹೊಸ ಸಂದೇಶ', 'ಓದಲು ಟ್ಯಾಪ್ ಮಾಡಿ.'], ['స్టోర్ నుండి కొత్త సందేశం', 'చదవడానికి ట్యాప్ చేయండి.']],
  prize: [['You won a prize', 'Well done! Tap to see it.'], ['आपने इनाम जीता', 'शाबाश! देखने के लिए टैप करें।'], ['ನೀವು ಬಹುಮಾನ ಗೆದ್ದಿದ್ದೀರಿ', 'ಚೆನ್ನಾಗಿದೆ! ನೋಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ.'], ['మీరు బహుమతి గెలిచారు', 'బాగా చేశారు! చూడటానికి ట్యాప్ చేయండి.']],
  shift: [['Your {s} shift starts at {h}', 'Be there on time. Tap to see your roster.'], ['आपकी {s} शिफ्ट {h} से है', 'समय पर पहुंचें। रोस्टर देखने के लिए टैप करें।'], ['ನಿಮ್ಮ {s} ಶಿಫ್ಟ್ {h} ಕ್ಕೆ ಶುರುವಾಗುತ್ತದೆ', 'ಸಮಯಕ್ಕೆ ಸರಿಯಾಗಿ ಬನ್ನಿ. ರೋಸ್ಟರ್ ನೋಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ.'], ['మీ {s} షిఫ్ట్ {h} కి మొదలవుతుంది', 'సమయానికి రండి. రోస్టర్ చూడటానికి ట్యాప్ చేయండి.']],
  roster: [['Your new shifts are ready', '{w} – {e}. Tap to see your days.'], ['आपकी नई शिफ्ट आ गई हैं', '{w} – {e}। अपने दिन देखने के लिए टैप करें।'], ['ನಿಮ್ಮ ಹೊಸ ಶಿಫ್ಟ್‌ಗಳು ಸಿದ್ಧವಾಗಿವೆ', '{w} – {e}. ನಿಮ್ಮ ದಿನಗಳನ್ನು ನೋಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ.'], ['మీ కొత్త షిఫ్ట్‌లు సిద్ధంగా ఉన్నాయి', '{w} – {e}. మీ రోజులు చూడటానికి ట్యాప్ చేయండి.']],
  rosteragain: [['Your shifts have changed', '{w} – {e}. Tap to see your days.'], ['आपकी शिफ्ट बदल गई हैं', '{w} – {e}। अपने दिन देखने के लिए टैप करें।'], ['ನಿಮ್ಮ ಶಿಫ್ಟ್‌ಗಳು ಬದಲಾಗಿವೆ', '{w} – {e}. ನಿಮ್ಮ ದಿನಗಳನ್ನು ನೋಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ.'], ['మీ షిఫ్ట్‌లు మారాయి', '{w} – {e}. మీ రోజులు చూడటానికి ట్యాప్ చేయండి.']],
  paid: [['Your salary for {m} is paid', 'Tap to see the details.'], ['{m} का वेतन दे दिया गया है', 'पूरी जानकारी के लिए टैप करें।'], ['{m} ಸಂಬಳ ಪಾವತಿಸಲಾಗಿದೆ', 'ವಿವರ ನೋಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ.'], ['{m} జీతం చెల్లించారు', 'వివరాలు చూడటానికి ట్యాప్ చేయండి.']],
  paidpart: [['A part of your {m} salary is paid', 'Tap to see the details.'], ['{m} के वेतन का एक हिस्सा दे दिया गया है', 'पूरी जानकारी के लिए टैप करें।'], ['{m} ಸಂಬಳದ ಒಂದು ಭಾಗ ಪಾವತಿಸಲಾಗಿದೆ', 'ವಿವರ ನೋಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ.'], ['{m} జీతంలో కొంత భాగం చెల్లించారు', 'వివరాలు చూడటానికి ట్యాప్ చేయండి.']],
  warn: [['You have a new warning', 'Tap to read it. You can answer in the app.'], ['आपको नई चेतावनी मिली है', 'पढ़ने के लिए टैप करें। ऐप में जवाब दे सकते हैं।'], ['ನಿಮಗೆ ಹೊಸ ಎಚ್ಚರಿಕೆ ಇದೆ', 'ಓದಲು ಟ್ಯಾಪ್ ಮಾಡಿ. ಆ್ಯಪ್‌ನಲ್ಲಿ ಉತ್ತರಿಸಬಹುದು.'], ['మీకు కొత్త హెచ్చరిక ఉంది', 'చదవడానికి ట్యాప్ చేయండి. యాప్‌లో జవాబు ఇవ్వవచ్చు.']],
  letter: [['Your offer letter is ready', 'Read it and accept it in the app.'], ['आपका ऑफर लेटर तैयार है', 'ऐप में पढ़ें और स्वीकार करें।'], ['ನಿಮ್ಮ ಆಫರ್ ಲೆಟರ್ ಸಿದ್ಧವಾಗಿದೆ', 'ಆ್ಯಪ್‌ನಲ್ಲಿ ಓದಿ ಒಪ್ಪಿಕೊಳ್ಳಿ.'], ['మీ ఆఫర్ లెటర్ సిద్ధంగా ఉంది', 'యాప్‌లో చదివి అంగీకరించండి.']],
  rules: [['New store rules', 'Read them and agree in the app.'], ['स्टोर के नए नियम आए हैं', 'ऐप में पढ़ें और सहमति दें।'], ['ಅಂಗಡಿಯ ಹೊಸ ನಿಯಮಗಳು ಬಂದಿವೆ', 'ಆ್ಯಪ್‌ನಲ್ಲಿ ಓದಿ ಒಪ್ಪಿಗೆ ನೀಡಿ.'], ['స్టోర్ కొత్త నియమాలు వచ్చాయి', 'యాప్‌లో చదివి అంగీకరించండి.']],
  ids: [['Your bank details were changed', 'Check that they are right. If you did not ask for this, tell the store.'], ['आपकी बैंक जानकारी बदली गई है', 'जांच लें कि सही है। आपने नहीं कहा था तो स्टोर को बताएं।'], ['ನಿಮ್ಮ ಬ್ಯಾಂಕ್ ವಿವರ ಬದಲಾಗಿದೆ', 'ಸರಿಯಿದೆಯೇ ನೋಡಿ. ನೀವು ಕೇಳಿಲ್ಲದಿದ್ದರೆ ಅಂಗಡಿಗೆ ತಿಳಿಸಿ.'], ['మీ బ్యాంక్ వివరాలు మార్చారు', 'సరిగ్గా ఉన్నాయో చూడండి. మీరు అడగకపోతే స్టోర్‌కు చెప్పండి.']],
  yes: [['Approved: {q}', 'Tap to see the answer.'], ['मंजूर: {q}', 'जवाब देखने के लिए टैप करें।'], ['ಒಪ್ಪಿಗೆ: {q}', 'ಉತ್ತರ ನೋಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ.'], ['ఆమోదించారు: {q}', 'సమాధానం చూడటానికి ట్యాప్ చేయండి.']],
  no: [['Not approved: {q}', 'Tap to see the answer.'], ['नामंजूर: {q}', 'जवाब देखने के लिए टैप करें।'], ['ಒಪ್ಪಿಗೆ ಇಲ್ಲ: {q}', 'ಉತ್ತರ ನೋಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ.'], ['ఆమోదించలేదు: {q}', 'సమాధానం చూడటానికి ట్యాప్ చేయండి.']],
  late: [['Send the {s} report', 'The shift on {d} is over and its report has not come yet.'], ['{s} की रिपोर्ट भेजें', '{d} की शिफ्ट खत्म हो गई है और रिपोर्ट अभी नहीं आई है।'], ['{s} ವರದಿ ಕಳುಹಿಸಿ', '{d}: ಶಿಫ್ಟ್ ಮುಗಿದಿದೆ, ವರದಿ ಇನ್ನೂ ಬಂದಿಲ್ಲ.'], ['{s} రిపోర్ట్ పంపండి', '{d} షిఫ్ట్ ముగిసింది, రిపోర్ట్ ఇంకా రాలేదు.']],
  rosterlate: [['The roster is missing', 'Add the shifts for {w} – {e} today.'], ['रोस्टर नहीं आया है', '{w} – {e} की शिफ्ट आज जोड़ें।'], ['ರೋಸ್ಟರ್ ಇನ್ನೂ ಬಂದಿಲ್ಲ', '{w} – {e} ಶಿಫ್ಟ್‌ಗಳನ್ನು ಇಂದು ಸೇರಿಸಿ.'], ['రోస్టర్ ఇంకా రాలేదు', '{w} – {e} షిఫ్ట్‌లను ఈ రోజు జోడించండి.']],
  helpans: [['The store answered your question', 'Tap to read the answer.'], ['स्टोर ने आपके सवाल का जवाब दिया है', 'जवाब पढ़ने के लिए टैप करें।'], ['ಅಂಗಡಿ ನಿಮ್ಮ ಪ್ರಶ್ನೆಗೆ ಉತ್ತರಿಸಿದೆ', 'ಉತ್ತರ ಓದಲು ಟ್ಯಾಪ್ ಮಾಡಿ.'], ['స్టోర్ మీ ప్రశ్నకు జవాబు ఇచ్చింది', 'జవాబు చదవడానికి ట్యాప్ చేయండి.']],
  helpdone: [['Your question is solved', 'Not solved? Tap and write again.'], ['आपके सवाल का हल हो गया है', 'हल नहीं हुआ? टैप करके फिर लिखें।'], ['ನಿಮ್ಮ ಪ್ರಶ್ನೆ ಬಗೆಹರಿದಿದೆ', 'ಬಗೆಹರಿದಿಲ್ಲವೇ? ಟ್ಯಾಪ್ ಮಾಡಿ ಮತ್ತೆ ಬರೆಯಿರಿ.'], ['మీ ప్రశ్న పరిష్కారమైంది', 'పరిష్కారం కాలేదా? ట్యాప్ చేసి మళ్లీ రాయండి.']],
  any: [['You have a new alert', 'Tap to open the app.'], ['आपके लिए नई सूचना है', 'ऐप खोलने के लिए टैप करें।'], ['ನಿಮಗೆ ಹೊಸ ಸೂಚನೆ ಇದೆ', 'ಆ್ಯಪ್ ತೆರೆಯಲು ಟ್ಯಾಪ್ ಮಾಡಿ.'], ['మీకు కొత్త నోటిఫికేషన్ ఉంది', 'యాప్ తెరవడానికి ట్యాప్ చేయండి.']],
};
const ASK = { leave: ['Leave', 'छुट्टी', 'ರಜೆ', 'సెలవు'], advance: ['Advance', 'एडवांस', 'ಮುಂಗಡ', 'అడ్వాన్స్'], correction: ['Correction', 'सुधार', 'ತಿದ್ದುಪಡಿ', 'సవరణ'], resign: ['Leaving the job', 'नौकरी छोड़ना', 'ಕೆಲಸ ಬಿಡುವುದು', 'ఉద్యోగం మానేయడం'], other: ['Request', 'अनुरोध', 'ವಿನಂತಿ', 'అభ్యర్థన'] };
const ASKED = { leave: 'asked for leave', advance: 'asked for an advance', correction: 'asked for a correction', resign: 'wants to leave the job', other: 'sent a request' };

const utc = s => { const m = /^(\d{4})-(\d\d)(?:-(\d\d))?/.exec(String(s || '')); return m ? new Date(Date.UTC(m[1], m[2] - 1, m[3] || 1)) : null; };
const say = (s, i, o) => { const d = utc(s); if (!d) return ''; try { return d.toLocaleDateString(LOC[i], { ...o, timeZone: 'UTC' }); } catch { return String(s); } };
const dt = (s, i = 0) => say(s, i, { day: 'numeric', month: 'short' }), full = (s, i = 0) => say(s, i, { day: 'numeric', month: 'short', year: 'numeric' }), mon = (s, i = 0) => say(s, i, { month: 'long' });
const hour = h => { const m = /^(\d{1,2}):(\d\d)$/.exec(h || ''); return m ? `${m[1] % 12 || 12}:${m[2]} ${m[1] < 12 ? 'AM' : 'PM'}` : ''; };
const clean = v => cut(mask(v), 60), at = st => (st ? `, ${clean(st)}` : '');

const OWNER = {
  test: () => ['Alerts are on', 'You will get alerts on this phone, also when the app is closed.'],
  report: p => [`${clean(p.s)} report ${p.again ? 'changed' : 'is here'}${at(p.st)}`, `${dt(p.d)}. ${p.n ? `Sent by ${clean(p.n)}. ` : ''}Tap to see it.`],
  late: p => [`${clean(p.s)} report is missing${at(p.st)}`, `The shift on ${dt(p.d)} is over and its report has not come yet.`],
  rosterin: p => [`Roster saved${at(p.st)}`, `${dt(p.w)} to ${dt(p.e)}${p.n ? `, by ${clean(p.n)}` : ''}. Tap to see it.`],
  rosterlate: p => [`The roster is missing${at(p.st)}`, `Add the shifts for ${dt(p.w)} to ${dt(p.e)} today.`],
  help: p => [`${clean(p.n) || 'Someone'} ${p.new ? 'asked the help desk' : 'wrote to the help desk'}`, `${p.st ? `${clean(p.st)}. ` : ''}Tap to read and answer.`],
  issue: p => [p.new ? `New issue noted${at(p.st)}` : `New message about an issue${at(p.st)}`, `${p.n ? `From ${clean(p.n)}. ` : ''}Tap to read it.`],
  request: p => [`${clean(p.n) || 'Someone'} ${ASKED[p.ty] || ASKED.other}`, `${[p.st && clean(p.st), p.ty === 'leave' && p.f && `${dt(p.f)}${p.e && p.e !== p.f ? ` to ${dt(p.e)}` : ''}`, p.ty === 'resign' && p.f && `Last day: ${dt(p.f)}`].filter(Boolean).join('. ')}${p.st || p.f ? '. ' : ''}Tap to answer.`],
  bank: p => [`Bank or PAN details changed: ${clean(p.n) || 'one person'}`, `${p.st ? `${clean(p.st)}. ` : ''}${p.by ? `Changed by ${clean(p.by)}. ` : ''}Check them with the person before you pay.`],
  licence: p => [`${clean(p.t)} ${p.over ? 'has expired' : 'is due soon'}`, `${p.st ? `${clean(p.st)}. ` : ''}${p.over ? 'It ended on' : 'It ends on'} ${full(p.d)}.`],
  task: p => [`${p.over ? 'Task is late' : 'Task for today'}: ${cut(mask(p.t), 80)}`, `${p.st ? `${clean(p.st)}. ` : ''}${p.over ? `It was due on ${dt(p.d)}.` : 'Tap to see your tasks.'}`],
  payday: p => [p.w < 0 ? 'Salary day is tomorrow' : p.w > 0 ? 'Salary is late' : 'Salary day is today', `${mon(p.m)} salary${p.st ? `, ${cut(mask(p.st), 90)}` : ''}. Someone is still to be paid. Tap to open it.`],
  any: () => ['You have a new alert', 'Tap to open the app.'],
};
// {title, body} of one alert. `lang` is en, hi, kn or te.
export function alertWords(kind, p, lang = 'en', app = 'staff') {
  p = p && typeof p === 'object' ? p : {}; if (app === 'owner') { const [title, body] = (Object.hasOwn(OWNER, kind) ? OWNER[kind] : OWNER.any)(p); return { title, body }; }
  const i = Math.max(0, LANG.indexOf(lang)), k = kind === 'answered' ? (p.ok ? 'yes' : 'no') : kind === 'roster' && p.again ? 'rosteragain' : kind === 'paid' && p.part ? 'paidpart' : Object.hasOwn(W, kind) ? kind : 'any', [T, B] = W[k][i];
  if (kind === 'msg') { const t = cut(mask(p.t), 80), b = cut(mask(p.b), 180); return { title: t || T, body: b || (t ? T : B) }; }
  const ask = ASK[p.ty] || ASK.other, v = { s: clean(p.s), h: hour(p.h), d: dt(p.d, i), w: dt(p.w, i), e: dt(p.e, i), m: mon(p.m, i), q: `${ask[i]}${p.ty === 'leave' && p.f ? `, ${dt(p.f, i)}${p.e && p.e !== p.f ? ` – ${dt(p.e, i)}` : ''}` : ''}` }, put = x => x.replace(/\{(\w)\}/g, (_, c) => v[c] || '');
  return { title: put(T), body: put(B) };
}
