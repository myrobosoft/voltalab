/* ---- بردهای STM32: Blue Pill (F103C8) و Nucleo-64 F401RE ---- */
const stmNum = n => { const m = /^P([A-H])(\d+)$/.exec(n); return m ? (m[1].charCodeAt(0) - 65) * 16 + +m[2] : null; };
const stmNames = (extra) => { const o = Object.assign({}, extra); for (const port of 'ABC') for (let i = 0; i < 16; i++) o['P' + port + i] = stmNum('P' + port + i); for (let i = 0; i < 3; i++) o['PD' + i] = stmNum('PD' + i); return o; };
D('BLUEPILL', {
  label: 'STM32 Blue Pill (F103C8)', group: 'mcu', prefix: 'BP', bb: [-4.2, -11, 4.2, 10.4], body: [-3, -10.6, 3, 9.8], vcc: 3.3,
  pins: boardPins(['PB12', 'PB13', 'PB14', 'PB15', 'PA8', 'PA9', 'PA10', 'PA11', 'PA12', 'PA15', 'PB3', 'PB4', 'PB5', 'PB6', 'PB7', 'PB8', 'PB9', '5V', 'GND', '3V3'], ['GND', 'GND', '3V3', 'NRST', 'PB11', 'PB10', 'PB1', 'PB0', 'PA7', 'PA6', 'PA5', 'PA4', 'PA3', 'PA2', 'PA1', 'PA0', 'PC15', 'PC14', 'PC13', 'VBAT'], [], [], { xl: 4, yl: -10, yr: -10, xt: 0, yt: 0, yb: 0, a: 0 }),
  props: [P('code', 'کد', 'code', '')], lbl: () => ''
});
{ const A = ['PA0', 'PA1', 'PA2', 'PA3', 'PA4', 'PA5', 'PA6', 'PA7', 'PB0', 'PB1'], an = {}; A.forEach((p, i) => { an['A' + i] = stmNum(p); });
  DEFS.BLUEPILL.board = { family: 'stm32', vcc: 3.3, adcBits: 12, pwmBits: 8, pwmFreq: 1000, pwm: ['PA0', 'PA1', 'PA2', 'PA3', 'PA6', 'PA7', 'PA8', 'PA9', 'PA10', 'PB0', 'PB1', 'PB6', 'PB7', 'PB8', 'PB9'].map(stmNum), led: { pin: stmNum('PC13'), activeLow: true }, i2c: { sda: stmNum('PB7'), scl: stmNum('PB6') }, spi: { mosi: stmNum('PA7'), miso: stmNum('PA6'), sck: stmNum('PA5') }, console: null,
    uarts: [{ name: 'Serial1', tx: stmNum('PA9'), rx: stmNum('PA10'), baud: 115200 }, { name: 'Serial2', tx: stmNum('PA2'), rx: stmNum('PA3'), baud: 115200 }, { name: 'Serial3', tx: stmNum('PB10'), rx: stmNum('PB11'), baud: 115200 }], names: stmNames(an), alias: { LED: stmNum('PC13') }, numPrefix: 'p', langs: ['cpp', 'py', 'js'], hal: true }; }
const NUC_D = { D0: 'PA3', D1: 'PA2', D2: 'PA10', D3: 'PB3', D4: 'PB5', D5: 'PB4', D6: 'PB10', D7: 'PA8', D8: 'PA9', D9: 'PC7', D10: 'PB6', D11: 'PA7', D12: 'PA6', D13: 'PA5', D14: 'PB9', D15: 'PB8', A0: 'PA0', A1: 'PA1', A2: 'PA4', A3: 'PB0', A4: 'PC1', A5: 'PC0' };
D('NUCLEO_F401RE', {
  label: 'STM32 Nucleo-F401RE', group: 'mcu', prefix: 'NUC', bb: [-4.2, -10.2, 4.2, 9.6], body: [-3, -9.8, 3, 9], vcc: 3.3,
  pins: boardPins(['3V3', '5V', 'GND', 'GND', 'VIN', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5'], ['D15', 'D14', 'AREF', 'GND', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'], [], [], { xl: 4, yl: -4, yr: -9, xt: 0, yt: 0, yb: 0, a: 0 }),
  props: [P('code', 'کد', 'code', '')], lbl: () => ''
});
DEFS.NUCLEO_F401RE.pins.forEach(p => { const st = NUC_D[p.n]; if (st) { p.num = stmNum(st); p.alias = [st]; } });
{ const nm = stmNames({}); for (const [k, v] of Object.entries(NUC_D)) nm[k] = stmNum(v);
  DEFS.NUCLEO_F401RE.board = { family: 'stm32', vcc: 3.3, adcBits: 12, pwmBits: 8, pwmFreq: 1000, pwm: ['D3', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D14', 'D15', 'A0', 'A1'].map(k => stmNum(NUC_D[k])), led: { pin: stmNum('PA5') }, i2c: { sda: stmNum('PB9'), scl: stmNum('PB8') }, spi: { mosi: stmNum('PA7'), miso: stmNum('PA6'), sck: stmNum('PA5') }, console: { rx: stmNum('PA3'), tx: stmNum('PA2') },
    uarts: [{ name: 'Serial1', tx: stmNum('PA9'), rx: stmNum('PA10'), baud: 115200 }, { name: 'Serial6', tx: stmNum('PA11'), rx: stmNum('PA12'), baud: 115200 }], names: nm, alias: { LED: stmNum('PA5') }, numPrefix: 'd', langs: ['cpp', 'py', 'js'], hal: true }; }

//  STM32F103x8/xB (DS5319، جدول ۵ pin definitions ، جدول ۶–۷ حداکثر مطلق): پایه‌ی غیر-FT تا ۴٫۰V ؛ پایه‌ی FT (مقاوم به ۵V): PA8–PA15 ، PB2–PB4 ، PB6–PB15 (PB5 FT نیست!) ؛
//  جریان هر پایه ±۲۵mA ؛ مجموع VDD/VSS ۱۵۰mA ؛ PC13–PC15 از طریق کلید تغذیه: حداکثر ۳mA و ≤۲MHz (یادداشت ۵ جدول ۵) ؛ VOL مشخص‌شده در ۸mA
{ const ft = [...Array.from({ length: 8 }, (_, i) => 'PA' + (8 + i)), 'PB2', 'PB3', 'PB4', ...Array.from({ length: 10 }, (_, i) => 'PB' + (6 + i))].map(stmNum), low3 = { iRec: 3e-3, iAbs: 3e-3 };
  DEFS.BLUEPILL.board.limits = { vmax: 4.0, vmaxFt: 5.5, ft, vmin: -0.5, iRec: 8e-3, iAbs: 25e-3, iTotalAbs: 150e-3, pin: { [stmNum('PC13')]: low3, [stmNum('PC14')]: low3, [stmNum('PC15')]: low3 }, verified: true, src: 'STM32F103x8 DS5319 جدول ۵–۷ ، ص ۲۸–۳۷', note: 'غیر-FT تا ۴V ؛ FT تا ۵٫۵V ؛ PC13–15 حداکثر ۳mA' };
  Object.assign(DEFS.BLUEPILL.board, { rout: 50, rpu: 40e3, rpd: 40e3 }); Object.assign(DEFS.NUCLEO_F401RE.board, { rout: 50, rpu: 40e3, rpd: 40e3 });
  DEFS.NUCLEO_F401RE.board.limits = { vmax: 4.0, vmaxFt: 5.5, ft: Object.values(NUC_D).map(stmNum), vmin: -0.5, iRec: 8e-3, iAbs: 25e-3, verified: false, src: 'STM32F401 (تأییدنشده)', note: 'پایه‌های FT تا ۵٫۵V' }; }
