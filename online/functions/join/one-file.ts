import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
const opt = { auth: { persistSession: false, autoRefreshToken: false } }, url = Deno.env.get('SUPABASE_URL')!;
const key = (now: string, old: string) => { try { const k = JSON.parse(Deno.env.get(now) || '{}'); if (k.default) return k.default; } catch { /* older projects */ } return Deno.env.get(old)!; };
const secret = key('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), open = key('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
const J = (b: any, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' } });
const hex = (b: any) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function handle(req: Request, admin: any, visitor: any) {
if (req.method === 'OPTIONS') return J({});
if (req.method !== 'POST') return J({ error: 'method' }, 405);
let b: any; try { const t = await req.text(); if (t.length > 2000) throw 0; b = JSON.parse(t); } catch { return J({ error: 'bad' }, 400); }
if (!/^[A-Za-z0-9_-]{32,64}$/.test(b.code || '')) return J({ error: 'old' }, 400);
const h = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(b.code))), digits = /^\d{4}$/.test(b.digits || '') ? b.digits : null;
const { data: l, error } = await admin.rpc('check_link', { h, digits });
if (error) { console.error('check_link', error.message); return J({ error: 'busy' }, 500); }
if (l.error) return J(l, 403);
if (l.role === 'staff' && !digits) return J({ role: 'staff' });
let email = "", password = "";
if (l.role === 'owner') {
if (!b.email) return J({ role: 'owner' });
email = String(b.email).trim().toLowerCase(); password = String(b.password || '');
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return J({ error: 'email' }, 400);
if (password.length < 10) return J({ error: 'short' }, 400);
} else { email = `s-${crypto.randomUUID()}@staff.invalid`; password = hex(crypto.getRandomValues(new Uint8Array(32))); }
const { data: made, error: e2 } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
if (e2) { console.error('createUser', e2.code); return J({ error: e2.code === 'email_exists' ? 'taken' : e2.code === 'weak_password' ? 'short' : 'busy' }, 400); }
const { data: f, error: e3 } = await admin.rpc('finish_link', { h, u: made.user.id });
if (e3 || f.error) { await admin.auth.admin.deleteUser(made.user.id); return J(f || { error: 'busy' }, e3 ? 500 : 403); }
if (f.old) await admin.auth.admin.deleteUser(f.old).catch(() => {});
const { data: s, error: e4 } = await visitor.auth.signInWithPassword({ email, password });
if (e4) { console.error('signIn', e4.code); return J({ error: 'busy' }, 500); }
return J({ ok: true, access_token: s.session.access_token, refresh_token: s.session.refresh_token });
}
Deno.serve((req: Request) => handle(req, createClient(url, secret, opt), createClient(url, open, opt)));
