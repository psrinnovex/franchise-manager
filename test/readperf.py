# Reads the packer performance by date (Packer, Date, Hours Worked, Orders, Items, IPP) from made-up pictures in a real browser,
# clear and damaged, and compares every number with the right answer. What was read wrong but not marked as unsure must be 0.
# python3 readperf.py [all]
import sys, json, os, threading, http.server, subprocess
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__)); APP=HERE+'/../app'; OUT='/tmp/mkperf'; os.makedirs(OUT,exist_ok=True); subprocess.run([sys.executable,HERE+'/mkperf.py',OUT],check=True)
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.wasm':'application/wasm'}
    def translate_path(s,p): p=p.split('?')[0]; return OUT+p[3:] if p.startswith('/mk/') else APP+p
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8898),H); threading.Thread(target=srv.serve_forever,daemon=True).start(); K=json.load(open(OUT+'/key.json')); bad=0; tot=[0,0,0]
JS="""async([f,list])=>{const Z=await import('/js/readzepto.js'),T=await import('/js/sheet.js');const img=await createImageBitmap(await (await fetch('/mk/'+f+'.jpg')).blob());const r=await Z.zeptoPhoto(img,(c,s,o)=>T.readCanvas(c,s,o));return r&&{kind:r.kind,ok:r.ok,n:r.rows.length,d:(r.rows[0]||{}).d,...Z.zeptoPeople(r,list,{})}}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/local/bin/google-chrome',args=['--no-sandbox']); p=b.new_page(); p.goto('http://127.0.0.1:8898/js/lang.js')
    for k,q in K.items():
        for h in ['clean','small','blur','dark','photo','tilted'] if sys.argv[1:]==['all'] else ['clean','blur','photo']:
            L=[{'id':f'i{i}','name':n,'team':'packer'} for i,n in enumerate(q['names'])]
            r=p.evaluate(JS,[f'{k}_{h}',L]); n=len(q['rows'])*4
            if not r: print('---',k,h,'not read, a person is told so'); tot[2]+=n; continue
            right=wrong=ask=0
            if r['kind']!='perf': wrong+=1; print('     kind',r['kind'])
            if not (r.get('d') or '').lower().startswith(q['date'].split(' ')[0]): wrong+=1; print('     date',r.get('d'),'is',q['date'])
            if r['unknown']: wrong+=1; print('     unknown names',r['unknown'])
            for i,row in enumerate(q['rows']):
                got=r['people'].get(f'i{i}') or {}
                for key,v in zip(q['keys'],row[2:]):
                    if key not in got or f'i{i}.{key}' in r['odd']: ask+=1
                    elif abs(got[key]-v)<0.001: right+=1
                    else: wrong+=1; print('     ',row[0],key,got[key],'is',v)
            bad+=wrong; tot=[a+c for a,c in zip(tot,(right,wrong,ask))]; print('FAIL' if wrong else 'ok  ',f'{k} {h}: {right} right, {ask} asked, {wrong} WRONG'+('' if r['ok'] else ', not all rows fit'),flush=True)
    b.close()
if tot[0]<.9*sum(tot): bad+=1; print('FAIL too much had to be asked',tot)
print('ALL PASS' if not bad else f'{bad} FAILED',tot)
