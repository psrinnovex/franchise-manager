// Loads and saves everything. In sample mode (Claude version only) changes stay in memory and are never saved.
// The online version never shows examples: until the first real store is saved its mode is 'new'.
import { mergeCfg, addMonths, monthOf, iso, daysIn, allFeeds, weekStart, daysFrom, paySpan, payMonth, leaveFrom, tracesOf, keepWhy, dropPlan } from './core.js';
import { sample } from './sample.js';

const LISTS = ['stores', 'staff', 'tasks', 'licences', 'notices', 'replies'];
const PRIVATE = ['costs', 'payouts', 'advances', 'warnings'];          // owner and Editors only
const MAPS = ['pay', 'money', 'closed', 'letters', 'feed', 'ids', 'managers', 'wins', 'papers', 'final', 'rosters', 'bills', 'invoices', 'wages', 'biz', 'rackplan'];  // owner only, except a store manager's own store in `ids` and `rackplan`
const empty = () => ({ stores: [], staff: [], days: [], pay: {}, money: {}, costs: [], payouts: [], advances: [], warnings: [], licences: [], tasks: [], closed: {}, handled: {}, notices: [], replies: [], letters: {}, feed: {}, ids: {}, managers: {}, wins: {}, papers: {}, final: {}, rosters: {}, bills: {}, invoices: {}, wages: {}, biz: {}, rackplan: {}, clean: {}, tickets: [], policy: null, cfg: mergeCfg({}) });

// `admin` is true for an owner. A store manager gets one store, without pay, money, letters or settings.
export const box = { D: empty(), mode: 'loading', canSave: false, admin: true, sync: '', from: null, view: false, main: true, only: null };   // main: the account that adds owners. only: the stores of an owner who is tied to some   // view: an owner who may look at everything and send messages, but not change anything
const changed = () => { if (!box.admin && box.cloud && box.cloud.touch) box.cloud.touch(); };   // a manager's change also updates the staff apps
let db = null, cloud = false, emit = () => {}, live = empty(), days = {}, handled = {}, seen = {}, chain = {};
export const onChange = fn => { emit = fn; };
export { daysFrom };
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const show = () => {
  const real = live.stores.length > 0;
  if (real) { live.noMoney = !box.admin; live.days = Object.values(days); live.handled = Object.assign({}, ...Object.values(handled), box.admin && !box.view ? {} : mine()); box.D = live; box.mode = 'live'; box.sync = ''; }
  else if (seen.stores && cloud) { box.D = live; box.mode = 'new'; box.sync = ''; }
  else if (seen.stores) { if (box.mode !== 'sample') { box.D = { ...empty(), ...sample(new Date()) }; box.mode = 'sample'; } box.sync = ''; }
  emit(); if (box.mode === 'live') { leaveDays(); syncFeeds(); }
};
const doc = d => ({ ...d.data(), id: d.id });

export async function start(online) {
  cloud = !!online; if (!online && (!window.claude || !window.claude.use)) return offline();
  const slow = setTimeout(() => { if (box.mode === 'loading') { box.sync = 'slow'; emit(); } }, 10000);
  db = online || (await window.claude.use('db').catch(() => null));
  if (!db) { clearTimeout(slow); return offline(); }
  if (!online) { const u = await window.claude.use('user').catch(() => null); if (u && (await u.canEdit().catch(() => null)) === false) { clearTimeout(slow); box.admin = false; box.mode = 'locked'; return emit(); } }
  box.canSave = true;
  const fail = name => e => { console.warn(name, e); if (name === 'stores' && box.mode === 'loading') { clearTimeout(slow); box.mode = 'error'; emit(); } };
  for (const c of [...LISTS, ...PRIVATE]) db.collection(c).onSnapshot(s => {
    live[c] = s.docs.map(doc); if (!s.metadata.fromCache) seen[c] = true;
    if (c === 'stores') { live.stores.sort((a, b) => (a.ts || 0) - (b.ts || 0)); if (!s.metadata.fromCache) { seen.stores = true; clearTimeout(slow); } }
    if (c === 'staff') live.staff.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    show();
  }, fail(c));
  for (const c of MAPS) db.collection(c).onSnapshot(s => { live[c] = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); if (!s.metadata.fromCache) seen[c] = true; show(); }, fail(c));
  // Help desk tickets have their own table. They are never copied or written from here.
  if (cloud) db.collection('tickets').onSnapshot(s => { live.tickets = s.docs.map(doc).filter(t => t.last); show(); }, fail('tickets'));
  db.doc('policy/rules').onSnapshot(s => { live.policy = s.exists ? s.data() : null; if (!s.metadata.fromCache) seen.policy = true; show(); }, fail('policy'));
  db.doc('settings/app').onSnapshot(s => { live.cfg = mergeCfg(s.exists ? s.data() : {}); if (!s.metadata.fromCache) seen.cfg = true; show(); early(); }, fail('settings'));
  db.collection('handled').onSnapshot(s => { handled = Object.fromEntries(s.docs.map(d => [d.id, d.data().items || {}])); show(); }, fail('handled'));
  box.from = daysFrom(iso(new Date()));
  db.collection('days').where('date', '>=', box.from).onSnapshot(s => {
    for (const k in days) if (days[k].date >= box.from) delete days[k];
    s.docs.forEach(d => { days[d.id] = doc(d); }); if (!s.metadata.fromCache) seen.days = true; show();
  }, fail('days'));
}
// What a manager has ticked off is kept on their own phone.
const mine = () => { try { return JSON.parse(localStorage.getItem('done') || '{}'); } catch { return {}; } };
function offline() { box.D = { ...empty(), ...sample(new Date()) }; box.mode = 'sample'; box.canSave = false; emit(); }

// Older months are fetched only when someone opens them. A salary month can begin in the month before, so both beginnings count.
const asked = {}, lost = {}, follow = {}, raw = {}, begins = m => (a => (a < `${m}-01` ? a : `${m}-01`))(paySpan(live.cfg, m).from);
export async function needMonth(m) {
  if (box.mode !== 'live' || !box.from || begins(m) >= box.from || asked[m]) return;
  asked[m] = true; delete lost[m]; const a = weekStart(begins(m)), b = `${m}-${daysIn(m)}`, q = db.collection('days').where('date', '>=', a).where('date', '<=', b);
  try { const s = await q.get(); s.docs.forEach(d => { raw[d.id] = d.data(); days[d.id] = doc(d); }); asked[m] = 'in'; show(); } catch (e) { asked[m] = false; lost[m] = Date.now(); console.warn(e); return emit(); }
  // From now on a change that someone makes in this month is seen here too, like in the newer months.
  if (!follow[m]) { follow[m] = true; q.onSnapshot(s => { let ch = false; const here = new Set(); s.docs.forEach(d => { const v = d.data(); here.add(d.id); if (raw[d.id] !== v) { raw[d.id] = v; days[d.id] = doc(d); ch = true; } }); for (const k in days) if (days[k].date >= a && days[k].date <= b && !here.has(k)) { delete days[k]; delete raw[k]; ch = true; } if (ch) show(); }, e => console.warn(e)); }
}
/* Are the reports of these days here? true: yes. false: they are on the way, and the screen is drawn again when they come. null: they did not load.
   Without this an older day would look as if nobody had sent a report. */
export function hasDays(from, to = from) {
  if (box.mode !== 'live' || !box.from || from >= box.from) return true; let all = true;
  for (let m = monthOf(from); m <= monthOf(to) && begins(m) < box.from; m = addMonths(m, 1)) { if (asked[m] === 'in') continue; if (!asked[m] && Date.now() - (lost[m] || 0) < 8000) return null; needMonth(m); all = false; }
  return all;
}
// Are all days here that count for a month: from the first day of its salary list to its last day? The same three answers as `hasDays`.
export function hasMonth(m) { if (box.mode !== 'live' || !box.from || begins(m) >= box.from || asked[m] === 'in') return true; if (!asked[m] && Date.now() - (lost[m] || 0) < 8000) return null; needMonth(m); return false; }
export const askAgain = () => { for (const m in lost) delete lost[m]; };
// Paid leave that was not used is kept, so it is counted from the first salary month that is not closed. When that is further back than the days that are here, those months are fetched too. True once they are all here.
function leaveDays() {
  if (!box.from || !['stores', 'cfg', 'days', ...(box.admin ? ['closed'] : [])].every(c => seen[c])) return true;
  const a = leaveFrom(live, iso(new Date())); let all = true; if (a) for (let m = payMonth(live.cfg, a); begins(m) < box.from; m = addMonths(m, 1)) if (asked[m] !== 'in') { all = false; needMonth(m); }
  return all;
}

// With an early last day for the salary month, the one before this starts before the reports that are kept.
const early = () => { const t = iso(new Date()); if (box.from && daysFrom(t, live.cfg) < box.from) { delete asked[addMonths(payMonth(live.cfg, t), -1)]; needMonth(addMonths(payMonth(live.cfg, t), -1)); } };

// Every month from a day up to now, for counting a long notice period.
export const needFrom = async d => { if (box.from) for (let m = monthOf(d); `${m}-01` < box.from; m = addMonths(m, 1)) await needMonth(m); };

// Every report ever saved, for a full copy.
export async function allDays() { if (box.mode !== 'live') return; const s = await db.collection('days').where('date', '>=', '2000-01-01').get(); s.docs.forEach(d => { days[d.id] = doc(d); }); show(); }

// Puts a full copy into an empty online app. Staff answers stay out, because only staff can give those.
export async function bringIn(D) {
  const w = [], add = (c, id, d) => { d = clean(d); if (!MAPS.includes(c)) delete d.id; w.push([c, id, d]); };
  for (const c of [...LISTS, ...PRIVATE, 'days']) if (c !== 'stores') for (const x of D[c] || []) if (c !== 'replies' || (x.kind === 'letter' && x.data && x.data.paper)) add(c, x.id, x);
  for (const c of MAPS) if (c !== 'feed' && c !== 'papers') for (const id in D[c] || {}) add(c, id, D[c][id]);
  if (D.policy) add('policy', 'rules', D.policy); add('settings', 'app', D.cfg || {}); add('handled', monthOf(iso(new Date())), { items: D.handled || {} });
  for (const x of D.stores) add('stores', x.id, x);
  const by = {}; for (const [c, id, d] of w) (by[c] ||= []).push([id, d]); for (const c in by) await db.many(c, by[c]);
}

const merge = (a, b) => { const o = { ...(a || {}) }; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? merge(o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? o[k] : {}, b[k]) : b[k]; return o; };
const clean = o => JSON.parse(JSON.stringify(o));
const queue = (path, fn) => (chain[path] = (chain[path] || Promise.resolve()).catch(() => {}).then(fn));
const toSample = () => box.mode === 'sample';

export async function put(c, id, data) {
  data = clean(data); if (!MAPS.includes(c)) delete data.id;
  if (toSample()) { if (c === 'policy') box.D.policy = data; else if (MAPS.includes(c)) box.D[c][id] = data; else { const L = box.D[c], i = L.findIndex(x => x.id === id); i < 0 ? L.push({ ...data, id }) : (L[i] = { ...data, id }); } return emit(); }
  await queue(`${c}/${id}`, () => db.doc(`${c}/${id}`).set(data)); changed();
}
// Changes only some parts of a record, so two owners working at once do not wipe each other out. A list is replaced whole.
export async function patch(c, id, part) {
  part = clean(part); if (toSample()) { if (MAPS.includes(c)) box.D[c][id] = merge(box.D[c][id], part); else { const L = box.D[c], i = L.findIndex(x => x.id === id); i < 0 ? L.push({ ...part, id }) : (L[i] = merge(L[i], part)); } return emit(); }
  await queue(`${c}/${id}`, async () => { const ref = db.doc(`${c}/${id}`), s = await ref.get(); return s.exists ? ref.update(part) : ref.set(part); }); changed();
}
export async function remove(c, id) {
  if (toSample()) { if (MAPS.includes(c)) delete box.D[c][id]; else box.D[c] = box.D[c].filter(x => x.id !== id); return emit(); }
  await queue(`${c}/${id}`, () => db.doc(`${c}/${id}`).delete());
}
// Deletes records that belong together: online all of them or none. L: [collection, id, what stays written on the deleted record].
export async function removeAll(L) {
  if (toSample()) { for (const [c, id] of L) if (MAPS.includes(c)) delete box.D[c][id]; else box.D[c] = box.D[c].filter(x => x.id !== id); return emit(); }
  const P = L.map(([c, id]) => `${c}/${id}`), job = Promise.all(P.map(p => (chain[p] || Promise.resolve()).catch(() => {}))).then(async () => { if (db.drop) return db.drop(L); for (const p of P) await db.doc(p).delete(); });
  for (const p of P) chain[p] = job; await job;
}
/* Deletes one person who was added by mistake, with everything that is written for them, or moves their days to `to` first.
   Without `really` it only says what is there. Online the database does it in one step, over all months: staff_drop in 017. */
export async function dropPerson(id, to = '', really = false) {
  if (!toSample() && db && db.run) return db.run('staff_drop', { person: id, into_id: to, really });
  if (!box.D.staff.some(s => s.id === id)) return { error: 'gone' }; if (!toSample()) await allDays();
  const t = tracesOf(box.D, id); if (!really) return { ...t, ok: true }; if (keepWhy(t)) return { ...t, error: 'kept' };
  for (const [c, i, d] of dropPlan(box.D, id, to)) await (d ? put(c, i, d) : remove(c, i));
  return { ...t, ok: true, gone: true };
}
// Merges into the store's day, so two people saving different shifts do not wipe each other out.
export async function saveDay(storeId, date, part) {
  const id = `${storeId}_${date}`; part = clean({ storeId, date, ...part });
  if (toSample()) { const L = box.D.days, i = L.findIndex(x => x.id === id); i < 0 ? L.push({ ...part, id }) : (L[i] = merge(L[i], part)); return emit(); }
  await queue(`days/${id}`, async () => { const ref = db.doc(`days/${id}`), s = await ref.get(); return s.exists ? ref.update(part) : ref.set(part); }); changed();
}
export async function saveCfg(part) {
  if (toSample()) { box.D.cfg = mergeCfg(merge(box.D.cfg, clean(part))); return emit(); }
  await queue('settings/app', async () => { const ref = db.doc('settings/app'), s = await ref.get(); return s.exists ? ref.update(clean(part)) : ref.set(clean(part)); });
}
export async function handle(key, until) {
  const m = monthOf(iso(new Date())), item = { at: Date.now(), ...(until ? { until } : {}) };
  if (toSample()) { box.D.handled[key] = item; return emit(); }
  if (!box.admin || box.view) { const all = Object.fromEntries(Object.entries(mine()).filter(([, x]) => Date.now() - x.at < 60 * 864e5)); all[key] = item; try { localStorage.setItem('done', JSON.stringify(all)); } catch {} return show(); }
  await queue(`handled/${m}`, async () => { const ref = db.doc(`handled/${m}`), s = await ref.get(); return s.exists ? ref.update({ items: { [key]: item } }) : ref.set({ items: { [key]: item } }); });
}
// Reminders that were ticked off for something that is deleted now. They come again when it is made again.
export async function unhandle(is) {
  if (toSample()) { for (const k of Object.keys(box.D.handled).filter(is)) delete box.D.handled[k]; return emit(); }
  for (const m in handled) { const L = Object.keys(handled[m]).filter(is); if (L.length) await patch('handled', m, { items: Object.fromEntries(L.map(k => [k, { until: 1 }])) }); }
}
// The first real store ends sample mode.
export async function firstStore(id, store, money) {
  if (!db) throw { code: 'offline' };
  await db.doc(`money/${id}`).set(clean(money)).catch(e => console.warn(e));
  await db.doc(`stores/${id}`).set(clean(store));
}

/* Keeps every staff app up to date. When anything changes, each person's private record is worked out again
   and only the ones that really changed are written, so their phones update within a second or two. */
const sorted = v => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v);
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
let feedTimer, writing = false, again = false; const wrote = {};
export function syncFeeds() {
  if (!box.admin || box.view || !db.many || ![...LISTS, ...PRIVATE, ...MAPS, 'policy', 'cfg', 'days'].every(c => seen[c])) return;
  clearTimeout(feedTimer); if (!leaveDays()) { feedTimer = setTimeout(syncFeeds, 15000); return; }   // nobody's leave is worked out from half of the days
  feedTimer = setTimeout(async () => {
    if (writing) { again = true; return; }
    writing = true;
    try {
      const want = allFeeds(live, iso(new Date())), jobs = [];
      for (const id in want) if (!same(want[id], live.feed[id])) jobs.push([id, want[id]]);
      for (const id in live.feed) if (!want[id]) jobs.push([id, null]);
      // Two owner phones with different clocks could keep correcting each other. After 12 writes in 2 minutes a record waits a little.
      const now = Date.now(), hold = jobs.filter(([id]) => (wrote[id] = (wrote[id] || []).filter(x => now - x < 12e4)).length >= 12).map(j => j[0]);
      if (hold.length) { for (let i = jobs.length; i--;) if (hold.includes(jobs[i][0])) jobs.splice(i, 1); setTimeout(syncFeeds, 2e4); }
      jobs.forEach(([id]) => wrote[id].push(now));
      if (jobs.length) await db.many('feed', jobs);
      if (jobs.length) box.fed = { at: Date.now(), n: jobs.length };
    } catch (e) { console.warn('staff app update', e); clearTimeout(feedTimer); feedTimer = setTimeout(syncFeeds, 15000); }
    writing = false; if (again) { again = false; syncFeeds(); }
  }, 500);
}
