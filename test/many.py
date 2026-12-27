# Add many people: the headings and the work types, 35 people at once, a list read twice, and shifts that come only from the roster. Run after new2.py.
import json, subprocess, os, sys, time, datetime
import shot; from shot import *; import openpyxl
U='http://127.0.0.1:8790/'; bad=0; OUT='/tmp/many'; os.makedirs(OUT,exist_ok=True); st=json.load(open('/tmp/new/state.json')); ids=st['ids']
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,'' if v else str(x)[:500],flush=True)
def psql(q): return subprocess.run(['psql','-h','/tmp','-p','5544','-U','postgres','-Atc',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
def snap(p,n,full=False): p.wait_for_timeout(420); p.screenshot(path=f'{OUT}/{n}.png',full_page=full)
def go(p,h,ms=350): p.evaluate(f"location.hash='{h}'"); p.wait_for_timeout(ms)
def until(p,js,ms=15000):
    t=time.time()
    while time.time()-t<ms/1000:
        if p.evaluate('()=>!!('+js+')'): return True
        p.wait_for_timeout(60)
    raise Exception('never: '+js)
def book(name,*sheets):
    wb=openpyxl.Workbook(); wb.remove(wb.active)
    for i,rows in enumerate(sheets):
        ws=wb.create_sheet(f'S{i}'); [ws.append(r) for r in rows]
    wb.save(f'/tmp/{name}.xlsx'); return f'/tmp/{name}.xlsx'
def who(name): return json.loads(psql(f"select data || jsonb_build_object('id',id) from docs where coll='staff' and data->>'name'='{name}'") or '{}')
T=datetime.date.today(); iso=lambda d:d.isoformat(); MON=T-datetime.timedelta(days=T.weekday())
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    def owner(mail,pw_,dark=False): shot.URL=U+'owner'; o=page(b,dark=dark); o.wait_for_selector('#o-mail'); o.fill('#o-mail',mail); o.fill('#o-pass',pw_); o.click('.mbtn'); shot.inside(o); o.wait_for_timeout(900); return o
    def staff(sid,pw_): shot.URL=U+'staff'; s=page(b); s.wait_for_selector('#o-id'); s.fill('#o-id',sid); s.fill('#o-pass',pw_); s.click('.mbtn'); return s
    o=owner('owner@test.in','a-long-password-1',dark=True); o.evaluate("async()=>{const u=await import('./js/ui.js');u.ui.store='x1'}"); go(o,'staff'); o.click('[data-v=list]'); o.click('[data-do=bulk]'); o.wait_for_selector('[data-ch=mfile]',state='attached'); snap(o,'a_empty')
    o.click('[data-do=mpaste]'); t=o.inner_text('#dlg'); ok('the screen asks for the work type and never for a shift','work type' in t and 'roster' in t and not any(w in t+o.get_attribute('#f-text','placeholder') for w in ('Morning','Evening','Night')),t); o.click('#dlg [data-do=close]')
    up='[data-ch=mfile] >> nth=0'; say=lambda p=o: p.inner_text('#view'); found=lambda k,p=o: until(p,f"document.querySelectorAll('.mp').length==={k}")
    o.set_input_files(up,book('people',[['Kondapur store'],['Staff list December 2026'],[],['S.No','Mobile No.','Designation','Shift','Emp ID','Employee Name','Bank account no','Gross salary'],[1,9845011101,'Picker','Morning','E1','Zoya Ahmed',50100123456789,16000],[2,'98450 11102','Put-away','Evening','E2','Zubin Rao',50100123456780,15500],[3,9845011103,'Shift In-charge','Night','E3','Zara Pinto',50100123456781,21000],[4,'','House keeping','','E4','Zeenat Bi','',12000],['','','','','','Total','',64500]],[['Name'],['Someone Else']]))
    found(4); v=o.inner_text('.list.people'); snap(o,'b_file',True)
    ok('each heading goes to its place',all(x in v for x in ('Packer, 9845011101, ₹16,000','Putaway, 9845011102, ₹15,500','Shift incharge, 9845011103, ₹21,000','Housekeeping, ₹12,000','Also: bank')),v)
    said=say(); ok('it says how many of each work type, and that the shift is left out',all(x in said for x in ('4 people found','1 packer, 1 putaway, 1 shift incharge, 1 housekeeping','shift column is left out')),said); ok('the other sheet can be read too','Read the other sheet too: 1 person' in said,said); o.click('[data-do=mmore]'); found(5); ok('and is','Someone Else' in say() and '1 without a work type' in say(),say()); o.click('[data-i="4"][data-do=medit]'); o.click('#dlg button:has-text("Leave out")'); o.wait_for_timeout(500); snap(o,'c_out'); o.locator('button:visible:has-text("Leave out")').last.click(); found(4)
    n0=psql("select count(*) from docs where coll='staff'"); o.click('[data-do=msave]'); o.wait_for_selector('#dlg [data-do=copyall]',timeout=20000); d=o.inner_text('#dlg'); snap(o,'d_logins'); ok('logins for the three with an app, none for housekeeping',all(n in d for n in ('Zoya Ahmed','Zubin Rao','Zara Pinto')) and 'Zeenat' not in d,d); o.click('#dlg [data-do=copyall]'); L=o.evaluate('navigator.clipboard.readText()'); o.click('#dlg [data-do=close]')
    P={n:who(n) for n in ('Zoya Ahmed','Zubin Rao','Zara Pinto','Zeenat Bi')}; ok('saved with the right work type and no shift',[(p['team'],p['shift']) for p in P.values()]==[('packer',''),('putaway',''),('si',''),('house','')],P); ok('saved with the right pay and mobile',[psql(f"select data->>'amount' from docs where coll='pay' and id='{p['id']}'") for p in P.values()]==['16000','15500','21000','12000'] and P['Zubin Rao']['phone']=='9845011102' and P['Zoya Ahmed']['code']=='E1',P)
    # a staff list as made from the Zepto rosters: 35 people, roster roles, some without a mobile or pay
    H=['S.No','Employee Name','Employee Code','Shift','Shift Timing','Roster Role','Work Type','Phone Number','Salary (₹)','Remarks']; role=lambda i:'FR_IB Associate' if i%4==0 else 'FR_Packer' if i%4==1 else 'FR_Associate_R' if i%4==2 else 'FR_Associate'
    R=[[i+1,f'QTEST {chr(65+i//26)}{chr(65+i%26)} KUMAR',f'EMP{i:07d}',('First','Second','Night')[i%3],'6 AM - 3 PM',role(i),None,9845020000+i if i%3 else None,20000+i*100 if i%3 else None,None if i%3 else 'Not in salary sheet'] for i in range(35)]
    z=book('zepto',[H]+R,[H,[1,'QTEST DH','EMP9','First','','DH_IB Associate_NAPS_MIGRANTS']]); view=lambda: (go(o,'staff'),o.click('[data-v=list]'),o.click('[data-do=bulk]'))
    view(); o.set_input_files(up,z); found(35); s=say(); snap(o,'m_zepto'); ok('Zepto roster roles: 26 packers and 9 putaway','35 people found' in s and '26 packers, 9 putaway' in s,s[:900]); t0=time.time(); o.click('[data-do=msave]'); o.wait_for_selector('#dlg [data-do=copyall]',timeout=90000); x=o.inner_text('#dlg'); print('   35 logins in %.1f s'%(time.time()-t0)); snap(o,'n_35'); ok('all 35 get a login',psql("select count(*) from members m join docs d on d.coll='staff' and d.id=m.staff_id where d.data->>'name' like 'Qtest %'")=='35',x[-300:]); ok('saved once each, with no shift',psql("select count(*)||','||count(distinct data->>'name')||','||count(*) filter (where data->>'shift'='') from docs where coll='staff' and data->>'name' like 'Qtest %'")=='35,35,35'); o.click('#dlg [data-do=close]')
    view(); o.set_input_files(up,z); found(35); ok('the same file again adds nobody','no new logins' in o.inner_text('.save') and o.locator('.mp .tag').count()==35,o.inner_text('.save')); o.click('[data-do=mclear]')
    o.set_input_files(up,book('same',[['Name','Work type','Mobile'],['Zoya Ahmed','Packer','9845099999']])); found(1); s=say(); ok('the same name with another number is not added by itself','Someone with this name is in the app' in s and '0 people' in o.inner_text('.save'),s); snap(o,'o_twin'); o.click('[data-do=mclear]')
    # headings that are work types, pasted and in columns
    o.click('[data-do=mpaste]'); o.fill('#f-text','Packers\nZiya Khan\nZaid Ali\n\nPutaway\nZen Das'); o.click('#dlg .btn.main'); found(3); s=say(); ok('names under a work type heading','2 packers, 1 putaway' in s,s); o.click('[data-do=mclear]'); o.set_input_files(up,book('side',[['Packers','Putaway'],['Ziya Khan','Zen Das'],['Zaid Ali',None]])); found(3); v=o.inner_text('.list.people'); ok('names in columns under Packers and Putaway','2 packers, 1 putaway' in say(),v); snap(o,'e_side'); o.click('[data-do=mclear]'); go(o,'staff'); o.click('[data-v=list]')
    # the person form
    o.fill('#pfind','Zoya'); o.wait_for_timeout(500); snap(o,'f_list'); ok('the list says that the shift comes from the roster','shift by roster' in o.inner_text('[data-list=people]'),o.inner_text('[data-list=people]')); o.evaluate("async i=>{const m=await import('./js/ui.js');m.go('person',{person:i})}",P['Zoya Ahmed']['id']); o.wait_for_timeout(400); snap(o,'g_person'); o.click('[data-do=editstaff]'); o.wait_for_selector('#f-shift',state='attached'); ok('editing keeps "By roster"',o.input_value('#f-shift')=='' and 'By roster' in o.inner_text('#dlg'),o.inner_text('#dlg')); o.fill('#f-phone','98450 11109'); o.click('#dlg .btn.main'); o.wait_for_timeout(900); ok('changing a mobile number does not set a shift',who('Zoya Ahmed')['shift']=='' and who('Zoya Ahmed')['phone']=='98450 11109',who('Zoya Ahmed'))
    # report: nobody is marked in a shift by themselves
    def marks(shift,date): return o.evaluate("async a=>{const u=await import('./js/ui.js');Object.assign(u.ui.rep,{storeId:'x1',date:a[1],shift:a[0],dirty:false,draft:null,key:''});u.go('report');u.render(true);return Object.keys(u.ui.rep.draft.people)}",[shift,date])
    psql(f"update docs set data=data #- '{{shifts}}' where coll='days' and id='x1_{iso(T)}'"); o.reload(); shot.inside(o); o.wait_for_timeout(1500)
    new=[P[n]['id'] for n in ('Zoya Ahmed','Zubin Rao','Zara Pinto')]; ok('with no shift they are in no report by themselves',not any(i in marks(s,iso(T)) for i in new for s in ('Morning','Evening','Night'))); x=o.inner_text('#view'); ok('and the report names them, with the way to the roster','no shift for this day' in x and 'Zoya Ahmed' in x and 'Open roster' in x,x[-900:]); o.evaluate("[...document.querySelectorAll('.note')].pop().scrollIntoView({block:'center'})"); snap(o,'h_report')
    # their own app before the roster
    import re; m=re.search(r'Zoya Ahmed.*?(FM\d{6}).*?(?:password|Password)[^\n:]*:\s*(\S+)',L,re.S); s1=staff(m[1],m[2]); s1.wait_for_selector('text=Choose your own password',timeout=15000); s1.fill('#o-pass','zoya-own-pass-1'); s1.click('.mbtn'); s1.wait_for_selector('.mhero h1',timeout=20000); s1.wait_for_timeout(600); x=s1.inner_text('.mday'); snap(s1,'i_staff_before'); ok('their app says the shift is not set yet','Shift not set yet' in x and 'Morning' not in x,x)
    # the roster gives the shift
    o.evaluate("async()=>{const u=await import('./js/ui.js');u.ui.store='x1'}"); go(o,'roster',900); snap(o,'j_roster',True); f=book('roster',[['Name']+[(MON+datetime.timedelta(days=i)).strftime('%d-%b-%Y') for i in range(7)],['Zoya Ahmed']+['Evening']*6+['Off'],['Zubin Rao']+['Night']*6+['Off'],['Zara Pinto']+['Morning']*6+['Off']]); o.set_input_files('.rsup input[accept*=xlsx]',f); o.wait_for_selector('[data-r=save]',timeout=15000); o.click('[data-r=save]'); o.wait_for_selector('#toast:has-text("Roster saved")',timeout=20000); o.wait_for_timeout(2500)
    ok('the roster sets the shift of each new person',[who(n)['shift'] for n in ('Zoya Ahmed','Zubin Rao','Zara Pinto')]==['Evening','Night','Morning'],[who(n)['shift'] for n in P]); o.reload(); shot.inside(o); o.wait_for_timeout(1500); D=[i in marks(s,iso(T)) for i,s in zip(new,('Evening','Night','Morning'))]; ok('and each is in the right report',all(D) and new[0] not in marks('Morning',iso(T)),D)
    s1.reload(); s1.wait_for_selector('.mday',timeout=20000); s1.wait_for_timeout(900); x=s1.inner_text('.mday'); snap(s1,'k_staff_after'); ok('their app shows it','Evening' in x or T.weekday()==6,x)
    # a manager: no pay on the screen
    k=owner(psql(f"select login_id from members where staff_id='{ids['m']['id']}'"),'manager-pass-1'); go(k,'staff'); k.click('[data-v=list]'); k.click('[data-do=bulk]'); k.set_input_files(up,'/tmp/people.xlsx'); found(4,k); v=say(k); snap(k,'l_manager'); ok('a manager sees no pay, not even from the file','16,000' not in v and '16000' not in v and 'salary' not in v.lower() and 'In the app' in v,v)
    for n,p in (('owner',o),('staff',s1),('manager',k)): e=[x for x in p.errs if 'ERR_' not in x and 'status of 4' not in x and 'WebSocket' not in x and 'frame-ancestors' not in x]; ok(f'no errors on the {n} phone',not e,e[:3])
    b.close()
print('ALL PASS' if not bad else f'{bad} FAILED')
