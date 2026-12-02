// THE TWIST (script: "And now it gets strange."). The film's surprise, line by line:
//   the two stars side by side; a balance under them, and the bright one sinks (heavy); the faint one swells on the
//   high pan (OLD) while the heavy one looks YOUNG; the stamp THAT IS BACKWARDS (it lands with the thump in
//   sounds.yaml, 0.15 s into the line); the name, THE ALGOL PARADOX; the twins, drawn under the beam: a child on the
//   heavy side, a stooped gray-haired one on the light side (the lighter one is the old one);
//   1955, Crawford: the balance goes, the pair is back on its orbit, and time runs backwards to LONG AGO, where the
//   faint star is the compact, heavy one; forwards again it swells until it touches the edge of its hold (the Roche
//   lobes fade in round both stars), and spills through the balance point where the two curves meet. The stream is
//   COMPUTED (rochekit: gravity and rotation only): it bends the way the pair turns and lands on the bright star.
//   The camera goes up over the orbit to show it, then eases down to a three-quarter view for the last line.
//
// The computed stream and the lobes are right only for the pair as it is NOW (separation 1, the kit's MODERN sizes,
// today's masses). So the forward run brings the two stars to today's places and sizes BEFORE the lobes appear, and the
// stream shows only after that; what the bright star gains on screen once it is fed is light, not size. Every parcel
// that was computed lands; nothing "lost" is drawn (the screen says in type that how much is lost is still asked).
//
// What is drawn and not known: the two stars' looks LONG AGO (sizes, colours, and how far each sat from the centre they
// circle: the heavier one nearer, so the two swap places on the way back to today) are this scene's drawing of the idea. No
// number is put on them, and while they show the tag says A MODEL OF THE IDEA, NOT A COMPUTED FLOW. The present-day sizes are the
// kit's MODERN ones. The model stands at Algol's own place in the real sky, north up.
import * as THREE from 'three';
import { Sky, screen } from './starkit.js';
import { MODERN, SHARE_A, SHARE_B, system, rocheStream, rocheLobes, light } from './algolkit.js';
import { curtain, ramp, ease, lineAt, lineEnd, graph, yearCard, facts, tag, type, title, label, CORNER, GOLD, ICE, INK, DIM, EMBER, RED, SERIF, SANS, MONO } from './skyhud.js';

const FOV = 15, STAR = 0xffd27a, XR = [-0.45, 1.15], YR = [0.2, 1.05];
// the balance, in separations of the two stars: beam half-length, pivot height, the pans' strings, drop and half-width
const LB = 1.25, PIVOT = 0.5, HANG = 0.9, SAG = 0.069, PAN = 0.4, TILT = 0.21;
// long ago (a drawing): the faint star compact, its partner the smaller of the two and the farther from the centre
const THEN = { sA: 0.62, kA: 0.55, kB: 0.6, colA: 0xffb870, colB: 0xe4ecff, heatA: 0.5, heatB: 1.0 };
const lerp = (a, b, k) => a + (b - a) * k;

// The twins (a comparison, drawn; not a finding): two friendly figures of one age. (x, y) is where the feet stand.
function child(g, x, y, a, u, hop) {      // the heavier one: round, bouncing, waving
  if (a <= 0.003) return;
  const wv = Math.sin(u * 7) * 6, k = 1.3 * (0.6 + 0.4 * a);
  g.save(); g.globalAlpha = a; g.translate(x, y - Math.abs(Math.sin(u * 5.2)) * (3 + 15 * hop)); g.scale(k, k);
  g.strokeStyle = g.fillStyle = GOLD; g.lineWidth = 3; g.lineCap = g.lineJoin = 'round'; g.shadowColor = 'rgba(0,0,0,0.9)'; g.shadowBlur = 6;
  g.beginPath(); g.ellipse(0, -46, 21, 23, 0, 0, 7); g.moveTo(17, -86); g.arc(0, -86, 17, 0, 7);
  g.moveTo(-9, -25); g.lineTo(-11, 0); g.moveTo(9, -25); g.lineTo(11, 0); g.moveTo(-19, -56); g.lineTo(-36, -76 - wv); g.moveTo(19, -56); g.lineTo(36, -76 + wv);
  g.moveTo(-4, -103); g.lineTo(-7, -111); g.moveTo(0, -103); g.lineTo(0, -113); g.moveTo(4, -103); g.lineTo(7, -111); g.stroke();
  g.beginPath(); g.arc(-6, -89, 2, 0, 7); g.arc(6, -89, 2, 0, 7); g.fill(); g.lineWidth = 2; g.beginPath(); g.arc(0, -84, 8, 0.3, Math.PI - 0.3); g.stroke(); g.restore();
}
function elder(g, x, y, a, u, glow) {     // the lighter one: thin, stooped over a stick, gray-haired
  if (a <= 0.003) return;
  const k = 1.3 * (0.6 + 0.4 * a);
  g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(0.035 * Math.sin(u * 1.7)); g.scale(k, k);
  g.strokeStyle = g.fillStyle = EMBER; g.lineWidth = 2.5; g.lineCap = g.lineJoin = 'round'; g.shadowColor = 'rgba(0,0,0,0.9)'; g.shadowBlur = 6;
  g.beginPath(); g.moveTo(6, -42); g.lineTo(-4, 0); g.moveTo(6, -42); g.lineTo(14, 0); g.moveTo(6, -42); g.quadraticCurveTo(24, -80, -8, -93);
  g.moveTo(2, -82); g.lineTo(-27, -56); g.moveTo(-28, -60); g.lineTo(-31, 0); g.moveTo(-28, -60); g.quadraticCurveTo(-27, -71, -18, -66);
  g.moveTo(-6, -105); g.arc(-20, -105, 14, 0, 7); g.stroke();
  g.beginPath(); g.arc(-26, -107, 1.8, 0, 7); g.fill(); g.lineWidth = 1.8; g.beginPath(); g.arc(-25, -101, 5, 0.3, 2.2); g.stroke();
  g.strokeStyle = '#e3e6ee'; g.lineWidth = 5 + 2 * glow; g.shadowColor = 'rgba(255,255,255,0.9)'; g.shadowBlur = 4 + 14 * glow;      // the gray hair
  g.beginPath(); g.arc(-20, -105, 15.5, -2.5, 0.7); g.stroke(); g.restore();
}

export function make(ctx) {
  const len = ctx.shot.t1 - ctx.shot.t0, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const scene = new THREE.Scene(), sky = new Sky({ limit: 7, hide: ['Algol'] });
  sky.u.uGround.value = 0; sky.u.uGain.value = 0.5;
  const v = sky.eq('Algol').normalize();   // Algol's place straight down -z, north up (as in algol_1910)
  sky.orient(90 - Math.asin(v.z) * 180 / Math.PI, Math.atan2(v.y, v.x) * 180 / Math.PI + 180);
  sky.milkyWay({ gain: 1.6 });
  const sys = system(MODERN, { colorA: STAR, colorB: 0xffa24a }), st = rocheStream(MODERN), lob = rocheLobes();
  sys.faceEarthTo(V(0, 0, 1)); sys.group.add(st.points, st.hot, lob.group);
  const qInv = sys.group.quaternion.clone().invert();
  // two places to label, in the frame that turns with the pair: the far side of the bright star's curve, and the point where the curves meet
  const la = lob.a.geometry.attributes.position, EDGE = [la.getX(110), la.getZ(110)], HOURS = Math.round(st.facts.hours), KMS = Math.round(st.facts.kms / 5) * 5;

  // the balance: thin bright bars in the plane of the screen (the stars hide what passes behind them)
  const mat = new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const rod = (x0, y0, x1, y1, w = 0.012) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
    m.scale.set(Math.hypot(x1 - x0, y1 - y0), w, 1); m.rotation.z = Math.atan2(y1 - y0, x1 - x0); return m;
  };
  const pan = () => {
    const p = new THREE.Group(), R = 1.2, arc = 2 * Math.asin(PAN / R), dish = new THREE.Mesh(new THREE.TorusGeometry(R, 0.008, 6, 32, arc), mat);
    dish.rotation.z = -Math.PI / 2 - arc / 2; dish.position.y = -HANG + R * Math.cos(arc / 2);
    p.add(rod(0, 0, -PAN, -HANG, 0.008), rod(0, 0, PAN, -HANG, 0.008), dish); return p;
  };
  const balance = new THREE.Group(), beam = new THREE.Group(), panL = pan(), panR = pan(), knob = new THREE.Mesh(new THREE.CircleGeometry(0.04, 24), mat);
  beam.position.set(0, PIVOT, 0); beam.add(rod(-LB, 0, LB, 0, 0.02)); knob.position.set(0, PIVOT, 0);
  balance.add(beam, panL, panR, knob, rod(0, PIVOT, 0, -0.96, 0.02), rod(-0.3, -0.96, 0.3, -0.96, 0.02));
  scene.add(sky.group, sys.group, balance);
  const camera = new THREE.PerspectiveCamera(FOV, ctx.W / ctx.H, 0.1, 9000);

  // the narrator's lines, and moments inside them (a share of the way through a line)
  const L = w => [lineAt(ctx, w), lineEnd(ctx, w)], at = (l, f) => l[0] + f * (l[1] - l[0]);
  const lH = L('bright star is heavy'), lO = L('swollen up and old'), lB = L('That is backwards'), lW = L('Imagine twins'), lC = L('Crawford cracks it');
  const lR = L('used to be the heavy one'), lG = L('It grew old first'), lF = L('poured away'), lE = L('feeding the other');
  const tH = lH[0], tTilt = at(lH, 0.3), tSwell = at(lO, 0.14), tOld = at(lO, 0.42), tYoung = at(lO, 0.84), tB = lB[0], tBorn = at(lB, 0.26);
  const tHit = tB + 0.15, tP = tBorn + 0.9, tW = lW[0], tGray = at(lW, 0.4), tKid = at(lW, 0.74);      // the thump (sounds.yaml); the title; the twins
  const tC = lC[0], tWho = at(lC, 0.55), tR = lR[0], tG = lG[0], tRe = tR + 0.72 * (tG - tR), tUp = at(lG, 0.36), tSpill = at(lG, 0.7), tF = lF[0], tCaught = at(lF, 0.5), tE = lE[0];   // tRe: the rewind is done
  // the turn of the orbit: still on the balance, forward from 1955, backward and fast in the rewind, forward again.
  // Summed once, here, into a table (a frame reads it; nothing is carried from frame to frame).
  const rate = u => 0.07 * ramp(u, tC + 0.8, tC + 2.4, tR - 0.3, tR) - 0.62 * ramp(u, tR - 0.1, tR + 0.25, tRe - 0.4, tRe) + 0.1 * ramp(u, tG - 0.2, tG + 0.8);
  const DT = 0.02, N = Math.ceil(len / DT) + 2, cum = new Float32Array(N); for (let i = 1; i < N; i++) cum[i] = cum[i - 1] + rate((i - 0.5) * DT) * DT;
  const phase = u => { const x = Math.max(0, Math.min(N - 1.001, u / DT)), i = Math.floor(x); return 0.25 + cum[i] + (cum[i + 1] - cum[i]) * (x - i); };
  const fine = []; for (let i = 0; i <= 1600; i++) { const x = XR[0] + (XR[1] - XR[0]) * i / 1600; fine.push([x, light(MODERN, x)]); }
  const cEmb = new THREE.Color(0xffa24a), cStar = new THREE.Color(STAR), cThenA = new THREE.Color(THEN.colA), cThenB = new THREE.Color(THEN.colB), colA = new THREE.Color(), colB = new THREE.Color();
  const oA = V(0, 0, 0), oB = V(0, 0, 0), pA = V(0, 0, 0), pB = V(0, 0, 0), w3 = V(0, 0, 0);

  return {
    scene, camera,
    update(u, { t, fx }) {
      const ph = phase(u), th = ph * Math.PI * 2, s = Math.sin(th), c = Math.cos(th);
      // where we are in the story
      const kBal = ramp(u, tH, tH + 1.0, tC + 0.5, tC + 2.6), aBal = ramp(u, tH + 0.1, tH + 0.9, tC + 0.2, tC + 1.5);
      const kClose = 1 - ramp(u, tH - 1.0, tH + 0.5), kOrb = ramp(u, tC + 0.5, tC + 3.4);
      const sw = ramp(u, tSwell, tSwell + 1.9);                         // the faint star swells on its pan
      const eRew = 1 - ramp(u, tR - 0.05, tRe);                               // 1 now, 0 long ago
      // Forward again, in this order: the pair comes to today's places and sizes (gNow); the faint star swells until it
      // fills its lobe (bNow), just before "And it spilled"; only then the computed stream (flow); and the bright star
      // brightens as it is fed (fed).
      const gNow = u < tG ? eRew : ramp(u, tG + 0.15, tUp - 0.25);
      const bNow = u < tG ? eRew : ramp(u, tG + 0.2, tSpill - 0.15);
      const fed = u < tG ? eRew : ramp(u, tSpill + 0.6, tE - 0.2);
      const aLob = ramp(u, tUp - 0.2, tUp + 0.6), flow = ramp(u, tSpill, tSpill + 1.2);
      const top = ramp(u, tUp, tF + 0.9, tE - 0.3, tE + 1.9);          // the camera's climb over the orbit, and back down
      const kA = lerp(THEN.kA, 1, gNow), kB = lerp(THEN.kB, 1, bNow) * (0.82 + 0.18 * sw), sA = lerp(THEN.sA, SHARE_A, gNow), sB = 1 - sA;

      // the camera: close on the pair, back for the balance, up over the orbit; for the stream it climbs until it looks
      // down on the curves, then comes round and eases down to a three-quarter view for the last line
      const x = Math.max(0, u - tF), az = 0.035 * Math.sin(u * 0.19) + 0.075 * x * x / (x + 1.5);
      const el = 0.012 * Math.sin(u * 0.23) + kOrb * (0.36 + 0.66 * top + 0.2 * ramp(u, tE - 0.3, tE + 1.9));
      const dist = 10.5 - 4.0 * kClose - 1.5 * kOrb + 2.0 * top;
      camera.position.set(dist * Math.sin(az) * Math.cos(el), dist * Math.sin(el), dist * Math.cos(az) * Math.cos(el));
      camera.lookAt(0, 0, 0); camera.translateX(0.315 * kClose + 0.27 * kOrb * (1 - top) + 0.1 * top); camera.translateY(0.06 * kOrb * (1 - top) - 0.04 * top); camera.updateMatrixWorld(); sky.follow(camera, t);

      // the balance: it tips as "heavy" is said, and settles
      const tau = u - tTilt, tilt = tau > 0 ? TILT * (1 - Math.exp(-2.6 * tau) * Math.cos(5.2 * tau)) : 0;
      const ex = LB * Math.cos(tilt), ey = LB * Math.sin(tilt);
      beam.rotation.z = tilt; panL.position.set(-ex, PIVOT - ey, 0); panR.position.set(ex, PIVOT + ey, 0);
      mat.opacity = 0.85 * aBal; balance.visible = aBal > 0.004;

      // the two stars: on their orbit, or resting in the pans
      sys.place(ph, t);
      oA.set(-sA * s, 0, -sA * c); oB.set(sB * s, 0, sB * c);
      pA.set(-ex, PIVOT - ey - HANG - SAG + MODERN.rA * kA, 0).applyQuaternion(qInv); pB.set(ex, PIVOT + ey - HANG - SAG + MODERN.rB * kB, 0).applyQuaternion(qInv);
      sys.A.position.lerpVectors(oA, pA, kBal); sys.B.position.lerpVectors(oB, pB, kBal);
      sys.A.scale.setScalar(kA); sys.B.scale.setScalar(kB);
      colA.copy(cThenA).lerp(cStar, gNow); colB.copy(cThenB).lerp(cEmb, ease(bNow * 1.6));
      sys.A.userData.set({ color: colA, solid: 1, heat: lerp(THEN.heatA, 1, 0.3 * gNow + 0.7 * fed), halo: 0.24 });
      sys.B.userData.set({ color: colB, solid: 1, heat: lerp(THEN.heatB, 0.13 + 0.04 * sw, ease(bNow * 1.3)), tear: u < tG ? 0.35 * sw * eRew : bNow * bNow, halo: lerp(0.3, 1.4, bNow) });
      const aRing = (0.14 + 0.3 * kOrb) * (1 - aBal);
      sys.ringA.scale.setScalar(sA / SHARE_A); sys.ringB.scale.setScalar(sB / SHARE_B); sys.ringA.material.opacity = aRing; sys.ringB.material.opacity = aRing; sys.ringB.material.color.copy(colB);
      // the edge of each star's hold, and the computed stream through the point where the two curves meet
      lob.update(ph, 0.9 * aLob); st.update(ph, t, flow);

      const thump = u - tHit;
      fx.hud = 0; fx.aberr = 0; fx.grain = 0.025; fx.bloom = 0.55; fx.vignette = 0.36; fx.exposure = 1.08; fx.black = curtain(u, len, 1.1, 0.35);
      fx.shake = [0, thump > 0 ? 0.0026 * Math.exp(-thump * 9) * Math.cos(thump * 50) : 0];
      fx.overlay = (g) => {
        const aIn = ramp(u, 0.2, 0.7), pxu = 360 / Math.tan(FOV * Math.PI / 360) / dist;
        const sa = screen(sys.A.getWorldPosition(V(0, 0, 0)), camera), sb = screen(sys.B.getWorldPosition(V(0, 0, 0)), camera);
        const comp = ramp(u, tSpill - 0.05, tSpill + 0.25);      // one tag goes before the next comes: they are different widths
        tag(g, 'A MODEL', aIn * (1 - ramp(u, tR - 0.35, tR - 0.1))); tag(g, 'A MODEL OF THE IDEA, NOT A COMPUTED FLOW', ramp(u, tR - 0.1, tR + 0.2, tSpill - 0.35, tSpill - 0.05));
        tag(g, 'A COMPUTED STREAM: GRAVITY AND ROTATION ONLY', comp);
        type(g, 'how much is caught and how much is lost is still asked', 1226, 102, { font: `italic 15px ${SERIF}`, a: 0.9 * ramp(u, tCaught, tCaught + 0.7), align: 'right' });
        // THE GRAPH rests in its corner: Algol's light today. Its cursor only while the pair is on its orbit as the Earth sees it.
        // (`no_graph`, the music videos: cpuchip, 2026-11-18, "the lower graph dims but didn't go away": it sat
        // still in the corner for the whole shot, 24 s; 1910's graph now leaves as the waltz begins and none comes back here)
        const aG = ctx.shot.no_graph ? 0 : aIn * (0.75 - 0.5 * ramp(u, tR - 0.1, tR + 0.5, tE - 0.4, tE + 0.6));
        graph(g, { a: aG, xr: XR, yr: YR, labels: { title: "ALGOL'S LIGHT", x: 'one whole turn, and a bit' }, series: [{ pts: fine, color: ICE, width: 1.6 }],
          cursor: u < tH - 0.3 ? { x: 0.25, y: 1 } : null });
        // old and young
        const aL = ramp(u, tH, tH + 0.5, tC - 0.2, tC + 0.5);
        label(g, { x: sb.x + MODERN.rB * kB * pxu + 6, y: sb.y }, 'OLD', { a: ramp(u, tOld, tOld + 0.5) * aL, color: EMBER, dx: 34, dy: -12, size: 24, font: SERIF });
        label(g, { x: sa.x - MODERN.rA * kA * pxu - 6, y: sa.y }, 'YOUNG', { a: ramp(u, tYoung, tYoung + 0.5) * aL, color: GOLD, dx: -34, dy: -12, size: 24, font: SERIF });
        label(g, { x: sb.x + MODERN.rB * kB * pxu + 6, y: sb.y }, 'THE HEAVY ONE', { a: ramp(u, tRe - 0.1, tRe + 0.3, tG + 0.7, tG + 1.3), color: INK, dx: 30, dy: -14, size: 19, font: SERIF });
        // the stamp
        const aSt = ramp(u, tHit - 0.14, tHit - 0.03, tW - 0.4, tW);
        if (aSt > 0.003) {      // it comes down out of the air and lands on the thump, then settles
          const k = thump < 0 ? 1 + 1.6 * Math.pow(-thump / 0.14, 1.5) : 1 - 0.05 * Math.exp(-thump * 9) * Math.sin(thump * 24), words = 'THAT IS BACKWARDS';
          g.save(); g.translate(640, 396); g.rotate(-0.05); g.scale(k, k); g.globalAlpha = aSt; g.font = `bold 38px ${SERIF}`;
          const w = g.measureText(words).width + 40;
          g.fillStyle = 'rgba(8,4,6,0.78)'; g.fillRect(-w / 2, -31, w, 62); g.strokeStyle = RED; g.lineWidth = 3; g.strokeRect(-w / 2, -31, w, 62); g.lineWidth = 1; g.strokeRect(-w / 2 + 6, -25, w - 12, 50);
          g.fillStyle = RED; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(words, 0, 2); g.restore();
          const aS = aSt * ramp(u, tBorn, tBorn + 0.6);
          g.save(); g.globalAlpha = aS * 0.7; g.fillStyle = 'rgb(6,5,9)'; g.fillRect(452, 449, 376, 30); g.restore();
          type(g, 'born together: the heaviest should age first', 640, 470, { font: `italic 20px ${SERIF}`, a: aS, align: 'center' });
        }
        title(g, 'THE ALGOL PARADOX', { a: ramp(u, tP, tP + 0.7, tC - 0.3, tC + 0.4), y: 116, size: 50, weight: 'normal' });
        // the twins, under the beam: the child on the heavy side, the gray-haired one on the light side
        const aTw = ramp(u, tW + 0.1, tW + 0.6, tC - 0.2, tC + 0.4), xk = 488, xe = 802, yf = 590;
        if (aTw > 0.003) {
          const aGr = ramp(u, tGray, tGray + 0.4), aKd = ramp(u, tKid, tKid + 0.4);
          child(g, xk, yf, aTw, u, ramp(u, tKid - 0.1, tKid + 0.2, tKid + 1.2, tKid + 1.7));
          elder(g, xe, yf, ramp(u, tW + 0.3, tW + 0.8, tC - 0.2, tC + 0.4), u, ramp(u, tGray, tGray + 0.3, tGray + 1.2, tGray + 1.8));
          g.save(); g.globalAlpha = aTw * 0.55; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath();      // a brace under the two: these are twins
          g.moveTo(xk, yf + 34); g.lineTo(xk, yf + 44); g.lineTo(596, yf + 44); g.moveTo(684, yf + 44); g.lineTo(xe - 8, yf + 44); g.lineTo(xe - 8, yf + 34); g.stroke(); g.restore();
          type(g, 'twins', 640, yf + 51, { font: `italic 24px ${SERIF}`, a: aTw, align: 'center' });
          type(g, 'the heavier one', xk, yf + 22, { font: `13px ${MONO}`, color: GOLD, a: aTw * aKd, align: 'center' });
          type(g, 'the lighter one', xe - 8, yf + 22, { font: `13px ${MONO}`, color: EMBER, a: aTw * aGr, align: 'center' });
        }
        // 1955
        yearCard(g, '1955', '', ramp(u, tC + 0.1, tC + 0.8));
        type(g, 'J. A. Crawford · Berkeley', 58, 128, { font: `20px ${SANS}`, a: 0.92 * ramp(u, tWho, tWho + 0.6) });
        const SRC = 'ApJ 121, 71 (1955); Marchant 2025', aSrc = ramp(u, tC + 0.3, tC + 1.0), aLand = ramp(u, tSpill + 1.0, tSpill + 1.6);
        facts(g, [`about ${HOURS} hours to cross`, `lands at about ${KMS} km/s`, '1967 · Kippenhahn and Weigert compute it'],
          { a: aSrc, as: [aLand, ramp(u, tSpill + 1.8, tSpill + 2.4), ramp(u, tE - 0.2, tE + 0.5)], source: SRC, bottom: 644 });
        g.font = `13px ${MONO}`;
        type(g, ' · stream: our computation', 58 + g.measureText(SRC).width, 644, { font: `13px ${MONO}`, color: DIM, a: 0.9 * aSrc * comp });
        type(g, "not modelled: gas pressure, the splash, the star's magnetic field", 58, 664, { font: `13px ${MONO}`, color: ICE, a: 0.85 * ramp(u, tSpill + 0.5, tSpill + 1.2) });
        // the edge of each star's hold, and the balance point where the two edges meet
        const spot = (X, Y) => screen(sys.group.localToWorld(st.place(ph, X, Y, 0, w3)), camera);
        const callout = (p, from, words, a) => {      // a tick leading away from `from`, and the words at its end: no side to flip as the pair turns
          if (a <= 0.003) return;
          const dx = p.x - from.x, dy = p.y - from.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
          g.save(); g.globalAlpha = a * 0.75; g.strokeStyle = ICE; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x + ux * 5, p.y + uy * 5); g.lineTo(p.x + ux * 30, p.y + uy * 30); g.stroke(); g.restore();
          type(g, words, p.x + ux * 42 + ux * 0.5 * 7.6 * words.length * Math.abs(ux), p.y + uy * 44, { font: `16px ${SANS}`, color: ICE, a, align: 'center', base: 'middle' });
        };
        const o0 = screen(sys.group.position, camera), pL = spot(st.facts.l1, 0);
        callout(spot(EDGE[0], EDGE[1]), o0, "the edge of each star's hold", ramp(u, tUp + 0.3, tUp + 0.9, tF + 0.4, tF + 1.2));
        callout(pL, spot(st.facts.l1, 0.3), 'the balance point', ramp(u, tSpill - 0.5, tSpill, tF + 1.0, tF + 1.8));      // on the side the stream does not take
        // time: a rule from LONG AGO to NOW, a dot that runs back along it and forward again
        const aT = ramp(u, tR - 0.15, tR + 0.2, tSpill + 0.4, tSpill + 1.2);
        if (aT > 0.003) {
          const x0 = 400, x1 = 760, y = 128, dot = x0 + (x1 - x0) * (u < tG ? eRew : bNow);
          const aRw = ramp(u, tR - 0.15, tR + 0.1, tRe - 0.25, tRe + 0.05), aAgo = ramp(u, tRe - 0.2, tRe + 0.2, tG + 0.8, tG + 1.5);
          g.save(); g.globalAlpha = aT * 0.6; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.moveTo(x0, y - 6); g.lineTo(x0, y + 6); g.moveTo(x1, y - 6); g.lineTo(x1, y + 6); g.stroke();
          g.globalAlpha = aT; g.fillStyle = GOLD; g.beginPath(); g.arc(dot, y, 6, 0, 7); g.fill();
          g.globalAlpha = aT * aRw * (0.65 + 0.35 * Math.sin(u * 16)); g.fillStyle = ICE;      // two arrowheads pointing back
          for (const ax of [512, 532]) { g.beginPath(); g.moveTo(ax + 16, 78); g.lineTo(ax, 88); g.lineTo(ax + 16, 98); g.closePath(); g.fill(); }
          g.restore();
          type(g, 'REWIND', 562, 96, { font: `bold 22px ${MONO}`, color: ICE, a: aT * aRw });
          type(g, 'LONG AGO', (x0 + x1) / 2, 98, { font: `bold 30px ${SERIF}`, color: GOLD, a: aT * aAgo, align: 'center' });
          type(g, 'long ago', x0, y + 24, { font: `13px ${MONO}`, color: DIM, a: aT, align: 'center' });
          type(g, 'now', x1, y + 24, { font: `13px ${MONO}`, color: DIM, a: aT, align: 'center' });
        }
      };
    },
  };
}
