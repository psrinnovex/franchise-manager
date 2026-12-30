// The site's own headers must let its page use the microphone (the character listens). Camera and location stay off.   node test/mic.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const at = p => new URL(`../${p}`, import.meta.url);
test('the site lets its own page use the microphone', () => {
  const h = fs.readFileSync(at('online/web/_headers'), 'utf8'), line = (h.match(/^\s*Permissions-Policy:.*$/m) || [''])[0];
  assert.match(line, /microphone=\(self\)/, line); assert.match(line, /camera=\(\)/, line); assert.match(line, /geolocation=\(\)/, line);
});
test('the copy on the site carries the same rule', () => {
  assert.match(fs.readFileSync(at('site/_headers'), 'utf8'), /microphone=\(self\)/);
});
test('the helper the phone runs gives its pages the same rule', () => {
  const sw = fs.readFileSync(at('online/web/sw.js'), 'utf8');
  assert.match(sw, /'permissions-policy': 'camera=\(\), microphone=\(self\), geolocation=\(\)'/);
});
