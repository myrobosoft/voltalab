/* =====================================================================
   پروژه: وارد/خارج‌کردن JSON، چیدمان و مسیریابی خودکار، اجرای بدون رابط، تست
   ===================================================================== */
function newCircuit() { return { comps: [], wires: [], nextId: 1, links: [], meta: { name: '', description: '', sim: {}, scope: {}, tests: [] } }; }
function autoName(S, type) {
  const pre = DEFS[type].prefix; let mx = 0;
  for (const c of S.comps) { const m = c.name && c.name.match(new RegExp('^' + pre + '(\\d+)$')); if (m) mx = Math.max(mx, +m[1]); }
  return type === 'GND' ? 'GND' + (S.comps.filter(c => c.type === 'GND').length + 1) : pre + (mx + 1);
}
function bboxGrid(c) {
  const bb = DEFS[c.type].bb; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of [[bb[0], bb[1]], [bb[2], bb[1]], [bb[0], bb[3]], [bb[2], bb[3]]]) { const r = rotXY(x, y, c.rot); x0 = Math.min(x0, c.x + r[0]); x1 = Math.max(x1, c.x + r[0]); y0 = Math.min(y0, c.y + r[1]); y1 = Math.max(y1, c.y + r[1]); }
  return { x0, y0, x1, y1 };
}
function exportProject(S) {
  const m = S.meta || {};
  return filterHook('project.export', {
    format: 'voltalab', version: 2, name: m.name || '', description: m.description || '',
    components: S.comps.map(c => ({ ref: c.name, type: c.type, x: c.x, y: c.y, rot: c.rot, props: JSON.parse(JSON.stringify(c.props)) })),
    wires: S.wires.map(w => ({ from: [w.a.x, w.a.y], to: [w.b.x, w.b.y] })),
    links: (S.links || []).map(l => [l[0], l[1]]),
    sim: m.sim || {}, scope: m.scope || {}, tests: m.tests || [], network: m.network || undefined, ui: m.ui || undefined
  }, S);
}
function autoPlace(S, list) {
  const order = { mcu: 0, src: 1, passive: 2, semi: 3, logic: 4, load: 5, periph: 6, ctl: 7, tool: 8 };
  list = list.slice().sort((a, b) => (order[DEFS[a.type].group] || 9) - (order[DEFS[b.type].group] || 9));
  let my = 14, x0 = 8, maxX = 0;
  for (const c of S.comps) if (c.x !== undefined) { const b = bboxGrid(c); maxX = Math.max(maxX, b.x1); }
  for (const c of list.filter(c => DEFS[c.type].group === 'mcu')) { c.x = 12 + (maxX ? maxX : 0); c.y = my; c.rot = c.rot || 0; my += 22; }
  const mcus = S.comps.filter(c => c.x !== undefined && DEFS[c.type].group === 'mcu');
  x0 = mcus.length ? Math.max(...mcus.map(c => bboxGrid(c).x1)) + 8 : 8; let x = x0, y = 6, rowH = 7;
  for (const c of list.filter(c => DEFS[c.type].group !== 'mcu' && c.type !== 'PROBE')) {
    const b = DEFS[c.type].bb, w = Math.ceil(b[2] - b[0]) + 5, h = Math.ceil(b[3] - b[1]) + 3;
    if (x + w > x0 + 46) { x = x0; y += rowH + 2; rowH = 7; }
    c.x = Math.round(x - b[0] + 1); c.y = Math.round(y - b[1] + 1); c.rot = c.rot || 0; x += w; rowH = Math.max(rowH, h);
  }
}
function normalizeProject(o) {
  if (typeof o === 'string') o = JSON.parse(o);
  if (!o || typeof o !== 'object') throw new Error('JSON پروژه نامعتبر است');
  o = filterHook('project.import', o);
  const S = newCircuit(); S.meta = { name: o.name || '', description: o.description || '', sim: o.sim || {}, scope: o.scope || {}, tests: o.tests || [], network: o.network || undefined, ui: o.ui || undefined };
  const list = o.components || o.comps || [], unplaced = [], seen = new Set(), probeAt = [];
  for (const c of list) {
    if (!DEFS[c.type]) throw new Error('نوع قطعه نامعتبر: «' + c.type + '» — فهرست نوع‌ها: VoltaLab.catalog()');
    const name = c.ref || c.name || null; if (name && seen.has(name)) throw new Error('نام (ref) تکراری: ' + name);
    const comp = { id: S.nextId++, type: c.type, x: c.x, y: c.y, rot: (c.rot | 0) & 3, name: name || autoName(S, c.type), props: Object.assign(defaultProps(c.type), c.props || {}) };
    if (c.value !== undefined && DEFS[c.type].props.some(p => p.key === 'value')) comp.props.value = c.value;
    if (c.code !== undefined) comp.props.code = c.code; if (c.lang !== undefined) comp.props.lang = c.lang;
    seen.add(comp.name); S.comps.push(comp);
    if (typeof comp.x !== 'number' || typeof comp.y !== 'number') { comp.x = undefined; comp.y = undefined; unplaced.push(comp); } else { comp.x = Math.round(comp.x); comp.y = Math.round(comp.y); }
    if (c.type === 'PROBE' && c.at) probeAt.push([comp, c.at]);
  }
  if (unplaced.length) autoPlace(S, unplaced);
  for (const [pc, ref] of probeAt) { const r = resolvePin(S, ref); if (!r) throw new Error('موقعیت پراب نامعتبر: ' + ref); const p = pinWorld(r.c, r.i); pc.x = p.x; pc.y = p.y; }
  for (const c of S.comps) if (typeof c.x !== 'number') { c.x = 10; c.y = 10; }
  for (const w of o.wires || []) {
    if (w.a && w.b) S.wires.push({ id: S.nextId++, a: { x: w.a.x | 0, y: w.a.y | 0 }, b: { x: w.b.x | 0, y: w.b.y | 0 } });
    else if (Array.isArray(w.from) && Array.isArray(w.to)) S.wires.push({ id: S.nextId++, a: { x: w.from[0] | 0, y: w.from[1] | 0 }, b: { x: w.to[0] | 0, y: w.to[1] | 0 } });
    else if (typeof w.from === 'string' && typeof w.to === 'string') S.links.push([w.from, w.to]);
  }
  const addLink = (a, b) => { if (!resolvePin(S, a)) throw new Error('پایه‌ی نامعتبر در پیوند: ' + a); if (!resolvePin(S, b)) throw new Error('پایه‌ی نامعتبر در پیوند: ' + b); S.links.push([a, b]); };
  for (const l of o.links || []) { if (Array.isArray(l)) addLink(l[0], l[1]); else addLink(l.a || l.from, l.b || l.to); }
  for (const n of o.nets || []) { const pins = n.pins || []; for (let i = 1; i < pins.length; i++) addLink(pins[0], pins[i]); }
  for (const [pc, ref] of probeAt) S.links = S.links.filter(l => !(l[0].startsWith(pc.name + '.') && l[1] === ref));
  for (const l of S.links) { const a = resolvePin(S, l[0]), b = resolvePin(S, l[1]); l.a = a; l.b = b; }
  for (const l of S.links) { delete l.a; delete l.b; }
  return S;
}
