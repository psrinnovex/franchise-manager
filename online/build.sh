#!/bin/bash
# build.sh <supabase url> <publishable key>: makes the folder that goes online.
set -e; cd "$(dirname "$0")"; rm -rf dist; mkdir -p dist; cp -r ../app/js ../app/css ../app/art ../app/voice ../app/vendor dist/; cp web/online.js web/cloud.js web/alerts.js web/bytes.js web/update.js web/get.js web/queue.js web/netbar.js dist/js/; echo "export const sample = () => { throw new Error('The online app has no examples'); };" > dist/js/sample.js; cp web/online.css dist/css/; cp web/icon-*.png web/staff-*.png web/badge-96.png web/_headers dist/; cp -r web/.well-known dist/; for a in staff owner; do [ ! -f web/store-$a.apk ] || cp web/store-$a.apk dist/; done
echo "export * from '@supabase/supabase-js'" > ../test/sb-entry.js; (cd ../test && npx esbuild sb-entry.js --bundle --format=esm --minify --target=es2020 --outfile=../online/dist/vendor/supabase.js --log-level=error)
python3 - "$1" "$2" <<'P'
import sys,json,re,hashlib
# The address of an icon changes when its picture changes. That is how a phone notices a new icon and offers it to everyone who has put the app on the phone from the site.
pic=lambda f: f+'?v='+hashlib.sha256(open('web/'+f,'rb').read()).hexdigest()[:8]
s=open('../app/index.html').read(); u,k=sys.argv[1:3]; h=u.split('://')[1]
s=re.sub(r'<meta name="claude:search"[^>]*>\n','',s)
csp=f"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self' {u} {'wss' if u.startswith('https') else 'ws'}://{h}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob: {u}; base-uri 'none'; form-action 'self'; object-src 'none'"
s=s.replace('<link rel="preconnect"',f'<meta http-equiv="Content-Security-Policy" content="{csp}">\n<meta name="robots" content="noindex">\n<meta name="referrer" content="no-referrer">\n<meta name="theme-color" content="#4a16a5">\n<link rel="manifest" href="app.webmanifest">\n<link rel="apple-touch-icon" href="icon-192.png">\n<link rel="icon" href="icon-192.png">\n<link rel="preconnect"',1)
s=s.replace('<link rel="stylesheet" href="css/me.css">','<link rel="stylesheet" href="css/me.css">\n<link rel="stylesheet" href="css/online.css">').replace('<body>','<body class="staff">\n<div id="net" role="status" hidden></div>').replace('<script type="module" src="js/app.js"></script>','<script src="config.js"></script>\n<script type="module" src="js/online.js"></script>')
open('dist/index.html','w').write(s)
# One page for each phone app. Same code, but its own name, icon, colour and login.
for kind,name,short,icon,col in (('owner','Store Owner','Store Owner','icon','#4a16a5'),('staff','Store Staff','Store Staff','staff','#3a128c')):
    t=s.replace('<html lang="en">',f'<html lang="en" data-app="{kind}">').replace('<title>Franchise Manager</title>',f'<title>{name}</title>').replace('app.webmanifest',f'{kind}.webmanifest').replace('icon-192.png',pic(f'{icon}-192.png')).replace('content="#4a16a5"',f'content="{col}"')
    assert t.count(f'data-app="{kind}"')==1 and name in t and f'{kind}.webmanifest' in t
    open(f'dist/{kind}.html','w').write(t)
    # The page that puts the app on the phone, with its new icon. Outside /owner and /staff, so that a link to it opens in Chrome and not in the app.
    g=t.replace('js/online.js','js/get.js').replace('<title>',f'<title>Get ',1); assert g.count('js/get.js')==1; open(f'dist/get-{kind}.html','w').write(g)
    json.dump({'id':f'/{kind}','name':name,'short_name':short,'start_url':f'/{kind}','scope':f'/{kind}','display':'standalone','background_color':col,'theme_color':col,'icons':[{'src':pic(f'{icon}-{n}.png'),'sizes':f'{n}x{n}','type':'image/png','purpose':p} for n in (192,512) for p in ('any','maskable')],'related_applications':[{'platform':'play','id':'com.pshrinnovex.franchise'+('manager' if kind=='owner' else 'staff')+'2'},{'platform':'play','id':'com.pshrinnovex.franchise'+('manager' if kind=='owner' else 'staff')}],'prefer_related_applications':False},open(f'dist/{kind}.webmanifest','w'))
open('dist/_redirects','w').write('/ /index.html 200\n'+''.join(f'/{p} /{p}.html 200\n' for p in ('owner','staff','get-owner','get-staff')))
# 2: an app that can show alerts under its own name. 1: the first one, which cannot.
import os,zipfile
def shell(f):
    if not os.path.exists(f): return 0
    m=zipfile.ZipFile(f).read('AndroidManifest.xml'); w='TRUSTED_WEB_ACTIVITY_SERVICE'; return 2 if w.encode() in m or w.encode('utf-16-le') in m else 1
# The version name inside an app, such as 3.0. Phones with an older one are told to update.
import struct
def ver(f):
    if not os.path.exists(f): return ''
    m=zipfile.ZipFile(f).read('AndroidManifest.xml'); L=lambda o: struct.unpack_from('<I',m,o)[0]; S=lambda o: struct.unpack_from('<H',m,o)[0]; P=8; n,utf8,at=L(P+8),L(P+16)&256,P+L(P+20)
    def text(i):
        o=at+L(P+S(P+2)+4*i)
        if utf8: o+=2 if m[o]&128 else 1; k=m[o]; o+=1; return m[o:o+k].decode()
        return m[o+2:o+2+2*S(o)].decode('utf-16-le')
    o=P+L(P+4)
    while o<len(m):
        if S(o)==0x102:
            e=o+16; first=e+S(e+8)
            for k in range(S(e+12)):
                x=first+k*S(e+10)
                if text(L(x+4))=='versionName': return text(L(x+16)) if m[x+15]==3 else str(L(x+16))
            break
        o+=L(o+4)
    raise SystemExit('no version in '+f)
# tell.txt: 1 shows "Update your app" to everyone on an older app, 0 shows it to nobody.
tell=int(open('web/tell.txt').read())
# icon.txt: 1 shows "Get the new icon" to the staff who are in the Android app file, 0 shows it to nobody. 0 when the app file has the same icon as the site.
icon=int(open('web/icon.txt').read())
open('dist/config.js','w').write('window.FM = '+json.dumps({'url':u,'key':k,**{n:v for n,v in (('tell',tell),('icon',icon),('apk',shell('dist/store-staff.apk')),('ownerapk',shell('dist/store-owner.apk')),('apkv',ver('dist/store-staff.apk')),('ownerapkv',ver('dist/store-owner.apk'))) if v}})+';\n')
json.dump({'name':'Franchise Manager','short_name':'Franchise','start_url':'./','display':'standalone','background_color':'#ffffff','theme_color':'#4a16a5','icons':[{'src':f'icon-{n}.png','sizes':f'{n}x{n}','type':'image/png','purpose':p} for n in (192,512) for p in ('any','maskable')]},open('dist/app.webmanifest','w'))
P
python3 files.py dist
echo built $(du -sh dist | cut -f1)
