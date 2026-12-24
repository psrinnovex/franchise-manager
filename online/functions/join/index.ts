import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { handle } from './handler.js';
const opt = { auth: { persistSession: false, autoRefreshToken: false } }, env = (k: string) => Deno.env.get(k) || '', url = env('SUPABASE_URL');
const key = (now: string, old: string) => { try { const k = JSON.parse(env(now) || '{}'); if (k.default) return k.default; } catch { /* older projects */ } return env(old); };
const secret = key('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), open = key('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
const cfg = { key: env('RESEND_API_KEY'), from: env('MAIL_FROM'), site: 'https://pshr-franchise-manager.netlify.app', fetch, later: (p: Promise<unknown>) => (globalThis as any).EdgeRuntime?.waitUntil(p) };
Deno.serve((req: Request) => handle(req, createClient(url, secret, opt), createClient(url, open, opt), cfg));
