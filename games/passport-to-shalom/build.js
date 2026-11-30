// Builds index.html from source/. Run: node build.js
// index.html is the whole game: one-computer play, plus the class game when firebase-config.js is filled in.
// firebase-config.js and database.rules.json are never touched by the build.
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, 'source');
const js = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort().map((f) => '/* ---- ' + f + ' ---- */\n' + fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const css = fs.readFileSync(path.join(dir, 'style.css'), 'utf8'), body = fs.readFileSync(path.join(dir, 'body.html'), 'utf8'), head = fs.readFileSync(path.join(dir, 'head.html'), 'utf8');
const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
const page = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n' + head.trim() +
  '\n<style>:root{padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}\n' + css + '\n</style>\n</head>\n<body>\n' + body.trim() +
  '\n<script src="' + THREE_URL + '"></script>\n<script src="' + FB + 'firebase-app-compat.js"></script>\n<script src="' + FB + 'firebase-auth-compat.js"></script>\n<script src="' + FB + 'firebase-database-compat.js"></script>\n<script src="firebase-config.js"></script>\n<script>\n' +
  js.replace(/<\/script/g, '<\\/script') + '\n</script>\n</body>\n</html>\n';
fs.writeFileSync(path.join(__dirname, 'index.html'), page);
console.log('built index.html', (page.length / 1024).toFixed(0) + ' KB');
