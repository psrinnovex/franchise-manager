# Makes pictures that look like a shift roster on a computer screen, with made-up people: name, employee code, role, shift, and the days if asked.
import subprocess
from PIL import Image, ImageDraw, ImageFont
WORDS={'Morning':'1st Shift B 7AM 4PM','Evening':'2nd Shift B 3PM 12AM','Night':'3rd Shift B 11PM 8AM'}
def font(z,bold=False): return ImageFont.truetype(subprocess.run(['fc-match','-f','%{file}','Liberation Sans'+(':bold' if bold else '')],capture_output=True,text=True).stdout,z)
def shift(path,people,words,days=None,offs=None,title=''):
    """people: [(name, code, role)]. words: what the shift column says. days: 7 headings. offs: {name: 0 to 6}"""
    f,fb,fs=font(12),font(12,True),font(11); C=[('S.No',46),('Employee Name',210),('Employee Code',110),('Role',220)]+([] if days else [('Shift',170)]); rh=38 if days else 26; W=sum(w for _,w in C)+24+(96*7 if days else 0); y=36 if title else 6
    im=Image.new('RGB',(W,y+rh*(len(people)+1)+10),'white'); d=ImageDraw.Draw(im); title and d.text((14,8),title,font=font(16,True),fill='#222'); d.rectangle((0,y,W,y+rh),fill='#eef0f4'); x=12; X=[]
    for h,w in C: d.text((x+4,y+rh//2-7),h,font=fb,fill='#333'); X.append(x); x+=w
    for i,h in enumerate(days or []): d.text((x+4+96*i,y+rh//2-7),h,font=fb,fill='#333')
    for n,p in enumerate(people):
        y+=rh; d.line((0,y,W,y),fill='#dde1e8')
        for a,v in zip(X,[str(n+1),*p]+([] if days else [words])): d.text((a+4,y+rh//2-7),v,font=f,fill='#222')
        for i in range(7 if days else 0):
            if offs and offs.get(p[0])==i: d.text((x+4+96*i,y+rh//2-7),'Week Off',font=f,fill='#b00040')
            else: w=words.split(' '); d.text((x+4+96*i,y+4),' '.join(w[:-2]),font=fs,fill='#222'); d.text((x+4+96*i,y+19),' '.join(w[-2:]),font=fs,fill='#555')
    im.save(path,quality=80)
