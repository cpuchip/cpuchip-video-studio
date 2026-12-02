// The sky series' second layer: everything that is type or a graph, drawn on the caption layer (a 2D canvas laid over
// the picture, 1280 x 720, crisp at any render size). A scene calls these inside fx.overlay = (g) => { ... }.
//
// The layout every film keeps, so the eye learns where to look:
//   top left      the year, large; under it who and where, small
//   bottom left   the facts of this beat, one a line, in mono; under them the source, dim
//   bottom right  THE GRAPH: the same panel all film, redrawn better as the instruments get better
//   top right     a tag when the picture is a model ("A MODEL ...")
// Keep the middle clear for the picture. Type never sits on the star being talked about.
export const W = 1280, H = 720;
export const INK = '#eaf0ff', DIM = 'rgba(200,214,245,0.62)', GOLD = '#ffd27a', ICE = '#9fd0ff', EMBER = '#ffa24a', RED = '#ff6b5e', GREEN = '#8fe3a4';
export const SERIF = '"Liberation Serif"', SANS = '"Liberation Sans"', MONO = '"Liberation Mono"';

export const clamp01 = x => Math.max(0, Math.min(1, x));
export const ease = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
// 0 -> 1 over [a, b]; 1 -> 0 over [c, d] when given: a thing that comes in and goes out
export const ramp = (u, a, b, c = 1e9, d = 1e9 + 1) => ease((u - a) / (b - a)) * (1 - ease((u - c) / (d - c)));

// The shot's own curtain: how black the frame should be at u, for a shot `len` seconds long. Every sky scene sets
// fx.black = curtain(u, len): it opens from black in `inS` and closes to black in `outS`, so beats join on a blink
// of dark and never on a hard cut.
export const curtain = (u, len, inS = 0.6, outS = 0.35) => Math.max(1 - ease(u / inS), ease((u - (len - outS)) / outS));

// when a spoken line starts, in seconds since this shot began; `words` is any run of words in the line. -1 if absent.
// A line by some of its words. In a music video made from the film the timeline holds the song's lines AND the film's
// narration moved onto the song (`film: true`); a scene's cue words are the film's, so its lines are looked for first.
// (Before 2026-11-14 the song's line won: "Wink back" found the first chorus, 100 s before the last scene, and the last
// wink and the wave never came.)
function findLine(ctx, words) {
  const w = words.toLowerCase(), tl = ctx.data.timeline;
  return tl.find(x => x.type === 'line' && x.film && x.text.toLowerCase().includes(w)) || tl.find(x => x.type === 'line' && x.text.toLowerCase().includes(w));
}
export function lineAt(ctx, words) {
  const l = findLine(ctx, words);
  return l ? l.start - ctx.shot.t0 : -1;
}
export function lineEnd(ctx, words) {
  const l = findLine(ctx, words);
  return l ? l.end - ctx.shot.t0 : -1;
}

// when one WORD of a line is said, in seconds since this shot began: wordAt(ctx, 'he catches it', 'catches'). The
// timeline carries word times when the voice was read by passage (tools/skyalign.py); without them this falls back to
// `frac` of the way through the line (0 = its start), so a scene still works on a draft read. nth picks a repeat.
export function wordAt(ctx, words, word, { nth = 1, frac = 0 } = {}) {
  const l = findLine(ctx, words);
  if (!l) return -1;
  const key = word.toLowerCase().replace(/[^a-z0-9]/g, ''), hits = (l.words || []).filter(w => w.w.toLowerCase().replace(/[^a-z0-9]/g, '') === key);
  return (hits[nth - 1] ? hits[nth - 1].start : l.start + (l.end - l.start) * frac) - ctx.shot.t0;
}

function text(g, s, x, y, { font, color = INK, a = 1, align = 'left', base = 'alphabetic', shadow = 8 } = {}) {
  if (a <= 0.003) return;
  g.save(); g.globalAlpha = clamp01(a); g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = base;
  g.shadowColor = 'rgba(0,0,0,0.9)'; g.shadowBlur = shadow; g.fillText(s, x, y); g.restore();
}
export const type = text;

// top left: the year and who
export function yearCard(g, year, who = '', a = 1) {
  text(g, String(year), 54, 96, { font: `bold 72px ${SERIF}`, color: GOLD, a });
  if (who) text(g, who, 58, 128, { font: `20px ${SANS}`, color: INK, a: a * 0.92 });
}

// bottom left: facts (mono, one a line, each with its own alpha if `as` is given), then the source in dim type
export function facts(g, lines, { a = 1, as = null, source = '', x = 58, bottom = 664 } = {}) {
  const n = lines.length, y0 = bottom - (source ? 26 : 0) - (n - 1) * 26;
  lines.forEach((l, i) => text(g, l, x, y0 + i * 26, { font: `17px ${MONO}`, color: INK, a: a * (as ? as[i] : 1) }));
  if (source) text(g, source, x, bottom, { font: `13px ${MONO}`, color: DIM, a: a * 0.9 });
}

// top right: what kind of picture this is
export function tag(g, s, a = 1, color = ICE) {
  if (a <= 0.003) return;
  g.save(); g.globalAlpha = clamp01(a); g.font = `bold 13px ${MONO}`; const w = g.measureText(s).width + 22;
  g.strokeStyle = color; g.lineWidth = 1; g.strokeRect(W - 54 - w, 52, w, 26);
  g.fillStyle = color; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(s, W - 54 - w + 11, 65); g.restore();
}

// a label beside a point on screen ({x, y} from starkit.screen): a short tick and the name
export function label(g, p, s, { a = 1, color = INK, dx = 14, dy = -10, size = 17, font = SANS } = {}) {
  if (!p || p.front === false || a <= 0.003) return;
  g.save(); g.globalAlpha = clamp01(a) * 0.7; g.strokeStyle = color; g.lineWidth = 1;
  g.beginPath(); g.moveTo(p.x + Math.sign(dx) * 5, p.y + Math.sign(dy) * 4); g.lineTo(p.x + dx - Math.sign(dx) * 3, p.y + dy + 4); g.stroke(); g.restore();
  text(g, s, p.x + dx, p.y + dy, { font: `${size}px ${font}`, color, a, align: dx < 0 ? 'right' : 'left', base: 'middle' });
}

// a big line of type in the middle band (a question, a stamp): use sparingly
export function title(g, s, { a = 1, y = 380, size = 54, color = INK, font = SERIF, weight = 'italic' } = {}) {
  text(g, s, W / 2, y, { font: `${weight} ${size}px ${font}`, color, a, align: 'center', shadow: 18 });
}

// THE GRAPH. rect {x, y, w, h}; default is the series' corner. series: [{ pts: [[x, y], ...], color, mode: 'line' |
// 'dots' | 'steps', reveal: 0..1 (how much of it is drawn, left to right), width, r }]. xr, yr: [min, max] ranges.
// cursor: an x value where a thin line and a dot ride the first line series. labels: {title, x, y} small type.
export const CORNER = { x: 872, y: 486, w: 354, h: 178 };
export function graph(g, { rect = CORNER, series = [], xr = [0, 1], yr = [0, 1], cursor = null, a = 1, labels = {}, marks = [] } = {}) {
  if (a <= 0.003) return;
  const { x, y, w, h } = rect, X = v => x + 16 + (v - xr[0]) / (xr[1] - xr[0]) * (w - 32), Y = v => y + h - 26 - (v - yr[0]) / (yr[1] - yr[0]) * (h - 60);
  g.save(); g.globalAlpha = clamp01(a);
  g.fillStyle = 'rgba(4,8,18,0.62)'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(160,190,255,0.35)'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  g.strokeStyle = 'rgba(160,190,255,0.22)'; g.beginPath(); g.moveTo(X(xr[0]), Y(yr[1])); g.lineTo(X(xr[1]), Y(yr[1])); g.stroke();   // full light
  g.font = `bold 12px ${MONO}`; g.fillStyle = DIM; g.textAlign = 'left'; g.textBaseline = 'top';
  if (labels.title) g.fillText(labels.title, x + 12, y + 9);
  g.font = `11px ${MONO}`; g.textBaseline = 'bottom';
  if (labels.x) { g.textAlign = 'right'; g.fillText(labels.x, x + w - 10, y + h - 7); }
  if (labels.y) { g.textAlign = 'left'; g.fillText(labels.y, x + 12, y + h - 7); }
  g.save(); g.beginPath(); g.rect(x + 1, y + 24, w - 2, h - 46); g.clip();   // a series never runs out of the panel
  for (const s of series) {
    const n = Math.max(0, Math.min(s.pts.length, Math.ceil(s.pts.length * (s.reveal ?? 1))));
    if (!n) continue;
    g.strokeStyle = g.fillStyle = s.color || INK; g.lineWidth = s.width || 2; g.globalAlpha = clamp01(a) * (s.a ?? 1);
    if (s.mode === 'dots') { for (let i = 0; i < n; i++) { g.beginPath(); g.arc(X(s.pts[i][0]), Y(s.pts[i][1]), s.r || 3, 0, 7); g.fill(); } continue; }
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const px = X(s.pts[i][0]), py = Y(s.pts[i][1]);
      if (!i) g.moveTo(px, py); else if (s.mode === 'steps') { g.lineTo(px, Y(s.pts[i - 1][1])); g.lineTo(px, py); } else g.lineTo(px, py);
    }
    g.stroke();
  }
  g.restore();
  g.globalAlpha = clamp01(a);
  for (const m of marks) {   // a ring round a point worth seeing: {x, y, r, color, a}
    g.globalAlpha = clamp01(a) * (m.a ?? 1); g.strokeStyle = m.color || GOLD; g.lineWidth = 2; g.beginPath(); g.arc(X(m.x), Y(m.y), m.r || 12, 0, 7); g.stroke();
  }
  g.globalAlpha = clamp01(a);
  if (cursor !== null && cursor.x >= xr[0] && cursor.x <= xr[1]) {
    g.strokeStyle = 'rgba(255,210,122,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(cursor.x), y + 28); g.lineTo(X(cursor.x), y + h - 24); g.stroke();
    if (cursor.y !== undefined) { g.fillStyle = GOLD; g.beginPath(); g.arc(X(cursor.x), Y(cursor.y), 4.5, 0, 7); g.fill(); }
  }
  g.restore();
}

// a clock face with a hand, and the days counted under it: hours since a start (for "every 2 days and 21 hours")
export function clock(g, cx, cy, r, hours, { a = 1, color = INK, caption = null } = {}) {
  if (a <= 0.003) return;
  g.save(); g.globalAlpha = clamp01(a); g.strokeStyle = color; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
  for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.sin(t) * r * 0.86, cy - Math.cos(t) * r * 0.86); g.lineTo(cx + Math.sin(t) * r, cy - Math.cos(t) * r); g.stroke(); }
  const th = (hours % 12) / 12 * Math.PI * 2; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(th) * r * 0.72, cy - Math.cos(th) * r * 0.72); g.stroke();
  g.restore();
  const d = Math.floor(hours / 24), hh = Math.floor(hours % 24);
  text(g, caption ?? `day ${d + 1}   ${String(hh).padStart(2, '0')} h`, cx, cy + r + 24, { font: `15px ${MONO}`, color, a, align: 'center' });
}

// a bar that says how bright a star is beside others: value 0..1 of the track
export function bar(g, x, y, w, v, { a = 1, color = INK, h = 6 } = {}) {
  if (a <= 0.003) return;
  g.save(); g.globalAlpha = clamp01(a) * 0.35; g.fillStyle = color; g.fillRect(x, y, w, h);
  g.globalAlpha = clamp01(a); g.fillRect(x, y, w * clamp01(v), h); g.restore();
}

// A real picture beside the drawn ones: a framed print that slides in, breathes (a slow push into it), and carries a
// line saying what it is. im: an HTMLImageElement (algolfilm.picture(name).im). rect {x, y, w, h} is the frame on the
// 1280 x 720 layer; the picture is cropped to fill it around (fx, fy), 0..1, the part of it that matters.
//   a      0..1 presence: under 1 it is also sliding in from `from` ('left' | 'right' | 'below') and a little smaller
//   push   0..1 how far the slow push-in has gone (drive it with time: the picture must never sit still)
//   label  what it is, in small caps under the frame ("A PORTRAIT · JOHN GOODRICKE"); credit: the dim line under that
//   tilt   radians, a print laid down by hand (0.02 is plenty)
export function photo(g, im, rect, { a = 1, push = 0, label = '', credit = '', tilt = 0, fx = 0.5, fy = 0.5, from = 'right', tint = null } = {}) {
  if (!im || a <= 0.003) return;
  const e = ease(a), slide = (1 - e) * 46, { w, h } = rect;
  const x = rect.x + (from === 'right' ? slide : from === 'left' ? -slide : 0), y = rect.y + (from === 'below' ? slide : 0);
  g.save(); g.globalAlpha = clamp01(a);
  g.translate(x + w / 2, y + h / 2); g.rotate(tilt); g.scale(0.96 + 0.04 * e, 0.96 + 0.04 * e);
  g.shadowColor = 'rgba(0,0,0,0.85)'; g.shadowBlur = 26; g.shadowOffsetY = 8;
  g.fillStyle = '#d8cfba'; g.fillRect(-w / 2 - 7, -h / 2 - 7, w + 14, h + 14);            // the paper edge of a print
  g.shadowColor = 'transparent';
  g.save(); g.beginPath(); g.rect(-w / 2, -h / 2, w, h); g.clip();
  const z = 1.0 + 0.10 * push, s = Math.max(w / im.width, h / im.height) * z, dw = im.width * s, dh = im.height * s;
  const ox = -w / 2 - (dw - w) * fx, oy = -h / 2 - (dh - h) * fy;
  g.drawImage(im, ox, oy, dw, dh);
  if (tint) { g.globalCompositeOperation = 'multiply'; g.fillStyle = tint; g.fillRect(-w / 2, -h / 2, w, h); g.globalCompositeOperation = 'source-over'; }
  g.restore();
  // a veil over the whole print: it lifts as the print settles (so a bright page eases in), and never fully (a print in a night scene is not a lamp)
  g.fillStyle = `rgba(6,8,14,${(0.14 + 0.5 * (1 - e) * (1 - e)).toFixed(3)})`; g.fillRect(-w / 2 - 7, -h / 2 - 7, w + 14, h + 14);
  g.restore();
  if (label) text(g, label, x + w / 2, y + h + 26, { font: `bold 12px ${MONO}`, color: INK, a: a * 0.95, align: 'center' });
  if (credit) text(g, credit, x + w / 2, y + h + 43, { font: `11px ${MONO}`, color: DIM, a: a * 0.9, align: 'center' });
}

// A short piece of real film shown as a print: `im` is a sheet of frames tiled left to right, top to bottom (cols across,
// n frames in all, each fw x fh). rect is the frame on the 1280 x 720 layer; `frame` is which one to show (any number:
// it wraps), so drive it with time. Same paper edge, label and credit as photo().
export function filmstrip(g, im, rect, { cols, n, fw, fh, frame = 0, a = 1, label = '', credit = '', tilt = 0, from = 'right' } = {}) {
  if (!im || a <= 0.003) return;
  const e = ease(a), slide = (1 - e) * 46, { w, h } = rect, k = ((Math.floor(frame) % n) + n) % n;
  const x = rect.x + (from === 'right' ? slide : from === 'left' ? -slide : 0), y = rect.y + (from === 'below' ? slide : 0);
  g.save(); g.globalAlpha = clamp01(a);
  g.translate(x + w / 2, y + h / 2); g.rotate(tilt); g.scale(0.96 + 0.04 * e, 0.96 + 0.04 * e);
  g.shadowColor = 'rgba(0,0,0,0.85)'; g.shadowBlur = 26; g.shadowOffsetY = 8;
  g.fillStyle = '#efe6d2'; g.fillRect(-w / 2 - 7, -h / 2 - 7, w + 14, h + 14);
  g.shadowColor = 'transparent';
  g.drawImage(im, (k % cols) * fw, Math.floor(k / cols) * fh, fw, fh, -w / 2, -h / 2, w, h);
  g.restore();
  if (label) text(g, label, x + w / 2, y + h + 26, { font: `bold 12px ${MONO}`, color: INK, a: a * 0.95, align: 'center' });
  if (credit) text(g, credit, x + w / 2, y + h + 43, { font: `11px ${MONO}`, color: DIM, a: a * 0.9, align: 'center' });
}
