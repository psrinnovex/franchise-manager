# Uploads rosters with a shift for each day on the real Rosters screen, without a server: the photo is read, shown, corrected and what would be saved is checked.
# Needs only Chrome. The pictures come from mkweek.py, the Excel files are made here.   python3 rosterweek.py
import sys, json, os, threading, http.server, subprocess, datetime
from playwright.sync_api import sync_playwright
import openpyxl
HERE=os.path.dirname(os.path.abspath(__file__)); APP=HERE+'/../app'; PIC=os.environ.get('WEEKS') or '/tmp/mkw'; OUT='/tmp/rosterweek'; os.makedirs(OUT,exist_ok=True); bad=0
if not os.path.exists(PIC+'/week.json'): subprocess.run([sys.executable,HERE+'/mkweek.py',PIC],check=True)
K=json.load(open(PIC+'/week.json'))
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,'' if v else str(x)[:900],flush=True)
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.wasm':'application/wasm'}
    def translate_path(s,p): return APP+p.split('?')[0]
    def do_GET(s):
        if s.path.startswith('/t.html'):
            b=b'<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href=/css/app.css><link rel=stylesheet href=/css/kit.css><link rel=stylesheet href=/css/look.css><body><main id=app></main><dialog id=dlg></dialog><div id=toast></div>'; s.send_response(200); s.send_header('content-type','text/html'); s.end_headers(); s.wfile.write(b); return
        super().do_GET()
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
JS=r"""async([people,week,today])=>{const R=await import('/js/roster.js'),L=await import('/js/lang.js');Object.assign(L.W,(await import('/js/lang-more.js')).MORE);const t=(k,v)=>L.tr(0,k,v);
 const sheet=w=>({storeId:'x1',week:w,people,shifts:[{name:'Morning',start:'06:00',end:'15:00'},{name:'Evening',start:'14:00',end:'23:00'},{name:'Night',start:'22:00',end:'07:00'}],p:{},last:{},m:{},r:{},by:{}});window.saves=[];let w=week;
 const draw=()=>{document.querySelector('#app').innerHTML=R.rosterHTML(sheet(w),h)},h={t,dt:(d,o)=>new Date(typeof d==='number'?d:d+'T12:00').toLocaleDateString('en-IN',o),can:true,today,team:x=>x,draw,week:async x=>{w=x;draw()},save:async(...a)=>{saves.push(a);return{ok:true}}};window.draw=draw;R.setWeek(week);draw();}"""
def people(rows): return [{'id':x['code'],'name':x['name'].title(),'team':'packer','shift':'','off':None,'code':x['code']} for x in rows]
def check(p,name,rows,week,part,far=()):
    "Everyone has the shift and the weekly off of the sheet on every day."
    wrong=[]; got={}
    for w,q in [(week,part)]+list(far):
        for i,c in q.items(): got.setdefault(i,{}).update(c)
    for x in rows:
        for d,v in x['days'].items():
            g=got.get(x['code'],{}).get(d)
            if d<'2026-12-21': continue
            if g!=v and v!='L': wrong.append((x['name'],d,g,v))
    ok(name,not wrong,wrong[:6])
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); U=f'http://127.0.0.1:{srv.server_port}/t.html'
    def start(rows,w=390):
        p=b.new_page(viewport={'width':w,'height':844},device_scale_factor=2 if w<500 else 1); p.on('pageerror',lambda e: ok('no error on the page',False,e)); p.goto(U); p.evaluate(JS,[people(rows),'2026-12-21','2026-12-21']); return p
    def put(p,slot,f): p.set_input_files(f'[data-rf="{slot}"]',f); p.wait_for_function("()=>document.querySelector('#dlg').open || (document.querySelector('.rsall') && !document.querySelector('[data-st=\"*\"]'))",timeout=90000); p.wait_for_timeout(150)
    def saved(p): p.click('[data-r=save]',timeout=5000); p.wait_for_function('()=>saves.length>0 && !document.querySelector(".rssave")'); return p.evaluate('()=>saves')
    ONLY=sys.argv[1:]
    for k,say in [x for x in [('letters','letters M, E, N and WO'),('excel','a photo of the Excel window'),('offcol','a column for the timing and one for the weekly off'),('sections','people under the name of their shift'),('month','a sheet of a whole month')] if not ONLY or x[0] in ONLY]:
        p=start(K[k]); put(p,'*',f'{PIC}/{k}_photo.jpg' if os.path.exists(f'{PIC}/{k}_photo.jpg') else f'{PIC}/{k}_clean.jpg'); t=p.inner_text('#app'); ok(f'{say}: nothing is asked',not p.locator('#dlg[open]').count() and not p.locator('.rschk').count() and not p.locator('[data-r=setmark]').count(),(p.inner_text('#dlg') if p.locator('#dlg[open]').count() else t)[:700])
        for s in p.locator('details summary').all(): 
            if 'See names' in s.inner_text(): s.click(); break
        p.wait_for_timeout(100); p.screenshot(path=f'{OUT}/{k}.png',full_page=True); s=saved(p); check(p,f'{say}: every shift and weekly off is saved on its date',K[k],s[0][0],s[0][1],[(x[0],x[1]) for x in s[1:]])
        if k=='month': ok('the later week of the month is saved too, and of last week only the weekly offs',sorted(x[0] for x in s)==['2026-12-14','2026-12-21','2026-12-28'] and all(v=='O' for x in s if x[0]=='2026-12-14' for q in x[1].values() for v in q.values()),[x[0] for x in s])
        p.close()
    # Excel files: read exactly. G is a letter that the app does not know.
    def book(n,rows): wb=openpyxl.Workbook(); [wb.active.append(r) for r in rows]; wb.save(f'{OUT}/{n}.xlsx'); return f'{OUT}/{n}.xlsx'
    P=K['letters'][:6]; D=[datetime.date(2026,12,21)+datetime.timedelta(days=i) for i in range(7)]; L={'Morning':'M','Evening':'E','Night':'N','O':'WO','L':'L'}
    p=start(P); put(p,'*',book('days',[['Emp ID','Name',*D]]+[[x['code'],x['name'],*[L[x['days'][d.isoformat()]] for d in D]] for x in P])); s=saved(p); check(p,'an Excel file with dates: every day is right',P,s[0][0],s[0][1]); p.close()
    p=start(P); put(p,'*',book('timing',[['Name','Shift Timing','Week Off'],[P[0]['name'],'6 AM - 3 PM','Sunday'],[P[1]['name'],'2:00 PM to 11:00 PM','22-12-2026'],[P[2]['name'],'22:00-07:00','-'],[P[3]['name'],'10PM-7AM','Wed']])); s=saved(p)[0][1]; g=lambda i:[s[P[i]['code']][d.isoformat()][0] for d in D]; ok('timings become the shift, the weekly off its date, and none is no problem',[''.join(g(i)) for i in range(4)]==['MMMMMMO','EOEEEEE','NNNNNNN','NNONNNN'],[''.join(g(i)) for i in range(4)]); p.close()
    p=start(P); put(p,'*',book('codes',[['Name',*[d.strftime('%d-%b') for d in D]],[P[0]['name'],'G','G','G','WO','G','G','G'],[P[1]['name'],'M','M','M','M','M','M','WO']])); q=p.inner_text('#dlg') if p.locator('#dlg[open]').count() else ''; ok('a letter that is not known is asked once','Which shift' in q and 'G' in q,q or p.inner_text('#app')[:500]); p.screenshot(path=f'{OUT}/ask.png')
    sel=p.locator('#dlg select').first; sel.select_option('Morning'); p.locator('#dlg button',has_text='Use').first.click(); p.wait_for_timeout(600); s=saved(p)[0][1]; ok('and then used for every day',''.join(s[P[0]['code']][d.isoformat()][0] for d in D)=='MMMOMMM',s.get(P[0]['code'])); p.close()
    b.close()
print('ALL PASS' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
