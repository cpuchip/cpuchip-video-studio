// The scene registry: a shot names one of these (videos/<slug>/shots3d.yaml). Each module exports
// make(ctx) -> {scene, camera, update(u, {t, music, fx, shot}), dispose?}; see docs/ENGINE.md and engine.js for THE RULE.
import * as starkit from './starkit.js';
import * as algolfilm from './algolfilm.js';
import * as demo_orbit from './demo_orbit.js';

export default { demo_orbit };

// The sky film's scenes are imported one at a time after the star field is in: a scene that fails to load becomes a
// card that says so (and why) instead of breaking every other scene.
const SKY_SCENES = ['algol_open', 'algol_find', 'algol_1669', 'algol_1782', 'algol_guesses', 'algol_1880', 'algol_1889', 'algol_1910',
  'algol_twist', 'algol_2012', 'algol_home', 'sky_credits'];
async function skyScenes() {
  const reg = (await import('./index.js')).default;
  for (const n of SKY_SCENES) {
    try { reg[n] = await import(`./${n}.js`); }
    catch (e) { console.error(`scene ${n} failed to load: ${e.message}`); reg[n] = (await import('./skystub.js')).failed(n, e.message); }
  }
}
// loaders awaited before the first frame: the star catalog and the film's pictures, then the sky scenes
export const preloads = [starkit.preload, algolfilm.preload, skyScenes];
