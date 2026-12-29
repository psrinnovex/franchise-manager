#!/usr/bin/env python3
"""Records the voices of Chinni and Rocky into app/voice with Sarvam's Bulbul (bulbul:v4-flash), in the four languages.

  pip install requests                                                   (and ffmpeg on the PATH)
  export SARVAM_API_KEY=...                                              (dashboard.sarvam.ai; about ₹2 per 1,000 letters)
  python3 tools/voices-sarvam.py                                         only what is missing is recorded; --all does everything again
  --only-lines records the lines and not the names; --limit N stops after N

The same file names as tools/voices.py: the number `mark` makes of kind, language and the words (voice.js), n/<kind>-<name>.mp3
for "Hey <name>!" (Hindi, tools/names.txt) and hey-<kind>.mp3 for a plain "Hey!".
The voice of each language: a sweet girl for Chinni, a cheerful boy for Rocky. Change SPEAK to change a voice.
"""
import base64, json, os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor, as_completed

import requests

API = 'https://api.sarvam.ai'
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'app', 'voice')
SPEAK = {
    ('girl', 0): 'ishita_en_social', ('girl', 1): 'ishita_hi_social', ('girl', 2): 'chaitra_kn_conversation', ('girl', 3): 'kavitha_te_conversation',
    ('boy', 0): 'sunny_en_social', ('boy', 1): 'chirag_hi_social', ('boy', 2): 'chetan_kn_conversation', ('boy', 3): 'chiranjeevi_te_stories',
}
LANG = ['en-IN', 'hi-IN', 'kn-IN', 'te-IN']
PACE = {'girl': 1.05, 'boy': 1.05}


def synth(text, speaker, language, pace):
    body = {'text': text, 'target_language_code': language, 'model': 'bulbul:v4-flash', 'speaker': speaker,
            'pace': pace, 'temperature': 0.5, 'speech_sample_rate': 24000, 'output_audio_codec': 'wav'}
    for attempt in range(5):
        r = requests.post(API + '/text-to-speech', json=body, timeout=120,
                          headers={'api-subscription-key': os.environ.get('SARVAM_API_KEY', '')} if os.environ.get('SARVAM_API_KEY') else {})
        if r.status_code == 200:
            return b''.join(base64.b64decode(a) for a in r.json()['audios'])
        if r.status_code in (429, 500, 502, 503, 504):
            time.sleep(2 ** attempt * 1.5)
            continue
        raise RuntimeError(f'HTTP {r.status_code}: {r.text[:200]}')
    raise RuntimeError(f'HTTP {r.status_code}: {r.text[:200]}')


def save(wav, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'pipe:0', '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '32k', '-map_metadata', '-1', path], input=wav)
    if p.returncode:
        raise RuntimeError('ffmpeg failed')


def jobs():
    out = []
    lines = json.loads(subprocess.check_output(['node', os.path.join(HERE, 'lines.mjs')], text=True, stderr=subprocess.DEVNULL))
    for x in lines:
        out.append((f"{x['id']}.mp3", x['text'], x['kind'], x['l']))
    out.append(('hey-girl.mp3', 'हे!', 'girl', 1))
    out.append(('hey-boy.mp3', 'हे!', 'boy', 1))
    for ln in open(os.path.join(HERE, 'names.txt'), encoding='utf8'):
        if ln.startswith('#') or not ln.strip():
            continue
        for row in ln.strip().split('|'):
            spelt, said = row.split(' ', 1)
            for kind in ('girl', 'boy'):
                for s in spelt.split(','):
                    out.append((f'n/{kind}-{s}.mp3', f'हे {said}!', kind, 1))
    return out


def main():
    every = '--all' in sys.argv
    only = '--only-lines' in sys.argv
    limit = int(sys.argv[sys.argv.index('--limit') + 1]) if '--limit' in sys.argv else 0
    J = jobs()
    if only:
        J = [j for j in J if not j[0].startswith('n/') and not j[0].startswith('hey-')]
    if limit:
        J = J[:limit]
    todo = J if every else [j for j in J if not os.path.exists(os.path.join(OUT, j[0]))]
    print(len(J), 'jobs,', len(todo), 'to make', flush=True)

    def one(j):
        f, text, kind, l = j
        save(synth(text, SPEAK[(kind, l)], LANG[l], PACE[kind]), os.path.join(OUT, f))
        return f

    t0, bad = time.time(), 0
    with ThreadPoolExecutor(max_workers=8) as ex:
        for i, fu in enumerate(as_completed({ex.submit(one, j): j for j in todo})):
            try:
                fu.result()
            except Exception as e:
                bad += 1
                print('FAIL', e, flush=True)
            if i % 50 == 0:
                print(f'{i + 1}/{len(todo)}  {time.time() - t0:.0f}s', flush=True)
    print(len(todo) - bad, 'recordings made,', bad, 'failed, in', round(time.time() - t0), 's')


if __name__ == '__main__':
    main()
