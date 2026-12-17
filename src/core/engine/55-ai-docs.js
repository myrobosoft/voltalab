/* راهنمای کامل برای هوش مصنوعی: متن راهنما + فرمت + کاتالوگ + جدول بردها (+ بخش‌های افزونه‌ها) */
//@text PROJECT_GUIDE docs/PROJECT_GUIDE.md
function boardTable() {
  const rows = []; for (const [t, d] of Object.entries(DEFS)) { if (!d.board) continue; const b = d.board; rows.push('### ' + t + ' — ' + d.label + '\nfamily=' + b.family + ', logic=' + b.vcc + ' V, ADC=' + b.adcBits + ' bit, languages=' + b.langs.join('/') + (b.led && b.led.pin >= 0 ? ', LED_BUILTIN=' + b.led.pin + (b.led.activeLow ? ' (active low)' : '') : '') + '\npins: ' + d.pins.filter(p => !p.hidden).map(p => p.n).join(' ')); }
  return rows.join('\n\n');
}
function aiGuide(S0) {
  const cat = catalog(), compact = {}; for (const [k, v] of Object.entries(cat)) compact[k] = { pins: v.pins, props: v.props.map(p => p.key + (p.options ? '[' + p.options.join('|') + ']' : '') + (p.default !== undefined && p.default !== '' ? '=' + p.default : '')) };
  let out = PROJECT_GUIDE + '\n\n---\n# Project JSON format (reference)\n' + FORMAT_DOC + '\n\n---\n# Boards\n' + boardTable() + '\n\n---\n# Component catalog (type → pins, props)\n```json\n' + JSON.stringify(compact) + '\n```\n';
  out = filterHook('ai.guide', out);
  if (S0) out += '\n---\n# Current project\n```json\n' + JSON.stringify(exportProject(S0), null, 1) + '\n```\n';
  return out;
}
