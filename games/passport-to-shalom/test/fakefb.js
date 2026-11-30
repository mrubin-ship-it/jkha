/* Test-only stand-in for the Firebase compat SDK (app, auth, database), talking to hub.js.
   window.__HUB = 'ws://127.0.0.1:PORT'; window.__FAKE_USER = { uid, displayName, email }. */
(function () {
  const HUB = window.__HUB; let ws = null, open = false, q = [], rid = 0, pend = {}, sid = 0, subs = {}, connCbs = [];
  const segs = (p) => String(p || '').split('/').filter(Boolean), join = (a, b) => segs(a).concat(segs(b)).join('/');
  const clone = (v) => (v == null ? null : JSON.parse(JSON.stringify(v)));
  function send(m) { if (open) ws.send(JSON.stringify(m)); else q.push(m); }
  function req(m) { return new Promise((res, rej) => { m.rid = ++rid; pend[m.rid] = { res, rej }; send(m); }); }
  function connect() {
    ws = new WebSocket(HUB);
    ws.onopen = () => { open = true; const u = auth.currentUser; ws.send(JSON.stringify({ op: 'auth', rid: ++rid, user: u ? { uid: u.uid, email: u.email } : null })); for (const id in subs) ws.send(JSON.stringify({ op: 'sub', id: +id, path: subs[id].path })); q.splice(0).forEach((m) => ws.send(JSON.stringify(m))); connCbs.forEach((f) => f(true)); };
    ws.onclose = () => { open = false; connCbs.forEach((f) => f(false)); };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.op === 'ack') { const p = pend[m.rid]; if (!p) return; delete pend[m.rid]; if (m.ok || m.mismatch) p.res(m); else { const er = new Error('PERMISSION_DENIED: Permission denied'); er.code = 'PERMISSION_DENIED'; p.rej(er); } }
      else if (m.op === 'val') { const s = subs[m.id]; if (s) s.fire(m.value); }
      else if (m.op === 'cancel') { const s = subs[m.id]; if (s) { delete subs[m.id]; const er = new Error('permission_denied at ' + s.path); er.code = 'PERMISSION_DENIED'; if (s.err) s.err(er); } }
    };
  }
  class Snapshot {
    constructor(path, v) { this._p = path; this._v = v == null ? null : v; this.key = segs(path).pop() || null; this.ref = new Ref(path); }
    val() { return clone(this._v); } exists() { return this._v !== null; }
    child(c) { return new Snapshot(join(this._p, c), this._v && typeof this._v === 'object' ? this._v[c] : null); }
    forEach(f) { if (this._v && typeof this._v === 'object') for (const k of Object.keys(this._v)) if (f(this.child(k)) === true) return true; return false; }
  }
  class Ref {
    constructor(path) { this.path = segs(path).join('/'); this.key = segs(path).pop() || null; }
    child(p) { return new Ref(join(this.path, p)); }
    get parent() { const s = segs(this.path); s.pop(); return new Ref(s.join('/')); }
    set(v) { return req({ op: 'set', path: this.path, value: v === undefined ? null : v }).then(() => undefined); }
    update(o) { return req({ op: 'update', path: this.path, value: o }).then(() => undefined); }
    remove() { return this.set(null); }
    once() { return req({ op: 'get', path: this.path }).then((m) => new Snapshot(this.path, m.value)); }
    async transaction(fn) {
      for (let i = 0; i < 25; i++) {
        const cur = (await req({ op: 'get', path: this.path })).value, nv = fn(clone(cur));
        if (nv === undefined) return { committed: false, snapshot: new Snapshot(this.path, cur) };
        const r = await req({ op: 'cas', path: this.path, expect: cur, value: nv });
        if (r.ok) return { committed: true, snapshot: new Snapshot(this.path, nv) };
      }
      throw new Error('transaction failed');
    }
    on(event, cb, err) {
      if (this.path === '.info/connected') { const f = (v) => cb(new Snapshot('.info/connected', v)); connCbs.push(f); cb._f = f; setTimeout(() => f(open), 0); return cb; }
      const id = ++sid, path = this.path; let prev = undefined;
      const s = { path, event, cb, err, fire: (v) => {
        if (event === 'value') cb(new Snapshot(path, v));
        else {
          const a = prev && typeof prev === 'object' ? prev : {}, b = v && typeof v === 'object' ? v : {};
          for (const k of Object.keys(b)) { if (!(k in a)) { if (event === 'child_added') cb(new Snapshot(join(path, k), b[k])); } else if (JSON.stringify(a[k]) !== JSON.stringify(b[k]) && event === 'child_changed') cb(new Snapshot(join(path, k), b[k])); }
          if (event === 'child_removed') for (const k of Object.keys(a)) if (!(k in b)) cb(new Snapshot(join(path, k), a[k]));
        }
        prev = clone(v);
      } };
      subs[id] = s; cb._sid = cb._sid || []; cb._sid.push(id); send({ op: 'sub', id, path });
      return cb;
    }
    off(event, cb) {
      if (this.path === '.info/connected') { connCbs = connCbs.filter((f) => !cb || f !== cb._f); return; }
      for (const id in subs) { const s = subs[id]; if (s.path === this.path && (!event || s.event === event) && (!cb || s.cb === cb)) { delete subs[id]; send({ op: 'unsub', id: +id }); } }
    }
    onDisconnect() {
      const p = this.path;
      return { set: (v) => req({ op: 'ondc', path: p, kind: 'set', value: v }), remove: () => req({ op: 'ondc', path: p, kind: 'remove' }), update: (v) => req({ op: 'ondc', path: p, kind: 'update', value: v }), cancel: () => req({ op: 'ondc', path: p, kind: 'cancel' }) };
    }
  }
  const authCbs = [];
  const auth = {
    currentUser: null,
    onAuthStateChanged(cb) { authCbs.push(cb); setTimeout(() => cb(auth.currentUser), 0); return () => {}; },
    signInWithPopup() { const u = window.__FAKE_USER; auth.currentUser = Object.assign({}, u); sessionStorage.setItem('__fake_auth', JSON.stringify(u)); send({ op: 'auth', rid: ++rid, user: { uid: u.uid, email: u.email } }); setTimeout(() => authCbs.forEach((f) => f(auth.currentUser)), 0); return Promise.resolve({ user: auth.currentUser }); },
    signInWithRedirect() { return auth.signInWithPopup(); },
    signOut() { auth.currentUser = null; sessionStorage.removeItem('__fake_auth'); send({ op: 'auth', rid: ++rid, user: null }); setTimeout(() => authCbs.forEach((f) => f(null)), 0); return Promise.resolve(); }
  };
  try { const s = sessionStorage.getItem('__fake_auth'); if (s) auth.currentUser = JSON.parse(s); } catch (e) {}
  function Provider() {} Provider.prototype.setCustomParameters = function (p) { window.__lastAuthParams = p; };
  const authFn = () => auth; authFn.GoogleAuthProvider = Provider;
  const dbObj = { ref: (p) => new Ref(p || '') };
  const dbFn = () => dbObj; dbFn.ServerValue = { TIMESTAMP: { '.sv': 'timestamp' } };
  window.firebase = { initializeApp: () => { connect(); return {}; }, auth: authFn, database: dbFn };
  window.__fakeDump = () => req({ op: 'dump' });
  window.__fakeState = () => ({ open, queued: q.length, waiting: Object.keys(pend).length, ready: ws && ws.readyState });
})();
