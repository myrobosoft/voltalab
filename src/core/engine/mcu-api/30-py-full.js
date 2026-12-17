    /* ----- تکمیل MicroPython: kwargs ، رشته/لیست/دیکشنری ، Timer ، I2C ، ماژول‌ها ----- */
    class KW { constructor(k, v) { this.k = k; this.v = v; } }
    const sk = a => { const p = [], k = {}; for (const x of a) { if (x instanceof KW) k[x.k] = x.v; else p.push(x); } return { p, k }; };
    const fmtSpec = (v, spec) => {
      const m = String(spec).match(/^(?:(.)?([<>^]))?([+\- ])?(0)?(\d+)?(,)?(?:\.(\d+))?([bdeEfFgGosxX%])?$/); if (!m) return pyStr(v);
      const [, fill, align, sign, zero, width, comma, prec, type] = m; let s2;
      switch (type) {
        case 'd': s2 = String(Math.trunc(+v)); break; case 'f': case 'F': s2 = (+v).toFixed(prec === undefined ? 6 : +prec); break;
        case 'e': case 'E': s2 = (+v).toExponential(prec === undefined ? 6 : +prec); break; case 'x': s2 = Math.trunc(v).toString(16); break; case 'X': s2 = Math.trunc(v).toString(16).toUpperCase(); break;
        case 'b': s2 = Math.trunc(v).toString(2); break; case 'o': s2 = Math.trunc(v).toString(8); break; case '%': s2 = ((+v) * 100).toFixed(prec === undefined ? 6 : +prec) + '%'; break;
        case 'g': case 'G': s2 = String(+(+v).toPrecision(prec ? +prec : 6)); break; default: s2 = (prec !== undefined && typeof v === 'string') ? v.slice(0, +prec) : pyStr(v);
      }
      if (comma) s2 = s2.replace(/\B(?=(\d{3})+(?!\d))/g, ','); if (sign === '+' && typeof v === 'number' && v >= 0) s2 = '+' + s2;
      if (width) {
        const w = +width, al = align || (typeof v === 'number' ? '>' : '<'), fc = fill || ' ';
        if (zero && !align && typeof v === 'number') { const sg = /^[+-]/.test(s2) ? s2[0] : ''; s2 = sg + s2.slice(sg.length).padStart(w - sg.length, '0'); }
        else if (al === '<') s2 = s2.padEnd(w, fc); else if (al === '>') s2 = s2.padStart(w, fc); else { const tot = Math.max(0, w - s2.length), l = Math.floor(tot / 2); s2 = fc.repeat(l) + s2 + fc.repeat(tot - l); }
      } return s2;
    };
    const sortImpl = (arr, key, rev) => { const f = key || (x => x); arr.sort((a, b) => { const x = f(a), y = f(b); return x < y ? -1 : x > y ? 1 : 0; }); if (rev) arr.reverse(); return arr; };
    const defp = (proto, name, fn) => { if (!(name in proto)) Object.defineProperty(proto, name, { value: fn, writable: true, configurable: true, enumerable: false }); };
    const SP = String.prototype, AP = Array.prototype;
    defp(SP, 'upper', function () { return this.toUpperCase(); }); defp(SP, 'lower', function () { return this.toLowerCase(); });
    defp(SP, 'capitalize', function () { return this.charAt(0).toUpperCase() + this.slice(1).toLowerCase(); }); defp(SP, 'title', function () { return this.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase()); });
    defp(SP, 'strip', function (c) { if (c === undefined) return this.trim(); let a = 0, b = this.length; while (a < b && c.includes(this[a])) a++; while (b > a && c.includes(this[b - 1])) b--; return this.slice(a, b); });
    defp(SP, 'lstrip', function (c) { if (c === undefined) return this.trimStart(); let a = 0; while (a < this.length && c.includes(this[a])) a++; return this.slice(a); });
    defp(SP, 'rstrip', function (c) { if (c === undefined) return this.trimEnd(); let b = this.length; while (b > 0 && c.includes(this[b - 1])) b--; return this.slice(0, b); });
    defp(SP, 'startswith', function (x) { return Array.isArray(x) ? x.some(y => this.startsWith(y)) : this.startsWith(x); }); defp(SP, 'endswith', function (x) { return Array.isArray(x) ? x.some(y => this.endsWith(y)) : this.endsWith(x); });
    defp(SP, 'find', function (x, a) { return this.indexOf(x, a); }); defp(SP, 'rfind', function (x) { return this.lastIndexOf(x); }); defp(SP, 'index', function (x) { const i = this.indexOf(x); if (i < 0) throw new Error('ValueError: substring not found'); return i; });
    defp(SP, 'count', function (x) { return x ? this.split(x).length - 1 : this.length + 1; });
    defp(SP, 'isdigit', function () { return /^\d+$/.test(this); }); defp(SP, 'isalpha', function () { return /^[A-Za-z\u0600-\u06FF]+$/.test(this); }); defp(SP, 'isalnum', function () { return /^[A-Za-z0-9\u0600-\u06FF]+$/.test(this); }); defp(SP, 'isspace', function () { return /^\s+$/.test(this); });
    defp(SP, 'zfill', function (n) { return this.padStart(n, '0'); }); defp(SP, 'ljust', function (n, c) { return this.padEnd(n, c || ' '); }); defp(SP, 'rjust', function (n, c) { return this.padStart(n, c || ' '); });
    defp(SP, 'center', function (n, c) { const tot = Math.max(0, n - this.length), l = Math.floor(tot / 2); return (c || ' ').repeat(l) + this + (c || ' ').repeat(tot - l); });
    defp(SP, 'splitlines', function () { return this.split(/\r?\n/); });
    defp(SP, 'split__py', function (sep, max) { if (sep === undefined || sep === null) return this.trim().split(/\s+/).filter(x => x !== ''); if (max === undefined || max < 0) return this.split(sep); const parts = this.split(sep); return parts.slice(0, max).concat(parts.length > max ? [parts.slice(max).join(sep)] : []); });
    defp(SP, 'replace__py', function (a, b, n) { return n === undefined ? this.split(a).join(b) : this.split(a).reduce((acc, part, i) => i === 0 ? part : (i <= n ? acc + b + part : acc + a + part), ''); });
    defp(SP, 'format', function (...args) { let auto = 0; const { p, k } = sk(args); return this.replace(/\{\{|\}\}|\{([^{}]*)\}/g, (m, f) => { if (m === '{{') return '{'; if (m === '}}') return '}'; const [name, spec] = (f || '').split(':'); const v = (name === '' || name === undefined) ? p[auto++] : /^\d+$/.test(name) ? p[+name] : k[name]; return fmtSpec(v, spec || ''); }); });
    defp(AP, 'extend', function (x) { for (const v of x) this.push(v); }); defp(AP, 'insert', function (i, x) { this.splice(i < 0 ? Math.max(0, this.length + i) : i, 0, x); });
    defp(AP, 'remove', function (x) { const i = this.indexOf(x); if (i < 0) throw new Error('ValueError: list.remove(x): x not in list'); this.splice(i, 1); }); defp(AP, 'index', function (x) { const i = this.indexOf(x); if (i < 0) throw new Error('ValueError: not in list'); return i; });
    defp(AP, 'count', function (x) { return this.filter(y => y === x).length; }); defp(AP, 'copy', function () { return this.slice(); }); defp(AP, 'clear', function () { this.length = 0; });
    defp(AP, 'sort__py', function (...a) { const { k } = sk(a); return sortImpl(this, k.key, k.reverse); });
    const iter = x => (x == null ? [] : (Array.isArray(x) || typeof x === 'string' || typeof x[Symbol.iterator] === 'function') ? x : Object.keys(x));
    const slice = (x, a, b, c) => {
      const n = x.length, st = c === undefined ? 1 : c; let i = a === undefined ? (st > 0 ? 0 : n - 1) : (a < 0 ? Math.max(a + n, st > 0 ? 0 : -1) : Math.min(a, st > 0 ? n : n - 1)), j = b === undefined ? (st > 0 ? n : -1) : (b < 0 ? Math.max(b + n, st > 0 ? 0 : -1) : Math.min(b, n)); const r = [];
      if (st > 0) for (; i < j; i += st) r.push(x[i]); else for (; i > j; i += st) r.push(x[i]); return typeof x === 'string' ? r.join('') : r;
    };
    class TimerObj {
      constructor(id) { this.id = id; this.t = null; }
      init(...a) { const { p, k } = sk(a); const period = k.period !== undefined ? k.period : (k.freq !== undefined ? 1000 / k.freq : p[0]), mode = k.mode !== undefined ? k.mode : (p[1] !== undefined ? p[1] : 1), cb = k.callback !== undefined ? k.callback : p[2]; this.deinit(); this.t = { self: this, next: me.now + period / 1000, period: period / 1000, mode, cb }; me.timers.push(this.t); }
      deinit() { if (this.t) { me.timers = me.timers.filter(x => x !== this.t); this.t = null; } }
    }
    const Timer = id => new TimerObj(id); Timer.ONE_SHOT = 0; Timer.PERIODIC = 1;
    class I2cObj {
      constructor(k) { this.scl = k.scl ? k.scl.n : null; this.sda = k.sda ? k.sda.n : null; this.freq = k.freq || 400000; }
      scan() { const out = []; if (me.sim) for (const e of me.sim.pers) if (e.kind === 'OLED' || e.kind === 'LCDI2C') { const a = e.bound.SDA, b = e.bound.SCL; if (a && b && a.m === me && a.num === this.sda && b.num === this.scl) out.push(parseInt(e.c.props.addr) || (e.kind === 'OLED' ? 0x3c : 0x27)); } return out; }
      writeto() { return 1; } readfrom(a, n) { return new Array(n).fill(0); } writeto_mem() { } readfrom_mem(a, r, n) { return new Array(n).fill(0); } start() { } stop() { }
    }
    const I2C = (id, ...r) => new I2cObj(sk(r).k);
    class Ssd1306I2c extends Adafruit_SSD1306 {
      constructor(w, h, i2c, addr) { super(w, h); this.i2c = i2c; this.addr = addr || 0x3c; this.wrap = false; }
      _bind() {
        if (this.e !== undefined) return; const e = per('OLED', x => x.bound.SDA && x.bound.SCL && x.bound.SDA.m === me && x.bound.SDA.num === this.i2c.sda && x.bound.SCL.num === this.i2c.scl);
        if (!e) { warnOnce('oled', 'OLED به پایه‌های I2C داده‌شده وصل نیست'); this.e = null; return; }
        const have = parseInt(e.c.props.addr) || 0x3c; if (this.addr !== have) { warnOnce('oledaddr', 'آدرس I2C (0x' + this.addr.toString(16) + ') با OLED (0x' + have.toString(16) + ') یکی نیست'); this.e = null; return; } this.e = e;
      }
      fill(c) { this.fillScreen(c); } pixel(x, y, c = 1) { this.drawPixel(x, y, c); } hline(x, y, w, c = 1) { this.drawFastHLine(x, y, w, c); } vline(x, y, h2, c = 1) { this.drawFastVLine(x, y, h2, c); } line(x0, y0, x1, y1, c = 1) { this.drawLine(x0, y0, x1, y1, c); }
      rect(x, y, w, h2, c = 1, fl) { if (fl) this.fillRect(x, y, w, h2, c); else this.drawRect(x, y, w, h2, c); } fill_rect(x, y, w, h2, c = 1) { this.fillRect(x, y, w, h2, c); }
      text(str, x, y, c = 1) { this.ts = 1; this.fg = c; this.bg = c; for (let i = 0; i < str.length; i++) { this.cx = x + i * 8; this.cy = y; this._ch(str[i]); } }
      show() { this._bind(); this.display(); } invert(v) { this._bind(); this.invertDisplay(v); } contrast() { } poweroff() { } poweron() { } scroll() { }
    }
    class NeoObj {
      constructor(pin, n) { this.pin = pin.n; this.n = n; this.px = Array.from({ length: n }, () => [0, 0, 0]); return new Proxy(this, { get: (t, k) => (typeof k === 'string' && /^\d+$/.test(k)) ? t.px[+k] : t[k], set: (t, k, v) => { if (typeof k === 'string' && /^\d+$/.test(k)) t.px[+k] = Array.from(v); else t[k] = v; return true; } }); }
      get length() { return this.n; } fill(c) { this.px = this.px.map(() => Array.from(c)); }
      write() { const e = per('NEOPIXEL', x => isMine(x, 'DIN', this.pin)); if (!e) { warnOnce('np', 'نوار NeoPixel به پایه‌ی ' + this.pin + ' وصل نیست'); return; } e.st.px.forEach((p, i) => { const c = this.px[i] || [0, 0, 0]; p[0] = c[0]; p[1] = c[1]; p[2] = c[2]; }); }
    }
    const mkDht = () => pin => ({ _e: null, measure() { const e = per('DHT', x => isMine(x, 'DATA', pin.n)); if (!e || (!e.pw && me.now > .01)) throw new Error('OSError: [Errno 110] ETIMEDOUT'); this._e = e; }, temperature() { if (!this._e) this.measure(); return +this._e.c.props.temp; }, humidity() { if (!this._e) this.measure(); return +this._e.c.props.hum; } });
    const pyJson = o => { if (o === null || o === undefined) return 'null'; if (Array.isArray(o)) return '[' + o.map(pyJson).join(', ') + ']'; if (typeof o === 'object') return '{' + Object.keys(o).map(k => JSON.stringify(k) + ': ' + pyJson(o[k])).join(', ') + '}'; return JSON.stringify(o); };
    const wlan = () => ({ _a: false, active(v) { if (v !== undefined) this._a = !!v; return this._a; }, connect() { }, isconnected() { return true; }, ifconfig() { return ['192.168.1.50', '255.255.255.0', '192.168.1.1', '8.8.8.8']; }, config() { return 'SimNet'; }, scan() { return [['SimNet', '', 6, -52, 3, false]]; }, disconnect() { }, status() { return 1010; } });
    const machine2 = { Pin: null, PWM: null, ADC: null, DAC: null, Timer, I2C, SoftI2C: I2C, SPI: () => ({ read: () => [], write() { }, init() { } }), freq: () => 240e6, reset() { }, unique_id: () => 'sim', lightsleep() { }, deepsleep() { }, idle() { }, soft_reset() { } };
    const pinF = (id, ...r) => { const { p, k } = sk(r); const o = new PinObj(id, p[0] !== undefined ? p[0] : k.mode, p[1] !== undefined ? p[1] : k.pull); if (k.value !== undefined) o.value(k.value); return o; };
    Object.assign(pinF, { IN: 0, OUT: 1, PULL_UP: 2, PULL_DOWN: 3, IRQ_RISING: 1, IRQ_FALLING: 2, OPEN_DRAIN: 7 });
    const pwmF = (pin, ...r) => { const { p, k } = sk(r); const o = new PwmObj(pin, p[0] !== undefined ? p[0] : k.freq, p[1] !== undefined ? p[1] : k.duty); if (k.duty_u16 !== undefined) o.duty_u16(k.duty_u16); return o; };
    const adcF = (pin) => new AdcObj(pin); Object.assign(adcF, { ATTN_0DB: 0, ATTN_2_5DB: 1, ATTN_6DB: 2, ATTN_11DB: 3, WIDTH_9BIT: 0, WIDTH_10BIT: 1, WIDTH_11BIT: 2, WIDTH_12BIT: 3 });
    const dacF = pin => new DacObj(pin);
    Object.assign(machine2, { Pin: pinF, PWM: pwmF, ADC: adcF, DAC: dacF });
    const sumF = (it, st = 0) => Array.from(iter(it)).reduce((a, b) => a + b, st);
    Object.assign(api, {
      __dm: (o, name, ...a) => { if (Array.isArray(o) || typeof o === 'string' || typeof o[name] === 'function' && !Object.prototype.hasOwnProperty.call(o, name) === false) return o[name](...a); switch (name) { case 'get': return Object.prototype.hasOwnProperty.call(o, a[0]) ? o[a[0]] : a[1]; case 'keys': return Object.keys(o); case 'values': return Object.values(o); case 'items': return Object.entries(o); case 'setdefault': if (!Object.prototype.hasOwnProperty.call(o, a[0])) o[a[0]] = a[1]; return o[a[0]]; case 'update': Object.assign(o, a[0]); return; } return o[name](...a); },
      __in: (x, c) => Array.isArray(c) || typeof c === 'string' ? c.includes(x) : (c !== null && typeof c === 'object' ? Object.prototype.hasOwnProperty.call(c, x) : false),
      __K: (k, v) => new KW(k, v), __iter: iter, __slice: slice, __idx: (x, i) => x[i < 0 ? x.length + i : i], __join: (sep, it) => Array.from(iter(it)).map(x => typeof x === 'string' ? x : pyStr(x)).join(sep),
      __pyfmt: (f, a) => me.printf(f, Array.isArray(a) ? a : [a]), __fs: fmtSpec, __name__: '__main__',
      print: (...a) => { const { p, k } = sk(a); me.out += p.map(x => typeof x === 'string' ? x : pyStr(x)).join(k.sep !== undefined ? k.sep : ' ') + (k.end !== undefined ? k.end : '\n'); },
      console: { log: (...a) => { me.out += a.map(x => typeof x === 'string' ? x : pyStr(x)).join(' ') + '\n'; } },
      Pin: pinF, PWM: pwmF, ADC: adcF, DAC: dacF, Timer, I2C, SPI: machine2.SPI, machine: machine2,
      network: { STA_IF: 0, AP_IF: 1, WLAN: wlan }, ujson: { dumps: pyJson, loads: s => JSON.parse(s) }, json: { dumps: pyJson, loads: s => JSON.parse(s) },
      dht: { DHT22: mkDht(), DHT11: mkDht() }, neopixel: { NeoPixel: (pin, n) => new NeoObj(pin, n) }, ssd1306: { SSD1306_I2C: (w, h, i2c, ...r) => { const { p, k } = sk(r); return new Ssd1306I2c(w, h, i2c, p[0] !== undefined ? p[0] : k.addr); } },
      gc: { collect() { }, mem_free: () => 100000, mem_alloc: () => 50000 }, sys: { platform: 'esp32', version: '3.4.0', exit() { throw new Error('SystemExit'); } }, os: { uname: () => ({ sysname: 'esp32', machine: 'ESP32 module' }), listdir: () => [] }, micropython: { const: x => x, opt_level() { } }, esp: {}, esp32: {},
      zip: (...it) => { const ls = it.map(x => Array.from(iter(x))), n = Math.min(...ls.map(l => l.length)); return Array.from({ length: n }, (_, i) => ls.map(l => l[i])); }, reversed: it => Array.from(iter(it)).reverse(),
      sorted: (it, ...r) => { const { k } = sk(r); return sortImpl(Array.from(iter(it)), k.key, k.reverse); }, any: it => Array.from(iter(it)).some(Boolean), all: it => Array.from(iter(it)).every(Boolean),
      map: (a, b2, c2, d2, e2) => typeof a === 'function' ? Array.from(iter(b2)).map(x => a(x)) : Math.trunc((a - b2) * (e2 - d2) / (c2 - b2) + d2), filter: (f, it) => Array.from(iter(it)).filter(x => (f ? f(x) : x)), tuple: it => Array.from(iter(it)), dict: o => Object.assign({}, o || {}),
      hex: x => (x < 0 ? '-0x' + (-x).toString(16) : '0x' + x.toString(16)), bin: x => '0b' + x.toString(2), oct: x => '0o' + x.toString(8), chr: x => String.fromCharCode(x), ord: x => x.charCodeAt(0),
      divmod: (a, b) => [Math.floor(a / b), a - Math.floor(a / b) * b], pow: (a, b, m) => m === undefined ? Math.pow(a, b) : Number((BigInt(a) ** BigInt(b)) % BigInt(m)), input: () => '', sum: sumF,
      int: (x, base) => base ? parseInt(x, base) : Math.trunc(Number(x)), round: (x, n) => n ? +x.toFixed(n) : Math.round(x), max: (...a) => Math.max(...(a.length === 1 ? Array.from(iter(a[0])) : a)), min: (...a) => Math.min(...(a.length === 1 ? Array.from(iter(a[0])) : a)),
      len: x => x.length !== undefined ? x.length : Object.keys(x).length
    });

    Object.assign(api, B.names || {});   // A0.., PA5.., D13.. … از پروفایل برد

