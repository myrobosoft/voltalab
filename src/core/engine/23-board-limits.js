/* =====================================================================
   حدود الکتریکی پایه‌ی بردها (دیتاشیت MCU): ولتاژ مجاز و جریان هر پایه
   پروفایل برد: board.limits = { vmax, vmin, vmaxFt, ft:[پایه‌های مقاوم به ۵V], iRec, iAbs, iTotalAbs, note }
   تخطی از حداکثر مطلق → ⚠ ؛ از مقدار توصیه‌شده → ℹ  (از طریق sim.note ؛ یک‌بار در هر اجرا)
   ===================================================================== */
function defaultLimits(vcc) { return { vmax: vcc + 0.5, vmin: -0.5, iRec: 20e-3, iAbs: 40e-3 }; }
function limSrc(L) { return L.src ? ' [' + L.src + (L.verified === false ? ' — با دیتاشیت تطبیق داده نشده' : '') + ']' : ''; }
function checkBoardLimits(sim) {
  if (sim.t < 30 * sim.dt || (sim.steps & 7)) return; const tot = new Map(), grp = new Map(), dir = new Map();
  for (const e of sim.pinEls) {
    const L = e.mcu.board.limits; if (!L || e.n === -2 || e.n === undefined) continue; const v = e.n >= 0 ? sim.x[e.n] : 0, name = e.mcu.c.name + '.' + (e.lab || e.num), hi = (L.ft && L.ft.includes(e.num) && L.vmaxFt) ? L.vmaxFt : L.vmax, P = (L.pin && L.pin[e.num]) || L;
    if (v > hi || v < L.vmin) sim.note(name + ':v', '⚠ ' + name + ': ولتاژ ' + v.toFixed(2) + ' V روی پایه — حداکثر مجاز ' + (L.vmin) + ' تا ' + hi + ' V' + (L.note ? ' (' + L.note + ')' : '') + ' — پایه/تراشه آسیب می‌بیند (مثلاً سیگنال ۵V روی برد ۳٫۳V)' + limSrc(L));
    const pm = e.mcu.pin(e.num).mode; if (pm !== 'out' && pm !== 'pwm') continue;
    const sgn = e.dv > v ? 1 : -1, i = Math.abs(e.dg * (e.dv - v)); if (!(i > 1e-4)) continue; tot.set(e.mcu, (tot.get(e.mcu) || 0) + i); { const d = dir.get(e.mcu) || dir.set(e.mcu, { src: 0, sink: 0 }).get(e.mcu); if (sgn > 0) d.src += i; else d.sink += i; }
    if (L.groups) for (const g of L.groups) if (g.pins.includes(e.num)) { const a = grp.get(g) || grp.set(g, { m: e.mcu, src: 0, sink: 0 }).get(g); if (sgn > 0) a.src += i; else a.sink += i; }
    if (P.iAbs && i > P.iAbs) sim.note(name + ':i', '⚠ ' + name + ': جریان ' + (i * 1e3).toFixed(1) + ' mA از حداکثر مطلق پایه (' + (P.iAbs * 1e3) + ' mA' + (P !== L ? ' — پایه‌ی محدود' : '') + ') بیشتر است — اتصال کوتاه یا LED/بار بدون مقاومت؟' + limSrc(L));
    else if (P.iRec && i > P.iRec) sim.note(name + ':ir', 'ℹ ' + name + ': جریان ' + (i * 1e3).toFixed(1) + ' mA از حد توصیه‌شده‌ی پایه (' + (P.iRec * 1e3) + ' mA) بیشتر است' + limSrc(L));
  }
  for (const [m, i] of tot) { const L = m.board.limits; if (L && L.iTotalAbs && i > L.iTotalAbs) sim.note(m.c.name + ':itot', '⚠ ' + m.c.name + ': جمع جریان پایه‌ها ' + (i * 1e3).toFixed(0) + ' mA از حداکثر مطلق تراشه (' + (L.iTotalAbs * 1e3) + ' mA) بیشتر است' + limSrc(L)); }
  for (const [m, d] of dir) { const L = m.board.limits; if (!L) continue; if (L.iTotalSrc && d.src > L.iTotalSrc) sim.note(m.c.name + ':tsrc', '⚠ ' + m.c.name + ': جمع جریان سورس پایه‌ها ' + (d.src * 1e3).toFixed(0) + ' mA از حداکثر تراشه (' + (L.iTotalSrc * 1e3) + ' mA) بیشتر است' + limSrc(L)); if (L.iTotalSink && d.sink > L.iTotalSink) sim.note(m.c.name + ':tsink', '⚠ ' + m.c.name + ': جمع جریان سینک پایه‌ها ' + (d.sink * 1e3).toFixed(0) + ' mA از حداکثر تراشه (' + (L.iTotalSink * 1e3) + ' mA) بیشتر است' + limSrc(L)); }
  for (const [g, a] of grp) { const L = a.m.board.limits; if (a.sink > g.sink) sim.note(a.m.c.name + ':gs:' + g.name, '⚠ ' + a.m.c.name + ': جمع جریان سینک گروه پورت (' + g.name + ') = ' + (a.sink * 1e3).toFixed(0) + ' mA از ' + (g.sink * 1e3) + ' mA بیشتر است' + limSrc(L)); if (a.src > g.src) sim.note(a.m.c.name + ':gh:' + g.name, '⚠ ' + a.m.c.name + ': جمع جریان سورس گروه پورت (' + g.name + ') = ' + (a.src * 1e3).toFixed(0) + ' mA از ' + (g.src * 1e3) + ' mA بیشتر است' + limSrc(L)); }
}
