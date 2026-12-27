// The rules for the boxes of a photographed staff list, without a photo: what a reading can stand for, and when readings count.   node readlist.test.mjs
import { valueOf, sureOf, signed, columnKind } from '../app/js/readlist.js';
let n = 0, bad = 0; const eq = (say, a, b) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log('FAIL', say, JSON.stringify(a), 'not', JSON.stringify(b)); } };
// Mobile numbers
eq('a mobile number', valueOf('98450 00001', 'phone'), '9845000001'); eq('with 91 in front', valueOf('+91 9845000001', 'phone'), '9845000001'); eq('with 0 in front', valueOf('09845000001', 'phone'), '9845000001');
eq('the first of two', valueOf('9845000001/9845000002', 'phone'), '9845000001'); eq('it never starts with 0', valueOf('0263215471', 'phone'), ''); eq('nine digits are not one', valueOf('984500000', 'phone'), '');
// IFSC, PAN, Aadhaar
eq('the fifth place of an IFSC is 0', valueOf('SBINO453547', 'ifsc'), 'SBIN0453547'); eq('letters among its digits', valueOf('CNRBO73A917', 'ifsc'), ''); eq('O and I among its digits', valueOf('CNRB0O965I5', 'ifsc'), 'CNRB0096515'); eq('one with letters at the end stays', valueOf('HDFC0CABCDE', 'ifsc'), 'HDFC0CABCDE'); eq('too long', valueOf('CNRB0O056753', 'ifsc'), '');
eq('a PAN', valueOf('ABCDE1234F', 'pan'), 'ABCDE1234F'); eq('a PAN with 0 for O', valueOf('AB0DE1Z34F', 'pan'), 'ABODE1234F'); eq('an Aadhaar number that does not add up', valueOf('1234 5678 9012', 'aadhaar'), ''); eq('its last four digits', valueOf('XXXX XXXX 4321', 'aadhaar'), '4321');
// Codes and dates
eq('a code with one letter twice', valueOf('EEMP1816121', 'code', 'LLLDDDDDDD'), 'EMP1816121'); eq('O in the digits of a code', valueOf('EMP18O6121', 'code', 'LLLDDDDDDD'), 'EMP1806121');
eq('a date', valueOf('05/05/2026', 'date'), '05/05/2026'); eq('with the name of the month', valueOf('13-Apr-2026', 'date'), '13/apr/2026'); eq('not a date', valueOf('45/05/2026', 'date'), '');
// Pay
eq('pay with a comma', valueOf('16,000', 'pay'), '16000'); eq('pay with paise', valueOf('16,000.00', 'pay'), '16000'); eq('pay with /-', valueOf('16000/-', 'pay'), '16000');
eq('₹ read as 3', signed(['314,600', '314,600', '14,600', '314600']), ['14600', '14600', '14600', '14600']); eq('₹ always read as a digit', signed(['314,600', '314,600', '314600', '314600']), ['14600', '14600', '14600', '14600']);
eq('₹ in front of 9,500 cannot be told from 39,500', signed(['39,500', '39,500', '39500', '39500']), ['', '', '', '']); eq('unless one reading shows it', signed(['₹9,500', '39,500', '39500', '9500']), ['9500', '9500', '9500', '9500']); eq('₹39,500 stays', signed(['₹39,500', '39,500', '39500', '39500']), ['39500', '39500', '39500', '39500']);
// Votes
eq('four that are the same', sureOf(['1', '1', '1', '1']), '1'); eq('three are too few', sureOf(['1', '1', '1']), null); eq('one other among six', sureOf(['1', '1', '1', '1', '1', '2']), '1'); eq('one other among five', sureOf(['1', '1', '1', '1', '2']), null); eq('two others', sureOf(['1', '1', '1', '1', '1', '2', '3']), null); eq('an empty reading is another one', sureOf(['1', '1', '1', '1', ''], 4, 0), null);
// Columns
eq('by the heading', ['Mobile No', 'Salary', 'DOJ', 'IFSC Code', 'Emp Code', 'Employee Name', 'Account Number', 'Designation', 'PAN', 'Aadhaar'].map(h => columnKind(h, [])), ['phone', 'pay', 'date', 'ifsc', 'code', 'word', 'num', 'word', 'pan', 'aadhaar']); eq('the name of a contact is a word', columnKind('Contact person name', []), 'word'); eq('by what stands in it', [columnKind('??', ['12/05/2026', '01/02/2026']), columnKind('', ['9845000001', '9845000002']), columnKind('', ['EMP1816121', 'EMP1816122']), columnKind('', ['Packer', 'Putaway'])], ['date', 'phone', 'code', 'word']);
console.log(bad ? `${bad} of ${n} FAILED` : `${n} checks, ALL PASS`); process.exit(bad ? 1 : 0);
