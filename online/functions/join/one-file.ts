// Made by make.sh from index.ts, handler.js and app/js/core.js. Change those, not this file.
var __defProp = Object.defineProperty;
var __export = (target, all2) => {
  for (var name in all2)
    __defProp(target, name, { get: all2[name], enumerable: true });
};

// index.ts
import { createClient } from "npm:@supabase/supabase-js@2.121.0";

// core-part.js
var core_part_exports = {};
__export(core_part_exports, {
  addDays: () => addDays,
  addMonths: () => addMonths,
  buildFeeds: () => buildFeeds,
  checkSheet: () => checkSheet,
  cleanCheck: () => cleanCheck,
  cleanReport: () => cleanReport,
  iso: () => iso,
  mergeCfg: () => mergeCfg,
  monthOf: () => monthOf,
  reportDays: () => reportDays,
  shiftSheet: () => shiftSheet,
  shiftsOf: () => shiftsOf,
  weekStart: () => weekStart
});

// ../../../app/js/core.js
var TEAMS = ["packer", "putaway", "si", "other"];
var RANKED = ["packer", "putaway", "si"];
var TEAM_ONE = { packer: "Packer", putaway: "Putaway", si: "Shift incharge", other: "Other" };
var MARKS = { P: "Present", H: "Half day", A: "Absent", L: "Paid leave", O: "Weekly off" };
var DEFAULT_SHIFTS = [
  { name: "Morning", start: "06:00", end: "15:00" },
  { name: "Evening", start: "14:00", end: "23:00" },
  { name: "Night", start: "22:00", end: "07:00" }
];
var DEFAULT_TARGETS = { orders: 0, ipp: 100, ontime: 95, defects: 3, stockLoss: 500, chillerMax: 5, freezerMax: -18 };
var DEFAULT_CHECKS = [
  { id: "floor", name: "Floor clean and dry, aisles clear" },
  { id: "pests", name: "No pests or droppings seen" },
  { id: "chiller", name: "Chiller temperature", unit: "°C" },
  { id: "freezer", name: "Freezer temperature", unit: "°C" },
  { id: "expiry", name: "Expired and near-expiry stock removed" },
  { id: "damaged", name: "Damaged and leaking items kept apart" },
  { id: "wash", name: "Hand wash has water and soap" },
  { id: "dress", name: "Everyone in proper shirt and pants" },
  { id: "phones", name: "Mobiles used for work only" },
  { id: "exits", name: "Fire exits open, extinguishers in place" },
  { id: "cctv", name: "CCTV recording" },
  { id: "waste", name: "Waste taken out" }
];
var DEFAULT_CFG = {
  // Weekly incentives. `ladder` is 1st, 2nd, 3rd and so on. A shift with packers but no putaway people has more packer winners (`alone`).
  // One shift incharge, the best of all shifts, wins `si`. A store can set its own amounts for any shift and team.
  prize: { ladder: [500, 400, 300, 200, 100], top: 3, alone: 5, si: [600] },
  minScore: 70,
  weekShifts: 3,
  rankBy: "shift",
  proof: true,
  // a photo or file is needed with every report from an incharge or manager
  // One day is the base salary ÷ 30, and weekly offs are paid. The salary includes an attendance bonus, not earned in a month with an absence.
  divisor: 30,
  attBonus: 1e3,
  otTimes: 2,
  pfCeiling: 25e3,
  pfEmp: 12,
  pfEr: 13,
  esiCeiling: 21e3,
  esiEmp: 0.75,
  esiEr: 3.25,
  ptOn: true,
  ptFrom: 25e3,
  ptAmt: 200,
  ptFeb: 300,
  payDay: 7,
  absentDays: 3,
  casual: 12,
  warnLimit: 3,
  checks: null,
  rules: {
    report: { on: true, v: 3 },
    ipp: { on: true, v: 2 },
    ontime: { on: true },
    defects: { on: true },
    stock: { on: true },
    absent: { on: true, v: 2 },
    short: { on: true, v: 80 },
    drop: { on: true, v: 15 },
    warnings: { on: true },
    checklist: { on: true },
    temp: { on: true },
    licence: { on: true, v: 60 },
    loss: { on: true },
    payout: { on: true, v: 1 },
    salary: { on: true },
    winners: { on: true },
    tasks: { on: true },
    requests: { on: true },
    letters: { on: true, v: 3 },
    rulesok: { on: true, v: 3 },
    probation: { on: true, v: 10 },
    payday: { on: true },
    docs: { on: true, v: 7 },
    awol: { on: true },
    sent: { on: true },
    nopay: { on: true },
    bank: { on: true },
    ids: { on: true, v: 7 }
  }
};
function mergeCfg(c) {
  const out = { ...DEFAULT_CFG, ...c || {} };
  out.rules = {};
  for (const k in DEFAULT_CFG.rules) out.rules[k] = { ...DEFAULT_CFG.rules[k], ...c && c.rules && c.rules[k] || {} };
  out.prize = { ...DEFAULT_CFG.prize, ...c && c.prize || {} };
  return out;
}
var num = (v) => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/[,₹\s]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
var has = (v) => v === true || v !== void 0 && v !== null && v !== "" && Number.isFinite(typeof v === "number" ? v : parseFloat(String(v).replace(/[,₹\s]/g, "")));
var clamp = (x, a, b) => Math.max(a, Math.min(b, x));
var sum = (a) => a.reduce((s, x) => s + num(x), 0);
var pad = (n) => String(n).padStart(2, "0");
var iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
var toDate = (s) => {
  const [y, m, d] = String(s).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
var addDays = (s, n) => {
  const d = toDate(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
var monthOf = (s) => String(s || "").slice(0, 7);
var daysIn = (m) => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(y, mo, 0).getDate();
};
var addMonths = (m, n) => {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(y, mo - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
var weekStart = (s) => {
  const d = toDate(s);
  d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  return iso(d);
};
var diffDays = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
var storeOf = (D, id) => D.stores.find((s) => s.id === id);
var staffOf = (D, id) => D.staff.find((s) => s.id === id);
var targets = (st) => ({ ...DEFAULT_TARGETS, ...st && st.targets || {} });
var shiftsOf = (st) => st && st.shifts && st.shifts.length ? st.shifts : DEFAULT_SHIFTS;
var mins = (t) => {
  const [h, m] = String(t || "0:0").split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};
var shiftHours = (sh) => {
  let d = mins(sh.end) - mins(sh.start);
  if (d <= 0) d += 1440;
  return Math.round(d / 6) / 10;
};
var people = (sh) => Object.entries(sh && sh.people || {}).filter(([, m]) => m);
var worked = (m) => m.a === "P" || m.a === "H";
function hoursOf(m, st, shiftName) {
  if (has(m.hrs)) return num(m.hrs);
  const sh = shiftsOf(st).find((s) => s.name === shiftName);
  const span = sh ? shiftHours(sh) : 9, h = span > 6 ? span - (has(st.breakHrs) ? num(st.breakHrs) : 1) : span;
  return m.a === "H" ? h / 2 : h;
}
var spanOf = (st, name) => {
  const sh = shiftsOf(st).find((x) => x.name === name);
  if (!sh) return null;
  const a = mins(sh.start);
  let b = mins(sh.end);
  if (b <= a) b += 1440;
  return [a, b];
};
function splitOf(st, name) {
  const r = spanOf(st, name);
  if (!r || !st.closes) return null;
  let c = mins(st.closes);
  if (c <= r[0]) c += 1440;
  return c < r[1] ? (c - r[0]) / (r[1] - r[0]) : null;
}
var bothJobs = (st, name) => {
  const r = spanOf(st, name);
  return !!r && (splitOf(st, name) != null || r[1] > 1440);
};
var packHours = (m, st, name) => hoursOf(m, st, name) * (splitOf(st, name) ?? 1);
var ippOf = (m, st, shiftName) => {
  const h = packHours(m, st, shiftName);
  return has(m.items) && h > 0 ? num(m.items) / h : null;
};
function totals(D, st, name, sh) {
  if (!sh) return null;
  const pk = people(sh).filter(([id, m]) => worked(m) && (staffOf(D, id) || {}).team === "packer");
  const add = (k) => {
    const f = pk.filter(([, m]) => has(m[k]));
    return f.length ? sum(f.map(([, m]) => m[k])) : null;
  };
  const pick2 = (k) => has(sh[k]) ? num(sh[k]) : null;
  const items = pick2("items") ?? add("items"), orders = pick2("orders") ?? add("orders"), defects = pick2("defects") ?? add("defects");
  const withItems = pk.filter(([, m]) => has(m.items));
  const hrs = sum((withItems.length ? withItems : pk).map(([, m]) => packHours(m, st, name)));
  const all2 = people(sh).filter(([, m]) => m.a && m.a !== "O" && m.a !== "L");
  const here = sum(all2.map(([, m]) => m.a === "P" ? 1 : m.a === "H" ? 0.5 : 0));
  const late = pick2("late");
  const ippItems = withItems.length ? add("items") : items;
  return {
    items,
    orders,
    defects,
    late,
    hrs,
    ipp: ippItems != null && hrs > 0 ? ippItems / hrs : null,
    ontime: orders > 0 && late != null ? clamp(100 - late / orders * 100, 0, 100) : null,
    per1000: items > 0 && defects != null ? defects / items * 1e3 : null,
    mismatch: has(sh.stockCounted) && num(sh.stockCounted) > 0 && has(sh.stockWrong) ? num(sh.stockWrong) / num(sh.stockCounted) * 100 : null,
    cancelled: num(sh.cancelled),
    sales: num(sh.sales),
    stockLoss: num(sh.stockLoss),
    penalty: num(sh.penalty),
    rostered: all2.length,
    here,
    attendance: all2.length ? here / all2.length * 100 : null
  };
}
function health(st, t) {
  if (!t) return null;
  const g = targets(st), parts = [];
  if (t.ontime != null) parts.push([30, clamp(1 - (g.ontime - t.ontime) / 10, 0, 1)]);
  if (t.per1000 != null) parts.push([30, t.per1000 <= g.defects ? 1 : clamp(1 - (t.per1000 / Math.max(g.defects, 0.1) - 1), 0, 1)]);
  if (t.ipp != null && g.ipp > 0) parts.push([25, t.ipp >= g.ipp ? 1 : clamp(1 - (1 - t.ipp / g.ipp) * 3, 0, 1)]);
  if (t.attendance != null) parts.push([15, clamp(1 - (100 - t.attendance) / 40, 0, 1)]);
  if (!parts.length) return null;
  const w = sum(parts.map((p) => p[0]));
  return parts.reduce((s, [a, b]) => s + a * b, 0) / w * 100;
}
function scoreShift(D, st, name, sh) {
  const t = totals(D, st, name, sh), by = { packer: [], putaway: [], si: [] }, both = bothJobs(st, name), split = splitOf(st, name);
  for (const [id, m] of people(sh)) {
    const s = staffOf(D, id);
    if (!s || !by[s.team] || !worked(m)) continue;
    by[s.team].push([id, m, s.team]);
    if (both && s.team === "packer" && num(m.units) > 0) by.putaway.push([id, m, "packer"]);
  }
  const out = {};
  const put = (id, role, parts, defRate, m) => {
    const max = sum(parts.map((p) => p.max));
    (out[id] ??= { roles: {}, breach: !!m.breach }).roles[role] = { total: max ? sum(parts.map((p) => p.val)) / max * 100 : 0, parts, defRate };
  };
  const pk = by.packer.filter(([, m]) => has(m.items) && num(m.items) > 0);
  const maxIpp = Math.max(0, ...pk.map(([, m]) => ippOf(m, st, name) || 0)), maxOrd = Math.max(0, ...pk.map(([, m]) => num(m.orders)));
  for (const [id, m] of pk) {
    const r = num(m.defects) / num(m.items) * 1e3;
    const parts = [{ k: "Low defects", val: clamp(40 - 5 * r, 0, 40), max: 40 }, { k: "IPP speed", val: maxIpp ? ippOf(m, st, name) / maxIpp * 30 : 0, max: 30 }];
    if (maxOrd > 0) parts.push({ k: "Orders packed", val: num(m.orders) / maxOrd * 30, max: 30 });
    put(id, "packer", parts, r, m);
  }
  const pa = by.putaway.filter(([, m]) => has(m.units) && num(m.units) > 0), speed = split != null && pa.some((x) => x[2] === "packer");
  const did = ([, m, team]) => {
    const h = speed ? hoursOf(m, st, name) * (team === "packer" ? 1 - split : 1) : 1;
    return h > 0 ? num(m.units) / h : 0;
  };
  const maxU = Math.max(0, ...pa.map(did));
  for (const x of pa) {
    const [id, m] = x, r = num(m.binErrors) / num(m.units) * 1e3;
    put(id, "putaway", [{ k: "Right bin", val: clamp(40 - 5 * r, 0, 40), max: 40 }, { k: "Putaway on time", val: clamp(30 - num(m.latePct), 0, 30), max: 30 }, { k: "Units put away", val: maxU ? did(x) / maxU * 30 : 0, max: 30 }], r, m);
  }
  for (const [id, m] of by.si) {
    const parts = [];
    if (t.per1000 != null) parts.push({ k: "Low shift defects", val: clamp(40 - 5 * t.per1000, 0, 40), max: 40 });
    if (t.ontime != null) parts.push({ k: "Orders on time", val: clamp(30 - 3 * (100 - t.ontime), 0, 30), max: 30 });
    if (t.mismatch != null) parts.push({ k: "Stock match", val: clamp(30 - 3 * t.mismatch, 0, 30), max: 30 });
    if (parts.length) put(id, "si", parts, t.per1000 || 0, m);
  }
  for (const id in out) {
    const { packer: a, putaway: b, si } = out[id].roles, w = split ?? 0.5, main = a || b || si;
    out[id].total = a && b ? a.total * w + b.total * (1 - w) : main.total;
    out[id].parts = main.parts;
    out[id].defRate = main.defRate;
  }
  return out;
}
var daysFor = (D, storeId, from, to) => D.days.filter((d) => (!storeId || d.storeId === storeId) && d.date >= from && d.date <= to);
function eachShift(D, storeId, from, to) {
  const out = [];
  for (const d of daysFor(D, storeId, from, to)) {
    const st = storeOf(D, d.storeId);
    if (!st) continue;
    const order = shiftsOf(st).map((s) => s.name);
    for (const name of Object.keys(d.shifts || {})) if (d.shifts[name]) out.push({ st, date: d.date, name, sh: d.shifts[name], i: order.indexOf(name) });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.i - b.i);
}
function prizesFor(D, st, shift, team) {
  const z = D.cfg.prize, own = (st && st.prizes || {})[team === "si" ? "si" : `${shift}|${team}`];
  if (Array.isArray(own)) return own.map(num).filter((x) => x > 0);
  if (team === "si") return z.si.map(num);
  const alone = team === "packer" && cfgShift(D) && !D.staff.some((s) => s.storeId === st.id && s.active !== false && s.team === "putaway" && (!s.shift || s.shift === shift));
  return z.ladder.slice(0, alone ? num(z.alone) : num(z.top)).map(num);
}
var cfgShift = (D) => D.cfg.rankBy === "shift";
function rank(D, { storeId, from, to, today }) {
  const cfg = D.cfg, per = {};
  for (const { st, name, sh } of eachShift(D, storeId, from, to)) {
    const sc = scoreShift(D, st, name, sh);
    for (const id in sc) for (const role in sc[id].roles) {
      const x = sc[id].roles[role], s = staffOf(D, id), shift = role === "si" ? "All shifts" : !cfgShift(D) ? "All shifts" : role !== s.team ? name : s.shift || "Any shift";
      const p = per[`${id}|${role}|${shift}`] ??= { id, s, role, shift, sum: 0, n: 0, def: 0, breach: false, parts: {} };
      p.sum += x.total;
      p.n++;
      p.def += x.defRate;
      if (sc[id].breach) p.breach = true;
      for (const y of x.parts) {
        const q = p.parts[y.k] ??= { val: 0, max: 0 };
        q.val += y.val;
        q.max += y.max;
      }
    }
  }
  const gone = clamp(diffDays(from, today && today < to ? today : to) + 1, 0, 7), need = Math.max(1, Math.ceil(num(cfg.weekShifts) * (gone / 7)));
  const groups = {};
  for (const p of Object.values(per)) {
    const g = groups[`${p.s.storeId}|${p.shift}|${p.role}`] ??= { storeId: p.s.storeId, shift: p.shift, team: p.role, rows: [] }, avg = p.sum / p.n;
    const why = p.breach ? "Safety breach or false scan" : p.n < need ? `Needs ${need - p.n} more shift${need - p.n > 1 ? "s" : ""}` : avg < cfg.minScore ? `Needs ${cfg.minScore} points` : "";
    g.rows.push({ id: p.id, name: p.s.name, own: p.s.team === p.role, avg, shifts: p.n, def: p.def / p.n, breach: p.breach, why, parts: p.parts, amount: 0, wins: false });
  }
  const list = Object.values(groups), skip = /* @__PURE__ */ new Set();
  for (const g of list) {
    g.prizes = prizesFor(D, storeOf(D, g.storeId), g.shift, g.team);
    g.rows.sort((a, b) => !!a.why - !!b.why || b.avg - a.avg || a.def - b.def || a.name.localeCompare(b.name));
    g.rows.forEach((r, i) => {
      r.rank = i + 1;
    });
  }
  for (let again = true; again; ) {
    again = false;
    const won = {};
    for (const g of list) {
      let i = 0;
      for (const r of g.rows) {
        r.wins = false;
        r.amount = 0;
        r.other = skip.has(`${g.shift}|${g.team}|${r.id}`);
        if (!r.why && !r.other && i < g.prizes.length) {
          r.wins = true;
          r.place = ++i;
          r.amount = g.prizes[i - 1];
          (won[r.id] ??= []).push([g, r]);
        }
      }
    }
    for (const w of Object.values(won)) if (w.length > 1) {
      w.sort((a, b) => b[1].amount - a[1].amount || b[1].own - a[1].own);
      for (const [g, r] of w.slice(1)) skip.add(`${g.shift}|${g.team}|${r.id}`);
      again = true;
      break;
    }
  }
  return list.sort((a, b) => TEAMS.indexOf(a.team) - TEAMS.indexOf(b.team) || a.storeId.localeCompare(b.storeId) || shiftNo(D, a) - shiftNo(D, b) || a.shift.localeCompare(b.shift));
}
function weekWins(D, storeId, week, today) {
  const fixed = (D.wins || {})[`${storeId}_${week}`];
  if (fixed && fixed.rows) return { rows: fixed.rows, fixed };
  return { fixed: null, rows: rank(D, { storeId, from: week, to: addDays(week, 6), today }).flatMap((g) => g.rows.filter((r) => r.wins && r.amount).map((r) => ({ id: r.id, name: r.name, team: g.team, shift: g.shift, place: r.place, avg: Math.round(r.avg * 10) / 10, amount: r.amount }))) };
}
var weeksOf = (month) => {
  const last = `${month}-${pad(daysIn(month))}`, out = [];
  for (let w = weekStart(`${month}-01`); addDays(w, 6) <= last; w = addDays(w, 7)) out.push(w);
  return out;
};
function incentives(D, storeId, month, asOf) {
  const out = {};
  for (const w of weeksOf(month)) {
    if (asOf && addDays(w, 6) >= asOf) continue;
    const { rows, fixed } = weekWins(D, storeId, w, asOf || addDays(w, 6));
    for (const r of rows) {
      const p = out[r.id] ??= { sum: 0, paid: 0, list: [] }, paid = !!(fixed && (fixed.paid || {})[r.id]);
      p.sum += num(r.amount);
      if (paid) p.paid += num(r.amount);
      p.list.push([w, num(r.amount), paid ? 1 : 0]);
    }
  }
  return out;
}
var shiftNo = (D, x) => {
  const i = shiftsOf(storeOf(D, x.storeId)).findIndex((s) => s.name === x.shift);
  return i < 0 ? 99 : i;
};
var monthRange = (m, today) => ({ from: `${m}-01`, to: `${m}-${pad(daysIn(m))}`, today });
function attendance(D, staffId, from, to) {
  const c = { P: 0, H: 0, A: 0, L: 0, O: 0, ot: 0, marked: 0, days: {} };
  for (const d of daysFor(D, null, from, to)) for (const sh of Object.values(d.shifts || {})) {
    const m = sh && sh.people && sh.people[staffId];
    if (!m || !m.a) continue;
    if (c.days[d.date] === void 0 || worked(m)) c.days[d.date] = m.a;
    c.ot += num(m.ot);
    if (c[m.a] !== void 0) c[m.a]++;
    c.marked++;
  }
  return c;
}
var RATE = ["mode", "amount", "att", "ot", "extra", "extraName", "less", "lessName"];
var rate = (p, from) => ({ from: from || "", ...Object.fromEntries(RATE.map((k) => [k, p[k] ?? (k === "mode" ? "monthly" : k.endsWith("Name") ? "" : null)])) });
var attOf = (cfg, r) => r.mode === "daily" || !num(r.amount) ? 0 : Math.min(num(r.amount), has(r.att) ? num(r.att) : num(cfg.attBonus));
var ratesOf = (p) => [...p && p.hist || [], rate(p || {}, p && p.from || "")].sort((a, b) => a.from.localeCompare(b.from));
var rateOn = (p, date) => ratesOf(p).filter((r) => r.from <= date).pop() || ratesOf(p)[0];
function payrollRow(D, s, month, asOf, inc, since) {
  const incentive = inc ? inc.sum : 0, incPaid = inc ? inc.paid : 0, cfg = D.cfg, dim = daysIn(month), first = since && since > `${month}-01` ? since : `${month}-01`, last = `${month}-${pad(dim)}`;
  const end = [last, asOf || last, s.left || last].sort()[0], start = s.joined && s.joined > first ? s.joined : first;
  const p = D.pay[s.id] || {}, at = attendance(D, s.id, start, end), days = end < start ? 0 : diffDays(start, end) + 1;
  const parts = !days ? [] : ratesOf(p).map((r, i, a) => ({ r, from: r.from > start ? r.from : start, to: a[i + 1] && a[i + 1].from <= end ? addDays(a[i + 1].from, -1) : end })).filter((x) => x.from <= x.to);
  const now = parts.length ? parts[parts.length - 1].r : rateOn(p, last), amt = num(now.amount), div = cfg.divisor === "month" ? dim : num(cfg.divisor) || dim;
  const share = days >= dim ? 1 : Math.min(1, days / div), missed = at.A > 0;
  let base = 0, cut = 0, ot = 0, extra = 0, less = 0, att = 0, attLost = 0;
  for (const { r, from, to } of parts) {
    const x = parts.length > 1 ? attendance(D, s.id, from, to) : at, f = share * (diffDays(from, to) + 1) / days, a = num(r.amount);
    let hourly;
    if (r.mode === "daily") {
      base += a * (x.P + x.H * 0.5 + x.L);
      hourly = a / 8;
    } else {
      const bonus2 = attOf(cfg, r), b = a - bonus2, c = Math.min(b / div * (x.A + x.H * 0.5), b * f);
      cut += c;
      base += b * f - c;
      if (missed) attLost += bonus2 * f;
      else att += bonus2 * f;
      hourly = a / 26 / 8;
    }
    ot += x.ot * (num(r.ot) > 0 ? num(r.ot) : hourly * num(cfg.otTimes));
    extra += num(r.extra) * f;
    less += num(r.less) * f;
  }
  const once = D.advances.filter((a) => a.staffId === s.id && a.month === month), of = (k) => sum(once.filter((a) => (a.kind || "advance") === k).map((a) => a.amount));
  const advance = of("advance"), bonus = of("bonus"), fine = of("cut");
  extra = Math.round(extra);
  less = Math.round(less);
  att = Math.round(att);
  const gross = base + att + ot + incentive + extra + bonus;
  const pfWage = Math.min(base, num(cfg.pfCeiling));
  const pf = p.pf ? Math.round(pfWage * cfg.pfEmp / 100) : 0, pfEr = p.pf ? Math.round(pfWage * cfg.pfEr / 100) : 0;
  const esiOn = p.esi && (now.mode === "daily" ? amt * 26 : amt) + num(now.extra) <= num(cfg.esiCeiling);
  const esi = esiOn ? Math.ceil(gross * cfg.esiEmp / 100 - 1e-9) : 0, esiEr = esiOn ? Math.ceil(gross * cfg.esiEr / 100 - 1e-9) : 0;
  const pt = cfg.ptOn && gross >= num(cfg.ptFrom) ? num(month.endsWith("-02") ? cfg.ptFeb : cfg.ptAmt) : 0;
  return {
    id: s.id,
    name: s.name,
    team: s.team,
    shift: s.shift || "",
    mode: now.mode || "monthly",
    rate: amt,
    at: { P: at.P, H: at.H, A: at.A, L: at.L, O: at.O, ot: at.ot },
    unmarked: Math.max(0, days - Object.keys(at.days).length),
    base: Math.round(base),
    cut: Math.round(cut),
    att,
    attLost: Math.round(attLost),
    day: now.mode === "daily" ? amt : Math.round((amt - attOf(cfg, now)) / div * 100) / 100,
    ot: Math.round(ot),
    incentive,
    incPaid,
    ...inc && inc.list.length ? { weeks: inc.list } : {},
    extra,
    extraName: now.extraName || "",
    bonus,
    less,
    lessName: now.lessName || "",
    fine,
    notes: once.filter((a) => a.kind && a.kind !== "advance" && a.note).map((a) => a.note).join(", "),
    gross: Math.round(gross),
    pf,
    esi,
    pt,
    advance,
    ...parts.length > 1 ? { rates: parts.map((x) => [x.from, num(x.r.amount), x.r.mode]) } : {},
    net: Math.round(gross) - pf - esi - pt - advance - less - fine - incPaid,
    cost: Math.round(gross) + pfEr + esiEr - less - fine,
    er: pfEr + esiEr,
    noPay: !amt
  };
}
function payroll(D, storeId, month, asOf, since) {
  const { from, to } = monthRange(month), inc = incentives(D, storeId, month, asOf);
  const rows = D.staff.filter((s) => s.storeId === storeId && (!s.joined || s.joined <= to) && (!s.left || s.left >= from) && (s.active !== false || s.left)).map((s) => payrollRow(D, s, month, asOf, inc[s.id], since)).sort((a, b) => TEAMS.indexOf(a.team) - TEAMS.indexOf(b.team) || a.name.localeCompare(b.name));
  const T = (k) => sum(rows.map((r) => r[k]));
  return { rows, base: T("base"), cut: T("cut"), att: T("att"), attLost: T("attLost"), extra: T("extra"), bonus: T("bonus"), less: T("less"), fine: T("fine"), ot: T("ot"), incentive: T("incentive"), incPaid: T("incPaid"), gross: T("gross"), net: T("net"), cost: T("cost"), pf: T("pf"), esi: T("esi"), pt: T("pt"), er: T("er"), advance: T("advance") };
}
var reportDays = (today) => [today, addDays(today, -1), addDays(today, -2)];
function shiftSheet(D, st, person, date, name, now) {
  const names = person.shift && shiftsOf(st).some((x) => x.name === person.shift) ? [person.shift] : shiftsOf(st).map((x) => x.name), shift = names.includes(name) ? name : names[0];
  const day = D.days.find((d) => d.storeId === st.id && d.date === date), sh = (day && day.shifts || {})[shift], done = !!(sh && sh.done), mine = !done || sh.by && sh.by.k === "s" && !sh.ok, all2 = D.staff.filter((s) => s.storeId === st.id && s.active !== false);
  const row = (s) => ({ id: s.id, name: s.name, team: s.team, shift: s.shift || "", ...s.code ? { code: s.code } : {} }), old = Object.fromEntries(people(sh));
  const on = all2.filter((s) => old[s.id] || !done && (!s.shift || s.shift === shift));
  return JSON.parse(JSON.stringify({
    store: st.name,
    shifts: names,
    shift,
    date,
    days: reportDays(iso(now)),
    begun: shiftBegun(st, shift, date, now),
    both: bothJobs(st, shift),
    st: { shifts: shiftsOf(st), closes: st.closes || "", breakHrs: st.breakHrs, targets: { ipp: targets(st).ipp } },
    done,
    locked: !mine,
    by: sh && sh.by || null,
    at: sh && sh.done || 0,
    sales: num((D.money[st.id] || {}).pct) > 0,
    ok: sh && sh.ok || 0,
    proof: (day && day.proof || {})[shift] || [],
    needProof: D.cfg.proof !== false,
    sent: reportDays(iso(now)).map((d) => {
      const x = ((D.days.find((y) => y.storeId === st.id && y.date === d) || {}).shifts || {})[shift] || {};
      return [d, x.done || 0, x.ok ? 1 : 0];
    }),
    people: on.map((s) => ({ ...row(s), m: old[s.id] ? Object.fromEntries(Object.entries(old[s.id]).filter(([k]) => k !== "breach")) : { a: firstMark(D, s, date) } })),
    others: all2.filter((s) => !on.includes(s)).map(row),
    totals: Object.fromEntries(FORM.map((k) => [k, sh && has(sh[k]) ? sh[k] : null]))
  }));
}
function checkSheet(D, st, date) {
  const rec = (D.days.find((d) => d.storeId === st.id && d.date === date) || {}).checks || {}, g = targets(st);
  return { date, proof: ((D.days.find((d) => d.storeId === st.id && d.date === date) || {}).proof || {}).checks || [], items: (D.cfg.checks || DEFAULT_CHECKS).map((c) => ({ id: c.id, name: c.name, ...c.unit ? { unit: c.unit, max: c.id === "chiller" ? g.chillerMax : c.id === "freezer" ? g.freezerMax : null } : {}, v: rec[c.id] && has(rec[c.id].v) ? rec[c.id].v : null, t: (rec[c.id] || {}).t || 0, who: (rec[c.id] || {}).who || "" })) };
}
function cleanCheck(D, b, today) {
  const c = (D.cfg.checks || DEFAULT_CHECKS).find((c2) => c2.id === b.item);
  if (!c || ![today, addDays(today, -1)].includes(b.date)) return { error: "shift" };
  if (c.unit) return b.v === null || typeof b.v === "number" && b.v > -60 && b.v < 60 ? { v: b.v } : { error: "number" };
  return { v: b.v === true ? true : null };
}
var FORM = ["orders", "items", "late", "defects", "cancelled", "stockCounted", "stockWrong", "stockLoss", "penalty", "sales"];
var shiftBegun = (st, name, date, now) => {
  const x = shiftsOf(st).find((s) => s.name === name), d = toDate(date);
  d.setMinutes(mins(x.start));
  return d <= now;
};
function cleanReport(D, st, person, b, now) {
  const today = iso(now), sheet = reportDays(today).includes(b.date) && shiftSheet(D, st, person, b.date, b.shift, now);
  if (!sheet || sheet.shift !== b.shift) return { error: "shift" };
  if (sheet.locked) return { error: "locked" };
  if (!sheet.begun) return { error: "early" };
  if (sheet.needProof && !sheet.proof.length) return { error: "proof" };
  const n = (v, max) => {
    if (v === null || v === void 0 || v === "") return null;
    const x = Number(v);
    if (!Number.isFinite(x) || x < 0 || x > max) throw 0;
    return Math.round(x * 100) / 100;
  };
  const old = ((D.days.find((d) => d.storeId === st.id && d.date === b.date) || {}).shifts || {})[b.shift] || {}, out = {};
  try {
    const list = Object.entries(b.people || {});
    if (!list.length || list.length > 300) return { error: "people" };
    for (const [id, m] of list) {
      const s = D.staff.find((x) => x.id === id && x.storeId === st.id && x.active !== false);
      if (!s || !m || !MARKS[m.a]) return { error: "people" };
      const on = worked(m), was = (old.people || {})[id] || {};
      out[id] = { a: m.a, hrs: on ? n(m.hrs, 24) : null, ot: on ? n(m.ot, 12) : null, ...Object.fromEntries(["items", "orders", "defects", "units", "binErrors"].map((k) => [k, on ? n(m[k], 1e6) : null])), latePct: on ? n(m.latePct, 100) : null, breach: !!(on && was.breach) };
    }
    const T = Object.fromEntries(FORM.map((k) => [k, n((b.totals || {})[k], 1e8)]));
    if (!sheet.sales) T.sales = old.sales ?? null;
    const sh = { ...T, people: out, done: now.getTime(), ok: null, by: { k: "s", id: person.id, name: person.name } };
    if (totals(D, st, b.shift, sh).orders == null) return { error: "orders" };
    return { sh };
  } catch {
    return { error: "number" };
  }
}
var replyFor = (D, staffId, kind, ref) => (D.replies || []).filter((r) => r.staffId === staffId && r.kind === kind && (ref === void 0 || r.ref === ref)).sort((a, b) => b.ts - a.ts)[0];
var onLeave = (D, staffId, date) => (D.replies || []).find((q) => q.staffId === staffId && q.kind === "request" && q.status === "yes" && q.data.type === "leave" && date >= q.data.from && date <= (q.data.to || q.data.from));
var leaveUsed = (D, staffId, year) => sum((D.replies || []).filter((q) => q.staffId === staffId && q.kind === "request" && q.status === "yes" && q.data.type === "leave" && q.data.paid !== false && String(q.data.from).startsWith(year)).map((q) => diffDays(q.data.from, q.data.to || q.data.from) + 1));
var firstMark = (D, s, date) => {
  const l = onLeave(D, s.id, date);
  return l ? l.data.paid === false ? "A" : "L" : has(s.off) && s.off !== "" && toDate(date).getDay() === num(s.off) ? "O" : "P";
};
function shiftDays(D, st, from, to) {
  const out = {}, r = (v) => v == null ? null : Math.round(v * 10) / 10;
  for (const { date, name, sh } of eachShift(D, st.id, from, to)) {
    if (!sh.done) continue;
    const t = totals(D, st, name, sh), lateKnown = t.late != null;
    (out[date] ??= {})[name] = [t.orders, t.items, t.late, t.defects, t.cancelled, t.ipp != null ? r(t.hrs) : 0, t.ipp != null ? Math.round(t.ipp * t.hrs) : 0, t.here, t.rostered, t.stockLoss, r(health(st, t)), lateKnown ? t.orders : 0].map((v) => v ?? null);
  }
  return out;
}
var ownDay = (st, name, m, s, sc) => {
  const v = (x) => has(x) && worked(m) ? num(x) : null, ipp = s && s.team === "packer" && worked(m) ? ippOf(m, st, name) : null, L = [m.a, sc ? Math.round(sc.total * 10) / 10 : null, num(m.ot), v(m.items), v(m.orders), v(m.defects), ipp ? Math.round(ipp) : null, v(m.units), v(m.binErrors)];
  while (L.length > 3 && L[L.length - 1] == null) L.pop();
  return L;
};
function buildFeeds(D, today) {
  const out = {}, m0 = monthOf(today), months = [m0, addMonths(m0, -1)], w0 = weekStart(today), cfg = D.cfg;
  for (const st of D.stores) {
    const W = [w0, addDays(w0, -7)].map((w) => [w, rank(D, { storeId: st.id, from: w, to: addDays(w, 6), today }), (D.wins || {})[`${st.id}_${w}`]]);
    const P = months.map((m, i) => {
      const c = D.closed[`${st.id}_${m}`];
      return c && c.rows ? { rows: c.rows, shut: c } : { rows: payroll(D, st.id, m, i ? null : today).rows };
    });
    const marks = {};
    for (const { date, name, sh } of eachShift(D, st.id, `${months[1]}-01`, today)) {
      const sc = scoreShift(D, st, name, sh);
      for (const [id, m] of people(sh)) if (m.a) (marks[id] ??= {})[date] = ownDay(st, name, m, staffOf(D, id), sc[id]);
    }
    const lead = D.staff.some((s) => s.storeId === st.id && s.active !== false && s.team === "si") ? { names: shiftsOf(st).map((x) => x.name), days: shiftDays(D, st, weekStart(`${months[1]}-01`), today) } : null;
    const crewOf = (name) => D.staff.filter((p) => p.storeId === st.id && p.active !== false && p.team !== "si" && (!p.shift || p.shift === name)).sort((a, b) => TEAMS.indexOf(a.team) - TEAMS.indexOf(b.team) || a.name.localeCompare(b.name)).map((p) => [p.name, p.team, marks[p.id] || {}]);
    for (const s of D.staff.filter((s2) => s2.storeId === st.id && s2.active !== false)) {
      const shift = shiftsOf(st).find((x) => x.name === s.shift) || shiftsOf(st)[0], L = (D.letters || {})[s.id], got = L && replyFor(D, s.id, "letter", L.id);
      const r1 = (x) => Math.round(x * 10) / 10;
      const card = (g, r, fixed) => {
        const wins = g.rows.filter((x) => x.wins), full = wins.length >= g.prizes.length, need = full && wins.length ? wins[wins.length - 1].avg : num(cfg.minScore), sure = fixed && fixed.rows.find((x) => x.id === s.id);
        return { rank: r.rank, of: g.rows.length, avg: r1(r.avg), shifts: r.shifts, wins: r.wins, why: r.why, group: [g.team, g.shift], prizes: g.prizes, amount: fixed ? sure ? sure.amount : 0 : r.amount, prize: g.prizes[Math.min(wins.length, g.prizes.length - 1)] || 0, gap: r.wins || r.other ? 0 : Math.max(0, r1(need - r.avg)), top: wins.map((x) => [x.name, r1(x.avg), x.id === s.id ? 1 : 0, x.amount]), parts: Object.entries(r.parts).map(([k, p]) => [k, r1(p.val / r.shifts), Math.round(p.max / r.shifts)]) };
      };
      const mine = (groups, fixed) => {
        const L2 = groups.map((g) => [g, g.rows.find((r) => r.id === s.id)]).filter((x) => x[1]).sort((a, b) => b[1].amount - a[1].amount || b[1].own - a[1].own);
        if (!L2.length) return null;
        const sure = fixed && fixed.rows.find((x) => x.id === s.id);
        return { ...card(...L2[0], fixed), ...L2[1] ? { also: card(...L2[1], null) } : {}, ...fixed ? { fixed: fixed.at, paid: sure ? (fixed.paid || {})[s.id] || 0 : 0 } : {} };
      };
      out[s.id] = JSON.parse(JSON.stringify({
        id: s.id,
        name: s.name,
        team: s.team,
        job: s.job || TEAM_ONE[s.team],
        shift: shift.name,
        time: [shift.start, shift.end],
        store: st.name,
        storeId: st.id,
        off: has(s.off) && s.off !== "" ? num(s.off) : null,
        joined: s.joined || "",
        confirmed: !!s.confirmed,
        ...s.team === "si" ? { lead: { ...lead, crew: crewOf(shift.name), targets: (({ orders, ipp, ontime, defects }) => ({ orders, ipp, ontime, defects }))(targets(st)) } } : {},
        ipp: targets(st).ipp,
        days: marks[s.id] || {},
        terms: ((p) => num(p.amount) ? { ...rateOn(p, today), att: attOf(cfg, rateOn(p, today)), next: ratesOf(p).filter((r) => r.from > today).map((r) => [r.from, num(r.amount)])[0] || null } : null)(D.pay[s.id] || {}),
        week: W.map(([w, g, x]) => ({ from: w, ...mine(g, x) || { none: 1 } })),
        months: Object.fromEntries(months.map((m, i) => {
          const p = P[i].rows.find((r) => r.id === s.id);
          return [m, { pay: p ? { base: p.base, cut: p.cut, att: p.att || 0, attLost: p.attLost || 0, day: p.day || 0, ot: p.ot, incentive: p.incentive, incPaid: p.incPaid || 0, weeks: p.weeks || [], extra: p.extra || 0, extraName: p.extraName || "", bonus: p.bonus || 0, less: p.less || 0, lessName: p.lessName || "", fine: p.fine || 0, notes: p.notes || "", gross: p.gross, pf: p.pf, esi: p.esi, pt: p.pt || 0, advance: p.advance, net: p.net, rate: p.rate, mode: p.mode, at: p.at, ...p.rates ? { rates: p.rates } : {} } : null, final: !!P[i].shut, paid: P[i].shut && (P[i].shut.paid || {})[s.id] || null }];
        })),
        warnings: D.warnings.filter((w) => w.staffId === s.id && !w.cleared).sort((a, b) => a.date.localeCompare(b.date)).map((w) => ({ id: w.id, type: w.type, date: w.date, note: w.note || "" })),
        letter: L && L.sentAt ? { id: L.id, sentAt: L.sentAt, fields: L.fields, done: got ? got.ts : null } : null,
        docs: s.docs || {},
        leave: { of: num(cfg.casual), used: leaveUsed(D, s.id, today.slice(0, 4)) },
        ...cfg.letter && cfg.letter.owner ? { owner: cfg.letter.owner } : {},
        rules: { prizes: RANKED.includes(s.team) ? prizesFor(D, st, cfgShift(D) ? s.shift : "All shifts", s.team) : [], minScore: num(cfg.minScore), weekShifts: num(cfg.weekShifts), night: s.team === "packer" && bothJobs(st, shift.name) && (st.closes || "1") || "", warnLimit: num(cfg.warnLimit), payDay: num(cfg.payDay) }
      }));
    }
  }
  return out;
}

// handler.js
var J = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store", "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, x-client-info, apikey, content-type", "access-control-allow-methods": "POST, OPTIONS" } });
var hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
var hash = async (t) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
var pick = (n, abc) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => abc[x % abc.length]).join("");
var mailbox = (id) => `${id.toLowerCase()}@id.pshr-franchise-manager.netlify.app`;
var weak = (p, id) => p.length < 8 || p.length > 72 || /^(.)\1+$/.test(p) || /^(12345678|87654321|password|qwertyui)/i.test(p) || p.toUpperCase().includes(id.slice(2));
var LISTS = ["stores", "staff", "advances", "warnings"];
var MAPS = ["pay", "money", "closed", "letters", "wins"];
async function all(make) {
  const out = [];
  for (let i = 0; ; i += 1e3) {
    const { data, error } = await make().range(i, i + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1e3) return out;
  }
}
var india = () => new Date((/* @__PURE__ */ new Date()).toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
async function load(admin, C, store) {
  const now = india(), since = C.weekStart(`${C.addMonths(C.monthOf(C.iso(now)), -1)}-01`), D = { days: [], replies: [], cfg: {}, policy: null };
  for (const c of LISTS) D[c] = [];
  for (const c of MAPS) D[c] = {};
  const docs = (f) => all(() => f(admin.from("docs").select("coll,id,data").eq("gone", false)).order("coll").order("id"));
  const [a, days, rep] = await Promise.all([docs((q) => q.in("coll", [...LISTS, ...MAPS, "settings"])), docs((q) => q.eq("coll", "days").eq("data->>storeId", store).gte("data->>date", since)), all(() => admin.from("shared").select("coll,id,data").eq("coll", "replies").eq("gone", false).in("data->>kind", ["letter", "request"]).order("id"))]);
  for (const r of a) {
    if (MAPS.includes(r.coll)) D[r.coll][r.id] = r.data;
    else if (r.coll === "settings") {
      if (r.id === "app") D.cfg = r.data;
    } else D[r.coll].push({ ...r.data, id: r.id });
  }
  D.days = days.map((r) => ({ ...r.data, id: r.id }));
  D.replies = rep.map((r) => ({ ...r.data, id: r.id }));
  D.cfg = C.mergeCfg(D.cfg);
  D.stores = D.stores.filter((s) => s.id === store);
  D.staff = D.staff.filter((s) => s.storeId === store);
  return { D, now, st: D.stores[0] };
}
var sorted = (v) => Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v;
var same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
async function feeds(admin, C, store) {
  const { D, now } = await load(admin, C, store), want = C.buildFeeds(D, C.iso(now)), ids = Object.keys(want), have = {};
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await admin.from("shared").select("id,data").eq("coll", "feed").eq("gone", false).in("id", ids.slice(i, i + 100));
    if (error) throw error;
    data.forEach((r) => {
      have[r.id] = r.data;
    });
  }
  const rows = ids.filter((id) => !same(want[id], have[id])).map((id) => ({ coll: "feed", id, data: want[id], gone: false }));
  for (let i = 0; i < rows.length; i += 50) {
    const { error } = await admin.from("shared").upsert(rows.slice(i, i + 50));
    if (error) throw error;
  }
  return rows.length;
}
var KINDS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf", "text/csv": "csv", "text/plain": "txt", "application/vnd.ms-excel": "xls", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx" };
async function proof(admin, rpc, C, m, boss, b) {
  const owner = m.role === "owner", store = owner || boss ? String(b.store || m.store_id || "") : m.store_id, date = String(b.date || ""), slot = String(b.slot || ""), today = C.iso(india()), box = admin.storage.from("proof");
  if (!store || !owner && store !== m.store_id || !/^\d{4}-\d\d-\d\d$/.test(date) || date > today) return { error: "shift" };
  const { data: st } = await admin.from("docs").select("data").eq("coll", "stores").eq("id", store).eq("gone", false).maybeSingle(), names = st ? C.shiftsOf(st.data).map((x2) => x2.name) : [];
  if (slot !== "checks" && !names.includes(slot)) return { error: "shift" };
  if (!owner && !boss) {
    const { data: p } = await admin.from("docs").select("data").eq("coll", "staff").eq("id", m.staff_id).maybeSingle(), s = p && p.data;
    if (!s || s.team !== "si" || !C.reportDays(today).includes(date) || slot !== "checks" && names.includes(s.shift) && s.shift !== slot) return { error: "shift" };
    m.name = s.name;
  } else if (boss) {
    const { data: p } = await admin.from("docs").select("data").eq("coll", "staff").eq("id", m.staff_id).maybeSingle();
    m.name = p && p.data.name;
  }
  const day = async () => {
    const { data } = await admin.from("docs").select("data").eq("coll", "days").eq("id", `${store}_${date}`).eq("gone", false).maybeSingle();
    return data && data.data || {};
  };
  const dir = `${store}/${date}/${slot === "checks" ? "checks" : names.indexOf(slot)}`;
  if (b.do === "put-url") {
    const ext = KINDS[b.type];
    if (!ext || !(b.size > 0) || b.size > 10485760) return { error: "file" };
    const path2 = `${dir}/${Date.now().toString(36)}${pick(6, "abcdefghijkmnpqrstuvwxyz23456789")}.${ext}`, { data, error } = await box.createSignedUploadUrl(path2);
    if (error) {
      console.error("put-url", error.message);
      return { error: "busy" };
    }
    return { ok: true, path: path2, token: data.token };
  }
  const d = await day(), list = (d.proof || {})[slot] || [], sh = (d.shifts || {})[slot] || {};
  if (b.do === "look") {
    if (!list.length) return { ok: true, files: [] };
    const { data, error } = await box.createSignedUrls(list.map((x2) => x2.p), 900);
    if (error) {
      console.error("look", error.message);
      return { error: "busy" };
    }
    return { ok: true, files: list.map((x2, i) => ({ ...x2, url: data[i] && data[i].signedUrl })) };
  }
  const path = String(b.path || "");
  if (!path.startsWith(dir + "/") || path.includes("..")) return { error: "file" };
  if (b.do === "put-done") {
    const { data, error } = await box.list(dir, { search: path.slice(dir.length + 1), limit: 5 }), f = !error && (data || []).find((x2) => `${dir}/${x2.name}` === path);
    if (!f) return { error: "file" };
    return rpc("proof_save", { store, day: date, slot, remove: false, item: { p: path, n: String(b.name || "").replace(/[<>"]/g, "").slice(0, 80), t: f.metadata && f.metadata.mimetype || "", s: f.metadata && f.metadata.size || 0, by: owner ? "Owner" : m.name || "", who: m.staff_id || "owner", at: Date.now() } });
  }
  const x = list.find((y) => y.p === path);
  if (!x || !owner && (x.who !== m.staff_id || sh.ok)) return { error: "file" };
  await box.remove([path]).catch(() => {
  });
  return rpc("proof_save", { store, day: date, slot, remove: true, item: { p: path } });
}
var lately = /* @__PURE__ */ new Map();
async function handle(req, admin, visitor, C) {
  if (req.method === "OPTIONS") return J({});
  if (req.method !== "POST") return J({ error: "method" }, 405);
  let b;
  try {
    const t = await req.text();
    if (t.length > 6e4) throw 0;
    b = JSON.parse(t);
  } catch {
    return J({ error: "bad" }, 400);
  }
  const rpc = async (f2, a) => {
    const { data, error } = await admin.rpc(f2, a);
    if (error) {
      console.error(f2, error.message);
      return { error: "busy" };
    }
    return data;
  };
  const user = async () => {
    const t = (req.headers.get("authorization") || "").replace(/^Bearer /i, "");
    if (!t) return null;
    const { data } = await admin.auth.getUser(t);
    return data && data.user;
  };
  const enter = async (email2, password2) => {
    const { data: s, error } = await visitor.auth.signInWithPassword({ email: email2, password: password2 });
    if (error) {
      console.error("signIn", error.code);
      return J({ error: "busy" }, 500);
    }
    return J({ ok: true, access_token: s.session.access_token, refresh_token: s.session.refresh_token });
  };
  if (b.do === "make") {
    const me = await user();
    if (!me) return J({ error: "owner" }, 401);
    const p = await rpc("staff_start", { maker: me.id, person: String(b.person || "") });
    if (p.error) return J(p, 403);
    const password2 = pick(8, "23456789ABCDEFGHJKLMNPQRSTUVWXYZ");
    if (p.login_id && p.user_id) {
      const { error } = await admin.auth.admin.updateUserById(p.user_id, { password: password2 }), s = error ? { error: "busy" } : await rpc("staff_save", { person: b.person, u: p.user_id, lid: p.login_id });
      return s.error ? J(s, 500) : J({ ok: true, id: p.login_id, password: password2 });
    }
    for (let i = 0; i < 5; i++) {
      const id = "FM" + pick(6, "0123456789"), { data, error } = await admin.auth.admin.createUser({ email: mailbox(id), password: password2, email_confirm: true });
      if (error && error.code === "email_exists") continue;
      if (error) {
        console.error("createUser", error.code);
        break;
      }
      const s = await rpc("staff_save", { person: b.person, u: data.user.id, lid: id });
      if (s.error) {
        await admin.auth.admin.deleteUser(data.user.id);
        return J(s, 500);
      }
      if (s.old) await admin.auth.admin.deleteUser(s.old).catch(() => {
      });
      return J({ ok: true, id, password: password2 });
    }
    return J({ error: "busy" }, 500);
  }
  if (b.do === "password") {
    const password2 = String(b.password || ""), me = await user();
    if (!me) return J({ error: "old" }, 401);
    const m = await rpc("staff_first", { u: me.id });
    if (m.error) return J(m, 403);
    if (weak(password2, m.login_id)) return J({ error: "short" }, 400);
    const { error } = await admin.auth.admin.updateUserById(m.user_id, { password: password2 });
    if (error) {
      console.error("password", error.code);
      return J({ error: error.code === "weak_password" || error.code === "same_password" ? "short" : "busy" }, 400);
    }
    const d = await rpc("staff_done", { u: m.user_id });
    if (d && d.error) return J(d, 500);
    return enter(mailbox(m.login_id), password2);
  }
  if (["sheet", "report", "refresh", "checks", "tick", "put-url", "put-done", "put-del", "look", "proof-clean"].includes(b.do)) {
    const me = await user();
    if (!me) return J({ error: "login" }, 401);
    const { data: m, error } = await admin.from("members").select("role,staff_id,store_id,must_change").eq("user_id", me.id).maybeSingle();
    if (error) {
      console.error("members", error.message);
      return J({ error: "busy" }, 500);
    }
    if (!m || m.must_change) return J({ error: "login" }, 403);
    try {
      if (/^put-|^look$/.test(b.do)) {
        let boss = false;
        if (m.role === "staff") {
          const { data } = await admin.from("docs").select("id").eq("coll", "managers").eq("id", m.staff_id).eq("gone", false).maybeSingle();
          boss = !!data;
        }
        const x2 = await proof(admin, rpc, C, m, boss, b);
        return J(x2, x2.error ? x2.error === "busy" ? 500 : 403 : 200);
      }
      if (b.do === "proof-clean") {
        if (m.role !== "owner" || !/^\d{4}-\d\d-\d\d$/.test(b.before || "") || b.before > C.addDays(C.iso(india()), -30)) return J({ error: "shift" }, 403);
        const old = await all(() => admin.from("docs").select("id,data").eq("coll", "days").eq("gone", false).lt("data->>date", b.before).not("data->proof", "is", null).order("id"));
        let n = 0;
        for (const r of old) for (const slot in r.data.proof) for (const x2 of r.data.proof[slot] || []) {
          const { error: e } = await admin.storage.from("proof").remove([x2.p]);
          if (e) throw e;
          await rpc("proof_save", { store: r.data.storeId, day: r.data.date, slot, remove: true, item: { p: x2.p } });
          n++;
        }
        return J({ ok: true, n });
      }
      if (b.do === "refresh") {
        const store = m.role === "owner" ? String(b.store || "") : m.store_id;
        if (!store) return J({ error: "shift" }, 400);
        if (m.role !== "owner" && !b.now && Date.now() - (lately.get(store) || 0) < 1e4) return J({ ok: true, n: 0 });
        lately.set(store, Date.now());
        return J({ ok: true, n: await feeds(admin, C, store) });
      }
      if (m.role !== "staff") return J({ error: "shift" }, 403);
      const { D, now, st } = await load(admin, C, m.store_id), p = D.staff.find((s2) => s2.id === m.staff_id && s2.active !== false);
      if (!p || !st || p.team !== "si") return J({ error: "shift" }, 403);
      const date = String(b.date || C.iso(now)), shift = String(b.shift || "");
      if (b.do === "checks") return J({ ok: true, ...C.checkSheet(D, st, C.reportDays(C.iso(now)).slice(0, 2).includes(date) ? date : C.iso(now)) });
      if (b.do === "tick") {
        const c = C.cleanCheck(D, { item: String(b.item || ""), date, v: b.v ?? null }, C.iso(now));
        if (c.error) return J(c, 400);
        const s2 = await rpc("check_save", { store: st.id, day: date, item: String(b.item), val: { v: c.v, t: Date.now(), who: p.name } });
        return s2.error ? J(s2, 500) : J({ ok: true });
      }
      if (b.do === "sheet") return C.reportDays(C.iso(now)).includes(date) ? J({ ok: true, sheet: C.shiftSheet(D, st, p, date, shift, now) }) : J({ error: "shift" }, 400);
      const x = C.cleanReport(D, st, p, { date, shift, totals: b.totals, people: b.people }, now);
      if (x.error) return J(x, 400);
      x.sh.done = Date.now();
      const s = await rpc("report_save", { store: st.id, day: date, sh: shift, part: x.sh });
      if (s.error) return J(s, s.error === "busy" ? 500 : 409);
      let fed = true;
      try {
        await feeds(admin, C, st.id);
      } catch (e) {
        fed = false;
        console.error("feeds", e.message);
      }
      return J({ ok: true, at: x.sh.done, fed });
    } catch (e) {
      console.error(b.do, e && e.message);
      return J({ error: "busy" }, 500);
    }
  }
  if (!/^[A-Za-z0-9_-]{32,64}$/.test(b.code || "")) return J({ error: "old" }, 400);
  const h = await hash(b.code), l = await rpc("check_link", { h, digits: null });
  if (l.error) return J(l, l.error === "busy" ? 500 : 403);
  if (l.role !== "owner") return J({ error: "old" }, 403);
  if (!b.email) return J({ role: "owner" });
  const email = String(b.email).trim().toLowerCase(), password = String(b.password || "");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return J({ error: "email" }, 400);
  if (password.length < 10) return J({ error: "short" }, 400);
  const { data: made, error: e2 } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (e2) {
    console.error("createUser", e2.code);
    return J({ error: e2.code === "email_exists" ? "taken" : e2.code === "weak_password" ? "short" : "busy" }, 400);
  }
  const f = await rpc("finish_link", { h, u: made.user.id });
  if (f.error) {
    await admin.auth.admin.deleteUser(made.user.id);
    return J(f, 403);
  }
  return enter(email, password);
}

// index.ts
var opt = { auth: { persistSession: false, autoRefreshToken: false } };
var env = (k) => Deno.env.get(k) || "";
var url = env("SUPABASE_URL");
var key = (now, old) => {
  try {
    const k = JSON.parse(env(now) || "{}");
    if (k.default) return k.default;
  } catch {
  }
  return env(old);
};
var secret = key("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
var open = key("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
Deno.serve((req) => handle(req, createClient(url, secret, opt), createClient(url, open, opt), core_part_exports));
