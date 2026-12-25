/* Sparkle department. Petals, rings, ribbons and numbers, all cheap, all recycled. */
(function () {
    'use strict';
    const WL = window.WL, {V, TAU, SPR} = WL, FX = WL.FX = {}, MAX = 5200, NUMS = 90, sin = Math.sin, cos = Math.cos;
    /* px py pz | vx vy vz | age life | s0 s1 | r g b a | turn spin | tile add stretch | grav drag flutter | ease */
    const F = 24, P = new Float32Array(MAX * F); let n = 0, ink = null, decal = null, warn = null, silk = null, over = null, rate = 1, lit = 1;
    const marks = [], nums = [], trails = new Set();
    FX.init = () => { const R = WL.R; ink = R.scatter(new Float32Array((MAX + 1400) * 16), 4, null, 0); over = R.scatter(new Float32Array(700 * 16), 4, null, 0); decal = R.scatter(new Float32Array(700 * 16), 4, null, 0); warn = R.scatter(new Float32Array(260 * 16), 4, null, 0); silk = R.silkInk(30000); };
    /* k: how much things may glow. Full at night; by day light on light is just white, so colours stay colours */
    FX.join = (scene, k) => { lit = k === undefined ? 1 : k; scene.sprites = ink; scene.decals = decal; scene.warnings = warn; scene.silk = silk; scene.over = over; };
    FX.setRate = r => { rate = r; };
    FX.clear = () => { n = 0; marks.length = 0; nums.length = 0; trails.clear(); };
    FX.count = () => n;

    /* One bit of glitter. c: [r,g,b]. o: {rot, spin, grav, drag, flutter, stretch, ease} */
    FX.p = (tile, x, y, z, vx, vy, vz, life, s0, s1, c, a, add, o) => {
        if (n >= MAX) return; const i = n++ * F; P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = vx; P[i + 4] = vy; P[i + 5] = vz; P[i + 6] = 0; P[i + 7] = life; P[i + 8] = s0; P[i + 9] = s1; P[i + 10] = c[0]; P[i + 11] = c[1]; P[i + 12] = c[2]; P[i + 13] = a; P[i + 16] = tile; P[i + 17] = add;
        if (o) { P[i + 14] = o.rot === undefined ? Math.random() * TAU : o.rot; P[i + 15] = o.spin || 0; P[i + 18] = o.stretch || 0; P[i + 19] = o.grav || 0; P[i + 20] = o.drag || 0; P[i + 21] = o.flutter || 0; P[i + 22] = o.ease || 0; } else { P[i + 14] = Math.random() * TAU; P[i + 15] = 0; P[i + 18] = 0; P[i + 19] = 0; P[i + 20] = 0; P[i + 21] = 0; P[i + 22] = 0; }
    };
    /* How many of something to throw, given what this computer can stand. */
    const many = FX.many = k => { const v = k * rate * (n > MAX * 0.7 ? 0.35 : 1), f = Math.floor(v); return f + (Math.random() < v - f ? 1 : 0); };
    const R = (a, b) => a + Math.random() * (b - a), col = c => typeof c === 'string' ? WL.rgb(c) : c, any = l => col(l[Math.floor(Math.random() * l.length)]);

    /* ---------------------------------------------------------------- recipes */
    FX.burst = (x, y, z, k, o) => { o = o || {}; for (let i = many(k); i > 0; i--) { const a = R(0, TAU), e = R(-0.35, 1), s = R(0.35, 1) * (o.speed || 3.4), h = Math.sqrt(Math.max(0, 1 - e * e)); FX.p(SPR[o.spr ? (Array.isArray(o.spr) ? WL.pick(o.spr) : o.spr) : 'twinkle'], x, y, z, cos(a) * h * s, e * s * (o.up || 1), sin(a) * h * s, R(0.5, 1) * (o.life || 0.7), (o.size || 0.3) * R(0.6, 1.2), (o.end === undefined ? 0 : o.end) * (o.size || 0.3), o.cols ? any(o.cols) : col(o.col || '#ffffff'), o.a || 1, o.add === undefined ? 0.35 : o.add, {spin: R(-6, 6), grav: o.grav === undefined ? 2.4 : o.grav, drag: o.drag === undefined ? 2.2 : o.drag, flutter: o.flutter || 0}); } };
    FX.flash = (x, y, z, s, c, life) => FX.p(SPR.glow, x, y, z, 0, 0, 0, life || 0.28, s, s * 1.5, col(c), 0.7, 0.8, {rot: 0, ease: 1});
    FX.halo = (x, y, z, s0, s1, c, life, a) => FX.p(SPR.softring, x, y, z, 0, 0, 0, life || 0.4, s0, s1, col(c), a || 0.8, 0.5, {rot: 0, ease: 1});
    FX.puff = (x, y, z, k, c, s) => { for (let i = many(k); i > 0; i--) { const a = R(0, TAU), v = R(0.4, 1.7); FX.p(SPR.puff, x + cos(a) * 0.12, y + R(-0.1, 0.25), z + sin(a) * 0.12, cos(a) * v, R(0.3, 1.5), sin(a) * v, R(0.35, 0.65), (s || 0.42) * R(0.6, 1), (s || 0.42) * R(1.1, 1.5), any(Array.isArray(c) ? c : [c]), 0.92, 0, {spin: R(-2, 2), drag: 3.4, grav: -0.6, ease: 2}); } };
    /* a Fuss calming down: a soft pop, and whatever it was made of */
    FX.soothe = (x, y, z, s, cols, spr) => { FX.puff(x, y, z, 4 * s, [cols[1] || '#ffffff', '#ffffff'], 0.5 * s); FX.burst(x, y, z, 5 * s, {spr: spr || ['star', 'heart', 'petal'], cols, size: 0.26, speed: 3.6, life: 0.75, add: 0.15, flutter: 5}); };
    FX.sparkle = (x, y, z, r, k, cols, o) => { o = o || {}; for (let i = many(k); i > 0; i--) { const a = R(0, TAU), q = Math.sqrt(Math.random()) * r; FX.p(SPR[o.spr || 'twinkle'], x + cos(a) * q, y + R(0, o.h || 1), z + sin(a) * q, 0, R(0.2, 1) * (o.rise === undefined ? 0.8 : o.rise), 0, R(0.4, 1) * (o.life || 0.9), 0, (o.size || 0.28) * R(0.6, 1.2), any(cols), 1, o.add === undefined ? 0.45 : o.add, {spin: R(-2, 2), ease: 3}); } };
    /* a ring that grows on the ground */
    FX.ring = (x, z, r0, r1, life, c, o) => { if (marks.length < 160) marks.push({x, z, r0, r1, t: 0, life, c: col(c), a: (o && o.a) || 0.62, tile: o && o.tile, w: (o && o.w) || 0.14, spin: (o && o.spin) || 0, rot: (o && o.rot) || 0, y: (o && o.y) || 0.045, add: o && o.add !== undefined ? o.add : 0.55}); };
    /* ---------------------------------------------------------------- things redrawn every frame by whoever owns them */
    const mark = (B, cap, x, y, z, rot, rx, rz, kind, tile, c, a, fill, inner, add) => { if (B.n >= cap) return; const d = B.data, i = B.n++ * 16; d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = rot; d[i + 4] = rx; d[i + 5] = rz; d[i + 6] = kind; d[i + 7] = tile; d[i + 8] = c[0]; d[i + 9] = c[1]; d[i + 10] = c[2]; d[i + 11] = a; d[i + 12] = fill; d[i + 13] = inner; d[i + 14] = add * lit; d[i + 15] = 0; };
    FX.shadow = (x, y, z, r, a) => mark(decal, 690, x, y + 0.02, z, 0, r, r, 1, 0, [0.24, 0.14, 0.34], a === undefined ? 0.34 : a, 1, 0, 0);
    FX.glow = (x, z, r, c, a, y) => mark(decal, 690, x, (y || 0) + 0.03, z, 0, r, r, 1, 0, c, a, 1, 0, 0.85);
    FX.circle = (x, z, r, rot, tile, c, a, fill, y) => mark(decal, 690, x, (y || 0) + 0.04, z, rot, r, r, 0, tile, c, a, fill === undefined ? 1 : fill, 0, 0.55);
    FX.disc = (x, z, r, c, a, inner) => mark(decal, 690, x, 0.035, z, 0, r, r, 5, 0, c, a, 0, inner || 0, 0.6);
    /* a slice of a circle, nothing to be afraid of. half: how wide, each side. fade: 1 dies away towards the rim, 0 has an edge to it */
    FX.sector = (x, z, rot, r, half, c, a, fade, add) => mark(decal, 690, x, 0.033, z, rot, r, r, 6, 0, c, a, fade || 0, half, add === undefined ? 0.4 : add);
    /* Warnings. Always the same angry berry, always on top: if it looks like this, don't stand in it. t: 0..1 until it happens */
    const BERRY = [0.9, 0.12, 0.42]; FX.BERRY = BERRY;
    FX.warnDisc = (x, z, r, t, inner, a) => mark(warn, 255, x, 0.06, z, 0, r, r, 2, 0, BERRY, a || 1, t, inner ? inner / r : 0, 0);
    FX.warnLane = (x, z, rot, w, L, t) => mark(warn, 255, x + sin(rot) * L / 2, 0.06, z + cos(rot) * L / 2, rot, w / 2, L / 2, 3, 0, BERRY, 1, t, 0, 0);
    /* and somewhere you can. Goes over the top of a warning, so mind the order */
    FX.safe = (x, z, r, c, a) => { mark(warn, 255, x, 0.07, z, 0, r, r, 6, 0, c, a, 0, 9, 0); mark(warn, 255, x, 0.075, z, 0, r, r, 5, 0, [1, 1, 1], a, 0, 0.86, 0); };
    FX.warnCone = (x, z, rot, r, half, t) => mark(warn, 255, x, 0.06, z, rot, r, r, 4, 0, BERRY, 1, t, half, 0);
    FX.sprite = (tile, x, y, z, s, rot, c, a, add, stretch, vx, vy, vz, flutter) => { const d = ink.data; if (ink.n >= MAX + 1390) return; const i = ink.n++ * 16; d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = s; d[i + 4] = c[0]; d[i + 5] = c[1]; d[i + 6] = c[2]; d[i + 7] = a; d[i + 8] = rot; d[i + 9] = tile; d[i + 10] = add * lit; d[i + 11] = stretch || 0; d[i + 12] = vx || 0; d[i + 13] = vy || 0; d[i + 14] = vz || 0; d[i + 15] = flutter || 0; };
    /* sits over everything: name tags, exclamation marks */
    FX.over = (tile, x, y, z, s, c, a, ox, oy, rot) => { const d = over.data; if (over.n >= 690) return; const i = over.n++ * 16; d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = s; d[i + 4] = c[0]; d[i + 5] = c[1]; d[i + 6] = c[2]; d[i + 7] = a; d[i + 8] = rot || 0; d[i + 9] = tile; d[i + 10] = 0; d[i + 11] = -1; d[i + 12] = ox || 0; d[i + 13] = oy || 0; d[i + 14] = 0; d[i + 15] = 0; };

    /* ---------------------------------------------------------------- silk. pts: [[x,y,z], ...]; w: t => half width; side: [x,y,z] | (i, dir) => | 'eye' to always face us; pattern 0 satin 1 light 2 rainbow */
    const vtx = (p, nn, c, a, u, v, pat, add) => { const d = silk.data, i = silk.n++ * 14; d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = nn[0]; d[i + 4] = nn[1]; d[i + 5] = nn[2]; d[i + 6] = c[0]; d[i + 7] = c[1]; d[i + 8] = c[2]; d[i + 9] = a; d[i + 10] = u; d[i + 11] = v; d[i + 12] = pat; d[i + 13] = add * lit; };
    FX.ribbon = (pts, w, side, c, a, pat, add) => {
        const m = pts.length; if (m < 2 || silk.n + m * 6 > silk.max) return; let L0 = null, R0 = null, N0 = null, A0 = 0;
        for (let i = 0; i < m; i++) { const p = pts[i], q = pts[Math.min(m - 1, i + 1)], o = pts[Math.max(0, i - 1)], d = V.norm([q[0] - o[0], q[1] - o[1], q[2] - o[2]]), t = i / (m - 1); let s = side === 'eye' ? V.cross(d, V.sub(FX.eye, p)) : typeof side === 'function' ? side(i, d) : side; const k = V.dot(s, d); s = V.norm([s[0] - d[0] * k, s[1] - d[1] * k, s[2] - d[2] * k]); const h = w(t), l = [p[0] - s[0] * h, p[1] - s[1] * h, p[2] - s[2] * h], r = [p[0] + s[0] * h, p[1] + s[1] * h, p[2] + s[2] * h], nn = V.cross(d, s), al = typeof a === 'function' ? a(t) : a; if (L0) { const u0 = (i - 1) / (m - 1); vtx(L0, N0, c, A0, u0, 0, pat, add); vtx(R0, N0, c, A0, u0, 1, pat, add); vtx(r, nn, c, al, t, 1, pat, add); vtx(L0, N0, c, A0, u0, 0, pat, add); vtx(r, nn, c, al, t, 1, pat, add); vtx(l, nn, c, al, t, 0, pat, add); } L0 = l; R0 = r; N0 = nn; A0 = al; }
    };
    /* Something that remembers where it has been. */
    class Trail { constructor(o) { Object.assign(this, {pts: [], life: 0.35, w: 0.1, c: [1, 1, 1], pat: 1, add: 0.8, a: 0.9, on: true, up: [0, 1, 0]}, o); trails.add(this); } add2(p) { this.pts.push([p[0], p[1], p[2], 0]); if (this.pts.length > 40) this.pts.shift(); } drop() { this.on = false; } }
    FX.trail = o => new Trail(o);

    /* ---------------------------------------------------------------- numbers */
    FX.number = (x, y, z, v, c, big) => { if (nums.length >= NUMS) nums.shift(); nums.push({x: x + R(-0.25, 0.25), y, z, s: String(Math.max(1, Math.round(v))), c, t: 0, big: big ? 1 : 0, dx: R(-0.4, 0.4)}); };

    /* ---------------------------------------------------------------- once a frame: age everything, then write it all out */
    FX.begin = () => { ink.n = 0; decal.n = 0; warn.n = 0; silk.n = 0; over.n = 0; };
    FX.eye = [0, 10, 10]; FX.end = (dt, cam) => {
        if (cam) FX.eye = cam.eye; let w = 0; const d = ink.data; let k = ink.n;
        for (let i = 0; i < n; i++) {
            const a = i * F, age = P[a + 6] + dt, life = P[a + 7]; if (age >= life) continue; const b = w++ * F; if (b !== a) for (let j = 0; j < F; j++) P[b + j] = P[a + j]; P[b + 6] = age;
            const drag = P[b + 20]; if (drag) { const q = Math.exp(-drag * dt); P[b + 3] *= q; P[b + 4] *= q; P[b + 5] *= q; } P[b + 4] -= P[b + 19] * dt; const fl = P[b + 21]; if (fl) { P[b + 3] += sin(age * fl + a) * dt * 2.2; P[b + 5] += cos(age * fl * 0.8 + a) * dt * 1.6; } P[b] += P[b + 3] * dt; P[b + 1] += P[b + 4] * dt; P[b + 2] += P[b + 5] * dt; if (P[b + 1] < 0.03) { P[b + 1] = 0.03; P[b + 4] *= -0.25; P[b + 3] *= 0.8; P[b + 5] *= 0.8; } P[b + 14] += P[b + 15] * dt;
            const t = age / life, e = P[b + 22]; let s, al = P[b + 13]; if (e === 1) { s = P[b + 8] + (P[b + 9] - P[b + 8]) * (1 - (1 - t) * (1 - t)); al *= 1 - t; } else if (e === 2) { s = P[b + 8] + (P[b + 9] - P[b + 8]) * Math.sqrt(t); al *= t < 0.45 ? 1 : 1 - (t - 0.45) / 0.55; } else if (e === 3) { s = P[b + 9] * sin(Math.PI * t); } else { s = P[b + 8] + (P[b + 9] - P[b + 8]) * t; al *= t > 0.7 ? (1 - t) / 0.3 : 1; }
            if (k < MAX + 1390) { const o = k++ * 16; d[o] = P[b]; d[o + 1] = P[b + 1]; d[o + 2] = P[b + 2]; d[o + 3] = s; d[o + 4] = P[b + 10]; d[o + 5] = P[b + 11]; d[o + 6] = P[b + 12]; d[o + 7] = al; d[o + 8] = P[b + 14]; d[o + 9] = P[b + 16]; d[o + 10] = P[b + 17] * lit; d[o + 11] = P[b + 18]; d[o + 12] = P[b + 3]; d[o + 13] = P[b + 4]; d[o + 14] = P[b + 5]; d[o + 15] = fl ? age * fl * 0.9 + a : 0; }
        }
        n = w; ink.n = k;
        for (let i = marks.length - 1; i >= 0; i--) { const m = marks[i]; m.t += dt; if (m.t >= m.life) { marks.splice(i, 1); continue; } const t = m.t / m.life, r = m.r0 + (m.r1 - m.r0) * (1 - (1 - t) * (1 - t)), a = m.a * (t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88); if (m.tile !== undefined) mark(decal, 690, m.x, m.y, m.z, m.rot + m.spin * m.t, r, r, 0, m.tile, m.c, a, 1, 0, m.add); else mark(decal, 690, m.x, m.y, m.z, 0, r, r, 5, 0, m.c, a, 0, Math.max(0, 1 - m.w * 2.4 - 0.2 * t), m.add); }
        trails.forEach(t => { t.pts.forEach(p => { p[3] += dt; }); while (t.pts.length && t.pts[0][3] > t.life) t.pts.shift(); if (t.pts.length > 1) FX.ribbon(t.pts, u => t.w * (0.15 + 0.85 * u), t.up, t.c, u => t.a * u, t.pat, t.add); if (!t.on && t.pts.length < 2) trails.delete(t); });
        for (let i = nums.length - 1; i >= 0; i--) { const q = nums[i]; q.t += dt; const life = q.big ? 0.95 : 0.7; if (q.t > life) { nums.splice(i, 1); continue; } const t = q.t / life, sz = (q.big ? 0.34 : 0.2) * (t < 0.16 ? WL.ease.back(t / 0.16) : 1), a = t > 0.65 ? (1 - t) / 0.35 : 1, y = q.y + (1 - (1 - t) * (1 - t)) * 0.95, L = q.s.length; for (let j = 0; j < L; j++) FX.over(SPR[q.s[j]], q.x + q.dx * t, y, q.z, sz, q.c, a, (j - (L - 1) / 2) * 0.98, 0); }
    };
})();
