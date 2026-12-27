// The rules for the boxes of a photographed staff list, without a photo: what a reading can stand for, and when readings count.   node readlist.test.mjs
import { valueOf, sureOf, signed, columnKind, isPeople, mixed } from '../app/js/readlist.js'; import { headKind, moreKind } from '../app/js/readpeople.js';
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
eq('₹ read as 1 in one reading', signed(['119,300', '19,300', '219,300', '19300']), ['19300', '19300', '19300', '19300']); eq('always 119,400: it is asked', signed(['119,400', '119,400', '119400', '119.400']), ['', '', '', '']); eq('₹119,400 stays', signed(['₹119,400', '119,400', '119400', '119400']), ['119400', '119400', '119400', '119400']); eq('15,500 is not touched', signed(['15,500', '15,500', '15500', '15500']), ['15500', '15500', '15500', '15500']);
eq('₹ in front of 9,500 cannot be told from 39,500', signed(['39,500', '39,500', '39500', '39500']), ['', '', '', '']); eq('unless one reading shows it', signed(['₹9,500', '39,500', '39500', '9500']), ['9500', '9500', '9500', '9500']); eq('₹39,500 stays', signed(['₹39,500', '39,500', '39500', '39500']), ['39500', '39500', '39500', '39500']);
// Votes
eq('four that are the same', sureOf(['1', '1', '1', '1']), '1'); eq('three are too few', sureOf(['1', '1', '1']), null); eq('one other among six', sureOf(['1', '1', '1', '1', '1', '2']), '1'); eq('one other among five', sureOf(['1', '1', '1', '1', '2']), null); eq('two others', sureOf(['1', '1', '1', '1', '1', '2', '3']), null); eq('an empty reading is another one', sureOf(['1', '1', '1', '1', ''], 4, 0), null);
// Columns
eq('by the heading', ['Mobile No', 'Salary', 'DOJ', 'IFSC Code', 'Emp Code', 'Employee Name', 'Account Number', 'Designation', 'PAN', 'Aadhaar'].map(h => columnKind(h, [])), ['phone', 'pay', 'date', 'ifsc', 'code', 'word', 'num', 'word', 'pan', 'aadhaar']); eq('the name of a contact is a word', columnKind('Contact person name', []), 'word'); eq('by what stands in it', [columnKind('??', ['12/05/2026', '01/02/2026']), columnKind('', ['9845000001', '9845000002']), columnKind('', ['EMP1816121', 'EMP1816122']), columnKind('', ['Packer', 'Putaway'])], ['date', 'phone', 'code', 'word']);
// A paper about one person is no list: nobody is made out of its lines
const means = t => (headKind(t) && headKind(t) !== 'skip' ? 2 : moreKind(t) ? 2 : 0), P = (T, hr = 0) => isPeople(T, hr, means);
eq('a passbook', P([['customer Name', 'Mr. KIRAN HEGDE', ''], ['S/D/W/H/0', 'RAMESH HEGDE', ''], ['Address H', '14 2ND CROSS', ''], ['', 'HULIMAVU BENGALURU', ''], ['IFSC', 'SBIN0001234', '']]), false);
eq('a passbook with its number first', P([['Account', 'No.', '', '04122010056329'], ['', '', '', 'UMESH KULLU'], ['', '', '', 'HULIMAVU'], ['', '', '', 'SYNB0000412']]), false);
eq('a form with two columns of labels', P([['Name', 'Umesh Kullu', 'Mobile', '9876543210'], ['Address', 'Hulimavu', 'PAN', 'ABCDE1234F'], ['Bank', 'SBI', 'IFSC', 'SBIN0001234'], ['Branch', 'BTM', 'Account No', '123456789']]), false);
eq('rubbish', P([['', 'i', '1'], ['Fn Lo', 'a', 'I TE'], ['r [S', 'A', 'k']]), false);
eq('a staff list', P([['Name', 'Mobile', 'Role'], ['Umesh Kullu', '9876543210', 'Packer'], ['Asha Rao', '9876543211', 'Putaway'], ['Ravi Das', '9876543212', 'Packer']]), true);
eq('a list of banks', P([['Employee Name', 'Bank', 'Account Number', 'IFSC'], ['Umesh Kullu', 'SBI', '20456789012', 'SBIN0001234'], ['Asha Rao', 'Axis', '9180100456', 'UTIB0000123'], ['Ravi Das', 'SBI', '20456789013', 'SBIN0001234']]), true);
eq('a list with one heading that can be read', P([['Name', '~'], ['Umesh Kullu', '9876543210'], ['Asha Rao', '9876543211'], ['Ravi Das', '9876543212']]), true);
// Digits that a picture mixes up
eq('two readings of one box show the digits', [...mixed([['8802868563', '8802848563', '8802868563'], ['9845000001', '9845000001']])].sort(), ['4', '6']);
eq('a clear picture has none', mixed([['9845000001', '9845000001'], ['', '9845000002']]).size, 0); eq('a digit too many says nothing', mixed([['37860271322118', '7860271322118']]).size, 0); eq('nor two quite different numbers', mixed([['9845000001', '7712345678']]).size, 0); eq('letters do not count', mixed([['HDFC0150509', 'HOFC0150509']]).size, 0);
console.log(bad ? `${bad} of ${n} FAILED` : `${n} checks, ALL PASS`); process.exit(bad ? 1 : 0);
