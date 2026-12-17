    /* ----- Keypad ، Encoder ----- */
    class Keypad {
      constructor(km, rp, cp, R, C2) { this.km = km; this.rp = rp; this.cp = cp; this.R = R; this.C = C2; this.cur = 0; this.state = 3; this.init = false; }
      *getKey() {
        if (!this.init) { this.rp.forEach(q => api.pinMode(q, 2)); this.cp.forEach(q => { api.pinMode(q, 1); api.digitalWrite(q, 1); }); this.init = true; yield* me.wait(0); }
        let found = null;
        for (let c2 = 0; c2 < this.C; c2++) { api.digitalWrite(this.cp[c2], 0); yield* me.wait(0); for (let r = 0; r < this.R; r++) if (!found && api.digitalRead(this.rp[r]) === 0) found = [r, c2]; api.digitalWrite(this.cp[c2], 1); }
        const key = found ? this.km[found[0]][found[1]] : 0;
        if (key && key !== this.cur) { this.cur = key; this.state = 1; return key; } if (!key) { if (this.cur) this.state = 3; this.cur = 0; } else this.state = 2; return 0;
      }
      getState() { return this.state; } isPressed(k) { return this.cur === k; } setDebounceTime() { } setHoldTime() { } addEventListener() { }
    }
    class Encoder {
      constructor(p1, p2) { this.pos = 0; this.p1 = p1; this.p2 = p2; api.pinMode(p1, 2); api.pinMode(p2, 2); this.last = (api.digitalRead(p1) ? 1 : 0) | (api.digitalRead(p2) ? 2 : 0); me.pollers.push(() => { const s2 = (me.readDigital(p1) ? 1 : 0) | (me.readDigital(p2) ? 2 : 0); if (s2 === this.last) return; const nx = { 3: 2, 2: 0, 0: 1, 1: 3 }; if (nx[this.last] === s2) this.pos++; else if (nx[s2] === this.last) this.pos--; this.last = s2; }); }
      read() { return this.pos; } write(v) { this.pos = v | 0; } readAndReset() { const v = this.pos; this.pos = 0; return v; }
    }
    Object.assign(api, { Keypad, Encoder, makeKeymap: k => k, NO_KEY: 0, IDLE: 0, PRESSED: 1, HOLD: 2, RELEASED: 3 });
    api.Serial = con;
    for (const u of B.uarts || []) api[u.name] = portStream({ rx: u.rx, tx: u.tx, baud: u.baud || 9600, buf: '' });
    if (U && !api.Serial2) api.Serial2 = con;
    Object.assign(api, { SoftwareSerial, Stepper, Wire: WireObj, Adafruit_BMP280, sensors_event_t, Adafruit_MPU6050, MPU6050, SERIAL_8N1: 0x800001c, SERIAL_8E1: 0x800001e, SERIAL_8N2: 0x800003c, MPU6050_RANGE_2_G: 0, MPU6050_RANGE_4_G: 1, MPU6050_RANGE_8_G: 2, MPU6050_RANGE_16_G: 3, MPU6050_RANGE_250_DEG: 0, MPU6050_RANGE_500_DEG: 1, MPU6050_RANGE_1000_DEG: 2, MPU6050_RANGE_2000_DEG: 3, MPU6050_BAND_260_HZ: 0, MPU6050_BAND_184_HZ: 1, MPU6050_BAND_94_HZ: 2, MPU6050_BAND_44_HZ: 3, MPU6050_BAND_21_HZ: 4, MPU6050_BAND_10_HZ: 5, MPU6050_BAND_5_HZ: 6, BMP280_ADDRESS: 0x77, BMP280_ADDRESS_ALT: 0x76 });
