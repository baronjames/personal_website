/* The race itself. No drawing in here, so whole championships can be run headless.
 *   R.buildWorld(track)  surfaces, racing line and obstacles for a track
 *   new R.Race(options)  step(dt, input) advances it and fills race.ev with things that happened */
(function (root) {
    'use strict';
    const R = root.R = root.R || {};
    const S = R.S, TAU = Math.PI * 2;
    const clamp = R.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
    const wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
    R.wrap = wrap;
    R.rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
    const hash2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
    /* Smooth value noise, 0 to 1. */
    R.noise = (x, y) => {
        const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
        const a = hash2(x0, y0), b = hash2(x0 + 1, y0), c = hash2(x0, y0 + 1), d = hash2(x0 + 1, y0 + 1);
        return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
    R.hash2 = hash2;

    /* ================================================================ world */
    const STEP = 4;                                              // pixels between path samples
    const makePath = R.makePath = function (pts) {
        const raw = [], n = pts.length;
        for (let i = 0; i < n; i++) {
            const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
            for (let k = 0; k < 40; k++) {
                const t = k / 40, t2 = t * t, t3 = t2 * t;
                raw.push([0, 1].map(q => 0.5 * (2 * p1[q] + (p2[q] - p0[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * t2 + (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * t3)));
            }
        }
        let len = 0;
        const acc = [0];
        for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; len += Math.hypot(b[0] - a[0], b[1] - a[1]); acc.push(len); }
        const N = Math.floor(len / STEP), x = new Float32Array(N), y = new Float32Array(N), nx = new Float32Array(N), ny = new Float32Array(N), ang = new Float32Array(N);
        for (let i = 0, j = 0; i < N; i++) {
            const d = i * len / N;
            while (acc[j + 1] < d) j++;
            const a = raw[j], b = raw[(j + 1) % raw.length], f = (d - acc[j]) / (acc[j + 1] - acc[j] || 1);
            x[i] = a[0] + (b[0] - a[0]) * f; y[i] = a[1] + (b[1] - a[1]) * f;
        }
        // take the kinks out of tight corners
        for (let it = 0; it < 150; it++) for (const v of [x, y]) { let prev = v[N - 1]; const first = v[0]; for (let i = 0; i < N; i++) { const cur = v[i], next = i + 1 < N ? v[i + 1] : first; v[i] = cur * 0.5 + (prev + next) * 0.25; prev = cur; } }
        for (let i = 0; i < N; i++) { const a = (i + N - 2) % N, b = (i + 2) % N, h = Math.atan2(y[b] - y[a], x[b] - x[a]); ang[i] = h; nx[i] = -Math.sin(h); ny[i] = Math.cos(h); }
        return {N, len, x, y, nx, ny, ang};
    };
    /* Pull the line tight inside the road, then work out how sharp it still is. */
    function racingLine(p, room) {
        const N = p.N, o = new Float32Array(N), k = 14;
        for (let it = 0; it < 420; it++) {
            for (let i = it % 2; i < N; i += 2) {
                const a = (i + N - k) % N, b = (i + k) % N;
                const mx = (p.x[a] + p.nx[a] * o[a] + p.x[b] + p.nx[b] * o[b]) / 2, my = (p.y[a] + p.ny[a] * o[a] + p.y[b] + p.ny[b] * o[b]) / 2;
                const want = (mx - p.x[i]) * p.nx[i] + (my - p.y[i]) * p.ny[i];
                o[i] = clamp(o[i] + (want - o[i]) * 0.5, -room, room);
            }
        }
        const s = new Float32Array(N), rad = new Float32Array(N);
        for (let i = 0; i < N; i++) { let t = 0; for (let j = -6; j <= 6; j++) t += o[(i + j + N) % N]; s[i] = t / 13; }
        const X = i => p.x[i] + p.nx[i] * s[i], Y = i => p.y[i] + p.ny[i] * s[i];
        for (let i = 0; i < N; i++) {
            const a = (i + N - 11) % N, b = (i + 11) % N, h1 = Math.atan2(Y(i) - Y(a), X(i) - X(a)), h2 = Math.atan2(Y(b) - Y(i), X(b) - X(i)), d = Math.abs(wrap(h2 - h1));
            rad[i] = d < 0.002 ? 1e5 : Math.hypot(X(b) - X(a), Y(b) - Y(a)) / 2 / d;
        }
        p.line = s; p.rad = rad;
    }

    R.STREETS = ['Wattle', 'Banksia', 'Galah', 'Magpie', 'Boomer', 'Lamington', 'Thong', 'Esky', 'Snag', 'Ute', 'Hoist'];

    R.buildWorld = function (t, seed) {
        const rnd = R.rng(seed || 11), w = t.w, h = t.h, dist = new Uint8Array(w * h).fill(255), idx = new Uint16Array(w * h), surf = new Uint8Array(w * h);
        const W = {t, w, h, dist, idx, surf, hw: t.hw, solids: [], decor: [], cones: [], holes: [], spots: [], roads: []};
        const reach = Math.min(250, t.hw + 30);
        const stamp = (cx, cy, i) => {
            const x0 = Math.max(0, Math.floor(cx - reach)), x1 = Math.min(w - 1, Math.ceil(cx + reach)), y0 = Math.max(0, Math.floor(cy - reach)), y1 = Math.min(h - 1, Math.ceil(cy + reach));
            for (let y = y0; y <= y1; y++) {
                const dy = y - cy, m = y * w;
                for (let x = x0; x <= x1; x++) { const dx = x - cx, d2 = dx * dx + dy * dy, q = dist[m + x]; if (d2 < q * q) { dist[m + x] = Math.sqrt(d2); idx[m + x] = i; } }
            }
        };
        if (t.grid) {
            const xs = [130, 460, 790, 1110, 1440, 1770], ys = [130, 440, 750, 1060, 1370], cut = new Set(['h1-2', 'h3-1', 'v2-3', 'v4-0', 'h2-4']);
            W.xs = xs; W.ys = ys;
            ys.forEach((y, j) => xs.slice(1).forEach((x, i) => { if (!cut.has('h' + j + '-' + i)) W.roads.push([xs[i], y, x, y, j]); }));
            xs.forEach((x, i) => ys.slice(1).forEach((y, j) => { if (!cut.has('v' + i + '-' + j)) W.roads.push([x, ys[j], x, y, 5 + i]); }));
            W.roads.forEach((r, k) => { const L = Math.hypot(r[2] - r[0], r[3] - r[1]); for (let d = 0; d <= L; d += 6) stamp(r[0] + (r[2] - r[0]) * d / L, r[1] + (r[3] - r[1]) * d / L, r[0] === r[2] ? 1 : 0); });
        } else {
            const p = W.path = makePath(t.pts);
            for (let i = 0; i < p.N; i += 2) stamp(p.x[i], p.y[i], i);
            racingLine(p, t.hw - 15);
            p.start = Math.floor((t.start || 0) * p.N);
        }

        const P = W.path, road = S[t.road], off = S[t.off];
        const deep = t.water || (() => false);
        for (let y = 0, m = 0; y < h; y++) for (let x = 0; x < w; x++, m++) surf[m] = dist[m] <= t.hw ? road : deep(x, y) ? S.deep : off;
        W.at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? off : surf[(y | 0) * w + (x | 0)];
        W.near = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 255 : dist[(y | 0) * w + (x | 0)];

        (t.patches || []).forEach(q => {
            const i = Math.floor(q[0] * P.N) % P.N, cx = P.x[i] + P.nx[i] * q[1], cy = P.y[i] + P.ny[i] * q[1], r = q[2], s = S[q[3]];
            for (let y = Math.floor(cy - r * 1.4); y < cy + r * 1.4; y++) for (let x = Math.floor(cx - r * 1.4); x < cx + r * 1.4; x++) {
                if (x < 0 || y < 0 || x >= w || y >= h) continue;
                const a = Math.atan2(y - cy, x - cx), e = r * (0.72 + 0.5 * R.noise(Math.cos(a) * 1.7 + i, Math.sin(a) * 1.7 + 9));
                if (Math.hypot(x - cx, y - cy) < e) surf[y * w + x] = s;
            }
        });

        // walls: everywhere in the warehouse, beside water on a bridge
        if (P) {
            W.rail = new Uint8Array(P.N);
            if (t.rails === 'all') W.rail.fill(1);
            else if (t.rails === 'water') for (let i = 0; i < P.N; i++) for (const s of [-1, 1]) if (W.at(P.x[i] + P.nx[i] * s * (t.hw + 10), P.y[i] + P.ny[i] * s * (t.hw + 10)) === S.deep) for (let j = -8; j <= 8; j++) W.rail[(i + j + P.N) % P.N] = 1;
        }

        /* ---- scenery */
        const free = (x, y, r, gap) => {
            if (x < r + 4 || y < r + 4 || x > w - r - 4 || y > h - r - 4) return false;
            for (let a = 0; a < 8; a++) { const qx = x + Math.cos(a * TAU / 8) * r, qy = y + Math.sin(a * TAU / 8) * r; if (W.near(qx, qy) < t.hw + gap || W.at(qx, qy) === S.deep) return false; }
            return W.near(x, y) >= t.hw + gap && W.at(x, y) !== S.deep && !W.solids.some(o => Math.hypot(o.x - x, o.y - y) < r + (o.r || Math.hypot(o.w, o.h) / 2) + 3);
        };
        const put = (kind, n, r, o) => {
            o = o || {};
            for (let i = 0, g = 0; i < n && g < n * 14; g++) {
                const x = rnd() * w, y = rnd() * h, s = o.vary ? r * (0.75 + rnd() * o.vary) : r;
                if (!free(x, y, s, o.gap || 10)) continue;
                const q = {x: x | 0, y: y | 0, r: s, kind, v: rnd()};
                if (o.w) { q.w = o.w[0] + rnd() * (o.w[1] - o.w[0]) | 0; q.h = o.h[0] + rnd() * (o.h[1] - o.h[0]) | 0; if (!free(x, y, Math.hypot(q.w, q.h) / 2, o.gap || 10)) continue; delete q.r; }
                (o.soft ? W.decor : W.solids).push(q);
                i++;
            }
        };
        ({
            sheds() { put('shed', 34, 50, {w: [90, 170], h: [60, 110]}); put('container', 50, 20, {w: [38, 40], h: [13, 14]}); put('tree', 70, 9, {vary: 0.5}); put('tuft', 200, 3, {soft: true}); },
            farm() { put('barn', 9, 40, {w: [60, 90], h: [40, 60]}); put('tank', 8, 12); put('tree', 70, 10, {vary: 0.6}); put('bale', 60, 7); put('tuft', 260, 3, {soft: true}); },
            bush() { put('barn', 5, 40, {w: [50, 70], h: [40, 50]}); put('tree', 190, 11, {vary: 0.6}); put('rock', 40, 8, {vary: 0.7}); put('tuft', 260, 3, {soft: true}); },
            opal() { put('mullock', 95, 14, {vary: 0.6}); put('barn', 10, 30, {w: [36, 56], h: [30, 44]}); put('rock', 40, 7, {vary: 0.7}); put('spinifex', 220, 3, {soft: true}); },
            saltbush() { put('tree', 26, 9, {vary: 0.4, gap: 40}); put('rock', 40, 7, {vary: 0.6, gap: 26}); put('spinifex', 900, 3, {soft: true}); put('barn', 6, 30, {w: [50, 80], h: [34, 50]}); },
            desert() { put('redrock', 70, 13, {vary: 0.9}); put('tree', 80, 9, {vary: 0.5}); put('spinifex', 500, 3, {soft: true}); put('barn', 7, 30, {w: [40, 66], h: [34, 50]}); },
            jungle() { put('palm', 200, 8, {vary: 0.5}); put('tree', 150, 11, {vary: 0.6}); put('mound', 40, 8, {vary: 0.6}); put('tuft', 300, 3, {soft: true}); },
            towers() { put('tower', 60, 60, {w: [80, 150], h: [80, 140]}); put('car', 60, 9, {w: [17, 18], h: [9, 10]}); put('tree', 90, 8, {vary: 0.3}); },
            pines() { put('pine', 300, 9, {vary: 0.7}); put('rock', 50, 8, {vary: 0.7}); put('barn', 4, 30, {w: [44, 60], h: [34, 44]}); put('drift', 240, 4, {soft: true}); },
            camp() { put('parked', 40, 15, {w: [28, 30], h: [13, 14]}); put('tent', 46, 9); put('tree', 90, 10, {vary: 0.5}); put('barn', 3, 30, {w: [60, 80], h: [30, 40]}); put('tuft', 200, 3, {soft: true}); },
            racks() { put('rack', 40, 40, {w: [80, 120], h: [16, 18], gap: 6}); put('pallets', 70, 9, {w: [14, 16], h: [14, 16], gap: 6}); },
            houses() {
                for (let i = 0; i < W.xs.length - 1; i++) for (let j = 0; j < W.ys.length - 1; j++) {
                    const x0 = W.xs[i], x1 = W.xs[i + 1], y0 = W.ys[j], y1 = W.ys[j + 1], n = 4;
                    for (let k = 0; k < n; k++) for (const s of [0, 1]) {
                        const hx = x0 + (x1 - x0) * (k + 0.5) / n, hy = s ? y1 - 82 : y0 + 82;
                        if (W.near(hx, s ? y1 - 34 : y0 + 34) > 60) continue;
                        W.solids.push({x: hx | 0, y: hy | 0, w: 46 + rnd() * 10 | 0, h: 32 + rnd() * 8 | 0, kind: 'house', v: rnd()});
                        W.spots.push({x: hx, y: s ? y1 - 14 : y0 + 14, hx, hy, name: 1 + Math.floor(rnd() * 98) + ' ' + R.STREETS[s ? j + 1 : j] + ' St'});
                    }
                }
                put('tree', 150, 8, {vary: 0.5, gap: 8}); put('tuft', 200, 3, {soft: true, gap: 4});
            }
        })[t.scatter]();
        if (P) {
            for (let i = 0; i < (t.cones || 0); i++) {
                const k = rnd() * P.N | 0, s = rnd() < 0.5 ? -1 : 1, d = t.hw - 5 - rnd() * 4;
                if (Math.abs((k - P.start + P.N) % P.N - P.N) > 40) W.cones.push({x: P.x[k] + P.nx[k] * d * s, y: P.y[k] + P.ny[k] * d * s});
            }
            for (let i = 0; i < (t.holes || 0); i++) {
                const k = ((i / t.holes + rnd() * 0.02) * P.N | 0) % P.N, s = rnd() < 0.5 ? -1 : 1, d = t.hw + (rnd() < 0.25 && Math.abs(P.line[k] - s * t.hw) > 56 ? -10 : 12 + rnd() * 40), q = {x: P.x[k % P.N] + P.nx[k % P.N] * d * s, y: P.y[k % P.N] + P.ny[k % P.N] * d * s, r: 9};
                const from = (k - P.start + P.N) % P.N;
                if (from > 60 && from < P.N - 100 && !W.solids.some(o => Math.hypot(o.x - q.x, o.y - q.y) < 40)) W.holes.push(q);
            }
        }
        // a coarse grid so collisions only look at nearby things
        const G = 96, gw = Math.ceil(w / G), cells = {};
        W.solids.forEach(o => { const rx = (o.r || o.w / 2) + 16, ry = (o.r || o.h / 2) + 16; for (let a = Math.floor((o.x - rx) / G); a <= Math.floor((o.x + rx) / G); a++) for (let b = Math.floor((o.y - ry) / G); b <= Math.floor((o.y + ry) / G); b++) (cells[b * gw + a] = cells[b * gw + a] || []).push(o); });
        const none = [];
        W.solidsAt = (x, y) => cells[Math.floor(y / G) * gw + Math.floor(x / G)] || none;
        return W;
    };

    /* ================================================================ what a truck can do */
    R.makeSpec = function (truck, o) {
        o = o || {};
        const u = o.ups || {}, f = o.freight, pallets = f ? o.pallets || 0 : 0, pace = o.pace || 1, tyre = o.tyre || R.TYRES[1];
        const tare = o.trailers && o.trailers.length ? 5 + o.trailers.length : 0, tonnes = pallets * (f ? f.t : 0), load = tonnes + tare;
        const lv = k => u[k] || 0, perks = o.perks || {};
        return {
            acc: (29 + truck.power * 6.4) * (1 + 0.07 * lv('engine') + 0.015 * lv('gearbox')) * pace / (1 + load / (27 + truck.power * 3)),
            top: (112 + truck.top * 10.2) * (1 + 0.028 * lv('engine')) * (0.5 + pace / 2) * (1 - load * 0.0021) * (perks.mattress ? 0.96 : 1),
            grip: (0.84 + truck.grip * 0.03) * (1 + 0.032 * lv('tyres')) * (0.72 + pace * 0.28) / (1 + load / 140),
            brake: 150 / (1 + load / 95), shift: 0.34 * Math.pow(0.7, lv('gearbox')), mass: (7 + truck.tough * 0.5 + load * 0.55) * (1 + 0.06 * lv('bullbar')),
            tough: 1 / (0.55 + truck.tough * 0.09) * Math.pow(0.83, lv('bullbar')) * (perks.mattress ? 0.8 : 1), ram: 1 + 0.12 * lv('bullbar'),
            susp: Math.pow(0.8, lv('suspension')), climb: 0.05 * lv('suspension'), strap: Math.pow(0.84, lv('straps')),
            hard: tyre.hard, loose: tyre.loose, trait: truck.trait, turn: o.forklift ? 13 : 32, yaw: o.forklift ? 3.6 : 2.35, load, tonnes,
            len: o.forklift ? 14 : truck.len || 23, wid: o.forklift ? 9 : truck.wid || 12, gears: o.forklift ? 2 : 6
        };
    };
    /* Trailer lengths for a number of pallets. */
    R.rig = pallets => pallets <= 0 ? [] : pallets > 26 ? [24, 31] : [pallets > 22 ? 39 : 34];

    /* ================================================================ the race */
    const Race = R.Race = function (o) {
        this.o = o; this.w = o.world; this.mode = o.mode || 'race'; this.laps = o.laps || o.world.t.laps || 3;
        this.rnd = R.rng(o.seed || 5);
        this.t = -3.6; this.ev = []; this.trucks = []; this.animals = []; this.movers = []; this.drops = []; this.slicks = []; this.pickups = [];
        this.over = false; this.done = 0; this.score = 0; this.chain = 0; this.chainT = 0; this.windV = 0; this.animalIn = 6;
        this.cones = this.w.cones.map(c => ({x: c.x, y: c.y, vx: 0, vy: 0, a: 0, hit: false}));
        const P = this.w.path;
        (o.entrants || []).forEach((e, i) => this.trucks.push(this.make(e, i)));
        this.me = this.trucks.find(t => !t.ai) || this.trucks[0];
        if (P && this.w.t.coffee) for (let i = 0; i < this.w.t.coffee + 2; i++) this.pickups.push(this.placePickup({kind: i < this.w.t.coffee ? 'coffee' : i === this.w.t.coffee ? 'tools' : 'cash', wait: 0}, (i + 0.5) / (this.w.t.coffee + 2)));
        if (this.mode === 'caravan') { this.clock = 90; for (let i = 0; i < 19; i++) this.movers.push(this.newVan({}, (i + 1) / 20)); }
        if (this.mode === 'endurance') { this.clock = 24; this.gate = 0; this.gates = 6; this.best = 1; }
        if (this.mode === 'express') this.startExpress();
    };
    const pr = Race.prototype;
    pr.say = function (t, d) { this.ev.push(Object.assign({t}, d)); };

    pr.make = function (e, i) {
        const P = this.w.path, v = {
            n: i, id: e.id, name: e.name, ai: !!e.ai, style: e.style, skill: e.skill || 1, spec: e.spec, look: e.look, col: e.col,
            vx: 0, vy: 0, om: 0, st: 0, gear: 1, shift: 0, rpm: 0, cond: e.cond === undefined ? 1 : e.cond, coffees: e.coffees || 0, boost: 0, stun: 0, tow: 0, slide: 0,
            lap: 0, cp: 7, idx: 0, fin: 0, hits: 0, honks: 0, used: 0, tolls: 0, lat: 0, off: 0, stuck: 0, aim: 0, rocket: 1, cashed: 0, bump: 0,
            cargo: e.freight ? {f: e.freight, pallets: e.pallets, cond: 1, value: 1, broken: 0} : null, stack: e.stack || 0, stress: 0, trailers: []
        };
        const back = 12 + (e.grid === undefined ? i : e.grid) * (this.mode === 'forklift' ? 9 : 15), side = (e.grid === undefined ? i : e.grid) % 2 ? 1 : -1;
        if (P) {
            const k = (P.start - back + P.N) % P.N, s = this.mode === 'race' || this.mode === 'forklift' ? side * this.w.hw * 0.42 : 0;
            v.x = P.x[k] + P.nx[k] * s; v.y = P.y[k] + P.ny[k] * s; v.a = P.ang[k]; v.idx = k;
            v.aim = s;
        } else { v.x = this.w.xs[2] + 60; v.y = this.w.ys[2]; v.a = 0; }
        (e.trailers || []).forEach(L => this.hook(v, L));
        return v;
    };
    pr.hook = function (v, L) {
        const last = v.trailers[v.trailers.length - 1], h = last ? {x: last.x - Math.cos(last.a) * 7, y: last.y - Math.sin(last.a) * 7} : this.hitch(v), a = last ? last.a : v.a;
        v.trailers.push({len: L, a, x: h.x - Math.cos(a) * L, y: h.y - Math.sin(a) * L, hx: h.x, hy: h.y});
    };
    pr.hitch = v => ({x: v.x - Math.cos(v.a) * v.spec.len * 0.3, y: v.y - Math.sin(v.a) * v.spec.len * 0.3});

    pr.placePickup = function (p, frac) {
        const P = this.w.path, k = Math.floor((frac === undefined ? this.rnd() : frac) * P.N + this.rnd() * 40) % P.N, s = (this.rnd() - 0.5) * 1.5 * this.w.hw;
        p.x = P.x[k] + P.nx[k] * s; p.y = P.y[k] + P.ny[k] * s;
        return p;
    };

    /* Where a truck is on the path, looking only near where it was. */
    pr.locate = function (v) {
        const P = this.w.path;
        if (!P) return;
        let best = 1e9, bi = v.idx;
        for (let j = -14; j <= 22; j++) { const i = (v.idx + j + P.N) % P.N, dx = v.x - P.x[i], dy = v.y - P.y[i], d = dx * dx + dy * dy; if (d < best) { best = d; bi = i; } }
        if (best > 190 * 190) for (let i = 0; i < P.N; i += 3) {
            const dx = v.x - P.x[i], dy = v.y - P.y[i], d = dx * dx + dy * dy, seg = Math.floor(i * 8 / P.N), here = Math.floor(v.idx * 8 / P.N);
            if (d < best * 0.6 && (seg === here || seg === (here + 1) % 8)) { best = d; bi = i; }
        }
        v.idx = bi;
        v.off = (v.x - P.x[bi]) * P.nx[bi] + (v.y - P.y[bi]) * P.ny[bi];
        const rel = (bi - P.start + P.N) % P.N, seg = Math.floor(rel * 8 / P.N);
        if (seg === (v.cp + 1) % 8) {
            v.cp = seg;
            if (seg === 0) {
                v.lap++;
                const lapT = this.t - (v.lapAt || 0);
                if (v.lap > 1) { v.last = lapT; if (!v.bestLap || lapT < v.bestLap) v.bestLap = lapT; }
                v.lapAt = this.t;
                if (v.lap > this.laps && (this.mode === 'race' || this.mode === 'forklift')) this.finish(v);
                else this.say('lap', {v, lap: v.lap, time: lapT});
            }
        }
        v.rel = rel;
        v.prog = (v.lap - 1) * P.N + rel;
        const face = Math.cos(wrap(v.a - P.ang[bi]));
        v.wrong = face < -0.5 && Math.hypot(v.vx, v.vy) > 30 ? (v.wrong || 0) + 1 / 60 : 0;
    };
    pr.finish = function (v) {
        if (v.fin) return;
        v.fin = this.t;
        v.pos = this.trucks.filter(q => q.fin && q !== v).length + 1;
        this.say('finish', {v, pos: v.pos});
    };
    pr.order = function () {
        return this.trucks.slice().sort((a, b) => a.fin && b.fin ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : (b.prog || 0) - (a.prog || 0));
    };

    /* ---------------------------------------------------------------- damage */
    pr.hurtCargo = function (v, amount, cause) {
        const c = v.cargo;
        if (v.stack && cause !== 'rough') { v.stress += amount * (cause === 'corner' ? 2.6 : 8); if (v.stress > 1) { v.stress = 0; this.dropBox(v); } }
        if (!c || !c.f.frag || c.cond <= 0) return;
        const d = amount * c.f.frag * 0.1 * v.spec.strap;
        c.cond = Math.max(0, c.cond - d);
        const broken = Math.floor((1 - c.cond) * c.pallets + 0.001);
        if (broken > c.broken) {
            const n = broken - c.broken;
            c.broken = broken;
            this.say('broke', {v, n, cause});
            if (c.f.quirk === 'leak') { const t = v.trailers[v.trailers.length - 1]; if (t) this.slicks.push({x: t.x, y: t.y, r: 17, life: 24, from: v}); }
            if (c.f.quirk === 'bees') {
                let best = null, bd = 300;
                this.trucks.forEach(q => { const d2 = Math.hypot(q.x - v.x, q.y - v.y); if (q !== v && !q.fin && d2 < bd) { bd = d2; best = q; } });
                if (best) { best.stun = 2.6; this.say('bees', {v, at: best}); }
            }
        }
        if (c.f.quirk === 'bang' && c.cond < 0.5 && !c.lit) { c.lit = true; c.cond = 0; c.broken = c.pallets; v.boost = 6; this.say('bang', {v}); }
    };
    pr.dropBox = function (v) {
        if (v.stack <= 0) return;
        v.stack--;
        const s = v.lat > 0 ? 1 : -1;
        this.drops.push({x: v.x + Math.cos(v.a) * 9 - Math.sin(v.a) * 9 * s, y: v.y + Math.sin(v.a) * 9 + Math.cos(v.a) * 9 * s, a: this.rnd() * 6, life: 40});
        this.say('box', {v});
    };
    pr.hurtTruck = function (v, amount) {
        const was = v.cond;
        v.cond = Math.max(0, v.cond - amount * v.spec.tough * (v.ai ? 0.45 : 1));
        if (was > 0.25 && v.cond <= 0.25) this.say('smoke', {v});
    };
    pr.reset = function (v, why) {
        const P = this.w.path;
        v.tow = 1.5; v.vx = v.vy = v.om = v.st = 0; v.stuck = 0; v.boost = 0;
        this.say('tow', {v, why, x: v.x, y: v.y});
        if (P) { const k = v.idx, s = clamp(v.off, -this.w.hw * 0.4, this.w.hw * 0.4); v.x = P.x[k] + P.nx[k] * s; v.y = P.y[k] + P.ny[k] * s; v.a = P.ang[k]; }
        const L = v.trailers.map(t => t.len);
        v.trailers = [];
        L.forEach(q => this.hook(v, q));
        if (why !== 'stuck') this.hurtCargo(v, 0.12, 'fall');
    };

    /* ---------------------------------------------------------------- driving */
    pr.drive = function (v, inp, dt) {
        const sp = v.spec, sf = R.SURF[this.w.at(v.x, v.y)], sid = sf.id;
        if (v.tow > 0) { v.tow -= dt; return; }
        if (v.stun > 0) v.stun -= dt;
        // how the ground treats this truck
        let cap = sf.cap, rough = sf.rough, grip = sf.grip * (sf.loose ? sp.loose : sp.hard);
        if (cap < 0.9) cap = Math.min(0.92, cap + sp.climb);
        if (sp.trait === 'sweep' && ['mud', 'sand', 'water', 'snow', 'gravel'].includes(sid)) { cap = Math.max(cap, 0.88); grip = Math.max(grip, 0.85); }
        if (sp.trait === 'mow' && ['grass', 'scrub'].includes(sid)) { cap = 0.97; grip = Math.max(grip, 0.84); rough *= 0.5; }
        if (this.w.t.rain && !sf.loose) grip *= 0.85;
        for (const s of this.slicks) if (s.from !== v && (v.x - s.x) * (v.x - s.x) + (v.y - s.y) * (v.y - s.y) < s.r * s.r) { grip *= 0.35; if (!v.slicked) { v.slicked = 1; this.say('slick', {v}); } }
        const c0 = Math.cos(v.a), s0 = Math.sin(v.a);
        let vf = v.vx * c0 + v.vy * s0, vl = -v.vx * s0 + v.vy * c0;
        const boost = v.boost > 0, weak = (v.cond < 0.25 ? 0.6 + v.cond * 1.6 : 1) * (v.stun > 0 ? 0.55 : 1), band = 1 + 0.055 * (v.band || 0), top = sp.top * cap * weak * band * (boost ? 1.3 : 1);

        // gearbox
        const g = clamp(1 + Math.floor(Math.abs(vf) / sp.top * sp.gears * 1.02), 1, sp.gears);
        if (g !== v.gear) { if (g > v.gear) { v.shift = sp.shift; if (!v.ai) this.say('shift', {v}); } v.gear = g; }
        v.rpm = clamp((Math.abs(vf) / sp.top * sp.gears - (v.gear - 1)) * 0.75 + 0.25, 0.12, 1.1);
        let a = 0;
        const traction = Math.min(1, 0.45 + grip * 0.55);
        if (v.shift > 0) v.shift -= dt;
        else if (inp.gas > 0 && vf < top) a = sp.acc * inp.gas * (1 - vf / top) * 1.35 * traction * (boost ? 2 : 1);
        if (inp.brake > 0) a = vf > 4 ? -sp.brake * inp.brake * Math.min(1, grip + 0.15) : vf > -42 ? -46 : 0;
        else if (!inp.gas) a -= clamp(vf, -1, 1) * 20;
        if (vf > top) a -= Math.min(130, (vf - top) * 3.2);
        vf += a * dt;
        if (!inp.gas && !inp.brake && Math.abs(vf) < 1.5) vf = 0;
        v.braking = inp.brake > 0 && vf > 6;
        v.rev = vf < -4;

        // steering: limited by the wheel at low speed and by the tyres at high speed
        const latMax = 152 * sp.grip * grip, av = Math.abs(vf);
        v.st += (clamp(inp.steer + (sp.trait === 'pull' ? -0.09 : 0), -1, 1) - v.st) * Math.min(1, dt * 13);
        const want = v.st * Math.min(av / sp.turn, sp.yaw, 1.22 * latMax / Math.max(av, 1)) * (vf < 0 ? -1 : 1);
        v.om += (want - v.om) * Math.min(1, dt * 11);
        // a loaded trailer pushing a bent rig
        const t0 = v.trailers[0];
        if (t0) {
            const fold = wrap(v.a - t0.a), push = Math.min(1, sp.load / 40);
            if (v.braking && Math.abs(fold) > 0.35 && av > 55) { v.om += Math.sign(fold) * push * 2.6 * dt * (Math.abs(fold) - 0.2); if (Math.abs(fold) > 0.95 && !v.jack) { v.jack = 1; this.say('jack', {v}); this.hurtCargo(v, 0.05, 'corner'); } }
            if (Math.abs(fold) < 0.5) v.jack = 0;
            if (v.cargo && v.cargo.f.quirk === 'slosh') { v.slosh = (v.slosh || 0) + ((v.lat / 150 - (v.slosh || 0)) * 3.2) * dt; v.om -= (v.lat / 150 - v.slosh) * push * 1.5 * dt; }
        }
        v.a = wrap(v.a + v.om * dt);
        const c = Math.cos(v.a), s = Math.sin(v.a);
        // keep the momentum in the world, let the tyres turn it
        const wx = c0 * vf - s0 * vl, wy = s0 * vf + c0 * vl;
        vf = wx * c + wy * s; vl = -wx * s + wy * c;
        const bite = latMax * dt * 1.02;
        const cut = clamp(vl, -bite, bite);
        vl -= cut;
        v.lat += (cut / dt - v.lat) * Math.min(1, dt * 10);
        v.slide = Math.abs(vl);
        if (v.slide > 10) vf -= Math.sign(vf) * Math.min(Math.abs(vf), v.slide * 0.9 * dt);
        v.vx = vf * c - vl * s; v.vy = vf * s + vl * c; v.vf = vf;
        // crosswind catches empty trailers
        if (this.windV && t0) { const k = this.windV * 34 / (1 + sp.tonnes / 9); v.y += k * dt; }
        v.x += v.vx * dt; v.y += v.vy * dt;
        this.drag(v);

        // what the freight thinks
        const lat = Math.abs(v.lat), tol = 102;
        if (lat > tol) this.hurtCargo(v, (lat - tol) / tol * 0.075 * dt * 1.6, 'corner');
        if (rough > 0 && av > 30) { const q = rough * sp.susp * Math.pow(av / 150, 2); this.hurtCargo(v, q * 0.0085 * dt * 6 / 6, 'rough'); v.bump += (q - v.bump) * Math.min(1, dt * 5); if (v.cargo && v.cargo.f.quirk === 'notes' && this.rnd() < q * dt * 6) this.say('note', {v}); }
        else v.bump *= 1 - Math.min(1, dt * 5);
        const cg = v.cargo;
        if (cg && this.t > 0 && !v.fin) {
            if (cg.f.quirk === 'melt') cg.value = Math.max(0.15, cg.value - dt * 0.0036);
            if (cg.f.quirk === 'spoil' && sp.trait !== 'prawn') { let k = 0.0021; this.trucks.forEach(q => { if (q.id === 'ibis' && Math.hypot(q.x - v.x, q.y - v.y) < 90) k = 0.02; }); cg.value = Math.max(0.15, cg.value - dt * k); }
        }
        if (v.boost > 0) v.boost -= dt;
        if (sp.trait === 'rocket') v.rocket = Math.min(1, v.rocket + dt / 9);
        if (inp.boost && !v.boostHeld && v.boost <= 0) {
            if (sp.trait === 'rocket' && v.rocket >= 1) { v.rocket = 0; v.boost = 1.7; this.say('boost', {v, rocket: true}); }
            else if (v.coffees > 0) { v.coffees--; v.used++; v.boost = 2.1; this.say('boost', {v}); }
        }
        v.boostHeld = inp.boost;
        if (inp.horn && !v.hornHeld) this.honk(v);
        v.hornHeld = inp.horn;
        if (sid === 'deep') { v.wet = (v.wet || 0) + dt; if (v.wet > 0.12) { v.wet = 0; this.say('splash', {v, x: v.x, y: v.y}); this.reset(v, 'water'); } } else v.wet = 0;
        for (const q of this.w.holes) if ((v.x - q.x) * (v.x - q.x) + (v.y - q.y) * (v.y - q.y) < 64) { this.reset(v, 'hole'); break; }
        if (sf.loose && av > 60 && !v.ai) v.dust = sid; else v.dust = av > 60 && sf.loose ? sid : null;
    };
    pr.drag = function (v) {
        let h = this.hitch(v), prev = v.a;
        for (const t of v.trailers) {
            const dx = h.x - t.x, dy = h.y - t.y;
            let a = Math.atan2(dy, dx);
            const f = wrap(prev - a);
            if (Math.abs(f) > 1.75) a = wrap(prev - Math.sign(f) * 1.75);          // it only folds so far
            t.a = a; t.x = h.x - Math.cos(a) * t.len; t.y = h.y - Math.sin(a) * t.len; t.hx = h.x; t.hy = h.y;
            h = {x: t.x - Math.cos(a) * 7, y: t.y - Math.sin(a) * 7};
            prev = a;
        }
    };
    pr.honk = function (v) {
        v.honks++;
        this.say('honk', {v});
        this.animals.forEach(q => { if (!q.gone && Math.hypot(q.x - v.x, q.y - v.y) < 190) { q.vx *= 1.9; q.vy *= 1.9; q.gone = 0; } });
        if (v.spec.trait === 'chime' && !(v.chimeT > this.t)) { v.chimeT = this.t + 7; this.trucks.forEach(q => { if (q !== v && Math.hypot(q.x - v.x, q.y - v.y) < 210) q.stun = 2.4; }); this.say('chime', {v}); }
    };

    /* ---------------------------------------------------------------- the other drivers */
    pr.think = function (v, dt) {
        const P = this.w.path, w = this.w, sp = v.spec, inp = v.inp = v.inp || {gas: 1, brake: 0, steer: 0};
        const av = Math.hypot(v.vx, v.vy), grip = R.SURF[w.at(v.x, v.y)].grip;
        // mind the traffic: move over for anything slower just ahead
        let shift = 0;
        for (const q of this.trucks) {
            if (q === v) continue;
            const gap = ((q.idx - v.idx + P.N + P.N / 2) % P.N - P.N / 2) * STEP, side = q.off - v.off;
            const tail = q.trailers.reduce((n, t) => n + t.len + 7, 0);
            if (gap > -10 && gap < 90 + tail && Math.abs(side) < 26 && (q.vf || 0) < av + 25) shift += (side > 0 ? -1 : 1) * 26 * (1 - Math.max(0, gap - tail) / 100);
            if (v.style === 'ram' && !q.ai && gap > -34 && gap < 26 && Math.abs(side) < 46) shift += Math.sign(side) * 34;
            if (v.style === 'block' && !q.ai && gap < -20 && gap > -140) shift += clamp(side, -24, 24);
        }
        for (const q of this.drops) if (Math.hypot(q.x - v.x, q.y - v.y) < 70) shift += (((q.x - v.x) * -Math.sin(v.a) + (q.y - v.y) * Math.cos(v.a)) > 0 ? -1 : 1) * 14;
        if (v.style === 'wild') shift += Math.sin(this.t * 1.3 + v.n) * 14;
        const ahead = Math.round((26 + av * 0.34) / STEP), k = (v.idx + ahead) % P.N, room = w.hw - 11;
        const target = clamp(P.line[k] + clamp(shift, -44, 44), -room, room);
        v.aim += clamp(target - v.aim, -70 * dt, 70 * dt);
        const tx = P.x[k] + P.nx[k] * v.aim, ty = P.y[k] + P.ny[k] * v.aim, diff = wrap(Math.atan2(ty - v.y, tx - v.x) - v.a);
        inp.steer = clamp(diff * 2.6, -1, 1);
        // brake early enough for the sharpest thing coming up
        const latMax = 152 * sp.grip * v.skill * v.skill * 0.97;
        let limit = 999;
        for (let j = 2; j < 60; j += 3) {
            const i = (v.idx + j) % P.N, g = R.SURF[w.at(P.x[i] + P.nx[i] * v.aim, P.y[i] + P.ny[i] * v.aim)];
            const vc = Math.sqrt(latMax * g.grip * (g.loose ? sp.loose : sp.hard) * P.rad[i]);
            limit = Math.min(limit, Math.sqrt(vc * vc + 2 * sp.brake * 0.72 * Math.min(1, grip) * Math.max(0, j - 4) * STEP));
        }
        if (this.o.unitStops && v.style === 'line' && this.t > 22 && this.t < 25.5) limit = Math.min(limit, 70);
        inp.gas = av < limit - 2 ? 1 : 0;
        inp.brake = av > limit + 7 ? clamp((av - limit) / 24, 0.25, 1) : 0;
        if (Math.abs(diff) > 1.4) { inp.gas = 0.45; inp.brake = 0; }
        inp.boost = v.coffees > 0 && P.rad[(v.idx + 30) % P.N] > 500 && P.rad[v.idx] > 500 && this.rnd() < dt * 0.35;
        inp.horn = false;
        v.stuck = this.t > 1 && av < 14 && v.tow <= 0 ? v.stuck + dt : 0;
        if (v.stuck > 1 && v.stuck < 1.9) { inp.gas = 0; inp.brake = 1; inp.steer = -inp.steer; }
        if (v.stuck > 2.6) this.reset(v, 'stuck');
        return inp;
    };

    /* ---------------------------------------------------------------- bumping into things */
    pr.circles = function (v) {
        const r = v.spec.wid * 0.5, q = v.spec.len * 0.27, c = Math.cos(v.a), s = Math.sin(v.a), out = [[v.x + c * q, v.y + s * q, r, -1], [v.x - c * q, v.y - s * q, r, -1]];
        v.trailers.forEach((t, i) => { const tc = Math.cos(t.a), ts = Math.sin(t.a); for (const f of [0.22, 0.62, 1.04]) out.push([t.hx - tc * t.len * f, t.hy - ts * t.len * f, 5.6, i]); });
        return out;
    };
    /* Move whichever part was hit; a trailer drags some of the knock into the truck. */
    pr.shove = function (v, part, dx, dy) {
        if (part < 0) { v.x += dx; v.y += dy; } else { const t = v.trailers[part]; t.x += dx; t.y += dy; v.x += dx * 0.35; v.y += dy * 0.35; }
    };
    pr.knock = function (v, part, nx, ny, speed, solid) {
        const k = part < 0 ? 1 : 0.4;
        v.vx += nx * speed * k; v.vy += ny * speed * k;
        if (part < 0) v.om += clamp((nx * -Math.sin(v.a) + ny * Math.cos(v.a)) * speed * 0.006, -1, 1);
        if (speed > 14) { this.hurtCargo(v, (speed - 14) * 0.0016 * (part < 0 ? 1 : 1.25), 'crash'); this.hurtTruck(v, (speed - 14) * (solid ? 0.0011 : 0.0006)); }
    };
    pr.hitSolids = function (v) {
        const w = this.w;
        for (const c of this.circles(v)) {
            for (const o of w.solidsAt(c[0], c[1])) {
                let nx, ny, pen;
                if (o.r) { const dx = c[0] - o.x, dy = c[1] - o.y, d = Math.hypot(dx, dy) || 1; pen = o.r * 0.8 + c[2] - d; nx = dx / d; ny = dy / d; }
                else {
                    const dx = c[0] - o.x, dy = c[1] - o.y, qx = clamp(dx, -o.w / 2, o.w / 2), qy = clamp(dy, -o.h / 2, o.h / 2);
                    if (qx === dx && qy === dy) { const ex = o.w / 2 - Math.abs(dx), ey = o.h / 2 - Math.abs(dy); if (ex < ey) { nx = Math.sign(dx) || 1; ny = 0; pen = ex + c[2]; } else { nx = 0; ny = Math.sign(dy) || 1; pen = ey + c[2]; } }
                    else { const d = Math.hypot(dx - qx, dy - qy) || 1; pen = c[2] - d; nx = (dx - qx) / d; ny = (dy - qy) / d; }
                }
                if (pen > 0) this.wall(v, c, nx, ny, pen, o);
            }
            if (c[0] < 8) this.wall(v, c, 1, 0, 8 - c[0]); if (c[0] > w.w - 8) this.wall(v, c, -1, 0, c[0] - w.w + 8);
            if (c[1] < 8) this.wall(v, c, 0, 1, 8 - c[1]); if (c[1] > w.h - 8) this.wall(v, c, 0, -1, c[1] - w.h + 8);
        }
        if (w.path && w.rail) {
            const P = w.path, i = v.idx;
            if (w.rail[i]) for (const c of this.circles(v)) {
                // nearest path sample to this part, close to the truck's own
                let b = 1e9, k = i;
                for (let j = -26; j <= 8; j++) { const q = (i + j + P.N) % P.N, d = Math.hypot(c[0] - P.x[q], c[1] - P.y[q]); if (d < b) { b = d; k = q; } }
                if (!w.rail[k]) continue;
                const o = (c[0] - P.x[k]) * P.nx[k] + (c[1] - P.y[k]) * P.ny[k], lim = w.hw - c[2] + 2;
                if (Math.abs(o) > lim) { const s = Math.sign(o); this.wall(v, c, -P.nx[k] * s, -P.ny[k] * s, Math.min(8, Math.abs(o) - lim)); }
            }
        }
    };
    pr.wall = function (v, c, nx, ny, pen, o) {
        this.shove(v, c[3], nx * pen, ny * pen);
        const vn = v.vx * nx + v.vy * ny;
        if (vn < 0) {
            const k = -vn;
            if (k > 26 && this.t - (v.wallAt || -9) > 0.25) { v.wallAt = this.t; this.say('wall', {v, x: c[0], y: c[1], k, kind: o && o.kind}); }
            this.knock(v, c[3], nx, ny, k * 1.25, true);
            v.vx *= 0.985; v.vy *= 0.985;
        }
    };
    pr.hitTrucks = function () {
        const T = this.trucks, all = T.map(v => v.tow > 0 ? [] : this.circles(v));
        for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
            const a = T[i], b = T[j];
            if (Math.abs(a.x - b.x) > 190 || Math.abs(a.y - b.y) > 190) continue;
            for (const p of all[i]) for (const q of all[j]) {
                const dx = q[0] - p[0], dy = q[1] - p[1], rr = p[2] + q[2], d2 = dx * dx + dy * dy;
                if (d2 >= rr * rr || !d2) continue;
                const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, pen = rr - d, ma = a.spec.mass, mb = b.spec.mass, sh = mb / (ma + mb);
                this.shove(a, p[3], -nx * pen * sh, -ny * pen * sh); this.shove(b, q[3], nx * pen * (1 - sh), ny * pen * (1 - sh));
                p[0] -= nx * pen * sh; p[1] -= ny * pen * sh; q[0] += nx * pen * (1 - sh); q[1] += ny * pen * (1 - sh);
                const vr = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
                if (vr > 0) {
                    const J = vr * 1.3;
                    this.knock(a, p[3], -nx, -ny, J * sh / a.spec.ram, false); this.knock(b, q[3], nx, ny, J * (1 - sh) * a.spec.ram, false);
                    if (vr > 22) {
                        const key = 'h' + j;
                        if (!(a[key] > this.t)) { a[key] = this.t + 0.6; a.hits++; b.hits++; this.say('crash', {a, b, x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, k: vr}); }
                    }
                }
            }
        }
    };

    /* ---------------------------------------------------------------- wildlife, cones, pickups */
    const BEASTS = {roo: [70, 1], emu: [98, 3], sheep: [34, 4], camel: [40, 2], croc: [20, 1], devil: [80, 1]};
    pr.wildlife = function (dt) {
        const A = this.w.t.animals, P = this.w.path;
        if (A && this.t > 4) {
            this.animalIn -= dt;
            if (this.animalIn <= 0 && !this.me.fin) {
                this.animalIn = A.every * (0.7 + this.rnd() * 0.8);
                const [sp, n] = BEASTS[A.kind], k = (this.me.idx + 80 + Math.floor(this.rnd() * 40)) % P.N, side = this.rnd() < 0.5 ? -1 : 1;
                for (let i = 0; i < n; i++) {
                    const d = (this.w.hw + 34 + this.rnd() * 26) * side, q = (k + Math.floor(this.rnd() * 16)) % P.N, s = sp * (0.85 + this.rnd() * 0.4);
                    this.animals.push({kind: A.kind, x: P.x[q] + P.nx[q] * d, y: P.y[q] + P.ny[q] * d, vx: -P.nx[q] * side * s, vy: -P.ny[q] * side * s, life: 9, ph: this.rnd() * 6});
                }
                this.say('beast', {kind: A.kind, n});
            }
        }
        for (let i = this.animals.length - 1; i >= 0; i--) {
            const q = this.animals[i];
            q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt;
            if (q.life <= 0) { this.animals.splice(i, 1); continue; }
            if (q.gone) continue;
            for (const v of this.trucks) {
                if (Math.abs(v.x - q.x) > 60 || Math.abs(v.y - q.y) > 60 || v.tow > 0) continue;
                const c = this.circles(v)[0], sp = Math.hypot(v.vx, v.vy);
                if (Math.hypot(c[0] - q.x, c[1] - q.y) < c[2] + (q.kind === 'camel' ? 8 : 6)) {
                    q.gone = 1; q.life = 1.4; q.vx = v.vx * 1.25 + (this.rnd() - 0.5) * 90; q.vy = v.vy * 1.25 + (this.rnd() - 0.5) * 90;
                    const heavy = q.kind === 'camel' ? 0.55 : q.kind === 'sheep' ? 0.9 : 0.76;
                    v.vx *= heavy; v.vy *= heavy;
                    this.hurtTruck(v, sp * 0.0004); this.hurtCargo(v, sp * 0.0007, 'crash');
                    this.say('beasthit', {v, kind: q.kind, x: q.x, y: q.y});
                    break;
                }
            }
        }
        for (const c of this.cones) {
            if (c.hit) { c.x += c.vx * dt; c.y += c.vy * dt; c.a += dt * 12 * Math.min(1, Math.abs(c.vx + c.vy) / 60); c.vx *= 1 - 2.2 * dt; c.vy *= 1 - 2.2 * dt; continue; }
            for (const v of this.trucks) if (Math.abs(v.x - c.x) < 14 && Math.abs(v.y - c.y) < 14) { c.hit = true; c.vx = v.vx * 1.2 + (this.rnd() - 0.5) * 60; c.vy = v.vy * 1.2 + (this.rnd() - 0.5) * 60; this.say('cone', {v, x: c.x, y: c.y}); break; }
        }
        for (const p of this.pickups) {
            if (p.wait > 0) { p.wait -= dt; if (p.wait <= 0) this.placePickup(p); continue; }
            for (const v of this.trucks) if (Math.abs(v.x - p.x) < 15 && Math.abs(v.y - p.y) < 15 && !v.fin) {
                p.wait = 9 + this.rnd() * 6;
                if (p.kind === 'coffee') v.coffees = Math.min(6, v.coffees + 1); else if (p.kind === 'tools') v.cond = Math.min(1, v.cond + 0.3); else v.cashed += 150;
                this.say('pickup', {v, kind: p.kind, x: p.x, y: p.y});
                break;
            }
        }
        for (let i = this.drops.length - 1; i >= 0; i--) {
            const b = this.drops[i];
            b.life -= dt;
            let gone = b.life <= 0;
            if (b.life < 39) for (const v of this.trucks) if (!gone && Math.hypot(v.x - b.x, v.y - b.y) < 11) { gone = true; v.vx *= 0.62; v.vy *= 0.62; this.say('boxhit', {v, x: b.x, y: b.y}); }
            if (gone) this.drops.splice(i, 1);
        }
        for (let i = this.slicks.length - 1; i >= 0; i--) { this.slicks[i].life -= dt; if (this.slicks[i].life <= 0) this.slicks.splice(i, 1); }
    };

    /* ---------------------------------------------------------------- side events */
    pr.newVan = function (m, frac) {
        const P = this.w.path, r = this.rnd();
        m.s = frac === undefined ? (this.me.idx + P.N * (0.3 + this.rnd() * 0.45)) % P.N : P.start + frac * P.N;
        m.dir = this.rnd() < 0.72 ? 1 : -1; m.off = (m.dir > 0 ? 1 : -1) * (12 + this.rnd() * 46); m.sp = 26 + this.rnd() * 34; m.kind = r < 0.1 ? 'gold' : 'van'; m.v = this.rnd(); m.wait = 0;
        return m;
    };
    pr.stepVans = function (dt) {
        const P = this.w.path, v = this.me;
        for (const m of this.movers) {
            if (m.wait > 0) { m.wait -= dt; if (m.wait <= 0) this.newVan(m); continue; }
            m.s = (m.s + m.dir * m.sp * dt / STEP + P.N) % P.N;
            const k = Math.floor(m.s) % P.N;
            m.x = P.x[k] + P.nx[k] * m.off; m.y = P.y[k] + P.ny[k] * m.off; m.a = P.ang[k] + (m.dir < 0 ? Math.PI : 0);
            for (const c of this.circles(v)) {
                const dx = c[0] - m.x, dy = c[1] - m.y;
                if (dx * dx + dy * dy > 256) continue;
                const rel = Math.hypot(v.vx - Math.cos(m.a) * m.sp, v.vy - Math.sin(m.a) * m.sp);
                if (rel > 45) {
                    this.chain = this.chainT > 0 ? this.chain + 1 : 1; this.chainT = 2.6;
                    const pts = (m.kind === 'gold' ? 500 : 100) * Math.min(10, this.chain);
                    this.score += pts; this.smashed = (this.smashed || 0) + 1;
                    if (this.chain % 5 === 0) this.clock = Math.min(99, this.clock + 3);
                    v.vx *= 0.9; v.vy *= 0.9;
                    this.say('smash', {v, x: m.x, y: m.y, a: m.a, pts, chain: this.chain, gold: m.kind === 'gold', s: m.v});
                    m.wait = 1.6 + this.rnd() * 2;
                    break;
                }
            }
        }
        if (this.chainT > 0) this.chainT -= dt;
        this.clock -= dt;
        if (this.clock <= 0) this.end();
    };
    pr.stepEndurance = function (dt) {
        const P = this.w.path, v = this.me, seg = Math.floor(v.rel * this.gates / P.N);
        if (this.t > 0) this.clock -= dt;
        if (seg === (this.gate + 1) % this.gates && this.t > 1) {
            this.gate = seg; this.passed = (this.passed || 0) + 1;
            const add = Math.max(4.4, 8.8 - this.passed * 0.17);
            this.clock = Math.min(60, this.clock + add);
            if (v.trailers.length < 14) this.hook(v, 30);
            this.best = Math.max(this.best, v.trailers.length);
            this.score += v.trailers.length * 100;
            this.respec(v);
            this.say('gate', {v, n: v.trailers.length, add});
        }
        // the front of the train meets the back of the train
        const f = this.circles(v)[0];
        for (let i = 2; i < v.trailers.length; i++) {
            const t = v.trailers[i], c = Math.cos(t.a), s = Math.sin(t.a);
            for (const q of [0.3, 0.8]) if (Math.hypot(f[0] - (t.hx - c * t.len * q), f[1] - (t.hy - s * t.len * q)) < 11) {
                const lost = v.trailers.splice(i);
                this.respec(v);
                v.vx *= 0.55; v.vy *= 0.55;
                this.say('uncouple', {v, n: lost.length, parts: lost, x: f[0], y: f[1]});
                i = 99;
                break;
            }
        }
        if (this.clock <= 0) this.end();
    };
    pr.respec = function (v) { if (this.o.respec) v.spec = this.o.respec(v.trailers.length); };

    pr.startExpress = function () {
        const w = this.w;
        this.clock = 70; this.made = 0; this.aboard = 4; this.pay = 0;
        this.depot = {x: w.xs[2], y: w.ys[2]};
        const loops = [[0, 0, 5, 4], [1, 0, 3, 1], [1, 1, 4, 4], [3, 2, 5, 4], [0, 2, 2, 4], [0, 0, 1, 2]];
        loops.forEach((q, i) => { for (let k = 0; k < 2; k++) this.movers.push({loop: [[w.xs[q[0]], w.ys[q[1]]], [w.xs[q[2]], w.ys[q[1]]], [w.xs[q[2]], w.ys[q[3]]], [w.xs[q[0]], w.ys[q[3]]]], d: (k * 0.5 + i * 0.07) * 2000, sp: 42 + this.rnd() * 26, kind: 'car', v: this.rnd()}); });
        this.nextDrop();
    };
    pr.nextDrop = function () {
        const v = this.me, far = this.w.spots.filter(s => { const d = Math.hypot(s.x - v.x, s.y - v.y); return d > 260 && d < 1000 && s !== this.drop; });
        this.drop = far[Math.floor(this.rnd() * far.length)] || this.w.spots[0];
    };
    pr.stepExpress = function (dt) {
        const v = this.me, sp = Math.hypot(v.vx, v.vy), goal = this.aboard ? this.drop : this.depot;
        if (this.t > 0) this.clock -= dt;
        this.goal = goal;
        if (sp < 78 && Math.hypot(v.x - goal.x, v.y - goal.y) < (this.aboard ? 34 : 46)) {
            if (this.aboard) {
                const pay = Math.round(140 * v.cargo.cond) + 20;
                this.pay += pay; this.score += pay; this.made++; this.aboard--;
                this.clock = Math.min(99, this.clock + 9);
                this.say('delivered', {v, pay, cond: v.cargo.cond, name: goal.name});
                this.nextDrop();
            } else { this.aboard = 4; v.cargo.cond = 1; v.cargo.broken = 0; this.clock = Math.min(99, this.clock + 7); this.say('loaded', {v}); this.nextDrop(); }
            this.goal = this.aboard ? this.drop : this.depot;
        }
        for (const m of this.movers) {
            const L = m.loop, len = L.map((p, i) => Math.hypot(L[(i + 1) % 4][0] - p[0], L[(i + 1) % 4][1] - p[1])), all = len.reduce((a, b) => a + b, 0);
            if (m.stop > 0) m.stop -= dt; else m.d += m.sp * dt;
            let d = m.d % all, i = 0;
            while (d > len[i]) { d -= len[i]; i++; }
            const p = L[i], q = L[(i + 1) % 4], ux = (q[0] - p[0]) / len[i], uy = (q[1] - p[1]) / len[i];
            m.x = p[0] + ux * d - uy * 12 * -1; m.y = p[1] + uy * d + ux * 12 * -1; m.a = Math.atan2(uy, ux);
            const c = this.circles(v)[0], dx = c[0] - m.x, dy = c[1] - m.y, r = Math.hypot(dx, dy);
            if (r < 15 && r > 0) {
                const nx = dx / r, ny = dy / r, vn = (v.vx - ux * m.sp) * nx + (v.vy - uy * m.sp) * ny;
                this.shove(v, -1, nx * (15 - r), ny * (15 - r));
                if (vn < 0) { this.knock(v, -1, nx, ny, -vn * 1.2, false); if (vn < -25) { m.stop = 1.6; v.hits++; this.say('crash', {a: v, b: null, x: m.x, y: m.y, k: -vn}); } }
            }
        }
        if (this.clock <= 0) this.end();
    };
    pr.end = function () { if (!this.over) { this.over = true; this.clock = 0; this.say('time', {}); } };

    /* ---------------------------------------------------------------- one step */
    const IDLE = {gas: 0, brake: 0, steer: 0};
    pr.step = function (dt, input) {
        const before = this.t;
        this.t += dt;
        if (before < 0 && Math.ceil(-before) !== Math.ceil(-this.t) && this.t > -3.05) this.say(this.t >= 0 ? 'go' : 'count', {n: Math.ceil(-this.t)});
        const go = this.t >= 0;
        const T = this.w.t;
        this.windV = T.wind ? Math.sin(this.t * 0.42) * Math.max(0, Math.sin(this.t * 0.17 + 1)) : 0;
        for (const v of this.trucks) {
            let inp = go ? v.ai || v.fin ? this.w.path ? this.think(v, dt) : IDLE : input : {gas: 0, brake: 0, steer: 0, horn: v.ai ? false : input.horn};
            if (v.fin || this.over) inp = {gas: this.over ? 0 : 0.4, brake: this.over ? 0.6 : 0, steer: inp.steer || 0};
            if (!go) v.rpm = v.ai ? 0.3 : 0.2 + 0.6 * (input.gas || 0);
            this.drive(v, inp, dt);
            this.hitSolids(v);
            this.locate(v);
            const ti = T.toll;
            if (ti !== undefined && this.w.path) { const k = Math.floor(ti * this.w.path.N), d = (v.idx - k + this.w.path.N) % this.w.path.N; if (d < 12 && !(v.tollT > this.t)) { v.tollT = this.t + 8; v.tolls++; if (!v.ai) this.say('toll', {v}); } }
        }
        this.hitTrucks();
        this.trucks.forEach(v => { if (v.slicked && this.rnd() < dt) v.slicked = 0; });
        this.wildlife(dt);
        if (go && !this.over) {
            if (this.mode === 'caravan') this.stepVans(dt);
            if (this.mode === 'endurance') this.stepEndurance(dt);
            if (this.mode === 'express') this.stepExpress(dt);
        }
        if ((this.mode === 'race' || this.mode === 'forklift') && !this.over) {
            const o = this.order();
            o.forEach((v, i) => { v.place = i + 1; });
            // keep the field together, gently
            const lead = this.me.prog || 0;
            this.trucks.forEach(v => { if (v.ai) v.band = clamp((lead - (v.prog || 0)) / 260, -1, 1); });
            if (this.me.fin && (this.done += dt) > 3.2 || this.t > 600) this.over = true;
        }
    };
})(typeof globalThis !== 'undefined' ? globalThis : window);
