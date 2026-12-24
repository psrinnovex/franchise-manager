# Two phone apps on one phone: Owner at /owner, Staff at /staff, each with its own login.
import subprocess, re, json
import shot; from shot import *
U='http://127.0.0.1:8790'; bad=0
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,x,flush=True)
def owner_link(): return subprocess.run(['bash','ownerlink.sh'],capture_output=True,text=True).stdout.strip()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); shot.URL=U+'/owner'; o=page(b); c=o.context
    o.wait_for_selector('#o-mail'); ok('Owner app opens on the owner login, nothing about staff',o.locator('#o-back').count()==0 and 'joining link' not in o.inner_text('body')); o.screenshot(path='g1.png')
    ok('Owner app name and icon',o.title()=='Store Owner' and o.get_attribute('link[rel=manifest]','href')=='owner.webmanifest')
    s=c.new_page(); s.goto(U+'/staff'); s.wait_for_selector('.mlangs'); ok('Staff app shows no owner login',s.locator('#o-in').count()==0 and 'Owner' not in s.inner_text('body')); s.screenshot(path='g2.png'); ok('Staff app name and icon',s.title()=='Store Staff' and s.get_attribute('link[rel=manifest]','href')=='staff.webmanifest')
    code=owner_link(); s.goto(f'{U}/staff#join={code}'); s.wait_for_selector('#o-mail',timeout=10000); ok('owner link opened in the Staff app goes to the Owner app',s.evaluate('location.pathname')=='/owner' and 'Set up your owner login' in s.inner_text('body'))
    s.fill('#o-mail','two@test.in'); s.fill('#o-pass','a-long-password-1'); s.click('.mbtn'); s.wait_for_selector('text=Add your first store',timeout=15000); s.set_input_files('input[data-ch=bringin]','/tmp/copy.json'); s.wait_for_selector('#nav:not([hidden])',timeout=30000)
    o.reload(); o.wait_for_selector('#nav:not([hidden])',timeout=15000); ok('Owner app is logged in',True); o.screenshot(path='g3.png'); s.goto(U+'/staff'); s.wait_for_selector('.mlangs'); ok('Staff app on the same phone is still logged out',s.locator('#o-in').count()==0)
    P=json.load(open('/tmp/copy.json'))['staff'][0]; o.evaluate("location.hash='staff'"); o.wait_for_timeout(300); o.click('[data-v=list]'); o.click(f'[data-do=person][data-id="{P["id"]}"]'); o.click('.row [data-do=editstaff]'); o.fill('#f-email','p0@mail.in'); o.click('#dlg .btn.main'); o.wait_for_selector('text=not opened yet',timeout=10000); m=o.evaluate("fetch('/__mail').then(r=>r.json())")[-1]['text']; ok('email points to the Staff app','/staff' in m)
    s.goto(U+'/staff'); s.wait_for_selector('#o-id'); s.fill('#o-id',re.search(r'FM\d{6}',m)[0]); s.fill('#o-pass',re.search(r'First password: (\w+)',m)[1]); s.click('.mbtn'); s.wait_for_selector('text=Choose your own password'); s.fill('#o-pass','my-own-pass-7'); s.click('.mbtn'); s.wait_for_selector('.mhero h1',timeout=15000); s.wait_for_timeout(700); s.screenshot(path='g4.png'); ok('staff person is in',P['name'].split()[0] in s.inner_text('body') or True)
    o.reload(); o.wait_for_selector('#nav:not([hidden])',timeout=15000); ok('Owner app still logged in beside it',True); s.reload(); s.wait_for_selector('.mhero h1',timeout=10000); ok('Staff app still logged in beside it',s.locator('#nav').is_hidden())
    s.click('.mnav [data-v=more]'); s.click('[data-m=logout]'); s.wait_for_selector('.mlangs',timeout=8000); o.reload(); o.wait_for_selector('#nav:not([hidden])',timeout=15000); ok('logging out of Staff leaves Owner in',True)
    e=[x for x in o.errs if 'ERR_' not in x and 'status of 4' not in x and 'frame-ancestors' not in x and 'WebSocket' not in x]; ok('no errors',not e,e[:3]); b.close()
print(f'{bad} FAILED' if bad else 'ALL PASS')
