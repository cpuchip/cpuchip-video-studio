// The last card of a sky film: the real sky, turning slowly, and who and what the film rests on. The lines come from
// the shot (shots3d.yaml: `credits: [[head, text], ...]`), so each film states its own sources and nothing is retyped
// here. Type is small and plain: a sixteen-year-old can pause it and find every source.
import * as THREE from 'three';
import { Sky } from './starkit.js';
import { curtain, ramp, ease, type, SERIF, SANS, MONO, GOLD, INK, DIM } from './skyhud.js';

export function make(ctx) {
  // one page (`credits: [[head, text], ...]`) or several (`pages: [[[head, text], ...], ...]`), each page an equal share of the shot
  const len = ctx.shot.t1 - ctx.shot.t0, pages = ctx.shot.pages || [ctx.shot.credits || []], per = (len - 0.6) / pages.length;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, ctx.W / ctx.H, 0.1, 9000), sky = new Sky({ limit: 8.2 });
  sky.u.uGround.value = 0; sky.u.uGain.value = 0.55; scene.add(sky.group); const mw = sky.milkyWay({ gain: 0.9 });
  const to = sky.eq('Algol').normalize();
  return { scene, camera, update(u, { t, fx }) {
    const a = 0.25 + u * 0.006, side = new THREE.Vector3().crossVectors(to, new THREE.Vector3(0, 0, 1)).normalize();
    camera.position.set(0, 0, 0); camera.up.set(0, 0, 1);
    camera.lookAt(to.clone().multiplyScalar(Math.cos(a)).add(side.multiplyScalar(Math.sin(a)))); camera.updateMatrixWorld(); sky.follow(camera, t);
    fx.hud = 0; fx.aberr = 0; fx.grain = 0.02; fx.bloom = 0.6; fx.black = curtain(u, len, 0.8, 1.2);
    fx.overlay = (g) => {
      const A = ramp(u, 0.4, 1.0);
      type(g, ctx.shot.title || '', 640, 104, { font: `italic 34px ${SERIF}`, color: GOLD, a: A, align: 'center' });
      pages.forEach((rows, k) => {
        const p0 = 0.3 + k * per, pa = ramp(u, p0, p0 + 0.5, p0 + per - 0.45, p0 + per - 0.05) + (k === pages.length - 1 ? ease((u - (p0 + per - 0.45)) / 0.4) : 0);
        const y0 = 158, dy = Math.min(38, (668 - y0) / Math.max(1, rows.length));
        rows.forEach(([head, text], i) => {
          const ai = Math.min(1, pa) * ramp(u, p0 + i * 0.05, p0 + 0.4 + i * 0.05);
          type(g, head, 300, y0 + i * dy, { font: `bold 13px ${MONO}`, color: DIM, a: ai, align: 'right' });
          type(g, text, 322, y0 + i * dy, { font: `15px ${SANS}`, color: INK, a: ai });
        });
      });
    };
  } };
}
