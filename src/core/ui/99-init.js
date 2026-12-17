/* ---------------- راه‌اندازی ---------------- */
runHooks('ui.beforeInit'); readCols(); ST.tab = 'scope'; buildPalette(); initLayout(); renderInspector(); updHint(); setState('stopped');
try { const s = localStorage.getItem('voltalab.v1'); if (s) S = loadJSON(s); else S = exampleProject(EXAMPLES.find(e => e.id === 'uno-blink')); } catch (e) { S = exampleProject(EXAMPLES.find(e => e.id === 'uno-blink')); }
if (!S.comps.length && !S.wires.length) S = exampleProject(EXAMPLES.find(e => e.id === 'uno-blink'));
S.comps.forEach(c => { for (const p of DEFS[c.type].props) if (!(p.key in c.props)) c.props[p.key] = p.def; });
applySettings(S.meta); refreshMcuList(); snapshot(); resizeCanvas(); fitView(); requestAnimationFrame(t => { ST.last = t; frame(t); });
window.addEventListener('resize', () => { resizeCanvas(); });
