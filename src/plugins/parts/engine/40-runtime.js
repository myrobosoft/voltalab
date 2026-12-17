/* ---------------- D) المان‌های رفتاری ---------------- */
const nodeOfPin = (pn, name) => { const v = pn[name]; return v !== undefined ? v : pn[normPin(name)]; };
function mkBS(c, part, i, pinNode) {
  const sp = part.model.sources[i], cp = part.cmp.sources[i]; if (!cp) return null;
  const o = nodeOfPin(pinNode, sp.out[0]), r = sp.out[1] !== undefined ? nodeOfPin(pinNode, sp.out[1]) : -1, cnode = cp.names.map(n => nodeOfPin(pinNode, n)), ns = [o, r, ...cnode], n = ns.length;
  return { k: 'BS', c, part, kind: sp.type, o, r, ns, G: new Float64Array(n * n), cv: new Float64Array(n), names: cp.names, cnode, rout: sp.rout || 1e-3, min: sp.min, max: sp.max, fn: cp.fn, P: partNumProps(c, part), ctx: { P: null, S: {}, vv: {}, V(nm) { const v = this.vv[nm]; return v === undefined ? 0 : v; }, In() { return 0; }, Edge() { return 0; }, t: 0, dt: 0, temp: 27, vt: .02585, vdd: 5 } };
}
function mkCL(c, part, pinNode) {
  const lg = part.model.logic, cm = part.cmp.logic, S = {}; for (const k in lg.state) S[k] = Array.isArray(lg.state[k]) ? lg.state[k].slice() : lg.state[k];
  const outs = cm.outputs.map(o => ({ name: o.name, node: nodeOfPin(pinNode, o.name), fn: o.fn, analog: o.analog, rout: o.rout, hz: o.hz, tgt: 0, cur: undefined, pend: null, isHz: true }));
  return { k: 'CL', c, part, lg, cm, S, outs, pinNode, vddNode: lg.vdd ? nodeOfPin(pinNode, lg.vdd) : undefined, gndNode: lg.gnd ? nodeOfPin(pinNode, lg.gnd) : undefined, first: true, prevD: {}, P: partNumProps(c, part), ctx: { P: null, S, V() { return 0; }, In() { return 0; }, Edge() { return 0; }, t: 0, dt: 0, temp: 27, vt: .02585, vdd: 5 } };
}
function bsStamp(sim, e) {
  const x = sim.x, V = n => n >= 0 ? x[n] : 0, ctx = e.ctx, nc = e.cnode.length; ctx.P = e.P; ctx.t = sim.t; ctx.dt = sim.dt; ctx.temp = sim.temp; ctx.vt = sim.vt;
  const v0 = e.cnode.map(V); for (let j = 0; j < nc; j++) ctx.vv[e.names[j]] = v0[j];
  let F0 = e.fn(ctx); if (!isFinite(F0)) F0 = 0; let clamped = false;
  if (e.min !== undefined && F0 < e.min) { F0 = e.min; clamped = true; } if (e.max !== undefined && F0 > e.max) { F0 = e.max; clamped = true; }
  const Fj = new Array(nc).fill(0);
  if (!clamped) for (let j = 0; j < nc; j++) { const h = 1e-6 * (1 + Math.abs(v0[j])); ctx.vv[e.names[j]] = v0[j] + h; let F = e.fn(ctx); if (!isFinite(F)) F = F0; Fj[j] = (F - F0) / h; ctx.vv[e.names[j]] = v0[j]; }
  const n = e.ns.length, G = e.G, cv = e.cv; G.fill(0); let off = 0; for (let j = 0; j < nc; j++) off += Fj[j] * v0[j];
  if (e.kind === 'V') {
    const gr = 1 / e.rout; G[0] = gr; G[1] = -gr; for (let j = 0; j < nc; j++) G[2 + j] = -gr * Fj[j]; cv[0] = -gr * (F0 - off);
    G[n] = -G[0]; G[n + 1] = -G[1]; for (let j = 0; j < nc; j++) G[n + 2 + j] = -G[2 + j]; cv[1] = -cv[0];
  } else {
    for (let j = 0; j < nc; j++) { G[2 + j] = Fj[j]; G[n + 2 + j] = -Fj[j]; } cv[0] = F0 - off; cv[1] = -cv[0];
  }
  e.last = F0; sim.dev(e.ns, G, cv); return false;
}
function clStep(sim, e) {
  const V = n => (n === undefined || n < 0) ? 0 : sim.x[n], lg = e.lg, gv = lg.gnd ? V(e.gndNode) : 0, vddv = lg.vdd ? V(e.vddNode) - gv : lg.vddDefault, thr = gv + lg.threshold * Math.max(vddv, .1), ctx = e.ctx;
  ctx.P = e.P; ctx.S = e.S; ctx.t = sim.t; ctx.dt = sim.dt; ctx.temp = sim.temp; ctx.vt = sim.vt; ctx.vdd = vddv;
  ctx.V = nm => V(nodeOfPin(e.pinNode, nm)); ctx.In = nm => ctx.V(nm) > thr ? 1 : 0;
  ctx.Conn = nm => pinConn(e.pinNode, nm); ctx.Same = (a, b2) => { const na = nodeOfPin(e.pinNode, a), nb = nodeOfPin(e.pinNode, b2); return na !== undefined && na !== -2 && na === nb ? 1 : 0; };
  ctx.Edge = (nm, kind) => { const cur = ctx.In(nm), prev = e.prevD[nm] === undefined ? cur : e.prevD[nm]; return kind === 'rising' ? (prev === 0 && cur === 1 ? 1 : 0) : kind === 'falling' ? (prev === 1 && cur === 0 ? 1 : 0) : (prev !== cur ? 1 : 0); };
  const first = e.first; e.first = false;
  for (const h of e.cm.on) { const go = h.when === 'always' ? true : h.when === 'init' ? first : !!(h.wf && h.wf(ctx)); if (go) for (const f of h.fns) f(ctx); }
  for (const nm of Object.keys(e.pinNode)) if (nm === normPin(nm) || true) e.prevD[nm] = ctx.In(nm);
  const off = lg.vdd && vddv < .5;
  for (const o of e.outs) {
    const val = o.fn(ctx); o.isHz = off || !!(o.hz && o.hz(ctx));
    if (o.analog) { o.tgt = isFinite(val) ? val : 0; continue; }
    const want = val ? 1 : 0; if (o.cur === undefined) o.cur = want;
    if (lg.tpd > 0) { if (want !== o.cur) { if (!o.pend || o.pend.v !== want) o.pend = { v: want, t: sim.t + lg.tpd }; if (sim.t >= o.pend.t) { o.cur = want; o.pend = null; } } else o.pend = null; } else o.cur = want;
    o.tgt = gv + (o.cur ? Math.max(vddv, 0) : 0);
  }
}
function custCtx(e, sim, st) {
  const V = n => (n === undefined || n < 0) ? 0 : sim.x[n];
  return { P: partNumProps(e.c, e.part), S: st, V: nm => V(nodeOfPin(e.nodes, nm)), In: nm => V(nodeOfPin(e.nodes, nm)) > 2.5 ? 1 : 0, Conn: nm => pinConn(e.nodes, nm), Same: (a, b2) => { const na = nodeOfPin(e.nodes, a), nb = nodeOfPin(e.nodes, b2); return na !== undefined && na !== -2 && na === nb ? 1 : 0; }, Edge: () => 0, t: sim.t, dt: sim.dt, temp: sim.temp, vt: sim.vt, vdd: 5 };
}
function custState(e) { if (!e.st.cs) { const ic = e.part.cmp.i2c; e.st.cs = {}; for (const k in ic.state) e.st.cs[k] = Array.isArray(ic.state[k]) ? ic.state[k].slice() : ic.state[k]; e.st.raw = {}; } return e.st.cs; }
function custI2cRead(e, ptr, n, sim) {
  const ic = e.part.cmp.i2c, st = custState(e), ctx = custCtx(e, sim, st), out = [], rw = ic.rw || 1;
  for (let i = 0; i < n; i++) {
    const unit = ptr + Math.floor(i / rw), k = i % rw, rg = ic.regs.find(r => unit >= r.addr && unit < r.addr + Math.ceil(r.bytes / rw)); if (!rg) { out.push(0); continue; }
    let val = rg.vf ? rg.vf(ctx) : (rg.store ? st[rg.store] : 0); val = Math.round(isFinite(val) ? val : 0); let v = val >>> 0; if (rg.bytes < 4) v &= (1 << (8 * rg.bytes)) - 1;
    const idx = (unit - rg.addr) * rw + k, sh = rg.endian === 'little' ? idx * 8 : (rg.bytes - 1 - idx) * 8; out.push(sh < 0 ? 0 : (v >>> sh) & 255);
  }
  return out;
}
function custI2cWrite(e, ptr, bytes, sim) {
  const ic = e.part.cmp.i2c, st = custState(e), touched = new Set(), rw = ic.rw || 1;
  bytes.forEach((b, i) => { const unit = ptr + Math.floor(i / rw), k = i % rw, rg = ic.regs.find(r => unit >= r.addr && unit < r.addr + Math.ceil(r.bytes / rw)); if (rg && rg.writable) { e.st.raw[rg.addr * 256 + (unit - rg.addr) * rw + k] = b & 255; touched.add(rg); } });
  for (const rg of touched) {
    let v = 0; for (let k = 0; k < rg.bytes; k++) { const idx = rg.endian === 'little' ? rg.bytes - 1 - k : k; v = v * 256 + (e.st.raw[rg.addr * 256 + idx] || 0); }
    if (rg.signed && rg.bytes < 4 && v >= Math.pow(2, 8 * rg.bytes - 1)) v -= Math.pow(2, 8 * rg.bytes);
    if (rg.store) st[rg.store] = v; if (rg.onWrite.length) { const ctx = custCtx(e, sim, st); st.wr = v; for (const f of rg.onWrite) f(ctx); delete st.wr; }
  }
}

registerElement('RAT', {
  post(sim, e) {
    if (sim.t < 30 * sim.dt) return;
    for (const it of e.items) {
      const v = (it.an >= 0 ? sim.x[it.an] : 0) - (it.bn >= 0 ? sim.x[it.bn] : 0);
      if (v > it.hi || v < it.lo) sim.note(e.c.name + ':abs:' + it.label, '⚠ ' + e.c.name + ' (' + e.c.type + '): ولتاژ ' + it.label + ' = ' + v.toFixed(2) + ' V از حداکثر مطلق دیتاشیت (' + (isFinite(it.lo) ? it.lo + ' تا ' : 'حداکثر ') + it.hi + ' V) بیشتر است — قطعه آسیب می‌بیند' + (it.note ? ' — ' + it.note : ''));
      else if (v > it.max || v < it.min) sim.note(e.c.name + ':rec:' + it.label, 'ℹ ' + e.c.name + ' (' + e.c.type + '): ولتاژ ' + it.label + ' = ' + v.toFixed(2) + ' V خارج از محدوده‌ی کاری توصیه‌شده (' + (isFinite(it.min) ? it.min : '…') + ' تا ' + (isFinite(it.max) ? it.max : '…') + ' V)' + (it.note ? ' — ' + it.note : ''));
    }
  }
});
function pinConn(map, nm) { const f = map && map.__fl; return f && (f[nm] || f[normPin(nm)]) ? 0 : 1; }   // پایه‌ی بی‌اتصال؟ (map.__fl را قطعه‌ساز هنگام ساخت می‌گذارد)
function partDyn(sim, c) {
  const pn = sim.mod.ext && sim.mod.ext.partNodes && sim.mod.ext.partNodes.get(c.id); if (!pn) return null; const v = {};
  for (const nm of Object.keys(pn)) { const n = pn[nm]; v[nm] = n >= 0 ? sim.x[n] : 0; }
  const cl = sim.els.find(e => e.k === 'CL' && e.c === c), per = sim.els.find(e => e.k === 'PER' && e.c === c);
  return { v, S: cl ? cl.S : (per && per.st.cs) || null, P: partNumProps(c, DEFS[c.type].part) };
}

