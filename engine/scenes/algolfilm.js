// Film 1 ("Why does that star wink?"): what its scenes share. One place and moment on the ground, the figures of the
// constellations it draws (our own choice of lines between catalogued stars), the stars each beat lights, and the
// ground scene itself. The words and the beats are videos/sky01-algol/script.md; every scene is a shot in
// videos/sky01-algol/shots3d.yaml.
import * as THREE from 'three';
import { Sky, nightDome, hill, lstDeg, screen } from './starkit.js';
import { MODERN, PERIOD_H, light, magOf } from './algolkit.js';

// the hill: New York's latitude, 15 November 2026, 7 in the evening there (2026-11-16 00:00 UTC), the thread's own
// night at an earlier hour, with Algol 41 degrees up in the east-northeast (checked against astropy: alt 41.1, az 66.5)
export const SITE = { lat: 40.71, lon: -74.01, utc: Date.parse('2026-11-16T00:00:00Z') };
export const ALGOL_AZ = 66.8, ALGOL_ALT = 41.3;

export const PERSEUS = [['Eta Per', 'Gam Per'], ['Gam Per', 'Alp Per'], ['Alp Per', 'Del Per'], ['Del Per', 'Eps Per'], ['Eps Per', 'Xi Per'], ['Xi Per', 'Zet Per'],
  ['Alp Per', 'Kap Per'], ['Kap Per', 'Bet Per'], ['Bet Per', 'Rho Per']];
export const CASSIOPEIA = [['Bet Cas', 'Alp Cas'], ['Alp Cas', 'Gam Cas'], ['Gam Cas', 'Del Cas'], ['Del Cas', 'Eps Cas']];
// the nine stars Goodricke judged Algol against (the thread's algol-goodricke beat, `lights`), brightest first in his order
export const GOODRICKE = ['Mirfak', 'Almach', 'Schedar', 'Sheratan', 'Markab', 'Caph', 'Gam Cas', 'Eps Per', 'Bet Tri'];
export const FULL_MAG = 2.1, MIN_MAG = 3.4;   // Algol's range: the thread's "second to about the fourth magnitude"; 2.1 and 3.4 are the modern figures' round numbers

// the ground scene: night air, the star sphere turned for SITE, the hill and its two figures. Algol is taken out of the
// field and given back as a lamp the scene sets (so it can wink): returns { scene, sky, lamp, ring, ground }.
export function ground({ limit = 6.5, figAz = ALGOL_AZ - 4, ring = true } = {}) {
  const scene = new THREE.Scene(), sky = new Sky({ limit, hide: ['Algol'] });
  sky.orient(SITE.lat, lstDeg(SITE.utc, SITE.lon));
  const g = hill({ az: figAz });
  scene.add(nightDome({}), sky.group, g);
  const lamp = sky.lamp('Algol', { color: 0xeaf0ff }), rg = ring ? sky.ring('Algol', { deg: 2.6 }) : null;
  return { scene, sky, lamp, ring: rg, ground: g };
}

// point a camera standing at `pos` toward an azimuth and altitude (degrees)
export function aim(camera, pos, az, alt) {
  const a = az * Math.PI / 180, h = alt * Math.PI / 180;
  camera.position.copy(pos);
  camera.lookAt(pos.x + Math.sin(a) * Math.cos(h) * 100, pos.y + Math.sin(h) * 100, pos.z - Math.cos(a) * Math.cos(h) * 100);
  camera.updateMatrixWorld();
}
export const at = (sky, camera, name) => screen(sky.world(name), camera);

// ---- the film's real pictures (assets/algol/, each with its terms in assets/algol/credits.json) -------------------
// preload() runs before any scene is built; picture(file) -> { im, c } with c the credits row, or undefined if the file
// is not there (a scene must cope: `photo()` draws nothing without an image).
const IMG = {};
export async function preload() {
  let list = [];
  try { list = await fetch('./assets/algol/credits.json').then(r => r.ok ? r.json() : []); } catch (e) { return; }
  await Promise.all(list.map(c => new Promise(res => {
    const im = new Image(); im.onload = () => { IMG[c.file] = { im, c }; res(); }; im.onerror = () => { console.error('picture missing: ' + c.file); res(); };
    im.src = './assets/algol/' + c.file;
  })));
}
export const picture = file => IMG[file];
export const pictures = () => Object.keys(IMG);

// ---- the music videos: Algol's wink on the song's words (cpuchip 2026-11-14: "it doesnt look like algol is winking at
// the beginning or ending scenes") ---------------------------------------------------------------------------------
// `winks` (a shot param, references to the song's words, resolved by tools/scene3d.py to `winks_t` in song seconds):
// the moments of deepest light. winkLight gives the light at shot time u from the real light curve (MODERN), sped up so
// that the deep part of each wink lasts about a second and the whole dip about two and a half.
export function winksAt(ctx) { return (ctx.shot.winks_t || []).map(t => t - ctx.shot.t0); }
export function winkLight(ws, u, rate = 3.0) {   // 3 h of the light curve a second: the deep part ~1.4 s (4.2 read as too quick: the frame check, 2026-11-14)
  let f = 1;
  for (const w of ws) { const h = (u - w) * rate; if (Math.abs(h) < PERIOD_H * 0.25) f = Math.min(f, light(MODERN, h / PERIOD_H)); }
  return f;
}
// The lamp lit as the eye sees it: setMag sizes the glow gently; the opacity carries the light, so that at the bottom of a
// wink Algol looks like the fainter stars round it (about a third of its light, Algol's real range). The power is there
// because the glow and the bloom flatten a dim on screen: with opacity = light the core measured only 30 to 40 percent
// down at the bottom (a frame tracker on the render, 2026-11-14), which reads as nothing at video size.
export function lampLight(lamp, f, gain = 1) { lamp.userData.setMag(magOf(f, FULL_MAG), gain); lamp.material.opacity *= Math.max(0.08, Math.pow(f, 1.7)); }
// a gold ring going out from the star as each wink begins, so the eye is on the star when it happens
export function pings(g, p, ws, u, { lead = 0.55, r0 = 20, r1 = 80, dur = 1.1, a = 0.7 } = {}) {
  for (const w of ws) {
    const k = (u - (w - lead)) / dur; if (k <= 0 || k >= 1) continue;
    g.save(); g.globalAlpha = a * (1 - k) * (1 - k); g.strokeStyle = '#ffd27a'; g.lineWidth = 2.2;
    g.beginPath(); g.arc(p.x, p.y, r0 + (r1 - r0) * (1 - (1 - k) * (1 - k)), 0, 7); g.stroke(); g.restore();
  }
}
