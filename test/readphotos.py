# Reads rosters with made-up people in a real browser, clear and damaged, and compares every name, code and day with the right answer.
# What was read wrong but not marked as unsure must be 0: that is the rule that matters. python3 readphotos.py [all]
import sys, json, os, threading, http.server, subprocess
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__)); APP=HERE+'/../app'; OUT='/tmp/mk'; os.makedirs(OUT,exist_ok=True); subprocess.run([sys.executable,HERE+'/mksheet.py',OUT],check=True)
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.wasm':'application/wasm'}
    def translate_path(s,p): p=p.split('?')[0]; return OUT+p[3:] if p.startswith('/mk/') else APP+p
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8898),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
K=json.load(open(OUT+'/key.json')); SH=[{'name':'Morning','start':'06:00','end':'15:00'},{'name':'Evening','start':'14:00','end':'23:00'},{'name':'Night','start':'22:00','end':'07:00'}]; bad=0
JS="""async([f,list,shifts])=>{const R=await import('/js/readgrid.js'),T=await import('/js/sheet.js');const img=await createImageBitmap(await (await fetch('/mk/'+f+'.jpg')).blob());const r=await R.photoRoster(img,{list,shifts,today:'2026-12-25'},(c,s,o)=>T.readCanvas(c,s,o),()=>{});return r&&JSON.parse(JSON.stringify(r))}"""
F=[f'{k}_{h}' for k in K for h in (['clean','small','blur','shake','dark','photo','softphoto','tilted'] if sys.argv[1:]==['all'] else ['clean','blur','photo'])]; tot=[0]*6
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); p=b.new_page(); p.goto('http://127.0.0.1:8898/js/lang.js')
    for f in F:
        k=K[f.split('_')[0]]; L=[{'id':x['code'],'name':x['name'].title(),'team':'packer',**({'code':x['code']} if i%2 else {})} for i,x in enumerate(k['rows'])]; r=p.evaluate(JS,[f,L,SH]); n=len(k['rows'])
        if not r: print('---',f,'no table found, a person is told so'); tot[4]+=n; continue
        right=wrong=ask=mr=mw=ma=0; by={x['code']:x for x in k['rows']}
        for i,x in enumerate(r['rows']):
            q=by.get(x['id']) if x['id'] else None
            if not x['id']: ask+=1; continue
            if len(r['rows'])==n and x['id']!=k['rows'][i]['code']: wrong+=1; continue
            right+=1
            for d,m in zip(k['days'],q['marks']):
                g=x['marks'].get(d)
                if not g or not g['sure']: ma+=1
                elif g['v']==m.replace('.',''): mr+=1
                else: mw+=1
        dates=[d['date'] for d in r['dates']]; badday=any(d['sure'] and d['date']!=k['days'][i] for i,d in enumerate(r['dates'])); bad+=wrong+mw+badday; tot=[a+c for a,c in zip(tot,[right,wrong,ask,mr,0,mw])]
        print('FAIL' if wrong or mw or badday else 'ok  ',f'{f}: {right} of {n} people, {ask} asked, {wrong} WRONG; {mr} days right, {ma} asked, {mw} WRONG'+(' DATES '+str(dates) if badday else ''),flush=True)
    b.close()
if tot[0]<0.93*(tot[0]+tot[2]+tot[4]): bad+=1; print('FAIL too many people had to be asked',tot)
print('ALL PASS' if not bad else f'{bad} FAILED')
