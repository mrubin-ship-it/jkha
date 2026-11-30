/* =====================================================================
   GAME — state, player control, camera, mission flow, saving
   ===================================================================== */
const HOME = { ritzpah: [744, -431, W], ishboshet: [748, -446, W], avner: [578, -398, S], paltiel: [126, -244, S], michal: [134, -246, S], dovid: [COURT.x, COURT.z + 6, N], yoav: [COURT.x - 5, COURT.z + 4, N], avishai: [COURT.x + 5, COURT.z + 4, N] };
const STARTS = [[746, -431], [748, -440], [129, -234], [62, -16], [640, -424], [-80, 322], [CHEV.gateX, CHEV.z0 - 20], [POOL.x - 4, POOL.z + 52]];
const FREE_MOUNTS = [['donkey', 738, -423], ['mule', 741, -435], ['horse', 581, -449], ['camel', 140, -238], ['donkey', 66, -12], ['horse', -86, 318], ['camel', POOL.x + 4, POOL.z + 40], ['mule', COURT.x + 8, COURT.z - 10], ['horse', CHEV.gateX + 6, CHEV.z0 - 18], ['donkey', 626, -770], ['donkey', -56, -512]];
function freshSave() { return { v: 1, players: {}, done: 0, stars: {}, times: {}, stamps: [], feuds: [], adds: [], total: 0, trust: {}, seen: {}, missed: [] }; }
function freshTrust() { return { total: 0, first: 0, mistakes: 0, lookups: 0, missed: [] }; }

const Game = {
  mode: 'boot', clock: 0, dt: 0, save: null, actors: [], C: {}, flocks: [], props: [], followers: [], blips: [], extraStats: [], player: null, mission: null, missionIdx: -1, step: null, stepIdx: -1, missionT: 0,
  target: null, route: null, routeT: 0, slowT: 0, stamina: 1, tired: 0, promptObj: null, hintOverride: null, fast: false, auto: false, free: false, camYaw: 0, orbitA: 0, lead: { x: 0, z: 0, trail: new Trail() },
  trust: freshTrust(), sessQ: {}, testWrong: 0, waitFor: 0, autoGoal: null, cp: null, rnd: makeRng(777), perf: { n: 0, sum: 0 }, splashT: 0, sw: null, shofar: null, bump: false, stuckT: 0, lastPos: [0, 0], wiggle: 0, mapFromPause: false, result: null,

  init() {
    Input.init();
    const canvas = el('gl');
    try { this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { this.renderer = null; }
    if (!this.renderer) { UI.show('nogl', true); UI.show('title', false); return; }
    initMaterials();
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(55, 1, 0.5, 2600);
    World.build(this.scene);
    this.marker = makeMarker(); this.marker.visible = false; this.scene.add(this.marker);
    this.pointer = makePointer(); this.pointer.visible = false; this.scene.add(this.pointer);
    for (const id of ORDER) { const a = this.addActor(new Actor('person', makePerson(CHARS[id].look, {}), { id, name: CHARS[id].short, side: CHARS[id].side })); this.C[id] = a; }
    const s = Store.load(); this.save = s && s.v === 1 ? Object.assign(freshSave(), s) : freshSave();
    UI.init(this); UI.portraits = renderPortraits(); MP.boot();
    this.setFast(false); this.resize(); window.addEventListener('resize', () => this.resize());
    const unlock = () => Sfx.unlock(); window.addEventListener('pointerdown', unlock); window.addEventListener('keydown', unlock);
    this.toTitle();
    let last = performance.now();
    const loop = (t) => { requestAnimationFrame(loop); const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000)); last = t; this.frame(dt); };
    requestAnimationFrame(loop);
  },
  resize() { const a = el('app'), w = Math.max(1, a.clientWidth), hh = Math.max(1, a.clientHeight); this.w = w; this.h = hh; this.renderer.setSize(w, hh, false); this.cam.aspect = w / hh; this.cam.updateProjectionMatrix(); },
  setFast(b) { this.fast = b; this.renderer.setPixelRatio(b ? 0.75 : Math.min(window.devicePixelRatio || 1, 1.5)); this.scene.fog.near = b ? 120 : 170; this.scene.fog.far = b ? 430 : 640; if (this.w) this.resize(); },
  frame(dt) { this.update(dt); this.renderer.render(this.scene, this.cam); Input.endFrame(); },
  fade(on) { el('fade').classList.toggle('on', !!on); },
  fadeThrough(fn) { if (this.auto && !this.hold) { fn(); return; } this.fade(true); setTimeout(() => { fn(); this.fade(false); }, 430); },

  /* ----- actors and props ----- */
  addActor(a) { this.scene.add(a.group); this.scene.add(a.shadow); this.actors.push(a); return a; },
  removeActor(a) { a.gone = true; this.scene.remove(a.group); this.scene.remove(a.shadow); a.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); a.shadow.geometry.dispose(); },
  clearTemp() {
    for (const a of this.actors) if (a.temp) this.removeActor(a);
    this.actors = this.actors.filter((a) => !a.temp);
    for (const p of this.props) { this.scene.remove(p); if (p.geometry) p.geometry.dispose(); }
    this.props = []; this.flocks = []; this.followers = []; World.dyn = []; this.autoGoal = null; this.waitFor = 0;
    if (this.shofar && this.shofar.parent) this.shofar.parent.remove(this.shofar); this.shofar = null;
    for (const id of ORDER) { const a = this.C[id]; a.mount = null; a.ai = null; a.pose = 'stand'; a.stuck = false; a.v = 0; }
  },
  homeAll() { for (const id of ORDER) { const p = HOME[id]; this.C[id].place(p[0], p[1], p[2]); } },
  npc(kind, x, z, hd, o) { o = o || {}; const a = this.addActor(new Actor('person', makePerson(npcLook(this.rnd, kind, o.side), { simple: !o.full, scale: kind === 'child' ? 0.62 : undefined }), { temp: true, side: o.side, label: o.label })); a.place(x, z, hd || 0); return a; },
  animal(type, x, z, hd, o) { o = o || {}; const a = this.addActor(new Actor('animal', makeAnimal(type, o), { temp: true })); a.type = type; a.rideable = !!o.rideable; a.radius = type === 'camel' ? 1.3 : type === 'horse' ? 1.15 : 1.0; a.place(x, z, hd || 0); return a; },
  rider(kind, type, x, z, hd, o) { const man = this.npc(kind, x, z, hd, Object.assign({ full: true }, o)), beast = this.animal(type, x, z, hd, { cloth: o && o.side ? SIDES[o.side].color : undefined }); this.mountUp(man, beast); return { man, beast }; },
  boulder(x, z, r, snag) { const m = makeBoulder(r, Math.floor(x * 7 + z * 13)); m.position.set(x, H(x, z) - 0.25, z); this.scene.add(m); this.props.push(m); const c = { x, z, r: r * 0.92, circle: true, snag: !!snag }; World.dyn.push(c); return c; },
  banner(x, z, color) { const m = makeBanner(color, 7); m.position.set(x, H(x, z), z); this.scene.add(m); this.props.push(m); return m; },
  flock(ax, az, bx, bz, n, seed) { const f = new Flock(this, ax, az, bx, bz, n, seed); this.flocks.push(f); return f; },
  freeSpot(x, z, r) { const p = World.collide(x, z, r || 1.5); return { x: p.x, z: p.z }; },
  crowdAt(x, z, r, n, o) {
    o = o || {};
    for (let i = 0, tries = 0; i < n && tries < n * 12; tries++) {
      const a = this.rnd() * TAU, rr = Math.sqrt(this.rnd()) * r, px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
      if (World.collide(px, pz, 1.2).hit) continue;
      const k = o.kind || (this.rnd() < 0.3 ? 'woman' : this.rnd() < 0.18 ? 'child' : 'man'), p = this.npc(k, px, pz, this.rnd() * TAU, { side: o.side });
      p.ai = AI.wander(x, z, r, 1.3 + this.rnd() * 0.5, Math.floor(this.rnd() * 1e6)); i++;
    }
  },
  mountUp(p, a) { if (p.mount) this.dismount(p); p.mount = a; a.rider = p; p.x = a.x; p.z = a.z; p.h = a.h; if (p === this.player) this.refreshBadge(); },
  dismount(p) { const a = p.mount; if (!a) return; p.mount = null; a.rider = null; a.v = 0; const s = World.collide(a.x + Math.cos(a.h) * 1.7, a.z - Math.sin(a.h) * 1.7, 0.5); p.x = s.x; p.z = s.z; p.v = 0; if (p === this.player) this.refreshBadge(); },
  follow(a, gap, o) { a.ai = AI.follow(() => this.lead, gap, o || {}); if (this.followers.indexOf(a) < 0) this.followers.push(a); },
  followPerson(a, gap, o) { a.pose = 'stand'; a.ai = AI.follow(() => this.lead, gap, Object.assign({ max: 7.6, radius: 0.45 }, o || {})); if (this.followers.indexOf(a) < 0) this.followers.push(a); },
  giveShofar(a) { if (this.shofar || a.rig.simple) return; this.shofar = makeShofar(); this.shofar.position.set(0, -0.72, 0.06); a.rig.armR.add(this.shofar); },
  edgeAt(a, b, s) {
    const e = World.edgeBetween(a, b), rev = e.a !== a, d = clamp(rev ? e.len - s : s, 0, e.len); let i = 1; while (i < e.cum.length - 1 && e.cum[i] < d) i++;
    const p0 = e.pts[i - 1], p1 = e.pts[i], t = (d - e.cum[i - 1]) / ((e.cum[i] - e.cum[i - 1]) || 1); let tx = p1[0] - p0[0], tz = p1[1] - p0[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; if (rev) { tx = -tx; tz = -tz; }
    return { x: p0[0] + (p1[0] - p0[0]) * t, z: p0[1] + (p1[1] - p0[1]) * t, tx, tz, nx: -tz, nz: tx };
  },

  /* ----- small services for missions ----- */
  vehicle() { return this.player.mount || this.player; },
  near(x, z, d) { const v = this.vehicle(); return Math.hypot(v.x - x, v.z - z) < d; },
  ask(text, fn) { this.promptObj = { text, fn }; },
  /* a passport check: o = { asker: charId or {name, side}, about: [charId, ...], line } */
  quiz(o, done) { this.promptObj = null; Quiz.start(this, o, () => { this.mode = 'play'; this.retarget(); if (done) done(); }); },
  toast(t, sub, kind) { UI.toast(t, sub, kind); },
  setHint(t) { this.hintOverride = t; },
  playerName(id) { const p = this.save.players || {}, names = Object.keys(p); if (p[id]) return p[id]; return names.length === 1 ? p[names[0]] : ''; },
  refreshBadge() { if (!this.player) return; UI.setBadge(this.player.id, this.playerName(this.player.id), this.player.mount ? this.player.mount.type : null); },
  stamp(key) {
    if (this.save.stamps.indexOf(key) >= 0) return;
    this.save.stamps.push(key); const L = stampLabel(key); UI.toast('Passport stamped: ' + L.en + (L.he ? '  ' + L.he : ''), this.save.stamps.length + ' of ' + ALL_STAMPS.length + ' stamps', 'stamp'); Sfx.play('stamp'); Store.save(this.save);
  },
  endFeud(id) { if (MP.on) MP.pushFeud(id); if (this.save.feuds.indexOf(id) >= 0) return; this.save.feuds.push(id); UI.setPeace(this.save.feuds.length); Sfx.play('ok'); Store.save(this.save); },
  setTarget(t) { this.target = t || null; this.route = null; this.routeT = 0; this.marker.visible = !!t; if (t) this.marker.position.set(t.x, Math.max(H(t.x, t.z), 0), t.z); },
  retarget() { const s = this.step; this.setTarget(s && s.target ? s.target.call(s, this) : null); },
  putPlayer(x, z, hd, mount) {
    const p = this.player; if (p.mount && p.mount !== mount) { p.mount.rider = null; p.mount = null; }
    p.ai = null; p.pose = 'stand'; p.place(x, z, hd);
    if (mount) { mount.ai = null; mount.place(x, z, hd); this.mountUp(p, mount); }
    this.lead.x = x; this.lead.z = z; this.lead.trail.reset(x, z, hd, 60); this.refreshBadge();
  },
  resetTo(cp, msg) {
    if (!cp) return; const v = this.vehicle(); v.x = cp.x; v.z = cp.z; v.h = cp.h; v.v = 0; if (this.player.mount) { this.player.x = v.x; this.player.z = v.z; this.player.h = v.h; }
    this.lead.x = v.x; this.lead.z = v.z; this.lead.trail.reset(v.x, v.z, v.h, 60); this.snapCam(); if (msg) UI.toast(msg); Sfx.play('bad');
  },

  /* ----- menus ----- */
  toTitle() {
    this.mode = 'title'; this.mission = null; this.free = false; this.clearTemp(); this.homeAll(); World.setTOD('golden'); this.setTarget(null); this.pointer.visible = false;
    ['hud', 'pause', 'bigmap', 'book', 'results', 'roster', 'card', 'cine', 'quiz', 'online', 'host', 'helpcard'].forEach((id) => UI.show(id, false)); el('switch').hidden = true; Quiz.active = false; UI.setPeace(this.save.feuds.length); UI.showTitle();
    this.crowdAt(POOL.x, POOL.z, 44, 8, {}); [[-12, -24, 'shaul'], [12, -24, 'shaul'], [-12, 24, 'dovid'], [12, 24, 'dovid']].forEach((b) => this.banner(POOL.x + b[0], POOL.z + b[1], SIDES[b[2]].color));
  },
  openRoster() { UI.show('results', false); UI.showRoster(); },
  startNew(players) {
    this.save = freshSave(); this.save.players = players || {}; Store.save(this.save); UI.setPeace(0); UI.show('roster', false);
    this.fadeThrough(() => { this.clearTemp(); this.homeAll(); this.mode = 'cine'; Cine.play(this, prologue(this), () => this.startMission(0)); });
  },
  continueGame() { UI.show('title', false); this.fadeThrough(() => this.startMission(Math.min(this.save.done, MISSIONS.length - 1))); },
  openFreeRoam() { UI.showFreeRoam(this); },
  togglePause() { if (this.mode === 'play') { this.mode = 'pause'; UI.showPause(this); } else if (this.mode === 'pause') { UI.show('pause', false); UI.show('book', false); this.mode = 'play'; } },
  toggleMap() {
    if (this.mode === 'play') { this.mode = 'map'; this.mapFromPause = false; UI.openMap(this); }
    else if (this.mode === 'map' || this.mode === 'pause') { UI.show('bigmap', false); if (this.mapFromPause) { this.mapFromPause = false; this.mode = 'pause'; UI.showPause(this); } else this.mode = 'play'; }
  },

  /* ----- mission flow ----- */
  startMission(i) {
    const m = MP.on && MISSIONS[i].char === 'dovid' ? MP_DOVID : MISSIONS[i]; this.missionIdx = i; this.mission = m; this.free = false; this.mode = 'card';
    ['hud', 'title', 'results', 'pause', 'roster'].forEach((id) => UI.show(id, false)); el('switch').hidden = true;
    this.clearTemp(); this.homeAll(); World.setTOD(m.tod); this.player = this.C[m.char]; this.rnd = makeRng(1000 + i); this.setTarget(null); this.step = null; this.pointer.visible = false;
    this.trust = freshTrust(); this.sessQ = {};
    m.setup(this); this.refreshBadge(); UI.setPeace(this.save.feuds.length);
    UI.missionCard(this, i, () => Cine.play(this, m.intro(this), () => this.beginPlay()));
  },
  beginPlay() {
    const m = this.mission;
    this.fadeThrough(() => { World.setTOD(m.tod); m.begin(this); this.stepIdx = -1; this.missionT = 0; this.stamina = 1; this.tired = 0; this.mode = 'play'; UI.show('hud', true); this.nextStep(true); this.snapCam(); });
  },
  nextStep(first) {
    this.stepIdx++; const s = this.mission.steps[this.stepIdx];
    if (!s) { this.completeMission(); return; }
    this.step = s; const v = this.vehicle(); this.cp = { x: v.x, z: v.z, h: v.h }; this.hintOverride = null; this.promptObj = null;
    if (s.enter) s.enter.call(s, this);
    if (MP.on) MP.reportStep(typeof s.text === 'function' ? s.text(this) : s.text);
    this.retarget(); if (!first) Sfx.play('ok');
  },
  completeMission(skipped) {
    /* stars come from the passport checks: every wrong answer or look in a passport costs one */
    const m = this.mission, i = this.missionIdx, t = this.missionT, tr = this.trust, st = skipped ? 1 : clamp(3 - tr.mistakes - tr.lookups, 1, 3);
    this.result = { time: t, stars: st, note: skipped ? 'skipped' : '', trust: tr }; this.step = null; this.setTarget(null); UI.show('hud', false); this.pointer.visible = false;
    const after = () => {
      const s = this.save; s.done = Math.max(s.done, i + 1); s.stars[m.id] = Math.max(s.stars[m.id] || 0, st); if (!skipped) { s.times[m.id] = s.times[m.id] ? Math.min(s.times[m.id], t) : t; const old = s.trust[m.id]; if (!old || tr.first / Math.max(tr.total, 1) >= old.first / Math.max(old.total, 1)) s.trust[m.id] = { first: tr.first, total: tr.total }; }
      if (s.adds.indexOf(m.char) < 0) s.adds.push(m.char); Store.save(s); this.mode = 'card'; Sfx.play('pass');
      if (MP.on) MP.reportDone(st, tr);
      UI.doneCard(this, i, this.result, () => { if (MP.on) MP.afterMission(); else if (i + 1 < MISSIONS.length) this.switchTo(i + 1); else this.finish(); });
    };
    const shots = m.outro(this);
    if (skipped) { Cine.G = this; shots.forEach((sh) => { if (sh.setup) sh.setup(this); sh.lines.forEach((L) => Cine.apply(L)); }); after(); }
    else this.fadeThrough(() => Cine.play(this, shots, after));
  },
  skipMission() { if (!this.mission) return; UI.show('pause', false); this.mode = 'play'; this.completeMission(true); },
  restartMission() { if (!this.mission) return; UI.show('pause', false); this.fadeThrough(() => this.startMission(this.missionIdx)); },
  switchTo(i) {
    const st = STARTS[i], c = CHARS[MISSIONS[i].char]; this.mode = 'switch'; Sfx.play('switch');
    this.sw = { t: 0, dur: this.auto && !this.hold ? 0.05 : 3.2, fx: this.cam.position.x, fy: this.cam.position.y, fz: this.cam.position.z, tx: st[0], tz: st[1], next: i };
    const s = el('switch'); s.textContent = ''; s.appendChild(h('div', { class: 'eyebrow', text: 'Next passport' })); s.appendChild(h('b', { text: c.en })); s.appendChild(h('div', { lang: 'he', class: 'he-title', text: c.he })); s.hidden = false;
  },
  updateSwitch(dt) {
    const s = this.sw; s.t += dt; const k = clamp(s.t / s.dur, 0, 1), up = smooth(0, 0.28, k), across = smooth(0.18, 0.82, k), down = smooth(0.74, 1, k);
    const x = lerp(s.fx, s.tx, across), z = lerp(s.fz, s.tz + 30, across), endY = H(s.tx, s.tz) + 16, y = lerp(lerp(s.fy, 250, up), endY, down);
    this.cam.position.set(x, y, z); this.cam.lookAt(x, 0, z - lerp(70, 34, down));
    if (k >= 1) { el('switch').hidden = true; this.startMission(s.next); }
  },
  finish() { this.mode = 'results'; UI.show('hud', false); World.setTOD('golden'); UI.showResults(this); },
  startFreeRoam(id) {
    UI.show('roster', false);
    this.fadeThrough(() => {
      this.clearTemp(); this.homeAll(); World.setTOD('noon'); this.mission = null; this.free = true; this.player = this.C[id]; this.rnd = makeRng(4242);
      FREE_MOUNTS.forEach((m) => { const p = this.freeSpot(m[1], m[2], 1.6); this.animal(m[0], p.x, p.z, this.rnd() * TAU, { rideable: true, cloth: ['#b5471a', '#2f5fb5', '#6f7f3c', '#7a2f8a'][Math.floor(this.rnd() * 4)] }); });
      this.crowdAt(-230, 712, 24, 7, { side: 'dovid' }); this.crowdAt(POOL.x, POOL.z, 40, 7, {}); this.crowdAt(640, -430, 40, 6, { side: 'shaul' }); this.crowdAt(-80, 330, 38, 4, {}); this.crowdAt(60, -20, 30, 4, {}); this.crowdAt(620, -780, 34, 4, {});
      const hp = HOME[id]; this.putPlayer(hp[0], hp[1], hp[2]); this.step = FREE_STEP; this.stepIdx = 0; this.stamina = 1; this.mode = 'play'; UI.show('hud', true); UI.setPeace(this.save.feuds.length); this.retarget(); this.snapCam();
    });
  },

  /* ----- the frame ----- */
  update(dt) {
    this.dt = dt; this.clock += dt; const m = this.mode;
    if (m === 'play') { if (Input.hit('Escape') || Input.hit('KeyP')) this.togglePause(); else if (Input.hit('KeyM')) this.toggleMap(); }
    else if (m === 'pause') { if (Input.hit('Escape') || Input.hit('KeyP')) this.togglePause(); }
    else if (m === 'map') { if (Input.hit('KeyM') || Input.hit('Escape')) this.toggleMap(); }
    else if (m === 'card') { if (Input.hit('Enter') || Input.hit('Space') || (this.auto && !this.hold)) UI.cardGo(); }
    if (this.mode === 'play') this.updatePlay(dt);
    else if (this.mode === 'cine') Cine.update(dt);
    else if (this.mode === 'switch') this.updateSwitch(dt);
    else if (this.mode === 'quiz') Quiz.update(dt);
    if (this.mode !== 'pause' && this.mode !== 'map') {
      const c = this.cam.position;
      for (const a of this.actors) if (a.kind !== 'person') a.update(dt, c);
      for (const a of this.actors) if (a.kind === 'person') a.update(dt, c);
      if (this.mode !== 'play') for (const f of this.flocks) f.update(dt, 1e6, 1e6, 0);
    }
    if (MP.on) MP.tick(dt);
    this.updateCamera(dt); World.tick(dt, this.cam);
  },
  snapCam() { const v = this.vehicle(); this.camYaw = v.h; this.cam.position.set(v.x - Math.sin(v.h) * 12, Math.max(H(v.x, v.z), 0) + 6, v.z - Math.cos(v.h) * 12); },
  updateCamera(dt) {
    const cam = this.cam;
    const fov = this.mode === 'cine' && Cine.active ? Cine.fov || 36 : 55; if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    if (this.mode === 'cine' && Cine.active) { cam.position.copy(Cine.pos); cam.lookAt(Cine.look); return; }
    if (this.mode === 'title' || this.mode === 'results' || this.mode === 'host') { this.orbitA += dt * 0.07; cam.position.set(POOL.x + Math.sin(this.orbitA) * 70, H(POOL.x, POOL.z) + 23, POOL.z + Math.cos(this.orbitA) * 70); cam.lookAt(POOL.x, H(POOL.x, POOL.z) + 2, POOL.z); return; }
    if (this.mode === 'card' && this.player) { const p = this.player; this.orbitA += dt * 0.16; const gy = Math.max(H(p.x, p.z), 0); cam.position.set(p.x + Math.sin(this.orbitA) * 9, gy + (p.mount ? 4.4 : 3.1), p.z + Math.cos(this.orbitA) * 9); cam.lookAt(p.x, gy + (p.mount ? 2.6 : 1.5), p.z); return; }
    if ((this.mode === 'play' || this.mode === 'pause' || this.mode === 'map' || this.mode === 'quiz') && this.player) {
      const v = this.vehicle(), mounted = !!this.player.mount, tk = flatWeight(v.x, v.z); this.lift = damp(this.lift || 0, this.followers.length ? 1 : 0, 2, dt);   // look over the heads of whoever is following
      const dist = lerp(mounted ? 13.5 : 9.5, mounted ? 12 : 9, tk) + this.lift * 2.2, hgt = lerp(mounted ? 6.4 : 4.4, mounted ? 9.6 : 7.4, tk) + this.lift * 4.2;
      this.camYaw = angDamp(this.camYaw, v.h, 2.6, dt);
      const gy = Math.max(H(v.x, v.z), -0.4), tx = v.x - Math.sin(this.camYaw) * dist, tz = v.z - Math.cos(this.camYaw) * dist, ty = Math.max(gy + hgt, H(tx, tz) + 1.8);
      cam.position.set(damp(cam.position.x, tx, 8, dt), damp(cam.position.y, ty, 5, dt), damp(cam.position.z, tz, 8, dt));
      cam.lookAt(v.x + Math.sin(v.h) * 2.5, gy + (mounted ? 2.7 : 1.6), v.z + Math.cos(v.h) * 2.5);
    }
  },
  updatePlay(dt) {
    const p = this.player, veh = this.vehicle(), def = p.mount ? p.mount.rig.def : null;
    this.hintOverride = null; this.promptObj = null; this.extraStats.length = 0; this.waitFor = 0;
    /* the mission step (it may ask a question, add a stat line, or finish) */
    if (!p.mount) { let best = null, bd = 3.8; for (const a of this.actors) if (a.rideable && !a.rider && !a.gone) { const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < bd) { bd = d; best = a; } } if (best) this.ask('Climb on the ' + best.type, () => { this.mountUp(p, best); best.ai = null; this.lead.trail.reset(best.x, best.z, best.h, 40); Sfx.play('join'); }); }
    const s = this.step;
    if (s) {
      let done = false;
      if (s.tick) done = s.tick.call(s, this, dt) === true; else if (this.target && this.target.r > 0) done = this.near(this.target.x, this.target.z, this.target.r);
      if (done) { this.nextStep(); if (this.mode !== 'play') return; }
    }
    const inp = this.auto ? this.autopilot(dt) : Input.read();
    if (this.promptObj && inp.action) { const f = this.promptObj.fn; this.promptObj = null; f(); }
    if (this.mode !== 'play') return;
    const v = this.vehicle(), d2 = this.player.mount ? this.player.mount.rig.def : null;
    /* stamina: running and galloping drain the green bar */
    const want = inp.sprint && inp.throttle > 0 && this.tired <= 0 && this.stamina > 0.02;
    this.stamina = clamp(this.stamina + (want ? -dt / 5.5 : dt / 7), 0, 1); if (this.stamina <= 0.02 && this.tired <= 0) this.tired = 1.5; if (this.tired > 0) this.tired -= dt;
    let max = d2 ? (want ? d2.sprint : d2.speed) : (want ? 8.2 : 5.0);
    const inWater = H(v.x, v.z) < -0.12; if (inWater) max *= 0.6; if (this.bump) max *= 0.5;
    v.h += inp.turn * (d2 ? d2.turn : 2.9) * dt;
    const tgt = inp.throttle > 0 ? max * inp.throttle : inp.throttle < 0 ? -max * 0.4 : 0;
    v.v = damp(v.v, tgt, tgt === 0 ? 5 : d2 ? 2.6 : 8, dt);
    let nx = v.x + Math.sin(v.h) * v.v * dt, nz = v.z + Math.cos(v.h) * v.v * dt;
    if (inWater && Math.abs(v.z - FORD_Z) < 70) nz += 1.6 * dt;
    const mv = World.move(v.x, v.z, nx, nz, v.radius); v.x = mv.x; v.z = mv.z; if (mv.hit && Math.abs(v.v) > 3) v.v *= 0.93;
    if (this.player.mount) { p.x = v.x; p.z = v.z; p.h = v.h; }
    this.lead.x = v.x; this.lead.z = v.z; this.lead.trail.push(v.x, v.z);
    if (d2) Sfx.hoof(Math.abs(v.v)); if (inWater && Math.abs(v.v) > 2) { this.splashT -= dt; if (this.splashT <= 0) { this.splashT = 0.45; Sfx.play('splash'); } }
    this.bump = false; for (const f of this.flocks) if (f.update(dt, v.x, v.z, v.radius)) this.bump = true;
    this.missionT += dt; this.save.total = (this.save.total || 0) + dt;
    /* stamps, GPS route, HUD */
    this.slowT -= dt;
    if (this.slowT <= 0) {
      this.slowT = 0.3;
      for (const id in PLACES) { const pl = PLACES[id]; if (this.save.stamps.indexOf(id) < 0 && Math.hypot(v.x - pl.x, v.z - pl.z) < pl.r) this.stamp(id); }
      UI.setZone(World.placeAt(v.x, v.z));
      if (this.step && this.step.target && this.target && this.target.live) { const t = this.step.target.call(this.step, this); if (t) { this.target = t; this.marker.position.set(t.x, Math.max(H(t.x, t.z), 0), t.z); } }
      if (this.target) this.route = World.route(v.x, v.z, this.target.x, this.target.z);
    }
    const st = this.step, list = [];
    if (this.target) list.push({ t: Math.round(Math.hypot(v.x - this.target.x, v.z - this.target.z)) + ' m to go' });
    for (const x of this.extraStats) list.push(x);
    UI.setStats(list); UI.setObjective(st ? (typeof st.text === 'function' ? st.text(this) : st.text) : '', this.hintOverride || (st ? st.hint : ''));
    UI.setPrompt(this.promptObj ? this.promptObj.text : null); UI.setStamina(this.stamina, this.stamina < 0.995);
    this.marker.userData.ring.scale.setScalar(1 + Math.sin(this.clock * 4) * 0.08);
    this.pointer.visible = true; this.pointer.position.set(p.x, p.group.position.y + 2.55, p.z); this.pointer.rotation.y = this.clock * 2;
    this.blips.length = 0;
    for (const f of this.flocks) for (const sh of f.sheep) this.blips.push({ x: sh.x, z: sh.z, r: 3.5, c: '#ffffff', s: '#6b5236' });
    for (const a of this.followers) if (!a.gone) this.blips.push({ x: a.x, z: a.z, r: 5, c: a.stuck ? '#ff5a36' : '#ffe08a' });
    for (const id of ORDER) { const a = this.C[id]; if (a !== p) this.blips.push({ x: a.x, z: a.z, r: 6.5, c: SIDES[a.side].color, s: '#ffffff' }); }
    const labels = []; if (this.target) labels.push({ x: this.target.x, y: Math.max(H(this.target.x, this.target.z), 0) + 4.2, z: this.target.z, t: this.target.label || 'Go here', tgt: true });
    for (const a of this.actors) { if (a === p || a.gone || labels.length > 7) continue; const name = a.label || (a.id ? CHARS[a.id].en : null); if (!name) continue; const d = Math.hypot(a.x - v.x, a.z - v.z); if (d < (a.id ? 34 : 22)) labels.push({ x: a.x, y: a.group.position.y + (a.mount ? 2.5 : 2.25) * (a.rig.scale || 1) + (a.mount ? 0.4 : 0), z: a.z, t: name }); }
    if (MP.on) { MP.addLabels(labels, v); MP.addBlips(this.blips); }
    UI.setLabels(labels, this.cam, this.w, this.h); UI.drawMini(this);
    /* slow device? drop to fast graphics once, automatically */
    this.perf.n++; this.perf.sum += dt; if (this.perf.n === 150) { if (!this.fast && !this.auto && this.perf.sum / 150 > 0.043) { this.setFast(true); UI.toast('Switched to fast graphics for a smoother ride.', 'Change it back in the menu.'); } }
  },
  /* test pilot: rides the GPS line so every mission can be checked end to end */
  autopilot(dt) {
    const v = this.vehicle(), act = !!this.promptObj; let goal = null;
    if (this.autoGoal) goal = this.autoGoal;
    else if (this.target) { const r = this.route; goal = [this.target.x, this.target.z]; if (r && r.length > 2) { let acc = 0; for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], seg = Math.hypot(b[0] - a[0], b[1] - a[1]); if (acc + seg >= 9) { const t = (9 - acc) / (seg || 1); goal = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; break; } acc += seg; goal = b; } } }
    if (!goal || this.waitFor) return { turn: 0, throttle: 0, sprint: false, action: act };
    let want = Math.atan2(goal[0] - v.x, goal[1] - v.z);
    const probe = (ang, d) => { const x = v.x + Math.sin(ang) * d, z = v.z + Math.cos(ang) * d; return World.collide(x, z, v.radius + 0.45).hit || H(x, z) < DEEP; };
    if (probe(want, 4.4) || probe(want, 2.2)) { for (const off of [0.5, -0.5, 0.9, -0.9, 1.3, -1.3, 1.8, -1.8]) if (!probe(want + off, 4.4) && !probe(want + off, 2.2)) { want += off * 1.15; break; } }
    this.stuckT += dt; if (this.stuckT > 1.5) { const moved = Math.hypot(v.x - this.lastPos[0], v.z - this.lastPos[1]); this.lastPos = [v.x, v.z]; this.stuckT = 0; if (moved < 1.2) this.wiggle = 1.1; }
    if (this.wiggle > 0) { this.wiggle -= dt; if (this.wiggle <= 0) this.wigDir = -(this.wigDir || 1); return { turn: this.wigDir || 1, throttle: -1, sprint: false, action: act }; }
    const diff = angDiff(v.h, want);
    return { turn: clamp(diff * 2.4, -1, 1), throttle: Math.abs(diff) > 1.3 ? 0.3 : 1, sprint: false, action: act };
  },
  sim(seconds, step) { const dt = step || 1 / 30; for (let t = 0; t < seconds; t += dt) { this.update(dt); Input.endFrame(); } }
};

const FREE_STEP = {
  hint: 'No clock here. The gold line leads to the nearest place you have not stamped. Press E next to an animal to ride it.',
  text(G) { return 'Free roam · ' + G.save.stamps.length + ' of ' + ALL_STAMPS.length + ' stamps'; },
  target(G) {
    const v = G.vehicle(); let best = null, bd = 1e9;
    for (const id in PLACES) if (G.save.stamps.indexOf(id) < 0) { const p = PLACES[id], d = Math.hypot(p.x - v.x, p.z - v.z); if (d < bd) { bd = d; best = { x: p.x, z: p.z, r: 0, label: p.en, live: true }; } }
    for (const k of ['ishboshet', 'dovid']) if (G.save.stamps.indexOf('meet:' + k) < 0 && G.player.id !== k) { const a = G.C[k], d = Math.hypot(a.x - v.x, a.z - v.z); if (d < bd) { bd = d; best = { x: a.x, z: a.z, r: 0, label: 'Greet ' + CHARS[k].short, live: true }; } }
    return best;
  },
  tick(G) {
    for (const k of ['ishboshet', 'dovid']) if (G.save.stamps.indexOf('meet:' + k) < 0 && G.player.id !== k && G.near(G.C[k].x, G.C[k].z, 4.5)) G.stamp('meet:' + k);
    if (G.player.mount && Math.abs(G.player.mount.v) < 0.6 && !G.promptObj) G.ask('Climb down', () => G.dismount(G.player));
    if (G.target === null && G.save.stamps.length >= ALL_STAMPS.length) G.setHint('Every stamp collected. The whole map is yours.');
    return false;
  }
};

Game.boot = function () { if (window.THREE) Game.init(); else { UI.show('nogl', true); UI.show('title', false); } };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', Game.boot); else Game.boot();
window.__game = Game;
