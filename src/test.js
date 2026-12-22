// headless physics checks: node src/test.js            (scenarios + all 40 random runs)
// in parallel:             node src/test.js runs 0 10   (random runs 0..9 only), or: node src/test.js scenarios
const fs = require('fs'), path = require('path');
const src = ['math', 'mesh', 'level', 'physics'].map(f => fs.readFileSync(path.join(__dirname, f + '.js'), 'utf8')).join('\n');
(0, eval)(src + `;globalThis.X={buildLevel,World,Skater,V,rng};`); const { buildLevel, World, Skater, V, rng } = X;
const L = buildLevel(), W = new World(L); let ev = [];
const I = o => ({ x: 0, y: 0, jump: false, flip: false, grab: false, grind: false, revert: false, flipP: false, grabP: false, grindP: false, revertP: false, ...o });
const run = (pos, dir, fn, T, sp = 9) => { ev = []; const s = new Skater(W, (e, a) => ev.push(e + ':' + (typeof a === 'object' && a ? a.name || a.total : a))); s.reset(pos); s.fwd = V.norm(dir); s.speed = sp; let my = 0, tr = []; for (let i = 0; i < T * 120; i++) { s.step(1 / 120, I(fn(i / 120, s))); my = Math.max(my, s.pos[1]); if (i % 30 === 0) tr.push(s.state[0] + s.pos.map(x => x.toFixed(1)).join(',')); } return { s, my, tr }; };
const show = (n, r) => console.log('\n## ' + n, '| maxY', r.my.toFixed(2), '| score', r.s.score, '| state', r.s.state, '\n', r.tr.join('  '), '\n', ev.join(' | '));
const [MODE = 'all', K0 = 0, K1 = 40] = process.argv.slice(2);
if (MODE !== 'runs') {
show('north QP straight', run([0.0, 0, 5], [0.02, 0, -1], () => ({ y: 1 }), 7));
show('north QP w/ ollie+kickflip+grab', run([-6, 0, -9], [0, 0, -1], (t, s) => ({ y: 0, jump: s.state === 'ground' && !(s.pos[1] > 2.4), flipP: s.state === 'air' && Math.abs(s.airT - .2) < .004, grabP: s.state === 'air' && Math.abs(s.airT - .75) < .004, grab: s.state === 'air' && s.airT > .7 && s.airT < 1.1 }), 6));
show('vert 360 spin', run([-6, 0, -9], [0.1, 0, -1], (t, s) => ({ x: s.state === 'air' && s.airT < .93 ? 1 : 0, jump: s.state === 'ground' && !(s.pos[1] > 2.4) }), 4));
show('flat ollie heelflip', run([1.5, 0, 14], [0, 0, -1], (t, s) => ({ jump: t < .5, flipP: Math.abs(t - .55) < .004, x: 0 }), 2));
show('over bowl', run([4, 0, -1], [-1, 0, 0], t => ({ y: 1 }), 4, 12));
show('ride east QP', run([24, 0, 8], [1, 0, 0], t => ({ y: 1 }), 5, 12));
show('spine grind', run([27, 0, 11], [-1, 0, .02], (t, s) => ({ jump: t < .12, grind: t > .15 }), 5));
show('coping stall', run([0, 0, -10], [0, 0, -1], (t, s) => ({ grind: t < 3 }), 4, 9));
show('coping grind', run([-14, 0, -14], [1, 0, -1.1], (t, s) => ({ grind: 1 }), 4, 12));
show('dock bank', run([-11, 0, 8], [0, 0, 1], t => ({}), 3));
show('manual', run([1.5, 0, 14], [0, 0, -1], t => ({ y: t < .05 ? 0 : t < .15 ? 1 : t < .25 ? -1 : 0 }), 2));
show('wall', run([28, 0, -21], [0, 0, -1], t => ({}), 2));
}
// monkey test: random inputs, look for falling out of the world or NaNs
let bad = 0, states = {}, scores = [], evc = {};
if (MODE !== 'scenarios') for (let k = +K0; k < +K1; k++) { const R = rng(500 + k); const s = new Skater(W, e => evc[e] = (evc[e] || 0) + 1); let inp = I({}), lp = s.pos, bt = 0;
  for (let i = 0; i < 120 * 120; i++) { if (i % 18 === 0) { const o = inp; inp = I({ x: R() < .5 ? 0 : R() < .5 ? -1 : 1, y: R() < .6 ? 1 : R() < .5 ? -1 : 0, jump: R() < .5, flip: R() < .2, grab: R() < .15, grind: R() < .4 }); for (const q of ['flip', 'grab', 'grind']) inp[q + 'P'] = inp[q] && !o[q]; } else inp.flipP = inp.grabP = inp.grindP = false;
    s.step(1 / 120, inp); if (s.state === 'bail' && s.bailT > 1.5) s.recover(s.pos); states[s.state] = (states[s.state] || 0) + 1;
    const jump = V.dist(s.pos, lp); if (!s.pos.every(isFinite) || Math.abs(s.pos[0]) > 36.3 || Math.abs(s.pos[2]) > 26.3 || s.pos[1] < -2.2 || (jump > 1.3 && s.inv < 1.5)) { if (bad++ < 12) console.log('BAD', k, i, s.state, s.pos.map(x => +x.toFixed(2)), 'from', lp.map(x => +x.toFixed(2)), jump.toFixed(2)); if (!s.pos.every(isFinite)) break; } lp = s.pos; } scores.push(s.score); }
console.log('\nmonkey bad:', bad, states, evc, 'scores', scores.sort((a, b) => a - b).join(' '));
