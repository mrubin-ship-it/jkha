/* =====================================================================
   WORLD — terrain, water, roads, towns, trees, sky, collisions, GPS graph
   The map is laid out from the "Places We Visited" pages of the passports.
   ===================================================================== */
const PLAY = { x0: -860, x1: 860, z0: -900, z1: 900 };
const MESH = { x0: -1000, x1: 1000, z0: -1040, z1: 1040 };
const FORD_Z = -330, DEEP = -1.3;
const BIT = { ax: 480, az: -378, bx: 372, bz: -345 };
(function () { const dx = BIT.bx - BIT.ax, dz = BIT.bz - BIT.az, L = Math.hypot(dx, dz); BIT.ux = dx / L; BIT.uz = dz / L; BIT.nx = -BIT.uz; BIT.nz = BIT.ux; BIT.L = L; })();
const CHEV = { x0: -360, x1: -100, z0: 600, z1: 850, gateX: -230 };
const BD = { x0: -208, x1: -132, z0: 762, z1: 828, cx: -170, cz: 790 };

function riverX(z) { return 330 + 34 * Math.sin(z * 0.0061 + 0.4) + 20 * Math.sin(z * 0.0173 + 1.3); }
function gauss(q) { return Math.exp(-q * q / 2); }
function rawH(x, z) {
  const d = Math.abs(x - riverX(z)), v = smooth(26, 260, d);
  let h = 2.2 + v * (26 + fbm(x * 0.0042 + 11.3, z * 0.0042 - 7.1, 3) * 19 + fbm(x * 0.014 - 3.7, z * 0.014 + 19.2, 2) * 4.5);
  const mx = x - PLACES.mountain.x, mz = z - PLACES.mountain.z; h += 46 * Math.exp(-(mx * mx + mz * mz) / (2 * 64 * 64));
  const px = x - BIT.ax, pz = z - BIT.az, t = px * BIT.ux + pz * BIT.uz, s = px * BIT.nx + pz * BIT.nz;
  if (t > -60 && t < BIT.L + 60 && Math.abs(s) < 95) h += 30 * smooth(-50, 0, t) * (1 - smooth(BIT.L, BIT.L + 50, t)) * (gauss((s - 40) / 15) + gauss((s + 40) / 15));
  const bed = lerp(-3.4, -0.55, 1 - smooth(16, 40, Math.abs(z - FORD_Z)));
  h = lerp(h, bed, 1 - smooth(11, 27, d));
  const ex = (x - 420) / 170, ez = (z - 650) / 300, e = ex * ex + ez * ez;
  if (e < 1.7) h = lerp(h, -3.6, 1 - smooth(0.7, 1.6, e));
  const ox = Math.max(PLAY.x0 - x, 0, x - PLAY.x1), oz = Math.max(PLAY.z0 - z, 0, z - PLAY.z1), o = Math.hypot(ox, oz);
  if (o > 0) h += smooth(0, 110, o) * 120;
  return h;
}
const FLATS = [
  { x: 660, z: -428, r: 140, soft: 50 }, { x: 620, z: -780, r: 52, soft: 36 }, { x: 130, z: -250, r: 38, soft: 30 },
  { x: -200, z: -330, r: 108, soft: 50 }, { x: -60, z: -520, r: 13, soft: 18, drop: 1.5 }, { x: 60, z: -20, r: 48, soft: 34 },
  { x: -80, z: 330, r: 58, soft: 36 }, { x: -230, z: 725, r: 185, soft: 55 }
];
FLATS.forEach((f) => { f.h = rawH(f.x, f.z) - (f.drop || 0); });
function flatWeight(x, z) { let w = 0; for (const f of FLATS) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + f.soft) w = Math.max(w, 1 - smooth(f.r, f.r + f.soft, d)); } return w; }
function H(x, z) {
  let h = rawH(x, z);
  for (const f of FLATS) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + f.soft) h = lerp(h, f.h, 1 - smooth(f.r, f.r + f.soft, d)); }
  return h;
}

/* ---------- road graph (also the GPS) ---------- */
const NODES = {
  beitShaul: [735, -440], mach: [640, -430], camp: [575, -408], bitE: [480, -378], bitW: [372, -345], fordE: [352, -330], fordW: [278, -330],
  palt: [130, -250], J: [0, -300], givE: [-172, -330], givS: [-200, -302], givW: [-228, -330], givN: [-200, -358], mtn: [-60, -520], bach: [60, -20], g1: [-250, -90], g2: [-190, 140], bl: [-80, 330],
  c1: [-170, 480], gate: [-230, 586], plaza: [-230, 712], bd: [-170, 758], y1: [670, -610], yav: [620, -780], yard: [575, -456]
};
const EDGE_DEFS = [['beitShaul', 'mach', 0], ['mach', 'camp', 0], ['camp', 'bitE', 0.5], ['bitE', 'bitW', 0], ['bitW', 'fordE', 0], ['fordE', 'fordW', 0], ['fordW', 'palt', 1],
  ['palt', 'J', 1], ['J', 'givE', 1], ['J', 'mtn', 1, 4.5], ['givN', 'mtn', 1, 4.5], ['palt', 'bach', 1], ['bach', 'bl', 1], ['givS', 'g1', 1], ['givE', 'givS', 0], ['givS', 'givW', 0], ['givW', 'givN', 0], ['givN', 'givE', 0], ['g1', 'g2', 1], ['g2', 'bl', 1],
  ['bl', 'c1', 1], ['c1', 'gate', 0.6], ['gate', 'plaza', 0], ['plaza', 'bd', 0], ['mach', 'y1', 1], ['y1', 'yav', 1], ['camp', 'yard', 0, 4.5]];

const World = {
  scene: null, edges: [], nodeIds: Object.keys(NODES), dist: null, next: null, roadHash: new Map(), boxes: [], circles: [], dyn: [], grid: new Map(),
  houses: [], inst: { box: [], cone: [] }, mapCanvas: null, tod: null, sky: null, sun: null, hemi: null, dirLight: null, water: null, t: 0,

  /* ----- roads ----- */
  buildGraph() {
    EDGE_DEFS.forEach((d, ei) => {
      const a = NODES[d[0]], b = NODES[d[1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(len / 5));
      const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len, amp = d[2] * Math.min(16, len * 0.06) * (hash2(ei, 7) > 0.5 ? 1 : -1), ph = hash2(ei, 3) * 2;
      const pts = [];
      for (let i = 0; i <= n; i++) { const t = i / n, w = Math.sin(t * Math.PI) * (Math.sin(t * Math.PI * 2 + ph) * 0.6 + 0.6) * amp; pts.push([a[0] + (b[0] - a[0]) * t + nx * w, a[1] + (b[1] - a[1]) * t + nz * w]); }
      let L = 0; const cum = [0]; for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); cum.push(L); }
      this.edges.push({ a: d[0], b: d[1], pts, cum, len: L, width: d[3] || 7.5 });
    });
    const ids = this.nodeIds, N = ids.length, D = [], NX = [];
    for (let i = 0; i < N; i++) { D.push(new Array(N).fill(Infinity)); NX.push(new Array(N).fill(-1)); D[i][i] = 0; NX[i][i] = i; }
    this.edges.forEach((e) => { const i = ids.indexOf(e.a), j = ids.indexOf(e.b); D[i][j] = D[j][i] = e.len; NX[i][j] = j; NX[j][i] = i; });
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (D[i][k] + D[k][j] < D[i][j]) { D[i][j] = D[i][k] + D[k][j]; NX[i][j] = NX[i][k]; }
    this.dist = D; this.next = NX;
    this.edges.forEach((e, ei) => e.pts.forEach((p, pi) => { const k = Math.floor(p[0] / 16) + ',' + Math.floor(p[1] / 16); let a = this.roadHash.get(k); if (!a) this.roadHash.set(k, (a = [])); a.push(ei, pi); }));
  },
  nearRoad(x, z, r) {
    const c = Math.ceil(r / 16), gx = Math.floor(x / 16), gz = Math.floor(z / 16);
    for (let i = -c; i <= c; i++) for (let j = -c; j <= c; j++) {
      const a = this.roadHash.get((gx + i) + ',' + (gz + j)); if (!a) continue;
      for (let k = 0; k < a.length; k += 2) { const p = this.edges[a[k]].pts[a[k + 1]]; if (Math.hypot(p[0] - x, p[1] - z) < r) return true; }
    }
    return false;
  },
  nearestOnRoad(x, z) {
    let best = null, bd = Infinity;
    for (let ei = 0; ei < this.edges.length; ei++) { const pts = this.edges[ei].pts; for (let i = 0; i < pts.length; i++) { const d = (pts[i][0] - x) ** 2 + (pts[i][1] - z) ** 2; if (d < bd) { bd = d; best = { e: ei, i }; } } }
    if (best) best.d = Math.sqrt(bd);
    return best;
  },
  edgeBetween(a, b) { return this.edges.find((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a)); },
  route(fx, fz, tx, tz) {
    const out = [[fx, fz]];
    if (Math.hypot(fx - tx, fz - tz) < 30) { out.push([tx, tz]); return out; }
    const s = this.nearestOnRoad(fx, fz), t = this.nearestOnRoad(tx, tz), ids = this.nodeIds;
    if (!s || !t) { out.push([tx, tz]); return out; }
    const es = this.edges[s.e], et = this.edges[t.e];
    const slice = (e, i, j) => { const r = []; if (i <= j) for (let k = i; k <= j; k++) r.push(e.pts[k]); else for (let k = i; k >= j; k--) r.push(e.pts[k]); return r; };
    if (s.e === t.e) { slice(es, s.i, t.i).forEach((p) => out.push(p)); out.push([tx, tz]); return out; }
    let best = null, bl = Infinity;
    for (const sa of [0, 1]) for (const ta of [0, 1]) {
      const sn = sa ? es.b : es.a, tn = ta ? et.b : et.a;
      const l = (sa ? es.len - es.cum[s.i] : es.cum[s.i]) + this.dist[ids.indexOf(sn)][ids.indexOf(tn)] + (ta ? et.len - et.cum[t.i] : et.cum[t.i]);
      if (l < bl) { bl = l; best = { sa, ta, sn, tn }; }
    }
    slice(es, s.i, best.sa ? es.pts.length - 1 : 0).forEach((p) => out.push(p));
    let cur = ids.indexOf(best.sn); const goal = ids.indexOf(best.tn); let guard = 0;
    while (cur !== goal && guard++ < 40) {
      const nx = this.next[cur][goal], e = this.edgeBetween(ids[cur], ids[nx]);
      (e.a === ids[cur] ? e.pts : e.pts.slice().reverse()).forEach((p) => out.push(p)); cur = nx;
    }
    slice(et, best.ta ? et.pts.length - 1 : 0, t.i).forEach((p) => out.push(p));
    out.push([tx, tz]);
    return out;
  },

  /* ----- collisions ----- */
  addBox(x0, z0, x1, z1) { const b = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) }; this.boxes.push(b); this.index(b, b.x0, b.z0, b.x1, b.z1); return b; },
  addCircle(x, z, r) { const c = { x, z, r, circle: true }; this.circles.push(c); this.index(c, x - r, z - r, x + r, z + r); return c; },
  index(o, x0, z0, x1, z1) { for (let i = Math.floor(x0 / 32); i <= Math.floor(x1 / 32); i++) for (let j = Math.floor(z0 / 32); j <= Math.floor(z1 / 32); j++) { const k = i + ',' + j; let a = this.grid.get(k); if (!a) this.grid.set(k, (a = [])); a.push(o); } },
  pushOut(p, o, r) {
    if (o.circle) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + r; if (d < m) { if (d < 1e-4) { p.x += m; } else { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; } return true; } return false; }
    const cx = clamp(p.x, o.x0, o.x1), cz = clamp(p.z, o.z0, o.z1), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d >= r) return false;
    if (d > 1e-4) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; return true; }
    const l = p.x - o.x0, rr = o.x1 - p.x, u = p.z - o.z0, dn = o.z1 - p.z, m = Math.min(l, rr, u, dn);
    if (m === l) p.x = o.x0 - r; else if (m === rr) p.x = o.x1 + r; else if (m === u) p.z = o.z0 - r; else p.z = o.z1 + r;
    return true;
  },
  collide(x, z, r) {
    const p = { x, z, hit: false };
    for (let pass = 0; pass < 2; pass++) {
      for (let i = Math.floor((p.x - r) / 32); i <= Math.floor((p.x + r) / 32); i++) for (let j = Math.floor((p.z - r) / 32); j <= Math.floor((p.z + r) / 32); j++) {
        const a = this.grid.get(i + ',' + j); if (!a) continue;
        for (let k = 0; k < a.length; k++) if (this.pushOut(p, a[k], r)) p.hit = true;
      }
      for (let k = 0; k < this.dyn.length; k++) if (this.pushOut(p, this.dyn[k], r)) { p.hit = true; if (this.dyn[k].snag) p.snag = true; }
    }
    return p;
  },
  move(ax, az, nx, nz, r) {
    const p = this.collide(nx, nz, r);
    p.x = clamp(p.x, PLAY.x0, PLAY.x1); p.z = clamp(p.z, PLAY.z0, PLAY.z1);
    if (H(p.x, p.z) < DEEP) { p.hit = true; if (H(p.x, az) >= DEEP) p.z = az; else if (H(ax, p.z) >= DEEP) p.x = ax; else { p.x = ax; p.z = az; } }
    return p;
  },
  placeAt(x, z) {
    let best = null, br = Infinity;
    for (const id in PLACES) { const p = PLACES[id]; if (Math.hypot(x - p.x, z - p.z) < p.r && p.r < br) { br = p.r; best = id; } }
    return best;
  },

  /* ----- instanced building blocks ----- */
  box(x, y, z, sx, sy, sz, color, ry) { this.inst.box.push(x, y + sy / 2, z, sx, sy, sz, ry || 0, color); },
  cone(x, y, z, r, h, color, ry) { this.inst.cone.push(x, y + h / 2, z, r, h, r, ry || 0, color); },
  house(x, z, w, d, h, ry, rnd, face) {
    const g = H(x, z) - 0.7, wx = ry ? d : w, wz = ry ? w : d, wall = ['#dccaa6', '#cfb98f', '#e4d6b8', '#c7a77c', '#d5bf99'][Math.floor(rnd() * 5)];
    this.box(x, g, z, wx, h + 0.7, wz, wall); this.box(x, g + h + 0.7, z, wx + 0.5, 0.32, wz + 0.5, '#b89f76');
    const fx = face === 'x+' ? 1 : face === 'x-' ? -1 : 0, fz = face === 'z+' ? 1 : face === 'z-' ? -1 : 0;
    if (fx) { this.box(x + fx * (wx / 2 + 0.03), g + 0.7, z, 0.14, 2.0, 1.25, '#5d4028'); this.box(x + fx * (wx / 2 + 0.03), g + h * 0.62 + 0.7, z + wz * 0.28, 0.12, 0.8, 0.7, '#3d2c1d'); }
    else { this.box(x, g + 0.7, z + fz * (wz / 2 + 0.03), 1.25, 2.0, 0.14, '#5d4028'); this.box(x + wx * 0.28, g + h * 0.62 + 0.7, z + fz * (wz / 2 + 0.03), 0.7, 0.8, 0.12, '#3d2c1d'); }
    if (rnd() < 0.3) this.box(x - wx * 0.18, g + h + 1.0, z - wz * 0.15, wx * 0.5, 2.6, wz * 0.55, wall);
    if (rnd() < 0.22) { const c = ['#b5471a', '#2f5fb5', '#6f7f3c', '#8c2f23'][Math.floor(rnd() * 4)]; if (fx) this.box(x + fx * (wx / 2 + 1.2), g + 3.0, z, 2.4, 0.12, 3, c); else this.box(x, g + 3.0, z + fz * (wz / 2 + 1.2), 3, 0.12, 2.4, c); }
    this.addBox(x - wx / 2, z - wz / 2, x + wx / 2, z + wz / 2);
    this.houses.push([x - wx / 2, z - wz / 2, wx, wz]);
  },
  scatter(seed, cx, cz, rMin, rMax, count, keep) {
    const rnd = makeRng(seed), placed = [];
    for (let tries = 0, n = 0; n < count && tries < count * 60; tries++) {
      const a = rnd() * TAU, rr = Math.sqrt(lerp(rMin * rMin, rMax * rMax, rnd())), x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
      const w = 7 + rnd() * 4.5, d = 6 + rnd() * 3.5, h = 4.2 + rnd() * 2.8, ry = rnd() < 0.5 ? 0 : 1, wx = ry ? d : w, wz = ry ? w : d, half = Math.max(wx, wz) / 2;
      if (this.nearRoad(x, z, half + 7.5)) continue;
      if (keep && !keep(x, z, half)) continue;
      let ok = true; for (const p of placed) if (Math.abs(p[0] - x) < (p[2] + wx) / 2 + 3 && Math.abs(p[1] - z) < (p[3] + wz) / 2 + 3) { ok = false; break; }
      if (!ok) continue;
      const dx = cx - x, dz = cz - z, face = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'x+' : 'x-') : (dz > 0 ? 'z+' : 'z-');
      this.house(x, z, w, d, h, ry, rnd, face); placed.push([x, z, wx, wz]); n++;
    }
  },
  wall(x0, z0, x1, z1, h, th, color) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sx = Math.abs(x1 - x0) + th, sz = Math.abs(z1 - z0) + th, g = Math.min(H(x0, z0), H(x1, z1)) - 0.8;
    this.box(cx, g, cz, sx, h + 0.8, sz, color);
    const horiz = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = horiz ? Math.abs(x1 - x0) : Math.abs(z1 - z0), n = Math.floor(L / 5);
    if (h > 5) for (let i = 0; i <= n; i++) { const t = (i + 0.5) / (n + 1); if (horiz) this.box(lerp(Math.min(x0, x1), Math.max(x0, x1), t), g + h + 0.8, cz, 2.2, 1.1, th + 0.2, color); else this.box(cx, g + h + 0.8, lerp(Math.min(z0, z1), Math.max(z0, z1), t), th + 0.2, 1.1, 2.2, color); }
    this.addBox(cx - sx / 2, cz - sz / 2, cx + sx / 2, cz + sz / 2);
  },
  well(x, z) { const g = H(x, z); this.props.cyl(x, g, z, 1.5, 1.5, 1.1, 10, '#b9ab8f'); this.props.cyl(x, g + 1.05, z, 1.15, 1.15, 0.08, 10, '#356f8c'); this.props.box(x - 1.3, g, z, 0.18, 2.6, 0.18, '#6b4a2d'); this.props.box(x + 1.3, g, z, 0.18, 2.6, 0.18, '#6b4a2d'); this.props.box(x, g + 2.5, z, 3.0, 0.18, 0.18, '#6b4a2d'); this.addCircle(x, z, 1.7); },
  banner(x, z, color, hgt) { const g = H(x, z), h = hgt || 7; this.props.cyl(x, g, z, 0.11, 0.13, h, 6, '#5a4028'); this.props.box(x + 0.95, g + h - 1.7, z, 1.8, 1.5, 0.06, color); this.props.box(x + 0.95, g + h - 2.0, z, 1.8, 0.2, 0.08, '#f3e3b0'); },
  stall(x, z, ry, color) {
    const g = H(x, z), c = Math.cos(ry), s = Math.sin(ry);
    [[-1.4, -1], [1.4, -1], [-1.4, 1], [1.4, 1]].forEach((o) => this.props.box(x + o[0] * c + o[1] * s, g, z - o[0] * s + o[1] * c, 0.14, 2.5, 0.14, '#6b4a2d'));
    this.props.box(x, g + 2.5, z, 3.4, 0.12, 2.6, color, ry); this.props.box(x, g + 0.8, z, 2.8, 0.12, 1.4, '#8a6a43', ry);
    ['#c0392b', '#e0a93b', '#7aa33a', '#d8cfae'].forEach((cl, i) => this.props.box(x + (i - 1.5) * 0.6 * c, g + 0.92, z - (i - 1.5) * 0.6 * s, 0.42, 0.3, 0.42, cl, ry));
    this.addCircle(x, z, 1.9);
  },

  buildTowns() {
    const P = PLACES;
    /* --- Chevron: walled city, one gate on the north side --- */
    const W = '#cdbb96', C = CHEV;
    this.wall(C.x0, C.z0, C.gateX - 9, C.z0, 9, 4, W); this.wall(C.gateX + 9, C.z0, C.x1, C.z0, 9, 4, W);
    this.wall(C.x0, C.z1, C.x1, C.z1, 9, 4, W); this.wall(C.x0, C.z0, C.x0, C.z1, 9, 4, W); this.wall(C.x1, C.z0, C.x1, C.z1, 9, 4, W);
    [[C.x0, C.z0], [C.x1, C.z0], [C.x0, C.z1], [C.x1, C.z1]].forEach((t) => { this.box(t[0], H(t[0], t[1]) - 1, t[1], 10, 14, 10, '#c4b089'); this.box(t[0], H(t[0], t[1]) + 13, t[1], 11.5, 1.2, 11.5, '#b39d76'); });
    [-13.5, 13.5].forEach((o) => { const x = C.gateX + o; this.box(x, H(x, C.z0) - 1, C.z0, 9, 15, 9, '#c4b089'); this.box(x, H(x, C.z0) + 14, C.z0, 10.5, 1.2, 10.5, '#b39d76'); this.addBox(x - 4.5, C.z0 - 4.5, x + 4.5, C.z0 + 4.5); });
    this.box(C.gateX, H(C.gateX, C.z0) + 8.2, C.z0, 18, 2.6, 4.4, '#bfa981'); this.box(C.gateX, H(C.gateX, C.z0) + 10.8, C.z0, 18, 1.0, 5.4, '#b39d76');
    this.banner(C.gateX - 20, C.z0 - 4, SIDES.dovid.color, 12); this.banner(C.gateX + 20, C.z0 - 4, SIDES.dovid.color, 12);
    // Beit Dovid: walled court, hall at the back, entrance on the north side
    const bw = '#e6d9bb';
    this.wall(BD.x0, BD.z0, BD.cx - 6, BD.z0, 4.2, 1.6, bw); this.wall(BD.cx + 6, BD.z0, BD.x1, BD.z0, 4.2, 1.6, bw);
    this.wall(BD.x0, BD.z1, BD.x1, BD.z1, 4.2, 1.6, bw); this.wall(BD.x0, BD.z0, BD.x0, BD.z1, 4.2, 1.6, bw); this.wall(BD.x1, BD.z0, BD.x1, BD.z1, 4.2, 1.6, bw);
    const bg = H(BD.cx, BD.cz);
    this.box(BD.cx, bg - 0.8, 816, 58, 10.8, 15, '#eadfc4'); this.box(BD.cx, bg + 10, 816, 60, 0.7, 17, '#c9b48d'); this.addBox(BD.cx - 29, 808.5, BD.cx + 29, 823.5);
    this.box(BD.cx, bg, 808.2, 4.2, 5.2, 0.3, '#5d4028'); this.box(BD.cx, bg, 807.2, 12, 0.5, 2.4, '#d9c9a4');
    for (let i = -2; i <= 2; i++) if (i) { this.box(BD.cx + i * 11, bg, 806.6, 1.1, 7.2, 1.1, '#f3ead3'); this.box(BD.cx + i * 11, bg + 7.2, 806.6, 1.7, 0.5, 1.7, '#d9c9a4'); }
    this.box(BD.cx, bg + 7.7, 806.6, 47, 0.7, 2.2, '#d9c9a4');
    [BD.cx - 9, BD.cx + 9].forEach((x) => this.banner(x, BD.z0 - 2.5, SIDES.dovid.color, 9));
    this.box(BD.cx - 8.2, bg - 0.6, BD.z0, 3, 6.4, 3, '#dccdaa'); this.box(BD.cx + 8.2, bg - 0.6, BD.z0, 3, 6.4, 3, '#dccdaa');
    this.scatter(11, -230, 725, 30, 175, 52, (x, z, half) => x - half > C.x0 + 7 && x + half < C.x1 - 7 && z - half > C.z0 + 8 && z + half < C.z1 - 7 && !(x + half > BD.x0 - 7 && x - half < BD.x1 + 7 && z + half > BD.z0 - 9 && z - half < BD.z1 + 7) && Math.hypot(x + 230, z - 712) > 30 + half);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.3; if (Math.abs(Math.cos(a)) < 0.3 || (Math.cos(a) > 0.2 && Math.sin(a) > 0.2)) continue; this.stall(-230 + Math.cos(a) * 20, 712 + Math.sin(a) * 20, -a + Math.PI / 2, ['#b5471a', '#2f5fb5', '#e3b448', '#6f7f3c'][i % 4]); }
    this.well(-238, 706);
    /* --- Givon: the pool sits at the exact center --- */
    this.scatter(22, P.givon.x, P.givon.z, 46, 100, 30);
    /* --- Machanayim, Beit Shaul, Camp of Shaul --- */
    this.scatter(33, P.machanayim.x, P.machanayim.z, 12, 58, 17);
    this.well(P.machanayim.x + 9, P.machanayim.z + 12);
    const sg = H(760, -440);
    this.box(764, sg - 0.8, -440, 18, 10, 36, '#e2d2ad'); this.box(764, sg + 9.2, -440, 19.5, 0.7, 37.5, '#b89f76'); this.addBox(755, -458, 773, -422);
    this.box(754.8, sg, -440, 0.3, 5, 4.2, '#5d4028'); this.box(752.5, sg, -440, 4, 0.5, 13, '#cdbb96');
    [-12, 12].forEach((o) => { this.box(753.2, sg, -440 + o, 1.2, 7, 1.2, '#efe2c2'); this.banner(748, -440 + o * 1.5, SIDES.shaul.color, 10); });
    this.box(764, sg + 9.9, -452, 9, 3.2, 9, '#e2d2ad'); this.box(764, sg + 13.1, -452, 10, 0.5, 10, '#b89f76');
    this.wall(735, -470, 773, -470, 3.2, 1.4, '#d8c7a2'); this.wall(735, -410, 773, -410, 3.2, 1.4, '#d8c7a2');
    const rnd = makeRng(44);
    for (let i = 0; i < 18; i++) {
      const row = i % 2 ? 1 : -1, x = P.camp.x - 38 + Math.floor(i / 2) * 9.5 + rnd() * 2, z = P.camp.z + 6 + row * (17 + (Math.floor(i / 2) % 2) * 9 + rnd() * 2);
      if (this.nearRoad(x, z, 9) || Math.abs(x - P.camp.x) < 8) continue;
      const g = H(x, z); this.cone(x, g - 0.2, z, 4.3, 5.2, ['#5d4c3b', '#6f5c48', '#86705a', '#4c3f32'][i % 4], Math.PI / 4 + rnd() * 0.3); this.box(x, g, z + 3.1, 1.3, 2.1, 0.2, '#2e241b'); this.addCircle(x, z, 3.5);
    }
    [[-46, -4], [-46, 14], [46, -6], [46, 12]].forEach((o) => this.banner(P.camp.x + o[0], P.camp.z + o[1], SIDES.shaul.color, 9));
    /* drill yard: round straw archery targets on bales, just north of where the soldiers line up facing them
       (no posts with crossbars: from a distance those look like grave crosses) */
    for (let i = 0; i < 5; i++) {
      const x = P.camp.x - 12 + i * 6, z = P.camp.z - 71, g = H(x, z), cy = g + 0.8 + 0.74, rx = Math.PI / 2 - 0.16;
      this.props.box(x, g, z, 1.7, 0.8, 0.95, '#c9a24f'); this.props.box(x, g + 0.36, z + 0.48, 1.72, 0.08, 0.02, '#a8843a');
      this.props.part('cyl:1.000:18', '#d8b863', x, cy, z, 0.78, 0.2, 0.78, rx, 0, 0);
      this.props.part('cyl:1.000:18', '#f3ead3', x, cy, z, 0.54, 0.24, 0.54, rx, 0, 0);
      this.props.part('cyl:1.000:18', '#b8412b', x, cy, z, 0.28, 0.28, 0.28, rx, 0, 0);
      this.addBox(x - 0.85, z - 0.5, x + 0.85, z + 0.5);
    }
    /* --- villages --- */
    this.scatter(55, P.yavesh.x, P.yavesh.z, 10, 46, 11); this.well(P.yavesh.x + 6, P.yavesh.z + 9);
    this.scatter(66, P.bachurim.x, P.bachurim.z, 12, 42, 10); this.well(P.bachurim.x - 9, P.bachurim.z + 10);
    this.scatter(77, P.beitLechem.x, P.beitLechem.z, 12, 52, 13); this.well(P.beitLechem.x + 10, P.beitLechem.z - 9);
    /* --- House of Paltiel: one house and a walled yard --- */
    const hp = P.paltiel, rp = makeRng(88);
    this.house(hp.x, hp.z - 17, 15, 10, 5.8, 0, rp, 'z+');
    this.wall(hp.x - 16, hp.z - 26, hp.x - 16, hp.z - 8, 1.5, 0.9, '#cfbe9a'); this.wall(hp.x + 16, hp.z - 26, hp.x + 16, hp.z - 8, 1.5, 0.9, '#cfbe9a');
    this.wall(hp.x - 16, hp.z - 8, hp.x - 5, hp.z - 8, 1.5, 0.9, '#cfbe9a'); this.wall(hp.x + 5, hp.z - 8, hp.x + 16, hp.z - 8, 1.5, 0.9, '#cfbe9a');
    this.well(hp.x + 11, hp.z + 9);
    /* --- the ford of the Yarden: poles mark the shallow strip --- */
    for (let x = 285; x <= 345; x += 10) for (const s of [-21, 21]) { const g = Math.max(H(x, FORD_Z + s), -0.2); this.props.cyl(x, g - 1, FORD_Z + s, 0.16, 0.2, 3.6, 6, '#6b4a2d'); this.props.box(x, g + 2.3, FORD_Z + s, 0.5, 0.35, 0.5, '#e8dcb8'); }
    /* --- Bitron: boulders in the ravine --- */
    const rb = makeRng(99);
    for (let t = 12, i = 0; t < BIT.L - 8; t += 17, i++) {
      const off = (i % 2 ? 1 : -1) * (5.2 + rb() * 1.6), x = BIT.ax + BIT.ux * t + BIT.nx * off, z = BIT.az + BIT.uz * t + BIT.nz * off, r = 2.7 + rb() * 0.9;
      this.rocks.push([x, z, r * 1.25, 1]); this.addCircle(x, z, r);
    }
    /* --- top of the mountain: a cairn --- */
    const m = P.mountain, mg = H(m.x, m.z);
    this.props.cyl(m.x + 5, mg, m.z - 4, 1.7, 2.1, 1.0, 7, '#a59a86'); this.props.cyl(m.x + 5, mg + 1.0, m.z - 4, 1.2, 1.6, 0.9, 7, '#b3a894'); this.props.cyl(m.x + 5, mg + 1.9, m.z - 4, 0.7, 1.1, 0.8, 6, '#9c917c'); this.addCircle(m.x + 5, m.z - 4, 2.1);
  },

  /* ----- build everything ----- */
  build(scene) {
    this.scene = scene; this.rocks = [];
    this.props = new GeoBuilder();
    this.buildGraph();
    this.buildTowns();
    this.buildTerrain(); this.buildRoads(); this.buildWater(); this.buildPool(); this.buildVegetation();
    const im = (geo, arr) => {
      const n = arr.length / 8, mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
      for (let i = 0; i < n; i++) { const o = i * 8; e.set(0, arr[o + 6], 0); q.setFromEuler(e); m.compose(new THREE.Vector3(arr[o], arr[o + 1], arr[o + 2]), q, new THREE.Vector3(arr[o + 3], arr[o + 4], arr[o + 5])); mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.set(arr[o + 7])); }
      mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; scene.add(mesh); return mesh;
    };
    im(new THREE.BoxGeometry(1, 1, 1), this.inst.box);
    im(new THREE.ConeGeometry(1, 1, 4), this.inst.cone);
    const pm = this.props.mesh(); pm.matrixAutoUpdate = false; scene.add(pm);
    this.buildSky();
    this.mapCanvas = this.drawMap(0.5);
  },
  buildTerrain() {
    const CELL = 12, nx = Math.round((MESH.x1 - MESH.x0) / CELL), nz = Math.round((MESH.z1 - MESH.z0) / CELL), sx = (MESH.x1 - MESH.x0) / nx, sz = (MESH.z1 - MESH.z0) / nz;
    const hs = new Float32Array((nx + 1) * (nz + 1)), cs = new Float32Array((nx + 1) * (nz + 1) * 3), col = new THREE.Color(), c2 = new THREE.Color();
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = MESH.x0 + i * sx, z = MESH.z0 + j * sz, h = H(x, z), k = j * (nx + 1) + i; hs[k] = h;
      this.groundColor(x, z, h, col, c2); cs[k * 3] = col.r; cs[k * 3 + 1] = col.g; cs[k * 3 + 2] = col.b;
    }
    const tri = nx * nz * 2, pos = new Float32Array(tri * 9), nor = new Float32Array(tri * 9), cl = new Float32Array(tri * 9);
    let o = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    const put = (i0, j0, i1, j1, i2, j2) => {
      const k0 = j0 * (nx + 1) + i0, k1 = j1 * (nx + 1) + i1, k2 = j2 * (nx + 1) + i2;
      a.set(MESH.x0 + i0 * sx, hs[k0], MESH.z0 + j0 * sz); b.set(MESH.x0 + i1 * sx, hs[k1], MESH.z0 + j1 * sz); c.set(MESH.x0 + i2 * sx, hs[k2], MESH.z0 + j2 * sz);
      e1.subVectors(b, a); e2.subVectors(c, a); n.crossVectors(e1, e2).normalize();
      const r = (cs[k0 * 3] + cs[k1 * 3] + cs[k2 * 3]) / 3, g = (cs[k0 * 3 + 1] + cs[k1 * 3 + 1] + cs[k2 * 3 + 1]) / 3, bl = (cs[k0 * 3 + 2] + cs[k1 * 3 + 2] + cs[k2 * 3 + 2]) / 3, jit = 0.965 + hash2(i0 * 7 + i2, j0 * 13 + j1) * 0.07;
      for (const v of [a, b, c]) { pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z; nor[o] = n.x; nor[o + 1] = n.y; nor[o + 2] = n.z; cl[o] = r * jit; cl[o + 1] = g * jit; cl[o + 2] = bl * jit; o += 3; }
    };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { put(i, j, i, j + 1, i + 1, j); put(i + 1, j, i, j + 1, i + 1, j + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
    const mesh = new THREE.Mesh(g, MAT.solid); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; this.scene.add(mesh);
  },
  groundColor(x, z, h, col, c2) {
    const n = fbm(x * 0.006 + 5, z * 0.006 - 9, 3) * 0.5 + 0.5, d = Math.abs(x - riverX(z));
    col.set('#bfae6c').lerp(c2.set('#8f9d55'), smooth(0.35, 0.75, n));                         // straw to olive green
    if (x > 40 && x < riverX(z)) col.lerp(c2.set('#d6c391'), smooth(40, 150, x) * (1 - smooth(60, 150, d) * 0.35) * 0.85); // dry wilderness above the valley
    if (x > 440) col.lerp(c2.set('#7f9b52'), 0.55);                                              // greener east bank hills
    if (d < 90 && h < 9) col.lerp(c2.set('#6f9a48'), (1 - smooth(30, 90, d)) * 0.85);            // river banks
    const ex = (x - 420) / 170, ez = (z - 650) / 300, e = ex * ex + ez * ez; if (e < 2.4) col.lerp(c2.set('#eae3cd'), 1 - smooth(1.0, 2.4, e)); // salt shore
    if (h > 44) col.lerp(c2.set('#a89a82'), smooth(44, 70, h));                                  // bare rock up high
    const fw = flatWeight(x, z); if (fw > 0) col.lerp(c2.set('#c9b285'), fw * 0.8);              // packed earth in towns
    if (h < 0.2) col.lerp(c2.set('#7f9a86'), smooth(0.2, -1.5, h) || (h < -1.5 ? 1 : 0));
  },
  buildRoads() {
    const gb = new GeoBuilder(), y = 0.28;
    for (const e of this.edges) {
      const p = e.pts, w = e.width / 2;
      for (let i = 0; i < p.length - 1; i++) {
        const tx0 = p[Math.min(i + 1, p.length - 1)][0] - p[Math.max(i - 1, 0)][0], tz0 = p[Math.min(i + 1, p.length - 1)][1] - p[Math.max(i - 1, 0)][1], l0 = Math.hypot(tx0, tz0) || 1;
        const tx1 = p[Math.min(i + 2, p.length - 1)][0] - p[i][0], tz1 = p[Math.min(i + 2, p.length - 1)][1] - p[i][1], l1 = Math.hypot(tx1, tz1) || 1;
        const ax = -tz0 / l0 * w, az = tx0 / l0 * w, bx = -tz1 / l1 * w, bz = tx1 / l1 * w, q0 = p[i], q1 = p[i + 1];
        const v = [[q0[0] + ax, q0[1] + az], [q0[0] - ax, q0[1] - az], [q1[0] + bx, q1[1] + bz], [q1[0] - bx, q1[1] - bz]].map((s) => [s[0], Math.max(H(s[0], s[1]), -0.35) + y, s[1]]);
        gb.tri(v[0], v[2], v[1], '#d9c596'); gb.tri(v[1], v[2], v[3], '#d9c596');
      }
    }
    const disc = (x, z, r, color, dy) => { const g = H(x, z) + (dy || 0.3); for (let i = 0; i < 28; i++) { const a0 = i / 28 * TAU, a1 = (i + 1) / 28 * TAU; gb.tri([x, g, z], [x + Math.sin(a0) * r, g, z + Math.cos(a0) * r], [x + Math.sin(a1) * r, g, z + Math.cos(a1) * r], color); } };
    disc(-230, 712, 25, '#d9c596'); disc(PLACES.givon.x, PLACES.givon.z, 36, '#d8caa6', 0.32); disc(PLACES.machanayim.x, PLACES.machanayim.z, 12, '#d9c596'); disc(BD.cx, BD.cz - 6, 22, '#e3d5b2'); disc(PLACES.camp.x, PLACES.camp.z - 56, 15, '#cdb78a');
    disc(PLACES.bachurim.x, PLACES.bachurim.z, 10, '#d9c596'); disc(PLACES.beitLechem.x, PLACES.beitLechem.z, 11, '#d9c596'); disc(PLACES.yavesh.x, PLACES.yavesh.z, 10, '#d9c596'); disc(PLACES.paltiel.x, PLACES.paltiel.z, 9, '#d9c596'); disc(750, -440, 13, '#d9c596');
    const m = gb.mesh(MAT.road); m.matrixAutoUpdate = false; m.frustumCulled = false; this.scene.add(m);
  },
  buildWater() {
    const g = new THREE.PlaneGeometry(620, 2080, 1, 1); g.rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x3a8fb3, transparent: true, opacity: 0.86 }));
    this.water.position.set(400, 0, 0); this.scene.add(this.water);
  },
  buildPool() {
    const p = PLACES.pool, g = H(p.x, p.z), gb = new GeoBuilder();
    gb.cyl(p.x, g, p.z, 17.2, 17.6, 0.5, 28, '#cfc1a0'); gb.cyl(p.x, g + 0.5, p.z, 14.6, 15.0, 0.75, 28, '#bcae8e');
    gb.cyl(p.x, g + 1.25, p.z, 14.1, 14.6, 0.3, 28, '#e2d6b8');
    const m = gb.mesh(); m.matrixAutoUpdate = false; this.scene.add(m);
    const w = new THREE.Mesh(new THREE.CircleGeometry(12.6, 28), new THREE.MeshLambertMaterial({ color: 0x2f8fc4, emissive: 0x0a2c40 })); w.rotation.x = -Math.PI / 2; w.position.set(p.x, g + 1.62, p.z); this.scene.add(w); this.poolWater = w;
    this.addCircle(p.x, p.z, 15.4);
  },
  buildVegetation() {
    const rnd = makeRng(1234), sets = { trunk: [], round: [], cyp: [], ptrunk: [], pcrown: [], shrub: [], rock: [] };
    const free = (x, z, pad) => { if (x < PLAY.x0 + 5 || x > PLAY.x1 - 5 || z < PLAY.z0 + 5 || z > PLAY.z1 - 5) return false; if (H(x, z) < 1.2) return false; if (this.nearRoad(x, z, pad)) return false; return true; };
    const push = (a, x, y, z, sx, sy, sz, ry, c) => a.push(x, y, z, sx, sy, sz, ry, c);
    const tree = (x, z, s, canopy, trunkC) => { const g = H(x, z); push(sets.trunk, x, g + 1.05 * s, z, 0.34 * s, 2.3 * s, 0.34 * s, rnd() * 3, trunkC || '#6a5136'); push(sets.round, x + (rnd() - 0.5) * 0.5, g + 2.9 * s, z + (rnd() - 0.5) * 0.5, 2.2 * s, 1.6 * s, 2.2 * s, rnd() * 3, canopy); };
    for (let i = 0, n = 0; n < 430 && i < 9000; i++) { const x = lerp(PLAY.x0, 250, rnd()), z = lerp(PLAY.z0, PLAY.z1, rnd()); if (fbm(x * 0.012, z * 0.012, 2) < -0.05 || flatWeight(x, z) > 0.25 || !free(x, z, 9)) continue; tree(x, z, 0.85 + rnd() * 0.5, ['#7d8f5b', '#8a9a63', '#6f8450', '#94a26c'][n % 4]); n++; }
    for (let i = 0, n = 0; n < 170 && i < 5000; i++) { const x = lerp(430, PLAY.x1, rnd()), z = lerp(PLAY.z0, 250, rnd()); if (flatWeight(x, z) > 0.3 || !free(x, z, 9)) continue; tree(x, z, 1.2 + rnd() * 0.7, ['#4f7a3a', '#5a8441', '#456e33'][n % 3], '#5a4530'); n++; }
    for (const f of FLATS) for (let i = 0; i < 12; i++) { const a = rnd() * TAU, r = f.r * (0.72 + rnd() * 0.45), x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r; if (!free(x, z, 8) || this.collide(x, z, 2).hit) continue; const g = H(x, z), s = 0.9 + rnd() * 0.6; push(sets.cyp, x, g + 3.6 * s, z, 1.05 * s, 7.2 * s, 1.05 * s, 0, ['#3f6b3a', '#356033'][i % 2]); }
    for (let i = 0, n = 0; n < 130 && i < 6000; i++) { const z = lerp(PLAY.z0, 380, rnd()), x = riverX(z) + (rnd() < 0.5 ? -1 : 1) * (30 + rnd() * 75); if (!free(x, z, 8) || H(x, z) > 9) continue; const g = H(x, z), s = 0.9 + rnd() * 0.5; push(sets.ptrunk, x, g + 3.1 * s, z, 0.3 * s, 6.2 * s, 0.3 * s, 0, '#8a6f4a'); push(sets.pcrown, x, g + 6.3 * s, z, 2.5 * s, 0.9 * s, 2.5 * s, rnd() * 3, ['#5d9440', '#6aa24a'][n % 2]); n++; }
    for (let i = 0, n = 0; n < 520 && i < 9000; i++) { const x = lerp(PLAY.x0, PLAY.x1, rnd()), z = lerp(PLAY.z0, PLAY.z1, rnd()); if (flatWeight(x, z) > 0.6 || !free(x, z, 6)) continue; const s = 0.5 + rnd() * 0.7; push(sets.shrub, x, H(x, z) + 0.3 * s, z, 1.1 * s, 0.7 * s, 1.1 * s, rnd() * 3, ['#7c8f4f', '#9aa05e', '#6d8246', '#a9a86a'][n % 4]); n++; }
    for (let i = 0, n = 0; n < 380 && i < 9000; i++) { const x = lerp(PLAY.x0, PLAY.x1, rnd()), z = lerp(PLAY.z0, PLAY.z1, rnd()); if (flatWeight(x, z) > 0.4 || !free(x, z, 7)) continue; const s = 0.5 + rnd() * 1.1; push(sets.rock, x, H(x, z) + 0.2 * s, z, s, s * 0.7, s, rnd() * 3, ['#a99d88', '#b8ad97', '#9a8f7c'][n % 3]); n++; }
    for (const r of this.rocks) push(sets.rock, r[0], H(r[0], r[1]) + r[2] * 0.35, r[1], r[2], r[2] * 0.85, r[2], rnd() * 3, '#9f927d');
    for (let i = 0; i < 150; i++) { const z = lerp(PLAY.z0, 380, rnd()), x = riverX(z) + (rnd() < 0.5 ? -1 : 1) * (22 + rnd() * 8); if (Math.abs(z - FORD_Z) < 30) continue; const g = Math.max(H(x, z), 0); push(sets.shrub, x, g + 0.9, z, 0.5, 2.2, 0.5, rnd() * 3, '#5f8f3c'); }
    /* wheat around Beit Lechem */
    const bl = PLACES.beitLechem; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.4, x = bl.x + Math.cos(a) * 82, z = bl.z + Math.sin(a) * 82; if (this.nearRoad(x, z, 20)) continue; this.inst.box.push(x, H(x, z) + 0.35, z, 26, 0.7, 18, a, '#d9b64a'); }
    const im = (geo, arr) => { const n = arr.length / 8; if (!n) return; const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(); for (let i = 0; i < n; i++) { const o = i * 8; e.set(0, arr[o + 6], 0); q.setFromEuler(e); m.compose(new THREE.Vector3(arr[o], arr[o + 1], arr[o + 2]), q, new THREE.Vector3(arr[o + 3], arr[o + 4], arr[o + 5])); mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.set(arr[o + 7])); } mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; this.scene.add(mesh); };
    im(new THREE.CylinderGeometry(0.75, 1, 1, 6), sets.trunk); im(new THREE.IcosahedronGeometry(1, 0), sets.round); im(new THREE.ConeGeometry(1, 1, 7), sets.cyp);
    im(new THREE.CylinderGeometry(0.7, 1, 1, 6), sets.ptrunk); im(new THREE.IcosahedronGeometry(1, 0), sets.pcrown); im(new THREE.IcosahedronGeometry(1, 0), sets.shrub); im(new THREE.DodecahedronGeometry(1, 0), sets.rock);
  },
  buildSky() {
    const g = new THREE.SphereGeometry(1700, 20, 12), n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.sky = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.scene.add(this.sky);
    this.sun = new THREE.Mesh(new THREE.CircleGeometry(70, 24), new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false, depthWrite: false, transparent: true, opacity: 0.95 })); this.sun.renderOrder = -9; this.sun.frustumCulled = false; this.scene.add(this.sun);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x998866, 0.7); this.scene.add(this.hemi);
    this.dirLight = new THREE.DirectionalLight(0xffffff, 0.9); this.scene.add(this.dirLight); this.scene.add(this.dirLight.target);
    this.scene.fog = new THREE.Fog(0xe9d8bb, 170, 640);
    this.setTOD('morning');
  },
  TOD: {
    morning: { zen: '#4d9be3', hor: '#f3dcb9', fog: '#e6d9c2', sun: '#fff0cf', sunI: 0.46, amb: '#eef2ff', gnd: '#d6c49c', ambI: 0.72, dir: [0.55, 0.62, -0.5] },
    noon:    { zen: '#3a8ce0', hor: '#d4e8f4', fog: '#d9e3e2', sun: '#ffffff', sunI: 0.4,  amb: '#f0f5ff', gnd: '#d8c79e', ambI: 0.72, dir: [0.25, 0.9, -0.3] },
    golden:  { zen: '#4779c4', hor: '#ffc27a', fog: '#efc691', sun: '#ffd09a', sunI: 0.62, amb: '#ffe9d2', gnd: '#d2b384', ambI: 0.68, dir: [-0.72, 0.4, -0.35] },
    dusk:    { zen: '#2c3f7c', hor: '#ff9160', fog: '#c99278', sun: '#ff9a66', sunI: 0.42, amb: '#d2c0e2', gnd: '#9a8470', ambI: 0.58, dir: [-0.9, 0.17, -0.25] }
  },
  setTOD(a, b, t) {
    const A = this.TOD[a], B = this.TOD[b || a], k = t || 0, c = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), k);
    const zen = c(A.zen, B.zen), hor = c(A.hor, B.hor), col = this.sky.geometry.attributes.color, pos = this.sky.geometry.attributes.position, tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 1700; tmp.copy(hor).lerp(zen, smooth(-0.02, 0.55, y)); col.setXYZ(i, tmp.r, tmp.g, tmp.b); }
    col.needsUpdate = true;
    this.scene.fog.color.copy(c(A.fog, B.fog)); this.scene.background = this.scene.fog.color;
    this.hemi.color.copy(c(A.amb, B.amb)); this.hemi.groundColor.copy(c(A.gnd, B.gnd)); this.hemi.intensity = lerp(A.ambI, B.ambI, k);
    this.dirLight.color.copy(c(A.sun, B.sun)); this.dirLight.intensity = lerp(A.sunI, B.sunI, k);
    this.sunDir = new THREE.Vector3(lerp(A.dir[0], B.dir[0], k), lerp(A.dir[1], B.dir[1], k), lerp(A.dir[2], B.dir[2], k)).normalize();
    this.sun.material.color.copy(c(A.sun, B.sun)); this.todName = k > 0.5 ? (b || a) : a;
  },
  tick(dt, cam) {
    this.t += dt;
    this.sky.position.copy(cam.position);
    this.sun.position.copy(cam.position).addScaledVector(this.sunDir, 1500); this.sun.lookAt(cam.position);
    this.dirLight.position.copy(cam.position).addScaledVector(this.sunDir, 200); this.dirLight.target.position.copy(cam.position); this.dirLight.target.updateMatrixWorld();
    this.water.position.y = Math.sin(this.t * 0.8) * 0.06;
    if (this.poolWater) this.poolWater.material.emissiveIntensity = 0.8 + Math.sin(this.t * 1.7) * 0.2;
  },

  /* ----- the GPS map (drawn once) ----- */
  drawMap(s) {
    const cv = document.createElement('canvas'); cv.width = Math.round((MESH.x1 - MESH.x0) * s); cv.height = Math.round((MESH.z1 - MESH.z0) * s);
    const g = cv.getContext('2d'), st = 3, X = (x) => (x - MESH.x0) * s, Z = (z) => (z - MESH.z0) * s;
    for (let py = 0; py < cv.height; py += st) for (let px = 0; px < cv.width; px += st) {
      const x = MESH.x0 + (px + st / 2) / s, z = MESH.z0 + (py + st / 2) / s, h = H(x, z);
      if (h < -0.05) { g.fillStyle = z > 380 ? '#69bdb6' : '#6aaed0'; }
      else {
        const sh = clamp(1 + (H(x - 7, z - 7) - H(x + 7, z + 7)) * 0.014, 0.8, 1.1), d = Math.abs(x - riverX(z));
        let r = 232, gg = 217, b = 178;
        if (d < 80 && h < 9) { r = 196; gg = 213; b = 160; } if (h > 44) { r = 205; gg = 190; b = 160; }
        const ox = Math.max(PLAY.x0 - x, 0, x - PLAY.x1), oz = Math.max(PLAY.z0 - z, 0, z - PLAY.z1); if (ox + oz > 0) { r = 176; gg = 160; b = 132; }
        g.fillStyle = 'rgb(' + Math.round(r * sh) + ',' + Math.round(gg * sh) + ',' + Math.round(b * sh) + ')';
      }
      g.fillRect(px, py, st, st);
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const pass of [0, 1]) for (const e of this.edges) { g.beginPath(); e.pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1])))); g.strokeStyle = pass ? '#fff6dc' : '#7b5d37'; g.lineWidth = (pass ? 2.2 : 4.4) * (e.width < 6 ? 0.6 : 1); g.stroke(); }
    g.fillStyle = '#a98a5f'; g.strokeStyle = '#6b5236'; g.lineWidth = 0.6;
    for (const h of this.houses) { g.fillRect(X(h[0]), Z(h[1]), h[2] * s, h[3] * s); g.strokeRect(X(h[0]), Z(h[1]), h[2] * s, h[3] * s); }
    g.strokeStyle = '#6b5236'; g.lineWidth = 2.4; g.strokeRect(X(CHEV.x0), Z(CHEV.z0), (CHEV.x1 - CHEV.x0) * s, (CHEV.z1 - CHEV.z0) * s);
    g.fillStyle = '#e8d9b4'; g.fillRect(X(CHEV.gateX - 8), Z(CHEV.z0) - 2, 16 * s, 4);
    g.strokeStyle = '#8b6f48'; g.lineWidth = 1.4; g.strokeRect(X(BD.x0), Z(BD.z0), (BD.x1 - BD.x0) * s, (BD.z1 - BD.z0) * s);
    g.fillStyle = '#c9ab7c'; g.fillRect(X(755), Z(-458), 18 * s, 36 * s);
    const p = PLACES.pool; g.beginPath(); g.arc(X(p.x), Z(p.z), 15 * s, 0, TAU); g.fillStyle = '#efe4c6'; g.fill(); g.strokeStyle = '#6b5236'; g.lineWidth = 1.2; g.stroke();
    g.beginPath(); g.arc(X(p.x), Z(p.z), 11.5 * s, 0, TAU); g.fillStyle = '#2f9fd0'; g.fill();
    return cv;
  }
};
