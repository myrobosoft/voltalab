    /* ----- SPI استاد (واقعی): پایه‌های SCK/MOSI را مرحله‌به‌مرحله می‌راند و MISO را می‌خواند ----- */
    /* دستگاه‌های SPI (افزونه‌ی قطعه‌ساز ، model.spi) از همان خطوط سیم‌کشی‌شده می‌خوانند؛ پس سخت‌افزاری و نرم‌افزاری (shiftOut/shiftIn) یکسان کار می‌کنند.
       سرعت: هر بیت ۲ گام شبیه‌سازی (≈ ۱ بایت در هر ۱٫۰ms) ؛ کلاک واقعی (MHz) مدل نمی‌شود. */
    {
      const st = { mode: 0, lsb: false, began: false }, MISO = B.spi.miso;
      const idle = () => st.mode >> 1;
      const setup = () => { if (st.began) return; st.began = true; api.pinMode(SCK_PIN, 1); api.pinMode(MOSI_PIN, 1); if (MISO >= 0) api.pinMode(MISO, 0); api.digitalWrite(SCK_PIN, idle()); };
      function* xfer8(b) {
        setup(); const cpol = idle(), cpha = st.mode & 1, bi = i => st.lsb ? i : 7 - i; let rx = 0; b &= 255;
        api.digitalWrite(SCK_PIN, cpol); if (!cpha) api.digitalWrite(MOSI_PIN, (b >> bi(0)) & 1); yield* me.wait(0);
        for (let i = 0; i < 8; i++) {
          api.digitalWrite(SCK_PIN, cpol ^ 1); if (cpha) api.digitalWrite(MOSI_PIN, (b >> bi(i)) & 1); yield* me.wait(0);
          if (!cpha && MISO >= 0) rx |= api.digitalRead(MISO) << bi(i);
          api.digitalWrite(SCK_PIN, cpol); if (!cpha && i < 7) api.digitalWrite(MOSI_PIN, (b >> bi(i + 1)) & 1); yield* me.wait(0);
          if (cpha && MISO >= 0) rx |= api.digitalRead(MISO) << bi(i);
        }
        return rx;
      }
      api.SPI = {
        begin() { setup(); }, end() { st.began = false; }, endTransaction() { }, setClockDivider() { }, setFrequency() { },
        beginTransaction(s) { if (s) { st.mode = s.mode | 0; st.lsb = !!s.lsb; } setup(); }, setDataMode(m) { st.mode = m & 3; }, setBitOrder(o) { st.lsb = o === 0; },
        *transfer(v, len) { if (Array.isArray(v)) { const n = len === undefined ? v.length : len; for (let i = 0; i < n; i++) v[i] = yield* xfer8(v[i]); return 0; } return yield* xfer8(v); },
        *transfer16(w) { const hi = yield* xfer8((w >> 8) & 255), lo = yield* xfer8(w & 255); return (hi << 8) | lo; }
      };
      Object.assign(api, { printf(f, ...a) { me.out += me.printf(f, a); }, puts(s) { me.out += s + '\n'; }, putchar(c) { me.out += String.fromCharCode(c); } });   // stdio برای کدهای C
      Object.assign(api, { SPI_MODE0: 0, SPI_MODE1: 1, SPI_MODE2: 2, SPI_MODE3: 3, SPISettings: (clk, order, mode) => ({ clk, lsb: order === 0, mode: mode | 0 }) });
    }
