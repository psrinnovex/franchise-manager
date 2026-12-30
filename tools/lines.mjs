// Every line that the characters say aloud, without the name in front: [girl or boy, language 0 to 3, text]. `voices.py` records them, and test/voice.test.mjs checks that none is missing.
import { allWords } from '../app/js/fest-words.js';
import { TIPS } from '../app/js/coach-words.js';
import { TALK } from '../app/js/talk-words.js';
import { NUM, NUMW, FRAGS } from '../app/js/say-words.js';
import { tr } from '../app/js/lang.js';
import { parts, mark } from '../app/js/voice.js';
const { F, T, MORE } = allWords, BOTH = ['tell', 'happy', 'tapgift', 'again', 'once', 'yours', 'tonight', 'wow', 'msghot', 'waiting', 'sent', 'news', 'prize'], OWN = { girl: ['higirl', 'msggirl', 'look', 'woke'], boy: ['hiboy', 'msgboy', 'lookboy', 'wokeboy'] };
export const YEARS = [2027];   // the New Years that are said with their number
export function lines() {
  const out = new Map(), add = (kind, l, s) => { for (const p of parts(s.split('{n}').join('Sri'), l, kind)) if (!/^voice\/n\//.test(p.urls[0])) out.set(mark(`${kind}|${l}|${p.text}`), [kind, l, p.text]); };
  for (const kind of ['girl', 'boy']) for (let l = 0; l < 4; l++) {
    for (const k of [...BOTH, ...OWN[kind]]) for (const y of YEARS) add(kind, l, F[k][l].split('{y}').join(y));
    for (const x of [...T[kind], ...Object.values(MORE[kind]), ...Object.values(TIPS).flat(), ...Object.values(TALK.both).flat(), ...Object.values(TALK[kind]).flat()]) add(kind, l, x[l + 1]); for (const k of ['alyes', 'jnet', 'alblockx']) add(kind, l, tr(l, k));
    // The words of the numbers and the pieces of the answers of the voice chat (say-words.js).
    for (const w of [...NUM[l], ...NUMW[l], ...FRAGS[l]]) add(kind, l, w);
  }
  return [...out].map(([id, [kind, l, text]]) => ({ id, kind, l, text }));
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) console.log(JSON.stringify(lines()));
