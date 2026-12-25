# A photo or file that is picked while the screen is drawn again must still arrive. Run after new2.py.
import json, subprocess, sys, datetime; sys.path.insert(0,'/home/claude/test'); import shot, mkpapers as mk; from shot import *
U='http://127.0.0.1:8790/'; bad=0; st=json.load(open('/tmp/new/state.json')); ids=st['ids']; T=datetime.date.today(); NX=T-datetime.timedelta(days=T.weekday())+datetime.timedelta(days=7)
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,'' if v else str(x)[:300],flush=True)
def psql(q): return subprocess.run(['psql','-h','/tmp','-p','5544','-U','postgres','-Atc',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
def until(p,js,ms=15000):
    for _ in range(ms//100):
        try:
            if p.evaluate('()=>!!('+js+')'): return True
        except Exception: pass
        p.wait_for_timeout(100)
    return False
nm=lambda i: psql(f"select data->>'name' from docs where coll='staff' and id='{i}'"); mk.pan('k1',nm(ids['p']['id']),'A Kumar','BNZPA7314C'); mk.roster('/tmp/papers/k.xlsx',NX,[nm(ids['p']['id'])],[['M']*6+['WO']])
def pick(p,sel,file,redraw):
    with p.expect_file_chooser() as fc: p.click(sel)
    p.evaluate(redraw); p.wait_for_timeout(300); fc.value.set_files(file)
R="async()=>{const u=await import('./js/ui.js');u.render(true)}"; M="async()=>{const u=await import('./js/me.js');u.drawMe(true)}"
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    shot.URL=U+'owner'; o=page(b); o.wait_for_selector('#o-mail'); o.fill('#o-mail','owner@test.in'); o.fill('#o-pass','a-long-password-1'); o.click('.mbtn'); o.wait_for_selector('#nav:not([hidden])',timeout=20000); o.wait_for_timeout(800)
    o.evaluate("location.hash='details'"); o.wait_for_timeout(400); pick(o,'label:has([data-ch=papersmany])','/tmp/papers/k1.jpg',R); ok('owner: a paper picked during a redraw is read',until(o,"document.querySelector('#dlg .pml')"),o.inner_text('body')[:200]); o.evaluate("document.querySelector('#dlg').close()")
    o.evaluate("location.hash='roster'"); o.wait_for_timeout(500); o.evaluate("async()=>{const u=await import('./js/ui.js');u.ui.store='x1';u.render(true)}"); pick(o,'label:has([data-rf]) >> nth=0','/tmp/papers/k.xlsx',R); ok('owner: a roster too',until(o,"document.querySelector('.rsup').innerText.includes('Read 1')"),o.inner_text('.rsup'))
    shot.URL=U+'staff'; s=page(b); s.wait_for_selector('#o-id'); s.fill('#o-id',psql(f"select login_id from members where staff_id='{ids['si']['id']}'")); s.fill('#o-pass','incharge-pass-1'); s.click('.mbtn'); s.wait_for_selector('.mhero h1',timeout=15000); s.wait_for_timeout(500)
    s.click('.mact [data-v=roster]'); s.wait_for_timeout(300); s.click('[data-m=rstab][data-v=team]'); until(s,"document.querySelector('.rsup')"); pick(s,'label:has([data-rf]) >> nth=0','/tmp/papers/k.xlsx',M); ok('staff: a roster',until(s,"document.querySelector('.rsup').innerText.includes('Read 1')"),s.inner_text('.mview')[:200]); s.click('[data-r=undo]')
    s.click('.mnav [data-v=msgs]'); s.wait_for_timeout(300); s.click('[data-v=help]'); s.wait_for_timeout(300); s.click('[data-v=askhelp]'); s.wait_for_timeout(300); s.click('[data-m=hkind] >> nth=0'); s.fill('#h-text','A question with a photo'); pick(s,'label:has([data-hf])','/tmp/papers/k1.jpg',M); ok('staff: a photo for a question',until(s,"document.querySelector('.mform').innerText.includes('(1)')"),s.inner_text('.mform')); s.click('[data-m=sendhelp]'); until(s,"document.querySelector('#chx .chb')"); n=int(psql("select count(*) from help where data ? 'photo' or data ? 'f'") or 0); pick(s,'label:has([data-hp])','/tmp/papers/k1.jpg',M); ok('staff: a photo in the conversation',until(s,"document.querySelectorAll('#chx .chp').length>1"),s.inner_text('#chx'))
    # half written request, and a finger on a button, while new numbers arrive
    s.click('.mnav [data-v=more]'); s.wait_for_timeout(300); s.click('.mgrid [data-v=ask]'); s.wait_for_timeout(300); s.click('[data-m=ask][data-v=leave]'); s.wait_for_timeout(200); s.fill('#q-text','My brother is getting married'); s.evaluate("([a])=>{const e=document.querySelector('#q-from');e.value=a;e.dispatchEvent(new Event('change',{bubbles:true}))}",[(T+datetime.timedelta(days=3)).isoformat()]); s.evaluate("document.activeElement.blur()"); s.wait_for_timeout(200); s.evaluate("async()=>{const u=await import('./js/me.js');u.drawMe()}"); s.wait_for_timeout(200); ok('a half written request stays',s.input_value('#q-text')=='My brother is getting married' and s.input_value('#q-from')==(T+datetime.timedelta(days=3)).isoformat(),(s.input_value('#q-text'),s.input_value('#q-from')))
    b1=s.locator('.mnav [data-v=home]').bounding_box(); s.mouse.move(b1['x']+20,b1['y']+20); s.mouse.down(); s.evaluate("async()=>{const u=await import('./js/me.js');u.me.feed={...u.me.feed};u.drawMe()}"); s.wait_for_timeout(120); s.mouse.up(); ok('staff: a tap during a redraw counts',until(s,"document.querySelector('.mhero h1')",3000))
    o.evaluate("location.hash='more'"); o.wait_for_timeout(400); b2=o.locator('.tiles [data-v=roster]').bounding_box(); o.mouse.move(b2['x']+20,b2['y']+20); o.mouse.down(); o.evaluate("async()=>{const u=await import('./js/ui.js');u.render()}"); o.wait_for_timeout(120); o.mouse.up(); ok('owner: a tap during a redraw counts',until(o,"location.hash==='#roster'",3000),o.evaluate('location.hash'))
    ok('no errors',not o.errs and not s.errs,(o.errs,s.errs)); b.close()
print(f'{bad} FAILED' if bad else 'ALL PASS'); sys.exit(1 if bad else 0)
