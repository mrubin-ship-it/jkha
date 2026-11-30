/* =====================================================================
   CORE — maths, noise, input, sound, saving
   ===================================================================== */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
function angDamp(a, b, l, dt) { return a + angDiff(a, b) * (1 - Math.exp(-l * dt)); }
function makeRng(seed) {
  let s = seed >>> 0;
  return function () { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hash2(ix, iz) { let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return lerp(lerp(hash2(ix, iz), hash2(ix + 1, iz), u), lerp(hash2(ix, iz + 1), hash2(ix + 1, iz + 1), u), v) * 2 - 1;
}
function fbm(x, z, o) { let s = 0, a = 1, f = 1, n = 0; for (let i = 0; i < o; i++) { s += vnoise(x * f, z * f) * a; n += a; a *= 0.5; f *= 2.03; } return s / n; }
function el(id) { return document.getElementById(id); }
function mk(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function fmtTime(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

/* ---------- input ---------- */
const Input = {
  keys: {}, pressed: {}, touch: { x: 0, y: 0, sprint: false, action: false }, auto: null, advance: false,
  init() {
    const game = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyM', 'KeyP', 'Tab', 'Enter', 'ShiftLeft', 'ShiftRight', 'Escape', 'Digit1', 'Digit2', 'Digit3', 'Digit4']);
    window.addEventListener('keydown', (e) => {
      const typing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
      if (typing) return;
      if (!this.keys[e.code]) this.pressed[e.code] = true;
      this.keys[e.code] = true;
      /* in the menus, leave Enter and Space alone so buttons work from the keyboard */
      if (game.has(e.code) && !(e.target && e.target.closest && e.target.closest('.screen'))) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = {}; });
  },
  hit(code) { return !!this.pressed[code]; },
  down(code) { return !!this.keys[code]; },
  endFrame() { this.pressed = {}; this.touch.action = false; this.advance = false; },
  read() {
    if (this.auto) return this.auto;
    const k = this.keys;
    let turn = (k.KeyA || k.ArrowLeft ? 1 : 0) - (k.KeyD || k.ArrowRight ? 1 : 0);
    let thr = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    if (Math.abs(this.touch.x) > 0.12 || Math.abs(this.touch.y) > 0.12) { turn = -this.touch.x; thr = -this.touch.y; }
    return {
      turn: clamp(turn, -1, 1), throttle: clamp(thr, -1, 1),
      sprint: !!(k.ShiftLeft || k.ShiftRight || k.Space || this.touch.sprint),
      action: this.hit('KeyE') || this.hit('Enter') || this.touch.action
    };
  }
};

/* ---------- sound (small synth, no files) ---------- */
const Sfx = {
  ctx: null, on: true, master: null, lastHoof: 0,
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(this.ctx.destination);
    } catch (e) { this.ctx = null; }
  },
  tone(freq, dur, type, vol, when, slideTo) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime + (when || 0), o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.03);
  },
  noise(dur, vol, freq, when) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime + (when || 0), n = Math.floor(this.ctx.sampleRate * dur), buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ctx.createBufferSource(); s.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 800; f.Q.value = 0.9;
    const g = this.ctx.createGain(); g.gain.value = vol || 0.2;
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t);
  },
  play(name) {
    switch (name) {
      case 'ui': this.tone(660, 0.07, 'triangle', 0.12); break;
      case 'ok': this.tone(523, 0.1, 'triangle', 0.16); this.tone(784, 0.16, 'triangle', 0.16, 0.09); break;
      case 'bad': this.tone(196, 0.22, 'sawtooth', 0.1, 0, 130); break;
      case 'stamp': this.noise(0.09, 0.45, 300); this.tone(120, 0.14, 'sine', 0.35, 0, 70); break;
      case 'join': this.tone(392, 0.09, 'triangle', 0.14); this.tone(523, 0.12, 'triangle', 0.14, 0.07); break;
      case 'pass': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.17, i * 0.11)); this.tone(1319, 0.5, 'triangle', 0.15, 0.46); break;
      case 'peace': [392, 494, 587, 784, 988, 1175].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.14, i * 0.13)); break;
      case 'shofar': this.tone(220, 0.5, 'sawtooth', 0.12, 0, 330); this.tone(330, 1.1, 'sawtooth', 0.14, 0.45, 345); break;
      case 'splash': this.noise(0.22, 0.2, 1600); break;
      case 'baa': this.tone(420, 0.3, 'sawtooth', 0.07, 0, 330); break;
      case 'switch': this.noise(0.5, 0.12, 500); this.tone(180, 0.5, 'sine', 0.12, 0, 520); break;
    }
  },
  hoof(speed) {
    if (!this.ctx || !this.on || speed < 1) return;
    const now = this.ctx.currentTime, gap = clamp(2.2 / speed, 0.11, 0.5);
    if (now - this.lastHoof > gap) { this.lastHoof = now; this.noise(0.045, 0.1, 520 + Math.random() * 200); }
  }
};

/* ---------- saving (per-device convenience only) ---------- */
const Store = {
  key: 'passport-to-shalom-v1',
  load() { try { const s = localStorage.getItem(this.key); return s ? JSON.parse(s) : null; } catch (e) { return null; } },
  save(o) { try { localStorage.setItem(this.key, JSON.stringify(o)); } catch (e) { /* storage unavailable: the game still runs */ } },
  clear() { try { localStorage.removeItem(this.key); } catch (e) { /* ignore */ } }
};
