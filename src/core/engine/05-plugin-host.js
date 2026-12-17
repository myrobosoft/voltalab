/* =====================================================================
   میزبان افزونه‌ها (Plugin Host)
   هسته فقط «نقطه‌های اتصال» را تعریف می‌کند؛ افزونه‌ها (src/plugins/*) به آن‌ها وصل می‌شوند.
   اگر هیچ افزونه‌ای بارگذاری نشود، هسته کامل و مستقل کار می‌کند.
   مستند: docs/PLUGIN_API.md
   ===================================================================== */
const CORE_VERSION = '1.0';
const HOOKS = {};                 // name → [fn]
const PLUGINS = [];               // {id,name,version,description,...}
const ELEMENTS = {};              // kind → {nl, stamp, stampNL, post, refresh, current}  (المان‌های حل‌کننده)
const EXT_CHECKS = [];            // (ck, r, env) → true اگر چک را پردازش کرد
const CLI_FLAGS = {};             // '--flag' → {arg, help, run(opt, value)}
const PLUGIN_API = {};            // متدهایی که به VoltaLab (API هوش مصنوعی) اضافه می‌شود
function hook(name, fn) { (HOOKS[name] = HOOKS[name] || []).push(fn); }
function runHooks(name, ...a) { for (const f of HOOKS[name] || []) f(...a); }
function filterHook(name, v, ...a) { for (const f of HOOKS[name] || []) { const r = f(v, ...a); if (r !== undefined) v = r; } return v; }
function registerPlugin(meta) { if (PLUGINS.some(p => p.id === meta.id)) throw new Error('افزونه‌ی تکراری: ' + meta.id); PLUGINS.push(Object.assign({ version: '1.0.0', requires: CORE_VERSION }, meta)); }
function registerElement(kind, handler) { ELEMENTS[kind] = handler; }
function registerCheck(fn) { EXT_CHECKS.push(fn); }
function registerCliFlag(flag, def) { CLI_FLAGS[flag] = def; }
function registerApi(obj) { Object.assign(PLUGIN_API, obj); if (typeof window !== 'undefined' && window.VoltaLab) Object.assign(window.VoltaLab, obj); }
function listPlugins() { return PLUGINS.map(p => ({ id: p.id, name: p.name, version: p.version, description: p.description })); }
