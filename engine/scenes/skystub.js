// A card for a sky scene that is not built yet, or that failed to load: the real sky, the scene's name, and the reason.
import * as THREE from 'three';
import { Sky } from './starkit.js';
import { curtain, title, type, MONO, RED, DIM } from './skyhud.js';

function card(name, why, color) {
  return { make(ctx) {
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, ctx.W / ctx.H, 0.1, 9000), sky = new Sky({ limit: 6 });
    sky.u.uGround.value = 0; scene.add(sky.group); camera.position.set(0, 0, 0); camera.lookAt(0.3, 0.2, -1);
    const len = ctx.shot.t1 - ctx.shot.t0;
    return { scene, camera, update(u, { t, fx }) {
      camera.rotation.y = -0.2 + u * 0.004; camera.updateMatrixWorld(); sky.follow(camera, t);
      fx.hud = 0; fx.aberr = 0; fx.black = curtain(u, len);
      fx.overlay = (g) => { title(g, name, { y: 340, size: 44, color }); type(g, why, 640, 390, { font: `16px ${MONO}`, color: DIM, align: 'center' }); };
    } };
  } };
}
export const failed = (name, why) => card(name, 'FAILED TO LOAD: ' + String(why).slice(0, 110), RED);
export const todo = (name) => card(name, 'not built yet', '#eaf0ff');
