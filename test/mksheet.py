# Makes pictures that look like a roster sheet on a computer, with made-up people: names, codes, roles, shift and a coloured button for each day.
# Then damages them the way a phone photo does: small, blurred, shaken, dark, tilted.   python3 mksheet.py <folder>  writes them with their answers.
import sys, json, random, datetime
from PIL import Image, ImageDraw, ImageFont
import numpy as np, cv2
F='/usr/share/fonts/truetype/crosextra/Carlito-%s.ttf'
CHIP={'P':((212,237,188),(17,115,75),'Present'),'A':((177,2,2),(255,207,201),'Absent'),'O':((191,225,246),(10,83,168),'Week Off'),'L':((230,207,242),(90,50,134),'Leave'),'H':((255,229,160),(71,56,33),'Half Day'),'':((232,234,237),(0,0,0),'')}
LET={'P':'P','A':'A','O':'WO','L':'L','H':'HD','':''}
def sheet(people,days,title='SECOND SHIFT ROSTER',look='chips',size=16,rh=26,red=(),mark='ext-someone.x'):
    """people: [(name, code, role, timing, 'P.OA...')]. days: ['21-12-2026', ...]. look: chips, letters, dark, bare (without codes)"""
    S=2; f=ImageFont.truetype(F%'Regular',size*S); b=ImageFont.truetype(F%'Bold',size*S); dark=look=='dark'; bg,fg,ln=((32,33,36),(232,234,237),(95,99,104)) if dark else ((255,255,255),(0,0,0),(0,0,0))
    C=[('S.L NO',66),('EmployeeName',214),('EmployeeCode',134),('Role',200),('shift Timing',166)]; C=[c for c in C if not(look=='bare' and c[0] in('EmployeeCode','Role'))]+[(d,116) for d in days]
    W=sum(w for _,w in C)+1; H=rh*(len(people)+2)+2; im=Image.new('RGB',(W*S,H*S),bg); d=ImageDraw.Draw(im); T=lambda x,y,w,t,f,c:d.text(((x+w/2)*S,(y+rh/2)*S),t,font=f,fill=c,anchor='mm')
    d.rectangle((0,0,W*S,rh*S),fill=(0,255,0)); T(0,0,W,title,b,(0,0,0)); d.rectangle((0,rh*S,W*S,2*rh*S),fill=(255,153,0)); x=0
    for h,w in C: T(x,rh,w,h,b,(0,0,0)); x+=w
    for i,p in enumerate(people):
        y=rh*(i+2); x=0
        if i in red: d.rectangle((0,y*S,W*S,(y+rh)*S),fill=(255,0,0))
        info={'S.L NO':str(i+1),'EmployeeName':p[0],'EmployeeCode':p[1],'Role':p[2],'shift Timing':p[3]}; k=0
        for h,w in C:
            if h in info: T(x,y,w,info[h],f,fg if i not in red else (40,0,0))
            else:
                m=p[4][k].replace('.',''); k+=1
                if look=='letters': T(x,y,w,LET[m],f,fg)
                else:
                    c,t,s=CHIP[m]; d.rounded_rectangle(((x+10)*S,(y+4)*S,(x+w-11)*S,(y+rh-4)*S),radius=(rh-8)//2*S,fill=c); d.text(((x+18)*S,(y+rh/2)*S),s,font=f,fill=t,anchor='lm'); a=(x+w-28)*S; e=(y+rh/2-3)*S; d.polygon([(a,e),(a+10*S,e),(a+5*S,e+6*S)],fill=t)
            x+=w
    for i in range(len(people)+3): d.line((0,i*rh*S,W*S,i*rh*S),fill=ln,width=S)
    x=0
    for h,w in C+[('',0)]: d.line((x*S,rh*S,x*S,H*S),fill=ln,width=S); x+=w
    if mark:
        L=Image.new('L',(300*S,60*S),0); ImageDraw.Draw(L).text((0,0),mark,font=ImageFont.truetype(F%'Regular',34*S),fill=26); L=L.rotate(-32,expand=True)
        for a in range(60,W,380):
            for e in range(-20,H,190): im.paste((120,120,120),(a*S,e*S),L)
    return cv2.cvtColor(np.array(im.resize((W,H),Image.LANCZOS)),cv2.COLOR_RGB2BGR)

rs=lambda im,k: cv2.resize(im,None,fx=k,fy=k,interpolation=cv2.INTER_AREA if k<1 else cv2.INTER_CUBIC)
B=lambda im,s: cv2.GaussianBlur(im,(0,0),s)
def noise(im,s,seed=0): return (im+np.random.default_rng(seed).normal(0,s,im.shape)).clip(0,255).astype('uint8')
def light(im,lo=.6): h,w=im.shape[:2]; return (im*np.linspace(1,lo,w)[None,:,None]*np.linspace(.95,1,h)[:,None,None]).clip(0,255).astype('uint8')
def shake(im,n): k=np.zeros((n,n),'float32'); k[n//2]=1/n; return cv2.filter2D(im,-1,k)
def screen(im): h,w=im.shape[:2]; y,x=np.mgrid[0:h,0:w]; return (im+(7*np.sin(x*.9+y*.13)+6*np.sin(y*1.1+x*.07))[:,:,None]).clip(0,255).astype('uint8')
def tilt(im,seed,dx):
    r=np.random.default_rng(seed); h,w=im.shape[:2]; p=int(.05*w); c=cv2.copyMakeBorder(im,p,p,p,p,cv2.BORDER_CONSTANT,value=(60,70,80)); H,W=c.shape[:2]; s=np.float32([[0,0],[W,0],[W,H],[0,H]]); d=s+r.uniform(-dx,dx,(4,2)).astype('float32')*np.float32([W*.5,H*.8]); d-=d.min(0)
    return cv2.warpPerspective(c,cv2.getPerspectiveTransform(s,d),(int(d[:,0].max())+1,int(d[:,1].max())+1),borderValue=(60,70,80),flags=cv2.INTER_AREA)
HURT={'clean':(lambda i:i,92),'small':(lambda i:rs(i,.65),60),'blur':(lambda i:B(i,1.2),70),'shake':(lambda i:shake(i,5),70),'dark':(lambda i:light(noise(B(i,.8),6),.45),60),'photo':(lambda i:noise(light(screen(tilt(rs(i,1.6),1,.05))),5),70),'softphoto':(lambda i:noise(B(light(tilt(rs(i,1.6),2,.08)),1.8),5),60),'tilted':(lambda i:noise(B(light(tilt(rs(i,1.4),4,.13)),1.1),5),65)}
def hurt(im,how,path): f,q=HURT[how]; cv2.imwrite(path,f(im.copy()),[cv2.IMWRITE_JPEG_QUALITY,q])

A='Tarun Bhavna Kiranmai Jeevan Lohith Meghana Omkar Pallavi Raghav Shravani Umesh Vandana Yamini Zubair Harish Indu Chaitra Dinesh Farhan Gowri'.split(); Z='Nayak Barua Mondal Sharma Kullu Pattnaik Boro Hegde Munda Tudu Behera Gouda Lakra Oraon Shaikh Khatun Das Sahu Mahato Ekka'.split()
def crowd(n,seed,days=7,timing='2nd Shift B 3PM 12AM'):
    r=random.Random(seed); N=[f'{a} {z}' for a in A for z in Z]; r.shuffle(N); out=[]
    for i in range(n):
        m=''.join(r.choices('PPPPPPAL.',k=3))+'.'*(days-3); o=r.randrange(days); m=m[:o]+'O'+m[o+1:]; nm=N[i]+(' '+r.choice('MRKS') if r.random()<.3 else ''); out.append((nm.upper() if r.random()<.7 else nm,f'EMP{r.randrange(10**4,1299999):07d}',r.choice(['FR_Packer','FR_Associate','FR_IB Associate','FR_Associate_R','DH_CC Associate']),timing,m))
    return out
if __name__=='__main__':
    out=sys.argv[1]; key={}
    D=lambda n,d0=datetime.date(2026,12,21):[(d0+datetime.timedelta(days=i)).strftime('%d-%m-%Y') for i in range(n)]
    for k,(title,look,n,seed,tm,red) in {'eve':('Second Shift Roster','chips',18,1,'2nd Shift B 3PM 12AM',()),'night':('NIGHT SHIFT ROSTER','chips',9,2,'3rd Shift B 11PM 8AM',(4,5)),'letters':('FIRST SHIFT ROSTER','letters',14,3,'1st Shift B 7AM 4PM',()),'dark':('FIRST SHIFT ROSTER','dark',12,4,'1st Shift A 6AM 3PM',()),'bare':('NIGHT SHIFT ROSTER','bare',10,5,'3rd Shift B 11PM 8AM',())}.items():
        P=crowd(n,seed,7,tm); im=sheet(P,D(7),title,look,red=red); key[k]={'days':[d[6:]+'-'+d[3:5]+'-'+d[:2] for d in D(7)],'title':title,'rows':[dict(name=p[0],code=p[1],role=p[2],marks=p[4]) for p in P]}
        for h in HURT: hurt(im,h,f'{out}/{k}_{h}.jpg')
    json.dump(key,open(f'{out}/key.json','w')); print(len(key)*len(HURT),'pictures')
