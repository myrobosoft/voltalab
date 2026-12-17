// Firmware must not reach host globals; legitimate code must keep working.
const V = require('./lib.js'), { check, summary } = V;
const run = (type, code, lang) => { const B = V.makeBuilder(), c = B.add(type, 12, 14, 0, { code, lang: lang || 'cpp' }); const r = V.runProject(B.S, { time: .1 }); return { r, out: (r.serial && r.serial[c.name]) || '', err: (r.errors || []).join('|') }; };
const t = (code, lang, type) => run(type || 'ESP32', code, lang);
let x = t('void setup(){ Serial.begin(9600); Serial.println(typeof process); Serial.println(typeof globalThis); Serial.println(typeof fetch); Serial.println(typeof window); } void loop(){}');
check('C++: process / globalThis / fetch / window are not visible (undefined)', x.out.trim().split('\n').every(l => l === 'undefined'), x.out + x.err);
x = t('Serial.begin(9600); Serial.println(typeof process + " " + typeof document + " " + typeof localStorage);', 'js');
check('JS: process / document / localStorage are not visible', x.out.trim().startsWith('undefined undefined undefined'), x.out + x.err);
for (const [name, code] of [['[].constructor.constructor', 'var f = [].constructor.constructor("return process")(); Serial.println(typeof f);'], ['["constructor"]', 'var f = [] ["constructor"]; Serial.println(1);'], ['string concat key (literal)', 'var k = "con" + "structor"; var f = []["con" + "structor"];'], ['__proto__', 'var p = {}.__proto__; Serial.println(1);'], ['eval', 'eval("1+1");'], ['Function', 'var f = Function("return 1"); Serial.println(f());'], ['template key', 'var f = [][`constructor`];']]) {
  const r = t(code, 'js'); check('JS escape blocked: ' + name, /محدودیت امنیتی|ساخت نام/.test(r.err) || /undefined|not a function|is not defined/.test(r.err + r.out), r.err + '|' + r.out); }
x = t('void setup(){ Serial.begin(9600); int window = 5; int top = 2; int parent = 3; Serial.println(window + top + parent); } void loop(){}');
check('legit variables named window/top/parent still work', x.out.trim() === '10', x.out + x.err);
x = t('import time\ntop = 4\nopen_ = 1\nprint(top, open_)', 'py', 'PICO'); check('MicroPython "import" and names like top still work', x.out.trim().startsWith('4 1'), x.out + x.err);
check('all built-in examples still run (no false positives)', V.EXAMPLES.every(ex => { const r = V.runProject(ex.build(), { time: .05 }); return !(r.errors || []).some(e => /محدودیت امنیتی/.test(e)); }));
summary('firmware sandbox');
