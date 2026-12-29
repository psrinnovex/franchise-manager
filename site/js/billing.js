// Zepto's monthly payout bill: read it from screenshots or a file, see the profit and the bank amount, and make the tax invoice in one tap.
// Also the business details that go on every invoice, letter and payslip. They are typed once, or taken from an old invoice.
import * as C from './core.js';
import * as B from './bill.js';
import { box, put, patch, remove, removeAll, unhandle, newId, needMonth, hasMonth } from './data.js';
import { V, A, ui, $, esc, inr, n0, ic, day, stores, oneStore, empty, form, open, close, confirm, go, render, save, toast, today, opt, hint, monthName, profitOf, download, fileOf, notHere, allSpan } from './ui.js';
import * as K from './books.js';
import { staffOnBill } from './saving.js';
import { headline, sumBox, parts, rowsBox, fold } from './plain.js';
import { dress } from './kit.js';
import { readerNews, stopReading, mb } from './reader.js';
import { LETTER_DEFAULTS } from './letter.js';
import { allStores, each } from './storebar.js';

const rs = n => `₹${B.money2(n)}`, rsm = n => (n < 0 ? `−₹${B.money2(-n)}` : `₹${B.money2(n)}`), bizName = b => (b && b.name) || 'Your business';
const ownerName = () => (box.D.cfg.letter || {}).owner || LETTER_DEFAULTS.owner;
const months = () => { const L = []; for (let i = 0; i < 12; i++) L.push(C.addMonths(C.monthOf(today()), -i)); return L; };
const billMonth = () => ui.billMonth || C.addMonths(C.monthOf(today()), -1);
const store = () => oneStore();

/* ---------- the tab ---------- */
export function billTab(payouts = () => '') {
  const s = store(); if (!s) return empty('No store yet', 'Add a store first.');
  const m = billMonth(), b = C.billOf(box.D, s.id, m), top = `<div class="mpick"><label class="f"><span class="mut sm">Month</span><select class="in" id="bl-month" data-ch="billmonth">${months().map(x => opt(x, monthName(x), m)).join('')}</select></label></div>`, page = body => `<section class="sec mny">${body}</section>`;
  // All stores together: what Zepto pays each of them, and which bill is still to be added.
  if (allStores()) return page(billAll(m, top));
  const last = `<div class="folds">${b ? linesFold(s, m, b) : ''}${past(s)}${payouts()}</div>${setup(s)}`;
  if (!b) return page(`<h1>Zepto bill${hint('Zepto sends one payout bill for each month. Add its screenshots here. The app reads every line, checks that it adds up, works out your profit, and makes the invoice.')}</h1>${top}
    <div class="card"><h3>${monthName(m)}</h3><p class="mut" style="margin:4px 0 14px">Add the bill. Two screenshots are fine, choose both together.</p>${upload(s)}</div>${last}`);
  return page(`${billHead(s, m, b)}${top}${billSum(s, m, b)}${invoiceCard(s, m, b)}${afterCard(s, m, b)}${resultRows(s, m)}${last}`);
}
export function billAll(m, top) {
  const S = stores(), X = Object.fromEntries(S.map(x => [x.id, C.billOf(box.D, x.id, m)])), L = Object.values(X).filter(Boolean);
  return `${L.length ? headline({ name: `Zepto pays for ${monthName(m)}`, n: C.sum(L.map(x => x.net)), say: `Before GST, for ${L.length === S.length ? 'all stores' : `${L.length} of ${S.length} stores`}.` }) : '<h1>Zepto bills</h1>'}${top}<h2 class="mh2">Each store</h2>${each(x => { const q = X[x.id], v = C.invoiceFor(box.D, x.id, m); return q ? { say: q.got ? '<span class="good b">The money came</span>' : v ? `Invoice ${esc(v.no)}, money not come yet` : '<span class="watch b">No invoice yet</span>', v: inr(q.net) } : { say: '<span class="watch b">Bill not added yet</span>' }; })}<p class="mut sm mhow">Tap a store to ${box.view ? 'see every line of its bill' : 'add its bill, see every line or make the invoice'}.</p>`;
}
/* The bill in one look, the same in both apps: what comes, and the two halves of it. Every line of a half opens with a tap. */
const cameBy = m => K.comesBy(box.D.cfg, m);
export const billHead = (s, m, b, name = '') => headline({ name: `Zepto pays for ${monthName(m)}${name}`, n: B.checkBill(b).net, say: `${b.got ? `<b class="good">The money came</b>${b.got.date ? ` on ${day(b.got.date)}` : ''}.` : today() > cameBy(m) ? '<b class="watch">The money is not marked as received yet.</b>' : `The money comes by <b>${day(cameBy(m))}</b>.`} This is before GST.` });
export function billSum(s, m, b) {
  const c = B.checkBill(b), L = (k, sg) => parts(B.linesOf(b, k).on.map(([, l, n]) => [esc(l), '', n * sg])), heads = B.HEADS.filter(([k]) => C.num((b.heads || {})[k]));
  return `${sumBox([{ l: 'Zepto pays', s: C.num(b.orders) ? `For ${n0(b.orders)} orders and your staff` : '', n: c.adj, k: `bla${s.id}`, more: `${L('plus', 1)}${heads.length ? `<p>Paid for ${heads.map(([k, l]) => `${b.heads[k]} ${l.toLowerCase()}`).join(', ')}.</p>` : ''}` }, { l: 'Zepto takes off', n: -c.minus, k: `blb${s.id}`, more: L('minus', -1) || '<p>Nothing was taken off.</p>' }], { l: 'Final payout', n: c.net })}${c.ok || box.view ? '' : '<p class="note"><b class="fix">The bill does not add up.</b> Open Change the bill below, and compare it with the screenshots before you make the invoice.</p>'}`;
}
/* What the bill means for the owner: the profit of the month, and if the money for the staff is right. */
A.billprofit = el => { go(box.view ? 'cash' : 'money', { store: el.dataset.s, moneyTab: 'profit', month: el.dataset.m }); };
export function resultRows(s, m) {
  const got = hasMonth(m); if (got !== true) return notHere(got); const p = profitOf(s, m), q = staffOnBill(p), at = `data-do="billprofit" data-s="${esc(s.id)}" data-m="${m}"`;
  return rowsBox([p.noSal ? { l: 'Final profit', s: '<b class="watch">The salaries of this month are not in the app</b>', v: 'Not known', c: 'mut', act: at } : { l: `Final ${p.profit < 0 ? 'loss' : 'profit'}`, s: 'After salaries and other costs', v: inr(p.profit), c: p.profit < 0 ? 'fix' : 'good', act: at }, ...(q ? [{ l: 'For your staff on this bill', s: `<b class="${q.c || 'mut'}">${q.say}</b>`, n: q.n, k: `bls${s.id}`, more: q.more }] : [])]);
}
const upload = () => `<div class="up2"><label tabindex="0"><span class="ic1 g">${ic('photo')}</span><b>Add the bill</b><span class="mut sm">Screenshots, PDF, Excel or CSV</span><input type="file" accept="image/*,.pdf,.xlsx,.xls,.csv,.txt" multiple data-ch="billfile" hidden></label><button type="button" class="upb" data-do="billtype"><span class="ic1 b">${ic('report')}</span><b>Type it in</b></button></div>`;
A.billmonth = el => { ui.billMonth = el.value; needMonth(el.value); render(true); };

/* The invoice: one tap makes it and saves the PDF in Downloads. */
function invoiceCard(s, m, b) {
  const c = B.checkBill(b), t = C.billGst(box.D, s.id, c.net), v = C.invoiceFor(box.D, s.id, m), miss = B.needs(C.bizOf(box.D, s.id), s);
  return `<h2 class="mh2">Invoice to Zepto</h2><div class="card inv"><div class="flow"><div><span>Final payout</span><span>${rs(t.taxable)}</span></div><div><span>GST ${t.rate}%${t.same ? '<span class="mut">, half CGST and half SGST</span>' : ''}</span><span>${rs(t.gst)}</span></div><div class="tot"><b>Invoice total</b><b class="big2">${rs(t.total)}</b></div></div>
  ${v ? `<div class="invno"><span class="ic1 g">${ic('check')}</span><span><b>${esc(v.no)}</b><br><span class="mut sm">${B.dmyLong(v.date)}${v.sent ? `, sent to Zepto on ${day(C.iso(new Date(v.sent)))}` : ', not marked as sent'}</span></span></div><div class="acts"><button class="btn main" data-do="invpdf" data-id="${esc(v.id)}">${ic('down')}Save PDF</button><button class="btn" data-do="invshare" data-id="${esc(v.id)}">${ic('send')}Share</button>${v.sent ? `<button class="btn line" data-do="invvoid" data-id="${esc(v.id)}">Cancel this invoice</button>` : `<button class="btn" data-do="invsent" data-id="${esc(v.id)}">Mark as sent</button><button class="btn line" data-do="invform" data-s="${esc(s.id)}" data-m="${m}">Number or date</button>`}<button class="btn bad" data-do="invdel" data-id="${esc(v.id)}">Delete</button></div>`
    : `<div class="acts"><button class="btn main" data-do="invmake" data-s="${esc(s.id)}" data-m="${m}"${c.ok ? '' : ' disabled'}>${ic('down')}Make the invoice PDF</button><button class="btn line" data-do="invform" data-s="${esc(s.id)}" data-m="${m}">Choose number and date</button></div>${miss.length ? `<p class="mut sm" style="margin-top:10px">Needed once before the first invoice: ${esc(miss.join(', '))}.</p>` : `<p class="mut sm" style="margin-top:10px">It will be ${esc(proposed(s, m).no)}, dated ${B.dmyLong(proposed(s, m).date)}, and saved in Downloads.</p>`}`}</div>`;
}
/* The two things that are left after the invoice: the money that comes, and the GST that goes out again. Each has its date and one button. */
function afterCard(s, m, b) {
  if (hasMonth(m) !== true) return ''; const w = K.path(box.D, s.id, m, today(), profitOf(s, m)), z = w.zepto, g = w.gst, t = today(), at = `data-s="${esc(s.id)}" data-m="${m}"`;
  const one = (done, name, say, button) => `<div class="row"><span class="ic1 ${done ? 'g' : 'y'}">${ic(done ? 'check' : 'clock')}</span><span class="g1"><b>${name}</b><small>${say}</small></span>${button}</div>`;
  return `<h2 class="mh2">After the invoice</h2><div class="card stp">${one(z.got, 'Money from Zepto', z.got ? `${rs(z.got.amount)} came${z.got.date ? ` on ${day(z.got.date)}` : ''}${z.tds ? `, and ${rs(z.tds)} was cut as TDS` : ''}` : `${rs(z.sum)}, ${t > z.by ? `<b class="watch">it was due on ${day(z.by)}</b>` : `by ${day(z.by)}`}`, `<button class="btn ${z.got ? 'line' : 'main'}" data-do="gotform" ${at}>${z.got ? 'Change' : 'It came'}</button>`)}${z.gap > 1 ? `<p class="note"><b class="fix">${rs(z.gap)} less than the invoice.</b> Ask Zepto why, or add it as TDS if they cut tax.</p>` : ''}
  ${one(g.done, 'GST to the government', `${rs(g.sum)}, ${g.done ? `paid on ${day(g.done)}` : g.by ? (t > g.by ? `<b class="fix">it was due on ${day(g.by)}. Ask your CA</b>` : `by ${day(g.by)}`) : 'after the invoice'}`, `<button class="btn line" data-do="gstdone" ${at}>${g.done ? 'Not paid' : 'It is paid'}</button>`)}</div>`;
}
// Counting the orders again, and changing the bill. Rarely needed, so it is closed.
function linesFold(s, m, b) {
  const own = C.sum(C.storeDays(box.D, s.id, `${m}-01`, `${m}-${C.daysIn(m)}`).map(x => C.num(x.orders))), off = own && C.num(b.orders) && Math.abs(own - b.orders) / b.orders > 0.02;
  return fold(`blm${s.id}${m}`, 'Change the bill', `${parts([['Orders on the bill', C.num(b.opd) ? `${n0(b.opd)} a day` : '', n0(b.orders)], ...(own ? [['Orders in your own reports', '', `<b class="${off ? 'watch' : 'good'}">${n0(own)}</b>`]] : [])])}
  <div class="acts"><button class="btn half" data-do="billedit" data-s="${esc(s.id)}" data-m="${m}">Change</button><label class="btn half" tabindex="0">Read again<input type="file" accept="image/*,.pdf,.xlsx,.xls,.csv,.txt" multiple data-ch="billfile" hidden></label><button class="btn line" data-do="billdel" data-s="${esc(s.id)}" data-m="${m}">Delete the bill</button></div>`, off ? '<span class="watch b">The orders differ from your own reports</span>' : '');
}
const setup = s => { const z = C.bizOf(box.D, s.id), miss = B.needs(z, s); return `<div class="list" style="margin-top:12px"><button class="row" data-do="nav" data-v="biz"><span><b>Your business details</b><br><span class="${miss.length ? 'watch' : 'mut'} sm">${miss.length ? `Missing: ${esc(miss.join(', '))}` : `${esc(bizName(z))}, GSTIN ${esc(z.gstin)}`}</span></span>${ic('next')}</button></div>`; };
function past(s) {
  const L = Object.values(box.D.bills).filter(b => b.storeId === s.id).sort((a, b) => b.month.localeCompare(a.month)); if (L.length < 2) return '';
  return fold(`blp${s.id}`, 'All bills', `<div class="list people">${L.map((b, i) => { const v = C.invoiceFor(box.D, s.id, b.month), p = i < 4 && hasMonth(b.month) === true ? profitOf(s, b.month) : null; return `<button class="row" data-do="billopen" data-m="${b.month}"><span><b>${monthName(b.month, true)}</b><br><span class="mut sm">${v ? esc(v.no) : '<span class="watch">No invoice yet</span>'}${b.got ? ', money came' : ''}</span></span><span class="r"><b>${inr(b.net)}</b>${!p ? '' : p.noSal ? '<br><span class="sm watch">salaries missing</span>' : `<br><span class="sm ${p.profit < 0 ? 'fix' : 'good'}">${p.profit < 0 ? 'loss' : 'profit'} ${inr(p.profit)}</span>`}</span></button>`; }).join('')}</div>`, `${L.length} months`);
}
A.billopen = el => { ui.moneyTab = 'payout'; ui.billMonth = ui.lbm = el.dataset.m; needMonth(el.dataset.m); render(true); scrollTo(0, 0); };
A.billsal = el => { ui.store = el.dataset.s; ui.pm = el.dataset.m; ui.moneyTab = 'salary'; needMonth(ui.pm); render(true); scrollTo(0, 0); };

/* ---------- reading the bill ---------- */
const wait = (title, text) => { open(`<div class="in2 rdg"><h2 id="dlgt">${title}</h2><p class="mut" id="rdt">${text}</p><div class="bar" style="height:12px;border-radius:6px;overflow:hidden"><i id="rdb" style="width:4%"></i></div><div class="foot"><button class="btn line" data-do="rdstop">Stop</button></div></div>`); const mine = { stop: false }; readerNews(x => { const p = x.got / x.all; if (!mine.stop && p < 1) step(p, `Getting the photo reader. This is needed only once on this phone: ${mb(x.got)} of ${mb(x.all)} MB.`); }); A.rdstop = () => { mine.stop = true; stopReading(); close(); }; return mine; };
const step = (p, t) => { const b = $('#rdb'); if (b) b.style.width = `${Math.max(4, p * 100)}%`; if (t && $('#rdt')) $('#rdt').textContent = t; };
async function rowsOf(f, on) {
  const S = await import('./sheet.js'), pdf = /\.pdf$/i.test(f.name) || f.type === 'application/pdf'; if (f.size > 25e6) throw { kind: 'big' };
  const pic = async src => { const { readTable } = await import('./table.js'), safe = q => q.catch(e => { if (e && e.kind) throw e; console.warn('bill table', e); return null; }), good = R => { if (!R) return false; const { bill: b, odd } = B.readBill(R); return C.has(b.adj) && C.has(b.net) && B.checkBill(b).ok && !odd.length; };
    // A photo is drawn straight and read once more when the bill does not add up yet. Both readings count.
    let R = await safe(readTable(src, on)); if (!good(R)) R = B.joinRows(R, await safe(readTable(src, on, true))); if (R && B.readBill(R).hits >= 4) return R; return B.textRows((await S.photoText(src, on)).split('\n')); };
  if (S.isPhoto(f)) return [await pic(f)];
  if (pdf) { const out = []; for (const p of await S.pdfPages(new Uint8Array(await f.arrayBuffer()), 4)) out.push(...(p.rows ? B.textRows(p.rows) : await pic(p.canvas))); return [out]; }
  const T = await S.fileTables(f); return T.flatMap(t => B.sheetBills(t));
}
const BAD = { big: 'That file is too big.', old: 'This is an old Excel file. Open it, save it as .xlsx or CSV, and add that.', lock: 'This PDF has a password. Take a screenshot of it and add that.', net: 'The internet is too slow, so the photo reader could not come. What has come is kept. Try again where the internet is better.', slow: 'The photo reader stopped. Check the internet, close the other apps on the phone and try again.', stop: 'Stopped.', image: 'This picture could not be opened.' };
A.billfile = async el => {
  const F = [...el.files].slice(0, 6); el.value = ''; if (!F.length) return; const mine = wait('Reading the bill', 'This happens on your phone. It takes a few seconds for each picture.'); let parts = [];
  try { for (const [i, f] of F.entries()) { const L = await rowsOf(f, p => step((i + (Number(p) || 0)) / F.length, F.length > 1 ? `Picture ${i + 1} of ${F.length}` : 'This happens on your phone. It takes a few seconds for each picture.')); if (mine.stop) return; parts.push(...L.map(rows => ({ rows, f }))); step((i + 1) / F.length); } }
  catch (e) { if (mine.stop) return; console.warn('bill', e); close(); return toast(BAD[e && e.kind] || 'That file could not be read. Try a clear screenshot.', true); }
  parts = parts.filter(p => p.rows.length); const names = [...new Set(parts.map(p => B.billStore(p.rows)).filter(Boolean))], other = names.filter(n => B.alike(n, names[0]) < 0.8);
  const st = matchStore(names[0]), one = parts.length > 1 && other.length ? parts.filter(p => { const n = B.billStore(p.rows); return n && B.alike(n, names[0]) >= 0.8; }) : parts;
  one.sort((a, b) => B.startsAt(a.rows) - B.startsAt(b.rows)); const R = B.settleBill(one.flatMap(p => p.rows)); if (mine.stop) return; close();
  if (R.hits < 5) return toast('This does not look like a Zepto payout bill. Add a clear screenshot of the whole table.', true);
  review({ ...R, files: [...new Set(one.map(p => p.f))], store: st, more: other });
};
// The name on the bill, such as BLR-Doddanekundi, is remembered with the store, so the next bill finds it by itself.
const matchStore = n => { const S = stores(); if (!n || S.length < 2) return S[0]; return S.find(s => s.zname === n) || S.map(s => [Math.max(B.alike(s.name, n), B.alike((s.letter || {}).branch || '', n)), s]).sort((a, b) => b[0] - a[0]).filter(x => x[0] > 0.5).map(x => x[1])[0] || store(); };
A.billtype = () => review({ bill: { month: billMonth(), plus: {}, minus: {}, heads: {}, att: {}, xplus: [], xminus: [] }, odd: [], hits: 0, files: [], store: store() });
A.billedit = el => { const b = C.billOf(box.D, el.dataset.s, el.dataset.m); review({ bill: JSON.parse(JSON.stringify(b)), odd: [], files: [], store: C.storeOf(box.D, el.dataset.s), old: true }); };

function review({ bill: b, odd, files, store: st, more = [], old }) {
  const O = new Set(odd), read = files.length > 0, cell = (k, l, v, w) => `<label class="f${w ? ' w' : ''}"><span class="fl">${esc(l)}${O.has(k) ? '<small class="watch b">Not clear. Check it.</small>' : ''}</span><input inputmode="decimal" class="${read && C.has(v) ? 'read' : ''}${O.has(k) ? ' odd' : ''}" data-b="${k}" value="${C.has(v) ? esc(C.num(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })) : ''}" placeholder="0" autocomplete="off"></label>`;
  const side = (sec, L) => { const o = b[sec] || {}, on = L.filter(([k]) => C.num(o[k]) || O.has(`${sec}.${k}`)), off = L.filter(x => !on.includes(x)); return `<div class="g2 pair">${(on.length || read ? on : L).map(([k]) => cell(`${sec}.${k}`, B.SAY[k], o[k])).join('')}${(b[`x${sec}`] || []).map(([n, v], i) => cell(`x${sec}.${i}`, n, v)).join('')}</div>${off.length && (on.length || read) ? `<details class="acc"><summary><span class="mut">Lines with no amount</span></summary><div class="g2 pair">${off.map(([k]) => cell(`${sec}.${k}`, B.SAY[k], o[k])).join('')}</div></details>` : ''}`; };
  open(`<div class="in2 bill"><h2 id="dlgt">${old ? 'Change the bill' : read ? 'Check the bill' : 'Type the bill'}</h2><p class="mut">${read ? 'Yellow boxes were read from the bill. Compare them, then save.' : 'Fill the lines that have an amount.'}</p>${more.length ? `<p class="note"><b>There are bills of more than one store here.</b> This is ${esc(b.name || '')}. Add the other one after this.</p>` : ''}
  ${files.filter(f => /^image/.test(f.type)).length ? `<div class="pcs">${files.map((f, i) => (/^image/.test(f.type) ? `<figure><button type="button" data-do="pczoom" data-i="${i}" aria-label="Make it larger"><img src="${URL.createObjectURL(f)}" alt=""></button></figure>` : '')).join('')}</div>` : ''}
  <div id="blsum"></div>
  <div class="g2"><label class="f">Store<select class="in" id="bl-s">${stores().map(s => opt(s.id, s.name, (st || {}).id)).join('')}</select></label><label class="f">Month<select class="in" id="bl-m">${[...new Set([...(b.month ? [b.month] : []), ...months()])].sort().reverse().map(m => opt(m, monthName(m, true), b.month || billMonth())).join('')}</select></label>${cell('orders', 'Orders', b.orders)}${cell('opd', 'Orders a day (OPD)', b.opd)}${cell('gsv', 'GSV ₹', b.gsv, 1)}</div>
  <h3 class="fh">Zepto pays</h3>${side('plus', B.PLUS)}<div class="g2">${cell('adj', 'Final adjusted payout ₹', b.adj, 1)}</div>
  <h3 class="fh">Zepto takes off</h3>${side('minus', B.MINUS)}<div class="g2">${cell('net', 'Final net payout ₹', b.net, 1)}</div>
  <details class="acc"><summary><span>People and incentives on the bill</span></summary><div class="g2 pair">${B.HEADS.map(([k, l]) => cell(`heads.${k}`, l, (b.heads || {})[k])).join('')}${B.ATT.filter(([k]) => C.num((b.att || {})[k])).map(([k, l]) => cell(`att.${k}`, l, b.att[k])).join('')}</div></details>
  <p class="fix b" id="ferr" role="alert" hidden></p><div class="foot"><button class="btn main" data-do="billsave">Save the bill</button><button class="btn line" data-do="close">Cancel</button></div></div>`); dress($('#dlg'));
  const now = () => { const o = { ...b, plus: {}, minus: {}, heads: {}, att: {}, xplus: (b.xplus || []).map(x => [...x]), xminus: (b.xminus || []).map(x => [...x]) }; for (const e of document.querySelectorAll('#dlg [data-b]')) { const k = e.dataset.b, t = e.value.replace(/[₹,\s]/g, '').replace('−', '-'), v = t === '' ? null : Number(t); if (v !== null && !Number.isFinite(v)) { o.bad = e; continue; } const [sec, key] = k.split('.'); if (!key) { if (v === null) delete o[sec]; else o[sec] = v; } else if (sec === 'xplus' || sec === 'xminus') o[sec][key][1] = Math.abs(v || 0); else if (v !== null) o[sec][key] = Math.abs(v); } return o; };
  // Without both totals nothing checks what was read from a picture.
  const lost = o => (!read ? '' : !C.has(o.adj) ? 'The final adjusted payout' : !C.has(o.net) ? 'The final net payout' : '');
  const sum = () => { const o = now(), c = B.checkBill(o), e = $('#blsum'), a = Math.abs(c.offA) >= 1, z = Math.abs(c.offB) >= 1, m = c.ok && lost(o); e.className = `note ${c.ok && !m ? 'okn' : ''}`; e.innerHTML = m ? `<b class="fix">${m} could not be read.</b><br>Type it from the bill. Only then can the app check the other numbers.` : c.ok ? `<b class="good">${ic('check')}The bill adds up.</b><br>${rs(c.adj)} − ${rs(c.minus)} = <b>${rs(c.net)}</b>` : !c.plus && !c.minus ? 'Fill the amounts. The app checks that they add up.' : `<b class="fix">It does not add up yet.</b><br>${a ? `The lines Zepto pays come to ${rs(c.plus)}, but the adjusted payout says ${rs(c.adj)}. ` : ''}${z ? `${rs(c.adj)} less ${rs(c.minus)} is ${rsm(C.r2(c.adj - c.minus))}, but the net payout says ${rs(c.net)}.` : ''} Compare the numbers with the bill.`; };
  document.querySelectorAll('#dlg [data-b]').forEach(e => e.addEventListener('input', () => { e.classList.remove('odd'); sum(); })); sum();
  A.billsave = async el => {
    const err = $('#ferr'), say = t => { err.textContent = t; err.hidden = false; err.scrollIntoView({ block: 'nearest' }); }, { bad, ...o } = now(), sid = $('#bl-s').value, m = $('#bl-m').value, s = C.storeOf(box.D, sid); if (bad) { bad.focus(); return say('Use numbers only.'); }
    const c = B.checkBill(o); if (!(c.net > 0)) return say('Fill the final net payout.'); if (lost(o) && !el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Save it anyway'; return say(`${lost(o)} could not be read. Type it from the bill, or press again to save it like this.`); } if (!c.ok && !el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Save it anyway'; return say('The bill does not add up. Check the red line above, or press again to save it like this. The invoice needs a bill that adds up.'); }
    const v = C.invoiceFor(box.D, sid, m); if (v && v.sent && Math.abs(v.taxable - c.net) >= 0.01) return say(`Invoice ${v.no} for this month is already sent to Zepto. Cancel it first, then change the bill.`);
    const was = C.billOf(box.D, sid, m) || {}; el.disabled = true; const doc = { ...o, storeId: sid, month: m, adj: c.adj, net: c.net, at: Date.now(), ...(was.got ? { got: was.got } : {}), ...(was.gstDone ? { gstDone: was.gstDone, gstPaid: was.gstPaid } : {}), ...(C.has(was.hand) ? { hand: was.hand } : {}) }; doc.xplus = (doc.xplus || []).map(x => [x[0], x[1]]); doc.xminus = (doc.xminus || []).map(x => [x[0], x[1]]);
    const st2 = { ...(o.name && s.zname !== o.name ? { zname: o.name } : {}), ...(o.code && !s.vendor ? { vendor: o.code } : {}), ...(o.launch && !s.launch ? { launch: o.launch } : {}) };
    if (await save(async () => { await put('bills', `${sid}_${m}`, doc); if (Object.keys(st2).length) await put('stores', sid, { ...s, ...st2 }); if (v && !v.sent && Math.abs(v.taxable - c.net) >= 0.01) await makeDoc(s, m, doc, v.no, v.date); }, 'Bill saved')) { ui.store = stores().length > 1 ? sid : ui.store; ui.billMonth = m; ui.month = m; needMonth(m); close(); render(true); scrollTo(0, 0); } else el.disabled = false;
  };
}
A.pczoom ??= el => el.closest('figure').classList.toggle('zoom');
A.billdel = el => { const { s, m } = el.dataset, v = C.invoiceFor(box.D, s, m), b = C.billOf(box.D, s, m); if (v) return dropInvoice(v.id, true); confirm(`Delete ${onBill(b)}? ${STAYS}`, 'Delete', () => save(async () => { await remove('bills', `${s}_${m}`); await askAgain(s, m); }, 'Deleted').then(() => render(true))); };

/* ---------- money that came, GST and salaries typed by hand ---------- */
A.gotform = el => {
  const { s, m } = el.dataset, b = C.billOf(box.D, s, m), t = C.billGst(box.D, s, b.net), g = b.got || {}, tds = C.r2(t.taxable * 0.01);
  form({ title: 'Money received', intro: `The invoice total is ${rs(t.total)}.`, v: { amount: C.has(g.amount) ? g.amount : t.total, tds: g.tds ?? '', date: g.date || today(), ref: g.ref || '' }, f: [{ k: 'amount', l: 'Reached the bank ₹', t: 'number', req: true, wide: true }, { k: 'tds', l: 'TDS cut by Zepto ₹', t: 'number', h: `If they cut 1% income tax on the amount before GST, it is ${rs(tds)}.` }, { k: 'date', l: 'Date', t: 'date', req: true }, { k: 'ref', l: 'Bank reference (UTR)', wide: true }], del: b.got ? { label: 'It has not come', ask: 'Remove what you wrote about this money?', sure: 'Remove', run: () => save(() => patch('bills', `${s}_${m}`, { got: null }), 'Removed').then(() => render(true)) } : null,
    done: async v => { if (await save(() => patch('bills', `${s}_${m}`, { got: { amount: v.amount, tds: v.tds || 0, date: v.date, ref: v.ref } }), 'Saved')) { close(); render(true); } } });
};
A.gstdone = el => { const { s, m } = el.dataset, b = C.billOf(box.D, s, m); if (b.gstDone) return save(() => patch('bills', `${s}_${m}`, { gstDone: null, gstPaid: null }), 'Saved').then(() => render(true)); const t = C.billGst(box.D, s, b.net); form({ title: 'GST paid to the government', intro: 'Write what your CA paid for this invoice. It can be lower than the invoice GST when you have bills with GST of your own.', v: { amount: t.gst, date: today() }, f: [{ k: 'amount', l: 'Paid ₹', t: 'number', req: true }, { k: 'date', l: 'Date', t: 'date', req: true }], done: async v => { if (await save(() => patch('bills', `${s}_${m}`, { gstDone: v.date, gstPaid: v.amount }), 'Saved')) { close(); render(true); } } }); };
A.handform = el => { const { s, m } = el.dataset, b = C.billOf(box.D, s, m); form({ title: `Salaries for ${monthName(m, true)}`, intro: `What you paid for ${allSpan(s, m)}. Only for a month that was paid before you used this app. Leave it empty to use the salaries in the app. The profit is the final net payout on the bill, less this and less your costs.`, v: { hand: b.hand }, f: [{ k: 'hand', l: 'All salaries together ₹', t: 'number', wide: true }], done: async v => { if (await save(() => patch('bills', `${s}_${m}`, { hand: v.hand }), 'Saved')) { close(); render(true); } } }); };

/* ---------- the invoice ---------- */
const allInv = () => Object.entries(box.D.invoices).map(([id, v]) => ({ ...v, id }));
// The number and date the next invoice gets. An invoice that was already made by hand for this month keeps its own.
// `but` is an invoice that is about to be deleted.
function proposed(s, m, but) { const z = C.bizOf(box.D, s.id), o = z && z.old, I = allInv().filter(v => v.id !== but); if (o && o.month === m && o.no && (!o.store || B.alike(o.store, s.zname || s.name) > 0.5 || stores().length === 1) && !I.some(v => v.no === o.no && !v.void)) return { no: o.no, date: o.date || today() }; return { no: B.nextNo(z || {}, I.filter(v => !z || v.biz === z.id), today()), date: today() }; }
const invId = (biz, no) => `${biz}_${no.replace(/\//g, '~')}`;
async function makeDoc(s, m, b, no, date) { const z = C.bizOf(box.D, s.id), v = B.makeInvoice({ biz: z, st: s, bill: b, no, date }), sl = s.slab, slab = sl && C.num(b.opd) >= sl.from && C.num(b.opd) <= sl.to ? `${n0(sl.from)} to ${n0(sl.to)}${sl.note ? ` ${sl.note}` : ''}` : ''; delete v.seller.old; delete v.seller.signOk; delete v.seller.at; await put('invoices', invId(z.id, no), { ...v, ...(slab ? { slab } : {}), at: Date.now() }); return { ...v, slab, id: invId(z.id, no) }; }
const nameFile = v => `Invoice_${v.no.replace(/\//g, '-')}_Zepto_${B.shortMonth(v.month).replace("'", '20')}.pdf`;
async function pdfOf(v) { const { invoicePdf } = await import('./invoice-file.js'), z = box.D.biz[v.biz] || {}; return invoicePdf(v, { sign: z.signOk ? z.sign || '' : '', cancelled: !!v.void, slab: v.slab || '' }); }
async function give(v) { toast('Making the PDF'); try { await download(nameFile(v), await pdfOf(v), true); } catch (e) { console.warn('invoice', e); toast('The PDF could not be made. Check your internet and try again.', true); } }
A.invpdf = el => give({ ...box.D.invoices[el.dataset.id], id: el.dataset.id });
A.invshare = async el => { const v = box.D.invoices[el.dataset.id]; try { const f = fileOf(nameFile(v), await pdfOf(v)); if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: nameFile(v) }); else await download(nameFile(v), await pdfOf(v), true); } catch (e) { if (e.name !== 'AbortError') toast('Sharing did not open. Save the PDF instead.', true); } };
// One tap: the number, the date, the tax and the PDF.
A.invmake = async el => {
  const s = C.storeOf(box.D, el.dataset.s), m = el.dataset.m, b = C.billOf(box.D, s.id, m), z = C.bizOf(box.D, s.id), miss = B.needs(z, s); if (miss.length) return missing(miss); if (!B.checkBill(b).ok) return toast('The bill does not add up. Check it first.', true);
  if (C.invoiceFor(box.D, s.id, m)) return; const { no, date } = proposed(s, m); let v; el.disabled = true; if (await save(async () => { v = await makeDoc(s, m, b, no, date); }, `Invoice ${no} is ready`)) { render(true); await give(v); } else el.disabled = false;
};
const missing = L => { open(`<div class="in2"><h2 id="dlgt">Set up your invoice once</h2><p>The app still needs: <b>${esc(L.join(', '))}</b>.</p><p class="mut" style="margin-top:8px">If you have an older invoice to Zepto as a PDF, the app can take everything from it.</p><div class="foot"><label class="btn main" tabindex="0">Use my old invoice<input type="file" accept=".pdf,application/pdf" data-ch="oldinv" hidden></label><button class="btn" data-do="tobiz">Type the details</button><button class="btn line" data-do="close">Cancel</button></div></div>`); dress($('#dlg')); };
A.tobiz = () => { close(); go('biz'); };
A.invform = el => {
  const s = C.storeOf(box.D, el.dataset.s), m = el.dataset.m, b = C.billOf(box.D, s.id, m), z = C.bizOf(box.D, s.id), miss = B.needs(z, s), v = C.invoiceFor(box.D, s.id, m), p = v || proposed(s, m), over = `${C.addMonths(m, 1)}-30`; if (miss.length) return missing(miss);
  form({ title: 'Invoice number and date', intro: 'Numbers must run on without a gap, and start again at 001 every April.', v: { no: p.no, date: p.date }, ok: 'Make the PDF', f: [{ k: 'no', l: 'Invoice number', req: true, wide: true, h: 'Up to 16 letters, digits, / and -.' }, { k: 'date', l: 'Invoice date', t: 'date', req: true, wide: true, say: d => (d > over ? 'GST asks for the invoice within 30 days after the month. Ask your CA.' : '') }],
    done: async w => {
      const no = w.no.replace(/\s/g, '').toUpperCase(); if (!B.noOk(no)) return 'Use up to 16 letters, digits, / and -, with a digit at the end.'; if (w.date < `${m}-01`) return 'The date is before the month of the bill.'; if (w.date > today()) return 'The date cannot be in the future.'; const x = allInv().find(q => q.biz === z.id && q.no === no && !(v && q.month === v.month && q.storeId === v.storeId && !q.void)); if (x) return `${no} is already used for ${monthName(x.month, true)}.`;
      if (!B.checkBill(b).ok) return 'The bill does not add up. Check it first.'; let d; if (await save(async () => { if (v && v.no !== no) await remove('invoices', idOf(v)); d = await makeDoc(s, m, b, no, w.date); }, `Invoice ${no} is ready`)) { close(); render(true); await give(d); }
    } });
};
const idOf = v => (allInv().find(x => x.no === v.no && x.biz === v.biz) || {}).id;
A.invsent = el => { const v = box.D.invoices[el.dataset.id]; confirm(`Mark ${v.no} as sent to Zepto? After this it cannot be changed, only cancelled or deleted.`, 'Yes, sent', () => save(() => patch('invoices', el.dataset.id, { sent: Date.now() }), 'Saved').then(() => render(true))); };
A.invvoid = el => { const v = box.D.invoices[el.dataset.id]; form({ title: `Cancel ${v.no}`, intro: 'The number is never used again. If Zepto already used this invoice in their GST, you need a credit note. Ask your CA first.', ok: 'Cancel the invoice', f: [{ k: 'why', l: 'Reason', req: true, wide: true }], done: async w => { if (await save(() => patch('invoices', el.dataset.id, { void: Date.now(), why: w.why }), 'Cancelled')) { close(); render(true); } } }); };

/* ---------- deleting ----------
   An invoice goes alone, or with the bill it was made from and everything written on that bill: the money that came, the GST and the salaries typed by hand. Both go in one step, or nothing does.
   A sent or cancelled invoice needs one answer first. If Zepto has it, its number is never given again. The database lets a sent one go only when its number is named (011-delete-invoices.sql). */
const STAYS = 'Each person’s salary, the payments to staff and the costs stay.', listed = L => (L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}` : L[0]);
const onBill = b => listed([`the ${monthName(b.month, true)} bill of ${rs(b.net)}`, b.got ? `the money received (${rs(b.got.amount)})` : '', b.gstDone ? 'the GST marked as paid' : '', C.has(b.hand) ? 'the salary total you typed' : ''].filter(Boolean));
const askAgain = (s, m) => unhandle(k => ['inv', 'came', 'gst'].some(x => k === `${x}-${s}-${m}` || k.startsWith(`${x}-${s}-${m}-`))).catch(e => console.warn('reminders', e));
function dropInvoice(id, all) {
  const v = allInv().find(x => x.id === id); if (!v) return;
  const { storeId: s, month: m, no } = v, b = v.void ? null : C.billOf(box.D, s, m), st = C.storeOf(box.D, s), out = !!(v.sent || v.void), next = st ? proposed(st, m, id).no : '', free = !next ? '' : next === no ? `The next invoice gets the number ${no} again.` : `The next invoice gets ${next}, so ${no} stays empty. You can still type it under “Choose number and date”.`;
  form({ title: `Delete ${no}`, intro: `${v.void ? 'This invoice is cancelled. ' : v.sent ? 'This invoice is marked as sent. ' : ''}It cannot be brought back. Save the PDF first if you may need it.${out ? '' : ` ${free}`}`, ok: 'Delete', v: { what: 'all' }, f: [
    ...(b && all ? [{ k: 'n', t: 'note', l: `The invoice was made from this bill, so both are deleted: ${no}, ${onBill(b)}. ${STAYS}` }] : b ? [{ k: 'what', l: 'What to delete', t: 'select', wide: true, o: [['all', 'The invoice and the bill'], ['inv', 'Only the invoice']], say: x => (x === 'all' ? `Deleted: ${no}, ${onBill(b)}. ${STAYS}` : 'The bill stays, with the money and GST you wrote down. You can make the invoice again.') }] : []),
    ...(out ? [{ k: 'zep', l: 'Does Zepto have this invoice?', t: 'select', wide: true, req: true, o: [['', 'Choose'], ['no', 'No, Zepto never got it'], ['yes', 'Yes, Zepto has it']], say: x => (x === 'yes' ? `GST asks you to keep an invoice that was given out. ${v.void ? 'Keep it as cancelled' : 'Cancel it instead'}, or ask your CA first. If you delete it, ${no} is never given again.` : x === 'no' ? free : '') }] : [])],
  done: async w => {
    const both = !!b && (all || w.what === 'all'), z = box.D.biz[v.biz], shut = w.zep === 'yes' && z ? B.closeNo(z, allInv().filter(x => x.id !== id && x.biz === v.biz), no, today()) : null;
    if (await save(async () => {
      if (shut) await patch('biz', v.biz, shut);
      try { await removeAll([['invoices', id, out ? { drop: no } : null], ...(both ? [['bills', `${s}_${m}`]] : [])]); } catch (e) { throw out && e.code === 'permission_denied' ? { code: 'kept' } : e; }
      if (!v.void) await askAgain(s, m);
    }, both ? `${no} and the bill are deleted` : `${no} is deleted`)) { close(); render(true); }
  } });
}
A.invdel = el => dropInvoice(el.dataset.id);

/* ---------- business details ---------- */
V.biz = () => {
  const L = Object.entries(box.D.biz).map(([id, b]) => ({ ...b, id })), S = stores(), R = (l, v) => (v ? `<div class="row"><span class="mut">${l}</span><b class="rv">${esc(v)}</b></div>` : `<div class="row"><span class="mut">${l}</span><span class="watch b">Missing</span></div>`);
  const card = b => { const y = b.buyer || {}, I = allInv().filter(v => v.biz === b.id).sort((p, q) => q.date.localeCompare(p.date) || q.no.localeCompare(p.no)); return `<section class="sec"><div class="card"><h2>${esc(bizName(b))}</h2><div class="list">${R('Address', b.address)}${R('GSTIN', b.gstin)}${R('PAN', b.pan)}${R('Bill to', y.name)}${R('Zepto’s GSTIN', y.gstin)}${R('GST', `${C.num(b.rate) || 18}%`)}${R('Next invoice', B.nextNo(b, I, today()))}</div><div class="acts"><button class="btn" data-do="bizform" data-id="${esc(b.id)}">Change</button></div>
    <h3 style="margin-top:20px">Signature${hint('Printed on the invoice above “Authorised Signatory”. Use it only if the owner agrees.')}</h3>${b.sign ? `<div class="sgn"><img src="${esc(b.sign)}" alt="Signature"></div><label class="sw"><input type="checkbox" data-ch="signok" data-id="${esc(b.id)}"${b.signOk ? ' checked' : ''}><span>Print it on invoices<br><span class="mut sm" style="font-weight:400">${esc(b.owner || b.name || 'The owner')} has agreed to this</span></span></label><div class="acts"><button class="btn line" data-do="signdel" data-id="${esc(b.id)}">Remove</button></div>` : `<p class="mut">Without it, the PDF has an empty place to sign.</p><div class="acts"><label class="btn" tabindex="0">${ic('photo')}Add a photo of the signature<input type="file" accept="image/*" data-ch="signfile" data-id="${esc(b.id)}" hidden></label></div>`}
    ${I.length ? `<h3 style="margin-top:20px">Invoices</h3><div class="list people">${I.slice(0, 24).map(v => `<div class="row"><span><b>${esc(v.no)}</b>${v.void ? ' <span class="tag">Cancelled</span>' : ''}<br><span class="mut sm">${B.dmyLong(v.date)}, ${esc((C.storeOf(box.D, v.storeId) || {}).name)}, ${monthName(v.month, true)}</span><br><button class="link sm" data-do="invpdf" data-id="${esc(v.id)}">Save PDF</button> <button class="link sm" style="color:var(--fix);margin-left:18px" data-do="invdel" data-id="${esc(v.id)}">Delete</button></span><b>${inr(v.total)}</b></div>`).join('')}</div>` : ''}</div></section>`; };
  return `<div class="wrap"><section class="top"><button class="link" data-do="nav" data-v="more">${ic('back')}More</button><h1>Business details${hint('Set once. Used on every invoice, offer letter, payslip and register.')}</h1><div class="acts"><label class="btn main" tabindex="0">${ic('up')}Fill from my last invoice<input type="file" accept=".pdf,application/pdf" data-ch="oldinv" hidden></label>${L.length ? '<button class="btn line" data-do="bizform">Add another business</button>' : '<button class="btn" data-do="bizform">Type the details</button>'}</div></section>
  ${L.map(card).join('') || `<section class="sec">${empty('Nothing here yet', 'Add your last invoice to Zepto as a PDF. The app takes the names, addresses, GSTIN and invoice number from it.')}</section>`}
  <section class="sec"><h2>Stores${hint('The address of each store is set once. It is used in every offer letter, payslip and invoice.')}</h2><div class="list">${S.map(s => { const l = s.letter || {}, z = C.bizOf(box.D, s.id); return `<button class="row" data-do="editstore" data-s="${esc(s.id)}"><span><b>${esc(s.name)}</b><br><span class="sm ${l.address ? 'mut' : 'watch b'}">${l.address ? esc(C.employer(box.D, s.id).address) : 'Add the address'}</span>${L.length > 1 ? `<br><span class="mut sm">${esc(z ? bizName(z) : 'No business chosen')}</span>` : ''}</span>${ic('next')}</button>`; }).join('')}</div></section></div>`;
};
const up = t => String(t || '').toUpperCase().replace(/\s/g, '');
A.bizform = el => {
  const id = (el && el.dataset && el.dataset.id) || '', b = id ? box.D.biz[id] : {}, y = b.buyer || (Object.values(box.D.biz)[0] || {}).buyer || {}, own = ownerName();
  bizEdit(id, { ...b, buyer: y, owner: b.owner || own }, id ? 'Business details' : 'Add your business');
};
function bizEdit(id, b, title, extra) {
  const y = b.buyer || {}, x = extra || {}, st = x.store || {};
  form({ title, intro: x.no ? `Read from invoice ${x.no}. Compare it, then save.` : 'As on your GST certificate.', v: { ...b, rate: b.rate || 18, sac: b.sac || '998599', series: b.series || 'INV/{fy}/', bname: y.name, bwas: y.was, baddress: y.address, bgstin: y.gstin, bpan: y.pan, bcin: y.cin, bpoc: y.poc, sid: (x.st || {}).id, saddress: st.address, scity: st.city || 'Bengaluru', spin: st.pin, svendor: st.vendor, sagreement: st.agreement }, f: [
    { k: 'name', l: 'Business name on the invoice', req: true, wide: true }, { k: 'owner', l: 'Owner’s full name', wide: true, h: 'Used in offer letters and payslips.' }, { k: 'address', l: 'Business address', t: 'textarea', req: true }, { k: 'gstin', l: 'GSTIN', req: true, wide: true, p: '29ABCDE1234F1Z5' },
    { k: 'h1', t: 'head', l: 'Bill to' }, { k: 'bname', l: 'Zepto’s name', req: true, wide: true, p: 'ZEPTO LIMITED' }, { k: 'bwas', l: 'Second line of the name', wide: true, p: '(formerly …)' }, { k: 'baddress', l: 'Zepto’s address', t: 'textarea', req: true }, { k: 'bgstin', l: 'Zepto’s GSTIN', req: true, wide: true }, { k: 'bcin', l: 'Zepto’s CIN', wide: true }, { k: 'bpoc', l: 'Zepto contact (email)', wide: true },
    { k: 'h2', t: 'head', l: 'Invoice' }, { k: 'last', l: 'Last invoice number you used', wide: true, p: 'INV/26-27/006', h: 'The next one follows it.' }, { k: 'sac', l: 'SAC code', req: true }, { k: 'rate', l: 'GST %', t: 'number', req: true }, { k: 'court', l: 'Courts at', wide: true, p: 'Bengaluru' },
    ...(x.st ? [{ k: 'h3', t: 'head', l: 'The store on this invoice' }, { k: 'sid', l: 'Store', t: 'select', wide: true, o: stores().map(s => [s.id, s.name]) }, { k: 'saddress', l: 'Store address', t: 'textarea' }, { k: 'scity', l: 'City' }, { k: 'spin', l: 'PIN code' }, { k: 'svendor', l: 'Vendor code' }, { k: 'sagreement', l: 'Agreement date', t: 'date' }] : [])],
  del: id && !x.no && Object.keys(box.D.biz).length > 1 && !allInv().some(v => v.biz === id) ? { ask: `Delete ${b.name}?`, run: () => save(() => remove('biz', id), 'Deleted').then(() => render(true)) } : null,
  done: async v => {
    const g = up(v.gstin), z = up(v.bgstin); if (!B.gstinOk(g)) return 'Your GSTIN is not right. Compare every letter with your GST certificate.'; if (!B.gstinOk(z)) return 'Zepto’s GSTIN is not right. Compare every letter.'; if (g === z) return 'Both GSTINs are the same. One must be Zepto’s.'; if (v.last && !B.noOk(up(v.last))) return 'The invoice number can have 16 letters, digits, / and -.'; if (!(v.rate > 0 && v.rate <= 40)) return 'Check the GST percent.'; if (x.st && v.spin && !/^\d{6}$/.test(v.spin)) return 'The PIN code has 6 digits.';
    const key = id || newId(), last = up(v.last), doc = { ...b, name: v.name, owner: v.owner, address: v.address, gstin: g, pan: g.slice(2, 12), sac: v.sac, rate: v.rate, last, series: (last && B.seriesOf(last)) || b.series || 'INV/{fy}/', court: v.court, buyer: { name: v.bname, was: v.bwas, address: v.baddress, gstin: z, pan: z.slice(2, 12), cin: up(v.bcin), poc: v.bpoc }, ...(x.old ? { old: x.old } : {}), ...(x.sign ? { sign: x.sign, signOk: false } : {}), at: Date.now() }; delete doc.id;
    const ok = await save(async () => {
      await put('biz', key, doc); if (v.owner && v.owner !== (box.D.cfg.letter || {}).owner && Object.keys(box.D.biz).length < 2) await patch('settings', 'app', { letter: { owner: v.owner } });
      for (const s of box.D.stores) { const mine = x.st ? s.id === v.sid : !s.biz && !id, n = { ...s, ...(mine || !s.biz ? { biz: s.biz && !x.st ? s.biz : key } : {}) }; if (x.st && s.id === v.sid) { const l = s.letter || {}; Object.assign(n, { biz: key, letter: { ...l, branch: l.branch || s.name, address: v.saddress || l.address || '', city: v.scity || l.city || '', pin: v.spin || l.pin || '' }, vendor: v.svendor || s.vendor || '', agreement: v.sagreement || s.agreement || '', ...(st.slab ? { slab: st.slab } : {}), ...(st.zname && !s.zname ? { zname: st.zname } : {}) }); } if (JSON.stringify(n) !== JSON.stringify(s)) await put('stores', s.id, n); }
    }, 'Saved'); if (ok) { close(); if (ui.view === 'biz') render(true); else render(true); if (x.sign) toast('Saved. The signature is there too. It is printed only when you switch it on.'); }
  } });
  if (x.no) for (const e of document.querySelectorAll('#dlg .g2 input,#dlg .g2 textarea')) if (e.value && !['f-owner', 'f-rate'].includes(e.id)) e.classList.add('read');
  if (x.sign) $('#dlg .g2').insertAdjacentHTML('beforebegin', `<div class="sgn"><img src="${esc(x.sign)}" alt="Signature from the old invoice"></div><p class="mut sm">The signature on that invoice. It is kept here, and printed only after you switch it on.</p>`);
}
// The owner's last invoice as a PDF gives the names, addresses, tax numbers, the invoice number and the store.
A.oldinv = async el => {
  const f = el.files[0]; el.value = ''; if (!f) return; const mine = wait('Reading your invoice', 'This happens on your phone.'); let o = null, sign = '';
  try { const S = await import('./sheet.js'), P = await S.pdfPages(new Uint8Array(await f.arrayBuffer()), 3); step(0.5); o = P.some(p => p.rows) ? B.readInvoice(P.flatMap(p => p.rows || [])) : null; if (o) sign = await signIn(f).catch(e => (console.warn(e), '')); } catch (e) { console.warn('invoice', e); close(); return toast(BAD[e && e.kind] || 'That PDF could not be opened.', true); }
  if (mine.stop) return; close(); if (!o || !o.biz.gstin || !o.biz.buyer.gstin) return toast('The app could not find both GSTINs in this PDF. Use the invoice you sent to Zepto, saved as a PDF, not a photo.', true);
  const had = Object.entries(box.D.biz).find(([, b]) => b.gstin === o.biz.gstin), nm = o.store.name || '', s = matchStore(nm) || store(); bizEdit(had ? had[0] : '', { ...(had ? had[1] : {}), ...o.biz, owner: (had && had[1].owner) || ownerName(), ...(had && had[1].last > o.biz.last ? { last: had[1].last } : {}) }, 'Check your details', { no: o.no, st: s, store: { ...o.store, ...(nm ? { zname: nm } : {}) }, sign: sign && !(had && had[1].sign) ? sign : '', old: { month: o.store.month, no: o.no, date: o.date, store: nm } });
};
/* The signature is the picture between "For …" and "Authorised Signatory" on the invoice: cut out, and its paper made clear. */
async function signIn(f) {
  const S = await import('./sheet.js'), at = await S.pdfWords(new Uint8Array(await f.arrayBuffer())), a = at.items.find(i => /authori[sz]ed signatory/i.test(i.t)), b = at.items.filter(i => /^for\b/i.test(i.t.trim()) && a && i.y < a.y && a.y - i.y < 160).pop(); if (!a || !b) return '';
  const c = at.canvas, k = c.width / at.w, x0 = Math.max(0, (Math.min(a.x, at.w - 230)) * k), y0 = (b.y + 3) * k, w = Math.min(c.width - x0, 260 * k), h = (a.y - a.h - 1) * k - y0; if (h < 12 || w < 40) return '';
  return cutInk(c, x0, y0, w, h);
}
export function cutInk(c, x0, y0, w, h) {
  const o = document.createElement('canvas'); o.width = Math.round(w); o.height = Math.round(h); const g = o.getContext('2d', { willReadFrequently: true }); g.drawImage(c, x0, y0, w, h, 0, 0, o.width, o.height); const d = g.getImageData(0, 0, o.width, o.height), p = d.data, L = []; for (let i = 0; i < p.length; i += 4) L.push(p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11);
  const sorted = [...L].sort((q, r) => q - r), paper = sorted[Math.floor(L.length * 0.8)], ink = sorted[Math.floor(L.length * 0.002)], span = Math.max(30, paper - ink); let X = o.width, Y = o.height, X2 = 0, Y2 = 0, n = 0;
  for (let i = 0; i < L.length; i++) { const v = Math.max(0, Math.min(1, (paper - L[i]) / span)), al = v < 0.22 ? 0 : Math.min(255, Math.round(v * 300)); p[i * 4 + 3] = al; if (al > 90) { const x = i % o.width, y = Math.floor(i / o.width); X = Math.min(X, x); X2 = Math.max(X2, x); Y = Math.min(Y, y); Y2 = Math.max(Y2, y); n++; } }
  if (n < 40 || n > L.length * 0.45 || X2 - X < 20) return ''; g.putImageData(d, 0, 0); const W = X2 - X + 5, H = Y2 - Y + 5, z = Math.min(1, 600 / W), q = document.createElement('canvas'); q.width = Math.round(W * z); q.height = Math.round(H * z); q.getContext('2d').drawImage(o, X - 2, Y - 2, W, H, 0, 0, q.width, q.height); const u = q.toDataURL('image/png'); return u.length < 180000 ? u : '';
}
A.signfile = async el => { const f = el.files[0], id = el.dataset.id; el.value = ''; if (!f) return; try { const S = await import('./sheet.js'), c = await S.drawnPicture(f), u = cutInk(c, 0, 0, c.width, c.height); if (!u) return toast('No clear signature was found. Sign on white paper and take the photo close and in good light.', true); await save(() => patch('biz', id, { sign: u, signOk: false }), 'Signature added. Switch it on to print it.'); render(true); } catch (e) { console.warn(e); toast('This picture could not be opened.', true); } };
A.signok = el => save(() => patch('biz', el.dataset.id, { signOk: el.checked }), el.checked ? 'It is printed on new and saved invoices now' : 'Not printed any more').then(() => render(true));
A.signdel = el => confirm('Remove the signature?', 'Remove', () => save(() => patch('biz', el.dataset.id, { sign: '', signOk: false }), 'Removed').then(() => render(true)));
