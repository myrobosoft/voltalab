/* ---------------- حلقه‌ی اصلی ---------------- */
let uiT = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const dtReal = Math.min(Math.max((ts - ST.last) / 1000, 0), .05) || .016; ST.last = ts; ST.tick++;
  if (ST.state === 'running') advance(dtReal);
  audioTick();
  if (ST.dirty || ST.state === 'running') draw();
  if (ST.state !== 'stopped' || ST.tick % 30 === 0) { if (ST.tab === 'scope' || !ST.tab) drawScope(); }
  if (ts - uiT > 200) { uiT = ts; updStatus(); updLive(); pumpSerial(); if (typeof pumpNet === 'function') pumpNet(); if (ST.tab === 'meas') updMeasure(); }
  else if (ST.sim) pumpSerial();
}

