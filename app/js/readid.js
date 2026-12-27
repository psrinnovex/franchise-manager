// Finds PAN, Aadhaar, bank, UAN and ESI details in the words read from a photo or PDF of a paper.
// Only words go in and only fields come out, so every rule here can be tested on its own.
// The full Aadhaar number never leaves this file: only its last 4 digits are given back.
import { PAN } from './core.js';
import { toD, toL, nameLike, proper, bankIn, rowsText, settle, BANKS, bankOf } from './bankread.js';
import { tellHome, relation, nameIn, isLabel } from './home.js';
export { nameLike, proper, BANKS, bankOf };

/* ---------- small repairs for letters and digits that a camera mixes up ---------- */
const KIND4 = 'PCHFATBLJGEK';   // the 4th letter of a PAN says who holds it. P is a person.

// The best 10-letter PAN in a piece of text, with how many letters had to be repaired. The label words of the card are left out.
function panIn(raw, loose) {
  const s = raw.toUpperCase().replace(/[^A-Z0-9|!$]/g, ''); let best = null;
  for (let i = 0; i + 10 <= s.length; i++) {
    let out = '', fix = 0; for (let j = 0; j < 10; j++) { const c = s[i + j], want = j < 5 || j === 9 ? toL(c) : toD(c); if (!want) { out = ''; break; } if (want !== c) fix++; out += want; }
    if (!out || !PAN.test(out) || !KIND4.includes(out[3]) || (fix && out[3] !== 'P') || fix > (loose ? 3 : 2)) continue; const digits = [...s.slice(i + 5, i + 9)].filter(c => /\d/.test(c)).length; if (digits < 2) continue;
    const cost = fix * 2 + (out[3] === 'P' ? 0 : 3) + (s.length - 10) * 0.2; if (!best || cost < best.cost) best = { v: out, fix, cost };
  }
  return best;
}
export function findPan(lines) {
  let best = null; const at = lines.findIndex(l => /perman|account number|^\W*pan\b/i.test(l));
  lines.forEach((l, i) => {
    const near = at >= 0 && i >= at && i <= at + 3, W = l.split(/\s+/), tries = [...W, ...W.map((_, k) => W.slice(k, k + 2).join('')), ...W.map((_, k) => W.slice(k, k + 3).join('')), ...(near ? [l] : [])];
    for (const w of tries) { const n = w.replace(/[^A-Za-z0-9|!$]/g, '').length; if (n < 10 || n > 14 || !/\d/.test(w)) continue; const p = panIn(w, near); if (p) { p.cost += (near ? 0 : 1) + (n - 10); if (!best || p.cost < best.cost) best = p; } }
  });
  return best && { v: best.v, sure: best.fix === 0 && best.v[3] === 'P' };
}

/* ---------- Aadhaar: the last digit is a check digit, so a wrong reading is noticed ---------- */
const D5 = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5], [2, 3, 4, 0, 1, 7, 8, 9, 5, 6], [3, 4, 0, 1, 2, 8, 9, 5, 6, 7], [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1], [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3], [8, 7, 6, 5, 9, 3, 2, 1, 0, 4], [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]];
const P8 = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4], [5, 8, 0, 3, 7, 9, 6, 1, 4, 2], [8, 9, 1, 6, 0, 4, 3, 5, 2, 7], [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1], [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8]];
export const aadhaarOk = s => /^[2-9]\d{11}$/.test(s) && [...s].reverse().reduce((c, d, i) => D5[c][P8[i % 8][+d]], 0) === 0;
// A whole Aadhaar number can be seen here. Hidden ones, such as XXXX XXXX 1234, do not count.
export const showsAadhaar = text => String(text).split('\n').some(l => [...l.matchAll(/(?<!\d)(\d{4})[\s-](\d{4})[\s-](\d{4})(?!\d)/g)].some(g => aadhaarOk(g[1] + g[2] + g[3])) || (/aadha|\buid\b/i.test(l) && [...l.matchAll(/(?<!\d)\d{12}(?!\d)/g)].some(g => aadhaarOk(g[0]))));
export function findAadhaar(lines) {
  let weak = null; const card = lines.some(l => /aadha|unique identif|uidai|government of india|enrol/i.test(l));
  for (const l of lines) {
    if (/\bvid\b|virtual/i.test(l)) continue;
    const m = l.match(/(?:[xX*•]{4}[\s-]*){2}(\d{4})(?!\d)/); if (m) return { v: m[1], sure: true };
    for (const g of l.replace(/[OoQ](?=[\dOoQ ]{3})/g, '0').matchAll(/(?<![\d])(\d{4})[\s.-]{0,3}(\d{4})[\s.-]{0,3}(\d{4})(?![\s-]{0,2}\d)/g)) { const n = g[1] + g[2] + g[3]; if (aadhaarOk(n)) return { v: n.slice(-4), sure: true }; if (card && /^[2-9]/.test(n) && !/uan|a\/?c|account|phone|mobile/i.test(l)) weak ??= { v: n.slice(-4), sure: false }; }
    // One or two letters of the first eight were misread: the last four are still offered, marked as not clear.
    if (card && !weak && !/uan|a\/?c|account|phone|mobile/i.test(l)) { const g = l.match(/(?<!\S)([^\s]{4})\s([^\s]{4})\s(\d{4})(?!\S)/); if (g && (g[1] + g[2]).replace(/\D/g, '').length >= 6) weak = { v: g[3], sure: false }; }
  }
  return weak;
}

/* ---------- bank: the work is done in bankread.js ---------- */
export const findIfsc = lines => { const r = settle([bankIn(rowsText(lines.join('\n')))], 1); return r.got.ifsc && !r.worked ? { v: r.got.ifsc, sure: !r.unsure.includes('ifsc') } : null; };

/* ---------- names, parent, address, date of birth ---------- */
const after = (lines, re, n = 2) => { const i = lines.findIndex(l => re.test(l)); if (i < 0) return ''; const own = nameLike(lines[i].replace(re, '~').split('~').pop().replace(/^[\s:.\-/]+/, '')); if (own && own.length > 3) return own; for (let k = 1; k <= n; k++) { const x = nameLike(lines[i + k] || ''); if (x) return x; } return ''; };
const sims = (a, b) => { const T = s => s.toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(x => x.length > 1), A = T(a), B = T(b); if (!A.length || !B.length) return 0; const near = (x, y) => x === y || (x.length > 3 && y.length > 3 && (x.startsWith(y) || y.startsWith(x) || off(x, y) <= 1)), n = A.filter(x => B.some(y => near(x, y))).length; return n / Math.min(A.length, B.length); };
function off(a, b) { if (Math.abs(a.length - b.length) > 1) return 9; let i = 0; while (i < a.length && a[i] === b[i]) i++; let j = 0; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++; return Math.max(a.length, b.length) - i - j; }
// Is this the same person? 1 is the same name, 0 is a different one.
export const sameName = (a, b) => { const s = sims(a, b); if (s) return s; const i = x => x.toLowerCase().replace(/[^a-z]/g, ''); return i(a) && (i(a).includes(i(b)) || i(b).includes(i(a))) ? 1 : 0; };
export function findBirth(lines, info = {}) {
  const L = lines.filter(l => !/issue|valid|expiry|download|generated|print/i.test(l)); for (const tag of [true, false]) for (let i = 0; i < L.length; i++) { if (tag && !/birth|dob|yob|जन्म/i.test(L[i]) && !/birth|dob/i.test(L[i - 1] || '')) continue; const m = L[i].match(/(\d{2})[/.\-\s](\d{2})[/.\-\s]((?:19|20)\d{2})/); if (m && +m[2] >= 1 && +m[2] <= 12 && +m[1] <= 31) return `${m[3]}-${m[2]}-${m[1]}`; const y = tag && L[i].match(/(?:birth|yob)\D{0,6}((?:19|20)\d{2})\b/i); if (y) { info.year = true; return `${y[1]}-12-31`; } }
  return '';
}
// From "S/O: Ramesh, 12 Lake Road, …, 560001" on an Aadhaar: the parent's name and the address. The rules are in home.js.
const kin = (who, side) => (!who ? {} : side === 'C' ? { careOf: proper(who) } : { parent: proper(who), parentOf: side });
export function findHome(lines) {
  // A PDF gives two columns as one line with a wide gap: only the column with the address counts.
  const cells = lines.map(l => l.split(/\s{3,}/)), sees = c => { const w = c.trim().split(/\s+/); return isLabel(w[0]) || /\baddress\s*:/i.test(c) || /(^|[\s,:])[SDWCH]\s*[/]\s*[O0]\b/i.test(c); }, i = cells.findIndex(r => r.some(sees)); if (i < 0) return {};
  const at = cells[i].findIndex(sees), L = cells.slice(i).map(r => r[Math.min(at, r.length - 1)]); L[0] = L[0].slice(Math.max(0, L[0].search(/address\s*:|\b[SDWCH]\s*[/]\s*[O0]\b/i))); const r = tellHome(L.join('\n')); return { ...kin(r.who, r.side), ...(r.address ? { address: r.address } : {}) };
}
// The front of an old card names the father, mother or husband on a line of its own.
const findKin = lines => { for (const l of lines) { const m = l.match(/(?:^|[^A-Za-z])((?:father|mother|husband|guardian)\b.*|[SDWCH]\s?\/\s?[O0]\s?[:.\s].*)$/i), c = m && relation(m[1]), q = c && nameIn(m[1].slice(c.n)); if (q && q.who.length > 2) return kin(q.who, c.side); } return {}; };

/* ---------- which paper is it ----------
   [kind, words that only this paper has, words that other papers may have too]. A passbook can say Aadhaar, PAN or University Road, so words of the second kind give way to the signs of a bank paper. */
const KINDS = [['aadhaar', /unique identif|uidai|mera aadhaar|आधार|enrol(l)?ment no/i, /aadha+r/i], ['pan', /income\s*tax\s*dep|permanent account number card/i, /income\s*tax|permanent account/i], ['resign', /resign(ation)?\b.*(letter|post|position)|i (hereby )?resign|tender my resignation/i], ['relieving', /reliev|experience (certificate|letter)|pay ?slip|salary slip|full and final/i], ['police', /police (verification|clearance|station)|character certificate|antecedent/i], ['education', /marks?\s*(card|sheet|memo)|secondary (school|education)|sslc|\bssc\b|transfer certificate|provisional certificate|convocation/i, /\bpuc\b|university|board of|degree|diploma|intermediate/i],
  ['uan', /universal account|epfo|provident fund|employees'? state insurance/i, /\buan\b|insurance (no|number)|\besic?\b/i], ['bank', /ifsc|pass\s?book|a\/c payee|account (number|no|holder)|savings (bank|account)|\bcheque\b|micr/i], ['address', /driving licen[cs]e|election commission|elector|voter|ration card|electricity|water bill|gas (bill|connection)|rent(al)? agreement|passport/i]];
// signs: how much speaks for a bank paper, from bankread.js.
export function kindOf(all, signs) { const only = (KINDS.find(([, a]) => a.test(all)) || [''])[0], soft = (KINDS.find(([, a, b]) => a.test(all) || (b && b.test(all))) || [''])[0]; if (signs >= 4 && (!only || only === 'bank' || only === 'address' || (signs >= 6 && ['pan', 'education', 'uan'].includes(only)))) return 'bank'; return soft; }

/* text: the words, line by line. Gives {kind, got: {field: value}, unsure: [fields], name, birth}. */
export function readDoc(text) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.replace(/[‘’`]/g, "'").replace(/\s+$/, '').trim()).filter(l => l.replace(/\W/g, '').length > 1), all = lines.join('\n'), got = {}, unsure = [], put = (k, r) => { if (r && r.v) { got[k] = r.v; if (!r.sure) unsure.push(k); } };
  const B = bankIn(rowsText(text)), M = settle([B], 1), ifsc = M.got.ifsc && !M.worked; let kind = M.card ? '' : kindOf(all, B.signs); const pan = findPan(lines), adr = findAadhaar(lines);
  if (!kind) kind = pan ? 'pan' : !M.card && (ifsc || B.signs >= 3) ? 'bank' : (adr && adr.sure) || (/government of india|govt\.? of india/i.test(all) && /birth|\bdob\b|\byob\b/i.test(all) && /\b(fe)?male\b/i.test(all)) ? 'aadhaar' : ''; if (kind === 'aadhaar' && ifsc && !adr) kind = 'bank';
  let name = '', birth = ''; const info = {}, sex = kind === 'aadhaar' ? (/\bfemale\b|महिला|ಮಹಿಳೆ|స్త్రీ/i.test(all) ? 'F' : /\bmale\b|पुरुष|ಪುರುಷ|పురుషుడు/i.test(all) ? 'M' : /transgender/i.test(all) ? 'O' : '') : '';
  if (pan && (kind === 'pan' || pan.sure)) put('pan', pan);
  if (adr && (kind === 'aadhaar' || (adr.sure && kind !== 'bank'))) put('aadhaar', adr);
  if (kind === 'pan') {
    // New cards print labels. Old cards print the name, the parent's name and the date, in that order.
    name = after(lines.filter(l => !/father|mother/i.test(l)), /(^|[^a-z])names?\b\s*[:/]?/i, 2); const dad = after(lines, /father'?s?\s*names?|father/i, 2); if (dad && dad !== name) Object.assign(got, { parent: proper(dad) });
    if (!name) { const i = lines.findIndex(l => /income\s*tax|govt|government/i.test(l)), L = lines.slice(i + 1).filter(l => !/perman|account number/i.test(l)).map(nameLike).filter(Boolean); name = L[0] || ''; if (L[1] && !got.parent) got.parent = proper(L[1]); }
    birth = findBirth(lines, info);
  } else if (kind === 'aadhaar') {
    birth = findBirth(lines, info); const i = lines.findIndex(l => /birth|dob|yob/i.test(l)); for (let k = i - 1; k >= Math.max(0, i - 4) && i > 0 && !name; k--) name = nameLike(lines[k]); if (!name) name = after(lines, /^to\b[\s,.:]*/i, 3); Object.assign(got, findHome(lines)); if (!got.parent && !got.careOf) Object.assign(got, findKin(lines));
  }
  // Bank details also stand on a payslip or a letter.
  const bank = (kind === 'bank' || ifsc || B.signs >= 5) && !M.card; if (bank) { for (const k of ['ifsc', 'acct', 'bank', 'holder', 'upi']) if (M.got[k]) { got[k] = M.got[k]; if (M.unsure.includes(k)) unsure.push(k); } if (!name && kind === 'bank') name = M.got.holder || ''; }
  const near = (re, n) => { for (let i = 0; i < lines.length; i++) if (re.test(lines[i])) for (const l of [lines[i], lines[i + 1] || '']) { const m = l.replace(/(\d)[\s-](?=\d)/g, '$1').match(new RegExp(`(?<!\\d)\\d{${n}}(?!\\d)`)); if (m) return m[0]; } return ''; };
  const uan = near(/\buan\b|universal account/i, 12), esi = near(/insurance (no|number)|\bip (no|number)|\besic?\b/i, 10) || near(/employer.*code|\besic?\b/i, 17); if (uan) { got.uan = uan; if (!kind) kind = 'uan'; } if (esi) { got.esi = esi; if (!kind) kind = 'uan'; }
  const weak = !!kind && !KINDS.some(([k, a]) => k === kind && a.test(all));   // only a word that other papers have too
  return { kind, ...(weak ? { weak } : {}), got, unsure: [...new Set(unsure)], name: name ? proper(name) : '', birth, signs: B.signs, ...(bank ? { names: M.names, ...(M.old ? { old: M.old } : {}), ...(M.worked && got.ifsc ? { worked: true } : {}), ...(M.masked ? { masked: M.masked } : {}) } : M.card ? { card: true } : {}), ...(info.year ? { yob: true } : {}), ...(sex ? { gender: sex } : {}) };
}
// How much of what this kind of paper should give was found. The reader tries again, turned or in another way, until it is 1.
export const WANT = { pan: ['pan'], aadhaar: ['aadhaar'], bank: ['acct', 'ifsc'] };
export const found = r => { const w = WANT[r.kind]; return w ? w.filter(k => r.got[k] && !(r.unsure.includes(k) && k !== 'holder')).length / w.length + w.filter(k => r.got[k]).length * 0.01 : r.kind ? 0.5 : Object.keys(r.got).length ? 0.4 : 0; };
// Two readings of the same paper: keeps the surer value of each field.
export function mix(a, b) { if (!a) return b; if (!b) return a; const kind = (a.weak && b.kind && !b.weak ? b.kind : a.kind) || b.kind, weak = kind === a.kind ? a.weak && !(b.kind === kind && !b.weak) : b.weak, got = { ...b.got, ...a.got }, unsure = []; for (const k in got) { const ua = !(k in a.got) || a.unsure.includes(k), ub = !(k in b.got) || b.unsure.includes(k); if (ua && !ub) got[k] = b.got[k]; if (ua && ub && !(a.got[k] && a.got[k] === b.got[k])) { if (a.unsure.includes(k) || b.unsure.includes(k)) unsure.push(k); } } return { kind, ...(weak ? { weak: true } : {}), got, unsure, signs: Math.max(a.signs || 0, b.signs || 0), ...((a.card || b.card) && !(kind === 'aadhaar' && !weak) ? { card: true } : {}), name: a.name || b.name, birth: a.birth && !a.yob ? a.birth : b.birth && !b.yob ? b.birth : a.birth || b.birth, ...((a.birth && !a.yob) || (b.birth && !b.yob) || !(a.birth || b.birth) ? {} : { yob: true }), ...(a.gender || b.gender ? { gender: a.gender || b.gender } : {}), ...(a.qr || b.qr ? { qr: true } : {}) }; }
/* Everything the papers of one person say, joined. The father on a PAN card comes first, then S/O or D/O on the Aadhaar, then W/O, then C/O. */
export function gather(L) {
  const got = {}, odd = new Set(); for (const d of L) for (const k in d.got) { if (['parent', 'parentOf', 'careOf'].includes(k)) continue; if (!got[k] || (odd.has(k) && !d.unsure.includes(k)) || (d.qr && k === 'address')) { got[k] = d.got[k]; d.unsure.includes(k) ? odd.add(k) : odd.delete(k); } }
  const sex = L.map(d => d.gender).find(Boolean) || '', of = (f, r) => L.filter(d => d.got.parent && f(d)).map(d => ({ v: d.got.parent, of: d.got.parentOf || '', r, qr: d.qr, odd: d.unsure.includes('parent') })), P = [...of(d => d.kind !== 'pan' && ['S', 'D'].includes(d.got.parentOf), 1), ...of(d => d.kind !== 'pan' && !d.got.parentOf, 1.5), ...of(d => d.kind === 'pan', 2), ...of(d => d.got.parentOf === 'W', 3), ...of(d => d.got.parentOf === 'C', 4), ...L.filter(d => d.got.careOf).map(d => ({ v: d.got.careOf, of: 'C', r: 5, odd: d.unsure.includes('parent') }))].sort((a, b) => a.r - b.r || !!b.qr - !!a.qr || !!a.odd - !!b.odd)[0], pan = L.find(d => d.kind === 'pan' && d.got.parent);
  if (P) { const same = pan && P.r < 2 && !P.qr && sameName(pan.got.parent, P.v) >= 0.5; got.parent = same ? pan.got.parent : P.v; if (P.odd && !same) odd.add('parent'); got.parentOf = P.of || (sex === 'F' ? 'D' : 'S'); }
  const b = L.filter(d => d.birth).sort((a, c) => !!a.yob - !!c.yob)[0]; return { got, odd, gender: sex, born: b && !b.yob ? b.birth : '', year: b ? b.birth : '', name: (L.find(d => d.qr && d.name) || L.find(d => d.name) || {}).name || '' };
}
export const years = (birth, today) => { const [y, m, d] = birth.split('-').map(Number), [a, b, c] = today.split('-').map(Number); return a - y - (b < m || (b === m && c < d) ? 1 : 0); };
