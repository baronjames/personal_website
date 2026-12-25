/* Turning ideas into triangles: boxes, tubes, lumps, stones, and trees that grow the way their kind grows. */
(function () {
    'use strict';
    const VALE = globalThis.VALE, {M, V, TAU, lerp, sat, clamp} = VALE;

    const hex = VALE.hex = h => typeof h !== 'string' ? h : [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
    VALE.mix3 = (a, b, t) => { a = hex(a); b = hex(b); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
    /* Painted colours are picked by eye, but light adds up in straight lines. */
    VALE.lin = c => { c = hex(c); return [Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2)]; };

    /* What a surface is made of. The numbers are layers of paint in paint.js. */
    const MAT = VALE.MAT = {plain: 0, masonry: 1, tiles: 2, planks: 3, bark: 4, cloth: 5, rock: 6, thatch: 7, glow: 8};

    class Mesh {
        constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.b = []; this.i = []; this.col = [1, 1, 1]; this.mat = 0; this.bone = 0; this.shade = 1; this.sway = 0; this.m = null; this.stack = []; this.count = 0; }
        paint(c, mat) { this.col = hex(c); if (mat !== undefined) this.mat = mat; return this; }
        on(bone) { this.bone = bone; return this; }
        push(m) { this.stack.push(this.m); this.m = this.m ? M.mul(this.m, m) : m; return this; }
        pop() { this.m = this.stack.pop(); return this; }
        at(x, y, z, ry, rx, rz, s) { return this.push(M.trs(x, y, z, ry, rx, rz, s)); }
        vert(x, y, z, nx, ny, nz, u, v, k) {
            const m = this.m; let P = [x, y, z], Q = [nx, ny, nz]; if (m) { P = M.pt(m, P); Q = M.dir(m, Q); } const l = Math.hypot(Q[0], Q[1], Q[2]) || 1; k = (k === undefined ? 1 : k) * this.shade;
            this.p.push(P[0], P[1], P[2]); this.n.push(Q[0] / l, Q[1] / l, Q[2] / l); this.c.push(this.col[0], this.col[1], this.col[2], this.mat); this.u.push(u || 0, v || 0); this.b.push(this.bone, k, this.sway, 0); return this.count++;
        }
        tri(a, b, c) { this.i.push(a, b, c); return this; }
        quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); return this; }
        /* four corners, anticlockwise from outside */
        face(a, b, c, d, su, sv) {
            const e = V.sub(b, a), f = V.sub(d, a), n = V.norm(V.cross(e, f)), w = su === undefined ? V.len(e) : su, h = sv === undefined ? V.len(f) : sv;
            const q = [this.vert(...a, ...n, 0, 0), this.vert(...b, ...n, w, 0), this.vert(...c, ...n, w, h), this.vert(...d, ...n, 0, h)]; return this.quad(...q);
        }
        slab(a, b, c) { const n = V.norm(V.cross(V.sub(b, a), V.sub(c, a))), w = V.len(V.sub(b, a)); this.tri(this.vert(...a, ...n, 0, 0), this.vert(...b, ...n, w, 0), this.vert(...c, ...n, w / 2, V.len(V.sub(c, a)))); return this; }
        /* sits on y = 0, centred. o.taper narrows the top */
        box(w, h, d, o) {
            o = o || {}; const x = w / 2, z = d / 2, t = o.taper === undefined ? 1 : o.taper, X = x * t, Z = z * (o.taperZ === undefined ? t : o.taperZ), y = o.y || 0, H = y + h;
            this.face([-x, y, z], [x, y, z], [X, H, Z], [-X, H, Z]); this.face([x, y, -z], [-x, y, -z], [-X, H, -Z], [X, H, -Z]); this.face([x, y, z], [x, y, -z], [X, H, -Z], [X, H, Z]); this.face([-x, y, -z], [-x, y, z], [-X, H, Z], [-X, H, -Z]);
            this.face([-X, H, Z], [X, H, Z], [X, H, -Z], [-X, H, -Z]); if (o.base) this.face([-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]); return this;
        }
        /* a tube along points, with a radius at each */
        tube(pts, rad, sides, o) {
            o = o || {}; sides = sides || 6; const rows = [], n = pts.length; let up = Math.abs(V.norm(V.sub(pts[Math.min(1, n - 1)], pts[0]))[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], len = 0;
            for (let i = 0; i < n; i++) {
                const d = V.norm(V.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])), s = V.norm(V.cross(d, up)), t = V.cross(s, d); up = t; if (i) len += V.len(V.sub(pts[i], pts[i - 1])); const r = typeof rad === 'number' ? rad : rad[i], row = [];
                for (let k = 0; k <= sides; k++) { const a = k / sides * TAU, c = Math.cos(a), e = Math.sin(a), q = r * (o.lump ? 1 + o.lump * (VALE.hash(k % sides + i * 7, i) - 0.5) : 1), f = o.flat || 1, nn = [s[0] * c + t[0] * e * f, s[1] * c + t[1] * e * f, s[2] * c + t[2] * e * f]; row.push(this.vert(pts[i][0] + nn[0] * q, pts[i][1] + nn[1] * q, pts[i][2] + nn[2] * q, s[0] * c + t[0] * e, s[1] * c + t[1] * e, s[2] * c + t[2] * e, k / sides * (o.wrap || 1), len * (o.long || 1), o.dark ? lerp(1, o.dark, 1 - i / Math.max(1, n - 1)) : 1)); }
                rows.push(row);
            }
            for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) this.quad(rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]);
            const cap = (i, s) => { const d = V.norm(V.sub(pts[i], pts[i === 0 ? 1 : i - 1])), c = this.vert(...pts[i], ...d, 0.5, 0.5); for (let k = 0; k < sides; k++) { const a = this.p.slice(rows[i][k] * 3, rows[i][k] * 3 + 3), b = this.p.slice(rows[i][k + 1] * 3, rows[i][k + 1] * 3 + 3), m = this.m; this.m = null; const A = this.vert(...a, 0, 0, 0), B = this.vert(...b, 0, 0, 0); this.m = m; const N = m ? V.norm(M.dir(m, d)) : d; [A, B].forEach(q => { this.n[q * 3] = N[0]; this.n[q * 3 + 1] = N[1]; this.n[q * 3 + 2] = N[2]; }); if (s) this.tri(c, A, B); else this.tri(c, B, A); } };
            if (o.capA !== false && !o.open) cap(0, true); if (o.capB !== false && !o.open) cap(n - 1, false); return this;
        }
        /* spun on the y axis: [[radius, height], ...] from the bottom up. o.arc for part of a turn */
        lathe(prof, sides, o) {
            o = o || {}; const rows = [], n = prof.length, sx = o.sx || 1, sz = o.sz || 1; sides = sides || 10;
            for (let i = 0; i < n; i++) { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(n - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1, row = []; for (let k = 0; k <= sides; k++) { const t = (o.from || 0) + k / sides * (o.arc || TAU), c = Math.sin(t), s = Math.cos(t); row.push(this.vert(prof[i][0] * c * sx, prof[i][1], prof[i][0] * s * sz, dy / l * c / sx, -dr / l, dy / l * s / sz, k / sides * (o.wrap || 1), prof[i][1] * (o.long || 1), prof[i][2])); } rows.push(row); }
            for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) this.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]); return this;
        }
        /* a lump. o.f(x, y, z) can push it about */
        ball(rx, ry, rz, o) {
            o = o || {}; const a = o.seg || 10, b = o.rings || 7, rows = []; ry = ry === undefined ? rx : ry; rz = rz === undefined ? rx : rz;
            const pos = (i, k) => { const t = i / b * Math.PI, p = k / a * TAU, y = Math.cos(t), s = Math.sin(t), d = [Math.sin(p) * s, y, Math.cos(p) * s], f = o.f ? o.f(d[0], d[1], d[2]) : 1; return [d[0] * rx * f, d[1] * ry * f, d[2] * rz * f]; };
            for (let i = 0; i <= b; i++) { const row = []; for (let k = 0; k <= a; k++) { const p = pos(i, k % a); let n; if (o.f) { const e = 0.35, t1 = V.sub(pos(Math.min(b, i + e), k), pos(Math.max(0, i - e), k)), t2 = V.sub(pos(clamp(i, 0.12, b - 0.12), k + e), pos(clamp(i, 0.12, b - 0.12), k - e)); n = V.norm(V.cross(t1, t2)); if (!isFinite(n[0]) || V.len(n) < 0.5) n = V.norm(p); } else n = V.norm([p[0] / rx / rx, p[1] / ry / ry, p[2] / rz / rz]); row.push(this.vert(...p, ...n, k / a * 2, i / b)); } rows.push(row); }
            for (let i = 0; i < b; i++) for (let k = 0; k < a; k++) { if (i) this.tri(rows[i][k], rows[i + 1][k], rows[i][k + 1]); if (i < b - 1) this.tri(rows[i][k + 1], rows[i + 1][k], rows[i + 1][k + 1]); } return this;
        }
        /* a stone: a box that has had a hard life. Hard edges, slightly turned faces */
        stone(w, h, d, r, rough) {
            rough = rough === undefined ? 0.16 : rough; const c = []; for (let i = 0; i < 8; i++) { const x = i & 1 ? 1 : -1, y = i & 2 ? 1 : 0, z = i & 4 ? 1 : -1, t = y ? 0.86 : 1; c.push([x * w / 2 * t * (1 + (r() - 0.5) * rough * 2), y * h * (1 + (r() - 0.5) * rough), z * d / 2 * t * (1 + (r() - 0.5) * rough * 2)]); }
            const s = this.shade, f = (a, b, e, g, k) => { this.shade = s * k; this.face(c[a], c[b], c[e], c[g]); }; f(4, 5, 7, 6, 0.95); f(1, 0, 2, 3, 0.95); f(5, 1, 3, 7, 0.92); f(0, 4, 6, 2, 0.92); f(6, 7, 3, 2, 1.06); this.shade = s; return this;
        }
        /* a boulder: knocked-about ball with flats on it */
        boulder(r, seed, sq) {
            const nz = VALE.noise(seed), cuts = [], q = VALE.rng(seed); for (let i = 0; i < 7; i++) { const a = q() * TAU, y = q() * 1.6 - 0.6, l = Math.sqrt(Math.max(0.05, 1 - y * y)); cuts.push([Math.cos(a) * l, y, Math.sin(a) * l, q.r(0.66, 0.92)]); }
            return this.ball(r, r * (sq || 0.8), r, {seg: 11, rings: 7, f: (x, y, z) => { let k = 1 + nz(x * 1.3 + seed % 91, y * 1.3 + z * 1.7) * 0.16; cuts.forEach(c => { const d = x * c[0] + y * c[1] + z * c[2]; if (d > 0 && d * k > c[3]) k = c[3] / d; }); return k; }});
        }
        add(o, m) { const base = this.count; for (let i = 0; i < o.count; i++) { let P = o.p.slice(i * 3, i * 3 + 3), Q = o.n.slice(i * 3, i * 3 + 3); if (m) { P = M.pt(m, P); Q = V.norm(M.dir(m, Q)); } this.p.push(...P); this.n.push(...Q); } this.c.push(...o.c); this.u.push(...o.u); this.b.push(...o.b); o.i.forEach(k => this.i.push(k + base)); this.count += o.count; return this; }
        pack() {
            const n = this.count, buf = new ArrayBuffer(n * 32), f = new Float32Array(buf), b = new Uint8Array(buf), s = new Int8Array(buf); const B = v => clamp(Math.round(v * 255), 0, 255);
            for (let i = 0; i < n; i++) { const F = i * 8, C = i * 32; f[F] = this.p[i * 3]; f[F + 1] = this.p[i * 3 + 1]; f[F + 2] = this.p[i * 3 + 2]; s[C + 12] = Math.round(this.n[i * 3] * 127); s[C + 13] = Math.round(this.n[i * 3 + 1] * 127); s[C + 14] = Math.round(this.n[i * 3 + 2] * 127); b[C + 16] = B(this.c[i * 4]); b[C + 17] = B(this.c[i * 4 + 1]); b[C + 18] = B(this.c[i * 4 + 2]); b[C + 19] = this.c[i * 4 + 3]; f[F + 5] = this.u[i * 2]; f[F + 6] = this.u[i * 2 + 1]; b[C + 28] = this.b[i * 4]; b[C + 29] = B(this.b[i * 4 + 1] / 1.4); b[C + 30] = B(this.b[i * 4 + 2]); }
            return {verts: buf, index: n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), n: this.i.length};
        }
        bounds() { let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < this.p.length; i++) { const k = i % 3; a[k] = Math.min(a[k], this.p[i]); b[k] = Math.max(b[k], this.p[i]); } return [a, b]; }
    }
    VALE.Mesh = Mesh;

    /* ================================================================ trees
     * Grown one metre tall and one metre wide; whoever draws them says how big they really are.
     * wood is a Mesh. leaves are cards: centre, size | normal, inner shade | tile, roll | luck */
    const Tree = VALE.Tree = {};
    /* form: how the crown sits. trunk: where branches start. fat: trunk radius for a metre of height */
    Tree.FORMS = {
        oak: {crown: 'dome', trunk: 0.24, fat: 0.034, wide: 0.52, low: 0.2, limbs: 8, bend: 0.5, lift: 0.34, gnarl: 0.05, tile: [0, 1]},
        holm: {crown: 'dome', trunk: 0.2, fat: 0.03, wide: 0.46, low: 0.12, limbs: 7, bend: 0.45, lift: 0.5, gnarl: 0.04, tile: [2, 6]},
        beech: {crown: 'oval', trunk: 0.26, fat: 0.026, wide: 0.4, low: 0.2, limbs: 9, bend: 0.3, lift: 0.7, gnarl: 0.02, tile: [1, 2]},
        birch: {crown: 'oval', trunk: 0.3, fat: 0.014, wide: 0.25, low: 0.24, limbs: 9, bend: 0.75, lift: 0.75, gnarl: 0.03, tile: [2, 2], thin: 1},
        pine: {crown: 'parasol', trunk: 0.5, fat: 0.022, wide: 0.36, low: 0.5, limbs: 7, bend: 0.2, lift: 0.3, gnarl: 0.05, tile: [3, 3]},
        chestnut: {crown: 'dome', trunk: 0.22, fat: 0.034, wide: 0.45, low: 0.18, limbs: 8, bend: 0.4, lift: 0.55, gnarl: 0.03, tile: [7, 0]},
        walnut: {crown: 'dome', trunk: 0.28, fat: 0.03, wide: 0.5, low: 0.24, limbs: 7, bend: 0.4, lift: 0.4, gnarl: 0.04, tile: [7, 1]},
        almond: {crown: 'vase', trunk: 0.26, fat: 0.036, wide: 0.52, low: 0.28, limbs: 6, bend: 0.4, lift: 0.7, gnarl: 0.08, tile: [2, 2], thin: 1},
        pear: {crown: 'oval', trunk: 0.28, fat: 0.034, wide: 0.38, low: 0.24, limbs: 7, bend: 0.35, lift: 0.7, gnarl: 0.07, tile: [2, 1]},
        hazel: {crown: 'fountain', trunk: 0, fat: 0.014, wide: 0.5, low: 0.12, limbs: 9, bend: 0.5, lift: 0.95, gnarl: 0.02, tile: [1, 0], stems: 7},
        hawthorn: {crown: 'dome', trunk: 0.18, fat: 0.036, wide: 0.52, low: 0.12, limbs: 8, bend: 0.6, lift: 0.4, gnarl: 0.1, tile: [2, 6]},
        willow: {crown: 'weep', trunk: 0.26, fat: 0.04, wide: 0.52, low: 0.12, limbs: 9, bend: 0.9, lift: 0.6, gnarl: 0.05, tile: [5, 5], thin: 1},
        juniper: {crown: 'flame', trunk: 0.02, fat: 0.03, wide: 0.24, low: 0.03, limbs: 6, bend: 0.1, lift: 1.2, gnarl: 0.05, tile: [3, 6]},
        lime: {crown: 'oval', trunk: 0.2, fat: 0.028, wide: 0.4, low: 0.16, limbs: 9, bend: 0.4, lift: 0.6, gnarl: 0.02, tile: [1, 0]},
        young: {crown: 'whip', trunk: 0.3, fat: 0.012, wide: 0.2, low: 0.24, limbs: 5, bend: 0.2, lift: 0.8, gnarl: 0.05, tile: [1, 2]},
        bush: {crown: 'mound', trunk: 0, fat: 0.02, wide: 0.6, low: 0.02, limbs: 5, bend: 0.3, lift: 0.8, gnarl: 0.05, tile: [6, 2]},
        tussock: {crown: 'mound', trunk: 0, fat: 0.01, wide: 0.6, low: 0.02, limbs: 0, bend: 0.3, lift: 0.8, gnarl: 0.05, tile: [12, 12]}
    };
    /* a spot in the crown: u around, v up (0..1), d outward (0..1) */
    const crown = (F, u, v, d) => {
        const a = u * TAU; let r, y; const lo = F.low, H = 1 - lo;
        switch (F.crown) {
            case 'dome': y = lo + H * v; r = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(v - 0.36) / (v < 0.36 ? 0.42 : 0.66), 2.2))); break;
            case 'oval': y = lo + H * v; r = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(v, 0.82))), 0.7); break;
            case 'parasol': y = lo + H * v; r = v < 0.45 ? v / 0.45 * 0.85 + 0.12 : Math.sqrt(Math.max(0, 1 - Math.pow((v - 0.45) / 0.57, 2))); break;
            case 'vase': y = lo + H * v; r = Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, v * 0.78 + 0.12))), 0.8); break;
            case 'fountain': y = lo + H * v; r = 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, v * 0.86)); break;
            case 'weep': y = lo + H * v; r = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, v - 0.35) / 0.66, 2))) * (0.82 + 0.18 * (1 - v)); break;
            case 'flame': y = lo + H * v; r = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(v, 0.6))), 0.9) * (1 - v * 0.35); break;
            case 'mound': y = lo + H * Math.sin(v * Math.PI / 2); r = Math.cos(v * Math.PI / 2) * 0.95 + 0.05; break;
            default: y = lo + H * v; r = 0.5 + 0.5 * Math.sin(Math.PI * v);
        }
        return [Math.cos(a) * r * d * F.wide, y, Math.sin(a) * r * d * F.wide];
    };
    Tree.grow = function (form, seed, detail) {
        const F = Tree.FORMS[form], r = VALE.rng(seed * 977 + 13), wood = new Mesh(), leaves = [], big = detail === 0, mid = detail === 1; wood.paint([1, 1, 1], MAT.bark);
        const n = big ? 150 : mid ? 46 : 13, small = F.crown === 'whip', heart = [0, F.low + (1 - F.low) * 0.46, 0], ends = [];
        const bendy = (a, b, k, droop, steps) => { const p = [], s = V.sub(b, a), l = V.len(s); for (let i = 0; i <= steps; i++) { const t = i / steps, g = F.gnarl * l * 1.6 * Math.sin(t * Math.PI); p.push([a[0] + s[0] * t + (r() - 0.5) * g * 2, a[1] + s[1] * (t + k * t * (1 - t)) - droop * t * t, a[2] + s[2] * t + (r() - 0.5) * g * 2]); } return p; };
        const at = (p, t) => { const q = t * (p.length - 1), i = Math.min(p.length - 2, q | 0); return V.lerp(p[i], p[i + 1], q - i); };
        /* the trunk, or a handful of stems */
        const lean = [(r() - 0.5) * 0.08, 0, (r() - 0.5) * 0.08], sides = big ? 8 : mid ? 5 : 4;
        if (F.stems) for (let i = 0; i < (big ? F.stems : mid ? 4 : 2); i++) { const a = (i + r() * 0.6) / F.stems * TAU * (big ? 1 : 2), e = crown(F, a / TAU, 0.72 + r() * 0.2, 0.8), p = bendy([Math.cos(a) * 0.03, -0.02, Math.sin(a) * 0.03], e, 0.35, 0, big ? 5 : 3); wood.tube(p, p.map((_, k) => F.fat * (1 - 0.8 * k / (p.length - 1))), big ? 5 : 3, {open: true, long: 3, dark: 0.75}); ends.push(p[p.length - 1], at(p, 0.6)); }
        else if (F.limbs) {
            const top = F.crown === 'parasol' || F.crown === 'flame' || F.crown === 'whip' ? 0.95 : 0.82, steps = big ? 7 : mid ? 4 : 2, p = []; for (let i = 0; i <= steps; i++) { const t = i / steps, g = F.gnarl * Math.sin(t * Math.PI * 0.9); p.push([lean[0] * t * 2 + (r() - 0.5) * g, -0.03 + t * (top + 0.03), lean[2] * t * 2 + (r() - 0.5) * g]); }
            const rad = p.map((_, i) => { const t = i / steps; return F.fat * (t < 0.06 ? 1.75 : t < 0.2 ? 1.18 : 1) * Math.pow(1 - t * 0.9, 0.8); }); wood.tube(p, rad, sides, {open: true, wrap: 2, long: 4, dark: 0.7, lump: big ? 0.16 : 0});
            if (detail < 2) for (let i = 0; i < F.limbs * (big ? 1.3 : 0.8); i++) {
                const t = lerp(F.trunk, 0.9, Math.pow((i + 0.3 * r()) / (F.limbs * (big ? 1.3 : 0.8)), 0.85)), a = i * 2.4 + r() * 0.7, s = at(p, t / top), v = sat((s[1] + F.lift * 0.3 * (1 - t) - F.low) / (1 - F.low)), e = crown(F, a / TAU, clamp(v + F.lift * 0.16, 0.1, 0.95), 0.86), q = bendy(s, e, F.bend * 0.5, F.crown === 'weep' ? 0.06 : 0, big ? 5 : 3), w = F.fat * 0.5 * (1 - t * 0.55);
                wood.tube(q, q.map((_, k) => w * (1 - 0.82 * k / (q.length - 1))), big ? 5 : 3, {open: true, long: 4}); ends.push(q[q.length - 1]);
                if (big) for (let k = 0; k < 3; k++) { const o = at(q, 0.35 + k * 0.2), z = crown(F, a / TAU + (r() - 0.5) * 0.26, clamp((o[1] - F.low) / (1 - F.low) + 0.1 + r() * 0.2, 0.05, 0.98), 0.9), b = bendy(o, z, F.bend * 0.4, 0, 3); wood.tube(b, b.map((_, m) => w * 0.42 * (1 - 0.75 * m / 3)), 3, {open: true, long: 4}); ends.push(b[3], at(b, 0.6)); }
            }
        }
        /* leaves: at the ends of things first, then wherever the crown looks thin */
        const card = (c, size, tile, extra) => { const o = V.sub(c, heart), wx = o[0] / F.wide, wz = o[2] / F.wide, wy = o[1] / ((1 - F.low) * 0.52), d = Math.hypot(wx, wy, wz), nn = V.norm([wx, wy * 0.9 + 0.3, wz]); leaves.push({c, size, n: nn, ao: sat(0.36 + 0.5 * d * d + 0.2 * wy) * (extra || 1), tile, roll: r() * TAU, luck: r()}); };
        const count = small ? (big ? 26 : mid ? 14 : 5) : F.thin ? Math.round(n * 0.86) : n, base = (small ? 0.2 : F.crown === 'weep' ? 0.3 : 0.27) * (big ? 0.78 : mid ? 1.18 : 1.86) * (F.wide / 0.45 * 0.5 + 0.5) * (F.thin ? 0.86 : 1);
        for (let i = 0; i < count; i++) {
            let c; if (i < ends.length && !small) { c = V.add(ends[i], [(r() - 0.5) * 0.06, (r() - 0.3) * 0.05, (r() - 0.5) * 0.06]); }
            else { const v = small ? (i + r()) / count : Math.pow(r(), 0.92), k = big ? 0.55 + 0.45 * Math.sqrt(r()) : detail === 2 ? 0.62 : 0.8; c = crown(F, i * 0.618 + r() * 0.1, clamp(v, 0.03, 0.97), k); }
            const s = base * (0.74 + r() * 0.5) * (F.crown === 'flame' || F.crown === 'birch' ? 0.8 : 1); card([c[0] + lean[0] * c[1] * 2, c[1], c[2] + lean[2] * c[1] * 2], s, F.tile[r() < 0.6 ? 0 : 1]);
        }
        return {wood, leaves};
    };
    /* cards into numbers: 12 a corner */
    Tree.pack = leaves => { const f = new Float32Array(leaves.length * 48), ix = new Uint16Array(leaves.length * 6); leaves.forEach((l, i) => { for (let k = 0; k < 4; k++) { const o = i * 48 + k * 12; f.set([l.c[0], l.c[1], l.c[2], l.size, l.n[0], l.n[1], l.n[2], l.ao, k & 1 ? 1 : -1, k & 2 ? 1 : -1, l.roll, l.tile + l.luck * 0.99], o); } ix.set([i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2], i * 6); }); return {f, ix}; };
})();
