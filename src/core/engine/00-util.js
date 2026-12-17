'use strict';
//#ENGINE_START
/* =====================================================================
   هسته‌ی شبیه‌ساز: تحلیل گره‌ای اصلاح‌شده (MNA) + نیوتن-رافسون + زمان‌گسسته
   ===================================================================== */
const GRID = 20, VT = 0.025852, GMIN = 1e-12;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

function toLatin(s) {
  return String(s)
    .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/٫/g, '.').replace(/[−–]/g, '-');
}
const SI = { p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, Meg: 1e6, meg: 1e6, MEG: 1e6, G: 1e9, T: 1e12 };
function parseVal(s, fb) {
  if (typeof s === 'number') return s;
  if (s == null) return fb;
  const m = toLatin(s).trim().match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*(Meg|meg|MEG|[pnuµmkKMGT])?\s*[A-Za-zΩ]*$/);
  if (!m) return fb === undefined ? NaN : fb;
  return parseFloat(m[1]) * (m[2] ? SI[m[2]] : 1);
}
function fmtEng(x, unit = '', digits = 3) {
  if (!isFinite(x)) return '—';
  if (x === 0) return '0 ' + unit;
  const ax = Math.abs(x);
  const P = [[1e12, 'T'], [1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
  let sc = P[P.length - 1];
  for (const p of P) { if (ax >= p[0] * 0.9995) { sc = p; break; } }
  const s = Number((x / sc[0]).toPrecision(digits)).toString();
  return s + ' ' + sc[1] + unit;
}
