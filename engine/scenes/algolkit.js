// Film 1's model of Algol: two stars on a circular orbit, drawn at the level of knowledge a beat allows, and the light
// they would send us. Everything is a MODEL, and the films say so on screen.
//
// Units: the separation of the two stars is 1. Phase 0 is the middle of the deep eclipse (the faint star in front).
// In the system's own frame the orbit lies in the x-z plane and the Earth is in the direction EARTH(model):
// the partner sits at 0.815 * (sin th, 0, cos th), Algol at -0.185 * (the same), th = 2 pi phase. The 0.185 and 0.815 are the
// measured masses' share (0.770 and 3.39 Suns, Kolbas et al. 2015: 0.770 / 4.16 = 0.185, our arithmetic).
//
// WHERE THE SIZES COME FROM (our arithmetic, said on screen as "a model fitted to Pickering's 1880 table"):
//   PICKERING  his own case: a dark ball 0.764 of the star's width (0.764^2 = 0.584 of the light hidden), seen edge on.
//              Fitted to the eleven points of his Table VIII (the thread's algol-pickering beat): star radius 0.221,
//              rms 0.008 of the full light.
//   MODERN     measured sizes (see below). The partner's share of the light is set so the second dip is Stebbins's
//              0.06 magnitude. A check on them, ours: a star filling its Roche lobe at the mass ratio 0.227 has a radius
//              0.2606 of the separation (Eggleton's formula); the measured 0.255 agrees.
//   FIT        the same two-disc model fitted to Pickering's table with the partner at its Roche size: 0.162, cos i 0.223.
import * as THREE from 'three';
import { glow } from './starkit.js';
import * as R from './rochekit.js';

export const PERIOD_H = 68.82;                 // 2 d 20 h 49 m (Berry 1898, in the thread)
export const SHARE_A = 0.185, SHARE_B = 0.815; // distances from the centre of mass, in separations

export function overlap(r1, r2, d) {            // the area two discs share
  if (d >= r1 + r2) return 0;
  if (d <= Math.abs(r1 - r2)) return Math.PI * Math.min(r1, r2) ** 2;
  const a = (d * d + r1 * r1 - r2 * r2) / (2 * d), b = d - a;
  return r1 * r1 * Math.acos(a / r1) - a * Math.sqrt(Math.max(0, r1 * r1 - a * a)) + r2 * r2 * Math.acos(b / r2) - b * Math.sqrt(Math.max(0, r2 * r2 - b * b));
}

const mk = (rA, rB, cosi, dip2mag) => {
  const m = { rA, rB, cosi, sini: Math.sqrt(1 - cosi * cosi), lB: 0 };
  if (dip2mag) { const cov = overlap(rA, rB, cosi) / (Math.PI * rB * rB); m.lB = (1 - Math.pow(10, -0.4 * dip2mag)) / cov; }
  return m;
};
export const PICKERING = mk(0.221, 0.221 * 0.764, 0.007, 0);     // a dark ball
export const FIT = mk(0.162, 0.2606, 0.223, 0.06);               // our own fit (kept for comparison; not drawn)
// MEASURED, as Wikipedia gives Baron et al. 2012 (our fact-checker's check, 2026-11-13; not yet read in the paper):
// radii 2.73 and 3.48 Suns, the inner orbit tilted 98.70 degrees. The separation is 13.66 Suns' radii from the period and
// Kolbas's masses (our arithmetic: a^3 = M P^2), so 0.200 and 0.255 of it; cos(98.70 deg) = -0.151 (its sign only says
// which way round, and is dropped). Say on screen: "sizes per Baron et al. 2012, as Wikipedia gives them".
export const MODERN_DARK = mk(0.200, 0.255, 0.151, 0);           // those sizes, the partner still dark
export const MODERN = mk(0.200, 0.255, 0.151, 0.06);             // the partner shines: Stebbins's second dip

export const EARTH = m => new THREE.Vector3(0, m.cosi, m.sini);  // toward us, in the system's frame

// the two stars' places at a phase (system frame)
export function places(phase) {
  const th = phase * Math.PI * 2, s = Math.sin(th), c = Math.cos(th);
  return { A: new THREE.Vector3(-SHARE_A * s, 0, -SHARE_A * c), B: new THREE.Vector3(SHARE_B * s, 0, SHARE_B * c) };
}

// the light we get at a phase, 1 = both stars clear. `k` scales the partner's own light (0 = dark, 1 = the model's).
export function light(m, phase, k = 1) {
  const th = phase * Math.PI * 2, d = Math.sqrt(Math.sin(th) ** 2 + (m.cosi * Math.cos(th)) ** 2);
  const o = overlap(m.rA, m.rB, d), lB = m.lB * k, lA = 1 - lB;
  return Math.cos(th) > 0 ? 1 - lA * o / (Math.PI * m.rA * m.rA) : 1 - lB * o / (Math.PI * m.rB * m.rB);
}
// guess two, a star with a dark patch turning once a period: its light changes all the way round the half turn that
// shows the patch (Pickering's objection, 1880). depth is the light lost when the patch faces us.
export function spotLight(phase, depth = 0.584) { return 1 - depth * Math.max(0, Math.cos(phase * Math.PI * 2)) ** 1.0; }
// the star's speed along our line of sight, -1..1: away from us (positive) before the deep eclipse, toward us after (Vogel 1889)
export function lineOfSight(phase) { return -Math.sin(phase * Math.PI * 2); }
export const hoursToPhase = h => h / PERIOD_H;
export const magOf = (flux, full = 2.1) => full - 2.5 * Math.log10(Math.max(1e-4, flux));   // 2.1 at full light is the thread's "usual second" magnitude

// Pickering's Table VIII as the thread carries it: hours from the minimum, share of the full light
export const TABLE_1880 = { hours: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 4.6], light: [0.416, 0.433, 0.48, 0.566, 0.685, 0.762, 0.861, 0.92, 0.968, 0.995, 1.0] };

// ---- drawing ---------------------------------------------------------------------------------------------------
// One star as a body that can be a guess (a wire globe), a dark ball, or a lit star, and anything between.
//   set({ wire, solid, heat, color, squash }) : wire 0..1 the wire globe's strength; solid 0..1 the lit surface's;
//   heat 0..1 dims the surface toward a dull ember at 0; color the surface's colour (THREE.Color or hex);
//   dark 0..1 a black disc that hides what is behind (the dark ball of guess one);
//   tear 0..1 pulls the side facing +x out into a teardrop (the swollen partner, pointing at Algol): turn the body
//   so its +x looks at the other star.
const SURF_V = `
  uniform float uTear; varying vec3 vN; varying vec3 vP;
  void main(){
    vec3 p = position; float f = max(0.0, normalize(position).x);
    p.x += uTear * 0.42 * f * f * f * length(position);
    p.yz *= 1.0 - uTear * 0.10 * f * f;
    vP = position; vN = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const SURF_F = `
  uniform vec3 uColor; uniform float uSolid, uHeat, uTime, uDark; varying vec3 vN; varying vec3 vP;
  float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
  void main(){
    float mu = clamp(vN.z, 0.0, 1.0);
    float limb = 0.16 + 0.62 * pow(mu, 0.85);                                  // darker toward the edge, as a star's disc is: strong enough to read as a ball after the tone curve
    vec3 q = normalize(vP) * 5.0;
    float g = 0.74 + 0.52 * (0.6 * n(q + uTime * 0.15) + 0.4 * n(q * 2.7 - uTime * 0.22));
    vec3 c = uColor * limb * g * mix(0.10, 1.6, uHeat);
    gl_FragColor = vec4(c * uSolid, max(uSolid, uDark));
  }`;
export function body(radius = 1, color = 0xcfe0ff) {
  const g = new THREE.Group();
  const u = { uColor: { value: new THREE.Color(color) }, uSolid: { value: 1 }, uHeat: { value: 1 }, uTime: { value: 0 }, uDark: { value: 0 }, uTear: { value: 0 } };
  const surf = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 40), new THREE.ShaderMaterial({ uniforms: u, vertexShader: SURF_V, fragmentShader: SURF_F, transparent: true }));
  const wg = new THREE.BufferGeometry(), wp = [];
  const ringAt = (fn) => { for (let i = 0; i < 72; i++) { const a = fn(i / 72 * Math.PI * 2), b = fn((i + 1) / 72 * Math.PI * 2); wp.push(...a, ...b); } };
  for (let k = 1; k < 6; k++) { const la = -Math.PI / 2 + k * Math.PI / 6, y = Math.sin(la) * radius, r = Math.cos(la) * radius; ringAt(t => [Math.cos(t) * r, y, Math.sin(t) * r]); }
  for (let k = 0; k < 6; k++) { const lo = k * Math.PI / 6, cx = Math.cos(lo), sz = Math.sin(lo); ringAt(t => [Math.cos(t) * radius * cx, Math.sin(t) * radius, Math.cos(t) * radius * sz]); }
  wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
  const wire = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  const halo = glow(color); halo.scale.setScalar(radius * 5.2);
  g.add(surf, wire, halo);
  g.userData.radius = radius;
  g.userData.set = ({ wire: w, solid, heat, color: c, dark, tear, t, halo: hl } = {}) => {
    if (c !== undefined) { u.uColor.value.set(c); wire.material.color.set(c); halo.material.color.set(c); }
    if (w !== undefined) wire.material.opacity = w;
    if (solid !== undefined) u.uSolid.value = solid;
    if (heat !== undefined) u.uHeat.value = heat;
    if (dark !== undefined) u.uDark.value = dark;
    if (tear !== undefined) u.uTear.value = tear;
    if (t !== undefined) u.uTime.value = t % 1000;
    const s = u.uSolid.value * u.uHeat.value; halo.material.opacity = (hl !== undefined ? hl : 0.55) * s; halo.visible = halo.material.opacity > 0.004;
    surf.visible = u.uSolid.value > 0.004 || u.uDark.value > 0.004; wire.visible = wire.material.opacity > 0.004;
  };
  g.userData.set({});
  return g;
}

// a star with one dark patch (guess two): the patch is a black cap on the +z side of the body; turn the body.
export function spotted(radius = 1, color = 0xfff0d8) {
  const g = body(radius, color);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.004, 40, 20, 0, Math.PI * 2, 0, 0.62), new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true }));
  cap.rotation.x = Math.PI / 2; g.add(cap); g.userData.cap = cap;
  return g;
}

// the path a star takes: a circle of radius r in the x-z plane
export function orbitRing(r, { color = 0x7fb0ff, opacity = 0.4 } = {}) {
  const p = []; for (let i = 0; i <= 160; i++) { const a = i / 160 * Math.PI * 2; p.push(Math.sin(a) * r, 0, Math.cos(a) * r); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
}

// The two stars together. sizes: a model (PICKERING or MODERN). Add .group to a scene; call place(phase, t) each frame.
// .A and .B are body() groups: style them with .userData.set. The partner's +x is kept pointing at Algol (for `tear`).
export function system(m, { colorA = 0xbfd4ff, colorB = 0xffa24a, rings = true } = {}) {
  const group = new THREE.Group(), A = body(m.rA, colorA), B = body(m.rB, colorB);
  group.add(A, B);
  const ringA = orbitRing(SHARE_A), ringB = orbitRing(SHARE_B, { color: 0xffb060 });
  if (rings) group.add(ringA, ringB);
  const sys = { group, A, B, ringA, ringB, model: m,
    place(phase, t = 0) {
      const p = places(phase); A.position.copy(p.A); B.position.copy(p.B);
      const th = phase * Math.PI * 2; B.rotation.set(0, th + Math.PI / 2, 0);      // +x of the partner toward Algol
      A.userData.set({ t }); B.userData.set({ t });
    },
    // turn the whole system so that a camera at `eye` looking at the group's position sees it as the Earth does
    faceEarthTo(eye) {
      const want = eye.clone().sub(group.position).normalize();
      group.quaternion.setFromUnitVectors(EARTH(m), want);
    } };
  sys.place(0.25);
  return sys;
}

// gas leaving the partner for Algol: n points riding one curved path in the frame that turns with the pair.
// Add .points to system.group; call update(phase, t, amount 0..1). The path leaves the point of the teardrop, leads the
// orbit a little, and ends on Algol's surface. A drawing of the idea (Crawford 1955; Kippenhahn and Weigert 1967),
// not a computed flow.
export function stream(m, n = 1400, seed = 7) {
  const pos = new Float32Array(n * 3), ph = new Float32Array(n), jit = new Float32Array(n * 3);
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { ph[i] = rnd(); jit[i * 3] = rnd() - 0.5; jit[i * 3 + 1] = rnd() - 0.5; jit[i * 3 + 2] = rnd() - 0.5; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: 0xffb070, size: 0.012, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const points = new THREE.Points(g, mat); points.frustumCulled = false;
  const sep = 1, l1 = m.rB * 1.38;   // the teardrop's tip, measured from the partner's centre toward Algol
  const path = (f) => {   // in the pair's turning frame: x from the partner toward Algol, z ahead along the partner's motion
    const x = l1 + (sep - m.rA * 0.9 - l1) * f, bend = 0.16 * Math.sin(f * Math.PI) * (1 - 0.35 * f);
    return [x, bend];
  };
  return { points,
    update(phase, t, amount = 1) {
      mat.opacity = 0.85 * amount; points.visible = amount > 0.004;
      const p = places(phase), ax = p.A.clone().sub(p.B).normalize(), az = new THREE.Vector3(-ax.z, 0, ax.x);   // ahead of the partner's motion (at phase 0 it moves toward +x; builder C caught the first form pointing behind)
      for (let i = 0; i < n; i++) {
        const f = (ph[i] + t * 0.11) % 1, [x, b] = path(f), w = 0.018 + 0.03 * f;
        pos[i * 3] = p.B.x + ax.x * x + az.x * b + jit[i * 3] * w;
        pos[i * 3 + 1] = jit[i * 3 + 1] * w;
        pos[i * 3 + 2] = p.B.z + ax.z * x + az.z * b + jit[i * 3 + 2] * w;
      }
      g.attributes.position.needsUpdate = true;
    } };
}

// ---- the stream, computed (rochekit.js: both stars' gravity and the turning of the orbit; nothing else) --------------
// rocheStream(m): gas leaving the partner at the inner Lagrange point and falling to Algol along paths that were
// integrated, not drawn. Checked by engine/rochetest.mjs (the balance point, the lobe against Eggleton's formula,
// the Jacobi constant, and the stream's first closest approach against a recalled fit for three mass ratios; no source is
// named for that fit: our fact-checker could not confirm it).
// For Algol the paths land on the star itself, 47 to 52 degrees round from the line between the stars, in the
// direction the partner moves, about 13 hours after leaving (the family's mean is 13.2: our computation); a wider pair would miss and
// build a disc. What is NOT here: the gas's pressure, the splash where it lands, and the partner's magnetic field,
// which deflects the real stream out of the plane (Richards, Agafonov and Sharova 2012). A scene that shows it tags it
// "A COMPUTED STREAM: GRAVITY AND ROTATION ONLY".
//   add .points and .hot to system.group; call update(phase, t, amount) each frame.
//   The flow keeps the orbit's own time: a parcel's age is the orbital phase (so if a scene stops or reverses the
//   orbit, the stream stops or runs back with it). .facts: { hours, angle: [lo, hi], kms } for the small type.
export function rocheStream(m, { n = 2600, seed = 5, K = 56 } = {}) {
  let s = seed * 7919 + 1; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const S = R.setup(SHARE_A), fam = R.family(S, rnd, { K, ra: m.rA, rb: m.rB });   // SHARE_A is also the partner's share of the mass
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), which = new Uint16Array(n), off = new Float32Array(n);
  for (let i = 0; i < n; i++) { which[i] = Math.floor(rnd() * fam.length); off[i] = rnd(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size: 0.011, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const points = new THREE.Points(g, mat); points.frustumCulled = false;
  // where it lands, in the turning frame (the mean of the paths' last points), and the glow there
  let hx = 0, hy = 0; for (const p of fam) { hx += p.pts[p.n * 3 - 3]; hy += p.pts[p.n * 3 - 2]; } hx /= fam.length; hy /= fam.length;
  const hot = glow(0xfff2d0); hot.scale.setScalar(m.rA * 1.5);
  const angs = fam.map(p => Math.atan2(p.pts[p.n * 3 - 2], p.pts[p.n * 3 - 3] - S.xa) * 180 / Math.PI), times = fam.map(p => p.time);
  const mean = times.reduce((a, b) => a + b, 0) / times.length, vorb = 2 * Math.PI * 13.66 * 695700 / (PERIOD_H * 3600);   // km/s: separation 13.66 solar radii (our arithmetic from the masses and the period)
  const facts = { hours: mean / (2 * Math.PI) * PERIOD_H, angle: [Math.min(...angs), Math.max(...angs)], kms: 1.10 * vorb, l1: S.l1 };
  const cool = new THREE.Color(0xff8a3c), warm = new THREE.Color(0xfff0c8), c = new THREE.Color();
  return { points, hot, facts, S,
    // the turning frame's (X, Y, Z) -> the system's own frame at this phase
    place(phase, X, Y, Z, out) { const th = phase * Math.PI * 2, sn = Math.sin(th), cs = Math.cos(th); return out.set(X * sn + Y * cs, Z, X * cs - Y * sn); },
    update(phase, t, amount = 1) {
      mat.opacity = 0.9 * amount; points.visible = amount > 0.004;
      const th = phase * Math.PI * 2, sn = Math.sin(th), cs = Math.cos(th), clock = phase * Math.PI * 2;
      for (let i = 0; i < n; i++) {
        const p = fam[which[i]], T = (p.n - 1) * 0.01, age = (((clock + off[i] * T) % T) + T) % T, f = age / 0.01, k = Math.min(p.n - 2, Math.floor(f)), w = f - k;
        const X = p.pts[k * 3] + (p.pts[k * 3 + 3] - p.pts[k * 3]) * w, Y = p.pts[k * 3 + 1] + (p.pts[k * 3 + 4] - p.pts[k * 3 + 1]) * w, Z = p.pts[k * 3 + 2] + (p.pts[k * 3 + 5] - p.pts[k * 3 + 2]) * w;
        pos[i * 3] = X * sn + Y * cs; pos[i * 3 + 1] = Z; pos[i * 3 + 2] = X * cs - Y * sn;
        const u = age / T; c.copy(cool).lerp(warm, u * u); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;   // it heats as it falls faster
      }
      g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
      hot.position.set(hx * sn + hy * cs, 0, hx * cs - hy * sn); hot.material.opacity = 0.85 * amount * (0.85 + 0.15 * Math.sin(t * 9.0)); hot.visible = amount > 0.004;
    } };
}

// The edge of each star's hold in the plane of the orbit (the Roche lobes): two closed curves that meet at the inner
// Lagrange point. Add .group to system.group and call update(phase). The partner fills its curve; Algol sits well inside its own.
export function rocheLobes({ color = 0x9fd0ff, opacity = 0.35 } = {}) {
  const S = R.setup(SHARE_A), L = R.lobes(S, 220), group = new THREE.Group();
  const mk = pts => { const p = []; for (const [x, y] of pts.concat([pts[0]])) p.push(x, 0, y);   // drawn in a frame where X is +x and Y is +z; update() turns it
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    return new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending })); };
  const a = mk(L.a), b = mk(L.b); group.add(a, b);
  const l1 = glow(color); l1.scale.setScalar(0.035); l1.position.set(S.l1, 0, 0); group.add(l1);
  // local (x, z) = (X, Y); the system frame wants X along (sin th, cos th) and Y along (cos th, -sin th): a turn about y with a flip of z
  return { group, a, b, l1, S, update(phase, alpha = 1) {
    const th = phase * Math.PI * 2, sn = Math.sin(th), cs = Math.cos(th);
    group.matrix.set(sn, 0, cs, 0, 0, 1, 0, 0, cs, 0, -sn, 0, 0, 0, 0, 1); group.matrixAutoUpdate = false;
    a.material.opacity = b.material.opacity = opacity * alpha; l1.material.opacity = 0.9 * alpha; group.visible = alpha > 0.004;
  } };
}
