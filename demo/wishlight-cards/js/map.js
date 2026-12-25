/* Mallow's map: the place itself, from a very long way up, with everything worth walking to drawn on afterwards in felt tip. */
(function () {
    'use strict';
    const WL = window.WL, UI = WL.UI, {h} = UI, {clamp} = WL, TAU = Math.PI * 2, C = WL.Chart = {}, PX = 1000;

    /* one photograph, straight down, while everybody's still finding their shoes */
    C.paint = place => {
        const s = {time: 1, actors: []}, H = place.reach = place.half + 2.6, fov = 0.2, d = H / Math.tan(fov / 2); place.look(0, 0, 999); place.dress(s); s.env = Object.assign({}, s.env, {fogP: [d * 2, d * 3], fogMax: 0, shadowSize: 70}); s.sky = null; s.focus = [0, 0, 0];
        place.chart = WL.R.snap(s, {w: PX, h: PX, line: 0.7, cam: {eye: [0, d, 0.001], at: [0, 0, 0], up: [0, 0, -1], fov, near: d - 70, far: d + 70}}); return place.chart;
    };
    /* metres to a fraction of the sheet */
    C.at = (place, x, z) => [0.5 + x / place.reach / 2, 0.5 + z / place.reach / 2];

    /* felt tips. A sprite on a cream sticker with a coloured edge, kept once it's been cut out */
    const cut = {}; const sticker = (icon, col, edge, r) => { const k = [icon, col, edge, r].join(); if (cut[k]) return cut[k]; const n = Math.ceil(r * 2 + 6), c = WL.Paint.canvas(n), g = c.getContext('2d'); g.translate(n / 2, n / 2); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = 'rgba(66, 26, 80, .55)'; g.fill(); g.beginPath(); g.arc(0, 0, r - r * 0.07, 0, TAU); g.fillStyle = '#fffaf2'; g.fill(); g.lineWidth = Math.max(1.5, r * 0.2); g.strokeStyle = edge; g.beginPath(); g.arc(0, 0, r - r * 0.16, 0, TAU); g.stroke(); const s = r * 1.32; g.drawImage(WL.Paint.icon(icon, 96, col), -s / 2, -s / 2, s, s); return cut[k] = c; };

    /* what's worth walking to. big: from 0 (barely) to 3 (enormous). Used by the little map, the big one, and nobody has to agree on anything twice */
    C.marks = run => {
        const L = [], add = (k, x, z, icon, col, big, o) => L.push(Object.assign({k, x, z, icon, col, big, edge: '#fff'}, o)), it = {jar: ['gem', '#3fb4dd', 0], heart: ['heart', '#f0447f', 0.4], bomb: ['bigstar', '#f0a52a', 1], tea: ['moon', '#8a78d0', 1], magnet: ['magnet', '#e8436f', 1.3], letter: ['page', '#8a6bd0', 1.3], gift: ['bow', '#e8568c', 1.6]};
        run.items.forEach(q => { const t = it[q.k]; if (t) add(q.k, q.x, q.z, t[0], t[1], t[2], {edge: t[2] > 0.9 ? '#ffd36a' : '#fff'}); }); const S = run.place.stones; if (S.length && !run.tuned) { const m = S[Math.floor(S.length / 2)]; add('stones', m[0], m[1], 'note', '#4a9be0', 1, {edge: '#a9d4ff'}); }
        run.foes.forEach(f => { if (f.elite) add('elite', f.x, f.z, 'crown', '#e09a1f', 1.5, {edge: '#ff8f6a'}); }); if (run.trick && run.trick.marks) run.trick.marks(add); if (run.wish) add('wish', run.wish.x, run.wish.z, 'twinkle', '#f0a52a', 2, {edge: '#ffd36a', pulse: '#ffe08a'});
        run.dens.forEach(s => { const q = WL.S.sulks[s.id], up = s.state === 'awake' || s.state === 'rousing' || s.state === 'melting', pal = s.state === 'friend'; add('sulk', s.f.x, s.f.z, up ? s.d.icon : pal ? 'heart' : 'zzz', up ? s.d.deep : pal ? '#ff5c94' : '#7a5ac8', 2.6, {id: s.id, s, edge: up ? '#ff5c94' : q && q.star ? '#ffc93f' : pal ? '#ffb6d4' : '#b79ce8', pulse: up ? '#ff5c94' : null}); });
        if (run.boss && !run.boss.sealing && !run.boss.ghosted) add('spirit', run.boss.f.x, run.boss.f.z, run.boss.c.icon, run.boss.c.deep, 3, {edge: run.boss.c.col, pulse: run.boss.c.col}); return L.sort((a, b) => a.big - b.big);
    };
    /* everything that isn't the ground. W: how many pixels across the sheet is. k: how big to draw things */
    const ink = C.ink = (g, run, W, k, t, plain) => {
        const P = run.place, me = run.me, put = (x, z) => { const q = C.at(P, x, z); return [clamp(q[0], 0.02, 0.98) * W, clamp(q[1], 0.02, 0.98) * W]; };
        /* the Fusses themselves: a bit of a smudge */ g.fillStyle = P.o.env.night ? 'rgba(255, 190, 220, .62)' : 'rgba(110, 24, 86, .5)'; const d = Math.max(1.6, 1.9 * k); for (const f of run.foes) { if (f.boss || f.elite || f.hidden) continue; const q = put(f.x, f.z); if (f.k.candy) { g.fillStyle = '#ff4f86'; g.fillRect(q[0] - d, q[1] - d, d * 2, d * 2); g.fillStyle = P.o.env.night ? 'rgba(255, 190, 220, .62)' : 'rgba(110, 24, 86, .5)'; } else g.fillRect(q[0] - d / 2, q[1] - d / 2, d, d); }
        const to = run.heading, p = put(me.x, me.z); if (to && to.state === 'asleep') { const q = put(to.f.x, to.f.z), L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.floor(L / (6 * k)); for (let i = 1; i < n; i++) { const u = (i + (t * 1.5) % 1) / n; if (u > 0.94) continue; const x = p[0] + (q[0] - p[0]) * u, y = p[1] + (q[1] - p[1]) * u; g.fillStyle = 'rgba(90, 30, 100, .8)'; g.beginPath(); g.arc(x, y, 1.9 * k, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 1.2 * k, 0, TAU); g.fill(); } }
        for (const m of C.marks(run)) { if (plain && plain(m)) continue; const q = put(m.x, m.z), r = [3.6, 6.2, 7.6, 8.8][Math.round(m.big)] * k; if (m.pulse) { const u = (t * 1.1) % 1; g.lineWidth = 2 * k * (1 - u); g.strokeStyle = m.pulse; g.globalAlpha = 1 - u; g.beginPath(); g.arc(q[0], q[1], r * (1 + u * 1.1), 0, TAU); g.stroke(); g.globalAlpha = 1; } const c = sticker(m.icon, m.col, m.edge, Math.round(r * 2) / 2); g.drawImage(c, q[0] - c.width / 2, q[1] - c.height / 2); }
        /* and Miri: a small pink arrow with somewhere to be */ g.save(); g.translate(p[0], p[1]); g.rotate(-me.yaw + Math.PI); const r = 6.4 * k; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -r * 1.12); g.lineTo(r * 0.82, r * 0.72); g.quadraticCurveTo(0, r * 0.2, -r * 0.82, r * 0.72); g.closePath(); g.lineWidth = 4.4 * k; g.strokeStyle = '#5a2466'; g.stroke(); g.lineWidth = 2.4 * k; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#ff3f86'; g.fill(); g.restore();
    };
    /* the sheet, at a size, a little faded so the ink stands out */
    const back = C.back = (place, W) => { const c = WL.Paint.canvas(W), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; if (place.chart) g.drawImage(place.chart, 0, 0, W, W); g.fillStyle = place.o.env.night ? 'rgba(190, 190, 255, .1)' : 'rgba(255, 250, 238, .2)'; g.fillRect(0, 0, W, W); return c; };

    /* the little one, up in the corner */
    class Mini {
        constructor(run, box) { this.run = run; this.t = 0; this.wait = 0; this.el = h('button.chart' + (run.place.round ? '.round' : ''), {'aria-label': 'Open the map', title: 'The whole map (M)', onclick: () => WL.emit('map')}, this.cv = h('canvas'), h('kbd', 'M')); box.appendChild(this.el); this.fit(); }
        fit() { const o = WL.S.opts.map; this.el.classList.toggle('big', o === 'big'); this.el.hidden = o === 'off'; this.W = 0; }
        tick(dt) {
            this.t += dt; this.wait -= dt; if (this.wait > 0 || this.el.hidden) return; this.wait = 0.075; const css = this.el.clientWidth; if (!css) return; const k = Math.min(3, window.devicePixelRatio || 1), W = Math.round(css * k); if (W !== this.W) { this.W = this.cv.width = this.cv.height = W; this.back = back(this.run.place, W); this.k = k * clamp(css / 165, 0.72, 1.25); }
            const g = this.cv.getContext('2d'); g.drawImage(this.back, 0, 0); ink(g, this.run, W, this.k, this.t);
        }
    }
    C.Mini = Mini;
})();
