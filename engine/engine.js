// The 3D renderer's engine: one WebGL renderer, a post chain (bloom, then the music-driven finish: flash, chromatic
// aberration, grain, scanlines, vignette, the caption layer), the shot list, and the music as functions of time.
//
// THE RULE: a frame is a pure function of t. Shots are rendered in chunks by separate browsers, so nothing may carry
// state from one frame to the next (no integrating, no Math.random): a scene computes everything from its own clock u.
// Use E.rand(seed) for fixed randomness at build time.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';
import { Hud } from './hud.js';

export const W = 1280, H = 720;
// the drawing buffer is W*PR x H*PR: render.mjs sets the page's deviceScaleFactor (SCENE3D_SCALE, 3 = 4K), and the
// scenes keep laying out in 1280x720 units
export const PR = Math.max(1, Math.round(globalThis.devicePixelRatio || 1));
export const TEXT_LAYER = 1;   // text cards live here: drawn after the bloom, so lettering stays crisp (cpuchip: "less bloom on the lettering")

// draws only the text layer, over what is already there (after the bloom pass)
class TextPass extends RenderPass {
  constructor() { super(new THREE.Scene(), new THREE.PerspectiveCamera()); this.clear = false; this.needsSwap = false; }
  render(renderer, writeBuffer, readBuffer, dt, mask) {
    const m = this.camera.layers.mask; this.camera.layers.set(TEXT_LAYER);
    const bg = this.scene.background; this.scene.background = null;
    super.render(renderer, writeBuffer, readBuffer, dt, mask);
    this.scene.background = bg; this.camera.layers.mask = m;
  }
}

export function rand(seed = 1) {  // a seeded generator (Park-Miller), for build-time randomness only
  let s = (seed * 2654435761) % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
export const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export const clamp01 = x => Math.max(0, Math.min(1, x));

// The music, from beats.json: per-frame envelopes and the kick list, read as functions of t.
// CALM: cpuchip, after v2: "theres a lot of bright flashing to the beat. A few times a second ... awake me would
// appreciate not so much everything flashing with the beat". The kicks come 2-3 a second, so every scene's
// kick-driven light is scaled by PULSE_GAIN, and the kick counter the scenes flip colours with steps once per
// FLIP_KICKS kicks (about every 3 s) instead of on every kick.
export const PULSE_GAIN = 0.35, FLIP_KICKS = 8;
export class Music {
  constructor(b) { this.b = b; this.k = b.kicks || []; this.fps = b.fps; }
  env(name, t) { const a = this.b.frames[name]; const i = Math.min(a.length - 1, Math.max(0, Math.floor(t * this.fps))); return a[i]; }
  // the kicks' afterglow: each kick adds exp(-(t - k)/decay)
  pulse(t, decay = 0.14) {
    let lo = 0, hi = this.k.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (this.k[m] <= t) lo = m + 1; else hi = m; }
    let v = 0;
    for (let i = lo - 1; i >= 0 && t - this.k[i] < decay * 6; i--) v += Math.exp(-(t - this.k[i]) / decay);
    return Math.min(1.5, v) * PULSE_GAIN;
  }
  kicksBefore(t) {  // a counter for cuts and colour flips: steps once per FLIP_KICKS kicks (CALM, above)
    return Math.floor(this.kicksSoFar(t) / FLIP_KICKS);
  }
  kicksSoFar(t) {   // the raw count of kicks before t
    let lo = 0, hi = this.k.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (this.k[m] <= t) lo = m + 1; else hi = m; }
    return lo;
  }
  lastKick(t) { const n = this.kicksSoFar(t); return n ? this.k[n - 1] : -1e9; }
  drop(t, len = 1.2) {  // a decaying hit after each detected drop
    let v = 0; for (const d of this.b.drops || []) if (t >= d && t - d < len * 4) v = Math.max(v, Math.exp(-(t - d) / len));
    return v;
  }
}

const FinishShader = {
  uniforms: {
    tDiffuse: { value: null }, tHud: { value: null }, uTime: { value: 0 }, uFlash: { value: 0 }, uAberr: { value: 0.0015 },
    uGrain: { value: 0.05 }, uScan: { value: 0 }, uVignette: { value: 0.35 }, uMono: { value: 0 }, uMonoTint: { value: new THREE.Color(1, 0.25, 0.2) },
    uBlack: { value: 0 }, uShake: { value: new THREE.Vector2(0, 0) },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform sampler2D tHud; uniform float uTime, uFlash, uAberr, uGrain, uScan, uVignette, uMono, uBlack;
    uniform vec3 uMonoTint; uniform vec2 uShake; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 uv = vUv + uShake;
      vec2 d = (uv - 0.5) * uAberr * 2.0;   // uAberr 0.0015 ~ 1 px at the edge
      vec3 c = vec3(texture2D(tDiffuse, uv + d).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - d).b);
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(c, l * uMonoTint * 1.6, uMono);
      c += uScan * 0.08 * sin(vUv.y * 720.0 * 3.14159);
      c += (hash(vUv * 977.0 + uTime) - 0.5) * uGrain;
      float v = smoothstep(0.85, 0.25, length(vUv - 0.5)); c *= mix(1.0, v, uVignette);
      // highlight roll-off (cpuchip, v3: "Hotspots where the object itself is bright"): above 0.6 luminance, half
      // as steep, so cores and glows stay bright without burning out
      float lum = dot(c, vec3(0.299, 0.587, 0.114));
      if (lum > 0.6) c *= (0.6 + (lum - 0.6) * 0.5) / lum;
      c *= 1.0 + 0.2 * clamp(uFlash * 2.0, 0.0, 1.0);   // a flash lifts the frame at most 20% (cpuchip: "lower it to just 20% brighter then normal")
      vec4 h = texture2D(tHud, vec2(vUv.x, vUv.y));
      c = c * (1.0 - h.a) + h.rgb;
      c *= 1.0 - clamp(uBlack, 0.0, 1.0);
      gl_FragColor = vec4(c, 1.0);
    }`,
};

// NaN and Inf pixels out of the scene before the bloom: the bloom's mip chain spreads one bad pixel into hard black
// rectangles. SwiftShader never showed them; the RTX 3090 under EGL did (Case Two v1, greenbank 13-24 s).
// uVis 1 paints them green instead, to find the object that makes them.
const ScrubShader = {
  uniforms: { tDiffuse: { value: null }, uVis: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uVis; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      if (uVis > 0.5) {   // NaN green, Inf blue, below zero red
        if (any(isnan(c))) { gl_FragColor = vec4(0.0, 1.0, 0.0, 1.0); return; }
        if (any(isinf(c))) { gl_FragColor = vec4(0.0, 0.0, 1.0, 1.0); return; }
        if (any(lessThan(c, vec4(0.0)))) { gl_FragColor = vec4(1.0, 0.0, 0.0, 1.0); return; }
      }
      // min and max return the number when the other side is NaN, so this holds even where a driver folds isnan away
      gl_FragColor = (any(isnan(c)) || any(isinf(c))) ? vec4(0.0) : min(max(c, vec4(0.0)), vec4(65000.0));
    }`,
};

// The scrub as a pass that writes back into the buffer the scene was drawn into, without a swap: the text layer is
// drawn later into that same buffer and is depth-tested against the scene's depth, which only that buffer holds.
// (v2 of Case Two used a plain ShaderPass here; its swap left the text pass with the other buffer's depth, and every
// depth-tested text card vanished: cpuchip, 2026-11-02, "several dialogs that were obviously missing text".)
class ScrubPass extends Pass {
  constructor() {
    super();
    this.needsSwap = false;
    this.scrub = new THREE.ShaderMaterial({ ...ScrubShader, uniforms: THREE.UniformsUtils.clone(ScrubShader.uniforms),
                                            depthTest: false, depthWrite: false });
    this.copy = new THREE.ShaderMaterial({ ...CopyShader, uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms),
                                           depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.tmp = new THREE.WebGLRenderTarget(W * PR, H * PR, { type: THREE.HalfFloatType, depthBuffer: false });
    this.quad = new FullScreenQuad();
  }
  get uniforms() { return this.scrub.uniforms; }
  setSize(w, h) { this.tmp.setSize(w, h); }
  render(renderer, writeBuffer, readBuffer) {
    const ac = renderer.autoClear;
    renderer.autoClear = false;                 // a clear here would wipe the very depth this pass exists to keep
    this.scrub.uniforms.tDiffuse.value = readBuffer.texture;
    this.quad.material = this.scrub; renderer.setRenderTarget(this.tmp); this.quad.render(renderer);
    this.copy.uniforms.tDiffuse.value = this.tmp.texture;
    this.quad.material = this.copy; renderer.setRenderTarget(readBuffer); this.quad.render(renderer);
    renderer.autoClear = ac;
  }
}

export class Engine {
  constructor(data, sceneModules) {
    this.data = data; this.music = new Music(data.beats); this.mods = sceneModules;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.renderer.setSize(W, H); this.renderer.setPixelRatio(PR);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.0;
    document.body.appendChild(this.renderer.domElement);
    this.pipeA = this.makePipe();
    this.pipeB = null;   // a second pipeline, made the first time two shots cross-fade (shot param `xfade`)
    this.built = new Map();   // shot index -> the built scene
  }

  // one full picture pipeline: the scene, the scrub, the glow, the crisp text, the output and the finish (with its own caption layer)
  makePipe() {
    const composer = new EffectComposer(this.renderer);
    const rp = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
    const bloom = new UnrealBloomPass(new THREE.Vector2(W * PR, H * PR), 0.9, 0.55, 0.15);
    const finish = new ShaderPass(FinishShader), tp = new TextPass(), scrub = new ScrubPass();
    scrub.uniforms.uVis.value = globalThis.SCENE3D_NANVIS ? 1 : 0;
    composer.addPass(rp); composer.addPass(scrub); composer.addPass(bloom); composer.addPass(tp);
    composer.addPass(new OutputPass()); composer.addPass(finish);
    const hud = new Hud(this.data); finish.uniforms.tHud.value = hud.texture;
    return { composer, rp, bloom, finish, tp, hud };
  }

  shotAt(t) {
    const s = this.data.shots; let k = 0;
    for (let i = 0; i < s.length; i++) if (s[i].t0 <= t) k = i;
    return k;
  }

  scene(k) {
    if (!this.built.has(k)) {
      for (const [j, b] of this.built) if (Math.abs(j - k) > 1) { b.dispose?.(); this.built.delete(j); }
      const shot = this.data.shots[k], mod = this.mods[shot.scene];
      if (!mod) throw new Error('no scene ' + shot.scene);
      this.built.set(k, mod.make({ THREE, W, H, rand, ease, clamp01, shot, music: this.music, data: this.data }));
    }
    return this.built.get(k);
  }

  // Shot k at film time t, through `pipe`. A shot's open and close to black: its own scene's curtain, unless the shot
  // sets `blink` (a quicker one, for short shots) or an edge of it is a cross-fade (shot param `xfade` on the later
  // shot), in which case the engine decides: no black at a cross-faded edge, a `blink` (default 0.4 s) at any other.
  renderShot(pipe, k, t, toScreen) {
    const shots = this.data.shots, shot = shots[k], sc = this.scene(k), m = this.music, u = t - shot.t0;
    const fx = { flash: 0, aberr: 0.0015, grain: 0.05, scan: 0, vignette: 0.35, mono: 0, black: 0, shake: [0, 0], bloom: 0.9, exposure: 1.0 };
    sc.update(u, { t, music: m, fx, shot });   // the scene sets its own camera and objects, and may change fx
    const xfIn = k > 0 && (shot.xfade || 0) > 0, xfOut = k + 1 < shots.length && (shots[k + 1].xfade || 0) > 0;
    if (shot.blink !== undefined || xfIn || xfOut) {
      const len = shot.t1 - shot.t0, b = Math.max(0.01, shot.blink ?? 0.4), sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
      fx.black = Math.max(xfIn ? 0 : 1 - sm(u / b), xfOut ? 0 : sm((u - (len - b)) / b));
    }
    const U = pipe.finish.uniforms;
    U.uTime.value = t % 100; U.uFlash.value = fx.flash; U.uAberr.value = fx.aberr; U.uGrain.value = fx.grain; U.uScan.value = fx.scan;
    U.uVignette.value = fx.vignette; U.uMono.value = fx.mono; U.uBlack.value = fx.black; U.uShake.value.set(fx.shake[0], fx.shake[1]);
    if (fx.monoTint) U.uMonoTint.value.set(fx.monoTint[0], fx.monoTint[1], fx.monoTint[2]);
    // the glow and the exposure are capped too, so no surge reads as a flash
    pipe.bloom.strength = Math.min(1.2, fx.bloom); this.renderer.toneMappingExposure = Math.min(1.1, fx.exposure);
    pipe.hud.draw(t, fx);
    pipe.rp.scene = sc.scene; pipe.rp.camera = sc.camera; pipe.tp.scene = sc.scene; pipe.tp.camera = sc.camera;
    pipe.composer.renderToScreen = toScreen;
    pipe.composer.render();
    return toScreen ? null : pipe.composer.readBuffer.texture;
  }

  render(t) {
    const k = this.shotAt(t), shot = this.data.shots[k], xf = shot.xfade || 0;
    if (!(k > 0 && xf > 0 && t - shot.t0 < xf)) { this.renderShot(this.pipeA, k, t, true); return; }
    // a cross-fade: the shot before keeps running for `xfade` seconds past its end while this one rises over it
    if (!this.pipeB) {
      this.pipeB = this.makePipe();
      this.mix = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: { tA: { value: null }, tB: { value: null }, uA: { value: 0 } }, depthTest: false, depthWrite: false,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D tA, tB; uniform float uA; varying vec2 vUv; void main(){ gl_FragColor = mix(texture2D(tA, vUv), texture2D(tB, vUv), uA); }' }));
      this.mixScene = new THREE.Scene(); this.mixScene.add(this.mix); this.mixCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    const x = Math.max(0, Math.min(1, (t - shot.t0) / xf)), a = x * x * (3 - 2 * x);
    this.mix.material.uniforms.tA.value = this.renderShot(this.pipeA, k - 1, t, false);
    this.mix.material.uniforms.tB.value = this.renderShot(this.pipeB, k, t, false);
    this.mix.material.uniforms.uA.value = a;
    this.renderer.setRenderTarget(null); this.renderer.render(this.mixScene, this.mixCam);
  }

  pixels() {
    const gl = this.renderer.getContext(), w = W * PR, h = H * PR, px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let s = ''; for (let i = 0; i < px.length; i += 0x8000) s += String.fromCharCode.apply(null, px.subarray(i, i + 0x8000));
    return btoa(s);
  }
}

// helpers the scenes share
export function textTexture(text, { size = 64, font = 'Liberation Mono', weight = 'bold', color = '#e8e4dc', pad = 16, glow = 0, outline = 0.1 } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  g.font = `${weight} ${size}px "${font}"`;
  const lines = String(text).split('\n'), w = Math.max(...lines.map(l => g.measureText(l).width));
  c.width = Math.ceil(w + pad * 2); c.height = Math.ceil(lines.length * size * 1.2 + pad * 2);
  g.font = `${weight} ${size}px "${font}"`; g.textBaseline = 'top'; g.fillStyle = color;
  if (outline) {   // a dark edge first, then the letters on it
    g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = Math.max(2, size * outline);
    lines.forEach((l, i) => g.strokeText(l, pad, pad + i * size * 1.2));
  }
  if (glow) { g.shadowColor = color; g.shadowBlur = glow; }
  lines.forEach((l, i) => g.fillText(l, pad, pad + i * size * 1.2));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return { tex, w: c.width, h: c.height };
}

export function textPlane(text, height, opts = {}) {  // a text card in world units: `height` tall
  const { tex, w, h } = textTexture(text, opts);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(height * w / h, height),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
  if (!opts.bloom) m.layers.set(TEXT_LAYER);   // crisp unless asked to glow ({bloom: true})
  return m;
}

export function starDome(rnd, n = 6000, radius = 900) {  // a sphere of stars around the scene
  const p = new Float32Array(n * 3), c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    p.set([r * Math.cos(a) * radius, u * radius, r * Math.sin(a) * radius], i * 3);
    const b = 0.3 + Math.pow(rnd(), 3) * 1.2, tint = rnd();
    c.set([b * (0.85 + 0.15 * tint), b * 0.9, b * (1.0 + 0.1 * (1 - tint))], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
}

export function glowSprite(color = 0xffffff, size = 1) {  // a soft round light
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.set(size, size, 1); return s;
}
