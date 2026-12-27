// One owner, several stores, one login: the joining link that adds a store to a login, and everyone who should not get anything by it.
// Needs an empty database (fresh.sh). Run: node attack14.mjs
import crypto from 'node:crypto'; import { U, H, sql, seed, svc, tok, tokens, logins } from './ownseed.mjs';
const bad = []; let n = 0; const ok = (name, yes, more = '') => { n++; if (!yes) bad.push(name); console.log(`${yes ? 'ok  ' : 'FAIL'} ${name}${yes ? '' : ` ${JSON.stringify(more).slice(0, 500)}`}`); };
seed(); const T = await tokens(), rpc = async (f, a, t) => { const r = await fetch(`${U}/rest/v1/rpc/${f}`, { method: 'POST', headers: H(t), body: JSON.stringify(a) }), x = await r.text(); return { s: r.status, x: x ? JSON.parse(x) : null }; };
const link = async (lvl, st) => { const code = crypto.randomBytes(32).toString('base64url'), h = crypto.createHash('sha256').update(code).digest('hex'), r = await rpc('owner_link', { h, lvl, st }, T.owner); if (r.s !== 200) throw new Error(JSON.stringify(r)); return { code, h }; };
const who = m => JSON.parse(sql(`select coalesce((select json_build_object('role', role, 'level', level, 'stores', stores, 'main', main) from public.members m join auth.users u on u.id = m.user_id where u.email = '${m}'), 'null')`)), used = l => sql(`select used_at is not null from private.links where hash = '${l.h}'`) === 't', TWO = ['two@test.in', 'a-long-password-3'], box = i => `${logins[i][0].toLowerCase()}@id.pshr-franchise-manager.netlify.app`;
const reads = async (t, c = 'staff') => (await (await fetch(`${U}/rest/v1/docs?select=id,data&coll=eq.${c}&gone=eq.false`, { headers: H(t) })).json()), storesOf = async t => [...new Set((await reads(t)).map(r => r.data.storeId))].sort().join();
ok('before: the owner of one store reads only that one', (await storesOf(T.two)) === 'x2' && (await reads(T.two, 'stores')).length === 1);

/* the link says what it is for, and only to the service */
let l = await link('view', ['x1']); let r = await svc(null, { code: l.code }); ok('the page knows which store the link is for', r.role === 'owner' && String(r.names) === 'Test store one' && r.level === 'view', r);
for (const [f, a] of [['link_about', { h: l.h }], ['link_more', { h: l.h, u: crypto.randomUUID() }], ['link_miss', { h: l.h }]]) for (const [w, t] of [['nobody', null], ['a staff member', T.pA], ['an owner', T.two], ['the main account', T.owner]]) { const x = await rpc(f, a, t); ok(`${w} cannot call ${f}`, x.s === 401 || x.s === 403 || x.s === 404, x); }

/* who gets nothing */
r = await svc(null, { code: l.code, add: 1 }); ok('without a login nothing is added', r.error === 'login' && !used(l), r);
r = await svc(T.pA, { code: l.code, add: 1 }); ok('a staff login never becomes an owner', r.error === 'taken' && who(box('pA')).role === 'staff' && !used(l), r);
r = await svc(T.mA, { code: l.code, add: 1 }); ok('nor does a store manager', r.error === 'taken' && who(box('mA')).role === 'staff' && !used(l), r);
r = await svc(null, { code: l.code, email: box('iA'), password: logins.iA[1] }); ok('nor with the right password of a staff login', !!r.error && !r.access_token && who(box('iA')).role === 'staff' && !used(l), r);
r = await svc(T.look, { code: l.code, add: 1 }); ok('an owner of every store keeps that, and the link stays for someone else', r.error === 'have' && who('look@test.in').stores === null && !used(l), r);
r = await svc(T.owner, { code: l.code, add: 1 }); ok('the main account cannot use up its own link', r.error === 'have' && who('owner@test.in').main && !used(l), r);

/* the same login gets the second store */
r = await svc(T.two, { code: l.code, add: 1 }); let w = who(TWO[0]); ok('logged in: the store is added to the same login', r.ok && String(w.stores) === 'x2,x1' && w.level === 'view' && !w.main && used(l), [r, w]);
ok('the same login reads both stores at once', (await storesOf(T.two)) === 'x1,x2' && (await reads(T.two, 'stores')).length === 2);
r = await svc(T.two, { code: l.code, add: 1 }); ok('the link works once', r.error === 'old', r); r = await svc(null, { code: l.code }); ok('and says nothing any more', r.error === 'old' && !r.names, r);
ok('the activity log has it, with the owner’s email', sql(`select count(*) from public.logs where kind='manager' and act='owner' and d->>'name'='two@test.in' and d->>'n'='2'`) === '1');
l = await link('view', ['x1']); r = await svc(T.two, { code: l.code, add: 1 }); ok('a store they have already uses up no link', r.error === 'have' && !used(l) && who(TWO[0]).stores.length === 2, r);

/* the main account gives and takes, nobody else */
const id = sql(`select id from auth.users where email='two@test.in'`); r = await rpc('owner_set', { who: id, lvl: 'view', st: ['x2'] }, T.owner); ok('the main account takes one store away', r.s < 300 && String(who(TWO[0]).stores) === 'x2' && (await storesOf(T.two)) === 'x2', r);
for (const [k, t] of [['the owner', T.two], ['another owner', T.look], ['a manager', T.mA]]) { r = await rpc('owner_set', { who: id, lvl: 'view', st: ['x1', 'x2'] }, t); ok(`${k} cannot give stores`, r.s >= 400 && String(who(TWO[0]).stores) === 'x2', r); }
r = await rpc('owner_set', { who: id, lvl: 'view', st: ['x2', 'nope'] }, T.owner); ok('a store that is not there cannot be given', r.s >= 400, r); r = await rpc('owner_set', { who: id, lvl: 'view', st: [] }, T.owner); ok('nor no store at all', r.s >= 400, r);

/* the link on a phone where they are not logged in: same email, same password */
l = await link('view', ['x1']); r = await svc(null, { code: l.code, email: 'Two@Test.in ', password: TWO[1] }); ok('the same email and password: the store is added, and they are logged in', r.ok && r.had && !!r.access_token && String(who(TWO[0]).stores) === 'x2,x1' && used(l), r);
ok('there is still one login', sql(`select count(*) from auth.users where email like 'two%'`) === '1' && sql(`select count(*) from public.members where role='owner'`) === '3');
await rpc('owner_set', { who: id, lvl: 'view', st: ['x2'] }, T.owner); l = await link('view', ['x1']);
for (let i = 1; i <= 5; i++) { r = await svc(null, { code: l.code, email: TWO[0], password: `wrong-password-${i}` }); ok(`wrong password ${i}: ${i < 5 ? 'refused' : 'the link stops'}`, r.error === (i < 5 ? 'taken' : 'locked') && !r.access_token, r); }
r = await svc(null, { code: l.code, email: TWO[0], password: TWO[1] }); ok('after five, not even the right one', r.error === 'locked' && String(who(TWO[0]).stores) === 'x2', r); r = await svc(T.two, { code: l.code, add: 1 }); ok('nor when logged in', r.error === 'locked', r);

/* a removed owner who is invited again */
await rpc('owner_drop', { who: id }, T.owner); ok('a removed owner reads nothing', who(TWO[0]) === null && (await reads(T.two)).length === 0); l = await link('view', ['x1']); r = await svc(null, { code: l.code, email: TWO[0], password: TWO[1] }); w = who(TWO[0]); ok('and comes back with the same login, for the new store only', r.ok && String(w.stores) === 'x1' && w.level === 'view' && !w.main && (await storesOf(r.access_token)) === 'x1', [r, w]);

/* links for more */
l = await link('view', null); r = await svc(T.two, { code: l.code, add: 1 }); w = who(TWO[0]); ok('a link for every store', r.ok && w.stores === null && w.level === 'view', [r, w]);
await rpc('owner_set', { who: id, lvl: 'view', st: ['x2'] }, T.owner); l = await link('full', null); r = await svc(T.two, { code: l.code, add: 1 }); w = who(TWO[0]); ok('a link for full control', r.ok && w.stores === null && w.level === 'full' && !w.main, [r, w]);
l = await link('view', ['x1']); r = await svc(T.two, { code: l.code, add: 1 }); ok('a smaller link never takes anything away', r.error === 'have' && who(TWO[0]).level === 'full', r);
sql(`update private.links set expires_at = now() - interval '1 minute' where hash = '${l.h}'`); r = await svc(T.two, { code: l.code, add: 1 }); ok('a link that is too old', r.error === 'old', r);

/* a new owner still joins as before */
l = await link('view', ['x1', 'x2']); r = await svc(null, { code: l.code }); ok('a link for two stores names both, in that order', String(r.names) === 'Test store one,Test store two', r); r = await svc(null, { code: l.code, email: 'new@test.in', password: 'a-long-password-9' }); w = who('new@test.in'); ok('a new owner gets both stores with one login', r.ok && !r.had && String(w.stores) === 'x1,x2' && w.level === 'view', [r, w]);

/* messages of an owner of two stores */
const N = await tok('new@test.in', 'a-long-password-9'), send = async (to, t) => (await fetch(`${U}/rest/v1/shared`, { method: 'POST', headers: H(t), body: JSON.stringify({ coll: 'notices', id: 'n' + crypto.randomBytes(5).toString('hex'), data: { title: 'T', body: 'B', to } }) })).status;
ok('they write to each of their stores', (await send({ storeId: 'x1' }, N)) === 201 && (await send({ storeId: 'x2' }, N)) === 201); ok('not to all stores of the main owner', (await send({ storeId: '' }, N)) >= 400);
console.log(bad.length ? `\n${bad.length} of ${n} FAILED: ${bad.join(' | ')}` : `\n${n} checks, ALL PASS`); process.exit(bad.length ? 1 : 0);
