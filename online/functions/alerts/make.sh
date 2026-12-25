#!/bin/bash
# Makes the one file to publish as the Supabase function "alerts": publish/index.ts. No line begins inside a sentence, because Supabase's editor puts spaces before each line.
# After publishing, open the service address: "words" there must be the same as the one this prints.
set -e; cd "$(dirname "$0")"; ES=${ESBUILD:-/home/claude/test/node_modules/.bin/esbuild}; mkdir -p publish
"$ES" index.js --bundle --format=esm --minify-identifiers --minify-syntax --charset=utf8 --target=es2022 --external:npm:* --outfile=publish/index.ts --log-level=warning
python3 - <<'P'
import re,hashlib
s=open('publish/index.ts').read(); s='\n'.join(l.strip() for l in s.split('\n') if l.strip() and not re.match(r'\s*//',l))+'\n'
assert not re.search(r'\\\n',s); open('publish/index.ts','w').write(s); print('alerts',len(s),'characters',s.count('\n'),'lines',hashlib.sha256(s.encode()).hexdigest()[:12])
P
