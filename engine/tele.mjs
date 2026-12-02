// Telemetry: drive tele.html in headless Chromium, no WebGL needed, and write one JSON line a frame for frames
// [f0, f1) to stdout. tools/scene3d.py tele runs it; tools/telecheck.py reads it.
//
// usage (in the Playwright image): node engine/tele.mjs <scene root> <data.json> <f0> <f1> [fps]
//   scene root: the engine directory whose scenes, engine and caption layer are measured (this one, or an old
//   commit's checkout, for a positive control); the harness (this file's directory) is served at /h/.
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const [, , rootArg, dataPath, f0s, f1s, fpsS = '24'] = process.argv;
const f0 = +f0s, f1 = +f1s, fps = +fpsS;
const here = path.dirname(new URL(import.meta.url).pathname), root = path.resolve(rootArg);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
                '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const [base, rel] = u.startsWith('/h/') ? [here, u.slice(3)] : [root, u];
  const f = path.join(base, rel);
  if (!f.startsWith(base) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise(r => srv.on('listening', r));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('console', m => { if (!/GPU stall|will no longer repeat|WebGL/.test(m.text())) console.error('page:', m.text()); });
page.on('pageerror', e => { console.error('page error:', e.message); process.exit(3); });
await page.goto(`http://127.0.0.1:${srv.address().port}/h/tele.html`);
await page.waitForFunction('window.ready === true', null, { timeout: 60000 });
await page.evaluate(d => window.setup(d), JSON.parse(fs.readFileSync(dataPath, 'utf8')));
const t0 = Date.now();
for (let k = f0; k < f1; k++) {
  const line = await page.evaluate(t => window.tele(t), k / fps);
  if (!process.stdout.write(line + '\n')) await new Promise(r => process.stdout.once('drain', r));
}
console.error(`tele frames ${f0}-${f1}: ${((Date.now() - t0) / Math.max(1, f1 - f0)).toFixed(1)} ms/frame`);
await browser.close(); srv.close();
