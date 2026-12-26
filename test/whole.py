# The two lists of the whole store in the real apps, on the test copy: the incharge sends both photos once and everyone is filled in, a packer sees his own numbers, the owner checks, corrects, adds a file and removes.
# Run after new.py and new2.py on a fresh copy.
import json, re, subprocess, datetime, random
import shot; from shot import *
import mkzepto as Z
U='http://127.0.0.1:8790/'; bad=0; OUT='/tmp/new'; st=json.load(open('/tmp/new/state.json')); ids,Y,T=st['ids'],st['Y'],st['T']; D=lambda n:(datetime.date.fromisoformat(T)-datetime.timedelta(days=n)).isoformat(); B2=D(2)
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,'' if v else x,flush=True)
def psql(q): return subprocess.run(['psql','-h','/tmp','-p','5544','-U','postgres','-Atc',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
def snap(p,n,full=True): p.wait_for_timeout(350); p.screenshot(path=f'{OUT}/{n}.png',full_page=full)
def go(p,h): p.evaluate(f"location.hash='{h}'"); p.wait_for_timeout(300)
def until(p,f,secs=90):
    for _ in range(secs*5):
        if f(): return p.wait_for_timeout(300)
        p.wait_for_timeout(200)
    raise Exception('waited too long: '+p.inner_text('body')[:800])
def done(p,sel): until(p,lambda:(lambda t:not re.search('Reading|Sending',t) and bool(re.search('report read|Tap|no packer|clear enough',t)))(p.inner_text(sel) if p.locator(sel).count() else ''))
def openrep(p,d,sh='*',store='x1'): p.evaluate("a=>import('./js/ui.js').then(m=>m.go('report',{rep:{storeId:a[2],date:a[0],shift:a[1]}}))",[d,sh,store]); p.wait_for_timeout(400)
rep=lambda d:json.loads(psql(f"select coalesce(data->'shifts'->'*','null') from docs where id='x1_{d}'") or 'null')
wide=lambda p:p.evaluate("document.documentElement.scrollWidth-innerWidth")
psql("alter table docs disable trigger user; update docs set data=(data #- '{shifts,*}') #- '{proof,*}' where coll='days'; alter table docs enable trigger user")
S=[json.loads(x) for x in psql("select data||jsonb_build_object('id',id) from docs where coll='staff' and not gone and data->>'storeId'='x1' and coalesce(data->>'active','true')='true'").split('\n')]; pk=[x for x in S if x['team']=='packer']; pa=[x for x in S if x['team']=='putaway']; r=random.Random(8)
P=sorted([(x['name'].upper() if i%2 else x['name'],190-i*7,r.randrange(20,150)) for i,x in enumerate(pk)]+[('ZAKIR OTHERSTORE',88,41)],key=lambda x:-x[1]); Q=sorted([(x['name'],1500-i*140) for i,x in enumerate(pa)]+[(pk[1]['name'],27),('NEWMAN NOTINAPP',664)],key=lambda x:-x[1]); PO,QO=sum(p[2] for p in P),sum(q[1] for q in Q)
Z.whole(P,rh=22,fs=15).save('/tmp/w_pack.jpg',quality=85); Z.putaway(Q).save('/tmp/w_put.jpg',quality=85); Z.packer([(p[0],40,p[1],0) for p in P]).save('/tmp/w_shift.jpg',quality=85); Z.whole([(a,b-3,c+9) for a,b,c in P],rh=22,fs=15).save('/tmp/w_pack2.jpg',quality=85); open('/tmp/w.csv','w').write('Packer,IPP,Orders\n'+'\n'.join(f'{a},{b+1},{c+1}' for a,b,c in P)+'\n'); from PIL import Image; Image.new('RGB',(600,900),(240,240,250)).save('/tmp/w_blank.jpg')
nf=lambda n:f'{n:,}'; of=lambda name:next(x['id'] for x in S if x['name'].upper()==name.upper())
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    shot.URL=U+'owner'; o=page(b); o.wait_for_selector('#o-mail'); o.fill('#o-mail','owner@test.in'); o.fill('#o-pass','a-long-password-1'); o.click('.mbtn'); o.wait_for_selector('#nav:not([hidden])',timeout=20000)
    shot.URL=U+'staff'; s=page(b); s.wait_for_selector('#o-id'); s.fill('#o-id',psql(f"select login_id from members where staff_id='{ids['si']['id']}'")); s.fill('#o-pass','incharge-pass-1'); s.click('.mbtn'); s.wait_for_selector('.mact',timeout=15000)
    k=page(b); k.wait_for_selector('#o-id'); k.fill('#o-id',psql(f"select login_id from members where staff_id='{ids['p']['id']}'")); k.fill('#o-pass','packer-pass-11'); k.click('.mbtn'); k.wait_for_selector('.mhero h1',timeout=15000)
    # the incharge
    s.click('.mact [data-v=report]'); s.wait_for_selector('[data-m=repkind]'); s.click('[data-m=repkind][data-v="1"]'); s.wait_for_selector('[data-up=whole]',state='attached',timeout=10000); s.click(f'[data-m=dday][data-v="{Y}"]'); s.wait_for_timeout(800); snap(s,'w1_empty'); ok('both lists are asked for',s.inner_text('#w-parts').count('Not added yet')==2,s.inner_text('#w-parts'))
    s.set_input_files('input[data-up=whole] >> nth=1','/tmp/w_shift.jpg'); done(s,'#m-said'); ok('a shift’s packer report is not taken for the whole store','of one shift' in s.inner_text('#m-said') and s.locator('[data-wk]').count()==0,s.inner_text('#m-said')); s.set_input_files('input[data-up=whole] >> nth=1','/tmp/w_blank.jpg'); done(s,'#m-said'); ok('another photo stays as proof',s.locator('.pfs .pf').count()==2 and 'kept as proof' in s.inner_text('#m-said'),s.inner_text('#m-said'))
    s.set_input_files('input[data-up=whole] >> nth=1',['/tmp/w_pack.jpg','/tmp/w_put.jpg']); s.wait_for_selector('#dlg[open] select',timeout=90000); t=s.inner_text('#dlg'); ok('two names that are not in the staff list are asked, together','ZAKIR OTHERSTORE' in t and 'NEWMAN NOTINAPP' in t and s.locator('#dlg select').count()==2,t[:400]); s.click('#dlg [data-n]'); done(s,'#m-said'); snap(s,'w2_filled'); print('  ',s.inner_text('#m-said'))
    v=lambda p,i,kk: p.input_value(f"[id='w-{i}-{kk}']"); bad1=[(p,v(s,of(p[0]),'ipp'),v(s,of(p[0]),'orders')) for p in P if p[0]!='ZAKIR OTHERSTORE' and (v(s,of(p[0]),'ipp'),v(s,of(p[0]),'orders'))!=(str(p[1]),str(p[2]))]; ok(f'IPP and orders of all {len(P)-1} packers, exactly',not bad1,bad1); bad2=[(q,v(s,of(q[0]),'units')) for q in Q if q[0]!='NEWMAN NOTINAPP' and v(s,of(q[0]),'units')!=str(q[1])]; ok(f'the quantity of all {len(Q)-1} putaway people, exactly',not bad2,bad2)
    ok('the totals are those of Zepto, with the two others in them',s.inner_text('[data-ws=orders]')==nf(PO) and s.inner_text('[data-ws=units]')==nf(QO) and s.locator('.wr.wo').count()==2,(s.inner_text('[data-ws=orders]'),PO,s.inner_text('[data-ws=units]'),QO)); ok('it says that it adds up to the Grand Total','adds up to the Grand Total' in s.inner_text('#m-said')); ok('fits the phone',wide(s)<=0,wide(s)); ok('the orders box shows the sum',s.get_attribute('[data-dn=orders]','placeholder')==str(PO))
    s.click('[data-m=repkind][data-v=""]'); s.wait_for_timeout(700); s.click('[data-m=repkind][data-v="1"]'); s.wait_for_timeout(300); ok('nothing is lost by looking at the shift report',s.locator('[data-wk]').count()>10)
    s.click('[data-m=sendday]'); s.wait_for_timeout(500)
    if s.locator('#dlg[open]').count(): print('   asked:',s.inner_text('#dlg').replace('\n',' ')[:200]); s.click('#dlg [data-y]')
    s.wait_for_selector('.mok:has-text("Sent")',timeout=20000); snap(s,'w3_sent'); x=rep(Y); ok('saved online: everyone, the two others and the orders',len(x['people'])==len(set(of(p[0]) for p in P if 'OTHERSTORE' not in p[0])|set(of(q[0]) for q in Q if 'NOTINAPP' not in q[0])) and len(x['rest'])==2 and x['orders']==PO and x['by']['id']==ids['si']['id'],x); ok('after sending, the lists are still there',s.locator('[data-wk]').count()>10)
    # a packer sees his own numbers only
    me=next(p for p in P if p[0].upper()==ids['p'].get('name',next(z['name'] for z in S if z['id']==ids['p']['id'])).upper()); k.wait_for_timeout(1500); F=json.loads(psql(f"select data from shared where coll='feed' and id='{ids['p']['id']}'")); ok('the packer’s own record has his numbers of the day',F['whole'][Y][0]==me[1] and F['whole'][Y][1]==me[2],F.get('whole')); others=[p for p in P if p is not me]; ok('and nothing of the others',all(f'[{p[1]},{p[2]},' not in json.dumps(F['whole']).replace(' ','') for p in others) and 'ZAKIR' not in json.dumps(F))
    k.evaluate("d=>{const b=document.createElement('button');b.dataset.m='day';b.dataset.v=d;document.querySelector('.mview').append(b);b.click()}",Y); k.wait_for_timeout(500); snap(k,'w4_packer'); t=k.inner_text('#me'); ok('his day shows them','Whole day, from Zepto' in t and str(me[1]) in t and str(me[2]) in t,t[:600])
    # the owner
    o.wait_for_timeout(800); go(o,'check'); o.wait_for_selector('.shc'); c=o.locator('.shc:has-text("Store report")').first
    if c.get_attribute('open') is None: c.locator('summary').click(); o.wait_for_timeout(300)
    snap(o,'w5_check'); t=c.inner_text(); ok('the owner sees both lists with the totals and the photos',nf(PO) in t and nf(QO) in t and 'Not in the staff list' in t and c.locator('.pf').count()==4,t[:900])
    openrep(o,Y); snap(o,'w6_owner'); ok('and can open them to change',v(o,of(P[0][0]),'ipp')==str(P[0][1]) and wide(o)<=0,wide(o)); o.fill(f"[id='w-{of(P[0][0])}-orders']",'500'); ok('the total counts along',o.inner_text('[data-ws=orders]')==nf(PO-P[0][2]+500) and nf(PO-P[0][2]+500) in o.inner_text('#live'),(o.inner_text('[data-ws=orders]'),o.inner_text('#live')))
    o.fill(f"[id='w-{of(P[1][0])}-ipp']",'abc'); o.click('[data-do=saveday]'); o.wait_for_timeout(300); ok('letters are refused with the name','Check' in o.inner_text('#toast') and next(z['name'] for z in S if z['name'].upper()==P[1][0].upper()) in o.inner_text('#toast'),o.inner_text('#toast')); o.fill(f"[id='w-{of(P[1][0])}-ipp']",''); o.fill(f"[id='w-{of(P[1][0])}-orders']",''); o.click('[data-do=saveday]'); until(o,lambda:rep(Y)['by']['k']=='o',20); x=rep(Y); ok('a corrected number is saved, and an emptied one is gone',x['people'][of(P[0][0])]['orders']==500 and not (x['people'].get(of(P[1][0])) or {}).get('ipp') and x['people'][of(Q[0][0])]['units']==Q[0][1],x['people'])
    openrep(o,Y); o.set_input_files('#wphoto','/tmp/w_pack2.jpg'); o.wait_for_selector('#dlg[open] select',timeout=90000); o.select_option('#dlg select','-'); o.click('#dlg [data-y]'); done(o,'#reading'); snap(o,'w7_again'); ok('a new packer photo takes the place of the old one, putaway stays',all(v(o,of(p[0]),'ipp')==str(p[1]-3) and v(o,of(p[0]),'orders')==str(p[2]+9) for p in P if p[0]!='ZAKIR OTHERSTORE') and v(o,of(Q[0][0]),'units')==str(Q[0][1]),o.inner_text('#reading'))
    o.set_input_files('#wfile','/tmp/w.csv'); done(o,'#reading'); o.wait_for_timeout(400); ok('a file works the same way',v(o,of(P[2][0]),'ipp')==str(P[2][1]+1) and v(o,of(P[2][0]),'orders')==str(P[2][2]+1),o.inner_text('#reading')); o.click('[data-do=saveday]'); until(o,lambda:(rep(Y)['people'].get(of(P[2][0])) or {}).get('ipp')==P[2][1]+1,20)
    # the same photo for the day before
    openrep(o,B2); o.set_input_files('#wfile','/tmp/w.csv'); done(o,'#reading'); o.wait_for_timeout(300); o.click('[data-do=saveday]'); o.wait_for_selector('#dlg[open]',timeout=8000); ok('the same list for another day is noticed','very same numbers' in o.inner_text('#dlg'),o.inner_text('#dlg')); o.click('#dlg [data-do=close]') if o.locator('#dlg [data-do=close]').count() else o.keyboard.press('Escape'); o.wait_for_timeout(300); ok('and not saved',not (rep(B2) or {}).get('done'))
    # the shift tab, and the other way round
    openrep(o,B2,'Morning'); 
    if o.locator('#dlg[open]').count(): o.click('#dlg .main'); o.wait_for_timeout(400)
    o.set_input_files('#photo','/tmp/w_pack.jpg'); done(o,'#reading'); ok('the whole store’s list is not taken for one shift','Whole store at the top' in o.inner_text('#reading'),o.inner_text('#reading'))
    # day screen, Today, files
    o.evaluate("d=>import('./js/ui.js').then(m=>m.go('day',{store:'x1',day:d,dayShift:'*'}))",Y); o.wait_for_timeout(500)
    if o.locator('#dlg[open]').count(): o.click('#dlg .main'); o.wait_for_timeout(400)
    snap(o,'w8_day'); ok('the day shows the lists','All together' in o.inner_text('#view')); go(o,'today'); o.wait_for_timeout(400); snap(o,'w9_today'); o.evaluate("import('./js/ui.js').then(m=>m.go('files',{store:'x1'}))"); o.wait_for_timeout(500)
    with o.expect_download(timeout=30000) as dl: o.click("[data-do=file][data-k=month]:not([data-h])")
    dl.value.save_as(f'{OUT}/w_month.xlsx'); import openpyxl; W=openpyxl.load_workbook(f'{OUT}/w_month.xlsx'); ok('the monthly Excel has a sheet with everyone','Whole store, each person' in W.sheetnames,W.sheetnames)
    if 'Whole store, each person' in W.sheetnames: ws=W['Whole store, each person']; R=[q for q in ws.iter_rows(min_row=5,values_only=True)]; ok('with the right numbers',any(P[2][1]+1 in q and P[2][2]+1 in q for q in R) and any('Not in the staff list' in q for q in R),R[:4])
    openrep(o,Y); o.click('[data-do=daydel]'); o.click('#dlg .main'); until(o,lambda:not rep(Y)['done'],20); ok('removing it clears everyone',not any(rep(Y)['people'].values()) and not rep(Y)['rest'],rep(Y)); o.wait_for_timeout(1500); F=json.loads(psql(f"select data from shared where coll='feed' and id='{ids['p']['id']}'")); ok('also in the packer’s own app',Y not in F.get('whole',{}),F.get('whole'))
    # every language
    for i,l in ((1,'hi'),(2,'kn'),(3,'te')):
        s.click('.mnav [data-v=home]'); s.wait_for_selector('.mhero'); s.click('.mhero [data-m=lang]'); s.wait_for_timeout(300)
        if s.locator('.mhero').count()==0: s.locator('[data-m=setlang]').nth(i).click(); s.wait_for_timeout(300); s.click('.mnav [data-v=home]')
        s.click('.mact [data-v=report]'); s.wait_for_selector('[data-m=repkind]'); s.click('[data-m=repkind][data-v="1"]'); s.wait_for_selector('[data-up=whole]',state='attached',timeout=10000); s.wait_for_timeout(500); t=s.inner_text('#me'); ok(f'{l}: fits, no word missing',wide(s)<=0 and not re.search(r'\{[a-z]\}|undefined|\b(wtitle|whint|wother|wadd|wnot|znot)\b',t),(wide(s),t[:400])); snap(s,f'w10_{l}')
    # the service itself, asked directly
    call=lambda p,x:p.evaluate("x=>import('./js/me.js').then(m=>m.me.call(x))",x); pid=ids['p']['id']; base={'do':'day-save','date':Y,'n':{}}
    r=call(k,{**base,'people':{pid:{'ipp':999}}}); ok('a packer cannot send a list',r.get('error')=='shift',r); r=call(k,{'do':'day','date':Y}); ok('nor read it',r.get('error')=='shift' and 'staff' not in json.dumps(r),r)
    r=call(s,{**base,'people':{'someone-else':{'ipp':5}}}); ok('only people of this store',r.get('error')=='people',r); r=call(s,{**base,'people':{pid:{'ipp':-5}}}); ok('only true numbers',r.get('error')=='number',r); r=call(s,{**base,'people':{pid:{'ipp':50,'salary':1,'a':'P'}},'rest':[{'name':'<img src=x onerror=alert(1)>','units':5,'x':1}]}); x=rep(Y); ok('nothing else is saved with it',r.get('ok') and x['people'][pid]=={'ipp':50,'orders':None,'units':None} and '<' not in x['rest'][0]['name'] and 'x' not in x['rest'][0],(r,x)); r=call(s,{**base,'date':D(9),'people':{pid:{'ipp':5}}}); ok('nor for an old day',r.get('error')=='shift',r)
    r=call(s,{'do':'day','date':Y}); ok('the incharge gets names and teams, nothing private',sorted(r['sheet']['staff'][0])==['id','name','team'],r['sheet']['staff'][:1]); at=psql(f"select data->'att' from docs where id='x1_{Y}'"); ok('attendance is not touched by a list',pid not in (at or ''),at)
    err=[e for p in (o,s,k) for e in p.errs if not re.search('ERR_|status of 4|status of 502|WebSocket|frame-ancestors',e)]; ok('no errors in the pages',not err,err[:4]); b.close()
print('ALL PASS' if not bad else f'{bad} FAILED')
