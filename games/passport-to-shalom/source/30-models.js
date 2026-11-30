/* =====================================================================
   MODELS — low-poly people, animals and props, built from coloured blocks.
   Men: kippah + tzitzit. Women: head covering + long sleeves + long robe.
   ===================================================================== */
const MAT = {};
function initMaterials() {
  MAT.solid = new THREE.MeshLambertMaterial({ vertexColors: true });
  MAT.road = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  MAT.shadow = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false });
  MAT.beam = new THREE.MeshBasicMaterial({ color: 0xffc94a, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, fog: false });
  MAT.ring = new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, fog: false });
  MAT.gold = new THREE.MeshBasicMaterial({ color: 0xffd24a, fog: false });
  MAT.mpRing = new THREE.MeshBasicMaterial({ color: 0xffcf3d, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
}
const GEO = {};
function ugeo(key) {
  if (GEO[key]) return GEO[key];
  const p = key.split(':'); let g;
  switch (p[0]) {
    case 'box': g = new THREE.BoxGeometry(1, 1, 1); break;
    case 'sph': g = new THREE.SphereGeometry(1, 10, 7); break;
    case 'cyl': g = new THREE.CylinderGeometry(+p[1], 1, 1, +p[2] || 8); break;
    case 'cone': g = new THREE.ConeGeometry(1, 1, +p[1] || 8); break;
    case 'cap': g = new THREE.SphereGeometry(1, 10, 4, 0, TAU, 0, +p[1] || Math.PI / 2); break;
    case 'hood': g = new THREE.SphereGeometry(1, 12, 7, Math.PI / 2 + 0.62, TAU - 1.24); break;
    case 'torus': g = new THREE.TorusGeometry(1, +p[1] || 0.12, 5, 14); break;
    case 'ico': g = new THREE.IcosahedronGeometry(1, 0); break;
    default: g = new THREE.BoxGeometry(1, 1, 1);
  }
  if (g.index) g = g.toNonIndexed();
  if (!g.attributes.normal) g.computeVertexNormals();
  return (GEO[key] = g);
}
class GeoBuilder {
  constructor() { this.p = []; this.n = []; this.c = []; this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._v = new THREE.Vector3(); this._nm = new THREE.Matrix3(); this._col = new THREE.Color(); }
  part(key, color, px, py, pz, sx, sy, sz, rx, ry, rz) {
    const g = ugeo(key), pos = g.attributes.position, nor = g.attributes.normal, v = this._v;
    this._e.set(rx || 0, ry || 0, rz || 0); this._q.setFromEuler(this._e);
    this._m.compose(new THREE.Vector3(px, py, pz), this._q, new THREE.Vector3(sx, sy == null ? sx : sy, sz == null ? sx : sz)); this._nm.getNormalMatrix(this._m);
    const c = this._col.set(color);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(this._m); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(nor, i).applyMatrix3(this._nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(c.r, c.g, c.b);
    }
    return this;
  }
  box(x, baseY, z, sx, sy, sz, color, ry) { return this.part('box', color, x, baseY + sy / 2, z, sx, sy, sz, 0, ry || 0, 0); }
  cyl(x, baseY, z, rTop, rBot, h, seg, color) { return this.part('cyl:' + (rTop / rBot).toFixed(3) + ':' + seg, color, x, baseY + h / 2, z, rBot, h, rBot); }
  tri(a, b, c, color) {
    const e1 = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), e2 = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), n = e1.cross(e2).normalize(), col = this._col.set(color);
    for (const v of [a, b, c]) { this.p.push(v[0], v[1], v[2]); this.n.push(n.x, n.y, n.z); this.c.push(col.r, col.g, col.b); }
    return this;
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return new THREE.Mesh(g, mat || MAT.solid);
  }
}

/* ---------- people ---------- */
const HIP_Y = 0.82, SHOULDER_Y = 1.4, HEAD_Y = 1.72, HEAD_R = 0.27;
function makePerson(L, o) {
  o = o || {};
  const fem = !!L.female, skin = L.skin || '#d7a57c', hair = L.hair || '#3a2a1d', robe = L.robe || '#8a7a55';
  const bottom = fem ? 0.07 : L.robeLen === 'long' ? 0.14 : L.robeLen === 'short' ? 0.56 : 0.38;
  const botR = fem ? 0.45 : L.robeLen === 'long' ? 0.39 : 0.35, skH = 0.88 - bottom;
  const b = new GeoBuilder();
  b.part('box', robe, 0, 1.13, 0, fem ? 0.5 : 0.58, 0.64, 0.32);
  b.part('cyl:0.76:10', robe, 0, bottom + skH / 2, 0, botR, skH, botR * 0.72);
  if (L.trim) b.part('cyl:1:10', L.trim, 0, bottom + 0.05, 0, botR * 1.02, 0.1, botR * 0.735);
  b.part('cyl:1:10', L.sash || (fem ? L.trim || '#e8dcb8' : '#6b4a2d'), 0, 0.87, 0, 0.335, 0.09, 0.245);
  b.part('cyl:1:8', skin, 0, 1.5, 0, 0.1, 0.14, 0.1);
  b.part('sph', skin, 0, HEAD_Y, 0, HEAD_R, HEAD_R * 1.08, HEAD_R);
  b.part('box', '#2a1f18', -0.1, HEAD_Y + 0.035, HEAD_R - 0.012, 0.055, 0.065, 0.03); b.part('box', '#2a1f18', 0.1, HEAD_Y + 0.035, HEAD_R - 0.012, 0.055, 0.065, 0.03);
  if (fem) {
    const sc = L.scarf || '#efe3c6';
    b.part('cap', sc, 0, HEAD_Y + 0.02, -0.005, 0.305, 0.325, 0.305, -0.27, 0, 0);
    b.part('hood', sc, 0, HEAD_Y + 0.005, -0.005, 0.303, 0.318, 0.303);
    b.part('box', sc, 0, 1.36, -0.2, 0.5, 0.62, 0.09, 0.08, 0, 0);
    b.part('box', sc, 0, 1.47, 0.0, 0.5, 0.1, 0.38);
    b.part('box', L.mantle || robe, 0, 0.98, -0.215, 0.56, 0.86, 0.06);
    if (L.circlet) b.part('torus:0.07', '#e3b448', 0, HEAD_Y + 0.13, -0.005, 0.305, 0.305, 0.305, Math.PI / 2, 0, 0);
  } else {
    b.part('cap', hair, 0, HEAD_Y + 0.015, -0.005, HEAD_R * 1.05, HEAD_R * 1.1, HEAD_R * 1.05, -0.62, 0, 0);
    if (L.beard !== false) { b.part('sph', hair, 0, HEAD_Y - 0.15, 0.085, 0.2, 0.17, 0.185); b.part('box', hair, 0, HEAD_Y - 0.065, HEAD_R - 0.02, 0.17, 0.035, 0.05); }
    /* kippah: sits on the crown, slightly back */
    b.part('cap:0.74', L.rim || '#f4f1e8', 0, HEAD_Y + 0.02, -0.005, 0.297, 0.312, 0.297, -0.3, 0, 0);
    b.part('cap:0.62', L.kippah || '#1d3a73', 0, HEAD_Y + 0.02, -0.005, 0.302, 0.318, 0.302, -0.3, 0, 0);
    if (L.crown) {
      b.part('torus:0.13', '#e3b448', 0, HEAD_Y + 0.165, 0, 0.245, 0.245, 0.3, Math.PI / 2, 0, 0);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.part('cone:4', '#f0c95a', Math.sin(a) * 0.245, HEAD_Y + 0.25, Math.cos(a) * 0.245, 0.04, 0.11, 0.04); }
    }
    /* tzitzit: white strings at the four corners */
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.part('box', '#fbfaf3', sx * 0.265, 0.85, sz * 0.19, 0.07, 0.07, 0.04);
      for (let k = -1; k <= 1; k++) b.part('box', k === 0 ? '#eef4ff' : '#fbfaf3', sx * (0.265 + k * 0.024), 0.65, sz * (0.19 + Math.abs(k) * 0.008), 0.02, 0.38, 0.02, 0, 0, sx * k * 0.07);
    }
    if (L.armor) {
      b.part('box', L.armor, 0, 1.17, 0, 0.63, 0.5, 0.37); b.part('box', '#6b4a2d', 0, 0.955, 0, 0.64, 0.07, 0.38);
      b.part('sph', L.armor, -0.37, 1.43, 0, 0.14, 0.11, 0.15); b.part('sph', L.armor, 0.37, 1.43, 0, 0.14, 0.11, 0.15);
      for (let i = -2; i <= 2; i++) b.part('box', '#7a5733', i * 0.125, 0.74, 0.2, 0.1, 0.24, 0.03);
    }
    if (L.cloak) { b.part('box', L.cloak, 0, 0.97, -0.215, 0.6, 0.98, 0.06, 0.05, 0, 0); b.part('box', L.cloak, 0, 1.45, -0.03, 0.68, 0.09, 0.3); }
  }
  const sleeve = fem ? robe : (L.armor ? robe : robe);
  const arm = (g, x, y, z, rx) => { g.part('box', sleeve, x, y - 0.17, z, 0.15, 0.36, 0.16); g.part('box', fem ? robe : skin, x, y - 0.49, z, 0.125, 0.3, 0.135); g.part('sph', skin, x, y - 0.69, z, 0.075, 0.085, 0.075); };
  const leg = (g, x, y, z) => { g.part('box', fem ? robe : skin, x, y - 0.37, z, 0.17, 0.74, 0.19); g.part('box', '#6b4a2d', x, y - 0.785, z + 0.045, 0.19, 0.07, 0.3); };
  const group = new THREE.Group(), rig = { group, simple: !!o.simple, phase: Math.random() * 6, pose: 'stand', t: Math.random() * 10 };
  if (o.simple) {
    arm(b, -0.37, SHOULDER_Y, 0); arm(b, 0.37, SHOULDER_Y, 0); leg(b, -0.15, HIP_Y, 0); leg(b, 0.15, HIP_Y, 0);
    rig.body = b.mesh(); group.add(rig.body);
  } else {
    rig.body = b.mesh(); group.add(rig.body);
    const limb = (fn, x, y) => { const g = new GeoBuilder(); fn(g, 0, 0, 0); const m = g.mesh(); m.position.set(x, y, 0); group.add(m); return m; };
    rig.armL = limb(arm, -0.37, SHOULDER_Y); rig.armR = limb(arm, 0.37, SHOULDER_Y); rig.legL = limb(leg, -0.15, HIP_Y); rig.legR = limb(leg, 0.15, HIP_Y);
  }
  const s = o.scale || (fem ? 0.96 : 1); group.scale.set(s, s, s); rig.scale = s;
  return rig;
}
function animatePerson(rig, speed, dt) {
  rig.t += dt;
  const moving = Math.abs(speed) > 0.25; rig.phase += dt * (3 + Math.abs(speed) * 1.25);
  const amp = moving ? clamp(Math.abs(speed) / 5, 0.25, 0.85) : 0, sw = Math.sin(rig.phase) * amp;
  if (rig.simple) { rig.body.position.y = moving ? Math.abs(Math.sin(rig.phase)) * 0.06 : 0; rig.body.rotation.z = moving ? Math.sin(rig.phase) * 0.04 : 0; rig.body.rotation.x = rig.pose === 'bow' ? 0.35 : 0; return; }
  let lx = sw, rx = -sw, ax = -sw * 0.8, bx = sw * 0.8, lz = 0, az = 0, bodyX = 0;
  switch (rig.pose) {
    case 'ride': lx = rx = -1.15; lz = 0.38; ax = bx = -0.95; break;
    case 'talk': bx = -0.75 + Math.sin(rig.t * 5) * 0.28; break;
    case 'greet': bx = -2.5 + Math.sin(rig.t * 7) * 0.3; break;
    case 'bow': bodyX = 0.32; ax = bx = -0.25; break;
    case 'shofar': bx = -2.15; az = 0.5; break;
    case 'lead': bx = -1.2; break;
  }
  rig.legL.rotation.x = damp(rig.legL.rotation.x, lx, 14, dt); rig.legR.rotation.x = damp(rig.legR.rotation.x, rx, 14, dt);
  rig.legL.rotation.z = -lz; rig.legR.rotation.z = lz;
  rig.armL.rotation.x = damp(rig.armL.rotation.x, ax, 12, dt); rig.armR.rotation.x = damp(rig.armR.rotation.x, bx, 12, dt); rig.armR.rotation.z = az;
  rig.body.rotation.x = damp(rig.body.rotation.x, bodyX, 8, dt);
  rig.body.position.y = moving && rig.pose !== 'ride' ? Math.abs(Math.sin(rig.phase)) * 0.045 : 0;
}

/* ---------- animals (everything rides, nothing drives) ---------- */
const ANIMALS = {
  donkey: { legLen: 0.78, body: [0.52, 0.56, 1.3], col: '#8f877b', dark: '#5f574d', light: '#cfc8bb', neck: [0.26, 0.6, 0.3, 0.5], head: [0.26, 0.3, 0.52], ear: 0.36, tail: 0.5, scale: 1, speed: 8.2, sprint: 10.4, turn: 2.2, name: 'donkey' },
  mule:   { legLen: 0.82, body: [0.56, 0.6, 1.4],  col: '#5b4433', dark: '#33261c', light: '#b79c7d', neck: [0.28, 0.66, 0.32, 0.5], head: [0.27, 0.31, 0.56], ear: 0.3, tail: 0.6, scale: 1.16, speed: 10.2, sprint: 12.6, turn: 2.1, name: 'mule' },
  horse:  { legLen: 1.02, body: [0.56, 0.66, 1.7], col: '#8a4b24', dark: '#2d1a10', light: '#f1e6d6', neck: [0.28, 0.88, 0.34, 0.62], head: [0.25, 0.3, 0.6], ear: 0.16, tail: 0.85, scale: 1.05, speed: 13.6, sprint: 16.5, turn: 2.0, name: 'horse' },
  camel:  { legLen: 1.38, body: [0.7, 0.72, 1.85], col: '#c9a36b', dark: '#8a6c40', light: '#e6d2a8', neck: [0.26, 1.25, 0.3, 0.45], head: [0.24, 0.24, 0.5], ear: 0.1, tail: 0.5, scale: 1, speed: 11.2, sprint: 13.4, turn: 1.8, hump: true, name: 'camel' }
};
function makeAnimal(type, o) {
  o = o || {}; const A = ANIMALS[type], c = o.color || A.col, by = A.legLen + A.body[1] / 2, b = new GeoBuilder(), hz = A.body[2] / 2;
  b.part('box', c, 0, by, 0, A.body[0], A.body[1], A.body[2]);
  b.part('box', A.light, 0, by - A.body[1] / 2 + 0.05, 0, A.body[0] * 0.86, 0.1, A.body[2] * 0.8);
  if (A.hump) b.part('sph', c, 0, by + 0.5, -0.05, 0.4, 0.42, 0.55);
  const ny = by + A.body[1] / 2 + A.neck[1] * 0.3, nz = hz - 0.04 + A.neck[1] * 0.22;
  b.part('box', c, 0, ny, nz, A.neck[0], A.neck[1], A.neck[2], A.neck[3], 0, 0);
  const hy = ny + A.neck[1] * 0.42, hzz = nz + A.neck[1] * 0.3 + A.head[2] * 0.3;
  b.part('box', c, 0, hy, hzz, A.head[0], A.head[1], A.head[2]);
  b.part('box', A.light, 0, hy - 0.04, hzz + A.head[2] / 2 + 0.05, A.head[0] * 0.8, A.head[1] * 0.72, 0.16);
  for (const s of [-1, 1]) { b.part('box', A.dark, s * (A.head[0] / 2 + 0.005), hy + 0.05, hzz + 0.06, 0.03, 0.06, 0.06); b.part('box', c, s * 0.09, hy + A.head[1] / 2 + A.ear / 2, hzz - A.head[2] * 0.3, 0.07, A.ear, 0.05, 0, 0, -s * 0.18); }
  if (type !== 'camel') b.part('box', A.dark, 0, ny + 0.02, nz - A.neck[2] / 2 - 0.02, 0.07, A.neck[1] * 0.95, 0.09, A.neck[3], 0, 0);
  b.part('box', A.dark, 0, by + 0.05 - A.tail / 2 * 0.9, -hz - 0.07, 0.08, A.tail, 0.08, -0.22, 0, 0);
  const cloth = o.cloth || '#b5471a', trim = o.trim || '#f3e3b0';
  if (!o.bare) {
    if (A.hump) { b.part('box', cloth, 0, by + 0.64, -0.05, 0.82, 0.3, 0.86); b.part('box', trim, 0, by + 0.5, -0.05, 0.84, 0.07, 0.9); b.part('box', '#6b4a2d', 0, by + 0.86, 0.34, 0.1, 0.24, 0.1); }
    else { b.part('box', cloth, 0, by + A.body[1] / 2 + 0.04, -0.05, A.body[0] + 0.05, 0.08, 0.66); for (const s of [-1, 1]) { b.part('box', cloth, s * (A.body[0] / 2 + 0.02), by + 0.1, -0.05, 0.05, 0.36, 0.64); b.part('box', trim, s * (A.body[0] / 2 + 0.025), by - 0.1, -0.05, 0.055, 0.06, 0.66); } }
  }
  if (o.pack) {
    const cols = ['#b5471a', '#e3b448', '#2f5fb5', '#6f7f3c', '#8a63bd'];
    for (const s of [-1, 1]) { b.part('box', cols[(o.pack + (s > 0 ? 1 : 0)) % 5], s * (A.body[0] / 2 + 0.24), by + 0.2, 0.25, 0.42, 0.5, 0.6); b.part('cyl:0.6:8', '#c98f5b', s * (A.body[0] / 2 + 0.22), by + 0.22, -0.42, 0.2, 0.52, 0.2); }
    b.part('box', cols[(o.pack + 2) % 5], 0, by + (A.hump ? 1.0 : 0.6), -0.05, 0.6, 0.3, 0.8); b.part('box', '#f3e3b0', 0, by + (A.hump ? 1.18 : 0.78), -0.05, 0.3, 0.1, 0.5);
  }
  const group = new THREE.Group(), body = b.mesh(); group.add(body);
  const legs = [], lx = A.body[0] / 2 - 0.08, lzz = hz - 0.2;
  for (const p of [[-lx, lzz], [lx, lzz], [-lx, -lzz], [lx, -lzz]]) { const g = new GeoBuilder(); g.part('box', c, 0, -A.legLen / 2, 0, 0.13, A.legLen, 0.13); g.part('box', A.dark, 0, -A.legLen + 0.045, 0.01, 0.15, 0.09, 0.16); const m = g.mesh(); m.position.set(p[0], A.legLen, p[1]); group.add(m); legs.push(m); }
  group.scale.set(A.scale, A.scale, A.scale);
  return { group, body, legs, type, def: A, seatY: (by + A.body[1] / 2 + (A.hump ? 0.86 : 0.1)) * A.scale, phase: Math.random() * 6 };
}
function animateAnimal(rig, speed, dt) {
  const moving = Math.abs(speed) > 0.25; rig.phase += dt * (2.5 + Math.abs(speed) * 0.85);
  const amp = moving ? clamp(Math.abs(speed) / 9, 0.18, 0.6) : 0, s = Math.sin(rig.phase) * amp;
  rig.legs[0].rotation.x = damp(rig.legs[0].rotation.x, s, 14, dt); rig.legs[3].rotation.x = damp(rig.legs[3].rotation.x, s, 14, dt);
  rig.legs[1].rotation.x = damp(rig.legs[1].rotation.x, -s, 14, dt); rig.legs[2].rotation.x = damp(rig.legs[2].rotation.x, -s, 14, dt);
  rig.body.position.y = moving ? Math.abs(Math.sin(rig.phase * 2)) * 0.035 : 0;
}
function makeSheep(dark) {
  const b = new GeoBuilder(), w = dark ? '#5a4a3c' : '#f1ece0';
  b.part('sph', w, 0, 0.58, 0, 0.3, 0.28, 0.44); b.part('sph', w, 0, 0.66, 0.1, 0.24, 0.2, 0.3);
  b.part('box', '#3a2f28', 0, 0.68, 0.48, 0.16, 0.17, 0.24); b.part('box', '#3a2f28', -0.1, 0.76, 0.42, 0.05, 0.1, 0.04); b.part('box', '#3a2f28', 0.1, 0.76, 0.42, 0.05, 0.1, 0.04);
  for (const p of [[-0.14, 0.24], [0.14, 0.24], [-0.14, -0.24], [0.14, -0.24]]) b.part('box', '#3a2f28', p[0], 0.17, p[1], 0.07, 0.34, 0.07);
  const group = new THREE.Group(), body = b.mesh(); group.add(body);
  return { group, body, simple: true, phase: Math.random() * 6, pose: 'stand', t: 0 };
}

/* ---------- props ---------- */
function makeBanner(color, h) {
  const b = new GeoBuilder(); h = h || 6.5;
  b.cyl(0, 0, 0, 0.1, 0.12, h, 6, '#5a4028'); b.part('box', color, 0.95, h - 1.0, 0, 1.8, 1.5, 0.06); b.part('box', '#f3e3b0', 0.95, h - 1.62, 0, 1.8, 0.16, 0.08); b.part('sph', '#e3b448', 0, h + 0.1, 0, 0.16);
  return b.mesh();
}
function makeBoulder(r, seed) {
  const b = new GeoBuilder(), rnd = makeRng(seed || 1);
  b.part('ico', '#a2957f', 0, r * 0.45, 0, r, r * 0.8, r * 0.95, rnd(), rnd() * 3, 0); b.part('ico', '#b3a791', r * 0.5, r * 0.25, r * 0.3, r * 0.5, r * 0.4, r * 0.5, 0, rnd() * 3, 0);
  return b.mesh();
}
function makeShofar() { const b = new GeoBuilder(); b.part('cyl:0.35:8', '#c9a56a', 0, 0, 0.22, 0.09, 0.5, 0.09, Math.PI / 2 - 0.5, 0, 0); b.part('cyl:0.6:8', '#b08b4f', 0, 0.16, 0.45, 0.13, 0.22, 0.13, Math.PI / 2 - 1.1, 0, 0); return b.mesh(); }
function makeMarker() {
  const g = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 40, 20, 1, true), MAT.beam); beam.position.y = 20; g.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.9, 3.6, 28), MAT.ring); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.35; g.add(ring);
  g.userData.ring = ring; return g;
}
function makeShadow(r) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 12), MAT.shadow); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; return m; }
function makePointer() { const m = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.5, 4), MAT.gold); m.rotation.x = Math.PI; return m; }

/* NPC looks */
const NPC_SKIN = ['#e0b089', '#d7a57c', '#c98f62', '#b9794f'], NPC_HAIR = ['#2b211a', '#3a2a1d', '#4a3320', '#5c4630', '#8a8580'];
const NPC_ROBE = ['#8a7a55', '#a08e62', '#7d6b3f', '#9c8566', '#b3a27a', '#6f7f5a', '#8c6f52'], NPC_KIP = ['#1d3a73', '#1f1c1a', '#3f5d3a', '#7a2f2f', '#f4f1e8', '#4b3a6b'];
function npcLook(rnd, kind, side) {
  const pick = (a) => a[Math.floor(rnd() * a.length)], sc = side && SIDES[side] ? SIDES[side].color : null;
  if (kind === 'woman') return { female: true, skin: pick(NPC_SKIN), robe: pick(['#7a5a6e', '#6f7f5a', '#8c6f52', '#5a6e8a', '#9a6b4f']), scarf: pick(['#efe3c6', '#e8d9d0', '#dfe6ec', '#f1e9d2']), trim: sc || '#e8dcb8' };
  if (kind === 'soldier') return { skin: pick(NPC_SKIN), hair: pick(NPC_HAIR), beard: rnd() < 0.75, robe: side === 'shaul' ? '#c9571a' : '#2f5fb5', robeLen: 'short', armor: '#8b6a45', sash: sc, kippah: pick(NPC_KIP), rim: sc || '#f4f1e8' };
  if (kind === 'child') return { skin: pick(NPC_SKIN), hair: pick(NPC_HAIR), beard: false, robe: pick(['#5a86c9', '#7aa0d8', '#3f6fb5']), robeLen: 'mid', sash: '#e3b448', kippah: pick(NPC_KIP), rim: '#f4f1e8' };
  return { skin: pick(NPC_SKIN), hair: pick(NPC_HAIR), beard: rnd() < 0.85, robe: pick(NPC_ROBE), robeLen: rnd() < 0.6 ? 'long' : 'mid', sash: sc || pick(['#6b4a2d', '#d8c08a', '#8c2f23']), kippah: pick(NPC_KIP), rim: sc || '#f4f1e8' };
}

/* portraits for the menus: each character rendered once to an image */
function renderPortraits() {
  const out = {};
  try {
    const cv = document.createElement('canvas'); cv.width = 240; cv.height = 300;
    const r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setClearColor(0x000000, 0);
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 240 / 300, 0.1, 50);
    sc.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 0.85)); const d = new THREE.DirectionalLight(0xfff0d0, 0.75); d.position.set(2, 3, 4); sc.add(d);
    for (const id of ORDER) {
      const rig = makePerson(CHARS[id].look, {}); rig.group.rotation.y = 0.42; sc.add(rig.group);
      cam.position.set(0, 1.5, 3.35); cam.lookAt(0, 1.34, 0); r.render(sc, cam); out[id] = cv.toDataURL('image/png'); sc.remove(rig.group);
    }
    r.dispose(); if (r.forceContextLoss) r.forceContextLoss();
  } catch (e) { /* portraits are decoration: menus fall back to initials */ }
  return out;
}
