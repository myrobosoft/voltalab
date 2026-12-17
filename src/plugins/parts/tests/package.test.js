const V = require('../../../../tests/lib.js'), { check, summary } = V, A = V.PLUGIN_API;
const pin = (part, n) => V.DEFS[part.type].pins.find(p => p.n === n);
// ---- DIP-8 numbering counter-clockwise from top-left ----
const dip = { type: 'TEST_DIP8', pins: ['A', 'B', 'C', 'GND', 'D', 'E', 'F', 'VCC'].map((n, i) => ({ num: i + 1, n, kind: n === 'GND' ? 'gnd' : 'io' })), symbol: { kind: 'package', package: 'DIP8', title: 'T' } };
let r = A.registerPart(dip); check('DIP8 registers', r.ok, r.errors);
const P = V.DEFS.TEST_DIP8.pins, byN = n => P.find(p => p.n === n);
check('pin1 top-left, pin4 bottom-left', byN('A').side === 'L' && byN('GND').side === 'L' && byN('A').y < byN('GND').y);
check('pin5 bottom-right, pin8 top-right (CCW)', byN('D').side === 'R' && byN('VCC').side === 'R' && byN('D').y > byN('VCC').y);
check('rows 6 grid apart horizontally', byN('A').x === -3 && byN('D').x === 3);
// ---- error reporting for packages ----
r = A.validatePart({ type: 'BAD_PKG', pins: [{ num: 1, n: 'A' }, { num: 1, n: 'B' }, { num: 9, n: 'C' }], symbol: { kind: 'package', package: 'DIP8' } });
check('duplicate / out-of-range / missing pin numbers reported', !r.ok && r.errors.some(e => /تکراری/.test(e.msg)) && r.errors.some(e => /خارج/.test(e.msg)), r.errors);
check('unknown package reported with the list', A.validatePart({ type: 'BAD_PKG', pins: [{ n: 'A' }], symbol: { kind: 'package', package: 'FOO9' } }).errors.some(e => e.path === 'symbol.package'));
check('odd DIP count rejected', !A.validatePart({ type: 'BAD_PKG', pins: [{ n: 'A', num: 1 }], symbol: { kind: 'package', package: 'DIP7' } }).ok);
// ---- other packages ----
const mk = (kind, n) => ({ type: 'PK_' + kind.replace(/\W/g, '') + n, pins: Array.from({ length: n }, (_, i) => ({ num: i + 1, n: 'P' + (i + 1), kind: 'nc' })), symbol: { kind: 'package', package: kind + (n || '') } });
for (const [k, n] of [['SOIC', 16], ['SOT23', 5], ['SOT23', 3], ['TO92', 3], ['TO220', 3], ['TQFP', 32], ['QFN', 48], ['SIP', 6], ['AXIAL', 2]]) { const rr = A.registerPart(mk(k, n)); check(k + n + ' registers', rr.ok, rr.errors); }
const q = V.DEFS.PK_TQFP32.pins, bq = n => q.find(p => p.n === n);
check('TQFP32: 1 left-top, 9 bottom-left, 17 right-bottom, 25 top-right', bq('P1').side === 'L' && bq('P9').side === 'B' && bq('P17').side === 'R' && bq('P25').side === 'T' && bq('P1').y < bq('P8').y && bq('P9').x < bq('P16').x && bq('P17').y > bq('P24').y && bq('P25').x > bq('P32').x);
const t = V.DEFS.PK_TO92_3 || V.DEFS.PK_TO923; const to = (V.DEFS.PK_TO923 || t).pins; check('TO-92 pins in one bottom row left→right', to.every(p => p.side === 'B') && to[0].x < to[1].x && to[1].x < to[2].x);
// ---- custom MCU runs firmware ----
const mcu = { type: 'TINY_MCU', label: 'Tiny MCU', symbol: { kind: 'package', package: 'DIP8', title: 'TINY' },
  pins: [{ num: 1, n: 'PB5' }, { num: 2, n: 'PB3' }, { num: 3, n: 'PB4' }, { num: 4, n: 'GND', kind: 'gnd' }, { num: 5, n: 'PB0' }, { num: 6, n: 'PB1' }, { num: 7, n: 'PB2' }, { num: 8, n: 'VCC', kind: 'v5' }],
  model: { mcu: { family: 'avr', vcc: 5, led: { pin: 'PB5' }, pwm: ['PB1'] } },
  tests: [{ name: 'blink', props: { code: 'void setup(){ pinMode(PB5, OUTPUT); Serial.begin(9600); Serial.println("hi"); } void loop(){ digitalWrite(PB5, HIGH); delay(100); digitalWrite(PB5, LOW); delay(100); }' }, time: .5, checks: [{ t: .05, pin: 'PB5', approx: 5, tol: .3 }, { t: .15, pin: 'PB5', approx: 0, tol: .3 }, { serial: 'hi' }] }] };
r = A.testPart(mcu); check('custom MCU part validates', r.validation.ok, r.validation.errors); check('custom MCU runs its firmware (pins + serial)', r.ok, r.tests);
check('custom MCU shows up as a board (code editor)', !!V.DEFS.TINY_MCU.board && V.DEFS.TINY_MCU.props.some(p => p.key === 'code') && V.DEFS.TINY_MCU.group === 'mcu');
const bad = A.validatePart({ type: 'BAD_MCU', pins: [{ n: 'A' }, { n: 'GND', kind: 'gnd' }], model: { mcu: { family: 'z80', led: { pin: 'NOPE' } } } });
check('MCU validation errors have paths', !bad.ok && bad.errors.some(e => e.path === 'model.mcu.family') && bad.errors.some(e => /led/.test(e.path)), bad.errors);
// ---- ratings ----
const rat = { type: 'RATED', pins: [{ n: 'VCC', side: 'T' }, { n: 'GND', kind: 'gnd', side: 'B' }], ratings: [{ pin: 'VCC', min: 4.5, max: 5.5, abs: 7, note: 'datasheet 6.1' }], model: { subckt: { components: [{ ref: 'R1', type: 'R', props: { value: '1k' }, pins: { 1: 'VCC', 2: 'GND' } }] } } };
check('ratings register', A.registerPart(rat).ok);
const run = v => { const B = V.makeBuilder(); B.add('V', 0, 0, 0, { value: v }); B.add('RATED', 20, 0, 0, {}); B.add('GND', 0, 8); B.L('V1.+', 'U1.VCC'); B.L('V1.−', 'GND1.GND'); return V.runProject(B.S, { time: .01 }).warnings.join('|'); };
check('no warning inside the recommended range', run('5') === ''); check('recommended range exceeded → info note', /ℹ/.test(run('6')), run('6')); check('absolute maximum exceeded → warning', /⚠/.test(run('9')), run('9'));
summary('plugin parts / packages, MCU, ratings');
