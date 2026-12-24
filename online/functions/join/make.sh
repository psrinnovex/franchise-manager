#!/bin/bash
# Makes one-file.ts, the single file to publish as the Supabase function "join".
cd "$(dirname "$0")"; ES=${ESBUILD:-/home/claude/test/node_modules/.bin/esbuild}
"$ES" index.ts --bundle --format=esm --target=es2022 --charset=utf8 --external:npm:* --banner:js="// Made by make.sh from index.ts, handler.js and app/js/core.js. Change those, not this file." --outfile=one-file.ts --log-level=warning && wc -c one-file.ts
