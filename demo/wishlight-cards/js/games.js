/* The playground: small games, for when nobody's cross. This is the part they all share: somewhere to stand, something to see it through, what's written on the glass, and who gets a sweet at the end.
 * The games themselves live next door, one to a file. Each fills in WL.GAMES[id]:
 * {name, icon, col, at: whereabouts, places: 1 if it can be played anywhere calm, kind: tap | walk | hold | press | slide, blurb, bonus: anything extra it pays, how: {keys, touch, pad},
 * low: 1 if a small score's a good one, show: score => words, free: 1 if Miri's hands are full and the wand's staying home, wear: what Mallow's got on, tidy: [[x, z, how far]] where there mustn't be a tree, taps: 1 if it's a walk with things to poke at on the way,
 * v: goes up when the rules change so much that nobody could beat their old best, Of: the class} */
(function () {
    'use strict';
    const WL = window.WL, UI = WL.UI, {h} = UI, {V, M, Q, TAU, SPR, clamp, lerp} = WL, FX = WL.FX, sin = Math.sin, cos = Math.cos, rnd = WL.rnd, snd = (k, o) => WL.Snd.play(k, o), box = document.getElementById('hud');
    WL.GAMES = {}; WL.GAME_IDS = ['seek', 'eggs', 'ducks', 'tunes', 'sheep', 'yawn', 'lollies', 'snowmen'];
    const P = WL.PLAY = {
        pays: 10, /* star candy, for finishing. Nobody ever loses, so it's only a matter of when */
        /* the garden's always calm. Everywhere else has to be calmed first */ calm: at => at === 'garden' || !!(WL.S.best[at] && WL.S.best[at].won),
        /* a place's name, halfway through a sentence */ where: at => WL.STAGES[at].name.replace(/^The /, 'the ').replace(/^(Moonlit|Cloud)/, 'the $1'),
        open: id => P.calm(WL.GAMES[id].at), had: id => (WL.S.games[id] || {}).n || 0, best: (id, at) => { const q = WL.S.games[id], G = WL.GAMES[id]; return q && q.best && (q.v || 0) === (G.v || 0) ? q.best[at || G.at] : undefined; },
        /* what it was worth. Returns what to say about it */
        pay(game, o) {
            const S = WL.S, id = game.id, G = game.G, q = S.games[id] = Object.assign({n: 0, best: {}}, S.games[id]), was = P.best(id, game.at), first = was === undefined, top = o.score !== undefined && (first || (G.low ? o.score < was : o.score > was)), n = o.candy === undefined ? P.pays : o.candy;
            if (G.v && q.v !== G.v) { q.best = {}; q.v = G.v; } q.n++; if (top) q.best[game.at] = o.score; S.candy += n; S.candyAll += n; S.pet.love += 0.5; const got = WL.Screens.stickers(true); WL.keep(); return {candy: n, got, top: top && !first, was: first ? undefined : was, first};
        }
    };

    /* ================================================================ on the glass: what you're after, how it's going, and whoever's talking */
    class Glass {
        constructor(game) {
            this.game = game; this.quiet = 0; this.pointers = []; this.says = []; this.key = ''; box.textContent = ''; box.hidden = false; box.className = 'game g-' + game.id;
            UI.add(box, this.goal = h('div.ggoal', {hidden: true, role: 'status'}), h('div.right', h('button.round', {'aria-label': 'Pause', onclick: () => game.pause()}, 'II')), game.G.twirl ? h('div.low', this.tw = h('div.tw', this.kbd = h('kbd', 'Space'))) : null, this.ring = h('i.gring', {hidden: true}), game.G.kind === 'tap' ? [-1, 1].map(d => UI.arr(d, d < 0 ? 'Look left' : 'Look right', () => { const q = game.pan; if (q) { q.tx = clamp(q.tx + d * Math.min(q.X * 1.01, q.hw * 1.25), -q.X, q.X); snd('page'); } }, '.gpan.' + (d < 0 ? 'gl' : 'gr'))) : null, this.pt = h('div.pts')); if (this.tw) this.tw.addEventListener('pointerdown', e => { WL.Input.press('twirl'); e.preventDefault(); }); this.keys();
        }
        keys() { if (this.kbd) this.kbd.textContent = WL.Input.device === 'pad' ? 'A' : 'Space'; }
        /* n of these, and mid of them on their way. A dozen or fewer get a little picture each, and the last one jumps, so nobody has to be able to read. c: seconds left */
        want(text, n, of, o) {
            o = o || {}; const g = this.goal, key = [text, n, of, o.icon, o.say, o.mid].join('|'); if (key === this.key) return; const was = this.key; this.key = key; g.hidden = !text && !of; if (g.hidden) return; const again = was && was.split('|')[0] === String(text); g.textContent = '';
            UI.add(g, this.dial = o.clock ? h('b.gclock.num') : null, text ? h('span', text) : null, of ? of <= 12 && o.icon ? h('span.gpips', {'aria-label': `${n} of ${of}`}, Array.from({length: of}, (_, i) => h('i' + (i < n ? '.on' : i < n + (o.mid || 0) ? '.mid' : '') + (i === n - 1 && again && n !== +was.split('|')[1] ? '.pop' : ''), {style: {backgroundImage: UI.icon(o.icon, i < n + (o.mid || 0) ? (Array.isArray(o.col) ? o.col[i % o.col.length] : o.col) : '#c9a9c4')}}))) : h('b.num', `${n}/${of}`) : o.say !== undefined ? h('b.num', o.say) : null); if (!again) { g.classList.remove('new'); void g.offsetWidth; g.classList.add('new'); }
        }
        clock(s, of) { const c = this.dial; if (!c) return; const v = Math.ceil(s); c.style.setProperty('--k', clamp(s / of, 0, 1)); if (c.dataset.v !== String(v)) { c.dataset.v = v; c.textContent = v; c.classList.toggle('last', v <= 10); if (v <= 5 && v > 0) snd('tick', {n: 1}); } }
        /* a scrap of paper over something out there. p: where, or a function that knows */
        say(p, text, s, cls) { const el = h('div.gsay2' + (cls ? '.' + cls : ''), h('div', text)); UI.add(this.pt, el); const q = {p, el, t: s || 1.8}; this.says.push(q); return q; }
        hush() { this.says.forEach(q => q.el.remove()); this.says.length = 0; }
        /* petals at the edge, pointing at things. want: [[x, z, icon, colour, height]] */
        arrows(cam, want) {
            const W = innerWidth, H = innerHeight; let n = 0; (want || []).forEach(q => {
                const p = WL.R.project(cam, [q[0], q[4] === undefined ? 0.8 : q[4], q[1]]); let x = p[0] * W, y = (1 - p[1]) * H; if (p[2] > 0 && x > 30 && x < W - 30 && y > 70 && y < H - 30) return; const cx = W / 2, cy = H / 2 + 14; let dx = x - cx, dy = y - cy; if (p[2] <= 0) { dx = -dx; dy = -dy; } const k = Math.min((W / 2 - 42) / Math.abs(dx || 1), (H / 2 - 92) / Math.abs(dy || 1)); x = cx + dx * k; y = cy + dy * k; if (this.tw && WL.Input.device === 'touch' && x > W - 150 && y > H - 150) y = H - 160;
                let el = this.pointers[n]; if (!el) { el = h('div.point', h('i')); this.pointers.push(el); UI.add(this.pt, el); } el.hidden = false; el.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`; el.style.setProperty('--a', (Math.atan2(dy, dx) * 57.3 + 90).toFixed(0) + 'deg'); const key = q[2] + q[3]; if (el.dataset.k !== key) { el.dataset.k = key; el.firstChild.style.backgroundImage = UI.icon(q[2], q[3]); } n++;
            }); for (; n < this.pointers.length; n++) this.pointers[n].hidden = true;
        }
        /* a light round something: x, y, how big, in pixels */
        light(x, y, r, soft) { const e = this.ring; e.hidden = x === undefined; if (e.hidden) return; e.classList.toggle('soft', !!soft); /* translate, not transform. It turns as well, and a transform would be turned along with it, all the way off the screen */ e.style.translate = `calc(${x.toFixed(0)}px - 50%) calc(${y.toFixed(0)}px - 50%)`; e.style.width = e.style.height = (r * 2).toFixed(0) + 'px'; }
        tick(dt, cam) {
            const q9 = this.game.pan; if (q9 && this.game.G.kind === 'tap') { const on = this.game.state === 'play' && q9.X > 0.4; box.classList.toggle('more-l', on && q9.tx > 0.25 - q9.X); box.classList.toggle('more-r', on && q9.tx < q9.X - 0.25); } if (this.quiet > 0) { this.quiet -= dt; if (this.quiet <= 0 && this.talkEl) { this.talkEl.remove(); this.talkEl = null; } }
            if (this.says.length) this.says = this.says.filter(q => { q.t -= dt; if (q.t <= 0) { q.el.remove(); return false; } const p = WL.R.project(cam, typeof q.p === 'function' ? q.p() : q.p), w = q.el.firstChild.offsetWidth / 2 + 8; q.el.style.transform = `translate(${clamp(p[0] * innerWidth, w, Math.max(w, innerWidth - w)).toFixed(0)}px, ${clamp((1 - p[1]) * innerHeight, 96, innerHeight - 8).toFixed(0)}px)`; q.el.classList.toggle('bye', q.t < 0.18); return true; });
        }
        /* the round one's for looking in things now, not for twirling */ lens(on) { if (this.tw && on !== this.lensed) { this.lensed = on; this.tw.classList.toggle('look', on); } }
        away(on) { box.classList.toggle('away', on); } idle(on) { if (on !== this.idling) { this.idling = on; box.classList.toggle('idle', on); } }
        end() { box.textContent = ''; box.hidden = true; box.className = ''; }
    }
    ['talk', 'banner'].forEach(k => { Glass.prototype[k] = WL.Hud.prototype[k]; });

    /* nodded off. q: 1 if there's nothing under her feet */
    WL.Doll.POSES.doze = (t, q) => { const b = sin(t * 1.25), k = sin(t * 0.8) * 0.1; return {g: q ? 0 : 1, hips: [-0.06, 0, 0.02], spine: [0.1, 0, 0.04], chest: [0.09 + 0.025 * b, 0, 0.05], neck: [0.09, 0, 0.05], head: [0.2 + 0.03 * b, 0.05, 0.2], aL: [0.3, -0.92, 0.26], fL: [-0.42, -0.66, 0.62], hL: [0, 0, 0.2], aR: [0.3, -0.92, 0.26], fR: [-0.42, -0.66, 0.62], w: [0.3, 0.2, 1], lL: q ? [0.1, -0.26, 0.96] : [0.2, -0.1, 0.97], sL: q ? [0.02, -0.98, 0.14 + k] : [0.1, -0.2, 0.97], lR: q ? [0.1, -0.26, 0.96] : [0.18, -0.1, 0.97], sR: q ? [0.02, -0.98, 0.14 - k] : [0.04, -0.2, 0.97], tL: [q ? 0.4 : -0.45, 0, 0], tR: [q ? 0.4 : -0.45, 0, 0]}; };

    /* what to press, drawn. Worth more than the sentence next to it */
    const how = (k, d) => {
        const cap = (t, c) => h('kbd' + (c || ''), t); if (k === 'walk') return d === 'keys' ? h('div.lsn-how.k-wasd', ['W', 'A', 'S', 'D'].map(t => cap(t))) : h('div.lsn-how.k-drag' + (d === 'pad' ? '.k-stick' : ''), h('i'));
        if (k === 'slide') return d === 'keys' ? h('div.lsn-how.k-two', cap('A'), cap('D')) : h('div.lsn-how.k-slide', h('i')); if (k === 'tap') return h('div.lsn-how.k-tap' + (d === 'keys' ? '.k-mouse' : ''), h('i')); return d === 'keys' ? h('div.lsn-how', cap('Space', '.k-long' + (k === 'hold' ? '.k-held' : ''))) : d === 'pad' ? h('div.lsn-how', cap('A', '.k-round' + (k === 'hold' ? '.k-held' : ''))) : h('div.lsn-how.k-tap' + (k === 'hold' ? '.k-holding' : ''), h('i'));
    };

    /* ================================================================ one game, in progress */
    class Game {
        constructor(o) {
            const G = WL.GAMES[o.id], st = WL.STAGES[o.at]; Object.assign(this, {G, id: o.id, at: o.at, stage: st, place: o.place, doll: o.doll, pet: o.pet, trail: o.trail, state: 'ready', t: 0, wait: 0, shake: 0, real: 0, props: [], herds: [], bulk: [], marks: [], sel: -1, hot: null, byKeys: false, ears: [], px: null, playing: null, pan: null, grab: null});
            this.scene = {time: 0, actors: [...o.doll.things, ...o.pet.things]}; o.place.dress(this.scene); FX.clear(); FX.join(this.scene, st.lit || 0.32); this.sky = WL.skyOf({top: st.sky[0], mid: st.sky[1], low: st.sky[2], cloud: st.sky[3], cover: 0.5, sun: [-0.4, 0.5, -0.7], stars: st.stars || 0, disc: st.disc || 0});
            o.doll.scale = WL.Run.SCALE; o.doll.look = [0, 0]; o.doll.hide = null; o.pet.scale = 1.45; o.pet.look = 0; o.pet.tilt = 0; o.pet.chin = 0.8; /* asleep, but facing the front */ o.pet.settle(); this.glass = new Glass(this); document.body.classList.toggle('nostick', G.kind !== 'walk' && G.kind !== 'tap');
            const on = (k, f) => this.ears.push([k, WL.on(k, f)]), ear = (el, k, f, q) => { el.addEventListener(k, f, q); this.ears.push([k, f, el]); }, free = () => this.state === 'play' && !this.leaving && !UI.any();
            on('nav', d => { if (free() && G.kind === 'tap') this.step(d); }); on('digit', n => { if (free() && this.digit) this.digit(n); }); on('poke', e => { this.px = e.clientX; this.py = e.clientY; this.moved = performance.now(); if (!free()) return; if (G.quick) { this.byKeys = false; this.tapped(e.clientX, e.clientY); } else if (G.kind === 'tap' || G.taps) { this.byKeys = false; this.grab = {id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: 0, touch: e.pointerType === 'touch', t: e.timeStamp, vx: 0, vy: 0}; } else if (this.press) this.press(e); }); on('device', () => this.glass.keys()); on('blur', () => { if (!WL.noBlur) this.pause(); }); on('pause', () => this.pause());
            ear(window, 'pointermove', e => { if (e.pointerType !== 'touch' || this.px !== null) { this.px = e.clientX; this.py = e.clientY; this.moved = performance.now(); } const g = this.grab, q = this.pan; if (!g || e.pointerId !== g.id) { if (e.pointerType !== 'touch') this.byKeys = false; return; } const dx = e.clientX - g.x, dy = e.clientY - g.y; g.far = Math.max(g.far, Math.hypot(e.clientX - g.x0, e.clientY - g.y0)); g.x = e.clientX; g.y = e.clientY; if (q && g.far > (g.touch ? 14 : 8)) { q.tx = clamp(q.tx - dx * q.per, -q.X, q.X); q.ty = clamp(q.ty + dy * q.per, -q.Y, q.Y); g.vx = lerp(g.vx, -dx, 0.5); g.vy = lerp(g.vy, dy, 0.5); g.at = performance.now(); } });
            const drop = e => { const g = this.grab, q = this.pan; if (!g || e.pointerId !== g.id) return; this.grab = null; if (g.far > (g.touch ? 14 : 8)) { if (q && performance.now() - g.at < 70) { q.tx = clamp(q.tx + g.vx * q.per * 9, -q.X, q.X); q.ty = clamp(q.ty + g.vy * q.per * 9, -q.Y, q.Y); } } else if (e.type === 'pointerup' && free()) { /* holding the mouse down is walking, and so's leaning on the glass. But some people press things slowly, and they mean it. (When it happened, not when anybody got round to hearing about it) */ const s = e.timeStamp - g.t; if (!G.taps || s < (g.touch ? 500 : 330) || g.touch && g.far < 7.5) this.tapped(e.clientX, e.clientY); } }; ear(window, 'pointerup', drop); ear(window, 'pointercancel', drop); this.setup();
        }
        /* ------------------------------------------------------------ for the games to fill in */
        setup() {} begin() {} play() {} live() {} post() { return null; } wanted() { return null; } tap() {}
        camera() { return this.look({eye: [0, 8, 14], at: [0, 1, 0], wide: 16, high: 9}); }

        /* ------------------------------------------------------------ props */
        /* something that moves about by itself. at(x, y, z, yaw, size, pitch, roll) puts it somewhere */
        prop(f, o) { const m = new WL.Mesh(); f(m); const t = Object.assign({mesh: WL.R.mesh(m), mat: M.id(), on: true, tint: [0, 0, 0, 0], own: true, at(x, y, z, yaw, s, rx, rz) { this.mat = M.trs([x, y, z], Q.euler(rx || 0, yaw || 0, rz || 0), s === undefined ? 1 : s); return this; }}, o); this.props.push(t); this.scene.things.push(t); return t; }
        /* another one the same */ twin(t, o) { const q = Object.assign({}, t, {mat: M.id(), tint: [0, 0, 0, 0], own: false}, o); this.scene.things.push(q); return q; }
        /* up to n of something there's a lot of. Give it Parts and its legs move */ lot(f, n) { const m = new WL.Mesh(), P = new WL.Foes.Parts(); f(m, P); const q = WL.R.mesh(m), H = WL.R.herd(q, n, P.list.length > 1 ? {kind: 'foe', parts: P.pack()} : {kind: 'inst'}); this.bulk.push(q); this.herds.push(H); this.scene.things.push(H); return H; }
        crowd(id, n, solid) { const q = typeof id === 'string' ? WL.Foes.herd(id, n, solid) : WL.R.herd(id, n, {kind: 'inst', shared: true}); this.herds.push(q); this.scene.things.push(q); return q; }

        /* ------------------------------------------------------------ looking */
        /* An eye that never moves, and a window onto what it sees. wide, high: how much ought to fit, in steps, at the spot it's looking at. least: how many pixels there have to be to a step. If that's too many for this
         * screen you see less of it, and slide about. The eye stays put either way, so nothing ever shifts out from behind anything else, and whatever's hidden stays hidden */
        look(o) {
            const D = V.dist(o.eye, o.at), A = WL.R.w / WL.R.h || 1.7, H = innerHeight, top = o.top === undefined ? 62 : o.top, foot = o.foot || 0, room = Math.max(0.5, 1 - (top + foot) / H); let k = Math.max(o.high / 2 / D / room, o.wide / 2 / D / A); if (o.least) k = Math.min(k, H / (2 * D * o.least)); const hh = D * k, hw = hh * A, q = this.pan || (this.pan = {x: 0, y: 0, tx: 0, ty: 0, X: 0, Y: 0, per: 0});
            q.X = Math.max(0, o.wide / 2 - hw); q.Y = Math.max(0, o.high / 2 - hh * room); q.per = 2 * hh / H; q.hw = hw; q.hh = hh; q.tx = clamp(q.tx, -q.X, q.X); q.ty = clamp(q.ty, -q.Y, q.Y); const f = this.grab ? 26 : 8; q.x = WL.damp(q.x, q.tx, f, this.dt); q.y = WL.damp(q.y, q.ty, f, this.dt); const s = this.jolt;
            return WL.R.camera({eye: o.eye, at: o.at, fov: 2 * Math.atan(k), near: o.near || 0.4, far: o.far || 190, shift: [q.x / hw + s * sin(this.real * 61), q.y / hh + (top - foot) / H + s * sin(this.real * 47)]});
        }
        /* a bump, for anybody who likes that sort of thing */ get jolt() { return this.shake * this.shake * 0.5 * WL.S.opts.shake; }
        /* where somebody is on the screen, and how many pixels a step comes to over there */
        spot(p, r) { const c = this.cam; if (!c) return null; const a = WL.R.project(c, p), b = WL.R.project(c, V.mad(p, c.up, r || 1)); return [a[0] * innerWidth, (1 - a[1]) * innerHeight, Math.abs(b[1] - a[1]) * innerHeight, a[2]]; }

        /* ------------------------------------------------------------ poking things. marks: [{p: [x, y, z], r: how big, ...}] */
        pick(x, y, least) { let best = null, bd = 1; this.marks.forEach(m => { if (m.off) return; const s = this.spot(m.p, m.r); if (!s || s[3] <= 0) return; const d = Math.hypot(s[0] - x, s[1] - y) / Math.max(s[2], least || 26); if (d < bd) { bd = d; best = m; } }); return best; }
        tapped(x, y) { this.tap(this.pick(x, y, WL.Input.device === 'touch' ? 34 : 26), x, y); }
        /* arrows and sticks go from one to the next, by where they are on the screen */
        step(d) {
            const L = this.marks.filter(m => !m.off); if (!L.length) return; const cur = L.includes(this.key) && this.byKeys ? this.key : null; this.byKeys = true; if (!d[0] && !d[1]) { if (cur) this.tap(cur); else this.key = this.nearest(L); return; } if (!cur) { this.key = this.nearest(L); snd('hover'); return; }
            const a = this.spot(cur.p); let best = null, bs = 1e9; L.forEach(m => { if (m === cur) return; const b = this.spot(m.p), dx = b[0] - a[0], dy = b[1] - a[1], along = dx * d[0] + dy * d[1], off = Math.abs(dx * d[1]) + Math.abs(dy * d[0]); if (along < 4) return; const s = along + off * 2.1; if (s < bs) { bs = s; best = m; } }); if (best) { this.key = best; snd('hover'); }
        }
        nearest(L) { const W = innerWidth / 2, H = innerHeight / 2; let b = L[0], bd = 1e9; L.forEach(m => { const s = this.spot(m.p), d = Math.hypot(s[0] - W, s[1] - H); if (d < bd) { bd = d; b = m; } }); return b; }
        /* is there anything to be poking at, just now? */ aiming() { return this.G.kind === 'tap'; }
        /* the light goes on whatever you'd be poking */
        aim() {
            const free = this.state === 'play' && !UI.any() && this.aiming(), m = !free ? null : this.byKeys ? (this.marks.includes(this.key) && !this.key.off ? this.key : null) : WL.Input.device === 'keys' && this.px !== null && !this.grab ? this.pick(this.px, this.py) : null; if (this.hot !== m) { if (m && !this.byKeys) snd('hover'); this.hot = m; document.body.classList.toggle('pointing', !!m && !this.byKeys); } if (!m || this.G.quick && !this.byKeys) return this.glass.light();
            const s = this.spot(m.p, m.r), q = this.pan; this.glass.light(s[0], s[1], Math.max(24, s[2]), !this.byKeys); /* and if that's off the edge, slide along to it */ if (this.byKeys && q && (q.X || q.Y)) { const mx = innerWidth * 0.22, my = innerHeight * 0.24; if (s[0] < mx) q.tx = clamp(q.tx - (mx - s[0]) * q.per, -q.X, q.X); if (s[0] > innerWidth - mx) q.tx = clamp(q.tx + (s[0] - innerWidth + mx) * q.per, -q.X, q.X); if (s[1] < my) q.ty = clamp(q.ty + (my - s[1]) * q.per, -q.Y, q.Y); if (s[1] > innerHeight - my) q.ty = clamp(q.ty - (s[1] - innerHeight + my) * q.per, -q.Y, q.Y); }
        }

        /* ------------------------------------------------------------ how it goes: a card, then the game, then a page */
        hello(quick) {
            if (quick) return this.go(); const G = this.G; let q; const go = () => { if (!q) return; UI.shut(q); q = null; WL.off('device', draw); this.go(); }, slot = h('div.gslot'), draw = () => { const d = WL.Input.device, b = UI.btn('Let’s play!', go, {key: d === 'keys' ? 'Space' : null}); b.dataset.first = 1; slot.textContent = ''; UI.add(slot, h('div.lsn-card', UI.close(() => q.away()), h('img', {src: UI.faces.pet.happy || '', alt: 'Mallow'}), h('div.lsn-say', h('b', G.name), h('p', this.how ? this.how(d) : G.how[d])), h('div.lsn-do.gdo' + (G.taps ? '.two' : ''), how(G.kind, d), G.taps ? how(d === 'touch' ? 'tap' : 'press', d) : null, b))); if (d === 'keys') setTimeout(() => b.isConnected && b.focus({preventScroll: true, focusVisible: false}), 30); else if (d === 'pad') setTimeout(UI.focusFirst, 40); };
            const away = () => { UI.clear(); snd('back'); WL.emit('home'); }; q = UI.open(h('div.gwrap', slot), {back: away}); q.away = away; WL.on('device', draw); draw(); snd('page'); snd('chat', {n: 3}); this.pet.do('point', 0.8);
        }
        go() { this.state = 'play'; this.t = 0; this.begin(); }
        pause() { if (this.state === 'play' && !UI.any()) WL.Screens.halt(this); }
        /* o: {score, candy, wait: how long to be pleased for, say: what happened, stats: [[what, how much]], more: anything else for the page} */
        finish(o) { if (this.state !== 'play') return; this.state = 'done'; this.done = o; this.wait = o.wait || 2.4; this.snapAt = o.snap === undefined ? 0.35 : o.snap; this.glass.want(null); this.glass.light(); this.glass.arrows(this.cam, []); this.marks.length = 0; document.body.classList.remove('pointing'); }
        confetti(x, y, z, w) { for (let i = FX.many(3); i > 0; i--) FX.p(SPR[WL.pick(['confetti', 'star', 'heart', 'petal'])], x + rnd(-w, w), y + rnd(0, 0.6), z + rnd(-0.6, 0.6), rnd(-0.4, 0.4), -rnd(0.5, 1.2), 0, 2.6, rnd(0.1, 0.17), 0.09, WL.rgb(WL.pick(['#ff9fc0', '#ffe08a', '#a9dcff', '#c9b0ff', '#ffffff', '#b4eab8'])), 1, 0, {spin: rnd(-4, 4), flutter: 4}); }

        /* ------------------------------------------------------------ once a frame */
        frame(dt) {
            const up = UI.any() || this.leaving /* somebody's on their way out, and it doesn't count any more */, stop = up && this.state === 'play', d = stop ? 0 : dt; this.dt = dt; this.real += dt; this.scene.time += d; if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1.6); const on = this.state === 'play' && !up && this.G.kind !== 'tap'; if (on !== this.playing) { this.playing = on; WL.Input.playing(on); }
            if (this.state === 'play' && !stop) { this.t += dt; this.play(dt); } else if (this.state === 'done') { this.wait -= dt; if (this.wait < this.snapAt && !this.snapped) this.snapped = this.wantPhoto = true; if (this.wait <= 0) { this.state = 'over'; this.glass.hush(); this.glass.away(true); WL.Screens.played(this, this.done, P.pay(this, this.done)); } }
            this.place.tick(d); this.live(stop ? 0.0001 : dt); const cam = this.cam = this.camera(stop ? 0 : dt); this.place.prune(cam, this.scene.focus || cam.at); if (this.G.kind === 'tap' || this.G.taps) this.aim(); this.glass.idle(this.state !== 'play'); this.glass.tick(d, cam); this.glass.arrows(cam, this.state === 'play' && !up ? this.wanted() : []); return {scene: this.scene, cam, post: Object.assign({bloom: 0.5, soft: 0.12, vignette: 0.4}, this.stage.post, this.post())};
        }
        /* straight after it's been drawn: cheese */
        after() { if (!this.wantPhoto) return; this.wantPhoto = false; try { this.photo = WL.R.photo(440, 330).toDataURL('image/jpeg', 0.8); snd('shutter'); } catch (e) { /* no film */ } }
        /* same again, please: the place, and everybody in it, can stay where they are */
        hand() { this.handed = true; return {place: this.place, doll: this.doll, pet: this.pet, trail: this.trail, at: this.at}; }
        dispose() { this.ears.forEach(e => e[2] ? e[2].removeEventListener(e[0], e[1]) : WL.off(e[0], e[1])); WL.Input.playing(false); document.body.classList.remove('nostick', 'pointing'); this.glass.end(); this.props.forEach(t => { if (t.own) t.mesh.free(); }); this.herds.forEach(q => q.free()); this.bulk.forEach(q => q.free()); this.pet.chin = 0; if (this.leave) this.leave(); if (!this.handed) { this.place.dispose(); this.doll.free(); this.pet.free(); } FX.clear(); }
    }
    WL.Game = Game; Game.how = how;

    /* ================================================================ going for a walk. It's Miri out on an adventure, only nothing's cross and nobody's counting */
    WL.stroll = (game, o) => {
        o = o || {}; const st = game.stage, at = o.from || st.start || [0, 6.5], r = Object.create(WL.Run.prototype); Object.assign(r, {
            o: {trail: game.trail}, stage: st, stageId: game.at, diff: WL.DIFFS.cosy, place: game.place, scene: game.scene, t: 0, real: 0, state: 'play', foes: [], drops: [], items: [], shots: [], zones: [], cards: {}, order: [], trinkets: {}, torder: [], worn: {}, shine: {}, gilt: {}, marks: {}, unions: [], within: {}, keeps: {}, sets: {}, magic: [], spare: [], warp: 1, warpT: 0, shake: 0, zoom: 1, done: false,
            tally: {soothed: 0, candy: 0, dealt: {}, twirls: 0, notes: 0, kinds: {}}, dens: [], decoys: [], lures: [], combo: 0, petPath: null, petLv: 0, lesson: {lead: null}, grid: new Map(), costume: WL.lookNow().costume, m: {speed: o.speed || 1, twirl: 0, spin: 0, regen: 0, magnet: 1, growth: 1, might: 1, wish: 1, luck: 1, crit: 0}, cam: {x: at[0], z: at[1], y: 0, sx: 0, sy: 0},
            me: {x: at[0], z: at[1], y: 0, vx: 0, vz: 0, yaw: o.yaw === undefined ? 0 : o.yaw, hp: 100, max: 100, shield: 0, shieldMax: 0, safe: 0, twirl: 0, twirlCd: 0, twx: 0, twz: 0, still: 0, step: 0, moved: 0, slow: 0, level: 1, xp: 0, need: 1e9, wish: 0, act: null, actT: 0, face: 'calm', faceT: 0, r: 0.34, dist: 0}, petAt: {x: at[0] - 1, z: at[1] - 0.5, y: 1.5, cd: 6, cd2: 0}, doll: game.doll, pet: game.pet, candy() {}, item() {}, drop() {}
        });
        r.base = r.m; r.doll.look = [-0.28, 0]; r.wand = FX.trail({life: 0.28, w: 0.09, c: WL.rgb(WL.Wardrobe.TRAILS[game.trail || 'petals'].col[0]), a: 0.8, up: [0, 1, 0]});
        /* one step. go: false if she's to stay where she is */
        r.stride = (dt, go) => { r.real += dt; r.t += dt; const i = go ? WL.Input.read(r) : {x: 0, z: 0}; if (o.steer) o.steer(i, dt); /* somebody with an opinion about where she's going */ if (o.slow) { i.x *= o.slow; i.z *= o.slow; } r.bin(); r.moveMe(dt, i); if (game.glass.tw) { const k = Math.round((r.me.twirlCd > 0 ? 1 - r.me.twirlCd / 2.84 : 1) * 40); if (k !== r.twK) { r.twK = k; game.glass.tw.style.setProperty('--k', k / 40); game.glass.tw.classList.toggle('no', k < 40); } } return i; };
        /* and what it looks like. alone: Mallow's busy */
        r.show = (dt, alone) => { const me = r.me, F = game.place.feet; if (!alone) r.movePet(dt, true); r.dressMe(dt); r.petals(dt); F[0] = me.x; F[1] = me.z; F[2] = 0.8; game.place.shine(me.x, me.z, r.zoom); if (game.place.rays) game.place.beams(me.x, me.z, r.zoom, r.real); FX.shadow(me.x, me.y, me.z, 0.62, 0.36); if (!alone) FX.shadow(r.petAt.x, 0, r.petAt.z, 0.34, 0.24); };
        r.view = dt => { const cam = r.camera(dt), me = r.me, S = game.scene; r.camRight = cam.right; game.place.look(me.x, me.z, 30 * r.zoom + 2); S.focus = [me.x, 0, me.z]; S.hero = [me.x, me.y + 0.9, me.z]; S.peep = 0.27 / Math.max(0.8, r.zoom); const p = WL.R.project(cam, [me.x, me.y + 0.6, me.z]); r.screenAt = [p[0] * innerWidth, (1 - p[1]) * innerHeight]; return cam; };
        return r;
    };
})();
