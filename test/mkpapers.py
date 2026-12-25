# Made-up papers for the tests. No real person, number or card.
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import openpyxl, os, datetime, sys
OUT='/tmp/papers'; os.makedirs(OUT,exist_ok=True); B='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'; N='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; f=lambda s,b=False: ImageFont.truetype(B if b else N,s)
def card(name,lines,bg,size=(1000,630),rot=0,blur=0,edge=60):
    i=Image.new('RGB',size,bg); d=ImageDraw.Draw(i)
    for x,y,t,s,b,c in lines: d.text((x,y),t,font=f(s,b),fill=c)
    w=Image.new('RGB',(size[0]+edge*2,size[1]+edge*2),(96,92,88)); w.paste(i,(edge,edge))
    if blur: w=w.filter(ImageFilter.GaussianBlur(blur))
    if rot: w=w.rotate(rot,expand=True,fillcolor=(96,92,88))
    w.save(f'{OUT}/{name}.jpg',quality=88)
K=(20,20,30); H=(20,40,110)
def pan(name,who,dad,no,**k): card(name,[(40,30,'INCOME TAX DEPARTMENT',34,True,H),(640,30,'GOVT. OF INDIA',30,True,H),(330,130,'Permanent Account Number Card',24,False,K),(390,175,no,44,True,K),(40,280,'Name',22,False,(80,80,90)),(40,312,who.upper(),32,True,K),(40,380,"Father's Name",22,False,(80,80,90)),(40,412,dad.upper(),32,True,K),(40,490,'Date of Birth',22,False,(80,80,90)),(40,522,'01/01/1999',32,True,K)],(196,222,232),**k)
def verhoeff(p):
    D=[[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]]; P=[[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]]
    for x in '0123456789':
        c=0
        for i,ch in enumerate(reversed(p+x)): c=D[c][P[i%8][int(ch)]]
        if c==0: return p+x
def aadhaar(name,who,no,**k): card(name,[(240,30,'Government of India',34,True,K),(330,140,who,36,True,K),(330,200,'DOB: 01/01/1999',30,False,K),(330,250,'MALE',30,False,K),(270,440,' '.join([no[:4],no[4:8],no[8:]]),54,True,K),(330,540,'Aadhaar - Aam Aadmi ka Adhikar',26,False,(170,30,30))],(250,248,244),**k)
def passbook(name,who,acct,ifsc,**k): card(name,[(40,30,'CANARA BANK',44,True,(0,70,140)),(40,100,'Savings Bank Passbook',28,False,K),(40,180,f'Name            : {who.upper()}',30,False,K),(40,240,'Customer ID     : 123456789',30,False,K),(40,300,f'Account No      : {acct}',30,True,K),(40,360,f'IFSC            : {ifsc}',30,True,K),(40,420,'Branch          : HULIMAVU',30,False,K),(40,480,'MICR            : 560015012',30,False,K)],(248,250,252),size=(1100,620),**k)
def roster(path,week,people,codes):
    wb=openpyxl.Workbook(); s=wb.active; s.append(['Shift roster']); s.append(['Name']+[(week+datetime.timedelta(days=i)).strftime('%a %d %b') for i in range(7)])
    for p,c in zip(people,codes): s.append([p]+c)
    wb.save(path)
def photo_roster(path,week,people,codes):
    i=Image.new('RGB',(1500,140+80*len(people)),'white'); d=ImageDraw.Draw(i); X=lambda k:470+140*k
    for k in range(7): d.text((X(k),30),(week+datetime.timedelta(days=k)).strftime('%a'),font=f(32,True),fill=K)
    d.text((30,30),'Name',font=f(32,True),fill=K)
    for r,(p,c) in enumerate(zip(people,codes)):
        d.text((30,110+80*r),p,font=f(32),fill=K)
        for k,v in enumerate(c): d.text((X(k),110+80*r),v,font=f(32),fill=K)
    i.save(path)
# The back of an Aadhaar card: the address in words, with or without its square code.
def secure_qr(name,dob,sex,care,last4,A):
    import gzip
    raw=b''.join(x.encode('latin-1')+b'\xff' for x in ['V2','3',last4+'20261205101112123',name,dob,sex,care,A['dist'],A['lm'],A['house'],A['loc'],A['pc'],A['po'],A['state'],A['street'],A['sub'],A['vtc'],'0001'])+bytes((i*37)%251 for i in range(900)); return str(int.from_bytes(gzip.compress(raw,mtime=0),'big'))
def back(name,care,adr,no,code=None,**k):
    import textwrap
    L=[(200,24,'Unique Identification Authority of India',30,True,K),(40,110,'Address:',26,True,K)]+[(40,150+38*i,t,26,False,K) for i,t in enumerate(textwrap.wrap(f'{care}, {adr}',34 if code else 52))]+[(270 if not code else 60,520,' '.join([no[:4],no[4:8],no[8:]]),46,True,K)]
    i=Image.new('RGB',(1000,630),(250,248,244)); d=ImageDraw.Draw(i)
    for x,y,t,s,b,c in L: d.text((x,y),t,font=f(s,b),fill=c)
    if code:
        import qrcode; q=qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_L,box_size=4,border=2); q.add_data(code); q.make(fit=True); m=q.make_image().convert('RGB'); m=m.resize((430,430),Image.LANCZOS); i.paste(m,(550,150))
    i=i.resize((2000,1260),Image.LANCZOS) if code else i; w=Image.new('RGB',(i.width+120,i.height+120),(96,92,88)); w.paste(i,(60,60)); w.save(f'{OUT}/{name}.jpg',quality=92)
# A coloured payout bill, in two pictures, like the one on a phone. Made-up numbers.
def bill(name,rows,cut):
    for part,(a,b) in enumerate(((0,cut),(cut-2,len(rows)))):
        R=rows[a:b]; i=Image.new('RGB',(1080,120+52*len(R)+90),(18,30,38)); d=ImageDraw.Draw(i); d.text((40,40),'5:13',font=f(28),fill='white')
        for r,(l,v,bg,fg) in enumerate(R):
            y=120+52*r; d.rectangle([150,y,930,y+50],fill=bg); d.line([600,y,600,y+50],fill=(120,120,120),width=2); w=d.textlength(l,font=f(22)); d.text((375-w/2,y+12),l,font=f(22),fill=fg); w=d.textlength(v,font=f(22)); d.text((765-w/2,y+12),v,font=f(22),fill=fg)
        i.save(f'{OUT}/{name}{part+1}.jpg',quality=90)
def staff_photo(path,head,rows,W):
    i=Image.new('RGB',(sum(W)+60,110+70*len(rows)),'white'); d=ImageDraw.Draw(i)
    for r,row in enumerate([head]+rows):
        x=30
        for w,t in zip(W,row): d.text((x,30+70*r),str(t),font=f(30,r==0),fill=K); x+=w
    i.save(path,quality=92)
