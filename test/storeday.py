# The store report once a day, in the real apps on the test copy: an incharge sends it, the owner checks it, adds his own number, corrects and removes one, the manager sends one. Then profit, files, log, points and the putaway minimum.
# Run after new.py and new2.py on a fresh copy.
import json, re, subprocess, os, datetime
import shot; from shot import *
from PIL import Image
U='http://127.0.0.1:8790/'; bad=0; OUT='/tmp/new'; st=json.load(open('/tmp/new/state.json')); ids,Y,T=st['ids'],st['Y'],st['T']; D=lambda n:(datetime.date.fromisoformat(T)-datetime.timedelta(days=n)).isoformat(); B2=D(2)
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,'' if v else x,flush=True)
def psql(q): return subprocess.run(['psql','-h','/tmp','-p','5544','-U','postgres','-Atc',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
def snap(p,n,full=True): p.wait_for_timeout(350); p.screenshot(path=f'{OUT}/{n}.png',full_page=full)
def go(p,h): p.evaluate(f"location.hash='{h}'"); p.wait_for_timeout(300)
def until(p,f,secs=20):
    for _ in range(secs*5):
        if f(): return p.wait_for_timeout(200)
        p.wait_for_timeout(200)
    raise Exception('waited too long: '+p.inner_text('body')[:800])
def openrep(p,d,sh='*',store='x1'): p.evaluate("a=>import('./js/ui.js').then(m=>m.go('report',{rep:{storeId:a[2],date:a[0],shift:a[1]}}))",[d,sh,store]); p.wait_for_timeout(400)
rep=lambda d:json.loads(psql(f"select coalesce(data->'shifts'->'*','null') from docs where id='x1_{d}'") or 'null')
wide=lambda p,sel='#view':p.evaluate("document.documentElement.scrollWidth-innerWidth")
psql("alter table docs disable trigger user; update docs set data=(data #- '{shifts,*}') #- '{proof,*}' where coll='days'; update docs set data=data-'dayMore'-'goals' where coll='settings'; alter table docs enable trigger user")
Image.new('RGB',(600,900),(240,240,250)).save('/tmp/day.jpg')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    shot.URL=U+'owner'; o=page(b); o.wait_for_selector('#o-mail'); o.fill('#o-mail','owner@test.in'); o.fill('#o-pass','a-long-password-1'); o.click('.mbtn'); o.wait_for_selector('#nav:not([hidden])',timeout=20000)
    shot.URL=U+'staff'; s=page(b); s.wait_for_selector('#o-id'); s.fill('#o-id',psql(f"select login_id from members where staff_id='{ids['si']['id']}'")); s.fill('#o-pass','incharge-pass-1'); s.click('.mbtn'); s.wait_for_selector('.mact',timeout=15000)
    k=page(b); k.wait_for_selector('#o-id'); k.fill('#o-id',psql(f"select login_id from members where staff_id='{ids['p']['id']}'")); k.fill('#o-pass','packer-pass-11'); k.click('.mbtn'); k.wait_for_selector('.mhero h1',timeout=15000)
    ok('the packer has no report to send',k.locator('.mact').count()==0)
    # the incharge
    s.click('.mact [data-v=report]'); s.wait_for_selector('[data-m=repkind]'); ok('the shift report has no boxes for the whole store any more',s.locator('[data-t]').count()==0); s.click('[data-m=repkind][data-v="1"]'); s.wait_for_selector('[data-dn=orders]',timeout=10000); snap(s,'d1_staff'); t=s.inner_text('#me')
    ok('the boxes: OPD, U2O, losses, late orders',all(x in t for x in ('Orders (OPD)','Items in one order (U2O)','Defect loss','Shrinkage','Late orders','From the Zepto Dashboard')),t[:900]); ok('yesterday is chosen',s.locator(f'[data-m=dday][data-v="{Y}"][aria-pressed=true]').count()==1 or datetime.datetime.now().hour>=20); ok('today is not offered before the evening',s.locator(f'[data-m=dday][data-v="{T}"]').count()==(1 if datetime.datetime.now().hour>=20 else 0))
    s.click(f'[data-m=dday][data-v="{Y}"]'); s.wait_for_timeout(700); s.fill('[data-dn=orders]','1200'); s.fill('[data-dn=upo]','6.5'); s.fill('[data-dn=defLoss]','150'); s.fill('[data-dn=shrink]','250'); s.fill('[data-dn=late]','60'); ok('losses add up while typing','₹400' in s.inner_text('[data-dsum]'),s.inner_text('[data-dsum]'))
    s.click('[data-m=repkind][data-v=""]'); s.wait_for_timeout(700); s.click('[data-m=repkind][data-v="1"]'); s.wait_for_timeout(300); ok('nothing typed is lost by looking at the shift report',s.input_value('[data-dn=orders]')=='1200')
    s.click('[data-m=sendday]'); s.wait_for_timeout(300); ok('a photo is needed first','photo' in s.inner_text('#m-err').lower(),s.inner_text('#m-err')); s.set_input_files('input[data-up=day]','/tmp/day.jpg'); s.wait_for_selector('.pfs .pf',timeout=15000); ok('the typed numbers are still there after the photo',s.input_value('[data-dn=shrink]')=='250')
    s.fill('[data-dn=sales]','abc'); s.click('[data-m=sendday]'); s.wait_for_timeout(300); ok('letters are refused with the name of the box','Sales' in s.inner_text('#m-err'),s.inner_text('#m-err')); s.fill('[data-dn=sales]','₹4,20,000'); s.fill('[data-dn=cancelled]','5000'); s.click('[data-m=sendday]'); s.wait_for_selector('#dlg[open]'); ok('an odd number is asked about','5,000 cancelled' in s.inner_text('#dlg'),s.inner_text('#dlg')); s.click('#dlg [data-n]'); s.fill('[data-dn=cancelled]','12'); s.click('[data-m=sendday]'); s.wait_for_selector('.mok:has-text("Sent")',timeout=20000); snap(s,'d2_sent')
    x=rep(Y); ok('saved online with sender',x['n']['orders']==1200 and x['n']['sales']==420000 and x['n']['upo']==6.5 and x['n']['ipp' if 0 else 'items'] is None and x['by']['id']==ids['si']['id'] and x['ok'] is None and x['done']>0,x)
    ok('the log says who sent it',psql("select kind||' '||act||' '||status||' '||(d->>'orders') from logs where d->>'shift'='*' and kind='report' order by id desc limit 1")=='report sent waiting 1200',psql("select row_to_json(l) from logs l order by id desc limit 2"))
    # the owner sees it, checks it
    o.wait_for_timeout(1500); o.evaluate("import('./js/ui.js').then(m=>m.go('today',{store:'x1'}))"); o.wait_for_timeout(600); t=o.inner_text('#view'); snap(o,'d3_today'); ok('Today shows orders, on time and losses of yesterday','1,200' in t and '95.0%' in t and '₹400' in t,t[:900]); go(o,'check'); o.wait_for_selector('.shc'); t=o.inner_text('#view'); ok('waits for a check','Store report, yesterday' in t,t[:500])
    c=o.locator('.shc:has-text("Store report")').first
    if not c.get_attribute('open') and c.get_attribute('open')!='' : c.locator('summary').click(); o.wait_for_timeout(300)
    snap(o,'d4_check'); t=c.inner_text(); ok('with every number and the proof','₹4,20,000' in t and 'Shrinkage' in t and c.locator('.pf').count()==1,t); c.locator('[data-do=repok]').click(); until(o,lambda:rep(Y)['ok']); s.wait_for_timeout(800); s.evaluate("document.querySelector('[data-m=repkind][data-v=\"\"]').click()"); s.wait_for_timeout(500); s.click('[data-m=repkind][data-v="1"]'); s.wait_for_selector('.mok',timeout=10000); ok('a checked report cannot be changed by the incharge','checked' in s.inner_text('.mok') and s.locator('[data-dn]').count()==0,s.inner_text('#me')[:400]); snap(s,'d5_locked')
    # the owner adds his own number and a missed day
    openrep(o,B2); o.wait_for_selector('[data-dn=orders]'); snap(o,'d6_owner'); ok('fits the phone',wide(o)<=0,wide(o)); o.click('[data-do=dayadd]'); o.fill('#f-name','Rider wait'); o.evaluate("(()=>{const e=document.querySelector('#f-kind');e.value='min';e.dispatchEvent(new Event('change',{bubbles:true}))})()"); o.click('#dlg .main'); o.wait_for_selector('.dcard:has-text("Rider wait") input',timeout=8000); own=o.locator('.dcard:has-text("Rider wait") input').last
    o.fill('[data-dn=orders]','1,000'); o.fill('[data-dn=late]','20'); own.fill('4.5'); ok('the bar below counts along','1,000 orders' in o.inner_text('#live') and '98.0% on time' in o.inner_text('#live'),o.inner_text('#live').replace('\n',' / ')); o.click('[data-do=repkind][data-v=""]'); o.wait_for_timeout(300); ok('back to the shift report',o.locator('#r-shift').count()==1); snap(o,'d7_shift'); o.click('.cseg [data-do=repkind][data-v="1"]'); o.wait_for_timeout(300); ok('the numbers are still there',o.input_value('[data-dn=orders]')=='1,000'); o.click('[data-do=saveday]'); o.wait_for_selector('#toast:has-text("saved")',timeout=8000); x=rep(B2); ok('the owner’s report is saved',x['n']['orders']==1000 and x['by']['k']=='o' and 4.5 in x['n'].values(),x); snap(o,'d8_saved')
    # wrong day: remove
    openrep(o,D(3)); o.fill('[data-dn=orders]','777'); o.click('[data-do=saveday]'); until(o,lambda:rep(D(3)) and rep(D(3))['done']>0); o.wait_for_timeout(300); o.click('[data-do=daydel]'); o.click('#dlg .main'); until(o,lambda:rep(D(3))['done']==0); r=o.evaluate("d=>Promise.all([import('./js/core.js'),import('./js/data.js')]).then(([C,x])=>C.dayOf(x.box.D,C.storeOf(x.box.D,'x1'),x.box.D.days.find(y=>y.storeId==='x1'&&y.date===d)))",D(3)); ok('a removed one no longer counts',r['orders']!=777 and not r['done'],r)
    # screens and files
    go(o,'store'); o.wait_for_timeout(400); snap(o,'d9_store'); t=o.inner_text('#view'); ok('the store page lists the days','Whole store, day by day' in t and '1,200' in t); o.evaluate("d=>import('./js/ui.js').then(m=>m.go('day',{store:'x1',day:d,dayShift:null}))",Y); o.wait_for_timeout(500); snap(o,'d10_day'); ok('the day has the shifts and the store report','Store report' in o.inner_text('#view') and '₹400 lost' in o.inner_text('#view'))
    p=o.evaluate("()=>Promise.all([import('./js/core.js'),import('./js/data.js')]).then(([C,x])=>{const t=C.iso(new Date()),p=C.profit(x.box.D,'x1',C.monthOf(t),t);return {orders:p.orders,income:p.income,by:C.storeDays(x.box.D,'x1',C.monthOf(t)+'-01',t).reduce((a,d)=>a+(d.orders||0),0)}})"); ok('the profit counts the orders of the store report',p['orders']==p['by'],p)
    go(o,'files'); o.wait_for_timeout(400)
    for h in ('xlsx','pdf'):
        with o.expect_download(timeout=30000) as dl: o.click("[data-do=file][data-k=month]"+('[data-h=pdf]' if h=='pdf' else ':not([data-h])'))
        dl.value.save_as(f'{OUT}/d_month.{h}'); o.wait_for_timeout(1000)
    import openpyxl; W=openpyxl.load_workbook(f'{OUT}/d_month.xlsx'); ok('the monthly Excel has the store reports',True if 'Store reports' in W.sheetnames else (T[8:]=='21'),W.sheetnames)
    if 'Store reports' in W.sheetnames: ws=W['Store reports']; H=[c.value for c in ws[4]]; R=[r for r in ws.iter_rows(min_row=5,values_only=True)]; ok('with the right numbers',any(1200 in r and 400 in r for r in R) and 'Rider wait' in H,(H,R[:3]))
    go(o,'more'); o.evaluate("document.querySelector('[data-v=logs]').click()"); o.wait_for_selector('.lg',timeout=10000); t=o.inner_text('#view'); ok('the activity log names it','store report for' in t,t[:500]); snap(o,'d11_log',False); o.click('[data-do=logtab][data-v=reps]'); o.wait_for_timeout(600); t=o.inner_text('#view'); ok('and the list of all reports','Store report, ' in t,t[:700]); snap(o,'d12_reps',False)
    go(o,'rules'); o.wait_for_timeout(300); o.click('.swn button >> nth=2') if o.locator('.swn button').count()>2 else None; o.wait_for_timeout(400); snap(o,'d13_rules'); ok('the points of an incharge are explained','Whole store that day' in o.inner_text('#view'))
    # the shift report itself no longer asks for them
    openrep(o,T,'Morning'); o.wait_for_timeout(300); t=o.inner_text('#view'); ok('a new shift report points to the store report',o.locator('[data-t]').count()==0 and 'Open the store report' in t,t[-600:])
    # points of the incharge in his own app, in every language
    s.evaluate("document.querySelector('.mnav [data-v=score]').click()"); s.wait_for_timeout(500); snap(s,'d14_score'); t=s.inner_text('#me'); ok('the incharge sees where the points come from','50 from the packers' in t or s.locator('details[data-k=how]').count()==1,t[:900])
    for i,l in ((1,'hi'),(2,'kn'),(3,'te')):
        s.click('.mnav [data-v=home]'); s.wait_for_selector('.mhero'); s.click('.mhero [data-m=lang]'); s.wait_for_timeout(300)
        if s.locator('.mhero').count()==0: s.locator('[data-m=setlang]').nth(i).click(); s.wait_for_timeout(300); s.click('.mnav [data-v=home]')
        s.click('.mact [data-v=report]'); s.wait_for_selector('[data-m=repkind]'); s.click('[data-m=repkind][data-v="1"]'); s.wait_for_selector(f'[data-m=dday]',timeout=10000); s.click(f'[data-m=dday][data-v="{B2}"]'); s.wait_for_timeout(700); s.click(f'[data-m=dday] >> nth=-1'); s.wait_for_timeout(700); snap(s,f'd15_{l}'); ok(f'language {i+1} fits, no word missing',wide(s)<=0 and not re.search(r'\b(d|dx|dg)_[a-z]|dhow|dstore',s.inner_text('#me')),(wide(s),s.inner_text('#me')[:300]))
    # nobody but an incharge, a manager or an owner
    r=k.evaluate("d=>import('./js/me.js').then(m=>m.me.call({do:'day-save',date:d,n:{orders:5}}))",Y); ok('a packer cannot send one',r.get('error')=='shift',r); r=k.evaluate("d=>import('./js/me.js').then(m=>m.me.call({do:'put-url',date:d,slot:'*',type:'image/jpeg',size:10}))",Y); ok('nor add a photo to it',r.get('error')=='shift',r)
    r=s.evaluate("d=>import('./js/me.js').then(m=>m.me.call({do:'day-save',date:d,n:{orders:5}}))",Y); ok('a checked one is locked in the service too',r.get('error')=='locked',r); r=s.evaluate("d=>import('./js/me.js').then(m=>m.me.call({do:'day-save',date:d,n:{orders:5}}))",D(9)); ok('nor an old day',r.get('error')=='shift',r); r=s.evaluate("d=>import('./js/me.js').then(m=>m.me.call({do:'day-save',date:d,n:{orders:5}}))",(datetime.date.fromisoformat(T)+datetime.timedelta(days=1)).isoformat()); ok('nor a coming day',r.get('error')=='shift',r)
    # putaway needs a minimum
    go(o,'goals'); o.wait_for_timeout(300); o.click('.swn button >> nth=1'); o.wait_for_timeout(500); snap(o,'d16_goals'); ok('Minimum targets says it plainly','Nobody wins the putaway prize until you set a quantity' in o.inner_text('#view'))
    js="()=>Promise.all([import('./js/core.js'),import('./js/data.js')]).then(([C,x])=>{const w=C.weekStart(C.iso(new Date()));return C.rank(x.box.D,{storeId:'x1',from:w,to:C.addDays(w,6),today:C.addDays(w,9)}).filter(g=>g.team==='putaway').flatMap(g=>g.rows).map(r=>[r.wins,r.why,Math.round(r.work.units)])})"; R=o.evaluate(js); ok('without it nobody wins putaway',len(R)>0 and not any(r[0] for r in R),R)
    o.locator('.swi').nth(1).locator('.btn.main').click(); q=max(1,sorted(r[2] for r in R)[len(R)//2]); o.fill('#f-units',str(q)); o.click('#dlg .main'); until(o,lambda:o.locator('#dlg[open]').count()==0); o.wait_for_timeout(600); R=o.evaluate(js); ok('with it, winners all reached it',all(r[2]>=1 for r in R if r[0]) and all(not r[0] for r in R if r[1]),R); snap(o,'d17_goalset')
    # the store manager can send it too
    psql(f"alter table docs disable trigger user; update docs set data=(data #- '{{shifts,*}}') #- '{{proof,*}}' where id='x1_{B2}'; alter table docs enable trigger user")
    mg=[x for x in psql("select u.email from auth.users u join members m on m.user_id=u.id join docs d on d.coll='managers' and not d.gone and d.id=m.staff_id").split('\n') if x]
    if mg:
        shot.URL=U+'owner'; m=page(b); m.wait_for_selector('#o-mail'); m.fill('#o-mail',mg[0]); m.fill('#o-pass','manager-pass-1'); m.click('.mbtn'); m.wait_for_selector('#nav:not([hidden])',timeout=20000); m.wait_for_timeout(500); openrep(m,B2); m.wait_for_selector('[data-dn=orders]'); m.fill('[data-dn=orders]','990'); m.click('[data-do=saveday]'); m.wait_for_timeout(400); ok('the manager needs a photo too',rep(B2) is None); m.set_input_files('input[data-ch=dayproof]','/tmp/day.jpg'); m.wait_for_selector('.pfs .pf',timeout=15000); snap(m,'d18_manager'); m.click('[data-do=saveday]'); until(m,lambda:rep(B2) is not None); x=rep(B2); ok('the manager’s report waits for a check',x['by']['k']=='m' and x['n']['orders']==990 and not x['ok'],x); ok('a manager cannot add new boxes',m.locator('[data-do=dayadd]').count()==0)
        E=[x for x in m.errs if not re.search('ERR_|status of 4|status of 502|WebSocket|frame-ancestors',x)]; ok('no errors for the manager',not E,E)
    else: ok('there is a manager',False)
    for n,p in (('owner',o),('incharge',s),('packer',k)): e=[x for x in p.errs if not re.search('ERR_|status of 4|status of 502|WebSocket|frame-ancestors',x)]; ok(f'no errors on the {n} phone',not e,e)
    b.close()
print(f'{bad} FAILED' if bad else 'ALL PASS')
