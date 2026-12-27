/* What everything else stands on: numbers, vectors, quaternions, matrices, easing, a few wires, and the save file. */
(function () {
    'use strict';
    const WL = window.WL = {};
    const TAU = WL.TAU = Math.PI * 2;

    /* ---------------------------------------------------------------- numbers */
    WL.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
    WL.sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
    WL.lerp = (a, b, t) => a + (b - a) * t;
    WL.smooth = (a, b, v) => { const t = WL.sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
    /* Frame-rate independent "get closer to". */
    WL.damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
    WL.turn = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; };
    WL.dampAngle = (a, b, k, dt) => a + WL.turn(a, b) * (1 - Math.exp(-k * dt));
    WL.rng = seed => { let s = seed >>> 0; const f = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.r = (a, b) => a + (b - a) * f(); f.pick = l => l[Math.floor(f() * l.length)]; return f; };
    WL.rnd = (a, b) => a === undefined ? Math.random() : b === undefined ? Math.random() * a : a + Math.random() * (b - a);
    WL.pick = l => l[Math.floor(Math.random() * l.length)];
    /* for jobs that can be done a bit at a time (function*): do the lot, now */
    WL.through = g => { for (;;) { const s = g.next(); if (s.done) return s.value; } };
    WL.shuffle = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
    WL.hash = (i, k) => { const x = Math.sin(i * 127.1 + (k || 0) * 311.7) * 43758.5453; return x - Math.floor(x); };

    /* ---------------------------------------------------------------- easing */
    const E = WL.ease = {
        in: t => t * t, out: t => 1 - (1 - t) * (1 - t), io: t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
        in3: t => t * t * t, out3: t => 1 - Math.pow(1 - t, 3), io3: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
        back: t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
        spring: t => t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(2, -9 * t) * Math.cos(t * TAU * 1.6),
        pulse: t => Math.sin(Math.PI * WL.sat(t))
    };
    /* A keyframed value: track(t, [t0, v0, t1, v1, ...]) with smooth steps between. */
    WL.track = (t, k, f) => { if (t <= k[0]) return k[1]; for (let i = 2; i < k.length; i += 2) if (t < k[i]) return WL.lerp(k[i - 1], k[i + 1], (f || E.io)((t - k[i - 2]) / (k[i] - k[i - 2]))); return k[k.length - 1]; };

    /* ---------------------------------------------------------------- colours, as [r, g, b] from 0 to 1 */
    const rgbOf = {};
    WL.rgb = h => { if (typeof h !== 'string') return h; if (rgbOf[h]) return rgbOf[h]; const s = h.length === 4 ? '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : h; return rgbOf[h] = [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255]; };
    WL.mix = (a, b, t) => { a = WL.rgb(a); b = WL.rgb(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
    WL.hex = c => '#' + c.map(v => Math.round(WL.sat(v) * 255).toString(16).padStart(2, '0')).join('');
    WL.mixh = (a, b, t) => WL.hex(WL.mix(a, b, t));
    WL.rgba = (c, a) => { c = WL.rgb(c); return `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`; };
    WL.hsl = (h, s, l) => { const f = n => { const k = (n + h * 12) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; };

    /* ---------------------------------------------------------------- vectors: plain arrays, for the parts that aren't in a hurry */
    const V = WL.V = {
        add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
        mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
        dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
        cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
        len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
        lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
        dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
    };
    /* Points along a Catmull-Rom curve. */
    WL.curve = (pts, n) => {
        const out = [], m = pts.length - 1, d = pts[0].length;
        for (let i = 0; i <= n; i++) {
            const f = i / n * m, k = Math.min(m - 1, Math.floor(f)), t = f - k, a = pts[Math.max(0, k - 1)], b = pts[k], c = pts[k + 1], e = pts[Math.min(m, k + 2)], q = [];
            for (let j = 0; j < d; j++) q.push(0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t * t * t));
            out.push(q);
        }
        return out;
    };
    /* The same, but one value at a time: table is [[at, value...], ...]. Monotone enough for body shapes. */
    WL.table = (tab, x, k) => { k = k || 1; const n = tab.length; if (x <= tab[0][0]) return tab[0][k]; if (x >= tab[n - 1][0]) return tab[n - 1][k]; let i = 1; while (tab[i][0] < x) i++; const p = tab[Math.max(0, i - 2)], a = tab[i - 1], b = tab[i], q = tab[Math.min(n - 1, i + 1)], h = b[0] - a[0], t = (x - a[0]) / h, ma = (b[k] - p[k]) / (b[0] - p[0] || 1) * h, mb = (q[k] - a[k]) / (q[0] - a[0] || 1) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * ma + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * mb; };

    /* ---------------------------------------------------------------- quaternions [x, y, z, w] */
    const Q = WL.Q = {
        id: () => [0, 0, 0, 1],
        axis: (x, y, z, a) => { const s = Math.sin(a / 2), l = Math.hypot(x, y, z) || 1; return [x / l * s, y / l * s, z / l * s, Math.cos(a / 2)]; },
        /* yaw, then pitch, then roll, which is how people think about heads */
        euler: (x, y, z) => { const a = Math.sin(x / 2), b = Math.cos(x / 2), c = Math.sin(y / 2), d = Math.cos(y / 2), e = Math.sin(z / 2), f = Math.cos(z / 2); return [a * d * f + b * c * e, b * c * f - a * d * e, b * d * e - a * c * f, b * d * f + a * c * e]; },
        mul: (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
        norm: q => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; },
        inv: q => [-q[0], -q[1], -q[2], q[3]],
        rot: (q, v) => { const x = q[0], y = q[1], z = q[2], w = q[3], tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; },
        /* the shortest way round from one direction to another (both unit length) */
        between: (a, b) => { const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; if (d < -0.9999) { const c = Math.abs(a[0]) < 0.9 ? V.cross(a, [1, 0, 0]) : V.cross(a, [0, 1, 0]); return Q.axis(c[0], c[1], c[2], Math.PI); } return Q.norm([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0], 1 + d]); },
        slerp: (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } const k = 1 - t, m = t * s; return Q.norm([a[0] * k + b[0] * m, a[1] * k + b[1] * m, a[2] * k + b[2] * m, a[3] * k + b[3] * m]); }
    };

    /* ---------------------------------------------------------------- matrices, column by column */
    const M = WL.M = {
        id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
        mul: (a, b, o) => { o = o || new Float32Array(16); for (let c = 0; c < 4; c++) { const x = b[c * 4], y = b[c * 4 + 1], z = b[c * 4 + 2], w = b[c * 4 + 3]; for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * x + a[4 + r] * y + a[8 + r] * z + a[12 + r] * w; } return o; },
        trs: (p, q, s) => { const x = q[0], y = q[1], z = q[2], w = q[3], sx = s === undefined ? 1 : s.length ? s[0] : s, sy = s === undefined ? 1 : s.length ? s[1] : s, sz = s === undefined ? 1 : s.length ? s[2] : s; return new Float32Array([(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0, 2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, p[0], p[1], p[2], 1]); },
        at: (x, y, z, rx, ry, rz, s) => M.trs([x, y, z], Q.euler(rx || 0, ry || 0, rz || 0), s === undefined ? 1 : s),
        persp: (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); },
        ortho: (l, r, b, t, n, f) => new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]),
        look: (e, c, u) => { const z = V.norm(V.sub(e, c)), x = V.norm(V.cross(u || [0, 1, 0], z)), y = V.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]); },
        pt: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]],
        dir: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]],
        inv: (m, o) => {
            o = o || new Float32Array(16);
            const a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5], g = m[6], h = m[7], i = m[8], j = m[9], k = m[10], l = m[11], n = m[12], p = m[13], q = m[14], r = m[15];
            const A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, D = b * g - c * f, F = b * h - d * f, G = c * h - d * g, H = i * p - j * n, I = i * q - k * n, J = i * r - l * n, K = j * q - k * p, L = j * r - l * p, N = k * r - l * q, t = 1 / (A * N - B * L + C * K + D * J - F * I + G * H);
            o[0] = (f * N - g * L + h * K) * t; o[1] = (c * L - b * N - d * K) * t; o[2] = (p * G - q * F + r * D) * t; o[3] = (k * F - j * G - l * D) * t;
            o[4] = (g * J - e * N - h * I) * t; o[5] = (a * N - c * J + d * I) * t; o[6] = (q * C - n * G - r * B) * t; o[7] = (i * G - k * C + l * B) * t;
            o[8] = (e * L - f * J + h * H) * t; o[9] = (b * J - a * L - d * H) * t; o[10] = (n * F - p * C + r * A) * t; o[11] = (j * C - i * F - l * A) * t;
            o[12] = (f * I - e * K - g * H) * t; o[13] = (a * K - b * I + c * H) * t; o[14] = (p * B - n * D - q * A) * t; o[15] = (i * D - j * B + k * A) * t;
            return o;
        }
    };

    /* ---------------------------------------------------------------- wires */
    const ears = {};
    WL.on = (k, f) => { (ears[k] = ears[k] || []).push(f); return f; };
    WL.off = (k, f) => { if (ears[k]) ears[k] = ears[k].filter(g => g !== f); };
    WL.emit = (k, a, b) => { const l = ears[k]; if (l) for (let i = 0; i < l.length; i++) l[i](a, b); };

    /* ---------------------------------------------------------------- the diary, as the browser keeps it */
    const KEY = 'wishlight.diary', VERSION = 1;
    const gentle = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; // they've asked the computer nicely, so we listen
    const fresh = () => ({
        v: VERSION, born: Date.now(), candy: 0, candyAll: 0, runs: 0, wins: 0, soothed: 0, time: 0, best: {}, last: null,
        cards: Object.fromEntries(Object.keys(WL.CARDS).filter(c => WL.CARDS[c].start).map(c => [c, 1])),     // who's home: card -> when she got here. The ones who never left count as 1
        bond: {}, met: {}, unions: {}, foes: {}, wishes: [], stickers: {}, seen: {}, diary: {}, stages: {park: 1},
        look: {costume: 'classic', colour: 0, hair: 'auto', hairCol: 'auto', ribbon: 'auto', deco: 'auto', hat: 'auto', wings: 'auto', wand: 'auto', shoes: 'auto', trail: 'auto', eyes: 'auto'}, colours: {}, first: 'blossom', granted: 0,
        owned: {academy: 1, classic: 1}, parts: {}, charms: {}, pet: {path: 'none', lv: {}, xp: 0, love: 0, wear: 'none', owned: {none: 1}, fed: 0, day: 0},
        keeps: {}, sets: {}, element: '',
        room: {paper: 'rose', rug: 'cloud', bed: 'gingham', owned: {}}, photos: [], pins: null, told: {}, led: {}, games: {}, eggs: {}, grades: [0, 0, 0, 0], sulks: {}, guest: '',
        opts: {music: 0.7, sfx: 0.8, diff: 'sparkle', fx: gentle ? 0.7 : 1, shake: gentle ? 0.2 : 1, zoom: 1, aim: true, numbers: true, scenes: true, quality: 'auto', map: 'small', pointer: 'wand'}
    });
    const blend = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') blend(a[k], b[k]); else if (b[k] !== undefined) a[k] = b[k]; } return a; };
    let moaned = false;
    WL.fresh = fresh;
    WL.load = () => {
        let raw = null;
        try { raw = localStorage.getItem(KEY); } catch (e) { /* no shelf to look on */ }
        WL.S = fresh();
        if (raw) {
            try { const q = JSON.parse(raw); if (!q || typeof q !== 'object' || !q.v) throw 0; blend(WL.S, q); WL.S.v = VERSION; } catch (e) {
                try { localStorage.setItem(KEY + '.unreadable', raw); } catch (e2) { /* no room for a copy */ }
                WL.S = fresh();
            }
        }
        return !!raw;
    };
    /* let the oldest photograph go. Not one that's been chosen for the wall, unless they all have */
    WL.spare = () => { const S = WL.S, i = S.photos.findIndex(p => !S.pins || !S.pins.includes(p.at)), p = S.photos.splice(Math.max(0, i), 1)[0]; if (S.pins) S.pins = S.pins.filter(a => a !== p.at); };
    WL.keep = () => {
        if (WL.noSave) return;
        try { localStorage.setItem(KEY, JSON.stringify(WL.S)); } catch (e) {
            // photographs are the heaviest thing in here, so they go first
            if (WL.S.photos.length > 1) { WL.spare(); return WL.keep(); }
            if (!moaned) { moaned = true; WL.emit('nosave'); }
        }
    };
    WL.erase = () => { try { localStorage.removeItem(KEY); } catch (e) { /* nothing to remove */ } WL.S = fresh(); };
    /* once(key): true the first time only, ever */
    WL.once = k => { if (WL.S.told[k]) return false; WL.S.told[k] = 1; return true; };
})();
