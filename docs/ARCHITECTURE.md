# VoltaLab — source architecture

The program is shipped as **two single files** (`voltalab.html` for the browser, `voltalab-cli.js` for Node/AI pipelines) but is *developed* as ~100 small modules that `build.py` stitches together.

```
voltalab/
  build.py                  build tool (python3 build.py [--plugins a,b | --no-plugins] [--out dir] [--check] [--sizes])
  tools/new-plugin.py       scaffold a plugin
  src/
    core/
      manifest.json         ordered file lists (engine, examples, head, ui, cli)
      engine/               simulator (runs in browser + Node)
        00-util  05-plugin-host  10..14-defs-* (incl. STM32 boards)  15-board-profiles  20-netlist-helpers  21-build-model  22-drivers  30-solver  31-sim
        40-cpp-transpiler  41-py-transpiler  42-mcu (+ mcu-api/*.js included into one class)
        50-project  51-autoroute  52-run-tests  55-ai-docs  60-analysis
      examples/             sketches/*.js (firmware samples), examples/*.js (circuits), tools
      ui/                   browser UI: base, draw*, canvas, edit, pointer, palette, inspector, scope, code, serial,
                            toolbar/sim-control, datasheet, libs, projects, AI API, audio, analysis, layout, network tab, init
      head/                 HTML skeleton + CSS (theme, main, panels, markup)
      cli/                  CLI entry (flag registry)
      docs/                 PROJECT_GUIDE.md — the prompt-only guide for AI assistants (embedded; `VoltaLab.aiGuide()`, `--ai-guide`)
    plugins/
      parts/                the "Custom Part Builder" plugin (see its README)
  tests/                    lib.js (loads the built CLI) · examples.test.js · run-all.js
  docs/                     ARCHITECTURE.md · PLUGIN_API.md
  dist/                     build output (voltalab.html, voltalab-cli.js)
```

## Layers
1. **Plugin host** (`engine/05-plugin-host.js`) — the only place where the core is open to extension: hooks, element registry, check registry, CLI flag registry, API registry.
2. **Engine core** — pure functions/classes, no DOM: component definitions → netlist/MNA model (`buildModel`) → `Sim` (Newton, trapezoid/BE) → analyses (AC, DC, noise, FFT, sweeps, Monte-Carlo) → firmware runtimes (`Mcu`: C++/MicroPython/JS transpilers + Arduino/ESP32/Pico libraries) → project I/O, auto-route, test runner.
3. **UI core** — canvas editor, palette/inspector, scope, analysis panels, responsive layout; reads the engine through `S` (project) and `ST.sim`.
4. **Plugins** — extra features through the host only. Removing a plugin never breaks the core: `python3 build.py --no-plugins`.

## Splitting rules (keep files small)
* One concern per file, ideally < 30 KB (hard limit 50 KB). `python3 build.py --sizes` lists the largest files.
* A class that must stay one class (e.g. `Mcu.makeApi`) is split with `//@include` — the build expands the includes textually, so the output is identical to a single file.
* Large data (docs, JSON schema, templates) lives in real data files and is embedded with `//@text` / `//@json` / `//@jsondir`.
* Example firmware and circuits are chunked (`examples/sketches/0N-sketches.js`, `examples/examples/0N-examples.js`); add new ones to the last chunk.

## Adding things
| I want to… | do this |
|---|---|
| add a component | `D('TYPE', {...})` in `engine/10-defs-base.js` / `11-defs-more.js`, a builder case in `21-build-model.js`, stamping in `31-sim.js`, a `DRAW.TYPE` in `ui/12-draw-parts*.js`, a `DOC()` in `ui/40-datasheet.js` |
| add an Arduino/ESP library | a block in `engine/mcu-api/*.js` (inside `makeApi`), add the class name to the transpiler class lists, a line in `ui/41-libs.js`, a sample sketch |
| add an example | a new entry in the last `examples/examples/0N-examples.js` (+ a sketch in `sketches/`), with `meta.tests` — `node tests/run-all.js` then covers it |
| add a feature that others may not want | write a plugin (`docs/PLUGIN_API.md`) |

## Build outputs
* `voltalab.html` — head + CSS (core + plugin styles) + one `<script>` (engine, examples, plugin engine, UI, plugin UI, init). Works offline; publishable as a single artifact.
* `voltalab-cli.js` — engine + examples + plugin engine + CLI; also usable as a library (`require`) by tests and the Python wrapper (`voltalab.py`).
