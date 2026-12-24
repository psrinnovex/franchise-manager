import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
// The same calculations as the app itself, taken from the live site when this service is published. Publish it again after changing them.
import * as C from 'https://pshr-franchise-manager.netlify.app/js/core.js';
import { handle } from './handler.js';
const opt = { auth: { persistSession: false, autoRefreshToken: false } }, env = (k: string) => Deno.env.get(k) || '', url = env('SUPABASE_URL');
const key = (now: string, old: string) => { try { const k = JSON.parse(env(now) || '{}'); if (k.default) return k.default; } catch { /* older projects */ } return env(old); };
const secret = key('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), open = key('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
Deno.serve((req: Request) => handle(req, createClient(url, secret, opt), createClient(url, open, opt), C));
