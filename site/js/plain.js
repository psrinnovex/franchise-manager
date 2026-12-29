// The plain parts of every money screen, the same in the main owner's app and in that of the other owners:
// one amount with a few words, and one short sum of what comes in, what goes out and what is left. What is behind a line opens with a tap, so the screen itself stays short.
// The words that are given to these come as HTML, so names go through `esc` first.
import { esc, inr, ic } from './ui.js';

// The answer of the screen, first and large: {name: what it is, n: the amount, c: its colour, say: one short sentence}.
export const headline = ({ name, n, v, c = '', say = '' }) => `<div class="mhead"><p>${name}</p>${v ? `<b class="words">${v}</b>` : `<b class="big ${c}">${inr(n)}</b>`}${say ? `<p class="say">${say}</p>` : ''}</div>`;
/* One line of a sum: {l: name, s: a few words under it, n: the amount with its sign, v: other words instead of an amount, c: its colour,
   w: a word under the amount, k and more: the name and the inside of a line that opens, act: the button's own data for a line that goes to another screen}. */
const line = x => {
  const body = `<span>${x.l}${x.s ? `<small>${x.s}</small>` : ''}</span><span class="sv"><b class="${x.c || ''}">${x.v ?? inr(x.n)}</b>${x.w ? `<small>${x.w}</small>` : ''}</span>`;
  return x.more ? `<details class="sl" data-k="${esc(x.k)}"><summary>${body}${ic('fold')}</summary><div class="sin">${x.more}</div></details>` : x.act ? `<button class="sl" ${x.act}>${body}${ic('next')}</button>` : `<div class="sl">${body}</div>`;
};
// The lines, and the total under them: {l, n, c}.
export const sumBox = (L, tot) => `<div class="card sbox">${L.map(line).join('')}${tot ? `<div class="sl tot"><span>${tot.l}</span><b class="${tot.c || ''}">${inr(tot.n)}</b></div>` : ''}</div>`;
// The small lines inside one that is open: [name, a few words or '', amount or words].
export const parts = L => L.map(([l, s, v]) => `<div class="sr"><span>${l}${s ? `<small>${s}</small>` : ''}</span><span>${typeof v === 'number' ? inr(v) : v}</span></div>`).join('');
// Lines that only lead somewhere, or tell one thing, in a card of their own.
export const rowsBox = L => `<div class="card sbox thin">${L.map(line).join('')}</div>`;
// Everything that is good to have but not the answer: closed, with its name.
export const fold = (k, title, body, say = '', open) => (body ? `<details class="acc fld" data-k="${esc(k)}"${open ? ' open' : ''}><summary><span><b>${title}</b>${say ? `<small>${say}</small>` : ''}</span></summary><div class="fin1">${body}</div></details>` : '');
