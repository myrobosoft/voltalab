/* ---------------- model.spi → model.logic (دستگاه SPI برده با رفتار دقیق روی خطوط) ----------------
   دستگاه بر اساس لبه‌ی SCK بیت‌ها را از MOSI می‌گیرد (فیلدها) و روی MISO بیرون می‌دهد (قطعه‌ها) ؛ با SPI سخت‌افزاری و shiftIn/shiftOut یکسان کار می‌کند.
   in : [{name, bit, len}]          فیلدهای ورودی: بیت‌های stream (از لبه‌ی CS ، MSB اول) → متغیر name
   out: [{from, len, value}]        وقتی بیت شماره‌ی from رسید، عبارت value بارگذاری و len بیت MSB-اول روی MISO می‌رود
   on : [{at, when, do}]            وقتی تعداد بیت‌های دریافتی به at رسید (و when برقرار بود) دستورها اجرا می‌شود
   begin/end : دستورها هنگام فعال/غیرفعال شدن CS */
function spiToLogic(sp, E) {
  if (!sp || typeof sp !== 'object') { E('model.spi', 'spi شیء است'); return null; }
  const isName = v => typeof v === 'string' && v.length; for (const k of ['sck', 'cs']) if (!isName(sp[k])) E('model.spi.' + k, 'نام پایه‌ی ' + k + ' لازم است');
  if (!isName(sp.mosi) && !isName(sp.miso)) E('model.spi', 'حداقل یکی از mosi / miso لازم است'); if (sp.mosi !== undefined && !isName(sp.mosi)) E('model.spi.mosi', 'نام پایه'); if (sp.miso !== undefined && !isName(sp.miso)) E('model.spi.miso', 'نام پایه');
  const mode = sp.mode === undefined ? 0 : sp.mode; if (![0, 1, 2, 3].includes(mode)) E('model.spi.mode', 'mode ∈ 0..3 (CPOL/CPHA)'); const low = sp.csActive !== 'high'; if (sp.csActive !== undefined && !['low', 'high'].includes(sp.csActive)) E('model.spi.csActive', '"low" یا "high"');
  if (sp.bitOrder !== undefined && sp.bitOrder !== 'msb') E('model.spi.bitOrder', 'فقط "msb" پشتیبانی می‌شود');
  const samp = (mode === 0 || mode === 3) ? 'rising' : 'falling', act = low ? 'in(' + sp.cs + ') == 0' : 'in(' + sp.cs + ') == 1', gate = act + ' && ' + samp + '(' + sp.sck + ')';
  const st = Object.assign({ spiN: 0, spiL: 0, spiO: 0 }, sp.state && typeof sp.state === 'object' ? sp.state : {}); const on = [], begin = [], fields = [];
  (Array.isArray(sp.in) ? sp.in : sp.in === undefined ? [] : (E('model.spi.in', 'آرایه'), [])).forEach((f, i) => { const pp = 'model.spi.in[' + i + ']'; if (!f || !/^[A-Za-z_]\w*$/.test(f.name || '') || !Number.isInteger(f.bit) || f.bit < 0 || !Number.isInteger(f.len) || f.len < 1 || f.len > 24) { E(pp, '{ "name":"cmd", "bit":0, "len":8 } (len ۱ تا ۲۴)'); return; } if (st[f.name] !== undefined && !!['spiN', 'spiL', 'spiO'].includes(f.name) === false) E(pp + '.name', 'نام رزرو'); st[f.name] = 0; fields.push(f); });
  const capture = fields.map(f => f.name + ' = if(spiN >= ' + f.bit + ' && spiN < ' + (f.bit + f.len) + ', ' + f.name + ' * 2 + in(' + (sp.mosi || sp.miso) + '), ' + f.name + ')');
  begin.push('spiN = 0', 'spiL = 0', 'spiO = 0', ...fields.map(f => f.name + ' = 0'), ...(Array.isArray(sp.begin) ? sp.begin : []));
  const csOn = (low ? 'falling(' : 'rising(') + sp.cs + ')', csOff = (low ? 'rising(' : 'falling(') + sp.cs + ')';
  on.push({ when: csOn, do: begin });
  const outs = Array.isArray(sp.out) ? sp.out : sp.out === undefined ? [] : (E('model.spi.out', 'آرایه'), []);
  outs.forEach((o, i) => { const pp = 'model.spi.out[' + i + ']'; if (!o || !Number.isInteger(o.from) || o.from < 0 || !Number.isInteger(o.len) || o.len < 1 || o.len > 31 || typeof o.value !== 'string') { E(pp, '{ "from":14, "len":10, "value":"code" } (len ۱ تا ۳۱)'); return; } if (o.from === 0) on.push({ when: csOn, do: ['spiO = ' + o.value, 'spiL = ' + o.len] }); });
  on.push({ when: gate, do: [...capture, 'spiN = spiN + 1', 'spiL = if(spiL > 0, spiL - 1, 0)'] });
  outs.forEach(o => { if (o && o.from > 0 && typeof o.value === 'string') on.push({ when: gate + ' && spiN == ' + o.from, do: ['spiO = ' + o.value, 'spiL = ' + o.len] }); });
  (Array.isArray(sp.on) ? sp.on : sp.on === undefined ? [] : (E('model.spi.on', 'آرایه'), [])).forEach((h, i) => { const pp = 'model.spi.on[' + i + ']'; if (!h || !Number.isInteger(h.at) || h.at < 0 || !Array.isArray(h.do)) { E(pp, '{ "at":12, "when":"…", "do":["x = …"] }'); return; } on.push({ when: gate + ' && spiN == ' + h.at + (h.when ? ' && (' + h.when + ')' : ''), do: h.do }); });
  if (Array.isArray(sp.end) && sp.end.length) on.push({ when: csOff, do: sp.end });
  const lg = { state: st, on, vddDefault: sp.vddDefault === undefined ? 3.3 : sp.vddDefault, outputs: {} }; for (const k of ['vdd', 'gnd', 'rout', 'tpd', 'threshold']) if (sp[k] !== undefined) lg[k] = sp[k];
  if (isName(sp.miso)) lg.outputs[sp.miso] = { expr: 'if(spiL > 0, bit(spiO, spiL - 1), 0)', hiz: low ? 'in(' + sp.cs + ') == 1' : 'in(' + sp.cs + ') == 0' }; else lg.outputs[sp.sck] = { expr: '0', hiz: '1' };
  return lg;
}
