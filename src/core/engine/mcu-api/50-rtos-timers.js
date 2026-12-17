    /* ----- FreeRTOS ، تایمر سخت‌افزاری ، TimerOne ----- */
    const addTimer = (self, period, mode, cb) => { me.timers.push({ self, next: me.now + period, period, mode, cb }); };
    const mkHw = (a, b2) => ({ div: typeof b2 === 'number' ? b2 : 0, freq: typeof b2 === 'number' ? 0 : a, count: 0, reload: true, fn: null, tm: null });
    const hwPeriod = t => (t.freq ? t.count / t.freq : t.count * t.div / 80e6);
    const hwOn = t => { if (t.tm) me.timers = me.timers.filter(x => x !== t.tm); if (!t.fn || !(t.count > 0)) return; t.tm = { self: t, next: me.now + hwPeriod(t), period: hwPeriod(t), mode: t.reload ? 1 : 0, cb: t.fn }; me.timers.push(t.tm); };
    const t1 = { us: 1e6, fn: null, tm: null, initialize(us) { this.us = us || 1e6; }, setPeriod(us) { this.us = us; if (this.tm) this.start(); }, attachInterrupt(fn, us) { if (us) this.us = us; this.fn = fn; this.start(); }, detachInterrupt() { this.stop(); this.fn = null; }, start() { this.stop(); if (this.fn) { this.tm = { self: this, next: me.now + this.us / 1e6, period: this.us / 1e6, mode: 1, cb: this.fn }; me.timers.push(this.tm); } }, stop() { if (this.tm) me.timers = me.timers.filter(x => x !== this.tm); this.tm = null; }, restart() { this.start(); }, resume() { this.start(); }, pwm() { }, disablePwm() { } };
    Object.assign(api, {
      xTaskCreate: (fn, name, stack, param) => { me.spawn(fn, param, name); return 1; }, xTaskCreatePinnedToCore: (fn, name, stack, param) => { me.spawn(fn, param, name); return 1; },
      *vTaskDelay(t) { yield* me.wait(t / 1000); }, *vTaskDelete() { me.cur.dead = true; yield* me.wait(1e9); }, *taskYIELD() { yield* me.wait(0); },
      pdMS_TO_TICKS: ms => ms, portTICK_PERIOD_MS: 1, portMAX_DELAY: 0xFFFFFFFF, tskIDLE_PRIORITY: 0, pdTRUE: 1, pdFALSE: 0, pdPASS: 1, pdFAIL: 0, xTaskGetTickCount: () => Math.floor(me.now * 1000), esp_get_free_heap_size: () => 200000, xPortGetCoreID: () => 1,
      xSemaphoreCreateMutex: () => ({ taken: false }), xSemaphoreCreateBinary: () => ({ taken: true }), xSemaphoreGive: s2 => { s2.taken = false; return 1; },
      *xSemaphoreTake(s2, ticks) { const t0 = me.now; while (s2.taken) { if (ticks !== 0xFFFFFFFF && (me.now - t0) * 1000 > ticks) return 0; yield* me.wait(0); } s2.taken = true; return 1; },
      portMUX_INITIALIZER_UNLOCKED: 0, portENTER_CRITICAL() { }, portEXIT_CRITICAL() { }, portENTER_CRITICAL_ISR() { }, portEXIT_CRITICAL_ISR() { },
      timerBegin: (a, b2) => mkHw(a, b2), timerAttachInterrupt(t, fn) { t.fn = fn; }, timerAlarmWrite(t, count, reload) { t.count = count; t.reload = reload; }, timerAlarmEnable(t) { hwOn(t); }, timerAlarm(t, count, reload) { t.count = count; t.reload = reload; hwOn(t); },
      timerAlarmDisable(t) { if (t.tm) me.timers = me.timers.filter(x => x !== t.tm); t.tm = null; }, timerEnd(t) { api.timerAlarmDisable(t); }, timerStop(t) { api.timerAlarmDisable(t); }, timerStart(t) { hwOn(t); }, timerRestart() { }, timerRead: () => 0,
      Timer1: t1, Timer3: t1
    });
