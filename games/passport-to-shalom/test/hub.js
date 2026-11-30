// Test stand-in for Firebase Realtime Database: a JSON tree over WebSocket that enforces database.rules.json.
// node hub.js <port> <rules.json>
const { WebSocketServer } = require('ws');
const fs = require('fs');
const port = +process.argv[2] || 8787, RULES = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).rules;
String.prototype.matches = function (re) { return re.test(String(this)); };   // rules language string method
let root = {}; const log = [], denied = [];
const segs = (p) => String(p || '').split('/').filter(Boolean);
const clone = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
function get(r, p) { let v = r; for (const s of segs(p)) { if (v == null || typeof v !== 'object') return null; v = v[s]; } return v === undefined ? null : v; }
function norm(v) {
  if (v && typeof v === 'object' && v['.sv'] === 'timestamp') return Date.now();
  if (v && typeof v === 'object' && !Array.isArray(v)) { const o = {}; for (const k in v) { const n = norm(v[k]); if (n !== null && n !== undefined) o[k] = n; } return Object.keys(o).length ? o : null; }
  if (Array.isArray(v)) { const o = {}; v.forEach((x, i) => { const n = norm(x); if (n != null) o[i] = n; }); return Object.keys(o).length ? o : null; }
  return v === undefined ? null : v;
}
function setIn(r, p, v) {
  const s = segs(p); if (!s.length) return norm(v) || {};
  const out = clone(r) || {}; let o = out;
  for (let i = 0; i < s.length - 1; i++) { if (o[s[i]] == null || typeof o[s[i]] !== 'object') o[s[i]] = {}; o = o[s[i]]; }
  const n = norm(v); if (n === null) delete o[s[s.length - 1]]; else o[s[s.length - 1]] = n;
  return norm(out) || {};
}
class Snap {
  constructor(r, p) { this.r = r; this.p = segs(p).join('/'); }
  val() { const v = get(this.r, this.p); return v !== null && typeof v === 'object' ? clone(v) : v; }
  exists() { return get(this.r, this.p) !== null; }
  child(c) { return new Snap(this.r, this.p + '/' + c); }
  parent() { const s = segs(this.p); s.pop(); return new Snap(this.r, s.join('/')); }
  isString() { return typeof get(this.r, this.p) === 'string'; } isNumber() { return typeof get(this.r, this.p) === 'number'; } isBoolean() { return typeof get(this.r, this.p) === 'boolean'; }
  hasChild(c) { return this.child(c).exists(); }
  hasChildren(a) { const v = get(this.r, this.p); if (!v || typeof v !== 'object') return false; return a ? a.every((k) => v[k] != null) : Object.keys(v).length > 0; }
}
function ev(expr, auth, path, oldR, newR, vars) {
  const names = Object.keys(vars);
  try { return new Function('auth', 'data', 'newData', 'root', 'now', ...names, 'return (' + expr + ');')(auth, new Snap(oldR, path), new Snap(newR, path), new Snap(oldR, ''), Date.now(), ...names.map((n) => vars[n])) === true; }
  catch (e) { return false; }
}
function walk(path) { // rule nodes along a path, with $variables
  const s = segs(path), out = [{ node: RULES, path: '', vars: {} }]; let node = RULES, vars = {};
  for (let i = 0; i < s.length; i++) {
    let next = node && node[s[i]];
    if (!next && node) { const vk = Object.keys(node).find((k) => k[0] === '$'); if (vk) { next = node[vk]; vars = Object.assign({}, vars, { [vk]: s[i] }); } }
    node = next; if (!node) break; out.push({ node, path: s.slice(0, i + 1).join('/'), vars });
  }
  return { list: out, complete: out.length === s.length + 1 };
}
function canRead(auth, path) { for (const w of walk(path).list) if (w.node['.read'] !== undefined && ev(w.node['.read'], auth, w.path, root, root, w.vars)) return true; return false; }
function validate(node, path, vars, auth, oldR, newR) {
  if (get(newR, path) === null) return true;
  if (node['.validate'] !== undefined && !ev(node['.validate'], auth, path, oldR, newR, vars)) return false;
  const v = get(newR, path); if (v && typeof v === 'object') for (const k of Object.keys(v)) {
    let c = node[k], vv = vars; if (!c) { const vk = Object.keys(node).find((x) => x[0] === '$'); if (vk) { c = node[vk]; vv = Object.assign({}, vars, { [vk]: k }); } }
    if (c && !validate(c, path + '/' + k, vv, auth, oldR, newR)) return false;
  }
  return true;
}
function canWrite(auth, path, oldR, newR) {
  const w = walk(path); let ok = false;
  for (const x of w.list) if (x.node['.write'] !== undefined && ev(x.node['.write'], auth, x.path, oldR, newR, x.vars)) { ok = true; break; }
  if (!ok) return false;
  if (w.complete) { const last = w.list[w.list.length - 1]; return validate(last.node, last.path, last.vars, auth, oldR, newR); }
  return true;
}
function write(conn, paths, value) { // paths: [[path, value]]; atomic
  let newR = root; for (const [p, v] of paths) newR = setIn(newR, p, v);
  for (const [p] of paths) if (!canWrite(conn.auth, p, root, newR)) { denied.push({ who: conn.auth && conn.auth.token.email, path: p }); return false; }
  root = newR; log.push(paths.map((x) => x[0]).join(',')); broadcast(); return true;
}
const conns = new Set();
function broadcast() {
  for (const c of conns) for (const id in c.subs) {
    const s = c.subs[id], v = get(root, s.path), j = JSON.stringify(v);
    if (j !== s.last) { s.last = j; c.send({ op: 'val', id: +id, value: v }); }
  }
}
const wss = new WebSocketServer({ port, host: '127.0.0.1' });
wss.on('connection', (ws) => {
  const conn = { auth: null, subs: {}, ondc: [], send: (m) => { try { ws.send(JSON.stringify(m)); } catch (e) {} } };
  conns.add(conn);
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    const ack = (o) => conn.send(Object.assign({ op: 'ack', rid: m.rid }, o));
    if (m.op === 'auth') { conn.auth = m.user ? { uid: m.user.uid, token: { email: m.user.email, email_verified: true } } : null; for (const id in conn.subs) { if (!canRead(conn.auth, conn.subs[id].path)) { conn.send({ op: 'cancel', id: +id }); delete conn.subs[id]; } } return ack({ ok: true }); }
    if (m.op === 'sub') { if (!canRead(conn.auth, m.path)) { denied.push({ who: conn.auth && conn.auth.token.email, read: m.path }); return conn.send({ op: 'cancel', id: m.id }); } const v = get(root, m.path); conn.subs[m.id] = { path: m.path, last: JSON.stringify(v) }; return conn.send({ op: 'val', id: m.id, value: v }); }
    if (m.op === 'unsub') { delete conn.subs[m.id]; return; }
    if (m.op === 'get') { if (!canRead(conn.auth, m.path)) return ack({ ok: false, denied: true }); return ack({ ok: true, value: get(root, m.path) }); }
    if (m.op === 'set') return ack({ ok: write(conn, [[m.path, m.value]]), denied: true });
    if (m.op === 'update') return ack({ ok: write(conn, Object.keys(m.value || {}).map((k) => [m.path + '/' + k, m.value[k]])), denied: true });
    if (m.op === 'cas') { if (JSON.stringify(get(root, m.path)) !== JSON.stringify(norm(m.expect))) return ack({ ok: false, mismatch: true, value: get(root, m.path) }); return ack({ ok: write(conn, [[m.path, m.value]]), denied: true }); }
    if (m.op === 'ondc') { conn.ondc = conn.ondc.filter((x) => x.path !== m.path); if (m.kind !== 'cancel') conn.ondc.push(m); return ack({ ok: true }); }
    if (m.op === 'dump') return ack({ ok: true, value: root, denied, writes: log.length });
  });
  ws.on('close', () => { conns.delete(conn); for (const d of conn.ondc) { if (d.kind === 'update') write(conn, Object.keys(d.value).map((k) => [d.path + '/' + k, d.value[k]])); else write(conn, [[d.path, d.kind === 'remove' ? null : d.value]]); } });
});
console.log('hub listening on', port);
