// The physics of gas leaving one star for the other in a close pair, as far as gravity and rotation alone decide it.
// No drawing here and no imports: numbers only, so `node engine/rochetest.mjs` can check it.
//
// THE SETTING (the circular restricted three-body problem): two stars on a circular orbit, seen in the frame that
// turns with them. Units: their separation is 1, the sum of their masses is 1 (times G), and the orbit's angular speed
// is 1, so one turn takes 2 pi. Axes: X from the gainer (star A) toward the donor (star B), the centre of mass at 0;
// Y the way the donor is moving; Z up out of the orbit. `mb` is the donor's share of the mass (Algol: 0.770 / 4.16 =
// 0.185, Kolbas et al. 2015), so the gainer sits at X = -mb and the donor at X = 1 - mb.
//
// A parcel of gas with no pressure on it then moves by
//     x'' =  2 y' + x - ma (x - xa) / ra^3 - mb (x - xb) / rb^3
//     y'' = -2 x' + y - ma  y       / ra^3 - mb  y       / rb^3
//     z'' =           - ma  z       / ra^3 - mb  z       / rb^3
// (both stars' gravity, the centrifugal term x, y, and the Coriolis term 2 y', -2 x'): a "ballistic" stream, the
// first-order account of where the gas goes. I recalled it as Lubow and Shu's (1975); neither the film's writer nor its
// fact-checker has that paper open, so a film names NO source for it: "our computation". It leaves out the gas's own pressure, the
// splash where the stream lands, and the donor's magnetic field, which Richards, Agafonov and Sharova (2012) found
// deflects Algol's real stream out of the orbital plane. A film that draws these paths says so.

export function setup(mb) {
  const ma = 1 - mb, xa = -mb, xb = 1 - mb;
  const acc = (x, y, z, vx, vy) => {
    const dxa = x - xa, dxb = x - xb, ra3 = Math.pow(dxa * dxa + y * y + z * z, 1.5), rb3 = Math.pow(dxb * dxb + y * y + z * z, 1.5);
    return [2 * vy + x - ma * dxa / ra3 - mb * dxb / rb3, -2 * vx + y - ma * y / ra3 - mb * y / rb3, -ma * z / ra3 - mb * z / rb3];
  };
  // the effective potential (lower is deeper); its level through L1 is the edge of each star's hold, the Roche lobes
  const pot = (x, y, z = 0) => -ma / Math.hypot(x - xa, y, z) - mb / Math.hypot(x - xb, y, z) - 0.5 * (x * x + y * y);
  // L1: the point between the stars where the pulls and the spin cancel (the force along X is zero)
  let lo = xa + 1e-4, hi = xb - 1e-4;
  const fx = x => acc(x, 0, 0, 0, 0)[0];
  for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (fx(lo) * fx(mid) <= 0) hi = mid; else lo = mid; }
  const l1 = (lo + hi) / 2;
  return { ma, mb, xa, xb, l1, acc, pot, potL1: pot(l1, 0, 0) };
}

// One parcel's path from near L1: start state [x, y, z, vx, vy, vz], stepped by Runge-Kutta 4 until it comes within
// `ra` of the gainer's centre (it lands), within `rb` of the donor's (it falls back), or `tmax` passes. Returns
// { pts: Float32Array of x, y, z every `store` of time, n, time, end: 'gainer' | 'donor' | 'free', rmin }.
export function path(S, s0, { ra, rb = 0, dt = 0.002, store = 0.01, tmax = 14 } = {}) {
  let [x, y, z, vx, vy, vz] = s0, t = 0, rmin = 1e9, end = 'free';
  const out = [x, y, z], every = Math.round(store / dt);
  const f = (x, y, z, vx, vy, vz) => { const a = S.acc(x, y, z, vx, vy); return [vx, vy, vz, a[0], a[1], a[2]]; };
  for (let k = 1; t < tmax; k++) {
    const k1 = f(x, y, z, vx, vy, vz);
    const k2 = f(x + k1[0] * dt / 2, y + k1[1] * dt / 2, z + k1[2] * dt / 2, vx + k1[3] * dt / 2, vy + k1[4] * dt / 2, vz + k1[5] * dt / 2);
    const k3 = f(x + k2[0] * dt / 2, y + k2[1] * dt / 2, z + k2[2] * dt / 2, vx + k2[3] * dt / 2, vy + k2[4] * dt / 2, vz + k2[5] * dt / 2);
    const k4 = f(x + k3[0] * dt, y + k3[1] * dt, z + k3[2] * dt, vx + k3[3] * dt, vy + k3[4] * dt, vz + k3[5] * dt);
    x += (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) * dt / 6; y += (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) * dt / 6; z += (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]) * dt / 6;
    vx += (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]) * dt / 6; vy += (k1[4] + 2 * k2[4] + 2 * k3[4] + k4[4]) * dt / 6; vz += (k1[5] + 2 * k2[5] + 2 * k3[5] + k4[5]) * dt / 6;
    t += dt;
    const dA = Math.hypot(x - S.xa, y, z), dB = Math.hypot(x - S.xb, y, z); if (dA < rmin) rmin = dA;
    if (k % every === 0) out.push(x, y, z);
    if (dA <= ra) { end = 'gainer'; out.push(x, y, z); break; }
    if (rb && dB <= rb && t > 0.3) { end = 'donor'; out.push(x, y, z); break; }
    if (Math.hypot(x, y) > 4) break;
  }
  return { pts: new Float32Array(out), n: out.length / 3, time: t, end, rmin };
}

// A family of paths that makes a stream: K parcels leaving L1 toward the gainer at about the gas's own thermal speed
// (`v0`, in units of the orbital speed: Algol's partner at 4,900 K gives a sound speed near 6 km/s against a relative
// orbital speed near 240 km/s, about 0.025: our arithmetic), each with a slightly different speed, direction and height.
// `rnd` is a seeded generator. The spread is the stream's width; it is a choice, not a measurement.
export function family(S, rnd, { K = 56, v0 = 0.03, ra, rb = 0 } = {}) {
  const paths = [];
  for (let k = 0; k < K; k++) {
    const sp = v0 * (0.5 + 1.1 * rnd()), ang = (rnd() - 0.5) * 0.7, up = (rnd() - 0.5) * 0.35;   // toward the gainer is -X
    const s0 = [S.l1 - 0.004 - 0.004 * rnd(), (rnd() - 0.5) * 0.012, (rnd() - 0.5) * 0.012, -sp * Math.cos(ang) * Math.cos(up), sp * Math.sin(ang), sp * Math.sin(up)];
    paths.push(path(S, s0, { ra, rb }));
  }
  return paths;
}

// The Roche lobes in the orbital plane: for each star, the closed curve where the potential equals its value at L1.
// Returns { a: [[x, y], ...], b: [[x, y], ...] }, n points each, found by bisection outward along rays from each star.
export function lobes(S, n = 180) {
  const one = (cx) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const th = i / n * Math.PI * 2, cx_ = Math.cos(th), sy = Math.sin(th);
      // along the ray the potential rises from the star outward; the lobe's edge is where it first reaches the L1 level
      const far = Math.abs(S.l1 - cx) * 1.0005, h = far / 500; let r = h;
      while (r < far && S.pot(cx + cx_ * r, sy * r) < S.potL1) r += h;
      let lo = r - h, hi = Math.min(r, far);
      for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (S.pot(cx + cx_ * mid, sy * mid) >= S.potL1) hi = mid; else lo = mid; }
      pts.push([cx + cx_ * hi, sy * hi]);
    }
    return pts;
  };
  return { a: one(S.xa), b: one(S.xb) };
}
