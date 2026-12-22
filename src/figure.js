// ---------- characters and props ----------
const L1 = .43, L2 = .43, A1 = .29, A2 = .27; // thigh, shin, upper arm, forearm

function buildModels() {
  const out = {}, C = { red: [.62, .055, .05], bone: [1.25, 1.15, .95], jean: [.12, .125, .15] };
  // hooded skull. front = +z, origin = base of skull
  out.head = sdfMesh(...(() => {
    const skull = p => { const q = [Math.abs(p[0]), p[1], p[2]]; let d = S.ell(q, [0, .085, -.005], [.082, .092, .1]); d = S.u(d, S.box(q, [0, .012, .05], [.042, .035, .035], .02), .04); d = S.u(d, S.ell(q, [.052, .04, .058], [.026, .014, .026]), .025);
      d = S.s(d, S.ell(q, [.036, .062, .098], [.027, .025, .034]), .012); d = S.s(d, S.ell(q, [.0, .03, .1], [.011, .02, .02]), .008); if (p[2] > .05 && p[1] < .013 && p[1] > -.02) d += .0035 * Math.abs(Math.sin(p[0] * 210)); if (Math.abs(p[1] + .003) < .004 && p[2] > .05) d += .005; return d; };
    const hood = p => { let d = S.ell(p, [0, .078, -.028], [.122, .142, .135]); d = S.u(d, S.cap(p, [0, .14, -.1], [0, .1, -.18], .05, .012), .07); d = S.u(d, S.ell(p, [0, -.045, -.02], [.1, .06, .095]), .05); d = S.s(d, S.ell(p, [0, .06, .02], [.1, .118, .118]), .02); d = S.s(d, S.ell(p, [0, .055, .15], [.083, .108, .13]), .02); return d + .003 * Math.sin(p[1] * 60 + p[0] * 25); };
    out.skullFn = skull; const f = p => Math.min(skull(p), hood(p));
    return [f, [-.16, -.13, -.23], [.16, .25, .16], 62, p => skull(p) < hood(p) ? [MAT.bone, ...(Math.hypot(Math.abs(p[0]) - .036, p[1] - .062) < .024 && p[2] > .05 ? [.03, .02, .02] : C.bone), 0, 3] : [MAT.cloth, ...C.red, 0, 3]];
  })());
  { const m = out.head; m.set(MAT.plain, [1, .12, .03], 1.5); for (const s of [-1, 1]) m.lathe([[0, -.009], [.007, -.005], [.009, 0], [.007, .005], [0, .009]], 8, M4.tr(s * .036, .062, .078)); }
  // skeleton-print hoodie. origin = pelvis, y up
  out.torso = sdfMesh(p => { const q = [Math.abs(p[0]), p[1], p[2]]; let d = S.ell(q, [0, .34, -.005], [.185, .2, .122]); d = S.u(d, S.ell(q, [0, .1, 0], [.158, .17, .115]), .1); d = S.u(d, S.cap(q, [.05, .46, -.01], [.185, .425, -.01], .07, .068), .06); d = S.u(d, S.cap(p, [0, .45, -.01], [0, .54, .005], .066, .058), .05); d = S.u(d, S.ell(p, [0, .47, -.1], [.1, .075, .06]), .06); if (p[1] < -.035) d = Math.max(d, -.035 - p[1]); return d + .0045 * Math.sin(p[1] * 38 + Math.sin(p[0] * 18) * 2) * sstep(.35, .02, p[1]); },
    [-.29, -.08, -.19], [.29, .6, .16], 50, (p, n) => { const x = Math.abs(p[0]), y = p[1]; let b = false; if (n[2] > .1 && y > .13 && y < .45) { const r = Math.sin((y + x * x * 3.4) * 92); b = (r > .25 && x > .022 && x < .125 && y + x * .3 < .44) || x < .017; } if (n[2] < -.25 && y > .02 && y < .4) b = x < .02 + .024 * (Math.sin(y * 105) > .2 ? 1 : 0); return [MAT.cloth, ...(b ? [1.0, .93, .78] : C.red), 0, 2.5]; });
  out.hips = sdfMesh(p => { const q = [Math.abs(p[0]), p[1], p[2]]; return S.u(S.ell(q, [0, .0, 0], [.142, .1, .108]), S.cap(q, [.085, -.02, 0], [.095, -.1, 0], .082, .08), .06); }, [-.2, -.2, -.14], [.2, .12, .14], 26, () => [MAT.cloth, ...C.jean, 0, 2.5]);
  const limb = (prof, mat, tint) => { const m = new Mesh(); m.set(mat, tint); m.lathe(prof.slice().reverse(), 12, null, { us: 1, uv: 2.5 }); return m; };
  out.thigh = limb([[0, .06], [.07, .03], [.086, -.04], [.08, -.2], [.066, -.38], [.064, -L1], [.05, -L1 - .05], [0, -L1 - .06]], MAT.cloth, C.jean);
  out.shin = limb([[0, .06], [.05, .045], [.064, 0], [.068, -.1], [.066, -.25], [.074, -.36], [.076, -.385], [.05, -.39], [0, -.39]], MAT.cloth, C.jean);
  const stripe = (m, r, a, b) => { m.set(MAT.cloth, [1.0, .93, .78]); for (const s of [1, -1]) m.tube([[0, a, s * r * .75], [0, (a + b) / 2, s * r * .9], [0, b, s * r * .7]], q => .016 + .012 * Math.pow(Math.abs(q * 2 - 1), 3), 6); };
  out.uarm = limb([[0, .05], [.05, .035], [.062, -.02], [.056, -.15], [.05, -A1], [.035, -A1 - .04], [0, -A1 - .05]], MAT.cloth, C.red); stripe(out.uarm, .056, -.03, -.27);
  out.farm = limb([[0, .045], [.036, .03], [.05, 0], [.05, -.1], [.044, -.2], [.05, -.225], [.046, -.25], [.03, -.25], [0, -.25]], MAT.cloth, C.red); stripe(out.farm, .05, -.02, -.2);
  out.hand = sdfMesh(p => { let d = S.box(p, [0, -.035, 0], [.03, .034, .012], .012); for (let i = 0; i < 4; i++) { const x = -.027 + i * .018; d = S.u(d, S.cap(p, [x, -.06, 0], [x * 1.25, -.095, .008], .0085), .008); d = S.u(d, S.cap(p, [x * 1.25, -.095, .008], [x * 1.3, -.125, .024], .0075, .006), .006); } return S.u(d, S.cap(p, [.03, -.03, .005], [.058, -.07, .022], .009, .007), .012); }, [-.06, -.15, -.03], [.08, .02, .05], 34, () => [MAT.bone, ...C.bone, 0, 4]);
  out.shoe = sdfMesh(p => { let d = S.box(p, [0, -.02, .045], [.046, .03, .125], .03); d = S.u(d, S.cap(p, [0, .035, -.035], [0, .0, .02], .048, .042), .05); if (p[1] > .01) d = Math.max(d, S.box(p, [0, 0, .04], [.055, .09, .15], .03)); return Math.max(d, -.047 - p[1]); }, [-.075, -.065, -.12], [.075, .1, .2], 34, p => [p[1] < -.026 ? MAT.plain : MAT.cloth, ...(p[1] < -.026 ? [.8, .74, .64] : p[2] > .11 ? [.75, .7, .6] : [.09, .085, .09]), 0, 4]);
  // board: +z back, -z front, centred on wheels' ground contact
  { const b = out.board = new Mesh(), n = 22, w = 8, half = .405, wd = z => { const e = clamp((Math.abs(z) - .3) / .105, 0, 1); return .1 * Math.sqrt(1 - e * e * .97); }, yy = z => .108 + Math.pow(clamp((Math.abs(z) - .245) / .16, 0, 1), 1.5) * .06;
    const P = (i, j, o) => { const z = lerp(-half, half, i / n), x = lerp(-1, 1, j / w); return [x * wd(z), yy(z) + x * x * .006 + o, z]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) { b.set(MAT.cloth, [.045, .043, .045]); b.quad(P(i, j, .012), P(i + 1, j, .012), P(i + 1, j + 1, .012), P(i, j + 1, .012)); const z = lerp(-half, half, (i + .5) / n), x = lerp(-1, 1, (j + .5) / w); const eye = Math.hypot(Math.abs(x) * .1 - .038, z + .05) < .026, teeth = z > .07 && z < .15 && Math.abs(x) < .6 && Math.sin(x * 21) > -.4, sk = Math.hypot(x * .1, (z + .03) * .7) < .085; b.set(MAT.plain, eye ? [.05, .0, .0] : (teeth || sk) ? [1, .92, .74] : [.55, .02, .02]); b.quad(P(i, j, 0), P(i, j + 1, 0), P(i + 1, j + 1, 0), P(i + 1, j, 0)); }
    b.set(MAT.wood, [2, 1.5, 1]); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const j = s < 0 ? 0 : w; const q = [P(i, j, 0), P(i + 1, j, 0), P(i + 1, j, .012), P(i, j, .012)]; s < 0 ? b.quad(...q) : b.quad(q[1], q[0], q[3], q[2]); }
    for (const z of [-.2, .2]) { b.set(MAT.rust, [1.8, 1.8, 1.8]); b.box([-.03, .068, z - .035], [.03, .108, z + .035]); b.tube([[-.1, .055, z], [.1, .055, z]], .013, 8); b.set(MAT.plain, [.95, .85, .65]); for (const s of [-1, 1]) b.lathe([[0, -.02], [.018, -.02], [.027, -.013], [.027, .013], [.018, .02], [0, .02]], 12, M4.mul(M4.tr(s * .087, .027, z), M4.rotZ(Math.PI / 2))); } }

  // ----- the butcher -----
  out.bBody = sdfMesh(p => { const q = [Math.abs(p[0]), p[1], p[2]]; let d = S.ell(q, [0, .34, .06], [.4, .42, .36]); d = S.u(d, S.ell(q, [0, .82, -.02], [.4, .34, .27]), .22); d = S.u(d, S.cap(q, [.1, 1.0, -.04], [.42, .95, -.04], .15, .15), .14); d = S.u(d, S.cap(q, [0, 1.0, .0], [0, 1.2, .06], .16, .13), .1); d = S.u(d, S.ell(q, [0, -.02, 0], [.33, .22, .26]), .16); return d + .008 * S.noise(p[0] * 14, p[1] * 14, p[2] * 14); },
    [-.62, -.28, -.42], [.62, 1.4, .5], 60, (p, n) => { const x = Math.abs(p[0]), ap = p[2] > .02 && x < .3 - .1 * sstep(.6, 1, p[1]) && p[1] < 1.02, st = S.noise(p[0] * 9, p[1] * 7, 3) > .05; return ap ? [MAT.cloth, ...(st ? [.3, .015, .012] : [.62, .55, .44]), 0, 1.5] : p[1] < .1 ? [MAT.cloth, .1, .09, .085, 0, 1.5] : [MAT.plain, ...(S.noise(p[0] * 9, p[1] * 8 + 3, p[2] * 8) > .2 ? [.2, .012, .01] : [.46, .29, .24]), 0, 1.2]; });
  out.bHead = sdfMesh(p => { const q = [Math.abs(p[0]), p[1], p[2]]; let d = S.ell(q, [0, .13, 0], [.2, .22, .22]); d = S.u(d, S.ell(q, [.1, .03, .1], [.12, .12, .13]), .09); d = S.u(d, S.cap(q, [0, .1, .15], [0, .075, .33], .105, .092), .07); d = S.s(d, S.ell(q, [.036, .08, .43], [.017, .03, .05]), .012); { const e = [q[0] - .13, q[1] - .24, q[2] - .02], a = .75, ex = e[0] * Math.cos(a) - e[1] * Math.sin(a) * .9, ey = e[0] * Math.sin(a) + e[1] * Math.cos(a); const w = .085 * (1 - clamp(ey / .3, 0, 1)) + .008; const fold = e[2] - .55 * Math.max(0, ey - .1); d = S.u(d, Math.max(Math.abs(ex) - w, Math.abs(fold) - .013, ey - .29, -ey - .02) * .7, .035); } d = S.s(d, S.ell(q, [.095, .17, .2], [.042, .034, .05]), .02); d = S.u(d, S.cap(q, [.075, -.02, .3], [.105, .08, .37], .02, .007), .01); d = S.s(d, S.box(p, [0, -.025, .3], [.1, .011, .16], .008), .01); return d + .006 * S.noise(p[0] * 26, p[1] * 26, p[2] * 26); },
    [-.46, -.16, -.26], [.46, .5, .48], 72, p => { const q = Math.abs(p[0]), seam = Math.abs(q - .02 - .1 * Math.sin(p[1] * 9)) < .009 && p[2] < .2, tusk = Math.hypot(q - .09, p[1] - .03) < .06 && p[2] > .33 && q > .072 && p[1] < .08; return tusk ? [MAT.bone, 1.2, 1.1, .85, 0, 2] : [MAT.plain, ...(seam ? [.05, .015, .012] : S.noise(p[0] * 13 + 4, p[1] * 9, p[2] * 11) > .16 || p[2] > .4 ? [.2, .012, .01] : [.5, .3, .25]), 0, 1.6]; });
  { const m = out.bHead; m.set(MAT.plain, [1, .35, .05], 1.6); for (const s of [-1, 1]) m.lathe([[0, -.017], [.013, -.01], [.017, 0], [.013, .01], [0, .017]], 8, M4.tr(s * .092, .172, .188)); }
  out.bLeg = sdfMesh(p => S.u(S.u(S.cap(p, [0, 0, 0], [0, -.45, .03], .17, .13), S.cap(p, [0, -.45, .03], [0, -.88, -.02], .125, .1), .05), S.box(p, [0, -.94, .07], [.1, .07, .19], .05), .06), [-.22, -1.05, -.2], [.22, .2, .3], 40, p => p[1] < -.68 ? [MAT.plain, .06, .055, .05, 0, 2] : [MAT.cloth, .1, .09, .085, 0, 1.5]);
  out.bArm = sdfMesh(p => { let d = S.u(S.cap(p, [0, 0, 0], [0, -.4, 0], .13, .1), S.cap(p, [0, -.4, 0], [0, -.42, .42], .1, .078), .06); d = S.u(d, S.ell(p, [0, -.42, .52], [.085, .075, .1]), .05); return d + .005 * S.noise(p[0] * 20, p[1] * 20, p[2] * 20); }, [-.2, -.6, -.18], [.2, .2, .68], 40, p => [MAT.plain, ...(p[2] > .3 || S.noise(p[0] * 9, p[1] * 8, p[2] * 9) > .3 ? [.22, .012, .01] : [.46, .29, .24]), 0, 1.4]);
  { const m = out.saw = new Mesh(); m.set(MAT.plain, [.5, .06, .02]); m.box([-.09, -.1, -.24], [.09, .12, .2]); m.set(MAT.plain, [.05, .05, .05]); m.tube([[0, .08, -.16], [0, .26, -.13], [0, .27, .1], [0, .1, .16]], .022, 8); m.tube([[0, .0, -.24], [0, .06, -.4], [0, -.06, -.42], [0, -.08, -.24]], .025, 8); m.set(MAT.rust, [1.6, 1.6, 1.6]); m.box([-.012, -.055, .2], [.012, .055, 1.02]); m.set(MAT.rust, [.6, .55, .5]); for (let i = 0; i < 24; i++) for (const s of [-1, 1]) m.box([-.018, s * .058 - .012, .22 + i * .034], [.018, s * .058 + .012, .236 + i * .034]); m.set(MAT.blood); m.box([-.0135, -.05, .5], [.0135, .05, 1]); }
  // ----- cultists -----
  out.cult = sdfMesh(p => { const q = [Math.abs(p[0]), p[1], p[2]], a = Math.atan2(p[2], p[0]), fold = .018 * Math.sin(a * 9 + p[1] * 1.6) * sstep(1.25, .2, p[1]); let d = S.cap(p, [0, .12, 0], [0, 1.25, 0], .34, .17) + fold; d = S.u(d, S.cap(q, [0, 1.32, -.01], [.17, 1.28, 0], .09, .085), .08); d = S.u(d, S.ell(p, [0, 1.6, -.02], [.135, .19, .155]), .08); d = S.u(d, S.cap(p, [0, 1.72, -.08], [0, 1.68, -.2], .06, .015), .08); d = S.u(d, S.cap(q, [.2, 1.24, .02], [.06, 1.02, .24], .075, .06), .06); d = S.s(d, S.ell(p, [0, 1.575, .14], [.082, .125, .14]), .03); return Math.max(d, -p[1]); },
    [-.45, -.03, -.45], [.45, 1.85, .45], 58, (p, n) => { const inner = Math.hypot(p[0] / .09, (p[1] - 1.575) / .13) < .92 && p[2] > -.04 && p[2] < .12; return [MAT.cloth, ...(inner ? [.004, .003, .003] : [.13, .02, .022]), 0, 1.4]; });
  { const m = out.cult; m.set(MAT.plain, [1, .1, .03], 1.3); for (const s of [-1, 1]) m.lathe([[0, -.009], [.012, 0], [0, .009]], 6, M4.tr(s * .034, 1.6, .055)); m.set(MAT.plain, [.75, .62, .42], .03); m.lathe([[.0, 0], [.022, 0], [.02, .16], [0, .165]].reverse().map(q => q).reverse(), 8, M4.tr(0, 1.0, .3)); }
  // ----- carcasses on chains, pivot at origin, hanging down -----
  const pork = sdfMesh(p => { const q = [Math.abs(p[0]), p[1], p[2]]; let d = S.ell(q, [0, -.95, 0], [.27, .62, .23]); d = S.u(d, S.cap(q, [.13, -.5, 0], [.17, .0, 0], .13, .045), .12); d = S.u(d, S.cap(q, [.17, -1.35, .05], [.2, -1.72, .13], .085, .04), .08); d = S.u(d, S.ell(q, [0, -1.5, 0], [.15, .16, .14]), .09); d = S.s(d, S.ell(p, [0, -.98, .23], [.12, .46, .19]), .05); d += .012 * Math.sin(p[1] * 46) * sstep(.02, .12, p[2]) * sstep(.2, .0, Math.abs(p[0])); return d + .006 * S.noise(p[0] * 18, p[1] * 18, p[2] * 18); }, [-.34, -1.85, -.32], [.34, .1, .34], 60, p => [MAT.flesh, ...(Math.abs(p[0]) < .13 && p[2] > -.02 && p[2] < .2 && p[1] > -1.45 && p[1] < -.5 ? [.6, .35, .35] : [1.15, 1.05, .95]), 0, 1]);
  out.meat = {}; for (const len of [7.4, 6.1, 8.6]) { const m = new Mesh(), cl = len - 1.85; m.set(MAT.rust, [.7, .62, .58]); for (let y = 0, i = 0; y < cl; y += .13, i++) m.obox([0, -y, 0], [.035, .08, .012], i & 1 ? [1, 0, 0] : [0, 0, 1], [0, 1, 0], i & 1 ? [0, 0, 1] : [1, 0, 0].map(x => -x)); m.box([-.24, -cl - .05, -.02], [.24, -cl, .02]); m.append(pork, M4.tr(0, -cl - .05, 0)); out.meat[len] = m; }
  // ----- goat of the slaughterhouse -----
  { const horn = []; for (let i = 0; i <= 13; i++) { const t = i / 13, a = -.5 + t * 4.4; horn.push([[.42 + .95 * Math.sin(t * 1.9) + .3 * t, .95 + Math.sin(a) * (.95 - t * .25) + .32, -.15 + Math.cos(a) * -.35 + t * .55], .31 * (1 - t * .86)]); }
    out.goat = sdfMesh(p => { const q = [Math.abs(p[0]), p[1], p[2]]; let d = S.ell(q, [0, .55, .0], [.68, .62, .62]); d = S.u(d, S.cap(q, [0, .3, .3], [0, -1.0, .75], .5, .24), .3); d = S.u(d, S.ell(q, [.46, .28, .3], [.24, .2, .3]), .16); d = S.s(d, S.ell(q, [.4, .42, .6], [.2, .19, .34]), .07); d = S.s(d, S.ell(q, [.085, -.86, .98], [.06, .26, .16]), .05); d = S.s(d, S.ell(q, [.3, -.25, .75], [.07, .4, .25]), .1);
      d = S.u(d, S.cap(q, [.42, -.15, .05], [.13, -1.42, .62], .1, .1), .06); d = S.u(d, S.cap(q, [0, -1.44, .68], [.14, -1.4, .62], .11, .1), .06); if (p[1] < -.75 && p[2] > .55) d += .02 * Math.abs(Math.sin(p[0] * 26));
      if (q[0] > .15 && p[1] > .4) for (let i = 0; i < 13; i++) d = S.u(d, S.cap(q, horn[i][0], horn[i + 1][0], horn[i][1], horn[i + 1][1]) + .018 * Math.sin(i * 9 + p[1] * 26), .06); return d + .012 * S.noise(p[0] * 7, p[1] * 7, p[2] * 7); },
      [-2.3, -1.65, -.8], [2.3, 2.75, 1.35], 100, p => [MAT.bone, ...(p[1] > .75 && Math.abs(p[0]) > .5 ? [.32, .26, .22] : [.95, .86, .7]), 0, .55]); }
  // ----- props -----
  { const m = out.fan = new Mesh(); m.set(MAT.rust, [.6, .55, .5]); m.lathe([[0, -.25], [.35, -.2], [.4, .1], [0, .25]], 14, M4.rotZ(-Math.PI / 2)); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, r = [0, Math.cos(a), Math.sin(a)], t0 = [0, -Math.sin(a), Math.cos(a)], t = V.norm(V.add(t0, [.45, 0, 0])), n = V.cross(r, t); m.obox(V.mul(r, 1.45), [1.15, .02, .52], r, V.mul(n, -1), t); } }
  { const m = out.lamp = new Mesh(); m.set(MAT.plain, [.03, .03, .03]); m.tube([[0, 0, 0], [0, -4.6, 0]], .018, 5, { caps: false }); m.set(MAT.rust, [.5, .55, .5]); m.lathe([[.62, -5.1], [.5, -4.86], [.13, -4.7], [.1, -4.55], [0, -4.55]], 20); m.set(MAT.plain, [.6, .5, .35], .06); m.lathe([[.0, -4.56], [.12, -4.71], [.49, -4.87], [.61, -5.1]], 20); m.set(MAT.plain, [1, .72, .38], 3.2); m.lathe([[0, -5.08], [.07, -5.04], [.09, -4.96], [.05, -4.85], [0, -4.8]], 10); }
  out.letters = {}; for (const ch of 'BLOD') { const m = new Mesh(); m.set(MAT.plain, [1, .035, .015], .42); for (const s of STROKES[ch]) { m.tube(s.map(q => [(q[0] - LETTERW[ch] / 2) * .95, (q[1] - .5) * .95, 0]), .06, 7); } out.letters[ch] = m; }
  return out;
}

// limb/part matrix: y axis points from b to a, z near `front`
const seg = (a, b, front) => { const y = V.norm(V.sub(a, b)); let z = V.flat(front, y); if (V.len(z) < .05) z = V.flat([.3, .2, .9], y); z = V.norm(z); return M4.basis(V.cross(y, z), y, z, a); };
function ik(a, t, l1, l2, pole) { // returns [mid, end]
  let d = V.sub(t, a), l = V.len(d); const mx = (l1 + l2) * .995; if (l > mx) { d = V.mul(d, mx / l); l = mx; t = V.add(a, d); } if (l < .08) { l = .08; d = [0, -.08, 0]; t = V.add(a, d); }
  const n = V.mul(d, 1 / l), x = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(l1 * l1 - x * x, 0)); let p = V.flat(pole, n); p = V.len(p) > .01 ? V.norm(p) : [1, 0, 0]; return [V.add(V.mad(a, n, x), V.mul(p, h)), t];
}
const POSES = {
  ride: { h: .84, px: -.03, pz: .02, lx: .16, lz: -.02, tw: .12, hl: [.08, -.3, -.33], hr: [.1, -.32, .3] },
  crouch: { h: .56, px: -.1, pz: .02, lx: .5, lz: -.03, tw: .15, hl: [.12, -.3, -.42], hr: [-.12, -.22, .46] },
  pop: { h: .92, px: 0, pz: 0, lx: .1, lz: 0, tw: .1, hl: [.05, .16, -.48], hr: [0, .1, .5], lift: .06 },
  air: { h: .66, px: -.06, pz: 0, lx: .34, lz: 0, tw: .2, hl: [.08, .06, -.5], hr: [-.05, .1, .5], lift: .1 },
  flip: { h: .84, px: -.02, pz: 0, lx: .2, lz: 0, tw: .1, hl: [.12, .02, -.48], hr: [.0, .08, .5], lift: .12, ft: .2 },
  grab: { h: .5, px: -.1, pz: 0, lx: .55, lz: 0, tw: .2, hl: [.0, .2, -.5], hr: [-.1, .35, .42], lift: .12 },
  grind: { h: .7, px: -.05, pz: .02, lx: .28, lz: 0, tw: .35, hl: [.0, -.02, -.54], hr: [-.05, .02, .54] },
  manual: { h: .78, px: -.04, pz: .13, lx: .2, lz: .16, tw: .2, hl: [.08, .06, -.52], hr: [.0, -.02, .5] },
  land: { h: .52, px: -.08, pz: 0, lx: .42, lz: 0, tw: .15, hl: [.15, -.12, -.46], hr: [.1, -.12, .46] },
  crucifix: { h: 1.02, px: 0, pz: 0, lx: -.08, lz: 0, tw: 0, hl: [0, .02, -.7], hr: [0, .02, .7], lift: .1, foot: 'down' },
  rites: { h: .6, px: 0, pz: 0, lx: .1, lz: 0, tw: 0, hl: [.1, .1, -.5], hr: [0, -.5, .1], lift: .1, inv: 1 },
  decap: { h: .82, px: 0, pz: 0, lx: .05, lz: 0, tw: .1, hl: [.2, -.1, -.4], hr: [.2, .45, .2], lift: .12, ft: .2 },
  coffin: { h: .3, px: 0, pz: .12, lx: .02, lz: 1, tw: 0, hl: [.05, .18, .05], hr: [-.05, .18, .05], foot: 'fwd' },
  stall: { h: .6, px: -.12, pz: 0, lx: .5, lz: 0, tw: .1, hl: [.2, -.1, -.5], hr: [-.1, .1, .5] },
};
const GRABPT = { '': ['r', [.12, .11, .06]], U: ['l', [0, .16, -.42], { pitch: .25 }], D: ['r', [0, .16, .42], { pitch: -.25 }], L: ['l', [-.12, .11, -.05], { roll: -.35 }], R: ['l', [.12, .11, -.1], { yaw: .35 }], UL: ['l', [.12, .11, -.16], { pitch: .7, roll: .3 }], UR: ['lr', [0, .16, -.4], { pitch: 1.0 }], DL: ['r', [0, .16, .4], { pitch: -.5 }, 'kick'], DR: ['l', [0, .16, -.42], { pitch: .1 }, 'walk'] };

class Rig {
  constructor(models) { this.m = models; this.P = null; this.visUp = [0, 1, 0]; this.visF = [0, 0, -1]; this.rag = null; this.swA = 0; this.lift = 0; this.b = { pitch: 0, roll: 0, yaw: 0 }; this.pushPh = 0; this.gl = this.gr = 0; }
  update(s, dt, t) {
    if (s.state === 'bail') { this.ragdoll(s, dt); return; } this.rag = null;
    let name = 'ride', o = null; const g = s.grind;
    if (s.state === 'air') { name = s.flip ? (s.flip.spec === 'decap' ? 'decap' : 'flip') : s.grab ? (s.grab.spec || 'grab') : s.airT < .16 && s.ollied && !s.vert ? 'pop' : 'air'; }
    else if (g) name = g.spec === 'coffin' ? 'coffin' : g.stall ? 'stall' : 'grind'; else if (s.manual) name = 'manual'; if (s.charge > 0 && name !== 'coffin' && s.state !== 'air') name = 'crouch'; else if (s.land > .05 && s.state === 'ground') name = 'land';
    const T = POSES[name], k = name === 'pop' ? 26 : 15, mix = (a, b, r = k) => a === undefined ? b : Array.isArray(b) ? vdamp(a, b, r, dt) : damp(a, b, r, dt); const P = this.P = this.P || {};
    for (const q of ['h', 'px', 'pz', 'lx', 'lz', 'tw', 'hl', 'hr']) P[q] = mix(P[q], T[q]); this.lift = damp(this.lift, T.lift || 0, 14, dt); P.ft = mix(P.ft, T.ft || 0, 24); P.inv = mix(P.inv, T.inv || 0, 10);
    // grabs
    const gb = s.grab && !s.grab.spec && !s.grab.out ? GRABPT[s.grab.key] : null; this.gp = gb || this.gp; this.gl = damp(this.gl, gb && gb[0].includes('l') ? 1 : 0, 18, dt); this.gr = damp(this.gr, gb && gb[0].includes('r') ? 1 : 0, 18, dt);
    // board attitude
    const tw = gb && gb[2] || (g && g.look) || {}, man = s.manual ? (s.manual.nose ? -1 : 1) * (.3 + s.bal * .1) : 0; const B = this.b;
    B.pitch = damp(B.pitch, (tw.pitch || 0) + man + (name === 'pop' ? .55 : 0), name === 'pop' ? 30 : 16, dt); B.roll = damp(B.roll, (tw.roll || 0) - (s.state === 'ground' ? s.steer * .16 : 0), 16, dt); B.yaw = damp(B.yaw, gb ? tw.yaw || 0 : 0, 16, dt); this.gyaw = damp(this.gyaw || 0, g ? tw.yaw || 0 : 0, 12, dt);
    // root frame
    const fast = s.state === 'grind' ? 22 : 18; this.visUp = V.norm(vdamp(this.visUp, s.up, fast, dt)); let f = V.flat(s.fwd, this.visUp); f = V.len(f) > .1 ? V.norm(f) : s.fwd; this.swA = damp(this.swA, s.sw ? Math.PI : 0, s.revertT > 0 ? 12 : 30, dt);
    if (s.state === 'air' || V.dot(f, this.visF) < -.3) this.visF = f; else this.visF = V.norm(vdamp(this.visF, f, 30, dt)); f = V.norm(V.flat(this.visF, this.visUp)); f = V.rot(f, this.visUp, this.swA + this.gyaw);
    let up = this.visUp; if (g && !g.stall) up = V.rot(up, V.norm(s.vel), clamp(s.bal, -1, 1) * .42); else if (s.state === 'ground') up = V.rot(up, f, s.steer * .16 * (s.sw ? -1 : 1) * clamp(s.speed / 8, 0, 1));
    const r = V.norm(V.cross(f, up)), root = M4.basis(r, up, V.mul(f, -1), s.pos), W = p => M4.pt(root, p), Wd = p => M4.dir(root, p);
    const jit = s.flip && s.flip.spec === 'exorcism' ? .05 : 0, J = () => (Math.random() - .5) * jit;
    // board matrix
    const by = this.lift, piv = s.manual ? (s.manual.nose ? -.2 : .2) : 0; let bm = M4.mul(M4.tr(0, by, piv), M4.mul(M4.mul(M4.rotY(B.yaw), M4.rotX(B.pitch)), M4.mul(M4.rotZ(B.roll), M4.tr(0, 0, -piv)))); const feetM = bm;
    if (s.flip) { const q = s.flip.rot, e = sstep(0, .9, s.flip.t / s.flip.dur), n = s.flip.n; bm = M4.mul(M4.mul(M4.tr(0, by + .1 - .05 * Math.sin(e * Math.PI), 0), M4.mul(M4.rotY((q.yaw || 0) * TAU * e), M4.mul(M4.rotX((q.pitch || 0) * TAU * e), M4.rotZ((q.roll || 0) * TAU * e * n)))), M4.tr(0, -.1, 0)); }
    const breathe = Math.sin(t * 2.2) * .008; const pel = [P.px + J(), P.h + by * .9 + breathe, P.pz + J()], face = [.82, 0, -.57]; const lean = V.norm([P.lx, 1 - Math.abs(P.lz) * .96, P.lz]);
    const cy = P.tw, cf = V.rot(face, [0, 1, 0], cy), pl = [face[2], 0, -face[0]], cl = V.norm(V.flat([cf[2], 0, -cf[0]], lean)); let chest = V.mad(pel, lean, .425), head = V.mad(pel, lean, .555);
    const hipL = V.mad(pel, pl, .09), hipR = V.mad(pel, pl, -.09), shL = V.mad(chest, cl, .19), shR = V.mad(chest, cl, -.19);
    // feet
    let fl = M4.pt(feetM, [0, .19 + P.ft, -.21]), fr = M4.pt(feetM, [0, .19 + P.ft * .8, .23]); const wk = this.gp && this.gp[3];
    if (wk) { const w = Math.max(this.gl, this.gr); if (wk === 'kick') fl = V.lerp(fl, [.15, by - .3, -.35], w); else { fl = V.lerp(fl, [-.05, by + .02, -.62], w); fr = V.lerp(fr, [.0, by - .05, .6], w); } }
    if (T.foot === 'down') { this.fd = damp(this.fd || 0, 1, 12, dt); } else this.fd = damp(this.fd || 0, 0, 12, dt); if (this.fd > .01) { fl = V.lerp(fl, [.02, by - .02, -.05], this.fd); fr = V.lerp(fr, [0, by - .02, .05], this.fd); }
    this.ff = damp(this.ff || 0, T.foot === 'fwd' ? 1 : 0, 12, dt); if (this.ff > .01) { fl = V.lerp(fl, [.06, .26, -.68], this.ff); fr = V.lerp(fr, [-.06, .25, -.66], this.ff); }
    if (s.pushing && name === 'ride') { this.pushPh = (this.pushPh + dt * 1.75) % 1; const u = this.pushPh; if (u < .62) { const e = u / .62; const a = [.16, .085, lerp(-.12, .62, sstep(.2, .85, e))], w = sstep(0, .2, e) * sstep(1, .82, e); fr = V.lerp(fr, a, w); pel[1] -= .05 * w; } } else this.pushPh = 0;
    let hl = V.add(chest, P.hl), hr = V.add(chest, P.hr); if (this.gp) { const gp = M4.pt(feetM, this.gp[1]); if (this.gl > .01) hl = V.lerp(hl, gp, this.gl); if (this.gr > .01) hr = V.lerp(hr, gp, this.gr); } hl = [hl[0] + J(), hl[1] + J(), hl[2] + J()];
    const [knL, foL] = ik(hipL, fl, L1, L2, V.add(face, [0, .3, -.25])), [knR, foR] = ik(hipR, fr, L1, L2, V.add(face, [0, .3, .35])), [elL, haL] = ik(shL, hl, A1, A2, [-.4, -.5, -.3]), [elR, haR] = ik(shR, hr, A1, A2, [-.5, -.5, .4]);
    let hf = V.norm(V.lerp([.25, -.1, -1], face, name === 'coffin' ? 1 : .15)), hup = V.norm(V.lerp([0, 1, 0], lean, .5)); if (s.sw) hf = V.norm(V.lerp([.35, -.1, 1], face, .15)); if (g) hf = V.rot(hf, [0, 1, 0], -this.gyaw * .8);
    let headP = head; if (s.flip && s.flip.spec === 'decap') { const e = clamp(s.flip.t / s.flip.dur, 0, 1), w = sstep(.08, .25, e) * sstep(1, .82, e); headP = V.lerp(head, V.add(haR, [0, .16 + .25 * Math.sin(e * Math.PI), 0]), w); hf = V.rot(hf, [0, 1, 0], e * TAU * 2); } if (jit) hf = V.rot(hf, [0, 1, 0], s.flip.t / s.flip.dur * TAU * 2);
    const Jt = { pel, chest, head: headP, shL, shR, elL, elR, haL, haR, hipL, hipR, knL, knR, foL, foR };
    if (P.inv > .01) for (const q in Jt) { const v = V.sub(Jt[q], [0, .62, 0]); Jt[q] = V.add(V.rot(v, [0, 0, 1], Math.PI * P.inv), [0, .72, 0]); }
    if (T.foot === 'down' || this.fd > .05) { const hold = M4.mul(M4.tr(...V.add(Jt.haR, [0, .0, .02])), M4.mul(M4.rotX(Math.PI / 2), M4.tr(0, -.1, .0))); if (this.fd > .5) bm = hold; }
    this.J = {}; for (const q in Jt) this.J[q] = W(Jt[q]); this.F = { body: Wd(face), chest: Wd(cf), head: Wd(P.inv > .5 ? V.mul(hf, -1) : hf), headUp: Wd(P.inv > .5 ? [0, -1, 0] : hup), root: V.mul(up, 1), foot: Wd([1, 0, -.12]), footUp: Wd(M4.dir(feetM, [0, 1, 0])) }; this.boardM = M4.mul(root, bm); this.root = root;
  }
  ragdoll(s, dt) {
    const J = this.J; if (!J) return;
    if (!this.rag) {
      const v = s.vel, keys = Object.keys(J); this.rag = { keys, p: {}, o: {}, sticks: [], bp: [this.boardM[12], this.boardM[13], this.boardM[14]], bv: V.add(V.mul(v, .8), [(Math.random() - .5) * 4, 3 + Math.random() * 3, (Math.random() - .5) * 4]), br: M4.id(), bm: this.boardM.slice(), bw: V.norm([Math.random() - .5, Math.random() - .5, Math.random() - .5]), acc: 0 };
      const h = 1 / 120; for (const k of keys) { this.rag.p[k] = J[k]; const kick = [(Math.random() - .5) * 2.4, 1.2 + Math.random() * 1.6 + (k === 'head' ? -1.4 : 0), (Math.random() - .5) * 2.4]; const vv = V.add(V.mul(v, k[0] === 'f' || k[0] === 'k' ? .62 : 1), kick); this.rag.o[k] = V.mad(J[k], vv, -h); }
      const st = (a, b, l) => this.rag.sticks.push([a, b, l || V.dist(J[a], J[b])]);
      st('pel', 'chest', .425); st('chest', 'head', .15); st('pel', 'head', .55); st('shL', 'shR', .38); st('chest', 'shL', .19); st('chest', 'shR', .19); st('pel', 'shL', .465); st('pel', 'shR', .465); st('hipL', 'hipR', .18); st('pel', 'hipL', .09); st('pel', 'hipR', .09); st('chest', 'hipL', .435); st('chest', 'hipR', .435); st('shL', 'hipL', .43); st('shR', 'hipR', .43); st('head', 'shL', .24); st('head', 'shR', .24);
      for (const q of ['L', 'R']) { st('sh' + q, 'el' + q, A1); st('el' + q, 'ha' + q, A2); st('hip' + q, 'kn' + q, L1); st('kn' + q, 'fo' + q, L2); } this.hits = [];
    }
    const R = this.rag; R.acc += Math.min(dt, .05); const h = 1 / 120;
    while (R.acc >= h) { R.acc -= h;
      for (const k of R.keys) { const p = R.p[k], o = R.o[k], v = V.mul(V.sub(p, o), .999); let n = [p[0] + v[0], p[1] + v[1] - GRAV * h * h, p[2] + v[2]]; const l = V.len(V.sub(n, p)) || 1e-5, rad = k === 'head' ? .12 : k === 'pel' || k === 'chest' ? .11 : .06;
        const hit = s.w.ray([p[0], p[1] + .25, p[2]], [0, -1, 0], .25 + rad + Math.max(0, p[1] - n[1]), 1); let q = p;
        if (hit && n[1] < hit.p[1] + rad) { const imp = -v[1] / h; n = [n[0], hit.p[1] + rad, n[2]]; if (imp > 3 && this.hits.length < 14) this.hits.push({ p: hit.p, n: hit.n, v: imp }); const fr = .86; q = [n[0] - (n[0] - p[0]) * fr, n[1] - Math.max(0, imp * h * .25), n[2] - (n[2] - p[2]) * fr]; }
        const wh = l > .004 ? s.w.ray(p, V.mul(V.sub(n, p), 1 / l), l + .08, 2) : null; if (wh) { const d = V.dot(V.sub(n, p), wh.g); n = V.mad(n, wh.g, -d * 1.4); }
        n[0] = clamp(n[0], -35.7, 35.7); n[2] = clamp(n[2], -25.7, 25.7); R.o[k] = q; R.p[k] = n; }
      for (let it = 0; it < 5; it++) for (const [a, b, l] of R.sticks) { const A = R.p[a], B = R.p[b], d = V.sub(B, A), c = V.len(d) || 1e-4, f = (c - l) / c * .5; R.p[a] = V.mad(A, d, f); R.p[b] = V.mad(B, d, -f); }
      R.bv[1] -= GRAV * h; R.bp = V.mad(R.bp, R.bv, h); const gh = s.w.ray([R.bp[0], R.bp[1] + .3, R.bp[2]], [0, -1, 0], .36, 1); if (gh) { R.bp[1] = gh.p[1] + .05; if (R.bv[1] < 0) R.bv[1] *= -.35; R.bv[0] *= .985; R.bv[2] *= .985; R.spin = (R.spin || 0) * .97; } R.bp[0] = clamp(R.bp[0], -35.5, 35.5); R.bp[2] = clamp(R.bp[2], -25.5, 25.5); R.ang = (R.ang || 0) + (R.spin === undefined ? (R.spin = 11) : R.spin) * h;
    }
    this.J = { ...R.p }; const J2 = this.J, up = V.norm(V.sub(J2.chest, J2.pel)), left = V.norm(V.flat(V.sub(J2.shL, J2.shR), up)), fr = V.cross(left, up); this.F.body = this.F.chest = this.F.head = fr; this.F.headUp = V.norm(V.sub(J2.head, J2.chest)); this.F.foot = fr; this.F.footUp = up;
    const m = R.bm.slice(); m[12] = m[13] = m[14] = 0; const rx = V.rot([1, 0, 0], R.bw, R.ang), ry = V.rot([0, 1, 0], R.bw, R.ang), rz = V.rot([0, 0, 1], R.bw, R.ang); this.boardM = M4.mul(M4.basis(rx, ry, rz, R.bp), m); s.pos = J2.pel; this.visUp = [0, 1, 0];
  }
  draws(out, rim) {
    const J = this.J, F = this.F, m = this.m; if (!J) return; const a = (k, mat) => out.push({ m: m[k], mat, rim });
    const tu = V.norm(V.sub(J.chest, J.pel)), tl = V.norm(V.flat(V.sub(J.shL, J.shR), tu)), tf = V.cross(tl, tu);
    a('torso', M4.basis(tl, tu, tf, J.pel)); { const z = V.norm(V.flat(F.body, tu)); a('hips', M4.basis(V.cross(tu, z), tu, z, V.mad(J.pel, tu, -.01))); }
    { const y = F.headUp, z = V.norm(V.flat(F.head, y)); a('head', M4.basis(V.cross(y, z), y, z, V.mad(J.head, y, -.01))); }
    for (const q of ['L', 'R']) { a('thigh', seg(J['hip' + q], J['kn' + q], F.body)); a('shin', seg(J['kn' + q], J['fo' + q], F.body)); a('uarm', seg(J['sh' + q], J['el' + q], tf)); const fm = seg(J['el' + q], J['ha' + q], tf); a('farm', fm.slice()); fm[12] = J['ha' + q][0]; fm[13] = J['ha' + q][1]; fm[14] = J['ha' + q][2]; const hm = fm.slice(); if (q === 'R') { hm[0] *= -1; hm[1] *= -1; hm[2] *= -1; hm[8] *= -1; hm[9] *= -1; hm[10] *= -1; } a('hand', hm);
      const shin = V.norm(V.sub(J['kn' + q], J['fo' + q])), fy = this.rag ? shin : V.norm(V.lerp(F.footUp, shin, .12)); let fz = V.flat(F.foot, fy); fz = V.len(fz) > .05 ? V.norm(fz) : V.norm(V.flat([0, .1, 1], fy)); a('shoe', M4.basis(V.cross(fy, fz), fy, fz, V.mad(J['fo' + q], fy, -.02))); }
    a('board', this.boardM);
  }
}

// ---------- THE BUTCHER ----------
class Butcher {
  constructor(world) { this.w = world; this.on = false; this.pos = [0, 0, -30]; this.yaw = 0; this.t = 0; this.wait = 0; this.speed = 0; this.near = 99; }
  spawn(sk, camF) { let best = null, bs = -1e9; for (let i = 0; i < 24; i++) { const x = (Math.random() - .5) * 54, z = -17 + Math.random() * 32, d = Math.hypot(x - sk.pos[0], z - sk.pos[2]); if (d < 15) continue; const inB = Math.abs(x - BOWL.c[0]) < 9 && Math.abs(z - BOWL.c[1]) < 7; const v = V.norm([x - sk.pos[0], 0, z - sk.pos[2]]), s = V.dot(v, camF) * 9 - Math.abs(d - 19) - (inB ? 99 : 0); if (s > bs) { bs = s; best = [x, 0, z]; } } if (best) { this.pos = best; this.on = true; this.t = 0; this.passed = false; } }
  update(dt, sk, time, frac) { // frac: 0 start .. 1 end of round
    if (!this.on) { this.wait -= dt; return null; } this.t += dt; const d = [sk.pos[0] - this.pos[0], 0, sk.pos[2] - this.pos[2]], l = V.len(d); this.near = Math.hypot(l, (sk.pos[1] - this.pos[1]) * .7);
    const want = Math.atan2(d[0], d[2]); let da = want - this.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); this.yaw += clamp(da, -2.4 * dt, 2.4 * dt); const v = lerp(2.4, 4.7, frac) * sstep(.2, 1.4, this.t) * (l < .9 ? .1 : 1); this.speed = v;
    let nx = this.pos[0] + Math.sin(this.yaw) * v * dt, nz = this.pos[2] + Math.cos(this.yaw) * v * dt; nx = clamp(nx, -30, 30); nz = clamp(nz, -20.2, 24.5); const g = this.w.ground(nx, nz, Math.max(this.pos[1], 0) + 1.8); const y = g ? g.p[1] : 0; this.pos = [nx, damp(this.pos[1], y, 9, dt), nz];
    const dy = sk.pos[1] - this.pos[1]; if (sk.state !== 'bail') { if (l < 1.15 && dy < 1.7 && dy > -1 && this.t > 1) return 'hit'; if (l < 1.5 && dy >= 1.7 && dy < 5 && !this.passed) { this.passed = true; return 'over'; } if (l < 2.5 && l > 1.15 && dy < 1.8 && sk.speedNow > 7 && !this.passed && this.t > 1) { this.passed = true; this.closeT = .22; } } if (l > 6) this.passed = false; if (this.closeT > 0) { this.closeT -= dt; if (this.closeT <= 0) return 'close'; } return null;
  }
  draws(out, m, time, rim) {
    if (!this.on) return; const tw = Math.sin(time * 31) * .02, ph = time * (2 + this.speed * 1.5), sw = Math.sin(ph) * .5, r = M4.mul(M4.trs([this.pos[0], this.pos[1] + 1.0 + Math.abs(Math.cos(ph)) * .05, this.pos[2]], this.yaw), M4.mul(M4.rotX(.16 + Math.sin(ph * 2) * .03), M4.rotZ(sw * .16)));
    const a = (k, mat) => out.push({ m: m[k], mat: M4.mul(r, mat), rim }); a('bBody', M4.id()); a('bHead', M4.mul(M4.tr(0, 1.17, .12), M4.mul(M4.rotZ(Math.sin(time * 1.3) * .12 + (Math.sin(time * 2.9) > .93 ? .4 : 0)), M4.rotY(tw * 4)))); a('bLeg', M4.mul(M4.tr(.17, .02, 0), M4.rotX(-sw * .8 - .16))); a('bLeg', M4.mul(M4.tr(-.17, .02, 0), M4.rotX(sw * .8 - .16)));
    const up = -.12 - .2 * Math.sin(time * 1.9); a('bArm', M4.mul(M4.tr(-.46, .95, 0), M4.mul(M4.rotX(up), M4.rotY(.42)))); a('bArm', M4.mul(M4.tr(.46, .95, 0), M4.mul(M4.rotX(up - .12), M4.rotY(-.5)))); a('saw', M4.mul(M4.tr(-.12 + tw, .56 - up * .45, .56), M4.mul(M4.rotY(.42 + tw), M4.rotX(up * .8 - .12 + tw))));
  }
}
