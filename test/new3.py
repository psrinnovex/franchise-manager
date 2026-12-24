import time, subprocess, json, re, sys, os
import shot; from shot import *
import openpyxl
U='http://127.0.0.1:8790/'; bad=0; OUT='/tmp/new'; st=json.load(open('/tmp/new/state.json')); ids,Y,T=st['ids'],st['Y'],st['T']
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,'' if v else x,flush=True)
def psql(q): return subprocess.run(['psql','-h','/tmp','-p','5544','-U','postgres','-Atc',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
def snap(p,n,full=True): p.wait_for_timeout(350); p.screenshot(path=f'{OUT}/{n}.png',full_page=full)
def go(p,h): p.evaluate(f"location.hash='{h}'"); p.wait_for_timeout(250)
S=json.load(open('/tmp/copy.json'))['staff']; X=lambda t,s:[x for x in S if x['storeId']=='x1' and x['team']==t and x['shift']==s]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    shot.URL=U+'owner'; o=page(b); o.wait_for_selector('#o-mail'); o.fill('#o-mail','owner@test.in'); o.fill('#o-pass','a-long-password-1'); o.click('.mbtn'); o.wait_for_selector('#nav:not([hidden])',timeout=20000); o.wait_for_timeout(800); o.select_option('#pickstore','x1')
    # winners of last week: confirm, message, paid in cash
    go(o,'staff'); w=o.evaluate("document.querySelector('#week').options[1].value"); o.select_option('#week',w); o.wait_for_timeout(300); snap(o,'w1'); n=int(re.search(r'(\d+) winners',o.inner_text('#view'))[1]); o.click('[data-do=winok]'); o.click('#dlg .main'); o.wait_for_selector('text=Confirmed.',timeout=15000); snap(o,'w2'); ok('winners confirmed and each one told',int(psql("select count(*) from shared where coll='notices' and data->>'title' like 'You won%'"))==n,n)
    si=[r for r in json.loads(psql(f"select data->'rows' from docs where coll='wins'")) if r['team']=='si']; ok('one best shift incharge, ₹600',len(si)==1 and si[0]['amount']==600,si)
    o.locator('label:has([data-ch=winpaid])').first.click(); o.wait_for_timeout(700); ok('paid in cash is noted','Paid in cash' in o.inner_text('#view'))
    # prizes for one shift; the closing time
    go(o,'prizes'); o.click('.row:has-text("Morning, packers")'); o.fill('#f-p','500, 400, 300, 200, 100'); snap(o,'z1',False); o.click('#dlg .main'); o.wait_for_timeout(600); ok('5 packers can win in the morning','₹500, ₹400, ₹300, ₹200, ₹100' in o.inner_text('#view')); snap(o,'z2')
    # bulk: many days
    mor=X('packer','Morning'); wb=openpyxl.Workbook(); ws=wb.active; ws.append(['Date','Shift','Employee Name','Items','Orders','Wrong items']); import datetime
    for d in ('2026-11-02','2026-11-03'):
        for x in mor[:3]: ws.append([datetime.date.fromisoformat(d),'Morning',x['name'],777,77,1])
        ws.append([datetime.date.fromisoformat(d),'',X('packer','Evening')[0]['name'],555,55,0])
    ws.append(['total','','',9,9,9]); wb.save('/tmp/bulk.xlsx'); go(o,'bulkup'); o.set_input_files('[data-ch=bulkfile]','/tmp/bulk.xlsx'); o.wait_for_selector('text=Found 4 shift reports',timeout=8000); snap(o,'b1'); o.click('[data-do=bulksave]'); o.wait_for_selector('#toast:has-text("4 reports saved")',timeout=10000); ok('many days are saved from one file',json.loads(psql("select data->'shifts'->'Morning'->'people' from docs where id='x1_2026-11-02'"))[mor[0]['id']]['items']==777)
    with o.expect_download(timeout=15000) as d: o.click('[data-do=bulkform]')
    ok('empty sheet to fill downloads',d.value.suggested_filename=='Reports to fill Lake Road.xlsx',d.value.suggested_filename)
    # details: get the sheet, fill it, upload it
    go(o,'details')
    with o.expect_download(timeout=15000) as d: o.click('[data-do=file][data-k=form]')
    d.value.save_as('/tmp/form.xlsx'); wb=openpyxl.load_workbook('/tmp/form.xlsx'); ws=wb.active; H=[c.value for c in ws[1]]; r=[i for i in range(2,ws.max_row+1) if ws.cell(i,1).value==X('packer','Night')[0]['name']][0]
    for h,v in (('PAN','LMNOP4321Q'),('Aadhaar last 4 digits','0042'),('Name on the account','Night One'),('Account number','00998877665544'),('IFSC','ICIC0001111')): ws.cell(r,H.index(h)+1).value=v
    ws.cell(r+1,H.index('PAN')+1).value='WRONG'; wb.save('/tmp/form.xlsx'); o.set_input_files('[data-ch=idsfile]','/tmp/form.xlsx'); o.wait_for_selector('#dlg [data-do=idsall]',timeout=8000); snap(o,'i1',False); ok('the wrong row is named, not saved','PAN has 5 letters' in o.inner_text('#dlg')); o.click('[data-do=idsall]'); o.wait_for_timeout(900); d=json.loads(psql(f"select data from docs where coll='ids' and id='{X('packer','Night')[0]['id']}'")); ok('zeros at the start are kept',d['acct']=='00998877665544' and d['aadhaar']=='0042',d)
    # everyone's salary on one page
    go(o,'pays'); o.fill('.pays input >> nth=0','19000'); o.fill('.pays input >> nth=1','21000'); snap(o,'y1',False); o.click('[data-do=savepays]'); o.wait_for_selector('#toast:has-text("Saved for 2 people")',timeout=8000); ok('two salaries changed at once',True)
    go(o,'money'); o.click('[data-do=moneytab][data-v=salary]'); o.wait_for_timeout(300); o.evaluate("document.querySelector('.people details').open=true"); snap(o,'y2'); o.click('[data-do=advance]'); o.select_option('#f-kind','bonus'); o.fill('#f-amount','500'); o.fill('#f-note','Diwali'); snap(o,'y3',False); o.click('#dlg .main'); o.wait_for_timeout(700); ok('bonus is on the salary','Fixed extras and bonuses' in o.inner_text('#view'))
    # night shift report on the owner's side, night incharge on the staff side, in Telugu and dark
    go(o,'report'); o.select_option('#r-shift','Night'); o.wait_for_timeout(300); snap(o,'n1'); ok('night packers have boxes for putaway','Units put away' in o.inner_text('#view'))
    ns=X('si','Night')[0]; go(o,'staff'); o.evaluate("document.querySelector('[data-do=stafftab][data-v=list]').click()"); o.wait_for_timeout(150); o.click(f'[data-do=person][data-id="{ns["id"]}"]'); o.click('.row [data-do=invite]'); o.wait_for_selector('#dlg .lgn'); x=o.inner_text('#dlg'); L=(re.search(r'FM\d{6}',x)[0],re.search(r'First password\s+(\w{8})',x)[1])
    shot.URL=U+'staff'; s=page(b,360,780,dark=True); s.wait_for_selector('#o-id'); s.click('[data-l="3"]'); s.fill('#o-id',L[0]); s.fill('#o-pass',L[1]); s.click('.mbtn'); s.wait_for_selector('.mpw',timeout=9000); s.wait_for_timeout(500); s.fill('#o-pass','night-pass-111'); s.click('.mbtn'); s.wait_for_selector('.mact',timeout=15000); snap(s,'t1'); s.click('.mact [data-v=report]'); s.wait_for_selector('[data-m=repday]',timeout=9000); s.click('[data-m=repday] >> nth=1'); s.wait_for_selector('.mrow[data-p]',timeout=9000); snap(s,'t2'); s.click('.msub button'); s.click('.mact [data-v=compare]'); s.click('[data-m=ckind][data-v=week]'); snap(s,'t3'); s.click('.mnav [data-v=score]'); s.evaluate("document.querySelectorAll('.mdet').forEach(d=>d.open=true)"); snap(s,'t4')
    wd=s.evaluate("document.documentElement.scrollWidth"); ok('nothing is wider than a small phone',wd<=360,wd)
    for p,nm in ((o,'owner'),(s,'staff')): e=[x for x in p.errs if not re.search('ERR_|status of 4|status of 502|WebSocket|frame-ancestors',x)]; ok(f'no errors on {nm} phone',not e,e[:3])
    b.close()
print(f'{bad} FAILED' if bad else 'ALL PASS')
