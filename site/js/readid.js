// Finds PAN, Aadhaar, bank, UAN and ESI details in the words read from a photo or PDF of a paper.
// Only words go in and only fields come out, so every rule here can be tested on its own.
// The full Aadhaar number never leaves this file: only its last 4 digits are given back.
import { PAN, IFSC } from './core.js';

/* ---------- small repairs for letters and digits that a camera mixes up ---------- */
const L2D = { O: '0', Q: '0', D: '0', U: '0', I: '1', L: '1', '|': '1', '!': '1', Z: '2', E: '3', A: '4', S: '5', $: '5', G: '6', T: '7', B: '8' }, D2L = { 0: 'O', 1: 'I', 2: 'Z', 4: 'A', 5: 'S', 6: 'G', 8: 'B' };
const toD = c => (/\d/.test(c) ? c : L2D[c] || ''), toL = c => (/[A-Z]/.test(c) ? c : D2L[c] || '');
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

/* ---------- bank ---------- */
export const BANKS = { SBIN: 'State Bank of India', HDFC: 'HDFC Bank', ICIC: 'ICICI Bank', UTIB: 'Axis Bank', KKBK: 'Kotak Mahindra Bank', CNRB: 'Canara Bank', BARB: 'Bank of Baroda', PUNB: 'Punjab National Bank', UBIN: 'Union Bank of India', IOBA: 'Indian Overseas Bank', IDIB: 'Indian Bank', BKID: 'Bank of India', CBIN: 'Central Bank of India', UCBA: 'UCO Bank', MAHB: 'Bank of Maharashtra', PSIB: 'Punjab and Sind Bank', YESB: 'Yes Bank', INDB: 'IndusInd Bank', IDFB: 'IDFC First Bank', FDRL: 'Federal Bank', KARB: 'Karnataka Bank', KVBL: 'Karur Vysya Bank', SIBL: 'South Indian Bank', CIUB: 'City Union Bank', TMBL: 'Tamilnad Mercantile Bank', RATN: 'RBL Bank', BDBL: 'Bandhan Bank', AUBL: 'AU Small Finance Bank', ESFB: 'Equitas Small Finance Bank', UJVN: 'Ujjivan Small Finance Bank', JSFB: 'Jana Small Finance Bank', ESMF: 'ESAF Small Finance Bank', FSFB: 'Fincare Small Finance Bank', SURY: 'Suryoday Small Finance Bank', IPOS: 'India Post Payments Bank', AIRP: 'Airtel Payments Bank', PYTM: 'Paytm Payments Bank', FINO: 'Fino Payments Bank', JIOP: 'Jio Payments Bank', NSPB: 'NSDL Payments Bank', DLXB: 'Dhanlaxmi Bank', JAKA: 'Jammu and Kashmir Bank', CSBK: 'CSB Bank', DCBL: 'DCB Bank', NKGS: 'NKGSB Bank', SRCB: 'Saraswat Bank', SVCB: 'SVC Bank', COSB: 'Cosmos Bank', PKGB: 'Karnataka Gramin Bank', KVGB: 'Karnataka Vikas Grameena Bank', APGV: 'Andhra Pradesh Grameena Vikas Bank', APGB: 'Andhra Pragathi Grameena Bank', CITI: 'Citibank', HSBC: 'HSBC', SCBL: 'Standard Chartered Bank', DBSS: 'DBS Bank', KSCB: 'Karnataka State Co-operative Apex Bank' };
export const bankOf = ifsc => BANKS[String(ifsc).slice(0, 4)] || '';
function ifscIn(w) {
  const s = w.toUpperCase().replace(/[^A-Z0-9|!$]/g, ''); if (s.length < 11 || s.length > 13) return null; let best = null;
  for (let i = 0; i + 11 <= s.length; i++) {
    const x = s.slice(i, i + 11), head = [...x.slice(0, 4)].map(toL).join(''); if (head.length !== 4 || !/^[0OQDU]$/.test(x[4])) continue; let tail = x.slice(5); const odd = [...tail].filter(c => !/\d/.test(c));
    if (odd.length && odd.length <= 2 && head !== 'BARB' && odd.every(c => L2D[c])) tail = [...tail].map(toD).join(''); if (/[^A-Z0-9]/.test(tail) || (BANKS[head] && head !== 'BARB' && !/\d{2}/.test(tail)) || (!BANKS[head] && !/\d{4}/.test(tail))) continue;
    const v = `${head}0${tail}`, fix = [...v].filter((c, j) => c !== x[j]).length, cost = fix + (BANKS[head] ? 0 : 5) + (s.length - 11); if (IFSC.test(v) && (!best || cost < best.cost)) best = { v, fix: fix + (s.length > 11 ? 1 : 0), cost };
  }
  return best;
}
export function findIfsc(lines) {
  let best = null; lines.forEach((l, i) => { const tag = /if[s5]c?|ifs code|rtgs|neft/i.test(l) || /if[s5]c/i.test(lines[i - 1] || ''), W = l.replace(/i\s*f\s*[s5]\s*c?(\s*code)?/gi, ' ').split(/[\s:;,()/-]+/); for (const w of [...W, ...W.map((_, k) => W.slice(k, k + 2).join('')), ...W.map((_, k) => W.slice(k, k + 3).join(''))]) { const x = ifscIn(w); if (x) { x.cost += tag ? 0 : 1.5; if (!best || x.cost < best.cost) best = x; } } });
  return best && (best.cost < 6 ? { v: best.v, sure: best.fix === 0 && !!BANKS[best.v.slice(0, 4)] } : null);
}
const ACLAB = /(a\s*\/?\s*c|acc(oun)?t|account)\.?\s*(no|num|number|n[o0])?\b|खाता|khata/i, NOTAC = /micr|cif|customer id|cust(omer)?\.?\s*(id|no)|mobile|phone|tel|toll|aadha|pan\b|pin\b|gst|date|nominee|branch code|uan|balance|crn/i;
export function findAccount(lines) {
  // On a printed page the ":" before the number is often read as a 1, so such a number is marked.
  let best = null; const colons = lines.filter(l => /^[A-Za-z][A-Za-z\/. ]{2,24}\s*:/.test(l)).length > 1;
  lines.forEach((l, i) => {
    const lab = ACLAB.test(l), after = ACLAB.test(lines[i - 1] || '') && !/\d{9,}/.test(String(lines[i - 1]).replace(/\s/g, '')), txt = lab ? l.replace(/(\d)[oO](?=[\doO])/g, '$10') : l;
    for (const g of txt.matchAll(/(?<![\w])(\d[\d\s-]{7,24}\d)(?![\w])/g)) {
      const parts = g[1].trim().split(/\s{2,}/); for (const p of parts) { let n = p.replace(/\D/g, ''), colon = false; if (/^1\s\d{9,}$/.test(p)) { n = n.slice(1); colon = true; } else if (n[0] === '1' && colons && lab && !/[:;.\-|]/.test(l.slice(0, g.index))) colon = true; if (n.length < 9 || n.length > 18) continue; const left = l.slice(0, g.index);
        const cost = (lab ? 0 : after ? 1 : 4) + (NOTAC.test(left) && !ACLAB.test(left) ? 5 : 0) + (!lab && /^[6-9]\d{9}$/.test(n) ? 4 : 0) + (!lab && aadhaarOk(n) ? 6 : 0) + (n.length < 10 ? 0.5 : 0); if (!best || cost < best.cost) best = { v: n, cost, colon }; }
    }
  });
  return best && best.cost < 6 ? { v: best.v, sure: best.cost < 1 && !best.colon } : null;
}

/* ---------- names, parent, address, date of birth ---------- */
const STOP = /income|tax|depart|govt|govern|india|permanent|account|number|card|signature|male|female|birth|date|dob|year|father|name|address|bank|branch|ifsc|micr|valid|issue|unique|identif|authority|help|www|customer|savings|passbook|nominee|cheque|bearer|rupees|please|code|state|limited|\bltd\b|mobile|phone|e-?mail|enrol|aadha|proof|citizen|download|photo/i;
const tidy = s => String(s || '').replace(/[^\p{L}\p{M} .']/gu, ' ').replace(/\s+/g, ' ').replace(/(^| )[a-z]{1,2}(?= |$)/g, ' ').replace(/\s+/g, ' ').trim();
export const nameLike = s => { const x = tidy(s), w = x.split(' ').filter(y => /^[A-Za-z.']+$/.test(y)); return w.length >= 1 && w.length <= 6 && x.replace(/[^A-Za-z]/g, '').length >= 4 && !STOP.test(x) && w.some(y => y.replace(/\W/g, '').length >= 3) && !/[^A-Za-z .']/.test(x) ? w.join(' ').replace(/^(mr|mrs|ms|shri|smt|kum|sri|km)\.?\s+/i, '') : ''; };
export const proper = s => s.toLowerCase().replace(/(^|[ .'])([a-z])/g, (_, a, b) => a + b.toUpperCase());
const after = (lines, re, n = 2) => { const i = lines.findIndex(l => re.test(l)); if (i < 0) return ''; const own = nameLike(lines[i].replace(re, '~').split('~').pop().replace(/^[\s:.\-/]+/, '')); if (own && own.length > 3) return own; for (let k = 1; k <= n; k++) { const x = nameLike(lines[i + k] || ''); if (x) return x; } return ''; };
const sims = (a, b) => { const T = s => s.toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(x => x.length > 1), A = T(a), B = T(b); if (!A.length || !B.length) return 0; const near = (x, y) => x === y || (x.length > 3 && y.length > 3 && (x.startsWith(y) || y.startsWith(x) || off(x, y) <= 1)), n = A.filter(x => B.some(y => near(x, y))).length; return n / Math.min(A.length, B.length); };
function off(a, b) { if (Math.abs(a.length - b.length) > 1) return 9; let i = 0; while (i < a.length && a[i] === b[i]) i++; let j = 0; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++; return Math.max(a.length, b.length) - i - j; }
// Is this the same person? 1 is the same name, 0 is a different one.
export const sameName = (a, b) => { const s = sims(a, b); if (s) return s; const i = x => x.toLowerCase().replace(/[^a-z]/g, ''); return i(a) && (i(a).includes(i(b)) || i(b).includes(i(a))) ? 1 : 0; };
export function findBirth(lines, info = {}) {
  const L = lines.filter(l => !/issue|valid|expiry|download|generated|print/i.test(l)); for (const tag of [true, false]) for (let i = 0; i < L.length; i++) { if (tag && !/birth|dob|yob|जन्म/i.test(L[i]) && !/birth|dob/i.test(L[i - 1] || '')) continue; const m = L[i].match(/(\d{2})[/.\-\s](\d{2})[/.\-\s]((?:19|20)\d{2})/); if (m && +m[2] >= 1 && +m[2] <= 12 && +m[1] <= 31) return `${m[3]}-${m[2]}-${m[1]}`; const y = tag && L[i].match(/(?:birth|yob)\D{0,6}((?:19|20)\d{2})\b/i); if (y) { info.year = true; return `${y[1]}-12-31`; } }
  return '';
}
// From "S/O: Ramesh, 12 Lake Road, …, 560001" on an Aadhaar: the parent's name and the address.
export function findHome(lines) {
  const t = lines.join('\n'), i = t.search(/address\s*:?|\b[SDWC]\s*[/]\s*[O0]\b/i); if (i < 0) return {}; let x = t.slice(i).replace(/^address\s*:?/i, '').replace(/\n/g, ', '); const pin = x.search(/\b[1-9]\d{2}\s?\d{3}\b/); if (pin < 0) return {}; x = x.slice(0, pin + 7);
  const m = x.match(/\b([SDWC])\s*[/]\s*[O0]\s*[:.,-]?\s*([A-Za-z .']{3,40}?)(?=[,;\n]|\s{2,}|$)/i), who = m && nameLike(m[2]), side = m && m[1].toUpperCase(), adr = (m ? x.slice(m.index + m[0].length) : x).replace(/[^\w\s,./#()-]/g, ' ').replace(/\s*,[\s,.]*/g, ', ').replace(/\s+/g, ' ').replace(/^[\s,.:-]+|[\s,.:-]+$/g, '');
  return { ...(who && side !== 'C' ? { parent: proper(who), parentOf: side } : who ? { careOf: proper(who) } : {}), ...(adr.length > 15 && adr.length < 260 && adr.split(' ').length >= 4 ? { address: adr } : {}) };
}

/* ---------- which paper is it ---------- */
const KINDS = [['aadhaar', /aadha+r|unique identif|uidai|आधार|mera aadhaar/i], ['pan', /income\s*tax|permanent account/i], ['resign', /resign(ation)?\b.*(letter|post|position)|i (hereby )?resign|tender my resignation/i], ['relieving', /reliev|experience (certificate|letter)|pay ?slip|salary slip|full and final/i], ['police', /police (verification|clearance|station)|character certificate|antecedent/i], ['education', /marks?\s*(card|sheet|memo)|secondary (school|education)|sslc|\bssc\b|\bpuc\b|university|board of|degree|diploma|intermediate|transfer certificate/i],
  ['uan', /universal account|\buan\b|epfo|provident fund|insurance (no|number)|\besic?\b/i], ['bank', /ifsc|passbook|a\/c payee|account (number|no|holder)|savings (bank|account)|\bcheque\b|micr/i], ['address', /driving licen[cs]e|election commission|elector|voter|ration card|electricity|water bill|gas (bill|connection)|rent(al)? agreement|passport/i]];

/* text: the words, line by line. Gives {kind, got: {field: value}, unsure: [fields], name, birth}. */
export function readDoc(text) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.replace(/[‘’`]/g, "'").replace(/\s+$/, '').trim()).filter(l => l.replace(/\W/g, '').length > 1), all = lines.join('\n'), got = {}, unsure = [], put = (k, r) => { if (r && r.v) { got[k] = r.v; if (!r.sure) unsure.push(k); } };
  let kind = (KINDS.find(([, re]) => re.test(all)) || [])[0] || ''; const pan = findPan(lines), adr = findAadhaar(lines), ifsc = findIfsc(lines);
  if (!kind) kind = pan ? 'pan' : ifsc ? 'bank' : adr && adr.sure ? 'aadhaar' : ''; if (kind === 'aadhaar' && ifsc && !adr) kind = 'bank';
  let name = '', birth = ''; const info = {}, sex = kind === 'aadhaar' ? (/\bfemale\b|महिला|ಮಹಿಳೆ|స్త్రీ/i.test(all) ? 'F' : /\bmale\b|पुरुष|ಪುರುಷ|పురుషుడు/i.test(all) ? 'M' : /transgender/i.test(all) ? 'O' : '') : '';
  if (pan && (kind === 'pan' || pan.sure)) put('pan', pan);
  if (adr && (kind === 'aadhaar' || (adr.sure && kind !== 'bank'))) put('aadhaar', adr);
  if (kind === 'pan') {
    // New cards print labels. Old cards print the name, the parent's name and the date, in that order.
    name = after(lines.filter(l => !/father|mother/i.test(l)), /(^|[^a-z])names?\b\s*[:/]?/i, 2); const dad = after(lines, /father'?s?\s*names?|father/i, 2); if (dad && dad !== name) Object.assign(got, { parent: proper(dad) });
    if (!name) { const i = lines.findIndex(l => /income\s*tax|govt|government/i.test(l)), L = lines.slice(i + 1).filter(l => !/perman|account number/i.test(l)).map(nameLike).filter(Boolean); name = L[0] || ''; if (L[1] && !got.parent) got.parent = proper(L[1]); }
    birth = findBirth(lines, info);
  } else if (kind === 'aadhaar') {
    birth = findBirth(lines, info); const i = lines.findIndex(l => /birth|dob|yob/i.test(l)); for (let k = i - 1; k >= Math.max(0, i - 4) && i > 0 && !name; k--) name = nameLike(lines[k]); if (!name) name = after(lines, /^to\b[\s,.:]*/i, 3); Object.assign(got, findHome(lines));
  } else if (kind === 'bank' || ifsc) {
    const ac = findAccount(lines); put('ifsc', ifsc); put('acct', ac); if (ifsc && bankOf(ifsc.v)) { const br = (all.match(/branch\s*(?:name)?\s*[:-]\s*([A-Za-z][A-Za-z .,-]{2,40}?)(?=\s{2,}|\n|$|ifsc|code)/i) || [])[1]; got.bank = bankOf(ifsc.v) + (br && nameLike(br) ? `, ${proper(tidy(br))}` : ''); }
    name = after(lines, /(account|a\/?c|customer)\s*(holder)?'?s?\s*names?|name of (the )?(account|customer|a\/?c)[a-z ]*|holder'?s? name|^names?\b|\bnames?\s*[:-]/i, 2); if (!name) { const h = lines.map(l => l.match(/^(?:mr|mrs|ms|shri|smt|kum|sri)\.?\s+(.+)/i)).find(Boolean); name = h ? nameLike(h[1]) : ''; } if (name) { got.holder = proper(name); unsure.push('holder'); }
    const up = all.match(/\b([a-z0-9][a-z0-9._-]{1,40}@(?:ok[a-z]+|ybl|ibl|axl|upi|paytm|apl|sbi|hdfcbank|icici|axisbank|kotak|[a-z]{3,12}))\b(?!\.)/i); if (up) got.upi = up[1].toLowerCase();
  }
  const near = (re, n) => { for (let i = 0; i < lines.length; i++) if (re.test(lines[i])) for (const l of [lines[i], lines[i + 1] || '']) { const m = l.replace(/(\d)[\s-](?=\d)/g, '$1').match(new RegExp(`(?<!\\d)\\d{${n}}(?!\\d)`)); if (m) return m[0]; } return ''; };
  const uan = near(/\buan\b|universal account/i, 12), esi = near(/insurance (no|number)|\bip (no|number)|\besic?\b/i, 10) || near(/employer.*code|\besic?\b/i, 17); if (uan) { got.uan = uan; if (!kind) kind = 'uan'; } if (esi) { got.esi = esi; if (!kind) kind = 'uan'; }
  return { kind, got, unsure: [...new Set(unsure)], name: name ? proper(name) : '', birth, ...(info.year ? { yob: true } : {}), ...(sex ? { gender: sex } : {}) };
}
// How much of what this kind of paper should give was found. The reader tries again, turned or in another way, until it is 1.
export const WANT = { pan: ['pan'], aadhaar: ['aadhaar'], bank: ['acct', 'ifsc'] };
export const found = r => { const w = WANT[r.kind]; return w ? w.filter(k => r.got[k] && !(r.unsure.includes(k) && k !== 'holder')).length / w.length + w.filter(k => r.got[k]).length * 0.01 : r.kind ? 0.5 : Object.keys(r.got).length ? 0.4 : 0; };
// Two readings of the same paper: keeps the surer value of each field.
export function mix(a, b) { if (!a) return b; if (!b) return a; const kind = a.kind || b.kind, got = { ...b.got, ...a.got }, unsure = []; for (const k in got) { const ua = !(k in a.got) || a.unsure.includes(k), ub = !(k in b.got) || b.unsure.includes(k); if (ua && !ub) got[k] = b.got[k]; if (ua && ub && !(a.got[k] && a.got[k] === b.got[k])) { if (a.unsure.includes(k) || b.unsure.includes(k)) unsure.push(k); } } return { kind, got, unsure, name: a.name || b.name, birth: a.birth && !a.yob ? a.birth : b.birth && !b.yob ? b.birth : a.birth || b.birth, ...((a.birth && !a.yob) || (b.birth && !b.yob) || !(a.birth || b.birth) ? {} : { yob: true }), ...(a.gender || b.gender ? { gender: a.gender || b.gender } : {}), ...(a.qr || b.qr ? { qr: true } : {}) }; }
/* Everything the papers of one person say, joined. The father on a PAN card comes first, then S/O or D/O on the Aadhaar, then W/O, then C/O. */
export function gather(L) {
  const got = {}, odd = new Set(); for (const d of L) for (const k in d.got) { if (['parent', 'parentOf', 'careOf'].includes(k)) continue; if (!got[k] || (odd.has(k) && !d.unsure.includes(k)) || (d.qr && k === 'address')) { got[k] = d.got[k]; d.unsure.includes(k) ? odd.add(k) : odd.delete(k); } }
  const sex = L.map(d => d.gender).find(Boolean) || '', of = (f, r) => L.filter(d => d.got.parent && f(d)).map(d => ({ v: d.got.parent, of: d.got.parentOf || '', r, qr: d.qr })), P = [...of(d => d.kind !== 'pan' && ['S', 'D'].includes(d.got.parentOf), 1), ...of(d => d.kind === 'pan', 2), ...of(d => d.got.parentOf === 'W', 3), ...of(d => d.got.parentOf === 'C', 4), ...L.filter(d => d.got.careOf).map(d => ({ v: d.got.careOf, of: 'C', r: 5 }))].sort((a, b) => a.r - b.r || !!b.qr - !!a.qr)[0], pan = L.find(d => d.kind === 'pan' && d.got.parent);
  if (P) { got.parent = pan && P.r === 1 && !P.qr && sameName(pan.got.parent, P.v) >= 0.5 ? pan.got.parent : P.v; got.parentOf = P.of || (sex === 'F' ? 'D' : 'S'); }
  const b = L.filter(d => d.birth).sort((a, c) => !!a.yob - !!c.yob)[0]; return { got, odd, gender: sex, born: b && !b.yob ? b.birth : '', year: b ? b.birth : '', name: (L.find(d => d.qr && d.name) || L.find(d => d.name) || {}).name || '' };
}
export const years = (birth, today) => { const [y, m, d] = birth.split('-').map(Number), [a, b, c] = today.split('-').map(Number); return a - y - (b < m || (b === m && c < d) ? 1 : 0); };
