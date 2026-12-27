# Photos of staff lists made in Excel, with made-up people, clear and damaged, read in a real browser: names, work, mobile numbers, pay, dates and bank numbers.
# A number that is wrong and not left out must be 0.   python3 readlist.py [old] [names]     SEED=5 makes other people
import sys, json, os, random, datetime, threading, http.server
from concurrent.futures import ProcessPoolExecutor
import mkweek as W, mksheet as M
from PIL import Image
import numpy as np, cv2
HERE=os.path.dirname(os.path.abspath(__file__)); APP=os.environ.get('APPDIR') or HERE+'/../app'; SEED=int(os.environ.get('SEED') or 11); OUT='/tmp/mkl'+('' if SEED==11 else str(SEED)); os.makedirs(OUT,exist_ok=True); HOW=['clean','small','blur','photo','dark','tilted']
def make():
    R=random.Random(SEED); FN='Tarun Meghana Kiranmai Farhan Harish Bhavna Shravani Yamini Raghav Indu Umesh Omkar Pallavi Lohith Jeevan Dinesh Chaitra Vandana Zubair Gowri'.split(); LN='Nayak Tudu Khatun Lakra Boro Mahato Mondal Oraon Das Behera Munda Sharma Gouda Shaikh Kullu Hegde Barua'.split(); K={}
    def P(n): 
        o=[]
        for i in range(n): o.append({'name':f'{FN[(i*7+n)%20]} {R.choice(LN)}','team':R.choice(['packer','putaway']),'phone':R.choice('6789')+''.join(R.choice('0123456789') for _ in range(9)),'pay':R.randrange(140,260)*100,'joined':f'2026-{R.randrange(1,12):02d}-{R.randrange(1,29):02d}','code':f'EMP{R.randrange(10**6,2*10**6):07d}','acct':''.join(R.choice('0123456789') for _ in range(R.choice([11,14,12]))),'ifsc':R.choice(['SBIN','HDFC','KKBK','CNRB'])+'0'+''.join(R.choice('0123456789') for _ in range(6))})
        return o
    dm=lambda d:'/'.join(reversed(d.split('-')))
    for k,f,head,cell,widths,left,tint in [('staff','cal',['S.No','Employee Name','Designation','Mobile No','Salary','DOJ'],lambda i,p:[i+1,p['name'],'Packer' if p['team']=='packer' else 'Putaway',p['phone'],p['pay'],dm(p['joined'])],[46,180,110,110,80,100],(1,),(189,215,238)),
        ('zepto','ari',['Emp Code','Name','Role','Contact Number'],lambda i,p:[p['code'],p['name'].upper(),'FR_Packer' if p['team']=='packer' else 'FR_IB Associate',p['phone']],[110,200,140,130],(1,2),(255,255,255)),
        ('rupee','cal',['Name','Work Type','Monthly Salary','Joining Date','Phone Number'],lambda i,p:[p['name'],'Packing' if p['team']=='packer' else 'Put away',f"₹{p['pay']:,}",datetime.date.fromisoformat(p['joined']).strftime('%d-%b-%Y'),p['phone']],[180,120,120,120,120],(0,),(55,86,35)),
        ('bare','ari',['Name','Role','Mobile','Salary'],lambda i,p:[p['name'],'Packer' if p['team']=='packer' else 'Putaway',p['phone'],p['pay']],[200,120,140,90],(0,1),(255,255,255)),
        ('bank','cal',['Name','Account Number','IFSC Code','Phone','Gross Salary'],lambda i,p:[p['name'],p['acct'],p['ifsc'],p['phone'],f"{p['pay']:,}"],[180,140,120,110,110],(0,),(0,112,192))]:
        L=P(14); rows=[head]+[cell(i,p) for i,p in enumerate(L)]; im=W.draw(rows,widths,font=f,fills={(0,j):tint for j in range(len(head))},bold=(0,),left=left,line=None if k=='bare' else (0,0,0)); im=cv2.cvtColor(np.array(im),cv2.COLOR_RGB2BGR) if not isinstance(im,np.ndarray) else im; K[k]={'keys':{'staff':['name','team','phone','pay','joined'],'zepto':['name','team','phone','code'],'bank':['name','phone','pay','acct','ifsc'],'rupee':['name','team','phone','pay','joined'],'bare':['name','team','phone','pay']}[k],'people':L}
        for h in HOW: M.hurt(im,h,f'{OUT}/{k}_{h}.jpg')
    json.dump(K,open(OUT+'/key.json','w'))
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.wasm':'application/wasm'}
    def translate_path(s,p): p=p.split('?')[0]; return OUT+p[3:] if p.startswith('/ml/') else APP+p
    def log_message(s,*a): pass
OLD="""async f=>{const S=await import('/js/sheet.js'),P=await import('/js/people.js');const x=await S.photoWords(await (await fetch('/ml/'+f+'.jpg')).blob(),()=>{},{plain:true,wide:1800});
 const cells=x.lines.map(ws=>{const o=[];for(const w of [...ws].sort((a,b)=>a.x0-b.x0)){const p=o[o.length-1],h=w.y1-w.y0;if(p&&w.x0-p.x1<h*1.1){p.t+=' '+w.t;p.x1=w.x1}else o.push({t:w.t,x0:w.x0,x1:w.x1})}return o}),at=cells.findIndex(r=>r.length>=2&&r.some(c=>/name/i.test(c.t)));let rows=cells.map(r=>r.map(c=>c.t));if(at>=0){const H=cells[at];rows=[H.map(c=>c.t),...cells.slice(at+1).map(r=>{const o=H.map(()=>'');for(const c of r){let b=-1,best=-1e9;H.forEach((h,i)=>{const over=Math.min(c.x1,h.x1)-Math.max(c.x0,h.x0);if(over>best){best=over;b=i}});o[b]=o[b]?o[b]+' '+c.t:c.t}return o})]}return P.readPeople(rows,['Morning','Evening','Night'],{photo:true,today:'2026-12-25'}).list}"""
NEW="""async f=>{const S=await import('/js/sheet.js'),P=await import('/js/people.js'),L=await import('/js/readlist.js');const r=await L.photoList(await S.drawnPicture(await (await fetch('/ml/'+f+'.jpg')).blob()),S.readCanvas);return r&&P.readPeople(r.rows,['Morning','Evening','Night'],{photo:true,today:'2026-12-25'}).list}"""
def work(a):
    n,F,js=a; from playwright.sync_api import sync_playwright; import time
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H); threading.Thread(target=srv.serve_forever,daemon=True).start(); K=json.load(open(OUT+'/key.json')); out=[]
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); p=b.new_page(); p.goto(f'http://127.0.0.1:{srv.server_port}/js/lang.js')
        for f in F:
            k=K[f.split('_')[0]]; t=time.time()
            try: r=p.evaluate(js,f) or []
            except Exception as e: print('   ',f,str(e)[:300]); r=[]
            right=left=0; wrong=[]; names=0
            for i,x in enumerate(k['people']):
                near=[q for q in r if q['name'].lower().replace(' ','')==x['name'].lower().replace(' ','')] or [q for q in r if x['phone'] and q.get('phone')==x['phone']]; q=near[0] if near else (r[i] if len(r)==len(k['people']) else None)
                for y in k['keys']:
                    m=(q or {}).get('ids') or {}; g=None if not q else m.get(y) if y in('acct','ifsc') else q.get(y); w=x[y]
                    if y=='name': names+=bool(q and q['name'].lower()==w.lower())
                    if g in (None,'',0): left+=1
                    elif str(g).lower()==str(w).lower(): right+=1
                    else: wrong.append((y,g,w))
            nums=[z for z in wrong if z[0] not in('name','team')]; out.append((f,right,left,len(wrong),len(nums))); print('FAIL' if nums else 'ok  ',f"{f}: {right} right, {left} left out, {len(wrong)-len(nums)} names or work misspelled, {len(nums)} numbers WRONG   {time.time()-t:.0f}s",wrong[:4],flush=True)
        b.close()
    return out
if __name__=='__main__':
    if not os.path.exists(OUT+'/key.json'): make()
    A=sys.argv[1:]; js=OLD if 'old' in A else NEW; A=[a for a in A if a!='old']; F=[f'{k}_{h}' for k in ('staff','zepto','bank','rupee','bare') for h in HOW if not A or k in A or h in A or f'{k}_{h}' in A]; P0=os.environ.get('PART'); F=F[int(P0[0])::int(P0[2])] if P0 else F; n=int(os.environ.get('N') or 3)
    with ProcessPoolExecutor(n) as ex: R=[x for L in ex.map(work,[(i,F[i::n],js) for i in range(n)]) for x in L]
    a,b,c,d=(sum(x[i] for x in R) for i in (1,2,3,4)); print(f'{a} right, {b} left out, {c-d} words misspelled, {d} numbers WRONG: {100*a/max(1,a+b+c):.1f}% right'); print('ALL PASS' if not d else 'FAILED')
