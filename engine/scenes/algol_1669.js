// 1669 (script: "An astronomer named Montanari notices something odd." / "Some years, Algol looks bright. Some years, it
// does not." / "And nobody can find a pattern."). From where FIND IT stopped, the camera pushes in on Algol, not so far
// that the sky is lost: the stars and the Milky Way stay, under the warm tone of an old page, and Algol stays a star.
// This year's model is all anyone had: a dot, and a question mark. The real page comes in beside it: page 474 of the
// Philosophical Transactions for 1783, where John Goodricke quotes the Latin through which the 1669 report reaches us,
// and the words being told are underlined on it as they come. Three year cards (Maraldi's years, from the same Latin):
// 1692 and 1693, almost no change; 1694, now of the fourth magnitude, now of the third, now of the second.
// No graph: nobody had timed anything yet.
import * as THREE from 'three';
import { altAz } from './starkit.js';
import { ground, aim, at, picture, PERSEUS, FULL_MAG, ALGOL_AZ } from './algolfilm.js';
import { curtain, ramp, ease, clamp01, lineAt, lineEnd, yearCard, facts, type, photo, GOLD, INK, DIM, SERIF, SANS, MONO } from './skyhud.js';

// the print: its frame on the layer, and the piece of the page (in the scan's own pixels, 1172 x 1600) it is centred on
const FRAME = { x: 664, y: 100, w: 558, h: 232 }, PAGE = { w: 1172, h: 1600 };
// the words on the page, as underlines in the scan's pixels [x0, x1, y]
const LATIN = { montanari: [[600, 795, 1128], [300, 855, 1176]], steady: [[745, 1075, 1222], [160, 295, 1268]], y1694: [[440, 520, 1268], [160, 695, 1316]] };

export function make(ctx) {
  const len = ctx.shot.t1 - ctx.shot.t0;
  const { scene, sky, lamp, ring } = ground({ limit: 6.3 });
  const mw = sky.milkyWay({ gain: 1.7 }), page = picture('goodricke_1783_p474.jpg');
  const camera = new THREE.PerspectiveCamera(60, ctx.W / ctx.H, 0.1, 9000);
  const per = sky.lines(PERSEUS, { opacity: 0.85 });
  // a little of the page's warmth in the dark between the stars (round 1 used far more of this and lost the sky to it)
  const paper = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 16), new THREE.MeshBasicMaterial({ color: 0x5a3c1c, side: THREE.BackSide,
    transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  paper.renderOrder = -9; paper.frustumCulled = false; scene.add(paper);
  const fa = (ALGOL_AZ - 4) * Math.PI / 180, POS = new THREE.Vector3(Math.cos(fa) * 5.6, 1.25, Math.sin(fa) * 5.6);   // where FIND IT stood
  const star = altAz(sky.dir('Algol')), FROM = { az: 52, alt: 25.5, fov: 60.5 }, TO = { az: star.az + 10.1, alt: star.alt - 1.0, fov: 22 };   // TO: Algol left of the middle, the page on the right
  // the narrator's three lines, and the words inside them (shares of each line, from the pauses in the real voice)
  const t1 = lineAt(ctx, 'Sixteen sixty-nine'), e1 = lineEnd(ctx, 'Sixteen sixty-nine'), tWho = t1 + 0.46 * (e1 - t1), tOdd = t1 + 0.69 * (e1 - t1);
  const t2 = lineAt(ctx, 'Some years, Algol looks bright'), e2 = lineEnd(ctx, 'Some years, Algol looks bright'), tNot = t2 + 0.57 * (e2 - t2);
  const t3 = lineAt(ctx, 'nobody can find a pattern');
  // the year cards: when each begins, and the three steps of 1694 (fourth, third, second magnitude)
  const Y = [t2 + 0.1, t2 + 0.27 * (e2 - t2), tNot], S = [tNot, tNot + 0.8, tNot + 1.6], tQuote = tOdd + 0.9;
  const step = (u, a) => ease((u - a) / 0.3);
  // `cycle_1694` (a shot param: the music videos, where "Nobody could find a pattern / Nobody understood at all" are sung
  // over this scene after the film's lines run out, cpuchip 2026-11-14 "segments stagnate"): 1694's own record, "now of
  // the fourth magnitude, now of the third, now of the second", goes on being shown, in no order and at no beat, to the
  // shot's end. Only the three magnitudes the record names; the rhythm is ours and is meant to have no pattern.
  const SEQ = [];
  if (ctx.shot.cycle_1694) {
    const mags = [4.0, 3.0, 4.0, FULL_MAG, 3.0, FULL_MAG, 4.0, 3.0, FULL_MAG, 4.0, FULL_MAG, 3.0], gaps = [1.3, 0.75, 1.6, 1.05, 0.7, 1.45, 0.9, 1.25, 0.8, 1.5, 1.1, 0.95];
    for (let tt = S[2] + 1.5, i = 0; tt < len - 1.0; tt += gaps[i % gaps.length], i++) SEQ.push([tt, mags[i % mags.length]]);
  }
  const magAt = u => {
    let m = FULL_MAG + 1.2 * ramp(u, tOdd + 0.3, tOdd + 0.8, tOdd + 1.2, tOdd + 1.7)      // "something odd": fainter for a moment, by an amount nobody recorded
      + (4.0 - FULL_MAG) * step(u, S[0]) - 1.0 * step(u, S[1]) - (3.0 - FULL_MAG) * step(u, S[2]);
    let prev = FULL_MAG; for (const [ts, mg] of SEQ) { m += (mg - prev) * step(u, ts); prev = mg; }
    return m;
  };
  const named = u => { const last = SEQ.filter(q => q[0] <= u).pop(); return last ? (last[1] > 3.5 ? 0 : last[1] > 2.5 ? 1 : 2) : null; };
  return {
    scene, camera,
    update(u, { t, fx }) {
      const k = ease((u - 0.25) / (tOdd - 0.25)), q = 1 - (1 - k) * (1 - k), slow = Math.max(0, u - tOdd) / (len - tOdd);
      camera.fov = FROM.fov * Math.pow(TO.fov / FROM.fov, k) - 1.2 * slow; camera.updateProjectionMatrix();   // the push, then a creep that never stops
      aim(camera, POS, FROM.az + (TO.az - FROM.az) * q + 0.2 * slow, FROM.alt + (TO.alt - FROM.alt) * q);
      sky.follow(camera, t); paper.position.copy(camera.position);
      const warm = ramp(u, 0.5, tOdd - 0.6);
      paper.material.opacity = 0.13 * warm;
      if (mw) mw.material.uniforms.uGain.value = 1.7 - 0.4 * warm;       // closer in, the photograph's own grain would show: ease it back, the catalogue's stars carry the sky
      per.material.opacity = 0.85 * (1 - ramp(u, 0.4, 2.4)); ring.material.opacity = 0.95 * (1 - ramp(u, 0.8, 3.0)); ring.scale.setScalar(1.1);
      const m = magAt(u);
      lamp.userData.setMag(m, 1.5 * Math.pow(10, -0.22 * (m - FULL_MAG)));
      fx.hud = 0; fx.aberr = 0; fx.grain = 0.03 + 0.02 * warm; fx.bloom = 0.8; fx.vignette = 0.36 + 0.14 * warm; fx.exposure = 1.08;
      fx.mono = 0.72 * warm; fx.monoTint = [0.80, 0.63, 0.43]; fx.black = curtain(u, len);
      fx.overlay = (g) => {
        yearCard(g, '1669', '', ramp(u, t1, t1 + 0.5));
        type(g, 'Geminiano Montanari', 58, 128, { font: `20px ${SANS}`, color: INK, a: 0.92 * ramp(u, tWho, tWho + 0.5) });
        type(g, 'A star that changed was a curiosity.', 58, 158, { font: `italic 19px ${SERIF}`, color: INK, a: 0.9 * ramp(u, t3, t3 + 0.5) });
        // the model: a dot and a question mark, beside the star and never on it
        const p = at(sky, camera, 'Algol'), grow = ramp(u, t3 + 0.2, t3 + 0.7), settled = ramp(u, tOdd - 0.3, tOdd + 0.2);
        type(g, '?', p.x + 62, p.y - 6, { font: `italic ${Math.round(104 + 34 * grow)}px ${SERIF}`, color: GOLD, a: (0.8 + 0.2 * grow) * ramp(u, tOdd + 0.2, tOdd + 0.7), base: 'middle', shadow: 18 });
        // the year cards, under the star
        ['1692', '1693', '1694'].forEach((y, i) => {
          const on = ramp(u, Y[i], Y[i] + 0.25), now = i < 2 ? 1 - ramp(u, Y[i + 1], Y[i + 1] + 0.25) : 1, x = p.x + (i - 1) * 104, yy = p.y + 128;
          if (on <= 0.003) return;
          g.save(); g.globalAlpha = on * (0.4 + 0.6 * now); g.fillStyle = 'rgba(10,8,6,0.45)'; g.fillRect(x - 44, yy - 20, 88, 40);
          g.strokeStyle = now > 0.5 ? GOLD : DIM; g.lineWidth = 1.5; g.strokeRect(x - 44, yy - 20, 88, 40); g.restore();
          type(g, y, x, yy + 1, { font: `bold 22px ${MONO}`, color: now > 0.5 ? GOLD : INK, a: on * (0.5 + 0.5 * now), align: 'center', base: 'middle' });
        });
        const mg = ['fourth magnitude', 'third magnitude', 'second magnitude'], jn = named(u), j = jn !== null ? jn : u >= S[2] ? 2 : u >= S[1] ? 1 : 0;
        const near = SEQ.reduce((d, q) => Math.min(d, Math.abs(u - q[0]) / 0.2), 1);   // the word blinks as each change lands
        type(g, u < Y[2] ? 'almost no change' : mg[j], p.x, p.y + 176, { font: `16px ${MONO}`, color: INK, align: 'center',
          a: ramp(u, Y[0] + 0.1, Y[0] + 0.4) * (0.5 + 0.5 * Math.min(1, Math.abs(u - Y[2]) / 0.2, Math.abs(u - S[1]) / 0.2, Math.abs(u - S[2]) / 0.2, near)) });
        // the printed page, cropped to the Latin; it drifts down the lines as they are told
        // (cycle_1694, the music videos: the page goes on closing in on the 1694 line while the song holds here; the stuck-region check
        // found it frozen for ten seconds, 2026-11-14)
        const CYC = SEQ.length > 0, after = CYC ? ease((u - S[2]) / Math.max(1, len - S[2])) : 0;
        const pa = ramp(u, tOdd, tOdd + 0.6), go = (u - tOdd) / (len - tOdd), z = 1.2 + 0.03 * go + 0.16 * after, sc = FRAME.w / PAGE.w * z;
        const cx = 612 - 40 * after, cy = 1140 + 80 * ease((u - tQuote) / (S[2] - tQuote)) + 70 * after, dw = PAGE.w * sc, dh = PAGE.h * sc;
        if (page) photo(g, page.im, FRAME, { a: pa, push: (z - 1) / 0.10, fx: (cx * sc - FRAME.w / 2) / (dw - FRAME.w), fy: (cy * sc - FRAME.h / 2) / (dh - FRAME.h), from: 'right',
          label: 'THE PRINTED PAGE · PHILOSOPHICAL TRANSACTIONS, 1783', credit: page.c.credit_line.split(' · ')[0] });
        type(g, 'How the 1669 report reaches us: in Latin, quoted in John Goodricke’s letter.', FRAME.x + FRAME.w / 2, FRAME.y + FRAME.h + 64,
          { font: `13px ${SANS}`, color: INK, a: 0.85 * ramp(u, tOdd + 0.5, tOdd + 1.0) * (page ? 1 : 0), align: 'center' });
        const under = (list, t0, a) => {                                  // a line under the words, drawn left to right, kept inside the frame
          if (!page || pa < 0.99 || a <= 0.003) return;
          g.save(); g.beginPath(); g.rect(FRAME.x, FRAME.y, FRAME.w, FRAME.h); g.clip(); g.globalAlpha = clamp01(a); g.strokeStyle = '#a8380c'; g.lineWidth = 2.5;   // a pen's brown on the paper (gold does not show on it)
          list.forEach(([x0, x1, y], i) => { const f = ease((u - t0 - 0.25 * i) / 0.45), X = v => FRAME.x + FRAME.w / 2 + (v - cx) * sc, yy = FRAME.y + FRAME.h / 2 + (y - cy) * sc;
            if (f > 0) { g.beginPath(); g.moveTo(X(x0), yy); g.lineTo(X(x0 + (x1 - x0) * f), yy); g.stroke(); } });
          g.restore();
        };
        under(LATIN.montanari, tQuote, 1 - 0.55 * ramp(u, Y[0], Y[0] + 0.4)); under(LATIN.steady, Y[0], 1 - 0.55 * ramp(u, Y[2], Y[2] + 0.4)); under(LATIN.y1694, Y[2], 1);
        // bottom left: Montanari's finding, then Maraldi's years under it as they pass (the lines above make room)
        const r1 = ramp(u, Y[0] - 0.2, Y[0] + 0.2), r2 = ramp(u, Y[2] - 0.2, Y[2] + 0.2), f = { font: `17px ${MONO}`, color: INK };
        type(g, '"of different magnitudes in different years"', 58, 638 - 26 * (r1 + r2), { ...f, a: ramp(u, tQuote, tQuote + 0.5) });
        type(g, 'Maraldi, 1692 and 1693: almost no change', 58, 638 - 26 * r2, { ...f, a: ramp(u, Y[0], Y[0] + 0.5) });
        type(g, '1694: now of the fourth magnitude, now of the third, now of the second', 58, 638, { ...f, a: ramp(u, Y[2] + 0.1, Y[2] + 0.5) });
        facts(g, [], { a: ramp(u, tQuote, tQuote + 0.5) * settled, source: "Clerke 1902; Goodricke 1783, quoting Du Hamel (Du Hamel's Latin, our translation)" });
      };
    },
  };
}
