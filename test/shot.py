STILL=False   # True: no movement, so a picture of a whole page shows everything
import sys, json, http.server, threading, functools, pathlib
from playwright.sync_api import sync_playwright
root='/home/claude/app'; font=pathlib.Path('/home/claude/test/node_modules/@fontsource-variable/anek-latin/files/anek-latin-latin-standard-normal.woff2').read_bytes()
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=root)); threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{srv.server_port}/index.html'
CSS="@font-face{font-family:'Anek Latin';font-weight:100 800;font-stretch:75% 125%;src:url(https://fonts.gstatic.com/a.woff2) format('woff2')}"
import glob
INDIC={k:pathlib.Path(glob.glob(f'/home/claude/test/node_modules/@fontsource-variable/anek-{k}/files/anek-{k}-{k}-wght-normal.woff2')[0]).read_bytes() for k in('devanagari','kannada','telugu')}
CSS+=''.join(f"@font-face{{font-family:'Anek {k.title()}';font-weight:100 800;src:url(https://fonts.gstatic.com/{k}.woff2) format('woff2')}}" for k in INDIC)
def page(b,w=390,h=844,dark=False,init=None):
    c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1.5,color_scheme='dark' if dark else 'light',reduced_motion='reduce' if STILL else 'no-preference',timezone_id='Asia/Kolkata',permissions=['clipboard-read','clipboard-write']); p=c.new_page(); p.errs=[]
    p.on('pageerror',lambda e:p.errs.append(str(e))); p.on('console',lambda m:p.errs.append(m.text) if m.type=='error' else None)
    c.route('https://fonts.googleapis.com/**',lambda r:r.fulfill(body=CSS,content_type='text/css')); c.route('https://fonts.gstatic.com/**',lambda r:r.fulfill(body=next((v for k,v in INDIC.items() if k in r.request.url),font),content_type='font/woff2',headers={'access-control-allow-origin':'*'}))
    if init: p.add_init_script(init)
    p.goto(URL); p.wait_for_timeout(500); return p
# Opens one person from the staff list. The list shows 25 at a time, so it searches the name first.
def find(p,i):
    n=p.evaluate("async i=>{const m=await import('./js/data.js');return m.box.D.staff.find(s=>s.id===i).name}",i); p.wait_for_selector('#pfind'); p.fill('#pfind',n); p.wait_for_timeout(450); p.click(f'[data-do=person][data-id="{i}"]')
