// ---------- collision world ----------
class World {
  constructor(level) {
    this.tris = level.col; this.rails = level.rails; this.cs = 2; this.ox = -40; this.oz = -30; this.nx = 40; this.nz = 30;
    this.cells = Array.from({ length: this.nx * this.nz }, () => []); this.stamp = 0;
    for (const t of this.tris) {
      t.s = 0; const x0 = Math.min(t.a[0], t.b[0], t.c[0]), x1 = Math.max(t.a[0], t.b[0], t.c[0]), z0 = Math.min(t.a[2], t.b[2], t.c[2]), z1 = Math.max(t.a[2], t.b[2], t.c[2]);
      for (let i = this.ix(x0 - .01); i <= this.ix(x1 + .01); i++) for (let k = this.iz(z0 - .01); k <= this.iz(z1 + .01); k++) this.cells[i + k * this.nx].push(t);
    }
  }
  ix(x) { return clamp(Math.floor((x - this.ox) / this.cs), 0, this.nx - 1); }
  iz(z) { return clamp(Math.floor((z - this.oz) / this.cs), 0, this.nz - 1); }
  // front-face raycast. mode: 0 all, 1 ground only, 2 walls only
  ray(o, d, len, mode = 0) {
    const ex = o[0] + d[0] * len, ez = o[2] + d[2] * len, st = ++this.stamp;
    let best = null, bt = len, bu = 0, bv = 0;
    for (let i = this.ix(Math.min(o[0], ex)), i1 = this.ix(Math.max(o[0], ex)); i <= i1; i++) for (let k = this.iz(Math.min(o[2], ez)), k1 = this.iz(Math.max(o[2], ez)); k <= k1; k++)
      for (const t of this.cells[i + k * this.nx]) {
        if (t.s === st) continue; t.s = st;
        if (mode && (mode === 2) !== t.wall) continue;
        const dn = d[0] * t.g[0] + d[1] * t.g[1] + d[2] * t.g[2]; if (dn > -1e-6) continue;
        const e1 = V.sub(t.b, t.a), e2 = V.sub(t.c, t.a), p = V.cross(d, e2), det = V.dot(e1, p); if (Math.abs(det) < 1e-9) continue;
        const s = V.sub(o, t.a), u = V.dot(s, p) / det; if (u < -1e-4 || u > 1.0001) continue;
        const q = V.cross(s, e1), v = V.dot(d, q) / det; if (v < -1e-4 || u + v > 1.0001) continue;
        const h = V.dot(e2, q) / det; if (h < 0 || h >= bt) continue;
        bt = h; best = t; bu = u; bv = v;
      }
    if (!best) return null;
    const w = 1 - bu - bv, n = best.n;
    return { d: bt, p: V.mad(o, d, bt), n: V.norm([n[0][0] * w + n[1][0] * bu + n[2][0] * bv, n[0][1] * w + n[1][1] * bu + n[2][1] * bv, n[0][2] * w + n[1][2] * bu + n[2][2] * bv]), g: best.g, wall: best.wall };
  }
  ground(x, z, y = 30) { return this.ray([x, y, z], [0, -1, 0], y + 10, 1); }
  nearRail(p, r, filter) {
    let best = null, bd = r;
    for (const R of this.rails) {
      if (filter && !filter(R)) continue; const n = R.closed ? R.pts.length : R.pts.length - 1;
      for (let i = 0; i < n; i++) {
        const a = R.pts[i], b = R.pts[(i + 1) % R.pts.length], ab = V.sub(b, a), t = clamp(V.dot(V.sub(p, a), ab) / V.dot(ab, ab), 0, 1), q = V.mad(a, ab, t), d = V.dist(p, q);
        if (d < bd) { bd = d; best = { rail: R, i, t, s: R.cum[i] + t * (R.cum[i + 1] - R.cum[i]), p: q, d }; }
      }
    }
    return best;
  }
}
function railAt(R, s) {
  if (R.closed) s = ((s % R.total) + R.total) % R.total; else s = clamp(s, 0, R.total);
  let lo = 0, hi = R.cum.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; R.cum[m] <= s ? lo = m : hi = m - 1; }
  const a = R.pts[lo], b = R.pts[(lo + 1) % R.pts.length], l = R.cum[lo + 1] - R.cum[lo];
  return { p: V.lerp(a, b, (s - R.cum[lo]) / l), t: V.mul(V.sub(b, a), 1 / l), i: lo };
}

// ---------- trick tables ----------
// key = vertical + horizontal: U/D/'' + L/R/''
const FLIPS = {
  '': ['Kickflip', 100, .42, { roll: 1 }], L: ['Kickflip', 100, .42, { roll: 1 }], R: ['Heelflip', 110, .42, { roll: -1 }], U: ['Impossible', 200, .5, { pitch: 1 }], D: ['Pop Shove-It', 100, .4, { yaw: .5 }],
  UL: ['Hardflip', 300, .52, { roll: 1, yaw: -.5 }], UR: ['Inward Heelflip', 320, .52, { roll: -1, yaw: -.5 }], DL: ['Varial Kickflip', 300, .5, { roll: 1, yaw: .5 }], DR: ['360 Flip', 500, .64, { roll: 1, yaw: 1 }],
};
const GRABS = { '': ['Indy', 200], U: ['Nosegrab', 220], D: ['Tailgrab', 220], L: ['Melon', 210], R: ['Mute', 210], UL: ['Japan Air', 300], UR: ['Rocket Air', 320], DL: ['Benihana', 350], DR: ['Airwalk', 380] };
const GRINDS = { '': ['50-50', 100, {}], U: ['Nosegrind', 160, { pitch: -.3 }], D: ['5-0', 160, { pitch: .3 }], L: ['Noseslide', 150, { yaw: 1.45, off: .28 }], R: ['Tailslide', 150, { yaw: -1.45, off: -.28 }], UL: ['Crooked Grind', 220, { pitch: -.24, yaw: .45 }], UR: ['Overcrook', 220, { pitch: -.24, yaw: -.45 }], DL: ['Smith Grind', 220, { pitch: .2, yaw: .35, roll: .25 }], DR: ['Feeble Grind', 220, { pitch: .2, yaw: -.35, roll: -.25 }] };
const SPECIALS = {
  flipLR: ['The Decapitation', 2500, 1.0, 'decap', { roll: 2 }], flipUD: ['The Exorcism', 2200, .95, 'exorcism', { pitch: 2, yaw: 1 }],
  grabLR: ['The Crucifix', 2000, 0, 'crucifix'], grabUD: ['Last Rites', 1800, 0, 'rites'], grindLR: ['Coffin Ride', 1500, 0, 'coffin'], grindUD: ['Coffin Ride', 1500, 0, 'coffin'],
};
const GRAV = 16;

class Skater {
  constructor(world, emit) { this.w = world; this.emit = emit || (() => {}); this.reset(); }
  reset(p = [1.5, 0, 14.5], yaw = 0) {
    Object.assign(this, { pos: p, vel: [0, 0, 0], up: [0, 1, 0], fwd: [-Math.sin(yaw), 0, -Math.cos(yaw)], speed: 6, state: 'ground', sw: false, charge: 0, jumpHeld: false,
      flip: null, grab: null, grind: null, manual: null, bal: 0, balV: 0, balT: 0, vert: null, spin: 0, spinV: 0, airT: 0, ollied: false, buf: {}, bailT: 0, inv: 0, land: 0, landWin: 0, special: 0,
      combo: null, score: 0, best: 0, bestName: '', used: {}, tapLog: [], safe: p, takeoff: p, maxY: 0, flags: {}, lastVertLand: 0, revertT: 0, steer: 0, pushT: 0, bails: 0, speedNow: 6, justLeft: null, stats: {} });
  }
  get possessed() { return this.special >= 1; }
  // ----- combo -----
  trick(name, pts, spec) {
    const k = this.used[name] = (this.used[name] || 0) + 1, f = [1, .85, .7, .55, .4][Math.min(k - 1, 4)] || .4;
    if (!this.combo) this.combo = { items: [], base: 0, mult: 0, t: 0 };
    const it = { name, pts: Math.round(pts * f), f, spec }; this.combo.items.push(it); this.combo.base += it.pts; this.combo.mult++; this.emit('trick', it); return it;
  }
  addPts(it, p) { if (!this.combo || !it) return; p *= it.f; it.pts += p; this.combo.base += p; }
  bank() {
    const c = this.combo; if (!c) return; this.combo = null; const tot = Math.round(c.base) * c.mult; if (!tot) return;
    this.score += tot; this.special = clamp(this.special + tot / 9000 + .03, 0, 1);
    if (tot > this.best) { this.best = tot; this.bestName = c.items.map(i => i.name).join(' + '); }
    this.emit('bank', { total: tot, combo: c });
  }
  gap(name, pts) { if (this.state === 'bail') return; this.trick(name, pts); this.combo.items[this.combo.items.length - 1].gap = true; this.emit('gap', name); }
  // ----- helpers -----
  dirKey(inp) { return (inp.y > .4 ? 'U' : inp.y < -.4 ? 'D' : '') + (inp.x < -.4 ? 'L' : inp.x > .4 ? 'R' : ''); }
  specialKey() { // two opposite taps within .7s
    if (!this.possessed) return null; const L = this.tapLog, n = L.length; if (n < 2) return null; const a = L[n - 2], b = L[n - 1];
    if (this.time - a.t > .75) return null; const s = a.d + b.d; return s === 'LR' || s === 'RL' ? 'LR' : s === 'UD' || s === 'DU' ? 'UD' : null;
  }
  bail(why, impulse) {
    if (this.state === 'bail' || this.inv > 0) return false;
    this.state = 'bail'; this.bailT = 0; this.bails++; this.combo = null; this.special = 0; this.why = why; this.flip = this.grab = this.grind = this.manual = this.vert = null; this.charge = 0;
    if (impulse) this.vel = V.add(this.vel, impulse); this.emit('bail', why); return true;
  }
  recover(p) {
    let g = p && this.w.ground(p[0], p[2], p[1] + 1.2); if (!g || g.n[1] < .97 || g.p[1] < -.5 || Math.abs(p[0]) > 35 || Math.abs(p[2]) > 25) g = { p: this.safe };
    this.pos = g.p; this.up = [0, 1, 0]; const f = V.flat(this.fwd, this.up); this.fwd = V.len(f) > .1 ? V.norm(f) : [0, 0, -1]; this.speed = 5; this.vel = V.mul(this.fwd, 5); this.state = 'ground'; this.inv = 1.6; this.sw = false; this.spin = this.spinV = 0; this.landWin = 0; this.emit('recover');
  }
  // ----- main step -----
  step(dt, inp) {
    this.time = (this.time || 0) + dt; this.inv = Math.max(0, this.inv - dt); this.land = Math.max(0, this.land - dt); this.revertT = Math.max(0, this.revertT - dt);
    for (const k of ['flip', 'grab', 'grind', 'revert']) if (inp[k + 'P']) this.buf[k] = this.time;
    for (const [d, on] of [['L', inp.x < -.5], ['R', inp.x > .5], ['U', inp.y > .5], ['D', inp.y < -.5]]) { const k = '_' + d; if (on && !this[k]) { this.tapLog.push({ d, t: this.time }); if (this.tapLog.length > 6) this.tapLog.shift(); this.onTap(d); } this[k] = on; }
    if (!this.combo) this.special = Math.max(0, this.special - dt * (this.special >= 1 ? 0 : .012));
    if (this.possessed) { this.possT = (this.possT || 0) + dt; if (this.possT > 20) { this.special = .35; this.possT = 0; } } else this.possT = 0;
    const st = this.state;
    if (st === 'ground') this.ground(dt, inp); else if (st === 'air') this.air(dt, inp); else if (st === 'grind') this.grinding(dt, inp); else if (st === 'bail') this.bailT += dt;
    this.speedNow = V.len(this.vel);
  }
  pressed(k, win = .18) { const t = this.buf[k]; if (t !== undefined && this.time - t < win) { this.buf[k] = undefined; return true; } return false; }
  onTap(d) { // manual input: up,down or down,up
    if (this.state === 'bail') return; const L = this.tapLog, n = L.length; if (n < 2 || L[n - 1].t - L[n - 2].t > .4) return;
    const s = L[n - 2].d + d; if (s === 'UD' || s === 'DU') this.buf.manual = this.time, this.manNose = s === 'DU';
  }
  startManual() {
    const nose = this.manNose; this.manual = { nose, it: this.trick(nose ? 'Nose Manual' : 'Manual', 100), t: 0 }; this.balStart(.8); this.emit('manual');
  }
  balStart(k) { const r = (this.combo ? this.combo.items.length : 0); this.bal = (Math.random() < .5 ? -1 : 1) * .08; this.balV = 0; this.balT = 0; this.balK = k * (1 + r * .025); }
  balance(dt, ctl) { // inverted pendulum. returns true when it tips
    this.balT += dt; const k = this.balK * (1 + this.balT * .16);
    this.balV += (this.bal * 4.2 * k + Math.sin(this.time * 2.7 + this.balT) * .7 * k + ctl * 7.2) * dt; this.balV *= 1 - 1.3 * dt; this.bal += this.balV * dt; return Math.abs(this.bal) > 1;
  }

  ground(dt, inp) {
    const g0 = this.up, flatness = this.up[1];
    // landing window: linking tricks with manual or revert
    if (this.landWin > 0) {
      if (!(this.reverted && flatness < .9)) this.landWin -= dt; // a revert holds the combo until you reach the flat
      if (this.fromVert && this.pressed('revert', .3)) { this.trick('Revert', 100); this.sw = !this.sw; this.revertT = .35; this.reverted = true; this.landWin = .6; this.fromVert = false; this.emit('revert'); }
      if (this.landWin <= 0 && !this.manual) this.bank();
    }
    if (!this.manual && this.pressed('manual', .35) && flatness > .85) { this.startManual(); this.landWin = 0; }
    if (this.manual) {
      const m = this.manual; m.t += dt; this.addPts(m.it, 160 * dt);
      if (this.balance(dt, inp.y * (m.nose ? 1 : 1))) { this.manual = null; if (Math.random() < .5) { this.bail('LOST THE MANUAL'); return; } this.landWin = .01; }
      if (flatness < .8) { this.manual = null; this.landWin = .05; }
    }
    // steering
    const sp = this.speed, slow = sstep(9, 3, sp), brake = inp.y < -.4 && !this.manual;
    const rate = inp.x * (2.15 + slow * 1.3 + (brake ? 1.5 : 0)) * (this.charge > 0 ? .85 : 1); this.steer = damp(this.steer, inp.x, 10, dt);
    let f = V.rot(this.fwd, this.up, -rate * dt);
    // gravity along / across the slope
    const gt = V.flat([0, -GRAV, 0], this.up), ga = V.dot(gt, f), side = V.cross(f, this.up), gl = V.dot(gt, side);
    this.speed += ga * (ga < 0 && flatness < .97 && this.speed > 3 ? .74 : 1) * dt; if (Math.abs(this.speed) > .8) f = V.norm(V.mad(f, side, clamp(gl / Math.max(this.speed, 2), -4, 4) * .6 * dt));
    if (this.speed < 0) { this.speed = -this.speed; f = V.mul(f, -1); this.sw = !this.sw; }
    // drive
    let top = (inp.y > .4 ? 12.6 : 9.2) * (this.possessed ? 1.14 : 1) + (this.charge > 0 ? 1 : 0); if (this.manual) top = 9.5;
    this.pushing = false;
    if (flatness > .75) {
      if (brake) this.speed = Math.max(0, this.speed - 13 * dt);
      else if (this.speed < top) { this.speed += (this.manual ? 1 : 3 + 7 * (1 - this.speed / top)) * dt; this.pushing = this.speed < top * .82 && !this.charge && !this.manual; }
      else this.speed -= (this.speed - top) * .35 * dt;
    }
    this.speed = Math.min(this.speed, 19); this.fwd = f; this.vel = V.mul(f, this.speed);
    // ollie: hold to crouch, release to pop
    if (inp.jump) this.charge = Math.min(1, this.charge + dt / .38);
    else if (this.charge > 0) {
      const c = this.charge; this.charge = 0;
      if (flatness < .72 && f[1] > .35) { // pumping off the lip
        const nr = this.w.nearRail(this.pos, 2.2, r => r.vert), near = nr ? 1 - nr.d / 2.2 : 0; this.speed += 1.4 + 2.8 * c * (.35 + .65 * near); this.ollied = true; this.vel = V.mul(f, this.speed); this.emit('ollie', c);
      } else {
        const n = V.norm(V.add(this.up, [0, 1, 0])); this.vel = V.add(V.mul(f, this.speed), V.mul(n, 4.3 + 2.6 * c)); this.pos = V.mad(this.pos, this.up, .06); this.goAir(true); this.emit('ollie', c); return;
      }
    }
    // walls
    const o = V.mad(this.pos, this.up, .28), reach = .42 + this.speed * dt; const wh = this.w.ray(o, f, reach, 2);
    if (wh && V.dot(wh.g, this.up) < .6) this.hitWall(wh.g);
    // follow the surface
    const np = V.mad(this.pos, this.fwd, this.speed * dt), h = this.w.ray(V.mad(np, this.up, .7), V.mul(this.up, -1), .7 + .32, 1);
    if (!h) { this.pos = np; this.goAir(this.ollied); return; }
    const v = V.mul(this.fwd, this.speed), sep = V.dot(v, h.n);
    if (sep > 1.75 && V.dot(h.n, this.up) < .995) { this.pos = np; this.vel = v; this.goAir(false); return; }
    this.pos = h.p; const nf = V.flat(this.fwd, h.n); if (V.len(nf) > .01) this.fwd = V.norm(nf); this.up = h.n; this.vel = V.mul(this.fwd, this.speed); this.ollied = false;
    if (this.up[1] > .99 && this.pos[1] > -.1) this.safe = this.pos;
    // grinding from the ground: riding straight up into coping
    if (this.up[1] < .4 && this.fwd[1] > .2 && inp.grind) this.tryGrind(inp, .5);
  }
  hitWall(n) {
    const into = -V.dot(this.fwd, n); if (into <= 0) return;
    if (into > .75) { this.emit('thud', this.speed); this.fwd = V.norm(V.mad(this.fwd, n, 2 * into)); this.speed *= .4; if (this.manual) this.manual = null, this.bank(); }
    else { this.fwd = V.norm(V.mad(this.fwd, n, into + .04)); this.speed *= 1 - into * .5; if (into > .3) this.emit('thud', this.speed * into); }
  }

  goAir(ollied) {
    this.state = 'air'; this.airT = 0; this.ollied = ollied; this.spin = 0; this.spinV = 0; this.takeoff = this.pos; this.maxY = this.pos[1]; this.vert = null; this.airManual = this.manual; this.manual = null; this.charge = 0; this.overBowl = false; this.landWin = 0; this.grindCool = 0; this.airTricks = 0;
    if (this.up[1] < .45 && this.vel[1] > 0) {
      const q = this.w.nearRail(this.pos, 1.1, r => r.vert);
      if (q) { const t = V.norm(V.cross(q.rail.vert, [0, 1, 0])), vl = V.dot(this.vel, t), vy = Math.max(this.vel[1], 1.5), T = 2 * vy / GRAV, ph = Math.atan2(vy, vl);
        this.vert = { n: q.rail.vert, t, rail: q.rail, T, turn: vl >= 0 ? -2 * ph : 2 * (Math.PI - ph), done: 0, y: q.p[1] }; this.up = this.vert.n; this.vel = V.add(V.mul(t, vl), [0, vy, 0]); this.fwd = V.norm(V.flat(this.fwd, this.up)); this.emit('vert'); }
    }
  }

  air(dt, inp) {
    this.airT += dt; const prev = this.pos; this.vel = [this.vel[0], this.vel[1] - GRAV * dt, this.vel[2]]; this.pos = V.mad(this.pos, this.vel, dt); this.maxY = Math.max(this.maxY, this.pos[1]); this.grindCool = Math.max(0, this.grindCool - dt);
    if (this.pos[1] > 0 && Math.abs(this.pos[0] - BOWL.c[0]) < 4 && Math.abs(this.pos[2] - BOWL.c[1]) < 3) this.overBowl = true;
    // spin
    const locked = this.grab && this.grab.spec; const want = -inp.x * (this.vert ? 7.2 : 6.6) * (locked ? .5 : 1); this.spinV = damp(this.spinV, want, inp.x ? 7 : 5, dt);
    if (!this.ollied && !this.vert) this.spinV = 0; const da = this.spinV * dt; this.spin += da; this.fwd = V.rot(this.fwd, this.up, da);
    const vt = this.vert;
    if (vt) {
      const u = clamp(this.airT / vt.T, 0, 1), e = sstep(.05, .95, u), d = (e - vt.done) * vt.turn; vt.done = e; this.fwd = V.rot(this.fwd, V.cross(vt.t, [0, 1, 0]), d);
      const a = vt.rail.pts[0], off = V.dot(V.sub(this.pos, a), vt.n); this.pos = V.mad(this.pos, vt.n, (.17 - off) * Math.min(1, 9 * dt));
      const s = V.dot(V.sub(this.pos, a), V.norm(V.sub(vt.rail.pts[1], a))); if (s < -.1 || s > vt.rail.total + .1) { this.vert = null; }
      else if (this.vel[1] < 0 && this.pos[1] < vt.y - .15) { const h = this.w.ray(V.mad(this.pos, vt.n, .3), V.mul(vt.n, -1), .9, 1); if (h) { this.doLand(h, inp); return; } }
    } else { // level out
      const nu = V.norm(vdamp(this.up, [0, 1, 0], 5, dt)); this.up = nu; const f = V.flat(this.fwd, nu); if (V.len(f) > .02) this.fwd = V.norm(f);
    }
    this.tricks(dt, inp); if (this.state !== 'air') return;
    // rails
    if (this.grindCool <= 0 && (inp.grind || this.pressed('grind', .25)) && this.tryGrind(inp, 1.05)) return;
    // walls
    const hv = [this.vel[0], 0, this.vel[2]], hl = V.len(hv);
    if (hl > .3 && !vt) { const d = V.mul(hv, 1 / hl), wh = this.w.ray([prev[0], prev[1] + .62, prev[2]], d, .35 + hl * dt, 2); if (wh) { const k = V.dot(this.vel, wh.g); if (k < 0) { this.vel = V.mad(this.vel, wh.g, -k * 1.35); this.pos = [prev[0], this.pos[1], prev[2]]; if (-k > 4) this.emit('thud', -k); } } }
    this.pos[0] = clamp(this.pos[0], -35.8, 35.8); this.pos[2] = clamp(this.pos[2], -25.8, 25.8);
    // landing
    const mv = V.sub(this.pos, prev), ml = V.len(mv), o = [prev[0], prev[1] + .3, prev[2]];
    let h = ml > 1e-5 ? this.w.ray(o, V.mul(mv, 1 / ml), ml + .02, 1) : null; if (h && h.n[1] > .8) h = null;
    if (!h) { h = this.w.ray([this.pos[0], this.pos[1] + .55, this.pos[2]], [0, -1, 0], .57, 1); if (h && this.airT < .06 && this.vel[1] > 0) h = null; }
    if (h && V.dot(this.vel, h.n) < 0) this.doLand(h, inp);
    if (this.pos[1] < -8) this.recover(null);
  }

  tricks(dt, inp) {
    if (this.flip) {
      const f = this.flip; f.t += dt; if (inp.flipP && f.t < f.dur * .65 && f.t > .06 && !f.spec && f.n < 3) { f.n++; f.dur += .24; this.addPts(f.it, f.pts * 1.5); f.it.name = (f.n === 2 ? 'Double ' : 'Triple ') + f.name; this.buf.flip = undefined; this.emit('trick', f.it); }
      if (f.t >= f.dur) this.flip = null;
    } else if (this.grab) {
      const g = this.grab; if (inp.grab && !g.out) { g.t += dt; this.addPts(g.it, (g.spec ? 1800 : 420) * dt); } else { g.out = (g.out || 0) + dt; if (g.out > .14) this.grab = null; }
    }
    if (!this.flip && !this.grab) {
      if (this.pressed('flip')) { const sk = this.specialKey(), d = sk ? SPECIALS['flip' + sk] : FLIPS[this.dirKey(inp)]; const it = this.trick(d[0], d[1], !!sk); this.airTricks++;
        this.flip = sk ? { name: d[0], pts: d[1], dur: d[2], spec: d[3], rot: d[4], t: 0, n: 1, it } : { name: d[0], pts: d[1], dur: d[2], rot: d[3], t: 0, n: 1, it }; this.emit('flip', sk); }
      else if (this.pressed('grab')) { const sk = this.specialKey(), k = this.dirKey(inp), d = sk ? SPECIALS['grab' + sk] : GRABS[k]; const it = this.trick(d[0], d[1], !!sk); this.airTricks++; this.grab = { key: k, spec: sk ? d[3] : null, t: 0, it }; this.emit('grab', sk); }
    }
  }

  tryGrind(inp, r) {
    const probe = V.mad(this.pos, [0, 1, 0], .05), q = this.w.nearRail(probe, r); if (!q) return false;
    if (this.vel[1] > 3.2 && q.p[1] > this.pos[1] + .35 && !q.rail.vert) return false; // still rising underneath it
    const R = q.rail, t = railAt(R, q.s).t; let v = V.dot(this.vel, t); const sp = V.len(this.vel); const dir = Math.abs(v) < .4 ? (V.dot(this.fwd, t) >= 0 ? 1 : -1) : Math.sign(v);
    const stall = !!R.vert && Math.abs(v) < Math.max(2.2, sp * .3);
    if (!stall && !R.closed && ((dir > 0 && R.total - q.s < .5) || (dir < 0 && q.s < .5))) return false;
    const sk = this.specialKey(), k = this.dirKey(inp), d = stall ? [k.includes('U') ? 'Nose Stall' : k.includes('D') ? 'Tail Stall' : 'Axle Stall', 250, {}] : sk ? SPECIALS['grind' + sk] : GRINDS[k];
    this.finishAir(); this.flip = this.grab = null; const it = this.trick(d[0], d[1], !!sk && !stall);
    this.grind = { rail: R, s: q.s, dir, speed: stall ? 0 : clamp(Math.max(Math.abs(v), sp * .75), 6, 15), it, spec: sk && !stall ? 'coffin' : null, look: sk && !stall ? {} : d[2], stall, t: 0, from: q.s, travel: 0 };
    this.state = 'grind'; this.vert = null; this.balStart(sk ? .8 : 1); this.emit('grind', R.snd); this.pos = q.p; this.placeGrind(0); return true;
  }
  placeGrind(dt) {
    const g = this.grind, a = railAt(g.rail, g.s), t = V.mul(a.t, g.dir); this.pos = V.add(a.p, [0, .03, 0]);
    if (g.stall) { this.up = V.norm(V.add([0, 1, 0], V.mul(g.rail.vert, .25))); this.fwd = V.norm(V.flat(V.mul(t, 1), this.up)); this.vel = [0, 0, 0]; return; }
    const s = V.norm(V.cross(t, [0, 1, 0])); this.up = V.cross(s, t); this.fwd = t; this.vel = V.mul(t, g.speed);
  }
  grinding(dt, inp) {
    const g = this.grind, R = g.rail; g.t += dt; this.addPts(g.it, (g.spec ? 900 : g.stall ? 300 : 330) * dt);
    if (this.balance(dt, inp.x)) { const sd = V.mul(V.norm(V.cross(this.fwd, [0, 1, 0])), Math.sign(this.bal) * 2.5); this.bail('SLIPPED OFF', sd); return; }
    if (inp.jump) this.charge = Math.min(1, this.charge + dt / .3);
    if (!g.stall) {
      const a = railAt(R, g.s); g.speed = clamp(g.speed - a.t[1] * g.dir * GRAV * .6 * dt - g.speed * .02 * dt, 4.5, 16); g.s += g.dir * g.speed * dt; g.travel += g.speed * dt;
      if (R.spine && g.travel > R.total * .7 && !g.gapped) { g.gapped = true; this.gap('SPINAL TAP', 2500); }
      if (R.closed && g.travel > R.total && !g.gapped) { g.gapped = true; this.gap('CIRCLED THE DRAIN', 3000); }
      if (!R.closed && (g.s <= 0 || g.s >= R.total)) { g.s = clamp(g.s, 0, R.total); this.placeGrind(dt); this.leaveGrind(2, 0, false); return; }
    }
    this.placeGrind(dt);
    if (!inp.jump && this.charge > 0) { const c = this.charge; this.leaveGrind(4.2 + 2.2 * c, inp.x, true); this.emit('ollie', c); }
    else if (g.stall && !inp.grind && g.t > .35) this.leaveGrind(0, 0, false);
  }
  leaveGrind(vy, side, ollied) {
    const g = this.grind, R = g.rail; this.grind = null; const t = this.fwd, up = this.up;
    if (R.vert) { // drop back into the pipe
      const v = Math.max(vy, 1.2); this.pos = V.mad(this.pos, R.vert, .17); this.up = R.vert; this.vel = V.add(V.mul(t, g.speed), [0, v, 0]); this.fwd = V.norm(this.vel); this.goAir(true); this.up = R.vert;
      if (!this.vert) { this.up = [0, 1, 0]; } this.grindCool = .35; return;
    }
    const s = V.norm(V.cross(t, [0, 1, 0])); this.vel = V.add(V.add(V.mul(t, g.speed), V.mul(s, side * 2.6)), [0, vy + Math.max(0, t[1] * g.speed * .4), 0]); this.up = up; this.pos = V.add(this.pos, [0, .08, 0]); this.goAir(ollied); this.ollied = true; this.grindCool = .3;
  }
  finishAir() { // spin bonus and air gaps
    const deg = Math.round(Math.abs(this.spin) / Math.PI) * 180;
    if (deg >= 180 && (this.ollied || this.vert || this.takeoffVert)) { const n = deg / 180; this.trick(deg + (this.spin > 0 === !this.sw ? ' Frontside' : ' Backside'), [0, 100, 300, 700, 1300, 2200, 3400, 5000][Math.min(n, 7)]); this.combo.items[this.combo.items.length - 1].spin = deg; }
    this.spin = 0;
  }
  doLand(h, inp) {
    const n = h.n, vn = V.dot(this.vel, n), vt = V.mad(this.vel, n, -vn), wasVert = !!this.vert || this.takeoff[1] > 2.4 && this.up[1] < .4; let sp = V.len(vt); this.pos = h.p; this.vert = null;
    let f = V.flat(this.fwd, n); f = V.len(f) > .05 ? V.norm(f) : V.norm(vt);
    if (this.airT > .25 && V.dot(this.up, n) < -.25) { this.up = n; this.bail('LANDED ON YOUR SKULL'); return; }
    if ((this.flip && this.flip.t < this.flip.dur * .82) || (this.grab && !this.grab.out)) { this.up = n; this.bail(this.grab ? 'LET GO SOONER' : 'FEET FIRST NEXT TIME'); return; }
    let sloppy = false;
    if (sp > 1.5) { const d = V.mul(vt, 1 / sp); let c = V.dot(f, d); if (c < 0) { c = -c; this.sw = !this.sw; } if (c < .5 && this.airT > .2) { this.up = n; this.bail('SIDEWAYS'); return; } if (c < .82) { sloppy = true; sp *= .7; } f = d; } else sp = Math.max(sp, 1);
    this.finishAir(); this.up = n; this.fwd = f; this.speed = sp; this.vel = V.mul(f, sp); this.state = 'ground'; this.land = .3; this.flip = this.grab = null; this.fromVert = wasVert; this.reverted = false; this.ollied = false;
    // gaps
    const a = this.takeoff, b = this.pos;
    if (this.airT > .35) {
      const inB = p => Math.abs(p[0] - BOWL.c[0]) < BOWL.h[0] + .6 && Math.abs(p[2] - BOWL.c[1]) < BOWL.h[1] + .6; if (inB(a) && !inB(b) && V.dist(a, b) > 5) this.gap('BLOOD BATH', 1000);
      if (a[1] > 1.25 && a[2] > 17.5 && Math.abs(a[0]) < 22 && b[1] < .3 && b[2] < 14.6) this.gap('LOADING DOCK LEAP', 600);
      if (Math.abs(a[2] - FUN.c[1]) < 4 && Math.abs(b[2] - FUN.c[1]) < 5 && (a[0] - FUN.c[0]) * (b[0] - FUN.c[0]) < 0 && Math.abs(a[0] - b[0]) > 5) this.gap('ALTAR CALL', 800);
      if (wasVert && this.maxY > QP.lip + 3.2) this.gap('GRAVE RISER', 1000);
      if (Math.abs(a[0]) > 25.5 && a[2] > 19 && Math.abs(b[0]) < 22 && b[1] > 1.3) this.gap('BODY BAG', 500);
    }
    if (this.combo && sloppy) this.combo.items.push({ name: 'Sloppy', pts: 0, f: 1 });
    if (this.airManual && this.airT < .7 && !this.ollied && n[1] > .85) { this.manual = this.airManual; } else if (this.combo) this.landWin = .34;
    this.airManual = null; this.emit('land', -vn);
  }
}
