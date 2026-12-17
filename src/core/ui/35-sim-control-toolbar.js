/* ---------------- کنترل شبیه‌سازی ---------------- */
function setState(s) {
  ST.state = s; const el = $('#stState'); el.className = s; el.textContent = { stopped: 'متوقف', running: 'در حال اجرا', paused: 'مکث' }[s];
  $('#bRun').textContent = s === 'running' ? '● اجرا' : '▶ اجرا'; $('#bPause').disabled = s !== 'running'; $('#bStop').disabled = s === 'stopped'; ST.dirty = true;
}
/* ---- کد فرمورِ واردشده از بیرون: قبل از اولین اجرا تأیید بگیر (هش کد در localStorage می‌ماند؛ با ویرایش کد یا تأیید پاک می‌شود) ---- */
function codeHash(S0) { let h = 5381; const t = (S0.comps || S0).filter(c => DEFS[c.type] && DEFS[c.type].board).map(c => (c.props.code || '') + JSON.stringify(c.props.files || {})).join('\u0001'); for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return t.trim() ? String(h) : ''; }
function markImportedCode(n) { try { const h = codeHash(n); if (h) localStorage.setItem('volta-untrusted', h); } catch (e) { } }
function confirmImportedCode() { let u = null; try { u = localStorage.getItem('volta-untrusted'); } catch (e) { } if (!u || u !== codeHash(S)) return true; if (!confirm('این پروژه از بیرون وارد شده و شامل کد فرمور است.\nکد داخل همین صفحه اجرا می‌شود و فقط محدودیت‌های جزئی دارد؛ پروژه‌ی ناشناس را قبل از اجرا (برگه‌ی کد) بخوانید.\n\nاجرا شود؟')) return false; try { localStorage.removeItem('volta-untrusted'); } catch (e) { } return true; }
function startSim() {
  if (ST.state === 'paused') { setState('running'); return; } if (ST.state === 'running') return; if (!confirmImportedCode()) return;
  if (!S.comps.length) { toast('مدار خالی است'); return; }
  const model = buildModel(S);
  if (!model.hasGround) { toast('هیچ زمینی (GND) در مدار نیست — قطعه‌ی «زمین» را اضافه کنید.', 4500); return; }
  if (!model.N && !model.mcus.length) { toast('مدار قطعه‌ی قابل شبیه‌سازی ندارد'); return; }
  for (const m of model.mcus) { const err = m.compile(m.c.props.code); if (err) { showTab('code'); ST.codeId = m.c.id; refreshMcuList(); loadCode(); $('#codeMsg').className = 'err'; $('#codeMsg').textContent = m.c.name + ': ' + err; toast('خطا در کد ' + m.c.name, 4000); return; } m.start(); }
  const sim = new Sim(model); sim.trap = $('#selInt').value === 'trap'; ST.sim = sim; ST.elOf = new Map(); ST.elsOf = new Map(); sim.els.forEach(e => { if (e.c) { if (!ST.elOf.has(e.c.id)) ST.elOf.set(e.c.id, e); (ST.elsOf.get(e.c.id) || ST.elsOf.set(e.c.id, []).get(e.c.id)).push(e); } });
  ST.errShown = new Set(); ST.warn = new Set(); try { const cr = compatReport(S).flatMap(r => r.findings.filter(f => f.level === 'error').map(f => '🔧 ' + r.ref + (f.line ? ' (خط ' + f.line + ')' : '') + ': ' + f.msg)); cr.slice(0, 3).forEach(m => ST.warn.add(m)); } catch (e) { } $('#serial').textContent = ''; if (typeof netLogEl !== 'undefined') { netLogEl.textContent = ''; netShown = 0; } sim.recInt = 1e-5; ST.hold = false; $('#scHold').classList.remove('on');
  setState('running'); if (mcuComps().length && ST.tab !== 'serial' && model.mcus.length) { /* باز نگه‌داشتن تب فعلی */ }
}
function stopSim(silent) { if (!ST.sim && ST.state === 'stopped') return; ST.sim = null; ST.elOf = new Map(); setState('stopped'); $('#stTime').textContent = 't = 0 s'; $('#stRate').textContent = '—'; $('#stWarn').textContent = ''; S.comps.forEach(c => c.pressed = false); updLive(); ST.dirty = true; }
function toggleRun() { if (ST.state === 'running') setState('paused'); else startSim(); }
function advance(dtReal) {
  const sim = ST.sim; if (!sim) return; const speed = ST.speed;
  ST.dtScale = ST.dtScale || 1; sim.dt = ST.dtMode === 'auto' ? Math.min(clamp(Math.min(speed, 10) * dtReal / 300 * ST.dtScale, 2e-6, 1e-3), sim.autoDt || 1) : ST.dtFixed;
  sim.trap = $('#selInt').value === 'trap'; { const tv = parseFloat($('#inTemp').value); sim.temp = isFinite(tv) ? tv : 27; } sim.refresh();
  const win = +$('#scT').value * 10; sim.recInt = Math.max(sim.dt, win / 1500);
  const t0 = performance.now(), tStart = sim.t, target = sim.t + (isFinite(speed) ? dtReal * speed : 1e9); let n = 0;
  sim.beginFrame();
  while (sim.t < target) { if (!sim.step()) break; if ((++n & 7) === 0 && performance.now() - t0 > 11) break; }
  sim.endFrame(); if (ST.dtMode === 'auto') ST.dtScale = sim.itMax > 18 ? Math.max(.1, ST.dtScale * .5) : Math.min(1, ST.dtScale * 1.2);
  if (sim.error) { toast(sim.error, 6000); $('#stWarn').textContent = sim.error; stopSimKeep(); return; }
  const r = (sim.t - tStart) / Math.max(dtReal, 1e-3); ST.rate = ST.rate * .8 + r * .2;
  for (const e of sim.diodes) if (e.led && e.iAvg > e.rated * 2.5) ST.warn.add(e.c.name + ': جریان زیاد (' + fmtEng(e.iAvg, 'A') + ')'); else if (e.led) ST.warn.delete(e.c.name + ': جریان زیاد (' + fmtEng(e.iAvg, 'A') + ')');
}
function stopSimKeep() { setState('paused'); }
$('#inTemp').addEventListener('change', e => { const v = parseFloat(e.target.value); S.meta = S.meta || { sim: {} }; S.meta.sim = Object.assign({}, S.meta.sim, { temp: isFinite(v) ? v : 27 }); if (!isFinite(v)) e.target.value = 27; snapshot(); saveLocal(); if (ST.sim) ST.sim.temp = isFinite(v) ? v : 27; });
$('#bRun').addEventListener('click', startSim); $('#bPause').addEventListener('click', () => setState('paused')); $('#bStop').addEventListener('click', () => stopSim());
$('#selSpeed').addEventListener('change', e => { ST.speed = e.target.value === 'Infinity' ? Infinity : +e.target.value; });
$('#selDt').addEventListener('change', e => { if (e.target.value === 'auto') ST.dtMode = 'auto'; else { ST.dtMode = 'fix'; ST.dtFixed = +e.target.value; } });
function updStatus() {
  const sim = ST.sim; if (!sim) return;
  $('#stTime').textContent = 't = ' + fmtEng(sim.t, 's'); $('#stRate').textContent = 'سرعت ' + (ST.rate >= 10 ? ST.rate.toFixed(0) : ST.rate.toFixed(2)) + '× • dt ' + fmtEng(sim.dt, 's');
  $('#stInfo').textContent = 'گره‌ها: ' + sim.N + ' • قطعه: ' + S.comps.length;
  const w = [...ST.warn, ...sim.notes.values()]; if (sim.warn && sim.nonConv > Math.max(5, sim.steps * .002)) w.push('همگرایی ضعیف ×' + sim.nonConv); $('#stWarn').textContent = w.length ? '⚠ ' + w.join(' | ') : '';
}

/* ---------------- نوار ابزار ---------------- */
$('#tSel').addEventListener('click', () => setTool('select')); $('#tWire').addEventListener('click', () => setTool('wire'));
$('#bRot').addEventListener('click', rotateSel); $('#bDup').addEventListener('click', dupSel); $('#bDel').addEventListener('click', deleteSel);
$('#bUndo').addEventListener('click', () => undo(-1)); $('#bRedo').addEventListener('click', () => undo(1));
$('#zIn').addEventListener('click', () => zoomAt(CW / 2, CH / 2, 1.25)); $('#zOut').addEventListener('click', () => zoomAt(CW / 2, CH / 2, .8)); $('#zFit').addEventListener('click', fitView);
$('#bHeat').addEventListener('click', e => { ST.heat = !ST.heat; e.currentTarget.setAttribute('aria-pressed', ST.heat); e.currentTarget.classList.toggle('on', ST.heat); ST.dirty = true; });
$('#bNew').addEventListener('click', () => { if (S.comps.length && !confirm('مدار فعلی پاک شود؟')) return; setCircuit(newCircuit()); snapshot(); saveLocal(); });
$('#selEx').append(h('option', { value: '' }, 'مدارهای نمونه…'), ...EXAMPLES.map(e => h('option', { value: e.id }, e.name)));
$('#selEx').addEventListener('change', e => { if (e.target.value) loadExample(e.target.value); e.target.value = ''; });
function loadExample(id) {
  const ex = EXAMPLES.find(x => x.id === id); if (!ex) return; if (typeof closeSheets === 'function') closeSheets(); setCircuit(exampleCircuit(ex)); snapshot(); saveLocal(); fitView();
  const m = mcuComps()[0]; if (m) { ST.codeId = m.id; refreshMcuList(); }
  toast(ex.name + ' — ' + ex.note, 6500); $('#hint').textContent = ex.note;
}
function theme(t) { if (t) document.documentElement.setAttribute('data-theme', t); readCols(); buildPalette($('#palSearch') ? $('#palSearch').value : ''); ST.dirty = true; }
$('#bTheme').addEventListener('click', () => { const dark = document.documentElement.getAttribute('data-theme') ? document.documentElement.getAttribute('data-theme') === 'dark' : window.matchMedia('(prefers-color-scheme:dark)').matches; theme(dark ? 'light' : 'dark'); });
window.matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { if (!document.documentElement.getAttribute('data-theme')) theme(); });
function modal(title, body) { $('#modalTitle').textContent = title; const b = $('#modalBody'); b.textContent = ''; b.append(...[].concat(body)); $('#modal').classList.add('on'); }
$('#modalClose').addEventListener('click', () => $('#modal').classList.remove('on')); $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') $('#modal').classList.remove('on'); });
window.addEventListener('keydown', e => { if (e.key === 'Escape') $('#modal').classList.remove('on'); });
$('#bIO').addEventListener('click', () => {
  const ta = h('textarea', { 'aria-label': 'JSON مدار', spellcheck: 'false' }); ta.value = serial();
  modal('ذخیره و بازیابی مدار', [h('p', { class: 'muted' }, 'مدار به‌صورت خودکار در مرورگر ذخیره می‌شود. برای انتقال، متن زیر را کپی کنید یا متن مدار دیگری را جای‌گذاری و بارگذاری کنید.'), ta,
    h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: async () => { try { await navigator.clipboard.writeText(ta.value); toast('کپی شد'); } catch (e) { ta.select(); document.execCommand('copy'); toast('کپی شد'); } } }, 'کپی'),
      h('button', { class: 'btn', onclick: () => { try { setCircuit(loadJSON(ta.value)); snapshot(); saveLocal(); fitView(); $('#modal').classList.remove('on'); toast('مدار بارگذاری شد'); } catch (e) { toast('متن JSON نامعتبر است'); } } }, 'بارگذاری از متن'))]);
});
$('#bHelp').addEventListener('click', () => modal('راهنمای ولتالب', [
  h('h4', null, 'شروع سریع'), h('ul', null, h('li', null, 'از «مدارهای نمونه» یکی را باز کنید و ▶ اجرا را بزنید.'), h('li', null, 'قطعه را از فهرست انتخاب کنید و روی بوم کلیک کنید؛ برای چرخش R را بزنید.'), h('li', null, 'برای سیم‌کشی از روی پایه‌ی قطعه بکشید یا ابزار «سیم‌کشی» (W) را بزنید. سیم‌ها فقط افقی/عمودی‌اند و در هر نقطه‌ی شبکه که به هم برسند وصل می‌شوند.'), h('li', null, 'حداقل یک «زمین» لازم است (برد Arduino/ESP32 خودش زمین دارد).'), h('li', null, 'پراب را روی سیم بگذارید تا در اسیلوسکوپ ببینید.'), h('li', null, 'خط‌چین نارنجی = «پیوند مجازی» بین دو پایه (با نام، بدون سیم). با «مسیریابی خودکار» به سیم تبدیل می‌شود؛ شبیه‌سازی با هر دو کار می‌کند.'), h('li', null, 'دکمه‌ی «JSON / AI»: خروجی/ورودی JSON، API برای هوش مصنوعی و اجرای تست‌ها؛ «پروژه‌ها»: ذخیره، باز کردن، جدید و فایل JSON؛ «📄 دیتاشیت» در پنل ویژگی هر قطعه.')),
  h('h4', null, 'Arduino و ESP32'), h('ul', null, h('li', null, 'کد در تب «کد» ویرایش می‌شود: setup/loop، pinMode، digitalWrite/Read، analogRead/Write، delay، millis، Serial، tone، attachInterrupt، ledc*, dacWrite و …'), h('li', null, 'Uno: منطق ۵ ولت، ADC ده‌بیتی، PWM روی ۳٫۵٫۶٫۹٫۱۰٫۱۱. ESP32: منطق ۳٫۳ ولت، ADC دوازده‌بیتی، PWM روی هر پایه.'), h('li', null, 'کتابخانه‌ها: Servo، LiquidCrystal و LiquidCrystal_I2C، DHT، Adafruit_NeoPixel، Wire، EEPROM و WiFi مجازی. زبان‌ها: C++ (با عدد صحیح، سرریز، struct و enum)، MicroPython و JavaScript — فهرست کامل در «کتابخانه‌ها».'), h('li', null, 'ماژول‌ها (سروو، LCD، DHT، HC-SR04، NeoPixel) از روی اتصال واقعی پایه‌ها به برد شناسایی می‌شوند؛ اتصال یا آدرس I2C اشتباه هشدار می‌دهد.')),
  h('h4', null, 'مدل فیزیکی'), h('ul', null, h('li', null, 'تحلیل گره‌ای اصلاح‌شده (MNA) با روش نیوتن برای دیود/LED، BJT، ماسفت و آپ‌امپ؛ انتگرال‌گیری Backward Euler یا Trapezoidal.'), h('li', null, 'هر قطعه با کلیک انتخاب می‌شود و ولتاژ/جریان/توان آن در پنل ویژگی‌ها زنده نمایش داده می‌شود.'), h('li', null, 'شرایط اولیه صفر است (خازن‌ها خالی). تغییر ساختار مدار حین اجرا، شبیه‌سازی را ریست می‌کند؛ تغییر مقدارها زنده اعمال می‌شود.')),
  h('h4', null, 'چیدمان و موبایل'), h('ul', null, h('li', null, 'دکمه‌های ▤ ▥ ▂ ⛶ در نوار بالا: جمع/باز کردن پنل قطعات، ویژگی‌ها، پنل پایین و حالت تمرکز (فقط بوم). کلیدها: ', h('kbd', null, 'P'), ' ', h('kbd', null, 'I'), ' ', h('kbd', null, 'B'), ' ', h('kbd', null, 'F'), ' — انتخاب شما ذخیره می‌شود.'), h('li', null, 'در موبایل: نوار پایین سه پنل کشویی دارد (قطعات، ویژگی‌ها، نمودار و کد). قطعه را انتخاب و روی بوم بزنید؛ با لمس یک قطعه، نوار عملیات (ویژگی‌ها، چرخش، تکثیر، حذف) ظاهر می‌شود. با دو انگشت بزرگ‌نمایی و جابه‌جایی کنید؛ سایر تنظیمات در «☰ منو».')),
  h('h4', null, 'میانبرها'), h('p', null, h('kbd', null, 'Space'), ' اجرا/مکث  ', h('kbd', null, 'W'), ' سیم  ', h('kbd', null, 'V'), ' انتخاب  ', h('kbd', null, 'R'), ' چرخش  ', h('kbd', null, 'Del'), ' حذف  ', h('kbd', null, 'Ctrl+Z / Y'), ' بازگشت/جلو  ', h('kbd', null, 'Ctrl+D'), ' تکثیر  ', 'غلتک ماوس: بزرگنمایی • کشیدن فضای خالی: جابه‌جایی')]));
