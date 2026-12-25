# Passbooks, cheques, bank screens and Aadhaar backs through the real screens: the person's page, the add and edit forms, and many papers at once. Run after new2.py. Made-up people only.
import json, subprocess, sys, os, time
sys.path.insert(0,'/home/claude/test'); import shot; from shot import *
U='http://127.0.0.1:8790/'; bad=0; OUT='/tmp/pf'; os.makedirs(OUT,exist_ok=True); st=json.load(open('/tmp/new/state.json')); ids=st['ids']; BK=json.load(open('/tmp/bk/key.json')); AB=json.load(open('/tmp/ab/key.json'))
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,'' if v else str(x)[:500],flush=True)
def psql(q): return subprocess.run(['psql','-h','/tmp','-p','5544','-U','postgres','-Atc',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
def person(p,i): p.evaluate("async i=>{const m=await import('./js/ui.js');m.go('person',{person:i})}",i); p.wait_for_timeout(500)
def rec(c,i): return json.loads(psql(f"select data from docs where coll='{c}' and id='{i}'") or '{}')
def boxes(p): return p.evaluate("()=>Object.fromEntries([...document.querySelectorAll('#dlg [id^=f-]')].map(e=>[e.id.slice(2),e.value]))")
def fb(p): return p.evaluate("()=>Object.fromEntries([...document.querySelectorAll('#dlg [data-fb]')].map(e=>[e.dataset.fb,e.value]))")
def notes(p): return p.evaluate("()=>[...document.querySelectorAll('#dlg .note')].filter(e=>e.offsetParent).map(e=>e.innerText).join(' | ')")
def toastis(p,t,ms=12000):
    try: p.wait_for_function("t=>!document.querySelector('#toast').hidden&&document.querySelector('#toast').innerText.includes(t)",arg=t,timeout=ms); return True
    except Exception: return False
def rename(i,n): psql(f"update docs set data=jsonb_set(data,'{{name}}','{json.dumps(n)}') where coll='staff' and id='{i}'")
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    P=ids['p']['id']; Q=[x for x in psql("select id from docs where coll='staff' and coalesce(data->>'active','true')<>'false' order by id").split('\n') if x!=P and x!=ids['m']['id']][:2]; old={i:rec('staff',i)['name'] for i in [P,*Q]}
    psql("delete from docs where coll='ids'"); rename(P,'Kiran Hegde'); rename(Q[0],'Meghana Tudu'); rename(Q[1],'Umesh Kullu')
    shot.URL=U+'owner'; o=page(b); errs=[]; o.on('pageerror',lambda e:errs.append(str(e))); o.wait_for_selector('#o-mail'); o.fill('#o-mail','owner@test.in'); o.fill('#o-pass','a-long-password-1'); o.click('.mbtn'); o.wait_for_selector('#nav:not([hidden])',timeout=20000); o.wait_for_timeout(1500)
    def read(files,sel='input[data-ch=paperfile]',wait='#dlg .pcs'): o.set_input_files(sel,files); o.wait_for_selector(wait,timeout=60000); o.wait_for_timeout(400)
    print('--- the page of one person'); person(o,P); read(['/tmp/bk/sbi_left.jpg']); v=boxes(o); ok('a passbook photo on its side: account, IFSC and name',(v['acct'],v['ifsc'],v['holder'])==(BK['sbi']['acct'],BK['sbi']['ifsc'],'Kiran Hegde'),v); ok('bank and branch','State Bank of India' in v['bank'],v); ok('it knows that it is a passbook',o.input_value('#dlg [data-pk]')=='bank'); ok('the address of the passbook is not taken',not v['address'] or 'UNIVERSITY' not in v['address'].upper(),v['address']); o.screenshot(path=OUT+'/sbi.png'); o.click('#dlg [data-do=formok]'); ok('saved, with a copy',toastis(o,'with a copy')); x=rec('ids',P); ok('in the database',(x.get('acct'),x.get('ifsc'))==(BK['sbi']['acct'],BK['sbi']['ifsc']),x); ok('ticked as given',rec('staff',P)['docs'].get('bank') is True)
    person(o,Q[1]); read(['/tmp/bk/old_desk.jpg']); v=boxes(o); ok('an old Syndicate Bank passbook: the number is read',v['acct']==BK['old']['acct'],v); ok('and the old IFSC is explained','now Canara Bank' in notes(o),notes(o)); o.screenshot(path=OUT+'/old.png'); o.click('#dlg [data-do=close]'); o.wait_for_timeout(300)
    read(['/tmp/bk/card_clean.jpg']); v=boxes(o); ok('a debit card gives no number',not v.get('acct'),v); ok('and says what to add','debit card' in notes(o).lower(),notes(o)); o.screenshot(path=OUT+'/card.png'); o.click('#dlg [data-do=close]'); o.wait_for_timeout(300)
    read(['/tmp/ab/ap_chat.jpg']); v=boxes(o); ok('the address from an Aadhaar back, exactly as printed',v['address']==AB['ap']['printed'],v['address']); o.screenshot(path=OUT+'/adr.png'); o.click('#dlg [data-do=close]'); o.wait_for_timeout(300)
    read(['/tmp/ab/ap_noqr.jpg']); v=boxes(o); ok('and without its square code',v['address']==AB['ap']['printed'],v['address']); o.click('#dlg [data-do=close]'); o.wait_for_timeout(300)
    print('--- the edit form'); o.evaluate("async i=>{const m=await import('./js/ui.js');m.A.editstaff?m.A.editstaff({dataset:{id:i}}):0}",Q[0]); 
    if not o.query_selector('#dlg .fillp'): person(o,Q[0]); o.evaluate("()=>{const e=[...document.querySelectorAll('button')].find(e=>/^Edit/.test(e.innerText.trim()));e&&e.click()}"); o.wait_for_timeout(500)
    if not o.query_selector('#dlg .fillp'): print('     buttons:',o.evaluate("()=>[...document.querySelectorAll('[data-do]')].map(e=>e.dataset.do+':'+e.innerText.trim().slice(0,20)).join(' | ')")[:900])
    read(['/tmp/bk/cheque_desk.jpg'],'#dlg .fillp input','#dlg .fillb'); v=fb(o); ok('a cheque in the edit form shows its bank boxes',(v['acct'],v['ifsc'],v['holder'])==(BK['cheque']['acct'],BK['cheque']['ifsc'],'Meghana Tudu'),v); o.evaluate("()=>document.querySelector('#dlg .fillb').scrollIntoView()"); o.screenshot(path=OUT+'/edit.png')
    o.fill('#dlg [data-fb=ifsc]',''); o.click('#dlg [data-do=formok]'); o.wait_for_timeout(500); ok('nothing is dropped unseen: it asks for the IFSC','Add the IFSC' in (o.inner_text('#ferr') or ''),o.inner_text('#ferr')); o.screenshot(path=OUT+'/ask.png'); o.fill('#dlg [data-fb=ifsc]',BK['cheque']['ifsc'].lower()); o.click('#dlg [data-do=formok]'); o.wait_for_timeout(3500); x=rec('ids',Q[0]); ok('and saves them',(x.get('acct'),x.get('ifsc'),x.get('holder'))==(BK['cheque']['acct'],BK['cheque']['ifsc'],'Meghana Tudu'),x)
    print('--- many papers at once'); psql("delete from docs where coll='ids'"); o.reload(); o.wait_for_selector('#nav:not([hidden])',timeout=20000); o.wait_for_timeout(1200); o.evaluate("location.hash='details'"); o.wait_for_timeout(700); read(['/tmp/bk/sbi_dark.jpg','/tmp/bk/cheque_tilt.jpg','/tmp/bk/old_clean.jpg'],'input[data-ch=papersmany]','#dlg .pml'); W=o.evaluate("()=>[...document.querySelectorAll('#dlg [data-pw]')].map(e=>e.value)"); ok('each one finds its person',sorted(W)==sorted([P,*Q]),W); o.screenshot(path=OUT+'/many.png'); o.click('#dlg [data-do=pmsave]'); o.wait_for_timeout(4000); ok('all three are saved',[rec('ids',i).get('acct') for i in (P,Q[0],Q[1])]==[BK['sbi']['acct'],BK['cheque']['acct'],BK['old']['acct']],[rec('ids',i).get('acct') for i in (P,*Q)])
    ok('no errors on the screen',not errs,errs); psql("delete from docs where coll='ids'"); [rename(i,n) for i,n in old.items()]; b.close()
print('ALL PASS' if not bad else f'{bad} FAILED')
