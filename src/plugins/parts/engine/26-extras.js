/* ---------------- اعتبارسنجی بخش‌های داده‌ی دیتاشیتی: source ، ratings ، MCU سفارشی ---------------- */
const MCU_FAMILIES = ['avr', 'esp32', 'rp2040', 'stm32', 'generic'];
function validateExtras(o, part, E, W, pinNames) {
  const pinOf = nm => part.pins.find(p => p.n === nm || normPin(p.n) === normPin(nm)), isPin = nm => typeof nm === 'string' && !!pinOf(nm);
  if (o.source !== undefined) { if (!o.source || typeof o.source !== 'object') E('source', 'source شیء {manufacturer, partNumber, datasheet, revision, package} است'); else part.source = { manufacturer: String(o.source.manufacturer || ''), partNumber: String(o.source.partNumber || ''), datasheet: String(o.source.datasheet || ''), revision: String(o.source.revision || ''), package: String(o.source.package || '') }; }
  part.rat = [];
  if (o.ratings !== undefined) {
    if (!Array.isArray(o.ratings)) E('ratings', 'ratings آرایه است'); else o.ratings.slice(0, 60).forEach((r, i) => {
      const pp = 'ratings[' + i + ']'; if (!r || typeof r !== 'object') { E(pp, 'شیء {pin|between, min, max, abs} لازم است'); return; }
      let a = null, b = null; if (typeof r.pin === 'string') { if (!isPin(r.pin)) { E(pp + '.pin', 'پایه‌ی «' + r.pin + '» وجود ندارد'); return; } a = r.pin; } else if (Array.isArray(r.between) && r.between.length === 2 && r.between.every(isPin)) { a = r.between[0]; b = r.between[1]; } else { E(pp, '"pin": "VCC" یا "between": ["VCC","GND"] لازم است'); return; }
      const num = v => typeof v === 'number' && isFinite(v); if (r.min !== undefined && !num(r.min)) E(pp + '.min', 'عدد'); if (r.max !== undefined && !num(r.max)) E(pp + '.max', 'عدد');
      let lo = -Infinity, hi = Infinity; if (num(r.abs)) hi = r.abs; else if (Array.isArray(r.abs) && r.abs.length === 2 && r.abs.every(num)) { lo = r.abs[0]; hi = r.abs[1]; } else if (r.abs !== undefined) E(pp + '.abs', 'عدد (حداکثر) یا [حداقل, حداکثر] به ولت');
      if (r.min === undefined && r.max === undefined && r.abs === undefined) W(pp, 'هیچ min/max/abs ندارد');
      part.rat.push({ a, b, min: num(r.min) ? r.min : -Infinity, max: num(r.max) ? r.max : Infinity, lo, hi, note: String(r.note || ''), label: b ? a + '−' + b : a });
    });
  }
  const mc = o.model && o.model.mcu; if (mc === undefined) return;
  if (!mc || typeof mc !== 'object') { E('model.mcu', 'mcu شیء است'); return; }
  const fam = mc.family || 'generic'; if (!MCU_FAMILIES.includes(fam)) E('model.mcu.family', 'family یکی از ' + MCU_FAMILIES.join(' ، '));
  const vcc = mc.vcc === undefined ? (fam === 'avr' ? 5 : 3.3) : mc.vcc; if (!(typeof vcc === 'number' && vcc >= 1.2 && vcc <= 6)) E('model.mcu.vcc', 'ولتاژ منطق (۱٫۲ تا ۶)');
  const adcBits = mc.adcBits === undefined ? (fam === 'avr' || fam === 'rp2040' ? 10 : 12) : mc.adcBits; if (!(Number.isInteger(adcBits) && adcBits >= 6 && adcBits <= 16)) E('model.mcu.adcBits', '۶ تا ۱۶');
  // شماره‌گذاری GPIO
  const num = {}, used = new Set(); part.pins.forEach(p => { if (Number.isInteger(p.gpio)) { if (used.has(p.gpio)) E('pins', 'gpio=' + p.gpio + ' تکراری است'); used.add(p.gpio); num[p.n] = p.gpio; } });
  let next = 0; part.pins.forEach(p => { if (p.kind === 'io' && !p.hidden && p.gpio !== false && num[p.n] === undefined) { while (used.has(next)) next++; num[p.n] = next; used.add(next); } });
  if (!Object.keys(num).length) E('model.mcu', 'حداقل یک پایه‌ی GPIO (kind:"io") لازم است');
  const pn = nm => { if (nm === undefined || nm === null) return null; if (Number.isInteger(nm)) return nm; const p = pinOf(String(nm)); return p && num[p.n] !== undefined ? num[p.n] : undefined; };
  const need = (nm, path) => { const v = pn(nm); if (v === undefined) E(path, 'پایه‌ی GPIO «' + nm + '» وجود ندارد'); return v; };
  const prof = { family: fam, vcc, adcBits, pwmBits: mc.pwmBits || 8, pwmFreq: mc.pwmFreq || (fam === 'avr' ? 490 : 1000), pwm: null, led: { pin: -1 }, i2c: { sda: -1, scl: -1 }, spi: { mosi: -1, miso: -1, sck: -1 }, console: null, uarts: [], names: {}, alias: {}, langs: ['cpp', 'py', 'js'], avrRegs: !!mc.avrRegs, hal: !!mc.hal };
  if (mc.pwm !== undefined) { if (!Array.isArray(mc.pwm)) E('model.mcu.pwm', 'آرایه‌ی نام پایه‌ها یا null'); else prof.pwm = mc.pwm.map((nm, i) => need(nm, 'model.mcu.pwm[' + i + ']')).filter(v => v !== undefined); }
  if (mc.led) { prof.led = { pin: need(mc.led.pin, 'model.mcu.led.pin'), activeLow: !!mc.led.activeLow }; if (prof.led.pin === undefined) prof.led.pin = -1; }
  if (mc.i2c) { prof.i2c = { sda: need(mc.i2c.sda, 'model.mcu.i2c.sda'), scl: need(mc.i2c.scl, 'model.mcu.i2c.scl') }; }
  if (mc.spi) { prof.spi = { mosi: need(mc.spi.mosi, 'model.mcu.spi.mosi'), miso: need(mc.spi.miso, 'model.mcu.spi.miso'), sck: need(mc.spi.sck, 'model.mcu.spi.sck') }; }
  if (mc.console) prof.console = { rx: need(mc.console.rx, 'model.mcu.console.rx'), tx: need(mc.console.tx, 'model.mcu.console.tx') };
  (mc.uarts || []).forEach((u, i) => { if (!u || typeof u.name !== 'string' || !/^[A-Za-z_]\w*$/.test(u.name)) { E('model.mcu.uarts[' + i + '].name', 'نام شناسه (مثل Serial1)'); return; } prof.uarts.push({ name: u.name, tx: u.tx === undefined || u.tx === null ? null : need(u.tx, 'model.mcu.uarts[' + i + '].tx'), rx: u.rx === undefined || u.rx === null ? null : need(u.rx, 'model.mcu.uarts[' + i + '].rx'), baud: u.baud || 9600 }); });
  for (const p of part.pins) if (num[p.n] !== undefined && /^[A-Za-z_]\w*$/.test(p.n)) prof.names[p.n] = num[p.n];     // نام هر پایه به‌عنوان ثابت در کد
  for (const [k, v] of Object.entries(mc.names || {})) { if (!/^[A-Za-z_]\w*$/.test(k)) { E('model.mcu.names.' + k, 'نام ثابت شناسه باشد'); continue; } const val = need(v, 'model.mcu.names.' + k); if (val !== undefined) prof.names[k] = val; }
  if (prof.led.pin >= 0) prof.alias.LED = prof.led.pin; for (const [k, v] of Object.entries(prof.names)) prof.alias[k] = v;
  if (mc.adcChannels !== undefined) { if (!Array.isArray(mc.adcChannels)) E('model.mcu.adcChannels', 'آرایه‌ی نام پایه (analogRead(0) = اولی)'); else prof.adcMap = mc.adcChannels.map((nm, i) => need(nm, 'model.mcu.adcChannels[' + i + ']')); }
  for (const k of ['rout', 'rpu', 'rpd']) if (mc[k] !== undefined) { if (typeof mc[k] === 'number' && mc[k] > 0) prof[k] = mc[k]; else E('model.mcu.' + k, 'مقاومت به اهم (عدد مثبت) — خروجی از VOH/VOL دیتاشیت ، پول‌آپ از جدول DC'); }
  prof.limits = Object.assign(defaultLimits(vcc), mc.limits && typeof mc.limits === 'object' ? mc.limits : {}); for (const k of ['vmax', 'vmin', 'vmaxFt', 'iRec', 'iAbs', 'iTotalAbs']) if (mc.limits && mc.limits[k] !== undefined && typeof mc.limits[k] !== 'number') E('model.mcu.limits.' + k, 'عدد (ولت/آمپر)');
  if (mc.limits && mc.limits.ft !== undefined) { if (!Array.isArray(mc.limits.ft)) E('model.mcu.limits.ft', 'آرایه‌ی نام پایه‌های مقاوم به ولتاژ بالا (FT)'); else prof.limits.ft = mc.limits.ft.map((nm, i) => need(nm, 'model.mcu.limits.ft[' + i + ']')).filter(v => v !== undefined); }
  if (mc.limits && mc.limits.pins !== undefined) { prof.limits.pin = {}; for (const [nm, v] of Object.entries(mc.limits.pins || {})) { const g = need(nm, 'model.mcu.limits.pins.' + nm); if (g !== undefined) prof.limits.pin[g] = { iRec: v && v.iRec, iAbs: v && v.iAbs }; } }
  if (mc.limits && mc.limits.src !== undefined) prof.limits.src = String(mc.limits.src); if (mc.limits && mc.limits.verified !== undefined) prof.limits.verified = !!mc.limits.verified;
  if (mc.supply !== undefined) { if (!mc.supply || typeof mc.supply !== 'object' || !isPin(mc.supply.pin)) E('model.mcu.supply.pin', 'نام پایه‌ی تغذیه (مثل "VCC")'); else { const sp = pinOf(mc.supply.pin); prof.supply = { pin: sp.n, min: typeof mc.supply.min === 'number' ? mc.supply.min : Math.round(vcc * 5.5) / 10 }; } }
  if (mc.langs !== undefined) { if (!Array.isArray(mc.langs) || !mc.langs.length || mc.langs.some(l => !['cpp', 'py', 'js'].includes(l))) E('model.mcu.langs', 'زیرمجموعه‌ی ["cpp","py","js"]'); else prof.langs = mc.langs; }
  if (mc.avrRegs && fam !== 'avr') W('model.mcu.avrRegs', 'avrRegs فقط برای family="avr" با شماره‌گذاری Arduino (D0..D13 = PD0..PB5) معنی دارد');
  if (!part.pins.some(p => p.kind === 'gnd')) W('pins', 'MCU باید حداقل یک پایه‌ی kind:"gnd" داشته باشد');
  part.mcuProfile = prof; part.gpioOf = num; part.model.mcu = { family: fam, vcc, adcBits };
}
