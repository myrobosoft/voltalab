const V = require('../../../../tests/lib.js'), { check, summary } = V, A = V.PLUGIN_API;
const part = JSON.parse(JSON.stringify(A.partTemplates().find(t => t.id === 'i2c-temp').part)); check('register I2C part', A.registerPart(part).ok);
const code = `#include <Wire.h>
void setup(){ Serial.begin(115200); Wire.begin(); delay(10);
  Wire.beginTransmission(0x48); Wire.write(0x02); Wire.write(0x60); Wire.endTransmission();
  Wire.beginTransmission(0x48); Wire.write(0x0F); Wire.endTransmission(); Wire.requestFrom(0x48, 1); Serial.println(Wire.read());
  Wire.beginTransmission(0x48); Wire.write(0x02); Wire.endTransmission(); Wire.requestFrom(0x48, 1); Serial.println(Wire.read());
  Wire.beginTransmission(0x48); Wire.write(0x00); Wire.endTransmission(); Wire.requestFrom(0x48, 2); int16_t raw = Wire.read() << 8 | Wire.read(); Serial.println(raw / 16.0);
  Wire.beginTransmission(0x49); Serial.println(Wire.endTransmission()); }
void loop(){}`;
const B = V.makeBuilder(); B.add('ESP32', 12, 14, 0, { code }); B.add('TMP_I2C', 40, 10, 0, { offset: '1.5' }); B.add('V', 50, 20, 0, { value: '0.25' }); B.add('GND', 50, 26);
B.L('ESP1.G21', 'U1.SDA'); B.L('ESP1.G22', 'U1.SCL'); B.L('ESP1.3V3', 'U1.VCC'); B.L('V1.+', 'U1.AIN'); B.L('V1.−', 'GND1.GND');
const rep = V.runProject(B.S, { time: .3 }), out = rep.serial.ESP1.trim().split('\n');
check('ID register = 0xA5', out[0] === '165', out); check('writable config register stores 0x60', out[1] === '96', out); check('temp from analog pin + offset = 26.50', out[2] === '26.50', out); check('unknown address NACKs (2)', out[3] === '2', out);
summary('plugin parts / i2c');

// ---- INA219: 16-bit word registers (regWidth 2) read by firmware ----
{
  const ina = JSON.parse(JSON.stringify(A.partTemplates().find(t => t.id === 'ina219-module').part)); check('INA219 registers', A.registerPart(ina).ok);
  const code = `#include <Wire.h>
uint16_t rd(uint8_t reg){ Wire.beginTransmission(0x40); Wire.write(reg); Wire.endTransmission(); Wire.requestFrom(0x40, 2); return (Wire.read() << 8) | Wire.read(); }
void setup(){ Serial.begin(115200); Wire.begin(); delay(10);
  Wire.beginTransmission(0x40); Wire.write(0x05); Wire.write(0x01); Wire.write(0x99); Wire.endTransmission();   // Cal = 409
  Serial.println(rd(0x00)); Serial.println(rd(0x01)); Serial.println(rd(0x02) >> 3); Serial.println(rd(0x04)); Serial.println(rd(0x05)); }
void loop(){}`;
  const B2 = V.makeBuilder(); B2.add('ESP32', 12, 14, 0, { code }); B2.add('INA219_MODULE', 40, 10, 0, {}); B2.add('V', 60, 4, 0, { value: '5' }); B2.add('R', 52, 6, 0, { value: '0.1' }); B2.add('R', 56, 14, 0, { value: '4.9' }); B2.add('GND', 60, 20); B2.add('GND', 50, 24);
  B2.L('ESP1.G21', 'U1.SDA'); B2.L('ESP1.G22', 'U1.SCL'); B2.L('ESP1.3V3', 'U1.VCC'); B2.L('V1.+', 'R1.1'); B2.L('V1.+', 'U1.VIN+'); B2.L('R1.2', 'U1.VIN-'); B2.L('R1.2', 'R2.1'); B2.L('R2.2', 'GND1.GND'); B2.L('V1.−', 'GND1.GND');
  const rep = V.runProject(B2.S, { time: .3 }), o = rep.serial.ESP1.trim().split('\n').map(Number);
  check('INA219 config default 0x399F (=14751)', o[0] === 0x399F, o); check('shunt voltage 0.1 V → 10000 LSB (10 µV)', o[1] === 10000, o); check('bus voltage 4.9 V → 1225 LSB (4 mV, truncated: ±1)', Math.abs(o[2] - 1225) <= 1, o); check('current = shunt×Cal/4096 = 998', o[3] === 998, o); check('calibration written 409', o[4] === 409, o);
}
// ---- pin names GPIOn ≡ Gn in references ----
{ A.registerPart(A.partTemplates().find(t => t.id === 'esp32c3-supermini').part);
  const B3 = V.makeBuilder(); B3.add('ESP32C3_SUPERMINI', 20, 10, 0, { code: 'void setup(){} void loop(){}' }); B3.add('V', 4, 10, 0, { value: '3' }); B3.add('GND', 4, 16); B3.L('V1.+', 'U1.GPIO8'); B3.L('V1.−', 'GND1.GND');
  const rr = V.runProject(B3.S, { time: .01, checks: ['U1.GPIO8', 'U1.G8', 'U1.gpio8'].map(v => ({ t: .005, v })) });
  check('GPIO8 / G8 / gpio8 resolve to the same pin (3 V)', rr.checks.every(c => Math.abs(c.got - 3) < .01), rr.checks.map(c => c.got)); }
summary('plugin parts / i2c (word registers)');
