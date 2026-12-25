/* The sewing box. Every model in the game is cut out here: balls, tubes, ribbons, frills, puffy stars, and
 * soft blobs that melt into each other. Nothing is loaded from anywhere. */
(function () {
    'use strict';
    const WL = window.WL, {V, Q, M, TAU} = WL;
    const KIND = WL.KIND = {matte: 0, hair: 1, gloss: 2, metal: 3, gem: 4, skin: 5, silk: 6, glow: 7, eye: 8};

    /* ---------------------------------------------------------------- flat outlines: [[x, y], ...], going anticlockwise */
    const O = WL.Outline = {
        /* n points, tips softened by k */
        star: (n, r, q, k) => { const p = [], N = n * 2, seg = 5; k = k === undefined ? 0.34 : k; for (let i = 0; i < N; i++) { const at = j => { const a = j / N * TAU + Math.PI / 2, s = (j + N) % 2 ? r * q : r; return [Math.cos(a) * s, Math.sin(a) * s]; }, a = at(i - 1), b = at(i), c = at(i + 1), kk = i % 2 ? k * 0.8 : k, s = [b[0] + (a[0] - b[0]) * kk, b[1] + (a[1] - b[1]) * kk], e = [b[0] + (c[0] - b[0]) * kk, b[1] + (c[1] - b[1]) * kk]; for (let j = 0; j <= seg; j++) { const t = j / seg, u = 1 - t; p.push([u * u * s[0] + 2 * u * t * b[0] + t * t * e[0], u * u * s[1] + 2 * u * t * b[1] + t * t * e[1]]); } } return p; },
        heart: (r, n) => { const p = []; n = n || 36; for (let i = 0; i < n; i++) { const t = i / n * TAU, x = 16 * Math.pow(Math.sin(t), 3), y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); p.push([-x / 16 * r, (y + 2.2) / 16 * r]); } return p; },
        circle: (r, n) => { const p = []; n = n || 28; for (let i = 0; i < n; i++) p.push([Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r]); return p; },
        /* a cherry petal: pointed at the bottom, notched at the top */
        petal: (w, h, notch, seg) => { const p = [], n = seg || 12; notch = notch === undefined ? 0.16 : notch; for (let i = 0; i <= n; i++) { const t = i / n, x = Math.sin(Math.PI * Math.pow(t, 0.72)) * w * (0.55 + 0.45 * t); p.push([x * (t > 0.97 ? 0.4 : 1), t * h]); } p.push([0, h * (1 - notch)]); for (let i = n; i > 0; i--) { const t = i / n, x = Math.sin(Math.PI * Math.pow(t, 0.72)) * w * (0.55 + 0.45 * t); p.push([-x * (t > 0.97 ? 0.4 : 1), t * h]); } return p; },
        leaf: (w, h) => { const p = [], n = 12; for (let i = 0; i < n; i++) { const t = i / n; p.push([Math.sin(Math.PI * Math.pow(t, 0.8)) * w, t * h]); } for (let i = n; i > 0; i--) { const t = i / n; p.push([-Math.sin(Math.PI * Math.pow(t, 0.8)) * w, t * h]); } return p; },
        /* half a bow, knot at the origin, loop out along +x */
        loop: (l, h, droop) => { const p = [], n = 26, d = droop || 0; for (let i = 0; i < n; i++) { const t = i / n * TAU, c = Math.cos(t), s = Math.sin(t), x = (1 - c) / 2, bulge = Math.pow(x, 0.62) * (1 - 0.18 * Math.pow(x, 5)); p.push([l * (0.03 + x * 0.97), -s * h * bulge * 0.98 + d * l * x * x + (s > 0 ? -h * 0.05 : h * 0.05) * (1 - x)]); } return p; },
        flower: (r, n, q) => { const p = [], N = n * 10; for (let i = 0; i < N; i++) { const a = i / N * TAU + Math.PI / 2, k = Math.pow(Math.abs(Math.cos(a * n / 2 - Math.PI / 2 * (n / 2))), 0.55); p.push([Math.cos(a) * r * (q + (1 - q) * k), Math.sin(a) * r * (q + (1 - q) * k)]); } return p; },
        round: (w, h, r) => { const p = [], c = [[w - r, h - r, 0], [-w + r, h - r, 1], [-w + r, -h + r, 2], [w - r, -h + r, 3]]; c.forEach(q => { for (let i = 0; i <= 5; i++) { const a = (q[2] + i / 5) * Math.PI / 2; p.push([q[0] + Math.cos(a) * r, q[1] + Math.sin(a) * r]); } }); return p; },
        scale: (p, sx, sy) => p.map(q => [q[0] * sx, q[1] * (sy === undefined ? sx : sy)])
    };

    const q4 = (x, y, z) => ((Math.round(x * 5000) * 73856093) ^ (Math.round(y * 5000) * 19349663) ^ (Math.round(z * 5000) * 83492791)) | 0;

    class Mesh {
        constructor() {
            this.P = []; this.N = []; this.L = []; this.C = []; this.U = []; this.K = []; this.T = []; this.B = []; this.W = []; this.I = [];
            this.mat = null; this.neg = false; this.stack = [];
            this.pen = {col: [1, 1, 1], glow: 0, ao: 1, kind: 0, tex: 0, sway: 0, line: 1, bone: 0, uv: null};
        }
        get count() { return this.P.length / 3; }
        /* Change the pen. col: '#hex' | [r,g,b] | (x,y,z,u,v) => [r,g,b]. bone: n | (p,u,v) => [b,w,b,w...] */
        set(o) { for (const k in o) this.pen[k] = k === 'col' && typeof o[k] === 'string' ? WL.rgb(o[k]) : k === 'kind' && typeof o[k] === 'string' ? KIND[o[k]] : o[k]; return this; }
        /* Do something with a different pen, then put it back. */
        with(o, f) { const old = this.pen; this.pen = Object.assign({}, old); this.set(o); f(this); this.pen = old; return this; }
        push(m) { this.stack.push([this.mat, this.neg]); this.mat = this.mat ? M.mul(this.mat, m) : m; const d = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]); if (d < 0) this.neg = !this.neg; return this; }
        pop() { [this.mat, this.neg] = this.stack.pop(); return this; }
        at(x, y, z, rx, ry, rz, s, f) { if (typeof s === 'function') { f = s; s = 1; } if (typeof rx === 'function') { f = rx; rx = ry = rz = 0; s = 1; } this.push(M.at(x, y, z, rx, ry, rz, s)); f(this); return this.pop(); }
        /* Both sides: f(side, name) with side -1 (her right) mirrored from +1 (her left). */
        both(f) { f(1, 'L'); this.push(M.trs([0, 0, 0], [0, 0, 0, 1], [-1, 1, 1])); f(-1, 'R'); return this.pop(); }

        v(x, y, z, u, v, t) {
            const p = this.pen, m = this.mat;
            let X = x, Y = y, Z = z;
            if (m) { X = m[0] * x + m[4] * y + m[8] * z + m[12]; Y = m[1] * x + m[5] * y + m[9] * z + m[13]; Z = m[2] * x + m[6] * y + m[10] * z + m[14]; }
            this.P.push(X, Y, Z); this.N.push(0, 1, 0); this.L.push(0, 1, 0, typeof p.line === 'function' ? p.line(u, v) : p.line);
            const c = typeof p.col === 'function' ? p.col(x, y, z, u, v) : p.col, g = typeof p.glow === 'function' ? p.glow(x, y, z, u, v) : p.glow;
            this.C.push(c[0], c[1], c[2], g);
            const q = p.uv; if (q) this.U.push(q[0] + (q[2] - q[0]) * u, q[1] + (q[3] - q[1]) * v); else this.U.push(u, v);
            this.K.push(Math.round((typeof p.ao === 'function' ? p.ao(x, y, z, u, v) : p.ao) * 255), p.kind, p.tex, Math.round((typeof p.sway === 'function' ? p.sway(x, y, z, u, v) : p.sway) * 255));
            if (t) { const d = m ? M.dir(m, t) : t, l = Math.hypot(d[0], d[1], d[2]) || 1; this.T.push(d[0] / l, d[1] / l, d[2] / l); } else this.T.push(0, 1, 0);
            const b = typeof p.bone === 'function' ? p.bone([X, Y, Z], u, v) : null;
            if (b) { let s = 0; for (let i = 1; i < b.length; i += 2) s += b[i]; s = s || 1; for (let i = 0; i < 4; i++) { this.B.push(b[i * 2] || 0); this.W.push(b[i * 2 + 1] ? b[i * 2 + 1] / s : 0); } } else { this.B.push(p.bone || 0, 0, 0, 0); this.W.push(1, 0, 0, 0); }
            return this.P.length / 3 - 1;
        }
        f(a, b, c) { this.I.push(a, b, c); }
        quad(a, b, c, d) { this.I.push(a, b, c, a, c, d); }

        /* Work out normals for everything added since vertex v0 / index i0.
         * o.crease: corners sharper than this many degrees stay sharp. o.face: which way is out, for flat things. o.keep: normals already set. */
        seal(v0, i0, o) {
            o = o || {};
            const P = this.P, I = this.I, N = this.N, L = this.L, n = P.length / 3 - v0, id = new Int32Array(n), heads = new Map();
            let groups = 0; const next = new Int32Array(n).fill(-1), first = [];
            for (let i = 0; i < n; i++) {
                const a = (v0 + i) * 3, h = q4(P[a], P[a + 1], P[a + 2]); let g = heads.get(h), got = -1;
                while (g !== undefined && g !== -1) { const b = (v0 + first[g]) * 3; if (Math.abs(P[a] - P[b]) + Math.abs(P[a + 1] - P[b + 1]) + Math.abs(P[a + 2] - P[b + 2]) < 6e-4) { got = g; break; } g = next[g]; }
                if (got < 0) { got = groups++; first.push(i); next[got] = heads.has(h) ? heads.get(h) : -1; heads.set(h, got); }
                id[i] = got;
            }
            // which way round
            let vol = 0, cx = 0, cy = 0, cz = 0;
            for (let i = 0; i < n; i++) { const a = (v0 + i) * 3; cx += P[a]; cy += P[a + 1]; cz += P[a + 2]; } cx /= n; cy /= n; cz /= n;
            const fn = [], nf = (I.length - i0) / 3;
            for (let t = 0; t < nf; t++) {
                const a = I[i0 + t * 3] * 3, b = I[i0 + t * 3 + 1] * 3, c = I[i0 + t * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
                const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; fn.push(x, y, z);
                vol += o.face ? 0 : x * (P[a] - cx) + y * (P[a + 1] - cy) + z * (P[a + 2] - cz);
            }
            if (o.face) { let f = o.face; if (this.mat) f = M.dir(this.mat, f); for (let t = 0; t < nf; t++) vol += fn[t * 3] * f[0] + fn[t * 3 + 1] * f[1] + fn[t * 3 + 2] * f[2]; }
            if (vol < 0 !== !!o.inside) { for (let t = 0; t < nf; t++) { const j = i0 + t * 3, k = I[j + 1]; I[j + 1] = I[j + 2]; I[j + 2] = k; fn[t * 3] *= -1; fn[t * 3 + 1] *= -1; fn[t * 3 + 2] *= -1; } }
            const acc = new Float64Array(groups * 3);
            for (let t = 0; t < nf; t++) for (let k = 0; k < 3; k++) { const g = id[I[i0 + t * 3 + k] - v0] * 3; acc[g] += fn[t * 3]; acc[g + 1] += fn[t * 3 + 1]; acc[g + 2] += fn[t * 3 + 2]; }
            for (let g = 0; g < groups; g++) { const l = Math.hypot(acc[g * 3], acc[g * 3 + 1], acc[g * 3 + 2]) || 1; acc[g * 3] /= l; acc[g * 3 + 1] /= l; acc[g * 3 + 2] /= l; }
            for (let i = 0; i < n; i++) { const g = id[i] * 3, a = (v0 + i) * 3, b = (v0 + i) * 4; L[b] = acc[g]; L[b + 1] = acc[g + 1]; L[b + 2] = acc[g + 2]; if (!o.keep) { N[a] = acc[g]; N[a + 1] = acc[g + 1]; N[a + 2] = acc[g + 2]; } }
            if (o.crease !== undefined) {
                const cos = Math.cos(o.crease * Math.PI / 180), at = Array.from({length: groups}, () => []), un = [];
                for (let t = 0; t < nf; t++) { const l = Math.hypot(fn[t * 3], fn[t * 3 + 1], fn[t * 3 + 2]) || 1; un.push(fn[t * 3] / l, fn[t * 3 + 1] / l, fn[t * 3 + 2] / l); for (let k = 0; k < 3; k++) at[id[I[i0 + t * 3 + k] - v0]].push(t); }
                const used = new Map();
                for (let t = 0; t < nf; t++) for (let k = 0; k < 3; k++) {
                    const j = i0 + t * 3 + k, vi = I[j]; let x = 0, y = 0, z = 0;
                    at[id[vi - v0]].forEach(s => { if (un[s * 3] * un[t * 3] + un[s * 3 + 1] * un[t * 3 + 1] + un[s * 3 + 2] * un[t * 3 + 2] > cos) { x += fn[s * 3]; y += fn[s * 3 + 1]; z += fn[s * 3 + 2]; } });
                    const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
                    let list = used.get(vi); if (!list) { used.set(vi, list = [[x, y, z, vi]]); N[vi * 3] = x; N[vi * 3 + 1] = y; N[vi * 3 + 2] = z; continue; }
                    const hit = list.find(q => q[0] * x + q[1] * y + q[2] * z > 0.995);
                    if (hit) { I[j] = hit[3]; continue; }
                    const nv = this.copy(vi); N[nv * 3] = x; N[nv * 3 + 1] = y; N[nv * 3 + 2] = z; list.push([x, y, z, nv]); I[j] = nv;
                }
            }
            /* hair and leaves shade as if they were one round thing */
            if (o.sphere) { const s = o.sphere; for (let i = v0; i < P.length / 3; i++) { const d = V.norm([P[i * 3] - s[0], P[i * 3 + 1] - s[1], P[i * 3 + 2] - s[2]]), r = V.norm(V.lerp([N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], d, s[3])); N[i * 3] = r[0]; N[i * 3 + 1] = r[1]; N[i * 3 + 2] = r[2]; } }
            return this;
        }
        copy(i) {
            const n = this.P.length / 3, c = (a, k) => { for (let j = 0; j < k; j++) a.push(a[i * k + j]); };
            c(this.P, 3); c(this.N, 3); c(this.L, 4); c(this.C, 4); c(this.U, 2); c(this.K, 4); c(this.T, 3); c(this.B, 4); c(this.W, 4); return n;
        }
        /* The other side of a piece of cloth: same shape, facing in, a hair's breadth behind. */
        lining(v0, i0, col, gap) {
            const n = this.P.length / 3, m = this.I.length, map = i => i - v0 + n; gap = gap === undefined ? 0.004 : gap; if (col) col = WL.rgb(col);
            for (let i = v0; i < n; i++) { const k = this.copy(i); for (let j = 0; j < 3; j++) { this.P[k * 3 + j] -= this.N[i * 3 + j] * gap; this.N[k * 3 + j] *= -1; this.L[k * 4 + j] = -this.L[i * 4 + j]; } if (col) { this.C[k * 4] = col[0]; this.C[k * 4 + 1] = col[1]; this.C[k * 4 + 2] = col[2]; this.K[k * 4 + 2] = 0; } this.K[k * 4] = Math.round(this.K[i * 4] * 0.72); }
            for (let i = i0; i < m; i += 3) this.I.push(map(this.I[i]), map(this.I[i + 2]), map(this.I[i + 1]));
            return this;
        }

        /* A sheet: f(u, v) => [x, y, z]. o.two: cloth, seen from both sides (o.inner: lining colour). o.wrap: u joins up. */
        grid(nu, nv, f, o) {
            o = o || {}; const v0 = this.count, i0 = this.I.length, w = nu + 1;
            for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(o.wrap && i === nu ? 0 : u, v, i, j); this.v(p[0], p[1], p[2], u, v, o.tanf && o.tanf(u, v, i, j)); }
            for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = v0 + j * w + i; this.quad(a, a + 1, a + w + 1, a + w); }
            this.seal(v0, i0, o);
            if (o.two) {
                // ink runs round open edges too, so work out which way is off the edge
                const P = this.P, n0 = v0, off = new Map(), edge = (i, j) => { const d = V.norm([P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]]), q = off.get(i); off.set(i, q ? V.norm(V.add(q, d)) : d); };
                for (let i = 0; i <= nu; i++) { edge(v0 + nv * w + i, v0 + (nv - 1) * w + i); if (o.top) edge(v0 + i, v0 + w + i); }
                if (!o.wrap) for (let j = 0; j <= nv; j++) { edge(v0 + j * w, v0 + j * w + 1); edge(v0 + j * w + nu, v0 + j * w + nu - 1); }
                const many = this.count - n0; this.lining(v0, i0, o.inner, o.gap);
                off.forEach((d, i) => [i, i + many].forEach(k => { const L = this.L, m = V.norm([L[k * 4] * 0.4 + d[0], L[k * 4 + 1] * 0.4 + d[1], L[k * 4 + 2] * 0.4 + d[2]]); L[k * 4] = m[0]; L[k * 4 + 1] = m[1]; L[k * 4 + 2] = m[2]; }));
            }
            return this;
        }
        ball(x, y, z, rx, ry, rz, o) { o = o || {}; if (ry === undefined) ry = rz = rx; const a = o.from || 0, b = o.to || 1; return this.grid(o.seg || 14, o.rows || Math.max(6, Math.round((o.seg || 14) * 0.7)), (u, v) => { const p = u * TAU, t = (a + (b - a) * v) * Math.PI, s = Math.sin(t); return [x + Math.sin(p) * s * rx, y + Math.cos(t) * ry, z + Math.cos(p) * s * rz]; }, Object.assign({wrap: true}, o)); }
        /* Spin a profile [[r, y], ...] round the y axis. o.wave(angle, t, r) => r. */
        lathe(prof, o) {
            o = o || {}; const n = o.rows || (o.sharp ? prof.length - 1 : (prof.length - 1) * 3), pts = o.sharp ? prof : WL.curve(prof, n), sx = o.sx || 1, sz = o.sz || 1;
            return this.grid(o.seg || 20, pts.length - 1, (u, v, i, j) => { const a = u * TAU, p = pts[j === undefined ? Math.round(v * (pts.length - 1)) : j]; let r = Math.max(0, p[0]), y = p[1]; if (o.wave) { const w = o.wave(a, v, r, y); if (w.length) { r = w[0]; y = w[1]; } else r = w; } return [Math.sin(a) * r * sx, y, Math.cos(a) * r * sz]; }, Object.assign({wrap: true}, o));
        }
        /* A tube along a curve. r: n | t => n | t => [across, through]. o.up: which way "through" points. o.cap: rounded ends. */
        tube(path, r, o) {
            o = o || {}; const n = o.n || Math.max(4, (path.length - 1) * 4), pts = o.raw ? path : WL.curve(path, n), N = pts.length - 1, seg = o.seg || 8, rf = typeof r === 'function' ? r : () => r, rings = [];
            let up = o.up ? V.norm(o.up) : null;
            for (let i = 0; i <= N; i++) {
                const d = V.norm(V.sub(pts[Math.min(N, i + 1)], pts[Math.max(0, i - 1)]));
                if (o.upf) up = V.norm(o.upf(pts[i], i / N)); else if (!up) up = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1];
                const side = V.norm(V.cross(up, d)), nor = V.cross(d, side); if (!o.up && !o.upf) up = nor;
                const q = rf(i / N), w = q.length ? q[0] : q, h = q.length ? q[1] : q, tw = o.twist ? o.twist(i / N) : 0, c = Math.cos(tw), s = Math.sin(tw);
                rings.push([pts[i], V.add(V.mul(side, c), V.mul(nor, s)), V.add(V.mul(nor, c), V.mul(side, -s)), w, h, i / N, d]);
            }
            if (o.cap) {
                const add = (k, sg) => { const g = rings[k], out = []; for (let i = 1; i <= 3; i++) { const a = i / 3 * Math.PI / 2, b = Math.cos(a), e = Math.min(g[3], g[4]) * (o.capK || 1); out.push([V.mad(g[0], g[6], sg * Math.sin(a) * e), g[1], g[2], g[3] * b, g[4] * b, g[5], g[6]]); } return out; };
                const a = o.cap === 'end' ? [] : add(0, -1).reverse(), b = o.cap === 'start' ? [] : add(rings.length - 1, 1); rings.unshift(...a); rings.push(...b);
            }
            const sec = o.section || (a => [Math.cos(a), Math.sin(a)]);
            return this.grid(seg, rings.length - 1, (u, v, i, j) => { const k = j === undefined ? v * (rings.length - 1) : j, g = rings[Math.round(k)], s = sec(u * TAU, g[5]); return [g[0][0] + g[1][0] * s[0] * g[3] + g[2][0] * s[1] * g[4], g[0][1] + g[1][1] * s[0] * g[3] + g[2][1] * s[1] * g[4], g[0][2] + g[1][2] * s[0] * g[3] + g[2][2] * s[1] * g[4]]; }, Object.assign({wrap: true}, o, {tanf: (u, v, i, j) => rings[j][6]}));
        }
        /* A flat strip of ribbon along a curve. w: n | t => n. o.side: which way is across (default: level). o.fork: swallowtail end. */
        strip(path, w, o) {
            o = o || {}; const n = o.n || Math.max(4, (path.length - 1) * 4), pts = WL.curve(path, n), wf = typeof w === 'function' ? w : () => w, rows = pts.map((p, i) => { const d = V.norm(V.sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)])); let s = o.side ? (typeof o.side === 'function' ? o.side(i / n) : o.side) : V.cross([0, 1, 0], d); s = V.norm(V.sub(s, V.mul(d, V.dot(s, d)))); return [p, s, wf(i / n), d]; }), c = o.across || 2;
            return this.grid(c, n, (u, v, i, j) => { const g = rows[j === undefined ? Math.round(v * n) : j], k = (u - 0.5) * 2, fork = o.fork && v > 0.999 ? (1 - Math.abs(k)) * -o.fork : 0, cup = o.cup ? o.cup * (1 - k * k) * g[2] : 0, nn = V.cross(g[3], g[1]); return [g[0][0] + g[1][0] * k * g[2] + g[3][0] * fork + nn[0] * cup, g[0][1] + g[1][1] * k * g[2] + g[3][1] * fork + nn[1] * cup, g[0][2] + g[1][2] * k * g[2] + g[3][2] * fork + nn[2] * cup]; }, Object.assign({two: true, top: true}, o));
        }
        /* A flat outline, inflated like a cushion. Lies in the xy plane, puffed along z. o.back: how puffy behind (default the same) */
        puff(pts, depth, o) {
            o = o || {}; const c = o.c || [0, 0], S = o.rings || [1, 0.94, 0.8, 0.55, 0.27, 0], n = pts.length, v0 = this.count, i0 = this.I.length, k = o.k || 2.2, back = o.back === undefined ? depth : o.back;
            let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; pts.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
            const side = (z, dir) => {
                const base = this.count;
                S.forEach(s => { if (s === 0) this.v(c[0], c[1], z + (o.lift ? o.lift(c[0], c[1]) : 0), (c[0] - x0) / (x1 - x0), 1 - (c[1] - y0) / (y1 - y0)); else pts.forEach((p, i) => { const x = c[0] + (p[0] - c[0]) * s, y = c[1] + (p[1] - c[1]) * s, e = Math.pow(1 - Math.pow(s, k), 1 / k) * (o.fold ? o.fold(i / n, s, x, y) : 1); this.v(x, y, z * e + (o.lift ? o.lift(x, y) : 0), (x - x0) / (x1 - x0), 1 - (y - y0) / (y1 - y0)); }); });
                for (let r = 0; r < S.length - 1; r++) for (let i = 0; i < n; i++) { const a = base + r * n + i, b = base + r * n + (i + 1) % n; if (S[r + 1] === 0) dir > 0 ? this.f(a, b, base + (r + 1) * n) : this.f(b, a, base + (r + 1) * n); else { const d = a + n, e = b + n; dir > 0 ? this.quad(a, b, e, d) : this.quad(b, a, d, e); } }
            };
            side(depth, 1); if (back !== null) side(-back, -1);
            return this.seal(v0, i0, back === null ? Object.assign({face: [0, 0, 1]}, o) : o);
        }
        /* A box with soft corners. o.bend: move every point afterwards. */
        box(w, h, d, r, o) {
            o = o || {}; const v0 = this.count, i0 = this.I.length, H = [w / 2, h / 2, d / 2]; r = Math.min(r === undefined ? 0.02 : r, H[0], H[1], H[2]);
            const cuts = k => { const e = H[k] - r, m = o.split || 1, l = []; if (r > 1e-5) l.push(-H[k]); for (let i = 0; i <= m; i++) l.push(-e + 2 * e * i / m); if (r > 1e-5) l.push(H[k]); return l; };
            const face = (a, b, c, sg, odd) => {
                const A = cuts(a), B = cuts(b), base = this.count, n = A.length;
                B.forEach((bv, j) => A.forEach((av, i) => { const q = [0, 0, 0]; q[a] = av; q[b] = bv; q[c] = sg * H[c]; const k = q.map((v, x) => WL.clamp(v, -H[x] + r, H[x] - r)), e = V.sub(q, k), l = V.len(e), s = l > 1e-9 ? r / l : 0; let g = V.mad(k, e, s); if (o.bend) g = o.bend(g); this.v(g[0] + (o.x || 0), g[1] + (o.y || 0), g[2] + (o.z || 0), i / (n - 1), 1 - j / (B.length - 1)); }));
                for (let j = 0; j < B.length - 1; j++) for (let i = 0; i < n - 1; i++) { const p = base + j * n + i; sg * odd > 0 ? this.quad(p, p + 1, p + n + 1, p + n) : this.quad(p, p + n, p + n + 1, p + 1); }
            };
            [1, -1].forEach(s => { face(0, 1, 2, s, 1); face(2, 1, 0, s, -1); face(0, 2, 1, s, -1); });
            return this.seal(v0, i0, Object.assign({crease: r > 1e-5 ? 50 : 20}, o));
        }
        /* A gathered frill. ring(a) => [point, along (the way it hangs), out]. */
        frill(ring, h, amp, waves, o) { o = o || {}; const seg = o.seg || waves * 5, a0 = o.a0 || 0, a1 = o.a1 === undefined ? TAU : o.a1, wrap = a1 - a0 >= TAU - 1e-6; return this.grid(seg, o.rows || 3, (u, v) => { const a = a0 + (a1 - a0) * u, g = ring(a, u), w = Math.sin(u * waves * TAU) * amp * Math.pow(v, 0.8), hh = h * v * (1 + (o.scallop || 0) * Math.abs(Math.sin(u * waves * TAU / 2)) * v); return [g[0][0] + g[1][0] * hh + g[2][0] * w, g[0][1] + g[1][1] * hh + g[2][1] * w, g[0][2] + g[1][2] * hh + g[2][2] * w]; }, Object.assign({two: true, wrap}, o)); }

        /* Soft blobs. Each lump: {at:[x,y,z], r: n|[a,b,c], rot:[x,y,z]} or {a, b, r, s} for a sausage, or {f: (x,y,z) => distance};
         * c: colour, k: how far it melts into the ones before it, cut: take it away instead. */
        blob(lumps, o) {
            o = o || {}; const h = o.cell || 0.03, L = lumps.map(l => {
                const c = l.c ? WL.rgb(l.c) : [1, 1, 1], k = l.k === undefined ? (o.k || 0.05) : l.k; let d, lo, hi;
                if (l.f) { d = l.f; lo = l.lo; hi = l.hi; } else if (l.a) {
                    const a = l.a, b = l.b, ra = l.r, rb = l.s === undefined ? l.r : l.s, x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], q = x * x + y * y + z * z || 1e-9, m = Math.max(ra, rb);
                    d = (X, Y, Z) => { const t = WL.sat(((X - a[0]) * x + (Y - a[1]) * y + (Z - a[2]) * z) / q); return Math.hypot(X - a[0] - x * t, Y - a[1] - y * t, Z - a[2] - z * t) - (ra + (rb - ra) * t); };
                    lo = [0, 1, 2].map(i => Math.min(a[i], b[i]) - m); hi = [0, 1, 2].map(i => Math.max(a[i], b[i]) + m);
                } else {
                    const p = l.at, r = l.r.length ? l.r : [l.r, l.r, l.r], m = Math.max(...r), q = l.rot ? Q.inv(Q.euler(...l.rot)) : null, round = r[0] === r[1] && r[1] === r[2];
                    d = (X, Y, Z) => { X -= p[0]; Y -= p[1]; Z -= p[2]; if (q) [X, Y, Z] = Q.rot(q, [X, Y, Z]); if (round) return Math.sqrt(X * X + Y * Y + Z * Z) - r[0]; const a = X / r[0], b = Y / r[1], e = Z / r[2], k0 = Math.sqrt(a * a + b * b + e * e), g = Math.sqrt(a * a / (r[0] * r[0]) + b * b / (r[1] * r[1]) + e * e / (r[2] * r[2])); return g < 1e-6 ? -Math.min(...r) : k0 * (k0 - 1) / g; };
                    lo = p.map((v, i) => v - (q ? m : r[i])); hi = p.map((v, i) => v + (q ? m : r[i]));
                }
                return {d, c, k, cut: l.cut, lo, hi};
            });
            const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; L.forEach(l => { if (!l.cut) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], l.lo[i]); hi[i] = Math.max(hi[i], l.hi[i]); } });
            for (let i = 0; i < 3; i++) { lo[i] -= h * 1.6; hi[i] += h * 1.6; } if (o.floor !== undefined) lo[1] = Math.max(lo[1], o.floor - h * 1.5);
            const C = [0, 0, 0], field = (x, y, z, col) => {
                let d = 1e9;
                for (let i = 0; i < L.length; i++) {
                    const l = L[i], e = l.d(x, y, z);
                    if (l.cut) { const a = -e, t = l.k > 0 ? WL.sat(0.5 + 0.5 * (a - d) / l.k) : a > d ? 1 : 0; if (col && t > 0.5 && l.c) { C[0] = l.c[0]; C[1] = l.c[1]; C[2] = l.c[2]; } d = l.k > 0 ? d + (a - d) * t + l.k * t * (1 - t) : Math.max(d, a); continue; }
                    if (i === 0) { d = e; if (col) { C[0] = l.c[0]; C[1] = l.c[1]; C[2] = l.c[2]; } continue; }
                    const t = l.k > 0 ? WL.sat(0.5 + 0.5 * (d - e) / l.k) : e < d ? 1 : 0;
                    if (col && t > 0) { const q = o.soft ? t : WL.smooth(0.42, 0.58, t); C[0] += (l.c[0] - C[0]) * q; C[1] += (l.c[1] - C[1]) * q; C[2] += (l.c[2] - C[2]) * q; }
                    d = l.k > 0 ? d + (e - d) * t - l.k * t * (1 - t) : Math.min(d, e);
                }
                if (o.floor !== undefined) d = Math.max(d, o.floor - y);
                return d;
            };
            this.field = field;
            const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, F = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), ix = (i, j, k) => (k * ny + j) * nx + i;
            for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[ix(i, j, k)] = field(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
            const v0 = this.count, i0 = this.I.length, base = Object.assign({}, this.pen), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], nn = [], tint = base.col, own = o.paint;
            for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
                const c = [F[ix(i, j, k)], F[ix(i + 1, j, k)], F[ix(i, j + 1, k)], F[ix(i + 1, j + 1, k)], F[ix(i, j, k + 1)], F[ix(i + 1, j, k + 1)], F[ix(i, j + 1, k + 1)], F[ix(i + 1, j + 1, k + 1)]];
                let neg = 0; for (let q = 0; q < 8; q++) if (c[q] < 0) neg++; if (neg === 0 || neg === 8) continue;
                let x = 0, y = 0, z = 0, m = 0;
                for (const e of E) { const a = c[e[0]], b = c[e[1]]; if (a < 0 === b < 0) continue; const t = a / (a - b), p = e[0], q = e[1]; x += (p & 1) + ((q & 1) - (p & 1)) * t; y += (p >> 1 & 1) + ((q >> 1 & 1) - (p >> 1 & 1)) * t; z += (p >> 2 & 1) + ((q >> 2 & 1) - (p >> 2 & 1)) * t; m++; }
                x = lo[0] + (i + x / m) * h; y = lo[1] + (j + y / m) * h; z = lo[2] + (k + z / m) * h;
                const g = (X, Y, Z) => { const e = h * 0.35; return V.norm([field(X + e, Y, Z) - field(X - e, Y, Z), field(X, Y + e, Z) - field(X, Y - e, Z), field(X, Y, Z + e) - field(X, Y, Z - e)]); };
                let n = g(x, y, z); for (let r = 0; r < 2; r++) { const d = WL.clamp(field(x, y, z), -h, h); x -= n[0] * d; y -= n[1] * d; z -= n[2] * d; } n = g(x, y, z);
                field(x, y, z, true); let cc = [C[0], C[1], C[2]]; if (own) cc = own(x, y, z, cc, n) || cc;
                this.pen.col = typeof tint === 'function' ? cc : cc; id[ix(i, j, k)] = this.v(x, y, z, 0, 0); nn.push(n);
            }
            this.pen.col = tint;
            for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
                const a = F[ix(i, j, k)] < 0;
                if (a !== F[ix(i + 1, j, k)] < 0) { const p = id[ix(i, j - 1, k - 1)], q = id[ix(i, j, k - 1)], r = id[ix(i, j, k)], s = id[ix(i, j - 1, k)]; a ? this.quad(p, q, r, s) : this.quad(p, s, r, q); }
                if (a !== F[ix(i, j + 1, k)] < 0) { const p = id[ix(i - 1, j, k - 1)], q = id[ix(i, j, k - 1)], r = id[ix(i, j, k)], s = id[ix(i - 1, j, k)]; a ? this.quad(p, s, r, q) : this.quad(p, q, r, s); }
                if (a !== F[ix(i, j, k + 1)] < 0) { const p = id[ix(i - 1, j - 1, k)], q = id[ix(i, j - 1, k)], r = id[ix(i, j, k)], s = id[ix(i - 1, j, k)]; a ? this.quad(p, q, r, s) : this.quad(p, s, r, q); }
            }
            this.seal(v0, i0, {});
            for (let i = 0; i < nn.length; i++) { const d = this.mat ? V.norm(M.dir(this.mat, nn[i])) : nn[i], k = v0 + i; for (let q = 0; q < 3; q++) this.N[k * 3 + q] = d[q]; }
            return this;
        }
        /* Where a ray from the front (+z) meets the last blob: [z, normal]. For sticking faces on. */
        front(x, y, from) { let z = from === undefined ? 3 : from; for (let i = 0; i < 90; i++) { const d = this.field(x, y, z); if (d < 0.0008) break; z -= Math.max(0.001, d * 0.8); if (z < -3) return null; } const e = 0.006, f = this.field, n = V.norm([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]); return [z, n]; }

        /* Add another mesh into this one. */
        merge(o, m, bone) {
            const b = this.count, n = o.count; if (m) this.push(m); const T = this.mat;
            for (let i = 0; i < n; i++) {
                const p = [o.P[i * 3], o.P[i * 3 + 1], o.P[i * 3 + 2]], q = T ? M.pt(T, p) : p; this.P.push(q[0], q[1], q[2]);
                const d = (a, k) => { const v = [a[i * k], a[i * k + 1], a[i * k + 2]]; return T ? V.norm(M.dir(T, v)) : v; };
                const N = d(o.N, 3), L = d(o.L, 4), Y = d(o.T, 3); this.N.push(N[0], N[1], N[2]); this.L.push(L[0], L[1], L[2], o.L[i * 4 + 3]); this.T.push(Y[0], Y[1], Y[2]);
                for (let k = 0; k < 4; k++) { this.C.push(o.C[i * 4 + k]); this.K.push(o.K[i * 4 + k]); this.B.push(bone === undefined ? o.B[i * 4 + k] : k ? 0 : bone); this.W.push(bone === undefined ? o.W[i * 4 + k] : k ? 0 : 1); } this.U.push(o.U[i * 2], o.U[i * 2 + 1]);
            }
            const flip = this.neg; for (let i = 0; i < o.I.length; i += 3) flip ? this.I.push(b + o.I[i], b + o.I[i + 2], b + o.I[i + 1]) : this.I.push(b + o.I[i], b + o.I[i + 1], b + o.I[i + 2]);
            if (m) this.pop(); return this;
        }
        /* Squeeze it into the 48 bytes a vertex the graphics card wants. */
        pack() {
            const n = this.count, buf = new ArrayBuffer(n * 48), f = new Float32Array(buf), b = new Uint8Array(buf), s = new Int8Array(buf), c8 = v => Math.round(WL.sat(v) * 255), n8 = v => Math.round(WL.clamp(v, -1, 1) * 127);
            for (let i = 0; i < n; i++) {
                const a = i * 12, o = i * 48; f[a] = this.P[i * 3]; f[a + 1] = this.P[i * 3 + 1]; f[a + 2] = this.P[i * 3 + 2];
                for (let k = 0; k < 3; k++) { s[o + 12 + k] = n8(this.N[i * 3 + k]); s[o + 16 + k] = n8(this.L[i * 4 + k]); s[o + 36 + k] = n8(this.T[i * 3 + k]); }
                s[o + 19] = Math.round(WL.clamp(this.L[i * 4 + 3], 0, 2) * 63);
                for (let k = 0; k < 4; k++) { b[o + 20 + k] = c8(this.C[i * 4 + k]); b[o + 32 + k] = this.K[i * 4 + k]; b[o + 40 + k] = this.B[i * 4 + k]; b[o + 44 + k] = c8(this.W[i * 4 + k]); }
                f[a + 6] = this.U[i * 2]; f[a + 7] = this.U[i * 2 + 1];
            }
            return {verts: buf, n, index: n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I)};
        }
        bounds() { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < this.P.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], this.P[i]); hi[k] = Math.max(hi[k], this.P[i]); } return [lo, hi]; }
    }
    WL.Mesh = Mesh;
})();
