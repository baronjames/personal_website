/* The paintbox. Every texture in the game is brushed on here, at loading time, by a computer pretending to have wrists. */
(function () {
    'use strict';
    const VALE = globalThis.VALE, Paint = VALE.Paint = {}, {TAU, clamp, sat, lerp} = VALE;
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; }, ctx = c => c.getContext('2d', {willReadFrequently: true});
    const B = v => clamp(Math.round(v * 255), 0, 255), rgb = (r, g, b, a) => `rgba(${B(r)},${B(g)},${B(b)},${a === undefined ? 1 : a})`;

    /* One touch of a loaded brush: a body, a ragged end, and the marks of the bristles. col is a function of brightness. */
    const dab = Paint.dab = (g, r, x, y, l, w, a, col, o) => {
        o = o || {}; g.save(); g.translate(x, y); g.rotate(a); const tip = o.tip === undefined ? 0.35 : o.tip, bend = (r() - 0.5) * w * 0.7 * (o.bend === undefined ? 1 : o.bend);
        g.beginPath(); g.moveTo(-l / 2, 0); g.bezierCurveTo(-l * 0.42, -w * 0.62, l * 0.1, -w * 0.62 + bend, l / 2, bend * 0.6 - w * 0.08 * tip); g.bezierCurveTo(l * 0.36, w * 0.46 + bend, -l * 0.3, w * 0.66, -l / 2, 0); g.fillStyle = col(0); g.fill();
        g.clip(); const n = Math.max(2, Math.round(w / 3)); g.lineWidth = Math.max(0.8, w / n * 0.8); for (let i = 0; i < n; i++) { const q = (i + 0.5) / n - 0.5; g.strokeStyle = col((r() - 0.5) * (o.bristle === undefined ? 0.3 : o.bristle) - q * (o.round === undefined ? 0.25 : o.round)); g.globalAlpha = 0.75; g.beginPath(); g.moveTo(-l / 2, q * w * 0.5); g.quadraticCurveTo(0, q * w * 1.2, l / 2, q * w * 0.7 + bend * 0.6); g.stroke(); }
        g.restore();
    };

    /* ---------------------------------------------------------------- soft noise that repeats */
    Paint.noise = () => {
        const N = 256, d = new Uint8Array(N * N * 4), r = VALE.rng(5);
        for (let c = 0; c < 4; c++) {
            const f = new Float32Array(N * N); let amp = 1, tot = 0;
            for (let cells = c < 2 ? 4 : 8; cells <= 128; cells *= 2) {
                const g = new Float32Array(cells * cells).map(() => r()), s = cells / N; tot += amp;
                for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = x * s, b = y * s, i = a | 0, j = b | 0; let u = a - i, v = b - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const I = (i + 1) % cells, J = (j + 1) % cells; f[y * N + x] += amp * ((g[j * cells + i] * (1 - u) + g[j * cells + I] * u) * (1 - v) + (g[J * cells + i] * (1 - u) + g[J * cells + I] * u) * v); }
                amp *= 0.55;
            }
            let lo = 1e9, hi = -1e9; f.forEach(v => { lo = Math.min(lo, v); hi = Math.max(hi, v); }); for (let i = 0; i < N * N; i++) d[i * 4 + c] = (f[i] - lo) / (hi - lo) * 255;
        }
        return {w: N, h: N, data: d};
    };

    /* ---------------------------------------------------------------- brush strokes on nothing in particular: three layers, three directions */
    const wrapped = (S, x, y, m, f) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const X = x + a * S, Y = y + b * S; if (X > -m && Y > -m && X < S + m && Y < S + m) f(X, Y); } };
    const strokeLayer = (S, seed, n, o) => {
        const c = canvas(S), g = ctx(c), r = VALE.rng(seed); g.fillStyle = '#808080'; g.fillRect(0, 0, S, S); g.lineCap = 'round';
        for (let i = 0; i < n; i++) {
            const x = r() * S, y = r() * S, l = r.r(o.l0, o.l1), w = r.r(o.w0, o.w1), a = o.a + r.gauss() * o.da, t = 0.5 + r.gauss() * o.t, s = r.get();
            wrapped(S, x, y, l, (X, Y) => { r.set(s); g.save(); g.translate(X, Y); g.rotate(a); const m = Math.round(w / 2.1), bend = (r() - 0.5) * l * 0.16; for (let k = 0; k < m; k++) { const q = (k / m - 0.5) * w, v = t + (r() - 0.5) * 0.2 + (k / m - 0.5) * -0.1, e = l * (0.72 + r() * 0.28) / 2; g.strokeStyle = rgb(v, v, v, o.alpha || 0.7); g.lineWidth = 2.2; g.beginPath(); g.moveTo(-e, q); g.quadraticCurveTo(0, q + bend, e, q); g.stroke(); } g.restore(); });
        }
        return g.getImageData(0, 0, S, S).data;
    };
    Paint.strokes = () => {
        const S = 512, a = strokeLayer(S, 11, 620, {l0: 60, l1: 150, w0: 14, w1: 30, a: 0.35, da: 0.55, t: 0.26}), b = strokeLayer(S, 12, 900, {l0: 34, l1: 90, w0: 8, w1: 18, a: -0.9, da: 0.7, t: 0.28}), c = strokeLayer(S, 13, 1500, {l0: 16, l1: 44, w0: 4, w1: 9, a: 1.3, da: 1.2, t: 0.3}), d = new Uint8Array(S * S * 4);
        for (let i = 0; i < S * S; i++) { d[i * 4] = a[i * 4]; d[i * 4 + 1] = b[i * 4]; d[i * 4 + 2] = c[i * 4]; d[i * 4 + 3] = 255; } return {w: S, h: S, data: d};
    };

    /* ---------------------------------------------------------------- foliage. Red is light and dark, green shifts the hue, blue is petals */
    Paint.COLS = 8; Paint.ROWS = 4;
    Paint.leaves = () => {
        const T = 256, W = T * 8, H = T * 4, c = canvas(W, H), g = ctx(c), r = VALE.rng(77); g.lineCap = 'round';
        const tile = (i, f) => { g.save(); g.beginPath(); g.rect((i % 8) * T, (i / 8 | 0) * T, T, T); g.clip(); g.translate((i % 8) * T + T / 2, (i / 8 | 0) * T + T / 2); f(); g.restore(); };
        const col = (t, h, p) => q => rgb(sat(t + q), h, p || 0);
        /* a clump: dark dabs first, light ones last and towards the top left */
        const clump = (n, R, l0, l1, w0, w1, o) => { o = o || {}; for (let i = 0; i < n; i++) { const k = i / n, a = r() * TAU, d = Math.sqrt(r()) * R * (1 - 0.12 * k), x = Math.cos(a) * d - k * 5, y = Math.sin(a) * d - k * 7, light = 0.24 + 0.48 * k - (y / R) * 0.16 - (x / R) * 0.05 + (r() - 0.5) * 0.16, ang = o.ang === undefined ? a + (r() - 0.5) * 1.8 : o.ang + (r() - 0.5) * (o.spread || 0.9); dab(g, r, x, y, r.r(l0, l1), r.r(w0, w1), ang, col(light, r() * 0.8 + 0.1, 0), o); } };
        tile(0, () => clump(74, 94, 30, 52, 15, 25)); tile(1, () => clump(96, 96, 22, 38, 13, 20)); tile(2, () => clump(120, 98, 13, 25, 8, 13)); tile(6, () => clump(110, 88, 22, 34, 14, 20));
        tile(3, () => { for (let i = 0; i < 26; i++) { const k = i / 26, a = r() * TAU, d = Math.sqrt(r()) * 78, x = Math.cos(a) * d, y = Math.sin(a) * d - k * 6; for (let q = 0; q < 17; q++) { const b = -Math.PI / 2 + (q / 16 - 0.5) * 3.6 + (r() - 0.5) * 0.3, l = r.r(18, 34), t = 0.2 + 0.52 * k + (r() - 0.5) * 0.22; g.strokeStyle = rgb(t, r() * 0.7, 0); g.lineWidth = r.r(2.4, 4.6); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(b) * l * 0.6, y + Math.sin(b) * l * 0.6 + 2, x + Math.cos(b) * l, y + Math.sin(b) * l + 5); g.stroke(); } } });
        tile(4, () => { const twig = (x, y, a, l, w, n) => { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; g.strokeStyle = rgb(0.32 + r() * 0.34, r(), 0); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + X) / 2 + (r() - 0.5) * l * 0.4, (y + Y) / 2 + (r() - 0.5) * l * 0.4, X, Y); g.stroke(); if (n > 0) for (let i = 0; i < 3; i++) { const t = 0.4 + 0.3 * i; twig(lerp(x, X, t), lerp(y, Y, t), a + (i % 2 ? 1 : -1) * r.r(0.35, 0.85), l * r.r(0.5, 0.74), w * 0.66, n - 1); } }; for (let i = 0; i < 7; i++) twig(r.r(-20, 20), 78 + r() * 24, -Math.PI / 2 + (i / 6 - 0.5) * 2.3, r.r(62, 92), 3.6, 3); });
        tile(5, () => { for (let i = 0; i < 24; i++) { const x = (i / 23 - 0.5) * 200 + (r() - 0.5) * 16, y0 = -104 + Math.abs(x) * 0.34 + r() * 24, L = r.r(110, 196); for (let q = 0; q < L; q += 9) dab(g, r, x + Math.sin(q * 0.02 + i) * 9, y0 + q, 20, 6.5, 1.35 + (r() - 0.5) * 0.8, col(0.66 - q / L * 0.32 + (r() - 0.5) * 0.24, r(), 0)); } });
        tile(7, () => { for (let i = 0; i < 15; i++) { const k = i / 15, a = r() * TAU, d = Math.sqrt(r()) * 66, x = Math.cos(a) * d, y = Math.sin(a) * d - k * 8; for (let q = 0; q < 7; q++) { const b = a + (q / 6 - 0.5) * 3.6, l = r.r(38, 56); dab(g, r, x + Math.cos(b) * l * 0.5, y + Math.sin(b) * l * 0.5, l, l * 0.32, b, col(0.24 + 0.5 * k + (r() - 0.5) * 0.18, r() * 0.7, 0)); } } });
        /* grasses and small things stand on the bottom edge of their tile */
        const blade = (x, l, a, w, t, h, p, base) => { const F = 126 - r() * r() * 26, X = x + Math.sin(a) * l, Y = F - Math.cos(a) * l; const gr = g.createLinearGradient(x, F, X, Y); gr.addColorStop(0, rgb(t * 0.55, h, 0, base === undefined ? 0.9 : base)); gr.addColorStop(0.5, rgb(t, h, 0)); gr.addColorStop(1, rgb(Math.min(1, t * 1.25), h, p || 0)); g.strokeStyle = gr; g.lineWidth = w; g.beginPath(); g.moveTo(x, F); g.quadraticCurveTo(x + Math.sin(a) * l * 0.25, F - Math.cos(a) * l * 0.65, X, Y); g.stroke(); return [X, Y]; };
        const tuft = (n, l0, l1, spread, w, t0, t1) => { const e = []; for (let i = 0; i < n; i++) { const x = (r() + r() - 1) * 66; e.push(blade(x, r.r(l0, l1), x / 66 * spread * 0.8 + (r() - 0.5) * 0.5, r.r(w * 0.6, w * 1.3), r.r(t0, t1), r())); } return e; };
        tile(8, () => { tuft(54, 90, 226, 0.95, 5.5, 0.32, 0.72); tuft(26, 60, 140, 1.5, 6.5, 0.5, 0.85); });
        tile(9, () => { tuft(34, 70, 140, 1, 4.5, 0.34, 0.7); tuft(16, 150, 214, 0.5, 2.6, 0.5, 0.8).forEach(e => { for (let k = 0; k < 7; k++) dab(g, r, e[0] + (r() - 0.5) * 8, e[1] + k * 5 - 8, 12, 5, -1.4 + (r() - 0.5), col(0.72 + r() * 0.2, 0.9, 0.12)); }); });
        tile(10, () => { for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.5, L = r.r(110, 180); for (let q = 0.1; q < 1; q += 0.055) { const x = Math.sin(a * (0.5 + q * 0.6)) * L * q, y = 122 - Math.cos(a * (0.5 + q * 0.6)) * L * q, w = 34 * (1 - q) + 6; [-1, 1].forEach(s => dab(g, r, x + s * w * 0.4, y - 2, w, 7, a + s * 0.45 + (s < 0 ? Math.PI : 0), col(0.36 + q * 0.34 + (r() - 0.5) * 0.14, r(), 0))); } } });
        const petals = (x, y, R, n, t) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + r(); dab(g, r, x + Math.cos(a) * R * 0.55, y + Math.sin(a) * R * 0.5, R * 1.1, R * 0.9, a, col(t + (r() - 0.5) * 0.14, r(), 1), {bristle: 0.2}); } g.fillStyle = rgb(0.4, 0.9, 0.5); g.beginPath(); g.arc(x, y, R * 0.24, 0, TAU); g.fill(); };
        tile(11, () => { tuft(24, 60, 120, 1.2, 4, 0.34, 0.64); tuft(11, 110, 200, 0.8, 3, 0.4, 0.6).forEach(e => petals(e[0], e[1], r.r(13, 19), 5, 0.72)); });
        tile(12, () => { for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 130, e = blade(x, r.r(90, 170), x / 130 * 1.3 + (r() - 0.5) * 0.2, 3, r.r(0.4, 0.66), 0.7); for (let k = 0; k < 8; k++) dab(g, r, e[0] - (e[0] - x) * k * 0.03 + (r() - 0.5) * 5, e[1] + k * 5, 11, 7, r() * 3, col(0.5 + r() * 0.34, r(), 1)); } });
        tile(13, () => { for (let i = 0; i < 13; i++) { let x = (r() - 0.5) * 56, y = 124 - r() * 12, a = -Math.PI / 2 + (r() - 0.5) * 1.5; const s = a > -Math.PI / 2 ? 1 : -1, len = 9 + r() * 7; for (let q = 0; q < len; q++) { const X = x + Math.cos(a) * 11, Y = y + Math.sin(a) * 11; g.strokeStyle = rgb(0.34, 1, 0); g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); x = X; y = Y; a += s * 0.17; if (Math.abs(x) > 98) break; if (q > 1) for (let k = 0; k < 3; k++) dab(g, r, x + (r() - 0.5) * 26, y + (r() - 0.5) * 22, 20, 14, r() * 6, col(0.3 + r() * 0.36, r() * 0.7, 0)); if (Y > 122) break; } } });
        tile(14, () => { tuft(60, 26, 64, 1.7, 5.5, 0.4, 0.75); for (let i = 0; i < 15; i++) petals((r() - 0.5) * 170, 112 - r() * 62, r.r(8, 12), 6, 0.86); });
        tile(15, () => { for (let i = 0; i < 40; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 104; dab(g, r, Math.cos(a) * d, Math.sin(a) * d, r.r(24, 38), r.r(12, 18), r() * TAU, col(0.36 + r() * 0.4, r(), 0)); } });
        tile(16, () => { for (let i = 0; i < 96; i++) { const k = i / 96, a = r() * TAU, d = Math.sqrt(r()) * 94, x = Math.cos(a) * d, y = Math.sin(a) * d - k * 6; if (r() < 0.16) dab(g, r, x, y, 24, 12, r() * 6, col(0.4 + 0.3 * k, r(), 0)); else petals(x, y, r.r(8, 12), 5, 0.5 + 0.4 * k); } });
        tile(17, () => { tuft(40, 120, 224, 0.5, 5, 0.3, 0.66); for (let i = 0; i < 6; i++) { const x = (r() - 0.5) * 90, e = blade(x, r.r(170, 210), (r() - 0.5) * 0.2, 3, 0.5, 0.8); dab(g, r, e[0], e[1] + 14, 40, 11, -1.55, col(0.28, 1, 0.3)); } });
        tile(18, () => { for (let i = 0; i < 60; i++) { const x = (r() - 0.5) * 200, e = blade(x, r.r(130, 176), (r() - 0.5) * 0.25, 3, r.r(0.45, 0.7), 0.8); for (let k = 0; k < 6; k++) dab(g, r, e[0] + (k % 2 ? 4 : -4), e[1] + k * 6, 13, 6, -1.2 + (k % 2) * 0.5, col(0.62 + r() * 0.26, 0.9, 0.2)); } });
        tile(19, () => { for (let i = 0; i < 34; i++) { const k = i / 34, a = -Math.PI / 2 + (r() - 0.5) * 3, d = 78 * (1 - k * 0.75); dab(g, r, Math.cos(a) * d, 84 + Math.sin(a) * d * 0.8, 62 - k * 22, 40 - k * 12, a, col(0.32 + 0.42 * k + (r() - 0.5) * 0.14, r() * 0.6, 0), {round: 0.35}); } });
        tile(20, () => { for (let i = 0; i < 52; i++) { const y = 118 - r() * 210; dab(g, r, Math.sin(y * 0.06 + i) * 16 + (r() - 0.5) * 34, y, 30, 18, r() * 6, col(0.34 + (118 - y) / 210 * 0.34 + (r() - 0.5) * 0.14, r(), 0)); if (r() < 0.24) petals((r() - 0.5) * 46, y, 8, 4, 0.8); } });
        tile(21, () => { for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 60; const e = blade(x, r.r(50, 170), x / 60 * 1.3 + (r() - 0.5) * 0.6, 3, 0.3 + r() * 0.3, 1); if (r() < 0.5) dab(g, r, e[0], e[1], 14, 7, r() * 6, col(0.4, 1, 0)); } });
        tile(22, () => { for (let i = 0; i < 16; i++) { const y = 110 - i * 13; dab(g, r, (i % 2 ? 1 : -1) * r.r(14, 34) * (1 - i / 22), y, 44 - i, 19, (i % 2 ? -0.45 : Math.PI + 0.45), col(0.4 + i / 16 * 0.36, r() * 0.7, 0)); } g.strokeStyle = rgb(0.34, 1, 0); g.lineWidth = 5; g.beginPath(); g.moveTo(0, 126); g.quadraticCurveTo(5, 10, -2, -96); g.stroke(); });
        tile(23, () => clump(90, 100, 26, 44, 5, 9, {ang: 1.5, spread: 1.1}));
        const im = g.getImageData(0, 0, W, H), d = im.data; // so that thin edges don't go black when seen from far away, the empty parts get the average colour
        for (let t = 0; t < 32; t++) { const X = (t % 8) * T, Y = (t / 8 | 0) * T; let s = [0, 0, 0, 0]; for (let y = 0; y < T; y += 3) for (let x = 0; x < T; x += 3) { const k = ((Y + y) * W + X + x) * 4, a = d[k + 3]; s[0] += d[k] * a; s[1] += d[k + 1] * a; s[2] += d[k + 2] * a; s[3] += a; } if (!s[3]) continue; const m = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const k = ((Y + y) * W + X + x) * 4; if (d[k + 3] < 40) { d[k] = m[0]; d[k + 1] = m[1]; d[k + 2] = m[2]; } } }
        return {w: W, h: H, data: new Uint8Array(d.buffer)};
    };

    /* ---------------------------------------------------------------- what things are made of. Red: light. Green: gaps and grime. Blue: this one differs from that one */
    Paint.materials = () => {
        const S = 512, out = new Uint8Array(S * S * 4 * 8), r = VALE.rng(31);
        const layer = (i, base, f) => { const c = canvas(S), g = ctx(c); g.fillStyle = base; g.fillRect(0, 0, S, S); f(g); out.set(g.getImageData(0, 0, S, S).data, i * S * S * 4); };
        const flecks = (g, n, l0, l1, w0, w1, a, da, t, dt, al) => { for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S, s = r.get(), v = t + r.gauss() * dt, l = r.r(l0, l1), w = r.r(w0, w1), an = a + r.gauss() * da, b = r(); wrapped(S, x, y, l, (X, Y) => { g.globalAlpha = al; dab(g, VALE.rng(s), X, Y, l, w, an, q => rgb(sat(v + q * 0.5), 0, b), {}); g.globalAlpha = 1; }); } };
        layer(0, rgb(0.72, 0, 0.5), g => flecks(g, 420, 40, 110, 12, 26, 0.5, 0.7, 0.72, 0.09, 0.5));
        layer(1, rgb(0.34, 1, 0.5), g => { // rubble: rows that nearly line up
            const rows = []; let y = 0; while (y < S - 30) { const h = Math.min(r.r(38, 66), S - y); rows.push([y, S - y - h < 34 ? S - y : h]); y += rows[rows.length - 1][1]; }
            rows.forEach(([y, h]) => { const ws = []; let s = 0; while (s < S - 34) { const w = r.r(44, 118); ws.push(w); s += w; } const k = S / s; let x = r() * 60; ws.forEach(w => { w *= k; const t = 0.6 + r.gauss() * 0.16, id = r(), seed = r.get(); wrapped(S, x + w / 2, y + h / 2, 90, (X, Y) => { const q = VALE.rng(seed), a = w / 2 - 2.4, b = h / 2 - 2.4, j = () => (q() - 0.5) * 8; g.save(); g.translate(X, Y); g.rotate((q() - 0.5) * 0.06); g.beginPath(); g.moveTo(-a + 6 + j(), -b + j() * 0.6); g.lineTo(a - 6 + j(), -b + j() * 0.6); g.quadraticCurveTo(a + 2, -b, a + j() * 0.4, -b + 9); g.lineTo(a + j() * 0.4, b - 8); g.quadraticCurveTo(a, b + 2, a - 8, b + j() * 0.4); g.lineTo(-a + 7, b + j() * 0.4); g.quadraticCurveTo(-a - 2, b, -a + j() * 0.4, b - 8); g.lineTo(-a + j() * 0.4, -b + 8); g.closePath(); g.fillStyle = rgb(t, 0, id); g.fill(); g.clip(); for (let i = 0; i < 8; i++) { g.globalAlpha = 0.5; dab(g, q, (q() - 0.5) * w, (q() - 0.5) * h, 50, 13, 0.1 + (q() - 0.5) * 0.7, v => rgb(sat(t + 0.09 - i * 0.02 + v * 0.5), 0, id), {}); } g.globalAlpha = 0.5; g.fillStyle = rgb(t - 0.24, 0.35, id); g.fillRect(-a, b - 5, w, 8); g.fillStyle = rgb(t + 0.22, 0, id); g.fillRect(-a, -b - 2, w, 5); g.restore(); }); x += w; }); });
        });
        layer(2, rgb(0.3, 1, 0.5), g => { const cw = 32, rh = 64; for (let j = 8; j >= 0; j--) for (let i = 0; i < 16; i++) { const t = 0.62 + r.gauss() * 0.14, id = r(), x = i * cw, y = (j * rh + (i % 2) * 5) % S, off = (r() - 0.5) * 5; [0, S, -S].forEach(o => { const gr = g.createLinearGradient(x, 0, x + cw, 0); gr.addColorStop(0, rgb(t * 0.5, 0.7, id)); gr.addColorStop(0.24, rgb(t, 0, id)); gr.addColorStop(0.46, rgb(sat(t * 1.24), 0, id)); gr.addColorStop(0.78, rgb(t * 0.8, 0.1, id)); gr.addColorStop(1, rgb(t * 0.42, 0.9, id)); g.fillStyle = gr; g.beginPath(); g.roundRect(x + 1, y + o + off, cw - 2, rh + 12, [2, 2, 12, 12]); g.fill(); g.fillStyle = rgb(t * 0.36, 1, id, 0.75); g.fillRect(x + 1, y + o + off - 1, cw - 2, 5); }); } g.globalAlpha = 0.24; flecks(g, 200, 14, 40, 6, 12, 1.5, 0.4, 0.62, 0.2, 0.2); });
        layer(3, rgb(0.3, 1, 0.5), g => { for (let i = 0; i < 8; i++) { const t = 0.6 + r.gauss() * 0.13, id = r(), x = i * 64; g.fillStyle = rgb(t, 0, id); g.fillRect(x + 2, 0, 60, S); g.save(); g.beginPath(); g.rect(x + 2, 0, 60, S); g.clip(); for (let k = 0; k < 24; k++) { const X = x + r() * 64, v = t + r.gauss() * 0.16; g.strokeStyle = rgb(v, 0.1, id, 0.6); g.lineWidth = r.r(1, 3.6); g.beginPath(); const w = r.r(3, 8), p = r() * 6, f = TAU * (1 + r.i(2)) / S; g.moveTo(X, 0); for (let y = 0; y <= S; y += 16) g.lineTo(X + Math.sin(y * f + p) * w, y); g.stroke(); } if (r() < 0.6) { const ky = 60 + r() * 380; g.strokeStyle = rgb(t - 0.24, 0.4, id); g.lineWidth = 2; for (let q = 3; q < 13; q += 4) { g.beginPath(); g.ellipse(x + 32, ky, q * 0.7, q, 0, 0, TAU); g.stroke(); } } g.restore(); } });
        layer(4, rgb(0.6, 0.1, 0.5), g => { flecks(g, 260, 60, 150, 10, 22, 1.57, 0.12, 0.62, 0.13, 0.55); for (let i = 0; i < 90; i++) { const x = r() * S, y = r() * S, l = r.r(50, 190), s = r.get(); wrapped(S, x, y, l, (X, Y) => { const q = VALE.rng(s); g.strokeStyle = rgb(0.24, 0.85, 0.5, 0.7); g.lineWidth = q.r(2, 6); g.beginPath(); g.moveTo(X, Y - l / 2); g.bezierCurveTo(X + q.r(-14, 14), Y - l / 5, X + q.r(-14, 14), Y + l / 5, X + q.r(-8, 8), Y + l / 2); g.stroke(); }); } });
        layer(5, rgb(0.7, 0, 0.5), g => { flecks(g, 300, 60, 160, 14, 30, 1.45, 0.3, 0.7, 0.11, 0.5); for (let i = 0; i < 26; i++) { const x = r() * S, s = r.get(); wrapped(S, x, 0, 60, X => { const q = VALE.rng(s); g.strokeStyle = rgb(0.42, 0.3, 0.5, 0.34); g.lineWidth = q.r(4, 12); g.beginPath(); g.moveTo(X, -4); g.bezierCurveTo(X + 20, S * 0.3, X - 20, S * 0.7, X, S + 4); g.stroke(); }); } });
        layer(6, rgb(0.62, 0.1, 0.5), g => { flecks(g, 420, 40, 130, 14, 34, 0.2, 0.5, 0.64, 0.17, 0.7); for (let i = 0; i < 34; i++) { const x = r() * S, y = r() * S, s = r.get(); wrapped(S, x, y, 130, (X, Y) => { const q = VALE.rng(s); g.strokeStyle = rgb(0.24, 0.8, 0.5, 0.6); g.lineWidth = q.r(1.4, 4); g.beginPath(); g.moveTo(X, Y); for (let k = 0; k < 5; k++) { X += q.r(8, 26); Y += q.r(-13, 15); g.lineTo(X, Y); } g.stroke(); }); } });
        layer(7, rgb(0.5, 0.4, 0.5), g => flecks(g, 1100, 50, 130, 4, 9, 1.57, 0.14, 0.6, 0.2, 0.8));
        return {w: S, h: S, layers: 8, data: out};
    };

    /* ---------------------------------------------------------------- things that float about */
    Paint.sprites = () => {
        const T = 256, c = canvas(T * 4), g = ctx(c), r = VALE.rng(9), tile = (i, f) => { g.save(); g.beginPath(); g.rect((i % 4) * T, (i >> 2) * T, T, T); g.clip(); g.translate((i % 4) * T + T / 2, (i >> 2) * T + T / 2); f(); g.restore(); }, white = v => q => rgb(sat(v + q), sat(v + q), sat(v + q)); g.lineCap = 'round';
        const disc = (R, s) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, R); s.forEach(([t, a]) => q.addColorStop(t, `rgba(255,255,255,${a})`)); g.fillStyle = q; g.fillRect(-R, -R, R * 2, R * 2); };
        tile(0, () => disc(126, [[0, 1], [0.12, 0.62], [0.35, 0.2], [0.7, 0.04], [1, 0]]));
        tile(1, () => { for (let i = 0; i < 44; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 74, R = r.r(20, 44), v = 0.62 + r() * 0.34, q = g.createRadialGradient(Math.cos(a) * d, Math.sin(a) * d, 0, Math.cos(a) * d, Math.sin(a) * d, R); q.addColorStop(0, rgb(v, v, v, 0.36)); q.addColorStop(1, rgb(v, v, v, 0)); g.fillStyle = q; g.fillRect(-128, -128, 256, 256); } });
        tile(2, () => { const q = g.createLinearGradient(0, -120, 0, 120); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.7, 'rgba(255,255,255,.85)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-5, -120, 10, 240); });
        tile(3, () => { for (let i = 0; i < 6; i++) dab(g, r, (r() - 0.5) * 36, (r() - 0.5) * 36, 92, 66, r() * 6, white(0.94), {bristle: 0.1}); });
        const bird = up => { g.fillStyle = '#fff'; [-1, 1].forEach(s => { g.beginPath(); g.moveTo(0, 6); if (up) { g.quadraticCurveTo(s * 34, -44, s * 104, -58); g.quadraticCurveTo(s * 52, -14, 0, 24); } else { g.quadraticCurveTo(s * 40, 2, s * 100, 48); g.quadraticCurveTo(s * 44, 26, 0, 24); } g.fill(); }); g.beginPath(); g.ellipse(0, 14, 11, 26, 0, 0, TAU); g.fill(); }; tile(4, () => bird(true)); tile(5, () => bird(false));
        tile(6, () => [-1, 1].forEach(s => { dab(g, r, s * 38, -22, 78, 58, s * -0.7, white(0.95), {bristle: 0.2}); dab(g, r, s * 28, 30, 54, 42, s * 0.6, white(0.86), {bristle: 0.2}); }));
        [7, 8].forEach(t => tile(t, () => { for (let i = 0; i < 30; i++) { const k = i / 30, x = (r() - 0.5) * 100 * (1 - k * 0.7), y = 100 - k * 170 - r() * 20; dab(g, r, x, y, 74 - k * 36, 30 - k * 14, -1.57 + (r() - 0.5) * 0.7 - x * 0.004, q => rgb(1, sat(0.24 + (1 - k) * 0.62 + q), sat(0.04 + (1 - k) * (1 - k) * 0.5 + q)), {}); } }));
        tile(9, () => disc(60, [[0, 1], [0.4, 0.8], [1, 0]]));
        tile(10, () => { dab(g, r, 0, 0, 180, 88, 0.6, white(0.8), {}); g.strokeStyle = 'rgba(120,120,120,.7)'; g.lineWidth = 5; g.beginPath(); g.moveTo(-74, -50); g.lineTo(74, 50); g.stroke(); });
        tile(11, () => { g.strokeStyle = '#fff'; for (let i = 0; i < 26; i++) { g.globalAlpha = 0.34; g.lineWidth = r.r(3, 8); const a = r() * TAU; g.beginPath(); g.ellipse((r() - 0.5) * 4, (r() - 0.5) * 4, 104 + (r() - 0.5) * 12, 104 + (r() - 0.5) * 12, 0, a, a + r.r(1, 3)); g.stroke(); } });
        tile(12, () => { disc(120, [[0, 1], [0.05, 0.9], [0.1, 0.2], [0.5, 0.03], [1, 0]]); });
        tile(13, () => { for (let i = 0; i < 40; i++) { const a = r() * TAU, d = r() * 100; g.fillStyle = `rgba(255,255,255,${r() * 0.8})`; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, r.r(3, 11), 0, TAU); g.fill(); } });
        tile(14, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -84); g.lineTo(66, 40); g.lineTo(0, 14); g.lineTo(-66, 40); g.fill(); });
        tile(15, () => { g.strokeStyle = '#fff'; g.lineWidth = 15; g.beginPath(); g.moveTo(-54, -54); g.lineTo(54, 54); g.moveTo(54, -54); g.lineTo(-54, 54); g.stroke(); });
        return {w: T * 4, h: T * 4, data: new Uint8Array(g.getImageData(0, 0, T * 4, T * 4).data.buffer)};
    };

    /* ---------------------------------------------------------------- the canvas it's all painted on */
    Paint.weave = () => { const S = 128, d = new Uint8Array(S * S * 4), r = VALE.rng(3); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = ((x >> 1) + (y >> 1)) & 1, a = Math.sin((x + 0.5) / 2 * Math.PI) * 0.5 + 0.5, b = Math.sin((y + 0.5) / 2 * Math.PI) * 0.5 + 0.5, v = 0.5 + (o ? a - 0.5 : b - 0.5) * 0.44 + (r() - 0.5) * 0.3, k = (y * S + x) * 4; d[k] = d[k + 1] = d[k + 2] = B(v); d[k + 3] = 255; } return {w: S, h: S, data: d}; };
    /* and the paper everything is written on */
    Paint.paper = (w, h, tint) => { const c = canvas(w, h), g = c.getContext('2d'), r = VALE.rng(21); g.fillStyle = tint || '#ece3cf'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, R = r.r(40, 190), q = g.createRadialGradient(x, y, 0, x, y, R), k = r() < 0.5 ? '120,92,50' : '255,252,240'; q.addColorStop(0, `rgba(${k},.03)`); q.addColorStop(1, `rgba(${k},0)`); g.fillStyle = q; [0, w, -w].forEach(a => [0, h, -h].forEach(b => { g.setTransform(1, 0, 0, 1, a, b); g.fillRect(x - R, y - R, R * 2, R * 2); })); } g.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < 700; i++) { g.strokeStyle = `rgba(${r() < 0.6 ? '110,84,50' : '255,255,250'},${r() * 0.12})`; g.lineWidth = r() * 1.1; const x = r() * w, y = r() * h, a = r() * TAU, l = r.r(3, 13); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 2, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } return c; };
})();
