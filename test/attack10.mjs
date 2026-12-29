// A person's own screenshot: tries to send for someone else, for another store or day, without a photo, and to see what is not theirs. Then the whole way: sent, reported, compared, cleaned.
// Needs an empty database and the running service: bash fresh.sh; node attack10.mjs
import { U, H, sql, seed, tokens, svc, day, feed, ago } from './ownseed.mjs';
let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : JSON.stringify(x)?.slice(0, 500)); };
seed(); const T = await tokens(); ok('everyone can log in', Object.values(T).every(Boolean), Object.keys(T).filter(k => !T[k]));
const D1 = ago(1), V = (orders, ipp) => ({ orders, ipp }), JPG = 'image/jpeg', body = new Blob([Buffer.from('/9j/4AAQSkZJRg==', 'base64')], { type: JPG });
const put = async (t, path, token, type = JPG) => (await fetch(`${U}/storage/v1/object/upload/sign/proof/${path}?token=${token}`, { method: 'PUT', headers: { 'content-type': type }, body })).status;
const photo = async (who, date = D1) => { const a = await svc(T[who], { do: 'put-url', area: 'self', date, type: JPG, size: 900 }); if (!a.ok) return a; await put(T[who], a.path, a.token); return a; };
const save = async (who, v, x = {}) => { const p = x.path ? { path: x.path } : await photo(who, x.date); return svc(T[who], { do: 'own-save', date: D1, v, rt: '09:02', hand: [], path: p.path, ...x }); };

/* ---------- who may add a photo ---------- */
const a = await photo('pA'); ok('a packer gets a place for a photo', a.ok && a.path.startsWith(`self/x1/${D1}/pA.`), a);
for (const who of ['uA', 'iA']) ok(`${who} too`, (await photo(who)).ok); for (const who of ['gA', 'mA', 'owner', 'look', 'two']) ok(`${who} has no numbers of their own to send`, !(await svc(T[who], { do: 'put-url', area: 'self', store: 'x1', date: D1, type: JPG, size: 900 })).ok);
for (const [n, b] of [['for someone else', { person: 'pB' }], ['for a day that is too old', { date: ago(3) }], ['for tomorrow', { date: ago(-1) }], ['with a bad day', { date: '../x' }], ['a table file', { type: 'text/csv' }], ['a PDF', { type: 'application/pdf' }], ['too big', { size: 2e7 }], ['no size', { size: 0 }]]) ok(`refused: ${n}`, !(await svc(T.pA, { do: 'put-url', area: 'self', date: D1, type: JPG, size: 900, ...b })).ok);
ok('the store in the message is not used for staff', (await svc(T.pA, { do: 'put-url', area: 'self', store: 'x2', date: D1, type: JPG, size: 900 })).path.startsWith('self/x1/'));
ok('no login, no place', (await svc('', { do: 'put-url', area: 'self', date: D1, type: JPG, size: 900 })).s === 401);

/* ---------- who may send numbers ---------- */
const b0 = await photo('pB'); ok('refused: the photo of someone else', (await save('pA', V(3, 90), { path: b0.path })).error === 'proof');
for (const p of ['', 'x', `self/x1/${D1}/pA.none.jpg`, `self/x1/${D1}/../${D1}/${a.path.split('/').pop()}`, `self/x1/${D1}/pA./../${b0.path.split('/').pop()}`, `self/x2/${D1}/pA.a.jpg`]) ok(`refused: a photo that is not there (${p.slice(0, 40)})`, (await svc(T.pA, { do: 'own-save', date: D1, v: V(3, 90), path: p })).error === 'proof');
ok('refused: no photo of that day', (await svc(T.pA, { do: 'own-save', date: ago(2), v: V(3, 90), path: a.path })).error === 'proof');
for (const [n, v] of [['text', V('abc', 90)], ['less than nothing', V(-1, 90)], ['half an order', V(1.5, 90)], ['too much', V(3, 1e9)], ['missing', { orders: 3 }], ['a list', [1, 2, 3, 4]], ['words', 'x']]) ok(`refused: ${n} for a number`, (await svc(T.pA, { do: 'own-save', date: D1, v, path: a.path })).error === 'number');
for (const who of ['gA', 'mA', 'owner', 'look']) ok(`refused: ${who}`, (await svc(T[who], { do: 'own-save', date: D1, v: V(3, 90), path: a.path })).s === 403);
{ const team = v => sql(`update public.docs set data = data || '{"team":"${v}"}' where coll='staff' and id='pC'`), try1 = async () => svc(T.pC, { do: 'put-url', area: 'self', date: D1, type: JPG, size: 900 }); team('ret'); const r = await try1(); team('other'); const o = await try1(); team('packer'); ok('a return associate may add one too, other staff not', r.ok === true && !o.ok, [r, o]); }
ok('refused: a day that is too old', (await svc(T.pA, { do: 'own-save', date: ago(3), v: V(3, 90), path: a.path })).error === 'shift'); ok('refused: no login', (await svc('', { do: 'own-save', date: D1, v: V(3, 90), path: a.path })).s === 401);
ok('nothing was saved by any of that', !((day('x1', D1) || {}).own));

const s1 = await svc(T.pA, { do: 'own-save', date: D1, v: V(3, 90), rt: '09:02', hand: ['ipp', 'x'], path: a.path, person: 'pB', store: 'x2', at: 1, n: 9 }); ok('sent', s1.ok && s1.fed && s1.own.st === 'wait' && s1.own.v.ipp === 90 && s1.own.n === 1, s1);
let o = day('x1', D1).own; ok('saved for the person who is logged in, and nobody else', Object.keys(o).join() === 'pA' && o.pA.v.orders === 3 && o.pA.rt === '09:02' && o.pA.hand.join() === 'ipp' && o.pA.f.length === 1 && o.pA.was.length === 0 && o.pA.at > 1e12, o); ok('nothing in the other store', !day('x2', D1));
await svc(T.pA, { do: 'own-save', date: D1, v: V(3, 90), rt: '09:02', path: a.path }); ok('the same once more, after a lost answer, changes nothing', day('x1', D1).own.pA.n === 1);
const s2 = await save('pA', V(60, 91)); o = day('x1', D1).own.pA; ok('sent again: the new numbers count, the old ones are kept', s2.own.n === 2 && o.v.orders === 60 && o.f.length === 2 && o.f[0].p !== a.path && o.was[0].v.orders === 3, o);
ok('nobody is present because of it', !Object.keys(day('x1', D1).shifts || {}).length && !(feed('pA').days || {})[D1]); ok('their own app has it', feed('pA').own[D1].v.orders === 60 && feed('pA').own[D1].st === 'wait'); ok('no path of a photo in it', !JSON.stringify(feed('pA')).includes('self/')); ok('nobody else’s app has it', !['pB', 'uA', 'iA'].some(i => feed(i).own));
ok('the log has both', sql(`select string_agg(act || ' ' || who || ' ' || app || ' ' || (d ->> 'orders'), ', ' order by id) from logs where kind='shot'`) === 'sent pA staff 3, again pA staff 60', sql(`select act, who, app, d from logs where kind='shot'`));

/* ---------- who may see a photo ---------- */
const look = (who, person, x = {}) => svc(T[who], { do: 'look', area: 'self', store: 'x1', date: D1, person, ...x });
for (const who of ['pA', 'iA', 'mA', 'owner', 'look']) { const r = await look(who, 'pA'); ok(`${who} opens it`, r.ok && r.files.length === 2 && r.files[0].by === 'Asha Test' && /token=/.test(r.files[0].url), r); } for (const who of ['pB', 'uA', 'gA', 'two', 'pZ', 'iZ']) { const r = await look(who, 'pA'); ok(`${who} does not`, !r.ok || !r.files.length, r); }
ok('the incharge of another store cannot name this store', !(await look('iZ', 'pA', { store: 'x1' })).files?.length); ok('nobody removes it', !(await svc(T.pA, { do: 'put-del', area: 'self', date: D1, path: a.path })).ok && !(await svc(T.pB, { do: 'put-del', area: 'self', date: D1, person: 'pA', path: a.path })).ok);
const rows = async (t, p) => (await fetch(`${U}/rest/v1/${p}`, { headers: H(t) })).json(); ok('a packer cannot read the day itself', (await rows(T.pB, `docs?coll=eq.days&select=id`)).length === 0); for (const f of ['own_save', 'own_clear']) for (const who of ['pA', 'iA', 'mA', 'owner']) { const r = await fetch(`${U}/rest/v1/rpc/${f}`, { method: 'POST', headers: H(T[who]), body: JSON.stringify(f === 'own_save' ? { store: 'x1', day: D1, person: 'pB', val: { v: V(9, 9) }, item: { p: 'x' } } : { store: 'x1', day: D1 }) }); ok(`${who} cannot call ${f}`, r.status === 403 || r.status === 401 || r.status === 404, r.status); }
ok('nor write it into the day', !(await fetch(`${U}/rest/v1/docs`, { method: 'POST', headers: { ...H(T.pA), prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ coll: 'days', id: `x1_${D1}`, data: { own: {} } }) })).ok && day('x1', D1).own.pA);

/* ---------- the report comes, and everything is compared ---------- */
await save('pB', V(40, 70)); const pf = await svc(T.iA, { do: 'put-url', date: D1, slot: '*', type: JPG, size: 900 }); await put(T.iA, pf.path, pf.token); await svc(T.iA, { do: 'put-done', date: D1, slot: '*', path: pf.path, name: 'a.jpg' });
const sheet = await svc(T.iA, { do: 'day', date: D1 }); ok('the incharge’s store report says who sent and who did not', sheet.sheet.own.L.map(x => x.id).join() === 'pA,pB' && sheet.sheet.own.left.map(x => x.id).join() === 'pC', sheet.sheet?.own);
const P = (ipp, orders) => ({ ipp, orders }), rep = await svc(T.iA, { do: 'day-save', date: D1, n: {}, people: { pA: P(91, 60), pB: P(120, 90), pC: P(66, 20) }, rest: [] }); ok('the report is sent', rep.ok && rep.fed, rep);
ok('one fits and one does not, in each person’s own app', feed('pA').own[D1].st === 'same' && feed('pB').own[D1].st === 'diff' && !feed('pC').own, [feed('pA').own, feed('pB').own]); ok('the numbers of the day are those of the report', feed('pA').days[D1][4] === 60 && feed('pB').days[D1][4] === 90, feed('pB').days);
ok('the store report afterwards', (await svc(T.iA, { do: 'day', date: D1 })).sheet.own.left.map(x => x.id).join() === 'pC');
sql(`update docs set data = jsonb_set(data, '{shifts,*,ok}', '5') where coll='days' and id='x1_${D1}'`); ok('checked: what was sent stays', (await save('pB', V(1, 120))).error === 'locked' && day('x1', D1).own.pB.v.ipp === 70); ok('checked: the first one can still come', (await save('pC', V(20, 66))).own?.st === 'same');
// Two things at the same moment: nothing is lost.
const [r1, r2] = await Promise.all([save('uA', V(0, 0)), save('iA', V(5, 50))]); ok('two at the same moment are both kept', r1.ok && r2.ok && Object.keys(day('x1', D1).own).sort().join() === 'iA,pA,pB,pC,uA' && day('x1', D1).shifts['*'].people.pA.ipp === 91, [r1, r2]);
let last; for (let i = 0; i < 14; i++) last = await photo('pZ'); ok('not more than 12 photos of one day', last.error === 'many', last);

/* ---------- freeing space ---------- */
const D9 = ago(40), files = async (p, t = T.owner) => (await svc(t, p)); sql(`update docs set id='x1_${D9}', data = data || '{"date":"${D9}"}' where coll='days' and id='x1_${D1}'`); const tot = await fetch(`${U}/rest/v1/rpc/proof_total`, { method: 'POST', headers: H(T.owner), body: '{}' }).then(r => r.json()); ok('the space that they use is counted', Number(tot[0].files) >= 7, tot);
const no = await files({ do: 'proof-clean', before: ago(31) }, T.iA); ok('only an owner frees space', !no.ok); const c = await files({ do: 'proof-clean', before: ago(31) }); ok('freed', c.ok, c); const k = day('x1', D9).own.pA; ok('the numbers stay, the photos are gone', k.v.orders === 60 && !k.f && k.was.length === 1 && !(day('x1', D9).own.pB.f), k);
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
