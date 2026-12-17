/* =====================================================================
   گام زمانی خودکار از روی ثابت‌های زمانی مدار
   انتگرال‌گیر Backward Euler خطایی ≈ dt/(2τ) دارد؛ با گام ثابت ۵۰µs پاسخ گذرای RC با τ=۱ms حدود ۲ تا ۵٪ خطا داشت (اندازه‌گیری شد).
   پس dt ≤ min( τ_RC/50 ، τ_RL/50 ، T_LC/40 ، T_منبع/100 ) با کف ۱µs و سقف گام پایه. فقط ریزتر می‌کند؛ هرگز درشت‌تر از گام پایه نمی‌شود.
   ===================================================================== */
function autoDtFor(sim, base) {
  base = base || 50e-6; let dt = base; const gAt = new Map(), rAt = new Map();
  for (const e of sim.els) if (e.k === 'R' && e.g > 0 && !e.buz) { for (const n of [e.a, e.b]) if (n >= 0) { gAt.set(n, Math.max(gAt.get(n) || 0, e.g)); rAt.set(n, Math.min(rAt.get(n) === undefined ? Infinity : rAt.get(n), Infinity)); } }
  let cMin = Infinity, lMin = Infinity;
  for (const e of sim.els) {
    if (e.k === 'C' && e.cap > 0) { cMin = Math.min(cMin, e.cap); const g = Math.max(gAt.get(e.a) || 0, gAt.get(e.b) || 0); if (g > 0) dt = Math.min(dt, e.cap / g / 50); }
    else if (e.k === 'L' && e.ind > 0) { lMin = Math.min(lMin, e.ind); let rMax = 0; for (const n of [e.a, e.b]) if (gAt.get(n) > 0) rMax = Math.max(rMax, 1 / gAt.get(n)); if (rMax > 0) dt = Math.min(dt, e.ind / rMax / 50); }
    else if (e.k === 'V' && e.wave && e.wave !== 'dc' && e.freq > 0) dt = Math.min(dt, 1 / (e.freq * 100));
  }
  if (isFinite(cMin) && isFinite(lMin)) dt = Math.min(dt, 2 * Math.PI * Math.sqrt(cMin * lMin) / 40);
  return Math.max(1e-6, Math.min(base, dt));
}
