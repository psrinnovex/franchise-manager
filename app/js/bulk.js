// Many shifts at once from one Excel or CSV file: a Date column, a Shift column or each person's usual shift, and the numbers.
import * as C from './core.js';
import { box, saveDay, needMonth } from './data.js';
import { fileTables } from './sheet.js';
import { V, A, ui, esc, n0, day, ic, stores, oneStore, empty, render, save, toast, today, opt, plural, download, fileName, hint, paged } from './ui.js';

let B = null;
V.bulkup = () => {
  const s = oneStore(); if (!s) return V.today(); if (B && B.store !== s.id) B = null;
  const rows = B && B.list, ready = rows ? rows.filter(r => r.use) : [], P = paged('bulk', rows || [], s.id);
  return `<div class="wrap"><section style="padding-top:12px"><button class="link" data-do="nav" data-v="report">${ic('back')}Shift report</button><h1>Upload many days${hint('One Excel or CSV file with a Date column. Each row can be one person, or the totals of one shift. The app sorts them into days and shifts, fills every report, and keeps the file as proof for each one.\nColumns it knows: Date, Shift, Name or Zepto ID, Shift %, IPP, Defect %, Put away, Hours, Overtime, Attendance, and Items, Orders, Wrong items if you have them.')}</h1>${stores().length > 1 ? `<label class="f" style="max-width:420px;margin-top:14px">Store<select class="in" id="bk-store" data-ch="pickstore">${stores().map(x => opt(x.id, x.name, s.id)).join('')}</select></label>` : ''}
  <div class="card" style="margin-top:16px"><div class="up2"><label tabindex="0"><span class="ic1 g">${ic('up')}</span><b>Choose the file</b><input type="file" accept=".xlsx,.xlsm,.xls,.csv,.tsv,.txt" data-ch="bulkfile" hidden></label><button type="button" class="upb" data-do="bulkform"><span class="ic1 b">${ic('down')}</span><b>Get an empty sheet</b></button></div><p class="mut sm" id="bksaid" role="status">${esc((B && B.said) || 'The file is kept as proof for every report in it.')}</p></div></section>
  ${rows ? `<div class="list people" data-list="bulk" style="margin-top:14px">${P.rows.map(r => [r, rows.indexOf(r)]).map(([r, i]) => `<label class="sw" style="font-weight:400"><input type="checkbox" data-ch="bulkuse" data-i="${i}"${r.use ? ' checked' : ''}${r.lock ? ' disabled' : ''}><span style="flex:1"><b>${day(r.date, { weekday: 'short', day: 'numeric', month: 'short' })}, ${esc(r.shift)}</b><br><span class="mut sm">${[r.n ? plural(r.n, 'person').replace('persons', 'people') : '', r.orders != null ? `${n0(r.orders)} orders` : [r.ipp != null ? `IPP ${Math.round(r.ipp)}` : '', r.units != null ? `${n0(r.units)} put away` : ''].filter(Boolean).join(', ') || 'attendance only'].filter(Boolean).join(', ')}</span>${r.lock ? '<br><span class="fix sm">An owner has already saved this one</span>' : r.had ? '<br><span class="watch sm">Will be joined to the saved report</span>' : ''}${r.gaps ? `<br><span class="watch sm">${plural(r.gaps, 'box').replace('boxs', 'boxes')} still empty. Open the report to fill them</span>` : ''}</span></label>`).join('')}</div>${P.nav}` : ''}<div class="pad"></div></div>${ready.length ? `<div class="save"><div><p><b>${plural(ready.length, 'report')}</b><br>ready to save</p><button class="btn on" data-do="bulksave">Save all</button></div></div>` : ''}`;
};
A.bulkfile = async el => {
  const f = el.files[0], s = oneStore(); el.value = ''; if (!f) return; let T; try { T = await fileTables(f); } catch (e) { B = { store: s.id, said: { old: 'This is an old Excel file. Open it, save it as .xlsx or CSV, and upload that.', pdf: 'A PDF cannot be read. Use the Excel or CSV file.', big: 'That file is too big.' }[e && e.kind] || 'That file could not be opened.' }; return render(true); }
  let who = {}; try { who = JSON.parse(localStorage.getItem('sheet-who') || '{}'); } catch {}
  const X = T.map(rows => C.readBulk(box.D, s, rows, today(), { who })).sort((a, b) => b.reports.length - a.reports.length)[0]; if (!X || !X.reports.length) { B = { store: s.id, said: X && X.error === 'date' ? 'There is no Date column in this file. For one shift only, use Shift report.' : 'No day in this file could be matched to a shift and your staff names.' }; return render(true); }
  for (const m of new Set(X.reports.map(r => C.monthOf(r.date)))) await needMonth(m);
  const by = { k: box.admin ? 'o' : 'm', name: box.admin ? null : (box.me || {}).name || 'Manager' };
  B = { store: s.id, by, list: X.reports.map(g => { const d = box.D.days.find(x => x.storeId === s.id && x.date === g.date), old = ((d && d.shifts) || {})[g.shift], j = C.joinReport(box.D, s, g, by, Date.now()), lock = !box.admin && old && old.done && (!old.by || old.by.k === 'o' || old.ok); return { ...g, had: j.had, orders: j.orders, ipp: j.ipp, units: j.units, n: j.n, gaps: C.gaps(box.D, s, g.shift, j.sh).length, lock, use: !lock }; }), said: `Found ${plural(X.reports.length, 'shift report')}.${X.unknown.length ? ` Names not in your staff list: ${X.unknown.slice(0, 6).join(', ')}${X.unknown.length > 6 ? ` and ${X.unknown.length - 6} more` : ''}.` : ''}${X.bad.length ? ` Skipped ${X.bad.length === 1 ? 'row' : 'rows'} ${X.bad.slice(0, 6).join(', ')}, where the date or shift was not clear.` : ''}`, file: f };
  render(true);
};
A.bulkuse = el => { B.list[el.dataset.i].use = el.checked; render(true); };
A.bulksave = async () => {
  const s = oneStore(), L = B.list.filter(r => r.use); let n = 0; const dates = [...new Set(L.map(r => r.date))];
  // The same file is kept as the proof for each of these shifts.
  const keep = async () => { const P = L.slice(0, 60); if (!(box.cloud && box.cloud.proof)) return; for (const [i, g] of P.entries()) { toast(`Keeping the file as proof ${i + 1} of ${P.length}`); await box.cloud.proof.add([B.file], { store: s.id, date: g.date, slot: g.shift }); } };
  let lost = false; const done = `${plural(L.length, 'report')} saved. Scores, pay and prizes are updated.`;
  if (await save(async () => {
    for (const d of dates) { const shifts = {}; for (const g of L.filter(r => r.date === d)) { shifts[g.shift] = C.joinReport(box.D, s, g, B.by, Date.now()).sh; n++; } await saveDay(s.id, d, { shifts }); toast(`Saved ${n} of ${L.length}`); }
    try { await keep(); } catch { lost = true; }
  }, done)) { if (lost) toast('The reports are saved, but the file was not kept as proof. Open a report and add it there.', true); B = null; render(true); }
};
A.bulkform = async () => {
  const s = oneStore(), t = today(), ppl = box.D.staff.filter(p => p.storeId === s.id && p.active !== false && p.team !== 'other'); if (!ppl.length) return toast('Add staff first', true); const T = (h, w, t) => ({ h, w, t });
  const data = await (await import('./sheet.js')).workbook([{ name: 'Reports', nofilter: true, freeze: 3, cols: [T('Date', 13, 'date'), T('Shift', 12), T('Name', 26), T('Attendance', 11, 'c'), T('Shift %', 9, 'one'), T('IPP', 8, 'int'), T('Defect %', 9, 'one'), T('Put away', 10, 'int'), T('Hours', 8, 'one'), T('Overtime', 9, 'one')], rows: ppl.sort((a, b) => C.shiftNo(box.D, a) - C.shiftNo(box.D, b) || C.TEAMS.indexOf(a.team) - C.TEAMS.indexOf(b.team)).map(p => [t, p.shift || '', p.name, 'P']) }]);
  download(fileName('Reports to fill', s.name) + '.xlsx', data);
};
