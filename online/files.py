# files.py <folder>: writes files.json, the list of the app's files, and puts the version into sw.js. build.sh runs it.
# A phone keeps a whole copy of the app (sw.js) and asks only for this list when it opens. So a change that is not in the list does not reach the phones:
# after any change in site/ by hand, run: python3 online/files.py site
import sys, os, json, time, hashlib
root = sys.argv[1]; os.chdir(root); here = os.path.dirname(os.path.abspath(__file__))
sha = lambda b: hashlib.sha256(b).hexdigest()[:12]
file = lambda f: sha(open(f, 'rb').read()); ls = lambda d, *ends: sorted(f'{d}/{f}' if d else f for f in os.listdir(d or '.') if f.endswith(ends) and os.path.isfile(f'{d}/{f}' if d else f))
def tree(d):
    h = hashlib.sha256()
    for p, D, F in os.walk(d):
        D.sort()
        for f in sorted(F): f = f'{p}/{f}'.replace(os.sep, '/'); h.update(f'{f} {file(f)}\n'.encode())
    return h.hexdigest()[:12]
v = sha(b''.join(open(f, 'rb').read() for f in ls('js', '.js') + ls('css', '.css')))
# must: without these the app does not open; a phone takes all of them or none. later: fetched after them. dirs: big folders, of which a phone keeps the files that it used.
must = {'/': file('index.html'), '/staff': file('staff.html'), '/owner': file('owner.html'), **{'/' + f: file(f) for f in ls('js', '.js') + ls('css', '.css') + ['config.js', 'vendor/supabase.js'] + ls('', '.webmanifest', '.png')}}
later = {'/' + f: file(f) for f in ls('art', '.webp', '.png', '.mp3') + ls('vendor', '.js', '.ttf') if '/' + f not in must}
dirs = {f'/{d}/': tree(d) for d in ('voice', 'vendor/pdfread', 'vendor/ocr') if os.path.isdir(d)}
# net: what phones take from Netlify only (the helper itself, the pages, the Android apps, the rules). online/publish.py looks at it.
src = os.path.join(here, 'web', 'sw.js'); helper = open(src, encoding='utf-8').read()
only = sorted(f for f in os.listdir('.') if os.path.isfile(f) and f not in ('files.json', 'sw.js')) + sorted(f'.well-known/{f}' for f in (os.listdir('.well-known') if os.path.isdir('.well-known') else []))
net = sha((helper + ''.join(f'{f} {file(f)}\n' for f in only)).encode())
json.dump({'v': v, 'at': int(time.time()), 'must': must, 'later': later, 'dirs': dirs, 'net': net}, open('files.json', 'w'), separators=(',', ':'))
open('sw.js', 'w', encoding='utf-8').write(helper.replace('__V__', v))
print('files', len(must), len(later), 'version', v)
