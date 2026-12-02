// 1910 (script: "But is it dark?"). We arrive with 1889's picture: a lit star and a DARK ball circling it. Joel Stebbins
// points a selenium light meter at Algol; THE GRAPH is drawn again as a fine line, in step with the model, and where
// the bright star passes in front of its partner the line dips a little: the second dip. So the partner gives light:
// the dark ball warms to a dull ember, a faint star. The shot ends a little above the Earth's view, two stars going round.
//
// The second dip is 0.06 magnitude (about a twentieth of the light), so it is small on the graph, as it should be.
// A second strip over the graph shows the top of the same curve MAGN times taller, and says so; the curve itself is
// never stretched. Sizes are the kit's MODERN ones; the model stands at Algol's own place in the real sky, north up.
//
// Round 2: the real thing comes first. As "he finds a tiny one" is said, page 199 of his paper arrives as a print,
// cropped to "FIG. 3. The Light-Curve of Algol", and the small dip is ringed in gold ON HIS FIGURE (with the sparkle);
// then the graph in the corner takes over. As "the partner must be glowing too" is said, the same page's own sentence
// comes in across the top with "not wholly dark" underlined. No picture of Stebbins exists in the set: no face.
// The shot ends on the waltz: the clock quickens, the camera climbs and sways, and the Milky Way turns behind.
import * as THREE from 'three';
import { Sky, screen } from './starkit.js';
import { MODERN, MODERN_DARK, PICKERING, PERIOD_H, system, light } from './algolkit.js';
import { picture } from './algolfilm.js';
import { curtain, ramp, ease, lineAt, lineEnd, graph, photo, yearCard, facts, tag, type, CORNER, GOLD, ICE, DIM, SERIF, SANS, MONO } from './skyhud.js';

const D = 9, FOV = 15, STAR = 0xffd27a, XR = [-0.45, 1.15], YR = [0.2, 1.05], MAGN = 8;
const STRIP = { x: CORNER.x, y: CORNER.y - 12 - 150, w: CORNER.w, h: 150 };
// the strip's range of light, set so that it is MAGN times as tall, a unit of light, as the graph under it
const YRS = [1 - (STRIP.h - 60) / (MAGN * (CORNER.h - 60) / (YR[1] - YR[0])), 1];
// skyhud.graph's own mapping, for what this scene draws on a panel itself (the cursor, the strip's clipped line)
const PX = (r, v) => r.x + 16 + (v - XR[0]) / (XR[1] - XR[0]) * (r.w - 32);
const PY = (r, yr, v) => r.y + r.h - 26 - (v - yr[0]) / (yr[1] - yr[0]) * (r.h - 60);

// The page (1063 x 1601): where its figure and its sentence are, in the picture's own pixels, read off the scan.
const PAGE = 'stebbins_1910_fig3_p199.jpg', CREDIT = 'J. Stebbins, The Astrophysical Journal 32, 185 (1910)';
const FIG = { rect: { x: CORNER.x, y: 150, w: CORNER.w, h: 242 }, fx: 0.43, fy: 0.261, dip: [562, 320, 56, 36] };          // dip: centre and half-sizes of the ring
const SAY = { rect: { x: 356, y: 50, w: 760, h: 79 }, fx: 0.5, fy: 0.846, under: [[853, 891, 1330], [133, 271, 1362]] };  // "not" / "wholly dark": x0, x1, y
// where a point of the picture lands on the layer, for a print skyhud.photo has fully brought in (no tilt)
const onPrint = (im, o, push, ix, iy) => {
  const s = Math.max(o.rect.w / im.width, o.rect.h / im.height) * (1 + 0.1 * push);
  return { x: o.rect.x - (im.width * s - o.rect.w) * o.fx + ix * s, y: o.rect.y - (im.height * s - o.rect.h) * o.fy + iy * s, s };
};

// a smooth curve through [u, phase] points that never runs backwards (Fritsch and Carlson); .slope(u) is its rate
function monotone(P) {
  const n = P.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
  m.push(d[0]); for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i])); m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) { const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b; if (h > 9) { const k = 3 / Math.sqrt(h); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; } }
  const seg = u => { let i = 0; while (i < n - 2 && u > P[i + 1][0]) i++; return i; };
  const f = u => {
    if (u <= P[0][0]) return P[0][1] + (u - P[0][0]) * m[0];
    if (u >= P[n - 1][0]) return P[n - 1][1] + (u - P[n - 1][0]) * m[n - 1];
    const i = seg(u), h = P[i + 1][0] - P[i][0], t = (u - P[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * P[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * P[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
  f.slope = u => (f(u + 1e-3) - f(u - 1e-3)) / 2e-3;
  return f;
}

function cursor(g, r, yr, x, y, a) {   // skyhud.graph's cursor, with an alpha of its own
  if (a <= 0.003 || x < XR[0] || x > XR[1]) return;
  g.save(); g.globalAlpha = a; g.strokeStyle = 'rgba(255,210,122,0.5)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(PX(r, x), r.y + 28); g.lineTo(PX(r, x), r.y + r.h - 24); g.stroke();
  g.fillStyle = GOLD; g.beginPath(); g.arc(PX(r, x), Math.min(PY(r, yr, y), r.y + r.h - 24), 4.5, 0, 7); g.fill(); g.restore();
}

export function make(ctx) {
  const len = ctx.shot.t1 - ctx.shot.t0;
  const scene = new THREE.Scene(), sky = new Sky({ limit: 7, hide: ['Algol'] });
  sky.u.uGround.value = 0; sky.u.uGain.value = 0.5;
  const v = sky.eq('Algol').normalize();   // turn the sky so Algol's place is straight down -z with north up: the model stands on it
  sky.orient(90 - Math.asin(v.z) * 180 / Math.PI, Math.atan2(v.y, v.x) * 180 / Math.PI + 180);
  sky.milkyWay({ gain: 1.6 });
  const sys = system(MODERN_DARK, { colorA: STAR, colorB: 0x9fd0ff }), page = picture(PAGE);
  scene.add(sky.group, sys.group);
  const camera = new THREE.PerspectiveCamera(FOV, ctx.W / ctx.H, 0.1, 9000);

  const tDark = lineAt(ctx, 'But is it dark'), tSteb = lineAt(ctx, 'Joel Stebbins'), tTiny = lineAt(ctx, 'he finds a tiny one'), eTiny = lineEnd(ctx, 'he finds a tiny one');
  const tPass = lineAt(ctx, 'passing in front'), ePass = lineEnd(ctx, 'passing in front'), tNot = lineAt(ctx, 'not a dark ball'), tTwo = lineAt(ctx, 'Two stars');
  const tGlow = tPass + 0.56 * (ePass - tPass);     // "So the partner must be glowing too."
  const tRing = tTiny + 1.0;                        // the ring on his figure: where sounds.yaml puts the sparkle
  const tEye = tTiny + 0.5 * (eTiny - tTiny);       // "People had looked for it by eye, and never found it."
  const tMark = tPass - 0.6, tWho = tSteb + 0.9;    // the graph's own small dip is drawn, and ringed; "Joel Stebbins"
  // The model's clock. Quick from the meter's first reading through the deep eclipse, then slow through the second
  // one, whose middle (phase 0.5) falls as the narrator says the bright star is passing in front. The quick rate is
  // solved so the fine line starts at phase -0.3 on "Joel Stebbins"; the turn is summed once, here, into a table.
  const tSlow = tPass - 3.7, tMid = tPass + 0.5, DT = 0.02, N = Math.ceil(len / DT) + 2;
  const rate = (u, rF) => {
    let r = 0.02 + (rF - 0.02) * ramp(u, tSteb - 0.6, tSteb + 0.4);
    r += (0.019 - r) * ramp(u, tSlow, tSlow + 1.0); r += (0.045 - r) * ramp(u, tGlow + 1.2, tGlow + 2.4); r += (0.17 - r) * ramp(u, tTwo - 0.6, tTwo + 0.5);
    return r;
  };
  const sum = (rF, a, b) => { let s = 0; for (let x = a; x < b; x += DT) s += rate(x + DT / 2, rF) * DT; return s; };
  const i0 = sum(0, tSteb, tMid), i1 = sum(1, tSteb, tMid), RF = (0.8 - i0) / (i1 - i0);
  const cum = new Float32Array(N); for (let i = 1; i < N; i++) cum[i] = cum[i - 1] + rate((i - 0.5) * DT, RF) * DT;
  const at = u => { const x = Math.max(0, Math.min(N - 1.001, u / DT)), i = Math.floor(x); return cum[i] + (cum[i + 1] - cum[i]) * (x - i); };
  // `down_at`, `up_at`, `small_at` (shot params, the music videos; cpuchip, 2026-11-18): the clock is set by the
  // song's words instead. The deep wink, the faint star passing in front of the bright one, is the sung "Down it goes and
  // up it comes": its light starts down on "Down", is least on "up", and is back as long again after (as in 1782). The
  // second, small dip is least on `small_at` ("Hiding in between the two"), and the strip that magnifies it is in
  // before the cursor reaches it, so the light is seen going down into it and coming back ("pre-roll the little wink":
  // take B's film lines are close together, and its cursor sat at the bottom of the small dip from the start). The fine
  // line still starts at phase -0.3 on "Joel Stebbins", and the waltz waits for the deep wink to finish. The phase runs
  // smoothly through these moments (a monotone cubic through them, summed into the same kind of table).
  const SUNG = ctx.shot.down_at_t !== undefined && ctx.shot.up_at_t !== undefined;
  const tDown = SUNG ? ctx.shot.down_at_t - ctx.shot.t0 : 0, tUp = SUNG ? ctx.shot.up_at_t - ctx.shot.t0 : 0, tBack = 2 * tUp - tDown;
  const tSmall = SUNG && ctx.shot.small_at_t !== undefined ? ctx.shot.small_at_t - ctx.shot.t0 : tMid, tInto = tPass + 0.6;
  const KEYS = [[tSteb, -0.3], [tInto, 0.44], [tSmall, 0.5], [2 * tSmall - tInto, 0.56], [tDown, 0.93], [tUp, 1.0], [tBack, 1.07]];
  const uLift = SUNG ? Math.max(tTwo - 0.5, tBack) : tTwo - 0.5;
  const sung = SUNG ? monotone(KEYS) : null, s1 = SUNG ? sung.slope(tBack) : 0;
  const eased = x => x <= 0 ? 0 : x < 1 ? x * x * x - x * x * x * x / 2 : x - 0.5;   // the sum of ease() from 0 to x
  const sungAt = u => u <= tBack ? sung(u) : 1.07 + (u - tBack) * s1 + (0.17 - s1) * 1.1 * eased((u - uLift) / 1.1);   // then the waltz's quick rate eases in
  const phase = SUNG ? sungAt : u => 0.5 + at(u) - at(tMid), PH0 = phase(tSteb);

  // 1880's curve, a point every half hour as Pickering's table has them; and the fine one, with the partner's light in it
  const old = [], fine = [];
  for (let x = XR[0]; x <= XR[1]; x += 0.5 / PERIOD_H) old.push([x, light(PICKERING, x)]);
  for (let i = 0; i <= 1600; i++) { const x = XR[0] + (XR[1] - XR[0]) * i / 1600; fine.push([x, light(MODERN, x)]); }
  const DIP = light(MODERN, 0.5), cA = new THREE.Color(0x9fd0ff), cB = new THREE.Color(0xffa24a), col = new THREE.Color(), eye = new THREE.Vector3();

  return {
    scene, camera,
    update(u, { t, fx }) {
      const ph = phase(u), w = u - uLift, lift = ease(w / 2.4), L = 0.46 * lift;
      // The Earth's view, drifting. At the end, the waltz: the model stays as the Earth saw it at that moment and the
      // camera climbs over it, swinging round and swaying, so the orbits open into rings and the sky turns behind.
      const uE = Math.min(u, uLift);
      eye.set(0.5 * Math.sin(uE * 0.12 + 0.4), 0.12 * Math.sin(uE * 0.1), D - 0.5 * ease(u / len));
      sys.faceEarthTo(eye);
      const r = eye.length(), az = Math.atan2(eye.x, eye.z) + lift * (0.085 * w + 0.07 * Math.sin(w * 2.4)), el = Math.asin(eye.y / r) + L + 0.025 * lift * Math.sin(w * 4.8);
      camera.position.set(r * Math.sin(az) * Math.cos(el), r * Math.sin(el), r * Math.cos(az) * Math.cos(el));
      camera.up.set(0.05 * lift * Math.sin(w * 2.4), 1, 0); camera.lookAt(0.46, -0.04, 0); camera.updateMatrixWorld(); sky.follow(camera, t);

      const warm = ramp(u, tGlow, tGlow + 1.8), faint = ramp(u, tNot, tNot + 1.4);
      sys.place(ph, t); col.copy(cA).lerp(cB, ease(warm * 2.5));
      sys.A.userData.set({ color: STAR, solid: 1, heat: 1, halo: 0.24 });
      sys.B.userData.set({ color: col, wire: 0.42 * (1 - warm), solid: warm, dark: 1, heat: 0.05 + 0.1 * faint, halo: 1.6 });
      sys.ringA.material.opacity = 0.16 + 0.34 * lift; sys.ringB.material.opacity = 0.16 + 0.34 * lift; sys.ringB.material.color.copy(col);

      fx.hud = 0; fx.aberr = 0; fx.grain = 0.025; fx.bloom = 0.55; fx.vignette = 0.36; fx.exposure = 1.08; fx.black = curtain(u, len);
      fx.overlay = (g) => {
        const aIn = ramp(u, 0.2, 0.7), aS = ramp(u, tSteb, tSteb + 0.6), aM = ramp(u, tSteb + 2.2, tSteb + 2.9), aR = ramp(u, tRing, tRing + 0.35), aK = ramp(u, tMark, tMark + 0.5);
        const aFig = ramp(u, tTiny, tTiny + 0.7, tPass - 0.5, tPass + 0.1), aZ = ramp(u, tPass - 0.1, tPass + 0.6) * (1 - lift), aSay = ramp(u, tGlow - 0.2, tGlow + 0.5, tTwo - 0.8, tTwo - 0.2);
        yearCard(g, '1910', '', aS);
        type(g, 'Joel Stebbins', 58, 128, { font: `20px ${SANS}`, a: 0.92 * ramp(u, tWho, tWho + 0.5) });
        tag(g, 'A MODEL', aIn);
        facts(g, ['selenium photometer (cell Giltay No. 93)', 'second dip: 0.06 magnitude'], { a: aM, as: [1, aR], source: 'ApJ 32, 185 (1910)' });
        const c = screen(sys.group.position, camera);
        type(g, 'But is it dark?', c.x, 196, { font: `italic 46px ${SERIF}`, a: ramp(u, tDark, tDark + 0.5, tSteb - 0.4, tSteb), align: 'center', shadow: 18 });
        // the light meter, pointed: four corners in the instrument's colour close on the pair
        const aB = 0.75 * ramp(u, tSteb + 1.6, tSteb + 2.4) * (1 - lift);
        if (aB > 0.003) {
          const k = 1 + 0.35 * (1 - ease((u - tSteb - 1.6) / 1.1)), bw = 352 * k, bh = 156 * k, q = 26;
          g.save(); g.globalAlpha = aB; g.strokeStyle = ICE; g.lineWidth = 1.5; g.beginPath();
          for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = c.x + sx * bw, y = c.y + sy * bh; g.moveTo(x - sx * q, y); g.lineTo(x, y); g.lineTo(x, y - sy * q); }
          g.stroke(); g.restore();
        }
        // HIS OWN CURVE: the printed figure, and the small dip ringed on it as the sparkle sounds
        if (page && aFig > 0.003) {
          const push = (u - tTiny) / (tPass - tTiny), d = FIG.dip;
          photo(g, page.im, FIG.rect, { a: aFig, push, fx: FIG.fx, fy: FIG.fy, from: 'right', label: 'HIS OWN CURVE · THE ASTROPHYSICAL JOURNAL, 1910', credit: CREDIT });
          const q = onPrint(page.im, FIG, push, d[0], d[1]), tau = u - tRing, pop = 1 + 1.4 * Math.exp(-Math.max(0, tau) * 9);
          g.save(); g.globalAlpha = aR * Math.min(1, aFig * 1.5) * (aFig < 1 && u > tPass - 0.5 ? aFig : 1); g.strokeStyle = '#e8a020'; g.lineWidth = 2.5; g.shadowColor = 'rgba(255,200,90,0.9)'; g.shadowBlur = 8;
          g.beginPath(); g.ellipse(q.x, q.y, d[2] * q.s * pop, d[3] * q.s * pop, 0, 0, 7); g.stroke();
          g.globalAlpha *= Math.max(0, 1 - tau / 0.9); g.lineWidth = 2; g.beginPath();      // the sparkle: eight short rays, gone in a second
          for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.3, r0 = 30 + 40 * tau, r1 = r0 + 14; g.moveTo(q.x + Math.cos(a) * r0, q.y + Math.sin(a) * r0 * 0.8); g.lineTo(q.x + Math.cos(a) * r1, q.y + Math.sin(a) * r1 * 0.8); }
          g.stroke(); g.restore();
        }
        // THE GRAPH: 1880's curve, then the fine line growing behind the cursor (and finishing when the camera leaves the Earth's view)
        const head = ph + (XR[1] - ph) * lift, seen = u < tSteb ? [] : fine.filter(q => q[0] >= PH0 && q[0] <= head);
        // `graph_leaves` (the music videos, cpuchip: "fade the lower right wink graph, it gets stuck on screen"):
        // once the waltz has finished drawing the line, the graph goes
        const aGr = aIn * (ctx.shot.graph_leaves ? 1 - ramp(u, uLift + 1.6, uLift + 2.4) : 1);
        graph(g, { a: aGr, xr: XR, yr: YR, labels: { title: "ALGOL'S LIGHT", x: 'one whole turn, and a bit' },
          series: [{ pts: old, color: DIM, width: 3, a: 1 - 0.6 * ramp(u, tSteb, tSteb + 2) }, { pts: seen, color: ICE, width: 1.6 }],
          marks: [{ x: 0.5, y: DIP, r: 9, a: aK }] });
        const f = u < tSteb ? light(PICKERING, ph) : light(MODERN, ph), aC = aIn * (1 - lift);
        cursor(g, CORNER, YR, ph, f, aC);
        // "by eye, and never found": the place on the graph where the eye's curve runs flat
        const aE = ramp(u, tEye, tEye + 0.5, tGlow - 0.3, tGlow + 0.3), ex = PX(CORNER, 0.5), ey = PY(CORNER, YR, DIP);
        if (aE > 0.003) {
          g.save(); g.globalAlpha = aE * 0.6; g.strokeStyle = DIM; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(ex, ey + 14); g.lineTo(ex, ey + 44); g.stroke(); g.restore();
          type(g, 'by eye: never found', ex, ey + 60, { font: `12px ${MONO}`, color: DIM, a: aE, align: 'center', shadow: 4 });
        }
        // the strip: the top of the same line, MAGN times taller, so the second dip can be seen for what it is
        if (aZ > 0.003) {
          const r = STRIP, yb = PY(CORNER, YR, YRS[0]), yt = PY(CORNER, YR, 1);
          g.save(); g.globalAlpha = aZ * 0.55; g.strokeStyle = GOLD; g.lineWidth = 1;   // which band of the graph the strip shows
          g.strokeRect(CORNER.x + 8.5, yt - 3.5, CORNER.w - 17, yb - yt + 7);
          g.beginPath(); g.moveTo(CORNER.x + 8.5, yt - 3.5); g.lineTo(r.x + 0.5, r.y + r.h); g.moveTo(CORNER.x + CORNER.w - 8.5, yt - 3.5); g.lineTo(r.x + r.w - 0.5, r.y + r.h); g.stroke(); g.restore();
          graph(g, { rect: r, a: aZ, xr: XR, yr: YRS, labels: { title: `THE TOP OF THE CURVE, ${MAGN}× TALLER` }, series: [{ pts: seen, color: ICE, width: 1.8 }] });
          g.save(); g.globalAlpha = aZ * aK; g.strokeStyle = GOLD; g.lineWidth = 2; g.beginPath(); g.ellipse(PX(r, 0.5), PY(r, YRS, (1 + DIP) / 2), 28, 36, 0, 0, 7); g.stroke(); g.restore();
          if (f > YRS[0]) cursor(g, r, YRS, ph, f, aZ);
        }
        // the page's own words, as the film says the same thing: "... the companion is not wholly dark"
        if (page && aSay > 0.003) {
          const push = (u - tGlow) / (tTwo - tGlow), draw = ease((u - tGlow - 0.9) / 1.1);
          photo(g, page.im, SAY.rect, { a: aSay, push, fx: SAY.fx, fy: SAY.fy, from: 'below', label: 'THE SAME PAGE, IN HIS WORDS · 1910', credit: CREDIT });
          if (aSay > 0.98 && draw > 0) {
            g.save(); g.strokeStyle = '#d88a10'; g.lineWidth = 3; g.lineCap = 'round'; g.globalAlpha = 0.9; g.beginPath();
            SAY.under.forEach(([x0, x1, y], i) => {     // "not", then "wholly dark", each drawn left to right
              const k = Math.max(0, Math.min(1, draw * 2 - i)); if (!k) return;
              const a = onPrint(page.im, SAY, push, x0, y), b = onPrint(page.im, SAY, push, x0 + (x1 - x0) * k, y); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y);
            });
            g.stroke(); g.restore();
          }
        }
      };
    },
  };
}
