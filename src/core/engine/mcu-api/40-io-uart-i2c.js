    /* ----- UART بین بردها ، SoftwareSerial ، Stepper ، Wire خام و حسگرهای I2C ----- */
    const mkStream = (wr, rd) => ({
      begin() { }, end() { }, flush() { }, setTimeout() { }, listen() { }, isListening() { return true; }, overflow() { return false; },
      print(v, b) { wr(me.fmtPrint(v, b)); }, println(v, b) { wr((v === undefined ? '' : me.fmtPrint(v, b)) + '\n'); },
      write(v) { if (Array.isArray(v)) { wr(v.map(c => String.fromCharCode(c)).join('')); return v.length; } wr(typeof v === 'number' ? String.fromCharCode(v) : String(v)); return 1; }, printf(f, ...a) { wr(me.printf(f, a)); },
      available() { return rd.get().length; }, read() { const b = rd.get(); if (!b.length) return -1; const c = b.charCodeAt(0); rd.set(b.slice(1)); return c; }, peek() { const b = rd.get(); return b.length ? b.charCodeAt(0) : -1; },
      readString() { const b = rd.get(); rd.set(''); return b; },
      readStringUntil(ch) { const b = rd.get(), k = b.indexOf(typeof ch === 'number' ? String.fromCharCode(ch) : ch); if (k < 0) { rd.set(''); return b; } rd.set(b.slice(k + 1)); return b.slice(0, k); },
      parseInt() { const m2 = rd.get().match(/^\s*(-?\d+)/); if (!m2) return 0; rd.set(rd.get().slice(m2[0].length)); return parseInt(m2[1], 10); },
      parseFloat() { const m2 = rd.get().match(/^\s*(-?\d*\.?\d+)/); if (!m2) return 0; rd.set(rd.get().slice(m2[0].length)); return parseFloat(m2[1]); }
    });
    const uartTx = (port, str) => { if (port.tx == null || !me.sim) return; me.sim.uartSend(me, port, str); };
    const portStream = port => {
      const st = mkStream(str => uartTx(port, str), { get: () => port.buf, set: v => { port.buf = v; } });
      st.begin = (baud, cfg, rx, tx) => {
        port.baud = baud || 9600; if (typeof rx === 'number') { port.rx = rx; if (typeof tx === 'number') port.tx = tx; } if (!me.ports.includes(port)) me.ports.push(port);
        if (port.rx != null) me.pin(port.rx).mode = 'in'; if (port.tx != null) { const pp = me.pin(port.tx); pp.mode = 'out'; pp.level = 1; }
      }; return st;
    };
    const unoPort = B.console ? { rx: B.console.rx, tx: B.console.tx, baud: 9600, get buf() { return me.rx; }, set buf(v) { me.rx = v; } } : null;
    const con = mkStream(str => { me.out += str; if (unoPort && me.ports.includes(unoPort)) uartTx(unoPort, str); }, { get: () => me.rx, set: v => { me.rx = v; } });
    if (unoPort) con.begin = baud => { unoPort.baud = baud || 9600; if (!me.ports.includes(unoPort)) { me.ports.push(unoPort); me.pin(unoPort.rx).mode = 'in'; const pp = me.pin(unoPort.tx); pp.mode = 'out'; pp.level = 1; } };
    class SoftwareSerial { constructor(rx, tx) { const port = { rx, tx, baud: 9600, buf: '' }; return portStream(port); } }
    class Stepper {
      constructor(steps, p1, p2, p3, p4) { this.spr = steps; this.pins = [p1, p2, p3, p4].filter(x => x !== undefined); this.phase = 0; this.delay = .01; this.pins.forEach(pn => api.pinMode(pn, 1)); }
      setSpeed(rpm) { this.delay = 60 / (this.spr * Math.max(rpm, .001)); }
      _out() { const q4 = [[1, 0, 1, 0], [0, 1, 1, 0], [0, 1, 0, 1], [1, 0, 0, 1]], q2 = [[0, 1], [1, 1], [1, 0], [0, 0]], sq = this.pins.length === 4 ? q4[this.phase] : q2[this.phase]; this.pins.forEach((pn, i) => api.digitalWrite(pn, sq[i])); }
      *step(n) { const dir = n >= 0 ? 1 : -1; n = Math.abs(n | 0); for (let i = 0; i < n; i++) { this.phase = (this.phase + dir + 4) & 3; this._out(); yield* me.wait(this.delay); } }
      version() { return 5; }
    }
    const wire = { sda: SDA_PIN, scl: SCL_PIN, addr: 0, tx: [], rxQ: [], ptr: 0 };
    const devAddr = e => { switch (e.kind) { case 'MPU6050': return (!e.fl.AD0 && me.sim.V(e.nodes.AD0) > 2.5) ? 0x69 : 0x68; case 'BMP280': return parseInt(e.c.props.addr) || 0x76; case 'OLED': return parseInt(e.c.props.addr) || 0x3c; case 'LCDI2C': return parseInt(e.c.props.addr) || 0x27; case 'DS3231': return 0x68; default: return e.i2c ? e.i2c.address : -1; } };
    const i2cDev = addr => { if (!me.sim) return null; for (const e of me.sim.pers) { const ci = e.i2c; if (!isMine(e, ci ? ci.sda : 'SDA', wire.sda) || !isMine(e, ci ? ci.scl : 'SCL', wire.scl)) continue; if (devAddr(e) === addr) return e; } return null; };
    const i16 = v => (Math.max(-32768, Math.min(32767, Math.round(v)))) & 0xFFFF;
    const mpuRegs = e => e.st.regs || (e.st.regs = { 0x6B: 0x40, 0x1C: 0, 0x1B: 0, 0x1A: 0 });
    const mpuRead = (e, ptr, n) => {
      const r = mpuRegs(e), p = e.c.props, sleep = (r[0x6B] & 0x40) !== 0, af = [16384, 8192, 4096, 2048][(r[0x1C] >> 3) & 3], gf = [131, 65.5, 32.8, 16.4][(r[0x1B] >> 3) & 3];
      const w = sleep ? [0, 0, 0, 0, 0, 0, 0] : [parseVal(p.ax, 0) * af, parseVal(p.ay, 0) * af, parseVal(p.az, 1) * af, ((+p.temp) - 36.53) * 340, parseVal(p.gx, 0) * gf, parseVal(p.gy, 0) * gf, parseVal(p.gz, 0) * gf].map(i16), out = [];
      for (let i = 0; i < n; i++) { const reg = ptr + i; let b = 0; if (reg === 0x75) b = 0x68; else if (reg === 0x6B || reg === 0x1C || reg === 0x1B || reg === 0x1A) b = r[reg] || 0; else if (reg >= 0x3B && reg <= 0x48) { const wi = reg <= 0x40 ? (reg - 0x3B) >> 1 : reg <= 0x42 ? 3 : 4 + ((reg - 0x43) >> 1), hi = ((reg - 0x3B) & 1) === 0 || (reg > 0x42 && ((reg - 0x43) & 1) === 0); b = hi ? (w[wi] >> 8) & 255 : w[wi] & 255; } out.push(b); }
      return out;
    };
    const BC = { T1: 27504, T2: 26435, T3: -1000, P1: 36477, P2: -10685, P3: 3024, P4: 2855, P5: 140, P6: -7, P7: 15500, P8: -14600, P9: 6000 };
    const bmpTf = adc => { const v1 = (((adc >> 3) - (BC.T1 << 1)) * BC.T2) >> 11, v2 = ((((adc >> 4) - BC.T1) * ((adc >> 4) - BC.T1) >> 12) * BC.T3) >> 14; return v1 + v2; };
    const bmpP = (adc, tf) => {
      let v1 = BigInt(tf) - 128000n, v2 = v1 * v1 * BigInt(BC.P6); v2 += (v1 * BigInt(BC.P5)) << 17n; v2 += BigInt(BC.P4) << 35n; v1 = ((v1 * v1 * BigInt(BC.P3)) >> 8n) + ((v1 * BigInt(BC.P2)) << 12n); v1 = (((1n << 47n) + v1) * BigInt(BC.P1)) >> 33n; if (v1 === 0n) return 0;
      let pp = 1048576n - BigInt(adc); pp = (((pp << 31n) - v2) * 3125n) / v1; v1 = (BigInt(BC.P9) * (pp >> 13n) * (pp >> 13n)) >> 25n; v2 = (BigInt(BC.P8) * pp) >> 19n; pp = ((pp + v1 + v2) >> 8n) + (BigInt(BC.P7) << 4n); return Number(pp) / 256;
    };
    const bisect = (f, target, inc) => { let lo = 0, hi = 1048575; for (let i = 0; i < 24; i++) { const mid = (lo + hi) >> 1, v = f(mid); if ((v < target) === inc) lo = mid; else hi = mid; } return lo; };
    const bmpRaw = e => { const T = +e.c.props.temp, P = (+e.c.props.pres) * 100, adT = bisect(a => ((bmpTf(a) * 5 + 128) >> 8) / 100, T, true), tf = bmpTf(adT), inc = bmpP(1000000, tf) > bmpP(100000, tf), adP = bisect(a => bmpP(a, tf), P, inc); return { adT, adP }; };
    const bmpRead = (e, ptr, n) => {
      const r = e.st.regs || (e.st.regs = { 0xF4: 0, 0xF5: 0 }), out = [], cal = [BC.T1, BC.T2, BC.T3, BC.P1, BC.P2, BC.P3, BC.P4, BC.P5, BC.P6, BC.P7, BC.P8, BC.P9], awake = (r[0xF4] & 3) !== 0, rw = awake ? bmpRaw(e) : { adT: 0x80000, adP: 0x80000 };
      for (let i = 0; i < n; i++) { const reg = ptr + i; let b = 0; if (reg === 0xD0) b = 0x58; else if (reg === 0xF3) b = 0; else if (reg === 0xF4 || reg === 0xF5) b = r[reg] || 0; else if (reg >= 0x88 && reg <= 0x9F) { const wv = cal[(reg - 0x88) >> 1] & 0xFFFF; b = ((reg - 0x88) & 1) ? (wv >> 8) & 255 : wv & 255; } else if (reg >= 0xF7 && reg <= 0xFC) { const v = reg <= 0xF9 ? rw.adP : rw.adT, k = (reg - 0xF7) % 3; b = k === 0 ? (v >> 12) & 255 : k === 1 ? (v >> 4) & 255 : (v & 15) << 4; } out.push(b); }
      return out;
    };
    const devRead = (e, ptr, n) => e.kind === 'MPU6050' ? mpuRead(e, ptr, n) : e.kind === 'BMP280' ? bmpRead(e, ptr, n) : e.kind === 'DS3231' ? rtcRead(e, ptr, n) : e.i2c ? e.i2c.read(ptr, n, me.sim) : new Array(n).fill(0);
    const devWrite = (e, ptr, bytes) => { if (e.i2c) e.i2c.write(ptr, bytes, me.sim); else if (e.kind === 'DS3231') rtcWrite(e, ptr, bytes); else if (e.kind === 'MPU6050') { const r = mpuRegs(e); bytes.forEach((v, i) => { r[ptr + i] = v; }); } else if (e.kind === 'BMP280') { const r = e.st.regs || (e.st.regs = { 0xF4: 0, 0xF5: 0 }); bytes.forEach((v, i) => { r[ptr + i] = v; }); } };
    const WireObj = {
      begin(a, b2) { if (typeof a === 'number' && typeof b2 === 'number') { wire.sda = a; wire.scl = b2; } }, setClock() { }, end() { }, flush() { }, onReceive() { }, onRequest() { }, setTimeOut() { },
      beginTransmission(a) { wire.addr = a; wire.tx = []; },
      write(v) { if (Array.isArray(v)) wire.tx.push(...v.map(x => x & 255)); else if (typeof v === 'string') for (const ch of v) wire.tx.push(ch.charCodeAt(0) & 255); else wire.tx.push(v & 255); return 1; },
      endTransmission() { const dev = i2cDev(wire.addr); if (!dev) return 2; if (wire.tx.length) { wire.ptr = wire.tx[0]; if (wire.tx.length > 1) devWrite(dev, wire.ptr, wire.tx.slice(1)); } return 0; },
      requestFrom(a, n) { const dev = i2cDev(a); if (!dev) return 0; wire.rxQ = devRead(dev, wire.ptr, n); wire.ptr += n; return n; },
      available() { return wire.rxQ.length; }, read() { return wire.rxQ.length ? wire.rxQ.shift() : -1; }, peek() { return wire.rxQ.length ? wire.rxQ[0] : -1; }
    };
    class Adafruit_BMP280 {
      constructor() { this.e = null; }
      begin(addr = 0x77) { const e = i2cDev(addr); if (!e || e.kind !== 'BMP280') { warnOnce('bmp', 'BMP280 با آدرس 0x' + addr.toString(16) + ' روی پایه‌های I2C پیدا نشد'); return false; } this.e = e; return true; }
      setSampling() { } takeForcedMeasurement() { return true; }
      readTemperature() { return this.e ? Math.round((+this.e.c.props.temp) * 100) / 100 : NaN; } readPressure() { return this.e ? (+this.e.c.props.pres) * 100 : NaN; }
      readAltitude(sl = 1013.25) { return this.e ? 44330 * (1 - Math.pow((+this.e.c.props.pres) / sl, 0.1903)) : NaN; }
    }
    class sensors_event_t { constructor() { this.acceleration = { x: 0, y: 0, z: 0 }; this.gyro = { x: 0, y: 0, z: 0 }; this.temperature = 0; this.timestamp = 0; } }
    class Adafruit_MPU6050 {
      constructor() { this.e = null; }
      begin(addr = 0x68) { const e = i2cDev(addr); if (!e || e.kind !== 'MPU6050') { warnOnce('mpu', 'MPU6050 با آدرس 0x' + addr.toString(16) + ' روی پایه‌های I2C پیدا نشد'); return false; } this.e = e; mpuRegs(e)[0x6B] = 0; return true; }
      setAccelerometerRange() { } setGyroRange() { } setFilterBandwidth() { }
      getEvent(a, g, t) { if (!this.e) return false; const p = this.e.c.props, G = 9.80665, d = Math.PI / 180; a.acceleration = { x: parseVal(p.ax, 0) * G, y: parseVal(p.ay, 0) * G, z: parseVal(p.az, 1) * G }; g.gyro = { x: parseVal(p.gx, 0) * d, y: parseVal(p.gy, 0) * d, z: parseVal(p.gz, 0) * d }; t.temperature = +p.temp; return true; }
    }
    class MPU6050 {
      constructor() { this.e = null; this.az0 = 0; this.t0 = 0; }
      begin(addr = 0x68) { const e = i2cDev(addr); if (!e || e.kind !== 'MPU6050') { warnOnce('mpu', 'MPU6050 با آدرس 0x' + addr.toString(16) + ' روی پایه‌های I2C پیدا نشد'); return 1; } this.e = e; mpuRegs(e)[0x6B] = 0; this.t0 = me.now; return 0; }
      calcOffsets() { } setAddress() { } update() { if (this.e) { this.az0 += parseVal(this.e.c.props.gz, 0) * (me.now - this.t0); this.t0 = me.now; } }
      _p(k, d) { return this.e ? parseVal(this.e.c.props[k], d) : 0; }
      getAccX() { return this._p('ax', 0); } getAccY() { return this._p('ay', 0); } getAccZ() { return this._p('az', 1); } getGyroX() { return this._p('gx', 0); } getGyroY() { return this._p('gy', 0); } getGyroZ() { return this._p('gz', 0); }
      getAngleX() { const y = this.getAccY(), x = this.getAccX(), z = this.getAccZ(); return Math.atan2(y, Math.sqrt(x * x + z * z)) * 180 / Math.PI; } getAngleY() { const y = this.getAccY(), x = this.getAccX(), z = this.getAccZ(); return -Math.atan2(x, Math.sqrt(y * y + z * z)) * 180 / Math.PI; } getAngleZ() { return this.az0; }
      getTemp() { return this.e ? +this.e.c.props.temp : 0; }
    }
