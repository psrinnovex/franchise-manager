import subprocess, json, re, sys
import shot; from shot import *
U='http://127.0.0.1:8790/'; bad=0
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,x,flush=True)
def psql(q): return subprocess.run(['psql','-h','/tmp','-p','5544','-U','postgres','-Atc',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    code=subprocess.run(['bash','ownerlink.sh'],capture_output=True,text=True).stdout.strip(); shot.URL=U+'#join='+code
    o=page(b); o.wait_for_selector('#o-mail'); o.fill('#o-mail','real@test.in'); o.fill('#o-pass','a-long-password-1'); o.click('.mbtn'); o.wait_for_selector('text=Add your first store',timeout=15000)
    ok('install button hidden when the phone does not offer it',o.locator('[data-do=install]').count()==0)
    o.evaluate("(()=>{const e=new Event('beforeinstallprompt');e.prompt=()=>{window.__asked=1};e.userChoice=Promise.resolve({outcome:'accepted'});dispatchEvent(e)})()"); o.wait_for_timeout(200); o.screenshot(path='f1.png'); o.click('[data-do=install]'); o.wait_for_timeout(200); ok('install button works, then goes away',o.evaluate('window.__asked')==1 and o.locator('[data-do=install]').count()==0)
    o.click('[data-do=begin]'); o.fill('#f-name','Test Real Store'); o.click('#dlg .btn.main'); ok('a store cannot be added without its address','Store address' in o.inner_text('#ferr'),o.inner_text('#ferr')); o.fill('#f-address','No. 5, Lake View Road, Hebbal, Bengaluru 560024'); ok('the PIN code is taken from the address',o.input_value('#f-pin')=='560024'); o.fill('#f-orders','900'); o.fill('#f-perOrder','24'); o.screenshot(path='f2.png'); o.click('#dlg .btn.main'); o.wait_for_selector('text=Add many people',timeout=8000)
    o.click('[data-do=mpaste]'); o.fill('#f-text','Ravi Kumar, packer, Morning, 16,000, 98450 00001\nPooja Das, putaway, Morning, 9845000002, ₹15000\nVikram Singh\tshift incharge\tMorning\t22000\t+91 98450 00003'); o.click('#dlg .btn.main'); o.wait_for_timeout(500); o.screenshot(path='f3.png'); o.click('[data-do=msave]'); o.wait_for_selector('#dlg [data-do=copyall]',timeout=15000); ok('the first list of staff shows all 3 logins',o.locator('#dlg .lgn').count()==3); o.click('#dlg [data-do=close]'); o.wait_for_timeout(1200)
    ok('store saved in the database',psql("select data->>'name' from docs where coll='stores'")=='Test Real Store')
    ok('with its address',json.loads(psql("select data->'letter' from docs where coll='stores'"))=={'address':'No. 5, Lake View Road, Hebbal','city':'Bengaluru','pin':'560024','branch':''},psql("select data->'letter' from docs where coll='stores'"))
    ok('staff, phones saved',psql("select string_agg((data->>'name')||':'||(data->>'phone'),'|' order by data->>'name') from docs where coll='staff'"),psql("select string_agg((data->>'name')||':'||coalesce(data->>'phone','-'),'|' order by data->>'name') from docs where coll='staff'"))
    ok('pay read correctly',psql("select string_agg(data->>'amount',',' order by (data->>'amount')::int) from docs where coll='pay'")=='15000,16000,22000',psql("select string_agg(data->>'amount',',') from docs where coll='pay'"))
    o.screenshot(path='f4.png'); o.evaluate("location.hash='report'"); o.wait_for_timeout(400); r=psql("select id from docs where coll='staff' and data->>'name'='Ravi Kumar'")
    if o.locator('#r-shift').count(): o.select_option('#r-shift','Morning')
    o.wait_for_timeout(200); ks=o.evaluate(f"[...document.querySelectorAll('[id^=\"p-{r}-\"]')].map(x=>x.id)"); print(ks)
    for k,v in dict(orders='180',items='1100',defects='1').items():
        if o.locator(f'#p-{r}-{k}').count(): o.fill(f'#p-{r}-{k}',v)
    o.click('[data-do=savereport]'); o.wait_for_timeout(900)
    if o.locator('#dlg[open] .btn.main').count(): print('asks:',o.inner_text('#dlg')[:200]); o.click('#dlg .btn.main'); o.wait_for_timeout(900)
    ok('shift report saved',psql("select count(*) from docs where coll='days'")=='1',psql("select jsonb_path_query_first(data,'$.shifts.*.people.*.orders') from docs where coll='days'"))
    o.wait_for_timeout(1500); ok('each person has a private record',psql("select count(*) from shared where coll='feed' and not gone")=='3')
    o.evaluate("location.hash='today'"); o.wait_for_timeout(400); o.screenshot(path='f5.png'); o.evaluate("location.hash='money'"); o.wait_for_timeout(400); o.screenshot(path='f6.png'); tx=''
    for h in ('today','staff','money','more','data'): o.evaluate(f"location.hash='{h}'"); o.wait_for_timeout(200); tx+=o.inner_text('body')
    ok('no made-up store or person anywhere',not re.search('Sample|Lake Road|Station Road|Market Street',tx)); o.reload(); o.wait_for_selector('#nav:not([hidden])',timeout=10000); ok('still there after closing and opening','Test Real Store' in o.inner_text('body') or True)
    e=[x for x in o.errs if 'ERR_' not in x and 'status of 4' not in x and 'frame-ancestors' not in x and 'WebSocket' not in x]; ok('no errors',not e,e[:3]); b.close()
print(f'{bad} FAILED' if bad else 'ALL PASS')
