import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import nodemailer from 'npm:nodemailer@11.1.0';
// Every login is made here. Owners join from a one-time link and choose their own email and password.
// Staff get a Staff ID and a first password by email, and must choose their own password before anything opens.
// Passwords are never stored or logged here, and never shown to the owner.
const J = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' } });
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const hash = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const pick = (n, abc) => [...crypto.getRandomValues(new Uint8Array(n))].map(x => abc[x % abc.length]).join('');
const mailbox = id => `${id.toLowerCase()}@id.pshr-franchise-manager.netlify.app`;   // only a name for the login; no mail ever goes there
const h5 = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const weak = (p, id) => p.length < 8 || p.length > 72 || /^(.)\1+$/.test(p) || /^(12345678|87654321|password|qwertyui)/i.test(p) || p.toUpperCase().includes(id.slice(2));

function letter(title, p, rows, button, link, small) {
  const text = `${title}\n\n${p}\n\n${rows.map(r => `${r[0]}: ${r[1]}`).join('\n')}\n\n${button}: ${link}\n\n${small}`;
  const html = `<div style="background:#f5f2f9;padding:24px 12px;font-family:Arial,sans-serif;color:#170f22"><div style="max-width:480px;margin:auto;background:#fff;border-radius:16px;overflow:hidden"><div style="background:#4a16a5;color:#fff;padding:22px 24px;font-size:22px;font-weight:bold">${h5(title)}</div><div style="padding:22px 24px;font-size:16px;line-height:1.5"><p style="margin:0 0 16px">${h5(p)}</p>${rows.map(r => `<p style="margin:0 0 12px"><span style="color:#5b5266;font-size:14px">${h5(r[0])}</span><br><b style="font-size:26px;font-family:Consolas,monospace;letter-spacing:2px">${h5(r[1])}</b></p>`).join('')}<p style="margin:22px 0"><a href="${h5(link)}" style="background:#4a16a5;color:#fff;text-decoration:none;padding:14px 24px;border-radius:10px;font-weight:bold;display:inline-block">${h5(button)}</a></p><p style="margin:0;color:#5b5266;font-size:14px;white-space:pre-line">${h5(small)}</p></div></div></div>`;
  return { text, html };
}
async function send(cfg, to, subject, body) {
  try { await cfg.post({ to: [to], subject, ...body }); return null; } catch (e) {
    const c = e.responseCode || 0; console.error('mail', e.code, c);   // never the text: it can hold the address
    return /5\.4\.5|limit exceeded/i.test(e.response || '') ? 'mail-full' : c < 500 ? 'mail-busy' : e.code === 'EAUTH' ? 'mail-setup' : e.code === 'EENVELOPE' ? 'mail-address' : 'mail-busy';
  }
}

async function handle(req, admin, visitor, cfg) {
  if (req.method === 'OPTIONS') return J({});
  if (req.method !== 'POST') return J({ error: 'method' }, 405);
  let b; try { const t = await req.text(); if (t.length > 2000) throw 0; b = JSON.parse(t); } catch { return J({ error: 'bad' }, 400); }
  const rpc = async (f, a) => { const { data, error } = await admin.rpc(f, a); if (error) { console.error(f, error.message); return { error: 'busy' }; } return data; };
  const user = async () => { const t = (req.headers.get('authorization') || '').replace(/^Bearer /i, ''); if (!t) return null; const { data } = await admin.auth.getUser(t); return data && data.user; };
  const enter = async (email, password) => { const { data: s, error } = await visitor.auth.signInWithPassword({ email, password }); if (error) { console.error('signIn', error.code); return J({ error: 'busy' }, 500); } return J({ ok: true, access_token: s.session.access_token, refresh_token: s.session.refresh_token }); };

  // The owner makes a login for one person, or sends a new password. It goes only to that person's own email.
  if (b.do === 'send') {
    const me = await user(); if (!me) return J({ error: 'owner' }, 401);
    if (!cfg.post) return J({ error: 'mail-setup' }, 503);
    const p = await rpc('staff_start', { maker: me.id, person: String(b.person || '') }); if (p.error) return J(p, 403);
    const password = pick(8, '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'), old = p.login_id && p.user_id; let id = p.login_id, u = p.user_id;
    if (!old) for (let i = 0; i < 5; i++) {
      id = 'FM' + pick(6, '0123456789'); const { data, error } = await admin.auth.admin.createUser({ email: mailbox(id), password, email_confirm: true });
      if (!error) { u = data.user.id; const s = await rpc('staff_save', { person: b.person, u, lid: id }); if (s.error) { await admin.auth.admin.deleteUser(u); return J(s, 500); } if (s.old) await admin.auth.admin.deleteUser(s.old).catch(() => {}); break; }
      if (error.code !== 'email_exists' || i === 4) { console.error('createUser', error.code); return J({ error: 'busy' }, 500); }
    }
    const why = await send(cfg, p.email, `${p.store ? p.store + ': your' : 'Your'} staff app login`, letter(`Hello ${p.name}`, `This is your login for the ${p.store || 'store'} staff app. It shows your score, salary, offer letter, messages and store rules.`, [['Staff ID', id], ['First password', password]], 'Open the staff app', `${cfg.site}/staff`,
      'The first password works for 7 days. The app will ask you to choose your own password.\nNever share your password with anyone, not even your shift incharge.\n\nऐप खोलें, अपना Staff ID और पासवर्ड डालें।\nಆ್ಯಪ್ ತೆರೆದು ನಿಮ್ಮ Staff ID ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ಹಾಕಿ.\nయాప్ తెరిచి మీ Staff ID, పాస్‌వర్డ్ ఇవ్వండి.'));
    if (!why && old) {   // the new password starts only once its email has gone, so nobody is locked out by a failed email
      const { error } = await admin.auth.admin.updateUserById(u, { password }), s = error ? { error: 'busy' } : await rpc('staff_save', { person: b.person, u, lid: id }); if (s.error) return J({ error: 'busy' }, 500);
    }
    await rpc('staff_mail', { person: b.person, what: 'new', addr: p.email, good: !why, why });
    return why ? J({ error: why, id }, 502) : J({ ok: true, id, to: p.email });
  }

  // "Forgot password". The answer is always the same, so nobody can find out which IDs exist.
  if (b.do === 'forgot') {
    const id = String(b.id || '').toUpperCase(); if (!/^FM\d{6}$/.test(id) || !cfg.post) return J({ ok: true });
    const job = (async () => {
      const code = pick(40, 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'), p = await rpc('staff_forgot', { lid: id, h: await hash(code) }); if (!p || p.error) return;
      const why = await send(cfg, p.email, 'Choose a new password for your staff app', letter(`Hello ${p.name}`, `Someone asked for a new password for your ${p.store || 'store'} staff app.`, [['Staff ID', id]], 'Choose a new password', `${cfg.site}/staff#reset=${code}`, 'This button works once, for 1 hour. If you did not ask for this, do nothing. Your old password still works.'));
      await rpc('staff_mail', { person: p.person, what: 'reset', addr: p.email, good: !why, why });
    })().catch(e => console.error('forgot', e.message));
    if (cfg.later) cfg.later(job); else await job;
    return J({ ok: true });
  }

  // The person chooses their own password: the first time, or from a "forgot password" email.
  if (b.do === 'password') {
    const password = String(b.password || ''); let m;
    if (b.code) { if (!/^[A-Za-z0-9]{40}$/.test(b.code)) return J({ error: 'old' }, 403); if (weak(password, 'FMxxxxxx')) return J({ error: 'short' }, 400); m = await rpc('staff_reset', { h: await hash(b.code) }); }
    else { const me = await user(); if (!me) return J({ error: 'old' }, 401); m = await rpc('staff_first', { u: me.id }); }
    if (m.error) return J(m, 403); if (!b.code && weak(password, m.login_id)) return J({ error: 'short' }, 400);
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
// Emails go out through one Gmail address, with a Google app password that is kept only in Supabase's secrets.
const box = env('GMAIL_ADDRESS').trim(), pass = env('GMAIL_APP_PASSWORD').replace(/\s/g, '');
const gmail = box && pass ? nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: box, pass }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000 }) : null;
const cfg = { post: gmail && ((m: any) => gmail.sendMail({ from: { name: 'Store Staff App', address: box }, ...m })), site: 'https://pshr-franchise-manager.netlify.app', later: (p: Promise<unknown>) => (globalThis as any).EdgeRuntime?.waitUntil(p) };
Deno.serve((req: Request) => handle(req, createClient(url, secret, opt), createClient(url, open, opt), cfg));
