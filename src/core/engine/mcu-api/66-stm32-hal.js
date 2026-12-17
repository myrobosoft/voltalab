    /* ----- STM32: ثبات‌های GPIO و زیرمجموعه‌ی HAL (کد CubeMX / ثبات‌نویسی) ----- */
    const mkHs = () => new Proxy({}, { get: (t, k) => { if (k === Symbol.toPrimitive) return () => 0; if (typeof k === 'symbol') return undefined; if (!(k in t)) t[k] = mkHs(); return t[k]; }, set: (t, k, v) => { t[k] = v; return true; } });
    api.__hs = mkHs;   // ساختار C (GPIO_InitTypeDef …) با زیرفیلدهای خودکار
    if (B.hal) {
      const PORTS = { GPIOA: 0, GPIOB: 16, GPIOC: 32, GPIOD: 48, GPIOE: 64 }, latch = {}, isOut = n => { const m = me.pin(n).mode; return m === 'out' || m === 'pwm'; };
      const drive = (n, v) => { latch[n] = v ? 1 : 0; if (isOut(n)) api.digitalWrite(n, v ? 1 : 0); };
      const toOutput = n => { api.pinMode(n, 1); api.digitalWrite(n, latch[n] ? 1 : 0); }, toInput = (n, pull) => api.pinMode(n, pull === 1 ? 2 : pull === 2 ? 3 : 0);
      const bitsOf = (base, f) => { let v = 0; for (let i = 0; i < 16; i++) if (f(base + i)) v |= 1 << i; return v; };
      const mkPort = base => Object.defineProperties({}, {
        ODR: { get: () => bitsOf(base, n => latch[n]), set: v => { for (let i = 0; i < 16; i++) drive(base + i, (v >> i) & 1); } },
        IDR: { get: () => bitsOf(base, n => api.digitalRead(n)) },
        BSRR: { get: () => 0, set: v => { for (let i = 0; i < 16; i++) { if ((v >> i) & 1) drive(base + i, 1); if ((v >> (i + 16)) & 1) drive(base + i, 0); } } },
        BRR: { get: () => 0, set: v => { for (let i = 0; i < 16; i++) if ((v >> i) & 1) drive(base + i, 0); } },
        MODER: { get: () => 0, set: v => { for (let i = 0; i < 16; i++) { const m = (v >> (2 * i)) & 3; if (m === 1) toOutput(base + i); else toInput(base + i, 0); } } },
        CRL: { get: () => 0, set: v => { for (let i = 0; i < 8; i++) { const mode = (v >> (4 * i)) & 3; if (mode) toOutput(base + i); else toInput(base + i, ((v >> (4 * i + 2)) & 3) === 2 ? (latch[base + i] ? 1 : 2) : 0); } } },
        CRH: { get: () => 0, set: v => { for (let i = 0; i < 8; i++) { const mode = (v >> (4 * i)) & 3; if (mode) toOutput(base + 8 + i); else toInput(base + 8 + i, ((v >> (4 * i + 2)) & 3) === 2 ? (latch[base + 8 + i] ? 1 : 2) : 0); } } }
      });
      const idx = m => { for (let i = 0; i < 16; i++) if ((m >> i) & 1) return i; return 0; }, portBase = p => (p && p._base !== undefined) ? p._base : 0;
      for (const [nm, base] of Object.entries(PORTS)) { const o = mkPort(base); Object.defineProperty(o, '_base', { value: base }); api[nm] = o; }
      const zero = () => new Proxy({}, { get: (t, k) => k in t ? t[k] : 0, set: (t, k, v) => { t[k] = v; return true; } });
      for (const nm of ['RCC', 'FLASH', 'PWR', 'AFIO', 'EXTI', 'SYSCFG', 'DMA1', 'DMA2', 'TIM1', 'TIM2', 'TIM3', 'TIM4', 'TIM5', 'USART1', 'USART2', 'USART3', 'UART4', 'UART5', 'USART6', 'ADC1', 'ADC2', 'I2C1', 'I2C2', 'SPI1', 'SPI2', 'SysTick', 'NVIC', 'SCB', 'IWDG']) api[nm] = zero();
      const consts = { GPIO_PIN_SET: 1, GPIO_PIN_RESET: 0, GPIO_MODE_INPUT: 0, GPIO_MODE_OUTPUT_PP: 1, GPIO_MODE_OUTPUT_OD: 0x11, GPIO_MODE_AF_PP: 2, GPIO_MODE_ANALOG: 3, GPIO_NOPULL: 0, GPIO_PULLUP: 1, GPIO_PULLDOWN: 2, GPIO_SPEED_FREQ_LOW: 0, GPIO_SPEED_FREQ_MEDIUM: 1, GPIO_SPEED_FREQ_HIGH: 2, GPIO_SPEED_FREQ_VERY_HIGH: 3, HAL_OK: 0, HAL_ERROR: 1, HAL_BUSY: 2, HAL_TIMEOUT: 3, HAL_MAX_DELAY: 0xFFFFFFFF, GPIO_PIN_All: 0xFFFF };
      for (let i = 0; i < 16; i++) consts['GPIO_PIN_' + i] = 1 << i;
      Object.assign(api, consts, {
        HAL_Init: () => 0, HAL_DeInit: () => 0, HAL_RCC_OscConfig: () => 0, HAL_RCC_ClockConfig: () => 0, HAL_SYSTICK_Config: () => 0, HAL_NVIC_SetPriority() { }, HAL_NVIC_EnableIRQ() { }, __disable_irq() { }, __enable_irq() { },
        HAL_GPIO_WritePin(p, mask, st) { const b = portBase(p); for (let i = 0; i < 16; i++) if ((mask >> i) & 1) drive(b + i, st); }, HAL_GPIO_ReadPin(p, mask) { return api.digitalRead(portBase(p) + idx(mask)); },
        HAL_GPIO_TogglePin(p, mask) { const b = portBase(p); for (let i = 0; i < 16; i++) if ((mask >> i) & 1) drive(b + i, latch[b + i] ? 0 : 1); },
        HAL_GPIO_Init(p, init) { const b = portBase(p); for (let i = 0; i < 16; i++) if ((init.Pin >> i) & 1) { const mode = init.Mode & 3; if (mode === 1) toOutput(b + i); else toInput(b + i, init.Pull || 0); } }, HAL_GPIO_DeInit() { },
        *HAL_Delay(ms) { yield* me.wait(ms / 1000); }, HAL_GetTick: () => Math.floor(me.now * 1000), *LL_mDelay(ms) { yield* me.wait(ms / 1000); },
        HAL_UART_Transmit(h, data, len) { const s = typeof data === 'string' ? data : Array.isArray(data) ? data.map(c => String.fromCharCode(c)).join('') : String(data); con.write(len !== undefined ? s.slice(0, len) : s); return 0; }
      });
      for (const X of 'ABCDE') api['__HAL_RCC_GPIO' + X + '_CLK_ENABLE'] = () => { };
      /* ADC (کانال‌ها: 0..7 = PA0..PA7 ، 8,9 = PB0,PB1 ، 10..15 = PC0..PC5) و PWM تایمر (پایه‌های پیش‌فرض بدون remap: TIM1=PA8..11 ، TIM2=PA0..3 ، TIM3=PA6,PA7,PB0,PB1 ، TIM4=PB6..9) */
      const adcPinOf = ch => ch < 8 ? ch : ch < 10 ? 16 + (ch - 8) : 32 + (ch - 10), TP = [[api.TIM1, [8, 9, 10, 11]], [api.TIM2, [0, 1, 2, 3]], [api.TIM3, [6, 7, 16, 17]], [api.TIM4, [22, 23, 24, 25]]];
      for (let i = 0; i < 16; i++) api['ADC_CHANNEL_' + i] = i; Object.assign(api, { TIM_CHANNEL_1: 0, TIM_CHANNEL_2: 4, TIM_CHANNEL_3: 8, TIM_CHANNEL_4: 12, ADC_REGULAR_RANK_1: 1 });
      Object.assign(api, {
        HAL_ADC_Start: () => 0, HAL_ADC_Stop: () => 0, HAL_ADC_PollForConversion: () => 0, HAL_ADC_ConfigChannel(h, cfg) { h.__ch = cfg.Channel | 0; return 0; }, HAL_ADC_GetValue(h) { return api.analogRead(adcPinOf(h.__ch | 0)); },
        HAL_TIM_PWM_Start: () => 0, HAL_TIM_PWM_Stop: () => 0, HAL_TIM_Base_Start: () => 0,
        __HAL_TIM_SET_COMPARE(h, ch, v) { const e = TP.find(x => x[0] === h.Instance), pin = e ? e[1][ch >> 2] : undefined; if (pin === undefined) return; const per = (h.Init.Period | 0) || 65535; api.analogWrite(pin, Math.max(0, Math.min(255, Math.round(v / (per + 1) * 255)))); }
      });
    }
