import time, subprocess, json, re, sys, os
import shot; from shot import *
U='http://127.0.0.1:8790/'; bad=0; OUT='/tmp/new'; os.makedirs(OUT,exist_ok=True)
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,'' if v else x,flush=True)
def psql(q): return subprocess.run(['psql','-h','/tmp','-p','5544','-U','postgres','-Atc',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
def snap(p,n,full=True): p.wait_for_timeout(350); p.screenshot(path=f'{OUT}/{n}.png',full_page=full)
def go(p,h): p.evaluate(f"location.hash='{h}'"); p.wait_for_timeout(250)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    code=subprocess.run(['bash','ownerlink.sh'],capture_output=True,text=True).stdout.strip()
    shot.URL=U+'owner#join='+code; o=page(b); o.wait_for_selector('#o-mail'); o.fill('#o-mail','owner@test.in'); o.fill('#o-pass','a-long-password-1'); o.click('.mbtn'); o.wait_for_selector('text=Add your first store',timeout=15000)
    o.wait_for_timeout(900); o.set_input_files('input[data-ch=bringin]','/tmp/copy.json'); o.wait_for_selector('#nav:not([hidden])',timeout=40000); time.sleep(3)
    Y=psql("select (now() at time zone 'Asia/Kolkata')::date - 1"); T=psql("select (now() at time zone 'Asia/Kolkata')::date")
    psql(f"update docs set data = data #- '{{shifts,Morning}}' where coll='days' and id='x1_{Y}'"); psql("update docs set data = data || '{\"closes\":\"01:00\"}' where coll='stores' and id='x1'"); o.reload(); shot.inside(o); o.wait_for_timeout(1500)
    snap(o,'o1_today'); 
    for h in ('compare','files','pays','prizes','details','check','more','rules','data','bulkup'): go(o,h); snap(o,'o_'+h)
    go(o,'day'); snap(o,'o_day'); o.evaluate("document.querySelector('.shc summary').click()"); snap(o,'o_day_open')
    go(o,'staff'); snap(o,'o_rank'); o.click('[data-do=kind][data-v=month]'); snap(o,'o_rank_month'); o.click('[data-do=stafftab][data-v=list]'); snap(o,'o_list',False)
    ids=json.loads(o.evaluate("(async()=>{const m=await import('./js/data.js');const S=m.box.D.staff,f=(t,s,st,i=0)=>S.filter(x=>x.team===t&&x.shift===s&&x.storeId===st)[i];return JSON.stringify({p:f('packer','Morning','x1'),q:f('packer','Morning','x1',1),si:f('si','Morning','x1'),m:f('other','Morning','x1'),n:f('packer','Night','x1')})})()"))
    # person page: salary, PAN and bank, manager
    def person(i): go(o,'staff'); o.evaluate("document.querySelector('[data-do=stafftab][data-v=list]').click()"); o.wait_for_timeout(150); find(o,i); o.wait_for_timeout(200)
    person(ids['p']['id']); snap(o,'o_person'); unfold(o,'pids'); o.click('[data-do=idsform]'); o.fill('#f-pan','ABCDE1234'); o.fill('#f-acct','001234567890'); o.fill('#f-acct2','001234567891'); o.click('#dlg .main'); ok('two different account numbers are refused','not the same' in o.inner_text('#ferr')); o.fill('#f-acct2','001234567890'); o.click('#dlg .main'); ok('wrong PAN is refused','PAN has' in o.inner_text('#ferr')); o.fill('#f-pan','abcde1234f'); o.fill('#f-aadhaar','1111 2222 3333'); o.fill('#f-holder','Ravi Kumar'); o.fill('#f-ifsc','sbin0001234'); o.fill('#f-bank','SBI, Kondapur'); snap(o,'o_idsform',False); o.click('#dlg .main'); o.wait_for_selector('text=Complete',timeout=8000); snap(o,'o_person2'); d=json.loads(psql(f"select data from docs where coll='ids' and id='{ids['p']['id']}'")); ok('only the last 4 Aadhaar digits are saved',d['aadhaar']=='3333' and '1111' not in json.dumps(d)); body=o.inner_text('#view'); ok('numbers are hidden until the eye is tapped','ABCDE1234F' not in body and '001234567890' not in body); o.click('.eye[data-id^=acct]'); ok('the eye shows it','001234567890' in o.inner_text('#view'))
    o.click('[data-do=payform]'); snap(o,'o_payform',False); o.fill('#f-amount','18500'); o.fill('#f-att','1500'); o.click('#dlg .main'); o.wait_for_timeout(700); pay=json.loads(psql(f"select data from docs where coll='pay' and id='{ids['p']['id']}'")); ok('own salary saved, old one kept for earlier days',pay['amount']==18500 and pay['att']==1500 and len(pay['hist'])==1,pay)
    def login(i):
        person(i); o.click('.row [data-do=invite]'); o.wait_for_selector('#dlg .lgn',timeout=8000); x=o.inner_text('#dlg'); r=(re.search(r'FM\d{6}',x)[0],re.search(r'First password\s+(\w{8})',x)[1]); o.click('#dlg [data-do=close]'); return r
    LP,LS,LM=login(ids['p']['id']),login(ids['si']['id']),login(ids['m']['id'])
    person(ids['m']['id']); unfold(o,'pjoin'); o.click('[data-do=boss]'); snap(o,'o_boss',False); o.select_option('#f-roll','us',force=True); o.click('#dlg .main'); o.wait_for_selector('text=Runs this store',timeout=8000); ok('a person can be made store manager',True)
    def phone(path,L,own,dark=False):
        shot.URL=U+path; p=page(b,dark=dark); p.wait_for_selector('#o-pass'); p.fill('#o-id' if path=='staff' else '#o-mail',L[0]); p.fill('#o-pass',L[1]); p.click('.mbtn'); p.wait_for_selector('text=Choose your own password',timeout=10000); p.fill('#o-pass',own); p.click('.mbtn'); return later(p)
    # The first login opens My details for what is still missing.
    def later(p):
        p.wait_for_selector('.v-details:visible, .mnav:visible',timeout=15000); p.wait_for_timeout(600)
        if p.locator('.v-details').count(): p.click('.mform [data-m=back]'); p.wait_for_timeout(300)
        return p
    s=phone('staff',LS,'incharge-pass-1'); s.wait_for_selector('.mact',timeout=15000); snap(s,'s1_home')
    k=phone('staff',LP,'packer-pass-11'); k.wait_for_selector('.mhero h1',timeout=15000); snap(k,'p1_home'); ok('salary is hidden on the home page','₹••' in k.inner_text('.mmoney')); k.click('.mmoney .eye'); ok('and shows with the eye',re.search(r'₹\d',k.inner_text('.mmoney')) is not None)
    k.click('.mnav [data-v=score]'); snap(k,'p2_score'); k.click('.mnav [data-v=pay]'); k.evaluate("document.querySelectorAll('.mdet').forEach(d=>d.open=true)"); snap(k,'p3_pay'); k.click('.mnav [data-v=more]'); snap(k,'p4_more'); k.click('.mgrid [data-v=ids]'); snap(k,'p5_ids'); ok('own bank details show, hidden first','7890' in k.inner_text('#me') and '001234567890' not in k.inner_text('#me')); k.click('.meye .eye'); ok('and open with the eye','001234567890' in k.inner_text('#me'))
    k.click('.msub button'); k.click('.mnav [data-v=home]'); k.click('.mstrip button >> nth=-1'); snap(k,'p6_day'); k.click('.msub button')
    s.click('.mact [data-v=compare]'); snap(s,'s2_cmp_day'); s.click('[data-m=ckind][data-v=week]'); snap(s,'s3_cmp_week'); s.click('[data-m=ckind][data-v=month]'); s.click('[data-m=cmetric][data-v=orders]'); snap(s,'s4_cmp_month'); s.click('.msub button'); s.click('.mact [data-v=crew]'); snap(s,'s5_crew'); s.evaluate("document.querySelector('.crew').open=true"); snap(s,'s5_crew_open'); s.click('.msub button'); s.click('.mact [data-v=checks]'); s.wait_for_selector('.mchk'); snap(s,'s6_checks')
    s.click('.mchk input[type=checkbox] >> nth=0'); s.wait_for_timeout(700); ok('checklist tick is saved with the name',ids['si']['name'] in psql(f"select data->'checks' from docs where id='x1_{T}'")); s.click('.msub button'); s.click('.mact [data-v=report]'); s.wait_for_selector('.mtab [data-m=repday]',timeout=8000); snap(s,'s7_report_today'); s.click('[data-m=repday] >> nth=1'); s.wait_for_selector('.mrow',timeout=8000); snap(s,'s8_report')
    s.click('[data-m=sendrep]'); s.wait_for_timeout(300); ok('no proof: it asks for one','photo or file' in s.inner_text('#m-err'),s.inner_text('#m-err'))
    print('errs o',o.errs[:4],'s',s.errs[:4],'k',k.errs[:4]); json.dump(dict(ids=ids,Y=Y,T=T,LM=LM),open('/tmp/new/state.json','w'))
    b.close()
print(f'{bad} FAILED' if bad else 'ALL PASS')
