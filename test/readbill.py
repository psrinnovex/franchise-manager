# Zepto's bill as a screenshot and as a photo, clear and damaged, with made-up numbers. Every line is compared. What is wrong while the bill "adds up" must be 0.
#   python3 readbill.py [bills such as 3 4] [damages]     pictures go to /tmp/readbill
import sys, os, json, threading, http.server, random
HERE=os.path.dirname(os.path.abspath(__file__)); APP=os.environ.get('APPDIR') or HERE+'/../app'; OUT='/tmp/readbill'; os.makedirs(OUT,exist_ok=True); sys.path.insert(0,HERE)
import mkpapers as mk, mksheet as M; import cv2
from playwright.sync_api import sync_playwright
mk.OUT=OUT; A,B,C,D,E,W=(214,84,200),(34,34,34),(150,215,130),(178,160,225),(20,52,40),'white'; K='black'; RED=(255,70,70)
def money(n):
    s=str(n)
    if len(s)<=3: return s
    h,t=s[:-3],s[-3:]; p=[]
    while len(h)>2: p.insert(0,h[-2:]); h=h[:-2]
    return ','.join([x for x in [h]+p if x]+[t])
def make(k):
    r=random.Random(k); v=lambda a,b: r.randint(a,b); plus=dict(man=v(500000,900000),inc=v(300,4000),opex=v(20000,60000),shr=v(2000,15000),slab=v(90000,190000)); minus=dict(dg=v(9000,30000),water=v(2000,7000),manr=v(20000,70000),ins=v(1000,5000)); adj=sum(plus.values()); net=adj-sum(minus.values())
    rows=[('Zone','South',A,K),('City','Bengaluru',A,K),('Store Name','BLR-Lake Road',A,K),('Franchise Models','Cost + OPD Model',A,K),('Vendor Code',f'NK-{v(10000,99999)}',A,K),('Payout Month','Nov-26',A,K),('Orders',money(v(20000,60000)),D,K),('OPD',money(v(900,2500)),D,K),('Rent','0',E,W),('Electricity','0',E,W),('Manpower Costs',money(plus['man']),E,W),('Total Incentive',money(plus['inc']),E,W),('Opex Reimbursement',money(plus['opex']),E,W),('Shrinkage Payback',money(plus['shr']),E,W),('Cost plus OPD Model Slab Payout',money(plus['slab']),E,W),('Final Adjusted Payout',money(adj),C,K),('DG Capex Deduction',money(minus['dg']),B,RED),('Water Deduction',money(minus['water']),B,RED),('Manpower Recovery',money(minus['manr']),B,RED),('Insurance Debit',money(minus['ins']),B,RED),('Other Deductions','0',B,RED),('Final Net Payout',money(net),C,K)]
    mk.bill(f'b{k}_',rows,len(rows)); return dict(adj=adj,net=net,plus=sorted(plus.values()),minus=sorted(minus.values()))
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(s,p): p=p.split('?')[0]; return OUT+p[2:] if p.startswith('/p/') else APP+p
    def log_message(s,*a): pass
# The same steps as rowsOf and billfile in billing.js.
JS="""async f=>{const T=await import('/js/table.js'),B=await import('/js/bill.js'),S=await import('/js/sheet.js'),C=await import('/js/core.js');const b=await (await fetch('/p/'+f)).blob(),safe=q=>q.catch(()=>null),good=R=>{if(!R)return false;const{bill:x,odd}=B.readBill(R);return C.has(x.adj)&&C.has(x.net)&&B.checkBill(x).ok&&!odd.length};let how='table',R=await safe(T.readTable(b,()=>{}));if(!good(R)){how='twice';R=B.joinRows(R,await safe(T.readTable(b,()=>{},true)))}if(!R||B.readBill(R).hits<4){how='words';R=B.textRows((await S.photoText(b,()=>{})).split('\\n'))}const q=B.settleBill(R),x=q.bill,c=B.checkBill(x),v=o=>Object.values(o||{}).map(Number).filter(Boolean).sort((a,b)=>a-b);return{how,ok:c.ok&&C.has(x.adj)&&C.has(x.net),odd:q.odd,adj:Number(x.adj)||0,net:Number(x.net)||0,plus:v(x.plus),minus:v(x.minus)}}"""
if __name__=='__main__':
    KS=[int(a) for a in sys.argv[1:] if a.isdigit()] or [1,2]; HOW=[a for a in sys.argv[1:] if not a.isdigit()] or ['clean','small','blur','shake','dark','photo','softphoto','tilted']; srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H); threading.Thread(target=srv.serve_forever,daemon=True).start(); good=bad=0; import time
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); p=b.new_page(); p.goto(f'http://127.0.0.1:{srv.server_port}/js/lang.js')
        for k in KS:
            t=make(k); im=cv2.imread(f'{OUT}/b{k}_1.jpg')
            for h in HOW:
                M.hurt(im,h,f'{OUT}/b{k}_{h}.jpg'); s=time.time(); r=p.evaluate(JS,f'b{k}_{h}.jpg'); right=all(r[x]==t[x] for x in t); wrong=r['ok'] and not right; good+=right; bad+=wrong
                print('FAIL' if wrong else 'ok  ',f'b{k}_{h}:', 'all right' if right else 'WRONG and not noticed' if wrong else 'does not add up, the app says so',r['how'],f'{time.time()-s:.0f}s','' if right else json.dumps(dict(got=r,true=t))[:420],flush=True)
        b.close()
    n=len(KS)*len(HOW); print(f'{good} of {n} bills read fully, {bad} wrong and not noticed'); print('ALL PASS' if not bad else 'FAILED')
