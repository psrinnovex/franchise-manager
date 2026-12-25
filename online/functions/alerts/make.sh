#!/bin/bash
# Makes the one file to publish as the Supabase function "alerts": publish/index.ts. Lines stay short, so it can be put into Supabase's editor and compared.
set -e; cd "$(dirname "$0")"; ES=${ESBUILD:-/home/claude/test/node_modules/.bin/esbuild}; mkdir -p publish
"$ES" index.js --bundle --format=esm --minify --charset=utf8 --line-limit=400 --target=es2022 --external:npm:* --outfile=publish/index.ts --log-level=warning
python3 -c "import hashlib;s=open('publish/index.ts').read();print('alerts',len(s),'characters',hashlib.sha256(s.encode()).hexdigest()[:12])"
