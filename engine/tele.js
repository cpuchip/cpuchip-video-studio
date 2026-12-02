// Telemetry: what each frame of a scene3d film draws, without drawing it. The scenes are built and updated as the
// engine would (same shot clock, curtains, blinks and cross-fades), but no WebGL renders; instead the caption layer's 2D
// context is a recorder, and the lights the star kit makes (lamps and rings) are tagged and projected each frame.
// tools/telecheck.py reads what this writes.
//
// The page is served with the scene root at / (this repo's engine, or an old commit's, for a positive control)
// and this harness at /h/: so it imports nothing a scene's own commit does not have.
import * as THREE from 'three';
import { Music, rand, ease, clamp01, W, H } from '/engine.js';
import { Hud } from '/hud.js';
import scenes, { preloads } from '/scenes/index.js';
import { Sky } from '/scenes/starkit.js';

// the star kit's lights, tagged at birth: a lamp is a star a scene sets (Algol's wink); a ring marks one
const _lamp = Sky.prototype.lamp, _ring = Sky.prototype.ring;
Sky.prototype.lamp = function (name, o) { const s = _lamp.call(this, name, o); s.userData.tele = { kind: 'lamp', name }; return s; };
Sky.prototype.ring = function (name, o) { const m = _ring.call(this, name, o); m.userData.tele = { kind: 'ring', name }; return m; };

const r1 = x => Math.round(x * 10) / 10, r3 = x => Math.round(x * 1000) / 1000;

// the alpha a fill or stroke style carries of its own ('rgba(0,0,0,0.55)', '#rrggbbaa'); a gradient or pattern counts as 1
function styleAlpha(s) {
  if (typeof s !== 'string') return 1;
  let m = s.match(/^rgba?\(([^)]*)\)/i);
  if (m) { const p = m[1].split(/[,\s/]+/).filter(Boolean); return p.length > 3 ? clamp01(parseFloat(p[3]) * (p[3].endsWith('%') ? 0.01 : 1)) : 1; }
  m = s.match(/^#([0-9a-f]{8})$/i);
  return m ? parseInt(m[1].slice(6), 16) / 255 : 1;
}
const fontPx = f => { const m = /(\d+(?:\.\d+)?)px/.exec(f); return m ? +m[1] : 0; };

// A 2D context that records every mark: kind, box on the 1280 x 720 frame (after the transform and the clip), alpha
// (globalAlpha times the style's own), and for type the string and size. Drawing still happens, on the real canvas.
const ids = new WeakMap(); let nid = 0;
const idOf = o => { if (!ids.has(o)) ids.set(o, (o && o.src) ? o.src.split('/').pop() : `canvas${++nid}`); return ids.get(o); };
function recorder(g, st) {
  let path = null, clip = null; const stack = [];
  const T = (x, y) => { const m = g.getTransform(); return [(m.a * x + m.c * y + m.e) / st.pr, (m.b * x + m.d * y + m.f) / st.pr]; };
  const tbox = (x0, y0, x1, y1) => {
    const p = [T(x0, y0), T(x1, y0), T(x0, y1), T(x1, y1)], xs = p.map(q => q[0]), ys = p.map(q => q[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };
  const grow = (b, c) => b ? [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[2]), Math.max(b[3], c[3])] : c;
  const cut = b => clip ? [Math.max(b[0], clip[0]), Math.max(b[1], clip[1]), Math.min(b[2], clip[2]), Math.min(b[3], clip[3])] : b;
  const rec = (k, b, style, extra = {}) => {
    b = cut(b); if (b[2] <= b[0] || b[3] <= b[1]) return;
    const a = g.globalAlpha * styleAlpha(style);
    if (a < 0.01) return;
    st.out.push({ k, b: b.map(r1), a: r3(a), ph: st.phase, sh: st.shot, ...extra });
  };
  const addPath = (x0, y0, x1, y1) => { path = path || { b: null, arcs: [] }; path.b = grow(path.b, tbox(x0, y0, x1, y1)); };
  const textBox = (s, x, y) => {
    const m = g.measureText(s);
    return tbox(x - m.actualBoundingBoxLeft, y - m.actualBoundingBoxAscent, x + m.actualBoundingBoxRight, y + m.actualBoundingBoxDescent);
  };
  const h = {
    save() { stack.push(clip); }, restore() { clip = stack.length ? stack.pop() : null; },
    beginPath() { path = { b: null, arcs: [] }; },
    moveTo(x, y) { addPath(x, y, x, y); }, lineTo(x, y) { addPath(x, y, x, y); },
    quadraticCurveTo(cx, cy, x, y) { addPath(cx, cy, cx, cy); addPath(x, y, x, y); },
    bezierCurveTo(a, b, c, d, x, y) { addPath(a, b, a, b); addPath(c, d, c, d); addPath(x, y, x, y); },
    rect(x, y, w, hh) { addPath(x, y, x + w, y + hh); },
    arc(x, y, r) { addPath(x - r, y - r, x + r, y + r); const c = T(x, y); path.arcs.push([r1(c[0]), r1(c[1]), r1(r * Math.abs(g.getTransform().a) / st.pr)]); },
    ellipse(x, y, rx, ry) { addPath(x - rx, y - ry, x + rx, y + ry); },
    clip() { if (path && path.b) clip = clip ? cut(path.b) : path.b; },
    stroke() { if (path && path.b) rec('path', path.b, g.strokeStyle, { arcs: path.arcs.length ? path.arcs : undefined }); },
    fill() { if (path && path.b) rec('fill', path.b, g.fillStyle, { arcs: path.arcs.length ? path.arcs : undefined }); },
    fillRect(x, y, w, hh) { rec('rect', tbox(x, y, x + w, y + hh), g.fillStyle); },
    strokeRect(x, y, w, hh) { rec('frame', tbox(x, y, x + w, y + hh), g.strokeStyle); },
    fillText(s, x, y) { s = String(s); if (s.trim()) rec('text', textBox(s, x, y), g.fillStyle, { s, px: fontPx(g.font) }); },
    strokeText(s, x, y) { s = String(s); if (s.trim()) rec('stext', textBox(s, x, y), g.strokeStyle, { s, px: fontPx(g.font) }); },
    drawImage(im, ...v) {
      const [dx, dy, dw, dh] = v.length >= 8 ? v.slice(4, 8) : v.length >= 4 ? v : [v[0], v[1], im.width, im.height];
      const d = tbox(dx, dy, dx + dw, dy + dh);   // b is cut to the clip (a print's frame); d is the whole picture (its push-in)
      // sr: the part of the source drawn (a film strip shows its frames by moving it)
      rec('img', d, null, { src: idOf(im), d: d.map(r1), sr: v.length >= 8 ? v.slice(0, 4).map(r1) : undefined });
    },
  };
  return new Proxy(g, {
    get(t, p) {
      const v = t[p];
      if (typeof v !== 'function') return v;
      if (p in h) return (...a) => { h[p](...a); return v.apply(t, a); };
      return v.bind(t);
    },
    set(t, p, v) { t[p] = v; return true; },
  });
}

let D = null, music = null, hud = null, st = null; const built = new Map();
const PR = Math.max(1, Math.round(globalThis.devicePixelRatio || 1));

// Every sung or spoken line a scene reads the time of (start, end, its words) is noted once per shot: a cue the shot looks up
// far outside its own window can never fire in it (2026-11-14: "Wink back" found the first chorus, 100 s before BACK HOME).
function watchLines(tl) {
  return tl.map((x, i) => x.type !== 'line' ? x : new Proxy(x, {
    get(o, p) {
      if ((p === 'start' || p === 'end' || p === 'words') && st && st.cueShot >= 0) {
        const key = st.cueShot + ':' + i;
        if (!st.cuesSeen.has(key)) { st.cuesSeen.add(key); st.cues.push({ sh: st.cueShot, line: i, text: o.text, start: o.start, end: o.end, film: !!o.film, via: p }); }
      }
      return o[p];
    },
  }));
}

window.setup = async (data) => {
  for (const p of preloads) await p();
  D = { ...data, timeline: watchLines(data.timeline) };
  music = new Music(D.beats);
  st = { out: [], phase: 'cap', shot: -1, cueShot: -1, cues: [], cuesSeen: new Set(), pr: PR };
  hud = new Hud(D);                       // made outside any shot: its own reads of the lines are not cues
  hud.g = recorder(hud.g, st);
  return true;
};

function shotAt(t) { const s = D.shots; let k = 0; for (let i = 0; i < s.length; i++) if (s[i].t0 <= t) k = i; return k; }
function scene(k) {
  if (!built.has(k)) {
    for (const [j, b] of built) if (Math.abs(j - k) > 1) { b.sc.dispose?.(); built.delete(j); }
    const shot = D.shots[k], mod = scenes[shot.scene];
    if (!mod) throw new Error('no scene ' + shot.scene);
    st.cueShot = k;
    const sc = mod.make({ THREE, W, H, rand, ease, clamp01, shot, music, data: D });
    st.cueShot = -1;
    const tagged = []; sc.scene.traverse(o => { if (o.userData && o.userData.tele) tagged.push(o); });
    built.set(k, { sc, tagged });
  }
  return built.get(k);
}

const V = new THREE.Vector3();
function lights(b, k, w) {
  b.sc.scene.updateMatrixWorld(true); b.sc.camera.updateMatrixWorld(); b.sc.camera.updateProjectionMatrix?.();
  return b.tagged.map(o => {
    let vis = true; for (let p = o; p; p = p.parent) if (!p.visible) { vis = false; break; }
    o.getWorldPosition(V); V.project(b.sc.camera);
    const x = (V.x * 0.5 + 0.5) * W, y = (0.5 - V.y * 0.5) * H, front = V.z < 1 && V.z > -1;
    return { sh: k, kind: o.userData.tele.kind, name: o.userData.tele.name, x: r1(x), y: r1(y), front, vis,
             op: r3(o.material ? o.material.opacity : 1), sc: r3(o.scale.x), w };
  });
}

// One shot at film time t, as the engine's renderShot: the scene's update, then its curtain or the engine's blink, then
// the caption layer (captions, then the scene's overlay) into the recorder. w: its weight in a cross-fade.
function shotRec(k, t, w) {
  const shots = D.shots, shot = shots[k], b = scene(k), u = t - shot.t0;
  const fx = { flash: 0, aberr: 0.0015, grain: 0.05, scan: 0, vignette: 0.35, mono: 0, black: 0, shake: [0, 0], bloom: 0.9, exposure: 1.0 };
  st.cueShot = k; b.sc.update(u, { t, music, fx, shot }); st.cueShot = -1;
  const xfIn = k > 0 && (shot.xfade || 0) > 0, xfOut = k + 1 < shots.length && (shots[k + 1].xfade || 0) > 0;
  if (shot.blink !== undefined || xfIn || xfOut) {
    const len = shot.t1 - shot.t0, bl = Math.max(0.01, shot.blink ?? 0.4), sm = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
    fx.black = Math.max(xfIn ? 0 : 1 - sm(u / bl), xfOut ? 0 : sm((u - (len - bl)) / bl));
  }
  st.shot = k; st.phase = 'cap'; st.w = w;
  const ov = fx.overlay;
  if (ov) fx.overlay = (g, w_, h_) => { st.phase = 'ov'; st.cueShot = k; ov(g, w_, h_); st.cueShot = -1; };
  const n0 = st.out.length;
  hud.draw(t, fx);
  for (let i = n0; i < st.out.length; i++) st.out[i].a = r3(st.out[i].a * w);
  return { k, scene: shot.scene, w: r3(w), black: r3(clamp01(fx.black)), flash: r3(fx.flash), lights: lights(b, k, w) };
}

window.tele = (t) => {
  st.out = []; st.cues = [];
  const k = shotAt(t), shot = D.shots[k], xf = shot.xfade || 0, shots = [];
  if (k > 0 && xf > 0 && t - shot.t0 < xf) {
    const x = clamp01((t - shot.t0) / xf), a = x * x * (3 - 2 * x);
    shots.push(shotRec(k - 1, t, 1 - a), shotRec(k, t, a));
  } else shots.push(shotRec(k, t, 1));
  return JSON.stringify({ t: r3(t), shots, els: st.out, cues: st.cues.length ? st.cues : undefined });
};
window.ready = true;
