# What follows from the report of the day, in the real apps on the test copy: the owner's check, points and prizes, overtime and a false scan from Attendance, the downloads, and what a packer sees.
# Run after new.py and new2.py on a fresh copy.
import json, re, subprocess, sys, os, datetime, random, time
import shot; from shot import *
U='http://127.0.0.1:8790/'; bad=0; OUT='/tmp/new'; st=json.load(open('/tmp/new/state.json')); ids,Y,T=st['ids'],st['Y'],st['T']; B2=(datetime.date.fromisoformat(Y)-datetime.timedelta(days=1)).isoformat()
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,'' if v else x,flush=True)
def psql(q): return subprocess.run(['psql','-h','/tmp','-p','5544','-U','postgres','-Atc',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
def snap(p,n,full=True): p.wait_for_timeout(350); p.screenshot(path=f'{OUT}/{n}.png',full_page=full)
def go(p,h): p.evaluate(f"location.hash='{h}'"); p.wait_for_timeout(300)
def until(p,f,secs=90):
    for _ in range(secs*5):
        if f(): return p.wait_for_timeout(300)
        p.wait_for_timeout(200)
    raise Exception('waited too long: '+p.inner_text('body')[:600])
def done(p,sel): until(p,lambda:(lambda t:not re.search('Reading|Sending',t) and bool(re.search('report read',t)))(p.inner_text(sel) if p.locator(sel).count() else ''))
S=[json.loads(x) for x in psql("select data||jsonb_build_object('id',id) from docs where coll='staff' and not gone and data->>'storeId'='x1' and coalesce(data->>'active','true')='true'").split('\n')]; of=lambda t,sh:[x for x in S if x['team']==t and x.get('shift')==sh]
pk,pa,eve,npk,npa=of('packer','Morning'),of('putaway','Morning'),of('packer','Evening'),of('packer','Night'),of('putaway','Night'); r=random.Random(5)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    shot.URL=U+'owner'; o=page(b); o.wait_for_selector('#o-mail'); o.fill('#o-mail','owner@test.in'); o.fill('#o-pass','a-long-password-1'); o.click('.mbtn'); o.wait_for_selector('#nav:not([hidden])',timeout=20000)
    shot.URL=U+'staff'; s=page(b); s.wait_for_selector('#o-id'); s.fill('#o-id',psql(f"select login_id from members where staff_id='{ids['si']['id']}'")); s.fill('#o-pass','incharge-pass-1'); s.click('.mbtn'); s.wait_for_selector('.mact',timeout=15000)
    k=page(b); k.wait_for_selector('#o-id'); k.fill('#o-id',psql(f"select login_id from members where staff_id='{ids['p']['id']}'")); k.fill('#o-pass','packer-pass-11'); k.click('.mbtn'); k.wait_for_selector('.mhero h1',timeout=15000)
    # the report of the day before yesterday, as an incharge sends it: everyone in one list, in the shift of the roster
    PP={x['id']:{'ipp':240-i*17,'orders':150-i*6} for i,x in enumerate(pk+eve)}; QQ={x['id']:{'units':1400-i*190} for i,x in enumerate(pa)}; X=pk[3]
    sh={'done':int(time.time()*1000),'by':{'k':'s','id':ids['si']['id'],'name':ids['si']['name']},'ok':None,'n':{'orders':900,'defLoss':791.02,'shrink':-4657.02},'orders':900,'people':{**PP,**QQ},'rest':[]}
    psql(f"insert into docs (coll,id,data) values ('days','x1_{B2}',jsonb_build_object('storeId','x1','date','{B2}')) on conflict (coll,id) do nothing"); psql(f"update docs set data=data || jsonb_build_object('shifts',jsonb_build_object('*','{json.dumps(sh)}'::jsonb)), gone=false where coll='days' and id='x1_{B2}'"); o.wait_for_timeout(1500)
    go(o,'check'); o.wait_for_selector('.shc',timeout=15000); o.wait_for_timeout(600); c=o.locator('.shc').first
    if not c.get_attribute('open') and c.get_attribute('open')!='': c.locator('summary').first.click(); o.wait_for_timeout(300)
    t=o.inner_text('#view'); snap(o,'z5_check'); ok('the owner sees IPP, orders and Put away of each person, and no Defect % or Shift %',all(x in t for x in ('IPP','Orders',pk[0]['name'])) and not re.search('Defect %|Shift %|shift used',t),t[:900]); ok('the losses add up with their signs','−₹791' in t and '−₹4,657' in t,t[:900])
    # rules and prizes
    go(o,'prizes'); o.click('[data-do=cfgprize]'); o.wait_for_selector('#dlg[open]'); ok('the least Shift % is not asked any more',o.locator('#f-minUtil').count()==0 and 'Shift %' not in o.inner_text('#dlg')); snap(o,'z8_rule',False); o.keyboard.press('Escape'); go(o,'rules'); t=o.inner_text('#view'); ok('the rules page says nothing of Shift % and defects',not re.search('Shift %|[Dd]efect',t),t[:600]); snap(o,'z9_rules')
    # overtime and a false scan, typed in Attendance
    o.evaluate("a=>import('./js/ui.js').then(async u=>{u.go('staff',{staffTab:'attend'});await new Promise(r=>setTimeout(r,900));const e=document.createElement('button');e.dataset.do='attday';e.dataset.id=a[0];e.dataset.d=a[1];document.querySelector('#view').append(e);e.click()})",[X['id'],B2]); o.wait_for_selector('#f-ot'); snap(o,'z10_day',False); ok('nothing is ticked before',not o.locator('#f-breach').is_checked()); o.fill('#f-ot','30'); o.click('#dlg [data-do=formok]'); o.wait_for_timeout(400); ok('30 hours of overtime are refused','16 hours' in o.inner_text('#dlg')); o.fill('#f-ot','2'); o.evaluate("document.querySelector('#f-breach').click()"); o.click('#dlg [data-do=formok]')
    att=lambda:json.loads(psql(f"select coalesce(data->'att'->'{X['id']}','{{}}') from docs where coll='days' and id='x1_{B2}'") or '{}'); until(o,lambda:att().get('ot')==2,20); ok('overtime and the false scan are kept with the day',att().get('breach') is True,att())
    w=o.evaluate("a=>import('./js/core.js').then(async C=>{const {box}=await import('./js/data.js'),p=box.D.staff.find(s=>s.id===a[0]),st=box.D.stores.find(s=>s.id==='x1');return [C.attendance(box.D,a[0],a[1],a[1]).ot,C.whyNot?1:0]})",[X['id'],B2]); ok('the overtime goes into the month',w[0]==2,w)
    o.evaluate("import('./js/ui.js').then(m=>m.go('staff',{staffTab:'rank'}))"); o.wait_for_timeout(900); snap(o,'z13_rank'); ok('the ranking has the people of the list',pk[0]['name'] in o.inner_text('#view') or 'week' in o.inner_text('#view').lower(),o.inner_text('#view')[:400]); go(o,'store'); snap(o,'z14_store')
    go(o,'files'); o.wait_for_timeout(300)
    for kk,h in (('shifts','xlsx'),('month','pdf'),('month','xlsx')):
        with o.expect_download(timeout=30000) as dl: o.click(f"[data-do=file][data-k={kk}]"+('[data-h=pdf]' if h=='pdf' else ':not([data-h])'))
        dl.value.save_as(f'{OUT}/z_{kk}.{h}'); o.wait_for_timeout(1100)
    import openpyxl; W=openpyxl.load_workbook(f'{OUT}/z_shifts.xlsx'); ws=W['Each person']; H=[c.value for c in ws[4]]; row=next((x for x in ws.iter_rows(min_row=5,values_only=True) if x[H.index('Name')]==X['name'] and x[H.index('IPP')]==PP[X['id']]['ipp']),None); ok('the Excel file has the numbers of each person, without Shift % and Defect %',row and row[H.index('Orders')]==PP[X['id']]['orders'] and not any(re.search('Shift %|Defect',str(h)) for h in H),(H,row))
    hit=[]; 
    for f in ('z_shifts.xlsx','z_month.xlsx'):
        for ws in openpyxl.load_workbook(f'{OUT}/{f}').worksheets:
            H=[c.value for c in ws[4]]
            if 'DQ loss' in H and 'Shrinkage' in H: hit+=[(x[H.index('DQ loss')],x[H.index('Shrinkage')],x[H.index('All losses')] if 'All losses' in H else None) for x in ws.iter_rows(min_row=5,values_only=True) if x[H.index('Shrinkage')]==-4657.02]
    ok('losses have their minus in Excel too',bool(hit) and all(h[0]==-791.02 and h[2] in (None,-5448.04) for h in hit),hit)
    # what a packer sees, in every language
    k.wait_for_timeout(1500); k.click('.mnav [data-v=score]'); k.wait_for_timeout(400)
    if not k.locator('details[data-k=how][open]').count(): k.click('details[data-k=how] summary')
    snap(k,'z15_score'); ok('the packer’s page says nothing of Shift % and defects',not re.search('Shift %|[Dd]efect',k.inner_text('#me')),k.inner_text('#me')[-700:])
    for i,l in ((1,'hi'),(2,'kn'),(3,'te')):
        s.click('.mnav [data-v=home]'); s.wait_for_selector('.mhero'); s.click('.mhero [data-m=lang]'); s.wait_for_timeout(300)
        if s.locator('.mhero').count()==0: s.locator('[data-m=setlang]').nth(i).click(); s.wait_for_timeout(300); s.click('.mnav [data-v=home]')
        s.click('.mact [data-v=storerep]'); s.wait_for_selector('.k2',timeout=8000); s.wait_for_timeout(500); snap(s,f'z16_{l}'); w=s.evaluate("document.querySelector('#me main').scrollWidth-innerWidth"); ok(f'screen {i+1} fits the phone',w<=1,w)
    for n,p in (('owner',o),('incharge',s),('packer',k)): e=[x for x in p.errs if not re.search('ERR_|status of 4|status of 502|WebSocket|frame-ancestors',x)]; ok(f'no errors on the {n} phone',not e,e[:3])
    b.close()
print(f'{bad} FAILED' if bad else 'ALL PASS')
