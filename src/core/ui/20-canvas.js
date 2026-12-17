/* ---------------- بوم ---------------- */
const cv = $('#cv'), cx = cv.getContext('2d'); let CW = 0, CH = 0, DPR = 1;
function resizeCanvas() { const r = cv.parentElement.getBoundingClientRect(); DPR = window.devicePixelRatio || 1; CW = r.width; CH = r.height; cv.width = Math.max(1, r.width * DPR); cv.height = Math.max(1, r.height * DPR); ST.dirty = true; }
new ResizeObserver(resizeCanvas).observe($('#canvasWrap'));
const toWorld = (sx, sy) => ({ x: (sx - ST.view.x) / ST.view.z, y: (sy - ST.view.y) / ST.view.z });
function evPos(e) { const r = cv.getBoundingClientRect(); return { sx: e.clientX - r.left, sy: e.clientY - r.top }; }
function computeJunctions() {
  const m = new Map(); const inc = (k, n) => m.set(k, (m.get(k) || 0) + n);
  for (const c of S.comps) { if (c.type === 'PROBE') continue; DEFS[c.type].pins.forEach((_, i) => { const p = pinWorld(c, i); inc(K(p.x, p.y), 1); }); }
  const att = new Set(m.keys()); for (const w of S.wires) { const ks = wireKeys(w); att.add(ks[0]); att.add(ks[ks.length - 1]); }
  for (const w of S.wires) { const ks = wireKeys(w); if (ks.length === 2 && w.a.x !== w.b.x && w.a.y !== w.b.y) { inc(ks[0], 1); inc(ks[1], 1); continue; } ks.forEach((k, i) => { const end = i === 0 || i === ks.length - 1; if (end || att.has(k)) inc(k, end ? 1 : 2); }); }
  ST.junc = []; for (const [k, n] of m) if (n >= 3) { const [x, y] = k.split(',').map(Number); ST.junc.push([x, y]); }
  const hv = new Map(); for (const w of S.wires) { if (w.a.x !== w.b.x && w.a.y !== w.b.y) continue; const ks = wireKeys(w), o = w.a.x === w.b.x ? 2 : 1; for (let i = 1; i < ks.length - 1; i++) if (!att.has(ks[i])) hv.set(ks[i], (hv.get(ks[i]) || 0) | o); }
  ST.cross = []; for (const [k, v] of hv) if (v === 3) { const [x, y] = k.split(',').map(Number); ST.cross.push([x, y]); } ST.juncDirty = false;
}
function nodeVAt(key) {
  const sim = ST.sim; if (!sim) return null; const n = sim.mod.keyNode.get(key); if (n === undefined || n === -3) return null; return n === -1 ? 0 : sim.V(n);
}
function draw() {
  const g = cx; g.setTransform(DPR, 0, 0, DPR, 0, 0); g.direction = 'ltr'; g.fillStyle = COL.canvas; g.fillRect(0, 0, CW, CH);
  const V = ST.view, z = V.z; g.save(); g.translate(V.x, V.y); g.scale(z, z);
  const x0 = Math.floor(-V.x / z / G) - 1, x1 = Math.ceil((CW - V.x) / z / G) + 1, y0 = Math.floor(-V.y / z / G) - 1, y1 = Math.ceil((CH - V.y) / z / G) + 1;
  if (z >= .45) { g.fillStyle = COL.grid; const s = z > 1.2 ? 1.6 : 1.3; for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) g.fillRect(i * G - s / 2, j * G - s / 2, s, s); }
  if (ST.juncDirty) computeJunctions();
  let vmax = 1; if (ST.heat && ST.sim) for (let i = 0; i < ST.sim.N; i++) vmax = Math.max(vmax, Math.abs(ST.sim.x[i]));
  for (const w of S.wires) {
    const sel = ST.sel && ST.sel.kind === 'w' && ST.sel.id === w.id; let col = COL.wire;
    if (ST.heat && ST.sim) { const v = nodeVAt(K(w.a.x, w.a.y)); if (v != null) col = v >= 0 ? mixc(COL.wire, COL.hot, Math.min(1, v / vmax)) : mixc(COL.wire, COL.sel, Math.min(1, -v / vmax)); }
    st(g, sel ? COL.accent : col, sel ? 3.4 : 2.4); ln(g, w.a.x * G, w.a.y * G, w.b.x * G, w.b.y * G);
  }
  if (S.links && S.links.length) { g.save(); g.setLineDash([4, 5]); g.lineWidth = 1.6; g.strokeStyle = COL.accent; g.globalAlpha = .85; for (const l of S.links) { const a = resolvePin(S, l[0]), b = resolvePin(S, l[1]); if (!a || !b) continue; const pa = pinWorld(a.c, a.i), pb = pinWorld(b.c, b.i); ln(g, pa.x * G, pa.y * G, pb.x * G, pb.y * G); } g.restore(); }
  g.fillStyle = COL.wire; for (const [x, y] of ST.junc) { g.beginPath(); g.arc(x * G, y * G, 3.8, 0, 7); g.fill(); }
  for (const [x, y] of ST.cross || []) { const px = x * G, py = y * G; g.save(); g.strokeStyle = COL.canvas; g.lineWidth = 4.5; g.beginPath(); g.moveTo(px - 7, py); g.lineTo(px + 7, py); g.stroke(); g.strokeStyle = COL.wire; g.lineWidth = 2; g.beginPath(); g.moveTo(px, py - 8); g.lineTo(px, py + 8); g.stroke(); g.beginPath(); g.arc(px, py, 6.5, Math.PI, 0); g.stroke(); g.restore(); }
  for (const c of S.comps) drawComp(g, c);
  const sc = selComp(); if (sc) { const b = compBBox(sc); g.strokeStyle = COL.accent; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.strokeRect(b.x0 - 5, b.y0 - 5, b.x1 - b.x0 + 10, b.y1 - b.y0 + 10); g.setLineDash([]); }
  if (ST.armed && ST.mouse.inside) { drawComp(g, { id: -1, type: ST.armed, x: ST.mouse.gx, y: ST.mouse.gy, rot: ST.armedRot, name: DEFS[ST.armed].prefix, props: defaultProps(ST.armed) }, .6); }
  if (ST.wiring) {
    const w = ST.wiring, a = w.a, b = w.cur; g.strokeStyle = COL.accent; g.lineWidth = 2.2; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(a.x * G, a.y * G);
    if (a.x !== b.x && a.y !== b.y) { const m = w.hv ? { x: b.x, y: a.y } : { x: a.x, y: b.y }; g.lineTo(m.x * G, m.y * G); }
    g.lineTo(b.x * G, b.y * G); g.stroke(); g.setLineDash([]); g.fillStyle = COL.accent; g.beginPath(); g.arc(a.x * G, a.y * G, 4, 0, 7); g.fill();
  }
  if ((ST.tool === 'wire' || ST.wiring) && ST.mouse.inside) { g.fillStyle = COL.accent; g.beginPath(); g.arc(ST.mouse.gx * G, ST.mouse.gy * G, 4, 0, 7); g.fill(); }
  g.restore(); ST.dirty = false;
}

/* ---------------- تشخیص برخورد ---------------- */
function hitTerminal(wx, wy) {
  const r = 9 / ST.view.z; let best = null, bd = r;
  for (const c of S.comps) { const def = DEFS[c.type]; for (let i = 0; i < def.pins.length; i++) { const p = pinWorld(c, i), d = Math.hypot(p.x * G - wx, p.y * G - wy); if (d < bd) { bd = d; best = { c, i, x: p.x, y: p.y }; } } }
  return best;
}
function hitComp(wx, wy) {
  for (let k = S.comps.length - 1; k >= 0; k--) {
    const c = S.comps[k], bb = DEFS[c.type].bb, l = rotXY(wx - c.x * G, wy - c.y * G, (4 - c.rot) & 3), m = 4;
    if (l[0] >= bb[0] * G - m && l[0] <= bb[2] * G + m && l[1] >= bb[1] * G - m && l[1] <= bb[3] * G + m) return c;
  }
  return null;
}
function hitWire(wx, wy) {
  const r = 6 / ST.view.z;
  for (let k = S.wires.length - 1; k >= 0; k--) {
    const w = S.wires[k], ax = w.a.x * G, ay = w.a.y * G, bx = w.b.x * G, by = w.b.y * G, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    let t = l2 ? ((wx - ax) * dx + (wy - ay) * dy) / l2 : 0; t = clamp(t, 0, 1);
    if (Math.hypot(wx - (ax + t * dx), wy - (ay + t * dy)) < r) return w;
  }
  return null;
}
function hasConnectionAt(g) {
  const key = K(g.x, g.y);
  for (const c of S.comps) { if (c.type === 'PROBE') continue; for (let i = 0; i < DEFS[c.type].pins.length; i++) { const p = pinWorld(c, i); if (p.x === g.x && p.y === g.y) return true; } }
  for (const w of S.wires) if (wireKeys(w).includes(key)) return true; return false;
}
