// Draws the tax invoice as a PDF page, in the same layout as the owner's own invoice. Loaded only when an invoice is made.
import { num } from './core.js';
import { money2, longMonth, shortMonth, dmyLong, linesOf, inWords, STATES, HEADS, ATT } from './bill.js';
const INK = [27, 31, 36], MUT = [91, 100, 112], NAVY = [31, 58, 95], PALE = [238, 241, 245], BAND = [221, 228, 238], LINE = [184, 192, 202], THIN = [220, 225, 231], L = 39.7, R = 555.6;
let font = null;
const b64 = async f => { const r = await fetch(new URL(`../vendor/${f}.ttf`, import.meta.url)); if (!r.ok) throw new Error('font'); const b = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const plain = t => String(t ?? '').replace(/[^\u0020-\u007e\u00a0-\u00ff\u2010-\u2015\u2018-\u201d\u2022\u2026\u20b9\u2212]+/g, ' ');
const n0 = v => num(v).toLocaleString('en-IN'), state = g => STATES[Number(String(g || '').slice(0, 2))] || '';

export async function invoicePdf(v, { sign = '', copy = 'ORIGINAL FOR RECIPIENT', cancelled = false, slab = '' } = {}) {
  const { jsPDF } = await import('../vendor/pdf.js'); font ??= await Promise.all([b64('invoice-400'), b64('invoice-700')]);
  // Drawn once to see how tall it is. A very long bill is then drawn a little smaller, so it always fits one page.
  const tall = draw(new jsPDF({ unit: 'pt', format: 'a4' }), 1), k = tall > 806 ? 806 / tall : 1, d = new jsPDF({ unit: 'pt', format: 'a4', compress: true }); draw(d, k);
  d.setProperties({ title: `Tax Invoice ${v.no}`, subject: `Zepto payout ${longMonth(v.month)} – ${v.store.name}`, author: v.seller.name, creator: 'PSHR INNOVEX' });
  return new Uint8Array(d.output('arraybuffer'));

  function draw(d, S) {
    ['normal', 'bold'].forEach((w, i) => { d.addFileToVFS(`c${i}.ttf`, font[i]); d.addFont(`c${i}.ttf`, 'FMInvoice', w); });
    const b = v.bill, s = v.seller, y0 = s.buyer || {}, set = (z, bold, c = INK) => { d.setFont('FMInvoice', bold ? 'bold' : 'normal'); d.setFontSize(z * S); d.setTextColor(...c); };
    // y is the bottom of the letters' box, as in the first invoice. a: 'r' for right, 'c' for centre.
    const say = (t, x, y, z = 8.6, { bold, c, a } = {}) => { set(z, bold, c); d.text(plain(t), x, (y - z * 0.25) * S, a ? { align: a === 'r' ? 'right' : 'center' } : {}); return x + d.getTextWidth(plain(t)); };
    const run = (P, x, y, z = 8.6) => { for (const [t, bold, c] of P) if (t) x = say(t, x, y, z, { bold, c }); return x; };
    const wrap = (t, w, z, bold) => { set(z, bold); return d.splitTextToSize(plain(t), w); };
    const box = (x, y, X, Y, c) => { d.setFillColor(...c); d.rect(x, y * S, X - x, (Y - y) * S, 'F'); }, rule = (x, y, X, Y, c = LINE, w = 0.8) => { d.setDrawColor(...c); d.setLineWidth(w * S); d.line(x, y * S, X, Y * S); }, frame = (x, y, X, Y, c, w) => { rule(x, y, X, y, c, w); rule(x, Y, X, Y, c, w); rule(x, y, x, Y, c, w); rule(X, y, X, Y, c, w); };
    const sep = '   |   ', mon = b.month || v.month, tag = shortMonth(mon).slice(0, 3).toUpperCase();

    /* the seller */
    say(s.name, L, 56.1, 15, { bold: true }); say('TAX INVOICE', R, 63.6, 21, { bold: true, c: NAVY, a: 'r' }); say(cancelled ? 'CANCELLED' : copy, R, 74.1, 7.8, { bold: true, c: cancelled ? [190, 30, 30] : MUT, a: 'r' });
    let y = 57.1; for (const t of String(s.address || '').split('\n').flatMap(t => wrap(t, 300, 8.6))) { y += 11; say(t, L, y); }
    y += 14; run([['GSTIN:', 1], [` ${s.gstin}`], ...(s.pan ? [[sep], ['PAN:', 1], [` ${s.pan}`]] : [])], L, y); y += 11; run([['State:', 1], [` ${state(s.gstin)}${sep}`], ['State Code:', 1], [` ${s.gstin.slice(0, 2)}`]], L, y);
    y = Math.max(y + 7.2, 90); rule(L, y, R, y, NAVY, 1.6);

    /* the buyer, and the invoice's own details */
    const t1 = y + 7; let a = t1 + 15.8; say('BILL TO (RECIPIENT)', 47.7, a, 7.8, { bold: true, c: MUT }); a += 14.2; run([[y0.name, 1], [y0.was ? ` ${y0.was}` : '', 0, MUT]], 47.7, a, 9.6); a += 0.2; for (const t of String(y0.address || '').split('\n').flatMap(t => wrap(t, 280, 8.6))) { a += 11; say(t, 47.7, a); }
    a += 14; run([['GSTIN:', 1], [` ${y0.gstin}`], ...(y0.pan ? [[sep], ['PAN:', 1], [` ${y0.pan}`]] : [])], 47.7, a); if (y0.cin) { a += 11; run([['CIN:', 1], [` ${y0.cin}`]], 47.7, a); } a += 11; run([['State:', 1], [` ${state(y0.gstin)}${sep}`], ['State Code:', 1], [` ${String(y0.gstin).slice(0, 2)}`]], 47.7, a);
    if (v.store.code || v.store.poc) { a += 14; run([...(v.store.code ? [['Vendor Code:', 1], [` ${v.store.code}`]] : []), ...(v.store.code && v.store.poc ? [[sep]] : []), ...(v.store.poc ? [['Zepto POC:', 1], [` ${v.store.poc}`]] : [])], 47.7, a); }
    let c = t1 + 4.8; const D = [['Invoice No.', v.no, 1], ['Invoice Date', dmyLong(v.date), 1], ['Place of Supply', `${state(y0.gstin)} (${String(y0.gstin).slice(0, 2)})`], ['Reverse Charge (RCM)', 'No'], ['Payout Month', longMonth(mon)], ['Service Period', `${dmyLong(v.period[0])} to ${dmyLong(v.period[1])}`], ...(v.store.agreement ? [['Agreement', 'Franchisee Agmt. dt.', 0, dmyLong(v.store.agreement)]] : [])];
    for (const [k, t, bold, more] of D) { c += 13; say(k, 346.9, c); say(t, 440.1, c, 8.6, { bold }); if (more) { c += 11; say(more, 440.1, c); } }
    y = Math.max(a + 11.8, c + 7.2); frame(L, t1, R, y); rule(338.9, t1, 338.9, y);

    /* the store */
    y += 6; box(L, y, R, y + 30, PALE); [['STORE', v.store.name], ['CITY / ZONE', [b.city, b.zone].filter(Boolean).join(' / ')], ['FRANCHISE MODEL', b.model], [`ORDERS · OPD (${tag})`, [b.orders, b.opd].filter(x => num(x)).map(n0).join(' · ')], [`GSV (${tag})`, num(b.gsv) ? `₹${n0(b.gsv)}` : '']].forEach(([k, t], i) => { const x = 47.7 + i * 103.18; say(k, x, y + 13.8, 7.8, { bold: true, c: MUT }); say(t || '–', x, y + 24.8); }); y += 39;

    /* the service */
    const name = wrap(`Franchisee services (dark store operations & manpower) for Zepto store ${v.store.name} – ${longMonth(mon)} – Final Net Payout as per Zepto payout sheet`, 312, 9.6), where = v.store.address ? wrap(`Store premises: ${v.store.address}`, 312, 7.4) : [];
    box(L, y, R, y + 20, BAND); say('#', 52.55, y + 14.8, 8.6, { bold: true, a: 'c' }); say('Description of Service', 71.5, y + 14.8, 8.6, { bold: true }); say('SAC', 421.5, y + 14.8, 8.6, { bold: true, a: 'c' }); say('Taxable Value (₹)', 549.6, y + 14.8, 8.6, { bold: true, a: 'r' });
    const top = y + 20; let e = top + 3.6; name.forEach(t => { e += 12.4; say(t, 71.5, e, 9.6); }); e += 1.5; where.forEach(t => { e += 9.2; say(t, 71.5, e, 7.4, { c: MUT }); }); e += 4.9; const m = (top + e) / 2 + 5.3; say('1', 52.55, m, 9.6, { a: 'c' }); say(s.sac || '998599', 421.5, m, 9.6, { a: 'c' }); say(money2(v.taxable), 549.6, m, 9.6, { bold: true, a: 'r' }); frame(L, y, R, e); rule(L, top, R, top); y = e;

    /* how the payout was worked out */
    y += 17.8; say(`PAYOUT WORKING – AS PER ZEPTO PAYOUT SHEET, ${longMonth(mon).toUpperCase()}`, 45.7, y, 7.8, { bold: true, c: MUT }); y += 3.2;
    const P = linesOf(b, 'plus'), M = linesOf(b, 'minus'), H = HEADS.filter(([k]) => num((b.heads || {})[k])).map(([k, l]) => `${{ sinc: 'Shift in-charge', guard: 'Security guards' }[k] || l} ${n0(b.heads[k])}`).join(' · '), A = ATT.filter(([k]) => num((b.att || {})[k])).map(([, l]) => l.replace(/Attendance.*Incentive/, 'attendance incentive').replace(/Joining Bonus- /, 'Joining bonus ')).join(' · '), sub = { man: H, inc: A, slab: num(b.opd) ? `OPD ${n0(b.opd)}${slab ? ` – slab ${slab}` : ''}` : '' };
    const half = (x, X, head, rows, nil, total, val, sg) => {
      let q = y; const tx = x + 6, tr = X - 6; box(x, q, X, q + 17.6, PALE); say(head, tx, q + 13.9, 8.6, { bold: true, c: NAVY }); q += 17.6; const lines = [];
      rows.forEach(([k, t, n], i) => { const more = sub[k] ? wrap(sub[k], 176, 7.4) : [], lab = wrap(t, X - x - 78, 9.2); if (i) lines.push(q); let z = q + 14.1 - 11; lab.forEach(l => { z += 11; say(l, tx, z, 9.2); }); more.forEach(l => { z += 9.2; say(l, tx, z, 7.4, { c: MUT }); }); const h = 17 + 11 * (lab.length - 1) + 9.2 * more.length; say(money2(n * sg), tr, q + 14.1 + (h - 17) / 2, 9.2, { a: 'r' }); q += h; });
      if (nil.length) { if (rows.length) lines.push(q); let z = q + 2.7; wrap(`Nil: ${nil.join(', ')}`, X - x - 13, 7.4).forEach(l => { z += 9.2; say(l, tx, z, 7.4, { c: MUT }); }); q = z + 2.9; }
      box(x, q, X, q + 17, PALE); say(total, tx, q + 14.1, 9.2, { bold: true }); say(money2(val), tr, q + 14.1, 9.2, { bold: true, a: 'r' }); lines.forEach(l => rule(x, l, X, l, THIN, 0.4)); rule(x, q, X, q); frame(x, y, X, q + 17); return q + 17;
    };
    const minus = num(b.adj) - num(b.net); y = Math.max(half(L, 292.6, 'A. PAYOUT COMPONENTS', P.on, P.nil, 'Final Adjusted Payout (A)', num(b.adj), 1), half(302.6, R, 'B. LESS: DEDUCTIONS', M.on, M.nil, 'Total Deductions (B)', -minus, -1)) + 5;
    box(L, y, R, y + 23.4, BAND); frame(L, y, R, y + 23.4, NAVY, 1); say('Final Net Payout (A − B) = Taxable Value', 47.7, y + 17, 9.6, { bold: true }); say(`${money2(b.adj)} − ${money2(minus)} = ${money2(v.taxable)}`, 547.6, y + 17, 9.6, { bold: true, a: 'r' }); y += 31.4;

    /* the tax and the total */
    let g = y - 3, w = y + 10.8; const T = [['Taxable Value (Final Net Payout)', v.taxable], ...(v.same ? [[`CGST @ ${v.rate / 2}%`, v.cgst], [`SGST @ ${v.rate / 2}%`, v.sgst]] : [[`IGST @ ${v.rate}%`, v.igst]])]; for (const [k, n] of T) { g += 17.6; say(k, 434.9, g, 9.6, { a: 'r' }); say(money2(n), 547.6, g, 9.6, { a: 'r' }); }
    rule(287.3, g + 3, R, g + 3, THIN, 0.6); g += 17.6; say(v.same ? 'GST Amount (CGST + SGST)' : 'GST Amount (IGST)', 434.9, g, 9.6, { bold: true, a: 'r' }); say(money2(v.gst), 547.6, g, 9.6, { bold: true, a: 'r' }); g += 3; box(287.3, g, R, g + 26, BAND); rule(287.3, g, R, g); say('Total Amount incl. GST (₹)', 434.9, g + 20.4, 11.5, { bold: true, a: 'r' }); say(money2(v.total), 547.6, g + 20.4, 11.5, { bold: true, a: 'r' }); g += 26; frame(287.3, y, R, g);
    say('Total amount incl. GST (in words):', L, w, 8.6, { bold: true }); wrap(inWords(v.total), 232, 9.6).forEach((t, i) => { w += i ? 12.4 : 12.2; say(t, L, w, 9.6); });
    w += 19.2; const dec = `Certified that the particulars given above are true and correct and the amount indicated represents the price actually charged. Tax is not payable on reverse charge basis.${s.court ? ` Subject to ${s.court} jurisdiction.` : ''}`, x1 = say('Declaration:', L, w, 8.6, { bold: true }), W = 236, lead = Math.ceil((x1 - L) / d.getTextWidth(' ')); set(8.6); wrap(' '.repeat(lead + 1).replace(/ /g, '\u00a0') + dec, W, 8.6).forEach((t, i) => { if (i) w += 11; i ? say(t, L, w) : say(t.replace(/^\u00a0+/, ''), x1 + 2, w); });
    y = Math.max(g, w + 3); say('', 0, 0); set(9.6, true); const wn = d.getTextWidth(plain(s.name)); say(s.name, R, y + 23, 9.6, { bold: true, a: 'r' }); say('For ', R - wn, y + 23, 9.6, { a: 'r' });
    if (sign) { try { const p = d.getImageProperties(sign), z = Math.min(149.5 / p.width, 40.4 / p.height); d.addImage(sign, 'PNG', 560 - p.width * z, (y + 28.9 + (40.4 - p.height * z)) * S, p.width * z, p.height * z * S); } catch (er) { console.warn(er); } }
    say('Proprietor / Authorised Signatory', R, y + 71.4, 9.6, { bold: true, a: 'r' }); return y + 78;
  }
}
