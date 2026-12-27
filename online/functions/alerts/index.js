// The alerts service. It does two things: gives a phone the public sending key, and sends the alerts that wait.
// It is apart from the join service, so that publishing one never changes the other.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { say, tagOf } from '../../../app/js/alert-text.js';
import { newKeys, send } from './push.js';

const J = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' } });
const env = k => Deno.env.get(k) || '', secret = (() => { try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}'); if (k.default) return k.default; } catch { /* older projects */ } return env('SUPABASE_SERVICE_ROLE_KEY'); })();
const SITE = 'https://pshr-franchise-manager.netlify.app';

// A mark of every word it can send, in all four languages, and of how it hides a PAN and an account number. Opening the address in a browser shows it, so a published copy can be compared with this one.
const KINDS = 'letter rules warn ids prize test paid slip ros shift start repdue repok rosdue hans hdone reqyes reqno note req rep repchg replate letok bank stadded stleft stnotice rosin attin rosmiss lic task salday morning hask hmsg hissue'.split(' ');
const mark = crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([0, 1, 2, 3].map(l => ['', 'o'].map(side => KINDS.map(k => { const w = say(l, k, { side, n: 'N', st: 'ST', t: 'leave', b: 'B', x: 'X ABCDE1234F 123456789', by: 'BY', o: 1234, r: 2, p: 1, h: 3, days: 5, s: 'Morning' }); return k === 'start' ? [w[0].split(/:| at /)[0], w[1]] : w; })))))).then(b => [...new Uint8Array(b)].slice(0, 6).map(x => x.toString(16).padStart(2, '0')).join(''));

// The database calls this the moment something happened, with a word only it knows. What a phone gets: the words in that person's language,
// and the screen that a tap opens. It is locked for that phone.
async function push(rpc, k) {
  let n = 0, keys = null;
  for (let round = 0; round < 10; round++) {
    const got = await rpc('push_take', { k, n: 100 }); if (got.error) return got; if (!got.list.length) break;
    keys ||= await rpc('push_keys', { p: null, v: null }); if (!keys.pub) return { error: 'busy' };
    const sent = [], dead = new Set(), one = async x => {
      const [t, b] = say(x.lang, x.kind, x.d), ttl = { start: 3000, repdue: 21600, morning: 21600 }[x.kind] || 172800, late = Date.now() - x.at > ttl * 1000;
      const r = late ? 'ok' : await send(x.to, { t: String(t).slice(0, 120), b: String(b).slice(0, 240), app: x.app, a: x.a, go: x.go, tag: tagOf(x.kind, x.go) || `a${x.a}`, hot: x.hot, quiet: x.quiet, at: x.at, n: x.n, l: x.lang }, keys, { from: SITE, ttl, urgency: x.kind === 'morning' ? 'normal' : 'high' });
      if (r === 'ok') { sent.push(x.id); n++; } else if (r === 'gone') dead.add(x.to.endpoint);
    };
    for (let i = 0; i < got.list.length; i += 20) await Promise.all(got.list.slice(i, i + 20).map(one));
    const d = await rpc('push_done', { k, sent, dead: [...dead] }); if (d.error) return d; if (got.list.length < 100) break;
  }
  return { ok: true, n };
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return J({}); if (req.method !== 'POST') return J({ error: 'method', words: await mark }, 405);
  let b; try { const t = await req.text(); if (t.length > 2000) throw 0; b = JSON.parse(t) || {}; } catch { return J({ error: 'bad' }, 400); }
  const admin = createClient(env('SUPABASE_URL'), secret, { auth: { persistSession: false, autoRefreshToken: false } }), rpc = async (f, a) => { const { data, error } = await admin.rpc(f, a); if (error) { console.error(f, error.message); return { error: 'busy' }; } return data; };
  if (b.do === 'push') { const x = typeof b.k === 'string' && /^[0-9a-f]{64}$/.test(b.k) ? await push(rpc, b.k) : { error: 'key' }; return J(x, x.error ? (x.error === 'key' ? 403 : 500) : 200); }
  // The public half of the sending keys. A phone needs it to turn alerts on. The first time, the service makes the pair.
  if (b.do === 'push-key') {
    const t = (req.headers.get('authorization') || '').replace(/^Bearer /i, ''), me = t && (await admin.auth.getUser(t)).data; if (!me || !me.user) return J({ error: 'login' }, 401);
    let k = await rpc('push_keys', { p: null, v: null }); if (!k.error && !k.pub) { const m = await newKeys(); k = await rpc('push_keys', { p: m.pub, v: m.priv }); } return k.pub ? J({ ok: true, key: k.pub }) : J({ error: 'busy' }, 500);
  }
  return J({ error: 'bad' }, 400);
});
