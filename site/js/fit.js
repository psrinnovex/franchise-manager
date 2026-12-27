// How wide and how tall everything in an Excel file has to be, so that nothing is cut off, on a phone too.
// All widths are in Excel's own unit for a column: the width of one digit of 11 point Calibri.
// Two digits for each character from the space to ~: how wide it is, in hundredths of the size of the letters.
const WIDE = '2333405051716822303050502531253951515151515151515151272750505046895854536249466362253252428565665267544649645789524947313931505029485342535031475323244523805353535335393353457143454031463150', DIGIT = 50.7;
const one = ch => { const i = ch.codePointAt(0) - 32; return i >= 0 && i < 95 ? Number(WIDE.slice(i * 2, i * 2 + 2)) : /\p{M}/u.test(ch) ? 0 : /[’‘·]/.test(ch) ? 26 : /[₹–−]/.test(ch) ? 51 : 62; };
export const wide = (t, size = 11, bold = false) => ([...String(t)].reduce((a, ch) => a + one(ch), 0) / DIGIT) * (size / 11) * (bold ? 1.05 : 1);

// What one screen of a phone shows, the most that may stand still at the left of it, the least that a heading needs, and the arrow of the filter.
export const PHONE = 56, STILL = 46, LEAST = 24, ARROW = 2.8, PAD = 1.4;

// Words into lines that are no wider than `room`. A word that is wider is cut, as Excel does.
export function wrap(t, room, size = 11, bold = false) {
  const out = [], w = s => wide(s, size, bold);
  for (const part of String(t).split('\n')) {
    let cur = ''; for (let word of part.split(' ')) { const n = cur ? `${cur} ${word}` : word; if (w(n) <= room) { cur = n; continue; } if (cur) out.push(cur); while (w(word) > room && word.length > 1) { let k = word.length - 1; while (k > 1 && w(word.slice(0, k)) > room) k--; out.push(word.slice(0, k)); word = word.slice(k); } cur = word; }
    out.push(cur);
  }
  return out;
}
// A heading or a note: every sentence starts on its own line, unless it fits whole behind the one before. A long one breaks before a bracket, or at a comma when the line is more than half full, so '(21 Nov to 20 Dec 2026)' stays together. 'Mr.' and 'No.' end no sentence.
export function block(t, room, size = 10, bold = false) {
  const out = [], w = s => wide(s, size, bold), fits = s => w(s) <= room; let whole = false;   // the last line holds whole sentences only
  for (const s of String(t || '').split(/(?<=[^\s.]{3}\.) +(?=[\p{Lu}\d(])/u)) {
    if (!s) continue; const last = out[out.length - 1]; if (whole && fits(`${last} ${s}`)) { out[out.length - 1] = `${last} ${s}`; continue; } if (fits(s)) { out.push(s); whole = true; continue; }
    let cur = ''; for (const p of s.split(/(?<=,) +| +(?=\()/)) { const n = cur ? `${cur} ${p}` : p; if (fits(n)) { cur = n; continue; } if (cur && (p[0] === '(' || w(cur) > room * 0.55)) { out.push(cur); cur = p; } else cur = n; const L = wrap(cur, room, size, bold); cur = L.pop(); out.push(...L); } out.push(cur); whole = false;
  }
  return out;
}

const indian = n => { const s = String(Math.abs(Math.round(n))); return (n < 0 ? '-' : '') + (s.length > 3 ? `${s.slice(0, -3).replace(/\B(?=(\d\d)+$)/g, ',')},${s.slice(-3)}` : s); };
// A number as the file shows it, to know its width.
const seen = (v, t) => (typeof v !== 'number' || t === 'id' ? String(v) : t === 'rs' || t === 'big' ? `₹${indian(v)}` : t === 'one' ? Number(v).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : t === 'two' ? Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : t === 'pct' ? `${v.toFixed(1)}%` : t === 'int' || t === 'no' || t === 'bint' ? indian(v) : String(v));
const LONG = ['s', 'b', undefined, ''], longWord = (h, size, bold) => Math.max(...String(h).split(/[\s\n]+/).map(w => wide(w, size, bold)));

/* What a sheet needs: `w` the width of each column, `wraps` the columns whose long text goes on in a second line, `fx` how many columns stand still, `span` how many columns the heading covers and `room` how much fits in it.
   `c.w` is only a wish: a column without anything in it keeps it, and long text is not made wider than it. */
export function measure(s, arrows) {
  const get = v => (v && typeof v === 'object' ? [v.v, v.t] : [v]), has = v => v !== null && v !== undefined && v !== '', form = !s.title, wraps = [];
  const most = s.cols.map((c, j) => Math.max(0, ...s.rows.map(r => { const [v, t = c.t] = get(r[j]); return !has(v) ? 0 : t === 'date' && /^\d{4}-\d\d-\d\d$/.test(v) ? wide('28 Nov 2026') : wide(seen(v, t), t === 'big' ? 14 : 11, t === 'big' || t === 'b' || t === 'bint'); }), c.sum ? wide(seen(s.rows.reduce((a, r) => a + (Number(get(r[j])[0]) || 0), 0), c.t || 'int'), 11, true) : 0));
  const w = s.cols.map((c, j) => {
    const own = c.w || 12; if (c.t === 'mark') return own; const extra = PAD + (arrows(j) ? ARROW : 0), body = most[j] ? most[j] + PAD : 0, cap = Math.max(own, 30); let head = longWord(c.h, 11, true); for (let n; (n = wrap(c.h, head, 11, true).length) > 3 || (n > 2 && head + extra < own);) head += 0.5; head += extra;   // two lines for the name of a column when its wish allows that, never more than three
    if (LONG.includes(c.t) && body > cap) { wraps.push(j); return Math.max(head, cap); } return Math.max(head, body, form || !body ? own : c.t === 'no' ? 5 : 7);
  });
  // On a phone, columns that stand still must leave room for the others, and the heading above them must not be cut by the line beside them.
  const upTo = n => w.slice(0, n).reduce((a, b) => a + b, 0); let fx = Math.min(s.freeze ?? 1, s.cols.length - 1); while (fx > 0 && upTo(fx) > STILL) fx--;
  if (fx > 0 && !form && upTo(fx) < LEAST) { if (LONG.includes(s.cols[fx - 1].t)) w[fx - 1] += LEAST - upTo(fx); else fx = 0; }
  // A little wider when that saves the heading a line.
  const high = more => block(s.title, upTo(fx) - PAD + more, 16, true).length * 1.6 + block(s.sub, upTo(fx) - PAD + more).length; if (fx && !form && LONG.includes(s.cols[fx - 1].t)) { const more = [1, 2, 3].find(n => upTo(fx) + n <= STILL && high(n) < high(0)); if (more) w[fx - 1] += more; }
  let span = fx; if (!fx) { span = 1; while (span < w.length && upTo(span + 1) <= PHONE - 2) span++; }
  return { w: w.map(v => Math.round(v * 100) / 100), wraps, fx, span, room: Math.min(upTo(span), PHONE - 2) - PAD };
}
