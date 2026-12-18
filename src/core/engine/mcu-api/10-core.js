    const me = this, B = this.board, U = this.uno;
    const SDA_PIN = B.i2c.sda, SCL_PIN = B.i2c.scl, MOSI_PIN = B.spi.mosi, SCK_PIN = B.spi.sck;
    const PWM_LIST = B.pwm;
    const setPwm = (num, duty, freq) => {
      const p = me.pin(num);
      if (duty <= 0) { p.mode = 'out'; p.level = 0; } else if (duty >= 1) { p.mode = 'out'; p.level = 1; }
      else { p.mode = 'pwm'; p.duty = duty; p.freq = freq; }
    };
    me.aref = 1; const avref = () => { if (!U || !B.aref) return me.vcc; const v = B.aref.vref[me.aref]; return v || me.vcc; };   // DEFAULT=AVCC ؛ INTERNAL=۱٫۱V (و ۲٫۵۶V در Mega)
    const adcPin = n => B.adcMap && n >= 0 && n < B.adcMap.length ? B.adcMap[n] : ((B.adcBase !== undefined && n >= 0 && n < B.adcCount) ? B.adcBase + n : n);
    const api = {
      HIGH: 1, LOW: 0, INPUT: 0, OUTPUT: 1, INPUT_PULLUP: 2, INPUT_PULLDOWN: 3, LED_BUILTIN: B.led.pin,
      DEFAULT: 1, EXTERNAL: 0, INTERNAL: B.aref ? B.aref.INTERNAL : 3, INTERNAL1V1: 2, INTERNAL2V56: 3,   // مرجع ADC (AVR: جدول 24-3 دیتاشیت)
      RISING: 1, FALLING: 2, CHANGE: 3, PI: Math.PI, HALF_PI: Math.PI / 2, TWO_PI: Math.PI * 2, DEG_TO_RAD: Math.PI / 180, RAD_TO_DEG: 180 / Math.PI,
      DEC: 10, HEX: 16, OCT: 8, BIN: 2, NULL: null, F: s => s, PSTR: s => s,
      pinMode(n, m) {
        const p = me.pin(n);
        if (m === 1) { if (p.mode === 'in' || p.mode === 'pullup' || p.mode === 'pulldown') p.mode = 'out'; else if (p.mode !== 'out') p.mode = 'out'; }
        else if (m === 2) p.mode = 'pullup'; else if (m === 3) p.mode = 'pulldown'; else p.mode = 'in';
      },
      digitalWrite(n, v) {
        const p = me.pin(n); v = v ? 1 : 0;
        if (p.mode === 'pwm' || p.mode === 'dac') p.mode = 'out';
        if (p.mode === 'in' || p.mode === 'pullup') { if (U) p.mode = v ? 'pullup' : 'in'; return; }
        // پالس‌های صفرپهنا (HIGH سپس LOW در یک گام ، مثل CS/latch) از دست نروند: سطح‌های بعدی صف می‌شوند و هر کدام یک گام نمایش داده می‌شوند
        if (p.pend && p.pend.length) { if (p.pend.length < 48) p.pend.push(v); } else if (p.wt === me.now && p.level !== v) { (p.pend = p.pend || []).push(v); } else { p.level = v; p.wt = me.now; p.shown = false; }
        if (me.sim && me.sim.evMap.size) me.sim.pinEvent(me, n, v);
      },
      digitalRead(n) { return me.readDigital(n); },
      analogRead(n) { n = adcPin(n); const vref = avref(); if (U) return Math.min(1023, Math.floor(clamp(me.V(n) / vref, 0, 1) * 1024)); return Math.round(clamp(me.V(n) / vref, 0, 1) * ((1 << me.adcBits) - 1)); },   // AVR: ADC = ⌊VIN·1024/VREF⌋ (دیتاشیت §24.7)
      analogReference(m) { me.aref = m | 0; },
      analogReadResolution(b) { me.adcBits = clamp(b | 0, 1, 16); }, analogSetAttenuation() { }, analogSetWidth(b) { me.adcBits = clamp(b | 0, 9, 12); },
      analogWriteResolution(b) { me.pwmBits = clamp(b | 0, 1, 16); }, analogWriteFrequency(f) { me.pwmFreq = Math.max(1, +f || 1000); },
      analogWrite(n, v) {
        const mx = (1 << me.pwmBits) - 1;
        if (PWM_LIST && !PWM_LIST.includes(n)) { const p = me.pin(n); p.mode = 'out'; p.level = v >= 128 ? 1 : 0; return; }
        setPwm(n, clamp(v / mx, 0, 1), U ? ((B.pwmFast || [5, 6]).includes(n) ? 16e6 / (64 * 256) : 16e6 / (64 * 510)) : me.pwmFreq);   // Timer0 fast PWM: fclk/(N·256) ؛ Timer1/2 فاز-درست: fclk/(N·510) — دیتاشیت §14/§15 با N=64
      },
      dacWrite(n, v) { const p = me.pin(n); p.mode = 'dac'; p.dac = clamp(v / 255, 0, 1) * 3.3; },
      ledcSetup(ch, f, res) { me.ledcCh.set(ch, { f, res, pin: null }); return f; },
      ledcAttachPin(pin, ch) { const c = me.ledcCh.get(ch) || { f: 1000, res: 8 }; c.pin = pin; me.ledcCh.set(ch, c); me.pin(pin).mode = 'out'; },
      ledcAttach(pin, f, res) { me.ledcPin.set(pin, { f, res }); me.pin(pin).mode = 'out'; return true; },
      ledcDetach(pin) { me.ledcPin.delete(pin); }, ledcDetachPin(pin) { me.ledcPin.delete(pin); },
      ledcWrite(x, duty) {
        let cfg = me.ledcPin.get(x), pin = x;
        if (!cfg) { const c = me.ledcCh.get(x); if (!c || c.pin == null) return; cfg = c; pin = c.pin; }
        setPwm(pin, clamp(duty / ((1 << cfg.res) - 1), 0, 1), cfg.f);
      },
      tone(n, f, d) { const p = me.pin(n); if (!(f > 0)) return; p.mode = 'pwm'; p.duty = .5; p.freq = f; p.toneEnd = d ? me.now + d / 1000 : 0; },
      noTone(n) { const p = me.pin(n); p.mode = 'out'; p.level = 0; p.toneEnd = 0; },
      *delay(ms) { yield* me.wait(Math.max(0, ms) / 1000); },
      *delayMicroseconds(us) { yield* me.wait(Math.max(0, us) / 1e6); },
      __spin() { return (++me.spinN & 31) === 0; },
      *__wait() { yield* me.wait(20e-6); },
      millis() { return Math.floor(me.now * 1000); }, micros() { return Math.floor(me.now * 1e6); },
      map(x, a, b, c, d) { return Math.trunc((x - a) * (d - c) / (b - a) + c); },
      constrain: (x, a, b) => x < a ? a : x > b ? b : x,
      abs: Math.abs, min: Math.min, max: Math.max, sq: x => x * x, sqrt: Math.sqrt, pow: Math.pow, sin: Math.sin, cos: Math.cos, tan: Math.tan,
      atan2: Math.atan2, atan: Math.atan, asin: Math.asin, acos: Math.acos, exp: Math.exp, log: Math.log, log10: Math.log10, floor: Math.floor, ceil: Math.ceil, round: Math.round, fabs: Math.abs,
      radians: d => d * Math.PI / 180, degrees: r => r * 180 / Math.PI, isnan: Number.isNaN, isinf: x => !isFinite(x),
      randomSeed(s) { me.seed = (s | 0) || 1; },
      random(a, b) { if (b === undefined) { b = a; a = 0; } return Math.floor(a + me.rnd() * (b - a)); },
      bitRead: (v, b) => (v >> b) & 1, bitWrite: (v, b, x) => x ? (v | (1 << b)) : (v & ~(1 << b)), bitSet: (v, b) => v | (1 << b), bitClear: (v, b) => v & ~(1 << b),
      lowByte: v => v & 255, highByte: v => (v >> 8) & 255, _BV: b => 1 << b,
      sizeof: x => Array.isArray(x) ? x.length : (typeof x === 'string' ? x.length + 1 : 1),
      digitalPinToInterrupt: n => n, interrupts() { }, noInterrupts() { },
      attachInterrupt(pin, fn, mode) { me.ints = me.ints.filter(i => i.pin !== pin); me.ints.push({ pin, fn, mode }); }, detachInterrupt(pin) { me.ints = me.ints.filter(i => i.pin !== pin); },
      esp_random: () => Math.floor(me.rnd() * 4294967296), touchRead: () => 60,
      Serial: {
        begin() { }, end() { }, flush() { }, setTimeout() { },
        print(v, b) { me.out += me.fmtPrint(v, b); },
        println(v, b) { me.out += (v === undefined ? '' : me.fmtPrint(v, b)) + '\n'; },
        write(v) { me.out += typeof v === 'number' ? String.fromCharCode(v) : String(v); },
        printf(f, ...a) { me.out += me.printf(f, a); },
        available() { return me.rx.length; },
        read() { if (!me.rx.length) return -1; const c = me.rx.charCodeAt(0); me.rx = me.rx.slice(1); return c; },
        peek() { return me.rx.length ? me.rx.charCodeAt(0) : -1; },
        readString() { const s = me.rx; me.rx = ''; return s; },
        readStringUntil(ch) { const k = me.rx.indexOf(typeof ch === 'number' ? String.fromCharCode(ch) : ch); let s; if (k < 0) { s = me.rx; me.rx = ''; } else { s = me.rx.slice(0, k); me.rx = me.rx.slice(k + 1); } return s; },
        parseInt() { const m = me.rx.match(/^\s*(-?\d+)/); if (!m) return 0; me.rx = me.rx.slice(m[0].length); return parseInt(m[1], 10); },
        parseFloat() { const m = me.rx.match(/^\s*(-?\d*\.?\d+)/); if (!m) return 0; me.rx = me.rx.slice(m[0].length); return parseFloat(m[1]); }
      }
    };

    const per = (kind, test) => me.sim ? (me.sim.pers.find(e => e.kind === kind && test(e)) || null) : null;
    const isMine = (e, pin, num) => e.bound[pin] && e.bound[pin].m === me && (num === undefined || e.bound[pin].num === num);
    const warnOnce = (k, msg) => { me.warned = me.warned || {}; if (!me.warned[k]) { me.warned[k] = 1; me.out += '[هشدار] ' + msg + '\n'; } };
    const lazy = (o, f) => { Object.defineProperty(o, 's', { get() { if (this._s === undefined) this._s = f.call(this); return this._s; } }); };
    class LcdBase {
      begin() { if (this.s) this.s.clear(); } init() { this.begin(); }
      clear() { if (this.s) this.s.clear(); } home() { if (this.s) this.s.set(0, 0); } setCursor(x, y) { if (this.s) this.s.set(x, y); }
      _w(t) { const s = this.s; if (!s) return; for (const ch of String(t)) s.put(ch); }
      print(v, b) { this._w(me.fmtPrint(v, b)); } println(v, b) { this._w(me.fmtPrint(v, b)); }
      write(c) { this._w(typeof c === 'number' ? String.fromCharCode(c) : String(c)); }
      display() { if (this.s) this.s.on = true; } noDisplay() { if (this.s) this.s.on = false; }
      cursor() { if (this.s) this.s.cur = true; } noCursor() { if (this.s) this.s.cur = false; } blink() { if (this.s) this.s.blink = true; } noBlink() { if (this.s) this.s.blink = false; }
      backlight() { if (this.s) this.s.bl = true; } noBacklight() { if (this.s) this.s.bl = false; } setBacklight(v) { if (this.s) this.s.bl = !!v; }
      createChar() { } scrollDisplayLeft() { } scrollDisplayRight() { } autoscroll() { } noAutoscroll() { } leftToRight() { } rightToLeft() { }
    }
    class LiquidCrystal extends LcdBase {
      constructor(rs, en, d4, d5, d6, d7) { super(); this.rs = rs; lazy(this, function () { const e = per('LCD', x => isMine(x, 'RS', this.rs)); if (!e) { warnOnce('lcd', 'LCD موازی به پایه‌ی RS=' + this.rs + ' وصل نیست — نمایشی داده نمی‌شود'); return null; } return e.st; }); }
    }
    class LiquidCrystal_I2C extends LcdBase {
      constructor(addr, cols, rows) {
        super(); this.addr = addr;
        lazy(this, function () {
          const e = per('LCDI2C', x => isMine(x, 'SDA') && isMine(x, 'SCL'));
          if (!e) { warnOnce('lcd', 'ماژول LCD I2C به پایه‌های SDA/SCL برد وصل نیست'); return null; }
          const sda = SDA_PIN, scl = SCL_PIN;
          if (e.bound.SDA.num !== sda || e.bound.SCL.num !== scl) { warnOnce('lcdpin', 'پایه‌های I2C باید ' + ('SDA=' + SDA_PIN + ' و SCL=' + SCL_PIN) + ' باشند'); return null; }
          const have = parseInt(e.c.props.addr) || 0x27;
          if (this.addr !== have) { warnOnce('lcdaddr', 'آدرس I2C در کد (0x' + this.addr.toString(16) + ') با ماژول (0x' + have.toString(16) + ') یکی نیست'); return null; }
          return e.st;
        });
      }
    }

    class Adafruit_SSD1306 {
      constructor(w, h) { this.W = w || 128; this.H = h || 64; this.fb = new Uint8Array(this.W * this.H); this.cx = 0; this.cy = 0; this.ts = 1; this.fg = 1; this.bg = 0; this.wrap = true; this.inv = false; this.ok = false; lazy(this, function () { return null; }); }
      begin(vcs, addr) {
        const e = per('OLED', x => isMine(x, 'SDA') && isMine(x, 'SCL')); if (!e) { warnOnce('oled', 'OLED به پایه‌های SDA/SCL برد وصل نیست — begin() مقدار false برمی‌گرداند'); return false; }
        const sda = SDA_PIN, scl = SCL_PIN; if (e.bound.SDA.num !== sda || e.bound.SCL.num !== scl) { warnOnce('oledpin', 'پایه‌های I2C باید ' + ('SDA=' + SDA_PIN + ' و SCL=' + SCL_PIN) + ' باشند'); return false; }
        const have = parseInt(e.c.props.addr) || 0x3C; if ((addr || 0x3C) !== have) { warnOnce('oledaddr', 'آدرس I2C در کد (0x' + (addr || 0x3C).toString(16) + ') با OLED (0x' + have.toString(16) + ') یکی نیست'); return false; }
        this.e = e; this.ok = true; return true;
      }
      width() { return this.W; } height() { return this.H; }
      clearDisplay() { this.fb.fill(0); this.cx = 0; this.cy = 0; } fillScreen(c) { this.fb.fill(c ? 1 : 0); }
      display() { if (!this.e) return; const st = this.e.st; for (let i = 0; i < 8192; i++) st.buf[i] = this.fb[i]; st.ver++; }
      invertDisplay(v) { if (this.e) { this.e.st.inv = !!v; this.e.st.ver++; } } dim() { } ssd1306_command() { } startscrollright() { } stopscroll() { }
      drawPixel(x, y, c) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.W || y >= this.H) return; const i = y * this.W + x; if (c === 2) this.fb[i] ^= 1; else this.fb[i] = c ? 1 : 0; }
      drawFastHLine(x, y, w, c) { for (let i = 0; i < w; i++) this.drawPixel(x + i, y, c); } drawFastVLine(x, y, h, c) { for (let i = 0; i < h; i++) this.drawPixel(x, y + i, c); }
      drawLine(x0, y0, x1, y1, c) { x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0; const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let err = dx + dy; for (let k = 0; k < 4000; k++) { this.drawPixel(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } } }
      drawRect(x, y, w, h, c) { this.drawFastHLine(x, y, w, c); this.drawFastHLine(x, y + h - 1, w, c); this.drawFastVLine(x, y, h, c); this.drawFastVLine(x + w - 1, y, h, c); }
      fillRect(x, y, w, h, c) { for (let j = 0; j < h; j++) this.drawFastHLine(x, y + j, w, c); }
      drawCircle(x0, y0, r, c) { let f = 1 - r, ddx = 1, ddy = -2 * r, x = 0, y = r; this.drawPixel(x0, y0 + r, c); this.drawPixel(x0, y0 - r, c); this.drawPixel(x0 + r, y0, c); this.drawPixel(x0 - r, y0, c); while (x < y) { if (f >= 0) { y--; ddy += 2; f += ddy; } x++; ddx += 2; f += ddx; for (const [a, b] of [[x, y], [y, x]]) { this.drawPixel(x0 + a, y0 + b, c); this.drawPixel(x0 - a, y0 + b, c); this.drawPixel(x0 + a, y0 - b, c); this.drawPixel(x0 - a, y0 - b, c); } } }
      fillCircle(x0, y0, r, c) { for (let dy = -r; dy <= r; dy++) { const dx = Math.floor(Math.sqrt(r * r - dy * dy + .5)); this.drawFastHLine(x0 - dx, y0 + dy, 2 * dx + 1, c); } }
      drawRoundRect(x, y, w, h, r, c) { this.drawRect(x, y, w, h, c); }
      drawTriangle(x0, y0, x1, y1, x2, y2, c) { this.drawLine(x0, y0, x1, y1, c); this.drawLine(x1, y1, x2, y2, c); this.drawLine(x2, y2, x0, y0, c); }
      fillTriangle(x0, y0, x1, y1, x2, y2, c) { const ys = [y0, y1, y2], mn = Math.min(...ys), mx = Math.max(...ys); for (let y = mn; y <= mx; y++) { const xs = []; for (const [a, b, p, q] of [[x0, y0, x1, y1], [x1, y1, x2, y2], [x2, y2, x0, y0]]) { if ((y < Math.min(b, q)) || (y > Math.max(b, q)) || b === q) continue; xs.push(a + (p - a) * (y - b) / (q - b)); } if (xs.length >= 2) this.drawFastHLine(Math.round(Math.min(...xs)), y, Math.round(Math.max(...xs) - Math.min(...xs)) + 1, c); } }
      drawBitmap(x, y, bmp, w, h, c) { const bw = (w + 7) >> 3; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (bmp[j * bw + (i >> 3)] & (128 >> (i & 7))) this.drawPixel(x + i, y + j, c === undefined ? 1 : c); }
      setCursor(x, y) { this.cx = x | 0; this.cy = y | 0; } setTextSize(s) { this.ts = Math.max(1, s | 0); } setTextColor(c, b) { this.fg = c; this.bg = b === undefined ? c : b; } setTextWrap(w) { this.wrap = !!w; } setRotation() { }
      getCursorX() { return this.cx; } getCursorY() { return this.cy; }
      _ch(c) {
        const s = this.ts;
        if (c === '\n') { this.cx = 0; this.cy += 8 * s; return; } if (c === '\r') return;
        if (this.wrap && this.cx + 6 * s > this.W) { this.cx = 0; this.cy += 8 * s; }
        const code = c.charCodeAt(0), g = code >= 32 && code <= 126 ? code - 32 : 31;
        for (let i = 0; i < 5; i++) { const col = FONT5X7[g * 5 + i]; for (let j = 0; j < 8; j++) { const on = (col >> j) & 1; if (on) { for (let a = 0; a < s; a++) for (let b = 0; b < s; b++) this.drawPixel(this.cx + i * s + a, this.cy + j * s + b, this.fg === undefined ? 1 : this.fg); } else if (this.bg !== this.fg) { for (let a = 0; a < s; a++) for (let b = 0; b < s; b++) this.drawPixel(this.cx + i * s + a, this.cy + j * s + b, this.bg); } } }
        this.cx += 6 * s;
      }
      write(c) { this._ch(typeof c === 'number' ? String.fromCharCode(c) : String(c)[0]); return 1; }
      print(v, b) { for (const ch of me.fmtPrint(v, b)) this._ch(ch); } println(v, b) { if (v !== undefined) this.print(v, b); this._ch('\n'); }
    }

    class Servo {
      constructor() { this.pin = null; this.ang = 90; this.min = 544; this.max = 2400; }
      attach(pin, mn, mx) { this.pin = pin; if (mn) this.min = mn; if (mx) this.max = mx; this.write(this.ang); return pin; }
      write(a) { a = clamp(+a || 0, 0, 180); this.ang = a; if (this.pin == null) return; setPwm(this.pin, (this.min + (this.max - this.min) * a / 180) * 1e-6 / .02, 50); }
      writeMicroseconds(us) { if (this.pin == null) return; this.ang = clamp((us - this.min) / (this.max - this.min) * 180, 0, 180); setPwm(this.pin, us * 1e-6 / .02, 50); }
      read() { return Math.round(this.ang); } attached() { return this.pin != null; } detach() { if (this.pin != null) me.pin(this.pin).mode = 'in'; this.pin = null; }
    }
    class DHT {
      constructor(pin, type) { this.pin = pin; this.type = type || 22; } begin() { }
      _e() { const e = per('DHT', x => isMine(x, 'DATA', this.pin)); if (!e) { warnOnce('dht', 'حسگر DHT به پایه‌ی ' + this.pin + ' وصل نیست (خروجی NaN)'); return null; } if (!e.pw && me.now > .01) { warnOnce('dhtp', 'تغذیه‌ی DHT وصل نیست'); return null; } return e; }
      readTemperature(f) { const e = this._e(); if (!e) return NaN; const t = +e.c.props.temp; return f ? t * 9 / 5 + 32 : t; }
      readHumidity() { const e = this._e(); return e ? +e.c.props.hum : NaN; }
      computeHeatIndex(t) { return t; }
    }
    class Adafruit_NeoPixel {
      constructor(n, pin) { this.n = n | 0 || 8; this.pin = pin; this.px = new Array(this.n).fill(0); this.br = 255; }
      begin() { } setBrightness(b) { this.br = clamp(b | 0, 0, 255); } numPixels() { return this.n; } canShow() { return true; }
      Color(r, g, b) { return ((r & 255) << 16) | ((g & 255) << 8) | (b & 255); } static Color(r, g, b) { return ((r & 255) << 16) | ((g & 255) << 8) | (b & 255); }
      setPixelColor(i, r, g, b) { if (i < 0 || i >= this.n) return; this.px[i] = g === undefined ? (r >>> 0) & 0xFFFFFF : ((r & 255) << 16) | ((g & 255) << 8) | (b & 255); }
      getPixelColor(i) { return this.px[i] || 0; } clear() { this.px.fill(0); }
      fill(c, f = 0, n = 0) { const e = n ? f + n : this.n; for (let i = f; i < e && i < this.n; i++) this.px[i] = c; }
      ColorHSV(h, sat = 255, val = 255) {
        h = ((h % 65536) / 65536) * 6; const i = Math.floor(h), f = h - i, v = val / 255, s2 = sat / 255, p = v * (1 - s2), q = v * (1 - s2 * f), t = v * (1 - s2 * (1 - f)); const m = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i % 6];
        return this.Color(Math.round(m[0] * 255), Math.round(m[1] * 255), Math.round(m[2] * 255));
      }
      show() {
        const e = per('NEOPIXEL', x => isMine(x, 'DIN', this.pin)); if (!e) { warnOnce('np', 'نوار NeoPixel به پایه‌ی ' + this.pin + ' وصل نیست'); return; }
        const k = this.br / 255; e.st.px.forEach((p, i) => { const c = this.px[i] || 0; p[0] = ((c >> 16) & 255) * k; p[1] = ((c >> 8) & 255) * k; p[2] = (c & 255) * k; });
      }
    }
    const eep = new Array(1024).fill(0), eepObj = {};
    Object.assign(api, {
      Servo, LiquidCrystal, LiquidCrystal_I2C, DHT, Adafruit_NeoPixel, Adafruit_SSD1306, SSD1306_WHITE: 1, SSD1306_BLACK: 0, SSD1306_INVERSE: 2, WHITE: 1, BLACK: 0, INVERSE: 2, SSD1306_SWITCHCAPVCC: 2, SSD1306_EXTERNALVCC: 1, __pgm: x => x, *__y(v) { if (v && typeof v.next === 'function' && typeof v[Symbol.iterator] === 'function') return yield* v; return v; }, DHT11: 11, DHT22: 22, DHT21: 21, NEO_GRB: 0x52, NEO_RGB: 0x06, NEO_KHZ800: 0x0000, NEO_KHZ400: 0x0100, MSBFIRST: 1, LSBFIRST: 0,
      Wire: { begin() { }, setClock() { }, beginTransmission() { }, write() { return 1; }, endTransmission() { return 0; }, requestFrom() { return 0; }, available() { return 0; }, read() { return 0; }, onReceive() { }, onRequest() { } },
      SPI: { begin() { }, end() { }, transfer() { return 0; }, beginTransaction() { }, endTransaction() { }, setBitOrder() { }, setClockDivider() { } }, SPI_MODE0: 0,
      EEPROM: { begin() { }, commit() { return true; }, length() { return 1024; }, read: a => eep[a] || 0, write(a, v) { eep[a] = v & 255; }, update(a, v) { eep[a] = v & 255; }, put(a, v) { eepObj[a] = v; return v; }, get(a, v) { return eepObj[a] !== undefined ? eepObj[a] : v; } },
      WiFi: { mode() { }, begin() { }, status() { return 3; }, isConnected() { return true; }, localIP() { return '192.168.1.50'; }, gatewayIP() { return '192.168.1.1'; }, RSSI() { return -52; }, SSID() { return 'SimNet'; }, macAddress() { return 'AA:BB:CC:DD:EE:FF'; }, disconnect() { }, softAP() { return true; }, setHostname() { }, reconnect() { } },
      WL_CONNECTED: 3, WL_DISCONNECTED: 6, WIFI_STA: 1, WIFI_AP: 2, configTime() { },
      shiftOut(d, c, order, val) { for (let i = 0; i < 8; i++) { api.digitalWrite(d, order === 1 ? (val >> (7 - i)) & 1 : (val >> i) & 1); api.digitalWrite(c, 1); api.digitalWrite(c, 0); } },
      *pulseIn(pin, state, timeout) {
        timeout = (timeout || 1e6) / 1e6; const sr = per('HCSR04', x => isMine(x, 'ECHO', pin));
        if (sr) { const d = +sr.c.props.dist; yield* me.wait(Math.max(d * 58.2e-6, 1e-6)); return Math.round(d * 58.2); }
        const t0 = me.now; while (me.readDigital(pin) !== state) { if (me.now - t0 > timeout) return 0; yield* me.wait(0); }
        const t1 = me.now; while (me.readDigital(pin) === state) { if (me.now - t1 > timeout) return 0; yield* me.wait(0); }
        return Math.round((me.now - t1) * 1e6);
      },
      __chr: v => typeof v === 'number' ? (v === 0 ? 0 : String.fromCharCode(v & 255)) : v, __idiv: (a, b) => b === 0 ? 0 : Math.trunc(a / b), __i8: v => (Math.trunc(v) << 24) >> 24, __u8: v => Math.trunc(v) & 255, __i16: v => (Math.trunc(v) << 16) >> 16, __u16: v => Math.trunc(v) & 65535, __i32: v => Math.trunc(v) | 0, __u32: v => Math.trunc(v) >>> 0
    });

    class TftBase extends Adafruit_SSD1306 {
      constructor(w, h, cs, dc, rst, model) { super(1, 1); this.W0 = w; this.H0 = h; this.W = w; this.H = h; this.cs = cs; this.dc = dc; this.rst = rst; this.model = model; this.rot = 0; this.fg = 0xFFFF; this.bg = 0xFFFF; this.e = null; }
      _init() {
        const e = per('TFT', x => isMine(x, 'CS', this.cs) && (this.dc == null || isMine(x, 'DC', this.dc))); if (!e) { warnOnce('tft', 'نمایشگر TFT به پایه‌های CS=' + this.cs + ' / DC=' + this.dc + ' وصل نیست — تصویری نمایش داده نمی‌شود'); return false; }
        const mosi = MOSI_PIN, sck = SCK_PIN; if (!isMine(e, 'MOSI', mosi) || !isMine(e, 'SCK', sck)) { warnOnce('tftspi', 'برای SPI سخت‌افزاری باید MOSI=' + mosi + ' و SCK=' + sck + ' وصل شوند'); return false; }
        if ((e.c.props.model === 'ili9341' ? 'ili9341' : 'st7735') !== this.model) { warnOnce('tftmodel', 'مدل نمایشگر در کد (' + this.model + ') با قطعه‌ی مدار یکی نیست'); return false; }
        this.e = e; return true;
      }
      begin() { return this._init(); } init() { this._init(); } initR() { this._init(); } initB() { this._init(); } initG() { this._init(); }
      setRotation(r) { this.rot = r & 3; if (this.rot & 1) { this.W = this.H0; this.H = this.W0; } else { this.W = this.W0; this.H = this.H0; } }
      drawPixel(x, y, c) {
        if (!this.e) return; x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.W || y >= this.H) return; let nx, ny;
        switch (this.rot) { case 0: nx = x; ny = y; break; case 1: nx = this.W0 - 1 - y; ny = x; break; case 2: nx = this.W0 - 1 - x; ny = this.H0 - 1 - y; break; default: nx = y; ny = this.H0 - 1 - x; }
        this.e.st.buf[ny * this.W0 + nx] = (c === undefined ? 0xFFFF : c) & 0xFFFF; this.e.st.ver++;
      }
      fillScreen(c) { if (this.e) { this.e.st.buf.fill(c & 0xFFFF); this.e.st.ver++; } } clearDisplay() { this.fillScreen(0); this.cx = 0; this.cy = 0; }
      color565(r, g, b) { return ((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3); }
      display() { } invertDisplay() { } enableDisplay() { } sleep() { }
    }
    class Adafruit_ST7735 extends TftBase { constructor(cs, dc, rst) { super(128, 160, cs, dc, rst, 'st7735'); } }
    class Adafruit_ILI9341 extends TftBase { constructor(cs, dc, rst) { super(240, 320, cs, dc, rst, 'ili9341'); } }
    const C16 = { BLACK: 0, WHITE: 0xFFFF, RED: 0xF800, GREEN: 0x07E0, BLUE: 0x001F, CYAN: 0x07FF, MAGENTA: 0xF81F, YELLOW: 0xFFE0, ORANGE: 0xFC00, NAVY: 0x000F, DARKGREEN: 0x03E0, DARKGREY: 0x7BEF, LIGHTGREY: 0xC618 };
    for (const k in C16) { api['ST77XX_' + k] = C16[k]; api['ST7735_' + k] = C16[k]; api['ILI9341_' + k] = C16[k]; }
    Object.assign(api, { Adafruit_ST7735, Adafruit_ILI9341, INITR_BLACKTAB: 0, INITR_GREENTAB: 1, INITR_REDTAB: 2, INITR_144GREENTAB: 3, INITR_MINI160x80: 4 });
