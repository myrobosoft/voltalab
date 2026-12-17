#!/usr/bin/env python3
"""One-time helper: splits the former monolithic files into the src/ module tree (kept for reference)."""
import os, re, json, sys
SRC = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/parts'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/home/claude/voltalab/src'
rd = lambda p: open(os.path.join(SRC, p), encoding='utf-8').read().split('\n')
def wr(path, text):
    p = os.path.join(OUT, path); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'w', encoding='utf-8').write(text if text.endswith('\n') else text + '\n')
pieces = []
def cut(L, a, b, path, header=None):
    text = '\n'.join(L[a - 1:b]); wr(path, (header + '\n' if header else '') + text); pieces.append((a, b, path))
E = rd('engine.js')
# ---------- engine core ----------
cut(E, 1, 33, 'core/engine/00-util.js')
cut(E, 34, 113, 'core/engine/10-defs-base.js')
cut(E, 114, 150, 'core/engine/11-defs-more.js')
cut(E, 151, 165, 'core/engine/12-device-state.js')
cut(E, 166, 201, 'core/engine/20-netlist-helpers.js')
# 202..826 = part system -> plugin (written later with its own names)
cut(E, 202, 210, 'plugins/parts/engine/00-host-vars.js')
cut(E, 211, 359, 'plugins/parts/engine/10-expression.js')
cut(E, 360, 567, 'plugins/parts/engine/20-model.js')
cut(E, 568, 600, 'plugins/parts/engine/30-subckt.js')
cut(E, 601, 676, 'plugins/parts/engine/40-runtime.js')
cut(E, 677, 708, 'plugins/parts/engine/50-selftest.js')
cut(E, 709, 820, 'plugins/parts/engine/60-spice-import.js')
cut(E, 821, 826, 'plugins/parts/engine/70-docs-data.js')
cut(E, 827, 933, 'core/engine/21-build-model.js')
cut(E, 934, 976, 'core/engine/30-solver.js')
cut(E, 977, 1311, 'core/engine/31-sim.js')
cut(E, 1312, 1570, 'core/engine/40-cpp-transpiler.js')
cut(E, 1571, 1800, 'core/engine/41-py-transpiler.js')
# Mcu class split with @include
mcu_head = E[1800:1918]          # lines 1801..1918 (class head .. 'makeApi() {')
blocks = [(1919, 2141, '10-core'), (2142, 2173, '20-py-light'), (2174, 2285, '30-py-full'), (2286, 2373, '40-io-uart-i2c'), (2374, 2391, '50-rtos-timers'), (2392, 2472, '60-network-rtc-queue'), (2473, 2495, '70-keypad-final')]
for a, b, n in blocks: cut(E, a, b, 'core/engine/mcu-api/%s.js' % n)
tail = '\n'.join(E[1800:1918]) + '\n' + '\n'.join('//@include engine/mcu-api/%s.js' % n for _, _, n in blocks) + '\n' + '\n'.join(E[2495:2498])
wr('core/engine/42-mcu.js', tail)
cut(E, 2500, 2569, 'core/engine/50-project.js')
cut(E, 2570, 2673, 'core/engine/51-autoroute.js')
cut(E, 2674, 2785, 'core/engine/52-run-tests.js')
cut(E, 2786, 3061, 'core/engine/60-analysis.js')
# ---------- examples ----------
sk_starts = [k + 1 for k in range(3067, 4301) if re.match(r'^SK\.[A-Za-z0-9_]+ = ', E[k])]
bounds = [3068] + [sk_starts[int(len(sk_starts) * i / 5)] for i in range(1, 5)] + [4302]
for i in range(5):
    a, b = bounds[i], bounds[i + 1] - 1
    cut(E, a, b, 'core/examples/sketches/%02d-sketches.js' % (i + 1), '/* نمونه‌کدها (بخش %d از 5) */' % (i + 1) if i else None)
wr('core/examples/00-header.js', '\n'.join(E[3063:3066]) + '\n')
cut(E, 4302, 4327, 'core/examples/10-example-tools.js')
# EXAMPLES array
body_lines = E[4328:4724]          # after 'const EXAMPLES = [' (line 4328) up to before '];'
assert E[4327].startswith('const EXAMPLES = ['), E[4327][:40]
body = '\n'.join(body_lines)
starts = [m.start() for m in re.finditer(r'(?m)^  ,?\{\s*$', body)]
els = [body[starts[i]:(starts[i + 1] if i + 1 < len(starts) else len(body))] for i in range(len(starts))]
def norm(t):
    t = re.sub(r'^(\s*),\{', r'\1{', t, 1).rstrip()
    t = t.rstrip(',').rstrip() + ','
    return t
els = [norm(t) for t in els]
ids = [re.search(r"id: '([^']+)'", t).group(1) for t in els]
plug_ids = {'custom-parts'}
core_els = [(i, t) for i, t in zip(ids, els) if i not in plug_ids]
plug_els = [(i, t) for i, t in zip(ids, els) if i in plug_ids]
n = len(core_els); per = (n + 3) // 4
for k in range(4):
    chunk = core_els[k * per:(k + 1) * per]
    wr('core/examples/examples/%02d-examples.js' % (k + 1), '\n'.join(t for _, t in chunk))
wr('plugins/parts/examples/custom-parts.js', '/* مثال افزونه */\nEXAMPLES.push(' + plug_els[0][1].rstrip(',') + ');')
ex_main = 'const EXAMPLES = [\n' + '\n'.join('//@include examples/examples/%02d-examples.js' % (k + 1) for k in range(4)) + '\n];'
wr('core/examples/20-examples.js', ex_main)
cut(E, 4726, 4736, 'core/examples/30-example-project.js')
print('engine pieces', len(pieces), 'examples core', len(core_els), 'plugin', len(plug_els))
# ---------- UI ----------
M = rd('ui_main.js'); U2 = rd('ui2.js'); U3 = rd('ui3.js'); U4 = rd('ui4.js'); U5 = rd('ui5.js'); UI = rd('ui_init.js')
def cutu(L, a, b, path): cut(L, a, b, path)
cutu(M, 1, 27, 'core/ui/00-base.js'); cutu(M, 28, 39, 'core/ui/01-utils.js'); cutu(M, 40, 98, 'core/ui/10-draw-basic.js'); cutu(M, 99, 147, 'core/ui/11-draw-comp.js')
cutu(U2, 1, 137, 'core/ui/12-draw-parts.js'); cutu(U2, 138, 169, 'core/ui/13-draw-parts2.js')
cutu(M, 148, 220, 'core/ui/20-canvas.js'); cutu(M, 221, 284, 'core/ui/21-edit-history.js'); cutu(M, 285, 383, 'core/ui/22-pointer-keys.js')
cutu(M, 384, 407, 'core/ui/30-palette.js'); cutu(M, 408, 498, 'core/ui/31-inspector-tabs.js'); cutu(M, 499, 583, 'core/ui/32-scope.js'); cutu(M, 584, 612, 'core/ui/33-code-editor.js'); cutu(M, 613, 634, 'core/ui/34-serial-measure.js')
cutu(M, 635, 710, 'core/ui/35-sim-control-toolbar.js'); cutu(M, 711, len(M), 'core/ui/36-frame-loop.js')
cutu(U2, 170, 246, 'core/ui/40-datasheet.js'); cutu(U2, 247, 282, 'core/ui/41-libs.js'); cutu(U2, 283, 313, 'core/ui/42-projects.js'); cutu(U2, 314, 356, 'core/ui/43-ai-api.js'); cutu(U2, 357, len(U2), 'core/ui/44-audio.js')
cutu(U3, 1, 117, 'core/ui/50-analysis-controls.js'); cutu(U3, 118, len(U3), 'core/ui/51-analysis-plot.js')
cutu(U4, 1, 60, 'core/ui/60-layout.js'); cutu(U4, 61, len(U4), 'core/ui/61-network-tab.js')
cutu(UI, 1, len(UI), 'core/ui/99-init.js')
cutu(U5, 1, len(U5), 'plugins/parts/ui/10-builder.js')
# ---------- head ----------
H = rd('head.html')
cut(H, 1, 8, 'core/head/00-open.html'); cut(H, 9, 38, 'core/head/10-style-theme.css'); cut(H, 39, 97, 'core/head/11-style-main.css')
cut(H, 98, 98, 'plugins/parts/style/pb-mobile.css')
cut(H, 99, 243, 'core/head/12-style-panels.css'); cut(H, 244, len(H), 'core/head/20-markup.html')
open(os.path.join(OUT, '_order.json'), 'w').write(json.dumps(pieces))
