// Excel files: writes clean .xlsx reports, and reads the .xlsx, .csv or saved web table that Zepto gives.
import { read } from './reader.js';
import { norm } from './core.js';
import { measure, block, wrap, ARROW, PAD } from './fit.js';
const x = t => String(t ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const col = i => (i >= 26 ? col(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
const serial = d => Math.round((Date.UTC(...d.split('-').map((v, i) => Number(v) - (i === 1 ? 1 : 0))) - Date.UTC(1899, 11, 30)) / 864e5);
const IN = r => `[>=10000000]${r}##\\,##\\,##\\,##0;[>=100000]${r}##\\,##\\,##0;${r}##,##0`;
// Cell looks, by name: font, fill, border, number format, alignment.
const FMT = { rs: [164, IN('"₹"')], int: [165, IN('')], one: [166, '#,##0.0'], date: [167, 'dd mmm yyyy'], pct: [168, '0.0"%"'], two: [169, '#,##0.00'] };
const LOOK = [['', 0, 0, 0, 0, 'l'], ['title', 1, 0, 0, 0, 'w'], ['sub', 2, 0, 0, 0, 'w'], ['head', 3, 2, 1, 0, 'h'], ['s', 0, 0, 1, 0, 'l'], ['int', 0, 0, 1, 165, 'r'], ['rs', 0, 0, 1, 164, 'r'], ['one', 0, 0, 1, 166, 'r'], ['date', 0, 0, 1, 167, 'c'], ['pct', 0, 0, 1, 168, 'r'], ['id', 0, 0, 1, 49, 'l'], ['c', 0, 0, 1, 0, 'c'],
  ['P', 4, 3, 1, 0, 'c'], ['H', 4, 4, 1, 0, 'c'], ['A', 4, 5, 1, 0, 'c'], ['L', 4, 6, 1, 0, 'c'], ['O', 0, 7, 1, 0, 'c'], ['t-s', 4, 8, 2, 0, 'l'], ['t-int', 4, 8, 2, 165, 'r'], ['t-rs', 4, 8, 2, 164, 'r'], ['t-one', 4, 8, 2, 166, 'r'], ['note', 2, 0, 0, 0, 'w'], ['big', 5, 0, 1, 164, 'r'], ['b', 4, 0, 1, 0, 'l'], ['bint', 4, 0, 1, 165, 'r'], ['num', 0, 0, 1, 0, 'r'], ['two', 0, 0, 1, 169, 'r'], ['no', 0, 0, 1, 165, 'c'], ['long', 0, 0, 1, 0, 'm'], ['blong', 4, 0, 1, 0, 'm']];
const S = Object.fromEntries(LOOK.map((l, i) => [l[0], i]));
const styles = () => { const al = { l: '<alignment vertical="center"/>', r: '<alignment horizontal="right" vertical="center"/>', c: '<alignment horizontal="center" vertical="center"/>', h: '<alignment horizontal="center" vertical="center" wrapText="1"/>', w: '<alignment vertical="top" wrapText="1"/>', m: '<alignment vertical="center" wrapText="1"/>' }, f = (b, z, c) => `<font>${b ? '<b/>' : ''}<sz val="${z}"/><color rgb="FF${c}"/><name val="Calibri"/><family val="2"/></font>`, fill = c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`, side = (n, st, c) => `<${n} style="${st}"><color rgb="FF${c}"/></${n}>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="${Object.keys(FMT).length}">${Object.values(FMT).map(([i, c]) => `<numFmt numFmtId="${i}" formatCode="${x(c)}"/>`).join('')}</numFmts><fonts count="6">${f(0, 11, '1A1423')}${f(1, 16, '4A16A5')}${f(0, 10, '6B6275')}${f(1, 11, 'FFFFFF')}${f(1, 11, '1A1423')}${f(1, 14, '1A1423')}</fonts><fills count="9"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${['4A16A5', 'CDEBD6', 'FFE9A8', 'F8CDC6', 'CFDBFB', 'ECE9F0', 'F1ECFA'].map(fill).join('')}</fills><borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border>${['left', 'right', 'top', 'bottom'].map(n => side(n, 'thin', 'DDD8E4')).join('')}<diagonal/></border><border>${side('left', 'thin', 'DDD8E4')}${side('right', 'thin', 'DDD8E4')}${side('top', 'medium', '4A16A5')}${side('bottom', 'thin', 'DDD8E4')}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${LOOK.length}">${LOOK.map(([, fo, fi, bo, nf, a]) => `<xf numFmtId="${nf}" fontId="${fo}" fillId="${fi}" borderId="${bo}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${al[a]}</xf>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`; };
const clean = n => String(n).replace(/[\\/*?:[\]']/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 31) || 'Sheet';

/* sheets: [{name, title, sub, cols: [{h, w, t, sum}], rows, notes, freeze, tall}]
   t is how the column looks: s text, id text kept exactly (account numbers), int, rs rupees, one, pct, date (2026-12-25), c centre, mark P/H/A/L/O, no the running number of a list (no filter, so 1, 2, 3 stay in order when the list is sorted).
   w is a wish. fit.js measures the words: a column is as wide as what is in it, and long text goes on in a second line.
   freeze is how many columns stand still. On a phone fewer do, when they would leave no room for the others. The heading is row 1 (title) and 2 (sub), above the columns that stand still; the names of the columns are always row 4.
   A cell may also be {v, t} to look different from its column. */
export async function workbook(sheets) {
  const { zipSync, strToU8 } = await import('../vendor/fflate.js'), strs = new Map(), str = v => { const k = x(v); if (!strs.has(k)) strs.set(k, strs.size); return strs.get(k); };
  const names = []; for (const s of sheets) { let n = clean(s.name), i = 2; while (names.some(y => y.toLowerCase() === n.toLowerCase())) n = `${clean(s.name).slice(0, 28)} ${i++}`; names.push(n); }
  let used = 0; const cell = (r, c, v, t) => {
    const at = col(c) + r; if (v && typeof v === 'object') { t = v.t || t; v = v.v; } if (v === null || v === undefined || v === '') return t === 'plain' ? '' : `<c r="${at}" s="${S[t] ?? S.s}"/>`;
    if (t === 'mark') return used++, `<c r="${at}" s="${S[v] ?? S.c}" t="s"><v>${str(v)}</v></c>`;
    if (t === 'date' && /^\d{4}-\d\d-\d\d$/.test(v)) return `<c r="${at}" s="${S.date}"><v>${serial(v)}</v></c>`;
    if (typeof v === 'number' && Number.isFinite(v) && t !== 'id') return `<c r="${at}" s="${S[t] ?? S.num}"><v>${v}</v></c>`;
    used++; return `<c r="${at}" s="${S[['int', 'rs', 'one', 'two', 'pct', 'date'].includes(t) ? 's' : t] ?? S.s}" t="s"><v>${str(v)}</v></c>`;
  };
  const xml = sheets.map((s, n) => {
    const head = s.title ? 4 : 1, L = [], first = head + 1, last = head + s.rows.length, W = s.cols.length, merge = [], from = s.cols[0].t === 'no' ? 1 : 0, sift = s.rows.length > 1 && !s.nofilter, arrow = j => sift && j >= from, z = measure(s, arrow), at0 = s.cols.findIndex(c => c.t !== 'no');
    const row = (r, ht, cells, free) => L.push(`<row r="${r}" ht="${Math.min(409, ht)}"${free ? '' : ' customHeight="1"'}>${cells}</row>`), over = (r, t, look, size, line, least) => { const T = block(t, z.room, size, look === 'title'); if (z.span > 1) merge.push(`A${r}:${col(z.span - 1)}${r}`); row(r, Math.max(least, T.length * line + 4), cell(r, 0, T.join('\n'), look)); };
    if (s.title) { over(1, s.title, 'title', 16, 21, 26); over(2, s.sub || '', 'sub', 10, 13.5, 16); row(3, 8, ''); }
    row(head, Math.max(s.tall || 32, 15 * Math.max(...s.cols.map((c, j) => wrap(c.h, z.w[j] - PAD + 0.1 - (arrow(j) ? ARROW : 0), 11, true).length)) + 4), s.cols.map((c, i) => cell(head, i, c.h, 'head')).join(''));
    s.rows.forEach((r, i) => { let n = 1; const x1 = s.cols.map((c, j) => { let v = r[j], t = c.t || 's'; if (z.wraps.includes(j)) { if (v && typeof v === 'object') { t = v.t || t; v = v.v; } n = Math.max(n, wrap(v ?? '', z.w[j] - PAD).length); t = t === 'b' ? 'blong' : t === 's' ? 'long' : t; } return cell(first + i, j, v, t); }); row(first + i, Math.max(19, n * 15 + 4), x1.join(''), !r.length); });   // an empty row of a form grows with what is typed in it
    let at = last; if (s.rows.length > 1 && s.cols.some(c => c.sum)) { at++; row(at, 22, s.cols.map((c, j) => (c.sum ? `<c r="${col(j)}${at}" s="${S['t-' + (['int', 'rs', 'one'].includes(c.t) ? c.t : 'int')]}"><f>SUM(${col(j)}${first}:${col(j)}${last})</f><v>${Math.round(s.rows.reduce((a, r) => a + (Number(r[j] && typeof r[j] === 'object' ? r[j].v : r[j]) || 0), 0) * 100) / 100}</v></c>` : cell(at, j, j === at0 ? 'Total' : '', 't-s'))).join('')); }
    for (const t of s.notes || []) { at += at === last || t === (s.notes || [])[0] ? 2 : 1; over(at, t, 'note', 10, 13.5, 17); }
    const { fx } = z, tl = `${col(fx)}${first}`, pane = fx ? 'bottomRight' : 'bottomLeft', ids = s.cols.map((c, j) => (c.t === 'id' && s.rows.length ? `${col(j)}${first}:${col(j)}${last}` : '')).filter(Boolean).join(' ');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><tabColor rgb="FF4A16A5"/><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${col(W - 1)}${at}"/><sheetViews><sheetView showGridLines="0" workbookViewId="0"${n ? '' : ' tabSelected="1"'}><pane${fx ? ` xSplit="${fx}"` : ''} ySplit="${head}" topLeftCell="${tl}" activePane="${pane}" state="frozen"/>${fx ? `<selection pane="topRight" activeCell="${col(fx)}1" sqref="${col(fx)}1"/><selection pane="bottomLeft" activeCell="A${first}" sqref="A${first}"/>` : ''}<selection pane="${pane}" activeCell="${tl}" sqref="${tl}"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${z.w.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${L.join('')}</sheetData>${sift ? `<autoFilter ref="${col(from)}${head}:${col(W - 1)}${last}"/>` : ''}${merge.length ? `<mergeCells count="${merge.length}">${merge.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${W > 6 ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;L${x(String(s.title || s.name).replace(/&/g, '&&'))}&amp;RPage &amp;P of &amp;N</oddFooter></headerFooter>${ids ? `<ignoredErrors><ignoredError sqref="${ids}" numberStoredAsText="1"/></ignoredErrors>` : ''}</worksheet>`;
  });
  const q = n => `'${n}'`, titles = sheets.map((s, i) => { const h = s.title ? 4 : 1; return `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">${x(q(names[i]))}!$${h}:$${h}</definedName>${s.rows.length > 1 && !s.nofilter ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">${x(q(names[i]))}!$${s.cols[0].t === 'no' ? 'B' : 'A'}$${h}:$${col(s.cols.length - 1)}$${h + s.rows.length}</definedName>` : ''}`; }).join('');
  const z = { '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${xml.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
    'docProps/core.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${x(sheets[0].title || names[0])}</dc:title><dc:creator>PSHR INNOVEX</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`,
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"/></bookViews><sheets>${names.map((n, i) => `<sheet name="${x(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${titles}</definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
    'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${xml.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${xml.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId${xml.length + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>`,
    'xl/styles.xml': styles(), 'xl/sharedStrings.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${used + strs.size}" uniqueCount="${strs.size}">${[...strs.keys()].map(k => `<si><t xml:space="preserve">${k}</t></si>`).join('')}</sst>` };
  xml.forEach((s, i) => { z[`xl/worksheets/sheet${i + 1}.xml`] = s; });
  return zipSync(Object.fromEntries(Object.entries(z).map(([k, v]) => [k, strToU8(v)])), { level: 6 });
}

/* ---------- reading ---------- */
const E = kind => Object.assign(new Error(kind), { kind });
export function csvRows(text) {
  text = text.replace(/^\ufeff/, ''); const line = text.slice(0, 4000).split(/\r?\n/).slice(0, 10).join('\n'), n = c => line.split(c).length, d = ['\t', ',', ';', '|'].sort((a, b) => n(b) - n(a))[0], out = [[]]; let v = '', q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i]; if (q) { if (c === '"') { if (text[i + 1] === '"') { v += '"'; i++; } else q = false; } else v += c; } else if (c === '"' && !v.trim()) { q = true; v = ''; } else if (c === d) { out[out.length - 1].push(v.trim()); v = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; out[out.length - 1].push(v.trim()); v = ''; out.push([]); } else v += c; }
  out[out.length - 1].push(v.trim()); return out.filter(r => r.some(Boolean));
}
const tableRows = d => [...d.querySelectorAll('table')].map(t => [...t.rows].map(r => [...r.cells].map(c => c.textContent.trim())));
// A big sheet, as text: the browser's own reader needs several seconds and a lot of memory for thousands of rows. Gives null when the file is written in another way.
export function quickRows(xml, S0) {
  if (!/<row[\s>]/.test(xml)) return null; const un = s => s.replace(/&(?:lt|gt|quot|apos|amp|#(\d+)|#x([\da-f]+));/gi, (m, d, h) => (d ? String.fromCodePoint(Number(d)) : h ? String.fromCodePoint(parseInt(h, 16)) : { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&amp;': '&' }[m.toLowerCase()])), out = [], at = new Map();
  const place = s => { let i = at.get(s); if (i === undefined) at.set(s, i = [...s].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1); return i; }, R = /<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g, Q = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g; let r;
  while ((r = R.exec(xml)) && out.length < 60000) { const o = []; let c; Q.lastIndex = 0; if (r[1]) while ((c = Q.exec(r[1]))) { const ref = c[1].match(/\br="([A-Z]+)\d/i), i = ref ? place(ref[1].toUpperCase()) : o.length, ty = (c[1].match(/\bt="(\w+)"/) || [])[1], v = ((c[2] || '').match(/<v\b[^>]*>([\s\S]*?)<\/v>/) || [])[1]; if (i > 200) continue; o[i] = ty === 'inlineStr' ? un([...(c[2] || '').matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join('')) : ty === 's' ? S0[Number(v)] ?? '' : v === undefined ? '' : ty === 'str' || ty === 'e' ? un(v) : ty === 'b' ? (v === '1' ? 'TRUE' : 'FALSE') : Number(v); } out.push(Array.from(o, v => v ?? '')); }
  return out;
}
async function xlsxRows(buf) {
  const { unzipSync, strFromU8 } = await import('../vendor/fflate.js'); let z;
  try { z = unzipSync(buf, { filter: f => /^xl\/(workbook\.xml|sharedStrings\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/i.test(f.name) && f.originalSize < 4e7 }); } catch { throw E('open'); }
  const all = (n, t) => [...n.getElementsByTagNameNS('*', t)], part = p => z[p] || z[Object.keys(z).find(k => k.toLowerCase() === p.toLowerCase())], doc = p => { const f = part(p); return f ? new DOMParser().parseFromString(strFromU8(f), 'application/xml') : null; };
  const wb = doc('xl/workbook.xml'), rel = doc('xl/_rels/workbook.xml.rels'), sst = doc('xl/sharedStrings.xml'); if (!wb) throw E('open');
  const S0 = sst ? all(sst, 'si').map(si => all(si, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('')) : [], to = rel ? Object.fromEntries(all(rel, 'Relationship').map(r => [r.getAttribute('Id'), r.getAttribute('Target')])) : {};
  return all(wb, 'sheet').filter(s => !/hidden/i.test(s.getAttribute('state') || '')).slice(0, 12).map(s => { const t = to[s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || s.getAttribute('r:id')] || '', p = t.startsWith('/') ? t.slice(1) : 'xl/' + t, big = part(p), fast = big && big.length > 1e6 ? quickRows(strFromU8(big), S0) : null; if (fast) return fast; const d = doc(p); if (!d) return [];
    return all(d, 'row').slice(0, 20000).map(r => { const o = []; for (const c of all(r, 'c')) { const ref = (c.getAttribute('r') || '').match(/^[A-Z]+/i), i = ref ? [...ref[0].toUpperCase()].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1 : o.length, ty = c.getAttribute('t'), v = all(c, 'v')[0]; if (i > 200) continue; o[i] = ty === 's' ? S0[Number(v && v.textContent)] ?? '' : ty === 'inlineStr' ? all(c, 't').map(t => t.textContent).join('') : !v ? '' : ty === 'str' || ty === 'e' ? v.textContent : ty === 'b' ? (v.textContent === '1' ? 'TRUE' : 'FALSE') : Number(v.textContent); } return Array.from(o, v => v ?? ''); }); });
}
// Every table found in the file, as rows of cells.
export async function fileTables(file) {
  if (file.size > 8e6) throw E('big'); const b = new Uint8Array(await file.arrayBuffer()); if (!b.length) throw E('empty');
  if (b[0] === 0x50 && b[1] === 0x4b) return (await xlsxRows(b)).filter(r => r.length);
  if (b[0] === 0xd0 && b[1] === 0xcf) throw E('old'); if (b[0] === 0x25 && b[1] === 0x50) return pdfTables(b);
  const text = new TextDecoder(b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : b[0] === 0xfe && b[1] === 0xff ? 'utf-16be' : 'utf-8').decode(b); if (/\u0000/.test(text.slice(0, 2000))) throw E('open');
  return /<table[\s>]/i.test(text) ? tableRows(new DOMParser().parseFromString(text, 'text/html')).filter(r => r.length) : [csvRows(text)].filter(r => r.length);
}
export const isPhoto = f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic)$/i.test(f.name);

/* ---------- a photo or screenshot, read on this phone ----------
   The picture is never sent or kept anywhere. */
const drawn = async file => { const url = URL.createObjectURL(file), img = new Image(); img.src = url; try { await img.decode(); } catch { throw E('image'); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); } return img; };
// digits: only numbers are looked for. plain: the picture as it is, best for a screenshot. Without it the light is levelled first, best for a photo with shadows.
// `src` is a photo file or a drawn page. part: [left, top, right, bottom] from 0 to 1, to read only that much of it. turn: 0, 90, 180 or 270. mode: '6' for a table or form, '11' for words spread over a card.
export const photoText = async (src, onStep, o) => (await photoWords(src, onStep, o)).text;
export async function photoWords(src, onStep = () => {}, { turn = 0, mode = '6', wide = 1900, digits = false, plain = false, part = null } = {}) {
  let img = src instanceof Blob ? await drawn(src) : src, iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height; if (part) { const [a, b, c, e] = part, q = document.createElement('canvas'); q.width = Math.max(1, Math.round((c - a) * iw)); q.height = Math.max(1, Math.round((e - b) * ih)); q.getContext('2d').drawImage(img, a * iw, b * ih, (c - a) * iw, (e - b) * ih, 0, 0, q.width, q.height); img = q; iw = q.width; ih = q.height; }
  const side = turn % 180 !== 0, tw = side ? ih : iw, th = side ? iw : ih;
  const k = Math.min(3, Math.max(0.2, wide / Math.max(tw, 700))), h = Math.min(6000, Math.round(th * k)), w = Math.round(tw * k), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  g.save(); g.translate(w / 2, h / 2); g.rotate((turn * Math.PI) / 180); g.drawImage(img, side ? -h / 2 : -w / 2, side ? -w / 2 : -h / 2, side ? h : w, side ? w : h); g.restore();
  // Plain grey, dark words on a light page, with each part of the picture levelled on its own so shadows and coloured bars do not matter.
  const px = g.getImageData(0, 0, w, h), d = px.data, B = 48, gw = Math.ceil(w / B), gh = Math.ceil(h / B), lo = new Float32Array(gw * gh).fill(255), hi = new Float32Array(gw * gh), grey = new Uint8ClampedArray(w * h), hist = new Uint32Array(gw * gh * 16);
  for (let i = 0, y = 0; y < h; y++) for (let xx = 0; xx < w; xx++, i++) { const v = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8, q = Math.floor(y / B) * gw + Math.floor(xx / B); grey[i] = v; hist[q * 16 + (v >> 4)]++; if (v < lo[q]) lo[q] = v; if (v > hi[q]) hi[q] = v; }
  const bg = lo.map((_, q) => { let m = 0; for (let j = 1; j < 16; j++) if (hist[q * 16 + j] > hist[q * 16 + m]) m = j; return m * 16 + 8; });
  // plain: only a slow shadow over the page is taken away. A dark screen stays as it is.
  let light = null; if (plain && bg.filter(v => v < 90).length < bg.length / 2) {
    let L = Float32Array.from(bg, v => (v < 90 ? 0 : v)); for (let n = 0; n < 40 && L.includes(0); n++) L = L.map((v, q) => { if (v) return v; let s = 0, c = 0; const X = q % gw, Y = (q - X) / gw; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const x = X + a, y = Y + b; if (x >= 0 && y >= 0 && x < gw && y < gh && L[y * gw + x]) { s += L[y * gw + x]; c++; } } return c ? s / c : 0; });
    for (let n = 0; n < 3; n++) L = L.map((_, q) => { let s = 0, c = 0; const X = q % gw, Y = (q - X) / gw; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const x = X + a, y = Y + b; if (x >= 0 && y >= 0 && x < gw && y < gh) { s += L[y * gw + x]; c++; } } return s / c; }); light = L;
  }
  const lit = (x, y) => { const X = Math.min(gw - 1, Math.max(0, x / B - 0.5)), Y = Math.min(gh - 1, Math.max(0, y / B - 0.5)), a = Math.floor(X), b = Math.floor(Y), c = Math.min(gw - 1, a + 1), e = Math.min(gh - 1, b + 1), u = X - a, v = Y - b; return (light[b * gw + a] * (1 - u) + light[b * gw + c] * u) * (1 - v) + (light[e * gw + a] * (1 - u) + light[e * gw + c] * u) * v; };
  if (plain) for (let i = 0, y = 0; y < h; y++) for (let xx = 0; xx < w; xx++, i++) { const v = light ? Math.min(255, (grey[i] * 245) / Math.max(60, lit(xx, y))) : grey[i]; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  else for (let i = 0, y = 0; y < h; y++) for (let xx = 0; xx < w; xx++, i++) { const q = Math.floor(y / B) * gw + Math.floor(xx / B), span = Math.max(60, Math.max(hi[q] - bg[q], bg[q] - lo[q])), v = 255 - Math.min(255, (Math.abs(grey[i] - bg[q]) / span) * 255); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  g.putImageData(px, 0, 0); const out = await readAt(c, onStep, mode, digits ? '0123456789 ' : ''); c.width = c.height = 0; return out;
}
async function readAt(c, onStep, mode, letters) {
  onStep(0); const data = await read(c, { mode, letters }, onStep), lines = []; for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) lines.push(l.words.map(x => ({ t: x.text, c: x.confidence, ...x.bbox })));
  return { text: data.text || '', lines, w: c.width, h: c.height };
}
// For table.js and readgrid.js: a picture that is already black on white. digits: numbers with commas and points only. letters: only these are looked for.
export const drawnPicture = src => (src instanceof Blob ? drawn(src) : src), readCanvas = async (c, onStep, { digits = false, letters = '', mode = '6' } = {}) => (await readAt(c, onStep, mode, digits ? '0123456789,.-' : letters)).lines;

/* ---------- PDF files ----------
   Words that are in the file are taken as they are. A scanned page is drawn, then read like a photo. */
let pdfjs = null;
async function openPdf(bytes) {
  if (!pdfjs) { pdfjs = await import('../vendor/pdfread/pdf.min.js').catch(e => { console.warn(e); throw E('net'); }); pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfread/pdf.worker.min.js', import.meta.url).href; }
  try { return await pdfjs.getDocument({ data: bytes, isEvalSupported: false, disableFontFace: true, useSystemFonts: true, verbosity: 0 }).promise; } catch (e) { console.warn(e); throw E(e && e.name === 'PasswordException' ? 'lock' : 'open'); }
}
// One page as rows of cells: words on the same line are one row, and a wide gap starts a new cell.
async function pageRows(page) {
  const { items } = await page.getTextContent(), L = [];
  for (const i of items) { if (!i.str || !i.str.trim()) continue; const x = i.transform[4], y = i.transform[5], h = Math.abs(i.transform[3]) || Math.abs(i.transform[0]) || 8, r = L.find(l => Math.abs(l.y - y) < h * 0.45); r ? r.w.push([x, i.str, i.width || 0, h]) : L.push({ y, w: [[x, i.str, i.width || 0, h]] }); }
  return L.sort((a, b) => b.y - a.y).map(l => { const o = []; let end = null; for (const [x, s, w, h] of l.w.sort((a, b) => a[0] - b[0])) { const gap = end === null ? 99 : x - end; if (end === null || gap > h * 1.1) o.push(s.trim()); else o[o.length - 1] += (gap > h * 0.15 && !/\s$/.test(o[o.length - 1]) ? ' ' : '') + s; end = x + w; } return o.map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean); });
}
export async function drawPage(page) { const v = page.getViewport({ scale: 1 }), p = page.getViewport({ scale: Math.min(4, 1700 / v.width) }), c = document.createElement('canvas'); c.width = Math.round(p.width); c.height = Math.round(p.height); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); await page.render({ canvasContext: g, viewport: p }).promise; return c; }
// Gives each page as {rows} or, when it is only a picture, as {canvas}.
export async function pdfPages(bytes, most = 6) {
  const doc = await openPdf(bytes), out = []; try { for (let i = 1; i <= Math.min(most, doc.numPages); i++) { const page = await doc.getPage(i), rows = await pageRows(page); out.push(rows.flat().join('').length > 25 ? { rows } : { canvas: await drawPage(page) }); } } finally { doc.destroy(); } return out;
}
// The last page's words with their places, and the page as a picture: to cut the signature out of an old invoice.
export async function pdfWords(bytes) {
  const doc = await openPdf(bytes); try { const page = await doc.getPage(doc.numPages), v = page.getViewport({ scale: 1 }), { items } = await page.getTextContent(), L = [];
    for (const i of items) { if (!i.str.trim()) continue; const x = i.transform[4], y = v.height - i.transform[5], h = Math.abs(i.transform[3]) || 8, r = L.find(l => Math.abs(l.y - y) < 3 && x - l.end < h * 1.5 && x >= l.x); if (r) { r.t += (x - r.end > h * 0.15 ? ' ' : '') + i.str; r.end = x + (i.width || 0); } else L.push({ t: i.str, x, y, h, end: x + (i.width || 0) }); }
    return { items: L.sort((a, b) => a.y - b.y), w: v.width, canvas: await drawPage(page) }; } finally { doc.destroy(); }
}
/* ---------- a page that is only a picture ---------- */
const HEAD = [['units', /transaction ?qty|transaction ?quantity/], ['ot', /over ?time|\bot\b/], ['hrs', /\bhours?\b|\bhrs?\b/], ['a', /attendance|status|present/], ['binErrors', /(wrong|bad|error).*bin|bin.*(error|wrong|mis)/], ['latePct', /late|delay/], ['defects', /wrong|defect|error|missing|damage|mis ?pick/], ['units', /units?|put ?away/], ['items', /items?|qty|quantity|pieces|skus?|lines?/], ['orders', /orders?|opd/], ['name', /name|employee|picker|packer|associate|staff|worker|user/]];
const SHIFT = [[/^late( orders)?$|^orders? late|^delayed orders/, 'late'], [/^cancel/, 'cancelled'], [/^stock counted/, 'stockCounted'], [/^stock (wrong|not match|mismatch)/, 'stockWrong'], [/^stock loss/, 'stockLoss'], [/^penalt/, 'penalty'], [/^sales/, 'sales'], [/^(total )?(orders|opd)( packed| per day| delivered)?$/, 'orders'], [/^(total )?items( packed| picked)?$/, 'items'], [/^(total )?(defects|wrong items|wrong)$/, 'defects']];
const word = v => norm(v).replace(/\d+/g, ' ').replace(/\s+/g, ' ').trim(), isNum = v => typeof v === 'number' || /^[₹\s]*-?[\d,]+(\.\d+)?\s*%?$/.test(String(v).trim());
const kindOf = v => {
  const w = norm(v); if (!w || /^\d+$/.test(w)) return null; if (/^(avg )?ipp$/.test(w)) return 'ipp'; if (/utili[sz]ation|^shift (used|pct|percent)$/.test(w) || /^\s*shift\s*%\s*$/i.test(String(v))) return 'util'; if (/^defects? ?(pct|percent)$/.test(w) || /^\s*defects?\s*%\s*$/i.test(String(v))) return 'defPct'; const h = (HEAD.find(([, re]) => re.test(w)) || [null])[0];
  if (/\border (id|no|number|code)\b/.test(w)) return 'orderId'; if (h !== 'name' && /\b(id|code|date|time|per|ipp|avg|average|target)\b/.test(w) && h !== 'ot') return null;
  return h === 'latePct' && !/%|percent|pct/i.test(String(v)) ? null : h;
};
// Words of a photo with their places, as a table. Numbers under one another are one column, so a number that could not be read leaves an empty box and never moves the others.
export function photoRows(lines, text) {
  const hs = lines.flat().map(w => w.y1 - w.y0).sort((a, b) => a - b), H = hs[hs.length >> 1] || 20, L = lines.map(ws => { const o = []; for (const w of [...ws].sort((a, b) => a.x0 - b.x0)) { const t = String(w.t).replace(/^[|_~=[\]{}(“”‘’"'`*:;,.-]+|[|_~=[\]{})“”‘’"'`*:;,.-]+$/g, ''); if (!t) continue; const p = o[o.length - 1], n = isNum(t), wide = (w.x1 - w.x0) / Math.max(1, w.y1 - w.y0);
    // Two digits read as one, such as 11 as 1, take more room than one digit: such a number is left empty.
    if (n && /^\d+$/.test(t) && wide > (t === '1' ? 0.62 : t.length * 0.85 + 0.3)) { o.push({ t: '?', n: false, x0: w.x0, x1: w.x1 }); continue; } if (p && !n && !p.n && w.x0 - p.x1 < H * 1.3 && !(kindOf(p.t) && kindOf(t) && kindOf(p.t) !== kindOf(t))) { p.t += ` ${t}`; p.x1 = w.x1; } else o.push({ t, n, x0: w.x0, x1: w.x1 }); } return o; }).filter(l => l.length);
  const kinds = l => new Set(l.map(c => (c.n ? null : kindOf(c.t))).filter(Boolean)), h = L.slice(0, 25).findIndex(l => { const k = kinds(l); return k.has('name') && k.size >= 2; }), nums = l => l.filter(c => c.n).length, body = L.slice(h + 1).filter(l => !l[0].n || l.length > 2), many = body.filter(l => nums(l) >= 2);
  if (many.length < 2 && (h < 0 || body.filter(l => nums(l)).length < 2)) return textRows(text);
  const nameOf = l => l.findIndex(c => !c.n), use = many.length >= 2 ? many : body.filter(l => nums(l)), col = [];
  for (const c of use.flatMap(l => l.filter((c, i) => i !== nameOf(l))).sort((a, b) => a.x0 - b.x0)) { const p = col[col.length - 1]; if (p && c.x0 <= p.x1) p.x1 = Math.max(p.x1, c.x1); else col.push({ x0: c.x0, x1: c.x1 }); }
  const gap = (c, k) => Math.max(0, Math.max(c.x0, k.x0) - Math.min(c.x1, k.x1)), near = (c, far) => { let b = -1, d = Infinity; col.forEach((k, i) => { const over = Math.min(c.x1, k.x1) - Math.max(c.x0, k.x0), e = over > 0 ? -over : gap(c, k); if (e < d) { d = e; b = i; } }); return d <= far ? b : -1; };
  const row = (l, far) => { const n = nameOf(l), r = [n < 0 ? '' : l[n].t, ...col.map(() => '')]; l.forEach((c, i) => { if (i === n) return; const j = near(c, far); if (j < 0) r.push(c.t); else r[j + 1] = r[j + 1] === '' ? c.t : c.n && !isNum(r[j + 1]) ? c.t : r[j + 1]; }); return r; };
  const out = L.slice(0, Math.max(0, h)).map(l => l.map(c => c.t)); if (h >= 0) { const l = L[h], n = l.findIndex(c => !c.n && kindOf(c.t) === 'name'), r = ['Name', ...col.map(() => '')]; l.forEach((c, i) => { if (i === n) return; const j = near(c, H * 3); if (j >= 0 && (r[j + 1] === '' || (!kindOf(r[j + 1]) && kindOf(c.t)))) r[j + 1] = c.t; }); out.push(r); }
  for (const l of L.slice(h + 1)) out.push(row(l, H * 2)); return out;
}
function textRows(text) {
  const L = String(text).split(/\r?\n/).map(x => x.replace(/[|_~=]+/g, ' ').trim()).filter(Boolean), out = [], split = x => { const i = x.search(/₹?\s*\d/); if (i < 0) return null; const n = x.slice(i).split(/[\s₹%]+/).filter(Boolean); return n.length && n.every(w => /^\d[\d,]*(\.\d+)?$/.test(w)) ? [x.slice(0, i).replace(/[\s:.-]+$/, '').trim(), ...n] : null; };
  for (let i = 0; i < L.length; i++) {
    const s = split(L[i]), k = !s && L[i].split(/\s{2,}|\t/).length > 1 ? L[i].split(/\s{2,}|\t/) : null;
    if (s && s[0]) { out.push(s); continue; }
    const known = x => SHIFT.some(([re]) => re.test(word(x || '')));
    if (!s && known(L[i]) && split(L[i + 1] || '') && !split(L[i + 1])[0]) { out.push([L[i], split(L[++i])[1]]); continue; }
    if (s && !s[0] && s.length === 2 && known(L[i + 1])) { out.push([L[++i], s[1]]); continue; }
    const words = L[i].split(/\s+/), n = words.map(kindOf); if (n.includes('name') && new Set(n.filter(Boolean)).size >= 2) out.push(words); else out.push(k || [L[i]]);
  }
  return out;
}
async function pdfTables(bytes) { const out = []; for (const p of await pdfPages(bytes)) { const rows = p.rows || await photoWords(p.canvas, () => {}, { plain: true }).then(x => photoRows(x.lines, x.text)); if (rows.length) out.push(rows); } if (!out.length) throw E('empty'); return out.length > 1 ? [out.flat()] : out; }
// The three ways a report photo is read. A number that is not the same in all three is marked.
export const LOOKS = [{ wide: 1200, plain: true }, { wide: 1500, plain: true }, { wide: 1600 }];
