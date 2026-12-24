/* Paints the ground: the whole country at sixteen pixels to the tile, the paper road atlas that hides what you haven't
 * driven past yet, and the backdrops for showdowns and depots. Pixel buffers only, so a worker can do it. */
(function (root) {
    'use strict';
    const FL = root.FL = root.FL || {};
    const F = FL.F, M = FL.M, W = FL.W, clamp = FL.clamp, H2 = FL.hash2, rgb = F.rgb;
    const P = FL.P = {K: 16};
    const K = P.K, B4 = F.BAYER;

    /* ---------------------------------------------------------------- repeating noise, worked out once */
    const Q = 512, QM = Q - 1;
    const texture = (cell, seed) => {
        const n = Q / cell, o = new Float32Array(Q * Q);
        for (let y = 0; y < Q; y++) { const gy = y / cell, y0 = Math.floor(gy), fy = gy - y0, v = fy * fy * (3 - 2 * fy); for (let x = 0; x < Q; x++) { const gx = x / cell, x0 = Math.floor(gx), fx = gx - x0, u = fx * fx * (3 - 2 * fx), h = (i, j) => H2(((x0 + i) % n) * 13 + seed, ((y0 + j) % n) * 17 + seed * 3), a = h(0, 0), b = h(1, 0), c = h(0, 1), d = h(1, 1); o[y * Q + x] = a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; } }
        return o;
    };
    let A, B, C, G;
    const ready = () => { if (!A) { A = texture(64, 3); B = texture(16, 7); C = texture(4, 11); G = new Float32Array(Q * Q); for (let i = 0; i < Q * Q; i++) G[i] = H2(i, 91); } };
    const at = (t, x, y) => t[((y & QM) << 9) | (x & QM)];
    /* Texture A again, but it never comes round a second time. For skies and hills wider than a texture. */
    const endless = (x, y) => { const X = x / 64, Y = y / 64, i = Math.floor(X), j = Math.floor(Y), p = X - i, q = Y - j, u = p * p * (3 - 2 * p), v = q * q * (3 - 2 * q), h = (m, n) => H2((i + m) * 13 + 3, (j + n) * 17 + 9), a = h(0, 0), b = h(1, 0), c = h(0, 1), d = h(1, 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };

    const pal = l => l.map(rgb);
    const PAL = {
        1: pal(['#4f6d36', '#5d7d3f', '#6c8d48', '#7e9d53', '#93ad63']), 3: pal(['#8a4a2b', '#9e5832', '#b0663a', '#be7747', '#c98a59']), 4: pal(['#857638', '#9e8b43', '#b59f4f', '#c8b260', '#d7c578']),
        5: pal(['#a14420', '#b65227', '#c86131', '#d7743f', '#e38a54']), 6: pal(['#214a2a', '#2c5c33', '#396e3c', '#488147', '#5b9453']), 7: pal(['#cdb9ab', '#dacabd', '#e6dbd0', '#f0e8df', '#faf5ef']), 8: pal(['#a18a64', '#b29a72', '#c2aa81', '#d0ba92', '#dcc9a5'])
    };
    const WHEAT = pal(['#b08c40', '#c2a04d', '#d2b35c', '#dec270', '#e8d088']), PASTURE = pal(['#667f3b', '#748e44', '#849d4e', '#95ab5b', '#a7b96c']), FALLOW = pal(['#8a6540', '#997348', '#a98253', '#b79160', '#c4a171']), STUBBLE = pal(['#b39c66', '#c1ab74', '#ceb982', '#d9c692', '#e3d3a5']);
    const ROCK = pal(['#454f42', '#5a6651', '#758064', '#939a7c', '#b5b69b']), RED = pal(['#5f2a1c', '#7c3a24', '#9a4d2e', '#b5633c', '#cd7f54']), SNOW = pal(['#8fa0b4', '#b4c2d0', '#d3dde6', '#eaf0f4', '#ffffff']);
    const SEA = pal(['#173f61', '#1b4b70', '#21597f', '#296a90', '#377fa1', '#4d98b0', '#74b6bf', '#a9d6d0']), SANDY = pal(['#d2b684', '#dfc696', '#ead5aa', '#f2e2be']), MUD = rgb('#7d8a48');

    /* ---------------------------------------------------------------- where the wet bits are, at full size */
    const mask = function () {
        const w = W.w * K, h = W.h * K, R = new Uint8Array(w * h), L = new Uint8Array(w * h);
        W.fill(K, (x, y) => { R[y * w + x] = 1; });
        // nobody ever drew a coastline with a ruler
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = clamp(x + (at(B, x + 40, y + 9) - 0.5) * 17 + (at(C, x, y) - 0.5) * 5 | 0, 0, w - 1), Y = clamp(y + (at(B, x + 7, y + 140) - 0.5) * 17 + (at(C, x + 30, y) - 0.5) * 5 | 0, 0, h - 1); L[y * w + x] = R[Y * w + X]; }
        // towns that would be standing in the sea get a bit of reclaimed land
        for (let t = 0; t < W.w * W.h; t++) {
            if (!W.land[t]) continue;
            const x0 = (t % W.w) * K, y0 = ((t / W.w) | 0) * K;
            let n = 0;
            for (let y = 0; y < K; y += 2) for (let x = 0; x < K; x += 2) n += L[(y0 + y) * w + x0 + x];
            const need = W.placeAt[t] >= 0 || W.road[t] === 1 || W.road[t] === 2 || W.big.some(b => b.t === t);
            if (n > (need ? 44 : 26)) continue;
            const r = need ? 11.5 : 8;
            for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) { const X = x0 + 8 + x, Y = y0 + 8 + y; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; if (Math.hypot(x, y) < r + (at(B, X, Y) - 0.5) * 6) L[Y * w + X] = 1; }
        }
        return L;
    };
    /* Rough distance, in pixels, to the nearest pixel where test is true. */
    const away = function (L, w, h, v, max) {
        const d = new Uint8Array(w * h), big = Math.min(250, max * 3);
        for (let i = 0; i < w * h; i++) d[i] = L[i] === v ? 0 : big;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let m = d[i]; if (!m) continue; if (x && d[i - 1] + 3 < m) m = d[i - 1] + 3; if (y) { if (d[i - w] + 3 < m) m = d[i - w] + 3; if (x && d[i - w - 1] + 4 < m) m = d[i - w - 1] + 4; if (x < w - 1 && d[i - w + 1] + 4 < m) m = d[i - w + 1] + 4; } d[i] = m; }
        for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; let m = d[i]; if (!m) continue; if (x < w - 1 && d[i + 1] + 3 < m) m = d[i + 1] + 3; if (y < h - 1) { if (d[i + w] + 3 < m) m = d[i + w] + 3; if (x < w - 1 && d[i + w + 1] + 4 < m) m = d[i + w + 1] + 4; if (x && d[i + w - 1] + 4 < m) m = d[i + w - 1] + 4; } d[i] = m; }
        return d;
    };
    /* Roads and rivers are strokes: how far each pixel is from the middle of one, and how far along it. */
    const strokes = function (w, h) {
        const road = new Uint8Array(w * h).fill(99), kind = new Uint8Array(w * h), along = new Uint8Array(w * h), river = new Uint8Array(w * h).fill(99), rk = new Uint8Array(w * h);
        const stamp = (D, V, X, Y, v, r, S, s) => { const x0 = Math.max(0, Math.floor(X - r)), x1 = Math.min(w - 1, Math.ceil(X + r)), y0 = Math.max(0, Math.floor(Y - r)), y1 = Math.min(h - 1, Math.ceil(Y + r)); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const d = Math.hypot(x + 0.5 - X, y + 0.5 - Y) * 10, i = y * w + x; if (d < D[i]) { D[i] = d; V[i] = v; if (S) S[i] = s; } } };
        const quad = (a, b, c, f) => { const n = Math.ceil((Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) * 1.4); for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; f(u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1], t); } };
        for (let pass = 3; pass > 0; pass--) for (let t = 0; t < W.w * W.h; t++) {
            if (!W.link[t]) continue;
            const x = t % W.w, y = (t / W.w) | 0, c = [x * K + 8, y * K + 8], ends = [];
            for (let d = 0; d < 8; d++) if (W.link[t] >> d & 1) { const u = t + W.DX[d] + W.DY[d] * W.w, k = Math.max(W.road[t], W.road[u]); if (k === pass) ends.push([c[0] + W.DX[d] * 8, c[1] + W.DY[d] * 8, d]); }
            if (!ends.length) continue;
            const draw = (X, Y, s) => { const j = pass === 2 ? 1.6 : 0.7; stamp(road, kind, X + (at(B, X * 2 | 0, Y * 2 | 0) - 0.5) * j, Y + (at(B, Y * 2 | 0, X * 2 | 0) - 0.5) * j, pass, 4.5, along, s); };
            if (ends.length === 2) quad(ends[0], c, ends[1], (X, Y, q) => draw(X, Y, (q * 16 | 0) + 1)); else ends.forEach(e => quad(e, [(e[0] + c[0]) / 2, (e[1] + c[1]) / 2], c, (X, Y, q) => draw(X, Y, (q * 8 | 0) + 1)));
        }
        W.RIVERS.forEach((R, n) => { for (let i = 1; i < R.p.length; i++) { const a = [W.px(R.p[i - 1][0]) * K, W.py(R.p[i - 1][1]) * K], b = [W.px(R.p[i][0]) * K, W.py(R.p[i][1]) * K], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < l; s += 0.8) { const t = s / l, X = a[0] + (b[0] - a[0]) * t, Y = a[1] + (b[1] - a[1]) * t, k = Math.min(1, t * 4, (1 - t) * 4); stamp(river, rk, X + (at(B, X + n * 40 | 0, Y | 0) - 0.5) * 22 * k + (at(C, X | 0, Y | 0) - 0.5) * 2, Y + (at(B, X | 0, Y + 200 | 0) - 0.5) * 22 * k, R.w, 7); } } });
        return {road, kind, along, river, rk};
    };

    /* ---------------------------------------------------------------- the ground */
    P.ground = function (tell) {
        ready(); W.build();
        const w = W.w * K, h = W.h * K, N = W.w * W.h, L = mask(), dl = away(L, w, h, 1, 80), ds = away(L, w, h, 0, 40), S = strokes(w, h), out = new Uint8ClampedArray(w * h * 4);
        P.keep = {L, S};
        if (tell) tell(0.15);
        // what a sea tile would be if it were land, so beaches have something behind them
        const type = new Uint8Array(N);
        for (let t = 0; t < N; t++) { type[t] = W.terr[t]; if (!type[t]) { const x = t % W.w, y = (t / W.w) | 0; let bd = 99; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const a = x + i, b = y + j; if (a < 0 || b < 0 || a >= W.w || b >= W.h) continue; const k = W.terr[b * W.w + a]; if (k && k !== 9 && k !== 7 && i * i + j * j < bd) { bd = i * i + j * j; type[t] = k; } } } }
        const isPeak = (x, y) => x >= 0 && y >= 0 && x < W.w && y < W.h && W.terr[y * W.w + x] === 9 ? 1 : 0;
        const under = new Uint8Array(N); // the country a range stands in
        for (let t = 0; t < N; t++) if (W.terr[t] === 9) { const x = t % W.w, y = (t / W.w) | 0; let bd = 99, k = 3; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const a = x + i, b = y + j; if (a < 0 || b < 0 || a >= W.w || b >= W.h) continue; const q = W.terr[b * W.w + a]; if (q && q !== 9 && i * i + j * j < bd) { bd = i * i + j * j; k = q; } } under[t] = k; }
        const near = new Uint8Array(N); // is there a range within a tile or two?
        for (let t = 0; t < N; t++) if (W.terr[t] === 9) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const u = t + i + j * W.w; if (u >= 0 && u < N) near[u] = 1; }
        const high = function (x, y) {
            const X = x + (at(B, x + 90, y) - 0.5) * 12, Y = y + (at(B, x, y + 170) - 0.5) * 12, gx = X / K - 0.5, gy = Y / K - 0.5, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
            const m = (isPeak(x0, y0) * (1 - fx) + isPeak(x0 + 1, y0) * fx) * (1 - fy) + (isPeak(x0, y0 + 1) * (1 - fx) + isPeak(x0 + 1, y0 + 1) * fx) * fy;
            if (m < 0.12) return 0;
            const r1 = 1 - Math.abs(at(B, x + 31, y + 77) * 2 - 1), r2 = 1 - Math.abs(at(B, x * 2 + 9, y * 2 + 40) * 2 - 1), k = Math.min(1, (m - 0.12) * 1.5);
            return k * (3 + 17 * r1 * r1 + 5 * r2 + 2 * at(C, x, y));
        };
        const top = new Int32Array(w);
        for (let x = 0; x < w; x++) top[x] = h;
        for (let y = h - 1; y >= 0; y--) {
            if (tell && y % 200 === 0) tell(0.15 + 0.75 * (1 - y / h));
            const ty0 = (y / K) | 0;
            for (let x = 0; x < w; x++) {
                const i = y * w + x, a = at(A, x, y), b = at(B, x, y), c = at(C, x, y), g = at(G, x, y), dz = B4[(y & 3) << 2 | x & 3], tile = ty0 * W.w + ((x / K) | 0);
                let col, z = 0, lit = 1;
                if (!L[i]) {
                    // water: shallow near the coast, a reef up the Queensland side
                    const d = dl[i] / 3, v = 7 - Math.min(6.4, Math.sqrt(d) * 0.86) + (b - 0.5) * 0.9 + (a - 0.5) * 1.2;
                    let k = v + dz * 0.8;
                    if (d < 2.4 && (c > 0.35 || d < 1.2)) k = 7;
                    const lon = x / K / 2.571 + 112.4, lat = -(y / K / 2.87) - 9.6;
                    if (lat > -24.6 && lon > 143 && d > 11 && d < 52) { const rf = at(B, x + 60, y + 11) * 0.62 + at(A, x, y + 40) * 0.52 + (c - 0.5) * 0.3 - Math.abs(d - 30) * 0.008; if (rf > 0.6) k = Math.max(k, 3.4 + Math.min(3.2, (rf - 0.6) * 17) + dz * 1.4); }
                    if ((y + (at(B, x, y) * 6 | 0)) % 9 === 0 && g > 0.9 && k < 5) k += 1.1;
                    col = SEA[clamp(k | 0, 0, 7)];
                } else {
                    const wx = x + (at(A, x + 300, y + 60) - 0.5) * 74 + (at(B, x + 13, y + 5) - 0.5) * 26 + (at(C, x, y + 9) - 0.5) * 7, wy = y + (at(A, x + 44, y + 333) - 0.5) * 74 + (at(B, x + 201, y + 77) - 0.5) * 26 + (at(C, x + 9, y) - 0.5) * 7;
                    const tx = clamp((wx / K) | 0, 0, W.w - 1), ty = clamp((wy / K) | 0, 0, W.h - 1), tt = ty * W.w + tx;
                    let k = type[tt], red = false;
                    if (k === 9) { k = under[tt] || 3; }
                    if (near[tile]) { z = high(x, y); red = k === 3 || k === 5 || k === 4 && tx < 80; }
                    let v = 0.5 + (a - 0.5) * 0.75 + (b - 0.5) * 0.7 + (c - 0.5) * 0.4;
                    let R = PAL[k] || PAL[1];
                    if (k === 2) {
                        // paddocks, each ploughed by somebody with an opinion
                        const u = x * 0.94 + y * 0.34, q = y * 0.94 - x * 0.34, pw = 15, ph = 11, r = Math.floor(q / ph), s = Math.floor((u + H2(r, 5) * pw) / pw), n = H2(s, r * 3 + 1), e1 = ((q % ph) + ph) % ph, e2 = (((u + H2(r, 5) * pw) % pw) + pw) % pw;
                        R = n < 0.4 ? WHEAT : n < 0.72 ? PASTURE : n < 0.86 ? STUBBLE : FALLOW;
                        v = 0.5 + (b - 0.5) * 0.35 + (c - 0.5) * 0.35 + ((Math.floor(n * 7) & 1 ? e1 : e2) % 3 < 1 ? -0.13 : 0.05);
                        if (e1 < 1 || e2 < 1) v -= 0.3;
                    } else if (k === 5) v += Math.sin((x * 0.35 - y * 0.62 + (b - 0.5) * 11) * 0.62) * 0.3; // dunes, all running the same way
                    else if (k === 6) v += (c - 0.5) * 0.7; else if (k === 7) v += Math.abs(at(B, x * 2, y * 2) - 0.5) < 0.035 ? -0.5 : 0.16;
                    else if (k === 3 && (c > 0.74 && b > 0.42 || g > 0.985)) R = PAL[1], v -= 0.12; else if (k === 4 && c > 0.68 && a > 0.4) R = PAL[1], v += 0.05; else if (k === 8 && g > 0.93) v -= 0.55; else if (k === 1 && b > 0.66 && c > 0.5) v -= 0.18;
                    if (z > 1.2) { R = red ? RED : ROCK; const lat = -(y / K / 2.87) - 9.6, lon = x / K / 2.571 + 112.4; if (z > 13 + b * 5 && (lat < -41 || lat < -35.6 && lat > -37.5 && lon > 146)) R = SNOW; v = 0.42 + (c - 0.5) * 0.4 + z * 0.006; }
                    col = R[clamp((v * 5 + dz * 0.9) | 0, 0, 4)];
                    // hills: which way the slope faces, and whether something taller is in the way of the sun
                    if (near[tile]) {
                        const sx = (high(x + 1, y) - high(x - 1, y)) / 2, sy = (high(x, y + 1) - high(x, y - 1)) / 2, l = Math.hypot(sx, sy, 1);
                        lit = 0.42 + 0.76 * Math.max(0, (0.62 * sx - 0.34 * sy + 0.72) / l);
                        for (let q = 4; q <= 20; q += 4) if (high(x - q * 0.88 | 0, y + q * 0.48 | 0) > z + q * 0.95) { lit *= 0.68; break; }
                        lit = Math.round(lit * 9 + dz) / 9;
                    }
                    const d = ds[i] / 3, r = S.river[i] / 10, rw = S.rk[i];
                    if (r < 7 && z < 1) { const wet = rw * 0.62; if (r < wet) { col = SEA[r < wet * 0.55 ? 4 : 5]; } else if (r < wet + 1) col = k === 3 || k === 5 ? SANDY[1] : MUD; else if (r < wet + 2.6 + b * 3 && c > 0.42) { const q = PAL[1]; col = q[clamp((v * 5 + dz) | 0, 0, 3)]; } }
                    if (d < 2.6 + b * 2.4 && z < 1 && r > 2) {
                        if (k === 8) col = d < 1.5 ? rgb0 : d < 3 ? SANDY[3] : col; // the Bight: no beach, just an edge
                        else if (k === 6 && b < 0.45) col = PAL[6][0]; else col = SANDY[clamp((d * 0.9 + c * 1.6) | 0, 0, 3)];
                    }
                    const rd = S.road[i] / 10;
                    if (rd < 4.4 && z < 3) {
                        const kd = S.kind[i];
                        if (kd === 1) { if (rd < 2.7) { const s = S.along[i]; col = rd < 0.62 && (s % 8) < 5 ? LINE : rd < 2.1 ? (g > 0.8 ? ASPH2 : ASPH) : EDGE; lit = 1; } else if (rd < 3.7) { col = c > 0.3 ? SHOULDER : col; } else lit *= 0.93; } else if (kd === 2) { if (rd < 2.4 + (c - 0.5) * 0.8) { col = rd > 0.7 && rd < 1.7 ? RUT : DIRT; if (g > 0.85) col = DIRT2; lit = 1; } else if (rd < 3.2) col = DIRTE; }
                    }
                }
                if (!L[i] && S.road[i] < 8 && S.kind[i] === 3 && S.along[i] % 8 < 4) col = FERRY;
                // stand the hills up: near ones hide what is behind them
                const sy = Math.max(0, Math.round(y - z));
                if (sy < top[x]) { for (let yy = Math.min(top[x] - 1, y); yy >= sy; yy--) { const q = (yy * w + x) * 4; out[q] = col[0] * lit; out[q + 1] = col[1] * lit; out[q + 2] = col[2] * lit; out[q + 3] = 255; } top[x] = sy; }
            }
        }
        return {w, h, d: out};
    };
    const rgb0 = rgb('#8d7a5c'), LINE = rgb('#efe6c8'), ASPH = rgb('#6f6d70'), ASPH2 = rgb('#7b797b'), EDGE = rgb('#57555a'), SHOULDER = rgb('#b7a27c'), DIRT = rgb('#c98f5a'), DIRT2 = rgb('#b87d4a'), RUT = rgb('#a86c3e'), DIRTE = rgb('#8d5a34'), FERRY = rgb('#e2eee9');

    /* ---------------------------------------------------------------- bits of country, stood about where nothing else is */
    const blend = P.blend = function (o, s, x, y) { // draw sprite s with its feet at x, y
        x = Math.round(x - s.ox); y = Math.round(y - s.oy);
        for (let j = 0; j < s.h; j++) { const Y = y + j; if (Y < 0 || Y >= o.h) continue; for (let i = 0; i < s.w; i++) { const X = x + i; if (X < 0 || X >= o.w) continue; const q = (j * s.w + i) * 4, a = s.d[q + 3]; if (!a) continue; const p = (Y * o.w + X) * 4, k = a / 255; o.d[p] += (s.d[q] - o.d[p]) * k; o.d[p + 1] += (s.d[q + 1] - o.d[p + 1]) * k; o.d[p + 2] += (s.d[q + 2] - o.d[p + 2]) * k; if (o.d[p + 3] < 255) o.d[p + 3] = Math.max(o.d[p + 3], a); } }
    };
    const LOOK = P.LOOK = {yaw: 0.5, pitch: 0.62};
    const shots = {};
    P.deco = (k, s) => shots[k + s] || (shots[k + s] = F.shoot(M.DECO[k](), Object.assign({s: s || 1}, LOOK)));
    P.decorate = function (o, busy) {
        ready();
        const N = W.w * W.h, put = [], taken = new Uint8Array(N);
        const block = (t, r) => { const x = t % W.w, y = (t / W.w) | 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < W.w && b < W.h) taken[b * W.w + a] = 1; } };
        W.places.forEach(p => { block(p.t, p.city ? 1 : 0); if (p.city) [2, -2].forEach(q => { taken[p.t + q] = 1; }); });
        for (let t = 0; t < N; t++) if (busy && busy[t]) taken[t] = 1;
        const pick = (l, r) => { let s = 0; for (let i = 0; i < l.length; i += 2) s += l[i + 1]; r *= s; for (let i = 0; i < l.length; i += 2) if ((r -= l[i + 1]) <= 0) return l[i]; return l[0]; };
        const S = {1: ['gum', 5, 'round', 4, 'gum2', 3, 'bush', 2, 'sheep', 0.6, 'cow', 0.5, 'farm', 0.35], 2: ['gum', 2, 'hay', 1.6, 'sheep', 1.4, 'cow', 0.7, 'mill', 0.5, 'farm', 0.6, 'round', 1], 3: ['mulga', 6, 'spinifex', 4, 'dead', 1.2, 'redrock', 1.2, 'bush', 2.4, 'roo', 0.5, 'mill', 0.15, 'camel', 0.12], 4: ['gum', 4, 'gum2', 1.6, 'termite', 1.6, 'mulga', 2.4, 'spinifex', 2, 'cow', 0.3, 'roo', 0.4], 5: ['spinifex', 6, 'redrock', 1, 'dead', 0.5, 'camel', 0.3], 6: ['jungle', 9, 'palm', 2, 'round', 1], 8: ['bush', 5, 'spinifex', 2, 'roo', 0.25, 'camel', 0.08], 9: ['pine', 2]};
        const DENSE = {1: 0.62, 2: 0.3, 3: 0.5, 4: 0.62, 5: 0.3, 6: 1.35, 7: 0, 8: 0.3, 9: 0.5};
        const L = P.keep && P.keep.L, fw = W.w * K;
        for (let y = 0; y < W.h; y++) for (let x = 0; x < W.w; x++) {
            const t = y * W.w + x, k = W.terr[t];
            if (!k) {
                // things at sea
                const r = H2(t, 77), lon = W.lonOf(x), lat = W.latOf(y);
                let d = 9; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const u = t + i + j * W.w; if (u >= 0 && u < N && W.terr[u]) d = Math.min(d, Math.max(Math.abs(i), Math.abs(j))); }
                if (d === 9 && r < 0.006) put.push(['ship', x * K + 8, y * K + 8, 0.9]); else if (d === 3 && r < 0.03 && lat < -31) put.push(['whale', x * K + 8, y * K + 8, 0.9]); else if (d === 2 && r < 0.05 && lon > 143) put.push(['yacht', x * K + 8, y * K + 8, 1]);
                continue;
            }
            if (taken[t] || W.road[t] || !S[k]) continue;
            const dens = DENSE[k] * (0.45 + 1.1 * at(A, x * 40, y * 40)), n = Math.floor(dens) + (H2(t, 3) < dens % 1 ? 1 : 0);
            for (let i = 0; i < n * (k === 6 ? 2 : k === 1 || k === 4 ? 2 : 1); i++) {
                const X = x * K + 2 + H2(t, 10 + i) * 12, Y = y * K + 3 + H2(t, 30 + i) * 12;
                let id = pick(S[k], H2(t, 50 + i));
                if (k === 4 && x < 46 && id === 'gum2' && H2(t, 9) < 0.7) id = 'boab';
                if (k === 9 && (W.latOf(y) > -28)) continue;
                if (L && !L[(Y | 0) * fw + (X | 0)]) continue;
                put.push([id, X, Y, k === 6 ? 0.92 : 0.86]);
            }
        }
        put.sort((a, b) => a[2] - b[2]).forEach(q => blend(o, P.deco(q[0], q[3]), q[1], q[2]));
        return o;
    };

    /* ---------------------------------------------------------------- the road atlas: every place you've only heard about */
    P.paper = function () {
        ready(); W.build();
        const w = W.w * K, h = W.h * K, L = P.keep ? P.keep.L : mask(), S = P.keep ? P.keep.S : strokes(w, h), dl = away(L, w, h, 1, 24), ds = away(L, w, h, 0, 8), out = new Uint8ClampedArray(w * h * 4);
        const TINT = [0, [238, 214, 178], [243, 224, 178], [231, 220, 182], [240, 226, 170], [229, 226, 190], [226, 232, 200], [222, 226, 190]], INK = [96, 78, 62];
        const rings = [[430, 640, 92], [1180, 300, 74], [1010, 1240, 100], [250, 1330, 84]];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = y * w + x, a = at(A, x, y), b = at(B, x, y), c = at(C, x, y), g = at(G, x, y), dz = B4[(y & 3) << 2 | x & 3];
            let r, e, u;
            if (L[i]) {
                const T = TINT[W.state[Math.min(W.h - 1, (y / K) | 0) * W.w + Math.min(W.w - 1, (x / K) | 0)]] || TINT[3];
                r = T[0]; e = T[1]; u = T[2];
                if (ds[i] < 4) { r = INK[0]; e = INK[1]; u = INK[2]; }
                const t = ((y / K) | 0) * W.w + ((x / K) | 0);
                if (W.terr[t] === 9 && ((x - y * 0.5) & 7) < 1 && b > 0.4) { r *= 0.76; e *= 0.74; u *= 0.72; }
                const rd = S.road[i], k = S.kind[i];
                if (rd < 24 && k === 1) { if (rd < 9) { r = 196; e = 74; u = 52; } else if (rd < 18) { r = 246; e = 214; u = 150; } else { r = 150; e = 92; u = 70; } } else if (rd < 10 && k === 2 && S.along[i] % 8 < 5) { r = 164; e = 112; u = 82; }
                if (S.river[i] < 7) { r = 120; e = 164; u = 180; }
            } else {
                r = 198; e = 215; u = 210;
                const d = dl[i] / 3;
                if (d < 9 && (d | 0) % 3 === 0) { r = 152; e = 182; u = 186; }
                if (S.road[i] < 7 && S.kind[i] === 3 && S.along[i] % 8 < 5) { r = 180; e = 84; u = 62; }
            }
            // paper: fibres, foxing, folds and somebody's coffee
            let k = 0.95 + (a - 0.5) * 0.1 + (b - 0.5) * 0.05 + (c - 0.5) * 0.045 + (g - 0.5) * 0.03 + dz * 0.012;
            const fx = (x + 60) % 432, fy = (y + 110) % 400;
            if (fx < 2 || fy < 2) k *= 0.88; else if (fx < 4 || fy < 4) k *= 1.05; else if (fx < 30) k *= 1 - (30 - fx) * 0.0016; else if (fx > 402) k *= 1 - (fx - 402) * 0.002;
            for (let q = 0; q < 4; q++) { const R = rings[q], d = Math.hypot(x - R[0], (y - R[1]) * 1.03) + (b - 0.5) * 5; if (Math.abs(d - R[2]) < 4 + c * 3) { r *= 0.84; e *= 0.76; u *= 0.62; } else if (d < R[2] && c > 0.6) { r *= 0.985; e *= 0.97; u *= 0.94; } }
            const p = i * 4;
            out[p] = r * k; out[p + 1] = e * k; out[p + 2] = u * k; out[p + 3] = 255;
        }
        return {w, h, d: out};
    };
    /* Tear the paper back along whatever has been explored. seen(x, y) is a tile test. put gets one tile at a time:
     * 256 codes, 3 paper, 2 the white torn edge, 1 its shadow on the ground, 0 nothing. */
    P.tear = function (seen, tx, ty, code) {
        ready();
        let all = 1, any = 0;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const s = seen(tx + i, ty + j) ? 1 : 0; all &= s; any |= s; }
        if (all) { code.fill(0); return 0; }
        if (!any) { code.fill(3); return 3; }
        for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) {
            const X = tx * K + x, Y = ty * K + y, gx = (x + 0.5) / K - 0.5, gy = (y + 0.5) / K - 0.5, i0 = gx < 0 ? -1 : 0, j0 = gy < 0 ? -1 : 0, fx = gx - i0, fy = gy - j0, q = (i, j) => seen(tx + i0 + i, ty + j0 + j) ? 1 : 0;
            const v = (q(0, 0) * (1 - fx) + q(1, 0) * fx) * (1 - fy) + (q(0, 1) * (1 - fx) + q(1, 1) * fx) * fy + (at(B, X, Y) - 0.5) * 0.5 + (at(C, X, Y) - 0.5) * 0.22;
            code[y * K + x] = v > 0.6 ? 0 : v > 0.5 ? 1 : v > 0.42 ? 2 : 3;
        }
        return 1;
    };

    /* ---------------------------------------------------------------- backdrops */
    const SKY = {day: ['#5f9fc6', '#a9cfdd', '#e9ead2'], dawn: ['#4d6a9c', '#c98f8a', '#f6cf96'], dusk: ['#39355f', '#b0587a', '#f3a45e'], storm: ['#3b4a58', '#65747c', '#a7b0a6'], heat: ['#7fb0c4', '#d9d3b0', '#f6dca4']};
    const sky = function (o, w, hz, id, seed) {
        const S = SKY[id].map(rgb), storm = id === 'storm';
        for (let y = 0; y < hz; y++) for (let x = 0; x < w; x++) {
            // clouds get fewer and smaller on the way down to the hills
            const cl = endless(x + seed * 31, y * 3 + seed * 7) * 0.7 + at(B, x + seed * 11, y * 2) * 0.3, t = clamp(y / hz + B4[(y & 3) << 2 | x & 3] * 0.09, 0, 1), q = t < 0.55 ? 0 : 1, f = q ? (t - 0.55) / 0.45 : t / 0.55, p = (y * w + x) * 4, puff = cl > (storm ? 0.4 : 0.6) + Math.pow(y / hz, 4) * 0.5 ? 0.34 : 0;
            for (let c = 0; c < 3; c++) { const v = S[q][c] + (S[q + 1][c] - S[q][c]) * (Math.round(f * 8) / 8); o[p + c] = v + ((storm ? 60 : 255) - v) * puff * (storm ? 0.7 : 1); }
            o[p + 3] = 255;
        }
    };
    /* A place to have a showdown. k: terrain, w by h pixels, hz: where the horizon is. */
    P.field = function (k, w, h, hz, seed, time) {
        ready();
        const o = {w, h, d: new Uint8ClampedArray(w * h * 4)}, R = k === 2 ? WHEAT : PAL[k] || PAL[1], far = {1: '#5f7f58', 2: '#8a9a5c', 3: '#a0613f', 4: '#8f8a4f', 5: '#b4552d', 6: '#2f5d3a', 7: '#b9a89c', 8: '#b5a17c'}[k] || '#6f7f5c', FARC = rgb(far), TREE = rgb({1: '#4c6b3e', 2: '#66783f', 3: '#7a5a36', 4: '#6d6d36', 5: '#8f4324', 6: '#1f4529', 7: '#a4938a', 8: '#9a875f'}[k] || '#4c6b3e');
        sky(o.d, w, hz, time || 'day', seed);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const p = (y * w + x) * 4, hill = hz - 5 - endless(x + seed * 57, 9) * 17 - at(B, x + seed * 23, 4) * 3, trees = hz - 1 - at(B, x * 2 + seed * 9, 40) * 6 - at(C, x + seed, 3) * 4 * (k === 8 || k === 7 || k === 5 ? 0.2 : 1);
            let c = null, l = 1;
            if (y >= hz) {
                const t = (y - hz) / (h - hz), sx = (x - w / 2) / (0.62 + t * 0.5) + seed * 97 | 0, sy = Math.pow(t, 0.7) * 260 + seed * 41 | 0;
                let v = 0.46 + (at(A, sx, sy) - 0.5) * 0.7 + (at(B, sx, sy * 2) - 0.5) * 0.6 + (at(C, x, y * 2) - 0.5) * 0.36;
                if (k === 5) v += Math.sin((sx * 0.1 + sy * 0.5) * 0.5) * 0.14;
                c = R[clamp((v * 5 + B4[(y & 3) << 2 | x & 3] * 0.9) | 0, 0, 4)];
                l = 0.84 + 0.2 * t;
                // a highway along the back, just clear of a depot's concrete
                const rd = y - hz - 5; if (rd >= 0 && rd < 9) { c = rd === 0 || rd === 8 ? SHOULDER : rd === 4 && (x + seed * 9) % 22 < 12 ? LINE : ASPH; l = 0.94; }
            } else if (y >= trees) { c = TREE; l = 0.9 + at(C, x, y) * 0.24; } else if (y >= hill) { c = FARC; l = 0.98 + (y - hill) * 0.006 + (at(B, x + 7, y * 2) - 0.5) * 0.12; }
            if (c) { const t = clamp(time === 'dusk' ? 0.84 : time === 'storm' ? 0.78 : time === 'dawn' ? 0.93 : 1, 0, 1); o.d[p] = c[0] * l * t * (time === 'dusk' ? 1.08 : 1); o.d[p + 1] = c[1] * l * t * (time === 'dusk' ? 0.94 : 1); o.d[p + 2] = c[2] * l * t; o.d[p + 3] = 255; }
        }
        return o;
    };
    /* The yard behind a depot's fence. */
    P.yard = function (id, w, h, hz, pal) {
        ready(); W.build();
        const p = W.byId[id], k = W.terr[p.t] || 1, seed = p.i + 3, time = ['day', 'dawn', 'day', 'heat', 'dusk'][p.i % 5], o = P.field(k, w, h, hz, seed, time), sk = F.shoot(M.CITY[id](), {yaw: 0.42, pitch: 0.2, s: 1.24, shadow: 0, pal}), x0 = Math.round(w * 0.5);
        // the city itself, off in the haze
        const hue = rgb({day: '#bcd3d6', dawn: '#d9b39a', dusk: '#a9607a', heat: '#e2d3a8'}[time]);
        for (let j = 0; j < sk.h; j++) for (let i = 0; i < sk.w; i++) { const q = (j * sk.w + i) * 4; if (!sk.d[q + 3]) continue; const X = x0 + i - sk.ox, Y = hz + 5 + j - sk.oy; if (X < 0 || Y < 0 || X >= w || Y >= h || Y > hz + 1) continue; const u = (Y * w + X) * 4; for (let c = 0; c < 3; c++) o.d[u + c] = sk.d[q + c] * 0.56 + hue[c] * 0.44; }
        const lot = [118, 116, 118], lot2 = [132, 130, 130];
        for (let y = hz; y < h; y++) for (let x = 0; x < w; x++) {
            const t = (y - hz) / (h - hz), e = 10 + (at(B, x, y) - 0.5) * 9, u = (y * w + x) * 4, inside = y > hz + 16 + (at(B, x, 3) - 0.5) * 5 && y < h - 24 + (at(B, x, 90) - 0.5) * 3 && x > e && x < w - e;
            if (inside) { const v = (at(B, x, y * 2) - 0.5) * 16 + (at(C, x, y) - 0.5) * 12 + B4[(y & 3) << 2 | x & 3] * 9, m = at(A, x * 2 + 40, y * 3) > 0.62 ? lot : lot2, crack = Math.abs(at(B, x + 90, y * 2 + 20) - 0.5) < 0.012 ? -22 : 0; for (let c = 0; c < 3; c++) o.d[u + c] = m[c] + v + crack + t * 8 + (c === 0 ? 5 : c === 2 ? -3 : 0); } else if (y > h - 15) { const r = y - h + 15, c = r < 2 ? EDGE : r === 8 && x % 26 < 14 ? LINE : ASPH; for (let q = 0; q < 3; q++) o.d[u + q] = c[q] + (at(C, x, y) - 0.5) * 10; }
        }
        return o;
    };
    P.at = (n, x, y) => { ready(); return at({A, B, C, G}[n], x, y); };
    P.SKY = SKY;
})(typeof globalThis !== 'undefined' ? globalThis : window);
