// Builds the single-file index.html from src/*.js (no dependencies).
//   node build.js
const fs = require('fs');
const path = require('path');
const order = ['core', 'renderer', 'fonts', 'sprite', 'data', 'world', 'buildings', 'podspace', 'shops', 'street', 'people', 'vehicles', 'main', 'tv'];
const src = order.map((n) => `// ---- ${n}.js ----\n` + fs.readFileSync(path.join(__dirname, 'src', n + '.js'), 'utf8')).join('\n');
const tpl = fs.readFileSync(path.join(__dirname, 'src', 'index.template.html'), 'utf8');
// the build stamp lets the Android app tell a newer page from an older one
const build = Date.now();
const out = tpl.replace('/*__SCRIPTS__*/', () => src).replace(/__BUILD__/g, String(build));
fs.writeFileSync(path.join(__dirname, 'index.html'), out);
console.log('index.html', (out.length / 1024).toFixed(1) + ' KB', 'build', build);
