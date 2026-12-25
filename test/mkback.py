# Backs of Aadhaar cards with made-up people: the address on the left, the square code on the right, photographed in many ways.   python3 mkback.py /tmp/ab
import sys, os, json, random, io, gzip, numpy as np, cv2, qrcode
from PIL import Image, ImageDraw, ImageFont
L='/usr/share/fonts/truetype/liberation/LiberationSans-'; f=lambda s,b=0: ImageFont.truetype(L+('Bold' if b else 'Regular')+'.ttf',s); H=lambda s: ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSans.ttf',s)
P={ # name, care, house, street, landmark, place, town, post, taluk, district, state, pin, hindi lines
 'ap':('Nagesh Tella','','','','','','Vemula Palle','Vemulapalli','','Guntur','Andhra Pradesh','522001',['वेमुला पल्ले, गुंटूर जिला,','आन्ध्र प्रदेश - 522001']),
 'ka':('Kiran Hegde','S/O: Ramesh Hegde','14/2','2nd Cross Lake Road','Near Post Office','Hulimavu','Bangalore South','Hulimavu','Bangalore South','Bengaluru','Karnataka','560076',['१४/२, हुलिमावु,','बेंगलुरु, कर्नाटक - 560076']),
 'od':('Sasmita Behera','W/O: Bikash Behera','Plot No 221','','','Tarini Nagar','Balipatna','Balipatna','Khordha','Khordha','Odisha','752102',['बालिपाटणा, खोर्धा,','ओडिशा - 752102']),
 'as':('Farhan Barua','S/O: Imran Barua','','Ward No 7','Beside Namghar','Jyoti Nagar','Dhekiajuli','Dhekiajuli','','Sonitpur','Assam','784110',['ढेकियाजुली, शोणितपुर,','असम - 784110']),
 'wb':('Sumit Mondal','C/O: Tapan Mondal','','','','Uttar Para','Gopalpur','Hatgachha','Sandeshkhali','North 24 Parganas','West Bengal','743329',['गोपालपुर, उत्तर 24 परगना,','पश्चिम बंगाल - 743329']),
 'nc':('Ravi Tella','S/O Surya Tella','5-31','lake street,','','Kothur Mandal','Kottapeta','Kottapeta','Kothur','Srikakulam','Andhra Pradesh','532455',['कोट्टपेटा, श्रीकाकुलम,','आन्ध्र प्रदेश - 532455'])}
def printed(p):
    n,care,ho,st,lm,lo,vt,po,sub,di,sa,pc,_=P[p]; return ', '.join([x for x in (care,ho,st,lm,lo,vt,('PO: '+po if p in('od','as') else ''),('DIST: '+di if p in('od','as') else di)) if x])+f', {sa} - {pc}'
def code(p):
    n,care,ho,st,lm,lo,vt,po,sub,di,sa,pc,_=P[p]; r=random.Random(p); raw=b''.join(x.encode('latin-1')+b'\xff' for x in ['V2','3','4321'+'20221019101112123',n,'01-01-1999','M',care,di,lm,ho,lo,pc,po,sa,st,sub,vt,'0001'])+bytes(r.randrange(255) for _ in range(960)); return str(int.from_bytes(gzip.compress(raw,mtime=0),'big'))
def card(p):
    i=Image.new('RGB',(2364,1500),(226,226,236)); d=ImageDraw.Draw(i); K=(44,48,60); d.rectangle([520,60,1500,100],fill=(240,205,180)); d.rectangle([520,150,1250,210],fill=(150,220,190)); d.text((545,60),'भारतीय विशिष्ट पहचान प्राधिकरण',font=H(52),fill=K); d.text((545,150),'Unique Identification Authority of India',font=f(62),fill=K); y=270; d.text((100,y),'पता:',font=H(48),fill=K); y+=62
    for t in P[p][12]: d.text((100,y),t,font=H(48),fill=K); y+=62
    y+=50; d.text((100,y),'Address:',font=f(52),fill=K); y+=64; w=[]; line=''
    for t in printed(p).split(' '):
        if d.textlength((line+' '+t).strip(),font=f(52))>1230: w.append(line); line=t
        else: line=(line+' '+t).strip()
    w.append(line)
    for t in w: d.text((100,y),t,font=f(52),fill=K); y+=63
    s=Image.new('RGB',(700,60),(226,226,236)); ImageDraw.Draw(s).text((0,5),'Download Date: 19/10/2022',font=f(42),fill=K); s=s.rotate(90,expand=1); i.paste(s,(38,360))
    q=qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M,box_size=6,border=0); q.add_data(code(p)); q.make(fit=True); m=q.make_image(fill_color=(20,30,90),back_color=(232,200,225)).convert('RGB').resize((856,856),Image.LANCZOS); i.paste(m,(1402,310)); d.text((780,1170),'8888 0000 4321',font=f(96,1),fill=(30,50,90)); d.text((700,1300),'VID : 9132 0000 8114 0000',font=f(62),fill=K); d.line([30,1355,2330,1380],fill=(220,90,90),width=5); d.text((300,1395),'1947',font=f(48),fill=K); d.text((840,1395),'help@uidai.gov.in',font=f(48),fill=K); d.text((1700,1395),'www.uidai.gov.in',font=f(48),fill=K); return i,q.version
def shot(i,how,r):
    a=cv2.cvtColor(np.array(i),cv2.COLOR_RGB2BGR); h,w=a.shape[:2]; bg=np.random.default_rng(3).normal(90,14,(int(h*1.2),int(w*1.16),3)).clip(0,255).astype(np.uint8); H2,W2=bg.shape[:2]
    if how in('worn','chat','noqr'):   # scratches and rubbed places
        for _ in range(26 if how!='noqr' else 40): x,y=r.randrange(1380,2270),r.randrange(300,1180); cv2.line(a,(x,y),(x+r.randrange(-60,60),y+r.randrange(-60,60)),(215,220,226),r.randrange(2,6))
        if how=='noqr': a[420:1060,1500:2160]=cv2.GaussianBlur(a[420:1060,1500:2160],(0,0),14)
    if how in('flash','glare'):   # a flash shines on the square code (flash), or also on the end of the address (glare)
        gy,gx=np.mgrid[0:h,0:w].astype(np.float32); ex,ey,sz=(1500+r.randrange(0,260),500+r.randrange(0,200),105) if how=='flash' else (1560,640,230); g=np.clip(1.9*np.exp(-(((gx-ex)/sz)**2+((gy-ey)/(sz*1.3))**2)),0,1.6)[...,None]; a=np.clip(a.astype(np.float32)*.78+g*255+np.random.default_rng(9).normal(0,34,a.shape)*np.clip(g,0,.8),0,255).astype(np.uint8)
    dx,dy=(W2-w)//2,(H2-h)//2; j={'desk':18,'worn':14,'chat':10,'tilt':70,'left':20,'upside':24,'soft':16,'dark':22,'noqr':16,'flash':18,'glare':20}.get(how,0); s=np.float32([[0,0],[w,0],[w,h],[0,h]]); t=s+np.float32([[dx+r.randint(-j,j),dy+r.randint(-j,j)] for _ in range(4)])
    if how=='tilt': c=np.float32([W2/2,H2/2]); an=np.deg2rad(7); R=np.float32([[np.cos(an),-np.sin(an)],[np.sin(an),np.cos(an)]]); t=np.float32((t-c)@R.T*.9+c)
    M=cv2.getPerspectiveTransform(s,t); b=cv2.warpPerspective(a,M,(W2,H2)); k=cv2.warpPerspective(np.full((h,w),255,np.uint8),M,(W2,H2)); b=np.where(k[...,None]>0,b,bg)
    if how in('worn','soft','chat'):   # the card is a little bent
        yy,xx=np.mgrid[0:H2,0:W2].astype(np.float32); b=cv2.remap(b,xx+9*np.sin(yy/H2*3.1),yy+11*np.sin(xx/W2*3.1),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    if how=='left': b=cv2.rotate(b,cv2.ROTATE_90_COUNTERCLOCKWISE)
    if how=='upside': b=cv2.rotate(b,cv2.ROTATE_180)
    long={'clean':2700,'desk':2400,'worn':1500,'chat':1280,'soft':1900,'dark':2000,'noqr':1600,'flash':1190,'glare':1500}.get(how,2200); z=long/max(b.shape[:2]); b=cv2.resize(b,None,fx=z,fy=z,interpolation=cv2.INTER_AREA); bl={'desk':.7,'worn':.7,'chat':.55,'soft':1.5,'dark':1,'noqr':.9,'flash':.6,'glare':.7}.get(how,.6); b=cv2.GaussianBlur(b,(0,0),bl).astype(np.float32)
    if how=='dark': b*=np.linspace(.62,.3,b.shape[1])[None,:,None]
    b+=np.random.default_rng(5).normal(0,{'dark':4,'worn':4}.get(how,2.2),b.shape); return b.clip(0,255).astype(np.uint8)
if __name__=='__main__':
    O=sys.argv[1] if len(sys.argv)>1 else '/tmp/ab'; os.makedirs(O,exist_ok=True); K={}
    for p in P:
        i,v=card(p); K[p]={'printed':printed(p),'name':P[p][0],'version':v}
        for how in ['clean','desk','tilt','left','upside','soft','worn','chat','dark','noqr','flash','glare']: cv2.imwrite(f'{O}/{p}_{how}.jpg',shot(i,how,random.Random(p+how)),[cv2.IMWRITE_JPEG_QUALITY,{'chat':62,'worn':80,'flash':82}.get(how,88)])
    json.dump(K,open(O+'/key.json','w'),indent=1); print(K)
