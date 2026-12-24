setTimeout(async () => { const s = core.toString(), a = []; for (let i = 0; i < s.length; i += 400) a.push((await hash(s.slice(i, i + 400))).slice(0, 4)); console.log('parts', s.length, a.join(' ')); }, 0);
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { core } from './core.js'; const C = core();
import { handle } from './handler.js';
const opt = { auth: { persistSession: false, autoRefreshToken: false } }, env = (k: string) => Deno.env.get(k) || '', url = env('SUPABASE_URL');
const key = (now: string, old: string) => { try { const k = JSON.parse(env(now) || '{}'); if (k.default) return k.default; } catch { /* older projects */ } return env(old); };
const secret = key('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), open = key('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
Deno.serve((req: Request) => handle(req, createClient(url, secret, opt), createClient(url, open, opt), C));
hash(core.toString()).then(h => console.log('core', h.slice(0, 12)));
