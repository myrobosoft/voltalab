/* ---------------- F) تست قطعه ---------------- */
function testPart(raw, opts) {
  opts = opts || {}; const reg = registerPart(raw); if (!reg.ok) return { ok: false, validation: reg, tests: [] };
  const part = PARTS.get(reg.type).part, out = [];
  if (!part.tests.length) return { ok: true, validation: reg, tests: [], note: 'قطعه تستی ندارد؛ کلید "tests" را اضافه کنید' };
  for (const t of part.tests) {
    const name = String((t && t.name) || 'test'); const res = { name, pass: false, errors: [], checks: [] };
    try {
      const B = makeBuilder(), U = B.add(part.type, 24, 12, 0, (t && t.props) || {}), G = B.add('GND', 0, 34); let gi = 0;
      part.pins.filter(p => p.kind === 'gnd' && !p.hidden).forEach(p => B.L(U.name + '.' + p.n, G.name + '.GND'));
      ((t && t.ground) || []).forEach(pn => { if (!part.pins.some(p => p.n === pn)) throw new Error('ground: پایه‌ی «' + pn + '» وجود ندارد'); B.L(U.name + '.' + pn, G.name + '.GND'); });
      for (const [pin, spec] of Object.entries((t && t.drive) || {})) {
        if (!part.pins.some(p => p.n === pin)) throw new Error('drive: پایه‌ی «' + pin + '» وجود ندارد');
        const wv = spec && typeof spec === 'object'; const s = wv ? B.add('ACV', 4, 4 + (gi++) * 6, 0, { wave: spec.wave || 'sine', amp: String(spec.amp !== undefined ? spec.amp : 5), freq: String(spec.freq || 1000), offset: String(spec.offset || 0), duty: String(spec.duty || 50) }) : B.add('V', 4, 4 + (gi++) * 6, 0, { value: String(spec) });
        B.L(s.name + '.+', U.name + '.' + pin); B.L(s.name + '.−', G.name + '.GND');
      }
      for (const [pin, val] of Object.entries((t && t.loads) || {})) { if (!part.pins.some(p => p.n === pin)) throw new Error('loads: پایه‌ی «' + pin + '» وجود ندارد'); const r = B.add('R', 44, 4 + (gi++) * 6, 0, { value: String(val) }); B.L(r.name + '.1', U.name + '.' + pin); B.L(r.name + '.2', G.name + '.GND'); }
      { const tied = new Set([...Object.keys((t && t.drive) || {}), ...Object.keys((t && t.loads) || {}), ...((t && t.ground) || [])]); for (const ck of (t && t.checks) || []) { const pn = ck.pin !== undefined ? ck.pin : (typeof ck.v === 'string' && !/[.~]/.test(ck.v) ? ck.v : null); if (pn && !tied.has(pn) && part.pins.some(q => q.n === pn && q.kind !== 'gnd')) { tied.add(pn); const r = B.add('R', 44, 4 + (gi++) * 6, 0, { value: '1e9' }); B.L(r.name + '.1', U.name + '.' + pn); B.L(r.name + '.2', G.name + '.GND'); } } }   // پایه‌های اندازه‌گیری‌شده‌ی بی‌اتصال: بار 1GΩ تا گره داشته باشند
      const tmax = (t && t.time) || 0.01, checks = ((t && t.checks) || []).map(ck => {
        const c = Object.assign({}, ck); if (c.t === undefined) c.t = tmax * .95;
        if (typeof c.v === 'string' && !c.v.includes('.') && !c.v.includes('~')) c.v = U.name + '.' + c.v;
        if (c.approx !== undefined) { const tol = c.tol !== undefined ? c.tol : Math.max(Math.abs(c.approx) * .02, .02); c.min = c.approx - tol; c.max = c.approx + tol; }
        if (typeof c.serial === 'string' && c.contains === undefined) { c.contains = c.serial; c.serial = U.name; }
        if (c.pin !== undefined && c.v === undefined) { c.v = U.name + '.' + c.pin; delete c.pin; }
        if (c.led !== undefined && c.led === true) { c.led = U.name; }
        if (c.state !== undefined) { c.partstate = U.name; c.var = c.state; delete c.state; }
        return c;
      });
      const rep = runProject(B.S, { time: tmax, checks, events: (t && t.events) || [] });
      res.errors = rep.errors || []; res.checks = rep.checks.map(c => ({ t: c.t, pass: c.pass, got: c.got, expect: c.check })); res.pass = rep.ok && rep.checks.length > 0 && rep.checks.every(c => c.pass);
    } catch (e) { res.errors.push(e.message); }
    out.push(res);
  }
  return { ok: out.every(x => x.pass), validation: reg, tests: out };
}
