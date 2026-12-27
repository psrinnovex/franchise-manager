// PDF pages: payslips, and reports as clean tables. Loaded only when someone makes a PDF.
import * as C from './core.js';
const INK = [26, 20, 35], MUT = [107, 98, 117], BRAND = [74, 22, 165], SOFT = [241, 236, 250], LINE = [221, 216, 228], MARK = { P: [205, 235, 214], H: [255, 233, 168], A: [248, 205, 198], L: [207, 219, 251], O: [236, 233, 240] };
let font = null;
const b64 = async f => { const r = await fetch(new URL(`../vendor/${f}.ttf`, import.meta.url)); if (!r.ok) throw new Error('font'); const b = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const rs = n => (n < 0 ? '−₹' : '₹') + Math.abs(Math.round(n || 0)).toLocaleString('en-IN');
const plain = t => String(t ?? '').replace(/[^\u0020-\u007e\u00a0-\u017f\u2010-\u2015\u2018-\u201d\u2022\u2026\u20b9\u2212\n]+/g, '?');   // the PDF letters cover English names
export async function newDoc(land) {
  const { jsPDF, autoTable } = await import('../vendor/pdf.js'); font ??= await Promise.all([b64('anek-400'), b64('anek-700')]);
  const d = new jsPDF({ orientation: land ? 'landscape' : 'portrait', unit: 'mm', format: 'a4', compress: true });
  ['normal', 'bold'].forEach((w, i) => { d.addFileToVFS(`a${i}.ttf`, font[i]); d.addFont(`a${i}.ttf`, 'Anek', w); }); d.setFont('Anek', 'normal'); d.setProperties({ creator: 'PSHR INNOVEX' });
  return { d, table: o => autoTable(d, o) };
}
const say = (d, t, x, y, { size = 10, bold, color = INK, align, max } = {}) => { d.setFont('Anek', bold ? 'bold' : 'normal'); d.setFontSize(size); d.setTextColor(...color); d.text(plain(t), x, y, { ...(align ? { align } : {}), ...(max ? { maxWidth: max } : {}) }); };
// `where` is the store's address, for the papers that a person gets when they leave.
export function pageHead(d, title, sub, right = '', where = '') { const W = d.internal.pageSize.getWidth(); d.setFont('Anek', 'normal'); d.setFontSize(9); const at = where ? d.splitTextToSize(plain(where), W - 24).slice(0, 3) : [], more = at.length ? at.length * 4.2 + 1.3 : 0; d.setFillColor(...BRAND); d.rect(0, 0, W, 24 + more, 'F'); at.forEach((l, i) => say(d, l, 12, 23.6 + i * 4.2, { size: 9, color: [231, 222, 250] })); say(d, title, 12, 11.5, { size: 17, bold: true, color: [255, 255, 255] }); say(d, sub, 12, 18.5, { size: 10, color: [231, 222, 250] }); if (right) say(d, right, W - 12, 11.5, { size: 11, bold: true, color: [255, 255, 255], align: 'right' }); return 32 + more; }
export function pageFeet(d, left) { const n = d.getNumberOfPages(), W = d.internal.pageSize.getWidth(), H = d.internal.pageSize.getHeight(); for (let i = 1; i <= n; i++) { d.setPage(i); say(d, left, 12, H - 7, { size: 8, color: MUT }); say(d, `Page ${i} of ${n}`, W - 12, H - 7, { size: 8, color: MUT, align: 'right' }); } }
// cols: [{h, w, a: 'right'|'center'}], rows: [[...]], foot: [...]
export function grid(P, y, { cols, rows, foot, size = 8.5, marks, head, tight }) {
  P.table({ startY: y, margin: { left: 12, right: 12, top: 30, bottom: 14 }, head: [cols.map(c => plain(c.h))], body: rows.map(r => r.map(plain)), ...(foot ? { foot: [foot.map(plain)], showFoot: 'lastPage' } : {}), theme: 'grid', styles: { font: 'Anek', fontSize: size, textColor: INK, lineColor: LINE, lineWidth: 0.15, cellPadding: tight ? { vertical: 1.3, horizontal: 0.5 } : { vertical: 1.7, horizontal: 1.8 }, valign: 'middle', overflow: 'linebreak' }, headStyles: { fillColor: BRAND, textColor: 255, fontStyle: 'bold', halign: 'center' }, footStyles: { fillColor: SOFT, textColor: INK, fontStyle: 'bold' }, columnStyles: Object.fromEntries(cols.map((c, i) => [i, { halign: c.a || 'left', ...(c.w ? { cellWidth: c.w } : {}) }])),
    didParseCell: h => { if (h.section === 'foot' && cols[h.column.index].a) h.cell.styles.halign = cols[h.column.index].a; if (marks && h.section === 'body' && MARK[h.cell.raw] && h.column.index >= marks[0] && h.column.index < marks[1]) { h.cell.styles.fillColor = MARK[h.cell.raw]; h.cell.styles.fontStyle = 'bold'; } }, didDrawPage: h => { if (h.pageNumber > 1 && head) pageHead(P.d, ...head); } });
  return P.d.lastAutoTable.finalY + 7;
}
export function figures(d, y, list) { const W = d.internal.pageSize.getWidth() - 24, w = W / list.length; list.forEach(([v, l], i) => { d.setFillColor(...SOFT); d.roundedRect(12 + i * w, y, w - 3, 18, 2, 2, 'F'); say(d, v, 16 + i * w, y + 8.5, { size: 14, bold: true }); say(d, l, 16 + i * w, y + 14, { size: 8, color: MUT }); }); return y + 25; }
export const words = (d, t, y, o = {}) => { say(d, t, 12, y, { size: 9, color: MUT, max: d.internal.pageSize.getWidth() - 24, ...o }); return y + 5; };

/* One page for each person, with every line of the wage slip in Form V of the Code on Wages (Central) Rules, 2026.
   `rows` are salary rows, `who` gives the rest: {emp: {name, owner, store, address}, month, issued, code, parent, joined, pan, acct, bank, uan, esi, pays, paid, left, final}. */
export async function payslips(rows, who) {
  const P = await newDoc(), { d } = P, W = 210, mon = m => C.toDate(m + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }), dt = v => (typeof v === 'number' ? new Date(v) : C.toDate(v)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }), cap = '–';
  rows.forEach((r, i) => {
    if (i) d.addPage(); const w = who(r), e = w.emp || {}, own = e.name || `Mr. ${e.owner || w.owner}`, days = C.num(r.at.P) + C.num(r.at.H) / 2; const zep = r.zepto === 1; let y = pageHead(d, `${zep ? 'Incentive slip' : 'Payslip'}, ${mon(w.month)}`, zep ? 'Zepto pays the salary. This is what the franchise pays' : 'Wage slip in Form V, Code on Wages (Central) Rules, 2026', w.final ? '' : 'Not final');
    say(d, own, 12, y + 2, { size: 12, bold: true }); say(d, `Date: ${dt(w.issued)}`, W - 12, y + 2, { size: 10, align: 'right' }); const ad = `${e.store || w.store}, Zepto franchise store${e.address ? `. ${e.address}` : ''}`; d.setFontSize(9); const al = d.splitTextToSize(plain(ad), W - 24); al.forEach((t, j) => say(d, t, 12, y + 7 + j * 4.2, { size: 9, color: MUT })); y += 9 + al.length * 4.2; d.setDrawColor(...LINE); d.line(12, y, W - 12, y); y += 4;
    say(d, r.name, 12, y + 5, { size: 17, bold: true }); say(d, [w.job, r.shift && `${r.shift} shift`].filter(Boolean).join(', '), 12, y + 11, { size: 10.5, color: MUT }); y += 17;
    const { from, to } = w.span || C.monthRange(w.month), start = w.joined && w.joined > from ? w.joined : from, end = w.left && w.left < to ? w.left : to;
    const L = [['Father’s, mother’s or spouse’s name', w.parent || cap], ['Designation', w.job], ['Staff ID', w.code || cap], ['Bank account number', w.acct || cap], ['Bank', w.bank || cap], ['UAN', w.uan || cap], ['Wage period', `${dt(start)} to ${dt(end)}`], ['Joined on', w.joined ? dt(w.joined) : cap], ['PAN', w.pan ? C.hide(w.pan) : cap], ...(w.esi ? [['ESI number', w.esi]] : [])];
    L.forEach(([k, v], j) => { const x = 12 + (j % 3) * 63, yy = y + Math.floor(j / 3) * 11; say(d, k, x, yy, { size: 8, color: MUT }); say(d, v, x, yy + 4.8, { size: 10, bold: true, max: 60 }); }); y += Math.ceil(L.length / 3) * 11 + 1;
    const basic = r.mode === 'daily' ? r.rate : r.rate - C.num(r.bon); if (!zep) y = grid(P, y, { size: 9.5, cols: [{ h: 'Rate of wages', w: 46 }, { h: 'Basic', w: 35, a: 'right' }, { h: 'Dearness allowance', w: 35, a: 'right' }, { h: 'Allowances', w: 35, a: 'right' }, { h: 'Total', w: 35, a: 'right' }], rows: [[r.mode === 'daily' ? 'For a day' : 'For a month', rs(basic), cap, r.mode === 'daily' ? cap : rs(C.num(r.bon)), rs(r.rate)]] });
    y = figures(d, y - 2, [[String(days), 'days worked'], [String(r.at.H), 'half days'], [String(r.at.A), 'absent'], ...(C.num(r.un) + C.num(r.unAtt) ? [[String(r.unmarked), 'not marked']] : []), [String(r.at.L), 'paid leave'], [String(r.at.O), 'weekly off'], [String(Math.round(r.at.ot * 10) / 10), 'overtime hours']]);
    const lines = C.slipLines(r).slice(zep ? 1 : 0), plus = lines.filter(l => l[1] > 0), minus = lines.filter(l => l[1] < 0), n = Math.max(plus.length, minus.length), t = a => a.reduce((s, l) => s + l[1], 0); if (!zep) for (const [k, v] of [['PF', r.pf], ['ESI', r.esi]]) if (!C.num(v)) minus.push([k, 0]);
    y = grid(P, y, { size: 10, cols: [{ h: 'Earnings', w: 62 }, { h: 'Amount', w: 31, a: 'right' }, { h: 'Deductions', w: 62 }, { h: 'Amount', w: 31, a: 'right' }], rows: Array.from({ length: Math.max(n, minus.length) }, (_, j) => [plus[j] ? plus[j][0] : '', plus[j] ? rs(plus[j][1]) : '', minus[j] ? minus[j][0] : '', minus[j] ? rs(-minus[j][1]) : '']), foot: [zep ? 'Total' : 'Gross wages', rs(t(plus)), 'Total deductions', rs(-t(minus))] });
    d.setFillColor(...BRAND); d.roundedRect(12, y - 2, W - 24, 17, 2, 2, 'F'); say(d, zep ? (w.paid ? 'Incentive paid' : 'Incentive to pay') : w.paid ? 'Net wages paid' : 'Net wages to pay', 18, y + 8.8, { size: 13, color: [255, 255, 255] }); say(d, rs(r.net), W - 18, y + 9.4, { size: 20, bold: true, color: [255, 255, 255], align: 'right' }); y += 21;
    const pays = w.pays || []; if (pays.length) { y = grid(P, y, { size: 9.5, cols: [{ h: 'Paid on', w: 40 }, { h: 'How', w: 44 }, { h: 'Reference', w: 60 }, { h: 'Amount', w: 42, a: 'right' }], rows: pays.map(x => [dt(x.d), C.HOW[x.how] || cap, x.ref || cap, rs(x.a)]), ...(C.num(w.due) > 0 ? { foot: ['Still to pay', '', '', rs(w.due)] } : {}) }); } else if (w.paid) { say(d, `Paid on ${dt(w.paid)}.`, 12, y, { size: 10 }); y += 6; }
    if (r.weeks && r.weeks.length) { say(d, `Weekly incentives: ${r.weeks.map(([k, a, c]) => `week of ${C.nice(k)} ${rs(a)}${c ? ' (paid that week)' : ''}`).join(', ')}.`, 12, y, { size: 9, max: W - 24 }); y += 5 * Math.ceil(r.weeks.length / 3); }
    if (r.notes) { say(d, `Notes: ${r.notes}`, 12, y, { size: 9, max: W - 24 }); y += 6; }
    say(d, w.final ? 'This payslip was made by computer. It is right without a signature.' : 'This month is not closed yet, so the amounts can still change.', 12, y + 1, { size: 8.5, color: MUT });
  });
  pageFeet(d, 'Private. For this person only.'); return new Uint8Array(d.output('arraybuffer'));
}

/* ---------- when someone leaves ---------- */
const long = v => (typeof v === 'number' ? new Date(v) : C.toDate(v)).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }), monN = m => C.toDate(m + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
// The full and final settlement: what each month gave, the notice, and the amount paid.
export async function settlement(f, w) {
  const P = await newDoc(), { d } = P, W = 210; let y = pageHead(d, 'Full and final settlement', `${w.store}. Operated by Mr. ${w.owner}, franchise partner of Zepto`, '', w.address);
  say(d, w.name, 12, y + 4, { size: 18, bold: true }); say(d, w.job, 12, y + 10, { size: 10.5, color: MUT }); y += 17;
  const x = w.exit, L = [['Joined', w.joined && long(w.joined)], ['Last day', long(w.left)], ['How', x ? C.LEAVE[x.how] : ''], ['PAN', w.pan && C.hide(w.pan)], ['Bank account', w.acct && C.hide(w.acct)], [f.paid ? 'Paid on' : 'Pay by', long(f.paid || f.by)], ['Paid by', f.paid && [C.HOW[w.how], w.ref].filter(Boolean).join(', ')]].filter(q => q[1]);
  L.forEach(([k, v], j) => { const X = 12 + (j % 3) * 62, yy = y + Math.floor(j / 3) * 11; say(d, k, X, yy, { size: 8.5, color: MUT }); say(d, v, X, yy + 5, { size: 10.5, bold: true }); }); y += Math.ceil(L.length / 3) * 11 + 3;
  if (x && x.need) y = figures(d, y, [[String(f.need), 'notice days needed'], [String(f.served), 'days served'], [String(f.absent), 'absent in notice'], [String(f.short), x.how === 'store' ? 'days not given' : 'days not served']]);
  for (const m of Object.keys(f.rows).sort()) { const r = f.rows[m], S = C.slipLines(r), plus = S.filter(l => l[1] > 0), minus = S.filter(l => l[1] < 0), n = Math.max(plus.length, minus.length), t = a => a.reduce((s, l) => s + l[1], 0); say(d, monN(m), 12, y + 3, { size: 12, bold: true });
    y = grid(P, y + 6, { size: 10, cols: [{ h: 'Earnings', w: 62 }, { h: 'Amount', w: 31, a: 'right' }, { h: 'Taken off', w: 62 }, { h: 'Amount', w: 31, a: 'right' }], rows: Array.from({ length: n }, (_, j) => [plus[j] ? plus[j][0] : '', plus[j] ? rs(plus[j][1]) : '', minus[j] ? minus[j][0] : '', minus[j] ? rs(-minus[j][1]) : '']), foot: ['Total earned', rs(t(plus)), 'Total taken off', rs(-t(minus))] }); }
  if (y > 225) { d.addPage(); y = 20; } d.setFillColor(...BRAND); d.roundedRect(12, y - 1, W - 24, 18, 2, 2, 'F'); say(d, f.paid ? 'Paid in full and final settlement' : 'To pay in full and final settlement', 18, y + 10.3, { size: 12, color: [255, 255, 255] }); say(d, rs(f.net), W - 18, y + 11, { size: 20, bold: true, color: [255, 255, 255], align: 'right' }); y += 26;
  if (f.owed > 0) { say(d, `Notice not served that is not cut here: ${rs(f.owed)}.`, 12, y, { size: 9.5 }); y += 8; }
  say(d, 'I have received this amount for my work up to my last day.', 12, y, { size: 10 }); y += 24; say(d, 'Signature of the employee and date', 12, y, { size: 9, color: MUT }); say(d, `For ${w.store}`, W - 12, y, { size: 9, color: MUT, align: 'right' }); d.setDrawColor(...LINE); d.line(12, y - 5, 82, y - 5); d.line(W - 82, y - 5, W - 12, y - 5);
  pageFeet(d, 'Private. For this person only.'); return new Uint8Array(d.output('arraybuffer'));
}
export async function relieving(w) {
  const { d } = await newDoc(), W = 210, he = w.title === 'Ms.' || w.title === 'Mrs.' ? ['She', 'her'] : w.title === 'Mr.' ? ['He', 'his'] : ['They', 'their'], x = w.exit; let y = pageHead(d, 'Relieving and experience letter', `${w.store}. Operated by Mr. ${w.owner}, franchise partner of Zepto`, '', w.address) + 6;
  const p = t => { d.setFont('Anek', 'normal'); d.setFontSize(12); const L = d.splitTextToSize(plain(t), W - 40); L.forEach((l, i) => say(d, l, 20, y + i * 6.2, { size: 12 })); y += L.length * 6.2 + 5; };
  say(d, `Date: ${long(w.today)}`, W - 20, y, { size: 11, align: 'right' }); y += 14; say(d, 'To whom it may concern', 20, y, { size: 13, bold: true }); y += 11;
  p(`This is to certify that ${[w.title, w.name].filter(Boolean).join(' ')} worked with us as ${/^[aeiou]/i.test(w.job) ? 'an' : 'a'} ${w.job} at ${w.store}${w.address ? `, ${w.address}` : ''}, from ${long(w.joined)} to ${long(w.left)}.`);
  p(x && x.how === 'resign' ? `${he[0]} resigned${x.need && !x.short ? ', served the full notice period' : ''} and ${he[0] === 'They' ? 'are' : 'is'} relieved from ${he[1]} duties at the close of work on ${long(w.left)}.` : `${he[0]} ${he[0] === 'They' ? 'are' : 'is'} relieved from ${he[1]} duties from the close of work on ${long(w.left)}.`);
  p(`We wish ${w.name} well for the future.`); y += 22; d.setDrawColor(...LINE); d.line(20, y, 90, y); say(d, `Mr. ${w.owner}`, 20, y + 6, { size: 11, bold: true }); say(d, `Franchise partner, ${w.store}`, 20, y + 12, { size: 10, color: MUT }); say(d, 'Signature and seal', 20, y + 18, { size: 9, color: MUT });
  return new Uint8Array(d.output('arraybuffer'));
}
