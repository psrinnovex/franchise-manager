// The app of the other owners (look.js) in their own language: English, Hindi, Kannada, Telugu.
// Its screens are written in English, and many parts of them are shared with the main owner's app, which stays in English. So the words are changed
// here, on the page itself: right after something is drawn and before anyone sees it. The numbers, names and amounts on it are never touched.
// The words are in look-words.js. A text that is not there stays in English and is noted in `missed`; test/speak.browser.mjs looks at every screen for those.
import { LANGS, LOCALE, W as STAFF, tr } from './lang.js';
import { setWords } from './kit.js';

const KEY = 'owner-lang'; let l = 0, watch = null, names = new Set(), cache = new Map(); export const missed = new Map();
export const langNow = () => l;
// The first letter of a day of the week, or nothing in English.
export const dayLetter = d => (l ? d.toLocaleDateString(LOCALE[l], { weekday: 'narrow' }) : '');
// The main owner who looks at this app in their own phone (`peek`) tries a language for that tab only. Their own app is not changed by it.
const place = peek => (peek ? sessionStorage : localStorage);
export const langSaved = peek => { try { return Math.max(0, LANGS.findIndex(x => x[0] === place(peek).getItem(KEY))); } catch { return 0; } };
export const langKeep = (i, peek) => { try { place(peek).setItem(KEY, LANGS[i][0]); } catch {} };

/* ---------- dates and numbers inside a text ----------
   In the words of look-words.js: # a number, an amount or a time. @ a date, a month, a day of the week, Today, Yesterday. */
const STOP = '(?<!(?<!\\p{L})\\p{L})[.!?]';   // the end of a sentence. The point after an initial, as in K. Ravi, is none.
const N = '\ue000', D = '\ue001', IN = '\ue002', OUT = '\ue003';
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const M = `(?:${MONTH.join('|')}|Sept|${MON.join('|')})`, W = `(?:${WEEK.join('|')}|${WD.join('|')})`, UNIT = { lakh: ['लाख', 'ಲಕ್ಷ', 'లక్షలు'], crore: ['करोड़', 'ಕೋಟಿ', 'కోట్లు'] };
const PART = new RegExp(`(?<![\\p{L}\\p{N}])(?:(?<w>${W}),? )?(?<d>\\d{1,2}) (?<m>${M})(?![\\p{L}])(?:,? (?<y>\\d{4}))?|(?<![\\p{L}])(?<m2>${M})(?: (?<y2>\\d{4}))?(?![\\p{L}\\p{N}])|(?<![\\p{L}])(?<w2>${W}|Today|Yesterday|Tomorrow)(?![\\p{L}])`
  + `|(?<![\\p{L}\\p{N}])(?<t>\\d{1,2}(?::\\d{2}){0,2}[\\s\\u202f]?(?:am|pm)|\\d{1,2}(?::\\d{2}){1,2})(?![\\p{L}])|(?<![\\p{L}\\p{N}])(?<n>[−-]?₹?[\\d,.]*\\d)(?: (?<u>lakh|crore)(?![\\p{L}])|(?:st|nd|rd|th)(?![\\p{L}])|%)?`, 'gu');
const said = {}, inWords = (o, d) => (said[`${l}${Object.keys(o)}${Object.values(o)}${+d}`] ??= d.toLocaleDateString(LOCALE[l], o));
// "Jan" is written out in Kannada and Telugu: the short form there is also the word for people.
const mon = s => { if (s === 'Jan' && l > 1) s = 'January'; const i = MONTH.indexOf(s), k = i < 0 ? MON.indexOf(s.slice(0, 3)) : i; return inWords({ month: i < 0 || (s === 'May' && !long) ? 'short' : 'long' }, new Date(2024, k, 1)); }, wday = s => { const i = WEEK.indexOf(s); return inWords({ weekday: i < 0 ? 'short' : 'long' }, new Date(2024, 0, 1 + (i < 0 ? WD.indexOf(s) : i))); };
let long = true; const DAY = { Today: 'ptoday', Yesterday: 'pyest', Tomorrow: 'ptom' };
function write(raw, g) {
  if (g.m) { long = false; const x = `${g.w ? `${wday(g.w)}, ` : ''}${g.d} ${mon(g.m)}${g.y ? ` ${g.y}` : ''}`; long = true; return x; } if (g.m2) return `${mon(g.m2)}${g.y2 ? ` ${g.y2}` : ''}`; if (g.w2) return DAY[g.w2] ? tr(l, DAY[g.w2]) : wday(g.w2);
  return g.u ? `${g.n} ${UNIT[g.u][l - 1]}` : g.n ? raw.replace(/(\d)(?:st|nd|rd|th)$/, '$1') : raw;
}
// The text with a mark in the place of every number and date, and what stood there: as it was, and in the language.
function cut(s) { const got = []; return { k: s.replace(PART, (raw, ...a) => { const g = a[a.length - 1], date = g.m || g.m2 || g.w2; got.push([raw, write(raw, g)]); return date ? D : N; }), got }; }

/* ---------- the words ----------
   A line is [English, Hindi, Kannada, Telugu]. Two English forms are parted by |. * stands for a name or anything that stays as it is, ^ for a name
   that is known, ~ for words of the same sentence that are changed themselves. In the other languages $1, $2 are what stood at the first and second mark, and # and @ stand for them too when the order is
   the same. [ ] is a part with its own look, such as bold; [2:…] is the second of these, when another language needs them in another order. */
const mark = s => s.replace(/#/g, N).replace(/@/g, D).replace(/\[(?:\d:)?/g, IN).replace(/\]/g, OUT), sharp = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), exact = new Map(), asIs = new Map(), loose = [];
const inOrder = w => { let i = 0; return w.includes('$') ? w : w.replace(/[#@]/g, () => '$' + ++i); };
function learn(en, w) {
  const k = mark(en), J = [...k].filter(c => c === N || c === D || '*^~'.includes(c)); if (!/[*^~]/.test(k)) { if (!exact.has(k)) exact.set(k, w); return; }
  loose.push({ r: new RegExp(`^${sharp(k).replace(/\\[*^]|~/g, `((?:(?!${STOP} )[^${IN}${OUT}])+?)`).replace(new RegExp(`[${N}${D}]`, 'g'), '($&)')}$`, 'u'), J, w, n: k.replace(/[*^~]/g, '').length });
}
// The staff app has many of the same words already (lang.js). These are taken from there, so that both apps say the same. The words above come first.
const SAME = /^(k|d|dx|dh|dg)_|^p(best|bestx|even|key|next|none|prev|same|score|tap|target|today|trend|week|yest|dayx|weekx|monthx)$|^ros|^u(open|photo|skip|skipall|use|who|whox|colsx|never)$|^(A|P|H|L|O|al|alon|alyes|alhome|alblock|allater|alwhat|alupdb|again|attend|attb|bonus|cancel|cmp|home|house|guard|packer|putaway|si|ret|urgent|incentive|inst|lastw|msgs|c_name|c_items|letter|oneday|ot|score|workpay|lshow|olshift|mchg|updb|updx|points|noshift|jnet|today|pfdel|pfclose)$/;
const bare = x => x.replace(/[.:।\s]+$/, '');
// The words come only to a phone that needs them, so that nobody else waits for them. False: they did not come, and the app stays in English.
let ready = null, here = false;
export const words = () => (ready ||= import('./look-words.js').then(({ WORDS }) => {
  for (const [en, ...w] of WORDS) for (const e of en.split('|')) learn(e, w.map(inOrder));
  for (const k in STAFF) if (SAME.test(k)) {
    const [en, ...w] = STAFF[k], at = en.match(/\{\w+\}/g); if (at) learn(en.replace(/^\{n\} (?=people|change|found|to|not)/, '# ').replace(/\{\w+\}/g, '~'), w.map(x => at.reduce((y, m, i) => y.split(m).join('$' + (i + 1)), x)));
    else { if (!asIs.has(en)) asIs.set(en, w); if (!asIs.has(bare(en))) asIs.set(bare(en), w.map(bare)); }
  }
  loose.sort((a, b) => b.n - a.n); return (here = true);
}).catch(e => { console.warn(e); ready = null; return false; }));
export const haveWords = () => here;
// One person is not "people" in Hindi and Telugu.
const ONE = [[/(?<![\d.,])1 लोग(?:ों)?(?!\p{L}|\p{M})/gu, '1 व्यक्ति'], null, [/(?<![\d.,])1 మంది(కి|ని)?(?!\p{L}|\p{M})/gu, '1 వ్యక్తి$1']], put = (w, A) => { const s = w.replace(/\$(\d)/g, (_, i) => A[i - 1] ?? ''), o = ONE[l - 1]; return o ? s.replace(o[0], o[1]) : s; };
// A line without open places: it always wins.
function sure(s) { const { k, got } = cut(s), w = exact.get(k); return w ? put(w[l - 1], got.map(x => x[1])) : asIs.has(s) ? asIs.get(s)[l - 1] : k === D || k === N ? got[0][1] : null; }
// A line with open places, the longest one that fits: [how much of it was the same, the words].
function near(s) {
  const { k, got } = cut(s);
  for (const x of loose) {
    const m = x.r.exec(k); if (!m || x.J.some((c, j) => c === '^' && !names.has(m[j + 1]))) continue; let i = 0;
    return [x.n, () => put(x.w[l - 1], x.J.map((c, j) => { if (c === N || c === D) return got[i++][1]; const raw = m[j + 1].replace(new RegExp(`[${N}${D}]`, 'g'), () => got[i++][0]); return c === '~' ? say(raw) : raw; }))];
  }
  return null;
}
const ENDS = new RegExp(`(?<=${STOP}${OUT}?)\\s+(?=\\S)`, 'u'), LETTER = /[A-Za-z]/, end = s => (s === '.' ? ['।', '.', '.'][l - 1] : s), TAIL = /^(.*?)([.:,…]+)$/su;
// The whole text, with or without the full stop at its end.
function whole(s) {
  const a = sure(s); if (a !== null) return a; const e = TAIL.exec(s), t = e && LETTER.test(e[1]) ? e[1] : '', b = t ? sure(t) : null; if (b !== null) return b + end(e[2]);
  const x = near(s), y = t ? near(t) : null; return y && (!x || y[0] >= x[0]) ? y[1]() + end(e[2]) : x && x[1]();
}
// One text in the language. Sentences, and things with commas between them, are looked up one by one when the whole is not known.
export function say(text) {
  if (!l || !LETTER.test(text) || names.has(text)) return text; const had = cache.get(text); if (had !== undefined) return had;
  const keep = x => { cache.set(text, x); return x; }, w = whole(text); if (w !== null) return keep(w);
  const L = text.split(ENDS); if (L.length > 1) return keep(L.map(say).join(' '));
  const e = TAIL.exec(text); if (e && LETTER.test(e[1])) return keep(say(e[1]) + end(e[2]));
  const C = text.split(/(?<=:)\s+(?=\S)/); if (C.length > 1) return keep(C.map(say).join(' ')); const P = text.split(', '); if (P.length > 1) return keep(P.map(say).join(', ')); const Q = text.split('. '); if (Q.length > 1) return keep(Q.map(say).join('. '));
  if (!cut(text).k.replace(/[^A-Za-z]/g, '')) return keep(text); if (!missed.has(text)) missed.set(text, 1); return keep(text);
}

/* ---------- the page ---------- */
const INLINE = new Set(['B', 'SPAN', 'SMALL', 'I', 'EM', 'STRONG', 'A', 'S', 'BUTTON']), NOT = 'script,style,textarea,[translate=no]', TIPS = ['aria-label', 'placeholder', 'title', 'alt'], done = new WeakMap();
const plain = e => e.nodeType === 1 && INLINE.has(e.tagName) && e.childNodes.length === 1 && e.firstChild.nodeType === 3;
const node = t => { if (!LETTER.test(t.data) || done.get(t) === t.data) return; const [, a, s, z] = /^(\s*)([^]*?)(\s*)$/.exec(t.data), x = say(s.replace(/\s+/g, ' ')); if (x !== s) t.data = a + x + z; done.set(t, t.data); };
// Words with bold or coloured parts between them are one sentence, and another language may need them in another order. More sentences in a row are
// looked up one by one when the whole is not known. The parts keep the number they have on the page.
function inParts(k) {
  const w = whole(k); if (w !== null) return w; const L = k.split(ENDS); if (L.length < 2) return null; let n = 0; const out = [];
  for (const p of L) { const has = p.split(IN).length - 1; if (has !== p.split(OUT).length - 1) return null; let x = whole(p), i = 0; if (x === null) { if (has) return null; x = say(p); } out.push(x.replace(/\[(?:(\d):)?/g, (_, d) => `[${n + (d ? Number(d) : ++i)}:`)); n += has; }
  return out.join(' ');
}
function sentence(L) {
  const s = L.map(n => (n.nodeType === 3 ? n.data : IN + n.textContent + OUT)).join(''), [, a, k, z] = /^(\s*)([^]*?)(\s*)$/.exec(s), x = LETTER.test(k) ? inParts(k.replace(/\s+/g, ' ')) : null; if (x === null) return false;
  const E = L.filter(n => n.nodeType === 1), at = L[0].previousSibling, box = L[0].parentNode; let i = 0; const out = [];
  for (const [, t, no, b] of x.matchAll(/([^[\]]+)|\[(?:(\d+):)?([^\]]*)\]/g)) if (t !== undefined) out.push(document.createTextNode(t)); else { const e = E[no ? no - 1 : i]; i++; if (!e) continue; e.firstChild.data = b; done.set(e.firstChild, b); out.push(e); }
  if (a) out.unshift(document.createTextNode(a)); if (z) out.push(document.createTextNode(z)); for (const n of L) n.remove(); let after = at ? at.nextSibling : box.firstChild; for (const n of out) { if (n.nodeType === 3) done.set(n, n.data); box.insertBefore(n, after); } return true;
}
function own(e) {
  if (e.closest(NOT)) return; for (const k of TIPS) { const v = e.getAttribute(k); if (v && LETTER.test(v)) { const x = say(v); if (x !== v) e.setAttribute(k, x); } }
  let run = [], any = false; const close = () => { if (run.some(n => n.nodeType === 3 && LETTER.test(n.data) && done.get(n) !== n.data) && !(run.length > 1 && run.some(n => n.nodeType === 1) && sentence(run))) run.forEach(n => n.nodeType === 3 && node(n)); run = []; };
  for (const n of e.childNodes) if (n.nodeType === 3) any ||= LETTER.test(n.data); if (!any) return;
  for (const n of [...e.childNodes]) { if (n.nodeType === 3 || plain(n)) run.push(n); else close(); } close();
}
const all = e => { own(e); for (const x of e.querySelectorAll('*')) own(x); };
function changed(R) {
  const deep = new Set(), one = new Set(); for (const r of R) { if (r.type !== 'childList') one.add(r.type === 'attributes' ? r.target : r.target.parentNode); else for (const n of r.addedNodes) if (n.nodeType === 1) deep.add(n); else if (n.nodeType === 3) one.add(r.target); }
  for (const e of one) if (e && e.isConnected) own(e); for (const e of deep) if (e.isConnected) all(e); watch.takeRecords();
}
const LOOK = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: TIPS };
/* Sets the language of the page: 0 is English. `known` are the names of people and stores, which are never changed.
   Whoever changes the language draws the screen again after it. */
export function speak(i, known = []) {
  if (!here) i = 0;  names = known instanceof Set ? known : new Set(known); if (i === l) return; l = i; cache = new Map(); document.documentElement.lang = LANGS[l][0]; const t = k => tr(l, k); if (watch) { watch.disconnect(); watch = null; }
  setWords(l ? { loc: LOCALE[l], today: t('ptoday'), yest: t('pyest'), tom: t('ptom'), clear: t('clear'), set: t('settime'), close: t('pfclose'), find: t('findx'), none: t('nofind'), help: t('helpx'), turn: t('turnx'), prev: t('pprev'), next: t('pnext'), choose: t('choose'), top: t('topx') } : null);
  if (!l) return; watch = new MutationObserver(changed); watch.observe(document.body, LOOK); all(document.body); watch.takeRecords();
}
// Someone who chose a language before sees the first screen in it already.
const chose = place => { try { return (place().getItem(KEY) || 'en') !== 'en'; } catch { return false; } }; if (chose(() => localStorage) || chose(() => sessionStorage)) await words();
