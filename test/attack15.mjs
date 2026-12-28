// What Zepto pays for each person (money/<store>.man): only owners can read it, only an owner with full control can write it, and nothing that the staff or a store manager can open holds it.
// Needs only an empty database, not the service: bash ../online/db/up.sh "$(cd ../online/db && pwd)"; node attack15.mjs
import { sql, seed } from './ownseed.mjs';
let bad = 0, n = 0; const ok = (name, v, x = '') => { n++; if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, v ? '' : JSON.stringify(x)?.slice(0, 400)); };
seed(); const MAN = { r: { packer: { pay: 18765, att: 654 }, guard: { pay: 16543, att: 0 } }, leave: false, from: '', hist: [] }, J = x => `'${JSON.stringify(x)}'::jsonb`;
const who = { owner: `u.email = 'owner@test.in'`, look: `u.email = 'look@test.in'`, two: `u.email = 'two@test.in'`, ...Object.fromEntries(['mA', 'iA', 'pA', 'gA', 'pZ'].map(i => [i, `m.staff_id = '${i}'`])) }, uid = Object.fromEntries(Object.entries(who).map(([k, w]) => [k, sql(`select u.id from auth.users u join public.members m on m.user_id = u.id where ${w}`)]));
// One question as that person, the way the online service asks it. What is not allowed comes back as an error.
const as = (k, q) => { try { return sql(`begin; set local role ${k === 'nobody' ? 'anon' : 'authenticated'}; set local request.jwt.claims = '${JSON.stringify(k === 'nobody' ? {} : { sub: uid[k], role: 'authenticated' })}'; ${q}; commit;`).split('\n').filter(l => !/^(BEGIN|SET|COMMIT)$/.test(l)).join('\n'); } catch { return 'refused'; } };
const now = s => sql(`select data #>> '{man,r,packer,pay}' from docs where coll = 'money' and id = '${s}'`), write = (k, s, pay) => as(k, `insert into public.docs (coll, id, data) values ('money', '${s}', ${J({ man: { ...MAN, r: { packer: { pay, att: 0 } } } })}) on conflict (coll, id) do update set data = excluded.data`), change = (k, s, pay) => as(k, `update public.docs set data = jsonb_set(data, '{man,r,packer,pay}', '${pay}') where coll = 'money' and id = '${s}'`);

ok('everyone of the test has a login', Object.values(uid).every(Boolean), uid);
for (const s of ['x1', 'x2']) as('owner', `insert into public.docs (coll, id, data) values ('money', '${s}', ${J({ perOrder: 20, man: MAN })})`); ok('the main owner writes the amounts of both stores', now('x1') === '18765' && now('x2') === '18765', [now('x1'), now('x2')]);

const sees = k => as(k, `select coalesce(string_agg(id, ',' order by id), '') from public.docs where coll = 'money'`);
ok('the main owner reads them', sees('owner') === 'x1,x2', sees('owner')); ok('an owner who only looks reads them', sees('look') === 'x1,x2', sees('look')); ok('an owner of one store reads that store', sees('two') === 'x2', sees('two'));
for (const [k, name] of [['mA', 'a store manager'], ['iA', 'a shift incharge'], ['pA', 'a packer'], ['gA', 'a guard'], ['pZ', 'a packer of the other store'], ['nobody', 'someone without a login']]) {
  ok(`${name} cannot read them`, ['', 'refused'].includes(sees(k)), sees(k));
  const all = as(k, `select coalesce(string_agg(data::text, ' '), '') from public.docs`) + as(k, `select coalesce(string_agg(data::text, ' '), '') from public.shared`) + as(k, `select coalesce(string_agg(to_jsonb(l)::text, ' '), '') from public.logs l`); ok(`${name} finds them in nothing else they can open`, !/18765|16543|"man"/.test(all), all.slice(0, 200));
}
for (const k of ['mA', 'iA', 'pA', 'gA', 'look', 'two', 'nobody']) for (const s of ['x1', 'x2']) { write(k, s, 1); change(k, s, 2); as(k, `delete from public.docs where coll = 'money' and id = '${s}'`); ok(`${k} cannot write, change or delete them in ${s}`, now(s) === '18765', now(s)); }
as('mA', `insert into public.docs (coll, id, data) values ('money', 'x9', ${J({ man: MAN })})`); ok('nor make a new one', !sql(`select count(*) from docs where coll = 'money' and id = 'x9'`).replace('0', ''));

change('owner', 'x1', 19876); ok('the main owner changes an amount', now('x1') === '19876'); const log = sql(`select coalesce(string_agg(to_jsonb(l)::text, ' '), '') from public.logs l`); ok('the activity log says that it was changed, without the amounts', /man/.test(log) && !/18765|19876|16543/.test(log), log.slice(-400));
console.log(`${n - bad} of ${n}${bad ? `, ${bad} FAILED` : ' checks, ALL PASS'}`); process.exit(bad ? 1 : 0);
