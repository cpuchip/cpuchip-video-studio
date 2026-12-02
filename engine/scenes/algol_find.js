// FIND IT (script: "First, find it." / "On a November evening, look northeast, below and to the right of the W of
// Cassiopeia. There. That one."). Someone showing you, quickly. We start where the opening stopped, with the ring gone:
// it is one star among thousands again. The camera steps sideways round the two figures and looks up, until one frame
// holds the Milky Way, the W high in it, and the figures on the hill. The W draws as it is named; a dotted line leads the
// eye down and to the right, Perseus drawing behind it; on "There." the ring lands on Algol and the camera goes to it;
// on "That one." it pulses, and the child's arm (the camera has moved until it lines up) points straight at it.
// Round 1's note stands: no hand at arm's length is drawn (a hand on the sky is a number of degrees; the script gives none).
import * as THREE from 'three';
import { screen } from './starkit.js';
import { ground, aim, at, PERSEUS, CASSIOPEIA, FULL_MAG, ALGOL_AZ } from './algolfilm.js';
import { curtain, ramp, ease, clamp01, lineAt, lineEnd, label, type, GOLD, INK, ICE, DIM, MONO, SANS } from './skyhud.js';

export function make(ctx) {
  const len = ctx.shot.t1 - ctx.shot.t0;
  const { scene, sky, lamp, ring, ground: land } = ground({ limit: 6.3 });
  sky.milkyWay({ gain: 1.7 });
  const camera = new THREE.PerspectiveCamera(51, ctx.W / ctx.H, 0.1, 9000);
  const cas = sky.lines(CASSIOPEIA, { opacity: 0.9 }), per = sky.lines(PERSEUS, { opacity: 0.85 });
  const nCas = CASSIOPEIA.length * 24, nPer = PERSEUS.length * 24;      // vertices: 12 chords a pair (starkit.lines)
  // the long line, and where its words fall in it: shares of the line, measured from the pauses in the real voice
  const s = lineAt(ctx, 'On a November evening'), d = lineEnd(ctx, 'On a November evening') - s;
  const tEve = s + 0.02 * d, tNE = s + 0.205 * d, tW = s + 0.52 * d, tThere = s + 0.765 * d, tThat = s + 0.865 * d, tLead = tW + 0.85;
  // three looks, [azimuth, altitude, field of view, metres stepped to the side]: where the opening stopped; the whole
  // way to it in one frame; Algol over the two figures, from where the child's arm lines up with it
  const A = [65.8, 21.5, 51, 0], M = [50, 34, 74, 5.6], F = [52, 25.5, 62, 5.6];
  const fa = (ALGOL_AZ - 4) * Math.PI / 180, SIDE = new THREE.Vector3(Math.cos(fa), 0, Math.sin(fa));   // across the figures (ground()'s figAz)
  const HAND = new THREE.Vector3(0.359, 1.213, 0);                      // the tip of the child's raised arm, in the child's own frame (starkit.hill)
  const bump = x => (x > 0 && x < 1 ? Math.sin(Math.PI * x) : 0);
  return {
    scene, camera,
    update(u, { t, fx }) {
      const k1 = ease((u - 0.3) / (tW - 0.9 - 0.3)), k2 = ease((u - (tThere - 0.15)) / 1.6), drift = u / len;
      const v = i => A[i] + (M[i] - A[i]) * k1 + (F[i] - M[i]) * k2;
      camera.fov = v(2) - 1.5 * drift; camera.updateProjectionMatrix();
      aim(camera, new THREE.Vector3(0, 1.25, 0).addScaledVector(SIDE, v(3)), v(0), v(1));
      sky.follow(camera, t);
      const land_ = ease((u - tThere) / 0.35), pulse = bump((u - tThat) / 0.7) + 0.5 * bump((u - tThat - 0.7) / 0.6);
      lamp.userData.setMag(FULL_MAG, 1.25 + 1.3 * pulse);
      cas.geometry.setDrawRange(0, 2 * Math.floor(nCas / 2 * ease((u - tW) / 0.8)));
      per.geometry.setDrawRange(0, 2 * Math.floor(nPer / 2 * ease((u - tLead - 0.1) / (tThere + 0.3 - tLead))));
      ring.material.opacity = 0.95 * land_ * (u < tThere ? 0 : 1);
      ring.scale.setScalar((1.6 - 0.5 * k2) * (1 + 4 * (1 - land_)) * (1 + 0.45 * pulse));   // it comes in from wide and lands
      fx.hud = 0; fx.aberr = 0; fx.grain = 0.025; fx.bloom = 0.8 + 0.25 * pulse; fx.vignette = 0.36; fx.exposure = 1.08; fx.black = curtain(u, len);
      fx.overlay = (g) => {
        const edge = q => ramp(q.x, 30, 110, 1170, 1250) * ramp(q.y, 4, 40, 680, 716);   // a mark leaves with its star
        const pc = at(sky, camera, 'Gam Cas'), pe = at(sky, camera, 'Eps Cas'), pp = at(sky, camera, 'Gam Per'), pa = at(sky, camera, 'Algol');
        const dash = (p0, p1, f, a, color, short = 22) => {             // a dotted line from p0 toward p1, drawn as far as f, stopping short of p1
          const L = Math.hypot(p1.x - p0.x, p1.y - p0.y), q = Math.max(0, (L - short) / L) * f; if (a <= 0.003 || q <= 0) return;
          const x = p0.x + (p1.x - p0.x) * q, y = p0.y + (p1.y - p0.y) * q, th = Math.atan2(p1.y - p0.y, p1.x - p0.x);
          g.save(); g.globalAlpha = clamp01(a); g.strokeStyle = g.fillStyle = color; g.lineWidth = 2; g.setLineDash([2, 8]); g.lineCap = 'round';
          g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(x, y); g.stroke(); g.setLineDash([]);
          g.beginPath(); g.moveTo(x + 9 * Math.cos(th), y + 9 * Math.sin(th)); g.lineTo(x + 6 * Math.cos(th + 2.5), y + 6 * Math.sin(th + 2.5)); g.lineTo(x + 6 * Math.cos(th - 2.5), y + 6 * Math.sin(th - 2.5)); g.fill(); g.restore();
        };
        // the horizon's letters, as "look northeast" is said
        [[0, 'N'], [45, 'NE'], [90, 'E']].forEach(([az, name]) => {
          const a = az * Math.PI / 180, q = screen(new THREE.Vector3(Math.sin(a), 0.075, -Math.cos(a)).multiplyScalar(900).add(camera.position), camera);
          const al = ramp(u, tNE, tNE + 0.5) * ramp(q.x, 20, 70, 1210, 1260) * (name === 'NE' ? 1 : 0.55); if (!q.front) return;
          type(g, name, q.x, q.y, { font: `bold ${name === 'NE' ? 17 : 14}px ${MONO}`, color: name === 'NE' ? GOLD : DIM, a: al, align: 'center', base: 'middle' });
        });
        label(g, pc, 'CASSIOPEIA', { a: ramp(u, tW + 0.2, tW + 0.7) * edge(pc), color: ICE, dx: -26, dy: -8, size: 18 });
        // the eye is led: from the foot of the W, down and to the right
        dash(pe, pa, ease((u - tLead) / (tThere - 0.1 - tLead)), ramp(u, tLead, tLead + 0.2, tThat + 0.4, tThat + 1.0) * edge(pe), INK, 46);
        label(g, pp, 'PERSEUS', { a: ramp(u, tLead + 0.5, tLead + 1.0) * edge(pp), color: ICE, dx: -30, dy: -26, size: 18 });
        label(g, pa, 'ALGOL', { a: ramp(u, tThere + 0.15, tThere + 0.5), color: GOLD, dx: 30, dy: -24, size: 22 });
        // "That one.": a ring of light goes out from it, and a line runs up the child's arm to it
        const ping = (u - tThat) / 0.8;
        if (ping > 0 && ping < 1) { g.save(); g.globalAlpha = 0.8 * (1 - ping); g.strokeStyle = GOLD; g.lineWidth = 2.5; g.beginPath(); g.arc(pa.x, pa.y, 24 + 90 * ease(ping), 0, 7); g.stroke(); g.restore(); }
        land.userData.small.updateWorldMatrix(true, false);
        dash(screen(land.userData.small.localToWorld(HAND.clone()), camera), pa, ease((u - tThat) / 0.45), ramp(u, tThat, tThat + 0.15), GOLD, 30);
        // bottom left, on the dark of the hill, as the words are said: the evening, then the way we are facing
        const f = `17px ${MONO}`, one = 'A November evening'; g.font = f; const w = g.measureText(one).width;
        type(g, one, 58, 692, { font: f, color: INK, a: ramp(u, tEve, tEve + 0.5) });
        type(g, ', looking northeast', 58 + w, 692, { font: f, color: INK, a: ramp(u, tNE, tNE + 0.5) });
      };
    },
  };
}
