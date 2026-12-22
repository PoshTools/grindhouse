// ---------- the slaughterhouse ----------
const HALL = { x: 36, z: 26, h: 13 };
const QP = { R: 3.2, ext: 0.3, lip: 3.5 };
const BOWL = { c: [-12, -1], h: [8, 6], rc: 4.5, R: 3.6, a: 62 * Math.PI / 180 };
BOWL.depth = BOWL.R * (1 - Math.cos(BOWL.a));
const FUN = { c: [14, -1], top: 3, run: 3.4, y: 1.3 };
const DOCK = { y: 1.4, z: 18, x: 22 };
// decal atlas cells: [col,row,w,h] on a 4x4 grid
const ATLAS = { noexit: [0, 0, 2, 1], sees: [2, 0, 2, 1], rot: [0, 1, 2, 1], minutes: [2, 1, 2, 1], pent: [0, 2, 2, 2], p1: [2, 2, 1, 1], p2: [3, 2, 1, 1], p3: [2, 3, 1, 1], hand: [3, 3, 1, 1] };

function buildLevel() {
  const M = new Mesh(), D = new Mesh(), col = [], rails = [], flames = [], points = [], cult = [], meats = [], R = rng(1931);
  const rnd = (a, b) => a + (b - a) * R();
  // collision + visual surface. auto-flips to match wanted normal
  const addCol = (a, b, c, n, type) => {
    const g = V.norm(V.cross(V.sub(b, a), V.sub(c, a)));
    col.push({ a, b, c, g, n: n || [g, g, g], wall: type === 'wall' });
  };
  const srf = (a, b, c, d, want, type, o = {}) => {
    let ns = o.ns;
    const g = V.cross(V.sub(b, a), V.sub(d, a)), g2 = V.cross(V.sub(c, b), V.sub(d, b));
    if (V.dot(V.add(g, g2), want) < 0) { [b, d] = [d, b]; if (ns) ns = [ns[0], ns[3], ns[2], ns[1]]; }
    if (!o.hidden) M.quad(a, b, c, d, { ...o, ns });
    if (type) { addCol(a, b, c, ns && [ns[0], ns[1], ns[2]], type); addCol(a, c, d, ns && [ns[0], ns[2], ns[3]], type); }
  };
  const wtri = (a, b, c, want, type, vis = true) => {
    if (V.dot(V.cross(V.sub(b, a), V.sub(c, a)), want) < 0) [b, c] = [c, b];
    const n = V.norm(V.cross(V.sub(b, a), V.sub(c, a)));
    if (vis) { const f = p => Math.abs(n[0]) > .7 ? [p[2] * .25, p[1] * .25] : Math.abs(n[1]) > .7 ? [p[0] * .25, p[2] * .25] : [p[0] * .25, p[1] * .25]; const k = [a, b, c].map(p => M.vert(p, n, ...f(p))); M.tri(...k); }
    if (type) addCol(a, b, c, null, type);
  };
  const solid = (mn, mx, o = {}) => { // box with ground top and wall sides
    M.box(mn, mx, o);
    const [x0, y0, z0] = mn, [x1, y1, z1] = mx, h = { hidden: true };
    srf([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], 'ground', h);
    srf([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], 'wall', h);
    srf([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], 'wall', h);
    srf([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], 'wall', h);
    srf([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], 'wall', h);
  };
  const rail = (pts, name, o = {}) => {
    const r = { pts, name, closed: false, snd: 'metal', ...o, cum: [0] };
    const n = r.closed ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) r.cum.push(r.cum[i] + V.dist(pts[i], pts[(i + 1) % pts.length]));
    r.total = r.cum[n]; rails.push(r); return r;
  };
  const coping = (pts, closed) => { M.set(MAT.rust, [1.5, 1.4, 1.3]); M.tube(pts, 0.055, 8, { closed }); };
  const post = (p, y0) => { M.set(MAT.rust, [.7, .6, .55]); M.tube([[p[0], y0, p[2]], [p[0], p[1], p[2]]], 0.035, 6, { caps: false }); M.box([p[0] - .12, y0, p[2] - .12], [p[0] + .12, y0 + .02, p[2] + .12]); };
  const candle = (x, y, z, h, r = .045) => { M.set(MAT.plain, [.62, .5, .33], .02); M.lathe([[r * 1.7, 0], [r * 1.25, .03], [r, .06], [r * .95, h * .9], [r * .8, h], [0, h - .01]], 8, M4.tr(x, y, z)); flames.push({ p: [x, y + h + .015, z], s: .11 }); };
  const cluster = (x, y, z, n, rad, lit = 1) => { for (let i = 0; i < n; i++) { const a = R() * TAU, q = Math.sqrt(R()) * rad; candle(x + Math.cos(a) * q, y, z + Math.sin(a) * q, rnd(.1, .42), rnd(.03, .055)); } if (lit) points.push({ p: [x, y + .75, z], c: [1.0, .42, .13], i: 15 * lit, r: 11, fl: R() * 10 }); };

  // ----- floor with a hole for the bowl -----
  const rim = []; // counter-clockwise from above (x right, z down)
  for (let q = 0; q < 4; q++) {
    const sx = [1, -1, -1, 1][q], sz = [1, 1, -1, -1][q];
    for (let i = 0; i <= 10; i++) { const a = (q * 90 + i * 9) * Math.PI / 180; rim.push({ x: BOWL.c[0] + sx * (BOWL.h[0] - BOWL.rc) + Math.cos(a) * BOWL.rc, z: BOWL.c[1] + sz * (BOWL.h[1] - BOWL.rc) + Math.sin(a) * BOWL.rc, n: [Math.cos(a), 0, Math.sin(a)] }); }
  }
  const NR = rim.length, hx = [BOWL.c[0] - 11, BOWL.c[0] + 11], hz = [BOWL.c[1] - 9, BOWL.c[1] + 9], U = [0, 1, 0];
  const flat = (x0, z0, x1, z1, y = 0) => srf([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], U, 'ground', { u0: 0 });
  M.set(MAT.floor);
  flat(-36, -26, hx[0], 26); flat(hx[1], -26, 36, 26); flat(hx[0], -26, hx[1], hz[0]); flat(hx[0], hz[1], hx[1], 26);
  const outer = rim.map(p => { const dx = p.x - BOWL.c[0], dz = p.z - BOWL.c[1], k = Math.min(11 / Math.abs(dx || 1e-6), 9 / Math.abs(dz || 1e-6)); return [BOWL.c[0] + dx * k, 0, BOWL.c[1] + dz * k]; });
  for (let i = 0; i < NR; i++) {
    const j = (i + 1) % NR, a = [rim[i].x, 0, rim[i].z], b = [rim[j].x, 0, rim[j].z];
    wtri(a, b, outer[j], U, 'ground'); wtri(a, outer[j], outer[i], U, 'ground');
    if (Math.abs(outer[i][0] - outer[j][0]) > .01 && Math.abs(outer[i][2] - outer[j][2]) > .01) {
      const cn = Math.abs(Math.abs(outer[i][0] - BOWL.c[0]) - 11) < .01 ? [outer[i][0], 0, outer[j][2]] : [outer[j][0], 0, outer[i][2]];
      wtri(outer[i], outer[j], cn, U, 'ground');
    }
  }
  // ----- blood bowl -----
  M.set(MAT.floor, [.8, .72, .7]);
  const BS = 9, ring = k => { const th = BOWL.a * (1 - k / BS), s = BOWL.R * (Math.sin(BOWL.a) - Math.sin(th)), y = BOWL.R * (1 - Math.cos(th)) - BOWL.depth; return rim.map(r => ({ p: [r.x - r.n[0] * s, y, r.z - r.n[2] * s], n: V.norm([-r.n[0] * Math.sin(th), Math.cos(th), -r.n[2] * Math.sin(th)]) })); };
  let ra = ring(0);
  for (let k = 1; k <= BS; k++) { const rb = ring(k); for (let i = 0; i < NR; i++) { const j = (i + 1) % NR; if (V.dist(ra[i].p, ra[j].p) < 1e-4) continue; srf(ra[i].p, ra[j].p, rb[j].p, rb[i].p, ra[i].n, 'ground', { ns: [ra[i].n, ra[j].n, rb[j].n, rb[i].n], u0: i * .37, v0: k * .1 }); } ra = rb; }
  const by = -BOWL.depth;
  for (let i = 0; i < NR; i++) wtri(ra[i].p, ra[(i + 1) % NR].p, [BOWL.c[0], by, BOWL.c[1]], U, 'ground');
  M.set(MAT.blood, [1, 1, 1]);
  { const c = M.vert([BOWL.c[0], by + .035, BOWL.c[1]], U, 0, 0), s0 = M.n; for (let i = 0; i < NR; i++) { const p = ra[i].p; const e = 1.09; const x = BOWL.c[0] + (p[0] - BOWL.c[0]) * e, z = BOWL.c[1] + (p[2] - BOWL.c[1]) * e; M.vert([x, by + .035, z], U, x * .25, z * .25); } for (let i = 0; i < NR; i++) M.tri(c, s0 + (i + 1) % NR, s0 + i); }
  { const pts = rim.filter((r, i) => { const q = rim[(i + 1) % NR]; return Math.hypot(q.x - r.x, q.z - r.z) > 1e-3; }).map(r => [r.x, .03, r.z]); coping(pts, true); rail(pts, 'Bowl Coping', { closed: true }); }

  // ----- quarter pipes -----
  const quarter = (a, b, n, deck, name) => {
    const seg = 14, pr = [];
    for (let k = 0; k <= seg; k++) { const t = k / seg * Math.PI / 2; pr.push({ o: QP.R * (1 - Math.sin(t)), y: QP.R * (1 - Math.cos(t)), n: [n[0] * Math.sin(t), Math.cos(t), n[2] * Math.sin(t)] }); }
    pr.push({ o: 0, y: QP.lip, n });
    const P = (e, q) => [e[0] + n[0] * q.o, q.y, e[2] + n[2] * q.o];
    M.set(MAT.ply); let v = 0;
    for (let k = 0; k < pr.length - 1; k++) { const s = pr[k], t = pr[k + 1]; srf(P(a, s), P(b, s), P(b, t), P(a, t), s.n, 'ground', { ns: [s.n, s.n, t.n, t.n], v0: v }); v += Math.hypot(t.o - s.o, t.y - s.y) * .25; }
    const back = e => [e[0] - n[0] * deck, 0, e[2] - n[2] * deck], up = (p, y) => [p[0], y, p[2]];
    M.set(MAT.wood, [.6, .55, .5]);
    srf(up(a, QP.lip), up(b, QP.lip), up(back(b), QP.lip), up(back(a), QP.lip), U, 'ground');
    M.set(MAT.sheet, [.55, .5, .48]);
    const along = V.norm(V.sub(b, a));
    for (const [e, d] of [[a, V.mul(along, -1)], [b, along]]) {
      const B = back(e), poly = pr.map(q => P(e, q)); poly.push(up(B, QP.lip));
      for (let k = 0; k < poly.length - 1; k++) wtri(B, poly[k], poly[k + 1], d, 'wall');
    }
    const lip = [up(a, QP.lip + .02), up(b, QP.lip + .02)]; coping(lip); rail(lip, name, { vert: n });
  };
  quarter([-33, 0, -17], [-33, 0, 17], [1, 0, 0], 3, 'West Coping');
  quarter([33, 0, -17], [33, 0, 17], [-1, 0, 0], 3, 'Furnace Coping');
  quarter([-20, 0, -23], [20, 0, -23], [0, 0, 1], 3, 'Skull Coping');

  // ----- altar funbox -----
  { const [cx, cz] = FUN.c, t = FUN.top, b = t + FUN.run, y = FUN.y;
    M.set(MAT.floor, [.9, .86, .84]);
    const T = [[cx - t, y, cz - t], [cx + t, y, cz - t], [cx + t, y, cz + t], [cx - t, y, cz + t]], B = [[cx - b, 0, cz - b], [cx + b, 0, cz - b], [cx + b, 0, cz + b], [cx - b, 0, cz + b]];
    srf(...T, U, 'ground'); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; srf(B[i], B[j], T[j], T[i], U, 'ground'); }
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; M.set(MAT.rust, [1.2, 1.1, 1]); M.tube([T[i], T[j]], .03, 6); }
    M.set(MAT.tile, [.6, .5, .48]); solid([cx - 2, y, cz - .5], [cx + 2, y + .48, cz + .5]);
    M.set(MAT.blood); M.box([cx - 1.4, y + .481, cz - .3], [cx + 1.2, y + .487, cz + .25], { faces: 'Y' });
    for (const s of [-1, 1]) { const p = [[cx - 2, y + .49, cz + s * .5], [cx + 2, y + .49, cz + s * .5]]; coping(p); rail(p, 'Altar Ledge', { snd: 'stone' }); }
    const k = [[cx + 1.6, y + .5, cz + 2], [cx + 3.4, y + .5, cz + 2], [cx + 7.4, .5, cz + 2], [cx + 9, .5, cz + 2]]; coping(k); post(k[0], y); post(k[1], y - .13); post(k[2], 0); post(k[3], 0); rail(k, 'Kink Rail');
  }

  // ----- loading dock, stairs, banks -----
  { const y = DOCK.y, z = DOCK.z, W = DOCK.x;
    M.set(MAT.floor, [.85, .85, .85]); flat(-W, z, W, 26, y);
    M.set(MAT.tile, [.75, .72, .68]);
    const face = (x0, x1) => srf([x0, 0, z], [x1, 0, z], [x1, y, z], [x0, y, z], [0, 0, -1], 'wall');
    face(-W, -14); face(-8, -3); face(3, 8); face(14, W);
    srf([-W, 0, z], [-W, 0, 26], [-W, y, 26], [-W, y, z], [-1, 0, 0], 'wall'); srf([W, 0, z], [W, 0, 26], [W, y, 26], [W, y, z], [1, 0, 0], 'wall');
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -14 : 8, x1 = x0 + 6, f = 14.1; M.set(MAT.ply, [.9, .85, .8]);
      srf([x0, 0, f], [x1, 0, f], [x1, y, z], [x0, y, z], U, 'ground'); M.set(MAT.sheet, [.5, .45, .42]);
      wtri([x0, 0, f], [x0, 0, z], [x0, y, z], [-1, 0, 0], 'wall'); wtri([x1, 0, f], [x1, 0, z], [x1, y, z], [1, 0, 0], 'wall');
    }
    M.set(MAT.tile, [.7, .68, .64]); for (let i = 0; i < 7; i++) { const zz = 15 + i * 3 / 7; M.box([-3, 0, zz], [3, (i + 1) * y / 7, zz + 3 / 7], { faces: 'Yzx X' }); }
    srf([-3, 0, 14.75], [3, 0, 14.75], [3, y, z], [-3, y, z], U, 'ground', { hidden: true });
    for (const s of [-1, 1]) { const x = s * 3.15, p = [[x, y + .62, 19.4], [x, y + .62, 18.1], [x, .66, 15], [x, .66, 13.8]]; coping(p); post(p[0], y); post(p[1], y); post(p[2], 0); post(p[3], 0); rail(p, 'Handrail');
      wtri([x - s * .15, 0, 14.75], [x - s * .15, 0, 18], [x - s * .15, y, 18], [s, 0, 0], 'wall', false); }
    for (const [x0, x1] of [[-W, -14], [-8, -3.3], [3.3, 8], [14, W]]) { const p = [[x0, y + .02, z], [x1, y + .02, z]]; coping(p); rail(p, 'Dock Edge', { snd: 'stone' }); }
    // coffins
    for (const x of [-17.5, 17.5]) { M.set(MAT.wood, [.75, .5, .4]); const p0 = [x - 1.9, y, 21.4], p1 = [x + 1.9, y + .5, 22.4]; solid(p0, p1); M.set(MAT.wood, [.5, .32, .26]); M.box([p0[0] - .06, p1[1], p0[2] - .06], [p1[0] + .06, p1[1] + .06, p1[2] + .06]);
      for (const zz of [p0[2] - .06, p1[2] + .06]) rail([[p0[0], p1[1] + .07, zz], [p1[0], p1[1] + .07, zz]], 'Coffin', { snd: 'wood' }); }
    // launchers beside the dock
    for (const s of [-1, 1]) { const xa = s * 30, xb = s * 26, h = 1.45, z0 = 19.5, z1 = 23.5; M.set(MAT.ply);
      srf([xa, 0, z0], [xa, 0, z1], [xb, h, z1], [xb, h, z0], U, 'ground'); M.set(MAT.sheet, [.5, .45, .42]);
      srf([xb, 0, z0], [xb, 0, z1], [xb, h, z1], [xb, h, z0], [-s, 0, 0], 'wall'); wtri([xa, 0, z0], [xb, 0, z0], [xb, h, z0], [0, 0, -1], 'wall'); wtri([xa, 0, z1], [xb, 0, z1], [xb, h, z1], [0, 0, 1], 'wall'); }
  }
  // kickers on the north strip and the lane by the bowl
  const kicker = (x0, x1, z0, z1, h, dir) => { // dir: +1/-1 along x
    const lo = dir > 0 ? x0 : x1, hi = dir > 0 ? x1 : x0; M.set(MAT.ply, [.95, .9, .85]);
    srf([lo, 0, z0], [lo, 0, z1], [hi, h, z1], [hi, h, z0], U, 'ground'); M.set(MAT.sheet, [.5, .45, .42]);
    srf([hi, 0, z0], [hi, 0, z1], [hi, h, z1], [hi, h, z0], [dir, 0, 0], 'wall'); wtri([lo, 0, z0], [hi, 0, z0], [hi, h, z0], [0, 0, -1], 'wall'); wtri([lo, 0, z1], [hi, 0, z1], [hi, h, z1], [0, 0, 1], 'wall');
  };
  kicker(-26, -23, -14.5, -11, .95, 1); kicker(-3.5, -.5, -14.5, -11, .95, -1);

  // ----- rails -----
  { const p = [[-15, .52, 10.5], [-3, .52, 10.5]]; coping(p); for (const x of [-15, -11, -7, -3]) post([x, .52, 10.5], 0); rail(p, 'Flat Rail'); }
  // THE SPINE
  { const c = [[25, .62, 11.5], [20, .8, 12], [13, 1.7, 11.2], [6, 2.4, 9.6], [2.2, 2.75, 5], [1.4, 2.8, -1], [2.2, 2.7, -7], [6, 2.1, -11.5], [13, 1.3, -13.6], [20, .75, -14], [25, .62, -13.5]], pts = [];
    const g = i => c[clamp(i, 0, c.length - 1)];
    for (let i = 0; i < c.length - 1; i++) for (let k = 0; k < 8; k++) { const t = k / 8, a = g(i - 1), b = g(i), d = g(i + 1), e = g(i + 2); pts.push([0, 1, 2].map(q => .5 * (2 * b[q] + (d[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * t * t * t))); }
    pts.push(c[c.length - 1]);
    M.set(MAT.bone, [.95, .88, .75]); M.tube(pts.map(p => [p[0], p[1] - .09, p[2]]), .085, 8);
    const r = rail(pts, 'The Spine', { snd: 'bone', spine: true });
    for (let s = .3; s < r.total; s += .42) {
      let i = 0; while (r.cum[i + 1] < s) i++; const t = V.norm(V.sub(pts[i + 1], pts[i])), p = V.lerp(pts[i], pts[i + 1], (s - r.cum[i]) / (r.cum[i + 1] - r.cum[i])), x = V.norm(V.cross(t, U)), y = V.cross(x, t);
      const m = M4.basis(x, t, y, V.mad(p, y, -.1));
      M.set(MAT.bone, [.95, .86, .72]); M.lathe([[.0, -.13], [.11, -.13], [.145, -.1], [.115, 0], [.145, .1], [.11, .13], [0, .13]], 9, m);
      for (const sd of [-1, 1]) M.tube([V.mad(p, y, -.12), V.add(V.mad(p, x, sd * .22), V.mul(y, -.16)), V.add(V.mad(p, x, sd * .34), V.mul(y, -.3))], q => .045 * (1 - q * .75), 5);
      M.tube([V.mad(p, y, -.18), V.add(V.mad(p, y, -.42), V.mul(t, -.12))], q => .05 * (1 - q * .7), 5);
    }
    for (let s = 1.5; s < r.total; s += 5.6) { let i = 0; while (r.cum[i + 1] < s) i++; post([pts[i][0], pts[i][1] - .15, pts[i][2]], 0); }
  }

  // ----- walls -----
  const wallQ = (a, b, y0, y1, want, mat, tint) => { M.set(mat, tint); srf([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], want, null); };
  const wallStrip = (a, b, want) => { wallQ(a, b, 0, 4.2, want, MAT.tile, [.8, .78, .72]); wallQ(a, b, 4.2, HALL.h, want, MAT.brick, [.8, .75, .72]); };
  wallStrip([-36, -26], [36, -26], [0, 0, 1]); wallStrip([-36, 26], [36, 26], [0, 0, -1]);
  // west wall with fan opening (y 5.6..11.4, z -2.9..2.9), east wall with furnace mouth (y 4.4..7.6, z -9..9)
  const holed = (x, want, y0, y1, z0, z1) => { wallStrip([x, -26], [x, z0], want); wallStrip([x, z1], [x, 26], want); wallQ([x, z0], [x, z1], 0, 4.2, want, MAT.tile, [.8, .78, .72]); wallQ([x, z0], [x, z1], 4.2, y0, want, MAT.brick, [.8, .75, .72]); wallQ([x, z0], [x, z1], y1, HALL.h, want, MAT.brick, [.8, .75, .72]); };
  holed(-36, [1, 0, 0], 5.6, 11.4, -2.9, 2.9); holed(36, [-1, 0, 0], 4.4, 7.6, -9, 9);
  { // invisible hall bounds
    const h = { hidden: true }, X = 36, Z = 26, Y = 60;
    srf([-X, -4, -Z], [-X, -4, Z], [-X, Y, Z], [-X, Y, -Z], [1, 0, 0], 'wall', h); srf([X, -4, -Z], [X, -4, Z], [X, Y, Z], [X, Y, -Z], [-1, 0, 0], 'wall', h);
    srf([-X, -4, -Z], [X, -4, -Z], [X, Y, -Z], [-X, Y, -Z], [0, 0, 1], 'wall', h); srf([-X, -4, Z], [X, -4, Z], [X, Y, Z], [-X, Y, Z], [0, 0, -1], 'wall', h);
  }
  // fan housing
  { M.set(MAT.rust, [.6, .5, .45]); const m = M4.mul(M4.tr(-36.4, 8.5, 0), M4.rotZ(-Math.PI / 2)); M.lathe([[2.75, -.8], [2.75, .7], [3.3, .7], [3.3, .5]].reverse(), 28, m); M.lathe([[2.74, -.8], [2.74, .7]], 28, m);
    M.set(MAT.sheet, [.4, .38, .36]); for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) M.quad([-36.02, 8.5 + (a < 0 ? -2.9 : 1.95), b < 0 ? -2.9 : 1.95], [-36.02, 8.5 + (a < 0 ? -2.9 : 1.95), b < 0 ? -1.95 : 2.9], [-36.02, 8.5 + (a < 0 ? -1.95 : 2.9), b < 0 ? -1.95 : 2.9], [-36.02, 8.5 + (a < 0 ? -1.95 : 2.9), b < 0 ? -2.9 : 1.95]);
    M.set(MAT.rust, [.5, .42, .4]); for (const z of [-1.4, 0, 1.4]) M.tube([[-35.6, 5.7, z], [-35.6, 11.3, z]], .04, 6); for (const y of [7.1, 8.5, 9.9]) M.tube([[-35.6, y, -2.8], [-35.6, y, 2.8]], .04, 6); }
  // furnace chamber
  { M.set(MAT.brick, [.35, .2, .16]); const q = (a, b, c, d, w) => srf(a, b, c, d, w, null);
    q([36, 4.4, -9], [41, 4.4, -9], [41, 4.4, 9], [36, 4.4, 9], U); q([36, 7.6, -9], [41, 7.6, -9], [41, 7.6, 9], [36, 7.6, 9], [0, -1, 0]); q([36, 4.4, -9], [41, 4.4, -9], [41, 7.6, -9], [36, 7.6, -9], [0, 0, 1]); q([36, 4.4, 9], [41, 4.4, 9], [41, 7.6, 9], [36, 7.6, 9], [0, 0, -1]);
    M.set(MAT.fire, [1, .33, .06], 1); srf([41, 4.4, -9], [41, 4.4, 9], [41, 7.6, 9], [41, 7.6, -9], [-1, 0, 0], null);
    M.set(MAT.brick, [.6, .5, .45]); for (const z of [-3, 3]) M.box([35.7, 4.4, z - .5], [36.8, 7.6, z + .5]);
    M.set(MAT.rust, [.6, .45, .4]); for (let z = -8.5; z <= 8.6; z += .85) if (Math.abs(Math.abs(z) - 3) > .5) M.tube([[36.1, 4.4, z], [36.1, 7.6, z]], .05, 6, { caps: false });
    M.box([35.75, 7.5, -9.3], [36.1, 7.9, 9.3]); M.box([35.75, 4.15, -9.3], [36.1, 4.45, 9.3]);
    for (let i = 0; i < 16; i++) flames.push({ p: [37.6 + R() * 2.6, 4.4, -8.4 + i * 1.12], s: rnd(1.5, 2.3) }); }
  // pilasters & ceiling
  M.set(MAT.brick, [.62, .58, .55]);
  for (let x = -32; x <= 32; x += 8) for (const s of [-1, 1]) { if (s < 0 && Math.abs(x) < 6) continue; M.box([x - .4, 0, s < 0 ? -26 : 25.6], [x + .4, HALL.h, s < 0 ? -25.6 : 26], { faces: 'xXzZ' }); }
  for (const z of [-22, -14, 14, 22]) for (const s of [-1, 1]) M.box([s < 0 ? -36 : 35.6, 0, z - .4], [s < 0 ? -35.6 : 36, HALL.h, z + .4], { faces: 'xXzZ' });
  const sky = [[-18, -6, -5, 3], [5, 19, -17, -9]];
  { M.set(MAT.sheet, [.5, .45, .42]); const xs = [-36, -18, -6, 5, 19, 36], zs = [-26, -17, -9, -5, 3, 26];
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2; if (sky.some(s => cx > s[0] && cx < s[1] && cz > s[2] && cz < s[3])) continue; srf([xs[i], HALL.h, zs[j]], [xs[i + 1], HALL.h, zs[j]], [xs[i + 1], HALL.h, zs[j + 1]], [xs[i], HALL.h, zs[j + 1]], [0, -1, 0], null); }
    M.set(MAT.rust, [.4, .36, .34]);
    for (const s of sky) { const nx = 5, nz = 3; for (let i = 0; i <= nx; i++) { const x = lerp(s[0], s[1], i / nx); M.box([x - .09, HALL.h - .1, s[2]], [x + .09, HALL.h + .12, s[3]]); } for (let i = 0; i <= nz; i++) { const z = lerp(s[2], s[3], i / nz); M.box([s[0], HALL.h - .1, z - .09], [s[1], HALL.h + .12, z + .09]); } }
    for (let x = -31.5; x <= 32; x += 9) { M.box([x - .14, 12.2, -26], [x + .14, 12.4, 26]); M.box([x - .14, 11, -26], [x + .14, 11.15, 26]); for (let z = -26; z < 26; z += 2.6) M.tube([[x, 11.08, z], [x, 12.3, z + 1.3], [x, 11.08, z + 2.6]], .045, 5, { caps: false }); }
    // meat conveyor tracks + pipes
    for (const z of [-12.8, 21.9]) M.box([-26, 9.9, z - .07], [26, 10.05, z + .07]);
    M.set(MAT.rust, [.75, .55, .45]); for (const [y, z, r] of [[5, 25.5, .16], [5.45, 25.6, .09], [9.6, -25.5, .2]]) for (const [a, b] of (z > 0 ? [[-36, 36]] : [[-36, -7], [7, 36]])) M.tube([[a, y, z], [b, y, z]], r, 8, { caps: false });
    for (const x of [-29, -10.5, 23]) M.tube([[x, 0, 25.4], [x, 5, 25.4]], .12, 8, { caps: false });
  }
  // chains with hooks
  const chain = (x, y0, y1, z) => { M.set(MAT.rust, [.7, .62, .58]); for (let y = y1, i = 0; y > y0; y -= .13, i++) { const a = i & 1 ? [1, 0, 0] : [0, 0, 1], b = i & 1 ? [0, 0, 1] : [1, 0, 0]; M.obox([x, y, z], [.035, .08, .012], a, U, b); } };
  const hook = (x, y, z) => { M.set(MAT.rust, [1, .9, .85]); M.tube([[x, y + .3, z], ...arc(0, 0, .13, .15, 90, -170, 9).map(q => [x + q[0], y + q[1], z])], q => .02 * (1 - q * .6), 6); };
  for (let i = 0; i < 26; i++) { const x = rnd(-30, 30), z = rnd(-20, 24), y = rnd(5.2, 8.5); if (sky.some(s => x > s[0] - 1 && x < s[1] + 1 && z > s[2] - 1 && z < s[3] + 1)) continue; chain(x, y, 11, z); hook(x, y - .3, z); }
  for (const x of [-20.5, -17, -13.5, -10, -6.5]) meats.push({ p: [x, 10, -12.8], len: 7.4, s: rnd(.95, 1.1) });
  for (const x of [-10.5, -6.5, 6.5, 10.5]) meats.push({ p: [x, 10, 21.9], len: 6.1, s: rnd(.9, 1.05) });
  for (const [x, z] of [[27, -21], [30, 14], [-28, -21.5]]) meats.push({ p: [x, 11, z], len: 8.6, s: 1.05 });

  // ----- clutter -----
  const crate = (x, y, z, s, yaw, type) => { const c = Math.cos(yaw), n = Math.sin(yaw), ax = [c, 0, -n], az = [n, 0, c]; M.set(MAT.wood, [.7, .58, .5]); M.obox([x, y + s / 2, z], [s / 2, s / 2, s / 2], ax, U, az); M.set(MAT.wood, [.45, .36, .3]); for (const e of [-1, 1]) for (const f of [-1, 1]) { M.obox(V.add([x, y + s / 2, z], V.add(V.mul(ax, e * s / 2), V.mul(az, f * s / 2))), [.05, s / 2 + .01, .05], ax, U, az); } };
  const barrel = (x, z, y = 0, t = [.7, .5, .42]) => { M.set(MAT.rust, t); M.lathe([[0, 0], [.3, 0], [.3, .28], [.32, .3], [.3, .32], [.3, .6], [.32, .62], [.3, .64], [.3, .92], [.27, .93], [.27, .9], [0, .9]], 14, M4.tr(x, y, z)); };
  const block = (x0, z0, x1, z1, h) => { const a = [x0, 0, z0], b = [x1, h, z1], hd = { hidden: true }; const m = M.v.length; srf([x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1], U, 'ground', hd); srf([x0, 0, z0], [x1, 0, z0], [x1, h, z0], [x0, h, z0], [0, 0, -1], 'wall', hd); srf([x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1], [0, 0, 1], 'wall', hd); srf([x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0], [-1, 0, 0], 'wall', hd); srf([x1, 0, z0], [x1, 0, z1], [x1, h, z1], [x1, h, z0], [1, 0, 0], 'wall', hd); };
  crate(-34.6, 0, -24.4, 1.4, .1); crate(-33, 0, -24.6, 1.2, -.2); crate(-34.5, 1.4, -24.5, 1, .5); crate(-34.6, 0, -22.7, 1.1, .3); block(-35.6, -25.6, -32.2, -22, 1.4);
  crate(34.4, 0, -24.4, 1.5, -.1); crate(32.8, 0, -24.8, 1, .3); crate(34.3, 1.5, -24.4, 1.1, .4); block(31.8, -25.6, 35.6, -23.4, 1.4);
  for (const [x, z] of [[33.8, -22.4], [34.6, -21.9], [34.9, -22.8], [-34.9, 24.6], [-34.2, 25], [-34.9, 23.7], [34.9, 24.8], [34.1, 25.1]]) barrel(x, z);
  block(33.3, -23.4, 35.6, -21.4, .95); block(-35.6, 23.2, -33.7, 25.6, .95); block(33.6, 24.3, 35.6, 25.6, .95);
  // skull piles + candles
  cluster(-31, 0, -21, 9, .7); cluster(31, 0, -20.5, 7, .6); cluster(-34.6, 0, 20.5, 9, .6); cluster(34.6, 0, 20, 9, .6);
  for (const x of [-15, -5, 5, 15]) cluster(x, QP.lip, -25.2, 6, .5, .9);
  for (const z of [-13, 13]) cluster(-35.2, QP.lip, z, 6, .45, .8);
  cluster(-13, DOCK.y, 25.3, 8, .5, .8); cluster(13, DOCK.y, 25.3, 8, .5, .8);
  const look = (x, z) => Math.atan2(0 - x, 2 - z); // yaw so that +z model front faces the middle
  for (const x of [-18, -13.2, -10, -7, 7, 10, 13, 17.5]) cult.push({ p: [x + rnd(-.4, .4), QP.lip, -24.7 + rnd(-.3, .2)], s: rnd(.96, 1.12), ph: R() * 9 });
  for (const z of [-15.5, -10.5, -7, 7.5, 10.4, 15.6]) cult.push({ p: [-34.8, QP.lip, z], s: rnd(.96, 1.12), ph: R() * 9 });
  for (const z of [-15.4, -12, 12, 15.5]) cult.push({ p: [34.7, QP.lip, z], s: rnd(.96, 1.12), ph: R() * 9 });
  for (const c of cult) c.yaw = look(c.p[0], c.p[2]);

  // ----- neon: FRESH MEAT -----
  { const txt = 'FRESH MEAT', h = 1.9; let w = 0; for (const ch of txt) w += (LETTERW[ch] + .22) * h; let x = w / 2;
    for (const ch of txt) { if (STROKES[ch]) for (const s of STROKES[ch]) { const pts = s.map(q => [x - q[0] * h, 7 + q[1] * h, 25.35]); M.set(MAT.plain, [1, .03, .03], ch === 'S' ? .06 : .5); M.tube(pts, .055, 6); M.set(MAT.plain, [.05, .05, .05]); M.tube(pts.map(p => [p[0], p[1], p[2] + .16]), .09, 5); } x -= (LETTERW[ch] + .22) * h; }
    points.push({ p: [-5, 7.6, 24], c: [1, .06, .05], i: 8, r: 15, neon: 1 }, { p: [5, 7.6, 24], c: [1, .06, .05], i: 8, r: 15, neon: 1 }); }
  // ----- decals -----
  const decal = (name, c, ax, ay, w, h, mat = MAT.decal, tint = [1, 1, 1], em = 0) => {
    const [cx, cy, cw, ch] = ATLAS[name], n = V.cross(ax, ay), o = V.mad(c, n, .02), P = (i, j) => V.add(o, V.add(V.mul(ax, i * w / 2), V.mul(ay, j * h / 2)));
    D.set(mat, tint, em); const u0 = cx / 4, u1 = (cx + cw) / 4, v0 = cy / 4, v1 = (cy + ch) / 4;
    const k = [D.vert(P(-1, -1), n, u0, v1), D.vert(P(1, -1), n, u1, v1), D.vert(P(1, 1), n, u1, v0), D.vert(P(-1, 1), n, u0, v0)]; D.tri(k[0], k[1], k[2]); D.tri(k[0], k[2], k[3]);
  };
  const aW = [[0, 0, -1], U], aE = [[0, 0, 1], U], aN = [[1, 0, 0], U], aS = [[-1, 0, 0], U];
  decal('noexit', [-36, 6.4, -11], ...aW, 8, 4); decal('sees', [36, 9.8, 0], ...aE, 10, 4.2); decal('rot', [-36, 6.4, 11], ...aW, 8, 4); decal('minutes', [15, 6.8, -26], ...aN, 9, 4.5);
  decal('p1', [-18, 3.4, 26], ...aS, 1.5, 1.5); decal('p2', [18.3, 3.4, 26], ...aS, 1.6, 1.6); decal('p3', [19.9, 3.2, 26], ...aS, 1.4, 1.4); decal('p1', [-28, 2.4, -26], ...aN, 1.4, 1.4); decal('p3', [28, 2.4, -26], ...aN, 1.5, 1.5);
  decal('hand', [-20.2, 3, 26], ...aS, 1.6, 1.6); decal('hand', [22.4, 2.7, 26], ...aS, 1.7, 1.7); decal('hand', [-26, 2.2, -26], ...aN, 1.7, 1.7);
  decal('pent', [1.6, 0, -1], [1, 0, 0], [0, 0, -1], 8.4, 8.4, MAT.glowdecal, [1, .07, .03], 1);
  points.push({ p: [1.6, .7, -1], c: [1, .08, .03], i: 4, r: 8, pent: 1 });

  const letters = [['B', [-33 + .9, 6.6, 0]], ['L', [-12, 2.1, -1]], ['O', [1.4, 4.3, -1]], ['O', [14, 3.6, -1]], ['D', [0, 6.8, -22.2]]].map(([ch, p]) => ({ ch, p }));
  return { mesh: M, decals: D, col, rails, flames, points, cult, meats, letters };
}
