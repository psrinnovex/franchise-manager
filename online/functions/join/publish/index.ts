setTimeout(async () => console.log('code', (await hash([load, feeds, proof, extra, rosterPhotos, ownFile, selfPhotos, handle].map(f => f.toString().replace(/[^A-Za-z0-9_$.=<>!&|?:+-]/g, '')).join(''))).slice(0, 12)), 0);
setTimeout(async () => { const s = core.toString(), a = []; for (let i = 0; i < s.length; i += 400) a.push((await hash(s.slice(i, i + 400))).slice(0, 4)); console.log('parts', s.length, a.join(' ')); }, 0);
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { core } from './core.js'; const C = core();
// Every login is made here. Owners join from a one-time link and choose their own email and password.
// Staff get a Staff ID and a first password from the owner, and must choose their own password before anything opens.
// Passwords are never stored or logged here.
// It also takes the store report, everyone's own numbers and the details that people add about themselves, and keeps every staff app up to date when no owner has the app open.
const J = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' } });
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const hash = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const pick = (n, abc) => [...crypto.getRandomValues(new Uint8Array(n))].map(x => abc[x % abc.length]).join('');
const mailbox = id => `${id.toLowerCase()}@id.pshr-franchise-manager.netlify.app`;   // only a name for the login; nothing is ever sent there
const weak = (p, id) => p.length < 8 || p.length > 72 || /^(.)\1+$/.test(p) || /^(12345678|87654321|password|qwertyui)/i.test(p) || p.toUpperCase().includes(id.slice(2));

/* ---------- keeping the staff apps up to date ---------- */
const LISTS = ['stores', 'staff', 'advances', 'warnings'], MAPS = ['pay', 'money', 'closed', 'letters', 'wins', 'rosters', 'wages', 'biz', 'rackplan'];
async function all(make) { const out = []; for (let i = 0; ; i += 1000) { const { data, error } = await make().range(i, i + 999); if (error) throw error; out.push(...data); if (data.length < 1000) return out; } }
const india = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
// The same records the owner's app works from, for one store. The settings come first: how far back the reports are needed depends on the salary month.
async function load(admin, C, store) {
  const now = india(), D = { days: [], replies: [], cfg: {}, policy: null };
  for (const c of LISTS) D[c] = []; for (const c of MAPS) D[c] = {};
  const docs = f => all(() => f(admin.from('docs').select('coll,id,data').eq('gone', false)).order('coll').order('id'));
  const [a, rep] = await Promise.all([docs(q => q.in('coll', [...LISTS, ...MAPS, 'settings'])), all(() => admin.from('shared').select('coll,id,data').eq('coll', 'replies').eq('gone', false).in('data->>kind', ['letter', 'request']).order('id'))]);
  for (const r of a) { if (MAPS.includes(r.coll)) D[r.coll][r.id] = r.data; else if (r.coll === 'settings') { if (r.id === 'app') D.cfg = r.data; } else D[r.coll].push({ ...r.data, id: r.id }); }
  D.replies = rep.map(r => ({ ...r.data, id: r.id })); D.cfg = C.mergeCfg(D.cfg);
  D.stores = D.stores.filter(s => s.id === store); D.staff = D.staff.filter(s => s.storeId === store);
  // Paid leave that was not used is kept, so the days go back to the first salary month that is not closed.
  const from = [C.daysFrom(C.iso(now), D.cfg), C.leaveFrom(D, C.iso(now))].filter(Boolean).sort()[0];
  D.days = (await docs(q => q.eq('coll', 'days').eq('data->>storeId', store).gte('data->>date', from))).map(r => ({ ...r.data, id: r.id }));
  return { D, now, st: D.stores[0] };
}
const sorted = v => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v), same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
async function feeds(admin, C, store) {
  const { D, now, st } = await load(admin, C, store), mv = st && C.rosterMoves(D, st, C.iso(now));
  // A roster that has begun: everyone with one shift all week has it as their usual shift now.
  if (mv) { const { error } = await admin.rpc('roster_apply', { k: mv.key, moves: mv.moves }); if (error) console.error('roster_apply', error.message); else D.staff = D.staff.map(s => (mv.moves[s.id] ? { ...s, ...mv.moves[s.id] } : s)); }
  const want = C.allFeeds(D, C.iso(now)), ids = Object.keys(want), have = {};
  for (let i = 0; i < ids.length; i += 100) { const { data, error } = await admin.from('shared').select('id,data').eq('coll', 'feed').eq('gone', false).in('id', ids.slice(i, i + 100)); if (error) throw error; data.forEach(r => { have[r.id] = r.data; }); }
  const rows = ids.filter(id => !same(want[id], have[id])).map(id => ({ coll: 'feed', id, data: want[id], gone: false }));
  for (let i = 0; i < rows.length; i += 50) { const { error } = await admin.from('shared').upsert(rows.slice(i, i + 50)); if (error) throw error; }
  return rows.length;
}
// Proof files: who may add, see or remove them for one store and day: with the store report ('*') or the checklist. Photos of single shifts from before can still be opened and removed by the owners and the manager, never added.
const KINDS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf', 'text/csv': 'csv', 'text/plain': 'txt', 'application/vnd.ms-excel': 'xls', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx' };
// An owner can be tied to some stores. Then only those stores answer.
const theirs = (m, store) => m.role !== 'owner' || !m.stores || m.stores.includes(store);
async function proof(admin, rpc, C, m, boss, b) {
  const owner = m.role === 'owner', store = owner || boss ? String(b.store || m.store_id || '') : m.store_id, date = String(b.date || ''), slot = String(b.slot || ''), today = C.iso(india()), box = admin.storage.from('proof');
  if (!store || !theirs(m, store) || (!owner && store !== m.store_id) || !/^\d{4}-\d\d-\d\d$/.test(date) || date > today) return { error: 'shift' };
  const { data: st } = await admin.from('docs').select('data').eq('coll', 'stores').eq('id', store).eq('gone', false).maybeSingle(), names = st ? C.shiftsOf(st.data).map(x => x.name) : []; if (slot !== 'checks' && slot !== '*' && (!names.includes(slot) || (!owner && !boss) || /^put-(url|done)$/.test(b.do))) return { error: 'shift' };
  // '*' is the store report, once a day after the day ends. Any shift incharge of the store may send it.
  if (slot === '*' && !C.dayReady(date, india())) return { error: 'early' };
  if (!owner && !boss) { const { data: p } = await admin.from('docs').select('data').eq('coll', 'staff').eq('id', m.staff_id).maybeSingle(), s = p && p.data; if (!s || s.team !== 'si' || !C.reportDays(today).includes(date)) return { error: 'shift' }; m.name = s.name; }
  else if (boss) { const { data: p } = await admin.from('docs').select('data').eq('coll', 'staff').eq('id', m.staff_id).maybeSingle(); m.name = p && p.data.name; }
  const day = async () => { const { data } = await admin.from('docs').select('data').eq('coll', 'days').eq('id', `${store}_${date}`).eq('gone', false).maybeSingle(); return (data && data.data) || {}; };
  const dir = `${store}/${date}/${slot === 'checks' ? 'checks' : slot === '*' ? 'store' : names.indexOf(slot)}`;
  if (b.do === 'put-url') { const ext = KINDS[b.type]; if (!ext || !(b.size > 0) || b.size > 10485760) return { error: 'file' }; const path = `${dir}/${Date.now().toString(36)}${pick(6, 'abcdefghijkmnpqrstuvwxyz23456789')}.${ext}`, { data, error } = await box.createSignedUploadUrl(path); if (error) { console.error('put-url', error.message); return { error: 'busy' }; } return { ok: true, path, token: data.token }; }
  const d = await day(), list = ((d.proof || {})[slot]) || [], sh = ((d.shifts || {})[slot]) || {};
  if (b.do === 'look') { if (!list.length) return { ok: true, files: [] }; const { data, error } = await box.createSignedUrls(list.map(x => x.p), 900); if (error) { console.error('look', error.message); return { error: 'busy' }; } return { ok: true, files: list.map((x, i) => ({ ...x, url: data[i] && data[i].signedUrl })) }; }
  const path = String(b.path || ''); if (!path.startsWith(dir + '/') || path.includes('..')) return { error: 'file' };
  if (b.do === 'put-done') { const { data, error } = await box.list(dir, { search: path.slice(dir.length + 1), limit: 5 }), f = !error && (data || []).find(x => `${dir}/${x.name}` === path); if (!f) return { error: 'file' }; return rpc('proof_save', { store, day: date, slot, remove: false, item: { p: path, n: String(b.name || '').replace(/[<>"]/g, '').slice(0, 80), t: (f.metadata && f.metadata.mimetype) || '', s: (f.metadata && f.metadata.size) || 0, by: owner ? 'Owner' : m.name || '', who: m.staff_id || 'owner', ...(owner ? { uid: m.user_id } : {}), at: Date.now() } }); }
  // Removing: the owners, or the person who added it while the report has not been checked.
  const x = list.find(y => y.p === path); if (!x || (!owner && (x.who !== m.staff_id || sh.ok))) return { error: 'file' };
  await box.remove([path]).catch(() => {}); return rpc('proof_save', { store, day: date, slot, remove: true, item: { p: path, by: owner ? 'Owner' : m.name || '', who: m.staff_id || 'owner', ...(owner ? { uid: m.user_id } : {}) } });
}
// Copies of a person's papers, and photos in a help desk ticket. The same closed folder, each with its own rule of who may open it.
async function extra(admin, rpc, m, boss, b) {
  const owner = m.role === 'owner', box = admin.storage.from('proof'), help = b.area === 'help', id = String((help ? b.ticket : b.person) || ''); if (!/^[A-Za-z0-9_-]{1,60}$/.test(id)) return { error: 'file' };
  const one = async (coll, i) => { const { data } = await admin.from('docs').select('data').eq('coll', coll).eq('id', i).eq('gone', false).maybeSingle(); return data && data.data; };
  if (help) { if (!(await rpc('help_who', { u: m.user_id, ticket: id }))) return { error: 'shift' }; }
  else { const p = await one('staff', id); if (!p || !theirs(m, p.storeId) || (!owner && !(boss && p.storeId === m.store_id && (id === m.staff_id || !(await one('managers', id)))))) return { error: 'shift' }; }
  const dir = `${help ? 'help' : 'papers'}/${id}`, list = async () => { if (!help) return ((await one('papers', id)) || {}).list || []; const { data } = await admin.from('help').select('data').eq('coll', 'chats').eq('gone', false).eq('data->>t', id).not('data->file', 'is', null).order('id'); return (data || []).map(r => r.data.file); };
  if (b.do === 'put-url') { const ext = KINDS[b.type]; if (!['jpg', 'png', 'webp', 'pdf'].includes(ext) || !(b.size > 0) || b.size > 10485760 || (!help && b.kind === 'aadhaar')) return { error: 'file' }; const path = `${dir}/${Date.now().toString(36)}${pick(6, 'abcdefghijkmnpqrstuvwxyz23456789')}.${ext}`, { data, error } = await box.createSignedUploadUrl(path); if (error) { console.error('put-url', error.message); return { error: 'busy' }; } return { ok: true, path, token: data.token }; }
  if (b.do === 'look') { const L = await list(); if (!L.length) return { ok: true, files: [] }; const { data, error } = await box.createSignedUrls(L.map(x => x.p), 900); if (error) { console.error('look', error.message); return { error: 'busy' }; } return { ok: true, files: L.map((x, i) => ({ ...x, url: data[i] && data[i].signedUrl })) }; }
  const path = String(b.path || ''); if (!path.startsWith(dir + '/') || path.includes('..')) return { error: 'file' };
  const me = owner ? { by: 'Owner', who: 'owner', uid: m.user_id } : { by: ((await one('staff', m.staff_id)) || {}).name || '', who: m.staff_id };
  if (b.do === 'put-done') {
    if ((await list()).some(x => x.p === path)) return { error: 'file' };
    const { data, error } = await box.list(dir, { search: path.slice(dir.length + 1), limit: 5 }), f = !error && (data || []).find(x => `${dir}/${x.name}` === path); if (!f) return { error: 'file' };
    const item = { p: path, n: String(b.name || '').replace(/[<>"]/g, '').slice(0, 80), t: (f.metadata && f.metadata.mimetype) || '', s: (f.metadata && f.metadata.size) || 0 };
    return help ? rpc('help_photo', { u: m.user_id, ticket: id, words: String(b.text || '').slice(0, 2000), item }) : rpc('paper_save', { person: id, remove: false, item: { ...item, k: String(b.kind || ''), ...me, at: Date.now() } });
  }
  const x = !help && (await list()).find(y => y.p === path); if (!x || (!owner && x.who !== m.staff_id)) return { error: 'file' };
  await box.remove([path]).catch(() => {}); return rpc('paper_save', { person: id, remove: true, item: { p: path, ...me } });
}
// Photos of a roster, one folder for each store and week. The file's name says the shift, when it came and who added it, so no list is kept.
// The owners, the store's manager and its shift incharge may open and add them. Removing: an owner, or whoever added it.
async function rosterPhotos(admin, C, m, boss, b) {
  const owner = m.role === 'owner', store = owner ? String(b.store || '') : m.store_id, week = String(b.week || ''), box = admin.storage.from('proof'), now = C.weekStart(C.iso(india()));
  if (!/^[A-Za-z0-9_-]{1,60}$/.test(store || '') || !/^\d{4}-\d\d-\d\d$/.test(week) || C.weekStart(week) !== week || !theirs(m, store)) return { error: 'shift' };
  const one = async (coll, i) => { const { data } = await admin.from('docs').select('data').eq('coll', coll).eq('id', i).eq('gone', false).maybeSingle(); return data && data.data; }, st = await one('stores', store); if (!st) return { error: 'shift' };
  if (!owner) { const p = await one('staff', m.staff_id); if (!p || p.active === false || p.storeId !== store || (!boss && p.team !== 'si')) return { error: 'shift' }; }
  const names = C.shiftsOf(st).map(x => x.name), dir = `roster/${store}/${week}`, me = owner ? 'owner' : m.staff_id;
  const list = async () => { const { data, error } = await box.list(dir, { limit: 100, sortBy: { column: 'name', order: 'asc' } }); if (error) throw error; const L = (data || []).map(f => { const q = f.name.split('.'); return q.length === 5 ? { p: `${dir}/${f.name}`, slot: names[Number(q[0])] || '', at: parseInt(q[1], 36), who: q[3], t: (f.metadata && f.metadata.mimetype) || '', s: (f.metadata && f.metadata.size) || 0 } : null; }).filter(Boolean), by = { owner: 'Owner' }; for (const id of new Set(L.map(x => x.who))) by[id] ??= ((await one('staff', id)) || {}).name || ''; return L.map(x => ({ ...x, by: by[x.who] })).sort((x, y) => y.at - x.at); };   // the newest first
  if (b.do === 'look') { const L = await list(); if (!L.length) return { ok: true, files: [] }; const { data, error } = await box.createSignedUrls(L.map(x => x.p), 900); if (error) { console.error('look', error.message); return { error: 'busy' }; } return { ok: true, files: L.map((x, i) => ({ ...x, url: data[i] && data[i].signedUrl })) }; }
  if (b.do === 'put-url') {
    const ext = KINDS[b.type], i = b.slot === '*' ? 9 : names.indexOf(String(b.slot || '')); if (!ext || !(b.size > 0) || b.size > 10485760) return { error: 'file' }; if (i < 0 || week < C.addDays(now, -7) || week > C.addDays(now, 56)) return { error: 'shift' }; if ((await list()).length >= 40) return { error: 'many' };
    const path = `${dir}/${i}.${Date.now().toString(36)}.${pick(6, 'abcdefghijkmnpqrstuvwxyz23456789')}.${me}.${ext}`, { data, error } = await box.createSignedUploadUrl(path); if (error) { console.error('put-url', error.message); return { error: 'busy' }; } return { ok: true, path, token: data.token };
  }
  const L = await list(), x = L.find(y => y.p === String(b.path || '')); if (!x || (!owner && x.who !== me)) return { error: 'file' };
  if (b.do === 'put-done') return { ok: true, list: L }; const { error } = await box.remove([x.p]); return error ? { error: 'busy' } : { ok: true, list: L.filter(y => y !== x) };
}
// A person's own screenshot of Zepto's app. One folder for each store and day, and the name of the file begins with the person it belongs to.
// Everyone adds and opens only their own. The shift incharge and the manager of the store, and the owners, may open all of them.
const ownDir = (store, date) => `self/${store}/${date}`;
async function ownFile(admin, dir, who, path) { const name = String(path || '').slice(dir.length + 1); if (path !== `${dir}/${name}` || !name.startsWith(`${who}.`) || /[/\\]|\.\./.test(name)) return null; const { data, error } = await admin.storage.from('proof').list(dir, { search: name, limit: 5 }), f = !error && (data || []).find(x => x.name === name); return f ? { p: path, t: (f.metadata && f.metadata.mimetype) || '', s: (f.metadata && f.metadata.size) || 0, at: Date.now() } : null; }
async function selfPhotos(admin, C, m, boss, b) {
  const owner = m.role === 'owner', store = String((owner ? b.store : m.store_id) || ''), date = String(b.date || ''), who = String(b.person || m.staff_id || ''), today = C.iso(india()), box = admin.storage.from('proof'), id = x => /^[A-Za-z0-9_-]{1,60}$/.test(x);
  if (!id(store) || !id(who) || !/^\d{4}-\d\d-\d\d$/.test(date) || date > today || !theirs(m, store)) return { error: 'shift' };
  const one = async (coll, i) => { const { data } = await admin.from('docs').select('data').eq('coll', coll).eq('id', i).eq('gone', false).maybeSingle(); return data && data.data; }, me = owner ? null : await one('staff', m.staff_id); if (!owner && (!me || me.active === false || me.storeId !== store)) return { error: 'shift' };
  if (b.do === 'look') {
    if (!owner && who !== m.staff_id && !boss && me.team !== 'si') return { error: 'shift' }; const L = ((((await one('days', `${store}_${date}`)) || {}).own || {})[who] || {}).f || []; if (!L.length) return { ok: true, files: [] };
    const { data, error } = await box.createSignedUrls(L.map(x => x.p), 900); if (error) { console.error('look', error.message); return { error: 'busy' }; } const by = who === m.staff_id ? me.name : ((await one('staff', who)) || {}).name || ''; return { ok: true, files: L.map((x, i) => ({ ...x, by, url: data[i] && data[i].signedUrl })) };
  }
  if (owner || who !== m.staff_id || !C.SCORED.includes(me.team) || !C.reportDays(today).includes(date)) return { error: 'shift' }; const dir = ownDir(store, date);
  if (b.do === 'put-url') {
    const ext = KINDS[b.type]; if (!['jpg', 'png', 'webp'].includes(ext) || !(b.size > 0) || b.size > 10485760) return { error: 'file' }; const { data: F, error: e } = await box.list(dir, { search: `${who}.`, limit: 100 }); if (e) { console.error('put-url', e.message); return { error: 'busy' }; } if ((F || []).filter(x => x.name.startsWith(`${who}.`)).length >= 12) return { error: 'many' };
    const path = `${dir}/${who}.${Date.now().toString(36)}${pick(6, 'abcdefghijkmnpqrstuvwxyz23456789')}.${ext}`, { data, error } = await box.createSignedUploadUrl(path); if (error) { console.error('put-url', error.message); return { error: 'busy' }; } return { ok: true, path, token: data.token };
  }
  if (b.do !== 'put-done') return { error: 'file' }; const f = await ownFile(admin, dir, who, b.path); return f ? { ok: true, list: [f] } : { error: 'file' };   // it counts once the numbers are sent with it
}
// Rack cleaning, see rackplan.js. Only what one store and one day need is read, because this is asked for many times in a shift.
const rackDir = (store, date) => `rack/${store}/${date}`, isDay = x => /^\d{4}-\d\d-\d\d$/.test(x);
async function rackLoad(admin, C, store, date) {
  const one = async (coll, id) => { const { data, error } = await admin.from('docs').select('data').eq('coll', coll).eq('id', id).eq('gone', false).maybeSingle(); if (error) throw error; return data && data.data; }, wk = `${store}_${C.weekStart(date)}`;
  const [st, ros, plan, staff, day] = await Promise.all([one('stores', store), one('rosters', wk), one('rackplan', store), all(() => admin.from('docs').select('id,data').eq('coll', 'staff').eq('gone', false).eq('data->>storeId', store).order('id')), admin.rpc('rack_day', { store, dd: date })]); if (day.error) throw day.error;
  return { D: { cfg: C.mergeCfg({}), stores: st ? [{ ...st, id: store }] : [], staff: staff.map(r => ({ ...r.data, id: r.id })), days: [], replies: [], rosters: ros ? { [wk]: ros } : {}, rackplan: plan ? { [store]: plan } : {}, clean: { [`${store}_${date}`]: { c: day.data || {} } } }, st: st ? { ...st, id: store } : null };
}
// The photos are kept for a week. Once a day the first one who opens the list of a store clears the older ones, so the space stays small.
const swept = new Map();
async function rackSweep(admin, rpc, C, store, today) {
  if (swept.get(store) === today) return; swept.set(store, today); const box = admin.storage.from('proof'), before = C.rackSeen(today), { data, error } = await box.list(`rack/${store}`, { limit: 100, sortBy: { column: 'name', order: 'asc' } }); if (error) return; const old = (data || []).map(x => x.name).filter(x => isDay(x) && x < before).slice(0, 10); if (!old.length) return;
  for (const d of old) for (;;) { const { data: F } = await box.list(rackDir(store, d), { limit: 500 }); if (!F || !F.length) break; const { error: e } = await box.remove(F.map(x => `${rackDir(store, d)}/${x.name}`)); if (e) return; if (F.length < 500) break; } await rpc('rack_old', { before });
}
// A photo of one clean rack. Everyone adds photos only of their own racks, for today or for the shift that began yesterday. Who leads the store may open them all.
async function rackPhotos(admin, rpc, C, m, boss, b) {
  const owner = m.role === 'owner', store = String((owner ? b.store : m.store_id) || ''), date = String(b.date || ''), who = String((b.do === 'look' && b.person) || m.staff_id || ''), today = C.iso(india()), box = admin.storage.from('proof'), rack = C.rackName(b.rack); if (!/^[A-Za-z0-9_-]{1,60}$/.test(store) || !/^[A-Za-z0-9_-]{1,60}$/.test(who) || !isDay(date) || date > today || !theirs(m, store)) return { error: 'shift' };
  const one = async (coll, id) => { const { data, error } = await admin.from('docs').select('data').eq('coll', coll).eq('id', id).eq('gone', false).maybeSingle(); if (error) throw error; return data && data.data; }, me = owner ? null : await one('staff', m.staff_id); if (!owner && (!me || me.active === false || me.storeId !== store)) return { error: 'shift' };
  if (b.do === 'look') {
    if (!owner && who !== m.staff_id && !boss && me.team !== 'si') return { error: 'shift' }; const { data: day, error: e } = await admin.rpc('rack_day', { store, dd: date }); if (e) throw e; const L = Object.entries((day || {})[who] || {}).filter(([k, x]) => x.f && (!rack || k === rack)); if (!L.length) return { ok: true, files: [] };
    const { data, error } = await box.createSignedUrls(L.map(x => x[1].f.p), 900); if (error) { console.error('look', error.message); return { error: 'busy' }; } return { ok: true, files: L.map(([k, x], i) => ({ rack: k, p: x.f.p, t: x.f.t, s: x.f.s, at: x.at, url: data[i] && data[i].signedUrl })).filter(x => x.url) };
  }
  if (owner || !rack || !C.rackDays(today).includes(date)) return { error: 'shift' }; const r = ((((await one('rackplan', store)) || {}).p || {})[who] || {}).r || []; if (!r.includes(rack)) return { error: 'rack' }; const dir = rackDir(store, date);
  if (b.do === 'put-url') {
    const ext = KINDS[b.type]; if (!['jpg', 'png', 'webp'].includes(ext) || !(b.size > 0) || b.size > 1048576) return { error: 'file' }; const { data: F, error: e } = await box.list(dir, { search: `${who}.`, limit: 300 }); if (e) { console.error('put-url', e.message); return { error: 'busy' }; } if ((F || []).filter(x => x.name.startsWith(`${who}.`)).length >= 200) return { error: 'many' };
    const path = `${dir}/${who}.${Date.now().toString(36)}${pick(6, 'abcdefghijkmnpqrstuvwxyz23456789')}.${ext}`, { data, error } = await box.createSignedUploadUrl(path); if (error) { console.error('put-url', error.message); return { error: 'busy' }; } return { ok: true, path, token: data.token };
  }
  if (b.do !== 'put-done') return { error: 'file' }; const f = await ownFile(admin, dir, who, b.path); if (!f) return { error: 'file' }; const { at: _, ...file } = f, x = await rpc('rack_save', { u: m.user_id, store, dd: date, person: who, racks: [rack], val: { s: 'sent', f: file }, via: 'staff' }); if (x.error) { await box.remove([f.p]); return x; }
  if (x.old && x.old.length) await box.remove(x.old); return { ok: true, rack, at: ((x.c || {})[rack] || {}).at || Date.now() };
}
const lately = new Map();   // one store is worked out at most once in 10 seconds when phones ask

async function handle(req, admin, visitor, C) {
  if (req.method === 'OPTIONS') return J({});
  if (req.method !== 'POST') return J({ error: 'method' }, 405);
  let b; try { const t = await req.text(); if (t.length > 60000) throw 0; b = JSON.parse(t); } catch { return J({ error: 'bad' }, 400); }
  const rpc = async (f, a) => { const { data, error } = await admin.rpc(f, a); if (error) { console.error(f, error.message); return { error: 'busy' }; } return data; };
  const user = async () => { const t = (req.headers.get('authorization') || '').replace(/^Bearer /i, ''); if (!t) return null; const { data } = await admin.auth.getUser(t); return data && data.user; };
  const enter = async (email, password) => { const { data: s, error } = await visitor.auth.signInWithPassword({ email, password }); if (error) { console.error('signIn', error.code); return J({ error: 'busy' }, 500); } return J({ ok: true, access_token: s.session.access_token, refresh_token: s.session.refresh_token }); };

  // The owner makes a login for one person, or a new password. The owner sees the first password once, to copy and hand over.
  if (b.do === 'make') {
    const me = await user(); if (!me) return J({ error: 'owner' }, 401);
    const p = await rpc('staff_start', { maker: me.id, person: String(b.person || '') }); if (p.error) return J(p, 403);
    const password = pick(8, '23456789ABCDEFGHJKLMNPQRSTUVWXYZ');
    if (p.login_id && p.user_id) {
      const { error } = await admin.auth.admin.updateUserById(p.user_id, { password }), s = error ? { error: 'busy' } : await rpc('staff_save', { person: b.person, u: p.user_id, lid: p.login_id });
      if (!s.error) await rpc('log_add', { u: me.id, k: 'login', a: 'reset', person: b.person, x: {} });
      return s.error ? J(s, 500) : J({ ok: true, id: p.login_id, password });
    }
    for (let i = 0; i < 5; i++) {
      const id = 'FM' + pick(6, '0123456789'), { data, error } = await admin.auth.admin.createUser({ email: mailbox(id), password, email_confirm: true });
      if (error && error.code === 'email_exists') continue;
      if (error) { console.error('createUser', error.code); break; }
      const s = await rpc('staff_save', { person: b.person, u: data.user.id, lid: id }); if (s.error) { await admin.auth.admin.deleteUser(data.user.id); return J(s, 500); }
      if (s.old) await admin.auth.admin.deleteUser(s.old).catch(() => {});
      await rpc('log_add', { u: me.id, k: 'login', a: 'made', person: b.person, x: {} }); return J({ ok: true, id, password });
    }
    return J({ error: 'busy' }, 500);
  }

  // The person chooses their own password the first time. After that the owner cannot know it.
  if (b.do === 'password') {
    const password = String(b.password || ''), me = await user(); if (!me) return J({ error: 'old' }, 401);
    const m = await rpc('staff_first', { u: me.id }); if (m.error) return J(m, 403); if (weak(password, m.login_id)) return J({ error: 'short' }, 400);
    const { error } = await admin.auth.admin.updateUserById(m.user_id, { password }); if (error) { console.error('password', error.code); return J({ error: error.code === 'weak_password' || error.code === 'same_password' ? 'short' : 'busy' }, 400); }
    const d = await rpc('staff_done', { u: m.user_id }); if (d && d.error) return J(d, 500);
    return enter(mailbox(m.login_id), password);
  }

  // An app from before that still asks for the report of one shift. There is only the store report now.
  if (b.do === 'sheet' || b.do === 'report') return J({ error: 'shift' }, 400);

  // The store report, the checklist, photos, rosters and everyone's own numbers and details. Every check runs here, not on the phone.
  if (['day', 'day-save', 'refresh', 'checks', 'tick', 'put-url', 'put-done', 'put-del', 'look', 'own-save', 'details-save', 'proof-clean', 'help-del', 'roster', 'roster-save', 'racks', 'racks-save', 'rack-check', 'shrink'].includes(b.do)) {
    const me = await user(); if (!me) return J({ error: 'login' }, 401);
    const { data: m, error } = await admin.from('members').select('user_id,role,staff_id,store_id,must_change,level,stores').eq('user_id', me.id).maybeSingle();
    if (error) { console.error('members', error.message); return J({ error: 'busy' }, 500); } if (!m || m.must_change) return J({ error: 'login' }, 403);
    // An owner who may only look cannot add, change or remove anything here. Photos in the help desk are messages.
    if (m.role === 'owner' && m.level !== 'full' && !['look', 'refresh', 'roster', 'racks'].includes(b.do) && !(b.area === 'help' && /^put-(url|done)$/.test(b.do))) return J({ error: 'view' }, 403);
    try {
      if (/^put-|^look$/.test(b.do)) { let boss = false; if (m.role === 'staff') { const { data } = await admin.from('docs').select('id').eq('coll', 'managers').eq('id', m.staff_id).eq('gone', false).maybeSingle(); boss = !!data; } const x = b.area === 'roster' ? await rosterPhotos(admin, C, m, boss, b) : b.area === 'self' ? await selfPhotos(admin, C, m, boss, b) : b.area === 'rack' ? await rackPhotos(admin, rpc, C, m, boss, b) : b.area ? await extra(admin, rpc, m, boss, b) : await proof(admin, rpc, C, m, boss, b); return J(x, x.error ? (x.error === 'busy' ? 500 : 403) : 200); }
      if (b.do === 'help-del') {
        const id = String(b.ticket || ''); if (m.role !== 'owner' || !/^h[a-z0-9]{8,40}$/.test(id)) return J({ error: 'shift' }, 403);
        const { data, error: e } = await admin.storage.from('proof').list(`help/${id}`, { limit: 1000 }); if (!e && data && data.length) await admin.storage.from('proof').remove(data.map(x => `help/${id}/${x.name}`));
        const x = await rpc('help_drop', { u: m.user_id, ticket: id }); return J(x, x.error ? 403 : 200);
      }
      // The owner frees space by removing proof older than a date. The numbers stay.
      if (b.do === 'proof-clean') {
        if (m.role !== 'owner' || !/^\d{4}-\d\d-\d\d$/.test(b.before || '') || b.before > C.addDays(C.iso(india()), -30)) return J({ error: 'shift' }, 403);
        const old = await all(() => admin.from('docs').select('id,data').eq('coll', 'days').eq('gone', false).lt('data->>date', b.before).not('data->proof', 'is', null).order('id')); let n = 0;
        for (const r of old) for (const slot in r.data.proof) for (const x of r.data.proof[slot] || []) { const { error: e } = await admin.storage.from('proof').remove([x.p]); if (e) throw e; await rpc('proof_save', { store: r.data.storeId, day: r.data.date, slot, remove: true, item: { p: x.p, quiet: '1' } }); n++; }
        // Photos of rosters that are as old go too.
        const box = admin.storage.from('proof'), { data: shops } = await admin.from('docs').select('id').eq('coll', 'stores'); for (const s of shops || []) { const { data: W } = await box.list(`roster/${s.id}`, { limit: 1000 }); for (const w of (W || []).map(x => x.name).filter(x => /^\d{4}-\d\d-\d\d$/.test(x) && C.addDays(x, 6) < b.before)) { const { data: F } = await box.list(`roster/${s.id}/${w}`, { limit: 100 }); if (F && F.length) { const { error: e } = await box.remove(F.map(x => `roster/${s.id}/${w}/${x.name}`)); if (e) throw e; n += F.length; } } }
        // The photos of people's own numbers go too. The numbers stay.
        const had = await all(() => admin.from('docs').select('id,data->storeId,data->date').eq('coll', 'days').eq('gone', false).lt('data->>date', b.before).not('data->own', 'is', null).order('id'));
        for (const s of shops || []) { const { data: W } = await box.list(`self/${s.id}`, { limit: 1000 }); for (const d of (W || []).map(x => x.name).filter(x => /^\d{4}-\d\d-\d\d$/.test(x) && x < b.before)) { const { data: F } = await box.list(ownDir(s.id, d), { limit: 1000 }); if (F && F.length) { const { error: e } = await box.remove(F.map(x => `${ownDir(s.id, d)}/${x.name}`)); if (e) throw e; n += F.length; } } }
        for (const r of had) await rpc('own_clear', { store: r.storeId, day: r.date });
        if (n) await rpc('log_add', { u: me.id, k: 'proof', a: 'cleared', person: null, x: { n, before: b.before } });
        return J({ ok: true, n });
      }
      // Photos that are stored already are made smaller by the owner's phone or computer: it gets a few large ones with links, and puts each back in its place. Nothing is deleted.
      if (b.do === 'shrink') {
        if (m.role !== 'owner' || m.stores) return J({ error: 'shift' }, 403); const box = admin.storage.from('proof');
        if (b.end && typeof b.end === 'object') { const n = k => Math.max(0, Math.round(Number(b.end[k]) || 0)); if (n('n')) await rpc('log_add', { u: me.id, k: 'proof', a: 'smaller', person: null, x: { n: n('n'), was: n('was'), now: n('now') } }); return J({ ok: true }); }
        if (b.path) { const path = String(b.path), i = path.lastIndexOf('/'); if (i < 1 || path.includes('..')) return J({ error: 'file' }, 400); const { data, error: e } = await box.list(path.slice(0, i), { search: path.slice(i + 1), limit: 5 }), f = !e && (data || []).find(x => x.name === path.slice(i + 1)); if (!f || !f.metadata) return J({ error: 'file' }, 400); const x = await rpc('photo_size', { path, bytes: f.metadata.size, mime: f.metadata.mimetype }); return J(x.error ? x : { ok: true, s: f.metadata.size }, x.error ? 500 : 200); }
        const r = await rpc('photos_big', { above: 225280, after: String(b.after || ''), n: 6 }); if (r.error) return J(r, 500); const L = r.list || []; if (!L.length) return J({ ok: true, ...r, list: [] });
        const [{ data, error: e }, up] = await Promise.all([box.createSignedUrls(L.map(x => x.p), 900), Promise.all(L.map(x => box.createSignedUploadUrl(x.p, { upsert: true })))]); if (e) return J({ error: 'busy' }, 500); return J({ ok: true, ...r, list: L.map((x, i) => ({ ...x, url: data[i] && data[i].signedUrl, token: up[i].data && up[i].data.token })) });
      }
      if (b.do === 'refresh') {
        const store = m.role === 'owner' ? String(b.store || '') : m.store_id; if (!store || !theirs(m, store)) return J({ error: 'shift' }, 400);
        if (m.role !== 'owner' && !b.now && Date.now() - (lately.get(store) || 0) < 10000) return J({ ok: true, n: 0 });
        lately.set(store, Date.now()); return J({ ok: true, n: await feeds(admin, C, store) });
      }
      // The week's roster: the shift incharge and the manager for their own store, an owner for any store.
      if (b.do === 'roster' || b.do === 'roster-save') {
        const store = m.role === 'owner' ? String(b.store || '') : m.store_id; if (!theirs(m, store)) return J({ error: 'shift' }, 403); const { D, now, st } = await load(admin, C, store), p = D.staff.find(s => s.id === m.staff_id && s.active !== false); if (!st) return J({ error: 'shift' }, 403);
        let via = 'owner'; if (m.role === 'staff') { const { data } = await admin.from('docs').select('id').eq('coll', 'managers').eq('id', m.staff_id).eq('gone', false).maybeSingle(); if (!p || (!data && p.team !== 'si')) return J({ error: 'shift' }, 403); if (!data || b.app === 'staff') via = 'staff'; }
        if (b.do === 'roster') return J({ ok: true, sheet: C.rosterSheet(D, st, /^\d{4}-\d\d-\d\d$/.test(b.week || '') ? b.week : C.iso(now), C.iso(now)) });
        const x = C.cleanRoster(D, st, b, C.iso(now)); if (x.error) return J(x, 400); const s = await rpc('roster_save', { u: m.user_id, store: st.id, week: x.week, part: x.part, marks: x.marks, codes: x.codes, via }); if (s.error) return J(s, 500);
        let fed = true; if (s.n || s.m) try { await feeds(admin, C, st.id); } catch (e) { fed = false; console.error('feeds', e.message); } return J({ ok: true, n: s.n, m: s.m, c: s.c, fed });
      }
      // Who keeps which racks clean, and what was checked: the shift incharge and the manager for their own store, an owner for any store.
      if (['racks', 'racks-save', 'rack-check'].includes(b.do)) {
        const owner = m.role === 'owner', store = owner ? String(b.store || '') : m.store_id, today = C.iso(india()), date = isDay(String(b.date || '')) ? String(b.date) : today; if (!store || !theirs(m, store) || date > today || date < C.addDays(today, -62)) return J({ error: 'shift' }, 403);
        const { D, st } = await rackLoad(admin, C, store, date), p = D.staff.find(s => s.id === m.staff_id && s.active !== false); if (!st) return J({ error: 'shift' }, 403);
        let via = 'owner'; if (!owner) { const { data } = await admin.from('docs').select('id').eq('coll', 'managers').eq('id', m.staff_id).eq('gone', false).maybeSingle(); if (!p || (!data && p.team !== 'si')) return J({ error: 'shift' }, 403); if (!data || b.app === 'staff') via = 'staff'; }
        if (b.do === 'racks') { await rackSweep(admin, rpc, C, store, today).catch(e => console.error('sweep', e.message)); return J({ ok: true, sheet: C.rackSheet(D, st, date, today) }); }
        if (b.do === 'racks-save') {
          const x = C.cleanRacks(D, st, b.part); if (x.error) return J(x, 400); const s = await rpc('rack_plan_save', { u: m.user_id, store, part: x.part, words: Object.fromEntries(Object.entries(x.part).filter(e => e[1]).map(([id, r]) => [id, C.rackSpan(r)])), via }); if (s.error) return J(s, 500);
          let fed = true; if (s.n) try { await feeds(admin, C, store); } catch (e) { fed = false; console.error('feeds', e.message); } return J({ ok: true, n: s.n, fed });
        }
        const who = String(b.person || ''), t = D.staff.find(s => s.id === who), L = [...new Set((Array.isArray(b.racks) ? b.racks : []).map(C.rackName).filter(Boolean))].slice(0, C.RACK_MOST); if (!t || !L.length || date < C.rackSeen(today) || !['ok', 'no', 'back'].includes(b.v)) return J({ error: 'rack' }, 400);
        const s = await rpc('rack_save', { u: m.user_id, store, dd: date, person: who, racks: L, val: { s: b.v, by: owner ? 'Owner' : p.name, who: owner ? null : p.id, why: b.v === 'no' ? String(b.why || '').replace(/[<>"]/g, '').slice(0, 120) : null }, via }); return J(s.error ? s : { ok: true, n: s.n, c: Object.fromEntries(Object.entries(s.c || {}).map(([k, { f, ...v }]) => [k, { ...v, ...(f ? { f: 1 } : {}) }])) }, s.error ? (s.error === 'busy' ? 500 : 409) : 200);
      }
      if (m.role !== 'staff') return J({ error: 'shift' }, 403);
      // What the owner and the manager left empty about a person, added by that person. The database fills only what is still empty, and says what is left.
      if (b.do === 'details-save') {
        const one = async coll => { const { data, error: e } = await admin.from('docs').select('data').eq('coll', coll).eq('id', m.staff_id).eq('gone', false).maybeSingle(); if (e) throw e; return data && data.data; }, [s, x] = await Promise.all([one('staff'), one('ids')]); if (!s || s.active === false || !C.TEAMS.includes(s.team) || C.isSupport(s)) return J({ error: 'shift' }, 403);
        const blank = C.selfBlank(s), c = C.cleanSelf(blank, x, b.v && typeof b.v === 'object' ? b.v : {}, C.iso(india()), s.gender); if (c.error) return J(c.name === 'empty' ? { error: 'had', blank } : c, 400);
        const r = await rpc('details_save', { u: m.user_id, me: c.staff, nos: c.ids }); if (r.error) return J(r, r.error === 'busy' ? 500 : 403);
        let fed = true; try { await feeds(admin, C, s.storeId); } catch (e) { fed = false; console.error('feeds', e.message); } return J({ ok: true, blank: r.blank, ids: r.ids, fed });
      }
      const { D, now, st } = await load(admin, C, m.store_id), p = D.staff.find(s => s.id === m.staff_id && s.active !== false);
      // Everyone sends their own numbers after the shift, with the photo that they were read from.
      if (b.do === 'own-save') {
        const x = p && st ? C.cleanOwn(D, st, p, { date: String(b.date || ''), v: b.v && typeof b.v === 'object' ? b.v : {}, rt: b.rt, hand: b.hand }, now) : { error: 'shift' }; if (x.error) return J(x, x.error === 'shift' ? 403 : 400);
        const day = String(b.date), f = await ownFile(admin, ownDir(st.id, day), p.id, String(b.path || '')); if (!f) return J({ error: 'proof' }, 400);
        const s = await rpc('own_save', { store: st.id, day, person: p.id, val: x.val, item: f }); if (s.error) return J(s, s.error === 'busy' ? 500 : 409);
        let fed = true; try { await feeds(admin, C, st.id); } catch (e) { fed = false; console.error('feeds', e.message); }
        // What came out of it, so that the phone can show it at once.
        let d = D.days.find(q => q.storeId === st.id && q.date === day); if (!d) D.days.push((d = { id: `${st.id}_${day}`, storeId: st.id, date: day })); d.own = { ...(d.own || {}), [p.id]: { ...x.val, n: s.n, at: f.at, f: [f] } }; return J({ ok: true, own: C.ownSeen(D, st, day, p.id), fed });
      }
      if (!p || !st || p.team !== 'si') return J({ error: 'shift' }, 403);
      const date = String(b.date || C.iso(now));
      if (b.do === 'checks') return J({ ok: true, ...C.checkSheet(D, st, C.reportDays(C.iso(now)).slice(0, 2).includes(date) ? date : C.iso(now)) });
      if (b.do === 'tick') { const c = C.cleanCheck(D, { item: String(b.item || ''), date, v: b.v ?? null }, C.iso(now)); if (c.error) return J(c, 400); const s = await rpc('check_save', { store: st.id, day: date, item: String(b.item), val: { v: c.v, t: Date.now(), who: p.name, by: p.id } }); return s.error ? J(s, 500) : J({ ok: true }); }
      // The store report. The day is chosen here: only days that are over, and today from the evening on.
      if (b.do === 'day') return J({ ok: true, sheet: C.daySheet(D, st, String(b.date || ''), now) });
      if (b.do === 'day-save') {
        const x = C.cleanDay(D, st, p, { date: String(b.date || ''), n: b.n && typeof b.n === 'object' ? b.n : {}, people: b.people && typeof b.people === 'object' ? b.people : {}, rest: Array.isArray(b.rest) ? b.rest : [], sure: b.sure === true }, now); if (x.error) return J(x, 400);
        x.sh.done = Date.now(); const s = await rpc('report_save', { store: st.id, day: String(b.date), sh: '*', part: x.sh }); if (s.error) return J(s, s.error === 'busy' ? 500 : 409);
        let fed = true; try { await feeds(admin, C, st.id); } catch (e) { fed = false; console.error('feeds', e.message); } return J({ ok: true, at: x.sh.done, fed });
      }
      return J({ error: 'bad' }, 400);
    } catch (e) { console.error(b.do, e && e.message); return J({ error: 'busy' }, 500); }
  }

  // An owner's one-time joining link.
  if (!/^[A-Za-z0-9_-]{32,64}$/.test(b.code || '')) return J({ error: 'old' }, 400);
  const h = await hash(b.code), l = await rpc('check_link', { h, digits: null });
  if (l.error) return J(l, l.error === 'busy' ? 500 : 403); if (l.role !== 'owner') return J({ error: 'old' }, 403);
  // Someone who is logged in as an owner on this phone: the stores of the link are added to that login.
  if (b.add) { const me = await user(); if (!me) return J({ error: 'login' }, 401); const x = await rpc('link_more', { h, u: me.id }); return J(x, !x.error ? 200 : x.error === 'busy' ? 500 : 403); }
  if (!b.email) { const x = await rpc('link_about', { h }); return J({ role: 'owner', ...(x && !x.error ? x : {}) }); }
  const email = String(b.email).trim().toLowerCase(), password = String(b.password || '');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return J({ error: 'email' }, 400);
  if (password.length < 10) return J({ error: 'short' }, 400);
  const { data: made, error: e2 } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  // This email has a login already. With the password of that login, the stores are added to it. One owner, one login.
  if (e2 && e2.code === 'email_exists') {
    const { data: s, error: e3 } = await visitor.auth.signInWithPassword({ email, password });
    if (e3) { if (e3.status === 429 || !e3.status || e3.status >= 500) return J({ error: 'busy' }, 500); return J(await rpc('link_miss', { h }), 403); }
    const x = await rpc('link_more', { h, u: s.user.id }); if (x.error && x.error !== 'have') return J(x, x.error === 'busy' ? 500 : 403);
    return J({ ok: true, had: 1, access_token: s.session.access_token, refresh_token: s.session.refresh_token });
  }
  if (e2) { console.error('createUser', e2.code); return J({ error: e2.code === 'weak_password' ? 'short' : 'busy' }, 400); }
  const f = await rpc('finish_link', { h, u: made.user.id });
  if (f.error) { await admin.auth.admin.deleteUser(made.user.id); return J(f, 403); }
  return enter(email, password);
}
const opt = { auth: { persistSession: false, autoRefreshToken: false } }, env = (k: string) => Deno.env.get(k) || '', url = env('SUPABASE_URL');
const key = (now: string, old: string) => { try { const k = JSON.parse(env(now) || '{}'); if (k.default) return k.default; } catch { /* older projects */ } return env(old); };
const secret = key('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), open = key('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
Deno.serve((req: Request) => handle(req, createClient(url, secret, opt), createClient(url, open, opt), C));
hash(core.toString()).then(h => console.log('core', h.slice(0, 12)));
