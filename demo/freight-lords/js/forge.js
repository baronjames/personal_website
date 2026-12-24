/* The forge: a very small ray-caster. Models are lists of simple solids; this lights them and shrinks them
 * into sprites, the way strategy games did in 1999. Output is a plain pixel buffer, so nothing in here needs a page. */
(function (root) {
    'use strict';
    const FL = root.FL = root.FL || {};
    const F = FL.F = {};
    const BAYER = F.BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - 0.47);
    const rgb = F.rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

    /* ---------------------------------------------------------------- solids. x is forwards, y towards you, z up */
    /* A box whose top may be smaller than its bottom. o: bx, fx, ly, ry pull in the back, front, far and near top edges. */
    F.box = (x, y, z, w, d, h, m, o) => Object.assign({t: 'b', x0: x, y0: y, z0: z, x1: x + w, y1: y + d, z1: z + h, m, bx: 0, fx: 0, ly: 0, ry: 0}, o);
    F.cyl = (x, y, z, r, len, ax, m) => ({t: 'c', x, y, z, r, len, ax, m, x0: ax === 'x' ? x : x - r, x1: ax === 'x' ? x + len : x + r, y0: ax === 'y' ? y : y - r, y1: ax === 'y' ? y + len : y + r, z0: ax === 'z' ? z : z - r, z1: ax === 'z' ? z + len : z + r});
    F.cone = (x, y, z, r0, r1, h, m) => { const r = Math.max(r0, r1); return {t: 'k', x, y, z, r0, r1, h, m, x0: x - r, x1: x + r, y0: y - r, y1: y + r, z0: z, z1: z + h}; };
    /* An ellipsoid; o.a tips it nose-up (radians), o.w turns it. */
    F.ball = (x, y, z, rx, ry, rz, m, o) => { const p = Object.assign({t: 'e', x, y, z, rx, ry, rz, m, a: 0, w: 0}, o), r = p.a || p.w ? Math.max(rx, ry, rz) : 0; p.x0 = x - (r || rx); p.x1 = x + (r || rx); p.y0 = y - (r || ry); p.y1 = y + (r || ry); p.z0 = z - (r || rz); p.z1 = z + (r || rz); if (r) { const ca = Math.cos(p.a), sa = Math.sin(p.a), cw = Math.cos(p.w), sw = Math.sin(p.w); p.M = [ca * cw, ca * sw, sa, -sw, cw, 0, -sa * cw, -sa * sw, ca]; } return p; };
    /* Move, turn and scale a list of solids. Turning is in quarter turns so boxes stay square. */
    F.put = function (list, dx, dy, dz, k, q) {
        k = k || 1; q = ((q || 0) % 4 + 4) % 4;
        return list.map(p => {
            const o = Object.assign({}, p), T = (x, y) => q === 0 ? [x, y] : q === 1 ? [-y, x] : q === 2 ? [-x, -y] : [y, -x];
            const a = T(p.x0 * k, p.y0 * k), b = T(p.x1 * k, p.y1 * k);
            o.x0 = Math.min(a[0], b[0]) + dx; o.x1 = Math.max(a[0], b[0]) + dx; o.y0 = Math.min(a[1], b[1]) + dy; o.y1 = Math.max(a[1], b[1]) + dy; o.z0 = p.z0 * k + dz; o.z1 = p.z1 * k + dz;
            if (p.t === 'b') { if (q === 1) { o.ly = p.bx * k; o.fx = p.ly * k; o.ry = p.fx * k; o.bx = p.ry * k; } else if (q === 2) { o.bx = p.fx * k; o.fx = p.bx * k; o.ly = p.ry * k; o.ry = p.ly * k; } else if (q === 3) { o.ry = p.bx * k; o.fx = p.ry * k; o.ly = p.fx * k; o.bx = p.ly * k; } else { o.bx = p.bx * k; o.fx = p.fx * k; o.ly = p.ly * k; o.ry = p.ry * k; } return o; }
            const c = T(p.x * k, p.y * k);
            o.x = c[0] + dx; o.y = c[1] + dy; o.z = p.z * k + dz;
            if (p.t === 'c') { o.r = p.r * k; o.len = p.len * k; if (p.ax !== 'z') { o.ax = q & 1 ? p.ax === 'x' ? 'y' : 'x' : p.ax; if (o.ax === 'x') o.x = o.x0; else o.y = o.y0; } } else if (p.t === 'k') { o.r0 = p.r0 * k; o.r1 = p.r1 * k; o.h = p.h * k; } else return F.ball(o.x, o.y, o.z, (q & 1 && !p.M ? p.ry : p.rx) * k, (q & 1 && !p.M ? p.rx : p.ry) * k, p.rz * k, p.m, {a: p.a, w: p.w + (p.M ? q * Math.PI / 2 : 0)});
            return o;
        });
    };

    /* ---------------------------------------------------------------- hitting them with rays. Each returns t and leaves the normal in n */
    const n = [0, 0, 0];
    const hitBox = function (p, ox, oy, oz, dx, dy, dz) {
        const h = p.z1 - p.z0;
        let t0 = -1e9, t1 = 1e9, ax = 0, ay = 0, az = 0;
        const plane = (a, b, c, d) => { // inside is a*x+b*y+c*z <= d
            const nd = a * dx + b * dy + c * dz, no = a * ox + b * oy + c * oz - d;
            if (Math.abs(nd) < 1e-9) { if (no > 0) t0 = 1e9; return; }
            const t = -no / nd;
            if (nd < 0) { if (t > t0) { t0 = t; ax = a; ay = b; az = c; } } else if (t < t1) t1 = t;
        };
        plane(0, 0, 1, p.z1); plane(0, 0, -1, -p.z0);
        plane(-h, 0, p.bx, -h * p.x0 + p.bx * p.z0); plane(h, 0, p.fx, h * p.x1 + p.fx * p.z0);
        plane(0, -h, p.ly, -h * p.y0 + p.ly * p.z0); plane(0, h, p.ry, h * p.y1 + p.ry * p.z0);
        if (t0 > t1 || t0 > 1e8) return Infinity;
        const l = Math.hypot(ax, ay, az) || 1;
        n[0] = ax / l; n[1] = ay / l; n[2] = az / l;
        return t0;
    };
    const hitCyl = function (p, ox, oy, oz, dx, dy, dz) {
        let a, b, c, u0, du, v0, dv, w0, dw, base;
        if (p.ax === 'x') { u0 = oy - p.y; du = dy; v0 = oz - p.z; dv = dz; w0 = ox; dw = dx; base = p.x; } else if (p.ax === 'y') { u0 = ox - p.x; du = dx; v0 = oz - p.z; dv = dz; w0 = oy; dw = dy; base = p.y; } else { u0 = ox - p.x; du = dx; v0 = oy - p.y; dv = dy; w0 = oz; dw = dz; base = p.z; }
        a = du * du + dv * dv; b = u0 * du + v0 * dv; c = u0 * u0 + v0 * v0 - p.r * p.r;
        const q = b * b - a * c;
        if (q < 0) return Infinity;
        const s = Math.sqrt(q);
        let t = a > 1e-9 ? (-b - s) / a : -1e9, w = w0 + dw * t;
        if (w >= base && w <= base + p.len && a > 1e-9) { const nu = (u0 + du * t) / p.r, nv = (v0 + dv * t) / p.r; if (p.ax === 'x') { n[0] = 0; n[1] = nu; n[2] = nv; } else if (p.ax === 'y') { n[0] = nu; n[1] = 0; n[2] = nv; } else { n[0] = nu; n[1] = nv; n[2] = 0; } return t; }
        if (Math.abs(dw) < 1e-9) return Infinity;
        const cap = dw > 0 ? base : base + p.len;
        t = (cap - w0) / dw;
        const cu = u0 + du * t, cv = v0 + dv * t;
        if (cu * cu + cv * cv > p.r * p.r) return Infinity;
        const g = dw > 0 ? -1 : 1;
        n[0] = p.ax === 'x' ? g : 0; n[1] = p.ax === 'y' ? g : 0; n[2] = p.ax === 'z' ? g : 0;
        return t;
    };
    const hitCone = function (p, ox, oy, oz, dx, dy, dz) {
        const k = (p.r1 - p.r0) / p.h, X = ox - p.x, Y = oy - p.y, R0 = p.r0 + k * (oz - p.z), a = dx * dx + dy * dy - k * k * dz * dz, b = X * dx + Y * dy - R0 * k * dz, c = X * X + Y * Y - R0 * R0, q = b * b - a * c;
        let best = Infinity;
        if (q >= 0 && Math.abs(a) > 1e-9) { const s = Math.sqrt(q); [(-b - s) / a, (-b + s) / a].sort((x, y) => x - y).forEach(t => { const z = oz + dz * t; if (t < best && z >= p.z && z <= p.z + p.h && R0 + k * dz * t >= 0) { best = t; const hx = X + dx * t, hy = Y + dy * t, l = Math.hypot(hx, hy) || 1, m = Math.hypot(1, k); n[0] = hx / l / m; n[1] = hy / l / m; n[2] = -k / m; } }); }
        if (dz < 0) { const t = (p.z + p.h - oz) / dz, hx = X + dx * t, hy = Y + dy * t; if (t < best && hx * hx + hy * hy <= p.r1 * p.r1) { best = t; n[0] = n[1] = 0; n[2] = 1; } }
        return best;
    };
    const hitBall = function (p, ox, oy, oz, dx, dy, dz) {
        let X = ox - p.x, Y = oy - p.y, Z = oz - p.z, U = dx, V = dy, Q = dz;
        const M = p.M;
        if (M) { const a = X, b = Y, c = Z; X = M[0] * a + M[1] * b + M[2] * c; Y = M[3] * a + M[4] * b + M[5] * c; Z = M[6] * a + M[7] * b + M[8] * c; U = M[0] * dx + M[1] * dy + M[2] * dz; V = M[3] * dx + M[4] * dy + M[5] * dz; Q = M[6] * dx + M[7] * dy + M[8] * dz; }
        X /= p.rx; Y /= p.ry; Z /= p.rz; U /= p.rx; V /= p.ry; Q /= p.rz;
        const a = U * U + V * V + Q * Q, b = X * U + Y * V + Z * Q, c = X * X + Y * Y + Z * Z - 1, q = b * b - a * c;
        if (q < 0) return Infinity;
        const t = (-b - Math.sqrt(q)) / a;
        let nx = (X + U * t) / p.rx, ny = (Y + V * t) / p.ry, nz = (Z + Q * t) / p.rz;
        if (M) { const u = nx, v = ny, w = nz; nx = M[0] * u + M[3] * v + M[6] * w; ny = M[1] * u + M[4] * v + M[7] * w; nz = M[2] * u + M[5] * v + M[8] * w; }
        const l = Math.hypot(nx, ny, nz) || 1;
        n[0] = nx / l; n[1] = ny / l; n[2] = nz / l;
        return t;
    };
    const HIT = {b: hitBox, c: hitCyl, k: hitCone, e: hitBall};

    /* ---------------------------------------------------------------- paint. 'kind:#hex' picks a finish */
    const H2 = (x, y) => FL.hash2(x | 0, y | 0);
    const FINISH = {
        glass: (c, x, y, z, a, b, u) => { const g = 0.72 + 0.5 * Math.max(0, u) + (Math.abs((x + y * 0.6 + z * 1.3) % 9) < 1.6 ? 0.34 : 0); return [c[0] * g, c[1] * g, c[2] * g]; },
        chrome: (c, x, y, z, a, b, u) => { const g = u > 0.5 ? 1.25 : u > 0.05 ? 0.95 : 0.55 + ((z * 1.7 | 0) & 1) * 0.35; return [c[0] * g, c[1] * g, c[2] * g * 1.04]; },
        corr: (c, x, y, z, a, b, u) => { const g = u > 0.7 ? 1 : ((Math.abs(a) > 0.5 ? y : x) + 400) % 2.6 < 1.1 ? 0.84 : 1.05; return [c[0] * g, c[1] * g, c[2] * g]; },
        tin: (c, x, y, z, a, b, u) => { const g = ((Math.abs(b) > Math.abs(a) ? x : y) + 400) % 3 < 1 ? 0.88 : 1.04; return [c[0] * g, c[1] * g, c[2] * g]; },
        win: (c, x, y, z, a, b, u) => { if (u > 0.5) return c.map(v => v * 0.8); const s = Math.abs(a) > 0.5 ? y : x, i = Math.floor((s + 400) / 3.4), j = Math.floor(z / 4.2), fx = (s + 400) / 3.4 - i, fz = z / 4.2 - j; if (fx < 0.26 || fz < 0.34) return c; return H2(i * 7 + (a > 0 ? 3 : 0), j) < 0.3 ? [255, 226, 150] : [92, 122, 142]; },
        glasswall: (c, x, y, z, a, b, u) => { if (u > 0.5) return [150, 160, 166]; const j = (z + 1) % 4.6, s = (Math.abs(a) > 0.5 ? y : x) + 400; if (j < 0.8 || s % 5.2 < 0.6) return c.map(v => v * 0.62); const g = 0.85 + 0.35 * H2((s / 5.2) | 0, z / 4.6); return c.map(v => v * g); },
        brick: (c, x, y, z) => { const j = Math.floor(z / 1.7), s = x + y + (j & 1) * 1.6; return (z % 1.7 + 1.7) % 1.7 < 0.42 || ((s % 3.2) + 3.2) % 3.2 < 0.42 ? c.map(v => v * 1.18) : c; },
        board: (c, x, y, z) => ((z % 2.2) + 2.2) % 2.2 < 0.5 ? c.map(v => v * 0.78) : c,
        tile: (c, x, y, z, a, b) => { const s = Math.abs(a) > Math.abs(b) ? y : x; return ((z % 1.9) + 1.9) % 1.9 < 0.5 ? c.map(v => v * 0.76) : ((s + 400) % 2.4) < 0.5 ? c.map(v => v * 0.9) : c; },
        pallet: (c, x, y, z) => ((z % 4) + 4) % 4 < 0.9 ? c.map(v => v * 0.6) : ((x + 400) % 5) < 0.6 || ((y + 400) % 5) < 0.6 ? c.map(v => v * 0.8) : c,
        rock: (c, x, y, z) => { const g = 0.72 + 0.56 * FL.noise(x * 0.42 + 30, y * 0.42 + z * 0.6); return c.map(v => v * g); },
        leaf: (c, x, y, z) => { const g = 0.62 + 0.76 * FL.noise(x * 0.9 + 60, y * 0.9 + z * 0.9 + 60); return [c[0] * g, c[1] * g, c[2] * g * 0.95]; },
        wool: (c, x, y, z) => { const g = 0.8 + 0.34 * FL.noise(x * 1.2 + 60, y * 1.2 + z * 1.1 + 60); return c.map(v => v * g); },
        glow: c => c, flat: c => c
    };
    const mats = {};
    const paint = function (m, pal) {
        if (pal && pal[m]) m = pal[m];
        if (mats[m]) return mats[m];
        const i = m.indexOf(':'), kind = i > 0 ? m.slice(0, i) : '', hex = i > 0 ? m.slice(i + 1) : m;
        if (pal && pal[hex]) return paint((kind ? kind + ':' : '') + pal[hex]);
        if (hex[0] !== '#') throw new Error('no such paint: ' + m);
        return mats[m] = {c: rgb(hex), f: FINISH[kind] || null, glow: kind === 'glow', shine: kind === 'glass' || kind === 'chrome'};
    };

    /* ---------------------------------------------------------------- light it and shoot it
     * o: yaw (0 faces right, a quarter turn faces you), pitch (how far above the camera is), s: pixels to a unit, ss: samples across a pixel */
    F.LIGHT = (() => { const l = Math.hypot(-0.62, 0.34, 0.78); return [-0.62 / l, 0.34 / l, 0.78 / l]; })();
    F.shoot = function (model, o) {
        o = Object.assign({yaw: 0, pitch: 0.7, s: 1, ss: 3, shadow: 0.42, line: 0, pal: null, amb: 0.44, tint: null}, o);
        const c = Math.cos(o.yaw), s = Math.sin(o.yaw), cp = Math.cos(o.pitch), sp = Math.sin(o.pitch), rot = v => [v[0] * c + v[1] * s, -v[0] * s + v[1] * c, v[2]];
        const right = rot([1, 0, 0]), down = rot([0, sp, -cp]), dir = rot([0, -cp, -sp]), L = rot(o.light || F.LIGHT);
        const proj = (x, y, z) => [x * right[0] + y * right[1], x * down[0] + y * down[1] + z * down[2]];
        // how big is it, shadow included
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        const B = model.map(p => { let a = 1e9, b = 1e9, d = -1e9, e = -1e9; for (let i = 0; i < 8; i++) { const X = i & 1 ? p.x1 : p.x0, Y = i & 2 ? p.y1 : p.y0, Z = i & 4 ? p.z1 : p.z0, q = proj(X, Y, Z); a = Math.min(a, q[0]); b = Math.min(b, q[1]); d = Math.max(d, q[0]); e = Math.max(e, q[1]); if (o.shadow) { const k = Math.max(0, Z) / L[2], g = proj(X - L[0] * k, Y - L[1] * k, 0); x0 = Math.min(x0, g[0]); y0 = Math.min(y0, g[1]); x1 = Math.max(x1, g[0]); y1 = Math.max(y1, g[1]); } } x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, d); y1 = Math.max(y1, e); return [a, b, d, e]; });
        const S = o.s, pad = 2, W = Math.max(1, Math.ceil((x1 - x0) * S) + pad * 2), H = Math.max(1, Math.ceil((y1 - y0) * S) + pad * 2), ox = Math.round(-x0 * S) + pad, oy = Math.round(-y0 * S) + pad;
        const k = o.ss, w = W * k, h = H * k, Z = new Float32Array(w * h).fill(Infinity), id = new Int16Array(w * h).fill(-1), Nn = new Float32Array(w * h * 3), far = 4000, inv = 1 / (S * k);
        model.forEach((p, i) => {
            const hit = HIT[p.t], b = B[i], ax = Math.max(0, Math.floor((b[0] * S + ox) * k) - 1), ay = Math.max(0, Math.floor((b[1] * S + oy) * k) - 1), bx = Math.min(w - 1, Math.ceil((b[2] * S + ox) * k) + 1), by = Math.min(h - 1, Math.ceil((b[3] * S + oy) * k) + 1);
            for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
                const u = (x + 0.5) * inv - ox / S, v = (y + 0.5) * inv - oy / S;
                const t = hit(p, right[0] * u + down[0] * v - dir[0] * far, right[1] * u + down[1] * v - dir[1] * far, down[2] * v - dir[2] * far, dir[0], dir[1], dir[2]), q = y * w + x;
                if (t < Z[q]) { Z[q] = t; id[q] = i; Nn[q * 3] = n[0]; Nn[q * 3 + 1] = n[1]; Nn[q * 3 + 2] = n[2]; }
            }
        });
        const dark = (x, y, z, skip) => { for (let i = 0; i < model.length; i++) { const p = model[i]; if (p.noshade || i === skip && p.t === 'e') continue; const t = HIT[p.t](p, x, y, z, L[0], L[1], L[2]); if (t < Infinity && t > 0.05) return true; } return false; };
        const P = model.map(p => paint(p.m, o.pal)), out = new Uint8ClampedArray(W * H * 4), step = k > 2 ? 2 : 1;
        for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
            let r = 0, g = 0, b = 0, a = 0, sh = 0, sn = 0;
            for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
                const q = (Y * k + j) * w + X * k + i, m = id[q], u = (X * k + i + 0.5) * inv - ox / S, v = (Y * k + j + 0.5) * inv - oy / S;
                if (m < 0) {
                    if (!o.shadow || i % step || j % step) continue;
                    sn++;
                    const oz = down[2] * v - dir[2] * far, t = -oz / dir[2];
                    if (dark(right[0] * u + down[0] * v - dir[0] * far + dir[0] * t, right[1] * u + down[1] * v - dir[1] * far + dir[1] * t, 0.02, -1)) sh++;
                    continue;
                }
                const t = Z[q] - 0.02, x = right[0] * u + down[0] * v - dir[0] * far + dir[0] * t, y = right[1] * u + down[1] * v - dir[1] * far + dir[1] * t, z = down[2] * v - dir[2] * far + dir[2] * t, nx = Nn[q * 3], ny = Nn[q * 3 + 1], nz = Nn[q * 3 + 2], M = P[m], col = M.f ? M.f(M.c, x, y, z, nx, ny, nz) : M.c;
                a++;
                if (M.glow) { r += col[0]; g += col[1]; b += col[2]; continue; }
                const nl = nx * L[0] + ny * L[1] + nz * L[2], lit = nl > 0.02 && !dark(x + nx * 0.06, y + ny * 0.06, z + nz * 0.06, m) ? nl : 0;
                const am = o.amb * (0.82 + 0.18 * Math.min(1, Math.max(0, z) / 7)) * (0.86 + 0.14 * nz), di = 0.8 * lit;
                let R = col[0] * (am * 0.94 + di * 1.04), G = col[1] * (am * 0.98 + di), Bl = col[2] * (am * 1.14 + di * 0.9);
                if (M.shine && lit) { const hx = L[0] - dir[0], hy = L[1] - dir[1], hz = L[2] - dir[2], l = Math.hypot(hx, hy, hz), f = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / l), 18) * 150; R += f; G += f; Bl += f; }
                r += R; g += G; b += Bl;
            }
            const q = (Y * W + X) * 4, full = k * k;
            if (a * 2 >= full) {
                const d = BAYER[(Y & 3) << 2 | X & 3] * 9;
                out[q] = r / a + d; out[q + 1] = g / a + d; out[q + 2] = b / a + d; out[q + 3] = 255;
            } else if (sn && sh) { out[q] = 12; out[q + 1] = 10; out[q + 2] = 22; out[q + 3] = 255 * o.shadow * sh / sn; }
        }
        if (o.line) { const edge = []; for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) { const q = (Y * W + X) * 4; if (out[q + 3] === 255) continue; if (X && out[q - 1] === 255 || X < W - 1 && out[q + 7] === 255 || Y && out[q - W * 4 + 3] === 255 || Y < H - 1 && out[q + W * 4 + 3] === 255) edge.push(q); } edge.forEach(q => { out[q] = 22; out[q + 1] = 16; out[q + 2] = 14; out[q + 3] = Math.max(out[q + 3], 255 * o.line); }); }
        return {w: W, h: H, ox, oy, d: out};
    };
    /* Trim a buffer to what is drawn in it. */
    F.trim = function (b) { let x0 = b.w, y0 = b.h, x1 = -1, y1 = -1; for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (b.d[(y * b.w + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (x1 < 0) return b; const w = x1 - x0 + 1, h = y1 - y0 + 1, d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) d.set(b.d.subarray(((y + y0) * b.w + x0) * 4, ((y + y0) * b.w + x1 + 1) * 4), y * w * 4); return {w, h, ox: b.ox - x0, oy: b.oy - y0, d}; };
})(typeof globalThis !== 'undefined' ? globalThis : window);
