// 1889 (script: "Vogel and Scheiner photograph Algol's rainbow."). The shot opens where 1880 ended, flat and ruled, on the
// Earth's view of the dark ball and the star, with real things beside it: a postcard of the observatory at Potsdam and
// Vogel's portrait (no picture of Scheiner is in the set: he is named in type). A strip of rainbow with dark lines comes
// in over the model and colour returns. "Light spread into colors can show if a star is moving": the view lifts above
// the orbit and a wave of light runs under the strip. "A little like the pitch of a siren going past": a small van with
// a siren crosses the bottom of the frame past a listener, its rings of sound bunched ahead (drawn blue) and stretched
// behind (red). Then the star does the same with light: away from us before each wink (the wave stretches and reddens,
// the lines slide toward the red), back toward us after it (bunched, blue). The wink falls in the pause between the
// narrator's two sentences, and the cursor in THE GRAPH is in the dip at that moment. "Something is swinging it around.
// Guess one wins.": the point the star circles is marked, then the dark partner gets a firm edge and GUESS 1 a green tick.
// The strip is a DRAWING of a spectrum: its lines are not Algol's and carry no names, and the shift is exaggerated. Red
// and blue here are the colours of light, not the series' red for "wrong".
import * as THREE from 'three';
import { Sky, screen } from './starkit.js';
import { PICKERING, PERIOD_H, SHARE_A, SHARE_B, TABLE_1880, system, light, lineOfSight } from './algolkit.js';
import { picture } from './algolfilm.js';
import { curtain, ramp, ease, clamp01, lineAt, lineEnd, graph, facts, tag, type, yearCard, photo, GOLD, INK, ICE, GREEN, DIM, SANS, SERIF, MONO, W, H } from './skyhud.js';

const FOV = 16, DEG = Math.PI / 180, STAR = 0xffd27a, RB = PICKERING.rB, RAD = PICKERING.rA;
const LINES = [[0.16, 3], [0.29, 2], [0.47, 4], [0.63, 2], [0.81, 3]], SHIFT = 20, SX = 422, SY = 46, SW = 530, SH = 52;   // the drawn lines: place along the strip, width in px
const RAINBOW = [[0, '#5a3fd0'], [0.17, '#3d6bff'], [0.34, '#2fc4e6'], [0.5, '#48d06a'], [0.66, '#efe04a'], [0.82, '#ff9838'], [1, '#e2362c']];
const BLUE = [104, 156, 255], REDL = [255, 104, 80], WHITE = [234, 240, 255];
const mix = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * clamp01(k))).join(',')})`;

function spectrum(g, a, dx, v) {
  if (a <= 0.003) return;
  g.save(); g.globalAlpha = a;
  const gr = g.createLinearGradient(SX, 0, SX + SW, 0); RAINBOW.forEach(([s, c]) => gr.addColorStop(s, c));
  g.fillStyle = gr; g.fillRect(SX, SY, SW, SH);
  g.save(); g.beginPath(); g.rect(SX, SY, SW, SH); g.clip(); g.fillStyle = 'rgba(4,6,14,0.94)';
  for (const [f, w] of LINES) g.fillRect(SX + f * SW + dx - w / 2, SY, w, SH);
  g.restore();
  g.strokeStyle = 'rgba(190,210,255,0.55)'; g.lineWidth = 1; g.strokeRect(SX - 0.5, SY - 0.5, SW + 1, SH + 1);
  g.fillStyle = INK;   // where each line sits when the star is not moving along our line of sight
  for (const [f] of LINES) { g.fillRect(SX + f * SW - 0.5, SY - 9, 1, 6); g.fillRect(SX + f * SW - 0.5, SY + SH + 3, 1, 6); }
  const head = (x, s, k) => { g.globalAlpha = a * k; g.beginPath(); g.moveTo(x + 11 * s, SY + SH / 2); g.lineTo(x, SY + SH / 2 - 8); g.lineTo(x, SY + SH / 2 + 8); g.closePath(); g.fill(); };
  head(SX + SW + 9, 1, clamp01(v * 1.4)); head(SX - 9, -1, clamp01(-v * 1.4));     // which way the lines have slid
  g.globalAlpha = a; g.font = `bold 12px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const words = 'A DRAWING OF A SPECTRUM · SHIFT EXAGGERATED', tw = g.measureText(words).width + 20, cx = SX + SW / 2, cy = SY + SH + 27;
  g.strokeStyle = ICE; g.strokeRect(Math.round(cx - tw / 2) + 0.5, cy - 11.5, tw, 23); g.fillStyle = ICE; g.fillText(words, cx, cy + 1);
  g.restore();
}
// the light itself, as a wave under the strip: stretched and red when the star moves away, bunched and blue when it comes
function wave(g, a, v, u) {
  if (a <= 0.003) return;
  const lam = 30 * (1 + 0.6 * v), y0 = SY + SH + 62;
  g.save(); g.globalAlpha = a; g.strokeStyle = v > 0 ? mix(WHITE, REDL, v * 1.5) : mix(WHITE, BLUE, -v * 1.5); g.lineWidth = 2.2; g.lineJoin = 'round'; g.beginPath();
  for (let x = SX; x <= SX + SW; x += 3) { const y = y0 + 7 * Math.sin((x - SX) / lam * Math.PI * 2 - u * 5); x === SX ? g.moveTo(x, y) : g.lineTo(x, y); }
  g.stroke(); g.restore();
}
// The comparison: a van with a siren passes a listener. s is seconds since it set out, T the seconds it takes to cross.
// Its rings of sound are bunched ahead (blue) and stretched behind (red); the note over the listener drops as it passes.
function siren(g, a, s, T, u) {
  if (a <= 0.003) return;
  const x0 = 396, x1 = 860, road = 704, vv = (x1 - x0 - 60) / T, cc = vv / 0.55, xa = t => x0 + 30 + vv * t, X = xa(s), ly = road - 42, xl = 630;
  g.save(); g.globalAlpha = a; g.beginPath(); g.rect(x0 - 4, 588, x1 - x0 + 8, 130); g.clip();
  g.lineWidth = 1.7;
  for (let j = -9; j * 0.2 <= s; j++) {
    const r = cc * (s - j * 0.2), k = 1 - r / 320; if (k <= 0 || r < 6) continue;
    g.globalAlpha = a * k * 0.9;
    g.strokeStyle = mix(WHITE, BLUE, 1); g.beginPath(); g.arc(xa(j * 0.2), ly, r, -Math.PI / 2, Math.PI / 2); g.stroke();
    g.strokeStyle = mix(WHITE, REDL, 1); g.beginPath(); g.arc(xa(j * 0.2), ly, r, Math.PI / 2, Math.PI * 1.5); g.stroke();
  }
  g.globalAlpha = a; g.strokeStyle = 'rgba(234,240,255,0.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0, road); g.lineTo(x1, road); g.stroke();
  // the listener, and the note they hear
  g.strokeStyle = g.fillStyle = INK; g.lineWidth = 2.4; g.lineCap = 'round';
  g.beginPath(); g.arc(xl, road - 58, 6.5, 0, 7); g.fill();          // they stand behind the road: the head shows over the van as it passes
  g.beginPath(); g.moveTo(xl, road - 51); g.lineTo(xl, road - 26); g.lineTo(xl - 7, road - 6); g.moveTo(xl, road - 26); g.lineTo(xl + 7, road - 6); g.moveTo(xl - 10, road - 40); g.lineTo(xl + 10, road - 40); g.stroke();
  const low = 0.5 + 0.5 * Math.tanh((X - xl) / 26), ny = road - 96 + 20 * low, nx = xl + 18;
  g.strokeStyle = g.fillStyle = mix(BLUE, REDL, low); g.lineWidth = 2;
  g.beginPath(); g.ellipse(nx, ny, 5, 3.6, -0.4, 0, 7); g.fill(); g.beginPath(); g.moveTo(nx + 4.4, ny - 1); g.lineTo(nx + 4.4, ny - 17); g.lineTo(nx + 11, ny - 12); g.stroke();
  // the van: body, cab, wheels, and the light on its roof
  g.save(); g.translate(X, road); g.scale(1.3, 1.3);
  g.fillStyle = '#e9eef8'; g.beginPath(); g.moveTo(-26, -8); g.lineTo(-26, -30); g.lineTo(10, -30); g.lineTo(20, -20); g.lineTo(27, -18); g.lineTo(27, -8); g.closePath(); g.fill();
  g.fillStyle = '#ffa24a'; g.fillRect(-26, -17, 53, 3); g.fillStyle = '#27405e'; g.beginPath(); g.moveTo(3, -27); g.lineTo(9, -27); g.lineTo(17, -19.5); g.lineTo(3, -19.5); g.closePath(); g.fill();
  g.fillStyle = Math.sin(u * 22) > 0 ? '#ffe9a0' : '#ff9838'; g.fillRect(-9, -35, 9, 5);
  g.fillStyle = '#10141f'; g.strokeStyle = '#e9eef8'; g.lineWidth = 1.5; for (const wx of [-15, 15]) { g.beginPath(); g.arc(wx, -6, 6, 0, 7); g.fill(); g.stroke(); }
  g.restore(); g.restore();
  type(g, 'the pitch of a siren going past', x0 + 4, 604, { font: `italic 15px ${SERIF}`, color: INK, a });
}

export function make(ctx) {
  const len = ctx.shot.t1 - ctx.shot.t0;
  const scene = new THREE.Scene(), sky = new Sky({ limit: 7, hide: ['Algol'] });
  sky.u.uGround.value = 0; sky.u.uGain.value = 0.6; scene.add(sky.group);
  const mw = sky.milkyWay({ gain: 1.1 });
  const camera = new THREE.PerspectiveCamera(FOV, ctx.W / ctx.H, 0.1, 9000); camera.up.set(0, 0, 1);
  const F = sky.eq('Algol').normalize(), R = new THREE.Vector3().crossVectors(F, camera.up).normalize(), U = new THREE.Vector3().crossVectors(R, F);
  const P0 = F.clone().multiplyScalar(20), toEarth = F.clone().negate();
  const sys = system(PICKERING, { colorA: STAR, colorB: 0x9fb4d8 });
  sys.group.position.copy(P0); sys.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(R, U, toEarth));   // the orbit's +z (the Earth's side) toward where the shot starts
  sys.ringA.visible = false; sys.ringB.material.color.set(0x9fc4ff); scene.add(sys.group);
  sys.A.children.find(c => c.isLineSegments).scale.setScalar(1.008);
  const mkEdge = (a, b) => { const m = new THREE.Mesh(new THREE.RingGeometry(RB * a, RB * b, 96), new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0, side: THREE.DoubleSide })); scene.add(m); return m; };
  const edge = mkEdge(1, 1.035), firm = mkEdge(0.985, 1.09);
  const pPots = picture('potsdam_obs_1900.jpg'), pVogel = picture('vogel_1905.jpg');

  const L = w => [lineAt(ctx, w), lineEnd(ctx, w)], at = ([a, b], f) => a + f * (b - a);
  const lNine = L('photograph Algol'), lLight = L('Light spread into colors'), lBefore = L('Before each wink'), lSwing = L('Something is swinging it around');
  // inside the first line: "Vogel and Scheiner" (the portrait and the names), "photograph Algol's rainbow" (the strip)
  const tYear = lNine[0], tPots = 0.1, tWho = at(lNine, 0.38), tStrip = at(lNine, 0.62), tPotsOut = tStrip + 0.5, tVogelOut = ctx.shot.hold_portraits ? Math.max(tWho + 4.6, (ctx.shot.t1 - ctx.shot.t0) - 0.7) : tWho + 4.6;   // hold_portraits: see algol_1880.js
  // inside the second: the view lifts on "Light spread into colors…", the siren sets out on "A little like the pitch of a siren…"
  const tRise = lLight[0], tWave = at(lLight, 0.2), tSiren = at(lLight, 0.55), tCross = lLight[1] + 0.1 - tSiren;
  const tBefore = lBefore[0], tSwing = lSwing[0], tWins = at(lSwing, 0.62);      // "…Guess one wins." closes the last line
  // the clock: the wink in the pause between "…moving away from us." and "After each wink…"; a period lasts the line / 0.62
  const tMid = at(lBefore, 0.53), P = (lBefore[1] - lBefore[0]) / 0.62, phase = u => (u - tMid) / P;
  const dots = TABLE_1880.hours.flatMap((h, i) => h ? [[-h, TABLE_1880.light[i]], [h, TABLE_1880.light[i]]] : [[0, TABLE_1880.light[i]]]);
  const curve = []; for (let i = 0; i <= 400; i++) { const h = (i / 400 - 0.5) * PERIOD_H; curve.push([h, light(PICKERING, h / PERIOD_H)]); }
  const dir = new THREE.Vector3(), v3 = new THREE.Vector3(), wA = new THREE.Vector3(), wB = new THREE.Vector3();

  return {
    scene, camera,
    update(u, { t, fx }) {
      const rise = ease((u - tRise) / 3.0), el = (42 + 3 * Math.sin(u * 0.1)) * rise * DEG, az = 0.07 * Math.sin(u * 0.12 + 0.5) * rise;
      const d = 10.2 - 0.35 * ramp(u, tBefore, tBefore + 2.5) - 0.01 * u, ppu = 360 / (d * Math.tan(FOV / 2 * DEG));
      dir.copy(toEarth).multiplyScalar(Math.cos(el) * Math.cos(az)).addScaledVector(R, Math.cos(el) * Math.sin(az)).addScaledVector(U, Math.sin(el));
      camera.position.copy(P0).addScaledVector(dir, d); camera.lookAt(P0);
      v3.set(22 * rise, 46 - 12 * rise, 0).multiplyScalar(1 / ppu).applyQuaternion(camera.quaternion); camera.lookAt(v3.add(P0)); camera.updateMatrixWorld(); sky.follow(camera, t);   // the model a little below and left of the middle: the pictures and the strip are over it, the graph beside it
      // the pair: until the narrator says the star moves, it stays put and the ball circles it (1880's picture)
      const ph = phase(u), th = ph * Math.PI * 2, amp = ramp(u, tBefore - 0.3, tBefore + 1.3), los = lineOfSight(ph) * amp;
      sys.place(ph, t);
      sys.A.position.multiplyScalar(amp); sys.B.position.set(Math.sin(th), 0, Math.cos(th)).multiplyScalar(1 - SHARE_A * amp);
      sys.ringB.scale.setScalar((1 - SHARE_A * amp) / SHARE_B); sys.ringB.material.opacity = 0.4 * rise;
      const flat = 1 - (1 - rise) * sys.B.position.z / d;        // edge on, flat discs: the ball in front is not blown up by perspective
      sys.B.position.x *= flat; sys.B.scale.setScalar(flat);
      const paper = 1 - ramp(u, tStrip - 0.7, tStrip + 0.5), won = ramp(u, tWins, tWins + 0.5);
      sys.A.userData.set({ wire: 0.35 * paper, solid: 1 - 0.45 * paper, heat: 0.9 - 0.35 * paper, dark: 1, halo: 0.42 * (1 - paper) });
      sys.B.userData.set({ wire: 0, solid: 0, dark: 1 });
      sys.group.updateMatrixWorld(true); wA.copy(sys.A.position).applyMatrix4(sys.group.matrixWorld); wB.copy(sys.B.position).applyMatrix4(sys.group.matrixWorld);
      for (const e of [edge, firm]) { e.position.copy(wB); e.scale.setScalar(flat); e.quaternion.copy(camera.quaternion); }
      edge.material.opacity = 0.8 * (1 - won); firm.material.opacity = won;

      fx.hud = 0; fx.grain = 0.02 + 0.03 * paper; fx.bloom = 0.16 * (1 - paper); fx.aberr = 0.0004; fx.vignette = 0.34; fx.exposure = 1.08;
      fx.mono = 0.75 * paper; fx.monoTint = [0.60, 0.58, 0.52]; fx.black = curtain(u, len);
      fx.overlay = (g) => {
        if (paper > 0.003) {
          g.save(); g.globalAlpha = 0.10 * paper; g.strokeStyle = ICE; g.lineWidth = 1; g.beginPath();
          for (let x = 40; x < W; x += 40) { g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); } for (let y = 40; y < H; y += 40) { g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); }
          g.stroke(); g.restore();
        }
        yearCard(g, 1889, '', ramp(u, tYear, tYear + 0.5));
        type(g, 'H. C. Vogel and Scheiner · Potsdam', 58, 128, { font: `20px ${SANS}`, color: INK, a: 0.92 * ramp(u, tWho, tWho + 0.5) });
        tag(g, 'A MODEL: A DARK BALL, EDGE ON', 1 - ramp(u, tRise, tRise + 0.5)); tag(g, 'A MODEL, SEEN FROM ABOVE', ramp(u, tRise + 0.5, tRise + 1.0));
        facts(g, ['six photographs of the spectrum', 'moving away before each minimum, toward us after'],
          { as: [ramp(u, tStrip, tStrip + 0.5), ramp(u, tBefore + 0.4, tBefore + 0.9)], source: 'PASP 2, 27 (1890)', a: ramp(u, tYear, tYear + 0.5) });
        // the real things: the observatory, and Vogel (the page is pushed in on the plate; its printed caption is cropped off)
        if (pPots) photo(g, pPots.im, { x: 868, y: 124, w: 346, h: 190 }, { a: ramp(u, tPots, tPots + 0.6, tPotsOut, tPotsOut + 0.5), push: (u - tPots) / 5, fy: 0.6, tilt: 0.014, from: 'right',
          label: 'THE OBSERVATORY AT POTSDAM · a postcard, about 1900', credit: 'Postcard, c. 1900 · Zeno.org' });
        if (pVogel) photo(g, pVogel.im, { x: 72, y: 168, w: 190, h: 250 }, { a: ramp(u, tWho, tWho + 0.6, tVogelOut, tVogelOut + 0.5), push: 5 + 0.6 * (u - tWho) / 4.6, fx: 0.59, fy: 0.38, tilt: -0.02, from: 'left',
          label: 'A PORTRAIT · H. C. VOGEL', credit: 'Photo: Selle & Kuntze, Potsdam' });
        spectrum(g, ramp(u, tStrip, tStrip + 0.7), SHIFT * los, los);
        wave(g, ramp(u, tWave, tWave + 0.6), los, u);
        siren(g, ramp(u, tSiren - 0.3, tSiren + 0.2, tBefore - 0.3, tBefore + 0.2), u - tSiren, tCross, u);
        const pA = screen(wA, camera), pB = screen(wB, camera), pC = screen(P0, camera);
        // which way is the Earth
        const e0 = screen(v3.copy(P0).addScaledVector(toEarth, 1.06), camera), e1 = screen(v3.copy(P0).addScaledVector(toEarth, 1.24), camera), ea = ramp(u, tBefore, tBefore + 0.6);
        if (ea > 0.003) {
          g.save(); g.globalAlpha = ea * 0.9; g.strokeStyle = g.fillStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(e0.x, e0.y); g.lineTo(e1.x, e1.y - 8); g.stroke();
          g.beginPath(); g.moveTo(e1.x, e1.y + 2); g.lineTo(e1.x - 7, e1.y - 10); g.lineTo(e1.x + 7, e1.y - 10); g.closePath(); g.fill(); g.restore();
          type(g, 'TO THE EARTH', e1.x + 18, e1.y - 4, { font: `bold 13px ${MONO}`, color: INK, a: ea });
        }
        // the star's speed along our line of sight: an arrow up the frame (away, red) or down it (toward us, blue)
        const k = clamp01(Math.abs(los) * 1.25), s = los > 0 ? -1 : 1, y0 = pA.y + s * (RAD * ppu + 10), y1 = y0 + s * (22 + 62 * Math.abs(los)), col = los > 0 ? mix(WHITE, REDL, 0.8) : mix(WHITE, BLUE, 0.8);
        if (k > 0.02 && rise > 0.9) {
          g.save(); g.globalAlpha = k; g.strokeStyle = g.fillStyle = col; g.lineWidth = 3; g.beginPath(); g.moveTo(pA.x, y0); g.lineTo(pA.x, y1); g.stroke();
          g.beginPath(); g.moveTo(pA.x, y1 + s * 11); g.lineTo(pA.x - 8, y1 - s * 1); g.lineTo(pA.x + 8, y1 - s * 1); g.closePath(); g.fill(); g.restore();
          type(g, los > 0 ? 'AWAY' : 'TOWARD US', pA.x + 16, y1 + (s > 0 ? 4 : 6), { font: `bold 15px ${MONO}`, color: col, a: k });
        }
        // the point the star circles, its path, and the star's own middle riding it: light over a dark line, to show on the star's face and off it
        const sw = ramp(u, tSwing, tSwing + 0.6);
        if (sw > 0.003) {
          const path = () => { g.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, q = screen(v3.set(Math.sin(a) * SHARE_A, 0, Math.cos(a) * SHARE_A).applyMatrix4(sys.group.matrixWorld), camera); i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); } };
          const cross = () => { g.beginPath(); g.moveTo(pC.x - 8, pC.y); g.lineTo(pC.x + 8, pC.y); g.moveTo(pC.x, pC.y - 8); g.lineTo(pC.x, pC.y + 8); };
          g.save(); g.globalAlpha = sw; g.lineCap = 'round';
          for (const [c, w] of [['rgba(8,12,30,0.9)', 2.6], [INK, 0]]) { g.strokeStyle = g.fillStyle = c; g.lineWidth = 1.6 + w; path(); g.stroke(); g.lineWidth = 2.2 + w; cross(); g.stroke(); g.beginPath(); g.arc(pA.x, pA.y, 3.6 + w / 2, 0, 7); g.fill(); }
          g.restore();
        }
        // the dark partner carries its name, guess one; at the end it is green and ticked
        const hid = Math.cos(th) < 0 ? (1 - rise) * clamp01((RAD + RB - Math.abs(Math.sin(th))) / RB * 1.5) : 0;      // edge on, the ball goes behind the star: its name goes with it
        const ga = ramp(u, 0.4, 1.0) * (1 - hid), n = ease((u - tWins - 0.15) / 0.4), gx = pB.x - 11 * won, gy = pB.y + 5;
        type(g, 'GUESS 1', gx, gy, { font: `bold 13px ${MONO}`, color: DIM, a: ga * (1 - won), align: 'center', shadow: 0 }); type(g, 'GUESS 1', gx, gy, { font: `bold 13px ${MONO}`, color: GREEN, a: won, align: 'center', shadow: 0 });
        if (won > 0.003 && n > 0) {
          const x = gx + 34, y = gy - 5, m = Math.min(1, n * 2);
          g.save(); g.globalAlpha = won; g.strokeStyle = GREEN; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
          g.moveTo(x, y); g.lineTo(x + 5 * m, y + 5 * m); if (n > 0.5) g.lineTo(x + 5 + 10 * (n * 2 - 1), y + 5 - 14 * (n * 2 - 1)); g.stroke(); g.restore();
        }
        // THE GRAPH, as 1880 left it: Pickering's points, the model's curve, and the cursor through a whole period
        const hrs = ((ph + 0.5) % 1 + 1) % 1 * PERIOD_H - PERIOD_H / 2;
        graph(g, { xr: [-PERIOD_H / 2, PERIOD_H / 2], yr: [0.3, 1.06], a: ramp(u, 0.2, 0.8), cursor: { x: hrs, y: light(PICKERING, ph) }, labels: { title: 'ALGOL’S LIGHT', x: 'hours from the minimum' },
          series: [{ pts: curve, color: INK, width: 2 }, { pts: dots, color: ICE, mode: 'dots', r: 2 }] });
      };
    },
  };
}
