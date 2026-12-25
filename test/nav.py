# The back button and gesture: always the screen before, as it was left. Run after new2.py.
import json, subprocess, re, sys
import shot; from shot import *
U='http://127.0.0.1:8790/'; bad=0; st=json.load(open('/tmp/new/state.json')); ids=st['ids']
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,'' if v else x,flush=True)
def psql(q): return subprocess.run(['psql','-h','/tmp','-p','5544','-U','postgres','-Atc',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    def phone(path,id,pw_):
        c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=1.5); p=c.new_page(); p.errs=[]; p.on('pageerror',lambda e:p.errs.append(str(e))); p.goto(U+path)
        sel='#o-mail' if path=='owner' else '#o-id'; p.wait_for_selector(sel); p.fill(sel,id); p.fill('#o-pass',pw_); p.tap('.mbtn'); return p
    o=phone('owner','owner@test.in','a-long-password-1'); o.wait_for_selector('#nav:not([hidden])',timeout=20000); o.wait_for_timeout(900)
    V=lambda: o.evaluate("location.hash.slice(1)||'today'"); H=lambda: o.inner_text('#view h1').split('\n')[0]; I=lambda: o.evaluate('history.state&&(history.state.g?-1:history.state.i)')
    def back(p=None,ms=350): (p or o).evaluate('history.back()'); (p or o).wait_for_timeout(ms)
    def tap(s,p=None,ms=350): (p or o).tap(s); (p or o).wait_for_timeout(ms)
    ok('the bar with the app name is gone',o.locator('#top').count()==0 and 'Franchise Manager' not in o.inner_text('body')); ok('the store list is still there for more than one store',o.locator('.pickbar select').count()==1); o.screenshot(path='/tmp/new/n1_today.png')
    tap('#nav [data-v=more]'); ok('a tab opens',V()=='more'); o.evaluate('scrollTo(0,420)'); o.wait_for_timeout(200); y=o.evaluate('scrollY'); tap('.tiles [data-v=files]'); ok('a screen on top of it',V()=='files' and o.evaluate('scrollY')==0); ok('its back button names the screen before','More' in o.inner_text('.link:has(.bk)'))
    back(); ok('back gesture: the same place on the same screen',V()=='more' and abs(o.evaluate('scrollY')-y)<30,(V(),o.evaluate('scrollY'),y)); back(); ok('then the first screen',V()=='today')
    # a person opened from different screens returns to each of them
    tap('#nav [data-v=staff]'); tap('.seg [data-v=list]'); o.fill('#pfind','a'); o.wait_for_timeout(500); o.evaluate('scrollTo(0,500)'); o.wait_for_timeout(150); n=o.locator('[data-list=people] .row').count(); o.locator('[data-list=people] .row').nth(6).tap(); o.wait_for_timeout(350); ok('person opens',V()=='person'); nm=H()
    tap('.link:has(.bk)'); ok('back button: the same tab, search and place',V()=='staff' and o.input_value('#pfind')=='a' and o.locator('[data-list=people] .row').count()==n and o.evaluate('scrollY')>300,(V(),o.evaluate('scrollY')))
    tap('#nav [data-v=more]'); ok('tabs do not pile up',I()==1,I()); tap('.tiles [data-v=details]'); o.locator('[data-list=ids] .row').first.tap(); o.wait_for_timeout(350); ok('from another list, the button says so',V()=='person' and 'PAN and bank' in o.inner_text('.link:has(.bk)'),o.inner_text('.link:has(.bk)')); tap('.link:has(.bk)'); ok('and goes there, not to Staff',V()=='details'); back(); ok('and then to More',V()=='more')
    # dialogs
    tap('.tiles [data-v=tasks]'); tap('[data-do=addtask]'); ok('a form is open',o.evaluate("document.querySelector('#dlg').open")); back(); ok('back closes the form and stays',not o.evaluate("document.querySelector('#dlg').open") and V()=='tasks',V()); back(); ok('the next one goes back',V()=='more')
    # deep, then a tab, then back
    tap('.tiles [data-v=letters]'); o.locator('[data-list=letters] .row').first.tap(); o.wait_for_timeout(400); tap('#nav [data-v=money]') if not o.evaluate("document.querySelector('#dlg').open") else (o.evaluate("document.querySelector('#dlg').close()"),tap('#nav [data-v=money]')); ok('a tab from deep inside',V()=='money' and I()==1,(V(),I())); back(); ok('back goes to the first screen',V()=='today' and I()==0,(V(),I()))
    tap('#nav [data-v=report]'); tap('#nav [data-v=today]'); ok('the first tab is always at the bottom',V()=='today' and I()==0,(V(),I()))
    # first screen: twice to close
    back(None,250); ok('first back on the first screen only warns','Press back again' in o.inner_text('#toast') and I()==-1 and H()!='',(o.inner_text('#toast'),I())); o.wait_for_timeout(2700); ok('and it is ready again after that',I()==0 and V()=='today',I())
    back(None,200); tap('#nav [data-v=staff]',None,700); ok('using the app right after the warning works',V()=='staff' and I()==1,(V(),I())); back(None,400); ok('and back still works',V()=='today' and I()==0,(V(),I()))
    # many screens, each one in turn
    tap('#nav [data-v=staff]'); tap('.seg [data-v=list]'); o.fill('#pfind',''); o.wait_for_timeout(500); o.locator('[data-list=people] .row').first.tap(); o.wait_for_timeout(350); p1=H(); tap('[data-do=seeapp]',None,900); ok('looking at their app',o.evaluate("document.body.classList.contains('staff')")); tap('.mnav [data-v=pay]'); tap('.mnav [data-v=more]'); tap('.mgrid [data-v=rules]'); back(None,500); ok('back inside their app',o.locator('.v-more').count()==1); back(None,500); ok('to its first screen',o.locator('.v-home').count()==1); back(None,500); ok('and out to the person',not o.evaluate("document.body.classList.contains('staff')") and H()==p1,(V(),H())); back(); ok('and to the list',V()=='staff')
    o.locator('[data-list=people] .row').first.tap(); o.wait_for_timeout(300); tap('[data-do=seeapp]',None,900); tap('.mnav [data-v=score]'); tap('.mprev button',None,700); ok('the Back button of the yellow bar too',not o.evaluate("document.body.classList.contains('staff')") and H()==p1,(V(),H()))
    o.reload(); o.wait_for_selector('#nav:not([hidden])',timeout=20000); o.wait_for_timeout(1200); ok('after a reload it is the same screen',V()=='person' and H()==p1,(V(),H())); back(None,500); ok('and back still works',V()=='staff',V()); ok('no errors on the owner phone',not o.errs,o.errs)
    # staff app
    s=phone('staff',psql(f"select login_id from members where staff_id='{ids['p']['id']}'"),'packer-pass-11'); s.wait_for_selector('.mhero h1',timeout=15000); s.wait_for_timeout(500); W=lambda: s.evaluate("(document.querySelector('.mview').className.match(/v-(\\w+)/)||[])[1]")
    tap('.mday',s); ok('staff: roster from home',W()=='roster',W()); back(s); ok('back to home, not to Pay',W()=='home',W()); tap('.mnav [data-v=more]',s); s.evaluate('scrollTo(0,200)'); tap('.mgrid [data-v=ask]',s); s.locator('.mchips button').first.tap(); s.wait_for_timeout(250); tap('.msub [data-m=back]',s); ok('back button returns to More',W()=='more',W()); tap('.mnav [data-v=msgs]',s); s.locator('.mmsg').first.tap(); s.wait_for_timeout(300); back(s); ok('from a message to the list',W()=='msgs',W()); back(s); ok('to home',W()=='home',W()); back(s,250); ok('and one more only warns','Press back again' in s.inner_text('#toast'),s.inner_text('#toast')); ok('no errors on the staff phone',not s.errs,s.errs)
print(f'{bad} FAILED' if bad else 'ALL PASS'); sys.exit(1 if bad else 0)
