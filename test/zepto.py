# The two Zepto reports in the real apps, on the test copy: the incharge sends both photos after the shift, the owner checks them, adds a missed one, and the prizes follow.
# Run after new.py and new2.py on a fresh copy.
import json, re, subprocess, sys, os, datetime, random
import shot; from shot import *
import mkzepto as Z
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
P1=[(x['name'].upper() if i%2 else x['name'],[36,35,0,58,22,48,21,49][i%8],240-i*17,12.5 if i==3 else 0) for i,x in enumerate(pk)]+[(eve[0]['name'],44,150,0),('ZAKIR OTHERSTORE',30,120,0)]
Q1=[(x['name'],1400-i*190) for i,x in enumerate(pa)]+[(eve[1]['name'],77)]
Z.packer(P1).save('/tmp/z_pack.jpg',quality=80); Z.putaway(Q1).save('/tmp/z_put.jpg',quality=80); Z.putaway([(n,q+13) for n,q in Q1],look=1).save('/tmp/z_put2.jpg',quality=80); Z.putaway(Q1,total=sum(q for _,q in Q1)+100).save('/tmp/z_bad.jpg',quality=85)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    shot.URL=U+'owner'; o=page(b); o.wait_for_selector('#o-mail'); o.fill('#o-mail','owner@test.in'); o.fill('#o-pass','a-long-password-1'); o.click('.mbtn'); o.wait_for_selector('#nav:not([hidden])',timeout=20000)
    shot.URL=U+'staff'; s=page(b); s.wait_for_selector('#o-id'); s.fill('#o-id',psql(f"select login_id from members where staff_id='{ids['si']['id']}'")); s.fill('#o-pass','incharge-pass-1'); s.click('.mbtn'); s.wait_for_selector('.mact',timeout=15000)
    k=page(b); k.wait_for_selector('#o-id'); k.fill('#o-id',psql(f"select login_id from members where staff_id='{ids['p']['id']}'")); k.fill('#o-pass','packer-pass-11'); k.click('.mbtn'); k.wait_for_selector('.mhero h1',timeout=15000)
    # the incharge, for the day before yesterday
    s.click('.mact [data-v=report]'); s.wait_for_selector('[data-m=repday]',timeout=8000); s.click(f'[data-m=repday][data-v="{B2}"]'); s.wait_for_timeout(900)
    if s.locator('.mrow[data-p]').count()==0 or 'checked' in s.inner_text('#me') or s.locator('.mok').count():   # the sample has a report here already
        psql(f"update docs set data=data #- '{{shifts,Morning}}' #- '{{proof,Morning}}' where id='x1_{B2}'"); s.click('[data-m=repday] >> nth=0'); s.wait_for_timeout(500); s.click(f'[data-m=repday][data-v="{B2}"]'); s.wait_for_selector('.zst',timeout=8000)
    ok('both reports are asked for',s.inner_text('.zst').count('Not added yet')==2,s.inner_text('.zst')); snap(s,'z1_empty')
    s.set_input_files('input[data-up=read] >> nth=1',['/tmp/z_put.jpg','/tmp/z_put2.jpg']); until(s,lambda:'two different putaway' in s.inner_text('#m-said')); ok('two putaway reports of different shifts are not mixed',True)
    s.set_input_files('input[data-up=read] >> nth=1',['/tmp/z_pack.jpg','/tmp/z_put.jpg']); s.wait_for_selector('#dlg[open] select',timeout=90000); snap(s,'z2_who',False); ok('a name that is not in the staff list is asked','ZAKIR OTHERSTORE' in s.inner_text('#dlg')); s.select_option('#dlg select','-'); s.click('#dlg [data-y]'); done(s,'#m-said'); snap(s,'z3_filled'); print('  ',s.inner_text('#m-said'))
    v=lambda i,kk: s.input_value(f"[id='r-{i}-{kk}']"); W=[(x['id'],P1[i]) for i,x in enumerate(pk)]
    ok('Shift %, IPP and defects of every packer',all(float(v(i,'util'))==p[1] and float(v(i,'ipp'))==p[2] and float(v(i,'defPct'))==p[3] for i,p in W),[(p[0],v(i,'util'),v(i,'ipp'),v(i,'defPct'),p[1:]) for i,p in W]); ok('the quantity of every putaway person',all(v(x['id'],'units')==str(Q1[i][1]) for i,x in enumerate(pa)),[v(x['id'],'units') for x in pa])
    ok('it says that the list adds up to the Grand Total','adds up to the Grand Total' in s.inner_text('#m-said')); ok('people of the evening shift are not counted here, and can be added with a tap',eve[0]['name'] in s.inner_text('.gap.out') and eve[1]['name'] in s.inner_text('.gap.out') and s.locator(f"[data-p='{eve[0]['id']}']").count()==0); ok('both reports show as added',s.locator('.zst li.on').count()==2)
    low=pk[2]['id']; ok('a Shift of 0% says that it does not count',s.locator(f"[data-p='{low}'] .lowu").is_visible() and not s.locator(f"[data-p='{pk[0]['id']}'] .lowu").is_visible()); s.fill(f"[id='r-{low}-util']",'25'); ok('and the note goes when the number is corrected',not s.locator(f"[data-p='{low}'] .lowu").is_visible()); s.fill(f"[id='r-{low}-util']",'0')
    s.click(f"[data-m=addout][data-v='{eve[1]['id']}']"); ok('tapping a name adds that person with the number from the photo',s.locator(f"[data-p='{eve[1]['id']}']").count()==1 and s.locator(f"[id='r-{eve[1]['id']}-units']").input_value()=='77'); s.click(f"[data-p='{eve[1]['id']}'] summary"); s.click(f"[data-p='{eve[1]['id']}'] [data-m=drop]")
    s.click('[data-m=sendrep]'); s.wait_for_timeout(400)
    if s.locator('#dlg[open]').count(): print('   asked:',s.inner_text('#dlg').replace('\n',' ')[:300]); s.click('#dlg [data-y]')
    s.wait_for_selector('.mok:has-text("Sent")',timeout=20000); d=json.loads(psql(f"select data from docs where id='x1_{B2}'")); m=d['shifts']['Morning']; ok('saved online with the right numbers, proof and sender',m['people'][pk[3]['id']]['defPct']==12.5 and m['people'][pk[0]['id']]['ipp']==P1[0][2] and m['people'][pa[0]['id']]['units']==1400 and len(d['proof']['Morning'])>=2 and m['by']['name']==ids['si']['name'] and m['done']>0,m); snap(s,'z4_sent')
    # the same photos again for another day: a second yes is needed
    s.click(f'[data-m=repday][data-v="{Y}"]'); s.wait_for_timeout(900)
    # the owner checks it
    go(o,'check'); o.wait_for_selector('.shc',timeout=15000); o.wait_for_timeout(600); t=o.inner_text('#view'); snap(o,'z5_check'); ok('the owner sees Shift, IPP, Defect and Put away of each person',all(x in t for x in ('IPP','Defect','Put away','shift used','12.5%')),t[:600])
    # a missed shift: the owner adds the evening one himself
    psql(f"update docs set data=data #- '{{shifts,Evening}}' where id='x1_{B2}'"); P2=[(x['name'],30+i,200-i*11,0) for i,x in enumerate(eve)]; Z.packer(P2+[(pk[0]['name'],36,P1[0][2],0)]).save('/tmp/z_eve.jpg',quality=80); epa=of('putaway','Evening'); Q2=[(x['name'],900-i*100) for i,x in enumerate(epa)]
    Z.putaway(Q2,look=1,total=sum(q for _,q in Q2)+100).save('/tmp/z_eput.jpg',quality=85); o.wait_for_timeout(1500)
    o.evaluate("a=>import('./js/ui.js').then(m=>m.go('report',{rep:{storeId:'x1',date:a,shift:'Evening'}}))",B2); o.wait_for_selector('.zst'); o.wait_for_timeout(300); o.set_input_files('#photo','/tmp/z_eve.jpg'); done(o,'#reading'); snap(o,'z6_owner')
    ok('owner: numbers in the boxes',o.input_value(f"[id='p-{eve[0]['id']}-ipp']")=='200' and o.input_value(f"[id='p-{eve[1]['id']}-util']")=='31'); ok('owner: a morning person is left out',pk[0]['name'] in o.inner_text('.gap.out')); ok('owner: the putaway report is still to come','Now add the putaway report' in o.inner_text('#reading') and o.locator('.zst li.on').count()==1,o.inner_text('#reading'))
    o.set_input_files('#photo','/tmp/z_eput.jpg'); until(o,lambda:'Putaway report read' in o.inner_text('#reading')); o.wait_for_timeout(300); w=o.inner_text('.note.bad') if o.locator('.note.bad').count() else ''; ok('a list that does not add up is said, and every number of it is marked','Grand Total' in w and o.locator('input.odd').count()==len(epa),(w,o.locator('input.odd').count())); ok('it does not ask for a report that is there','Now add' not in o.inner_text('#reading'),o.inner_text('#reading')); ok('the packer numbers from the first photo stay',o.input_value(f"[id='p-{eve[0]['id']}-ipp']")=='200'); snap(o,'z7_sum')
    o.click('[data-do=savereport]'); o.wait_for_timeout(500); ok('saving asks once more',o.locator('#dlg[open]').count()==1 and 'not clear' in o.inner_text('#dlg')); o.click('#dlg .main'); o.wait_for_selector('#savedtag',timeout=15000); e=json.loads(psql(f"select data->'shifts'->'Evening' from docs where id='x1_{B2}'")); ok('the missed shift is saved by the owner',e['by']['k']=='o' and e['done']>0 and e['people'][eve[0]['id']]['ipp']==200)
    # rules and prizes
    go(o,'prizes'); o.click('[data-do=cfgprize]'); o.wait_for_selector('#f-minUtil'); ok('the lowest Shift % is 20 to start with',o.input_value('#f-minUtil')=='20'); snap(o,'z8_rule',False); o.fill('#f-minUtil','30'); o.click('#dlg .main'); o.wait_for_timeout(1500); ok('and it can be changed',psql("select data->>'minUtil' from docs where coll='settings' and id='app'")=='30'); go(o,'rules'); ok('the rules page explains it','30% or more' in o.inner_text('#view')); snap(o,'z9_rules'); go(o,'goals'); snap(o,'z10_goals'); go(o,'today'); snap(o,'z11_today'); go(o,'compare'); snap(o,'z12_cmp')
    o.evaluate("import('./js/ui.js').then(m=>m.go('staff',{staffTab:'rank'}))"); o.wait_for_timeout(700); snap(o,'z13_rank'); go(o,'store'); snap(o,'z14_store')
    go(o,'files'); o.wait_for_timeout(300)
    for kk,h in (('shifts','xlsx'),('month','pdf')):
        with o.expect_download(timeout=30000) as dl: o.click(f"[data-do=file][data-k={kk}]"+('[data-h=pdf]' if h=='pdf' else ':not([data-h])'))
        dl.value.save_as(f'{OUT}/z_{kk}.{h}'); o.wait_for_timeout(1100)
    import openpyxl; ws=openpyxl.load_workbook(f'{OUT}/z_shifts.xlsx')['Each person']; H=[c.value for c in ws[4]]; row=next(x for x in ws.iter_rows(min_row=5,values_only=True) if x[H.index('Name')]==pk[3]['name'] and x[H.index('Defect %')]==12.5); ok('the Excel report has the new columns',row[H.index('IPP')]==P1[3][2] and row[H.index('Shift %')]==58,row)
    # what a packer sees, in every language
    k.wait_for_timeout(1500); k.click('.mnav [data-v=score]'); k.wait_for_timeout(400)
    if not k.locator('details[data-k=how][open]').count(): k.click('details[data-k=how] summary')
    snap(k,'z15_score'); ok('the packer sees how the shift counts','Shift %' in k.inner_text('#me') and '30%' in k.inner_text('#me'),k.inner_text('#me')[-700:])
    s.click(f'[data-m=repday][data-v="{B2}"]'); s.wait_for_timeout(900)
    for i,l in ((1,'hi'),(2,'kn'),(3,'te')):
        s.click('.mnav [data-v=home]'); s.wait_for_selector('.mhero'); s.click('.mhero [data-m=lang]'); s.wait_for_timeout(300)
        if s.locator('.mhero').count()==0: s.locator('[data-m=setlang]').nth(i).click(); s.wait_for_timeout(300); s.click('.mnav [data-v=home]')
        s.click('.mact [data-v=report]'); s.wait_for_selector('.zst',timeout=8000); snap(s,f'z16_{l}'); w=s.evaluate("document.querySelector('#me main').scrollWidth-innerWidth"); ok(f'screen {i+1} fits the phone',w<=1,w)
    for n,p in (('owner',o),('incharge',s),('packer',k)): e=[x for x in p.errs if not re.search('ERR_|status of 4|status of 502|WebSocket|frame-ancestors',x)]; ok(f'no errors on the {n} phone',not e,e[:3])
    b.close()
print(f'{bad} FAILED' if bad else 'ALL PASS')
