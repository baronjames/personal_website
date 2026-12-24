/* The map: the painted country, the paper atlas over the bits nobody has seen, and everything standing on it. */
(function () {
    'use strict';
    const FL = window.FL, D = FL.D, W = FL.W, R = FL.R, Art = FL.Art, UI = FL.UI, P = FL.P, K = P.K, U = D.UNITS;
    const Map2 = FL.Map = {}, cam = {x: 0, y: 0, z: 3}, on = {click() {}, hover() {}, info() {}};
    let cv, cx, S = null, ground = null, paper = null, px = null, base = null, code = null, tileI = null, dirty = true, raf = 0, lastAmb = 0, hover = -1, hoverHit = null, route = null, moving = {}, pan = null, was = 0, mini, mx, miniB, miniDirty = 0, clouds = null, floats = [];
    Map2.on = on; Map2.cam = cam;
    const FW = W.w * K, FH = W.h * K, dpr = () => window.devicePixelRatio || 1;
    const wait = Map2.wait = ms => { const k = UI.opts.speed; return !k || ms <= 0 ? Promise.resolve() : new Promise(r => setTimeout(r, ms / k)); };

    /* ---------------------------------------------------------------- getting ready */
    Map2.init = function () {
        cv = UI.$('map'); cx = cv.getContext('2d');
        code = new Uint8Array(K * K); tileI = new ImageData(K, K);
        new ResizeObserver(() => { Map2.size(); }).observe(cv);
        input();
        Art.changed = () => { dirty = true; Map2.kick(); };
        clouds = Art.canvas(384, 384);
        const c = clouds.getContext('2d'), I = c.createImageData(384, 384);
        for (let y = 0; y < 384; y++) for (let x = 0; x < 384; x++) { const w = (a, n) => a % n, n = FL.noise(w(x, 384) / 76.8 + (0), y / 96), e = Math.min(x, 383 - x, y, 383 - y) / 50, v = (n + FL.noise(x / 24, y / 24) * 0.35 - 0.86) * Math.min(1, e), a = v > 0 ? 34 : v > -0.05 && (x + y) % 2 ? 22 : 0; I.data[(y * 384 + x) * 4 + 3] = a; I.data[(y * 384 + x) * 4 + 2] = 20; }
        c.putImageData(I, 0, 0);
        addEventListener('resize', () => Map2.size());
        const watch = () => matchMedia('(resolution: ' + dpr() + 'dppx)').addEventListener('change', () => { Map2.size(); watch(); }, {once: true});
        try { watch(); } catch (e) { /* an old browser: resizing will do */ }
    };
    Map2.size = function () {
        if (!cv.clientWidth) return;
        // dragged to another monitor, or the browser was zoomed
        if (was && was !== dpr()) { const z = Math.max(1, Math.round(cam.z * dpr() / was)); cam.x += cv.width / cam.z / 2 - cv.width * dpr() / was / z / 2; cam.y += cv.height / cam.z / 2 - cv.height * dpr() / was / z / 2; cam.z = z; }
        was = dpr();
        const w = Math.round(cv.clientWidth * dpr()), h = Math.round(cv.clientHeight * dpr());
        if (cv.width !== w || cv.height !== h) { const mx = cam.x + cv.width / cam.z / 2, my = cam.y + cv.height / cam.z / 2, had = cv.width > 300; cv.width = w; cv.height = h; if (had) { cam.x = mx - w / cam.z / 2; cam.y = my - h / cam.z / 2; } keep(); }
        Map2.redraw();
    };
    Map2.focus = () => { if (cv && S && !document.activeElement?.closest?.('#modals')) cv.focus({preventScroll: true}); };
    const keep = function () { const w = cv.width / cam.z, h = cv.height / cam.z, m = 22; cam.x = w > FW + m * 2 ? (FW - w) / 2 : Math.max(-m, Math.min(FW + m - w, cam.x)); cam.y = h > FH + m * 2 ? (FH - h) / 2 : Math.max(-m, Math.min(FH + m - h, cam.y)); };
    const seen = (x, y) => x >= 0 && y >= 0 && x < W.w && y < W.h && !!S.fog[0][y * W.w + x];
    const layTile = function (x, y) {
        const k = P.tear(seen, x, y, code), d = tileI.data;
        for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const c = code[j * K + i], q = (j * K + i) * 4, b = ((y * K + j) * FW + x * K + i) * 4; if (c === 3) { d[q] = base[b]; d[q + 1] = base[b + 1]; d[q + 2] = base[b + 2]; d[q + 3] = 255; } else if (c === 2) { d[q] = 250; d[q + 1] = 244; d[q + 2] = 226; d[q + 3] = 255; } else { d[q] = d[q + 1] = 10; d[q + 2] = 20; d[q + 3] = c ? 92 : 0; } }
        px.putImageData(tileI, x * K, y * K);
        return k;
    };
    /* Paint everything for this game. tell gets progress from 0 to 1. */
    Map2.load = async function (state, tell) {
        S = null;
        const busy = new Uint8Array(W.w * W.h);
        Object.values(state.objs).forEach(o => { const x = o.t % W.w, y = (o.t / W.w) | 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < W.w && b < W.h) busy[b * W.w + a] = 1; } });
        const want = [Art.load('ground', {seed: state.seed, busy}, 99, {stay: true, once: true, tell: p => tell && tell(p * 0.8)}), Art.load('paper', null, 98)];
        const got = await Promise.all(want);
        ground = got[0].c;
        if (!base) { base = got[1].c.getContext('2d').getImageData(0, 0, FW, FH).data; }
        if (tell) tell(0.9);
        if (!paper) { paper = Art.canvas(FW, FH); px = paper.getContext('2d'); }
        S = state;
        for (let y = 0; y < W.h; y++) for (let x = 0; x < W.w; x++) layTile(x, y);
        moving = {}; route = null; hover = -1; floats = [];
        miniDirty = 1;
        if (tell) tell(1);
        Map2.size();
    };
    Map2.state = () => S;
    /* Tiles just seen for the first time. */
    Map2.reveal = function (list) {
        if (!S || !list || !list.length) return;
        const todo = new Set();
        list.forEach(t => { const x = t % W.w, y = (t / W.w) | 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (x + i >= 0 && y + j >= 0 && x + i < W.w && y + j < W.h) todo.add((y + j) * W.w + x + i); });
        todo.forEach(t => layTile(t % W.w, (t / W.w) | 0));
        miniDirty = 1; Map2.redraw();
    };
    let shown = null;
    /* Catch up with whatever the rules have revealed since last time. */
    Map2.sync = function () { if (!S) return; const F = S.fog[0]; if (!shown || shown.S !== S) { shown = {S, f: F.slice()}; return; } const l = []; for (let t = 0; t < F.length; t++) if (F[t] && !shown.f[t]) { shown.f[t] = 1; l.push(t); } Map2.reveal(l); };

    /* ---------------------------------------------------------------- where things are on the screen */
    const sx = nx => (nx - Math.round(cam.x)) * cam.z, sy = ny => (ny - Math.round(cam.y)) * cam.z;
    Map2.tileAt = (px2, py2) => { const x = Math.floor((px2 * dpr() / cam.z + Math.round(cam.x)) / K), y = Math.floor((py2 * dpr() / cam.z + Math.round(cam.y)) / K); return x < 0 || y < 0 || x >= W.w || y >= W.h ? -1 : y * W.w + x; };
    Map2.screenOf = t => ({x: sx((t % W.w) * K + 8) / dpr(), y: sy(((t / W.w) | 0) * K + 8) / dpr()});
    Map2.centre = function (t, fast) { const x = (t % W.w) * K + 8 - cv.width / cam.z / 2, y = ((t / W.w) | 0) * K + 8 - cv.height / cam.z / 2; if (fast || !UI.opts.speed) { cam.x = x; cam.y = y; pan = null; keep(); } else pan = {x, y}; Map2.redraw(); };
    Map2.inView = (t, m) => { const p = Map2.screenOf(t), k = m === undefined ? 70 : m; return p.x > k && p.y > k && p.x < cv.clientWidth - k && p.y < cv.clientHeight - k - 20; };
    Map2.zoom = function (z, ax, ay) { z = Math.max(1, Math.min(8, z)); if (z === cam.z) return; ax = ax === undefined ? cv.width / 2 : ax * dpr(); ay = ay === undefined ? cv.height / 2 : ay * dpr(); cam.x += ax / cam.z - ax / z; cam.y += ay / cam.z - ay / z; cam.z = z; pan = null; keep(); Map2.redraw(); };
    Map2.best = () => Math.max(2, Math.round(dpr() * (innerWidth < 760 ? 1.7 : 1.9)));

    /* ---------------------------------------------------------------- what's standing about */
    const lead = Map2.lead = a => { let b = null; a.forEach(q => { if (q && (!b || U[q.u].val * (U[q.u].wild ? 0.7 : 1) > U[b].val)) b = q.u; }); return b || 'ute'; };
    const liv = p => p >= 0 ? S.players[p].livery : 'none';
    const things = function () {
        const L = [], F = S.fog[0], vw = cv.width / cam.z, vh = cv.height / cam.z, inside = (x, y, m) => x > cam.x - m && y > cam.y - m && x < cam.x + vw + m && y < cam.y + vh + m;
        Object.values(S.places).forEach(q => { const p = W.byId[q.id]; if (!F[p.t]) return; const x = p.x * K + 8, y = p.y * K + (q.city ? 7 : 9); if (!inside(x, y, 70)) return; const s = Art.get(q.city ? 'city' : 'town', {id: q.city ? q.id : D.TOWNS[q.id].art, l: q.city ? liv(q.owner) : 'none'}, 8); L.push({s, x, y, t: p.t, k: 'place', q, z: y - 3}); if (!q.city && q.owner >= 0) { L.push({s: Art.get('flag', {l: liv(q.owner)}, 8), x: x + 11, y: y - 1, t: p.t, k: 'flag', z: y - 2}); } });
        Object.values(S.objs).forEach(o => {
            if (!F[o.t]) return;
            const x = (o.t % W.w) * K + 8, y = ((o.t / W.w) | 0) * K + 9;
            if (!inside(x, y, 40)) return;
            const n = FL.hash2(o.t, 7), dir = n < 0.5 ? 1 : 3;
            if (o.k === 'mob') { L.push({s: Art.get('truck', {u: o.u, l: 'none', dir}, 7), x, y: y + 1, t: o.t, k: 'mob', o, z: y}); if (o.n > 2 && !['nomad', 'header', 'haul', 'semi'].includes(o.u)) L.push({s: Art.get('truck', {u: o.u, l: 'none', dir}, 7), x: x + (dir === 1 ? -7 : 7), y: y - 5, t: o.t, k: 'mob', o, z: y - 1}); return; }
            const s = o.k === 'big' ? Art.get('big', {id: o.big}, 7) : o.k === 'stray' ? Art.get('truck', {u: o.unit, l: 'none', dir}, 7) : Art.get('obj', {id: o.k === 'load' ? o.res : o.k === 'park' ? o.unit : o.k, l: o.k === 'toll' ? liv(o.owner) : 'none'}, 7);
            L.push({s, x, y, t: o.t, k: 'obj', o, z: y, dim: (o.k === 'ruin' || o.k === 'pit') && o.done});
            if (o.guard && !o.done) L.push({s: Art.get('truck', {u: o.guard.u, l: 'none', dir: 3}, 7), x: x + 11, y: y + 4, t: o.t, k: 'guard', o, z: y + 1});
        });
        const now = performance.now();
        S.players.forEach(P2 => { if (P2.alive || !P2.i) R.heroes(S, P2.i).forEach(h => {
            const m = moving[h.id];
            if (P2.i && !m && !R.watching(S, 0, h.t)) return;
            let x = (h.t % W.w) * K + 8, y = ((h.t / W.w) | 0) * K + 9;
            if (m) { const f = Math.min(1, (now - m.t0) / m.ms); x = m.x0 + (m.x1 - m.x0) * f; y = m.y0 + (m.y1 - m.y0) * f; dirty = true; }
            const at = !m && W.placeAt[h.t] >= 0;
            if (at) { const k = R.herosAt(S, h.t).filter(q => q.owner === h.owner).indexOf(h); y += W.places[W.placeAt[h.t]].city ? 9 : 7; x += k * 9 - (k ? 4 : 0); }
            if (!inside(x, y, 40)) return;
            L.push({s: Art.get('truck', {u: lead(h.army), l: P2.livery, dir: h.dir || 0}, 9), x, y, t: h.t, k: 'hero', h, z: y + 4, sel: FL.G && FL.G.sel === h.id});
        }); });
        return L.sort((a, b) => a.z - b.z);
    };
    let list = [];
    /* What is under the pointer? Tall things can be clicked anywhere on them. */
    Map2.pick = function (ex, ey) {
        if (!S) return {t: -1};
        const nx = ex * dpr() / cam.z + Math.round(cam.x), ny = ey * dpr() / cam.z + Math.round(cam.y), t = Map2.tileAt(ex, ey);
        const hit = e => e.s && e.s.hit && e.s.hit(nx - Math.round(e.x) + e.s.ox, ny - Math.round(e.y) + e.s.oy);
        for (let i = list.length - 1; i >= 0; i--) { const e = list[i]; if (e.k === 'hero' && (hit(e) || Math.abs(nx - e.x) < 7 && Math.abs(ny - e.y) < 6)) return {t: e.t, hero: e.h}; }
        for (let i = list.length - 1; i >= 0; i--) { const e = list[i]; if (e.k !== 'hero' && hit(e)) return {t: e.t, place: e.q, obj: e.o, on: e.t === t}; }
        return {t};
    };

    /* ---------------------------------------------------------------- drawing */
    Map2.redraw = () => { dirty = true; Map2.kick(); };
    Map2.kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const frame = function (now) {
        raf = 0;
        if (!S || !cv.clientWidth || UI.$('game').hidden) return;
        if (pan) { const dx = pan.x - cam.x, dy = pan.y - cam.y; if (Math.hypot(dx, dy) < 1.2) { cam.x = pan.x; cam.y = pan.y; pan = null; } else { cam.x += dx * 0.24; cam.y += dy * 0.24; } keep(); dirty = true; }
        if (keys.size) { const v = 14 * 3 / cam.z; if (keys.has('ArrowLeft')) cam.x -= v; if (keys.has('ArrowRight')) cam.x += v; if (keys.has('ArrowUp')) cam.y -= v; if (keys.has('ArrowDown')) cam.y += v; pan = null; keep(); dirty = true; }
        if (now - lastAmb > 90) { lastAmb = now; dirty = true; }
        if (dirty) { dirty = false; Map2.draw(now); }
        raf = requestAnimationFrame(frame);
    };
    const spr = (s, x, y) => { cx.drawImage(s.c, sx(Math.round(x) - s.ox), sy(Math.round(y) - s.oy), s.w * cam.z, s.h * cam.z); };
    const rect = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(sx(x), sy(y), w * cam.z, h * cam.z); };
    const label = (t, x, y, size, fill, line, o) => { cx.font = (o && o.i ? 'italic ' : '') + (o && o.n ? '400 ' : '700 ') + Math.round(size * dpr()) + 'px "Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; if (o && o.sp && 'letterSpacing' in cx) cx.letterSpacing = o.sp * dpr() + 'px'; if (line) { cx.lineWidth = 3.4 * dpr(); cx.lineJoin = 'round'; cx.strokeStyle = line; cx.strokeText(t, x, y); } cx.fillStyle = fill; cx.fillText(t, x, y); if (o && o.sp && 'letterSpacing' in cx) cx.letterSpacing = '0px'; };
    const PRINT = [['WESTERN AUSTRALIA', 121.6, -27.2, 17, 7], ['NORTHERN TERRITORY', 133.4, -18.3, 15, 4], ['SOUTH AUSTRALIA', 134.9, -28.1, 14, 3], ['QUEENSLAND', 143.4, -24.3, 17, 7], ['NEW SOUTH WALES', 145.6, -32.1, 14, 4], ['VICTORIA', 144.3, -36.5, 12, 4], ['TASMANIA', 146.6, -42.4, 10, 1], ['Great Australian Bight', 130.5, -34.0, 13, 2, 1], ['Coral Sea', 151.6, -17.6, 14, 3, 1], ['Indian Ocean', 114.6, -37.0, 14, 3, 1], ['Tasman Sea', 153.4, -39.0, 13, 2, 1], ['Gulf of Carpentaria', 138.9, -14.6, 11, 1, 1], ['Nothing here', 125.2, -23.8, 11, 0, 1], ['Also nothing', 128.4, -26.9, 11, 0, 1], ['Here be camels', 137.6, -25.1, 11, 0, 1], ['Bring water', 123.2, -28.7, 11, 0, 1], ['Bring more water', 126.7, -21.4, 11, 0, 1], ['Barry’s place (ask first)', 141.8, -18.9, 10, 0, 1], ['Long straight bit', 127.4, -30.7, 10, 0, 1], ['Map ran out', 114.5, -13.0, 11, 0, 1], ['Dave says shortcut', 131.6, -24.6, 10, 0, 1], ['Good pies', 139.8, -32.2, 10, 0, 1]];
    const COLS = ['#8df06a', '#ffd84f', '#ffa24a', '#ff7f5a'];

    Map2.draw = function (now) {
        now = now || performance.now();
        const z = cam.z, vw = cv.width, vh = cv.height, F = S.fog[0], X = Math.round(cam.x), Y = Math.round(cam.y);
        cx.imageSmoothingEnabled = false;
        // the desk the atlas is lying on
        if (X < 0 || Y < 0 || X + vw / z > FW || Y + vh / z > FH) { cx.fillStyle = '#2b1d13'; cx.fillRect(0, 0, vw, vh); cx.fillStyle = 'rgba(0,0,0,.45)'; cx.fillRect(sx(3), sy(4), FW * z, FH * z); }
        const layer = c => cx.drawImage(c, 0, 0, FW, FH, -X * z, -Y * z, FW * z, FH * z);
        layer(ground);
        const x0 = Math.max(0, Math.floor(X / K)), y0 = Math.max(0, Math.floor(Y / K)), x1 = Math.min(W.w - 1, Math.ceil((X + vw / z) / K)), y1 = Math.min(W.h - 1, Math.ceil((Y + vh / z) / K));
        // sparkle on the water
        const tick = Math.floor(now / 380);
        for (let k = 0; k < 46; k++) { const u = Math.floor(FL.hash2(tick + k * 7, k) * (x1 - x0 + 1)) + x0, v = Math.floor(FL.hash2(k, tick + k * 3) * (y1 - y0 + 1)) + y0; if (!W.land[v * W.w + u] && F[v * W.w + u]) rect(u * K + (k * 5) % 13, v * K + (k * 11) % 14, k % 3 ? 2 : 3, 1, 'rgba(226,246,240,.5)'); }
        // roads under water
        Object.keys(S.closed).forEach(t => { if (S.closed[t] < S.week || !F[t]) return; const x = (t % W.w) * K, y = ((t / W.w) | 0) * K; if (x < X - 20 || y < Y - 20 || x > X + vw / z || y > Y + vh / z) return; for (let j = 0; j < K; j++) { const w = 7 + Math.round(3 * FL.hash2(+t, j >> 1) + Math.sin(now / 500 + j) * 0.8), dx = Math.abs(j - 7.5) > 6 ? 3 : 0; rect(x + 8 - w + dx, y + j, (w - dx) * 2, 1, j % 5 === (tick & 3) ? '#9fd0cf' : '#4b8ea5'); } rect(x + 3, y + 5, 10, 3, '#f3efe2'); rect(x + 3, y + 5, 2, 3, '#e8761f'); rect(x + 7, y + 5, 2, 3, '#e8761f'); rect(x + 11, y + 5, 2, 3, '#e8761f'); rect(x + 4, y + 8, 1, 4, '#5b5148'); rect(x + 11, y + 8, 1, 4, '#5b5148'); });
        // where the 1978 load might be
        const clue = R.clue(S, 0);
        if (clue) { cx.save(); cx.setLineDash([6 * dpr(), 5 * dpr()]); cx.lineWidth = 2.4 * dpr(); cx.strokeStyle = 'rgba(194,40,24,.85)'; cx.beginPath(); cx.ellipse(sx(clue.x * K + 8), sy(clue.y * K + 8), Math.max(14, (clue.r + 1) * K) * z, Math.max(14, (clue.r + 1) * K) * z, 0, 0, 7); cx.stroke(); cx.restore(); }
        list = things();
        list.forEach(e => {
            if (e.sel) { const p = (Math.sin(now / 260) + 1) / 2; cx.lineWidth = Math.max(1, z * 0.9); cx.strokeStyle = 'rgba(255,226,120,' + (0.55 + p * 0.45) + ')'; cx.beginPath(); cx.ellipse(sx(Math.round(e.x)), sy(Math.round(e.y)), (12 + p) * z, (7 + p * 0.6) * z, 0, 0, 7); cx.stroke(); }
            if (!e.s) return;
            if (e.dim) cx.globalAlpha = 0.62;
            spr(e.s, e.x, e.y);
            cx.globalAlpha = 1;
            if (e.k === 'hero') { const c = UI.livery(liv(e.h.owner)), hx = Math.round(e.x) + 5, hy = Math.round(e.y) - 17; rect(hx - 1, hy - 1, 2, 14, '#1b1510'); rect(hx, hy, 9, 6, '#1b1510'); rect(hx + 1, hy + 1, 7, 4, c.c); rect(hx + 1, hy + 1, 7, 1, c.l); }
        });
        // cloud shadows, going somewhere
        cx.save(); cx.beginPath(); cx.rect(sx(0), sy(0), FW * z, FH * z); cx.clip();
        const off = Math.floor(now / 160) % 768, C2 = 768;
        for (let i = Math.floor((X - off) / C2) - 1; i * C2 + off < X + vw / z; i++) for (let j = Math.floor((Y - off / 3) / C2) - 1; j * C2 + off / 3 < Y + vh / z; j++) cx.drawImage(clouds, sx(i * C2 + off), sy(Math.round(j * C2 + off / 3)), C2 * z, C2 * z);
        cx.restore();
        layer(paper);
        // printed on the atlas
        const pt = (lon, lat) => [W.px(lon) * K, W.py(lat) * K], hid = (nx, ny) => { const t = Math.floor(ny / K) * W.w + Math.floor(nx / K); return !F[t] && !F[t + 3] && !F[t - 3]; }, small = z / dpr() < 1.1;
        PRINT.forEach(q => { const p = pt(q[1], q[2]); if (small && q[3] < 12 || !hid(p[0], p[1])) return; const a = sx(p[0]), b = sy(p[1]); if (a < -300 || b < -40 || a > vw + 300 || b > vh + 40) return; label(q[0], a, b, q[3] * Math.min(1.5, Math.max(0.8, z / dpr() / 1.7)), q[5] ? 'rgba(70,92,104,.75)' : 'rgba(96,70,46,.42)', null, {i: q[5], n: q[5], sp: q[4]}); });
        // the plan
        if (route && route.tiles.length) {
            route.tiles.forEach((t, i) => {
                const x = (t % W.w) * K + 8, y = ((t / W.w) | 0) * K + 8, w = Math.min(3, route.weeks[i]), last = i === route.tiles.length - 1, c = COLS[w];
                if (last) { [-4, -3, -2, -1, 0, 1, 2, 3, 4].forEach(k => { rect(x + k - 1, y + k - 1, 4, 3, '#1b120a'); rect(x - k - 1, y + k - 1, 4, 3, '#1b120a'); }); [-4, -3, -2, -1, 0, 1, 2, 3, 4].forEach(k => { rect(x + k, y + k, 2, 1, c); rect(x - k, y + k, 2, 1, c); }); } else { rect(x - 2, y - 2, 5, 5, '#1b120a'); rect(x - 1, y - 1, 3, 3, c); }
            });
            route.tiles.forEach((t, i) => { const last = i === route.tiles.length - 1, n = route.weeks[i]; if (!last && route.weeks[i + 1] === n) return; const x = (t % W.w) * K + 8, y = ((t / W.w) | 0) * K + 8, txt = n ? '+' + n + ' wk' : last ? 'This week' : 'Week’s end'; label(txt, sx(x), sy(y - 11), 12, COLS[Math.min(3, n)], '#1b120a'); });
        }
        if (hover >= 0) { const x = (hover % W.w) * K, y = ((hover / W.w) | 0) * K; cx.lineWidth = Math.max(1, Math.round(dpr() * 1.2)); cx.strokeStyle = 'rgba(255,248,220,.6)'; cx.strokeRect(sx(x) + 0.5, sy(y) + 0.5, K * z - 1, K * z - 1); }
        // names
        Object.values(S.places).forEach(q => {
            const p = W.byId[q.id], known = F[p.t], x = sx(p.x * K + 8);
            let y = sy(p.y * K + 8);
            if (x < -120 || y < -60 || x > vw + 120 || y > vh + 60 || small && !q.city) return;
            const up = p.id === 'NCL' || p.id === 'GEE' ? -1 : 1;
            if (known) { const a = q.owner === 0 ? '#ffe9a8' : q.owner > 0 ? UI.livery(liv(q.owner)).l : '#fff8e6'; y += (up > 0 ? q.city ? 19 : 15 : -20) * z; label(p.name, x, y + (up > 0 ? 3 : 0) * dpr(), q.city ? 14 : 12, a, 'rgba(18,10,4,.92)', {n: !q.city}); } else { const r = (q.city ? 3 : 2) * z; cx.fillStyle = '#fbf3dc'; cx.strokeStyle = '#5b3a22'; cx.lineWidth = Math.max(1, z * 0.7); cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); cx.stroke(); label(p.name, x, y + (up > 0 ? 8 : -7) * z, q.city ? 13 : 11, '#4a2f1a', 'rgba(244,232,202,.8)', {n: !q.city, i: !q.city}); }
        });
        // little notes that float up
        floats = floats.filter(f => now - f.t0 < 1500);
        floats.forEach(f => { const k = (now - f.t0) / 1500; cx.globalAlpha = Math.min(1, 2.4 - k * 2.4); label(f.text, sx((f.t % W.w) * K + 8), sy(((f.t / W.w) | 0) * K - 12) - k * 34 * dpr(), 16, f.c || '#ffe9a8', '#1b120a'); cx.globalAlpha = 1; });
        if (mini) drawMini(now);
    };
    Map2.float = (t, text, c) => { if (!UI.opts.speed || !S || !S.fog[0][t]) return; const late = floats.filter(f => f.t === t).length; floats.push({t, text, c, t0: performance.now() + late * 420}); Map2.redraw(); };
    Map2.route = r => { route = r; Map2.redraw(); };
    /* Slide a truck from one tile to the next. */
    Map2.glide = async function (h, from, to, ms, follow) {
        const dx = to % W.w - from % W.w, dy = ((to / W.w) | 0) - ((from / W.w) | 0);
        for (let d = 0; d < 8; d++) if (W.DX[d] === Math.sign(dx) && W.DY[d] === Math.sign(dy)) h.dir = d;
        if (!UI.opts.speed) { if (follow) Map2.centre(to, true); Map2.redraw(); return; }
        ms = ms / UI.opts.speed;
        moving[h.id] = {x0: (from % W.w) * K + 8, y0: ((from / W.w) | 0) * K + 9, x1: (to % W.w) * K + 8, y1: ((to / W.w) | 0) * K + 9, t0: performance.now(), ms};
        if (follow && !Map2.inView(to, 120)) Map2.centre(to);
        Map2.redraw();
        await new Promise(r => setTimeout(r, ms));
        delete moving[h.id];
        Map2.redraw();
    };

    /* ---------------------------------------------------------------- the small one in the corner */
    Map2.mini = function (c) {
        mini = c; mx = c.getContext('2d'); miniB = Art.canvas(216, 200); c.width = 216; c.height = 200; miniDirty = 1;
        const go = e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * FW, y = (e.clientY - r.top) / r.height * FH; pan = null; cam.x = x - cv.width / cam.z / 2; cam.y = y - cv.height / cam.z / 2; keep(); Map2.redraw(); };
        c.onpointerdown = e => { c.setPointerCapture(e.pointerId); go(e); };
        c.onpointermove = e => { if (e.buttons) go(e); };
    };
    let miniAt = 0;
    const drawMini = function (now) {
        if (miniDirty && now - miniAt > 220) { miniDirty = 0; miniAt = now; const b = miniB.getContext('2d'); b.imageSmoothingEnabled = true; b.imageSmoothingQuality = 'medium'; b.clearRect(0, 0, 216, 200); b.drawImage(ground, 0, 0, 216, 200); b.drawImage(paper, 0, 0, 216, 200); }
        mx.drawImage(miniB, 0, 0);
        const F = S.fog[0], dot = (t, r, c) => { const x = (t % W.w) * 2 + 1, y = ((t / W.w) | 0) * 2 + 1; mx.fillStyle = '#120a05'; mx.fillRect(x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2); mx.fillStyle = c; mx.fillRect(x - r, y - r, r * 2, r * 2); };
        Object.values(S.places).forEach(q => { const t = W.byId[q.id].t; if (F[t] && (q.city || q.owner >= 0)) dot(t, q.city ? 3 : 2, q.owner >= 0 ? UI.livery(liv(q.owner)).c : '#d8cfb8'); });
        S.players.forEach(P2 => R.heroes(S, P2.i).forEach(h => { if (!P2.i || R.watching(S, 0, h.t)) { const x = (h.t % W.w) * 2 + 1, y = ((h.t / W.w) | 0) * 2 + 1; mx.fillStyle = '#fff'; mx.fillRect(x - 2, y - 2, 4, 4); mx.fillStyle = UI.livery(P2.livery).c; mx.fillRect(x - 1, y - 1, 2, 2); } }));
        const c = R.clue(S, 0); if (c) { mx.strokeStyle = '#c22818'; mx.lineWidth = 1.4; mx.beginPath(); mx.arc(c.x * 2 + 1, c.y * 2 + 1, Math.max(3, c.r * 2 + 2), 0, 7); mx.stroke(); }
        mx.strokeStyle = '#fff6d8'; mx.lineWidth = 1.5; mx.strokeRect(cam.x / 8, cam.y / 8, cv.width / cam.z / 8, cv.height / cam.z / 8);
    };
    Map2.stale = () => { miniDirty = 1; };
    /* The whole country on one sheet, for the atlas screen. */
    Map2.sheet = function (w, h) { const c = Art.canvas(w, h), b = c.getContext('2d'); b.imageSmoothingEnabled = true; b.imageSmoothingQuality = 'high'; b.drawImage(ground, 0, 0, w, h); b.drawImage(paper, 0, 0, w, h); return c; };

    /* ---------------------------------------------------------------- hands */
    const keys = new Set(), touch = new Map();
    const input = function () {
        let down = null, pinch = 0, hold = 0, wheel = 0;
        const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
        cv.addEventListener('pointerdown', e => {
            if (!S) return;
            Map2.focus();
            cv.setPointerCapture(e.pointerId);
            const p = pos(e);
            touch.set(e.pointerId, p);
            if (touch.size === 2) { const q = [...touch.values()]; pinch = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); down = null; clearTimeout(hold); return; }
            down = {x: p[0], y: p[1], cx: cam.x, cy: cam.y, b: e.button, moved: false, touch: e.pointerType === 'touch'};
            if (down.touch) hold = setTimeout(() => { if (down && !down.moved) { const q = Map2.pick(down.x, down.y); down = null; on.info(q); } }, 480);
        });
        cv.addEventListener('pointermove', e => {
            if (!S) return;
            const p = pos(e);
            if (touch.has(e.pointerId)) touch.set(e.pointerId, p);
            if (touch.size === 2 && pinch) { const q = [...touch.values()], d = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); if (d / pinch > 1.28 || d / pinch < 0.78) { Map2.zoom(cam.z + (d > pinch ? 1 : -1), (q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2); pinch = d; } return; }
            if (down) {
                const dx = p[0] - down.x, dy = p[1] - down.y;
                if (!down.moved && Math.hypot(dx, dy) > (down.touch ? 9 : 6)) { down.moved = true; clearTimeout(hold); cv.style.cursor = 'grabbing'; }
                if (down.moved) { pan = null; cam.x = down.cx - dx * dpr() / cam.z; cam.y = down.cy - dy * dpr() / cam.z; keep(); Map2.redraw(); }
                return;
            }
            if (e.pointerType === 'touch') return;
            hoverHit = Map2.pick(p[0], p[1]);
            if (hoverHit.t !== hover) { hover = hoverHit.t; Map2.redraw(); }
            on.hover(hoverHit, e);
        });
        const up = e => { clearTimeout(hold); touch.delete(e.pointerId); if (touch.size < 2) pinch = 0; if (!down || !S) return; const d = down; down = null; cv.style.cursor = ''; if (d.moved || e.type === 'pointercancel') return; const q = Map2.pick(d.x, d.y); if (d.b === 2) on.info(q); else if (d.b === 0) { hover = d.touch ? -1 : q.t; on.click(q, d.touch); } };
        cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
        cv.addEventListener('pointerleave', () => { if (hover !== -1) { hover = -1; on.hover({t: -1}); Map2.redraw(); } });
        cv.addEventListener('wheel', e => { e.preventDefault(); wheel += e.deltaY * (e.deltaMode ? 30 : 1); if (Math.abs(wheel) > 50) { const p = pos(e); Map2.zoom(cam.z - Math.sign(wheel), p[0], p[1]); wheel = 0; } }, {passive: false});
        window.addEventListener('keydown', e => { if (/^Arrow/.test(e.key) && S && !UI.stack.length && !UI.$('game').hidden) { keys.add(e.key); e.preventDefault(); Map2.kick(); } });
        window.addEventListener('keyup', e => keys.delete(e.key));
        window.addEventListener('blur', () => keys.clear());
    };
    Map2.cursor = c => { if (cv.style.cursor !== c && cv.style.cursor !== 'grabbing') cv.style.cursor = c; };
    Map2.hoverTile = () => hover;
})();
