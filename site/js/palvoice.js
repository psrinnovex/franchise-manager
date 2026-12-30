// Chinni and Rocky listen and answer by voice. Tap the character, say what you want to know — "how are you", "yesterday
// orders", "highest IPP", "my score", "what is my target", "attendance", "tell me a joke" — and it answers aloud from the
// app's own data, at once, in the language of the question.
// The listening and the voice are the phone's own (SpeechRecognition and speechSynthesis): no key, no cost, nothing of ours
// in between. A line that has a recording (the words of the screens and the voice chat, talk-words.js) is said in the
// character's own recorded voice; a line with a number or a name in it is said by the phone's voice.
import { LOCALE, tr } from './lang.js';
import * as C from './core.js';
import { TIPS } from './coach-words.js';
import { TALK } from './talk-words.js';
import { sayText, SEP } from './say-words.js';
import { fw } from './fest-words.js';

const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
export const canTalk = () => !!SR;
export const canSpeak = () => !!synth;

// The language of the words, from their letters: Telugu, Kannada, Devanagari. -1 when it is in Latin letters.
const SCRIPTS = [[/[\u0c00-\u0c7f]/, 3], [/[\u0c80-\u0cff]/, 2], [/[\u0900-\u097f]/, 1]];
export const langOf = text => { for (const [re, i] of SCRIPTS) if (re.test(text)) return i; return -1; };
const num = n => Math.round(n || 0).toLocaleString('en-IN');

/* ---------- what is said, from the words of the question ---------- */
// The words that ask for each thing, in the four languages and as people type them in Latin letters. The question takes
// the one whose words match the most letters, so "best store" beats "best" and "how are you" is not "how many orders".
const KW = {
  score: ['score', 'point', 'rank', 'averag', 'स्कोर', 'अंक', 'रैंक', 'ಸ್ಕೋರ್', 'ಅಂಕ', 'ర్యాంక్', 'స్కోర్', 'పాయింట్', 'position', 'standing', 'result', 'performance', 'how am i doing', 'how did i do', 'औसत', 'ಸರಾಸರಿ', 'సగటు'],
  target: ['target', 'goal', 'aim', 'lakshya', 'लक्ष्य', 'गोल', 'ಗುರಿ', 'లక్ష్యం'],
  shift: ['shift', 'timing', 'duty', 'roster', 'शिफ्ट', 'ड्यूटी', 'समय', 'ಶಿಫ್ಟ್', 'ಸಮಯ', 'షిఫ్ట్', 'సమయం', 'hours', 'timetable', 'time table', 'kitne ghante', 'गण्टे', 'ಘಂಟೆ', 'గంటలు'],
  off: ['weekly off', 'week off', 'leave', 'holiday', 'chhutti', 'chutti', 'छुट्टी', 'अवकाश', 'ರಜೆ', 'సెలవు', 'chhuti', 'rest day'],
  top: ['top', 'star', 'best', 'winner', 'topper', 'टॉप', 'स्टार', 'ಬೆಸ್ಟ್', 'ಟಾಪ್', 'స్టార్', 'టాప్'],
  warn: ['warn', 'complaint', 'चेतावनी', 'शिकायत', 'ಎಚ್ಚರಿಕೆ', 'హెచ్చరిక', 'ఫిర్యాదు'],
  pay: ['pay', 'salary', 'tankha', 'tankhwa', 'वेतन', 'तनख्वाह', 'पैस', 'सैलरी', 'ಸಂಬಳ', 'జీతం', 'సాలరీ', 'paisa', 'wage', 'incentive', 'पैसा', 'इंसेंटिव', 'ఇన్సెంటివ్'],
  orders: ['order', 'ऑर्डर', 'ಆರ್ಡರ್', 'ఆర్డర్', 'ఆర్డర్లు', 'parcels', 'आर्डर'],
  ipp: ['ipp', 'speed', 'spiid', 'packing', 'पैकिंग', 'स्पीड', 'ಗತಿ', 'ವೇಗ', 'ప్యాకింగ్', 'వేగం'],
  fix: ['fix', 'pending', 'todo', 'urgent', 'attention', 'needs me', 'जरूरी', 'ಕೆಲಸ', 'ಬಾಕಿ', 'పని', 'పెండింగ్'],
  att: ['attendance', 'present', 'absent', 'haziri', 'hajiri', 'हाजिरी', 'उपस्थित', 'ಹಾಜರಾತಿ', 'హాజరు', 'aaya', 'came'],
  staff: ['staff', 'employee', 'workers', 'कर्मचारी', 'ಸಿಬ್ಬಂದಿ', 'సిబ్బంది', 'team size'],
  stores: ['store', 'stores', 'shop', 'स्टोर', 'ಸ್ಟೋರ್', 'స్టోర్', 'branch', 'ಶಾಖೆ'],
  week: ['week', 'hafta', 'हफ्ते', 'ವಾರ', 'వారం'],
  low: ['lowest', 'slowest', 'least', 'कम', 'ಕಡಿಮೆ', 'తక్కువ', 'minimum'],
  beststore: ['best store', 'top store', 'which store', 'अच्छा स्टोर', 'ಅತ್ಯುತ್ತಮ ಸ್ಟೋರ್', 'ఉత్తమ స్టోర్'],
  greet: ['hello', 'hi', 'hey', 'namaste', 'namaskar', 'नमस्ते', 'नमस्कार', 'हैलो', 'ನಮಸ್ಕಾರ', 'హలో', 'నమస్తే', 'good morning', 'good afternoon', 'good evening', 'welcome', 'स्वागत', 'ಸ್ವಾಗತ', 'స్వాగతం'],
  how: ['how are', 'how r', 'how do you', 'kaise ho', 'kaisi ho', 'kese ho', 'ela unnav', 'hegiddi', 'कैसे हो', 'कैसी हो', 'कैसे हैं', 'ಹೇಗಿದ್ದೀಯ', 'ಹೇಗಿದ್ದೀರಿ', 'ఎలా ఉన్నావ్', 'ఎలా ఉన్నారు', 'బాగున్నావా'],
  who: ['who are', 'your name', 'kaun ho', 'कौन हो', 'तुम कौन', 'ಯಾರು', 'ఎవరు', 'నువ్వు ఎవరు'],
  thanks: ['thank', 'dhanyavad', 'dhanyawad', 'shukriya', 'शुक्रिया', 'धन्यवाद', 'ಧನ್ಯವಾದ', 'ధన్యవాద', 'థాంక్స్'],
  bye: ['bye', 'good night', 'goodnight', 'alvida', 'शुभ रात्रि', 'अलविदा', 'ಶುಭ ರಾತ್ರಿ', 'శుభ రాత్రి'],
  joke: ['joke', 'tell me a joke', 'tell a joke', 'funny', 'laugh', 'hasao', 'hansao', 'majak', 'mazak', 'चुटकुला', 'मज़ाक', 'मजाक', 'हंसाओ', 'ಜೋಕ್', 'ತಮಾಷೆ', 'జోక్', 'నవ్వు'],
  motivate: ['motivat', 'inspire', 'encourage', 'himmat', 'josh', 'प्रेरणा', 'हिम्मत', 'जोश', 'ಪ್ರೇರಣೆ', 'ధైర్యం', 'ప్రేరణ'],
  advice: ['advice', 'suggest', 'what should i', 'what to do', 'what to improve', 'improve', 'tips', 'सलाह', 'क्या करूं', 'ಸಲಹೆ', 'ఏం చేయాలి', 'సలహా'],
  help: ['help', 'what can you', 'what do you know', 'kya kar sakte', 'क्या कर सकते', 'ಸಹಾಯ', 'సహాయం', 'ఏమి చెప్పగలవు'],
  love: ['love you', 'like you', 'good girl', 'good boy', 'प्यार', 'अच्छी हो', 'ಚೆನ್ನಾಗಿದ್ದೀಯ', 'బాగున్నావ్'],
  win: ['winning', 'win', 'prize', 'inam', 'इनाम', 'बढ़त', 'ಬಹುಮಾನ', 'బహుమతి'],
  whoami: ['who am i', 'my name', 'do you know me', 'know me', 'mera naam', 'mera nam', 'पहचान', 'मेरा नाम', 'ನನ್ನ ಹೆಸರು', 'నా పేరు'],
};
// The vowel signs of the Indian scripts are marks, not letters: they stay.
const norm = q => ` ${String(q || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim()} `;
const short = new Map();
// One letter wrong, or one letter too many or too few: "scor", "scoer", "scores" for "score".
const near = (a, b) => { if (a === b) return true; const L = a.length, M = b.length; if (Math.abs(L - M) > 1) return false; let i = 0, j = 0, miss = 0; while (i < L && j < M) { if (a[i] === b[j]) { i++; j++; continue; } if (++miss > 1) return false; if (L > M) i++; else if (M > L) j++; else { i++; j++; } } return true; };
const hit = (q, w) => {
  if (w.length > 3) { if (q.includes(w)) return true; if (!w.includes(' ') && w.length >= 5) return q.split(' ').some(t => t.length >= 4 && near(t, w)); return false; }
  let r = short.get(w); if (!r) short.set(w, r = new RegExp(`(^| )${w}( |$)`)); return r.test(q);
};
// The intent of the words and how strong the match is: the letters of the keywords that were heard, and how many words were said.
const match = q => { const t = norm(q); let best = '', top = 0; for (const k in KW) { let s = 0; for (const w of KW[k]) if (hit(t, w)) s += w.length; if (s > top) { top = s; best = k; } } return { k: best, score: top, words: t.trim().split(' ').length }; };
const pick = q => match(q).k;
// Whether the words ask something the character can answer: used to pick the best of the phone's guesses.
export const knows = q => !!pick(norm(q));
// In the always-listening mode a match must be strong, so that talk going on near the phone is not answered: a real keyword,
// or a short one inside a sentence. "hi", "hey", "bye" said by somebody else are not enough.
const strong = q => { const m = match(q); return m.score >= 4 || (m.score >= 3 && m.words >= 2); };
export const clear = q => strong(q);

/* ---------- the lines of the voice chat, in the character's own voice ---------- */
const lastLines = [];
// One line of talk-words.js, not the same one twice while there are others. `k` is a key of TALK.both, or 'who' (girl / boy).
const talkLine = (k, l, kind) => {
  const rows = (TALK[kind] && TALK[kind][k]) || TALK.both[k]; if (!rows || !rows.length) return '';
  let i = Math.floor(Math.random() * rows.length); for (let t = 0; t < rows.length && lastLines.includes(rows[i][l + 1]); t++) i = (i + 1) % rows.length;
  const w = rows[i][l + 1] || rows[i][1]; lastLines.push(w); if (lastLines.length > 10) lastLines.shift(); return w;
};
// One line of the screens (coach-words.js) that fits: they are recorded too, so it is the same voice.
const tipLine = (k, l) => { const V = TIPS[k]; if (!V || !V.length) return ''; const x = V[Math.floor(Math.random() * V.length)]; return x[l + 1] || x[1]; };
const greetLine = l => { const h = new Date().getHours(), k = h < 12 ? 'morning' : h < 17 ? 'noon' : h < 21 ? 'evening' : 'late'; return tipLine(k, l); };
const isWelcome = q => /welcome|स्वागत|ಸ್ವಾಗತ|స్వాగత/.test(q);
// "what can you tell me" and the other talk that has nothing of the record in it. Gives back '' when it is not one of these.
function talkBack(q, l, kind, name) {
  const k = pick(q); if (!['greet', 'how', 'who', 'thanks', 'bye', 'love', 'joke'].includes(k)) return '';
  if (k === 'greet') { const g = isWelcome(q) ? talkLine('welcome', l, kind) : greetLine(l); return name ? `${fw(l, 'hey', { n: name })} ${g}` : g; }
  return talkLine(k, l, kind);
}
// A name the person says: "my name is Ravi", "I am Ravi", "mera naam Ravi". The character then knows who is speaking.
const NOT_A_NAME = new Set(['fine', 'good', 'ok', 'okay', 'here', 'ready', 'back', 'done', 'sorry', 'happy', 'sad', 'busy', 'free', 'tired', 'hungry', 'there', 'sure', 'not', 'very', 'the', 'a', 'an', 'on', 'at', 'in', 'so', 'and', 'aaya', 'going', 'working', 'coming', 'listening']);
function saidName(q) {
  const m = String(q || '').toLowerCase().match(/(?:my name is|i am|i m|mera naam|mera nam|मेरा नाम|मैं|ನನ್ನ ಹೆಸರು|ನಾನು|నా పేరు|నేను)\s+([\p{L}]+)/u);
  if (!m) return '';
  const n = m[1]; if (n.length < 2 || NOT_A_NAME.has(n) || pick(n)) return '';
  return n[0].toUpperCase() + n.slice(1);
}
// "Hey Ravi!" with the recording of the name, and the line that says the character knows them.
const heyLine = (name, l, kind) => `${fw(l, 'hey', { n: name })} ${talkLine('me', l, kind)}`;

/* ---------- the answers: the words in the bubble, and the words said aloud ---------- */
// `t` is what the bubble shows; `s` is what the character says: the same words in recorded pieces (say-words.js), so the
// voice is the one of the screens. When a number is too big to say with the recorded words, `s` is null and the voice of
// the phone reads `t`.
const line = w => ({ t: w, s: w });
const said = (t, s) => ({ t, s: s || null });
const join = (a, b) => (a && b ? a + SEP + b : null);

/* ---------- the staff app: the person's own record ---------- */
const dow = d => { try { return new Date(`${d}T00:00:00`).getDay(); } catch { return -1; } };
const lastOf = (obj, i) => { const ds = obj ? Object.keys(obj).sort() : []; const x = ds.length ? obj[ds[ds.length - 1]] : null, v = x && x[i]; return v == null ? null : Number(v); };
// "07:00" → { n: 7, w: 'AM' }: the hour as it is said.
const hm = t => { const h = Number(String(t || '').split(':')[0]) || 0; return { n: ((h + 11) % 12) + 1, w: h < 12 ? 'AM' : 'PM' }; };
// How this week goes for the person: a recorded line of the screens that fits, or one of the cheers of the voice chat.
function cheerStaff(c, l, kind) {
  const f = c.feed || {}, w = (f.week || [])[0] || {};
  if (w.rank === 1 && w.of > 1) return tipLine('top', l);
  if (w.wins && w.amount) return tipLine('win', l);
  if (!w.wins && w.gap > 0 && w.prize) return tipLine('near', l);
  if (w.rank && w.rank > 1) return tipLine('climb', l);
  return talkLine('cheer', l, kind);
}
// One thing to do today, from what the record shows.
function adviceStaff(c, l) {
  const t = (k, v) => tr(l, k, v), f = c.feed || {}, w = (f.week || [])[0] || {}, warns = (f.warnings || []).length;
  if (warns) return warns === 1 ? said(t('tk_adv_warn1'), sayText('tk_adv_warn1', l)) : said(t('tk_adv_warn', { n: warns }), sayText('tk_adv_warn', l, { n: warns }));
  if (w.miss) return said(t('tk_adv_miss'), sayText('tk_adv_miss', l));
  if (w.gap > 0 && w.prize) return said(t('tk_adv_gap', { n: Math.round(w.gap) }), sayText('tk_adv_gap', l, { n: Math.round(w.gap) }));
  if (w.rank === 1) return said(t('tk_adv_top'), sayText('tk_adv_top', l));
  if (w.rank) return said(t('tk_adv_mid', { r: w.rank, n: w.of }), sayText('tk_adv_mid', l, { r: w.rank, n: w.of }));
  return said(t('tk_adv_start'), sayText('tk_adv_start', l));
}
export function answerStaff(c, q, l) {
  const t = (k, v) => tr(l, k, v), f = c.feed || {}, w = (f.week || [])[0] || {}, kind = c.kind === 'boy' ? 'boy' : 'girl', qn = norm(q), k = pick(qn);
  const nm = saidName(q);
  if (nm) return said(`Hello ${nm}!`, heyLine(nm, l, kind));
  if (k === 'whoami') return c.name ? said(`You are ${c.name}.`, heyLine(c.name, l, kind)) : said(t('tk_whoami0'), sayText('tk_whoami0', l));
  const talk = talkBack(qn, l, kind, c.name); if (talk) return line(talk);
  if (k === 'joke') return line(talkLine('joke', l, kind));
  if (k === 'motivate' || k === 'win') return line(cheerStaff(c, l, kind));
  if (k === 'advice') return adviceStaff(c, l);
  if (k === 'score' || k === 'week') {
    if (w.none || w.rank == null) return said(t('noscore'), sayText('noscore', l));
    const a = Math.round((w.avg || 0) * 10) / 10;
    return said(`${t('rank', { r: w.rank, n: w.of, g: c.group || '' })} · ${t('myscore')} ${a}`, join(sayText('tk_rank', l, { r: w.rank, n: w.of }), sayText('tk_avg', l, { a })));
  }
  if (k === 'target') {
    const L = (f.target && f.target.list) || [];
    if (!L.length) return said(t('tk_target0'), sayText('tk_target0', l));
    return said(t('tk_target', { a: L.map(x => `${x[0]} ${x[1]}`).join(', ') }), L.length === 1 ? sayText('tk_tgt1', l) : sayText('tk_tgtn', l, { n: L.length }));
  }
  if (k === 'shift') {
    const d = (f.days || {})[c.today || ''];
    if (d && d[0] === 'O') return said(t('off'), sayText('off', l));
    if (d && (d[0] === 'L' || d[0] === 'U')) return said(t('onleave'), sayText('onleave', l));
    if (!f.shift || !f.time) return said(t('noshift'), sayText('noshift', l));
    const a = hm(f.time[0]), b = hm(f.time[1]);
    return said(`${t('shift', { s: f.shift })} · ${f.time[0]}–${f.time[1]}`, sayText('tk_shift', l, { a: a.n, b: a.w, c: b.n, d: b.w }));
  }
  if (k === 'off') {
    const d = (f.days || {})[c.today || ''];
    if (d && d[0] === 'O') return said(t('off'), sayText('off', l));
    if (d && (d[0] === 'L' || d[0] === 'U')) return said(t('onleave'), sayText('onleave', l));
    if (f.offNow || (f.off != null && f.off === dow(c.today))) return said(t('off'), sayText('off', l));
    return said(t('askleavex'), sayText('askleavex', l));
  }
  if (k === 'top') {
    const st = f.stars && f.stars.d;
    if (!st || !st.top || !st.top.length) return said(t('starsnone'), sayText('starsnone', l));
    return said(st.top.map((r, i) => `${i + 1}. ${r[5] ? t('you') : r[0]} — ${Math.round((r[1] || 0) * 10) / 10} ${t('points')}`).join(' · '), sayText('tk_stars', l));
  }
  if (k === 'warn') { const n = (f.warnings || []).length; return n ? said(t('warnof', { n, t: 3 }), sayText('warnof', l, { n, t: 3 })) : said(t('nowarn'), sayText('nowarn', l)); }
  if (k === 'pay') {
    const d = f.rules && f.rules.payDay;
    if (d && /day|date|when|kab|कब|ದಿನ|తేదీ/.test(qn)) return said(t('tk_payday', { d }), sayText('tk_payday', l, { d }));
    return said(t('askpay'), sayText('askpay', l));
  }
  if (k === 'att') {
    const from = C.weekStart(c.today || ''), days = f.days || {}, n = { P: 0, H: 0, A: 0, L: 0, O: 0 };
    for (const d in days) if (d >= from && days[d] && n[days[d][0]] != null) n[days[d][0]]++;
    const v = { p: n.P + n.H, a: n.A, l: n.L, o: n.O };
    if (!(v.p + v.a + v.l + v.o)) return said(t('tk_att0'), sayText('tk_att0', l));
    return said(t('tk_att', v), sayText('tk_att', l, v));
  }
  if (k === 'ipp') { const v = lastOf(f.whole, 0); return v == null ? said(t('tk_speed0'), sayText('tk_speed0', l)) : said(t('tk_speed', { n: Math.round(v), t: Math.round(f.ipp || 0) }), sayText('tk_speed', l, { n: Math.round(v), t: Math.round(f.ipp || 0) })); }
  if (k === 'orders') { const v = lastOf(f.whole, 1); return v == null ? said(t('tk_orders0'), sayText('tk_orders0', l)) : said(t('tk_orders', { n: num(v) }), sayText('tk_orders', l, { n: v })); }
  if (k === 'help') return line(talkLine('help', l, kind));
  return said(t('tk_no'), sayText('tk_no', l));
}

/* ---------- the owner: the stores and their days ---------- */
// The people of one day with the packing speed each one was given.
function ipps(D, st, y) {
  const rec = D.days.find(x => x.storeId === st.id && x.date === y) || {}, out = [];
  for (const sh of Object.values(rec.shifts || {})) for (const [id, m] of Object.entries(sh.people || {})) {
    const s = (D.staff || []).find(p => p.id === id), v = C.ippOf(m, st, ''); if (s && v > 0) out.push({ name: s.name, ipp: Math.round(v), store: st.name });
  }
  return out;
}
// Who was marked present and absent in the stores of one day.
function attDay(D, sts, y) {
  let p = 0, a = 0, seen = false;
  for (const st of sts) { const d = (D.days || []).find(x => x.storeId === st.id && x.date === y); if (!d || !d.att) continue; for (const id in d.att) { const m = C.attMark(D, d, id); if (!m) continue; seen = true; if (m === 'P' || m === 'H') p++; else if (m === 'A') a++; } }
  return seen ? { p, a } : null;
}
const dayOrders = (D, sts, from, to) => sts.map(st => C.storeDays(D, st.id, from, to).filter(d => d.orders != null)).flat();
export function answerOwner(c, q, l) {
  const t = (k, v) => tr(l, k, v), qn = norm(q), k = pick(qn), kind = c.kind === 'boy' ? 'boy' : 'girl', y = C.addDays(c.today, -1), sts = c.stores || [], D = c.D || { days: [], staff: [] }, staffOf = new Map((D.staff || []).map(s => [s.id, s]));
  const nm = saidName(q);
  if (nm) return said(`Hello ${nm}!`, heyLine(nm, l, kind));
  if (k === 'whoami') return c.name ? said(`You are ${c.name}.`, heyLine(c.name, l, kind)) : said(t('tk_whoami0'), sayText('tk_whoami0', l));
  const talk = talkBack(qn, l, kind, c.name); if (talk) return line(talk);
  if (k === 'joke') return line(talkLine('joke', l, kind));
  if (k === 'help') return said(t('tk_ohelp'), sayText('tk_ohelp', l));
  if (k === 'motivate') { const rows = dayOrders(D, sts, y, y); if (!rows.length) return line(tipLine('fresh', l)); return line(tipLine(rows.reduce((a, x) => a + (x.orders || 0), 0) ? 'win' : 'climb', l)); }
  if (k === 'advice' || k === 'fix') { const n = c.open ? c.open() : 0; return n ? said(t('vy_fix', { n }), sayText('vy_fix', l, { n })) : said(t('vy_fix0'), sayText('vy_fix0', l)); }
  if (k === 'ipp' || k === 'low') {
    const all = sts.flatMap(st => ipps(D, st, y)).sort((a, b) => b.ipp - a.ipp);
    if (!all.length) return said(t('vy_ipp0'), sayText('vy_ipp0', l));
    if (k === 'low' || /lowest|slowest|least|कम|ಕಡಿಮೆ|తక్కువ/.test(qn)) { const n = all[all.length - 1].ipp; return said(t('tk_olow2', { n }), sayText('tk_olow2', l, { n })); }
    const n = all[0].ipp; return said(t('tk_ohigh', { n }), sayText('tk_ohigh', l, { n }));
  }
  if (k === 'week') { const rows = dayOrders(D, sts, C.weekStart(c.today), c.today); if (!rows.length) return said(t('vy_orders0'), sayText('vy_orders0', l)); const n = rows.reduce((a, x) => a + (x.orders || 0), 0); return said(t(sts.length === 1 ? 'tk_oweek1' : 'tk_oweek', { n: num(n), k: sts.length }), sts.length === 1 ? sayText('tk_oweek1', l, { n }) : sayText('tk_oweek', l, { n, k: sts.length })); }
  if (k === 'orders') {
    const rows = sts.map(st => ({ st, d: C.storeDays(D, st.id, y, y)[0] })).filter(x => x.d && x.d.orders != null);
    if (!rows.length) return said(t('vy_orders0'), sayText('vy_orders0', l));
    if (rows.length === 1) { const n = rows[0].d.orders; return said(t('tk_oorders1', { n: num(n) }), sayText('tk_oorders1', l, { n })); }
    const n = rows.reduce((a, x) => a + x.d.orders, 0); return said(t('vy_orders', { n: num(n), k: rows.length }), sayText('vy_orders', l, { n, k: rows.length }));
  }
  if (k === 'beststore') { const rows = sts.map(st => ({ st, d: C.storeDays(D, st.id, y, y)[0] })).filter(x => x.d && x.d.orders != null).sort((a, b) => b.d.orders - a.d.orders); if (!rows.length) return said(t('vy_orders0'), sayText('vy_orders0', l)); const n = rows[0].d.orders; return said(t('tk_obest2', { n: num(n) }), sayText('tk_obest2', l, { n })); }
  if (k === 'att') { const a = attDay(D, sts, y); return a ? said(t('tk_oatt', a), sayText('tk_oatt', l, a)) : said(t('tk_oatt0'), sayText('tk_oatt0', l)); }
  if (k === 'staff') { const n = (D.staff || []).filter(s => s.active !== false && sts.some(st => st.id === s.storeId)).length; return n === 1 ? said(t('tk_ostaff1'), sayText('tk_ostaff1', l)) : said(t('tk_ostaff', { n }), sayText('tk_ostaff', l, { n })); }
  if (k === 'stores') return sts.length === 1 ? said(t('tk_ostores1'), sayText('tk_ostores1', l)) : said(t('tk_ostores', { n: sts.length }), sayText('tk_ostores', l, { n: sts.length }));
  if (k === 'warn') { const n = (D.warnings || []).filter(w => !w.cleared && staffOf.has(w.staffId) && sts.some(st => st.id === (staffOf.get(w.staffId) || {}).storeId)).length; return n === 1 ? said(t('tk_owarn1'), sayText('tk_owarn1', l)) : n ? said(t('tk_owarn', { n }), sayText('tk_owarn', l, { n })) : said(t('tk_owarn0'), sayText('tk_owarn0', l)); }
  if (k === 'win') return line(tipLine('win', l));
  return said(t('tk_ono'), sayText('tk_ono', l));
}

/* ---------- the microphone ---------- */
// As soon as the app opens the phone is asked for the microphone, so a tap on the character only has to listen.
// A phone that wants a touch first (Safari) is asked again at the first touch of the screen; one that has said no gets told how to allow it.
let toldBlocked = false;
const firstTouch = f => { const ev = ['pointerup', 'touchend', 'click', 'keydown'], h = () => { ev.forEach(e => removeEventListener(e, h, true)); f(); }; ev.forEach(e => addEventListener(e, h, { capture: true, passive: true })); };
export async function micState() { try { const p = navigator.permissions && navigator.permissions.query ? await navigator.permissions.query({ name: 'microphone' }) : null; return p ? p.state : 'unknown'; } catch { return 'unknown'; } }
// The browser's own question, and the microphone let go of at once: the character only needs it while it listens.
export async function askMic() {
  const md = typeof navigator !== 'undefined' && navigator.mediaDevices;
  if (!md || !md.getUserMedia) return 'unknown';
  // Ask the phone for a clean voice: noise suppression, echo cancellation and automatic gain, one channel.
  try { const s = await md.getUserMedia({ audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true, channelCount: 1 } }); try { s.getTracks().forEach(t => t.stop()); } catch {} return 'granted'; }
  catch (e) { const n = e && e.name; return n === 'NotAllowedError' || n === 'SecurityError' ? 'denied' : 'unknown'; }
}
// ui: { l, say(text, ms) } — the character's bubble, to say when the microphone is blocked.
export async function micOnOpen(ui) {
  if (!SR) return 'none';
  const say = k => { if (ui && ui.say) ui.say(tr((ui && ui.l) || 0, k), 6500); };
  const blocked = () => { if (!toldBlocked) { toldBlocked = true; say('vy_blocked'); back(); } };
  // After the microphone is allowed in the phone's settings and the person comes back, the character says that it can hear now.
  const back = () => { const w = async () => { if (document.hidden) return; if ((await micState()) === 'granted') { toldBlocked = false; removeEventListener('visibilitychange', w); say('vy_micon'); } }; addEventListener('visibilitychange', w); };
  const go = async () => {
    const st = await micState();
    if (st === 'granted') return true;
    // Ask anyway: Chrome's own answer can be out of date (the phone's permission for the app was just given), and a refused one costs nothing.
    const r = await askMic();
    if (r === 'granted') return true;
    // A phone that wants a touch first (Safari) refuses the same way a blocked one does: only the permission state tells them apart.
    if (r === 'denied' && (await micState()) === 'denied') { blocked(); return true; }
    return false;
  };
  const ok = await go();
  if (!ok) firstTouch(() => { go(); });
  return ok ? 'granted' : 'asked';
}

/* ---------- the phone's own voice ---------- */
let voices = [];
const loadVoices = () => { try { voices = (synth && synth.getVoices()) || []; } catch { voices = []; } };
if (synth) { loadVoices(); try { synth.addEventListener('voiceschanged', loadVoices); } catch {} }
const FEMALE = /female|woman|girl|heera|swara|kalpana|ishita|samantha|veena|madhuri|ananya|priya|pooja|roopa/i, MALE = /(^|[^e])male\b|\bman\b|rishi|aditya|tarun|arjun|ravi\b|prabhat/i;
// A voice of the language, of the same sex as the character when the phone names one.
function voiceFor(l, kind) {
  const want = (LOCALE[l] || 'en-IN').toLowerCase(), all = voices.length ? voices : (loadVoices(), voices);
  const same = all.filter(v => (v.lang || '').toLowerCase().replace('_', '-') === want);
  const near = same.length ? same : all.filter(v => (v.lang || '').toLowerCase().replace('_', '-').startsWith(want.slice(0, 2)));
  const list = near.length ? near : all; if (!list.length) return null;
  const f = list.find(v => FEMALE.test(v.name || '')), m = list.find(v => MALE.test(v.name || '') && !FEMALE.test(v.name || ''));
  return (kind === 'boy' ? m || f : f || m) || list[0];
}
let speakT = 0;
// Says the text in the phone's voice. The pitch is a little high for Chinni and low for Rocky.
export function sayAloud(text, l = 0, kind = 'girl', done) {
  if (!synth || !text) return false;
  try {
    if (synth.speaking || synth.pending) synth.cancel();
    const u = new SpeechSynthesisUtterance(String(text)), v = voiceFor(l, kind);
    u.lang = LOCALE[l] || 'en-IN'; u.rate = 1.05; u.pitch = kind === 'boy' ? 0.8 : 1.25; u.volume = 1;
    if (v) u.voice = v;
    let ended = false; const end = () => { if (!ended) { ended = true; done && done(); } };
    u.onend = end; u.onerror = end;
    // Right after a cancel some phones drop what is said next: it goes a moment later, and after a resume.
    clearTimeout(speakT); speakT = setTimeout(() => { try { if (synth.paused) synth.resume(); synth.speak(u); } catch { end(); } }, 60);
    return true;
  } catch { return false; }
}
export const hushVoice = () => { clearTimeout(speakT); try { synth && synth.cancel(); } catch {} };

/* ---------- listening ---------- */
// A tap starts a conversation: it listens, answers aloud, and listens again by itself for the next question, as people
// talk. A second tap, a change of screen, the app going to the background, or two silences in a row end it.
let rec = null, busy = false, run = 0, session = null;
const MAX_ROUNDS = 12;
export const listening = () => busy;
export const inTalk = () => !!session;

/* ---------- listening by itself ---------- */
// The character listens without a tap: while the app is in front, it keeps the microphone open (after the first touch of
// the page, as the phone demands), hears a question it knows, answers, and goes back to listening. Talk that is not a
// question is ignored. A tap on the character puts the microphone off (and on again).
let auto = null, autoT = 0, autoOff = false, autoAsk = 0, touched = false;
// A phone lets the microphone open only after the first touch of the page: the first touch anywhere starts the listening.
if (typeof document !== 'undefined') { const h = () => { touched = true; if (auto && !autoOff && !session) kick(300); }; ['pointerup', 'touchend', 'click', 'keydown'].forEach(e => addEventListener(e, h, { capture: true, passive: true })); }
// ctx() gives the answer context of the screen that is open now: { l, kind, ui, answer }, or null when the app is not ready.
export function autoTalk(ctx) { auto = ctx; autoOff = false; clearTimeout(autoAsk); touched = touched || !!(typeof navigator !== 'undefined' && navigator.userActivation && navigator.userActivation.hasBeenActive); kick(500); }
export function stopAuto() { auto = null; clearTimeout(autoT); clearTimeout(autoAsk); if (session && session.auto) stopTalk(false); }
const autoWant = () => !!auto && !autoOff && session === null;
const kick = ms => { clearTimeout(autoT); autoT = setTimeout(tryAuto, ms); };
function tryAuto() {
  if (!autoWant()) return;
  if (!touched) return kick(1500);
  if (typeof document !== 'undefined' && (document.hidden || document.body.matches('.typing') || document.querySelector('dialog[open]'))) return kick(1500);
  const o = auto(); if (!o) return kick(4000);
  const s = (session = { o, rounds: 0, misses: 0, on: true, auto: true, next: 0 });
  listen(s);
}
// Ends the conversation. `tell` says goodbye in the character's own voice (a second tap does).
export function stopTalk(tell) {
  const s = session; session = null; run++;
  if (rec) { try { rec.abort(); } catch {} } rec = null; busy = false;
  // With the listening by itself on, a tap stops it until the next tap; otherwise it is picked up again.
  if (!tell && auto && !autoOff) kick(900);
  if (!tell || !s) return;
  const o = s.o, ui = o.ui || {}, msg = talkLine('stop', o.l, o.kind);
  if (!msg) return;
  ui.say && ui.say(msg, 4600);
  if (ui.voice) Promise.resolve(ui.voice(msg, o.l)).catch(() => false);
}

// o: { l, kind, answer: (text, l) => words, ui: { say(text, ms), emote(name), quiet(), act(name), voice(text, l, done) } }
// ui.voice says the words in the character's own recorded voice: gives back a promise of whether it had a recording of
// them, and calls done() when they are over. A tap while it talks ends the conversation.
export function talk(o) {
  const ui = o.ui || {};
  if (!SR) { ui.say && ui.say(tr(o.l, 'vy_nomic'), 5600); return Promise.resolve(true); }
  if (session && session.auto) { autoOff = true; stopTalk(true); return Promise.resolve(true); }   // the tap puts the microphone off
  if (auto && autoOff) { autoOff = false; kick(150); return Promise.resolve(true); }              // and on again
  if (session) { stopTalk(true); return Promise.resolve(true); }
  listen((session = { o, rounds: 0, misses: 0, on: true, next: 0 }));
  return Promise.resolve(true);
}

// One question: listen, answer aloud, and when the voice is over, listen again.
function listen(s) {
  const o = s.o, ui = o.ui || {}, alive = () => session === s;
  if (!alive() || !s.on) return;
  let got = '', alts = [], done = false, quietT = 0, watchT = 0;
  busy = true;
  if (ui.quiet) ui.quiet();
  if (!s.auto || s.rounds === 0) { if (ui.emote) ui.emote('question'); ui.say && ui.say(tr(o.l, 'vy_listen'), 8000); }

  // The answer is over: listen again for the next question, or stop when the person has gone quiet twice.
  const again = () => {
    if (!alive()) return;
    if (s.auto) {
      // Listening by itself never gives up: the context of the screen is taken again and the microphone is opened again.
      s.next = setTimeout(() => { if (!alive()) return; const o = auto && !autoOff ? auto() : null; if (o) { s.o = o; listen(s); } else { session = null; kick(1200); } }, 420);
      return;
    }
    if (!s.on) return;
    if (s.misses >= 2 || s.rounds >= MAX_ROUNDS) { stopTalk(false); return; }
    s.next = setTimeout(() => { if (alive() && s.on) listen(s); }, 420);
  };
  // a: the answer, {t: the words in the bubble, s: the words said aloud (recorded pieces)} or just the words.
  const finish = (a, emo, l, heard) => {
    if (done) return; done = true; clearTimeout(quietT); clearTimeout(watchT);
    busy = false; rec = null;
    if (heard) s.misses = 0; else s.misses++;
    if (!a) { again(); return; }
    if (!alive()) return;
    const text = typeof a === 'string' ? a : a.t, speak = typeof a === 'string' ? a : (a.s || a.t);
    const lg = l == null ? o.l : l, ms = Math.max(4200, text.length * 70);
    s.rounds++;
    if (ui.emote) ui.emote(emo || 'laugh'); if (ui.act) ui.act('point'); ui.say && ui.say(text, ms);
    // When the voice is over, the next question can come. A phone that never says when its voice ended is timed instead.
    // Only the recorded voice of the character: when a piece cannot be had, the answer stays in the bubble and nothing
    // else is said — never the voice of the phone, so there is one voice only, the one of the screens.
    const over = new Promise(res => {
      let ended = false; const end = () => { if (!ended) { ended = true; res(); } };
      const own = ui.voice ? Promise.resolve(ui.voice(speak, lg, end)).catch(() => false) : Promise.resolve(false);
      own.then(ok => { if (!ok) end(); });
      setTimeout(end, 1200 + text.length * 110);
    });
    over.then(again);
  };
  // The phone gives a few guesses at what was said: the one that is a question it can answer is taken, else the first.
  const answer = () => {
    // Of the phone's guesses the one that asks a question it knows, the strongest, and among equals the surest, is taken.
    const best = alts.reduce((b, a) => { const m = match(a.text).score, k = m * 10 + a.conf; return k > b[2] ? [a.text, m, k, a.conf] : b; }, [got, match(got).score, -1, 1]);
    const q = best[0] || got, conf = best[3], l = langOf(q) >= 0 ? langOf(q) : o.l;
    // Noise heard as a word or two of the app with little confidence is not a question: it is left alone.
    if (s.auto && (!strong(q) || (best[1] < 6 && conf < 0.45))) {   // not a question it knows: nothing is said, it just listens again
      done = true; busy = false; rec = null; clearTimeout(watchT); clearTimeout(quietT);
      s.next = setTimeout(() => { if (alive()) listen(s); }, 200);
      return;
    }
    finish(o.answer(q, l), 'laugh', l, true);
  };

  // Starts the phone's recogniser once. allowAsk: when the microphone is not allowed yet, ask for it and start again.
  const begin = allowAsk => {
    if (done || !alive()) return;
    let r; try { r = new SR(); } catch { s.on = false; finish(tr(o.l, 'vy_nomic'), 'oh', null, false); return; }
    rec = r; r.lang = LOCALE[o.l] || 'en-IN'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 5;
    r.onresult = e => {
      if (done || !alive()) return;
      let t = ''; for (let i = e.resultIndex; i < e.results.length; i++) t += e.results[i][0].transcript; got = t.trim(); if (!got) return;
      const lastR = e.results[e.results.length - 1]; alts = []; for (let i = 0; lastR && i < lastR.length; i++) { const x = lastR[i] && lastR[i].transcript; if (x && x.trim()) alts.push({ text: x.trim(), conf: typeof lastR[i].confidence === 'number' ? lastR[i].confidence : 1 }); }
      const last = e.results[e.results.length - 1];
      // The phone marks a sentence finished only after a pause. The words are already there: when no new word comes for a
      // moment, it is the end of the question, and the answer starts at once instead of waiting.
      if (last.isFinal) { clearTimeout(quietT); try { r.stop(); } catch {} answer(); return; }
      clearTimeout(quietT); quietT = setTimeout(() => { if (done || !alive()) return; try { r.stop(); } catch {} answer(); }, 650);
    };
    r.onerror = e => {
      if (done || !alive()) return;
      const c = e && e.error;
      if (s.auto && (c === 'no-speech' || c === 'aborted')) { done = true; busy = false; rec = null; clearTimeout(quietT); clearTimeout(watchT); s.next = setTimeout(() => { if (alive()) listen(s); }, 300); return; }
      if ((c === 'not-allowed' || c === 'service-not-allowed') && allowAsk) {
        // Not allowed yet: ask the phone now and listen again the moment it is given.
        askMic().then(st => { if (done || !alive()) return; if (st === 'granted') { got = ''; begin(false); } else { s.on = false; finish(tr(o.l, st === 'denied' ? 'vy_blocked' : 'vy_denied'), 'oh', null, false); } });
        return;
      }
      // Nothing was said: the same as a silence, and the conversation goes on. Anything else stops it after it says why.
      if (c === 'no-speech' || c === 'aborted') { finish(tr(o.l, 'vy_none'), 'oh', null, false); return; }
      s.on = false; finish(tr(o.l, c === 'network' ? 'vy_net' : 'vy_denied'), 'oh', null, false);
    };
    r.onend = () => {
      if (done || !alive()) return; clearTimeout(quietT);
      if (got) answer();
      else if (s.auto) { done = true; busy = false; rec = null; clearTimeout(watchT); s.next = setTimeout(() => { if (alive()) listen(s); }, 300); }
      else finish(tr(o.l, 'vy_none'), 'oh', null, false);
    };
    try { r.start(); } catch { s.on = false; finish(tr(o.l, 'vy_nomic'), 'oh', null, false); return; }
    // Nothing heard at all (a phone whose recogniser goes quiet without an error): it does not hang listening for ever.
    clearTimeout(watchT); watchT = setTimeout(() => { if (done || !alive() || got) return; try { r.stop(); } catch {} if (s.auto) { done = true; busy = false; rec = null; s.next = setTimeout(() => { if (alive()) listen(s); }, 300); } else finish(tr(o.l, 'vy_none'), 'oh', null, false); }, 9000);
  };
  begin(true);
}

// The app went to the background: the microphone is let go and the conversation ends.
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (session) stopTalk(false); }
  else if (auto && !autoOff) kick(800);
});
