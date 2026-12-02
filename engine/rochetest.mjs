// Checks on scenes/rochekit.js that can fail. Run: node engine/rochetest.mjs
import { setup, path, family, lobes } from './scenes/rochekit.js';
let bad = 0; const ok = (name, cond, got) => { console.log((cond ? 'ok  ' : 'FAIL') + ' ' + name + (got !== undefined ? '  [' + got + ']' : '')); if (!cond) bad++; };
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(11);

// 1. equal masses: L1 is the midpoint, and the two lobes are mirror images
{ const S = setup(0.5); ok('equal masses: L1 at the centre', Math.abs(S.l1) < 1e-9, S.l1.toExponential(2));
  const L = lobes(S, 90); const ra = Math.max(...L.a.map(p => Math.hypot(p[0] - S.xa, p[1]))), rb = Math.max(...L.b.map(p => Math.hypot(p[0] - S.xb, p[1])));
  ok('equal masses: lobes the same size', Math.abs(ra - rb) < 1e-3, ra.toFixed(4) + ' ' + rb.toFixed(4)); }

// 2. Algol (donor share 0.185): L1 against the textbook fit x_L1 = 0.5 + 0.227 log10(M_gainer / M_donor) from the gainer
{ const S = setup(0.185), fit = 0.5 + 0.227 * Math.log10(0.815 / 0.185), mine = S.l1 - S.xa;
  ok('Algol: L1 from the gainer near the fit 0.646', Math.abs(mine - fit) < 0.01, mine.toFixed(4) + ' vs ' + fit.toFixed(4));
  // the force really vanishes there, and the potential there is a saddle: a maximum along X, a minimum across it
  const a = S.acc(S.l1, 0, 0, 0, 0); ok('Algol: no force at L1', Math.hypot(a[0], a[1]) < 1e-9, Math.hypot(a[0], a[1]).toExponential(1));
  ok('Algol: L1 is a saddle', S.pot(S.l1 + 0.01, 0) < S.potL1 && S.pot(S.l1 - 0.01, 0) < S.potL1 && S.pot(S.l1, 0.01) > S.potL1);
  // 3. the donor's lobe against Eggleton's formula for its volume radius (0.2606): the plane's cut should straddle it
  const L = lobes(S), rs = L.b.map(p => Math.hypot(p[0] - S.xb, p[1])), rmin = Math.min(...rs), rmax = Math.max(...rs), q = 0.185 / 0.815, egg = 0.49 * q ** (2 / 3) / (0.6 * q ** (2 / 3) + Math.log(1 + q ** (1 / 3)));
  ok('Algol: donor lobe straddles Eggleton 0.2606', rmin < egg && rmax > egg, rmin.toFixed(3) + ' .. ' + rmax.toFixed(3) + ' around ' + egg.toFixed(4));
  ok('Algol: donor lobe reaches L1', Math.abs(rmax - (S.xb - S.l1)) < 2e-3, rmax.toFixed(4) + ' vs ' + (S.xb - S.l1).toFixed(4));
  // 4. energy: along a free path the Jacobi constant C = -2 pot - v^2 must not drift
  const s0 = [S.l1 - 0.005, 0, 0, -0.03, 0, 0], P = path(S, s0, { ra: 0.02, tmax: 6 });
  // re-integrate by hand to read speeds: use two close stores
  const jac = (x, y, z, vx, vy, vz) => -2 * S.pot(x, y, z) - (vx * vx + vy * vy + vz * vz);
  let st = s0.slice(), C0 = jac(...st), dt = 0.002, worst = 0;
  const f = (x, y, z, vx, vy, vz) => { const a = S.acc(x, y, z, vx, vy); return [vx, vy, vz, a[0], a[1], a[2]]; };
  for (let k = 0; k < 600; k++) { const k1 = f(...st), k2 = f(...st.map((v, i) => v + k1[i] * dt / 2)), k3 = f(...st.map((v, i) => v + k2[i] * dt / 2)), k4 = f(...st.map((v, i) => v + k3[i] * dt));
    st = st.map((v, i) => v + (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) * dt / 6); worst = Math.max(worst, Math.abs(jac(...st) - C0)); }
  ok('Algol: Jacobi constant holds over 1.2 time units', worst < 1e-6, worst.toExponential(1));
  // 5. where the stream goes: closest approach to the gainer's centre for a cold stream, against a fit recalled from memory (source not verified by anyone here: it is a second witness, not an authority)
  //    r_min = 0.0488 q^-0.464 (q = donor / gainer), about 0.097; and against the gainer's own radius 0.200. Agreement at three
//    mass ratios to about 2% says the integrator and the recalled fit describe the same physics; it does not date or attribute the fit.
  //    (the FIRST closest approach: a parcel that misses loops round and can come closer later, which is not the stream's path)
  const first = (mb, v) => { const T = setup(mb), P = path(T, [T.l1 - 0.004, 0, 0, -v, 0, 0], { ra: 0.0005, tmax: 3, store: 0.002 }); let prev = 1e9;
    for (let i = 0; i < P.n; i++) { const d = Math.hypot(P.pts[i * 3] - T.xa, P.pts[i * 3 + 1]); if (d > prev + 1e-7) return prev; prev = d; } return prev; };
  for (const mbx of [0.185, 1 / 3, 0.5]) { const qq = mbx / (1 - mbx), fitr = 0.0488 * qq ** -0.464, got = first(mbx, 0.01);
    ok('cold stream, donor/gainer ' + qq.toFixed(3) + ': first closest approach near the fit ' + fitr.toFixed(4), Math.abs(got - fitr) < 0.003, got.toFixed(4)); }
  ok('Algol: that closest approach (0.097) is inside the star (0.200): the stream hits it', first(0.185, 0.01) < 0.200);
  // 6. the family: every parcel lands on the gainer, on the side the orbit is moving toward (Y > 0 at impact is "ahead")
  const F = family(S, rnd, { ra: 0.200, rb: 0.255 }), landed = F.filter(p => p.end === 'gainer');
  const ends = landed.map(p => [p.pts[p.n * 3 - 3], p.pts[p.n * 3 - 2]]), ang = ends.map(e => Math.atan2(e[1], e[0] - S.xa) * 180 / Math.PI);
  ok('family: all ' + F.length + ' parcels land on the gainer', landed.length === F.length, landed.length + ' landed; times ' + Math.min(...F.map(p => p.time)).toFixed(2) + ' .. ' + Math.max(...F.map(p => p.time)).toFixed(2));
  console.log('     impact angle on the gainer, degrees from the line toward the donor, + is the way the donor moves: ' + Math.min(...ang).toFixed(1) + ' .. ' + Math.max(...ang).toFixed(1));
  const ys = ends.map(e => e[1]); console.log('     impact Y: ' + Math.min(...ys).toFixed(3) + ' .. ' + Math.max(...ys).toFixed(3) + ' (the stream is carried ' + (ys[0] > 0 ? 'ahead of' : 'behind') + ' the line between the stars)'); }
console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
