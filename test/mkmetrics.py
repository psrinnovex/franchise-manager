# Draws Zepto's Metrics, Outbound screen with made-up numbers, as a straight screenshot and as a photo of a laptop: tilted, with shimmer, a shine and a soft side.
# python3 mkmetrics.py [out folder] [newest day, 2026-01-20] makes the pictures and the right answers (key.json) for readmetrics.py and outbound.py.
import datetime, json, os, random, sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
B='/usr/share/fonts/truetype/'; pick=lambda *n: next(B+x for x in n if os.path.exists(B+x))
SANS=pick('noto/NotoSans-Regular.ttf','liberation/LiberationSans-Regular.ttf','dejavu/DejaVuSans.ttf'); BOLD=pick('noto/NotoSans-Bold.ttf','liberation/LiberationSans-Bold.ttf','dejavu/DejaVuSans-Bold.ttf')
LINES=[('orders','Orders (Daily Average)','Orders'),('upo','U2O','Orders'),('pat80','PAT (80th Percentile)','Speed'),('packt','- Packing Time','Speed'),('hand','- Handshake Time','Speed'),('sipp','Outbound IPP','Speed'),('rto','# RTO','OB CX'),('manual','Manual Packed Orders (%)','OB CX'),('tdef','Total Defects (%)','OB CX'),('dhdef','- DH Defects (%)','OB CX'),('missing','- - Missing (%)','OB CX'),('expiry','- - Expiry (%)','OB CX'),('crush','- - Crush Damage (%)','OB CX'),('melted','- - Melted (%)','OB CX'),('cfcc','- - Complete Manual FCC (%)','OB CX'),('afcc','- - - Auto FCC (%)','OB CX'),('mfcc','- - - Manual FCC (%)','OB CX'),('catdef','- CAT Defects (%)','OB CX'),('stale','- - Stale Rotten (%)','OB CX'),('othdef','- - Others (%)','OB CX'),('rets','# Return Orders','OB CX'),('repl','# Replacement Orders','OB CX'),('rbsug','RB Bag Suggested (%)','Bags'),('rbscan','RB Bag Scanned (%)','Bags')]
fmt=lambda v: '-' if v is None else f'{v:.2f}'.rstrip('0').rstrip('.') if isinstance(v,float) else str(v)
def values(seed,n=7):   # as in Zepto: every percent is a count of orders. Total Defects is DH and CAT together, Complete Manual FCC is Auto and Manual FCC together. An order can have two defects, so DH and CAT are less than their lines together
    r=random.Random(seed); out=[]
    for c in range(n):
        o=r.randint(900,2400); p=lambda a,b:(lambda k: round(k/o*100,2) if k else None)(r.randint(a,b)); z=lambda *L: round(sum(x or 0 for x in L),2) or None
        d={'orders':o,'upo':round(r.uniform(4.2,5.6),2),'pat80':r.choice([None,r.randint(80,990)]),'packt':r.randint(70,340),'hand':r.randint(20,390),'sipp':r.randint(88,126),'rto':r.randint(3,19),'manual':p(2,14),'missing':p(1,12),'expiry':p(0,3),'crush':p(0,5),'melted':p(0,4),'afcc':p(0,4),'mfcc':p(1,8),'stale':p(3,14),'othdef':p(1,11),'rets':r.randint(1,14),'repl':r.randint(1,12),'rbsug':None,'rbscan':None}
        d['cfcc']=z(d['afcc'],d['mfcc']); k=lambda *L: round(max(1,round(sum(x or 0 for x in L)*r.uniform(.82,1)*o/100))/o*100,2); d['dhdef']=k(d['missing'],d['expiry'],d['crush'],d['melted'],d['cfcc']); d['catdef']=k(d['stale'],d['othdef']); d['tdef']=z(d['dhdef'],d['catdef']); out.append(d)
    return out
def screen(V,last,a=0,b=11,extra=(),heads=None,w=1720,rh=54,at=(40,520,700,142)):   # at: where the names, the buckets and the numbers start, and how wide a column is. extra: lines the app does not know, as (place, name)
    L=list(LINES[a:b])
    for pl,name in extra: L.insert(pl,('?',name,'OB CX'))
    H=230+rh*(len(L)+1)+70; im=Image.new('RGB',(w,H),(247,246,250)); d=ImageDraw.Draw(im); f=ImageFont.truetype(SANS,18); big=ImageFont.truetype(SANS,26); m=ImageFont.truetype(BOLD,18); g=ImageFont.truetype(SANS,15); N0,B0,X0,PW=at; X=[X0+PW*i for i in range(7)]   # as in Zepto, the numbers stand at the left edge of their column
    d.rectangle((0,0,w,60),fill=(226,226,240))
    for i,t in enumerate(['Me...','Inventor...','Customer','Dash...','Control','Down']): d.rounded_rectangle((20+190*i,12,190+190*i,50),8,fill=(205,205,232)); d.text((40+190*i,20),t+'   x',font=g,fill=(50,50,70))
    for i,t in enumerate(['Outbound','Inbound','Inventory Hygiene','Return','Hourly Metrics','Customer Tickets','Cafe Metrics']): d.text((40+205*i,86),t,font=m,fill=(30,30,40))
    d.rounded_rectangle((1090,140,1330,190),8,fill='white',outline=(200,200,210)); d.text((1120,153),'Download IPP Report',font=g,fill=(30,30,40)); d.rounded_rectangle((1340,140,1700,190),8,fill='white')
    for i,t in enumerate(['Last 7 Days','Last 7 Weeks','Last 7 Months']): d.rectangle((1340+120*i,140,1460+120*i,190),fill=(25,35,90) if (i==1)==(heads is not None) and i<2 else (240,240,245)); d.text((1356+120*i,155),t,font=ImageFont.truetype(SANS,14),fill='white' if (i==1)==(heads is not None) and i<2 else (90,90,100))
    y=230; d.rectangle((0,y,w,y+rh),fill=(205,208,232)); mid=y+rh/2; d.text((N0,mid),'Metric',font=f,fill=(40,40,55),anchor='lm'); d.text((B0,mid),'Bucket',font=f,fill=(40,40,55),anchor='lm')
    for c,x in enumerate(X): d.text((x,mid),heads[c] if heads else (last-datetime.timedelta(days=c)).strftime('%d %b'),font=f,fill=(40,40,55),anchor='lm')
    y+=rh; rnd=random.Random(5)
    for k,n,t in L:
        mid=y+rh/2; d.text((N0,mid),n,font=f,fill=(50,50,60),anchor='lm'); d.text((B0,mid),t,font=f,fill=(50,50,60),anchor='lm'); d.line((0,y+rh,w,y+rh),fill=(222,222,230))
        for c,x in enumerate(X): d.text((x,mid),fmt(V[c][k]) if k!='?' else fmt(round(rnd.uniform(.05,.9),2)),font=f,fill=(40,40,50),anchor='lm')
        y+=rh
    for i in range(6):   # the name of the person, pale across the screen
        t=Image.new('RGBA',(300,40)); ImageDraw.Draw(t).text((0,0),'ext-someone.x',font=big,fill=(120,120,150,46)); t=t.rotate(-28,expand=True); im.paste(t,(150+(i%3)*560,150+(i//3)*330),t)
    return im
def photo(im,seed,tilt=1.0,size=(2000,1500)):   # a photo of the laptop
    r=random.Random(seed); a=np.array(im)[:,:,::-1].astype(np.float32); h,w=a.shape[:2]; W,H=size; k=W/2000; s=np.float32([[0,0],[w,0],[w,h],[0,h]]); ht=h/w*1730
    q=np.float32([[130,60],[1890,60+165*tilt],[1840-20*tilt,60+165*tilt+ht*0.93],[95-20*tilt,60+ht*1.02]])*k; j=lambda: r.uniform(-14,14)*k; q+=np.float32([[j(),j()] for _ in range(4)]); M=cv2.getPerspectiveTransform(s,q)
    o=cv2.warpPerspective(a,M,(W,H),flags=cv2.INTER_AREA,borderValue=(28,20,18)); yy,xx=np.mgrid[0:H,0:W].astype(np.float32); on=cv2.warpPerspective(np.ones((h,w),np.float32),M,(W,H))[:,:,None]
    o*=1+0.05*np.sin(xx*0.9+yy*0.33)[:,:,None]*on; o*=(0.96-0.3*(xx/W)**2-0.12*(yy/H))[:,:,None]; o*=np.float32([0.9,0.97,1.0]); o+=(np.exp(-(((xx-W*.86)/(W*.13))**2+((yy-H*.16)/(H*.1))**2))*34)[:,:,None]*on
    soft=cv2.GaussianBlur(o,(0,0),1.7*k); t=np.clip((xx/W-0.55)/0.45,0,1)[:,:,None]*0.75; o=cv2.GaussianBlur(o*(1-t)+soft*t,(0,0),0.7*k); o+=np.random.default_rng(seed).normal(0,3.2,o.shape); return Image.fromarray(np.clip(o,0,255).astype(np.uint8)[:,:,::-1])
def parts(V,last,seed=1,**o): return [photo(screen(V,last,a,b),seed+i,**o) for i,(a,b) in enumerate([(0,11),(9,20),(13,24)])]
if __name__=='__main__':
    OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp/mkm'; last=datetime.date.fromisoformat(sys.argv[2]) if len(sys.argv)>2 else datetime.date(2026,1,20); os.makedirs(OUT,exist_ok=True); V=values(11); key={(last-datetime.timedelta(days=c)).isoformat():{k:v for k,v in V[c].items()} for c in range(7)}; save=lambda im,n: im.save(f'{OUT}/{n}.jpg',quality=88)
    for i,im in enumerate(parts(V,last,3)): save(im,f'p{i+1}')
    save(photo(screen(V,last,0,11),21,tilt=-0.5),'left'); save(photo(screen(V,last,13,24),22,size=(1600,1200)),'small'); screen(V,last,0,24).save(f'{OUT}/shot.png'); screen(V,last,0,11).resize((1280,int(1280*screen(V,last,0,11).height/1720)),Image.LANCZOS).save(f'{OUT}/shot1280.png')
    NAR=dict(w=1280,at=(24,372,500,106),rh=48); screen(V,last,0,12,**NAR).save(f'{OUT}/narrow.png'); save(photo(screen(V,last,12,24,**NAR),26),'narrow'); WIDE=dict(w=1920,at=(50,640,850,155),rh=54); save(photo(screen(V,last,2,14,**WIDE),27),'wide')
    save(photo(screen(V,last,8,16,extra=[(3,'- - Wrong Item (%)')]),23),'extra'); save(photo(screen(V,last,0,11,heads=[(last-datetime.timedelta(days=7*c)).strftime('%d %b') for c in range(7)]),24),'weeks'); save(photo(screen(V,last,13,24,heads=['']*7),25),'nodates')
    json.dump({'last':last.isoformat(),'days':key},open(f'{OUT}/key.json','w'))
