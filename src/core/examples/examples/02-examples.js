  {
    id: '555', name: 'تایمر NE555 — نوسان‌ساز آستابل', note: 'f ≈ 1.44 / ((R1+2·R2)·C) ≈ 2 Hz. پراب‌ها: خروجی و ولتاژ خازن (بین ۱/۳ و ۲/۳ تغذیه). در اجرا ۱× بمانید.', scope: { t: .1, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B;
      add('V', -2, 14, 0, { value: '9' }); add('GND', -2, 19); add('T555', 16, 12);
      add('R', 26, 8, 0, { value: '1k' }); add('R', 30, 12, 1, { value: '33k' }); add('C', 34, 16, 1, { value: '10u' }); add('C', 22, 17, 1, { value: '10n' }); add('GND', 34, 22); add('GND', 22, 21);
      add('R', 8, 8, 0, { value: '470' }); add('LED', 5, 11, 1, { color: 'green' }); add('GND', 5, 16);
      L('V1.+', 'U1.VCC'); L('V1.+', 'R1.1'); L('V1.−', 'GND1.GND'); L('R1.2', 'U1.DIS'); L('R2.1', 'U1.DIS'); L('R2.2', 'U1.THR'); L('U1.TRIG', 'U1.THR'); L('C1.1', 'U1.THR'); L('C1.2', 'GND2.GND');
      L('C2.1', 'U1.CTRL'); L('C2.2', 'GND3.GND'); L('U1.OUT', 'R3.2'); L('R3.1', 'LED1.A'); L('LED1.K', 'GND4.GND'); B.probe('U1.OUT'); B.probe('U1.THR');
      B.S.meta.tests = [{ name: 'خروجی نوسان می‌کند', time: 2, checks: [{ t: 2, probe: 'P1', field: 'vpp', min: 6 }, { t: 2, probe: 'P1', field: 'freq', min: 1.5, max: 3 }] }]; return B.done(); }
  },
  {
    id: 'gate-and', name: 'گیت AND با دو کلید', note: 'هر دو کلید S1 و S2 را ببندید تا خروجی گیت و LED روشن شود.', scope: { t: .01, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B;
      add('V', 4, 12, 0, { value: '5' }); add('GND', 4, 17); add('SW', 12, 6, 0); add('SW', 12, 14, 0); add('R', 16, 9, 1, { value: '10k' }); add('R', 16, 17, 1, { value: '10k' }); add('GND', 20, 12); add('GND', 20, 21);
      add('AND', 26, 10); add('R', 33, 10, 0, { value: '330' }); add('LED', 38, 12, 1, { color: 'yellow' }); add('GND', 38, 16);
      L('V1.+', 'S1.1'); L('V1.+', 'S2.1'); L('S1.2', 'G1.A'); L('S1.2', 'R1.1'); L('R1.2', 'GND2.GND'); L('S2.2', 'G1.B'); L('S2.2', 'R2.1'); L('R2.2', 'GND3.GND'); L('V1.−', 'GND1.GND');
      L('G1.Y', 'R3.1'); L('R3.2', 'LED1.A'); L('LED1.K', 'GND4.GND'); B.probe('G1.Y');
      B.S.meta.tests = [{ name: 'AND منطقی', events: [{ t: .02, set: { ref: 'S1', prop: 'closed', value: true } }, { t: .04, set: { ref: 'S2', prop: 'closed', value: true } }],
        checks: [{ t: .015, led: 'LED1', on: false }, { t: .035, led: 'LED1', on: false }, { t: .06, led: 'LED1', on: true }] }]; return B.done(); }
  },
  {
    id: 'relay-motor', name: 'رله + ترانزیستور + موتور DC', note: 'کلید S1 را ببندید: ترانزیستور کویل رله را می‌کشد و موتور ۶ولتی از منبع جدا می‌چرخد. دیود موازی کویل، حفاظتی است.', scope: { t: .2, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B;
      add('V', 4, 12, 0, { value: '5' }); add('GND', 4, 17); add('SW', 10, 6, 0); add('R', 16, 6, 0, { value: '2.2k' }); add('NPN', 22, 16, 0); add('GND', 22, 21);
      add('RELAY', 26, 8); add('D', 18, 12, 3); add('V', 36, 14, 0, { value: '6' }); add('GND', 36, 19); add('MOTOR', 34, 4, 0, { vr: '6' });
      L('V1.+', 'K1.C1'); L('K1.C2', 'Q1.C'); L('Q1.E', 'GND2.GND'); L('D1.A', 'Q1.C'); L('D1.K', 'V1.+'); L('V1.+', 'S1.1'); L('S1.2', 'R1.1'); L('R1.2', 'Q1.B'); L('V2.+', 'K1.COM'); L('K1.NO', 'M1.+'); L('M1.−', 'GND3.GND'); L('V2.−', 'GND3.GND'); L('V1.−', 'GND1.GND');
      B.S.meta.tests = [{ name: 'موتور با رله', events: [{ t: .05, set: { ref: 'S1', prop: 'closed', value: true } }], checks: [{ t: .04, motor: 'M1', max: 10 }, { t: 1.5, relay: 'K1', engaged: true }, { t: 1.5, motor: 'M1', min: 3000 }] }]; return B.done(); }
  },
  {
    id: 'zener', name: 'تنظیم‌کننده‌ی ولتاژ با دیود زنر', note: 'ورودی ۱۲V ، مقاومت ۴۷۰Ω و زنر ۵٫۱V: خروجی حدود ۵٫۱V ثابت می‌ماند. ولتاژ ورودی را تغییر دهید.', scope: { t: 1e-3, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('V', 4, 12, 0, { value: '12' }); add('GND', 4, 17); add('R', 10, 8, 0, { value: '470' }); add('ZENER', 16, 12, 3, { vz: '5.1' }); add('R', 22, 12, 1, { value: '1k' }); add('GND', 19, 17);
      L('V1.+', 'R1.1'); L('R1.2', 'DZ1.K'); L('R1.2', 'R2.1'); L('DZ1.A', 'GND2.GND'); L('R2.2', 'GND2.GND'); L('V1.−', 'GND1.GND'); B.probe('R1.2');
      B.S.meta.tests = [{ name: 'تثبیت ۵٫۱V', checks: [{ t: .01, v: 'R1.2', min: 4.8, max: 5.4 }] }]; return B.done(); }
  },
  {
    id: 'vreg', name: 'رگولاتور خطی ۷۸۰۵', note: 'ورودی را از ۱۲V به ۶V کم کنید تا افت ولتاژ (dropout) را ببینید. خروجی از حدود ۷V به پایین دنبال ورودی می‌رود.', scope: { t: 1e-3, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('V', 4, 12, 0, { value: '12' }); add('GND', 4, 17); add('C', 8, 12, 1, { value: '100u' }); add('VREG', 14, 10, 0, { vout: '5', drop: '2' }); add('R', 20, 12, 1, { value: '100' }); add('GND', 8, 17);
      L('V1.+', 'VR1.IN'); L('C1.1', 'VR1.IN'); L('C1.2', 'GND2.GND'); L('VR1.OUT', 'R1.1'); L('R1.2', 'GND2.GND'); L('V1.−', 'GND1.GND'); B.probe('VR1.IN'); B.probe('VR1.OUT');
      B.S.meta.tests = [{ name: 'خروجی ۵V', checks: [{ t: .05, v: 'VR1.OUT', min: 4.8, max: 5.1 }] }]; return B.done(); }
  },
  {
    id: 'rgb', name: 'ESP32 — LED رنگی RGB با PWM', note: 'سه کانال PWM با فاز متفاوت؛ رنگ LED به‌طور پیوسته عوض می‌شود.', scope: { t: 2e-3, v: 1 },
    build() { const B = makeBuilder(), { add, L } = B; add('ESP32', 12, 14, 0, { code: SK.rgb }); add('RGB', 34, 10); add('R', 24, 5, 0, { value: '150' }); add('R', 24, 9, 0, { value: '150' }); add('R', 24, 13, 0, { value: '100' }); add('GND', 38, 14);
      L('ESP1.G23', 'R1.1'); L('R1.2', 'LED1.R'); L('ESP1.G22', 'R2.1'); L('R2.2', 'LED1.G'); L('ESP1.G21', 'R3.1'); L('R3.2', 'LED1.B'); L('LED1.K', 'GND1.GND'); return B.done(); }
  },
  {
    id: 'melody', name: 'Arduino Uno — بیزر و موسیقی', note: 'تابع tone() روی D8. دکمه‌ی 🔊 بالای بوم را بزنید تا صدا پخش شود.', scope: { t: 2e-3, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 12, 14, 0, { code: SK.melody }); add('BUZZER', 24, 12); add('GND', 28, 15); L('UNO1.D8', 'BZ1.+'); L('BZ1.−', 'GND1.GND'); B.probe('UNO1.D8'); return B.done(); }
  },
  {
    id: 'motor-pwm', name: 'کنترل سرعت موتور DC با PWM', note: 'پتانسیومتر روی A0 ، ماسفت N روی D9 و دیود هرزگرد. لغزنده‌ی پتانسیومتر را بکشید و دور موتور را در پنل ویژگی‌ها ببینید.', scope: { t: 5e-3, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 12, 14, 0, { code: SK.motor }); add('POT', 3, 13, 3, { value: '10k', pos: 60 }); add('GND', 3, 18);
      add('R', 22, 11, 0, { value: '100' }); add('R', 25, 16, 1, { value: '10k' }); add('NMOS', 28, 12); add('GND', 28, 18); add('V', 40, 12, 0, { value: '9' }); add('GND', 40, 17); add('MOTOR', 34, 5, 0, { vr: '9' }); add('D', 38, 8, 3);
      L('RV1.W', 'UNO1.A0'); L('RV1.B', 'UNO1.5V'); L('RV1.A', 'GND1.GND'); L('UNO1.D9', 'R1.1'); L('R1.2', 'M1.G'); L('R2.1', 'M1.G'); L('R2.2', 'GND2.GND'); L('M1.S', 'GND2.GND');
      L('V1.+', 'M2.+'); L('M2.−', 'M1.D'); L('D1.A', 'M1.D'); L('D1.K', 'V1.+'); L('V1.−', 'GND3.GND'); B.probe('M1.D'); return B.done(); }
  },
  {
    id: 'esp-py', name: 'ESP32 — MicroPython', note: 'همین برد با زبان MicroPython (machine.Pin / PWM / ADC / time). زبان را از تب «کد» می‌توان به C++ یا JavaScript تغییر داد.', scope: { t: .2, v: 1 },
    build() { const B = makeBuilder(), { add, L } = B; add('ESP32', 12, 14, 0, { code: SK.py_blink, lang: 'py' }); add('R', 22, 14, 0, { value: '150' }); add('LED', 27, 16, 1, { color: 'blue' }); add('GND', 27, 20);
      L('ESP1.G4', 'R1.1'); L('R1.2', 'LED1.A'); L('LED1.K', 'GND1.GND'); B.probe('ESP1.G4'); return B.done(); }
  },
  {
    id: 'esp-js', name: 'ESP32 — JavaScript', note: 'برنامه‌نویسی برد با JavaScript (توابع Arduino در دسترس هستند و console.log به سریال می‌رود).', scope: { t: .5, v: 1 },
    build() { const B = makeBuilder(), { add, L } = B; add('ESP32', 12, 14, 0, { code: SK.js_blink, lang: 'js' }); add('R', 22, 18, 0, { value: '150' }); add('LED', 27, 20, 1, { color: 'green' }); add('GND', 27, 24);
      L('ESP1.G2', 'R1.1'); L('R1.2', 'LED1.A'); L('LED1.K', 'GND1.GND'); B.probe('ESP1.G2'); return B.done(); }
  },
  {
    id: 'rlc', name: 'مدار تشدید RLC (باندگذر) — تحلیل AC', note: 'به تب «تحلیل» بروید و «اجرای AC» را بزنید: قله‌ی تشدید نزدیک f₀ = 1/(2π√LC) ≈ 1.59 kHz (بهره‌ی قله −6dB به‌خاطر تقسیم R). مقدار R را کم کنید تا Q بالا برود.', scope: { t: 1e-3, v: .5 },
    build() { const B = makeBuilder(), { add, L } = B; add('ACV', 4, 10, 0, { amp: '1', freq: '1.59k' }); add('R', 12, 6, 0, { value: '50' }); add('L', 20, 6, 0, { value: '10m' }); add('C', 28, 8, 1, { value: '1u' }); add('R', 34, 10, 1, { value: '50' }); add('GND', 4, 16);
      L('FG1.+', 'R1.1'); L('R1.2', 'L1.1'); L('L1.2', 'C1.1'); L('C1.2', 'R2.1'); L('R2.2', 'GND1.GND'); L('FG1.−', 'GND1.GND'); B.probe('FG1.+'); B.probe('R2.1');
      B.S.meta.tests = [{ name: 'تشدید در f0', checks: [{ t: 0, ac: 'P2', f: 1592, min: -6.5, max: -5.5 }, { t: 0, ac: 'P2', f: 100, max: -20 }] }]; return B.done(); }
  },
  {
    id: 'lowpass2', name: 'فیلتر پایین‌گذر RC دو طبقه — تحلیل AC', note: 'دو طبقه‌ی RC پشت‌سرهم: شیب ۴۰dB/dec. در تب «تحلیل» Bode را رسم کنید و فرکانس -3dB را ببینید.', scope: { t: 1e-3, v: 1 },
    build() { const B = makeBuilder(), { add, L } = B; add('ACV', 4, 10, 0, { amp: '1', freq: '1k' }); add('R', 12, 6, 0, { value: '1k' }); add('C', 18, 10, 1, { value: '100n' }); add('R', 24, 6, 0, { value: '1k' }); add('C', 30, 10, 1, { value: '100n' }); add('GND', 4, 16);
      L('FG1.+', 'R1.1'); L('R1.2', 'C1.1'); L('R1.2', 'R2.1'); L('R2.2', 'C2.1'); L('C1.2', 'GND1.GND'); L('C2.2', 'GND1.GND'); L('FG1.−', 'GND1.GND'); B.probe('FG1.+'); B.probe('C2.1'); return B.done(); }
  },
  {
    id: 'oled', name: 'Arduino Uno — OLED SSD1306', note: 'نمایشگر OLED 128×64 با Adafruit_SSD1306 و GFX: متن با فونت ۵×۷ ، مستطیل و توپ متحرک. اگر آدرس/پایه‌ها را اشتباه بزنید begin() مقدار false می‌دهد.', scope: { t: .1, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 18, 14, 0, { code: SK.oled }); add('OLED', 2, 10, 0, { addr: '0x3C' });
      L('UNO1.A4', 'OLED1.SDA'); L('UNO1.A5', 'OLED1.SCL'); L('UNO1.5V', 'OLED1.VCC');
      B.S.meta.tests = [{ name: 'OLED روشن می‌شود', checks: [{ t: .8, oled: 'OLED1', litMin: 150 }] }]; return B.done(); }
  },
  {
    id: 'class-demo', name: 'C++ کلاس — دو چشمک‌زن مستقل', note: 'کلاس Blinker با constructor ، لیست مقداردهی و متدها. دو شیء با ریتم متفاوت روی D13 و D12 (برنامه‌نویسی شی‌گرا بدون delay).', scope: { t: .5, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 12, 14, 0, { code: SK.cls }); add('R', 22, 5, 0, { value: '220' }); add('LED', 27, 7, 1, { color: 'red' }); add('R', 22, 11, 0, { value: '220' }); add('LED', 27, 13, 1, { color: 'green' }); add('GND', 27, 18);
      L('UNO1.D13', 'R1.1'); L('R1.2', 'LED1.A'); L('LED1.K', 'GND1.GND'); L('UNO1.D12', 'R2.1'); L('R2.2', 'LED2.A'); L('LED2.K', 'GND1.GND'); B.probe('UNO1.D13'); B.probe('UNO1.D12');
      B.S.meta.tests = [{ name: 'کلاس کار می‌کند', checks: [{ t: 2.5, serial: 'UNO1', contains: 'fast=10' }] }]; return B.done(); }
  },
