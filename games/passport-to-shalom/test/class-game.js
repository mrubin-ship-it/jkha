// Classroom simulation: teacher + 3 students + 1 outsider, all on the same class game.
// Needs: npm install (three, ws, playwright) and node build.js first.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), SITE = ROOT, OUT = path.join(__dirname, 'out'), PORT = 8787, WEB = 8790;
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const three = fs.readFileSync(require.resolve('three/build/three.min.js')), fake = fs.readFileSync(path.join(__dirname, 'fakefb.js'));
const TEST_CFG = 'window.FIREBASE_CONFIG = { apiKey: "test-key", authDomain: "demo.firebaseapp.com", databaseURL: "https://demo-default-rtdb.firebaseio.com", projectId: "demo", appId: "1:2:web:3" }; window.SCHOOL_DOMAIN = "jkha.org, kushneracademy.org";';
const web = http.createServer((q, r) => { const u = q.url.split('?')[0]; if (u.endsWith('firebase-config.js')) { r.writeHead(200, { 'content-type': 'application/javascript' }); return r.end(TEST_CFG); } const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/javascript' }); r.end(fs.readFileSync(f)); }).listen(WEB, '127.0.0.1');
const hub = spawn('node', [path.join(__dirname, 'hub.js'), String(PORT), path.join(SITE, 'database.rules.json')], { stdio: ['ignore', 'pipe', 'inherit'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await sleep(800);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const people = {}, errs = {};
  async function person(key, user, vp) {
    const ctx = await browser.newContext({ viewport: vp || { width: 1280, height: 720 } });
    await ctx.addInitScript((a) => { window.__HUB = a.hub; window.__FAKE_USER = a.user; }, { hub: 'ws://127.0.0.1:' + PORT, user });
    await ctx.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ body: three, contentType: 'application/javascript' }));
    await ctx.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ body: r.request().url().includes('app-compat') ? fake : '', contentType: 'application/javascript' }));
    const page = await ctx.newPage(); errs[key] = [];
    page.on('pageerror', (e) => errs[key].push(e.message + ' ' + (e.stack || '').split('\n')[1]));
    page.on('console', (m) => { if (m.type() === 'error') errs[key].push(m.text()); });
    await page.goto('http://127.0.0.1:' + WEB + '/');
    await page.waitForFunction('window.__game && window.__game.mode === "title"', null, { timeout: 120000 });
    people[key] = page; return page;
  }
  const shot = (key, name) => people[key].screenshot({ path: path.join(OUT, name + '.png') });
  const T = await person('teacher', { uid: 'u-teacher', displayName: 'Miri Rubin', email: 'mrubin@jkha.org' });
  await T.click('#btn-class'); await T.click('#mp-signin'); await T.waitForSelector('#mp-create'); await T.click('#mp-create');
  await T.waitForSelector('.host-code'); const code = (await T.textContent('.host-code')).trim(); console.log('class code', code);
  // outsider with a personal account
  const O = await person('outsider', { uid: 'u-out', displayName: 'Random Person', email: 'someone@gmail.com' });
  await O.click('#btn-class'); await O.click('#mp-signin'); await O.waitForTimeout(500);
  console.log('outsider sees:', (await O.textContent('#online h2')).trim());
  console.log('outsider direct read:', await O.evaluate((c) => firebase.database().ref('games/' + c + '/state').once('value').then(() => 'READ ALLOWED (bad)', (e) => 'denied (good)'), code));
  const kids = [['tzvi', 'Tzvi Saklad', 'ritzpah'], ['nate', 'Nathan Salomon', 'ishboshet'], ['eli', 'Eli Waldstreicher', 'dovid']];
  for (const [k, n, c] of kids) {
    const P = await person(k, { uid: 'u-' + k, displayName: n, email: k + (k === 'eli' ? '@kushneracademy.org' : '@jkha.org') });
    await P.click('#btn-class'); await P.click('#mp-signin'); await P.waitForSelector('#mp-code'); await P.fill('#mp-code', code.toLowerCase()); await P.click('#mp-join');
    await P.waitForSelector('#pick-' + c); await P.click('#pick-' + c); await P.waitForTimeout(400);
  }
  await shot('nate', '01-student-picked');
  console.log('nate tries to take ritzpah:', await people.nate.evaluate(() => MP.claim('ritzpah').then(() => MP.err || ('char now ' + MP.char))));
  console.log('nate picks again ishboshet:', await people.nate.evaluate(() => MP.claim('ishboshet').then(() => 'char ' + MP.char)));
  // students trying things the rules must refuse
  const tries = await people.tzvi.evaluate((c) => {
    const r = (p, v) => firebase.database().ref('games/' + c + '/' + p).set(v).then(() => 'ALLOWED (bad)', () => 'denied (good)');
    return Promise.all([r('state', 'play'), r('live/u-nate', { x: 1, z: 1 }), r('feuds/f1', 'u-nate'), r('claims/dovid', 'u-tzvi'), r('players/u-nate/name', 'Hacked'), r('greet/ritzpah', true), firebase.database().ref('games/' + c).remove().then(() => 'ALLOWED (bad)', () => 'denied (good)')]);
  }, code);
  console.log('student attempts [state, others live, feud as other, take claimed, rename other, greet as non-Dovid, delete game]:', tries.join(' | '));
  await T.waitForTimeout(600); await shot('teacher', '02-teacher-lobby');
  for (const [k] of kids) await people[k].evaluate(() => { const G = window.__game; G.auto = true; G.testHelp = true; });
  await people.nate.evaluate(() => { window.__game.holdHelp = true; });
  await T.click('#host-start'); await T.waitForTimeout(1500);
  let gotHelpShot = false, gotMidShot = false, it = 0; const t0 = Date.now();
  while (Date.now() - t0 < 1000 * 1500) {
    it++;
    for (const [k] of kids) await people[k].evaluate(() => window.__game.sim(2)).catch((e) => errs[k].push('sim ' + e.message));
    if (!gotHelpShot && await people.nate.evaluate(() => !document.getElementById('helpcard').hidden)) {
      await people.tzvi.waitForTimeout(400); await shot('tzvi', '03-asker-waiting'); await shot('nate', '04-helper-card'); gotHelpShot = true;
      await people.nate.evaluate(() => { window.__game.holdHelp = false; });
      for (let j = 0; j < 4; j++) { await people.nate.evaluate(() => window.__game.sim(0.5)); await people.tzvi.evaluate(() => window.__game.sim(0.1)); }
      await people.tzvi.waitForTimeout(500); await shot('tzvi', '05-asker-got-answer');
    }
    const st = {}; for (const [k] of kids) st[k] = await people[k].evaluate(() => { const G = window.__game; return { mode: G.mode, m: G.mission ? G.mission.id : '-', s: G.stepIdx, txt: document.getElementById('obj-text').textContent.slice(0, 60), av: Object.keys(MP.avatars).length }; });
    if (it % 10 === 1) console.log('[' + Math.round((Date.now() - t0) / 1000) + 's]', JSON.stringify(st));
    if (!gotMidShot && st.tzvi.m === 'after' && st.nate.m === 'after') { await T.waitForTimeout(800); await shot('teacher', '06-teacher-dashboard'); await people.tzvi.waitForTimeout(300); await shot('tzvi', '07-classmates-at-givon'); await shot('eli', '08-dovid-greeting'); gotMidShot = true; }
    if (Object.values(errs).some((e) => e.length)) break;
    if (kids.every(([k]) => st[k].mode === 'results')) { console.log('ALL STUDENTS REACHED RESULTS after', Math.round((Date.now() - t0) / 1000), 's'); break; }
    if (kids.some(([k]) => st[k].mode === 'cine') && !people._fin) { people._fin = 1; await people.tzvi.waitForTimeout(300); await shot('tzvi', '09-finale'); }
  }
  for (let j = 0; j < 30; j++) { if (await T.evaluate(() => window.__game.mode === 'results')) break; await T.evaluate(() => { if (Cine.active) Cine.skip(); }); await T.waitForTimeout(500); }
  await T.waitForTimeout(500); await shot('teacher', '10-teacher-results'); await shot('eli', '11-student-results');
  const dump = await T.evaluate(() => window.__fakeDump());
  const g = dump.value.games[code];
  console.log('state', g && g.state, 'feuds', JSON.stringify(g && g.feuds), 'greet', JSON.stringify(g && g.greet));
  console.log('players', JSON.stringify(g && g.players));
  console.log('missed', JSON.stringify(g && g.missed));
  console.log('denied writes/reads during the run:', JSON.stringify(dump.denied));
  console.log('page errors:', JSON.stringify(errs, null, 1));
  // teacher ends the game: everything is deleted
  console.log('teacher before End:', await T.evaluate(() => [window.__game.mode, MP.role, MP.code, MP.game.state, MP.on].join(' ')));
  await T.click('text=Back to the dashboard'); await T.click('#host-end'); await T.click('#host-end'); await T.waitForTimeout(1500);
  console.log('teacher after End:', await T.evaluate(() => [window.__game.mode, MP.on, MP.err, document.getElementById('toast').textContent].join(' | ')));
  const after = await O.evaluate(() => window.__fakeDump().then((d) => JSON.stringify(d.value)));
  console.log('database after End:', after);
  await browser.close(); hub.kill(); web.close();
})().catch((e) => { console.error('RUN FAILED', e); hub.kill(); web.close(); process.exit(1); });
