/* =====================================================================
   PASSPORT CHECKS — a character stops you and asks what is written in a
   passport. The mission cannot go on until the answer is right.
   A wrong answer or a look in the passport costs a star; the next
   question is a different one, so guessing does not get you through.
   ===================================================================== */
function shuffled(arr, rnd) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function askerInfo(a) { return typeof a === 'string' ? { id: a, name: CHARS[a].en, side: CHARS[a].side } : { id: null, name: a.name, side: a.side || 'bridge' }; }

const Quiz = {
  active: false, G: null, o: null, queue: [], total: 0, cur: null, opts: [], phase: 'ask', t: 0, sel: -1, looked: false, entryClean: true, done: null,
  start(G, o, done) {
    this.G = G; this.o = o; this.done = done; this.queue = (Array.isArray(o.about) ? o.about : [o.about]).slice(); this.total = this.queue.length;
    this.active = true; G.mode = 'quiz'; UI.setPrompt(null); UI.show('quiz', true);
    this.newEntry();
  },
  /* one entry = one fact the asker needs to hear; a wrong answer brings a new question for the same passport */
  newEntry() { this.entryClean = true; this.G.trust.total++; this.ask(); },
  pick(about) {
    const G = this.G, seen = G.save.seen, sess = G.sessQ, pool = FACTS[about];
    let c = pool.filter((f) => !sess[f.id] && !seen[f.id]);
    if (!c.length) c = pool.filter((f) => !sess[f.id] && seen[f.id] === 'miss');
    if (!c.length) c = pool.filter((f) => !sess[f.id]);
    if (!c.length) c = pool.filter((f) => f !== this.cur);
    const f = c[Math.floor(G.rnd() * c.length)]; sess[f.id] = 1; return f;
  },
  ask() {
    this.cur = this.pick(this.queue[0]); this.opts = shuffled([this.cur.a].concat(this.cur.w), this.G.rnd);
    if (this.help && this.help.pick === null) MP.cancelHelp(this.help);
    this.phase = 'ask'; this.t = 0; this.sel = -1; this.looked = false; this.help = null; this.render();
  },
  src() { return this.cur.src || this.cur.about; },
  helper() {
    /* in a class game, the player who has that passport is the expert */
    if (MP.on) return null;
    const id = this.src(), p = this.G.save.players || {}, me = this.G.player ? this.G.player.id : null;
    if (p[id] && id !== me) return 'Stuck? Ask ' + p[id] + ', who plays ' + CHARS[id].short + '.';
    return null;
  },
  choose(i) {
    if (this.phase !== 'ask' || !this.active) return;
    const G = this.G, f = this.cur, right = this.opts[i] === f.a; this.sel = i; this.t = 0;
    if (right) {
      this.phase = 'right'; Sfx.play('ok'); if (G.save.seen[f.id] !== 'miss') G.save.seen[f.id] = 'ok';
      if (this.entryClean) G.trust.first++;
    } else {
      this.phase = 'wrong'; Sfx.play('bad'); this.entryClean = false; G.trust.mistakes++; G.save.seen[f.id] = 'miss';
      if (G.trust.missed.indexOf(f.id) < 0) G.trust.missed.push(f.id);
      if (G.save.missed.indexOf(f.id) < 0) G.save.missed.push(f.id);
    }
    Store.save(G.save); this.render();
  },
  askClassmate() {
    if (this.phase !== 'ask' || this.help) return;
    const r = MP.askHelp(this.cur, this.opts, this.src()); if (!r) return;
    this.help = { id: r.id, name: r.name, to: r.to, pick: null, t: 0 }; Sfx.play('ui'); this.render();
  },
  onHelp(id, pick, name) {
    if (!this.active || !this.help || this.help.id !== id) return;
    this.help.pick = typeof pick === 'number' ? pick : -1; this.help.name = String(name || this.help.name); Sfx.play('join'); this.render();
  },
  lookup() {
    if (this.phase !== 'ask' || this.looked) return;
    this.looked = true; this.entryClean = false; this.G.trust.lookups++; Sfx.play('ui'); this.render();
  },
  next() {
    if (this.phase === 'right') { this.queue.shift(); if (this.queue.length) this.newEntry(); else this.finish(); }
    else if (this.phase === 'wrong' && this.t > this.cooldown()) this.ask();
  },
  cooldown() { return this.G.auto && !this.G.hold ? 0 : 2; },
  finish() { if (this.help && this.help.pick === null) MP.cancelHelp(this.help); this.help = null; this.active = false; UI.show('quiz', false); const d = this.done; this.done = null; if (d) d(); },
  update(dt) {
    if (!this.active) return;
    this.t += dt;
    for (let i = 0; i < 4; i++) if (Input.hit('Digit' + (i + 1)) || Input.hit('Numpad' + (i + 1))) { if (i < this.opts.length) this.choose(i); }
    if (Input.hit('KeyL')) this.lookup();
    if (Input.hit('Enter') || Input.hit('Space') || Input.hit('KeyE')) this.next();
    if (this.phase === 'right' && this.t > 2.2) this.next();
    if (this.phase === 'wrong' && this.nextBtn && this.nextBtn.disabled && this.t > this.cooldown()) { this.nextBtn.disabled = false; this.nextBtn.textContent = 'Next question'; }
    if (this.help) this.help.t += dt;
    if (this.G.auto) {                                      // test pilot: answers, and can be told to miss on purpose
      const wait = this.G.hold ? 1.3 : 0.02;
      if (this.G.testHelp && this.phase === 'ask' && MP.on && !this.help && MP.helperFor(this.src())) this.askClassmate();
      if (this.phase === 'ask' && this.help && this.help.pick === null && this.help.t < 25) { /* wait for the classmate */ }
      else if (this.phase === 'ask' && this.t > wait) { let k = this.opts.indexOf(this.cur.a); if (this.G.testWrong > 0) { this.G.testWrong--; k = (k + 1) % this.opts.length; } this.choose(k); }
      else if (this.phase !== 'ask' && this.t > Math.max(wait, this.phase === 'wrong' ? this.cooldown() + 0.05 : 0)) this.next();
    }
  },
  render() {
    const G = this.G, f = this.cur, A = askerInfo(this.o.asker), about = CHARS[f.about], src = CHARS[this.src()], box = el('quiz');
    box.textContent = '';
    const n = this.total - this.queue.length + 1;
    const face = A.id ? UI.face(A.id) : h('div', { class: 'face ' + A.side, text: A.name.replace(/^the /i, '')[0] });
    const opts = h('div', { class: 'qz-opts', role: 'group', 'aria-label': 'Answers' }, this.opts.map((t, i) => {
      let cls = 'qz-opt'; if (this.phase !== 'ask') { if (t === f.a && this.phase === 'right') cls += ' right'; else if (i === this.sel) cls += ' wrong'; }
      const tip = this.help && this.help.pick === i ? h('em', { class: 'qz-tip', text: this.help.name + '\u2019s answer' }) : null;
      return h('button', { class: cls + (tip ? ' tipped' : ''), type: 'button', disabled: this.phase !== 'ask', onclick: (e) => { e.currentTarget.blur(); this.choose(i); } }, h('kbd', { text: String(i + 1) }), h('span', { text: t }), tip);
    }));
    let fb = null;
    if (this.phase === 'right') fb = h('div', { class: 'qz-fb right', role: 'status' }, h('b', { text: 'Correct. ' }), 'It is on ' + src.short + '’s ' + PAGE_NAMES[f.page] + ' page.' + (this.queue.length > 1 ? ' One more.' : ''));
    if (this.phase === 'wrong') {
      fb = h('div', { class: 'qz-fb wrong', role: 'status' }, h('b', { text: 'That is not what ' + src.short + '’s passport says. ' }), 'The answer is on the ' + PAGE_NAMES[f.page] + ' page. You get a different question now, so read that page.');
    }
    const help = this.helper(), mate = MP.on && this.phase === 'ask' ? MP.helperFor(this.src()) : null;
    let mateEl = null;
    if (this.help && this.phase === 'ask') mateEl = h('div', { class: 'qz-mate', role: 'status', text: this.help.pick === null ? 'Asked ' + this.help.name + '. Waiting for his answer\u2026' : this.help.pick < 0 ? this.help.name + ' doesn\u2019t know either.' : this.help.name + ' picked an answer. It is marked below. You still choose.' });
    else if (mate) mateEl = h('button', { class: 'qz-ask', type: 'button', onclick: (e) => { e.currentTarget.blur(); this.askClassmate(); } }, 'Ask ' + mate.name + ', who plays ' + CHARS[this.src()].short + ' (free)');
    const foot = h('div', { class: 'qz-foot' },
      this.phase === 'ask' && !this.looked ? h('button', { class: 'qz-look', type: 'button', onclick: () => this.lookup() }, 'Look in ' + src.short + '’s passport (costs a star)') : h('span'),
      help ? h('span', { class: 'qz-help', text: help }) : null);
    this.nextBtn = null;
    if (this.phase === 'wrong') { this.nextBtn = h('button', { class: 'btn small', type: 'button', disabled: this.t <= this.cooldown(), text: this.t <= this.cooldown() ? 'Read the page…' : 'Next question', onclick: (e) => { e.currentTarget.blur(); this.next(); } }); foot.appendChild(this.nextBtn); }
    if (this.phase === 'right') foot.appendChild(h('button', { class: 'btn small', type: 'button', text: this.queue.length > 1 ? 'Next' : 'Continue', onclick: (e) => { e.currentTarget.blur(); this.next(); } }));
    const look = this.looked || this.phase === 'wrong' ? h('div', { class: 'qz-page' }, UI.page(G, this.src(), f.page)) : null;
    box.appendChild(h('div', { class: 'qz', role: 'dialog', 'aria-label': 'Passport check' },
      h('div', { class: 'qz-head' }, h('span', { text: 'Passport check' + (this.total > 1 ? ' · ' + n + ' of ' + this.total : '') }), h('span', { lang: 'he', text: 'ביקורת דרכונים' })),
      h('div', { class: 'qz-body' },
        h('div', { class: 'qz-who' }, face, h('div', null, h('b', { text: A.name }), this.o.line ? h('q', { text: this.o.line }) : null)),
        h('div', { class: 'qz-src', text: 'From ' + src.en + '’s passport' }),
        h('div', { class: 'qz-q', text: f.q }),
        mateEl, opts, fb, look, foot)));
  }
};
