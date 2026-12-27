/* The dress rehearsal. Mallow explains things, and the whole garden waits politely until Mallow has finished. */
(function () {
    'use strict';
    const WL = window.WL, UI = WL.UI, {h} = UI, {TAU, SPR, clamp, lerp} = WL, FX = WL.FX, sin = Math.sin, cos = Math.cos, rnd = WL.rnd, snd = (k, o) => WL.Snd.play(k, o);
    /* pays: star candy, the first time. sweets: how much of that is lying about in the garden. long: seconds, and nobody's to be kept much longer than that */
    const L = WL.LESSON = {pays: 100, sweets: 20, long: 120, new: () => !WL.S.told.lesson};

    /* What gets said. Keys, thumbs and controllers are each told their own way. do: the garden waits for you to have a go. Anything else waits until you've read it */
    const SAY = {
        walk: {do: 'walk', mood: 'happy', name: 'First, walking', keys: 'WASD or the arrow keys. Or hold the mouse button down. Go on, try!', touch: 'Put your thumb anywhere and drag. Go on, try!', pad: 'Push the left stick. Go on, try!'},
        fuss: {mood: 'alert', name: 'That’s a Fuss', say: 'It isn’t bad, only cross. Your card does the magic by herself. You just stand near it.', go: 'Right!'},
        drops: {mood: 'wow', name: 'It left you a wishdrop', say: 'Walk over those. Fill the bar along the top and you learn new magic.', go: 'Got it'},
        twirl: {do: 'twirl', mood: 'worry', name: 'Surrounded!', keys: 'Press SPACE to twirl straight through them. Nothing can touch you mid-twirl.', touch: 'Tap the pink button to twirl straight through them. Nothing can touch you mid-twirl.', pad: 'Press A to twirl straight through them. Nothing can touch you mid-twirl.'},
        hearts: {mood: 'worry', name: 'Sorry! That was me', say: 'Bumps cost hearts. When they’re gone, it’s home for tea. A heart cookie puts some back.', go: 'I forgive you'},
        wish: {do: 'wish', mood: 'wow', name: 'That’s a LOT of them', keys: 'Soothing fills your star. It’s full! Press E and make a Grand Wish.', touch: 'Soothing fills your star. It’s full! Tap it and make a Grand Wish.', pad: 'Soothing fills your star. It’s full! Press X and make a Grand Wish.'},
        card: {mood: 'smug', name: 'Now, pretend I’m a card', say: 'The real ones turn up upset. Grr! Keep off the pink, stay close, and empty my bar.', go: 'Grr!'}
    }, ORDER = ['walk', 'fuss', 'drops', 'pick', 'twirl', 'hearts', 'wish', 'card'];
    L.tip = 'A new card, a stronger card, or something handy to carry. There isn’t a wrong one.';

    /* which bits of the display turn up together. None of them is there until somebody's said what it's for */
    const PART = {bar: e => [e.xp.parentNode, e.lv], cards: e => [e.cards.parentNode], life: e => [e.face.parentNode], twirl: e => [e.tw], star: e => [e.ws], candy: e => [e.candy]};
    /* what to press, drawn */
    const how = (k, d) => { const cap = (t, c) => h('kbd' + (c || ''), t); if (d === 'keys') return h('div.lsn-how' + (k === 'walk' ? '.k-wasd' : ''), k === 'walk' ? ['W', 'A', 'S', 'D'].map(t => cap(t)) : k === 'twirl' ? cap('Space', '.k-long') : cap('E')); if (k === 'walk') return h('div.lsn-how.k-drag' + (d === 'pad' ? '.k-stick' : ''), h('i')); return d === 'pad' ? h('div.lsn-how', cap(k === 'twirl' ? 'A' : 'X', '.k-round')) : null; /* on the glass the light's already on the very thing */ };

    /* what there is to choose from at the first level-up, so the pictures can be ready. One of each kind of thing */
    const HANDY = ['slippers', 'locket', 'basket']; L.thumbs = () => [{type: 'card', id: 'blossom'}, ...WL.ELEMENTS.filter(e => WL.S.cards[e]).map(id => ({type: 'card', id})), ...HANDY.map(id => ({type: 'trinket', id}))];

    /* ================================================================ Mallow, in a costume, being ever so fierce */
    class Pretend {
        constructor(run, at) {
            Object.assign(this, {run, c: {name: 'The Mallow (pretend)', col: '#c9a6ff', pale: '#f3e8ff', deep: '#7f55cf', icon: 'paw'}, t: 0, on: false, rest: 0.5, throws: 0, toast: [], most: 14, done: false}); const f = this.f = run.spawn('grump', at[0], at[1], {set: {}});
            Object.assign(f, {k: {h: 1.8, fly: 0, mass: 999, gait: 'boss', pop: ['#c9a6ff', '#fff'], id: 'boss'}, id: 'boss', boss: this, r: 0.72, hp: 150, max: 150, s: 1, xp: 0, guard: 0, fade: 0, speed: 0}); run.boss = this; run.need('toast', 14);
        }
        /* nobody's allowed to win too quickly. It took ages to make */ brace(d) { const m = this.f.max; this.pool = Math.min(m * 0.06, (this.pool === undefined ? m * 0.06 : this.pool) + (this.t - (this.at || 0)) * m / 15); this.at = this.t; const v = this.on ? Math.min(d, this.pool) : 0; this.pool -= v; return v; }
        tick(dt) {
            const run = this.run, f = this.f, me = run.me, m = run.place.spots.middle; if (f.hit > 0) f.hit -= dt; if (this.sealing || !this.on) return; this.t += dt; /* keeps to the middle of the lawn. Nobody can see you being fierce behind a tea towel */ const now = Math.atan2(f.x - me.x, f.z - me.z), a = Math.hypot(m[0] - me.x, m[1] - me.z) > 2.4 ? WL.dampAngle(now, Math.atan2(m[0] - me.x, m[1] - me.z) + 0.8 * sin(this.t * 0.9), 1.6, dt) : now + 0.5 * dt, R = 3.7, gx = me.x + sin(a) * R, gz = me.z + cos(a) * R, dx = gx - f.x, dz = gz - f.z, d = Math.hypot(dx, dz), v = Math.min(d * 1.8, 2.7); if (d > 0.05) { f.x += dx / d * v * dt; f.z += dz / d * v * dt; } run.place.bump(f, 0.8);
            /* gets tired, too. It's hot in there */ f.hp -= f.max * dt / (this.most * (Math.hypot(f.x - me.x, f.z - me.z) < 5 ? 1.7 : 2.6)); if (this.t > this.most) f.hp -= f.max * dt; if (f.hp <= 0) return this.beaten();
            this.rest -= dt; if (this.rest < 0) { this.rest = 2.1; const n = Math.min(3, ++this.throws), a0 = rnd(TAU); for (let i = 0; i < n; i++) { const q = i ? 2.7 : 0, x = clamp(me.x + me.vx * 0.25 + cos(a0 + i * 2.4) * q, -12, 12), z = clamp(me.z + me.vz * 0.25 + sin(a0 + i * 2.4) * q, -12, 12), T = 1.25 + i * 0.12; this.toast.push({x, z, t: 0, T, a: rnd(TAU)}); run.zone(x, z, 1.25, T, 14, {boss: true, fire: z2 => { FX.puff(z2.x, 0.2, z2.z, 5, ['#fff3d8', '#e9b877'], 0.36); FX.burst(z2.x, 0.3, z2.z, 9, {spr: ['spark', 'star'], cols: ['#f0c27a', '#fff0c4'], size: 0.22, speed: 3.6}); snd('thwack'); }}); } run.pet.do('point', 0.5); snd('lob'); }
        }
        draw(dt) {
            const f = this.f, run = this.run, H = run.need('toast', 14); this.toast = this.toast.filter(q => { q.t += dt; const u = clamp(q.t / q.T, 0, 1), k = clamp((q.T + 0.9 - q.t) * 5, 0, 1); if (k <= 0) return false; const y = lerp(9, 0.1, u * u * u) + (u < 1 ? 0 : 0.5 * Math.max(0, sin((q.t - q.T) * 9)) * Math.exp(-(q.t - q.T) * 6)); WL.Foes.put(H, q.x, y, q.z, q.a + (1 - u) * 5, 1.5 * k, 1, 0, (1 - u) * 7, 1, 1, 1, 0, 0, 0, 0, 0); FX.shadow(q.x, 0, q.z, 0.75 * u * k, 0.32); return true; });
            if (this.sealing) return; FX.shadow(f.x, 0, f.z, 0.9, 0.34); FX.circle(f.x, f.z, 1.5 + 0.07 * sin(this.t * 3), run.real * 0.4, 2, WL.rgb(this.c.col), 0.8); FX.glow(f.x, f.z, 2.3, WL.rgb(this.c.col), 0.2);
        }
        beaten() { if (this.sealing) return; const run = this.run, f = this.f; this.sealing = this.done = true; f.hp = 0.01; f.gone = false; f.hidden = true; run.zones.length = run.shots.length = 0; run.slow(0.35, 0.5); run.bump(0.25); snd('dazed'); run.pet.do('spin', 1.1); FX.ring(f.x, f.z, 0.4, 6, 0.9, this.c.col, {tile: 3, spin: 1.2}); FX.burst(f.x, 1.3, f.z, 44, {spr: ['star', 'heart', 'paw', 'confetti'], cols: [this.c.col, '#fff', '#ffe08a', '#ffb6d4'], size: 0.42, speed: 7, life: 1.4}); }
        leave() { this.f.gone = true; this.run.boss = null; }
    }

    /* ================================================================ the teacher */
    class Lesson {
        constructor(run) {
            Object.assign(this, {run, clock: 0, dt: 0, in: 0, here: false, held: null, ok: false, at: null, goal: null, mark: null, lead: null, sweet: 0, hush: false, over: false, script: this.go()}); run.diff = WL.DIFFS.cosy; /* whatever it says on the page. It's only practice */
            /* the costume's hanging up behind the shed, ready */ const o = run.pet.o; this.actor = new WL.Pet({evo: o.evo, wear: 'placard', pal: o.pal}); this.actor.scale = 1.45; this.actor.things.forEach(t => { t.on = false; }); run.scene.things.push(...this.actor.things);
            this.dev = WL.on('device', () => { if (this.held) this.card(); }); this.enter = e => { if (e.code === 'Enter' && this.held && !this.held.C.do && !UI.any() && !e.repeat) { this.ok = true; e.preventDefault(); } }; addEventListener('keydown', this.enter);
        }
        dispose() { WL.off('device', this.dev); removeEventListener('keydown', this.enter); const r = this.run; (r.pet === this.actor ? this.first : this.actor).free(); }

        /* ------------------------------------------------------------ the page: a bit that lights up, a card, and what to do next */
        join(hud, box) { this.hud = hud; box.classList.add('lesson'); UI.add(box, this.box = h('div.lsn', this.ring = h('i.lsn-ring'), this.net = h('div.lsn-net', {onclick: () => { this.ok = true; }}), this.slot = h('div.lsn-slot')), this.pill = h('div.lsn-goal', {hidden: true})); }
        show(...l) { l.forEach(k => PART[k](this.hud.e).forEach(e => { if (e.classList.contains('on')) return; e.classList.add('on', 'fresh'); setTimeout(() => e.classList.remove('fresh'), 520); })); }
        /* dealt again if somebody picks up a controller halfway through */
        card() {
            const {k, C} = this.held, d = WL.Input.device, at = ORDER.indexOf(k); this.slot.textContent = ''; const go = C.do ? null : UI.btn(C.go, () => { this.ok = true; }, {key: d === 'keys' ? 'Space' : null});
            UI.add(this.slot, h('div.lsn-card', {role: 'status', onclick: () => { this.ok = true; }}, h('img', {src: UI.faces.pet[C.mood] || UI.faces.pet.happy || '', alt: 'Mallow'}), h('div.lsn-say', h('b', C.name), h('p', C.say || C[d])), (q => q && h('div.lsn-do', q))(C.do ? how(C.do, d) : go), h('div.lsn-dots', {'aria-label': `${at + 1} of ${ORDER.length}`}, ORDER.map((q, i) => h('i' + (i < at ? '.on' : i === at ? '.now' : ''))))));
            if (go && d === 'keys') go.focus({preventScroll: true, focusVisible: false});
        }
        /* what to do now. n of: how it's going */
        want(text, n, of) { const p = this.pill; p.hidden = !text; if (!text) { p.dataset.t = ''; return; } const t = text + n; if (p.dataset.t === t) return; const again = p.dataset.w === text; p.dataset.t = t; p.dataset.w = text; p.textContent = ''; UI.add(p, h('span', text), of ? h('b.num', `${n}/${of}`) : null); if (!again) { p.classList.remove('new'); void p.offsetWidth; p.classList.add('new'); } }

        /* ------------------------------------------------------------ once a frame, whatever else is going on */
        tick(dt, cam) {
            const r = this.run; if (!r.done && (r.state === 'pick' || r.state === 'play' && !UI.any())) this.clock += dt; if (!this.here) this.arrive(dt); const H = this.held, on = !!H && !UI.any(); this.pill.classList.toggle('shy', r.state !== 'play'); this.box.classList.toggle('on', on); this.box.classList.toggle('tell', on && !H.C.do); if (!on) return;
            /* the light goes round whatever's being talked about, wherever that is on this screen */
            const a = this.at, s = this.ring.style, W = innerWidth, V = innerHeight; let q = null; if (typeof a === 'string') { const l = PART[a](this.hud.e).map(e => e.getBoundingClientRect()), pad = a === 'bar' ? 3 : 9; q = [Math.min(...l.map(b => b.left)) - pad, Math.min(...l.map(b => b.top)) - pad, Math.max(...l.map(b => b.right)) + pad, Math.max(...l.map(b => b.bottom)) + pad]; } else if (a) { const p = a(), c = WL.R.project(cam, [p[0], p[1], p[2]]), e = WL.R.project(cam, [p[0], p[1] + p[3], p[2]]), R = Math.max(40, Math.abs(e[1] - c[1]) * V * 1.45), x = c[0] * W, y = (1 - c[1]) * V; q = [x - R, y - R, x + R, y + R]; }
            this.ring.className = 'lsn-ring' + (!q ? ' all' : a === 'bar' || a === 'life' ? '' : ' ball'); if (!q) q = [W / 2, V / 2, W / 2, V / 2]; else if (a === 'bar') q = [4, 3, W - 4, q[3]]; s.left = q[0].toFixed(0) + 'px'; s.top = q[1].toFixed(0) + 'px'; s.width = (q[2] - q[0]).toFixed(0) + 'px'; s.height = (q[3] - q[1]).toFixed(0) + 'px';
        }
        /* out of the back door, and a look at the window while we're here */
        arrive(dt) {
            const r = this.run; this.in += dt; const back = Math.max(1, 0.95 / (WL.R.w / WL.R.h)), k = clamp(1 - (this.in - 1.35) / 1.35, 0, 1); if (k <= 0) { r.cine = null; r.scene.sky = null; r.wideLook = false; this.here = true; return; } r.scene.sky = r.skyArt; r.wideLook = true; r.cine = {k, eye: [0.3 + 2.5 * back, 2.5 - 1.15 * Math.min(back, 1.6), -11 + 8.4 * back], at: [0.3, 2.5, -11], fov: 0.95, near: 0.3};
        }
        /* before the garden moves. False: everybody hold still */
        step(dt, i) {
            this.dt = dt; if (this.over) return true; const H = this.held, moving = Math.hypot(i.x, i.z) > 0.3; if (H) { H.t += dt; const d = H.C.do; if (!(d === 'walk' ? moving && H.t > 0.3 : d === 'twirl' ? i.twirl : d === 'wish' ? i.wish : H.t > 0.4 && (this.ok || i.twirl || i.wish))) { this.ok = false; return false; } if (!d) { i.twirl = i.wish = false; snd('click'); } this.held = this.at = null; this.ok = false; this.aim(); const c = this.slot.firstChild; if (c) { c.classList.add('bye'); setTimeout(() => c.remove(), 190); } return true; }
            if (!this.here) { if (moving || i.twirl) this.in += dt * 2; i.x = i.z = 0; i.twirl = i.wish = false; } if (!this.grown && this.run.me.level > 1) { this.grown = true; this.run.me.need = 70; } /* once is enough for one afternoon */ this.script.next(); return !this.held;
        }
        /* everybody who's soothed during the Grand Wish was carrying a sweet */
        soothed(f) { if (this.sweet > 0) { this.sweet--; this.run.candy(1, f.x, f.z); } }
        /* one new card, one she knows already, and one thing for the satchel */
        offers() { const S = WL.S, r = this.run, els = WL.ELEMENTS.filter(e => S.cards[e]), e = els.includes(S.element) ? S.element : WL.pick(els); return [{type: 'card', id: e, lv: 1, g: 1}, {type: 'card', id: 'blossom', lv: 2, g: 0}, {type: 'trinket', id: WL.pick(HANDY), lv: 1, g: 2}].map(o => { const g = o.g; r.appraise(o); o.g = g; return o; }); }

        /* ------------------------------------------------------------ stage management */
        *wait(s) { while (s > 0) { s -= this.dt; yield; } }
        *until(f, most) { let t = 0; while (!f()) { t += this.dt; if (most && t > most) return false; yield; } return true; }
        *tell(k, at) { this.held = {k, C: SAY[k], t: 0}; this.at = at; this.ok = false; if (this.hud.quiet > 0) this.hud.quiet = 0.01; this.card(); this.aim(); snd('page'); snd('chat', {n: 3}); this.run.pet.do(SAY[k].do ? 'point' : 'nod', 0.8); while (this.held) yield; }
        /* half of what's on screen, in steps: narrow on a phone held upright, wide on nearly everything else */
        get half() { const asp = WL.R.w / WL.R.h || 1.7, v = 5.4 * (this.run.cam.k || 1) * (asp < 1 ? 1 / Math.pow(asp, 0.62) : 1); return [v * asp * 0.8, v * 1.32 * 0.8]; }
        ok2(x, z) { return Math.abs(x) < 11.8 && Math.abs(z) < 11.8 && this.run.place.free(x, z, 0.6); }
        /* a clear bit of lawn about d steps off, on the screen, and not underneath what's being said */
        spot(d) { const me = this.run.me, m = this.run.place.spots.middle, W = this.half, a0 = Math.atan2(m[0] - me.x, m[1] - me.z); let best = null, most = 0; for (let i = 0; i < 40; i++) { const a = a0 + (i % 2 ? 1 : -1) * i * 0.16, x = me.x + clamp(sin(a) * d, -W[0], W[0]), z = me.z + clamp(cos(a) * d, -W[1], W[1]), q = Math.hypot(x - me.x, z - me.z); if (z > me.z + 1.4 || !this.ok2(x, z)) continue; if (q > d * 0.9) return [x, z]; if (q > most) { most = q; best = [x, z]; } } return best || [clamp(me.x, -9, 9), clamp(me.z - d, -9, 9)]; }
        stage() { const me = this.run.me, s = me.x > this.run.place.spots.middle[0] ? -1 : 1, l = this.half[0] > 5 ? [[4.3 * s, 0.3], [4.1 * s, -1.4], [4.1 * s, 1.2], [-4.3 * s, 0], [-4.1 * s, -1.4]] : [[1.9, -2.9], [-1.9, -2.9], [0, -3.6], [2.4, 0.5], [-2.4, 0.5]], q = l.find(p => this.ok2(me.x + p[0], me.z + p[1])); return q ? [me.x + q[0], me.z + q[1]] : this.spot(4.4); }
        pop(kind, x, z, set) { const f = this.run.spawn(kind, x, z, {set: Object.assign({st: 0}, set)}); FX.puff(x, 0.3, z, 4, ['#ffffff', '#dff5c8'], 0.46); snd('popup'); return f; }
        /* all the way round, or as near as the shed will let them */
        circle(n, k, kinds) { const me = this.run.me, W = this.half, out = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, rx = Math.min(k, W[0]), rz = Math.min(k, W[1]); for (let q = 1; q > 0.5; q -= 0.12) { const x = me.x + cos(a) * rx * q, z = me.z + sin(a) * rz * q; if (!this.ok2(x, z)) continue; out.push(this.pop(kinds[i % kinds.length], x, z, {xp: 1})); break; } } return out; }
        near() { const me = this.run.me; return this.run.foes.reduce((a, f) => f.gone ? a : Math.min(a, Math.hypot(f.x - me.x, f.z - me.z)), 99); }
        *clear() { for (const f of this.run.foes.slice()) if (!f.gone && !f.boss) { this.run.soothe(f, 'mallow'); yield; } }
        look(f) { this.eye = f || null; const r = this.run; r.zoomTo = f ? 0.88 : 1; this.aim(); }
        aim() { const r = this.run, me = r.me, f = this.eye, up = this.held ? (this.half[0] > 5 ? 0.9 : f ? 1.5 : 2.3) : 0.5; r.focus = f || this.held ? [f ? (me.x + f.x) / 2 : me.x, 0.3, (f ? (me.z + f.z) / 2 : me.z) + up] : null; }
        /* Mallow wasn't looking where Mallow was going */
        oof() { const r = this.run, me = r.me; me.hp = me.max * 0.62; me.hurtT = 0.4; me.act = 'ouch'; me.actT = me.actL = 0.34; r.mood('ouch', 1); r.bump(0.24); r.flash = 0.35; r.pet.do('shake', 0.6); snd('bonk'); snd('ouch'); FX.burst(me.x, me.y + 1.2, me.z, 12, {spr: ['star', 'heart'], cols: ['#ff7f9f', '#fff', '#ffe08a'], size: 0.28}); WL.emit('hurt', 1); }
        swap() { const r = this.run, a = this.actor, o = this.first = r.pet; o.things.forEach(t => { t.on = false; }); a.things.forEach(t => { t.on = true; }); a.pos = o.pos.slice(); a.yaw = o.yaw; a.settle(); r.pet = a; }

        /* ------------------------------------------------------------ and here's how it goes. A minute and a half, or so. Everything has a longest it can take, in case somebody's gone to look at the duck,
         * and anybody who's reading at their own pace is let off a bit further on, so it's never more than a couple of minutes. The last page has all of it anyway */
        *go() { yield* this.until(() => this.here); yield* this.walking(); yield* this.meeting(); yield* this.gathering(); yield* this.twirling(); if (this.clock < 70) yield* this.accident(); yield* this.wishing(); yield* this.pretending(this.clock < 98); this.over = true; this.run.finish(true); }
        *walking() {
            const me = this.run.me, P = this.run.place.spots.prints, say = 'Follow my paw prints'; yield* this.tell('walk');
            for (let i = 0; i < P.length; i++) { const [x, z] = P[i]; this.mark = P[i]; this.goal = () => [x, z, 'paw', '#e8568c']; this.want(say, i, P.length); yield* this.until(() => Math.hypot(me.x - x, me.z - z) < 1.35, 8); FX.ring(x, z, 0.4, 2.6, 0.6, '#ffd98a', {tile: 3, spin: 1.4}); FX.burst(x, 0.7, z, 14, {spr: ['paw', 'star', 'heart'], cols: ['#ff9fc4', '#ffe08a', '#fff'], size: 0.32, up: 1.5}); snd('stone', {n: 1 + i * 3}); }
            this.mark = this.goal = null; this.want(say, P.length, P.length); snd('candy'); yield* this.wait(0.35);
        }
        /* somebody cross */
        *meeting() {
            const r = this.run, s = this.spot(5), f = this.pop('grump', s[0], s[1], {xp: 2}); f.hp = f.max = 4; f.speed *= 0.7; f.root = 9; this.hush = true; this.want(null); this.look(f); this.show('cards'); yield* this.wait(0.7); yield* this.tell('fuss', () => [f.x, 0.45, f.z, 0.85]);
            this.look(null); this.hush = false; f.root = 0; this.goal = () => f.gone ? null : [f.x, f.z, 'puff', '#e8568c']; this.want('Stand near the Fuss'); if (!(yield* this.until(() => f.gone, 8))) r.soothe(f, 'mallow'); this.goal = null; this.want(null);
        }
        /* and what it left behind. A few more turn up, and then it's time to choose something, which has a page of its own */
        *gathering() {
            const r = this.run, me = r.me; this.show('bar'); yield* this.wait(0.3); yield* this.tell('drops', 'bar'); this.want('Fill the bar'); let t = 0, next = 0, sent = 0;
            while (me.level < 2) { t += this.dt; if (sent < 6 && t > next && r.foes.length < 4) { next = t + 0.45; sent++; const q = this.spot(rnd(4, 6)); this.pop('grump', q[0] + rnd(-0.8, 0.8), q[1] + rnd(-0.8, 0.8), {xp: 1}).hp = 5; } if (t > 5) r.drops.forEach(d => { d.go = Math.max(d.go, 0.05); }); if (t > 11) r.gain(0.15); yield; }
            yield* this.until(() => r.tally.picks > 0); this.want(null); yield* this.clear(); yield* this.wait(0.8);
        }
        *twirling() {
            const r = this.run; this.hush = true; this.circle(13, 5.2, ['grump']).forEach(q => { q.speed *= 0.85; }); snd('swarm'); this.show('twirl'); yield* this.wait(0.6); yield* this.until(() => this.near() < 3, 1.2); r.me.twirlCd = 0; yield* this.tell('twirl', 'twirl');
            this.hush = false; this.want('Soothe the rest'); yield* this.until(() => r.foes.length < 2, 4.6); yield* this.clear(); this.want(null);
        }
        *accident() {
            const r = this.run, me = r.me, side = me.x > 0 ? -1 : 1; this.show('life'); this.lead = [me.x + 2.6 * side, me.z - 0.5, 1.6, 8]; yield* this.wait(0.55); let t = 0; while (t < 0.6 && Math.hypot(r.petAt.x - me.x, r.petAt.z - me.z) > 0.5) { t += this.dt; this.lead = [me.x, me.z, 1.15, 15]; yield; } this.lead = null; this.oof(); yield* this.wait(0.3); yield* this.tell('hearts', 'life');
            const s = this.spot(3.4), q = r.item('heart', s[0], s[1]); this.goal = () => q.gone ? null : [q.x, q.z, 'heart', '#f0447f']; this.want('Eat the heart cookie'); if (!(yield* this.until(() => q.gone, 6))) while (!q.gone) { q.x = lerp(q.x, me.x, 0.15); q.z = lerp(q.z, me.z, 0.15); yield; } this.goal = null; this.want(null); yield* this.wait(0.3);
        }
        /* far too many people */
        *wishing() {
            const r = this.run, me = r.me; this.hush = true; this.circle(30, 8.6, ['grump', 'inkling', 'grump']).forEach(q => { q.speed *= 0.9; }); snd('swarm'); this.show('life', 'star'); for (let u = 0; u < 1; u += this.dt / 1.25) { me.wish = u; yield; } me.wish = 1; snd('ready'); yield* this.tell('wish', 'star');
            this.hush = false; this.sweet = L.sweets; yield* this.until(() => !r.foes.length, 1.9); yield* this.clear(); while (this.sweet > 0) this.soothed(me); this.show('candy'); yield* this.wait(0.3); r.pull(); this.hud.talk('Star candy! It’s for spending at home. Some of it’s for spending on me.', 'joy', 4.2); yield* this.until(() => r.tally.candy >= L.sweets, this.clock < 98 ? 2.6 : 1);
        }
        /* and now, the main event. full: there's time to be fierce, and not only to dress up */
        *pretending(full) {
            const r = this.run, me = r.me, s = this.stage(); this.lead = [s[0], s[1], 1.5, 6, 0]; yield* this.wait(0.65); FX.puff(s[0], 1.3, s[1], 12, ['#ffffff', '#ecdcff'], 0.8); FX.burst(s[0], 1.3, s[1], 18, {spr: ['star', 'paw'], cols: ['#ffe08a', '#c9a6ff', '#fff'], size: 0.3}); snd('fortpop'); this.swap(); if (!full) { yield* this.wait(0.9); this.lead = null; return; }
            const b = new Pretend(r, [r.petAt.x, r.petAt.z]), f = b.f; this.look(f); yield* this.wait(0.8); yield* this.tell('card', () => [f.x, 1.35, f.z, 1.45]); this.look(null); WL.Snd.music('sulk', {wait: 0.1}); b.most = clamp(L.long - 11 - this.clock, 4.5, 14); b.on = true; me.safe = 0.6;
            while (!b.done) { this.lead = [f.x, f.z, 1.25, 11, 0.3 * WL.turn(0, Math.atan2(me.x - f.x, me.z - f.z))]; r.pet.scale = WL.damp(r.pet.scale, 2.5, 5, this.dt); yield; }
            WL.Snd.music(null); this.hud.talk('All right, all right! I’m calm! I’m the calmest I’ve ever been!', 'joy', 3); this.lead = [f.x, f.z, 1.1, 5, 0]; for (let u = 0; u < 1.8; u += this.dt) { r.pet.scale = WL.damp(r.pet.scale, 1.45, 4, this.dt); yield; } r.pet.scale = 1.45; this.lead = null; b.leave();
        }

        /* ------------------------------------------------------------ paw prints to follow */
        draw(dt) { if (!this.mark) return; const [x, z] = this.mark, T = this.run.real; FX.circle(x, z, 1.1 + 0.05 * sin(T * 4), T * 0.6, 3, [1, 0.78, 0.4], 0.9); FX.glow(x, z, 2, [1, 0.72, 0.5], 0.5); FX.sprite(SPR.ray, x, 1.7, z, 1.7, 0, [1, 0.9, 0.65], 0.4, 1); FX.sprite(SPR.paw, x, 1.15 + 0.14 * sin(T * 3.2), z, 0.62, 0.14 * sin(T * 2.2), [1, 0.46, 0.7], 1, 0); if (Math.random() < dt * 9) FX.p(SPR.twinkle, x + rnd(-0.9, 0.9), 0.1, z + rnd(-0.9, 0.9), 0, rnd(0.6, 1.6), 0, 1, 0.05, 0.28, [1, 0.85, 0.6], 1, 0.8, {ease: 3}); }

        /* Enough of that. It'll keep */
        async skip() {
            const r = this.run, S = WL.S; if (UI.any() || r.state !== 'play' || r.done) return; r.was = 'play'; r.state = 'pause'; if (!await UI.ask('Skip the rest?', L.new() ? `It’s here whenever you want it, and so are the ${L.pays} star candy.` : 'It’s here whenever you want it.', [{label: 'Carry on', v: 0}, {label: 'Skip it', v: 1}])) { r.state = 'play'; return; } this.leave();
        }
        leave() { const r = this.run; WL.S.told.nolesson = 1; WL.keep(); this.over = r.done = true; r.state = 'over'; WL.emit('home'); }
        /* what it was worth, and only the once */
        static pay() { const S = WL.S, n = L.new() ? L.pays : 0; S.told.lesson = 1; S.candy += n; S.candyAll += n; const got = WL.Screens.stickers(true); WL.keep(); return {candy: n, got}; }
    }
    WL.Lesson = Lesson; L.Pretend = Pretend;
})();
