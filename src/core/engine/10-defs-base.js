/* ---------------- تعریف قطعات ---------------- */
const DEFS = {};
const P = (key, label, type, def, o) => Object.assign({ key, label, type, def }, o || {});
function D(type, o) { o.type = type; DEFS[type] = o; return o; }
const two = (a, b) => [{ x: -2, y: 0, n: a }, { x: 2, y: 0, n: b }];
const vert = (a, b) => [{ x: 0, y: -2, n: a }, { x: 0, y: 2, n: b }];
const LEDC = {
  red: { vf: 1.9, col: '#ff4d4d', n: 'قرمز' }, green: { vf: 2.1, col: '#3ddc84', n: 'سبز' },
  yellow: { vf: 2.0, col: '#ffd23f', n: 'زرد' }, blue: { vf: 3.0, col: '#4d8dff', n: 'آبی' }, white: { vf: 3.0, col: '#f2f2f2', n: 'سفید' }
};

D('R', { label: 'مقاومت', group: 'passive', prefix: 'R', pins: two('1', '2'), bb: [-2, -.6, 2, .6], props: [P('value', 'مقدار', 'num', '1k', { unit: 'Ω' }), P('tol', 'تلرانس (Monte Carlo)', 'num', '0', { unit: '%' }), P('tc', 'ضریب دمایی', 'num', '0', { unit: 'ppm/°C' })], lbl: c => fmtEng(parseVal(c.props.value, 1000), 'Ω') });
D('C', { label: 'خازن', group: 'passive', prefix: 'C', pins: two('1', '2'), bb: [-2, -.8, 2, .8], props: [P('value', 'ظرفیت', 'num', '100n', { unit: 'F' }), P('tol', 'تلرانس (Monte Carlo)', 'num', '0', { unit: '%' })], lbl: c => fmtEng(parseVal(c.props.value, 1e-7), 'F') });
D('L', { label: 'سلف', group: 'passive', prefix: 'L', pins: two('1', '2'), bb: [-2, -.6, 2, .6], props: [P('value', 'اندوکتانس', 'num', '10m', { unit: 'H' }), P('tol', 'تلرانس (Monte Carlo)', 'num', '0', { unit: '%' })], lbl: c => fmtEng(parseVal(c.props.value, 1e-2), 'H') });
D('POT', { label: 'پتانسیومتر', group: 'passive', prefix: 'RV', pins: [{ x: -2, y: 0, n: 'A' }, { x: 2, y: 0, n: 'B' }, { x: 0, y: 2, n: 'W' }], bb: [-2, -.6, 2, 1.3], props: [P('value', 'مقاومت کل', 'num', '10k', { unit: 'Ω' }), P('pos', 'موقعیت لغزنده', 'range', 50, { min: 0, max: 100, unit: '%' })], lbl: c => fmtEng(parseVal(c.props.value, 1e4), 'Ω') + ' · ' + Math.round(c.props.pos) + '%' });
D('LDR', { label: 'مقاومت نوری LDR', group: 'passive', prefix: 'LDR', pins: two('1', '2'), bb: [-2, -.8, 2, .8], props: [P('light', 'شدت نور', 'range', 50, { min: 0, max: 100, unit: '%' })], lbl: c => 'نور ' + Math.round(c.props.light) + '%' });
D('NTC', { label: 'ترمیستور NTC', group: 'passive', prefix: 'RT', pins: two('1', '2'), bb: [-2, -.8, 2, .8], props: [P('temp', 'دما', 'range', 25, { min: -20, max: 150, unit: '°C' }), P('r25', 'R در ۲۵°C', 'num', '10k', { unit: 'Ω' }), P('beta', 'ضریب β', 'num', '3950', {})], lbl: c => Math.round(c.props.temp) + '°C' });
D('V', { label: 'منبع ولتاژ DC', group: 'src', prefix: 'V', pins: vert('+', '−'), bb: [-.9, -2, .9, 2], props: [P('value', 'ولتاژ', 'num', '5', { unit: 'V' })], lbl: c => fmtEng(parseVal(c.props.value, 5), 'V') });
D('ACV', { label: 'ژنراتور سیگنال', group: 'src', prefix: 'FG', pins: vert('+', '−'), bb: [-1, -2, 1, 2], props: [
  P('wave', 'شکل موج', 'sel', 'sine', { opts: [['sine', 'سینوسی'], ['square', 'مربعی'], ['tri', 'مثلثی'], ['saw', 'دندانه‌اره‌ای']] }),
  P('amp', 'دامنه', 'num', '5', { unit: 'V' }), P('freq', 'فرکانس', 'num', '1k', { unit: 'Hz' }),
  P('offset', 'آفست DC', 'num', '0', { unit: 'V' }), P('duty', 'Duty مربعی', 'num', '50', { unit: '%' })],
  lbl: c => fmtEng(parseVal(c.props.amp, 5), 'V') + ' ' + fmtEng(parseVal(c.props.freq, 1000), 'Hz') });
D('I', { label: 'منبع جریان DC', group: 'src', prefix: 'I', pins: vert('+', '−'), bb: [-1, -2, 1, 2], props: [P('value', 'جریان', 'num', '10m', { unit: 'A' })], lbl: c => fmtEng(parseVal(c.props.value, .01), 'A') });
D('GND', { label: 'زمین (GND)', group: 'src', prefix: 'GND', pins: [{ x: 0, y: 0, n: 'GND', kind: 'gnd' }], bb: [-.7, 0, .7, 1.1], props: [], lbl: () => '' });
D('D', { label: 'دیود', group: 'semi', prefix: 'D', pins: two('A', 'K'), bb: [-2, -.7, 2, .7], props: [P('model', 'نوع', 'sel', 'si', { opts: [['si', 'سیلیکونی (≈0.7V)'], ['schottky', 'شاتکی (≈0.3V)']] }), P('is', 'جریان اشباع Is (اختیاری)', 'num', '', { unit: 'A' }), P('n', 'ضریب ایده‌آلی n (اختیاری)', 'num', '', {})], lbl: c => c.props.model === 'schottky' ? 'Schottky' : '1N4148' });
D('LED', { label: 'LED', group: 'semi', prefix: 'LED', pins: two('A', 'K'), bb: [-2, -1, 2, .8], props: [P('color', 'رنگ', 'sel', 'red', { opts: Object.keys(LEDC).map(k => [k, LEDC[k].n]) }), P('rated', 'جریان نامی', 'num', '20m', { unit: 'A' })], lbl: c => (LEDC[c.props.color] || LEDC.red).n });
D('NPN', { label: 'ترانزیستور NPN', group: 'semi', prefix: 'Q', pins: [{ x: -2, y: 0, n: 'B' }, { x: 0, y: -2, n: 'C' }, { x: 0, y: 2, n: 'E' }], bb: [-2, -2, .8, 2], props: [P('beta', 'بهره β', 'num', '100', {}), P('is', 'جریان اشباع Is (اختیاری)', 'num', '', { unit: 'A' })], lbl: c => 'β=' + c.props.beta });
D('PNP', { label: 'ترانزیستور PNP', group: 'semi', prefix: 'Q', pins: [{ x: -2, y: 0, n: 'B' }, { x: 0, y: -2, n: 'C' }, { x: 0, y: 2, n: 'E' }], bb: [-2, -2, .8, 2], props: [P('beta', 'بهره β', 'num', '100', {}), P('is', 'جریان اشباع Is (اختیاری)', 'num', '', { unit: 'A' })], lbl: c => 'β=' + c.props.beta });
D('NMOS', { label: 'ماسفت N', group: 'semi', prefix: 'M', pins: [{ x: -2, y: 0, n: 'G' }, { x: 0, y: -2, n: 'D' }, { x: 0, y: 2, n: 'S' }], bb: [-2, -2, .8, 2], props: [P('vth', 'Vth', 'num', '2', { unit: 'V' }), P('k', 'K', 'num', '0.5', { unit: 'A/V²' })], lbl: c => 'Vth=' + c.props.vth });
D('PMOS', { label: 'ماسفت P', group: 'semi', prefix: 'M', pins: [{ x: -2, y: 0, n: 'G' }, { x: 0, y: -2, n: 'D' }, { x: 0, y: 2, n: 'S' }], bb: [-2, -2, .8, 2], props: [P('vth', '|Vth|', 'num', '2', { unit: 'V' }), P('k', 'K', 'num', '0.5', { unit: 'A/V²' })], lbl: c => '|Vth|=' + c.props.vth });
D('OPAMP', { label: 'آپ‌امپ', group: 'semi', prefix: 'U', pins: [{ x: -2, y: -1, n: '+' }, { x: -2, y: 1, n: '−' }, { x: 2, y: 0, n: 'OUT' }], bb: [-1.3, -1.8, 1.6, 1.8], props: [P('vmax', 'اشباع مثبت', 'num', '12', { unit: 'V' }), P('vmin', 'اشباع منفی', 'num', '-12', { unit: 'V' })], lbl: () => '' });
D('SW', { label: 'کلید (سوییچ)', group: 'ctl', prefix: 'S', pins: two('1', '2'), bb: [-2, -.9, 2, .6], props: [P('closed', 'بسته', 'bool', false, {})], lbl: c => c.props.closed ? 'بسته' : 'باز' });
D('BTN', { label: 'شاسی (لحظه‌ای)', group: 'ctl', prefix: 'SB', pins: two('1', '2'), bb: [-2, -1, 2, .6], props: [], lbl: () => '' });
D('PROBE', { label: 'پراب اسکوپ', group: 'tool', prefix: 'P', pins: [{ x: 0, y: 0, n: 'P' }], bb: [-.5, -.5, .5, .5], props: [], lbl: () => '' });

const MCU_TYPES = { includes: t => !!(DEFS[t] && DEFS[t].board) }, AVR_TYPES = { includes: t => !!(DEFS[t] && DEFS[t].board && DEFS[t].board.family === 'avr') };   // پویا: هر DEFS با پروفایل board یک MCU است
function mkBoard(type, label, L, Rr, vcc) {
  const pins = [];
  const mk = (n, side, i) => {
    let kind = 'io', num = null;
    if (n === '5V' || n === 'VIN') kind = 'v5'; else if (n === '3V3') kind = 'v33'; else if (n === 'GND') kind = 'gnd';
    else if (n === 'EN' || n === 'RST') kind = 'nc';
    else if (/^D\d+$/.test(n)) num = +n.slice(1); else if (/^A\d$/.test(n)) num = 14 + +n[1]; else if (/^G\d+$/.test(n)) num = +n.slice(1);
    return { x: side === 'L' ? -4 : 4, y: (side === 'L' ? -7 + i + (type !== 'ESP32' ? 1 : 0) : -7 + i), n, kind, num, side };
  };
  L.forEach((n, i) => pins.push(mk(n, 'L', i)));
  Rr.forEach((n, i) => pins.push(mk(n, 'R', i)));
  return pins;
}
D('UNO', {
  label: 'Arduino Uno', group: 'mcu', prefix: 'UNO', bb: [-3.9, -8.2, 3.9, 7.4], vcc: 5,
  pins: mkBoard('UNO', 'UNO', ['VIN', '5V', '3V3', 'GND', 'GND', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5'], ['D13', 'D12', 'D11', 'D10', 'D9', 'D8', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'], 5),
  props: [P('code', 'کد', 'code', '')], lbl: () => ''
});
const parseBoardPin = (n, aBase) => { let kind = 'io', num = null; if (/^(5V|VIN|VBUS|VSYS)$/.test(n)) kind = 'v5'; else if (n === '3V3') kind = 'v33'; else if (n === 'GND') kind = 'gnd'; else if (/^(EN|RST|RUN|AREF|ADC_VREF|3V3_EN|NC|NRST|VBAT|BOOT0|IOREF)$/.test(n)) kind = 'nc'; else if (/^P[A-H]\d+$/.test(n)) num = (n.charCodeAt(1) - 65) * 16 + +n.slice(2); else if (/^D\d+$/.test(n)) num = +n.slice(1); else if (/^A\d+$/.test(n)) num = aBase + +n.slice(1); else if (/^GP\d+$/.test(n)) num = +n.slice(2); return { kind, num }; };
const boardPins = (L, R, T, B, o) => { const out = []; L.forEach((n, i) => out.push(Object.assign({ x: -o.xl, y: o.yl + i, n, side: 'L' }, parseBoardPin(n, o.a)))); R.forEach((n, i) => out.push(Object.assign({ x: o.xl, y: o.yr + i, n, side: 'R' }, parseBoardPin(n, o.a)))); T.forEach((n, i) => out.push(Object.assign({ x: o.xt + i, y: -o.yt, n, side: 'T' }, parseBoardPin(n, o.a)))); B.forEach((n, i) => out.push(Object.assign({ x: o.xt + i, y: o.yb, n, side: 'B' }, parseBoardPin(n, o.a)))); return out; };
const seq = (pre, a, b) => { const o = []; for (let i = a; i <= b; i++) o.push(pre + i); return o; };
D('MEGA', {
  label: 'Arduino Mega 2560', group: 'mcu', prefix: 'MEGA', bb: [-10.4, -13.4, 10.4, 12.4], body: [-9, -12, 9, 11], vcc: 5,
  pins: boardPins(['VIN', '5V', '3V3', 'GND', 'GND'].concat(seq('A', 0, 15)), seq('D', 0, 13).reverse().concat(seq('D', 14, 21)), seq('D', 22, 37), seq('D', 38, 53), { xl: 10, yl: -10, yr: -11, xt: -8, yt: 13, yb: 12, a: 54 }),
  props: [P('code', 'کد', 'code', '')], lbl: () => ''
});
D('PICO', {
  label: 'Raspberry Pi Pico', group: 'mcu', prefix: 'PICO', bb: [-4.2, -11, 4.2, 10.4], body: [-3, -10.6, 3, 9.8], vcc: 3.3,
  pins: boardPins(['GP0', 'GP1', 'GND', 'GP2', 'GP3', 'GP4', 'GP5', 'GND', 'GP6', 'GP7', 'GP8', 'GP9', 'GND', 'GP10', 'GP11', 'GP12', 'GP13', 'GND', 'GP14', 'GP15'], ['VBUS', 'VSYS', 'GND', '3V3_EN', '3V3', 'ADC_VREF', 'GP28', 'GND', 'GP27', 'GP26', 'RUN', 'GP22', 'GND', 'GP21', 'GP20', 'GP19', 'GP18', 'GND', 'GP17', 'GP16'], [], [], { xl: 4, yl: -10, yr: -10, xt: 0, yt: 0, yb: 0, a: 26 }),
  props: [P('code', 'کد', 'code', '')], lbl: () => ''
});
D('NANO', {
  label: 'Arduino Nano', group: 'mcu', prefix: 'NANO', bb: [-3.9, -8.2, 3.9, 7.4], vcc: 5,
  pins: mkBoard('NANO', 'NANO', ['VIN', '5V', '3V3', 'GND', 'GND', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7'], ['D13', 'D12', 'D11', 'D10', 'D9', 'D8', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'], 5),
  props: [P('code', 'کد', 'code', '')], lbl: () => ''
});
D('ESP32', {
  label: 'ESP32 DevKit', group: 'mcu', prefix: 'ESP', bb: [-3.9, -8.2, 3.9, 7.4], vcc: 3.3,
  pins: mkBoard('ESP32', 'ESP32', ['3V3', 'G36', 'G39', 'G34', 'G35', 'G32', 'G33', 'G25', 'G26', 'G27', 'G14', 'G12', 'G13', 'GND'], ['5V', 'G23', 'G22', 'G21', 'G19', 'G18', 'G5', 'G17', 'G16', 'G4', 'G0', 'G2', 'G15', 'GND'], 3.3),
  props: [P('code', 'کد', 'code', '')], lbl: () => ''
});

