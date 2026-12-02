// TWO GUESSES (script: "Goodricke has two guesses."). 1783: nobody has seen anything but a dot that dims, so both models
// are guesses and are drawn as wire globes (with a soft glow inside, never a lit surface). The dot of Algol, in front of
// the Milky Way, opens into two models side by side. Left, guess one: a large body circles the star and crosses in front
// of it; as the narrator says "like a moth around a porch light" that comparison is drawn small beside it, the lamp's
// glow dipping as the moth crosses, on the model's own clock. Right, guess two: a star with a dark patch, turning.
// Both run on ONE clock, so both winks come at the same moment, and under each its own light graph draws itself: a short
// sharp dip on the left, a long slow one on the right (the difference Pickering argues from in the next beat). On
// "Which one would you pick?" the two models pulse in turn (left, right, left), where sounds.yaml puts the sparkle.
// The sizes are the kit's PICKERING ones (nothing was measured in 1783: they only make the drawing); the orbit is seen
// from TILT degrees above its edge so that it reads as a circle, and guess one's graph is computed for that same tilt.
import * as THREE from 'three';
import { Sky, screen, glow } from './starkit.js';
import { PICKERING, body, spotted, orbitRing, light, spotLight } from './algolkit.js';
import { FULL_MAG } from './algolfilm.js';
import { curtain, ramp, ease, clamp01, lineAt, lineEnd, graph, title, type, tag, yearCard, GOLD, INK, SERIF } from './skyhud.js';

const D = 22, S = 2.33, TILT = 5 * Math.PI / 180, STAR = 0xffd27a, BALL = 0x9fc4ff;
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4();
function faceTo(group, camera) {   // the group's +z at the camera (the Earth's side), its +x along the camera's right
  _z.copy(camera.position).sub(group.position).normalize();
  _y.set(0, 1, 0).applyQuaternion(camera.quaternion); _x.crossVectors(_y, _z).normalize(); _y.crossVectors(_z, _x);
  group.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
const lift = b => { b.children.find(c => c.isLineSegments).scale.setScalar(1.008); return b; };   // the wire just clear of the surface under it

// The comparison: a porch lamp and a moth circling it. th is the model's own angle (0 = the moth in front), lit 0..1 how
// much of the lamp's glow gets past the moth. A drawing of the idea, not of anything measured.
function porch(g, X, Y, a, th, lit, u) {
  if (a <= 0.003) return;
  const cx = 0, cy = 0;
  const mx = cx + Math.sin(th) * 52, my = cy + 6 + Math.cos(th) * 13, front = Math.cos(th) > 0, k = 0.8 + 0.3 * (0.5 + 0.5 * Math.cos(th));
  const moth = () => {
    const flap = 0.35 + 0.65 * Math.abs(Math.sin(u * 23)), w = 13 * k;
    g.save(); g.translate(mx, my); g.fillStyle = '#cdb99a'; g.strokeStyle = 'rgba(20,14,8,0.9)'; g.lineWidth = 1;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, -1); g.lineTo(s * w * flap, -w * 0.85); g.lineTo(s * w * 1.05 * flap, w * 0.25); g.lineTo(0, 3); g.closePath(); g.fill(); g.stroke(); }
    g.fillStyle = '#5a4634'; g.beginPath(); g.ellipse(0, 0, 2.6 * k, 6.5 * k, 0, 0, 7); g.fill(); g.restore();
  };
  g.save(); g.globalAlpha = a; g.translate(X, Y); g.scale(1.45, 1.45);
  const gr = g.createRadialGradient(cx, cy, 4, cx, cy, 74); gr.addColorStop(0, `rgba(255,214,130,${0.62 * lit})`); gr.addColorStop(0.45, `rgba(255,170,70,${0.24 * lit})`); gr.addColorStop(1, 'rgba(255,150,50,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 74, 0, 7); g.fill();
  g.strokeStyle = g.fillStyle = '#d8c9a8'; g.lineWidth = 2.5; g.lineCap = 'round';      // the wall bracket the lamp hangs from
  g.beginPath(); g.moveTo(cx - 44, cy - 58); g.lineTo(cx - 44, cy + 34); g.moveTo(cx - 44, cy - 44); g.quadraticCurveTo(cx - 6, cy - 54, cx, cy - 30); g.stroke();
  if (!front) moth();
  g.fillStyle = '#3a2f22'; g.beginPath(); g.moveTo(cx - 15, cy - 20); g.lineTo(cx, cy - 31); g.lineTo(cx + 15, cy - 20); g.closePath(); g.fill();           // the lamp's cap
  g.fillStyle = `rgba(255,${Math.round(200 + 40 * lit)},${Math.round(120 + 70 * lit)},${0.5 + 0.5 * lit})`; g.beginPath(); g.moveTo(cx - 12, cy - 20); g.lineTo(cx + 12, cy - 20); g.lineTo(cx + 9, cy + 14); g.lineTo(cx - 9, cy + 14); g.closePath(); g.fill();
  g.strokeStyle = '#3a2f22'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#3a2f22'; g.fillRect(cx - 11, cy + 14, 22, 4);
  if (front) moth();
  g.restore();
  type(g, 'like a moth around a porch light', X, Y + 82, { font: `italic 15px ${SERIF}`, color: INK, a, align: 'center' });
}

export function make(ctx) {
  const len = ctx.shot.t1 - ctx.shot.t0;
  const scene = new THREE.Scene(), sky = new Sky({ limit: 7, hide: ['Algol'] });
  sky.u.uGround.value = 0; sky.u.uGain.value = 0.7; scene.add(sky.group);
  const mw = sky.milkyWay({ gain: 1.3 });
  const lamp = sky.lamp('Algol', { color: 0xeaf0ff });
  const camera = new THREE.PerspectiveCamera(20, ctx.W / ctx.H, 0.1, 9000); camera.up.set(0, 0, 1);   // north up
  const F = sky.eq('Algol').normalize(), R = new THREE.Vector3().crossVectors(F, camera.up).normalize(), U = new THREE.Vector3().crossVectors(R, F);
  const at = (x, y) => F.clone().multiplyScalar(D).addScaledVector(R, x).addScaledVector(U, y);
  const C0 = at(0, 0), C1 = at(-3.4, 0.2), C2 = at(3.4, 0.2);

  // guess one: the star, and a body on a circle round it (the star stays put: nobody has seen it move yet)
  const g1 = new THREE.Group(), in1 = new THREE.Group(); g1.position.copy(C1); g1.add(in1); in1.rotation.x = TILT; scene.add(g1);
  const A1 = lift(body(PICKERING.rA, STAR)), B1 = lift(body(PICKERING.rB, BALL)), ring1 = orbitRing(1, { color: BALL, opacity: 0 });
  in1.add(A1, B1, ring1);
  const M1 = { ...PICKERING, cosi: Math.sin(TILT) };
  // guess two: the same star with a dark patch, turning on an upright axis
  const g2 = new THREE.Group(), in2 = new THREE.Group(); g2.position.copy(C2); g2.add(in2); in2.rotation.x = TILT * 2; scene.add(g2);
  const A2 = lift(spotted(PICKERING.rA, STAR)); A2.userData.cap.scale.setScalar(1.012);
  const axis = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.42, 0), new THREE.Vector3(0, 0.42, 0)]),
    new THREE.LineBasicMaterial({ color: BALL, transparent: true, opacity: 0, depthWrite: false }));
  in2.add(A2, axis);
  const seed1 = glow(0xfff0d0), seed2 = glow(0xfff0d0); scene.add(seed1, seed2);

  const L = w => [lineAt(ctx, w), lineEnd(ctx, w)], frac = ([a, b], f) => a + f * (b - a);
  const lOne = L('Something big is circling'), lTwo = L('The star has a dark patch');
  const tG = lineAt(ctx, 'two guesses'), tOne = lOne[0], tTwo = lTwo[0], tPick = lineAt(ctx, 'Which one would you pick');
  // inside the long line: "Something big" (the body and its path), "…getting in the way" (the first wink), "Like a moth…"
  const tBig = frac(lOne, 0.13), T0 = frac(lOne, 0.62), tMoth = frac(lOne, 0.72), tMothOut = tPick - 0.7;
  // one clock for both: the first wink on "getting in the way", the third as the patch is named ("a dark patch"); the
  // second then falls on "porch light" and the fourth inside the question
  const P = (frac(lTwo, 0.55) - T0) / 2, phase = u => (u - T0) / P;
  const X0 = phase(tBig), X1 = phase(len), c1 = [], c2 = [];
  for (let i = 0; i <= 900; i++) { const x = X0 + (X1 - X0) * i / 900; c1.push([x, light(M1, x)]); c2.push([x, spotLight(x)]); }
  const beat = (u, t0) => Math.sin(Math.PI * clamp01((u - t0) / 0.42)) ** 2;      // one pulse, 0.42 s long

  return {
    scene, camera,
    update(u, { t, fx }) {
      // fly in toward the dot, then drift
      camera.fov = 19.4 + 22 * (1 - ease(u / (tOne - 0.3))); camera.updateProjectionMatrix();
      camera.position.set(0, 0, 0).addScaledVector(R, 0.2 * Math.sin(u * 0.21)).addScaledVector(U, 0.12 * Math.sin(u * 0.17 + 1)).addScaledVector(F, 0.05 * u);
      camera.lookAt(camera.position.clone().addScaledVector(F, 100)); camera.updateMatrixWorld(); sky.follow(camera, t);
      if (mw) mw.material.uniforms.uGain.value = 1.5 - 0.35 * ramp(u, tOne, tOne + 1.5);
      const ph = phase(u), th = ph * Math.PI * 2;
      // the dot, and the two it opens into
      lamp.userData.setMag(FULL_MAG, 1.4 * (1 - ramp(u, tG, tG + 0.9)));
      const k = ease((u - tG) / 1.6), a1 = ramp(u, tOne, tOne + 0.8), aB = ramp(u, tBig, tBig + 0.7), a2 = ramp(u, tTwo, tTwo + 0.8);
      const p1 = beat(u, tPick) + beat(u, tPick + 0.84), p2 = beat(u, tPick + 0.42);            // "Which one?": left, right, left
      seed1.position.copy(C0).lerp(C1, k); seed2.position.copy(C0).lerp(C2, k);
      seed1.scale.setScalar(0.42); seed2.scale.setScalar(0.42);
      seed1.material.opacity = ramp(u, tG, tG + 0.4) * (1 - a1); seed2.material.opacity = ramp(u, tG, tG + 0.4) * (1 - a2);
      // guess one
      g1.visible = a1 > 0.004; g1.scale.setScalar(S * (0.3 + 0.7 * a1) * (1 + 0.13 * p1)); faceTo(g1, camera);
      A1.userData.set({ wire: a1, solid: (0.2 + 0.08 * p1) * a1, dark: a1, halo: 1.5, t });
      B1.position.set(Math.sin(th), 0, Math.cos(th)); B1.userData.set({ wire: 0.9 * aB, solid: 0, dark: aB });
      ring1.material.opacity = (0.5 + 0.4 * p1) * aB;
      // guess two
      g2.visible = a2 > 0.004; g2.scale.setScalar(S * (0.3 + 0.7 * a2) * (1 + 0.13 * p2)); faceTo(g2, camera);
      A2.rotation.y = th; A2.userData.set({ wire: a2, solid: (0.2 + 0.08 * p2) * a2, dark: a2, halo: 1.5, t }); A2.userData.cap.material.opacity = a2;
      axis.material.opacity = 0.55 * a2;

      fx.hud = 0; fx.grain = 0.02; fx.bloom = 0.5 + 0.1 * Math.max(p1, p2); fx.aberr = 0.0004; fx.vignette = 0.34; fx.exposure = 1.08; fx.black = curtain(u, len);
      fx.overlay = (g) => {
        yearCard(g, '1783', 'John Goodricke', ramp(u, tG, tG + 0.6));
        tag(g, 'TWO GUESSES, DRAWN', ramp(u, tOne, tOne + 0.6));
        const s1 = screen(C1, camera), s2 = screen(C2, camera), yr = [0.3, 1.1], xr = [X0, X1];
        const col = (p, a, n, words, pulse) => {
          type(g, 'GUESS ' + n, p.x, p.y - 138 - 6 * pulse, { font: `bold ${30 + 5 * pulse}px ${SERIF}`, color: GOLD, a, align: 'center' });
          type(g, words, p.x, p.y - 108, { font: `italic 19px ${SERIF}`, color: INK, a, align: 'center' });
        };
        col(s1, a1, 1, '“a large body revolving round Algol”', p1);
        col(s2, a2, 2, 'a spotted part of the star, turned toward the Earth', p2);
        const rect = p => ({ x: Math.round(p.x) - 150, y: 456, w: 300, h: 156 }), labels = { title: 'THE LIGHT WE WOULD SEE', x: 'time' };
        graph(g, { rect: rect(s1), a: aB, xr, yr, labels, series: [{ pts: c1.filter(q => q[0] <= ph), color: GOLD, width: 2 }], cursor: { x: ph, y: light(M1, ph) } });
        const head = X0 + (ph - X0) * ease((u - tTwo) / 1.2);       // guess two's graph catches up with the clock, then rides it
        graph(g, { rect: rect(s2), a: a2, xr, yr, labels, series: [{ pts: c2.filter(q => q[0] <= head), color: GOLD, width: 2 }], cursor: { x: head, y: spotLight(head) } });
        porch(g, s1.x + 258, 512, ramp(u, tMoth, tMoth + 0.5, tMothOut, tMothOut + 0.4), th, clamp01((light(M1, ph) - 0.47) / 0.53) * 0.8 + 0.2, u);
        const q = ramp(u, tPick, tPick + 0.4);
        title(g, 'Which one', { a: q, y: 526, size: 42 }); title(g, 'would you pick?', { a: q, y: 574, size: 42 });
      };
    },
  };
}
