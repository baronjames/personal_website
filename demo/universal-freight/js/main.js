/* Loading, saving, the clock, and parcels that fall off trucks. */
(function () {
    'use strict';
    const KEY = 'cargooffice.universal-freight', TAB = KEY + '.tab', me = Math.random().toString(36).slice(2);
    const AWAY_CAP = 8 * 3600, AWAY_RATE = 0.5;
    let paused = false, warned = false;

    const encode = s => btoa(unescape(encodeURIComponent(s))), decode = s => decodeURIComponent(escape(atob(s)));
    const valid = o => o && typeof o === 'object' && o.v === 1 && isFinite(o.delivered) && isFinite(o.cash) && o.stage >= 1 && o.stage <= 8 && o.own && o.done;

    const save = UF.save = {
        now() {
            if (paused) return;
            UF.S.savedAt = Date.now();
            try { localStorage.setItem(KEY, JSON.stringify(UF.S)); } catch (e) {
                if (!warned) { warned = true; const n = document.createElement('span'); n.className = 'plain'; n.textContent = 'This browser won’t save progress. Use a save code in Settings.'; UF.ui.toast(n, 9000); }
            }
        },
        code() { UF.S.savedAt = Date.now(); return encode(JSON.stringify(UF.S)); },
        load(code) {
            let o;
            try { o = JSON.parse(decode(code.trim())); } catch (e) { return false; }
            if (!valid(o)) return false;
            UF.adopt(o);
            save.now();
            UF.ui.rebuild();
            return true;
        },
        wipe() {
            try { localStorage.removeItem(KEY); } catch (e) { /* nothing to remove */ }
            const settings = UF.S.settings;
            UF.S = UF.fresh({settings});
            UF.recalc(); UF.derive();
            save.now();
            UF.ui.rebuild();
        }
    };

    function read() {
        let raw = null;
        try { raw = localStorage.getItem(KEY); } catch (e) { return null; }
        if (!raw) return null;
        try { const o = JSON.parse(raw); if (valid(o)) return o; } catch (e) { /* fall through */ }
        // keep a copy of anything unreadable instead of overwriting it
        try { localStorage.setItem(KEY + '.unreadable', raw); } catch (e) { /* full */ }
        return null;
    }

    /* Half speed, up to eight hours, with nothing pending that could go wrong while you were out. */
    function catchUp(secs) {
        const S = UF.S, before = {delivered: S.delivered, cash: S.cash, insight: S.insight};
        S.contract = null; S.offers = []; S.incident = null;
        S.stats.away = Math.max(S.stats.away, secs);
        const said = S.log.slice();
        UF.away = true;
        UF.skip(Math.min(secs, AWAY_CAP) * AWAY_RATE);
        UF.away = false;
        S.log = said.concat(S.log.filter(l => l.kind === 'key' && !said.includes(l))).slice(-60);
        return {delivered: S.delivered - before.delivered, cash: S.cash - before.cash, insight: S.insight - before.insight};
    }

    const saved = read();
    if (saved) UF.adopt(saved); else { UF.S = UF.fresh(); UF.recalc(); UF.derive(); }
    let away = null;
    if (saved && saved.savedAt && !UF.S.finale.on) {
        const secs = (Date.now() - saved.savedAt) / 1000;
        if (secs > 5) { const got = catchUp(secs); if (secs > 120 && got.delivered > 0) away = [secs, got]; }
    }

    UF.scene.init(document.getElementById('scene'));
    UF.ui.init();
    if (away) UF.ui.missed(away[0], away[1]);
    if (UF.S.flags.ended) UF.ui.ending();

    /* ---------------------------------------------------------------- clocks */
    let last = performance.now(), sinceUI = 0;
    setInterval(() => {
        const now = performance.now(), dt = Math.min((now - last) / 1000, 4 * 3600);
        last = now;
        if (paused || dt <= 0) return;
        if (dt > 1) UF.skip(dt); else UF.tick(dt);
        sinceUI += dt;
        if (sinceUI > 0.09 && !document.hidden) { sinceUI = 0; UF.derive(); UF.ui.refresh(); }
    }, 50);

    const pickup = document.getElementById('pickup');
    let frameAt = performance.now(), dropIn = 45;
    pickup.addEventListener('click', () => { if (!UF.scene.pick()) return; UF.act.pickup(); UF.scene.clearPick(); pickup.hidden = true; UF.ui.refresh(); });
    (function frame(now) {
        const dt = Math.min(0.1, Math.max(0, (now - frameAt) / 1000));
        frameAt = now;
        const S = UF.S;
        UF.scene.frame(dt);
        if (S.flags.booking && !S.finale.on) {
            dropIn -= dt;
            if (dropIn <= 0 && !UF.scene.pick()) { dropIn = 80 + Math.random() * 70; UF.scene.drop(); }
        }
        const p = UF.scene.pick();
        if (pickup.hidden === !!p) pickup.hidden = !p;
        if (p) pickup.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)';
        requestAnimationFrame(frame);
    })(performance.now());

    /* ---------------------------------------------------------------- saving, and one tab at a time */
    setInterval(save.now, 10000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) save.now(); });
    window.addEventListener('pagehide', save.now);
    try { localStorage.setItem(TAB, me); } catch (e) { /* no storage, no conflict */ }
    window.addEventListener('storage', e => { if (e.key === TAB && e.newValue && e.newValue !== me && !paused) { paused = true; UF.ui.elsewhere(); } });
})();
