// The numbers of Zepto's bill: soft commas, two readings of one picture, and the two sums that settle what differs. Made-up numbers. Run: node readbill.test.mjs
import { numIn, joinRows, settleBill, checkBill, readBill } from '../app/js/bill.js';
let n = 0, bad = 0; const eq = (say, a, b) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log('FAIL', say, JSON.stringify(a), 'not', JSON.stringify(b)); } };
eq('a comma that looks like a point', ['7,08,845', '7.08,845', '7.,08,845', '24.135', '6.23.312', '1,05.455'].map(numIn), [708845, 708845, 708845, 24135, 623312, 105455]);
eq('real points stay', ['1,234.50', '12.5', '₹ 9,00,000.00', '(5,000)', '0', '', 'South'].map(numIn), [1234.5, 12.5, 900000, -5000, 0, null, null]);
const q = (label, text, ...n) => ({ label, text, n }), B = (over = {}) => [['GSV', '90,00,000'], ['Manpower Costs', '7,20,000'], ['Opex Reimbursement', '40,000'], ['Final Adjusted Payout', '7,60,000'], ['Water Deduction', '5,000'], ['Manpower Recovery', '60,000'], ['Final Net Payout', '6,95,000']].map(([l, v]) => q(l, ...(over[l] || [v, v, v])));
let r = settleBill(B()); eq('a clear bill stays as it is', [checkBill(r.bill).ok, r.odd], [true, []]);
r = settleBill(B({ 'Water Deduction': ['6,000', '6,000', '5,000'] })); eq('the sums find the reading that is right, and it stays marked', [r.bill.minus.water, checkBill(r.bill).ok, r.odd], [5000, true, ['minus.water']]);
r = settleBill(B({ 'Water Deduction': ['6,000', '6,000', '6,000'] })); eq('what was never read is not made up', [r.bill.minus.water, checkBill(r.bill).ok], [6000, false]);
r = settleBill(B({ 'Water Deduction': ['6,000', '5,000', '8,000'], 'Manpower Recovery': ['62,000', '60,000', '57,000'] })); eq('two ways that both fit settle nothing', checkBill(r.bill).ok, false);
r = settleBill(B().filter(x => x.label !== 'Final Adjusted Payout')); eq('a missing adjusted payout is the sum when all lines give the net', [r.bill.adj, checkBill(r.bill).ok, r.odd], [760000, true, ['adj']]);
r = settleBill(B({ 'Water Deduction': ['6,000', '6,000', '6,000'] }).filter(x => x.label !== 'Final Adjusted Payout')); eq('but not when they do not', r.bill.adj, undefined);
r = settleBill(B().filter(x => x.label !== 'Final Net Payout').map(x => (x.label === 'Water Deduction' ? q(x.label, '6,000', '5,000') : x))); eq('without both totals nothing is settled', r.odd, ['minus.water']);
const one = B().filter(x => x.label !== 'Final Adjusted Payout'), two = B({ 'Opex Reimbursement': ['', '4,000', '4,000'] }).filter(x => x.label !== 'Water Deduction'), J = joinRows(one, two); r = settleBill(J);
eq('two readings together have every line, in its order', J.map(x => x.label), B().map(x => x.label)); eq('and add up', [checkBill(r.bill).ok, r.bill.plus.opex], [true, 40000]); eq('one of them can be missing', [joinRows(null, two) === two, joinRows(one, null) === one], [true, true]); eq('a file is read as before', readBill([['Final Net Payout', '6,95,000']]).bill.net, 695000);
console.log(bad ? `${bad} of ${n} FAILED` : `${n} checks, ALL PASS`); process.exit(bad ? 1 : 0);
