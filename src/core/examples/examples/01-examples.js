  {
    id: 'led', name: 'LED با مقاومت (DC)', note: 'قانون اهم و نقطه‌ی کار LED: جریان حدود ۲۱mA. روی هر قطعه کلیک کنید تا ولتاژ و جریان را ببینید.', scope: { t: 1e-3, v: 2 },
    build() {
      const B = makeBuilder(), { add, T, w } = B;
      const v = add('V', 10, 12, 0, { value: '9' }), r = add('R', 16, 10, 0, { value: '330' }), l = add('LED', 22, 12, 1, { color: 'red' }), g = add('GND', 10, 16);
      w(T(v, 0), T(r, 0)); w(T(r, 1), T(l, 0)); w(T(l, 1), T(v, 1)); w(T(v, 1), T(g, 0));
      add('PROBE', 12, 10); add('PROBE', 20, 10); return B.S;
    }
  },
  {
    id: 'rc', name: 'فیلتر پایین‌گذر RC', note: 'موج مربعی ۱kHz → R=1kΩ و C=100nF (τ=100µs). شارژ و دشارژ خازن را در اسکوپ ببینید.', scope: { t: 2e-4, v: 1 },
    build() {
      const B = makeBuilder(), { add, T, w } = B;
      const g = add('ACV', 8, 12, 0, { wave: 'square', amp: '2.5', offset: '2.5', freq: '1k' }), r = add('R', 14, 10, 0, { value: '1k' }), c = add('C', 18, 12, 1, { value: '100n' }), gn = add('GND', 8, 16);
      w(T(g, 0), T(r, 0)); w(T(r, 1), T(c, 0)); w(T(c, 1), T(g, 1)); w(T(g, 1), T(gn, 0));
      add('PROBE', 10, 10); add('PROBE', 17, 10); B.S.meta.tests = [{ name: 'نویز kT/C خازن', checks: [{ t: 0, noise: 'P2', fstart: 1, fstop: 1e8, min: 1.9e-7, max: 2.2e-7 }] }]; return B.S;
    }
  },
  {
    id: 'rect', name: 'یکسوساز نیم‌موج با فیلتر خازنی', note: 'سینوسی ۱۰V / ۵۰Hz → دیود → خازن ۱۰۰µF و بار ۱kΩ. ریپل خروجی را مشاهده کنید.', scope: { t: 5e-3, v: 5 },
    build() {
      const B = makeBuilder(), { add, T, w } = B;
      const g = add('ACV', 4, 14, 0, { wave: 'sine', amp: '10', freq: '50' }), d = add('D', 10, 12, 0), c = add('C', 14, 14, 1, { value: '100u' }), r = add('R', 18, 14, 1, { value: '1k' }), gn = add('GND', 4, 18);
      w(T(g, 0), T(d, 0)); w(T(d, 1), T(c, 0)); w(T(c, 0), T(r, 0)); w(T(g, 1), T(r, 1)); w(T(g, 1), T(gn, 0));
      add('PROBE', 6, 12); add('PROBE', 16, 12); return B.S;
    }
  },
  {
    id: 'npn', name: 'ترانزیستور NPN به‌عنوان سوییچ', note: 'کلید S1 را ببندید (روی آن کلیک کنید) تا جریان بیس، LED را روشن کند. اجرا را فراموش نکنید.', scope: { t: 1e-3, v: 2 },
    build() {
      const B = makeBuilder(), { add, T, w } = B;
      const v = add('V', 6, 12, 0, { value: '9' }), g1 = add('GND', 6, 16), r1 = add('R', 12, 10, 0, { value: '470' }), l = add('LED', 16, 12, 1, { color: 'green' });
      const q = add('NPN', 16, 18, 0, { beta: '100' }), g2 = add('GND', 16, 22), r2 = add('R', 10, 18, 0, { value: '10k' }), s = add('SW', 8, 14, 1, { closed: false });
      w(T(v, 0), T(r1, 0)); w(T(r1, 1), T(l, 0)); w(T(l, 1), T(q, 1)); w(T(q, 2), T(g2, 0)); w(T(r2, 1), T(q, 0)); w(T(s, 1), T(r2, 0)); w(T(s, 0), { x: 8, y: 10 }); w(T(v, 1), T(g1, 0));
      add('PROBE', 13, 18); add('PROBE', 16, 15); return B.S;
    }
  },
  {
    id: 'opamp', name: 'تقویت‌کننده‌ی غیرمعکوس با آپ‌امپ', note: 'بهره = 1 + Rf/Rg = 11 ؛ ورودی ۰٫۵V → خروجی ۵٫۵V. مقدار Rf را تغییر دهید یا دامنه را بالا ببرید تا برش (clipping) ببینید.', scope: { t: 2e-4, v: 2 },
    build() {
      const B = makeBuilder(), { add, T, w } = B;
      const g = add('ACV', 4, 16, 0, { wave: 'sine', amp: '0.5', freq: '1k' }), gn = add('GND', 4, 20), oa = add('OPAMP', 14, 14, 0, { vmax: '12', vmin: '-12' });
      const rf = add('R', 14, 19, 0, { value: '10k' }), rg = add('R', 9, 17, 0, { value: '1k' }), g2 = add('GND', 7, 19);
      w(T(g, 1), T(gn, 0)); w(T(g, 0), T(oa, 0), 'vh'); w(T(oa, 2), T(rf, 1)); w(T(oa, 1), T(rf, 0)); w(T(rg, 1), { x: 12, y: 17 }); w(T(rg, 0), T(g2, 0));
      add('PROBE', 8, 13); add('PROBE', 16, 16); return B.S;
    }
  },
  {
    id: 'uno-blink', name: 'Arduino Uno — Blink', note: 'LED با مقاومت ۲۲۰Ω روی D13. اجرا کنید؛ خروجی سریال را در تب «سریال مانیتور» ببینید و کد را در تب «کد» ویرایش کنید.', scope: { t: .2, v: 2 },
    build() {
      const B = makeBuilder(), { add, T, w, N } = B;
      const u = add('UNO', 12, 14, 0, { code: SK.blink }), r = add('R', 21, 7, 0, { value: '220' }), l = add('LED', 26, 9, 1, { color: 'red' }), g = add('GND', 26, 13);
      w(N(u, 'D13'), T(r, 0)); w(T(r, 1), T(l, 0)); w(T(l, 1), T(g, 0));
      add('PROBE', 17, 7); return B.S;
    }
  },
  {
    id: 'uno-btn', name: 'Arduino Uno — شاسی و LED', note: 'روی شاسی در حال اجرا کلیک کنید (نگه دارید). پایه‌ی D2 با Pull-up داخلی کار می‌کند.', scope: { t: .1, v: 2 },
    build() {
      const B = makeBuilder(), { add, T, w, N } = B;
      const u = add('UNO', 12, 14, 0, { code: SK.button }), r = add('R', 21, 7, 0, { value: '220' }), l = add('LED', 26, 9, 1, { color: 'yellow' }), g = add('GND', 26, 13);
      const b = add('BTN', 22, 18, 0), g2 = add('GND', 24, 20);
      w(N(u, 'D13'), T(r, 0)); w(T(r, 1), T(l, 0)); w(T(l, 1), T(g, 0)); w(N(u, 'D2'), T(b, 0)); w(T(b, 1), T(g2, 0));
      add('PROBE', 18, 18); return B.S;
    }
  },
  {
    id: 'uno-pot', name: 'Arduino Uno — پتانسیومتر و PWM', note: 'لغزنده‌ی پتانسیومتر را از پنل «ویژگی‌ها» تغییر دهید و روشنایی LED را روی D9 ببینید.', scope: { t: 5e-3, v: 2 },
    build() {
      const B = makeBuilder(), { add, T, w, N } = B;
      const u = add('UNO', 12, 14, 0, { code: SK.pot }), p = add('POT', 4, 13, 3, { value: '10k', pos: 50 }), g = add('GND', 4, 17);
      const r = add('R', 21, 11, 0, { value: '220' }), l = add('LED', 26, 13, 1, { color: 'green' }), g2 = add('GND', 26, 17);
      w(T(p, 2), N(u, 'A0')); w(T(p, 1), N(u, '5V'), 'vh'); w(T(p, 0), T(g, 0));
      w(N(u, 'D9'), T(r, 0)); w(T(r, 1), T(l, 0)); w(T(l, 1), T(g2, 0));
      add('PROBE', 17, 11); add('PROBE', 7, 13); B.S.meta.tests = [{ name: 'map و PWM', checks: [{ t: 1, serial: 'UNO1', contains: 'PWM=127' }] }]; return B.S;
    }
  },
  {
    id: 'esp-adc', name: 'ESP32 — ADC و PWM', note: 'پتانسیومتر روی GPIO34 (ADC 12 بیتی) و LED روی GPIO4 با PWM ۱kHz. منطق ۳٫۳ ولتی.', scope: { t: 5e-3, v: 1 },
    build() {
      const B = makeBuilder(), { add, T, w, N } = B;
      const e = add('ESP32', 12, 14, 0, { code: SK.esp }), p = add('POT', 4, 10, 3, { value: '10k', pos: 60 }), g = add('GND', 4, 14);
      const r = add('R', 21, 16, 0, { value: '150' }), l = add('LED', 26, 18, 1, { color: 'blue' }), g2 = add('GND', 26, 22);
      w(T(p, 2), N(e, 'G34')); w(T(p, 1), N(e, '3V3'), 'vh'); w(T(p, 0), T(g, 0));
      w(N(e, 'G4'), T(r, 0)); w(T(r, 1), T(l, 0)); w(T(l, 1), T(g2, 0));
      add('PROBE', 17, 16); add('PROBE', 7, 10); B.S.meta.tests = [{ name: 'ADC و map', checks: [{ t: 1, serial: 'ESP1', contains: 'duty=153' }] }]; return B.S;
    }
  },
  {
    id: 'servo', name: 'Arduino Uno — سروو SG90', note: 'کتابخانه‌ی Servo: زاویه از روی پالس واقعی روی سیم سیگنال اندازه‌گیری می‌شود. پراب P1 پالس ۵۰Hz را نشان می‌دهد.', scope: { t: 2e-3, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 12, 14, 0, { code: SK.servo }); add('SERVO', 30, 8); L('UNO1.D9', 'SV1.SIG'); L('UNO1.5V', 'SV1.V+'); B.probe('SV1.SIG');
      B.S.meta.tests = [{ name: 'سروو به ۱۸۰ می‌رسد', checks: [{ t: 1.25, servo: 'SV1', min: 150, max: 180 }] }]; return B.done(); }
  },
  {
    id: 'lcd', name: 'Arduino Uno — LCD I2C', note: 'LCD 16×2 با ماژول I2C (آدرس 0x27). پایه‌ها SDA=A4 و SCL=A5. اگر آدرس را در کد عوض کنید هشدار می‌گیرید.', scope: { t: .1, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 16, 14, 0, { code: SK.lcd }); add('LCDI2C', 2, 10, 0, { addr: '0x27' });
      L('UNO1.A4', 'LCD1.SDA'); L('UNO1.A5', 'LCD1.SCL'); L('UNO1.5V', 'LCD1.VCC');
      B.S.meta.tests = [{ name: 'متن LCD', checks: [{ t: 1.2, lcd: 'LCD1', row: 0, contains: 'VoltaLab' }, { t: 1.2, lcd: 'LCD1', row: 1, contains: 't=1s' }] }]; return B.done(); }
  },
  {
    id: 'dht', name: 'ESP32 — حسگر دما و رطوبت DHT22', note: 'لغزنده‌های دما و رطوبت DHT را در پنل ویژگی‌ها تغییر دهید و خروجی سریال را ببینید.', scope: { t: .5, v: 1 },
    build() { const B = makeBuilder(), { add, L } = B; add('ESP32', 12, 14, 0, { code: SK.dht }); add('DHT', 30, 9, 0, { temp: 31, hum: 62 }); L('ESP1.G4', 'DHT1.DATA'); L('ESP1.5V', 'DHT1.VCC');
      B.S.meta.tests = [{ name: 'خواندن DHT', checks: [{ t: 2.5, serial: 'ESP1', contains: 'دما = 31.0' }] }]; return B.done(); }
  },
  {
    id: 'sr04', name: 'Arduino Uno — فاصله‌سنج HC-SR04', note: 'فاصله‌ی مانع را با لغزنده تغییر دهید؛ زیر ۳۰cm LED روشن و زیر ۱۵cm بیزر فعال می‌شود (🔊 را بزنید).', scope: { t: 5e-3, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 12, 14, 0, { code: SK.sr04 }); add('HCSR04', 32, 12, 0, { dist: 22 });
      add('R', 21, 5, 0, { value: '220' }); add('LED', 26, 6, 1, { color: 'red' }); add('GND', 24, 9); add('BUZZER', 22, 16); add('GND', 24, 19);
      L('UNO1.D9', 'US1.TRIG'); L('UNO1.D10', 'US1.ECHO'); L('UNO1.5V', 'US1.VCC'); L('UNO1.D13', 'R1.1'); L('R1.2', 'LED1.A'); L('LED1.K', 'GND1.GND'); L('UNO1.D6', 'BZ1.+'); L('BZ1.−', 'GND2.GND');
      B.S.meta.tests = [{ name: 'LED نزدیک', checks: [{ t: 1, led: 'LED1', on: true }] }, { name: 'LED دور', events: [{ t: 0, set: { ref: 'US1', prop: 'dist', value: 200 } }], checks: [{ t: 1, led: 'LED1', on: false }] }]; return B.done(); }
  },
  {
    id: 'neopixel', name: 'Arduino Uno — نوار NeoPixel', note: 'هشت LED آدرس‌پذیر WS2812 با رنگین‌کمان متحرک (Adafruit_NeoPixel).', scope: { t: .1, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 12, 14, 0, { code: SK.neo }); add('NEOPIXEL', 31, 12); L('UNO1.D6', 'NP1.DIN'); L('UNO1.5V', 'NP1.5V');
      B.S.meta.tests = [{ name: 'پیکسل روشن', checks: [{ t: .5, neopixel: 'NP1', index: 0, minSum: 50 }] }]; return B.done(); }
  },
