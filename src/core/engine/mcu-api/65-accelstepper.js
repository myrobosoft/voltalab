    /* ----- AccelStepper (DRIVER ، FULL2WIRE ، FULL4WIRE ، HALF4WIRE) ----- */
    class AccelStepper {
      constructor(iface, p1, p2, p3, p4) {
        this.iface = iface === undefined ? 4 : iface; this.pins = [p1, p2, p3, p4].filter(x => x !== undefined && x !== null); this._pos = 0; this._target = 0; this._speed = 0; this._maxSpeed = 1; this._acc = 0; this._interval = 0; this._last = 0; this._dir = 1; this._n = 0; this._c0 = 0; this._cn = 0; this._cmin = 1; this._pw = 3; this._inv = [false, false, false]; this._en = null;
        this.pins.forEach(pn => api.pinMode(pn, 1)); this.setMaxSpeed(1); this.setAcceleration(1);
      }
      setMaxSpeed(s) { if (s < 0) s = -s; if (this._maxSpeed !== s) { this._maxSpeed = s; this._cmin = 1e6 / s; if (this._n > 0) { this._n = Math.trunc(this._speed * this._speed / (2 * this._acc)); this.computeNewSpeed(); } } }
      setAcceleration(a) { if (a === 0) return; if (a < 0) a = -a; if (this._acc !== a) { this._n = this._n * (this._acc / a); this._c0 = .676 * Math.sqrt(2 / a) * 1e6; this._acc = a; this.computeNewSpeed(); } }
      setSpeed(sp) { if (sp === this._speed) return; sp = clamp(sp, -this._maxSpeed, this._maxSpeed); if (sp === 0) this._interval = 0; else { this._interval = Math.abs(1e6 / sp); this._dir = sp > 0 ? 1 : 0; } this._speed = sp; }
      speed() { return this._speed; } maxSpeed() { return this._maxSpeed; } acceleration() { return this._acc; }
      moveTo(a) { if (this._target !== a) { this._target = a; this.computeNewSpeed(); } } move(r) { this.moveTo(this._pos + r); }
      distanceToGo() { return this._target - this._pos; } targetPosition() { return this._target; } currentPosition() { return this._pos; }
      setCurrentPosition(p) { this._pos = this._target = p; this._n = 0; this._interval = 0; this._speed = 0; }
      isRunning() { return !(this._speed === 0 && this._target === this._pos); }
      stop() { if (this._speed !== 0) { const s = Math.trunc(this._speed * this._speed / (2 * this._acc)) + 1; this.move(this._speed > 0 ? s : -s); } }
      computeNewSpeed() {
        const d = this.distanceToGo(), stop = Math.trunc(this._speed * this._speed / (2 * this._acc));
        if (d === 0 && stop <= 1) { this._interval = 0; this._speed = 0; this._n = 0; return; }
        if (d > 0) { if (this._n > 0) { if (stop >= d || this._dir === 0) this._n = -stop; } else if (this._n < 0) { if (stop < d && this._dir === 1) this._n = -this._n; } }
        else if (d < 0) { if (this._n > 0) { if (stop >= -d || this._dir === 1) this._n = -stop; } else if (this._n < 0) { if (stop < -d && this._dir === 0) this._n = -this._n; } }
        if (this._n === 0) { this._cn = this._c0; this._dir = d > 0 ? 1 : 0; } else { this._cn = this._cn - (2 * this._cn) / (4 * this._n + 1); this._cn = Math.max(this._cn, this._cmin); }
        this._n++; this._interval = this._cn; this._speed = 1e6 / this._cn; if (this._dir === 0) this._speed = -this._speed;
      }
      *_step() {
        if (this.iface === 1) { api.digitalWrite(this.pins[1], (this._dir ^ (this._inv[0] ? 1 : 0)) ? 1 : 0); const sv = this._inv[1] ? 0 : 1; api.digitalWrite(this.pins[0], sv); yield* me.wait(this._pw * 1e-6); api.digitalWrite(this.pins[0], sv ^ 1); return; }
        const t = this.iface === 8 ? [1, 5, 4, 6, 2, 10, 8, 9] : this.iface === 2 ? [2, 3, 1, 0] : [5, 6, 10, 9], mask = t[this._pos & (t.length - 1)]; this.pins.forEach((pn, i) => api.digitalWrite(pn, (mask >> i) & 1));
      }
      *runSpeed() { if (!this._interval) return false; const t = Math.round(me.now * 1e6); if (t - this._last >= this._interval) { this._pos += this._dir ? 1 : -1; yield* this._step(); this._last = t; return true; } return false; }
      *run() { if (yield* this.runSpeed()) this.computeNewSpeed(); return this._speed !== 0 || this.distanceToGo() !== 0; }
      *runSpeedToPosition() { if (this._target === this._pos) return false; this._dir = this._target > this._pos ? 1 : 0; return yield* this.runSpeed(); }
      *runToPosition() { while (yield* this.run()) yield* me.wait(0); }
      *runToNewPosition(p) { this.moveTo(p); yield* this.runToPosition(); }
      enableOutputs() { this.pins.forEach(pn => api.pinMode(pn, 1)); if (this._en !== null) api.digitalWrite(this._en, this._inv[2] ? 0 : 1); } disableOutputs() { if (this._en !== null) api.digitalWrite(this._en, this._inv[2] ? 1 : 0); else this.pins.forEach(pn => api.digitalWrite(pn, 0)); }
      setEnablePin(p) { this._en = p; api.pinMode(p, 1); api.digitalWrite(p, this._inv[2] ? 0 : 1); } setMinPulseWidth(us) { this._pw = us; }
      setPinsInverted(a, b2, c2) { if (typeof c2 === 'boolean' && typeof a === 'boolean' && arguments.length <= 3) this._inv = [!!a, !!b2, !!c2]; else this._inv = [!!a, !!b2, !!arguments[4]]; }
    }
    Object.assign(AccelStepper, { FUNCTION: 0, DRIVER: 1, FULL2WIRE: 2, FULL3WIRE: 3, FULL4WIRE: 4, HALF3WIRE: 6, HALF4WIRE: 8 }); api.AccelStepper = AccelStepper;
