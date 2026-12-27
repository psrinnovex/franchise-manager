# Reads the made-up photos of Zepto's Outbound screen (mkmetrics.py) with the app's own reader in a real browser.
# python3 readmetrics.py [names]: every number must be right or marked as not clear. A wrong number without a mark fails.
import functools, http.server, json, os, subprocess, sys, threading
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__)); APP=os.environ.get('APP') or os.path.join(HERE,'..','app'); D='/tmp/mkm'; bad=0
if not os.path.exists(D+'/key.json'): subprocess.run([sys.executable,os.path.join(HERE,'mkmetrics.py'),D],check=True)
KEY=json.load(open(D+'/key.json')); LAST=KEY['last']; DAYS=KEY['days']
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    def translate_path(self,p): return D+p.split('?')[0][4:] if p.startswith('/mkm/') else super().translate_path(p)
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=APP)); threading.Thread(target=srv.serve_forever,daemon=True).start(); U=f'http://127.0.0.1:{srv.server_port}'
JS="""async([names,now])=>{const M=await import('/js/readmetrics.js'),T=await import('/js/sheet.js'),P=[];const t=performance.now();for(const n of names){const f=await (await fetch('/mkm/'+n)).blob();P.push(await M.metricsPhoto(await T.drawnPicture(new File([f],n,{type:f.type})),{words:T.photoWords,read:T.readCanvas},{now:new Date(now)}))}
const good=P.filter(p=>p&&p.days),j=good.length?M.joinMetrics(good):null;return{ms:Math.round(performance.now()-t),err:P.map(p=>p?p.err||'':'none'),other:good.flatMap(p=>p.other),j}}"""
def ok(n,v,x=''):
    global bad; bad+=0 if v else 1; print('ok  ' if v else 'FAIL',n,'' if v else x,flush=True)
def read(names):
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path='/opt/pw-browsers/chromium',args=['--no-sandbox']); p=b.new_page(); p.goto(U+'/js/lang.js'); r=p.evaluate(JS,[names,LAST+'T21:00:00']); b.close(); return r
SETS=[('three photos of one screen',['p1.jpg','p2.jpg','p3.jpg'],24,3),('tilted to the other side',['left.jpg'],11,8),('a smaller photo',['small.jpg'],11,8),('a straight screenshot',['shot.png'],24,0),('a small screenshot',['shot1280.png'],11,2),('with a line the app does not know',['extra.jpg'],8,8),('a narrow window',['narrow.png'],12,2),('a photo of a narrow window',['narrow.jpg'],12,10),('a photo of a wide screen',['wide.jpg'],12,10),('weeks instead of days',['weeks.jpg'],0,0),('no dates in the photo',['nodates.jpg'],0,0)]
want=sys.argv[1:]; S=[s for s in SETS if not want or any(w in f for w in want for f in s[1])]
with ThreadPoolExecutor(4) as ex: R=list(ex.map(lambda s: read(s[1]),S))
for (name,files,lines,most),r in zip(S,R):
    if not lines: ok(f'{name}: says so',r['err']==['mweeks' if 'weeks' in files[0] else 'mdates'],r['err']); continue
    if not r['j']: ok(name,False,r['err']); continue
    j=r['j']; wrong=[]; marked=[]; right=odd=0; keys=set()
    for d,V in DAYS.items():
        O=j['odd'].get(d) or []; G=j['days'].get(d) or {}; keys|=set(G)|set(j['none'].get(d) or [])
        for k in set(G)|set(j['none'].get(d) or [])|set(O):
            v=V.get(k) or 0   # a dash is 0
            if k in O: odd+=1; marked.append(f'{d[8:]}.{k} {v} read {G.get(k)}')
            elif G.get(k)==v: right+=1
            else: wrong.append((d,k,v,G.get(k)))
    ok(f'{name}: {len(files)} read in {r["ms"]/1000:.0f} s, all days',sorted(j['days'])==sorted(DAYS),sorted(j['days'])); ok(f'  {right} right, {odd} marked, none wrong',not wrong,wrong); ok(f'  all {lines} lines are found',len(keys)==lines,(len(keys),sorted(keys))); ok(f'  at most {most} are marked',odd<=most,marked)
    if 'extra.jpg' in files: ok('  the unknown line is named',any('rong' in x for x in r['other']),r['other'])
print('ALL PASS' if not bad else f'{bad} FAILED'); sys.exit(bad>0)
