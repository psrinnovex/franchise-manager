# Draws Zepto's packer performance by date (Packer, Date, Hours Worked, Orders, Items, IPP), the way a screenshot of it comes:
# a plain table, no colour on the numbers. python3 mkperf.py [folder] writes clean and damaged pictures with the right answers in key.json.
import json, os, random, sys
from PIL import Image, ImageDraw, ImageFont
B='/usr/share/fonts/truetype/'; pick=lambda *n: next(B+x for x in n if os.path.exists(B+x))
SANS=pick('liberation/LiberationSans-Regular.ttf','dejavu/DejaVuSans.ttf'); BOLD=pick('liberation/LiberationSans-Bold.ttf','dejavu/DejaVuSans-Bold.ttf')
def table(head, rows, widths, hcol, rh=28, fs=19):
    W=sum(widths)+4; H=rh*(len(rows)+1)+6; im=Image.new('RGB',(W,H),'white'); d=ImageDraw.Draw(im); f=ImageFont.truetype(SANS,fs); b=ImageFont.truetype(BOLD,fs); y=2
    def row(cells, cols, fo, mids):
        nonlocal y; x=2
        for t,w,bg,ft,m in zip(cells,widths,cols,fo,mids):
            box=Image.new('RGB',(w-1,rh-1),bg); q=ImageDraw.Draw(box); tw=q.textlength(t,font=ft); q.text(((w-tw)/2 if m else 3,(rh-fs)//2-2),t,font=ft,fill='black'); im.paste(box,(x+1,y+1)); d.rectangle((x,y,x+w,y+rh),outline='black'); x+=w
        y+=rh
    row(head,[hcol]*len(head),[b]*len(head),[1]*len(head))
    for r in rows: row([x[0] for x in r],['white']*len(r),[f]*len(r),[0]+[1]*(len(r)-1))
    return im
def perf(P, **o):   # [(name, date, hours, orders, items, ipp)]
    return table(['Packer','Date','Hours Worked','Orders','Items','IPP'],[[(n,'white'),(dt,'white'),(str(h),'white'),(str(q),'white'),(str(it),'white'),(f'{ip:.1f}','white')] for n,dt,h,q,it,ip in P],[210,132,124,82,82,78],(38,84,124),**o)
def crowd(n,seed):
    r=random.Random(seed); A='Ravi Anjali Kiran Mohan Farhan Joseph Lokesh Meera Vinod Dinesh Asha Imran Peter Suresh Manoj Harish Bhavana Nikhil Tarun Kavya Omkar Priyanka Girish'.split(); Z='Kumar Rao Shaikh Ali Babu Devi Patil Nair Das Gowda Subramanyam Venkatesh Choudhary Bora Reddy Naik Joshi Pillai'.split(); out=[]
    while len(out)<n:
        x=f'{r.choice(A)} {r.choice(Z)}'+(f' {r.choice("KSRPM")}' if r.random()<.25 else '')
        if x.upper() not in [q.upper() for q in out]: out.append(x.upper() if r.random()<.7 else x)
    return out,r
if __name__=='__main__':
    import cv2, numpy as np
    OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp/mkperf'; os.makedirs(OUT,exist_ok=True); key={}
    def warp(im,seed,dx):
        q=np.random.default_rng(seed); h,w=im.shape[:2]; p=int(.06*w); c=cv2.copyMakeBorder(im,p,p,p,p,cv2.BORDER_CONSTANT,value=(60,70,80)); H,W=c.shape[:2]; s=np.float32([[0,0],[W,0],[W,H],[0,H]]); d=s+q.uniform(-dx,dx,(4,2))*np.array([W*.5,H*.5]); d=(d-d.min(0)).astype('float32')
        return cv2.warpPerspective(c,cv2.getPerspectiveTransform(s,d),(int(d[:,0].max())+1,int(d[:,1].max())+1),borderValue=(60,70,80),flags=cv2.INTER_AREA)
    light=lambda im,lo: (im*np.linspace(1,lo,im.shape[1])[None,:,None]).clip(0,255).astype('uint8'); noise=lambda im,s: (im+np.random.default_rng(1).normal(0,s,im.shape)).clip(0,255).astype('uint8'); up=lambda im,k: cv2.resize(im,None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC); blur=lambda im,s: cv2.GaussianBlur(im,(0,0),s)
    WAYS={'clean':lambda im:im,'small':lambda im:cv2.resize(im,None,fx=.8,fy=.8,interpolation=cv2.INTER_AREA),'blur':lambda im:blur(im,1.1),'dark':lambda im:noise(light(im*.55,.6),4),'photo':lambda im:noise(light(warp(blur(up(im,2),1.2),1,.06),.6),4),'tilted':lambda im:noise(light(warp(blur(up(im,2),1),5,.13),.7),3)}
    for i in range(6):
        N,r=crowd(8+i*2,70+i); day=r.choice(['28 Dec 2026','29 Dec 2026','1 Jan 2027'])
        rows=[]
        for n in N:
            h=r.choice([1,2,3,4,5,6,7,8,9,10,10,10,8]); q=r.randrange(2,160); it=r.randrange(40,240)*h if h>1 else r.randrange(40,240); ip=round(it/h,1)
            if round(it/h,1)!=ip: ip=round(it/h,1)
            rows.append((n,day,h,q,it,ip))
        rows.sort(key=lambda x:-x[5]); im=perf(rows); key[f'p{i}']={'kind':'perf','keys':['hours','orders','items','ipp'],'date':day,'rows':[[x[0],x[1],float(x[2]),float(x[3]),float(x[4]),float(x[5])] for x in rows],'names':[x[0] for x in rows]}; a=cv2.cvtColor(np.array(im),cv2.COLOR_RGB2BGR)
        for k,f in WAYS.items(): cv2.imwrite(f'{OUT}/p{i}_{k}.jpg',f(a),[cv2.IMWRITE_JPEG_QUALITY,85])
    json.dump(key,open(OUT+'/key.json','w'))
