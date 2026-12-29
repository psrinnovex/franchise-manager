# Salary: the whole salary, less only an absence and that month's attendance bonus. Run after new2.py.
import json, subprocess, os, re, datetime
import shot; from shot import *
U='http://127.0.0.1:8790/'; bad=0; OUT='/tmp/new9'; os.makedirs(OUT,exist_ok=True); st=json.load(open('/tmp/new/state.json')); ids=st['ids']; A=ids['p']['id']
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,'' if v else str(x)[:700],flush=True)
def psql(q): return subprocess.run(['psql','-h','/tmp','-p','5544','-U','postgres','-Atc',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
def snap(p,n,full=True): p.wait_for_timeout(420); p.screenshot(path=f'{OUT}/{n}.png',full_page=full)
def go(p,h,ms=400): p.evaluate(f"location.hash='{h}'"); p.wait_for_timeout(ms)
def again(p): p.reload(); shot.inside(p); p.wait_for_timeout(1500)
T=datetime.date.today(); MON=f'{T:%Y-%m}'
ROW="async i=>{const c=await import('./js/core.js'),d=await import('./js/data.js'),s=c.staffOf(d.box.D,i);return c.payrollRow(d.box.D,s,'%s',null,0)}"%MON
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    shot.URL=U+'owner'; o=page(b); o.wait_for_selector('#o-mail'); o.fill('#o-mail','owner@test.in'); o.fill('#o-pass','a-long-password-1'); o.click('.mbtn'); shot.inside(o); o.wait_for_timeout(1200)
    # a well paid person with everything switched on from before, and a cut already typed for this month
    psql(f"update docs set data=data||'{{\"mode\":\"monthly\",\"amount\":30000,\"att\":1000,\"pf\":true,\"esi\":true,\"less\":900,\"lessName\":\"Room rent\",\"extra\":0,\"hist\":[],\"from\":\"\"}}'::jsonb where coll='pay' and id='{A}'")
    psql(f"delete from docs where coll='advances' and data->>'staffId'='{A}'"); psql(f"update docs set data=jsonb_set(data,'{{shifts}}',(select coalesce(jsonb_object_agg(k,case when v->'people' ? '{A}' then jsonb_set(v,'{{people,{A},a}}','\"P\"') else v end),'{{}}') from jsonb_each(data->'shifts') e(k,v))) where coll='days' and data->>'date' like '{MON}%' and not gone")
    again(o); r=o.evaluate(ROW,A); ok('nobody absent: the whole ₹30,000, no PF, ESI, tax or room rent',r['gross']-r['ot']==30000 and r['net']==r['gross'] and not any(r[k] for k in ('pf','esi','pt','less','fine','er')) and r['at']['A']==0,r)
    # one absent day
    d=psql(f"select id||' '||k from docs, jsonb_each(data->'shifts') e(k,v) where coll='days' and not gone and data->>'date' like '{MON}%' and v->'people' ? '{A}' order by 1 limit 1").rsplit(' ',1); psql(f"update docs set data=jsonb_set(data,'{{shifts,{d[1]},people,{A},a}}','\"A\"') where coll='days' and id='{d[0]}'")
    again(o); q=o.evaluate(ROW,A); day=round(29000/30); ok('one absent day takes off that day and the attendance bonus only',q['at']['A']==1 and q['cut']==day and q['attLost']==1000 and q['net']-q['ot']==30000-1000-day,q)
    go(o,'money'); o.click('[data-do=moneytab][data-v=salary]'); o.wait_for_timeout(300); o.click('#stbar [data-v=x1]'); o.wait_for_timeout(400); t=o.inner_text('#view'); ok('the salary page has no line for PF, ESI, tax or cuts',not re.search(r'PF, ESI and professional tax\s+−|Your own PF|Fixed and other cuts',t) and 'are not taken from these salaries' in t,t[:900])
    e=o.locator(f'details[data-k="sl{A}"]'); 
    if not e.count(): o.locator('#sfind').press_sequentially(ids['p']['name']); o.wait_for_timeout(600)
    o.evaluate(f"document.querySelector('details[data-k=\"sl{A}\"]').open=true"); o.wait_for_timeout(500); x=e.inner_text(); snap(o,'a_salary'); ok('their lines are the salary, the absence and the lost bonus','Absent 1 day' in x and 'not earned' in x and not re.search(r'PF|ESI|rofessional|Room rent',x),x)
    o.click('[data-do=advance]'); o.wait_for_selector('#f-kind'); ok('a cut can no longer be added, an advance and a bonus can',o.locator('#f-kind option').evaluate_all('L=>L.map(x=>x.value)')==['advance','bonus']); snap(o,'b_add',False); o.click('#dlg [data-do=close]')
    o.evaluate("async i=>{const m=await import('./js/ui.js');m.go('person',{person:i})}",A); o.wait_for_timeout(500); o.click('[data-do=payform]'); o.wait_for_selector('#f-amount'); ok('the salary form asks for no cut, PF or ESI',not any(o.locator('#f-'+k).count() for k in ('less','lessName','pf','esi'))); snap(o,'c_form',False); o.fill('#f-amount','31000'); o.click('#dlg .main'); o.wait_for_timeout(900); z=json.loads(psql(f"select data from docs where coll='pay' and id='{A}'")); ok('saving it keeps what was typed earlier, in case the owner turns cuts on',z['amount']==31000 and z['pf'] is True and z['less']==900,z)
    # downloads
    go(o,'files'); 
    if o.locator('#stbar [data-v=x1]').count(): o.click('#stbar [data-v=x1]'); o.wait_for_timeout(300)
    for k,h in (('salary','xlsx'),('salary','pdf'),('slips','pdf'),('staff','xlsx'),('month','pdf')):
        o.wait_for_timeout(1100)
        with o.expect_download(timeout=30000) as dl:
            o.click(f"[data-do=file][data-k={k}]"+('[data-h=pdf]' if h=='pdf' else ':not([data-h])'))
            if k=='salary': o.click('#dlg .main')
        dl.value.save_as(f'{OUT}/{k}.{h}')
    import openpyxl; w=openpyxl.load_workbook(f'{OUT}/salary.xlsx').worksheets[0]; rows=[[c.value for c in r] for r in w.iter_rows()]; hd=next(r for r in rows if 'To pay' in r); me=next(r for r in rows if r[0]==ids['p']['name']); ok('the Excel has no PF, ESI or tax column and its amounts sit under the right headings',not any(x in hd for x in ('PF','ESI','Professional tax','Your PF and ESI share')) and me[hd.index('Own pay')] in (30000,31000) and me[hd.index('Absent')]==1 and me[hd.index('To pay')]==me[hd.index('Total earned')],(hd,me))
    w=openpyxl.load_workbook(f'{OUT}/staff.xlsx').worksheets[0]; rows=[[c.value for c in r] for r in w.iter_rows()]; hd=next(r for r in rows if 'Offer letter' in r); ok('nor has the staff list','PF' not in hd and all(len([x for x in r if x is not None])<=len([x for x in hd if x]) for r in rows),hd)
    tx=lambda f: subprocess.run(['pdftotext','-layout',f'{OUT}/{f}.pdf','-'],capture_output=True,text=True).stdout
    ok('nor the salary PDF, the payslips or the month report',not re.search(r'PF, ESI|Professional tax|Room rent|Provident',tx('salary')+tx('slips')) and 'PF and ESI' not in tx('month'),tx('slips')[:900]); print(tx('slips')[:1500])
    # the staff phone
    shot.URL=U+'staff'; s=page(b); s.wait_for_selector('#o-pass'); s.fill('#o-id',psql(f"select login_id from members where staff_id='{A}'")); s.fill('#o-pass','packer-pass-11'); s.click('.mbtn'); s.wait_for_selector('.mhero h1',timeout=15000); s.click('.mnav [data-v=pay]'); s.get_by_role('button',name='December',exact=True).first.click(); s.wait_for_timeout(300); s.click('.mbig .eye'); s.wait_for_timeout(300); t=s.inner_text('#me'); snap(s,'d_staff'); ok('their own app shows only the absence and the lost bonus',re.search(r'Taken off for absence',t) and 'Not earned' in t and not re.search(r'\bPF\b|\bESI\b|rofessional tax|Room rent',t),t[:900])
    # the setting
    go(o,'rules'); ok('the rules page says it',(unfold(o,'payrules') or 'Only absences are taken off, nothing else' in o.inner_text('#view'))); o.click('[data-do=cfgpay]'); o.wait_for_selector('#f-cuts'); ok('PF, ESI and tax are out of sight',not o.is_visible('#f-pfEmp') and not o.is_visible('#f-ptOn')); snap(o,'e_rules',False); o.select_option('#f-cuts','1'); o.wait_for_timeout(250); ok('and show when the owner turns them on',o.is_visible('#f-pfEmp') and o.is_visible('#f-ptFrom')); snap(o,'f_rules_on',False); o.click('#dlg .main'); o.wait_for_timeout(1200); y=o.evaluate(ROW,A); ok('turned on, they are taken again',y['pf']>0 and y['pt']>0 and y['less']==900,y)
    go(o,'rules'); o.click('[data-do=cfgpay]'); o.wait_for_selector('#f-cuts'); o.select_option('#f-cuts',''); o.click('#dlg .main'); o.wait_for_timeout(1200); y=o.evaluate(ROW,A); ok('turned off again, they are not',not y['pf'] and not y['pt'] and not y['less'],y)
    for n,p in (('owner',o),('staff',s)): e=[x for x in p.errs if 'ERR_' not in x and 'WebSocket' not in x and 'frame-ancestors' not in x]; ok(f'no errors on the {n} phone',not e,e[:3])
    b.close()
print('ALL PASS' if not bad else f'{bad} FAILED')
