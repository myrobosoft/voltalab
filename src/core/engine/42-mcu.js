/* چندفایلی: #include "x.h" درون‌خطی می‌شود و فایل‌های .ino/.c/.cpp اضافه (مثل تب‌های Arduino) به انتها می‌چسبند */
function assembleSources(code, files, lang) {
  if (lang !== 'cpp' || !files || !Object.keys(files).length) return code; const used = new Set();
  const inline = (txt, d) => txt.replace(/^[ \t]*#include\s+"([^"]+)"[ \t]*$/gm, (m, name) => { const key = Object.keys(files).find(k => k === name || k.endsWith('/' + name)); if (key === undefined || d > 6) return ''; used.add(key); return inline(files[key], d + 1); });
  let out = inline(code, 0); for (const k of Object.keys(files).sort()) if (!used.has(k) && /\.(ino|c|cpp)$/i.test(k)) { used.add(k); out += '\n' + inline(files[k], 0); } return out;
}
/* ---- محدودیت‌های امنیتی فرمور ----
   فرمور (C++/MicroPython/JS) به جاوااسکریپت ترجمه و در همین صفحه اجرا می‌شود. دو لایه: (۱) نام‌های سراسری خطرناک با undefined سایه‌پوشی می‌شوند (window ، document ، localStorage ، fetch ، process …)
   (۲) کد منبع برای راه‌های فرار شناخته‌شده (constructor ، __proto__ ، Function ، eval ، ساخت نام ویژگی از رشته …) بررسی می‌شود.
   توجه: این «دفاع در عمق» است نه سندباکس کامل؛ برای کد ناشناس واقعی باید در Worker جداگانه اجرا شود. */
const SB_SHADOW = ['window', 'document', 'globalThis', 'self', 'top', 'parent', 'frames', 'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'localStorage', 'sessionStorage', 'indexedDB', 'navigator', 'location', 'history', 'process', 'require', 'module', 'exports', 'importScripts', 'Worker', 'SharedWorker', 'WebAssembly', 'SharedArrayBuffer', 'Atomics', 'Function', 'Reflect', 'Proxy', 'setTimeout', 'setInterval', 'queueMicrotask', 'alert', 'confirm', 'prompt', 'open', 'close', 'postMessage', 'opener', 'chrome', 'Deno', 'Bun'];
function sandboxCheck(src) {
  const noC = String(src).replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1 '), strs = [];
  const code = noC.replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g, m => { strs.push(m.slice(1, -1)); return '""'; });
  const bad = /\b(constructor|__proto__|__defineGetter__|__defineSetter__|__lookupGetter__|__lookupSetter__|prototype|getPrototypeOf|setPrototypeOf|Reflect|Function|eval|fromCharCode|fromCodePoint|atob|unescape|decodeURIComponent|decodeURI)\b|\bimport\s*\(/.exec(code); if (bad) return '«' + bad[0].replace(/\s+/g, '') + '»';
  for (const s of strs) if (/^(constructor|__proto__|prototype|Function|eval|globalThis|window|self|top|parent|document|process|require|import|localStorage)$/.test(s.trim())) return '«"' + s.trim() + '"»';
  if (/\[\s*""\s*\+|\+\s*""\s*\]|\[\s*`/.test(code)) return 'ساخت نام ویژگی از رشته‌ها';
  return null;
}
/* قفل سازنده‌ی تابع‌ها (فقط مرورگر): [].constructor.constructor و (function*(){}).constructor و [][k][k] دیگر Function/GeneratorFunction را نمی‌دهند.
   موتور خودش مستقیم از new Function استفاده می‌کند و به این خاصیت نیاز ندارد. */
(function lockFunctionConstructors() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const kill = { configurable: false, writable: false, enumerable: false, value: undefined };
  for (const f of [function () { }, function* () { }, async function () { }, async function* () { }]) { try { Object.defineProperty(Object.getPrototypeOf(f), 'constructor', kill); } catch (e) { } }
})();
class Mcu {
  constructor(c) {
    const B = this.board = DEFS[c.type].board; this.c = c; this.uno = B.family === 'avr'; this.vcc = B.vcc;
    this.pins = new Map(); this.pinNode = new Map(); this.out = ''; this.rx = ''; this.sim = null; this.now = 0;
    this.halted = false; this.err = null; this.fns = null; this.gen = null; this.wake = 0; this.spinN = 0; this.ints = [];
    this.rout = B.rout || 25; this.rpu = B.rpu || 30e3; this.rpd = B.rpd || 45e3; this.adcBits = B.adcBits; this.pwmBits = B.pwmBits || 8; this.pwmFreq = B.pwmFreq || 1000;
    this.timers = []; this.ports = []; this.pollers = []; this.tasks = []; this.cur = { wake: 0 }; this.ledcCh = new Map(); this.ledcPin = new Map(); this.dg = 0; this.dv = 0; this.seed = 12345;
    this.api = this.makeApi(); this.started = false;
  }
  pin(n) { let p = this.pins.get(n); if (!p) { p = { mode: 'in', level: 0, duty: 0, freq: 490, dac: 0, rd: 0, lvl: 0 }; this.pins.set(n, p); } return p; }
  attach(sim) { this.sim = sim; }
  V(num) {
    const n = this.pinNode.get(num), p = this.pin(num);
    if (n === undefined) return 0;
    if (n >= 0) return this.sim.x[n];
    if (n === -2) { if (p.mode === 'out') return p.level ? this.vcc : 0; if (p.mode === 'pwm') return p.lvl ? this.vcc : 0; if (p.mode === 'dac') return p.dac; if (p.mode === 'pullup') return this.vcc; return 0; }
    return 0;
  }
  readDigital(num) {
    const p = this.pin(num);
    if (p.mode === 'out') return p.level;
    if (p.mode === 'pwm') return p.lvl;
    const v = this.V(num), hi = this.vcc * (this.uno ? .6 : .75), lo = this.vcc * (this.uno ? .3 : .25);
    if (v >= hi) p.rd = 1; else if (v <= lo) p.rd = 0; return p.rd;
  }
  drive(num, t, dt) {
    if (this.off) { this.dg = 0; this.dv = 0; return; }   // بدون تغذیه: همه‌ی پایه‌ها High-Z
    const p = this.pin(num);
    if (p.toneEnd && t >= p.toneEnd) { p.toneEnd = 0; p.mode = 'out'; p.level = 0; }
    switch (p.mode) {
      case 'out': if (p.pend && p.pend.length && p.shown) { p.level = p.pend.shift(); p.shown = false; } this.dg = 1 / this.rout; this.dv = p.level ? this.vcc : 0; p.shown = true; break;
      case 'pwm': {
        const per = 1 / p.freq;
        if (per / dt >= 8) { p.lvl = ((t % per) / per) < p.duty ? 1 : 0; this.dv = p.lvl ? this.vcc : 0; } else { this.dv = this.vcc * p.duty; p.lvl = p.duty >= .5 ? 1 : 0; }
        this.dg = 1 / this.rout; break;
      }
      case 'dac': this.dg = 1 / 50; this.dv = p.dac; break;
      case 'pullup': this.dg = 1 / this.rpu; this.dv = this.vcc; break;
      case 'pulldown': this.dg = 1 / this.rpd; this.dv = 0; break;
      default: this.dg = 1e-9; this.dv = 0;
    }
  }
  afterStep() {
    if (this.off) return;
    if (this.timers.length) { const t = this.sim.t; for (const tm of this.timers.slice()) { if (t >= tm.next) { this.runSync(function* () { const r = tm.cb(tm.self); if (r && r.next) yield* r; }); if (tm.mode === 1) tm.next += tm.period; else { this.timers = this.timers.filter(x => x !== tm); tm.self.t = null; } } } }
    if (this.pollers.length) for (const f of this.pollers) f();
    if (!this.ints.length) return;
    for (const it of this.ints) {
      const lv = this.readDigital(it.pin);
      if (it.last === undefined) { it.last = lv; continue; }
      if (lv !== it.last) {
        const rising = lv === 1;
        if (it.mode === 3 || (it.mode === 1 && rising) || (it.mode === 2 && !rising)) this.runSync(it.fn);
        it.last = lv;
      }
    }
  }
  runSync(fn) { const sv = this.cur; this.cur = { wake: 0 }; try { const g = fn(); let k = 0; while (!g.next().done && k++ < 5000); } catch (e) { this.fail(e); } this.cur = sv; }
  fail(e) {
    this.halted = true; let msg = e && e.message ? e.message : String(e);
    const r = msg.match(/^(\w+) is not defined/); if (r) msg = '«' + r[1] + '» تعریف نشده یا پشتیبانی نمی‌شود';
    this.err = msg; this.out += '\n[خطای اجرا] ' + msg + '\n'; this.errFlag = true;
  }
  *wait(sec) { this.cur.wake = this.now + sec; yield; }
  *main() {
    const f = this.fns;
    if (f.setup) yield* f.setup();
    yield* this.wait(1e-5);
    for (;;) { if (f.loop) yield* f.loop(); else return; yield* this.wait(10e-6); }
  }
  start() { this.halted = false; this.err = null; this.gen = this.main(); this.cur = { gen: this.gen, wake: 0, name: 'main', main: true }; this.tasks = [this.cur]; }
  spawn(fn, param, name) { const g = fn(param); this.tasks.push({ gen: g, wake: this.now, name: name || 'task' }); }
  run(t) {
    if (this.supplyN !== undefined) { const on = this.sim.V(this.supplyN) >= this.supplyMin; if (!on) { if (!this.off) { this.off = true; this.sim.note(this.c.name + ':bo', 'ℹ ' + this.c.name + ': تغذیه (' + this.sim.V(this.supplyN).toFixed(2) + ' V) کمتر از حداقل ' + this.supplyMin + ' V — MCU خاموش است'); } return; } if (this.off) { this.off = false; this.pins = new Map(); this.timers = []; this.ints = []; this.ports = []; this.tasks = []; this.out += '\n[راه‌اندازی مجدد پس از وصل تغذیه]\n'; this.start(); } }
    if (this.halted || !this.gen) return; this.now = t;
    for (const tk of this.tasks.slice()) {
      if (tk.dead || t < tk.wake) continue; this.cur = tk;
      try { const r = tk.gen.next(); if (r.done) { tk.dead = true; if (tk.main && this.tasks.filter(x => !x.dead && !x.main).length === 0) { this.halted = true; this.out += '\n[برنامه پایان یافت]\n'; } } } catch (e) { this.fail(e); return; }
    }
    if (this.tasks.some(x => x.dead)) this.tasks = this.tasks.filter(x => !x.dead);
  }
  compile(src, lang) {
    lang = lang || (this.c.props && this.c.props.lang) || 'cpp'; let tr; src = assembleSources(src, this.c.props && this.c.props.files, lang);
    { const sb = sandboxCheck(src); if (sb) return 'محدودیت امنیتی: ' + sb + ' در کد فرمور مجاز نیست (راه دسترسی به سیستم میزبان)؛ این کلمه را از کد حذف یا تغییر نام دهید.'; }
    try { tr = lang === 'py' ? transpilePy(src) : lang === 'js' ? transpileJs(src) : transpileSketch(src, this.uno); } catch (e) { return e.message; }
    const names = Object.keys(this.api), vals = names.map(k => this.api[k]); for (const n of SB_SHADOW) if (!names.includes(n)) { names.push(n); vals.push(undefined); }
    if (this.board.hal) { const re = /\b((?:RCC|FLASH|PWR|GPIO|ADC|TIM|UART|USART|I2C|SPI|DMA|EXTI|AFIO|SYSCFG|NVIC|LL)_[A-Z0-9_]+|__?HAL_[A-Za-z0-9_]+|HAL_[A-Za-z0-9_]+)\b/g, have = new Set(names); let mm; while ((mm = re.exec(tr.js))) { const id = mm[1]; if (!have.has(id)) { have.add(id); names.push(id); vals.push(/^_*HAL_/.test(id) ? (() => 0) : 0); } } }
    const tail = lang === 'cpp' ? 'return {setup:typeof setup==="function"?setup:(typeof main==="function"?main:null), loop:typeof loop==="function"?loop:null};' : 'return {setup:__main, loop:null};';
    try {
      const fn = new Function(...names, '"use strict";\nreturn (function(){\n' + tr.js + '\n' + tail + '\n})();');
      this.fns = fn(...vals);
    } catch (e) { const ln = e instanceof SyntaxError ? locateSyntaxError(tr.js, tr.shift) : null; return 'خطای کامپایل: ' + e.message + (ln ? '  (نزدیک خط ' + ln + ' — تقریبی)' : ''); }
    if (lang === 'cpp' && !this.fns.setup && !this.fns.loop) return 'توابع setup() و loop() یافت نشد.';
    this.js = tr.js; this.lang = lang; return null;
  }
  fmtPrint(v, base) {
    if (Array.isArray(v) && v.__c) v = this.api.__cs(v);
    if (typeof v === 'boolean') return v ? '1' : '0';
    if (typeof v === 'number') {
      if (Number.isInteger(v)) { if (base === 16) return (v >>> 0).toString(16).toUpperCase(); if (base === 2) return (v >>> 0).toString(2); if (base === 8) return (v >>> 0).toString(8); return String(v); }
      return v.toFixed(typeof base === 'number' && base >= 0 && base < 10 && base !== 2 ? base : 2);
    }
    return v == null ? '' : String(v);
  }
  printf(fmt, args) {
    let ai = 0;
    return String(fmt).replace(/%([-+ 0#]*)(\d+)?(?:\.(\d+))?(?:hh|h|ll|l|z)?([diuxXfFeEgGsc%])/g, (m, fl, w, pr, ty) => {
      if (ty === '%') return '%'; let v = args[ai++], s;
      switch (ty) {
        case 'd': case 'i': case 'u': s = String(Math.trunc(+v || 0)); break;
        case 'x': s = (Math.trunc(+v || 0) >>> 0).toString(16); break; case 'X': s = (Math.trunc(+v || 0) >>> 0).toString(16).toUpperCase(); break;
        case 'f': case 'F': s = (+v || 0).toFixed(pr === undefined ? 6 : +pr); break;
        case 'e': case 'E': s = (+v || 0).toExponential(pr === undefined ? 6 : +pr); break;
        case 'g': case 'G': s = String(+(+v || 0).toPrecision(pr === undefined ? 6 : (+pr || 1))); break;
        case 'c': s = typeof v === 'number' ? String.fromCharCode(v) : String(v)[0] || ''; break;
        default: s = String(v);
      }
      if (/\+/.test(fl) && /[dif]/i.test(ty) && !s.startsWith('-')) s = '+' + s;
      if (w) { const ww = +w; if (/-/.test(fl)) s = s.padEnd(ww); else if (/0/.test(fl) && ty !== 's') { const neg = s.startsWith('-') || s.startsWith('+'); s = neg ? s[0] + s.slice(1).padStart(ww - 1, '0') : s.padStart(ww, '0'); } else s = s.padStart(ww); }
      return s;
    });
  }
  rnd() { let t = this.seed += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  makeApi() {
//@include engine/mcu-api/10-core.js
//@include engine/mcu-api/20-py-light.js
//@include engine/mcu-api/30-py-full.js
//@include engine/mcu-api/40-io-uart-i2c.js
//@include engine/mcu-api/50-rtos-timers.js
//@include engine/mcu-api/60-network-rtc-queue.js
//@include engine/mcu-api/65-accelstepper.js
//@include engine/mcu-api/66-stm32-hal.js
//@include engine/mcu-api/67-avr-regs.js
//@include engine/mcu-api/68-spi.js
//@include engine/mcu-api/69-cstring.js
//@include engine/mcu-api/70-keypad-final.js
    return api;
  }
}
