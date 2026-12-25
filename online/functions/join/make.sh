#!/bin/bash
# Makes the files of the Supabase function "join": publish/index.ts, publish/core.js (one line of code) and publish/link.js.
# online/build.sh puts core.js on the site as service/core-<fingerprint>.js. In Supabase, core.js has only the line of link.js: Supabase takes the code from the site once, when it is deployed.
# The service logs the fingerprint of core.js when it starts, whole and in pieces of 400 letters. They must be the ones that this prints.
# "code" is the fingerprint of the rest: run publish/index.ts with Deno here and compare.
set -e; cd "$(dirname "$0")"; ES=${ESBUILD:-/home/claude/test/node_modules/.bin/esbuild}; mkdir -p publish
"$ES" core-part.js --bundle --format=esm --minify --charset=utf8 --target=es2022 --outfile=/tmp/core.min.js --log-level=warning
python3 - <<'PY'
import re, hashlib
s = open('/tmp/core.min.js').read().strip(); m = re.search(r'export\{([^}]*)\};?$', s)
names = ','.join((lambda a: f'{a[-1]}:{a[0]}' if len(a) > 1 else a[0])(x.strip().split(' as ')) for x in m[1].split(','))
body = s[:m.start()]; assert '\n' not in body
fn = 'function core(){' + body + 'return{' + names + '}}'
open('publish/core.js', 'w').write('export ' + fn + '\n')
h = open('handler.js').read(); i = open('index.ts').read(); out = [l for l in i.split('\n') if l.startswith(('import', 'setTimeout')) and './handler' not in l]
rest = [l for l in i.split('\n') if not l.startswith(('import', 'setTimeout'))]
open('publish/index.ts', 'w').write('\n'.join(out) + '\n' + h.replace('export async function', 'async function') + '\n'.join(rest))
fp = hashlib.sha256(fn.encode()).hexdigest()[:12]
open('publish/link.js', 'w').write(f"export {{ core }} from 'https://pshr-franchise-manager.netlify.app/service/core-{fp}.js';\n")
print('parts', len(fn), ' '.join(hashlib.sha256(fn[i:i+400].encode()).hexdigest()[:4] for i in range(0, len(fn), 400)))
print('core', hashlib.sha256(fn.encode()).hexdigest()[:12], len(fn), 'characters')
PY
