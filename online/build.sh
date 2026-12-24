#!/bin/bash
# build.sh <supabase url> <publishable key>: makes the folder that goes online.
set -e; cd "$(dirname "$0")"; rm -rf dist; mkdir -p dist; cp -r ../app/js ../app/css ../app/art ../app/vendor dist/; cp web/online.js web/cloud.js dist/js/; cp web/online.css dist/css/; cp web/icon-*.png dist/
echo "export * from '@supabase/supabase-js'" > ../test/sb-entry.js; (cd ../test && npx esbuild sb-entry.js --bundle --format=esm --minify --target=es2020 --outfile=../online/dist/vendor/supabase.js --log-level=error)
V=$(cat dist/js/*.js dist/css/*.css | sha256sum | cut -c1-12); sed "s/__V__/$V/" web/sw.js > dist/sw.js
python3 - "$1" "$2" <<'P'
import sys,json,re
s=open('../app/index.html').read(); u,k=sys.argv[1:3]; h=u.split('://')[1]
s=re.sub(r'<meta name="claude:search"[^>]*>\n','',s)
csp=f"default-src 'self'; script-src 'self'; connect-src 'self' {u} {'wss' if u.startswith('https') else 'ws'}://{h}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; base-uri 'none'; form-action 'self'; object-src 'none'"
s=s.replace('<link rel="preconnect"',f'<meta http-equiv="Content-Security-Policy" content="{csp}">\n<meta name="robots" content="noindex">\n<meta name="referrer" content="no-referrer">\n<meta name="theme-color" content="#4a16a5">\n<link rel="manifest" href="app.webmanifest">\n<link rel="apple-touch-icon" href="icon-192.png">\n<link rel="icon" href="icon-192.png">\n<link rel="preconnect"',1)
s=s.replace('<link rel="stylesheet" href="css/me.css">','<link rel="stylesheet" href="css/me.css">\n<link rel="stylesheet" href="css/online.css">').replace('<body>','<body class="staff">\n<div id="net" role="status" hidden></div>').replace('<script type="module" src="js/app.js"></script>','<script src="config.js"></script>\n<script type="module" src="js/online.js"></script>')
open('dist/index.html','w').write(s); open('dist/config.js','w').write('window.FM = '+json.dumps({'url':u,'key':k})+';\n')
json.dump({'name':'Franchise Manager','short_name':'Franchise','start_url':'./','display':'standalone','background_color':'#ffffff','theme_color':'#4a16a5','icons':[{'src':f'icon-{n}.png','sizes':f'{n}x{n}','type':'image/png','purpose':p} for n in (192,512) for p in ('any','maskable')]},open('dist/app.webmanifest','w'))
json.dump({'headers':[{'source':'/(.*)','headers':[{'key':'X-Content-Type-Options','value':'nosniff'},{'key':'X-Frame-Options','value':'DENY'},{'key':'Referrer-Policy','value':'no-referrer'},{'key':'Permissions-Policy','value':'camera=(), microphone=(), geolocation=()'}]},{'source':'/(js|css|vendor)/(.*)','headers':[{'key':'Cache-Control','value':'no-cache'}]}]},open('dist/vercel.json','w'),indent=1)
P
echo built $(du -sh dist | cut -f1)
