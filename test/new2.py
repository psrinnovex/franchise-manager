import time, subprocess, json, re, sys, os
import shot; from shot import *
from PIL import Image, ImageDraw, ImageFont
import openpyxl
U='http://127.0.0.1:8790/'; bad=0; OUT='/tmp/new'; os.makedirs(OUT,exist_ok=True); st=json.load(open('/tmp/new/state.json')); ids,Y,T,LM=st['ids'],st['Y'],st['T'],st['LM']
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,'' if v else x,flush=True)
def psql(q): return subprocess.run(['psql','-h','/tmp','-p','5544','-U','postgres','-Atc',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
def snap(p,n,full=True): p.wait_for_timeout(350); p.screenshot(path=f'{OUT}/{n}.png',full_page=full)
def go(p,h): p.evaluate(f"location.hash='{h}'"); p.wait_for_timeout(250)
# a Zepto-like Excel file and a screenshot
S=json.load(open('/tmp/copy.json'))['staff']; mor=[x for x in S if x['storeId']=='x1' and x['shift']=='Morning']; pk=[x for x in mor if x['team']=='packer']; pa=[x for x in mor if x['team']=='putaway']; eve=[x for x in S if x['storeId']=='x1' and x['shift']=='Evening' and x['team']=='packer'][0]
wb=openpyxl.Workbook(); ws=wb.active; ws.append(['Store report']); ws.append(['Late orders',7]); ws.append(['Cancelled',2]); ws.append([]); ws.append(['Employee Name','Items Picked','Orders','Wrong items','Items per hour'])
for i,x in enumerate(pk[:-1]): ws.append([x['name'].upper(),1000-i*20,90-i,1,125])
ws.append(['R K NEWNAME',700,60,2,80]); ws.append([eve['name'],50,5,0,20]); wb.save('/tmp/zepto.xlsx')
im=Image.new('RGB',(900,1200),(250,250,252)); d=ImageDraw.Draw(im); f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',30); d.rectangle((0,0,900,90),fill=(90,20,160)); d.text((30,28),'Putaway summary',fill='white',font=f); y=130
for a in [('Name','Units','Wrong bin')]+[(x['name'],str(820-i*30),str(i)) for i,x in enumerate(pa)]: d.text((30,y),a[0],fill=(30,30,40),font=f); d.text((480,y),a[1],fill=(30,30,40),font=f); d.text((680,y),a[2],fill=(30,30,40),font=f); y+=70
im.save('/tmp/putaway.png')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    shot.URL=U+'owner'; o=page(b,1200 if len(sys.argv)>1 else 390); o.wait_for_selector('#o-mail'); o.fill('#o-mail','owner@test.in'); o.fill('#o-pass','a-long-password-1'); o.click('.mbtn'); o.wait_for_selector('#nav:not([hidden])',timeout=20000)
    shot.URL=U+'staff'; s=page(b); s.wait_for_selector('#o-id'); sid=psql(f"select login_id from members where staff_id='{ids['si']['id']}'"); s.fill('#o-id',sid); s.fill('#o-pass','incharge-pass-1'); s.click('.mbtn'); s.wait_for_selector('.mact',timeout=15000)
    k=page(b); k.wait_for_selector('#o-id'); k.fill('#o-id',psql(f"select login_id from members where staff_id='{ids['p']['id']}'")); k.fill('#o-pass','packer-pass-11'); k.click('.mbtn'); k.wait_for_selector('.mhero h1',timeout=15000); k.click('.mnav [data-v=score]'); k0=k.inner_text('#me')
    s.click('.mact [data-v=report]'); s.wait_for_selector('[data-m=repday]',timeout=8000); s.click('[data-m=repday] >> nth=1'); s.wait_for_selector('.mrow[data-p]',timeout=8000); snap(s,'r1')
    s.click('[data-m=sendrep]'); s.wait_for_timeout(300); ok('no proof: it asks for one','photo or file' in s.inner_text('#m-err'),s.inner_text('#m-err'))
    s.set_input_files('input[data-up=read] >> nth=0','/tmp/zepto.xlsx'); s.wait_for_selector('#dlg[open] select',timeout=20000); snap(s,'r2_who',False); ok('an unknown name is asked once','R K NEWNAME' in s.inner_text('#dlg')); s.select_option('#dlg select',pk[-1]['id']); s.click('#dlg [data-y]'); s.wait_for_selector('#m-said:has-text("Read")',timeout=15000); snap(s,'r3_filled')
    v=lambda i,kk: s.input_value(f"[id='r-{i}-{kk}']"); ok('Excel numbers are in the right boxes',v(pk[0]['id'],'items')=='1000' and v(pk[0]['id'],'orders')=='90' and v(pk[-1]['id'],'items')=='700' and s.input_value('#r-t-late')=='7'); ok('someone of another shift is left out and named',eve['name'] in s.inner_text('.gap.out') and s.locator(f"[data-p='{eve['id']}']").count()==0,s.inner_text('#m-said')); ok('the file is kept as proof',s.locator('.pf').count()==1)
    t=time.time(); s.set_input_files('input[data-up=read] >> nth=1','/tmp/putaway.png'); s.wait_for_selector('.pf >> nth=1',timeout=60000); s.wait_for_function("!/Reading|Sending/.test(document.querySelector('#m-said').textContent)",timeout=90000); s.wait_for_timeout(500); print('   photo read in',round(time.time()-t,1),'s:',s.inner_text('#m-said')); got=[v(x['id'],'units') for x in pa]; ok('numbers from the photo are in the right boxes',got==[str(820-i*30) for i in range(len(pa))],got); snap(s,'r4_photo')
    ok('no attendance buttons in the report',s.locator('.att2,[data-m=mark]').count()==0); [s.fill(f"[id='r-{pk[1]['id']}-{x}']",'') for x in ('items','orders','defects')]; s.fill('#r-t-stockCounted','200'); s.fill('#r-t-stockWrong','3'); t=time.time(); s.click('[data-m=sendrep]')
    if s.locator('#dlg[open]').count(): snap(s,'r5_odd',False); s.click('#dlg [data-y]')
    s.wait_for_selector('.mok:has-text("Sent")',timeout=20000); ok('report sent',True); snap(s,'r6_sent')
    k.wait_for_function("t=>document.querySelector('#me').innerText!==t",arg=k0,timeout=15000); print('   packer phone updated',round(time.time()-t,1),'s after sending'); d=json.loads(psql(f"select data from docs where id='x1_{Y}'")); m=d['shifts']['Morning']; ok('saved with who sent it and proof',m['by']['name']==ids['si']['name'] and len(d['proof']['Morning'])==2); ok('someone without numbers is not called present by the report',pk[1]['id'] not in m['people'] and m['people'][pk[0]['id']]['a']=='P',m['people'])
    # owner checks
    go(o,'today'); o.wait_for_selector('text=to check',timeout=10000); go(o,'check'); o.wait_for_selector('.pf img',timeout=15000); snap(o,'c1_check'); o.click('.pf >> nth=1'); o.wait_for_selector('.pfbig img'); o.wait_for_timeout(600); snap(o,'c2_proof',False); o.click('#dlg [data-c]'); o.click('[data-do=repok]'); o.wait_for_selector('text=Every report is checked',timeout=8000); ok('owner sees the proof and marks it right',True)
    s.click('[data-m=repday] >> nth=1'); s.wait_for_selector('text=The owner has checked',timeout=8000); ok('after that the incharge cannot change it',True); snap(s,'r7_locked')
    # downloads
    go(o,'files'); o.select_option('#fl-store','x1') if o.locator('#fl-store').count() else None; o.wait_for_timeout(200)
    for kk,h in [('month','xlsx'),('month','pdf'),('shifts','xlsx'),('attend','xlsx'),('attend','pdf'),('scores','xlsx'),('salary','xlsx'),('salary','pdf'),('slips','pdf'),('staff','xlsx'),('details','xlsx'),('bank','xlsx')]:
        sel=f"[data-do=file][data-k={kk}]"+('[data-h=pdf]' if h=='pdf' else ':not([data-h])')
        o.wait_for_timeout(1100) # Chrome drops the 11th of a very fast burst
        try:
            with o.expect_download(timeout=30000) as dl:
                o.click(sel)
                if kk in('details','bank'): o.click('#dlg .main')
            n=dl.value.suggested_filename; dl.value.save_as(f'/tmp/new/{kk}.{h}'); ok(f'download: {n}',n.endswith(h) and os.path.getsize(f'/tmp/new/{kk}.{h}')>2000)
        except Exception as e: ok(f'download {kk} {h}',False,o.inner_text('#toast')+str(e)[:120])
    k.click('.mnav [data-v=pay]')
    with k.expect_download(timeout=20000) as dl: k.click('[data-m=slip]')
    dl.value.save_as('/tmp/new/own-slip.pdf'); ok('own payslip downloads in the staff app',dl.value.suggested_filename.startswith('Payslip'),dl.value.suggested_filename)
    # manager
    shot.URL=U+'owner'; m=page(b); m.wait_for_selector('#o-mail'); m.fill('#o-mail',LM[0]); m.fill('#o-pass',LM[1]); m.click('.mbtn'); m.wait_for_selector('text=Choose your own password',timeout=10000); m.fill('#o-pass','manager-pass-1'); m.click('.mbtn'); m.wait_for_selector('#nav:not([hidden])',timeout=20000); m.wait_for_timeout(1200); snap(m,'m1_today'); ok('manager has no Money tab','Money' not in m.inner_text('#nav') and 'Compare' in m.inner_text('#nav'))
    seen=''
    for h in ('today','compare','report','staff','more','details','files','data','checks','bulkup','pays','money','prizes','rules','letters'): go(m,h); seen+=m.inner_text('#view'); snap(m,'m_'+h) if h in('compare','report','more','files','details','data','staff') else None
    ok('manager sees no salary, profit or other store',not re.search(r'Station Road|Market Street|profit so far|a month\b.*₹|₹1[4-9],\d00',seen),re.findall(r'.{30}(?:Station Road|₹1[4-9],\d00).{20}',seen)[:3])
    go(m,'staff'); m.click('[data-v=list]'); m.click('[data-do=addstaff]'); m.fill('#f-name','Kiran New'); ok('manager form has no salary',m.locator('#f-amount').count()==0); m.click('#dlg .main'); m.wait_for_selector('#dlg .lgn',timeout=10000); ok('manager adds a person and gets the login',True); m.click('#dlg [data-do=close]'); o.wait_for_timeout(1500); go(o,'today'); ok('owner is told that the salary is missing','no salary set' in o.inner_text('#view'),o.inner_text('#view')[:300])
    kid=psql("select id from docs where coll='staff' and data->>'name'='Kiran New'"); go(m,'staff'); m.wait_for_timeout(300); find(m,kid); m.wait_for_timeout(300); snap(m,'m_person'); m.click('[data-do=idsform]'); [m.fill('#f-'+a,c) for a,c in (('pan','PQRST5678K'),('aadhaar','9876'),('holder','Kiran New'),('acct','5550001112223'),('acct2','5550001112223'),('ifsc','HDFC0000123'))]; m.click('#dlg .main'); m.wait_for_selector('text=Complete',timeout=8000); go(o,'today'); o.wait_for_timeout(1200); ok('owner is asked to check bank details a manager added','Check Kiran New' in o.inner_text('#view'),o.inner_text('#view')[:400])
    # manager upload with proof
    go(m,'report'); m.select_option('#r-shift','Evening'); m.wait_for_timeout(200); m.fill('#r-date',T); m.wait_for_timeout(300)
    for n,p in (('owner',o),('incharge',s),('packer',k),('manager',m)): e=[x for x in p.errs if not re.search('ERR_|status of 4|status of 502|WebSocket|frame-ancestors',x)]; ok(f'no errors on {n} phone',not e,e[:3])
    b.close()
print(f'{bad} FAILED' if bad else 'ALL PASS')
