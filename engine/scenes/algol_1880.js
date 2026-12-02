// 1880 (script: "…at Harvard, Edward Pickering does the math on guess one."). Guess one alone, worked through in numbers.
// The beat opens on real things: the observatory, his portrait, and the printed page that carries his Table VIII. The
// eleven points of the table leave the page's "Light" column and fly down to their places on THE GRAPH (each to both
// sides of the minimum: the table is the mean of before and after). Then guess one fills the screen: the star is a lit
// body now, the thing crossing it becomes a dark ball with a clean edge, and it is resized beside the star until the
// graph's curve runs through his points, then swung across with the cursor riding the dip. Guess two's curve comes onto
// the graph in red, misses, and is struck out. Last, the picture goes flat and ruled: it is still math on paper.
// The model is flat discs seen edge on (algolkit's header), so while the ball is measured and swung the picture is drawn
// without perspective (the ball in front is not blown up: FLAT below); when the view lifts a little to show the circle,
// perspective comes back. The star does not move in this beat: nobody has seen it move until 1889.
import * as THREE from 'three';
import { Sky, screen } from './starkit.js';
import { PICKERING, PERIOD_H, TABLE_1880, body, overlap, spotLight } from './algolkit.js';
import { picture } from './algolfilm.js';
import { curtain, ramp, ease, clamp01, lineAt, lineEnd, graph, facts, tag, type, yearCard, photo, CORNER, INK, ICE, RED, DIM, SANS, MONO, W, H } from './skyhud.js';

const RA = PICKERING.rA, K = PICKERING.rB / PICKERING.rA, K0 = 0.35, FOV = 16, STAR = 0xffd27a, DEG = Math.PI / 180;
const HARVARD = 'harvard_obs_1899.jpg';     // the sharper of the two; 'harvard_obs_stereo.jpg' has the better-traced source (credits.json)
// the page's frame, and where on the page (fractions of its width and height) the table's "Light" column and rows are
const PAGE = { x: 860, y: 96, w: 350, h: 262 }, PFX = 0.69, PFY = 0.80, COL = 0.868, ROW0 = 1022 / 1600, ROWH = 24.6 / 1600;
// the light for a dark ball k times the star's width, h hours from the middle of the eclipse (flat discs, edge on)
function lightK(h, k) {
  const th = h / PERIOD_H * Math.PI * 2, d = Math.sqrt(Math.sin(th) ** 2 + (PICKERING.cosi * Math.cos(th)) ** 2);
  return Math.cos(th) > 0 ? 1 - overlap(RA, RA * k, d) / (Math.PI * RA * RA) : 1;
}
// a smooth path through [u, value] keys that never overshoots (monotone cubic): every motion here is one of these
function track(keys) {
  const n = keys.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return u => {
    if (u <= keys[0][0]) return keys[0][1]; if (u >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (u > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], s = (u - keys[i][0]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * keys[i][1] + (s3 - 2 * s2 + s) * h * m[i] + (3 * s2 - 2 * s3) * keys[i + 1][1] + (s3 - s2) * h * m[i + 1];
  };
}

export function make(ctx) {
  const len = ctx.shot.t1 - ctx.shot.t0;
  const scene = new THREE.Scene(), sky = new Sky({ limit: 7, hide: ['Algol'] });
  sky.u.uGround.value = 0; sky.u.uGain.value = 0.65; scene.add(sky.group);
  const mw = sky.milkyWay({ gain: 1.3 });
  const camera = new THREE.PerspectiveCamera(FOV, ctx.W / ctx.H, 0.1, 9000); camera.up.set(0, 0, 1);
  const F = sky.eq('Algol').normalize(), R = new THREE.Vector3().crossVectors(F, camera.up).normalize(), U = new THREE.Vector3().crossVectors(R, F);
  const P0 = F.clone().multiplyScalar(20);
  const A = body(RA, STAR), B = body(RA, 0x9fc4ff); A.position.copy(P0); scene.add(A, B);
  B.children.find(c => c.isLineSegments).scale.setScalar(1.008);
  const edge = new THREE.Mesh(new THREE.RingGeometry(RA, RA * 1.035, 96), new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0, side: THREE.DoubleSide }));
  scene.add(edge);
  const lean = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.16);   // the wire globes, seen from a little above their equators
  const N = 160, ringPos = new Float32Array((N + 1) * 3), ringG = new THREE.BufferGeometry(); ringG.setAttribute('position', new THREE.BufferAttribute(ringPos, 3));
  const ring = new THREE.Line(ringG, new THREE.LineBasicMaterial({ color: 0x9fc4ff, transparent: true, opacity: 0.3, depthWrite: false }));
  ring.frustumCulled = false; ring.renderOrder = 2; scene.add(ring);
  const pHarv = picture(HARVARD), pPort = picture('pickering_bain.jpg'), pPage = picture('pickering_1880_table8_p22.jpg');

  const L = w => [lineAt(ctx, w), lineEnd(ctx, w)], at = ([a, b], f) => a + f * (b - a);
  const lYear = L('does the math on guess one'), lTake = L('Take a dark ball'), lDrop = L('The light should drop'), lSpin = L('A spinning, spotted star'), lPaper = L('only math on paper');
  // inside the first line: "at Harvard" (the observatory), "Edward Pickering" (his portrait), "does the math" (the page of his table)
  const tYear = lYear[0], tHarv = at(lYear, 0.27), tWho = at(lYear, 0.43), tPage = at(lYear, 0.58), tDots = tPage + 0.8;
  const tTake = lTake[0], tGrow0 = at(lTake, 0.24), tGrow1 = at(lTake, 0.66), tSwing = at(lTake, 0.76);
  const tMin = at(lDrop, 0.3), tOut = lDrop[1] - 0.2, tSpin = lSpin[0], tNot = at(lSpin, 0.74), tPaper = lPaper[0];
  // `hold_portraits` (a shot param: the music videos, where a verse line is two seconds): his portrait stays to the shot's end
  const tHarvOut = tHarv + 4.2, tPortOut = ctx.shot.hold_portraits ? Math.max(tTake + 0.1, (ctx.shot.t1 - ctx.shot.t0) - 0.7) : tTake + 0.1, tPageOut = tSwing - 0.6;
  const H0 = 6.4 / PERIOD_H;
  // where the ball is, in turns (0 = in front of the star's middle): round from behind to beside the star, wait while it is
  // sized, across in step with the narrator, then round and round
  const phase = track([[0, -0.62], [tTake + 0.6, -H0], [tSwing, -0.92 * H0], [tMin, 0], [tOut, H0], [tSpin + 0.3, 0.16], [len + 1, 0.16 + (len + 0.7 - tSpin) / 5.2]]);
  const size = track([[0, K], [tTake - 0.2, K], [tTake + 0.9, K0], [tGrow0, K0], [tGrow1, K], [len, K]]);
  const tilt = track([[0, 7], [tTake - 1.6, 7], [tTake + 0.5, 0], [tSpin - 0.3, 0], [tSpin + 1.6, 6], [len, 6.6]]);
  // the model starts where 1783 left it, draws back small and low while the pictures are up, then fills the screen
  const dist = track([[0, 6.4], [tHarv + 0.4, 10.2], [tTake - 0.6, 9.7], [tTake + 0.9, 4.8], [tOut, 4.6], [tSpin + 1.6, 6.4], [len, 6.1]]);
  const drop = track([[0, 0], [tHarv + 0.4, 60], [tTake - 0.6, 60], [tTake + 0.9, -34], [len, -34]]);          // px below the frame's middle
  const dots = TABLE_1880.hours.flatMap((h, i) => h ? [[-h, TABLE_1880.light[i], i], [h, TABLE_1880.light[i], i]] : [[0, TABLE_1880.light[i], i]]);
  const E = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), v = new THREE.Vector3();
  // a point of the printed page (fractions of its width and height) -> the frame, as skyhud.photo lays the page out
  const pagePush = u => 2 + 0.7 * clamp01((u - tPage) / 6.2);
  const onPage = (ix, iy, push) => {
    const im = pPage.im, s = Math.max(PAGE.w / im.width, PAGE.h / im.height) * (1 + 0.10 * push), dw = im.width * s, dh = im.height * s;
    return { x: PAGE.x - (dw - PAGE.w) * PFX + ix * dw, y: PAGE.y - (dh - PAGE.h) * PFY + iy * dh };
  };

  return {
    scene, camera,
    update(u, { t, fx }) {
      const d = dist(u), ppu = 360 / (d * Math.tan(FOV / 2 * DEG)), az = 0.035 * Math.sin(u * 0.13 + 0.4), el = 0.02 * Math.sin(u * 0.11 + 1);
      E.copy(P0).addScaledVector(F, -d * Math.cos(az)).addScaledVector(R, d * Math.sin(az)).addScaledVector(U, d * el);
      camera.position.copy(E); camera.lookAt(v.copy(P0).addScaledVector(U, drop(u) / ppu)); camera.updateMatrixWorld(); sky.follow(camera, t);
      Z.copy(E).sub(P0).normalize(); Y.set(0, 1, 0).applyQuaternion(camera.quaternion); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X);
      const tl = (tilt(u) + Math.asin(PICKERING.cosi) / DEG) * DEG, FLAT = 1 - 0.35 * clamp01(tilt(u) / 7), ph = phase(u), k = size(u);
      const place = (th, out) => {   // a point of the orbit, as this camera should see it; returns the scale a ball there is drawn at
        const x = Math.sin(th), z = Math.cos(th) * Math.cos(tl), y = -Math.cos(th) * Math.sin(tl), f = 1 - FLAT * z / d;
        out.copy(P0).addScaledVector(X, x * f).addScaledVector(Y, y * f).addScaledVector(Z, z); return f;
      };
      const f = place(ph * Math.PI * 2, B.position); B.scale.setScalar(k * f);
      for (let i = 0; i <= N; i++) { place(i / N * Math.PI * 2, v); ringPos[i * 3] = v.x; ringPos[i * 3 + 1] = v.y; ringPos[i * 3 + 2] = v.z; }
      ringG.attributes.position.needsUpdate = true; ring.material.opacity = 0.4 * clamp01(tilt(u) / 4);
      A.quaternion.copy(camera.quaternion).multiply(lean); B.quaternion.copy(A.quaternion);
      // 1783's wire guess becomes a lit star and a dark ball with an edge; at the end both go flat, as on paper
      const lit = ramp(u, 0.3, 1.6), darkBall = ramp(u, tTake - 0.2, tTake + 0.9), paper = ramp(u, tPaper, tPaper + 1.2);
      A.userData.set({ wire: 0.7 * (1 - lit) + 0.35 * paper, solid: 0.3 + 0.7 * lit - 0.45 * paper, heat: 0.9 - 0.5 * paper, dark: 1, halo: 0.42 * (1 - paper), t });
      B.userData.set({ wire: 0.8 * (1 - darkBall) + 0.3 * paper, solid: 0, dark: 1 });
      edge.position.copy(B.position); edge.scale.setScalar(k * f); edge.quaternion.copy(camera.quaternion); edge.material.opacity = 0.9 * darkBall;
      if (mw) mw.material.uniforms.uGain.value = 1.15 - 0.2 * darkBall;

      fx.hud = 0; fx.grain = 0.02 + 0.03 * paper; fx.bloom = 0.16 * (1 - paper); fx.aberr = 0.0004; fx.vignette = 0.34; fx.exposure = 1.08;
      fx.mono = 0.75 * paper; fx.monoTint = [0.60, 0.58, 0.52]; fx.black = curtain(u, len);
      fx.overlay = (g) => {
        yearCard(g, 1880, '', ramp(u, tYear, tYear + 0.5));
        type(g, 'Edward C. Pickering · Harvard College Observatory', 58, 128, { font: `20px ${SANS}`, color: INK, a: 0.92 * ramp(u, tWho, tWho + 0.5) });
        tag(g, 'A MODEL: A DARK BALL, EDGE ON', darkBall);
        facts(g, ['his table: eleven points, every half hour', 'at least 0.764 of the star’s diameter', 'hides 0.584 of the light'],
          { as: [ramp(u, tDots, tDots + 0.5), ramp(u, tGrow1 - 0.3, tGrow1 + 0.4), ramp(u, tMin - 0.3, tMin + 0.4)], source: 'Proc. Amer. Acad. 16 (1880)', a: ramp(u, tYear, tYear + 0.5) });
        if (paper > 0.003) {   // ruled paper under the model
          g.save(); g.globalAlpha = 0.10 * paper; g.strokeStyle = ICE; g.lineWidth = 1; g.beginPath();
          for (let x = 40; x < W; x += 40) { g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); } for (let y = 40; y < H; y += 40) { g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); }
          g.stroke(); g.restore();
        }
        // the real things: the observatory, the man, the printed page of his table
        // (in the music videos, hold_portraits, the observatory's line is not sung: its print would only flash by in the cross-fade)
        if (pHarv && !ctx.shot.hold_portraits) photo(g, pHarv.im, { x: 536, y: 58, w: 290, h: 184 }, { a: ramp(u, tHarv, tHarv + 0.6, tHarvOut, tHarvOut + 0.5), push: (u - tHarv) / 5, tilt: 0.014, from: 'right',
          label: 'HARVARD COLLEGE OBSERVATORY · ABOUT 1899', credit: 'Harvard College Observatory, c. 1899' });
        if (pPort) photo(g, pPort.im, { x: 72, y: 170, w: 190, h: 250 }, { a: ramp(u, tWho, tWho + 0.6, tPortOut, tPortOut + 0.5), push: (u - tWho) / 5, fx: 0.45, fy: 0.26, tilt: -0.02, from: 'left',
          label: 'A PORTRAIT · EDWARD C. PICKERING', credit: 'Bain News Service · Library of Congress' });
        const pa = pPage ? ramp(u, tPage, tPage + 0.6, tPageOut, tPageOut + 0.5) : 0, push = pagePush(u);
        if (pPage) {
          photo(g, pPage.im, PAGE, { a: pa, push, fx: PFX, fy: PFY, from: 'right', label: 'HIS TABLE · PROCEEDINGS OF THE AMERICAN ACADEMY, 1880' });
          const cx = PAGE.x + PAGE.w / 2, cy = PAGE.y + PAGE.h + 43, o = { font: `11px ${MONO}`, color: DIM, a: pa * 0.9, align: 'center' };
          type(g, 'E. C. Pickering, Proceedings of the American Academy', cx, cy, o); type(g, 'of Arts and Sciences 16, 1880', cx, cy + 14, o);
          const c0 = onPage(COL - 0.045, ROW0 - 0.7 * ROWH, push), c1 = onPage(COL + 0.04, ROW0 + 10.7 * ROWH, push), ca = pa * ramp(u, tDots - 0.3, tDots + 0.1);   // the column the points come from
          if (ca > 0.003) { g.save(); g.globalAlpha = ca; g.strokeStyle = ICE; g.lineWidth = 1.5; g.strokeRect(c0.x, c0.y, c1.x - c0.x, c1.y - c0.y); g.restore(); }
        }
        // the two widths, measured side by side while the ball is sized
        const m = ramp(u, tTake + 0.9, tTake + 1.4, tSwing + 0.2, tSwing + 0.9), pA = screen(P0, camera), pB = screen(B.position, camera);
        if (m > 0.003) {
          const yb = pA.y + RA * ppu + 26, br = (p, r) => { g.beginPath(); g.moveTo(p.x - r, yb - 7); g.lineTo(p.x - r, yb); g.lineTo(p.x + r, yb); g.lineTo(p.x + r, yb - 7); g.stroke(); };
          g.save(); g.globalAlpha = m; g.strokeStyle = ICE; g.lineWidth = 1.5; br(pA, RA * ppu); br(pB, RA * k * ppu); g.restore();
          const done = ramp(u, tGrow1 - 0.3, tGrow1 + 0.4);
          type(g, '0.764', pB.x, yb + 22, { font: `bold 17px ${MONO}`, color: ICE, a: m * done, align: 'center' });
          type(g, 'of the star’s diameter', pA.x, yb + 22, { font: `15px ${MONO}`, color: ICE, a: m * done, align: 'center' });
        }
        // THE GRAPH: the model's curve for the ball as it is now, and (later) guess two's curve; his points are drawn after it
        const zoom = ease((u - tSpin) / 1.4), hw = 6.6 + (PERIOD_H / 2 - 6.6) * zoom, xr = [-hw, hw], yr = [0.3, 1.06];
        const hrs = ((ph + 0.5) % 1 + 1) % 1 * PERIOD_H - PERIOD_H / 2, curve = [], spot = [];
        for (let i = 0; i <= 280; i++) { const h = -hw + 2 * hw * i / 280; curve.push([h, lightK(h, k)]); spot.push([h, spotLight(h / PERIOD_H)]); }
        const ca = ramp(u, tTake + 0.5, tTake + 1.2), sa = ramp(u, tSpin + 0.2, tSpin + 0.5), struck = ease((u - tNot) / 0.5), ga = ramp(u, 0.2, 0.8);
        graph(g, { xr, yr, a: ga, cursor: ca > 0.5 ? { x: hrs, y: lightK(hrs, k) } : null, labels: { title: 'ALGOL’S LIGHT', x: 'hours from the minimum' },
          series: [{ pts: spot, color: RED, width: 2, a: sa * (1 - 0.45 * struck), reveal: ease((u - tSpin - 0.2) / 1.8) }, { pts: curve, color: INK, width: 2, a: ca }] });
        const Xp = h => CORNER.x + 16 + (h - xr[0]) / (xr[1] - xr[0]) * (CORNER.w - 32), Yp = l => CORNER.y + CORNER.h - 26 - (l - yr[0]) / (yr[1] - yr[0]) * (CORNER.h - 60);
        // his eleven points: each leaves its row of the printed table and lands on the graph, to both sides of the minimum
        g.save(); g.fillStyle = ICE; g.globalAlpha = ga;
        for (const [h, l, row] of dots) {
          const t0 = tDots + row * 0.13, fl = pPage ? ease((u - t0) / 0.8) : 1; if (u < t0) continue;
          const from = pPage ? onPage(COL, ROW0 + row * ROWH, push) : null, x1 = Xp(h), y1 = Yp(l);
          const x = from ? from.x + (x1 - from.x) * fl : x1, y = from ? from.y + (y1 - from.y) * fl - 26 * Math.sin(Math.PI * fl) : y1;
          g.beginPath(); g.arc(x, y, (3.2 - 1.2 * zoom) * (1 + 0.8 * Math.sin(Math.PI * fl)), 0, 7); g.fill();
        }
        g.restore();
        // guess two, named over the graph and struck out
        const gx = CORNER.x + CORNER.w, gy = CORNER.y - 14, words = 'GUESS 2: A SPOTTED STAR, TURNING';
        type(g, words, gx, gy, { font: `bold 14px ${MONO}`, color: RED, a: sa, align: 'right' });
        if (struck > 0) {
          g.save(); g.font = `bold 14px ${MONO}`; const w = g.measureText(words).width; g.strokeStyle = RED; g.lineWidth = 2.5; g.beginPath();
          g.moveTo(gx - w - 6, gy - 5); g.lineTo(gx - w - 6 + (w + 12) * struck, gy - 5); g.stroke();
          g.globalAlpha = struck; g.lineWidth = 2.5;      // a cross on each flank of the red curve, where it misses the points
          for (const h of [-12, 12]) { const x = Xp(h), y = Yp(spotLight(h / PERIOD_H)); g.beginPath(); g.moveTo(x - 7, y - 7); g.lineTo(x + 7, y + 7); g.moveTo(x + 7, y - 7); g.lineTo(x - 7, y + 7); g.stroke(); }
          g.restore();
        }
      };
    },
  };
}
