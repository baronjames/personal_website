/* Portraits. Each head is modelled from blended lumps (skull, jaw, nose, hair, hat, shoulders), lit from the upper left,
 * then the eyes, brows, mouth, wrinkles and stubble are painted on top. Same look object in, same face out. */
(function (root) {
    'use strict';
    const FL = root.FL = root.FL || {};
    const F = FL.F, rgb = F.rgb, clamp = FL.clamp, noise = FL.noise;
    const SKIN = ['#f0c6a8', '#e3ae88', '#cf9670', '#b87d56', '#97623f', '#7a4a2f', '#5d3825'].map(rgb);
    const HAIR = ['#231d1e', '#42291c', '#6d4428', '#a8512a', '#d3a354', '#8f8d8a', '#e4e1da', '#c9558d', '#3f79b8'].map(rgb);
    const CLOTH = ['#e8661c', '#c9d62f', '#9c3a2e', '#6b6f45', '#7a4a7d', '#355f9a', '#3a3f46', '#c8b790'].map(rgb);
    const HATS = ['#d07a26', '#8a6844', '#3f5f8f', '#58704a', '#e4b32c', '#c93a4b', '#6d6a66'].map(rgb);
    const BACK = [['#7a3b2a', '#2f1512'], ['#3f7f86', '#12343c'], ['#b8763a', '#4a2412'], ['#a0603c', '#3a1a16'], ['#6e5a8c', '#251a38'], ['#4c6f9e', '#152440'], ['#5b8a55', '#17301c'], ['#5a5f72', '#1b1d2a']].map(b => b.map(rgb));
    const W = 58, H = 64;
    FL.FACE = {w: W, h: H};

    const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); };
    const ell = (x, y, z, rx, ry, rz) => { const k0 = Math.hypot(x / rx, y / ry, z / rz), k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz)); return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
    const slab = (x, y, z, a, b, c, r) => { const X = Math.abs(x) - a + r, Y = Math.abs(y) - b + r, Z = Math.abs(z) - c + r; return Math.hypot(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) + Math.min(0, Math.max(X, Y, Z)) - r; };
    const tube = (x, y, r, h, z) => { const d = Math.hypot(x, y) - r, e = Math.abs(z) - h; return Math.min(Math.max(d, e), 0) + Math.hypot(Math.max(d, 0), Math.max(e, 0)); };
    const seg = (x, y, z, a, b, r) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - r; };

    /* Shape codes: 1 skin, 2 hair, 3 hat, 4 brim, 5 clothes, 6 collar and straps, 7 beard, 8 ears and nose are skin too */
    const FACE = {round: [10.6, 8.6, 0.6], long: [9.4, 7.4, 2.2], square: [10.4, 9.8, 1.2], narrow: [9.2, 6.8, 1.2]};

    FL.face = function (look) {
        if (look.robot) return robot(look);
        if (look.bird) return bird(look);
        const f = FACE[look.face] || FACE.round, fat = look.fat ? 1 : 0, wide = f[0] + fat * 1.2, jaw = f[1] + fat * 1.6, drop = f[2], old = look.age / 3, nose = look.nose || 1, turn = 0.3, ct = Math.cos(turn), st = Math.sin(turn);
        const skin = SKIN[look.skin], hair = HAIR[look.hc], cloth = CLOTH[look.topc || 0], hatc = HATS[look.hatc || 0], style = look.hair, hat = look.hat || 'none', beard = look.beard || 'none', top = look.top;
        // x right, y up, z towards the camera; the head sits at the origin
        const head = (x, y, z) => { let d = ell(x, y - 3, z + 0.6, wide, 11.4, 11.6); d = smin(d, ell(x, y + 6.4 + drop * 0.6, z - 1.6, jaw, 6.8 + drop * 0.5, 7.6), 4.6); d = smin(d, ell(x, y + 11 + drop, z - 5, 3.6 + jaw * 0.16, 2.8, 3.2), 3.4); d = smin(d, ell(Math.abs(x) - 5.8, y + 2.4, z - 6.4, 3.4 + fat, 2.9, 3), 3); return smin(d, ell(x, y - 3.4, z - 9, 7.4, 1.5, 1.9), 2.4); };
        const noseD = (x, y, z) => smin(seg(x, y, z, [0, 1.8, 10.6], [0, -3.4, 12.4 + nose * 1.1], 1.25 * nose), Math.min(ell(x, y + 3.8, z - 12.6, 2.2 * nose, 1.8 * nose, 2.1 * nose), ell(Math.abs(x) - 1.9 * nose, y + 4, z - 11.4, 1.3 * nose, 1.2 * nose, 1.5)), 1.4);
        const map = function (x, y, z) {
            // which lump is nearest, and what is it made of
            let d = 1e9, m = 0;
            const add = (v, k) => { if (v < d) { d = v; m = k; } };
            // head, turned a little to its left
            const X = x * ct - z * st, Z = x * st + z * ct;
            let s = head(X, y, Z);
            s = smin(s, noseD(X, y, Z), 1.3);
            s = Math.min(s, ell(Math.abs(X) - wide - 0.3, y + 0.8, Z + 0.4, 1.5, 3.4, 2.4));
            s = smin(s, seg(x, y, z, [0, -9, -2], [0, -20, -3.5], 5.4 + fat * 1.4), 2.4);
            add(s, 1);
            const covered = hat !== 'none' && hat !== 'visor';
            if (style !== 'none') {
                const cap = (g, lo) => { const e = ell(X, y - 3.6, Z + 1.4, wide + g, 11.8 + g, 12 + g), hairline = Math.max(y * -1 + lo + Math.max(0, Z) * 0.62 - (Math.abs(X) > wide - 2.4 ? 3.4 : 0), -99); return Math.max(e, hairline - 1); };
                let h = 1e9;
                if (style === 'short' || style === 'crop') h = cap(style === 'crop' ? 0.5 : 1.3, 1.2);
                else if (style === 'bob') h = Math.min(cap(1.7, 0.4), Math.max(ell(X, y + 1.6, Z + 2.6, wide + 2.6, 9.8, 9.6), Z - 3.4));
                else if (style === 'bun') h = Math.min(cap(1.1, 1), ell(X, y - 15.4, Z + 4.6, 4.8, 4.4, 4.6));
                else if (style === 'long' || style === 'mullet') h = Math.min(cap(1.6, 0.8), Math.max(ell(X, y + 5, Z + 5, wide + 2.4, 16, 7.6), Z - (style === 'long' ? 1.8 : -1.4)));
                else if (style === 'pony') h = Math.min(cap(1, 1), ell(X + 7.4, y - 5, Z + 11, 3.8, 8.6, 4));
                else if (style === 'braid') h = Math.min(cap(1.1, 0.8), Math.min(...[0, 1, 2, 3].map(i => ell(x - 9.6 + i * 0.5, y + 6 + i * 4.4, z - 1.6, 2.6 - i * 0.25, 2.8, 2.6))));
                else if (style === 'curly' || style === 'afro') { const g = style === 'afro' ? 4.4 : 2.4; h = cap(g, style === 'afro' ? 2.6 : 0.6) + (noise(X * 0.5 + 40, y * 0.5 + Z * 0.5 + 40) - 0.5) * 2.6; if (style === 'curly') h = Math.min(h, Math.max(ell(X, y + 1, Z + 3, wide + 3.4, 9, 9), Z - 3) + (noise(X * 0.55 + 9, y * 0.55 + 9) - 0.5) * 2.4); } else if (style === 'mohawk') h = Math.min(cap(0.4, 1.6), Math.max(ell(X, y - 5, Z + 1, 1.9, 15.4, 12.6), -y + 6));
                if (covered) h = Math.max(h, y - 7.6);
                add(h, 2);
            }
            if (beard !== 'none' && beard !== 'stubble') {
                let b = 1e9;
                const chin = (g, up) => Math.max(ell(X, y + 7.6 + drop * 0.7, Z - 2.4, jaw + 0.9 + g, 7.2 + g + drop * 0.5, 8.4 + g), y - up - Math.abs(X) * 0.34, -(Math.hypot(X * 0.8, y + 7.4) - 2.1 + Math.max(0, 6 - Z)));
                if (beard === 'full') b = chin(0.4, -4.4); else if (beard === 'big') b = Math.min(chin(1, -4), ell(X, y + 14, Z - 6, 6.6, 7, 4.6)); else if (beard === 'goatee') b = ell(X, y + 11.6 + drop, Z - 9.4, 3.2, 3, 2.4);
                if (beard === 'mo' || beard === 'full' || beard === 'big' || beard === 'handlebar' || beard === 'goatee') { b = Math.min(b, ell(Math.abs(X) - 2.3, y + 6.1 + Math.abs(X) * 0.12, Z - 11.2, 3, 1.35, 1.7)); if (beard === 'handlebar') b = Math.min(b, seg(Math.abs(X), y, Z, [4.4, -6.6, 10.4], [5.2, -11.4, 8.6], 1.2)); }
                add(b + (noise(X + 50, y * 0.8 + 50) - 0.5) * 0.7, 7);
            }
            if (hat !== 'none') {
                const dome = (g, y0, h) => Math.max(ell(X, y - y0, Z + 1.2, wide + g, h, 12 + g), -(y - y0 + 0.4));
                if (hat === 'cap') { add(dome(1.6, 6.6, 9.2), 3); add(Math.max(ell(X, y - 7 - (Z - 9) * -0.12, Z - 12, 9.4, 1.3, 8), -(Z - 7)), 4); } else if (hat === 'visor') add(Math.min(Math.max(tube(X, Z + 1, wide + 1.8, 1.7, y - 8), 0), Math.max(ell(X, y - 7.2, Z - 12, 9.4, 1.2, 8), -(Z - 7))), 4);
                else if (hat === 'beanie') { add(dome(1.9, 5.6, 11.4), 3); add(tube(X, Z + 1, wide + 2.5, 1.7, y - 6.6) - 0.5, 4); } else if (hat === 'hardhat') { add(dome(2.2, 6.6, 10.4), 3); add(slab(X, y - 17, Z + 1, 1.3, 0.9, 9.4, 0.6), 3); add(ell(X, y - 6.8, Z - 1, wide + 3.6, 1, 14.6), 4); } else if (hat === 'bucket') { add(Math.max(tube(X, Z + 1, wide - 0.4 + clamp((15 - y) * 0.22, 0, 2.2), 3.7, y - 10.8) - 1.5, -99), 3); add(Math.max(Math.abs(y - 7.6 + (Math.hypot(X, Z + 1) - 10) * 0.62) - 0.9, Math.hypot(X, Z + 1) - 16.6), 4); } else if (hat === 'akubra') { let c = smin(tube(X, Z + 1.4, wide + 0.2, 5.4, y - 12.6) - 1.4, 99, 1); c = Math.max(c, -(ell(X, y - 20.4, Z + 1, 2.6, 3, 8.6))); add(c, 3); add(Math.abs(y - 7 - Math.pow(Math.abs(X) / 17, 2) * 3.4 + Z * 0.04) - 0.75 + Math.max(0, Math.hypot(X * 0.92, Z + 1) - 18.4), 4); }
            }
            // shoulders
            const sh = smin(ell(Math.abs(x) - 11.4, y + 25.4, z + 3.4, 11.4 + fat * 2, 8.4, 8.4), ell(x, y + 29, z + 2.6, 17 + fat * 2.4, 12.4, 10.4), 4);
            add(top === 'singlet' ? sh + 0.5 : sh, top === 'singlet' ? Math.abs(Math.abs(x) - 8.6) < 3.6 || y < -26 + Math.pow(Math.abs(x) / 7, 2) * 2 && Math.abs(x) < 12 ? 5 : 1 : 5);
            if (top === 'shirt' || top === 'polo' || top === 'flannel' || top === 'hivis') add(Math.max(seg(Math.abs(x), y, z, [5.4, -15.4, 0.4], [2.2, -20.4, 6.6], 2) + (Math.abs(x) < 0.8 ? 1 : 0), -99), 6);
            else if (top === 'jacket') add(Math.max(tube(x, z + 2.6, 7.8 + fat, 2.4, y + 16.4) - 0.9, -99), 6); else if (top === 'hoodie') add(Math.max(tube(x, z + 5.4, 9.8, 2, y + 16.6) - 2.2, -99), 6);
            map.m = m;
            return d;
        };

        const ss = 2, w = W * ss, h = H * ss, buf = new Float32Array(W * H * 4), Lx = -0.52, Ly = 0.6, Lz = 0.61, scale = 1.02, cy = -3.6;
        const bg = BACK[look.bg % BACK.length];
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
            const u = ((i + 0.5) / ss - W / 2) * scale, v = -((j + 0.5) / ss - H / 2) * scale + cy, q = (((j / ss) | 0) * W + ((i / ss) | 0)) * 4;
            let z = 25, d = 0, k = 0;
            for (; k < 46; k++) { d = map(u, v, z); if (d < 0.06) break; z -= d * 0.86; if (z < -18) break; }
            if (z < -18 || k === 46 && d > 0.5) { // backdrop: a painted glow behind the head
                const g = clamp(1.05 - Math.hypot((u + 9) / 34, (v - 8) / 38), 0, 1), n = (noise(i * 0.09, j * 0.09) - 0.5) * 0.16, t = clamp(g + n, 0, 1);
                for (let c = 0; c < 3; c++) buf[q + c] += (bg[1][c] + (bg[0][c] - bg[1][c]) * t) / (ss * ss);
                continue;
            }
            const m = map.m, e = 0.12, nx = map(u + e, v, z) - map(u - e, v, z), ny = map(u, v + e, z) - map(u, v - e, z), nz = map(u, v, z + e) - map(u, v, z - e), l = Math.hypot(nx, ny, nz) || 1, a = nx / l, b = ny / l, c = nz / l;
            // soft shadow and a bit of grime in the creases
            let sh = 1;
            for (let t = 1.2, g = 0; g < 9 && t < 20; g++) { const r = map(u + Lx * t, v + Ly * t, z + Lz * t); if (r < 0.05) { sh = 0; break; } sh = Math.min(sh, 5 * r / t); t += Math.max(0.7, r); }
            const ao = clamp(0.45 + 0.55 * map(u + a * 2.4, v + b * 2.4, z + c * 2.4) / 2.4, 0.25, 1), nl = Math.max(0, a * Lx + b * Ly + c * Lz) * clamp(sh, 0, 1), rim = Math.pow(1 - Math.max(0, c), 3) * Math.max(0, a) * 0.42;
            let col = skin;
            const wave = noise(u * 0.9 + 70, v * 0.35 + 70);
            if (m === 2) col = hair.map(s => s * (0.78 + 0.5 * wave)); else if (m === 7) col = hair.map(s => s * (0.72 + 0.5 * noise(u * 1.6 + 20, v * 0.8 + 20)));
            else if (m === 3) { col = hatc; if (hat === 'beanie') col = hatc.map(s => s * ((u + 40) % 2.4 < 0.8 ? 0.8 : 1.05)); if (hat === 'cap' && u < 1 && Math.hypot((u + 3.4) / 4.4, (v - 12) / 3.6) < 1) col = [240, 234, 220]; if (hat === 'akubra' && v < 10.4) col = hatc.map(s => s * 0.45); if (hat === 'hardhat' && Math.hypot(u + 7, v - 11.4) < 2.6) col = [200, 60, 50]; if (hat === 'hardhat' && Math.hypot(u - 1.4, v - 13) < 2) col = [60, 110, 170]; } else if (m === 4) col = hat === 'cap' ? hatc.map(s => s * 0.72) : hat === 'beanie' ? hatc.map(s => s * 1.18) : hatc;
            else if (m === 5 || m === 6) {
                col = cloth;
                if (top === 'hivis') { const band = Math.abs(Math.abs(u) - 11) < 1.9 || Math.abs(v + 30) < 1.6; col = band ? [226, 230, 226] : Math.abs(u) < 2 + (v + 16) * -0.2 ? [58, 66, 84] : cloth; if (m === 6) col = [50, 58, 78]; } else if (top === 'flannel') { const p = ((u + 60) % 6.4 < 2.2 ? 1 : 0) + ((v + 90) % 6.4 < 2.2 ? 1 : 0); col = p === 2 ? cloth.map(s => s * 0.42) : p ? cloth.map(s => s * 0.72) : cloth; } else if (top === 'polo' && m === 6) col = cloth.map(s => s * 0.75); else if (top === 'jacket') { col = m === 6 ? cloth.map(s => s * 0.7) : Math.abs(u + 0.4) < 0.7 ? [190, 190, 186] : cloth; } else if (top === 'shirt') { if (m === 6) col = cloth.map(s => Math.min(255, s * 1.18)); else if (Math.abs(u) < 0.6 && ((v + 60) % 5) < 1.4) col = [236, 230, 214]; } else if (top === 'hoodie' && m === 5 && Math.abs(Math.abs(u) - 3) < 0.6 && v < -17 && v > -26) col = [232, 230, 224];
            }
            const amb = 0.4 * ao, dif = 0.86 * nl, warm = m === 1 ? 1 : 0;
            buf[q] += (col[0] * (amb * 0.95 + dif * 1.06) + rim * 130 + warm * 10 * (1 - nl) * ao) / (ss * ss);
            buf[q + 1] += (col[1] * (amb * 0.94 + dif) + rim * 140) / (ss * ss);
            buf[q + 2] += (col[2] * (amb * 1.08 + dif * 0.92) + rim * 170) / (ss * ss);
            buf[q + 3] += (m === 1 ? 1 : m === 7 ? 0.5 : 0) / (ss * ss);
        }

        /* ---------------------------------------------------------------- features, painted at pixel size */
        // a spot on the face (head coordinates) to a pixel
        const at = (x, y, z) => { const X = x * ct + z * st; return [X / scale + W / 2 - 0.5, -(y - cy) / scale + H / 2 - 0.5]; };
        const px = (x, y, c, a) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const q = (y * W + x) * 4; a = a === undefined ? 1 : a; for (let i = 0; i < 3; i++) buf[q + i] = buf[q + i] * (1 - a) + c[i] * a; };
        const dim = (x, y, k) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const q = (y * W + x) * 4; for (let i = 0; i < 3; i++) buf[q + i] *= k; };
        const isSkin = (x, y) => { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < W && y < H && buf[(y * W + x) * 4 + 3] > 0.4; };
        const dark = skin.map(s => s * 0.32), lid = skin.map(s => s * 0.62), browC = (style === 'none' && beard === 'none' ? skin.map(s => s * 0.45) : hair.map(s => Math.min(190, s * 0.8)));
        [-1, 1].forEach(s => {
            const e = at(s * 4.7, 0.5, 9.6), x = Math.round(e[0]), y = Math.round(e[1]), far = s > 0 ? 1 : 0, closed = look.eyes === 'squint';
            if (look.eyes !== 'sunnies') {
                for (let i = -2; i <= 2 - far; i++) { px(x + i, y - 1, dark, 0.85); if (!closed) px(x + i, y, [238, 232, 222], Math.abs(i) === 2 ? 0.45 : 0.95); px(x + i, y + 1, closed ? dark : lid, closed ? 0.25 : 0.6); }
                if (!closed) { px(x - 0, y, [52, 34, 26]); px(x + 1 - far, y, [28, 18, 16]); px(x - 0, y - 1, [26, 18, 16]); px(x - 0, y - 0.0, [40, 28, 24]); if (old > 0.5) { px(x - 2, y + 2, lid, 0.6); px(x - 1, y + 3, lid, 0.5); px(x, y + 3, lid, 0.5); px(x + 1, y + 2, lid, 0.5); } } else { px(x - 1, y, dark, 0.9); px(x, y, dark, 0.95); px(x + 1 - far, y, dark, 0.9); px(x - 3 * (s < 0 ? 1 : -1), y + 1, lid, 0.6); px(x - 3 * (s < 0 ? 1 : -1), y - 1, lid, 0.6); }
            }
            // brows
            const lift = look.mouth === 'frown' ? -1 : look.mouth === 'grin' ? 1 : 0;
            for (let i = -2; i <= 2 - far; i++) { const inner = s < 0 ? i : -i, yy = y - 4 - lift * 0.5 + (look.mouth === 'frown' ? inner * 0.45 : -Math.abs(i) * 0.1 + (inner < -1 ? 0.8 : 0)); if (look.eyes !== 'sunnies' && isSkin(x + i, yy)) { px(x + i, yy, browC, 0.9); if (look.skin < 6 && ['full', 'big', 'mo'].includes(beard)) px(x + i, yy + 1, browC, 0.45); } }
        });
        if (old > 0.6) { [-5, -3, -1, 1, 3, 5].forEach(i => { const p = at(i, 7.4 - Math.abs(i) * 0.05, 9.4), r = at(i, 9.6, 8.6); if (isSkin(p[0], p[1])) dim(p[0], p[1], 0.84); if (isSkin(r[0], r[1])) dim(r[0], r[1], 0.88); }); }
        if (old > 0.3) [-1, 1].forEach(s => [0, 1, 2, 3].forEach(i => { const p = at(s * (3.8 + i * 0.55), -4 - i * 1.15, 10.4 - i * 0.5); if (isSkin(p[0], p[1])) dim(p[0], p[1], 0.8 + 0.06 * i); }));
        // cheeks and nose are warmer
        [[-6.4, -3.4, 9], [6, -3.4, 9], [0, -3.6, 13]].forEach(c => { const p = at(c[0], c[1], c[2]); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (i * i + j * j < 6 && isSkin(p[0] + i, p[1] + j)) px(p[0] + i, p[1] + j, [205, 84, 62], look.skin < 4 ? 0.13 : 0.06); });
        // mouth
        const mo = at(0.4, -7.6 - drop * 0.35, 10.8), lip = [skin[0] * 0.66, skin[1] * 0.4, skin[2] * 0.42], mx = Math.round(mo[0]), my = Math.round(mo[1]), hairy = beard === 'big' || beard === 'full';
        const curve = {smile: i => -Math.abs(i) * 0.34 + 0.6, flat: () => 0, frown: i => Math.abs(i) * 0.36 - 0.4, smirk: i => i * -0.3, toothpick: i => i * -0.12, open: () => 0}[look.mouth] || (() => 0), half = hairy ? 3 : 3;
        if (look.mouth === 'grin') { const T = [240, 234, 222], K = [84, 30, 30]; [-4, 3].forEach(i => px(mx + i, my - 1, K, 0.8)); for (let i = -3; i <= 2; i++) { px(mx + i, my - 1, K, 0.55); px(mx + i, my, T, i === -3 || i === 2 ? 0.75 : 0.97); if (i > -3 && i < 2) px(mx + i, my + 1, i === -2 || i === 1 ? K : T, 0.72); if (i > -3 && i < 2) px(mx + i, my + 2, lip, 0.65); } } else for (let i = -half; i <= half - 1; i++) { const yy = my + curve(i); px(mx + i, yy, [70, 26, 26], 0.9); if (look.mouth === 'open' && Math.abs(i) < 2) { px(mx + i, yy + 1, [60, 20, 20], 0.95); px(mx + i, yy + 2, lip, 0.8); } else if (Math.abs(i) < half) px(mx + i, yy + 1, lip, 0.55); }
        if (look.mouth === 'toothpick') { for (let i = 0; i < 6; i++) px(mx + 2 + i, my + 1 + i * 0.35, [222, 190, 130]); }
        if (beard === 'stubble') for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const p = at(0, -4.2, 8); if (j > p[1] && isSkin(i, j) && Math.hypot((i - mo[0]) / 11.5, (j - mo[1] + 0.6) / 8.4) < 1.06 && FL.hash2(i * 3 + 7, j * 5) < 0.52) px(i, j, hair, 0.26); }
        // things on faces
        if (look.eyes === 'specs' || look.eyes === 'sunnies') {
            const sun = look.eyes === 'sunnies', rim = sun ? [22, 22, 26] : [54, 44, 40];
            [-1, 1].forEach(s => { const e = at(s * 4.7, 0.2, 10.4), x = Math.round(e[0]), y = Math.round(e[1]), wd = s > 0 ? 3 : 4; for (let j = -3; j <= 3; j++) for (let i = -wd; i <= wd; i++) { const edge = Math.abs(j) === 3 || Math.abs(i) === wd; if (Math.abs(j) === 3 && Math.abs(i) === wd) continue; if (sun) px(x + i, y + j, edge ? rim : [34 + (i + j) * 4, 40 + (i + j) * 5, 58 + (i + j) * 6], 0.96); else if (edge) px(x + i, y + j, rim, 0.92); else if (i + j === -2) px(x + i, y + j, [255, 255, 255], 0.35); } if (sun) { px(x - 1, y - 1, [190, 210, 230], 0.8); px(x - 2, y, [150, 176, 204], 0.6); } });
            const b = at(0, 1, 12); px(b[0], b[1] - 1, rim); px(b[0] - 1, b[1] - 1, rim); px(b[0] + 1, b[1] - 1, rim, 0.8);
        }
        if (look.extra === 'earring') { const e = at(-wide - 0.6, -5, 0); px(e[0], e[1], [248, 214, 110]); px(e[0], e[1] + 1, [214, 160, 50]); }
        if (look.extra === 'bandaid') { const e = at(-5.6, -2.4, 9.6); for (let i = -2; i <= 2; i++) { px(e[0] + i, e[1] + i * 0.4, [236, 190, 150]); px(e[0] + i, e[1] + 1 + i * 0.4, [214, 164, 124]); } }
        if (look.extra === 'pencil') { const e = at(-wide - 0.6, 3.4, 2); for (let i = -4; i < 6; i++) px(e[0] + i, e[1] - i * 0.42, i > 4 ? [40, 34, 30] : i < -3 ? [214, 110, 110] : [240, 190, 60]); }
        if (look.extra === 'headset') { const e = at(-wide - 1, -0.4, 1); for (let j = -3; j <= 3; j++) for (let i = -2; i <= 2; i++) if (i * i / 4 + j * j / 9 <= 1.1) px(e[0] + i, e[1] + j, i < 0 ? [78, 84, 92] : [40, 43, 48]); const m2 = at(-4, -9.4, 11); for (let k = 0; k <= 10; k++) px(e[0] + (m2[0] - e[0]) * k / 10, e[1] + 3 + (m2[1] - e[1] - 3) * k / 10, [44, 46, 52]); px(m2[0], m2[1], [20, 20, 24]); px(m2[0] + 1, m2[1], [20, 20, 24]); }
        if (look.extra === 'steam') { for (let j = 0; j < 7; j++) for (let i = 0; i < 9; i++) if (i < 7 || j > 1 && j < 5 && i === 8) px(2 + i, H - 8 + j, i === 0 ? [150, 60, 46] : [196, 84, 60]); for (let i = 0; i < 7; i++) px(2 + i, H - 9, [74, 44, 30]); for (let k = 0; k < 9; k++) px(5 + Math.sin(k * 0.9) * 1.4, H - 11 - k, [240, 240, 236], 0.6 - k * 0.06); }
        return finish(buf);
    };

    /* Dither it down, and darken the edges like an old painting. */
    const finish = function (buf) {
        const out = new Uint8ClampedArray(W * H * 4);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = (y * W + x) * 4, d = F.BAYER[(y & 3) << 2 | x & 3] * 11, v = 1 - 0.34 * Math.pow(Math.max(Math.abs(x - W / 2) / (W / 2), Math.abs(y - H / 2) / (H / 2)), 4); for (let c = 0; c < 3; c++) out[q + c] = Math.round((buf[q + c] * v + d) / 7) * 7; out[q + 3] = 255; }
        return {w: W, h: H, ox: 0, oy: 0, d: out};
    };
    const backdrop = look => { const buf = new Float32Array(W * H * 4), bg = BACK[look.bg % BACK.length]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = clamp(1.05 - Math.hypot((x - 20) / 34, (y - 24) / 38) + (noise(x * 0.18, y * 0.18) - 0.5) * 0.16, 0, 1), q = (y * W + x) * 4; for (let c = 0; c < 3; c++) buf[q + c] = bg[1][c] + (bg[0][c] - bg[1][c]) * t; } return buf; };
    /* Paste a forged model over a backdrop. */
    const paste = (buf, s, cx, cy) => { for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const X = x + cx - s.ox, Y = y + cy - s.oy, a = s.d[(y * s.w + x) * 4 + 3] / 255; if (!a || X < 0 || Y < 0 || X >= W || Y >= H) continue; const q = (Y * W + X) * 4; for (let c = 0; c < 3; c++) buf[q + c] = buf[q + c] * (1 - a) + s.d[(y * s.w + x) * 4 + c] * a; } };
    const robot = function (look) {
        const box = F.box, cyl = F.cyl, ball = F.ball, G = '#c3ccd2', K = '#23282e';
        const m = [box(-17, -9, -20, 34, 18, 14, G, {bx: 0, fx: 0, ly: 2, ry: 2}), box(-17.2, 5, -14, 34.4, 4.4, 3, '#b9d335'), box(-7, -5, -7, 14, 10, 5, K), box(-13, -10, -3, 26, 19, 22, G, {ly: 2, ry: 2, bx: 2, fx: 2}), box(-10.4, 8, 1, 20.8, 2.2, 13, K, {ry: 0.6}), cyl(0, 9.6, 8, 4.4, 1.4, 'y', 'glow:#d8f04a'), cyl(0, 10.8, 8, 2, 0.6, 'y', '#1b2108'), ball(-1.4, 11.4, 9.6, 0.9, 0.5, 0.9, 'glow:#ffffff'), box(-3.6, 9.8, 2.6, 7.2, 0.8, 0.9, 'glow:#d8f04a'), box(-15.4, -4, 3, 2.6, 8, 9, '#8f9aa2'), box(12.8, -4, 3, 2.6, 8, 9, '#8f9aa2'), cyl(8, -2, 18.6, 0.6, 7, 'z', '#8f9aa2'), ball(8, -2, 26, 1.7, 1.7, 1.7, 'glow:#ff6a4a'), box(-9, 7, -18, 7, 2.4, 4, '#f4f2ea')];
        const buf = backdrop(look);
        paste(buf, F.shoot(m, {yaw: -0.36, pitch: 0.16, s: 1.12, shadow: 0}), 29, 42);
        return finish(buf);
    };
    const bird = function (look) {
        const box = F.box, ball = F.ball, WH = 'wool:#ece6d6', K = '#2a2629', l = [];
        l.push(ball(0, 0, -16, 15, 10, 14, '#e8661c'), box(-15, 6.6, -20, 30, 3.6, 2.6, '#e8ece6'), box(-9.6, 7.4, -22, 2.6, 2.6, 16, '#e8ece6'), box(7, 7.4, -22, 2.6, 2.6, 16, '#e8ece6'), ball(0, 1, -5, 7, 6, 5, WH), ball(0.6, 1.6, 0.4, 4.6, 4.4, 6, K), ball(0.4, 1, 6, 3.9, 3.8, 6, K), ball(0, 2, 13.4, 6.6, 6.4, 6, K));
        for (let i = 0; i < 13; i++) { const t = i / 12; l.push(ball(3.4 + t * 13, 7 + t * 5.6, 12.4 - t * t * 17, 2.4 - t * 1.4, 2.2 - t * 1.2, 2.3 - t * 1.3, i % 2 ? '#3a3336' : '#453d40')); }
        l.push(ball(-1, 7.4, 15.4, 1.9, 1.3, 1.9, '#f0ead8'), ball(-0.8, 8.5, 15.4, 1, 0.6, 1.1, '#1a1416'), ball(-1.2, 9, 16, 0.4, 0.4, 0.4, 'glow:#ffffff'), ball(0, 2, 17.6, 7.2, 7, 3.4, '#58704a'), F.cyl(0, 2, 17.4, 7.5, 2, 'z', '#6b8759'), box(-2.6, 8, 18.6, 5.4, 1.4, 2.6, '#f0ead8'), box(-9.4, 9, -13, 6, 1.2, 4, '#f4f2ea'));
        const buf = backdrop(look);
        paste(buf, F.shoot(l, {yaw: 0.42, pitch: 0.12, s: 1.16, shadow: 0}), 25, 35);
        return finish(buf);
    };
})(typeof globalThis !== 'undefined' ? globalThis : window);
