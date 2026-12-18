const V = require('../../../../tests/lib.js'), { check, summary } = V, A = V.PLUGIN_API;
const T = id => JSON.parse(JSON.stringify(A.partTemplates().find(t => t.id === id).part));
for (const id of ['mcp3008-dip16', 'max31855-module', 'max31855k-so8']) { const r = A.registerPart(T(id)); check(id + ' registers', r.ok, r.errors); }
// ---- MCP3008 read by hardware SPI on an Uno ----
{
  const code = `#include <SPI.h>
const int CS = 10;
int readAdc(int ch){ digitalWrite(CS, LOW); SPI.transfer(1); int hi = SPI.transfer((8 + ch) << 4) & 3; int lo = SPI.transfer(0); digitalWrite(CS, HIGH); return (hi << 8) | lo; }
void setup(){ Serial.begin(9600); pinMode(CS, OUTPUT); digitalWrite(CS, HIGH); SPI.begin(); Serial.println(readAdc(0)); Serial.println(readAdc(3)); Serial.println(readAdc(7)); }
void loop(){}`;
  const B = V.makeBuilder(); B.add('UNO', 12, 14, 0, { code }); B.add('MCP3008_DIP16', 44, 12, 0, {}); B.add('V', 70, 4, 0, { value: '2.5' }); B.add('V', 70, 14, 0, { value: '1' }); B.add('GND', 70, 24); B.add('GND', 56, 30);
  B.L('UNO1.D13', 'U1.CLK'); B.L('UNO1.D11', 'U1.DIN'); B.L('UNO1.D12', 'U1.DOUT'); B.L('UNO1.D10', 'U1.CS'); B.L('UNO1.5V', 'U1.VDD'); B.L('UNO1.5V', 'U1.VREF'); B.L('V1.+', 'U1.CH0'); B.L('V2.+', 'U1.CH3'); B.L('V1.−', 'GND1.GND'); B.L('V2.−', 'GND1.GND'); B.L('U1.DGND', 'GND2.GND'); B.L('U1.AGND', 'GND2.GND');
  const rep = V.runProject(B.S, { time: .4 }), o = (rep.serial.UNO1 || '').trim().split('\n').map(Number);
  check('SPI.transfer: CH0 = 2.5 V / 5 V → 512 (code = 1024·Vin/VREF)', o[0] === 512, [rep.errors, o]); check('CH3 = 1 V → 204', o[1] === 204, o); check('unconnected CH7 → 0', o[2] === 0, o);
}
// ---- MCP3008 full scale and zero (code is clipped to 1023) ----
{
  const code = `#include <SPI.h>
int rd(int ch){ digitalWrite(10, LOW); SPI.transfer(1); int hi = SPI.transfer((8 + ch) << 4) & 3; int lo = SPI.transfer(0); digitalWrite(10, HIGH); return (hi << 8) | lo; }
void setup(){ Serial.begin(9600); pinMode(10, OUTPUT); digitalWrite(10, HIGH); SPI.begin(); Serial.println(rd(0)); Serial.println(rd(1)); }
void loop(){}`;
  const B = V.makeBuilder(); B.add('UNO', 12, 14, 0, { code }); B.add('MCP3008_DIP16', 44, 12, 0, {}); B.add('V', 70, 4, 0, { value: '5' }); B.add('GND', 70, 24); B.add('GND', 56, 30);
  B.L('UNO1.D13', 'U1.CLK'); B.L('UNO1.D11', 'U1.DIN'); B.L('UNO1.D12', 'U1.DOUT'); B.L('UNO1.D10', 'U1.CS'); B.L('UNO1.5V', 'U1.VDD'); B.L('UNO1.5V', 'U1.VREF'); B.L('V1.+', 'U1.CH0'); B.L('V1.−', 'GND1.GND'); B.L('U1.CH1', 'GND2.GND'); B.L('U1.DGND', 'GND2.GND'); B.L('U1.AGND', 'GND2.GND');
  const rep = V.runProject(B.S, { time: .4 }), o = (rep.serial.UNO1 || '').trim().split('\n').map(Number); check('MCP3008: Vin = VREF clips to 1023, 0 V → 0', o[0] === 1023 && o[1] === 0, [rep.errors, o]);
}
// ---- MAX31855: 32-bit frame vs the datasheet (19-5793 Rev 2, Tables 2–5) ----
{
  const code = `#include <SPI.h>
void setup(){ Serial.begin(9600); pinMode(10, OUTPUT); digitalWrite(10, HIGH); SPI.begin(); delay(10);
  digitalWrite(10, LOW); int b0 = SPI.transfer(0), b1 = SPI.transfer(0), b2 = SPI.transfer(0), b3 = SPI.transfer(0); digitalWrite(10, HIGH);
  Serial.println(b0); Serial.println(b1); Serial.println(b2); Serial.println(b3); }
void loop(){}`;
  // wiring: 'float' = floating thermocouple (correct), 'gnd' = T- tied to GND, 'vcc' = T+ tied to VCC, 'open' = nothing on T+/T-
  const frame = (vtc, tamb, wiring, sens) => {
    const B = V.makeBuilder(); B.add('UNO', 12, 14, 0, { code }); B.add('MAX31855_MODULE', 44, 12, 0, sens ? { tamb, sens } : { tamb }); B.add('GND', 44, 30);
    B.L('UNO1.D13', 'U1.SCK'); B.L('UNO1.D12', 'U1.SO'); B.L('UNO1.D10', 'U1.CS'); B.L('UNO1.3V3', 'U1.VCC'); B.L('U1.GND', 'GND1.GND');
    if (wiring !== 'open') { B.add('V', 70, 4, 0, { value: String(vtc) }); B.L('V1.+', 'U1.T+'); B.L('V1.−', 'U1.T-'); if (wiring === 'gnd') B.L('U1.T-', 'GND1.GND'); if (wiring === 'vcc') B.L('U1.T+', 'UNO1.3V3'); }
    const rep = V.runProject(B.S, { time: .4 }); const o = (rep.serial.UNO1 || '').trim().split('\n').map(Number); const w = (o[0] << 24 | o[1] << 16 | o[2] << 8 | o[3]) >>> 0;
    return { tc: ((w >>> 18) & 0x3FFF), fault: (w >>> 16) & 1, ci: (w >>> 4) & 0xFFF, scv: (w >>> 2) & 1, scg: (w >>> 1) & 1, oc: w & 1, res17: (w >>> 17) & 1, res3: (w >>> 3) & 1, errors: rep.errors };
  };
  const uV = tc => tc * 41.276e-6;   // thermocouple voltage for a given (T_hot − T_cold)
  let f = frame(uV(25), 0, 'float'); check('Table 4: +25.00 °C → D[31:18] = 0000 0001 1001 00 (100)', f.tc === 100 && f.fault === 0 && f.res17 === 0 && f.res3 === 0, f);
  f = frame(uV(100.75), 0, 'float'); check('Table 4: +100.75 °C → 0000 0110 0100 11 (403)', f.tc === 403, f);
  f = frame(uV(-0.25), 0, 'float'); check('Table 4: −0.25 °C → 1111 1111 1111 11', f.tc === 0x3FFF, f);
  f = frame(uV(-250), 0, 'float'); check('Table 4: −250.00 °C → 1111 0000 0110 00', f.tc === 0x3C18, f);
  f = frame(uV(1000), 0, 'float'); check('Table 4: +1000.00 °C → 0011 1110 1000 00 (4000)', f.tc === 4000, f);
  f = frame(0, 25, 'float'); check('Table 5: internal +25.0000 °C → 0001 1001 0000 (400)', f.ci === 400, f);
  f = frame(0, -55, 'float'); check('Table 5: internal −55.0000 °C → 1100 1001 0000', f.ci === 0xC90, f);
  f = frame(0, 100.5625, 'float'); check('Table 5: +100.5625 °C → 0110 0100 1001', f.ci === 0x649, f);
  f = frame(uV(100), 25, 'float'); check('cold-junction compensation: V for ΔT = 100 °C with the device at 25 °C → 125.00 °C (500)', f.tc === 500, f);
  f = frame(57.953e-6 * 100, 0, 'float', 57.953); check('J-type version (57.953 µV/°C, Table 1): 100 °C → 400 LSB', f.tc === 400, f);
  f = frame(76.373e-6 * 100, 0, 'float', 76.373); check('E-type version (76.373 µV/°C): 100 °C → 400 LSB', f.tc === 400, f);
  f = frame(0, 25, 'open'); check('T+ and T− unconnected: D31 = 0, D[30:18] all ones (8191), fault D16 = 1 and OC D0 = 1', f.tc === 8191 && f.fault === 1 && f.oc === 1 && f.scg === 0 && f.scv === 0, f);
  f = frame(uV(10), 25, 'gnd'); check('T− shorted to GND: SCG (D1) = 1 and fault (D16) = 1', f.scg === 1 && f.fault === 1 && f.oc === 0, f);
  f = frame(uV(10), 25, 'vcc'); check('T+ shorted to VCC: SCV (D2) = 1 and fault (D16) = 1', f.scv === 1 && f.fault === 1, f);
}
// ---- MCP3008 vs DS21295C: differential mode (Table 5-2) and LSB-first continuation (Figure 5-2) ----
{
  const build = (code, vch0, vch1) => { const B = V.makeBuilder(); B.add('UNO', 12, 14, 0, { code }); B.add('MCP3008_DIP16', 44, 12, 0, {}); B.add('V', 70, 4, 0, { value: String(vch0) }); B.add('V', 70, 12, 0, { value: String(vch1) }); B.add('GND', 70, 24); B.add('GND', 56, 30);
    B.L('UNO1.D13', 'U1.CLK'); B.L('UNO1.D11', 'U1.DIN'); B.L('UNO1.D12', 'U1.DOUT'); B.L('UNO1.D10', 'U1.CS'); B.L('UNO1.5V', 'U1.VDD'); B.L('UNO1.5V', 'U1.VREF'); B.L('V1.+', 'U1.CH0'); B.L('V2.+', 'U1.CH1'); B.L('V1.−', 'GND1.GND'); B.L('V2.−', 'GND1.GND'); for (const c of ['CH2', 'CH3', 'CH4', 'CH5', 'CH6', 'CH7', 'DGND', 'AGND']) B.L('U1.' + c, 'GND2.GND');
    const r = V.runProject(B.S, { time: .4 }); return { out: (r.serial.UNO1 || '').trim().split('\n').map(Number), errors: r.errors }; };
  const head = 'void setup(){ Serial.begin(9600); pinMode(10, OUTPUT); digitalWrite(10, HIGH); SPI.begin(); delay(5); digitalWrite(10, LOW); ';
  // differential 000 = CH0(IN+) − CH1(IN−) ; 001 = CH1(IN+) − CH0(IN−) → negative is clipped to 0 (pseudo-differential)
  let o = build('#include <SPI.h>\n' + head + 'SPI.transfer(1); int a = SPI.transfer(0x00) & 3; int b = SPI.transfer(0); digitalWrite(10, HIGH); Serial.println((a << 8) | b); digitalWrite(10, LOW); SPI.transfer(1); a = SPI.transfer(0x10) & 3; b = SPI.transfer(0); digitalWrite(10, HIGH); Serial.println((a << 8) | b); } void loop(){}', 2.0, 0.5);
  check('Table 5-2: differential 000 → CH0 = IN+, CH1 = IN−: (2.0 − 0.5) V → ⌊1.5/5·1024⌋ = 307, and the reversed pair 001 clips to 0', o.out[0] === 307 && o.out[1] === 0, o);
  // Figure 5-2: after B0 the device clocks the result LSB first (B1..B9) while CS stays low; B1..B8 appear in the 4th byte
  const C = Math.floor(3.0 / 5 * 1024);   // 614 = 0b1001100110
  o = build('#include <SPI.h>\n' + head + 'SPI.transfer(1); int a = SPI.transfer(0x80) & 3; int b = SPI.transfer(0); int c = SPI.transfer(0); digitalWrite(10, HIGH); Serial.println((a << 8) | b); Serial.println(c); } void loop(){}', 3.0, 0);
  let want4 = 0; for (let i = 1; i <= 8; i++) want4 = (want4 << 1) | ((C >> i) & 1);
  check('Figure 5-2: 3.0 V → code ' + C + '; with CS held low the 4th byte carries B1..B8 (LSB first) = ' + want4, o.out[0] === C && o.out[1] === want4, [o, C, want4]);
}
// ---- validation messages ----
const bad = A.validatePart({ type: 'BAD_SPI', pins: [{ n: 'CLK' }, { n: 'CS' }, { n: 'DO' }], model: { spi: { sck: 'CLK', cs: 'NOPE', miso: 'DO', mode: 5, in: [{ name: 'x', bit: -1, len: 99 }] } } });
check('spi validation: wrong pin / mode / field are reported with paths', !bad.ok && bad.errors.some(e => /mode/.test(e.path)) && bad.errors.some(e => /model\.spi\.in/.test(e.path)), bad.errors);
summary('plugin parts / SPI devices');
