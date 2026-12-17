/* ---------------- صدا ---------------- */
const AUD = { ctx: null, osc: null, gain: null, on: false };
function audioToggle() {
  AUD.on = !AUD.on;
  if (AUD.on && !AUD.ctx) { try { AUD.ctx = new (window.AudioContext || window.webkitAudioContext)(); AUD.osc = AUD.ctx.createOscillator(); AUD.osc.type = 'square'; AUD.gain = AUD.ctx.createGain(); AUD.gain.gain.value = 0; AUD.osc.connect(AUD.gain); AUD.gain.connect(AUD.ctx.destination); AUD.osc.start(); } catch (e) { AUD.on = false; toast('صدا در این مرورگر پشتیبانی نمی‌شود'); } }
  if (AUD.ctx && AUD.ctx.state === 'suspended') AUD.ctx.resume();
  $('#bSnd').setAttribute('aria-pressed', AUD.on); $('#bSnd').classList.toggle('on', AUD.on);
}
function audioTick() {
  if (!AUD.ctx) return; let f = 0;
  if (AUD.on && ST.sim && ST.state === 'running') for (const e of ST.sim.buz) if (e.act && e.freq > 0) { f = e.freq; break; }
  const t = AUD.ctx.currentTime; if (f > 0) { AUD.osc.frequency.setTargetAtTime(Math.min(f, 6000), t, .01); AUD.gain.gain.setTargetAtTime(.03, t, .01); } else AUD.gain.gain.setTargetAtTime(0, t, .02);
}
$('#bSnd').addEventListener('click', audioToggle);
