# Draws bank papers the way they really look: passbook pages of many banks, cheques, app screenshots, a statement, a debit card. Every name and number is made up.
# Then it makes a phone photo of each: on a table, tilted, sideways, blurred, in shadow, small, sent by WhatsApp.   python3 mkbank.py <folder>  writes them with their answers.
import sys, json, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np, cv2
L='/usr/share/fonts/truetype/liberation/Liberation'; FF={'mono':L+'Mono-Regular.ttf','monob':L+'Mono-Bold.ttf','sans':L+'Sans-Regular.ttf','sansb':L+'Sans-Bold.ttf','serif':L+'Serif-Regular.ttf','hi':'/usr/share/fonts/truetype/freefont/FreeSans.ttf'}
f=lambda n,s: ImageFont.truetype(FF[n],s)
INK=(38,40,58)
class Page:
    def __init__(s,w,h,bg=(247,246,240)): s.im=Image.new('RGB',(w,h),bg); s.d=ImageDraw.Draw(s.im); s.w=w; s.h=h
    def t(s,x,y,t,font='sans',size=26,c=INK,a=None): s.d.text((x,y),t,font=f(font,size),fill=c,anchor=a); return s
    def pattern(s,c=(226,232,240)):   # the faint lines printed behind the words of a passbook
        for y in range(0,s.h,14): s.d.line([(x,y+5*np.sin(x/40+y/50)) for x in range(0,s.w+20,20)],fill=c,width=1)
        return s
    # Words from the printer in the branch: made of dots, a little faint, never quite straight under each other.
    def dots(s,rows,x,y,step=44,size=28,c=(52,54,84),gap=2,seed=0):
        m=Image.new('L',(s.w,s.h),0); d=ImageDraw.Draw(m); r=random.Random(seed)
        for i,t in enumerate(rows): d.text((x+r.randint(-3,3),y+i*step+r.randint(-2,2)),t,font=f('monob',size),fill=255)
        a=np.array(m).astype('float32'); yy,xx=np.mgrid[0:s.h,0:s.w]
        if gap: a*=np.where((yy%(gap+2)<gap),1,.45)
        a*=.80+.2*np.random.default_rng(seed).random(a.shape); s.im.paste(Image.new('RGB',s.im.size,c),(0,0),Image.fromarray(a.clip(0,255).astype('uint8'))); s.d=ImageDraw.Draw(s.im); return s
    def stamp(s,x,y,t,r=95,c=(98,62,150)):
        m=Image.new('L',(2*r+20,2*r+20),0); d=ImageDraw.Draw(m); d.ellipse((5,5,2*r+5,2*r+5),outline=120,width=4); d.ellipse((30,30,2*r-20,2*r-20),outline=110,width=2)
        for i,w in enumerate(t.split('|')): d.text((r+5,r-14+i*22),w,font=f('sansb',17),fill=120,anchor='mm')
        m=m.rotate(-14); s.im.paste(Image.new('RGB',m.size,c),(x,y),m); return s
    def photo(s,x,y,w=150,h=185): s.d.rectangle((x,y,x+w,y+h),fill=(170,190,205)); s.d.ellipse((x+w*.28,y+h*.16,x+w*.72,y+h*.58),fill=(150,112,92)); s.d.pieslice((x+w*.08,y+h*.58,x+w*.92,y+h*1.4),180,360,fill=(70,82,110)); return s
def table(p,rows,x,y,w1,w2,h=48,font='sans',size=25,bold='sansb'):
    for i,(a,b) in enumerate(rows): p.d.rectangle((x,y+i*h,x+w1,y+i*h+h),outline=(120,120,130)); p.d.rectangle((x+w1,y+i*h,x+w1+w2,y+i*h+h),outline=(120,120,130)); p.t(x+10,y+i*h+10,a,font,size); p.t(x+w1+10,y+i*h+10,b,bold,size)
    return p
def docs():
    D={}
    def add(k,p,acct,ifsc,holder,**x): D[k]=(p.im,dict(acct=acct,ifsc=ifsc,holder=holder,**x))
    p=Page(1500,1000).pattern(); p.t(60,40,'भारतीय स्टेट बैंक','hi',44,(30,60,140)).t(60,95,'State Bank of India','sansb',44,(30,60,140)).t(1120,60,'SAVINGS BANK','sansb',26)
    p.dots(['CIF No.      : 85236941072         Date of Issue: 14/02/2022','Account No.  : 20381945267','Customer Name: Mr. KIRAN HEGDE','S/D/W/H/o    : RAMESH HEGDE','Address      : 14 2ND CROSS UNIVERSITY ROAD','               HULIMAVU BENGALURU','               Phone: 9845000123','MOP          : SINGLE               Nom. Reg. No.: 1002345','Branch       : BANNERGHATTA ROAD    Branch Code: 40312','IFS Code     : SBIN0040312          MICR: 560002187'],60,190,62,31,seed=1).photo(1290,300); p.stamp(1180,740,'STATE BANK|OF INDIA')
    add('sbi',p,'20381945267','SBIN0040312','Kiran Hegde')
    p=Page(1400,900,(250,249,246)).pattern((236,230,218)); p.t(50,34,'Canara Bank','sansb',52,(0,90,160)).t(50,100,'केनरा बैंक','hi',34,(0,90,160)).t(900,50,'Together We Can','serif',26)
    p.dots(['Branch  : 0412 HULIMAVU BANGALORE','IFSC Code : CNRB0000412    MICR : 560015047','Cust ID : 218845097','A/c No  : 0412101023764','Name    : LOHITH M GOUDA','S/o     : MANJUNATH GOUDA','Address : NO 7 LAKE VIEW LAYOUT','          BENGALURU 560076','Aadhaar : XXXXXXXX4182   PAN : ABKPG2417K','Nominee : MANJUNATH GOUDA'],60,170,60,30,seed=2)
    add('canara',p,'0412101023764','CNRB0000412','Lohith M Gouda')
    p=Page(1300,860); p.d.rectangle((0,0,1300,90),fill=(240,100,30)); p.t(40,20,'Bank of Baroda','sansb',46,(255,255,255)); p.t(40,110,'IMPORTANT: Keep this passbook in safe custody. Please get it updated regularly.','sans',19)
    p.dots(['Branch Name     : HULIMAVU','Branch IFSC     : BARB0HULIMA (FIFTH CHARACTER IS ZERO)','Branch MICR     : 560012093','Customer Id     : 114520387','Account Number  : 38170100014526','Account Holder  : SHRAVANI BEHERA','Address         : H NO 22 GANDHI NAGAR','                  BENGALURU KARNATAKA','A/c Type        : SB  JOINT HOLDER : NIL'],50,170,62,28,seed=3,gap=3)
    add('bob',p,'38170100014526','BARB0HULIMA','Shravani Behera')
    p=Page(1400,840,(252,250,250)); p.t(60,30,'Union Bank of India','sansb',48,(200,30,40)).t(60,92,'यूनियन बैंक ऑफ इंडिया','hi',32,(40,70,150))
    table(p,[('Account No.','142610100078235'),('Customer Id','307754120'),('Name','OMKAR MUNDA'),('Father Name','BIRSA MUNDA'),('Address','University Road, Ranchi 834008'),('IFSC','UBIN0814261'),('MICR Code','560026074'),('Branch','HULIMAVU'),('Date of Birth','11/03/1998')],60,160,340,760,60,size=30)
    add('union',p,'142610100078235','UBIN0814261','Omkar Munda')
    p=Page(1400,820).pattern((240,236,226)); p.t(420,30,'KARNATAKA BANK LTD.','sansb',46,(130,30,50)).t(480,90,'Your Family Bank, Across India','serif',26)
    p.t(60,170,'Name','sans',26).t(60,210,'CHAITRA NAYAK','monob',34).t(60,280,'SB A/c. Number','sans',26).t(60,320,'7352500104118601','monob',38).t(760,280,'IFSC','sans',26).t(760,320,'KARB0000735','monob',38).t(60,410,'Customer ID','sans',26).t(60,450,'30458812','monob',34).t(760,410,'MICR Code','sans',26).t(760,450,'560052019','monob',34).t(60,540,'Address','sans',26).t(60,580,'NO 45 3RD MAIN HULIMAVU BENGALURU 560076','monob',28).t(60,670,'Aadhaar seeded: YES    PAN: AFKPN8841D','monob',26); p.stamp(1130,520,'KARNATAKA|BANK')
    add('kbl',p,'7352500104118601','KARB0000735','Chaitra Nayak')
    p=Page(1050,1500,(255,255,255)); p.d.rectangle((0,0,1050,130),fill=(190,25,35)); p.t(40,34,'India Post Payments Bank','sansb',46,(255,255,255)); q=np.random.default_rng(5).integers(0,2,(29,29))*255; p.im.paste(Image.fromarray(q.astype('uint8')).resize((520,520),0).convert('RGB'),(265,200)); p.d=ImageDraw.Draw(p.im)
    p.t(100,790,'Name','sans',30).t(480,790,': FARHAN BARUA','sansb',32).t(100,860,'Account Number','sans',30).t(480,860,': 012710045836','sansb',32).t(100,930,'Customer ID','sans',30).t(480,930,': 5120447781','sansb',32).t(100,1000,'IFSC','sans',30).t(480,1000,': IPOS0000001','sansb',32).t(100,1070,'Mobile','sans',30).t(480,1070,': 9845000777','sansb',32).t(100,1180,'For help call 155299 or 1800 8899 860','sans',28)
    add('ippb',p,'012710045836','IPOS0000001','Farhan Barua')
    p=Page(1700,760,(232,240,248)).pattern((214,226,240)); p.t(60,40,'HDFC BANK','sansb',50,(0,60,130)).t(60,104,'HULIMAVU, BENGALURU 560076','sans',22).t(60,134,'RTGS / NEFT IFSC : HDFC0004173','sans',24).t(1220,50,'Date  D D M M Y Y Y Y','sans',26).t(60,220,'Pay ______________________________________________________ Or Bearer','serif',32).t(60,300,'Rupees _____________________________________________________________','serif',32)
    p.d.rectangle((1330,300,1640,370),outline=INK,width=3); p.t(60,430,'A/c No.','sans',28).d.rectangle((180,415,560,475),outline=INK,width=2); p.t(200,426,'50100348172265','monob',36).t(60,500,'SAVINGS ACCOUNT - RESIDENT','sans',22).t(1240,540,'MEGHANA TUDU','sansb',28).t(1240,580,'Please sign above','sans',20); p.d.line((250,180,1250,560),fill=(40,40,140),width=6); p.t(620,330,'CANCELLED','sansb',74,(60,60,150)).t(420,690,'"000214"  560240087:  348172"  31','monob',36)
    add('cheque',p,'50100348172265','HDFC0004173','Meghana Tudu')
    p=Page(1080,1900,(18,20,28)); g=(170,176,190); w=(245,246,250); p.t(60,60,'9:41','sansb',32,w).t(60,170,'Account details','sansb',50,w)
    for i,(a,b) in enumerate([('Account holder name','HARISH BORO'),('Account number','4312 0987 65'),('IFSC code','KKBK0008066'),('Branch','Bengaluru - BTM Layout'),('Account type','811 Savings'),('CRN','77120458'),('UPI ID','harish.boro@kotak')]): p.t(60,300+i*170,a,'sans',32,g).t(60,346+i*170,b,'sansb',42,w)
    add('kotak',p,'4312098765','KKBK0008066','Harish Boro')
    p=Page(1240,1500,(255,255,255)); p.t(60,50,'AXIS BANK','sansb',44,(150,20,70)).t(60,130,'VANDANA PATTNAIK','sansb',26).t(60,170,'Joint Holder :- -','sans',22).t(60,205,'NO 9 GARDEN LAYOUT','sans',22).t(60,240,'BENGALURU 560076','sans',22).t(640,130,'Customer ID : 948120377','sans',22).t(640,165,'IFSC Code : UTIB0002876','sans',22).t(640,200,'MICR Code : 560211094','sans',22).t(640,235,'Nominee Registered : Y','sans',22).t(640,270,'PAN : AXKPP5512Q','sans',22).t(60,350,'Statement of Account No : 924010056731208 for the period (From : 01-11-2026 To : 30-11-2026)','sansb',22)
    for i in range(18): p.t(60,430+i*50,f'{i+1:02d}-11-2026','sans',20).t(260,430+i*50,f'UPI/P2M/63{10**9+i*7919317}/SHOP','sans',20).t(800,430+i*50,f'{120+i*37}.00','sans',20).t(1000,430+i*50,f'{18250-i*211}.45','sans',20)
    add('axis',p,'924010056731208','UTIB0002876','Vandana Pattnaik')
    p=Page(1400,880).pattern(); p.t(60,36,'BANGIYA GRAMIN VIKASH BANK','sansb',42,(20,110,60)).t(60,92,'(A Govt. Enterprise)  Sponsored by Punjab National Bank','sans',22)
    p.dots(['BRANCH : KANDI                 SOL ID : 538210','A/C NO : 5382010047719','NAME   : SUMIT MONDAL','C/O    : BIMAL MONDAL','ADDRESS: VILL GOKARNA DIST MURSHIDABAD','CUST ID: 104882913','IFSC   : PUNB0RRBBGB','MOBILE : 9845000456'],60,170,64,31,seed=7)
    add('gramin',p,'5382010047719','PUNB0RRBBGB','Sumit Mondal')
    p=Page(1300,820,(248,244,232)).pattern((236,226,204)); p.t(60,36,'Syndicate Bank','sansb',46,(200,90,20)); p.dots(['Account No. : 04122010056329','Name        : UMESH KULLU','Branch      : HULIMAVU','IFSC        : SYNB0000412','MICR        : 560025033','Cust ID     : 66120934'],60,150,70,32,seed=8)
    add('old',p,'04122010056329','SYNB0000412','Umesh Kullu',stale=True)
    p=Page(1400,900,(244,247,244)).pattern(); p.t(60,40,'STATE BANK OF INDIA','sansb',44,(30,60,140)); p.dots(['CIF NUMBER : 90214478316','ACCOUNT NUMBER : 41827730516','NAME : INDU LAKRA','BRANCH CODE : 13087','BRANCH NAME : TALCHER','MODE OF OPERATION : SINGLE','DATE OF ISSUE : 03/08/2023'],60,170,72,33,seed=9)
    add('sbinoifsc',p,'41827730516','SBIN0013087','Indu Lakra',derived=True)
    p=Page(1500,950,(250,250,250)); p.t(60,30,'CENTRAL BANK OF INDIA','sansb',44,(0,80,150)); p.t(60,90,'सेंट्रल बैंक ऑफ इंडिया','hi',34,(200,40,40))
    p.t(60,170,'खाता संख्या / Account No.','hi',28).t(60,215,'3872 6401 95','monob',40).t(800,170,'सी.आई.एफ. / CIF No.','hi',28).t(800,215,'3390 1472 058','monob',36).t(60,300,'नाम / Name','hi',28).t(60,345,'PALLAVI KAMATH','monob',36).t(60,430,'शाखा / Branch','hi',28).t(60,475,'HULIMAVU BENGALURU','monob',32).t(800,430,'IFSC','hi',28).t(800,475,'CBIN0284617','monob',36).t(60,560,'पता / Address','hi',28).t(60,605,'12 TEMPLE STREET BENGALURU 560076','monob',30)
    add('cbi',p,'3872640195','CBIN0284617','Pallavi Kamath')
    p=Page(1000,1300,(255,255,255)); p.d.rectangle((0,0,1000,120),fill=(230,40,40)); p.t(40,34,'airtel payments bank','sansb',44,(255,255,255)).t(60,190,'Savings account','sansb',38).t(60,280,'Account Number','sans',30,(110,110,120)).t(60,324,'9845000789','sansb',44).t(60,430,'IFSC Code','sans',30,(110,110,120)).t(60,474,'AIRP0000001','sansb',44).t(60,580,'Account Name','sans',30,(110,110,120)).t(60,624,'YAMINI NAYAK','sansb',44).t(60,760,'Your mobile number is your account number.','sans',28)
    add('airtel',p,'9845000789','AIRP0000001','Yamini Nayak')
    p=Page(1500,2000,(249,248,243)).pattern(); p.t(60,40,'Indian Bank','sansb',50,(20,70,140)).t(60,110,'ALLAHABAD','serif',26)
    for i,t in enumerate(['Rules: 1. The passbook must be shown for every withdrawal. 2. Deposits up to Rs. 5 lakh are insured by DICGC.','3. Do not share your OTP, PIN or card number with anyone. 4. Nominee can be added at any branch.','5. For complaints call 1800 425 00000 or write to nodalofficer@example.in within 30 days.','6. Aadhaar and PAN must be linked to the account as per Government of India rules.']): p.t(60,180+i*40,t,'sans',22)
    p.dots(['Name        : ZUBAIR SHARMA','Account No. : 6817240953','CIF No.     : 3104772185','Branch      : HULIMAVU  (2914)','IFSC        : IDIB000H914','MICR        : 560019062','Address     : 31 MARKET ROAD BENGALURU 560076','A/c Opened  : 21/06/2021'],60,430,64,32,seed=11); p.photo(1260,440)
    for i in range(16): p.d.line((60,1040+i*54,1440,1040+i*54),fill=(180,180,190)); p.dots([f'{(i%28)+1:02d}/11/26 UPI {630000000000+i*77313:012d}   {150+i*31:>8}.00   {21450-i*170:>9}.00'],60,1050+i*54,54,24,seed=20+i)
    add('indian',p,'6817240953','IDIB000H914','Zubair Sharma')
    p=Page(1012,638,(28,46,96)); p.t(50,40,'STATE BANK','sansb',40,(255,255,255)).t(700,40,'DEBIT','sansb',36,(255,255,255)); p.d.rounded_rectangle((70,190,190,280),14,fill=(214,184,110)); p.t(70,330,'5081 2600 1234 5674','monob',58,(240,240,240)).t(70,430,'VALID THRU 08/29','sans',26,(230,230,230)).t(70,500,'ANKIT VERMA','monob',36,(240,240,240)).t(760,540,'RuPay','sansb',46,(255,255,255))
    add('card',p,'','','',card=True)
    return D
# ---------- the photo ----------
rs=lambda im,k: cv2.resize(im,None,fx=k,fy=k,interpolation=cv2.INTER_AREA if k<1 else cv2.INTER_CUBIC)
blur=lambda im,s: cv2.GaussianBlur(im,(0,0),s)
def noise(im,s,seed=0): return (im+np.random.default_rng(seed).normal(0,s,im.shape)).clip(0,255).astype('uint8')
def shade(im,lo,seed=0):
    h,w=im.shape[:2]; r=np.random.default_rng(seed); y,x=np.mgrid[0:h,0:w].astype('float32'); a=r.uniform(0,6.28); g=(np.cos(a)*x/w+np.sin(a)*y/h); g=(g-g.min())/(g.max()-g.min()); return (im*(lo+(1-lo)*g)[:,:,None]).clip(0,255).astype('uint8')
def desk(im,seed,turn=0,lean=.05,room=.25,out=2400):
    """The paper lies on a table, seen from a little to the side. turn: degrees. room: how much table is around it."""
    r=np.random.default_rng(seed); h,w=im.shape[:2]; R=np.deg2rad(turn); C=np.array([[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]); M=np.array([[np.cos(R),-np.sin(R)],[np.sin(R),np.cos(R)]]); D=C@M.T; D=D*(1+r.uniform(-lean,lean,(4,2))); mn=D.min(0); sz=D.max(0)-mn; pad=sz.max()*room/2; W,H=(sz+2*pad).astype(int); D=(D-mn+pad).astype('float32')
    base=np.full((H,W,3),(66,88,112),'float32')+cv2.resize(r.normal(0,9,(H//6+1,W//6+1,3)).astype('float32'),(W,H)); T=cv2.getPerspectiveTransform(np.float32([[0,0],[w,0],[w,h],[0,h]]),D); p=cv2.warpPerspective(im,T,(W,H),flags=cv2.INTER_AREA); m=cv2.warpPerspective(np.full((h,w),255,'uint8'),T,(W,H))[:,:,None]/255.; o=(base*(1-m)+p*m).clip(0,255).astype('uint8'); k=out/max(o.shape[:2]); return rs(o,k)
HOW={'clean':lambda i:(i,92),'desk':lambda i:(noise(shade(desk(i,1),.7,1),4),82),'tilt':lambda i:(noise(shade(desk(i,2,turn=7),.75,2),4),80),'left':lambda i:(noise(desk(i,3,turn=-90),4),80),'right':lambda i:(noise(desk(i,4,turn=93),4),80),'upside':lambda i:(noise(desk(i,5,turn=180),4),80),
 'soft':lambda i:(noise(blur(shade(desk(i,6,turn=-3),.65,6),2.0),4),75),'dark':lambda i:(noise(shade(blur(desk(i,7,turn=2),1.2),.35,7)*.75,7),75),'chat':lambda i:(noise(rs(desk(i,8,turn=-2),.55),3),45),'far':lambda i:(noise(desk(i,9,turn=4,room=1.1,out=3000),4),82)}
if __name__=='__main__':
    out=sys.argv[1]; key={}; D=docs()
    for k,(im,a) in D.items():
        i=cv2.cvtColor(np.array(im),cv2.COLOR_RGB2BGR); key[k]=a
        for h,fn in HOW.items(): o,q=fn(i.copy()); cv2.imwrite(f'{out}/{k}_{h}.jpg',o.astype('uint8'),[cv2.IMWRITE_JPEG_QUALITY,q])
    json.dump(key,open(f'{out}/key.json','w')); print(len(D)*len(HOW),'pictures')
