/* =====================================================================
   گزارش سازگاری کد با برد واقعی (تحلیل ایستا)
   کدی که در شبیه‌ساز اجرا می‌شود ممکن است روی برد/کامپایلر واقعی خطا بدهد یا رفتار دیگری داشته باشد.
   خروجی: [{ level:'error'|'warn'|'info', line, msg, fix }]
   ===================================================================== */
function analyzeCompat(code, lang, type, files) {
  const d = DEFS[type], F = []; if (!d || !d.board || !code) return F; const b = d.board, fam = b.family, label = d.label;
  if (lang === 'py') { const cp = String(code).replace(/#[^\n]*/g, m => ' '.repeat(m.length)); cp.split('\n').forEach((l, i) => { if (/^\s*yield\b|=\s*yield\b/.test(l)) F.push({ level: 'error', line: i + 1, msg: 'generator (yield) در شبیه‌ساز MicroPython پشتیبانی نمی‌شود (روی برد واقعی مشکلی ندارد)', fix: 'با لیست یا حلقه بازنویسی کنید' }); }); return F; }
  if (lang !== 'cpp') return F;
  const src = assembleSources(code, files, lang), blank = m => m.replace(/[^\n]/g, ' '), clean = src.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/\/\/[^\n]*/g, blank);
  const lineAt = i => src.slice(0, i).split('\n').length, add = (level, i, msg, fix) => F.push({ level, line: i == null ? null : lineAt(i), msg, fix: fix || '' });
  const scan = (re, fn) => { re.lastIndex = 0; let m; while ((m = re.exec(clean))) fn(m); };
  const isAvr = fam === 'avr', isEsp = fam === 'esp32';
  // ---- API مخصوص برد دیگر ----
  if (isAvr) {
    scan(/\b(WiFi|WiFiClient|WiFiServer|HTTPClient|PubSubClient|BluetoothSerial|ESP)\s*[.:]|\b(xTaskCreate\w*|vTaskDelay|xQueue\w+|xSemaphore\w+|ledc\w+|dacWrite|touchRead|analogReadResolution|analogWriteResolution|timerBegin|timerAlarm\w+|SPIFFS|LittleFS|Preferences|hw_timer_t)\b/g, m => add('error', m.index, '«' + (m[1] || m[2]) + '» فقط روی ESP32 (و بعضی بردهای ARM) وجود دارد؛ روی ' + label + ' کامپایل نمی‌شود', 'برای Uno/Nano/Mega از کتابخانه‌های AVR استفاده کنید یا برد را ESP32 بگیرید'));
    if (type !== 'MEGA') scan(/\bSerial([123])\b/g, m => add('error', m.index, 'Serial' + m[1] + ' روی ' + label + ' وجود ندارد (فقط Mega چند پورت سخت‌افزاری دارد)', 'از SoftwareSerial استفاده کنید'));
  } else {
    scan(/#\s*include\s*<avr\/[^>]*>|\b(?:_delay_(?:ms|us)|DDR[B-D]|PORT[B-D]|PIN[B-D])\b/g, m => { if (fam === 'stm32' && /^PIN/.test(m[0])) return; add('error', m.index, '«' + m[0].replace(/\s+/g, ' ') + '» مخصوص AVR (Uno/Nano) است و روی ' + label + ' کامپایل نمی‌شود', 'از digitalWrite یا ثبات‌های همان تراشه استفاده کنید'); });
  }
  // ---- ساختارهای C++ که این شبیه‌ساز هنوز نمی‌پذیرد (روی برد واقعی کامپایل می‌شوند) ----
  const lim = (i, what) => add('error', i, what + ' هنوز در شبیه‌ساز پشتیبانی نمی‌شود (روی برد واقعی/Arduino IDE کامپایل می‌شود)', 'برای شبیه‌سازی با متغیر سراسری/آرایه بازنویسی کنید');
  scan(/(?<![\w)\]]\s*)\*\s*\w+\s*(?:\+\+|--)(?!\s*[;)\]])/g, m => lim(m.index, 'حساب اشاره‌گر (' + m[0].replace(/\s+/g, '') + ')'));   // *p++ (اشاره‌گر به متغیر ساده پشتیبانی می‌شود، حساب اشاره‌گر نه)
  scan(/\bunion\s+\w*\s*\{/g, m => lim(m.index, 'union'));
  // ---- تفاوت معنایی (کامپایل می‌شود ولی رفتار فرق دارد) ----
  scan(/\[\s*=\s*\]|\[\s*[A-Za-z_]\w*\s*(?:,\s*[A-Za-z_]\w*\s*)*\]\s*\([^)]*\)\s*(?:mutable\s*)?\{/g, m => { if (/\[\s*[&]/.test(m[0]) && !/[=]/.test(m[0])) return; add('warn', m.index, 'capture با مقدار ([=] یا [x]) در شبیه‌ساز مثل ارجاع رفتار می‌کند: تغییر بعدیِ متغیر در لامبدا دیده می‌شود (در C++ واقعی نه)', 'در صورت نیاز مقدار را در متغیر محلیِ جدا کپی کنید'); });
  scan(/\btemplate\s*</g, m => add('warn', m.index, 'در template نوع‌ها در شبیه‌ساز حذف می‌شوند: سرریز نوع‌های کوچک (uint8_t ، int ۱۶بیتی AVR) داخل آن اعمال نمی‌شود', 'نوع را صریح بنویسید یا نتیجه را cast کنید'));
  // ---- شماره‌ی پایه‌ها ----
  const nums = new Set(d.pins.filter(p => p.kind === 'io' && p.num !== undefined).map(p => p.num));
  scan(/\b(pinMode|digitalWrite|digitalRead|analogWrite)\s*\(\s*(\d+)\s*[,)]/g, m => {
    const n = +m[2]; if (nums.size && !nums.has(n)) add('error', m.index, 'پایه‌ی ' + n + ' روی ' + label + ' وجود ندارد', 'شماره‌ی پایه را با نقشه‌ی برد تطبیق دهید');
    else if (m[1] === 'analogWrite' && b.pwm && !b.pwm.includes(n)) add('warn', m.index, 'پایه‌ی ' + n + ' روی ' + label + ' PWM سخت‌افزاری ندارد؛ analogWrite فقط ۰ یا ۱ می‌دهد', 'پایه‌ای از لیست PWM برد انتخاب کنید' + (b.pwm.length ? ': ' + b.pwm.join(', ') : ''));
    if (isEsp) {
      if (n >= 6 && n <= 11) add('error', m.index, 'GPIO' + n + ' به حافظه‌ی فلش ESP32 وصل است و قابل‌استفاده نیست', 'از GPIO دیگری استفاده کنید');
      if (n >= 34 && n <= 39 && (m[1] === 'digitalWrite' || m[1] === 'analogWrite')) add('error', m.index, 'GPIO' + n + ' فقط ورودی است و خروجی نمی‌دهد', 'برای خروجی از GPIO دیگری استفاده کنید');
      if ([0, 2, 5, 12, 15].includes(n)) add('info', m.index, 'GPIO' + n + ' پایه‌ی راه‌اندازی (strapping) است؛ سطح آن هنگام بوت می‌تواند بوت را مختل کند (دیتاشیت ESP32 §2.4: GPIO0 ، GPIO2 ، GPIO5 ، MTDI=GPIO12 ، MTDO=GPIO15)');
    }
  });
  if (isEsp) {
    scan(/pinMode\s*\(\s*(34|35|36|37|38|39)\s*,\s*(OUTPUT|OUTPUT_OPEN_DRAIN)/g, m => add('error', m.index, 'GPIO' + m[1] + ' فقط ورودی است', ''));
    if (/\bWiFi\s*\.\s*begin\b/.test(clean)) scan(/analogRead\s*\(\s*(0|2|4|12|13|14|15|25|26|27)\s*\)/g, m => add('warn', m.index, 'GPIO' + m[1] + ' روی ADC2 است و هنگام فعال بودن WiFi مقدار معتبر نمی‌دهد', 'از پایه‌های ADC1 (32..39) استفاده کنید'));
    if (/\banalogRead\s*\(/.test(clean)) add('info', null, 'ADC واقعی ESP32 ایده‌آل نیست: بین تراشه‌ها ±۶٪ اختلاف و غیرخطی؛ با تضعیف ۱۱dB بالای حدود ۲٫۴۵V دقت بدتر می‌شود و خطای کل تا ±۶۰mV است (دیتاشیت §4.1.2 ، جدول ۷–۸)؛ شبیه‌ساز خطی و ایده‌آل است', 'در پروژه‌ی واقعی کالیبره و میانگین‌گیری کنید');
    if (/\bEEPROM\s*\./.test(clean) && !/EEPROM\s*\.\s*begin\s*\(/.test(clean)) add('warn', null, 'روی ESP32 قبل از EEPROM.read/write باید EEPROM.begin(اندازه) و بعد از نوشتن EEPROM.commit() بیاید', '');
  }
  // ---- AVR: عدد صحیح ۱۶بیتی ، RAM ، ISR ----
  if (isAvr) {
    scan(/\b(?:unsigned\s+)?int\s+\w+\s*=\s*(millis|micros)\s*\(/g, m => add('warn', m.index, 'int روی AVR ۱۶بیتی است؛ مقدار ' + m[1] + '() (۳۲بیتی) بعد از ' + (m[1] === 'millis' ? '۳۲ ثانیه' : '۳۲ میلی‌ثانیه') + ' سرریز می‌شود', 'از unsigned long استفاده کنید'));
    scan(/\bint\s+\w+\s*=\s*(\d{5,})\b/g, m => { if (+m[1] > 32767) add('warn', m.index, 'مقدار ' + m[1] + ' در int ۱۶بیتی AVR جا نمی‌شود (حداکثر ۳۲۷۶۷)', 'از long یا unsigned long استفاده کنید'); });
    const sz = { char: 1, byte: 1, uint8_t: 1, int8_t: 1, bool: 1, boolean: 1, int: 2, short: 2, uint16_t: 2, int16_t: 2, word: 2, long: 4, float: 4, double: 4, uint32_t: 4, int32_t: 4 }; let ram = 200;
    scan(/\b(unsigned\s+)?(char|byte|uint8_t|int8_t|bool|boolean|int|short|uint16_t|int16_t|word|long|float|double|uint32_t|int32_t)\s+\w+\s*\[\s*(\d+)\s*\]/g, m => { ram += sz[m[2]] * +m[3]; });
    scan(/\b(?:Serial\d?|lcd|display|oled)\s*\.\s*(?:print|println|write)\s*\(\s*"([^"\n]*)"/g, m => { ram += m[1].length + 1; });
    scan(/\bString\s+\w+/g, () => { ram += 14; });
    const total = type === 'MEGA' ? 8192 : 2048;
    if (ram > total * .9) add('error', null, 'مصرف تخمینی RAM ≈ ' + ram + ' از ' + total + ' بایت — روی برد واقعی احتمالاً تمام می‌شود', 'رشته‌ها را با F("…") در فلش نگه دارید، آرایه‌ها را کوچک‌تر کنید، String را کنار بگذارید');
    else if (ram > total * .6) add('warn', null, 'مصرف تخمینی RAM ≈ ' + ram + ' از ' + total + ' بایت (بیش از ۶۰٪)', 'رشته‌های print را با F("…") بنویسید');
    if ((clean.match(/\bString\b/g) || []).length >= 3) add('info', null, 'کلاس String روی AVR هیپ را پراکنده می‌کند و بعد از ساعت‌ها اجرا می‌تواند هنگ کند', 'از آرایه‌ی char استفاده کنید');
  }
  // ---- ISR ----
  scan(/attachInterrupt\s*\(\s*(?:digitalPinToInterrupt\s*\(\s*\w+\s*\)|\w+)\s*,\s*(\w+)\s*,/g, m => {
    const fm = new RegExp('\\bvoid\\s+' + m[1] + '\\s*\\(\\s*(?:void)?\\s*\\)\\s*\\{').exec(clean); if (!fm) return; let depth = 1, i = fm.index + fm[0].length; const st = i; while (i < clean.length && depth) { const ch = clean[i++]; if (ch === '{') depth++; else if (ch === '}') depth--; } const body = clean.slice(st, i);
    if (/\bdelay\s*\(/.test(body)) add('error', fm.index, 'delay() داخل ISR «' + m[1] + '» روی برد واقعی کار نمی‌کند (وقفه‌ها غیرفعال‌اند و زمان نمی‌گذرد)', 'فقط یک پرچم volatile بگذارید و کار را در loop انجام دهید');
    if (/\bSerial\s*\./.test(body)) add('warn', fm.index, 'Serial داخل ISR «' + m[1] + '» روی برد واقعی می‌تواند هنگ یا ناقص چاپ کند', 'پرچم بگذارید و در loop چاپ کنید');
    if (/\bWire\s*\./.test(body)) add('error', fm.index, 'Wire داخل ISR «' + m[1] + '» روی برد واقعی کار نمی‌کند', '');
  });
  // ---- عمومی ----
  if (/\bSerial\s*\.\s*(print|println|write|printf)\b/.test(clean) && !/\bSerial\s*\.\s*begin\b/.test(clean)) add('warn', null, 'Serial.begin() فراموش شده؛ روی برد واقعی چیزی چاپ نمی‌شود (شبیه‌ساز چاپ می‌کند)', 'Serial.begin(9600) در setup بیفزایید');
  if (/\bWire\s*\.\s*(beginTransmission|requestFrom)\b/.test(clean) && !/\bWire\s*\.\s*begin\b/.test(clean)) add('warn', null, 'Wire.begin() فراموش شده', '');
  if (b.adcBits >= 12) scan(/map\s*\(\s*analogRead\s*\([^)]*\)\s*,\s*0\s*,\s*1023\b/g, m => add('warn', m.index, label + ' ADC ' + b.adcBits + ' بیتی دارد (۰ تا ' + ((1 << b.adcBits) - 1) + ')؛ حد بالای map باید ' + ((1 << b.adcBits) - 1) + ' باشد', ''));
  else scan(/map\s*\(\s*analogRead\s*\([^)]*\)\s*,\s*0\s*,\s*4095\b/g, m => add('warn', m.index, label + ' ADC ' + b.adcBits + ' بیتی دارد (۰ تا ۱۰۲۳)؛ حد بالای map باید ۱۰۲۳ باشد', ''));
  const sev = { error: 0, warn: 1, info: 2 }; return F.sort((a, c) => sev[a.level] - sev[c.level] || (a.line || 0) - (c.line || 0));
}
function compatReport(S0) {
  const out = []; for (const c of S0.comps) { if (!DEFS[c.type] || !DEFS[c.type].board) continue; const f = analyzeCompat(c.props.code || '', c.props.lang || 'cpp', c.type, c.props.files); out.push({ ref: c.name, type: c.type, board: DEFS[c.type].label, findings: f }); }
  return out;
}
