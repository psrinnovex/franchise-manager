// Chinni and Rocky answer a person's questions about their own record. Everything is worked out on the phone from the same feed
// the screens use (me.feed): no internet, no AI service, no cost, and nothing leaves the phone. Opened from the bubble of the
// character on the bottom bar ("Ask me"), or by tapping the character twice.
import { EMO } from './emotes.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n1 = n => (Math.round((n || 0) * 10) / 10).toLocaleString('en-IN');
let dlg = null, box = null, ctx = null, asked = 0;

/* What can be asked, by the words in the question: the first line that matches gives the answer. */
const HIT = {
  score: /score|point|rank|averag|अंक|स्कोर|ರ್ಯಾಂಕ್|ಅಂಕ|స్కోర్|పాయింట్|ర్యాంక్/i,
  pay: /pay|salary|money|salar|tankha|tankhwa|₹|वेतन|पैस|ಸಂಬಳ|ಹಣ|జీతం|డబ్బ/i,
  shift: /shift|timing|time|duty|roster|शिफ्ट|समय|ड्यूटी|ಶಿಫ್ಟ್|ಸಮಯ|షిఫ್ಟ్|సమయ/i,
  top: /top|star|best|winner|first|टॉप|स्टार|बेस्ट|ಟಾಪ್|ಸ್ಟಾರ್|టాప్|స్టార్/i,
  warn: /warn|complaint|शिकायत|चेतावन|ಎಚ್ಚರಿಕೆ|దూరు|హెచ్చరిక/i,
  leave: /leave|holiday|chhutti|chutti|छुट्टी|अवकाश|ರಜೆ|సెలవు/i,
  hello: /^(hi|hey|hello|namaste|नमस्ते|हाय|ನಮಸ್ಕಾರ|హాయ్|నమస్తే)\b/i,
  thanks: /thank|thanks|शुक्रिया|धन्यवाद|ಧನ್ಯವಾದ|ధన్యవాద/i,
};
const CHIPS = ['score', 'pay', 'shift', 'top', 'warn', 'leave'];

function said(intent) {
  const { feed: f, t } = ctx, w = (f.week || [])[0] || {};
  if (intent === 'score') { if (w.none || w.rank == null) return t('noscore'); return `${t('rank', { r: w.rank, n: w.of, g: ctx.group || '' })} · ${t('myscore')} ${n1(w.avg)}`; }
  if (intent === 'pay') return t('askpay');
  if (intent === 'shift') { const d = (f.days || {})[ctx.today || '']; if (d && d[0] === 'O') return t('off'); if (d && (d[0] === 'L' || d[0] === 'U')) return t('onleave'); return f.shift ? `${t('shift', { s: esc(f.shift) })}${f.time ? ` · ${f.time[0]}–${f.time[1]}` : ''}` : t('noshift'); }
  if (intent === 'top') { const s = f.stars && f.stars.d; if (!s || !s.top || !s.top.length) return t('starsnone'); return s.top.map((r, i) => `${i + 1}. ${r[5] ? t('you') : esc(r[0])} — ${n1(r[1])} ${t('points')}`).join(' · '); }
  if (intent === 'warn') { const n = (f.warnings || []).length; return n ? t('warnof', { n, t: 3 }) : t('nowarn'); }
  if (intent === 'leave') return t('askleavex');
  if (intent === 'hello') return `${t('hi', { n: ctx.name || '' })} ${t('askhey')}`;
  if (intent === 'thanks') return t('askthanks');
  return t('askno');
}
export const look = q => Object.keys(HIT).find(k => HIT[k].test(q)) || '';

function bubble(q, a) {
  const d = document.createElement('div'); d.className = 'askqa';
  d.innerHTML = `<p class="askq">${esc(q)}</p><p class="aska">${esc(a)}</p>`;
  box.append(d); box.scrollTop = box.scrollHeight;
}
function reply(q) {
  const intent = look(q), a = said(intent || 'none');
  bubble(q, a);
  const e = dlg.querySelector('.aske'); if (e) { e.innerHTML = EMO[intent === 'top' ? 'trophy' : intent === 'warn' ? 'bang' : intent === 'pay' ? 'coin' : intent === 'score' ? 'star' : intent === 'shift' ? 'sun' : intent === 'leave' ? 'note' : intent === 'thanks' ? 'heart' : 'laugh']; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); }
  asked++;
}

function build() {
  const { l, t } = ctx;
  dlg = document.getElementById('askpal');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'askpal'; document.body.append(dlg); }
  dlg.innerHTML = `<div class="askin"><header><span class="aske">${EMO.laugh}</span><b>${esc(t('askh'))}</b><button type="button" class="askx" data-a="close" aria-label="${esc(t('close'))}">✕</button></header>
  <div class="asklog" role="log" aria-live="polite"></div>
  <div class="askchips">${CHIPS.map(k => `<button type="button" data-a="ask" data-q="${esc(t('ask_' + k))}">${esc(t('ask_' + k))}</button>`).join('')}</div>
  <div class="askrow"><input class="askinp" type="text" inputmode="text" autocomplete="off" placeholder="${esc(t('askph'))}" aria-label="${esc(t('askph'))}"><button type="button" class="askgo" data-a="send">${esc(t('asksend'))}</button></div></div>`;
  box = dlg.querySelector('.asklog');
  dlg.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) { if (e.target === dlg) dlg.close(); return; } if (b.dataset.a === 'close') return dlg.close(); const inp = dlg.querySelector('.askinp'); if (b.dataset.a === 'ask') return reply(b.dataset.q); const q = (inp.value || '').trim(); if (!q) return; inp.value = ''; reply(q); };
  dlg.querySelector('.askinp').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); dlg.querySelector('.askgo').click(); } });
  dlg.addEventListener('close', () => { const i = dlg.querySelector('.askinp'); if (i) i.blur(); });
  box.innerHTML = `<p class="aska">${esc(t('askhi'))}</p>`;
}

// o: { l: language, t: the words of the staff app, name, feed, group, today }
export function askOpen(o) {
  ctx = o; asked = 0; build();
  if (!dlg.open) { dlg.showModal(); setTimeout(() => { const i = dlg.querySelector('.askinp'); if (i) i.focus(); }, 60); }
}
export const askClose = () => dlg && dlg.open && dlg.close();
