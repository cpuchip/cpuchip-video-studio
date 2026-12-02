// Drive index.html in headless Chromium (SwiftShader WebGL on the CPU, or a GPU with SCENE3D_GL) and write frames [f0, f1) as raw RGBA, bottom row
// first, to stdout, for an ffmpeg outside the container.
//
// usage (in the Playwright image, repo at /repo): node engine/render.mjs <data.json> <f0> <f1> [fps]
//   data.json: {timeline, beats, shots} (tools/scene3d.py writes it)
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const [, , dataPath, f0s, f1s, fpsS = '24'] = process.argv;
const f0 = +f0s, f1 = +f1s, fps = +fpsS;
const root = path.dirname(new URL(import.meta.url).pathname);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
const srv = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise(r => srv.on('listening', r));

// SCENE3D_GL picks the WebGL backend (tools/scene3d.py --gl): swiftshader (CPU, the default), or a GPU path for a
// container started with the card (egl, vulkan, gl). The renderer it got is printed once, so a GPU run that fell
// back to software says so instead of passing quietly.
const GL = {
  swiftshader: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  egl: ['--use-gl=angle', '--use-angle=gl-egl'],
  gl: ['--use-gl=angle', '--use-angle=gl'],
  vulkan: ['--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan'],
}[process.env.SCENE3D_GL || 'swiftshader'];
if (!GL) { console.error(`SCENE3D_GL=${process.env.SCENE3D_GL}: swiftshader, egl, gl or vulkan`); process.exit(2); }
const browser = await chromium.launch({ args: [...GL, '--ignore-gpu-blocklist'] });
// SCENE3D_SCALE: the frame is 1280x720 times this (3 = 3840x2160); the scenes still lay out in 1280x720. At 4K a frame
// takes ~1.7 s per worker on an RTX 3090, nearly all of it the 33 MB leaving the page (the scene and its passes
// 24 ms, readPixels 39 ms; the card ~3% busy): workers, not the GPU, are the lever. A POST of the bytes to this
// server was slower (1.5 s for the POST alone, with or without ffmpeg behind it), so the base64 path stays.
const scale = Math.max(1, Math.round(+(process.env.SCENE3D_SCALE || 1)));
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: scale });
page.on('console', m => { if (!/GPU stall|will no longer repeat/.test(m.text())) console.error('page:', m.text()); });
page.on('pageerror', e => { console.error('page error:', e.message); process.exit(3); });
await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`);
await page.waitForFunction('window.ready === true', null, { timeout: 60000 });
if (process.env.SCENE3D_NANVIS) await page.evaluate(() => { globalThis.SCENE3D_NANVIS = 1; });   // engine.js: NaN pixels green
await page.evaluate(d => window.setup(d), JSON.parse(fs.readFileSync(dataPath, 'utf8')));
if (f0 === 0 || process.env.SCENE3D_GL) console.error('renderer:', await page.evaluate(() => {
  const g = document.createElement('canvas').getContext('webgl2'), x = g && g.getExtension('WEBGL_debug_renderer_info');
  return g ? (x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)) : 'no webgl2';
}));

const t0 = Date.now();
for (let k = f0; k < f1; k++) {
  const b64 = await page.evaluate(t => window.frame(t), k / fps);
  if (!process.stdout.write(Buffer.from(b64, 'base64'))) await new Promise(r => process.stdout.once('drain', r));
}
console.error(`frames ${f0}-${f1}: ${((Date.now() - t0) / Math.max(1, f1 - f0)).toFixed(0)} ms/frame`);
await browser.close(); srv.close();
