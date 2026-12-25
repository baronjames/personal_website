/* Stands on the hill and paints what it sees: light, ground, every tree, and the weather coming. */
(function () {
    'use strict';
    const VALE = globalThis.VALE, {M, V, R, clamp, sat, lerp, smooth} = VALE, {HALF, GN} = VALE.GRID;
    const View = VALE.View = {time: 0, things: [], herds: [], skins: [], waters: [], ghosts: [], groves: [], cam: null, focus: [0, 0, 0], reach: 80, env: {}, post: {}, wash: 0, contour: 0, peek: null, lod: 1, grass: 1, moved: 0};
    let gl;

    /* ================================================================ mixing the paint, once */
    View.boot = async step => {
        gl = R.gl; const P = VALE.Paint;
        await step('Stretching the canvas…', () => { R.noise = R.tex(P.noise(), {repeat: true, mip: true}); R.weave = R.tex(P.weave(), {repeat: true, mip: true}); });
        await step('Washing the brushes…', () => { R.stroke = R.tex(P.strokes(), {repeat: true, mip: true}); });
        await step('Mixing the greens…', () => { R.leafTex = R.tex(P.leaves(), {mip: true, maxLevel: 5}); });
        await step('Grinding the ochres…', () => { R.matTex = R.layers(P.materials()); });
        await step('Asking the birds to wait…', () => { R.spriteTex = R.tex(P.sprites(), {mip: true, maxLevel: 5}); });
        buildPatch(); View.sprites = spriteInk(2600); View.marks = markInk(24000);
        const blank = new Uint8Array(GN * GN * 4); R.g1 = R.tex({w: GN, h: GN, data: blank}); R.g2 = R.tex({w: GN, h: GN, data: blank}); R.over = R.tex({w: GN, h: GN, data: blank}); R.plan = R.tex({w: 1024, h: 1024, data: new Uint8Array(1024 * 1024 * 4)}, {mip: true, maxLevel: 4});
    };

    /* ================================================================ the ground: one square of cloth, cut to fit */
    let patch, patchBuf, patches = new Float32Array(3 * 900), patchN = 0; const Q = 16;
    const buildPatch = () => {
        const p = [], ix = []; for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) p.push(i / Q, j / Q, 0);
        for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = j * (Q + 1) + i, b = a + 1, c = a + Q + 1, d = c + 1; if ((i + j) & 1) ix.push(a, c, b, b, c, d); else ix.push(a, c, d, a, d, b); }
        const edge = [[(k) => [k / Q, 0], 1], [(k) => [1, k / Q], 1], [(k) => [1 - k / Q, 1], 1], [(k) => [0, 1 - k / Q], 1]]; // a skirt, so that neighbours of different sizes don't show daylight
        edge.forEach(([f]) => { const s = p.length / 3; for (let k = 0; k <= Q; k++) { const [u, v] = f(k); p.push(u, v, 0, u, v, 1); } for (let k = 0; k < Q; k++) { const a = s + k * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao); R.buffer(new Float32Array(p)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); patchBuf = R.buffer(patches.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1); R.buffer(new Uint16Array(ix), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); patch = {vao, n: ix.length};
    };
    const cut = cam => {
        patchN = 0; const L = View.land, e = cam.eye;
        const go = (x, z, s) => { const cx = x + s / 2, cz = z + s / 2, y = L.height(cx, cz), rise = s > 600 ? 340 : s > 100 ? s * 0.45 : 16 + s * 0.3; if (!R.sees(cam, cx, y, cz, s * 0.71 + rise)) return; const d = Math.max(Math.abs(e[0] - cx) - s / 2, Math.abs(e[2] - cz) - s / 2, 0), dd = Math.hypot(d, Math.max(0, e[1] - y) * 0.7); if (s > 32 && dd < s * 1.7 / View.lod && patchN < 860) { const h = s / 2; go(x, z, h); go(x + h, z, h); go(x, z + h, h); go(x + h, z + h, h); } else if (patchN < 899) { patches[patchN * 3] = x; patches[patchN * 3 + 1] = z; patches[patchN * 3 + 2] = s; patchN++; } };
        for (let j = -4; j < 4; j++) for (let i = -4; i < 4; i++) go(i * 1024, j * 1024, 1024); gl.bindBuffer(gl.ARRAY_BUFFER, patchBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, patches, 0, patchN * 3);
    };
    View.setLand = land => {
        View.land = land; const {N, STEP, FN, FS, FHALF} = VALE.GRID, norm = (f, n, s, h) => { const d = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * s - h, z = j * s - h, a = f(x - s, z) - f(x + s, z), b = f(x, z - s) - f(x, z + s), l = Math.hypot(a, 2 * s, b), k = (j * n + i) * 4; d[k] = (a / l * 0.5 + 0.5) * 255; d[k + 1] = (2 * s / l * 0.5 + 0.5) * 255; d[k + 2] = (b / l * 0.5 + 0.5) * 255; d[k + 3] = 255; } return {w: n, h: n, data: d}; };
        [R.hTex, R.hfTex, R.nTex, R.nfTex].forEach(t => t && gl.deleteTexture(t)); R.hTex = R.tex({w: N, h: N, data: land.H}, {r32: true}); R.hfTex = R.tex({w: FN, h: FN, data: land.FH}, {r32: true}); const nd = norm(land.height, N, STEP, HALF); { // hollows a little darker, spurs a little lighter: what a painter does without being asked
            const s = new Float32Array((N + 1) * (N + 1)), W = N + 1, H = land.H; for (let j = 0; j < N; j++) { let r = 0; for (let i = 0; i < N; i++) { r += H[j * N + i]; s[(j + 1) * W + i + 1] = s[j * W + i + 1] + r; } } const box = (i, j, q) => { const a = Math.max(0, i - q), b = Math.min(N - 1, i + q), c = Math.max(0, j - q), d = Math.min(N - 1, j + q); return (s[(d + 1) * W + b + 1] - s[c * W + b + 1] - s[(d + 1) * W + a] + s[c * W + a]) / ((b - a + 1) * (d - c + 1)); };
            for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; nd.data[k * 4 + 3] = clamp(0.5 + (H[k] - box(i, j, 5)) / 3.4 * 0.5 + (H[k] - box(i, j, 16)) / 12 * 0.5, 0, 1) * 255; }
        } R.nTex = R.tex(nd, {mip: true, maxLevel: 3}); R.nfTex = R.tex(norm(land.farHeight, FN, FS, FHALF), {mip: true, maxLevel: 3});
    };

    /* ================================================================ trees: sorted into squares, then by kind and by how closely anyone will look */
    const CH = 16, CS = 64, FORMS = {}, MAXT = 30000, ids = new Int32Array(MAXT), keys = new Uint16Array(MAXT), from = new Uint8Array(MAXT), counts = new Int32Array(512), starts = new Int32Array(512), ink = new Float32Array(MAXT * 12);
    const treeMesh = (form, v, lod) => { const k = form + v + lod; if (!FORMS[k]) { const t = VALE.Tree.grow(form, 11 + v * 7 + form.length * 3, lod), p = VALE.Tree.pack(t.leaves); FORMS[k] = {wood: t.wood.count ? R.solid(t.wood) : null, leaf: R.cards(p.f, p.ix), wide: VALE.Tree.FORMS[form].wide}; } return FORMS[k]; };
    class Grove {
        /* s: {n, x, y, z, h, r, sp, st, hp, luck, dry} in long columns */
        constructor(s) { this.s = s; this.start = new Int32Array(CH * CH + 1); this.list = new Int32Array(2048); this.tall = new Float32Array(CH * CH); this.room(); this.ease(0, true); this.sort(); }
        /* what each of them has on, what it's changing out of, how far it's got, and when it was last looked at. Then how it looks from here */
        room() { const n = this.s.x.length, F = () => new Float32Array(n); this.on = new Uint8Array(n); this.off = new Uint8Array(n); this.mix = F().fill(1); this.seen = new Uint32Array(n); this.X = F(); this.Z = F(); this.H = F(); this.R = F(); this.leaf = F(); this.dry = F(); this.black = F(); this.here = F(); this.was = new Uint16Array(n); this.calm = false; this.next = 0; }
        /* the sums get done on the first of the month, for everything at once. Nobody should be able to see that, so how a tree looks is always
           catching up with how it is. A new one comes up out of the ground and an old one goes back into it */
        ease(dt, now) {
            const s = this.s, {X, Z, H, R, leaf, dry, black, here} = this, slow = now ? 1 : 1 - Math.exp(-dt * 1.4), k = now ? 1 : 1 - Math.exp(-dt * 2.2), f = now ? 1 : dt / 0.7; let stir = false;
            /* most days nothing's happening. Then it only looks at a few of them each time, to see whether anything has */
            if (this.calm && !now) { const a = this.next < s.n ? this.next : 0, b = Math.min(s.n, a + 900); this.next = b; let i = a; for (; i < b; i++) if (s.st[i] < 2 ? here[i] > 0 : here[i] < 1 || H[i] !== s.h[i] || R[i] !== s.r[i] || X[i] !== s.x[i] || this.was[i] !== s.hp[i] + s.st[i] * 256 || s.dry && Math.abs(dry[i] - (s.st[i] === 3 ? 1 : s.dry[i] / 255)) > 0.004) break; if (i === b) return; this.calm = false; }
            const to = (a, i, v, k, e) => { const d = v - a[i]; if (d === 0) return; if (d < e && d > -e) a[i] = v; else { a[i] += d * k; stir = true; } };
            for (let i = 0; i < s.n; i++) {
                const st = s.st[i]; if (st < 2) { if (here[i] > 0) { here[i] = Math.max(0, here[i] - f); stir = true; } continue; }
                const lf = st === 2 || st === 4 ? 0.3 + 0.7 * s.hp[i] / 255 : 0, dr = st === 3 ? 1 : s.dry ? s.dry[i] / 255 : 0, bk = st === 5 ? 1 : 0;
                if (now || here[i] === 0 || X[i] !== s.x[i] || Z[i] !== s.z[i]) { X[i] = s.x[i]; Z[i] = s.z[i]; H[i] = s.h[i]; R[i] = s.r[i]; leaf[i] = lf; dry[i] = dr; black[i] = bk; here[i] = now ? 1 : 0.02; stir = true; }
                if (here[i] < 1) { here[i] = Math.min(1, here[i] + f); stir = true; } to(H, i, s.h[i], slow, 0.004); to(R, i, s.r[i], slow, 0.004); to(leaf, i, lf, k, 0.004); to(dry, i, dr, k, 0.004); to(black, i, bk, k, 0.004); this.was[i] = s.hp[i] + st * 256;
            } this.calm = !stir; if (stir) View.moved++;
        }
        sort() {
            const s = this.s, c = this.start; if (this.list.length < s.n) this.list = new Int32Array(Math.ceil(s.n * 1.4) + 64); c.fill(0); this.tall.fill(2); const cell = i => clamp((s.z[i] + HALF) / CS | 0, 0, CH - 1) * CH + clamp((s.x[i] + HALF) / CS | 0, 0, CH - 1);
            const {here, H} = this, up = i => s.st[i] > 1 || here[i] > 0;
            for (let i = 0; i < s.n; i++) if (up(i)) { const k = cell(i), h = Math.max(s.h[i], H[i]); c[k + 1]++; if (h > this.tall[k]) this.tall[k] = h; } for (let i = 0; i < CH * CH; i++) c[i + 1] += c[i];
            const at = c.slice(); for (let i = 0; i < s.n; i++) if (up(i)) this.list[at[cell(i)]++] = i; this.calm = false; View.moved++;
        }
    }
    View.Grove = Grove;
    let treeBuf = null, treeBufS = null;

    /* ---------------------------------------------------------------- trees that stand between the eye and whoever we're watching go thin, and any
       the eye is about to walk into go altogether. All of a piece, never leaf by leaf, and slower to come back than they were to leave.
       A crown is an egg on a stick. EGG: how high its middle is, and how far it goes from there */
    const thin = new Map(), aside = new Map(), EGG = {weep: [0.3, 0.72], mound: [0, 1.02], flame: [0.4, 0.6], dome: [0.53, 0.48]}; let lastEye = null, going = [0, 0, 0], gaze = null; /* gaze: what's being looked at, without the twitches */
    const stepAside = dt => {
        const THIN = R.msaa > 2 ? 0.25 : 0.5; /* one brush-hair in four, or one in two: anything in between comes out speckled */
        const p = View.peek, e = View.cam.eye, room = View.room || 0, cut = !lastEye || V.len(V.sub(e, lastEye)) > Math.max(7, V.len(V.sub(e, View.focus)) * 0.35); going = cut ? [0, 0, 0] : V.lerp(going, V.mul(V.sub(e, lastEye), 1 / Math.max(dt, 0.004)), 0.35); lastEye = e.slice(); aside.clear();
        if (!p) gaze = null; else if (!gaze || cut || Math.hypot(p[0] - gaze[0], p[1] - gaze[1], p[2] - gaze[2]) > 40) gaze = p.slice(); else { const k = 1 - Math.exp(-dt * 13); for (let i = 0; i < 4; i++) gaze[i] += (p[i] - gaze[i]) * k; }
        const far = Math.min(0.36, 7 / Math.max(0.01, V.len(going))), soon = [going[0] * far, going[1] * far, going[2] * far];
        if (p || room) {
            const q = p || e, dx = q[0] - e[0], dy = q[1] - e[1], dz = q[2] - e[2], L = Math.max(0.01, Math.hypot(dx, dy, dz)), end = p ? Math.max(0.1, 1 - 1.2 / L) : 0, A = dx * dx + dz * dz, x0 = Math.min(e[0], q[0]) - 13, x1 = Math.max(e[0], q[0]) + 13, z0 = Math.min(e[2], q[2]) - 13, z1 = Math.max(e[2], q[2]) + 13, cell = v => clamp((v + HALF) / CS | 0, 0, CH - 1);
            View.groves.forEach((g, gi) => { const s = g.s; for (let cz = cell(z0); cz <= cell(z1); cz++) for (let cx = cell(x0); cx <= cell(x1); cx++) { const c = cz * CH + cx; for (let k = g.start[c]; k < g.start[c + 1]; k++) {
                const i = g.list[k], h = s.h[i], x = s.x[i], z = s.z[i]; if (h < 0.9 || x < x0 || x > x1 || z < z0 || z > z1) continue;
                const key = gi * 65536 + i, was = thin.has(key), gone = was && thin.get(key) < 0.2, sp = VALE.spOf(s.sp[i]), F = VALE.Tree.FORMS[!sp.shrub && h < 2.3 ? 'young' : sp.form], egg = EGG[F.crown] || [(1 + F.low) / 2, (1 - F.low) / 2], y = s.y[i], cy = y + h * egg[0], rx = Math.max(s.r[i], h * 0.2), ry = h * egg[1], lo = y + h * F.low * 0.85, hi = y + h * 1.03, ox = e[0] - x, oy = e[1] - cy, oz = e[2] - z;
                if (room) { const m = room + (gone ? 1 : 0), a = rx + m, b = ry + m * 0.7; const into = (X, Y, Z) => Y + cy > lo - m * 0.5 && (X * X + Z * Z) / (a * a) + Y * Y / (b * b) < 1 || (Math.hypot(X, Z) < 0.5 + h * 0.03 + (was ? 0.5 : 0) && Y < 0); if (into(ox, oy, oz) || into(ox + soon[0], oy + soon[1], oz + soon[2])) { aside.set(key, 0); continue; } }
                if (!p) continue; const t = clamp(-(ox * dx + oz * dz) / Math.max(A, 0.01), 0, end), more = p[3] * 0.5 * t + (was ? 1 : 0);
                /* only the stretch of the line of sight that's as high as its leaves are */
                let t0 = 0, t1 = end; if (Math.abs(dy) > 0.001) { const a = (lo - more * 0.3 - e[1]) / dy, b = (hi + more * 0.5 - e[1]) / dy; t0 = Math.max(0, Math.min(a, b)); t1 = Math.min(end, Math.max(a, b)); } else if (e[1] < lo || e[1] > hi) t1 = -1;
                if (t1 > t0) { const a = rx + more, b = ry + more * 0.6, X = ox / a, Y = oy / b, Z = oz / a, U = dx / a, W = dy / b, Q = dz / a, f = clamp(-(X * U + Y * W + Z * Q) / (U * U + W * W + Q * Q), t0, t1), ex = X + U * f, ey = Y + W * f, ez = Z + Q * f; if (ex * ex + ey * ey + ez * ez < 1) { aside.set(key, f < (gone ? 0.46 : 0.36) ? 0 : THIN); continue; } }
                if (Math.hypot(ox + dx * t, oz + dz * t) < 0.25 + h * 0.025 + more * 0.4 && t > 0 && e[1] + dy * t < cy) aside.set(key, t < (gone ? 0.46 : 0.36) ? 0 : THIN);
            } } });
        }
        aside.forEach((v, k) => { if (!thin.has(k)) thin.set(k, 1); }); if (!thin.size) return; const go = 1 - Math.exp(-dt * 9), back = 1 - Math.exp(-dt * 2.2); let moved = false;
        thin.forEach((v, k) => { const to = aside.has(k) ? aside.get(k) : 1; let n = cut ? to : v + (to - v) * (to < v ? go : back); if (Math.abs(n - to) < 0.012) n = to; if (n !== v) moved = true; if (n === 1 && to === 1) thin.delete(k); else thin.set(k, n); }); if (moved) View.moved++;
    };
    /* and when one comes near enough to need more leaves, or far enough off to need fewer, or grows out of being a sapling, it changes over in
       less than half a second. It's never left standing about half dressed. dim: the shade does the same, all together */
    const CHANGE = 0.4, changing = []; let turn = 1, dim = 0, dimTo = 0;
    const settle = dt => {
        dimTo = View.reach > (dimTo ? 70 : 78) ? 1 : 0; if (dim !== dimTo) { dim = clamp(dim + (dimTo ? 1 : -1) * dt / CHANGE, 0, 1); View.moved++; }
        if (!changing.length) return; let n = 0; for (const c of changing) { const k = c[0].mix[c[1]] = Math.min(1, c[0].mix[c[1]] + dt / CHANGE); if (k < 1) changing[n++] = c; } changing.length = n; View.moved++;
    };
    /* how much of it there is, and its share of the pixels, in one number */
    const pack = (f, m) => Math.round(f * 255) + 0.001 + (m * 0.5 + 0.5) * 0.998, WHOLE = pack(1, 1), shares = new Float32Array(MAXT), sizes = new Float32Array(MAXT);
    /* whole: a picture of its own, with everything in its place. Otherwise it's what's on the easel, and each tree carries on from how it was */
    const gather = (cam, shade, centre, reach, whole) => {
        counts.fill(0); let m = 0; const e = View.cam.eye, L = View.land, q = View.lod, near0 = 0.15 / q, near1 = 0.043 / q, far = whole ? (reach > 74 ? 1 : 0) : dim, now = shade || whole ? 0 : ++turn;
        /* the shade picture is a square, looking down the sunbeams. Anything outside it can't throw a shadow into it. ax, ay: along it and up it */
        const sun = View.env.sun, ax = shade && sun[1] < 0.97 ? V.norm([sun[2], 0, -sun[0]]) : null, ay = ax && [sun[1] * ax[2], sun[2] * ax[0] - sun[0] * ax[2], -sun[1] * ax[0]];
        const put = (i, gi, kind, code, share, size) => { if (m >= MAXT || share === 0) return; const key = kind * 9 + code; ids[m] = i; keys[m] = key; from[m] = gi; shares[m] = share; sizes[m] = size; counts[key]++; m++; };
        View.groves.forEach((g, gi) => {
            const s = g.s; if (g.on.length < s.x.length) g.room(); for (let c = 0; c < CH * CH; c++) {
                const a = g.start[c], b = g.start[c + 1]; if (a === b) continue; const x = (c % CH + 0.5) * CS - HALF, z = ((c / CH | 0) + 0.5) * CS - HALF, y = L.height(x, z) + g.tall[c] * 0.5, r = 47 + g.tall[c] * 0.6 + 14; if (shade ? Math.hypot(x - centre[0], z - centre[2]) > reach * 1.35 + 60 : !R.sees(cam, x, y, z, r)) continue;
                for (let k = a; k < b && m < MAXT; k++) {
                    const i = g.list[k], there = g.here[i], h = g.H[i], dx = s.x[i] - e[0], dy = s.y[i] - e[1] + h * 0.5, dz = s.z[i] - e[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz), px = h / d; if (there === 0 || (shade ? h < reach * 0.007 : px < 0.0022)) continue;
                    if (ax) { const X = s.x[i] - centre[0], Y = s.y[i] - centre[1], Z = s.z[i] - centre[2]; if (Math.abs(X * ax[0] + Z * ax[2]) > reach + g.R[i] + 2 || Math.abs(X * ay[0] + Y * ay[1] + Z * ay[2]) > reach + h + g.R[i] + 2) continue; }
                    const kind = s.sp[i], sp = VALE.spOf(kind), v = sp.shrub ? 0 : h < 2.3 && kind !== 13 ? 2 : (s.luck[i] > 0.5 ? 1 : 0), code = l => (l === 2 && v < 2 ? 0 : v) * 3 + l;
                    /* a shadow doesn't care how far off you are, only how big the picture of it is */
                    if (shade) { const size = clamp((h / (reach * 0.007) - 1) * 2, 0.05, 1) * there; if (sp.shrub) put(i, gi, kind, code(2), 1, size); else { put(i, gi, kind, code(1), far > 0 ? 1 - far : 1, size); if (far > 0) put(i, gi, kind, code(2), far < 1 ? -far : 1, size); } continue; }
                    const known = !whole && g.seen[i] === now - 1, was = known ? g.on[i] % 3 : -1, best = sp.shrub ? 1 : 0, l = px > near0 * (was < 0 ? 1 : was === best ? 0.94 : 1.06) ? best : !best && px > near1 * (was < 0 ? 1 : was < 2 ? 0.94 : 1.06) ? 1 : 2, c = code(l), size = clamp((px - 0.0022) / 0.0012, 0.05, 1) * there;
                    if (whole) { put(i, gi, kind, c, 1, size); continue; } if (thin.size && thin.get(gi * 65536 + i) === 0) continue; g.seen[i] = now;
                    if (!known) { g.on[i] = c; g.mix[i] = 1; } else if (g.on[i] !== c && g.mix[i] >= 1) { g.off[i] = g.on[i]; g.on[i] = c; g.mix[i] = 0; changing.push([g, i]); }
                    const got = g.mix[i]; if (got >= 1) put(i, gi, kind, g.on[i], 1, size); else { put(i, gi, kind, g.on[i], got, size); put(i, gi, kind, g.off[i], got - 1, size); }
                }
            }
        });
        let o = 0; const batch = []; for (let k = 0; k < 512; k++) { if (!counts[k]) continue; starts[k] = o; batch.push({k, from: o, n: counts[k]}); o += counts[k]; }
        for (let j = 0; j < m; j++) {
            const i = ids[j], g = View.groves[from[j]], s = g.s, z = sizes[j], p = starts[keys[j]]++ * 12, u = s.luck[i], sp = VALE.spOf(s.sp[i]), form = keys[j] % 9 >= 6 ? 'young' : sp.form, h0 = g.H[i], h = h0 < 0.4 && !sp.shrub ? 0.28 + h0 * 0.3 : h0, w = VALE.Tree.FORMS[form].wide;
            ink[p] = s.x[i]; ink[p + 1] = s.y[i] - 0.05; ink[p + 2] = s.z[i]; ink[p + 3] = u * 40; ink[p + 4] = h * z; ink[p + 5] = (form === 'young' ? h * (0.8 + u * 0.4) : g.R[i] / w) * z; ink[p + 6] = u; ink[p + 7] = g.leaf[i]; ink[p + 8] = VALE.hash(i, 3) - 0.5; ink[p + 9] = g.dry[i]; ink[p + 10] = g.black[i]; ink[p + 11] = pack(shade || whole || !thin.size ? 1 : thin.has(from[j] * 65536 + i) ? thin.get(from[j] * 65536 + i) : 1, shares[j]);
        }
        return {batch, n: m};
    };
    const drawTrees = (set, buf, shade) => {
        if (!set.n) return; const look = View.looks, U = shade ? ['woodD', 'leafD'] : ['wood', 'leaf'];
        ['wood', 'leaf'].forEach((part, pi) => {
            const P = R.use(U[pi]); if (pi && shade) gl.disable(gl.CULL_FACE); if (!shade) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); let lastSp = -1;
            set.batch.forEach(b => {
                const spi = b.k / 9 | 0, sp = VALE.spOf(spi), v = (b.k % 9) / 3 | 0, lod = b.k % 3, mesh = treeMesh(v === 2 ? 'young' : sp.form, v === 2 ? 0 : v, lod)[part]; if (!mesh) return;
                if (spi !== lastSp) { lastSp = spi; if (pi) P.set('uLf', look[spi].leaf); else P.set('uTint', look[spi].bark); }
                gl.bindVertexArray(mesh.vao); R.inst(buf, 3, 6, b.from); gl.drawElementsInstanced(gl.TRIANGLES, mesh.n, mesh.type, 0, b.n); R.calls++;
            });
        });
        gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    };

    /* ================================================================ the sky, the season and the hour */
    const RAMP = [ // sun's height in degrees | top | middle | low | sunlight | light from above
        [-16, '#0d1426', '#131c33', '#222b42', [0, 0, 0], [0.055, 0.08, 0.15]], [-7, '#212e50', '#4b4a68', '#a06a58', [0, 0, 0], [0.18, 0.2, 0.31]], [-1, '#46608c', '#9f8d98', '#eca86c', [0.7, 0.27, 0.1], [0.43, 0.4, 0.44]],
        [4, '#4d709e', '#aba9ab', '#f2c78c', [2.5, 1.25, 0.5], [0.51, 0.48, 0.51]], [13, '#4a72a0', '#9db0bd', '#efd6a8', [3.2, 2.15, 1.2], [0.54, 0.54, 0.6]], [32, '#47759f', '#93b1c4', '#dfdcc6', [3.5, 2.75, 1.86], [0.5, 0.54, 0.6]], [70, '#3f6f9f', '#86a9c2', '#d0d9d2', [3.75, 3.2, 2.4], [0.56, 0.6, 0.66]]
    ].map(r => [r[0], VALE.lin(r[1]), VALE.lin(r[2]), VALE.lin(r[3]), r[4], r[5]]);
    const ramp = a => { let i = 0; while (i < RAMP.length - 2 && a > RAMP[i + 1][0]) i++; const p = RAMP[i], q = RAMP[i + 1], t = sat((a - p[0]) / (q[0] - p[0])); return [1, 2, 3, 4, 5].map(k => V.lerp(p[k], q[k], t)); };
    View.sunAt = (doy, hour) => { const dec = -0.409 * Math.cos(VALE.TAU * (doy * 365 / 360 + 10) / 365), H = (hour - 12) * Math.PI / 12, la = 0.768, y = Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H); return V.norm([-Math.cos(dec) * Math.sin(H), y, Math.sin(la) * Math.cos(dec) * Math.cos(H) - Math.cos(la) * Math.sin(dec)]); };
    View.dawn = doy => { const dec = -0.409 * Math.cos(VALE.TAU * (doy * 365 / 360 + 10) / 365); return 12 - Math.acos(clamp(-Math.tan(0.768) * Math.tan(dec), -1, 1)) * 12 / Math.PI; };
    const PAL = [ // spring, summer, autumn, winter
        ['#a5ae62', '#b8a86a', '#aa9b60', '#9a936c'], ['#677f42', '#777a42', '#747245', '#6e6d4d'], ['#b1a56c', '#cab074', '#ba9f66', '#a6976e'], ['#97794c', '#9a7a4e', '#ad7c44', '#8f6f4a'], ['#5d472f', '#614a31', '#6a4729', '#584531'], ['#a98f6b', '#b39770', '#a68a66', '#998165'], ['#7a624a', '#83694e', '#785f47', '#6c5846'],
        ['#c9bfa8', '#d3c6a9', '#c6bba3', '#bbb3a4'], ['#95897a', '#a0937d', '#928778', '#878077'], ['#8b9554', '#929159', '#94854f', '#857c58'], ['#525e38', '#565b3a', '#5b5537', '#555240'], ['#cdba95', '#d6c19a', '#c8b38d', '#b5a68b'], ['#80654a', '#8a6d4f', '#7c6147', '#6e5946'], ['#6d5f45', '#73644a', '#695b43', '#615645'],
        ['#40382f', '#40382f', '#3b332c', '#37312d'], ['#e9ecf2', '#e9ecf2', '#e9ecf2', '#e9ecf2'], ['#71844c', '#73804c', '#a07f45', '#7d7059'], ['#40543a', '#42523a', '#68543a', '#514a42'], ['#c9b46c', '#d0b065', '#a88d5e', '#9a8562'], ['#94a65a', '#b7a860', '#a08c5a', '#8a8a5e']
    ].map(r => r.map(c => VALE.lin(c)));
    /* o: doy, hour, cloud, rain, snow, wind [x, z], gust, haze, flowers, farGreen, chill */
    View.light = o => {
        const e = View.env, sun = View.sunAt(o.doy, o.hour), alt = Math.asin(sun[1]) * 57.3, c = ramp(alt), cl = sat(o.cloud || 0), night = 1 - smooth(-9, -1, alt), wet = o.rain || 0; let [top, mid, low, light, amb] = c; light = V.mul(light, 0.31); amb = V.mul(amb, 0.5);
        const grey = V.mul([0.47, 0.5, 0.55], lerp(0.06, 1, smooth(-7, 12, alt))), cs = cl * cl * (3 - 2 * cl); top = V.lerp(top, V.mul(grey, 0.72), cs * 0.9); mid = V.lerp(mid, V.mul(grey, 0.95), cs * 0.88); low = V.lerp(low, V.mul(grey, 1.08), cs * 0.76); light = V.mul(light, 1 - cl * 0.86); amb = V.add(amb, V.mul(grey, cl * 0.3));
        let dir = sun; if (alt < -4) { dir = V.norm([-0.52, 0.62, 0.38]); light = V.mul([0.05, 0.075, 0.13], smooth(-5, -12, alt) * (1 - cl * 0.8)); } else light = V.mul(light, smooth(-2.5, 2, alt)); if (alt >= -4 && sun[1] < 0.06) dir = V.norm([sun[0], 0.06, sun[2]]);
        e.sun = dir; e.sunC = light; e.night = night; e.alt = alt; e.sky = V.mul(amb, 1); const lum = (light[0] + light[1] + light[2]) / 3, bounce = o.snow > 0.5 ? [0.5, 0.52, 0.56] : [0.42, 0.34, 0.22]; e.gnd = V.add(V.mul(amb, 0.45), V.mul(bounce, lum * 0.26)); if (o.snow) e.sky = V.add(e.sky, V.mul([0.1, 0.1, 0.12], o.snow * (1 - night)));
        e.top = top; e.mid = mid; e.low = low; const warm = V.lerp(low, mid, 0.42); e.fog = V.mul(V.lerp(V.lerp(warm, [0.36, 0.45, 0.58], 0.3 * smooth(4, 24, alt)), V.mul(grey, 1.02), cs * 0.5), 0.94); e.dense = lerp(0.00024, 0.0011, Math.max(o.haze || 0, wet * 0.75)); e.glow = (1 - cl) * lerp(0.16, 0.05, smooth(0, 30, alt)); e.cloud = cl; e.snow = o.snow || 0; e.wet = wet; e.wind = o.wind || [0.8, 0.6]; e.gust = o.gust === undefined ? 0.7 : o.gust; e.stars = smooth(-4, -13, alt) * (1 - cl); e.moon = smooth(-3, -9, alt) * (1 - cl * 0.7);
        e.cloudLight = V.add(V.mul(light, 0.72), V.mul(amb, 0.9)); if (alt < 12) e.cloudLight = V.lerp(e.cloudLight, V.mul(low, 1.12), 0.6 * (1 - smooth(2, 12, alt))); e.cloudShade = V.lerp(V.mul(mid, 0.74), V.mul(amb, 0.75), 0.4);
        const w = [105, 195, 285, 15].map(k => Math.pow(Math.max(0, Math.cos((o.doy - k) * Math.PI / 180)), 2)); e.year = w; const pal = e.pal = e.pal || new Float32Array(60); PAL.forEach((r, i) => { for (let k = 0; k < 3; k++) pal[i * 3 + k] = r[0][k] * w[0] + r[1][k] * w[1] + r[2][k] * w[2] + r[3][k] * w[3]; }); e.flowers = o.flowers === undefined ? w[0] + w[1] * 0.4 : o.flowers; e.far = o.farGreen || 0; e.exposure = lerp(lerp(1.12, 0.86, smooth(2, 24, alt)), 2.2, night) * lerp(1, 1.1, cl * (1 - night));
        const key = Math.round(o.doy * 16) + '|' + (o.chill || 0); if (key !== e.lookKey) { e.lookKey = key; View.looks = VALE.KINDS.map(k => ({leaf: new Float32Array(VALE.looks(k, o.doy, o.chill)), bark: [...VALE.lin(VALE.SPECIES[k].bark).map(v => Math.sqrt(v * 1.12)), 0]})); }
        return e;
    };

    /* ================================================================ loose ink: smoke, birds, chalk */
    const spriteInk = max => { const vao = gl.createVertexArray(), data = new Float32Array(max * 12); gl.bindVertexArray(vao); const buf = R.buffer(data.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); R.inst(buf, 3, 6, 0); gl.bindVertexArray(null); return {n: 0, data, clear() { this.n = 0; }, add(x, y, z, size, r, g, b, a, tile, turn, stretch, glow) { if (this.n >= max) return; const k = this.n++ * 12, d = data; d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 3] = size; d[k + 4] = r; d[k + 5] = g; d[k + 6] = b; d[k + 7] = a; d[k + 8] = tile; d[k + 9] = turn || 0; d[k + 10] = stretch || 1; d[k + 11] = glow || 0; }, draw() { if (!this.n) return; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, this.n * 12); R.use('sprite'); R.bind('uSprite', R.spriteTex); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n); }}; };
    const markInk = max => {
        const s = R.sheet([3, 4, 4], max), data = new Float32Array(max * 11); let n = 0; const push = (p, u, v, dash, run, c) => { const k = n++ * 11; data[k] = p[0]; data[k + 1] = p[1]; data[k + 2] = p[2]; data[k + 3] = u; data[k + 4] = v; data[k + 5] = dash; data[k + 6] = run; data[k + 7] = c[0]; data[k + 8] = c[1]; data[k + 9] = c[2]; data[k + 10] = c[3]; };
        return {clear() { n = 0; }, get n() { return n; },
            /* a line along the ground. w in metres, o.dash in metres, o.lift */
            line(pts, w, col, o) { o = o || {}; const L = View.land, m = pts.length, lift = o.lift === undefined ? 0.14 : o.lift; if (m < 2) return; let len = 0, pa, pb; for (let i = 0; i < m; i++) { if (n > max - 8) return; const a = pts[Math.max(0, i - 1)], b = pts[Math.min(m - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2, p = pts[i], A = [p[0] + nx, 0, p[1] + nz], B = [p[0] - nx, 0, p[1] - nz]; A[1] = L.height(A[0], A[2]) + lift; B[1] = L.height(B[0], B[2]) + lift; const mid = L.height(p[0], p[1]) + lift; A[1] = Math.max(A[1], mid - w * 0.3); B[1] = Math.max(B[1], mid - w * 0.3); if (i) len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); const c = typeof col === 'function' ? col(i) : col; if (i) { push(pa[0], -1, pa[2], o.dash || 0, o.run || 0, pa[3]); push(pb[0], 1, pb[2], o.dash || 0, o.run || 0, pb[3]); push(A, -1, len, o.dash || 0, o.run || 0, c); push(A, -1, len, o.dash || 0, o.run || 0, c); push(pb[0], 1, pb[2], o.dash || 0, o.run || 0, pb[3]); push(B, 1, len, o.dash || 0, o.run || 0, c); } pa = [A, 0, len, c]; pb = [B, 0, len, c]; } },
            ring(x, z, r, w, col, o) { const p = []; const k = Math.max(14, Math.round(r * 5)); for (let i = 0; i <= k; i++) p.push([x + Math.cos(i / k * 6.2832) * r, z + Math.sin(i / k * 6.2832) * r]); this.line(p, w, col, o); },
            draw() { if (!n) return; s.set(data, n); const P = R.use('mark'); gl.disable(gl.DEPTH_TEST); P.set('uFaint', 0.26); s.draw(); gl.enable(gl.DEPTH_TEST); P.set('uFaint', 1); s.draw(); }};
    };

    /* ================================================================ a frame */
    const setFrame = (cam, e, w, h, o) => {
        o = o || {}; const f = R.frameData, put = (i, a, b, c, d) => { f[i] = a; f[i + 1] = b; f[i + 2] = c; f[i + 3] = d; }, r = o.reach || View.reach, s = o.focus || View.focus, sun = e.sun, tx = 2 * r / R.shadow.n;
        const eye = V.mad(s, sun, 900); let lv = M.look(eye, s, Math.abs(sun[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]); const c0 = M.pt(lv, [0, 0, 0]), snap = v => Math.round(v / tx) * tx - v; lv = M.mul(M.trs(snap(c0[0]), snap(c0[1]), 0), lv); const deep = Math.max(500, r * 2.4), svp = M.mul(M.ortho(-r, r, -r, r, 900 - deep, 900 + deep), lv); f.set(cam.vp, 0); f.set(svp, 16);
        put(32, ...cam.eye, View.time); put(36, ...sun, o.noShadow ? 0 : 1); put(40, ...e.sunC, tx); put(44, ...e.sky, e.snow); put(48, ...e.gnd, e.wet); put(52, ...e.fog, o.noFog ? 0 : e.dense); put(56, 0.0011, e.glow, e.night, (1 - e.cloud) * (o.noShadow ? 0 : 0.32) * (1 - e.night)); put(60, e.wind[0], e.wind[1], e.gust, 0); put(64, ...cam.right, 2 * Math.tan(cam.fov / 2) / h); put(68, ...cam.up, o.clear || (o.noPeek ? 1.1 : View.clear || 1.1)); put(72, ...cam.fwd, 0);
        const p = o.noPeek ? null : gaze; put(76, p ? p[0] : 0, p ? p[1] : 0, p ? p[2] : 0, p ? p[3] : 0); put(80, ...e.year); put(84, View.contour, View.wash, e.far, e.flowers); gl.bindBuffer(gl.UNIFORM_BUFFER, R.ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, f);
    };
    const drawSolids = (list, prog, each) => { if (!list.length) return; const P = R.use(prog); list.forEach(t => { each(P, t); gl.bindVertexArray(t.herd ? t.vao : t.solid.vao); const s = t.solid; if (t.herd) gl.drawElementsInstanced(gl.TRIANGLES, s.n, s.type, 0, t.n); else gl.drawElements(gl.TRIANGLES, s.n, s.type, 0); R.calls++; }); };
    const I4 = M.id(), WHITE = [1, 1, 1, 0], NOGLOW = [1, 1, 1, 0], aThing = (P, t) => { P.set('uModel', t.mat || I4); P.set('uTint', t.tint || WHITE); P.set('uGlow', t.glow || NOGLOW); }, aBones = (P, t) => { P.set('uModel', I4); P.set('uBones', t.bones); P.set('uTint', t.tint || WHITE); P.set('uGlow', t.glow || NOGLOW); }, aHerd = (P, t) => { P.set('uGlow', t.glow || NOGLOW); };
    const seen = (cam, t) => t.on !== false && (!t.ball || R.sees(cam, t.ball[0], t.ball[1], t.ball[2], t.ball[3]));
    const inShade = t => t.on !== false && t.shadow !== false && (!t.ball || Math.hypot(t.ball[0] - View.focus[0], t.ball[2] - View.focus[2]) < View.reach * 1.4 + t.ball[3]);
    const lamps = () => { R.bind('uShadow', R.shadow.tex); R.bind('uNoise', R.noise); R.bind('uStroke', R.stroke); R.bind('uMat', R.matTex, gl.TEXTURE_2D_ARRAY); R.bind('uLeaf', R.leafTex); if (R.hTex) { R.bind('uH', R.hTex); R.bind('uHF', R.hfTex); R.bind('uN', R.nTex); R.bind('uNF', R.nfTex); R.bind('uG1', R.g1); R.bind('uG2', R.g2); R.bind('uPlan', R.plan); R.bind('uOver', R.over); } };
    let mainSet = {n: 0, batch: []}, shadeSet = {n: 0, batch: []}, lastKey = '';
    const shadows = () => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, R.shadow.fb); gl.viewport(0, 0, R.shadow.n, R.shadow.n); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
        if (patchN) { R.use('groundD'); gl.disable(gl.CULL_FACE); gl.bindVertexArray(patch.vao); gl.drawElementsInstanced(gl.TRIANGLES, patch.n, gl.UNSIGNED_SHORT, 0, patchN); gl.enable(gl.CULL_FACE); }
        drawSolids(View.things.filter(inShade), 'thingD', aThing); drawSolids(View.herds.filter(h => h.n && inShade(h)), 'manyD', aHerd); drawSolids(View.skins.filter(inShade), 'bonesD', aBones); drawTrees(shadeSet, treeBufS, true); gl.disable(gl.POLYGON_OFFSET_FILL);
    };
    const paint = (cam, e, o) => {
        gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        drawSolids(View.skins.filter(t => seen(cam, t)), 'bones', aBones); drawSolids(View.things.filter(t => seen(cam, t)), 'thing', aThing); drawSolids(View.herds.filter(h => h.n && seen(cam, h)), 'many', aHerd); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        { const P = R.use('ground'); P.set('uPal', e.pal); gl.disable(gl.CULL_FACE); gl.bindVertexArray(patch.vao); gl.drawElementsInstanced(gl.TRIANGLES, patch.n, gl.UNSIGNED_SHORT, 0, patchN); }
        drawTrees(mainSet, treeBuf, false); gl.disable(gl.CULL_FACE);
        if (View.grass > 0 && !o.noGrass) { const P = R.use('grass'); P.set('uPal', e.pal); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.bindVertexArray(R.empty); const g = View.focus, eye = cam.eye, d = V.len(V.sub(eye, g)), up = (a, b) => clamp((d - a) / (b - a), 0, 1), g1 = 1 - up(34, 41), g2 = Math.min(up(34, 41), 1 - up(84, 98)), g3 = Math.min(up(84, 98), 1 - up(140, 172)); [[0.5, 128, g1, 0], [1.35, 128, g1, 1], [0.8, 128, g2, 0], [1.9, 112, g2, 1], [1.7, 128, g3, 0]].forEach(([s, n, grow, i], q) => { if (grow <= 0.01) return; P.set('uGrow', grow); n = Math.round(n * Math.sqrt(View.grass) / 2) * 2; const t = Math.min(0.9, 9 / Math.max(9, d)) * (i ? 0.4 : 0.8), k = q < 2 ? t : 0.25, x = lerp(g[0], eye[0], k) + cam.fwd[0] * s * n * 0.2, z = lerp(g[2], eye[2], k) + cam.fwd[2] * s * n * 0.2; P.set('uGrid', [x - s * n / 2, z - s * n / 2, s, n]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n * n); }); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }
        { const P = R.use('sky'); P.set('uInv', cam.inv); P.set('uSky', new Float32Array([...e.top, e.cloud, ...e.mid, 1 - e.cloud, ...e.low, e.stars, ...e.cloudLight, 1 - e.cloud, ...e.cloudShade, e.moon, ...V.norm([-0.52, 0.42, 0.62]), 0])); gl.bindVertexArray(R.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        { const P = R.use('water'); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); View.waters.forEach(w => { if (w.flow[0] < 0.03 || w.on === false) return; P.set('uFlow', w.flow); w.sheet.draw(w.mode); }); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
        if (!o.plain) { gl.enable(gl.CULL_FACE); const g = View.ghosts.filter(t => t.on !== false); drawSolids(g.filter(t => !t.herd), 'ghost', (P, t) => { aThing(P, t); P.set('uGhost', t.chalk || [0.95, 0.92, 0.84, 0.8]); }); drawSolids(g.filter(t => t.herd && t.n), 'ghosts', (P, t) => P.set('uGhost', t.chalk || [0.95, 0.92, 0.84, 0.8])); gl.disable(gl.CULL_FACE); View.marks.draw(); }
        View.sprites.draw(); gl.depthMask(true); gl.disable(gl.BLEND);
    };
    const prepare = (cam, force, whole) => {
        const key = [...cam.eye, ...cam.fwd, cam.fov, cam.asp, View.moved, View.reach, View.lod].map(v => +v.toFixed(3)).join() + View.env.sun.map(v => Math.round(v * 40)); if (key === lastKey && !force) return; lastKey = key; cut(cam); treeBuf = treeBuf || R.buffer(ink.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); treeBufS = treeBufS || R.buffer(ink.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
        const put = (b, s) => { if (s.n) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ink, 0, s.n * 12); } }; mainSet = gather(cam, false, null, 0, whole); put(treeBuf, mainSet); shadeSet = gather(cam, true, View.focus, View.reach, whole); put(treeBufS, shadeSet); View.count = mainSet.n;
    };
    View.render = (cam, to, w, h, o) => { o = o || {}; const e = View.env; prepare(cam, o.force, o.noPeek); View.herds.forEach(t => t.send()); View.ghosts.forEach(t => t.send && t.send()); lamps(); setFrame(cam, e, w, h, o); shadows(); lamps(); gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb); gl.viewport(0, 0, w, h); gl.clearColor(...e.fog, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); paint(cam, e, o); to.resolve(); };
    View.frame = dt => {
        if (R.isLost() || !View.land || !View.cam) return; R.resize(); R.calls = 0; View.time += dt; const cam = View.cam; const dark = (View.post.wipe || 0) > 0.97; View.groves.forEach(g => g.ease(dt, dark)); blend(dt); stepAside(dt); settle(dt); View.render(cam, R.target(), R.w, R.h); const p = Object.assign({exposure: View.env.exposure * (View.lift || 1), vignette: 0.2, daub: [0.75, 1.55], careful: [0.5, 0.55]}, View.post);
        if (View.sketching) R.sketch(R.target(), View.sketching.k, null, R.w, R.h); else R.finish(R.target(), p, null, R.w, R.h, View.time);
    };

    /* ================================================================ smaller pictures */
    const temps = {}; const temp = (w, h) => { const k = w + 'x' + h; if (!temps[k]) { const t = R.easel(w, h, 4), out = R.flat(w, h, false); out.temp = {half: R.flat(w, h, true), blooms: []}; temps[k] = {t, out}; } return temps[k]; };
    /* the whole valley from somewhere, as he'd draw it. k: how finished */
    View.drawing = (o, w, h, k) => { const {t, out} = temp(w, h), cam = R.camera(Object.assign({aspect: w / h}, o)), keep = {cam: View.cam, focus: View.focus, reach: View.reach, contour: View.contour, wash: View.wash}; View.cam = cam; View.focus = o.at; View.reach = 260; View.contour = 0; View.wash = 0; View.render(cam, t, w, h, {plain: true, noPeek: true, force: true}); R.sketch(t, k === undefined ? 1 : k, out, w, h); const c = R.read(out, w, h); Object.assign(View, keep); lastKey = ''; return c; };
    View.photo = (o, w, h) => { const {t, out} = temp(w, h), cam = R.camera(Object.assign({aspect: w / h}, o)), keep = {cam: View.cam, focus: View.focus, reach: View.reach}; View.cam = cam; View.focus = o.at; View.reach = o.reach || View.reach; View.render(cam, t, w, h, {plain: true, noPeek: true, force: true, clear: o.clear}); R.finish(t, Object.assign({exposure: View.env.exposure, vignette: 0.3, daub: [0.7, 1.5]}, o.post), out, w, h, 1); const c = R.read(out, w, h); Object.assign(View, keep); lastKey = ''; return c; };
    /* one object on nothing, for icons. list: [{solid, mat, tint, bones}] */
    const STUDIO = {sun: V.norm([-0.55, 0.75, 0.55]), sunC: [1.5, 1.28, 0.98], sky: [0.4, 0.42, 0.47], gnd: [0.27, 0.23, 0.18], fog: [0, 0, 0], dense: 0, glow: 0, night: 0, cloud: 0, snow: 0, wet: 0, wind: [0, 0], gust: 0, year: [0, 1, 0, 0], far: 0, flowers: 0};
    View.snap = (list, o) => {
        const w = o.w, h = o.h || o.w, {t, out} = temp(w * 2, h * 2), cam = R.camera({eye: o.eye, at: o.at, fov: o.fov || 0.42, aspect: w / h, near: 0.05, far: 100}), env = Object.assign({}, STUDIO, o.env); lamps(); const keep = View.focus; View.focus = o.at; setFrame(cam, env, h * 2, h * 2, {noShadow: true, noFog: true, noPeek: true, focus: o.at, reach: 4}); View.focus = keep;
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, w * 2, h * 2); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
        drawSolids(list.filter(q => q.bones), 'bones', aBones); drawSolids(list.filter(q => q.solid && !q.bones), 'thing', aThing); list.filter(q => q.leaf).forEach(q => { const P = R.use('leaf'); gl.disable(gl.CULL_FACE); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); P.set('uLf', q.leaf); const b = R.buffer(new Float32Array(q.inst), gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); gl.bindVertexArray(q.cards.vao); R.inst(b, 3, 6, 0); gl.drawElementsInstanced(gl.TRIANGLES, q.cards.n, q.cards.type, 0, 1); gl.deleteBuffer(b); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }); list.filter(q => q.stem).forEach(q => { const P = R.use('wood'); P.set('uTint', q.tint || WHITE); const b = R.buffer(new Float32Array(q.inst), gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); gl.bindVertexArray(q.stem.vao); R.inst(b, 3, 6, 0); gl.drawElementsInstanced(gl.TRIANGLES, q.stem.n, q.stem.type, 0, 1); gl.deleteBuffer(b); });
        t.resolve(); gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); gl.viewport(0, 0, w * 2, h * 2); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(R.empty); R.use('copy'); R.bind('uT', t.tex); gl.drawArrays(gl.TRIANGLES, 0, 3); const c = R.read(out, w * 2, h * 2, true), g = c.getContext('2d'), im = g.getImageData(0, 0, w * 2, h * 2), d = im.data; void g;
        for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; if (!a) continue; for (let k = 0; k < 3; k++) { let v = d[i + k] / 255 / a; v = (v * (2.2 * v + 0.1)) / (v * (2.05 * v + 0.62) + 0.115); d[i + k] = clamp(Math.pow(Math.max(0, v), 0.4545) * 255 * 1.02, 0, 255); } } g.putImageData(im, 0, 0); const s = document.createElement('canvas'); s.width = w; s.height = h; const q = s.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, w, h); return s;
    };
    View.treeSnap = (kind, form, v, height, o) => { const sp = VALE.SPECIES[kind], m = treeMesh(form || sp.form, v || 0, 0), inst = [0, 0, 0, 0.6, height, sp.up !== undefined && form !== 'young' ? sp.wide * height / m.wide : height, 0.4, 1, 0, 0, 0, WHOLE]; return View.snap([{leaf: new Float32Array(VALE.looks(kind, o.doy === undefined ? 190 : o.doy)), cards: m.leaf, inst}, m.wood ? {stem: m.wood, tint: [...VALE.lin(sp.bark).map(q => Math.sqrt(q * 1.3)), 0], inst} : null].filter(Boolean), o); };
    View.treeMesh = treeMesh;
    let soil = null, over = 1, beat = 0, rows = []; const lay = () => { R.tex({w: GN, h: GN, data: soil.now[0]}, {into: R.g1}); R.tex({w: GN, h: GN, data: soil.now[1]}, {into: R.g2}); };
    /* a new coat for the ground. It goes on by degrees, unless nobody's looking */
    View.fields = (a, b, now) => { if (!soil) { const two = () => [new Uint8Array(GN * GN * 4), new Uint8Array(GN * GN * 4)]; soil = {now: two(), was: two(), to: two()}; now = true; } soil.to[0].set(a); soil.to[1].set(b); if (now) { soil.now[0].set(a); soil.now[1].set(b); over = 1; lay(); } else { soil.was[0].set(soil.now[0]); soil.was[1].set(soil.now[1]); over = 0; beat = 0; /* most of the valley isn't changing at any one time */ rows = [0, 1].map(q => { const w = soil.was[q], t = soil.to[q], W = GN * 4, l = []; for (let r = 0; r < GN; r++) for (let i = r * W, e = i + W; i < e; i++) if (w[i] !== t[i]) { l.push(r); break; } return l; }); if (!rows[0].length && !rows[1].length) over = 1; } };
    const blend = dt => { if (over >= 1) return; over = (View.post.wipe || 0) > 0.97 ? 1 : Math.min(1, over + dt / 0.9); beat += dt; if (over < 1 && beat < 0.075) return; beat = 0; const k = Math.round(over * 256); for (let q = 0; q < 2; q++) { const n = soil.now[q], w = soil.was[q], t = soil.to[q]; if (over >= 1) n.set(t); else for (const r of rows[q]) for (let i = r * GN * 4, e = i + GN * 4; i < e; i++) n[i] = w[i] + ((t[i] - w[i]) * k >> 8); } lay(); };
    View.setWash = d => R.tex({w: GN, h: GN, data: d}, {into: R.over});
    /* the quality of the picture, traded against time */
    View.quality = q => { R.cap = [0.85e6, 1.6e6, 2.8e6, 5e6][q]; R.msaa = q ? 4 : 2; R.shadows(q ? 2048 : 1024); View.grass = [0.4, 0.75, 1, 1.35][q]; View.lod = [0.62, 0.85, 1, 1.35][q]; R.daub = q > 0; R.resize(true); lastKey = ''; };
})();
