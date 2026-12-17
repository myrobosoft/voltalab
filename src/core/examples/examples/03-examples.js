  {
    id: 'ntc-div', name: 'ترمومتر با NTC — جاروب دما', note: 'مقسم ولتاژ ۱۰kΩ + NTC. در تب «تحلیل» → «جاروب پارامتری / دما» ، پارامتر RT1.temp را از ۰ تا ۱۰۰°C جارو کنید و منحنی ولتاژ را ببینید.', scope: { t: 1e-3, v: 1 },
    build() { const B = makeBuilder(), { add, L } = B; add('V', 4, 12, 0, { value: '5' }); add('GND', 4, 17); add('R', 12, 8, 0, { value: '10k' }); add('NTC', 20, 12, 1, { temp: 25 });
      L('V1.+', 'R1.1'); L('R1.2', 'RT1.1'); L('RT1.2', 'GND1.GND'); L('V1.−', 'GND1.GND'); B.probe('R1.2');
      B.S.meta.tests = [{ name: 'در ۲۵°C نصف ولتاژ', checks: [{ t: .01, v: 'R1.2', min: 2.45, max: 2.55 }] }]; return B.done(); }
  },
  {
    id: 'diode-temp', name: 'ولتاژ دیود بر حسب دما (≈ −2mV/°C)', note: 'دیود سیلیکونی با مقاومت ۴۳۰Ω. پارامتر «temp» (دمای محیط) را از ۰ تا ۱۰۰°C جارو کنید: Vf حدود ۲mV به‌ازای هر درجه کم می‌شود. یا دمای محیط را از نوار بالا بگذارید.', scope: { t: 1e-3, v: 1 },
    build() { const B = makeBuilder(), { add, L } = B; add('V', 4, 12, 0, { value: '5' }); add('GND', 4, 17); add('R', 12, 8, 0, { value: '430' }); add('D', 20, 12, 1); L('V1.+', 'R1.1'); L('R1.2', 'D1.A'); L('D1.K', 'GND1.GND'); L('V1.−', 'GND1.GND'); B.probe('D1.A');
      B.S.meta.tests = [{ name: 'Vf در دمای اتاق', checks: [{ t: .01, v: 'D1.A', min: .6, max: .72 }] }]; return B.done(); }
  },
  {
    id: 'thd-clip', name: 'اعوجاج و THD — برش (clipping) آپ‌امپ', note: 'دامنه‌ی ورودی ۱٫۲V × بهره ۱۱ = ۱۳٫۲V اما اشباع ±۱۲V است → موج بریده و هارمونیک‌های فرد. در اسکوپ «FFT» را بزنید یا از تب «تحلیل» → «FFT و THD» اجرا کنید. دامنه را به ۰٫۵V برسانید تا THD تقریباً صفر شود.', scope: { t: 2e-4, v: 5 },
    build() { const S = EXAMPLES.find(e => e.id === 'opamp').build(); S.comps.find(c => c.type === 'ACV').props.amp = '1.2';
      S.meta.tests = [{ name: 'برش → THD بالا', time: .02, checks: [{ t: .02, thd: 'P2', fund: 1000, min: 2 }] }]; return S; }
  },
  {
    id: 'tft', name: 'ESP32 — نمایشگر رنگی TFT (ST7735)', note: 'Adafruit_ST7735 + GFX با رنگ ۱۶ بیتی: شکل‌ها، متن رنگی و نوار پیشرفت. SPI سخت‌افزاری ESP32 (MOSI=23 ، SCK=18). پایه‌ی LED بک‌لایت است.', scope: { t: .1, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('ESP32', 12, 14, 0, { code: SK.tft }); add('TFT', 31, 12, 1, { model: 'st7735' });
      L('ESP1.G23', 'TFT1.MOSI'); L('ESP1.G18', 'TFT1.SCK'); L('ESP1.G5', 'TFT1.CS'); L('ESP1.G4', 'TFT1.RST'); L('ESP1.G16', 'TFT1.DC'); L('ESP1.5V', 'TFT1.VCC'); L('ESP1.5V', 'TFT1.LED');
      B.S.meta.tests = [{ name: 'TFT رسم می‌شود', checks: [{ t: 1, tft: 'TFT1', litMin: 2000 }] }]; return B.done(); }
  },
  {
    id: 'esp-py-oled', name: 'ESP32 — MicroPython + OLED (ssd1306)', note: 'ماژول ssd1306 و I2C در MicroPython (I2C.scan ، text ، rect ، fill_rect ، show) روی همان OLED مدار.', scope: { t: .1, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('ESP32', 18, 14, 0, { code: SK.py_oled, lang: 'py' }); add('OLED', 2, 10, 0, { addr: '0x3C' });
      L('ESP1.G21', 'OLED1.SDA'); L('ESP1.G22', 'OLED1.SCL'); L('ESP1.3V3', 'OLED1.VCC');
      B.S.meta.tests = [{ name: 'OLED از MicroPython', checks: [{ t: .8, oled: 'OLED1', litMin: 100 }, { t: .8, serial: 'ESP1', contains: 'I2C devices: [60]' }] }]; return B.done(); }
  },
  {
    id: 'esp-py-class', name: 'MicroPython — کلاس، وراثت و قالب‌بندی', note: 'فقط خروجی سریال: class و super() ، آرگومان نام‌دار ، %-formatting و str.format. تب «سریال مانیتور» را ببینید.', scope: { t: .1, v: 1 },
    build() { const B = makeBuilder(), { add } = B; add('ESP32', 12, 14, 0, { code: SK.py_class, lang: 'py' });
      B.S.meta.tests = [{ name: 'خروجی کلاس', checks: [{ t: .2, serial: 'ESP1', contains: 'ADC1 offset=+0.05' }, { t: .2, serial: 'ESP1', contains: 'raw=4095 -> 3.350 V' }] }]; return B.S; }
  },
  {
    id: 'stepper-l298', name: 'موتور پله‌ای + L298N + کتابخانه‌ی Stepper', note: 'Uno چهار پایه را به L298N می‌دهد؛ منبع ۱۲ولت روی VS. جریان سیم‌پیچ‌ها (RL واقعی) و موقعیت روتور را در پنل ویژگی‌ها ببینید. سرعت را بالا ببرید تا گام از دست برود (stall).', scope: { t: .02, v: 5 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 10, 16, 0, { code: SK.stepper }); add('L298N', 30, 14); add('STEPPER', 44, 14, 0, {}); add('V', 30, 28, 0, { value: '12' }); add('GND', 30, 34);
      L('UNO1.D8', 'DRV1.IN1'); L('UNO1.D9', 'DRV1.IN2'); L('UNO1.D10', 'DRV1.IN3'); L('UNO1.D11', 'DRV1.IN4'); L('V1.+', 'DRV1.VS'); L('V1.−', 'GND1.GND');
      L('DRV1.OUT1', 'STP1.A+'); L('DRV1.OUT2', 'STP1.A−'); L('DRV1.OUT3', 'STP1.B+'); L('DRV1.OUT4', 'STP1.B−'); B.probe('DRV1.OUT1');
      B.S.meta.tests = [{ name: 'یک دور = ۲۰۰ گام', checks: [{ t: 1.1, stepper: 'STP1', min: 190, max: 205 }, { t: 2.7, stepper: 'STP1', min: -5, max: 5 }] }]; return B.done(); }
  },
  {
    id: 'uart-two', name: 'ارتباط UART بین دو برد (Uno ↔ ESP32)', note: 'Uno با SoftwareSerial (RX=D10 ، TX=D11) و ESP32 با Serial2 (RX=16 ، TX=17) — TX هر طرف به RX طرف دیگر. اگر baud را در یکی عوض کنید یا سیم‌ها را جابه‌جا کنید ارتباط قطع می‌شود. خروجی هر دو برد در سریال مانیتور.', scope: { t: .5, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 12, 14, 0, { code: SK.uart_uno }); add('ESP32', 52, 14, 0, { code: SK.uart_esp });
      L('UNO1.D11', 'ESP1.G16'); L('ESP1.G17', 'UNO1.D10');
      B.S.meta.tests = [{ name: 'ping/pong', checks: [{ t: 2, serial: 'ESP1', contains: 'got: ping 2' }, { t: 2, serial: 'UNO1', contains: 'pong 1' }] }]; return B.done(); }
  },
  {
    id: 'mpu6050', name: 'MPU6050 با Wire خام (Uno)', note: 'شتاب‌سنج/ژیروسکوپ I2C. مقدارهای شتاب و ژیرو را در پنل ویژگی تغییر دهید. قبل از نوشتن 0 در رجیستر 0x6B همه‌چیز صفر است (حالت sleep — مثل سخت‌افزار واقعی).', scope: { t: .1, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('UNO', 18, 14, 0, { code: SK.mpu_raw }); add('MPU6050', 2, 10, 0, { ax: '0.1', ay: '-0.05', az: '0.98', gx: '10', temp: 26 });
      L('UNO1.A4', 'MPU1.SDA'); L('UNO1.A5', 'MPU1.SCL'); L('UNO1.5V', 'MPU1.VCC');
      B.S.meta.tests = [{ name: 'خواندن شتاب', checks: [{ t: 1.2, serial: 'UNO1', contains: 'AcZ = 16056' }, { t: 1.2, serial: 'UNO1', contains: 'AcX = 1638' }] }]; return B.done(); }
  },
  {
    id: 'mpu6050-lib', name: 'MPU6050 با Adafruit_MPU6050 (ESP32)', note: 'همان حسگر با کتابخانه و ساختار sensors_event_t (واحدهای m/s² و rad/s).', scope: { t: .1, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('ESP32', 20, 14, 0, { code: SK.mpu_lib }); add('MPU6050', 2, 10, 0, { ax: '0', ay: '0', az: '1', gz: '30', temp: 31 });
      L('ESP1.G21', 'MPU1.SDA'); L('ESP1.G22', 'MPU1.SCL'); L('ESP1.3V3', 'MPU1.VCC');
      B.S.meta.tests = [{ name: 'خواندن با کتابخانه', checks: [{ t: 1.2, serial: 'ESP1', contains: 'a=(0.00, 0.00, 9.81)' }] }]; return B.done(); }
  },
  {
    id: 'bmp280', name: 'BMP280 — دما، فشار و ارتفاع (ESP32)', note: 'فشار را روی ۹۰۰hPa بگذارید تا ارتفاع حدود ۹۸۰ متر شود. اگر آدرس را 0x77 کنید و در کد 0x76 بماند، begin() شکست می‌خورد.', scope: { t: .1, v: 2 },
    build() { const B = makeBuilder(), { add, L } = B; add('ESP32', 20, 14, 0, { code: SK.bmp }); add('BMP280', 2, 10, 0, { addr: '0x76', temp: 24, pres: 1000 });
      L('ESP1.G21', 'BMP1.SDA'); L('ESP1.G22', 'BMP1.SCL'); L('ESP1.3V3', 'BMP1.VCC');
      B.S.meta.tests = [{ name: 'خواندن BMP280', checks: [{ t: 1.5, serial: 'ESP1', contains: 'T = 24' }, { t: 1.5, serial: 'ESP1', contains: 'P = 1000' }] }]; return B.done(); }
  },
  {
    id: 'esp-rtos', name: 'ESP32 — FreeRTOS: دو تسک موازی', note: 'xTaskCreate و vTaskDelay: LED اول هر ۲۰۰ms و LED دوم هر ۵۰۰ms مستقل از هم و از loop() چشمک می‌زنند؛ خروجی تسک B در سریال.', scope: { t: .2, v: 1 },
    build() { const B = makeBuilder(), { add, L } = B; add('ESP32', 12, 14, 0, { code: SK.rtos }); add('R', 24, 18, 0, { value: '150' }); add('LED', 29, 20, 1, { color: 'red' }); add('R', 24, 8, 0, { value: '150' }); add('LED', 29, 10, 1, { color: 'green' }); add('GND', 29, 24); add('GND', 33, 14);
      L('ESP1.G4', 'R1.1'); L('R1.2', 'LED1.A'); L('LED1.K', 'GND1.GND'); L('ESP1.G16', 'R2.1'); L('R2.2', 'LED2.A'); L('LED2.K', 'GND2.GND'); B.probe('ESP1.G4'); B.probe('ESP1.G16');
      B.S.meta.tests = [{ name: 'تسک‌ها اجرا می‌شوند', checks: [{ t: 1.7, serial: 'ESP1', contains: '[B] tick 3' }, { t: 1.7, probe: 'P1', field: 'freq', min: 2, max: 3 }] }]; return B.done(); }
  },
  {
    id: 'esp-hwtimer', name: 'ESP32 — تایمر سخت‌افزاری و وقفه', note: 'timerBegin/timerAlarmWrite: ISR هر ۱۰۰ms اجرا می‌شود و LED را تغییر می‌دهد؛ loop() فقط شمارنده را چاپ می‌کند. نسخه‌ی Uno: نمونه‌ی «TimerOne» در تب کد.', scope: { t: .2, v: 1 },
    build() { const B = makeBuilder(), { add, L } = B; add('ESP32', 12, 14, 0, { code: SK.hwtimer }); add('R', 24, 16, 0, { value: '150' }); add('LED', 29, 18, 1, { color: 'yellow' }); add('GND', 29, 22);
      L('ESP1.G4', 'R1.1'); L('R1.2', 'LED1.A'); L('LED1.K', 'GND1.GND'); B.probe('ESP1.G4');
      B.S.meta.tests = [{ name: 'ISR تایمر', checks: [{ t: 1.6, serial: 'ESP1', contains: '15' }, { t: 1.6, probe: 'P1', field: 'freq', min: 4, max: 6 }] }]; return B.done(); }
  },
  {
    id: 'wifi-http', name: 'ESP32 — WiFi و HTTPClient (شبکه‌ی مجازی)', note: 'WiFi.begin به شبکه‌ی SimNet/Wokwi-GUEST وصل می‌شود (رمز اشتباه → WL_CONNECT_FAILED) و HTTP GET به سرور شبیه‌سازی‌شده sim.local می‌زند. لاگ در تب «شبکه»؛ پاسخ‌ها را همان‌جا ویرایش کنید.', scope: { t: .5, v: 1 },
    build() { const B = makeBuilder(), { add } = B; add('ESP32', 12, 14, 0, { code: SK.http });
      B.S.meta.tests = [{ name: 'HTTP 200', checks: [{ t: 3, serial: 'ESP1', contains: 'HTTP 200' }, { t: 3, serial: 'ESP1', contains: 'unixtime' }] }]; return B.S; }
  },
