/* =====================================================================
   افزونه‌ها: رسم قطعات جدید، دیتاشیت، کتابخانه‌ها، پروژه‌ها، JSON و API هوش مصنوعی
   ===================================================================== */
function icBase(g, c, fill, noTitle) {
  const def = DEFS[c.type], r = def.ic.rect.map(v => v * G);
  g.fillStyle = fill || COL.canvas; st(g); g.beginPath(); g.roundRect(r[0], r[1], r[2] - r[0], r[3] - r[1], 4); g.fill(); g.stroke();
  for (const p of def.pins) {
    const x = p.x * G, y = p.y * G, dl = Math.abs(x - r[0]), dr = Math.abs(x - r[2]), dt = Math.abs(y - r[1]), db = Math.abs(y - r[3]), m = Math.min(dl, dr, dt, db);
    let ex = x, ey = y;
    if (m === dl) ex = r[0]; else if (m === dr) ex = r[2]; else if (m === dt) ey = r[1]; else ey = r[3];
    st(g, COL.ink, 2); ln(g, x, y, ex, ey);
    const lab = p.n, fs = def.pins.length >= 8 ? 7 : 8;
    if (m === dl) txt(g, lab, r[0] + 4, y, 9, COL.muted, 'left'); else if (m === dr) txt(g, lab, r[2] - 4, y, 9, COL.muted, 'right');
    else if (m === dt) txt(g, lab, x, r[1] + 9, 8, COL.muted, 'center'); else txt(g, lab, x, r[3] - 9, def.pins.length >= 8 ? 6.5 : 8, COL.muted, 'center');
  }
  if (def.ic.title && !noTitle) txt(g, def.ic.title, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2, def.ic.title.length > 2 ? 11 : 16, COL.ink, 'center', '700');
  return r;
}
DRAW.ZENER = g => { DRAW.D(g); st(g); ln(g, 8, -10, 13, -14); ln(g, 8, 10, 3, 14); };
const gateDraw = (g, c) => { const r = icBase(g, c); if (DEFS[c.type].ic.bubble) { g.fillStyle = COL.canvas; st(g); g.beginPath(); g.arc(r[2] + 4, 0, 4, 0, 7); g.fill(); g.stroke(); } };
['NOT', 'AND', 'OR', 'NAND', 'NOR', 'XOR'].forEach(t => DRAW[t] = (g, c, d) => { gateDraw(g, c); if (d.q !== undefined) { g.fillStyle = d.q ? COL.accent : COL.muted; g.beginPath(); g.arc(0, -22, 3, 0, 7); g.fill(); } });
DRAW.RGB = (g, c, d) => {
  const r = icBase(g, c, null, true), b = d.rgb || [0, 0, 0], col = 'rgb(' + b.map(v => Math.round(255 * v)).join(',') + ')';
  if (Math.max(...b) > .03) { const gr = g.createRadialGradient(0, 0, 3, 0, 0, 30); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill(); }
  g.fillStyle = Math.max(...b) > .03 ? col : COL.canvas; st(g); g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fill(); g.stroke();
};
DRAW.MOTOR = (g, c, d) => {
  st(g); ln(g, -40, 0, -18, 0); ln(g, 18, 0, 40, 0); g.fillStyle = COL.canvas; g.beginPath(); g.arc(0, 0, 18, 0, 7); g.fill(); g.stroke(); txt(g, 'M', 0, 0, 14, COL.ink, 'center', '700');
  const a = d.ang || 0; st(g, COL.accent, 2.4); ln(g, Math.cos(a) * 6, Math.sin(a) * 6, Math.cos(a) * 15, Math.sin(a) * 15);
};
DRAW.RELAY = (g, c, d) => { icBase(g, c); st(g, d.eng ? COL.accent : COL.muted, 2.4); if (d.eng) ln(g, 6, 0, 22, 12); else ln(g, 6, 0, 22, -12); g.fillStyle = d.eng ? COL.accent : COL.muted; g.beginPath(); g.arc(-18, 0, 4, 0, 7); g.fill(); };
DRAW.BUZZER = (g, c, d) => {
  st(g); ln(g, -40, 0, -14, 0); ln(g, 14, 0, 40, 0); g.fillStyle = COL.canvas; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill(); g.stroke(); txt(g, '+', -8, -4, 11); g.fillStyle = COL.ink; g.beginPath(); g.arc(0, 0, 3, 0, 7); g.fill();
  if (d.act) { st(g, COL.accent, 1.6); for (const r of [20, 26]) { g.beginPath(); g.arc(0, 0, r, -.8, .8); g.stroke(); g.beginPath(); g.arc(0, 0, r, Math.PI - .8, Math.PI + .8); g.stroke(); } }
};
DRAW.T555 = g => icBase(g, { type: 'T555' });
DRAW.VREG = g => icBase(g, { type: 'VREG' });
DRAW.SERVO = (g, c, d) => {
  const r = icBase(g, c); const ang = d.st ? d.st.ang : 90, th = ang * Math.PI / 180, px = 64, py = 0;
  g.fillStyle = COL.canvas; st(g); g.beginPath(); g.arc(px, py, 6, 0, 7); g.fill(); g.stroke();
  st(g, d.pw === false ? COL.muted : COL.accent, 4); ln(g, px, py, px + 22 * Math.cos(th), py - 22 * Math.sin(th));
  txt(g, Math.round(ang) + '°', px, 22, 10, COL.muted, 'center');
};
function lcdDraw(g, c, d) {
  const r = icBase(g, c, null, true), s = d.st, on = s && d.pw !== false && s.on, bl = s && s.bl;
  g.fillStyle = on && bl ? '#7bd37b' : '#2b3a2d'; g.fillRect(-92, -44, 184, 56); g.strokeStyle = COL.ink; g.lineWidth = 1; g.strokeRect(-92, -44, 184, 56);
  if (s && on) { g.fillStyle = '#0e2a0e'; g.font = '600 13px JetBrains Mono, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let y = 0; y < 2; y++) for (let x = 0; x < 16; x++) { const ch = s.buf[y][x]; if (ch !== ' ') g.fillText(ch, -92 + 5.75 + x * 11.5, -30 + y * 28); } if (s.cur || s.blink) g.fillRect(-92 + s.cx * 11.5 + 1, -30 + s.cy * 28 + 9, 9, 2); }
  txt(g, DEFS[c.type].ic.title, 0, 22, 9, COL.muted, 'center');
}
DRAW.LCD = lcdDraw; DRAW.LCDI2C = lcdDraw;
DRAW.DHT = (g, c, d) => { icBase(g, c, '#e8eef6'); txt(g, c.props.temp !== undefined ? Math.round(c.props.temp) + '°C' : '', 6, -8, 10, '#1c2a3a', 'center'); txt(g, c.props.hum !== undefined ? Math.round(c.props.hum) + '%' : '', 6, 8, 10, '#1c2a3a', 'center'); };
DRAW.HCSR04 = (g, c) => { icBase(g, c, '#1f6fb5', true); g.fillStyle = '#d9dee6'; st(g, '#0b2a48', 2); for (const x of [-4, 28]) { g.beginPath(); g.arc(x + 4, -26, 15, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#8a929c'; g.beginPath(); g.arc(x + 4, -26, 8, 0, 7); g.fill(); g.fillStyle = '#d9dee6'; } txt(g, 'HC-SR04', 4, 14, 10, '#e8f1fb', 'center', '700'); };
DRAW.NEOPIXEL = (g, c, d) => {
  icBase(g, c, '#20242c', true);
  for (let i = 0; i < 8; i++) { const p = d.st && d.st.px[i] || [0, 0, 0], on = d.pw !== false && (p[0] + p[1] + p[2]) > 8, col = 'rgb(' + p.map(v => Math.round(Math.min(255, v))).join(',') + ')'; const x = -62 + i * 18;
    if (on) { const gr = g.createRadialGradient(x, 0, 2, x, 0, 16); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, 0, 16, 0, 7); g.fill(); }
    g.fillStyle = on ? col : '#3a404c'; st(g, '#0b0d11', 1.2); g.beginPath(); g.arc(x, 0, 6, 0, 7); g.fill(); g.stroke(); }
};

DRAW.OLED = (g, c, d) => {
  icBase(g, c, '#1a2330', true); g.fillStyle = '#030405'; g.fillRect(-66, -50, 132, 68); const st = d.st;
  if (st && d.pw !== false) {
    if (!st.cv) { st.cv = document.createElement('canvas'); st.cv.width = 128; st.cv.height = 64; st.cx2 = st.cv.getContext('2d'); st.dv = -1; }
    if (st.dv !== st.ver) { const col = ({ white: [235, 245, 255], blue: [110, 170, 255], green: [120, 255, 160], yellow: [255, 225, 90] })[c.props.color] || [235, 245, 255], im = st.cx2.createImageData(128, 64); for (let i = 0; i < 8192; i++) { const on = st.inv ? !st.buf[i] : st.buf[i]; if (on) { im.data[4 * i] = col[0]; im.data[4 * i + 1] = col[1]; im.data[4 * i + 2] = col[2]; im.data[4 * i + 3] = 255; } } st.cx2.putImageData(im, 0, 0); st.dv = st.ver; }
    g.imageSmoothingEnabled = false; g.drawImage(st.cv, -64, -48);
  }
  txt(g, 'SSD1306 ' + c.props.addr, 0, 28, 9, COL.muted, 'center');
};
DRAW.TFT = (g, c, d) => {
  icBase(g, c, '#0e141b', true); const st = d.st, big = c.props.model === 'ili9341', sw = 96, sh = big ? 128 : 120;
  g.fillStyle = '#000'; g.fillRect(-sw / 2 - 2, -88, sw + 4, sh + 4);
  if (st && d.pw !== false && d.bl !== false) {
    if (!st.cv) { st.cv = document.createElement('canvas'); st.cv.width = st.w; st.cv.height = st.h; st.cx2 = st.cv.getContext('2d'); st.dv = -1; }
    if (st.dv !== st.ver) { const im = st.cx2.createImageData(st.w, st.h), b = st.buf; for (let i = 0; i < b.length; i++) { const v = b[i]; im.data[4 * i] = ((v >> 11) & 31) * 255 / 31; im.data[4 * i + 1] = ((v >> 5) & 63) * 255 / 63; im.data[4 * i + 2] = (v & 31) * 255 / 31; im.data[4 * i + 3] = 255; } st.cx2.putImageData(im, 0, 0); st.dv = st.ver; }
    g.imageSmoothingEnabled = true; g.drawImage(st.cv, -sw / 2, -86, sw, sh);
  }
  txt(g, (big ? 'ILI9341 2.8"' : 'ST7735 1.8"'), 0, 48, 9, COL.muted, 'center');
};
DRAW.STEPPER = (g, c, d) => {
  const x0 = -60; st(g); for (const [i, y] of [[0, -20], [1, 0], [2, 20], [3, 40]]) ln(g, x0, y, -34, y);
  g.fillStyle = COL.canvas; g.beginPath(); g.arc(8, 10, 38, 0, 7); g.fill(); g.stroke();
  g.strokeStyle = COL.muted; g.lineWidth = 1; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; ln(g, 8 + Math.cos(a) * 26, 10 + Math.sin(a) * 26, 8 + Math.cos(a) * 38, 10 + Math.sin(a) * 38); }
  txt(g, 'A', -28, -10, 9, COL.muted); txt(g, 'B', -28, 30, 9, COL.muted);
  const th = (d.th || 0) * (2 * Math.PI / (d.spr || 200)) / (Math.PI / 2); g.fillStyle = COL.ink; g.beginPath(); g.arc(8, 10, 5, 0, 7); g.fill(); st(g, d.stall ? COL.hot : COL.accent, 3); ln(g, 8, 10, 8 + Math.cos(th) * 24, 10 + Math.sin(th) * 24);
  txt(g, (d.steps || 0) + ' step', 8, 62, 10, d.stall ? COL.hot : COL.muted, 'center');
};
DRAW.L298N = (g, c) => icBase(g, c, '#7a1f2b');
DRAW.MPU6050 = (g, c, d) => { icBase(g, c, '#1d5aa8', true); txt(g, 'MPU6050', 0, -14, 11, '#e8f1fb', 'center', '700'); txt(g, 'a=(' + c.props.ax + ',' + c.props.ay + ',' + c.props.az + ')g', 0, 4, 9, '#cfe0f5', 'center'); txt(g, d.st && d.pw === false ? 'بدون تغذیه' : c.props.temp + '°C', 0, 20, 9, '#cfe0f5', 'center'); };
DRAW.BMP280 = (g, c, d) => { icBase(g, c, '#6b3fa0', true); txt(g, 'BMP280', 0, -12, 11, '#f0e6ff', 'center', '700'); txt(g, c.props.temp + '°C  ' + c.props.pres + ' hPa', 0, 6, 9, '#e0d0f5', 'center'); txt(g, c.props.addr, 0, 22, 9, '#e0d0f5', 'center'); };
DRAW.MEGA = (g, c, d) => board(g, c, d, { color: '#0b6e7a', edge: '#053f47', text: '#e8fbff', dim: '#0a5560', title: 'ARDUINO MEGA 2560', titleSize: 22, noUsb: true });
DRAW.PICO = (g, c, d) => board(g, c, d, { color: '#1c7a4a', edge: '#0d4026', text: '#eafff3', dim: '#145a36', title: 'RASPBERRY PI PICO' });
DRAW.NANO = (g, c, d) => board(g, c, d, { color: '#1c5aa8', edge: '#0b2f5c', text: '#e9f3ff', dim: '#12427d', title: 'ARDUINO NANO' });
DRAW.DS3231 = (g, c, d) => { icBase(g, c, '#0f6d63', true); txt(g, 'DS3231', 0, -14, 11, '#dffaf5', 'center', '700'); txt(g, (c.props.start || '').slice(0, 19), 0, 4, 8.5, '#bfeee6', 'center'); txt(g, c.props.temp + '°C', 0, 20, 9, '#bfeee6', 'center'); };

/* ---------------- ۷-سگمنتی ، کی‌پد ، انکودر ---------------- */
const SEGDEF = [['h', 3, 0], ['v', 1, 3], ['v', 1, 'h+3'], ['h', 3, 'H'], ['v', 0, 'h+3'], ['v', 0, 3], ['h', 3, 'h']];
function drawDigit(g, x0, y0, W, H, bri, col, dp) {
  const t = 7, hh = H / 2, hs = (x, y, len, on) => { g.fillStyle = on; g.beginPath(); g.moveTo(x, y); g.lineTo(x + t / 2, y - t / 2); g.lineTo(x + len - t / 2, y - t / 2); g.lineTo(x + len, y); g.lineTo(x + len - t / 2, y + t / 2); g.lineTo(x + t / 2, y + t / 2); g.closePath(); g.fill(); };
  const vs = (x, y, len, on) => { g.fillStyle = on; g.beginPath(); g.moveTo(x, y); g.lineTo(x + t / 2, y + t / 2); g.lineTo(x + t / 2, y + len - t / 2); g.lineTo(x, y + len); g.lineTo(x - t / 2, y + len - t / 2); g.lineTo(x - t / 2, y + t / 2); g.closePath(); g.fill(); };
  const col2 = i => { const b = bri[i] || 0; return b < .04 ? 'rgba(120,125,135,.16)' : col; };
  const al = i => Math.max(bri[i] || 0, 0);
  const seg = (i, fn) => { const b = al(i); if (b >= .04) { g.save(); g.shadowColor = col; g.shadowBlur = 10 * b; g.globalAlpha = .35 + .65 * b; fn(col); g.restore(); } else fn('rgba(120,125,135,.16)'); };
  seg(0, c2_ => hs(x0 + 3, y0, W - 6, c2_)); seg(1, c2_ => vs(x0 + W, y0 + 3, hh - 6, c2_)); seg(2, c2_ => vs(x0 + W, y0 + hh + 3, hh - 6, c2_)); seg(3, c2_ => hs(x0 + 3, y0 + H, W - 6, c2_));
  seg(4, c2_ => vs(x0, y0 + hh + 3, hh - 6, c2_)); seg(5, c2_ => vs(x0, y0 + 3, hh - 6, c2_)); seg(6, c2_ => hs(x0 + 3, y0 + hh, W - 6, c2_));
  seg(7, c2_ => { g.fillStyle = c2_; g.beginPath(); g.arc(x0 + W + 9, y0 + H, 3.5, 0, 7); g.fill(); });
}
function bottomPins(g, def, bodyBottom, fs) { st(g, '#555', 2); for (const p of def.pins) { const x = p.x * G, y = p.y * G; ln(g, x, bodyBottom, x, y); g.fillStyle = COL.ink; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); txt(g, p.n, x, bodyBottom - 8, fs, '#9aa4b2', 'center'); } }
DRAW.SEG7 = (g, c, d) => {
  g.fillStyle = '#12161c'; g.strokeStyle = '#05070a'; g.lineWidth = 2; g.beginPath(); g.roundRect(-80, -100, 160, 200, 8); g.fill(); g.stroke();
  const col = (LEDC[c.props.color] || LEDC.red).col, segs = d.segs || []; drawDigit(g, -30, -68, 60, 136, segs, col); sidePins(g, DEF('SEG7'), -80, 8.5);
};
DRAW.SEG7X4 = (g, c, d) => {
  g.fillStyle = '#12161c'; g.strokeStyle = '#05070a'; g.lineWidth = 2; g.beginPath(); g.roundRect(-120, -134, 240, 252, 8); g.fill(); g.stroke();
  const col = (LEDC[c.props.color] || LEDC.red).col, segs = d.segs || []; for (let k = 0; k < 4; k++) drawDigit(g, -108 + k * 58, -60, 40, 110, segs.slice(k * 8, k * 8 + 8), col); sidePins(g, DEF('SEG7X4'), -120, 8);
};
function DEF(t) { return DEFS[t]; }
const KP_LABELS = ['1', '2', '3', 'A', '4', '5', '6', 'B', '7', '8', '9', 'C', '*', '0', '#', 'D'];
const kpCenter = i => [((i % 4) - 1.5) * 38, -66 + Math.floor(i / 4) * 44];
function kpHit(lx, ly) { for (let i = 0; i < 16; i++) { const [cx, cy] = kpCenter(i); if (Math.abs(lx - cx) <= 17 && Math.abs(ly - cy) <= 18) return i; } return -1; }
function sidePins(g, def, bodyLeft, fs) { st(g, '#555', 2); for (const p of def.pins) { const x = p.x * G, y = p.y * G; ln(g, bodyLeft, y, x, y); g.fillStyle = COL.ink; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); txt(g, p.n, x - 7, y, fs, '#9aa4b2', 'right'); } }
DRAW.KEYPAD = (g, c, d) => {
  g.fillStyle = '#3a3f4b'; g.strokeStyle = '#1c1f26'; g.lineWidth = 2; g.beginPath(); g.roundRect(-82, -96, 164, 192, 8); g.fill(); g.stroke();
  const dn = c.keysDown || [];
  for (let i = 0; i < 16; i++) { const [cx, cy] = kpCenter(i), on = !!dn[i]; g.fillStyle = on ? '#ffd23f' : '#e9edf3'; g.strokeStyle = '#1c1f26'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(cx - 16, cy - 16 + (on ? 2 : 0), 32, 32, 5); g.fill(); g.stroke(); txt(g, KP_LABELS[i], cx, cy + (on ? 2 : 0), 15, '#1c1f26', 'center', '700'); }
  sidePins(g, DEF('KEYPAD'), -82, 8.5);
};
const ENC_L = [-56, 6, -12, 34], ENC_R = [4, 6, 48, 34];
function encHit(lx, ly) { if (ly >= 6 && ly <= 34) { if (lx >= ENC_L[0] && lx <= ENC_L[2]) return 'L'; if (lx >= ENC_R[0] && lx <= ENC_R[2]) return 'R'; } if (Math.hypot(lx + 4, ly - 20) < 9) return 'sw'; return null; }
DRAW.ENC = (g, c, d) => {
  g.fillStyle = '#1d6fa5'; g.strokeStyle = '#0b3a57'; g.lineWidth = 2; g.beginPath(); g.roundRect(-64, -64, 120, 120, 8); g.fill(); g.stroke();
  g.fillStyle = '#c9ced6'; g.strokeStyle = '#5c6470'; g.beginPath(); g.arc(-4, -24, 29, 0, 7); g.fill(); g.stroke();
  const a = ((d.total || 0) * 18 - 90) * Math.PI / 180; st(g, '#2a303a', 4); ln(g, -4, -24, -4 + Math.cos(a) * 24, -24 + Math.sin(a) * 24);
  for (const [r, lab] of [[ENC_L, '↺'], [ENC_R, '↻']]) { g.fillStyle = '#eef3f8'; g.beginPath(); g.roundRect(r[0], r[1], r[2] - r[0], r[3] - r[1], 5); g.fill(); txt(g, lab, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2 + 1, 18, '#1c1f26', 'center', '700'); }
  g.fillStyle = c.pressed ? '#ffd23f' : '#eef3f8'; g.beginPath(); g.arc(-4, 20, 8, 0, 7); g.fill(); txt(g, 'SW', -4, 21, 7, '#1c1f26', 'center', '700');
  sidePins(g, DEF('ENC'), -64, 8.5);
};
DRAW.SR595 = (g, c, d) => icBase(g, c, '#1f2a37');
