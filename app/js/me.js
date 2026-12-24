// The staff app. It shows one person's own record and updates the moment the owner changes anything.
import * as C from './core.js';
import { tr, LANGS, LOCALE } from './lang.js';
import { rulesOf } from './rules.js';
import { letterHTML, clock } from './letter.js';

export const me = { feed: null, notices: [], policy: null, replies: [], send: null, preview: false, live: true };
const S = { view: 'home', back: 'home', month: 0, form: null, note: null, lang: 0, ink: [], seen: null };
let root, onExit = null, esc, toast, ic;
try { S.lang = Math.max(0, LANGS.findIndex(l => l[0] === localStorage.getItem('staff-lang'))); } catch {}
const t = (k, v) => tr(S.lang, k, v), art = n => `art/${n}.webp`, today = () => C.iso(new Date());
const inr = n => (n < 0 ? '−₹' : '₹') + Math.abs(Math.round(n || 0)).toLocaleString('en-IN'), n1 = n => (Math.round((n || 0) * 10) / 10).toLocaleString('en-IN');
const dt = (d, o = { day: 'numeric', month: 'short' }) => (typeof d === 'number' ? new Date(d) : C.toDate(d)).toLocaleDateString(LOCALE[S.lang], o), mon = m => dt(m + '-01', { month: 'long' });
const my = (kind, ref) => me.replies.filter(r => r.kind === kind && (ref === undefined || r.ref === ref)).sort((a, b) => b.ts - a.ts);
const TEAM = { packer: ['team-packer', '#dd2908'], putaway: ['team-putaway', '#0420af'], si: ['team-si', '#ec1751'], other: ['team-other', '#097d70'] };
const DOCNAME = { aadhaar: 'Aadhaar', pan: 'PAN', photos: '2 passport photos', bank: 'Bank passbook or cheque', address: 'Address proof', education: 'Education certificates', relieving: 'Relieving letter, last payslip', uan: 'UAN, ESI number', police: 'Police verification' };

/* Messages are the owner's notices plus things that happened to this person. */
function messages() {
  const f = me.feed, L = me.notices.filter(n => C.noticeFor(n, f)).map(n => ({ id: n.id, ts: n.ts, title: n.title, body: n.body, hot: n.urgent, art: n.art || 'megaphone', read: my('read', n.id)[0] }));
  const ev = (id, ts, title, body, a, go) => ts && L.push({ id, ts, title, body, art: a, go, read: my('read', id)[0] });
  if (f.letter) ev('ev-letter-' + f.letter.id, f.letter.sentAt, t('letter'), t('doletter'), 'letter', 'letter');
  if (me.policy && me.policy.at) ev('ev-rules-' + me.policy.v, me.policy.at, t('rules'), t('dorules'), 'clipboard', 'rules');
  for (const m in f.months) if (f.months[m].final) { ev(`ev-pay-${m}`, C.toDate(C.addMonths(m, 1) + '-01').getTime(), t('evsal', { m: mon(m) }), inr((f.months[m].pay || {}).net), 'crate', 'pay'); if (f.months[m].paid) ev(`ev-paid-${m}`, f.months[m].paid, t('paidon', { d: dt(f.months[m].paid) }), inr((f.months[m].pay || {}).net), 'crate', 'pay'); }
  for (const w of f.warnings) ev('ev-warn-' + w.id, C.toDate(w.date).getTime() + 1, t('dowarn'), `${w.type}. ${w.note}`, 'bell', 'warns');
  for (const q of my('request')) if (q.status) ev('ev-req-' + q.id, q.answeredAt || q.ts, `${t('evreq')}: ${t(q.status === 'yes' ? 'yes' : 'no')}`, q.answer || C.reqLine(q), 'calendar', 'ask');
  return L.sort((a, b) => b.ts - a.ts);
}
const todos = () => { const f = me.feed, L = []; if (f.letter && !f.letter.done && !my('letter', f.letter.id)[0]) L.push(['letter', t('doletter'), 'letter']); if (me.policy && me.policy.v && !my('rules', 'v' + me.policy.v)[0]) L.push(['clipboard', t('dorules'), 'rules']);
  for (const w of f.warnings) if (!my('read', 'ev-warn-' + w.id)[0]) { L.push(['bell', t('dowarn'), 'warns']); break; } const n = C.DOCS.filter(d => d.must && !f.docs[d.id]).length; if (n && f.letter) L.push(['letter', t('dodocs', { n }), 'papers']); return L; };

/* ---------- screens ---------- */
const bar = (v, m) => `<div class="mbar"><i class="${v / m >= 0.85 ? 'good' : v / m >= 0.65 ? 'watch' : 'fix'}" style="width:${m ? Math.max(3, (v / m) * 100) : 0}%"></i></div>`;
const head = (title, a) => `<header class="msub"><button data-m="back" aria-label="${t('back')}">${ic('back')}</button><h1>${esc(title)}</h1>${a ? `<img src="${art(a)}" alt="">` : ''}</header>`;
const board = (w, key) => (w && !w.none && w.top && w.top.length ? `<section><h2>${t(key)}</h2><div class="mboard">${w.top.map((x, i) => `<div${x[2] ? ' class="me"' : ''}><img src="${art('m' + (i + 1))}" alt="${i + 1}"><b>${x[2] ? t('you') : esc(x[0])}</b><span>${n1(x[1])}</span></div>`).join('')}</div></section>` : '');
const X = {
  home() {
    const f = me.feed, m = f.months[C.monthOf(today())] || {}, s = m.score, [img, col] = TEAM[f.team] || TEAM.other, d = f.days[today()], td = todos(), first = f.name.split(' ')[0], ranked = f.team !== 'other';
    const line = !s ? t('start', { n: first }) : s.wins && s.amount ? t('win', { a: inr(s.amount) }) : s.gap > 0 ? t('gap', { x: n1(s.gap), a: inr(s.prize) }) : t('hi', { n: first });
    const offToday = (d && d[0] === 'O') || (!d && f.off === new Date().getDay()), msg = messages().find(x => !x.read && !x.go), lastS = Object.entries(f.days).filter(x => x[1][1] != null).sort((a, b) => b[0].localeCompare(a[0]))[0];
    return `<div class="mhero t-${esc(f.team)}" style="--c:${col}"><div class="mtop"><span>${esc(f.store)}</span><button data-m="lang">${LANGS[S.lang][1]}</button></div><h1>${line}</h1><p>${s ? t('rank', { r: s.rank, n: s.of, g: `${t(s.group[0])}, ${esc(s.group[1])}` }) : ranked ? t('noscore') : esc(f.job)}</p><img src="${art(img)}" alt=""></div>
    <div class="mday"><img src="${art('calendar')}" alt=""><div><h2>${offToday ? t('off') : d && d[0] === 'L' ? t('onleave') : t('shift', { s: esc(f.shift) })}</h2><p>${offToday || (d && d[0] === 'L') ? '' : `${clock(f.time[0])} – ${clock(f.time[1])}<br>`}${f.off != null ? t('offday', { d: new Date(2024, 0, 7 + f.off).toLocaleDateString(LOCALE[S.lang], { weekday: 'long' }) }) : t('byroster')}</p></div></div>
    ${td.length ? `<section><h2>${t('todo')}</h2>${td.map(x => `<button class="mdo" data-m="go" data-v="${x[2]}"><img src="${art(x[0])}" alt=""><b>${x[1]}</b>${ic('next')}</button>`).join('')}</section>` : ''}
    ${msg ? `<section><button class="mmsg${msg.hot ? ' hot' : ''}" data-m="note" data-id="${esc(msg.id)}"><img src="${art(msg.art)}" alt=""><span><small>${msg.hot ? t('urgent') : t('neu')}</small><b>${esc(msg.title)}</b><span>${esc(msg.body).slice(0, 110)}</span></span></button></section>` : ''}
    ${m.pay && m.pay.rate ? `<button class="mmoney" data-m="go" data-v="pay"><img src="${art('crate')}" alt=""><span><small>${t('sofar', { m: mon(C.monthOf(today())) })}</small><b>${inr(m.pay.net)}</b></span>${ic('next')}</button>` : ''}
    ${lastS ? `<section><h2>${t('lastshifts')}</h2>${strip(f)}</section>` : ''}${board(f.week[0], 'board') || board(f.week[1], 'boardlast')}${me.install && me.install.can() ? `<button class="mbtn ghost" data-m="install">${t('inst')}</button>` : ''}`;
  },
  score() {
    const f = me.feed, ms = Object.keys(f.months).sort().reverse(), m = ms[S.month] || ms[0], s = f.months[m].score, tip = { 'Low defects': 'tipd', 'Low shift defects': 'tipd', 'Right bin': 'tipd', 'IPP speed': 'tips', 'Orders packed': 'tips' };
    const low = s && s.parts && [...s.parts].sort((a, b) => a[1] - a[2] - (b[1] - b[2]))[0];
    return `<div class="mtab">${ms.map((x, i) => `<button data-m="month" data-v="${i}" aria-pressed="${i === S.month}">${t(i ? 'lastm' : 'thism')}</button>`).join('')}</div>
    ${s ? `<div class="mbig"><img src="${art(s.wins ? 'medal' : 'crown')}" alt=""><div><small>${t('myscore')}</small><strong>${n1(s.avg)}</strong><p>${t('rank', { r: s.rank, n: s.of, g: t(s.group[0]) })}</p>${s.wins && s.amount ? `<b class="good">${inr(s.amount)}</b>` : ''}</div></div>
    <section>${s.parts.map(p => `<div class="mpart"><div><b>${t(p[0])}</b><span>${n1(p[1])} / ${p[2]}</span></div>${bar(p[1], p[2])}</div>`).join('')}</section>
    ${low && low[2] - low[1] >= 1 ? `<div class="mtip"><b>${t('gain')}: ${t(low[0])}</b><p>${t(tip[low[0]] || 'tipt')}</p></div>` : ''}<section><h2>${t('lastshifts')}</h2>${strip(f)}</section>` : `<div class="mempty"><img src="${art('trophy')}" alt=""><p>${t('noscore')}</p></div>`}
    ${board(f.week[S.month], S.month ? 'boardlast' : 'board')}
    <section><h2>${t('how')}</h2><img class="mwide" src="${art('money')}" alt=""><p>${t('howx', { a: f.rules.incentive.map(inr).join(', '), p: f.rules.minScore, s: f.rules.minShifts })}</p></section>`;
  },
  pay() {
    const f = me.feed, ms = Object.keys(f.months).sort().reverse(), m = ms[S.month] || ms[0], x = f.months[m], p = x.pay, dim = C.daysIn(m), lead = (C.toDate(m + '-01').getDay() + 6) % 7, a = p && p.at;
    const row = (k, v, c = '') => (v ? `<tr class="${c}"><td>${k}</td><td>${inr(v)}</td></tr>` : '');
    return `<div class="mtab">${ms.map((q, i) => `<button data-m="month" data-v="${i}" aria-pressed="${i === S.month}">${t(i ? 'lastm' : 'thism')}</button>`).join('')}</div>
    ${p && p.rate ? `<div class="mbig pay"><img src="${art('crate')}" alt=""><div><small>${t(x.final ? 'final' : 'sofar', { m: mon(m) })}</small><strong>${inr(p.net)}</strong><p>${x.paid ? `<b class="good">${t('paidon', { d: dt(x.paid) })}</b>` : t('payby', { d: S.lang ? f.rules.payDay : C.ordinal(f.rules.payDay) })}</p></div></div>
    <table>${row(t('basic'), p.base + p.cut)}${row(t('cut'), -p.cut)}${row(t('ot'), p.ot)}${row(t('incentive'), p.incentive, 'hi')}${row('PF', -p.pf)}${row('ESI', -p.esi)}${row(t('pt'), -p.pt)}${row(t('advance'), -p.advance)}<tr class="tot"><td>${t('topay')}</td><td>${inr(p.net)}</td></tr></table>
    <p class="mmut">${x.final ? '' : t('notfinal') + ' '}${t('onlyyou')}</p>` : `<div class="mempty"><img src="${art('crate')}" alt=""><p>${t('notfinal')}</p></div>`}
    <section><h2>${t('attend')}</h2><div class="mcal">${'<i></i>'.repeat(lead)}${Array.from({ length: dim }, (_, i) => { const d = `${m}-${String(i + 1).padStart(2, '0')}`, k = (f.days[d] || [''])[0]; return `<span class="${k}${d === today() ? ' now' : ''}" title="${k ? t(k) : ''}">${i + 1}</span>`; }).join('')}</div>
    <div class="mkey">${['P', 'H', 'A', 'L', 'O'].filter(k => a && a[k]).map(k => `<span><i class="${k}"></i>${t(k)} ${a[k]}</span>`).join('')}</div><button class="mbtn ghost" data-m="ask" data-v="correction">${t('wrong')}</button></section>`;
  },
  msgs() { const L = messages(); return `<h1 class="mt">${t('msgs')}</h1>${L.length ? L.map(x => `<button class="mmsg${x.read ? ' old' : ''}${x.hot ? ' hot' : ''}" data-m="note" data-id="${esc(x.id)}"><img src="${art(x.art)}" alt=""><span><small>${x.read ? '' : (x.hot ? t('urgent') : t('neu')) + ', '}${dt(x.ts)}</small><b>${esc(x.title)}</b><span>${esc(x.body).slice(0, 140)}</span></span></button>`).join('') : `<div class="mempty"><img src="${art('megaphone')}" alt=""><h2>${t('nomsg')}</h2><p>${t('nomsgx')}</p></div>`}`; },
  note() { const x = messages().find(q => q.id === S.note); return `${head(t('msgs'), x ? x.art : '')}${x ? `<article class="mart"><small>${x.hot ? t('urgent') + ', ' : ''}${dt(x.ts, { day: 'numeric', month: 'long' })}</small><h2>${esc(x.title)}</h2><p>${esc(x.body).replace(/\n/g, '<br>')}</p>${x.go ? `<button class="mbtn" data-m="go" data-v="${x.go}">${t('open')}</button>` : ''}${x.read ? '' : `<button class="mbtn${x.go ? ' ghost' : ''}" data-m="read" data-id="${esc(x.id)}">${t('gotit')}</button>`}</article>` : ''}`; },
  more() {
    const f = me.feed, w = f.warnings.length, L = [['letter', 'letter', f.letter ? (f.letter.done || my('letter', f.letter.id)[0] ? '✓' : t('neu')) : ''], ['clipboard', 'rules', me.policy && me.policy.v && !my('rules', 'v' + me.policy.v)[0] ? t('neu') : ''], ['calendar', 'ask', ''], ['bell', 'warns', w ? `${w}/${f.rules.warnLimit}` : ''], ['letter', 'papers', `${C.DOCS.filter(d => f.docs[d.id]).length}/${C.DOCS.length}`]];
    return `<h1 class="mt">${esc(f.name)}</h1><p class="mmut">${esc(f.job)}, ${esc(f.store)}</p><div class="mgrid">${L.map(x => `<button data-m="go" data-v="${x[1]}"><img src="${art(x[0])}" alt=""><b>${t(x[1])}</b>${x[2] ? `<small>${x[2]}</small>` : ''}</button>`).join('')}<button data-m="lang"><img src="${art('megaphone')}" alt=""><b>${t('lang')}</b><small>${LANGS[S.lang][1]}</small></button></div>${me.push ? `<button class="mbtn ghost" data-m="push">${t('enotify')}</button>` : ''}${me.install && me.install.can() ? `<button class="mbtn ghost" data-m="install">${t('inst')}</button>` : ''}<p class="mmut"><img class="mlock" src="${art('lock')}" alt="">${t('onlyyou')}</p>${me.logout ? `<button class="mbtn ghost" data-m="logout">${t('logout')}</button>` : ''}`;
  },
  letter() {
    const L = me.feed.letter; if (!L) return `${head(t('letter'))}<div class="mempty"><img src="${art('letter')}" alt=""><h2>${t('noletter')}</h2></div>`;
    const r = my('letter', L.id)[0], when = r ? dt(r.ts, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    return `${head(t('letter'), 'letter')}${r ? `<div class="mok">${ic('ok')}${t('accepted', { d: when })}</div>` : S.lang ? `<p class="mtip">${t('english')}</p>` : ''}<div class="mletter" lang="en">${letterHTML(L.fields, esc, r ? { ...r.data, when: new Date(r.ts).toLocaleString('en-IN', { dateStyle: 'long', timeStyle: 'short' }) } : null)}</div>
    ${r ? '' : `<section class="msign"><label>${t('typename')}<input id="m-name" autocomplete="name" value="${esc(S.name || '')}"></label><div class="mpadt"><span>${t('signhere')}</span><button data-m="wipe">${t('clear')}</button></div><svg id="m-pad" viewBox="0 0 300 110" role="img" aria-label="${t('signhere')}"><path d="${path()}"/></svg><label class="mtick"><input type="checkbox" id="m-ok"${S.tick ? ' checked' : ''}><span>${t('iread')}</span></label><p class="merr" id="m-err" role="alert"></p><button class="mbtn" data-m="accept">${t('accept')}</button></section>`}`;
  },
  rules() {
    const p = me.policy || {}, r = p.v && my('rules', 'v' + p.v)[0];
    return `${head(t('rules'))}<img class="mwide" src="${art('cards')}" alt="${t('three')}"><p class="mlead">${t('three')}</p>${rulesOf(p, S.lang).map(x => `<article class="mrule${x.wide ? ' wide' : ''}"><img src="${art(x.art)}" alt=""><div><h2>${esc(x.title)}</h2><p>${esc(x.text)}</p>${x.end ? `<small class="fix">${t('canend')}</small>` : x.warn ? `<small class="watch">${t('iswarn')}</small>` : ''}</div></article>`).join('')}
    <section>${!p.v ? '' : r ? `<div class="mok">${ic('ok')}${t('agreed', { d: dt(r.ts, { day: 'numeric', month: 'long' }) })}</div>` : `<button class="mbtn" data-m="agree">${t('agree')}</button>`}</section>`;
  },
  ask() {
    const f = me.feed, L = my('request'), k = S.form;
    const F = { leave: ['from', 'to', 'text'], advance: ['amount', 'text'], correction: ['from', 'text'], other: ['text'] }, N = { leave: 'askleave', advance: 'askadv', correction: 'askfix', other: 'askother' }, lab = { from: k === 'correction' ? 'which' : 'from', to: 'to', amount: 'amount', text: 'reason' };
    return `${head(t('ask'), 'calendar')}<p class="mlead">${t('leaveleft', { n: Math.max(0, f.leave.of - f.leave.used), t: f.leave.of })}</p>${k ? `<section class="mform"><h2>${t(N[k])}</h2>${F[k].map(x => `<label>${t(lab[x])}${x === 'text' ? `<textarea id="q-text" maxlength="400"></textarea>` : `<input id="q-${x}" ${x === 'amount' ? 'inputmode="numeric"' : 'type="date"'}${x !== 'amount' && k === 'correction' ? ` max="${today()}"` : ''}>`}</label>`).join('')}<p class="merr" id="m-err" role="alert"></p><button class="mbtn" data-m="sendreq">${t('send')}</button><button class="mbtn ghost" data-m="noform">${t('cancel')}</button></section>` : `<div class="mchips">${Object.keys(N).map(x => `<button data-m="ask" data-v="${x}">${t(N[x])}</button>`).join('')}</div>`}
    ${L.map(q => `<div class="mreq"><div><b>${t({ leave: 'leave', advance: 'askadv', correction: 'askfix', other: 'askother' }[q.data.type])}</b><span class="${q.status === 'yes' ? 'good' : q.status ? 'fix' : 'watch'}">${t(q.status || 'waiting')}${q.status === 'yes' && q.data.paid === false ? `, ${t('unpaid')}` : ''}</span></div><p>${esc(C.reqLine(q))}</p>${q.answer ? `<p class="mans">${esc(q.answer)}</p>` : ''}</div>`).join('')}`;
  },
  warns() { const f = me.feed, W = f.warnings; return `${head(t('warns'), 'bell')}${W.length ? `<p class="mlead">${t('warnof', { n: W.length, t: f.rules.warnLimit })}</p><img class="mwide" src="${art('cards')}" alt="${t('three')}">${W.map((w, i) => { const r = my('side', w.id)[0]; return `<div class="mreq"><div><b>${i + 1}. ${esc(w.type)}</b><span>${dt(w.date)}</span></div>${w.note ? `<p>${esc(w.note)}</p>` : ''}${r ? `<p class="mans">${esc(t('sidesent', { x: r.data.text }))}</p>` : S.form === w.id ? `<div class="mform"><label>${t('side')}<textarea id="q-text" maxlength="400"></textarea></label><p class="merr" id="m-err" role="alert"></p><button class="mbtn" data-m="sendside" data-id="${esc(w.id)}">${t('send')}</button></div>` : `<button class="mbtn ghost" data-m="ask" data-v="${esc(w.id)}">${t('side')}</button>`}</div>`; }).join('')}` : `<div class="mempty"><img src="${art('team-other')}" alt=""><h2>${t('nowarn')}</h2></div>`}`; },
  papers() { const d = me.feed.docs; return `${head(t('papers'), 'letter')}<p class="mlead">${t('papersx')}</p>${C.DOCS.map(x => `<div class="mpaper"><span class="${d[x.id] ? 'good' : ''}">${d[x.id] ? ic('ok') : ''}</span><b>${DOCNAME[x.id]}</b><small class="${d[x.id] ? 'good' : x.must ? 'fix' : ''}">${t(d[x.id] ? 'given' : x.must ? 'needed' : 'ifany')}</small></div>`).join('')}`; },
  lang() { return `${head(t('lang'), 'megaphone')}${LANGS.map((l, i) => `<button class="mlang" data-m="setlang" data-v="${i}" aria-pressed="${i === S.lang}">${l[1]}${i === S.lang ? ic('ok') : ''}</button>`).join('')}`; },
};
function strip(f) { const L = Object.entries(f.days).filter(x => x[1][1] != null).sort((a, b) => a[0].localeCompare(b[0])).slice(-10); return L.length ? `<div class="mstrip">${L.map(([d, x]) => `<div><i class="${x[1] >= 85 ? 'good' : x[1] >= f.rules.minScore ? 'watch' : 'fix'}" style="height:${Math.max(6, x[1])}%"></i><b>${Math.round(x[1])}</b><span>${dt(d, { day: 'numeric' })}</span></div>`).join('')}</div>` : `<p class="mmut">${t('noscore')}</p>`; }
const path = () => S.ink.map(s => 'M' + s.map(p => p.join(' ')).join('L')).join('');

/* ---------- drawing and actions ---------- */
const TABS = [['home', 'today'], ['score', 'report'], ['pay', 'money'], ['msgs', 'send'], ['more', 'more']];
export function drawMe() {
  if (!root) return; const f = me.feed;
  if (!f) { root.innerHTML = `<div class="mempty big"><img src="${art('team-other')}" alt=""><p>${t('noscore')}</p></div>`; return; }
  const keep = document.activeElement && root.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName) ? [document.activeElement.id, document.activeElement.value] : null;
  if (keep && ['ask', 'warns', 'letter'].includes(S.view)) { S.stale = true; return; }
  const tabs = TABS.filter(x => f.team !== 'other' || x[0] !== 'score'), un = messages().filter(x => !x.read).length, tab = TABS.some(x => x[0] === S.view) ? S.view : S.view === 'note' ? 'msgs' : 'more';
  root.lang = LANGS[S.lang][0];
  root.innerHTML = `${me.preview ? `<div class="mprev"><span>${esc(me.previewText || '')}</span><button data-m="exit">${t('back')}</button></div>` : ''}<main class="mview v-${S.view}">${(X[S.view] || X.home)()}</main><nav class="mnav">${tabs.map(([v, i]) => `<button data-m="go" data-v="${v}"${v === tab ? ' aria-current="page"' : ''}>${ic(i)}<span>${t(v)}</span>${v === 'msgs' && un ? `<i>${un}</i>` : ''}</button>`).join('')}</nav>`;
}
// Called when new data arrives, so a message from the owner is noticed at once.
export function refreshMe() {
  if (!root || !me.feed) return drawMe();
  const ids = messages().map(x => x.id), key = JSON.stringify([me.feed, me.policy && me.policy.v]);
  if (S.seen) { const fresh = messages().find(x => !S.seen.has(x.id)); if (fresh) { toast(`${t('newmsg')}: ${fresh.title}`); try { navigator.vibrate && navigator.vibrate(120); } catch {} } else if (S.key !== key) toast(t('updated')); }
  S.seen = new Set(ids); S.key = key; drawMe();
}
const go = v => { if (!['note'].includes(v)) S.back = TABS.some(x => x[0] === S.view) ? S.view : S.back; S.view = v; S.form = null; S.month = ['score', 'pay'].includes(v) ? S.month : 0; drawMe(); scrollTo(0, 0); };
const err = m => { const e = root.querySelector('#m-err'); if (e) e.textContent = m; };
async function send(kind, ref, data, ok) { if (await me.send(kind, ref, data)) { if (ok) toast(ok); return true; } return false; }
const ACT = {
  go: e => go(e.dataset.v), back: () => go(S.view === 'note' ? 'msgs' : S.back === S.view ? 'home' : S.back || 'home'), exit: () => onExit && onExit(), lang: () => go('lang'), month: e => { S.month = Number(e.dataset.v); drawMe(); },
  setlang: e => { S.lang = Number(e.dataset.v); try { localStorage.setItem('staff-lang', LANGS[S.lang][0]); } catch {} go('home'); }, note: e => { S.note = e.dataset.id; go('note'); }, read: async e => { if (await send('read', e.dataset.id, {})) go('msgs'); },
  ask: e => { if (S.view === 'pay') go('ask'); S.form = e.dataset.v; drawMe(); }, noform: () => { S.form = null; drawMe(); }, wipe: () => { S.ink = []; root.querySelector('#m-pad path').setAttribute('d', ''); }, push: () => me.push && me.push(), install: () => me.install.go(), logout: () => me.logout && me.logout(),
  agree: () => send('rules', 'v' + me.policy.v, {}, '✓'),
  accept: async () => { const name = root.querySelector('#m-name').value.trim(), L = me.feed.letter; if (name.length < 3 || S.ink.flat().length < 8 || !root.querySelector('#m-ok').checked) return err(t('needall')); const d = path().slice(0, 9000); if (document.activeElement) document.activeElement.blur(); if (await send('letter', L.id, { name, sign: d }, '✓')) { S.ink = []; scrollTo(0, 0); drawMe(); } },
  sendreq: async () => { const k = S.form, v = id => { const e = root.querySelector('#q-' + id); return e ? e.value.trim() : ''; }, d = { type: k, text: v('text') }; if (k === 'leave') { d.from = v('from'); d.to = v('to') || d.from; } if (k === 'correction') d.from = v('from'); if (k === 'advance') d.amount = C.num(v('amount')); if (!d.text || (k !== 'advance' && k !== 'other' && !d.from) || (k === 'advance' && !(d.amount > 0)) || (d.to && d.to < d.from)) return err(t('fill')); if (document.activeElement) document.activeElement.blur(); if (await send('request', '', d, t('sent'))) { S.form = null; drawMe(); } },
  sendside: async e => { const x = root.querySelector('#q-text').value.trim(); if (!x) return err(t('fill')); if (document.activeElement) document.activeElement.blur(); if (await send('side', e.dataset.id, { text: x }, '✓')) { S.form = null; drawMe(); } },
};
export function openMe(el, tools) {
  root = el; ({ esc, toast, ic } = tools); onExit = tools.exit; Object.assign(S, { view: tools.view || 'home', seen: null, key: null, form: null, ink: [], month: 0 });
  if (!el.dataset.on) {
    el.dataset.on = 1;
    el.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b && ACT[b.dataset.m]) ACT[b.dataset.m](b); });
    el.addEventListener('input', e => { if (e.target.id === 'm-name') S.name = e.target.value; if (e.target.id === 'm-ok') S.tick = e.target.checked; });
    el.addEventListener('focusout', () => setTimeout(() => { if (S.stale && !root.contains(document.activeElement)) { S.stale = false; if (!root.querySelector('#q-text') || !root.querySelector('#q-text').value) drawMe(); } }, 80));
    let pen = false; const at = e => { const p = root.querySelector('#m-pad'), r = p.getBoundingClientRect(); return [Math.round(((e.clientX - r.left) / r.width) * 3000) / 10, Math.round(((e.clientY - r.top) / r.height) * 1100) / 10]; };
    el.addEventListener('pointerdown', e => { if (e.target.closest('#m-pad')) { pen = true; S.ink.push([at(e)]); e.preventDefault(); } });
    addEventListener('pointermove', e => { if (pen && root.querySelector('#m-pad')) { S.ink[S.ink.length - 1].push(at(e)); root.querySelector('#m-pad path').setAttribute('d', path()); } }); addEventListener('pointerup', () => (pen = false)); addEventListener('pointercancel', () => (pen = false));
  }
  drawMe(); S.seen = me.feed ? new Set(messages().map(x => x.id)) : null; S.key = me.feed ? JSON.stringify([me.feed, me.policy && me.policy.v]) : null;
}
