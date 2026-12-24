/* All sounds are synthesised, so there is nothing to download. */
(function () {
    'use strict';
    let ctx = null, out = null, lastThud = 0;

    function ready() {
        if (!UF.S.settings.sound) return false;
        if (!ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return false;
            ctx = new AC();
            out = ctx.createGain();
            out.gain.value = 0.22;
            out.connect(ctx.destination);
        }
        if (ctx.state === 'suspended') ctx.resume();
        return true;
    }

    function tone(freq, at, len, type, vol, to) {
        const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type || 'sine';
        o.frequency.setValueAtTime(freq, t);
        if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g).connect(out);
        o.start(t);
        o.stop(t + len + 0.03);
    }

    function noise(at, len, freq, vol) {
        const t = ctx.currentTime + at, n = Math.floor(ctx.sampleRate * len), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        s.buffer = b;
        f.type = 'lowpass';
        f.frequency.value = freq;
        g.gain.value = vol;
        s.connect(f).connect(g).connect(out);
        s.start(t);
    }

    const sounds = {
        thud() {
            const now = performance.now();
            if (now - lastThud < 45) return;
            lastThud = now;
            noise(0, 0.07, 900, 0.5);
            tone(150 + Math.random() * 25, 0, 0.1, 'sine', 0.5, 62);
        },
        nope() { tone(170, 0, 0.12, 'triangle', 0.22, 120); },
        buy() { tone(420, 0, 0.06, 'triangle', 0.25); tone(630, 0.05, 0.09, 'triangle', 0.22); },
        cash() { tone(1175, 0, 0.14, 'sine', 0.2); tone(1568, 0.08, 0.28, 'sine', 0.2); },
        unlock() { [523, 659, 784].forEach((f, i) => tone(f, i * 0.08, 0.26, 'triangle', 0.22)); },
        stage() { [262, 392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.12, 0.9, 'triangle', 0.2)); noise(0, 0.5, 300, 0.35); },
        ask() { tone(880, 0, 0.5, 'sine', 0.16); tone(1109, 0.14, 0.6, 'sine', 0.13); },
        bad() { tone(233, 0, 0.22, 'sawtooth', 0.12, 175); tone(175, 0.18, 0.34, 'sawtooth', 0.12, 130); },
        kettle() { tone(900, 0, 1.1, 'sine', 0.12, 1750); tone(1350, 0.25, 0.9, 'sine', 0.07, 2300); },
        sticker() { noise(0, 0.09, 2600, 0.45); tone(990, 0.07, 0.16, 'triangle', 0.16); },
        horn() {
            [185, 233, 277].forEach(f => {
                const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createBiquadFilter();
                o.type = 'sawtooth'; o.frequency.value = f;
                l.type = 'lowpass'; l.frequency.value = 1300;
                g.gain.setValueAtTime(0.0001, t);
                g.gain.exponentialRampToValueAtTime(0.16, t + 0.04);
                g.gain.setValueAtTime(0.16, t + 0.42);
                g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
                o.connect(l).connect(g).connect(out);
                o.start(t); o.stop(t + 0.7);
            });
        }
    };

    UF.play = function (name) {
        try { if (ready()) sounds[name](); } catch (e) { /* sound is never worth breaking the game for */ }
    };
})();
