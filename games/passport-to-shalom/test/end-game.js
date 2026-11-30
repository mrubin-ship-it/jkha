// Teacher ends the class game: the data must be gone, and students must not write it back.
// Needs: npm install (three, ws, playwright) and node build.js first.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), SITE = ROOT, PORT = 8788, WEB = 8791;
const three = fs.readFileSync(require.resolve('three/build/three.min.js')), fake = fs.readFileSync(path.join(__dirname, 'fakefb.js'));
const CFG = 'window.FIREBASE_CONFIG = { apiKey: "k", authDomain: "d", databaseURL: "https://x", projectId: "p", appId: "a" }; window.SCHOOL_DOMAIN = "jkha.org, kushneracademy.org";';
const web = http.createServer((q, r) => { const u = q.url.split('?')[0]; if (u.endsWith('firebase-config.js')) return r.end(CFG); r.end(fs.readFileSync(path.join(SITE, u === '/' ? 'index.html' : u))); }).listen(WEB, '127.0.0.1');
const hub = spawn('node', [path.join(__dirname, 'hub.js'), String(PORT), path.join(SITE, 'database.rules.json')], { stdio: 'ignore' });
(async () => {
  await new Promise((r) => setTimeout(r, 700));
  fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const errs = [];
  async function who(user) { const c = await b.newContext({ viewport: { width: 1280, height: 720 } }); await c.addInitScript((a) => { window.__HUB = a.h; window.__FAKE_USER = a.u; }, { h: 'ws://127.0.0.1:' + PORT, u: user });
    await c.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ body: three, contentType: 'application/javascript' })); await c.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '' })); await c.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ body: r.request().url().includes('app-compat') ? fake : '', contentType: 'application/javascript' }));
    const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://127.0.0.1:' + WEB + '/'); await p.waitForFunction('window.__game && window.__game.mode === "title"', null, { timeout: 120000 }); return p; }
  const T = await who({ uid: 'u-t', displayName: 'Miri Rubin', email: 'mrubin@jkha.org' });
  await T.click('#btn-class'); await T.click('#mp-signin'); await T.click('#mp-create'); await T.waitForSelector('.host-code'); const code = (await T.textContent('.host-code')).trim();
  const S = await who({ uid: 'u-s', displayName: 'Noam Usi', email: 'noam@students.jkha.org' });
  await S.click('#btn-class'); await S.click('#mp-signin'); await S.fill('#mp-code', code); await S.click('#mp-join'); await S.click('#pick-michal'); await S.waitForTimeout(400);
  await T.click('#host-start'); await S.waitForTimeout(1500); await S.evaluate(() => { window.__game.auto = true; window.__game.sim(6); });
  console.log('student (subdomain account) in game:', await S.evaluate(() => [MP.char, window.__game.mode, window.__game.mission && window.__game.mission.id].join(' ')));
  await T.waitForTimeout(500); await T.screenshot({ path: path.join(__dirname, 'out', 'dashboard-map.png') });
  await T.click('#host-finale'); for (let i = 0; i < 40 && (await T.evaluate(() => window.__game.mode)) !== 'results'; i++) { await T.evaluate(() => { if (Cine.active) Cine.skip(); }); await T.waitForTimeout(500); }
  console.log('teacher after finale:', await T.evaluate(() => [window.__game.mode, MP.role, MP.code, MP.game.state].join(' ')));
  await T.click('text=Back to the dashboard'); await T.waitForTimeout(300);
  await T.click('#host-end'); console.log('confirm:', await T.textContent('#host-end')); await T.click('#host-end'); await T.waitForTimeout(1500);
  console.log('teacher after end click:', await T.evaluate(() => [window.__game.mode, MP.on, MP.err, document.getElementById('toast').textContent].join(' | ')));
  console.log('student after end:', await S.evaluate(() => [MP.on, window.__game.mode, document.getElementById('toast').textContent].join(' | ')));
  await S.close(); await T.waitForTimeout(800);   // closing the tab fires any on-disconnect writes
  console.log('database after End + student closed tab:', await T.evaluate(() => window.__fakeDump().then((d) => JSON.stringify(d.value))));
  console.log('teacher screen:', await T.evaluate(() => window.__game.mode), 'errors', JSON.stringify(errs));
  await b.close(); hub.kill(); web.close();
})().catch((e) => { console.error('FAILED', e); hub.kill(); web.close(); });
