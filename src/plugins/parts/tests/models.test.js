const V = require('../../../../tests/lib.js'), { check, summary } = V, A = V.PLUGIN_API;
const T = id => JSON.parse(JSON.stringify(A.partTemplates().find(t => t.id === id).part));
const sim = (setup, time, checks) => { const B = V.makeBuilder(); setup(B); return V.runProject(B.S, { time, checks }); };
// subckt
check('register RC', A.registerPart(T('subckt-rc')).ok);
let r = sim(b => { b.add('V', 0, 0, 0, { value: '5' }); b.add('RC_FILTER', 20, 0, 0, { r: '2k', c: '50n' }); b.add('GND', 0, 6); b.L('V1.+', 'U1.IN'); b.L('V1.−', 'GND1.GND'); b.L('U1.GND', 'GND1.GND'); }, .002, [{ t: .001, v: 'U1.OUT' }, { t: .001, v: 'U1~R1.2' }]);
check('RC settles to 5V', Math.abs(r.checks[0].got - 5) < .02, r.checks[0].got); check('child pins addressable (U1~R1.2)', Math.abs(r.checks[1].got - 5) < .02);
// behavioural source
A.registerPart(T('amp-clip'));
const amp = vin => sim(b => { b.add('V', 0, 0, 0, { value: vin }); b.add('AMP_CLIP', 20, 0, 0, {}); b.add('R', 40, 0, 0, { value: '10k' }); b.add('GND', 0, 6); b.add('GND', 50, 6); b.L('V1.+', 'U1.IN'); b.L('V1.−', 'GND1.GND'); b.L('U1.GND', 'GND1.GND'); b.L('U1.OUT', 'R1.1'); b.L('R1.2', 'GND2.GND'); }, .001, [{ t: .0009, v: 'U1.OUT' }]).checks[0].got;
check('amp linear 0.2V→2V', Math.abs(amp('0.2') - 2) < .01); check('amp clips at 5V', Math.abs(amp('1') - 5) < .01);
// logic
A.registerPart(T('dff')); A.registerPart(T('counter4'));
const clk = { wave: 'square', amp: '2.5', offset: '2.5', freq: '1000' };
r = sim(b => { b.add('V', 0, 0, 0, { value: '5' }); b.add('ACV', 0, 10, 0, clk); b.add('DFF', 24, 5, 0, {}); b.add('GND', 0, 18); b.L('V1.+', 'U1.VCC'); b.L('V1.+', 'U1.D'); b.L('V1.−', 'GND1.GND'); b.L('U1.GND', 'GND1.GND'); b.L('FG1.+', 'U1.CLK'); b.L('FG1.−', 'GND1.GND'); }, .003, [{ t: .0001, v: 'U1.Q' }, { t: .0021, v: 'U1.Q' }, { t: .0021, v: 'U1.QN' }]);
check('DFF: Q low before first edge, high after', r.checks[0].got < .3 && r.checks[1].got > 4.5 && r.checks[2].got < .5, r.checks.map(c => c.got));
r = sim(b => { b.add('V', 0, 0, 0, { value: '5' }); b.add('ACV', 0, 10, 0, clk); b.add('COUNTER4', 24, 5, 0, {}); b.add('GND', 0, 18); b.L('V1.+', 'U1.VCC'); b.L('V1.−', 'GND1.GND'); b.L('U1.GND', 'GND1.GND'); b.L('FG1.+', 'U1.CLK'); b.L('FG1.−', 'GND1.GND'); b.L('U1.RST', 'GND1.GND'); }, .0065, [{ t: .0065, v: 'U1.Q1' }, { t: .0065, v: 'U1.Q2' }, { t: .0065, partstate: 'U1', var: 'cnt' }]);
check('counter reaches 6 (Q1,Q2 high)', r.checks[0].got > 4.5 && r.checks[1].got > 4.5 && r.checks[2].got === 6, r.checks.map(c => c.got));
// validation
const bad = A.validatePart({ type: 'bad type', pins: [{ n: 'A' }, { n: 'A' }], props: [{ key: 'x', type: 'num', default: 'abc' }], model: { sources: [{ type: 'V', out: ['ZZ'], expr: 'gain*2' }], logic: { outputs: { A: 'q +' }, state: { q: 1 } } } });
check('invalid part reports ≥5 errors with paths', !bad.ok && bad.errors.length >= 5 && bad.errors.every(e => e.path && e.msg), bad.errors.length);
check('built-in type name rejected', !A.validatePart({ type: 'NPN', pins: [{ n: 'A' }] }).ok);
check('subckt cannot contain itself', !A.validatePart({ type: 'SELFY', pins: [{ n: 'A' }], model: { subckt: { components: [{ ref: 'X', type: 'SELFY', pins: { A: 'A' } }] } } }).ok);
// project round trip
const S = V.normalizeProject(JSON.stringify(V.exportProject((() => { const B = V.makeBuilder(); B.add('AMP_CLIP', 4, 4, 0, {}); return B.S; })())));
check('export embeds used parts', (V.exportProject(S).parts || []).some(p => p.type === 'AMP_CLIP'));
summary('plugin parts / models');
