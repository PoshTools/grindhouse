// ---------- geometry building ----------
// vertex = pos3 nrm3 uv2 mat1 tint3 emissive1  (13 floats)
const MAT = { floor: 0, tile: 1, ply: 2, rust: 3, brick: 4, wood: 5, flesh: 6, bone: 7, cloth: 8, plain: 9, sheet: 10, splat: 11, blood: 12, decal: 20, glowdecal: 21, fire: 22 };
const STRIDE = 13;
class Mesh {
  constructor() { this.v = []; this.i = []; this.mat = MAT.plain; this.tint = [1, 1, 1]; this.em = 0; }
  set(mat, tint = [1, 1, 1], em = 0) { this.mat = mat; this.tint = tint; this.em = em; return this; }
  get n() { return this.v.length / STRIDE; }
  vert(p, n, u, w, tint) { const t = tint || this.tint; this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], u, w, this.mat, t[0], t[1], t[2], this.em); return this.n - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  // counter-clockwise quad seen from the front; uv from world-size edges
  quad(a, b, c, d, o = {}) {
    const n = V.norm(V.cross(V.sub(b, a), V.sub(d, a)));
    const s = o.uv || 0.25, w = V.dist(a, b) * s, h = V.dist(a, d) * s, u0 = o.u0 || 0, v0 = o.v0 || 0;
    const uv = o.full ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[u0, v0], [u0 + w, v0], [u0 + V.dist(d, c) * s, v0 + h], [u0, v0 + h]];
    const ns = o.ns || [n, n, n, n];
    const k = [a, b, c, d].map((p, j) => this.vert(p, ns[j], uv[j][0], uv[j][1]));
    this.tri(k[0], k[1], k[2]); this.tri(k[0], k[2], k[3]);
  }
  box(mn, mx, o = {}) {
    const [x0, y0, z0] = mn, [x1, y1, z1] = mx, f = o.faces || 'xXyYzZ';
    const q = (a, b, c, d) => this.quad(a, b, c, d, o);
    if (f.includes('X')) q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    if (f.includes('x')) q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    if (f.includes('Y')) q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    if (f.includes('y')) q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    if (f.includes('Z')) q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    if (f.includes('z')) q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
  }
  // oriented box: center, half extents, axes
  obox(c, h, ax, ay, az, o = {}) {
    const p = (i, j, k) => [0, 1, 2].map(q => c[q] + ax[q] * h[0] * i + ay[q] * h[1] * j + az[q] * h[2] * k);
    const Q = (a, b, cc, d) => this.quad(a, b, cc, d, o);
    Q(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1)); Q(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1));
    Q(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)); Q(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1));
    Q(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)); Q(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1));
  }
  // tube along a polyline; r can be a number or f(t, i)
  tube(pts, r, seg = 8, o = {}) {
    const N = pts.length, closed = !!o.closed, rf = typeof r === 'function' ? r : () => r;
    let up = null, base = this.n, len = 0;
    const cnt = closed ? N + 1 : N;
    for (let i = 0; i < cnt; i++) {
      const p = pts[i % N], a = pts[closed ? (i - 1 + N) % N : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % N : Math.min(N - 1, i + 1)];
      const t = V.norm(V.sub(b, a));
      if (!up) up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      const x = V.norm(V.cross(up, t)); const y = V.cross(t, x); up = y;
      if (i) len += V.dist(pts[(i - 1) % N], p);
      const rr = rf(i / (cnt - 1), i);
      for (let j = 0; j <= seg; j++) {
        const an = j / seg * TAU, c = Math.cos(an), s = Math.sin(an);
        const n = [x[0] * c + y[0] * s, x[1] * c + y[1] * s, x[2] * c + y[2] * s];
        this.vert([p[0] + n[0] * rr, p[1] + n[1] * rr, p[2] + n[2] * rr], n, j / seg * (o.us || 0.5), len * (o.uv || 0.5));
      }
    }
    for (let i = 0; i < cnt - 1; i++) for (let j = 0; j < seg; j++) {
      const a = base + i * (seg + 1) + j, b = a + seg + 1;
      this.tri(a, a + 1, b); this.tri(a + 1, b + 1, b);
    }
    if (!closed && o.caps !== false) for (const e of [0, cnt - 1]) {
      const p = pts[e], t = V.norm(V.sub(pts[Math.max(0, e - (e ? 1 : 0)) + (e ? 0 : 1)], p)), n = V.mul(t, -1);
      const c = this.vert(p, n, 0, 0), s0 = this.n;
      for (let j = 0; j <= seg; j++) { const k = (base + e * (seg + 1) + j) * STRIDE; this.vert([this.v[k], this.v[k + 1], this.v[k + 2]], n, .1, .1); }
      for (let j = 0; j < seg; j++) e ? this.tri(c, s0 + j, s0 + j + 1) : this.tri(c, s0 + j + 1, s0 + j);
    }
  }
  // lathe around local Y, profile [[r,y]...]
  lathe(prof, seg = 16, m = null, o = {}) {
    const base = this.n; let L = 0;
    prof.forEach((q, i) => {
      const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)];
      if (i) L += Math.hypot(q[0] - prof[i - 1][0], q[1] - prof[i - 1][1]);
      const nl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nr = (b[1] - a[1]) / nl, ny = -(b[0] - a[0]) / nl;
      for (let j = 0; j <= seg; j++) {
        const an = j / seg * TAU, c = Math.cos(an), s = Math.sin(an);
        let p = [c * q[0], q[1], s * q[0]], n = [c * nr, ny, s * nr];
        if (m) { p = M4.pt(m, p); n = V.norm(M4.dir(m, n)); }
        this.vert(p, n, j / seg * (o.us || 1), L * (o.uv || 0.5));
      }
    });
    for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < seg; j++) {
      const a = base + i * (seg + 1) + j, b = a + seg + 1;
      this.tri(a, b, a + 1); this.tri(a + 1, b, b + 1);
    }
  }
  append(o, m) {
    const b = this.n;
    for (let k = 0; k < o.v.length; k += STRIDE) {
      const p = M4.pt(m, [o.v[k], o.v[k + 1], o.v[k + 2]]), n = V.norm(M4.dir(m, [o.v[k + 3], o.v[k + 4], o.v[k + 5]]));
      this.v.push(...p, ...n, o.v[k + 6], o.v[k + 7], o.v[k + 8], o.v[k + 9], o.v[k + 10], o.v[k + 11], o.v[k + 12]);
    }
    for (const i of o.i) this.i.push(i + b);
  }
}

// ---------- signed distance field modelling (organic shapes) ----------
const S = {
  sph: (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r,
  ell: (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2]; const k0 = Math.hypot(x, y, z), k1 = Math.hypot(x / r[0], y / r[1], z / r[2]); return k1 ? k0 * (k0 - 1) / k1 : -Math.min(...r); },
  cap: (p, a, b, r1, r2 = r1) => { const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2]; const h = clamp((px * ax + py * ay + pz * az) / (ax * ax + ay * ay + az * az), 0, 1); return Math.hypot(px - ax * h, py - ay * h, pz - az * h) - (r1 + (r2 - r1) * h); },
  box: (p, c, h, r = 0) => { const x = Math.abs(p[0] - c[0]) - h[0] + r, y = Math.abs(p[1] - c[1]) - h[1] + r, z = Math.abs(p[2] - c[2]) - h[2] + r; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r; },
  u: (a, b, k = 0.05) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; },
  s: (a, b, k = 0.05) => -S.u(-a, b, k),   // a minus b
  noise: (x, y, z) => Math.sin(x * 1.7 + Math.sin(y * 2.3)) * Math.sin(y * 1.9 + Math.sin(z * 2.1)) * Math.sin(z * 1.8 + Math.sin(x * 2.2)),
};
// surface nets: fn(p)->distance, paint(p,n)->[mat,r,g,b,em]
function sdfMesh(fn, mn, mx, res, paint) {
  const out = new Mesh(), size = V.sub(mx, mn), h = Math.max(...size) / res;
  const nx = Math.ceil(size[0] / h) + 1, ny = Math.ceil(size[1] / h) + 1, nz = Math.ceil(size[2] / h) + 1;
  const g = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1);
  const at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[at(i, j, k)] = fn([mn[0] + i * h, mn[1] + j * h, mn[2] + k * h]);
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const val = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { val[c] = g[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (val[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) if ((val[a] < 0) !== (val[b] < 0)) {
      const t = val[a] / (val[a] - val[b]);
      x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++;
    }
    const p = [mn[0] + (i + x / n) * h, mn[1] + (j + y / n) * h, mn[2] + (k + z / n) * h], e = h * 0.6;
    const nn = V.norm([fn([p[0] + e, p[1], p[2]]) - fn([p[0] - e, p[1], p[2]]), fn([p[0], p[1] + e, p[2]]) - fn([p[0], p[1] - e, p[2]]), fn([p[0], p[1], p[2] + e]) - fn([p[0], p[1], p[2] - e])]);
    const c = paint(p, nn); out.mat = c[0]; out.em = c[4] || 0;
    const s = c[5] || 1.2; // uv scale: pick dominant axis
    const ax = Math.abs(nn[0]), ay = Math.abs(nn[1]), az = Math.abs(nn[2]);
    id[at(i, j, k)] = out.vert(p, nn, (ax > az ? p[2] : p[0]) * s, (ay > ax && ay > az ? p[2] : p[1]) * s, [c[1], c[2], c[3]]);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = g[at(i, j, k)] < 0;
    const face = (b, v) => { if (a === b || v.some(q => q < 0)) return; a ? (out.tri(v[0], v[1], v[2]), out.tri(v[0], v[2], v[3])) : (out.tri(v[0], v[2], v[1]), out.tri(v[0], v[3], v[2])); };
    face(g[at(i + 1, j, k)] < 0, [id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)]]);
    face(g[at(i, j + 1, k)] < 0, [id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)]]);
    face(g[at(i, j, k + 1)] < 0, [id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)]]);
  }
  return out;
}

// single-stroke letters for neon tubing, unit height, returns list of polylines
const arc = (cx, cy, rx, ry, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n) * Math.PI / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
const STROKES = {
  A: [[[0, 0], [.3, 1], [.6, 0]], [[.12, .38], [.48, .38]]], B: [[[0, 0], [0, 1], ...arc(.25, .76, .25, .24, 90, -90), [0, .52]], [[.2, .52], ...arc(.28, .26, .28, .26, 90, -90), [0, 0]]],
  D: [[[0, 0], [0, 1], ...arc(.15, .5, .42, .5, 90, -90), [0, 0]]], E: [[[.5, 1], [0, 1], [0, 0], [.5, 0]], [[0, .52], [.4, .52]]], F: [[[.5, 1], [0, 1], [0, 0]], [[0, .52], [.4, .52]]],
  H: [[[0, 0], [0, 1]], [[.55, 0], [.55, 1]], [[0, .5], [.55, .5]]], L: [[[0, 1], [0, 0], [.5, 0]]], M: [[[0, 0], [0, 1], [.35, .4], [.7, 1], [.7, 0]]],
  O: [arc(.3, .5, .3, .5, 90, 450, 24)], R: [[[0, 0], [0, 1], ...arc(.25, .75, .27, .25, 90, -90), [0, .5]], [[.2, .5], [.52, 0]]],
  S: [[...arc(.28, .75, .26, .25, 40, 270, 12), ...arc(.28, .25, .26, .25, 90, -140, 12)]], T: [[[0, 1], [.6, 1]], [[.3, 1], [.3, 0]]],
};
const LETTERW = { A: .6, B: .56, D: .57, E: .5, F: .5, H: .55, L: .5, M: .7, O: .6, R: .54, S: .56, T: .6, ' ': .35 };
