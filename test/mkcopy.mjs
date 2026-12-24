import { sample } from '../app/js/sample.js'; import fs from 'node:fs';
const D = sample(new Date()); D.feed = {}; fs.writeFileSync('/tmp/copy.json', JSON.stringify(D).replace(/\bs([123])(?=\b|_)/g, 'x$1')); console.log(D.staff.length, D.days.length, fs.statSync('/tmp/copy.json').size);
