# Made-up "Shift Details" screens of Zepto's Thor app, as screenshots, sent on by WhatsApp, and photographed from another phone, read with the app's own reader in a real browser.
# Orders, IPP and the refreshed time are compared. A number that is wrong and not marked must be 0, and so must a wrong time.
#   python3 readthor.py [damages or screens]     SEED=5 makes other screens, N=12 how many     pictures go to /tmp/thor
import sys, os, json, random, threading, http.server, time, multiprocessing as mp
HERE=os.path.dirname(os.path.abspath(__file__)); APP=os.environ.get('APPDIR') or HERE+'/../app'; SEED=int(os.environ.get('SEED') or 1); N=int(os.environ.get('N') or 12); OUT=f'/tmp/thor{SEED}'; sys.path.insert(0,HERE)
import cv2, numpy as np, mksheet as M
W=lambda im,w: M.rs(im,w/im.shape[1])
# A phone in someone's hand: its black frame on a table, a little turned and seen from the side.
def held(im,seed,part,dx,turn=0):
    im=W(im,1000); b=26; im=cv2.copyMakeBorder(im,b*3,b*3,b,b,cv2.BORDER_CONSTANT,value=(18,18,20)); h,w=im.shape[:2]; H=int(h/part); V=int(H*.75); r=np.random.default_rng(seed); y,x=np.mgrid[0:H,0:V]
    bg=(np.array([92,118,140])[None,None]*(0.75+0.25*np.sin(x/97+y/160))[:,:,None]).astype('uint8'); ox,oy=(V-w)//2,(H-h)//2; s=np.float32([[0,0],[w,0],[w,h],[0,h]]); a=np.deg2rad(turn); R=np.float32([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]]); d=(s-[w/2,h/2])@R.T+[w/2,h/2]+r.uniform(-dx,dx,(4,2))*[w,w]+[ox,oy]
    P=cv2.getPerspectiveTransform(s,d.astype('float32')); m=cv2.warpPerspective(np.full((h,w),255,'uint8'),P,(V,H)); q=cv2.warpPerspective(im,P,(V,H),flags=cv2.INTER_AREA); return np.where(m[:,:,None]>127,q,bg)
def glare(im): h,w=im.shape[:2]; y,x=np.mgrid[0:h,0:w]; g=np.exp(-(((x-w*.62)/(w*.22))**2+((y-h*.36)/(h*.12))**2)); return (im+(170*g)[:,:,None]).clip(0,255).astype('uint8')
HURT={'clean':(lambda i:i,92),'whatsapp':(lambda i:W(i,720),50),'small':(lambda i:W(i,480),60),'tiny':(lambda i:W(i,360),55),'blur':(lambda i:M.B(W(i,1080),3.2),70),'shake':(lambda i:M.shake(W(i,1080),13),70),
 'photo':(lambda i:M.noise(M.light(M.screen(held(i,1,.92,.02,2))),5),70),'dark':(lambda i:M.light(M.noise(M.B(held(i,2,.9,.02,-2),1.6),7),.4),60),'tilted':(lambda i:M.noise(M.B(held(i,3,.8,.04,7),1.4),5),65),'far':(lambda i:M.noise(M.B(W(held(i,4,.55,.03,-4),1000),.8),4),70),'soft':(lambda i:M.noise(M.B(W(held(i,5,.85,.03,3),1080),2.2),5),60),'glare':(lambda i:M.noise(glare(held(i,6,.9,.02,1)),4),70)}
def html(o,font,dark,wide,gap):
    a,b,c,e,l=('#eceff4','#fff','#16191f','#4b5d70','#e3e7ec') if not dark else ('#101418','#1c2228','#f2f4f6','#a9b4c0','#2c343c'); f=os.environ.get('ROBOTO'); face=''.join(f"@font-face{{font-family:Rob;font-weight:{w};src:url(data:font/woff2;base64,{__import__('base64').b64encode(open(f'{f}/roboto-latin-{w}-normal.woff2','rb').read()).decode()})}}" for w in (400,500,700)) if f and font=='Rob' else ''
    return f'''<!doctype html><style>{face}*{{box-sizing:border-box;margin:0}}body{{font:400 14px/19px {font},Inter,"Liberation Sans",sans-serif;background:{a};color:{e};width:{wide}px}}.t{{background:{b};padding:7px 18px 0;font-size:12px;color:{c};display:flex;justify-content:space-between}}.h{{background:{b};padding:16px 20px 10px 44px}}.h h1{{font:500 17px/22px inherit;font-family:inherit;color:{c}}}.h small{{font-size:11.5px}}h2{{font-size:16px;margin:22px 16px 10px;color:{c}}}.p{{background:{b};margin:0 14px;border-radius:14px;padding:16px}}.r{{display:grid;grid-template-columns:1fr 1fr}}.r+.r{{margin-top:{gap}px;border-top:1px solid {l};padding-top:{gap}px}}strong{{display:block;font-weight:{o['bold']};font-size:22px;line-height:30px;color:{c}}}.b{{background:{'#fff3d6' if not dark else '#4a3c14'};margin:14px;padding:10px;font-size:12.5px;border-radius:10px;color:{'#5b4a1b' if not dark else '#f3e3b4'}}}</style><div class=t><span>{o['clock']}</span><span>5G 78%</span></div><div class=h><h1>Shift Details</h1><small>refreshed at {o['time']}</small></div><div class=b>Non ATA idle time and break time will NOT be counted in work hours</div><h2>Performance (Today)</h2><div class=p><div class=r><div>Orders<strong>{o['orders']}</strong></div><div>IPP<strong>{o['ipp']}</strong></div></div><div class=r><div>Defect count<strong>{o['def']}</strong></div><div>Defect Rate<strong>{o['rate']}%</strong></div></div></div><div class=b>Check Packman App for previous day data</div><div style="height:180px"></div>'''
def make(F):
    os.makedirs(OUT,exist_ok=True); r=random.Random(SEED); K={}; from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        for k in range(N):
            h,m=r.randrange(1,13),r.randrange(60); ap=r.choice(['am','pm']); v=r.choice([r.randrange(3,30),r.randrange(40,100),r.randrange(100,400)]); i=r.choice([str(r.randrange(20,260)),f'{r.uniform(8,260):.1f}',f'{r.uniform(8,260):.2f}']); d=r.randrange(0,9)
            o=dict(orders=v,ipp=i,time=f'{h:02d}:{m:02d} {ap}',clock=f'{h}:{min(59,m+2):02d}',rate=f'{100*d/v:.1f}' if d else '0',bold=r.choice([500,600,700])); o['def']=d
            wide,z=r.choice([(360,3),(393,2.75),(412,2.625),(360,2)]); p=b.new_page(viewport={'width':wide,'height':760},device_scale_factor=z); p.set_content(html(o,r.choice(['Rob','Inter','"Liberation Sans"','"Noto Sans"']),k%3==2,wide,r.choice([10,14,20]))); p.wait_for_timeout(120); p.screenshot(path=f'{OUT}/s{k}.png'); p.close()
            K[f's{k}']=dict(orders=v,ipp=float(i),rt=f"{h%12+(12 if ap=='pm' else 0):02d}:{m:02d}"); im=cv2.imread(f'{OUT}/s{k}.png')
            for f in F: M.HURT[f]=HURT[f]; M.hurt(im,f,f'{OUT}/s{k}_{f}.jpg')
        b.close()
    return K
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.wasm':'application/wasm'}
    def translate_path(s,p): p=p.split('?')[0]; return OUT+p[2:] if p.startswith('/p/') else APP+p
    def log_message(s,*a): pass
JS="""async f=>{const O=await import('/js/ownshot.js');const b=await (await fetch('/p/'+f+'.jpg')).blob();const r=await O.readShot(new File([b],f+'.jpg',{type:'image/jpeg'}),()=>{});return r&&{v:r.v,odd:r.odd,rt:r.rt}}"""
def work(a):
    L,K=a; from playwright.sync_api import sync_playwright; srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H); threading.Thread(target=srv.serve_forever,daemon=True).start(); out=[]
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); p=b.new_page(); p.goto(f'http://127.0.0.1:{srv.server_port}/js/lang.js')
        for f in L:
            t=K[f.split('_')[0]]; s=time.time()
            try: g=p.evaluate(JS,f)
            except Exception as e: print('   ',f,str(e)[:200]); g=None
            q=lambda k: 'refused' if g is None else 'blank' if g['v'][k] is None else ('right' if k not in g['odd'] else 'asked') if g['v'][k]==t[k] else ('asked' if k in g['odd'] else 'WRONG'); a,i=q('orders'),q('ipp'); c='refused' if g is None else 'blank' if not g['rt'] else 'right' if g['rt']==t['rt'] else 'WRONG'
            out.append((f,a,i,c,time.time()-s)); bad='WRONG' in (a,i,c); (bad or (a,i)!=('right','right') or os.environ.get('ALL')) and print('FAIL' if bad else 'ok  ',f'{f}: Orders {a}, IPP {i}, time {c}',f'{time.time()-s:.0f}s',json.dumps(dict(got=g,true=t)) if bad else '',flush=True)
        b.close()
    return out
if __name__=='__main__':
    A=sys.argv[1:]; F=[h for h in HURT if h in A] or list(HURT); K=make(F); S=[k for k in K if k in A] or list(K); L=[f'{k}_{h}' for h in F for k in S]; n=int(os.environ.get('JOBS') or 4)
    with mp.get_context('spawn').Pool(n) as P: R=[x for y in P.map(work,[(L[j::n],K) for j in range(n)]) for x in y]
    print(f"\n{'':10}{'both numbers':>14}{'asked':>7}{'refused':>9}{'WRONG':>7}{'time':>7}{'s':>5}")
    for h in F: Q=[x for x in R if x[0].endswith('_'+h)]; print(f"{h:10}{sum(x[1]==x[2]=='right' for x in Q):>8} of {len(Q)}{sum(x[1]!='refused' and 'WRONG' not in x[1:3] and x[1:3]!=('right','right') for x in Q):>6}{sum(x[1]=='refused' for x in Q):>9}{sum((x[1]=='WRONG')+(x[2]=='WRONG') for x in Q):>7}{sum(x[3]=='right' for x in Q):>7}{sum(x[4] for x in Q)/len(Q):>6.1f}")
    bad=sum(x.count('WRONG') for x in R); good=sum(x[1]==x[2]=='right' for x in R); print(f'{good} of {len(R)} screens fully read ({100*good/len(R):.0f}%), {bad} wrong and not marked'); print('ALL PASS' if not bad else 'FAILED'); sys.exit(1 if bad else 0)
