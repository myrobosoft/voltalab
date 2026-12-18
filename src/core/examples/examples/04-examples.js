  {
    id: 'mqtt-iot', name: 'اینترنت اشیا: دو ESP32 با MQTT', note: 'برد چپ پتانسیومتر را می‌خواند و روی بروکر منتشر می‌کند؛ برد راست مشترک است و روشنایی LED را با PWM تنظیم می‌کند. یک «feed» مجازی هم هر ۲ ثانیه دما منتشر می‌کند. لاگ بروکر در تب «شبکه».', scope: { t: .5, v: 1 },
    build() { const B = makeBuilder(), { add, L } = B; add('ESP32', 14, 14, 0, { code: SK.mqtt_pub }); add('POT', 3, 10, 3, { value: '10k', pos: 70 }); add('GND', 3, 14);
      add('ESP32', 56, 14, 0, { code: SK.mqtt_sub }); add('R', 68, 16, 0, { value: '150' }); add('LED', 73, 18, 1, { color: 'green' }); add('GND', 73, 22);
      L('RV1.W', 'ESP1.G34'); L('RV1.B', 'ESP1.3V3'); L('RV1.A', 'GND1.GND'); L('ESP2.G4', 'R1.1'); L('R1.2', 'LED1.A'); L('LED1.K', 'GND2.GND');
      B.S.meta.network = { feeds: [{ topic: 'voltalab/demo/temp', every: 2, payload: '{rand:20-30}' }] };
      B.S.meta.tests = [{ name: 'پیام به برد دوم می‌رسد', checks: [{ t: 3.5, serial: 'ESP2', contains: 'voltalab/demo/pot' }, { t: 3.5, serial: 'ESP2', contains: 'duty=' }] }]; return B.done(); }
  },
  {
    id: 'esp-queue', name: 'ESP32 — FreeRTOS Queue', note: 'xQueueCreate/Send/Receive بین دو تسک (انتقال مقدار با &متغیر پشتیبانی می‌شود).', scope: { t: .5, v: 1 },
    build() { const B = makeBuilder(), { add } = B; add('ESP32', 12, 14, 0, { code: SK.queue });
      B.S.meta.tests = [{ name: 'صف', checks: [{ t: 1.2, serial: 'ESP1', contains: 'دریافت 25' }] }]; return B.S; }
  },
  {
    id: 'ds3231', name: 'ساعت واقعی DS3231 + RTClib (Uno)', note: 'زمان اولیه را در ویژگی‌های DS3231 بگذارید (مثلاً قبل از نیمه‌شب برای دیدن تغییر تاریخ). در ثانیه‌ی ۵ برنامه ساعت را با adjust() عوض می‌کند. دقت رجیسترها (BCD) واقعی است.', scope: { t: .5, v: 1 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 18, 14, 0, { code: SK.rtc }); add('DS3231', 2, 10, 0, { start: '2026-03-01 23:59:58', temp: 27 }); L('UNO1.A4', 'RTC1.SDA'); L('UNO1.A5', 'RTC1.SCL'); L('UNO1.5V', 'RTC1.VCC');
      B.S.meta.tests = [{ name: 'تغییر تاریخ', checks: [{ t: 3, serial: 'UNO1', contains: '2026-03-02 00:00:00' }] }]; return B.done(); }
  },
  {
    id: 'nano-blink', name: 'Arduino Nano — Blink', note: 'برد Nano: همان ATmega328 با پایه‌های اضافه‌ی آنالوگ A6 و A7.', scope: { t: .2, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('NANO', 12, 14, 0, { code: SK.blink }); add('R', 21, 7, 0, { value: '220' }); add('LED', 26, 9, 1, { color: 'red' }); add('GND', 26, 13);
      L('NANO1.D13', 'R1.1'); L('R1.2', 'LED1.A'); L('LED1.K', 'GND1.GND'); B.probe('NANO1.D13'); return B.done(); }
  },
  {
    id: 'mega-uart', name: 'Arduino Mega — چند UART و چند LED', note: 'Mega دو پورت سریال خودش را با یک سیم به هم وصل کرده (TX1=18 ← RX2=17) و پیام‌ها را می‌خواند؛ سه LED روی پایه‌های ۲۲، ۴۰ و ۵۳ می‌چرخند.', scope: { t: .3, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('MEGA', 22, 18, 0, { code: SK.mega_uart }); add('GND', 40, 4);
      [['D22', 'LED1', 'green'], ['D40', 'LED2', 'yellow'], ['D53', 'LED3', 'red']].forEach(([pin, nm, col], k) => { add('R', 36, 30 + k * 6, 0, { value: '220' }); add('LED', 42, 32 + k * 6, 1, { color: col }); });
      L('MEGA1.D18', 'MEGA1.D17'); L('MEGA1.D22', 'R1.1'); L('R1.2', 'LED1.A'); L('MEGA1.D40', 'R2.1'); L('R2.2', 'LED2.A'); L('MEGA1.D53', 'R3.1'); L('R3.2', 'LED3.A'); ['LED1', 'LED2', 'LED3'].forEach(n => L(n + '.K', 'GND1.GND'));
      B.S.meta.tests = [{ name: 'UART داخلی Mega', checks: [{ t: 1.5, serial: 'MEGA1', contains: 'LED 40' }, { t: 1.5, serial: 'MEGA1', contains: 'LED 53' }] }]; return B.done(); }
  },
  {
    id: 'pico-py', name: 'Raspberry Pi Pico — MicroPython (ADC → PWM)', note: 'ADC(Pin(26)).read_u16() و PWM.duty_u16 روی LED خارجی GP15 ؛ LED داخلی GP25 چشمک می‌زند. مقدار پتانسیومتر را تغییر دهید.', scope: { t: .2, v: 1 },
    build() { const B = makeBuilder(), { add, L } = B; add('PICO', 22, 14, 0, { code: SK.pico_py, lang: 'py' }); add('POT', 6, 12, 3, { value: '10k', pos: 60 }); add('GND', 6, 20); add('R', 36, 10, 0, { value: '220' }); add('LED', 42, 12, 1, { color: 'blue' }); add('GND', 42, 17);
      L('RV1.W', 'PICO1.GP26'); L('RV1.A', 'PICO1.3V3'); L('RV1.B', 'GND1.GND'); L('PICO1.GP15', 'R1.1'); L('R1.2', 'LED1.A'); L('LED1.K', 'GND2.GND'); B.probe('PICO1.GP15');
      B.S.meta.tests = [{ name: 'ADC پیکو', checks: [{ t: .6, serial: 'PICO1', contains: 'pot=' }, { t: .6, serial: 'PICO1', contains: 'duty=40%' }] }]; return B.done(); }
  },
  {
    id: 'pico-cpp', name: 'Raspberry Pi Pico — Arduino (ADC → PWM)', note: 'همان مدار با C++ و core آردوینو برای Pico (analogRead 10 بیتی ، analogWrite ، A0=GP26).', scope: { t: .2, v: 1 },
    build() { const B = makeBuilder(), { add, L } = B; add('PICO', 22, 14, 0, { code: SK.pico_cpp }); add('POT', 6, 12, 3, { value: '10k', pos: 25 }); add('GND', 6, 20); add('R', 36, 10, 0, { value: '220' }); add('LED', 42, 12, 1, { color: 'blue' }); add('GND', 42, 17);
      L('RV1.W', 'PICO1.GP26'); L('RV1.A', 'PICO1.3V3'); L('RV1.B', 'GND1.GND'); L('PICO1.GP15', 'R1.1'); L('R1.2', 'LED1.A'); L('LED1.K', 'GND2.GND'); B.probe('PICO1.GP15');
      B.S.meta.tests = [{ name: 'خواندن A0', checks: [{ t: .6, serial: 'PICO1', contains: 'raw=767' }] }]; return B.done(); }
  },
  {
    id: 'sr595-leds', name: '74HC595 — ۸ LED با سه پایه (Knight Rider)', note: 'با shiftOut هشت LED را با فقط سه پایه‌ی Uno کنترل می‌کنید (SER=D4 ، SRCLK=D3 ، RCLK=D2). لبه‌های کلاک و لچ دقیقاً شبیه‌سازی می‌شوند (حتی bit-bang دستی).', scope: { t: .2, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 8, 3, 0, { code: SK.sr595 }); add('SR595', 30, 16, 0, {}); add('V', 22, 8, 0, { value: '5' }); add('GND', 24, 27);
      L('UNO1.D4', 'SR1.SER'); L('UNO1.D3', 'SR1.SRCLK'); L('UNO1.D2', 'SR1.RCLK'); L('V1.+', 'SR1.VCC'); L('V1.+', 'SR1.SRCLR'); L('V1.−', 'GND1.GND'); L('SR1.GND', 'GND1.GND'); L('SR1.OE', 'GND1.GND');
      ['QA', 'QB', 'QC', 'QD', 'QE', 'QF', 'QG', 'QH'].forEach((q, k) => { const y = 9 + k * 2; add('R', 42, y, 0, { value: '330' }); add('LED', 49, y, 0, { color: k % 2 ? 'green' : 'red' }); L('SR1.' + q, 'R' + (k + 1) + '.1'); L('R' + (k + 1) + '.2', 'LED' + (k + 1) + '.A'); L('LED' + (k + 1) + '.K', 'GND1.GND'); });
      B.probe('SR1.QA'); B.S.meta.tests = [{ name: 'اجرا بدون خطا', checks: [{ t: .5, v: 'SR1.QA', min: -.1, max: 5.2 }] }]; return B.done(); }
  },
  {
    id: 'seg7-595', name: '۷-سگمنتی یک‌رقمی + 74HC595 (شمارش هگز)', note: 'الگوی هر رقم از جدول font می‌آید و با shiftOut به ۷۴HC۵۹۵ می‌رود؛ QA…QH از طریق مقاومت ۲۲۰Ω به سگمنت‌های a…dp وصل‌اند (کاتد مشترک روی زمین).', scope: { t: .5, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 8, 3, 0, { code: SK.seg7 }); add('SR595', 30, 16, 0, {}); add('V', 22, 8, 0, { value: '5' }); add('GND', 24, 27); add('SEG7', 62, 16, 0, { kind: 'cc', color: 'red' }); add('GND', 62, 26);
      L('UNO1.D4', 'SR1.SER'); L('UNO1.D3', 'SR1.SRCLK'); L('UNO1.D2', 'SR1.RCLK'); L('V1.+', 'SR1.VCC'); L('V1.+', 'SR1.SRCLR'); L('V1.−', 'GND1.GND'); L('SR1.GND', 'GND1.GND'); L('SR1.OE', 'GND1.GND'); L('DS1.COM', 'GND2.GND');
      ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp'].forEach((sg, k) => { const q = ['QA', 'QB', 'QC', 'QD', 'QE', 'QF', 'QG', 'QH'][k]; add('R', 46, 9 + k * 2, 0, { value: '220' }); L('SR1.' + q, 'R' + (k + 1) + '.1'); L('R' + (k + 1) + '.2', 'DS1.' + sg); });
      B.S.meta.tests = [{ name: 'شمارش', checks: [{ t: 1.6, serial: 'UNO1', contains: '3' }] }]; return B.done(); }
  },
  {
    id: 'seg4-mux', name: 'نمایشگر ۴ رقمی مالتی‌پلکس (Uno)', note: 'هر رقم ~۲ms روشن می‌شود و ۴ رقم همزمان پایدار دیده می‌شوند. روشنایی از جریان متوسط هر سگمنت می‌آید (duty = ¼). عدد را از کد تغییر دهید.', scope: { t: .01, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 8, 16, 0, { code: SK.seg4 }); add('SEG7X4', 52, 16, 0, { kind: 'cc', color: 'green' });
      ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp'].forEach((sg, k) => { add('R', 32, 14 + k * 2, 0, { value: '220' }); L('UNO1.D' + (9 - k), 'R' + (k + 1) + '.1'); L('R' + (k + 1) + '.2', 'DS1.' + sg); });
      [13, 12, 11, 10].forEach((dp, k) => L('UNO1.D' + dp, 'DS1.D' + (k + 1))); B.S.meta.tests = [{ name: 'بدون خطا', checks: [{ t: .3, v: 'UNO1.D10', min: -.1, max: 5.2 }] }]; return B.done(); }
  },
  {
    id: 'keypad-uno', name: 'کی‌پد ۴×۴ + قفل رمزی (Uno)', note: 'در حال اجرا روی کلیدهای کی‌پد کلیک/لمس کنید. رمز ۱۲۳۴ و بعد # را بزنید (* = پاک). کتابخانه‌ی Keypad اسکن واقعی سطر/ستون انجام می‌دهد.', scope: { t: .2, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 8, 16, 0, { code: SK.keypad }); add('KEYPAD', 40, 14, 0, {});
      [['R1', 'D9'], ['R2', 'D8'], ['R3', 'D7'], ['R4', 'D6'], ['C1', 'D5'], ['C2', 'D4'], ['C3', 'D3'], ['C4', 'D2']].forEach(([a, b]) => L('KP1.' + a, 'UNO1.' + b));
      B.S.meta.tests = [{ name: 'شروع', checks: [{ t: .3, serial: 'UNO1', contains: 'کد را وارد کنید' }] }]; return B.done(); }
  },
  {
    id: 'encoder-uno', name: 'انکودر چرخشی KY-040 (Uno)', note: 'در حال اجرا با دکمه‌های ↺ ↻ روی قطعه یا چرخ ماوس بچرخانید و کلید SW را بزنید. شمارنده در سریال مانیتور.', scope: { t: .02, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 8, 16, 0, { code: SK.encoder }); add('ENC', 36, 12, 0, {}); add('GND', 36, 22);
      L('ENC1.CLK', 'UNO1.D4'); L('ENC1.DT', 'UNO1.D3'); L('ENC1.SW', 'UNO1.D2'); L('ENC1.+', 'UNO1.5V'); L('ENC1.GND', 'GND1.GND'); B.probe('ENC1.CLK'); B.probe('ENC1.DT');
      B.S.meta.tests = [{ name: 'شروع', checks: [{ t: .2, v: 'ENC1.CLK', min: 4.5, max: 5.2 }] }]; return B.done(); }
  },
  {
    id: 'power-supply', name: 'منبع تغذیه: ترانسفورمر ← پل دیود ← خازن ← ۷۸۰۵', note: '۲۳۰V/۵۰Hz (پیک ۳۲۵V) با نسبت ۰٫۰۴ به ≈۹V می‌رسد؛ پل دیود و خازن ۲۲۰۰µF ولتاژ DC با ریپل ۱۰۰Hz می‌دهند و رگولاتور ۵V پایدار می‌کند. پراب P1 خروجی خازن و P2 خروجی رگولاتور؛ ریپل را در اسکوپ ببینید.', scope: { t: .01, v: 5 },
    build() { const B = makeBuilder(), { add, L } = B; add('ACV', 2, 10, 0, { amp: '325', freq: '50', wave: 'sine' }); add('XFMR', 14, 10, 0, { n: '0.04' }); add('BRIDGE', 28, 10, 0, {}); add('C', 36, 10, 1, { value: '2200u' }); add('VREG', 44, 6, 0, { vout: '5', drop: '2' }); add('C', 52, 10, 1, { value: '100u' }); add('R', 58, 10, 1, { value: '100' }); add('GND', 2, 18); add('GND', 28, 16); add('GND', 44, 16);
      L('FG1.+', 'T1.P1'); L('FG1.−', 'GND1.GND'); L('T1.P2', 'GND1.GND'); L('T1.S1', 'BR1.AC1'); L('T1.S2', 'BR1.AC2'); L('BR1.−', 'GND2.GND'); L('BR1.+', 'C1.1'); L('C1.2', 'GND2.GND'); L('BR1.+', 'VR1.IN'); L('VR1.GND', 'GND3.GND'); L('VR1.OUT', 'C2.1'); L('C2.2', 'GND3.GND'); L('VR1.OUT', 'R1.1'); L('R1.2', 'GND3.GND');
      B.probe('BR1.+'); B.probe('VR1.OUT'); B.probe('T1.S1');
      B.S.meta.tests = [{ name: 'خروجی DC و رگولاتور', checks: [{ t: .5, v: 'BR1.+', min: 9, max: 13 }, { t: .5, v: 'VR1.OUT', min: 4.8, max: 5.2 }] }]; return B.done(); }
  },
  {
    id: 'lm35-joystick', name: 'LM35 و جوی‌استیک (Uno)', note: 'دمای LM35 را با اسلایدر عوض کنید (۳۷°C → ۰٫۳۷V). جوی‌استیک را روی صفحه بکشید و SW را بزنید؛ خروجی در سریال مانیتور.', scope: { t: .2, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 8, 16, 0, { code: SK.sensors }); add('TSENS', 34, 8, 0, { model: 'lm35', temp: 37 }); add('JOY', 34, 24, 0, { x: '30', y: '70' }); add('V', 26, 40, 0, { value: '5' }); add('GND', 26, 46);
      L('TS1.OUT', 'UNO1.A0'); L('JOY1.VRx', 'UNO1.A1'); L('JOY1.VRy', 'UNO1.A2'); L('JOY1.SW', 'UNO1.D2'); L('TS1.+Vs', 'UNO1.5V'); L('JOY1.5V', 'UNO1.5V'); L('TS1.GND', 'GND1.GND'); L('JOY1.GND', 'GND1.GND');
      B.S.meta.tests = [{ name: 'خواندن حسگرها', checks: [{ t: 1, serial: 'UNO1', contains: 'T=36.' }, { t: 1, serial: 'UNO1', contains: 'SW=up' }] }]; return B.done(); }
  },

  {
    id: 'uln2003-28byj', name: 'موتور 28BYJ-48 + ULN2003 (Uno)', note: 'کلاسیک آردوینو: Stepper(2048, 8,10,9,11) روی ULN2003؛ COM به +5V. روی OUT1 پراب است: جهش ولتاژ سیم‌پیچ را دیودهای فلای‌بک روی COM می‌گیرند. سرعت را بالا ببرید تا گام از دست برود (>۵۰۰ گام/s ≈ ۱۵rpm).', scope: { t: .05, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 12, 16, 0, { code: SK.uln_28byj }); add('ULN2003', 34, 14); add('STEPPER28', 50, 14, 0, {}); add('V', 34, 28, 0, { value: '5' }); add('GND', 34, 33);
      L('UNO1.D8', 'ULN1.IN1'); L('UNO1.D9', 'ULN1.IN2'); L('UNO1.D10', 'ULN1.IN3'); L('UNO1.D11', 'ULN1.IN4'); L('ULN1.OUT1', 'STM1.A'); L('ULN1.OUT2', 'STM1.B'); L('ULN1.OUT3', 'STM1.C'); L('ULN1.OUT4', 'STM1.D');
      L('V1.+', 'STM1.COM'); L('V1.+', 'ULN1.COM'); L('V1.−', 'GND1.GND'); L('ULN1.GND', 'GND1.GND'); B.probe('ULN1.OUT1');
      B.S.meta.tests = [{ name: 'ربع دور و برگشت', checks: [{ t: 1.8, stepper: 'STM1', min: 500, max: 520 }, { t: 3.7, stepper: 'STM1', min: -8, max: 8 }] }]; return B.done(); }
  },
  {
    id: 'a4988-accel', name: 'A4988 + NEMA17 + AccelStepper (STEP/DIR)', note: 'AccelStepper::DRIVER با شتاب: یک دور (۳۲۰۰ ریزگام) رفت و برگشت. ریزگام 1/16 با MS1..3=5V ؛ جریان ۱A (imax). VMOT=12V ، VDD=5V ، RST و SLP به هم وصل‌اند. ولتاژ دو سر سیم‌پیچ‌ها (پراب روی 1A و 2A) با ریزگام سینوسی/کسینوسی می‌شود؛ مقیاس زمان اسکوپ را به ۵۰ms ببرید.', scope: { t: .5, v: 5 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 12, 18, 0, { code: SK.a4988_accel }); add('A4988', 36, 16, 0, { imax: '1' }); add('STEPPER', 54, 14, 0, {}); add('V', 36, 32, 0, { value: '12' }); add('GND', 36, 37);
      L('UNO1.D3', 'DRV1.STEP'); L('UNO1.D4', 'DRV1.DIR'); L('UNO1.5V', 'DRV1.VDD'); L('UNO1.5V', 'DRV1.MS1'); L('UNO1.5V', 'DRV1.MS2'); L('UNO1.5V', 'DRV1.MS3'); L('DRV1.RST', 'DRV1.SLP'); L('DRV1.SLP', 'UNO1.5V');
      L('V1.+', 'DRV1.VMOT'); L('V1.−', 'GND1.GND'); L('DRV1.GND', 'GND1.GND'); L('DRV1.1A', 'STP1.A+'); L('DRV1.1B', 'STP1.A−'); L('DRV1.2A', 'STP1.B+'); L('DRV1.2B', 'STP1.B−'); B.probe('DRV1.1A'); B.probe('DRV1.2A');
      B.S.meta.tests = [{ name: 'یک دور = ۲۰۰ گام کامل', checks: [{ t: 2.6, serial: 'UNO1', contains: 'pos=3200' }, { t: 2.6, stepper: 'STP1', min: 198, max: 202 }] }]; return B.done(); }
  },

  {
    id: 'bluepill-blink', name: 'STM32 Blue Pill — Blink (Arduino core)', note: 'برد Blue Pill (STM32F103C8): پایه‌ها PA0..PC15 ، ADC ۱۲بیتی ، منطق ۳٫۳V. LED داخلی PC13 فعال‌پایین است (LOW = روشن). LED خارجی روی PA0.', scope: { t: 1, v: 1 },
    build() { const B = makeBuilder(), { add, L } = B; add('BLUEPILL', 16, 16, 0, { code: SK.stm_blink }); add('R', 30, 21, 0, { value: '330' }); add('LED', 36, 23, 1, { color: 'red' }); add('GND', 36, 27);
      L('BP1.PA0', 'R1.1'); L('R1.2', 'LED1.A'); L('LED1.K', 'GND1.GND'); B.probe('BP1.PA0');
      B.S.meta.tests = [{ name: 'LED خارجی چشمک می‌زند', checks: [{ t: .25, led: 'LED1', on: true }, { t: .75, led: 'LED1', on: false }, { t: .25, serial: 'BP1', contains: 'ON' }] }]; return B.done(); }
  },
  {
    id: 'bluepill-hal-c', name: 'STM32 Blue Pill — کد C با HAL (CubeMX)', note: 'برنامه‌ی C کامل با int main() ، HAL_GPIO_Init ، HAL_GPIO_TogglePin و HAL_Delay — شامل SystemClock_Config تولیدی CubeMX (ثابت‌ها و توابع RCC/FLASH بی‌اثر پذیرفته می‌شوند). همین کد را می‌توانید در برگه‌ی کد جایگزین کنید.', scope: { t: 1, v: 1 },
    build() { const B = makeBuilder(), { add, L } = B; add('BLUEPILL', 16, 16, 0, { code: SK.stm_hal }); add('R', 30, 21, 0, { value: '330' }); add('LED', 36, 23, 1, { color: 'green' }); add('GND', 36, 27);
      L('BP1.PA0', 'R1.1'); L('R1.2', 'LED1.A'); L('LED1.K', 'GND1.GND'); B.probe('BP1.PA0');
      B.S.meta.tests = [{ name: 'HAL: LED چشمک می‌زند', checks: [{ t: .25, led: 'LED1', on: true }, { t: .75, led: 'LED1', on: false }, { t: 1.25, led: 'LED1', on: true }] }]; return B.done(); }
  },
  {
    id: 'nucleo-adc-pwm', name: 'STM32 Nucleo-F401RE — ADC ۱۲بیتی → PWM', note: 'برد Nucleo با هدرهای Arduino (D0..D15 ، A0..A5) و نام‌های ST (PA5 ، PB3 …) هر دو قابل‌استفاده‌اند. Serial روی USART2 (D0/D1) است. LED کاربر = D13 (PA5).', scope: { t: .5, v: 3 },
    build() { const B = makeBuilder(), { add, L } = B; add('NUCLEO_F401RE', 20, 18, 0, { code: SK.nucleo_adc }); add('POT', 4, 19, 3, { value: '10k', pos: 50 }); add('GND', 4, 25); add('R', 34, 15, 0, { value: '330' }); add('LED', 40, 17, 1, { color: 'blue' }); add('GND', 40, 21);
      L('RV1.W', 'NUC1.A0'); L('RV1.A', 'NUC1.3V3'); L('RV1.B', 'GND1.GND'); L('NUC1.D9', 'R1.1'); L('R1.2', 'LED1.A'); L('LED1.K', 'GND2.GND'); B.probe('NUC1.D9');
      B.S.meta.tests = [{ name: 'ADC ۱۲بیتی و PWM', checks: [{ t: 1.2, serial: 'NUC1', contains: 'adc=2047 duty=127' }] }]; return B.done(); }
  },
  {
    id: 'uno-avr-registers', name: 'Arduino Uno — C خالص با ثبات‌های AVR', note: 'برنامه‌ی C بدون setup/loop: DDRB/PORTB/PIND و _delay_ms مثل avr-gcc. روی PB5 (D13) چشمک می‌زند؛ دکمه‌ی D2 (به GND) را نگه دارید تا LED ثابت روشن بماند.', scope: { t: 1, v: 1 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 14, 16, 0, { code: SK.avr_regs }); add('R', 30, 8, 0, { value: '330' }); add('LED', 36, 10, 1, { color: 'red' }); add('GND', 36, 14); add('BTN', 28, 24, 0, {}); add('GND', 28, 30);
      L('UNO1.D13', 'R1.1'); L('R1.2', 'LED1.A'); L('LED1.K', 'GND1.GND'); L('UNO1.D2', 'SB1.1'); L('SB1.2', 'GND2.GND'); B.probe('UNO1.D13');
      B.S.meta.tests = [{ name: 'ثبات‌های AVR', checks: [{ t: .1, led: 'LED1', on: true }, { t: .35, led: 'LED1', on: false }, { t: .6, led: 'LED1', on: true }] }]; return B.done(); }
  },

  {
    id: 'bluepill-micropython', name: 'STM32 Blue Pill — MicroPython (نام پایه رشته‌ای)', note: 'Pin(\'PC13\') ، Pin(\'A0\') ، PWM(Pin(\'PA6\')) و ADC(Pin(\'A0\')) روی برد STM32 — همین نام‌های رشته‌ای روی Pico/ESP32 هم کار می‌کنند (Pin(\'LED\') ، Pin(\'GP15\')).', scope: { t: .5, v: 3 },
    build() { const B = makeBuilder(), { add, L } = B; add('BLUEPILL', 18, 16, 0, { code: SK.stm_py, lang: 'py' }); add('POT', 4, 21, 3, { value: '10k', pos: 50 }); add('GND', 4, 27); add('R', 32, 10, 0, { value: '330' }); add('LED', 38, 12, 1, { color: 'green' }); add('GND', 38, 17);
      L('RV1.W', 'BP1.PA0'); L('RV1.A', 'BP1.3V3'); L('RV1.B', 'GND1.GND'); L('BP1.PA6', 'R1.1'); L('R1.2', 'LED1.A'); L('LED1.K', 'GND2.GND'); B.probe('BP1.PA6');
      B.S.meta.tests = [{ name: 'ADC/PWM با نام‌های رشته‌ای', checks: [{ t: 1, serial: 'BP1', contains: '3275' }] }]; return B.done(); }
  },
  {
    id: 'bluepill-hal-adc-pwm', name: 'STM32 Blue Pill — HAL: ADC → PWM تایمر', note: 'کد C با HAL_ADC_ConfigChannel / HAL_ADC_GetValue و HAL_TIM_PWM_Start / __HAL_TIM_SET_COMPARE: ADC کانال ۰ = PA0 ، TIM3 کانال ۱ = PA6 (پایه‌های پیش‌فرض CubeMX).', scope: { t: .5, v: 3 },
    build() { const B = makeBuilder(), { add, L } = B; add('BLUEPILL', 18, 16, 0, { code: SK.stm_hal_adc }); add('POT', 4, 21, 3, { value: '10k', pos: 50 }); add('GND', 4, 27); add('R', 32, 10, 0, { value: '330' }); add('LED', 38, 12, 1, { color: 'blue' }); add('GND', 38, 17);
      L('RV1.W', 'BP1.PA0'); L('RV1.A', 'BP1.3V3'); L('RV1.B', 'GND1.GND'); L('BP1.PA6', 'R1.1'); L('R1.2', 'LED1.A'); L('LED1.K', 'GND2.GND'); B.probe('BP1.PA6');
      B.S.meta.tests = [{ name: 'HAL ADC و PWM', checks: [{ t: 1, serial: 'BP1', contains: 'adc=2047' }, { t: 1, led: 'LED1', min: 0.05 }] }]; return B.done(); }
  },
