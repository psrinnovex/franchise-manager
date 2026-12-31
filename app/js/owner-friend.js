// Chinni and Rocky in the owner's app, for the main owner, the managers and the owners who only look: which lines of coach-words.js fit the screen (friend.js shows and says them).
// The screens put what they know in `tell` (ui.js) while they are drawn, so nothing is counted twice. Never an amount or a name of a person: others may hear it.
import { box } from './data.js';
import { V, A, ui, $, today, now, render, hooks, tell, toast, scope } from './ui.js';
import { fillPals } from './fest.js';
import { friend, palOf, yearAt, chooser, setTalk } from './friend.js';
import { alertShow } from './show.js';
import { fw } from './fest-words.js';
import { callName } from './voice.js';
import { langNow } from './speak.js';
import { openGo } from './alerts-view.js';
import { say } from './alert-text.js';
import { openCount } from './today.js';
import { talk as talkVoice, answerOwner, micOnOpen } from './palvoice.js';
import { wishAuto } from './wish.js';

const L = () => (box.view ? langNow() : 0);
// Until the owner chooses, the two take turns: one day Chinni, the next day Rocky.
const kind = () => palOf('') || (Math.floor(Date.parse(today()) / 864e5) % 2 ? 'girl' : 'boy');
const hello = () => { const h = now().getHours(); return h >= 22 || h < 5 ? 'onight' : h < 12 ? 'omorning' : h < 17 ? 'onoon' : 'oevening'; };
const KEYS = {
  report: 'report', store: 'goals', day: 'report', check: 'answer', compare: 'report', logs: 'report', checks: 'plan', staff: 'team', people: 'team', person: 'person', one: 'person', many: 'team', apps: 'team', bosses: 'team', support: 'team', came: 'team', attup: 'report', exits: 'person', leave: 'person', roster: 'plan', plan: 'plan',
  pays: 'salary', paidlist: 'salary', details: 'papers', letters: 'papers', letter: 'papers', licences: 'papers', biz: 'papers', files: 'papers', data: 'papers', policy: 'papers', noreport: 'papers', nonotice: 'papers', desk: 'answer', ticket: 'answer', requests: 'answer', alerts: 'answer', notices: 'write', festive: 'give',
  stores: 'goals', rules: 'goals', prizes: 'goals', goals: 'goals', auto: 'goals', tasks: 'plan', more: 'tools', account: 'tools',
};
// 'profit' and 'loss' are said only on the screens about money, and only for a final result.
const now1 = () => { const v = ui.view, x = tell[v]; if (x) return x; if (v === 'money' || v === 'cash') return { about: ui.moneyTab, tips: [ui.moneyTab === 'salary' ? 'salary' : ui.moneyTab === 'payout' ? 'bill' : 'money'] }; return { about: v === 'staff' ? ui.staffTab : ['person', 'one'].includes(v) ? ui.person : '', tips: [v === 'staff' && ui.staffTab === 'attend' ? 'plan' : KEYS[v] || 'tools'] }; };
const HERE = ['today', 'report', 'staff', 'money', 'more', 'account'];   // on these screens (the bar of the app) they stay and walk along it, on the others they come, say their line and go again
let micAsked = false;
function show() {
  const m = $('#view'), out = ['loading', 'error', 'locked', 'new'].includes(box.mode) || !box.D; if (document.body.classList.contains('staff')) return; if (out) return friend.stop();
  // The microphone is asked for as soon as the app is open, so a tap on the character only has to listen.
  if (!micAsked) { micAsked = true; micOnOpen({ l: L(), say: (text, ms) => { friend.quiet(); friend.bubble(text, ms); } }); } fillPals(m); const at = m.querySelector('[data-hero]');
  document.body.classList.toggle('hassave', !!m.querySelector('.save'));
  friend.show({ on: true, tips: [], ...now1(), view: `o-${ui.view}`, fun: 'ofun', hello: hello(), hero: at || !!m.querySelector('.hero'), visit: !HERE.includes(ui.view), kind: kind(), l: L(), name: box.me && !box.admin && !box.view ? callName(box.me.name) : '', year: yearAt(today()), off: () => { toast(fw(L(), box.view ? 'hida' : 'hid', { p: fw(L(), kind()) })); render(true); }, picked: () => render(true) });
  // The Happy New Year wish comes by itself on the evening of 31 December and on 1 January (wish.js).
  wishAuto({ date: today(), l: L(), kind: kind(), can: () => !document.querySelector('dialog[open]') && !document.hidden, onShut: () => render(true) });
  // News that comes while the app is open is brought by them, as in the staff app.
  const a = box.cloud && box.cloud.alerts; if (a && !a.came) a.came = r => { const e = document.activeElement; if (friend.away || document.hidden || document.querySelector('dialog[open]') || (e && /INPUT|TEXTAREA|SELECT/.test(e.tagName)) || document.body.classList.contains('staff')) return; alertShow({ kind: kind(), l: L(), name: box.me ? callName(box.me.name) : '', title: say(L(), r.kind, r.d)[0], hot: r.hot, open: () => { a.read(r.id); openGo(r.go); } }); };
}
hooks.drawn = show; hooks.saved = () => friend.drop('saved');
// A tap on the character makes it listen: yesterday's orders, the highest IPP, what to fix today (palvoice.js).
// The context of the voice chat at this moment: the stores and days that are open, the language and the character.
const voiceCtx = () => { const D = box.D; if (!D || box.mode === 'loading' || box.mode === 'error' || box.mode === 'locked' || box.mode === 'new' || friend.away) return null; const k = kind(), l = L(); return { l, kind: k, ui: { say: (text, ms) => friend.bubble(text, ms), emote: n => friend.emote(n), quiet: () => friend.quiet(), listen: on => friend.listen(on), voice: (text, l) => friend.voice(text, l) }, answer: (q, lg) => answerOwner({ D, stores: scope(), today: today(), open: openCount, kind: k }, q, lg) }; };
setTalk(() => { const o = voiceCtx(); return o ? talkVoice(o) : false; });
A.pal = el => { friend.choose(el.dataset.v); render(true); };
// Who comes along, for More and Account.
hooks.chooser = () => `<section class="sec"><h2 translate="no">${fw(L(), 'with')}</h2><div style="margin-top:12px">${chooser(L(), kind(), 'data-do="pal"')}</div><p class="mut sm" translate="no" style="margin-top:8px">${fw(L(), 'withx')}</p></section>`;
