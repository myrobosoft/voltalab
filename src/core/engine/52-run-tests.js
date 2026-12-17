function catalog() {
  const o = {};
  for (const t in DEFS) { const d = DEFS[t]; o[t] = { label: d.label, group: d.group, custom: d.custom || undefined, refPrefix: d.prefix, pins: d.pins.filter(p => !p.hidden).map(p => p.n), props: d.props.map(p => ({ key: p.key, type: p.type, default: p.def, unit: p.unit, options: p.opts ? p.opts.map(x => x[0]) : undefined, min: p.min, max: p.max })) }; }
  return o;
}
function pinV(sim, S, ref) {
  const r = resolvePin(sim.mod.S2 || S, ref); if (!r) return NaN; const n = sim.mod.keyNode.get(pinKeyOf(r.c, r.i));
  return (n === undefined || n < 0) ? 0 : sim.V(n);
}
function probeStats(sim, k, tmin) {
  let mn = 1e9, mx = -1e9, sum = 0, sq = 0, n = 0, last = NaN; const cr = []; let prev = null; const tot = Math.min(sim.count, CAP);
  const pts = []; for (let j = tot - 1; j >= 0; j--) { const i = (sim.head - 1 - j + CAP * 2) % CAP; if (sim.ts[i] >= tmin) pts.push([sim.ts[i], sim.vs[k][i]]); }
  for (const [, v] of pts) { mn = Math.min(mn, v); mx = Math.max(mx, v); sum += v; sq += v * v; n++; last = v; }
  const mid = (mn + mx) / 2; for (const [t, v] of pts) { if (prev !== null && prev < mid && v >= mid && mx - mn > 1e-6) cr.push(t); prev = v; }
  return n ? { last, min: mn, max: mx, vpp: mx - mn, avg: sum / n, rms: Math.sqrt(sq / n), freq: cr.length >= 2 ? (cr.length - 1) / (cr[cr.length - 1] - cr[0]) : 0 } : null;
}
function applyEvent(S, ev, model) {
  if (ev.set) { const c = S.comps.find(x => x.name === ev.set.ref); if (!c) throw new Error('ref نامعتبر در رویداد: ' + ev.set.ref); c.props[ev.set.prop] = ev.set.value; }
  if (ev.press !== undefined) { const c = S.comps.find(x => x.name === ev.press); if (!c) throw new Error('ref نامعتبر در رویداد: ' + ev.press); c.pressed = ev.down !== false; }
  if (ev.send !== undefined) { const m = model.mcus.find(x => !ev.to || x.c.name === ev.to); if (m) m.rx += ev.send; }
}
function evalCheck(sim, S, model, ck) {
  const r = { t: ck.t, pass: false, got: null, check: ck }; const inr = v => (ck.min === undefined || v >= ck.min) && (ck.max === undefined || v <= ck.max);
  const elOf = ref => model.els.find(e => e.c && e.c.name === ref);
  if (ck.v !== undefined) { r.got = pinV(sim, S, ck.v); r.pass = inr(r.got); }
  else if (ck.vdiff) { r.got = pinV(sim, S, ck.vdiff[0]) - pinV(sim, S, ck.vdiff[1]); r.pass = inr(r.got); }
  else if (ck.i !== undefined) { const e = elOf(ck.i); r.got = e ? sim.elemI(e) : NaN; r.pass = inr(r.got); }
  else if (ck.serial !== undefined) { const m = model.mcus.find(x => x.c.name === ck.serial) || model.mcus[0]; const out = (m && m.log) || ''; r.got = out.slice(-200); r.pass = ck.contains !== undefined ? out.includes(ck.contains) : (ck.matches ? new RegExp(ck.matches).test(out) : false); }
  else if (ck.lcd !== undefined) { const e = elOf(ck.lcd); const st = e && e.st; r.got = st && st.text ? st.text(ck.row | 0) : null; r.pass = !!r.got && r.got.includes(ck.contains); }
  else if (ck.servo !== undefined) { const e = elOf(ck.servo); r.got = e ? e.st.ang : NaN; r.pass = inr(r.got); }
  else if (ck.motor !== undefined) { const e = elOf(ck.motor); r.got = e ? e.w * 60 / (2 * Math.PI) : NaN; r.pass = inr(r.got); }
  else if (ck.led !== undefined) { const e = elOf(ck.led); r.got = e ? clamp(Math.pow(Math.max(e.iAvg, 0) / e.rated, .6), 0, 1) : NaN; r.pass = ck.on !== undefined ? (ck.on ? r.got > .1 : r.got <= .1) : inr(r.got); }
  else if (ck.pin !== undefined) { const v = pinV(sim, S, ck.pin); r.got = v; r.pass = ck.state === 'high' ? v > 1.8 : ck.state === 'low' ? v < 0.8 : false; }
  else if (ck.probe !== undefined) { const k = sim.probes.findIndex(p => p.c.name === ck.probe); const st = k >= 0 ? probeStats(sim, k, sim.t - (ck.window || sim.t)) : null; r.got = st ? st[ck.field || 'avg'] : NaN; r.pass = st ? inr(r.got) : false; }
  else if (ck.thd !== undefined) { try { const k = sim.probes.findIndex(p => p.c.name === ck.thd); if (k < 0) throw new Error('پراب نامعتبر'); const sp = spectrumFromSim(sim, k, sim.t - (ck.window || sim.t * .5), sim.t, { fund: ck.fund }); r.got = +sp.thdPct.toFixed(4); r.pass = inr(r.got); } catch (e) { r.got = String(e.message); } }
  else if (EXT_CHECKS.some(f => f(ck, r, { sim, S, model, inr }) === true)) { /* پردازش‌شده توسط افزونه */ }
  else if (ck.noise !== undefined) { try { const nz = noiseSweep(S, { fstart: ck.fstart || 1, fstop: ck.fstop || 1e8, ppd: 20, out: ck.noise }); r.got = nz.totalRms; r.pass = inr(r.got); } catch (e) { r.got = String(e.message); } }
  else if (ck.stepper !== undefined) { const e = elOf(ck.stepper); r.got = e ? e.steps : NaN; r.pass = inr(r.got); }
  else if (ck.tft !== undefined) { const e = elOf(ck.tft); let n = 0; if (e) { const b = e.st.buf; for (let i = 0; i < b.length; i++) if (b[i]) n++; } r.got = n; r.pass = n >= (ck.litMin || 1); }
  else if (ck.oled !== undefined) { const e = elOf(ck.oled); const lit = e ? e.st.buf.reduce((a, v) => a + v, 0) : 0; r.got = lit; r.pass = lit >= (ck.litMin || 1) && (ck.litMax === undefined || lit <= ck.litMax); }
  else if (ck.relay !== undefined) { const e = elOf(ck.relay); r.got = e ? e.eng : null; r.pass = !!e && e.eng === (ck.engaged !== false); }
  else if (ck.neopixel !== undefined) { const e = elOf(ck.neopixel); const px = e && e.st.px[ck.index | 0]; r.got = px ? px.map(Math.round) : null; r.pass = !!px && (ck.minSum === undefined || px[0] + px[1] + px[2] >= ck.minSum); }
  else if (ck.ac !== undefined) { try { const a = acSweep(S, { fstart: ck.f, fstop: ck.f, ppd: 1, out: ck.ac }); r.got = a.magDb[0]; r.pass = inr(r.got); } catch (e) { r.got = String(e.message); } }
  else r.got = 'نوع check ناشناخته';
  if (typeof r.got === 'number' && !isFinite(r.got)) r.got = null;
  return r;
}
function runProject(S, opt) {
  const o = Object.assign({ time: 1, dt: (S.meta && S.meta.sim && S.meta.sim.dt) || 'auto', integrator: (S.meta && S.meta.sim && S.meta.sim.integrator) || 'be', events: [], checks: [] }, opt || {});
  const autoDt = o.dt === 'auto'; if (autoDt) o.dt = 50e-6;
  const model = buildModel(S), errors = [];
  if (!model.hasGround) return { ok: false, errors: ['هیچ زمینی (GND) در مدار نیست'] };
  if (!model.N && !model.mcus.length) return { ok: false, errors: ['مدار قطعه‌ی قابل شبیه‌سازی ندارد'] };
  const sim = new Sim(model); sim.trap = o.integrator === 'trap'; sim.refresh(); if (autoDt) o.dt = Math.max(Math.min(o.dt, sim.autoDt), o.time / 4e6); sim.dt = o.dt; sim.recInt = Math.max(o.dt, o.time / 20000);
  for (const m of model.mcus) { m.log = ''; const e = m.compile(m.c.props.code || '', m.c.props.lang); if (e) errors.push(m.c.name + ': ' + e); else m.start(); }
  if (errors.length) return { ok: false, errors };
  const evs = o.events.slice().sort((a, b) => a.t - b.t), cks = o.checks.slice().sort((a, b) => a.t - b.t), results = []; let ei = 0, ci = 0, n = 0;
  const pump = () => { for (const m of model.mcus) if (m.out) { m.log += m.out; m.out = ''; } };
  sim.beginFrame();
  while (sim.t < o.time) {
    while (ei < evs.length && evs[ei].t <= sim.t) { applyEvent(S, evs[ei++], model); sim.refresh(); }
    while (ci < cks.length && sim.t >= cks[ci].t) { sim.endFrame(); pump(); results.push(evalCheck(sim, S, model, cks[ci++])); }
    if (!sim.step()) { errors.push(sim.error); break; }
    if ((++n & 63) === 0) { sim.endFrame(); sim.beginFrame(); pump(); }
  }
  sim.endFrame(); pump();
  while (ci < cks.length) results.push(evalCheck(sim, S, model, cks[ci++]));
  const rep = { ok: !errors.length, errors, time: sim.t, steps: sim.steps, nonConverged: sim.nonConv, nodes: {}, pins: {}, probes: {}, leds: {}, serial: {}, lcds: {}, servos: {}, motors: {}, relays: {}, warnings: [], checks: results };
  model.names.forEach((nm, i) => rep.nodes[nm] = +sim.x[i].toFixed(6));
  for (const c of S.comps) {
    if (c.type === 'PROBE') continue;
    DEFS[c.type].pins.forEach((p, i) => { const n2 = model.keyNode.get(pinKeyOf(c, i)); if (n2 === undefined || n2 === -3) return; if (MCU_TYPES.includes(c.type) && p.kind !== 'io') return; rep.pins[c.name + '.' + p.n] = +(n2 < 0 ? 0 : sim.V(n2)).toFixed(6); });
  }
  sim.probes.forEach((p, k) => { rep.probes[p.c.name] = probeStats(sim, k, sim.t - (o.statWindow || sim.t)); });
  if (o.waves) { rep.waves = {}; const tot = Math.min(sim.count, CAP), step = Math.max(1, Math.ceil(tot / o.waves)); sim.probes.forEach((p, k) => { const t = [], v = []; for (let j = tot - 1; j >= 0; j -= step) { const i = (sim.head - 1 - j + CAP * 2) % CAP; t.push(sim.ts[i]); v.push(sim.vs[k][i]); } rep.waves[p.c.name] = { t, v }; }); }
  for (const e of model.els) {
    if (e.k === 'D' && e.led) { const nm = e.c.name + (e.ch ? '.' + e.ch : ''); rep.leds[nm] = { current: e.iAvg, brightness: +clamp(Math.pow(Math.max(e.iAvg, 0) / e.rated, .6), 0, 1).toFixed(3) }; if (e.iAvg > e.rated * 2.5) rep.warnings.push(e.c.name + ': جریان LED بیش از ۲٫۵ برابر مقدار نامی'); }
    if (e.k === 'PER' && (e.kind === 'LCD' || e.kind === 'LCDI2C')) rep.lcds[e.c.name] = [e.st.text(0), e.st.text(1)];
    if (e.k === 'PER' && e.kind === 'SERVO') rep.servos[e.c.name] = +e.st.ang.toFixed(1);
    if (e.k === 'MOT') rep.motors[e.c.name] = { rpm: +(e.w * 60 / (2 * Math.PI)).toFixed(1), current: e.i };
    if (e.k === 'RLY') rep.relays[e.c.name] = { engaged: e.eng };
  }
  for (const m of model.mcus) { rep.serial[m.c.name] = m.log; if (m.err) rep.errors.push(m.c.name + ' runtime: ' + m.err); }
  for (const m of sim.notes.values()) rep.warnings.push(m);
  rep.compat = compatReport(S); for (const r of rep.compat) for (const f of r.findings) if (f.level !== 'info') rep.warnings.push('🔧 ' + r.ref + (f.line ? ' (خط ' + f.line + ')' : '') + ': ' + f.msg);
  if (sim.nonConv) rep.warnings.push('همگرایی ضعیف در ' + sim.nonConv + ' گام');
  rep.ok = !rep.errors.length; return rep;
}
function runTests(S, extra) {
  const tests = (S.meta && S.meta.tests) || [], out = [];
  for (const t of tests) {
    const mx = Math.max(0.01, ...(t.checks || []).map(c => c.t || 0), ...(t.events || []).map(e => e.t || 0));
    const fresh = normalizeProject(exportProject(S)); fresh.meta = S.meta;
    const rep = runProject(fresh, Object.assign({ time: t.time || mx + 0.005, events: t.events || [], checks: t.checks || [] }, extra || {}));
    out.push({ name: t.name || 'test', pass: rep.ok && rep.checks.length > 0 && rep.checks.every(c => c.pass), errors: rep.errors, checks: rep.checks.map(c => ({ t: c.t, pass: c.pass, got: c.got, expect: c.check })) });
  }
  return out;
}
let FORMAT_DOC = `VoltaLab JSON v2
{
  "format": "voltalab", "version": 2, "name": "...", "description": "...",
  "components": [ { "ref": "R1", "type": "R", "x": 16, "y": 10, "rot": 0, "props": { "value": "330" } } ],
  "wires":  [ { "from": [x,y], "to": [x,y] } ],            // سیم فیزیکی روی شبکه‌ی ۲۰px (اختیاری)
  "links":  [ ["R1.2", "LED1.A"] ],                         // اتصال با نام پایه (بدون مختصات) — اختیاری
  "nets":   [ { "name": "VCC", "pins": ["V1.+", "R1.1"] } ],  // نت‌لیست — اختیاری
  "sim":    { "dt": "auto", "integrator": "be" },
  "tests":  [ { "name": "...", "checks": [ { "t": 0.5, "v": "R1.2", "min": 1.8, "max": 2.2 } ], "events": [ { "t": 0.2, "set": { "ref": "S1", "prop": "closed", "value": true } } ] } ]
}
اگر x و y نباشد، چیدمان خودکار انجام می‌شود. پراب: { "type":"PROBE", "at":"R1.2" }.
کد برد: props.code و props.lang ("cpp" | "py" | "js").`;

