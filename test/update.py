# The "Update your app" message, in a real Chrome: who sees it, how often, what it does, and who never sees it. Run after new2.py.
import json, subprocess, os, hashlib
import shot; from shot import *
U='http://127.0.0.1:8790/'; bad=0; OUT='/tmp/update'; os.makedirs(OUT,exist_ok=True); st=json.load(open('/tmp/new/state.json')); ids=st['ids']
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,'' if v else str(x)[:600],flush=True)
def psql(q): return subprocess.run(['psql','-h','/tmp','-p','5544','-U','postgres','-Atc',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
def snap(p,n): p.wait_for_timeout(420); p.screenshot(path=f'{OUT}/{n}.png')
PKG={'staff':'com.pshrinnovex.franchisestaff','owner':'com.pshrinnovex.franchisemanager'}
# What Chrome says about the phone: the installed app ('' nothing, None: Chrome cannot say, 'hang': it never answers), the Android version, and whether an app opened the page.
def phone(app,have,android=14,byapp=True,fm=None,tell=1):
    s="Object.defineProperty(navigator,'userAgentData',{value:{platform:'Android',getHighEntropyValues:async()=>({platformVersion:'%s.0.0'})}});"%android
    if byapp: s+="Object.defineProperty(document,'referrer',{value:'android-app://%s/'});"%PKG[app]
    s+="window.__have=%s;"%json.dumps(have)
    if have is None: s+="delete Navigator.prototype.getInstalledRelatedApps;Object.defineProperty(navigator,'getInstalledRelatedApps',{value:undefined});"
    else: s+="Object.defineProperty(navigator,'getInstalledRelatedApps',{value:()=>window.__have==='hang'?new Promise(()=>{}):Promise.resolve(window.__have?[{platform:'play',id:'%s',version:window.__have}]:[])});"%PKG[app]
    s+="Object.defineProperty(window,'FM',{get(){return this.__fm},set(v){this.__fm={...%s,tell:%d}}});"%('v' if fm is None else '{url:v.url,key:v.key,...%s}'%json.dumps(fm),tell)
    return s
IPHONE="Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'});"
ID=lambda k:psql(f"select login_id from members where staff_id='{ids[k]['id']}'")
WHO={'staff':(ID('p'),'packer-pass-11','.mhero h1'),'owner':('owner@test.in','a-long-password-1','#nav:not([hidden])')}
UP=lambda p:p.locator('#upd[open]').count()==1
real=lambda p:[y for y in p.errs if not any(k in y for k in ('ERR_','WebSocket','frame-ancestors','Failed to load resource'))]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); allp=[]
    def login(app,init='',q='',wait=1700,**k):
        u,w,seen=WHO[app]; shot.URL=U+app+q; p=page(b,init=init,**k); p.wait_for_selector('#o-pass'); p.fill('#o-id' if app=='staff' else '#o-mail',u); p.fill('#o-pass',w); p.click('.mbtn'); p.wait_for_selector(seen,timeout=20000); p.wait_for_timeout(wait); allp.append((app,p)); return p
    again=lambda p,app,wait=1700:(p.goto(U+app),p.wait_for_selector({'staff':'.mnav','owner':'#nav:not([hidden])'}[app],timeout=20000),p.wait_for_timeout(wait))
    cfg=None
    for app,name in (('staff','Store Staff'),('owner','Store Owner')):
        file=f'/home/claude/online/web/store-{app}.apk'
        s=login(app,phone(app,'1.1')); cfg=s.evaluate('window.FM'); ok(f'{app}: the site knows its app versions',cfg.get('apkv')=='3.0' and cfg.get('ownerapkv')=='3.0' and cfg['apk']==2 and cfg['ownerapk']==2,{k:v for k,v in cfg.items() if k!='key'})
        ok(f'{app}: the old app gets the message at once',UP(s) and 'Update your app' in s.inner_text('#upd') and name in s.inner_text('#upd') and 'Update now' in s.inner_text('#upd'),s.inner_text('body')[:300]); snap(s,f'{app}1_message')
        card='.alm' if app=='staff' else '.alc'
        with s.expect_download() as d: s.click('#upd a.mbtn')
        d=d.value; ok(f'{app}: Update now downloads the new app',d.suggested_filename==f'store-{app}.apk' and hashlib.sha256(open(d.path(),'rb').read()).digest()==hashlib.sha256(open(file,'rb').read()).digest(),d.suggested_filename)
        s.wait_for_timeout(600); t=s.inner_text('#upd'); ok(f'{app}: then it says where the file is','It is downloading' in t and 'Download again' in t and 'Close' in t and 'Later' not in t,t); snap(s,f'{app}2_after')
        s.click('#upd button'); s.wait_for_timeout(300); ok(f'{app}: Close puts it away, and a card stays',not UP(s) and s.is_visible(card) and 'Update your' in s.inner_text(card),s.inner_text(card) if s.locator(card).count() else '-'); s.evaluate(f"document.querySelector('{card}').scrollIntoView({{block:'center'}})"); snap(s,f'{app}3_card')
        s.click(card+(' [data-m=update]' if app=='staff' else ' [data-do=appupdate]')); s.wait_for_timeout(300); ok(f'{app}: the card opens the message again',UP(s)); s.keyboard.press('Escape'); s.wait_for_timeout(300); ok(f'{app}: Back closes it',not UP(s) and s.is_visible(card))
        again(s,app); ok(f'{app}: not twice on one day, the card is there',not UP(s) and s.is_visible(card))
        # the Alerts page shows it too
        if app=='staff': s.click('.mnav [data-v=more]'); s.wait_for_timeout(300); s.click('.mgrid [data-v=alerts]')
        else: s.evaluate("import('./js/ui.js').then(m=>m.go('alerts'))")
        s.wait_for_timeout(600); ok(f'{app}: the Alerts page says it as well, once',s.locator(card).filter(has_text='Update your').count()==1 and 'Get the new' not in s.inner_text('body'),s.inner_text('body')[:300]); snap(s,f'{app}4_alerts')
        s.evaluate(f"localStorage.setItem('fm-upd-{app}','3.0|Fri Dec 25 2020')"); again(s,app); ok(f'{app}: the next day it comes again',UP(s))
        # the new app is installed while this page is open
        s.evaluate("window.__have='3.0';document.dispatchEvent(new Event('visibilitychange'))"); s.wait_for_timeout(600); ok(f'{app}: installed and back: the message and the card go',not UP(s) and s.locator(card).filter(has_text='Update your').count()==0)
        # who sees it, and who does not
        for label,init,q,want in (
            ('an old app on Android 11, where Chrome does not say',phone(app,None,11),'',True),('an old app when Chrome says nothing',phone(app,''),'',True),('Chrome never answers, old app',phone(app,'hang'),'',True),
            ('the new app',phone(app,'3.0'),'?v=2',False),('the new app, Chrome does not say',phone(app,None),'?v=2',False),('a still newer app',phone(app,'3.1'),'?v=2',False),
            ('the site in Chrome, no app',phone(app,'',14,False),'',False),('an old app on the phone, the site opened in Chrome',phone(app,'1.1',14,False),'',True),
            ('no app file on the site',phone(app,'1.1',14,True,{}),'',False),('the first app file on the site',phone(app,'1.1',14,True,{'apk':1,'ownerapk':1,'apkv':'1.1','ownerapkv':'1.1'}),'',False),
            ('switched off for everyone',phone(app,'1.1',tell=0),'',False),('an iPhone',IPHONE,'',False),('a computer','','',False)):
            p=login(app,init,q,6800 if 'never' in label else 1700); ok(f'{app}: {label}: '+('told' if want else 'left alone'),UP(p)==want and (p.locator(card).filter(has_text='Update your').count()==1)==want,(UP(p),p.locator(card).count())); p.context.close()
        # opened by a tap on an alert: that comes first
        s.evaluate("localStorage.removeItem('fm-upd-%s')"%app); s.goto('about:blank'); go={'staff':'{"v":"ask"}','owner':'{"v":"licences"}'}[app]; s.goto(U+app+'#go='+__import__('urllib.parse').parse.quote(go)); s.wait_for_timeout(4000); ok(f'{app}: a tap on an alert opens that, without the message on top',not UP(s) and ('v-ask' in s.content() if app=='staff' else s.evaluate("import('./js/ui.js').then(m=>m.ui.view)")=='licences'),s.inner_text('body')[:200])
    # a small phone, large text, dark, and the four languages
    for w,h in ((320,568),(360,640)):
        p=login('staff',phone('staff','1.1'),w=w,h=h,dark=True); r=p.evaluate("(()=>{const d=document.querySelector('#upd'),r=d.getBoundingClientRect(),a=d.querySelector('button');a.scrollIntoView({block:'end'});const q=a.getBoundingClientRect();return {in:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight+1,btn:q.bottom<=innerHeight+1&&q.top>=0,wide:d.scrollWidth-d.clientWidth}})()"); ok(f'{w}x{h}: fits, and Later can be reached',r['in'] and r['btn'] and r['wide']<=0,r); snap(p,f'small_{w}'); 
        if w==320:
            for l in ('hi','kn','te'):
                p.evaluate("l=>{localStorage.setItem('staff-lang',l);localStorage.removeItem('fm-upd-staff')}",l); again(p,'staff'); r=p.evaluate("(()=>{const d=document.querySelector('#upd');return [d.scrollWidth-d.clientWidth,[...d.querySelectorAll('.mbtn')].map(x=>x.scrollWidth-x.clientWidth),d.lang]})()"); ok(f'{l}: nothing is cut off',r[0]<=0 and max(r[1])<=0 and r[2]==l,r); snap(p,f'lang_{l}')
    for app,p in allp:
        if not p.is_closed(): ok(f'no errors on the {app} phone',not real(p),real(p)[:3])
    b.close()
print('ALL PASS' if not bad else f'{bad} FAILED')
