// The address of a store. It is typed once, in the store's own details, and every other screen and paper reads it from there.
import { storeOf, employer, replyFor } from './core.js';

// The address of a store as one line, or nothing while it is not typed yet.
export const whereIs = (D, storeId) => (((storeOf(D, storeId) || {}).letter || {}).address ? employer(D, storeId).address : '');
const tidy = v => String(v ?? '').replace(/\s*\n+\s*/g, ', ').replace(/\s+/g, ' ').replace(/(?:\s*,)+\s*/g, ', ').replace(/^[\s,]+|[\s,;–-]+$/g, '');
export const pinIn = t => (String(t || '').match(/(?:^|\D)([1-9]\d{2} ?\d{3})(?!\d)/g) || []).map(x => x.replace(/\D/g, '')).pop() || '';
const STATES = 'andhra pradesh|telangana|karnataka|tamil ?nadu|kerala|maharashtra|goa|gujarat|rajasthan|delhi|haryana|punjab|uttar pradesh|uttarakhand|madhya pradesh|chhattisgarh|west bengal|odisha|bihar|jharkhand|assam', SAME = [['bengaluru', 'bangalore'], ['mysuru', 'mysore'], ['mumbai', 'bombay'], ['chennai', 'madras'], ['kolkata', 'calcutta'], ['gurugram', 'gurgaon'], ['kadapa', 'cuddapah']];
// Checks the address typed in the store's details. People paste the whole address. The city and PIN code have boxes of their own, so they are taken off its end and never show twice.
export function cleanPlace(v, name = '') {
  const city = tidy(v.city), pin = String(v.pin ?? '').replace(/\D/g, ''), branch = tidy(v.branch).replace(/\s+branch$/i, '');
  if (!/^[1-9]\d{5}$/.test(pin)) return { error: 'A PIN code has 6 digits.' }; if (!/\p{L}/u.test(city)) return { error: 'Write the city.' };
  const own = city.toLowerCase(), names = (SAME.find(L => L.includes(own)) || [own]).map(x => x.replace(/[^\p{L}\p{N}]/gu, '\\$&')).join('|'), ends = [/[\s,]+india\.?$/i, new RegExp(`[\\s,–-]+(?:pin(?: ?code)?[\\s:–-]*)?${pin.slice(0, 3)} ?${pin.slice(3)}\\.?$`, 'i'), new RegExp(`[\\s,]+(?:${names})(?:[\\s,]+(?:${STATES}))?\\.?$`, 'iu')];
  let address = tidy(v.address); for (let was = ''; was !== address;) { was = address; for (const e of ends) { const x = tidy(address.replace(e, '')); if (x && !/\b(near|opp|opposite|to|of|in|at|off|behind)\.?$/i.test(x)) address = x; } }
  if (address.length < 6 || !/\p{L}/u.test(address)) return { error: 'Write the full store address: building, street and area.' }; if (address.length > 220) return { error: 'The store address is too long. Leave out what is not needed.' };
  return { place: { address, city, pin, branch: branch && branch.toLowerCase() !== String(name).trim().toLowerCase() ? branch : '' } };
}
// Letters that are sent but not accepted, and still show another address. An accepted letter is never changed.
export const oldAddress = (D, st) => { const l = st.letter || {}; return D.staff.filter(s => { const L = s.storeId === st.id && s.active !== false && (D.letters || {})[s.id], f = L && L.sentAt && L.fields; return !!f && !replyFor(D, s.id, 'letter', L.id) && (f.branchAddress !== l.address || f.city !== l.city || f.pin !== l.pin); }); };
