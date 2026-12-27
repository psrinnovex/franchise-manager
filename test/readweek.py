# Reads the rosters of mkweek.py with made-up people in a real browser and compares the shift and the weekly off of every person on every day.
# What was read wrong but not marked as unsure must be 0.   python3 readweek.py [all] [names]
import sys, json, os, threading, http.server, subprocess, time
from concurrent.futures import ProcessPoolExecutor
HERE=os.path.dirname(os.path.abspath(__file__)); APP=os.environ.get('APPDIR') or HERE+'/../app'; OUT=os.environ.get('WEEKS') or '/tmp/mkw'
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.wasm':'application/wasm'}
    def translate_path(s,p): p=p.split('?')[0]; return OUT+p[4:] if p.startswith('/mkw/') else APP+p
    def log_message(s,*a): pass
SH=[{'name':'Morning','start':'06:00','end':'15:00'},{'name':'Evening','start':'14:00','end':'23:00'},{'name':'Night','start':'22:00','end':'07:00'}]
NEW="""async([f,list,shifts])=>{const T=await import('/js/sheet.js'),R=await import('/js/rosterfile.js');const img=await createImageBitmap(await (await fetch('/mkw/'+f+'.jpg')).blob());const o={list,shifts,today:'2026-12-25',week:'2026-12-21',slot:'',who:{},codes:{},known:{},words:{}};
 const r=await R.rosterPhoto(img,o,{read:(c,s,q)=>T.readCanvas(c,s,q),words:(q,s)=>T.photoWords(img,s,q),text:(q,s)=>T.photoText(img,s,q)});return r&&JSON.parse(JSON.stringify({rows:r.rows,says:r.says,dates:r.dates,week:r.week,how:r.how}))}"""
OLD="""async([f,list,shifts])=>{const T=await import('/js/sheet.js'),R=await import('/js/readgrid.js'),S=await import('/js/readshift.js'),W=await import('/js/readroster.js');const img=await createImageBitmap(await (await fetch('/mkw/'+f+'.jpg')).blob());const o={list,shifts,today:'2026-12-25',week:'2026-12-21',slot:'',who:{},codes:{},known:{}};
 let r=await R.photoRoster(img,o,(c,s,q)=>T.readCanvas(c,s,q),()=>{}).catch(e=>null),how='grid';if(!r){how='words';r=await S.shiftPhoto((q,s)=>T.photoWords(img,s||(()=>{}),q),o)}
 const told=new Set(r.rows.map(x=>x.shift).filter(Boolean)),got=r.rows.filter(x=>x.id).length;if(!r.says&&told.size<2){for(const q of [{wide:1400,plain:true},{wide:1900},{mode:'11',wide:1900}]){const rows=(await T.photoText(img,()=>{},q)).split(/\\r?\\n/).filter(l=>l.trim()).map(l=>[l.replace(/[|_~=\\[\\]]+/g,' ').trim()]);const m=W.readRoster(rows,{list,shifts,week:'2026-12-21'});if(m.n>1){const n=new Set(Object.values(m.part).flatMap(p=>Object.values(p)).filter(v=>v!=='O')).size;if(n>1||!got)return{how:'marks',rows:Object.entries(m.part).map(([id,p])=>({id,shift:'',marks:Object.fromEntries(Object.entries(p).map(([d,v])=>[d,{v:v==='O'?'O':'',s:v==='O'?'':v,sure:true}]))}))};break}}}
 return JSON.parse(JSON.stringify({how,rows:r.rows,says:r.says,dates:r.dates,week:r.week}))}"""
MON='2026-12-21'
import datetime
def dayat(i): return (datetime.date(2026,12,21)+datetime.timedelta(days=i)).isoformat()
def says(r,row,d,i):
    "What the app would put into the roster for this day: (word, sure)"
    m=(row.get('marks') or {}).get(d); sh=row.get('shift') or r.get('says') or ''
    if m:
        if not m.get('sure'): return None
        if m.get('v')=='O': return 'O'
        if m.get('v')=='L': return 'L'
        return m.get('s') or sh or None
    if row.get('marks'): return None if r.get('dates') and d in [x['date'] for x in r['dates']] else (sh or None)
    if row.get('odd'): return None # someone is asked for the weekly off
    if row.get('off') and i in row['off']: return 'O'
    return (row.get('days') or {}).get(str(i)) or sh or None
def work(a):
    n,F,js=a; from playwright.sync_api import sync_playwright
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H); threading.Thread(target=srv.serve_forever,daemon=True).start(); K=json.load(open(OUT+'/week.json')); out=[]
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); p=b.new_page(); p.on('console',lambda m: print('   ',f,m.text[:300],flush=True) if m.type in('warning','error') and os.environ.get('V') else None); p.goto(f'http://127.0.0.1:{srv.server_port}/js/lang.js')
        for f in F:
            P=K[f.split('_')[0]]; L=[{'id':x['code'],'name':x['name'].title(),'team':'packer',**({'code':x['code']} if i%2 else {})} for i,x in enumerate(P)]+[{'id':'other1','name':'Somnath Pujari','team':'packer'},{'id':'other2','name':'Rekha Bisoyi','team':'putaway'}]; t=time.time()
            try: r=p.evaluate(js,[f,L,SH])
            except Exception as e: r=None; print('   ',f,str(e)[:300],flush=True)
            right=ask=0; wrong=[]; week=[dayat(i) for i in range(7)]; by={}
            for x in (r or {}).get('rows',[]):
                if x.get('id'): by[x['id']]=x
            for x in P:
                q=by.get(x['code'])
                for i,d in enumerate(sorted(x['days']) if len(x['days'])>7 else week):
                    g=says(r,q,d,i if len(x['days'])<=7 else -1) if q else None; w=x['days'][d]
                    if g is None: ask+=1
                    elif g==w: right+=1
                    else: wrong.append((x['name'],d[5:],g,w))
            stray=[i for i in by if i.startswith('other')]; out.append((f,right,ask,wrong+stray)); print('FAIL' if wrong or stray else 'ok  ',f"{f}: {len([1 for x in P if x['code'] in by])} of {len(P)} people; {right} days right, {ask} asked, {len(wrong)+len(stray)} WRONG  {(r or {}).get('how','')} {time.time()-t:.0f}s",(wrong+stray)[:3] if wrong or stray else '',flush=True)
        b.close()
    return out
if __name__=='__main__':
    A=sys.argv[1:]; js=OLD if 'old' in A else NEW; al='all' in A; A=[a for a in A if a not in('old','all')]
    if not os.path.exists(OUT+'/week.json'): subprocess.run([sys.executable,HERE+'/mkweek.py',OUT],check=True)
    K=json.load(open(OUT+'/week.json')); HOW=['clean','small','blur','shake','dark','photo','softphoto','tilted'] if al else ['clean','blur','photo']; F=[a for a in A if '_' in a] or [f'{k}_{h}' for k in (A or K) for h in HOW]; n=int(os.environ.get('N') or 3)
    with ProcessPoolExecutor(n) as ex: R=[x for L in ex.map(work,[(i,F[i::n],js) for i in range(n)]) for x in L]
    a,b,c=(sum(x[1] for x in R),sum(x[2] for x in R),sum(len(x[3]) for x in R)); print(f'{a} right, {b} asked, {c} WRONG: {100*a/(a+b+c):.1f}% right'); print('ALL PASS' if not c and a>(.85 if al else .93)*(a+b) else 'FAILED')   # all: also very small, shaken and dark pictures, of which more is asked
