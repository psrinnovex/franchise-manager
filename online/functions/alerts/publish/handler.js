// Sends the alerts that the database has ready. The database wakes it after a change, and its clock wakes it for reminders.
// {do: 'send'}: only with the secret that the database keeps. {do: 'key'}: the public key of this app, for a phone that turns alerts on.
import { alertWords } from './alertwords.js';
import { lock, pass, makeKeys, topic } from './push.js';
const J = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' } });
const SITE = 'https://pshr-franchise-manager.netlify.app', CALM = ['licence', 'task', 'payday', 'prize', 'rules', 'letter', 'rosterin'];

// The keys are made here the first time, and kept in the database where only this service can read them.
async function setup(admin, url) {
  const ask = async (pu, pr) => { const { data, error } = await admin.rpc('alerts_setup', { u: url, pu, pr }); if (error) throw error; return data; };
  let k = await ask(null, null); if (!k.pub) { const n = await makeKeys(); k = await ask(n.pub, n.priv); } if (!k.pub || !k.priv) throw new Error('no keys'); return k;
}
async function one(x, keys) {
  const out = { i: x.i, f: x.f };
  try {
    const { title, body } = alertWords(x.kind, x.p, x.l, x.app), text = JSON.stringify({ i: x.i, app: x.app, kind: x.kind, title, body, go: x.go, tag: x.tag, at: x.at, n: x.new, ...(x.p && x.p.hot ? { hot: 1 } : {}) });
    const r = await fetch(x.e, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000), body: await lock(text, x.k, x.s), headers: { authorization: await pass(x.e, keys, SITE), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(Math.min(x.ttl, 2419200)), urgency: CALM.includes(x.kind) ? 'normal' : 'high', topic: await topic(`${x.app} ${x.tag}`) } });
    if (r.status >= 200 && r.status < 300) { await r.body?.cancel(); return { ...out, is: 'ok' }; }
    const why = (await r.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160); console.warn('not taken', new URL(x.e).hostname, r.status, why);
    if (r.status === 404 || r.status === 410) return { ...out, is: 'gone' };
    if (r.status === 401 || r.status === 403 || r.status === 408 || r.status === 429 || r.status >= 500) { const w = r.headers.get('retry-after') || '', s = /^\d+$/.test(w) ? Number(w) : Math.ceil((Date.parse(w) - Date.now()) / 1000); return { ...out, is: 'again', wait: Number.isFinite(s) && s > 0 ? Math.min(s, 7200) : 0 }; }
    return { ...out, is: 'bad' };
  } catch (e) { console.warn('not sent', String((e && e.name) || e)); return { ...out, is: e && e.name === 'DataError' ? 'gone' : 'again', wait: 0 }; }   // DataError: the phone's key is not a real one
}
async function sendAll(admin, k, first, keys) {
  const end = Date.now() + 100e3; let L = first, n = 0;
  while (L.length) {
    for (let i = 0; i < L.length; i += 25) { const r = await Promise.all(L.slice(i, i + 25).map(x => one(x, keys))); n += r.filter(x => x.is === 'ok').length; const { error } = await admin.rpc('alerts_sent', { k, r }); if (error) throw error; }
    if (Date.now() > end) break; const { data, error } = await admin.rpc('alerts_take', { k, n: 100 }); if (error) throw error; L = data || [];
  }
  return n;
}
export async function handle(req, admin, url) {
  if (req.method === 'OPTIONS') return J({}); if (req.method !== 'POST') return J({ error: 'post' }, 405);
  try {
    const b = await req.json().catch(() => ({}));
    if (b.do === 'key') return J({ key: (await setup(admin, url)).pub });
    if (b.do !== 'send') return J({ error: 'unknown' }, 400);
    const k = req.headers.get('x-alerts-key') || ''; if (!/^[0-9a-f]{64}$/.test(k)) return J({ error: 'no' }, 403);
    const { data, error } = await admin.rpc('alerts_take', { k, n: 100 }); if (error) return error.code === '42501' ? J({ error: 'no' }, 403) : (console.error('take', error.message), J({ error: 'busy' }, 500));
    if (!data.length) return J({ sent: 0 }); const work = setup(admin, url).then(keys => sendAll(admin, k, data, keys)).catch(e => { console.error('sending', String((e && e.message) || e)); return 0; });
    const later = globalThis.EdgeRuntime && EdgeRuntime.waitUntil; if (later) { EdgeRuntime.waitUntil(work); return J({ taken: data.length }); } return J({ sent: await work });
  } catch (e) { console.error('alerts', String((e && e.message) || e)); return J({ error: 'busy' }, 500); }
}
