
/* ---------------- ترانسفورمر ، پل دیود ، حسگر دما ، جوی‌استیک ---------------- */
DRAW.XFMR = (g, c) => {
  st(g); ln(g, -60, -20, -16, -20); ln(g, -60, 20, -16, 20); ln(g, 60, -20, 16, -20); ln(g, 60, 20, 16, 20);
  g.lineWidth = 2; g.strokeStyle = COL.ink; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-16, -15 + i * 10, 5, Math.PI / 2, Math.PI * 1.5); g.stroke(); g.beginPath(); g.arc(16, -15 + i * 10, 5, -Math.PI / 2, Math.PI / 2); g.stroke(); }
  ln(g, -4, -26, -4, 26); ln(g, 4, -26, 4, 26); txt(g, '1 : ' + c.props.n, 0, -34, 10, COL.muted, 'center'); g.fillStyle = COL.ink; for (const [x, y] of [[-60, -20], [-60, 20], [60, -20], [60, 20]]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  txt(g, 'P', -34, -32, 9, COL.muted, 'center'); txt(g, 'S', 34, -32, 9, COL.muted, 'center');
};
function diodeEdge(g, x1, y1, x2, y2) { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, a = Math.atan2(y2 - y1, x2 - x1); g.save(); g.translate(mx, my); g.rotate(a); g.fillStyle = COL.canvas; g.beginPath(); g.moveTo(-7, -6); g.lineTo(-7, 6); g.lineTo(6, 0); g.closePath(); g.fill(); g.stroke(); ln(g, 7, -6, 7, 6); g.restore(); }
DRAW.BRIDGE = (g, c) => {
  st(g); g.beginPath(); g.moveTo(-40, 0); g.lineTo(0, -40); g.lineTo(40, 0); g.lineTo(0, 40); g.closePath(); g.stroke();
  diodeEdge(g, -40, 0, 0, -40); diodeEdge(g, 40, 0, 0, -40); diodeEdge(g, 0, 40, -40, 0); diodeEdge(g, 0, 40, 40, 0);
  g.fillStyle = COL.ink; for (const [x, y] of [[-40, 0], [40, 0], [0, -40], [0, 40]]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  txt(g, '~', -26, 12, 13, COL.muted, 'center'); txt(g, '~', 26, 12, 13, COL.muted, 'center'); txt(g, '+', 12, -30, 11, COL.muted, 'center'); txt(g, '−', 12, 32, 11, COL.muted, 'center');
};
DRAW.TSENS = (g, c) => {
  g.fillStyle = '#2b3038'; g.strokeStyle = '#0d1014'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 30, Math.PI, 0); g.lineTo(30, 24); g.lineTo(-30, 24); g.closePath(); g.fill(); g.stroke();
  st(g, '#777', 2); for (const x of [-20, 0, 20]) ln(g, x, 24, x, 40);
  txt(g, c.props.model === 'tmp36' ? 'TMP36' : 'LM35', 0, -8, 11, '#e6ebf2', 'center', '700'); txt(g, c.props.temp + '°C', 0, 9, 11, '#ffd23f', 'center', '700');
  txt(g, '+', -20, 17, 8, '#9aa4b2', 'center'); txt(g, 'OUT', 0, 17, 7, '#9aa4b2', 'center'); txt(g, '−', 20, 17, 8, '#9aa4b2', 'center');
};
const JOY_PAD = { cx: 0, cy: -14, r: 46 }, JOY_BTN = { cx: 0, cy: 58, r: 9 };
function joyHit(lx, ly) { if (Math.hypot(lx - JOY_BTN.cx, ly - JOY_BTN.cy) < JOY_BTN.r + 4) return 'sw'; if (Math.abs(lx - JOY_PAD.cx) <= JOY_PAD.r && Math.abs(ly - JOY_PAD.cy) <= JOY_PAD.r) return 'pad'; return null; }
DRAW.JOY = (g, c) => {
  g.fillStyle = '#1c2430'; g.strokeStyle = '#0a0e13'; g.lineWidth = 2; g.beginPath(); g.roundRect(-64, -72, 128, 150, 8); g.fill(); g.stroke();
  g.fillStyle = '#2d3846'; g.beginPath(); g.roundRect(-JOY_PAD.r, JOY_PAD.cy - JOY_PAD.r, JOY_PAD.r * 2, JOY_PAD.r * 2, 6); g.fill();
  st(g, '#3d4a5c', 1); ln(g, -JOY_PAD.r, JOY_PAD.cy, JOY_PAD.r, JOY_PAD.cy); ln(g, 0, JOY_PAD.cy - JOY_PAD.r, 0, JOY_PAD.cy + JOY_PAD.r);
  const px = (c.props.x / 100 - .5) * 2 * (JOY_PAD.r - 10), py = JOY_PAD.cy + (c.props.y / 100 - .5) * 2 * (JOY_PAD.r - 10);
  g.fillStyle = '#cfd6e0'; g.beginPath(); g.arc(px, py, 12, 0, 7); g.fill(); g.strokeStyle = '#6b7686'; g.stroke();
  g.fillStyle = c.pressed ? '#ffd23f' : '#cfd6e0'; g.beginPath(); g.arc(JOY_BTN.cx, JOY_BTN.cy, JOY_BTN.r, 0, 7); g.fill(); txt(g, 'SW', 0, JOY_BTN.cy + 1, 7.5, '#1c2430', 'center', '700');
  st(g, '#555', 2); for (const p of DEF('JOY').pins) { ln(g, p.x * G, 78, p.x * G, p.y * G); g.fillStyle = COL.ink; g.beginPath(); g.arc(p.x * G, p.y * G, 3, 0, 7); g.fill(); txt(g, p.n, p.x * G, 70, 7, '#9aa4b2', 'center'); }
};
