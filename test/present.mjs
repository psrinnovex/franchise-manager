// A day without a mark is not paid. For checks about something else: a copy of the examples in which everyone with a monthly salary is present on each day from..to that says nothing yet.
import * as C from '../app/js/core.js';
export const present = (D, from, to) => {
  const days = [...D.days];
  for (const s of D.staff) for (const d of C.datesIn({ from, to })) {
    const p = (D.pay || {})[s.id]; if (!p || C.rateOn(p, d).mode === 'daily' || (s.joined && d < s.joined) || (s.left && d > s.left) || C.attendance(D, s.id, d, d).days[d]) continue;
    const i = days.findIndex(x => x.storeId === s.storeId && x.date === d), old = i < 0 ? { id: `${s.storeId}_${d}`, storeId: s.storeId, date: d } : days[i], rec = { ...old, att: { ...old.att, [s.id]: { a: 'P', z: 'P', p: 1 } } }; i < 0 ? days.push(rec) : (days[i] = rec);
  }
  return { ...D, days: days.sort((a, b) => a.date.localeCompare(b.date)) };
};
// The same for the days of one salary month.
export const presentIn = (D, m) => (s => present(D, s.from, s.to))(C.paySpan(D.cfg, m));
