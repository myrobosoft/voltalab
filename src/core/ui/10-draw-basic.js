/* ---------------- رسم قطعات ---------------- */
const DRAW = {};
const ln = (g, x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
const st = (g, col, w) => { g.strokeStyle = col || COL.ink; g.lineWidth = w || 2; g.lineCap = 'round'; g.lineJoin = 'round'; };
const poly = (g, pts, fill) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); if (fill) g.fill(); g.stroke(); };
const arrowHead = (g, x, y, ang, s = 6) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x - s * Math.cos(ang - .4), y - s * Math.sin(ang - .4)); g.lineTo(x - s * Math.cos(ang + .4), y - s * Math.sin(ang + .4)); g.closePath(); g.fillStyle = g.strokeStyle; g.fill(); };
function txt(g, s, x, y, size, col, align, font) { g.fillStyle = col || COL.ink; g.font = (font || '') + ' ' + (size || 11) + 'px Vazirmatn, Tahoma, sans-serif'; g.textAlign = align || 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); }
DRAW.R = g => { st(g); ln(g, -40, 0, -22, 0); ln(g, 22, 0, 40, 0); g.strokeRect(-22, -7, 44, 14); };
DRAW.C = g => { st(g); ln(g, -40, 0, -5, 0); ln(g, 5, 0, 40, 0); ln(g, -5, -14, -5, 14); ln(g, 5, -14, 5, 14); };
DRAW.L = g => { st(g); ln(g, -40, 0, -28, 0); ln(g, 28, 0, 40, 0); for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(-21 + 14 * k, 0, 7, Math.PI, 0); g.stroke(); } };
DRAW.POT = g => { DRAW.R(g); st(g); ln(g, 0, 40, 0, 16); arrowHead(g, 0, 8, -Math.PI / 2, 7); };
DRAW.LDR = g => { DRAW.R(g); st(g); for (const o of [0, 10]) { ln(g, -30 + o, -34, -20 + o, -16); arrowHead(g, -20 + o, -16, Math.atan2(18, 10), 5); } };
DRAW.NTC = g => { DRAW.R(g); st(g); ln(g, -16, 14, -4, 14); ln(g, -4, 14, 16, -14); };
DRAW.V = g => { st(g); ln(g, 0, -40, 0, -6); ln(g, -14, -6, 14, -6); ln(g, 0, 6, 0, 40); st(g, COL.ink, 4); ln(g, -8, 6, 8, 6); txt(g, '+', 20, -14, 13); };
DRAW.ACV = g => { st(g); ln(g, 0, -40, 0, -16); ln(g, 0, 16, 0, 40); g.beginPath(); g.arc(0, 0, 16, 0, 7); g.stroke(); g.beginPath(); for (let i = 0; i <= 20; i++) { const x = -9 + i * .9, y = -Math.sin(i / 20 * 2 * Math.PI) * 6; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); txt(g, '+', 24, -26, 12); };
DRAW.I = g => { st(g); ln(g, 0, -40, 0, -16); ln(g, 0, 16, 0, 40); g.beginPath(); g.arc(0, 0, 16, 0, 7); g.stroke(); ln(g, 0, 9, 0, -5); arrowHead(g, 0, -10, -Math.PI / 2, 7); };
DRAW.GND = g => { st(g); ln(g, 0, 0, 0, 10); ln(g, -12, 10, 12, 10); ln(g, -8, 15, 8, 15); ln(g, -4, 20, 4, 20); };
DRAW.D = (g, c) => { st(g); ln(g, -40, 0, -8, 0); ln(g, 8, 0, 40, 0); g.fillStyle = COL.canvas; poly(g, [[-8, -10], [-8, 10], [8, 0]], true); ln(g, 8, -10, 8, 10); };
DRAW.LED = (g, c, d) => {
  const col = (LEDC[c.props.color] || LEDC.red).col, b = d.bri || 0;
  if (b > 0.02) { const gr = g.createRadialGradient(0, 0, 4, 0, 0, 14 + 34 * b); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = Math.min(1, .25 + b * .75); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 14 + 34 * b, 0, 7); g.fill(); g.globalAlpha = 1; }
  st(g); ln(g, -40, 0, -8, 0); ln(g, 8, 0, 40, 0); g.fillStyle = b > 0.02 ? col : (COL.canvas); poly(g, [[-8, -10], [-8, 10], [8, 0]], true); ln(g, 8, -10, 8, 10);
  st(g, col, 1.6); for (const o of [0, 8]) { ln(g, -2 + o, -14, 4 + o, -22); arrowHead(g, 4 + o, -22, -Math.PI / 4, 4.5); }
};
DRAW.SW = (g, c) => { st(g); ln(g, -40, 0, -14, 0); ln(g, 14, 0, 40, 0); g.fillStyle = COL.ink; for (const x of [-14, 14]) { g.beginPath(); g.arc(x, 0, 3, 0, 7); g.fill(); } if (c.props.closed) { st(g, COL.accent, 2.4); ln(g, -14, 0, 14, 0); } else ln(g, -14, 0, 11, -15); };
DRAW.BTN = (g, c) => { st(g); ln(g, -40, 0, -14, 0); ln(g, 14, 0, 40, 0); g.fillStyle = COL.ink; for (const x of [-14, 14]) { g.beginPath(); g.arc(x, 0, 3, 0, 7); g.fill(); } const p = c.pressed ? 6 : 0; if (c.pressed) { st(g, COL.accent, 2.4); ln(g, -14, 0, 14, 0); st(g); } ln(g, -12, -10 + p, 12, -10 + p); ln(g, 0, -10 + p, 0, -20 + p); ln(g, -7, -20 + p, 7, -20 + p); };
function bjt(g, pnp) {
  st(g); g.beginPath(); g.arc(-2, 0, 24, 0, 7); g.stroke();
  ln(g, -40, 0, -8, 0); st(g, COL.ink, 3.4); ln(g, -8, -14, -8, 14); st(g);
  ln(g, -8, -6, 0, -14); ln(g, 0, -14, 0, -40); ln(g, -8, 6, 0, 14); ln(g, 0, 14, 0, 40);
  if (!pnp) arrowHead(g, 0, 14, Math.PI / 4, 7); else arrowHead(g, -6, 8, -3 * Math.PI / 4, 7);
}
DRAW.NPN = g => bjt(g, false); DRAW.PNP = g => bjt(g, true);
function mos(g, p) {
  st(g); ln(g, -40, 0, -12, 0); ln(g, -12, -12, -12, 12); ln(g, -6, -14, -6, -8); ln(g, -6, -4, -6, 4); ln(g, -6, 8, -6, 14);
  ln(g, -6, -11, 0, -11); ln(g, 0, -11, 0, -40); ln(g, -6, 11, 0, 11); ln(g, 0, 11, 0, 40); ln(g, -6, 0, 0, 0); ln(g, 0, 0, 0, 11);
  if (!p) arrowHead(g, -6, 0, Math.PI, 6); else arrowHead(g, 0, 0, 0, 6);
}
DRAW.NMOS = g => mos(g, false); DRAW.PMOS = g => mos(g, true);
DRAW.OPAMP = g => { st(g); ln(g, -40, -20, -26, -20); ln(g, -40, 20, -26, 20); ln(g, 30, 0, 40, 0); g.fillStyle = COL.canvas; poly(g, [[-26, -34], [-26, 34], [30, 0]], true); txt(g, '+', -19, -20, 13); txt(g, '−', -19, 20, 13); };
DRAW.PROBE = (g, c, d) => { const col = d.col || COL.accent; g.fillStyle = col; g.strokeStyle = COL.ink; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 6.5, 0, 7); g.fill(); g.stroke(); };
function board(g, c, d, cfg) {
  const def = DEFS[c.type], bd = (def.body || [-3, -8.2, 3, 7.4]).map(v => v * G), bx = bd[0], by = bd[1], bw = bd[2] - bd[0], bh = bd[3] - bd[1];
  g.fillStyle = cfg.color; g.strokeStyle = cfg.edge; g.lineWidth = 2; g.beginPath(); g.roundRect(bx, by, bw, bh, 7); g.fill(); g.stroke();
  g.save(); g.translate(bx + bw / 2, by + bh / 2); g.rotate(-Math.PI / 2); txt(g, cfg.title, 0, 0, cfg.titleSize || 15, cfg.text, 'center', '700'); g.restore();
  if (!cfg.noUsb) { g.fillStyle = cfg.edge; g.globalAlpha = .55; g.fillRect(-18, by + bh - 20, 36, 20); g.globalAlpha = 1; txt(g, 'USB', 0, by + bh - 10, 9, cfg.text); }
  const m = d.mcu;
  for (const p of def.pins) {
    const x = p.x * G, y = p.y * G; st(g, cfg.edge, 2);
    const on = m && p.num != null ? m.V(p.num) > m.vcc * .5 : false, dot = (px, py) => { if (m && p.num != null) { g.fillStyle = on ? COL.accent : cfg.dim; g.beginPath(); g.arc(px, py, 3, 0, 7); g.fill(); } };
    if (p.side === 'L' || p.side === 'R') { const L = p.side === 'L'; ln(g, L ? bx : bx + bw, y, x, y); txt(g, p.n, L ? bx + 5 : bx + bw - 5, y, 9.5, cfg.text, L ? 'left' : 'right', '500'); dot(L ? x - 6 : x + 6, y); }
    else { const T = p.side === 'T'; ln(g, x, T ? by : by + bh, x, y); g.save(); g.translate(x, T ? by + 5 : by + bh - 5); g.rotate(-Math.PI / 2); txt(g, p.n, 0, 0, 8.5, cfg.text, T ? 'right' : 'left', '500'); g.restore(); dot(x, T ? y - 6 : y + 6); }
  }
  const bled = (def.board && def.board.led) || { pin: 13 }, bp = bled.pin; let on = false; if (m) { const p = m.pin(bp); on = (p.mode === 'out' && p.level) || (p.mode === 'pwm' && p.lvl) || (m.pinNode.has(bp) && m.V(bp) > m.vcc * .5); if (bled.activeLow) on = !!(p.mode !== 'in' && !on); }
  g.fillStyle = on ? '#ffd23f' : cfg.dim; g.beginPath(); g.roundRect(bx + bw / 2 - 8, by + 8, 16, 7, 2); g.fill(); txt(g, 'L', bx + bw / 2, by + 22, 8, cfg.text);
}
DRAW.UNO = (g, c, d) => board(g, c, d, { color: '#0e7c86', edge: '#07474d', text: '#e8fbff', dim: '#0a5560', title: 'ARDUINO UNO' });
DRAW.ESP32 = (g, c, d) => board(g, c, d, { color: '#1b1f27', edge: '#0b0d11', text: '#e6edf7', dim: '#363c49', title: 'ESP32 DevKit' });
