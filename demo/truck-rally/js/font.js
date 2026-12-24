/* The sixteen colours, and one 8x8 font used twice: drawn straight onto the race canvas,
 * and turned into a real TrueType font at start-up so the menus use the same letters. */
(function (root) {
    'use strict';
    const R = root.R = root.R || {};

    R.PAL = ['#000000', '#ffffff', '#813338', '#75cec8', '#8e3c97', '#56ac4d', '#2e2c9b', '#edf171',
        '#8e5029', '#553800', '#c46c71', '#4a4a4a', '#7b7b7b', '#a9ff9f', '#706deb', '#b2b2b2'];
    R.C = {black: 0, white: 1, red: 2, cyan: 3, purple: 4, green: 5, blue: 6, yellow: 7, orange: 8, brown: 9, pink: 10, dark: 11, grey: 12, lime: 13, sky: 14, light: 15};

    // eight rows per glyph, lowest bit is the left-hand pixel
    const G = {
        '!': '0c0c0c0c0c000c00', '"': '3636120000000000', '#': '36367f367f363600', '$': '0c3e031e301f0c00', '%': '2333180c06333100', '&': '1c361c6e3b336e00',
        "'": '0606030000000000', '(': '0c06030303060c00', ')': '03060c0c0c060300', '*': '00331eff1e330000', '+': '000c0c3f0c0c0000', ',': '0000000000060603',
        '-': '0000003f00000000', '.': '0000000000030300', '/': '30180c0603010000', '0': '1e333b37333b1e00', '1': '0c0e0f0c0c0c3f00', '2': '1e33301c06033f00',
        '3': '1e33301c30331e00', '4': '383c36333f303000', '5': '3f031f3030331e00', '6': '1e03031f33331e00', '7': '3f30180c06060600', '8': '1e33331e33331e00',
        '9': '1e33333e30301e00', ':': '0003030003030000', ';': '0006060006060300', '<': '180c0603060c1800', '=': '00003f003f000000', '>': '03060c180c060300',
        '?': '1e33301c0c000c00', '@': '1e333b3b03331e00',
        A: '1e33333f33333300', B: '1f33331f33331f00', C: '1e33030303331e00', D: '1f33333333331f00', E: '3f03031f03033f00', F: '3f03031f03030300', G: '1e33033b33333e00',
        H: '3333333f33333300', I: '0f06060606060f00', J: '3c181818181b0e00', K: '331b0f070f1b3300', L: '0303030303033f00', M: '63777f6b63636300', N: '33373f3f3b333300',
        O: '1e33333333331e00', P: '1f33331f03030300', Q: '1e333333331e3800', R: '1f33331f0f1b3300', S: '1e33031e30331e00', T: '3f0c0c0c0c0c0c00', U: '3333333333331e00',
        V: '33333333331e0c00', W: '6363636b7f776300', X: '33331e0c1e333300', Y: '3333331e0c0c0c00', Z: '3f30180c06033f00',
        '[': '0f030303030f0000', '\\': '03060c1830200000', ']': '0f0c0c0c0c0f0000', '^': '0c1e330000000000', _: '000000000000003f', '`': '0306000000000000',
        a: '00001e303e333e00', b: '03031f3333331f00', c: '00001e0303031e00', d: '30303e3333333e00', e: '00001e333f031e00', f: '1c06061f06060600', g: '00003e33333e301e',
        h: '03031f3333333300', i: '0300030303030300', j: '180018181818180e', k: '03031b0f070f1b00', l: '0303030303030600', m: '0000377f6b636300', n: '00001f3333333300',
        o: '00001e3333331e00', p: '00001f33331f0303', q: '00003e33333e3030', r: '00001b0f03030300', s: '00003e031e301f00', t: '06061f0606061c00', u: '0000333333333e00',
        v: '00003333331e0c00', w: '0000636b7f3e3600', x: '0000331e0c1e3300', y: '00003333333e301e', z: '00003f180c063f00',
        '{': '1c0606030606 1c00'.replace(' ', ''), '|': '0303030303030300', '}': '070c0c180c0c0700', '~': '006e3b0000000000',
        '’': '0606030000000000', '‘': '0603030000000000', '“': '361b1b0000000000', '”': '36361b0000000000', '–': '0000003f00000000', '—': '000000ff00000000',
        '×': '0000331e0c1e3300', '•': '00000c1e1e0c0000', '→': '00183f7f3f180000', '←': '000c7eff7e0c0000', '↑': '0c1e3f0c0c0c0000', '↓': '0c0c0c3f1e0c0000',
        '★': '081c7f3e36220000', '✓': '0060301b0e040000', '✗': '00331e0c1e330000', '■': '003f3f3f3f3f0000', '…': '0000000000dbdb00', '°': '0e1b0e0000000000', '½': '2131190cb6c1f000'
    };

    const glyph = R.glyph = {};
    Object.keys(G).forEach(ch => {
        const rows = [];
        for (let i = 0; i < 8; i++) rows.push(parseInt(G[ch].substr(i * 2, 2), 16) || 0);
        let lo = 8, hi = -1;
        rows.forEach(r => { for (let x = 0; x < 8; x++) if (r >> x & 1) { lo = Math.min(lo, x); hi = Math.max(hi, x); } });
        let w = hi - lo + 1, sh = lo;
        if (ch >= '0' && ch <= '9') { w = 6; sh = 0; }             // figures line up in columns
        glyph[ch] = {rows: rows.map(r => r >> sh), w};
    });
    glyph[' '] = {rows: [0, 0, 0, 0, 0, 0, 0, 0], w: 3};

    R.textWidth = s => { let n = 0; for (const ch of String(s)) n += (glyph[ch] || glyph['?']).w + 1; return Math.max(0, n - 1); };

    /* Draw onto a 2d context one pixel at a time. */
    R.text = function (c, s, x, y, col, scale, align) {
        s = String(s);
        scale = scale || 1;
        const w = R.textWidth(s) * scale;
        x = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
        y = Math.round(y);
        c.fillStyle = R.PAL[col];
        for (const ch of s) {
            const g = glyph[ch] || glyph['?'];
            for (let r = 0; r < 8; r++) {
                let bits = g.rows[r];
                for (let i = 0; bits; i++, bits >>= 1) if (bits & 1) { let n = 1; while (bits >> n & 1) n++; c.fillRect(x + i * scale, y + r * scale, n * scale, scale); bits >>= n - 1; i += n - 1; }
            }
            x += (g.w + 1) * scale;
        }
        return w;
    };

    /* ---------------------------------------------------------------- the same letters as a TrueType file */
    R.buildFont = function () {
        const U = 100, chars = Object.keys(glyph).sort((a, b) => a.charCodeAt(0) - b.charCodeAt(0));
        const W = () => { const a = []; return {a, u8: v => a.push(v & 255), u16(v) { a.push(v >> 8 & 255, v & 255); }, u32(v) { a.push(v >>> 24, v >>> 16 & 255, v >>> 8 & 255, v & 255); }, str(s) { for (const ch of s) a.push(ch.charCodeAt(0)); }}; };
        // glyph outlines: identical runs on neighbouring rows are joined into one rectangle
        const outline = g => {
            const open = {}, rects = [];
            for (let r = 0; r <= 8; r++) {
                const now = {}, bits = r < 8 ? g.rows[r] : 0;
                for (let x = 0; x < 8; x++) if (bits >> x & 1) { let e = x; while (bits >> e & 1) e++; now[x + '-' + e] = 1; x = e; }
                Object.keys(open).forEach(k => { if (!now[k]) { const q = k.split('-').map(Number); rects.push([q[0], q[1], open[k], r]); delete open[k]; } });
                Object.keys(now).forEach(k => { if (open[k] === undefined) open[k] = r; });
            }
            return rects.map(q => ({x0: q[0] * U, x1: q[1] * U, y1: (7 - q[2]) * U, y0: (7 - q[3]) * U}));
        };
        const glyphs = [{rects: [{x0: 0, x1: 500, y0: 0, y1: 700}], adv: 600}].concat(chars.map(ch => ({rects: outline(glyph[ch]), adv: (glyph[ch].w + 1) * U})));
        const glyf = W(), loca = W(), hmtx = W();
        let maxC = 0;
        glyphs.forEach(g => {
            loca.u32(glyf.a.length);
            const q = g.rects, min = (k, d) => q.length ? Math.min(...q.map(r => r[k])) : d, max = (k, d) => q.length ? Math.max(...q.map(r => r[k])) : d;
            hmtx.u16(g.adv); hmtx.u16(min('x0', 0));
            if (!q.length) return;
            maxC = Math.max(maxC, q.length);
            glyf.u16(q.length); glyf.u16(min('x0')); glyf.u16(min('y0')); glyf.u16(max('x1')); glyf.u16(max('y1'));
            q.forEach((r, i) => glyf.u16(i * 4 + 3));
            glyf.u16(0);
            const pts = q.flatMap(r => [[r.x0, r.y0], [r.x0, r.y1], [r.x1, r.y1], [r.x1, r.y0]]);
            pts.forEach(() => glyf.u8(1));
            let p = 0; pts.forEach(v => { glyf.u16(v[0] - p); p = v[0]; });
            p = 0; pts.forEach(v => { glyf.u16(v[1] - p); p = v[1]; });
            while (glyf.a.length % 4) glyf.u8(0);
        });
        loca.u32(glyf.a.length);

        // one cmap segment per run of consecutive characters
        const seg = [];
        chars.forEach((ch, i) => { const code = ch.charCodeAt(0), s = seg[seg.length - 1]; if (s && s.end === code - 1) s.end = code; else seg.push({start: code, end: code, gid: i + 1}); });
        const cm = W(), n = seg.length + 1, e = Math.floor(Math.log2(n)), sr = 2 * Math.pow(2, e);
        cm.u16(0); cm.u16(1); cm.u16(3); cm.u16(1); cm.u32(12);
        cm.u16(4); cm.u16(16 + n * 8); cm.u16(0); cm.u16(n * 2); cm.u16(sr); cm.u16(e); cm.u16(n * 2 - sr);
        seg.forEach(s => cm.u16(s.end)); cm.u16(0xffff); cm.u16(0);
        seg.forEach(s => cm.u16(s.start)); cm.u16(0xffff);
        seg.forEach(s => cm.u16(s.gid - s.start)); cm.u16(1);
        for (let i = 0; i < n; i++) cm.u16(0);

        const head = W();
        head.u32(0x10000); head.u32(0x10000); head.u32(0); head.u32(0x5f0f3cf5); head.u16(3); head.u16(800); for (let i = 0; i < 4; i++) head.u32(0);
        head.u16(0); head.u16(-100); head.u16(800); head.u16(700); head.u16(0); head.u16(8); head.u16(2); head.u16(1); head.u16(0);
        const hhea = W();
        hhea.u32(0x10000); hhea.u16(700); hhea.u16(-100); hhea.u16(0); hhea.u16(900); hhea.u16(0); hhea.u16(0); hhea.u16(800); hhea.u16(1); hhea.u16(0); hhea.u16(0); for (let i = 0; i < 4; i++) hhea.u16(0); hhea.u16(0); hhea.u16(glyphs.length);
        const maxp = W();
        maxp.u32(0x10000); maxp.u16(glyphs.length); maxp.u16(maxC * 4); maxp.u16(maxC); maxp.u16(0); maxp.u16(0); maxp.u16(2); for (let i = 0; i < 8; i++) maxp.u16(0);
        const post = W();
        post.u32(0x30000); post.u32(0); post.u16(-50); post.u16(50); for (let i = 0; i < 5; i++) post.u32(0);
        const names = [[1, 'Cargo 64'], [2, 'Regular'], [3, 'Cargo 64'], [4, 'Cargo 64'], [6, 'Cargo64']], name = W();
        name.u16(0); name.u16(names.length); name.u16(6 + names.length * 12);
        let at = 0;
        names.forEach(q => { [3, 1, 0x409, q[0], q[1].length * 2, at].forEach(v => name.u16(v)); at += q[1].length * 2; });
        names.forEach(q => { for (const ch of q[1]) name.u16(ch.charCodeAt(0)); });
        const os = W();
        [3, 600, 400, 5, 0, 400, 400, 0, 100, 400, 400, 0, 300, 50, 300, 0].forEach(v => os.u16(v));
        for (let i = 0; i < 10; i++) os.u8(0);
        os.u32(3); os.u32(0); os.u32(0); os.u32(0); os.str('CGOF');
        [0x40, 32, 0xfffd, 700, -100, 0, 700, 100].forEach(v => os.u16(v)); os.u32(1); os.u32(0); [500, 700, 0, 32, 0].forEach(v => os.u16(v));

        const tables = {'OS/2': os, cmap: cm, glyf, head, hhea, hmtx, loca, maxp, name, post}, tags = Object.keys(tables).sort();
        const sum = a => { let s = 0; for (let i = 0; i < a.length; i += 4) s = (s + ((a[i] << 24 | (a[i + 1] || 0) << 16 | (a[i + 2] || 0) << 8 | (a[i + 3] || 0)) >>> 0)) >>> 0; return s; };
        const out = W(), k = Math.floor(Math.log2(tags.length)), r = 16 * Math.pow(2, k);
        out.u32(0x10000); out.u16(tags.length); out.u16(r); out.u16(k); out.u16(tags.length * 16 - r);
        let off = 12 + tags.length * 16;
        tags.forEach(t => { const a = tables[t].a; out.str(t); out.u32(sum(a)); out.u32(off); out.u32(a.length); off += a.length + 3 & ~3; });
        let headAt = 0;
        tags.forEach(t => { if (t === 'head') headAt = out.a.length; tables[t].a.forEach(v => out.a.push(v)); while (out.a.length % 4) out.a.push(0); });
        const adj = (0xb1b0afba - sum(out.a)) >>> 0;
        [adj >>> 24, adj >>> 16 & 255, adj >>> 8 & 255, adj & 255].forEach((v, i) => { out.a[headAt + 8 + i] = v; });
        return new Uint8Array(out.a);
    };
})(typeof globalThis !== 'undefined' ? globalThis : window);
