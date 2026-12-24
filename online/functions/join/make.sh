#!/bin/bash
# Makes the two files to publish as the Supabase function "join": publish/index.ts and publish/core.js (one line of code).
# The service logs the fingerprint of core.js when it starts. It must be the one that this prints.
set -e; cd "$(dirname "$0")"; ES=${ESBUILD:-/home/claude/test/node_modules/.bin/esbuild}; mkdir -p publish
"$ES" core-part.js --bundle --format=esm --minify --target=es2022 --outfile=/tmp/core.min.js --log-level=warning
python3 - <<'PY'
import re, hashlib
s = open('/tmp/core.min.js').read().strip().replace('₹', '\\u20B9'); m = re.search(r'export\{([^}]*)\};?$', s)
names = ','.join((lambda a: f'{a[-1]}:{a[0]}' if len(a) > 1 else a[0])(x.strip().split(' as ')) for x in m[1].split(','))
body = s[:m.start()]; assert '\n' not in body and body.isascii()
fn = 'function core(){' + body + 'return{' + names + '}}'
open('publish/core.js', 'w').write('export ' + fn + '\n')
h = open('handler.js').read(); i = open('index.ts').read(); out = [l for l in i.split('\n') if l.startswith('import') and './handler' not in l]
rest = [l for l in i.split('\n') if not l.startswith('import')]
open('publish/index.ts', 'w').write('\n'.join(out) + '\n' + h.replace('export async function', 'async function') + '\n'.join(rest))
print('core', hashlib.sha256(fn.encode()).hexdigest()[:12], len(fn), 'characters')
PY
