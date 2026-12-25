/* Whatever's peculiar about a place: doors to knock on, a train to catch, somewhere to step into and come out of somewhere else.
 * Each gets a turn every frame. step(dt, input): the doing. draw(dt): the looking. marks(add): what Mallow puts on the map.
 * carry(dt, input): true if it's moving Miri about itself, thank you. */
(function () {
    'use strict';
    const WL = window.WL, {TAU, SPR, FX, clamp, lerp} = WL, sin = Math.sin, cos = Math.cos, PI = Math.PI, rnd = WL.rnd, snd = (n, o) => WL.Snd && WL.Snd.play(n, o), say = k => WL.emit('talk', k), T = WL.Tricks = {};

    /* ================================================================ knock, knock. Stand on the mat, wait for it, and see who's in */
    const AGAIN = 80; /* seconds until they've forgotten you've been */
    class Doors {
        constructor(run) { this.run = run; this.n = 0; this.D = run.place.spots.doors.map(d => Object.assign(d, {lit: !d.grand, k: 0, wait: 0, open: 0, want: 0, been: false})); }
        get left() { return this.D.filter(d => !d.grand && !d.been).length; }
        step(dt) {
            const run = this.run, me = run.me; this.D.forEach(d => {
                if (d.open > 0) { d.open -= dt; if (d.open <= 0) { d.want = 0; snd('doorshut'); } } if (d.wait > 0) { d.wait -= dt; if (d.wait <= 0) d.lit = true; } if (d.lamp) d.lamp[3] = WL.damp(d.lamp[3], d.lit ? 1.3 : 0, 5, dt);
                if (!d.lit || d.open > 0) { d.k = 0; return; } const on = Math.abs(me.x - d.x) < (d.grand ? 1.35 : 0.95) && Math.abs(me.z - d.z) < 0.8; if (on && WL.once('knock')) say('knock'); if (on && !d.k) snd('knock'); d.k = on ? d.k + dt / 0.7 : Math.max(0, d.k - dt * 3); if (d.k >= 1) this.answer(d);
            });
        }
        answer(d) {
            const run = this.run, me = run.me, tally = run.tally, z = d.z - 1.3; d.lit = false; d.k = 0; d.wait = d.grand ? 0 : AGAIN; d.open = 2.4; d.want = 1; if (!d.been) { d.been = true; if (!d.grand) this.n++; } tally.doors = (tally.doors || 0) + 1; snd('creak'); FX.flash(d.x, 1.3, z, 1.6, '#ffe0a0', 0.4);
            if (d.grand) { snd('treat'); run.item('gift', d.x, z + 0.4, {vy: 5, vz: 2.4}); run.item('letter', d.x + 0.8, z + 0.4, {vy: 5, vz: 2.2, vx: 1}); run.item('magnet', d.x - 0.8, z + 0.4, {vy: 5, vz: 2.2, vx: -1}); run.candy(24, d.x, z + 0.4); FX.burst(d.x, 1.6, z, 60, {spr: ['confetti', 'star', 'candy'], cols: ['#ff9a4a', '#ffe08a', '#c98aff', '#9be87a', '#ff8fc0'], size: 0.4, speed: 8, life: 1.5, grav: 4, up: 1.4}); WL.S.told.street = 1; say('street'); return; }
            const R = Math.random(); if (R < 0.68) {
                snd('treat'); run.candy(Math.ceil(rnd(5, 10) * run.m.luck), d.x, z); FX.burst(d.x, 1.2, z, 20, {spr: ['star', 'candy'], cols: ['#ffe08a', '#ff9a4a', '#ffb6d4', '#c9b0ff'], size: 0.3, speed: 5, up: 1.4, grav: 6}); const e = Math.random(); if (e < 0.24) run.item('heart', d.x + 0.4, z, {vy: 4.4, vz: 2}); else if (e < 0.34) run.item('magnet', d.x, z, {vy: 4.4, vz: 2}); else if (e < 0.44) run.item('bomb', d.x, z, {vy: 4.4, vz: 2}); else if (e < 0.52) run.item('tea', d.x, z, {vy: 4.4, vz: 2}); else if (e < 0.6) run.item('letter', d.x, z, {vy: 4.4, vz: 2}); if (Math.random() < 0.5) say('treat');
            } else { /* trick. Nobody means anything by it, and they do pay */
                snd('trick'); const k = Math.random() < 0.5 ? 'bat' : 'sheet', n = k === 'bat' ? 16 : 5; for (let i = 0; i < n; i++) { const a = rnd(-0.9, 0.9), f = run.spawn(k, d.x + rnd(-0.4, 0.4), z + 0.2); if (!f) continue; f.kx = sin(a) * rnd(7, 13); f.kz = cos(a) * rnd(7, 13); f.fade = 0; if (k === 'bat') f.xp = 3; } run.push(me.x, me.z, 2.6, 6); FX.burst(d.x, 1.2, z, 26, {spr: ['spook', 'bat'], cols: ['#ffffff', '#c9b0ff', '#8f6fd0'], size: 0.42, speed: 6, grav: -0.5, life: 0.9, add: 0}); run.bump(0.14); say('trick');
            }
            if (this.n === 8 && !this.D[8].been && !this.D[8].lit) { this.D[8].lit = true; snd('wishdone'); say('manor'); }
        }
        draw(dt) {
            const run = this.run, me = run.me, t = run.real; this.D.forEach(d => { if (Math.abs(d.x - me.x) > 19 || Math.abs(d.z - me.z) > 20) return; const R = d.grand ? 1.5 : 1.05; if (d.now > 0.05) { FX.sprite(SPR.glow, d.x, 1.25, d.z - 1.7, (d.grand ? 2.6 : 1.7) * d.now, 0, [1, 0.8, 0.45], 0.9 * d.now, 0.9); FX.glow(d.x, d.z - 0.5, 2.6 * d.now, [1, 0.78, 0.42], 0.9 * d.now); }
                if (!d.lit) return; const c = d.grand ? [0.86, 0.66, 1] : [1, 0.76, 0.36]; FX.glow(d.x, d.z, R * 1.7, c, 0.42 + 0.12 * sin(t * 3 + d.i)); FX.circle(d.x, d.z, R, t * 0.4, 1, c, 0.6); if (d.k > 0) FX.circle(d.x, d.z, R * 1.12, 0, 0, [1, 0.95, 0.7], 1, clamp(d.k, 0, 1)); if (Math.random() < dt * 4) FX.p(SPR.twinkle, d.x + rnd(-0.7, 0.7), 0.1, d.z + rnd(-0.4, 0.4), 0, rnd(0.5, 1.2), 0, 0.9, 0, 0.26, c, 1, 0.8, {ease: 3}); });
        }
        about() { const n = this.D.filter(d => d.lit).length, k = 8 - Math.min(8, this.n), g = this.D[8]; return [['door', '#d9702a', n ? `${n} × Porch light${n > 1 ? 's' : ''}` : 'Porch lights', 'Stand on the mat to knock. It’s a treat two times in three, and they forget you’ve been after a minute or so.'], g.been ? null : ['door', '#8a5fd0', 'The big house', g.lit ? 'The light’s on. Go and knock. Go ON.' : `Won’t answer till you’ve done the rest of the street. ${k} to go.`]].filter(Boolean); }
        marks(add) { this.D.forEach(d => { if (d.lit) add('door', d.x, d.z - 1.6, 'door', d.grand ? '#8a5fd0' : '#f0842a', d.grand ? 1.7 : 0.9, {edge: d.grand ? '#e4ccff' : '#ffe0a8'}); }); }
    }
    T.lane = run => new Doors(run);

    /* ================================================================ inside the Snow Globe there's a train, and outside it there's somebody who can't leave things alone */
    const SEAT = {engine: [1.98, -0.78], seat: [0.8, -0.1], parcels: [1.42, 0], van: [1.72, 0]}, LAP = 21; /* how long before the guard notices you haven't a ticket */
    class Globe {
        constructor(run) { this.run = run; this.T = run.place.train; this.ride = null; this.off = 0; this.push = 0; this.next = 58; this.sh = 0; this.hoot = 0; }
        step(dt) {
            const run = this.run, me = run.me, C = this.T.cars, now = run.scene.time, k = 1 + run.t / 95; if (this.off > 0) this.off -= dt; if (this.hoot > 0) this.hoot -= dt;
            /* mind the train */
            C.forEach((c, i) => { const s = sin(c.yaw), q = cos(c.yaw); run.near(c.x, c.z, i ? 0.9 : 1.15, (f, dx, dz) => { if ((f.tb.train || 0) > now) return; f.tb.train = now + 0.7; const side = dx * q - dz * s > 0 ? 1 : -1, v = (f.k.mass >= 5 ? 6 : 15) / (f.elite ? 1.6 : 1); if (!f.boss) { f.kx = (q * side * 0.95 + s * 0.7) * v; f.kz = (-s * side * 0.95 + q * 0.7) * v; f.sq = 0.6; f.lift = 0.8; } run.hurt(f, (i ? 42 : 90) * k, 'train'); FX.burst(f.x, 0.6, f.z, 6, {spr: ['star', 'snow'], cols: ['#ffe08a', '#fff'], size: 0.3, speed: 5}); snd('bonk'); }); });
            const e = C[0], d = Math.hypot(me.x - e.x, me.z - e.z), ahead = (me.x - e.x) * sin(e.yaw) + (me.z - e.z) * cos(e.yaw); if (this.hoot <= 0 && !this.ride && d < 8.5 && ahead > 0 && Math.abs(Math.hypot(me.x, me.z) - this.T.R) < 1.6) { this.hoot = 7; snd('toot'); if (WL.once('train')) say('train'); }
            if (!this.ride && this.off <= 0 && me.twirl <= 0) for (const c of C) if (Math.hypot(me.x - c.x, me.z - c.z) < 1.0) { this.board(c); break; }
            /* and mind whoever that is, picking it up */
            if (this.sh > 0) this.shaking(dt); else if (!run.boss && !run.sulk && !run.done) { this.next -= dt; if (this.next < 0) { this.sh = 5; this.did = false; snd('rumble'); say('shake'); } }
        }
        board(c) { const run = this.run, me = run.me; this.ride = c; this.t = 0; this.push = 0; run.tally.rides = (run.tally.rides || 0) + 1; snd('toot'); run.mood('joy', 1.4); FX.ring(me.x, me.z, 0.3, 2.4, 0.5, '#ffe08a', {tile: 3, spin: 1.5}); FX.burst(me.x, 0.8, me.z, 12, {spr: ['star', 'snow'], cols: ['#fff', '#ffe08a'], size: 0.32, speed: 4}); if (WL.once('ride')) say('ride'); }
        alight(x, z) { const run = this.run, me = run.me, l = Math.hypot(x, z) || 1, c = this.ride; this.ride = null; this.off = 1.3; const p = {x: c.x + x / l * 1.9, z: c.z + z / l * 1.9}; run.place.bump(p, me.r); me.x = p.x; me.z = p.z; me.vx = x / l * 6; me.vz = z / l * 6; me.safe = Math.max(me.safe, 0.5); snd('boing'); }
        carry(dt, i) {
            const run = this.run, me = run.me, c = this.ride; if (!c) return false; this.t += dt; if (me.twirl > 0) { this.alight(me.twx, me.twz); return false; } this.push = i.l > 0.35 ? this.push + dt : 0; if (this.push > 0.16) { this.alight(i.x, i.z); return false; } const s = sin(c.yaw), q = cos(c.yaw); if (this.t > LAP) { this.alight(-q, s); this.off = 6; WL.S.told.lap = 1; say('allchange'); return false; }
            const [y, o] = SEAT[c.k]; me.x = WL.damp(me.x, c.x + s * o, 16, dt); me.z = WL.damp(me.z, c.z + q * o, 16, dt); me.y = WL.damp(me.y, y, 12, dt); me.vx = s * this.T.v; me.vz = q * this.T.v; me.yaw = WL.dampAngle(me.yaw, c.yaw, 9, dt); return true;
        }
        shaking(dt) {
            const run = this.run, me = run.me, was = this.sh; this.sh -= dt; const t = 5 - this.sh, k = 1 + run.t / 110; if (t < 1.3) { run.bump(0.13 + 0.1 * t); return; }
            if (!this.did) { this.did = true; snd('shaken'); run.bump(0.45); me.safe = Math.max(me.safe, 2.3); run.shots.length = 0; for (const f of run.foes.slice()) { if (f.boss || Math.abs(f.x - me.x) > 24 || Math.abs(f.z - me.z) > 24) continue; if (f.k.mass < 5 && !f.elite) f.bub = rnd(1.7, 2.7); f.kx += rnd(-9, 9); f.kz += rnd(-9, 9); run.hurt(f, 4 * k, 'shake', 0, 0, true); } }
            const n = FX.many(dt * 300 * clamp(this.sh / 2.5, 0, 1)); for (let i = 0; i < n; i++) { const a = rnd(TAU), q = 2 + 13 * Math.sqrt(Math.random()), v = 9; FX.p(SPR[Math.random() < 0.6 ? 'snow' : 'puff'], me.x + cos(a) * q, rnd(0, 5), me.z + sin(a) * q, -sin(a) * v - cos(a) * 2, rnd(-1, 4), cos(a) * v - sin(a) * 2, rnd(0.6, 1.2), rnd(0.14, 0.3), 0.1, [1, 1, 1], 0.95, 0.1, {spin: rnd(-4, 4), flutter: 3}); }
            if (was > 0.6 && this.sh <= 0.6) { /* it all has to come down somewhere */ const m = 12 + Math.floor(run.t / 60); for (let i = 0; i < m; i++) { const a = rnd(TAU), q = rnd(1.5, 7); run.drop(me.x + cos(a) * q, me.z + sin(a) * q, 2 + run.t / 90); } run.candy(3, me.x, me.z); snd('sparkle', {k: 1}); } if (this.sh <= 0) this.next = rnd(68, 92);
        }
        draw(dt) {
            const run = this.run, me = run.me, R = 45.6, d = Math.hypot(me.x, me.z), T0 = run.real; this.T.cars.forEach(c => { FX.shadow(c.x, 0, c.z, 1.5, 0.34); }); const e = this.T.cars[0]; FX.sprite(SPR.glow, e.x + sin(e.yaw) * 1.5, 1, e.z + cos(e.yaw) * 1.5, 1.1, 0, [1, 0.88, 0.55], 0.5, 0.9);
            /* the glass. You mostly see it by what's reflected in it */
            if (d > 26) { const a0 = Math.atan2(me.x, me.z), o = clamp((d - 26) / 12, 0, 1); for (let i = -4; i <= 4; i++) { const a = Math.round(a0 / 0.14) * 0.14 + i * 0.14, w = 0.35 + 0.65 * WL.hash(Math.round(a / 0.14) & 63, 3), pts = []; if (WL.hash(Math.round(a / 0.14) & 63, 5) < 0.4) continue; for (let j = 0; j <= 9; j++) { const f = j / 9 * 0.3; pts.push([sin(a) * R * cos(f), 0.9 + R * sin(f), cos(a) * R * cos(f)]); } FX.ribbon(pts, u => 0.7 * w * (0.4 + 0.6 * sin(PI * Math.min(1, u * 1.2))), [cos(a), 0, -sin(a)], [0.86, 0.95, 1], u => 0.17 * o * (1 - u * 0.6), 1, 0.6); } const g = 0.5 + 0.5 * sin(T0 * 0.5); FX.sprite(SPR.glow, sin(a0) * R, 2.6, cos(a0) * R, 5, 0, [0.8, 0.92, 1], 0.1 * o * (0.6 + 0.4 * g), 0.9); }
        }
        about() { return [['train', '#d9304c', 'The train', 'Stand on the line to get on, and walk or twirl to get off. It goes straight through Fusses, and it’s never late.'], ['snow', '#5f9fd8', 'The sky', 'Every so often somebody picks the whole thing up and shakes it. Everybody floats, and there are wishdrops when it settles.']]; }
        marks(add) { const e = this.T.cars[0]; add('train', e.x, e.z, 'train', '#d9304c', 1.4, {edge: '#ffd36a'}); }
    }
    T.globe = run => new Globe(run);

    /* ================================================================ fairy rings: in one, out of another. And toadstools with some give in them */
    const NAP = 9, DOWN = 0.3, UP = 0.46, AIR = 0.74, HOP = 6.4;
    class Rings {
        constructor(run) { const S = run.place.spots; this.run = run; this.R = S.rings.map((q, i) => ({i, x: q[0], z: q[1], c: WL.rgb(S.hues[i]), hex: S.hues[i], rest: 0})); this.P = run.place.pads; this.go = null; this.hop = null; this.land = 0; }
        step(dt) {
            const run = this.run, me = run.me, now = run.scene.time, k = 1 + run.t / 100; this.R.forEach(r => { if (r.rest > 0) { r.rest -= dt; if (r.rest <= 0) snd('ready'); } }); if (this.land > 0) this.land -= dt;
            this.P.forEach(p => { run.near(p.x, p.z, p.r * 0.92, (f, dx, dz) => { if (f.boss || f.k.fly || f.st === 2 || (f.tb.pad || 0) > now) return; f.tb.pad = now + 1; const d = Math.hypot(dx, dz) || 1; f.kx = dx / d * 13 / Math.max(1, f.k.mass * 0.4); f.kz = dz / d * 13 / Math.max(1, f.k.mass * 0.4); f.lift = 1.1; run.hurt(f, 12 * k, 'pad', undefined, undefined, true); p.v = -7; }); });
            if (this.go || this.hop || me.twirl > 0) return; for (const r of this.R) if (r.rest <= 0 && Math.hypot(me.x - r.x, me.z - r.z) < 0.95) { this.enter(r); return; }
            if (this.land <= 0 && me.v > 1.2) for (const p of this.P) if (Math.hypot(me.x - p.x, me.z - p.z) < p.r * 0.86) { this.spring(p); return; }
        }
        enter(r) {
            const run = this.run, me = run.me, far = this.R.filter(q => q !== r && q.rest <= 0 && Math.hypot(q.x - r.x, q.z - r.z) > 13), to = WL.pick(far.length ? far : this.R.filter(q => q !== r)); this.go = {r, to, t: 0, over: false}; me.vx = me.vz = 0; run.tally.rings = (run.tally.rings || 0) + 1; WL.S.trips = (WL.S.trips || 0) + 1; me.safe = Math.max(me.safe, 1.6); snd('ringin'); FX.burst(r.x, 0.4, r.z, 26, {spr: ['twinkle', 'star', 'petal'], cols: [r.hex, '#fff'], size: 0.36, speed: 5, up: 1.6, grav: -1}); FX.ring(r.x, r.z, 2.6, 0.2, 0.4, r.hex, {tile: 1, spin: 3, a: 1}); if (WL.once('ring')) say('ring');
        }
        spring(p) {
            const run = this.run, me = run.me, a = Math.atan2(me.vx, me.vz), q = {x: me.x + sin(a) * HOP, z: me.z + cos(a) * HOP}; run.place.bump(q, me.r + 0.1); this.hop = {x0: me.x, z0: me.z, x1: q.x, z1: q.z, t: 0}; me.yaw = a; me.safe = Math.max(me.safe, AIR + 0.2); p.v = -13; run.tally.hops = (run.tally.hops || 0) + 1; snd('boing'); run.mood('joy', 0.9); FX.puff(p.x, 0.5, p.z, 7, ['#ffb0b8', '#fff'], 0.4); if (WL.once('bounce')) say('bounce');
        }
        carry(dt) {
            const run = this.run, me = run.me, k = 1 + run.t / 95; const h = this.hop, g = this.go; if (h) { h.t += dt; const u = Math.min(1, h.t / AIR); me.x = lerp(h.x0, h.x1, u); me.z = lerp(h.z0, h.z1, u); me.y = 0.5 * (1 - u) + sin(PI * u) * 2.5; me.vx = (h.x1 - h.x0) / AIR; me.vz = (h.z1 - h.z0) / AIR; if (Math.random() < dt * 40) FX.p(SPR.twinkle, me.x + rnd(-0.3, 0.3), me.y + 0.3, me.z, 0, -0.5, 0, 0.5, 0.3, 0, [1, 0.8, 0.86], 1, 0.6); if (u >= 1) { this.hop = null; this.land = 0.5; me.y = 0; this.thump(me.x, me.z, 2.7, 30 * k, '#ffb0b8'); } return true; }
            if (!g) return false; g.t += dt; me.vx = me.vz = 0; me.yaw += dt * 17; if (g.t < DOWN) { me.x = WL.damp(me.x, g.r.x, 14, dt); me.z = WL.damp(me.z, g.r.z, 14, dt); me.y = -2.1 * WL.ease.in(g.t / DOWN); return true; }
            if (!g.over) { g.over = true; const c = run.cam; me.x = g.to.x; me.z = g.to.z; c.x = me.x; c.z = me.z; run.petAt.x = me.x - 1; run.petAt.z = me.z - 0.5; run.glare = 0.55; g.r.rest = g.to.rest = NAP; snd('ringout'); this.thump(me.x, me.z, 3.6, 46 * k, g.to.hex); FX.burst(me.x, 0.5, me.z, 34, {spr: ['twinkle', 'star', 'petal'], cols: [g.to.hex, '#fff', '#ffe08a'], size: 0.4, speed: 7, up: 1.8, grav: 2}); }
            const u = (g.t - DOWN) / UP; me.y = u < 1 ? lerp(-1.6, 0, Math.min(1, u * 1.6)) + sin(PI * Math.min(1, u)) * 1.1 : 0; if (u >= 1) { this.go = null; me.yaw = WL.turn(0, me.yaw); me.safe = Math.max(me.safe, 0.9); } return true;
        }
        thump(x, z, R, d, c) { const run = this.run; run.near(x, z, R, (f, dx, dz) => { const q = Math.hypot(dx, dz) || 1; run.hurt(f, d, 'ring', dx / q * 10, dz / q * 10); }); run.shots = run.shots.filter(s => Math.hypot(s.x - x, s.z - z) > R); FX.ring(x, z, 0.4, R * 1.2, 0.5, c, {tile: 3, spin: 1.4, a: 0.9}); FX.puff(x, 0.15, z, 8, ['#d9f0c8', '#fff'], 0.45); run.bump(0.14); snd('thud'); }
        draw(dt) {
            const run = this.run, me = run.me, t = run.real; if (run.glare > 0 && !run.boss) run.glare = Math.max(0, run.glare - dt * 1.7); this.R.forEach(r => { if (Math.abs(r.x - me.x) > 19 || Math.abs(r.z - me.z) > 20) return; const on = r.rest <= 0, k = on ? 1 : 0.25 * (1 - r.rest / NAP); FX.circle(r.x, r.z, 1.38, t * 0.7, 2, r.c, 0.18 + 0.6 * k); FX.glow(r.x, r.z, 2.1, r.c, (0.2 + 0.35 * k) * (0.85 + 0.15 * sin(t * 2.4 + r.i))); if (!on) { FX.circle(r.x, r.z, 1.5, 0, 0, r.c, 0.6, 1 - r.rest / NAP); return; } FX.disc(r.x, r.z, 1.1, r.c, 0.3 + 0.12 * sin(t * 3), 0.1); for (let i = FX.many(dt * 13); i > 0; i--) { const a = rnd(TAU), q = 1.2 * Math.sqrt(Math.random()); FX.p(SPR.twinkle, r.x + cos(a) * q, 0.1, r.z + sin(a) * q, -sin(a) * 1.2, rnd(0.9, 2.2), cos(a) * 1.2, 1, 0, 0.3, r.c, 1, 0.8, {ease: 3}); } });
            this.P.forEach(p => { if (Math.abs(p.x - me.x) < 17 && Math.abs(p.z - me.z) < 17) FX.shadow(p.x, 0, p.z, 1.35, 0.36); });
        }
        about() { return [['fairyring', '#3fa878', `${this.R.length} × Fairy ring`, 'Step into one and you’ll come out of another. They need a few seconds’ rest after.'], ['toadstool', '#e0505a', `${this.P.length} × Red toadstool`, 'They bounce. Run at one, and mind where you’re pointing.']]; }
        marks(add) { this.R.forEach(r => add('ring', r.x, r.z, 'fairyring', r.rest > 0 ? '#a89cb4' : '#c94fb0', 0.9, {edge: r.rest > 0 ? '#e4dcea' : r.hex})); }
    }
    T.hush = run => new Rings(run);
})();
