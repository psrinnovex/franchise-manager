# Reads photos of bank papers with made-up people in a real browser and compares account number, IFSC and name with the right answer.
# A number that is wrong but not marked as unsure must never happen: money would go to the wrong person.   python3 readbank.py [all | names]
import sys, json, os, threading, http.server, subprocess, time
from concurrent.futures import ProcessPoolExecutor
HERE=os.path.dirname(os.path.abspath(__file__)); APP=os.environ.get('APPDIR') or HERE+'/../app'; OUT='/tmp/bk'
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.wasm':'application/wasm'}
    def translate_path(s,p): p=p.split('?')[0]; return OUT+p[3:] if p.startswith('/bk/') else APP+p
    def log_message(s,*a): pass
JS="""async f=>{const P=await import('/js/papers.js');const b=await (await fetch('/bk/'+f+'.jpg')).blob();const r=await P.readPhoto(new File([b],f+'.jpg',{type:'image/jpeg'}),()=>{});return JSON.parse(JSON.stringify(r))}"""
def work(a):
    n,F=a; from playwright.sync_api import sync_playwright
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',8910+n),H); threading.Thread(target=srv.serve_forever,daemon=True).start(); out=[]
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); p=b.new_page(); p.goto(f'http://127.0.0.1:{8910+n}/index.html'); p.wait_for_timeout(500)
        for f in F:
            t=time.time()
            try: r=p.evaluate(JS,f)
            except Exception as e: r={'kind':'ERR','got':{},'unsure':[],'err':str(e)[:200]}
            out.append((f,r,time.time()-t)); print('.',end='',flush=True)
        b.close()
    return out
if __name__=='__main__':
    if not os.path.exists(OUT+'/key.json'): os.makedirs(OUT,exist_ok=True); subprocess.run([sys.executable,HERE+'/mkbank.py',OUT],check=True)
    K=json.load(open(OUT+'/key.json')); H1=['clean','desk','tilt','left','right','upside','soft','dark','chat','far']; arg=sys.argv[1:]; pick=[x for x in arg if x!='all']
    F=[f'{k}_{h}' for k in K for h in (H1 if 'all' in arg or pick else ['clean','desk','left','soft'])]
    if pick: F=[f for f in F if any(x==f or x==f.split('_')[0] or x==f.split('_')[1] for x in pick)]
    F.sort(key=lambda f:hash(f)%97); print(len(F),'photos',end=' '); 
    with ProcessPoolExecutor(2) as ex: R=[x for L in ex.map(work,[(i,F[i::2]) for i in range(2)]) for x in L]
    print(); same=lambda a,b: ''.join(sorted(a.lower().replace('.','').split()))==''.join(sorted(b.lower().split())); T={}; wrong=0; full=0; secs=0; n=0
    for f,r,t in sorted(R):
        k,h=f.split('_'); a=K[k]; g=r['got']; u=r['unsure']; secs+=t
        if a.get('card'): bad=bool(g.get('acct') or g.get('ifsc')); wrong+=bad; print('FAIL' if bad else 'ok  ',f,'a debit card gives no numbers',{x:g[x] for x in g} if bad else ''); continue
        n+=1; S=[]
        for w in ('acct','ifsc'):
            v=g.get(w,''); s='right' if v==a[w] and w not in u else 'right?' if v==a[w] else 'none' if not v else 'wrong?' if w in u else 'WRONG'; S.append(s); T.setdefault(h,{}).setdefault(s,0); T[h][s]+=1; wrong+=s=='WRONG'
        nm='name' if same(g.get('holder',''),a['holder']) else 'no name' if not g.get('holder') else 'name: '+g['holder']; ok=S[0][:5]=='right' and S[1][:5]=='right' and r['kind']=='bank'; full+=ok
        print('ok  ' if ok and nm=='name' and 'WRONG' not in S else 'part' if ok and 'WRONG' not in S else 'FAIL' if 'WRONG' in S else '----',f'{f:18} {t:5.1f}s kind={r["kind"]:8} acct {S[0]:7} ifsc {S[1]:7} {nm}',' '.join(f'{w}={g.get(w)}' for w,s in zip(('acct','ifsc'),S) if s[:5]!='right' and g.get(w)),r.get('err',''))
    for h in H1:
        if h in T: print(f'{h:8}',T[h])
    print(f'{full} of {n} photos gave the account number and IFSC, {wrong} WRONG numbers not marked, {secs/max(1,len(R)):.0f} s a photo'); print('ALL PASS' if not wrong and full>=n*.93 else 'FAILED')
