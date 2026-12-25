/* The lie of the land: hills, water, soil, stone, an old road, and whatever people left behind when they went. */
(function () {
    'use strict';
    const VALE = globalThis.VALE, {clamp, sat, lerp, smooth, P2} = VALE;
    const N = 513, STEP = 2, HALF = 512, CN = 257, CS = 4, FN = 513, FS = 16, FHALF = 4096, GN = 256, CELL = 4;
    VALE.GRID = {N, STEP, HALF, FN, FS, FHALF, GN, CELL};
    VALE.shuffleBy = (l, r) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

    /* A heap of places, lowest first. */
    const Heap = VALE.Heap = n => {
        const id = new Int32Array(n + 2), key = new Float32Array(n + 2); let c = 0;
        return {
            get size() { return c; }, clear() { c = 0; },
            push(i, k) { if (c >= n) return; let p = ++c; while (p > 1 && key[p >> 1] > k) { id[p] = id[p >> 1]; key[p] = key[p >> 1]; p >>= 1; } id[p] = i; key[p] = k; },
            pop() { const top = id[1], k = key[c], i = id[c--]; let p = 1; while (p * 2 <= c) { let q = p * 2; if (q < c && key[q + 1] < key[q]) q++; if (key[q] >= k) break; id[p] = id[q]; key[p] = key[q]; p = q; } id[p] = i; key[p] = k; return top; }
        };
    };

    /* Fill the hollows just enough that water can always find a way out, and say which way it goes. */
    const drain = (h, n) => {
        const T = n * n, f = Float32Array.from(h), rec = new Int32Array(T).fill(-1), done = new Uint8Array(T), heap = Heap(T * 2), order = new Int32Array(T); let k = 0;
        for (let i = 0; i < n; i++) [i, (n - 1) * n + i, i * n, i * n + n - 1].forEach(q => { if (!done[q]) { done[q] = 1; rec[q] = q; heap.push(q, f[q]); } });
        while (heap.size) {
            const i = heap.pop(), x = i % n, z = (i / n) | 0; order[k++] = i;
            for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const X = x + a, Z = z + b; if (X < 0 || Z < 0 || X >= n || Z >= n) continue; const j = Z * n + X; if (done[j]) continue; done[j] = 1; f[j] = Math.max(h[j], f[i] + 0.002); rec[j] = i; heap.push(j, f[j]); }
        }
        for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x++) { const i = z * n + x; let best = 0, r = rec[i]; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const j = i + b * n + a, s = (f[i] - f[j]) / (a && b ? 1.4142 : 1); if (s > best) { best = s; r = j; } } rec[i] = r; }
        const area = new Float32Array(T).fill(1); for (let q = T - 1; q >= 0; q--) { const i = order[q]; if (rec[i] !== i) area[rec[i]] += area[i]; }
        return {f, rec, area, order};
    };

    /* A few thousand years of rain, one drop at a time, taken briskly. */
    const wearDown = (h, n, drops, r, keep) => {
        const brush = []; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const w = 2.6 - Math.hypot(a, b); if (w > 0) brush.push([b * n + a, w]); }
        const bw = brush.reduce((q, c) => q + c[1], 0), off = Int32Array.from(brush.map(q => q[0])), amt = Float32Array.from(brush.map(q => q[1] / bw)), B = off.length;
        for (let t = 0; t < drops; t++) {
            let x = 3 + r() * (n - 8), z = 3 + r() * (n - 8), dx = 0, dz = 0, v = 1, water = 1, load = 0;
            for (let life = 0; life < 46; life++) {
                const i = x | 0, j = z | 0, u = x - i, w = z - j, k = j * n + i, a = h[k], b = h[k + 1], c = h[k + n], d = h[k + n + 1], y = (a * (1 - u) + b * u) * (1 - w) + (c * (1 - u) + d * u) * w;
                dx = dx * 0.12 - ((b - a) * (1 - w) + (d - c) * w) * 0.88; dz = dz * 0.12 - ((c - a) * (1 - u) + (d - b) * u) * 0.88; const l = Math.hypot(dx, dz); if (l < 1e-6) break; dx /= l; dz /= l; x += dx; z += dz;
                if (x < 3 || z < 3 || x > n - 5 || z > n - 5) break;
                const I = x | 0, J = z | 0, U = x - I, W = z - J, K = J * n + I, Y = (h[K] * (1 - U) + h[K + 1] * U) * (1 - W) + (h[K + n] * (1 - U) + h[K + n + 1] * U) * W, dy = Y - y, can = Math.max(-dy, 0.02) * v * water * 1.15;
                if (dy > 0 || load > can) { const q = dy > 0 ? Math.min(dy, load) : (load - can) * 0.3; load -= q; h[k] += q * (1 - u) * (1 - w); h[k + 1] += q * u * (1 - w); h[k + n] += q * (1 - u) * w; h[k + n + 1] += q * u * w; }
                else { const q = Math.min((can - load) * 0.24, -dy) * keep[k]; for (let e = 0; e < B; e++) h[k + off[e]] -= q * amt[e]; load += q; }
                v = Math.min(5, Math.sqrt(Math.max(0, v * v - dy * 1.4))); water *= 0.975;
            }
        }
    };

    /* How far is everywhere from these lines? Honest up to `reach` metres, 999 after that. */
    const farFrom = VALE.farFrom = (lines, reach) => {
        const d = new Float32Array(CN * CN).fill(999), R = Math.ceil(reach / CS);
        lines.forEach(l => l.forEach(p => { const a = Math.round((p[0] + HALF) / CS), b = Math.round((p[1] + HALF) / CS); for (let j = Math.max(0, b - R); j <= Math.min(CN - 1, b + R); j++) for (let i = Math.max(0, a - R); i <= Math.min(CN - 1, a + R); i++) { const e = Math.hypot(i * CS - HALF - p[0], j * CS - HALF - p[1]), k = j * CN + i; if (e < d[k]) d[k] = e; } }));
        return (x, z) => { const a = clamp((x + HALF) / CS, 0, CN - 1.01), b = clamp((z + HALF) / CS, 0, CN - 1.01), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * CN + i; return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + CN] * (1 - u) + d[k + CN + 1] * u) * v; };
    };

    VALE.makeLand = function (cfg) {
        cfg = cfg || {}; const seed = cfg.seed || 1886, rng = VALE.rng(seed * 31 + 7), nz = VALE.noise(seed), nb = VALE.noise(seed + 77), nc = VALE.noise(seed + 991), steep = cfg.terrain === 'steep' ? 1.2 : cfg.terrain === 'gentle' ? 0.84 : 1;
        const land = {seed, cfg};

        /* ------------------------------------------------------------ the general idea */
        const P = VALE.curve([[-4200, 1010], [-2600, 830], [-1400, 575], [-800, 378], [-512, 268], [-300, 206], [-150, 166], [-40, 143], [40, 131], [160, 104], [300, 78], [512, 46], [760, 17], [1020, 4], [1300, 0], [1620, 5], [2100, 46], [2800, 190], [4200, 420]]);
        const riverZ = land.riverZ = x => 1300 + 95 * Math.sin(x * 0.0021 + 0.7) + 36 * Math.sin(x * 0.0055 + 2);
        const gx = land.gx = z => -30 + 30 * Math.sin(z * 0.0075 + 0.9) + 13 * Math.sin(z * 0.021 + 2), rx = land.rx = z => 246 + 22 * Math.sin(z * 0.0062 + 0.4), wx = z => -402 + 20 * Math.sin(z * 0.007 + 1.9);
        const base = (x, z) => {
            const m = Math.max(Math.abs(x), Math.abs(z)), near = 1 - smooth(540, 980, m), far = 1 - near;
            const zz = z + (1300 - riverZ(x)) * smooth(600, 1250, z) + 34 * nz(x / 480 + 9, z / 480) * (1 - smooth(700, 1000, z));
            let h = P(zz) * (z < 900 ? lerp(steep, 1, smooth(400, 900, z)) : 1);
            const g = x - gx(z), e = x - rx(z), w = x - wx(z), open = 1 - 0.72 * smooth(220, 520, z);
            const sad = Math.exp(-Math.pow((z - 165) / 58, 2)), pass = Math.exp(-Math.pow((z + 255) / 62, 2));
            let c = (37 * (1 - Math.exp(-(g * g) / 26500)) + (25 - 14 * sad) * Math.exp(-(e * e) / 5400) + (27 - 17 * pass) * Math.exp(-(w * w) / 9800)) * open;
            if (e > 0) c -= 48 * smooth(0, 290, e);
            c -= (4.6 + 2.6 * nz(z / 60, 3)) * Math.exp(-Math.pow((g + 5 * nz(z / 34, 9)) / 11, 2)) * smooth(-330, -190, z);
            h += c * near;
            const floor = Math.exp(-Math.pow((zz - 1310) / 340, 2)) * far;
            h += (nz.fbm(x / 255, z / 255, 4) * 15 + nb.fbm(x / 74, z / 74, 4) * 5 * near) * (1 - 0.86 * floor);
            if (far > 0) {
                const r = nb.ridge(x / 1250 + 4, z / 1250, 6), q = nz.ridge(x / 700, z / 700 + 3, 5);
                h += far * ((r - 0.42) * 420 * smooth(-560, -2300, z) + (0.28 + r) * 330 * smooth(1300, 3700, Math.abs(x)) + (r - 0.3) * 330 * smooth(1800, 3300, z) + (q - 0.4) * 60 * (1 - floor));
            }
            return h;
        };

        /* ------------------------------------------------------------ villages, which want somewhere flat */
        const names = VALE.shuffleBy((VALE.VILLAGES || ['Fontseca', 'Sant Baudel', 'Vielmur']).slice(), rng);
        land.villages = [[330, 1040], [-500, 1190], [800, 1650]].map((p, i) => ({name: names[i], x: p[0] + rng.r(-30, 30), z: p[1] + rng.r(-24, 24), i}));
        land.villages.forEach(v => { let s = 0; for (let a = 0; a < 8; a++) s += base(v.x + 40 * Math.cos(a * 0.785), v.z + 40 * Math.sin(a * 0.785)); v.y = Math.max(5, s / 8) + 3; });
        const shape = (x, z) => { let h = base(x, z); for (const v of land.villages) { const d = Math.hypot(x - v.x, z - v.z); if (d < 170) h = lerp(v.y + (z - v.z) * -0.035, h, smooth(62, 170, d)); } return h; };

        const FH = land.FH = new Float32Array(FN * FN);
        for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) { const x = i * FS - FHALF, z = j * FS - FHALF, rd = Math.abs(z - riverZ(x)); let h = shape(x, z); if (rd < 46) h = Math.min(h, lerp(-2.2, h, smooth(8, 46, rd))); FH[j * FN + i] = h; }
        const farH = land.farHeight = (x, z) => { const a = clamp((x + FHALF) / FS, 0, FN - 1.001), b = clamp((z + FHALF) / FS, 0, FN - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * FN + i; return (FH[k] * (1 - u) + FH[k + 1] * u) * (1 - v) + (FH[k + FN] * (1 - u) + FH[k + FN + 1] * u) * v; };

        /* ------------------------------------------------------------ then the weather gets at it */
        const c = new Float32Array(CN * CN), keep = new Float32Array(CN * CN);
        for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) { c[j * CN + i] = base(i * CS - HALF, j * CS - HALF); keep[j * CN + i] = smooth(2, 16, Math.min(i, j, CN - 1 - i, CN - 1 - j)); }
        wearDown(c, CN, 46000, rng, keep);

        const H = land.H = new Float32Array(N * N), cr = (a, b, d, e, t) => b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))), at = (i, j) => c[clamp(j, 0, CN - 1) * CN + clamp(i, 0, CN - 1)];
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
            const a = i / 2, b = j / 2, I = Math.min(a | 0, CN - 2), J = Math.min(b | 0, CN - 2), u = a - I, v = b - J, r = q => cr(at(I - 1, J + q), at(I, J + q), at(I + 1, J + q), at(I + 2, J + q), u);
            H[j * N + i] = v ? cr(r(-1), r(0), r(1), r(2), v) : r(0);
        }
        const height = land.height = (x, z) => {
            if (x <= -HALF || z <= -HALF || x >= HALF || z >= HALF) return farH(x, z);
            const a = (x + HALF) / STEP, b = (z + HALF) / STEP, i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * N + i;
            return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + N] * (1 - u) + H[k + N + 1] * u) * v;
        };
        const normal = land.normal = (x, z, s) => { s = s || 2; const a = height(x - s, z) - height(x + s, z), b = height(x, z - s) - height(x, z + s), l = Math.hypot(a, 2 * s, b); return [a / l, 2 * s / l, b / l]; };
        const slope = land.slope = (x, z, s) => { s = s || 4; return Math.hypot(height(x + s, z) - height(x - s, z), height(x, z + s) - height(x, z - s)) / (2 * s); };
        const each = (x, z, r, f) => { const i0 = Math.max(0, Math.floor((x - r + HALF) / STEP)), i1 = Math.min(N - 1, Math.ceil((x + r + HALF) / STEP)), j0 = Math.max(0, Math.floor((z - r + HALF) / STEP)), j1 = Math.min(N - 1, Math.ceil((z + r + HALF) / STEP)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * N + i, i * STEP - HALF, j * STEP - HALF); };
        const level = (x, z, r, out, tilt) => { let y = 0; for (let a = 0; a < 6.2; a += 0.785) y += height(x + Math.cos(a) * r * 0.6, z + Math.sin(a) * r * 0.6) / 8; const n = normal(x, z, r); each(x, z, out, (k, X, Z) => { const d = Math.hypot(X - x, Z - z), want = y - (n[0] * (X - x) + n[2] * (Z - z)) / n[1] * tilt; H[k] = lerp(want, H[k], smooth(r, out, d)); }); };

        /* ------------------------------------------------------------ water: where it ran, and where it would again */
        const flow = drain(c, CN), cellAt = (x, z) => clamp(Math.round((z + HALF) / CS), 0, CN - 1) * CN + clamp(Math.round((x + HALF) / CS), 0, CN - 1), px = i => (i % CN) * CS - HALF, pz = i => ((i / CN) | 0) * CS - HALF;
        const wettest = (x, z, r) => { let b = -1, bi = cellAt(x, z); for (let j = -r; j <= r; j += CS) for (let i = -r; i <= r; i += CS) { if (i * i + j * j > r * r) continue; const k = cellAt(x + i, z + j); if (flow.area[k] > b) { b = flow.area[k]; bi = k; } } return bi; };
        const follow = i => { const p = [], seen = new Set(); while (!seen.has(i) && p.length < 900) { seen.add(i); p.push([px(i), pz(i)]); if (flow.rec[i] === i) break; i = flow.rec[i]; } return P2.resample(P2.chaikin(P2.resample(P2.chaikin(p, 2), 10), 3), 3); };
        const catchment = i => { const own = new Uint8Array(CN * CN), out = []; own[i] = 1; for (let q = 0; q < CN * CN; q++) { const k = flow.order[q]; if (flow.rec[k] !== k && own[flow.rec[k]]) own[k] = 1; if (own[k]) out.push(k); } return out; };
        land.springs = [['gully', gx(-222), -222, 30], ['east', 322, -70, 44], ['farm', -268, -196, 44]].map(([id, x, z, r]) => { const i = wettest(x, z, r); return {id, x: px(i), z: pz(i), cell: i}; });
        land.streams = land.springs.map(s => ({id: s.id, pts: follow(s.cell)})); const gully = land.springs[0], main = land.streams[0].pts;
        land.streams.slice(1).forEach(s => { const cut = s.pts.findIndex(p => P2.near(main, p[0], p[1]).d < 2.5); if (cut > 0) { s.pts = s.pts.slice(0, cut + 1); s.joins = true; } }); // side streams stop where they meet the gully
        land.streams.forEach((s, q) => { const L = s.pts.length; s.w = s.pts.map((p, i) => (q ? 1 : 1.4) + i / L * (q ? 0.8 : 1.6)); s.pts.forEach((p, i) => { const w = s.w[i] * 1.9, deep = (q ? 0.16 : 0.26) + i / L * 0.2; each(p[0], p[1], w * 2.6, (k, X, Z) => { const d = Math.hypot(X - p[0], Z - p[1]) / w; H[k] -= deep * Math.exp(-d * d); }); }); });
        const wetAt = farFrom(land.streams.map(s => s.pts), 40), mainAt = farFrom([main], 30);

        /* ------------------------------------------------------------ places */
        const place = land.places = {}, spot = (x, z) => ({x, z});
        place.shelf = spot(-156, -8); place.bothy = spot(gx(44) + 106, 44); place.crest = spot(rx(12) - 7, 12); place.farm = spot(-290, -262); place.chapel = spot(-316, 78); place.far = spot(rx(-104) + 92, -104);
        [['shelf', 14, 40, 0.16], ['bothy', 12, 36, 0.16], ['crest', 11, 30, 0.1], ['farm', 14, 40, 0.16], ['chapel', 12, 36, 0.16], ['far', 7, 26, 0.3]].forEach(([k, r, o, t]) => level(place[k].x, place[k].z, r, o, t));
        const meadow = place.meadow = spot(gx(122) + 62, 122); level(meadow.x, meadow.z, 24, 66, 0.5);

        /* ------------------------------------------------------------ the old cart road */
        const crossAt = (() => { let b = main[0]; main.forEach(p => { if (Math.abs(p[1] - 192) < Math.abs(b[1] - 192)) b = p; }); return b; })();
        const A16 = [1, 1, 0, -1, -1, -1, 0, 1, 2, 1, -1, -2, -2, -1, 1, 2], B16 = [0, 1, 1, 1, 0, -1, -1, -1, 1, 2, 2, 1, -1, -2, -2, -1], D16 = A16.map((a, i) => Math.hypot(a, B16[i]) * CS), O16 = A16.map((a, i) => B16[i] * CN + a), heap = Heap(CN * CN * 6);
        const route = land.route = (a, b, grade, weight) => {
            const s = cellAt(a[0], a[1]), g = cellAt(b[0], b[1]), cost = new Float32Array(CN * CN).fill(1e9), from = new Int32Array(CN * CN).fill(-1), shut = new Uint8Array(CN * CN), gX = g % CN, gZ = (g / CN) | 0; cost[s] = 0; heap.clear(); heap.push(s, 0);
            while (heap.size) {
                const i = heap.pop(); if (i === g) break; if (shut[i]) continue; shut[i] = 1; const x = i % CN, z = (i / CN) | 0, y = H[z * 2 * N + x * 2];
                for (let q = 0; q < 16; q++) { const X = x + A16[q], Z = z + B16[q]; if (X < 0 || Z < 0 || X >= CN || Z >= CN) continue; const j = i + O16[q]; if (shut[j]) continue; const d = D16[q], gr = (H[Z * 2 * N + X * 2] - y) / d / grade; let k = d * (1 + gr * gr); if (weight) k *= weight(X * CS - HALF, Z * CS - HALF); k += cost[i]; if (k < cost[j]) { cost[j] = k; from[j] = i; heap.push(j, k + Math.hypot(X - gX, Z - gZ) * CS); } }
            }
            const p = []; let i = g; while (i >= 0 && p.length < 4000) { p.push([px(i), pz(i)]); if (i === s) break; i = from[i]; } return p.reverse();
        };
        const dry = (x, z) => mainAt(x, z) < 12 ? 6 : 1, easy = (p, big) => P2.resample(P2.chaikin(P2.resample(P2.chaikin(P2.resample(p, big || 24), 3), 9), 2), 3);
        const legs = [[-HALF, -262], [wx(-250) + 12, -250], [-356, -70], [-262, 112], [-140, 176], [crossAt[0] - 14, crossAt[1] - 2], [crossAt[0] + 14, crossAt[1] + 2], [70, 180], [150, 146], [rx(165), 168], [318, 262], [360, 380], [430, HALF]]; let road = [];
        for (let i = 0; i < legs.length - 1; i++) { const p = i === 5 ? [legs[5], legs[6]] : route(legs[i], legs[i + 1], 0.15, dry); road = road.concat(i ? p.slice(1) : p); }
        road = easy(road); let bridgeAt = 0; road.forEach((p, i) => { if (P2.dist(p, crossAt) < P2.dist(road[bridgeAt], crossAt)) bridgeAt = i; });
        const smoothY = (pts, w) => { const y = pts.map(p => height(p[0], p[1])); return y.map((_, i) => { let s = 0, n = 0; for (let k = -w; k <= w; k++) { const q = i + k; if (q >= 0 && q < y.length) { s += y[q]; n++; } } return s / n; }); };
        const bed = (pts, half, out, skip) => { const y = smoothY(pts, 6), want = new Map(); pts.forEach((p, i) => { if (skip && skip(i)) return; each(p[0], p[1], out, (k, X, Z) => { const d = Math.hypot(X - p[0], Z - p[1]), q = want.get(k); if (!q || d < q[0]) want.set(k, [d, y[i]]); }); }); want.forEach((q, k) => { H[k] = lerp(q[1], H[k], smooth(half, out, q[0])); }); return y; };
        land.road = {pts: road, w: 2.1, bridge: bridgeAt}; land.road.y = bed(road, 2.6, 9, i => Math.abs(i - bridgeAt) < 3);

        let saddleI = bridgeAt; road.forEach((p, i) => { if (i > bridgeAt && Math.hypot(p[0] - rx(165), p[1] - 168) < Math.hypot(road[saddleI][0] - rx(165), road[saddleI][1] - 168)) saddleI = i; }); land.road.saddle = saddleI;
        const along = land.along = (i, off) => { const p = road[clamp(i, 1, road.length - 2)], q = road[clamp(i + 1, 1, road.length - 1)], a = Math.atan2(q[1] - p[1], q[0] - p[0]); return {x: p[0] - Math.sin(a) * off, z: p[1] + Math.cos(a) * off, a, i}; };
        /* the steepest forty metres between the bridge and the saddle: not somewhere you'd put a bench, on the face of it */
        { let best = -1, bi = bridgeAt + 20; for (let i = bridgeAt + 14; i < saddleI - 14; i++) { const g = Math.abs(height(...road[i + 7]) - height(...road[i - 7])) / 42; if (g > best) { best = g; bi = i; } } land.road.steep = bi; const a = along(bi, 3.8), b = along(bi, -3.8); place.steep = height(a.x, a.z) > height(b.x, b.z) ? a : b; }
        place.bridge = {x: crossAt[0], z: crossAt[1], a: Math.atan2(road[bridgeAt + 3][1] - road[bridgeAt - 3][1], road[bridgeAt + 3][0] - road[bridgeAt - 3][0])};
        const L = road.length; place.slip = along(Math.round(lerp(saddleI, L, 0.3)), 0); place.well = along(Math.round(lerp(saddleI, L, 0.62)), 6); place.kiln = along(Math.round(bridgeAt - 34), -12);

        /* the ridge path, down from the mountains, which is how surveyors arrive */
        const crest = []; for (let z = -HALF; z < 120; z += 14) crest.push([rx(z) + nz(z / 40, 5) * 7 - 2, z]); crest.push(road[saddleI]); land.ridge = P2.resample(P2.chaikin(crest, 3), 3); bed(land.ridge, 0.9, 5);
        { let b = 0; land.ridge.forEach((p, i) => { if (Math.abs(p[1] + 34) < Math.abs(land.ridge[b][1] + 34)) b = i; }); place.lookout = {x: land.ridge[b][0] - 3.2, z: land.ridge[b][1], i: b}; }

        /* and a track from the road to the cottage, whichever cottage it is */
        const home = place.home = Object.assign({}, place[cfg.home || 'shelf']); home.key = cfg.home || 'shelf';
        const joinI = land.road.join = home.key === 'shelf' ? bridgeAt - 17 : home.key === 'crest' ? saddleI : Math.round(lerp(bridgeAt, land.road.steep, 0.5)), door = [home.x + 1, home.z + 9];
        const track = land.track = easy(route(road[joinI], door, 0.16, dry), 18); bed(track, 0.9, 5);

        /* ------------------------------------------------------------ terraces, stepped into the hill by people with more grandchildren than flat ground */
        const raw = Float32Array.from(H), rawH = (x, z) => { const a = (x + HALF) / STEP, b = (z + HALF) / STEP, i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * N + i; return (raw[k] * (1 - u) + raw[k + 1] * u) * (1 - v) + (raw[k + N] * (1 - u) + raw[k + N + 1] * u) * v; };
        const roadGap = land.roadGap = farFrom([road, track, land.ridge], 40); land.terraces = [];
        [{x0: -268, x1: -66, z0: 24, z1: 146, id: 'home', T: 2.4}, {x0: -352, x1: -236, z0: -226, z1: -150, id: 'farm', T: 2.8}, {x0: 96, x1: 214, z0: 32, z1: 118, id: 'sunny', T: 2.6}].forEach(f => {
            const T = f.T, mask = (x, z) => sat(Math.min(x - f.x0, f.x1 - x, (z - f.z0) * 1.3, (f.z1 - z) * 1.3) / 14 + nb(x / 26, z / 26) * 0.5) * smooth(5, 12, roadGap(x, z)) * smooth(15, 27, Math.min(Math.hypot(x - home.x, z - home.z), Math.hypot(x - place.farm.x, z - place.farm.z), Math.hypot(x - place.shelf.x, z - place.shelf.z))) * smooth(7, 16, wetAt(x, z));
            for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const X = i * STEP - HALF, Z = j * STEP - HALF; if (X < f.x0 - 4 || X > f.x1 + 4 || Z < f.z0 - 4 || Z > f.z1 + 4) continue; const w = mask(X, Z); if (w <= 0) continue; const k = j * N + i, q = raw[k] / T, a = Math.floor(q), t = smooth(0.7, 0.95, q - a); H[k] = lerp(raw[k], (a + t + (q - a) * 0.1 * (1 - t)) * T, w); }
            // the risers are where the walls were
            const lo = {};
            for (let x = f.x0; x <= f.x1; x += 2) { let last = rawH(x, f.z0) / T; for (let z = f.z0 + 0.5; z <= f.z1; z += 0.5) { const q = rawH(x, z) / T, a = Math.floor(last - 0.82), b = Math.floor(q - 0.82); if (b < a && mask(x, z) > 0.5) (lo[a] = lo[a] || []).push([x, z]); last = q; } }
            Object.keys(lo).forEach(k => { let run = []; const end = () => { if (run.length > 6) land.terraces.push({field: f.id, pts: P2.resample(P2.chaikin(run, 1), 1)}); run = []; }; lo[k].sort((a, b) => a[0] - b[0]).forEach(p => { const e = run[run.length - 1]; if (e && (p[0] - e[0] > 4.5 || Math.abs(p[1] - e[1]) > 6 || P2.length(run) > 46)) end(); if (!run.length || p[0] > run[run.length - 1][0]) run.push(p); }); end(); });
        });

        /* ------------------------------------------------------------ sew the edges onto the distance */
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const e = Math.min(i, j, N - 1 - i, N - 1 - j) * STEP; if (e < 60) { const k = j * N + i; H[k] = lerp(farH(i * STEP - HALF, j * STEP - HALF), H[k], smooth(0, 60, e)); } }

        /* ------------------------------------------------------------ what the ground is like, four metres at a time */
        const G = GN * GN, F = () => new Float32Array(G); ['gslope', 'wet', 'sun', 'windy', 'soil', 'rocky', 'stone', 'gy'].forEach(k => { land[k] = F(); });
        const cx = land.cx = i => (i % GN) * CELL - HALF + 2, cz = land.cz = i => ((i / GN) | 0) * CELL - HALF + 2; land.cell = (x, z) => clamp(Math.floor((z + HALF) / CELL), 0, GN - 1) * GN + clamp(Math.floor((x + HALF) / CELL), 0, GN - 1);
        for (let i = 0; i < G; i++) {
            const x = cx(i), z = cz(i), s = slope(x, z, 4), y = height(x, z), n = normal(x, z, 5), a = flow.area[cellAt(x, z)], sd = wetAt(x, z); land.gy[i] = y; land.gslope[i] = s;
            land.wet[i] = sat((Math.log(a * CS / (s + 0.05)) - 2.6) / 6.8 + 0.3 * Math.exp(-sd / 9)); land.sun[i] = sat(0.12 + 0.95 * Math.max(0, n[2] * 0.72 + n[1] * 0.69));
            let u = 0, ring = 0; for (let q = 1; q <= 4; q++) u += y - height(x - 30 * q, z - 23 * q); for (let q = 0; q < 8; q++) ring += y - height(x + 52 * Math.cos(q * 0.785), z + 52 * Math.sin(q * 0.785)); land.windy[i] = sat(0.46 + ring / 8 / 11 + u / 4 / 90);
            const rough = nb.fbm(x / 58, z / 58, 3); land.rocky[i] = sat(smooth(0.42, 0.75, s) + smooth(-230, -420, z + 30 * rough) * 0.5 + rough * 0.55 + smooth(0.68, 0.95, land.windy[i]) * 0.4 - 0.12);
            land.stone[i] = sat(land.rocky[i] * 0.9 + smooth(-190, -330, z) * 0.45 + 0.24 + nc(x / 40, z / 40) * 0.3);
            land.soil[i] = clamp(40 + 48 * land.wet[i] - 58 * s - 30 * land.rocky[i] + nc.fbm(x / 47, z / 47, 3) * 28 - 16 * smooth(0.6, 0.95, land.windy[i]), 2, 115);
        }
        land.terraces.forEach(t => t.pts.forEach(p => { for (let b = -2; b <= 0; b++) for (let a = -1; a <= 1; a++) { const i = land.cell(p[0] + a * 4, p[1] + b * 4); land.soil[i] = Math.max(land.soil[i], 48); land.rocky[i] = Math.min(land.rocky[i], 0.3); } }));
        for (const [k, r] of [['meadow', 46], ['shelf', 24], ['farm', 24], ['bothy', 22], ['far', 14]]) { const p = place[k]; for (let b = -r; b <= r; b += 4) for (let a = -r; a <= r; a += 4) if (a * a + b * b < r * r) { const i = land.cell(p.x + a, p.z + b), w = 1 - Math.hypot(a, b) / r; land.soil[i] = Math.max(land.soil[i], 34 + 44 * w); land.rocky[i] *= 1 - w; if (k === 'meadow') land.wet[i] = Math.max(land.wet[i], 0.4 + 0.34 * w); } }
        land.springs.forEach(s => { const set = new Set(); catchment(s.cell).forEach(k => set.add(land.cell(px(k) + 0.5, pz(k) + 0.5))); s.feeds = Int32Array.from(set); }); // who drinks from where
        land.wetAt = wetAt; land.reach = land.streams.map(s => { const m = new Set(); s.pts.forEach(p => m.add(land.cell(p[0], p[1]))); return m; });

        /* ------------------------------------------------------------ loose stone, too big to argue with */
        const PADS = ['shelf', 'bothy', 'crest', 'farm', 'chapel', 'meadow'], clearOf = land.clearOf = (x, z, r) => roadGap(x, z) > r && PADS.every(k => Math.hypot(x - place[k].x, z - place[k].z) > r + 13); land.boulders = [];
        for (let t = 0; t < 7200 && land.boulders.length < 760; t++) { const x = rng.r(-506, 506), z = rng.r(-506, 506), k = land.rocky[land.cell(x, z)]; if (rng() > k * k * 1.5 + 0.05 || !clearOf(x, z, 4)) continue; const big = rng(); land.boulders.push({x, z, r: 0.35 + big * big * big * (0.9 + k * 1.5), a: rng() * 6.28, k: rng.i(4), sq: rng.r(0.62, 0.95)}); }

        /* ------------------------------------------------------------ trees that were here first */
        const old = land.old = [], put = (sp, x, z, age, h, o) => old.push(Object.assign({sp, x, z, age, h}, o));
        place.oak = spot(place.chapel.x + 17, place.chapel.z + 6); put('oak', place.oak.x, place.oak.z, 380, 15.5, {name: 'the chapel oak'});
        { const pts = P2.resample(route([place.shelf.x - 62, -58], [place.farm.x + 13, place.farm.z + 17], 0.18), 14); land.pears = []; pts.forEach((p, i) => { if (i === pts.length - 1 || (rng() < 0.18 && i > 1 && i < pts.length - 3)) return; const x = p[0] + rng.r(-1.6, 1.6), z = p[1] + rng.r(-1.6, 1.6); land.pears.push([x, z]); put('pear', x, z, 70 + rng.i(20), rng.r(4, 5.8), {tired: 1}); }); place.pears = spot(...land.pears[0]); } // a line of pears that goes somewhere, if you follow it
        const scatter = (sp, n, x, z, r, h0, h1, test) => { for (let t = 0, k = 0; t < n * 14 && k < n; t++) { const a = rng() * 6.283, d = Math.sqrt(rng()) * r, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (Math.abs(X) > 500 || Math.abs(Z) > 500 || !clearOf(X, Z, 5) || (test && !test(land.cell(X, Z)))) continue; if (old.some(o => Math.hypot(o.x - X, o.z - Z) < 5)) continue; put(sp, X, Z, 15 + rng.i(50), rng.r(h0, h1)); k++; } };
        scatter('juniper', 34, 0, -60, 470, 1.2, 3.4, i => land.rocky[i] > 0.25); scatter('pine', 10, rx(-250), -270, 110, 5, 9.5, i => land.windy[i] > 0.4); scatter('pine', 6, wx(60), 10, 90, 5, 9);
        { const w = main[Math.round(main.length * 0.62)]; scatter('willow', 5, w[0], w[1], 26, 3.5, 6, i => land.wet[i] > 0.4); } scatter('hawthorn', 14, 30, 120, 330, 1.6, 3.2, i => land.soil[i] > 25); scatter('almond', 4, 150, 72, 46, 2.6, 4);
        if (cfg.history === 'charcoal') scatter('holm', 60, gx(-300), -290, 150, 1.4, 3, i => land.soil[i] > 14); if (cfg.history === 'railway') scatter('walnut', 5, place.farm.x, place.farm.z + 24, 40, 6, 9);
        if (cfg.cover === 'some') { scatter('oak', 26, -120, -120, 300, 4, 9, i => land.soil[i] > 34); scatter('birch', 18, gully.x, gully.z, 90, 4, 8); }

        /* ------------------------------------------------------------ odds and ends worth finding on a walk */
        { let bs = -9; for (let t = 0; t < 700; t++) { const x = rng.r(-60, 190), z = rng.r(-400, -270), s = slope(x, z, 5) - mainAt(x, z) / 900; if (s > bs) { bs = s; place.cave = {x, z}; } } }
        place.stone = spot(rx(-150) - 6, -150); place.bees = spot(-238, 46); place.platform = spot(gx(-330) + 60, -330);
        land.flow = flow;

        /* Where does a line of sight meet the hill? Returns [x, y, z] or null. */
        land.ray = (o, d, max) => {
            let t = 0, last = 0, h = 1; max = max || 6000;
            for (let i = 0; i < 700 && t < max; i++) { const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t; h = y - height(x, z); if (h < 0) break; last = t; t += Math.max(0.35, h * 0.42); if (y > 1600 && d[1] > 0) return null; }
            if (h >= 0) return null; let a = last, b = t; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (o[1] + d[1] * m < height(o[0] + d[0] * m, o[2] + d[2] * m)) b = m; else a = m; }
            return [o[0] + d[0] * b, o[1] + d[1] * b, o[2] + d[2] * b];
        };
        return land;
    };
})();
