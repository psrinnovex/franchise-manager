#!/bin/bash
# build.sh <supabase url> <publishable key>: makes the folder that goes online.
set -e; cd "$(dirname "$0")"; rm -rf dist; mkdir -p dist; cp -r ../app/js ../app/css ../app/art ../app/vendor dist/; cp web/online.js web/cloud.js dist/js/; echo "export const sample = () => { throw new Error('The online app has no examples'); };" > dist/js/sample.js; cp web/online.css dist/css/; cp web/icon-*.png web/staff-*.png web/_headers dist/; cp -r web/.well-known dist/; for a in owner staff; do [ ! -f web/store-$a.apk ] || cp web/store-$a.apk dist/; done
echo "export * from '@supabase/supabase-js'" > ../test/sb-entry.js; (cd ../test && npx esbuild sb-entry.js --bundle --format=esm --minify --target=es2020 --outfile=../online/dist/vendor/supabase.js --log-level=error)
V=$(cat dist/js/*.js dist/css/*.css | sha256sum | cut -c1-12); sed "s/__V__/$V/" web/sw.js > dist/sw.js
python3 - "$1" "$2" <<'P'
import sys,json,re,os,zipfile,struct
# The version number inside an APK. The apps offer it to phones that still have an older one.
def code(f):
    if not os.path.exists(f): return 0
    b=zipfile.ZipFile(f).read('AndroidManifest.xml'); i=8; key=-1
    while i<len(b):
        kind,head,size=struct.unpack_from('<HHI',b,i)
        if kind==0x0180: ids=struct.unpack_from(f'<{(size-8)//4}I',b,i+8); key=ids.index(0x0101021b)
        if kind==0x0102:
            at,each,n=struct.unpack_from('<HHH',b,i+24)
            for k in range(n):
                q=i+16+at+k*each
                if struct.unpack_from('<I',b,q+4)[0]==key: return struct.unpack_from('<I',b,q+16)[0]
        i+=size
    return 0
s=open('../app/index.html').read(); u,k=sys.argv[1:3]; h=u.split('://')[1]
s=re.sub(r'<meta name="claude:search"[^>]*>\n','',s)
csp=f"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self' {u} {'wss' if u.startswith('https') else 'ws'}://{h}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob: {u}; base-uri 'none'; form-action 'self'; object-src 'none'"
s=s.replace('<link rel="preconnect"',f'<meta http-equiv="Content-Security-Policy" content="{csp}">\n<meta name="robots" content="noindex">\n<meta name="referrer" content="no-referrer">\n<meta name="theme-color" content="#4a16a5">\n<link rel="manifest" href="app.webmanifest">\n<link rel="apple-touch-icon" href="icon-192.png">\n<link rel="icon" href="icon-192.png">\n<link rel="preconnect"',1)
s=s.replace('<link rel="stylesheet" href="css/me.css">','<link rel="stylesheet" href="css/me.css">\n<link rel="stylesheet" href="css/online.css">').replace('<body>','<body class="staff">\n<div id="net" role="status" hidden></div>').replace('<script type="module" src="js/app.js"></script>','<script src="config.js"></script>\n<script type="module" src="js/online.js"></script>')
open('dist/index.html','w').write(s)
# One page for each phone app. Same code, but its own name, icon, colour and login.
for kind,name,short,icon,col in (('owner','Store Owner','Store Owner','icon','#4a16a5'),('staff','Store Staff','Store Staff','staff','#097d70')):
    t=s.replace('<html lang="en">',f'<html lang="en" data-app="{kind}">').replace('<title>Franchise Manager</title>',f'<title>{name}</title>').replace('app.webmanifest',f'{kind}.webmanifest').replace('icon-192.png',f'{icon}-192.png').replace('content="#4a16a5"',f'content="{col}"')
    assert t.count(f'data-app="{kind}"')==1 and name in t and f'{kind}.webmanifest' in t
    open(f'dist/{kind}.html','w').write(t)
    json.dump({'id':f'/{kind}','name':name,'short_name':short,'start_url':f'/{kind}','scope':f'/{kind}','display':'standalone','background_color':col,'theme_color':col,'icons':[{'src':f'{icon}-{n}.png','sizes':f'{n}x{n}','type':'image/png','purpose':p} for n in (192,512) for p in ('any','maskable')]},open(f'dist/{kind}.webmanifest','w'))
open('dist/_redirects','w').write('/owner /owner.html 200\n/staff /staff.html 200\n')
open('dist/config.js','w').write('window.FM = '+json.dumps({'url':u,'key':k,**({'apk':1} if os.path.exists('dist/store-staff.apk') else {}),'now':{a:code(f'dist/store-{a}.apk') for a in ('owner','staff')}})+';\n')
json.dump({'name':'Franchise Manager','short_name':'Franchise','start_url':'./','display':'standalone','background_color':'#ffffff','theme_color':'#4a16a5','icons':[{'src':f'icon-{n}.png','sizes':f'{n}x{n}','type':'image/png','purpose':p} for n in (192,512) for p in ('any','maskable')]},open('dist/app.webmanifest','w'))
P
echo built $(du -sh dist | cut -f1)
