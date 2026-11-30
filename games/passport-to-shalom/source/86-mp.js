/* =====================================================================
   CLASS GAME — everyone at once, in one world.
   Each boy signs in with his school Google account, joins with the
   teacher's class code and claims one passport. When the teacher presses
   Start, everyone plays his own character's mission at the same time and
   sees his classmates riding around him. Passport checks about a
   classmate's character can be sent to that classmate for help. Whoever
   finishes rides to Givon; Dovid greets each one there; when everyone
   has reached the pool, the ending plays on every screen together.

   Database (Realtime Database), one node per class game:
     games/CODE/host, created, state ('lobby' | 'play' | 'finale')
     games/CODE/players/UID   { name, char, online, step, done, arrived, stars, first, total, helped }
     games/CODE/claims/CHAR   UID
     games/CODE/live/UID      { x, z, h, v, m }       position, several times a second
     games/CODE/feuds/F       UID                     the class peace meter
     games/CODE/greet/CHAR    true                    Dovid greeted that passport
     games/CODE/help/TO/ID    a passport check sent to a classmate
     games/CODE/helpAns/FROM/ID  his answer
     games/CODE/missed/FACT   how many times the class missed it
   Only first names, character choices, positions and answers are stored.
   ===================================================================== */
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const GIVON_R = 95;
function randomCode() { let s = ''; for (let i = 0; i < 4; i++) s += CODE_ABC[Math.floor(Math.random() * CODE_ABC.length)]; return s; }
function firstName(u) { const n = String((u && (u.displayName || u.email)) || 'Player').trim().split(/[\s@]+/)[0]; return n.replace(/[^\p{L}\p{N}'\-]/gu, '').slice(0, 14) || 'Player'; }
function noop() {}

const MP = {
  on: false, role: null, code: null, user: null, uid: null, name: '', char: null, view: 'signin', err: '', busy: false,
  game: { state: null }, host: null, players: {}, claims: {}, feuds: {}, greet: {}, missed: {}, avatars: {}, subs: [],
  liveT: 0, lastSent: null, stepKey: '', helpQ: [], helpCur: null, started: false, finaleRun: false, arrived: false, urlCode: '', hostT: 0, autoT: 0,

  boot() {
    if (!Net.init()) return;
    const m = /code=([A-Za-z]{4})/.exec(location.search + location.hash); if (m) this.urlCode = m[1].toUpperCase();
    Net.auth.onAuthStateChanged((u) => this.onAuth(u));
  },
  /* ---------- sign-in and lobby screens ---------- */
  open() { UI.show('title', false); this.view = !Net.ok ? 'setup' : this.user ? (Net.emailOk(this.user.email) ? 'menu' : 'domain') : 'signin'; this.render(); UI.show('online', true); },
  close() { UI.show('online', false); if (!this.on) Game.toTitle(); },
  onAuth(u) {
    this.user = u; this.uid = u ? u.uid : null; this.name = u ? firstName(u) : '';
    if (!u) { if (this.on) this.leave(true); this.view = 'signin'; }
    else if (!Net.emailOk(u.email)) this.view = 'domain';
    else if (this.view === 'signin' || this.view === 'domain') this.view = 'menu';
    if (!el('online').hidden) this.render();
    /* came back after closing the tab: offer to rejoin */
    if (u && this.view === 'menu' && !this.on) { const s = Game.save.mp; if (s && s.code && !el('online').hidden) this.render(); }
  },
  async signIn() {
    this.err = ''; this.busy = true; this.render();
    try { await Net.signIn(); } catch (e) { this.err = e && e.code === 'auth/popup-closed-by-user' ? '' : 'Sign-in did not work: ' + ((e && e.message) || e); }
    this.busy = false; this.render();
  },
  render() {
    const o = el('online'); o.textContent = ''; const w = h('div', { class: 'wrap narrow online' }); o.appendChild(w);
    const head = (t, sub) => { w.appendChild(h('div', { class: 'eyebrow', text: 'Class game' + (this.code ? ' · ' + this.code : '') })); w.appendChild(h('h2', { class: 'h-lg', text: t })); if (sub) w.appendChild(h('p', { class: 'lede', text: sub })); };
    const err = () => { if (this.err) w.appendChild(h('p', { class: 'online-err', role: 'alert', text: this.err })); };
    const back = (label, fn) => h('button', { class: 'btn ghost', type: 'button', text: label || 'Back', onclick: fn || (() => this.close()) });
    const v = this.view;
    if (v === 'setup') {
      head('The class game is not set up yet', 'Your teacher needs to finish the one-time setup: paste the Firebase settings into firebase-config.js on the school\u2019s game website. Until then, play on one computer from the title screen.');
      w.appendChild(h('div', { class: 'row' }, back()));
    } else if (v === 'signin') {
      head('Sign in with Google', 'Use your school Google account' + (Net.domain ? ' (@' + Net.domain + ')' : '') + '. The game keeps only your first name, the passport you pick, where you ride and your answers, for this class game.');
      err(); w.appendChild(h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', id: 'mp-signin', disabled: this.busy, text: this.busy ? 'Signing in…' : 'Sign in with Google', onclick: () => this.signIn() }), back()));
    } else if (v === 'domain') {
      head('That is not a school account', 'You are signed in as ' + (this.user && this.user.email) + '. Sign out, then sign in with your @' + Net.domain + ' account.');
      w.appendChild(h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', text: 'Sign out', onclick: () => Net.signOut() }), back()));
    } else if (v === 'menu') {
      head('Hi, ' + this.name, 'Type the class code your teacher gave you.');
      err();
      const inp = h('input', { id: 'mp-code', class: 'code-in', type: 'text', maxlength: '4', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Class code', placeholder: 'CODE', value: this.urlCode || '' });
      inp.addEventListener('input', () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z]/g, ''); });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.join(inp.value); });
      w.appendChild(h('div', { class: 'row' }, inp, h('button', { class: 'btn', type: 'button', id: 'mp-join', disabled: this.busy, text: 'Join', onclick: () => this.join(inp.value) })));
      const s = Game.save.mp;
      if (s && s.code && s.uid === this.uid) w.appendChild(h('div', { class: 'row' }, h('button', { class: 'btn ghost', type: 'button', id: 'mp-rejoin', text: (s.role === 'host' ? 'Back to your class game ' : 'Rejoin class game ') + s.code, onclick: () => (s.role === 'host' ? this.enter(s.code, 'host') : this.join(s.code)) })));
      w.appendChild(h('div', { class: 'teacher' }, h('h3', { class: 'h-md', text: 'Teacher' }), h('p', { class: 'note', text: 'Start a class game, then give the boys the code. Your screen becomes the class dashboard: who is on which passport, where everyone is, and the class peace meter.' }),
        h('button', { class: 'btn ghost', type: 'button', id: 'mp-create', disabled: this.busy, text: 'Start a new class game', onclick: () => this.create() })));
      w.appendChild(h('div', { class: 'row' }, back(), h('button', { class: 'btn ghost small', type: 'button', text: 'Sign out', onclick: () => Net.signOut() })));
    } else if (v === 'pick' || v === 'wait') {
      const started = this.game.state === 'play';
      head(this.char ? 'You are ' + CHARS[this.char].en : 'Pick your passport', this.char ? (started ? 'The game has started.' : 'Waiting for your teacher to press Start. You can still switch.') : 'Each passport can be played by one classmate. Pick the one you made.');
      err();
      w.appendChild(h('div', { class: 'grid8' }, ORDER.map((id) => {
        const c = CHARS[id], by = this.claims[id], mine = by === this.uid, taken = by && !mine, who = taken ? (this.players[by] && this.players[by].name) || 'a classmate' : '';
        return h('button', { class: 'pcard ' + c.side + (mine ? ' mine' : ''), type: 'button', id: 'pick-' + id, disabled: taken || this.busy, 'aria-pressed': mine ? 'true' : 'false', onclick: () => this.claim(id) },
          UI.face(id), h('div', { class: 'who' }, h('div', { class: 'nm', text: c.en }), h('div', { class: 'rl', text: c.role }), h('div', { class: 'st', text: mine ? 'You' : taken ? 'Taken by ' + who : 'Free' })));
      })));
      const names = Object.keys(this.players).filter((u) => this.players[u].online !== false).map((u) => this.players[u].name + (this.players[u].char ? ' (' + CHARS[this.players[u].char].short + ')' : ''));
      w.appendChild(h('p', { class: 'note', text: 'In this class game: ' + (names.join(', ') || 'nobody yet') }));
      w.appendChild(h('div', { class: 'row' }, started && this.char ? h('button', { class: 'btn', type: 'button', id: 'mp-go', text: 'Play', onclick: () => this.startMine() }) : null, h('button', { class: 'btn ghost small', type: 'button', text: 'Leave this class game', onclick: () => this.leave() })));
    }
  },

  /* ---------- create, join, claim ---------- */
  async create() {
    this.err = ''; this.busy = true; this.render();
    for (let i = 0; i < 6; i++) {
      const code = randomCode();
      try { await Net.ref('games/' + code).update({ host: this.uid, created: Net.TS(), state: 'lobby' }); this.busy = false; this.enter(code, 'host'); return; }
      catch (e) { if (!Net.denied(e)) { this.err = String(e.message || e); break; } }
    }
    this.busy = false; if (!this.err) this.err = 'Could not start a class game. Check that the database rules from the setup guide are published and that you are signed in with a school account.'; this.render();
  },
  async join(code) {
    code = String(code || '').toUpperCase(); if (!/^[A-Z]{4}$/.test(code)) { this.err = 'The class code is 4 letters.'; this.render(); return; }
    this.err = ''; this.busy = true; this.render();
    try {
      const s = await Net.ref('games/' + code + '/state').once('value');
      if (!s.exists()) { this.busy = false; this.err = 'No class game with the code ' + code + '. Check the code with your teacher.'; this.render(); return; }
      await Net.ref('games/' + code + '/players/' + this.uid).update({ name: this.name, joined: Net.TS(), online: true });
    } catch (e) { this.busy = false; this.err = Net.denied(e) ? 'Your account is not allowed into this game. Your teacher should check the school domain in the database rules.' : String(e.message || e); this.render(); return; }
    this.busy = false; this.enter(code, 'player');
  },
  enter(code, role) {
    this.unsub(); this.on = true; this.role = role; this.code = code; this.started = false; this.finaleRun = false; this.arrived = false; this.char = null; this.players = {}; this.claims = {}; this.feuds = {}; this.greet = {};
    Game.save.mp = { code, role, uid: this.uid }; Store.save(Game.save);
    const g = 'games/' + code + '/';
    this.sub(g + 'state', 'value', (s) => this.onState(s.val()));
    this.sub(g + 'players', 'value', (s) => { this.players = s.val() || {}; this.refresh(); });
    this.sub(g + 'claims', 'value', (s) => { this.claims = s.val() || {}; const mine = ORDER.find((c) => this.claims[c] === this.uid) || null; if (mine !== this.char && !this.started) this.char = mine; this.refresh(); if (this.role === 'player' && this.game.state === 'play' && this.char && !this.started) this.startMine(); });
    this.sub(g + 'feuds', 'value', (s) => { this.feuds = s.val() || {}; let n = false; for (const f in this.feuds) if (Game.save.feuds.indexOf(f) < 0) { Game.save.feuds.push(f); n = true; } if (n) UI.setPeace(Game.save.feuds.length); });
    this.sub(g + 'greet', 'value', (s) => { const v = s.val() || {}; if (this.char && v[this.char] && !this.greet[this.char] && this.role === 'player') { UI.toast('Dovid greeted you.', 'Walk with the king to the pool.'); Sfx.play('join'); } this.greet = v; });
    this.sub(g + 'missed', 'value', (s) => { this.missed = s.val() || {}; });
    this.sub(g + 'live', 'child_added', (s) => this.onLive(s.key, s.val()));
    this.sub(g + 'live', 'child_changed', (s) => this.onLive(s.key, s.val()));
    this.sub(g + 'live', 'child_removed', (s) => this.dropAvatar(s.key));
    if (role === 'player') {
      this.sub(g + 'help/' + this.uid, 'child_added', (s) => this.onHelp(s.key, s.val()));
      this.sub(g + 'help/' + this.uid, 'child_removed', (s) => this.onHelpGone(s.key));
      this.sub(g + 'helpAns/' + this.uid, 'child_added', (s) => { const a = s.val(); s.ref.remove().catch(noop); if (a) Quiz.onHelp(s.key, a.pick, a.name); });
      this.sub('.info/connected', 'value', (s) => {
        if (s.val() !== true) return;
        const me = Net.ref(g + 'players/' + this.uid);
        me.child('online').onDisconnect().set(false); Net.ref(g + 'live/' + this.uid).onDisconnect().remove();
        me.update({ online: true, name: this.name }).catch(noop);
      });
      this.view = this.char ? 'wait' : 'pick'; UI.show('title', false); UI.show('online', true); this.render();
    } else {
      UI.show('online', false); UI.show('title', false); Game.mode = 'host'; Host.open();
    }
  },
  sub(path, ev, fn) { const r = Net.ref(path), cb = r.on(ev, fn, (e) => { this.err = Net.denied(e) ? 'This account cannot read the class game. Check the database rules and school domain (see the setup guide).' : String(e.message || e); if (!el('online').hidden) this.render(); }); this.subs.push([r, ev, cb]); },
  unsub() { for (const s of this.subs) s[0].off(s[1], s[2]); this.subs = []; for (const u in this.avatars) this.dropAvatar(u); },
  async claim(c) {
    if (this.started) return;
    this.busy = true; this.render(); const g = 'games/' + this.code + '/';
    try {
      const r = await Net.ref(g + 'claims/' + c).transaction((cur) => (cur == null || cur === this.uid ? this.uid : undefined));
      if (r.committed) {
        if (this.char && this.char !== c) await Net.ref(g + 'claims/' + this.char).remove().catch(noop);
        this.char = c; await Net.ref(g + 'players/' + this.uid).update({ char: c });
        this.view = 'wait';
      } else { this.err = CHARS[c].short + ' was just taken. Pick another passport.'; }
    } catch (e) { this.err = String(e.message || e); }
    this.busy = false; this.render();
    if (this.game.state === 'play' && this.char) this.startMine();
  },
  refresh() {
    if (this.role === 'player' && !el('online').hidden) this.render();
    if (this.role === 'host') Host.render();
    for (const u in this.avatars) { const A = this.avatars[u], p = this.players[u]; if (!p || p.char !== A.char || p.online === false) this.dropAvatar(u); else A.a.label = p.name + ' · ' + CHARS[p.char].short; }
  },
  onState(s) {
    const was = this.game.state; this.game.state = s;
    if (s == null && this.on) { if (was) { this.leave(true); UI.toast('Your teacher ended the class game.'); } return; }
    if (this.role === 'host') { Host.render(); if (s === 'finale') this.runFinale(); return; }
    if (s === 'play' && this.char && !this.started) this.startMine();
    else if (s === 'finale') this.runFinale();
    else if (!el('online').hidden) this.render();
  },
  leave(quiet) {
    const g = this.code ? 'games/' + this.code + '/' : null, gone = this.game.state == null;
    if (g && this.role === 'player' && this.uid) {
      Net.ref(g + 'players/' + this.uid + '/online').onDisconnect().cancel(); Net.ref(g + 'live/' + this.uid).onDisconnect().cancel();
      if (!gone) { Net.ref(g + 'live/' + this.uid).remove().catch(noop); Net.ref(g + 'players/' + this.uid + '/online').set(false).catch(noop); }
    }
    this.game.state = null;
    this.unsub(); this.on = false; this.role = null; this.code = null; this.char = null; this.started = false; this.finaleRun = false;
    if (!quiet) { Game.save.mp = null; Store.save(Game.save); }
    ['online', 'host', 'helpcard'].forEach((id) => UI.show(id, false)); Game.toTitle();
  },

  /* ---------- playing ---------- */
  missionIndex() { return MISSIONS.findIndex((m) => m.char === this.char); },
  startMine() {
    if (this.started || !this.char) return;
    this.started = true; UI.show('online', false);
    Game.save.players = {}; Game.save.players[this.char] = this.name; Game.save.feuds = Object.keys(this.feuds);
    const p = this.players[this.uid] || {};
    Game.fadeThrough(() => { if (p.done && this.char !== 'dovid') { Game.clearTemp(); Game.homeAll(); Game.player = Game.C[this.char]; this.afterMission(true); } else Game.startMission(this.missionIndex()); });
  },
  reportStep(text) {
    if (!this.on || this.role !== 'player') return;
    if (text === this.stepKey) return; this.stepKey = text;
    Net.ref('games/' + this.code + '/players/' + this.uid).update({ step: text, mi: Game.missionIdx }).catch(noop);
  },
  reportDone(stars, tr) {
    if (!this.on || this.role !== 'player') return; const g = 'games/' + this.code + '/';
    Net.ref(g + 'players/' + this.uid).update({ done: true, stars, first: tr.first, total: tr.total }).catch(noop);
    for (const id of tr.missed) Net.ref(g + 'missed/' + id).transaction((n) => (n || 0) + 1).catch(noop);
  },
  pushFeud(id) { if (this.on && this.role === 'player') Net.ref('games/' + this.code + '/feuds/' + id).set(this.uid).catch(noop); },
  /* after his own mission, each boy rides to Givon and waits for the class */
  afterMission(resumed) {
    const G = Game; G.mission = MP_AFTER; G.mode = 'play'; UI.show('hud', true); World.setTOD('golden');
    if (!G.player.mount) { const p = G.player, s = G.freeSpot(p.x + 2.5, p.z + 1.5, 1.4), horse = G.animal('horse', s.x, s.z, p.h, { rideable: true, cloth: SIDES[CHARS[this.char].side].color }); if (resumed) G.mountUp(p, horse); }
    const v = G.vehicle(); G.lead.x = v.x; G.lead.z = v.z; G.lead.trail.reset(v.x, v.z, v.h, 40);
    G.stepIdx = -1; G.nextStep(true); G.snapCam(); this.refresh();
  },
  setArrived() { if (this.arrived) return; this.arrived = true; if (this.on && this.role === 'player') Net.ref('games/' + this.code + '/players/' + this.uid).update({ arrived: true }).catch(noop); UI.toast('You reached Givon.', 'Wait at the pool for your class.'); },
  /* who is really here: a classmate who has this passport and is online */
  uidOf(c) { const u = this.claims[c]; return u && u !== this.uid && this.players[u] && this.players[u].online !== false ? u : null; },
  isReal(c) { return !!this.uidOf(c); },
  nameOf(c) { const u = this.claims[c]; return (u && this.players[u] && this.players[u].name) || CHARS[c].short; },
  posOf(c) { const u = this.uidOf(c), A = u && this.avatars[u]; return A && A.buf.length ? { x: A.a.x, z: A.a.z } : null; },
  sendGreet(c) { Net.ref('games/' + this.code + '/greet/' + c).set(true).catch(noop); },
  activePlayers() { return Object.keys(this.players).filter((u) => this.players[u].online !== false && this.players[u].char); },
  everyoneAt(r) {
    /* every online classmate with a passport is near the pool (positions come from the live feed) */
    for (const u of this.activePlayers()) {
      if (u === this.uid) { const v = Game.vehicle(); if (Math.hypot(v.x - POOL.x, v.z - POOL.z) > r) return false; continue; }
      const A = this.avatars[u]; if (!A || !A.buf.length || Math.hypot(A.a.x - POOL.x, A.a.z - POOL.z) > r) return false;
    }
    return true;
  },
  waitingFor() { return this.activePlayers().filter((u) => u !== this.uid && !this.players[u].arrived).map((u) => this.players[u].name + ' (' + CHARS[this.players[u].char].short + ')'); },
  checkAutoFinale(dt) {
    /* with no Dovid in the class, the ending starts once everyone has reached the pool */
    if (this.claims.dovid && this.isReal('dovid')) return;
    const all = this.activePlayers().every((u) => this.players[u].arrived || (u === this.uid && this.arrived));
    this.autoT = all && this.everyoneAt(GIVON_R) ? this.autoT + dt : 0;
    if (this.autoT > 3) this.startFinale();
  },
  startFinale() {
    if (this.finaleRun || this.game.state !== 'play') return;
    Net.ref('games/' + this.code + '/state').transaction((s) => (s === 'play' ? 'finale' : undefined)).catch(noop);
  },
  runFinale() {
    if (this.finaleRun) return; this.finaleRun = true;
    const G = Game;
    if (Quiz.active) { Quiz.active = false; Quiz.done = null; UI.show('quiz', false); }
    if (Cine.active) { Cine.active = false; Cine.done = null; Cine.shots = null; UI.show('cine', false); }
    UI.cardNext = null; ['card', 'pause', 'bigmap', 'book', 'hud', 'online', 'host'].forEach((id) => UI.show(id, false));
    if (this.role === 'player' && this.char === 'dovid' && G.mission && G.mission.id === 'm8') {
      const tr = G.trust, st = clamp(3 - tr.mistakes - tr.lookups, 1, 3); G.save.stars.m8 = st; this.reportDone(st, tr);
    }
    for (const f of FEUDS) if (f.id !== 'f5') G.endFeud(f.id);
    G.fadeThrough(() => {
      G.clearTemp(); G.homeAll(); G.mission = MISSIONS[7]; G.player = G.C[this.char || 'dovid']; MISSIONS[7].setup(G);
      const shots = [{ tod: 'golden', fov: 50, cam: at(POOL.x - 46, POOL.z + 58, 24), look: at(POOL.x, POOL.z, 1), drift: [1.1, 0, 0.2], lines: [{ who: 'Your class', t: 'Everyone has reached the pool in the center of Givon.' }] }].concat(MISSIONS[7].outro(G));
      Cine.play(G, shots, () => { G.mode = 'results'; this.showResults(); });
    });
  },
  showResults() {
    const r = el('results'); r.textContent = ''; const ps = Object.keys(this.players).map((u) => this.players[u]).filter((p) => p.char);
    ps.sort((a, b) => ORDER.indexOf(a.char) - ORDER.indexOf(b.char));
    const rows = ps.map((p) => h('tr', null, h('td', { text: p.name }), h('td', { text: CHARS[p.char].en }), h('td', { text: p.total ? p.first + ' of ' + p.total : '—' }), h('td', { text: String(p.helped || 0) }), h('td', { text: '★'.repeat(p.stars || 0) + '☆'.repeat(3 - (p.stars || 0)), style: 'color:var(--gold);letter-spacing:.1em' })));
    const missed = Object.keys(this.missed).filter((id) => FACT_BY_ID[id]).sort((a, b) => this.missed[b] - this.missed[a]);
    r.appendChild(h('div', { class: 'wrap' }, h('div', { class: 'eyebrow', text: 'Class game ' + this.code + ' · peace between the two sides' }), h('h1', { class: 'h-xl' }, 'Shalom ', h('span', { lang: 'he', text: 'שלום' })),
      h('p', { class: 'lede', text: 'The whole class reached the pool in the center of Givon, and all five feuds from the Friends & Enemies pages are over.' }),
      h('div', { class: 'row' }, this.role === 'player' ? h('button', { class: 'btn', type: 'button', text: 'Ride around together', onclick: () => { UI.show('results', false); this.freeRide(); } }) : null, h('button', { class: 'btn ghost', type: 'button', text: 'See the passports', onclick: () => UI.openBook('results') }), this.role === 'host' ? h('button', { class: 'btn ghost', type: 'button', text: 'Back to the dashboard', onclick: () => { UI.show('results', false); Game.mode = 'host'; Host.open(); } }) : h('button', { class: 'btn ghost', type: 'button', text: 'Leave the class game', onclick: () => { UI.show('results', false); this.leave(); } })),
      h('div', { class: 'scroll-x' }, h('table', { class: 'score' }, h('tr', null, ['Player', 'Passport', 'Checks right first time', 'Classmates helped', 'Stars'].map((t) => h('th', { text: t }))), rows)),
      missed.length ? reviewList(missed.slice(0, 10), 'Facts the class should review') : h('p', { class: 'lede', text: 'Every passport check was right the first time. You know each other’s passports.' })));
    UI.show('results', true);
  },
  freeRide() {
    const G = Game; G.clearTemp(); G.homeAll(); World.setTOD('golden'); G.mission = null; G.free = true; G.player = G.C[this.char]; G.rnd = makeRng(99);
    const s = G.freeSpot(POOL.x + 6, POOL.z + 30, 1.6); G.animal('horse', s.x, s.z, 0, { rideable: true, cloth: SIDES[CHARS[this.char].side].color });
    G.putPlayer(POOL.x, POOL.z + 30, N); G.step = FREE_STEP; G.stepIdx = 0; G.mode = 'play'; UI.show('hud', true); G.retarget(); G.snapCam();
  },

  /* ---------- classmates in the world ---------- */
  onLive(uid, v) {
    if (!v || uid === this.uid) return;
    const A = this.ensureAvatar(uid); if (!A) return;
    A.buf.push({ t: performance.now(), x: +v.x || 0, z: +v.z || 0, h: +v.h || 0, v: +v.v || 0, m: ANIMALS[v.m] ? v.m : '' }); if (A.buf.length > 8) A.buf.shift();
  },
  ensureAvatar(uid) {
    const p = this.players[uid]; if (!p || !p.char || !CHARS[p.char]) return null;
    let A = this.avatars[uid]; if (A && A.char !== p.char) { this.dropAvatar(uid); A = null; }
    if (A) return A;
    const a = new Actor('person', makePerson(CHARS[p.char].look, {}), { label: p.name + ' · ' + CHARS[p.char].short }); a.always = true;
    Game.scene.add(a.group); Game.scene.add(a.shadow);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.95, 24), MAT.mpRing); ring.rotation.x = -Math.PI / 2; ring.renderOrder = 2; Game.scene.add(ring);
    return (this.avatars[uid] = { a, ring, beast: null, mt: '', char: p.char, buf: [] });
  },
  dropAvatar(uid) {
    const A = this.avatars[uid]; if (!A) return; delete this.avatars[uid];
    const rm = (o) => { Game.scene.remove(o); o.traverse((x) => { if (x.geometry) x.geometry.dispose(); }); };
    rm(A.a.group); rm(A.a.shadow); rm(A.ring); if (A.beast) { rm(A.beast.group); rm(A.beast.shadow); }
  },
  updateAvatars(dt) {
    const show = Game.mode === 'play' || Game.mode === 'quiz' || Game.mode === 'pause' || Game.mode === 'map' || Game.mode === 'host';
    const t = performance.now() - 220, cam = Game.cam.position;
    for (const u in this.avatars) {
      const A = this.avatars[u], b = A.buf; if (!b.length) continue;
      let s0 = b[0], s1 = b[b.length - 1];
      for (let i = b.length - 1; i > 0; i--) if (b[i - 1].t <= t) { s0 = b[i - 1]; s1 = b[i]; break; }
      const k = s1.t > s0.t ? clamp((t - s0.t) / (s1.t - s0.t), 0, 1) : 1, x = lerp(s0.x, s1.x, k), z = lerp(s0.z, s1.z, k), hd = s0.h + angDiff(s0.h, s1.h) * k;
      if (s1.m !== A.mt) {
        if (A.beast) { Game.scene.remove(A.beast.group); Game.scene.remove(A.beast.shadow); A.beast = null; A.a.mount = null; }
        if (s1.m) { A.beast = new Actor('animal', makeAnimal(s1.m, { cloth: SIDES[CHARS[A.char].side].color }), {}); A.beast.always = true; A.beast.type = s1.m; Game.scene.add(A.beast.group); Game.scene.add(A.beast.shadow); A.a.mount = A.beast; }
        A.mt = s1.m;
      }
      const tgt = A.beast || A.a; tgt.x = x; tgt.z = z; tgt.h = hd; tgt.v = s1.v;
      if (!A.beast) { A.a.x = x; A.a.z = z; A.a.h = hd; A.a.v = s1.v; }
      A.a.hidden = !show; if (A.beast) A.beast.hidden = !show; A.ring.visible = show;
      if (A.beast) A.beast.update(dt, cam); A.a.update(dt, cam);
      A.ring.position.set(x, Math.max(H(x, z), -0.4) + 0.09, z); A.ring.scale.setScalar(A.beast ? 1.9 : 1);
    }
  },
  addLabels(labels, v) {
    for (const u in this.avatars) { const A = this.avatars[u]; if (!A.buf.length || A.a.hidden) continue; const d = Math.hypot(A.a.x - v.x, A.a.z - v.z); if (d < 90) labels.push({ x: A.a.x, y: A.a.group.position.y + 2.6, z: A.a.z, t: A.a.label, mp: true }); }
  },
  addBlips(blips) {
    for (const u in this.avatars) { const A = this.avatars[u]; if (A.buf.length) blips.push({ x: A.a.x, z: A.a.z, r: 9, c: '#ffcf3d', s: SIDES[CHARS[A.char].side].color }); }
  },
  tick(dt) {
    if (!this.on) return;
    this.updateAvatars(dt);
    if (this.role === 'host') { this.hostT -= dt; if (this.hostT <= 0) { this.hostT = 0.5; Host.drawMap(); } }
    if (this.role !== 'player' || !this.char || !Game.player || this.finaleRun) return;
    /* my position for my classmates, about 6 times a second while moving */
    if ((Game.mode === 'play' || Game.mode === 'quiz') && Game.player.id === this.char) {
      const v = Game.vehicle(); this.liveT -= dt;
      const st = { x: Math.round(v.x * 10) / 10, z: Math.round(v.z * 10) / 10, h: Math.round((((v.h % TAU) + TAU) % TAU) * 100) / 100, v: Math.round(v.v * 10) / 10, m: Game.player.mount ? Game.player.mount.type : '' };
      const L = this.lastSent, changed = !L || Math.abs(L.x - st.x) + Math.abs(L.z - st.z) > 0.15 || Math.abs(angDiff(L.h, st.h)) > 0.04 || L.m !== st.m || (L.v !== 0) !== (st.v !== 0);
      if (this.liveT <= 0 && (changed || this.liveT < -3)) { this.liveT = 1 / 6; this.lastSent = st; Net.ref('games/' + this.code + '/live/' + this.uid).set(st).catch(noop); }
    }
    if (this.helpCur && Game.auto && !Game.holdHelp) { const f = Object.values(FACT_BY_ID).find((x) => x.q === this.helpCur.req.q); this.answerHelp(f ? this.helpCur.req.opts.indexOf(f.a) : -1); }   // test pilot only
    /* answering a classmate's passport check from the keyboard */
    if (this.helpCur && Game.mode === 'play') for (let i = 0; i < 4; i++) if (Input.hit('Digit' + (i + 1)) || Input.hit('Numpad' + (i + 1))) this.answerHelp(i);
  },

  /* ---------- asking a classmate for help ---------- */
  helperFor(c) { const u = this.uidOf(c); return u ? { uid: u, name: this.players[u].name } : null; },
  askHelp(f, opts, about) {
    const hp = this.helperFor(about); if (!hp) return null;
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    Net.ref('games/' + this.code + '/help/' + hp.uid + '/' + id).set({ from: this.uid, name: this.name, about, q: f.q, opts, t: Net.TS() }).catch(noop);
    return { id, name: hp.name, to: hp.uid };
  },
  onHelp(id, req) {
    /* the database may hand a list back as an object with keys 0, 1, 2, 3 */
    if (!req || !req.opts || typeof req.opts !== 'object') return;
    req.opts = Array.isArray(req.opts) ? req.opts : Object.keys(req.opts).sort((a, b) => a - b).map((k) => req.opts[k]);
    this.helpQ.push({ id, req }); if (!this.helpCur) this.nextHelp();
  },
  onHelpGone(id) {
    /* the classmate moved on (answered it himself, or a new question): drop his request */
    this.helpQ = this.helpQ.filter((x) => x.id !== id);
    if (this.helpCur && this.helpCur.id === id) this.nextHelp();
  },
  cancelHelp(hl) { if (hl && hl.to && this.on) Net.ref('games/' + this.code + '/help/' + hl.to + '/' + hl.id).remove().catch(noop); },
  nextHelp() {
    const c = el('helpcard'); this.helpCur = this.helpQ.shift() || null; c.textContent = '';
    if (!this.helpCur) { c.hidden = true; return; }
    const { req } = this.helpCur, about = CHARS[req.about] || { short: '' };
    c.appendChild(h('div', { class: 'hc-head', text: String(req.name || 'A classmate') + ' needs help with ' + (req.about === this.char ? 'your' : about.short + '’s') + ' passport' }));
    c.appendChild(h('div', { class: 'hc-q', text: String(req.q || '') }));
    c.appendChild(h('div', { class: 'hc-opts' }, req.opts.slice(0, 4).map((t, i) => h('button', { type: 'button', class: 'hc-opt', onclick: (e) => { e.currentTarget.blur(); this.answerHelp(i); } }, h('kbd', { text: String(i + 1) }), h('span', { text: String(t) })))));
    c.appendChild(h('button', { type: 'button', class: 'hc-skip', text: 'I don’t know', onclick: () => this.answerHelp(-1) }));
    c.hidden = false; Sfx.play('join');
  },
  answerHelp(i) {
    const cur = this.helpCur; if (!cur) return; const g = 'games/' + this.code + '/';
    Net.ref(g + 'helpAns/' + cur.req.from + '/' + cur.id).set({ by: this.uid, name: this.name, pick: i, t: Net.TS() }).catch(noop);
    Net.ref(g + 'help/' + this.uid + '/' + cur.id).remove().catch(noop);
    if (i >= 0) { Net.ref(g + 'players/' + this.uid + '/helped').transaction((n) => (n || 0) + 1).catch(noop); UI.toast('You helped ' + cur.req.name + '.'); }
    this.nextHelp();
  }
};

/* ---------- the class dashboard (teacher) ---------- */
const Host = {
  confirmEnd: false, built: null,
  open() { UI.show('host', true); this.built = null; this.render(); },
  /* the buttons are built once per game state; live updates only touch the table, so a click is never lost to a redraw */
  render() {
    const box = el('host'); if (MP.role !== 'host') return;
    const st = MP.game.state;
    if (this.built !== st || !el('host-rows')) this.build(st);
    const ps = Object.keys(MP.players).map((u) => Object.assign({ uid: u }, MP.players[u]));
    ps.sort((a, b) => (a.char ? ORDER.indexOf(a.char) : 99) - (b.char ? ORDER.indexOf(b.char) : 99));
    const rows = el('host-rows'); rows.textContent = '';
    ps.forEach((p) => rows.appendChild(h('tr', { class: p.online === false ? 'off' : '' }, h('td', { text: p.name || '?' }), h('td', { text: p.char ? CHARS[p.char].en : 'choosing…' }),
      h('td', { text: p.online === false ? 'offline' : st === 'lobby' ? 'ready' : p.arrived ? 'at Givon' : p.done ? 'riding to Givon' : (p.step || 'starting') }), h('td', { text: p.total ? p.first + ' of ' + p.total : '—' }), h('td', { text: String(p.helped || 0) }))));
    if (!ps.length) rows.appendChild(h('tr', null, h('td', { colspan: '5', text: 'Nobody has joined yet.' })));
    el('host-peace').textContent = 'Class peace meter · ' + Object.keys(MP.feuds).length + ' of 5 feuds ended';
    const free = ORDER.filter((c) => !MP.claims[c]).map((c) => CHARS[c].short);
    el('host-free').textContent = free.length ? 'Not picked: ' + free.join(', ') + '. Story characters stand in for them.' : 'All eight passports are being played.';
    const start = el('host-start'); if (start) start.disabled = !ps.some((p) => p.char);
    this.drawMap();
  },
  build(st) {
    const box = el('host'); box.textContent = ''; this.built = st; this.confirmEnd = false;
    const link = location.origin + location.pathname + '?code=' + MP.code;
    const copy = h('button', { class: 'btn ghost small', type: 'button', text: 'Copy link', onclick: (e) => { const b = e.currentTarget; Promise.resolve().then(() => navigator.clipboard.writeText(link)).then(() => { b.textContent = 'Copied'; }).catch(() => { const s = window.getSelection(), r = document.createRange(); r.selectNodeContents(el('host-link')); s.removeAllRanges(); s.addRange(r); }); } });
    box.appendChild(h('div', { class: 'wrap host' },
      h('div', { class: 'host-top' },
        h('div', null, h('div', { class: 'eyebrow', text: 'Class dashboard' }), h('div', { class: 'host-code', text: MP.code }), h('div', { class: 'note' }, 'Students sign in, then type this code. Or post the link: ', h('span', { id: 'host-link', class: 'host-link', text: link }), ' ', copy)),
        h('div', { class: 'host-actions' },
          st === 'lobby' ? h('button', { class: 'btn', type: 'button', id: 'host-start', text: 'Start the game for everyone', onclick: () => Net.ref('games/' + MP.code + '/state').set('play').catch(noop) }) : null,
          st === 'play' ? h('button', { class: 'btn ghost', type: 'button', id: 'host-finale', text: 'Start the ending now', onclick: () => Net.ref('games/' + MP.code + '/state').set('finale').catch(noop) }) : null,
          h('button', { class: 'btn ghost small', type: 'button', id: 'host-end', text: 'End the class game', onclick: () => this.end() }))),
      h('div', { class: 'host-grid' },
        h('div', { class: 'host-col' },
          h('div', { class: 'peace-head' }, h('span', { id: 'host-peace' })),
          h('div', { class: 'scroll-x' }, h('table', { class: 'score' }, h('thead', null, h('tr', null, ['Student', 'Passport', 'Now', 'Checks first time', 'Helped'].map((t) => h('th', { text: t })))), h('tbody', { id: 'host-rows' }))),
          h('p', { class: 'note', id: 'host-free' })),
        h('div', { class: 'host-col' }, h('canvas', { id: 'host-map', width: '540', height: '558', 'aria-label': 'Where everyone is' })))));
  },
  end() {
    const b = el('host-end');
    if (!this.confirmEnd) {
      this.confirmEnd = true; if (b) b.textContent = 'Click again to end and delete'; clearTimeout(this.endT);
      this.endT = setTimeout(() => { this.confirmEnd = false; const x = el('host-end'); if (x) x.textContent = 'End the class game'; }, 10000); return;
    }
    clearTimeout(this.endT); this.confirmEnd = false;
    const code = MP.code;
    /* delete the whole class game: names, choices, positions and answers */
    Net.ref('games/' + code).remove().then(() => { MP.leave(); UI.toast('Class game ' + code + ' ended. Its data is deleted.'); }, (e) => { MP.err = 'Could not delete the class game: ' + (e.message || e); UI.toast(MP.err); });
  },
  drawMap() {
    const cv = el('host-map'); if (!cv || el('host').hidden) return;
    const g = cv.getContext('2d'), src = World.mapCanvas, x0 = -880, z0 = -920, sc = Math.min(cv.width / 1760, cv.height / 1820);
    const X = (x) => (x - x0) * sc, Z = (z) => (z - z0) * sc;
    g.fillStyle = '#b0a084'; g.fillRect(0, 0, cv.width, cv.height);
    g.drawImage(src, (x0 - MESH.x0) * 0.5, (z0 - MESH.z0) * 0.5, (cv.width / sc) * 0.5, (cv.height / sc) * 0.5, 0, 0, cv.width, cv.height);
    g.font = '700 12px Rubik, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const id of ['beitShaul', 'machanayim', 'paltiel', 'givon', 'bachurim', 'beitLechem', 'chevron']) { const p = PLACES[id]; g.fillStyle = 'rgba(12,35,64,.78)'; const w = g.measureText(p.en).width + 8; g.fillRect(X(p.x) - w / 2, Z(p.z) - 22, w, 15); g.fillStyle = '#fff'; g.fillText(p.en, X(p.x), Z(p.z) - 14.5); }
    for (const u in MP.avatars) {
      const A = MP.avatars[u]; if (!A.buf.length) continue; const x = X(A.a.x), z = Z(A.a.z), p = MP.players[u] || {};
      g.beginPath(); g.arc(x, z, 8, 0, TAU); g.fillStyle = SIDES[CHARS[A.char].side].color; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke();
      g.fillStyle = '#0c2340'; g.font = '700 12px Rubik, Arial, sans-serif'; const w = g.measureText(p.name || '').width + 8; g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(x - w / 2, z + 10, w, 15); g.fillStyle = '#0c2340'; g.fillText(p.name || '', x, z + 17.5);
    }
  }
};

/* ---------- after your own mission: ride to Givon, wait for the class ---------- */
const MP_RIDE = {
  text: 'Ride to Givon and meet your class at the pool', hint: 'Follow the gold line. Classmates who have finished are waiting there.',
  target() { return { x: POOL.x + 22, z: POOL.z + 34, r: 0, label: 'Givon' }; },
  tick(G) { const v = G.vehicle(); if (Math.hypot(v.x - POOL.x, v.z - POOL.z) < GIVON_R - 20) { MP.setArrived(); return true; } return false; }
};
const MP_WAIT = {
  text() { const w = MP.waitingFor(); return w.length ? 'Wait at the pool · still on missions: ' + w.length : 'Everyone is in Givon'; },
  hint: '', target() { const a = ORDER.indexOf(MP.char) / ORDER.length * TAU + 0.2; return { x: POOL.x + Math.sin(a) * 30, z: POOL.z + Math.cos(a) * 30, r: 0, label: 'Your place by the pool' }; },
  tick(G, dt) {
    const w = MP.waitingFor(), dovid = MP.isReal('dovid') && MP.char !== 'dovid';
    G.setHint((w.length ? 'Still riding: ' + w.join(', ') + '. Help them if they ask you about your passport. ' : '') + (dovid ? (MP.greet[MP.char] ? 'Dovid greeted you. Stay near the pool.' : 'Dovid will greet you here.') : 'The ending starts when everyone reaches the pool.'));
    if (G.player.mount && Math.abs(G.player.mount.v) < 0.6) G.ask('Climb down', () => G.dismount(G.player));
    MP.checkAutoFinale(G.dt);
    return false;
  }
};
const MP_AFTER = { id: 'after', char: null, title: 'Meet at the pool', checks: [], steps: [MP_RIDE, MP_WAIT], outro() { return []; } };

/* ---------- Dovid in a class game: ride to Givon and greet real classmates ---------- */
function mpCandidates(G, ids) {
  /* who Dovid can greet now: a classmate who has reached Givon, or the story character standing in for an empty passport */
  const m = MISSIONS[7], out = [];
  for (const c of ids) {
    if (m.joined.indexOf(c) >= 0) continue;
    if (MP.isReal(c)) { const p = MP.posOf(c); if (p && Math.hypot(p.x - POOL.x, p.z - POOL.z) < GIVON_R) out.push({ c, x: p.x, z: p.z, real: true }); }
    else out.push({ c, x: G.C[c].x, z: G.C[c].z, real: false });
  }
  return out;
}
function mpGreetStep(o) {
  return {
    text: o.text, hint: o.hint,
    enter() { this.t = 0; },
    target(G) {
      const v = G.vehicle(); let best = null, bd = 1e9;
      for (const k of mpCandidates(G, o.ids)) { const d = Math.hypot(k.x - v.x, k.z - v.z); if (d < bd) { bd = d; best = k; } }
      return best ? { x: best.x, z: best.z, r: 0, label: (best.real ? MP.nameOf(best.c) + ' · ' : '') + CHARS[best.c].short, live: true } : null;
    },
    tick(G, dt) {
      const m = MISSIONS[7];
      for (const c of ['ishboshet', 'avner', 'ritzpah', 'paltiel', 'michal', 'avishai', 'yoav']) G.C[c].hidden = MP.isReal(c);
      this.t -= G.dt; if (this.t <= 0) { this.t = 0.5; G.retarget(); }
      const left = o.ids.filter((c) => m.joined.indexOf(c) < 0), cands = mpCandidates(G, o.ids);
      if (!cands.length && left.length) G.setHint('Waiting for ' + left.map((c) => MP.nameOf(c) + ' (' + CHARS[c].short + ')').join(', ') + ' to finish and ride to Givon.');
      for (const k of cands) {
        if (Math.hypot(k.x - G.player.x, k.z - G.player.z) < 3.8) {
          G.ask('Greet ' + (k.real ? MP.nameOf(k.c) : CHARS[k.c].short), () => G.quiz({ asker: k.c, about: [k.c], line: m.lines[k.c] }, () => {
            if (MP.isReal(k.c)) { m.joined.push(k.c); MP.sendGreet(k.c); Sfx.play('join'); G.toast(MP.nameOf(k.c) + ' (' + CHARS[k.c].short + ') walks with the king.', m.joined.length + ' of 7'); }
            else m.greet(G, k.c);
            G.retarget();
          }));
          break;
        }
      }
      return left.length === 0;
    }
  };
}
const MP_DOVID = Object.assign({}, MISSIONS[7], {
  blurb: 'Your classmates are on their own missions right now. Ride from Chevron to Givon. Greet each classmate when he arrives (he will check that the king knows his passport), then lead everyone to the pool.',
  setup(G) {
    MISSIONS[7].setup.call(MISSIONS[7], G);
    MISSIONS[7].joined = [];
    stand(G.C.dovid, COURT.x, COURT.z - 4, N);
    this.mule = G.animal('mule', COURT.x + 3, COURT.z - 9, N, { cloth: '#2f5fb5', trim: '#e3b448', rideable: true });
  },
  intro(G) {
    return [{ cam: at(COURT.x + 6, COURT.z - 13, 2.8), look: at(COURT.x, COURT.z - 4, 1.6), drift: [-0.12, 0, 0], lines: [
      { who: 'Dovid HaMelech · King', t: 'Things We Did: “I am king.” “My dad is Yishai.” “I was BFFs with Yonatan.”', card: ['dovid', 'did'] },
      { who: 'Your class', t: 'Right now every classmate is on his own mission. When he finishes, he rides to Givon.' },
      { t: 'Ride to Givon and greet each of them. They will check that the king knows their passport.' }] }];
  },
  begin(G) { G.putPlayer(COURT.x, COURT.z - 4, N); },
  steps: [
    { text: 'Ride from Chevron to Givon', hint: 'Climb on the mule (E), then follow the gold line north.', target() { return { x: POOL.x, z: POOL.z + 44, r: 14, label: 'Givon' }; } },
    mpGreetStep({ text(G) { return 'Greet everyone in Givon (' + MISSIONS[7].joined.length + ' of 6)'; }, hint: 'The gold line leads to whoever is nearest. Classmates show their name in gold.', ids: ['ishboshet', 'avner', 'ritzpah', 'paltiel', 'michal', 'avishai'] }),
    mpGreetStep({ text: 'One feud is left. Greet Yoav.', hint: 'Avishai, friend of both, is with you.', ids: ['yoav'] }),
    { text: 'Lead both sides to the pool', hint: 'The ending starts when the whole class is at the pool.', target() { return { x: POOL.x, z: POOL.z + 22, r: 0, label: 'The pool' }; },
      tick(G) {
        if (!G.near(POOL.x, POOL.z + 22, 7)) return false;
        const far = MP.activePlayers().filter((u) => { const A = MP.avatars[u]; return u !== MP.uid && (!A || Math.hypot(A.a.x - POOL.x, A.a.z - POOL.z) > 60); }).map((u) => MP.players[u].name);
        if (far.length) G.setHint('Waiting for ' + far.join(', ') + ' to come to the pool.'); else MP.startFinale();
        return false;
      } }
  ]
});
