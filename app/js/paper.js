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
export function pageHead(d, title, sub, right = '') { const W = d.internal.pageSize.getWidth(); d.setFillColor(...BRAND); d.rect(0, 0, W, 24, 'F'); say(d, title, 12, 11.5, { size: 17, bold: true, color: [255, 255, 255] }); say(d, sub, 12, 18.5, { size: 10, color: [231, 222, 250] }); if (right) say(d, right, W - 12, 11.5, { size: 11, bold: true, color: [255, 255, 255], align: 'right' }); return 32; }
export function pageFeet(d, left) { const n = d.getNumberOfPages(), W = d.internal.pageSize.getWidth(), H = d.internal.pageSize.getHeight(); for (let i = 1; i <= n; i++) { d.setPage(i); say(d, left, 12, H - 7, { size: 8, color: MUT }); say(d, `Page ${i} of ${n}`, W - 12, H - 7, { size: 8, color: MUT, align: 'right' }); } }
// cols: [{h, w, a: 'right'|'center'}], rows: [[...]], foot: [...]
export function grid(P, y, { cols, rows, foot, size = 8.5, marks, head, tight }) {
  P.table({ startY: y, margin: { left: 12, right: 12, top: 30, bottom: 14 }, head: [cols.map(c => plain(c.h))], body: rows.map(r => r.map(plain)), ...(foot ? { foot: [foot.map(plain)], showFoot: 'lastPage' } : {}), theme: 'grid', styles: { font: 'Anek', fontSize: size, textColor: INK, lineColor: LINE, lineWidth: 0.15, cellPadding: tight ? { vertical: 1.3, horizontal: 0.5 } : { vertical: 1.7, horizontal: 1.8 }, valign: 'middle', overflow: 'linebreak' }, headStyles: { fillColor: BRAND, textColor: 255, fontStyle: 'bold', halign: 'center' }, footStyles: { fillColor: SOFT, textColor: INK, fontStyle: 'bold' }, columnStyles: Object.fromEntries(cols.map((c, i) => [i, { halign: c.a || 'left', ...(c.w ? { cellWidth: c.w } : {}) }])),
    didParseCell: h => { if (h.section === 'foot' && cols[h.column.index].a) h.cell.styles.halign = cols[h.column.index].a; if (marks && h.section === 'body' && MARK[h.cell.raw] && h.column.index >= marks[0] && h.column.index < marks[1]) { h.cell.styles.fillColor = MARK[h.cell.raw]; h.cell.styles.fontStyle = 'bold'; } }, didDrawPage: h => { if (h.pageNumber > 1 && head) pageHead(P.d, ...head); } });
  return P.d.lastAutoTable.finalY + 7;
}
export function figures(d, y, list) { const W = d.internal.pageSize.getWidth() - 24, w = W / list.length; list.forEach(([v, l], i) => { d.setFillColor(...SOFT); d.roundedRect(12 + i * w, y, w - 3, 18, 2, 2, 'F'); say(d, v, 16 + i * w, y + 8.5, { size: 14, bold: true }); say(d, l, 16 + i * w, y + 14, { size: 8, color: MUT }); }); return y + 25; }
export const words = (d, t, y, o = {}) => { say(d, t, 12, y, { size: 9, color: MUT, max: d.internal.pageSize.getWidth() - 24, ...o }); return y + 5; };

/* One page for each person. `rows` are salary rows, `who` gives the rest: {store, owner, month, code, joined, pan, acct, uan, esi, paid, final}. */
export async function payslips(rows, who) {
  const P = await newDoc(), { d } = P, W = 210, mon = m => C.toDate(m + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }), dt = v => (typeof v === 'number' ? new Date(v) : C.toDate(v)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  rows.forEach((r, i) => {
    if (i) d.addPage(); const w = who(r); let y = pageHead(d, `Payslip, ${mon(w.month)}`, `${w.store}. Operated by Mr. ${w.owner}, franchise partner of Zepto`, w.final ? '' : 'Not final');
    say(d, r.name, 12, y + 4, { size: 18, bold: true }); say(d, [w.job, r.shift && `${r.shift} shift`].filter(Boolean).join(', '), 12, y + 10, { size: 10.5, color: MUT }); y += 17;
    const L = [['Staff ID', w.code], ['Joined', w.joined && dt(w.joined)], ['PAN', w.pan && C.hide(w.pan)], ['Bank account', w.acct && C.hide(w.acct)], ['UAN', w.uan], ['ESI number', w.esi], ['Paid on', w.paid && dt(w.paid)]].filter(x => x[1]);
    L.forEach(([k, v], j) => { const x = 12 + (j % 3) * 62, yy = y + Math.floor(j / 3) * 11; say(d, k, x, yy, { size: 8.5, color: MUT }); say(d, v, x, yy + 5, { size: 10.5, bold: true }); }); if (L.length) y += Math.ceil(L.length / 3) * 11 + 3;
    y = figures(d, y, [[String(C.num(r.at.P) + C.num(r.at.H) / 2), 'days worked'], [String(r.at.H), 'half days'], [String(r.at.A), 'absent'], [String(r.at.L), 'paid leave'], [String(r.at.O), 'weekly off'], [String(Math.round(r.at.ot * 10) / 10), 'overtime hours']]);
    const lines = C.slipLines(r), plus = lines.filter(l => l[1] > 0), minus = lines.filter(l => l[1] < 0), n = Math.max(plus.length, minus.length), t = a => a.reduce((s, l) => s + l[1], 0);
    y = grid(P, y, { size: 10.5, cols: [{ h: 'Earnings', w: 62 }, { h: 'Amount', w: 31, a: 'right' }, { h: 'Taken off', w: 62 }, { h: 'Amount', w: 31, a: 'right' }], rows: Array.from({ length: n }, (_, j) => [plus[j] ? plus[j][0] : '', plus[j] ? rs(plus[j][1]) : '', minus[j] ? minus[j][0] : '', minus[j] ? rs(-minus[j][1]) : '']), foot: ['Total earned', rs(t(plus)), 'Total taken off', rs(-t(minus))] });
    d.setFillColor(...BRAND); d.roundedRect(12, y - 1, W - 24, 18, 2, 2, 'F'); say(d, w.paid ? 'Paid' : 'To pay', 18, y + 10.3, { size: 13, color: [255, 255, 255] }); say(d, rs(r.net), W - 18, y + 11, { size: 20, bold: true, color: [255, 255, 255], align: 'right' }); y += 25;
    if (r.weeks && r.weeks.length) { say(d, `Weekly incentives: ${r.weeks.map(([k, a, c]) => `week of ${C.nice(k)} ${rs(a)}${c ? ' (paid that week)' : ''}`).join(', ')}.`, 12, y, { size: 9.5, max: W - 24 }); y += 6 * Math.ceil(r.weeks.length / 3); }
    if (r.notes) { say(d, `Notes: ${r.notes}`, 12, y, { size: 9.5, max: W - 24 }); y += 7; }
    say(d, w.final ? 'This payslip was made by computer. It is right without a signature.' : 'This month is not closed yet, so the amounts can still change.', 12, y + 2, { size: 9, color: MUT });
  });
  pageFeet(d, 'Private. For this person only.'); return new Uint8Array(d.output('arraybuffer'));
}
