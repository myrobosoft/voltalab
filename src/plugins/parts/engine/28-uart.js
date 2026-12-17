/* ---------------- model.uart — دستگاه سریال (GPS/NMEA ، ماژول AT ، حسگر CO2 …) ---------------- */
function uartFmt(v, f) {
  if (!isFinite(v)) v = 0; if (!f) return Number.isInteger(v) ? String(v) : String(+v.toFixed(6));
  if (/^\d+$/.test(f)) return v.toFixed(+f); const pd = /^(\d+),(\d+)$/.exec(f); if (pd) return Math.abs(v).toFixed(+pd[1]).padStart(+pd[2], '0'); const m = /^x(\d*)$/i.exec(f); if (m) return (Math.round(v) >>> 0).toString(16).toUpperCase().padStart(+m[1] || 0, '0'); if (f === 'c') return String.fromCharCode(Math.round(v) & 255); return String(v);
}
function uartTemplate(src, opt, E, path) {
  const str = String(src), parts = [], re = /\{([^{}]+)\}/g; let last = 0, m;
  while ((m = re.exec(str))) {
    if (m.index > last) parts.push(str.slice(last, m.index)); const raw = m[1].trim(); last = re.lastIndex;
    if (raw === 'cs') { parts.push({ cs: true }); continue; }
    const bar = raw.lastIndexOf('|'), ex = bar >= 0 ? raw.slice(0, bar) : raw, r = exprCompile(ex, opt); if (!r.ok) { E(path, r.error + '  ← «' + raw + '»'); continue; } parts.push({ fn: r.fn, fm: bar >= 0 ? raw.slice(bar + 1).trim() : '' });
  }
  if (last < str.length) parts.push(str.slice(last));
  return ctx => { let out = ''; for (const p of parts) { if (typeof p === 'string') out += p; else if (p.cs) { let x = 0; for (let i = out.indexOf('$') + 1; i < out.length && out[i] !== '*'; i++) x ^= out.charCodeAt(i); out += x.toString(16).toUpperCase().padStart(2, '0'); } else out += uartFmt(p.fn(ctx), p.fm); } return out; };
}
function uartBytesFn(arr, opt, E, path) {
  const fns = arr.map((b, i) => { if (typeof b === 'number') return () => b & 255; const r = exprCompile(String(b), opt); if (!r.ok) { E(path + '[' + i + ']', r.error); return () => 0; } return c => Math.round(r.fn(c)) & 255; });
  return ctx => fns.map(f => String.fromCharCode(f(ctx))).join('');
}
function uartCtx(sim, e) {
  const V = n => (n === undefined || n < 0) ? 0 : sim.x[n];
  return { P: partNumProps(e.c, e.part), S: e.S, V: nm => V(nodeOfPin(e.nodes, nm)), In: nm => V(nodeOfPin(e.nodes, nm)) > 1.5 ? 1 : 0, Conn: nm => pinConn(e.nodes, nm), Same: (a, b2) => { const na = nodeOfPin(e.nodes, a), nb = nodeOfPin(e.nodes, b2); return na !== undefined && na !== -2 && na === nb ? 1 : 0; }, Edge: () => 0, t: sim.t, dt: sim.dt, temp: sim.temp, vt: sim.vt, vdd: 5 };
}
function mkUART(c, part, pinNode) {
  const cm = part.cmp.uart, S = {}; for (const k in cm.state) S[k] = Array.isArray(cm.state[k]) ? cm.state[k].slice() : cm.state[k];
  return { k: 'UARTD', c, part, cm, S, nodes: pinNode, rxN: cm.rx ? nodeOfPin(pinNode, cm.rx) : -2, txN: cm.tx ? nodeOfPin(pinNode, cm.tx) : -2, vddN: cm.vdd ? nodeOfPin(pinNode, cm.vdd) : undefined, baud: cm.baud, buf: '', busy: 0, next: cm.emit.map(em => em.after) };
}
registerElement('UARTD', {
  post(sim, e) {
    if (!e.cm.emit.length || sim.t < 5 * sim.dt || (e.vddN !== undefined && !(sim.V(e.vddN) > 1))) return; let ctx = null;
    e.cm.emit.forEach((em, i) => { if (sim.t >= e.next[i]) { ctx = ctx || uartCtx(sim, e); sim.uartDevSend(e, em.text(ctx)); e.next[i] = sim.t + Math.max(em.every(ctx), 20 / e.baud); } });
  },
  rx(sim, e, ch) {
    if (e.vddN !== undefined && !(sim.V(e.vddN) > 1)) return; e.buf = (e.buf + ch).slice(-256); const ctx = uartCtx(sim, e);
    for (const h of e.cm.on) if (h.test(e.buf)) { for (const f of h.fns) f(ctx); if (h.reply) sim.uartDevSend(e, h.reply(ctx)); if (h.clear) e.buf = ''; break; }
  }
});
