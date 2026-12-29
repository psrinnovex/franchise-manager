# Does this change go out on Netlify too? netlify.toml asks this before each publish. Each one costs 15 of the 300 free credits of a month.
# Cloudflare publishes every change for free, and the phones take new versions from there (sw.js). So Netlify publishes only when:
# - something changed that comes from Netlify only: the helper sw.js, a page, an Android app, an icon, a rule ("net" in files.json);
# - what it has is older than 3 days, so that a new phone does not start with an old app;
# - the text of the last commit has [netlify] in it;
# - this script cannot tell. Exit code 0 leaves the change out, any other publishes it.
import sys, os, json, time, subprocess, urllib.request
SITE = sys.argv[1] if len(sys.argv) > 1 else 'https://pshr-franchise-manager.netlify.app'; DAYS = 3
def why():
    if os.environ.get('CONTEXT', 'production') != 'production': return 'this is not the live site'
    if '[netlify]' in (os.environ.get('SAY') or subprocess.run(['git', 'log', '-1', '--format=%B'], capture_output=True, text=True).stdout): return 'the commit asks for it'
    live = json.load(urllib.request.urlopen(SITE + '/files.json', timeout=20)); mine = json.load(open('site/files.json'))
    if live.get('net') != mine['net']: return 'something changed that comes from Netlify only'
    if time.time() - live['at'] > DAYS * 86400: return f'the last one is older than {DAYS} days'
try: w = why()
except Exception as e: w = f'cannot tell: {e}'
print('Publish on Netlify:', w or 'not needed, the phones take this version from Cloudflare'); sys.exit(1 if w else 0)
