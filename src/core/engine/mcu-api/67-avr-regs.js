    /* ----- AVR: ثبات‌های DDRx / PORTx / PINx (Uno/Nano) و ماکروهای avr-libc ----- */
    if (B.avrRegs) {
      const MAP = { B: [8, 9, 10, 11, 12, 13, -1, -1], C: [14, 15, 16, 17, 18, 19, -1, -1], D: [0, 1, 2, 3, 4, 5, 6, 7] }, latch = {};
      const isOut = n => { const m = me.pin(n).mode; return m === 'out' || m === 'pwm'; };
      for (const X of 'BCD') {
        const pins = MAP[X], bits = f => { let v = 0; pins.forEach((p, i) => { if (p >= 0 && f(p)) v |= 1 << i; }); return v; }; latch[X] = 0;
        const applyPort = v => { latch[X] = v & 255; pins.forEach((p, i) => { if (p < 0) return; const b = (v >> i) & 1; if (isOut(p)) api.digitalWrite(p, b); else api.pinMode(p, b ? 2 : 0); }); };
        api['DDR' + X] = { get v() { return bits(isOut); }, set v(x) { pins.forEach((p, i) => { if (p < 0) return; if ((x >> i) & 1) { api.pinMode(p, 1); api.digitalWrite(p, (latch[X] >> i) & 1); } else api.pinMode(p, (latch[X] >> i) & 1 ? 2 : 0); }); } };
        api['PORT' + X] = { get v() { return bits(p => isOut(p) ? me.pin(p).level : me.pin(p).mode === 'pullup'); }, set v(x) { applyPort(x); } };
        api['PIN' + X] = { get v() { return bits(p => api.digitalRead(p)); }, set v(x) { applyPort((latch[X] ^ x) & 255); } };
        for (let n = 0; n < 8; n++) { api['P' + X + n] = n; api['DD' + X + n] = n; api['PORT' + X + n] = n; api['PIN' + X + n] = n; }
      }
      Object.assign(api, { _BV: n => 1 << n, bit_is_set: (r, b) => (r >> b) & 1, bit_is_clear: (r, b) => ((r >> b) & 1) ^ 1, *_delay_ms(ms) { yield* me.wait(ms / 1000); }, *_delay_us(us) { yield* me.wait(us / 1e6); }, sei() { }, cli() { }, F_CPU: 16000000 });
    }
