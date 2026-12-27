// Connects the app to its own online database, with the same small set of calls the app already uses.
const SHARED = new Set(['feed', 'notices', 'policy', 'replies']), HELP = new Set(['tickets', 'chats']), PAGE = 1000, tableOf = c => (SHARED.has(c) ? 'shared' : HELP.has(c) ? 'help' : 'docs');
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
export const deep = (a, b) => { const o = { ...(a || {}) }; for (const k in b) o[k] = isObj(b[k]) && isObj(o[k]) ? deep(o[k], b[k]) : b[k]; return o; };
const freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
const bad = e => Object.assign(new Error(e.message || 'failed'), { code: e.code === '42501' || e.status === 401 || e.status === 403 ? 'permission_denied' : 'unavailable', cause: e });

export function connect(sb, { colls, days, filters, onState = () => {} }) {
  const rows = {}, loaded = {}, subs = [], tables = [...new Set(colls.map(tableOf))];
  let last = '1970-01-01T00:00:00Z', chan, timer, live = false, stopped = false;
  const at = c => (rows[c] ||= new Map()), tell = c => subs.filter(s => s.c === c).forEach(s => { clearTimeout(s.t); s.t = setTimeout(s.run, 15); });
  // `old` is for older records fetched on their own. They must not move the point from which changes are asked for.
  const take = (r, old) => { const m = at(r.coll), o = m.get(r.id); if (o && o.at > r.at) return false; if (old !== true && r.at > last) last = r.at; if (o && o.at === r.at) return false; m.set(r.id, { at: r.at, gone: r.gone, data: freeze(r.data) }); return true; };
  async function pages(make) { const out = []; for (let i = 0; ; i += PAGE) { const { data, error } = await make().range(i, i + PAGE - 1); if (error) throw bad(error); out.push(...data); if (data.length < PAGE) return out; } }
  const q = (tb, f = x => x) => pages(() => f(sb.from(tb).select('coll,id,data,gone,at')).order('at').order('coll').order('id'));
  // The first load brings everything needed. Later loads bring only what changed since.
  async function first() {
    const L = await Promise.all([...tables.map(tb => q(tb, x => x.in('coll', colls.filter(c => c !== 'days' && tableOf(c) === tb)).eq('gone', false))), ...(colls.includes('days') ? [q('docs', x => x.eq('coll', 'days').eq('gone', false).gte('data->>date', days))] : [])]);
    L.flat().forEach(r => take(r)); colls.forEach(c => { loaded[c] = true; tell(c); });
  }
  async function catchUp() {
    if (stopped) return; if (!loaded[colls[0]]) return first();
    const since = new Date(new Date(last).getTime() - 15000).toISOString(), ch = new Set();
    (await Promise.all(tables.map(tb => q(tb, x => x.gt('at', since))))).flat().forEach(r => { if (take(r)) ch.add(r.coll); }); ch.forEach(tell);
  }
  const safe = () => catchUp().then(() => onState(live ? 'live' : 'slow')).catch(e => { onState('off'); if (!loaded[colls[0]]) subs.forEach(s => s.fail && s.fail(e)); });
  function listen() {
    chan = sb.channel('app');
    for (const tb of tables) for (const f of filters ? filters(tb) : [undefined]) chan.on('postgres_changes', { event: '*', schema: 'public', table: tb, ...(f ? { filter: f } : {}) }, p => { const r = p.new; if (!r || !r.coll) return; if (!r.data) return void safe(); if (take({ ...r, at: r.at })) tell(r.coll); });
    chan.subscribe(s => { live = s === 'SUBSCRIBED'; onState(live ? 'live' : 'slow'); if (live) safe(); });
  }
  async function write(c, id, make, next) {
    const tb = tableOf(c), { data, error, status } = await make(sb.from(tb), tb);
    if (error) throw bad({ ...error, status }); const r = Array.isArray(data) ? data[0] : data; if (!r) throw bad({ code: '42501', message: 'Not allowed' });
    take(r); tell(c); return r;
  }
  const COLS = 'coll,id,data,gone,at', has = (c, id) => { const r = at(c).get(id); return r && !r.gone ? r : null; };
  const set = (c, id, d) => write(c, id, t => (at(c).has(id) ? t.update({ data: d, gone: false }).eq('coll', c).eq('id', id).select(COLS) : t.upsert({ coll: c, id, data: d, gone: false }).select(COLS)));
  const snap = (id, r) => ({ id, exists: !!r, data: () => (r ? r.data : undefined), metadata: { fromCache: false } });
  const ref = p => { const [c, id] = p.split('/'); return {
    get: async () => { if (!loaded[c]) await catchUp(); if (!at(c).has(id) && c === 'days') { const { data, error } = await sb.from('docs').select(COLS).eq('coll', c).eq('id', id); if (error) throw bad(error); data.forEach(r => take(r, true)); } return snap(id, has(c, id)); },
    set: d => set(c, id, d),
    update: d => (SHARED.has(c) ? set(c, id, deep((has(c, id) || {}).data, d)) : write(c, id, async () => { const r = await sb.rpc('merge_doc', { c, i: id, part: d }); return r; })),
    delete: () => write(c, id, t => t.update({ data: {}, gone: true }).eq('coll', c).eq('id', id).select(COLS)),
    onSnapshot: (run, fail) => { const s = { c, fail, run: () => loaded[c] && run(snap(id, has(c, id))) }; subs.push(s); if (loaded[c]) s.run(); } }; };
  const coll = (c, w = []) => { const list = () => ({ docs: [...at(c)].filter(([, r]) => !r.gone && w.every(([f, o, v]) => (o === '>=' ? r.data[f] >= v : r.data[f] <= v))).map(([id, r]) => snap(id, r)), metadata: { fromCache: false } }); return {
    where: (...a) => coll(c, [...w, a]),
    get: async () => { (await q('docs', x => w.reduce((y, [f, o, v]) => (o === '>=' ? y.gte(`data->>${f}`, v) : y.lte(`data->>${f}`, v)), x.eq('coll', c).eq('gone', false)))).forEach(r => take(r, true)); return list(); },
    onSnapshot: (run, fail) => { const s = { c, fail, run: () => loaded[c] && run(list()) }; subs.push(s); if (loaded[c]) s.run(); } }; };
  safe(); listen(); timer = setInterval(() => document.hidden || safe(), 45000);
  const wake = () => document.hidden || safe(); document.addEventListener('visibilitychange', wake); addEventListener('online', wake);
  return { doc: ref, collection: c => coll(c), stop: () => { stopped = true; clearInterval(timer); sb.removeChannel(chan); },
    many: async (c, jobs) => { for (let i = 0; i < jobs.length; i += 50) { const { data, error, status } = await sb.from(SHARED.has(c) ? 'shared' : 'docs').upsert(jobs.slice(i, i + 50).map(([id, d]) => ({ coll: c, id, data: d || {}, gone: !d }))).select(COLS); if (error) throw bad({ ...error, status }); data.forEach(r => take(r)); tell(c); } },
    // Deletes records of any kinds in one step: all or none. What is written on a deleted record can say why the database may let it go.
    drop: async L => { const { data, error, status } = await sb.from('docs').upsert(L.map(([c, id, d]) => ({ coll: c, id, data: d || {}, gone: true }))).select(COLS); if (error) throw bad({ ...error, status }); data.forEach(r => take(r)); new Set(L.map(x => x[0])).forEach(tell); },
    // Something the database does in one step by itself. What it changed is fetched right after it.
    run: async (fn, args) => { const { data, error, status } = await sb.rpc(fn, args); if (error) throw bad({ ...error, status }); await catchUp().catch(e => console.warn(e)); return data; },
    // The messages of one help desk ticket, now and as they come.
    thread: (t, run) => { const list = () => [...at('chats')].filter(([, r]) => !r.gone && r.data.t === t).map(([id, r]) => ({ ...r.data, id })).sort((a, b) => (a.id < b.id ? -1 : 1)), s = { c: 'chats', run: () => run(list()) }; subs.push(s); const load = () => q('help', x => x.eq('coll', 'chats').eq('data->>t', t)).then(L => { L.forEach(r => take(r, true)); s.run(); }); load().catch(e => { console.warn(e); run(null); }); return { stop: () => { const i = subs.indexOf(s); if (i >= 0) subs.splice(i, 1); }, load }; },
    add: async (c, id, d) => { const { error, status } = await sb.from('shared').insert({ coll: c, id, data: d }); if (error) throw bad({ ...error, status }); await catchUp(); } };
}
