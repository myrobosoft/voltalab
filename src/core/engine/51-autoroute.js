function routeShorts(S, links) {
  const iu = new Map(), ifind = k => { let r = k; for (;;) { const p = iu.get(r); if (p === undefined) { iu.set(r, r); return r; } if (p === r) break; r = p; } let c = k; while (c !== r) { const n = iu.get(c); iu.set(c, r); c = n; } return r; }, iuni = (a, b) => { const ra = ifind(a), rb = ifind(b); if (ra !== rb) iu.set(ra, rb); };
  const idOf = (c, i) => c.id + '#' + i, inLinks = new Set();
  for (const L of links) { const A = resolvePin(S, L[0]), B = resolvePin(S, L[1]); if (!A || !B) continue; const ia = idOf(A.c, A.i), ib = idOf(B.c, B.i); iuni(ia, ib); inLinks.add(ia); inLinks.add(ib); }
  for (const c of S.comps) DEFS[c.type].pins.forEach((p, i) => { if (p.kind === 'gnd' || c.type === 'GND') { const id = idOf(c, i); iuni(id, '#GND'); inLinks.add(id); } });
  const gu = new Map(), gfind = k => { let r = k; for (;;) { const p = gu.get(r); if (p === undefined) { gu.set(r, r); return r; } if (p === r) break; r = p; } let c = k; while (c !== r) { const n = gu.get(c); gu.set(c, r); c = n; } return r; }, guni = (a, b) => { const ra = gfind(a), rb = gfind(b); if (ra !== rb) gu.set(ra, rb); };
  for (const ks of wireConnKeys(S)) { gfind(ks[0]); for (let i = 1; i < ks.length; i++) guni(ks[0], ks[i]); }
  const groups = new Map(); for (const c of S.comps) DEFS[c.type].pins.forEach((p, i) => { const id = idOf(c, i); if (!inLinks.has(id)) return; const g = gfind(pinKeyOf(c, i)); if (!groups.has(g)) groups.set(g, new Set()); groups.get(g).add(ifind(id)); });
  let n = 0; for (const set of groups.values()) if (set.size > 1) n += set.size - 1; return n;
}
function autoRouteOnce(S) {
  const uf = new Map();
  const find = k => { let r = k; for (;;) { const p = uf.get(r); if (p === undefined) { uf.set(r, r); return r; } if (p === r) break; r = p; } let c = k; while (c !== r) { const n = uf.get(c); uf.set(c, r); c = n; } return r; };
  const uni = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) uf.set(ra, rb); };
  const allKeys = new Set(), attach = new Set(), owners = new Map();
  for (const c of S.comps) for (let i = 0; i < DEFS[c.type].pins.length; i++) { const k = pinKeyOf(c, i); allKeys.add(k); attach.add(k); find(k); }
  for (const w of S.wires) { const ks = wireKeys(w); attach.add(ks[0]); attach.add(ks[ks.length - 1]); }
  const addWire = w => {
    const ks = wireKeys(w), orient = w.a.x === w.b.x ? 'v' : 'h', last = ks.length - 1;
    for (const e of [ks[0], ks[last]]) { if (owners.has(e)) { for (const o of owners.get(e)) uni(e + '#' + o.wid, e); owners.delete(e); } attach.add(e); }
    const conn = ks.map((k, i) => { if (i === 0 || i === last || attach.has(k)) return k; if (!owners.has(k)) owners.set(k, []); owners.get(k).push({ wid: w.id, orient }); return k + '#' + w.id; });
    ks.forEach(k => allKeys.add(k)); find(conn[0]); for (let i = 1; i < conn.length; i++) uni(conn[0], conn[i]);
  };
  for (const w of S.wires) addWire(w);
  const rootOfCell = k => attach.has(k) ? find(k) : (owners.has(k) && owners.get(k).length === 1 ? find(k + '#' + owners.get(k)[0].wid) : null);
  const bodies = S.comps.filter(c => c.type !== 'PROBE').map(bboxGrid);
  const inBody = (x, y) => bodies.some(b => x > b.x0 + .01 && x < b.x1 - .01 && y > b.y0 + .01 && y < b.y1 - .01);
  const reserved = new Map();
  for (const c of S.comps) {
    if (c.type === 'PROBE') continue; const d = DEFS[c.type], bb = d.bb;
    d.pins.forEach((p, i) => {
      const dl = [[p.x - bb[0], -1, 0], [bb[2] - p.x, 1, 0], [p.y - bb[1], 0, -1], [bb[3] - p.y, 0, 1]].sort((a, b) => a[0] - b[0])[0];
      const r = rotXY(dl[1], dl[2], c.rot), w = pinWorld(c, i);
      for (let stp = 1; stp <= 2; stp++) { const nk2 = K(w.x + r[0] * stp, w.y + r[1] * stp); if (!allKeys.has(nk2) && !reserved.has(nk2)) reserved.set(nk2, K(w.x, w.y)); else break; }
    });
  }
  let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
  for (const b of bodies) { bx0 = Math.min(bx0, b.x0); by0 = Math.min(by0, b.y0); bx1 = Math.max(bx1, b.x1); by1 = Math.max(by1, b.y1); }
  for (const k of allKeys) { const [x, y] = k.split(',').map(Number); bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y); }
  const bnd = { x0: Math.floor(bx0) - 10, y0: Math.floor(by0) - 10, x1: Math.ceil(bx1) + 10, y1: Math.ceil(by1) + 10 };
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const W = bnd.x1 - bnd.x0 + 1, H = bnd.y1 - bnd.y0 + 1, st = (x, y, d) => ((y - bnd.y0) * W + (x - bnd.x0)) * 5 + d;
  const findPath = (src, tgt, rA, rB) => {
    const dist = new Float64Array(W * H * 5).fill(Infinity), prev = new Int32Array(W * H * 5).fill(-1), heap = [];
    const push = (c, x, y, d) => { heap.push([c, x, y, d]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const isCross = k => { if (!allKeys.has(k) || attach.has(k)) return false; const ow = owners.get(k); return !!ow && ow.some(o => find(k + '#' + o.wid) !== rA); };
    for (const k of src) { const [x, y] = k.split(',').map(Number); if (x < bnd.x0 || x > bnd.x1 || y < bnd.y0 || y > bnd.y1) continue; dist[st(x, y, 4)] = 0; push(0, x, y, 4); }
    while (heap.length) {
      const [c, x, y, d] = pop(); if (c > dist[st(x, y, d)]) continue;
      const here = K(x, y), onCross = isCross(here);
      if (tgt.has(here) && !onCross) {
        const pts = []; let cur = st(x, y, d);
        while (cur >= 0) { const cell = Math.floor(cur / 5); pts.push({ x: cell % W + bnd.x0, y: Math.floor(cell / W) + bnd.y0 }); cur = prev[cur]; }
        pts.reverse(); const poly = [pts[0]];
        for (let i = 1; i < pts.length - 1; i++) { const a = pts[i - 1], b = pts[i], n = pts[i + 1]; if ((b.x - a.x) * (n.y - b.y) - (b.y - a.y) * (n.x - b.x) !== 0) poly.push(b); }
        poly.push(pts[pts.length - 1]); return poly;
      }
      for (let nd = 0; nd < 4; nd++) {
        if (onCross && nd !== d) continue;
        const nx = x + DIRS[nd][0], ny = y + DIRS[nd][1]; if (nx < bnd.x0 || nx > bnd.x1 || ny < bnd.y0 || ny > bnd.y1) continue;
        const nk = K(nx, ny); let pen = 0;
        if (!tgt.has(nk)) {
          if (allKeys.has(nk)) {
            if (attach.has(nk)) { if (find(nk) !== rA) continue; }
            else { const ow = owners.get(nk) || []; if (!ow.every(o => find(nk + '#' + o.wid) === rA)) { if (d !== nd || ow.length !== 1 || (ow[0].orient === 'v') !== (nd % 2 === 0)) continue; pen = 9; } }
          }
          if (inBody(nx, ny)) continue;
          const ro = reserved.get(nk); if (ro !== undefined) { const rr = find(ro); if (rr !== rA && rr !== rB) continue; }
        } else if (isCross(nk)) continue;
        const nc = c + 1 + pen + (d !== 4 && d !== nd ? 4 : 0), si = st(nx, ny, nd); if (nc < dist[si]) { dist[si] = nc; prev[si] = st(x, y, d); push(nc, nx, ny, nd); }
      }
    }
    return null;
  };
  let routed = 0, failed = 0; const remain = [];
  for (const L of S.links) {
    const A = resolvePin(S, L[0]), B = resolvePin(S, L[1]); if (!A || !B) { remain.push(L); failed++; continue; }
    const ka = pinKeyOf(A.c, A.i), kb = pinKeyOf(B.c, B.i), rA = find(ka), rB = find(kb);
    if (rA === rB) { routed++; continue; }
    const src = new Set(), tgt = new Set(); for (const k of allKeys) { const r = rootOfCell(k); if (r === null) continue; if (r === rA) src.add(k); else if (r === rB) tgt.add(k); }
    const poly = findPath(src, tgt, rA, rB); if (!poly) { remain.push(L); failed++; continue; }
    for (let i = 0; i + 1 < poly.length; i++) {
      const a = poly[i], b = poly[i + 1]; if (a.x === b.x && a.y === b.y) continue;
      const w = { id: S.nextId++, a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y } }; S.wires.push(w); addWire(w);
    }
    uni(ka, kb); routed++;
  }
  S.links = remain; return { routed, failed };
}
function autoRoute(S, tries) {
  const base = { wires: S.wires.slice(), next: S.nextId, links: S.links.slice() }; let best = null, order = base.links.slice(), seed = 7; const allLinks = base.links.slice();
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let it = 0; it < (tries || 40); it++) {
    S.wires = base.wires.slice(); S.nextId = base.next; S.links = order.slice(); autoRouteOnce(S); const rem = S.links.slice();
    const sh = routeShorts(S, allLinks), score = sh * 1000 + rem.length;
    if (!best || score < best.score) best = { wires: S.wires.slice(), next: S.nextId, rem, score, sh };
    if (score === 0) break;
    const key = l => l[0] + '|' + l[1], fs = new Set(rem.map(key));
    order = [...rem, ...order.filter(l => !fs.has(key(l)))];
    if (it >= 3) order.sort(() => rnd() - .5);
  }
  S.wires = best.wires; S.nextId = best.next; S.links = best.rem; if (typeof globalThis.__routeHook === 'function') globalThis.__routeHook(S, allLinks, best); return { routed: base.links.length - best.rem.length, failed: best.rem.length, shorts: best.sh };
}
