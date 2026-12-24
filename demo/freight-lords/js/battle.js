/* Showdowns: two convoys, one yard, eleven by seven hexes. Nobody is hurt; trucks lose their nerve and go home.
 * Every action returns a list of things that happened, for the screen to act out. No drawing in here. */
(function (root) {
    'use strict';
    const FL = root.FL = root.FL || {};
    const D = FL.D, clamp = FL.clamp;
    const COLS = 11, ROWS = 7;

    /* ---------------------------------------------------------------- hexes: rows, with odd rows pushed half a hex right */
    const H = FL.HEX = {COLS, ROWS, N: COLS * ROWS};
    H.at = (x, y) => y * COLS + x;
    H.xy = h => [h % COLS, (h / COLS) | 0];
    const NB = [[[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]], [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]]];
    H.step = (h, d) => { const x = h % COLS, y = (h / COLS) | 0, q = NB[y & 1][d], nx = x + q[0], ny = y + q[1]; return nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS ? -1 : ny * COLS + nx; };
    H.around = h => { const o = []; for (let d = 0; d < 6; d++) { const n = H.step(h, d); if (n >= 0) o.push(n); } return o; };
    const cube = h => { const x = h % COLS, y = (h / COLS) | 0, q = x - (y - (y & 1)) / 2; return [q, y, -q - y]; };
    H.dist = (a, b) => { const p = cube(a), q = cube(b); return Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2])); };

    const PLAIN = {hustle: 0, grit: 0, charm: 0, morale: 0, luck: 0, melee: 0, ranged: 0, shield: 0, hp: 0, resist: 0, trick: 0, tricks: [], coffee: 0, lvl: 1};
    const SPOTS = {1: [3], 2: [2, 4], 3: [1, 3, 5], 4: [0, 2, 4, 6], 5: [0, 1, 3, 5, 6]};

    /* sides: [{army: [{u, n}], eff, name, livery, hero, guard, dogs}, ...]; side 0 started it. */
    const Battle = FL.Battle = function (sides, opts) {
        opts = opts || {};
        this.rnd = FL.rngFrom(opts.seed || 7);
        this.sides = sides.map(s => Object.assign({cast: 0}, s, {eff: Object.assign({}, PLAIN, s.eff), coffee: s.eff && s.eff.coffee || 0}));
        this.round = 0; this.units = []; this.over = false; this.win = -1; this.place = opts.place || ''; this.terrain = opts.terrain || 1;
        sides.forEach((s, side) => {
            const live = s.army.map((q, slot) => q && q.n > 0 ? {q, slot} : null).filter(Boolean), rows = SPOTS[live.length] || [3], e = this.sides[side].eff;
            live.forEach((l, i) => {
                const u = D.UNITS[l.q.u], spec = e.spec && (e.spec === l.q.u || u.base === e.spec || D.UNITS[e.spec].base === l.q.u) ? 1 + Math.floor(e.lvl / 3) : 0;
                const max = Math.round(u.hp * (1 + e.hp + (e.heavy && u.tier >= 5 ? 0.1 : 0)));
                this.units.push({id: this.units.length, side, slot: l.slot, u: l.q.u, d: u, n: l.q.n, n0: l.q.n, max, hp: max, a: u.a + spec, g: u.d + spec, sp: u.sp + (spec ? 1 : 0), shots: u.shots, h: H.at(side ? COLS - 1 : 0, rows[i]), fx: {}, ans: 1, acted: false, waited: false, dug: false, again: false});
            });
        });
        this.blocks = new Set();
        const want = opts.blocks === undefined ? 4 + Math.floor(this.rnd() * 3) : opts.blocks;
        for (let k = 0; k < 60 && this.blocks.size < want; k++) {
            const h = H.at(3 + Math.floor(this.rnd() * 5), Math.floor(this.rnd() * ROWS));
            if (this.blocks.has(h) || H.around(h).filter(q => this.blocks.has(q)).length > 1) continue;
            this.blocks.add(h);
        }
        if (this.units.some(u => u.side === 0) && this.units.some(u => u.side === 1)) { const r = this.flow(this.units[0].h, true); if (this.units.some(u => r[u.h] === undefined)) this.blocks.clear(); }
        this.log = [];
        this.start = this.newRound();
        this.finish();
    };
    const pr = Battle.prototype;

    pr.at = function (h) { return this.units.find(u => u.n > 0 && u.h === h); };
    pr.live = function (side) { return this.units.filter(u => u.n > 0 && u.side === side); };
    pr.total = u => u.n > 0 ? (u.n - 1) * u.max + u.hp : 0;
    /* Everywhere joined to h, for checking nobody is walled in. */
    pr.flow = function (h, free) { const d = {[h]: 0}, q = [h]; while (q.length) { const c = q.shift(); H.around(c).forEach(n => { if (d[n] === undefined && !this.blocks.has(n) && (free || !this.at(n))) { d[n] = d[c] + 1; q.push(n); } }); } return d; };

    pr.has = (u, f) => u.d.fx.includes(f);
    pr.speed = function (u) {
        let s = u.sp;
        if (u.fx.fast) s += 3;
        if (u.fx.slow && !this.has(u, 'steady')) s = Math.ceil(s / 2);
        if (u.fx.chill && !this.has(u, 'steady')) s -= 2;
        return Math.max(1, s);
    };
    pr.morale = function (u) {
        if (this.has(u, 'calm')) return 0;
        const s = this.sides[u.side];
        if (s.eff.flat) return 0;
        return clamp(s.eff.morale + (u.fx.morale ? u.fx.morale.v : 0) + (this.live(u.side).some(q => q !== u && this.has(q, 'cheer')) ? 1 : 0), -3, 3);
    };
    /* Hexes this stack could drive to: {hex: [distance, came from]}. */
    pr.reach = function (u) {
        const out = {[u.h]: [0, -1]};
        if (this.stuck(u)) return out;
        const max = this.speed(u), fly = this.has(u, 'fly'), q = [u.h];
        while (q.length) {
            const c = q.shift(), d = out[c][0];
            if (d >= max) continue;
            H.around(c).forEach(n => { if (out[n] !== undefined || !fly && (this.blocks.has(n) || this.at(n))) return; out[n] = [d + 1, c]; q.push(n); });
        }
        if (fly) Object.keys(out).forEach(h => { if (+h !== u.h && (this.blocks.has(+h) || this.at(+h))) delete out[h]; });
        return out;
    };
    pr.stuck = function (u) { return !this.has(u, 'steady') && !this.has(u, 'fly') && H.around(u.h).some(h => { const e = this.at(h); return e && e.side !== u.side && this.has(e, 'stick') && !e.fx.sleep; }); };
    pr.crowded = function (u) { return H.around(u.h).some(h => { const e = this.at(h); return e && e.side !== u.side && !e.fx.sleep; }); };
    pr.canShoot = function (u) { return u.shots > 0 && !this.crowded(u); };

    /* ---------------------------------------------------------------- how much pressure */
    pr.pressure = function (a, b, o) {
        o = o || {};
        const A = this.sides[a.side], B = this.sides[b.side];
        let lo = a.d.lo, hi = a.d.hi;
        if (a.fx.curse) hi = lo;
        if (a.fx.bless) lo = hi;
        const atk = a.a + A.eff.hustle - (a.fx.weak ? 6 : 0) - (a.fx.numb ? 3 : 0), def = b.g + B.eff.grit + (B.guard || 0) + (b.dug ? 2 + Math.round(b.g * 0.2) : 0), gap = atk - def;
        let m = gap > 0 ? Math.min(4, 1 + 0.05 * gap) : Math.max(0.3, 1 + 0.025 * gap);
        if (o.ranged) { m *= 1 + A.eff.ranged; if (H.dist(a.h, b.h) > 6) m *= 0.5; } else { m *= 1 + A.eff.melee; if (a.d.shots) m *= 0.5; if (this.has(a, 'runup')) m *= 1 + 0.06 * (o.hexes || 0); }
        if (this.has(a, 'swarm') && a.n >= 10) m *= 1.25;
        m *= (1 - B.eff.shield) * (b.fx.shield ? 0.75 : 1) * (o.share || 1);
        return [Math.max(1, a.n * lo * m), Math.max(1, a.n * hi * m)];
    };
    /* For the pointer: what would happen if. */
    pr.preview = function (a, b, o) {
        const p = this.pressure(a, b, o), T = this.total(b), k = d => { const left = Math.max(0, T - d); return b.n - Math.ceil(left / b.max); }, back = !o.ranged && this.answers(b, a) ? b : null;
        const r = {lo: Math.round(p[0]), hi: Math.round(p[1]), kLo: k(p[0]), kHi: k(p[1])};
        if (back && k(p[0]) < b.n) { const c = Object.assign({}, b, {n: b.n - k((p[0] + p[1]) / 2)}); if (c.n > 0) { const q = this.pressure(c, a, {}); r.back = [Math.round(q[0]), Math.round(q[1])]; } }
        return r;
    };
    pr.answers = function (b, a) { return b.ans > 0 && !this.has(a, 'quiet') && !b.fx.sleep; };

    pr.hurt = function (b, dmg) {
        const T = this.total(b), left = Math.max(0, T - Math.round(dmg)), was = b.n;
        b.n = Math.ceil(left / b.max);
        b.hp = b.n ? left - (b.n - 1) * b.max : 0;
        if (b.fx.sleep) delete b.fx.sleep;
        return was - b.n;
    };
    pr.strike = function (a, b, o, ev) {
        const p = this.pressure(a, b, o), L = this.sides[a.side].eff.luck;
        let d = p[0] + this.rnd() * (p[1] - p[0]), luck = 0;
        if (L > 0 && this.rnd() < 0.05 * L) { d *= 2; luck = 1; } else if (L < 0 && this.rnd() < -0.05 * L) { d *= 0.5; luck = -1; }
        const val = Math.min(d, this.total(b)), dead = this.hurt(b, d);
        ev.push({t: 'hit', by: a.id, to: b.id, dmg: Math.round(val), dead, ranged: !!o.ranged, back: !!o.back, luck});
        if (!b.n) ev.push({t: 'gone', u: b.id});
        else if (!o.back && !o.ranged) { if (this.has(a, 'chill') && !this.has(b, 'steady')) { b.fx.chill = {n: 2}; ev.push({t: 'fx', u: b.id, k: 'chill'}); } if (this.has(a, 'numb')) b.fx.numb = {n: 2}; } else if (o.ranged && this.has(a, 'slowshot') && !this.has(b, 'steady')) { b.fx.chill = {n: 2}; ev.push({t: 'fx', u: b.id, k: 'chill'}); }
        return dead;
    };

    /* ---------------------------------------------------------------- turns */
    pr.newRound = function () {
        this.round++;
        const ev = [{t: 'round', n: this.round}];
        this.units.forEach(u => { u.acted = u.waited = u.again = false; u.ans = this.has(u, 'answerAll') ? 99 : this.has(u, 'answer2') ? 2 : 1; if (this.round > 1) Object.keys(u.fx).forEach(k => { if (--u.fx[k].n <= 0) delete u.fx[k]; }); });
        this.sides.forEach(s => { s.cast = 0; });
        // the kelpie on the gate picks somebody
        const G = this.sides[1];
        for (let i = 0; i < (G.dogs || 0); i++) { const t = this.live(0); if (t.length) { const v = t[Math.floor(this.rnd() * t.length)], d = (G.bite || 14) * (0.8 + this.rnd() * 0.5), dead = this.hurt(v, d); ev.push({t: 'dog', to: v.id, dmg: Math.round(d), dead}); if (!v.n) ev.push({t: 'gone', u: v.id}); } }
        return ev;
    };
    /* Whose go is it? Fastest first; anyone who waited goes afterwards, slowest first. */
    pr.current = function () {
        if (this.over) return null;
        const pick = (l, dir) => l.sort((a, b) => dir * (this.speed(b) - this.speed(a)) || (this.round + a.side) % 2 - (this.round + b.side) % 2 || a.slot - b.slot)[0];
        const L = this.units.filter(u => u.n > 0 && !u.acted), now = L.filter(u => !u.waited);
        return pick(now, 1) || pick(L, -1) || null;
    };
    /* Order of play from here, for the strip along the bottom. */
    pr.queue = function (n) {
        const L = this.units.filter(u => u.n > 0), by = (a, b) => this.speed(b) - this.speed(a) || a.side - b.side, now = L.filter(u => !u.acted && !u.waited).sort(by), late = L.filter(u => !u.acted && u.waited).sort((a, b) => -by(a, b)), out = now.concat(late).map(u => u.id);
        const next = L.slice().sort(by).map(u => u.id);
        while (out.length < n && next.length) { out.push(-1); next.forEach(i => out.push(i)); }
        return out.slice(0, n);
    };
    /* Call before letting the current stack act: starts new rounds, skips anyone on smoko, checks for a wobble. */
    pr.ready = function () {
        const ev = [];
        for (let guard = 0; guard < 200 && !this.over; guard++) {
            const u = this.current();
            if (!u) { this.newRound().forEach(e => ev.push(e)); this.finish(ev); if (this.round > 40) { this.timeUp(ev); } continue; }
            if (u.fx.sleep) { u.acted = true; ev.push({t: 'skip', u: u.id, why: 'sleep'}); continue; }
            const m = this.morale(u);
            if (m < 0 && !u.waited && !u.wob && this.rnd() < -0.06 * m) { u.acted = true; ev.push({t: 'skip', u: u.id, why: 'morale'}); continue; }
            u.dug = false;
            break;
        }
        return ev;
    };
    pr.timeUp = function (ev) { const v = s => this.live(s).reduce((n, u) => n + this.total(u) / u.max * u.d.val, 0); this.over = true; this.win = v(0) > v(1) ? 0 : 1; ev.push({t: 'end', win: this.win}); };
    pr.finish = function (ev) {
        if (this.over) return true;
        const a = this.live(0).length, b = this.live(1).length;
        if (a && b) return false;
        this.over = true;
        this.win = a ? 0 : 1;
        if (ev) ev.push({t: 'end', win: this.win});
        return true;
    };
    pr.after = function (u, ev) {
        u.acted = true;
        if (this.finish(ev)) return ev;
        const m = this.morale(u);
        if (u.n > 0 && m > 0 && !u.again && this.rnd() < 0.05 * m) { u.acted = false; u.waited = false; u.again = true; ev.push({t: 'again', u: u.id}); }
        return ev;
    };

    const walk = (r, h) => { const p = []; while (h !== -1 && r[h]) { p.push(h); h = r[h][1]; } return p.reverse(); };
    pr.move = function (u, h) { const r = this.reach(u), ev = []; if (!r[h] || h === u.h) return null; ev.push({t: 'move', u: u.id, path: walk(r, h)}); u.h = h; return this.after(u, ev); };
    pr.wait = function (u) { if (u.waited) return null; u.waited = true; return [{t: 'wait', u: u.id}]; };
    pr.dig = function (u) { u.dug = true; return this.after(u, [{t: 'dig', u: u.id}]); };
    pr.shoot = function (u, b) {
        if (!this.canShoot(u) || !b || !b.n) return null;
        const ev = [], times = this.has(u, 'twice') ? 2 : 1;
        for (let i = 0; i < times && b.n > 0 && u.shots > 0; i++) { u.shots--; this.strike(u, b, {ranged: true}, ev); }
        return this.after(u, ev);
    };
    /* Hexes next to b that u can get to. */
    pr.touch = function (u, b, r) { r = r || this.reach(u); return H.around(b.h).filter(h => r[h] !== undefined); };
    pr.lean = function (u, b, h) {
        const r = this.reach(u);
        if (!r[h] || H.dist(h, b.h) !== 1) return null;
        const ev = [], from = u.h, hexes = r[h][0];
        if (h !== from) { ev.push({t: 'move', u: u.id, path: walk(r, h)}); u.h = h; }
        const also = [];
        if (this.has(u, 'line')) { for (let d = 0; d < 6; d++) if (H.step(h, d) === b.h) { const q = H.step(b.h, d), e = q >= 0 && this.at(q); if (e && e.side !== u.side) also.push(e); } }
        if (this.has(u, 'wide')) H.around(h).forEach(q => { const e = this.at(q); if (e && e !== b && e.side !== u.side) also.push(e); });
        const ans = this.answers(b, u);
        this.strike(u, b, {hexes}, ev);
        also.forEach(e => { if (e.n > 0) this.strike(u, e, {hexes, share: 0.6}, ev); });
        if (ans && b.n > 0 && u.n > 0) { b.ans--; this.strike(b, u, {back: true}, ev); }
        if (this.has(u, 'dart') && u.n > 0 && from !== u.h && !this.at(from)) { ev.push({t: 'move', u: u.id, path: [u.h, from], fast: true}); u.h = from; }
        return this.after(u, ev);
    };

    /* ---------------------------------------------------------------- tricks */
    pr.canCast = function (side, id) { const s = this.sides[side], t = D.TRICKS[id]; return !!t && !t.map && !s.cast && s.eff.tricks.includes(id) && s.coffee >= t.cost; };
    pr.power = function (side, id) { const s = this.sides[side], t = D.TRICKS[id]; return Math.round(((t.base || 0) + (t.per || 0) * s.eff.charm) * (1 + s.eff.trick + (s.eff.specTrick === id ? 0.03 * s.eff.lvl + 0.1 : 0))); };
    pr.cast = function (side, id, b) {
        if (!this.canCast(side, id)) return null;
        const s = this.sides[side], t = D.TRICKS[id], p = this.power(side, id), ev = [], foes = this.live(1 - side), mates = this.live(side), turns = (t.turns || 0) + (s.eff.charm >= 6 ? 1 : 0);
        if (t.at === 'foe' && (!b || b.side === side || !b.n) || t.at === 'mate' && (!b || b.side !== side)) return null;
        if (id === 'wind' && b.n >= b.n0 && b.hp >= b.max) return null;
        s.coffee -= t.cost;
        s.cast = 1;
        const to = t.at === 'foe' || t.at === 'mate' ? [b] : t.at === 'foes' ? foes : mates;
        ev.push({t: 'cast', side, trick: id, to: t.kind === 'swoop' ? [] : to.map(u => u.id)});
        const dodge = u => { const r = this.sides[u.side].eff.resist; if (u.side !== side && r > 0 && this.rnd() < r) { ev.push({t: 'dodge', u: u.id}); return true; } return false; };
        const zap = (u, d) => { if (dodge(u)) return; const val = Math.min(d, this.total(u)), dead = this.hurt(u, d); ev.push({t: 'hit', by: -1, to: u.id, dmg: Math.round(val), dead, trick: id}); if (!u.n) ev.push({t: 'gone', u: u.id}); };
        if (t.kind === 'hurt') { if (id === 'tow' && this.has(b, 'steady')) ev.push({t: 'dodge', u: b.id}); else zap(b, p); }
        else if (t.kind === 'all') foes.forEach(u => zap(u, p));
        else if (t.kind === 'swoop') for (let i = 0; i < 3; i++) { const l = this.live(1 - side); if (l.length) { const u = l[Math.floor(this.rnd() * l.length)]; ev.push({t: 'swoop', to: u.id}); zap(u, p); } }
        else if (t.kind === 'heal') { const was = b.hp; b.hp = Math.min(b.max, b.hp + p); ['weak', 'curse', 'sleep', 'slow', 'chill', 'numb'].forEach(k => delete b.fx[k]); ev.push({t: 'heal', u: b.id, n: b.hp - was, back: 0}); }
        else if (t.kind === 'raise') { const T = Math.min(b.n0 * b.max, this.total(b) + p), was = b.n; b.n = Math.ceil(T / b.max); b.hp = T - (b.n - 1) * b.max; ev.push({t: 'heal', u: b.id, n: p, back: b.n - was}); }
        else to.forEach(u => {
            const key = {fast: 'fast', shield: 'shield', curse: 'curse', bless: 'bless', sleep: 'sleep', weak: 'weak', slow: 'slow', morale: 'morale'}[t.kind];
            if ((key === 'sleep' || key === 'slow') && this.has(u, 'steady')) { ev.push({t: 'dodge', u: u.id}); return; }
            if (dodge(u)) return;
            u.fx[key] = {n: turns + (key === 'sleep' ? 0 : 0), v: key === 'morale' ? 2 : 1};
            ev.push({t: 'fx', u: u.id, k: key});
        });
        this.finish(ev);
        return ev;
    };

    /* ---------------------------------------------------------------- playing it for you */
    pr.worth = (u, dmg) => Math.min(dmg, (u.n - 1) * u.max + u.hp) / u.max * u.d.val;
    pr.think = function (u) {
        const foes = this.live(1 - u.side), r = this.reach(u);
        let best = null;
        const mid = p => (p[0] + p[1]) / 2, keen = e => 1 + (e.d.shots && e.shots ? 0.25 : 0) + (e.acted ? 0 : 0.08);
        const offer = (score, act) => { if (!best || score > best.score) best = Object.assign({score}, act); };
        if (this.canShoot(u)) foes.forEach(e => { const p = mid(this.pressure(u, e, {ranged: true})) * (this.has(u, 'twice') && u.shots > 1 ? 1.9 : 1); offer(this.worth(e, p) * keen(e) * (p >= this.total(e) ? 1.25 : 1) + 2, {k: 'shoot', to: e}); });
        foes.forEach(e => {
            this.touch(u, e, r).forEach(h => {
                const hexes = r[h][0], p = mid(this.pressure(u, e, {hexes}));
                let s = this.worth(e, p) * keen(e) * (p >= this.total(e) ? 1.3 : 1);
                if (this.has(u, 'line')) for (let d = 0; d < 6; d++) if (H.step(h, d) === e.h) { const q = H.step(e.h, d), b2 = q >= 0 && this.at(q); if (b2 && b2.side !== u.side) s += this.worth(b2, p * 0.6); }
                if (this.has(u, 'wide')) H.around(h).forEach(q => { const b2 = this.at(q); if (b2 && b2 !== e && b2.side !== u.side) s += this.worth(b2, p * 0.6); });
                if (this.answers(e, u) && p < this.total(e)) { const left = Object.assign({}, e, {n: Math.max(1, e.n - Math.floor(p / e.max))}); s -= 0.75 * this.worth(u, mid(this.pressure(left, u, {}))); }
                if (u.d.shots && this.canShoot(u)) s *= 0.4;
                if (!this.has(u, 'dart')) s -= 0.15 * H.around(h).filter(q => { const b2 = this.at(q); return b2 && b2 !== e && b2.side !== u.side; }).length * u.d.val;
                offer(s + 0.5, {k: 'lean', to: e, h});
            });
        });
        if (best && (best.score > -u.d.val * 0.4 || this.round > 12)) return best;
        // nobody in reach: let them come if we have horns and they don't, otherwise close in
        const guns = s => this.live(s).reduce((n, q) => n + (q.d.shots && q.shots ? q.d.val * q.n : 0), 0), mine = guns(u.side), theirs = guns(1 - u.side);
        if (!u.waited && this.round < 3) return {k: 'wait'};
        if (mine > theirs * 1.3 && mine > 0 && this.round < 9 || (this.sides[u.side].dogs || 0) > 0 && this.round < 6 && theirs === 0) return {k: 'dig'};
        let goal = null, gd = 1e9;
        const flow = {};
        foes.forEach(e => H.around(e.h).forEach(h => { if (!this.blocks.has(h) && (!this.at(h) || h === u.h)) { flow[h] = 0; } }));
        const q = Object.keys(flow).map(Number);
        while (q.length) { const c = q.shift(); H.around(c).forEach(n => { if (flow[n] === undefined && !this.blocks.has(n) && (!this.at(n) || n === u.h)) { flow[n] = flow[c] + 1; q.push(n); } }); }
        Object.keys(r).forEach(h => { const d = flow[h] === undefined ? 50 : flow[h]; if (d < gd || d === gd && r[h][0] < r[goal][0]) { gd = d; goal = +h; } });
        return goal !== null && goal !== u.h ? {k: 'move', h: goal} : {k: 'dig'};
    };
    /* Is there a trick worth the coffee? */
    pr.thinkTrick = function (side) {
        const s = this.sides[side];
        if (s.cast || !s.eff.tricks.length) return null;
        const foes = this.live(1 - side), mates = this.live(side), fv = u => u.n * u.d.val, mineV = mates.reduce((n, u) => n + fv(u), 0), foeV = foes.reduce((n, u) => n + fv(u), 0);
        if (!foes.length || !mates.length) return null;
        let best = null;
        const big = l => l.slice().sort((a, b) => fv(b) - fv(a))[0], offer = (score, id, to) => { const c = D.TRICKS[id].cost; score -= c * 0.9; if (score > 0 && (!best || score > best.score)) best = {score, id, to}; };
        s.eff.tricks.forEach(id => {
            if (!this.canCast(side, id)) return;
            const t = D.TRICKS[id], p = this.power(side, id);
            if (t.kind === 'hurt') foes.forEach(e => { if (!(id === 'tow' && this.has(e, 'steady'))) offer(this.worth(e, p) * (p >= this.total(e) ? 1.2 : 1), id, e); });
            else if (t.kind === 'all') offer(foes.reduce((n, e) => n + this.worth(e, p), 0), id);
            else if (t.kind === 'swoop') offer(3 * foes.reduce((n, e) => n + this.worth(e, p), 0) / foes.length, id);
            else if (t.kind === 'sleep') { const e = big(foes.filter(q => !this.has(q, 'steady') && !q.fx.sleep)); if (e && foes.length > 1) offer(fv(e) * 0.34, id, e); }
            else if (t.kind === 'weak' || t.kind === 'curse') { const e = big(foes.filter(q => !q.fx.weak && !q.fx.curse)); if (e) offer(fv(e) * 0.14, id, e); }
            else if (t.kind === 'shield' || t.kind === 'bless' || t.kind === 'fast') { const e = big(mates.filter(q => !q.fx[t.kind] && !q.d.shots)); if (e) offer(fv(e) * (t.kind === 'fast' ? this.round < 3 ? 0.1 : 0.02 : 0.13), id, e); }
            else if (t.kind === 'slow') { if (this.round < 3 && mates.some(q => q.shots > 0)) offer(foeV * 0.08, id); }
            else if (t.kind === 'morale') offer(mineV * 0.06, id);
            else if (t.kind === 'raise') mates.forEach(e => { const lost = e.n0 * e.max - this.total(e); if (lost > p * 0.6) offer(Math.min(lost, p) / e.max * e.d.val, id, e); });
            else if (t.kind === 'heal') { const e = mates.find(q => q.fx.sleep && fv(q) > mineV * 0.3); if (e) offer(fv(e) * 0.2, id, e); }
        });
        return best && best.score > Math.min(mineV, foeV) * 0.04 ? best : null;
    };
    /* One whole go for whoever is up, tricks included. act is the same, for when ready() has been called already. */
    pr.auto = function () { const ev = this.ready(); return this.over ? ev : ev.concat(this.act()); };
    pr.act = function () {
        const ev = [], u = this.current(), T = this.thinkTrick(u.side);
        if (T) { (this.cast(u.side, T.id, T.to) || []).forEach(e => ev.push(e)); if (this.over || !u.n) return ev; }
        const a = this.think(u), out = a.k === 'shoot' ? this.shoot(u, a.to) : a.k === 'lean' ? this.lean(u, a.to, a.h) : a.k === 'move' ? this.move(u, a.h) : a.k === 'wait' ? this.wait(u) : this.dig(u);
        (out || this.dig(u)).forEach(e => ev.push(e));
        return ev;
    };
    pr.runOut = function () { for (let i = 0; i < 3000 && !this.over; i++) this.auto(); if (!this.over) this.timeUp([]); return this; };
    /* What is left of each side, by slot, and what it lost. */
    pr.left = function (side) { const army = [null, null, null, null, null], lost = []; this.units.filter(u => u.side === side).forEach(u => { if (u.n > 0) army[u.slot] = {u: u.u, n: u.n}; if (u.n0 > u.n) lost.push({u: u.u, n: u.n0 - u.n, slot: u.slot}); }); return {army, lost}; };
})(typeof globalThis !== 'undefined' ? globalThis : window);
