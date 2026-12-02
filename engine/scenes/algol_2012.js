// 2012 (script: "In all that time, nobody had actually seen it. To your eye, Algol is one dot."). The payoff: the picture
// becomes sharp. One plain point of light where Algol is, among the real stars and the Milky Way photograph; a real
// photograph of a CHARA dome while four drawn domes link into one eye; the point sharpens in steps (a blur, coarse
// pixels, finer pixels) and the model arrives with the sparkle sound: both stars as solid bodies, turning; then the
// camera pulls far back, to scale, to the third star on its wide orbit, the pair marked so it can be found. The camera
// starts on the line from Algol to the Earth, so the first eclipse on screen is the dip on the graph; then it rises.
import * as THREE from 'three';
import { Sky, glow, screen } from './starkit.js';
import { MODERN, system, body, orbitRing, light, places, rocheStream, rocheLobes } from './algolkit.js';
import { picture } from './algolfilm.js';
import { curtain, ramp, ease, lineAt, lineEnd, yearCard, facts, tag, graph, label, type, photo, filmstrip, GOLD, ICE, EMBER, INK, DIM, SANS, SERIF, MONO, W, H } from './skyhud.js';

// the third star, as Wikipedia gives Baron et al. 2012: its orbit against the inner pair's (seconds of arc), its
// period against theirs (days), its radius in Suns over the pair's separation in Suns' radii (algolkit's 13.66)
const OUTER = 0.09343 / 0.00215, TURNS = 680.168 / 2.867, R_C = 1.73 / 13.66;
// The third star's orbit, from the orbit table Wikipedia gives for Baron et al. 2012 (our fact-checker):
// e 0.227, omega 310.02 deg, i 83.66 deg; the inner pair i 98.70 deg; nodes 43.43 and 132.66 deg. The angle between the two
// planes is then 90.2 deg (our arithmetic: cos = cos i1 cos i2 + sin i1 sin i2 cos(node difference)). Drawn here: an ellipse
// of that shape with the pair at its focus, in a plane 90.2 deg from the pair's and 83.66 deg from the plane of the sky.
// Which of the two mirror-image arrangements is the real one the table does not settle for us: the orientation within those
// angles is our reconstruction, and the screen says so. (Which node is which, the real images settle: the pair's is the
// 43.43 deg one, see NODE; built from it, this orbit's node falls at 134 deg on the sky, against the table's 132.66.)
const ECC = 0.227, OMEGA = 310.02 * Math.PI / 180, COS_MUT = Math.cos(90.2 * Math.PI / 180), COS_I2 = Math.cos(83.66 * Math.PI / 180);
function kepler(M) { let E = M; for (let k = 0; k < 6; k++) E -= (E - ECC * Math.sin(E) - M) / (1 - ECC * Math.cos(E)); return 2 * Math.atan2(Math.sqrt(1 + ECC) * Math.sin(E / 2), Math.sqrt(1 - ECC) * Math.cos(E / 2)); }
const onOuter = (nu, v) => { const r = OUTER * (1 - ECC * ECC) / (1 + ECC * Math.cos(nu)); return v.set(Math.sin(nu) * r, 0, Math.cos(nu) * r); };
const PER = 13, FAST = 13.7, SPIN_UP = 2.6;   // seconds a turn of the pair up close; turns a second added in the far view
// The real images play IN STEP with the model: each frame's orbital phase, read off the frames (tools/chara_phases.py:
// the partner's offset along the line of nodes; the file says only that they are "sorted according to orbital phase",
// and we take its first frame's crossing as the primary eclipse). Before 2026-11-18 they ran at 9 frames a second, a
// whole orbit in 6 s against the model's 13, so the real pair and the model were never at the same place (cpuchip on
// "the actual image of the two passing and the graph/simulation seems to not be synced").
const CHARA_PHASE = [0.027, 0.038, 0.041, 0.049, 0.082, 0.083, 0.095, 0.102, 0.109, 0.113, 0.117, 0.126, 0.131, 0.150, 0.180, 0.250, 0.303,
  0.317, 0.323, 0.328, 0.334, 0.348, 0.348, 0.353, 0.357, 0.372, 0.381, 0.392, 0.404, 0.415, 0.425, 0.456, 0.485, 0.513, 0.541, 0.557, 0.565,
  0.571, 0.603, 0.619, 0.635, 0.650, 0.698, 0.718, 0.786, 0.826, 0.832, 0.838, 0.845, 0.851, 0.857, 0.863, 0.871, 0.876, 0.884];
const realFrame = phase => {   // the frame nearest the model's phase (phases 0.89 to 1.02 have no frame: B jumps there, as the file says)
  const p = phase - Math.floor(phase); let best = 0, bd = 9;
  CHARA_PHASE.forEach((q, i) => { const d = Math.min(Math.abs(p - q), 1 - Math.abs(p - q)); if (d < bd) { bd = d; best = i; } });
  return best;
};
// The pair's line of nodes on the sky, as the real images show it (their partner's farthest points lie at 39 and 218 deg
// from north, through east): the inner pair's node in the orbit table Wikipedia gives for Baron et al. 2012. The model
// is turned to lie along it, and to go round the way the real pair does (clockwise as we see it), so the two can be
// compared side by side. Before 2026-11-18 its orbit lay level and went round the other way.
const NODE = 43.43 * Math.PI / 180;
const COL = { A: [191, 212, 255], B: [255, 138, 48], C: '#fff1dc' };

// a small observatory dome, drawn
function dome(g, x, y, a, lit) {
  if (a <= 0.003) return;
  g.save(); g.globalAlpha = a; g.strokeStyle = ICE; g.fillStyle = 'rgba(8,14,28,0.9)'; g.lineWidth = 1.6;
  g.beginPath(); g.rect(x - 13, y - 9, 26, 9); g.fill(); g.stroke();
  g.beginPath(); g.arc(x, y - 9, 12, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(x + 3, y - 10); g.lineTo(x + 6, y - 20); g.stroke();
  if (lit > 0.003) { g.globalAlpha = a * lit; g.fillStyle = ICE; g.beginPath(); g.arc(x + 5, y - 17, 2.6, 0, 7); g.fill(); }
  g.restore();
}
// two lines of type beside a point: the name, and the measured numbers in mono
function star(g, p, name, nums, { a = 1, color = INK, left = false, right = false } = {}) {   // p: the point on the star's edge the tick starts from
  if (a <= 0.003) return;
  if (right) {   // beside the star on its right: the partner goes up-left of the big star after the eclipse, and type above it ran into the year card
    g.save(); g.globalAlpha = a * 0.6; g.strokeStyle = color; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x + 4, p.y); g.lineTo(p.x + 14, p.y); g.stroke(); g.restore();
    type(g, name, p.x + 22, p.y - 4, { font: `italic 20px ${SERIF}`, color, a, align: 'left' });
    type(g, nums, p.x + 22, p.y + 18, { font: `15px ${MONO}`, color: ICE, a, align: 'left' });
    return;
  }
  const dx = left ? -1 : 0, dy = left ? 0 : -1;
  g.save(); g.globalAlpha = a * 0.6; g.strokeStyle = color; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x + dx * 4, p.y + dy * 4); g.lineTo(p.x + dx * 14, p.y + dy * 14); g.stroke(); g.restore();
  const x = p.x + dx * 22, align = left ? 'right' : 'center';
  type(g, name, x, p.y + (left ? -4 : -48), { font: `italic 20px ${SERIF}`, color, a, align });
  type(g, nums, x, p.y + (left ? 18 : -24), { font: `15px ${MONO}`, color: ICE, a, align });
}

export function make(ctx) {
  const len = ctx.shot.t1 - ctx.shot.t0;
  const scene = new THREE.Scene(), sky = new Sky({ limit: 7, hide: ['Algol'] });
  sky.u.uGround.value = 0; sky.u.uGain.value = 0.5; sky.u.uTwinkle.value = 0.05; scene.add(sky.group);
  const mw = sky.milkyWay({ gain: 1.3 }), dome1 = picture('chara_dome.jpg'), real = picture('algol_chara_movie_sheet.jpg');
  const camera = new THREE.PerspectiveCamera(40, ctx.W / ctx.H, 0.05, 9000);
  // the frame of the shot: E from Algol toward the Earth, N celestial north across the line of sight, R to the right
  const E = sky.eq('Algol').normalize().negate(), N = new THREE.Vector3(0, 0, 1).addScaledVector(E, -E.z).normalize(), R = new THREE.Vector3().crossVectors(N, E);
  const sys = system(MODERN, { colorB: 0xff8a30 });
  // the pair's own Earth direction is laid on E (what faceEarthTo does), from the side of the orbit's plane that makes
  // it go round clockwise on the sky (cos i keeps its sign here: algolkit drops it); then it is turned about the line of
  // sight until the partner, a quarter turn after the primary eclipse, is at the node's position angle (NODE)
  const EARTH_SYS = new THREE.Vector3(0, -MODERN.cosi, MODERN.sini);
  sys.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(R, N, E))
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.atan2(-MODERN.cosi, MODERN.sini)));
  const paOf = ph => { const q = places(ph), d = q.B.sub(q.A).applyQuaternion(sys.group.quaternion); return Math.atan2(-d.dot(R), d.dot(N)); };
  sys.group.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(E, NODE - paOf(0.25)));
  // the stream between the two, computed (rochekit: gravity and rotation only), and the edge of each star's hold
  const st = rocheStream(MODERN), lob = rocheLobes({ opacity: 0.28 }); sys.group.add(st.points, st.hot, lob.group);
  const outer = new THREE.Group(), ringC = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xfff1dc, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })), C = body(R_C, 0xfff1dc), glowC = glow(0xfff1dc), glowP = glow(0xdfe8ff), dot = glow(0xeaf0ff);
  { // the outer plane's normal n2 in the pair's own frame: n2.y = cos(90.2 deg) against the pair's normal (y), n2 . earth = cos i2
    const earth = EARTH_SYS, nz = (COS_I2 - COS_MUT * earth.y) / earth.z;
    const n2 = new THREE.Vector3(Math.sqrt(1 - COS_MUT * COS_MUT - nz * nz), COS_MUT, nz);
    const node = new THREE.Vector3().crossVectors(earth, n2).normalize(), m = new THREE.Vector3().crossVectors(n2, node);
    const peri = node.multiplyScalar(Math.cos(OMEGA)).add(m.multiplyScalar(Math.sin(OMEGA))).normalize();   // closest approach, in the plane
    outer.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(n2, peri), n2, peri));
    const pts = [], v = new THREE.Vector3(); for (let i = 0; i < 240; i++) { onOuter(i / 240 * Math.PI * 2, v); pts.push(v.x, v.y, v.z); }
    ringC.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  }
  outer.add(ringC, C, glowC); sys.group.add(outer, glowP); scene.add(sys.group, dot);
  ringC.frustumCulled = false;

  const tDot = lineAt(ctx, 'To your eye'), eDot = lineEnd(ctx, 'To your eye'), tEye = tDot + 0.58 * (eDot - tDot);   // "To your eye, Algol is one dot": the line's second sentence
  const tLink = lineAt(ctx, 'link four telescopes'), tWatch = lineAt(ctx, 'go round'), tBig = lineAt(ctx, 'There is the big star'), eBig = lineEnd(ctx, 'There is the big star');
  const tThird = lineAt(ctx, 'a third star'), eThird = lineEnd(ctx, 'a third star');
  const s3 = tWatch + 0.4, s2b = s3 - 0.75, s2 = s3 - 1.5, s1 = s3 - 2.7;   // the model arrives with the sparkle (sounds.yaml: 0.4 s into the line); before it a blur, coarse pixels, finer ones
  // the faint star crosses the bright one, seen from the Earth. `slip_at` (the music videos, cpuchip, 2026-11-18:
  // "the real images should sync with lyrics and animation"): it starts across on that word ("slips") and is in the
  // middle of it 0.07 of a turn later, so the model, the real images and the graph's dip are all on "slips across"
  const SUNG = ctx.shot.slip_at_t !== undefined, tEcl = SUNG ? ctx.shot.slip_at_t - ctx.shot.t0 + 0.07 * PER : tWatch + 1.9;
  const tSwollen = tBig + 0.45 * (eBig - tBig), tC = tThird + 0.4 * (eThird - tThird);
  const step = (u, a) => ease((u - a) / 0.3);
  const phaseAt = u => { const x = Math.max(0, Math.min(1, (u - tThird) / SPIN_UP)); return (u - tEcl) / PER + FAST * (SPIN_UP * (x * x * x - x * x * x * x / 2) + Math.max(0, u - tThird - SPIN_UP)); };
  // the graph's window: one turn and a bit, from where its cursor is when it comes in (the music videos come in earlier
  // in the turn than the film does, and the cursor would wait off the graph)
  const GX0 = SUNG ? Math.min(-0.3, Math.floor((phaseAt(s2) - 0.04) * 20) / 20) : -0.3, GX = [GX0, GX0 + 1.05];
  const curve = []; for (let i = 0; i <= 400; i++) { const p = GX[0] + i / 400 * 1.05; curve.push([p, light(MODERN, p)]); }
  const SCOPES = [[-134, 6], [-48, 24], [54, -20], [136, 8]], SX = 696, SY = 612;
  const wA = new THREE.Vector3(), wB = new THREE.Vector3(), wC = new THREE.Vector3(), wT = new THREE.Vector3();

  return {
    scene, camera,
    update(u, { t, fx }) {
      const k1 = step(u, s1), k2 = step(u, s2), k2b = step(u, s2b), k3 = step(u, s3 - 0.2), pull = ease((u - tThird) / 2.5), kC = ease((pull - 0.6) / 0.25);   // the third star and its orbit show once the camera is outside them
      const phase = phaseAt(u);
      // the camera: a slow push toward the star, then up and a little round, then far back
      camera.fov = 52 - 14 * ease(u / s3); camera.updateProjectionMatrix();
      const tan = Math.tan(camera.fov * Math.PI / 360), rise = ease((u - tEcl - 0.4) / 2.6), el = (18 + 4 * pull) * Math.PI / 180 * rise, az = 0.34 * ease((u - tEcl - 0.4) / (len - tEcl));
      const D = Math.exp(Math.log(4.5 - 0.7 * ease(u / tThird)) * (1 - pull) + Math.log(168 + 2.5 * (u - tThird)) * pull);
      camera.position.copy(E).multiplyScalar(Math.cos(el) * Math.cos(az)).addScaledVector(R, Math.cos(el) * Math.sin(az)).addScaledVector(N, Math.sin(el)).multiplyScalar(D);
      camera.up.copy(N); camera.lookAt(N.clone().multiplyScalar(-(25 - 15 * pull) / 360 * D * tan)); camera.updateMatrixWorld();
      sky.follow(camera, t); sky.u.uGain.value = 0.8 - 0.25 * k3; if (mw) mw.material.uniforms.uGain.value = 1.9 - 0.7 * k3;
      const px = d => 2 * d * tan / H;   // world units a pixel covers, d away
      // the point of light, then the blur
      dot.scale.setScalar((26 + 124 * k1) * px(D)); dot.material.opacity = (1 - k2) * (1 - 0.45 * k1) * (0.85 + 0.15 * light(MODERN, phase));
      // the model
      sys.place(phase, t);
      st.update(phase, t, k3 * (1 - pull)); lob.update(phase, k3 * (1 - pull) * ramp(u, tBig, tBig + 1.0));
      sys.A.userData.set({ solid: k3, heat: 0.6, wire: 0, halo: 0.4 }); sys.B.userData.set({ solid: k3, heat: 0.3, wire: 0, tear: 1, halo: 0.3 });
      sys.ringA.material.opacity = k3 * (0.4 + 0.5 * pull); sys.ringB.material.opacity = k3 * (0.4 + 0.5 * pull);
      glowP.scale.setScalar(26 * px(D)); glowP.material.opacity = 0.8 * pull;
      // the third star: it turns once for the pair's 237
      // where it is on its own orbit is a drawing choice: half a turn on from periastron keeps it well out from the pair (240
      // to 400 px) through the far view, as the camera looks (with the pair turned to the real images' node, 0.9 put it
      // beside the pair, its name over "the pair")
      const ph3 = 0.5 + phase / TURNS, a3 = kepler(ph3 * Math.PI * 2);   // equal areas in equal times: slower when far out
      onOuter(a3, C.position); glowC.position.copy(C.position);
      C.userData.set({ solid: kC, heat: 0.9, wire: 0, t }); outer.visible = kC > 0.003;
      C.getWorldPosition(wC); glowC.scale.setScalar(22 * px(camera.position.distanceTo(wC))); glowC.material.opacity = 0.85 * kC;
      ringC.material.opacity = 0.75 * kC;
      fx.hud = 0; fx.aberr = 0; fx.grain = 0.025; fx.bloom = 0.6; fx.vignette = 0.36; fx.exposure = 1.08; fx.black = curtain(u, len);

      sys.A.getWorldPosition(wA); sys.B.getWorldPosition(wB);
      const pA = screen(wA, camera), pB = screen(wB, camera), pC = screen(wC, camera), p0 = screen(new THREE.Vector3(), camera), ppu = 1 / px(D);
      const pT = screen(outer.localToWorld(onOuter(2.6, wT)), camera);
      // where the third star has just been: a short tail, so its slow crawl reads
      const back = Math.min(0.075, Math.max(0, (phase - phaseAt(tThird)) / TURNS)), trail = [];
      for (let i = 0; i <= 16; i++) trail.push(screen(outer.localToWorld(onOuter(kepler((ph3 - back * i / 16) * Math.PI * 2), wT)), camera));
      fx.overlay = (g) => {
        const card = ramp(u, tLink, tLink + 0.6), eyeA = ramp(u, tEye, tEye + 0.5, s1 - 0.2, s1 + 0.3);
        if (eyeA > 0.003) {   // "To your eye, Algol is one dot": the dot, marked
          g.save(); g.globalAlpha = eyeA * (0.7 + 0.3 * Math.sin(u * 2.4)); g.strokeStyle = GOLD; g.lineWidth = 1.5; g.beginPath(); g.arc(p0.x, p0.y, 24 + 26 * (1 - ease((u - tEye) / 0.7)), 0, 7); g.stroke(); g.restore();
          label(g, { x: p0.x + 17, y: p0.y - 17 }, 'ALGOL', { a: eyeA, color: GOLD, dx: 22, dy: -18, size: 20 });
        }
        // THE REAL THING: the 55 images CHARA made of the pair, played as the film they are, beside the model built from them
        // (Dr Fabien Baron's own release, CC BY-SA 3.0; shown small and credited on cpuchip's word, 2026-11-13: credits.json)
        if (real) filmstrip(g, real.im, { x: 976, y: 122, w: 232, h: 232 }, { cols: 8, n: 55, fw: 340, fh: 340, frame: realFrame(phase), tilt: 0.012,
          a: ramp(u, s3 - 0.1, s3 + 0.5, tThird - 0.5, tThird + 0.1), label: 'REAL IMAGES, IN INFRARED · CHARA, 2006 TO 2010', credit: 'Dr Fabien Baron, Univ. of Michigan · CC BY-SA 3.0' });
        // `dome_left` (the music videos, cpuchip 2026-11-14: "move it to the left so both it and the animation play at the same
        // time"): the photograph sits on the left, under the year, and stays while the model and the real images play, until the
        // camera pulls back to the third star (whose orbit takes the left side)
        const DL = !!ctx.shot.dome_left, out0 = DL ? tThird - 0.6 : s3 - 0.7, out1 = DL ? tThird : s3 - 0.15;
        if (dome1) photo(g, dome1.im, DL ? { x: 60, y: 152, w: 262, h: 163 } : { x: 880, y: 148, w: 340, h: 212 }, { a: ramp(u, tLink, tLink + 0.6, out0, out1), push: (u - tLink) / (out1 - tLink), fx: 0.6, fy: 0.42, tilt: DL ? -0.012 : 0.012,
          from: DL ? 'left' : 'right', label: 'A PHOTOGRAPH · THE CHARA ARRAY, MOUNT WILSON', credit: dome1.c.credit_line });
        yearCard(g, '2012', 'Baron, Monnier and colleagues · CHARA', card);
        facts(g, ['published 2012 · observed 2006 to 2010', 'better than 0.5 mas', '55 phases of the orbit'], { bottom: 646,
          as: [ramp(u, tLink + 0.8, tLink + 1.4), ramp(u, s1, s1 + 0.5), ramp(u, s3 + 0.4, s3 + 0.9)], source: 'sizes and orbits: Baron et al. 2012, as Wikipedia gives them', a: ramp(u, tLink + 0.8, tLink + 1.4) });
        type(g, 'masses and temperatures: Kolbas et al. 2015', 58, 664, { font: `13px ${MONO}`, color: DIM, a: 0.9 * ramp(u, tBig, tBig + 0.5) });
        type(g, 'the stream of gas: our computation, gravity and rotation only', 58, 682, { font: `13px ${MONO}`, color: DIM, a: 0.9 * ramp(u, tBig + 0.8, tBig + 1.3) * (1 - pull) });
        tag(g, 'A MODEL FROM THE MEASURED MASSES, SIZES AND PERIODS · NOT A PHOTOGRAPH', ramp(u, s2, s2 + 0.5));
        // the four telescopes, the lines of light between them, and the one eye they make
        const ta = ramp(u, tLink, tLink + 0.3, tThird - 0.2, tThird + 0.6) * (1 - 0.5 * k3), joined = ease((u - tLink - 1.2) / (s1 - tLink - 1.4));
        if (ta > 0.003) {
          g.save(); g.strokeStyle = ICE; g.lineWidth = 1.4; let n = 0;
          for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++, n++) {
            const f = Math.max(0, Math.min(1, joined * 6 - n * 0.75)); if (!f) continue;
            const [ax, ay] = SCOPES[i], [bx, by] = SCOPES[j];
            g.globalAlpha = ta * 0.75; g.beginPath(); g.moveTo(SX + ax, SY + ay - 17); g.lineTo(SX + ax + (bx - ax) * f, SY + ay - 17 + (by - ay) * f); g.stroke();
          }
          g.globalAlpha = ta * k1 * 0.8; g.lineWidth = 1.6; g.beginPath(); g.ellipse(SX, SY - 10, 160, 44, 0, 0, 7); g.stroke();
          g.globalAlpha = ta * k1 * (1 - k3) * 0.22; g.beginPath(); g.moveTo(SX - 160, SY - 10); g.lineTo(p0.x, p0.y + 30); g.lineTo(SX + 160, SY - 10); g.stroke();
          g.restore();
          SCOPES.forEach(([x, y], i) => dome(g, SX + x, SY + y, ta * ramp(u, tLink + 0.25 * i, tLink + 0.25 * i + 0.3), joined));
          type(g, 'CHARA · four telescopes linked', SX, 678, { font: `15px ${SANS}`, color: ICE, a: ta * ramp(u, tLink + 1.5, tLink + 2.1), align: 'center' });
        }
        // the picture in coarse pixels, then finer: the same two discs, seen through bigger and bigger squares
        const pix = (cell, a) => {
          if (a <= 0.003) return;
          const nx = Math.ceil(340 / cell), ny = Math.ceil(120 / cell), s = cell * 0.62, rA = MODERN.rA * ppu, rB = MODERN.rB * ppu * 1.08, front = Math.cos(phase * Math.PI * 2) > 0;
          const soft = (d, r) => 1 - ease((d - r + s) / (2 * s));
          for (let i = -nx; i <= nx; i++) for (let j = -ny; j <= ny; j++) {
            const x = p0.x + i * cell, y = p0.y + j * cell, iA = soft(Math.hypot(x - pA.x, y - pA.y), rA), iB = soft(Math.hypot(x - pB.x, y - pB.y), rB);
            const wa = iA * (front ? 1 - iB : 1), wb = 0.8 * iB * (front ? 1 : 1 - iA), al = Math.min(1, wa + wb); if (al < 0.02) continue;
            g.globalAlpha = a * al; g.fillStyle = `rgb(${[0, 1, 2].map(c => Math.round((COL.A[c] * wa + COL.B[c] * wb) / (wa + wb))).join(',')})`;
            g.fillRect(x - cell / 2 + 0.5, y - cell / 2 + 0.5, cell - 1, cell - 1);
          }
        };
        g.save(); pix(34, k2 * (1 - k2b)); pix(15, k2b * (1 - k3)); g.restore();
        // the stars' names and numbers, up close; then a legend where the graph was
        const near = 1 - ease((u - tThird) / 0.8), rA = MODERN.rA * ppu, rB = MODERN.rB * ppu;
        star(g, { x: pA.x - rA, y: pA.y }, 'the big star', '3.39 Suns · 12,550 K', { a: near * ramp(u, tBig, tBig + 0.5), color: GOLD, left: true });
        star(g, { x: pB.x + rB, y: pB.y }, 'the swollen one', '0.770 Suns · 4,900 K', { a: near * ramp(u, tSwollen, tSwollen + 0.5), color: EMBER, right: true });
        if (kC > 0.003) {
          g.save(); g.strokeStyle = COL.C; g.lineWidth = 3; g.lineCap = 'round';
          for (let i = 0; i < 16; i++) { g.globalAlpha = kC * 0.75 * (1 - i / 16); g.beginPath(); g.moveTo(trail[i].x, trail[i].y); g.lineTo(trail[i + 1].x, trail[i + 1].y); g.stroke(); }
          g.restore();
        }
        const c3 = kC * ramp(u, tC, tC + 0.5), pa = ease((pull - 0.72) / 0.25);
        label(g, pC, 'a third star', { a: c3, color: INK, dx: 24, dy: -16, size: 22, font: SERIF });
        type(g, '1.58 Suns', pC.x + 24, pC.y + 9, { font: `15px ${MONO}`, color: ICE, a: c3 });
        if (pa > 0.003) {   // the inner pair, far too small to see turning from out here: marked so it can be found
          const b = 21 + 2.5 * Math.sin(u * 3.2), c = 8;
          g.save(); g.globalAlpha = pa; g.strokeStyle = GOLD; g.lineWidth = 1.8; g.beginPath();
          for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(p0.x + sx * b, p0.y + sy * (b - c)); g.lineTo(p0.x + sx * b, p0.y + sy * b); g.lineTo(p0.x + sx * (b - c), p0.y + sy * b); }
          g.stroke(); g.restore();
          type(g, 'the pair', p0.x, p0.y + b + 24, { font: `italic 20px ${SERIF}`, color: GOLD, a: pa, align: 'center' });
        }
        label(g, pT, 'orbit: Baron et al. 2012, as Wikipedia gives it · its facing here is our reconstruction', { a: ease((pull - 0.9) / 0.1), color: DIM, dx: 22, dy: -12, size: 14 });
        const lg = ramp(u, tThird + 0.8, tThird + 1.5), rows = [['rgb(191,212,255)', '3.39 Suns · 12,550 K', 1], ['rgb(255,138,48)', '0.770 Suns · 4,900 K', 1], [COL.C, '1.58 Suns', kC * ramp(u, tC, tC + 0.5)]];
        rows.forEach(([c, s, a], i) => {
          if (lg * a <= 0.003) return;
          g.save(); g.globalAlpha = lg * a; g.fillStyle = c; g.beginPath(); g.arc(1000, 585 + i * 28, 6, 0, 7); g.fill(); g.restore();
          type(g, s, 1018, 590 + i * 28, { font: `15px ${MONO}`, color: ICE, a: lg * a });
        });
        graph(g, { a: ramp(u, s2, s2 + 0.6, tThird, tThird + 0.8), xr: GX, yr: [0.2, 1.05], series: [{ pts: curve, color: INK, width: 2 }],
          cursor: { x: phase, y: light(MODERN, phase) }, labels: { title: "ALGOL'S LIGHT", x: 'one turn of the pair' } });
      };
    },
  };
}
