/* Asking for pictures. Art.get hands one over if it's done, or puts it on the list and tells everyone when it is. */
(function () {
    'use strict';
    const FL = window.FL, Art = FL.Art = {}, done = new Map(), asked = new Map(), list = [];
    let hands = null, n = 0, local = false, waiting = {};

    const key = (job, a) => { let s = job; if (a) for (const k in a) if (k !== 'busy') s += '|' + a[k]; return s; };
    const canvas = Art.canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const finish = function (q, m) {
        const c = canvas(m.w, m.h), x = c.getContext('2d');
        x.putImageData(new ImageData(new Uint8ClampedArray(m.d), m.w, m.h), 0, 0);
        const s = {c, w: m.w, h: m.h, ox: m.ox, oy: m.oy};
        // small ones can be clicked on, so remember their outline
        if (m.w * m.h < 60000) { const d = new Uint8Array(m.d.buffer || m.d); s.hit = (px, py) => px >= 0 && py >= 0 && px < m.w && py < m.h && d[((py | 0) * m.w + (px | 0)) * 4 + 3] > 150; }
        if (!q.once) done.set(q.key, s);
        asked.delete(q.key);
        q.then.forEach(f => f(s));
        if (Art.changed) Art.changed(q.job);
    };
    const pump = function () {
        if (!hands && !local) return;
        while (list.length) {
            const free = local ? (waiting.busy ? null : waiting) : hands.find(h => !h.q);
            if (!free) return;
            // most wanted first; big jobs stay with the first pair of hands, which remembers the ground
            let b = -1;
            for (let i = 0; i < list.length; i++) { const q = list[i]; if (!local && q.stay && free !== hands[0]) continue; if (b < 0 || q.pri > list[b].pri) b = i; }
            if (b < 0) { const other = hands.find(h => !h.q && h !== free); if (!other) return; b = list.findIndex(q => q.stay); if (b < 0) return; const q = list.splice(b, 1)[0]; other.q = q; other.w.postMessage({id: q.id, job: q.job, a: q.a}); continue; }
            const q = list.splice(b, 1)[0];
            if (local) {
                waiting.busy = true;
                setTimeout(() => { let s; try { s = FL.JOBS[q.job](q.a || {}, q.tell); } catch (e) { console.error(e); } waiting.busy = false; if (s) finish(q, {w: s.w, h: s.h, ox: s.ox || 0, oy: s.oy || 0, d: s.d}); pump(); }, 0);
                return;
            }
            free.q = q;
            free.w.postMessage({id: q.id, job: q.job, a: q.a});
        }
    };
    const goLocal = function () { if (local) return; local = true; if (hands) hands.forEach(h => { if (h.q) list.push(h.q); h.w.terminate(); }); hands = null; pump(); };
    Art.start = function () {
        try {
            hands = [0, 1].map(() => {
                const h = {w: new Worker('js/artist.js'), q: null};
                h.w.onmessage = e => {
                    const m = e.data, q = h.q;
                    if (m.hello) return;
                    if (m.p !== undefined) { if (q && q.tell) q.tell(m.p); return; }
                    h.q = null;
                    if (m.bad) { console.error('art: ' + (q && q.key) + ' ' + m.bad); if (q) asked.delete(q.key); } else if (q) finish(q, m);
                    pump();
                };
                h.w.onerror = goLocal;
                return h;
            });
        } catch (e) { hands = null; goLocal(); }
        pump();
    };
    const ask = function (job, a, pri, f, o) {
        const k = key(job, a);
        let q = asked.get(k);
        if (!q) { q = Object.assign({id: ++n, key: k, job, a, pri: pri || 0, then: []}, o); asked.set(k, q); list.push(q); pump(); } else if (pri > q.pri) q.pri = pri;
        if (f) q.then.push(f);
        return null;
    };
    /* The picture, or null for now. */
    Art.get = (job, a, pri) => done.get(key(job, a)) || ask(job, a, pri === undefined ? 5 : pri);
    Art.load = (job, a, pri, o) => new Promise(ok => { const s = done.get(key(job, a)); if (s) ok(s); else ask(job, a, pri === undefined ? 5 : pri, ok, o); });
    Art.has = (job, a) => done.has(key(job, a));
    Art.busy = () => asked.size;

    /* ---------------------------------------------------------------- pictures on the page. One sprite pixel is a whole number of screen pixels */
    Art.scale = () => Math.max(1, Math.round((window.devicePixelRatio || 1) * 1.6));
    Art.fit = function (c, w, h, k) { const d = window.devicePixelRatio || 1; c.style.width = w * k / d + 'px'; c.style.height = h * k / d + 'px'; };
    /* o: w, h fix the box (the sprite is centred in it), k scale, cls, bg */
    Art.pic = function (job, a, o) {
        o = o || {};
        const k = o.k || Art.scale(), c = canvas(o.w || 1, o.h || 1);
        c.className = 'px ' + (o.cls || '');
        c.setAttribute('aria-hidden', 'true');
        if (o.w) Art.fit(c, o.w, o.h, k);
        const draw = s => { const w = o.w || s.w, h = o.h || s.h; c.width = w; c.height = h; Art.fit(c, w, h, k); const x = c.getContext('2d'); x.imageSmoothingEnabled = false; if (o.w && (s.w > w || s.h > h) && !o.crop) { const z = Math.min(w / s.w, h / s.h); x.drawImage(s.c, (w - s.w * z) / 2, (h - s.h * z) / 2, s.w * z, s.h * z); } else x.drawImage(s.c, Math.round((w - s.w) / 2), o.foot ? h - s.h : Math.round((h - s.h) / 2)); };
        const s = done.get(key(job, a));
        if (s) draw(s); else ask(job, a, o.pri === undefined ? 9 : o.pri, draw);
        return c;
    };
})();
