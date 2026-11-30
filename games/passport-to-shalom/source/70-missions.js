/* =====================================================================
   MISSIONS — one for each passport. Each mission is built from that
   passport's own pages: its places become the route, its friends and
   enemies become the reason, and its "Things We Did" page gets a new line.
   ===================================================================== */
const N = Math.PI, E = Math.PI / 2, W = -Math.PI / 2, S = 0;   // headings: which way a figure faces
const COURT = { x: -170, z: 790 };                              // the court of Beit Dovid
const POOL = PLACES.pool;

/* rocks set along a road: alternate sides so riders have to weave */
function slalom(G, a, b, s0, n, gap, lat, snag) {
  for (let i = 0; i < n; i++) { const p = G.edgeAt(a, b, s0 + i * gap), side = (i % 2 ? 1 : -1) * lat; G.boulder(p.x + p.nx * side, p.z + p.nz * side, 2.2 + (i % 3) * 0.25, snag); }
}
function flockAcross(G, a, b, s, n, seed) { const p = G.edgeAt(a, b, s); return G.flock(p.x - p.nx * 13, p.z - p.nz * 13, p.x + p.nx * 13, p.z + p.nz * 13, n, seed); }
function family(G) {
  /* Dovid's Family page, standing in the court of Beit Dovid */
  const out = [], names = [['Achinoam', 'woman', 'wife of Dovid'], ['Avigayil', 'woman', 'wife of Dovid'], ['Amnon', 'child', 'son of Dovid'], ['Kilav', 'child', 'son of Dovid'], ['Avshalom', 'child', 'son of Dovid'], ['Adoniyah', 'child', 'son of Dovid']];
  names.forEach((n, i) => { const a = G.npc(n[1], COURT.x - 10 + i * 4, COURT.z + 11 + (i % 2) * 1.6, N, { side: 'dovid', label: n[0] + ' · ' + n[2] }); out.push(a); });
  return out;
}
function soldiersRow(G, side, x, z, n, h, dx, dz) { const out = []; for (let i = 0; i < n; i++) out.push(G.npc('soldier', x + (i - (n - 1) / 2) * (dx == null ? 2.2 : dx), z + (i - (n - 1) / 2) * (dz || 0), h, { side })); return out; }
function checkSnags(G, list, what) {
  /* a pack animal that touches a rock stops until its leader comes back for it */
  let stuck = null; for (const a of list) { if (a.free > 0) a.free -= G.dt; if (a.stuck) stuck = a; }
  if (stuck) {
    G.autoGoal = [stuck.x, stuck.z]; G.setHint(what + ' is caught on the rocks. Go back and free it.');
    if (G.near(stuck.x, stuck.z, 5.5)) { for (const a of list) if (a.stuck) { a.stuck = false; a.free = 4; const v = G.vehicle(), d = Math.hypot(v.x - a.x, v.z - a.z) || 1; a.x += (v.x - a.x) / d * 1.6; a.z += (v.z - a.z) / d * 1.6; } G.lead.trail.reset(G.vehicle().x, G.vehicle().z, G.vehicle().h, 40); G.toast('Freed. Give the rocks more room.'); Sfx.play('join'); G.autoGoal = null; }
  } else G.autoGoal = null;
  return !stuck;
}

/* a step where someone stops you and runs a passport check.
   who: where they stand (a function of G), ask: the E prompt, quiz: the check */
function checkStep(o) {
  return {
    text: o.text, hint: o.hint, enter(G) { this.ok = false; if (o.enter) o.enter(G); },
    target(G) { const p = o.at(G); return { x: p.x, z: p.z, r: 0, label: o.label, live: !!o.live }; },
    tick(G) {
      if (o.guard && !o.guard(G)) return false;
      const p = o.at(G);
      if (!this.ok && G.near(p.x, p.z, o.reach || 6)) G.ask(o.ask, () => G.quiz(o.quiz, () => { this.ok = true; if (o.then) o.then(G); }));
      return this.ok;
    }
  };
}
const GATE = { x: CHEV.gateX - 7.5, z: CHEV.z0 - 7 };

const MISSIONS = [
  /* ------------------------------------------------------------ 1 */
  {
    id: 'm1', char: 'ritzpah', title: 'Friends on Both Sides', tod: 'morning', par: 105, checks: ['ritzpah', 'ishboshet', 'avner'],
    blurb: 'Ish-boshet’s passport lists one enemy: Avner. Ritzpah’s passport lists both of them as friends. Ride to the Camp of Shaul and bring Avner back to Beit Shaul.',
    setup(G) {
      const C = G.C;
      stand(C.ritzpah, 746, -431, W); stand(C.ishboshet, 750, -440, W); stand(C.avner, 575, -452, S);
      this.donkey = G.animal('donkey', 738, -423, W, { cloth: '#6f7f3c', rideable: true });
      this.horse = G.animal('horse', 581, -449, S, { cloth: SIDES.shaul.color });
      G.npc('soldier', 752.5, -452, W, { side: 'shaul' }); G.npc('soldier', 752.5, -428, W, { side: 'shaul' });
      G.npc('woman', 742, -452, E, { side: 'shaul', label: 'Achinoam · mother of Ish-boshet' });
      G.npc('man', 566, -446, E, { side: 'shaul', label: 'Ner · father of Avner' });
      G.npc('soldier', 580, -419, E, { side: 'shaul', label: 'Guard of the camp' });
      soldiersRow(G, 'shaul', 575, -466, 5, N, 3); soldiersRow(G, 'shaul', 575, -470, 4, N, 3);
      G.crowdAt(640, -430, 44, 7, { side: 'shaul' }); G.crowdAt(575, -400, 30, 4, { side: 'shaul', kind: 'soldier' });
    },
    intro(G) {
      return [
        { cam: at(737, -424, 2.6), look: at(746, -431, 1.5), drift: [0.15, 0, 0], lines: [
          { who: 'Ritzpah bat Aya', t: 'Her passport says: pilegesh. Husband, Shaul. Stepson, Ish-boshet the king.', card: ['ritzpah', 'family'] },
          { who: 'Friends & Enemies', t: 'Three friends: Avner, Ish-boshet and Shaul. No enemies at all.', card: ['ritzpah', 'friends'] }] },
        { cam: at(741, -434, 2.4), look: at(750, -440, 1.6), lines: [
          { who: 'Ish-boshet', t: 'Ish-boshet’s passport has one name under Enemies: Avner.', card: ['ishboshet', 'friends'] },
          { t: 'Ritzpah is a friend of both. She rides to the Camp of Shaul to bring Avner back.' }] }];
    },
    begin(G) { G.putPlayer(746, -431, W); },
    steps: [
      { text: 'Walk to the donkey', hint: 'W or ↑ walks. A and D (or ← →) turn.', target() { return { x: 738, z: -423, r: 3.6, label: 'Donkey' }; } },
      { text: 'Climb on the donkey', hint: 'Stand next to an animal and press E to ride it.', target() { return { x: 738, z: -423, r: 0, label: 'Donkey' }; }, tick(G) { return !!G.player.mount; } },
      { text: 'Ride through Machanayim to the Camp of Shaul', hint: 'Follow the gold line on the round map. Hold Shift to trot.', target() { return { x: 575, z: -412, r: 11, label: 'Camp of Shaul' }; } },
      checkStep({ text: 'Show your passport to the camp guard', hint: 'Ride up to the guard at the lane. He checks that the passport is really yours.', label: 'Guard of the camp', at: () => ({ x: 580, z: -419 }), ask: 'Show the guard your passport',
        quiz: { asker: { name: 'Guard of the camp', side: 'shaul' }, about: ['ritzpah'], line: 'Passport, please. If it is really yours, you know what is written in it.' } }),
      checkStep({ text: 'Ask Avner to come to Beit Shaul', hint: 'He is on the drill yard, up the lane between the tents.', label: 'Avner', at: (G) => ({ x: G.C.avner.x, z: G.C.avner.z + 3 }), reach: 7, ask: 'Speak to Avner',
        quiz: { asker: 'avner', about: ['ishboshet'], line: 'Make peace with Ish-boshet? First show me you know what his passport says.' },
        then(G) { const m = MISSIONS[0]; G.mountUp(G.C.avner, m.horse); G.follow(m.horse, 8.5, { max: 13, lat: 2 }); Sfx.play('join'); G.toast('Avner is riding behind you.'); } }),
      { text: 'Lead Avner back to Beit Shaul', hint: 'He follows your trail, so take the turns wide.', target() { return { x: 741, z: -440, r: 7, label: 'Beit Shaul' }; },
        tick(G) { const far = Math.hypot(MISSIONS[0].horse.x - 741, MISSIONS[0].horse.z + 440) > 30; if (G.near(741, -440, 7) && far) G.setHint('Wait for Avner to catch up.'); return G.near(741, -440, 7) && !far; } },
      checkStep({ text: 'Bring Avner to Ish-boshet', hint: 'Ish-boshet is by the door of Beit Shaul. He wants to know you know the man you brought.', label: 'Ish-boshet', at: (G) => ({ x: G.C.ishboshet.x - 2, z: G.C.ishboshet.z }), reach: 6.5, ask: 'Speak to Ish-boshet',
        quiz: { asker: 'ishboshet', about: ['avner'], line: 'You brought Avner to my door. How well do you know him?' } })
    ],
    outro(G) {
      return [{ cam: at(744.5, -451, 2.5), look: at(744.5, -440, 1.5), drift: [0, 0, 0.12], setup(G) { const C = G.C; stand(C.ishboshet, 748.2, -440, W, 'talk'); stand(C.avner, 741, -440, E, 'talk'); stand(C.ritzpah, 744.6, -436.4, S); }, lines: [
        { who: 'Ritzpah bat Aya', t: 'A friend of both men, standing between them.' },
        { who: 'Avner’s passport', t: 'Avner wrote Ish-boshet twice: once under Friends, once under Enemies.', card: ['avner', 'friends'] },
        { who: 'Peace', t: 'Today one of those two lines comes off.', feud: 'f1' }] }];
    }
  },
  /* ------------------------------------------------------------ 2 */
  {
    id: 'm2', char: 'ishboshet', title: 'To the House of Paltiel', tod: 'noon', par: 100, checks: ['michal', 'dovid'],
    blurb: 'Dovid’s passport lists Ish-boshet under Enemies. Ish-boshet’s sister Michal is married to Dovid. Ride the royal mule through the Bitron and across the Yarden to the House of Paltiel, where she is staying.',
    setup(G) {
      const C = G.C; stand(C.ishboshet, 748, -440, W); stand(C.ritzpah, 750, -448, W); stand(C.avner, 744, -447, N);
      stand(C.michal, 133, -243, S); stand(C.paltiel, 126.5, -243.5, S);
      this.mule = G.animal('mule', 741, -435, W, { cloth: '#7a2f8a', trim: '#e3b448', rideable: true });
      this.men = [G.rider('soldier', 'donkey', 744, -428, W, { side: 'shaul' }), G.rider('soldier', 'donkey', 748, -426, W, { side: 'shaul' })];
      this.camel = G.animal('camel', 140, -240, S, { cloth: '#6a3fa0', trim: '#e3b448' });
      G.crowdAt(640, -430, 44, 6, { side: 'shaul' }); G.crowdAt(575, -400, 30, 4, { side: 'shaul', kind: 'soldier' });
    },
    intro(G) {
      return [
        { cam: at(740, -433, 2.5), look: at(748, -440, 1.6), lines: [
          { who: 'Ish-boshet · King', t: 'Family page: father Shaul, mother Achinoam, brother Yonatan, sister Michal.', card: ['ishboshet', 'family'] },
          { who: 'Dovid’s passport', t: 'Under Enemies, Dovid wrote two names: Avner and Ish-boshet.', card: ['dovid', 'friends'] }] },
        { cam: at(137, -233, 2.6), look: at(130, -243, 1.5), lines: [
          { who: 'Michal', t: 'Ish-boshet’s sister Michal is married to Dovid. She is staying with her guardian, Paltiel.', card: ['michal', 'family'] },
          { who: 'Places We Visited', t: 'Ish-boshet’s page has two stamps: Camp of Shaul and House of Paltiel. Time to ride.', card: ['ishboshet', 'places'] }] }];
    },
    begin(G) { G.putPlayer(748, -440, W); this.men.forEach((m, i) => G.follow(m.beast, 9 + i * 3, { max: 13.5, lat: i ? 2.4 : -2.4 })); },
    steps: [
      { text: 'Climb on the royal mule', hint: 'Press E next to the mule.', target() { return { x: 741, z: -435, r: 0, label: 'Royal mule' }; }, tick(G) { return !!G.player.mount; } },
      { text: 'Ride west into the Bitron', hint: 'Past Machanayim and the Camp of Shaul. Weave between the boulders in the ravine.', target() { return { x: 372, z: -345, r: 11, label: 'Bitron' }; } },
      { text: 'Cross the Yarden between the poles', hint: 'The river pushes you south, and deep water will not let you through.', target() { return { x: 270, z: -330, r: 10, label: 'Yarden' }; } },
      { text: 'Ride to the House of Paltiel', hint: 'Shift gallops while the green bar lasts.', target() { return { x: 130, z: -240, r: 7, label: 'House of Paltiel' }; } },
      checkStep({ text: 'Ask Paltiel to let you see Michal', hint: 'He is her guardian. He checks that you know her passport.', label: 'Paltiel', at: (G) => ({ x: G.C.paltiel.x, z: G.C.paltiel.z + 2 }), ask: 'Speak to Paltiel',
        quiz: { asker: 'paltiel', about: ['michal'], line: 'I am Michal\u2019s guardian. If you are really her brother, you know her passport.' } }),
      checkStep({ text: 'Give Michal the message for Dovid', hint: 'She will carry it, but only if you know the man you are sending it to.', label: 'Michal', at: (G) => ({ x: G.C.michal.x, z: G.C.michal.z + 2 }), ask: 'Speak to Michal',
        quiz: { asker: 'michal', about: ['dovid'], line: 'You want me to carry peace to my husband. What do you know about him?' } })
    ],
    outro(G) {
      return [{ cam: at(139, -233.5, 2.5), look: at(130.5, -241, 1.5), drift: [-0.12, 0, 0], setup(G) { const C = G.C; stand(C.ishboshet, 130.5, -238, N, 'talk'); stand(C.michal, 132.6, -243, S); stand(C.paltiel, 127.6, -243.6, S); }, lines: [
        { who: 'Ish-boshet', t: 'Brother and sister. He asks Michal to carry one message to her husband Dovid: peace.', run(G) { G.stamp('meet:ishboshet'); } },
        { who: 'Michal’s passport', t: 'Her Places We Visited page starts with Ish-boshet, then Dovid. Now one of them is stamped.', card: ['michal', 'places'] }] }];
    }
  },
  /* ------------------------------------------------------------ 3 */
  {
    id: 'm3', char: 'paltiel', title: 'As Far as Bachurim', tod: 'noon', par: 90, checks: ['ishboshet', 'paltiel'],
    blurb: 'Michal’s passport calls Paltiel her guardian. His own passport has exactly one stamp: Bachurim. Walk ahead of Michal’s camel and get her safely that far.',
    setup(G) {
      const C = G.C; stand(C.paltiel, 129, -234, S); stand(C.ishboshet, 124, -246, E, 'greet'); stand(C.michal, 133, -241, S);
      this.camel = G.animal('camel', 133, -241, S, { cloth: '#6a3fa0', trim: '#e3b448' }); this.camel.radius = 1.2; G.mountUp(C.michal, this.camel);
      G.animal('mule', 121, -250, E, { cloth: '#7a2f8a', trim: '#e3b448' });
      this.f1 = flockAcross(G, 'palt', 'bach', 78, 9, 31); this.f2 = flockAcross(G, 'palt', 'bach', 186, 8, 32);
      const g = G.edgeAt('palt', 'bach', 132); G.boulder(g.x + g.nx * 4.6, g.z + g.nz * 4.6, 2.4, true); G.boulder(g.x - g.nx * 4.6, g.z - g.nz * 4.6, 2.4, true); G.boulder(g.x + g.nx * 9.6, g.z + g.nz * 9.6, 2.9, true); G.boulder(g.x - g.nx * 9.6, g.z - g.nz * 9.6, 2.9, true);
      G.crowdAt(60, -20, 34, 6, {});
    },
    intro(G) {
      return [{ cam: at(122, -226, 2.5), look: at(130, -236, 1.5), drift: [0.1, 0, 0], lines: [
        { who: 'Paltiel', t: 'Michal’s passport calls him her guardian. His own lists two friends: Dovid and Michal.', card: ['paltiel', 'friends'] },
        { who: 'Places We Visited', t: 'One stamp in the whole booklet: Bachurim. That is how far he will guard her.', card: ['paltiel', 'places'] }] }];
    },
    begin(G) { G.putPlayer(129, -234, S); },
    lead(G) {
      /* Michal's camel starts following once Paltiel has promised Ish-boshet */
      const m = this, v = G.vehicle(); G.lead.trail.reset(v.x, v.z, v.h, 40);
      G.follow(this.camel, 5.5, { max: 6.2, radius: 1.2, snag: true, blocked: (a) => m.f1.blocks(a.x, a.z, 3.3) || m.f2.blocks(a.x, a.z, 3.3) });
    },
    steps: [
      checkStep({ text: 'Promise Ish-boshet you will guard his sister', hint: 'He is just behind you. Walk over to him.', label: 'Ish-boshet', at: (G) => ({ x: G.C.ishboshet.x + 1.5, z: G.C.ishboshet.z }), reach: 4, ask: 'Speak to Ish-boshet',
        quiz: { asker: 'ishboshet', about: ['ishboshet'], line: 'You will guard my sister on the road. First show me you know my passport.' },
        then(G) { MISSIONS[2].lead(G); G.toast('Michal\u2019s camel is following you.'); Sfx.play('join'); } }),
      { text: 'Lead Michal’s camel to Bachurim', hint: 'She follows your footsteps. Walk the sheep off the road and go through the middle of the gap in the rocks.', target() { return { x: 60, z: -24, r: 8, label: 'Bachurim' }; },
        tick(G) {
          const cm = MISSIONS[2].camel, d = Math.hypot(cm.x - G.player.x, cm.z - G.player.z);
          G.extraStats.push({ t: 'Michal ' + Math.round(d) + ' m behind', warn: d > 26 });
          if (!checkSnags(G, [cm], 'Michal’s camel')) return false;
          if (cm.waiting) G.setHint('Sheep on the road. Walk into the flock to move it, and wait for Michal.');
          else if (d > 26) G.setHint('You are too far ahead. Wait for Michal.');
          G.waitFor = d > 22 ? 1 : 0;
          return G.near(60, -24, 8) && d < 20;
        } },
      checkStep({ text: 'Say goodbye to Michal', hint: 'Walk back to her camel.', label: 'Michal', live: true, at: () => { const c = MISSIONS[2].camel; return { x: c.x, z: c.z }; }, reach: 5, ask: 'Say goodbye to Michal',
        enter() { const c = MISSIONS[2].camel; c.ai = null; c.v = 0; },
        quiz: { asker: 'michal', about: ['paltiel'], line: 'Bachurim. Before you go home: what do our passports say about you?' } })
    ],
    outro(G) {
      return [{ cam: at(52, -13, 3), look: at(61, -22, 1.7), drift: [0.1, 0, 0.05], setup(G) { const C = G.C, m = MISSIONS[2]; stand(C.paltiel, 59, -25, S, 'greet'); m.camel.ai = null; m.camel.place(62.5, -17.5, S); }, lines: [
        { who: 'Paltiel', t: 'Bachurim. The one stamp in his passport, and as far as he goes.' },
        { t: 'From here Michal rides on alone, to Chevron.' }] }];
    }
  },
  /* ------------------------------------------------------------ 4 */
  {
    id: 'm4', char: 'michal', title: 'From Ish-boshet to Dovid', tod: 'golden', par: 120, checks: ['dovid', 'ishboshet'],
    blurb: 'Michal’s passport lists Dovid and Ish-boshet under Friends, and her Places We Visited page reads: Ish-boshet, Dovid. Ride the camel south and reach Beit Dovid in Chevron before the sun sets.',
    setup(G) {
      const C = G.C; stand(C.paltiel, 58, -27, S, 'greet'); stand(C.michal, 62, -16, S); stand(C.dovid, COURT.x, COURT.z + 6, N);
      this.camel = G.animal('camel', 62, -16, S, { cloth: '#6a3fa0', trim: '#e3b448' }); G.mountUp(C.michal, this.camel);
      this.fam = family(G);
      flockAcross(G, 'bach', 'bl', 150, 9, 41); slalom(G, 'bach', 'bl', 250, 3, 15, 3.1, false); flockAcross(G, 'bl', 'c1', 90, 8, 42);
      G.npc('soldier', GATE.x, GATE.z, N, { side: 'dovid', label: 'Guard of Chevron' }); G.npc('soldier', CHEV.gateX + 7.5, CHEV.z0 - 7, N, { side: 'dovid' });
      G.crowdAt(60, -20, 30, 4, {}); G.crowdAt(-80, 330, 40, 6, {}); G.crowdAt(-230, 712, 24, 9, { side: 'dovid' });
      this.limit = 170;
    },
    intro(G) {
      return [{ cam: at(70, -8, 3.4), look: at(62, -16, 2.9), drift: [-0.1, 0, 0], lines: [
        { who: 'Michal', t: 'Daughter of Shaul. Wife of Dovid. Sister of Ish-boshet.', card: ['michal', 'family'] },
        { who: 'Friends & Enemies', t: 'Friends: Dovid and Ish-boshet. Enemies: none. She belongs to both sides.', card: ['michal', 'friends'] },
        { t: 'Her brother’s message has to reach Beit Dovid before the sun sets.' }] }];
    },
    begin(G) { G.C.michal.mount = null; this.camel.rider = null; G.putPlayer(62, -16, S, this.camel); this.left = this.limit; },
    clock(G) {
      /* shared by all three legs: the sun goes down as you ride */
      this.left -= G.dt; const k = clamp(1 - this.left / this.limit, 0, 1); if (Math.abs(k - (this.lastK || 0)) > 0.015) { this.lastK = k; World.setTOD('golden', 'dusk', k); }
      G.extraStats.push({ t: 'Sunset in ' + fmtTime(this.left), warn: this.left < 30 });
      if (this.left <= 0) { this.left = 55; G.resetTo(G.cp, 'The sun went down. Back to the last place you reached, with a little more daylight.'); }
    },
    steps: [
      { text: 'Ride south to Beit Lechem', hint: 'Steer around the flock. Shift gallops while the green bar lasts.', target() { return { x: -80, z: 322, r: 11, label: 'Beit Lechem' }; }, tick(G) { MISSIONS[3].clock(G); return G.near(-80, 322, 11); } },
      { text: 'Ride on to the gate of Chevron', hint: 'The gate is in the north wall, between the two towers.', target() { return { x: CHEV.gateX, z: CHEV.z0 - 12, r: 9, label: 'Gate of Chevron' }; }, tick(G) { MISSIONS[3].clock(G); return G.near(CHEV.gateX, CHEV.z0 - 12, 9); } },
      checkStep({ text: 'Answer the guard at the gate', hint: 'Only people who know the king get into Chevron.', label: 'Guard of Chevron', at: () => ({ x: GATE.x, z: GATE.z - 2.5 }), reach: 7, ask: 'Speak to the guard', guard(G) { MISSIONS[3].clock(G); return true; },
        quiz: { asker: { name: 'Guard of Chevron', side: 'dovid' }, about: ['dovid'], line: 'Only people who know the king go through this gate.' } }),
      { text: 'Find Beit Dovid inside the walls', hint: 'Through the gate, across the market, to the court with the blue banners.', target() { return { x: COURT.x, z: COURT.z - 16, r: 6.5, label: 'Beit Dovid' }; }, tick(G) { MISSIONS[3].clock(G); return G.near(COURT.x, COURT.z - 16, 6.5); } },
      checkStep({ text: 'Give Dovid the message from Ish-boshet', hint: 'Dovid is standing in front of the hall.', label: 'Dovid', at: (G) => ({ x: G.C.dovid.x, z: G.C.dovid.z - 2.5 }), ask: 'Speak to Dovid', guard(G) { MISSIONS[3].clock(G); return true; },
        quiz: { asker: 'dovid', about: ['ishboshet'], line: 'A message from Ish-boshet? Tell me about the man who sent it.' } })
    ],
    outro(G) {
      return [{ tod: 'golden', cam: at(COURT.x - 12, COURT.z - 9, 3.1), look: at(COURT.x, COURT.z + 4, 1.5), drift: [0.15, 0, 0], setup(G) { const C = G.C; stand(C.dovid, COURT.x, COURT.z + 6, N, 'talk'); stand(C.michal, COURT.x, COURT.z - 1.5, S); MISSIONS[3].camel.place(COURT.x + 8, COURT.z - 12, E); }, lines: [
        { who: 'Beit Dovid', t: 'Dovid’s Family page is all here: Achinoam and Avigayil, Amnon, Kilav, Avshalom and Adoniyah.', card: ['dovid', 'family'], run(G) { G.stamp('meet:dovid'); } },
        { who: 'Michal', t: 'She gives Dovid her brother’s message.' },
        { who: 'Peace', t: 'Dovid’s passport listed Ish-boshet under Enemies. Not any more.', feud: 'f2' }] }];
    }
  },
  /* ------------------------------------------------------------ 5 */
  {
    id: 'm5', char: 'avner', title: 'Friends and Enemies', tod: 'morning', par: 215, checks: ['yoav', 'dovid'],
    blurb: 'Avner wrote Dovid under Friends and under Enemies. Lead four camels of gifts from Machanayim, past the pool in Givon, all the way to Chevron, and settle which list is true.',
    setup(G) {
      const C = G.C; stand(C.avner, 640, -424, W); stand(C.ishboshet, 648, -420, W, 'greet'); stand(C.ritzpah, 650, -426, W, 'greet');
      stand(C.dovid, COURT.x, COURT.z + 6, N); stand(C.michal, COURT.x + 6, COURT.z + 6.5, N);
      this.horse = G.animal('horse', 640, -424, W, { cloth: SIDES.shaul.color }); G.mountUp(C.avner, this.horse);
      this.camels = []; for (let i = 0; i < 4; i++) { const c = G.animal('camel', 646 + i * 5, -424, W, { pack: i + 1, cloth: '#b5471a' }); c.radius = 1.3; c.free = 0; this.camels.push(c); }
      this.fam = family(G);
      slalom(G, 'fordW', 'palt', 60, 4, 15, 3.1, true); slalom(G, 'g1', 'g2', 80, 5, 15, 3.1, true);
      G.npc('soldier', GATE.x, GATE.z, N, { side: 'dovid', label: 'Guard of Chevron' }); G.npc('soldier', CHEV.gateX + 7.5, CHEV.z0 - 7, N, { side: 'dovid' });
      G.crowdAt(640, -430, 40, 4, { side: 'shaul' }); G.crowdAt(POOL.x, POOL.z, 30, 7, {}); G.crowdAt(-230, 712, 24, 7, { side: 'dovid' }); G.crowdAt(-80, 330, 40, 4, {});
    },
    intro(G) {
      return [{ cam: at(630, -412, 3.3), look: at(640, -424, 2.4), drift: [0.12, 0, 0], lines: [
        { who: 'Avner · Army general', t: 'Father: Ner. Places We Visited: the pool, Givon, Chevron, Machanayim.', card: ['avner', 'places'] },
        { who: 'Friends & Enemies', t: 'Dovid is on both lists. Avner is about to decide which one is true.', card: ['avner', 'friends'] },
        { t: 'He loads four camels with gifts and sets out for Chevron, by way of the pool in Givon.' }] }];
    },
    begin(G) { G.C.avner.mount = null; this.horse.rider = null; G.putPlayer(640, -424, W, this.horse); this.camels.forEach((c, i) => { c.place(646 + i * 5, -424, W); G.follow(c, 6 + i * 5, { max: 17.5, radius: 1.3, snag: true }); }); },
    packs(G) { const ok = checkSnags(G, this.camels, 'A camel'); G.extraStats.push({ t: 'Camels ' + this.camels.filter((c) => !c.stuck).length + ' of 4', warn: !ok }); return ok; },
    steps: [
      { text: 'Lead the gift camels across the Yarden', hint: 'They follow your trail. Keep well clear of rocks, or a camel gets caught.', target() { return { x: 270, z: -330, r: 10, label: 'Yarden' }; }, tick(G) { return MISSIONS[4].packs(G) && G.near(270, -330, 10); } },
      { text: 'Ride to Givon and stop at the pool', hint: 'Two of Avner’s four stamps are here: Givon and the pool.', target() { return { x: POOL.x + 26, z: POOL.z, r: 9, label: 'The pool' }; }, tick(G) { return MISSIONS[4].packs(G) && G.near(POOL.x + 26, POOL.z, 9); } },
      { text: 'Take the south road to Chevron', hint: 'A long ride. Follow the gold line past Beit Lechem.', target() { return { x: CHEV.gateX, z: CHEV.z0 - 12, r: 9, label: 'Gate of Chevron' }; }, tick(G) { return MISSIONS[4].packs(G) && G.near(CHEV.gateX, CHEV.z0 - 12, 9); } },
      checkStep({ text: 'Answer the guard at the gate', hint: 'Avner at Dovid\u2019s gate? The guard wants proof you know Yoav, Dovid\u2019s general.', label: 'Guard of Chevron', at: () => ({ x: GATE.x, z: GATE.z - 2.5 }), reach: 7, ask: 'Speak to the guard', guard(G) { return MISSIONS[4].packs(G); },
        quiz: { asker: { name: 'Guard of Chevron', side: 'dovid' }, about: ['yoav'], line: 'Avner, at our gate? Our general is Yoav. Show us you know his passport.' } }),
      { text: 'Bring the gifts to Beit Dovid', hint: 'Across the market to the court with the blue banners.', target() { return { x: COURT.x, z: COURT.z - 16, r: 6.5, label: 'Beit Dovid' }; }, tick(G) { return MISSIONS[4].packs(G) && G.near(COURT.x, COURT.z - 16, 6.5); } },
      checkStep({ text: 'Speak with Dovid', hint: 'You wrote him under Friends and under Enemies. He wants to know which one you meant.', label: 'Dovid', at: (G) => ({ x: G.C.dovid.x, z: G.C.dovid.z - 2.5 }), ask: 'Speak to Dovid', guard(G) { return MISSIONS[4].packs(G); },
        quiz: { asker: 'dovid', about: ['dovid'], line: 'Avner, you wrote me under Friends and under Enemies. Do you know me at all?' } })
    ],
    outro(G) {
      return [{ cam: at(COURT.x + 11, COURT.z - 8, 2.9), look: at(COURT.x, COURT.z + 3.5, 1.5), drift: [-0.15, 0, 0], setup(G) { const C = G.C, m = MISSIONS[4]; stand(C.dovid, COURT.x, COURT.z + 6, N, 'talk'); stand(C.avner, COURT.x, COURT.z - 0.5, S, 'bow'); stand(C.michal, COURT.x + 6, COURT.z + 6.5, N); m.horse.place(COURT.x - 9, COURT.z - 14, E); m.camels.forEach((c, i) => { c.ai = null; c.stuck = false; c.place(COURT.x - 16 + i * 5.5, COURT.z - 6 - (i % 2) * 5, E); }); }, lines: [
        { who: 'Avner', t: 'Four camels of gifts from Machanayim, set down in the court of Beit Dovid.' },
        { who: 'Avner’s passport', t: 'He wrote Dovid under Friends and under Enemies. He has picked one.', card: ['avner', 'friends'] },
        { who: 'Peace', t: 'Dovid and Avner: friends.', feud: 'f3' }] }];
    }
  },
  /* ------------------------------------------------------------ 6 */
  {
    id: 'm6', char: 'avishai', title: 'Six Stamps', tod: 'noon', par: 185, checks: ['avner', 'avner'],
    blurb: 'Avishai’s Places We Visited page is the longest in the class, and his Enemies are Avner and Avner’s soldiers. Race a horse through all six places, and finish where those soldiers are camped.',
    setup(G) {
      const C = G.C; stand(C.avishai, -80, 322, N);
      this.horse = G.animal('horse', -80, 322, N, { cloth: SIDES.dovid.color, color: '#4a3324' }); G.mountUp(C.avishai, this.horse);
      G.npc('woman', -74, 326, W, { side: 'dovid', label: 'Tzeruyah · mother of Yoav, Avishai and Asahel' });
      this.men = soldiersRow(G, 'shaul', 575, -458, 6, S, 2.6); this.men[2].label = 'Captain of Avner\u2019s soldiers'; G.banner(566, -460, SIDES.shaul.color); G.banner(584, -460, SIDES.shaul.color);
      flockAcross(G, 'g2', 'g1', 120, 9, 61); flockAcross(G, 'J', 'palt', 70, 8, 62);
      G.crowdAt(-80, 330, 40, 5, {}); G.crowdAt(POOL.x, POOL.z, 30, 6, {}); G.crowdAt(640, -430, 40, 5, { side: 'shaul' });
    },
    intro(G) {
      return [{ cam: at(-71, 313, 3.2), look: at(-80, 322, 2.5), drift: [0, 0, -0.1], lines: [
        { who: 'Avishai', t: 'Brothers: Yoav and Asahel. Mother: Tzeruyah. Uncle: Dovid.', card: ['avishai', 'family'] },
        { who: 'Places We Visited', t: 'Beit Lechem, Givon, Top of a Mountain, Machanayim, Bitron, Yarden. Six stamps.', card: ['avishai', 'places'] },
        { who: 'Friends & Enemies', t: 'Enemies: Avner, and Avner’s soldiers. The last stamp is where they are camped.', card: ['avishai', 'friends'] }] }];
    },
    begin(G) { G.C.avishai.mount = null; this.horse.rider = null; G.putPlayer(-80, 322, N, this.horse); },
    watch(G) { G.extraStats.push({ t: 'Time ' + fmtTime(G.missionT) }); },
    steps: [
      { text: 'Stamp 2 of 6: race north to Givon', hint: 'Shift gallops while the green bar lasts. Let it refill on the straights.', target() { return { x: POOL.x, z: POOL.z + 34, r: 11, label: 'Givon' }; }, tick(G) { MISSIONS[5].watch(G); return G.near(POOL.x, POOL.z + 34, 11); } },
      { text: 'Stamp 3 of 6: climb to the top of the mountain', hint: 'Take the narrow path out of Givon.', target() { return { x: -60, z: -520, r: 9, label: 'Top of a Mountain' }; }, tick(G) { MISSIONS[5].watch(G); return G.near(-60, -520, 9); } },
      { text: 'Stamp 4 of 6: down to the Yarden', hint: 'Follow the gold line east.', target() { return { x: 278, z: -330, r: 10, label: 'Yarden' }; }, tick(G) { MISSIONS[5].watch(G); return G.near(278, -330, 10); } },
      { text: 'Stamp 5 of 6: cross the river and ride the Bitron', hint: 'Stay between the poles, then weave through the ravine.', target() { return { x: 480, z: -378, r: 10, label: 'Bitron' }; }, tick(G) { MISSIONS[5].watch(G); return G.near(480, -378, 10); } },
      { text: 'Stamp 6 of 6: Machanayim', hint: 'Straight on, past the Camp of Shaul.', target() { return { x: 640, z: -430, r: 10, label: 'Machanayim' }; }, tick(G) { MISSIONS[5].watch(G); return G.near(640, -430, 10); } },
      checkStep({ text: 'Call Avner\u2019s soldiers to the pool', hint: 'They are on the drill yard, up the lane between the tents. Their captain checks that you know their general.', label: 'Avner\u2019s soldiers', at: () => ({ x: 575, z: -450 }), reach: 8, ask: 'Speak to their captain', guard(G) { MISSIONS[5].watch(G); return true; },
        quiz: { asker: { name: 'Captain of Avner\u2019s soldiers', side: 'shaul' }, about: ['avner', 'avner'], line: 'Avishai? You wrote us under Enemies. Show us you know our general before we follow you anywhere.' } })
    ],
    outro(G) {
      return [{ cam: at(564, -441, 2.8), look: at(575, -453, 1.5), drift: [0.15, 0, 0], setup(G) { stand(G.C.avishai, 575, -449, N, 'greet'); MISSIONS[5].horse.place(581, -445, N); MISSIONS[5].men.forEach((m) => { m.pose = 'bow'; }); }, lines: [
        { who: 'Avishai', t: 'Six stamps. And he rides into the Camp of Shaul in peace.' },
        { who: 'Avner’s soldiers', t: 'They will come to the pool in the center of Givon.' }] }];
    }
  },
  /* ------------------------------------------------------------ 7 */
  {
    id: 'm7', char: 'yoav', title: 'Peace, Without the Quotation Marks', tod: 'golden', par: 150, checks: ['yoav', 'avner'],
    blurb: 'Yoav’s Things We Did page says: Made “peace” with Avner. This time the peace is real. Lead Beit Dovid’s riders from Chevron to Givon, then climb down and walk in to the pool.',
    setup(G) {
      const C = G.C; stand(C.yoav, CHEV.gateX, CHEV.z0 - 20, N); stand(C.avishai, CHEV.gateX + 5, CHEV.z0 - 16, N); stand(C.dovid, CHEV.gateX - 6, CHEV.z0 - 8, N, 'greet');
      stand(C.avner, POOL.x, POOL.z - 21, S);
      this.horse = G.animal('horse', CHEV.gateX, CHEV.z0 - 20, N, { cloth: SIDES.dovid.color }); G.mountUp(C.yoav, this.horse);
      this.bro = G.animal('horse', CHEV.gateX + 5, CHEV.z0 - 16, N, { cloth: SIDES.dovid.color, color: '#4a3324' }); G.mountUp(C.avishai, this.bro);
      this.riders = []; for (let i = 0; i < 6; i++) this.riders.push(G.rider('soldier', 'horse', CHEV.gateX - 3 + (i % 2) * 6, CHEV.z0 - 10 + Math.floor(i / 2) * 4, N, { side: 'dovid' }));
      this.their = soldiersRow(G, 'shaul', POOL.x, POOL.z - 27, 6, S, 2.8);
      G.banner(POOL.x - 12, POOL.z - 24, SIDES.shaul.color); G.banner(POOL.x + 12, POOL.z - 24, SIDES.shaul.color); G.banner(POOL.x - 12, POOL.z + 24, SIDES.dovid.color); G.banner(POOL.x + 12, POOL.z + 24, SIDES.dovid.color);
      flockAcross(G, 'g2', 'g1', 110, 8, 71);
      G.crowdAt(POOL.x, POOL.z + 4, 34, 7, {}); G.crowdAt(-80, 330, 40, 4, {});
    },
    intro(G) {
      return [{ cam: at(CHEV.gateX - 9, CHEV.z0 - 31, 3.4), look: at(CHEV.gateX, CHEV.z0 - 20, 2.5), drift: [0.15, 0, 0], lines: [
        { who: 'Yoav · The army general', t: 'Brothers: Avishai and Asahel. Uncle: Dovid.', card: ['yoav', 'family'] },
        { who: 'Things We Did', t: 'Was the army general. Made “peace” with Avner. Started to hate Dovid.', card: ['yoav', 'did'] },
        { t: 'In the passport, peace sits inside quotation marks. Yoav rides for the pool of Givon to make the real thing.' }] }];
    },
    begin(G) {
      G.C.yoav.mount = null; this.horse.rider = null; G.putPlayer(CHEV.gateX, CHEV.z0 - 20, N, this.horse); this.walk = false;
      G.follow(this.bro, 7, { max: 17.5, lat: 2.8 }); this.riders.forEach((r, i) => G.follow(r.beast, 12 + Math.floor(i / 2) * 4.2, { max: 17.5, lat: i % 2 ? 1.8 : -1.8 }));
    },
    steps: [
      { text: 'Lead Beit Dovid’s riders north to Givon', hint: 'Past Beit Lechem and up the long road. Avishai rides beside you.', target() { return { x: -226, z: -212, r: 12, label: 'Edge of Givon' }; } },
      { text: 'Climb down and walk in to the pool', hint: 'Press E to get off your horse. Riders coming in at a gallop look like an attack.', target() { return { x: POOL.x, z: POOL.z + 23, r: 6, label: 'The pool' }; },
        tick(G) {
          const m = MISSIONS[6], d = Math.hypot(G.vehicle().x - POOL.x, G.vehicle().z - POOL.z);
          if (G.player.mount) {
            G.ask('Climb down and walk in', () => { G.dismount(G.player); m.walk = true; G.dismount(G.C.avishai); G.followPerson(G.C.avishai, 3, { lat: 1.6 }); m.bro.ai = null; m.riders.forEach((r, i) => { r.beast.ai = null; G.dismount(r.man); G.followPerson(r.man, 5.5 + Math.floor(i / 2) * 2.4, { lat: i % 2 ? 1.1 : -1.1 }); }); G.toast('On foot. Now it looks like peace.'); Sfx.play('join'); });
            if (d < 96) G.resetTo(G.cp, 'Too fast. Givon shut its doors. Climb down at the edge of town and walk in.');
            return false;
          }
          return G.near(POOL.x, POOL.z + 23, 6);
        } },
      checkStep({ text: 'Call across the pool to Avner', hint: 'Avner and his soldiers stand on the far side of the water.', label: 'Avner, across the pool', at: () => ({ x: POOL.x, z: POOL.z + 21 }), reach: 7, ask: 'Call to Avner',
        quiz: { asker: 'avner', about: ['yoav', 'avner'], line: 'Yoav. Last time you made \u201cpeace\u201d with me, it was in quotation marks. Show me you know your own passport, and mine.' } })
    ],
    outro(G) {
      const C = G.C;
      return [
        { fov: 50, cam: at(POOL.x - 40, POOL.z + 46, 17), look: at(POOL.x, POOL.z, 1), drift: [0.5, 0, 0], setup(G) { const m = MISSIONS[6]; stand(C.yoav, POOL.x, POOL.z + 21, N); stand(C.avishai, POOL.x + 4, POOL.z + 22, N); stand(C.avner, POOL.x, POOL.z - 21, S); m.riders.forEach((r, i) => { stand(r.man, POOL.x - 7 + i * 2.8, POOL.z + 27, N); }); }, lines: [
          { who: 'The pool of Givon', t: 'Avner’s side on one side of the pool. Yoav’s side on the other.' }] },
        { cam: at(POOL.x + 30, POOL.z - 0.5, 2.7), look: at(POOL.x + 21, POOL.z, 1.5), setup(G) { stand(C.yoav, POOL.x + 21, POOL.z + 2.6, N, 'talk'); stand(C.avner, POOL.x + 21, POOL.z - 2.6, S, 'talk'); stand(C.avishai, POOL.x + 24.5, POOL.z + 4.5, N); }, lines: [
          { who: 'Yoav', t: 'Yoav makes peace with Avner. No quotation marks.', card: ['yoav', 'did'] },
          { who: 'Avishai’s passport', t: '“I witnessed my brother (Yoav) blow the shofar.” Here it is.', card: ['avishai', 'did'], sfx: 'shofar', run(G) { G.C.yoav.pose = 'shofar'; G.C.avner.pose = 'stand'; G.giveShofar(G.C.yoav); } },
          { who: 'Peace', t: 'Yoav and Avner. Avishai and Avner’s soldiers. Finished.', feud: 'f4' }] }];
    }
  },
  /* ------------------------------------------------------------ 8 */
  {
    id: 'm8', char: 'dovid', title: 'I Am King', tod: 'golden', par: 185, checks: ['ishboshet', 'avner', 'ritzpah', 'paltiel', 'michal', 'avishai', 'yoav'],
    blurb: 'One feud is left, and it is with the king himself: Yoav’s passport lists Dovid under Enemies. Everyone is in Givon, and each of the seven will walk with the king only if he knows their passport.',
    setup(G) {
      /* everyone waits on a road or on the edge of the plaza, so the GPS line can lead straight to them */
      const C = G.C, e1 = G.edgeAt('givN', 'mtn', 44), e2 = G.edgeAt('givE', 'J', 46), e3 = G.edgeAt('givE', 'J', 88), e4 = G.edgeAt('givS', 'g1', 96);
      const spots = { ishboshet: [e1.x, e1.z, S], avner: [POOL.x + 11, POOL.z - 31, S], ritzpah: [POOL.x - 32, POOL.z - 11, E], paltiel: [e2.x, e2.z, W], michal: [e3.x, e3.z, W], avishai: [e4.x, e4.z, N], yoav: [POOL.x - 33, POOL.z + 9, W] };
      this.spots = {}; for (const id in spots) { const p = G.freeSpot(spots[id][0], spots[id][1], 1.2); this.spots[id] = p; stand(C[id], p.x, p.z, spots[id][2]); }
      stand(C.dovid, POOL.x - 4, POOL.z + 52, N);
      [[-12, -24, 'shaul'], [12, -24, 'shaul'], [-12, 24, 'dovid'], [12, 24, 'dovid'], [-24, 0, 'shaul'], [24, 0, 'dovid']].forEach((b) => G.banner(POOL.x + b[0], POOL.z + b[1], SIDES[b[2]].color));
      this.sh = soldiersRow(G, 'shaul', POOL.x, POOL.z - 28, 6, S, 3); this.dv = soldiersRow(G, 'dovid', POOL.x, POOL.z + 28, 6, N, 3);
      G.crowdAt(POOL.x, POOL.z, 60, 10, {});
      this.joined = [];
    },
    intro(G) {
      return [{ cam: at(POOL.x + 5, POOL.z + 62, 2.8), look: at(POOL.x - 4, POOL.z + 52, 1.6), drift: [-0.12, 0, 0], lines: [
        { who: 'Dovid HaMelech · King', t: 'Things We Did: “I am king.” “My dad is Yishai.” “I was BFFs with Yonatan.”', card: ['dovid', 'did'] },
        { who: 'Yoav’s passport', t: 'One feud is left, and it is with the king himself. Yoav wrote Dovid under Enemies.', card: ['yoav', 'friends'] },
        { t: 'Everyone is in Givon. Each of them will check that the king knows their passport.' }] }];
    },
    begin(G) { G.putPlayer(POOL.x - 4, POOL.z + 52, N); this.joined = []; },
    lines: {
      ishboshet: 'Dovid, you wrote me under Enemies. What does my passport say?', avner: 'You listed me as an enemy. Do you know who I am?', ritzpah: 'Do you know what is in my passport, King Dovid?',
      paltiel: 'My passport has one stamp and two friends. Do you know them?', michal: 'My husband should know my passport.', avishai: 'Uncle, do you know your nephew\u2019s passport?',
      yoav: 'I wrote you under Enemies. Before I walk with you, show me you know my passport.'
    },
    greet(G, id) { const a = G.C[id]; a.pose = 'stand'; this.joined.push(id); G.followPerson(a, 2.6 * this.joined.length + 0.6, {}); Sfx.play('join'); G.toast(CHARS[id].en + ' walks with the king.', this.joined.length + ' of 7'); },
    steps: [
      { text(G) { return 'Greet everyone in Givon (' + MISSIONS[7].joined.length + ' of 6)'; }, hint: 'The gold line leads to whoever is nearest. Each one checks that the king knows their passport.',
        target(G) { const m = MISSIONS[7]; let best = null, bd = 1e9; for (const id of ['ishboshet', 'avner', 'ritzpah', 'paltiel', 'michal', 'avishai']) { if (m.joined.indexOf(id) >= 0) continue; const a = G.C[id], d = Math.hypot(a.x - G.player.x, a.z - G.player.z); if (d < bd) { bd = d; best = a; } } return best ? { x: best.x, z: best.z, r: 0, label: best.name, live: true } : null; },
        tick(G) { const m = MISSIONS[7]; for (const id of ['ishboshet', 'avner', 'ritzpah', 'paltiel', 'michal', 'avishai']) { if (m.joined.indexOf(id) >= 0) continue; const a = G.C[id]; if (Math.hypot(a.x - G.player.x, a.z - G.player.z) < 3.6) { G.ask('Greet ' + CHARS[id].short, () => G.quiz({ asker: id, about: [id], line: m.lines[id] }, () => m.greet(G, id))); break; } } if (G.near(G.C.yoav.x, G.C.yoav.z, 5) && m.joined.length < 6) G.setHint('Yoav turns away. Bring the other six first.'); return m.joined.length >= 6; } },
      { text: 'One feud is left. Walk up to Yoav.', hint: 'Avishai, friend of both, is right behind you.', target(G) { return { x: G.C.yoav.x, z: G.C.yoav.z, r: 0, label: 'Yoav' }; }, enter() { this.met = false; },
        tick(G) { if (G.near(G.C.yoav.x, G.C.yoav.z, 4.2)) G.ask('Greet Yoav', () => G.quiz({ asker: 'yoav', about: ['yoav'], line: MISSIONS[7].lines.yoav }, () => { this.met = true; MISSIONS[7].greet(G, 'yoav'); })); return this.met; } },
      { text: 'Lead both sides to the pool', hint: 'All seven are walking behind the king.', target() { return { x: POOL.x, z: POOL.z + 22, r: 5.5, label: 'The pool' }; } }
    ],
    outro(G) {
      const C = G.C;
      return [
        { cam: at(POOL.x + 9, POOL.z + 30, 2.6), look: at(POOL.x, POOL.z + 22.5, 1.5), setup(G) { stand(C.dovid, POOL.x - 2.6, POOL.z + 22, E, 'talk'); stand(C.yoav, POOL.x + 2.6, POOL.z + 22, W, 'talk'); stand(C.avishai, POOL.x, POOL.z + 19.6, S); ['ishboshet', 'avner', 'ritzpah', 'paltiel', 'michal'].forEach((id, i) => stand(C[id], POOL.x - 9 + i * 4.4, POOL.z + 17.6, S)); }, lines: [
          { who: 'Avishai', t: 'Avishai lists both of them under Friends. He stands between his brother and his uncle.', card: ['avishai', 'friends'] },
          { who: 'Peace', t: 'Yoav and Dovid. The last feud on the pages.', feud: 'f5' }] },
        { tod: 'golden', fov: 52, cam: at(POOL.x - 2, POOL.z + 54, 21), look: at(POOL.x, POOL.z, 1), drift: [0.35, 0.12, 0.25], setup(G) {
            const m = MISSIONS[7], ring = ['dovid', 'ishboshet', 'ritzpah', 'avner', 'yoav', 'avishai', 'paltiel', 'michal'];
            ring.forEach((id, i) => { const a = i / 8 * TAU; stand(C[id], POOL.x + Math.sin(a) * 19, POOL.z + Math.cos(a) * 19, a + Math.PI, 'greet'); });
            m.sh.concat(m.dv).forEach((s, i) => { const a = (i + 0.5) / 12 * TAU; s.ai = null; s.place(POOL.x + Math.sin(a) * 25, POOL.z + Math.cos(a) * 25, a + Math.PI); s.pose = 'stand'; });
          }, lines: [
          { who: 'The pool of Givon', t: 'Both sides, at the pool in the center of Givon.' }] },
        /* last look: all eight passports in one row, like a class photo, with the pool behind them.
           Michal stands in the middle, between her brother and her husband. */
        { tod: 'golden', fov: 40, cam: at(POOL.x, POOL.z + 34.5, 2.3), look: at(POOL.x, POOL.z + 20.5, 1.45), drift: [0, 0.02, 0.1], setup(G) {
            ['avner', 'ritzpah', 'ishboshet', 'michal', 'dovid', 'avishai', 'yoav', 'paltiel'].forEach((id, i) => stand(C[id], POOL.x - 7.35 + i * 2.1, POOL.z + 20.6 + (i % 2) * 0.5, S, 'greet'));
          }, lines: [
          { t: 'Eight passports. Five feuds. None left.', sfx: 'peace' },
          { who: 'Shalom · שלום', t: 'Peace between the two sides.' }] }];
    }
  }
];

/* the opening: who is on which side, read off the passports */
function prologue(G) {
  const C = G.C;
  return [
    { tod: 'golden', fov: 50, cam: at(POOL.x - 46, POOL.z + 58, 24), look: at(POOL.x, POOL.z, 1), drift: [1.1, 0, 0.2], lines: [{ who: 'Passport to Shalom', t: 'Eight passports. Two sides.' }] },
    { tod: 'morning', cam: at(737.5, -440, 2.7), look: at(748.5, -440, 1.6), drift: [0, 0, 0.14], setup() { stand(C.ishboshet, 749, -440, W); stand(C.avner, 748.4, -443.6, W); stand(C.ritzpah, 748.4, -436.4, W); }, lines: [{ who: 'Beit Shaul · בית שאול', t: 'Ish-boshet the king. Avner the army general. Ritzpah bat Aya.' }] },
    { tod: 'noon', cam: at(COURT.x, COURT.z - 6, 2.7), look: at(COURT.x, COURT.z + 6, 1.6), drift: [0.14, 0, 0], setup() { stand(C.dovid, COURT.x, COURT.z + 6, N); stand(C.yoav, COURT.x - 3.6, COURT.z + 5.4, N); stand(C.avishai, COURT.x + 3.6, COURT.z + 5.4, N); }, lines: [{ who: 'Beit Dovid · בית דוד', t: 'Dovid HaMelech. Yoav the army general. Avishai, his brother.' }] },
    { tod: 'noon', cam: at(130, -231.5, 2.5), look: at(130, -243, 1.5), drift: [0.12, 0, 0], setup() { stand(C.michal, 132, -243, S); stand(C.paltiel, 128, -243.4, S); }, lines: [
      { who: 'Between the two sides', t: 'Michal, daughter of Shaul and wife of Dovid. And Paltiel, her guardian.' },
      { who: 'Friends & Enemies', t: 'Read the Enemies columns in your class’s passports and you find five feuds.', card: ['*', 'feuds'] }] },
    { tod: 'golden', fov: 48, cam: at(POOL.x + 30, POOL.z + 34, 9), look: at(POOL.x, POOL.z, 1.5), drift: [-0.5, 0, 0], lines: [{ who: 'Your mission', t: 'End all five, and bring both sides to the pool in the center of Givon.' }] }
  ];
}
