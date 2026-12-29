// Which changes go out on Netlify (online/publish.py). Run: node publish.test.mjs
import test from 'node:test'; import assert from 'node:assert'; import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process';
const ON = new URL('../online/', import.meta.url).pathname, NOW = Math.floor(Date.now() / 1000);
const ask = async (live, mine, env = {}) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pub-')); fs.mkdirSync(`${dir}/site`); fs.writeFileSync(`${dir}/site/files.json`, JSON.stringify(mine)); const srv = http.createServer((q, r) => { if (!live) r.writeHead(503); r.end(live ? JSON.stringify(live) : 'paused'); }); await new Promise(k => srv.listen(0, k));
  const code = await new Promise(k => spawn('python3', [`${ON}publish.py`, `http://127.0.0.1:${srv.address().port}`], { cwd: dir, env: { ...process.env, no_proxy: '*', CONTEXT: 'production', SAY: 'a change', ...env } }).on('close', k)); srv.close(); fs.rmSync(dir, { recursive: true }); return code !== 0; };
const A = { net: 'a', at: NOW - 3600 }, B = { net: 'a', at: NOW };
test('an ordinary change is left out: the phones take it from Cloudflare', async () => assert.equal(await ask(A, B), false));
test('a change that comes from Netlify only is published', async () => assert.equal(await ask(A, { ...B, net: 'b' }), true));
test('a live site from before this rule is published', async () => assert.equal(await ask({ at: NOW - 3600 }, B), true));
test('after three days it is published', async () => { assert.equal(await ask({ ...A, at: NOW - 3 * 86400 - 60 }, B), true); assert.equal(await ask({ ...A, at: NOW - 3 * 86400 + 600 }, B), false); });
test('[netlify] in the commit publishes', async () => assert.equal(await ask(A, B, { SAY: 'new gift page [netlify]' }), true));
test('when it cannot tell, it publishes', async () => assert.equal(await ask(null, B), true));
test('a preview of a branch is not touched by this rule', async () => assert.equal(await ask(A, B, { CONTEXT: 'deploy-preview' }), true));
test('net changes with the pages, the Android app and the helper, and not with a screen', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'net-')); for (const d of ['js', 'css', 'art', 'vendor']) fs.mkdirSync(`${dir}/${d}`); for (const f of ['index.html', 'staff.html', 'owner.html', 'config.js', 'vendor/supabase.js', 'js/a.js', 'css/a.css', 'store-staff.apk', '_headers']) fs.writeFileSync(`${dir}/${f}`, 'x');
  const net = () => { execFileSync('python3', [`${ON}files.py`, dir]); return JSON.parse(fs.readFileSync(`${dir}/files.json`)).net; }, one = net(); assert.equal(net(), one); fs.writeFileSync(`${dir}/js/a.js`, 'y'); assert.equal(net(), one); for (const f of ['staff.html', 'store-staff.apk', '_headers']) { const was = net(); fs.writeFileSync(`${dir}/${f}`, 'z'); assert.notEqual(net(), was); } fs.rmSync(dir, { recursive: true });
});
