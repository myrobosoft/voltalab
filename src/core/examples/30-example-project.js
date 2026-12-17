/* تنظیمات همراه هر مثال: سرعت شبیه‌سازی ، گام ، انتگرال‌گیر ، اسکوپ ، تب ؛ هر مثال با تنظیم خودش باز می‌شود */
const EXAMPLE_SCOPE_TRIG = { rc: 'rise', rect: 'rise', opamp: 'rise', 'thd-clip': 'rise', rlc: 'rise', lowpass2: 'rise', 555: 'rise', 'gate-and': 'rise', 'power-supply': 'rise', 'motor-pwm': 'rise' };
function exampleProject(ex) {
  const n = ex.build(); n.meta = n.meta || { sim: {} }; const sc = ex.scope || {};
  const hasMcu = n.comps.some(c => MCU_TYPES.includes(c.type)), hasProbe = n.comps.some(c => c.type === 'PROBE');
  const prints = n.comps.some(c => MCU_TYPES.includes(c.type) && /Serial\d?\s*\.\s*(print|println|printf|write)|print\s*\(/.test(String(c.props.code || '')));
  const t = sc.t || 1e-3, spd = hasMcu ? 1 : (t <= 20e-6 ? .01 : t <= 200e-6 ? .1 : t <= .2 ? 1 : 10);
  n.meta.sim = Object.assign({ speed: spd, dt: 'auto', integrator: 'be' }, ex.sim || {}, n.meta.sim || {});
  n.meta.scope = Object.assign({ t, v: sc.v || 2, trig: EXAMPLE_SCOPE_TRIG[ex.id] || 'off' }, sc, n.meta.scope || {});
  n.meta.ui = Object.assign({ tab: ex.tab || ((prints && !hasProbe) ? 'serial' : 'scope') }, n.meta.ui || {}); return n;
}
