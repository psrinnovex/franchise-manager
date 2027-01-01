// The owner's app builds every person's staff-app record itself (syncFeeds in data.js) from the collections it subscribes to.
// One of them missing from the list in online.js stops that at the first line, and the staff app keeps old numbers (a salary changed in the owner's app never reaches the phone).
// So every collection syncFeeds reads must be in the owner's list.
import fs from 'node:fs'; import assert from 'node:assert/strict';
const read = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const data = read('../app/js/data.js'), online = read('../online/web/online.js');
const arr = n => JSON.parse(data.match(new RegExp(`const ${n} = (\\[[^\\]]*\\])`))[1].replace(/'/g, '"'));
const m = online.match(/window\.STORE_DB = connect\(sb, \{ colls: boss \? (\[[^\]]*\]) : (\[[^\]]*\])/);
assert.ok(m, 'the owner’s collection list is in online.js');
const owner = JSON.parse(m[2].replace(/'/g, '"'));
const guard = data.match(/\[\.\.\.LISTS, \.\.\.PRIVATE, \.\.\.MAPS, 'policy', 'cfg', 'days'\]\.every/);
assert.ok(guard, 'syncFeeds waits for every collection of the lists, policy, settings and days');
const need = [...arr('LISTS'), ...arr('PRIVATE'), ...arr('MAPS'), 'policy', 'settings', 'days'];
const missing = need.filter(c => !owner.includes(c));
assert.deepEqual(missing, [], `the owner’s app does not subscribe to: ${missing.join(', ')}`);
console.log(`ok   the owner’s app subscribes to all ${need.length} collections the staff records are built from (${arr('MAPS').join(', ')})`);
