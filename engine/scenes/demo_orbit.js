// The demo scene: a planet, a moon on a circular orbit, a ring of light on each beat, and a title card.
// Everything is computed from u (seconds since the shot began) and t (song seconds): no state between frames.
// Shot params (videos/demo/shots3d.yaml): title (the card's words), period (the moon's orbit in seconds),
// color (the planet's glow, a CSS color), cam (a starting camera angle in degrees).
import { starDome, glowSprite, textPlane } from '../engine.js';

export function make({ THREE, rand, ease, shot, music }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02030a);
  const camera = new THREE.PerspectiveCamera(45, 1280 / 720, 0.1, 2000);
  scene.add(starDome(rand(7), 5000, 900));

  const glow = new THREE.Color(shot.color || '#5fd3c8');
  const planet = new THREE.Mesh(new THREE.SphereGeometry(3, 64, 48),
    new THREE.MeshStandardMaterial({ color: 0x23304a, emissive: glow, emissiveIntensity: 0.12, roughness: 0.8 }));
  scene.add(planet);
  const halo = glowSprite(glow, 9); halo.material.opacity = 0.35; scene.add(halo);

  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.6, 32, 24),
    new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.9 }));
  scene.add(moon);
  const orbit = new THREE.Mesh(new THREE.TorusGeometry(7, 0.02, 8, 160),
    new THREE.MeshBasicMaterial({ color: 0x8a90b0, transparent: true, opacity: 0.35 }));
  orbit.rotation.x = Math.PI / 2; scene.add(orbit);

  // the beat ring: one torus that grows and fades after each kick
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 120),
    new THREE.MeshBasicMaterial({ color: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  ring.rotation.x = Math.PI / 2; scene.add(ring);

  scene.add(new THREE.AmbientLight(0x404660, 0.6));
  const sun = new THREE.DirectionalLight(0xfff2dd, 2.2); sun.position.set(30, 10, 20); scene.add(sun);

  const card = shot.title ? textPlane(shot.title, 1.1, { size: 64, color: '#e8e4dc' }) : null;
  if (card) { card.position.set(0, 6.2, 0); scene.add(card); }

  const period = shot.period || 8, a0 = ((shot.cam || 20) * Math.PI) / 180;
  return {
    scene, camera,
    update(u, { t, fx }) {
      const th = (2 * Math.PI * u) / period;
      moon.position.set(7 * Math.cos(th), 0, 7 * Math.sin(th));
      planet.rotation.y = u * 0.15;
      const since = t - music.lastKick(t), grow = Math.min(1, since / 0.8);
      ring.scale.setScalar(3.2 + grow * 5); ring.material.opacity = (1 - grow) * 0.6;
      const ang = a0 + u * 0.12;
      camera.position.set(18 * Math.cos(ang), 6 + 1.5 * Math.sin(u * 0.2), 18 * Math.sin(ang));
      camera.lookAt(0, 0.5, 0);
      if (card) { card.quaternion.copy(camera.quaternion); card.material.opacity = ease(u / 1.2); }
      fx.bloom = 0.6 + music.pulse(t) * 0.3;
    },
  };
}
