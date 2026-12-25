# Takes a picture of every screen of both apps on the test copy, and puts them side by side to look at.
import sys, json, subprocess, os, glob, re
import shot; from shot import *; shot.STILL=True
from PIL import Image, ImageDraw
U='http://127.0.0.1:8790/'; tag=sys.argv[1]; which=sys.argv[2] if len(sys.argv)>2 else 'osmp'; dark='dark' in sys.argv; lang=next((a[5:] for a in sys.argv if a.startswith('lang=')),None); W=int(next((a[2:] for a in sys.argv if a.startswith('w=')),390)); only=next((a[5:].split(',') for a in sys.argv if a.startswith('only=')),None)
OUT=f'/tmp/walk/{tag}'; os.makedirs(OUT,exist_ok=True); st=json.load(open('/tmp/new/state.json')); ids=st['ids']; wide=[]; cut=[]
def psql(q): return subprocess.run(['psql','-h','/tmp','-p','5544','-U','postgres','-Atc',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
def snap(p,n,full=True):
    if only and not any(re.search(o,n) for o in only): return
    if full: p.evaluate("(async()=>{const H=document.documentElement;for(let y=0;y<H.scrollHeight;y+=500){scrollTo(0,y);await new Promise(r=>setTimeout(r,25))}scrollTo(0,0)})()")
    p.wait_for_timeout(700); p.screenshot(path=f'{OUT}/{n}.png',full_page=full); w=p.evaluate('document.documentElement.scrollWidth'); 
    if w>W: wide.append((n,w))
    c=p.evaluate('''()=>{const r=[];for(const e of document.querySelectorAll('body *')){const c=getComputedStyle(e);if(e.closest('details:not([open])')&&!e.closest('summary'))continue;if(!e.clientHeight||e.closest('[hidden],.flb,.swt,.flip,#kp,svg'))continue;const y=c.overflowY==='hidden'||c.overflowY==='clip',x=c.overflowX==='hidden'||c.overflowX==='clip';if(y&&e.scrollHeight>e.clientHeight+3&&!c.webkitLineClamp.match(/[0-9]/)||x&&e.scrollWidth>e.clientWidth+3&&c.textOverflow!=='ellipsis')r.push(e.tagName+'.'+e.className+' '+e.clientWidth+'x'+e.clientHeight+' '+e.scrollWidth+'x'+e.scrollHeight)}return r.slice(0,4)}''')
    if c: cut.append((n,c))
def go(p,h): p.evaluate(f"location.hash='{h}'"); p.wait_for_timeout(300)
def cl(p,s): p.evaluate("s=>{const e=document.querySelector(s);if(!e)throw new Error('missing '+s);e.click()}",s); p.wait_for_timeout(350)
def dialog(p,s,n):
    if n.startswith('v_') and not p.locator(s).count(): return
    cl(p,s); snap(p,n,False); p.evaluate("document.querySelector('#dlg').close()"); p.wait_for_timeout(150)
def owner(p,k):
    for h in ('today','store','day','report','compare','more'): go(p,h); snap(p,f'{k}_{h}')
    go(p,'day'); p.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)"); snap(p,k+'_day_open')
    go(p,'staff'); cl(p,'[data-do=stafftab][data-v=rank]'); snap(p,k+'_staff_rank'); cl(p,'[data-do=stafftab][data-v=attend]'); snap(p,k+'_staff_attend'); cl(p,'[data-do=stafftab][data-v=list]'); snap(p,k+'_staff_list')
    dialog(p,'[data-do=addstaff]',k+'_dlg_addstaff'); find(p,ids['p']['id']); snap(p,k+'_person'); dialog(p,'[data-do=idsform]',k+'_dlg_ids')
    for h in ('details','checks','bulkup','files','data','logs'): go(p,h); p.wait_for_timeout(500 if h=='logs' else 0); snap(p,f'{k}_{h}')
    if k=='o': cl(p,'[data-do=logtab][data-v=reps]'); snap(p,k+'_logs_reps'); cl(p,'[data-do=logtab][data-v=all]'); dialog(p,'[data-do=logfilter]',k+'_dlg_logfilter')
    for t in ('day','month','issues'): go(p,'support'); cl(p,f'[data-do=suptab][data-v={t}]') if p.locator(f'[data-do=suptab][data-v={t}]').count() else None; snap(p,f'{k}_support_{t}')
    go(p,'support'); cl(p,'[data-v=day]'); 
    if k!='v': dialog(p,'[data-do=addsupport]',k+'_dlg_support')
    go(p,'roster'); snap(p,k+'_roster'); go(p,'desk'); snap(p,k+'_desk'); cl(p,'[data-list=desk] .row'); snap(p,k+'_ticket')
    if k=='m': return
    go(p,'exits'); snap(p,k+'_exits'); cl(p,'[data-list=exits] .row'); snap(p,k+'_leave'); go(p,'exits'); cl(p,'[data-v=left]'); snap(p,k+'_left'); cl(p,'[data-list=exits] .row'); snap(p,k+'_final')
    if k=='v': return
    go(p,'person'); dialog(p,'[data-do=payform]',k+'_dlg_pay'); go(p,'staff'); cl(p,'[data-do=stafftab][data-v=warn]'); snap(p,k+'_staff_warn')
    for t in ('profit','salary','payout','costs'): go(p,'money'); cl(p,f'[data-do=moneytab][data-v={t}]'); snap(p,k+'_money_'+t)
    for h in ('pays','prizes','goals','check','notices','requests','letters','policy','apps','licences','tasks','auto','stores','rules'): go(p,h); snap(p,f'{k}_{h}')
    go(p,'stores'); dialog(p,'[data-do=editstore]',k+'_dlg_store'); go(p,'notices'); dialog(p,'[data-do=newnotice]',k+'_dlg_notice'); go(p,'tasks'); dialog(p,'[data-do=addtask]',k+'_dlg_task'); go(p,'prizes'); dialog(p,'[data-do=cfgprize]',k+'_dlg_prize'); go(p,'goals'); dialog(p,'[data-do=goalform]',k+'_dlg_goal'); go(p,'rules'); dialog(p,'[data-do=cfgpay]',k+'_dlg_cfgpay')
def staff(p,k):
    v=lambda x: (p.evaluate("v=>{const m=document.querySelector('#me');const b=document.createElement('button');b.dataset.m='go';b.dataset.v=v;m.appendChild(b);b.click()}",x),p.wait_for_timeout(400))
    for h in ('home','score','pay','msgs','more','letter','rules','ask','warns','papers','ids','cal','lang','roster','help','askhelp'): v(h); snap(p,f'{k}_{h}')
    v('ask'); cl(p,'[data-m=ask][data-v=leave]'); snap(p,k+'_ask_form'); v('score'); p.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)"); snap(p,k+'_score_open')
    if p.locator('.mstrip button').count(): cl(p,'.mstrip button'); snap(p,k+'_day')
    v('help'); cl(p,'.tkm') if p.locator('.tkm').count() else None; snap(p,k+'_ticket')
    if k=='s':
        v('roster'); cl(p,'[data-m=rstab][data-v=team]'); p.wait_for_timeout(1200); snap(p,k+'_roster_team')
        for h in ('compare','crew','checks'): v(h); p.wait_for_timeout(500); snap(p,f'{k}_{h}')
        v('report'); p.wait_for_selector('[data-m=repday]'); cl(p,'[data-m=repday]:nth-child(2)'); p.wait_for_timeout(900); snap(p,k+'_report')
def login(b,path,i,pw):
    shot.URL=U+path; p=page(b,W,844,dark=dark); p.wait_for_selector('#o-pass')
    if path=='staff' and lang: p.click(f'[data-l="{lang}"]')
    p.fill('#o-id' if path=='staff' else '#o-mail',i); p.fill('#o-pass',pw); p.click('.mbtn'); p.wait_for_selector('.mnav' if path=='staff' else '#nav:not([hidden])',timeout=20000); p.wait_for_timeout(900); return p
sid=lambda x: psql(f"select login_id from members where staff_id='{ids[x]['id']}'")
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); P=[]
    if 'v' in which: v=login(b,'owner','viewer@test.in','a-long-password-1'); v.select_option('#pickstore','x1'); P.append(v); owner(v,'v')
    if 'o' in which: o=login(b,'owner','owner@test.in','a-long-password-1'); o.select_option('#pickstore','x1'); P.append(o); owner(o,'o')
    if 'm' in which:
        i,pwd=st['LM']; shot.URL=U+'owner'; m=page(b,W,844,dark=dark); m.wait_for_selector('#o-mail'); m.fill('#o-mail',i); m.fill('#o-pass',pwd); m.click('.mbtn'); m.wait_for_timeout(1500)
        if m.locator('text=Choose your own password').count(): m.fill('#o-pass','manager-pass-1'); m.click('.mbtn')
        elif m.locator('#o-pass').count(): m.fill('#o-pass','manager-pass-1'); m.click('.mbtn')
        m.wait_for_selector('#nav:not([hidden])',timeout=20000); m.wait_for_timeout(900); P.append(m); owner(m,'m')
    if 's' in which: s=login(b,'staff',sid('si'),'incharge-pass-1'); P.append(s); staff(s,'s')
    if 'p' in which: k=login(b,'staff',sid('p'),'packer-pass-11'); P.append(k); staff(k,'p')
    for p in P: e=[x for x in p.errs if not re.search('ERR_|status of 4|status of 502|WebSocket|frame-ancestors',x)]; print('errors',e[:4])
    b.close()
print('too wide:',wide); print('cut off:',*cut,sep='\n  ')
# contact sheets: 6 pictures each, cut at 2.6 screens
F=sorted(glob.glob(f'{OUT}/*.png')); F=[f for f in F if not os.path.basename(f).startswith('_')]; n=0
for i in range(0,len(F),6):
    I=[]; 
    for f in F[i:i+6]: im=Image.open(f).convert('RGB'); im=im.resize((390,int(im.height*390/im.width))); im=im.crop((0,0,390,min(im.height,2200))); I.append((os.path.basename(f)[:-4],im))
    S=Image.new('RGB',(400*len(I),max(x[1].height for x in I)+24),'#888'); d=ImageDraw.Draw(S)
    for j,(nm,im) in enumerate(I): S.paste(im,(j*400,24)); d.text((j*400+6,6),nm,fill='white')
    S.save(f'{OUT}/_sheet{n:02d}.png'); n+=1
print(len(F),'screens',n,'sheets')
