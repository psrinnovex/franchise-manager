// The two New Year bonuses of Zepto for 31 December 2026, as on its posters (art/ny27-night.webp, art/ny27-slot.webp). Zepto pays them directly to the person, not through the franchise.
// night: work after 9 PM. slot: FT Flex slots, outbound, between 9 PM and 4 AM. The words are in fest-words.js: a line with the letter of the row, and what one has to do for it.
export const ZNY = {
  y: 2027, from: Date.parse('2026-12-31T21:00:00+05:30'), to: Date.parse('2027-01-01T04:00:00+05:30'), until: '2027-01-12',
  night: { rows: [{ w: 'nt', a: 200 }], say: ['nt1', 'nt2', 'nt3'], poster: 'ny27-night', cities: ['bengaluru', 'delhi', 'kolkata', 'gurugram', 'noida', 'lucknow', 'ahmedabad', 'ghaziabad', 'jaipur', 'sas nagar'] },
  slot: { rows: [{ w: 's3', a: 300 }, { w: 's5', a: 700 }], say: ['st1', 'st2', 'st3', 'st4'], poster: 'ny27-slot', cities: ['bengaluru', 'mumbai', 'hyderabad', 'chennai', 'delhi', 'pune', 'kolkata', 'gurugram', 'noida', 'lucknow', 'ahmedabad', 'ghaziabad', 'jaipur', 'sas nagar', 'kochi'] },
};
export const KINDS = ['night', 'slot'], kindOf = w => KINDS.find(k => ZNY[k].rows.some(r => r.w === w)) || '';
const ALSO = { bangalore: 'bengaluru', bombay: 'mumbai', madras: 'chennai', calcutta: 'kolkata', gurgaon: 'gurugram', 'new delhi': 'delhi', mohali: 'sas nagar', cochin: 'kochi' };
// Does the bonus run in this city? A store without a city counts: the owner is asked to look at the poster.
export const inCity = (k, city) => { const c = String(city || '').toLowerCase().replace(/[^a-z ]/g, '').trim(); return !c || ZNY[k].cities.includes(ALSO[c] || c); };
// How far the night is: ['ind', {d, h}] until it begins, ['live'] while it runs, ['done'] afterwards. Nothing for a bonus without Zepto's lines.
export function nightNow(rows, at = Date.now()) {
  if (!rows.some(r => kindOf(r.w))) return null; if (at >= ZNY.to) return rows.some(r => r.w === 'nt') ? ['done', {}] : null; if (at >= ZNY.from) return ['live', {}];
  const m = Math.ceil((ZNY.from - at) / 6e4), h = Math.ceil(m / 60); return m < 60 ? ['inm', { m }] : h > 48 && h % 24 ? ['ind', { d: Math.floor(h / 24), h: h % 24 }] : ['inh', { h }];
}
