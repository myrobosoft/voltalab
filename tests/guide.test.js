// Verifies that the examples written in the AI guides really work (documentation must not lie).
const V = require('./lib.js'), { check, summary } = V, path = require('path');
const proj = { format: 'voltalab', version: 2, name: 'guide demo',
  components: [{ ref: 'UNO1', type: 'UNO', props: { lang: 'cpp', code: 'const int B=2; void setup(){ Serial.begin(9600); pinMode(13,OUTPUT); pinMode(B,INPUT_PULLUP);} void loop(){ digitalWrite(13, digitalRead(B)==LOW); if (digitalRead(B)==LOW) Serial.println("pressed"); delay(50);}' } }, { ref: 'R1', type: 'R', props: { value: '330' } }, { ref: 'LED1', type: 'LED', props: { color: 'red' } }, { ref: 'SB1', type: 'BTN' }, { ref: 'GND1', type: 'GND' }, { ref: 'GND2', type: 'GND' }],
  links: [['UNO1.D13', 'R1.1'], ['R1.2', 'LED1.A'], ['LED1.K', 'GND1.GND'], ['UNO1.D2', 'SB1.1'], ['SB1.2', 'GND2.GND']],
  sim: { dt: 'auto', integrator: 'be', temp: 27 },
  tests: [{ name: 'LED follows the button', checks: [{ t: .3, led: 'LED1', on: false }, { t: .8, led: 'LED1', on: true }, { t: .8, serial: 'UNO1', contains: 'pressed' }, { t: 1.4, led: 'LED1', on: false }], events: [{ t: .5, press: 'SB1' }, { t: 1.1, press: 'SB1', down: false }] }] };
const res = V.runTests(V.normalizeProject(JSON.stringify(proj)));
check('guide example project passes its own tests (press/release events, led, serial)', res.every(t => t.pass), res.map(t => t.checks.filter(c => !c.pass)));
const text = require('child_process').execFileSync('node', [path.join(process.env.VOLTALAB_DIST || path.join(__dirname, '..', 'dist'), 'voltalab-cli.js'), '--ai-guide'], { encoding: 'utf8' });
check('--ai-guide contains guide, format, boards and catalog', /project guide/i.test(text) && /### BLUEPILL/.test(text) && /"NPN"/.test(text) && /Project JSON format/.test(text), text.length);
check('--ai-guide includes the parts playbook when the plugin is present', V.listPlugins().some(p => p.id === 'parts') ? /datasheet → part/i.test(text) : true);
summary('guides');
