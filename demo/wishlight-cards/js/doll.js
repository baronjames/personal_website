/* The dolls: Miri, and every card spirit, are the same clever puppet in different clothes.
 * Seventeen proper joints, plus as many springy ones as the hair, skirts and ribbons ask for. */
(function () {
    'use strict';
    const WL = window.WL, {V, Q, TAU} = WL, Doll = WL.Doll = {};
    const B = Doll.B = {hips: 0, spine: 1, chest: 2, neck: 3, head: 4, armL: 5, foreL: 6, handL: 7, armR: 8, foreR: 9, handR: 10, legL: 11, shinL: 12, footL: 13, legR: 14, shinR: 15, footR: 16, back: 17};
    /* Where the joints are when she stands like a paper doll. She is a metre and a half tall, and a third of that is head. */
    const A = Math.PI * 40 / 180, AD = [Math.cos(A), -Math.sin(A), 0], SH = [0.094, 0.918, -0.004], UP = 0.15, LO = 0.145;
    const EL = V.mad(SH, AD, UP), WR = V.mad(EL, AD, LO), flip = p => [-p[0], p[1], p[2]];
    const BIND = Doll.BIND = [[0, 0.6, 0], [0, 0.69, 0], [0, 0.79, 0], [0, 0.95, -0.006], [0, 1.03, -0.004], SH, EL, WR, flip(SH), flip(EL), flip(WR), [0.055, 0.585, 0], [0.059, 0.33, 0.004], [0.06, 0.075, 0], [-0.055, 0.585, 0], [-0.059, 0.33, 0.004], [-0.06, 0.075, 0], [0, 0.86, -0.07]];
    const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15, 2], CORE = Doll.CORE = BIND.length, MAX = Doll.MAX = 128;
    Doll.ARM = {SH, EL, WR, AD, UP, LO}; Doll.EYE = 1.206;

    /* ---------------------------------------------------------------- the frame everything hangs off */
    class Rig {
        constructor() { this.bind = BIND.map(p => p.slice()); this.chains = []; }
        /* A springy string of joints. pts: joint positions, the last one being the tip. */
        chain(parent, pts, o) {
            /* a very busy outfit can run out of joints. The last few things sewn on simply hang still. (Four are kept back for wings) */
            if (this.bind.length + pts.length - 1 > MAX - 4) return {parent, ids: pts.slice(1).map(() => parent), pts, w: () => [parent, 1]};
            const ids = []; for (let i = 0; i < pts.length - 1; i++) { ids.push(this.bind.length); this.bind.push(pts[i].slice()); }
            const seg = pts.slice(1).map((p, i) => V.sub(p, pts[i])), len = seg.map(V.len), c = Object.assign({stiff: 1, drag: 0.35, grav: 0.4, rad: 0.02, hit: null, wind: 0.5}, o, {parent, ids, pts, len, dir: seg.map((s, i) => V.mul(s, 1 / (len[i] || 1))), cur: null, old: null});
            this.chains.push(c); const n = ids.length;
            /* weights for a point t of the way along: root end sticks to the parent */
            c.w = (t, root) => { const x = t * n - 0.5; if (x <= -0.5 + (root || 0)) return [parent, 1]; if (x < 0) { const k = WL.sat((x + 0.5) * 2); return [parent, 1 - k, ids[0], k]; } const i = Math.min(n - 1, Math.floor(x)), f = x - i; return i >= n - 1 ? [ids[n - 1], 1] : [ids[i], 1 - f, ids[i + 1], f]; };
            return c;
        }
        get n() { return this.bind.length; }
    }
    Doll.Rig = Rig;

    /* ---------------------------------------------------------------- weights for the flesh and the clothes that hug it */
    const W = Doll.W = {
        torso: p => { const y = p[1], c = WL.smooth(0.73, 0.83, y), s = WL.smooth(0.63, 0.71, y) * (1 - c); return [B.chest, c, B.spine, s, B.hips, 1 - c - s]; },
        neck: p => { const n = WL.smooth(0.925, 0.96, p[1]), h = WL.smooth(1.0, 1.04, p[1]); return [B.chest, 1 - n, B.neck, n * (1 - h), B.head, n * h]; },
        /* s: distance down the arm from the shoulder */
        arm: side => { const a = side > 0 ? B.armL : B.armR, f = a + 1, h = a + 2; return s => { const c = 1 - WL.smooth(-0.035, 0.03, s), e = WL.smooth(UP - 0.03, UP + 0.03, s), w = WL.smooth(UP + LO - 0.012, UP + LO + 0.012, s); return [B.chest, c, a, (1 - c) * (1 - e), f, e * (1 - w), h, w]; }; },
        leg: side => { const a = side > 0 ? B.legL : B.legR; return p => { const y = p[1], h = WL.smooth(0.53, 0.61, y), k = 1 - WL.smooth(0.295, 0.365, y), f = 1 - WL.smooth(0.06, 0.095, y); return [B.hips, h, a, (1 - h) * (1 - k), a + 1, k * (1 - f), a + 2, k * f]; }; }
    };
    const armS = Doll.armS = p => { const x = Math.abs(p[0]) - SH[0], y = p[1] - SH[1]; return x * AD[0] + y * AD[1]; };
    Doll.armW = side => { const w = W.arm(side); return p => w(armS(p)); };
    /* A frame for sewing sleeves: y runs from shoulder to wrist, x is up and out, z forwards. Her left; mirror for the right. */
    Doll.armFrame = new Float32Array([-AD[1], AD[0], 0, 0, AD[0], AD[1], 0, 0, 0, 0, 1, 0, SH[0], SH[1], SH[2], 1]);

    /* ---------------------------------------------------------------- her shape */
    const HEAD = [[0, 0.01, 0.118, 0.098], [0.025, 0.046, 0.143, 0.062], [0.07, 0.084, 0.159, 0.02], [0.14, 0.123, 0.171, -0.04], [0.23, 0.162, 0.181, -0.095], [0.33, 0.19, 0.188, -0.138], [0.45, 0.207, 0.194, -0.168], [0.58, 0.212, 0.195, -0.185], [0.7, 0.204, 0.187, -0.187], [0.8, 0.183, 0.167, -0.172], [0.89, 0.146, 0.131, -0.14], [0.96, 0.09, 0.078, -0.09], [1, 0.001, 0.002, -0.002]];
    const CHIN = 1.036, TALL = 0.462; Doll.CHIN = CHIN;
    const headAt = Doll.headAt = (a, t) => { const w = WL.table(HEAD, t, 1), f = WL.table(HEAD, t, 2), b = WL.table(HEAD, t, 3), c = (f + b) * 0.42, s = Math.sin(a), k = Math.cos(a), P2 = v => Math.sign(v) * Math.pow(Math.abs(v), 0.86); return [w * P2(s), CHIN + TALL * t, c + (k > 0 ? (f - c) * P2(k) : (c - b) * k)]; };
    const TORSO = Doll.TORSO = [[0.545, 0.086, 0.074], [0.575, 0.1, 0.084], [0.61, 0.104, 0.086], [0.655, 0.094, 0.077], [0.7, 0.08, 0.065], [0.75, 0.081, 0.065], [0.81, 0.092, 0.075], [0.86, 0.097, 0.077], [0.9, 0.092, 0.066], [0.93, 0.072, 0.054], [0.95, 0.046, 0.042], [0.965, 0.036, 0.036]];
    const LEG = Doll.LEG = [[0.05, 0.03], [0.09, 0.032], [0.15, 0.037], [0.215, 0.0465], [0.27, 0.045], [0.33, 0.043], [0.4, 0.049], [0.48, 0.057], [0.55, 0.061], [0.6, 0.058]];
    Doll.legX = y => 0.055 + 0.005 * WL.sat((0.585 - y) / 0.5); Doll.legR = y => WL.table(LEG, y);
    /* The outside of her left leg, and off further out. It is not a round pole: there is a calf, and socks that forget about it sink in */
    Doll.legAt = (a, y, off) => { const r = WL.table(LEG, y) + (off || 0); return [Doll.legX(y) + Math.sin(a) * r, y, Math.cos(a) * r * 1.03 - 0.006 * Math.sin(Math.PI * WL.sat((0.33 - y) / 0.26)) + 0.002]; };
    Doll.body = function (m, o) {
        o = o || {}; const skin = WL.rgb(o.skin || '#ffe4d6'), rosy = WL.mix(skin, '#ff9d98', 0.32);
        // head
        m.set({col: skin, kind: 'skin', tex: 2, bone: B.head, ao: 1, line: 0.9});
        const v0 = m.count, i0 = m.I.length, nu = 36, nv = 26, w = nu + 1;
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
            const a = (i / nu - 0.5) * TAU, t = Math.pow(j / nv, 0.9), p = headAt(a, t); if (p[2] > 0) { const cx = Math.abs(p[0]) - 0.112, cy = p[1] - 1.128; p[2] += 0.006 * Math.exp(-(cx * cx + cy * cy) / 0.0022); const nx = p[0], ny = p[1] - (Doll.EYE - 0.05); p[2] += 0.0095 * Math.exp(-(nx * nx / 0.00011 + ny * ny / 0.00016)); }
            const front = WL.smooth(-0.01, 0.05, p[2]); m.pen.tex = 2; m.pen.ao = p[1] < 1.075 && p[2] < 0.12 ? 0.8 : 1; m.v(p[0], p[1], p[2], WL.lerp(p[0] < 0 ? -1 : 2, 0.5 + p[0] / 0.4, front), (Doll.EYE + 0.175 - p[1]) / 0.4);
        }
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = v0 + j * w + i; m.quad(a, a + 1, a + w + 1, a + w); }
        m.seal(v0, i0, {sphere: [0, 1.235, -0.05, 0.72]});
        m.set({tex: 0, ao: 1});
        // ears
        m.both(() => { m.ball(0.207, 1.195, -0.012, 0.018, 0.036, 0.026, {seg: 10}); m.set({col: rosy}); m.ball(0.217, 1.194, -0.003, 0.009, 0.021, 0.014, {seg: 8, line: 0}); m.set({col: skin}); });
        // neck and body
        m.set({bone: W.neck, ao: (x, y) => y > 1.0 ? 0.72 : 1}); m.tube([[0, 0.925, -0.004], [0, 0.985, -0.006], [0, 1.075, 0.0]], t => 0.037 - 0.004 * Math.sin(Math.PI * t), {seg: 14, n: 7, up: [0, 0, 1]});
        m.set({bone: W.torso, ao: 1}); m.grid(24, 22, (u, v) => { const a = u * TAU, y = 0.545 + 0.42 * v; return [Math.sin(a) * WL.table(TORSO, y, 1), y, Math.cos(a) * WL.table(TORSO, y, 2) - 0.002]; }, {wrap: true});
        m.both(side => {
            m.set({bone: Doll.armW(side), col: (x, y, z, u, v) => skin}); m.push(Doll.armFrame);
            m.lathe([[0.004, -0.03], [0.026, -0.022], [0.034, 0], [0.034, 0.05], [0.031, 0.1], [0.0295, 0.15], [0.029, 0.19], [0.0265, 0.24], [0.0225, 0.285], [0.021, 0.3]], {seg: 12, rows: 18}); m.pop();
            // a hand: palm, four fingers thinking about it, and a thumb
            if (!o.noHand) { m.set({bone: side > 0 ? B.handL : B.handR, line: 0.7}); m.push(Doll.armFrame); m.push(WL.M.at(0, UP + LO, 0)); const grip = side < 0 && o.grip; Doll.hand(m, grip, skin); m.pop(); m.pop(); m.set({line: 0.9}); }
            // legs
            m.set({bone: W.leg(side), col: (x, y) => WL.mix(skin, rosy, 0.55 * Math.exp(-Math.pow((y - 0.335) / 0.022, 2)))}); m.grid(14, 26, (u, v) => Doll.legAt(u * TAU, 0.05 + 0.55 * v), {wrap: true});
            if (!o.shod) { m.set({bone: side > 0 ? B.footL : B.footR, col: skin}); m.blob([{at: [0.06, 0.045, 0.004], r: [0.031, 0.045, 0.034], c: skin}, {at: [0.061, 0.026, 0.045], r: [0.034, 0.025, 0.05], c: skin, k: 0.03}], {cell: 0.012, floor: 0.002}); }
        });
        return m;
    };
    const hands = {};
    Doll.hand = function (m, grip, col) {
        // y along the arm, z forwards, x towards the back of the hand
        const key = grip ? 'g' : 'o'; if (!hands[key]) {
            const h = new WL.Mesh(), c = '#ffffff';
            if (grip) h.blob([{at: [0.002, 0.03, 0.004], r: [0.02, 0.026, 0.024], c}, {a: [-0.008, 0.042, -0.018], b: [-0.012, 0.044, 0.024], r: 0.013, c, k: 0.008}, {a: [-0.02, 0.026, -0.016], b: [-0.021, 0.028, 0.022], r: 0.0105, c, k: 0.008}, {a: [0.0, 0.014, 0.022], b: [-0.017, 0.034, 0.03], r: 0.0085, c, k: 0.008}], {cell: 0.0062, k: 0.01});
            else h.blob([{at: [0, 0.024, 0], r: [0.013, 0.026, 0.021], c}, {a: [-0.001, 0.038, 0.015], b: [-0.007, 0.07, 0.02], r: 0.0078, s: 0.0062, c, k: 0.006}, {a: [-0.001, 0.04, 0.005], b: [-0.009, 0.077, 0.006], r: 0.008, s: 0.0064, c, k: 0.006}, {a: [-0.001, 0.039, -0.006], b: [-0.009, 0.073, -0.008], r: 0.0076, s: 0.006, c, k: 0.006}, {a: [-0.001, 0.036, -0.015], b: [-0.008, 0.062, -0.021], r: 0.0068, s: 0.0054, c, k: 0.005}, {a: [-0.003, 0.012, 0.015], b: [-0.012, 0.038, 0.033], r: 0.0082, s: 0.0066, c, k: 0.008}], {cell: 0.0056, k: 0.008});
            hands[key] = h;
        }
        const h = hands[key], from = m.count; m.merge(h, null, undefined); const b = m.pen.bone; for (let i = from; i < m.count; i++) { m.C[i * 4] = col[0]; m.C[i * 4 + 1] = col[1]; m.C[i * 4 + 2] = col[2]; m.K[i * 4 + 1] = m.pen.kind; m.K[i * 4 + 2] = 0; m.B[i * 4] = b; m.W[i * 4] = 1; m.L[i * 4 + 3] = m.pen.line; }
    };

    /* ---------------------------------------------------------------- poses. x is outwards for both arms and legs, y up, z forwards. */
    const F = {p: 0, r: 3, hips: 6, spine: 9, chest: 12, neck: 15, head: 18, aL: 21, fL: 24, hL: 27, aR: 30, fR: 33, hR: 36, lL: 39, sL: 42, tL: 45, lR: 48, sR: 51, tR: 54, g: 57, wing: 58, w: 59, size: 62}, DIRS = [21, 24, 30, 33, 39, 42, 48, 51];
    const REST = {p: [0, 0, 0], r: [0, 0, 0], hips: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], a: [0.36, -0.93, 0.02], f: [0.2, -0.95, 0.24], h: [0, 0, 0], l: [0.02, -1, 0], s: [0.02, -1, -0.03], t: [0, 0, 0], g: 1, wing: 0.25, w: [0.3, 0.86, 0.42]};
    const flat = Doll.flat = (o, out) => {
        out = out || new Float32Array(F.size); const put = (k, v) => { const i = F[k]; out[i] = v[0]; out[i + 1] = v[1]; out[i + 2] = v[2]; }; ['p', 'r', 'hips', 'spine', 'chest', 'neck', 'head'].forEach(k => put(k, o[k] || REST[k]));
        ['a', 'f', 'h', 'l', 's', 't'].forEach(k => { put(k + 'L', o[k + 'L'] || o[k] || REST[k]); put(k + 'R', o[k + 'R'] || o[k] || REST[k]); }); out[F.g] = o.g === undefined ? 1 : o.g; out[F.wing] = o.wing === undefined ? REST.wing : o.wing; put('w', o.w || REST.w); return out;
    };
    const sin = Math.sin, cos = Math.cos, legs = (a, b) => ({l: [0.03, -cos(a), sin(a)], s: [0.02, -cos(a - b), sin(a - b)]});
    /* Each takes (t seconds, q: phase or strength) and returns a loose pose. Anything left out is at rest. */
    const POSES = Doll.POSES = {
        idle: t => { const b = sin(t * 1.9), s = sin(t * 0.7); return {hips: [0, 0.05 * s, 0.035 * s], spine: [0.02 + 0.012 * b, 0, -0.03 * s], chest: [-0.03 + 0.02 * b, 0, -0.02 * s], neck: [0.02, 0, 0], head: [-0.04 - 0.012 * b, 0.05 * sin(t * 0.43), 0.05 * sin(t * 0.55)], aL: [0.42 + 0.02 * b, -0.9, -0.05], fL: [0.42, -0.72, 0.42], hL: [0, 0, 0.5], aR: [0.5 + 0.02 * b, -0.86, 0.06], fR: [0.36, 0.3 + 0.02 * b, 0.8], w: [0.22, 0.95, 0.12 + 0.03 * s], lL: [0.05, -1, 0.02], sL: [0.02, -1, -0.03], lR: [0.045, -1, 0.0], sR: [0.0, -1, -0.02], tL: [0, 0.18, 0], tR: [0, -0.18, 0]}; },
        shy: t => { const b = sin(t * 1.9); return {hips: [0, 0.12, 0.05], spine: [0.05, 0, -0.03], chest: [0.02 + 0.015 * b, -0.05, 0], head: [0.08, -0.08, 0.12 + 0.02 * sin(t)], aL: [0.3, -0.93, 0.18], fL: [-0.62, -0.2, 0.75], hL: [0, 0, 0], aR: [0.3, -0.93, 0.18], fR: [-0.6, -0.3, 0.74], lL: [0.0, -1, 0.05], sL: [-0.06, -1, -0.1], lR: [0.03, -1, 0], sR: [0.0, -1, -0.02], tL: [0.1, -0.3, 0], tR: [0, 0.1, 0]}; },
        run: (t, q) => {
            const s = sin(q), c = cos(q), leg = f => { const a = sin(f) * 0.82 + 0.1, b = 0.32 + Math.max(0, -cos(f + 0.35)) * 1.35; return legs(a, b); }, L = leg(q), R = leg(q + Math.PI);
            return {p: [0, 0.028 * Math.abs(cos(q)) - 0.005, 0], r: [0.1, 0, 0], hips: [0.06, 0.14 * s, 0.05 * c], spine: [0.08, -0.08 * s, -0.03 * c], chest: [0.04, -0.2 * s, -0.03 * c], neck: [-0.06, 0.05 * s, 0], head: [-0.17, 0.07 * s, 0.03 * c], aL: [0.55, -0.72, -0.62 * s - 0.05], fL: [0.32, 0.1 + 0.12 * s, 0.82 - 0.35 * s], hL: [0, 0, 0.3], aR: [0.78, -0.55, -0.16 + 0.2 * s], fR: [0.66, 0.2, 0.55 + 0.1 * s], w: [0.42, 0.78, -0.42 - 0.1 * s], lL: L.l, sL: L.s, lR: R.l, sR: R.s, tL: [Math.max(0, -s) * 0.7 - 0.1, 0, 0], tR: [Math.max(0, s) * 0.7 - 0.1, 0, 0], g: 1};
        },
        /* the dodge: a pirouette on one toe. q runs 0 to 1 */
        twirl: (t, q) => { const k = sin(Math.PI * q); return {p: [0, 0.16 * k, 0], r: [0.05, q * TAU * 1.0, 0], spine: [-0.06, 0, 0], chest: [-0.08, 0.2 * k, 0], head: [-0.05, -0.25 * k, 0.06], aL: [0.95, 0.12 + 0.3 * k, 0.15], fL: [0.78, 0.42 * k, 0.3], aR: [0.95, 0.12 + 0.3 * k, 0.15], fR: [0.8, 0.45 * k, 0.25], w: [0.85, 0.6, 0.1], lL: [0.02, -1, 0], sL: [0.02, -1, 0], lR: [0.25, -0.75, 0.62], sR: [-0.62, -0.7, -0.35], tL: [0.75, 0, 0], tR: [0.6, 0, 0], g: 0.6}; },
        /* a wave of the wand. q 0 to 1 */
        cast: (t, q) => { const k = WL.ease.back(WL.sat(q * 2.2)), d = 1 - WL.smooth(0.6, 1, q); return {spine: [-0.04, 0.1 * k * d, 0], chest: [-0.05, 0.22 * k * d, 0], head: [-0.1, -0.12 * k * d, 0], aL: [0.75, -0.6, -0.3], fL: [0.7, -0.4, 0.2], aR: [0.42, 0.75 * k * d - 0.4 * (1 - k * d), 0.55], fR: [0.12, 0.8 * k * d - 0.2, 0.62], w: [0.05, 0.75, 0.25 + 0.75 * k * d], lL: [0.12, -1, 0.05], lR: [0.1, -1, -0.12], sR: [0.06, -1, -0.2]}; },
        ouch: (t, q) => { const k = 1 - q; return {p: [0, 0.02 * k, 0], r: [-0.12 * k, 0, 0], spine: [0.16 * k, 0, 0], chest: [0.12 * k, 0, 0.05 * k], head: [0.12 * k, 0.1 * k, 0.15 * k], a: [0.5, -0.7, 0.45], f: [-0.3, 0.45, 0.65], lL: [0.12, -0.94, 0.25], sL: [0.12, -0.95, -0.2], lR: [0.1, -0.96, 0.12], sR: [0.15, -0.95, -0.25]}; },
        cheer: (t, q) => { const h = Math.abs(sin(t * 5.4)), k = sin(t * 10.8); return {p: [0, 0.14 * h, 0], g: 1, spine: [-0.08, 0, 0], chest: [-0.1, 0, 0.04 * k], head: [-0.12, 0.06 * k, 0.06 * k], aL: [0.55, 0.82, 0.1], fL: [0.25 - 0.1 * k, 0.95, 0.1], aR: [0.55, 0.82, 0.1], fR: [0.25 + 0.1 * k, 0.95, 0.1], w: [0.15 + 0.2 * k, 1, 0.05], lL: [0.12, -0.96, 0.18 * h], sL: [0.05, -0.9, -0.5 * h], lR: [0.1, -1, 0.05 * h], sR: [0.05, -0.92, -0.42 * h], tL: [0.5 * h, 0, 0], tR: [0.5 * h, 0, 0]}; },
        /* sits down with a bump, out of sparkle */
        faint: t => { const b = sin(t * 1.4); return {p: [0, 0, 0], g: 1, r: [0, 0, 0], hips: [-0.1, 0, 0], spine: [0.24, 0, 0], chest: [0.2 + 0.02 * b, 0, 0], neck: [0.1, 0, 0], head: [0.18 + 0.02 * b, 0.1, 0.12], a: [0.45, -0.88, 0.2], f: [0.05, -0.9, 0.42], w: [0.75, 0.05, 0.6], lL: [0.42, -0.12, 0.9], sL: [0.35, -0.5, 0.78], lR: [0.4, -0.12, 0.9], sR: [0.3, -0.5, 0.8], tL: [-0.4, 0, 0], tR: [-0.4, 0, 0]}; },
        sit: t => { const b = sin(t * 1.7), k = sin(t * 2.1); return {g: 0, p: [0, -0.32, 0], spine: [0.03, 0, 0.02 * b], chest: [-0.02 + 0.015 * b, 0, 0], head: [-0.03, 0.08 * sin(t * 0.5), 0.06 * sin(t * 0.8)], a: [0.38, -0.92, -0.12], f: [0.14, -0.94, 0.2], lL: [0.1, -0.2, 1], sL: [0.02, -0.98, 0.16 + 0.22 * k], lR: [0.1, -0.2, 1], sR: [0.02, -0.98, 0.16 - 0.22 * k], tL: [0.3, 0, 0], tR: [0.3, 0, 0]}; },
        sleep: t => ({g: 0, spine: [0.1, 0, 0], chest: [0.05 + 0.03 * sin(t * 1.3), 0, 0], head: [0.1, 0.2, 0.1], a: [0.4, -0.8, 0.3], f: [-0.4, 0.2, 0.8], lL: [0.1, -0.8, 0.6], sL: [0, -0.8, -0.6], lR: [0.1, -0.9, 0.4], sR: [0, -0.9, -0.4]}),
        /* floating, for spirits: ankles crossed, skirt drifting */
        float: t => { const b = sin(t * 1.6); return {g: 0, p: [0, 0.16 + 0.04 * b, 0], r: [0.06, 0, 0], spine: [0.02, 0, 0.03 * b], chest: [-0.05, 0, -0.03 * b], head: [-0.05, 0.06 * sin(t * 0.6), 0.05 * b], aL: [0.72, -0.62, 0.12 + 0.05 * b], fL: [0.75, -0.35, 0.5], aR: [0.72, -0.62, 0.12 - 0.05 * b], fR: [0.75, -0.35, 0.5], lL: [0.02, -0.97, 0.18], sL: [-0.08, -0.9, -0.42 + 0.05 * b], lR: [-0.02, -1, 0.02], sR: [-0.06, -0.94, -0.3 - 0.05 * b], tL: [0.8, 0, 0], tR: [0.8, 0, 0]}; },
        perch: t => { const b = sin(t * 1.6), k = sin(t * 2.4); return {g: 0, p: [0, 0, 0], spine: [-0.03, 0, 0.03 * b], chest: [-0.03, 0, -0.02 * b], head: [-0.02, 0.1 * sin(t * 0.7), 0.08 * b], aL: [0.45, -0.88, 0.1], fL: [0.3, -0.85, 0.42], aR: [0.55, -0.6, 0.5], fR: [0.15, 0.75, 0.55], lL: [0.12, -0.28, 0.95], sL: [0.02, -0.96, 0.2 + 0.25 * k], lR: [0.1, -0.28, 0.95], sR: [0.02, -0.96, 0.2 - 0.25 * k], tL: [0.5, 0, 0], tR: [0.5, 0, 0]}; },
        summon: (t, q) => { const k = WL.sat((q === undefined ? 1 : q) * 3), b = sin(t * 7) * 0.02; return {g: 0, p: [0, 0.22 + 0.05 * sin(t * 2), 0], r: [-0.06, 0, 0], spine: [-0.1, 0, 0], chest: [-0.12, 0, 0], head: [-0.12, 0, b], a: [0.62, 0.72 * k - 0.3 * (1 - k), 0.25], f: [0.42, 0.88 * k, 0.15], h: [0, 0, -0.4], lL: [0.04, -0.98, 0.12], sL: [0, -0.92, -0.36], lR: [0.02, -1, -0.05], sR: [0, -0.96, -0.24], tL: [0.8, 0, 0], tR: [0.8, 0, 0]}; },
        point: (t, q) => { const k = WL.ease.back(WL.sat((q === undefined ? 1 : q) * 3)); return {g: 0, p: [0, 0.18 + 0.04 * sin(t * 2), 0], r: [0.08, 0, 0], chest: [0, 0.35 * k, 0], head: [-0.05, -0.25 * k, 0], aL: [0.6, -0.7, -0.3], fL: [0.7, -0.5, 0.2], aR: [0.16, 0.06, 1 * k], fR: [0.02, 0.1, 1], w: [0, 0.2, 1], lL: [0.04, -0.95, 0.3], sL: [0, -0.9, -0.4], lR: [0.02, -1, -0.1], sR: [0, -0.92, -0.35], tL: [0.8, 0, 0], tR: [0.8, 0, 0]}; },
        dizzy: t => ({g: 1, r: [0, 0, 0.05 * sin(t * 3)], hips: [0, 0, 0.06 * sin(t * 3)], spine: [0.18, 0.05 * sin(t * 3 + 1), 0], chest: [0.12, 0, 0.08 * cos(t * 3)], head: [0.16, 0.16 * sin(t * 3), 0.2 * cos(t * 3)], a: [0.5, -0.85, 0.1], f: [0.35, -0.9, 0.2], lL: [0.15, -0.9, 0.42], sL: [0.1, -0.88, -0.45], lR: [0.15, -0.9, 0.42], sR: [0.1, -0.88, -0.45]}),
        /* the capture: wand up, then down and forwards. q 0 to 1 */
        seal: (t, q) => { const a = WL.ease.io3(WL.sat(q * 3)), b = WL.ease.back(WL.sat(q * 3 - 1.5)), u = a * (1 - b); return {spine: [-0.06 * u, 0, 0], chest: [-0.07 * u + 0.05 * b, 0.12 * b, 0], head: [-0.08 * u - 0.03 * b, -0.08 * b, 0], aL: [0.62 - 0.2 * b, -0.72, -0.35 * b], fL: [0.72, -0.5, 0.2 - 0.3 * b], aR: [0.3 - 0.12 * b, 0.95 * u - 0.05 * b - 0.6 * (1 - a), 0.2 + 0.85 * b], fR: [0.05, 1 * u + 0.12 * b, 0.12 + 1 * b], w: [0.02, 1 - 0.92 * b, 0.06 + b], lL: [0.12, -0.97, 0.24 * b], sL: [0.08, -1, -0.02], lR: [0.1, -0.98, -0.16 * b], sR: [0.08, -0.95, -0.3 * b], tR: [0.2 * b, 0, 0]}; },
        /* for showing off in: wand up high, one knee in, chin up */
        ta: t => { const b = sin(t * 1.8) * 0.02; return {hips: [0, -0.1, 0.09], spine: [-0.03, 0.05, -0.08], chest: [-0.06 + b, 0.1, -0.05], head: [-0.03, -0.02, 0.14], aL: [0.72, -0.66, 0.05], fL: [-0.36, -0.66, 0.42], hL: [0, 0, 0], aR: [0.46, 0.86, 0.18], fR: [0.12, 0.97, 0.1], w: [0.3, 0.95, 0.12], lL: [0.02, -0.98, 0.2], sL: [-0.12, -0.93, -0.36], lR: [0.06, -1, 0], sR: [0.02, -1, -0.02], tL: [0.55, 0, 0], tR: [0, -0.2, 0]}; },
        curtsy: t => { const b = sin(t * 1.8) * 0.02; return {spine: [0.05, 0, 0.03], chest: [-0.05 + b, 0, 0], head: [0.06, 0.05, 0.16], a: [0.72, -0.72, 0.05], f: [0.58, -0.72, 0.22], h: [0, 0, -0.5], w: [0.95, 0.25, 0.2], lL: [0.04, -0.96, 0.24], sL: [0.02, -0.98, -0.08], lR: [-0.02, -0.98, -0.12], sR: [-0.1, -0.93, -0.32], tR: [0.5, 0.2, 0], tL: [0, 0.2, 0]}; },
        peace: t => { const b = sin(t * 2) * 0.02; return {hips: [0, 0.14, -0.08], spine: [0, -0.05, 0.07], chest: [-0.04 + b, -0.1, 0.05], head: [-0.03, 0.04, -0.15], aL: [0.62, -0.35, 0.55], fL: [-0.2, 0.86, 0.35], hL: [0, 0.4, 0], aR: [0.66, -0.74, -0.1], fR: [0.5, 0.05, 0.7], w: [0.6, 0.8, 0.1], lL: [0.06, -1, 0.02], sL: [0.02, -1, -0.02], lR: [0.12, -0.95, 0.2], sR: [0.05, -0.9, -0.4], tR: [0.55, 0, 0], tL: [0, 0.2, 0]}; },
        hug: t => { const b = sin(t * 1.8) * 0.02; return {spine: [0.02, 0, 0], chest: [0.02 + b, 0, 0], head: [0.04, 0.05, 0.12], a: [0.42, -0.72, 0.52], f: [-0.72, 0.1, 0.62], lL: [0.03, -1, 0.02], sL: [0.0, -1, -0.03], lR: [0.03, -1, 0], sR: [0, -1, -0.03], tL: [0, -0.15, 0], tR: [0, 0.15, 0]}; },
        /* transformation: curled up small, then opening like a flower. q 0 to 1 */
        curl: (t, q) => { const o = WL.ease.io3(q === undefined ? 0 : q), c = 1 - o; return {g: 0, p: [0, 0.18 + 0.03 * sin(t * 2), 0], spine: [0.3 * c - 0.12 * o, 0, 0], chest: [0.25 * c - 0.16 * o, 0, 0], neck: [0.12 * c, 0, 0], head: [0.25 * c - 0.22 * o, 0, 0], a: [0.3 * c + 0.94 * o, -0.6 * c + 0.12 * o, 0.7 * c - 0.05 * o], f: [-0.75 * c + 0.9 * o, 0.2 * c + 0.3 * o, 0.6 * c + 0.05 * o], h: [0, 0, 0], lL: [0.06, -0.55 * c - 0.98 * o, 0.8 * c + 0.12 * o], sL: [0, -0.85 * c - 0.94 * o, -0.5 * c - 0.3 * o], lR: [0.06, -0.62 * c - 1 * o, 0.75 * c + 0.02 * o], sR: [0, -0.82 * c - 0.98 * o, -0.55 * c - 0.12 * o], t: [0.75, 0, 0]}; },
        reach: t => ({g: 0, p: [0, 0.2 + 0.03 * sin(t * 2), 0], spine: [-0.05, 0, 0.05], chest: [-0.07, 0, 0.06], head: [-0.12, 0.1, 0.06], aL: [0.4, 0.85, 0.3], fL: [0.12, 0.96, 0.22], aR: [0.8, -0.5, 0.1], fR: [0.85, -0.3, 0.3], w: [0.9, 0.4, 0.1], lL: [0.02, -1, 0.05], sL: [0.02, -0.98, -0.14], lR: [0.06, -0.86, 0.45], sR: [-0.05, -0.85, -0.5], t: [0.75, 0, 0]}),
        spread: t => { const b = sin(t * 2.2) * 0.03; return {g: 0, p: [0, 0.2 + b, 0], spine: [-0.08, 0, 0], chest: [-0.1, 0, 0], head: [-0.14, 0, 0], a: [0.96, 0.08 + b, 0.12], f: [0.94, 0.26 + b, 0.18], h: [0, 0, -0.35], lL: [0.02, -1, 0.02], sL: [0.02, -1, -0.06], lR: [0.0, -0.98, 0.08], sR: [-0.02, -0.96, -0.2], t: [0.75, 0, 0]}; }
    };

    /* Hair, hems and ribbons: each joint is thrown forward by its own momentum, pulled back to its place, and kept out of her head. */
    /* Some skirts only allow small steps. k: how much of a stride is left */
    const STEPS = {run: 1, tiptoe: 1, brolly: 1, twirl: 1, cast: 1, cheer: 1, ta: 1, curtsy: 1, peace: 1, seal: 1, ouch: 1, dizzy: 1, float: 1, summon: 1, point: 1, reach: 1};
    const hobble = (a, k) => [39, 42, 48, 51].forEach(i => { a[i] = 0.03 + (a[i] - 0.03) * k; a[i + 1] = -1 + (a[i + 1] + 1) * k; a[i + 2] *= k; });
    Doll.springs = function (me, dt, HITS) {
            const {q, w, scale: s, rig} = me, k = Math.min(dt, 0.05) * 60, wind = me.wind || [0, 0, 0], t = me.time;
            // most of her own running about is carried along; only some of it is left to stream out behind
            const was = me.wasAt || me.pos, still = me.fresh, dx0 = me.pos[0] - was[0], dy0 = me.pos[1] - was[1], dz0 = me.pos[2] - was[2]; me.wasAt = [me.pos[0], me.pos[1], me.pos[2]];
            for (const c of rig.chains) {
                let pq = q[c.parent], pp = V.mad(w[c.parent], Q.rot(pq, V.sub(c.pts[0], rig.bind[c.parent])), s), lift = 0; const n = c.ids.length, cy = still ? 0 : c.carry === undefined ? 0.74 : c.carry, mx = dx0 * cy, my = dy0 * cy, mz = dz0 * cy, swing = pq;
                /* skirts give way to knees: how far must this strip lean out to clear the nearest leg? */
                if (c.az !== undefined && me.shanks) {
                    const sa = Math.sin(c.az), ca = Math.cos(c.az), P0 = c.pts[0]; let need = 0;
                    for (const p of me.shanks) { const lat = p[0] * ca - p[2] * sa, out = p[0] * sa + p[2] * ca + p[3] + 0.012; if (out <= 0) continue; const side = Math.exp(-lat * lat / 0.011); let R = -1; for (let i = 0; i < n; i++) { const a = c.pts[i], b = c.pts[i + 1]; if (p[1] <= a[1] && p[1] >= b[1]) { const t = (a[1] - p[1]) / (a[1] - b[1] || 1); R = WL.lerp(a[0] * sa + a[2] * ca, b[0] * sa + b[2] * ca, t); break; } } if (R < 0) continue; const d = (out - R) * side; if (d > 0) need = Math.max(need, d / Math.max(0.12, P0[1] - p[1])); }
                    need = Math.min(1.1, Math.atan(need) * 1.1); c.phi = still ? need : WL.damp(c.phi || 0, need, need > (c.phi || 0) ? 26 : 10, dt); lift = c.phi; if (lift > 0.002) pq = Q.mul(pq, Q.axis(ca, 0, -sa, -lift));
                }
                if (!c.cur || me.fresh) { c.cur = []; c.old = []; let hp = pp; for (let i = 0; i < n; i++) { hp = V.mad(hp, Q.rot(pq, c.dir[i]), c.len[i] * s); c.cur.push(hp.slice()); c.old.push(hp.slice()); } }
                const drag = Math.pow(1 - c.drag, k), hit = c.hit ? HITS[c.hit] : null, gust = 0.5 + 0.5 * Math.sin(t * 2.3 + c.pts[0][0] * 9 + c.pts[0][2] * 7);
                for (let i = 0; i < n; i++) {
                    const id = c.ids[i], rest = Q.rot(pq, c.dir[i]), L = c.len[i] * s, a = c.cur[i], o = c.old[i]; a[0] += mx; a[1] += my; a[2] += mz; o[0] += mx; o[1] += my; o[2] += mz; const st = c.stiff * 0.1 * L * k, g = c.grav * 0.05 * L * k, wd = c.wind * 0.02 * L * k * (0.4 + gust);
                    let x = a[0] + (a[0] - o[0]) * drag + rest[0] * st + wind[0] * wd, y = a[1] + (a[1] - o[1]) * drag + rest[1] * st - g, z = a[2] + (a[2] - o[2]) * drag + rest[2] * st + wind[2] * wd;
                    const fit = () => { let dx = x - pp[0], dy = y - pp[1], dz = z - pp[2]; const l = Math.hypot(dx, dy, dz) || 1; x = pp[0] + dx / l * L; y = pp[1] + dy / l * L; z = pp[2] + dz / l * L; }; fit();
                    if (hit) for (let h = 0; h < hit.length; h++) { const b = hit[h][0], r = hit[h][1] + c.rad * s, dx = x - b[0], dy = y - b[1], dz = z - b[2], d = dx * dx + dy * dy + dz * dz; if (d < r * r && d > 1e-9) { const l = r / Math.sqrt(d); x = b[0] + dx * l; y = b[1] + dy * l; z = b[2] + dz * l; fit(); } }
                    if (y < me.pos[1] + 0.012) { y = me.pos[1] + 0.012; }
                    let dir = [(x - pp[0]) / L, (y - pp[1]) / L, (z - pp[2]) / L]; const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1; dir = [dir[0] / dl, dir[1] / dl, dir[2] / dl]; if (c.max !== undefined) { const co = V.dot(dir, rest); if (co < c.max) { dir = V.norm(V.lerp(rest, dir, 0.5 + 0.5 * Math.max(0, co))); x = pp[0] + dir[0] * L; y = pp[1] + dir[1] * L; z = pp[2] + dir[2] * L; } }
                    o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; a[0] = x; a[1] = y; a[2] = z; w[id] = pp; q[id] = Q.mul(Q.between(rest, dir), pq); pq = q[id]; pp = [x, y, z];
                }
            }
            me.fresh = false;
    };

    Doll.send = me => { const d = me.bones.data, s = me.scale, hide = me.hide; for (let i = 0; i < me.rig.n; i++) { const q = me.q[i], p = me.w[i], b = me.rig.bind[i], x = q[0], y = q[1], z = q[2], u = q[3], k = hide && hide[i] ? 0 : s; const m0 = (1 - 2 * (y * y + z * z)) * k, m1 = 2 * (x * y - z * u) * k, m2 = 2 * (x * z + y * u) * k, m4 = 2 * (x * y + z * u) * k, m5 = (1 - 2 * (x * x + z * z)) * k, m6 = 2 * (y * z - x * u) * k, m8 = 2 * (x * z - y * u) * k, m9 = 2 * (y * z + x * u) * k, m10 = (1 - 2 * (x * x + y * y)) * k, o = i * 12; d[o] = m0; d[o + 1] = m1; d[o + 2] = m2; d[o + 3] = p[0] - m0 * b[0] - m1 * b[1] - m2 * b[2]; d[o + 4] = m4; d[o + 5] = m5; d[o + 6] = m6; d[o + 7] = p[1] - m4 * b[0] - m5 * b[1] - m6 * b[2]; d[o + 8] = m8; d[o + 9] = m9; d[o + 10] = m10; d[o + 11] = p[2] - m8 * b[0] - m9 * b[1] - m10 * b[2]; } me.bones.send(); };

    /* ---------------------------------------------------------------- a doll, dressed and ready.
     * made: {mesh, glass, rig, tex, face, scale, bob} straight from the wardrobe */
    class Puppet {
        constructor(made) {
            const R = WL.R; Object.assign(this, {made, rig: made.rig, scale: made.scale || 1, pos: [0, 0, 0], yaw: 0, time: WL.rnd(10), layers: [], faceName: 'calm', faces: new Map(), hd: false, blink: WL.rnd(2, 4), gaze: 0, gazeIn: 2, cur: new Float32Array(F.size), a: new Float32Array(F.size), b: new Float32Array(F.size), lift: 0, flutter: 1, fresh: true, tilt: [0, 0]});
            const n = this.rig.n; this.q = Array.from({length: n}, () => [0, 0, 0, 1]); this.w = Array.from({length: n}, () => [0, 0, 0]); this.bones = R.bones(MAX); this.gpu = R.mesh(made.mesh); this.things = [{mesh: this.gpu, bones: this.bones, texA: made.tex ? R.tex(made.tex, {mip: true, pre: true}) : null, texB: null, tint: [0, 0, 0, 0], magic: [0, 0, 0, 0], magicC: [1, 0.7, 0.85, 1], drape: this.drape = new Float32Array(48)}];
            if (made.glass && made.glass.count) this.things.push({mesh: R.mesh(made.glass), bones: this.bones, glass: true, texA: this.things[0].texA, tint: [0, 0, 0, made.glassA || 0.35], magic: this.things[0].magic, magicC: this.things[0].magicC});
            this.play('idle', 0); this.setFace('calm'); this.pose(0);
        }
        free() { this.things.forEach(t => t.mesh.free()); new Set(this.things.map(t => t.texA)).forEach(t => WL.R.free(t)); this.faces.forEach(t => WL.R.free(t)); this.faces.clear(); this.bones.free(); }

        /* Cross-fade to a pose. o: {fade, q: () => phase} */
        play(name, fade, o) { const top = this.layers[this.layers.length - 1]; if (top && top.name === name && !(o && o.again)) { if (o && o.q !== undefined) top.q = o.q; return; } this.layers.push(Object.assign({name, t: 0, fade: fade === undefined ? 0.18 : fade, k: fade === 0 ? 1 : 0}, o)); if (this.layers.length > 4) this.layers.shift(); if (fade === 0) this.layers = this.layers.slice(-1); }
        setFace(n) { if (this.faceName === n) return; this.faceName = n; this.showFace(); }
        showFace() {
            const e = Face.LOOKS[this.faceName] || Face.LOOKS.calm; let shut = this.shut || 0; if (e.joy || e.open === 0) shut = 0; const gx = e.x === undefined && !e.joy && e.open ? this.gaze : 0, key = this.faceName + '|' + shut + '|' + gx + '|' + this.hd;
            let t = this.faces.get(key); if (!t) { const px = this.hd ? 1024 : 512, c = scratch(px), g = c.getContext('2d'); Face.draw(g, px, this.made.face || {}, Object.assign({}, e, {open: shut ? (e.open === undefined ? 1 : e.open) * (shut === 2 ? 0 : 0.42) : e.open, x: gx ? gx * 1.1 : e.x})); t = WL.R.tex(c, {mip: true, pre: true}); this.faces.set(key, t); } this.things[0].texB = t;
        }
        /* Everything about where she is and what she's doing, once a frame. */
        update(dt) {
            this.time += dt; this.blink -= dt; const was = this.shut || 0; this.shut = this.blink < 0.05 && this.blink > 0 || this.blink > -0.16 && this.blink < -0.1 ? 1 : this.blink <= 0 && this.blink > -0.1 ? 2 : 0; if (this.blink < -0.16) this.blink = Math.random() < 0.2 ? 0.16 : WL.rnd(1.6, 5);
            this.gazeIn -= dt; const g0 = this.gaze; if (this.gazeIn < 0) { this.gazeIn = WL.rnd(0.8, 3); this.gaze = WL.pick([0, 0, 0, -1, 1]); } if (was !== this.shut || g0 !== this.gaze || !this.things[0].texB) this.showFace();
            this.pose(dt);
        }
        pose(dt) {
            const L = this.layers; let first = true; for (let i = 0; i < L.length; i++) { const l = L[i]; l.t += dt; l.k = l.fade > 0 ? Math.min(1, l.k + dt / l.fade) : 1; flat(POSES[l.name](l.still ? l.at || 0 : this.time, typeof l.q === 'function' ? l.q(l.t) : l.q), this.a); if (this.made.stride && STEPS[l.name]) hobble(this.a, this.made.stride); if (first) { this.cur.set(this.a); first = false; } else { const k = WL.ease.io(l.k); for (let j = 0; j < F.size; j++) this.cur[j] += (this.a[j] - this.cur[j]) * k; } if (l.k >= 1 && i > 0) { L.splice(0, i); i = 0; } }
            const c = this.cur, q = this.q, w = this.w, bind = this.rig.bind, s = this.scale, at = i => [c[i], c[i + 1], c[i + 2]], eu = i => Q.euler(c[i], c[i + 1], c[i + 2]);
            const base = Q.mul(Q.euler(this.tilt[0], this.yaw, this.tilt[1]), eu(F.r)), off = (i, p, qq) => { const d = V.sub(bind[i], bind[p]); return V.mad(w[p], Q.rot(qq || q[p], d), s); };
            w[0] = V.add(this.pos, V.mul(Q.rot(base, V.add(bind[0], at(F.p))), s)); q[0] = Q.mul(base, eu(F.hips));
            [[1, F.spine], [2, F.chest], [3, F.neck], [4, F.head]].forEach(j => { w[j[0]] = off(j[0], j[0] - 1); q[j[0]] = Q.mul(q[j[0] - 1], eu(j[1])); });
            if (this.look) { const k = this.look; q[4] = Q.mul(q[4], Q.euler(k[0], k[1], 0)); }
            const arm = (a, side, d, f, h) => { const m = v => V.norm([v[0] * side, v[1], v[2]]), bd = [AD[0] * side, AD[1], 0]; w[a] = off(a, 2); q[a] = Q.mul(q[2], Q.between(bd, m(at(d)))); w[a + 1] = off(a + 1, a); q[a + 1] = Q.mul(q[2], Q.between(bd, m(at(f)))); w[a + 2] = off(a + 2, a + 1); q[a + 2] = Q.mul(q[a + 1], Q.euler(c[h], c[h + 1] * side, c[h + 2] * side)); };
            arm(5, 1, F.aL, F.fL, F.hL); arm(8, -1, F.aR, F.fR, F.hR);
            // the wand points where the pose says, and the wrist sorts itself out
            { const wd = V.norm([-c[F.w], c[F.w + 1], c[F.w + 2]]); q[10] = Q.mul(Q.between(Q.rot(q[9], [0, 0, 1]), Q.rot(q[2], wd)), q[9]); }
            const leg = (a, side, d, f, h) => { const m = v => V.norm([v[0] * side, v[1], v[2]]), b0 = V.norm(V.sub(bind[a + 1], bind[a])), b1 = V.norm(V.sub(bind[a + 2], bind[a + 1])); w[a] = off(a, 0); q[a] = Q.mul(q[0], Q.between(b0, m(at(d)))); w[a + 1] = off(a + 1, a); q[a + 1] = Q.mul(q[0], Q.between(b1, m(at(f)))); w[a + 2] = off(a + 2, a + 1); q[a + 2] = Q.mul(q[a + 1], Q.euler(c[h], c[h + 1] * side, 0)); };
            leg(11, 1, F.lL, F.sL, F.tL); leg(14, -1, F.lR, F.sR, F.tR); w[17] = off(17, 2); q[17] = q[2];
            // feet on the floor
            let shift = this.lift * s; if (c[F.g] > 0.001) { let low = 1e9; [13, 16].forEach(i => { [[0, -0.075, -0.03], [0, -0.075, 0.075]].forEach(p => { low = Math.min(low, w[i][1] + Q.rot(q[i], p)[1] * s); }); }); low = Math.min(low, w[0][1] - 0.09 * s); const jump = c[F.p + 1] > 0 ? c[F.p + 1] * s : 0; shift += (this.pos[1] - low + jump) * c[F.g] - 0; }
            if (shift) for (let i = 0; i < CORE; i++) w[i][1] += shift;
            this.springs(dt); this.wings(); this.send();
        }
        settle() { this.fresh = true; }
        springs(dt) {
            const {q, w, scale: s, rig} = this, legsHit = [];
            const ball = (b, p, r) => [V.mad(w[b], Q.rot(q[b], V.sub(p, rig.bind[b])), s), r * s];
            const HITS = {head: [ball(4, [0, 1.275, -0.005], 0.205), ball(2, [0, 0.86, -0.0], 0.098), ball(2, [0.075, 0.925, 0], 0.05), ball(2, [-0.075, 0.925, 0], 0.05), ball(0, [0, 0.63, -0.0], 0.108)].concat((this.made.bumps || []).map(b => ball(b[0], b[1], b[2]))), back: [ball(2, [0, 0.85, 0], 0.092), ball(0, [0, 0.63, 0], 0.106)].concat((this.made.bell || []).map(b => ball(0, [0, b[0], 0], b[1]))), legs: legsHit};
            // where the legs are, as the skirt sees them: points down each leg in hip space, with a radius
            { const iq = Q.inv(q[0]), pts = []; [[11, 12, 13], [14, 15, 16]].forEach(l => { const at = i => { const d = Q.rot(iq, V.sub(w[i], w[0])); return [d[0] / s, d[1] / s + rig.bind[0][1], d[2] / s]; }, a = at(l[0]), b = at(l[1]), e = at(l[2]); [[a, b, 0.55, 0.055], [a, b, 0.85, 0.05], [b, e, 0.1, 0.05], [b, e, 0.5, 0.048], [b, e, 0.95, 0.045], [b, e, 1.12, 0.075]].forEach(t => { const p = V.lerp(t[0], t[1], t[2]); pts.push([p[0], p[1], p[2], t[3]]); }); }); this.shanks = pts; }
            [[11, 12], [12, 13], [14, 15], [15, 16]].forEach(p => { for (let i = 0; i < 3; i++) legsHit.push([V.lerp(w[p[0]], w[p[1]], (i + 0.5) / 3), (p[0] === 11 || p[0] === 14 ? 0.066 : 0.05) * s]); });
            Doll.springs(this, dt, HITS); this.knees();
        }
        /* The strips lean out of the way of her legs; the cloth between them is the graphics card's job, and this tells it where the legs are: which way her hips face,
         * then hip, knee, heel and toe, each with how thick it is. A leg that goes out under the hem has left, and mustn't drag the skirt along behind it. */
        knees() {
            const {q, w, scale: s, rig, drape: D} = this, iq = Q.inv(q[0]), big = this.made.boots || 0, at = v => { const p = Q.rot(iq, V.sub(v, w[0])); return [p[0] / s, p[1] / s, p[2] / s]; }, put = (i, p, r) => { D[i * 4] = p[0]; D[i * 4 + 1] = p[1]; D[i * 4 + 2] = p[2]; D[i * 4 + 3] = r; };
            if (!this.strips) this.strips = rig.chains.filter(c => c.az !== undefined); put(0, w[0], s); [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((e, i) => put(1 + i, Q.rot(q[0], e), 0)); const S = this.strips, n = S.length; if (!n) return;
            const low = this.made.hem === undefined ? 0 : S[0].pts[S[0].pts.length - 1][1] - this.made.hem, lines = S.map(c => [V.sub(c.pts[0], rig.bind[0]), ...c.cur.map(at)].map(p => [Math.hypot(p[0], p[2]), p[1]]));
            [[11, 12, 13], [14, 15, 16]].forEach((l, k) => {
                const P = [at(w[l[0]]), at(w[l[1]]), at(V.mad(w[l[2]], Q.rot(q[l[2]], [0, -0.022, -0.012]), s)), at(V.mad(w[l[2]], Q.rot(q[l[2]], [0, -0.04, 0.068]), s))];
                for (let i = 1, out = false; i <= 24 && !out; i++) { const j = Math.min(2, Math.floor(i / 8 - 1e-6)), p = V.lerp(P[j], P[j + 1], i / 8 - j), r = Math.hypot(p[0], p[2]), az = Math.atan2(p[0], p[2]); let line = lines[0], best = 9; for (let c = 0; c < n; c++) { const g = Math.abs(WL.turn(az, S[c].az)); if (g < best) { best = g; line = lines[c]; } } const hem = line[line.length - 1][1] - low; let R = -1; if (p[1] < hem) out = true; else { for (let e = 1; e < line.length; e++) if (p[1] >= line[e][1]) { R = WL.lerp(line[e - 1][0], line[e][0], WL.sat((line[e - 1][1] - p[1]) / (line[e - 1][1] - line[e][1] || 1))); break; } if (R < 0) R = line[line.length - 1][0]; out = r > R; } if (out) { const f = WL.smooth(0.0, 0.13, p[1] - hem); for (let e = j + 1; e < 4; e++) P[e] = V.lerp(p, P[e], f); } }
                put(4 + k * 4, P[0], 0.061); put(5 + k * 4, P[1], 0.052); put(6 + k * 4, P[2], 0.058 + big * 0.7); put(7 + k * 4, P[3], 0.05 + big * 0.4);
            });
        }
        /* Wings aren't springy, they flap. The wardrobe registers {ids, side, axis, amp, speed}. */
        wings() { const f = this.made.wings; if (!f) return; const {q, w, scale: s, rig} = this; f.forEach(o => { const p = o.parent === undefined ? 17 : o.parent, a = (o.base || 0) + o.amp * Math.sin(this.time * o.speed * this.flutter + (o.off || 0)) + this.cur[F.wing] * (o.open || 0); q[o.id] = Q.mul(q[p], Q.axis(o.axis[0], o.axis[1], o.axis[2], a * o.side)); w[o.id] = V.mad(w[p], Q.rot(q[p], V.sub(rig.bind[o.id], rig.bind[p])), s); }); }
        send() { Doll.send(this); }
        /* Where a spot on her body is now. p in paper-doll coordinates. */
        spot(b, p) { return V.mad(this.w[b], Q.rot(this.q[b], V.sub(p, this.rig.bind[b])), this.scale); }
        get tip() { return this.spot(10, this.made.tip || BIND[10]); }
    }
    const Face = WL.Face, pads = {}; const scratch = px => { if (!pads[px]) pads[px] = WL.Paint.canvas(px); return pads[px]; };
    Doll.Puppet = Puppet; Doll.F = F;
})();
