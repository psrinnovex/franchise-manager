# More Aadhaar papers with made-up people, where the address and the father, mother, husband or care-of name are harder to read than on the cards of mkback.py:
# an old card with two columns, C/O on a new card, no comma after the name, no name at all, long names, capitals, old names of states, the letter with labels, the front of an old card.   python3 mkhome.py /tmp/ah
# SEED=5 python3 mkhome.py /tmp/ah5 makes other people, places, prints and photographs, to see whether the rules also hold for cards that nobody looked at before.
import sys, os, json, random, cv2
from PIL import Image, ImageDraw, ImageFont
import mkback as B
f,H=B.f,B.H; K=(44,48,60); BG=(226,226,236)
# who: the name as it must come out. of: S son, D daughter, W wife, C care of, '' the app decides by the gender. adr: the address as it must come out. text: what is printed.
P={
 'co':dict(lay='one',text='C/O: Lakshmi Devi Naidu, 3-114/2, Gandhi Nagar, Near Water Tank, Pileru, Chittoor, Andhra Pradesh - 517214',who='Lakshmi Devi Naidu',of='C',adr='3-114/2, Gandhi Nagar, Near Water Tank, Pileru, Chittoor, Andhra Pradesh - 517214'),
 'nn':dict(lay='one',text='S/O Raju Naik 4-12 Temple Street, Madanapalle, Annamayya, Andhra Pradesh - 517325',who='Raju Naik',of='S',adr='4-12 Temple Street, Madanapalle, Annamayya, Andhra Pradesh - 517325'),
 'no':dict(lay='one',text='No 45/1 2nd Floor, 6th Cross 3rd Main, Behind Ganesha Temple, Maruthi Layout, Doddanekkundi Extension, Bangalore North, Bengaluru, Karnataka - 560037',who='',of='',adr='No 45/1 2nd Floor, 6th Cross 3rd Main, Behind Ganesha Temple, Maruthi Layout, Doddanekkundi Extension, Bangalore North, Bengaluru, Karnataka - 560037'),
 'or':dict(lay='one',text='W/O: GOBINDA SAHU, AT-KANDARPUR, KUHUDI, KHORDHA, ORISSA - 752027',who='Gobinda Sahu',of='W',adr='AT-KANDARPUR, KUHUDI, KHORDHA, ORISSA - 752027'),
 'jk':dict(lay='one',text='D/O: Mohd. Yousuf Dar, House No 7, Lal Bazar, Srinagar, Jammu and Kashmir - 190023',who='Mohd. Yousuf Dar',of='D',adr='House No 7, Lal Bazar, Srinagar, Jammu and Kashmir - 190023'),
 'lg':dict(lay='one',text='S/O: Venkata Satya Narayana Murthy Chamarthi, 7-1-28 Ameerpet, Hyderabad, Telangana - 500016',who='Venkata Satya Narayana Murthy Chamarthi',of='S',adr='7-1-28 Ameerpet, Hyderabad, Telangana - 500016'),
 'lt':dict(lay='one',text='S/O: Late Bhola Mahato, Ward No 3, Chas, Bokaro, Jharkhand - 827013',who='Late Bhola Mahato',of='S',adr='Ward No 3, Chas, Bokaro, Jharkhand - 827013'),
 'ho':dict(lay='two',text='H/O: Sunita Oraon, Mahadev Toli, Gumla, Gumla, Jharkhand - 835207',who='Sunita Oraon',of='C',adr='Mahadev Toli, Gumla, Jharkhand - 835207'),
 'tw':dict(lay='two',text='D/O Manjunatha Gowda, 21, Old Post Office Road, Kolar, Kolar, Karnataka - 563101',who='Manjunatha Gowda',of='D',adr='21, Old Post Office Road, Kolar, Karnataka - 563101'),
 'fa':dict(lay='two',text='Father: Shankar Rathod, Tanda Road, Sedam, Kalaburagi, Karnataka - 585222',who='Shankar Rathod',of='',adr='Tanda Road, Sedam, Kalaburagi, Karnataka - 585222'),
 'le':dict(lay='letter',name='Pooja Tella',text=['C/O: Surya Tella,','5-31,','Lake Street,','VTC: Kottapeta,','PO: Kottapeta,','Sub District: Kothur,','District: Srikakulam,','State: Andhra Pradesh,','PIN Code: 532455,','Mobile: 9000000000'],who='Surya Tella',of='C',adr='5-31, Lake Street, Kottapeta, Kothur, Srikakulam, Andhra Pradesh - 532455'),
 'fr':dict(lay='front',name='Suresh Rathod',text='Father : Shankar Rathod',who='Shankar Rathod',of='',adr=''),
 'fw':dict(lay='front',name='Kavita Rathod',text='Husband : Suresh Rathod',who='Suresh Rathod',of='W',adr=''),
}
FONT=''
def other(seed,n=16):   # made-up people; the towns are real, so that state and PIN code fit together
    r=random.Random(seed); A='Arun Bhavya Chandan Devaki Eknath Fathima Girish Harini Irfan Jyothi Kailash Latha Manoj Nandini Omkar Prabha Rafiq Saroja Tukaram Usha Vinod Yamuna'.split(); Z='Acharya Bhat Chavan Das Erra Gowda Hembram Iyer Jadhav Kumbar Lohar Munda Nayak Oraon Patil Rathva Sethi Toppo Urs Verma Yadav Khan'.split()
    T=[('Kuppam','Chittoor','Andhra Pradesh','517425'),('Hosadurga','Chitradurga','Karnataka','577527'),('Jeypore','Koraput','Odisha','764001'),('Barpeta','Barpeta','Assam','781301'),('Simdega','Simdega','Jharkhand','835223'),('Arani','Tiruvannamalai','Tamil Nadu','632301'),('Bodhan','Nizamabad','Telangana','503185'),('Sakri','Dhule','Maharashtra','424304'),('Deoria','Deoria','Uttar Pradesh','274001'),('Barasat','North 24 Parganas','West Bengal','700124'),('Buxar','Buxar','Bihar','802101'),('Nagaon','Nagaon','Assam','782001'),('Tasgaon','Sangli','Maharashtra','416312'),('Kadiri','Sri Sathya Sai','Andhra Pradesh','515591')]
    H1=['12-4-117','#45','No 7','H No 3-18','Flat 204, Sri Sai Residency','Plot No 9','5/2','S/16/1','Door No 81-B','']; S1=['Gandhi Road','2nd Main 4th Cross','Bazar Street','Ambedkar Colony','Station Road','Shivaji Chowk','Kummara Veedhi','']; M1=['Near Hanuman Temple','Behind Govt School','Opp Bus Stand','Near Masjid','','','']; O={}
    for i in range(n):
        f1,l1=r.choice(A),r.choice(Z); who=r.choice([f'{f1} {l1}',f'{f1} {l1}',f'{l1[0]} {f1}',f'{f1} {r.choice(A)} {l1}',f'Late {f1} {l1}']); rel,of=r.choice([('S/O: ','S'),('S/O ','S'),('D/O: ','D'),('W/O: ','W'),('C/O: ','C'),('C/O: ','C'),('C/O ','C'),('Father: ',''),('H/O: ','C'),('','')]); t,di,st,pc=r.choice(T); ho=r.choice(H1); L=[x for x in (ho,r.choice(S1),r.choice(M1),t,di) if x]
        while len(L)<4: L.insert(-2,r.choice([x for x in S1 if x and x not in L]))
        adr=', '.join(L)+f', {st} - {pc}'; caps=r.random()<.15; sep=' ' if rel and ho[:1] in '1#5' and ho and r.random()<.3 else ', '; text=(rel+who+sep if rel else '')+adr
        O[f'x{i:02d}']=dict(lay=r.choice(['one','one','two']),text=text.upper() if caps else text,who=who if rel else '',of=of,adr=adr,font=r.choice(['','Carlito-Regular','DejaVuSans','FreeSans','LiberationSansNarrow-Regular']))
    return O
if os.environ.get('SEED'): P=other(int(os.environ['SEED']))
def fnt(size):
    import glob
    return ImageFont.truetype(glob.glob(f'/usr/share/fonts/**/{FONT}.ttf',recursive=True)[0],size) if FONT else f(size)
def fold(d,t,font,room):
    w=[]; line=''
    for x in t.split(' '):
        if d.textlength((line+' '+x).strip(),font=font)>room: w.append(line); line=x
        else: line=(line+' '+x).strip()
    return w+[line]
def foot(d,w,y): d.text((w*.36,y),'8888 0000 4321',font=f(92,1),fill=(30,50,90)); d.line([30,y+150,w-30,y+165],fill=(220,90,90),width=5); d.text((w*.12,y+190),'1947',font=f(46),fill=K); d.text((w*.38,y+190),'help@uidai.gov.in',font=f(46),fill=K); d.text((w*.72,y+190),'www.uidai.gov.in',font=f(46),fill=K)
def card(p):
    global FONT; x=P[p]; FONT=x.get('font','')
    if x['lay']=='letter':
        i=Image.new('RGB',(1654,2339),(250,250,250)); d=ImageDraw.Draw(i); d.text((330,60),'Unique Identification Authority of India',font=f(44),fill=K); d.text((330,120),'Government of India',font=f(36),fill=K); d.text((120,220),'Enrolment No.: 0000/12345/67890',font=f(32),fill=K); y=290
        for n,t in enumerate(['To',x['name'],*x['text']]): d.text((120,y),t,font=f(32),fill=K); y+=44
        d.text((1010,330),'Signature valid',font=f(30),fill=(40,120,60)); d.text((1010,380),'Digitally signed by Test',font=f(22),fill=K); d.text((420,960),'Your Aadhaar No. :',font=f(40),fill=K); d.text((500,1030),'8888 0000 4321',font=f(64,1),fill=K); d.text((520,1120),'VID : 9132 0000 8114 0000',font=f(34),fill=K); d.line([60,1230,1594,1230],fill=K,width=3)
        for n,t in enumerate(['Aadhaar is a proof of identity, not of citizenship.','Verify identity using the secure square code or online.','This is an electronically generated letter.','Aadhaar is valid throughout the country.']): d.text((120,1290+n*60),t,font=f(32),fill=K)
        return i
    if x['lay']=='front':
        i=Image.new('RGB',(2364,1500),BG); d=ImageDraw.Draw(i); d.rectangle([300,40,2300,110],fill=(240,205,180)); d.text((900,45),'भारत सरकार',font=H(56),fill=K); d.text((760,130),'GOVERNMENT OF INDIA',font=f(64),fill=K); d.rectangle([110,330,640,980],fill=(170,180,190)); d.ellipse([260,420,490,700],fill=(120,125,135)); y=350
        for t in [x['name'],x['text'],'Year of Birth : 1994','Male' if p=='fr' else 'Female']: d.text((760,y),t,font=f(62),fill=K); y+=108
        d.text((800,1150),'8888 0000 4321',font=f(110,1),fill=K); d.text((760,1340),'आधार - आम आदमी का अधिकार',font=H(56),fill=K); return i
    i=Image.new('RGB',(2364,1500),BG); d=ImageDraw.Draw(i); d.rectangle([520,60,1500,100],fill=(240,205,180)); d.text((545,40),'भारतीय विशिष्ट पहचान प्राधिकरण',font=H(52),fill=K); d.text((545,130),'Unique Identification Authority of India',font=f(62),fill=K); T=x['text']; hi=['मकान सं, गांधी नगर, मुख्य सड़क,','वार्ड संख्या, डाकघर, जिला,','राज्य - ५६००७६']
    if x['lay']=='two':   # the other language in the left half, English in the right half, no square code beside it
        y=330; d.text((90,y),'पता:',font=H(50),fill=K); d.text((1230,y),'Address:',font=fnt(50),fill=K); y+=70
        for k,t in enumerate(hi): d.text((90,y+k*64),t,font=H(48),fill=K)
        for k,t in enumerate(fold(d,T,fnt(48),1030)): d.text((1230,y+k*62),t,font=fnt(48),fill=K)
        foot(d,2364,1130); return i
    y=250; d.text((100,y),'पता:',font=H(46),fill=K); y+=58
    for t in hi[:2]: d.text((100,y),t,font=H(46),fill=K); y+=58
    y+=40; d.text((100,y),'Address:',font=fnt(50),fill=K); y+=62
    for t in fold(d,T,fnt(50),1230): d.text((100,y),t,font=fnt(50),fill=K); y+=60
    r=random.Random(p); d.rectangle([1402,310,2258,1166],fill=(232,200,225))   # a square code that is rubbed off: only the words are left
    for _ in range(5200): a,b=1402+r.randrange(0,142)*6,310+r.randrange(0,142)*6; d.rectangle([a,b,a+5,b+5],fill=(20,30,90))
    foot(d,2364,1180); return i
HOW=['clean','desk','soft','chat','dark','worn','left']
if __name__=='__main__':
    O=sys.argv[1] if len(sys.argv)>1 else '/tmp/ah'; os.makedirs(O,exist_ok=True)
    for p in P:
        i=card(p)
        for how in HOW: cv2.imwrite(f'{O}/{p}_{how}.jpg',B.shot(i,how,random.Random(p+how+os.environ.get('SEED',''))),[cv2.IMWRITE_JPEG_QUALITY,{'chat':62,'worn':80}.get(how,88)])
    json.dump(P,open(O+'/key.json','w'),indent=1); print(len(P)*len(HOW),'pictures')
