/* The four elements, the four helpers, and what happens when one of each hold hands. Same rules as magic.js: numbers live in cards.js, this is the waving about. */
(function () {
    'use strict';
    const WL = window.WL, {TAU, SPR, FX, clamp, lerp} = WL, Mg = WL.Magic, {Spell, S, grow} = Mg, sin = Math.sin, cos = Math.cos, PI = Math.PI, rnd = WL.rnd, ease = WL.ease, snd = (n, o) => WL.Snd && WL.Snd.play(n, o), put = (h, ...a) => WL.Foes.put(h, ...a), UP = [0, 1, 0];
    /* n directions worth facing: the thick of it first, then other people, then wherever's left */
    const aims = (run, w, n, r) => { const f = run.crowd(w.x, w.z, r, 1.8) || run.closest(w.x, w.z, r), a0 = f ? Math.atan2(f.x - w.x, f.z - w.z) : w.yaw || 0, out = [a0]; for (let i = 1; i < n; i++) { const g = run.closest(w.x, w.z, r, q => { const a = Math.atan2(q.x - w.x, q.z - w.z); return out.some(b => Math.abs(WL.turn(b, a)) < 0.75); }); out.push(g ? Math.atan2(g.x - w.x, g.z - w.z) : a0 + i * TAU / n); } return out; };
    const seen = (run, x, z) => Math.abs(x - run.me.x) < 14 * run.zoom && z - run.me.z > -15 * run.zoom && z - run.me.z < 9 * run.zoom;

    /* ================================================================ fire. Being warm is catching */
    const FIRE = [[1, 0.9, 0.5], [1, 0.68, 0.26], [1, 0.42, 0.2]], HALF = 0.62;
    const light = (f, s, d) => { if (f.gone) return; f.burn = Math.max(f.burn, s); f.warm = Math.max(f.warm, d); };
    /* everybody who's glowing gets a little calmer, twice a second or so */
    const smoulder = (sp, dt) => { sp.tk = (sp.tk || 0) - dt; if (sp.tk > 0) return; sp.tk = 0.4; const L = sp.run.foes, n = L.length; for (let i = 0; i < n; i++) { const f = L[i]; if (f.burn > 0 && !f.gone) { f.burn -= 0.4; sp.run.hurt(f, f.warm, sp.id, 0, 0, Math.random() < 0.8); } } };
    /* somebody popped while they were glowing. A moment later the people next to them find out */
    const ember = (sp, f) => { if (sp.F.length < 26) sp.F.push({x: f.x, z: f.z, y: f.y + f.k.h * 0.4, t: 0.11}); };
    const flares = (sp, dt, dmg, r, glow) => { const run = sp.run, L = sp.F; if (!L.length) return; let w = 0; const n = L.length; for (let i = 0; i < n; i++) { const p = L[i]; p.t -= dt; if (p.t > 0) { L[w++] = p; continue; } run.near(p.x, p.z, r, (f, dx, dz) => { light(f, glow, dmg * 0.3); run.hurt(f, dmg, sp.id, dx * 3, dz * 3); }); FX.halo(p.x, p.y, p.z, 0.2, r * 1.35, '#ffc07a', 0.3); FX.burst(p.x, p.y, p.z, 7, {spr: ['flame', 'spark'], cols: ['#ffe08a', '#ff9a4d', '#ff6a3d'], size: 0.34, speed: 4.2, grav: -1.5, life: 0.5}); snd('flare'); } for (let i = n; i < L.length; i++) L[w++] = L[i]; L.length = w; };
    /* a small flame over anyone who's glowing */
    const glowing = (run, dt) => { let n = 0; for (const f of run.foes) { if (!(f.burn > 0) || f.hidden || !seen(run, f.x, f.z)) continue; if (++n > 70) break; const y = f.y + f.lift + f.k.h * f.s, q = f.born * 9 + f.r * 40; FX.sprite(SPR.flame, f.x + 0.03 * sin(q), y * 0.92 + 0.1, f.z + 0.06, 0.24 * Math.min(1.7, f.s) * (0.88 + 0.16 * sin(q * 1.7)) * clamp(f.burn * 3, 0.4, 1), 0.12 * sin(q), FIRE[1], 0.95, 0.25); if (Math.random() < dt * 3) FX.p(SPR.spark, f.x + rnd(-0.2, 0.2), y * 0.7, f.z, 0, rnd(0.8, 1.8), 0, 0.5, 0.16, 0, FIRE[0], 1, 0.7); } };
    S.flame = class extends Spell {
        constructor(r, id, lv) { super(r, id, lv); this.F = []; }
        idle() { return !this.run.closest(this.run.me.x, this.run.me.z, this.v('reach') * this.wide + 1.5); }
        cast(w, k) { aims(this.run, w, this.v('many') + this.extra, this.v('reach') * this.wide + 2).forEach((a, i) => this.L.push({w, a, k, t: -i * 0.09, hit: new Set()})); snd('flame'); }
        ember(f) { if (this.lv >= 3) ember(this, f); }
        move(dt) {
            const run = this.run, R = this.v('reach') * this.wide, d = this.v('dmg'), glow = this.v('glow') * run.m.last;
            this.sweep(p => { p.t += dt; if (p.t < 0) return; const t = p.t / 0.48; if (t > 1) return false; p.r = R * (0.3 + 0.7 * ease.out3(t)); run.near(p.w.x, p.w.z, p.r, (f, dx, dz) => { if (p.hit.has(f)) return; if (Math.hypot(dx, dz) > f.r + 0.45 && Math.abs(WL.turn(p.a, Math.atan2(dx, dz))) > HALF) return; p.hit.add(f); light(f, glow * (this.kept ? 1.9 : 1), d * 0.24 * p.k * (this.kept ? 1.5 : 1)); run.hurt(f, d * p.k, this.id, sin(p.a) * 2.4, cos(p.a) * 2.4); }); });
            smoulder(this, dt); flares(this, dt, d * 0.62, 1.15 * this.wide, glow);
        }
        draw(dt) {
            const R = this.v('reach') * this.wide; this.L.forEach(p => {
                if (p.t < 0) return; const t = p.t / 0.48, x = p.w.x, z = p.w.z, o = p.k < 1 ? 0.6 : 1;
                for (let i = FX.many(dt * 60 * (2 + R * 0.36)); i > 0; i--) { const u = rnd(-1, 1), a = p.a + u * HALF * 0.92, v = R * rnd(2.2, 3.4), c = FIRE[Math.abs(u) > 0.62 ? 2 : Math.random() < 0.55 ? 1 : 0]; FX.p(SPR.flame, x + sin(a) * 0.4, rnd(0.35, 0.95), z + cos(a) * 0.4, sin(a) * v, rnd(0.1, 0.9), cos(a) * v, rnd(0.3, 0.46), 0.2, rnd(0.55, 0.95), c, o, 0.22, {rot: rnd(-0.35, 0.35), drag: 2.6, spin: rnd(-1, 1)}); }
                /* the front of it, drawn properly, so it reads as one fan and not a lot of sparks */
                const n = 7; for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, a = p.a + u * HALF * 0.86, r = p.r * (0.92 - 0.1 * u * u), s = (0.5 + 0.12 * sin(i * 2.3 + p.t * 30)) * (1 - 0.35 * Math.abs(u)) * (0.6 + 0.12 * R); FX.sprite(SPR.flame, x + sin(a) * r, 0.42 + s * 0.4, z + cos(a) * r, s * (1 - t * 0.35), u * -0.35, FIRE[i % 2 ? 1 : 2], o * (1 - t * t), 0.12); }
                FX.glow(x + sin(p.a) * p.r * 0.6, z + cos(p.a) * p.r * 0.6, R * 0.75, [1, 0.55, 0.25], 0.5 * (1 - t));
            }); glowing(this.run, dt);
        }
    };

    /* ================================================================ water. out: how far along it is, 0 to 1 */
    const crest = (pts, h, o, inner) => { /* pts: [x, z] along the front, in order. A wall of water, a lighter one behind it, and a lace edge */
        const n = pts.length, at = (y, back) => pts.map((p, i) => [p[0] - p[2] * back, y * p[4], p[1] - p[3] * back]); FX.ribbon(at(h * 0.5, 0), t => h * 0.5 * (0.35 + 0.65 * Math.pow(sin(PI * clamp(t * 0.94 + 0.03, 0, 1)), 0.45)), UP, inner || [0.2, 0.68, 0.76], 0.86 * o, 0, 0); FX.ribbon(at(h * 0.4, 0.34), t => h * 0.4 * (0.35 + 0.65 * Math.pow(sin(PI * clamp(t * 0.94 + 0.03, 0, 1)), 0.45)), UP, [0.5, 0.88, 0.9], 0.6 * o, 0, 0);
        for (let i = 0; i < n; i++) { const p = pts[i], q = (i * 7 % 5) / 5, s = (0.3 + 0.12 * q) * (0.6 + 0.4 * p[4]) * (0.55 + h * 0.45); FX.sprite(SPR.foam, p[0] + p[2] * 0.1, h * p[4] * (0.98 + 0.06 * q) + 0.05, p[1] + p[3] * 0.1, s, (q - 0.5) * 0.5, [0.9, 1, 1], o, 0); if (i % 2) FX.sprite(SPR.foam, p[0] + p[2] * 0.2, 0.12, p[1] + p[3] * 0.2, s * 0.8, 0, [0.8, 0.97, 1], 0.8 * o, 0); }
    };
    const spray = (x, z, dt, k) => { for (let i = FX.many(dt * k); i > 0; i--) FX.p(SPR.drop, x + rnd(-0.4, 0.4), rnd(0.5, 1.3), z + rnd(-0.4, 0.4), rnd(-1.4, 1.4), rnd(1, 3.4), rnd(-1.4, 1.4), 0.55, 0.17, 0.05, [0.78, 0.96, 1], 1, 0.25, {rot: 0, grav: 8}); };
    /* swept along with everything else: anything thrown at her */
    const rinse = (run, hit) => { for (const s of run.shots) if (!s.t9 && hit(s.x, s.z)) { s.t = 99; FX.burst(s.x, s.y, s.z, 4, {spr: 'drop', cols: ['#c4f5f5', '#fff'], size: 0.2, speed: 2.5}); } };
    S.tide = class extends Spell {
        idle() { return this.quietly(); }
        cast(w, k) { if (k < 1 && this.L.length > 5) return; const n = k < 1 ? 1 : this.v('many') + (this.extra ? 1 : 0), a = aims(this.run, w, 1, 9)[0]; for (let i = 0; i < n; i++) { const b = a + i / n * TAU; this.L.push({x: w.x + sin(b) * 0.3, z: w.z + cos(b) * 0.3, a: b, t: -i * 0.07, k, hit: new Set(), hw: 0.5, h: 0}); } snd('tide'); }
        move(dt) {
            const run = this.run, W = this.v('reach') * this.wide, V = 8.2, life = this.v('far') / V * 1.28 * (this.kept ? 1.25 : 1);
            this.sweep(p => {
                p.t += dt; if (p.t < 0) return; const t = p.t / life; if (t > 1) return false; const v = V * (1 - 0.44 * t), s = sin(p.a), c = cos(p.a); p.x += s * v * dt; p.z += c * v * dt; p.hw = W * (0.4 + 0.6 * ease.out(Math.min(1, t * 2))); p.h = (1.05 + 0.13 * this.lv) * ease.out(Math.min(1, t * 6)) * (t > 0.72 ? 1 - Math.pow((t - 0.72) / 0.28, 1.5) : 1); p.o = t > 0.78 ? (1 - t) / 0.22 : 1;
                const inside = (dx, dz, r) => { const u = dx * s + dz * c, q = dx * c - dz * s, lag = 0.3 * p.hw * Math.pow(q / p.hw, 2); return Math.abs(q) < p.hw + r && u + lag < 0.7 + r && u + lag > -0.8 - r; };
                run.near(p.x, p.z, p.hw + 0.6, (f, dx, dz) => { if (!inside(dx, dz, f.r * 0.6)) return; if (!f.boss) { const m = f.elite ? 3.2 : Math.max(1, f.k.mass * 0.45); f.kx = s * v * 1.12 / m; f.kz = c * v * 1.12 / m; } if (p.hit.has(f)) return; p.hit.add(f); run.hurt(f, this.v('dmg') * p.k, this.id); }); rinse(run, (x, z) => inside(x - p.x, z - p.z, 0.2)); if (this.kept) for (const q of run.drops) if (!q.go && inside(q.x - p.x, q.z - p.z, 0.4)) { q.go = 0.15; q.far = true; }
            });
        }
        draw(dt) { this.L.forEach(p => { if (p.t < 0 || p.h < 0.05) return; const s = sin(p.a), c = cos(p.a), n = 13, pts = []; for (let i = 0; i < n; i++) { const e = i / (n - 1) * 2 - 1, q = e * p.hw, lag = 0.3 * p.hw * e * e; pts.push([p.x + c * q - s * lag, p.z - s * q - c * lag, s, c, 1 - 0.42 * e * e + 0.05 * sin(i * 1.9 + p.t * 13)]); } FX.shadow(p.x - s * 0.3, 0, p.z - c * 0.3, p.hw * 0.9, 0.2 * p.o); FX.disc(p.x - s * 0.7, p.z - c * 0.7, p.hw * 0.85, [0.6, 0.93, 0.98], 0.3 * p.o, 0.1); crest(pts, p.h, p.o * (p.k < 1 ? 0.62 : 1)); spray(p.x + c * rnd(-p.hw, p.hw), p.z - s * rnd(-p.hw, p.hw), dt, 34); }); }
    };

    /* ================================================================ wind */
    const LEAF = [[0.72, 0.9, 0.6], [1, 0.86, 0.6], [1, 0.72, 0.84], [0.95, 1, 0.98]];
    /* one whirlwind: draw everybody in, turn them round, and mostly soothe the middle */
    const whirl = (sp, p, dt, dmg, R, pull) => { const run = sp.run; p.tk = (p.tk || 0) - dt; const bite = p.tk < 0; if (bite) p.tk = 0.24; run.near(p.x, p.z, R * pull, (f, dx, dz) => { const d = Math.hypot(dx, dz) || 0.1; if (!f.boss && f.k.mass < 5) { const m = f.elite ? 4 : Math.max(1, f.k.mass * 0.6), q = clamp(d / (R * 0.5), 0, 1); f.kx = (-dx / d * 5.2 * q + dz / d * 4.4) / m; f.kz = (-dz / d * 5.2 * q - dx / d * 4.4) / m; } if (bite && d < R + f.r) run.hurt(f, dmg, sp.id, undefined, undefined, Math.random() < 0.5); }); };
    /* narrow at the bottom, wide at the top, and a bit of a lean */
    const funnel = (run, p, R, o, t, H, c1, c2) => {
        const lean = u => 0.16 * sin(t * 4 + u * 3), wide = u => R * (0.13 + 0.8 * Math.pow(u, 1.35)), mid = []; for (let j = 0; j <= 9; j++) { const u = j / 9; mid.push([p.x + lean(u), 0.04 + u * H, p.z]); } FX.ribbon(mid, u => wide(u) * 1.12, run.camRight || [1, 0, 0], c1, u => o * 0.62 * (1 - 0.45 * u), 1, 0.05);
        for (let k = 0; k < 5; k++) { const pts = [], solid = k < 3; for (let j = 0; j <= 20; j++) { const u = (k * 0.13 + j / 20 * (1 - k * 0.13)), a = k * 1.3 + u * 8.2 - t * 12, r = wide(u) * (1.04 + 0.06 * sin(t * 8 + j)); pts.push([p.x + cos(a) * r + lean(u), 0.05 + u * H, p.z + sin(a) * r * 0.9]); } FX.ribbon(pts, u => (solid ? 0.075 : 0.05) + 0.1 * u, UP, solid ? c1 : c2 || [1, 1, 1], u => o * (solid ? 0.9 : 0.85) * (u > 0.88 ? (1 - u) * 8.3 : u < 0.08 ? u * 12 : 1), solid ? 0 : 1, solid ? 0 : 0.25); }
        for (let i = 0; i < 9; i++) { const u = (WL.hash(i, 3) + t * (0.35 + 0.2 * WL.hash(i, 5))) % 1, a = i * 2.4 - t * (9 - 3 * u), r = wide(u) * 1.35 + 0.12; FX.sprite(i % 3 ? SPR.leaf : SPR.petal, p.x + cos(a) * r, 0.15 + u * H, p.z + sin(a) * r * 0.9, 0.17, a * 2, LEAF[i % 4], o * sin(PI * Math.min(1, u * 1.05)), 0); }
        FX.shadow(p.x, 0, p.z, R * 0.8, 0.26 * o); FX.disc(p.x, p.z, R, c1, 0.5 * o, 0.76); FX.disc(p.x, p.z, R * (0.3 + (t * 1.4 % 1) * 0.7), [1, 1, 1], 0.3 * o * (1 - t * 1.4 % 1), 0.8);
    };
    S.gale = class extends Spell {
        idle() { return this.quietly(); }
        cast(w, k) { if (k < 1 && this.L.length > 4) return; const n = k < 1 ? 1 : this.v('many') + (this.extra ? 1 : 0); aims(this.run, w, n, 9).forEach((a, i) => this.L.push({x: w.x + sin(a) * 0.6, z: w.z + cos(a) * 0.6, a, t: -i * 0.12, life: this.v('last') * this.run.m.last, k, think: 0.5, s0: rnd(9)})); snd('gale'); }
        move(dt) {
            const run = this.run, R = this.v('reach') * this.wide, pull = this.lv >= 2 ? 2.1 : 1.6; this.sweep(p => {
                p.t += dt; if (p.t < 0) return; if (p.t > p.life) return false; p.think -= dt; if (p.think < 0) { p.think = rnd(0.7, 1.1); const f = run.crowd(p.x, p.z, 7, R); p.goal = f ? Math.atan2(f.x - p.x, f.z - p.z) : p.a + rnd(-1, 1); } if (p.goal !== undefined) p.a = WL.dampAngle(p.a, p.goal, 2.4, dt); const v = 2.9 * Math.min(1, p.t * 3); p.x += sin(p.a) * v * dt; p.z += cos(p.a) * v * dt; whirl(this, p, dt, this.v('dmg') * p.k, R, pull); if (this.kept) rinse(run, (x, z) => Math.hypot(x - p.x, z - p.z) < R * 1.4);
                if (this.lv >= 4 && p.k === 1) { let c = 0; for (const d of run.drops) if (!d.go && Math.abs(d.x - p.x) < R * 1.4 && Math.abs(d.z - p.z) < R * 1.4) { d.go = 0.15; d.far = true; if (++c > 5) break; } }
            });
        }
        draw() { const R = this.v('reach') * this.wide; this.L.forEach(p => { if (p.t < 0) return; const o = clamp(p.t * 4, 0, 1) * clamp((p.life - p.t) * 3, 0, 1); funnel(this.run, p, R * (0.6 + 0.4 * o), o * (p.k < 1 ? 0.55 : 1), p.t + p.s0, 1.9 + 0.13 * this.lv, [0.55, 0.9, 0.76]); }); }
    };

    /* ================================================================ earth */
    const HOLD = 0.62, sift = (L, f) => { let w = 0; for (let i = 0; i < L.length; i++) if (f(L[i]) !== false) L[w++] = L[i]; L.length = w; };
    /* stones wait underground (t below 0), come up all at once, think about it, and go back */
    const rise = (run, id, L, dt, hold) => sift(L, p => { const was = p.t; p.t += dt; if (p.t < 0) return; if (was < 0) { run.near(p.x, p.z, p.r, (f, dx, dz) => { const d = Math.hypot(dx, dz) || 1; if (!f.boss) { f.root = Math.max(f.root, hold); f.sq = 0.55; if (!f.elite && f.k.mass < 5) f.lift = Math.max(f.lift, 0.75); } run.hurt(f, p.d, id, dx / d * 3, dz / d * 3); }); FX.puff(p.x, 0.12, p.z, 3, ['#e8d3b0', '#d3b48a'], 0.42); FX.burst(p.x, 0.3, p.z, 6, {spr: 'rock', cols: ['#e3c196', '#b98b59', '#94c872'], size: 0.22, speed: 4.6, up: 1.7, grav: 12, add: 0}); FX.ring(p.x, p.z, 0.2, p.r * 1.25, 0.35, '#ffe2b0', {add: 0.25, a: 0.6}); snd('quake'); if (p.r > 0.95 && p.k === 1) run.bump(0.07); if (p.gem) { run.drop(p.x, p.z, 3 + run.t / 90); FX.burst(p.x, 1, p.z, 12, {spr: ['gem', 'twinkle'], cols: ['#a9f5d4', '#fff', '#ffe08a'], size: 0.34, speed: 5, up: 1.4, grav: 6}); snd('sparkle', {k: 1}); } } if (p.t > HOLD + 0.3) return false; });
    const stones = (run, L) => { const H = run.herd.spire, me = run.me; L.forEach(p => { if (p.t < 0) { if (p.t > -0.25) FX.shadow(p.x, 0, p.z, p.r * (1 + p.t * 2), 0.3); return; } const up = p.t < 0.13 ? ease.back(p.t / 0.13) : p.t > HOLD ? 1 - ease.in((p.t - HOLD) / 0.3) : 1, s = p.r * 1.24, q = p.z > me.z - 0.2 && Math.abs(p.x - me.x) < 1.2 ? lerp(0.42, 0.9, clamp((p.z - me.z) / 3.4, 0, 1)) : 0.92; put(H, p.x, run.place.ground(p.x, p.z) - 1.4 * s * (1 - up), p.z, p.y, s, q, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0); FX.shadow(p.x, 0, p.z, p.r * 0.95, 0.34 * clamp(up, 0, 1)); if (p.gem) { FX.sprite(SPR.glow, p.x, 1.5 * s * up, p.z, 0.8, 0, [0.6, 1, 0.82], 0.7, 0.8); FX.sprite(SPR.gem, p.x, 1.55 * s * up, p.z, 0.3, 0.1 * sin(p.t * 9), [0.62, 0.96, 0.82], 1, 0); } }); };
    S.stone = class extends Spell {
        idle() { return !this.run.closest(this.run.me.x, this.run.me.z, 6.5); }
        cast(w, k) { const n = this.v('many') + this.extra, r = this.v('reach') * this.wide, rows = k < 1 ? 1 : this.v('rows'); aims(this.run, w, rows, 7).forEach((a, j) => { for (let i = 0; i < n; i++) { const d = 1.05 + i * r * 1.18, o = (i % 2 - 0.5) * 0.24, gem = this.kept && Math.random() < 1 / 6; this.L.push({gem, x: w.x + sin(a) * d + cos(a) * o, z: w.z + cos(a) * d - sin(a) * o, t: -0.05 - i * 0.055 - j * 0.1, r, d: this.v('dmg') * k * (gem ? 2 : 1), k, y: rnd(TAU)}); } }); }
        move(dt) { rise(this.run, this.id, this.L, dt, this.v('hold')); }
        draw() { stones(this.run, this.L); }
    };

    /* ================================================================ the four helpers */
    /* throw the spare: it goes from person to person and then comes home */
    const DOWN = 1.25, BLUE = {c: [1, 1, 1], glow: [0.6, 0.72, 1], halo: '#bcd0ff', cols: ['#fff3c0', '#bcd0ff']};
    const spare = (w, a, tgt, k, left) => ({w, x: w.x, z: w.z, a, tgt, k, t: 0, left, hit: new Set(), home: false});
    const lob = (sp, w, k, n, left) => { const f = sp.run.closest(w.x, w.z, 8); if (!f) return; for (let i = 0; i < n; i++) sp.L.push(spare(w, Math.atan2(f.x - w.x, f.z - w.z) + (i ? (i % 2 ? 0.9 : -0.9) * Math.ceil(i / 2) : 0), i ? null : f, k, left)); snd('spare'); };
    const six = (sp, left) => { const run = sp.run, me = run.me, used = new Set(); for (let i = 0; i < 6; i++) { const f = run.closest(me.x, me.z, 9, q => used.has(q)); if (f) used.add(f); sp.L.push(spare(me, f ? Math.atan2(f.x - me.x, f.z - me.z) : i / 6 * TAU, f || null, 1, left)); } snd('spare'); };
    const fetch = (sp, p, dt, dmg, C, then) => { const run = sp.run, me = p.w; C = C || BLUE; p.t += dt; if (p.t > 4) return false; if (!p.home && (!p.tgt || p.tgt.gone || p.tgt.hidden || p.hit.has(p.tgt))) p.tgt = p.left > 0 ? run.closest(p.x, p.z, 5, q => p.hit.has(q)) : null; if (!p.tgt) p.home = true; const gx = p.home ? me.x : p.tgt.x, gz = p.home ? me.z : p.tgt.z, d = Math.hypot(gx - p.x, gz - p.z); p.a = WL.dampAngle(p.a, Math.atan2(gx - p.x, gz - p.z), 9 + p.t * 5, dt); const v = Math.min(12.5, 7 + p.t * 14); p.x += sin(p.a) * v * dt; p.z += cos(p.a) * v * dt; if (p.home) return d > 0.55; run.near(p.x, p.z, 0.36 * sp.wide, f => { if (p.hit.has(f)) return; p.hit.add(f); p.left--; if (then) then(f); run.hurt(f, dmg * p.k, sp.id, sin(p.a) * 4, cos(p.a) * 4); FX.burst(p.x, 0.8, p.z, 4, {spr: ['star', 'spark'], cols: C.cols, size: 0.24, speed: 3}); snd('clang'); return true; }); };
    const out = (run, p, C) => { put(run.herd.ward, p.x, 0.78, p.z, p.t * 17, 0.92, 1, 0, DOWN, ...C.c, 0, 0, 0, 0, 0.1); FX.shadow(p.x, 0, p.z, 0.3, 0.24); FX.sprite(SPR.glow, p.x, 0.78, p.z, 0.6, 0, C.glow, 0.4 * (p.k < 1 ? 0.5 : 1), 0.8); };
    /* the ones she's holding: mended one at a time, and carried round in a ring. The next one fades in as it's nearly done */
    const mended = (sp, dt) => { const me = sp.run.me; sp.ra = (sp.ra || 0) + dt * 1.5; if (sp.charge < sp.full) { sp.fix -= dt; if (sp.fix < 0) { sp.charge++; sp.fix = sp.rest; snd('ready'); FX.halo(me.x, me.y + 0.9, me.z, 0.5, 1.5, '#bcd0ff', 0.35); } } else sp.fix = sp.rest; };
    const rack = (sp, C) => { const run = sp.run, me = run.me, H = run.herd.ward, n = sp.full, r = 0.98 + 0.045 * Math.max(0, n - 4), s = Math.min(1, 0.72 + 1.4 / n); for (let i = 0; i < n; i++) { const a = sp.ra + i / n * TAU, on = i < sp.charge, q = i === sp.charge ? 1 - clamp(sp.fix / sp.rest, 0, 1) : 0, x = me.x + sin(a) * r, z = me.z + cos(a) * r, tip = cos(a) > 0 ? -0.5 : 0.35; if (on) put(H, x, me.y + 0.82 + 0.05 * sin(sp.ra * 2 + i), z, a, 1.12 * s, 1, 0, tip, ...C.c, C.tint || 0, 0, 0, 0, 0.12); else if (q > 0.02) put(H, x, me.y + 0.82, z, a, (0.55 + 0.4 * q) * s, 1, 0, tip, 0.75, 0.8, 1, 0.5, 0, 0, 0.72 - 0.35 * q, 0); } };
    S.shield = class extends Spell {
        constructor(r, id, lv) { super(r, id, lv); this.charge = 0; this.fix = 0.6; }
        get full() { return this.v('charges'); } get rest() { return this.every(WL.perk('shield', 'ward', this.lv, this.run.shine.shield || 0)); }
        idle() { return !this.run.closest(this.run.me.x, this.run.me.z, 7.5); }
        cast(w, k) { lob(this, w, k, 1 + (k < 1 ? 0 : this.extra), this.v('bounces')); }
        /* somebody's about to bump her. Not today */
        block(x, z) { if (this.charge < 1) return false; this.charge--; const run = this.run, me = run.me, R = this.v('reach') * this.wide, big = this.lv >= 3; me.safe = 0.9; run.near(me.x, me.z, R, (f, dx, dz) => { const d = Math.hypot(dx, dz) || 1; run.hurt(f, this.v('dmg') * (big ? 3.4 : 2), this.id, dx / d * 11, dz / d * 11); }); ward(run, R, big); if (this.kept) six(this, this.v('bounces')); if (Math.random() < 0.3) WL.emit('talk', 'ward'); return true; }
        move(dt) {
            mended(this, dt); this.sweep(p => fetch(this, p, dt, this.v('dmg')));
        }
        draw() { rack(this, BLUE); this.L.forEach(p => out(this.run, p, BLUE)); }
    };
    /* what a stopped bump looks like */
    const ward = (run, R, big) => { const me = run.me; snd('ward'); run.bump(0.14); FX.sprite(SPR.bubble, me.x, me.y + 0.95, me.z, 1.6, 0, [0.7, 0.8, 1], 0.8, 0.4); FX.halo(me.x, me.y + 0.95, me.z, 0.8, R * 1.15, '#bcd0ff', 0.45); FX.ring(me.x, me.z, 0.6, R, 0.45, '#a9c0ff', big ? {tile: 3, spin: 1} : {}); FX.burst(me.x, me.y + 0.95, me.z, big ? 26 : 14, {spr: ['ward', 'star', 'spark'], cols: ['#ffffff', '#bcd0ff', '#ffe9a6'], size: 0.3, speed: 6, life: 0.7}); };

    /* a comet: a straight line through everybody, trailing a rainbow */
    const RUN = 17, streak = (sp, p, dt, dmg, legs, r) => { const run = sp.run; p.t += dt; if (p.t < 0) { p.x = p.w.x; p.z = p.w.z; return; } if (!p.tr) p.tr = FX.trail({life: 0.42, w: 0.4, c: [1, 1, 1], a: 1, pat: 2, add: 0, up: [0, 0, 1]}); p.x += sin(p.a) * RUN * dt; p.z += cos(p.a) * RUN * dt; p.tr.add2([p.x, 0.75, p.z]); run.near(p.x, p.z, r, f => { if (p.hit.has(f)) return; p.hit.add(f); run.hurt(f, dmg * p.k, sp.id, sin(p.a) * 5, cos(p.a) * 5); FX.burst(f.x, 0.6, f.z, 3, {spr: 'star', cols: ['#fff', '#f3c4ff', '#ffe08a'], size: 0.22, speed: 3}); }); if (p.t > p.life) { if (p.leg++ < legs - 1) { p.t = 0; p.hit.clear(); p.a = aims(run, p, 1, 7)[0]; } else { p.tr.drop(); return false; } } };
    const star = p => { if (p.t < 0) return; FX.sprite(SPR.glow, p.x, 0.75, p.z, 0.95, 0, [0.95, 0.65, 1], 0.7, 1); FX.sprite(SPR.bigstar, p.x, 0.75, p.z, 0.36, p.t * 13, [1, 0.8, 0.98], 1, 0); };
    S.dash = class extends Spell {
        idle() { return !this.run.closest(this.run.me.x, this.run.me.z, 7.5); }
        cast(w, k) { aims(this.run, w, k < 1 ? 1 : this.v('many') + this.extra, 8).forEach((a, i) => this.L.push({w, x: w.x, z: w.z, a, k, t: -i * 0.11, life: 0.42, hit: new Set(), leg: 0})); snd('comet'); }
        twirl() { if (!this.kept) return; const me = this.run.me, a0 = aims(this.run, me, 1, 8)[0]; for (let i = 0; i < 4; i++) this.L.push({w: me, x: me.x, z: me.z, a: a0 + i * PI / 2, k: 1.4, t: 0, life: 0.46, hit: new Set(), leg: 0}); snd('comet'); }
        move(dt) { this.sweep(p => streak(this, p, dt, this.v('dmg'), this.lv >= 4 ? 2 : 1, 0.55 * this.wide)); }
        draw(dt) { this.L.forEach(star); const me = this.run.me; if (me.v > 4 && Math.random() < dt * 14) FX.p(SPR.star, me.x + rnd(-0.25, 0.25), rnd(0.1, 0.5), me.z + rnd(-0.25, 0.25), -me.vx * 0.15, 0.3, -me.vz * 0.15, 0.5, 0.2, 0, WL.pick([[1, 0.8, 0.98], [1, 0.92, 0.6], [0.7, 0.9, 1]]), 1, 0.5, {spin: 4}); }
        end() { this.L.forEach(p => p.tr && p.tr.drop()); }
    };

    /* the face of a clock on the ground, and hands that go round it */
    const BRASS = [1, 0.84, 0.52], dial = (x, z, R, a, k) => { FX.glow(x, z, R * 1.05, [0.62, 0.52, 0.86], 0.3 * k); FX.circle(x, z, R, 0, 2, BRASS, 0.62 * k); }, hand = (x, z, a, L, w, c, o) => { const s = sin(a), q = cos(a), pts = []; for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push([x + s * L * u, 0.13, z + q * L * u]); } FX.ribbon(pts, u => w * (u < 0.7 ? 0.42 + 0.25 * u : u < 0.84 ? 0.6 + (u - 0.7) * 6.5 : 1.5 * Math.max(0, 1 - (u - 0.84) / 0.16)), [q, 0, -s], c, o, 0, 0.1); };
    S.hour = class extends Spell {
        constructor(r, id, lv) { super(r, id, lv); this.a = 0; this.to = 12; }
        get n() { return this.v('hands') + (this.extra ? 1 : 0) + (this.kept ? 1 : 0); }
        move(dt) {
            const run = this.run, me = run.me, n = this.n, R = this.v('reach') * this.wide, was = this.a; this.a -= this.v('speed') * dt * (1 + run.m.haste * 0.5); if (Math.floor(was / (TAU / 12)) !== Math.floor(this.a / (TAU / 12)) && !this.quietly()) snd('tick', {n: Math.abs(Math.floor(this.a / (TAU / 12))) % 2});
            if (!this.quietly()) run.near(me.x, me.z, R, (f, dx, dz) => { const d = Math.hypot(dx, dz) || 0.1, b = Math.atan2(dx, dz); for (let i = 0; i < n; i++) { const L = i % 2 ? R * 0.74 : R; if (d > L + f.r) continue; const off = Math.abs(WL.turn(this.a + i / n * TAU, b)); if (off < 1.2 && sin(off) * d < f.r + 0.18) { if (this.tap(f, this.v('dmg'), 0.42, -cos(b) * 3.4, sin(b) * 3.4)) { f.slow = Math.max(f.slow, 0.3); f.slowT = 0.5; } } } });
            const stop = Math.max(this.v('stop'), this.kept ? 0.9 : 0); if (stop && !this.quietly()) { this.to -= dt; if (this.to < 0) { this.to = 12 * (1 - Math.min(0.5, run.m.haste * 0.5)); strike(run, stop, R); } }
        }
        draw() { const me = this.run.me, n = this.n, R = this.v('reach') * this.wide; dial(me.x, me.z, R, this.a, 1); for (let i = 0; i < n; i++) { const a = this.a + i / n * TAU; hand(me.x, me.z, a, i % 2 ? R * 0.74 : R, i % 2 ? 0.17 : 0.13, i % 2 ? [0.86, 0.72, 1] : BRASS, 0.95); FX.sprite(SPR.twinkle, me.x + sin(a) * R * (i % 2 ? 0.7 : 0.95), 0.25, me.z + cos(a) * R * (i % 2 ? 0.7 : 0.95), 0.32, a, [1, 0.93, 0.7], 0.9, 0.7); } FX.disc(me.x, me.z, 0.16, BRASS, 0.9, 0); }
    };
    /* on the hour, everybody stops. For a moment */
    const strike = (run, s, R) => { const me = run.me; run.freeze = Math.max(run.freeze || 0, s); snd('strike'); if (Math.random() < 0.2) WL.emit('talk', 'strike'); FX.ring(me.x, me.z, 0.5, R * 2.6, 0.9, '#e6d4ff', {tile: 2, spin: -0.8, a: 0.9}); FX.ring(me.x, me.z, 0.5, 12, 0.8, '#ffe0a0', {a: 0.5}); };

    /* a coin in the air. Heads is a very good hit; tails now and then pays for the bus */
    const toss = (sp, x, y, z, f, d, r, k, heads) => sp.L.push({x0: x, y0: y, z0: z, f, x1: f.x, z1: f.z, t: 0, life: rnd(0.55, 0.75), d, r, k, heads, h: rnd(1.6, 2.5)}), odds = run => Math.min(0.8, 0.45 + 0.13 * (run.m.luck - 1));
    const land = (sp, dt, pays) => sp.sweep(p => { const run = sp.run; p.t += dt; if (p.f && !p.f.gone) { p.x1 = p.f.x; p.z1 = p.f.z; } else p.f = null; if (p.t < p.life) return; run.near(p.x1, p.z1, p.r, (f, dx, dz) => { run.hurt(f, p.d * p.k * (p.heads ? 2.1 : 0.8), sp.id, dx * 3, dz * 3); }); FX.ring(p.x1, p.z1, 0.1, p.r * 1.2, 0.35, p.heads ? '#ffe08a' : '#d8f0c0'); FX.burst(p.x1, 0.3, p.z1, p.heads ? 9 : 4, {spr: p.heads ? ['star', 'coin'] : ['clover', 'star'], cols: p.heads ? ['#ffe08a', '#fff3c4'] : ['#b5e3a0', '#fff'], size: p.heads ? 0.28 : 0.2, speed: p.heads ? 4.6 : 3}); snd(p.heads ? 'heads' : 'tails'); if (!p.heads && p.k === 1 && Math.random() < pays) run.candy(1, p.x1, p.z1); return false; });
    const coins = sp => { const H = sp.run.herd.coin; sp.L.forEach(p => { const u = p.t / p.life, x = lerp(p.x0, p.x1, u), z = lerp(p.z0, p.z1, u), y = lerp(p.y0, 0.15, u) + sin(PI * u) * p.h; put(H, x, y, z, p.t * 8, p.heads ? 1.55 : 1.05, 1, 0, p.t * 21, 1, 1, 1, 0, 0, 0, 0, 0.12); FX.shadow(p.x1, 0, p.z1, 0.16 + 0.3 * u, 0.28 * u); if (p.heads && Math.random() < 0.4) FX.p(SPR.twinkle, x, y, z, 0, 0, 0, 0.35, 0.22, 0, [1, 0.9, 0.55], 1, 0.7); }); };
    S.luck = class extends Spell {
        idle() { return !this.run.closest(this.run.me.x, this.run.me.z, 8); }
        cast(w, k) { const run = this.run, n = k < 1 ? 1 : this.v('many') + this.extra, used = new Set(); for (let i = 0; i < n; i++) { const f = (i ? run.closest(w.x, w.z, 8.5, q => used.has(q)) : run.crowd(w.x, w.z, 7.5, 1)) || run.closest(w.x, w.z, 9); if (!f) break; used.add(f); toss(this, w.x, 1.2, w.z, f, this.v('dmg'), this.v('reach') * this.wide * (this.kept ? 1.5 : 1), k, Math.random() < odds(run) + (this.lv > 5 ? 0.15 : 0) + (this.kept ? 0.22 : 0)); } snd('coin'); }
        move(dt) { land(this, dt, 0.1); }
        draw() { coins(this); }
    };

    /* ================================================================ one of each, holding hands */
    /* The Shield doesn't put them down just because somebody's holding her hand. However many she had, and one more, and back sooner */
    const EMBER = {c: [1, 0.78, 0.6], tint: 0.45, glow: [1, 0.62, 0.3], halo: '#ffc07a', cols: ['#ffe08a', '#ff9a4d']};
    class Guarded extends Spell {
        get full() { return this.has('shield') ? this.was('shield', 'charges') + 1 : 0; } get rest() { return this.every(WL.perk('shield', 'ward', WL.MAX_CARD, this.run.shine.shield || 0)) * 0.8; }
    }
    S.hearth = class extends Guarded {
        constructor(r, id, lv) { super(r, id, lv); this.F = []; this.hk = 0; this.cd = 0.8; this.charge = this.full; this.fix = this.rest; }
        ember(f) { ember(this, f); }
        get R() { return 3.3 * this.wide; }
        block() { if (this.charge < 1) return false; this.charge--; if (this.run.keeps.shield) six(this, this.was('shield', 'bounces')); const run = this.run, me = run.me, R = this.R * 1.25; me.safe = 0.9; run.near(me.x, me.z, R, (f, dx, dz) => { const d = Math.hypot(dx, dz) || 1; light(f, 3, 22 * grow(this)); run.hurt(f, 128 * grow(this), this.id, dx / d * 12, dz / d * 12); }); ward(run, R, true); FX.burst(me.x, 0.8, me.z, 40, {spr: ['flame', 'spark'], cols: ['#ffe08a', '#ff9a4d', '#ff6a3d'], size: 0.6, speed: 9, life: 0.7, grav: -1}); snd('flame'); return true; }
        move(dt) { const run = this.run, me = run.me, R = this.R, g = grow(this); mended(this, dt); this.cd -= dt; if (this.cd < 0) { this.cd = this.quietly() ? 0.3 : this.every(1.4); lob(this, me, 1, 1 + this.extra, this.was('shield', 'bounces')); } this.sweep(p => fetch(this, p, dt, 50 * g, EMBER, f => light(f, 3, 16 * g))); this.hk -= dt; if (this.hk < 0) { this.hk = 0.3; run.near(me.x, me.z, R, (f, dx, dz) => { const d = Math.hypot(dx, dz) || 1; light(f, 2.6, 10 * g); run.hurt(f, 21 * g, this.id, dx / d * 2.2, dz / d * 2.2, Math.random() < 0.6); }); if (me.hp < me.max) { this.mend = (this.mend || 0) + 0.45; if (this.mend > 1.7) { run.heal(this.mend); this.mend = 0; if (Math.random() < 0.6) FX.p(SPR.heart, me.x + rnd(-0.5, 0.5), 1.2, me.z, 0, 0.8, 0, 0.9, 0.24, 0.1, [1, 0.62, 0.55], 1, 0.1, {rot: 0}); } } } smoulder(this, dt); flares(this, dt, 36 * g, 1.5 * this.wide, 2.4); }
        draw(dt) { const run = this.run, me = run.me, R = this.R, t = run.real; FX.glow(me.x, me.z, R * 1.35, [1, 0.58, 0.28], 0.62); FX.circle(me.x, me.z, R * 0.96, t * 0.16, 1, [1, 0.78, 0.5], 0.42); const n = 30; for (let i = 0; i < n; i++) { const a = i / n * TAU + t * 0.35, q = 0.85 + 0.2 * sin(t * 9 + i * 1.9), x = me.x + sin(a) * R, z = me.z + cos(a) * R; FX.sprite(SPR.flame, x, 0.3 * q + 0.08, z, (0.36 + 0.13 * (i % 3)) * q, 0.12 * sin(t * 7 + i), FIRE[i % 3 ? 1 : 2], 0.95, 0.15); if (Math.random() < dt * 0.9) FX.p(SPR.spark, x, 0.5, z, rnd(-0.3, 0.3), rnd(1.2, 2.6), rnd(-0.3, 0.3), 0.7, 0.16, 0, FIRE[0], 1, 0.7); } rack(this, EMBER); this.L.forEach(p => { out(run, p, EMBER); if (Math.random() < dt * 40) FX.p(SPR.flame, p.x, 0.8, p.z, 0, 0.6, 0, 0.4, 0.34, 0.05, FIRE[1], 1, 0.3, {rot: 0}); }); glowing(run, dt); }
    };
    S.tides = class extends Spell {
        constructor(r, id, lv) { super(r, id, lv); this.n = 0; }
        move(dt) {
            const run = this.run, me = run.me, g = grow(this), RM = 7.2 * Math.sqrt(this.wide), OUT = 0.95, WAIT = 0.12; this.cd -= dt; if (this.cd < 0 && !this.quietly()) { this.cd = this.every(2.5); this.L.push({t: 0, x: me.x, z: me.z, hit: new Set(), back: new Set(), r: 0.5}); snd('tide'); if (++this.n % 4 === 0) strike(run, 1.3, 3.4); }
            this.sweep(p => { p.t += dt; const t = p.t, going = t < OUT, home = t > OUT + WAIT, u = going ? ease.out(t / OUT) : home ? 1 - ease.in((t - OUT - WAIT) / OUT) : 1, was = p.r; p.r = 0.7 + (RM - 0.7) * u; if (t > OUT * 2 + WAIT) return false; p.x = WL.damp(p.x, me.x, home ? 6 : 2, dt); p.z = WL.damp(p.z, me.z, home ? 6 : 2, dt); const set = home ? p.back : p.hit, sd = home ? -1 : 1, v = Math.abs(p.r - was) / Math.max(dt, 1e-4); run.near(p.x, p.z, p.r + 0.7, (f, dx, dz) => { const d = Math.hypot(dx, dz) || 1; if (d < p.r - 0.9) return; if (!f.boss) { const m = (f.elite ? 3 : Math.max(1, f.k.mass * 0.45)) * (home ? 1.5 : 1); f.kx = dx / d * v * sd / m; f.kz = dz / d * v * sd / m; } if (set.has(f)) return; set.add(f); run.hurt(f, 86 * g, this.id); }); rinse(run, (x, z) => Math.abs(Math.hypot(x - p.x, z - p.z) - p.r) < 0.8); });
        }
        draw(dt) { const run = this.run, me = run.me; dial(me.x, me.z, 2.3, 0, 0.8); hand(me.x, me.z, -run.real * 2.4, 2.1, 0.12, BRASS, 0.9); hand(me.x, me.z, -run.real * 0.4, 1.5, 0.16, [0.7, 0.93, 1], 0.9); this.L.forEach(p => { const n = 40, pts = [], OUT = 0.95, home = p.t > OUT, fade = clamp((OUT * 2 + 0.12 - p.t) * 5, 0, 1), h = 1.45 * Math.min(1, p.t * 6) * (0.7 + 0.3 * sin(PI * clamp(p.r / 7, 0, 1))); for (let i = 0; i <= n; i++) { const a = i / n * TAU, s = sin(a), c = cos(a), sd = home ? -1 : 1; pts.push([p.x + s * p.r, p.z + c * p.r, s * sd, c * sd, 0.9 + 0.12 * sin(i * 1.7 + p.t * 10)]); } FX.disc(p.x, p.z, p.r, [0.55, 0.92, 0.98], 0.4 * fade, 0.55); crest(pts, h, fade, [0.22, 0.6, 0.78]); const a = rnd(TAU); spray(p.x + sin(a) * p.r, p.z + cos(a) * p.r, dt, 60); }); }
    };
    S.tailwind = class extends Spell {
        constructor(r, id, lv) { super(r, id, lv); /* every whirlwind she'd learnt to make, all at once */ this.W = Array.from({length: Math.min(7, this.was('gale', 'many'))}, (_, i) => ({i, x: r.me.x, z: r.me.z})); this.a = 0; }
        move(dt) { const run = this.run, me = run.me, g = grow(this), R = 1.45 * this.wide; this.a += dt * 1.5; this.W.forEach(p => { const a = this.a + p.i / this.W.length * TAU, r = 3.5 + 1.1 * sin(this.a * 0.8 + p.i * 2); p.x = WL.damp(p.x, me.x + cos(a) * r, 5, dt); p.z = WL.damp(p.z, me.z + sin(a) * r, 5, dt); whirl(this, p, dt, 16 * g, R, 1.9); }); let c = 0; for (const d of run.drops) if (!d.go && Math.hypot(d.x - me.x, d.z - me.z) < 5.5) { d.go = 0.15; if (++c > 3) break; } this.cd -= dt; if (this.cd < 0 && !this.quietly()) { this.cd = this.every(0.62); const w = WL.pick(this.W); for (let i = 0; i < 1 + this.extra; i++) this.L.push({w, x: w.x, z: w.z, a: aims(run, w, 1, 8)[0] + (i ? rnd(-0.7, 0.7) : 0), k: 1, t: -i * 0.08, life: 0.44, hit: new Set(), leg: 0}); snd('comet'); } this.sweep(p => streak(this, p, dt, 41 * g, 2, 0.7 * this.wide)); }
        draw(dt) { const run = this.run, me = run.me, C = [[0.66, 0.9, 1], [0.95, 0.76, 1], [0.74, 0.98, 0.84]]; this.W.forEach(p => funnel(run, p, 1.45 * this.wide, 1, run.real + p.i * 3, 2.7, C[p.i % 3])); this.L.forEach(star); FX.circle(me.x, me.z, 2.2, -run.real * 1.4, 1, [0.8, 0.86, 1], 0.3); if (me.v > 3 && Math.random() < dt * 30) FX.p(SPR.wisp, me.x + rnd(-0.5, 0.5), rnd(0.2, 1.5), me.z + rnd(-0.5, 0.5), -me.vx * 0.5, 0, -me.vz * 0.5, 0.5, 0.26, 0.2, [0.9, 0.95, 1], 0.7, 0.4, {stretch: 0.16, rot: 0}); }
        end() { this.L.forEach(p => p.tr && p.tr.drop()); }
    };
    S.well = class extends Spell {
        constructor(r, id, lv) { super(r, id, lv); this.w = null; this.tk = 0; this.T = []; this.up = 0; this.spit = 0; }
        /* it turns up wherever the bother is, stays a while, and turns up somewhere else */
        dig() { const run = this.run, me = run.me, f = run.crowd(me.x, me.z, 7, 2), a = f ? Math.atan2(f.x - me.x, f.z - me.z) : rnd(TAU), d = f ? clamp(Math.hypot(f.x - me.x, f.z - me.z), 2.2, 4.8) : 3; this.w = {x: me.x + sin(a) * d, z: me.z + Math.min(2.2, cos(a) * d) /* not behind the buttons */, t: 0, y: rnd(-0.5, 0.5)}; this.ringIt = 0.18; snd('quake'); FX.puff(this.w.x, 0.2, this.w.z, 12, ['#e8d3b0', '#ffffff'], 0.6); FX.ring(this.w.x, this.w.z, 0.4, 3, 0.7, '#ffe9a0', {tile: 3, spin: 0.8}); }
        move(dt) {
            const run = this.run, me = run.me, g = grow(this), W = this.w; if (!W || W.t > 8 || Math.hypot(W.x - me.x, W.z - me.z) > 9.5) { if (W || !this.quietly()) { if (W) FX.puff(W.x, 0.3, W.z, 10, ['#e8d3b0', '#ffffff'], 0.5); this.dig(); } return; } W.t += dt;
            if (this.ringIt > 0) { this.ringIt -= dt; if (this.ringIt <= 0) { const n = 9; for (let i = 0; i < n; i++) { const a = i / n * TAU; this.T.push({x: W.x + sin(a) * 2.05, z: W.z + cos(a) * 2.05, t: -0.02 - i * 0.012, r: 1.1 * this.wide, d: 120 * g, k: 1, y: a}); } } }
            rise(run, this.id, this.T, dt, 0.8); this.cd -= dt; if (this.cd < 0) { this.cd = this.every(3.4); this.ringIt = 0.05; }
            this.spit -= dt; if (this.spit < 0 && !this.quietly()) { this.spit = this.every(0.15); const f = run.crowd(W.x, W.z, 9, 1.2) || run.closest(W.x, W.z, 11); if (f) { toss(this, W.x, 1.0, W.z, f, 50 * g, 1.2 * this.wide, 1, Math.random() < odds(run)); this.L[this.L.length - 1].h = rnd(3, 4.6); snd('coin'); } } land(this, dt, 0.035);
        }
        draw(dt) { const run = this.run, W = this.w; if (W) { const u = Math.min(1, W.t / 0.3), up = W.t > 7.7 ? 1 - ease.in((W.t - 7.7) / 0.3) : ease.back(u); put(run.herd.well, W.x, run.place.ground(W.x, W.z) - 2.3 * (1 - up), W.z, W.y, 1.02, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0); FX.shadow(W.x, 0, W.z, 1.05 * clamp(up, 0, 1), 0.36); FX.glow(W.x, W.z, 2.4, [1, 0.9, 0.5], 0.45); if (Math.random() < dt * 20) FX.p(SPR.twinkle, W.x + rnd(-0.4, 0.4), 0.7, W.z + rnd(-0.4, 0.4), 0, rnd(1, 2.6), 0, 0.9, 0, 0.26, [1, 0.93, 0.6], 1, 0.7, {ease: 3}); } stones(run, this.T); coins(this); }
    };
    Object.assign(Mg.bits, {Guarded, mended, rack, lob, fetch, out, six, EMBER, aims, seen, FIRE, light, smoulder, ember, flares, glowing, crest, spray, rinse, whirl, funnel, rise, stones, ward, streak, star, BRASS, dial, hand, strike, toss, odds, land, coins}); /* pairs.js would like to borrow these */
})();
