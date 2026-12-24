import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
// Every login is made here. Owners join from a one-time link and choose their own email and password.
// Staff get a Staff ID and a first password from the owner, and must choose their own password before anything opens.
// Passwords are never stored or logged here.
const J = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' } });
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const hash = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const pick = (n, abc) => [...crypto.getRandomValues(new Uint8Array(n))].map(x => abc[x % abc.length]).join('');
const mailbox = id => `${id.toLowerCase()}@id.pshr-franchise-manager.netlify.app`;   // only a name for the login; nothing is ever sent there
const weak = (p, id) => p.length < 8 || p.length > 72 || /^(.)\1+$/.test(p) || /^(12345678|87654321|password|qwertyui)/i.test(p) || p.toUpperCase().includes(id.slice(2));

async function handle(req, admin, visitor) {
  if (req.method === 'OPTIONS') return J({});
  if (req.method !== 'POST') return J({ error: 'method' }, 405);
  let b; try { const t = await req.text(); if (t.length > 2000) throw 0; b = JSON.parse(t); } catch { return J({ error: 'bad' }, 400); }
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
      return s.error ? J(s, 500) : J({ ok: true, id: p.login_id, password });
    }
    for (let i = 0; i < 5; i++) {
      const id = 'FM' + pick(6, '0123456789'), { data, error } = await admin.auth.admin.createUser({ email: mailbox(id), password, email_confirm: true });
      if (error && error.code === 'email_exists') continue;
      if (error) { console.error('createUser', error.code); break; }
      const s = await rpc('staff_save', { person: b.person, u: data.user.id, lid: id }); if (s.error) { await admin.auth.admin.deleteUser(data.user.id); return J(s, 500); }
      if (s.old) await admin.auth.admin.deleteUser(s.old).catch(() => {});
      return J({ ok: true, id, password });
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

  // An owner's one-time joining link.
  if (!/^[A-Za-z0-9_-]{32,64}$/.test(b.code || '')) return J({ error: 'old' }, 400);
  const h = await hash(b.code), l = await rpc('check_link', { h, digits: null });
  if (l.error) return J(l, l.error === 'busy' ? 500 : 403); if (l.role !== 'owner') return J({ error: 'old' }, 403);
  if (!b.email) return J({ role: 'owner' });
  const email = String(b.email).trim().toLowerCase(), password = String(b.password || '');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return J({ error: 'email' }, 400);
  if (password.length < 10) return J({ error: 'short' }, 400);
  const { data: made, error: e2 } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (e2) { console.error('createUser', e2.code); return J({ error: e2.code === 'email_exists' ? 'taken' : e2.code === 'weak_password' ? 'short' : 'busy' }, 400); }
  const f = await rpc('finish_link', { h, u: made.user.id });
  if (f.error) { await admin.auth.admin.deleteUser(made.user.id); return J(f, 403); }
  return enter(email, password);
}
const opt = { auth: { persistSession: false, autoRefreshToken: false } }, env = (k: string) => Deno.env.get(k) || '', url = env('SUPABASE_URL');
const key = (now: string, old: string) => { try { const k = JSON.parse(env(now) || '{}'); if (k.default) return k.default; } catch { /* older projects */ } return env(old); };
const secret = key('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), open = key('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
Deno.serve((req: Request) => handle(req, createClient(url, secret, opt), createClient(url, open, opt)));
