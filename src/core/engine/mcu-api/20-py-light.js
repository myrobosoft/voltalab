    /* ----- API سبک MicroPython / JavaScript ----- */
    const pyStr = v => v === true ? 'True' : v === false ? 'False' : v == null ? 'None' : Array.isArray(v) ? '[' + v.map(x => typeof x === 'string' ? "'" + x + "'" : pyStr(x)).join(', ') + ']' : typeof v === 'number' ? (Number.isInteger(v) ? String(v) : String(+v.toPrecision(12))) : String(v);
    const normP = v => String(v).toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^gpio/, 'g'), pinMap = new Map();
    for (const p of DEFS[me.c.type].pins) if (p.num !== undefined) { pinMap.set(normP(p.n), p.num); (p.alias || []).forEach(a => pinMap.set(normP(a), p.num)); } for (const k in B.alias) pinMap.set(normP(k), B.alias[k]); for (const k in B.names) pinMap.set(normP(k), B.names[k]);
    const resolvePinId = id => { if (typeof id !== 'string') return id; const v = pinMap.get(normP(id)); if (v === undefined) throw new Error("Pin('" + id + "'): پایه‌ای با این نام روی " + DEFS[me.c.type].label + " وجود ندارد"); return v; };   // Pin('PA5') ، Pin('LED') ، Pin('A0') ، Pin('GP15')
    class PinObj {
      constructor(id, mode, pull) { this.n = resolvePinId(id); this.init(mode, pull); }
      init(mode, pull) { if (mode === 1) api.pinMode(this.n, 1); else api.pinMode(this.n, pull === 2 ? 2 : pull === 3 ? 3 : 0); }
      value(v) { if (v === undefined) return api.digitalRead(this.n); api.digitalWrite(this.n, v); }
      on() { api.digitalWrite(this.n, 1); } off() { api.digitalWrite(this.n, 0); } toggle() { api.digitalWrite(this.n, me.readDigital(this.n) ? 0 : 1); }
      irq(a, b) { const h2 = typeof a === 'function' ? a : b, tr = typeof a === 'function' ? b : a, self = this; if (h2) api.attachInterrupt(this.n, function* () { const r = h2(self); if (r && r.next) yield* r; }, tr || 3); }
    }
    const Pin = (id, mode, pull) => new PinObj(id, mode, pull); Object.assign(Pin, { IN: 0, OUT: 1, PULL_UP: 2, PULL_DOWN: 3, IRQ_RISING: 1, IRQ_FALLING: 2 });
    class PwmObj {
      constructor(pin, freq, duty) { this.n = pin.n; this.f = freq || 5000; this.d = 0; if (duty !== undefined) this.duty(duty); else this._a(); }
      _a() { setPwm(this.n, this.d / 1023, this.f); }
      duty(v) { if (v === undefined) return Math.round(this.d); this.d = clamp(v, 0, 1023); this._a(); }
      duty_u16(v) { if (v === undefined) return Math.round(this.d / 1023 * 65535); this.d = clamp(v / 65535 * 1023, 0, 1023); this._a(); }
      freq(f) { if (f === undefined) return this.f; this.f = f; this._a(); } deinit() { const p = me.pin(this.n); p.mode = 'out'; p.level = 0; }
    }
    class AdcObj { constructor(pin) { this.n = typeof pin === 'number' ? (pin <= 4 && B.adcMicro ? B.adcMicro + pin : pin) : pin.n; } read() { return api.analogRead(this.n); } /* RP2040 ADC: ۱۲بیت (ENOB ≈ ۹) مثل MicroPython واقعی: (q<<4)|(q>>8) */ read_u16() { const bits = B.family === 'avr' ? 10 : 12, q = Math.round(clamp(me.V(this.n) / me.vcc, 0, 1) * ((1 << bits) - 1)); return bits === 12 ? ((q << 4) | (q >> 8)) : Math.round(q / 1023 * 65535); } read_uv() { return Math.round(me.V(this.n) * 1e6); } atten() { } width() { } }
    class DacObj { constructor(pin) { this.n = pin.n; } write(v) { api.dacWrite(this.n, v); } }
    const rnd0 = api.random, rf = (a, b) => rnd0(a, b);
    Object.assign(rf, { randint: (a, b) => Math.floor(a + me.rnd() * (b - a + 1)), random: () => me.rnd(), uniform: (a, b) => a + me.rnd() * (b - a), choice: arr => arr[Math.floor(me.rnd() * arr.length)], seed: s => { me.seed = (s | 0) || 1; }, randrange: (a, b) => Math.floor(a + me.rnd() * ((b === undefined ? (b = a, a = 0, b) : b) - a)) });
    const tm = { *sleep(s) { yield* me.wait(Math.max(0, s)); }, *sleep_ms(ms) { yield* me.wait(Math.max(0, ms) / 1000); }, *sleep_us(us) { yield* me.wait(Math.max(0, us) / 1e6); }, ticks_ms: () => Math.floor(me.now * 1000), ticks_us: () => Math.floor(me.now * 1e6), ticks_diff: (a, b) => a - b, time: () => me.now, ticks_add: (a, b) => a + b };
    Object.assign(api, {
      Pin, PWM: (p, f, d) => new PwmObj(p, f, d), ADC: p => new AdcObj(p), DAC: p => new DacObj(p), time: tm, utime: tm, sleep: tm.sleep, sleep_ms: tm.sleep_ms, sleep_us: tm.sleep_us, ticks_ms: tm.ticks_ms,
      machine: { Pin, PWM: (p, f, d) => new PwmObj(p, f, d), ADC: p => new AdcObj(p), DAC: p => new DacObj(p), freq: () => 240e6, reset() { }, unique_id: () => 'sim', lightsleep() { } },
      random: rf, __kw: {}, print: (...a) => { me.out += a.map(pyStr).join(' ') + '\n'; }, console: { log: (...a) => { me.out += a.map(pyStr).join(' ') + '\n'; } },
      __nz: x => { if (x === 0) throw new Error('ZeroDivisionError: division by zero'); return x; }, bytearray: x => typeof x === 'number' ? new Uint8Array(x) : Uint8Array.from(x), bytes: x => typeof x === 'number' ? new Uint8Array(x) : Uint8Array.from(x), len: x => x.length, str: pyStr, int: x => Math.trunc(Number(x)), float: Number, bool: Boolean, list: x => Array.from(x), range: (a, b, c = 1) => { if (b === undefined) { b = a; a = 0; } const r = []; for (let i = a; c > 0 ? i < b : i > b; i += c) r.push(i); return r; },
      enumerate: x => x.map((v, i) => [i, v]), sum: x => x.reduce((a, b) => a + b, 0), round: (x, n) => n ? +x.toFixed(n) : Math.round(x),
      math: { pi: Math.PI, e: Math.E, sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, atan: Math.atan, atan2: Math.atan2, asin: Math.asin, acos: Math.acos, exp: Math.exp, log: Math.log, log10: Math.log10, pow: Math.pow, floor: Math.floor, ceil: Math.ceil, fabs: Math.abs, trunc: Math.trunc, hypot: Math.hypot, radians: d => d * Math.PI / 180, degrees: r => r * 180 / Math.PI, isnan: Number.isNaN, inf: Infinity }
    });

