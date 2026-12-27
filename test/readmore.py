# Reads the papers of mkhome.py in a real browser: address, name and relation must be right or marked to be looked at. At least 96 of 100 must be right, and hardly anything wrong without a mark: one letter that every look reads the same wrong way cannot be noticed.   python3 readmore.py [names]
import sys, json, os, re, subprocess
OUT=os.environ.setdefault('CARDS','/tmp/ah')
from concurrent.futures import ProcessPoolExecutor
import readbank as R, readhome as H
R.JS="""async f=>{const P=await import('/js/papers.js'),I=await import('/js/readid.js');const b=await (await fetch('/bk/'+f+'.jpg')).blob();const r=await P.readPhoto(new File([b],f+'.jpg',{type:'image/jpeg'}),()=>{}),G=I.gather([r]);return JSON.parse(JSON.stringify({...r,all:G.got,odd:[...G.odd]}))}"""
plain=lambda s: re.sub(r'[^a-z0-9]+',' ',s.lower()).strip()
if __name__=='__main__':
    if not os.path.exists(OUT+'/key.json'): subprocess.run([sys.executable,H.HERE+'/mkhome.py',OUT],check=True)
    K=json.load(open(OUT+'/key.json')); pick=sys.argv[1:]; F=[x[:-4] for x in sorted(os.listdir(OUT)) if x.endswith('.jpg')]; F=[f for f in F if not pick or any(x in (f,*f.split('_')) for x in pick)]; T={'right':0,'marked':0,'missing':0,'WRONG':0,'right, but asked':0}; secs=0
    with ProcessPoolExecutor(2) as ex: L=sorted(x for y in ex.map(H.work,[(i,F[i::2]) for i in range(2)]) for x in y)
    for f,r,t in L:
        k=K[f.split('_')[0]]; g=r.get('all') or {}; odd=r.get('odd',[]); secs+=t; S=[]; of=k['of'] or ('D' if f[:2]=='fw' else 'S')
        for n,got,want in (('address',H.dup(g.get('address','')),H.dup(k['adr'])),('parent',plain(g.get('parent','')),plain(k['who'])),('parentOf',g.get('parentOf','') if g.get('parent') else '',of if k['who'] else '')):
            ok=got==want; T['right, but asked']+=ok and n in odd; S.append('right' if ok else 'missing' if not got or got==[''] else 'marked' if (n if n!='parentOf' else 'parent') in odd else 'WRONG')
        for s in S: T[s]+=1
        print('ok  ' if set(S)=={'right'} else 'FAIL' if 'WRONG' in S else 'part',f'{f:10} {t:5.1f}s kind={r["kind"]}',*S,'' if set(S)=={'right'} else f"\n       got  {g.get('parentOf')} | {g.get('parent')} | {g.get('address')}   {odd}\n       want {of} | {k['who']} | {k['adr']}",r.get('err',''),flush=True)
    print(T,f'{secs/max(1,len(L)):.0f} s a photo'); n=len(L)*3; print('ALL PASS' if T['WRONG']<=n*.01 and T['missing']<=n*.01 and T['right']>=n*.96 else 'FAILED')
