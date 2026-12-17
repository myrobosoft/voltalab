/* ---------------- ویرایش و تاریخچه ---------------- */
const serial = () => { try { syncSettings(); } catch (e) { } return JSON.stringify(exportProject(S)); };
function loadJSON(txt) { return normalizeProject(txt); }
/* ---------- تنظیمات همراه مدار: سرعت شبیه‌سازی ، گام ، انتگرال‌گیر ، دما ، اسکوپ ، تب ---------- */
function nearestOption(sel, val) { if (!sel) return; let best = null, bd = 1e99; for (const o of sel.options) { const v = +o.value; if (o.value === 'auto' || !isFinite(v) || v <= 0) continue; const d = Math.abs(Math.log(v / val)); if (d < bd) { bd = d; best = o.value; } } if (best !== null) sel.value = best; }
function autoSpeed(t) { return t <= 20e-6 ? .01 : t <= 200e-6 ? .1 : t <= .2 ? 1 : 10; }
function syncSettings() {
  if (!S) return; S.meta = S.meta || { sim: {} }; const g = id => document.getElementById(id); if (!g('selSpeed')) return;
  const tv = parseFloat(g('inTemp').value);
  S.meta.sim = Object.assign({}, S.meta.sim, { dt: ST.dtMode === 'auto' ? 'auto' : ST.dtFixed, integrator: g('selInt').value, temp: isFinite(tv) ? tv : 27, speed: ST.speed === Infinity ? 'max' : ST.speed });
  S.meta.scope = Object.assign({}, S.meta.scope, { t: +g('scT').value, v: g('scV').value === 'auto' ? 'auto' : +g('scV').value, trig: g('scTrig').value, level: g('scLvl').value });
  S.meta.ui = Object.assign({}, S.meta.ui, { tab: ST.tab });
}
function applySettings(meta) {
  const g = id => document.getElementById(id); if (!g('selSpeed')) return; const sm = (meta && meta.sim) || {}, sc = (meta && meta.scope) || {}, ui = (meta && meta.ui) || {};
  ST.speed = (sm.speed === 'max' || sm.speed === Infinity) ? Infinity : (+sm.speed > 0 ? +sm.speed : 1); if (ST.speed === Infinity) g('selSpeed').value = 'Infinity'; else nearestOption(g('selSpeed'), ST.speed);
  if (sm.dt === undefined || sm.dt === 'auto' || !(+sm.dt > 0)) { ST.dtMode = 'auto'; g('selDt').value = 'auto'; } else { ST.dtMode = 'fix'; ST.dtFixed = +sm.dt; nearestOption(g('selDt'), +sm.dt); ST.dtFixed = +g('selDt').value; }
  g('selInt').value = sm.integrator === 'trap' ? 'trap' : 'be'; g('inTemp').value = sm.temp !== undefined ? sm.temp : 27; ST.dtScale = 1;
  nearestOption(g('scT'), +sc.t > 0 ? +sc.t : 1e-3); if (sc.v === 'auto') g('scV').value = 'auto'; else nearestOption(g('scV'), +sc.v > 0 ? +sc.v : 2); g('scTrig').value = ['off', 'rise', 'fall'].includes(sc.trig) ? sc.trig : 'off'; g('scLvl').value = sc.level === undefined ? '' : sc.level; ST.hold = false;
  if (ui.tab && ui.tab !== ST.tab && document.getElementById('p-' + ui.tab)) { ST.silentTab = true; try { showTab(ui.tab); } finally { ST.silentTab = false; } }
}
function exampleCircuit(ex) { return exampleProject(ex); }
function setCircuit(n) { stopSim(true); S = n; { const el = document.getElementById('inTemp'); if (el) el.value = (S.meta && S.meta.sim && S.meta.sim.temp !== undefined) ? S.meta.sim.temp : 27; } applySettings(S.meta); ST.sel = null; ST.wiring = null; ST.juncDirty = true; ST.dirty = true; refreshMcuList(); renderInspector(); }
function snapshot() { const j = serial(); if (ST.hist[ST.hi] === j) return; ST.hist = ST.hist.slice(0, ST.hi + 1); ST.hist.push(j); if (ST.hist.length > 120) ST.hist.shift(); ST.hi = ST.hist.length - 1; updUndo(); }
function updUndo() { $('#bUndo').disabled = ST.hi <= 0; $('#bRedo').disabled = ST.hi >= ST.hist.length - 1; }
function undo(d) { const i = ST.hi + d; if (i < 0 || i >= ST.hist.length) return; ST.hi = i; setCircuit(loadJSON(ST.hist[i])); updUndo(); saveLocal(); }
let saveT = 0; function saveLocal() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem('voltalab.v1', serial()); } catch (e) { } }, 400); }
function edited(topo = true) { if (topo && ST.sim) { stopSim(true); toast('مدار تغییر کرد — شبیه‌سازی از ابتدا آغاز می‌شود'); } snapshot(); saveLocal(); ST.dirty = true; ST.juncDirty = true; refreshMcuList(); }
function addComp(type, x, y, rot) {
  const c = { id: S.nextId++, type, x, y, rot: rot || 0, name: autoName(S, type), props: defaultProps(type) };
  if (DEFS[type].board) c.props.code = defaultCodeFor(type);
  S.comps.push(c); return c;
}
function deleteSel() {
  if (!ST.sel) return;
  if (ST.sel.kind === 'c') { const dc = compById(ST.sel.id); S.comps = S.comps.filter(c => c.id !== ST.sel.id); if (dc) S.links = S.links.filter(l => !l[0].startsWith(dc.name + '.') && !l[1].startsWith(dc.name + '.')); } else S.wires = S.wires.filter(w => w.id !== ST.sel.id);
  ST.sel = null; edited(true); renderInspector();
}
function rotateSel() {
  if (ST.armed) { ST.armedRot = (ST.armedRot + 1) & 3; ST.dirty = true; return; }
  const c = selComp(); if (!c) return;
  const before = DEFS[c.type].pins.map((_, i) => pinWorld(c, i)); c.rot = (c.rot + 1) & 3;
  const after = DEFS[c.type].pins.map((_, i) => pinWorld(c, i));
  for (const w of S.wires) for (const e of ['a', 'b']) { const k = before.findIndex(p => p.x === w[e].x && p.y === w[e].y); if (k >= 0) w[e] = { x: after[k].x, y: after[k].y }; }
  fixDiagonals(); edited(true); renderInspector();
}
function dupSel() {
  const c = selComp(); if (!c) return; const n = addComp(c.type, c.x + 2, c.y + 2, c.rot); n.props = JSON.parse(JSON.stringify(c.props)); ST.sel = { kind: 'c', id: n.id }; edited(true); renderInspector();
}
function fixDiagonals() {
  const add = [];
  S.wires = S.wires.filter(w => { if (w.a.x === w.b.x || w.a.y === w.b.y) return true; const m = { x: w.b.x, y: w.a.y }; add.push({ id: S.nextId++, a: { ...w.a }, b: m }, { id: S.nextId++, a: m, b: { ...w.b } }); return false; });
  S.wires.push(...add);
}
function addRoute(a, b, hv) {
  const put = (p, q) => { if (p.x === q.x && p.y === q.y) return; S.wires.push({ id: S.nextId++, a: { x: p.x, y: p.y }, b: { x: q.x, y: q.y } }); };
  if (a.x === b.x || a.y === b.y) put(a, b); else { const m = hv ? { x: b.x, y: a.y } : { x: a.x, y: b.y }; put(a, m); put(m, b); }
}
function endWiring() { ST.wiring = null; ST.dirty = true; updHint(); }
function commitWire(g) {
  const w = ST.wiring, a = w.a; if (a.x === g.x && a.y === g.y) { endWiring(); return; }
  const conn = hasConnectionAt(g); addRoute(a, g, w.hv); w.a = g; w.fresh = false; edited(true); if (conn) endWiring();
}

function defaultCodeFor(type) { const b = DEFS[type].board; if (!b) return ''; return b.family === 'avr' ? SK.blink : SK.blink.replace('const int ledPin = 13;', 'const int ledPin = LED_BUILTIN;').replace('9600', '115200'); }
