# Draws Zepto's two shift reports with made-up names, the way they come: black lines, a coloured heading, every number on its own colour, names cut off by their box.
# python3 mkzepto.py makes a set of clean and damaged pictures with the right answers in /tmp/mkz, for readzepto.py.
import json, os, random, sys
from PIL import Image, ImageDraw, ImageFont
B='/usr/share/fonts/truetype/'; pick=lambda *n: next(B+x for x in n if os.path.exists(B+x))
SANS=pick('liberation/LiberationSans-Regular.ttf','dejavu/DejaVuSans.ttf'); BOLD=pick('liberation/LiberationSans-Bold.ttf','dejavu/DejaVuSans-Bold.ttf'); CAL=pick('crosextra/Carlito-Regular.ttf','liberation/LiberationSans-Regular.ttf','dejavu/DejaVuSans.ttf')
def mix(a,b,t): return tuple(round(x+(y-x)*t) for x,y in zip(a,b))
def scale(v,L,flip=False):   # Excel's green, white and red
    S=sorted(L); lo,mid,hi=S[0],S[len(S)//2],S[-1]; G,W,R=(99,190,123),(252,252,255),(248,105,107)
    if flip: G,R=R,G
    return mix(W,G,(v-mid)/(hi-mid)) if v>mid else mix(W,R,(mid-v)/(mid-lo)) if v<mid else (W if not flip or hi>lo else (99,190,123))
def table(head,rows,widths,hcol,rh=28,fs=19,total=None,tcol=(118,113,113)):
    W=sum(widths)+4; H=rh*(len(rows)+1+(total is not None))+6; im=Image.new('RGB',(W,H),'white'); d=ImageDraw.Draw(im); f=ImageFont.truetype(SANS,fs); c=ImageFont.truetype(CAL,fs+1); b=ImageFont.truetype(BOLD,fs); y=2
    def row(cells,cols,fonts,mids):
        nonlocal y; x=2
        for t,w,bg,fo,m in zip(cells,widths,cols,fonts,mids):
            box=Image.new('RGB',(w-1,rh-1),bg); q=ImageDraw.Draw(box); tw=q.textlength(t,font=fo); q.text(((w-tw)/2 if m else 3,(rh-fs)//2-2),t,font=fo,fill='black'); im.paste(box,(x+1,y+1)); d.rectangle((x,y,x+w,y+rh),outline='black'); x+=w
        y+=rh
    row(head,[hcol]*len(head),[b if len(head)>2 else c]*len(head),[1]*len(head))
    for r in rows: row([x[0] for x in r],[x[1] for x in r],[f]+[f if len(head)>2 else c]*(len(r)-1),[0]+[1]*(len(r)-1))
    if total is not None: row(['Grand Total',str(total)],[tcol]*2,[c,c],[1,1])
    return im
def packer(P,**o):   # [(name, shift %, ipp, defect %)]
    P=sorted(P,key=lambda p:-p[2]); U,I,D=([p[k] for p in P] for k in (1,2,3))
    return table(['Packer','Shift','IPP','Defect'],[[(n,'white'),(f'{u:.2f}%',scale(u,U)),(str(i),scale(i,I)),(f'{e:.2f}%',(99,190,123) if not e else (248,105,107))] for n,u,i,e in P],[202,138,92,92],(255,192,0),**o)
def putaway(P,look=0,total=None,**o):   # [(name, quantity)]
    P=sorted(P,key=lambda p:-p[1]); Q=[p[1] for p in P]; return table(['user','Sum of transactionQty'],[[(n,'white'),(str(q),scale(q,Q))] for n,q in P],[327,236] if not look else [292,184],(255,192,0) if not look else (132,151,176),total=sum(Q) if total is None else total,tcol=(118,113,113) if not look else (146,208,80),**o)
def whole(P,**o):   # [(name, ipp, orders)]: the packer list of the whole store, small as it comes by WhatsApp
    P=sorted(P,key=lambda p:-p[1]); I,O=([p[k] for p in P] for k in (1,2)); o={'rh':17,'fs':12,**o}; k=o['rh']/17
    return table(['Packer','IPP','Orders'],[[(n,'white'),(str(i),scale(i,I)),(str(q),scale(q,O))] for n,i,q in P],[round(228*k),round(63*k),round(63*k)],(165,165,165),**o)
def crowd(n,seed):
    r=random.Random(seed); A='Ravi Anjali Kiran Mohan Farhan Joseph Lokesh Meera Vinod Dinesh Asha Imran Peter Suresh Manoj Harish Bhavana Nikhil Tarun Kavya Omkar Priyanka Girish'.split(); Z='Kumar Rao Shaikh Ali Babu Devi Patil Nair Das Gowda Subramanyam Venkatesh Choudhary Bora Reddy Naik Joshi Pillai'.split(); out=[]
    while len(out)<n:
        x=f'{r.choice(A)} {r.choice(Z)}'+(f' {r.choice("KSRPM")}' if r.random()<.25 else ''); 
        if x.upper() not in [q.upper() for q in out]: out.append(x.upper() if r.random()<.7 else x)
    return out,r
if __name__=='__main__':
    import cv2, numpy as np
    OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp/mkz'; os.makedirs(OUT,exist_ok=True); key={}
    def warp(im,seed,dx):
        q=np.random.default_rng(seed); h,w=im.shape[:2]; p=int(.06*w); c=cv2.copyMakeBorder(im,p,p,p,p,cv2.BORDER_CONSTANT,value=(60,70,80)); H,W=c.shape[:2]; s=np.float32([[0,0],[W,0],[W,H],[0,H]]); d=s+q.uniform(-dx,dx,(4,2))*np.array([W*.5,H*.5]); d=(d-d.min(0)).astype('float32')
        return cv2.warpPerspective(c,cv2.getPerspectiveTransform(s,d),(int(d[:,0].max())+1,int(d[:,1].max())+1),borderValue=(60,70,80),flags=cv2.INTER_AREA)
    light=lambda im,lo: (im*np.linspace(1,lo,im.shape[1])[None,:,None]).clip(0,255).astype('uint8'); noise=lambda im,s: (im+np.random.default_rng(1).normal(0,s,im.shape)).clip(0,255).astype('uint8'); up=lambda im,k: cv2.resize(im,None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC); blur=lambda im,s: cv2.GaussianBlur(im,(0,0),s)
    WAYS={'clean':lambda im:im,'small':lambda im:cv2.resize(im,None,fx=.75,fy=.75,interpolation=cv2.INTER_AREA),'blur':lambda im:blur(im,1.1),'dark':lambda im:noise(light(im*.55,.6),4),'photo':lambda im:noise(light(warp(blur(up(im,2),1.2),1,.06),.6),4),'tilted':lambda im:noise(light(warp(blur(up(im,2),1),5,.13),.7),3),'nohead':lambda im:im[36:]}
    for i in range(10):
        N,r=crowd(8+i*2,40+i)
        if i>5: rows=sorted([(n,r.randrange(20,190),r.choice([1,2,r.randrange(10,160),r.randrange(30,95)])) for n in N],key=lambda x:-x[1]); im=whole(rows) if i<8 else whole(rows,rh=24,fs=16); keys=['ipp','orders']
        elif i%2: rows=[(n,max(1,int(1700*.78**k+r.randrange(40)))) for k,n in enumerate(N)]; im=putaway(rows,look=i==3); keys=['units']
        else: rows=[(n,r.choice([0,0,r.randrange(3,75)]),max(30,290-k*r.randrange(9,15)),r.choice([0,0,0,0,0,r.choice([2.5,7.69,12.5,100/3])])) for k,n in enumerate(N)]; rows=[(a,b,c,round(e,2)) for a,b,c,e in rows]; im=packer(rows); keys=['util','ipp','defPct']
        key[f'r{i}']={'kind':'packer' if i>5 or i%2==0 else 'putaway','keys':keys,'rows':[[x[0],*map(float,x[1:])] for x in rows],'names':[x[0] for x in rows]}; a=cv2.cvtColor(np.array(im),cv2.COLOR_RGB2BGR)
        for k,f in WAYS.items(): cv2.imwrite(f'{OUT}/r{i}_{k}.jpg',f(a),[cv2.IMWRITE_JPEG_QUALITY,45 if k=='clean' and i>3 else 85])
    json.dump(key,open(OUT+'/key.json','w'))
