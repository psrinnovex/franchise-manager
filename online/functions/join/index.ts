import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import nodemailer from 'npm:nodemailer@11.1.0';
import { handle } from './handler.js';
const opt = { auth: { persistSession: false, autoRefreshToken: false } }, env = (k: string) => Deno.env.get(k) || '', url = env('SUPABASE_URL');
const key = (now: string, old: string) => { try { const k = JSON.parse(env(now) || '{}'); if (k.default) return k.default; } catch { /* older projects */ } return env(old); };
const secret = key('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), open = key('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
// Emails go out through one Gmail address, with a Google app password that is kept only in Supabase's secrets.
const box = env('GMAIL_ADDRESS').trim(), pass = env('GMAIL_APP_PASSWORD').replace(/\s/g, '');
const gmail = box && pass ? nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: box, pass }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000 }) : null;
const cfg = { post: gmail && ((m: any) => gmail.sendMail({ from: { name: 'Store Staff App', address: box }, ...m })), site: 'https://pshr-franchise-manager.netlify.app', later: (p: Promise<unknown>) => (globalThis as any).EdgeRuntime?.waitUntil(p) };
Deno.serve((req: Request) => handle(req, createClient(url, secret, opt), createClient(url, open, opt), cfg));
