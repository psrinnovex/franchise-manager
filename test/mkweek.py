# Makes pictures of the rosters that stores make themselves in Excel, with made-up people: shifts as letters, words or times in the days, a column for
# the weekly off, the names under the name of a shift, a whole month, and Excel's own window around it. Then damages them like mksheet.py does.
#   python3 mkweek.py <folder> [names]  writes them with their answers in week.json.
import sys, json, random, datetime, os
from PIL import Image, ImageDraw, ImageFont
import numpy as np, cv2
import mksheet as M
F={'cal':'/usr/share/fonts/truetype/crosextra/Carlito-%s.ttf','ari':'/usr/share/fonts/truetype/liberation/LiberationSans-%s.ttf'}
MON=datetime.date(2026,12,21); WD=['Mon','Tue','Wed','Thu','Fri','Sat','Sun']; LONG=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
SH={'M':'Morning','E':'Evening','N':'Night'}; TINT={'M':(255,242,204),'E':(221,235,247),'N':(217,210,233),'O':(248,203,173),'L':(230,184,183)}
TIME={'M':['6AM - 3PM','6 AM to 3 PM','7AM-4PM'],'E':['2PM - 11PM','3PM-12AM','2 PM to 11 PM'],'N':['10PM - 7AM','11PM-8AM','10 PM to 7 AM']}
T24={'M':'06:00-15:00','E':'14:00-23:00','N':'22:00-07:00'}
def draw(rows,widths,rh=26,size=15,font='cal',line=(0,0,0),fills={},bold=(),merge={},bg=(255,255,255),left=(0,),ui=False):
    """rows: rows of words. fills: {(row,col): colour}. merge: {row: how many boxes wide its one word is}. ui: with the frame of Excel's window."""
    S=2; f=ImageFont.truetype(F[font]%'Regular',size*S); b=ImageFont.truetype(F[font]%'Bold',size*S); W=sum(widths)+1; H=rh*len(rows)+1; im=Image.new('RGB',(W*S,H*S),bg); d=ImageDraw.Draw(im); X=[0]
    for w in widths: X.append(X[-1]+w)
    for i,r in enumerate(rows):
        for j,v in enumerate(r):
            if (i,j) in fills: d.rectangle((X[j]*S,i*rh*S,X[j+1]*S,(i+1)*rh*S),fill=fills[i,j])
    if line:
        for i in range(len(rows)+1): d.line((0,i*rh*S,W*S,i*rh*S),fill=line,width=S)
        for i,r in enumerate(rows):
            for j,x in enumerate(X):
                if i in merge and 0<j<merge[i]: continue
                d.line((x*S,i*rh*S,x*S,(i+1)*rh*S),fill=line,width=S)
    for i,r in enumerate(rows):
        ft=b if i in bold else f
        if i in merge:
            if (i,0) in fills: d.rectangle((S,i*rh*S+S,X[merge[i]]*S-S,(i+1)*rh*S-S),fill=fills[i,0])
            d.text((X[merge[i]]*S/2,(i+.5)*rh*S),str(r[0]),font=ft,fill=(0,0,0),anchor='mm'); r=['']*merge[i]+list(r[merge[i]:])
        for j,v in enumerate(r):
            if v=='': continue
            dark=(i,j) in fills and sum(fills[i,j])<330; c=(255,255,255) if dark else (0,0,0)
            if j in left and i not in bold: d.text(((X[j]+4)*S,(i+.5)*rh*S),str(v),font=ft,fill=c,anchor='lm')
            else: d.text(((X[j]+X[j+1])/2*S,(i+.5)*rh*S),str(v),font=ft,fill=c,anchor='mm')
    im=im.resize((W,H),Image.LANCZOS)
    if ui:   # the letters of the columns, the numbers of the rows, the bar with the formula, the ribbon and the tabs below
        g=34; top=96; P=Image.new('RGB',(W+g+260,H+top+20+64),(255,255,255)); e=ImageDraw.Draw(P); s=ImageFont.truetype(F['ari']%'Regular',12); e.rectangle((0,0,P.width,30),fill=(33,115,70)); e.text((12,8),'Shift roster - Excel',font=s,fill='white'); e.rectangle((0,30,P.width,72),fill=(243,242,241))
        for i,t in enumerate(['File','Home','Insert','Page Layout','Formulas','Data','Review','View']): e.text((12+i*86,42),t,font=s,fill=(60,60,60))
        e.text((12,78),'C7',font=s,fill=(40,40,40)); e.text((120,78),'fx',font=s,fill=(120,120,120)); e.rectangle((0,top,P.width,top+20),fill=(230,230,230)); XX=X+[W+80,W+160,W+240]
        for j in range(len(XX)-1): e.text((g+(XX[j]+XX[j+1])//2-4,top+3),chr(65+j) if j<26 else 'A'+chr(39+j),font=s,fill=(70,70,70)); e.line((g+XX[j],top,g+XX[j],top+20),fill=(180,180,180))
        e.rectangle((0,top+20,g,P.height-40),fill=(230,230,230))
        for i in range(len(rows)+1): e.text((9,top+20+i*rh+6),str(i+1),font=s,fill=(70,70,70)); e.line((0,top+20+i*rh,g,top+20+i*rh),fill=(180,180,180)); e.line((g+W,top+20+i*rh,P.width,top+20+i*rh),fill=(212,212,212))
        for x in XX[len(X):]: e.line((g+x,top+20,g+x,P.height-40),fill=(212,212,212))
        P.paste(im,(g,top+20)); e.rectangle((0,P.height-38,P.width,P.height),fill=(243,242,241)); e.text((60,P.height-28),'Sheet1',font=s,fill=(33,115,70)); im=P
    return cv2.cvtColor(np.array(im),cv2.COLOR_RGB2BGR)
def crowd(n,seed,days=7,offs=.85,leave=.06,change=.12):
    """[(name, code, 'MMMOMMM')]: one shift for the week, for some people two, one weekly off for most, none for some."""
    r=random.Random(seed); N=[f'{a} {z}' for a in M.A for z in M.Z]; r.shuffle(N); out=[]
    for i in range(n):
        s=r.choice('MMEEN'); m=[s]*days; 
        if r.random()<change: k=r.randrange(2,days-1); m[k:]=[r.choice([x for x in 'MEN' if x!=s])]*(days-k)
        if r.random()<offs:
            o=r.randrange(7)
            for k in range(o,days,7): m[k]='O'
        if r.random()<leave: k=r.randrange(days); m[k]='L' if m[k]!='O' else 'O'
        nm=N[i]+(' '+r.choice('MRKS') if r.random()<.25 else ''); out.append((nm.upper() if seed%2 else nm,f'EMP{r.randrange(10**4,1299999):07d}',''.join(m)))
    return out
def same(P): return [(n,c,''.join('O' if x=='O' else max('MEN',key=m.count) for x in m)) for n,c,m in P]
D=lambda k:MON+datetime.timedelta(days=k)
def one(m): return max('MEN',key=m.count)
MADE={}
def made(f): MADE[f.__name__]=f; return f
HEAD=(189,215,238)
@made
def letters(r):   # M, E, N and WO in the days, coloured
    P=crowd(16,11); R=[['S.No','Name']+[f'{WD[i]} {D(i).day}' for i in range(7)]]+[[i+1,p[0]]+[{'O':'WO'}.get(x,x) for x in p[2]] for i,p in enumerate(P)]; fl={(0,j):HEAD for j in range(9)}; fl.update({(i+1,k+2):TINT[x] for i,p in enumerate(P) for k,x in enumerate(p[2])}); return P,draw(R,[46,190]+[64]*7,fills=fl,bold=(0,),left=(1,))
@made
def plain(r):   # the same without colours, Arial, dates as headings
    P=crowd(14,12); R=[['Employee Name']+[D(i).strftime('%d/%m/%Y') for i in range(7)]]+[[p[0]]+[{'O':'OFF'}.get(x,x) for x in p[2]] for p in P]; return P,draw(R,[190]+[88]*7,font='ari',size=13,bold=(0,))
@made
def times(r):   # the hours in every day
    P=crowd(12,13); R=[['Emp Code','Name']+[D(i).strftime('%d-%b') for i in range(7)]]+[[p[1],p[0]]+[{'O':'Week Off','L':'Leave'}.get(x) or TIME[x][i%3] for x in p[2]] for i,p in enumerate(P)]; fl={(0,j):(255,217,102) for j in range(9)}; fl.update({(i+1,k+2):(146,208,80) for i,p in enumerate(P) for k,x in enumerate(p[2]) if x=='O'}); return P,draw(R,[104,180]+[124]*7,fills=fl,bold=(0,),left=(0,1))
@made
def words(r):   # Morning, Evening, Night, Weekly Off
    P=crowd(15,14); R=[['SHIFT ROSTER 21 DEC TO 27 DEC 2026']+['']*8,['Sl No','Staff Name']+LONG]+[[i+1,p[0]]+[{'O':'Weekly Off','L':'Leave'}.get(x) or SH[x] for x in p[2]] for i,p in enumerate(P)]; fl={(0,0):(0,176,80)}; fl.update({(1,j):HEAD for j in range(9)}); fl.update({(i+2,k+2):(255,0,0) for i,p in enumerate(P) for k,x in enumerate(p[2]) if x=='O'}); return P,draw(R,[50,180]+[96]*7,fills=fl,bold=(0,1),merge={0:9},left=(1,))
@made
def offcol(r):   # name, shift, weekly off
    P=same(crowd(18,15,leave=0)); R=[['S.No','Employee Name','Employee Code','Shift','Weekly Off']]+[[i+1,p[0],p[1],SH[one(p[2])],LONG[p[2].index('O')] if 'O' in p[2] else ''] for i,p in enumerate(P)]; return P,draw(R,[50,200,120,110,120],fills={(0,j):HEAD for j in range(5)},bold=(0,),left=(1,))
@made
def offdate(r):   # name, the hours, the date of the weekly off
    P=same(crowd(15,16,leave=0)); R=[['Sr','Name','Shift Timing','Week Off Date']]+[[i+1,p[0],TIME[one(p[2])][i%3],D(p[2].index('O')).strftime('%d-%m-%Y') if 'O' in p[2] else 'NA'] for i,p in enumerate(P)]; return P,draw(R,[40,200,150,130],bold=(0,),left=(1,))
@made
def excel(r):   # a screenshot of Excel's window, with its faint lines
    P=crowd(15,17); R=[['Name','Shift']+[D(i).strftime('%d-%b') for i in range(7)]]+[[p[0],SH[one(p[2])]]+[{'O':'WO','L':'L'}.get(x,x) for x in p[2]] for p in P]; return P,draw(R,[190,90]+[70]*7,line=(212,212,212),bold=(0,),ui=True)
@made
def sections(r):   # the names under the name of their shift, P and WO in the days
    P=sorted(same(crowd(17,18,leave=0)),key=lambda p:'MEN'.index(one(p[2]))); R=[['Name','Emp ID']+[f'{D(i).day}-{D(i).month}' for i in range(7)]]; mg={}; fl={(0,j):HEAD for j in range(9)}; last=''; at=[]
    for p in P:
        s=one(p[2])
        if s!=last: mg[len(R)]=9; fl[len(R),0]=(255,230,153); R.append([{'M':'MORNING SHIFT (6:00 AM - 3:00 PM)','E':'EVENING SHIFT (2:00 PM - 11:00 PM)','N':'NIGHT SHIFT (10:00 PM - 7:00 AM)'}[s]]+['']*8); last=s
        for k,x in enumerate(p[2]):
            if x=='O': fl[len(R),k+2]=(255,192,0)
        R.append([p[0],p[1]]+['WO' if x=='O' else 'P' for x in p[2]])
    return P,draw(R,[190,110]+[66]*7,fills=fl,bold=(0,*mg),merge=mg)
@made
def month(r):   # a whole month, one narrow box for each day
    n=31; P=crowd(13,19,days=n,leave=0,change=0); R=[['DUTY ROSTER - DECEMBER 2026']+['']*(n+1),['No','Name']+[str(i+1) for i in range(n)]]+[[i+1,p[0]]+[{'O':'WO'}.get(x,x) for x in p[2]] for i,p in enumerate(P)]; fl={(1,j):HEAD for j in range(n+2)}; fl.update({(i+2,k+2):(255,199,206) for i,p in enumerate(P) for k,x in enumerate(p[2]) if x=='O'}); return P,draw(R,[34,180]+[34]*n,fills=fl,bold=(0,1),merge={0:n+2},left=(1,)),datetime.date(2026,12,1)
@made
def tworow(r):   # dates above, days of the week below, and hours of 24
    P=crowd(12,20,leave=0); R=[['','']+[D(i).strftime('%d-%m-%Y') for i in range(7)],['Name','Designation']+WD]+[[p[0],'Packer' if i%3 else 'Putaway']+[{'O':'W/O'}.get(x) or T24[x] for x in p[2]] for i,p in enumerate(P)]; fl={(k,j):HEAD for j in range(9) for k in (0,1)}; return P,draw(R,[190,100]+[110]*7,fills=fl,bold=(0,1))
@made
def timing(r):   # one sheet for all shifts: the hours in a column, only the weekly offs in the days
    P=same(crowd(18,21,leave=0)); W={'M':'1st Shift A 6AM 3PM','E':'2nd Shift B 3PM 12AM','N':'3rd Shift B 11PM 8AM'}; R=[['WEEKLY ROSTER']+['']*11,['S.L NO','EmployeeName','EmployeeCode','Role','shift Timing']+[D(i).strftime('%d-%m-%Y') for i in range(7)]]+[[i+1,p[0],p[1],'FR_Packer' if i%3 else 'FR_IB Associate',W[one(p[2])]]+['Week Off' if x=='O' else '' for x in p[2]] for i,p in enumerate(P)]; fl={(0,0):(0,255,0)}; fl.update({(1,j):(255,153,0) for j in range(12)}); fl.update({(i+2,k+5):(191,225,246) for i,p in enumerate(P) for k,x in enumerate(p[2]) if x=='O'}); return P,draw(R,[56,200,120,130,160]+[92]*7,fills=fl,bold=(0,1),merge={0:12},left=(1,))
@made
def bare(r):   # no lines at all
    P=crowd(12,22,leave=0); R=[['Name']+[f'{WD[i]} {D(i).day}' for i in range(7)]]+[[p[0]]+[{'O':'Off'}.get(x) or SH[x] for x in p[2]] for p in P]; return P,draw(R,[200]+[90]*7,line=None,bold=(0,),rh=30)
@made
def general(r):   # hours that are not exactly those of the store
    P=same(crowd(12,23,leave=0)); W={'M':['8AM-5PM','9 AM - 6 PM','7:30 AM - 4:30 PM'],'E':['1PM-10PM','4 PM - 1 AM','3:30 PM - 12:30 AM'],'N':['9PM-6AM','11 PM - 8 AM','10:30 PM - 7:30 AM']}; R=[['Emp Name','Timings','Week Off']]+[[p[0],W[one(p[2])][i%3],WD[p[2].index('O')] if 'O' in p[2] else '-'] for i,p in enumerate(P)]; return P,draw(R,[200,170,90],bold=(0,),font='ari',size=13)
@made
def three(r):   # name, shift, weekly off, and an empty box for those without one
    P=same(crowd(14,24,leave=0)); R=[['Name','Shift','Week Off']]+[[p[0],SH[one(p[2])],WD[p[2].index('O')] if 'O' in p[2] else ''] for p in P]; return P,draw(R,[200,110,100],fills={(0,j):HEAD for j in range(3)},bold=(0,),left=(0,))
@made
def nooff(r):   # name and shift timing, nobody has a weekly off
    P=[(a,b,[one(c)]*len(c)) for a,b,c in same(crowd(12,25,leave=0))]; R=[['S.No','Employee Name','Shift Timing']]+[[i+1,p[0],TIME[one(p[2])][i%3]] for i,p in enumerate(P)]; return P,draw(R,[50,200,150],bold=(0,),left=(1,),font='ari',size=13)
@made
def under(r):   # the shifts side by side, the names of their people below
    P=[(a,b,[one(c)]*len(c)) for a,b,c in same(crowd(15,26,leave=0))]; C=[[p[0] for p in P if one(p[2])==k] for k in 'MEN']; n=max(map(len,C)); R=[['Morning','Evening','Night']]+[[c[i] if i<len(c) else '' for c in C] for i in range(n)]; return P,draw(R,[210]*3,fills={(0,j):TINT['MEN'[j]] for j in range(3)},bold=(0,),left=(0,1,2))
@made
def titles(r):   # one shift below the other, only its name and hours above the people
    P=[(a,b,[one(c)]*len(c)) for a,b,c in same(crowd(13,27,leave=0))]; P.sort(key=lambda p:'MEN'.index(one(p[2]))); R=[]; B=[]
    for k,w in zip('MEN',['Morning Shift (6AM - 3PM)','Evening Shift (2PM - 11PM)','Night Shift (10PM - 7AM)']): B.append(len(R)); R.append(['',w]); R+=[[i+1,p[0]] for i,p in enumerate([p for p in P if one(p[2])==k])]
    return P,draw(R,[50,280],bold=tuple(B),fills={(b,j):HEAD for b in B for j in (0,1)},left=(1,))
if __name__=='__main__':
    out=sys.argv[1]; os.makedirs(out,exist_ok=True); key={}
    for k in sys.argv[2:] or MADE:
        P,im,*rest=MADE[k](None); d0=rest[0] if rest else MON; key[k]=[dict(name=p[0],code=p[1],days={(d0+datetime.timedelta(days=i)).isoformat():{'O':'O','L':'L'}.get(x) or SH[x] for i,x in enumerate(p[2])}) for p in P]
        for h in M.HURT: M.hurt(im,h,f'{out}/{k}_{h}.jpg')
    json.dump(key,open(f'{out}/week.json','w')); print(len(key)*len(M.HURT),'pictures')
