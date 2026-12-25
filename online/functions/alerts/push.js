// Sends alerts to phones with the open Web Push standard: RFC 8291 (the message is locked so that only that phone can read it),
// RFC 8188 (how it is packed) and RFC 8292 (who sent it). Only what the browser and Deno already have is used.
const enc = s => new TextEncoder().encode(s), join = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
export const u8 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const EC = { name: 'ECDH', namedCurve: 'P-256' }, DSA = { name: 'ECDSA', namedCurve: 'P-256' };
const hmac = async (k, d) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', k, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), d));

// `fixed` is only for the test with the numbers of the standard.
export async function seal(text, p256dh, auth, fixed) {
  const ua = u8(p256dh), salt = fixed ? fixed.salt : crypto.getRandomValues(new Uint8Array(16)), me = fixed ? fixed.pair : await crypto.subtle.generateKey(EC, true, ['deriveBits']), as = new Uint8Array(await crypto.subtle.exportKey('raw', me.publicKey));
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', ua, EC, false, []) }, me.privateKey, 256));
  const ikm = await hmac(await hmac(u8(auth), secret), join(enc('WebPush: info\0'), ua, as, [1])), prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, enc('Content-Encoding: aes128gcm\0\x01'))).slice(0, 16), nonce = (await hmac(prk, enc('Content-Encoding: nonce\0\x01'))).slice(0, 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), join(enc(text), [2])));
  return join(salt, [0, 0, 16, 0, as.length], as, body);
}
// A new pair of sending keys. The service makes it once and the database keeps it.
export async function newKeys() { const k = await crypto.subtle.generateKey(DSA, true, ['sign', 'verify']); return { pub: b64(await crypto.subtle.exportKey('raw', k.publicKey)), priv: await crypto.subtle.exportKey('jwk', k.privateKey) }; }
const passes = new Map();
async function pass(origin, keys, from) {
  const had = passes.get(origin + keys.pub); if (had && had.till > Date.now() + 36e5) return had.t;
  const till = Date.now() + 12 * 36e5, head = `${b64(enc('{"typ":"JWT","alg":"ES256"}'))}.${b64(enc(JSON.stringify({ aud: origin, exp: Math.floor(till / 1000), sub: from })))}`;
  const key = await crypto.subtle.importKey('jwk', { ...keys.priv, key_ops: ['sign'] }, DSA, false, ['sign']), t = `${head}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc(head)))}`;
  passes.set(origin + keys.pub, { t, till }); return t;
}
// 'ok': the phone's push service took it. 'gone': that phone no longer has alerts on. 'later': try again.
export async function send(to, message, keys, { from, ttl = 172800, urgency = 'high' }) {
  try {
    const r = await fetch(to.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000), headers: { authorization: `vapid t=${await pass(new URL(to.endpoint).origin, keys, from)}, k=${keys.pub}`, 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(ttl), urgency }, body: await seal(JSON.stringify(message), to.p256dh, to.auth) });
    if (r.body) await r.body.cancel().catch(() => {}); if (r.ok) return 'ok'; if (r.status === 404 || r.status === 410) return 'gone'; console.error('push', r.status, new URL(to.endpoint).host); return 'later';
  } catch (e) { console.error('push', e && e.name); return 'later'; }
}
