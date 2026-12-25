/* What lives, what doesn't, and why. Runs a month at a time and has no feelings about it. */
(function () {
    'use strict';
    const VALE = globalThis.VALE, {clamp, sat, lerp, smooth} = VALE, {GN, CELL, HALF} = VALE.GRID, G = GN * GN, MAX = 15000;
    /* what a tree can be */
    const ST = VALE.ST = {none: 0, seed: 1, alive: 2, dead: 3, stool: 4, burnt: 5};
    /* what gets them. The order matters: it's what we say when you ask */
    const WHY = VALE.WHY = ['', 'drought', 'goats', 'wind', 'frost', 'grass', 'shade', 'age', 'fire', 'axe', 'mice', 'lightning', 'rot'];
    const FLAG = VALE.FLAG = {water: 1, guard: 2, struck: 4, scorched: 8, cut: 16, graft: 32, ribbon: 64, hedge: 128, nibbled: 256, tired: 512, found: 1024, keep: 2048};
    const ORG = VALE.ORG = {old: 0, man: 1, wild: 2, others: 3};

    class Eco {
        constructor(land, o) {
            o = o || {}; this.land = land; this.rng = VALE.rng(land.seed * 7 + 5); this.month = 0; // months since the very beginning
            const F = () => new Float32Array(G), T = this.T = {n: 0, max: MAX, x: new Float32Array(MAX), y: new Float32Array(MAX), z: new Float32Array(MAX), h: new Float32Array(MAX), r: new Float32Array(MAX), sp: new Uint8Array(MAX), st: new Uint8Array(MAX), hp: new Uint8Array(MAX), hardy: new Uint8Array(MAX), org: new Uint8Array(MAX), luck: new Float32Array(MAX), age: new Uint16Array(MAX), born: new Int16Array(MAX), died: new Int16Array(MAX), why: new Uint8Array(MAX), dry: new Uint8Array(MAX), flag: new Uint16Array(MAX)}; this.free = []; this.notes = {}; this.names = {}; void T;
            ['soil', 'grass', 'scrub', 'litter', 'char', 'cover', 'shade', 'tall', 'graze', 'shelter', 'damp', 'wetAdd', 'hold', 'own', 'mown', 'edge'].forEach(k => { this[k] = F(); }); this.block = new Uint8Array(G); this.shut = new Uint8Array(G); this.soil.set(land.soil);
            this.rain = 0.5; this.rainYear = 0.5; this.drought = 0; this.flock = o.flock === undefined ? 0.8 : o.flock; this.jays = false; this.ver = 0; this.springs = land.springs.map(s => ({id: s.id, flow: 0, best: 0})); this.hardship = o.hardship === undefined ? 1 : o.hardship; this.climate = o.climate || 'mild'; this.tally = {sown: 0, up: 0, lost: 0, wild: 0};
            this.bias = {mild: 0.02, dry: -0.045, cold: 0.05}[this.climate] || 0;
            for (let i = 0; i < G; i++) { const s = this.soil[i], w = land.wet[i]; this.grass[i] = sat(sat(s / 42) * (0.42 + 0.6 * w) - land.rocky[i] * 0.55); this.scrub[i] = sat((land.windy[i] * 0.22 + 0.46 - s / 170 - w * 0.2) * (0.25 + VALE.hash(i, 2) * 1.15) * sat(s / 13)) * 0.8; }
            land.old.forEach(t => { const i = this.add(t.sp, t.x, t.z, {h: t.h, age: t.age * 12, org: ORG.old, hp: t.tired ? 120 : 220, hardy: 150}); if (i >= 0 && t.tired) this.T.flag[i] |= FLAG.tired; if (t.name) { this.names[i] = t.name; this.motherOak = i; } });
            this.drove = VALE.farFrom([this.route()], 170); this.walls = []; this.fence(); this.canopy(); this.waterTable();
        }
        /* where strangers' sheep go: up from the villages, through the meadow, to the high grass */
        route() { const p = this.land.places, l = [[430, 505], [p.slip.x, p.slip.z], [p.steep.x, p.steep.z + 6], [p.meadow.x, p.meadow.z], [p.meadow.x + 30, p.meadow.z - 110], [90, -160], [40, -300], [70, -480]]; return VALE.P2.resample(l, 8); }

        /* ------------------------------------------------------------ trees come and go */
        add(kind, x, z, o) {
            o = o || {}; const T = this.T, i = this.free.length ? this.free.pop() : T.n < MAX ? T.n++ : -1; if (i < 0) return -1; const s = VALE.SPECIES[kind], r = this.rng;
            T.x[i] = x; T.z[i] = z; T.y[i] = this.land.height(x, z); T.sp[i] = s.id; T.h[i] = o.h || 0.1; T.r[i] = Math.max(0.1, T.h[i] * s.wide); T.st[i] = o.seed ? ST.seed : ST.alive; T.hp[i] = o.hp === undefined ? 200 : o.hp; T.hardy[i] = clamp(o.hardy === undefined ? 70 + r() * 60 : o.hardy, 0, 255); T.org[i] = o.org || 0; T.luck[i] = r(); T.age[i] = o.age || 0; T.born[i] = o.born === undefined ? this.month - (o.age || 0) : o.born; T.died[i] = 0; T.why[i] = 0; T.dry[i] = 0; T.flag[i] = o.flag || 0; this.ver++; return i;
        }
        plant(kind, x, z, o) { o = o || {}; this.tally.sown++; const cutting = kind === 'willow' || kind === 'pear'; return this.add(kind, x, z, Object.assign({seed: !cutting, h: cutting ? 0.5 : 0.1, org: ORG.man, hp: cutting ? 170 : 200}, o)); }
        gone(i) { const T = this.T; T.st[i] = 0; T.h[i] = 0; delete this.notes[i]; if (this.names[i] && i !== this.motherOak) delete this.names[i]; this.free.push(i); this.ver++; }
        kill(i, why, how) { const T = this.T; if (T.st[i] === ST.alive || T.st[i] === ST.seed || T.st[i] === ST.stool) { const grown = T.h[i] > 0.8; if (T.org[i] === ORG.man) { this.tally.lost++; } T.why[i] = typeof why === 'number' ? why : WHY.indexOf(why); T.died[i] = this.month; T.st[i] = how || ST.dead; T.hp[i] = 0; void grown; this.ver++; } }
        note(i, text) { (this.notes[i] = this.notes[i] || []).push([this.month, text]); }
        alive(i) { const s = this.T.st[i]; return s === ST.alive || s === ST.stool; }
        /* the nearest one to a spot, within r */
        nearest(x, z, r, test) { const T = this.T; let b = -1, bd = r; for (let i = 0; i < T.n; i++) { if (!T.st[i]) continue; const d = Math.hypot(T.x[i] - x, T.z[i] - z); if (d < bd && (!test || test(i))) { bd = d; b = i; } } return b; }
        around(x, z, r, test) { const T = this.T, o = []; for (let i = 0; i < T.n; i++) { if (!T.st[i]) continue; const dx = T.x[i] - x, dz = T.z[i] - z; if (dx * dx + dz * dz < r * r && (!test || test(i))) o.push(i); } return o; }
        count(test) { const T = this.T; let n = 0; for (let i = 0; i < T.n; i++) if (T.st[i] && test(i, T)) n++; return n; }

        /* ------------------------------------------------------------ fences: what can walk where, and what's out of the wind. segs: [{pts, tall, closed}] */
        fence(segs) {
            if (segs) this.walls = segs; const {land, block, shut, shelter} = this; for (let i = 0; i < G; i++) block[i] = land.gslope[i] > 0.92 ? 1 : 0; shelter.fill(0);
            this.walls.forEach(w => w.pts.forEach((p, k) => { if (w.ok && !w.ok(k)) return; const c = land.cell(p[0], p[1]); if (w.tall > 0.7) block[c] = 1; const q = w.pts[k + 1]; if (q) { const m = land.cell((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); if (w.tall > 0.7) block[m] = 1; } for (let d = 1; d <= 4; d++) { const i = land.cell(p[0] + d * 3.2, p[1] + d * 2.4); shelter[i] = Math.max(shelter[i], (0.42 - d * 0.075) * sat(w.tall)); } const u = land.cell(p[0] - 3, p[1] - 2); shelter[u] = Math.max(shelter[u], 0.16 * sat(w.tall)); }));
            // whatever can't be reached from the edge of the map by something with four legs is shut in
            const seen = new Uint8Array(G), st = []; for (let i = 0; i < GN; i++) [i, (GN - 1) * GN + i, i * GN, i * GN + GN - 1].forEach(q => { if (!seen[q] && !block[q]) { seen[q] = 1; st.push(q); } });
            while (st.length) { const q = st.pop(), x = q % GN, z = (q / GN) | 0; if (x > 0 && !seen[q - 1] && !block[q - 1]) { seen[q - 1] = 1; st.push(q - 1); } if (x < GN - 1 && !seen[q + 1] && !block[q + 1]) { seen[q + 1] = 1; st.push(q + 1); } if (z > 0 && !seen[q - GN] && !block[q - GN]) { seen[q - GN] = 1; st.push(q - GN); } if (z < GN - 1 && !seen[q + GN] && !block[q + GN]) { seen[q + GN] = 1; st.push(q + GN); } }
            for (let i = 0; i < G; i++) shut[i] = seen[i] || block[i] ? 0 : 1; this.grazing();
        }
        /* who's eating what. own: the man's goats, painted on by whoever looks after them */
        grazing() { const {land, graze, shut, own, grass, block} = this; for (let i = 0; i < G; i++) { const x = land.cx(i), z = land.cz(i), d = this.drove(x, z), open = shut[i] ? 0 : 1, steep = smooth(0.95, 0.5, land.gslope[i]); graze[i] = sat(open * steep * this.flock * (0.42 + 0.55 * Math.exp(-d / 62)) * (0.45 + 0.55 * grass[i]) * (block[i] ? 0.6 : 1) + own[i]) * (1 - this.scrub[i] * 0.34); } }

        /* ------------------------------------------------------------ shade, and how damp things are */
        canopy() {
            const {T, cover, tall, shade, land} = this; cover.fill(0); tall.fill(0);
            for (let i = 0; i < T.n; i++) { if (T.st[i] !== ST.alive || T.h[i] < 1.2) continue; const r = T.r[i], a = 3.14159 * r * r * 0.86, gx = (T.x[i] + HALF) / CELL, gz = (T.z[i] + HALF) / CELL, R = Math.min(3, Math.ceil(r / CELL)); let sum = 0; const x0 = Math.max(0, (gx | 0) - R), x1 = Math.min(GN - 1, (gx | 0) + R), z0 = Math.max(0, (gz | 0) - R), z1 = Math.min(GN - 1, (gz | 0) + R), f = r / CELL + 0.45; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const d = Math.hypot(x + 0.5 - gx, z + 0.5 - gz); if (d < f) sum += f - d; } if (sum <= 0) continue; const leaf = VALE.spOf(T.sp[i]).thin ? 0.7 : 1; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const d = Math.hypot(x + 0.5 - gx, z + 0.5 - gz); if (d < f) { const k = z * GN + x; cover[k] += (f - d) / sum * a / 16 * leaf; if (T.h[i] > tall[k]) tall[k] = T.h[i]; } } }
            let s = 0; for (let i = 0; i < G; i++) { shade[i] = 1 - Math.exp(-cover[i] * 1.05); s += shade[i]; } this.woods = s / G; void land;
            // the wood makes its own weather, and it leaks out round the edges
            const {edge} = this, q = this.tmp = this.tmp || new Float32Array(G), R = 4, W = 2 * R + 1; for (let z = 0; z < GN; z++) { let r = 0; for (let x = -R; x < GN; x++) { if (x + R < GN) r += shade[z * GN + x + R]; if (x - R - 1 >= 0) r -= shade[z * GN + x - R - 1]; if (x >= 0) q[z * GN + x] = r / W; } } for (let x = 0; x < GN; x++) { let r = 0; for (let z = -R; z < GN; z++) { if (z + R < GN) r += q[(z + R) * GN + x]; if (z - R - 1 >= 0) r -= q[(z - R - 1) * GN + x]; if (z >= 0) edge[z * GN + x] = Math.min(1, r / W * 1.5); } }
        }
        waterTable(month) {
            const {land, damp, shade, litter, shelter, wetAdd, hold, edge} = this, m = month === undefined ? this.month % 12 : month, heat = [0, 0, 0.05, 0.12, 0.25, 0.6, 0.95, 1, 0.55, 0.2, 0.05, 0][m];
            for (let i = 0; i < G; i++) damp[i] = clamp(land.wet[i] * 0.84 + 0.145 + this.bias + wetAdd[i] + hold[i] * 0.11 + shade[i] * 0.09 + edge[i] * 0.17 + litter[i] * 0.05 + shelter[i] * 0.12 + (this.rain - 0.5) * 0.34 - heat * (0.075 + land.sun[i] * 0.05) * (1 - shade[i] * 0.55) - land.windy[i] * 0.045 * (1 - Math.min(1, shelter[i] * 1.6 + edge[i])) - this.drought * 0.2 * (1 - shade[i] * 0.35), 0, 1);
            land.springs.forEach((s, k) => { let c = 0; for (let i = 0; i < s.feeds.length; i++) { const q = s.feeds[i]; c += shade[q] + litter[q] * 0.3 + this.scrub[q] * 0.16 + hold[q] * 0.1; } c /= s.feeds.length; const f = this.springs[k], want = sat((c * 2.5 - 0.1) * (0.35 + this.rainYear * 1.2) * (1 - this.drought * 0.5) + (this.rain - 0.5) * 0.16); f.flow = lerp(f.flow, want, 0.35); f.cover = c; if (f.flow > f.best) f.best = f.flow; });
        }

        /* ------------------------------------------------------------ one month. w: {rain 0..1, cold 0..1, late (a frost in May), storm} */
        step(w) {
            const T = this.T, {land, rng, soil, grass, scrub, litter, char, shade, tall, graze, shelter, damp, cover} = this, m = this.month % 12; this.rain = lerp(this.rain, w.rain, 0.55); this.rainYear = lerp(this.rainYear, w.rain, 0.1); this.drought = w.drought || 0; if (this.month % 3 === 0) this.canopy(); this.waterTable(m);
            const grow = [0, 0, 0.1, 0.45, 1, 1, 0.75, 0.6, 0.55, 0.2, 0, 0][m], hot = m >= 4 && m <= 8, cold = m >= 10 || m <= 2, kind = 0.6 + this.hardship * 0.4, K = VALE.KINDS, news = {up: 0, died: 0, by: {}, wild: 0};
            for (let i = 0; i < T.n; i++) {
                const st = T.st[i]; if (!st) continue;
                if (st === ST.dead || st === ST.burnt) { if (this.month - T.died[i] > (T.h[i] < 1 ? 13 : 70 + T.luck[i] * 90)) this.gone(i); continue; }
                const s = VALE.SPECIES[K[T.sp[i]]], c = land.cell(T.x[i], T.z[i]), old = T.age[i] < 65000 ? ++T.age[i] : T.age[i], hard = T.hardy[i] / 255, sh = shade[c], w0 = damp[c] + (T.flag[i] & FLAG.water ? 0.36 : 0);
                if (st === ST.seed) { // comes up in April, or doesn't
                    if (m !== 3) { if (rng() < (s.how === 'jay' ? 0.017 : 0.009) * kind) { this.kill(i, 'mice'); this.gone(i); if (T.org[i] === ORG.man) news.mice = (news.mice || 0) + 1; } continue; }
                    const p = 0.8 * sat(0.4 + soil[c] / 32) * sat(0.45 + (w0 - s.need) * 1.6 + 0.4) * (1 - char[c] * 0.3); if (rng() < p) { T.st[i] = ST.alive; T.h[i] = 0.08 + rng() * 0.08; T.hp[i] = 200; T.age[i] = 1; if (T.org[i] === ORG.man) { news.up++; this.tally.up++; } else news.wild++; this.ver++; } else { this.kill(i, 'rot'); this.gone(i); } continue;
                }
                const h = T.h[i], v = Math.exp(-h / 0.85) * (old < 14 ? 1.75 : 1), under = tall[c] > h * 1.3 ? sh : 0, q = VALE.suits(s, soil[c], w0, land.sun[c], land.windy[c] - shelter[c] - this.edge[c] * 0.5, under), thirst = Math.max(0, s.need - w0) * (1 - hard * 0.62);
                /* what might go wrong this month */
                let worst = 0, why = 0; const risk = (p, k) => { if (p > worst) { worst = p; why = k; } return p; }; let p = 0;
                if (hot) p += risk(thirst * (v * 1.75 + 0.008) * kind * (h > 3 ? (this.drought > 0.5 ? 0.5 : 0.12) : 1), 1); const bite = T.flag[i] & FLAG.guard || h > 1.75 ? 0 : graze[c] * s.bite * (1 - scrub[c] * 0.5); if (bite > 0.02) { p += risk(bite * 0.105 * v * kind * (cold ? 1.3 : 1), 2); if (rng() < bite * 0.3) { T.h[i] = Math.max(0.1, h - 0.05 - rng() * 0.08); T.flag[i] |= FLAG.nibbled; } }
                p += risk(q.blown * 0.1 * v * (cold ? 1.4 : 0.8), 3); if (cold) p += risk(s.frost * (w.cold || 0) * 0.085 * v * (1 - hard * 0.4) * kind, 4); if (w.late && m === 4) p += risk(s.frost * 0.3 * v * kind, 4); if (h < 0.5 && grow > 0.3) p += risk(grass[c] * 0.032 * (T.flag[i] & FLAG.keep ? 0.3 : 1), 5); if (under > 0) p += risk(q.dark * 0.05, 6); if (old > s.life * 12) p += risk(0.004, 7); if (soil[c] < 9 && h > 1) p += risk(0.004, 1);
                if (T.flag[i] & FLAG.tired && old > s.life * 12 * 0.55) p *= 0.2; if (h > 4 && i === this.motherOak) p = 0;
                if (p > 0 && rng() < p) { this.kill(i, why); news.died++; if (T.org[i] === ORG.man) news.by[WHY[why]] = (news.by[WHY[why]] || 0) + 1; continue; }
                /* and what might go right */
                T.hp[i] = clamp(T.hp[i] + (q.all - 0.42) * 22 - thirst * (hot ? 90 : 0) - bite * 8 - (T.flag[i] & FLAG.tired ? 3 : 0), 30, 255); T.dry[i] = clamp(T.dry[i] * 0.7 + (hot ? thirst * 260 : 0), 0, 200); if (m === 2) T.dry[i] = 0;
                if (grow > 0) { const top = s.max * (0.5 + 0.5 * Math.min(1, soil[c] / (s.soil * 1.3))) * (0.88 + T.luck[i] * 0.24), start = old < 48 ? 0.42 + old / 83 : 1, d = s.grow / 3.5 * grow * Math.min(1.05, 0.14 + q.all) * start * Math.max(0, 1 - Math.pow(h / top, 1.6)) * (1 - bite * 0.7); T.h[i] = Math.min(top, T.h[i] + d); }
                const crowd = cover[c] > 1 ? Math.min(0.42, (cover[c] - 1) * 0.3) : 0; T.r[i] = lerp(T.r[i], T.h[i] * s.wide * (1 - crowd) + 0.05, 0.12);
            }
            if (m === 9) news.sown = this.seedfall(); if (m % 3 === 2) this.ground(m, w); this.month++; return news;
        }

        /* ------------------------------------------------------------ October: things are carried off */
        seedfall() {
            const T = this.T, {rng, land, soil, shade, scrub, grass, char} = this, n = T.n, mast = 0.35 + 0.65 * Math.pow(VALE.hash(Math.floor(this.month / 12), land.seed % 97), 1.4); let sown = 0, room = 2600; const live = MAX - T.n + this.free.length; if (live < 700) room = Math.max(0, live - 250);
            const order = []; for (let i = 0; i < n; i++) if (T.st[i] === ST.alive && T.age[i] > VALE.spOf(T.sp[i]).fruit * 12 && T.h[i] > 1.4 && T.hp[i] > 90) order.push(i); this.bearing = order.length; const each = Math.min(5.5, room / Math.max(1, order.length)) * mast;
            order.forEach(i => {
                const s = VALE.spOf(T.sp[i]); let k = each * s.seedy * (i === this.motherOak ? 5 : 1); if (this.shed) return; while (k > 0) {
                    if (k < 1 && rng() > k) break; k--; let x, z; const a = rng() * 6.283;
                    if (s.how === 'wind') { const d = 6 - Math.log(1 - rng() * 0.98) * 34; x = T.x[i] + (0.8 + rng.gauss() * 0.5) * d; z = T.z[i] + (0.6 + rng.gauss() * 0.5) * d; }
                    else if (s.how === 'jay' && this.jays && rng() < 0.62) { const d = 14 + Math.exp(3.1 + rng.gauss() * 1.15) * 2.1; x = T.x[i] + Math.cos(a) * d; z = T.z[i] + Math.sin(a) * d; } else if (s.how === 'bird' && rng() < 0.6) { const d = 8 + rng() * 90; x = T.x[i] + Math.cos(a) * d; z = T.z[i] + Math.sin(a) * d; } else { const d = T.r[i] + rng() * 7; x = T.x[i] + Math.cos(a) * d; z = T.z[i] + Math.sin(a) * d; }
                    if (Math.abs(x) > 500 || Math.abs(z) > 500 || !this.canGrow(x, z)) continue; const c = land.cell(x, z), q = VALE.suits(s, soil[c], this.damp[c] - 0.03, land.sun[c], land.windy[c] - shade[c] * 0.3, shade[c]); if (rng() > 0.16 + q.all * 0.9 || shade[c] > 0.86 || char[c] > 0.9) continue; void scrub; void grass;
                    const j = this.add(T.sp[i] === undefined ? 'oak' : VALE.KINDS[T.sp[i]], x, z, {seed: true, org: ORG.wild, hardy: clamp(T.hardy[i] + rng.gauss() * 34 + 5, 0, 255)}); if (j >= 0) { sown++; this.tally.wild++; }
                }
            }); return sown;
        }
        /* anywhere somebody hasn't built, walked or flooded */
        canGrow(x, z) { return this.keepOff ? !this.keepOff(x, z) : this.land.roadGap(x, z) > 3; }

        /* ------------------------------------------------------------ four times a year the ground itself moves on */
        ground(m, w) {
            const {land, soil, grass, scrub, litter, char, shade, graze, damp, mown} = this, summer = m === 8;
            for (let i = 0; i < G; i++) {
                const s = shade[i], g = graze[i], sl = land.gslope[i]; char[i] = Math.max(0, char[i] - 0.09); mown[i] = m === 5 ? 0 : mown[i]; litter[i] = clamp(litter[i] + s * 0.06 - 0.022 * (1 - s), 0, 1);
                const gt = sat(soil[i] / 42) * (0.42 + 0.62 * damp[i]) * (1 - s * 0.82) * (1 - char[i]) * (1 - scrub[i] * 0.45) - land.rocky[i] * 0.4; grass[i] = clamp(grass[i] + (sat(gt) - grass[i]) * 0.2 - (summer && g > 0.6 ? 0.03 : 0), 0, 1);
                const st = sat((0.78 - g * 1.4) * sat(soil[i] / 16) * (1 - s * 0.85) - char[i]) * (0.35 + VALE.hash(i, 2) * 0.75); scrub[i] = clamp(scrub[i] + (st - scrub[i]) * (st > scrub[i] ? 0.017 : 0.06), 0, 1);
                soil[i] = clamp(soil[i] + s * 0.11 + litter[i] * 0.06 + this.hold[i] * 0.04 - (w.storm ? 0.7 : 0.05) * sl * (1 - grass[i] * 0.8) * (1 - s) * (1 - scrub[i] * 0.6) * (1 - this.hold[i]), 1, 130);
            } this.grazing();
        }

        /* ------------------------------------------------------------ pictures of it */
        fields(a, b) {
            const {soil, grass, scrub, litter, char, shade, damp, graze, mown} = this;
            for (let i = 0; i < G; i++) { const k = i * 4, s = scrub[i]; a[k] = clamp(grass[i] * (1 - graze[i] * 0.3), 0, 1) * 255; a[k + 1] = sat(s * 1.1 - 0.06) * 255; a[k + 2] = sat(litter[i] * 1.15) * 255; a[k + 3] = sat(damp[i] * 0.8 + this.wetAdd[i]) * 255; b[k] = char[i] * 255; b[k + 1] = sat(soil[i] / 58) * 255; b[k + 2] = shade[i] * 255; b[k + 3] = mown[i] * 255; }
        }
        /* bushes for the painter: he doesn't count them, but he can see them */
        bushes(o) {
            const r = VALE.rng(99), {land, scrub, shade} = this, K = VALE.SPECIES; let n = 0; const put = (kind, x, z, h, l, c) => { if (n >= o.max) return; o.id[n] = c; o.x[n] = x; o.z[n] = z; o.y[n] = land.height(x, z); o.h[n] = h; o.r[n] = h * K[kind].wide; o.sp[n] = K[kind].id; o.st[n] = 2; o.hp[n] = 230; o.luck[n] = l; n++; };
            for (let i = 0; i < G; i++) { const a = r(), b = r(), c = r(), d = r(), s = scrub[i]; if (s < 0.12 || a > s * 0.86) continue; const x = land.cx(i) + (b - 0.5) * 3.8, z = land.cz(i) + (c - 0.5) * 3.8; if (this.keepOff && this.keepOff(x, z)) continue; const w = land.wet[i], dry = land.soil[i] < 26 || w < 0.26; put(shade[i] > 0.5 || w > 0.5 ? 'bramble' : dry ? (d < 0.55 ? 'lavender' : d < 0.8 ? 'juniper' : 'box') : d < 0.5 ? 'broom' : d < 0.75 ? 'bramble' : 'box', x, z, (dry && d < 0.55 ? 0.42 : 0.7 + d * 0.5) * (0.6 + s * 0.7), (a * 7.7) % 1, i); } o.n = n; return o;
        }

        /* ------------------------------------------------------------ fire. Returns something you can turn the handle on, an hour at a time */
        fire(x, z, wind, dry) {
            const {land, T, rng} = this, eco = this, heat = new Uint8Array(G), cut = new Uint8Array(G), burning = new Set([land.cell(x, z)]); heat[land.cell(x, z)] = 1; const byCell = new Map(); for (let i = 0; i < T.n; i++) if (T.st[i] === ST.alive) { const c = land.cell(T.x[i], T.z[i]); (byCell.get(c) || byCell.set(c, []).get(c)).push(i); }
            const fuel = c => { if (cut[c]) return 0; let f = eco.scrub[c] * 0.62 + eco.grass[c] * 0.4 * (1 - eco.graze[c] * 0.5) * (1 - eco.mown[c] * 0.8) + eco.litter[c] * 0.2; const t = byCell.get(c); if (t) t.forEach(i => { const s = VALE.spOf(T.sp[i]); f += (s.burn - 0.32) * Math.min(1, T.h[i] / 5) * 0.8; }); return sat(f) * sat(1.35 - eco.damp[c] * 1.5) * (land.reach.some((r, k) => eco.springs[k].flow > 0.25 && r.has(c)) ? 0.05 : 1) * (eco.block[c] ? 0.35 : 1); };
            return {heat, cut, burning, burnt: 0, lost: [], hours: 0, done: false,
                step() { this.hours++; const next = new Set(); burning.forEach(c => { const X = c % GN, Z = (c / GN) | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const u = X + a, v = Z + b; if (u < 1 || v < 1 || u >= GN - 1 || v >= GN - 1) continue; const d = v * GN + u; if (heat[d]) continue; const along = (a * wind[0] + b * wind[1]) / Math.hypot(a, b), up = (land.gy[d] - land.gy[c]) / 6; const p = fuel(d) * (0.2 + 0.34 * Math.max(-0.4, along) + clamp(up, -0.1, 0.24)) * dry; if (rng() < p) next.add(d); } if (++heat[c] > 5) { heat[c] = 200; burning.delete(c); this.char(c); } }); next.forEach(d => { heat[d] = 1; burning.add(d); }); if (!burning.size) this.done = true; return burning.size; },
                char(c) { this.burnt++; const h = eco.shade[c]; eco.char[c] = 1; eco.scrub[c] *= 0.08; eco.grass[c] *= 0.15; eco.litter[c] = 0; (byCell.get(c) || []).forEach(i => { if (!eco.alive(i)) return; const s = VALE.spOf(T.sp[i]), tough = s.key === 'oak' || s.key === 'holm' ? 0.42 : 0; if (i === eco.motherOak || rng() < tough + Math.min(0.24, T.h[i] * 0.012) - s.burn * 0.12) { T.flag[i] |= FLAG.scorched; T.hp[i] = Math.max(40, T.hp[i] - 90); eco.note(i, 'fire'); } else { this.lost.push(i); if (T.h[i] < 1.2) { eco.kill(i, 'fire'); eco.gone(i); } else eco.kill(i, 'fire', ST.burnt); } }); void h; },
                douse() { burning.forEach(c => this.char(c)); burning.clear(); this.done = true; }};
        }

        /* ------------------------------------------------------------ into a string and back */
        save() { const T = this.T, n = T.n, q = (a, f) => { const o = new Uint16Array(n); for (let i = 0; i < n; i++) o[i] = f(a[i]); return VALE.tie(o); }, b = a => VALE.fold(a.subarray(0, n)), g = (a, k) => { const o = new Uint8Array(G); for (let i = 0; i < G; i++) o[i] = clamp(Math.round(a[i] * k), 0, 255); return VALE.fold(o); }; return {n, m: this.month, x: q(T.x, v => (v + HALF) * 63), z: q(T.z, v => (v + HALF) * 63), h: q(T.h, v => v * 1000), r: q(T.r, v => v * 1000), sp: b(T.sp), st: b(T.st), hp: b(T.hp), hd: b(T.hardy), og: b(T.org), lk: q(T.luck, v => v * 65000), ag: VALE.tie(T.age.slice(0, n)), bo: VALE.tie(T.born.slice(0, n)), di: VALE.tie(T.died.slice(0, n)), wy: b(T.why), fl: VALE.tie(T.flag.slice(0, n)), soil: g(this.soil, 1.9), grass: g(this.grass, 63), scrub: g(this.scrub, 63), litter: g(this.litter, 63), char: g(this.char, 63), notes: this.notes, names: this.names, mo: this.motherOak, rain: this.rain, ry: this.rainYear, flock: this.flock, jays: this.jays, springs: this.springs, tally: this.tally, rng: this.rng.get()}; }
        load(o) { const T = this.T, n = o.n, q = (s, a, f) => { const v = VALE.untie(s, Uint16Array); for (let i = 0; i < n; i++) a[i] = f(v[i]); }, b = (s, a) => a.set(VALE.unfold(s, n)), g = (s, a, k) => { const v = VALE.unfold(s, G); for (let i = 0; i < G; i++) a[i] = v[i] / k; }; T.st.fill(0); T.n = n; this.month = o.m; q(o.x, T.x, v => v / 63 - HALF); q(o.z, T.z, v => v / 63 - HALF); q(o.h, T.h, v => v / 1000); q(o.r, T.r, v => v / 1000); b(o.sp, T.sp); b(o.st, T.st); b(o.hp, T.hp); b(o.hd, T.hardy); b(o.og, T.org); q(o.lk, T.luck, v => v / 65000); T.age.set(VALE.untie(o.ag, Uint16Array)); T.born.set(VALE.untie(o.bo, Int16Array)); T.died.set(VALE.untie(o.di, Int16Array)); b(o.wy, T.why); T.flag.set(VALE.untie(o.fl, Uint16Array)); for (let i = 0; i < n; i++) T.y[i] = this.land.height(T.x[i], T.z[i]); this.free = []; for (let i = 0; i < n; i++) if (!T.st[i]) this.free.push(i); g(o.soil, this.soil, 1.9); g(o.grass, this.grass, 63); g(o.scrub, this.scrub, 63); g(o.litter, this.litter, 63); g(o.char, this.char, 63); Object.assign(this, {notes: o.notes || {}, names: o.names || {}, motherOak: o.mo, rain: o.rain, rainYear: o.ry, flock: o.flock, jays: o.jays, springs: o.springs, tally: o.tally}); this.rng.set(o.rng); this.canopy(); this.ver++; }
    }
    VALE.Eco = Eco;
})();
