/* ---------------- پکیج‌ها: چیدمان پایه‌ها مطابق شماره‌گذاری دیتاشیت ---------------- */
const PIN_TYPES = ['power', 'input', 'output', 'bidir', 'analog', 'passive', 'nc', 'open-drain', 'clock'];
const PKG_HELP = 'DIP8..DIP64 ، SOIC8..64 ، SSOP/TSSOP 8..64 ، SIP2..32 ، SOT23-3/5/6 ، TO92 ، TO220 ، TO252 ، QFP/LQFP/TQFP/QFN 16..144 (مضرب ۴) ، AXIAL (دوپایه) ، MODULE (برد آماده)';
function parsePackage(name) {
  const m = String(name || '').toUpperCase().replace(/[\s_\-]/g, '').match(/^(DIP|SOIC|SSOP|TSSOP|SIP|SOT23|TO92|TO220|TO252|QFP|LQFP|TQFP|QFN|AXIAL|MODULE)(\d*)$/); if (!m) return null;
  const kind = m[1], dflt = { SOT23: 3, TO92: 3, TO220: 3, TO252: 3, AXIAL: 2, MODULE: 0 }, n = m[2] ? +m[2] : dflt[kind];
  const pk = { kind, n, dual: ['DIP', 'SOIC', 'SSOP', 'TSSOP'].includes(kind), quad: ['QFP', 'LQFP', 'TQFP', 'QFN'].includes(kind), err: null };
  if (n === undefined) pk.err = 'تعداد پایه لازم است، مثال: "' + kind + '8"';
  else if (pk.dual && (n < 4 || n > 64 || n % 2)) pk.err = 'تعداد پایه‌ی ' + kind + ' باید زوج و بین ۴ تا ۶۴ باشد';
  else if (kind === 'SIP' && (n < 2 || n > 32)) pk.err = 'SIP بین ۲ تا ۳۲ پایه';
  else if (kind === 'SOT23' && ![3, 5, 6].includes(n)) pk.err = 'SOT23 فقط ۳ ، ۵ یا ۶ پایه (SOT23-5)';
  else if (['TO92', 'TO220', 'TO252'].includes(kind) && (n < 2 || n > 5)) pk.err = kind + ' بین ۲ تا ۵ پایه';
  else if (pk.quad && (n < 16 || n > 144 || n % 4)) pk.err = kind + ' مضرب ۴ بین ۱۶ تا ۱۴۴ پایه';
  else if (kind === 'AXIAL' && n !== 2) pk.err = 'AXIAL دو پایه دارد';
  return pk;
}
function pkgGeom(pk) {
  const n = pk.n;
  if (pk.dual) { const h = n / 2, ys0 = -Math.floor((h - 1) / 2); return { body: [-2, ys0 - 1, 2, ys0 + h], pos: i => i <= h ? { x: -3, y: ys0 + i - 1, side: 'L' } : { x: 3, y: ys0 + (h - (i - h)), side: 'R' } }; }
  if (pk.kind === 'SIP') { const xs0 = -Math.floor((n - 1) / 2); return { body: [xs0 - 1, -1, xs0 + n, 2], pos: i => ({ x: xs0 + i - 1, y: 3, side: 'B' }) }; }
  if (['TO92', 'TO220', 'TO252'].includes(pk.kind)) { const xs0 = -Math.floor((n - 1) / 2); return { body: [xs0 - 1, -3, xs0 + n, 2], pos: i => ({ x: xs0 + i - 1, y: 3, side: 'B' }) }; }
  if (pk.kind === 'SOT23') return { body: [-2, -1, 2, 1], pos: i => n === 3 ? [null, { x: -1, y: 2, side: 'B' }, { x: 1, y: 2, side: 'B' }, { x: 0, y: -2, side: 'T' }][i] : i <= 3 ? { x: i - 2, y: 2, side: 'B' } : { x: n === 5 ? [0, 0, 0, 0, 1, -1][i] : 1 - (i - 4), y: -2, side: 'T' } };
  if (pk.quad) { const k = n / 4, ys0 = -Math.floor((k - 1) / 2), lo = ys0 - 1, hi = ys0 + k; return { body: [lo, lo, hi, hi], pos: i => i <= k ? { x: lo - 1, y: ys0 + i - 1, side: 'L' } : i <= 2 * k ? { x: ys0 + (i - k - 1), y: hi + 1, side: 'B' } : i <= 3 * k ? { x: hi + 1, y: ys0 + (k - (i - 2 * k)), side: 'R' } : { x: ys0 + (k - (i - 3 * k)), y: lo - 1, side: 'T' } }; }
  if (pk.kind === 'AXIAL') return { body: [-2, -1, 2, 1], pos: i => i === 1 ? { x: -3, y: 0, side: 'L' } : { x: 3, y: 0, side: 'R' } };
  return null;
}
function validatePackagePins(part, E) {
  const pk = part.symbol.pk, seen = new Map(), vis = part.pins.filter(p => !p.hidden);
  part.pins.forEach((p, i) => { if (p.hidden) return; if (!p.num) { E('pins[' + i + '].num', 'پکیج ' + pk.kind + pk.n + ' شماره‌ی پایه (num) می‌خواهد؛ هر پایه‌ی دیتاشیت یک num از ۱ تا ' + pk.n); return; } if (p.num < 1 || p.num > pk.n) { E('pins[' + i + '].num', 'num=' + p.num + ' خارج از ۱..' + pk.n); return; } if (seen.has(p.num)) E('pins[' + i + '].num', 'شماره‌ی ' + p.num + ' تکراری است (با «' + seen.get(p.num) + '»)'); else seen.set(p.num, p.n); });
  const missing = []; for (let i = 1; i <= pk.n; i++) if (!seen.has(i)) missing.push(i);
  if (missing.length && vis.every(p => p.num)) E('pins', 'پایه‌های شماره ' + missing.join(', ') + ' تعریف نشده‌اند؛ پایه‌های NC را هم با kind:"nc" بنویسید (دیتاشیت ' + pk.n + ' پایه دارد)');
}
