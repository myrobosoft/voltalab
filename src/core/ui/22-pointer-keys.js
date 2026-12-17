/* ---------------- رویدادهای ماوس / لمس ---------------- */
const ptrs = new Map(); let pinch = null;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId); const { sx, sy } = evPos(e); ptrs.set(e.pointerId, { sx, sy });
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.sx - b.sx, a.sy - b.sy), z: ST.view.z, cx: (a.sx + b.sx) / 2, cy: (a.sy + b.sy) / 2, vx: ST.view.x, vy: ST.view.y }; ST.drag = null; ST.pan = null; return; }
  const w = toWorld(sx, sy), g = { x: snapG(w.x), y: snapG(w.y) };
  if (e.button === 1 || e.button === 2) { ST.pan = { sx, sy, vx: ST.view.x, vy: ST.view.y, right: e.button === 2, moved: false }; return; }
  if (ST.armed) { const c = addComp(ST.armed, g.x, g.y, ST.armedRot); ST.sel = { kind: 'c', id: c.id }; edited(true); renderInspector(); return; }
  const term = hitTerminal(w.x, w.y);
  if (ST.tool === 'wire' || (term && !ST.drag)) {
    const p = term ? { x: term.x, y: term.y } : g;
    if (!ST.wiring) ST.wiring = { a: p, cur: p, fresh: true, hv: true }; else commitWire(p);
    updHint(); ST.dirty = true; return;
  }
  const c = hitComp(w.x, w.y);
  if (c) {
    ST.sel = { kind: 'c', id: c.id }; renderInspector();
    if (c.type === 'BTN' && ST.state !== 'stopped') { c.pressed = true; ST.pressed = c; ST.dirty = true; return; }
    if (c.type === 'JOY') { const l = rotXY(w.x - c.x * G, w.y - c.y * G, (4 - c.rot) & 3), hit = joyHit(l[0], l[1]); if (hit === 'sw' && ST.state !== 'stopped') { c.pressed = true; ST.pressed = c; ST.dirty = true; return; } if (hit === 'pad') { ST.joy = c; joyMove(c, w); return; } }
    if ((c.type === 'KEYPAD' || c.type === 'ENC') && ST.state !== 'stopped') { const l = rotXY(w.x - c.x * G, w.y - c.y * G, (4 - c.rot) & 3), hit = c.type === 'KEYPAD' ? kpHit(l[0], l[1]) : encHit(l[0], l[1]);
      if (c.type === 'KEYPAD' && hit >= 0) { c.keysDown = c.keysDown || new Array(16).fill(false); c.keysDown[hit] = true; ST.pressed = c; ST.pressedKey = hit; ST.dirty = true; return; }
      if (c.type === 'ENC' && hit) { if (hit === 'sw') { c.pressed = true; ST.pressed = c; } else { (c.encQ = c.encQ || []).push(hit === 'L' ? -1 : 1); } ST.dirty = true; return; } }
    const att = []; DEFS[c.type].pins.forEach((_, i) => { const p = pinWorld(c, i); for (const wi of S.wires) for (const end of ['a', 'b']) if (wi[end].x === p.x && wi[end].y === p.y) att.push({ w: wi, end, i }); });
    ST.drag = { c, gx: g.x, gy: g.y, cx: c.x, cy: c.y, moved: false, att };
  } else {
    const wi = hitWire(w.x, w.y);
    if (wi) { ST.sel = { kind: 'w', id: wi.id }; renderInspector(); }
    else { ST.sel = null; renderInspector(); ST.pan = { sx, sy, vx: ST.view.x, vy: ST.view.y, moved: false }; }
  }
  ST.dirty = true;
});
cv.addEventListener('pointermove', e => {
  const { sx, sy } = evPos(e); const w = toWorld(sx, sy), g = { x: snapG(w.x), y: snapG(w.y) };
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { sx, sy });
  if (pinch && ptrs.size >= 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.sx - b.sx, a.sy - b.sy), z = clamp(pinch.z * d / pinch.d, .25, 3.5); const wx = (pinch.cx - pinch.vx) / pinch.z, wy = (pinch.cy - pinch.vy) / pinch.z; ST.view.z = z; ST.view.x = (a.sx + b.sx) / 2 - wx * z; ST.view.y = (a.sy + b.sy) / 2 - wy * z; ST.dirty = true; return; }
  ST.mouse = { x: w.x, y: w.y, gx: g.x, gy: g.y, inside: true }; $('#stCoord').textContent = g.x + ', ' + g.y; ST.dirty = true;
  if (ST.pan) { if (Math.abs(sx - ST.pan.sx) + Math.abs(sy - ST.pan.sy) > 3) ST.pan.moved = true; ST.view.x = ST.pan.vx + sx - ST.pan.sx; ST.view.y = ST.pan.vy + sy - ST.pan.sy; return; }
  if (ST.wiring) { const t = hitTerminal(w.x, w.y); ST.wiring.cur = t ? { x: t.x, y: t.y } : g; }
  if (ST.drag) {
    const d = ST.drag, dx = g.x - d.gx, dy = g.y - d.gy;
    if (dx || dy) { d.moved = true; d.c.x = d.cx + dx; d.c.y = d.cy + dy; for (const a of d.att) { const p = pinWorld(d.c, a.i); a.w[a.end] = { x: p.x, y: p.y }; } ST.juncDirty = true; }
  }
  showTip(sx, sy, w);
});
function endPtr(e) {
  ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
  if (ST.pressed) { ST.pressed.pressed = false; if (ST.pressed.keysDown && ST.pressedKey >= 0) ST.pressed.keysDown[ST.pressedKey] = false; ST.pressedKey = -1; ST.pressed = null; ST.dirty = true; }
  if (ST.pan) { const p = ST.pan; ST.pan = null; if (p.right && !p.moved) { if (ST.wiring) endWiring(); ST.armed = null; markArmed(); updHint(); } }
  if (ST.wiring && ST.wiring.fresh && e.type === 'pointerup') { const w = ST.wiring; if (w.cur.x !== w.a.x || w.cur.y !== w.a.y) { commitWire(w.cur); endWiring(); } else w.fresh = false; }
  if (ST.drag) {
    const d = ST.drag; ST.drag = null;
    if (d.moved) { fixDiagonals(); edited(true); } else if (d.c.type === 'SW' && e.type === 'pointerup') { d.c.props.closed = !d.c.props.closed; edited(false); renderInspector(); }
  }
}
cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('pointerleave', () => { ST.mouse.inside = false; $('#tip').style.display = 'none'; ST.dirty = true; });
cv.addEventListener('dblclick', () => { if (ST.wiring) endWiring(); });
cv.addEventListener('wheel', e => {
  e.preventDefault(); const { sx, sy } = evPos(e); zoomAt(sx, sy, Math.exp(-e.deltaY * .0016));
}, { passive: false });
function zoomAt(sx, sy, f) { const V = ST.view, z = clamp(V.z * f, .25, 3.5), wx = (sx - V.x) / V.z, wy = (sy - V.y) / V.z; V.z = z; V.x = sx - wx * z; V.y = sy - wy * z; ST.dirty = true; }
function fitView() {
  if (!S.comps.length && !S.wires.length) { ST.view = { x: 60, y: 40, z: 1 }; ST.dirty = true; return; }
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const c of S.comps) { const b = compBBox(c); x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0 - 30); x1 = Math.max(x1, b.x1 + 40); y1 = Math.max(y1, b.y1); }
  for (const w of S.wires) { x0 = Math.min(x0, w.a.x * G, w.b.x * G); x1 = Math.max(x1, w.a.x * G, w.b.x * G); y0 = Math.min(y0, w.a.y * G, w.b.y * G); y1 = Math.max(y1, w.a.y * G, w.b.y * G); }
  const pad = 40, z = clamp(Math.min((CW - pad * 2) / (x1 - x0), (CH - pad * 2) / (y1 - y0)), .3, 1.6);
  ST.view = { z, x: (CW - (x1 - x0) * z) / 2 - x0 * z, y: (CH - (y1 - y0) * z) / 2 - y0 * z }; ST.dirty = true;
}
function showTip(sx, sy, w) {
  const tip = $('#tip'); if (!ST.sim || ST.pan || ST.drag) { tip.style.display = 'none'; return; }
  let s = null; const t = hitTerminal(w.x, w.y);
  if (t) { const v = nodeVAt(K(t.x, t.y)); if (v != null) s = t.c.name + '.' + DEFS[t.c.type].pins[t.i].n + ' = ' + fmtEng(v, 'V'); }
  else { const wi = hitWire(w.x, w.y); if (wi) { const k = K(snapG(w.x), snapG(w.y)); let v = nodeVAt(K(wi.a.x, wi.a.y)); if (v != null) s = 'شبکه: ' + fmtEng(v, 'V'); } }
  if (!s) { const c = hitComp(w.x, w.y), el = c && ST.elOf.get(c.id); if (el && ST.sim) { const i = ST.sim.elemI(el); if (el.k !== 'V' || true) s = c.name + ': I = ' + fmtEng(i, 'A'); } }
  if (s) { tip.textContent = s; tip.style.display = 'block'; tip.style.left = Math.min(sx + 14, CW - 160) + 'px'; tip.style.top = (sy + 14) + 'px'; } else tip.style.display = 'none';
}
function updHint() {
  let s = 'انتخاب: کلیک • جابه‌جایی: کشیدن • سیم: از روی پایه بکشید یا W • چرخش: R • حذف: Delete';
  if (ST.armed) s = 'برای قراردادن کلیک کنید • R چرخش • راست‌کلیک یا Esc لغو'; else if (ST.wiring) s = 'برای ادامه کلیک کنید • Space جهت زانو • دابل‌کلیک/Esc پایان'; else if (ST.tool === 'wire') s = 'سیم‌کشی: روی نقطه‌ی شروع کلیک و سپس مقصد را کلیک کنید';
  $('#hint').textContent = s;
}
window.addEventListener('keydown', e => {
  const tag = (e.target.tagName || '').toLowerCase(); if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); undo(e.shiftKey ? 1 : -1); }
  else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); undo(1); }
  else if ((e.ctrlKey || e.metaKey) && k === 'd') { e.preventDefault(); dupSel(); }
  else if (k === 'delete' || k === 'backspace') { e.preventDefault(); deleteSel(); }
  else if (k === 'escape') { if (ST.wiring) endWiring(); ST.armed = null; setTool('select'); markArmed(); updHint(); ST.dirty = true; }
  else if (k === 'r') { rotateSel(); }
  else if (k === 'w') setTool('wire'); else if (k === 'v') setTool('select');
  else if (k === ' ') { e.preventDefault(); if (ST.wiring) { ST.wiring.hv = !ST.wiring.hv; ST.dirty = true; } else toggleRun(); }
});
function setTool(t) { ST.tool = t; $('#tSel').setAttribute('aria-pressed', t === 'select'); $('#tWire').setAttribute('aria-pressed', t === 'wire'); if (t === 'wire') { ST.armed = null; markArmed(); } if (t !== 'wire') ST.wiring = null; cv.style.cursor = t === 'wire' ? 'crosshair' : 'default'; updHint(); ST.dirty = true; }
cv.addEventListener('dragover', e => { e.preventDefault(); const { sx, sy } = evPos(e), w = toWorld(sx, sy); ST.mouse = { x: w.x, y: w.y, gx: snapG(w.x), gy: snapG(w.y), inside: true }; });
cv.addEventListener('drop', e => { e.preventDefault(); const t = e.dataTransfer.getData('text/plain'); if (!DEFS[t]) return; const { sx, sy } = evPos(e), w = toWorld(sx, sy); const c = addComp(t, snapG(w.x), snapG(w.y), 0); ST.sel = { kind: 'c', id: c.id }; edited(true); renderInspector(); });
