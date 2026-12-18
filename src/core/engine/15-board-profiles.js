/* =====================================================================
   پروفایل برد (Board Profile)
   هر قطعه‌ی MCU یک DEFS[type].board دارد؛ زمان‌اجرا (Mcu) فقط از همین پروفایل می‌خواند.
   پروفایل قطعه‌ی سفارشی (افزونه‌ی parts) و بردهای STM32 هم از همین ساختار استفاده می‌کنند.
     family   : 'avr' | 'esp32' | 'rp2040' | 'stm32' | 'generic'
     vcc      : ولتاژ منطق (۵ یا ۳٫۳)          adcBits/pwmBits/pwmFreq
     pwm      : آرایه‌ی شماره‌ی پایه‌های PWM یا null (همه)
     led      : { pin, activeLow }              (LED_BUILTIN)
     i2c/spi  : { sda, scl } / { mosi, miso, sck }  (پایه‌های پیش‌فرض Wire و SPI)
     console  : { rx, tx } پایه‌هایی که Serial روی آن‌هاست (AVR) ؛ null = USB
     uarts    : [{ name:'Serial1', tx, rx, baud }]
     names    : { A0: 14, PA5: 5, ... } ثابت‌هایی که در کد در دسترس‌اند
     alias    : { LED: 25, ... } نام رشته‌ای پایه برای MicroPython: Pin('LED')
     adcBase/adcCount : analogRead(0..n-1) → پایه (AVR)   adcMap: آرایه‌ی کانال→پایه   adcMicro: Pico
     numPrefix: پیشوند نام پایه برای 'U1.13' → 'd13'
     langs    : زبان‌های مجاز ['cpp','py','js']      avrRegs: ثبات‌های AVR      hal: زیرمجموعه‌ی HAL (STM32)
   ===================================================================== */
const rangeNames = (pre, from, n, base) => { const o = {}; for (let i = 0; i < n; i++) o[pre + (from + i)] = base + i; return o; };
DEFS.UNO.board = { family: 'avr', vcc: 5, adcBits: 10, pwmBits: 8, pwmFreq: 490, pwm: [3, 5, 6, 9, 10, 11], led: { pin: 13 }, i2c: { sda: 18, scl: 19 }, spi: { mosi: 11, miso: 12, sck: 13 }, console: { rx: 0, tx: 1 }, uarts: [], names: rangeNames('A', 0, 8, 14), alias: { LED: 13 }, adcBase: 14, adcCount: 6, numPrefix: 'd', langs: ['cpp', 'js'], avrRegs: true };
DEFS.NANO.board = Object.assign({}, DEFS.UNO.board, { adcCount: 8 });
DEFS.MEGA.board = { family: 'avr', vcc: 5, adcBits: 10, pwmBits: 8, pwmFreq: 490, pwm: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 44, 45, 46], led: { pin: 13 }, i2c: { sda: 20, scl: 21 }, spi: { mosi: 51, miso: 50, sck: 52 }, console: { rx: 0, tx: 1 }, uarts: [{ name: 'Serial1', rx: 19, tx: 18, baud: 9600 }, { name: 'Serial2', rx: 17, tx: 16, baud: 9600 }, { name: 'Serial3', rx: 15, tx: 14, baud: 9600 }], names: rangeNames('A', 0, 16, 54), alias: { LED: 13 }, adcBase: 54, adcCount: 16, numPrefix: 'd', langs: ['cpp', 'js'] };
DEFS.PICO.board = { family: 'rp2040', vcc: 3.3, adcBits: 10, pwmBits: 8, pwmFreq: 1000, pwm: null, led: { pin: 25 }, i2c: { sda: 4, scl: 5 }, spi: { mosi: 19, miso: 16, sck: 18 }, console: null, uarts: [{ name: 'Serial1', tx: 0, rx: 1, baud: 115200 }, { name: 'Serial2', tx: 8, rx: 9, baud: 115200 }], names: { A0: 26, A1: 27, A2: 28, A3: 29 }, alias: { LED: 25 }, adcMicro: 26, numPrefix: 'gp', langs: ['cpp', 'py', 'js'] };
DEFS.ESP32.board = { family: 'esp32', vcc: 3.3, adcBits: 12, pwmBits: 8, pwmFreq: 1000, pwm: null, led: { pin: 2 }, i2c: { sda: 21, scl: 22 }, spi: { mosi: 23, miso: 19, sck: 18 }, console: null, uarts: [{ name: 'Serial1', tx: null, rx: null, baud: 115200 }, { name: 'Serial2', rx: 16, tx: 17, baud: 115200 }], names: { A0: 36, A3: 39, A4: 32, A5: 33, A6: 34, A7: 35, A10: 4, A11: 0, A12: 2, A13: 15, A14: 13, A15: 12, A16: 14, A17: 27, A18: 25, A19: 26, DAC1: 25, DAC2: 26, T0: 4 }, alias: { LED: 2 }, numPrefix: 'g', langs: ['cpp', 'py', 'js'] };

// حدود دیتاشیت — با دیتاشیت رسمی تطبیق داده شده (verified) یا «تأییدنشده» (verified:false)
//  ATmega328P (Microchip DS40002061A §29.1 ‏Absolute Maximum Ratings ؛ §29.2 DC Characteristics): پایه −۰٫۵ تا VCC+۰٫۵ V ؛ ۴۰mA هر پایه ؛ ۲۰۰mA مجموع VCC/GND ؛ تست VOL/VOH در ۲۰mA ؛ مجموع هر گروه پورت: سینک ≤۱۰۰mA و سورس ≤۱۵۰mA
const AVR328_GROUPS = [{ name: 'D0–D4 و A0–A5', pins: [0, 1, 2, 3, 4, 14, 15, 16, 17, 18, 19, 20, 21], src: 150e-3, sink: 100e-3 }, { name: 'D5–D13', pins: [5, 6, 7, 8, 9, 10, 11, 12, 13], src: 150e-3, sink: 100e-3 }];
DEFS.UNO.board.limits = { vmax: 5.5, vmin: -0.5, iRec: 20e-3, iAbs: 40e-3, iTotalAbs: 200e-3, groups: AVR328_GROUPS, verified: true, src: 'ATmega328P DS40002061A §29.1–29.2', note: 'VCC+0.5V' };
DEFS.NANO.board.limits = DEFS.UNO.board.limits;
//  ATmega640/1280/1281/2560/2561 (Atmel-2549, §Absolute Maximum Ratings): همان مقدارها ؛ جمع گروه‌های پورت (۱۰۰mA) مدل نشده
DEFS.MEGA.board.limits = { vmax: 5.5, vmin: -0.5, iRec: 20e-3, iAbs: 40e-3, iTotalAbs: 200e-3, verified: true, src: 'ATmega2560 (Atmel-2549) Absolute Maximum Ratings', note: 'VCC+0.5V' };
//  RP2040 (Datasheet: Table 627/630 ص ۶۳۰–۶۳۲): پایه −۰٫۵ تا IOVDD+۰٫۵ V (۳٫۸V در ۳٫۳V) ؛ مجموع جریان سورس GPIO ≤۵۰mA و سینک ≤۵۰mA ؛ درایو ۲/۴/۸/۱۲mA «حد سخت» نیست (متن ۲٫۱۹٫۳)
DEFS.PICO.board.limits = { vmax: 3.8, vmin: -0.5, iRec: 12e-3, iTotalSrc: 50e-3, iTotalSink: 50e-3, verified: true, src: 'RP2040 Datasheet Table 627/630 ص ۶۳۰–۶۳۲', note: 'IOVDD+0.5V — پایه‌ها ۳٫۳V هستند' };
//  ESP32 (Espressif Datasheet V3.4): VIH max = VDD+0.3 (جدول ۱۳) ؛ VIL min −0.3 ؛ جریان تجمعی خروجی ۱۲۰۰mA (جدول ۱۱) ؛ درایو پیش‌فرض ۲۰mA ، بیشینه ۴۰mA (IOH) و ۲۸mA سینک (IOL) ؛ حداکثر مطلق هر پایه در دیتاشیت داده نشده
DEFS.ESP32.board.limits = { vmax: 3.6, vmin: -0.3, iRec: 20e-3, iAbs: 40e-3, iTotalAbs: 1.2, verified: true, src: 'ESP32 Datasheet V3.4 §5.1–5.3 (جدول ۱۱ ، ۱۳)', note: 'VIH max = VDD+0.3V' };
Object.assign(DEFS.ESP32.board.names, { T0: 4, T1: 0, T2: 2, T3: 15, T4: 13, T5: 12, T6: 14, T7: 27, T8: 33, T9: 32 });   // لمس خازنی: جدول ۹ دیتاشیت

// مقاومت خروجی و پول‌آپ/پول‌داون از دیتاشیت (بدترین حالت در بیشینه‌ی درایو):
//  ATmega328P: VOH ≥ ۴٫۲V و VOL ≤ ۰٫۹V در ۲۰mA (VCC=5V) → ≈۴۰–۴۵Ω ؛ پول‌آپ ۲۰ تا ۵۰kΩ
//  ESP32: VOH ≥ ۰٫۸·VDD در ۴۰mA و VOL ≤ ۰٫۴۹۵V در ۲۸mA → ≈۱۷Ω ؛ پول‌آپ/پول‌داون ۴۵kΩ (جدول ۱۳)
//  RP2040: VOH ≥ ۲٫۶۲V در ۱۲mA (IOVDD=3.3V) → ≈۵۷Ω ؛ پول‌آپ/داون ۵۰ تا ۸۰kΩ (جدول ۶۳۰)
//  STM32F103: VOL ≤ ۰٫۴V و VOH ≥ VDD−۰٫۴ در ۸mA → ۵۰Ω ؛ پول‌آپ ۳۰ تا ۵۰kΩ
for (const t of ['UNO', 'NANO', 'MEGA']) Object.assign(DEFS[t].board, { rout: 42, rpu: 35e3 });
Object.assign(DEFS.ESP32.board, { rout: 17, rpu: 45e3, rpd: 45e3 }); Object.assign(DEFS.PICO.board, { rout: 57, rpu: 65e3, rpd: 65e3 });

//  مرجع ADC و PWM سریع (ATmega328P DS40002061A: جدول 24-3 ، §24.7 ؛ Mega: مرجع داخلی ۱٫۱ و ۲٫۵۶V)
for (const t of ['UNO', 'NANO']) Object.assign(DEFS[t].board, { aref: { INTERNAL: 3, vref: { 3: 1.1 } }, pwmFast: [5, 6] });
Object.assign(DEFS.MEGA.board, { aref: { INTERNAL: 2, vref: { 2: 1.1, 3: 2.56 } }, pwmFast: [4, 13] });
