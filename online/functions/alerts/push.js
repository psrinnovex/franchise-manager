// Web Push, the free way every phone and browser brings alerts (RFC 8030, 8188, 8291 and 8292). Nothing to install and no account:
// the alert is locked with the phone's own key, so the company that carries it cannot read it.
const enc = new TextEncoder(), S = crypto.subtle, P256 = { name: 'ECDH', namedCurve: 'P-256' };
export const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const un64 = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...a) => { const out = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { out.set(x, i); i += x.length; } return out; };
const hkdf = async (salt, key, info, n) => new Uint8Array(await S.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await S.importKey('raw', key, 'HKDF', false, ['deriveBits']), n * 8));

// The keys of this app. Every phone is tied to them, so they are made once.
export async function makeKeys() { const k = await S.exportKey('jwk', (await S.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])).privateKey); return { pub: b64(join(new Uint8Array([4]), un64(k.x), un64(k.y))), priv: k.d }; }
// Locks one text for one phone. `fixed` is only for the test with the example of RFC 8291.
export async function lock(text, p256dh, auth, fixed = {}) {
  const phone = un64(p256dh), pair = fixed.pair || await S.generateKey(P256, true, ['deriveBits']), mine = new Uint8Array(await S.exportKey('raw', pair.publicKey)), salt = fixed.salt || crypto.getRandomValues(new Uint8Array(16));
  const shared = new Uint8Array(await S.deriveBits({ name: 'ECDH', public: await S.importKey('raw', phone, P256, false, []) }, pair.privateKey, 256));
  const ikm = await hkdf(un64(auth), shared, join(enc.encode('WebPush: info\0'), phone, mine), 32), key = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), iv = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, await S.importKey('raw', key, 'AES-GCM', false, ['encrypt']), join(enc.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, mine.length]), mine, body);
}
// The signature that shows who sends. One is good for 12 hours, for one company.
const passes = new Map();
export async function pass(endpoint, { pub, priv }, sub, now = Date.now()) {
  const aud = new URL(endpoint).origin, had = passes.get(aud + pub); if (had && had.until > now + 3600e3) return had.v;
  const p = un64(pub), key = await S.importKey('jwk', { kty: 'EC', crv: 'P-256', x: b64(p.slice(1, 33)), y: b64(p.slice(33)), d: priv }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), until = now + 12 * 3600e3;
  const t = `${b64(enc.encode('{"typ":"JWT","alg":"ES256"}'))}.${b64(enc.encode(JSON.stringify({ aud, exp: Math.floor(until / 1000), sub })))}`, v = `vapid t=${t}.${b64(await S.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(t)))}, k=${pub}`;
  if (passes.size > 50) passes.clear(); passes.set(aud + pub, { v, until }); return v;
}
export const topic = async s => b64(await S.digest('SHA-256', enc.encode(s))).slice(0, 32);
