function mkD(c, a, b, extra) {
  return Object.assign({ k: 'D', c, a, b, Is: 1e-14, nVt: VT, vcrit: 0.7, vd: 0, led: false, rated: .02, acc: 0, accT: 0, iNow: 0, iAvg: 0, off: 0, G: new Float64Array(4), cv: new Float64Array(2) }, extra || {});
}
function buildModel(S0) {
  const S = filterHook('project.expand', S0), ext = {};
  const uf = new Map();
  const find = k => {
    let r = k;
    for (;;) { const p = uf.get(r); if (p === undefined) { uf.set(r, r); return r; } if (p === r) break; r = p; }
    let c = k; while (c !== r) { const n = uf.get(c); uf.set(c, r); c = n; }
    return r;
  };
  const uni = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) uf.set(ra, rb); };
  const pinKeys = new Map();
  for (const c of S.comps) {
    const d = DEFS[c.type];
    const ks = d.pins.map((_, i) => pinKeyOf(c, i));
    pinKeys.set(c.id, ks); ks.forEach(k => find(k));
  }
  for (const ks of wireConnKeys(S)) { find(ks[0]); for (let i = 1; i < ks.length; i++) uni(ks[0], ks[i]); }
  for (const L of S.links || []) { const a = resolvePin(S, L[0]), b = resolvePin(S, L[1]); if (a && b) uni(pinKeys.get(a.c.id)[a.i], pinKeys.get(b.c.id)[b.i]); }
  const cnt = new Map(), gnd = new Set();
  for (const c of S.comps) {
    if (c.type === 'PROBE') continue;
    const d = DEFS[c.type];
    pinKeys.get(c.id).forEach((k, i) => {
      const r = find(k); cnt.set(r, (cnt.get(r) || 0) + 1);
      if (d.pins[i].kind === 'gnd') gnd.add(r);
    });
  }
  const nodeOf = new Map(); let N = 0;
  const nodeForRoot = r => { if (gnd.has(r)) return -1; let n = nodeOf.get(r); if (n === undefined) { n = N++; nodeOf.set(r, n); } return n; };
  const els = [], mcus = [], probes = [];
  for (const c of S.comps) {
    const t = c.type, ks = pinKeys.get(c.id);
    const nd = i => nodeForRoot(find(ks[i]));
    switch (t) {
      case 'R': case 'LDR': case 'NTC': els.push({ k: 'R', c, a: nd(0), b: nd(1), g: 1e-3 }); break;
      case 'BUZZER': els.push({ k: 'R', c, a: nd(0), b: nd(1), g: 1 / 42, buz: true, hi: false, tr: 0, freq: 0, act: false, lastEdge: -1 }); break;
      case 'SW': case 'BTN': els.push({ k: 'SW', c, a: nd(0), b: nd(1), on: false }); break;
      case 'POT': els.push({ k: 'POT', c, a: nd(0), b: nd(1), w: nd(2), ga: 1, gb: 1 }); break;
      case 'C': els.push({ k: 'C', c, a: nd(0), b: nd(1), cap: 1e-7, vprev: 0, iprev: 0, g: 0, ieq: 0 }); break;
      case 'L': els.push({ k: 'L', c, a: nd(0), b: nd(1), ind: 1e-2, vprev: 0, iprev: 0, g: 0, ieq: 0 }); break;
      case 'V': case 'ACV': els.push({ k: 'V', c, a: nd(0), b: nd(1), r: -1, val: 0, wave: 'dc', amp: 0, freq: 1, off: 0, duty: .5 }); break;
      case 'I': els.push({ k: 'I', c, a: nd(0), b: nd(1), val: 0 }); break;
      case 'D': case 'LED': els.push(mkD(c, nd(0), nd(1), { led: t === 'LED' })); break;
      case 'ZENER': { const f = mkD(c, nd(0), nd(1)), r = mkD(c, nd(1), nd(0), { bd: true }); f.pair = r; els.push(f, r); break; }
      case 'RGB': { const k = nd(3); ['red', 'green', 'blue'].forEach((col, i) => els.push(mkD(c, nd(i), k, { led: true, ch: col }))); break; }
      case 'NPN': case 'PNP': { const e = { k: 'Q', c, nb: nd(0), nc: nd(1), ne: nd(2), s: t === 'NPN' ? 1 : -1, bf: 100, br: 2, Is: 1e-14, vcrit: VT * Math.log(VT / (Math.SQRT2 * 1e-14)), vbe: 0, vbc: 0, icN: 0, ibN: 0, G: new Float64Array(9), cv: new Float64Array(3) }; e.ns = [e.nc, e.nb, e.ne]; els.push(e); break; }
      case 'NMOS': case 'PMOS': { const e = { k: 'M', c, ng: nd(0), nd: nd(1), nsr: nd(2), s: t === 'NMOS' ? 1 : -1, vth: 2, kk: .5, idN: 0, G: new Float64Array(9), cv: new Float64Array(3), ns: [0, 0, 0] }; els.push(e); break; }
      case 'OPAMP': { const e = { k: 'OA', c, np: nd(0), nn: nd(1), no: nd(2), vmax: 12, vmin: -12, ioN: 0, vdl: 0, G: new Float64Array(9), cv: new Float64Array(3), ns: [0, 0, 0] }; e.ns = [e.no, e.np, e.nn]; els.push(e); break; }
      case 'MOTOR': els.push({ k: 'MOT', c, a: nd(0), b: nd(1), R: 8, L: 2e-3, J: 2e-6, ke: .006, bf: 1e-7, w: 0, i: 0, ang: 0, G: 0, ieq: 0 }); break;
      case 'RELAY': els.push({ k: 'RLY', c, c1: nd(0), c2: nd(1), nc: nd(2), com: nd(3), no: nd(4), rc: 70, vc: 5, eng: false, tchg: -1 }); break;
      case 'NOT': case 'AND': case 'OR': case 'NAND': case 'NOR': case 'XOR': {
        const one = t === 'NOT'; els.push({ k: 'GATE', c, g: t, ia: nd(0), ib: one ? -1 : nd(1), o: nd(one ? 1 : 2), vcc: 5, q: 0 }); break;
      }
      case 'T555': els.push({ k: 'T555', c, trig: nd(1), out: nd(2), rst: cnt.get(find(ks[3])) === 1 ? -4 : nd(3), vcc: nd(4), dis: nd(5), thr: nd(6), ctrl: nd(7), q: 0 }); break;
      case 'VREG': els.push({ k: 'VREG', c, in: nd(0), out: nd(1), vout: 5, drop: 2, vt: 0, iout: 0 }); break;
      case 'XFMR': els.push({ k: 'XF', c, a1: nd(0), b1: nd(1), a2: nd(2), b2: nd(3), Y: [0, 0, 0, 0], ie: [0, 0], i: [0, 0], L1: 5, L2: .05, M: .5, R1: 50, R2: 1 }); break;
      case 'BRIDGE': { const ac1 = nd(0), ac2 = nd(1), pl = nd(2), mi = nd(3); els.push(mkD(c, ac1, pl), mkD(c, ac2, pl), mkD(c, mi, ac1), mkD(c, mi, ac2)); break; }
      case 'TSENS': els.push({ k: 'TS', c, vs: nd(0), out: nd(1), tgt: 0, on: false, model: 'lm35', temp: 25 }); break;
      case 'JOY': els.push({ k: 'JOY', c, vcc: nd(1), x: nd(2), y: nd(3), sw: nd(4), tx: 0, ty: 0, px: .5, py: .5, swd: false }); break;
      case 'SEG7': { const k = nd(8), ca = c.props.kind === 'ca'; for (let i = 0; i < 8; i++) { const sn = nd(i); els.push(mkD(c, ca ? k : sn, ca ? sn : k, { led: true, ch: c.props.color, seg: i })); } break; }
      case 'SEG7X4': { const ca = c.props.kind === 'ca'; for (let d2 = 0; d2 < 4; d2++) { const dn = nd(8 + d2); for (let i = 0; i < 8; i++) { const sn = nd(i); els.push(mkD(c, ca ? dn : sn, ca ? sn : dn, { led: true, ch: c.props.color, seg: i, dig: d2 })); } } break; }
      case 'SR595': { const ix = n => DEFS.SR595.pins.findIndex(q => q.n === n), N = n => nd(ix(n)), fl = {}; ['OE', 'SRCLR', 'SER', 'SRCLK', 'RCLK'].forEach(n => { fl[n] = cnt.get(find(ks[ix(n)])) === 1; });
        els.push({ k: 'SR', c, ins: { SER: N('SER'), SRCLK: N('SRCLK'), RCLK: N('RCLK'), OE: N('OE'), SRCLR: N('SRCLR') }, fl, vcc: N('VCC'), outs: ['QA', 'QB', 'QC', 'QD', 'QE', 'QF', 'QG', 'QH'].map(N), sqhN: N('SQH'), sr: 0, st: 0, sqh: 0, lv: { ser: 0, sck: 0, rck: 0, clr: 1, oe: 0 }, tgt: new Array(9).fill(0), hz: new Array(9).fill(true), serSrc: null }); break; }
      case 'KEYPAD': els.push({ k: 'KPD', c, r: [0, 1, 2, 3].map(i => nd(i)), cc: [4, 5, 6, 7].map(i => nd(i)), down: new Array(16).fill(false) }); break;
      case 'ENC': els.push({ k: 'ENC', c, clk: nd(0), dt: nd(1), sw: nd(2), vp: nd(3), f: [0, 0], q: [], tm: 0, swd: false, total: 0 }); break;
      case 'STEPPER': els.push({ k: 'STP', c, a1: nd(0), a2: nd(1), b1: nd(2), b2: nd(3), R: 3.5, L: 3e-3, i1: 0, i2: 0, g: 0, ie1: 0, ie2: 0, th: 0, steps: 0, stall: false, maxrate: 1500, spr: 200 }); break;
      case 'L298N': { const fl = {}; ['ENA', 'ENB'].forEach((n, k) => { fl[k] = cnt.get(find(ks[4 + k])) === 1; }); els.push({ k: 'HBR', c, ins: [nd(0), nd(1), nd(2), nd(3)], en: [nd(4), nd(5)], fl, outs: [nd(6), nd(7), nd(8), nd(9)], vs: nd(10), tgt: [0, 0, 0, 0], hz: [true, true, true, true] }); break; }
      case 'SERVO': case 'LCD': case 'LCDI2C': case 'DHT': case 'HCSR04': case 'NEOPIXEL': case 'OLED': case 'TFT': case 'MPU6050': case 'BMP280': case 'DS3231': {
        const nodes = {}; DEFS[t].pins.forEach((p, i) => nodes[p.n] = nd(i));
        const st = (t === 'LCD' || t === 'LCDI2C') ? new LcdState(16, 2) : t === 'SERVO' ? { ang: 90, target: 90, hi: false, tr: 0 } : t === 'NEOPIXEL' ? { px: Array.from({ length: 8 }, () => [0, 0, 0]) } : t === 'OLED' ? new OledState() : t === 'TFT' ? (c.props.model === 'ili9341' ? new TftState(240, 320) : new TftState(128, 160)) : {};
        const fl = {}; DEFS[t].pins.forEach((p, i) => { fl[p.n] = cnt.get(find(ks[i])) === 1; }); els.push({ k: 'PER', kind: t, c, nodes, bound: {}, st, pw: false, fl, bl: true }); break;
      }
      case 'PROBE': probes.push({ c, n: nodeForRoot(find(ks[0])) }); break;
      default: {
        if (DEFS[t].board) {
          const mcu = new Mcu(c); mcus.push(mcu);
          DEFS[t].pins.forEach((p, i) => {
            const r = find(ks[i]);
            if (p.kind === 'io' && p.num != null) {
              const n = gnd.has(r) ? -1 : (cnt.get(r) === 1 ? -2 : nodeForRoot(r));
              mcu.pinNode.set(p.num, n); els.push({ k: 'PIN', mcu, num: p.num, n, dg: 0, dv: 0, lab: p.n });
            } else if ((p.kind === 'v5' || p.kind === 'v33') && !gnd.has(r) && cnt.get(r) > 1) {
              els.push({ k: 'PWR', n: nodeForRoot(r), v: p.kind === 'v5' ? 5 : 3.3 });
            }
          });
          const sp = DEFS[t].board.supply; if (sp) { const si = DEFS[t].pins.findIndex(p => p.n === sp.pin); if (si >= 0) { const r = find(ks[si]); mcu.supplyN = gnd.has(r) ? -1 : (cnt.get(r) === 1 ? -2 : nodeForRoot(r)); mcu.supplyMin = sp.min; } }   // قطع تغذیه (پروفایل supply)
        } else runHooks('build.component', { c, t, nd, ks, cnt, find, els, ext });
        break;
      }
    }
  }
  let M = N; for (const e of els) if (e.k === 'V') { if (e.a === e.b) e.skip = true; else e.r = M++; }
  const keyNode = new Map();
  for (const k of Array.from(uf.keys())) { const r = find(k); keyNode.set(k, gnd.has(r) ? -1 : (nodeOf.has(r) ? nodeOf.get(r) : -3)); }
  const names = new Array(N).fill(null).map((_, i) => 'N' + (i + 1));
  probes.forEach(p => { if (p.n >= 0) names[p.n] = p.c.name; });
  return { els, mcus, probes, N, M, keyNode, names, hasGround: gnd.size > 0, S: S0, S2: S, ext };
}
