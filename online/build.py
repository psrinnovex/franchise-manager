import re, json, shutil, zipfile, os
from lxml import etree
W='http://schemas.openxmlformats.org/wordprocessingml/2006/main'; q=lambda t:'{%s}%s'%(W,t)
t=etree.parse('x/word/document.xml'); body=t.getroot().find(q('body'))
R=[('Mr. Vanki Reddy Madhusudhan Reddy]','{{owner}}]'),
 ('[Designation – e.g. Store Manager / Picker-Packer / Inventory Executive / Delivery Partner / Housekeeping]','{{designation}}'),('[Designation]','{{designation}}'),
 ('[Reporting Person – e.g. Store Manager / {{owner}}]','{{reporting}}'),('[Reporting Person]','{{reporting}}'),
 ('Mr./Ms. [Candidate Full Name]','{{title}} {{name}}'),("S/o / D/o [Parent's Name]",'{{parent}}'),('[Candidate Full Name]','{{name}}'),('[Candidate First Name]','{{first}}'),('[Candidate Address]','{{address}}'),('[Mobile No.]','{{phone}}'),
 ('[Full Address]','{{branchAddress}}'),('Bengaluru – [PIN Code]','{{city}} – {{pin}}'),('[DD/MM/YYYY]','{{date}}'),('[OL/DDK/001]','{{ref}}'),('interview held on [Date]','interview held on {{interview}}'),
 ('[Date of Joining]','{{joining}}'),('[Time]','{{reportTime}}'),('[Last Date to Join]','{{lastDate}}'),('[Amount / As per policy]','{{incentive}}'),('[7th]','{{payDay}}'),('[Shift Timing]','{{shift}}'),('[9] hours','{{hours}} hours'),('[1] hour','{{break}} hour'),('[6] days','{{days}} days'),('[Day / By roster]','{{off}}'),
 ("[7 / 15] days'","{{notice1}} days'"),("[30] days'","{{notice2}} days'"),(' [Signature & Seal]','{{sealed}}')]
state={'mon':0,'amt':0,'leave':0}
def sub(s,full):
    s=s.replace('Mr. Vanki Reddy Madhusudhan Reddy','Mr. {{owner}}') if '[Reporting Person –' not in s else s.replace('Mr. Vanki Reddy Madhusudhan Reddy]','{{owner}}]')
    for a,b in R: s=s.replace(a,b)
    s=s.replace('Vanki Reddy Madhusudhan Reddy','{{owner}}').replace('Doddanekundi','{{branch}}').replace('courts at Bengaluru, Karnataka','courts at {{court}}')
    if s=='[3] months': state['mon']+=1; return '{{probation}} months' if state['mon']==1 else '{{extend}} months'
    if s=='[Amount]': state['amt']+=1; return '{{basic}}' if state['amt']==1 else '{{gross}}'
    if s in('[__] days','[___] days'): state['leave']+=1; return '{{casual}} days' if state['leave']==1 else '{{earned}} days'
    if s=='[3]': return '{{absent}}'
    return s
paras=list(body.iter(q('p')))
for p in paras:
    ts=list(p.iter(q('t'))); full=''.join(x.text or '' for x in ts)
    if full.startswith('10. Uniform'): ts[0].text='10. Dress code and company property'; [setattr(x,'text','') for x in ts[1:]]; continue
    if full.startswith('You must wear the prescribed uniform'):
        ts[0].text='You must come to work in a clean, buttoned shirt, full-length pants and closed shoes. Shorts, sleeveless tops and slippers are not allowed. You must return all company property, including devices and keys, on your last working day. We may recover the cost of any unreturned or damaged property as permitted by law.'; [setattr(x,'text','') for x in ts[1:]]; continue
    if full.startswith('Signature: ___'):
        # keep the line breaks of the original, only fill what the app knows
        for x in ts: x.text=x.text
        s=[x for x in ts if x.text]; 
    for x in ts:
        if x.text: x.text=sub(x.text,full); x.set('{http://www.w3.org/XML/1998/namespace}space','preserve')
left=[x.text for x in body.iter(q('t')) if x.text and '[' in x.text]; print('left over:',left)
# the acceptance line is one run with breaks: fill date and signature when accepted
for p in paras:
    for x in p.iter(q('t')):
        if x.text and '____' in x.text: print('ACCEPT:',repr(x.text))
raw=etree.tostring(t,xml_declaration=True,encoding='UTF-8',standalone=True)
open('document.xml','wb').write(raw)
zi=zipfile.ZipFile('original.docx'); zo=zipfile.ZipFile('/home/claude/app/art/letter.docx','w',zipfile.ZIP_DEFLATED)
for i in zi.infolist(): zo.writestr(i.filename, raw if i.filename=='word/document.xml' else zi.read(i.filename))
zo.close()
def runs(p):
    out=[]
    for r in p.iter(q('r')):
        b=r.find(q('rPr')); bold=b is not None and b.find(q('b')) is not None and b.find(q('b')).get(q('val')) not in('0','false'); s=''
        for c in r:
            if c.tag==q('t'): s+=c.text or ''
            elif c.tag==q('br'): s+='\n'
            elif c.tag==q('tab'): s+='  '
        if s:
            if out and out[-1][1]==bold: out[-1][0]+=s
            else: out.append([s,bold])
    return out
doc=[]
for el in body:
    if el.tag==q('p'):
        r=runs(el); 
        if not r: continue
        pr=el.find(q('pPr')); li=pr is not None and pr.find(q('numPr')) is not None; st=pr.find(q('pStyle')).get(q('val')) if pr is not None and pr.find(q('pStyle')) is not None else ''
        txt=''.join(x[0] for x in r); h=bool(re.match(r'^\d+\. [A-Z]',txt)) and len(txt)<60 or txt in('Acceptance',) or txt.startswith('Annexure A') or 'eading' in st or 'itle' in st
        doc.append(['li' if li else 'h' if h else 'p', [[s,1] if b and not h else [s] for s,b in r]])
    elif el.tag==q('tbl'): doc.append(['t',[[''.join(x.text or '' for x in c.iter(q('t'))) for c in row.findall(q('tc'))] for row in el.findall(q('tr'))]])
json.dump(doc,open('doc.json','w'),ensure_ascii=False)
open('/home/claude/app/js/letter-text.js','w').write('// The wording of the offer letter, taken from the Word file. {{names}} are filled in for each person.\nexport default '+json.dumps(doc,ensure_ascii=False,separators=(',',':')).replace('],["','],\n["')+';\n')
print(len(doc),'parts'); print(sorted(set(re.findall(r'\{\{(\w+)\}\}',json.dumps(doc)))))
