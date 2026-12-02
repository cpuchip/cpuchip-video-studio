// BACK HOME (script: "So if you find the Demon Star tonight, remember."): the film's last scene. The hill of the
// opening, the Milky Way photograph overhead, the two figures, Algol ringed. A real star card of 1825 (Perseus holding
// Medusa's head, "Algol" lettered on it) comes in pushed in on the monster and tilts away on "It is not a demon"; a
// round inset counts in the three stars; Algol winks, and in the inset the faint star slides across the bright one at
// the same instant (one phase drives the lamp, the inset and the graph). The wink's light travels down to the two
// figures. At "Go on. Wink back." Algol winks again, one whole turn of the pair after the first, and the small figure
// hops and waves both arms at it, the grown-up joining in.
import * as THREE from 'three';
import { ground, aim, at, picture, ALGOL_AZ, FULL_MAG, winksAt, winkLight, lampLight, pings } from './algolfilm.js';
import { MODERN, light, magOf, places, EARTH } from './algolkit.js';
import { screen } from './starkit.js';
import { curtain, ramp, ease, lineAt, lineEnd, graph, label, facts, tag, type, GOLD, ICE, EMBER, INK, DIM, SERIF, MONO } from './skyhud.js';

const A_RGB = [191, 212, 255], B_RGB = [255, 138, 48], C_RGB = [255, 241, 220];
const CARD_ALGOL = { x: 0.477, y: 0.586 };   // where the card letters "Algol" (credits.json: near 915, 787 of 1920 x 1344)

// a star as a flat disc with a darker edge and a little glow (the inset is a drawing, and says so)
function disc(g, x, y, r, rgb, a) {
  if (a <= 0.003) return;
  g.save(); g.globalAlpha = a;
  const gl = g.createRadialGradient(x, y, r * 0.8, x, y, r * 2.1); gl.addColorStop(0, `rgba(${rgb},0.32)`); gl.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 2.1, 0, 7); g.fill();
  g.fillStyle = `rgb(${rgb})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  const lb = g.createRadialGradient(x, y, r * 0.35, x, y, r); lb.addColorStop(0, 'rgba(0,0,0,0)'); lb.addColorStop(1, 'rgba(0,0,0,0.36)');
  g.fillStyle = lb; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore();
}
// A print pushed in on one part of a picture (skyhud's photo() always fills its frame, so it cannot go closer): the
// frame shows the picture `zoom` times closer than filling it, centred on (fx, fy). Same paper edge and type as photo().
// Returns where the picture's point `mark` {x, y} (0..1) lands on the layer.
function print(g, im, rect, { a = 1, zoom = 1, fx = 0.5, fy = 0.5, tilt = 0, dx = 0, dy = 0, label: lb = '', credit = '', mark = CARD_ALGOL, ring = 0 } = {}) {
  if (!im || a <= 0.003) return null;
  const { w, h } = rect, cx = rect.x + w / 2 + dx, cy = rect.y + h / 2 + dy, s = Math.max(w / im.width, h / im.height) * zoom, dw = im.width * s, dh = im.height * s;
  const ox = Math.min(0, Math.max(w - dw, w / 2 - fx * dw)) - w / 2, oy = Math.min(0, Math.max(h - dh, h / 2 - fy * dh)) - h / 2, mx = ox + mark.x * dw, my = oy + mark.y * dh;
  g.save(); g.globalAlpha = Math.min(1, a); g.translate(cx, cy); g.rotate(tilt);
  g.shadowColor = 'rgba(0,0,0,0.85)'; g.shadowBlur = 26; g.shadowOffsetY = 8; g.fillStyle = '#d8cfba'; g.fillRect(-w / 2 - 7, -h / 2 - 7, w + 14, h + 14); g.shadowColor = 'transparent';
  g.save(); g.beginPath(); g.rect(-w / 2, -h / 2, w, h); g.clip(); g.drawImage(im, ox, oy, dw, dh);
  if (ring > 0.003) { g.globalAlpha = Math.min(1, a) * ring; g.strokeStyle = '#c8321e'; g.lineWidth = 2.5; g.beginPath(); g.arc(mx, my, 6.5 * zoom, 0, 7); g.stroke(); }
  g.restore();
  { const e = Math.min(1, a) * Math.min(1, a) * (3 - 2 * Math.min(1, a)); g.fillStyle = `rgba(6,8,14,${(0.14 + 0.5 * (1 - e) * (1 - e)).toFixed(3)})`; g.fillRect(-w / 2 - 7, -h / 2 - 7, w + 14, h + 14); }   // the veil skyhud.photo uses: a bright print eases in
  type(g, lb, 0, h / 2 + 26, { font: `bold 12px ${MONO}`, color: INK, a: a * 0.95, align: 'center' });
  type(g, credit, 0, h / 2 + 43, { font: `11px ${MONO}`, color: DIM, a: a * 0.9, align: 'center' });
  g.restore();
  return { x: cx + mx * Math.cos(tilt) - my * Math.sin(tilt), y: cy + mx * Math.sin(tilt) + my * Math.cos(tilt) };
}

export function make(ctx) {
  const len = ctx.shot.t1 - ctx.shot.t0;
  const { scene, sky, lamp, ring, ground: hillGroup } = ground({ limit: 6.3 });
  sky.milkyWay({ gain: 1.7 });
  const camera = new THREE.PerspectiveCamera(51, ctx.W / ctx.H, 0.1, 9000), card = picture('perseus_urania.jpg');
  const L = (w, f = 0) => lineAt(ctx, w) + f * (lineEnd(ctx, w) - lineAt(ctx, w));   // a moment part-way through a line
  const tDemon = L('Demon Star tonight', 0.36), tNot = L('It is not a demon'), tIn = L('It is not a demon', 0.3), t1 = L('It is not a demon', 0.38), t2 = L('It is not a demon', 0.6), t3 = L('It is not a demon', 0.8);
  const tWink = L('When it winks'), tLight = L('that light left Algol'), eLight = L('that light left Algol', 1), tEyes = L('with your own eyes'), tTeen = L('with your own eyes', 0.4), tGo = L('Wink back');
  // the two winks are where the wink sounds are (sounds.yaml: 1.0 s and 0.9 s into their lines), and one turn of the pair apart
  // The music videos (`winks`, on the song's words: "that's why it winks", "it's winking at you", "wink back"): the pair's
  // clock runs from wink to wink, so the lamp, the inset and the graph still share one phase, sped up unevenly; after
  // the last wink it runs at its slowest, so no wink comes that the song does not sing.
  const W = winksAt(ctx), VIVID = W.length > 1;
  const tMid = VIVID ? W[0] : tWink + 1.0, tAgain = VIVID ? W[W.length - 1] : tGo + 0.9, PER = tAgain - tMid;
  const slowest = VIVID ? Math.max(...W.slice(1).map((w, i) => w - W[i])) : PER;
  const phaseAt = !VIVID ? (u => (u - tMid) / PER) : (u => {
    if (u <= W[0]) return (u - W[0]) / (W[1] - W[0]);
    for (let i = 0; i + 1 < W.length; i++) if (u <= W[i + 1]) return i + (u - W[i]) / (W[i + 1] - W[i]);
    return W.length - 1 + (u - W[W.length - 1]) / slowest;
  });
  const curve = []; for (let i = 0; i <= 900; i++) { const p = -0.3 + i / 900 * (VIVID ? W.length + 1 : 1.55); curve.push([p, light(MODERN, p)]); }
  // the figures: the small one's pointing arm swings from the shoulder; a second arm for it and one for the grown-up
  // (flat black, like the rest) stay out of sight until the last line
  const { small, big } = hillGroup.userData, arm = small.children[2], black = arm.material, y0 = small.position.y, TH0 = arm.rotation.z, HS = 0.22 * 1.1, HB = 0.22 * 1.75;
  const sh = arm.position.clone().sub(new THREE.Vector3(-Math.sin(TH0), Math.cos(TH0), 0).multiplyScalar(HS)), shL = new THREE.Vector3(-sh.x, sh.y, 0), shB = new THREE.Vector3(-0.15, 1.33, 0);
  const armL = new THREE.Mesh(new THREE.PlaneGeometry(1.1 * 0.07, 1.1 * 0.44), black), armB = new THREE.Mesh(new THREE.PlaneGeometry(1.75 * 0.065, 1.75 * 0.44), black);
  small.add(armL); big.add(armB);
  const swing = (m, s, th, half) => { m.rotation.z = th; m.position.set(s.x - Math.sin(th) * half, s.y + Math.cos(th) * half, 0); };
  const X = new THREE.Vector3(1, 0, 0), E = EARTH(MODERN), U = new THREE.Vector3().crossVectors(E, X);   // the Earth's view of the pair: right, toward us, up
  const head = new THREE.Vector3();

  return {
    scene, camera,
    update(u, { t, fx }) {
      const k = ease(u / len), near = ease((u - tGo + 1.5) / 3);
      camera.fov = 51 + 1.5 * k - 2.2 * near; camera.updateProjectionMatrix();
      // where the opening ended, drifting on; a little closer for the last line. (The music videos pan further, so the twenty
      // seconds on the hill keep moving: the stall chart, 2026-11-14.)
      aim(camera, new THREE.Vector3(0, 1.25, 0), VIVID ? ALGOL_AZ + 0.6 - 5.2 * k : ALGOL_AZ - 1 - 2.5 * k, 21.5 - 0.5 * k);
      sky.follow(camera, t);
      const phase = phaseAt(u), f = light(MODERN, phase);
      // (music videos: the lamp's dips have a fixed width on the sung words; with the phase's own width they lasted under a
      // second where the winks are far apart, and the frame check could not see them)
      if (VIVID) lampLight(lamp, winkLight(W, u), 1.25); else lamp.userData.setMag(magOf(f, FULL_MAG), 1.25);
      ring.material.opacity = 0.35 + 0.5 * ramp(u, 0.5, 1.6) * (0.75 + 0.25 * Math.sin(u * 2.2));
      // the last line: four small hops, both arms waving, and the grown-up's arm going up after a moment
      // `waves` (music videos): the hop and wave on each listed moment, arms down between them, the grown-up joining the last
      const WV = (ctx.shot.waves_t || []).map(x => x - ctx.shot.t0);
      let v = u - tGo - 0.3, hop, joy, up2, upB;
      if (!WV.length) { const n = Math.floor(v / 0.48); hop = v > 0 && n < 4 ? 0.24 * Math.abs(Math.sin(v / 0.48 * Math.PI)) * (1 - 0.2 * n) : 0; joy = ease(v / 0.3); up2 = ease((v - 0.25) / 0.4); upB = ease((v - 0.9) / 0.7); }
      else {
        hop = 0; joy = 0; up2 = 0; upB = 0; let ph = 0;
        WV.forEach((w, i) => {
          const vv = u - w - 0.3, last = i === WV.length - 1, n = Math.floor(vv / 0.48), down = last ? 0 : ease((vv - 2.3) / 0.5);
          if (vv > 0 && n < 4) hop = Math.max(hop, 0.24 * Math.abs(Math.sin(vv / 0.48 * Math.PI)) * (1 - 0.2 * n));
          const j = ease(vv / 0.3) * (1 - down); if (j > joy) { joy = j; ph = vv; }
          up2 = Math.max(up2, ease((vv - 0.25) / 0.4) * (1 - down)); upB = Math.max(upB, ease((vv - 0.9) / 0.7) * (1 - (last ? 0 : down)));
        });
        v = ph;
      }
      small.position.y = y0 + hop;
      swing(arm, sh, TH0 + 0.36 * Math.sin(v * 10.5) * joy, HS);
      swing(armL, shL, Math.PI + (0.55 - Math.PI) * up2 + 0.36 * Math.sin(v * 10.5 + 2.2) * up2, HS); armL.visible = up2 > 0.003;
      swing(armB, shB, Math.PI + (0.5 - Math.PI) * upB + 0.2 * Math.sin(v * 5.2) * upB, HB); armB.visible = upB > 0.003;
      small.updateMatrixWorld(true);
      const pHead = screen(small.localToWorld(head.set(0, 1.12, 0)), camera);
      fx.hud = 0; fx.grain = 0.025; fx.bloom = 0.75 + 0.15 * near; fx.vignette = 0.38; fx.exposure = 1.06 + 0.04 * near; fx.black = curtain(u, len, 0.45, 0.6);

      fx.overlay = (g) => {
        const p = at(sky, camera, 'Algol');
        label(g, p, 'ALGOL', { a: ramp(u, 0.5, 1.1), color: GOLD, dx: 26, dy: -22, size: 20 });
        if (VIVID) pings(g, p, W.slice(0, -1), u);                         // the last wink has its own two rings, below
        // the star card: in as "the Demon Star" is said, pushing in on Medusa's head; away on "It is not a demon"
        const away = ease((u - tNot - 0.25) / 0.55), ca = ramp(u, tDemon, tDemon + 1.1) * (1 - away), push = ease((u - tDemon) / (tNot + 0.8 - tDemon));
        if (card && ca > 0.003) {
          const m = print(g, card.im, { x: 96, y: 150, w: 440, h: 306 }, { a: ca, zoom: 1.12 + 1.5 * push, fx: 0.48, fy: 0.5 + 0.13 * push, tilt: -0.018 - 0.4 * away,
            dx: -46 * (1 - ease(ca + away)) - 110 * away, dy: 90 * away, ring: ramp(u, tDemon + 0.8, tDemon + 1.2) * (0.75 + 0.25 * Math.sin(u * 5)),
            label: "A STAR CARD · URANIA'S MIRROR, 1825", credit: card.c.credit_line });
          const la = ca * ramp(u, tDemon + 0.8, tDemon + 1.3), ang = Math.atan2(m.y - p.y, m.x - p.x);   // the same star, in the sky and on the card
          g.save(); g.globalAlpha = la * 0.6; g.strokeStyle = GOLD; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x + Math.cos(ang) * 24, p.y + Math.sin(ang) * 24); g.lineTo(m.x - Math.cos(ang) * 18, m.y - Math.sin(ang) * 18); g.stroke(); g.restore();
        }
        // the inset: the pair as the Earth sees it, to scale with itself; the third star is drawn nearer than it is
        const ia = ramp(u, tIn, tIn + 0.5, tEyes - 0.3, tEyes + 0.6), cx = p.x + 268, cy = p.y + 158, r = 118, S = 90;
        if (ia > 0.003) {
          const ang = Math.atan2(cy - p.y, cx - p.x);
          g.save(); g.globalAlpha = ia * 0.55; g.strokeStyle = GOLD; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x + Math.cos(ang) * 24, p.y + Math.sin(ang) * 24); g.lineTo(cx - Math.cos(ang) * r, cy - Math.sin(ang) * r); g.stroke();
          g.globalAlpha = ia; g.fillStyle = 'rgba(4,8,18,0.82)'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,210,122,0.6)'; g.lineWidth = 1.4; g.stroke();
          g.beginPath(); g.arc(cx, cy, r - 1, 0, 7); g.clip();
          const pl = places(phase), ox = cx - 8, oy = cy + 26, P = q => ({ x: ox + q.dot(X) * S, y: oy - q.dot(U) * S, z: q.dot(E) });
          const a = P(pl.A), b = P(pl.B), a1 = ia * ramp(u, t1, t1 + 0.3), a2 = ia * ramp(u, t2, t2 + 0.3), a3 = ia * ramp(u, t3, t3 + 0.3), c = { x: cx + 52, y: cy - 68 };
          disc(g, c.x, c.y, 1.73 / 13.66 * S, C_RGB, a3);
          if (b.z > a.z) { disc(g, a.x, a.y, MODERN.rA * S, A_RGB, a1); disc(g, b.x, b.y, MODERN.rB * S, B_RGB, a2); }
          else { disc(g, b.x, b.y, MODERN.rB * S, B_RGB, a2); disc(g, a.x, a.y, MODERN.rA * S, A_RGB, a1); }
          g.restore();
          const num = (s, q, dy, col, a0) => type(g, s, q.x, q.y + dy, { font: `bold 24px ${SERIF}`, color: col, a: a0 * ramp(u, 0, 1, tWink - 0.2, tWink + 0.3), align: 'center' });
          num('1', a, 52, GOLD, a1); num('2', b, 58, EMBER, a2); num('3', c, 38, INK, a3);
          tag(g, 'A MODEL · THE THIRD STAR IS DRAWN CLOSER THAN IT IS', ia * ramp(u, t1, t1 + 0.4));
        }
        // the light of the wink on its way down to the two figures, and its landing
        const la = ramp(u, tLight, tLight + 0.4, eLight - 0.1, eLight + 0.3), s = ease((u - tLight) / (eLight - tLight));
        if (la > 0.003) {
          const x = p.x + (pHead.x - p.x) * s, y = p.y + 20 + (pHead.y - 26 - p.y) * s;
          {   // the light drawn as a wave on its way: the music videos first (cpuchip 2026-11-14: "maybe it could be a wavy line like light
              // ray?"), then the film (draft 8 at 4:03, 2026-11-21: "it should be a wave like the music video"), where it was a dotted line
            const x0 = p.x, y0 = p.y + 20, L = Math.hypot(x - x0, y - y0), nx = -(y - y0) / Math.max(1, L), ny = (x - x0) / Math.max(1, L), lam = 26, A = 5.5;
            g.save(); g.globalAlpha = la * 0.7; g.strokeStyle = 'rgba(214,230,255,1)'; g.lineWidth = 1.6; g.shadowColor = 'rgba(170,200,255,0.9)'; g.shadowBlur = 6; g.beginPath();
            for (let d = 0; d <= L; d += 2) {
              const f = d / Math.max(1, L), amp = A * Math.min(1, d / 30) * Math.min(1, (L - d) / 18 + 0.25);   // eases in at the star, thins at the front
              const off = amp * Math.sin((d / lam - u * 2.2) * Math.PI * 2);   // the crests travel toward the figures
              const px_ = x0 + (x - x0) * f + nx * off, py_ = y0 + (y - y0) * f + ny * off;
              if (d === 0) g.moveTo(px_, py_); else g.lineTo(px_, py_);
            }
            g.stroke(); g.restore(); g.save();
          }
          g.globalAlpha = la; const gr = g.createRadialGradient(x, y, 0, x, y, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(234,240,255,0.8)'); gr.addColorStop(1, 'rgba(234,240,255,0)');
          g.fillStyle = gr; g.beginPath(); g.arc(x, y, 16, 0, 7); g.fill(); g.restore();
          // (music videos: the label rides on the left of the light, clear of the inset on its right: the frame check, 2026-11-14;
          // and it rides with the front only down to 45% of the way, then stays there: at the front it came down onto the facts
          // at the bottom left as the light reached the figures, A 2:52 to 2:54, the v11 frame check, 2026-11-16)
          const sl = VIVID ? Math.min(s, 0.45) : s, lx = p.x + (pHead.x - p.x) * sl, ly = p.y + 20 + (pHead.y - 26 - p.y) * sl;
          type(g, '94 to 98 light-years', VIVID ? lx - 24 : x + 24, (VIVID ? ly : y) + 5, { font: `15px ${MONO}`, color: ICE, a: la, align: VIVID ? 'right' : 'left' });
        }
        const pulse = (q, t0, r0, r1, col) => { const w = (u - t0) / 0.9; if (w <= 0 || w >= 1) return; g.save(); g.globalAlpha = 0.8 * (1 - w) * (1 - w); g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(q.x, q.y, r0 + (r1 - r0) * ease(w), 0, 7); g.stroke(); g.restore(); };
        pulse({ x: pHead.x, y: pHead.y - 10 }, eLight - 0.05, 6, 46, INK);       // the light arrives
        pulse(p, tAgain + 0.35, 20, 74, GOLD); pulse(p, tAgain + 0.65, 20, 74, GOLD);   // Algol comes back from its last wink
        facts(g, ['ALGOL · three stars', 'every 2 d 20 h 49 m', '29 to 30 parsecs, about 94 to 98 light-years,', 'by radio interferometry'], { source: 'Berry 1898; Xu et al. 2019',
          a: ramp(u, t3 + 0.5, t3 + 1.1), as: [1, ramp(u, tWink, tWink + 0.6), ramp(u, tLight + 0.6, tLight + 1.2), ramp(u, tLight + 0.6, tLight + 1.2)] });
        // The music videos (cpuchip, 2026-11-18: B "2:43 could bring back the mini graph to show the wink", "2:52 and
        // 2:58 two perfectly timed winks with graph! Make sure we don't lose these", "3:00 could fade the graph"; A "3:01
        // could probably drop the lower right graph here too or animate it through more winks with lyrics"): the graph is
        // up from the start of the shot, wide enough for every sung wink but the last, its cursor reaching each dip as the
        // wink is sung, and it goes once the second-to-last wink is over (the last one has its rings and the wave). It is
        // wider than the corner by 130 px to the left, so its dips keep about the width they had (the corner held 1.55
        // turns; this holds 2.55). Before, it came in on "Look up" and held 1.55 turns: in A the cursor ran off it after
        // the second wink and the graph sat still to the end of the shot; in B the first wink came before it.
        const k0 = 0, k1 = VIVID ? W.length - 2 + 0.25 : 1.25;
        const aG = VIVID ? ramp(u, 0.15, 0.75, W[W.length - 2] + 0.9, W[W.length - 2] + 1.5) : ramp(u, tEyes + 0.4, tEyes + 1.2);
        graph(g, { rect: VIVID ? { x: 742, y: 486, w: 484, h: 178 } : undefined, a: 0.92 * aG, xr: [k0 - 0.3, k1], yr: [0.2, 1.05], series: [{ pts: curve.filter(q => q[0] >= k0 - 0.3 && q[0] <= k1), color: INK, width: 2 }], cursor: { x: phase, y: f },
          labels: { title: "ALGOL'S LIGHT", x: 'days, sped up' } });
        // (the film's narrator says "just like a teenager did"; the song does not, so in the music videos the line would be a
        // caption with nothing to belong to: the frame check, 2026-11-14)
        if (!VIVID) type(g, 'John Goodricke, York, 1782', 58, 96, { font: `italic 24px ${SERIF}`, color: INK, a: ramp(u, tTeen, tTeen + 0.6, tGo - 0.3, tGo + 0.3) });
      };
    },
  };
}
