import time, subprocess, json, re
import shot; from shot import *
U='http://127.0.0.1:8790/'; bad=0
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,x,flush=True)
def psql(q): return subprocess.run(['psql','-h','/tmp','-p','5544','-U','postgres','-Atc',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
def waitf(p,js,arg=None,timeout=15000):
    t=time.time()
    while time.time()-t<timeout/1000:
        try:
            if p.evaluate(js if js.startswith('x=>') else '()=>('+js+')',arg): return
        except Exception as e:
            if 'navigat' not in str(e) and 'null' not in str(e): raise
        time.sleep(.03)
    raise SystemExit('timed out: '+js)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    def phone(url):
        shot.URL=url; p=page(b); return p
    code=subprocess.run(['bash','ownerlink.sh'],capture_output=True,text=True).stdout.strip()
    o=phone(U+'#join='+code); o.wait_for_selector('#o-mail'); o.screenshot(path='t_setup.png'); ok('link removed from the address bar','join' not in o.url)
    o.fill('#o-mail','owner@test.in'); o.fill('#o-pass','a-long-password-1'); o.click('.mbtn'); o.wait_for_selector('text=Add your first store',timeout=15000); o.wait_for_timeout(600); o.screenshot(path='t_first.png'); ok('owner is in, no made-up stores',not re.search('Sample|Lake Road|Station Road',o.inner_text('body')) and o.locator('#nav').is_hidden())
    for h in ('staff','money','report','data','today'): o.evaluate(f"location.hash='{h}'"); o.wait_for_timeout(120); assert 'Add your first store' in o.inner_text('#view'),h
    ok('no made-up code on the site',o.evaluate("fetch('js/sample.js').then(r=>r.text()).then(t=>t.length<120)"))
    o.set_input_files('input[data-ch=bringin]','/tmp/copy.json'); o.wait_for_selector('#nav:not([hidden])',timeout=30000)
    t=time.time()
    while psql("select count(*) from shared where coll='feed' and not gone")!='81' and time.time()-t<30: time.sleep(.3)
    ok('saved copy is in, and all 81 staff records made by themselves',psql("select count(*) from shared where coll='feed'")=='81',f'{time.time()-t:.1f}s'); o.wait_for_timeout(800)
    ids=json.loads(o.evaluate("(async()=>{const m=await import('./js/data.js');const S=m.box.D.staff,f=(t,s,st,i=0)=>S.filter(x=>x.team===t&&x.shift===s&&x.storeId===st)[i];const a=f('packer','Morning','x1'),b=f('packer','Evening','x2',4);return JSON.stringify({a,b})})()"))
    A=ids['a']; B=ids['b']
    def person(s): o.evaluate("location.hash='staff'"); o.wait_for_timeout(200); o.click('[data-v=list]'); find(o,s["id"])
    def read(): x=o.inner_text('#dlg'); return re.search(r'FM\d{6}',x)[0],re.search(r'First password\s+(\w{8})',x)[1]
    def link(s): person(s); o.click('.row [data-do=invite]'); o.wait_for_selector('#dlg .lgn',timeout=8000); return read()
    L=link(A); o.wait_for_timeout(300); o.screenshot(path='t_link.png'); ok('Make login shows the Staff ID and first password',bool(L[0]),L[0])
    o.click('#dlg [data-do=copylogin]'); o.wait_for_selector('#toast:has-text("Login copied")'); c=o.evaluate('navigator.clipboard.readText()'); ok('Copy holds the name, ID, password and link',A['name'] in c and L[0] in c and L[1] in c and '/staff' in c,c.split('\n')[:2])
    o.click('#dlg [data-do=close]'); o.wait_for_selector('.row:has-text("not opened yet")'); o.reload(); o.wait_for_selector('#nav:not([hidden])',timeout=15000); person(A); o.wait_for_selector('[data-do=copypass]'); o.click('[data-do=copypass]'); o.wait_for_timeout(150); p1=o.evaluate('navigator.clipboard.readText()'); o.click('[data-do=copyid]'); o.wait_for_timeout(150); ok('the profile still copies the Staff ID and first password after the app was closed',(o.evaluate('navigator.clipboard.readText()'),p1)==L)
    seen=[]
    def staff(L,s,own='my-own-pass-7'):
        shot.URL='about:blank'; p=page(b); p.on('response',lambda r:seen.append(r.text()) if '/rest/v1/' in r.url and r.request.method!='OPTIONS' and r.status<300 else None); p.on('websocket',lambda w:w.on('framereceived',lambda f:seen.append(str(f)))); p.goto(U+'staff'); p.wait_for_selector('#o-id'); p.screenshot(path='t_join.png')
        p.fill('#o-id',L[0]); p.fill('#o-pass','WRONG234'); p.click('.mbtn'); waitf(p,"document.querySelector('#m-err').textContent.length>5"); ok('wrong password refused',True)
        p.fill('#o-id',L[0][2:].lower()); p.fill('#o-pass',L[1].lower()); p.click('.mbtn'); p.wait_for_selector('text=Choose your own password'); p.wait_for_timeout(300); p.screenshot(path='t_new.png'); ok('small letters and no FM still work; asked for own password',True)
        p.fill('#o-pass','12345678'); p.click('.mbtn'); waitf(p,"document.querySelector('#m-err').textContent.length>5"); ok('easy password refused',True); p.fill('#o-pass',own); p.click('.mbtn'); return p
    o.evaluate("location.hash='staff'"); s=staff(L,A); s.wait_for_selector('.mhero h1:has-text("₹")',timeout=15000); s.wait_for_timeout(500); s.screenshot(path='t_home.png'); ok('staff app opens on their own phone',True,s.inner_text('.mhero h1'))
    others=[x for x in json.load(open('/tmp/copy.json'))['staff'] if x['id']!=A['id']]; body='\n'.join(seen); leak=[x['id'] for x in others if x['id'] in body or x['phone'] in body]; ok('nothing about others reaches the phone',not leak,leak[:3]); ok('no salary list, profit or rent reaches it','"rent"' not in body and len(set(re.findall(r'"coll":"feed","id":"(.*?)"',body)))==1) 
    # live: message
    o.evaluate("location.hash='notices'"); o.click('[data-do=newnotice]'); o.fill('#f-title','Come at 5:30 tomorrow'); o.fill('#f-body','Truck comes early.'); o.locator('label:has(#f-urgent)').click(); t=time.time(); o.click('#dlg .btn.main'); s.wait_for_selector('text=Come at 5:30 tomorrow',timeout=10000); ok('message shows on the staff phone by itself',True,f'{time.time()-t:.2f}s'); s.wait_for_timeout(200); s.screenshot(path='t_live.png')
    # live: read count
    s.click('.mnav [data-v=msgs]'); s.click('.mmsg:has-text("Come at 5:30")'); s.click('[data-m=read]'); t=time.time(); o.wait_for_selector('text=1 of 81 read',timeout=10000); ok('read count goes up for the owner',True,f'{time.time()-t:.2f}s')
    # live: request -> approve
    s.click('.mnav [data-v=more]'); s.click('.mgrid [data-v=ask]'); s.click('.mchips button >> nth=0'); d=o.evaluate("(()=>{const x=new Date(Date.now()+3*864e5);return x.toISOString().slice(0,10)})()"); s.fill('#q-from',d); s.fill('#q-text','Family function'); s.click('[data-m=sendreq]'); o.evaluate("location.hash='requests'"); o.wait_for_selector('text=Family function',timeout=10000); ok('leave request reaches the owner',True); o.click('div:has(> p:has-text("Family function")) [data-v=yes]'); o.fill('#f-note','Fine'); t=time.time(); o.click('#dlg .btn.main'); s.wait_for_selector('.mreq:has-text("Family function") .good',timeout=10000); ok('approval shows on the staff phone',True,f'{time.time()-t:.2f}s'); s.screenshot(path='t_ask.png')
    # live: pay change
    s.click('.mnav [data-v=pay]'); s.click('.mbig .eye'); p0=s.inner_text('.mbig strong'); t=time.time(); o.evaluate(f"(async()=>{{const m=await import('./js/data.js');await m.put('advances','adv1',{{staffId:'{A['id']}',amount:1000,date:'2026-12-24',month:(await import('./js/core.js')).payMonth({{}},(await import('./js/ui.js')).today())}})}})()"); waitf(s,"x=>document.querySelector('.mbig strong').textContent!==x",arg=p0,timeout=10000); ok('salary updates on the staff phone',True,f"{p0} to {s.inner_text('.mbig strong')} in {time.time()-t:.2f}s")
    # letter
    s.click('.mnav [data-v=more]'); s.click('.mgrid button >> nth=0'); s.fill('#m-name',A['name']); s.locator('#m-pad').scroll_into_view_if_needed(); q=s.locator('#m-pad').bounding_box(); s.mouse.move(q['x']+30,q['y']+70); s.mouse.down(); [s.mouse.move(q['x']+30+i*12,q['y']+(40 if i%2 else 80)) for i in range(14)]; s.mouse.up(); s.locator('.mtick').click(); s.click('[data-m=accept]'); s.wait_for_selector('.mok',timeout=10000); s.wait_for_timeout(300); s.screenshot(path='t_signed.png'); ok('staff signs the offer letter',psql("select count(*) from shared where data->>'kind'='letter' and staff_id='%s'"%A['id'])=='1')
    o.evaluate("location.hash='letters'"); o.wait_for_timeout(300); o.fill("#lfind",A["name"]); o.wait_for_timeout(450); o.click(f'[data-id="{A["id"]}"]'); o.wait_for_selector('text=Accepted in the app',timeout=8000)
    with o.expect_download() as dl: o.click('[data-do=wordletter]')
    dl.value.save_as('/tmp/letter.docx'); ok('signed Word letter downloads',True,dl.value.suggested_filename)
    # rules
    o.evaluate("location.hash='policy'"); o.click('[data-do=addrule]'); o.fill('#f-title','Lock the back door'); o.fill('#f-text','Last person out locks it.'); o.click('#dlg .btn.main'); o.wait_for_selector('text=Lock the back door'); s.click('.mnav [data-v=home]'); ok('draft rule not visible to staff', 'Lock the back' not in s.evaluate("JSON.stringify(document.body.innerText)")); draft='\n'.join(seen); ok('draft rules are not sent to phones','Lock the back door' not in draft)
    o.click('[data-do=publishrules]'); o.click('#dlg .btn.main'); s.wait_for_selector('.mdo:has-text("rules")',timeout=10000); s.click('.mdo:has-text("rules")'); s.wait_for_selector('text=Lock the back door'); s.click('[data-m=agree]'); s.wait_for_selector('.mok'); o.wait_for_selector('text=1 of 81 staff have agreed',timeout=10000); ok('new rules sent, staff agree, owner sees the count',True)
    # offline
    s.evaluate("fetch('/__down?1')"); s.wait_for_timeout(1200); s.click('.mnav [data-v=more]'); s.click('.mgrid [data-v=ask]'); s.click('.mchips button >> nth=3'); s.fill('#q-text','Need a new trolley'); s.click('[data-m=sendreq]'); s.wait_for_selector('#toast.bad:not([hidden])',timeout=15000); ok('no internet: says so and keeps what was typed',s.input_value('#q-text')=='Need a new trolley',s.inner_text('#toast')); s.wait_for_timeout(300); s.screenshot(path='t_off.png')
    s.evaluate("fetch('/__down?0')"); s.wait_for_timeout(500); s.click('[data-m=sendreq]'); s.wait_for_selector('.mreq:has-text("Need a new trolley")',timeout=20000); ok('back online: it sends',True)
    # second owner phone
    o2=phone(U); o2.click('#o-in'); o2.fill('#o-mail','owner@test.in'); o2.fill('#o-pass','wrong-password'); o2.click('.mbtn'); waitf(o2,"/not right/.test(document.querySelector('#m-err').textContent)"); o2.fill('#o-pass','a-long-password-1'); o2.click('.mbtn'); o2.wait_for_selector('.bins,.bin',timeout=15000); ok('owner logs in on a second phone',True)
    n0=psql("select max(at) from shared where coll='feed'"); time.sleep(5); ok('two owner phones do not fight',psql("select max(at) from shared where coll='feed'")==n0)
    s.reload(); s.wait_for_selector('.mnav [data-v=home]',timeout=10000); s.click('.mnav [data-v=home]'); s.wait_for_selector('.mhero h1',timeout=10000); ok('stays logged in after closing',True)
    # owner makes a new password: old phone goes out
    o.reload(); o.wait_for_selector('#nav:not([hidden])',timeout=15000); q=s; person(A); o.wait_for_selector('.row:has-text("using the app since")',timeout=8000); ok('after they log in, the password cannot be shown again',o.locator('[data-do=copypass]').count()==0 and L[1] not in o.inner_text('body'))
    o.click('.row [data-do=invite]'); o.click('#dlg .btn.main'); o.wait_for_selector('#dlg .lgn',timeout=8000); M=read(); ok('new password made, same Staff ID',M[0]==L[0] and M[1]!=L[1]); o.click('#dlg [data-do=close]')
    ok('old phone gets nothing more at once',psql("select must_change from members where login_id='%s'"%L[0])=='t'); q.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); q.wait_for_selector('#o-id',timeout=15000); ok('old phone is logged out',True)
    q.fill('#o-id',L[0]); q.fill('#o-pass','my-own-pass-7'); q.click('.mbtn'); waitf(q,"document.querySelector('#m-err').textContent.length>5"); ok('old password is dead',True); q.fill('#o-pass',M[1]); q.click('.mbtn'); q.wait_for_selector('text=Choose your own password'); q.fill('#o-pass','fourth-pass-10'); q.click('.mbtn'); q.wait_for_selector('.mhero h1',timeout=15000); ok('new password works',True)
    # adding people makes their logins at once
    o.evaluate("location.hash='staff'"); o.wait_for_timeout(200); o.click('[data-v=list]'); o.click('[data-do=addstaff]'); o.fill('#f-name','Suresh Babu'); ok('no email box any more',o.locator('#f-email').count()==0); o.click('#dlg .btn.main'); o.wait_for_selector('#dlg .lgn',timeout=8000); ok('adding one person shows their login','Suresh Babu' in o.inner_text('#dlg')); o.click('#dlg [data-do=close]')
    o.click('[data-do=bulk]'); o.click('[data-do=mpaste]'); o.fill('#f-text','Asha Rani, packer, Morning, 16000, 98450 11111\nImran Khan, putaway, Evening, 15500, 98450 22222\nMeena Devi, packer, Morning, 15000'); o.click('#dlg .btn.main'); o.wait_for_timeout(500); o.click('[data-do=msave]'); o.wait_for_selector('#dlg [data-do=copyall]',timeout=15000); x=o.inner_text('#dlg'); o.wait_for_timeout(300); o.screenshot(path='t_many.png'); o.click('#dlg [data-do=copyall]'); c=o.evaluate('navigator.clipboard.readText()'); I=re.findall(r'FM\d{6}',x); ok('adding a list shows and copies every login',len(set(I))==3 and all(i in c for i in I) and all(n in c for n in ('Asha Rani','Imran Khan','Meena Devi')))
    o.click('#dlg [data-do=copylogin] >> nth=1'); c=o.evaluate('navigator.clipboard.readText()'); ok('one Copy holds one person only',len(re.findall(r'FM\d{6}',c))==1); o.click('#dlg [data-do=close]'); o.evaluate("location.hash='apps'"); o.wait_for_timeout(400); o.screenshot(path='t_apps.png'); ok('Staff app page offers the new logins again','4 new logins to give out' in o.inner_text('body') and o.locator('[data-do=makeall]').count()==1)
    o.evaluate("fetch('/__down?1')"); o.wait_for_timeout(300); o.click('[data-do=makeall]'); o.click('#dlg .btn.main'); o.wait_for_selector('#toast.bad:not([hidden])',timeout=15000); ok('no internet: says so, makes nothing','No internet' in o.inner_text('#toast'),o.inner_text('#toast')); o.evaluate("fetch('/__down?0')"); o.wait_for_timeout(2500)
    # stop login
    person(A); o.click('[data-do=endlogin]'); o.click('#dlg .btn.main'); o.wait_for_selector('.row:has-text("No login yet")',timeout=8000); q.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); q.wait_for_selector('#o-id',timeout=15000); ok('stopped login: the phone is logged out',True)
    q.fill('#o-id',L[0]); q.fill('#o-pass','fourth-pass-10'); q.click('.mbtn'); q.wait_for_timeout(1200); ok('stopped login stays out',q.locator('.mhero h1:has-text("₹")').count()==0 and q.locator('.mnav').count()==0)
    for n,p in (('owner',o),('staff',q),('owner 2',o2)): e=[x for x in p.errs if 'ERR_' not in x and 'status of 4' not in x and 'status of 502' not in x and 'WebSocket' not in x and 'frame-ancestors' not in x]; ok(f'no errors on {n} phone',not e,e[:3])
    b.close()
print(f'{bad} FAILED' if bad else 'ALL PASS')
