function getDyn(c) {
  if (DEFS[c.type] && DEFS[c.type].dyn) { const sm = ST.sim; return sm && sm.mod ? (DEFS[c.type].dyn(sm, c) || {}) : {}; }
  const sim = ST.sim; if (!sim) return c.type === 'PROBE' ? { col: probeCol(c) } : {};
  const el = ST.elOf.get(c.id), els = ST.elsOf && ST.elsOf.get(c.id) || [];
  const bri = e => clamp(Math.pow(Math.max(e.iAvg, 0) / e.rated, .6), 0, 1);
  if (DEFS[c.type].board) return { mcu: sim.mcus.find(m => m.c === c) };
  switch (c.type) {
    case 'LED': return el ? { bri: bri(el) } : {};
    case 'RGB': return { rgb: els.map(bri) };
    case 'SEG7': case 'SEG7X4': return { segs: els.map(bri) };
    case 'ENC': return el ? { total: el.total, f: el.f } : {};
    case 'PROBE': return { col: probeCol(c) };
    case 'MOTOR': return el ? { ang: el.ang, w: el.w } : {};
    case 'STEPPER': return el ? { th: el.th, steps: el.steps, stall: el.stall, spr: el.spr, i1: el.i1, i2: el.i2 } : {};
    case 'RELAY': return el ? { eng: el.eng } : {};
    case 'BUZZER': return el ? { act: el.act } : {};
    case 'NOT': case 'AND': case 'OR': case 'NAND': case 'NOR': case 'XOR': case 'T555': return el ? { q: el.q } : {};
    case 'SERVO': case 'LCD': case 'LCDI2C': case 'DHT': case 'HCSR04': case 'NEOPIXEL': case 'OLED': case 'TFT': case 'MPU6050': case 'BMP280': return el ? { st: el.st, pw: el.pw, bl: el.bl } : {};
    case '__none__': return el ? { st: el.st, pw: el.pw } : {};
  }
  return {};
}
function probeCol(c) { const ps = S.comps.filter(x => x.type === 'PROBE'); const i = ps.indexOf(c); return SCOPE_COLS[(i < 0 ? 0 : i) % SCOPE_COLS.length]; }
function drawComp(g, c, alpha) {
  const d = getDyn(c);
  g.save(); if (alpha) g.globalAlpha = alpha; g.translate(c.x * G, c.y * G); g.rotate(c.rot * Math.PI / 2); DRAW[c.type](g, c, d); g.restore();
  const def = DEFS[c.type];
  if (!def.pins.length) return;
  g.save(); if (alpha) g.globalAlpha = alpha;
  if (!MCU_TYPES.includes(c.type) && c.type !== 'PROBE') for (let i = 0; i < def.pins.length; i++) { const p = pinWorld(c, i); g.fillStyle = COL.canvas; g.strokeStyle = COL.ink; g.lineWidth = 1.5; g.beginPath(); g.arc(p.x * G, p.y * G, 3, 0, 7); g.fill(); g.stroke(); }
  else if (c.type !== 'PROBE') for (let i = 0; i < def.pins.length; i++) { const p = pinWorld(c, i); g.fillStyle = COL.ink; g.beginPath(); g.arc(p.x * G, p.y * G, 2.6, 0, 7); g.fill(); }
  g.restore();
  if (c.type === 'GND') return;
  const bb = compBBox(c); let label = c.name, v = def.lbl ? def.lbl(c) : '';
  if (c.type === 'PROBE' && ST.sim) { const pr = ST.sim.probes.find(p => p.c === c); if (pr) v = fmtEng(ST.sim.V(pr.n), 'V'); }
  g.save(); if (alpha) g.globalAlpha = alpha;
  if (c.rot % 2 === 0 || MCU_TYPES.includes(c.type)) { const y = bb.y0 - 8; txt(g, label, (bb.x0 + bb.x1) / 2, y - (v ? 12 : 0), 12, COL.ink, 'center', '700'); if (v) txt(g, v, (bb.x0 + bb.x1) / 2, y, 11, COL.muted, 'center'); }
  else { const x = bb.x1 + 8; txt(g, label, x, (bb.y0 + bb.y1) / 2 - (v ? 8 : 0), 12, COL.ink, 'left', '700'); if (v) txt(g, v, x, (bb.y0 + bb.y1) / 2 + 8, 11, COL.muted, 'left'); }
  g.restore();
}
function renderIcons() {
  $$('.pi canvas').forEach(cv => {
    const type = cv.dataset.t, def = DEFS[type], g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    const bb = def.bb, w = (bb[2] - bb[0]) * G + 16, hh = (bb[3] - bb[1]) * G + 16, sc = Math.min(cv.width / w, cv.height / hh, 1.15);
    g.translate(cv.width / 2 - ((bb[0] + bb[2]) / 2) * G * sc, cv.height / 2 - ((bb[1] + bb[3]) / 2) * G * sc); g.scale(sc, sc);
    DRAW[type](g, { type, props: defaultProps(type), rot: 0, name: '' }, {});
  });
}
