/* =====================================================================
   CUT SCENES — letterboxed shots with captions. Captions only restate what
   is on the passport pages, plus what the players just did.
   A shot: { tod, cam:[x,y,z], look:[x,y,z], drift:[dx,dy,dz], setup(G), lines:[...] }
   A line: { who, t, card:[charId, page], feud:'f1', sfx, run(G) }
   ===================================================================== */
const Cine = {
  active: false, G: null, shots: null, si: 0, li: -1, t: 0, lineT: 0, done: null, pos: null, look: null, busy: false,
  play(G, shots, done) {
    this.G = G; this.shots = shots || []; this.done = done; this.si = -1; this.li = -1; this.active = true; this.busy = false;
    if (!this.pos) { this.pos = new THREE.Vector3(); this.look = new THREE.Vector3(); }
    if (!this.shots.length) { this.finish(); return; }
    G.mode = 'cine'; UI.show('hud', false); UI.show('cine', true); G.pointer.visible = false; G.marker.visible = false; el('cine-feud').hidden = true; el('cine-card').hidden = true; el('cine-text').textContent = ''; el('cine-who').textContent = '';
    this.nextShot(true);
  },
  nextShot(first) {
    this.si++;
    if (this.si >= this.shots.length) { this.finish(); return; }
    const go = () => {
      const s = this.shots[this.si]; if (s.tod) World.setTOD(s.tod);
      if (s.setup) s.setup(this.G);
      this.pos.set(s.cam[0], s.cam[1], s.cam[2]); this.look.set(s.look[0], s.look[1], s.look[2]); this.fov = s.fov || 36; this.t = 0; this.li = -1; this.nextLine();
    };
    if (first || (this.G.auto && !this.G.hold)) { go(); return; }
    this.busy = true; this.G.fade(true); setTimeout(() => { go(); this.G.fade(false); this.busy = false; }, 420);
  },
  apply(line) {
    const G = this.G;
    if (line.run) line.run(G);
    if (line.feud) G.endFeud(line.feud);
  },
  nextLine() {
    const s = this.shots[this.si]; this.li++;
    if (this.li >= s.lines.length) { this.nextShot(); return; }
    const L = s.lines[this.li]; this.lineT = 0;
    el('cine-who').textContent = L.who || ''; el('cine-text').textContent = L.t || '';
    const card = el('cine-card'); card.textContent = '';
    if (L.card) { card.appendChild(L.card[1] === 'feuds' ? this.feudCard() : UI.page(this.G, L.card[0], L.card[1])); card.hidden = false; } else card.hidden = true;
    this.apply(L);
    const fb = el('cine-feud');
    if (L.feud) { const f = FEUDS.find((x) => x.id === L.feud); fb.textContent = ''; fb.appendChild(h('div', { class: 'f-names', text: f.label })); fb.appendChild(h('div', { class: 'f-res' }, 'Peace · ', h('span', { lang: 'he', text: 'שלום' }))); fb.appendChild(h('div', { class: 'f-src', text: f.src })); fb.hidden = false; }
    else fb.hidden = true;
    if (L.sfx) Sfx.play(L.sfx);
  },
  feudCard() {
    const G = this.G, ul = h('ul', { class: 'pp-did' });
    FEUDS.forEach((f) => ul.appendChild(h('li', { class: G.save.feuds.indexOf(f.id) >= 0 ? 'added' : '', text: f.label + (G.save.feuds.indexOf(f.id) >= 0 ? ' · peace' : '') })));
    return h('div', { class: 'pp' }, h('div', { class: 'pp-head' }, h('span', { text: 'The five feuds' }), h('span', { lang: 'he', text: 'חברים ואויבים' })), h('div', { class: 'pp-body' }, ul));
  },
  update(dt) {
    if (!this.active || this.busy) return;
    const s = this.shots[this.si]; if (!s) return;
    this.t += dt; this.lineT += dt;
    if (s.drift) { this.pos.x += s.drift[0] * dt; this.pos.y += s.drift[1] * dt; this.pos.z += s.drift[2] * dt; }
    const L = s.lines[this.li], auto = this.G.auto && !this.G.hold, wait = auto ? 0.02 : 5.5 + (L && L.t ? L.t.length * 0.065 : 0) + (L && L.feud ? 2 : 0);
    const pressed = Input.advance || Input.hit('Space') || Input.hit('Enter') || Input.hit('KeyE');
    if ((pressed && this.lineT > 0.45) || this.lineT > wait) this.nextLine();
  },
  skip() {
    if (!this.active) return;
    /* skipped lines still count: feuds end and passports update */
    for (let i = this.si; i < this.shots.length; i++) { const s = this.shots[i]; if (i > this.si && s.setup) s.setup(this.G); for (let j = (i === this.si ? this.li + 1 : 0); j < s.lines.length; j++) this.apply(s.lines[j]); }
    this.finish();
  },
  finish() {
    this.active = false; UI.show('cine', false); const d = this.done; this.done = null; this.shots = null;
    if (d) d();
  }
};
/* small helpers for writing shots */
function at(x, z, dy) { return [x, H(x, z) + (dy || 0), z]; }
function stand(a, x, z, h, pose) { if (a.mount) Game.dismount(a); a.ai = null; a.place(x, z, h); a.pose = pose || 'stand'; return a; }
