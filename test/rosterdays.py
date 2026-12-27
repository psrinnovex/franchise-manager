# The daily roster photo: shifts, weekly offs on their dates, attendance and Zepto IDs, from the sheet with coloured buttons. Run after new2.py.
import json, subprocess, os, time, datetime, random, cv2
import shot, mksheet; from shot import *; import openpyxl
U='http://127.0.0.1:8790/'; bad=0; OUT='/tmp/rosterdays'; os.makedirs(OUT,exist_ok=True); st=json.load(open('/tmp/new/state.json')); ids=st['ids']
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,'' if v else str(x)[:700],flush=True)
def psql(q): return subprocess.run(['psql','-h','/tmp','-p','5544','-U','postgres','-Atc',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
def snap(p,n,full=True): p.wait_for_timeout(420); p.screenshot(path=f'{OUT}/{n}.png',full_page=full)
def until(p,js,ms=180000):
    t=time.time()
    while time.time()-t<ms/1000:
        if p.evaluate('()=>!!('+js+')'): return True
        p.wait_for_timeout(100)
    return False
iso=lambda d:d.isoformat(); T=datetime.date.fromisoformat(st['T']); MON=T-datetime.timedelta(days=T.weekday()); day=lambda i:MON+datetime.timedelta(days=i); SHIFTS=['Morning','Evening','Night']; NXW=iso(day(7))
psql("delete from docs where coll='rosters'"); psql("update docs set data=data-'off'-'code' where coll='staff' and data->>'storeId'='x1'")
P=json.loads(psql("select jsonb_agg(jsonb_build_object('id',id,'n',data->>'name','t',data->>'team','s',data->>'shift') order by data->>'name') from docs where coll='staff' and not gone and data->>'storeId'='x1' and data->>'active'<>'false' and data->>'team' in ('packer','putaway') and data->>'shift'<>''"))
to=dict(zip(SHIFTS,SHIFTS[1:]+SHIFTS[:1])); r=random.Random(7); role=lambda t:'FR_IB Associate' if t=='putaway' else 'FR_Packer'; past=T.weekday()   # days of this week that are over
WORD={'Morning':('FIRST SHIFT ROSTER','1st Shift B 7AM 4PM'),'Evening':('Second Shift Roster','2nd Shift B 3PM 12AM'),'Night':('NIGHT SHIFT ROSTER','3rd Shift B 11PM 8AM')}
COL=[day(i) for i in (0,1,2,3,4,5,7)]; HEAD=[d.strftime('%d-%m-%Y') for d in COL]   # Sunday is missing, as in the real sheet
def marks(i):
    m=[r.choice('PPPPAL') if k<past else '.' for k in range(7)]; o=i%7
    m[o]='O'
    if i==1 and past>2: m[(o+2)%past]='.'
    return ''.join(m)
for i,p in enumerate(P): p['code']=f'EMP10{41000+i*37:05d}'; p['m']=marks(i); p['to']=to[p['s']]
HOW={'Morning':'clean','Evening':'blur','Night':'photo'}
row=lambda p:(p['n'].upper(),p['code'],role(p['t']),WORD[p['to']][1],p['m'])
def make(s,how,name,extra=[]): mksheet.hurt(mksheet.sheet([row(p) for p in P if p['to']==s]+extra,HEAD,WORD[s][0]),how,f'{OUT}/{name}')
for s in SHIFTS: make(s,HOW[s],f'{s}.jpg',[('SWARNA DEVI','EMP0192999','DH_CC Associate','OB Shift 9AM 6PM','PP....O')] if s=='Morning' else [])
def doc(w): return json.loads(psql(f"select data from docs where coll='rosters' and id='x1_{w}'") or '{}')
DONE="!document.querySelector('.rsup .mut[data-st=\"*\"]') && ![...document.querySelectorAll('.rsslot [data-st]')].some(e=>/Reading/.test(e.innerText)) && document.querySelector('.rsslot .btn') || document.querySelector('#dlg').open"
def put(p,slot,*f): p.set_input_files(f'[data-rf="{slot}"]',[f'{OUT}/{x}' for x in f]); p.wait_for_timeout(300)
def save(p): p.click('[data-r=save]'); q=until(p,"/Roster saved/.test(document.querySelector('#toast').innerText) && !document.querySelector('.rssave')",30000); p.wait_for_timeout(1800); return q
def slots(p): return [x.replace('\n',' ') for x in p.locator('.rsslot').all_inner_texts()]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    def owner(mail,pw_,dark=False): shot.URL=U+'owner'; o=page(b,dark=dark); o.wait_for_selector('#o-mail'); o.fill('#o-mail',mail); o.fill('#o-pass',pw_); o.click('.mbtn'); o.wait_for_selector('#nav:not([hidden])',timeout=20000); o.wait_for_timeout(900); return o
    print('--- owner'); o=owner('owner@test.in','a-long-password-1'); o.evaluate("async()=>{const u=await import('./js/ui.js');u.ui.store='x1'}"); o.evaluate("location.hash='roster'"); o.wait_for_timeout(600)
    put(o,'*','Night.jpg','Morning.jpg','Evening.jpg'); t0=time.time(); ok('the missing Sunday is asked',until(o,DONE) and 'One day is missing' in o.inner_text('#dlg'),o.inner_text('#dlg')[:300]); snap(o,'a1_gap',False); o.click('#dlg [data-y]'); o.wait_for_timeout(300); ok('only once for all three photos',until(o,DONE) and not o.evaluate("document.querySelector('#dlg').open"),o.inner_text('#dlg')[:200]); print('   three photos read in',round(time.time()-t0),'s')
    ok('every photo goes to its own shift, clear, blurred or tilted',[f"{sum(p['to']==s for p in P)} found" in x for s,x in zip(SHIFTS,slots(o))]==[True]*3,slots(o)); snap(o,'a2_read'); c=o.inner_text('.rschk'); ok('only the one who is not staff is asked, with a piece of the photo','SWARNA DEVI' in c and o.locator('[data-ro-who]').count()==1 and o.evaluate("document.querySelector('.rschk .rscut').naturalWidth>60"),c[:300]); o.click('.rschk [data-ro-who] >> xpath=..') if False else None
    d=o.inner_text('.rsdays'); ok('the days are counted',f"Present" in d and 'Week off in the next week' in d,d); print('  ',d.replace('\n',' | ')[:700])
    o.locator('.rsslot >> nth=1').locator('summary').click(); o.wait_for_timeout(300); snap(o,'a3_names'); x=next(p for p in P if p['to']=='Evening'); o.click(f'.mkd[data-id="{x["id"]}"][data-d="{iso(MON)}"]'); o.wait_for_timeout(400); ok('one day opens with that row of the photo',o.evaluate("document.querySelector('#dlg').open && document.querySelector('.rsrow img').naturalWidth>300")); snap(o,'a4_day',False); o.click('#dlg [data-n]')
    ok('nothing is saved yet',psql("select count(*) from docs where coll='rosters'")=='0'); ok('saved',save(o),o.inner_text('#toast')); R=doc(iso(MON)); N=doc(NXW); wrong=[]
    for p in P:
        for k,(q,m) in enumerate(zip(COL,p['m'])):
            q=iso(q); W=N if k==6 else R; plan=W.get('p',{}).get(p['id'],{}).get(q); mk=(W.get('m',{}).get(p['id'],{}).get(q) or {}).get('a')
            if m=='O' and plan!='O': wrong.append((p['n'],q,'off',plan))
            if m!='O' and k<6 and plan!=p['to']: wrong.append((p['n'],q,'shift',p['to'],plan))
            want=m if m in 'PALH' or (m=='O' and q<=iso(T)) else None
            if mk!=want: wrong.append((p['n'],q,'mark',want,mk))
    ok('shifts, weekly offs and attendance are all right, person by person and day by day',not wrong,wrong[:8]); ok('the weekly off of the next Monday is in the next week',all(N['p'][p['id']]=={NXW:'O'} for p in P if p['m'][6]=='O') and len(N['p'])==sum(p['m'][6]=='O' for p in P),N.get('p')); ok('and that alone does not count as a roster for the next week',o.evaluate("async()=>{const C=await import('./js/core.js'),d=await import('./js/data.js');return C.rosterSet(d.box.D,'x1','"+NXW+"')}")==False)
    codes={k:v for k,v in (l.split('|') for l in psql("select id,data->>'code' from docs where coll='staff' and data->>'storeId'='x1' and data->>'code'<>''").split('\n') if l)}; ok('Zepto IDs are added to staff who had none, and all are right',len(codes)>=sum(p['to']=='Morning' for p in P) and all(codes.get(p['id'],p['code'])==p['code'] for p in P),[(p['n'],p['code'],codes.get(p['id'])) for p in P if codes.get(p['id'],p['code'])!=p['code']])
    at=o.evaluate("async(a)=>{const C=await import('./js/core.js'),d=await import('./js/data.js');return Object.fromEntries(a[0].map(i=>[i,C.attendance(d.box.D,i,a[1],a[2]).days]))}",[[p['id'] for p in P],iso(MON),iso(day(6))])
    dd=json.loads(psql(f"select coalesce(jsonb_object_agg(data->>'date',data->'shifts'),'{{}}') from docs where coll='days' and not gone and data->>'storeId'='x1' and data->>'date'>='{iso(MON)}'")); did=lambda i,q: next((m['a'] for sh in dd.get(q,{}).values() for j,m in (sh.get('people') or {}).items() if j==i and any(m.get(k) is not None for k in ('items','orders','units','ipp','util')) and m.get('a') in ('P','H')),'')
    off=[(p['n'],iso(COL[k]),p['m'][k],at[p['id']].get(iso(COL[k]))) for p in P for k in range(past) if p['m'][k] in 'PALO' and at[p['id']].get(iso(COL[k]))!=(did(p['id'],iso(COL[k])) or p['m'][k].replace('L','U'))]; ok('attendance follows the photo, and only work in a shift report is stronger',not off,off[:6])
    cl=o.evaluate("async()=>{const C=await import('./js/core.js'),d=await import('./js/data.js'),u=await import('./js/ui.js');return C.checks?C.checks(d.box.D,u.today(),new Date()).filter(x=>/^clash-/.test(x.key)).map(x=>x.title+': '+x.why):null}") if False else None
    F=json.loads(psql(f"select data from shared where coll='feed' and id='{x['id']}'")); ok('the person sees it in the Staff app',all((F['days'].get(iso(COL[k])) or [None])[0]==at[x['id']].get(iso(COL[k])) for k in range(past)),[F['days'],x['m']]); o.evaluate("location.hash='staff'"); o.evaluate("async()=>{const u=await import('./js/ui.js');u.ui.staffTab='attend';u.render()}"); o.wait_for_timeout(500); snap(o,'a5_attend'); ok('the activity log says it','attendance' in o.evaluate("async()=>{return ''}") or int(psql("select count(*) from logs where kind='roster' and (d->>'m')::int>0") or 0)>0,psql("select kind,d from logs where kind='roster' limit 3"))
    print('--- the next day'); q=next(p for p in P if p['to']=='Morning' and '.' in p['m'][:past]) if any(p['to']=='Morning' and '.' in p['m'][:past] for p in P) else next(p for p in P if p['to']=='Morning'); old=q['m']; k=next((i for i in range(past) if old[i]=='.'),0); q['m']=old[:k]+'A'+old[k+1:]; make('Morning','clean','Morning2.jpg'); o.evaluate("location.hash='roster'"); o.wait_for_timeout(500)
    if 'Next' in o.inner_text('.rsw2'): o.click('.rsw2 button >> nth=0'); o.wait_for_timeout(400)
    put(o,'Morning','Morning2.jpg'); until(o,DONE); o.evaluate("document.querySelector('#dlg').open") and o.click('#dlg [data-y]'); until(o,DONE); ok('the newer sheet changes only what is new','1 person changed' in o.inner_text('.rssave'),o.inner_text('.rssave')); ok('nobody is asked again',o.locator('[data-ro-who]').count()==0); save(o); ok('and that day is saved',doc(iso(MON))['m'][q['id']][iso(COL[k])]['a']=='A')
    print('--- by hand'); z=P[0]; o.click('[data-r=brush][data-v="m:H"]'); o.wait_for_timeout(200); o.locator(f'.rsc[data-id="{z["id"]}"][data-d="{iso(MON)}"]').click(); o.wait_for_timeout(200); f=iso(day(6)); f>iso(T) and o.locator(f'.rsc[data-id="{z["id"]}"][data-d="{f}"]').click(); o.wait_for_timeout(200); ok('a day that has not come cannot be half a day',f<=iso(T) or 'not come yet' in o.inner_text('#toast'),o.inner_text('#toast')); snap(o,'b1_hand'); save(o); ok('a half day marked by hand',doc(iso(MON))['m'][z['id']][iso(MON)]['a']=='H')
    print('--- Excel'); wb=openpyxl.Workbook(); w=wb.active; w.append(['Second Shift Roster']); w.append(['S.L NO','EmployeeName','EmployeeCode','Role','shift Timing']+COL)
    for i,p in enumerate([p for p in P if p['to']=='Evening']): w.append([i+1,*row(p)[:4]]+[{'P':'Present','A':'Absent','L':'Leave','O':'Week Off'}.get(c) for c in p['m']])
    wb.save(f'{OUT}/eve.xlsx'); put(o,'Evening','eve.xlsx'); until(o,DONE); o.evaluate("document.querySelector('#dlg').open") and o.click('#dlg [data-y]'); until(o,DONE); s=o.inner_text('.rssave'); ok('the same sheet as Excel changes nothing new, only the half day by hand',('already has' in s) or ('1 person changed' in s and z['to']=='Evening'),s); o.click('[data-r=undo]')
    ok('no errors',not [e for e in o.errs if 'agent' not in e],o.errs)
    print('--- shift incharge'); shot.URL=U+'staff'; k=page(b,dark=True); k.wait_for_selector('#o-id'); k.fill('#o-id',psql(f"select login_id from members where staff_id='{ids['si']['id']}'")); k.fill('#o-pass','incharge-pass-1'); k.click('.mbtn'); k.wait_for_selector('.mnav',timeout=20000); k.wait_for_timeout(900); k.evaluate("()=>{const x=document.querySelector('.mact [data-v=roster]');x&&x.click()}"); k.wait_for_timeout(400); k.click('[data-m=rstab][data-v=team]'); until(k,"document.querySelector('.rsslot')")
    n=next(p for p in P if p['to']=='Night'); j=0; was=n['m']; n['m']=('A' if was[0]!='A' else 'P')+was[1:]; make('Night','tilted','Night2.jpg'); put(k,'Night','Night2.jpg'); until(k,DONE); k.evaluate("document.querySelector('#dlg').open") and k.click('#dlg [data-y]'); until(k,DONE); snap(k,'c1_incharge'); ok('the incharge uploads a tilted photo',f"{sum(p['to']=='Night' for p in P)} found" in slots(k)[2],slots(k)); ok('and saves the new day',save(k) and doc(iso(MON))['m'][n['id']][iso(MON)]['a']==n['m'][0],k.inner_text('#toast')); ok('it says who',doc(iso(MON))['by']['name']==ids['si']['name'],doc(iso(MON))['by']); ok('no errors in the staff app',not [e for e in k.errs if 'agent' not in e],k.errs)
print('ALL PASS' if not bad else f'{bad} FAILED')
