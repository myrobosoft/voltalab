const V = require('../../../../tests/lib.js'), { check, summary } = V, A = V.PLUGIN_API;
const deck = `.param gain0=100
.model D1N4148 D(IS=2.52n RS=0.568 N=1.752)
.model DZ5V1 D(IS=1n BV=5.1 RS=2)
.subckt RCLP in out gnd params: R=1k C=100n
R1 in out {R}
C1 out gnd {C}
.ends
.subckt AMPB inp inn out vcc vee
Rin inp inn 1meg
E1 mid 0 inp inn {gain0}
Rout mid out 100
.ends
.subckt DIVIDER top mid bot params: ratio=0.5
B1 mid bot V=v(top,bot)*ratio
.ends
.subckt LIM in out
D1 in out DZ5V1
S1 in out ctl 0 SW1
.ends
.subckt TOPX a b gnd
X1 a n1 gnd RCLP R=2k
X2 n1 b gnd RCLP
.ends`;
const r = A.spiceImport(deck, { register: true });
check('imports 7 parts', r.parts.length === 7, r.parts.map(p => p.type)); check('all valid', r.results.every(x => x.ok), r.results.filter(x => !x.ok));
check('unsupported S switch → warning', r.warnings.some(w => /S1/.test(w)));
let B = V.makeBuilder(); B.add('V', 0, 0, 0, { value: '5' }); B.add('DIVIDER', 20, 0, 0, { ratio: '0.4' }); B.add('R', 40, 0, 0, { value: '10k' }); B.add('GND', 0, 8); B.add('GND', 50, 8);
B.L('V1.+', 'X1.top'); B.L('V1.−', 'GND1.GND'); B.L('X1.bot', 'GND1.GND'); B.L('X1.mid', 'R1.1'); B.L('R1.2', 'GND2.GND');
let rep = V.runProject(B.S, { time: .001, checks: [{ t: .0009, v: 'X1.mid' }] }); check('B-source divider → 2.0V', Math.abs(rep.checks[0].got - 2) < .01, rep.checks[0].got);
B = V.makeBuilder(); B.add('V', 0, 0, 0, { value: '5' }); B.add('TOPX', 20, 0, 0, {}); B.add('GND', 0, 8); B.L('V1.+', 'X1.a'); B.L('V1.−', 'GND1.GND'); B.L('X1.gnd', 'GND1.GND');
rep = V.runProject(B.S, { time: .01, checks: [{ t: .009, v: 'X1.b' }, { t: .009, v: 'X1~X1~R1.2' }] }); check('nested X subckt chain passes DC', rep.checks.every(c => Math.abs(c.got - 5) < .02), rep.checks.map(c => c.got));
const m = A.spiceImport('.model Q1 NPN(IS=6.7f BF=416)\n', {}); check('stand-alone .model → part', m.parts.length === 1 && m.parts[0].model.subckt.components[0].type === 'NPN');
summary('plugin parts / spice import');
