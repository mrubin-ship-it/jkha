/* =====================================================================
   ACTORS — people and animals in the world, followers, flocks
   ===================================================================== */
class Trail {
  constructor() { this.pts = []; }
  reset(x, z, h, len) { this.pts = []; for (let i = Math.ceil(len || 40); i >= 0; i--) this.pts.push([x - Math.sin(h) * i, z - Math.cos(h) * i]); }
  push(x, z) { const l = this.pts[this.pts.length - 1]; if (!l || Math.hypot(x - l[0], z - l[1]) >= 0.8) { this.pts.push([x, z]); if (this.pts.length > 900) this.pts.shift(); } }
  back(d, hx, hz) {
    let px = hx, pz = hz, acc = 0;
    for (let i = this.pts.length - 1; i >= 0; i--) { const q = this.pts[i], seg = Math.hypot(px - q[0], pz - q[1]); if (acc + seg >= d) { const t = (d - acc) / (seg || 1); return [px + (q[0] - px) * t, pz + (q[1] - pz) * t]; } acc += seg; px = q[0]; pz = q[1]; }
    return [px, pz];
  }
}
class Actor {
  constructor(kind, rig, o) {
    o = o || {};
    this.kind = kind; this.rig = rig; this.group = rig.group; this.x = 0; this.z = 0; this.y = 0; this.h = 0; this.v = 0;
    this.radius = kind === 'person' ? 0.45 : kind === 'sheep' ? 0.45 : 1.15;
    this.id = o.id || null; this.name = o.name || null; this.side = o.side || null; this.temp = !!o.temp; this.mount = null; this.rider = null; this.ai = null;
    this.pose = 'stand'; this.stuck = false; this.always = !!o.always; this.gone = false; this.trail = null; this.label = o.label || null;
    this.shadow = makeShadow(kind === 'person' ? 0.42 : kind === 'sheep' ? 0.42 : 0.95);
  }
  place(x, z, h) { this.x = x; this.z = z; if (h != null) this.h = h; this.v = 0; this.stuck = false; if (this.trail) this.trail.reset(x, z, this.h, 60); return this; }
  face(x, z) { this.h = Math.atan2(x - this.x, z - this.z); return this; }
  update(dt, cam) {
    if (this.gone) return;
    if (this.hidden) { this.group.visible = false; this.shadow.visible = false; return; }
    const far = !this.always && cam && (Math.abs(this.x - cam.x) > 340 || Math.abs(this.z - cam.z) > 340);
    if (far) { this.group.visible = false; this.shadow.visible = false; if (this.ai && this.keepAI) this.ai(this, dt); return; }
    if (this.ai) this.ai(this, dt);
    const m = this.kind === 'person' ? this.mount : null;
    if (m) { this.x = m.x; this.z = m.z; this.h = m.h; this.v = m.v; }
    const gy = Math.max(H(this.x, this.z), -0.5); this.y = gy;
    this.group.visible = true; this.group.rotation.y = this.h;
    if (m) { this.group.position.set(this.x, m.y + m.rig.seatY - HIP_Y * this.rig.scale + 0.03 + m.rig.body.position.y * m.rig.def.scale, this.z); this.rig.pose = 'ride'; this.shadow.visible = false; }
    else { this.group.position.set(this.x, gy, this.z); this.rig.pose = this.pose; this.shadow.visible = true; this.shadow.position.set(this.x, gy + 0.07, this.z); }
    if (this.kind === 'animal') animateAnimal(this.rig, this.v, dt); else animatePerson(this.rig, m ? 0 : this.v, dt);
    if (this.trail && !this.rider) { /* a riderless animal keeps no trail */ }
  }
}
const AI = {
  steer(a, tx, tz, dt, max, collideR) {
    const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz), want = d > 0.5 ? Math.min(max, d * 1.8) : 0;
    a.v = damp(a.v, want, 6, dt);
    if (d > 0.25) a.h = angDamp(a.h, Math.atan2(dx, dz), 7, dt);
    const step = Math.min(d, a.v * dt);
    if (d > 1e-3 && step > 0) { let nx = a.x + dx / d * step, nz = a.z + dz / d * step; if (collideR) { const m = World.collide(nx, nz, collideR); nx = m.x; nz = m.z; a.lastHit = m; } a.x = nx; a.z = nz; }
    return d;
  },
  /* follow the leader's footsteps at a set distance, optionally offset sideways (two columns) */
  follow(leaderFn, gap, o) {
    o = o || {};
    return (a, dt) => {
      const L = leaderFn();
      if (!L || !L.trail || a.stuck) { a.v = damp(a.v, 0, 8, dt); return; }
      const p = L.trail.back(gap, L.x, L.z); let tx = p[0], tz = p[1];
      if (o.lat) { const q = L.trail.back(gap + 1.6, L.x, L.z), dx = p[0] - q[0], dz = p[1] - q[1], l = Math.hypot(dx, dz) || 1; tx += -dz / l * o.lat; tz += dx / l * o.lat; }
      if (o.blocked && o.blocked(a)) { a.v = damp(a.v, 0, 8, dt); a.waiting = true; return; }
      a.waiting = false;
      AI.steer(a, tx, tz, dt, o.max || 12, o.radius || 0);
      if (o.snag && a.lastHit && a.lastHit.snag && !(a.free > 0)) { a.stuck = true; a.v = 0; if (o.onSnag) o.onSnag(a); }
    };
  },
  path(points, speed, o) { let i = 0; o = o || {}; return (a, dt) => { if (i >= points.length) { a.v = damp(a.v, 0, 6, dt); if (o.done) { const f = o.done; o.done = null; f(a); } return; } if (AI.steer(a, points[i][0], points[i][1], dt, speed) < 1.3) i++; }; },
  wander(cx, cz, r, speed, seed) {
    const rnd = makeRng(seed || 1); let tx = cx, tz = cz, wait = rnd() * 5, ready = false;
    return (a, dt) => {
      if (!ready) { ready = true; tx = a.x; tz = a.z; }
      if (wait > 0) { wait -= dt; a.v = damp(a.v, 0, 6, dt); return; }
      const d = AI.steer(a, tx, tz, dt, speed, 0.5);
      if (d < 1 || (a.lastHit && a.lastHit.hit && rnd() < 0.03)) { const an = rnd() * TAU, rr = Math.sqrt(rnd()) * r; tx = cx + Math.cos(an) * rr; tz = cz + Math.sin(an) * rr; wait = 1 + rnd() * 6; }
    };
  },
  face(targetFn) { return (a, dt) => { const t = targetFn(); if (t) a.h = angDamp(a.h, Math.atan2(t.x - a.x, t.z - a.z), 5, dt); a.v = damp(a.v, 0, 8, dt); }; }
};
/* a flock of sheep drifting back and forth across a road */
class Flock {
  constructor(game, ax, az, bx, bz, n, seed) {
    this.a = [ax, az]; this.b = [bx, bz]; this.t = 0.5; this.dir = 1; this.sheep = []; this.baaT = 0;
    const rnd = makeRng(seed || 3);
    for (let i = 0; i < n; i++) {
      const s = game.addActor(new Actor('sheep', makeSheep(rnd() < 0.2), { temp: true }));
      s.off = [(rnd() - 0.5) * 9, (rnd() - 0.5) * 9]; s.scare = 0; s.place(lerp(ax, bx, 0.5) + s.off[0], lerp(az, bz, 0.5) + s.off[1], rnd() * TAU); this.sheep.push(s);
    }
  }
  update(dt, px, pz, pr) {
    this.t += dt * this.dir * 0.03; if (this.t > 1) { this.t = 1; this.dir = -1; } if (this.t < 0) { this.t = 0; this.dir = 1; }
    const cx = lerp(this.a[0], this.b[0], this.t), cz = lerp(this.a[1], this.b[1], this.t), nx = this.b[0] - this.a[0], nz = this.b[1] - this.a[1], nl = Math.hypot(nx, nz) || 1;
    let bump = false; this.baaT -= dt;
    for (const s of this.sheep) {
      const d = Math.hypot(s.x - px, s.z - pz);
      if (d < pr + 3.2) { s.scare = 7; if (d < pr + 0.9) bump = true; }
      s.scare -= dt;
      let tx = cx + s.off[0], tz = cz + s.off[1], sp = 1.4;
      if (s.scare > 0) { const side = (s.off[0] * nx + s.off[1] * nz) >= 0 ? 1 : -1; tx = cx + s.off[0] * 0.5 + nx / nl * side * 15; tz = cz + s.off[1] * 0.5 + nz / nl * side * 15; sp = 5.4; }
      AI.steer(s, tx, tz, dt, sp);
    }
    if (bump && this.baaT <= 0) { this.baaT = 1.6; Sfx.play('baa'); }
    return bump;
  }
  blocks(x, z, r) { for (const s of this.sheep) if (Math.hypot(s.x - x, s.z - z) < r) return true; return false; }
}
