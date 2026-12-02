// COLD OPEN (script: "There is a star that winks at you."). A hill at night, two small figures, the real sky with the
// Milky Way photograph across it. One star has a thin ring. The clock runs fast through days and the star dims and
// comes back, twice (a wink tone lands on each: sounds.yaml); its light draws itself in the corner, the first sight of
// THE GRAPH. As Medusa is named, an 1825 star card of Perseus holding her head arrives as a print, pushed in on the
// monster's forehead, where the card letters "Algol". Then the question, the years it took, and "a twist".
import * as THREE from 'three';
import { ground, aim, at, picture, ALGOL_AZ, FULL_MAG, winksAt, winkLight, lampLight, pings } from './algolfilm.js';
import { MODERN, PERIOD_H, light, magOf } from './algolkit.js';
import { curtain, ramp, ease, lineAt, lineEnd, graph, clock, label, title, type, photo, GOLD, INK, DIM, MONO, SERIF, W, H } from './skyhud.js';

export function make(ctx) {
  const len = ctx.shot.t1 - ctx.shot.t0;
  const { scene, sky, lamp, ring } = ground({ limit: 6.4 });
  const mw = sky.milkyWay({ gain: 1.7 });
  const camera = new THREE.PerspectiveCamera(56, ctx.W / ctx.H, 0.1, 9000);
  const tDim = lineAt(ctx, 'goes dim'), tName = lineAt(ctx, 'Its name is Algol'), tNameEnd = lineEnd(ctx, 'Its name is Algol'), tWhy = lineAt(ctx, 'why does it wink'),
    tYears = lineAt(ctx, 'three hundred and fifty'), tYearsEnd = lineEnd(ctx, 'three hundred and fifty');
  // the fast clock: one period every 10 s of film, the first deepest moment 1.3 s into "it goes dim" (where the wink tone is)
  const RATE = PERIOD_H / 10, hoursAt = u => (u - (tDim + 1.3)) * RATE;
  const curve = []; for (let i = 0; i <= 600; i++) { const h = -34 + i / 600 * 190; curve.push([h, light(MODERN, h / PERIOD_H)]); }
  const card = picture('perseus_urania.jpg');
  const tMedusa = tName + (tNameEnd - tName) * 0.30, tCardOut = tWhy - 0.2;   // "It sits in the head of Medusa" begins about a third of the way through that line
  const tTwist = tYears + (tYearsEnd - tYears) * 0.74;                        // "And the answer has a twist."
  // the music videos: after the corner's clock has gone, Algol winks on the song's words (`winks`), and its light dips as
  // the eye sees it (lampLight); the film keeps its own lamp
  const WINKS = winksAt(ctx), VIVID = WINKS.length > 0;
  return {
    scene, camera,
    update(u, { t, fx }) {
      const k = ease(u / len);
      camera.fov = 60 - 8 * k; camera.updateProjectionMatrix();
      aim(camera, new THREE.Vector3(0, 1.25, 0), ALGOL_AZ - 8 + 7 * k, 19 + 2.5 * k);   // Algol stays under the top edge, the two figures above the bottom one
      sky.follow(camera, t);
      const hrs = hoursAt(u), fClock = light(MODERN, hrs / PERIOD_H);
      const f = VIVID ? fClock + (winkLight(WINKS, u) - fClock) * ramp(u, tMedusa - 0.6, tMedusa) : fClock;
      if (VIVID) lampLight(lamp, f, 1.35); else lamp.userData.setMag(magOf(f, FULL_MAG), 1.35);
      ring.material.opacity = 0.35 + 0.5 * ramp(u, 0.6, 1.8) * (0.75 + 0.25 * Math.sin(u * 2.2));
      if (mw) mw.material.uniforms.uGain.value = 1.2 + 0.7 * ramp(u, 0.2, 3.0);
      fx.hud = 0; fx.aberr = 0; fx.grain = 0.02; fx.bloom = 0.8; fx.vignette = 0.36; fx.exposure = 1.08; fx.black = curtain(u, len, 1.3, 0.35);
      fx.overlay = (g) => {
        const p = at(sky, camera, 'Algol');
        if (VIVID) pings(g, p, WINKS, u);
        label(g, p, 'ALGOL', { a: ramp(u, tName, tName + 0.5), color: GOLD, dx: 26, dy: -22, size: 20 });
        // the star card: Perseus with the head of Medusa, and Algol lettered on her forehead
        const ca = ramp(u, tMedusa, tMedusa + 0.7, tCardOut, tCardOut + 0.5);
        if (card) {
          photo(g, card.im, { x: 842, y: 150, w: 372, h: 300 }, { a: ca, push: (u - tMedusa) / 6, fx: 0.47, fy: 0.62, tilt: 0.022, from: 'right',
            label: "A STAR CARD · URANIA'S MIRROR, 1825", credit: 'Sidney Hall · Library of Congress' });
          type(g, 'Perseus, holding the head of Medusa', 1028, 132, { font: `italic 17px ${SERIF}`, color: INK, a: ca, align: 'center' });
        }
        const tDemonL = ctx.shot.demon_at_t !== undefined ? ctx.shot.demon_at_t - ctx.shot.t0 : tMedusa + 2.6;   // `demon_at` (music videos): on the sung word
        label(g, p, 'the "Demon Star"', { a: ramp(u, tDemonL, tDemonL + 0.6, tWhy - 0.4, tWhy), color: INK, dx: 26, dy: 4, size: 15 });
        // the corner: the clock, and the light so far (gone before the card needs the right side)
        const a = ramp(u, tDim - 1.0, tDim - 0.3, tMedusa - 0.5, tMedusa + 0.1), h0 = hoursAt(tDim - 0.3);
        const seen = curve.filter(q => q[0] >= h0 && q[0] <= hrs);
        graph(g, { a, xr: [h0, h0 + 110], yr: [0.2, 1.05], series: [{ pts: seen, color: INK, width: 2 }], cursor: { x: hrs, y: fClock },
          labels: { title: "ALGOL'S LIGHT", x: 'days, sped up' } });
        clock(g, 812, 590, 34, Math.max(0, hrs - h0), { a, color: INK });
        const OUT = VIVID ? 0.9 : 0;   // the music videos cross-fade into the next shot: the type leaves with it, not before
        title(g, 'Why does it wink?', { a: ramp(u, tWhy, tWhy + 0.6, len - 1.0 + OUT, len - 0.4 + OUT), y: 250, size: 62 });
        // the years it took: a rule from 1669 to 2012 with the findings as ticks
        const ya = ramp(u, tYears, tYears + 0.7, len - 1.0 + OUT, len - 0.4 + OUT), x0 = 250, x1 = 1030, yy = 318, X = y => x0 + (y - 1669) / (2012 - 1669) * (x1 - x0);
        if (ya > 0.003) {
          g.save(); g.globalAlpha = ya * 0.8; g.strokeStyle = GOLD; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0, yy); g.lineTo(x0 + (x1 - x0) * ease((u - tYears) / 2.6), yy); g.stroke();
          [1669, 1783, 1880, 1889, 1910, 1955, 1967, 2012].forEach((y, i) => { if (u > tYears + 0.3 + i * 0.3) { g.beginPath(); g.moveTo(X(y), yy - 7); g.lineTo(X(y), yy + 7); g.stroke(); } });
          g.restore();
          type(g, '1669', x0, yy + 30, { font: `15px ${MONO}`, color: DIM, a: ya, align: 'center' });
          type(g, '2012', x1, yy + 30, { font: `15px ${MONO}`, color: DIM, a: ya * ramp(u, tYears + 2.3, tYears + 2.8), align: 'center' });
          // the twist: the rule kinks at 1955, where the answer turns over
          const tw = ramp(u, tTwist, tTwist + 0.5);
          if (tw > 0.003) { const xt = X(1955); g.save(); g.globalAlpha = ya * tw; g.strokeStyle = '#ff6b5e'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(xt - 16, yy - 18 * tw); g.lineTo(xt, yy + 16 * tw); g.lineTo(xt + 16, yy - 18 * tw); g.stroke(); g.restore();
            type(g, 'a twist', xt, yy - 30, { font: `italic 18px ${SERIF}`, color: '#ff6b5e', a: ya * tw, align: 'center' }); }
        }
      };
    },
  };
}
