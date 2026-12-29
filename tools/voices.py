#!/usr/bin/env python3
"""Records the voices of Chinni and Rocky into app/voice. Nothing is sent anywhere: the speech model runs on this computer.

  pip install onnxruntime phonemizer-fork espeakng-loader numpy scipy     (and ffmpeg)
  curl -LO https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_0.tar.bz2     (Kokoro, Apache 2.0) and unpack it
  python3 tools/voices.py <folder of the model>          only what is missing is recorded; --all does everything again
  --only te records one language again
  --part 1/3 does a third of it, to run three of them at the same time

What is recorded: every line of tools/lines.mjs in four languages (its file name is a number made from the words, see `mark` in voice.js), and "Hey <name>!" for each name of tools/names.txt.
Both voices are Indian ones, with English, Hindi, Kannada and Telugu spoken by the same two. They are played a little faster than recorded, which makes them small and bright: a sweet girl and a cheerful boy."""
import sys, os, json, subprocess, re
import numpy as np, onnxruntime as ort, espeakng_loader
from scipy.signal import resample_poly
from fractions import Fraction
from phonemizer.backend.espeak.wrapper import EspeakWrapper
EspeakWrapper.set_library(espeakng_loader.get_library_path()); EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
from phonemizer import phonemize

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'app', 'voice'); RATE = 24000
# who speaks, how much brighter, and how fast
WHO = {'girl': ({'hf_alpha': .5, 'hf_beta': .5}, 1.24, 1.04), 'boy': ({'hm_omega': .5, 'hm_psi': .5}, 1.30, 1.06)}
LANG = ['en-us', 'hi', 'kn', 'te']; SLOW = {'kn': .9, 'te': .9}   # long words need more time to be clear
# English sounds are written in another way for this model than the dictionary gives them.
EN = [('eɪ', 'A'), ('aɪ', 'I'), ('aʊ', 'W'), ('oʊ', 'O'), ('ɔɪ', 'Y'), ('tʃ', 'ʧ'), ('dʒ', 'ʤ'), ('ɚ', 'əɹ'), ('ɝ', 'ɜɹ'), ('ɐ', 'ə'), ('r', 'ɹ'), ('ː', '')]


class Voice:
    def __init__(self, folder, threads):
        o = ort.SessionOptions(); o.intra_op_num_threads = threads; self.s = ort.InferenceSession(os.path.join(folder, 'model.onnx'), o)
        self.tok = {}
        for ln in open(os.path.join(folder, 'tokens.txt'), encoding='utf8'):
            ln = ln.rstrip('\n'); i = ln.rfind(' '); self.tok[ln[:i]] = int(ln[i + 1:])
        names = self.s.get_modelmeta().custom_metadata_map['speaker_names'].split(','); v = np.fromfile(os.path.join(folder, 'voices.bin'), dtype=np.float32).reshape(len(names), 510, 1, 256)
        self.style = {k: sum(w * v[names.index(n)] for n, w in m.items()) for k, (m, _, _) in WHO.items()}

    def sounds(self, text, lang):
        p = phonemize(text, language=lang, backend='espeak', strip=True, preserve_punctuation=True, with_stress=True, language_switch='remove-flags')
        if lang == 'en-us':
            for a, b in EN: p = p.replace(a, b)
        return p

    def say(self, text, lang, kind):
        _, up, fast = WHO[kind]; fast *= SLOW.get(lang, 1); ids = [self.tok[c] for c in self.sounds(text, lang) if c in self.tok]
        a = self.s.run(None, {'tokens': np.array([[0, *ids, 0]], dtype=np.int64), 'style': self.style[kind][min(len(ids), 509)].astype(np.float32), 'speed': np.array([fast / up], dtype=np.float32)})[0].reshape(-1)
        q = Fraction(1 / up).limit_denominator(60); a = resample_poly(a, q.numerator, q.denominator)
        # without the silence before and after, and all equally loud
        k = RATE // 100; e = np.array([np.sqrt(np.mean(a[i:i + k] ** 2)) for i in range(0, len(a) - k, k)]); on = np.where(e > e.max() * 0.02)[0]; a = a[max(0, on[0] - 2) * k:(on[-1] + 6) * k]
        a = a * (0.13 / np.sqrt(np.mean(a ** 2))); a = np.tanh(a * 1.05); n = min(len(a), k * 2); a[-n:] *= np.linspace(1, 0, n); return a.astype(np.float32)


def save(a, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '32k', '-map_metadata', '-1', path], input=a.tobytes(), check=True)


def jobs():
    for x in json.loads(subprocess.check_output(['node', os.path.join(HERE, 'lines.mjs')])): yield f"{x['id']}.mp3", x['text'], LANG[x['l']], x['kind']
    for k in WHO: yield f'hey-{k}.mp3', 'हे!', 'hi', k
    for ln in open(os.path.join(HERE, 'names.txt'), encoding='utf8'):
        if ln.startswith('#'): continue
        for row in ln.strip().split('|'):
            spelt, said = row.split(' ', 1)
            for k in WHO:
                for s in spelt.split(','): yield f'n/{k}-{s}.mp3', f'हे {said}!', 'hi', k


if __name__ == '__main__':
    arg = [a for a in sys.argv[1:] if not a.startswith('--')]; part = [int(x) for x in arg[1].split('/')] if '--part' in sys.argv else [1, 1]; every = '--all' in sys.argv; only = arg[-1] if '--only' in sys.argv else ''; v = Voice(arg[0], max(1, (os.cpu_count() or 1) // part[1])); todo = {}
    for f, text, lang, kind in jobs(): todo.setdefault((text, lang, kind), []).append(f)
    made = 0
    for i, ((text, lang, kind), files) in enumerate(todo.items()):
        if i % part[1] != part[0] - 1: continue
        if only and lang != only: continue
        files = [f for f in files if every or only or not os.path.exists(os.path.join(OUT, f))]
        if not files: continue
        a = v.say(text, lang, kind)
        for f in files: save(a, os.path.join(OUT, f)); made += 1
    print(made, 'recordings made')
