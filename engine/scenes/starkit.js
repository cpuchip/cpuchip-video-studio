// The sky series' kit: the real sky as a sphere of stars you stand inside, and the ground you stand on.
//
// The stars are assets/sky/stars.bin (tools/skystars.py, from the SAO Star Catalog; the terms sentence is in
// assets/sky/stars.json and NOTICE.md): 5 floats a star, a unit vector on equatorial J2000 axes, V, and a
// spectral code. Nothing here invents a star. The sky sits at infinity: Sky.follow(camera) each frame.
//
// World axes for a scene on the ground: +x east, +y up, +z south (so a camera looking down -z faces north).
// Sky.orient(latitude, local sidereal time) turns the star sphere to that place and moment.
// THE RULE holds: build once, drive by update(u); twinkle is a function of time, never a counter.
import * as THREE from 'three';

export const W = 1280, H = 720;
let BIN = null, META = null;

let MW = null;   // the Milky Way photograph (ESO/S. Brunier, CC BY 4.0), if the film has it: assets/algol/milkyway_eso0932a.jpg
export async function preload() {
  if (BIN) return;
  const [b, m] = await Promise.all([fetch('./assets/sky/stars.bin').then(r => r.arrayBuffer()), fetch('./assets/sky/stars.json').then(r => r.json())]);
  BIN = new Float32Array(b); META = m;
  MW = await new Promise(res => new THREE.TextureLoader().load('./assets/algol/milkyway_eso0932a.jpg', tx => {
    tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = THREE.RepeatWrapping; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.anisotropy = 4; res(tx);
  }, undefined, () => res(null)));
}
export const meta = () => META;

// ---- time and place -------------------------------------------------------------------------------------------
// Greenwich mean sidereal time in degrees (Meeus, Astronomical Algorithms, eq. 12.4, its first two terms), then the
// local one for a longitude east of Greenwich. Precession from J2000 to the date (about 0.37 degrees in 2026) and
// refraction are left out: both are far below what a frame shows. tools/skycheck.py compares this with astropy.
export function lstDeg(utcMs, lonEastDeg) {
  const jd = utcMs / 86400000 + 2440587.5;
  const g = 280.46061837 + 360.98564736629 * (jd - 2451545.0);
  return (((g + lonEastDeg) % 360) + 360) % 360;
}

// equatorial unit vector -> world (+x east, +y up, +z south), for latitude phi and local sidereal time, in degrees
export function horizonMatrix4(latDeg, lst) {
  const p = latDeg * Math.PI / 180, a = lst * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), cp = Math.cos(p), sp = Math.sin(p);
  return new THREE.Matrix4().set(
    -s, c, 0, 0,
    cp * c, cp * s, sp, 0,
    sp * c, sp * s, -cp, 0,
    0, 0, 0, 1);
}

// where a world direction is in the sky: altitude and azimuth in degrees (azimuth from north through east)
export function altAz(d) {
  const v = d.clone().normalize();
  return { alt: Math.asin(v.y) * 180 / Math.PI, az: ((Math.atan2(v.x, -v.z) * 180 / Math.PI) + 360) % 360 };
}

// a world point -> where it lands on the 1280x720 frame (for labels drawn on the caption layer)
export function screen(p, camera) {
  const v = p.clone().project(camera);
  return { x: (v.x * 0.5 + 0.5) * W, y: (0.5 - v.y * 0.5) * H, front: v.z < 1 && v.z > -1 };
}

// ---- the stars ------------------------------------------------------------------------------------------------
const VERT = `
  attribute float aMag; attribute float aCode; attribute float aSeed;
  uniform float uPx, uLimit, uGround, uTime, uTwinkle, uGain, uSize;
  varying float vA; varying vec3 vC;
  vec3 tint(float c){   // spectral class -> a tint: O B blue-white, A white, F G warm white, K M orange
    if (c > 8.0) return vec3(1.0, 0.98, 0.95);
    vec3 o = vec3(0.66, 0.78, 1.0), a = vec3(0.86, 0.91, 1.0), g = vec3(1.0, 0.94, 0.80), m = vec3(1.0, 0.70, 0.46);
    if (c < 2.0) return mix(o, a, c / 2.0);
    if (c < 4.2) return mix(a, g, (c - 2.0) / 2.2);
    return mix(g, m, clamp((c - 4.2) / 2.6, 0.0, 1.0));
  }
  void main(){
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec3 dir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
    float s = uSize * 6.5 * pow(10.0, -0.1 * aMag);          // a magnitude is a factor 1.26 in size here: compressed, as an eye does
    float a = uGain * min(1.0, s * s) * (0.55 + 0.45 * min(1.0, s / 3.0));
    a *= 1.0 - smoothstep(uLimit - 0.6, uLimit + 0.4, aMag);  // the faintest star this sky shows
    // on the ground: nothing below the horizon, and the air dims what is low
    float low = smoothstep(-0.015, 0.02, dir.y) * mix(0.35, 1.0, smoothstep(0.0, 0.35, dir.y));
    a *= mix(1.0, low, uGround);
    a *= 1.0 + uTwinkle * (1.0 - 0.6 * clamp(dir.y, 0.0, 1.0)) * sin(uTime * (5.0 + 9.0 * aSeed) + aSeed * 40.0);
    vA = a; vC = tint(aCode);
    gl_PointSize = uPx * clamp(s, 1.15, 11.0);
  }`;
const FRAG = `
  varying float vA; varying vec3 vC; uniform float uColor;
  void main(){
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float k = exp(-d * d * 4.0) * (1.0 - smoothstep(0.85, 1.0, d));
    gl_FragColor = vec4(mix(vec3(1.0), vC, uColor) * vA * k, 1.0);
  }`;

export class Sky {
  // radius: how far the star sphere is drawn (it follows the camera, so this only has to clear the scene)
  constructor({ radius = 2000, limit = 6.5, hide = [] } = {}) {
    if (!BIN) throw new Error('starkit: preload() first');
    this.R = radius; this.n = META.count; this.group = new THREE.Group();
    const pos = new Float32Array(this.n * 3), mag = new Float32Array(this.n), code = new Float32Array(this.n), seed = new Float32Array(this.n);
    const gone = new Set(hide.map(h => this.index(h)));
    for (let i = 0; i < this.n; i++) {
      pos[i * 3] = BIN[i * 5] * radius; pos[i * 3 + 1] = BIN[i * 5 + 1] * radius; pos[i * 3 + 2] = BIN[i * 5 + 2] * radius;
      mag[i] = gone.has(i) ? 99 : BIN[i * 5 + 3]; code[i] = BIN[i * 5 + 4];
      seed[i] = ((i * 2654435761) >>> 0) / 4294967296;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
    g.setAttribute('aCode', new THREE.BufferAttribute(code, 1)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.u = {
      uPx: { value: Math.max(1, Math.round(globalThis.devicePixelRatio || 1)) }, uLimit: { value: limit }, uGround: { value: 1 },
      uTime: { value: 0 }, uTwinkle: { value: 0.12 }, uGain: { value: 1 }, uSize: { value: 1 }, uColor: { value: 0.75 },
    };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    this.points.frustumCulled = false; this.points.renderOrder = -5;
    this.group.add(this.points);
  }

  index(name) {
    const s = typeof name === 'number' ? { i: name } : META.named[name];
    if (!s) throw new Error('starkit: no star named ' + name);
    return s.i;
  }
  info(name) { return META.named[name]; }
  // the star's place on the sphere, in the sky group's own (equatorial) frame, at the sphere's radius times k
  eq(name, k = 1) { const i = this.index(name); return new THREE.Vector3(BIN[i * 5], BIN[i * 5 + 1], BIN[i * 5 + 2]).multiplyScalar(this.R * k); }
  // the same, in the world (after orient and follow)
  world(name, k = 1) { this.group.updateMatrixWorld(true); return this.eq(name, k).applyMatrix4(this.group.matrixWorld); }
  dir(name) { this.group.updateMatrixWorld(true); return this.eq(name).transformDirection(this.group.matrixWorld); }   // forced: right even before the first follow()
  mag(name) { return BIN[this.index(name) * 5 + 3]; }

  // turn the sphere for a latitude and a local sidereal time (degrees); a scene in space can skip this
  orient(latDeg, lst) { this.group.matrix.copy(horizonMatrix4(latDeg, lst)); this.group.matrixAutoUpdate = false; this._m = this.group.matrix.clone(); return this; }
  // keep the sphere centred on the camera (the stars are at infinity), and tick the twinkle
  follow(camera, t = 0) {
    const m = (this._m || new THREE.Matrix4()).clone(); m.setPosition(camera.position);
    this.group.matrix.copy(m); this.group.matrixAutoUpdate = false; this.group.updateMatrixWorld(true);
    this.u.uTime.value = t % 1000;
  }

  // The Milky Way as a photograph behind the catalogue's stars: ESO's all-sky panorama (credit "ESO/S. Brunier", CC BY
  // 4.0: the credit must be on screen or in the end credits, and the film says it is a photograph). The picture is an
  // equirectangular map, longitude growing to the left, in a frame 3.7 degrees off IAU galactic coordinates: the rotation
  // below was fitted by the picture's sourcing pass against this file's own stars (148 stars to V 3: median 2.0 px of
  // 6000). Returns the mesh; set .material.uniforms.uGain (1.2 is a dark country sky, 2.4 a long exposure) and it
  // obeys the sky's uGround like the stars do. Drawn before the stars.
  milkyWay({ gain = 1.6 } = {}) {
    if (!MW) return null;
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, transparent: true, blending: THREE.AdditiveBlending,
      uniforms: { uMap: { value: MW }, uGain: { value: gain }, uGround: this.u.uGround, uFloor: { value: 0.045 } },
      vertexShader: 'varying vec3 vE; varying vec3 vW; void main(){ vE = normalize(position); vW = normalize((modelMatrix * vec4(position, 0.0)).xyz); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform sampler2D uMap; uniform float uGain, uGround, uFloor; varying vec3 vE; varying vec3 vW;
        const mat3 GAL = mat3(-0.0548755604, 0.4941094279, -0.8676661490, -0.8734370902, -0.4448296300, -0.1980763734, -0.4838350155, 0.7469822445, 0.4559837762);   // equatorial J2000 -> galactic (columns)
        const mat3 FIT = mat3(0.998020, -0.055203, 0.030134, 0.055721, 0.998308, -0.016618, -0.029165, 0.018264, 0.999408);                                   // galactic -> the picture's own frame (columns)
        void main(){
          vec3 v = FIT * (GAL * normalize(vE));
          float lon = atan(v.y, v.x), lat = asin(clamp(v.z, -1.0, 1.0));
          vec2 uv = vec2(0.5 - lon / 6.28318530718, 0.5 + lat / 3.14159265359);
          vec3 c = texture2D(uMap, uv).rgb;
          c = max(c - uFloor, 0.0) / (1.0 - uFloor);
          // a planet was in the photograph when it was taken (RA 349.61, Dec -3.89 deg, found by a brightness scan; ESO's page:
          // "objects from the Solar System came and went through the star fields"). It is not there on the film's night: taken out.
          c *= 1.0 - smoothstep(0.99897, 0.99978, dot(normalize(vE), vec3(0.981352, -0.179864, -0.067806)));   // gone inside 1.2 deg, untouched beyond 2.6
          float low = smoothstep(-0.01, 0.03, vW.y) * mix(0.3, 1.0, smoothstep(0.0, 0.4, vW.y));
          gl_FragColor = vec4(pow(c, vec3(1.3)) * uGain * mix(1.0, low, uGround), 1.0);   // a little contrast: the photograph is a long exposure, an eye sees less
        }`,
    });
    const s = new THREE.Mesh(new THREE.SphereGeometry(this.R * 1.02, 96, 48), m); s.frustumCulled = false; s.renderOrder = -6; this.group.add(s); return s;
  }

  // lines between named stars (a constellation figure): pairs [[a, b], ...]; returns the object, opacity in .material
  lines(pairs, { color = 0x9fc4ff, opacity = 0.55, k = 0.995 } = {}) {
    const p = [];
    for (const [a, b] of pairs) {   // each segment follows the sphere: 12 short chords, pulled in a little from the stars
      const A = this.eq(a, 1).normalize(), B = this.eq(b, 1).normalize();
      for (let s = 0; s < 12; s++) {
        const f0 = 0.06 + 0.88 * s / 12, f1 = 0.06 + 0.88 * (s + 1) / 12;
        const v0 = A.clone().lerp(B, f0).normalize().multiplyScalar(this.R * k), v1 = A.clone().lerp(B, f1).normalize().multiplyScalar(this.R * k);
        p.push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    l.frustumCulled = false; l.renderOrder = -4; this.group.add(l); return l;
  }

  // a star drawn on its own, so a scene can change its light: hide it in the field (constructor `hide`), then this.
  // size is in degrees of sky for magnitude 0; set .userData.setMag(m) each frame.
  lamp(name, { color = 0xfff4e0 } = {}) {
    const s = glow(color); const at = this.eq(name, 0.99); s.position.copy(at);
    const deg = this.R * Math.PI / 180;
    s.userData.setMag = (m, gain = 1) => { const k = 6.5 * Math.pow(10, -0.1 * m) / 6.5; s.scale.setScalar(deg * 1.9 * k * Math.sqrt(gain)); s.material.opacity = Math.min(1, 0.95 * gain); };
    s.userData.setMag(this.mag(name)); s.renderOrder = -3; this.group.add(s); return s;
  }

  // a thin ring round a star (a mark, not a light): size in degrees of sky
  ring(name, { deg = 2.2, color = 0xffd27a, opacity = 0.9 } = {}) {
    const r = this.R * Math.PI / 180 * deg / 2;
    const g = new THREE.RingGeometry(r * 0.94, r, 64);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthTest: false, depthWrite: false }));
    const at = this.eq(name, 0.985); m.position.copy(at); m.lookAt(0, 0, 0); m.renderOrder = -2; m.frustumCulled = false; this.group.add(m); return m;
  }
}

let GLOW = null;
export function glow(color = 0xffffff) {   // a soft round light, additive
  if (!GLOW) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.12, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); GLOW = new THREE.CanvasTexture(c);
  }
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
}

// ---- the night air and the ground -----------------------------------------------------------------------------
// A dome of night: nearly black overhead, a deep blue toward the horizon, a faint warm band low down (a town far off).
// Drawn first. `glowAz` (degrees) is where the warm band is strongest.
export function nightDome({ radius = 3000, glowAz = 250, strength = 1 } = {}) {
  const a = glowAz * Math.PI / 180;
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { uGlow: { value: new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)) }, uK: { value: strength } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 vD; uniform vec3 uGlow; uniform float uK;
      void main(){
        vec3 d = normalize(vD); float h = clamp(d.y, -1.0, 1.0);
        vec3 zen = vec3(0.0015, 0.0025, 0.007), hor = vec3(0.010, 0.020, 0.045);
        vec3 c = mix(hor, zen, pow(smoothstep(-0.05, 0.9, h), 0.55));
        float town = pow(max(0.0, dot(normalize(vec3(d.x, 0.0, d.z)), uGlow)), 3.0) * exp(-max(h, 0.0) * 9.0);
        c += vec3(0.060, 0.034, 0.014) * town;
        if (h < 0.0) c *= 0.25;
        gl_FragColor = vec4(c * uK, 1.0);
      }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), m); s.renderOrder = -10; s.frustumCulled = false; return s;
}

// A hill's black edge against the sky, and two small figures on it: a grown-up and a child, the child pointing up.
// The hill is a ring of ground around the origin whose rim rises and falls a little (fixed by `seed`); the figures stand
// at azimuth `az` degrees, `dist` metres out. Everything is flat black: a silhouette, not a model of anyone.
export function hill({ az = 80, dist = 9, seed = 3, rim = 60, lift = 0.7 } = {}) {
  // drawn with the see-through things and after them (renderOrder 5): the stars are additive and would otherwise shine through the figures
  const grp = new THREE.Group(), black = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide, transparent: true, depthWrite: false });
  const h = th => 1.1 * Math.sin(th * 2.0 + seed) + 0.6 * Math.sin(th * 5.0 + seed * 2.3) + 0.25 * Math.sin(th * 11.0 + seed * 0.7);
  const p = [], idx = [], N = 240;
  for (let i = 0; i <= N; i++) {
    const th = i / N * Math.PI * 2, x = Math.sin(th) * rim, z = -Math.cos(th) * rim;
    p.push(x, 1.2 + h(th), z, x, -30, z);
    if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx);
  grp.add(new THREE.Mesh(g, black));
  const floor = new THREE.Mesh(new THREE.CircleGeometry(rim, 48), black); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.02; grp.add(floor);
  // the figures: a head, a body, legs, and for the child an arm raised toward the sky
  const person = (tall, point) => {
    const s = new THREE.Shape(), w = tall * 0.14;
    s.moveTo(-w, 0); s.lineTo(-w * 0.9, tall * 0.46); s.lineTo(-w * 1.25, tall * 0.78); s.lineTo(-w * 0.5, tall * 0.84);
    s.lineTo(w * 0.5, tall * 0.84); s.lineTo(w * 1.25, tall * 0.78); s.lineTo(w * 0.9, tall * 0.46); s.lineTo(w, 0); s.lineTo(w * 0.15, 0);
    s.lineTo(0, tall * 0.40); s.lineTo(-w * 0.15, 0); s.closePath();
    const f = new THREE.Group(); f.add(new THREE.Mesh(new THREE.ShapeGeometry(s), black));
    const head = new THREE.Mesh(new THREE.CircleGeometry(tall * 0.085, 24), black); head.position.y = tall * 0.925; f.add(head);
    if (point) {
      const arm = new THREE.Mesh(new THREE.PlaneGeometry(tall * 0.07, tall * 0.44), black);
      arm.position.set(w * 1.5, tall * 0.94, 0); arm.rotation.z = -0.62; f.add(arm);
    }
    return f;
  };
  const a = az * Math.PI / 180, at = (d, side) => new THREE.Vector3(Math.sin(a) * d + Math.cos(a) * side, 0, -Math.cos(a) * d + Math.sin(a) * side);
  const big = person(1.75, false), small = person(1.1, true);
  big.position.copy(at(dist, -0.45)); small.position.copy(at(dist, 0.35));
  big.position.y = small.position.y = lift;      // they stand on a rise, so they show against the sky and not the ground
  const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), black); mound.scale.set(7.5, lift + 0.04, 3.2);
  mound.position.copy(at(dist + 0.2, 0)); mound.rotation.y = -a; grp.add(mound);
  for (const f of [big, small]) { f.lookAt(0, f.position.y, 0); grp.add(f); }
  grp.traverse(o => { if (o.isMesh) o.renderOrder = 5; });
  grp.userData = { big, small };
  return grp;
}
