# Mobile number, copy buttons and sending the staff app and login on WhatsApp, from each person's page. Run after new2.py.
import json, subprocess, os, re, time, urllib.parse
import shot; from shot import *
U='http://127.0.0.1:8790/'; bad=0; OUT='/tmp/new7'; os.makedirs(OUT,exist_ok=True); st=json.load(open('/tmp/new/state.json')); ids=st['ids']; CONF='/home/claude/online/dist/config.js'
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,'' if v else str(x)[:600],flush=True)
def psql(q): return subprocess.run(['psql','-h','/tmp','-p','5544','-U','postgres','-Atc',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
def snap(p,n,full=False): p.wait_for_timeout(420); p.screenshot(path=f'{OUT}/{n}.png',full_page=full)
def until(p,js,ms=12000):
    t=time.time()
    while time.time()-t<ms/1000:
        if p.evaluate('()=>!!('+js+')'): return True
        p.wait_for_timeout(60)
    return False
def conf(on): c=json.loads(open(CONF).read().split('=',1)[1].strip().rstrip(';')); c.pop('apk',0); c.update({'apk':1} if on else {}); open(CONF,'w').write('window.FM = '+json.dumps(c)+';\n')   # what build.sh writes when the app file is there
def go(p,h,ms=350): p.evaluate(f"location.hash='{h}'"); p.wait_for_timeout(ms)
def person(p,i): p.evaluate("async i=>{const m=await import('./js/ui.js');m.go('person',{person:i})}",i); p.wait_for_timeout(500)
def clip(p,sel): p.click(sel); p.wait_for_timeout(200); return p.evaluate('navigator.clipboard.readText()')
def wa(p,sel='#view [data-wa]'): h=p.get_attribute(sel,'href'); u=urllib.parse.urlparse(h); return u.netloc,u.path.strip('/'),urllib.parse.parse_qs(u.query)['text'][0]
def fits(p,sel='#view .acts .btn'): return p.evaluate('s=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent&&e.scrollWidth>e.clientWidth+1).map(e=>e.innerText)',sel)
def again(p): p.reload(); p.wait_for_selector('#nav:not([hidden])',timeout=20000); p.wait_for_timeout(1300)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    def login(mail,pw_,dark=False): shot.URL=U+'owner'; o=page(b,dark=dark); o.context.route('https://wa.me/**',lambda r:r.fulfill(body='whatsapp')); o.wait_for_selector('#o-mail'); o.fill('#o-mail',mail); o.fill('#o-pass',pw_); o.click('.mbtn'); o.wait_for_selector('#nav:not([hidden])',timeout=20000); o.wait_for_timeout(1200); return o
    conf(True)
    o=login('owner@test.in','a-long-password-1',dark=True); P,Q=psql("select string_agg(id,',') from (select d.id from docs d left join members m on m.staff_id=d.id where d.coll='staff' and not d.gone and d.data->>'storeId'='x1' and d.data->>'team'='packer' and m.staff_id is null order by d.id limit 2) x").split(',')
    psql(f"update docs set data=data-'phone' where coll='staff' and id in ('{P}','{Q}')"); again(o); person(o,P); nm=psql(f"select data->>'name' from docs where coll='staff' and id='{P}'"); snap(o,'a_none')
    t=o.inner_text('#view'); ok('with no number and no login, the page says so and offers both','Not added yet' in t and 'No login yet' in t and o.locator('[data-do=phoneform]').inner_text()=='Add number' and o.locator('#view [data-do=invite]').inner_text()=='Make login',t[:500])
    # one button asks for all that is missing
    o.click('#view [data-do=walogin]'); o.wait_for_selector('#f-phone'); o.fill('#f-phone','98450 123'); o.click('#dlg .btn.main'); o.wait_for_selector('#ferr:not([hidden])'); ok('a short number is refused','10-digit' in o.inner_text('#ferr')); snap(o,'b_phone'); o.fill('#f-phone','+919845012345'); o.click('#dlg .btn.main'); o.wait_for_selector('#dlg .lgn',timeout=15000); snap(o,'c_login')
    ok('the number is saved in one form',psql(f"select data->>'phone' from docs where coll='staff' and id='{P}'")=='98450 12345'); d=o.inner_text('#dlg'); I=re.search(r'FM\d{6}',d)[0]; W=re.search(r'First password\s+(\w{8})',d)[1]
    host,num,m=wa(o,'#dlg [data-wa]'); print('---\n'+m+'\n---'); ok('WhatsApp opens the chat of that number, with the app, the Staff ID and the first password',host=='wa.me' and num=='919845012345' and all(x in m for x in (nm,I,W,'/store-staff.apk','/staff','7 days')),(host,num,m))
    with o.context.expect_page() as pg: o.click('#dlg [data-wa]')
    pg.value.close(); ok('after opening it says Send again',until(o,"document.querySelector('#dlg [data-wa]').textContent.includes('Send again')")); o.click('#dlg [data-do=close]'); person(o,P); snap(o,'d_ready',True); t=o.inner_text('#view'); ok('the page shows the number, the Staff ID and a hidden first password','98450 12345' in t and I in t and W not in t and 'WhatsApp was opened' in t,t[:700])
    ok('copy the Staff ID',clip(o,'[data-do=copyid]')==I); ok('copy the first password',clip(o,'[data-do=copypass]')==W); ok('copy the whole message',clip(o,'#view [data-do=copylogin]')==m); o.click('.eye[data-id^="pw-"]'); o.wait_for_timeout(200); ok('the eye shows it',W in o.inner_text('#view'))
    again(o); person(o,P); ok('still there after the app was closed',clip(o,'[data-do=copypass]')==W); ok('the database never gets the first password',psql(f"select count(*) from docs where data::text like '%{W}%'")=='0' and psql(f"select count(*) from logs where d::text like '%{W}%'")=='0')
    # a second owner phone does not have it
    o2=login('owner@test.in','a-long-password-1'); person(o2,P); t=o2.inner_text('#view'); ok('another phone shows the Staff ID, and offers a new first password','Not on this phone' in t and I in t and o2.locator('[data-do=copypass]').count()==0,t[:600]); o2.click('#view [data-do=walogin]'); o2.wait_for_selector('#dlg [data-do=yes]'); ok('it says that the older one stops','stops working' in o2.inner_text('#dlg')); o2.click('#dlg [data-do=yes]'); o2.wait_for_selector('#dlg .lgn',timeout=15000); W2=re.search(r'First password\s+(\w{8})',o2.inner_text('#dlg'))[1]; again(o); person(o,P); ok('the first phone forgets the old password',o.locator('[data-do=copypass]').count()==0 and W2!=W,o.inner_text('#view')[:500])
    # change the number
    o.click('[data-do=phoneform]'); o.wait_for_selector('#f-phone'); ok('the form starts with the number that is there',o.input_value('#f-phone')=='98450 12345'); o.fill('#f-phone','9000012345'); o.click('#dlg .btn.main'); ok('a changed number shows at once',until(o,"document.querySelector('#view').innerText.includes('90000 12345')")); until(o2,"1"); again(o2); person(o2,P); ok('and WhatsApp goes to the new number',wa(o2)[1]=='919000012345',wa(o2)[1])
    # they log in: the first password is over
    shot.URL=U+'staff'; s=page(b); s.wait_for_selector('#o-id'); s.fill('#o-id',I); s.fill('#o-pass',W2); s.click('.mbtn'); s.wait_for_selector('text=Choose your own password',timeout=15000); s.fill('#o-pass','own-pass-word-3'); s.click('.mbtn'); s.wait_for_selector('.mhero h1',timeout=20000); again(o2); person(o2,P); t=o2.inner_text('#view'); snap(o2,'e_in',True); ok('every button label fits inside its button',not fits(o2),fits(o2)); m=wa(o2)[2]; ok('after they log in it is gone, from the page and from the phone',o2.locator('[data-do=copypass]').count()==0 and 'has chosen their own password' in t and W2 not in o2.evaluate('JSON.stringify(localStorage)'),t[:700]); ok('the app link can still be sent, without a password',W2 not in m and 'First password' not in m and I in m and 'the password you chose' in m,m)
    # many at once
    o.evaluate("async()=>{const u=await import('./js/ui.js');u.ui.store='x1'}"); go(o,'staff'); o.click('[data-v=list]'); o.click('[data-do=bulk]'); o.click('[data-do=mpaste]'); o.fill('#f-text','Packers\nWanda One, 98450 20001\nWanda Two'); o.click('#dlg .btn.main'); until(o,"document.querySelectorAll('.mp').length===2"); o.click('[data-do=msave]'); o.wait_for_selector('#dlg [data-do=copyall]',timeout=20000); snap(o,'f_many'); ok('a list: each one has its own WhatsApp button, or asks for the number',o.locator('#dlg [data-wa]').count()==1 and o.locator('#dlg [data-do=walogin]').count()==1); o.click('#dlg [data-do=walogin]'); o.wait_for_selector('#f-phone'); o.fill('#f-phone','9845020002'); o.click('#dlg .btn.main'); ok('then it goes back to the same list, ready',until(o,"document.querySelectorAll('#dlg [data-wa]').length===2"),o.inner_text('#dlg')); H=[wa(o,f'#dlg .lgn:nth-child({i}) [data-wa]') for i in (1,2)]; ok('each message is for its own person and number',H[0][1]=='919845020001' and 'Wanda One' in H[0][2] and H[1][1]=='919845020002' and 'Wanda Two' in H[1][2] and H[0][2]!=H[1][2]); o.click('#dlg [data-do=close]')
    # housekeeping: a number, no login. A manager: the same page.
    h=psql("select id from docs where coll='staff' and not gone and data->>'team' in ('house','guard') limit 1")
    if h: person(o,h); t=o.inner_text('#view'); ok('housekeeping has a number and no login','Mobile number' in t and 'Staff ID' not in t,t[:400])
    k=login(psql(f"select login_id from members where staff_id='{ids['m']['id']}'"),'manager-pass-1'); person(k,Q); snap(k,'g_manager',True); t=k.inner_text('#view'); ok('a manager can add the number and send the login too','Not added yet' in t and k.locator('#view [data-do=walogin]').count()==1 and 'Joining' not in t,t[:500]); person(k,ids['m']['id']); ok('but not make their own login',k.locator('#view [data-do=invite]').count()==0 and k.locator('#view [data-do=walogin]').count()==0,k.inner_text('#view')[:400])
    # no app file on the site: the message has the web link only
    conf(False); again(o); again(o); person(o,Q); o.click('#view [data-do=walogin]'); o.wait_for_selector('#f-phone'); o.fill('#f-phone','9845030003'); o.click('#dlg .btn.main'); o.wait_for_selector('#dlg .lgn',timeout=15000); m=wa(o,'#dlg [data-wa]')[2]; print('---\n'+m+'\n---'); ok('without the app file the message does not promise one','.apk' not in m and '/staff' in m)
    o.click('#dlg [data-do=close]'); go(o,'more',500); o.evaluate("async()=>{const m=await import('./js/data.js');m.box.cloud.logout()}"); o.wait_for_selector('#o-mail',timeout=15000); ok('logging out clears them from the phone','fm-logins' not in o.evaluate('Object.keys(localStorage).join()'))
    for n,p in (('owner',o),('second owner',o2),('staff',s),('manager',k)): e=[x for x in p.errs if 'ERR_' not in x and 'status of 4' not in x and 'WebSocket' not in x and 'frame-ancestors' not in x]; ok(f'no errors on the {n} phone',not e,e[:3])
    b.close()
print('ALL PASS' if not bad else f'{bad} FAILED')
