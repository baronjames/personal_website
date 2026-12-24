/* Draws the race at C64-ish resolution, then scales it up by whole pixels.
 * Everything uses the sixteen colours in R.PAL. Sprites are small pixel buffers, rotated to 64 headings on demand. */
(function () {
    'use strict';
    const C = R.C, PAL = R.PAL, S = R.S, clamp = R.clamp, TAU = Math.PI * 2;
    const RGBA = PAL.map(h => (255 << 24 | parseInt(h.slice(5, 7), 16) << 16 | parseInt(h.slice(3, 5), 16) << 8 | parseInt(h.slice(1, 3), 16)) >>> 0);
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
    const DARK = [0, 15, 9, 14, 6, 11, 0, 8, 9, 0, 2, 0, 11, 5, 6, 12], LIGHT = [11, 1, 10, 1, 10, 13, 14, 1, 10, 8, 1, 12, 15, 1, 3, 1];

    /* ================================================================ sprites */
    const buf = (w, h) => {
        const d = new Int8Array(w * h).fill(-1), b = {w, h, d};
        b.p = (x, y, c) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < w && y < h) d[y * w + x] = c; return b; };
        b.r = (x, y, rw, rh, c) => { for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) b.p(x + i, y + j, c); return b; };
        b.o = (cx, cy, rx, ry, c) => { for (let j = Math.floor(-ry); j <= ry; j++) for (let i = Math.floor(-rx); i <= rx; i++) if (i * i / (rx * rx) + j * j / (ry * ry) <= 1) b.p(cx + i, cy + j, c); return b; };
        return b;
    };
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const HEADINGS = 64;
    /* One heading of a sprite: each output pixel takes the commonest colour under it, so edges stay hard. */
    function turn(b, k, shadow) {
        const key = shadow ? 's' : 'f';
        b[key] = b[key] || [];
        if (b[key][k]) return b[key][k];
        const D = Math.ceil(Math.hypot(b.w, b.h)) + 2, cv = canvas(D, D), g = cv.getContext('2d'), im = g.createImageData(D, D), out = new Uint32Array(im.data.buffer);
        const a = k / HEADINGS * TAU, c = Math.cos(a), s = Math.sin(a), h = D / 2, q = [-0.3, 0.3];
        for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) {
            let best = -1, n = 0;
            const seen = [];
            for (const oy of q) for (const ox of q) {
                const dx = x + 0.5 + ox - h, dy = y + 0.5 + oy - h, u = Math.floor(dx * c + dy * s + b.w / 2), v = Math.floor(-dx * s + dy * c + b.h / 2);
                const col = u >= 0 && v >= 0 && u < b.w && v < b.h ? b.d[v * b.w + u] : -1;
                seen.push(col);
            }
            seen.forEach(z => { const m = seen.filter(t => t === z).length; if (m > n || m === n && z > best) { n = m; best = z; } });
            if (best >= 0) out[y * D + x] = shadow ? 0x66000000 : RGBA[best];
        }
        g.putImageData(im, 0, 0);
        return b[key][k] = cv;
    }
    const head = a => (Math.round(a / TAU * HEADINGS) % HEADINGS + HEADINGS) % HEADINGS;
    R.flat = b => turn(b, 0);

    const wheels = (b, xs, w) => xs.forEach(x => b.r(x, 0, 4, 2, 0).r(x, w - 2, 4, 2, 0));
    const SHAPES = {
        cabover(b, col) { b.r(1, 4, 13, 6, C.dark); wheels(b, [2, 7], 14); b.r(4, 5, 5, 4, C.grey).r(13, 1, 11, 12, col).r(14, 3, 6, 8, LIGHT[col]).r(21, 2, 2, 10, C.cyan).r(24, 1, 1, 12, C.light).p(12, 2, C.light).p(12, 11, C.light).p(24, 2, C.yellow).p(24, 11, C.yellow).p(21, 0, 0).p(21, 13, 0).p(1, 4, C.red).p(1, 9, C.red); },
        bonnet(b, col) { b.r(1, 4, 11, 6, C.dark); wheels(b, [1, 6], 14); b.r(3, 5, 5, 4, C.grey).r(10, 1, 8, 12, col).r(11, 3, 4, 8, LIGHT[col]).r(16, 2, 2, 10, C.cyan).r(18, 3, 6, 8, col).r(18, 6, 6, 2, LIGHT[col]).r(18, 1, 4, 2, 0).r(18, 11, 4, 2, 0).r(24, 3, 1, 8, C.light).p(23, 3, C.yellow).p(23, 10, C.yellow).p(9, 2, C.light).p(9, 11, C.light).p(1, 4, C.red).p(1, 9, C.red); },
        pod(b, col) { b.r(1, 2, 23, 10, col).r(3, 1, 18, 12, col).r(2, 6, 20, 2, C.lime).r(22, 4, 3, 6, 0).r(23, 6, 1, 2, C.lime).r(4, 3, 14, 2, C.white); },
        bin(b) { b.r(2, 1, 18, 12, C.green).r(3, 2, 15, 10, DARK[C.green]).r(4, 2, 14, 10, C.green).r(19, 1, 5, 12, C.yellow).r(20, 2, 3, 10, C.orange).r(2, 0, 4, 1, 0).r(2, 13, 4, 1, 0).o(11, 7, 5, 3, C.white).r(15, 6, 3, 2, 0).p(18, 7, 0).p(19, 8, 0).p(6, 6, 0).p(6, 8, 0); },
        trolley(b) { b.r(0, 1, 14, 9, C.light); for (let x = 2; x < 13; x += 3) b.r(x, 2, 2, 7, C.dark); b.r(0, 5, 14, 1, C.light).r(13, 0, 2, 11, C.light).r(0, 1, 2, 9, C.red).p(3, 0, 0).p(3, 10, 0).p(12, 0, 0).p(12, 10, 0); },
        icecream(b, col) { b.r(0, 1, 24, 13, C.white).r(0, 1, 24, 3, col).r(0, 11, 24, 3, col).r(19, 3, 3, 9, C.cyan).r(23, 2, 1, 11, C.light).o(9, 7, 5, 4, C.yellow).o(8, 7, 3, 3, C.white).p(8, 7, C.red).r(3, 0, 4, 1, 0).r(3, 14, 4, 1, 0).r(18, 0, 4, 1, 0).r(18, 14, 4, 1, 0); },
        sweeper(b, col) { b.r(2, 2, 19, 11, col).r(3, 4, 9, 7, C.light).r(15, 3, 4, 9, C.cyan).o(21, 3, 3, 3, C.dark).o(21, 11, 3, 3, C.dark).p(21, 3, C.orange).p(21, 11, C.orange).r(4, 1, 4, 1, 0).r(4, 13, 4, 1, 0).p(13, 7, C.orange).p(12, 7, C.orange); },
        header(b, col) { b.r(1, 6, 17, 12, col).r(3, 8, 8, 8, C.yellow).r(12, 8, 4, 8, C.cyan).r(2, 3, 6, 3, 0).r(2, 18, 6, 3, 0).r(12, 3, 5, 3, 0).r(12, 18, 5, 3, 0).r(19, 0, 5, 24, C.red); for (let y = 0; y < 24; y += 2) b.p(24, y, C.light).p(21, y, C.yellow); },
        prawn(b, col) { b.o(17, 8, 9, 6, col).o(9, 7, 7, 5, col).o(4, 9, 3, 3, C.orange); [6, 10, 14, 18].forEach(x => b.r(x, 3, 1, 11, C.orange)); b.r(0, 10, 3, 2, C.orange).r(1, 12, 3, 2, C.orange).r(25, 4, 2, 2, 0).r(25, 10, 2, 2, 0).r(26, 7, 5, 1, C.orange).p(28, 3, C.orange).p(29, 2, C.orange).p(30, 1, C.orange).p(28, 12, C.orange).p(29, 13, C.orange).p(30, 14, C.orange).r(8, 1, 4, 1, 0).r(8, 14, 4, 1, 0).r(18, 1, 4, 1, 0).r(18, 14, 4, 1, 0); },
        house(b) { b.r(1, 1, 28, 23, C.white).r(0, 2, 30, 10, C.red).r(0, 13, 30, 10, DARK[C.red]).r(0, 12, 30, 1, C.pink).r(22, 5, 4, 4, C.light).r(23, 6, 2, 2, 0).r(29, 8, 6, 9, C.orange).r(30, 9, 4, 7, C.brown).p(34, 8, C.yellow).p(34, 16, C.yellow).r(4, 16, 5, 4, C.sky).r(3, 0, 5, 1, 0).r(3, 24, 5, 1, 0).r(20, 0, 5, 1, 0).r(20, 24, 5, 1, 0); },
        rocket(b, col) { b.r(1, 2, 23, 10, col).r(12, 2, 3, 10, DARK[col]).r(17, 3, 2, 8, 0).r(24, 3, 1, 8, C.light).p(24, 3, C.yellow).p(24, 10, C.yellow).r(0, 5, 12, 4, C.white).r(12, 6, 3, 2, C.red).r(0, 3, 3, 8, C.red).r(3, 5, 1, 4, C.red).r(3, 1, 4, 1, 0).r(3, 12, 4, 1, 0).r(18, 1, 4, 1, 0).r(18, 12, 4, 1, 0); },
        forklift(b, col) { b.r(0, 1, 9, 9, col).r(1, 3, 5, 5, C.dark).r(2, 4, 3, 3, LIGHT[col]).r(9, 1, 1, 9, C.dark).r(1, 0, 3, 1, 0).r(1, 10, 3, 1, 0).r(6, 0, 3, 1, 0).r(6, 10, 3, 1, 0); }
    };
    const SIZE = {trolley: [15, 11], icecream: [24, 15], sweeper: [25, 15], header: [25, 24], prawn: [31, 16], house: [35, 25], forklift: [10, 11]};
    const cache = {};
    R.truckSprite = function (shape, col, extra) {
        const key = shape + col + (extra || '');
        if (cache[key]) return cache[key];
        const z = SIZE[shape] || [25, 14], b = buf(z[0], z[1]);
        SHAPES[shape](b, col);
        if (extra === 'wide') { const n = buf(27, 18); SHAPES.cabover(b, col); b.d.forEach((v, i) => { if (v >= 0) n.p(i % 25, (i / 25 | 0) + 2, v); }); n.r(13, 1, 10, 2, C.orange).r(13, 15, 10, 2, C.orange).r(25, 4, 1, 10, C.yellow); return cache[key] = n; }
        if (extra === 'mattress') b.r(z[0] > 20 ? 13 : 2, 3, 8, Math.max(5, z[1] - 6), C.white).r(z[0] > 20 ? 15 : 4, 3, 1, Math.max(5, z[1] - 6), C.sky).r(z[0] > 20 ? 18 : 7, 3, 1, Math.max(5, z[1] - 6), C.sky);
        return cache[key] = b;
    };
    /* A trailer: a tray with pallets on it. `whole` of `cells` pallets are still in one piece. */
    R.trailerSprite = function (len, f, col, from, broken, id) {
        const key = 't' + len + (f ? f.id : 'x') + col + from + '/' + broken + (id || '');
        if (cache[key]) return cache[key];
        const L = Math.round(len + 5), b = buf(L, 13);
        b.r(0, 2, L, 9, C.dark).r(2, 0, 4, 2, 0).r(2, 11, 4, 2, 0).r(7, 0, 4, 2, 0).r(7, 11, 4, 2, 0).r(L - 1, 3, 1, 7, C.light).p(0, 2, C.red).p(0, 10, C.red);
        if (f && f.id === 'milk') { b.r(1, 2, L - 3, 9, C.light).r(1, 4, L - 3, 2, C.white).r(1, 9, L - 3, 2, C.grey); for (let i = 0; i < broken; i++) b.r(3 + i * 5 % (L - 6), 3 + i % 2 * 4, 3, 3, C.white); for (let x = 7; x < L - 4; x += 8) b.r(x, 2, 1, 9, C.grey); }
        else if (f) {
            const n = Math.floor((L - 3) / 4);
            for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
                const k = i * 2 + j, x = 1 + i * 4, y = 2 + j * 5, c = f.col === C.dark ? 0 : f.col;
                if ((k * 7 + from) % (n * 2) < broken) { b.p(x + 1, y + 1, c).p(x + 2, y + 3, LIGHT[c]); continue; }
                b.r(x, y, 3, 4, c).p(x, y, LIGHT[c]).p(x + 1, y, LIGHT[c]);
                if (f.id === 'cattle') b.r(x + 1, y + 1, 2, 2, C.white).p(x + 2, y + 2, 0);
                if (f.id === 'bees') b.r(x, y + 2, 3, 1, 0);
                if (f.id === 'pianos') b.r(x, y + 3, 3, 1, C.white);
                if (f.id === 'cake') b.p(x + 1, y + 1, C.white).p(x + 1, y + 2, C.red);
                if (f.id === 'art') b.p(x + 1, y + 1, C.purple).p(x + 2, y + 2, C.red).p(x, y + 3, C.blue);
            }
        } else { b.r(1, 1, L - 2, 11, col).r(1, 3, L - 2, 2, LIGHT[col]).r(1, 9, L - 2, 1, DARK[col]); for (let x = 6; x < L - 3; x += 7) b.r(x, 1, 1, 11, DARK[col]); }
        return cache[key] = b;
    };
    const vanSprite = (v, gold) => {
        const k = 'van' + Math.floor(v * 5) + gold;
        if (cache[k]) return cache[k];
        const b = buf(42, 13), s = gold ? C.yellow : C.white, t = gold ? C.orange : [C.sky, C.orange, C.green, C.red, C.brown][Math.floor(v * 5)], car = [C.red, C.light, C.sky, C.green, C.white][Math.floor(v * 97) % 5];
        b.r(0, 1, 23, 11, s).r(0, 8, 23, 2, t).r(9, 3, 5, 3, C.light).r(10, 4, 3, 1, C.dark).r(3, 3, 3, 4, C.cyan).r(17, 3, 3, 4, C.cyan).r(8, 0, 5, 1, 0).r(8, 12, 5, 1, 0).r(23, 6, 4, 1, C.dark);
        b.r(27, 2, 14, 9, car).r(31, 3, 2, 7, C.cyan).r(36, 3, 2, 7, C.cyan).r(28, 1, 3, 1, 0).r(28, 11, 3, 1, 0).r(37, 1, 3, 1, 0).r(37, 11, 3, 1, 0).p(41, 3, C.yellow).p(41, 9, C.yellow);
        return cache[k] = b;
    };
    const carSprite = v => { const n = Math.floor(v * 6), k = 'car' + n; if (cache[k]) return cache[k]; const c = [C.red, C.white, C.sky, C.light, C.green, C.purple][n], b = buf(18, 10); b.r(0, 1, 18, 8, c).r(4, 2, 2, 6, C.cyan).r(11, 2, 2, 6, C.cyan).r(6, 2, 5, 6, LIGHT[c]).r(2, 0, 3, 1, 0).r(2, 9, 3, 1, 0).r(13, 0, 3, 1, 0).r(13, 9, 3, 1, 0).p(17, 2, C.yellow).p(17, 7, C.yellow).p(0, 2, C.red).p(0, 7, C.red); return cache[k] = b; };

    const LET = {k: 0, w: 1, r: 2, c: 3, p: 4, g: 5, b: 6, y: 7, o: 8, n: 9, i: 10, d: 11, m: 12, l: 13, s: 14, h: 15};
    const art = rows => { const b = buf(rows[0].length, rows.length); rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (LET[r[x]] !== undefined) b.p(x, y, LET[r[x]]); }); return b; };
    const ART = R.ART = {
        roo: art(['..........o.', '.........oo.', '........oooo', '........oow.', '......ooo...', '....ooooo...', '...ooooow...', '..oooooo.o..', '..ooooo.....', 'oo.ooo......', '.ooo.oo.....', '....ooo.....']),
        roo2: art(['..........o.', '.........oo.', '........oooo', '........oow.', '......ooo...', '....ooooo...', 'o..ooooow...', '.ooooooo.o..', '..oooo......', '..oo........', '.oo.........', 'oo..........']),
        emu: art(['.......kk..', '.......kko.', '........m..', '........m..', '...nnnnm...', '..nnonnnm..', '..nnnonn...', '...nnnn....', '....k.k....', '....k..k...', '...kk..kk..']),
        emu2: art(['........kk.', '........kko', '.........m.', '........m..', '...nnnnm...', '..nnonnnm..', '..nnnonn...', '...nnnn....', '....kk.....', '...k..k....', '..kk...kk..']),
        sheep: art(['..wwwww...', '.whwwwwwkk', '.wwwhwwwkk', '.wwwwwhw..', '..wwwww...', '..k...k...']),
        sheep2: art(['..wwwww...', '.whwwwwwkk', '.wwwhwwwkk', '.wwwwwhw..', '..wwwww...', '...k.k....']),
        camel: art(['.....o.....oo', '....ooo...ooo', '...ooooo..o..', '..oooooooooo.', '..oooooooo...', '..oo....oo...', '..n.n..n.n...', '..n.n..n.n...', '..n.n..n.n...']),
        camel2: art(['.....o.....oo', '....ooo...ooo', '...ooooo..o..', '..oooooooooo.', '..oooooooo...', '..oo....oo...', '...nn...nn...', '..n..n.n..n..', '..n..n.n..n..']),
        croc: art(['...g.g.gg.g.......', '..ggggggggggggyg..', 'gggggggggggggggggg', '...gggggggggggwwww', '...g..g...g..g....']),
        croc2: art(['...g.g.gg.g...ggg.', '..gggggggggggygg..', 'gggggggggggggww...', '...ggggggggggggggg', '....g..g...g..g...']),
        devil: art(['.........k.', '..kkkkkkkkk', '.kkkkwkkkrk', 'k.kkkwkkk..', '..k.k..k.k.']),
        devil2: art(['.........k.', '..kkkkkkkkk', '.kkkkwkkkrk', 'k.kkkwkkk..', '...k..k.k..']),
        coffee: art(['..www...', '.wwwww..', 'wwwwwww.', 'nnnnnnn.', 'nwwwwwn.', 'nwnnnwn.', 'nwwwwwn.', 'nnnnnnn.', 'nnnnnnn.', 'ooooooo.']),
        tools: art(['...mmm...', '..m...m..', 'rrrrrrrrr', 'riiiiiiir', 'rrrryrrrr', 'rrrryrrrr', 'rrrrrrrrr']),
        cash: art(['ooooooooo', 'oyyyyyyyo', 'ooooooooo', 'onnnnnnno', 'onoonoono', 'onnnnnnno', 'ooooooooo']),
        cone: art(['..o..', '..o..', '.www.', '.ooo.', 'ooooo']),
        carton: art(['ooooooooo', 'oiiiiiiio', 'ooowwwooo', 'ooowwwooo', 'ooooooooo', 'nnnnnnnnn', 'nnnnnnnnn']),
        parcel: art(['ooooooo', 'ooowooo', 'ooowooo', 'wwwwwww', 'ooowooo', 'nnnwnnn'])
    };

    /* ================================================================ painting the world */
    const GROUND = {
        industrial: [C.dark, C.green, C.green, C.lime], paddock: [C.brown, C.orange, C.yellow, C.yellow], coast: [C.dark, C.green, C.green, C.lime], opal: [C.orange, C.pink, C.pink, C.light],
        nullarbor: [C.brown, C.orange, C.orange, C.pink], centre: [C.brown, C.red, C.orange, C.pink], topend: [C.brown, C.dark, C.green, C.green], city: [C.dark, C.grey, C.grey, C.light],
        snow: [C.sky, C.light, C.white, C.white], holiday: [C.green, C.green, C.lime, C.lime], suburb: [C.green, C.green, C.green, C.lime], warehouse: [C.grey, C.light, C.light, C.light]
    };
    function paint(W) {
        const t = W.t, w = W.w, h = W.h, out = new Uint8Array(w * h), g = GROUND[t.env], N = R.noise, P = W.path;
        // low-frequency noise on a coarse grid; dithering hides the blocks
        const cw = (w >> 2) + 1, nA = new Float32Array(cw * ((h >> 2) + 1));
        for (let y = 0, i = 0; y <= h >> 2; y++) for (let x = 0; x < cw; x++) nA[i++] = N(x / 13, y / 13) * 0.65 + N(x / 4 + 50, y / 4) * 0.35;
        const mixed = (ramp, v, x, y) => { v = clamp(v, 0, ramp.length - 1.001); const b = v | 0; return v - b > BAYER[(y & 3) << 2 | x & 3] ? ramp[b + 1] : ramp[b]; };
        const wet = [C.sky, C.sky, C.cyan], sea = [C.blue, C.blue, C.sky, C.cyan], mud = [0, C.brown, C.brown, C.orange], sand = [C.orange, C.pink, C.yellow, C.yellow], ice = [C.sky, C.cyan, C.cyan, C.white];
        const dirt = t.env === 'paddock' ? [C.dark, C.brown, C.brown, C.orange] : t.env === 'opal' ? [C.brown, C.orange, C.orange, C.red] : [C.brown, C.brown, C.orange, C.pink];
        const kerb = P ? P.rad.map((r, i) => { let m = r; for (let j = -10; j <= 10; j += 5) m = Math.min(m, P.rad[(i + j + P.N) % P.N]); return m; }) : null;
        for (let y = 0, m = 0; y < h; y++) for (let x = 0; x < w; x++, m++) {
            const s = W.surf[m], d = W.dist[m], n = nA[(y >> 2) * cw + (x >> 2)], r = R.hash2(x, y);
            let c;
            if (s === S.tarmac) c = r < 0.05 ? C.grey : r > 0.965 ? 0 : C.dark;
            else if (s === S.dirt) c = mixed(dirt, 0.7 + n * 1.7 - (Math.abs(d - t.hw * 0.36) < 5 ? 0.75 : 0), x, y);
            else if (s === S.gravel && d <= t.hw) c = mixed([C.dark, C.grey, C.light, C.light], 0.5 + n * 1.3 + (r - 0.5) * 0.9, x, y);
            else if (s === S.ice) c = mixed(ice, 0.5 + n * 1.9 + (N((x + y) / 26, (x - y) / 3) > 0.78 ? 1 : 0), x, y);
            else if (s === S.water) c = mixed(wet, n * 1.9, x, y);
            else if (s === S.mud) c = mixed(mud, 0.3 + n * 2, x, y);
            else if (s === S.sand) c = mixed(sand, 0.5 + n * 1.6, x, y);
            else if (s === S.deep) c = (y + (Math.sin(x / 9 + n * 8) * 2 | 0)) % 13 === 0 && r > 0.25 ? C.sky : mixed(sea, n * 1.4 - 0.1, x, y);
            else if (s === S.floor) c = (x % 96 === 0 || y % 96 === 0) ? C.grey : mixed(g, 0.8 + n * 0.9, x, y);
            else c = t.env === 'city' ? (x % 24 === 0 || y % 24 === 0 ? C.dark : mixed(g, 0.5 + n * 1.2, x, y)) : mixed(g, n * 2.7 + (t.env === 'suburb' ? (x / 40 + y / 40 | 0) % 2 * 0.5 : 0), x, y);
            // edges and lines
            if (P) {
                const i = W.idx[m];
                if (t.road === 'tarmac' && s === S.tarmac) {
                    if (d > t.hw - 5 && kerb[i] < 175) c = (i >> 2) % 4 < 2 ? C.red : C.white;
                    else if (d >= t.hw - 4 && d <= t.hw - 3) c = C.light;
                    else if (d <= 1 && i % 18 < 9) c = t.env === 'city' ? C.yellow : C.white;
                } else if (t.road === 'tarmac' && d > t.hw && d < t.hw + 7 && s !== S.deep && s === S[t.off]) c = r < 0.5 ? C.grey : r < 0.75 ? C.light : c;
                else if (t.road === 'floor' && d >= t.hw - 1 && d <= t.hw + 3) c = (i >> 1) % 4 < 2 ? C.yellow : 0;
                else if (t.road !== 'tarmac' && t.road !== 'floor' && d > t.hw && d < t.hw + 4 && r < 0.4 && s !== S.deep) c = DARK[c];
                if (W.rail[i] && t.road !== 'floor' && d > t.hw && d < t.hw + 5) c = d < t.hw + 2 ? C.dark : i % 8 < 2 ? C.dark : C.light;
            } else if (s === S.tarmac && d >= t.hw - 2) c = C.light;
            else if (s === S.tarmac && d <= 0 && (W.idx[m] ? y : x) % 20 < 10) c = C.white;
            out[m] = c;
        }
        const px = (x, y, c) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < w && y < h) out[y * w + x] = c; };
        const get = (x, y) => x >= 0 && y >= 0 && x < w && y < h ? out[(y | 0) * w + (x | 0)] : 0;
        const box = (x, y, a, b, c) => { for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) px(x + i, y + j, c); };
        const dim = (x, y, a, b) => { for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) px(x + i, y + j, DARK[get(x + i, y + j)]); };
        const blob = (x, y, r, f) => { for (let j = -r | 0; j <= r; j++) for (let i = -r | 0; i <= r; i++) { const d = Math.hypot(i, j); if (d <= r) f(x + i, y + j, i, j, d / r); } };
        const shadeBlob = (x, y, r) => blob(x + r * 0.35, y + r * 0.45, r, (a, b) => px(a, b, DARK[get(a, b)]));
        const ball = (x, y, r, ramp) => blob(x, y, r, (a, b, i, j, d) => px(a, b, mixed(ramp, 1.5 - (i + j) / r * 0.9 - d * 0.35 + R.hash2(a, b) * 0.9 - 0.3, a | 0, b | 0)));

        // the start line, and the grid behind it
        if (P && t.id !== 'caravan') {
            const s = P.start;
            for (let k = -6; k < 6; k++) for (let o = -t.hw + 4; o < t.hw - 4; o++) { const i = (s + (k >> 2) + P.N) % P.N, q = k % 4; px(P.x[i] + P.nx[i] * o + Math.cos(P.ang[i]) * q, P.y[i] + P.ny[i] * o + Math.sin(P.ang[i]) * q, (Math.floor(o / 6) + Math.floor(k / 6) & 1) ? 0 : C.white); }
        }
        if (t.grid) { const q = [W.xs[2], W.ys[2]]; for (let j = -30; j < 30; j++) for (let i = -30; i < 30; i++) if (Math.max(Math.abs(i), Math.abs(j)) > 27) px(q[0] + i, q[1] + j, (i + j >> 2) & 1 ? C.yellow : 0); }

        const KINDS = {
            tuft: o => { const c = t.env === 'paddock' ? C.orange : C.lime; px(o.x, o.y, c); px(o.x + 2, o.y, c); px(o.x + 1, o.y - 1, c); },
            spinifex: o => { const c = o.v < 0.5 ? C.green : C.yellow; blob(o.x, o.y, 2 + o.v * 2, (a, b, i, j) => { if ((i + j) & 1) px(a, b, c); }); },
            drift: o => { box(o.x, o.y, 6, 1, C.light); box(o.x + 1, o.y + 1, 7, 1, C.sky); },
            tree: o => { const dry = ['paddock', 'nullarbor', 'centre'].includes(t.env); shadeBlob(o.x, o.y, o.r + 1); blob(o.x, o.y, o.r + 1, (a, b) => px(a, b, 0)); ball(o.x, o.y, o.r, dry ? [0, C.dark, C.green, C.green] : [0, C.dark, C.green, C.lime]); blob(o.x - o.r * 0.3, o.y - o.r * 0.35, o.r * 0.42, (a, b) => { if (R.hash2(a | 0, b | 0) < 0.6) px(a, b, dry ? C.yellow : C.lime); }); },
            pine: o => { shadeBlob(o.x, o.y, o.r); for (let k = 0; k < 3; k++) ball(o.x, o.y, o.r * (1 - k * 0.3), k === 2 ? [C.white, C.white] : [0, C.dark, C.green, C.white]); },
            palm: o => { shadeBlob(o.x, o.y, o.r * 0.7); for (let a = 0; a < 8; a++) for (let d = 1; d < o.r + 3; d++) { const q = a * TAU / 8 + o.v * 2 + d * 0.03; px(o.x + Math.cos(q) * d, o.y + Math.sin(q) * d, d < 3 ? C.brown : a % 2 ? C.lime : C.green); px(o.x + Math.cos(q + 0.13) * d, o.y + Math.sin(q + 0.13) * d, C.green); } },
            rock: o => { shadeBlob(o.x, o.y, o.r); ball(o.x, o.y, o.r, [C.dark, C.grey, C.grey, C.light]); },
            redrock: o => { shadeBlob(o.x, o.y, o.r); ball(o.x, o.y, o.r, [C.brown, C.red, C.orange, C.pink]); },
            mound: o => { shadeBlob(o.x, o.y, o.r); ball(o.x, o.y, o.r, [C.brown, C.orange, C.orange, C.pink]); },
            mullock: o => { shadeBlob(o.x, o.y, o.r); ball(o.x, o.y, o.r, [C.orange, C.pink, C.light, C.white]); },
            bale: o => { shadeBlob(o.x, o.y, o.r); ball(o.x, o.y, o.r, [C.orange, C.yellow, C.yellow, C.white]); blob(o.x, o.y, 2, (a, b) => px(a, b, C.orange)); },
            tank: o => { shadeBlob(o.x, o.y, o.r); ball(o.x, o.y, o.r, [C.grey, C.light, C.light, C.white]); },
            tent: o => { dim(o.x - 6, o.y - 4, 17, 14); const c = [C.orange, C.sky, C.green, C.red][o.v * 4 | 0]; for (let j = -7; j < 7; j++) for (let i = -8; i < 8; i++) px(o.x + i, o.y + j, Math.abs(j) < 1 ? C.white : j < 0 ? LIGHT[c] : c); }
        };
        const roof = (o, c, ridge) => {
            const x = o.x - o.w / 2 | 0, y = o.y - o.h / 2 | 0, wide = o.w > o.h;
            dim(x + 4, y + 5, o.w, o.h);
            box(x, y, o.w, o.h, c); box(x, y, wide ? o.w : o.w / 2, wide ? o.h / 2 : o.h, LIGHT[c]);
            if (ridge) for (let i = 3; i < (wide ? o.w : o.h); i += 5) wide ? box(x + i, y, 1, o.h, c) : box(x, y + i, o.w, 1, c);
            wide ? box(x, y + (o.h / 2 | 0), o.w, 1, C.white) : box(x + (o.w / 2 | 0), y, 1, o.h, C.white);
            for (let i = 0; i < o.w; i++) { px(x + i, y, DARK[c]); px(x + i, y + o.h - 1, 0); }
            for (let i = 0; i < o.h; i++) { px(x, y + i, DARK[c]); px(x + o.w - 1, y + i, 0); }
        };
        Object.assign(KINDS, {
            shed: o => { roof(o, [C.grey, C.sky, C.red, C.grey][o.v * 4 | 0], true); }, barn: o => { roof(o, o.v < 0.5 ? C.red : C.grey, true); },
            house: o => { roof(o, [C.red, C.orange, C.grey, C.brown][o.v * 4 | 0], false); box(o.x + o.w / 4 | 0, o.y - 3 | 0, 4, 4, C.dark); },
            tower: o => { const x = o.x - o.w / 2 | 0, y = o.y - o.h / 2 | 0; dim(x + 8, y + 10, o.w, o.h); box(x, y, o.w, o.h, C.dark); box(x + 3, y + 3, o.w - 6, o.h - 6, o.v < 0.5 ? C.light : C.grey); for (let j = 10; j < o.h - 12; j += 9) for (let i = 9; i < o.w - 12; i += 10) box(x + i, y + j, 5, 4, R.hash2(x + i, y + j) < 0.25 ? C.yellow : C.sky); },
            container: o => { const x = o.x - 19, y = o.y - 7, c = [C.red, C.blue, C.orange, C.green, C.purple][o.v * 5 | 0]; dim(x + 3, y + 3, 38, 14); box(x, y, 38, 14, c); for (let i = 2; i < 37; i += 3) box(x + i, y + 1, 1, 12, LIGHT[c]); },
            rack: o => { const x = o.x - o.w / 2 | 0, y = o.y - o.h / 2 | 0; dim(x + 3, y + 4, o.w, o.h); box(x, y, o.w, o.h, C.blue); for (let i = 2; i < o.w - 8; i += 10) for (let j = 1; j < o.h - 6; j += 8) box(x + i, y + j, 8, 6, [C.orange, C.brown, C.light, C.red][R.hash2(i, o.x + j) * 4 | 0]); },
            pallets: o => { dim(o.x - 5, o.y - 4, 15, 15); box(o.x - 7, o.y - 7, 14, 14, C.brown); for (let i = 0; i < 14; i += 3) box(o.x - 7 + i, o.y - 7, 2, 14, C.orange); },
            car: o => stampSprite(carSprite(o.v), o.x - 9, o.y - 5), parked: o => stampSprite(vanSprite(o.v, false), o.x - 12, o.y - 7, 24)
        });
        function stampSprite(b, x, y, maxW) { dim(x + 2, y + 3, maxW || b.w, b.h); for (let j = 0; j < b.h; j++) for (let i = 0; i < (maxW || b.w); i++) if (b.d[j * b.w + i] >= 0) px(x + i, y + j, b.d[j * b.w + i]); }
        W.decor.forEach(o => KINDS[o.kind](o));
        W.holes.forEach(o => { blob(o.x, o.y, o.r + 3, (a, b) => px(a, b, R.hash2(a, b) < 0.5 ? C.light : C.pink)); blob(o.x, o.y, o.r, (a, b, i, j, d) => px(a, b, d > 0.8 ? C.dark : 0)); });
        W.solids.slice().sort((a, b) => a.y - b.y).forEach(o => KINDS[o.kind](o));

        const cv = canvas(w, h), gx = cv.getContext('2d'), im = gx.createImageData(w, h), px32 = new Uint32Array(im.data.buffer);
        for (let i = 0; i < out.length; i++) px32[i] = RGBA[out[i]];
        gx.putImageData(im, 0, 0);
        return cv;
    }

    /* ================================================================ the view */
    const V = R.view = {scale: 3, w: 400, h: 260};
    let cv, g, bg, world, low, lg, parts = [], pops = [], cam = {x: 0, y: 0}, shake = 0, mini, over = [], nightA, nightB, caption = null, banner = null, tick = 0;

    V.init = function (c) { cv = c; g = cv.getContext('2d'); low = canvas(8, 8); lg = low.getContext('2d'); V.resize(); window.addEventListener('resize', V.resize); };
    V.resize = function () {
        const d = window.devicePixelRatio || 1, W = Math.max(1, Math.round(innerWidth * d)), H = Math.max(1, Math.round(innerHeight * d));
        cv.width = W; cv.height = H;
        V.scale = Math.max(1, Math.floor(Math.min(H / 232, W / (W > H ? 372 : 210))));
        V.w = Math.ceil(W / V.scale); V.h = Math.ceil(H / V.scale);
        low.width = V.w; low.height = V.h;
        nightA = nightB = null;
    };
    /* Paint a world and get ready to show a race on it. */
    V.load = function (w) {
        world = w; bg = w.canvas = w.canvas || paint(w); V.bgx = bg.getContext('2d');
        parts = []; pops = []; shake = 0; caption = banner = null;
        // little map
        mini = null; over = [];
        if (w.path) {
            const P = w.path, k = Math.min(62 / w.w, 40 / w.h), m = canvas(Math.ceil(w.w * k) + 4, Math.ceil(w.h * k) + 4), mg = m.getContext('2d');
            for (let i = 0; i < P.N; i++) { mg.fillStyle = PAL[C.light]; mg.fillRect((P.x[i] * k | 0) + 1, (P.y[i] * k | 0) + 1, 2, 2); }
            mg.fillStyle = PAL[C.yellow]; mg.fillRect(P.x[P.start] * k | 0, P.y[P.start] * k | 0, 3, 3);
            mini = {m, k};
            // things that go over the road: the start gantry, and the bridge
            const beam = (i, col, wide) => { const o = [], a = P.ang[i]; for (let q = -w.hw - 6; q <= w.hw + 6; q++) for (let z = 0; z < wide; z++) o.push([P.x[i] + P.nx[i] * q + Math.cos(a) * z, P.y[i] + P.ny[i] * q + Math.sin(a) * z, col(q, z)]); return o; };
            const add = o => { const x0 = Math.min(...o.map(p => p[0])) | 0, y0 = Math.min(...o.map(p => p[1])) | 0, x1 = Math.max(...o.map(p => p[0])) | 0, y1 = Math.max(...o.map(p => p[1])) | 0, m2 = canvas(x1 - x0 + 2, y1 - y0 + 2), q = m2.getContext('2d'); o.forEach(p => { q.fillStyle = PAL[p[2]]; q.fillRect((p[0] | 0) - x0, (p[1] | 0) - y0, 1, 1); }); over.push({m: m2, x: x0, y: y0}); };
            if (!['caravan', 'forklift'].includes(w.t.id)) add(beam((P.start + 3) % P.N, (q, z) => z < 1 || z > 6 ? 0 : Math.abs(q) > w.hw ? C.dark : (Math.floor(q / 7) + z / 3 | 0) & 1 ? C.red : C.white, 8));
            if (w.t.rails === 'water') { let n = 0; for (let i = 0; i < P.N; i++) if (w.rail[i] && ++n % 11 === 0) add(beam(i, (q, z) => Math.abs(q) > w.hw ? C.light : z === 1 ? C.light : C.grey, 3)); }
            if (w.t.toll !== undefined) add(beam(Math.floor(w.t.toll * P.N), (q, z) => z === 0 || z === 9 ? 0 : Math.abs(q % 26) < 2 ? C.dark : C.yellow, 10));
        }
    };
    /* Racing line, painted on for anyone with a spotter. */
    V.paintLine = function (w) { const P = w.path; V.bgx.fillStyle = PAL[C.lime]; for (let i = 0; i < P.N; i++) if (i % 7 < 3) V.bgx.fillRect(P.x[i] + P.nx[i] * P.line[i] | 0, P.y[i] + P.ny[i] * P.line[i] | 0, 2, 2); };

    const spray = V.spray = (x, y, n, cols, sp, life, o) => { o = o || {}; for (let i = 0; i < n && parts.length < 420; i++) { const a = Math.random() * TAU, v = sp * (0.3 + Math.random()); parts.push({x, y, vx: Math.cos(a) * v + (o.vx || 0), vy: Math.sin(a) * v + (o.vy || 0), l: life * (0.5 + Math.random() * 0.7), c: cols[Math.random() * cols.length | 0], s: o.s || 1 + (Math.random() * 2 | 0), stick: o.stick, d: o.d || 2.5}); } };
    V.pop = (s, x, y, col, sc) => { if (pops.length < 14) pops.push({s, x, y, col, t: 0, sc: sc || 1}); };
    V.banner = (s, col, secs, sub) => { banner = {s, col, t: secs || 1.6, sub}; };
    V.caption = (who, s, col) => { caption = {who, s, col, t: 2.8}; };

    const DUST = {dirt: [C.orange, C.brown, C.pink], gravel: [C.light, C.grey], grass: [C.green, C.brown, C.lime], scrub: [C.orange, C.pink, C.brown], sand: [C.yellow, C.pink], mud: [C.brown, 0], water: [C.cyan, C.white, C.sky], snow: [C.white, C.light], deep: [C.cyan, C.white]};
    /* Turn race events into mess. */
    V.event = function (e, race) {
        const me = race.me, near = v => v && Math.hypot(v.x - cam.x, v.y - cam.y) < 420;
        switch (e.t) {
            case 'crash': spray(e.x, e.y, 7 + e.k / 8, [C.yellow, C.white, C.orange], 90, 0.35); if (e.a === me || e.b === me) shake = Math.min(7, shake + e.k / 26); break;
            case 'wall': spray(e.x, e.y, 6 + e.k / 9, e.kind === 'tree' || e.kind === 'pine' || e.kind === 'palm' ? [C.green, C.lime, C.brown] : [C.yellow, C.light, C.grey], 80, 0.5); if (e.v === me) shake = Math.min(7, shake + e.k / 20); break;
            case 'broke': {
                const t = e.v.trailers[e.v.trailers.length - 1], f = e.v.cargo.f;
                if (t && near(e.v)) { spray(t.x, t.y, Math.min(30, e.n * 9), [f.col, LIGHT[f.col], C.white], 70, 0.9, {stick: true, vx: e.v.vx * 0.5, vy: e.v.vy * 0.5}); if (e.v === me) V.pop('-' + e.n, t.x, t.y - 8, C.pink); }
                break;
            }
            case 'smash': spray(e.x, e.y, 46, e.gold ? [C.yellow, C.orange, C.white] : [C.white, C.light, C.sky, C.orange, C.cyan], 150, 1, {stick: true, vx: e.v.vx * 0.6, vy: e.v.vy * 0.6}); V.pop((e.chain > 1 ? e.chain + '× ' : '') + e.pts, e.x, e.y - 12, e.gold ? C.yellow : C.white, e.chain > 4 ? 2 : 1); shake = Math.min(6, shake + 2); break;
            case 'beasthit': spray(e.x, e.y, 10, e.kind === 'sheep' ? [C.white, C.light] : e.kind === 'emu' ? [C.brown, C.dark] : [C.orange, C.white], 60, 0.7); if (near(e.v)) V.pop({roo: 'OI!', emu: 'THUD', sheep: 'BAA!', camel: 'HRMPH', croc: 'SNAP', devil: 'SCREEE'}[e.kind], e.x, e.y - 12, C.white); if (e.v === me) shake = Math.min(6, shake + 3); break;
            case 'bang': for (let i = 0; i < 9; i++) { const t = e.v.trailers[0] || e.v; spray(t.x + (Math.random() - 0.5) * 60, t.y + (Math.random() - 0.5) * 60, 34, [[C.red, C.yellow], [C.cyan, C.white], [C.lime, C.yellow], [C.purple, C.pink]][i % 4], 170, 1.2); } shake = 9; break;
            case 'splash': spray(e.x, e.y, 40, [C.cyan, C.white, C.sky], 90, 0.9); break;
            case 'tow': if (e.why === 'hole') spray(e.x, e.y, 24, [C.pink, C.orange, C.light], 60, 0.8); break;
            case 'cone': spray(e.x, e.y, 3, [C.orange, C.white], 50, 0.4); break;
            case 'boxhit': spray(e.x, e.y, 16, [C.orange, C.brown, C.white], 70, 0.7, {stick: true}); break;
            case 'pickup': spray(e.x, e.y, 12, [C.yellow, C.white], 60, 0.5); if (e.v === me) V.pop({coffee: 'ICED COFFEE', tools: 'PATCHED UP', cash: '+$150'}[e.kind], e.x, e.y - 10, C.yellow); break;
            case 'uncouple': e.parts.forEach(t => spray(t.x, t.y, 22, [C.orange, C.yellow, C.light, C.dark], 110, 1, {stick: true})); shake = 8; break;
            case 'gate': V.pop('+1 TRAILER', e.v.x, e.v.y - 18, C.yellow); break;
            case 'delivered': spray(e.v.x, e.v.y, 24, [C.yellow, C.lime, C.white], 90, 0.8); V.pop('+$' + e.pay, e.v.x, e.v.y - 16, C.lime, 2); break;
            case 'finish': if (e.v === me) for (let i = 0; i < 7; i++) spray(cam.x + (Math.random() - 0.5) * V.w, cam.y + (Math.random() - 0.5) * V.h, 22, [C.red, C.yellow, C.cyan, C.lime, C.pink, C.white], 60, 1.8, {d: 1}); break;
            case 'jack': if (near(e.v)) V.pop('JACKKNIFE', e.v.x, e.v.y - 14, C.pink); break;
        }
    };

    const X = x => Math.round(x - cam.x + V.w / 2), Y = y => Math.round(y - cam.y + V.h / 2);
    const seen = (x, y, m) => Math.abs(x - cam.x) < V.w / 2 + m && Math.abs(y - cam.y) < V.h / 2 + m;
    function put(b, x, y, a, lift) {
        const k = head(a), f = turn(b, k), h = f.width / 2;
        lg.drawImage(turn(b, k, true), X(x) - h + 2 + (lift || 0) | 0, Y(y) - h + 3 + (lift || 0) | 0);
        V.queue.push([f, X(x) - h | 0, Y(y) - h - (lift || 0) | 0]);
    }
    const flush = () => { V.queue.forEach(q => lg.drawImage(q[0], q[1], q[2])); V.queue = []; };
    V.queue = [];
    const icon = (b, x, y, flip) => { const k = flip ? 'flip' : 'flat'; if (!b[k]) { const m = canvas(b.w, b.h), q = m.getContext('2d'); for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) { const c = b.d[j * b.w + i]; if (c >= 0) { q.fillStyle = PAL[c]; q.fillRect(flip ? b.w - 1 - i : i, j, 1, 1); } } b[k] = m; } lg.drawImage(b[k], Math.round(x), Math.round(y)); };
    V.icon = icon;

    function drawTruck(v, race) {
        const l = v.look || {}, stack = v.stack;
        if (v.tow > 0 && Math.floor(tick * 9) % 2) return;
        let left = v.cargo ? v.cargo.broken : 0, all = v.cargo ? v.cargo.pallets : 0;
        for (let i = v.trailers.length - 1; i >= 0; i--) {
            const t = v.trailers[i], n = v.trailers.length > 1 && v.cargo ? (i ? Math.ceil(all * 0.58) : Math.floor(all * 0.42)) : all, cells = Math.floor((Math.round(t.len + 5) - 3) / 4) * 2;
            const gone = v.cargo && n ? Math.round(clamp(left / n, 0, 1) * cells) : 0;
            left = Math.max(0, left - n);
            const a = t.a, m = {x: t.hx - Math.cos(a) * (t.len / 2 + 1), y: t.hy - Math.sin(a) * (t.len / 2 + 1)};
            if (seen(m.x, m.y, 60)) put(R.trailerSprite(t.len, v.cargo && v.cargo.f, l.trailer === undefined ? v.col : l.trailer, i, gone), m.x, m.y, a);
        }
        if (!seen(v.x, v.y, 50)) return;
        const b = R.truckSprite(l.shape || 'cabover', v.col, l.extra);
        put(b, v.x, v.y, v.a);
        if (l.shape === 'forklift' && stack > 0) for (let i = 0; i < stack; i++) { const w = Math.sin(tick * 5 + i) * Math.min(2, Math.abs(v.lat) / 90) * i * 0.3; V.queue.push([boxTop(), X(v.x + Math.cos(v.a) * 10 - Math.sin(v.a) * w) - 5, Y(v.y + Math.sin(v.a) * 10 + Math.cos(v.a) * w) - 5 - i * 2]); }
    }
    let bt; const boxTop = () => { if (!bt) { bt = canvas(10, 10); const q = bt.getContext('2d'); q.fillStyle = PAL[C.brown]; q.fillRect(0, 0, 10, 10); q.fillStyle = PAL[C.orange]; q.fillRect(1, 0, 8, 8); q.fillStyle = PAL[C.white]; q.fillRect(4, 0, 2, 8); } return bt; };

    /* ---------------------------------------------------------------- darkness, as two layers of dots */
    function night(race) {
        if (!nightA) {
            const make = (lo, hi) => { const p = canvas(4, 4), q = p.getContext('2d'); for (let i = 0; i < 16; i++) if (BAYER[i] >= lo && BAYER[i] < hi) q.fillRect(i & 3, i >> 2, 1, 1); return p; };
            nightA = {c: canvas(V.w, V.h), p: make(0, 0.5)}; nightB = {c: canvas(V.w, V.h), p: make(0.5, 0.88)};
        }
        [[nightA, 1.25, 40], [nightB, 1, 26]].forEach(q => {
            const n = q[0], x = n.c.getContext('2d');
            x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, V.w, V.h); x.fillStyle = x.createPattern(n.p, 'repeat'); x.fillRect(0, 0, V.w, V.h);
            x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000';
            race.trucks.forEach(v => {
                const L = (v === race.me ? 190 : 120) * q[1], px = X(v.x), py = Y(v.y);
                x.beginPath(); x.moveTo(px, py); x.arc(px, py, L, v.a - 0.36 * q[1], v.a + 0.36 * q[1]); x.closePath(); x.fill();
                x.beginPath(); x.arc(px, py, q[2] * (v === race.me ? 1.5 : 0.8), 0, TAU); x.fill();
            });
            lg.drawImage(n.c, 0, 0);
        });
    }

    /* ---------------------------------------------------------------- one frame */
    V.frame = function (race, dt, o) {
        o = o || {};
        tick += dt;
        const me = o.follow || race.me, T = world.t;
        const lead = 0.4, tx = me.x + me.vx * lead, ty = me.y + me.vy * lead * 0.8, k = Math.min(1, dt * 5);
        if (Math.hypot(tx - cam.x, ty - cam.y) > 700) { cam.x = tx; cam.y = ty; }
        cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
        const hold = (c, half, size) => size > half * 2 ? clamp(c, half, size - half) : size / 2;
        cam.x = hold(cam.x, V.w / 2, world.w); cam.y = hold(cam.y, V.h / 2, world.h);
        const keep = [cam.x, cam.y];
        if (shake > 0.2) { cam.x += (Math.random() - 0.5) * shake; cam.y += (Math.random() - 0.5) * shake; shake *= Math.exp(-dt * 7); }
        lg.fillStyle = PAL[0]; lg.fillRect(0, 0, V.w, V.h);
        const sx = Math.round(cam.x - V.w / 2), sy = Math.round(cam.y - V.h / 2);
        // whatever slides or brakes hard writes on the road for good
        race.trucks.forEach(v => {
            if (v.tow > 0 || !seen(v.x, v.y, 80)) return;
            const loose = v.dust;
            if (v.slide > 15 || v.braking && Math.abs(v.vf) > 90) { V.bgx.fillStyle = PAL[T.road === 'ice' ? C.sky : loose ? C.brown : 0]; const s = Math.sin(v.a), c = Math.cos(v.a); for (const q of [-4, 4]) V.bgx.fillRect(v.x - c * 7 - s * q | 0, v.y - s * 7 + c * q | 0, 2, 2); if (!loose && Math.random() < 0.3) spray(v.x - c * 9, v.y - s * 9, 1, [C.light, C.grey], 14, 0.5, {s: 2}); }
            if (loose && Math.random() < dt * 34) { const t = v.trailers[v.trailers.length - 1] || v; spray(t.x, t.y, 2, DUST[loose] || DUST.dirt, 22, 0.7, {s: 2}); }
            if (v.boost > 0) { const c = Math.cos(v.a), s = Math.sin(v.a); spray(v.x - c * 12, v.y - s * 12, 2, v.spec.trait === 'rocket' ? [C.yellow, C.orange, C.white] : [C.white, C.orange, C.yellow], 30, 0.3, {vx: -c * 60, vy: -s * 60}); }
            if (v.cond < 0.25 && Math.random() < dt * 20) spray(v.x, v.y, 1, [C.dark, 0, C.grey], 12, 1, {s: 3, vy: -20});
        });
        lg.drawImage(bg, sx, sy, V.w, V.h, 0, 0, V.w, V.h);

        race.slicks.forEach(q => { if (!seen(q.x, q.y, 20)) return; lg.fillStyle = PAL[C.sky]; for (let j = -q.r; j < q.r; j += 2) for (let i = -q.r; i < q.r; i += 2) if (i * i + j * j < q.r * q.r && (i + j >> 1) & 1) lg.fillRect(X(q.x) + i, Y(q.y) + j, 2, 2); });
        race.cones.forEach(q => { if (seen(q.x, q.y, 8)) icon(ART.cone, X(q.x) - 2, Y(q.y) - 3, q.hit && Math.sin(q.a) > 0); });
        race.drops.forEach(q => { if (seen(q.x, q.y, 8)) lg.drawImage(boxTop(), X(q.x) - 5, Y(q.y) - 5); });
        race.pickups.forEach(q => { if (q.wait > 0 || !seen(q.x, q.y, 14)) return; const a = ART[q.kind], b = Math.sin(tick * 5 + q.x) * 2; lg.fillStyle = 'rgba(0,0,0,.35)'; lg.fillRect(X(q.x) - 4, Y(q.y) + 5, 9, 2); icon(a, X(q.x) - a.w / 2, Y(q.y) - a.h / 2 + b); });
        if (race.goal) marker(race);
        race.movers.forEach(m => { if (m.x === undefined || m.wait > 0 || !seen(m.x, m.y, 40)) return; put(m.kind === 'car' ? carSprite(m.v) : vanSprite(m.v, m.kind === 'gold'), m.x, m.y, m.a); });
        race.trucks.forEach(v => { if (v !== race.me) drawTruck(v, race); });
        flush();
        drawTruck(race.me, race);
        flush();
        race.animals.forEach(q => {
            if (!seen(q.x, q.y, 20)) return;
            const f = Math.floor((tick + q.ph) * (q.kind === 'croc' ? 3 : 7)) % 2, a = ART[q.kind + (f ? '2' : '')], hop = q.gone ? Math.sin((1.4 - q.life) / 1.4 * Math.PI) * 26 : q.kind === 'roo' ? Math.abs(Math.sin((tick + q.ph) * 7)) * 6 : 0;
            lg.fillStyle = 'rgba(0,0,0,.35)'; lg.fillRect(X(q.x) - a.w / 2 + 2, Y(q.y) + a.h / 2 - 1, a.w - 3, 2);
            icon(a, X(q.x) - a.w / 2, Y(q.y) - a.h / 2 - hop, q.gone ? Math.floor(tick * 14) % 2 : q.vx < 0);
        });
        for (let i = parts.length - 1; i >= 0; i--) {
            const p = parts[i];
            p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - Math.min(1, p.d * dt); p.vy *= 1 - Math.min(1, p.d * dt);
            if (p.l <= 0) { if (p.stick) { V.bgx.fillStyle = PAL[p.c]; V.bgx.fillRect(p.x | 0, p.y | 0, p.s, p.s); } parts.splice(i, 1); continue; }
            lg.fillStyle = PAL[p.c]; lg.fillRect(X(p.x), Y(p.y), p.s, p.s);
        }
        over.forEach(q => lg.drawImage(q.m, X(q.x), Y(q.y)));
        if (T.night) night(race);
        if (T.rain) { lg.fillStyle = PAL[C.sky]; for (let i = 0; i < V.w * V.h / 700; i++) { const x = Math.random() * V.w | 0, y = Math.random() * V.h | 0; lg.fillRect(x, y, 1, 4); lg.fillRect(x - 1, y + 4, 1, 3); } }
        if (T.dust || Math.abs(race.windV) > 0.2) { lg.fillStyle = PAL[C.pink]; const n = T.dust ? 16 : Math.abs(race.windV) * 46; for (let i = 0; i < n; i++) { const a = R.hash2(i, 3), b = R.hash2(i, 9); if (T.dust) lg.fillRect((a * V.w + tick * (160 + b * 160)) % V.w | 0, b * V.h | 0, 12, 1); else lg.fillRect(a * V.w | 0, ((b * V.h + tick * 260 * Math.sign(race.windV)) % V.h + V.h) % V.h | 0, 1, 12); } }
        for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt; if (p.t > 1.1) { pops.splice(i, 1); continue; } label(p.s, X(p.x), Y(p.y) - p.t * 20, p.col, p.sc, 'center'); }
        if (!o.demo && race.t < 0 && Math.floor(tick * 3) % 2) label('YOU', X(me.x), Y(me.y) - 24, C.yellow, 1, 'center');
        cam.x = keep[0]; cam.y = keep[1];
        if (!o.demo) hud(race, dt);
        g.imageSmoothingEnabled = false;
        g.drawImage(low, 0, 0, V.w * V.scale, V.h * V.scale);
        if (o.scan) { g.fillStyle = 'rgba(0,0,0,.16)'; for (let y = V.scale - 1; y < cv.height; y += V.scale) g.fillRect(0, y, cv.width, Math.max(1, V.scale / 3 | 0)); }
    };

    /* Text with a hard black edge, readable over anything. */
    const label = V.label = (s, x, y, col, sc, al) => { for (const q of [[-1, 0], [1, 0], [0, -1], [0, 1]]) R.text(lg, s, x + q[0] * 1, y + q[1] * 1, 0, sc, al); R.text(lg, s, x, y, col, sc, al); };
    const panel = (x, y, w, h) => { lg.fillStyle = PAL[0]; lg.fillRect(x, y, w, h); lg.fillStyle = PAL[C.dark]; lg.fillRect(x, y, w, 1); lg.fillRect(x, y + h - 1, w, 1); lg.fillRect(x, y, 1, h); lg.fillRect(x + w - 1, y, 1, h); };
    const gauge = (x, y, w, h, f, col) => { lg.fillStyle = PAL[C.dark]; lg.fillRect(x, y, w, h); lg.fillStyle = PAL[col]; lg.fillRect(x, y, Math.round(w * clamp(f, 0, 1)), h); };

    function marker(race) {
        const q = race.goal, r = 24 + Math.sin(tick * 6) * 3;
        lg.fillStyle = PAL[race.aboard ? C.yellow : C.lime];
        for (let a = 0; a < 24; a++) { const b = a / 24 * TAU + tick; lg.fillRect(X(q.x + Math.cos(b) * r), Y(q.y + Math.sin(b) * r), 3, 3); }
        const d = Math.hypot(q.x - race.me.x, q.y - race.me.y);
        if (d > 90) { const a = Math.atan2(q.y - race.me.y, q.x - race.me.x), cx = X(race.me.x) + Math.cos(a) * 42, cy = Y(race.me.y) + Math.sin(a) * 42; for (let i = 0; i < 9; i++) for (let j = -i; j <= i; j++) lg.fillRect(cx - Math.cos(a) * i - Math.sin(a) * j * 0.7 | 0, cy - Math.sin(a) * i + Math.cos(a) * j * 0.7 | 0, 1, 1); }
    }
    const clock = V.clock = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };
    const ORD = ['', 'ST', 'ND', 'RD', 'TH', 'TH', 'TH'];

    function hud(race, dt) {
        const v = race.me, W = V.w, H = V.h, m = race.mode, narrow = W < 300;
        const raceOn = m === 'race' || m === 'forklift', touch = document.body.classList.contains('touch'), low1 = touch ? Math.round(132 * (window.devicePixelRatio || 1) / V.scale) : 0;
        if (raceOn) {
            panel(6, 6, 58, 32);
            R.text(lg, v.place || 6, 12, 11, C.yellow, 3); R.text(lg, ORD[v.place || 6], 33, 11, C.yellow); R.text(lg, 'OF ' + race.trucks.length, 33, 24, C.light);
            panel(6, 41, 58, 14); R.text(lg, 'LAP ' + clamp(v.lap, 1, race.laps) + '/' + race.laps, 12, 44, C.white);
        } else {
            panel(6, 6, 74, 32); R.text(lg, m === 'endurance' ? 'TRAILERS ' + v.trailers.length : m === 'caravan' ? 'SMASHED ' + (race.smashed || 0) : 'DELIVERED ' + race.made, 11, 11, C.white);
            R.text(lg, m === 'express' ? '$' + race.score : race.score, 11, 23, C.yellow);
        }
        // time, and the small map
        const tt = raceOn ? clock(race.t) : Math.ceil(race.clock) + '', tw = 58;
        panel(W - tw - 6, 6, tw, 14); R.text(lg, tt, W - tw / 2 - 6, 9, !raceOn && race.clock < 10 && Math.floor(tick * 5) % 2 ? C.pink : C.white, 1, 'center');
        if (!raceOn && race.clock < 10.5) label(Math.ceil(race.clock), W / 2, 40, C.pink, 3, 'center');
        if (mini && !narrow) {
            const x = W - mini.m.width - 6, y = 23;
            lg.globalAlpha = 0.75; panel(x, y, mini.m.width, mini.m.height); lg.globalAlpha = 1; lg.drawImage(mini.m, x, y);
            const dot = (q, c, s) => { lg.fillStyle = PAL[c]; lg.fillRect(x + q.x * mini.k | 0, y + q.y * mini.k | 0, s, s); };
            race.movers.forEach(q => q.x !== undefined && !(q.wait > 0) && dot(q, q.kind === 'gold' ? C.yellow : C.pink, 2));
            race.trucks.forEach(q => q !== v && dot(q, q.col === C.white ? C.light : q.col, 3)); if (Math.floor(tick * 6) % 3) dot(v, C.white, 4);
        }
        // freight
        const c = v.cargo, by = H - 42 - low1;
        if (c) {
            const pw = Math.min(136, W * 0.44) | 0, hot = Math.abs(v.lat) > 102;
            panel(6, by, pw, 36);
            R.text(lg, (c.f.short || c.f.name).toUpperCase(), 11, by + 4, C.white);
            const good = c.f.quirk === 'art' ? 1 - c.cond : c.cond * c.value;
            gauge(11, by + 14, pw - 54, 7, good, good > 0.66 ? C.green : good > 0.33 ? C.yellow : C.red);
            R.text(lg, m === 'express' ? Math.round(c.cond * 100) + '%' : c.pallets - c.broken + '/' + c.pallets, pw - 1, by + 14, C.white, 1, 'right');
            // the G-meter: keep it out of the red and the freight stays in one piece
            const mid = 11 + (pw - 12) / 2, half = (pw - 12) / 2;
            lg.fillStyle = PAL[C.dark]; lg.fillRect(11, by + 26, pw - 12, 5); lg.fillStyle = PAL[C.red]; lg.fillRect(11, by + 26, half * 0.33, 5); lg.fillRect(mid + half * 0.67, by + 26, half * 0.33, 5);
            lg.fillStyle = PAL[hot ? C.yellow : C.white]; lg.fillRect(mid + clamp(v.lat / 152, -1, 1) * half - 1, by + 24, 3, 9);
            if (hot && Math.floor(tick * 8) % 2 && c.f.frag > 0) label('EASY!', mid, by - 11, C.pink, 1, 'center');
        } else if (v.stack !== undefined && m === 'forklift') { panel(6, by + 14, 92, 22); R.text(lg, 'BOXES', 11, by + 21, C.white); for (let i = 0; i < 6; i++) { lg.fillStyle = PAL[i < v.stack ? C.orange : C.dark]; lg.fillRect(53 + i * 7, by + 20, 5, 8); } }
        // speed, gear, coffee, truck
        const sx = W - 88, kmh = Math.round(Math.abs(v.vf || 0) * 0.62);
        panel(sx, by, 82, 36);
        R.text(lg, kmh, sx + 45, by + 5, C.white, 2, 'right'); R.text(lg, 'KM/H', sx + 49, by + 12, C.light);
        R.text(lg, v.rev ? 'R' : 'G' + v.gear, sx + 76, by + 3, v.shift > 0 ? C.yellow : C.cyan, 1, 'right');
        R.text(lg, 'TRUCK', sx + 6, by + 25, C.light); gauge(sx + 44, by + 26, 32, 5, v.cond, v.cond > 0.5 ? C.green : v.cond > 0.25 ? C.yellow : C.red);
        if (v.spec.trait === 'rocket') { panel(sx, by - 14, 82, 12); gauge(sx + 4, by - 11, 74, 6, v.rocket, v.rocket >= 1 ? C.orange : C.grey); }
        else for (let i = 0; i < v.coffees; i++) icon(ART.coffee, W - 15 - i * 10, by - 13);
        if (world.t.wind && Math.abs(race.windV) > 0.2) label('WIND ' + (race.windV > 0 ? '↓' : '↑'), W / 2, 12, C.cyan, 1, 'center');
        if (race.goal) label((race.aboard ? race.goal.name.toUpperCase() : 'BACK TO THE DEPOT') + '  ' + race.aboard + ' ABOARD', W / 2, 10, race.aboard ? C.yellow : C.lime, 1, 'center');
        if (race.chain > 1 && race.chainT > 0) label(race.chain + '× CHAIN', W / 2, 22, C.yellow, 2, 'center');
        if (v.wrong > 0.7 && Math.floor(tick * 4) % 2) label('WRONG WAY', W / 2, H * 0.32, C.pink, 2, 'center');
        if (banner) { banner.t -= dt; if (banner.t > 0) { const big = [4, 3, 2, 1].find(z => R.textWidth(banner.s) * z < W - 16 && z < 4) || 1; label(banner.s, W / 2, H * 0.24, banner.col, big, 'center'); if (banner.sub) label(banner.sub, W / 2, H * 0.24 + 30, C.white, 1, 'center'); } else banner = null; }
        if (caption) {
            caption.t -= dt;
            if (caption.t > 0) { const s = caption.who.toUpperCase() + ': ' + caption.s, w2 = Math.min(W - 12, R.textWidth(s) + 14), y = by - 30; lg.fillStyle = PAL[0]; lg.fillRect((W - w2) / 2, y, w2, 14); lg.fillStyle = PAL[caption.col]; lg.fillRect((W - w2) / 2, y, 3, 14); R.text(lg, s, W / 2 + 1, y + 3, C.white, 1, 'center'); }
            else caption = null;
        }
    }

    /* Tape-loader stripes. */
    V.bars = function (s) {
        g.imageSmoothingEnabled = false;
        for (let y = 0; y < cv.height;) { const h = (3 + Math.random() * 12) * V.scale; g.fillStyle = PAL[Math.random() * 16 | 0]; g.fillRect(0, y, cv.width, h); y += h; }
        lg.fillStyle = PAL[C.blue]; const w = Math.round(V.w * 0.78), h = Math.round(V.h * 0.7); lg.fillRect(0, 0, w, h);
        (s || []).forEach((q, i) => R.text(lg, q, 10, 12 + i * 12, C.sky, 1));
        g.drawImage(low, 0, 0, w, h, (cv.width - w * V.scale) / 2 | 0, (cv.height - h * V.scale) / 2 | 0, w * V.scale, h * V.scale);
    };
    /* A still of a truck and trailer for the menus. */
    R.portrait = function (canvasEl, truck, col, f, pallets, broken, extra) {
        const b = R.truckSprite(truck.shape, col === undefined ? truck.col : col, extra), rig = R.rig(pallets || 0), q = canvasEl.getContext('2d'), h = 26;
        const parts2 = rig.map((L, i) => R.trailerSprite(L, f, C.light, i, broken || 0)).reverse(), wide = b.w + parts2.reduce((n, t) => n + t.w - 1, 0) + (rig.length ? -6 : 0);
        canvasEl.width = Math.max(40, wide + 4); canvasEl.height = h;
        let x = 2;
        const draw = s => { for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const c = s.d[j * s.w + i]; if (c >= 0) { q.fillStyle = PAL[c]; q.fillRect(x + i, (h - s.h >> 1) + j, 1, 1); } } };
        parts2.forEach(t => { draw(t); x += t.w - 1; });
        if (rig.length) x -= 6;
        draw(b);
    };
})();
