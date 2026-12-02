// The caption layer, drawn on a 2D canvas each frame and laid over the picture by the engine's finish pass: the line
// being sung (a karaoke fill moving through it as it is sung), and the singer's tag in each singer's style.
import * as THREE from 'three';

const W = 1280, H = 720, PR = Math.max(1, Math.round(globalThis.devicePixelRatio || 1));   // as engine.js
// A speaker's look, by the speaker name the timeline gives each line (videos/<slug>/timeline.json, `speaker`).
// Rename these for your own show; a line whose speaker is not listed takes DEFAULT.
const LOOK = {
  SINGER_A: { color: '#ce54d6', tag: 'Singer A', style: 'script' },
  SINGER_B: { color: '#e2342c', tag: 'SINGER B', style: 'badge', badge: '[ B ]' },
  DEFAULT: { color: '#c8beff', tag: '', style: 'plain' },
  SOLO: { color: '#f2b45a', tag: '', style: 'none' },   // one singer: no tag, a lamp-warm rule under the line
};

export class Hud {
  constructor(data) {
    this.lines = data.timeline.filter(x => x.type === 'line' && !x.film);   // film: a narrated film's lines moved onto a song's clock (scene3d.py film_lines): cues, not captions
    this.c = document.createElement('canvas'); this.c.width = W * PR; this.c.height = H * PR;
    // a CPU-backed canvas: a GPU one can be lost under memory pressure and then draws nothing, silently, for the rest of
    // the worker's run (A Room With No Window v1 and v2 at 4K, 12-16 Chromes on one card: captions gone for 2-5 s
    // before four slice ends each, the same times fine from a fresh page). The canvas is uploaded each frame anyway.
    this.g = this.c.getContext('2d', { willReadFrequently: true });
    this.texture = new THREE.CanvasTexture(this.c); this.texture.premultiplyAlpha = true;
  }

  draw(t, fx) {
    const g = this.g;
    if (g.isContextLost?.()) throw new Error(`caption canvas lost at t=${t}`);   // a page error ends the worker: fail, never drop captions
    g.setTransform(PR, 0, 0, PR, 0, 0); g.clearRect(0, 0, W, H);
    const a0 = fx.hud ?? 1;
    const ln = this.lines.find(x => x.start - 0.15 <= t && t < x.end + 0.6);
    if (ln && a0 > 0) {
      const look = LOOK[ln.speaker] || LOOK.DEFAULT;
      const a = a0 * Math.min(1, (t - ln.start + 0.15) / 0.25, (ln.end + 0.6 - t) / 0.3);
      g.globalAlpha = Math.max(0, a);
      // the tag
      if (look.style === 'badge') {
        g.strokeStyle = look.color; g.lineWidth = 2; g.strokeRect(40, 34, 156, 40);
        g.font = 'bold 22px "Liberation Mono"'; g.fillStyle = look.color; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(look.badge || '', 118, 55);
        g.textAlign = 'left'; g.font = '22px "Liberation Mono"'; g.fillStyle = '#e8e4dc'; g.fillText(look.tag, 216, 55);
      } else if (look.style === 'script') {
        g.font = 'italic 32px "Liberation Serif"'; g.fillStyle = look.color; g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillText(look.tag, 40, 55);
      } else if (look.style !== 'none') {
        g.font = 'bold 20px "Liberation Mono"'; g.fillStyle = look.color; g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillText(look.tag, 40, 55);
      }
      // the line, wrapped, with a fill that follows the singing
      g.font = '30px "Liberation Serif"'; g.textBaseline = 'alphabetic';
      const rows = wrap(g, ln.text, W - 240);
      const frac = Math.max(0, Math.min(1, (t - ln.start) / Math.max(0.3, ln.end - ln.start)));
      const total = rows.reduce((s, r) => s + r.length, 0); let done = frac * total;
      let y = H - 70 - 42 * (rows.length - 1);
      for (const r of rows) {
        const w = g.measureText(r).width, x = (W - w) / 2;
        g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(x - 14, y - 32, w + 28, 44);
        const k = Math.max(0, Math.min(r.length, Math.round(done))); done -= r.length;
        g.textAlign = 'left';
        g.fillStyle = '#e8e4dc'; g.fillText(r.slice(0, k), x, y);
        g.fillStyle = 'rgba(232,228,220,0.45)'; g.fillText(r.slice(k), x + g.measureText(r.slice(0, k)).width, y);
        y += 42;
      }
      g.fillStyle = look.color; g.fillRect(W / 2 - 40, H - 28, 80, 2);
      g.globalAlpha = 1;
    }
    if (fx.overlay) fx.overlay(g, W, H);   // a scene may draw on the caption layer too (titles, readouts)
    this.texture.needsUpdate = true;
  }
}

function wrap(g, s, width) {
  const out = []; let cur = '';
  for (const w of s.split(/\s+/)) {
    const tr = cur ? cur + ' ' + w : w;
    if (g.measureText(tr).width <= width) cur = tr; else { if (cur) out.push(cur); cur = w; }
  }
  if (cur) out.push(cur);
  return out;
}
