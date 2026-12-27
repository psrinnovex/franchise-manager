# Reads the made-up Aadhaar backs of mkback.py in a real browser: the address and the father, mother, husband or care-of name must be exactly what is printed on the card, also when the square code is rubbed off.   python3 readhome.py [names]
import sys, json, os, re, threading, http.server, subprocess, time
from concurrent.futures import ProcessPoolExecutor
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); import readbank as R; OUT=os.environ.get('CARDS') or '/tmp/ab'
class H(R.H):
    def translate_path(s,p): p=p.split('?')[0]; return OUT+p[3:] if p.startswith('/bk/') else R.APP+p
def work(a):
    n,F=a; from playwright.sync_api import sync_playwright
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',8912+n),H); threading.Thread(target=srv.serve_forever,daemon=True).start(); out=[]
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); p=b.new_page(); p.goto(f'http://127.0.0.1:{8912+n}/index.html'); p.wait_for_timeout(500)
        for f in F:
            t=time.time()
            try: r=p.evaluate(R.JS,f)
            except Exception as e: r={'kind':'ERR','got':{},'unsure':[],'err':str(e)[:300]}
            out.append((f,r,time.time()-t))
        b.close()
    return out
def plain(s): return re.sub(r'\b(PO|DIST): ','',s).lower()
def want(s): return re.sub(r',+ ?,',',',re.sub(r'^[SDWC]/O:? [^,]+, ','',s)).replace(',,',',')
def kin(s): m=re.match(r'^([SDWC])/O:? ([^,]+), ',s); return (m[2].lower(),m[1]) if m else ('','')
def dup(s):   # the same place twice in a row counts once
    o=[]; [o.append(x) for x in re.split(r', | - ',plain(s)) if x not in o]; return o
if __name__=='__main__':
    if not os.path.exists(OUT+'/key.json'): subprocess.run([sys.executable,HERE+'/mkback.py',OUT],check=True)
    K=json.load(open(OUT+'/key.json')); F=[x[:-4] for x in sorted(os.listdir(OUT)) if x.endswith('.jpg')]; pick=sys.argv[1:]; F=[f for f in F if not pick or any(x in (f,*f.split('_')) for x in pick)]; bad=0
    with ProcessPoolExecutor(2) as ex: L=sorted(x for y in ex.map(work,[(i,F[i::2]) for i in range(2)]) for x in y)
    for f,r,t in L:
        w=want(K[f.split('_')[0]]['printed']); g=r['got'].get('address',''); ok=dup(g)==dup(w) and r['kind']=='aadhaar' and r.get('closed') and '0000' not in json.dumps(r['got']); who=((r['got'].get('parent') or r['got'].get('careOf') or '').lower(),r['got'].get('parentOf') or ('C' if r['got'].get('careOf') else '')); ok=ok and (who==kin(K[f.split('_')[0]]['printed']) or (not kin(K[f.split('_')[0]]['printed'])[0] and not who[0])); mild=not ok and ('address' in r['unsure'] or 'parent' in r['unsure']); bad+=not ok and not mild
        print('ok  ' if ok else 'mark' if mild else 'FAIL',f'{f:11} {t:4.1f}s','code ' if r.get('qr') else 'words','' if ok else f'\n       got  {who} {g}\n       want {kin(K[f.split("_")[0]]["printed"])} {w}',r.get('err',''))
    print('ALL PASS' if not bad else f'{bad} FAILED')
