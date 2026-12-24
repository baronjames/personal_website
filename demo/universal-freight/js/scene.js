/* The strip across the top: suburb, industrial estate, outback, port, night city, orbit, galaxy, nothing.
 * Everything is drawn from code; the world is generated from a hash of its position, so it never repeats in view. */
(function () {
    'use strict';
    let cv, c, W = 800, H = 220, u = 1, dist = 0, speed = 0, clock = 0, honk = 0, kick = 0;
    const boxes = [], traffic = [], rnd = Math.random;
    let trafficIn = 2, stars = [], galaxy = [], sats = [], pick = null, puffs = [], flash = [];
    const scene = UF.scene = {};

    const hash = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
    const lerp = (a, b, t) => a + (b - a) * t;
    const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const mix = (a, b, t) => { const p = hex(a), q = hex(b); return 'rgb(' + p.map((v, i) => Math.round(lerp(v, q[i], t))).join(',') + ')'; };

    scene.init = function (canvas) {
        cv = canvas;
        c = cv.getContext('2d');
        // the strip animates open on a new game, so follow its size, not just the window's
        if (window.ResizeObserver) new ResizeObserver(scene.resize).observe(cv); else window.addEventListener('resize', scene.resize);
        for (let i = 0; i < 160; i++) stars.push([rnd(), rnd(), 0.4 + rnd() * 1.2, rnd() * 6]);
        for (let i = 0; i < 620; i++) {
            const arm = i % 2, r = Math.pow(rnd(), 0.62), a = arm * Math.PI + r * 5.4 + (rnd() - 0.5) * (0.9 - r * 0.45);
            galaxy.push([r, a, (rnd() - 0.5) * 0.09, 0.6 + rnd() * 1.4, rnd()]);
        }
        galaxy.sort((a, b) => a[0] - b[0]);
        for (let i = 0; i < 26; i++) sats.push([rnd(), 0.7 + rnd() * 0.6, rnd()]);
        scene.resize();
    };
    scene.resize = function () {
        const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
        if (!r.width || !r.height) return;
        W = r.width; H = r.height; u = H / 220;
        cv.width = Math.round(W * d); cv.height = Math.round(H * d);
        c.setTransform(d, 0, 0, d, 0, 0);
    };

    scene.deliver = function (n) {
        kick = Math.min(kick + 70, 260);
        const S = UF.S;
        if (S.stage <= 5 && boxes.length < 26) {
            const k = Math.min(3, 1 + Math.floor(Math.log10(Math.max(1, n))));
            for (let i = 0; i < k; i++) boxes.push({x: truckX() - 6 * u, y: H * 0.74, vx: -30 - rnd() * 70, vy: -110 - rnd() * 80, r: rnd() * 6, s: (5 + rnd() * 4) * u, t: 0});
        }
    };
    scene.honk = () => { honk = 0.7; };
    scene.flash = () => { flash.push({x: rnd(), y: rnd(), t: 0}); };

    /* A parcel on the road for the player to click. */
    scene.drop = function () {
        const road = UF.S.stage <= 5;
        pick = {x: W + 30, y: road ? H * (0.8 + rnd() * 0.1) : H * (0.2 + rnd() * 0.55), t: 0, road};
    };
    scene.pick = () => pick;
    scene.clearPick = () => { pick = null; };

    const truckX = () => W * (W < 600 ? 0.3 : 0.42);

    scene.frame = function (dt) {
        const S = UF.S, D = UF.D;
        if (!W || !cv.offsetParent) return;
        const calm = !S.settings.motion;
        if (calm) dt *= 0.35;
        clock += dt;
        honk = Math.max(0, honk - dt);
        kick *= Math.exp(-dt * 1.6);
        const stopped = S.boosts.some(b => b.mult < 0.01);
        let want = kick;
        if (S.stage <= 5) {
            const r = stopped ? 0 : Math.min(D.rate || 0, (D.demand || 0) + S.jobs);
            if (r > 0) want += 46 + 34 * Math.log10(1 + r);
        }
        if (stopped) want = 0;
        speed += (Math.min(want, 430) - speed) * Math.min(1, dt * 2.2);
        dist += speed * dt;
        c.clearRect(0, 0, W, H);
        if (S.finale.on && S.finale.gone.scene) parcel();
        else if (S.stage >= 7) space(S, D, dt);
        else if (S.stage === 6) orbit(S, D, dt);
        else road(S, D, dt, stopped);
        if (pick) {
            pick.t += dt;
            pick.x -= (pick.road ? Math.max(speed, 26) : 60) * dt;
            if (!pick.road) pick.y += Math.sin(clock * 1.3) * 8 * dt;
            if (pick.x < -40 || pick.t > 40) pick = null;
        }
    };

    /* ---------------------------------------------------------------- small drawing helpers */
    const rect = (x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
    function poly(f, pts) { c.fillStyle = f; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); }
    function rr(x, y, w, h, r, f) { c.fillStyle = f; c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); c.fill(); }
    function disc(x, y, r, f) { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    function box(x, y, s, r) {
        c.save(); c.translate(x, y); if (r) c.rotate(r);
        rect(-s, -s * 0.8, s * 2, s * 1.6, '#c98f55'); rect(-s, -s * 0.8, s * 2, s * 0.3, '#dba56b'); rect(-s * 0.2, -s * 0.8, s * 0.4, s * 1.6, '#f0d9a8');
        c.restore();
    }
    function wheel(x, y, r) {
        disc(x, y, r, '#17191c'); disc(x, y, r * 0.55, '#a9b2b8');
        c.strokeStyle = '#4b5359'; c.lineWidth = r * 0.2; c.beginPath();
        const a = dist / r * (x < 0 ? -1 : 1);
        for (let i = 0; i < 2; i++) { const q = a + i * Math.PI / 2; c.moveTo(x - Math.cos(q) * r * 0.5, y - Math.sin(q) * r * 0.5); c.lineTo(x + Math.cos(q) * r * 0.5, y + Math.sin(q) * r * 0.5); }
        c.stroke();
    }

    /* ---------------------------------------------------------------- time of day */
    const SKY = [[0, '#6c86b8', '#f7c59a', 0.35], [0.1, '#69aede', '#d6edf6', 0], [0.5, '#69aede', '#d6edf6', 0], [0.6, '#4d5a96', '#f39a62', 0.4],
        [0.68, '#0c1530', '#2a3a62', 1], [0.93, '#0c1530', '#2a3a62', 1], [1, '#6c86b8', '#f7c59a', 0.35]];
    function sky(t) {
        for (let i = 1; i < SKY.length; i++) {
            if (t <= SKY[i][0]) {
                const a = SKY[i - 1], b = SKY[i], k = (t - a[0]) / (b[0] - a[0]);
                return {top: mix(a[1], b[1], k), bot: mix(a[2], b[2], k), night: lerp(a[3], b[3], k)};
            }
        }
        return {top: SKY[0][1], bot: SKY[0][2], night: 0};
    }

    /* ---------------------------------------------------------------- the road */
    const LAND = [null,
        {hill: '#8fae8c', hill2: '#76996f', ground: '#86a866', verge: '#97b573'},
        {hill: '#93a3a6', hill2: '#7b8c90', ground: '#a4a78f', verge: '#b3b39a'},
        {hill: '#c98a62', hill2: '#b36f48', ground: '#bf6a3c', verge: '#cb7a49'},
        {hill: '#7fa2ae', hill2: '#6b8c98', ground: '#9a9f9d', verge: '#a9aeab'},
        {hill: '#2b3350', hill2: '#222943', ground: '#2a3036', verge: '#343c44'}];

    let lights = [];
    function road(S, D, dt, stopped) {
        const st = S.stage, land = LAND[st], t = st === 5 ? 0.7 + 0.2 * ((S.time / 260) % 1) : (0.12 + S.time / 230) % 1;
        const k = sky(t), gy = H * 0.68, ry = H * 0.76;
        lights = [];
        const g = c.createLinearGradient(0, 0, 0, gy);
        g.addColorStop(0, k.top); g.addColorStop(1, k.bot);
        c.fillStyle = g; c.fillRect(0, 0, W, gy + 2);
        if (k.night > 0.2) stars.forEach(s => { c.globalAlpha = (k.night - 0.2) * (0.5 + 0.4 * Math.sin(clock * 1.5 + s[3])); disc(s[0] * W, s[1] * gy * 0.8, s[2] * u, '#fff'); });
        c.globalAlpha = 1;
        // sun and moon ride the same arc, half a day apart
        const sun = (t + 0.02) / 0.62, moon = (t - 0.62) / 0.4;
        if (sun < 1.05) disc(W * (0.08 + 0.84 * sun), gy - Math.sin(Math.PI * Math.min(1, sun)) * gy * 0.78, 15 * u, '#fff1b8');
        else if (moon > 0) { const mx = W * (0.1 + 0.8 * moon), my = gy - Math.sin(Math.PI * moon) * gy * 0.75; disc(mx, my, 12 * u, '#e8ecf5'); disc(mx - 4 * u, my - 2 * u, 2.5 * u, '#cdd4e2'); }
        // clouds
        for (let i = 0; i < 6; i++) {
            const cx = ((hash(i, 9) * 1.3 * W - clock * (3 + i) - dist * 0.012) % (W * 1.3) + W * 1.3) % (W * 1.3) - W * 0.12, cy = gy * (0.12 + hash(i, 4) * 0.36), s = (14 + hash(i, 2) * 16) * u;
            c.globalAlpha = 0.55 * (1 - k.night * 0.8);
            // one path, so the overlaps don't show through
            c.fillStyle = '#fff'; c.beginPath();
            [[0, 0, 0.6], [0.7, -0.2, 0.75], [1.5, 0, 0.55]].forEach(q => { c.moveTo(cx + (q[0] + q[2]) * s, cy + q[1] * s); c.arc(cx + q[0] * s, cy + q[1] * s, q[2] * s, 0, 7); });
            c.fill();
        }
        c.globalAlpha = 1;
        if (S.own.plane > 0 || S.own.drone > 0) sky2(S, gy);
        hills(land.hill, 0.05, gy, 46, 0.006, 1); hills(land.hill2, 0.1, gy, 28, 0.011, 2);
        rect(0, gy, W, H - gy, land.ground);
        if (st === 4) port(S, gy);
        layer(0.32, 190, 11, (x, i) => far(st, x, gy + 1, i));
        rect(0, ry - 12 * u, W, 12 * u, land.verge);
        layer(0.72, 150, 23, (x, i) => near(st, x, ry - 3 * u, i));
        // tarmac
        const gone = S.done.noroad && st === 5;
        if (!gone) {
            rect(0, ry, W, H - ry, '#4b5056'); rect(0, ry, W, 2.5 * u, '#777e84');
            rect(0, H - 5 * u, W, 2 * u, '#e6e6de');
            const step = 74 * u, off = dist % step;
            for (let x = -off; x < W; x += step) rect(x, ry + 21 * u, 34 * u, 2.6 * u, '#e6e6de');
        } else {
            const hg = c.createLinearGradient(0, ry, 0, H);
            hg.addColorStop(0, '#1c2a35'); hg.addColorStop(1, '#0a1015');
            c.fillStyle = hg; c.fillRect(0, ry, W, H - ry);
            for (let i = 0; i < 26; i++) { const x = ((hash(i, 5) * W * 1.2 - dist * 1.2) % (W * 1.2) + W * 1.2) % (W * 1.2) - 20; rect(x, ry + hash(i, 6) * (H - ry), 26 * u, 1.2 * u, 'rgba(200,225,60,.35)'); }
        }
        // other traffic, far lane
        trafficIn -= dt;
        const list = UF.VEH.filter(v => S.own[v] > 0 && ['van', 'rigid', 'semi', 'rig'].includes(v));
        if (trafficIn <= 0 && st >= 2 && list.length && !stopped) {
            trafficIn = 1.4 + rnd() * 4;
            if (traffic.length < 5) traffic.push({x: W + 160 * u, v: list[Math.floor(rnd() * list.length)], s: 90 + rnd() * 80});
        }
        for (let i = traffic.length - 1; i >= 0; i--) {
            const o = traffic[i];
            o.x -= (speed + o.s) * dt;
            if (o.x < -260 * u) { traffic.splice(i, 1); continue; }
            c.save(); c.translate(o.x, ry + 13 * u); c.scale(-0.72 * u, 0.72 * u); flipped = true; vehicle(o.v, false); flipped = false; c.restore();
            if (k.night > 0.4) beam(o.x - (o.v === 'semi' ? 150 : 80) * 0.72 * u, ry + 3 * u, -1);
        }
        boxesFly(dt, ry);
        // our own
        const bob = speed > 8 ? Math.sin(dist * 0.12) * 0.7 * u : 0, x = truckX();
        if (S.own.nephew && st < 3) nephew(x - 210 * u, H - 11 * u, S.own.nephew);
        c.save(); c.translate(x, H - 12 * u + bob - (gone ? 5 * u + Math.sin(clock * 2) * 2 * u : 0)); c.scale(u, u);
        const front = hero(S, gone);
        c.restore();
        if (stopped) smoko(x + (front + 26) * u, H - 12 * u);
        if (kick > 40 && !gone && st < 5 && puffs.length < 20 && rnd() < 0.4) puffs.push({x: x - 4 * u, y: H - 18 * u, t: 0});
        for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.t += dt; p.x -= speed * 0.6 * dt; if (p.t > 0.8) { puffs.splice(i, 1); continue; } c.globalAlpha = 0.3 * (1 - p.t / 0.8); disc(p.x, p.y - p.t * 16 * u, (3 + p.t * 9) * u, '#d8dadb'); c.globalAlpha = 1; }
        // night falls over everything, then the lights come on
        if (k.night > 0.02) {
            const dk = c.createLinearGradient(0, gy * 0.25, 0, gy * 0.9), a = (0.5 * k.night).toFixed(3);
            dk.addColorStop(0, 'rgba(9,15,40,0)'); dk.addColorStop(1, 'rgba(9,15,40,' + a + ')');
            c.fillStyle = dk;
            c.fillRect(0, 0, W, H);
            c.globalCompositeOperation = 'lighter';
            lights.forEach(l => { c.globalAlpha = k.night * (l[5] || 0.8); rect(l[0], l[1], l[2], l[3], l[4]); });
            c.globalAlpha = Math.min(1, k.night);
            beam(x + front * u, H - 34 * u, 1);
            c.globalAlpha = 1;
            c.globalCompositeOperation = 'source-over';
        }
        if (honk > 0) {
            c.strokeStyle = 'rgba(255,255,255,' + honk.toFixed(2) + ')'; c.lineWidth = 2.5 * u;
            for (let i = 1; i < 4; i++) { c.beginPath(); c.arc(x + (front + 2) * u, H - 52 * u, (i * 11 + (0.7 - honk) * 34) * u, -0.6, 0.6); c.stroke(); }
        }
    }

    function hills(col, par, y, amp, freq, k) {
        c.fillStyle = col; c.beginPath(); c.moveTo(0, y + 2);
        for (let x = 0; x <= W + 8; x += 8) { const p = (x + dist * par) * freq / u; c.lineTo(x, y - (Math.sin(p + k * 2) * 0.5 + Math.sin(p * 2.3 + k) * 0.28 + 0.8) * amp * u * 0.62); }
        c.lineTo(W + 8, y + 2); c.fill();
    }
    function layer(par, gap, seed, draw) {
        const g = gap * u, s = dist * par, i0 = Math.floor(s / g) - 1, n = Math.ceil(W / g) + 3;
        for (let i = i0; i < i0 + n; i++) draw(i * g - s + hash(i, seed) * g * 0.4, i);
    }
    function beam(x, y, d) {
        const l = 130 * u, g = c.createLinearGradient(x, 0, x + d * l, 0);
        g.addColorStop(0, 'rgba(255,240,180,.55)'); g.addColorStop(1, 'rgba(255,240,180,0)');
        poly(g, [[x, y - 2 * u], [x + d * l, y - 10 * u], [x + d * l, y + 26 * u], [x, y + 5 * u]]);
    }

    /* ------------------------------ roadside things */
    function gum(x, y, s, col) {
        c.strokeStyle = '#b9a794'; c.lineWidth = 3.4 * s; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 3 * s, y - 18 * s, x - 2 * s, y - 34 * s); c.moveTo(x + 1 * s, y - 20 * s); c.lineTo(x + 11 * s, y - 36 * s); c.stroke();
        disc(x - 4 * s, y - 40 * s, 12 * s, col); disc(x + 11 * s, y - 42 * s, 10 * s, col); disc(x + 3 * s, y - 50 * s, 11 * s, col);
    }
    function house(x, y, i) {
        const w = 58 * u, h = 24 * u, wall = ['#e9dcc3', '#d9c6b4', '#cfd8d6', '#e6cfc0'][Math.floor(hash(i, 31) * 4)], roof = ['#a5533c', '#6d7378', '#8a4636'][Math.floor(hash(i, 32) * 3)];
        rect(x, y - h, w, h, wall);
        poly(roof, [[x - 5 * u, y - h], [x + 12 * u, y - h - 15 * u], [x + w - 12 * u, y - h - 15 * u], [x + w + 5 * u, y - h]]);
        rect(x + 9 * u, y - 17 * u, 11 * u, 9 * u, '#6f93a6'); rect(x + 39 * u, y - 17 * u, 11 * u, 9 * u, '#6f93a6'); rect(x + 25 * u, y - 18 * u, 8 * u, 18 * u, '#7c4c37');
        if (hash(i, 33) > 0.3) lights.push([x + 9 * u, y - 17 * u, 11 * u, 9 * u, '#ffc56b']);
        if (hash(i, 34) > 0.5) lights.push([x + 39 * u, y - 17 * u, 11 * u, 9 * u, '#ffc56b']);
    }
    function board(x, y, lines, bg, ink) {
        c.font = '700 ' + 9.5 * u + 'px Bahnschrift, "Roboto Condensed", sans-serif';
        const w = Math.max.apply(null, lines.map(l => c.measureText(l).width)) + 13 * u, h = (lines.length * 11 + 6) * u;
        rect(x + w * 0.2, y - 20 * u, 2.5 * u, 20 * u, '#74797d'); rect(x + w * 0.75, y - 20 * u, 2.5 * u, 20 * u, '#74797d');
        rr(x, y - 18 * u - h, w, h, 3 * u, ink); rr(x + 1.3 * u, y - 16.7 * u - h, w - 2.6 * u, h - 2.6 * u, 2.4 * u, bg);
        c.fillStyle = ink; c.textBaseline = 'middle'; c.textAlign = 'left';
        lines.forEach((l, i) => c.fillText(l, x + 6.5 * u, y - 18 * u - h + (9.5 + i * 11) * u));
        lights.push([x, y - 18 * u - h, w, h, bg, 0.25]);
    }
    function far(st, x, y, i) {
        const r = hash(i, 40 + st);
        if (st === 1) { if (r < 0.62) house(x, y, i); else { gum(x, y, u * (0.8 + r * 0.4), '#5f8656'); gum(x + 34 * u, y, u * 0.7, '#6d9462'); } }
        else if (st === 2) {
            if (r < 0.6) {
                const w = (84 + r * 60) * u, h = (30 + r * 14) * u, col = ['#8e9ba1', '#a9b0a6', '#7f8fa0'][i & 1 ? 1 : r > 0.3 ? 2 : 0];
                rect(x, y - h, w, h, col); poly('#6c777d', [[x, y - h], [x + w / 2, y - h - 11 * u], [x + w, y - h]]);
                for (let d = 0; d < 3; d++) { rect(x + (9 + d * 26) * u, y - 19 * u, 18 * u, 19 * u, '#d7dcdd'); for (let q = 1; q < 5; q++) rect(x + (9 + d * 26) * u, y - 19 * u + q * 4 * u, 18 * u, 0.8 * u, '#a9b1b3'); lights.push([x + (9 + d * 26) * u, y - 19 * u, 18 * u, 19 * u, '#ffcf80', 0.45]); }
            } else if (r < 0.8) { [0, 19, 38].forEach(o => { rect(x + o * u, y - 46 * u, 16 * u, 46 * u, '#c5cbca'); disc(x + (o + 8) * u, y - 46 * u, 8 * u, '#b2b9b8'); }); }
            else { rect(x + 12 * u, y - 42 * u, 3 * u, 42 * u, '#7b858a'); rect(x + 34 * u, y - 42 * u, 3 * u, 42 * u, '#7b858a'); rr(x + 4 * u, y - 66 * u, 42 * u, 26 * u, 6 * u, '#9fb1b8'); }
        } else if (st === 3) {
            if (r < 0.28) poly('#a65a35', [[x - 20 * u, y], [x + 4 * u, y - 30 * u], [x + 70 * u, y - 31 * u], [x + 100 * u, y]]);
            else if (r < 0.52) {
                c.strokeStyle = '#6f6a66'; c.lineWidth = 1.7 * u; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 7 * u, y - 48 * u); c.lineTo(x + 14 * u, y); c.moveTo(x + 3 * u, y - 20 * u); c.lineTo(x + 11 * u, y - 20 * u); c.stroke();
                for (let q = 0; q < 8; q++) { const a = clock * 1.4 + q * Math.PI / 4; poly('#d9d6cf', [[x + 7 * u, y - 48 * u], [x + 7 * u + Math.cos(a) * 15 * u, y - 48 * u + Math.sin(a) * 15 * u], [x + 7 * u + Math.cos(a + 0.32) * 14 * u, y - 48 * u + Math.sin(a + 0.32) * 14 * u]]); }
                rr(x + 22 * u, y - 13 * u, 25 * u, 13 * u, 2 * u, '#a7b0b2');
            } else gum(x, y, u * 0.8, '#7f8a55');
        } else if (st === 4) {
            const cols = ['#c4532f', '#2f6f9a', '#d9a13b', '#4b8060', '#8a8f94'];
            for (let a = 0; a < 4; a++) for (let b = 0; b < 1 + Math.floor(hash(i * 7 + a, 3) * 4); b++) rect(x + a * 27 * u, y - (b + 1) * 11 * u, 26 * u, 10.3 * u, cols[Math.floor(hash(i * 9 + a, b) * 5)]);
        } else if (st === 5) {
            const lit = !UF.S.done.dark;
            for (let b = 0; b < 3; b++) {
                const w = (30 + hash(i, b) * 26) * u, h = (50 + hash(i, b + 5) * 74) * u, bx = x + b * 52 * u;
                rect(bx, y - h, w, h, b % 2 ? '#1a2130' : '#202a3b');
                for (let q = 0; q < h / (9 * u) - 1; q++) for (let p = 0; p < w / (8 * u) - 1; p++) if (hash(i * 13 + b * 5 + p, q) > (lit ? 0.55 : 0.97)) lights.push([bx + (4 + p * 8) * u, y - h + (5 + q * 9) * u, 4 * u, 4 * u, lit ? '#ffd98a' : '#c5dc2e', 0.7]);
            }
        }
    }
    const SIGNS = [null,
        [['FREE CHAIR'], ['GARAGE SALE', 'STILL'], ['SLOW DOWN', 'KIDS & DAVE'], ['LEMONS $2']],
        [['TYRES'], ['PIES 24 HRS'], ['SMASH REPAIRS'], ['PALLETS', 'NO QUESTIONS'], ['FORKLIFT', 'HAS RIGHT OF WAY']],
        [['LAST PIES', '280 km'], ['WAGGA 412', 'WAGGA 412'], ['NO TOLL', 'NO ROAD'], ['BIG PRAWN', 'NEXT LEFT'], ['ARE YOU SURE', 'YOU LOCKED IT'], ['DROWSY?', 'DUBBO']],
        [['PORT ACCESS'], ['THIS WAY UP'], ['DECLARE', 'YOUR FRUIT'], ['NO CRUISE SHIPS', 'IN THIS LANE']],
        [['HUMANS: USE', 'OTHER ROAD'], ['YOU ARE BEING', 'DELIVERED'], ['SMILE. OR DO NOT.'], ['ALL LANES', 'AGREE']]];
    function near(st, x, y, i) {
        const r = hash(i, 60 + st), list = SIGNS[st];
        if (r > 0.86) { const l = list[Math.floor(hash(i, 61) * list.length)]; board(x, y, l, st === 3 ? '#0a6b43' : st === 5 ? '#c5dc2e' : '#f4f1e6', st === 3 ? '#ffffff' : '#20262b'); return; }
        if (st === 1) {
            if (r < 0.35) { rect(x + 3 * u, y - 14 * u, 2.4 * u, 14 * u, '#7a5a40'); rr(x - 2 * u, y - 21 * u, 13 * u, 8 * u, 2 * u, '#b9432f'); }
            else if (r < 0.6) { for (let q = 0; q < 8; q++) rect(x + q * 7 * u, y - 13 * u, 5 * u, 13 * u, '#eee7d8'); }
            else gum(x, y + 1 * u, u * 1.1, '#54794c');
        } else if (st === 2) {
            if (r < 0.4) for (let q = 0; q < 1 + r * 9; q++) { rect(x, y - (q + 1) * 5 * u, 28 * u, 3.6 * u, '#b98a58'); rect(x, y - (q + 1) * 5 * u + 3.6 * u, 28 * u, 1.4 * u, '#7d5a34'); }
            else if (r < 0.65) { poly('#f26a1b', [[x, y], [x + 5 * u, y - 15 * u], [x + 8 * u, y - 15 * u], [x + 13 * u, y]]); rect(x + 3 * u, y - 9 * u, 7 * u, 3 * u, '#fff'); }
        } else if (st === 3) {
            if (r < 0.25) { rect(x + 12 * u, y - 20 * u, 2.4 * u, 20 * u, '#74797d'); c.save(); c.translate(x + 13 * u, y - 31 * u); c.rotate(Math.PI / 4); rect(-10 * u, -10 * u, 20 * u, 20 * u, '#1d1d1b'); rect(-8.8 * u, -8.8 * u, 17.6 * u, 17.6 * u, '#f5c518'); c.restore(); roo(x + 13 * u, y - 25 * u, u * 0.55); }
            else if (r < 0.34) roo(x, y + 2 * u, u * 1.3);
            else for (let q = 0; q < 3; q++) disc(x + q * 17 * u, y, (4 + hash(i, q) * 4) * u, '#94925a');
        } else if (st === 4) { if (r < 0.3) { rect(x, y - 13 * u, 9 * u, 13 * u, '#3b4146'); rect(x - 2 * u, y - 15 * u, 13 * u, 3 * u, '#24292d'); } }
        else if (st === 5 && r < 0.5) { rect(x, y - 38 * u, 2.4 * u, 38 * u, '#48535c'); rect(x - 7 * u, y - 39 * u, 16 * u, 2.6 * u, '#48535c'); if (!UF.S.done.dark) lights.push([x - 7 * u, y - 36.5 * u, 16 * u, 2 * u, '#e9ff70', 1]); }
    }
    function roo(x, y, s) {
        c.fillStyle = '#3a2a1f'; c.beginPath(); c.ellipse(x, y - 9 * s, 6 * s, 8 * s, 0.5, 0, 7); c.fill();
        disc(x + 6 * s, y - 20 * s, 3 * s, '#3a2a1f'); rect(x + 4.4 * s, y - 27 * s, 1.5 * s, 6 * s, '#3a2a1f'); rect(x + 6.8 * s, y - 27 * s, 1.5 * s, 6 * s, '#3a2a1f'); rect(x + 2 * s, y - 19 * s, 3.4 * s, 9 * s, '#3a2a1f');
        c.strokeStyle = '#3a2a1f'; c.lineWidth = 2.3 * s; c.beginPath(); c.moveTo(x - 4 * s, y - 5 * s); c.quadraticCurveTo(x - 13 * s, y - 1 * s, x - 17 * s, y); c.moveTo(x, y - 2 * s); c.lineTo(x + 6 * s, y); c.stroke();
    }

    /* ------------------------------ port and sky */
    function port(S, gy) {
        const sea = gy - 19 * u;
        rect(0, sea, W, 20 * u, '#3f7d95');
        for (let i = 0; i < 18; i++) rect(((hash(i, 71) * W * 1.1 - dist * 0.1 + clock * 4) % (W * 1.1) + W * 1.1) % (W * 1.1) - 20, sea + 3 * u + hash(i, 72) * 14 * u, 18 * u, 1 * u, 'rgba(255,255,255,.4)');
        const n = Math.min(3, Math.ceil(S.own.ship / 6));
        for (let i = 0; i < n; i++) {
            const span = W + 420 * u, x = ((i * span / 3 + clock * (7 + i * 2) - dist * 0.06) % span + span) % span - 220 * u, y = sea + (5 + i * 4) * u;
            c.save(); c.translate(x, y + Math.sin(clock + i) * u); c.scale(u * 0.95, u * 0.95);
            const cols = ['#c4532f', '#2f6f9a', '#d9a13b', '#4b8060', '#e8e5dc'];
            for (let a = 0; a < 9; a++) for (let b = 0; b < 2 + Math.floor(hash(a, i) * 3); b++) rect(26 + a * 14, -10 - b * 7, 13, 6.4, cols[Math.floor(hash(a * 3 + b, i) * 5)]);
            rect(6, -38, 15, 30, '#f2efe8'); rect(8, -34, 11, 4, '#355'); rect(10, -45, 6, 8, '#f26a1b');
            poly('#22384f', [[0, -10], [170, -10], [158, 6], [9, 6]]); rect(4, 1, 157, 2.5, '#f26a1b');
            c.restore();
        }
        layer(0.18, 420, 77, x => {
            c.strokeStyle = '#d8692a'; c.lineWidth = 3 * u; c.beginPath(); c.moveTo(x, gy); c.lineTo(x + 6 * u, gy - 76 * u); c.moveTo(x + 34 * u, gy); c.lineTo(x + 28 * u, gy - 76 * u); c.moveTo(x - 46 * u, gy - 72 * u); c.lineTo(x + 58 * u, gy - 72 * u); c.moveTo(x + 17 * u, gy - 96 * u); c.lineTo(x - 42 * u, gy - 72 * u); c.moveTo(x + 17 * u, gy - 96 * u); c.lineTo(x + 54 * u, gy - 72 * u); c.stroke();
            const q = (Math.sin(clock * 0.5 + x * 0.001) + 1) / 2; c.lineWidth = 1 * u; c.beginPath(); c.moveTo(x - 24 * u, gy - 72 * u); c.lineTo(x - 24 * u, gy - (60 - q * 32) * u); c.stroke(); rect(x - 36 * u, gy - (60 - q * 32) * u, 25 * u, 9 * u, '#2f6f9a');
        });
    }
    function sky2(S, gy) {
        const planes = Math.min(3, Math.ceil(S.own.plane / 5)), span = W + 300 * u;
        if (S.stage === 4 || !S.own.drone) for (let i = 0; i < planes; i++) {
            const x = ((i * 0.41 * span + clock * (38 + i * 11)) % span) - 140 * u, y = gy * (0.14 + i * 0.13);
            c.save(); c.translate(x, y); c.scale(u * (0.85 - i * 0.15), u * (0.85 - i * 0.15));
            rr(0, -6, 88, 12, 6, '#f3f4f2'); poly('#f26a1b', [[2, -4], [-8, -22], [6, -22], [20, -4]]); poly('#c9ced1', [[36, 2], [20, 17], [32, 17], [58, 2]]); rect(76, -4, 7, 3, '#37506a'); rect(22, 0, 48, 2, '#f26a1b');
            c.restore();
        }
        if (S.own.drone) {
            const n = Math.min(34, 6 + S.own.drone);
            for (let i = 0; i < n; i++) {
                const sp = 60 + hash(i, 81) * 90, x = ((hash(i, 82) * (W + 60) + clock * sp) % (W + 60)) - 30, y = gy * (0.08 + hash(i, 83) * 0.62) + Math.sin(clock * 2 + i) * 3 * u, s = (0.6 + hash(i, 84) * 0.7) * u;
                rect(x - 9 * s, y, 18 * s, 1.6 * s, '#8d9ba6'); const f = Math.sin(clock * 40 + i) * 5 * s; rect(x - 9 * s - f / 2, y - 2 * s, Math.abs(f) + 2 * s, 1 * s, '#c9d4db'); rect(x + 9 * s - f / 2, y - 2 * s, Math.abs(f) + 2 * s, 1 * s, '#c9d4db');
                rect(x - 3.5 * s, y + 1.6 * s, 7 * s, 5.5 * s, '#c98f55'); lights.push([x - 1 * s, y - 0.5 * s, 2.4 * s, 2.4 * s, '#d8ff3e', 1]);
            }
        }
    }

    /* ------------------------------ vehicles, drawn facing right with the front near x>0 */
    let flipped = false;
    /* Lettering that still reads the right way on a truck coming towards us. */
    function words(s, x, y, w) {
        c.save(); c.translate(x, y); if (flipped) c.scale(-1, 1); c.fillText(s, 0, 0, w); c.restore();
    }
    function trailer(x, w, h, text) {
        rect(x, -h - 12, w, h, '#f4f4ef'); rect(x, -24, w, 6, '#f26a1b'); rect(x, -h - 12, w, 2, '#d7d8d2'); rect(x, -13, w, 3, '#454b50');
        for (let q = 1; q < w / 22; q++) rect(x + q * 22, -h - 10, 0.8, h - 14, '#dcddd7');
        if (text) { c.fillStyle = '#14263f'; c.font = '700 13px Bahnschrift, "Roboto Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; words(text, x + w / 2, -h / 2 - 17, w - 10); }
        wheel(x + 14, -8, 8); wheel(x + 32, -8, 8);
       
    }
    function cab(x, col) {
        poly(col, [[x, -14], [x, -58], [x + 26, -58], [x + 36, -38], [x + 40, -34], [x + 40, -14]]);
        poly('#31506b', [[x + 16, -53], [x + 26, -53], [x + 34, -37], [x + 16, -37]]); rect(x, -21, 40, 4, '#fff'); rect(x + 37, -23, 4, 6, '#fff3bf'); rect(x + 1, -66, 14, 8, col); rect(x + 38, -14, 5, 4, '#aeb6bb');
        wheel(x + 28, -8, 8);
    }
    function vehicle(kind, mine) {
        // returns the x of the front bumper
        const t = mine ? '' : null;
        if (kind === 'ute') {
            const can = UF.S.done.canopy;
            rr(-4, -30, 100, 20, 5, '#3f7fa6'); poly('#3f7fa6', [[40, -29], [47, -48], [70, -48], [81, -29]]); poly('#cfe4ec', [[52, -45], [59, -45], [59, -31], [47, -31]]); poly('#cfe4ec', [[62, -45], [68, -45], [77, -31], [62, -31]]);
            if (can) rr(-4, -49, 44, 21, 3, '#e8ebea'); else { rect(-4, -33, 44, 4, '#33698a'); box(8, -38, 7); box(25, -37, 6); if (UF.S.done.trolley) box(15, -49, 6); }
            rect(92, -26, 4, 5, '#fff3bf'); rect(-4, -26, 3, 6, '#d2352b'); rect(60, -25, 7, 2, '#28546f');
            if (UF.S.done.magnet) { rr(48, -26, 24, 9, 1.5, '#fff'); rect(50, -23, 20, 3, '#f26a1b'); }
            wheel(16, -9, 9); wheel(76, -9, 9);
            return 96;
        }
        if (kind === 'van') { rr(0, -46, 88, 36, 7, '#f4f4ef'); poly('#f4f4ef', [[60, -46], [78, -46], [96, -26], [96, -11], [60, -11]]); poly('#31506b', [[68, -42], [77, -42], [90, -27], [68, -27]]); rect(0, -22, 96, 5, '#f26a1b'); rect(93, -21, 4, 6, '#fff3bf'); wheel(18, -8, 8); wheel(76, -8, 8); return 97; }
        if (kind === 'rigid') { trailer(0, 86, 46, mine ? 'UNIVERSAL' : ''); cab(90, '#f26a1b'); return 131; }
        if (kind === 'semi') { trailer(0, 150, 50, 'UNIVERSAL FREIGHT'); cab(158, '#f26a1b'); wheel(150, -8, 8); return 199; }
        if (kind === 'roadtrain') { trailer(-338, 158, 50, 'UNIVERSAL FREIGHT'); rect(-180, -12, 14, 3, '#454b50'); trailer(-168, 158, 50, 'CARGOOFFICE'); rect(-10, -12, 14, 3, '#454b50'); trailer(2, 150, 50, 'UNIVERSAL FREIGHT'); cab(160, '#f26a1b'); wheel(152, -8, 8); return 201; }
        if (kind === 'rig') {
            rr(0, -56, 190, 44, 12, '#dfe6e9'); poly('#dfe6e9', [[170, -56], [184, -52], [206, -22], [204, -12], [170, -12]]); rect(8, -26, 186, 3, '#c5dc2e');
            c.fillStyle = '#26333d'; c.font = '700 13px Bahnschrift, "Roboto Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; words('CARGOOFFICE', 90, -41, 150);
            const look = Math.sin(clock * 0.7) * 3; rr(178, -40, 20, 7, 3, '#11181d'); disc(188 + look, -36.5, 2.4, '#d8ff3e');
            if (!(UF.S.done.noroad)) { wheel(26, -8, 8); wheel(46, -8, 8); wheel(166, -8, 8); } else { c.globalAlpha = 0.5; rect(12, -9, 176, 3, '#d8ff3e'); c.globalAlpha = 1; }
            return 206;
        }
        return 0;
    }
    function hero(S, gone) {
        const kind = S.stage === 1 ? 'ute' : S.stage === 2 ? (S.own.rigid ? 'rigid' : S.own.van ? 'van' : 'ute') : S.stage === 3 ? (S.own.roadtrain ? 'roadtrain' : 'semi') : S.stage === 4 ? 'roadtrain' : S.own.rig ? 'rig' : 'roadtrain';
        const f = vehicle(kind, true);
        if (S.flags.ibis && kind !== 'ute') ibis(kind === 'roadtrain' ? 60 : 40, kind === 'rig' ? -56 : kind === 'van' ? -46 : kind === 'rigid' ? -58 : -62);
        return f;
    }
    function ibis(x, y) {
        c.strokeStyle = '#2b2b2b'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - 2, y); c.lineTo(x - 1, y - 7); c.moveTo(x + 3, y); c.lineTo(x + 2, y - 7); c.stroke();
        c.fillStyle = '#efece2'; c.beginPath(); c.ellipse(x, y - 11, 9, 5.4, -0.15, 0, 7); c.fill(); rect(x - 5, y - 13, 8, 5, '#f26a1b');
        c.strokeStyle = '#222'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(x + 7, y - 13); c.quadraticCurveTo(x + 11, y - 18, x + 9, y - 22); c.stroke(); disc(x + 9.5, y - 23, 2.7, '#222');
        const peck = Math.sin(clock * 1.7) > 0.93 ? 4 : 0; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 11, y - 23); c.quadraticCurveTo(x + 18, y - 22 + peck, x + 19, y - 15 + peck); c.stroke();
    }
    function nephew(x, y, n) {
        for (let i = 0; i < n; i++) {
            c.save(); c.translate(x - i * 58 * u, y); c.scale(u, u);
            c.strokeStyle = ['#b9432f', '#2f6f9a', '#4b8060'][i]; c.lineWidth = 2.2; c.beginPath(); c.moveTo(0, -8); c.lineTo(9, -21); c.lineTo(23, -21); c.lineTo(30, -8); c.moveTo(9, -21); c.lineTo(14, -9); c.lineTo(23, -21); c.moveTo(22, -26); c.lineTo(26, -14); c.stroke();
            wheel(0, -8, 8); wheel(30, -8, 8);
            const p = dist * 0.1 + i; c.strokeStyle = '#2d3a48'; c.lineWidth = 3; c.beginPath(); c.moveTo(9, -25); c.lineTo(15 + Math.cos(p) * 2, -17 + Math.sin(p) * 2); c.lineTo(13 + Math.cos(p) * 4, -9 + Math.sin(p) * 4); c.moveTo(9, -25); c.lineTo(15, -40); c.lineTo(23, -29); c.stroke();
            disc(17, -45, 4.6, '#d9a880'); c.fillStyle = '#f26a1b'; c.beginPath(); c.arc(17, -46, 5.2, Math.PI, 0); c.fill(); box(2, -36, 6);
            c.restore();
        }
    }
    function smoko(x, y) {
        c.save(); c.translate(x, y); c.scale(u, u);
        rect(0, -17, 30, 3, '#8a6a45'); rect(3, -14, 2.5, 14, '#8a6a45'); rect(25, -14, 2.5, 14, '#8a6a45'); rr(8, -29, 11, 12, 3, '#b9c1c5'); rect(18, -26, 5, 2, '#b9c1c5'); rect(21, -21, 6, 4, '#d9a06a');
        for (let i = 0; i < 3; i++) { const t = (clock * 0.7 + i / 3) % 1; c.globalAlpha = 0.6 * (1 - t); disc(13 + Math.sin(t * 6 + i) * 3, -32 - t * 26, 2 + t * 5, '#fff'); }
        c.restore(); c.globalAlpha = 1;
    }
    function boxesFly(dt, ry) {
        for (let i = boxes.length - 1; i >= 0; i--) {
            const b = boxes[i];
            b.t += dt; b.vy += 420 * dt; b.x += (b.vx - speed * 0.72) * dt; b.y += b.vy * dt * u; b.r += dt * 5;
            const floor = ry - 5 * u;
            if (b.y > floor && b.vy > 0) { b.y = floor; b.vx = 0; b.vy = 0; b.r = 0; }
            if (b.x < -20 || b.t > 6) { boxes.splice(i, 1); continue; }
            box(b.x, b.y, b.s, b.r);
        }
    }

    /* ---------------------------------------------------------------- planetary freight */
    function orbit(S, D, dt) {
        rect(0, 0, W, H, '#05070f');
        stars.forEach(s => { c.globalAlpha = 0.35 + 0.4 * Math.sin(clock + s[3]); disc(s[0] * W, s[1] * H, s[2] * u, '#fff'); });
        c.globalAlpha = 1;
        const gone = UF.clamp((Math.log10(Math.max(1e11, S.planet.gone)) - 13) / (Math.log10(UF.EARTH) - 13), 0, 1);
        const done = S.planet.gone >= UF.EARTH, R = Math.max(H * 1.7, W * 0.7), cx = W / 2, cy = H * 0.62 + R;
        // the sun, slowly acquiring a tarp
        disc(W * 0.9, H * 0.2, 19 * u, '#fff3c4');
        const tarp = Math.min(1, S.own.power / 60); c.save(); c.translate(W * 0.9, H * 0.2);
        for (let i = 0; i < 34 * tarp; i++) { const a = i * 2.4 + clock * 0.05, r = (22 + (i % 5) * 4.5) * u; rect(Math.cos(a) * r - 3 * u, Math.sin(a) * r * 0.8 - 2 * u, 7 * u, 4 * u, '#e0a458'); } c.restore();
        if (done) {
            // Earth, palletised
            const s = H * 0.34, px = W / 2, py = H * 0.53, a = Math.sin(clock * 0.25) * 0.1;
            c.save(); c.translate(px, py); c.rotate(a); cube(s); c.restore();
        } else {
            const g = c.createRadialGradient(cx, cy, R * 0.97, cx, cy, R * 1.05); g.addColorStop(0, 'rgba(120,190,255,.55)'); g.addColorStop(1, 'rgba(120,190,255,0)');
            disc(cx, cy, R * 1.05, g); disc(cx, cy, R, '#1f5f93');
            c.save(); c.beginPath(); c.arc(cx, cy, R, 0, 7); c.clip();
            const spin = clock * 0.006;
            for (let i = 0; i < 26; i++) { const a = -Math.PI / 2 + ((hash(i, 91) + spin) % 1 - 0.5) * 2.4, r = R * (0.8 + hash(i, 92) * 0.19); c.fillStyle = i % 3 ? '#4d8a55' : '#b0905a'; c.beginPath(); c.ellipse(cx + Math.cos(a) * r, cy + Math.sin(a) * r, (30 + hash(i, 93) * 60) * u, (9 + hash(i, 94) * 13) * u, a + Math.PI / 2, 0, 7); c.fill(); }
            // boxes replace the ground
            const cell = 15 * u;
            for (let y = H * 0.6; y < H; y += cell * 0.8) for (let x = -((clock * 2) % cell); x < W; x += cell) {
                const q = Math.floor((x + clock * 2) / cell + 0.5), w = Math.floor(y / (cell * 0.8));
                if (hash(q, w) < gone && Math.hypot(x - cx, y - cy) < R - 4) { rect(x, y, cell - 1.4, cell * 0.8 - 1.4, hash(q, w + 50) > 0.5 ? '#c98f55' : '#b87d45'); rect(x + cell * 0.4, y, cell * 0.16, cell * 0.8 - 1.4, '#f0d9a8'); }
            }
            c.restore();
        }
        // elevators and the ring of warehouses
        const n = Math.min(9, 1 + Math.floor(S.own.lift / 8)), ringY = H * 0.17;
        c.strokeStyle = 'rgba(200,214,255,.35)'; c.lineWidth = 1.4 * u; c.beginPath(); c.ellipse(cx, ringY + R * 0.9, W * 0.95, R * 0.9, 0, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
        if (!done) for (let i = 0; i < n; i++) {
            const x = W * ((i + 0.5) / n) * 0.86 + W * 0.05, dx = (x - cx) / R, by = cy - Math.sqrt(Math.max(0, 1 - dx * dx)) * R, ex = (x - cx) / (W * 0.95), ty = ringY + R * 0.9 - Math.sqrt(Math.max(0, 1 - ex * ex)) * R * 0.9;
            c.strokeStyle = 'rgba(230,236,255,.7)'; c.lineWidth = 1.2 * u; c.beginPath(); c.moveTo(x, by + 3 * u); c.lineTo(x, ty); c.stroke();
            for (let k = 0; k < 4; k++) { const t = (clock * (0.16 + hash(i, 2) * 0.1) + k / 4 + hash(i, 3)) % 1; box(x, lerp(by, ty, t), 4 * u); }
            rr(x - 17 * u, ty - 8 * u, 34 * u, 13 * u, 2 * u, '#c9d0dc'); rect(x - 17 * u, ty - 1 * u, 34 * u, 3 * u, '#f26a1b');
            rect(x - 7 * u, by - 3 * u, 14 * u, 7 * u, '#8d96a8');
        }
    }
    function cube(s) {
        const a = s * 0.9, b = s * 0.45;
        poly('#dba56b', [[0, -s], [a, -s + b], [0, -s + 2 * b], [-a, -s + b]]);
        poly('#c98f55', [[-a, -s + b], [0, -s + 2 * b], [0, s], [-a, s - b]]);
        poly('#a9713b', [[a, -s + b], [0, -s + 2 * b], [0, s], [a, s - b]]);
        poly('#f26a1b', [[-a * 0.58, -s + b * 0.42], [-a * 0.42, -s + b * 0.58 - b * 0.32], [a * 0.58, -s + b * 1.42 - 0.16 * b], [a * 0.42, -s + b * 1.58]]);
        poly('#c14c08', [[a * 0.42, -s + b * 1.58], [a * 0.58, -s + b * 1.42], [a * 0.58, -s + b * 2.1], [a * 0.42, -s + b * 2.26]]);
        c.save(); c.transform(1, 0.5, 0, 1, -a * 0.86, 0.02 * s); rr(0, 0, a * 0.6, s * 0.42, 1, '#fdf9ee');
        for (let i = 0; i < 9; i++) rect(a * (0.06 + i * 0.055), s * 0.06, a * (i % 3 ? 0.018 : 0.034), s * 0.17, '#222');
        rect(a * 0.06, s * 0.28, a * 0.44, s * 0.03, '#555'); rect(a * 0.06, s * 0.34, a * 0.3, s * 0.03, '#555'); c.restore();
    }

    /* ---------------------------------------------------------------- interstellar */
    function space(S, D, dt) {
        rect(0, 0, W, H, '#000');
        stars.forEach(s => { c.globalAlpha = 0.25; disc(s[0] * W, s[1] * H, s[2] * 0.7 * u, '#fff'); });
        c.globalAlpha = 1;
        const cx = W / 2, cy = H * 0.52, RX = Math.min(W * 0.46, H * 2.3), RY = H * 0.44, spin = clock * 0.012;
        const f = S.finale.on ? 1 : D.found || 0, ret = S.finale.gone.returns ? 0 : S.star.ret;
        const glow = c.createRadialGradient(cx, cy, 0, cx, cy, RY * 1.1); glow.addColorStop(0, 'rgba(255,196,120,' + (0.16 + f * 0.25) + ')'); glow.addColorStop(1, 'rgba(255,196,120,0)');
        c.save(); c.translate(cx, cy); c.scale(1.9, 1); c.translate(-cx, -cy); c.fillStyle = glow; c.fillRect(cx - RY * 1.2, cy - RY * 1.2, RY * 2.4, RY * 2.4); c.restore();
        const pos = p => [cx + Math.cos(p[1] + spin) * p[0] * RX, cy + Math.sin(p[1] + spin) * p[0] * RY + p[2] * H];
        galaxy.forEach((p, i) => {
            const q = pos(p), mine = p[0] < f * 1.04 - 0.02 + (p[4] - 0.5) * 0.12;
            if (mine && S.finale.gone.dcs && p[4] > 0.12) return;
            if (mine) { const back = p[4] < ret; const s = (1.3 + p[3]) * u; rect(q[0] - s, q[1] - s * 0.8, s * 2, s * 1.6, back ? '#8fd0ff' : p[4] > 0.6 ? '#ffb454' : '#d98f43'); }
            else { c.globalAlpha = 0.55 + 0.3 * Math.sin(clock * 2 + i); disc(q[0], q[1], p[3] * 0.75 * u, '#dfe6ff'); c.globalAlpha = 1; }
        });
        // couriers in flight between stars, and the Returns coming the other way
        if (!S.finale.gone.star) {
            const n = Math.min(70, 8 + Math.log10(Math.max(1, S.star.n)) * 2.6);
            for (let i = 0; i < n; i++) {
                const life = 2.2 + hash(i, 7) * 2, t = (clock / life + hash(i, 8)) % 1, cyc = Math.floor(clock / life + hash(i, 8));
                const lim = Math.max(8, Math.floor(galaxy.length * Math.min(1, f + 0.06))), a = galaxy[Math.floor(hash(i + cyc * 7, 9) * lim * 0.8)], b = galaxy[Math.floor(hash(i + cyc * 7, 10) * lim)];
                const A = pos(a), B = pos(b), back = hash(i, 11) < ret, k = back ? 1 - t : t, x = lerp(A[0], B[0], k), y = lerp(A[1], B[1], k), L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, d = (back ? 1 : -1) * 9 * u;
                c.strokeStyle = back ? '#8fd0ff' : '#ffe0b0'; c.lineWidth = 1.5 * u; c.globalAlpha = Math.sin(t * Math.PI);
                c.beginPath(); c.moveTo(x, y); c.lineTo(x + (B[0] - A[0]) / L * d, y + (B[1] - A[1]) / L * d); c.stroke();
            }
            c.globalAlpha = 1;
        }
        // disputes
        if (ret > 0.01 && !S.finale.on && rnd() < dt * (1 + ret * 14) && flash.length < 14) { const p = galaxy[Math.floor(rnd() * galaxy.length * Math.max(0.05, f))]; const q = pos(p); flash.push({px: q[0], py: q[1], t: 0}); }
        for (let i = flash.length - 1; i >= 0; i--) {
            const o = flash[i]; o.t += dt; if (o.t > 0.6) { flash.splice(i, 1); continue; }
            c.globalAlpha = 1 - o.t / 0.6; c.strokeStyle = '#fff'; c.lineWidth = 1.4 * u; c.beginPath(); c.arc(o.px === undefined ? o.x * W : o.px, o.py === undefined ? o.y * H : o.py, o.t * 26 * u, 0, 7); c.stroke(); c.globalAlpha = 1;
        }
    }

    function parcel() {
        rect(0, 0, W, H, '#000');
        const g = c.createRadialGradient(W / 2, H * 0.6, 0, W / 2, H * 0.6, H * 0.9); g.addColorStop(0, 'rgba(255,200,130,.2)'); g.addColorStop(1, 'rgba(255,200,130,0)');
        c.fillStyle = g; c.fillRect(0, 0, W, H);
        c.save(); c.translate(W / 2, H * 0.54 + Math.sin(clock * 0.8) * 2 * u); cube(H * 0.27); c.restore();
    }
})();
