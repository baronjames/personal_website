/* The country: coastline, terrain, highways and who is how far from what. No drawing in here. */
(function (root) {
    'use strict';
    const FL = root.FL = root.FL || {};
    const D = FL.D;

    /* ---------------------------------------------------------------- numbers that look random */
    const hash2 = FL.hash2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
    FL.noise = (x, y) => {
        const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
        const a = hash2(x0, y0), b = hash2(x0 + 1, y0), c = hash2(x0, y0 + 1), d = hash2(x0 + 1, y0 + 1);
        return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
    FL.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
    FL.rngFrom = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

    /* ---------------------------------------------------------------- lon, lat to tiles */
    const W = FL.W = {w: 108, h: 100};
    const N = W.w * W.h;
    const px = W.px = lon => (lon - 112.4) * 2.571, py = W.py = lat => (-lat - 9.6) * 2.87;
    const lonOf = x => x / 2.571 + 112.4, latOf = y => -(y / 2.87) - 9.6;

    const parse = s => s.split(' ').map(q => q.split(',').map(Number));
    W.COAST = [
        parse('142.53,-10.69 142.9,-11.9 143.4,-12.6 143.5,-13.5 143.75,-14.35 144.5,-14.17 145.35,-14.95 145.25,-15.5 145.47,-16.07 145.55,-16.6 145.9,-16.9 146.1,-17.5 146.15,-18.2 146.35,-18.7 146.95,-19.2 147.5,-19.3 147.8,-19.8 148.35,-20.0 148.8,-20.3 148.95,-20.9 149.3,-21.15 149.55,-22.0 150.05,-22.1 150.65,-22.6 150.85,-23.2 150.95,-23.55 151.35,-23.85 151.95,-24.2 152.5,-24.8 152.85,-25.25 153.1,-25.9 153.15,-26.7 153.3,-27.3 153.5,-28.0 153.62,-28.65 153.4,-29.4 153.25,-30.2 153.05,-31.0 152.95,-31.45 152.6,-32.2 151.95,-32.85 151.45,-33.45 151.35,-34.0 150.95,-34.5 150.8,-35.1 150.3,-35.75 150.1,-36.4 150.0,-37.2 149.98,-37.5 149.3,-37.8 148.3,-37.87 147.6,-38.15 147.0,-38.65 146.4,-39.13 145.95,-38.85 145.5,-38.6 144.95,-38.47 144.75,-38.28 145.1,-38.15 144.97,-37.9 144.65,-37.98 144.45,-38.12 144.3,-38.35 143.5,-38.85 142.5,-38.42 141.6,-38.4 140.65,-38.05 139.78,-37.2 139.65,-36.6 139.05,-35.85 138.6,-35.6 138.1,-35.65 138.45,-35.2 138.42,-34.8 138.12,-34.3 137.9,-34.5 137.75,-35.1 136.9,-35.27 137.4,-34.9 137.45,-34.3 137.6,-33.9 137.95,-33.15 137.8,-32.55 137.6,-33.0 137.2,-33.7 136.3,-34.4 136.0,-34.95 135.3,-34.65 135.15,-34.0 134.7,-33.3 134.15,-32.9 133.75,-32.2 132.7,-32.0 131.2,-31.5 129.9,-31.62 128.9,-31.75 127.3,-32.25 126.0,-32.33 124.9,-32.85 123.95,-33.55 123.5,-33.92 122.1,-33.95 120.6,-33.95 119.5,-34.3 118.9,-34.55 118.0,-35.1 116.7,-35.05 115.9,-34.7 115.1,-34.38 114.98,-33.6 115.62,-33.35 115.68,-32.6 115.72,-31.95 115.3,-30.8 114.93,-30.0 114.58,-28.8 114.12,-27.7 113.6,-26.7 113.3,-26.0 113.85,-26.5 114.25,-26.2 113.65,-24.95 113.4,-24.1 113.45,-23.3 113.75,-22.5 114.12,-21.8 114.35,-22.45 114.7,-21.95 115.2,-21.6 116.2,-20.9 116.85,-20.55 117.7,-20.65 118.6,-20.28 119.5,-20.0 120.9,-19.65 121.6,-18.9 122.15,-18.0 122.2,-17.2 122.9,-16.4 123.45,-17.2 123.65,-17.3 123.7,-16.4 124.4,-16.3 124.6,-15.4 125.2,-14.6 126.0,-14.1 126.9,-13.8 127.8,-14.3 128.1,-15.3 128.35,-14.85 129.0,-14.9 129.65,-14.95 129.75,-14.1 130.2,-13.1 130.75,-12.35 131.4,-12.25 132.6,-12.1 132.6,-11.35 133.3,-11.7 134.2,-12.0 135.2,-12.2 135.9,-11.9 136.75,-12.15 136.8,-12.8 136.1,-13.3 135.9,-14.2 135.5,-14.75 135.4,-15.05 136.2,-15.55 137.1,-15.95 138.1,-16.7 139.2,-17.35 139.95,-17.7 140.8,-17.5 141.3,-16.5 141.6,-15.1 141.65,-14.0 141.6,-13.0 141.7,-12.4 142.1,-11.3'),
        parse('144.65,-40.65 145.4,-40.85 146.4,-41.1 147.3,-40.95 148.3,-40.8 148.4,-41.9 148.05,-42.7 147.95,-43.2 147.3,-43.3 146.9,-43.65 146.0,-43.5 145.3,-42.7 145.15,-42.1 144.75,-41.3'),
        parse('136.55,-35.8 137.6,-35.62 138.1,-35.85 137.4,-36.08 136.65,-36.05'), parse('130.0,-11.4 130.5,-11.15 131.45,-11.2 131.5,-11.55 130.9,-11.92 130.1,-11.8'), parse('136.35,-13.8 136.9,-13.85 136.9,-14.3 136.4,-14.3'), parse('153.15,-24.7 153.4,-25.0 153.15,-25.75 152.95,-25.6')
    ];
    const T = W.T = {sea: 0, grass: 1, farm: 2, scrub: 3, savanna: 4, sand: 5, jungle: 6, salt: 7, plain: 8, peak: 9};
    W.TNAME = ['Sea', 'Green country', 'Farmland', 'Outback', 'Savanna', 'Desert', 'Rainforest', 'Salt lake', 'Nullarbor', 'Mountains'];
    const COST = W.COST = [Infinity, 190, 180, 210, 210, 300, 320, 260, 170, Infinity];
    const ROAD = W.ROAD = [0, 100, 140, 170];
    W.RNAME = ['', 'Highway', 'Dirt track', 'Ferry'];
    W.STATES = ['', 'WA', 'NT', 'SA', 'QLD', 'NSW', 'VIC', 'TAS'];

    const lerpY = (P, x) => { for (let i = 1; i < P.length; i++) if (x <= P[i][0]) { const a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return P[P.length - 1][1]; };
    const MURRAY = [[140.9, -34.05], [142.2, -34.12], [143.3, -35.0], [144.5, -36.0], [146.9, -36.1], [148.1, -36.8], [150.1, -37.52]];
    W.stateOf = (lon, lat) => lat < -39.4 ? 7 : lon < 129 ? 1 : lon < 138 && lat > -26 ? 2 : lon < 141 && lat <= -26 ? 3 : lat > -26 || lat > -29 + Math.max(0, lon - 149.5) * 0.2 ? 4 : lat < lerpY(MURRAY, lon) ? 6 : 5;
    /* Rivers, for looks and for floods. */
    W.RIVERS = [
        {name: 'Murray', w: 3, p: parse('148.0,-36.3 146.95,-36.08 145.9,-35.95 144.75,-36.1 143.55,-35.3 142.6,-34.6 142.1,-34.1 140.8,-34.05 139.7,-34.1 139.6,-34.7 139.3,-35.15 139.3,-35.55')},
        {name: 'Darling', w: 2, p: parse('149.8,-29.0 147.9,-29.7 146.6,-29.95 145.9,-30.05 144.6,-31.2 143.4,-31.55 142.45,-32.4 142.0,-33.4 141.9,-34.05')}, {name: 'Murrumbidgee', w: 2, p: parse('149.1,-35.4 148.2,-34.95 147.35,-35.05 146.0,-34.6 144.8,-34.5 143.5,-34.65')},
        {name: 'Fitzroy', w: 2, p: parse('148.2,-24.4 149.4,-23.8 150.5,-23.45 150.9,-23.55')}, {name: 'Ord', w: 2, p: parse('128.4,-17.4 128.7,-16.3 128.6,-15.7 128.2,-15.2')}, {name: 'Victoria', w: 2, p: parse('131.0,-16.9 130.4,-15.8 129.75,-15.0')},
        {name: 'Burdekin', w: 2, p: parse('145.3,-19.0 146.4,-20.2 147.3,-20.1 147.55,-19.6')}, {name: 'Gascoyne', w: 1, p: parse('118.0,-25.2 116.0,-25.0 114.4,-24.8 113.7,-24.9')}, {name: 'Cooper', w: 1, p: parse('143.6,-25.4 142.4,-27.0 140.7,-27.8 138.8,-28.4')},
        {name: 'Flinders', w: 1, p: parse('144.2,-20.8 142.3,-20.4 141.2,-18.9 140.7,-17.6')}, {name: 'Daly', w: 2, p: parse('132.5,-14.7 131.3,-14.0 130.4,-13.4')}, {name: 'Derwent', w: 1, p: parse('146.4,-42.2 146.9,-42.6 147.35,-42.95')}
    ];
    /* Ridges: points along the top, then how wide in tiles. */
    const RIDGES = [
        ['142.4,-37.2 142.6,-36.95', 0.6], ['145.7,-37.35 146.5,-37.4 147.2,-36.95 148.2,-36.5 148.6,-35.9', 1.15], ['149.75,-36.2 149.95,-35.5', 0.7], ['150.35,-34.3 150.3,-33.7 150.55,-32.7 151.3,-31.7 152.0,-31.3 152.3,-30.6 152.2,-29.5 152.35,-28.3', 0.85],
        ['151.4,-26.3 150.4,-25.2 149.1,-24.5', 0.7], ['148.3,-22.6 147.9,-21.5', 0.7], ['145.75,-19.2 145.3,-18.2 145.15,-17.3 144.95,-16.4 144.5,-15.0', 0.65], ['131.2,-23.45 132.8,-23.5 134.9,-23.35', 0.7], ['138.6,-32.2 138.9,-31.3 139.3,-30.4', 0.7],
        ['116.8,-22.1 118.2,-22.4 119.2,-22.7', 0.85], ['125.2,-15.8 126.3,-16.5 127.2,-17.2', 0.95], ['129.4,-26.0 131.4,-26.35', 0.5], ['133.2,-12.9 134.0,-13.5', 0.7], ['117.6,-34.35 118.35,-34.4', 0.35], ['145.95,-41.75 146.25,-42.35 146.35,-42.85', 0.75], ['147.95,-41.5 148.0,-41.7', 0.4], ['140.0,-21.2 139.8,-22.1', 0.4]
    ].map(r => [parse(r[0]), r[1]]);
    const DUNES = [[124.5, -20.9, 3.7, 1.5], [125.6, -24.3, 2.7, 1.3], [127.6, -28.6, 4.2, 1.4], [136.7, -24.9, 1.7, 1.9], [140.4, -28.3, 1.2, 1.1], [130.4, -22.0, 1.4, 0.8]];
    const LAKES = [[137.35, -28.5, 0.75, 0.65], [137.85, -31.0, 0.28, 0.7], [136.1, -31.75, 0.55, 0.38], [139.5, -30.7, 0.25, 0.55], [128.9, -22.4, 0.5, 0.35], [123.4, -26.0, 0.5, 0.25], [119.9, -29.9, 0.4, 0.2], [121.9, -31.2, 0.35, 0.25]];
    const blob = (list, lon, lat) => list.some(b => { const dx = (lon - b[0]) / b[2], dy = (lat - b[1]) / b[3]; return dx * dx + dy * dy < 0.75 + 0.55 * FL.noise(lon * 1.7, lat * 1.7); });
    const toSeg = (P, x, y) => { let best = 1e9; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], dx = b[0] - a[0], dy = b[1] - a[1], t = FL.clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); best = Math.min(best, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t)); } return best; };
    W.toSeg = toSeg;

    /* Fill polygons row by row. k: how many samples to a tile. */
    W.fill = function (k, mark) {
        const w = W.w * k, h = W.h * k;
        W.COAST.forEach(P => {
            const Q = P.map(q => [px(q[0]) * k, py(q[1]) * k]);
            for (let y = 0; y < h; y++) {
                const yc = y + 0.5, xs = [];
                for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const a = Q[i], b = Q[j]; if (a[1] > yc !== b[1] > yc) xs.push(a[0] + (yc - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); }
                xs.sort((a, b) => a - b);
                for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)); x < Math.min(w, xs[i + 1] - 0.5); x++) mark(x, y);
            }
        });
    };

    const DX = W.DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = W.DY = [0, 1, 1, 1, 0, -1, -1, -1];

    /* ---------------------------------------------------------------- cheapest way to everywhere */
    const heapK = new Float32Array(N * 9), heapV = new Int32Array(N * 9);
    /* enter(tile) is the cost of driving onto a tile; stop(tile) means you can arrive there but not drive through. */
    FL.flood = function (src, enter, stop, limit) {
        const cost = new Float32Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1);
        let n = 0;
        const push = (k, v) => { let i = n++; while (i > 0) { const p = (i - 1) >> 1; if (heapK[p] <= k) break; heapK[i] = heapK[p]; heapV[i] = heapV[p]; i = p; } heapK[i] = k; heapV[i] = v; };
        const pop = () => { const v = heapV[0], k = heapK[--n], q = heapV[n]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && heapK[c + 1] < heapK[c]) c++; if (heapK[c] >= k) break; heapK[i] = heapK[c]; heapV[i] = heapV[c]; i = c; } heapK[i] = k; heapV[i] = q; return v; };
        cost[src] = 0; push(0, src);
        const done = new Uint8Array(N), max = limit || Infinity;
        while (n) {
            const t = pop();
            if (done[t]) continue;
            done[t] = 1;
            if (t !== src && stop && stop(t)) continue;
            const x = t % W.w, y = (t / W.w) | 0, c0 = cost[t];
            for (let d = 0; d < 8; d++) {
                const nx = x + DX[d], ny = y + DY[d];
                if (nx < 0 || ny < 0 || nx >= W.w || ny >= W.h) continue;
                const u = ny * W.w + nx;
                if (done[u]) continue;
                const e = enter(u, t);
                if (e === Infinity) continue;
                const c = c0 + (d & 1 ? e * 1.41 : e);
                if (c < cost[u] && c <= max) { cost[u] = c; prev[u] = t; push(c, u); }
            }
        }
        return {src, cost, prev};
    };
    FL.trace = function (f, t) { const out = []; if (f.cost[t] === Infinity) return null; while (t !== f.src) { out.push(t); t = f.prev[t]; } return out.reverse(); };

    /* ---------------------------------------------------------------- build it once */
    W.build = function () {
        if (W.ready) return W;
        const terr = W.terr = new Uint8Array(N), road = W.road = new Uint8Array(N), link = W.link = new Uint8Array(N), state = W.state = new Uint8Array(N), k = 3, hits = new Uint8Array(N);
        W.fill(k, (x, y) => { hits[((y / k) | 0) * W.w + ((x / k) | 0)]++; });
        const land = new Uint8Array(N);
        for (let i = 0; i < N; i++) land[i] = hits[i] >= 5 ? 1 : 0;

        // places: every city and town gets a tile, on dry land
        W.places = [];
        W.byId = {};
        const add = (id, d, city) => {
            const p = {id, name: d.name, city, x: Math.round(px(d.lon) - 0.5), y: Math.round(py(d.lat) - 0.5), d, size: d.size || 1};
            p.t = p.y * W.w + p.x;
            p.i = W.places.length;
            W.places.push(p); W.byId[id] = p;
            land[p.t] = 1;
            if (city) { [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(q => { const t = p.t + q[0] + q[1] * W.w; if (hits[t] > 0) land[t] = 1; }); }
        };
        Object.keys(D.CITIES).forEach(id => add(id, D.CITIES[id], true));
        Object.keys(D.TOWNS).forEach(id => add(id, D.TOWNS[id], false));
        W.big = D.BIG.map(b => { const o = {id: b.id, x: Math.round(px(b.lon) - 0.5), y: Math.round(py(b.lat) - 0.5), b}; o.t = o.y * W.w + o.x; land[o.t] = 1; return o; });

        // how far from the sea, in tiles
        const inland = W.inland = new Uint8Array(N).fill(99);
        let edge = [];
        for (let i = 0; i < N; i++) if (!land[i]) { inland[i] = 0; edge.push(i); }
        for (let d = 1; edge.length && d < 60; d++) { const next = []; edge.forEach(t => { const x = t % W.w, y = (t / W.w) | 0; for (let q = 0; q < 8; q += 2) { const nx = x + DX[q], ny = y + DY[q]; if (nx < 0 || ny < 0 || nx >= W.w || ny >= W.h) continue; const u = ny * W.w + nx; if (inland[u] === 99) { inland[u] = d; next.push(u); } } }); edge = next; }

        for (let y = 0; y < W.h; y++) for (let x = 0; x < W.w; x++) {
            const t = y * W.w + x, lon = lonOf(x + 0.5), lat = latOf(y + 0.5);
            if (!land[t]) continue;
            state[t] = W.stateOf(lon, lat);
            const n = FL.noise(x / 6.5, y / 6.5), m = FL.noise(x / 2.2 + 40, y / 2.2), wob = (n - 0.5) * 2.4;
            let k2 = T.scrub;
            const east = lon - lerpY([[-44, 146], [-37.3, 146], [-36, 148.2], [-33, 149.4], [-29, 151], [-26, 151], [-22, 147.6], [-18, 145.2], [-10, 142.6]].map(q => q), lat);  // east of the range is positive
            if (state[t] === 7) k2 = lon < 146.1 ? T.jungle : T.grass;
            else if (lat < -30.4 + wob * 0.3 && lat > -32.6 && lon > 124.3 && lon < 131.6) k2 = T.plain;
            else if (lat > -18.8 + wob && !(lon > 141.8 && east > -0.6 && lat < -14.5)) k2 = lon > 142.2 && lat > -14.8 && m > 0.45 ? T.jungle : T.savanna;
            else if (lon > 144.6 && lat > -19.4 && east > -0.75) k2 = T.jungle;
            else if (east > -0.2 && lat <= -18.8) k2 = T.grass;
            else if (lat < -36.9 + wob * 0.35 && lon > 140.4) k2 = T.grass;
            else if (lon < 116.6 + wob * 0.2 && lat < -31 && lon < 118.6) k2 = T.grass;
            else if (lon < 118.6 && lat < -34.2) k2 = T.grass;
            else if (lon > 115.5 && lon < 120 + wob && lat < -29.2 + wob * 0.6 && lat > -34.4) k2 = T.farm;
            else if (lon >= 120 && lon < 123.4 && lat < -32.9) k2 = T.farm;
            else if (lon > 134.6 && lon < 140.9 && lat < -32.7 + wob * 0.4) k2 = T.farm;
            else if (lon >= 140.9 && lat < -32.2 + wob && lat > -37.2 && lon > 142 + (lat + 37) * 1.0) k2 = T.farm;
            else if (lon > 147.2 + wob * 0.6 && lat < -25.6 && lat > -33.5 && east <= -0.2) k2 = T.farm;
            else if (lon > 147 && lon < 150.5 && lat <= -21.5 && lat > -25.6) k2 = m > 0.5 ? T.savanna : T.grass;
            if ((k2 === T.scrub || k2 === T.savanna && lat < -17.4) && blob(DUNES, lon, lat)) k2 = T.sand;
            if (k2 !== T.grass && k2 !== T.jungle && blob(LAKES, lon, lat)) k2 = T.salt;
            RIDGES.forEach(r => { const d = toSeg(r[0].map(q => [px(q[0]), py(q[1])]), x + 0.5, y + 0.5); if (d < r[1] * (0.7 + 0.7 * m)) k2 = T.peak; });
            terr[t] = k2;
        }
        W.places.forEach(p => { if (terr[p.t] === T.peak || !terr[p.t]) terr[p.t] = inland[p.t] < 5 ? T.grass : T.scrub; if (p.city) for (let q = 0; q < 8; q += 2) { const u = p.t + DX[q] + DY[q] * W.w; if (terr[u] === T.peak) terr[u] = T.grass; if (land[u] && !terr[u]) terr[u] = T.grass; } });
        W.big.forEach(o => { if (!terr[o.t] || terr[o.t] === T.peak) terr[o.t] = T.grass; });

        // roads: join the dots, keeping to dry land and preferring a road that is already there
        const tileAt = q => typeof q === 'string' ? W.byId[q].t : (() => { let x = Math.round(px(q[0]) - 0.5), y = Math.round(py(q[1]) - 0.5), best = y * W.w + x, bd = 1e9; if (terr[best] && terr[best] !== T.peak) return best; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const u = (y + j) * W.w + x + i; if (terr[u] && terr[u] !== T.peak && i * i + j * j < bd) { bd = i * i + j * j; best = u; } } return best; })();
        const lay = (a, b, type) => {
            const f = FL.flood(a, u => {
                const s = terr[u];
                if (type === 3) return s ? (u === b || W.places.some(p => p.t === u) ? 1 : 6) : 1 + hash2(u, 5) * 0.2;
                if (!s) return Infinity;
                return (road[u] && road[u] < 3 ? 0.62 : 1 + hash2(u, 3) * 0.28) + (s === T.peak ? 1.6 : s === T.salt ? 2.5 : 0) + (inland[u] === 1 ? 0.35 : 0);
            });
            const path = FL.trace(f, b);
            if (!path) return;
            let from = a;
            path.forEach(u => {
                const dx = u % W.w - from % W.w, dy = ((u / W.w) | 0) - ((from / W.w) | 0);
                for (let d = 0; d < 8; d++) if (DX[d] === dx && DY[d] === dy) { link[from] |= 1 << d; link[u] |= 1 << (d + 4 & 7); }
                from = u;
            });
            [a].concat(path).forEach(u => { if (!road[u] || type < road[u]) road[u] = type; if (terr[u] === T.peak) terr[u] = inland[u] < 8 ? T.grass : T.scrub; });
        };
        D.ROADS.forEach(r => { const type = {h: 1, t: 2, f: 3}[r[0]], stops = r.slice(1).map(tileAt); for (let i = 1; i < stops.length; i++) lay(stops[i - 1], stops[i], type); });
        // the ferry lane stays a ferry lane right up to the wharf
        W.places.forEach(p => { if (road[p.t] === 3) road[p.t] = 1; });

        // road distance between every pair of places
        const P = W.places, along = u => road[u] ? ROAD[road[u]] : Infinity;
        W.far = P.map(p => { const f = FL.flood(p.t, along); return P.map(q => f.cost[q.t]); });
        W.dist = (a, b) => W.far[W.byId[a].i][W.byId[b].i];
        W.placeAt = new Int16Array(N).fill(-1);
        P.forEach(p => { W.placeAt[p.t] = p.i; });
        W.land = land;
        W.ready = true;
        return W;
    };
    W.xy = t => [t % W.w, (t / W.w) | 0];
    W.near = (a, b) => Math.hypot(a % W.w - b % W.w, ((a / W.w) | 0) - ((b / W.w) | 0));
    W.lonOf = lonOf; W.latOf = latOf;
})(typeof globalThis !== 'undefined' ? globalThis : window);
