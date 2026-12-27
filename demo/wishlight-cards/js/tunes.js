/* Copycat, on the big piano behind the Academy. Mallow plays it, you play it back. All of these are old enough that nobody can remember who to ask. */
(function () {
    'use strict';
    const WL = window.WL, {V, M, Q, TAU, SPR, clamp, lerp} = WL, FX = WL.FX, pen = WL.Foes.pen, sin = Math.sin, cos = Math.cos, PI = Math.PI, rnd = WL.rnd, snd = (k, o) => WL.Snd.play(k, o);
    const X0 = 18.4, STEP = 1.32, Z = -17.2, HUE = ['#ff9fb4', '#ffc08a', '#ffe68a', '#b4eab0', '#9fdcf2', '#aebcff', '#d9b4ff', '#ffb4e0'], DEEP = ['#ff4f7f', '#ff8a2a', '#f5b800', '#46b85a', '#1fa4dc', '#5a72f0', '#a24ff0', '#f04fb0'], at = i => X0 + i * STEP;
    /* C is 0 and the C above it is 7. A longer one each time */
    const TUNES = [
        [['Hot Cross Buns', [2, 1, 0]], ['Three Blind Mice', [2, 1, 0]], ['Doorbell, in C', [4, 2, 0]]],
        [['When the Saints Go Marching In', [0, 2, 3, 4]], ['Frère Jacques', [0, 1, 2, 0]], ['Ode to Joy', [2, 2, 3, 4]]],
        [['Row, Row, Row Your Boat', [0, 0, 0, 1, 2]], ['Jingle Bells', [2, 4, 0, 1, 2]], ['Baa, Baa, Black Sheep', [0, 0, 4, 4, 5]]],
        [['Twinkle, Twinkle, Little Star', [0, 0, 4, 4, 5, 5, 4]], ['Mary Had a Little Lamb', [2, 1, 0, 1, 2, 2, 2]], ['Old MacDonald', [7, 7, 7, 4, 5, 5, 4]], ['London Bridge', [4, 5, 4, 3, 2, 3, 4]]]
    ], GOOD = ['Lovely!', 'That’s it!', 'Beautiful!', 'Encore!'], NEARLY = ['Nearly! Listen again.', 'Ooh, close. Once more.', 'That was jazz. Try again.'];

    class Tunes extends WL.Game {
        setup() {
            this.lit = HUE.map((c, i) => { const t = this.prop(m => { pen(m, DEEP[i], {kind: 'glow', glow: 0.55, line: 0}); m.box(1.26, 0.04, 3.52, 0.02, {y: 0.0}); }, {shadow: false}); t.on = false; return Object.assign(t, {k: 0, bad: 0}); }); HUE.forEach((c, i) => this.prop(m => { pen(m, DEEP[i], {glow: 0.16, line: 0.7}); m.at(0, 0, 0, -PI / 2, 0, 0, () => m.puff(WL.Outline.star(5, 0.47, 0.52, 0.28), 0.03)); }, {shadow: false}).at(at(i), 0.145, Z + 1.2)); this.marks = HUE.map((_, i) => ({p: [at(i), 0.2, Z + 0.75], r: 0.72, i})); this.round = 0; this.pos = 0; this.wrong = 0; this.miss = 0; this.phase = 'idle'; this.pt = 0; this.lots = TUNES.map(l => WL.pick(l)); if (this.lots[0][0] === 'Three Blind Mice' && Math.random() < 0.5) this.lots[0] = TUNES[0][0];
            this.her = {i: 3, x: at(3), y: 0.13, t: 1, from: at(3)}; this.him = {i: 5, x: at(5), t: 1, from: at(5)}; this.fin = 0; this.doll.pos = [at(3), 0.13, Z + 1.1]; this.doll.yaw = 0.1; this.pet.scale = 1.5; this.pet.pos = [at(5), 1.0, Z - 0.5]; this.place.look(23, -20, 44); this.scene.focus = [23, 0, -18]; this.scene.sky = this.sky; this.scene.env = Object.assign({}, this.scene.env, {shadowSize: 12, lamp: 0.34});
        }
        begin() { this.listen(0.5); }
        get tune() { return this.lots[this.round][1]; }
        want() { const L = this.tune, you = this.phase === 'you'; this.glass.want(you ? 'Your turn!' : 'Listen…', you ? this.pos : 0, L.length, {icon: 'note', col: L.map(n => HUE[n])}); }
        /* Mallow has a go. slow: after a wrong note, or two */
        listen(wait) { this.phase = 'show'; this.pt = -(wait || 0.6); this.pos = 0; this.gap = this.miss ? 0.66 : 0.5; this.want(); }
        hit(i, who) { const t = this.lit[i]; t.k = 1; t.bad = 0; snd('key', {n: i}); FX.ring(at(i), Z + (who ? 0.9 : -0.4), 0.2, 1.3, 0.5, HUE[i], {y: 0.24}); FX.burst(at(i), 0.6, Z + (who ? 0.8 : -0.3), 6, {spr: ['note', 'note2', 'star'], cols: [HUE[i], '#fff'], size: 0.34, up: 1.9, grav: 0, speed: 2.4, life: 1}); }
        digit(n) { if (n <= 8) this.press1(n - 1); }
        /* anywhere on the key will do, and a bit past either end of it */
        tapped(x, y) { const p = WL.R.pick(this.cam, x / innerWidth, y / innerHeight, 0.13), i = Math.round((p[0] - X0) / STEP); if (i >= 0 && i < 8 && p[2] > Z - 3.4 && p[2] < Z + 4) this.press1(i); }
        tap(m) { if (m) this.press1(m.i); }
        press1(i) {
            const h = this.her; h.from = h.x; h.i = i; h.t = 0; if (this.phase !== 'you') { if (this.phase === 'show' && this.pt > -0.2) { this.lit[i].k = 0.5; return; } this.hit(i, 1); return; } const L = this.tune; this.idle = 0;
            if (L[this.pos] === i) { this.hit(i, 1); this.pos++; this.want(); if (this.pos === L.length) { this.phase = 'yes'; this.pt = 0; this.miss = 0; setTimeout(() => { if (this.state !== 'play') return; snd('ready'); snd('levelup'); this.glass.banner(this.lots[this.round][0], GOOD[this.round], '#ffe9a0'); }, 260); this.pet.do('cheer', 1.4); this.happy = 1.6; } return; }
            this.wrong++; this.miss++; const t = this.lit[i]; t.k = 1; t.bad = 1; snd('clonk'); this.shake = 0.28; this.sad = 0.9; this.pet.do('shake', 0.8); this.phase = 'no'; this.pt = 0; const p = this.pet; this.glass.say(() => [p.pos[0], p.pos[1] + 0.75, p.pos[2]], NEARLY[(this.wrong - 1) % NEARLY.length], 1.6);
        }
        play(dt) {
            this.pt += dt; const L = this.tune; if (this.phase === 'show') { const n = Math.floor(this.pt / this.gap); if (this.pt >= 0 && n >= this.pos && this.pos < L.length) { const i = L[this.pos++], h = this.him; h.from = h.x; h.i = i; h.t = 0; this.hit(i); } if (this.pt > L.length * this.gap + 0.25) { this.phase = 'you'; this.pos = 0; this.idle = 0; this.want(); snd('tick'); } }
            else if (this.phase === 'you') { this.idle += dt; } else if (this.phase === 'no') { if (this.pt > 1.15) this.listen(0.3); }
            else if (this.phase === 'yes') { if (this.pt > 2.2) { this.round++; if (this.round >= TUNES.length) { this.round = TUNES.length - 1; this.wrap(); } else this.listen(0.2); } }
        }
        wrap() {
            /* and once more, all together */ this.phase = 'end'; this.pt = 0; this.again = 0; snd('fanfare'); const w = this.wrong; this.finish({score: w, wait: 5.2, snap: 1.6, title: w ? 'What a performance' : 'Not one wrong note!', say: WL.pick(['“I’d like to thank my feet.”', '“They can hear us in the next suburb. I checked. They’ve closed the window.”', '“You played it better than me. Don’t tell anyone. I’ve told everyone.”']), photo: 'Copycat, by moonlight', stats: [['Tunes learnt', TUNES.length], ['Wrong notes', w || 'None at all']]});
        }
        live(dt) {
            const T = this.real, d = this.doll, p = this.pet, h = this.her, q = this.him; if (this.happy > 0) this.happy -= dt; if (this.sad > 0) this.sad -= dt; if (this.phase === 'end') { this.fin = Math.min(1, this.fin + dt / 1.5); this.pt += this.state === 'play' ? 0 : dt; const L = [0, 0, 4, 4, 5, 5, 4, 3, 3, 2, 2, 1, 1, 0], n = Math.floor((this.pt - 0.7) / 0.27); if (n >= this.again && this.again < L.length && this.pt > 0.7) { const i = L[this.again++]; this.hit(i); snd('bar', {n: i}); const w = this.again % 2 ? h : q; w.from = w.x; w.i = i; w.t = 0; } this.confetti(23, 4.6, Z + 0.4, 4); }
            /* the next one glows if you're stuck, or if it's gone wrong a couple of times */ const hint = this.phase === 'you' && (this.idle > 4 || this.miss > 1) ? this.tune[this.pos] : -1; this.lit.forEach((t, i) => { t.k = Math.max(0, t.k - dt * 3.4); const g = i === hint ? 0.45 + 0.35 * sin(T * 6) : 0, k = Math.max(t.k, g); t.on = k > 0.03; if (t.on) { t.tint = t.bad && t.k > 0 ? [0.35, 0.3, 0.42, 0.85] : [1, 1, 1, 0]; t.mat = M.trs([at(i), 0.095 + 0.05 * k, Z], Q.id(), 1); FX.glow(at(i), Z + 0.4, 1.5, WL.rgb(HUE[i]), 0.5 * k, 0.14); } });
            /* and a number, for anybody with numbers to press */ if (WL.Input.device === 'keys') HUE.forEach((_, i) => FX.over(SPR[i + 1], at(i), 0.2, Z + 1.98, 0.24, [1, 1, 1], 0.92));
            /* Miri does the jumping */ h.t = Math.min(1, h.t + dt / 0.2); const e = WL.ease.out(h.t), far = Math.abs(at(h.i) - h.from), hop = (0.28 + 0.1 * far) * sin(PI * h.t), glad = this.happy > 0 || this.phase === 'end'; h.x = lerp(h.from, at(h.i), e); d.pos = [h.x, 0.13 + hop + (glad ? 0.16 * Math.abs(sin(T * 6.4)) : 0), Z + 1.15]; const face = h.t < 1 && far > 0.3 ? Math.sign(at(h.i) - h.from) * 0.9 : this.phase === 'show' ? clamp((p.pos[0] - h.x) * 0.2, -0.7, 0.7) : 0.06 * sin(T); d.yaw = WL.dampAngle(d.yaw, face, 14, dt); d.play(h.t < 1 ? 'ouch' : glad ? 'cheer' : this.phase === 'show' ? 'shy' : 'idle', 0.1, {q: 0.9}); d.setFace(this.sad > 0 ? 'ouch' : glad || h.t < 1 ? 'joy' : this.phase === 'show' ? 'soft' : 'happy'); d.look = [0, 0]; d.wind = [0.3, 0, 0.2]; d.update(dt); FX.shadow(h.x, 0.14, Z + 1.15, 0.6, 0.34);
            /* and Mallow, on the far half of the keys */ q.t = Math.min(1, q.t + dt / 0.24); const u = WL.ease.out(q.t), was = p.pos.slice(); q.x = lerp(q.from, at(q.i), u); const y = this.phase === 'show' && this.pt > -0.1 ? 0.72 : 1.05; p.pos = [q.x, WL.damp(p.pos[1], y + 0.05 * sin(T * 2.2), 7, dt) + 0.02, Z - 0.55]; const jump = 0.55 * sin(PI * q.t) * (q.t < 1 ? 1 : 0); p.vel = [(p.pos[0] - was[0]) / Math.max(dt, 1e-3) * 0.4, 0, 0]; p.yaw = WL.dampAngle(p.yaw, 0.12 * sin(T * 0.8) + clamp((h.x - q.x) * 0.06, -0.4, 0.4), 6, dt); p.mood = this.sad > 0 ? 'worry' : glad ? 'joy' : this.phase === 'show' ? 'happy' : 'smug'; p.pos[1] += jump; p.update(dt); p.pos[1] -= jump; FX.shadow(p.pos[0], 0.15, p.pos[2], 0.4, 0.28); this.place.shine(23, -17, 2); if (Math.random() < dt * 5) FX.p(SPR.glow, 23 + rnd(-8, 8), rnd(0.4, 2.6), Z + rnd(-6, 3), rnd(-0.2, 0.2), rnd(0, 0.25), 0, 2.6, 0.05, 0.2, [1, 0.94, 0.6], 0.9, 0.9, {ease: 3, flutter: 1.6});
        }
        camera() { const k = WL.ease.io3(this.fin), tall = WL.R.w / WL.R.h < 0.9; return this.look({eye: [23.02, 7.4, -7.6], at: [23.02, lerp(0.75, 1.3, k), -17.3], wide: lerp(tall ? 11.9 : 11.3, tall ? 8.4 : 9.6, k), high: lerp(6.6, 5.4, k), foot: innerHeight < 480 ? 6 : 24}); }
        how(d) { return d === 'touch' ? 'I’ll play a tune. Then you tap the same keys!' : d === 'pad' ? 'I’ll play a tune. Then you play it back! Pick a key with the stick, and press A.' : 'I’ll play a tune. Then you click the same keys! The numbers 1 to 8 work too.'; }
    }
    WL.GAMES.tunes = {
        name: 'Copycat', icon: 'note', col: '#8f9cf5', at: 'school', kind: 'tap', quick: 1, tidy: [[13.4, -11, 6], [16, -10, 6], [23, -9, 7], [31, -11, 6]], music: null, low: 1, Of: Tunes, blurb: 'There’s a piano behind the Academy big enough to jump on. Mallow plays a tune with both feet, and you play it back.', show: s => s ? `${s} wrong note${s === 1 ? '' : 's'}` : 'Not one wrong note'
    };
})();
