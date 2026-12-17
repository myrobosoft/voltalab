/* =====================================================================
   رسم پکیج‌های واقعی (DIP ، SOIC ، QFP ، TO-92 ، TO-220 ، SOT-23 ، ماژول …)
   ===================================================================== */
function drawShapeList(g, list, X) {
  for (const s of list) {
    if (s.visible && !X.ev(s.visible)) continue; const stroke = X.pick(s.strokeIf, s.stroke || (s.fill || s.fillIf ? null : COL.ink)), fill = X.pick(s.fillIf, s.fill || null);
    g.lineWidth = s.lw || 2; g.beginPath();
    switch (s.t) {
      case 'line': g.moveTo(s.x1 * G, s.y1 * G); g.lineTo(s.x2 * G, s.y2 * G); break;
      case 'rect': if (s.r) g.roundRect(s.x * G, s.y * G, s.w * G, s.h * G, s.r * G); else g.rect(s.x * G, s.y * G, s.w * G, s.h * G); break;
      case 'circle': g.arc(s.x * G, s.y * G, s.r * G, 0, 7); break;
      case 'arc': g.arc(s.x * G, s.y * G, s.r * G, s.a0, s.a1); break;
      case 'poly': s.pts.forEach((q, i) => i ? g.lineTo(q[0] * G, q[1] * G) : g.moveTo(q[0] * G, q[1] * G)); if (s.closed) g.closePath(); break;
      case 'text': txt(g, X.tpl(s.s), s.x * G, s.y * G, s.size || 11, stroke || fill || COL.ink, s.align || 'center', s.weight || '600'); continue;
    }
    if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.stroke(); }
  }
}
function drawPackage(g, c, part, X) {
  const sy = part.symbol, pk = sy.pk, pins = part.pins.filter(p => !p.hidden), [bx0, by0, bx1, by1] = part.body.map(v => v * G), cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2;
  const body = sy.bodyColor || (pk.kind === 'AXIAL' ? '#d9c8a0' : '#1d2027'), edge = 'rgba(0,0,0,.65)', metal = '#cfd4dc', ink = '#e9edf3', dim = 'rgba(233,237,243,.62)';
  const marks = (sy.marking && sy.marking.length ? sy.marking : [sy.title || part.type]);
  g.lineJoin = 'round'; g.lineCap = 'butt';
  const lead = (x0, y0, x1, y1, w) => { g.strokeStyle = metal; g.lineWidth = w || 5; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const rot = (x, y, f) => { g.save(); g.translate(x, y); g.rotate(-Math.PI / 2); f(); g.restore(); };
  const dot1 = (x, y) => { g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); };
  const shell = r => { g.fillStyle = body; g.strokeStyle = edge; g.lineWidth = 2; g.beginPath(); g.roundRect(bx0, by0, bx1 - bx0, by1 - by0, r); g.fill(); g.stroke(); };
  if (pk.dual) {
    const wide = pk.kind === 'DIP', bw = wide ? 2 * G : 1.35 * G;
    for (const p of pins) { const x = p.x * G, y = p.y * G, l = p.side === 'L'; if (wide) lead(l ? x : x, y, l ? -bw : bw, y, 6); else { lead(x, y, l ? -bw - 4 : bw + 4, y, 3); } }
    g.fillStyle = body; g.strokeStyle = edge; g.lineWidth = 2; g.beginPath(); g.roundRect(-bw, by0, 2 * bw, by1 - by0, 5); g.fill(); g.stroke();
    g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.arc(0, by0, 9, 0, Math.PI); g.fill();   // شکاف
    dot1(-bw + 9, by0 + 18);
    rot(0, cy + 6, () => { marks.forEach((m, i) => txt(g, m, 0, (i - (marks.length - 1) / 2) * 12, i ? 8 : 11, i ? dim : ink, 'center', i ? '500' : '700')); });
    for (const p of pins) { const y = p.y * G, l = p.side === 'L'; txt(g, p.n, l ? -bw + 4 : bw - 4, y, 7.5, dim, l ? 'left' : 'right', '500'); txt(g, String(p.num), p.x * G + (l ? 10 : -10), y - 7, 7, '#9fb0c3', 'center'); }
  } else if (pk.kind === 'SIP') {
    for (const p of pins) lead(p.x * G, p.y * G, p.x * G, by1, 4); shell(4); dot1(bx0 + 8, by0 + 8);
    marks.slice(0, 1).forEach(m => txt(g, m, cx, by0 + 12, 9, ink, 'center', '700'));
    for (const p of pins) { rot(p.x * G + 3, by1 - 5, () => txt(g, p.n, 0, 0, 7.5, dim, 'left', '500')); txt(g, String(p.num), p.x * G, p.y * G - 9, 7, '#9fb0c3', 'center'); }
  } else if (pk.kind === 'TO92') {
    const r = (bx1 - bx0) / 2, ccy = by0 + r; for (const p of pins) lead(p.x * G, p.y * G, p.x * G, by1, 3);
    g.fillStyle = body; g.strokeStyle = edge; g.lineWidth = 2; g.beginPath(); g.moveTo(bx0, by1); g.lineTo(bx0, ccy); g.arc(cx, ccy, r, Math.PI, 0); g.lineTo(bx1, by1); g.closePath(); g.fill(); g.stroke();
    marks.forEach((m, i) => txt(g, m, cx, ccy - 4 + i * 11, i ? 8 : 10, i ? dim : ink, 'center', i ? '500' : '700'));
    for (const p of pins) { txt(g, p.n, p.x * G, by1 - 8, 7.5, dim, 'center', '500'); txt(g, String(p.num), p.x * G, p.y * G - 8, 7, '#9fb0c3', 'center'); }
  } else if (pk.kind === 'TO220' || pk.kind === 'TO252') {
    for (const p of pins) lead(p.x * G, p.y * G, p.x * G, by1, 5);
    g.fillStyle = metal; g.strokeStyle = edge; g.lineWidth = 2; g.beginPath(); g.roundRect(bx0, by0, bx1 - bx0, 1.1 * G, 3); g.fill(); g.stroke(); g.fillStyle = '#6b727c'; g.beginPath(); g.arc(cx, by0 + .55 * G, 5, 0, 7); g.fill();
    g.fillStyle = body; g.beginPath(); g.rect(bx0, by0 + 1.1 * G, bx1 - bx0, by1 - by0 - 1.1 * G); g.fill(); g.stroke();
    marks.forEach((m, i) => txt(g, m, cx, by0 + 1.1 * G + 12 + i * 11, i ? 8 : 10, i ? dim : ink, 'center', i ? '500' : '700'));
    for (const p of pins) { txt(g, p.n, p.x * G, by1 - 8, 7.5, dim, 'center', '500'); txt(g, String(p.num), p.x * G, p.y * G - 8, 7, '#9fb0c3', 'center'); }
  } else if (pk.kind === 'SOT23') {
    for (const p of pins) lead(p.x * G, p.y * G, p.x * G, p.side === 'B' ? by1 : by0, 4);
    shell(4); dot1(bx0 + 7, by1 - 7); txt(g, marks[0], cx, cy, 8, ink, 'center', '700');
    for (const p of pins) txt(g, p.n + ' ' + p.num, p.x * G, p.y * G + (p.side === 'B' ? 9 : -9), 7, dim, 'center');
  } else if (pk.quad) {
    for (const p of pins) { const x = p.x * G, y = p.y * G; if (p.side === 'L') lead(x, y, bx0, y, 3); else if (p.side === 'R') lead(x, y, bx1, y, 3); else if (p.side === 'T') lead(x, y, x, by0, 3); else lead(x, y, x, by1, 3); }
    g.fillStyle = body; g.strokeStyle = edge; g.lineWidth = 2; g.beginPath(); g.moveTo(bx0 + 14, by0); g.lineTo(bx1, by0); g.lineTo(bx1, by1); g.lineTo(bx0, by1); g.lineTo(bx0, by0 + 14); g.closePath(); g.fill(); g.stroke(); dot1(bx0 + 13, by0 + 13);
    marks.forEach((m, i) => txt(g, m, cx, cy + (i - (marks.length - 1) / 2) * 13, i ? 8.5 : 12, i ? dim : ink, 'center', i ? '500' : '700'));
    for (const p of pins) { const x = p.x * G, y = p.y * G; if (p.side === 'L') txt(g, p.n, bx0 + 4, y, 7, dim, 'left', '500'); else if (p.side === 'R') txt(g, p.n, bx1 - 4, y, 7, dim, 'right', '500'); else if (p.side === 'T') rot(x, by0 + 4, () => txt(g, p.n, 0, 0, 7, dim, 'right', '500')); else rot(x, by1 - 4, () => txt(g, p.n, 0, 0, 7, dim, 'left', '500')); if (p.num === 1 || p.num % 8 === 0) txt(g, String(p.num), x + (p.side === 'L' ? 8 : p.side === 'R' ? -8 : 0), y + (p.side === 'T' ? 8 : p.side === 'B' ? -8 : 0) - (p.side === 'L' || p.side === 'R' ? 6 : 0), 7, '#9fb0c3', 'center'); }
  } else if (pk.kind === 'AXIAL') {
    for (const p of pins) lead(p.x * G, p.y * G, p.side === 'L' ? bx0 : bx1, 0, 3);
    g.fillStyle = body; g.strokeStyle = edge; g.lineWidth = 2; g.beginPath(); g.roundRect(bx0, by0 + 4, bx1 - bx0, by1 - by0 - 8, 8); g.fill(); g.stroke(); g.fillStyle = '#222'; g.fillRect(bx1 - 12, by0 + 4, 8, by1 - by0 - 8);
    txt(g, marks[0], cx - 6, 0, 8, '#222', 'center', '700');
  } else {   // MODULE: برد آماده (PCB رنگی با هدر)
    const pc = sy.pcb || {}, col = pc.color || '#1f6f3f', mg = 12; let x0 = bx0 - 6, y0 = by0 - 6, x1 = bx1 + 6, y1 = by1 + 6;
    for (const p of pins) { x0 = Math.min(x0, p.x * G + (p.side === 'L' ? mg : -mg) - (p.side === 'L' ? 0 : 0)); }
    x0 = bx0 - 4; x1 = bx1 + 4; y0 = by0 - 4; y1 = by1 + 4;
    for (const p of pins) { const x = p.x * G, y = p.y * G; if (p.side === 'L') lead(x, y, x0 + 4, y, 2); else if (p.side === 'R') lead(x, y, x1 - 4, y, 2); else if (p.side === 'T') lead(x, y, x, y0 + 4, 2); else lead(x, y, x, y1 - 4, 2); }
    g.fillStyle = col; g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 2; g.beginPath(); g.roundRect(x0, y0, x1 - x0, y1 - y0, 7); g.fill(); g.stroke();
    g.fillStyle = 'rgba(0,0,0,.35)'; for (const [hx, hy] of [[x0 + 8, y0 + 8], [x1 - 8, y0 + 8], [x0 + 8, y1 - 8], [x1 - 8, y1 - 8]]) { g.beginPath(); g.arc(hx, hy, 3, 0, 7); g.fill(); }
    for (const p of pins) { const x = p.x * G, y = p.y * G; g.fillStyle = '#e8c15a'; g.beginPath(); g.arc(p.side === 'L' ? x0 + 6 : p.side === 'R' ? x1 - 6 : x, p.side === 'T' ? y0 + 6 : p.side === 'B' ? y1 - 6 : y, 3.4, 0, 7); g.fill();
      if (p.side === 'L') txt(g, p.n, x0 + 13, y, 8, 'rgba(255,255,255,.88)', 'left', '600'); else if (p.side === 'R') txt(g, p.n, x1 - 13, y, 8, 'rgba(255,255,255,.88)', 'right', '600'); else if (p.side === 'T') rot(x, y0 + 13, () => txt(g, p.n, 0, 0, 8, 'rgba(255,255,255,.88)', 'right', '600')); else rot(x, y1 - 13, () => txt(g, p.n, 0, 0, 8, 'rgba(255,255,255,.88)', 'left', '600')); }
    if (sy.decor && sy.decor.length) drawShapeList(g, sy.decor, X);
    txt(g, sy.title || part.type, (x0 + x1) / 2, y0 + 12, 10, 'rgba(255,255,255,.92)', 'center', '700'); (pc.silk ? [].concat(pc.silk) : []).forEach((m, i) => txt(g, String(m), (x0 + x1) / 2, y1 - 12 - i * 10, 8, 'rgba(255,255,255,.7)', 'center'));
  }
}
