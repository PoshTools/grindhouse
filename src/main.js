// ---------- game ----------
const $ = id => document.getElementById(id);
const ROUND = 120;
const RANKS = [[0, 'Fresh Meat', 'They will be hosing you off the floor.'], [8000, 'Limping Extra', 'You made it past the opening credits.'], [25000, 'Second Victim', 'The audience almost learned your name.'], [60000, 'Final Skater', 'Everyone else is on a hook.'], [140000, 'Slasher', 'He is starting to be scared of you.'], [300000, 'Goat of the Slaughterhouse', 'The skull on the wall nods.']];

class Game {
  constructor() {
    this.cv = $('c'); this.r = new Renderer(this.cv); this.snd = new Sound(); this.level = buildLevel(); this.world = new World(this.level); this.models = buildModels();
    const gm = M4.mul(M4.tr(0, 7.75, -25.1), M4.mul(M4.rotX(.2), M4.basis([1.9, 0, 0], [0, 1.9, 0], [0, 0, 1.9], [0, 0, 0]))); this.level.mesh.append(this.models.goat, gm);
    { const m = this.level.mesh; m.set(MAT.plain, [1, .1, .012], .8); for (const s of [-1, 1]) m.lathe([[0, -.19], [.14, -.12], [.18, 0], [.14, .12], [0, .19]], 12, M4.tr(...M4.pt(gm, [s * .4, .4, .5]))); }
    this.g = {}; for (const k in this.models) { const v = this.models[k]; if (v instanceof Mesh) this.g[k] = this.r.upload(v); } this.g.meat = {}; for (const k in this.models.meat) this.g.meat[k] = this.r.upload(this.models.meat[k]); this.g.letters = {}; for (const k in this.models.letters) this.g.letters[k] = this.r.upload(this.models.letters[k]);
    this.stat = this.r.upload(this.level.mesh); this.dec = this.r.upload(this.level.decals); this.r.setDecals(paintDecals());
    this.sk = new Skater(this.world, (e, a) => this.event(e, a)); this.rig = new Rig(this.g); this.but = new Butcher(this.world); this.meats = this.level.meats.map(m => ({ ...m, ax: 0, az: 0, vx: 0, vz: 0, cd: 0, ph: Math.random() * 9 }));
    this.state = 'title'; this.time = 0; this.parts = []; this.keys = {}; this.prevIn = {}; this.cam = { p: [18, 3, 14], l: [0, 3, -8], d: [0, 0, -1], fov: 62 }; this.shake = 0; this.hurt = 0; this.flash = 0; this.fade = 0; this.slow = 1; this.nextFlash = 9; this.acc = 0; this.ab = 0; this.scoreShown = 0; this.motes = Array.from({ length: 170 }, () => [Math.random() * 30 - 15, Math.random() * 9, Math.random() * 30 - 15, Math.random()]);
    this.letters = this.level.letters.map(l => ({ ...l, got: false })); this.fms = []; this.input(); this.showBest();
  }
  // ---------------- input ----------------
  input() {
    const map = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'jump', KeyJ: 'flip', KeyK: 'grab', KeyL: 'grind', ShiftLeft: 'revert', ShiftRight: 'revert', KeyQ: 'revert', KeyZ: 'flip', KeyX: 'grab', KeyC: 'grind' };
    addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = map[e.code]; if (k) { this.keys[k] = true; e.preventDefault(); } if (e.repeat) return; if (e.code === 'Enter' || e.code === 'Space') { if (this.state === 'title' || (this.state === 'over' && e.code === 'Enter' && this.overT > .8)) { e.preventDefault(); this.start(); return; } } if (e.code === 'Escape' || e.code === 'KeyP') this.pause(); if (e.code === 'KeyR' && (this.state === 'play' || this.state === 'pause')) this.start(); if (e.code === 'KeyM') this.mute(); });
    addEventListener('keyup', e => { const k = map[e.code]; if (k) this.keys[k] = false; }); addEventListener('blur', () => { this.keys = {}; if (this.state === 'play') this.pause(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play') this.pause(true); });
    $('go').onclick = () => this.start(); $('again').onclick = () => this.start(); $('resume').onclick = () => this.pause(false); $('restart').onclick = () => this.start(); $('mus').onclick = () => this.mute();
    // touch
    const T = $('touch'), st = $('stick'), nub = $('nub'); let sid = null; const mv = t => { const b = st.getBoundingClientRect(), x = clamp((t.clientX - b.left - b.width / 2) / (b.width / 2), -1, 1), y = clamp((t.clientY - b.top - b.height / 2) / (b.height / 2), -1, 1); nub.style.transform = `translate(${x * 34}px,${y * 34}px)`; this.keys.l = x < -.35; this.keys.r = x > .35; this.keys.u = y < -.35; this.keys.d = y > .35; };
    st.addEventListener('pointerdown', e => { sid = e.pointerId; st.setPointerCapture(sid); mv(e); }); st.addEventListener('pointermove', e => { if (e.pointerId === sid) mv(e); }); const end = e => { if (e.pointerId === sid) { sid = null; nub.style.transform = ''; this.keys.l = this.keys.r = this.keys.u = this.keys.d = false; } }; st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
    T.querySelectorAll('[data-k]').forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); this.keys[b.dataset.k] = true; b.classList.add('on'); }); for (const q of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(q, () => { this.keys[b.dataset.k] = false; b.classList.remove('on'); }); }); $('tpause').onclick = () => this.pause();
    if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');
  }
  read() {
    const k = this.keys, i = { x: (k.r ? 1 : 0) - (k.l ? 1 : 0), y: (k.u ? 1 : 0) - (k.d ? 1 : 0), jump: !!k.jump, flip: !!k.flip, grab: !!k.grab, grind: !!k.grind, revert: !!k.revert };
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g && g.connected) : null; if (gp) { const b = n => gp.buttons[n] && gp.buttons[n].pressed, ax = gp.axes[0] || 0, ay = gp.axes[1] || 0; if (Math.abs(ax) > .3) i.x = ax; if (Math.abs(ay) > .4) i.y = -ay; if (b(14)) i.x = -1; if (b(15)) i.x = 1; if (b(12)) i.y = 1; if (b(13)) i.y = -1; i.jump ||= b(0); i.flip ||= b(2); i.grab ||= b(1); i.grind ||= b(3); i.revert ||= b(6) || b(7) || b(5);
      const s = b(9), a = b(0); if ((s || a) && !this.gpS && (this.state === 'title' || (this.state === 'over' && this.overT > .8))) this.start(); else if (s && !this.gpS) this.pause(); this.gpS = s || a; }
    if (this.auto) Object.assign(i, this.auto(this));
    for (const q of ['flip', 'grab', 'grind', 'revert']) i[q + 'P'] = i[q] && !this.prevIn[q]; this.prevIn = i; return i;
  }
  mute() { this.snd.musicOn = !this.snd.musicOn; if (this.snd.on) this.snd.mus.gain.setTargetAtTime(this.snd.musicOn ? .5 : 0, this.snd.ac.currentTime, .05); $('mus').textContent = this.snd.musicOn ? 'Music: on' : 'Music: off'; }
  // ---------------- flow ----------------
  screen(n) { for (const s of ['title', 'pause', 'over']) $(s).hidden = s !== n; $('hud').hidden = !!n && n !== 'pause'; document.body.dataset.s = n || 'play'; }
  start() {
    try { this.snd.init(); } catch (e) { console.warn('audio unavailable', e); } this.state = 'play'; this.screen(null); this.keys = {}; this.sk.reset([.3, 0, 14], 0); this.sk.speed = 6; this.rig.P = null; this.rig.rag = null; this.left = ROUND; this.elapsed = 0; this.parts = []; this.r.clearSplats(); this.letters.forEach(l => l.got = false); this.but.on = false; this.but.wait = 20; this.hits = 0; this.meatN = 0; this.hurt = 0; this.fade = 0; this.scoreShown = 0; this.beat = 0; this.ending = 0; this.cam.d = [0, 0, -1]; this.cam.p = [.3, 2.6, 19]; this.cam.l = [.3, 1, 13]; this.nextFlash = 5; this.panic = false; this.lastSec = -1;
    $('combo').className = ''; $('toast').textContent = ''; $('letters').innerHTML = this.letters.map(l => `<i>${l.ch}</i>`).join(''); this.snd.section('play'); this.snd.bell(); this.toast('Survive two minutes', 1.8); if (document.activeElement) document.activeElement.blur();
  }
  pause(force) { if (this.state === 'play' && force !== false) { this.state = 'pause'; this.screen('pause'); if (this.snd.on) this.snd.ac.suspend(); } else if (this.state === 'pause' && force !== true) { this.state = 'play'; this.screen(null); this.keys = {}; if (this.snd.on) this.snd.ac.resume(); } }
  best() { try { return JSON.parse(localStorage.getItem('grindhouse.scores') || '[]'); } catch { return []; } }
  showBest() { const b = this.best()[0]; $('hi').textContent = b ? 'Body count to beat: ' + b.toLocaleString() : ''; }
  end() {
    const s = this.sk; this.state = 'over'; this.overT = 0; const L = this.best(), top = L[0] || 0; L.push(s.score); L.sort((a, b) => b - a); L.length = Math.min(L.length, 5); try { localStorage.setItem('grindhouse.scores', JSON.stringify(L)); } catch { }
    const rk = RANKS.filter(r => s.score >= r[0]).pop(); $('fscore').textContent = s.score.toLocaleString(); $('frank').textContent = rk[1]; $('fline').textContent = rk[2]; $('fnew').hidden = !(s.score > top); $('fbest').textContent = s.best.toLocaleString(); $('fbestn').textContent = s.bestName ? s.bestName.split(' + ').slice(0, 7).join(' + ') + (s.bestName.split(' + ').length > 7 ? ' …' : '') : 'No combo landed'; $('fbail').textContent = s.bails; $('fbut').textContent = this.hits; $('flet').textContent = this.letters.filter(l => l.got).length + ' of 5';
    let used = false; $('flist').innerHTML = L.filter(Boolean).map(v => { const me = !used && v === s.score; if (me) used = true; return `<li${me ? ' class="me"' : ''}>${v.toLocaleString()}</li>`; }).join(''); this.screen('over'); this.snd.section('title'); this.snd.bell(); this.snd.stinger(); this.showBest();
  }
  toast(t, d = 1.4, cls = '') { const e = $('toast'); e.textContent = t; e.className = ''; void e.offsetWidth; e.className = 'on ' + cls; this.toastT = d; }
  // ---------------- events from physics ----------------
  event(e, a) {
    const s = this.sk, S = this.snd; if (this.state !== 'play') return;
    if (e === 'ollie') { S.ollie(a); this.dust(s.pos, 6); } else if (e === 'land') { S.land(a); this.shake = Math.max(this.shake, clamp(a / 40, 0, .25)); if (a > 5) this.dust(s.pos, 10); } else if (e === 'flip') { S.flip(); if (a) { S.stinger(); this.ab = 1; } } else if (e === 'grab' && a) { S.stinger(); this.ab = 1; } else if (e === 'grind') { S.grindHit(a); this.shake = Math.max(this.shake, .08); } else if (e === 'thud') { S.thud(a); this.shake = Math.max(this.shake, clamp(a / 40, 0, .2)); }
    else if (e === 'bank') { S.bank(a.total); this.comboEnd(a, true); if (s.possessed && !this.wasPos) { this.wasPos = true; this.toast('Possessed', 1.6, 'red'); S.choir([73, 77.8, 110, 146.8], 2.6, .2); this.ab = 1; } }
    else if (e === 'bail') { S.bail(); this.hurt = 1; this.shake = .5; this.comboEnd(null, false, a); this.blood(V.add(s.pos, [0, .8, 0]), V.mul(s.vel, .35), 46); this.wasPos = false; if (!this.but.on) this.but.wait = Math.min(this.but.wait, 5); } else if (e === 'gap') { S.gapSnd(); this.toast(a, 1.5, 'red'); } else if (e === 'revert') S.burst('bandpass', 1700, 1, .5, .25, 0, 700); else if (e === 'recover') { this.rig.P = null; this.rig.rag = null; }
  }
  comboEnd(c, ok, why) { const el = $('combo'); if (ok) { $('ctot').textContent = '+' + c.total.toLocaleString(); el.className = 'ok'; } else { $('ctot').textContent = why || ''; el.className = 'dead'; } this.comboT = ok ? 1.5 : 1.9; }
  // ---------------- particles ----------------
  add(p, v, life, size, kind, c, a, g = 0, str = 0, drag = 0) { if (this.parts.length < 900) this.parts.push({ p, v, life, max: life, size, kind, c, a, g, str, drag }); }
  dust(p, n) { for (let i = 0; i < n; i++) this.add(V.add(p, [(Math.random() - .5) * .4, .06, (Math.random() - .5) * .4]), [(Math.random() - .5) * 1.6, Math.random() * .7, (Math.random() - .5) * 1.6], .5 + Math.random() * .5, .12 + Math.random() * .2, 1, [.1, .09, .08], .28, 0, 0, 2); }
  blood(p, v, n) { for (let i = 0; i < n; i++) this.add(p, [v[0] + (Math.random() - .5) * 6, v[1] + Math.random() * 5.5, v[2] + (Math.random() - .5) * 6], 1.6, .012 + Math.random() * .035, 2, [.2, .004, .004], .95, 12, .035, 0); }
  sparks(p, d, n, bone) { for (let i = 0; i < n; i++) { const v = [d[0] * -2.5 + (Math.random() - .5) * 4, 1 + Math.random() * 3.4, d[2] * -2.5 + (Math.random() - .5) * 4]; this.add(p, v, .3 + Math.random() * .5, .009, 0, bone ? [2, 1.6, 1.1] : [9, 4.2, 1.3], 1, 11, .035, 0); } }
  stepParts(dt) {
    const out = []; for (const q of this.parts) { q.life -= dt; if (q.life <= 0) continue; q.v[1] -= q.g * dt; if (q.drag) q.v = V.mul(q.v, Math.exp(-q.drag * dt)); const np = V.mad(q.p, q.v, dt);
      if (q.kind === 2 && q.v[1] < 0) { const h = this.world.ray([q.p[0], q.p[1] + .1, q.p[2]], [0, -1, 0], .12 + q.p[1] - np[1], 1); if (h) { if (Math.random() < .5) this.r.addSplat(h.p, h.n, .08 + Math.random() * .3); continue; } } if (q.g && q.kind === 0 && np[1] < .01 && np[1] > -.1) { q.v[1] *= -.4; np[1] = .012; } q.p = np; out.push(q); } this.parts = out;
  }
  // ---------------- simulation ----------------
  update(dt) {
    this.time += dt; this.fade = damp(this.fade, 1, 2.2, dt); const s = this.sk; this.shake = damp(this.shake, 0, 6, dt); this.hurt = damp(this.hurt, 0, 1.5, dt); this.flash = damp(this.flash, 0, 7, dt); this.ab = damp(this.ab, 0, 3, dt);
    if (this.state === 'play') {
      const inp = this.read(), sd = dt * (s.state === 'bail' && s.bailT < .5 ? .45 : 1); this.elapsed += dt; this.acc += sd; const h = 1 / 120; let first = true;
      while (this.acc >= h) { this.acc -= h; s.step(h, first ? inp : { ...inp, flipP: false, grabP: false, grindP: false, revertP: false }); first = false; }
      if (first) for (const q of ['flip', 'grab', 'grind', 'revert']) if (inp[q + 'P']) this.prevIn[q] = false; // keep the press for the next step
      if (s.state === 'bail' && s.bailT > 1.35) { s.recover(s.pos); }
      this.rig.update(s, sd, this.time); if (this.rig.rag && this.rig.hits.length) { for (const q of this.rig.hits) { this.r.addSplat(q.p, q.n, .2 + Math.random() * .5); this.snd.crack(.3); if (Math.random() < .5) this.snd.squelch(.35); this.blood(V.add(q.p, [0, .1, 0]), [0, 1, 0], 6); } this.rig.hits.length = 0; }
      if (s.state === 'grind' && !s.grind.stall) { const n = Math.floor(dt * 130 + Math.random()); if (n) this.sparks(V.add(s.pos, V.mul(s.fwd, Math.random() < .5 ? .2 : -.2)), s.fwd, n, s.grind.rail.snd === 'bone' || s.grind.rail.snd === 'wood'); }
      if (s.possessed && s.state !== 'bail') for (const z of [-.2, .2]) if (Math.random() < dt * 55) { const p = M4.pt(this.rig.boardM, [(Math.random() - .5) * .16, .05, z]); this.add(p, [(Math.random() - .5) * .4, .5 + Math.random(), (Math.random() - .5) * .4], .4, .02 + Math.random() * .035, 0, [5, 1.1, .12], 1, 0, 0, 1); }
      this.hazards(dt); this.clock(dt);
    } else if (this.state === 'over') { this.overT += dt; if (s.state !== 'bail') s.step(dt, { x: .4, y: 0 }); this.rig.update(s, dt, this.time); }
    for (const m of this.meats) { m.cd = Math.max(0, m.cd - dt); m.vx += (-m.ax * 2.4 - m.vx * .35 + Math.sin(this.time * .6 + m.ph) * .02) * dt; m.vz += (-m.az * 2.4 - m.vz * .35 + Math.cos(this.time * .5 + m.ph) * .02) * dt; m.ax += m.vx * dt; m.az += m.vz * dt; }
    this.stepParts(dt); if (Math.random() < dt * 14) this.add([35.4, 4.6 + Math.random() * 2, (Math.random() - .5) * 16], [-1 - Math.random() * 2.6, .5 + Math.random() * 1.6, (Math.random() - .5)], 2 + Math.random() * 3, .014 + Math.random() * .016, 0, [7, 2.2, .4], 1, -.15, 0, .3);
    this.nextFlash -= dt; if (this.nextFlash < 0) { this.nextFlash = 11 + Math.random() * 17; this.flash = 1; this.flash2 = .16; this.snd.thunder(); } if (this.flash2 > 0) { this.flash2 -= dt; if (this.flash2 <= 0) this.flash = .8; }
    this.camera(dt); this.hud(dt);
    this.snd.frame(s, this.but, this.camR, this.state === 'play');
  }
  hazards(dt) {
    const s = this.sk, b = this.but, frac = clamp(this.elapsed / ROUND, 0, 1);
    if (!b.on && b.wait <= 0 && this.left > 4) { b.spawn(s, this.cam.d); if (b.on) { this.snd.stinger(); this.snd.whisper(); if (!this.metHim) { this.metHim = true; this.toast('He heard you', 1.6, 'red'); } } }
    const ev = b.update(dt, s, this.time, frac);
    if (ev === 'hit' && s.inv <= 0) { const d = V.norm(V.sub(s.pos, b.pos)); s.bail('Butchered', [d[0] * 5, 5, d[2] * 5]); this.hits++; this.shake = .9; this.snd.stinger(); this.blood(V.add(s.pos, [0, 1.1, 0]), [0, 3, 0], 90); b.on = false; b.wait = 11; b.near = 99; } else if (ev === 'over') { s.gap('OVER HIS DEAD BODY', 3000); } else if (ev === 'close') { s.gap('CLOSE SHAVE', 750); this.ab = .8; if (s.state === 'ground' && !s.manual) s.landWin = .4; }
    if (b.on && b.near > 34 && b.t > 9) { b.on = false; b.wait = .5; }
    for (const m of this.meats) { const ang = [m.ax, m.az], cy = m.p[1] - m.len + .95, c = [m.p[0] + ang[0] * (m.len - .9), cy, m.p[2] + ang[1] * (m.len - .9)], dx = s.pos[0] - c[0], dz = s.pos[2] - c[2]; if (m.cd <= 0 && s.state !== 'bail' && dx * dx + dz * dz < .8 && s.pos[1] + 1.75 > cy - .85 && s.pos[1] < cy + .9) { m.cd = 2.5; m.vx += s.vel[0] * .16; m.vz += s.vel[2] * .16; this.snd.squelch(1); this.snd.thud(6); this.blood([c[0], Math.min(cy, s.pos[1] + 1.5), c[2]], V.mul(s.vel, .4), 34); this.shake = Math.max(this.shake, .2); this.meatN++; s.trick('Meat Check', 300); if (s.state === 'ground' && !s.manual) s.landWin = .4; } }
    this.letters.forEach((l, i) => { if (l.got) return; if (V.dist(V.add(s.pos, [0, .9, 0]), l.p) < 1.45 && s.state !== 'bail') { l.got = true; $('letters').children[i].className = 'on'; this.snd.letter(); this.ab = .7; for (let k = 0; k < 26; k++) this.add(l.p, [(Math.random() - .5) * 6, (Math.random() - .5) * 6, (Math.random() - .5) * 6], .7, .05, 0, [7, .5, .2], 1, 0, 0, 2); if (this.letters.every(q => q.got)) { s.score += 10000; s.special = 1; this.toast('Blood spelled: +10,000', 2.2, 'red'); this.snd.choir([73, 110, 146.8, 174.6], 3, .25); } else { s.score += 1000; this.toast(l.ch + '  +1,000', 1); } } });
  }
  clock(dt) {
    const s = this.sk; this.left = Math.max(0, this.left - dt); const sec = Math.ceil(this.left); if (!this.panic && this.left < 30) { this.panic = true; this.snd.section('panic'); this.toast('Thirty seconds', 1.4, 'red'); }
    const near = this.but.on ? clamp(1 - this.but.near / 18, 0, 1) : 0, want = Math.max(near, this.left < 30 ? .5 + (30 - this.left) / 60 : 0); this.beat -= dt; if (want > .12 && this.beat <= 0) { this.beat = lerp(1.05, .42, want); this.snd.heart(.35 + want * .6); this.pulse = want; } this.pulse = damp(this.pulse || 0, 0, 5, dt);
    if (sec !== this.lastSec) { if (this.left < 10.01 && this.left > 0) this.snd.tone('square', 98, .13, .08); this.lastSec = sec; if (Math.random() < .035) this.snd.whisper(); }
    if (this.left <= 0) { this.ending += dt; const busy = s.combo || s.state === 'bail'; if (!busy || this.ending > 12) { if (s.combo) s.bank(); this.end(); } }
  }
  // ---------------- camera ----------------
  camera(dt) {
    const c = this.cam, s = this.sk; let P, L, fov = 62;
    if (this.state === 'title' || this.state === 'over') { const t = this.time * .05 + (this.state === 'over' ? 2 : 0); if (this.state === 'title') { const a = Math.sin(t * 1.3); P = [-5 + a * 5, 2.2 + .5 * Math.sin(t * 1.7), 11 - 2 * Math.cos(t)]; L = [-10 + a * 3, 5.4, -20]; fov = 58; } else { P = V.add(s.pos, [Math.sin(t * 5) * 4.4, 1.7, Math.cos(t * 5) * 4.4]); L = V.add(s.pos, [0, 1, 0]); fov = 55; } c.p = this.state === 'title' ? P : vdamp(c.p, P, 3, dt); c.l = this.state === 'title' ? L : vdamp(c.l, L, 6, dt); }
    else if (this.state === 'play') {
      const hv = [s.vel[0], 0, s.vel[2]], hs = V.len(hv), vert = s.vert || (s.state === 'ground' && s.up[1] < .5) || (s.state === 'grind' && s.grind.stall);
      if (vert) { const n = s.vert ? s.vert.n : s.state === 'grind' ? s.grind.rail.vert : V.norm([s.up[0], 0, s.up[2]]); const down = s.vel[1] < -2 && s.state === 'ground'; if (!down) c.d = V.norm(vdamp(c.d, V.mul(n, -1), 3.2, dt)); } else if (hs > 1 && s.state !== 'bail') { const t = V.mul(hv, 1 / hs); let k = 5.2; if (V.dot(t, c.d) < -.6) c.d = V.norm(V.add(c.d, V.mul([-t[2], 0, t[0]], .06))); c.d = V.norm(vdamp(c.d, t, k * clamp(hs / 6, .3, 1), dt)); }
      const air = clamp((s.pos[1] - Math.max(0, 0)) / 7, 0, 1), dist = 3.55 + air * 2.6 + (s.state === 'grind' ? .5 : 0), up = vert ? .9 + air * .6 : 1.75; const F = s.state === 'bail' ? s.pos : s.pos; L = V.add(F, [0, s.state === 'bail' ? .4 : vert ? .8 : 1.15, 0]); L = V.mad(L, c.d, vert ? 0 : .9); P = V.add(V.mad(F, c.d, -dist), [0, up, 0]);
      const from = V.add(F, [0, 1.1, 0]), dv = V.sub(P, from), dl = V.len(dv), h = this.world.ray(from, V.mul(dv, 1 / dl), dl + .3); if (h) P = V.mad(from, V.mul(dv, 1 / dl), Math.max(.9, h.d - .3)); P[1] = Math.max(P[1], (this.world.ground(P[0], P[2], P[1] + 1) || { p: [0, -9, 0] }).p[1] + .35); P[0] = clamp(P[0], -35.4, 35.4); P[2] = clamp(P[2], -25.4, 25.4);
      const kk = s.state === 'bail' ? 4 : 11; c.p = vdamp(c.p, P, kk, dt); c.p[1] = lerp(c.p[1], P[1], 0); c.l = vdamp(c.l, L, 17, dt); fov = 64 + clamp((s.speedNow - 7) * 1.5, 0, 13) + this.ab * 6;
    } else return; c.fov = damp(c.fov, fov, 5, dt);
    const d = V.norm(V.sub(c.l, c.p)); this.camR = V.norm(V.cross(d, [0, 1, 0]));
  }
  // ---------------- HUD ----------------
  hud(dt) {
    const s = this.sk; if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) $('toast').className = ''; } if (this.state !== 'play') return;
    this.scoreShown = Math.abs(s.score - this.scoreShown) < 2 ? s.score : damp(this.scoreShown, s.score, 9, dt); const put = (id, v) => { const e = $(id); if (e._v !== v) { e._v = v; e.textContent = v; } };
    put('score', Math.round(this.scoreShown).toLocaleString()); const q = Math.ceil(this.left); put('time', Math.floor(q / 60) + ':' + String(q % 60).padStart(2, '0')); $('time').className = this.left < 30 ? 'low' : ''; $('spf').style.transform = `scaleX(${s.special.toFixed(3)})`; $('sp').className = s.possessed ? 'on' : '';
    const el = $('combo'); if (s.combo) { if (el.className !== 'live') el.className = 'live'; this.comboT = 0; const it = s.combo.items, sh = it.slice(-5).map(i => i.name); put('ctr', (it.length > 5 ? '… ' : '') + sh.join(' + ')); put('ctot', Math.round(s.combo.base).toLocaleString() + ' × ' + s.combo.mult); } else if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) el.className = ''; }
    const bal = s.state === 'grind' ? 'h' : s.manual ? 'v' : ''; if ($('bal').className !== bal) $('bal').className = bal; if (bal) $('needle').style.transform = bal === 'h' ? `rotate(${s.bal * 62}deg)` : `rotate(${90 - s.bal * 62}deg)`;
  }
  // ---------------- drawing ----------------
  draw() {
    const t = this.time, s = this.sk, c = this.cam, dyn = [], pr = [], play = this.state === 'play' || this.state === 'pause' || this.state === 'over', fl = Math.max(this.flash, 0), near = this.but.on ? clamp(1 - this.but.near / 16, 0, 1) : 0;
    const nz = (a, k) => .5 + .5 * Math.sin(t * a + k) * Math.sin(t * a * 1.7 + k * 2.3), bz = (k, th) => (Math.sin(t * 13 + k) * Math.sin(t * 31 + k * 3) * Math.sin(t * 2.1 + k) > th ? .12 : 1), dim = 1 - near * .55 * (Math.sin(t * 47) > .1 ? 1 : .35);
    const rim = this.sk.possessed && play ? [.55, .06, .02, 1] : [.1, .12, .14, 1], blink = s.inv > 0 && s.state !== 'bail' && Math.sin(t * 40) > .3; if (play && !blink) this.rig.draws(dyn, rim); if (play) this.but.draws(dyn, this.g, t, [.09, .02, .015, 1]);
    for (const q of this.level.cult) { const w = play ? Math.atan2(s.pos[0] - q.p[0], s.pos[2] - q.p[2]) : q.yaw; q.y2 = q.y2 === undefined ? q.yaw : q.y2 + clamp(Math.atan2(Math.sin(w - q.y2), Math.cos(w - q.y2)), -.012, .012); dyn.push({ m: this.g.cult, mat: M4.trs([q.p[0], q.p[1] + Math.sin(t * .9 + q.ph) * .015 - .02, q.p[2]], q.y2 + Math.sin(t * .6 + q.ph) * .04, q.s) }); const f = [Math.sin(q.y2) * .3 * q.s, 1.19 * q.s, Math.cos(q.y2) * .3 * q.s]; pr.push([q.p[0] + f[0], q.p[1] + f[1] - .02, q.p[2] + f[2], .085, 0, 0, 0, 3, .8, .8, .8, 1]); }
    for (const m of this.meats) dyn.push({ m: this.g.meat[m.len], mat: M4.mul(M4.tr(...m.p), M4.mul(M4.mul(M4.rotX(-m.az), M4.rotZ(m.ax)), M4.rotY(m.ph + Math.sin(t * .3 + m.ph) * .5))) });
    this.letters.forEach((l, i) => { if (!l.got) dyn.push({ m: this.g.letters[l.ch], ns: 1, mat: M4.trs([l.p[0], l.p[1] + Math.sin(t * 2 + i) * .1, l.p[2]], t * 1.6 + i) }); });
    dyn.push({ m: this.g.fan, mat: M4.mul(M4.tr(-36.4, 8.5, 0), M4.rotX(t * 1.35)) }); const sw = [Math.sin(t * 1.15) * .2, Math.cos(t * .83) * .11]; const lm = M4.mul(M4.tr(14, HALL.h, -1), M4.mul(M4.rotZ(sw[0]), M4.rotX(sw[1]))); dyn.push({ m: this.g.lamp, mat: lm, ns: 1 });
    const lp = M4.pt(lm, [0, -5.12, 0]), lt = M4.pt(lm, [0, -9, 0]), fur = .8 + .25 * nz(7, 1) + .12 * nz(19, 4), focus = play ? s.pos : c.p; const fd = this.state === 'play' ? this.cam.d : [0, 0, -1], hp = play ? V.add(V.mad(s.pos, fd, -2.1), [0, 3.1, 0]) : [0, 40, 0], ht = V.add(V.mad(s.pos, fd, 3.4), [0, .3, 0]);
    const spots = [
      { p: [-44, 11.3, 0], to: [-8, 0, 0], a: .34, soft: .8, r: 62, near: 2, c: [.62, .82, 1], i: 210 * dim + fl * 300, vol: 1.1 },
      { p: [-16, 27, -6], to: [-12, 0, -1], a: .31, soft: .7, r: 46, near: 4, c: [.5, .7, 1], i: 85 + fl * 700, vol: .5 },
      { p: [15, 28, -18], to: [11, 0, -12], a: .3, soft: .7, r: 46, near: 4, c: [.5, .7, 1], i: 75 + fl * 700, vol: .5 },
      { p: lp, to: lt, a: 1.05, soft: .7, r: 22, near: .12, c: [1, .68, .34], i: 34 * bz(3, .52) * dim, vol: .55, dynamic: true },
      { p: [40.6, 6.5, 0], to: [22, 1.2, 0], a: 1.0, soft: .6, r: 48, near: .8, c: [1, .36, .09], i: 125 * fur, vol: .5 },
      { p: [0, 10.4, -21.6], to: [0, 0, -12.5], a: .8, soft: .4, r: 26, near: .6, c: [1, .07, .04], i: 46 * (.8 + .3 * nz(1.7, 0)), vol: .5 },
      { p: hp, to: ht, a: .66, soft: .25, r: 26, near: .5, c: [1, .86, .7], i: play ? 13 * (near > .3 ? bz(8, .3) : 1) : 0, vol: 0, dynamic: true },
      { p: [0, 10.8, 19.2], to: [0, 0, 20.5], a: 1.12, soft: .5, r: 24, near: .5, c: [.62, .95, .62], i: 34 * bz(11, .22) * dim, vol: .4 },
    ];
    const pts = this.level.points.map(p => ({ ...p, i: p.neon ? p.i * bz(p.p[0] * .01, .6) : p.pent ? p.i * (.5 + .4 * Math.sin(t * 2.1)) * (s.possessed ? 2.6 : 1) : p.i * (.75 + .45 * nz(9 + p.fl % 3, p.fl)) }));
    pts.push({ p: [0, 4.6, -19.6], c: [1, .2, .07], i: 95 * (.8 + .3 * nz(3, 1)), r: 16 }, { p: [-14, 6.4, -15.5], c: [.55, .85, .7], i: 110 * bz(21, .5), r: 17 }, { p: [30, 5, -23], c: [.5, .7, .9], i: 55, r: 15 }, { p: [-30, 5, 17], c: [.6, .8, .6], i: 60 * bz(5, .4), r: 15 }, { p: [34.5, 6, -5], c: [1, .35, .08], i: 11 * fur, r: 12 }, { p: [34.5, 6, 5], c: [1, .35, .08], i: 11 * fur, r: 12 }); if (play && s.state === 'grind' && !s.grind.stall) pts.push({ p: V.add(s.pos, [0, .25, 0]), c: [1, .55, .2], i: 3 + Math.random() * 5, r: 7 }); if (play) pts.push({ p: V.add(s.pos, [0, 1.4, 0]), c: s.possessed ? [1, .12, .03] : [.5, .6, .75], i: s.possessed ? 4 : .55, r: 6 }); if (this.but.on) pts.push({ p: V.add(this.but.pos, [Math.sin(this.but.yaw) * .8, 2.2, Math.cos(this.but.yaw) * .8]), c: [1, .18, .05], i: 2.4, r: 6 }); this.letters.forEach(l => { if (!l.got) pts.push({ p: l.p, c: [1, .08, .04], i: 3, r: 6 }); });
    for (const f of this.level.flames) pr.push([...f.p, f.s * (.9 + .2 * nz(11, f.p[0] * 3)), 0, 0, 0, 3, ...(f.s > 1 ? [1.5, 1.5, 1.5] : [.9, .9, .9]), 1]);
    for (const m of this.motes) { const w = 30, x = ((m[0] + t * .12 * (m[3] - .5) - c.p[0]) % w + w * 1.5) % w - w / 2, z = ((m[2] + Math.sin(t * .1 + m[3] * 9) - c.p[2]) % w + w * 1.5) % w - w / 2; pr.push([c.p[0] + x, m[1] + Math.sin(t * .3 + m[3] * 20) * .4, c.p[2] + z, .007 + m[3] * .01, 0, 0, 0, 0, .35, .4, .45, .7]); }
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 5 + (i * 7.3) % 27; pr.push([Math.cos(a + t * .012) * r * 1.1, .35, Math.sin(a + t * .012) * r * .75, 2.6 + (i % 4) * .7, 0, 0, 0, 1, .016, .02, .022, .3]); }
    for (const q of this.parts) { const k = q.life / q.max, a = q.a * Math.min(1, k * 2); pr.push([...q.p, q.kind === 1 ? q.size * (2 - k) : q.size, ...(q.str ? V.mul(q.v, q.str) : [0, 0, 0]), q.kind, ...q.c, a]); }
    pr.sort((a, b) => (a[7] === 1 ? 0 : 1) - (b[7] === 1 ? 0 : 1));
    const sh = this.shake, j = k => (Math.sin(t * 71 + k) + Math.sin(t * 113 + k * 2)) * .5 * sh, eye = V.add(c.p, [j(1) * .3, j(2) * .3, j(3) * .3]), asp = (this.cv.clientWidth || 16) / (this.cv.clientHeight || 9), vf = c.fov * Math.PI / 180, fy = asp < 1 ? Math.min(vf * 1.25, 1.6) : vf / Math.max(1, Math.min(asp / 1.6, 1.25)); const tl = [j(4) * .04, 1, j(5) * .04];
    const pulse = (this.pulse || 0) * .24;
    this.r.render({ view: M4.look(eye, c.l, tl), proj: M4.persp(fy, asp, .08, 120), eye, focus, spots, points: pts, statics: [this.stat], decals: this.dec, dyn, parts: pr, time: t, pent: (s.possessed && play ? 3.4 : 1.5), ambU: [.024 + fl * .16, .031 + fl * .2, .04 + fl * .26], ambD: [.034, .022, .017], fog: [.0035 + fl * .012, .0045 + fl * .015, .0055 + fl * .02], expo: 1.32, hurt: Math.max(this.hurt * .85, pulse), flash: 0, fade: this.fade * (this.state === 'pause' ? .35 : this.state === 'over' ? .5 : 1), poss: s.possessed && play ? 1 : 0, film: matchMedia('(prefers-reduced-motion:reduce)').matches ? .3 : 1, cue: this.state === 'play' && ((this.left < 10 && this.left > 9.75) || (this.left < 4 && this.left > 3.75)) ? 1 : 0, ab: this.ab });
  }
  loop() {
    let last = performance.now(); const f = now => { const ms = Math.max(0, now - last); last = now; this.tick(Math.min(ms / 1000, .05)); this.perf(ms); requestAnimationFrame(f); }; requestAnimationFrame(f);
  }
  tick(dt) { if (this.state !== 'pause') this.update(dt); else this.camera(0); this.draw(); }
  perf(ms) { if (ms > 250 || document.hidden) return; const F = this.fms; F.push(ms); if (F.length < 75) return; const m = F.slice().sort((a, b) => a - b)[37]; this.ms = m; F.length = 0; const r = this.r; if (m > 21) { if (r.scale > .62) r.scale *= .84; else if (r.quality > 0) r.quality--; } }
}

(async () => {
  const wait = () => new Promise(r => setTimeout(r, 30));
  try { await Promise.all([document.fonts.load('40px Anton'), document.fonts.load('20px "Special Elite"')]).catch(() => { }); await wait(); const g = window.GH = new Game(); g.screen('title'); g.tick(.016); $('load').hidden = true; g.loop(); }
  catch (e) { console.error(e); $('load').innerHTML = ''; const p = document.createElement('p'); p.textContent = 'The projector jammed. ' + (e.message || e); $('load').append(p); }
})();
