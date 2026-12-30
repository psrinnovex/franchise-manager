// Made-up stores, staff and numbers, shown until real stores are added. Never saved.
import { lettersFields } from './letter.js';
import { STORE, dayReady, addDays, iso, toDate, mergeCfg, DEFAULT_SHIFTS, DEFAULT_CHECKS, monthOf, addMonths, weekStart, daysFrom, payMonth } from './core.js';

export function sample(now) {
  let seed = 7;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const near = (a, b) => a * (1 - b + 2 * b * r());
  const today = iso(now);
  const S = [
    { id: 's1', name: 'Lake Road', orders: 1450, ipp: 110, speed: { Morning: 1.08, Evening: 1.05, Night: 1.04 }, def: 1.8, late: 2.4, loss: 90, n: [7, 8, 3] },
    { id: 's2', name: 'Station Road', orders: 1150, ipp: 110, speed: { Morning: 1.03, Evening: 0.84, Night: 0.99 }, def: 3.1, late: 5.2, loss: 260, n: [6, 7, 3] },
    { id: 's3', name: 'Market Street', orders: 720, ipp: 110, speed: { Morning: 1.0, Evening: 1.01, Night: 0.97 }, def: 2.2, late: 3.3, loss: 150, n: [4, 5, 2] },
  ];
  const first = 'Ravi,Anjali,Imran,Deepa,Suresh,Pooja,Arjun,Meera,Vikram,Lakshmi,Naveen,Farhan,Divya,Kiran,Swathi,Rahul,Asha,Manoj,Sneha,Ganesh,Fatima,Prakash,Revathi,Sameer,Bhavani,Harish,Nisha,Joseph,Kavya,Mahesh'.split(',');
  const last = 'Kumar,Sharma,Khan,Nair,Rao,Das,Singh,Joshi,Reddy,Babu,Patel,Shaik,Naidu,Verma,Gupta,Pillai,Yadav'.split(',');
  let k = 0;
  const name = () => { const n = `${first[k % first.length]} ${last[(k * 5 + Math.floor(k / first.length)) % last.length]}`; k++; return n; };
  const D = { stores: [], staff: [], days: [], pay: {}, money: {}, costs: [], payouts: [], advances: [], warnings: [], licences: [], tasks: [], closed: {}, handled: {}, notices: [], replies: [], letters: {}, feed: {}, policy: null, cfg: mergeCfg({}) };
  const start = daysFrom(today), skill = {};
  for (const s of S) {
    D.stores.push({ id: s.id, name: s.name, active: true, since: start, shifts: DEFAULT_SHIFTS, targets: { orders: s.orders, ipp: s.ipp, ontime: 95, stockLoss: 500, chillerMax: 5, freezerMax: -18 } });
    D.money[s.id] = { perOrder: s.id === 's3' ? 26 : 24, pct: 0, fixed: 0, minimum: s.id === 's3' ? 710000 : 0, lossShare: 100, costs: [{ name: 'Rent', amount: s.id === 's1' ? 165000 : s.id === 's2' ? 140000 : 95000 }, { name: 'Electricity', amount: s.id === 's1' ? 88000 : s.id === 's2' ? 76000 : 52000 }, { name: 'Security', amount: 32000 }, { name: 'Packing and cleaning', amount: 18000 }], man: { r: { packer: { pay: 16500, att: 600 }, putaway: { pay: 16500, att: 600 }, si: { pay: 22500, att: 0 }, other: { pay: 12500, att: 0 } }, leave: false, from: '', hist: [] } };
    DEFAULT_SHIFTS.forEach((sh, i) => {
      const put = (team, amount) => { const id = `p${D.staff.length + 1}`; D.staff.push({ id, name: name(), storeId: s.id, team, shift: sh.name, active: true, joined: start }); D.pay[id] = { mode: 'monthly', amount, pf: true, esi: amount <= 21000 }; skill[id] = 0.9 + r() * 0.2; };
      for (let j = 0; j < s.n[i]; j++) put('packer', 15500 + Math.round(r() * 3) * 500);
      for (let j = 0; j < (i < 2 ? 3 : 2); j++) put('putaway', 15000 + Math.round(r() * 2) * 500);
      put('si', 22000 + i * 500);
      if (i === 0) put('other', 13000);
    });
  }
  const share = { Morning: 0.36, Evening: 0.5, Night: 0.14 };
  for (let date = start; date <= today; date = addDays(date, 1)) for (const s of S) {
    const day = { id: `${s.id}_${date}`, storeId: s.id, date, shifts: {}, att: {}, checks: {} }, W = {}, N = { orders: 0, items: 0, late: 0, cancelled: 0 }, wd = toDate(date).getDay(), busy = wd === 0 || wd === 6 ? 1.12 : 1;
    for (const sh of DEFAULT_SHIFTS) {
      const end = toDate(date); end.setHours(sh.name === 'Morning' ? 15 : sh.name === 'Evening' ? 23 : 31);
      if (end > now) continue;
      const team = D.staff.filter(p => p.storeId === s.id && p.shift === sh.name), ppl = {}, orders = Math.round(near(s.orders * share[sh.name] * busy, 0.05));
      team.forEach((p, i) => {
        const off = (toDate(date).getDate() + i) % 7 === 0;
        const absent = p.id === D.staff.filter(x => x.storeId === 's2' && x.shift === 'Evening' && x.team === 'packer')[2].id && date >= addDays(today, -2);
        ppl[p.id] = { a: off && !absent ? 'O' : absent || r() < 0.03 ? 'A' : r() < 0.02 ? 'H' : 'P' };
      });
      const pk = team.filter(p => p.team === 'packer' && 'PH'.includes(ppl[p.id].a)), tot = pk.reduce((t, p) => t + skill[p.id] * (ppl[p.id].a === 'H' ? 0.5 : 1), 0) || 1;
      const slow = s.speed[sh.name], ipp = near(s.ipp * slow, 0.03);
      let made = 0;
      pk.forEach((p, i) => {
        const half = ppl[p.id].a === 'H' ? 0.5 : 1, o = i === pk.length - 1 ? orders - made : Math.round((orders * skill[p.id] * half) / tot);
        made += o;
        const own = Math.round(ipp * skill[p.id]); W[p.id] = { ipp: own, orders: o }; N.items += Math.round(own * 8 * half);
        if (r() < 0.02) ppl[p.id].ot = 2;
      });
      team.filter(p => p.team === 'putaway' && 'PH'.includes(ppl[p.id].a)).forEach(p => (W[p.id] = { units: Math.round(near(1700 * skill[p.id], 0.08)) }));
      const lateness = s.late * (slow < 0.9 ? 1.5 : 0.8);
      N.orders += orders; N.late += Math.round((orders * near(lateness, 0.35)) / 100); N.cancelled += Math.round((orders * near(0.7, 0.5)) / 100);
      for (const id in ppl) { const a = ppl[id].a; day.att[id] = { a, p: { P: 1, H: 0.5 }[a] || 0, z: { P: 'P', H: 'HD', A: 'A', O: 'WO' }[a], h: a === 'P' ? 9 : a === 'H' ? 4.5 : null, w: null, ...(ppl[id].ot ? { ot: 2 } : {}) }; }
    }
    // The store report of the day: Zepto's two lists and the numbers of the whole store. One is left out, to show the reminder.
    if (dayReady(date, now) && N.orders && !(s.id === 's3' && date === addDays(today, -1))) day.shifts[STORE] = { done: toDate(addDays(date, 1)).setHours(7, 30), people: W, rest: [], n: { orders: N.orders, upo: Math.round((N.items / N.orders) * 100) / 100, rto: Math.round(N.orders * near(0.01, 0.6)), tdef: Math.round(near(s.def, 0.3) * 20) / 100, late: N.late, cancelled: N.cancelled, defLoss: Math.round(near(s.loss, 0.7) / 10) * 10, shrink: 0 - Math.round(near(s.loss * 0.6, 0.7) / 10) * 10, expired: Math.round(near(s.loss * 0.9, 0.7) / 10) * 10, damaged: Math.round(near(s.loss * 0.5, 0.7) / 10) * 10 } };
    const upto = date === today ? (now.getHours() >= 9 ? 9 : 0) : s.id === 's3' && date === addDays(today, -1) ? 8 : 12;
    DEFAULT_CHECKS.slice(0, upto).forEach(c => { day.checks[c.id] = { v: c.id === 'chiller' ? (s.id === 's2' && date === today ? 8 : 3 + Math.round(r() * 2) / 2) : c.id === 'freezer' ? -19 - Math.round(r() * 2) : true, t: toDate(date).setHours(9) }; });
    if (Object.keys(day.shifts).length || Object.keys(day.att).length || upto) D.days.push(day);
  }
  const by = (s, sh, t, i) => D.staff.filter(p => p.storeId === s && p.shift === sh && p.team === t)[i];
  const w = (p, type, ago, note) => D.warnings.push({ id: `w${D.warnings.length + 1}`, staffId: p.id, type, date: addDays(today, -ago), note });
  w(by('s2', 'Evening', 'packer', 4), 'Mobile use', 24, 'On a call at the packing table'); w(by('s2', 'Evening', 'packer', 4), 'Mobile use', 11, 'Watching videos'); w(by('s2', 'Evening', 'packer', 4), 'Mobile use', 2, 'Second time this month');
  w(by('s1', 'Morning', 'putaway', 1), 'Dress code', 6, 'Came in shorts'); w(by('s3', 'Morning', 'packer', 0), 'Smoking or gutka', 9, 'Gutka near the loading door');
  const lic = (s, n, d) => D.licences.push({ id: `l${D.licences.length + 1}`, storeId: s, name: n, expiry: d == null ? '' : addDays(today, d) });
  for (const s of S) { lic(s.id, 'Food licence fee (FSSAI)', s.id === 's2' ? 18 : 210); lic(s.id, 'Trade licence', s.id === 's1' ? 97 : 97); lic(s.id, 'Fire NOC', s.id === 's3' ? 52 : 300); lic(s.id, 'Pest control contract', s.id === 's1' ? 120 : 75); lic(s.id, 'Fire extinguisher refill', 160); lic(s.id, 'Weighing scale check', 240); }
  const lastWeek = addDays(weekStart(today), -7);
  for (const s of S) {
    const od = D.days.filter(d => d.storeId === s.id && d.date >= lastWeek && d.date <= addDays(lastWeek, 6)).reduce((t, d) => t + (d.shifts[STORE] ? d.shifts[STORE].n.orders : 0), 0), due = Math.max(od * D.money[s.id].perOrder, D.money[s.id].minimum * 7 / 31);
    D.payouts.push({ id: `y${s.id}`, storeId: s.id, from: lastWeek, to: addDays(lastWeek, 6), received: Math.round(due * (s.id === 's1' ? 0.955 : 0.995)), deducted: Math.round(due * (s.id === 's1' ? 0 : 0.005)), date: addDays(lastWeek, 8) });
  }
  D.advances.push({ id: 'a1', staffId: by('s1', 'Morning', 'packer', 2).id, month: payMonth(null, today), amount: 3000, date: addDays(today, -8) });
  D.costs.push({ id: 'c1', storeId: 's2', name: 'Chiller repair', amount: 14500, date: `${monthOf(today)}-0${Math.min(9, toDate(today).getDate())}` });
  D.closed[`s1_${addMonths(monthOf(today), -1)}`] = { sample: true }; D.closed[`s2_${addMonths(monthOf(today), -1)}`] = { sample: true }; D.closed[`s3_${addMonths(monthOf(today), -1)}`] = { sample: true };
  const T = now.getTime(), H = 36e5, who = (s, sh, t, i) => by(s, sh, t, i).id, ravi = who('s1', 'Morning', 'packer', 0);
  D.policy = { v: 1, at: T - 40 * 24 * H, changes: {}, added: [] };
  D.staff.forEach((p, i) => { p.phone = `98${String(45000000 + i * 137911).slice(0, 8)}`; p.docs = { aadhaar: true, pan: i % 9 !== 4, photos: true, bank: true, address: i % 2 === 0 }; p.confirmed = i % 11 === 3 ? undefined : start; p.parent = last[i % last.length]; p.address = `${12 + i}, 4th Cross, Sample Nagar, Bengaluru`; if (p.id !== ravi) D.replies.push({ id: `ra${i}`, staffId: p.id, kind: 'rules', ref: 'v1', data: {}, ts: T - (30 - (i % 20)) * 24 * H }); });
  D.stores.forEach(s => (s.letter = { branch: s.name, address: '21, Main Road, Sample Layout', city: 'Bengaluru', pin: '560000' }));
  const lf = (id, ago, ok) => { const p = D.staff.find(x => x.id === id), L = { id: `L-${id}`, own: { ref: `OL/DDK/${String(Object.keys(D.letters).length + 1).padStart(3, '0')}` } }; L.fields = lettersFields(D, p, L.own, addDays(today, -ago)); L.sentAt = T - ago * 24 * H; D.letters[id] = L; if (ok) D.replies.push({ id: `rl${id}`, staffId: id, kind: 'letter', ref: L.id, data: { name: p.name, sign: 'M20 70L45 30L60 78L85 40L110 72L150 52L200 66L270 44' }, ts: L.sentAt + 5 * H }); };
  D.staff.forEach((p, i) => p.id !== ravi && i % 7 !== 5 && lf(p.id, 45, true)); lf(ravi, 0.1, false); lf(who('s2', 'Evening', 'packer', 1), 5, false);
  D.notices.push({ id: 'n1', title: 'Stock count tonight', body: 'We are counting stock tonight at Lake Road. Morning team, please finish putaway before 2 pm.', to: { storeId: 's1' }, urgent: true, ts: T - 2 * H }, { id: 'n2', title: 'Well done, team', body: 'Fewest wrong items this month across all stores. Keep it up.', to: {}, art: 'trophy', ts: T - 26 * H }, { id: 'n3', title: 'New chiller rule', body: 'Close the chiller door each time. Write the temperature at the start of every shift.', to: {}, ts: T - 80 * H });
  D.staff.forEach((p, i) => { if (p.id !== ravi && i % 5) D.replies.push({ id: `rn${i}`, staffId: p.id, kind: 'read', ref: 'n2', data: {}, ts: T - 20 * H }); if (i % 4) D.replies.push({ id: `ro${i}`, staffId: p.id, kind: 'read', ref: 'n3', data: {}, ts: T - 60 * H }); });
  D.replies.push({ id: 'q1', staffId: who('s1', 'Evening', 'packer', 2), kind: 'request', data: { type: 'leave', from: addDays(today, 4), to: addDays(today, 5), text: 'Sister’s wedding in Mysuru' }, ts: T - 3 * H }, { id: 'q2', staffId: who('s3', 'Morning', 'putaway', 0), kind: 'request', data: { type: 'advance', amount: 2000, text: 'Medical bill' }, ts: T - 7 * H }, { id: 'q3', staffId: ravi, kind: 'request', data: { type: 'leave', from: addDays(today, -9), to: addDays(today, -9), text: 'Bank work', paid: true }, status: 'yes', answer: 'Approved. Come early the next day.', answeredAt: T - 10 * 24 * H, ts: T - 11 * 24 * H });
  const lv = D.days.find(d => d.storeId === 's1' && d.date === addDays(today, -9)); if (lv && lv.att[ravi]) { lv.att[ravi] = { a: 'L', p: 0, z: 'L', h: null, w: null }; if (lv.shifts[STORE]) delete lv.shifts[STORE].people[ravi]; }
  D.tasks.push({ id: 't1', storeId: 's2', title: 'Move the top 30 items next to the packing table', due: today, done: false }, { id: 't2', storeId: 's1', title: 'Call the technician for the back door', due: addDays(today, 3), done: false });
  return D;
}
