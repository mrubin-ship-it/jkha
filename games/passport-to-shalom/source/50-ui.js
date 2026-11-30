/* =====================================================================
   UI — HUD, GPS minimap, big map, passports, cards, menus
   ===================================================================== */
function h(tag, attrs) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) { const v = attrs[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
  for (let i = 2; i < arguments.length; i++) { const c = arguments[i]; (Array.isArray(c) ? c : [c]).forEach((x) => { if (x == null || x === false) return; e.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); }); }
  return e;
}
function stars(n) { const s = h('div', { class: 'stars', 'aria-label': n + ' of 3 stars' }); for (let i = 0; i < 3; i++) s.appendChild(i < n ? document.createTextNode('★') : h('i', { text: '★' })); return s; }
function listNames(ids) { const n = Array.from(new Set(ids)).map((id) => CHARS[id].short + '’s'); return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1]; }
function reviewList(ids, title) {
  /* the facts someone missed, with the right answer and where to find it */
  return h('div', { class: 'review' }, h('h4', { text: title }), h('ul', null, ids.map((id) => { const f = FACT_BY_ID[id], src = CHARS[f.src || f.about]; return h('li', null, h('span', { text: f.q + ' ' }), h('b', { text: f.a }), h('small', { text: ' · ' + src.short + '’s ' + PAGE_NAMES[f.page] + ' page' })); })));
}
const KEYS_HELP = [['W or ↑', 'Go forward'], ['S or ↓', 'Slow down, back up'], ['A D or ← →', 'Turn'], ['Shift or Space', 'Run or gallop (watch the green bar)'], ['E or Enter', 'Climb on an animal, greet, ask'], ['1 2 3 4', 'Answer a passport check'], ['M', 'Open the map'], ['Esc or P', 'Menu']];

const UI = {
  portraits: {}, mini: null, miniK: 2.2, labels: [], cardNext: null, bookChar: 'ritzpah', toastT: null,
  init(G) {
    this.G = G; this.mini = el('mini').getContext('2d');
    /* blur after a click, or the next press of Space would press the button again */
    el('btn-map').addEventListener('click', (e) => { e.currentTarget.blur(); G.toggleMap(); });
    el('btn-pause').addEventListener('click', (e) => { e.currentTarget.blur(); G.togglePause(); });
    el('cine-skip').addEventListener('click', () => Cine.skip());
    el('cine').addEventListener('pointerdown', (e) => { if (e.target.id !== 'cine-skip') Input.advance = true; });
    el('card').addEventListener('keydown', (e) => { if (e.code === 'Enter') e.stopPropagation(); });
    this.initTouch();
  },
  show(id, on) { el(id).hidden = !on; },
  face(id, extra) { const c = CHARS[id], f = h('div', { class: 'face ' + c.side + (extra ? ' ' + extra : '') }); if (this.portraits[id]) f.style.backgroundImage = 'url(' + this.portraits[id] + ')'; else f.textContent = c.short[0]; return f; },

  /* ----- title ----- */
  showTitle() {
    const G = this.G, t = el('title'); t.textContent = '';
    const hasSave = G.save && G.save.done > 0 && G.save.done < MISSIONS.length, finished = G.save && G.save.done >= MISSIONS.length;
    t.appendChild(h('div', { class: 'wrap' },
      h('div', { class: 'cover' },
        h('div', { class: 'eyebrow', text: 'Navi 7B2 · built from your class’s passport booklets' }),
        h('h1', { class: 'h-xl' }, 'Passport', h('span', { text: 'to Shalom' })),
        h('div', { class: 'he-title', lang: 'he', text: 'דרכון לשלום' }),
        h('p', { class: 'lede', text: 'Eight passports. Two sides. Five feuds. Ride donkeys, mules, camels and horses across the places your class stamped, and bring Beit Shaul and Beit Dovid to peace at the pool in the center of Givon.' }),
        h('div', { class: 'faces' }, ORDER.map((id) => this.face(id))),
        h('div', { class: 'row' },
          hasSave ? h('button', { class: 'btn', type: 'button', id: 'btn-continue', text: 'Continue · mission ' + (G.save.done + 1) + ' of 8', onclick: () => G.continueGame() }) : null,
          h('button', { class: hasSave ? 'btn ghost' : 'btn', type: 'button', id: 'btn-new', text: 'New game', onclick: () => G.openRoster() }),
          Net.configured() ? h('button', { class: 'btn', type: 'button', id: 'btn-class', text: 'Class game \u00b7 sign in with Google', onclick: () => MP.open() }) : null,
          h('button', { class: 'btn ghost', type: 'button', id: 'btn-free', text: 'Free roam', onclick: () => G.openFreeRoam() }),
          h('button', { class: 'btn ghost', type: 'button', id: 'btn-book', text: 'Passports', onclick: () => this.openBook('title') })),
        h('p', { class: 'note', text: (finished ? 'You finished the story. ' : '') + '8 missions, one for each passport · about 30 minutes · 1 to 8 players. Every character you meet runs a passport check: you only get through if you know what is in their passport. Keyboard: W A S D or the arrow keys, E to act, M for the map.' }))));
    this.show('title', true);
  },
  /* ----- player cards ----- */
  showRoster() {
    const G = this.G, r = el('roster'); r.textContent = '';
    const cards = ORDER.map((id) => { const c = CHARS[id]; return h('div', { class: 'pcard ' + c.side }, this.face(id), h('div', { class: 'who' }, h('div', { class: 'nm', text: c.en }), h('div', { class: 'rl', text: c.role }),
      h('input', { id: 'player-' + id, type: 'text', maxlength: '14', autocomplete: 'off', placeholder: 'Player’s first name', 'aria-label': 'Player for ' + c.en, value: (G.save.players && G.save.players[id]) || '' }))); });
    r.appendChild(h('div', { class: 'wrap' },
      h('div', { class: 'eyebrow', text: 'Player cards' }), h('h2', { class: 'h-lg', text: 'Who is playing?' }),
      h('p', { class: 'lede', text: 'Type a first name next to a passport to play that character’s mission. Every mission has passport checks: the characters you meet ask what is written in their passports, and you cannot go on until you answer right. Each player knows his own passport best, so when a check is about your character, the game will tell your classmate to ask you.' }),
      h('div', { class: 'grid8' }, cards),
      h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', id: 'btn-start', text: 'Start the story', onclick: () => G.startNew(this.readRoster()) }), h('button', { class: 'btn ghost', type: 'button', text: 'Back', onclick: () => { this.show('roster', false); this.showTitle(); } })),
      h('p', { class: 'note', text: 'Names are kept on this device only, so the game can say whose turn it is and show scores at the end.' })));
    this.show('title', false); this.show('roster', true);
  },
  readRoster() { const p = {}; ORDER.forEach((id) => { const v = (el('player-' + id).value || '').replace(/[^\p{L}\p{N} .'\-]/gu, '').trim().slice(0, 14); if (v) p[id] = v; }); return p; },

  /* ----- HUD ----- */
  setBadge(id, player, mountName) {
    const c = CHARS[id], pic = el('badge-pic'); pic.style.backgroundImage = this.portraits[id] ? 'url(' + this.portraits[id] + ')' : ''; pic.textContent = this.portraits[id] ? '' : c.short[0];
    pic.style.borderColor = SIDES[c.side].color; el('badge-name').textContent = c.en;
    el('badge-sub').textContent = [player ? 'Player: ' + player : c.role, mountName ? 'riding a ' + mountName : 'on foot'].join(' · ');
  },
  setPeace(n) { const bars = el('peace-bar').children; for (let i = 0; i < bars.length; i++) bars[i].className = i < n ? 'on' : ''; el('peace-txt').textContent = n >= 5 ? 'All five feuds are over' : n + ' of 5 feuds ended'; },
  setObjective(text, hint) { el('obj-text').textContent = text || ''; el('obj-text').hidden = !text; el('obj-hint').textContent = hint || ''; },
  setPrompt(text) { const p = el('prompt'); if (!text) { p.hidden = true; return; } if (p.dataset.t !== text) { p.dataset.t = text; p.textContent = ''; p.appendChild(h('kbd', { text: 'E' })); p.appendChild(document.createTextNode(text)); } p.hidden = false; },
  setStats(list) { const s = el('stats'); const key = list.map((x) => x.t + (x.warn ? '!' : '')).join('|'); if (s.dataset.k === key) return; s.dataset.k = key; s.textContent = ''; list.forEach((x) => s.appendChild(h('div', { class: x.warn ? 'warn' : '', text: x.t }))); },
  setStamina(v, show) { const s = el('stamina'); s.classList.toggle('show', !!show); s.firstElementChild.style.transform = 'scaleX(' + clamp(v, 0, 1).toFixed(3) + ')'; },
  setZone(id) { const z = el('zone'); const k = id || ''; if (z.dataset.k === k) return; z.dataset.k = k; z.textContent = ''; if (id) { z.appendChild(document.createTextNode(PLACES[id].en + ' · ')); z.appendChild(h('span', { lang: 'he', text: PLACES[id].he })); } },
  toast(text, sub, kind) {
    const t = el('toast'); t.className = 'show' + (kind ? ' ' + kind : ''); t.textContent = text; if (sub) t.appendChild(h('small', { text: sub }));
    clearTimeout(this.toastT); this.toastT = setTimeout(() => { t.className = kind || ''; }, kind === 'stamp' ? 2600 : 3600);
  },
  setLabels(list, cam, w, hh) {
    const box = el('labels'), v = this._v || (this._v = new THREE.Vector3());
    while (this.labels.length < list.length) { const d = h('div', { class: 'wlabel' }); box.appendChild(d); this.labels.push(d); }
    for (let i = 0; i < this.labels.length; i++) {
      const d = this.labels[i], L = list[i];
      if (!L) { d.hidden = true; continue; }
      v.set(L.x, L.y, L.z).project(cam);
      if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) { d.hidden = true; continue; }
      const sx = (v.x * 0.5 + 0.5) * w, sy = (-v.y * 0.5 + 0.5) * hh;
      if (sy < 112 && (sx < 330 || sx > w - 330)) { d.hidden = true; continue; }          // keep clear of the name badge and the peace meter
      d.hidden = false; if (d.dataset.t !== L.t) { d.dataset.t = L.t; d.textContent = L.t; } d.className = 'wlabel' + (L.tgt ? ' tgt' : '') + (L.mp ? ' mp' : '');
      d.style.transform = 'translate(' + ((v.x * 0.5 + 0.5) * w).toFixed(1) + 'px,' + ((-v.y * 0.5 + 0.5) * hh).toFixed(1) + 'px) translate(-50%,-100%)';
    }
  },

  /* ----- the GPS: round minimap that turns with you ----- */
  drawMini(G) {
    const g = this.mini, S = 352, c = S / 2, veh = G.vehicle(), px = veh.x, pz = veh.z;
    this.miniK = damp(this.miniK, G.player.mount ? 1.45 : 2.15, 2, 0.05);
    const k = this.miniK, th = veh.h - Math.PI, MX = (x) => (x - MESH.x0) * 0.5, MZ = (z) => (z - MESH.z0) * 0.5;
    g.save(); g.clearRect(0, 0, S, S); g.beginPath(); g.arc(c, c, c, 0, TAU); g.clip(); g.fillStyle = '#b0a084'; g.fillRect(0, 0, S, S);
    g.translate(c, c); g.rotate(th); g.scale(k * 2, k * 2); g.translate(-MX(px), -MZ(pz)); g.drawImage(World.mapCanvas, 0, 0);
    if (G.route && G.route.length > 1) { for (const pass of [0, 1]) { g.beginPath(); G.route.forEach((p, i) => (i ? g.lineTo(MX(p[0]), MZ(p[1])) : g.moveTo(MX(p[0]), MZ(p[1])))); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = pass ? '#ffcf3d' : '#3b2a05'; g.lineWidth = (pass ? 5 : 8) / (k * 2); g.stroke(); } }
    const dot = (x, z, r, fill, stroke) => { g.beginPath(); g.arc(MX(x), MZ(z), r / (k * 2), 0, TAU); g.fillStyle = fill; g.fill(); if (stroke) { g.lineWidth = 2.4 / (k * 2); g.strokeStyle = stroke; g.stroke(); } };
    for (const b of G.blips) dot(b.x, b.z, b.r || 6, b.c, b.s || '#1c1503');
    g.restore();
    if (G.target) {                                                  // objective: clamps to the rim when far away, like a compass needle
      const dx = G.target.x - px, dz = G.target.z - pz, rx = (dx * Math.cos(th) - dz * Math.sin(th)) * k, rz = (dx * Math.sin(th) + dz * Math.cos(th)) * k, d = Math.hypot(rx, rz), lim = c - 16, f = d > lim ? lim / d : 1;
      const tx = c + rx * f, ty = c + rz * f, pul = 10 + Math.sin(G.clock * 5) * 2.5;
      g.beginPath(); g.arc(tx, ty, pul, 0, TAU); g.fillStyle = '#ffcf3d'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#3b2a05'; g.stroke(); g.beginPath(); g.arc(tx, ty, 3.5, 0, TAU); g.fillStyle = '#3b2a05'; g.fill();
    }
    g.save(); g.translate(c, c); g.beginPath(); g.moveTo(0, -15); g.lineTo(10, 11); g.lineTo(0, 5); g.lineTo(-10, 11); g.closePath(); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#0c2340'; g.stroke(); g.restore();
    const nx = c + Math.sin(th) * (c - 17), ny = c - Math.cos(th) * (c - 17);
    g.beginPath(); g.arc(nx, ny, 13, 0, TAU); g.fillStyle = '#0c2340'; g.fill(); g.fillStyle = '#f7dd92'; g.font = '900 18px Rubik, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, ny + 1);
  },
  /* ----- the full map ----- */
  openMap(G, from) {
    const b = el('bigmap'); b.textContent = '';
    const cv = h('canvas', { id: 'map-cv', width: World.mapCanvas.width, height: World.mapCanvas.height, 'aria-label': 'Map of every place in the passports' });
    b.appendChild(h('div', { class: 'wrap' }, h('div', { class: 'row' }, h('h2', { class: 'h-lg', text: 'Map' }), h('button', { class: 'btn small', type: 'button', id: 'map-close', text: 'Close (M)', onclick: () => G.toggleMap() })),
      h('p', { class: 'note', text: 'Every place here comes from a Places We Visited page. Blue rings are stamps you have collected: ' + G.save.stamps.filter((s) => PLACES[s]).length + ' of ' + Object.keys(PLACES).length + '. The gold line is your GPS route.' }),
      h('div', { id: 'map-box' }, cv)));
    const g = cv.getContext('2d'), MX = (x) => (x - MESH.x0) * 0.5, MZ = (z) => (z - MESH.z0) * 0.5; g.drawImage(World.mapCanvas, 0, 0);
    if (G.route && G.route.length > 1 && G.mode !== 'title') for (const pass of [0, 1]) { g.beginPath(); G.route.forEach((p, i) => (i ? g.lineTo(MX(p[0]), MZ(p[1])) : g.moveTo(MX(p[0]), MZ(p[1])))); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = pass ? '#ffcf3d' : '#3b2a05'; g.lineWidth = pass ? 4 : 7; g.stroke(); }
    const off = { pool: [0, -30], givon: [-52, 22], beitDovid: [58, 16], chevron: [-64, -16], beitShaul: [34, 30], machanayim: [0, -34], camp: [-30, 34], bitron: [10, -30], yarden: [-34, 30], mountain: [40, -26], paltiel: [0, 32] };
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const id in PLACES) {
      const p = PLACES[id], x = MX(p.x), z = MZ(p.z), got = G.save.stamps.indexOf(id) >= 0, o = off[id] || [0, -26];
      g.beginPath(); g.arc(x, z, 7, 0, TAU); g.fillStyle = got ? '#1f56b3' : '#fff6dc'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = got ? '#ffffff' : '#6b5236'; g.stroke();
      const lx = x + o[0], lz = z + o[1]; g.beginPath(); g.moveTo(x, z); g.lineTo(lx, lz); g.lineWidth = 1.2; g.strokeStyle = '#3b2f1e'; g.stroke();
      g.font = '700 15px Rubik, Arial, sans-serif'; const w = Math.max(g.measureText(p.en).width, 44) + 14; g.fillStyle = 'rgba(12,35,64,.9)'; g.fillRect(lx - w / 2, lz - 19, w, 38);
      g.fillStyle = '#ffffff'; g.fillText(p.en, lx, lz - 8); g.fillStyle = '#f7dd92'; g.font = '700 16px "Frank Ruhl Libre", "Times New Roman", serif'; g.fillText(p.he, lx, lz + 9);
    }
    if (G.target && G.mode !== 'title') { g.beginPath(); g.arc(MX(G.target.x), MZ(G.target.z), 11, 0, TAU); g.fillStyle = '#ffcf3d'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#3b2a05'; g.stroke(); }
    if (G.player && G.mode !== 'title') { const v = G.vehicle(); g.save(); g.translate(MX(v.x), MZ(v.z)); g.rotate(Math.PI - v.h); g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 4); g.lineTo(-9, 10); g.closePath(); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#0c2340'; g.stroke(); g.restore(); }
    this.show('bigmap', true);
  },

  /* ----- passports ----- */
  feudOver(G, id, name) {
    const other = NAME_TO_ID[name];
    return FEUDS.some((f) => G.save.feuds.indexOf(f.id) >= 0 && ((other && ((f.a === id && f.b === other) || (f.b === id && f.a === other))) || (f.id === 'f4' && id === 'avishai')));
  },
  page(G, id, kind) {
    const c = CHARS[id], P = c.passport, titles = { name: ['Name', 'שם'], family: ['Family Members & Relationships', 'משפחה'], places: ['Places We Visited', 'מקומות שביקרנו'], friends: ['Friends & Enemies', 'חברים ואויבים'], did: ['Things We Did', 'דברים שעשינו'] };
    const body = h('div', { class: 'pp-body' });
    if (kind === 'name') { body.appendChild(h('div', { class: 'row' }, this.face(id), h('div', null, h('div', { class: 'pp-name', text: c.en }), h('div', { lang: 'he', text: c.he, style: 'font-size:1.2rem;font-weight:700' }), h('div', { class: 'pp-role', text: c.role })))); }
    if (kind === 'family') { const t = h('table'); P.family.forEach((f) => t.appendChild(h('tr', null, h('td', { text: f[0] }), h('td', { text: f[1] })))); body.appendChild(t); }
    if (kind === 'places') { const s = h('div', { class: 'pp-stamps' }); P.places.forEach((k) => { const L = stampLabel(k), got = G.save.stamps.indexOf(k) >= 0; s.appendChild(L.note ? h('div', { class: 'stamp note' }, h('b', { text: L.en }), h('span', { text: 'as written in the booklet' })) : h('div', { class: 'stamp' + (got ? ' got' : '') }, h('b', { text: L.en }), h('span', { lang: 'he', text: L.he }), got ? null : h('span', { text: 'not stamped yet' }))); }); body.appendChild(s); }
    if (kind === 'friends') {
      const col = (cls, title, arr, enemy) => h('div', { class: cls }, h('h4', { text: title }), h('ul', null, arr.length ? arr.map((n) => h('li', { class: enemy && this.feudOver(G, id, n) ? 'peace' : '', text: n })) : h('li', { class: 'none', text: 'none' })));
      body.appendChild(h('div', { class: 'pp-cols' }, col('fr', 'Friends', P.friends), col('en', 'Enemies', P.enemies, true)));
    }
    if (kind === 'did') {
      const ul = h('ul', { class: 'pp-did' }); P.did.forEach((d) => ul.appendChild(h('li', { text: d })));
      if (G.save.adds.indexOf(id) >= 0) ul.appendChild(h('li', { class: 'added' }, h('small', { text: 'Added in the game' }), c.adds));
      else if (!P.did.length) ul.appendChild(h('li', { class: 'blank', text: 'Nothing here yet. Play this passport’s mission to write the first line.' }));
      body.appendChild(ul);
    }
    return h('div', { class: 'pp' }, h('div', { class: 'pp-head' }, h('span', { text: titles[kind][0] }), h('span', { lang: 'he', text: titles[kind][1] })), body);
  },
  openBook(from) {
    const G = this.G, b = el('book'); this.bookFrom = from || this.bookFrom; b.textContent = '';
    const tabs = h('div', { class: 'tabs', role: 'tablist' }, ORDER.map((id) => h('button', { type: 'button', role: 'tab', 'aria-selected': id === this.bookChar ? 'true' : 'false', onclick: () => { this.bookChar = id; this.openBook(); } }, CHARS[id].short)));
    b.appendChild(h('div', { class: 'wrap' }, h('div', { class: 'row' }, h('h2', { class: 'h-lg', text: 'Passports' }), h('button', { class: 'btn small', type: 'button', id: 'book-close', text: 'Close', onclick: () => { this.show('book', false); if (this.bookFrom === 'title') this.show('title', true); else if (this.bookFrom === 'results') this.show('results', true); else if (this.bookFrom !== 'card') this.show('pause', true); } })),
      h('p', { class: 'note', text: 'These pages are your class’s Canva passport booklets. Stamps, peace marks and the blue lines are what you add by playing.' }), tabs,
      h('div', { class: 'book-grid' }, ['name', 'family', 'places', 'friends', 'did'].map((k) => this.page(G, this.bookChar, k)))));
    this.show('title', false); this.show('pause', false); this.show('results', false); this.show('book', true);
  },

  /* ----- mission cards ----- */
  card(node, label, next) {
    const c = el('card'); c.textContent = ''; const btn = h('button', { class: 'btn', type: 'button', id: 'card-go', text: label, onclick: () => this.cardGo() });
    node.appendChild(h('div', { class: 'row' }, btn, h('span', { class: 'note', text: 'or press Enter' }))); c.appendChild(node); this.cardNext = next; this.show('card', true);
  },
  cardGo() { if (!this.cardNext) return; const f = this.cardNext; this.cardNext = null; this.show('card', false); Sfx.play('ui'); f(); },
  missionCard(G, i, next) {
    const m = G.mission || MISSIONS[i], c = CHARS[m.char], player = G.playerName(m.char), many = Object.keys(G.save.players || {}).length > 1;
    this.card(h('div', { class: 'mc ' + c.side }, h('div', { class: 'eyebrow', text: 'Mission ' + (i + 1) + ' of ' + MISSIONS.length }), h('h2', { class: 'h-lg', text: m.title }),
      h('div', { class: 'who' }, this.face(m.char), h('div', null, h('b', null, c.en + ' ', h('span', { lang: 'he', text: c.he, style: 'color:var(--gold-2);font-size:1.1rem' })), h('span', { text: c.role + ' · ' + SIDES[c.side].en }))),
      h('p', { class: 'lede', text: m.blurb }),
      h('div', { class: 'checks' }, h('div', { class: 'eyebrow', text: 'Passport checks on this mission' }),
        h('div', { class: 'row' }, m.checks.map((id) => { const f = this.face(id, 'small'); f.title = CHARS[id].en; return f; }),
          h('button', { class: 'btn ghost small', type: 'button', id: 'card-study', text: 'Study these passports', onclick: (e) => { e.currentTarget.blur(); this.bookChar = m.checks[0]; this.openBook('card'); } })),
        h('p', { class: 'note', text: 'You will be asked what is written in ' + listNames(m.checks) + ' passport' + (new Set(m.checks).size > 1 ? 's' : '') + '. A wrong answer or a look in a passport costs a star.' })),
      player ? h('div', { class: 'pass', text: (many ? 'Pass the controls to ' : 'Player: ') + player }) : (many ? h('div', { class: 'pass', text: 'Anyone can take this one' }) : null)), 'Start mission', next);
  },
  doneCard(G, i, res, next) {
    const m = MISSIONS[i], c = CHARS[m.char];
    const node = h('div', { class: 'mc ' + c.side }, h('div', { class: 'eyebrow', text: 'Mission complete' }), h('h2', { class: 'h-lg', text: m.title }), stars(res.stars),
      h('p', { class: 'lede', text: res.note === 'skipped' ? 'Skipped by the teacher.' : 'Passport checks: ' + res.trust.first + ' of ' + res.trust.total + ' right the first time' + (res.trust.lookups ? ' · looked in a passport ' + res.trust.lookups + (res.trust.lookups > 1 ? ' times' : ' time') : '') + ' · time ' + fmtTime(res.time) }),
      res.trust && res.trust.missed.length ? reviewList(res.trust.missed, 'Read these again') : null,
      h('div', { class: 'add' }, h('small', { text: 'Added to ' + c.short + '’s passport · Things We Did' }), c.adds));
    this.card(node, i + 1 < MISSIONS.length ? 'Next mission' : 'See the ending', next);
  },
  /* ----- results ----- */
  showResults(G) {
    const r = el('results'); r.textContent = ''; let total = 0;
    const rows = MISSIONS.map((m, i) => { const s = G.save.stars[m.id] || 0; total += s; return h('tr', null, h('td', { text: String(i + 1) }), h('td', { text: m.title }), h('td', { text: CHARS[m.char].en }), h('td', { text: G.playerName(m.char) || '—' }), h('td', { text: G.save.trust[m.id] ? G.save.trust[m.id].first + ' of ' + G.save.trust[m.id].total : '—' }), h('td', { text: G.save.times[m.id] ? fmtTime(G.save.times[m.id]) : '—' }), h('td', { text: '★'.repeat(s) + '☆'.repeat(3 - s), style: 'color:var(--gold);letter-spacing:.1em' })); });
    r.appendChild(h('div', { class: 'wrap' }, h('div', { class: 'eyebrow', text: 'Peace between the two sides' }), h('h1', { class: 'h-xl' }, 'Shalom ', h('span', { lang: 'he', text: 'שלום' })),
      h('p', { class: 'lede', text: 'Five feuds were written on the Friends & Enemies pages. All five are over, and Beit Shaul and Beit Dovid stood together at the pool in the center of Givon.' }),
      h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', id: 'res-free', text: 'Free roam', onclick: () => G.openFreeRoam() }), h('button', { class: 'btn ghost', type: 'button', text: 'See the passports', onclick: () => this.openBook('results') }), h('button', { class: 'btn ghost', type: 'button', text: 'Play again', onclick: () => G.openRoster() }), h('button', { class: 'btn ghost', type: 'button', text: 'Title screen', onclick: () => G.toTitle() })),
      h('div', { class: 'scroll-x' }, h('table', { class: 'score' }, h('tr', null, ['#', 'Mission', 'Passport', 'Player', 'Checks right first time', 'Time', 'Stars'].map((t) => h('th', { text: t }))), rows)),
      h('p', { class: 'note', text: total + ' of ' + MISSIONS.length * 3 + ' stars · ' + G.save.stamps.length + ' of ' + ALL_STAMPS.length + ' passport stamps' + (G.save.stamps.length < ALL_STAMPS.length ? '. The rest are waiting in Free roam.' : '.') }),
      G.save.missed.length ? reviewList(G.save.missed, 'Facts the class should review') : h('p', { class: 'lede', text: 'Every passport check was right the first time. You know each other\u2019s passports.' })));
    this.show('results', true);
  },
  /* ----- free roam picker ----- */
  showFreeRoam(G) {
    const r = el('roster'); r.textContent = '';
    r.appendChild(h('div', { class: 'wrap' }, h('div', { class: 'eyebrow', text: 'Free roam' }), h('h2', { class: 'h-lg', text: 'Pick a passport and explore' }),
      h('p', { class: 'lede', text: 'No missions and no clock. Ride anywhere on the map and collect every stamp: ' + G.save.stamps.length + ' of ' + ALL_STAMPS.length + ' so far.' }),
      h('div', { class: 'grid8' }, ORDER.map((id) => { const c = CHARS[id], got = c.passport.places.filter((k) => G.save.stamps.indexOf(k) >= 0).length; return h('button', { class: 'pcard ' + c.side, type: 'button', style: 'text-align:left', onclick: () => G.startFreeRoam(id) }, this.face(id), h('div', { class: 'who' }, h('div', { class: 'nm', text: c.en }), h('div', { class: 'rl', text: c.role }), h('div', { class: 'st', text: 'Stamps ' + got + ' of ' + c.passport.places.length }))); })),
      h('div', { class: 'row' }, h('button', { class: 'btn ghost', type: 'button', text: 'Back', onclick: () => { this.show('roster', false); G.toTitle(); } }))));
    this.show('title', false); this.show('results', false); this.show('roster', true);
  },
  /* ----- pause ----- */
  showPause(G) {
    const p = el('pause'); p.textContent = ''; let armed = false;
    const skipBtn = h('button', { class: 'btn ghost small', type: 'button', id: 'btn-skip', text: 'Skip this mission (teacher)', onclick: () => { if (!armed) { armed = true; skipBtn.textContent = 'Click again to skip'; setTimeout(() => { armed = false; skipBtn.textContent = 'Skip this mission (teacher)'; }, 3500); } else G.skipMission(); } });
    const keys = h('div', { class: 'keys' }); KEYS_HELP.forEach((k) => { keys.appendChild(h('span', null, h('kbd', { text: k[0] }))); keys.appendChild(h('span', { text: k[1] })); });
    p.appendChild(h('div', { class: 'wrap' }, h('h2', { class: 'h-lg', text: 'Paused' }),
      G.mission ? h('p', { class: 'lede', text: 'Mission ' + (G.missionIdx + 1) + ' of ' + MISSIONS.length + ': ' + G.mission.title + ' · total play time ' + fmtTime(G.save.total || 0) }) : h('p', { class: 'lede', text: 'Free roam · ' + G.save.stamps.length + ' of ' + ALL_STAMPS.length + ' stamps' }),
      h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', id: 'btn-resume', text: 'Resume', onclick: () => G.togglePause() }), h('button', { class: 'btn ghost', type: 'button', text: 'Passports', onclick: () => this.openBook('pause') }), h('button', { class: 'btn ghost', type: 'button', text: 'Map', onclick: () => { this.show('pause', false); G.mapFromPause = true; this.openMap(G); } })),
      h('h3', { class: 'h-md', text: 'How to play' }), keys,
      h('p', { class: 'note', text: 'Follow the gold line on the round GPS map. The gold beam in the world marks where to go. Touch screen: use the stick on the left and the buttons on the right.' }),
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost small', type: 'button', id: 'btn-sound', text: 'Sound: ' + (Sfx.on ? 'on' : 'off'), onclick: (e) => { Sfx.on = !Sfx.on; e.target.textContent = 'Sound: ' + (Sfx.on ? 'on' : 'off'); } }),
        h('button', { class: 'btn ghost small', type: 'button', id: 'btn-gfx', text: 'Graphics: ' + (G.fast ? 'fast' : 'smooth'), onclick: (e) => { G.setFast(!G.fast); e.target.textContent = 'Graphics: ' + (G.fast ? 'fast' : 'smooth'); } }),
        G.mission && G.mission.id !== 'after' ? h('button', { class: 'btn ghost small', type: 'button', text: 'Restart mission', onclick: () => G.restartMission() }) : null, G.mission && G.mission.id !== 'after' && !MP.on ? skipBtn : null,
        MP.on ? h('button', { class: 'btn ghost small', type: 'button', text: 'Leave the class game', onclick: () => MP.leave() }) : h('button', { class: 'btn ghost small', type: 'button', text: 'Quit to title', onclick: () => G.toTitle() }))));
    this.show('pause', true);
  },
  /* ----- touch controls ----- */
  initTouch() {
    const coarse = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window;
    if (!coarse) return;
    el('touch').hidden = false;
    const stick = el('stick'), knob = stick.firstElementChild; let id = null;
    const move = (e) => { const r = stick.getBoundingClientRect(), x = clamp((e.clientX - r.left - r.width / 2) / (r.width / 2), -1, 1), y = clamp((e.clientY - r.top - r.height / 2) / (r.height / 2), -1, 1); Input.touch.x = x; Input.touch.y = y; knob.style.transform = 'translate(' + x * 34 + 'px,' + y * 34 + 'px)'; };
    stick.addEventListener('pointerdown', (e) => { id = e.pointerId; stick.setPointerCapture(id); move(e); Sfx.unlock(); });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
    const up = (e) => { if (e.pointerId !== id) return; id = null; Input.touch.x = 0; Input.touch.y = 0; knob.style.transform = ''; };
    stick.addEventListener('pointerup', up); stick.addEventListener('pointercancel', up);
    el('t-act').addEventListener('pointerdown', (e) => { e.preventDefault(); Input.touch.action = true; Input.advance = true; });
    const run = el('t-run'); run.addEventListener('pointerdown', (e) => { e.preventDefault(); Input.touch.sprint = true; }); const ru = () => { Input.touch.sprint = false; }; run.addEventListener('pointerup', ru); run.addEventListener('pointercancel', ru); run.addEventListener('pointerleave', ru);
  }
};
