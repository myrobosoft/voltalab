const SKETCH_LIST = [['blink', 'Blink — چشمک‌زن', 'cpp'], ['button', 'شاسی + LED (Pull-up)', 'cpp'], ['pot', 'پتانسیومتر → PWM (Uno)', 'cpp'], ['fade', 'Fade — محو شدن', 'cpp'], ['millis', 'millis() بدون delay', 'cpp'], ['irq', 'وقفه‌ی خارجی (Uno)', 'cpp'], ['servo', 'Servo — جاروب', 'cpp'], ['lcd', 'LCD I2C', 'cpp'], ['dht', 'DHT22 (ESP32)', 'cpp'], ['sr04', 'HC-SR04 فاصله‌سنج', 'cpp'], ['neo', 'NeoPixel رنگین‌کمان', 'cpp'], ['melody', 'بیزر — گام موسیقی', 'cpp'], ['rgb', 'LED رنگی (ESP32)', 'cpp'], ['relay', 'رله', 'cpp'], ['motor', 'موتور DC با PWM', 'cpp'], ['esp', 'ESP32 — ADC + PWM', 'cpp'], ['ledc', 'ESP32 — ledc', 'cpp'], ['wifi', 'ESP32 — WiFi (شبیه‌سازی)', 'cpp'], ['stepper', 'موتور پله‌ای + L298N', 'cpp'], ['sensors', 'LM35 + جوی‌استیک', 'cpp'], ['sr595', '74HC595: ۸ LED', 'cpp'], ['seg7', '۷-سگمنتی + 74HC595', 'cpp'], ['seg4', '۴ رقمی مالتی‌پلکس', 'cpp'], ['keypad', 'کی‌پد ۴×۴', 'cpp'], ['encoder', 'انکودر چرخشی', 'cpp'], ['mega_uart', 'Mega: چند UART', 'cpp'], ['pico_py', 'Pico — MicroPython', 'py'], ['pico_cpp', 'Pico — Arduino', 'cpp'], ['http', 'WiFi + HTTPClient', 'cpp'], ['mqtt_pub', 'MQTT منتشرکننده', 'cpp'], ['mqtt_sub', 'MQTT مشترک', 'cpp'], ['queue', 'FreeRTOS Queue', 'cpp'], ['rtc', 'ساعت DS3231', 'cpp'], ['rtos', 'FreeRTOS: چند تسک (ESP32)', 'cpp'], ['hwtimer', 'تایمر سخت‌افزاری ESP32', 'cpp'], ['timer1', 'TimerOne (Uno)', 'cpp'], ['uart_uno', 'UART: Uno با SoftwareSerial', 'cpp'], ['uart_esp', 'UART: ESP32 با Serial2', 'cpp'], ['mpu_raw', 'MPU6050 با Wire خام', 'cpp'], ['mpu_lib', 'MPU6050 با Adafruit_MPU6050', 'cpp'], ['bmp', 'BMP280 دما/فشار', 'cpp'], ['oled', 'OLED SSD1306 + GFX', 'cpp'], ['tft', 'TFT رنگی ST7735', 'cpp'], ['cls', 'کلاس C++ (Blinker)', 'cpp'], ['echo', 'سریال اکو', 'cpp'], ['py_blink', 'MicroPython — LED و PWM', 'py'], ['py_adc', 'MicroPython — ADC → PWM', 'py'], ['py_timer', 'MicroPython — Timer', 'py'], ['py_oled', 'MicroPython — OLED ssd1306', 'py'], ['py_class', 'MicroPython — کلاس و رشته', 'py'], ['js_blink', 'JavaScript — Blink', 'js']];

let CUR_LAYOUT = null;
function setExampleLayout(l) { CUR_LAYOUT = l; }
function makeBuilder() {
  const S = newCircuit();
  const api = {
    S,
    add(type, x, y, rot = 0, props = {}) {
      { const o = CUR_LAYOUT && CUR_LAYOUT[S.comps.length]; if (o) { x += o[0]; y += o[1]; if (o[2]) rot = (rot + o[2]) & 3; } }
      const c = { id: S.nextId++, type, x, y, rot, name: autoName(S, type), props: Object.assign(defaultProps(type), props) };
      S.comps.push(c); return c;
    },
    T(c, i) { return pinWorld(c, i); },
    N(c, name) { return pinByName(c, name); },
    L(a, b) { S.links.push([a, b]); },
    probe(ref) { const r = resolvePin(S, ref); const p = pinWorld(r.c, r.i); return api.add('PROBE', p.x, p.y); },
    done() { autoRoute(S); return S; },
    w(p, q, mode = 'hv') {
      const add = (a, b) => { if (a.x === b.x && a.y === b.y) return; S.wires.push({ id: S.nextId++, a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y } }); };
      if (p.x === q.x || p.y === q.y) add(p, q);
      else { const m = mode === 'hv' ? { x: q.x, y: p.y } : { x: p.x, y: q.y }; add(p, m); add(m, q); }
    }
  };
  return api;
}
