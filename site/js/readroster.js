// Reads a shift roster from the rows of an Excel, CSV or PDF file, or from the words of a photo.
// It understands a table with one column for each day, a table with one column for each shift, "name, shift" lists,
// and lists of names under the name of a shift. Only rows go in and marks come out, so it can be tested on its own.
import { addDays, weekStart, toDate, iso, matchStaff } from './core.js';

const low = v => String(v ?? '').toLowerCase().replace(/[.\u200b]/g, '').replace(/\s+/g, ' ').trim(), DAY = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
// The weekday in a few words. Only whole names of days count, so Sunil and Monish are people.
const WD = x => DAY.findIndex((d, i) => new RegExp(`\\b(${d}|${d}${['', 's', 's', 'rs?', '', '', ''][i] || ''}|${['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'][i]})s?\\b`).test(x));
const OFF = /^(w ?\/ ?o|wo|w off|week ?(ly)? ?off|off ?day|off|o|holiday|hol|rest|leave|l|cl|el|sl|-off-)$/, AWAY = /^(-|–|—|x|na|n\/a|\.|_)?$/;
const mins = t => { const m = low(t).match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a|p)?$/); if (!m) return null; let h = Number(m[1]); if (h > 24) return null; if (/^p/.test(m[3] || '') && h < 12) h += 12; if (/^a/.test(m[3] || '') && h === 12) h = 0; return [h * 60 + Number(m[2] || 0), !!m[3]]; };

/* What one cell says: a shift name, 'O' for a weekly off, '' for nothing, or null when it is not known.
   shifts: [{name, start, end}]. codes: letters that someone explained before, such as {G: 'Morning'}. */
export function shiftWord(v, shifts, codes = {}) {
  const x = low(v); if (AWAY.test(x)) return ''; if (codes[x] !== undefined) return codes[x]; if (OFF.test(x)) return 'O';
  const y = x.replace(/\b(shift|duty|shft)\b/g, '').trim(), N = shifts.map(s => low(s.name)); let i = N.indexOf(y); if (i >= 0) return shifts[i].name;
  const nth = y.match(/^(1 ?st|first|2 ?nd|second|3 ?rd|third)\b(?!$)/); if (nth) { i = '1f2s3t'.indexOf(nth[1][0]) >> 1; if (i === 1 && shifts.length < 3 && !shifts[1]) return null; if (shifts[i]) return shifts[i].name; }
  if (y.length >= 3) { i = N.findIndex(n => n.startsWith(y) || y.startsWith(n)); if (i >= 0) return shifts[i].name; }
  if (/^[a-z]{1,2}$/.test(y)) { const H = N.map((n, j) => (n.startsWith(y) ? j : -1)).filter(j => j >= 0); if (H.length === 1) return shifts[H[0]].name; const by = { m: /morn/, e: /even/, n: /night/, a: /after|noon/, g: /gener|day/ }[y[0]]; if (H.length === 0 && by) { i = N.findIndex(n => by.test(n)); if (i >= 0) return shifts[i].name; if (y === 'a' || y === 'aft') { i = N.findIndex(n => /even/.test(n)); if (i >= 0) return shifts[i].name; } } }
  if (/^(afternoon|noon|second|2nd|ii|2)$/.test(y)) { i = N.findIndex(n => /after|noon|even/.test(n)); if (i >= 0) return shifts[i].name; } if (/^(first|1st|i|1)$/.test(y) && shifts[0]) return shifts[0].name; if (/^(third|3rd|iii|3)$/.test(y) && shifts[2]) return shifts[2].name; if (/^evening$/.test(y)) { i = N.findIndex(n => /after|noon/.test(n)); if (i >= 0) return shifts[i].name; }
  // A time such as "6am - 3pm" or "14:00-23:00" is the shift that starts closest to it.
  const t = y.match(/^(.+?)\s*(?:-|–|to)\s*(.+)$/) || y.match(/^(?:[a-z]{1,8} )?(\d{1,2}(?::\d\d)? ?[ap]m) (\d{1,2}(?::\d\d)? ?[ap]m)$/), a = mins(t ? t[1] : y); if (a && (t ? mins(t[2]) : /[:.]\d{2}|am|pm/.test(y))) { let best = null; for (const s of shifts) { const [h, m] = s.start.split(':').map(Number); for (const st of a[1] || a[0] >= 780 ? [a[0]] : [a[0], a[0] + 720]) { let d = Math.abs(h * 60 + m - st); d = Math.min(d, 1440 - d); const e = t && mins(t[2]); let extra = 0; if (e) { const [eh, em] = s.end.split(':').map(Number); extra = Math.min(...[e[0], e[0] + 720, e[0] - 720].map(z => { let q = Math.abs(eh * 60 + em - z); return Math.min(q, Math.abs(1440 - q)); })); } if (!best || d + extra < best[0]) best = [d + extra, s.name]; } } if (best && best[0] <= 150) return best[1]; }
  return null;
}
// A date with no year is the one closest to the week on the screen, so 1 January after 31 December is next year.
const nearYear = (md, week) => { const y = Number(week.slice(0, 4)), far = d => Math.abs(toDate(d) - toDate(week)); return [y, y + 1, y - 1].map(n => `${n}-${md}`).sort((a, b) => far(a) - far(b))[0]; };
// Which day a heading means: a date, a weekday, or a day of the month.
export function dayOf(v, week) {
  const x = low(v).replace(/[,()]/g, ' ').replace(/\s+/g, ' ').trim(); if (!x) return null; const D = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  if (typeof v === 'number' && v > 40000 && v < 60000) return iso(new Date(Math.round((v - 25569) * 864e5) + 12 * 36e5));
  let m = x.match(/(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`; m = x.match(/\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/); if (m && +m[1] <= 31 && +m[2] <= 12) { const md = `${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; return m[3] ? `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${md}` : nearYear(md, week); }
  m = x.match(/\b(\d{1,2})(?:st|nd|rd|th)?[ -]*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:[ -]*(\d{4}|\d{2}))?\b/); if (m) { const y = m[3] ? (m[3].length === 2 ? `20${m[3]}` : m[3]) : ''; const at = `${String(MON.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`; return y ? `${y}-${at}` : nearYear(at, week); }
  const w = WD(x); if (w >= 0) return D[w]; if (/^\d{1,2}$/.test(x)) return D.find(d => Number(d.slice(8)) === Number(x)) || null; return /^[mtwfs]$/.test(x) ? 'one' : null;
}
// What a heading says about its day: {date} when it has a month, or {wd: weekday, n: day of the month}. Null when it is not a day.
export function headOf(v, week) {
  if (typeof v === 'number') { const d = dayOf(v, week); return v > 31 && d && d !== 'one' ? { date: d } : v >= 1 && v <= 31 && Number.isInteger(v) ? { wd: -1, n: v } : null; }
  const x = low(v).replace(/([a-z])(\d)/g, '$1 $2').replace(/(\d)([a-z])/g, '$1 $2').replace(/[,()]/g, ' ').replace(/(\d) (st|nd|rd|th)\b/g, '$1').replace(/\s+/g, ' ').trim(), wd = WD(x), n = Number((x.match(/(?:^| )(\d{1,2})(?: |$)/) || [])[1] || 0);
  if (x.length > 24) return null; if (/\d{1,2}[/.-]\d{1,2}|\d{4}-\d/.test(x) || (n && MON.some(m => new RegExp(`\\b${m}`).test(x)))) { const d = dayOf(x, week); if (d && d !== 'one' && !Number.isNaN(toDate(d).getTime())) return { date: d }; }
  return wd >= 0 && x.split(' ').length <= 3 ? { wd, n: n <= 31 ? n : 0 } : null;
}
// The Monday of the week that these headings are about, or '' when they do not say.
export function weekFor(H, week) {
  const W = {}; for (const h of H) if (h.date) { const w = weekStart(h.date); W[w] = (W[w] || 0) + 1; } const top = Object.entries(W).sort((a, b) => b[1] - a[1])[0]; if (top) return top[1] >= 2 || H.length < 3 ? top[0] : '';
  const X = H.filter(h => h.wd >= 0 && h.n); if (X.length < 3) return ''; let best = null; for (const k of [0, 1, -1, 2, 3, 4, -2, 5, 6, 7, 8]) { const w = addDays(week, 7 * k), hit = X.filter(h => Number(addDays(w, h.wd).slice(8)) === h.n).length; if (hit >= 3 && hit > X.length * 0.6 && (!best || hit > best[1])) best = [w, hit]; } return best ? best[0] : '';
}
/* rows: from a file. list: the people. Gives {week, part: {id: {date: shift|'O'}}, unknown: [names], codes: [words nobody knows], n}. */
export function readRoster(rows, { list, shifts, week, codes = {}, who = {} }) {
  const R = rows.map(r => (Array.isArray(r) ? r : [r]).map(c => (typeof c === 'number' ? c : String(c ?? '').trim()))).filter(r => r.some(c => c !== '')), out = { week, part: {}, unknown: [], codes: [] }, bad = new Set(), odd = new Map(), days = w => Array.from({ length: 7 }, (_, i) => addDays(w, i));
  const person = v0 => { const v = String(v0 ?? '').replace(/^\s*\d{1,3}\s*[.)-]?\s+(?=\D)/, ''), n = low(v); if (!n || n.length < 2 || !/[a-z\u0900-\u0cff]/.test(n)) return null; if (who[n] === '-') return null; if (who[n]) return list.find(s => s.id === who[n]) || null; return matchStaff(list, v); };
  const put = (s, d, v) => { if (v !== '' && v !== null && weekStart(d) === out.week) (out.part[s.id] ??= {})[d] = v; }, word = v => { const x = shiftWord(v, shifts, codes); if (x === null) odd.set(low(v), String(v).trim()); return x; };
  for (const r of R.slice(0, 20)) { const H = r.map(v => (typeof v === 'number' ? null : headOf(v, week))).filter(Boolean), w = H.length >= 3 && weekFor(H, week); if (w) { week = out.week = w; break; } }
  // 1. A column for each day.
  let head = -1, cols = []; R.slice(0, 20).forEach((r, i) => { const c = r.map((v, j) => [j, dayOf(v, week)]).filter(x => x[1]), real = c.filter(x => x[1] !== 'one'); if (real.length >= 3 && real.length > cols.length) { head = i; cols = real; } else if (!cols.length && c.length === 7 && c.every(x => x[1] === 'one')) { head = i; cols = c.map(([j], k) => [j, addDays(week, k)]); } });
  if (cols.length >= 3) {
    // Dates in the file decide which week it is: the week that most of them are in.
    const W = {}; cols.forEach(([, d]) => { const w = weekStart(d); W[w] = (W[w] || 0) + 1; }); out.week = Object.entries(W).sort((a, b) => b[1] - a[1])[0][0]; const first = Math.min(...cols.map(c => c[0]));
    const score = Array.from({ length: Math.max(1, first) }, (_, j) => R.slice(head + 1).filter(r => person(r[j])).length), nc = score.indexOf(Math.max(...score)); let part = '';
    for (const r of R.slice(head + 1)) { const s = person(r[nc]), cells = cols.map(([j, d]) => [d, r[j] ?? '']), said = cells.filter(c => String(c[1]).trim() !== ''); if (!s) { const w = r.filter(c => c !== '').length <= 2 && shiftWord(r.find(c => c !== ''), shifts, codes); if (w && w !== 'O') part = w; else if (said.length && low(r[nc]).length > 2 && /[a-z]/.test(low(r[nc])) && !/^(name|total|staff|employee|present|count)/.test(low(r[nc]))) bad.add(String(r[nc]).trim()); continue; } for (const [d, v] of cells) { const x = /^(p|1|yes|y|✓|✔|present|on|duty)$/i.test(String(v).trim()) && part ? part : word(v); put(s, d, x); } }
  } else {
    // 2. A column for each shift, with names under it.
    let sh = -1, sc = []; R.slice(0, 15).forEach((r, i) => { const c = r.map((v, j) => [j, String(v).length > 2 ? shiftWord(v, shifts, codes) : null]).filter(x => x[1]); if (c.length >= 2 && c.length > sc.length && !r.some(v => person(v))) { sh = i; sc = c; } });
    const all = (s, v) => days(out.week).forEach(d => put(s, d, v)), offDay = v => { const d = v && dayOf(v, out.week); return d && d !== 'one' && weekStart(d) === out.week ? d : null; };
    if (sc.length >= 2) { for (const r of R.slice(sh + 1)) for (const [j, v] of sc) { const c = r[j]; if (c === undefined || c === '') continue; const s = person(c); if (s) all(s, v); else if (low(c).length > 2) bad.add(String(c).trim()); } }
    else {
      // 3. "Name, shift, weekly off" in each row, or names under the name of a shift. A photo gives words with spaces between.
      let now = '';
      for (const r of R) {
        const line = r.length === 1 ? String(r[0]) : '', bits = line ? line.split(/\s*[,;|\t:]\s*|\s{2,}/).filter(Boolean) : r.filter(c => c !== ''), lone = bits.length === 1 || /shift/i.test(bits.join(' ')) ? shiftWord(bits.join(' ').replace(/[(].*[)]/, ''), shifts, codes) : null; if (lone && lone !== 'O' && !person(bits[0])) { now = lone; continue; }
        // "Ravi Kumar M M M O M M M": seven marks after a name are the seven days.
        const T = bits.join(' ').split(/\s+/); { let j = T.length, x = ''; while (j > 1 && x.length < 7 && /^[A-Za-z]+$/.test(T[j - 1]) && T[j - 1] === T[j - 1].toUpperCase() && [...T[j - 1]].every(c => shiftWord(c, shifts, codes))) x = T[--j] + x; if (x.length === 7 && person(T.slice(0, j).join(' '))) T.splice(j, T.length - j, ...x); }   // MMM OMMM, written without spaces
        let k = T.length; while (k > 1 && T.length - k < 7 && shiftWord(T[k - 1], shifts, codes)) k--; const s7 = T.length - k === 7 && person(T.slice(0, k).join(' ').replace(/^\d+[.)]?\s*/, '')); if (s7) { T.slice(k).forEach((c, i) => put(s7, addDays(out.week, i), word(c))); continue; }
        const num = b => /^\d+[.)]?$/.test(String(b).trim());   // a serial number before the name is not a shift
        const lead = bits.length > 1 && !num(bits[0]) && !person(bits[0]) && shiftWord(bits[0], shifts, codes); if (lead && lead !== 'O') { let any = false; for (const b of bits.slice(1)) for (const nm of String(b).split(/\s*(?:,|&|\band\b)\s*/)) { const s = person(nm); if (s) { all(s, lead); any = true; } else if (low(nm).length > 2) bad.add(nm.trim()); } if (any) continue; }
        const pi = bits.findIndex(b => person(b)), s = pi >= 0 && person(bits[pi]); if (!s) { const n = bits.find(b => /^[a-z .]{4,}$/i.test(b)); if ((now || bits.length > 1) && n && !/^(name|shift|roster|week|store|date|total|staff|team|weekly|sr|no)\b/i.test(n)) bad.add(n.trim()); continue; }
        const rest = bits.filter((b, i) => i !== pi && !(i < pi && num(b))), v = rest.map(b => (String(b).length > 1 || rest.length <= 2 ? shiftWord(b, shifts, codes) : null)).find(x => x && x !== 'O') || now, off = rest.map(b => offDay(String(b).replace(/\b(off|w\/?o|weekly)\b/gi, ' '))).find(Boolean); if (v) { all(s, v); if (off) put(s, off, 'O'); }
      }
    }
  }
  out.unknown = [...bad].slice(0, 40); out.codes = [...odd.values()].slice(0, 12); out.n = Object.keys(out.part).length; return out;
}
// "Mon to Sat Morning, Sun off": one person's week in a few words. say(date) writes a day, name(code) a shift.
export function weekWords(week, c, say, name) { const D = Array.from({ length: 7 }, (_, i) => [addDays(week, i), Array.isArray(c) ? c[i] : c[addDays(week, i)] || '']), G = []; for (const [d, v] of D) { const g = G[G.length - 1]; if (g && g[2] === v) g[1] = d; else G.push([d, d, v]); } return G.filter(g => g[2]).map(([a, b, v]) => `${a === b ? say(a) : `${say(a)} – ${say(b)}`} ${name(v)}`).join(', '); }
