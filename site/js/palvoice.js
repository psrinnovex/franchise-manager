// Chinni and Rocky listen and answer by voice. Tap the character, say what you want to know — "how are you", "yesterday
// orders", "highest IPP", "my score" — and it answers aloud from the app's own data.
// The listening and the voice are the phone's own (SpeechRecognition and speechSynthesis): no key, no cost, nothing of ours
// in between. The answers come from the same record the screens show: the staff app's own feed, the owner's stores and days.
import { LOCALE, tr } from './lang.js';
import * as C from './core.js';

const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
export const canTalk = () => !!SR;
export const canSpeak = () => !!synth;

// The language of the words, from their letters: Telugu, Kannada, Devanagari. -1 when it is in Latin letters.
const SCRIPTS = [[/[\u0c00-\u0c7f]/, 3], [/[\u0c80-\u0cff]/, 2], [/[\u0900-\u097f]/, 1]];
export const langOf = text => { for (const [re, i] of SCRIPTS) if (re.test(text)) return i; return -1; };
const num = n => Math.round(n || 0).toLocaleString('en-IN');

/* ---------- what is said, from the words of the question ---------- */
const KW = {
  score: ['score', 'point', 'rank', 'averag', 'स्कोर', 'अंक', 'रैंक', 'ಸ್ಕೋರ್', 'ಅಂಕ', 'ర్యాంక్', 'స్కోర్', 'పాయింట్'],
  pay: ['pay', 'salary', 'money', 'tankha', 'tankhwa', 'वेतन', 'तनख्वाह', 'पैस', 'ಸಂಬಳ', 'ಹಣ', 'జీతం', 'డబ్బు'],
  shift: ['shift', 'timing', 'duty', 'roster', 'शिफ्ट', 'ड्यूटी', 'ಸಮಯ', 'ಶಿಫ್ಟ್', 'షిఫ్ట్', 'సమయం'],
  top: ['top', 'star', 'best', 'winner', 'टॉप', 'स्टार', 'ಬೆಸ್ಟ್', 'ಟಾಪ್', 'స్టార్', 'టాప్'],
  warn: ['warn', 'complaint', 'चेतावन', 'शिकायत', 'ಎಚ್ಚರಿಕೆ', 'హెచ్చరిక', 'ఫిర్యాదు'],
  leave: ['leave', 'holiday', 'chhutti', 'chutti', 'छुट्टी', 'अवकाश', 'ರಜೆ', 'సెలవు'],
  orders: ['order', 'ऑर्डर', 'ऑर्डर्स', 'ಆರ್ಡರ್', 'ఆర్డర్', 'ఆర్డర్లు'],
  ipp: ['ipp', 'speed', 'spiid', 'packing', 'पैकिंग', 'स्पीड', 'ಗತಿ', 'ವೇಗ', 'ప్యాకింగ్', 'వేగం'],
  fix: ['fix', 'pending', 'todo', 'urgent', 'काम', 'जरूरी', 'ಕೆಲಸ', 'ಬಾಕಿ', 'పని', 'పెండింగ్'],
  how: ['how are', 'how r', 'kaise ho', 'kaisi ho', 'kese ho', 'ela unnav', 'hegiddiy', 'कैसे हो', 'कैसी हो', 'ಎಲಾ ಇದ್ದೀಯ', 'ಹೇಗಿದ್ದೀಯ', 'ఎలా ఉన్నావ్', 'బాగున్నావా'],
  who: ['who are', 'your name', 'kaun ho', 'कौन हो', 'ಯಾರು', 'ఎవరు'],
  hello: ['hi ', 'hey', 'hello', 'namaste', 'नमस्ते', 'हैलो', 'ನಮಸ್ಕಾರ', 'హలో', 'నమస్తే'],
  thanks: ['thank', 'dhanyavad', 'शुक्रिया', 'धन्यवाद', 'ಧನ್ಯವಾದ', 'ధన్యవాద'],
};
const hit = (q, k) => KW[k].some(x => q.includes(x));
const pick = q => Object.keys(KW).find(k => hit(q, k)) || '';

/* ---------- the staff app: the person's own record ---------- */
export function answerStaff(c, q, l) {
  const t = (k, v) => tr(l, k, v), f = c.feed || {}, w = (f.week || [])[0] || {}, k = pick(q);
  if (k === 'how') return t('vy_how');
  if (k === 'who') return t('vy_who', { p: tr(l, c.kind === 'boy' ? 'boy' : 'girl') });
  if (k === 'thanks') return t('askthanks');
  if (k === 'hello') return `${t('hi', { n: c.name || '' })} ${t('askhey')}`;
  if (k === 'score') { if (w.none || w.rank == null) return t('noscore'); return `${t('rank', { r: w.rank, n: w.of, g: c.group || '' })} · ${t('myscore')} ${Math.round((w.avg || 0) * 10) / 10}`; }
  if (k === 'pay') return t('askpay');
  if (k === 'shift') { const d = (f.days || {})[c.today || '']; if (d && d[0] === 'O') return t('off'); if (d && (d[0] === 'L' || d[0] === 'U')) return t('onleave'); return f.shift ? `${t('shift', { s: f.shift })}${f.time ? ` · ${f.time[0]}–${f.time[1]}` : ''}` : t('noshift'); }
  if (k === 'top') { const s = f.stars && f.stars.d; if (!s || !s.top || !s.top.length) return t('starsnone'); return s.top.map((r, i) => `${i + 1}. ${r[5] ? t('you') : r[0]} — ${Math.round((r[1] || 0) * 10) / 10} ${t('points')}`).join(' · '); }
  if (k === 'warn') { const n = (f.warnings || []).length; return n ? t('warnof', { n, t: 3 }) : t('nowarn'); }
  if (k === 'leave') return t('askleavex');
  return t('askno');
}

/* ---------- the owner: the stores and their days ---------- */
// Yesterday's people of one day, with the packing speed each one was given.
function ipps(D, st, y) {
  const rec = D.days.find(x => x.storeId === st.id && x.date === y) || {}, out = [];
  for (const sh of Object.values(rec.shifts || {})) for (const [id, m] of Object.entries(sh.people || {})) {
    const s = D.staff.find(p => p.id === id), v = C.ippOf(m, st, ''); if (s && v > 0) out.push({ name: s.name, ipp: Math.round(v), store: st.name });
  }
  return out;
}
export function answerOwner(c, q, l) {
  const t = (k, v) => tr(l, k, v), y = C.addDays(c.today, -1), k = pick(q), sts = c.stores || [];
  if (k === 'how') return t('vy_how');
  if (k === 'who') return t('vy_who', { p: tr(l, c.kind === 'boy' ? 'boy' : 'girl') });
  if (k === 'thanks') return t('vy_thanks');
  if (k === 'hello') return t('vy_yes');
  if (k === 'ipp') {
    const all = sts.flatMap(st => ipps(c.D, st, y)).sort((a, b) => b.ipp - a.ipp);
    return all.length ? t('vy_ipp', { n: all[0].ipp, name: all[0].name, s: all[0].store }) : t('vy_ipp0');
  }
  if (k === 'orders') {
    const rows = sts.map(st => ({ st, d: C.storeDays(c.D, st.id, y, y)[0] })).filter(x => x.d && x.d.orders != null);
    if (!rows.length) return t('vy_orders0');
    if (rows.length === 1) return t('vy_orders1', { s: rows[0].st.name, n: num(rows[0].d.orders) });
    return t('vy_orders', { n: num(rows.reduce((a, x) => a + x.d.orders, 0)), k: rows.length });
  }
  if (k === 'fix') { const n = c.open ? c.open() : 0; return n ? t('vy_fix', { n }) : t('vy_fix0'); }
  return t('vy_no');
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
  try { const s = await md.getUserMedia({ audio: true }); try { s.getTracks().forEach(t => t.stop()); } catch {} return 'granted'; }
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

/* ---------- listening ---------- */
let rec = null, busy = false;
export const listening = () => busy;
export function stopTalk() { if (rec) { try { rec.abort(); } catch {} } rec = null; busy = false; }

// The phone's own voice. The pitch is a little high for Chinni and low for Rocky.
export function sayAloud(text, l = 0, kind = 'girl') {
  if (!synth || !text) return false;
  try {
    synth.cancel(); const u = new SpeechSynthesisUtterance(text), want = (LOCALE[l] || 'en-IN').toLowerCase(), V = synth.getVoices() || [];
    u.lang = want; u.rate = 0.98; u.pitch = kind === 'boy' ? 0.85 : 1.3; u.volume = 1;
    const v = V.find(x => (x.lang || '').toLowerCase() === want) || V.find(x => (x.lang || '').toLowerCase().startsWith(want.slice(0, 2))); if (v) u.voice = v;
    synth.speak(u); return true;
  } catch { return false; }
}
export const hushVoice = () => { try { synth && synth.cancel(); } catch {} };

// o: { l, kind, answer: (text, l) => words, ui: { say(text, ms), emote(name), act(name) } }
export async function talk(o) {
  if (busy) return true;
  if (!SR) { o.ui.say(tr(o.l, 'vy_nomic'), 5600); return true; }
  busy = true;
  // The phone's own question, here at the tap as well: a microphone that is not allowed yet is asked for now, and the character
  // starts listening the moment it is given. (Without this the recogniser starts, hears nothing, and no question is ever shown.)
  try {
    if ((await micState()) !== 'granted') {
      const r = await askMic();
      if (r !== 'granted') { busy = false; o.ui.say(tr(o.l, r === 'denied' ? 'vy_blocked' : 'vy_denied'), 6200); return true; }
    }
  } catch {}
  let r;
  try { r = new SR(); } catch { busy = false; o.ui.say(tr(o.l, 'vy_nomic'), 5600); return true; }
  rec = r; let got = '', done = false;
  r.lang = LOCALE[o.l] || 'en-IN'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
  if (o.ui.quiet) o.ui.quiet(); o.ui.emote('question'); o.ui.say(tr(o.l, 'vy_listen'), 8000);
  const finish = (msg, emo, l) => { if (done) return; done = true; busy = false; rec = null; if (msg) { o.ui.emote(emo || 'laugh'); o.ui.say(msg, Math.max(4200, msg.length * 70)); sayAloud(msg, l == null ? o.l : l, o.kind); } };
  r.onresult = e => {
    let t = ''; for (let i = e.resultIndex; i < e.results.length; i++) t += e.results[i][0].transcript; got = t.trim();
    if (e.results[e.results.length - 1].isFinal && got) { try { r.stop(); } catch {} const l = langOf(got) >= 0 ? langOf(got) : o.l; const a = o.answer(got, l); o.ui.act && o.ui.act('point'); finish(a, 'laugh', l); }
  };
  r.onerror = e => { const c = e && e.error; finish(tr(o.l, c === 'not-allowed' || c === 'service-not-allowed' ? 'vy_denied' : c === 'network' ? 'vy_net' : 'vy_none'), 'oh'); };
  r.onend = () => { if (!done) { if (got) { const l = langOf(got) >= 0 ? langOf(got) : o.l; finish(o.answer(got, l), 'laugh', l); } else finish(tr(o.l, 'vy_none'), 'oh'); } };
  try { r.start(); } catch { busy = false; rec = null; o.ui.say(tr(o.l, 'vy_nomic'), 5600); return true; }
  return true;
}
