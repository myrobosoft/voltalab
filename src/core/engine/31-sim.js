class Sim {
  constructor(model) {
    this.mod = model; this.N = model.N; this.M = model.M; const M = this.M;
    this.A = new Float64Array(M * M); this.b = new Float64Array(M); this.x = new Float64Array(M);
    this.Aw = new Float64Array(M * M); this.bw = new Float64Array(M); this.xn = new Float64Array(M);
    this.LU = new Float64Array(M * M); this.cA = new Float64Array(M * M); this.piv = new Int32Array(M);
    this.cacheOK = false;
    this.t = 0; this.dt = 50e-6; this.trap = false; this.error = null; this.nonConv = 0; this.steps = 0; this.warn = '';
    this.els = model.els; this.mcus = model.mcus;
    this.nl = this.els.filter(e => e.k === 'D' || e.k === 'Q' || e.k === 'M' || e.k === 'OA' || (ELEMENTS[e.k] && ELEMENTS[e.k].nl)); this.hasOA = this.nl.some(e => e.k === 'OA'); this.damp = this.nl.some(e => e.k === 'OA' || e.k === 'Q' || e.k === 'M'); this.gs = 1; this.itMax = 0; this.itLast = 0;
    this.reac = this.els.filter(e => e.k === 'C' || e.k === 'L');
    this.diodes = this.els.filter(e => e.k === 'D');
    this.probes = model.probes;
    this.ts = new Float64Array(CAP); this.vs = this.probes.map(() => new Float32Array(CAP));
    this.head = 0; this.count = 0; this.recInt = 1e-5; this.nextRec = 0;
    const K_ = k => this.els.filter(e => e.k === k);
    { const nc = (model.S && model.S.meta && model.S.meta.network) || {}; const cfg = Object.assign({ networks: [{ ssid: 'SimNet', password: '12345678' }, { ssid: 'Wokwi-GUEST', password: '' }, { ssid: 'VoltaLab', password: '' }], latency: .03, http: {}, feeds: [], brokers: ['broker.sim.local', 'test.mosquitto.org', 'broker.hivemq.com', 'mqtt.eclipseprojects.io', 'broker.emqx.io'] }, nc);
      this.net = { cfg, log: [], clients: [], mq: [], retained: {}, feeds: (cfg.feeds || []).map(f => Object.assign({}, f, { next: +f.every || 5, n: 0 })) }; }
    this.uq = []; this.xfs = K_('XF'); this.tss = K_('TS'); this.joys = K_('JOY'); this.srs = K_('SR'); this.kpds = K_('KPD'); this.encs = K_('ENC'); this.evMap = new Map();
    for (const e of this.srs) for (const pin in e.ins) { const nn = e.ins[pin]; if (nn >= 0) { if (!this.evMap.has(nn)) this.evMap.set(nn, []); this.evMap.get(nn).push({ e, pin }); } }
    for (const e of this.srs) { const f = this.srs.find(x => x !== e && x.sqhN >= 0 && x.sqhN === e.ins.SER); if (f) e.serSrc = f; }
    this.xel = this.els.filter(e => ELEMENTS[e.k]); this.notes = new Map(); this.pinEls = this.els.filter(e => e.k === 'PIN'); this.udev = this.els.filter(e => ELEMENTS[e.k] && ELEMENTS[e.k].rx); this.stps = K_('STP'); this.hbrs = K_('HBR'); this.mots = K_('MOT'); this.rlys = K_('RLY'); this.gates = K_('GATE'); this.t555 = K_('T555'); this.vregs = K_('VREG'); this.pers = K_('PER');
    this.servos = this.pers.filter(e => e.kind === 'SERVO'); this.buz = this.els.filter(e => e.buz);
    for (const e of this.pers) for (const pn in e.nodes) { const node = e.nodes[pn]; if (node < 0) continue; for (const m of this.mcus) { for (const [num, n] of m.pinNode) if (n === node) { e.bound[pn] = { m, num }; break; } if (e.bound[pn]) break; } }
    const sm = model.S && model.S.meta && model.S.meta.sim; this.temp = sm && isFinite(parseFloat(sm.temp)) ? parseFloat(sm.temp) : 27; this.vt = VT;
    this.refresh();
    for (const m of this.mcus) m.attach(this);
  }
  V(n) { return n >= 0 ? this.x[n] : 0; }
  refresh() {
    const Tk = this.temp + 273.15, T0 = 300.15; this.vt = 8.617333e-5 * Tk; const dT = this.temp - 27;
    for (const e of this.els) {
      const p = e.c ? e.c.props : null;
      switch (e.k) {
        case 'R': {
          let r;
          if (e.c.type === 'R') r = parseVal(p.value, 1000);
          else if (e.c.type === 'BUZZER') r = 42;
          else if (e.c.type === 'LDR') r = 1e6 * Math.pow(10, -3 * clamp(+p.light / 100, 0, 1));
          else { const T = (+p.temp) + 273.15, r25 = parseVal(p.r25, 1e4), B = parseVal(p.beta, 3950); r = r25 * Math.exp(B * (1 / T - 1 / 298.15)); }
          if (e.c.type === 'R') r *= 1 + parseVal(p.tc, 0) * 1e-6 * dT;
          e.g = 1 / Math.max(r, 1e-3); break;
        }
        case 'SW': e.on = e.c.type === 'SW' ? !!p.closed : !!e.c.pressed; break;
        case 'POT': { const rt = Math.max(parseVal(p.value, 1e4), 1), pos = clamp(+p.pos / 100, 0, 1); e.ga = 1 / Math.max(rt * pos, 0.01); e.gb = 1 / Math.max(rt * (1 - pos), 0.01); break; }
        case 'C': e.cap = Math.max(parseVal(p.value, 1e-7), 1e-15); break;
        case 'L': e.ind = Math.max(parseVal(p.value, 1e-2), 1e-12); break;
        case 'V':
          if (e.c.type === 'V') { e.wave = 'dc'; e.val = parseVal(p.value, 5); }
          else { e.wave = p.wave || 'sine'; e.amp = parseVal(p.amp, 5); e.freq = Math.max(parseVal(p.freq, 1000), 1e-6); e.off = parseVal(p.offset, 0); e.duty = clamp(parseVal(p.duty, 50) / 100, .001, .999); }
          break;
        case 'I': e.val = parseVal(p.value, .01); break;
        case 'D': {
          let vf, n;
          if (e.bd) { vf = .7; n = 1.8; e.off = Math.max(parseVal(p.vz, 5.1) - .7, .1); }
          else if (e.led) { vf = (LEDC[e.ch || p.color] || LEDC.red).vf; n = 2; e.rated = Math.max(parseVal(p.rated, .02), 1e-4); }
          else if (p.model === 'schottky') { vf = .32; n = 1.1; } else { vf = .70; n = 1.8; }
          if (!e.led && !e.bd && p.n && parseVal(p.n, 0) > .5) n = parseVal(p.n, n);
          { const isU = (!e.led && !e.bd && p.is) ? parseVal(p.is, 0) : 0, r = Tk / T0, eg = e.led ? vf + .55 : (p.model === 'schottky' ? .69 : 1.11); e.Is = (isU > 0 ? isU : diodeIs(vf, n)) * Math.exp(eg / (n * VT) * (r - 1)) * Math.pow(r, 3 / n); e.nVt = n * this.vt; e.vcrit = e.nVt * Math.log(e.nVt / (Math.SQRT2 * e.Is)); } break;
        }
        case 'Q': { e.bf = Math.max(parseVal(p.beta, 100), 1); const r = Tk / T0; e.Is = ((p.is && parseVal(p.is, 0) > 0) ? parseVal(p.is, 0) : 1e-14) * Math.exp(1.11 / VT * (r - 1)) * Math.pow(r, 3); e.vcrit = this.vt * Math.log(this.vt / (Math.SQRT2 * e.Is)); e.bf *= Math.pow(r, 1.5); break; }
        case 'M': e.vth = Math.abs(parseVal(p.vth, 2)) - 2e-3 * dT; e.kk = Math.max(parseVal(p.k, .5), 1e-6); break;
        case 'MOT': { const vr = parseVal(p.vr, 6), rpm = parseVal(p.rpm, 8000), R = Math.max(parseVal(p.r, 8), .1), wnl = Math.max(rpm * 2 * Math.PI / 60, 1), i0 = .03; e.R = R; e.L = Math.max(parseVal(p.l, 2e-3), 1e-6); e.J = Math.max(parseVal(p.j, 2e-6), 1e-9); e.ke = Math.max((vr - i0 * R) / wnl, 1e-6); e.bf = e.ke * i0 / wnl; break; }
        case 'KPD': e.down = (e.c.keysDown || []).slice(); break;
        case 'XF': { const n = parseVal(p.n, .1); e.L1 = Math.max(parseVal(p.lp, 5), 1e-6); e.L2 = e.L1 * n * n; e.M = Math.min(Math.max(parseVal(p.k, .99), 0), .9999) * Math.sqrt(e.L1 * e.L2); e.R1 = Math.max(parseVal(p.rp, 50), 1e-3); e.R2 = Math.max(parseVal(p.rs, 1), 1e-3); break; }
        case 'TS': e.model = p.model || 'lm35'; e.temp = +p.temp; break;
        case 'JOY': e.px = clamp(+p.x, 0, 100) / 100; e.py = clamp(+p.y, 0, 100) / 100; e.swd = !!e.c.pressed; break;
        case 'ENC': { const qd = e.c.encQ || []; while (qd.length) { const d3 = qd.shift(); e.q.push(...(d3 > 0 ? [[1, 0], [1, 1], [0, 1], [0, 0]] : [[0, 1], [1, 1], [1, 0], [0, 0]])); e.total += d3; } e.swd = !!e.c.pressed; break; }
        case 'STP': e.R = Math.max(parseVal(p.r, 3.5), .05); e.L = Math.max(parseVal(p.l, 3e-3), 1e-6); e.maxrate = Math.max(parseVal(p.maxrate, 1500), 1); e.spr = Math.max(parseVal(p.spr, 200), 4); break;
        case 'RLY': e.rc = Math.max(parseVal(p.rcoil, 70), 1); e.vc = parseVal(p.vcoil, 5); break;
        case 'GATE': e.vcc = parseVal(p.vcc, 5); break;
        default: { const X = ELEMENTS[e.k]; if (X && X.refresh) X.refresh(e); break; }
        case 'VREG': e.vout = parseVal(p.vout, 5); e.drop = parseVal(p.drop, 2); break;
        case 'OA': e.vmax = parseVal(p.vmax, 12); e.vmin = parseVal(p.vmin, -12); if (e.vmax <= e.vmin) e.vmax = e.vmin + 1e-3; break;
      }
    }
    this.autoDt = autoDtFor(this);
  }
  sg(a, c, g) {
    const A = this.A, M = this.M;
    if (a >= 0) { A[a * M + a] += g; if (c >= 0) A[a * M + c] -= g; }
    if (c >= 0) { A[c * M + c] += g; if (a >= 0) A[c * M + a] -= g; }
  }
  si(from, to, i) { if (from >= 0) this.b[from] -= i; if (to >= 0) this.b[to] += i; }
  dev(ns, G, c) {
    const M = this.M, A = this.Aw, b = this.bw, n = ns.length;
    for (let i = 0; i < n; i++) {
      const r = ns[i]; if (r < 0) continue;
      b[r] -= c[i];
      for (let j = 0; j < n; j++) { const cc = ns[j]; if (cc >= 0) A[r * M + cc] += G[i * n + j]; }
    }
  }
  stampNL(e) {
    const V = n => n >= 0 ? this.x[n] : 0;
    switch (e.k) {
      default: { const X = ELEMENTS[e.k]; if (X && X.stampNL) return X.stampNL(this, e); return false; }
      case 'D': {
        let vd = V(e.a) - V(e.b) - e.off; const lim = pnjlim(vd, e.vd, e.nVt, e.vcrit); const limited = lim !== vd; vd = lim; e.vd = vd;
        const ex = Math.exp(Math.min(vd / e.nVt, 100)), id = e.Is * (ex - 1), gd = e.Is * ex / e.nVt + GMIN, c0 = id - gd * (vd + e.off);
        const G = e.G, cv = e.cv; G[0] = gd; G[1] = -gd; G[2] = -gd; G[3] = gd; cv[0] = c0; cv[1] = -c0;
        this.dev(e.dn || (e.dn = [e.a, e.b]), G, cv); return limited;
      }
      case 'Q': {
        const s = e.s, vb = V(e.nb), vc = V(e.nc), ve = V(e.ne), Is = e.Is, bf = e.bf, br = e.br;
        let vbe = s * (vb - ve), vbc = s * (vb - vc);
        const VT = this.vt, l1 = pnjlim(vbe, e.vbe, VT, e.vcrit), l2 = pnjlim(vbc, e.vbc, VT, e.vcrit);
        const limited = l1 !== vbe || l2 !== vbc; vbe = l1; vbc = l2; e.vbe = vbe; e.vbc = vbc;
        const ef = Math.exp(Math.min(vbe / VT, 100)), er = Math.exp(Math.min(vbc / VT, 100));
        const If = Is * (ef - 1), Ir = Is * (er - 1), gf = Is * ef / VT + GMIN, gr = Is * er / VT + GMIN, br1 = 1 + 1 / br;
        const Ic = If - Ir * br1, Ib = If / bf + Ir / br;
        const dcbe = gf, dcbc = -gr * br1, dbbe = gf / bf, dbbc = gr / br;
        const G = e.G;
        G[0] = -dcbc; G[1] = dcbe + dcbc; G[2] = -dcbe;
        G[3] = -dbbc; G[4] = dbbe + dbbc; G[5] = -dbbe;
        G[6] = -(G[0] + G[3]); G[7] = -(G[1] + G[4]); G[8] = -(G[2] + G[5]);
        const cc = s * (Ic - dcbe * vbe - dcbc * vbc), cb = s * (Ib - dbbe * vbe - dbbc * vbc);
        e.cv[0] = cc; e.cv[1] = cb; e.cv[2] = -(cc + cb); e.icN = s * Ic; e.ibN = s * Ib;
        this.dev(e.ns, G, e.cv); return limited;
      }
      case 'M': {
        const sg = e.s; let nd = e.nd, nsr = e.nsr; let vd = V(nd), vs = V(nsr);
        if (sg * (vd - vs) < 0) { const t = nd; nd = nsr; nsr = t; const tv = vd; vd = vs; vs = tv; }
        const vgs = sg * (V(e.ng) - vs), vds = sg * (vd - vs), vov = vgs - e.vth, kk = e.kk, lam = 0.02;
        let id = 0, gm = 0, gds = 1e-9;
        if (vov > 0) {
          const f = 1 + lam * vds;
          if (vds < vov) { id = kk * (2 * vov * vds - vds * vds) * f; gm = kk * 2 * vds * f; gds = kk * ((2 * vov - 2 * vds) * f + (2 * vov * vds - vds * vds) * lam) + 1e-9; }
          else { id = kk * vov * vov * f; gm = 2 * kk * vov * f; gds = kk * vov * vov * lam + 1e-9; }
        }
        const G = e.G; G.fill(0);
        G[0] = gds; G[1] = -(gm + gds); G[2] = gm; G[3] = -G[0]; G[4] = -G[1]; G[5] = -G[2];
        const c = sg * (id - gm * vgs - gds * vds); e.cv[0] = c; e.cv[1] = -c; e.cv[2] = 0; e.idN = sg * id;
        e.ns[0] = nd; e.ns[1] = nsr; e.ns[2] = e.ng;
        this.dev(e.ns, G, e.cv); return false;
      }
      case 'OA': {
        const vdRaw = V(e.np) - V(e.nn), mid = (e.vmax + e.vmin) / 2, half = (e.vmax - e.vmin) / 2, A0 = 1e4 * (this.gs || 1), knee = half / A0;
        const lim = Math.max(3 * knee, .25 * Math.abs(e.vdl)), vd = e.vdl + clamp(vdRaw - e.vdl, -lim, lim), limited = Math.abs(vdRaw - vd) > 1e-9 + 1e-6 * Math.abs(vdRaw); e.vdl = vd;
        const th = Math.tanh(A0 * vd / half), T = mid + half * th, Tg = A0 * (1 - th * th) + 1e-2, gr = 1 / 75;
        const G = e.G; G.fill(0); G[0] = gr; G[1] = -Tg * gr; G[2] = Tg * gr;
        e.cv[0] = -(T - Tg * vd) * gr; e.cv[1] = 0; e.cv[2] = 0; e.ioN = (V(e.no) - T) * gr;
        this.dev(e.ns, G, e.cv); return limited;
      }
    }
    return false;
  }
  step() {
    const dt = this.dt, t0 = this.t, t1 = t0 + dt, M = this.M, N = this.N, A = this.A, b = this.b;
    if (!this.dc) for (const m of this.mcus) m.run(t0);
    A.fill(0); b.fill(0);
    for (let i = 0; i < N; i++) A[i * M + i] += GMIN;
    for (const e of this.els) {
      switch (e.k) {
        case 'R': this.sg(e.a, e.b, e.g); break;
        case 'SW': this.sg(e.a, e.b, e.on ? 100 : 1e-12); break;
        case 'POT': this.sg(e.a, e.w, e.ga); this.sg(e.w, e.b, e.gb); break;
        case 'C':
          if (this.dc) { this.sg(e.a, e.b, 1e-12); break; }
          if (this.trap) { e.g = 2 * e.cap / dt; e.ieq = e.g * e.vprev + e.iprev; } else { e.g = e.cap / dt; e.ieq = e.g * e.vprev; }
          this.sg(e.a, e.b, e.g); this.si(e.b, e.a, e.ieq); break;
        case 'L':
          if (this.dc) { this.sg(e.a, e.b, 1e3); break; }
          if (this.trap) { e.g = dt / (2 * e.ind); e.ieq = e.iprev + e.g * e.vprev; } else { e.g = dt / e.ind; e.ieq = e.iprev; }
          this.sg(e.a, e.b, e.g); this.si(e.a, e.b, e.ieq); break;
        case 'V': {
          if (e.skip) break; const r = e.r;
          if (e.a >= 0) { A[e.a * M + r] += 1; A[r * M + e.a] += 1; }
          if (e.b >= 0) { A[e.b * M + r] -= 1; A[r * M + e.b] -= 1; }
          b[r] = this.dc ? (e.wave === 'dc' ? e.val : e.off) : waveVal(e, t1); break;
        }
        case 'I': this.si(e.b, e.a, e.val); break;
        case 'PIN': if (e.n >= 0) { e.mcu.drive(e.num, t1, dt); e.dg = e.mcu.dg; e.dv = e.mcu.dv; A[e.n * M + e.n] += e.dg; b[e.n] += e.dg * e.dv; } else if (e.n === -1) { e.mcu.drive(e.num, t1, dt); e.dg = e.mcu.dg; e.dv = e.mcu.dv; } break;   // پایه‌ی وصل‌شده به زمین: فقط برای بررسی جریان
        case 'PWR': if (e.n >= 0) { A[e.n * M + e.n] += 20; b[e.n] += 20 * e.v; } break;
        case 'MOT': if (this.dc) { this.sg(e.a, e.b, 1 / e.R); break; } e.G = 1 / (e.R + e.L / dt); e.ieq = e.G * (e.L / dt * e.i - e.ke * e.w); this.sg(e.a, e.b, e.G); this.si(e.a, e.b, e.ieq); break;
        case 'STP': e.g = 1 / (e.R + e.L / dt); e.ie1 = e.g * (e.L / dt * e.i1); e.ie2 = e.g * (e.L / dt * e.i2); this.sg(e.a1, e.a2, e.g); this.si(e.a1, e.a2, e.ie1); this.sg(e.b1, e.b2, e.g); this.si(e.b1, e.b2, e.ie2); break;
        case 'XF':
          if (this.dc) { this.sg(e.a1, e.b1, 1 / e.R1); this.sg(e.a2, e.b2, 1 / e.R2); break; }
          { const q = 1 / dt, z11 = e.L1 * q + e.R1, z12 = e.M * q, z22 = e.L2 * q + e.R2, det = z11 * z22 - z12 * z12;
            const y11 = z22 / det, y12 = -z12 / det, y22 = z11 / det; e.Y = [y11, y12, y12, y22];
            const h1 = e.L1 * q * e.i[0] + e.M * q * e.i[1], h2 = e.M * q * e.i[0] + e.L2 * q * e.i[1]; e.ie = [y11 * h1 + y12 * h2, y12 * h1 + y22 * h2];
            const add = (r, c2, v) => { if (r >= 0 && c2 >= 0) A[r * M + c2] += v; }, blk = (ra, rb, ca, cb, y) => { add(ra, ca, y); add(ra, cb, -y); add(rb, ca, -y); add(rb, cb, y); };
            blk(e.a1, e.b1, e.a1, e.b1, y11); blk(e.a1, e.b1, e.a2, e.b2, y12); blk(e.a2, e.b2, e.a1, e.b1, y12); blk(e.a2, e.b2, e.a2, e.b2, y22);
            this.si(e.a1, e.b1, e.ie[0]); this.si(e.a2, e.b2, e.ie[1]); } break;
        case 'TS': if (e.out >= 0 && e.on) { A[e.out * M + e.out] += .02; b[e.out] += .02 * e.tgt; } break;
        case 'JOY': if (e.x >= 0) { A[e.x * M + e.x] += 1 / 2500; b[e.x] += e.tx / 2500; } if (e.y >= 0) { A[e.y * M + e.y] += 1 / 2500; b[e.y] += e.ty / 2500; } if (e.swd) this.sg(e.sw, -1, 10); break;
        case 'SR': for (let k = 0; k < 9; k++) { const n = k < 8 ? e.outs[k] : e.sqhN; if (n >= 0 && !e.hz[k]) { A[n * M + n] += .02; b[n] += .02 * e.tgt[k]; } } break;
        case 'KPD': for (let r = 0; r < 4; r++) for (let c2 = 0; c2 < 4; c2++) if (e.down[r * 4 + c2]) this.sg(e.r[r], e.cc[c2], 100); break;
        case 'ENC': this.sg(e.clk, e.vp, 1e-4); this.sg(e.dt, e.vp, 1e-4); this.sg(e.sw, e.vp, 1e-4); if (e.f[0]) this.sg(e.clk, -1, .1); if (e.f[1]) this.sg(e.dt, -1, .1); if (e.swd) this.sg(e.sw, -1, .1); break;
        case 'HBR': for (let k = 0; k < 4; k++) { const n = e.outs[k]; if (n >= 0 && !e.hz[k]) { A[n * M + n] += 1; b[n] += e.tgt[k]; } } break;
        case 'RLY': this.sg(e.c1, e.c2, 1 / e.rc); this.sg(e.com, e.no, e.eng ? 100 : 1e-12); this.sg(e.com, e.nc, e.eng ? 1e-12 : 100); break;
        default: { const X = ELEMENTS[e.k]; if (X && X.stamp) X.stamp(this, e, A, b, M); break; }
        case 'GATE': if (e.o >= 0) { A[e.o * M + e.o] += .02; b[e.o] += .02 * (e.q ? e.vcc : 0); } break;
        case 'T555': {
          this.sg(e.ctrl, e.vcc, 1 / 5000); this.sg(e.ctrl, -1, 1 / 10000);
          if (e.out >= 0) { A[e.out * M + e.out] += .02; b[e.out] += .02 * (e.q ? Math.max(this.V(e.vcc) - .5, 0) : .05); }
          this.sg(e.dis, -1, e.q ? 1e-9 : .05); break;
        }
        case 'VREG': if (e.out >= 0) { A[e.out * M + e.out] += 2; b[e.out] += 2 * e.vt; } if (e.in >= 0) b[e.in] -= e.iout + .004; break;
      }
    }
    const x = this.x;
    if (!this.nl.length) {
      let same = this.cacheOK;
      if (same) { const cA = this.cA; for (let i = 0, n = M * M; i < n; i++) if (A[i] !== cA[i]) { same = false; break; } }
      if (!same) { this.cA.set(A); this.LU.set(A); this.cacheOK = luFactor(this.LU, M, this.piv); if (!this.cacheOK) { this.error = 'ماتریس مدار تکین است (احتمالاً منبع‌های ولتاژ موازی یا حلقه‌ی منبع ولتاژ).'; return false; } }
      luSolve(this.LU, M, this.piv, b, this.xn); x.set(this.xn);
    } else {
      const Aw = this.Aw, bw = this.bw, xn = this.xn; let conv = false, fail = false;
      const run = maxIt => {
        for (let it = 0; it < maxIt; it++) {
          this.itLast = it + 1; if (it + 1 > this.itMax) this.itMax = it + 1; Aw.set(A); bw.set(b); let limited = false;
          for (const e of this.nl) { if (this.stampNL(e)) limited = true; }
          if (!luFactor(Aw, M, this.piv)) { this.error = 'ماتریس مدار تکین است — اتصال‌ها یا منابع را بررسی کنید.'; fail = true; return false; }
          luSolve(Aw, M, this.piv, bw, xn);
          let ok = !limited;
          for (let i = 0; i < M; i++) { const d = Math.abs(xn[i] - x[i]); if (d > (i < N ? 1e-6 : 1e-7) + 1e-4 * Math.abs(xn[i])) { ok = false; break; } }
          if (this.damp && it > 6) { const dmp = it > 30 ? .15 : it > 16 ? .3 : .5; for (let i = 0; i < M; i++) x[i] += dmp * (xn[i] - x[i]); } else x.set(xn);
          if (ok) return true;
        }
        return false;
      };
      this.gs = 1; conv = run(this.damp ? 40 : 120); if (fail) return false;
      if (!conv && this.hasOA) { this.gs = .05; conv = run(80); if (fail) return false; this.gs = 1; if (conv) conv = run(60); if (fail) return false; }
      if (!conv) { this.nonConv++; this.warn = 'همگرایی ضعیف'; }
    }
    this.t = t1; this.steps++;
    for (const e of this.reac) {
      const v = this.V(e.a) - this.V(e.b);
      e.iprev = e.k === 'C' ? e.g * v - e.ieq : e.g * v + e.ieq; e.vprev = v;
    }
    for (const e of this.diodes) {
      const vd = this.V(e.a) - this.V(e.b) - e.off, i = e.Is * (Math.exp(Math.min(vd / e.nVt, 100)) - 1);
      e.iNow = i; e.acc += i * dt; e.accT += dt;
    }
    for (const e of this.mots) { const v = this.V(e.a) - this.V(e.b), i = e.G * v + e.ieq; e.i = i; e.w += (e.ke * i - e.bf * e.w) / e.J * dt; e.ang += e.w * dt; }
    for (const e of this.xfs) { const v1 = this.V(e.a1) - this.V(e.b1), v2 = this.V(e.a2) - this.V(e.b2); if (this.dc) { e.i = [v1 / e.R1, v2 / e.R2]; } else { e.i = [e.Y[0] * v1 + e.Y[1] * v2 + e.ie[0], e.Y[2] * v1 + e.Y[3] * v2 + e.ie[1]]; } }
    for (const e of this.tss) { const vs = this.V(e.vs), need = e.model === 'tmp36' ? 2.7 : 4; e.on = vs >= need; e.tgt = e.model === 'tmp36' ? .5 + .01 * e.temp : Math.max(0, .01 * e.temp); }
    for (const e of this.joys) { const vc = this.V(e.vcc); e.tx = vc * e.px; e.ty = vc * e.py; }
    for (const e of this.srs) {
      const vcc = this.V(e.vcc), th = vcc * .5, on = vcc > 2;
      if (on) for (const pin of ['SER', 'SRCLK', 'RCLK', 'OE', 'SRCLR']) { const n = e.ins[pin]; const lvl = e.fl[pin] ? (pin === 'SRCLR' ? 1 : 0) : (n >= 0 && this.V(n) > th ? 1 : 0), cur = pin === 'SER' ? e.lv.ser : pin === 'SRCLK' ? e.lv.sck : pin === 'RCLK' ? e.lv.rck : pin === 'OE' ? e.lv.oe : e.lv.clr; if (lvl !== cur) this.srPinLevel([{ e, pin }], lvl); }
      for (let k = 0; k < 8; k++) { e.hz[k] = !on || !!e.lv.oe; e.tgt[k] = ((e.st >> k) & 1) ? vcc : 0; } e.hz[8] = !on; e.tgt[8] = e.sqh ? vcc : 0;
    }
    for (const e of this.encs) if (e.q.length) { e.tm -= dt; if (e.tm <= 0) { e.f = e.q.shift(); e.tm = 1.5e-3; } }
    for (const e of this.stps) {
      e.i1 = e.g * (this.V(e.a1) - this.V(e.a2)) + e.ie1; e.i2 = e.g * (this.V(e.b1) - this.V(e.b2)) + e.ie2;
      if (Math.hypot(e.i1, e.i2) > .03) { const phi = Math.atan2(e.i2, e.i1); let err = phi - e.th; err -= 2 * Math.PI * Math.round(err / (2 * Math.PI)); const slew = e.maxrate * (Math.PI / 2); e.th += clamp(err * dt / 1.5e-3, -slew * dt, slew * dt); e.stall = Math.abs(err) > .75 * Math.PI; }
      e.steps = Math.round(e.th / (Math.PI / 2));
    }
    for (const e of this.hbrs) { const vs = this.V(e.vs); for (let k = 0; k < 4; k++) { const ch = k < 2 ? 0 : 1, en = e.fl[ch] ? true : this.V(e.en[ch]) > 2.3; e.hz[k] = !en; e.tgt[k] = this.V(e.ins[k]) > 2.3 ? Math.max(vs - 1.4, 0) : .4; } }
    for (const e of this.rlys) {
      const ic = Math.abs(this.V(e.c1) - this.V(e.c2)) / e.rc, on = e.vc / e.rc * .7, off = e.vc / e.rc * .3; e.ic = ic;
      const want = e.eng ? ic > off : ic > on;
      if (want !== e.eng) { if (e.tchg < 0) e.tchg = this.t; else if (this.t - e.tchg >= 4e-3) { e.eng = want; e.tchg = -1; } } else e.tchg = -1;
    }
    for (const e of this.xel) { const X = ELEMENTS[e.k]; if (X.post) X.post(this, e); }
    if (this.pinEls.length) checkBoardLimits(this);
    for (const e of this.gates) {
      const th = e.vcc * .5, a = this.V(e.ia) > th, bb = e.ib >= 0 ? this.V(e.ib) > th : false; let q;
      switch (e.g) { case 'NOT': q = !a; break; case 'AND': q = a && bb; break; case 'OR': q = a || bb; break; case 'NAND': q = !(a && bb); break; case 'NOR': q = !(a || bb); break; default: q = a !== bb; }
      e.q = q ? 1 : 0;
    }
    for (const e of this.t555) {
      const vcc = this.V(e.vcc); if (vcc < 3) { e.q = 0; continue; }
      const th = this.V(e.ctrl), lo = th / 2, rl = e.rst === -4 ? vcc : this.V(e.rst);
      if (this.V(e.trig) < lo) e.q = 1; if (this.V(e.thr) > th) e.q = 0; if (rl < .7) e.q = 0;
    }
    for (const e of this.vregs) { const vin = this.V(e.in); e.vt = clamp(Math.min(e.vout, vin - e.drop), 0, e.vout); e.iout = Math.max((e.vt - this.V(e.out)) * 2, 0); }
    for (const e of this.servos) {
      const st = e.st, hi = this.V(e.nodes.SIG) > 1.65;
      if (hi && !st.hi) st.tr = this.t; if (!hi && st.hi) { const w = this.t - st.tr; if (w > .4e-3 && w < 2.7e-3) st.target = clamp((w - .544e-3) / 1.856e-3 * 180, 0, 180); } st.hi = hi;
      const bd = e.bound.SIG; if (bd) { const pp = bd.m.pins.get(bd.num); if (pp && pp.mode === 'pwm' && Math.abs(pp.freq - 50) < 3) st.target = clamp((pp.duty * .02 - .544e-3) / 1.856e-3 * 180, 0, 180); }
      const md = 500 * dt; st.ang += clamp(st.target - st.ang, -md, md);
    }
    for (const e of this.buz) {
      const hi = Math.abs(this.V(e.a) - this.V(e.b)) > 1;
      if (hi && !e.hi) { if (e.lastEdge > 0) { const per = this.t - e.lastEdge; if (per > 0 && per < .05) e.freq = 1 / per; } e.lastEdge = this.t; }
      e.hi = hi; if (this.t - e.lastEdge > .06) e.freq = hi ? 2700 : 0; e.act = hi || this.t - e.lastEdge < .01;
    }
    for (const m of this.mcus) m.afterStep();
    if (this.net.feeds.length || this.net.mq.length) this.netTick();
    if (this.uq.length) { const keep = []; for (const it of this.uq) { if (it.t > this.t) { keep.push(it); continue; } for (const o of this.mcus) for (const p of o.ports) { if (p.rx == null || p === it.sender || o.pinNode.get(p.rx) !== it.n) continue; p.buf += Math.abs(p.baud - it.baud) / it.baud < .03 ? it.ch : '?'; } for (const d of this.udev) if (d !== it.sender && d.rxN === it.n) ELEMENTS[d.k].rx(this, d, Math.abs(d.baud - it.baud) / it.baud < .03 ? it.ch : '?'); } this.uq = keep; }
    if (this.probes.length && this.t >= this.nextRec) {
      const h = this.head; this.ts[h] = this.t;
      for (let k = 0; k < this.probes.length; k++) this.vs[k][h] = this.V(this.probes[k].n);
      this.head = (h + 1) % CAP; this.count++; this.nextRec = this.t + this.recInt;
    }
    return true;
  }
  srPinLevel(entries, level) {
    const sck = entries.filter(x => x.pin === 'SRCLK'), rck = entries.filter(x => x.pin === 'RCLK');
    if (sck.length) {
      if (level && sck.some(x => !x.e.lv.sck)) { const olds = new Map(sck.map(x => [x.e, (x.e.sr >> 7) & 1])); for (const x of sck) if (!x.e.lv.sck && x.e.lv.clr) { const sin = x.e.serSrc ? (olds.has(x.e.serSrc) ? olds.get(x.e.serSrc) : (x.e.serSrc.sr >> 7) & 1) : x.e.lv.ser; x.e.sr = ((x.e.sr << 1) | sin) & 255; x.e.sqh = (x.e.sr >> 7) & 1; } }
      for (const x of sck) x.e.lv.sck = level;
    }
    if (rck.length) { for (const x of rck) { if (level && !x.e.lv.rck) x.e.st = x.e.sr; x.e.lv.rck = level; } }
    for (const x of entries) { if (x.pin === 'SER') x.e.lv.ser = level; else if (x.pin === 'OE') x.e.lv.oe = level; else if (x.pin === 'SRCLR') { x.e.lv.clr = level; if (!level) { x.e.sr = 0; x.e.sqh = 0; } } }
  }
  pinEvent(m, num, level) {
    if (!this.evMap.size) return; const node = m.pinNode.get(num); if (node === undefined || node < 0) return; const list = this.evMap.get(node); if (list) this.srPinLevel(list, level);
  }
  netLog(who, msg) { const l = this.net.log; l.push({ t: this.t, who, msg }); if (l.length > 400) l.shift(); }
  mqttPublish(from, topic, payload, retain) { const n = this.net; n.mq.push({ t: this.t + n.cfg.latency, from, topic, payload }); if (retain) n.retained[topic] = payload; this.netLog(from ? from.name : 'broker', 'MQTT ⟵ ' + topic + ' = ' + String(payload).slice(0, 80)); }
  netTick() {
    const n = this.net;
    for (const f of n.feeds) if (this.t >= f.next) { f.next += +f.every || 5; f.n++; const pl = String(f.payload === undefined ? '{rand}' : f.payload).replace(/\{rand(?::(-?\d+)-(-?\d+))?\}/g, (m, a, b) => a === undefined ? (Math.random() * 100).toFixed(1) : String(Math.round(+a + Math.random() * (+b - +a)))).replace(/\{n\}/g, f.n).replace(/\{t\}/g, this.t.toFixed(1)); this.mqttPublish(null, f.topic, pl, false); }
    if (n.mq.length) { const keep = []; for (const m of n.mq) { if (m.t > this.t) { keep.push(m); continue; } for (const c of n.clients) if (c.ok && c.subs.some(sub => topicMatch(sub, m.topic))) c.inbox.push({ topic: m.topic, payload: m.payload }); } n.mq = keep; }
  }
  uartDevSend(d, str) { if (d.txN === undefined || d.txN < 0) return; let tt = Math.max(d.busy || 0, this.t); for (let i = 0; i < str.length; i++) { tt += 10 / d.baud; this.uq.push({ t: tt, n: d.txN, ch: str[i], sender: d, baud: d.baud }); } d.busy = tt; }   // دستگاه سریال (افزونه) → MCU
  uartSend(m, port, str) {
    const n = m.pinNode.get(port.tx); if (n === undefined || n < 0) return; const base = Math.max(port.busy || 0, this.t), times = []; let tt = base; for (let i = 0; i < str.length; i++) { tt += 10 / port.baud; times.push(tt); } port.busy = tt;
    for (let i = 0; i < str.length; i++) this.uq.push({ t: times[i], n, ch: str[i], sender: port, baud: port.baud });
  }
  note(key, msg) { if (!this.notes.has(key)) this.notes.set(key, msg); }   // هشدارهای زمان‌اجرا (افزونه‌ها: حداکثر مطلق دیتاشیت و …)
  beginFrame() { this.itMax = 0; for (const e of this.diodes) { e.acc = 0; e.accT = 0; } }
  endFrame() {
    for (const e of this.diodes) if (e.accT > 0) e.iAvg = e.acc / e.accT;
    for (const e of this.pers) { const n = e.nodes.VCC !== undefined ? e.nodes.VCC : e.nodes['V+'] !== undefined ? e.nodes['V+'] : e.nodes['5V']; e.pw = this.V(n) > 2.5; if (e.kind === 'TFT') { const ln = e.nodes.LED; e.bl = e.fl.LED ? true : (ln >= 0 ? this.V(ln) > 1.5 : false); } }
  }
  clearScope() { this.head = 0; this.count = 0; this.nextRec = this.t; }
  elemI(e) {
    switch (e.k) {
      case 'R': return (this.V(e.a) - this.V(e.b)) * e.g;
      case 'SW': return (this.V(e.a) - this.V(e.b)) * (e.on ? 100 : 1e-12);
      case 'C': case 'L': return e.iprev;
      case 'V': return e.r >= 0 ? -this.x[e.r] : 0;
      case 'I': return e.val;
      case 'D': return e.iAvg - (e.pair ? e.pair.iAvg : 0);
      case 'STP': return e.i1; case 'HBR': return 0; case 'XF': return e.i[0]; case 'TS': case 'JOY': return 0;
      case 'MOT': return e.i; case 'RLY': return e.ic || 0; case 'VREG': return e.iout;
      case 'Q': return e.icN;
      case 'M': return e.idN;
      case 'OA': return e.ioN;
      case 'POT': return (this.V(e.a) - this.V(e.w)) * e.ga;
    }
    return 0;
  }
}
