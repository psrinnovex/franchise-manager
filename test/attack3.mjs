// Tries to read, forge, change and remove the activity log. Run after new.py (it uses its logins).
import { execSync } from 'node:child_process'; import fs from 'node:fs';
const U = 'http://127.0.0.1:8790', K = 'local-key'; let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : JSON.stringify(x)); };
const sql = q => execSync('psql -h /tmp -p 5544 -U postgres -At', { input: q }).toString().trim(), st = JSON.parse(fs.readFileSync('/tmp/new/state.json'));
const tok = async (email, password) => (await fetch(`${U}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: K, 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) }).then(r => r.json())).access_token;
const mail = id => sql(`select lower(login_id) || '@id.pshr-franchise-manager.netlify.app' from members where staff_id = '${id}'`);
const call = async (t, path, method = 'GET', body) => { const r = await fetch(`${U}/rest/v1/${path}`, { method, headers: { apikey: K, authorization: `Bearer ${t || K}`, 'content-type': 'application/json', prefer: 'return=representation' }, body: body && JSON.stringify(body) }); let j = null; try { j = await r.json(); } catch {} return { s: r.status, j }; };
const none = r => r.s >= 400 || (Array.isArray(r.j) && !r.j.length), n = () => Number(sql('select count(*) from logs')), pw = { p: 'packer-pass-11', si: process.env.SI || 'incharge-pass-11', m: process.env.M || 'manager-pass-11' };
const T = { nobody: null, owner: await tok('owner@test.in', 'a-long-password-1') }; for (const k of ['p', 'si', 'm']) T[k] = await tok(mail(st.ids[k].id), pw[k]); ok('all four can log in', T.owner && T.p && T.si && T.m, Object.fromEntries(Object.entries(T).map(([k, v]) => [k, !!v])));
ok('there is something in the log', n() > 50, n());
for (const [k, t] of Object.entries(T)) {
  const r = await call(t, 'logs?select=*&limit=3'); k === 'owner' ? ok('an owner reads it', r.s === 200 && r.j.length === 3, r) : ok(`${k} reads nothing`, none(r), r);
  const c = n(); ok(`${k} cannot add a line`, (await call(t, 'logs', 'POST', { app: 'owner', kind: 'salary', act: 'changed', who_name: 'Someone else' })).s >= 400 && n() === c);
  await call(t, 'logs?id=gt.0', 'PATCH', { who_name: 'x' }); await call(t, 'logs?id=gt.0', 'DELETE'); ok(`${k} cannot change or remove a line`, n() === c && sql("select count(*) from logs where who_name = 'x'") === '0');
  for (const [f, b] of [['log_add', { u: st.ids.p.id, k: 'login', a: 'made', person: null, x: {} }], ['note', { kind: 'x', act: 'y', status: 'z' }], ['proof_save', { store: 'x1', day: '2026-12-01', slot: 'Morning', item: {}, remove: true }]]) { const r2 = await call(t, `rpc/${f}`, 'POST', b); ok(`${k} cannot call ${f}`, r2.s >= 400, r2); }
}
ok('nobody without a login can use seen', (await call(null, 'rpc/seen', 'POST', { a: 'owner', what: 'in' })).s >= 400);
const c = n(); await call(T.p, 'rpc/seen', 'POST', { a: 'root', what: 'in' }); await call(T.p, 'rpc/seen', 'POST', { a: 'owner', what: "x'; delete from logs; --" }); ok('odd values are ignored', n() === c);
for (let i = 0; i < 25; i++) await call(T.p, 'rpc/seen', 'POST', { a: 'staff', what: 'open' }); ok('opening again and again is one line at most', n() - c <= 1, n() - c);
ok('a lost log line never stops a save', sql("begin; alter table logs add constraint stop check (kind <> 'task') not valid; insert into docs (coll, id, data) values ('tasks', 'zz', '{\"title\":\"t\"}'); select count(*) from docs where id = 'zz'; rollback;").split('\n').includes('1'));
ok('no password, code, PAN or account number is in it', sql("select count(*) from logs where d::text ~ '[A-Z]{5}[0-9]{4}[A-Z]' or d::text ~ '[0-9]{9,}' or d::text ~* 'password|token'") === '0', sql("select d from logs where d::text ~ '[A-Z]{5}[0-9]{4}[A-Z]' or d::text ~ '[0-9]{9,}' limit 3"));
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
