/* ---------------- حل‌کننده‌ی LU ---------------- */
function luFactor(A, M, piv) {
  for (let k = 0; k < M; k++) {
    let p = k, mx = Math.abs(A[k * M + k]);
    for (let i = k + 1; i < M; i++) { const v = Math.abs(A[i * M + k]); if (v > mx) { mx = v; p = i; } }
    if (mx < 1e-30) return false;
    piv[k] = p;
    if (p !== k) for (let j = 0; j < M; j++) { const t = A[k * M + j]; A[k * M + j] = A[p * M + j]; A[p * M + j] = t; }
    const d = A[k * M + k];
    for (let i = k + 1; i < M; i++) {
      const f = A[i * M + k] / d; A[i * M + k] = f;
      if (f !== 0) for (let j = k + 1; j < M; j++) A[i * M + j] -= f * A[k * M + j];
    }
  }
  return true;
}
function luSolve(LU, M, piv, b, x) {
  for (let i = 0; i < M; i++) x[i] = b[i];
  for (let k = 0; k < M; k++) { const p = piv[k]; if (p !== k) { const t = x[k]; x[k] = x[p]; x[p] = t; } }
  for (let k = 0; k < M; k++) { const xk = x[k]; if (xk !== 0) for (let i = k + 1; i < M; i++) x[i] -= LU[i * M + k] * xk; }
  for (let i = M - 1; i >= 0; i--) { let s = x[i]; for (let j = i + 1; j < M; j++) s -= LU[i * M + j] * x[j]; x[i] = s / LU[i * M + i]; }
}
function pnjlim(vnew, vold, vt, vcrit) {
  if (vnew > vcrit && Math.abs(vnew - vold) > 2 * vt) {
    if (vold > 0) { const arg = 1 + (vnew - vold) / vt; vnew = arg > 0 ? vold + vt * Math.log(arg) : vcrit; }
    else vnew = vt * Math.log(vnew / vt);
  }
  return vnew;
}
function waveVal(e, t) {
  if (e.wave === 'dc') return e.val;
  const ph = ((t * e.freq) % 1 + 1) % 1; let w;
  switch (e.wave) {
    case 'square': w = ph < e.duty ? 1 : -1; break;
    case 'tri': w = ph < .5 ? 4 * ph - 1 : 3 - 4 * ph; break;
    case 'saw': w = 2 * ph - 1; break;
    default: w = Math.sin(2 * Math.PI * ph);
  }
  return e.off + e.amp * w;
}
function diodeIs(vf, n) { return 0.01 / (Math.exp(vf / (n * VT)) - 1); }

const CAP = 24000;
