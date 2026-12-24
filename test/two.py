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
    def mails(q=''): return o.evaluate("fetch('/__mail"+q+"').then(r=>r.json())")
    def person(s): o.evaluate("location.hash='staff'"); o.wait_for_timeout(200); o.click('[data-v=list]'); o.click(f'[data-do=person][data-id="{s["id"]}"]')
    def link(s):
        n=len(mails()); person(s); o.click('.row [data-do=editstaff]'); o.fill('#f-email',f'{s["id"]}@mail.in'); o.click('#dlg .btn.main'); t=time.time()
        while len(mails())==n and time.time()-t<8: time.sleep(.1)
        m=mails()[-1]; assert m['to']==[f'{s["id"]}@mail.in'],m['to']; o.wait_for_selector('text=not opened yet',timeout=8000); o.screenshot(path='t_link.png'); return re.search(r'Staff ID: (FM\d{6})',m['text'])[1],re.search(r'First password: (\w{8})',m['text'])[1]
    L=link(A); ok('adding an email makes a Staff ID and emails it',bool(L[0]),L[0])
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
    s.click('.mnav [data-v=pay]'); p0=s.inner_text('.mbig strong'); t=time.time(); o.evaluate(f"(async()=>{{const m=await import('./js/data.js');await m.put('advances','adv1',{{staffId:'{A['id']}',amount:1000,date:'2026-12-24',month:'2026-12'}})}})()"); waitf(s,"x=>document.querySelector('.mbig strong').textContent!==x",arg=p0,timeout=10000); ok('salary updates on the staff phone',True,f"{p0} to {s.inner_text('.mbig strong')} in {time.time()-t:.2f}s")
    # letter
    s.click('.mnav [data-v=more]'); s.click('.mgrid button >> nth=0'); s.fill('#m-name',A['name']); s.locator('#m-pad').scroll_into_view_if_needed(); q=s.locator('#m-pad').bounding_box(); s.mouse.move(q['x']+30,q['y']+70); s.mouse.down(); [s.mouse.move(q['x']+30+i*12,q['y']+(40 if i%2 else 80)) for i in range(14)]; s.mouse.up(); s.locator('.mtick').click(); s.click('[data-m=accept]'); s.wait_for_selector('.mok',timeout=10000); s.wait_for_timeout(300); s.screenshot(path='t_signed.png'); ok('staff signs the offer letter',psql("select count(*) from shared where data->>'kind'='letter' and staff_id='%s'"%A['id'])=='1')
    o.evaluate("location.hash='letters'"); o.wait_for_timeout(300); o.click(f'[data-id="{A["id"]}"]'); o.wait_for_selector('text=Accepted in the app',timeout=8000)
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
    s.reload(); s.wait_for_selector('.mhero h1',timeout=10000); ok('stays logged in after closing',True)
    # forgot password
    shot.URL=U+'staff'; q=page(b); q.wait_for_selector('#o-forgot'); q.click('#o-forgot'); q.fill('#o-id','FM000001'); n=len(mails()); q.click('.mbtn'); q.wait_for_selector('text=an email is on its way'); a1=q.inner_text('body'); ok('unknown ID: same answer, no email',len(mails())==n)
    q.click('#o-back'); q.click('#o-forgot'); q.fill('#o-id',L[0]); q.click('.mbtn'); q.wait_for_selector('text=an email is on its way'); q.screenshot(path='t_forgot.png'); m=mails()[-1]; K=re.search(r'http\S+#reset=\w+',m['text'])[0]; ok('forgot password emails a button',len(mails())==n+1 and q.inner_text('body')==a1)
    q.click('#o-back'); q.click('#o-forgot'); q.fill('#o-id',L[0]); q.click('.mbtn'); q.wait_for_selector('text=an email is on its way'); ok('asking again at once sends nothing more',len(mails())==n+1)
    s.reload(); s.wait_for_selector('.mhero h1',timeout=10000); ok('old password still works until a new one is chosen',True)
    q.goto(K); q.wait_for_selector('text=Choose your own password'); q.fill('#o-pass','second-pass-8'); q.click('.mbtn'); q.wait_for_selector('.mhero h1',timeout=15000); ok('new password opens the app','reset' not in q.url)
    q2=page(b); q2.goto(K); q2.wait_for_selector('#o-pass'); q2.fill('#o-pass','third-pass-99'); q2.click('.mbtn'); q2.wait_for_selector('text=too old'); ok('the button works only once',True)
    # owner sends a new password: old phone goes out
    person(A); o.click('[data-do=invite]'); n=len(mails()); o.click('#dlg .btn.main'); t=time.time()
    while len(mails())==n and time.time()-t<8: time.sleep(.1)
    m=mails()[-1]; N=re.search(r'First password: (\w{8})',m['text'])[1]; ok('new password emailed, same Staff ID',L[0] in m['text']); o.wait_for_selector('text=not opened yet',timeout=8000)
    ok('old phone gets nothing more at once',psql("select must_change from members where login_id='%s'"%L[0])=='t'); q.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); q.wait_for_selector('#o-id',timeout=15000); ok('old phone is logged out',True)
    q.fill('#o-id',L[0]); q.fill('#o-pass','second-pass-8'); q.click('.mbtn'); waitf(q,"document.querySelector('#m-err').textContent.length>5"); ok('old password is dead',True); q.fill('#o-pass',N); q.click('.mbtn'); q.wait_for_selector('text=Choose your own password'); q.fill('#o-pass','fourth-pass-10'); q.click('.mbtn'); q.wait_for_selector('.mhero h1',timeout=15000); ok('new password works',True)
    # a failed email never locks anyone out, and the owner is told
    mails('?refuse=429,daily_quota_exceeded'); person(A); o.click('[data-do=invite]'); o.click('#dlg .btn.main'); o.wait_for_selector('.row:has-text("limit is used up")',timeout=8000); o.screenshot(path='t_fail.png'); q.reload(); q.wait_for_selector('.mhero h1',timeout=10000); ok('email refused: owner is told, staff can still log in',True); mails('?refuse=')
    # stop login
    person(A); o.click('[data-do=endlogin]'); o.click('#dlg .btn.main'); o.wait_for_selector('.row:has-text("No login yet")',timeout=8000); q.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); q.wait_for_selector('#o-id',timeout=15000); ok('stopped login: the phone is logged out',True)
    q.fill('#o-id',L[0]); q.fill('#o-pass','fourth-pass-10'); q.click('.mbtn'); q.wait_for_timeout(1200); ok('stopped login stays out',q.locator('.mhero h1:has-text("₹")').count()==0 and q.locator('.mnav').count()==0)
    for n,p in (('owner',o),('staff',q),('owner 2',o2)): e=[x for x in p.errs if 'ERR_' not in x and 'status of 4' not in x and 'status of 502' not in x and 'WebSocket' not in x and 'frame-ancestors' not in x]; ok(f'no errors on {n} phone',not e,e[:3])
    b.close()
print(f'{bad} FAILED' if bad else 'ALL PASS')
