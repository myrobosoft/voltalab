/* =====================================================================
   درایورهای موتور (المان‌های حل‌کننده از طریق رجیستری میزبان)
   ULN2003 : ۷ سینک دارلینگتون با دیود فلای‌بک روی COM
   STEPPER28 (28BYJ-48): ۴ سیم‌پیچ RL از COM ، میدان = (A−C , B−D)
   A4988 : روی لبه‌ی STEP ریزگام می‌شمارد و جریان دو سیم‌پیچ را سینوسی می‌دهد (منبع جریان ایده‌آل)
   ===================================================================== */
hook('build.component', ({ c, t, nd, ks, cnt, find, els }) => {
  if (t === 'ULN2003') {
    const ins = [], outs = []; for (let i = 0; i < 7; i++) { ins.push(nd(i)); outs.push(nd(7 + i)); } const com = nd(14);
    els.push({ k: 'ULN', c, ins, outs, on: [false, false, false, false, false, false, false] });
    for (let i = 0; i < 7; i++) if (outs[i] !== com) els.push(mkD(c, outs[i], com));
  } else if (t === 'STEPPER28') {
    els.push({ k: 'STU', c, com: nd(0), pn: [nd(1), nd(2), nd(3), nd(4)], R: 50, L: 10e-3, i: [0, 0, 0, 0], g: 0, ie: [0, 0, 0, 0], th: 0, steps: 0, stall: false, maxrate: 500, spr: 2048 });
  } else if (t === 'A4988') {
    const pn = {}, fl = {}; DEFS.A4988.pins.forEach((p, i) => { pn[p.n] = nd(i); fl[p.n] = cnt.get(find(ks[i])) === 1; });
    els.push({ k: 'A49', c, pn, fl, u: 0, prev: 0, i1: 0, i2: 0, imax: 1, strict: false, drive: false, mode: 1 });
  }
});
registerElement('ULN', {
  stamp(sim, e, A, b, M) { for (let i = 0; i < 7; i++) { const o = e.outs[i], n = e.ins[i]; if (o >= 0 && e.on[i]) { const g = 1 / 2.5; A[o * M + o] += g; b[o] += g * .35; } if (n >= 0) A[n * M + n] += 1 / 20e3; } },
  post(sim, e) { for (let i = 0; i < 7; i++) { const v = sim.V(e.ins[i]); e.on[i] = e.on[i] ? v > 1.2 : v > 1.6; } }
});
registerElement('STU', {
  refresh(e) { const p = e.c.props; e.R = Math.max(parseVal(p.r, 50), .05); e.L = Math.max(parseVal(p.l, 10e-3), 1e-6); e.maxrate = Math.max(parseVal(p.maxrate, 500), 1); e.spr = Math.max(parseVal(p.spr, 2048), 4); },
  stamp(sim, e) { const dt = sim.dt; e.g = 1 / (e.R + e.L / dt); for (let k = 0; k < 4; k++) { e.ie[k] = e.g * (e.L / dt * e.i[k]); sim.sg(e.com, e.pn[k], e.g); sim.si(e.com, e.pn[k], e.ie[k]); } },
  post(sim, e) {
    const dt = sim.dt; for (let k = 0; k < 4; k++) e.i[k] = e.g * (sim.V(e.com) - sim.V(e.pn[k])) + e.ie[k];
    const x = e.i[0] - e.i[2], y = e.i[1] - e.i[3];
    if (Math.hypot(x, y) > .02) { const phi = Math.atan2(y, x); let err = phi - e.th; err -= 2 * Math.PI * Math.round(err / (2 * Math.PI)); const slew = e.maxrate * (Math.PI / 2); e.th += clamp(err * dt / 1.5e-3, -slew * dt, slew * dt); e.stall = Math.abs(err) > .75 * Math.PI; }
    e.steps = Math.round(e.th / (Math.PI / 2));
  },
  current: e => e.i[0]
});
registerElement('A49', {
  refresh(e) { const p = e.c.props; e.imax = Math.max(parseVal(p.imax, 1), 0); e.strict = !!p.strict; },
  stamp(sim, e) { if (!e.drive) return; const P = e.pn; if (!e.fl['1A'] && !e.fl['1B']) { sim.si(P['1B'], P['1A'], e.i1); sim.sg(P['1B'], P['1A'], 5e-4); } if (!e.fl['2A'] && !e.fl['2B']) { sim.si(P['2B'], P['2A'], e.i2); sim.sg(P['2B'], P['2A'], 5e-4); } },
  post(sim, e) {
    const P = e.pn, vdd = e.fl.VDD ? 5 : Math.max(sim.V(P.VDD), 0), thr = vdd / 2, hi = nm => !e.fl[nm] && sim.V(P[nm]) > thr, vmot = e.fl.VMOT ? 0 : sim.V(P.VMOT);
    const rstOk = e.fl.RST ? !e.strict : hi('RST'), slpOk = e.fl.SLP ? !e.strict : hi('SLP');
    e.drive = vdd > 2.5 && vmot > 4 && !hi('EN') && rstOk && slpOk;
    const ms = (hi('MS1') ? 1 : 0) + (hi('MS2') ? 2 : 0) + (hi('MS3') ? 4 : 0), m = { 0: 1, 1: 2, 2: 4, 3: 8, 7: 16 }[ms] || 1; e.mode = m;
    const s = hi('STEP') ? 1 : 0; if (s && !e.prev && e.drive) e.u += (hi('DIR') ? 1 : -1) * (16 / m); e.prev = s;
    const th = e.u * Math.PI / 32 + Math.PI / 4; e.i1 = e.drive ? e.imax * Math.cos(th) : 0; e.i2 = e.drive ? e.imax * Math.sin(th) : 0;
  },
  current: e => e.i1
});
DEFS.ULN2003.dyn = (sim, c) => { const e = sim.els.find(x => x.k === 'ULN' && x.c === c); return e ? { on: e.on } : {}; };
DEFS.STEPPER28.dyn = (sim, c) => { const e = sim.els.find(x => x.k === 'STU' && x.c === c); return e ? { th: e.th, steps: e.steps, stall: e.stall, spr: e.spr, i: e.i } : {}; };
DEFS.A4988.dyn = (sim, c) => { const e = sim.els.find(x => x.k === 'A49' && x.c === c); return e ? { u: e.u, mode: e.mode, drive: e.drive, i1: e.i1, i2: e.i2 } : {}; };
// نمایش «اطلاعات زنده» در پنل (هسته: DEFS[type].live(element) → آرایه‌ی خطوط)
DEFS.ULN2003.live = e => ['کانال‌های روشن: ' + (e.on.map((v, i) => v ? i + 1 : '').filter(Boolean).join(' ') || '—')];
DEFS.STEPPER28.live = e => ['Ia..Id = ' + e.i.map(v => fmtEng(v, 'A')).join(' '), 'گام‌ها: ' + e.steps + '  (' + (e.steps * 360 / e.spr).toFixed(1) + '°)', e.stall ? '⚠ از دست رفتن گام' : 'هم‌گام'];
DEFS.A4988.live = e => [e.drive ? 'فعال — ریزگام 1/' + e.mode : 'غیرفعال (EN/RST/SLP/VMOT/VDD را ببینید)', 'موقعیت: ' + (e.u / 16).toFixed(2) + ' گام کامل', 'I1=' + fmtEng(e.i1, 'A') + '  I2=' + fmtEng(e.i2, 'A')];
