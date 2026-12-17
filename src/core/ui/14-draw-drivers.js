/* رسم درایورها و موتور 28BYJ-48 */
DRAW.ULN2003 = (g, c, d) => { icBase(g, c, '#33414f'); if (d && d.on) d.on.forEach((v, i) => { if (v) { g.fillStyle = COL.accent; g.beginPath(); g.arc(46, (i - 3) * G, 3.5, 0, 7); g.fill(); } }); };
DRAW.A4988 = (g, c, d) => { icBase(g, c, '#a3202b'); txt(g, d && d.drive ? '1/' + d.mode : 'OFF', 0, -2, 12, '#fff', 'center', '700'); if (d && d.drive) txt(g, ((d.u || 0) / 16).toFixed(1), 0, 14, 9, '#ffd9dc', 'center'); };
DRAW.STEPPER28 = (g, c, d) => {
  st(g); for (const y of [-40, -20, 0, 20, 40]) ln(g, -60, y, -34, y);
  g.fillStyle = COL.canvas; g.beginPath(); g.arc(8, 0, 38, 0, 7); g.fill(); g.stroke();
  txt(g, 'COM', -28, -40, 8, COL.muted); ['A', 'B', 'C', 'D'].forEach((n, i) => txt(g, n, -28, -20 + i * 20, 9, COL.muted));
  const th = ((d && d.th) || 0) * (2 * Math.PI / ((d && d.spr) || 2048)) / (Math.PI / 2); g.fillStyle = COL.ink; g.beginPath(); g.arc(8, 0, 5, 0, 7); g.fill(); st(g, d && d.stall ? COL.hot : COL.accent, 3); ln(g, 8, 0, 8 + Math.cos(th) * 24, Math.sin(th) * 24);
  txt(g, ((d && d.steps) || 0) + ' step', 8, 52, 10, d && d.stall ? COL.hot : COL.muted, 'center');
};
