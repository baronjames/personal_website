/* Numbers, noise, vectors, matrices, a few wires and the string we tie the save file up with. Everything else stands on this. */
(function () {
    'use strict';
    const VALE = globalThis.VALE = {};
    const TAU = VALE.TAU = Math.PI * 2;

    /* ---------------------------------------------------------------- numbers */
    const clamp = VALE.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
    const sat = VALE.sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
    const lerp = VALE.lerp = (a, b, t) => a + (b - a) * t;
    VALE.smooth = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
    /* Frame-rate independent "get closer to". */
    VALE.damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
    VALE.turn = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; };
    VALE.dampAngle = (a, b, k, dt) => a + VALE.turn(a, b) * (1 - Math.exp(-k * dt));
    VALE.ease = {in: t => t * t, out: t => 1 - (1 - t) * (1 - t), io: t => t * t * (3 - 2 * t), io3: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2};
    /* A curve through some points, that never overshoots them: [[x, y], ...] */
    VALE.curve = pts => {
        const n = pts.length, m = new Array(n), d = [];
        for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
        for (let i = 0; i < n; i++) { const a = d[Math.max(0, i - 1)], b = d[Math.min(n - 2, i)]; m[i] = a * b <= 0 ? 0 : 2 * a * b / (a + b); }
        return x => {
            if (x <= pts[0][0]) return pts[0][1] + m[0] * (x - pts[0][0]);
            if (x >= pts[n - 1][0]) return pts[n - 1][1] + m[n - 1] * (x - pts[n - 1][0]);
            let i = 0; while (x > pts[i + 1][0]) i++;
            const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, t2 = t * t, t3 = t2 * t;
            return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * pts[i + 1][1] + (t3 - t2) * h * m[i + 1];
        };
    };

    /* ---------------------------------------------------------------- dice */
    VALE.rng = seed => {
        let s = seed >>> 0;
        const f = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
        f.r = (a, b) => a + (b - a) * f(); f.i = n => Math.floor(f() * n); f.pick = l => l[Math.floor(f() * l.length)]; f.chance = p => f() < p;
        f.gauss = () => (f() + f() + f() + f() - 2) * 0.866;
        f.get = () => s; f.set = v => { s = v >>> 0; };
        return f;
    };
    VALE.hash = (i, k) => { const x = Math.sin(i * 127.1 + (k || 0) * 311.7) * 43758.5453; return x - Math.floor(x); };
    VALE.pick = l => l[Math.floor(Math.random() * l.length)];
    VALE.rnd = (a, b) => a + Math.random() * (b - a);

    /* Gradient noise, roughly -1 to 1. */
    VALE.noise = seed => {
        const r = VALE.rng(seed), P = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
        for (let i = 0; i < 256; i++) { P[i] = i; const a = r() * TAU; GX[i] = Math.cos(a); GY[i] = Math.sin(a); }
        for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = P[i]; P[i] = P[j]; P[j] = t; }
        for (let i = 0; i < 256; i++) P[i + 256] = P[i];
        const n = (x, y) => {
            const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, a = X & 255, b = Y & 255;
            const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
            const g = (i, dx, dy) => GX[i] * dx + GY[i] * dy, A = P[a] + b, B = P[a + 1 & 255] + b;
            const p = g(P[A & 511], fx, fy), q = g(P[B & 511], fx - 1, fy), s = g(P[A + 1 & 511], fx, fy - 1), t = g(P[B + 1 & 511], fx - 1, fy - 1);
            return (p + (q - p) * u + (s + (t - s) * u - p - (q - p) * u) * v) * 1.5;
        };
        n.fbm = (x, y, oct, gain) => { let a = 1, s = 0, w = 0; gain = gain || 0.5; for (let i = 0; i < oct; i++) { s += a * n(x, y); w += a; a *= gain; const t = x * 1.62 - y * 1.18 + 13.7; y = x * 1.18 + y * 1.62 + 7.1; x = t; } return s / w; };
        n.ridge = (x, y, oct, gain) => { let a = 1, s = 0, w = 0, k = 1; gain = gain || 0.5; for (let i = 0; i < oct; i++) { const v = 1 - Math.abs(n(x, y)); s += a * v * v * k; w += a; k = sat(v * 1.3); a *= gain; const t = x * 1.62 - y * 1.18 + 3.3; y = x * 1.18 + y * 1.62 + 17.1; x = t; } return s / w; };
        return n;
    };

    /* ---------------------------------------------------------------- vectors, as plain arrays */
    const V = VALE.V = {
        add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
        mad: (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
        cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len: a => Math.hypot(a[0], a[1], a[2]),
        norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
    };

    /* ---------------------------------------------------------------- matrices, columns first */
    const M = VALE.M = {
        id: () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
        mul: (a, b, o) => {
            o = o || new Float32Array(16);
            for (let c = 0; c < 4; c++) { const x = b[c * 4], y = b[c * 4 + 1], z = b[c * 4 + 2], w = b[c * 4 + 3]; for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * x + a[4 + r] * y + a[8 + r] * z + a[12 + r] * w; }
            return o;
        },
        persp: (fov, asp, n, f) => { const m = new Float32Array(16), t = 1 / Math.tan(fov / 2); m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f); return m; },
        ortho: (l, r, b, t, n, f) => { const m = new Float32Array(16); m[0] = 2 / (r - l); m[5] = 2 / (t - b); m[10] = -2 / (f - n); m[12] = -(r + l) / (r - l); m[13] = -(t + b) / (t - b); m[14] = -(f + n) / (f - n); m[15] = 1; return m; },
        look: (eye, at, up) => {
            const f = V.norm(V.sub(at, eye)), s = V.norm(V.cross(f, up || [0, 1, 0])), u = V.cross(s, f);
            return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -V.dot(s, eye), -V.dot(u, eye), V.dot(f, eye), 1]);
        },
        /* move, turn (y then x then z), scale */
        trs: (x, y, z, ry, rx, rz, s) => {
            const a = Math.cos(ry || 0), b = Math.sin(ry || 0), c = Math.cos(rx || 0), d = Math.sin(rx || 0), e = Math.cos(rz || 0), f = Math.sin(rz || 0), m = new Float32Array(16);
            const sx = s === undefined ? 1 : s.length ? s[0] : s, sy = s === undefined ? 1 : s.length ? s[1] : s, sz = s === undefined ? 1 : s.length ? s[2] : s;
            m[0] = (a * e + b * d * f) * sx; m[1] = c * f * sx; m[2] = (-b * e + a * d * f) * sx;
            m[4] = (-a * f + b * d * e) * sy; m[5] = c * e * sy; m[6] = (b * f + a * d * e) * sy;
            m[8] = b * c * sz; m[9] = -d * sz; m[10] = a * c * sz;
            m[12] = x; m[13] = y; m[14] = z; m[15] = 1; return m;
        },
        pt: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]],
        dir: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]],
        inv: m => {
            const o = new Float32Array(16), a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5], g = m[6], h = m[7], i = m[8], j = m[9], k = m[10], l = m[11], n = m[12], p = m[13], q = m[14], r = m[15];
            const A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, D = b * g - c * f, F = b * h - d * f, G = c * h - d * g, H = i * p - j * n, I = i * q - k * n, J = i * r - l * n, K = j * q - k * p, L = j * r - l * p, N = k * r - l * q, t = 1 / (A * N - B * L + C * K + D * J - F * I + G * H);
            o[0] = (f * N - g * L + h * K) * t; o[1] = (c * L - b * N - d * K) * t; o[2] = (p * G - q * F + r * D) * t; o[3] = (k * F - j * G - l * D) * t;
            o[4] = (g * J - e * N - h * I) * t; o[5] = (a * N - c * J + d * I) * t; o[6] = (q * C - n * G - r * B) * t; o[7] = (i * G - k * C + l * B) * t;
            o[8] = (e * L - f * J + h * H) * t; o[9] = (b * J - a * L - d * H) * t; o[10] = (n * F - p * C + r * A) * t; o[11] = (j * C - i * F - l * A) * t;
            o[12] = (f * I - e * K - g * H) * t; o[13] = (a * K - b * I + c * H) * t; o[14] = (p * B - n * D - q * A) * t; o[15] = (i * D - j * B + k * A) * t;
            return o;
        }
    };

    /* ---------------------------------------------------------------- lines on the ground: arrays of [x, z] */
    const P2 = VALE.P2 = {
        dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
        length: p => { let s = 0; for (let i = 1; i < p.length; i++) s += P2.dist(p[i - 1], p[i]); return s; },
        /* evenly spaced points along a line */
        resample: (p, step, closed) => {
            if (closed && p.length > 2 && P2.dist(p[0], p[p.length - 1]) > 0.01) p = p.concat([p[0]]);
            const L = P2.length(p), n = Math.max(1, Math.round(L / step)), s = L / n, out = [p[0].slice()];
            let i = 1, at = 0, want = s;
            while (out.length < n && i < p.length) {
                const d = P2.dist(p[i - 1], p[i]);
                if (at + d >= want && d > 0) { const t = (want - at) / d; out.push([lerp(p[i - 1][0], p[i][0], t), lerp(p[i - 1][1], p[i][1], t)]); want += s; } else { at += d; i++; }
            }
            if (!closed) out.push(p[p.length - 1].slice());
            return out;
        },
        chaikin: (p, times, closed) => {
            for (let k = 0; k < times; k++) {
                const o = closed ? [] : [p[0]], n = p.length;
                for (let i = 0; i < (closed ? n : n - 1); i++) { const a = p[i], b = p[(i + 1) % n]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }
                if (!closed) o.push(p[n - 1]); p = o;
            }
            return p;
        },
        inside: (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; },
        area: poly => { let s = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) s += (poly[j][0] + poly[i][0]) * (poly[j][1] - poly[i][1]); return Math.abs(s / 2); },
        middle: p => { let x = 0, z = 0; p.forEach(q => { x += q[0]; z += q[1]; }); return [x / p.length, z / p.length]; },
        /* nearest place on a line to a point: {d, i, t, x, z} */
        near: (p, x, z, closed) => {
            let best = {d: 1e9, i: 0, t: 0, x: p[0][0], z: p[0][1]};
            for (let i = 0; i < p.length - (closed ? 0 : 1); i++) {
                const a = p[i], b = p[(i + 1) % p.length], dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? sat(((x - a[0]) * dx + (z - a[1]) * dz) / l) : 0, qx = a[0] + dx * t, qz = a[1] + dz * t, d = Math.hypot(x - qx, z - qz);
                if (d < best.d) best = {d, i, t, x: qx, z: qz};
            }
            return best;
        },
        crosses: (a, b, c, d) => { const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; }
    };

    /* ---------------------------------------------------------------- wires */
    const ears = {};
    VALE.on = (k, f) => { (ears[k] = ears[k] || []).push(f); return f; };
    VALE.off = (k, f) => { if (ears[k]) ears[k] = ears[k].filter(g => g !== f); };
    VALE.emit = (k, a, b) => { const l = ears[k]; if (l) for (let i = 0; i < l.length; i++) l[i](a, b); };

    /* ---------------------------------------------------------------- numbers as string, for keeping */
    VALE.tie = a => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < b.length; i += 8190) s += btoa(String.fromCharCode.apply(null, b.subarray(i, i + 8190))); return s; };
    VALE.untie = (s, Kind) => { const q = atob(s), b = new Uint8Array(q.length); for (let i = 0; i < q.length; i++) b[i] = q.charCodeAt(i); return Kind ? new Kind(b.buffer) : b; };
    /* Runs of the same number written once. Good for fields, which mostly are. */
    VALE.fold = a => { const o = []; for (let i = 0; i < a.length;) { let n = 1; while (n < 255 && i + n < a.length && a[i + n] === a[i]) n++; o.push(n, a[i]); i += n; } return VALE.tie(new Uint8Array(o)); };
    VALE.unfold = (s, len) => { const b = VALE.untie(s), o = new Uint8Array(len); let k = 0; for (let i = 0; i < b.length; i += 2) { o.fill(b[i + 1], k, k + b[i]); k += b[i]; } return o; };

    /* ---------------------------------------------------------------- words about numbers */
    const ONES = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
    VALE.count = n => { n = Math.round(n); if (n < 0) return 'minus ' + VALE.count(-n); if (n < 20) return ONES[n]; if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : ''); return n.toLocaleString('en-AU'); };
    VALE.cap = s => s.charAt(0).toUpperCase() + s.slice(1);
    VALE.many = (n, one, lots) => `${VALE.count(n)} ${Math.round(n) === 1 ? one : lots || one + 's'}`;
    VALE.list = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1];
})();
