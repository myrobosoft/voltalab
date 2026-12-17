const V = require('../../../../tests/lib.js'), { check, summary } = V, A = V.PLUGIN_API;
const T = id => JSON.parse(JSON.stringify(A.partTemplates().find(t => t.id === id).part));
for (const id of ['neo6m-gps', 'at-module', 'mhz19-co2']) { const r = A.registerPart(T(id)); check(id + ' registers', r.ok, r.errors); }
const wire = (B, type, vcc) => { B.add(type, 46, 12, 0, {}); B.add('GND', 46, 30); B.L('ESP1.G16', 'U1.' + (type === 'MHZ19_CO2' ? 'TX' : 'TXD')); B.L('ESP1.G17', 'U1.' + (type === 'MHZ19_CO2' ? 'RX' : 'RXD')); B.L('ESP1.' + vcc, 'U1.' + (type === 'MHZ19_CO2' ? 'VIN' : 'VCC')); B.L('U1.GND', 'GND1.GND'); };
const run = (code, type, vcc, t) => { const B = V.makeBuilder(); B.add('ESP32', 12, 14, 0, { code }); wire(B, type, vcc || '3V3'); const r = V.runProject(B.S, { time: t || 2 }); return { r, s: r.serial.ESP1 || '' }; };
// GPS: NMEA sentences with valid checksum
{
  const { r, s } = run('void setup(){ Serial.begin(115200); Serial2.begin(9600); delay(1500); String t = ""; while (Serial2.available()) { char c = Serial2.read(); t += c; } Serial.print(t); } void loop(){}', 'NEO6M_GPS', '3V3', 2);
  const lines = s.split(/\r?\n/).filter(l => l.startsWith('$')); check('GPS prints GPGGA and GPRMC sentences', lines.some(l => l.startsWith('$GPGGA')) && lines.some(l => l.startsWith('$GPRMC')), [r.errors, s]);
  const ok = l => { const i = l.indexOf('*'); let x = 0; for (let k = 1; k < i; k++) x ^= l.charCodeAt(k); return x.toString(16).toUpperCase().padStart(2, '0') === l.slice(i + 1, i + 3); };
  check('NMEA checksum is correct', lines.length > 0 && lines.every(ok), lines); check('coordinates 48.1173° → 4807.0380', /GPGGA,123519,4807\.0380,N,01131\.0020,E/.test(s) || /4807\.0380,N/.test(s), s.slice(0, 120));
}
// AT module: command / reply
{
  const { r, s } = run('void setup(){ Serial.begin(115200); Serial2.begin(9600); Serial2.print("AT\\r\\n"); delay(200); Serial2.print("AT+COUNT?\\r\\n"); delay(300); while (Serial2.available()) Serial.write(Serial2.read()); } void loop(){}', 'AT_MODULE', '3V3', 1);
  check('AT → OK and AT+COUNT? → +COUNT:2', /OK/.test(s) && /\+COUNT:2/.test(s), [r.errors, s]);
}
// MH-Z19B binary protocol
{
  const { r, s } = run('void setup(){ Serial.begin(115200); Serial2.begin(9600); uint8_t cmd[9] = {0xFF,0x01,0x86,0,0,0,0,0,0x79}; for (int i=0;i<9;i++) Serial2.write(cmd[i]); delay(300); int b[9]; int n=0; while (Serial2.available() && n<9) b[n++] = Serial2.read(); Serial.println(n); Serial.println(b[2]*256+b[3]); Serial.println(b[8]); } void loop(){}', 'MHZ19_CO2', '5V', 1);
  const o = s.trim().split('\n').map(Number); check('MH-Z19B: 9-byte reply, 800 ppm', o[0] === 9 && o[1] === 800, [r.errors, s]); check('checksum byte = (256 − (0x86+HH+LL)) mod 256 = 0x62... computed', o[2] === (256 - ((0x86 + 3 + 32) % 256)) % 256, o);
}
// unpowered device stays silent
{ const B = V.makeBuilder(); B.add('ESP32', 12, 14, 0, { code: 'void setup(){ Serial.begin(115200); Serial2.begin(9600); delay(1500); Serial.println(Serial2.available()); } void loop(){}' }); B.add('NEO6M_GPS', 46, 12, 0, {}); B.add('GND', 46, 30); B.L('ESP1.G16', 'U1.TXD'); B.L('U1.GND', 'GND1.GND');
  const r = V.runProject(B.S, { time: 2 }); check('unpowered GPS sends nothing', (r.serial.ESP1 || '').trim() === '0', r.serial.ESP1); }
const bad = A.validatePart({ type: 'BAD_UART', pins: [{ n: 'RXD' }, { n: 'TXD' }], model: { uart: { rx: 'RXD', tx: 'NOPE', baud: 5, on: [{ reply: 'x' }], emit: [{ every: 1, text: 'a{bad(}' }] } } });
check('uart validation reports paths', !bad.ok && bad.errors.some(e => /uart\.tx/.test(e.path)) && bad.errors.some(e => /uart\.baud/.test(e.path)) && bad.errors.some(e => /uart\.on\[0\]/.test(e.path)), bad.errors);
summary('plugin parts / UART devices');
