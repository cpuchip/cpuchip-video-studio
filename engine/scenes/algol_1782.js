// 1782 (script: "A hundred and thirteen years go by." / "Then, in York, in England, a teenager named John Goodricke
// watches it every clear night, all winter, comparing it by eye with the stars around it." / "And one night, he catches
// it." / "Algol fades for nearly three and a half hours. Then it climbs back, just as long." / "And it does it again
// every two days and twenty-one hours. You could set a clock by it.").
// The year runs from 1669 to 1782 while the sky wheels. No portrait of Goodricke exists in our set, so the person is his
// own printed page: the heading of his letter, with his name and "York" underlined on it. Then a wide piece of the real
// sky: Algol and the nine stars he judged it against light one by one and take their places on a ladder of bars. The bars
// are HIS judgement by eye, as steps of his own words (much brighter, brighter, a little brighter, about as bright, less
// bright, much less bright than Algol); they are not measured magnitudes. He catches it (with the wink sound). THE
// GRAPH appears for the first time as a thing someone measured: by-eye steps, second to about the fourth magnitude in
// nearly three and a half hours, back in the same time. Then a dial that turns once in 2 d 21 h (69 hours, the thread's
// arithmetic) steps with the ticks in the sound, and the star winks each time it comes round.
import * as THREE from 'three';
import { lstDeg } from './starkit.js';
import { pings, ground, aim, at, picture, SITE, PERSEUS, CASSIOPEIA, GOODRICKE, FULL_MAG } from './algolfilm.js';
import { curtain, ramp, ease, clamp01, lineAt, lineEnd, wordAt, yearCard, facts, label, type, graph, bar, photo, GOLD, INK, ICE, DIM, SANS, MONO } from './skyhud.js';

const P = 69, FALL = 3.5;                                 // hours: his period, and his time down (and up)
// the two sounds this scene must meet, as the film's sound track places them (change these if that file changes)
const WINK = -0.15;                                       // the wink tone: seconds from the WORD "catches" (sounds.yaml: word:he catches it|catches, shift -0.15)
const TICK = { before: 3.0, every: 0.5 };                 // the ticks: from 3 s before the line "set a clock by it", one every 0.5 s
// the ladder, brightest first: [star, the name on screen, steps above Algol in his words]
const LADDER = [['Mirfak', 'Mirfak', 2], ['Almach', 'Almach', 1], ['Gam Cas', 'Gamma Cassiopeiae', 0.5], [null, 'ALGOL', 0], ['Markab', 'Markab', 0],
  ['Caph', 'Caph', 0], ['Schedar', 'Schedar', -1], ['Sheratan', 'Sheratan', -1], ['Eps Per', 'Epsilon Persei', -2], ['Bet Tri', 'Beta Trianguli', -2]];
// where each name sits beside its star on the sky: [dx, dy]
const SIDE = { Mirfak: [-16, 6], Almach: [16, -10], Schedar: [18, 2], Sheratan: [16, -12], Markab: [16, -10], Caph: [16, -12], 'Gam Cas': [-16, 10], 'Eps Per': [16, 8], 'Bet Tri': [12, 20] };
const dip = h => { const n = Math.max(0, Math.round(h / P)); return Math.max(0, 1 - Math.abs(h - n * P) / FALL); };   // 0 full light .. 1 the least, at every 69th hour
const byEye = h => 2 + 2 * Math.round(dip(h) * 4) / 4;    // what an eye can write down: half-magnitude classes, second to fourth
// the print of his letter: its frame, the scan's size, and the words on it as underlines in the scan's pixels [x0, x1, y]
const FRAME = { x: 742, y: 86, w: 484, h: 250 }, PAGE = { w: 1172, h: 1600 }, NAME = [[885, 1070, 346], [165, 240, 394]], YORK = [[790, 1060, 698]];

export function make(ctx) {
  const len = ctx.shot.t1 - ctx.shot.t0;
  const { scene, sky, lamp, ring } = ground({ limit: 6.0 });
  sky.milkyWay({ gain: 1.6 });
  const camera = new THREE.PerspectiveCamera(60, ctx.W / ctx.H, 0.1, 9000), page = picture('goodricke_1783_p474.jpg'), face = picture('goodricke_scouler.jpg'), LST = lstDeg(SITE.utc, SITE.lon);
  const figs = [sky.lines(PERSEUS, { opacity: 0.3 }), sky.lines(CASSIOPEIA, { opacity: 0.3 })];
  const lamps = GOODRICKE.map(n => sky.lamp(n, { color: 0xdfeaff }));
  // the lines, and the words inside the long one (shares of the line, from the pauses in the real voice)
  // (e1 is held at least 1.4 s after t1: the second Algol take has no gap before "Then a kid in York", the film's "A hundred
  // and thirteen years go by" was squeezed to 0.02 s, and the sky's wheel below divided by a negative number and never came
  // round, so Algol stayed off the screen for the whole shot; found by the stuck-region check, 2026-11-14)
  const t1 = lineAt(ctx, 'A hundred and thirteen'), e1 = Math.max(lineEnd(ctx, 'A hundred and thirteen'), t1 + 1.4);
  const t2 = lineAt(ctx, 'a teenager named John Goodricke'), d2 = lineEnd(ctx, 'a teenager named John Goodricke') - t2;
  const tTeen = t2 + 0.22 * d2, tName = t2 + 0.316 * d2, tCompare = t2 + 0.69 * d2, tAround = t2 + 0.953 * d2;
  const t3 = lineAt(ctx, 'he catches it'), e3 = lineEnd(ctx, 'he catches it'), tWink = wordAt(ctx, 'he catches it', 'catches', { frac: 0.6 }) + WINK;
  const t4 = lineAt(ctx, 'Algol fades for nearly'), e4 = lineEnd(ctx, 'Algol fades for nearly');
  const t5 = lineAt(ctx, 'set a clock by it'), e5 = lineEnd(ctx, 'set a clock by it'), tPeriod = t5 + 0.25 * (e5 - t5), tick0 = t5 - TICK.before;
  // the nine light in Goodricke's order while the narrator says he compares them
  const gap = (tAround - 0.2 - tCompare) / (GOODRICKE.length - 1), lit = (name, u) => ramp(u, tCompare + GOODRICKE.indexOf(name) * gap, tCompare + GOODRICKE.indexOf(name) * gap + 0.35);
  // The clock of the model, in hours from the middle of the first, slow wink, which sits on the first tick: it climbs
  // back in four ticks. Then periods of three ticks each, time running fast between winks and slow through them, so
  // every later wink also lands on a tick.
  const SMOOTH = !!ctx.shot.smooth_dial, HOLD = !!ctx.shot.hold_portraits;
  // `down_at`, `up_at` (shot params, the music videos; cpuchip 2026-11-16: "the down it goes and up it comes, the
  // wink shudders ... the lower right corner graph can display for the down it goes, and up it comes as the first wink so
  // it doesnt go down then up half then down again"): the model's first, slow wink IS the sung one. Its light starts down
  // on "Down", is least on "up", and is back as long again after; the catch's own dip is not added, the graph is up before
  // the light starts down, and the fast clock runs on from that wink's end. Before this the catch dipped on "Down", came
  // half back on "up", and the model's own first wink took it down again on "clock" (A 1:02.4, B 0:53.9).
  // `dial_wink_at` (with them): the dial's next wink, its hand at the top, lands there (one turn's seconds follow from it).
  const SUNG = ctx.shot.down_at_t !== undefined && ctx.shot.up_at_t !== undefined;
  const tDown = SUNG ? ctx.shot.down_at_t - ctx.shot.t0 : 0, tUp = SUNG ? ctx.shot.up_at_t - ctx.shot.t0 : 0;
  const RATE = SUNG ? FALL / (tUp - tDown) : FALL / (4 * TICK.every), uFast = SUNG ? 2 * tUp - tDown : tick0 + 4 * TICK.every, WARP = 0.8;
  const T = SUNG && ctx.shot.dial_wink_at_t !== undefined ? ctx.shot.dial_wink_at_t - ctx.shot.t0 - uFast : ctx.shot.dial_period || 3 * TICK.every;   // dial_period (a shot param): seconds a turn, 1.5 by default (three ticks)
  const hours = u => {
    if (u <= uFast) return SUNG ? (u - tUp) * RATE : (u - tick0) * RATE;
    const x = (u - uFast) / T; return Math.max(FALL + (u - uFast) * RATE, P * (x - WARP * Math.sin(2 * Math.PI * x) / (2 * Math.PI)));
  };
  // the model's winks after the clock speeds up (each time the dial's hand passes the top): in the music videos (smooth_dial)
  // a ring goes out from Algol at each, and the lamp dims further, so "You could set a clock by Algol" is seen, not only read
  const WT = []; if (SMOOTH) { let n0 = Math.floor(hours(uFast) / P); for (let x = uFast; x < len + 1; x += 0.01) { const n = Math.floor(hours(x) / P); if (n > n0 && n >= 1) WT.push(x); n0 = n; } }
  const steps = [[-4.6, 2]]; for (let h = -4.6, last = 2; h < 4.2 * P; h += 1 / 64) { const v = byEye(h); if (v !== last) { steps.push([h, v]); last = v; } }
  const caught = u => ramp(u, tWink - 0.06, tWink + 0.18, t4 - 0.9, t4 - 0.15);   // "And one night, he catches it": down with the sound, and back
  // what the dial shows: the hours since the last wink, read only on the ticks (so its hand steps with them)
  const read = u => { const h = hours(tick0 + TICK.every * Math.floor((u - tick0) / TICK.every)), n = Math.round(h / P), hit = n >= 1 && Math.abs(h - n * P) < 0.6;
    return { hit, cnt: hit ? P : h <= 0 ? 0 : h - P * Math.floor(h / P + 1e-6) }; };
  return {
    scene, camera,
    update(u, { t, fx }) {
      sky.orient(SITE.lat, LST - 46 * (1 - ease((u - 0.1) / (e1 - 0.1))));   // the sky wheels while the years run, then stands still
      const k = ease((u - 0.3) / (tTeen - 0.8)), pan = u / len;           // open out from Perseus to the whole neighbourhood, and keep panning
      camera.fov = 46 + 24 * k; camera.updateProjectionMatrix();
      aim(camera, new THREE.Vector3(0, 1.25, 0), 71 - 1.5 * k + 2.5 * pan, 44 + 17 * k);   // (this aim also keeps the planet that is in the Milky Way photograph, near Phi Aquarii, out of the top right corner)
      sky.follow(camera, t);
      const h = hours(u), d = SUNG ? dip(h) : Math.max(caught(u), dip(h)), wide = 0.6 + 0.4 * k;
      lamp.userData.setMag(FULL_MAG + 1.9 * d, 1.5 * (1 - 0.6 * d));
      if (SMOOTH) lamp.material.opacity *= Math.max(0.12, 1 - 0.85 * d);
      ring.scale.setScalar(1 + 0.5 * k); ring.material.opacity = 0.75 + 0.2 * Math.sin(u * 2.2);
      GOODRICKE.forEach((n, i) => lamps[i].userData.setMag(sky.mag(n) - 0.6, 0.9 * lit(n, u)));
      figs.forEach(f => { f.material.opacity = 0.34 * wide * (1 - 0.5 * ramp(u, tCompare, tAround)); });
      fx.hud = 0; fx.aberr = 0; fx.grain = 0.025; fx.bloom = 0.78; fx.vignette = 0.42; fx.exposure = 1.08; fx.black = curtain(u, len);
      fx.overlay = (g) => {
        yearCard(g, String(Math.round(1669 + 113 * ease((u - t1) / (0.8 * (e1 - t1))))), '', ramp(u, 0.1, 0.45));
        type(g, 'John Goodricke, York', 58, 128, { font: `20px ${SANS}`, color: INK, a: 0.92 * ramp(u, tName, tName + 0.5) });
        const pA = at(sky, camera, 'Algol');
        label(g, pA, 'ALGOL', { a: ramp(u, 0.5, 1.0), color: GOLD, dx: 22, dy: 20, size: 19 });
        // `ring_at` (a shot param: the film since 2026-11-21, whose first wink is the narrated one): the ring and its sound go
        // there instead of on "catches"
        const tRing = ctx.shot.ring_at_t !== undefined ? ctx.shot.ring_at_t - ctx.shot.t0 : tWink;
        const ping = (u - tRing) / 0.9;                                   // the catch: a ring of light goes out from it, with the sound
        if (ping > 0 && ping < 1) { g.save(); g.globalAlpha = 0.85 * (1 - ping); g.strokeStyle = GOLD; g.lineWidth = 2.5; g.beginPath(); g.arc(pA.x, pA.y, 18 + 80 * ease(ping), 0, 7); g.stroke(); g.restore(); }
        if (SMOOTH) pings(g, pA, WT, u, { lead: 0.15, r1: 64, a: 0.6 });
        // his letter, cropped to its heading; his name, then the place, underlined on it
        // the portrait first, the letter a second after it, each eased in over a full second (two bright prints must not arrive together)
        // `hold_portraits` (a shot param: the music video, cpuchip 2026-11-14 "keep the scientists portraits up longer"): the
        // portrait stays to the shot's end, a little further left so the nine's names keep clear of it, and leaves with the cross-fade
        const tFace = ctx.shot.portrait_at_t !== undefined ? ctx.shot.portrait_at_t - ctx.shot.t0 : tTeen;   // `portrait_at` (music videos): on "kid"
        const pf = HOLD ? ramp(u, tFace, tFace + 0.8) : ramp(u, tTeen, tTeen + 1.0, tCompare - 0.6, tCompare - 0.1), pa = ramp(u, tTeen + 1.0, tTeen + 2.0, tCompare - 0.6, tCompare - 0.1), go = clamp01((u - tTeen) / (tCompare - tTeen)), z = 1.2 + 0.03 * go, sc = FRAME.w / PAGE.w * z;
        const cx = 612, cy = 461 + 6 * go, dw = PAGE.w * sc, dh = PAGE.h * sc;
        // his portrait, a pastel of about 1785 (admitted on cpuchip's word, 2026-11-13: see assets/algol/credits.json)
        if (face) photo(g, face.im, { x: HOLD ? 112 : 150, y: 168, w: 176, h: 210 }, { a: pf, push: HOLD ? clamp01((u - tFace) / (len - tFace)) : go, fx: 0.5, fy: 0.3, tilt: -0.02, from: 'left',
          label: 'A PORTRAIT · JOHN GOODRICKE', credit: face.c.credit_line });
        if (page) photo(g, page.im, FRAME, { a: pa, push: (z - 1) / 0.10, fx: (cx * sc - FRAME.w / 2) / (dw - FRAME.w), fy: (cy * sc - FRAME.h / 2) / (dh - FRAME.h), from: 'right',
          label: 'HIS LETTER, 1783', credit: page.c.credit_line.split(' · ')[0] });
        const under = (list, t0) => {                                     // a pen's brown line under the words, drawn left to right, kept inside the frame
          if (!page || pa < 0.99) return;
          g.save(); g.beginPath(); g.rect(FRAME.x, FRAME.y, FRAME.w, FRAME.h); g.clip(); g.strokeStyle = '#a8380c'; g.lineWidth = 2.5;
          list.forEach(([x0, x1, y], i) => { const f = ease((u - t0 - 0.3 * i) / 0.4), X = v => FRAME.x + FRAME.w / 2 + (v - cx) * sc, yy = FRAME.y + FRAME.h / 2 + (y - cy) * sc;
            if (f > 0) { g.beginPath(); g.moveTo(X(x0), yy); g.lineTo(X(x0 + (x1 - x0) * f), yy); g.stroke(); } });
          g.restore();
        };
        under(NAME, tName); under(YORK, tName + 1.1);
        // the nine, on the sky: a ring that closes on the star, and its name
        for (const n of GOODRICKE) {
          const a = lit(n, u), p = at(sky, camera, n); if (a <= 0.003 || !p.front) continue;
          g.save(); g.globalAlpha = a * 0.9; g.strokeStyle = ICE; g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y, 10 + 16 * (1 - a), 0, 7); g.stroke(); g.restore();
          label(g, p, LADDER.find(r => r[0] === n)[1], { a, color: INK, dx: SIDE[n][0], dy: SIDE[n][1], size: 15 });
        }
        // the ladder, top right: every star as he judged it, Algol among them
        // (the music videos, smooth_dial: once the graph and the dial carry the story the ladder has done its work and goes,
        // instead of sitting unchanged for fifteen seconds: the stuck-region check, 2026-11-14)
        const lgo = SMOOTH ? 1 - ramp(u, t4 + 2.4, t4 + 3.2) : 1;
        const LX = 934, LY = 150, ROW = 22, la0 = ramp(u, tCompare - 0.1, tCompare + 0.4), la = la0 * lgo;
        type(g, "BRIGHTNESS BY EYE: GOODRICKE'S ORDER", LX + 292, LY - 24, { font: `bold 12px ${MONO}`, color: DIM, a: la, align: 'right' });
        LADDER.forEach(([star, name, step], i) => {
          const a = (star ? lit(star, u) : la0) * lgo, v = star ? 0.5 + 0.2 * step : 0.5 - 0.47 * d, y = LY + i * ROW;
          type(g, name, LX + 150, y, { font: `${star ? '' : 'bold '}14px ${SANS}`, color: star ? INK : GOLD, a, align: 'right', base: 'middle' });
          bar(g, LX + 162, y - 4, 130, v, { a, color: star ? ICE : GOLD, h: 7 });
        });
        // THE GRAPH, as he could draw it: steps by eye. Hours first, then the days of the winks that follow (the last is cut by the shot's end).
        const zz = ease((u - uFast) / 0.9), xr = [-5.5 - 9 * zz, 5.5 + (4.15 * P - 5.5) * zz], ga = SUNG ? ramp(u, tDown - 0.5, tDown) : ramp(u, t4 - 0.2, t4 + 0.4);
        const seen = steps.filter(q => q[0] <= h); seen.push([h, byEye(h)]);
        graph(g, { a: ga, xr, yr: [4.5, 2], series: [{ pts: seen, color: INK, width: 2, mode: 'steps' }], cursor: { x: h, y: byEye(h) },
          labels: { title: "ALGOL'S LIGHT, BY EYE", y: '2nd magnitude, down to about the 4th', x: zz < 0.5 ? 'hours' : 'days' } });
        // the dial: one turn is one period. Its hand moves only on the ticks, and it is at the top, gold, at each wink.
        // `smooth_dial` (a shot param: the music video, where no ticks are heard): the hand turns continuously with the model's
        // own clock, as the graph's cursor does, and glows as it passes the top at each wink
        const da = ramp(u, tick0 - 0.3, tick0), since = (u - tick0) / TICK.every, fr = since - Math.floor(since);
        let now = read(u);
        if (SMOOTH) { const h = Math.max(0, hours(u)), n = Math.round(h / P), off = Math.abs(h - n * P), hit = n >= 1 && off < 0.6; now = { hit, cnt: hit ? P : h - P * Math.floor(h / P + 1e-6), h, glow: n >= 1 ? Math.max(0, 1 - off / 3) : 0 }; }
        const was = read(u - TICK.every);
        if (da > 0.003) {
          const f1 = now.cnt / P, f0 = u < tick0 + TICK.every ? f1 : was.cnt / P, turn = ((f1 - f0) % 1 + 1) % 1, kick = SMOOTH ? now.glow : u < tick0 ? 0 : Math.max(0, 1 - fr / 0.16);
          const th = SMOOTH ? (now.h / P) * Math.PI * 2 : (f1 - turn * (1 - ease(fr / 0.14))) * Math.PI * 2, cxx = 812, cyy = 590, r = 34, col = now.hit ? GOLD : INK;
          g.save(); g.globalAlpha = da; g.strokeStyle = col; g.lineWidth = 1.5 + 1.5 * kick; g.beginPath(); g.arc(cxx, cyy, r + 1.5 * kick, 0, 7); g.stroke();
          g.lineWidth = 2.5; g.beginPath(); g.moveTo(cxx, cyy); g.lineTo(cxx + Math.sin(th) * r * 0.74, cyy - Math.cos(th) * r * 0.74); g.stroke();
          g.fillStyle = GOLD; g.beginPath(); g.moveTo(cxx, cyy - r + 7); g.lineTo(cxx - 5, cyy - r - 4); g.lineTo(cxx + 5, cyy - r - 4); g.fill(); g.restore();   // the mark at the top: the wink
          type(g, `${Math.floor(now.cnt / 24)} d ${String(Math.floor(now.cnt % 24 + 1e-6)).padStart(2, '0')} h`, cxx, cyy + r + 24, { font: `15px ${MONO}`, color: col, a: da, align: 'center' });
          type(g, 'one turn: 2 d 21 h', cxx, cyy + r + 42, { font: `11px ${MONO}`, color: DIM, a: da * ramp(u, tPeriod, tPeriod + 0.5), align: 'center' });
        }
        const fa = [ramp(u, tWink + 0.25, tWink + 0.7), ramp(u, t3 + 0.45 * (e3 - t3), t3 + 0.45 * (e3 - t3) + 0.5), ramp(u, t4 + 0.3 * (e4 - t4), t4 + 0.3 * (e4 - t4) + 0.5), ramp(u, tPeriod, tPeriod + 0.5)];
        facts(g, ['12 November 1782', 'second to about the fourth magnitude', '3½ h down, 3½ h up', '2 d 21 h'], { a: 1, as: fa, source: ' ' });
        facts(g, [], { a: fa[0], source: 'Phil. Trans. 1783; Source Book 1929' });
      };
    },
  };
}
