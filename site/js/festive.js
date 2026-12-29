// The New Year bonus in the Owner app: what Zepto pays for the night of 31 December (fest-zepto.js) stands ready, with room for a bonus of the owner's own.
// The owner sees it the way the staff will, sends it, and sees who opened it. It is a message (notices) with `fest` in it, see fest.js.
// One message goes to all stores. An owner of some stores, or stores in cities with different bonuses, send one message a store, held together by fest.g.
import { box, put, remove, newId } from './data.js';
import * as C from './core.js';
import { V, A, ui, esc, inr, ic, day, plural, form, close, confirm, save, toast, go, render, today, stores, empty } from './ui.js';
import { celebrate, isFest, palOf } from './fest.js';
import { ZNY, KINDS, kindOf, inCity } from './fest-zepto.js';
import { callName } from './voice.js';

const ppl = n => plural(n, 'person').replace('persons', 'people'), KIND = { night: 'Night bonus', slot: 'Flex slot bonus' };
const LINE = { nt: 'Log in after 9 PM on 31 December', s3: 'Complete 3 outbound slots', s5: 'Complete 5 outbound slots', d31: 'Work on 31 December', d1: 'Work on 1 January', both: 'Work on both days: extra', all: 'For everyone' }, OWN = ['d31', 'd1', 'both', 'all'];
export const festLines = n => n.fest.rows.map(r => `${r.w ? LINE[r.w] : r.t} ${inr(r.a)}`);
// The year that starts: from 10 December to 10 January. Outside those days the app does not offer it.
const yearOf = d => { const [y, m, dd] = d.split('-').map(Number); return m === 12 && dd >= 10 ? y + 1 : m === 1 && dd <= 10 ? y : 0; }, zepto = () => yearOf(today()) === ZNY.y && Date.now() < ZNY.to;
const mayFest = () => box.admin && !box.view;
const groups = () => { const G = new Map(); for (const n of box.D.notices) if (isFest(n)) { const g = n.fest.g || n.id; G.set(g, [...(G.get(g) || []), n]); } return [...G.entries()].map(([g, L]) => ({ g, L, n: L[0] })).filter(x => today() <= C.addDays(x.n.fest.until, 5)).sort((a, b) => b.n.ts - a.n.ts); };
const heads = L => [...new Map(L.flatMap(n => C.audience(box.D, n.to || {})).map(s => [s.id, s])).values()], opened = L => heads(L).filter(s => L.some(n => C.replyFor(box.D, s.id, 'read', n.id)));
export const festNote = () => { if (!mayFest()) return null; const G = groups()[0]; return G ? `${opened(G.L).length} of ${heads(G.L).length} opened` : yearOf(today()) ? 'Not sent yet' : null; };
export const festTile = () => { const t = festNote(); return t ? [['festive', 'trophy', 'y', 'New Year bonus', t]] : []; };
export function festToday() {
  const t = festNote(); if (!t || !stores().length) return ''; const G = groups()[0]; if (G && today() > G.n.fest.until) return '';
  return `<button class="ftd" data-do="nav" data-v="festive"><img src="art/fest-push.webp" alt="" width="132" height="66"><span><b>${G ? 'New Year bonus sent' : 'New Year bonus'}</b><small>${G ? t : 'Send it to your staff as a gift they open'}</small></span>${ic('next')}</button>`;
}

/* ---------- what is written, and who gets it ---------- */
// v: night and slot (Zepto's, on or off), d31, d1, both, all, text and amt (the owner's), note, until, storeId, team.
const fresh = () => ({ g: newId(), y: yearOf(today()), v: { night: zepto(), slot: zepto(), text: '', note: '', until: zepto() ? ZNY.until : `${yearOf(today())}-01-05`, storeId: ui.store === 'all' ? '' : ui.store, team: '' } });
const city = id => ((C.storeOf(box.D, id) || {}).letter || {}).city || '', ownRows = v => [...OWN.filter(w => v[w] > 0).map(w => ({ w, a: Math.round(v[w]) })), ...(v.text ? [{ w: '', t: v.text, a: Math.round(v.amt) }] : [])];
const rowsAt = (v, L) => [...KINDS.filter(k => v[k] && L.every(id => inCity(k, city(id)))).flatMap(k => ZNY[k].rows), ...ownRows(v)];
function targets(v) {
  const S = v.storeId ? [v.storeId] : stores().map(s => s.id), one = !box.only && !v.storeId && new Set(S.map(id => JSON.stringify(rowsAt(v, [id])))).size < 2;
  return (one ? [{ to: { storeId: '', team: v.team || '' }, rows: rowsAt(v, S) }] : S.map(id => ({ to: { storeId: id, team: v.team || '' }, rows: rowsAt(v, [id]) }))).filter(t => t.rows.length && C.audience(box.D, t.to).length);
}
const whoTo = to => [to.staffId ? (C.staffOf(box.D, to.staffId) || {}).name || 'One person' : to.storeId ? (C.storeOf(box.D, to.storeId) || {}).name : 'All stores', to.team ? C.TEAM_NAME[to.team] : ''].filter(Boolean).join(', ');
const row = r => `<div class="row"><span${r.w ? '' : ' translate="no"'}>${esc(r.w ? LINE[r.w] : r.t)}</span><b>${inr(r.a)}</b></div>`;
const list = (rows, note, n) => { const own = rows.filter(r => !kindOf(r.w)); return `${KINDS.map(k => [k, rows.filter(r => kindOf(r.w) === k)]).filter(x => x[1].length).map(([k, L]) => `<h3 style="margin-top:14px">${KIND[k]}, paid by Zepto</h3><div class="list">${L.map(row).join('')}</div>`).join('')}${own.length ? `<h3 style="margin-top:14px">Your own bonus, paid by you</h3><div class="list">${own.map(row).join('')}</div>${n ? `<p class="mut sm" style="margin-top:6px">At most ${inr(n * C.sum(own.map(r => r.a)))}, if all ${ppl(n)} get every amount.</p>` : ''}` : ''}${note ? `<p class="note" style="margin-top:12px" translate="no">${esc(note).replace(/\n/g, '<br>')}</p>` : ''}`; };
const made = (d, rows) => { const z = rows.some(r => kindOf(r.w)); return { title: `New Year ${d.y} bonus`, body: z ? 'Extra money on the night of 31 December. Tap to see how much.' : 'A gift is waiting for you in the app. Tap to open it.', urgent: false, art: 'gift', ts: Date.now(), fest: { k: 'ny', y: d.y, until: d.v.until, g: d.g, rows, note: d.v.note || '' } }; };
const idOf = (d, t) => `fest-${t.rows.some(r => kindOf(r.w)) ? 'z-' : ''}${d.g}${t.to.storeId ? `-${t.to.storeId}` : ''}`;

/* ---------- the page ---------- */
const FLEX = { title: 'Flex on 31 December and 1 January', body: 'Zepto takes no excess Flex deduction on 31 December and 1 January. Flex that is used because planned staff are missing or absent is still deducted.\n\n1. Keep inviting Flex associates.\n2. Plan them for the busy hours.\n3. Keep the planned staff on every shift.' };
const flexTo = () => [...new Map([...C.audience(box.D, { team: 'si' }), ...box.D.staff.filter(s => s.active !== false && (box.D.managers || {})[s.id])].filter(s => stores().some(x => x.id === s.storeId)).map(s => [s.id, s])).values()], flexSent = () => box.D.notices.some(n => /^flex-2027/.test(n.id));
const flexCard = () => { if (yearOf(today()) !== ZNY.y || today() > '2027-01-01') return ''; const n = flexTo().length, sent = flexSent(); return `<section class="card" style="margin-top:16px"><h2>Flex on these days</h2><p>Zepto takes <b>no excess Flex deduction</b> on 25 December, 31 December and 1 January. Flex that is used because planned staff are missing or absent is still deducted.</p><p class="mut" style="margin-top:6px">So keep inviting Flex associates, and keep the planned staff on every shift.</p>${sent ? '<p class="good b" style="margin-top:8px">Your shift incharges and managers have it</p>' : n ? `<div class="acts"><button class="btn" data-do="festflex">${ic('send')}Tell your shift incharges and managers</button></div>` : ''}</section>`; };
const posters = L => (L.length ? `<details class="acc" data-k="fposter"><summary><span>${L.length > 1 ? 'The Zepto posters' : 'The Zepto poster'}</span></summary>${L.map(k => `<img src="art/${ZNY[k].poster}.webp" alt="${KIND[k]}" loading="lazy" style="display:block;width:100%;max-width:460px;height:auto;border-radius:14px;margin-top:10px">`).join('')}</details>` : '');
V.festive = () => {
  const back = `<button class="link" data-do="nav" data-v="more">${ic('back')}More</button>`, wrap = (h, b) => `<div class="wrap"><section class="top">${back}${h}</section>${b}</div>`; if (!mayFest()) return wrap('<h1>New Year bonus</h1>', empty('Only for the owner', 'The owner sends the New Year bonus.'));
  const G = groups(), y = yearOf(today()); if (!ui.fest && !G.length && zepto() && stores().length) ui.fest = fresh(); const d = ui.fest, T = d ? targets(d.v) : [], all = heads(T), n = all.length, rows = T.length ? T[0].rows : [], kinds = KINDS.filter(k => T.some(t => t.rows.some(r => kindOf(r.w) === k)));
  const top = `<div class="pic"><div><h1>New Year bonus</h1><p class="mut" style="margin-top:6px">Chinni or Rocky brings it to each person as a gift.</p></div><img src="art/fest-push.webp" alt="" style="border-radius:16px"></div>`;
  const at = [...new Set((d && d.v.storeId ? [d.v.storeId] : stores().map(s => s.id)).map(city))], bank = kinds.length ? all.filter(s => C.idsLeft((box.D.ids || {})[s.id], s).includes('Bank')).length : 0;
  const place = !kinds.length ? '' : at.some(c => !c) ? 'The city of a store is not written yet, so look at the posters if yours is on them.' : `${kinds.length > 1 ? 'Both run' : 'It runs'} in ${at.join(' and ')}.`;
  const draft = !d ? '' : !T.length ? `<section class="card" style="margin-top:16px"><h2>Nobody would get this</h2><p class="mut">Choose another store or team, or add a bonus of your own.</p><div class="acts"><button class="btn main" data-do="festform">Change</button></div></section>` : `<section class="card" style="margin-top:16px"><h2>Ready to send</h2><p class="mut">To ${esc(T.map(t => whoTo(t.to)).join(' and '))}: ${ppl(n)}. Shown until ${day(d.v.until)}.${place ? ` ${esc(place)}` : ''}</p>${T.length > 1 && T.some(t => JSON.stringify(t.rows) !== JSON.stringify(rows)) ? T.map(t => `<h2 style="margin-top:16px">${esc(whoTo(t.to))}</h2>${list(t.rows, '', C.audience(box.D, t.to).length)}`).join('') : list(rows, d.v.note, n)}
    ${bank ? `<p class="note" style="margin-top:12px"><b>${ppl(bank)} without bank details in this app.</b> Zepto pays only with bank details and a signed SLA agreement.<br><button class="link" data-do="nav" data-v="details">See who</button></p>` : ''}<div class="acts"><button class="btn all" data-do="festlook">See it as your staff will</button><button class="btn main all" data-do="festsend">${ic('send')}Send to ${ppl(n)}</button><button class="btn line" data-do="festform">Change or add</button>${G.length || !zepto() ? '<button class="btn line" data-do="festdrop">Throw away</button>' : ''}</div>${posters(kinds)}</section>`;
  const sent = G.map(({ g, L, n: m }) => { const all = heads(L), got = opened(L), no = all.filter(s => !got.includes(s)); return `<section class="card" style="margin-top:16px"><h2>Sent ${day(C.iso(new Date(m.ts)))}</h2><p class="mut">To ${esc(L.map(x => whoTo(x.to || {})).join(' and '))}. Shown until ${day(m.fest.until)}.</p><p class="${no.length ? 'watch' : 'good'} b" style="margin-top:8px">${got.length} of ${all.length} opened</p>${no.length ? `<details class="acc" data-k="f${esc(g)}"><summary><span>Not opened yet</span></summary><p>${no.map(s => esc(s.name)).join(', ')}</p></details>` : ''}${list(m.fest.rows, m.fest.note, all.length)}<div class="acts"><button class="btn" data-do="festlook" data-g="${esc(g)}">See it</button><button class="btn" data-do="festform" data-g="${esc(g)}">Change</button><button class="btn line" data-do="festdel" data-g="${esc(g)}">Take it back</button></div></section>`; }).join('');
  return wrap(top, `${draft}${!d && y ? `<div class="acts"><button class="btn main all" data-do="festnew">${ic('plus')}${G.length ? 'Send another one' : 'Write the bonus'}</button></div>` : ''}${sent}${flexCard()}${!d && !y && !G.length ? empty('Not the season', 'You can send the New Year bonus from 10 December to 10 January.') : ''}
  <p class="mut sm" style="margin-top:18px">Zepto pays its bonus directly to your staff. A bonus of your own is paid by you: once you know who worked, add it on the Salary page with ${box.D.cfg.cuts ? 'Bonus or cut' : 'Bonus or advance'}. This page only tells them.</p>`);
};
A.festnew = () => { ui.fest = fresh(); if (zepto()) render(true); else A.festform(); };

A.festform = el => {
  const g = el && el.dataset && el.dataset.g, G = g && groups().find(x => x.g === g); if (g && !G) return; const f = G && G.n.fest, d = G ? null : ui.fest || fresh(), y = f ? f.y : d.y; if (!y) return;
  const a = w => (f.rows.find(r => r.w === w) || {}).a, own = f && f.rows.find(r => !r.w), has = k => G.L.some(n => n.fest.rows.some(r => kindOf(r.w) === k)), v = G ? { night: has('night'), slot: has('slot'), ...Object.fromEntries(OWN.map(w => [w, a(w)])), text: own ? own.t : '', amt: own ? own.a : null, note: f.note, until: f.until } : d.v, S = stores(), z = y === ZNY.y && (zepto() || v.night || v.slot);
  form({
    title: G ? 'Change the bonus' : 'New Year bonus', intro: G ? 'People who opened it already see the change, but get no new alert.' : '', ok: G ? 'Save' : 'Next', v,
    f: [...(z ? [{ k: 'hz', l: 'Paid by Zepto', t: 'head' }, { k: 'night', l: 'Night bonus: ₹200', t: 'toggle' }, { k: 'slot', l: 'Flex slot bonus: ₹300 and ₹700', t: 'toggle' }] : []), { k: 'ho', l: z ? 'Your own bonus, if you give one' : 'Your bonus', t: 'head', h: 'Fill in only what you give. You pay this yourself.' },
      { k: 'd31', l: 'Work on 31 December', t: 'number', p: '₹' }, { k: 'd1', l: 'Work on 1 January', t: 'number', p: '₹' }, { k: 'both', l: 'Extra for both days', t: 'number', p: '₹', h: 'On top of the two amounts, for people who work on both days' }, { k: 'all', l: 'For everyone', t: 'number', p: '₹', h: 'Whether they work on those days or not' },
      { k: 'text', l: 'One more reason, in your words', wide: true, p: 'Best team of the night', h: 'This line is not translated' }, { k: 'amt', l: 'Its amount', t: 'number', p: '₹' }, { k: 'until', l: 'Show it until', t: 'date', req: true, min: today(), max: `${y}-01-31` },
      { k: 'note', l: 'Your own message', t: 'textarea', p: 'Thank you for a great year', h: 'It shows under the amounts, in the words you write' },
      ...(G ? [] : [...(S.length > 1 ? [{ k: 'storeId', l: 'Store', t: 'select', o: [['', box.only ? 'All my stores' : 'All stores'], ...S.map(s => [s.id, s.name])] }] : []), { k: 'team', l: 'Team', t: 'select', o: [['', 'Everyone'], ...C.TEAMS.filter(t => !C.SUPPORT.includes(t)).map(t => [t, C.TEAM_NAME[t]])] }])],
    done: async x => {
      if (!!x.text !== x.amt > 0) return x.text ? 'Write the amount for your own line.' : 'Write what your own amount is for.'; x = { storeId: v.storeId || '', team: '', ...x, text: x.text.slice(0, 80), note: x.note.slice(0, 600) };
      if (!x.night && !x.slot && !ownRows(x).length) return z ? 'Switch on a bonus, or write an amount.' : 'Write at least one amount.'; if (x.until < today()) return 'The last day has passed already.';
      if (G) { const at = n => ((n.to || {}).storeId ? [n.to.storeId] : stores().map(s => s.id)), L = G.L.map(n => [n, rowsAt(x, at(n))]); if (L.some(q => !q[1].length)) return 'Nothing is left for one of the stores. Take the bonus back instead.'; if (await save(async () => { for (const [{ id, ...n }, rows] of L) await put('notices', id, { ...n, fest: { ...n.fest, rows, note: x.note, until: x.until } }); }, 'Changed')) close(); return; }
      if (!targets(x).length) return 'Nobody matches this choice.'; ui.fest = { ...d, v: x }; close(); if (ui.view === 'festive') render(true); else go('festive');
    },
  });
};
A.festlook = el => { const G = el.dataset.g && groups().find(x => x.g === el.dataset.g), T = !G && ui.fest ? targets(ui.fest.v) : [], n = G ? G.n : T[0] && made(ui.fest, T[0].rows), who = n && heads(G ? G.L : T)[0]; if (!n) return; celebrate({ n, l: 0, name: who ? callName(who.name) : 'Ravi', opened: false, today: today(), look: { kind: palOf(who && who.gender) || 'girl' } }); };
A.festsend = () => {
  const d = ui.fest; if (!d) return; const T = targets(d.v), n = heads(T).length; if (!n) return; if (d.v.until < today()) return toast('The last day has passed already. Change it first.', true);
  const rows = [...new Map(T.flatMap(t => t.rows).map(r => [r.w + (r.t || ''), r])).values()], what = [...KINDS.map(k => [KIND[k], rows.filter(r => kindOf(r.w) === k)]).filter(q => q[1].length).map(([t, L]) => `${t} ${L.map(r => inr(r.a)).join(' and ')}`), ...rows.filter(r => !kindOf(r.w)).map(r => `${r.w ? LINE[r.w] : r.t} ${inr(r.a)}`)];
  confirm(`Send this to ${ppl(n)} now? ${what.join('. ')}.`, 'Send now', async () => { if (await save(async () => { for (const t of T) await put('notices', idOf(d, t), { ...made(d, t.rows), to: t.to }); }, `Sent to ${ppl(n)}`)) { ui.fest = null; render(true); } });
};
A.festdrop = () => { ui.fest = null; render(true); };
A.festdel = el => { const G = groups().find(x => x.g === el.dataset.g); if (G) confirm('Take this bonus back? It disappears from their app. People who opened it have seen the amounts.', 'Take it back', () => save(async () => { for (const n of G.L) await remove('notices', n.id); }, 'Taken back')); };
A.festflex = () => { const L = flexTo(); confirm(`Send this to ${ppl(L.length)}? ${FLEX.body.split('\n')[0]}`, 'Send now', () => save(async () => { for (const s of L) await put('notices', `flex-2027-${s.id}`, { ...FLEX, to: { staffId: s.id }, urgent: false, art: 'megaphone', ts: Date.now() }); }, `Sent to ${ppl(L.length)}`)); };
