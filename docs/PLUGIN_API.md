# VoltaLab Plugin API (core 1.0)

> **خلاصه (فارسی):** هسته‌ی ولتالب فقط شبیه‌ساز و رابط اصلی را دارد؛ قابلیت‌های اضافه (مثل «قطعه‌ساز») افزونه‌اند. افزونه یک پوشه در `src/plugins/<id>/` است با فایل `plugin.json` و ماژول‌های JS/CSS که هنگام ساخت (`python3 build.py`) به فایل نهایی اضافه می‌شود. افزونه فقط از «نقطه‌های اتصال» مستند‌شده‌ی زیر استفاده می‌کند؛ اگر حذف شود هسته بدون خطا کار می‌کند (`python3 build.py --no-plugins`).

A plugin is a folder `src/plugins/<id>/`. At build time its files are concatenated into the same single-file outputs as the core (`dist/voltalab.html`, `dist/voltalab-cli.js`). Everything lives in one JavaScript scope, so a plugin can call any core function — but it should **only rely on the extension points listed here**; those are the stable contract.

Scaffold one: `python3 tools/new-plugin.py my-plugin` · build: `python3 build.py` · test: `node tests/run-all.js`.

## 1. Layout and manifest

```
src/plugins/my-plugin/
  plugin.json            manifest (required)
  engine/*.js            runs in the browser AND in the CLI (no DOM here!)
  examples/*.js          may push entries into EXAMPLES
  ui/*.js                browser only (DOM, canvas, palette, modals)
  style/*.css            injected into the page <style>
  docs/ templates/ schema/ ...   data files used through build directives
  tests/*.test.js        run by tests/run-all.js when the plugin is in the build
```

```json
{ "id": "my-plugin", "name": "My plugin", "version": "1.0.0", "description": "…",
  "requires": { "core": ">=1.0" },
  "engine": ["engine/10-main.js"], "examples": [], "ui": ["ui/10-ui.js"], "style": [] }
```
`requires.core` is checked by `build.py`. File lists are concatenated **in the given order**.

### Load order (one script)
`core engine → core examples → plugin engine → plugin examples → core UI → plugin UI → UI init`
So plugin engine code can use `DEFS`, `D()`, `P()`, `EXAMPLES`, helpers; plugin UI code can use `h`, `$`, `modal`, `toast`, `GROUPS`, `DRAW`, `DOC`, `VoltaLab`.

### Build directives (resolved inside any source file, relative to the module root)
| directive | result |
|---|---|
| `//@include path` | the file's text (recursive) — use it to split one big class/array into files |
| `//@text NAME path` | `const NAME = "<file text>";` |
| `//@json NAME path` | `const NAME = <parsed JSON>;` |
| `//@jsondir NAME dir` | `const NAME = [<all *.json in dir, sorted>];` |

## 2. Host API (always available)

| function | purpose |
|---|---|
| `registerPlugin({id,name,version,description})` | announce the plugin (shows in `VoltaLab.plugins()` / help). Call it first in your engine entry file |
| `hook(name, fn)` | subscribe to a hook (§3) |
| `registerElement(kind, handler)` | add a solver element kind (§4) |
| `registerCheck(fn)` | add a test-check type (§5) |
| `registerCliFlag(flag, {arg, help, run})` | add a CLI option (§6) |
| `registerApi(obj)` | add methods to `VoltaLab` (browser) and `PLUGIN_API` (Node tests) |
| `listPlugins()` | loaded plugins |

## 3. Hooks

| hook | type | arguments → return | called from |
|---|---|---|---|
| `project.expand` | filter | `(S) → S'` | start of `buildModel`: return a modified shallow copy of the project (e.g. replace composite parts by primitives). Don't mutate `S` |
| `build.component` | action | `({c, t, nd, ks, cnt, find, els, ext})` | for every component whose type has no built-in builder. `c` component, `t` type, `nd(i)` node index of pin *i* (−1 = ground), `cnt.get(find(ks[i]))` = number of connections of pin *i*, push solver elements into `els`, keep plugin data in `ext` (returned as `model.ext`) |
| `project.export` | filter | `(out, S) → out` | end of `exportProject` — add your own keys |
| `project.import` | filter | `(o) → o` | start of `normalizeProject` — register things the project needs (before components are validated) |
| `cli.after` | action | `(opt) → exitCode \| undefined` | after CLI arguments are parsed; return a number to stop and exit |
| `ui.beforeInit` | action | `()` | UI start, **before** the palette is built (restore saved libraries here) |
| `ai.guide` | filter | `(text) → text` | `aiGuide()` / `--ai-guide`: append your own guide sections for AI assistants |

`filterHook(name, value, ...args)` and `runHooks(name, ...args)` are what the core calls; you may define your own hooks the same way.

## 4. Solver elements — `registerElement(kind, handler)`

An element object is plain data: `{ k: kind, c: component, ... }` that you push into `els` from `build.component`. The handler tells the solver how to use it (all optional):

| field | meaning |
|---|---|
| `nl: true` | element is non-linear → the solver iterates (Newton) and calls `stampNL` each iteration |
| `stampNL(sim, e)` | stamp the linearisation using `sim.dev(nodes[], G[n*n], c[n])` (KCL: `G·V + c = 0`, row *i* belongs to `nodes[i]`; node −1 = ground). Return `true` if the step was voltage-limited |
| `stamp(sim, e, A, b, M)` | linear stamp into the MNA matrix `A` (row-major, size `M`) and RHS `b` (`A[n*M+n] += g`, `b[n] += i`) once per step |
| `post(sim, e)` | after the step is solved (read `sim.x[node]`, `sim.t`, `sim.dt`, `sim.temp`; update state) |
| `refresh(e)` | props changed at run-time (sliders): recompute cached parameters |
| `current(e)` | current to display/measure |

Other useful fields: `sim.V(node)` voltage, `sim.dt`, `sim.t`, `sim.vt` (thermal voltage). Elements of kinds that are not registered are ignored by the solver.

**I²C devices** (read by `Wire` code on any MCU): set `e.i2c = { sda: 'PINNAME', scl: 'PINNAME', address, read(ptr, n, sim) → [bytes], write(ptr, bytes, sim) }` on a `PER` element (`{k:'PER', kind: type, c, nodes: {PIN: node}, bound:{}, st:{}, pw:false, fl:{}, bl:true}`).

**Boards (MCUs)**: a `DEFS[type]` with a `board` profile (`family, vcc, adcBits, pwm, led, i2c, spi, console, uarts, names, alias, langs, avrRegs, hal …` — documented at the top of `engine/15-board-profiles.js`) is a firmware-running board: it gets the code editor, the Arduino/MicroPython/JS runtime and works in the palette group `mcu`. Pins carry `num` (GPIO number seen by firmware; `kind:'io'`), optional `alias` names, and kinds `gnd`/`v5`/`v33` (supplies). The `parts` plugin builds such defs from JSON (`model.mcu`).

**Component definitions** you add to `DEFS[type]` (same shape as built-ins: `label, group, prefix, pins[{x,y,n,kind}], bb, props, lbl`) may also carry: `plugin: '<id>'`, `dyn(sim, c)` (live data given to the drawing code), and you set `DRAW[type] = (g, c, d) => …` in UI code.

## 5. Test checks — `registerCheck(fn)`
`fn(ck, r, env) → true` if handled. `ck` = the check object from JSON, `r` = result to fill (`r.got`, `r.pass`), `env = {sim, S, model, inr}` where `inr(v)` tests `ck.min/ck.max`.

## 6. CLI flags — `registerCliFlag('--name', {arg: true|false, help: 'text', run(opt, value)})`
`run` may return a number (exit code) to finish immediately, otherwise the value is stored by your function on `opt` and used in a `cli.after` hook. `help` is printed under *Plugin options*. Unknown `--options` are rejected by the core.

## 7. UI helpers (browser only)
`h(tag, attrs, ...children)` DOM builder · `$`/`$$` selectors · `modal(title, nodes)` · `toast(msg, ms)` · `GROUPS` (palette groups `[id, title]` — `GROUPS.push(['mine','گروه من'])`) · `DRAW[type]` · `DOC(type, text, specs, notes)` datasheet entry · `buildPalette()` · `renderInspector()` · `ST` global state · `S` current project · `$('#gFile').append(button)` toolbar. Persist data with `localStorage` keys prefixed `voltalab.<plugin>.`.

## 8. Writing tests
`tests/*.test.js` inside your plugin; `const V = require('../../../../tests/lib.js')` gives the built CLI as a library (`V.runProject`, `V.makeBuilder`, `V.PLUGIN_API`, …) plus `check(name, cond)` and `summary(title)`. `node tests/run-all.js` runs the core regression and each test file of every plugin present in the build.

## 9. Rules of thumb
* Engine files must not touch `document`/`window` (they also run in Node).
* Don't change core files from a plugin; if you need a new extension point, add it to the core host and document it here.
* Plugins execute with the full privileges of the page. Only build plugins you trust. (Data such as part JSON is **not** code: the parts plugin never evaluates scripts.)
* Keep every file under ~50 KB; split with `//@include`.
