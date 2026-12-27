# The alerts screens in both apps, in a real Chrome: turning on, an alert that arrives, the tap that opens the right screen. Run after new2.py.
# Chrome here cannot reach a push service, so the page gets a stand-in address of a phone. The rest is real: service worker, locking, unlocking, notification, tap.
import json, subprocess, os, re, threading, http.server, time
import shot; from shot import *
U='http://127.0.0.1:8790/'; bad=0; OUT='/tmp/alerts'; os.makedirs(OUT,exist_ok=True); st=json.load(open('/tmp/new/state.json')); ids=st['ids']
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,'' if v else str(x)[:600],flush=True)
def psql(q): return subprocess.run(['psql','-h','/tmp','-p','5544','-U','postgres','-Atc',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
def snap(p,n,full=False): p.wait_for_timeout(420); p.screenshot(path=f'{OUT}/{n}.png',full_page=full)
box=[]
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def do_POST(self): box.append((self.path,self.rfile.read(int(self.headers['content-length'])))); self.send_response(201); self.end_headers()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H); threading.Thread(target=srv.serve_forever,daemon=True).start(); PORT=srv.server_port
psql(f"update private.push_conf set url='{U}functions/v1/alerts', hosts='^http://127\\.0\\.0\\.1:{PORT}/'; "); psql('delete from alerts'); psql('delete from private.push_subs')
FAKE="""(()=>{const N='%s',b=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');let s=null;
PushManager.prototype.getSubscription=async function(){return s};PushManager.prototype.subscribe=async function(o){if(!o.userVisibleOnly||o.applicationServerKey.length!==65)throw new Error('bad');const k=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']),a=crypto.getRandomValues(new Uint8Array(16));window.__phone={d:(await crypto.subtle.exportKey('jwk',k.privateKey)).d,p:b(await crypto.subtle.exportKey('raw',k.publicKey)),a:b(a)};const e='http://127.0.0.1:%d/push/'+N;s={endpoint:e,options:{applicationServerKey:null},unsubscribe:async()=>{s=null;return true},toJSON:()=>({endpoint:e,keys:{p256dh:window.__phone.p,auth:window.__phone.a}})};return s}})();"""
def opened(p,raw):   # another library unlocks it, with the secret that only this phone has
    k=p.evaluate('window.__phone'); js="import * as E from 'http_ece';import crypto from 'node:crypto';const ece=E.default||E,k=JSON.parse(process.argv[1]),ec=crypto.createECDH('prime256v1');ec.setPrivateKey(Buffer.from(k.d,'base64url'));process.stdout.write(ece.decrypt(Buffer.from(process.argv[2],'base64'),{version:'aes128gcm',privateKey:ec,authSecret:k.a}))"
    import base64; r=subprocess.run(['node','--input-type=module','-e',js,json.dumps(k),base64.b64encode(raw).decode()],capture_output=True,text=True,cwd='/home/claude/test'); return r.stdout or r.stderr
def arrive(p,n,ms=5000):   # waits for the alert at the stand-in, unlocks it and hands it to the service worker as Chrome does
    t=time.time()
    while time.time()-t<ms/1000 and not [x for x in box if x[0].endswith('/'+n)]: p.wait_for_timeout(40)
    L=[x for x in box if x[0].endswith('/'+n)]
    if not L: return None
    for x in L: box.remove(x)
    m=opened(p,L[-1][1]); c=p.context.new_cdp_session(p); reg=[]; c.on('ServiceWorker.workerRegistrationUpdated',lambda e:reg.extend(e['registrations'])); c.send('ServiceWorker.enable'); p.wait_for_timeout(300)
    r=[x for x in reg if x['scopeURL'].endswith('/staff' if n!='o' else '/owner')]; c.send('ServiceWorker.deliverPushMessage',{'origin':U.rstrip('/'),'registrationId':r[-1]['registrationId'],'data':m}); p.wait_for_timeout(500); return json.loads(m)
SHOWN="async s=>{const r=await navigator.serviceWorker.getRegistration(s);return (await r.getNotifications()).map(n=>({t:n.title,b:n.body,tag:n.tag,silent:n.silent,icon:n.icon,badge:n.badge,go:n.data&&n.data.go}))}"
# The tap itself, inside the service worker.
def tap(p,scope):
    sw=[w for w in p.context.service_workers if w.url.endswith('/sw.js')]
    return [w.evaluate("async()=>{const L=await self.registration.getNotifications();if(!L.length)return 0;const n=L[L.length-1],e=new Event('notificationclick');let w=[];e.waitUntil=x=>w.push(x);Object.defineProperty(e,'notification',{value:n});self.dispatchEvent(e);await Promise.all(w).catch(()=>{});return 1}") for w in sw]
def ready(p): p.context.grant_permissions(['notifications'],origin=U.rstrip('/'))
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    # as if the new Android apps are on the site already
    NEWAPK="Object.defineProperty(window,'FM',{get(){return this.__fm},set(v){this.__fm={...v,apk:2,ownerapk:2,tell:1}}});"
    def login(path,user,pw1,name,dark=False,seen='.mhero h1',init=''):
        shot.URL=U+path; p=page(b,dark=dark,init=FAKE%(name,PORT)+NEWAPK+init); p.wait_for_selector('#o-pass'); p.fill('#o-id' if path=='staff' else '#o-mail',user); p.fill('#o-pass',pw1); p.click('.mbtn'); p.wait_for_selector(seen,timeout=20000); p.wait_for_timeout(1200); return p
    ID=lambda k:psql(f"select login_id from members where staff_id='{ids[k]['id']}'")
    # ---- staff ----
    s=login('staff',ID('p'),'packer-pass-11','p'); ready(s); s.wait_for_timeout(200); s.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); s.wait_for_timeout(500)
    ok('the staff home offers alerts',s.is_visible('.alm') and 'Turn on alerts' in s.inner_text('.alm'),s.inner_text('#me')[:300]); s.evaluate("document.querySelector('.alm').scrollIntoView({block:'center'})"); snap(s,'s1_home')
    s.click('.alm [data-m=alon]'); s.wait_for_timeout(1500); ok('one tap turns them on',not s.is_visible('.alm') and psql("select count(*) from private.push_subs where app='staff'")=='1',s.inner_text('#toast'))
    ok('the phone has its own helper for Store Staff',s.evaluate("navigator.serviceWorker.getRegistrations().then(L=>L.map(r=>new URL(r.scope).pathname).join())")=='/staff')
    s.click('.mnav [data-v=more]'); s.wait_for_timeout(300); s.click('.mgrid [data-v=alerts]'); s.wait_for_timeout(500); snap(s,'s2_alerts',True); t=s.inner_text('#me'); ok('the alerts page says so, and what comes','Alerts are on' in t and 'one hour before' in t and 'Reports and roster' not in t,t[:400])
    s.click('[data-m=altest]'); s.wait_for_timeout(150); ok('the page says it is waiting for the phone','Waiting' in s.inner_text('.altry')); m=arrive(s,'p'); ok('then that it reached the phone','It reached this phone' in s.inner_text('.altry'),s.inner_text('.altry')); snap(s,'s2b_came',True); N=s.evaluate(SHOWN,'/staff'); ok('a test alert shows on the phone',m and len(N)==1 and N[0]['t']=='Alerts are working' and N[0]['badge'].endswith('/badge-96.png'),(m,N)); s.evaluate("navigator.serviceWorker.getRegistration('/staff').then(async r=>(await r.getNotifications()).forEach(n=>n.close()))")
    s.click('input[data-al=pay]'); s.wait_for_timeout(500); ok('a choice is saved',psql("select off from private.alert_prefs where app='staff'")=='{pay}'); s.click('input[data-al=pay]'); s.wait_for_timeout(400)
    # ---- owner ----
    o=login('owner','owner@test.in','a-long-password-1','o',seen='#nav:not([hidden])'); ready(o); o.wait_for_timeout(300); o.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); o.wait_for_timeout(500); ok('Today offers alerts to the owner',o.is_visible('.alc') and 'Get alerts on this phone' in o.inner_text('.alc'),o.inner_text('#view')[:300]); snap(o,'o1_today'); o.click('.alc [data-do=alon]'); o.wait_for_timeout(1500); ok('one tap turns them on',psql("select count(*) from private.push_subs where app='owner'")=='1' and not o.is_visible('.alc'),o.inner_text('#toast'))
    # a message from the owner to the staff phone, and the tap
    s.click('.mnav [data-v=score]'); s.wait_for_timeout(300); o.evaluate("async i=>{const t=await import('./js/team.js');await t.tell({staffId:i},'Come early tomorrow','Stock count at 5 am.',true)}",ids['p']['id']); m=arrive(s,'p'); N=s.evaluate(SHOWN,'/staff'); ok('the owner’s message shows as an alert',m and N and N[-1]['t']=='Come early tomorrow' and N[-1]['b']=='Stock count at 5 am.',(m,N)); tap(s,'/staff'); s.wait_for_timeout(900); ok('a tap opens that message',s.is_visible('.mart') and 'Come early tomorrow' in s.inner_text('.mart'),s.inner_text('#me')[:300]); snap(s,'s3_note'); s.click('[data-m=read]'); s.wait_for_timeout(700)
    # a question from the person, the owner's phone, and the tap
    s.evaluate("async()=>{const {me}=await import('./js/me.js');window.__t=await me.desk.open({kind:'ask',type:'shift',text:'Can I change to Evening?'})}"); m=arrive(o,'o'); N=o.evaluate(SHOWN,'/owner'); ok('the owner’s phone shows the question',m and N and N[-1]['t']=='Anjali Das asks' and N[-1]['icon'].endswith('/icon-192.png'),(m,N)); tap(o,'/owner'); o.wait_for_timeout(900); ok('a tap opens the conversation',o.evaluate("import('./js/ui.js').then(m=>m.ui.view+'|'+m.ui.ticket)")=='ticket|'+s.evaluate('window.__t'),o.evaluate("import('./js/ui.js').then(m=>m.ui.view)")); snap(o,'o2_ticket')
    # the list
    o.evaluate("async i=>{const {A}=await import('./js/ui.js')}",0); s.evaluate("async()=>{const {me}=await import('./js/me.js');await me.send('request','',{type:'leave',from:'2027-01-03',to:'2027-01-05',text:'Family function'})}"); arrive(o,'o'); psql("select private.alert(array[(select user_id from members where main)],'owner','due','lic','{\"t\":\"Fire NOC\",\"days\":7,\"st\":\"HSR Layout\"}','{\"v\":\"licences\"}','k1',true)"); psql("select private.alert(array[(select user_id from members where main)],'owner','rep','replate','{\"s\":\"Night\",\"date\":\"%s\",\"st\":\"HSR Layout\"}','{\"v\":\"report\",\"store\":\"x1\",\"date\":\"%s\",\"shift\":\"Night\"}','k2')"%(st['Y'],st['Y']))
    o.evaluate("import('./js/ui.js').then(m=>m.go('more',{},'tab'))"); o.wait_for_timeout(500); o.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); o.wait_for_timeout(700); ok('More has the alerts tile with a number',re.search(r'Alerts\s*\d+ new',o.inner_text('.tiles')),o.inner_text('.tiles')[:200]); snap(o,'o3_more'); o.click('.tiles [data-v=alerts]'); o.wait_for_timeout(500); snap(o,'o4_alerts',True); t=o.inner_text('#view'); ok('the list has them all, in words','Anjali Das asks for leave' in t and 'Fire NOC is due in 7 days' in t and 'Night report is missing' in t and 'Alerts are on for this phone' in t,t[:900])
    o.click('.alr:has-text("asks for leave")'); o.wait_for_timeout(600); ok('a line opens its screen',o.evaluate("import('./js/ui.js').then(m=>m.ui.view)")=='requests'); o.go_back(); o.wait_for_timeout(500); ok('Back returns to the list, and it is read',o.locator('.alr.old:has-text("asks for leave")').count()==1); o.click('.alr:has-text("Night report")'); o.wait_for_timeout(600); x=o.evaluate("import('./js/ui.js').then(m=>m.ui.view+'|'+m.ui.rep.date+'|'+m.ui.rep.shift)"); ok('a missing report opens the report of that day, also from an alert of one shift from before',x==f"report|{st['Y']}|*",x); o.evaluate("import('./js/ui.js').then(m=>m.go('alerts'))"); o.wait_for_timeout(400); o.click('[data-do=alall]'); o.wait_for_timeout(700); ok('all can be marked as read',psql("select count(*) from alerts where u=(select user_id from members where main) and read_at is null")=='0')
    # opened by a tap while the app was closed
    q=s.context.new_page(); q.errs=[]; q.on('pageerror',lambda e:q.errs.append(str(e))); q.goto(U+'staff#go='+__import__('urllib.parse').parse.quote('{"v":"ask"}')); q.wait_for_selector('.msub',timeout=15000); ok('a tap on a closed app opens it at the right screen',q.evaluate('location.hash')=='' and 'Ask' in q.inner_text('.msub h1') or q.is_visible('.v-ask'),q.inner_text('#me')[:200])
    for w in ('{"v":"<img src=x onerror=alert(1)>"}','{"v":"constructor"}','{"v":"logout"}','x','%E0%A4%A'):
        q.goto('about:blank'); q.goto(U+'staff#go='+(w if w.startswith('%') else __import__('urllib.parse').parse.quote(w))); q.wait_for_selector('.mhero h1',timeout=15000); q.wait_for_timeout(300)
    ok('a made-up address opens nothing and breaks nothing',not q.errs and q.is_visible('.mhero'),q.errs); q.close()
    # an old Android app, a blocked phone, an iPhone
    e=login('staff',ID('si'),'incharge-pass-1','si',init="Object.defineProperty(document,'referrer',{value:'android-app://com.pshrinnovex.franchisestaff/'});Object.defineProperty(navigator,'userAgentData',{value:{platform:'Android',getHighEntropyValues:async()=>({platformVersion:'14.0.0'})}});Object.defineProperty(Notification,'permission',{get:()=>'default'});"); ok('the old Android app is told to get the new one',e.locator('#upd[open]').count()==1 and 'Update your app' in e.inner_text('#upd') and 'Update your app' in e.inner_text('.alm'),e.inner_text('#me')[:300]); e.click('#upd button'); e.evaluate("document.querySelector('.alm').scrollIntoView({block:'center'})"); snap(e,'s4_old'); e.goto(U+'staff?v=2'); e.wait_for_selector('.mhero h1'); e.wait_for_timeout(1200); ok('the new one is known, also later',e.evaluate('location.search')=='' and 'Turn on alerts' in e.inner_text('.alm')); e.click('.alm [data-m=allater]'); e.wait_for_timeout(300); ok('Not now puts it away',not e.is_visible('.alm')); e.click('.mnav [data-v=more]'); e.wait_for_timeout(300); e.click('.mgrid [data-v=alerts]'); e.wait_for_timeout(400); ok('an incharge also chooses about reports','Reports and roster to send' in e.inner_text('#me')); 
    i=login('staff',ID('si'),'incharge-pass-1','si2',dark=True,init="Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'});"); i.evaluate("document.querySelector('.alm')&&document.querySelector('.alm').scrollIntoView({block:'center'})"); ok('an iPhone is told about the Home Screen','Home Screen' in i.inner_text('.alm')); snap(i,'s5_iphone')
    # languages
    for k,l in ((1,'hi'),(2,'kn'),(3,'te')):
        s.evaluate("l=>localStorage.setItem('staff-lang',l)",l); s.reload(); s.wait_for_selector('.mnav',timeout=15000); s.wait_for_timeout(900); s.click('.mnav [data-v=more]'); s.wait_for_timeout(300); s.click('.mgrid [data-v=alerts]'); s.wait_for_timeout(500); snap(s,f's6_{l}',True); w=s.evaluate('document.documentElement.scrollWidth-innerWidth'); ok(f'{l}: nothing is cut off',w<=0,w)
    s.wait_for_timeout(500); 
    # logging out
    psql('delete from private.push_out'); s.evaluate("import('./js/me.js').then(m=>m.me.logout())"); s.wait_for_selector('#o-id',timeout=15000); s.wait_for_timeout(500); ok('logging out turns them off on that phone',psql("select count(*) from private.push_subs s join members m on m.user_id=s.u where m.staff_id='%s'"%ids['p']['id'])=='0')
    for n,p in (('staff',s),('owner',o),('old',e),('iphone',i)): x=[y for y in p.errs if 'ERR_' not in y and 'WebSocket' not in y and 'frame-ancestors' not in y and 'Failed to load resource' not in y]; ok(f'no errors on the {n} phone',not x,x[:3])
    b.close()
print('ALL PASS' if not bad else f'{bad} FAILED')
