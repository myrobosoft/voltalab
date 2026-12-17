/* ---------------- تب شبکه ---------------- */
const netLogEl = h('pre', { id: 'netLog' }, 'لاگ شبکه (WiFi / HTTP / MQTT) پس از اجرا این‌جا می‌آید.');
const netCfg = h('textarea', { id: 'netCfg', spellcheck: 'false', 'aria-label': 'پیکربندی شبکه‌ی مجازی' });
let netBuilt = false, netShown = 0;
function netDefaultCfg() { return JSON.stringify({ networks: [{ ssid: 'SimNet', password: '12345678' }, { ssid: 'Wokwi-GUEST', password: '' }], latency: 0.03, http: { 'sim.local/hello': { hello: 'سلام از ولتالب' } }, feeds: [{ topic: 'voltalab/demo/temp', every: 2, payload: '{rand:20-30}' }] }, null, 2); }
function netRefresh() {
  const pane = $('#p-net'); if (!netBuilt) { netBuilt = true; pane.append(h('div', { id: 'netWrap' }, netLogEl, h('div', { id: 'netSide' },
    h('b', null, 'شبکه‌ی مجازی (JSON)'), h('div', { class: 'muted', style: 'font-size:11px;line-height:1.7' }, 'networks: فهرست SSID/رمز • http: «دامنه/مسیر» → پاسخ (رشته/JSON یا {code,body}) • feeds: انتشار دوره‌ای MQTT با {rand:a-b} ، {n} ، {t} • brokers • latency. تغییرات از اجرای بعدی اعمال می‌شود.'), netCfg,
    h('div', { class: 'actions', style: 'margin:0' }, h('button', { class: 'btn sm', onclick: netApply }, 'اعمال'), h('button', { class: 'btn sm', onclick: () => { netCfg.value = netDefaultCfg(); } }, 'نمونه'), h('button', { class: 'btn sm', onclick: () => { netLogEl.textContent = ''; netShown = 0; if (ST.sim) ST.sim.net.log.length = 0; } }, 'پاک‌کردن لاگ')))));
  }
  netCfg.value = S.meta && S.meta.network ? JSON.stringify(S.meta.network, null, 2) : netDefaultCfg();
}
function netApply() { try { const o = JSON.parse(netCfg.value); S.meta = S.meta || { sim: {} }; S.meta.network = o; snapshot(); saveLocal(); toast('پیکربندی شبکه ذخیره شد — از اجرای بعدی اعمال می‌شود'); } catch (e) { toast('JSON نامعتبر: ' + e.message, 5000); } }
function pumpNet() {
  if (ST.tab !== 'net' || !netBuilt) return; const sim = ST.sim; if (!sim) return; const L = sim.net.log;
  if (L.length < netShown) { netLogEl.textContent = ''; netShown = 0; } if (L.length === netShown) return;
  const atEnd = netLogEl.scrollTop + netLogEl.clientHeight >= netLogEl.scrollHeight - 8;
  netLogEl.textContent += L.slice(netShown).map(x => '[' + x.t.toFixed(2).padStart(7) + ' s] ' + x.who.padEnd(6) + ' ' + x.msg).join('\n') + '\n'; netShown = L.length; if (atEnd) netLogEl.scrollTop = netLogEl.scrollHeight;
}
