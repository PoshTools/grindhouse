// ---------- everything you hear is synthesised here ----------
class Sound {
  constructor() { this.on = false; this.musicOn = true; this.sect = 'title'; }
  init() {
    if (this.on) { this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ac = this.ac = new AC(); this.on = true; const sr = ac.sampleRate;
    this.master = ac.createGain(); this.master.gain.value = .8; const cp = ac.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; cp.attack.value = .004; cp.release.value = .16; this.master.connect(cp); const out = ac.createGain(); out.gain.value = .5; cp.connect(out); const lim = ac.createWaveShaper(), lc = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; lc[i] = Math.tanh(x * 1.25) * .95; } lim.curve = lc; out.connect(lim); lim.connect(ac.destination); this.out = lim;
    this.fx = this.gain(1, this.master); this.mus = this.gain(.5, this.master);
    // reverb of a big wet room
    const ir = ac.createBuffer(2, sr * 2.8, sr); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / d.length; lp += ((Math.random() * 2 - 1) - lp) * (.55 - .45 * t); d[i] = lp * Math.pow(1 - t, 2.6); } } this.rev = ac.createConvolver(); this.rev.buffer = ir; this.revG = this.gain(.55, this.master); this.rev.connect(this.revG); this.fxr = this.gain(.35, this.rev); this.fx.connect(this.fxr); const mr = this.gain(.12, this.rev); this.mus.connect(mr);
    const nb = this.noiseB = ac.createBuffer(1, sr * 3, sr), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.loops(); this.instruments(); this.next = ac.currentTime + .1; this.stepN = 0; this.timer = setInterval(() => this.sched(), 40);
  }
  gain(v, to) { const g = this.ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  filt(t, f, q, to) { const b = this.ac.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; }
  noise(to, loop = true) { const s = this.ac.createBufferSource(); s.buffer = this.noiseB; s.loop = loop; s.connect(to); s.start(0, Math.random() * 2); return s; }
  curve(k) { const n = 512, c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = Math.tanh((i / n * 2 - 1) * k); const w = this.ac.createWaveShaper(); w.curve = c; return w; }
  loops() {
    const ac = this.ac, F = this.fx; this.roll = this.gain(0, F); this.rollF = this.filt('bandpass', 420, .7, this.roll); this.noise(this.rollF); const rl = this.filt('lowpass', 130, 1, this.roll); this.noise(this.gain(1.6, rl));
    this.grd = this.gain(0, F); this.grF = [1750, 3150, 4900].map((f, i) => { const b = this.filt('bandpass', f, 14, this.gain([2.6, 2, 1.2][i], this.grd)); this.noise(b); return b; }); this.grL = this.filt('bandpass', 260, 1.2, this.grd); this.noise(this.grL);
    this.wind = this.gain(0, F); this.wF = this.filt('bandpass', 700, .6, this.wind); this.noise(this.wF);
    // chainsaw
    this.saw = this.gain(0, F); this.sawP = ac.createStereoPanner(); this.sawP.connect(this.saw); const bp = this.filt('lowpass', 2100, .8, this.sawP), sh = this.curve(5); sh.connect(bp); this.sawO = [1, 1.007, 2.01].map(m => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 62 * m; o.connect(sh); o.start(); o.mm = m; return o; }); const am = this.gain(.35, sh); this.noise(this.filt('bandpass', 1400, .8, am));
    // room drone
    this.drone = this.gain(.13, this.mus); const lf = this.filt('lowpass', 210, 2, this.drone); [36.7, 36.95, 55.3, 73.9].forEach(f => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lf); o.start(); }); const lfo = ac.createOscillator(); lfo.frequency.value = .07; lfo.connect(this.gain(95, lf.frequency)); lfo.start();
    const room = this.gain(.05, this.master); this.noise(this.filt('lowpass', 240, .5, room));
  }
  env(g, t, a, v, d) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  burst(type, f, q, v, d, t = 0, f2, to) { if (!this.on) return; const T = this.ac.currentTime + t, g = this.gain(0, to || this.fx), b = this.filt(type, f, q, g); if (f2) b.frequency.exponentialRampToValueAtTime(f2, T + d); const s = this.ac.createBufferSource(); s.buffer = this.noiseB; s.connect(b); s.start(T, Math.random() * 2, d + .1); this.env(g, T, .002, v, d); }
  tone(type, f, v, d, t = 0, f2, to, a = .003) { if (!this.on) return; const T = this.ac.currentTime + t, g = this.gain(0, to || this.fx), o = this.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, T); if (f2) o.frequency.exponentialRampToValueAtTime(f2, T + d); o.connect(g); this.env(g, T, a, v, d); o.start(T); o.stop(T + d + a + .1); }
  // ----- one shots -----
  ollie(c) { this.burst('bandpass', 1900, 1.2, .9, .05); this.burst('highpass', 3200, .7, .35, .03); this.tone('triangle', 210, .5, .06, 0, 90); this.burst('bandpass', 900, .8, .25, .2, .05); }
  land(v) { const k = clamp(v / 10, .25, 1); this.burst('bandpass', 1100, 1, .7 * k, .06); this.tone('sine', 130, .9 * k, .11, 0, 48); this.burst('bandpass', 2600, 1.5, .4 * k, .04, .025); }
  flip() { this.burst('bandpass', 1500, 2, .2, .12, 0, 3200); this.tone('triangle', 700, .1, .03); }
  grindHit(kind) { if (kind === 'metal') { [1240, 1880, 2790, 4100].forEach((f, i) => this.tone('sine', f * (1 + Math.random() * .02), .16 / (i + 1), .5)); this.burst('highpass', 3000, .8, .5, .08); } else if (kind === 'bone') { for (let i = 0; i < 4; i++) this.tone('triangle', 420 + Math.random() * 500, .22, .05, i * .035); this.burst('bandpass', 1500, 2, .6, .06); } else { this.burst('bandpass', 700, 1, .9, .09); this.tone('triangle', 180, .4, .08, 0, 90); } }
  thud(v) { this.tone('sine', 95, .8 * clamp(v / 8, .2, 1), .16, 0, 40); this.burst('lowpass', 500, .7, .6, .12); }
  crack(v = 1) { for (let i = 0; i < 3; i++) this.burst('bandpass', 1300 + Math.random() * 2400, 3, .8 * v, .02, i * .018); this.tone('triangle', 330, .4 * v, .04, 0, 120); }
  squelch(v = 1) { for (let i = 0; i < 4; i++) this.burst('bandpass', 380 + Math.random() * 500, 5, .9 * v, .09, i * .045, 160 + Math.random() * 900); this.burst('lowpass', 420, 1, .7 * v, .18); }
  bail() { this.crack(1); this.squelch(1); this.tone('sine', 70, 1, .7, 0, 26); this.scream(); setTimeout(() => this.crack(.6), 260); }
  scream() { if (!this.on) return; const ac = this.ac, T = ac.currentTime, g = this.gain(0, this.fx), o = ac.createOscillator(); o.type = 'sawtooth'; const base = 210 + Math.random() * 60; o.frequency.setValueAtTime(base, T); o.frequency.linearRampToValueAtTime(base * 1.7, T + .09); o.frequency.exponentialRampToValueAtTime(base * .55, T + .62); const v = ac.createOscillator(); v.frequency.value = 31; v.connect(this.gain(26, o.frequency)); v.start(T); v.stop(T + .8); const sh = this.curve(3); o.connect(sh); [[780, 7, 1], [1250, 8, .7], [2700, 9, .35]].forEach(([f, q, m]) => sh.connect(this.filt('bandpass', f, q, this.gain(m, g)))); this.env(g, T, .03, .5, .6); o.start(T); o.stop(T + .8); }
  bank(v) { const k = clamp(v / 8000, .2, 1); this.tone('sine', 55, .7 * k + .2, .5, 0, 38); [146.8, 155.6, 220].forEach((f, i) => this.tone('triangle', f * 2, .09 + .1 * k, .55 + k * .6, i * .035)); if (k > .6) this.choir([146.8, 174.6, 220, 293.7], 1.8, .1); }
  gapSnd() { [293.7, 311.1, 440, 622.3].forEach((f, i) => this.tone('sine', f * 2, .16, 1.1, i * .05)); }
  letter() { [587, 622, 880, 1175].forEach((f, i) => this.tone('sine', f, .2, 1.3, i * .07)); this.burst('highpass', 5000, 1, .12, .5); }
  choir(fs, d, v, to) { if (!this.on) return; const ac = this.ac, T = ac.currentTime, g = this.gain(0, to || this.fx), a = this.filt('bandpass', 620, 3, g), b = this.filt('bandpass', 1080, 5, this.gain(.6, g)); g.gain.linearRampToValueAtTime(v, T + d * .3); g.gain.linearRampToValueAtTime(0, T + d); for (const f of fs) for (const dt of [-6, 5]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt + Math.random() * 6; o.connect(a); o.connect(b); o.start(T); o.stop(T + d + .1); } }
  stinger() { if (!this.on) return; const ac = this.ac, T = ac.currentTime, g = this.gain(0, this.fx), hp = this.filt('highpass', 500, .7, g); for (let i = 0; i < 9; i++) { const o = ac.createOscillator(); o.type = 'sawtooth'; const f = 740 * Math.pow(2, i / 12 * .9); o.frequency.setValueAtTime(f * .6, T); o.frequency.exponentialRampToValueAtTime(f, T + .07); o.connect(hp); o.start(T); o.stop(T + 1.5); } this.env(g, T, .02, .16, 1.3); this.tone('sine', 62, 1, 1.4, 0, 28); this.burst('lowpass', 300, 1, .9, .8); }
  thunder() { this.burst('lowpass', 900, .6, 1.1, .35, .25, 200); this.burst('lowpass', 160, .8, 1.5, 3.2, .4, 50); this.burst('lowpass', 110, .8, 1.1, 2.4, 1.3, 40); }
  heart(v) { this.tone('sine', 62, v, .13, 0, 36); this.tone('sine', 54, v * .75, .15, .2, 32); }
  whisper() { if (!this.on) return; const p = this.ac.createStereoPanner(); p.pan.value = Math.random() * 1.8 - .9; p.connect(this.fx); for (let i = 0; i < 7; i++) this.burst('bandpass', 1300 + Math.random() * 3300, 4, .1, .1 + Math.random() * .12, i * .13 + Math.random() * .05, 900 + Math.random() * 3000, p); }
  bell() { [130.8, 311, 392, 660, 1047].forEach((f, i) => this.tone('sine', f, .4 / (i + 1), 4 - i * .5)); }
  ui() { this.burst('bandpass', 2300, 3, .4, .03); this.tone('square', 90, .1, .05); }
  // ----- continuous state -----
  frame(s, b, camR, playing) {
    if (!this.on) return; const t = this.ac.currentTime, set = (p, v, k = .04) => p.setTargetAtTime(v, t, k), g = s && s.state === 'ground', sp = s ? s.speedNow || 0 : 0, gr = s && s.state === 'grind' && !s.grind.stall && playing;
    set(this.roll.gain, g && playing ? clamp(sp / 12, 0, 1) * .34 : 0, .03); set(this.rollF.frequency, 260 + sp * 42); set(this.grd.gain, gr ? .3 : 0, .02);
    if (gr) { const k = s.grind.rail.snd, m = k === 'metal' ? 1 : k === 'bone' ? .5 : .32; this.grF.forEach((f, i) => set(f.frequency, [1750, 3150, 4900][i] * m * (.85 + s.grind.speed * .02) * (k === 'bone' ? 1 + .25 * Math.sin(t * 44) : 1))); set(this.grL.frequency, 240 * (k === 'metal' ? 1 : 1.6)); }
    set(this.wind.gain, s && s.state === 'air' && playing ? clamp(sp / 14, 0, 1) * .12 : 0, .1);
    const n = b && b.on ? clamp(1 - b.near / 24, 0, 1) : 0, rev = .5 + .5 * Math.sin(t * 1.3) * Math.sin(t * .47); set(this.saw.gain, playing ? n * n * .5 : 0, .08); this.sawO.forEach(o => set(o.frequency, (58 + rev * 26 + n * 34) * o.mm, .08)); if (b && b.on && camR) { const d = V.norm(V.sub(b.pos, s.pos)); set(this.sawP.pan, clamp(V.dot(d, camR), -1, 1) * .8, .05); }
  }
  // ----- the band -----
  instruments() {
    const sr = this.ac.sampleRate, ac = this.ac; const mk = (len, f) => { const b = ac.createBuffer(1, Math.floor(len * sr), sr), d = b.getChannelData(0); f(d); return b; };
    const string = (d, freq, amp, damp, bright) => { const N = Math.round(sr / freq), r = new Float32Array(N); let p = 0; for (let i = 0; i < N; i++) { p += ((Math.random() * 2 - 1) - p) * bright; r[i] = p; } for (let i = 0, k = 0; i < d.length; i++) { const a = r[k], b = r[(k + 1) % N]; d[i] += a * amp; r[k] = (a + b) * .5 * damp; k = (k + 1) % N; } };
    const guitar = (f, mute) => mk(mute ? .24 : 2.2, d => { string(d, f, 1, mute ? .965 : .9985, mute ? .35 : .7); string(d, f * 1.4983, .8, mute ? .962 : .998, mute ? .32 : .65); string(d, f * 2.003, .55, mute ? .955 : .9975, .5); let l1 = 0, l2 = 0, h = 0, pk = 0; for (let i = 0; i < d.length; i++) { let x = Math.tanh(d[i] * (mute ? 13 : 16)); x = Math.tanh((x + .12) * 2.4); l1 += (x - l1) * .42; l2 += (l1 - l2) * .42; h += (l2 - h) * .011; const t = i / d.length; d[i] = (l2 - h) * (mute ? Math.pow(1 - t, 1.6) : Math.min(1, (1 - t) * 5)); } });
    this.gtr = {}; for (const n of [0, 1, 3, 5, 6, 8, -2]) { const f = 73.42 * Math.pow(2, n / 12); this.gtr[n] = { m: [guitar(f, 1), guitar(f * 1.002, 1)], s: [guitar(f, 0), guitar(f * .998, 0)], b: mk(.9, d => { for (let i = 0; i < d.length; i++) { const p = i / sr * f / 2; d[i] = Math.tanh((Math.sin(p * TAU) + .6 * (2 * (p * 2 % 1) - 1)) * 1.6) * Math.min(1, (1 - i / d.length) * 3) * .8; } }) }; }
    this.dr = {
      k: mk(.32, d => { let p = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; p += (44 + 190 * Math.exp(-t * 42)) / sr; d[i] = Math.tanh(Math.sin(p * TAU) * 2.2 * Math.exp(-t * 11)) + (t < .004 ? (Math.random() - .5) * 1.4 : 0); } }),
      s: mk(.34, d => { let l = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, n = Math.random() * 2 - 1; l += (n - l) * .7; d[i] = Math.tanh((l * Math.exp(-t * 15) * 1.5 + Math.sin(t * TAU * (185 + 90 * Math.exp(-t * 60))) * Math.exp(-t * 22)) * 1.5); } }),
      h: mk(.07, d => { let l = 0; for (let i = 0; i < d.length; i++) { const n = Math.random() * 2 - 1; l += (n - l) * .55; d[i] = (n - l) * Math.pow(1 - i / d.length, 4); } }),
      c: mk(1.9, d => { let l = 0; for (let i = 0; i < d.length; i++) { const n = Math.random() * 2 - 1; l += (n - l) * .45; d[i] = (n - l) * Math.pow(1 - i / d.length, 3) * .8; } }),
      a: mk(.5, d => { for (let i = 0; i < d.length; i++) { const t = i / sr; let x = 0; for (const f of [317, 523, 871, 1433, 2239]) x += Math.sign(Math.sin(t * TAU * f)); d[i] = x * .16 * Math.exp(-t * 13); } }),
    };
    this.gL = ac.createStereoPanner(); this.gL.pan.value = -.75; this.gR = ac.createStereoPanner(); this.gR.pan.value = .75; this.gtrG = this.gain(.3, this.mus); this.gL.connect(this.gtrG); this.gR.connect(this.gtrG); this.basG = this.gain(.34, this.mus); this.drG = this.gain(.62, this.mus);
  }
  play(b, t, to, v = 1, stop) { const s = this.ac.createBufferSource(); s.buffer = b; const g = this.gain(v, to); s.connect(g); s.start(t); if (stop) { g.gain.setValueAtTime(v, stop - .012); g.gain.linearRampToValueAtTime(0, stop); s.stop(stop + .02); } }
  // riff tokens: n = palm mute, N! = let ring, . = rest/hold
  static R = {
    a: ['0 0 . 0 0 . 0 0 1! . . . 0! . . .', '0 0 . 0 0 . 0 0 3! . . . 6! . 5! .', '0 0 . 0 0 . 0 0 1! . . . 0! . . .', '0 0 . 0 0 . 0 0 8! . 6! . 5! . 1! .'],
    b: ['0! . . . . . . . . . 0 0 1! . . .', '6! . . . . . . . 5! . . . 3! . 1! .', '0! . . . . . . . . . 0 0 1! . . .', '-2! . . . . . . . . . 0 0 0 0 0 0'],
    c: ['0 0 0 0 1 1 0 0 0 0 0 0 3 3 1 1', '0 0 0 0 1 1 0 0 6! . . . 5! . . .', '0 0 0 0 1 1 0 0 0 0 0 0 3 3 1 1', '8! . 6! . 5! . 3! . 1! . 0! . -2! . . .'],
    ak: 'x..x..x.x.....x.', as: '....x.......x...', bk: 'x.........xx..x.', bs: '........x.......', ck: 'xxxxxxxxxxxxxxxx', cs: '..x...x...x...x.',
  };
  sched() {
    if (!this.on) return; const ac = this.ac; if (this.next < ac.currentTime - .3) this.next = ac.currentTime + .05; const heavy = this.sect !== 'title', bpm = this.sect === 'panic' ? 172 : heavy ? 148 : 74, d = 60 / bpm / 4;
    while (this.next < ac.currentTime + .16) { const t = this.next, n = this.stepN++, st = n % 16, bar = Math.floor(n / 16); this.next += d; if (!this.musicOn) continue;
      if (!heavy) { if (st === 0 && bar % 2 === 0) { const f = [146.8, 155.6, 138.6, 174.6][(bar / 2) % 4]; this.choir([f, f * 1.189, f * 1.414], d * 26, .06, this.mus); } if (st === 0 || st === 10) this.play(this.dr.k, t, this.drG, .4); if (st % 4 === 2 && Math.random() < .45) { const f = 587 * [1, 1.059, 1.414, 1.189, .944][Math.random() * 5 | 0]; this.tone('sine', f, .06, 2, .05, 0, this.mus); this.tone('sine', f * 2.76, .02, 1, .05, 0, this.mus); } if (st === 8 && bar % 4 === 3) this.play(this.dr.a, t, this.drG, .12); continue; }
      const sec = this.sect === 'panic' ? 'c' : 'aabcab'[(Math.floor(bar / 4)) % 6], R = Sound.R, line = R[sec][bar % 4].split(' '), tk = line[st];
      if (tk !== '.') { const ring = tk.endsWith('!'), k = parseInt(tk); let len = 1; while (st + len < 16 && line[st + len] === '.') len++; const G = this.gtr[k], e = t + d * len; const q = ring ? G.s : G.m; this.play(q[0], t, this.gL, 1, ring ? e : 0); this.play(q[1], t + .006, this.gR, 1, ring ? e + .006 : 0); this.play(G.b, t, this.basG, 1, Math.min(e, t + .85)); }
      const on = p => p[st] === 'x'; if (on(R[sec + 'k'])) this.play(this.dr.k, t, this.drG, sec === 'c' && st % 2 ? .75 : 1); if (on(R[sec + 's'])) this.play(this.dr.s, t, this.drG, .8); if (sec !== 'b' ? st % 2 === 0 : st % 4 === 0) this.play(this.dr.h, t, this.drG, st % 4 ? .22 : .36); if (st === 0 && bar % 4 === 0) this.play(this.dr.c, t, this.drG, .5); if (sec === 'b' && st % 4 === 0) this.play(this.dr.c, t, this.drG, .13); if (bar % 4 === 3 && st >= 12 && sec !== 'c') this.play(this.dr.s, t, this.drG, .35 + (st - 12) * .12); if (sec === 'c' && st === 8) this.play(this.dr.a, t, this.drG, .3);
    }
  }
  section(s) { if (this.sect === s) return; this.sect = s; this.stepN = 0; if (this.on) this.next = this.ac.currentTime + .06; }
}
