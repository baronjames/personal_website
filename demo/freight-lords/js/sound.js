/* A sound card from 1994, more or less: two-operator FM voices, some noise for drums, four tunes and a drawer of effects.
 * Nothing is loaded; it is all worked out as it plays. */
(function () {
    'use strict';
    const FL = window.FL, Snd = FL.Snd = {};
    let ac = null, out, mus, sfx, noiseB, now = null, timer = 0, want = null;
    const opts = () => FL.UI ? FL.UI.opts : {sound: true, music: true, vol: 0.7};
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);

    const start = function () {
        if (ac) { if (ac.state === 'suspended') ac.resume(); return true; }
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return false;
        try { ac = new C(); } catch (e) { return false; }
        const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
        out = ac.createGain(); out.connect(comp); comp.connect(ac.destination);
        mus = ac.createGain(); sfx = ac.createGain(); mus.connect(out); sfx.connect(out);
        // a bit of room, so it doesn't sound like it's inside a biscuit tin
        const dl = ac.createDelay(0.5), fb = ac.createGain(), lp = ac.createBiquadFilter(), wet = ac.createGain(); dl.delayTime.value = 0.23; fb.gain.value = 0.28; lp.type = 'lowpass'; lp.frequency.value = 1900; wet.gain.value = 0.22; mus.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(out);
        noiseB = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        Snd.levels();
        return true;
    };
    Snd.levels = function () { if (!ac) return; const o = opts(), t = ac.currentTime; out.gain.setTargetAtTime(o.vol * 1.6, t, 0.05); mus.gain.setTargetAtTime(o.music ? 0.6 : 0, t, 0.12); sfx.gain.setTargetAtTime(o.sound ? 0.85 : 0, t, 0.05); };

    /* ---------------------------------------------------------------- voices */
    const V = {
        fm(to, t, m, d, g, o) {
            const f = hz(m), c = ac.createOscillator(), md = ac.createOscillator(), mg = ac.createGain(), a = ac.createGain(), end = t + d + (o.r || 0.1);
            c.type = o.w || 'sine'; c.frequency.value = f; md.frequency.value = f * o.q;
            mg.gain.setValueAtTime(f * o.i, t); mg.gain.exponentialRampToValueAtTime(Math.max(0.01, f * o.i * (o.k === undefined ? 0.15 : o.k)), t + (o.id || 0.3));
            a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + (o.a || 0.005));
            if (o.s === undefined) a.gain.exponentialRampToValueAtTime(0.0008, end); else { a.gain.setTargetAtTime(g * o.s, t + (o.a || 0.005), 0.09); a.gain.setTargetAtTime(0.0001, t + d, (o.r || 0.1) / 3); }
            md.connect(mg); mg.connect(c.frequency); c.connect(a); a.connect(to);
            if (o.v) { const v = ac.createOscillator(), vg = ac.createGain(); v.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * o.v, t + Math.min(0.5, d * 0.7)); v.connect(vg); vg.connect(c.frequency); v.start(t); v.stop(end + 0.1); }
            c.start(t); md.start(t); c.stop(end + 0.1); md.stop(end + 0.1);
        },
        noise(to, t, d, g, type, f, q, f2) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = noiseB; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q || 0.7; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0006, t + d); s.connect(b); b.connect(a); a.connect(to); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05); },
        tone(to, t, f1, f2, d, g, w) { const o = ac.createOscillator(), a = ac.createGain(); o.type = w || 'sine'; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d); a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + 0.006); a.gain.exponentialRampToValueAtTime(0.0006, t + d); o.connect(a); a.connect(to); o.start(t); o.stop(t + d + 0.05); }
    };
    const INST = {
        guitar: (to, t, m, d, g) => V.fm(to, t, m, Math.max(0.5, d), g * 0.9, {q: 3, i: 1.5, k: 0.05, id: 0.18, r: 0.55, w: 'triangle'}),
        banjo: (to, t, m, d, g) => V.fm(to, t, m, 0.26, g, {q: 4.01, i: 2.4, k: 0.04, id: 0.09, r: 0.2}),
        bass: (to, t, m, d, g) => V.fm(to, t, m, d, g * 1.5, {q: 1, i: 1.1, k: 0.12, id: 0.2, r: 0.12, w: 'sine', a: 0.008}),
        harp: (to, t, m, d, g) => V.fm(to, t, m, d * 0.94, g, {q: 2, i: 0.9, k: 0.8, id: 0.5, a: 0.05, s: 0.85, r: 0.12, v: 0.009, w: 'triangle'}), // the mouth kind
        fiddle: (to, t, m, d, g) => V.fm(to, t, m, d * 0.98, g * 0.8, {q: 1, i: 1.7, k: 0.9, id: 0.4, a: 0.07, s: 0.9, r: 0.14, v: 0.008}),
        squeeze: (to, t, m, d, g) => { V.fm(to, t, m, d * 0.9, g * 0.5, {q: 1, i: 0.8, k: 1, a: 0.03, s: 0.9, r: 0.07, w: 'square'}); },
        brass: (to, t, m, d, g) => V.fm(to, t, m, d * 0.92, g, {q: 1, i: 2.6, k: 0.55, id: 0.14, a: 0.03, s: 0.8, r: 0.1}),
        pad: (to, t, m, d, g) => { V.fm(to, t, m, d, g * 0.6, {q: 1.003, i: 0.5, k: 1, a: 0.5, s: 1, r: 0.8, w: 'triangle'}); V.fm(to, t, m + 0.07, d, g * 0.4, {q: 0.5, i: 0.4, k: 1, a: 0.7, s: 1, r: 0.9}); },
        bell: (to, t, m, d, g) => V.fm(to, t, m, 1.1, g, {q: 3.5, i: 2, k: 0.05, id: 0.7, r: 0.8}),
        whistle: (to, t, m, d, g) => V.fm(to, t, m, d * 0.93, g, {q: 2, i: 0.06, k: 1, a: 0.05, s: 0.9, r: 0.09, v: 0.01}),
        kick: (to, t, m, d, g) => V.tone(to, t, 120, 42, 0.2, g * 1.6), snare: (to, t, m, d, g) => { V.noise(to, t, 0.16, g, 'bandpass', 1900, 0.6); V.tone(to, t, 210, 140, 0.08, g * 0.5, 'triangle'); },
        brush: (to, t, m, d, g) => V.noise(to, t, 0.12, g * 0.5, 'bandpass', 3400, 0.5), hat: (to, t, m, d, g) => V.noise(to, t, 0.045, g * 0.5, 'highpass', 7600, 0.7), tom: (to, t, m, d, g) => V.tone(to, t, 170, 80, 0.26, g * 1.2)
    };

    /* ---------------------------------------------------------------- tunes. Notes are name:length in eighths */
    const NOTE = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};
    const midi = s => { const m = s.match(/^([A-G])([#b]?)(\d)$/); return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
    const line = (v, g, s, at) => { let t = at || 0; const out = []; s.split(/\s+/).forEach(q => { if (!q || q === '|') return; const p = q.split(':'), d = +p[1] || 1; if (p[0] !== '-') out.push([t, d, midi(p[0]), v, g]); t += d; }); return out; };
    const tones = c => { const m = c.match(/^([A-G][#b]?)(m?)/), r = midi(m[1] + '3'); return [r, r + (m[2] ? 3 : 4), r + 7]; };
    /* chords: one per bar. f(bar, tones, start) returns notes. */
    const over = (chords, bar, f) => chords.split(/\s+/).flatMap((c, i) => f(i, tones(c), i * bar));
    const pick = (v, g, pat) => (i, T, s) => pat.map((p, k) => p === null ? null : [s + k, 1.6, [T[0], T[1], T[2], T[0] + 12, T[1] + 12, T[2] + 12][p], v, g * (k % 4 ? 0.8 : 1)]).filter(Boolean);
    const walk = (v, g, hits) => (i, T, s) => hits.map(q => [s + q[0], q[1], (q[2] === 5 ? T[2] : T[0]) - 12 + (T[0] > 57 ? -12 : 0), v, g]);
    const beat = (bars, bar, pat) => Array.from({length: bars}, (_, b) => pat.map(p => [b * bar + p[0], 1, 60, p[1], p[2]])).flat();

    const ROAD = 'D D G D Bm G A A D D G Em D A D D G A F#m Bm G D Em A G A D Bm Em A D D';
    const YARD = 'G G C G Em Am D D G G C G C D G G C C G G Am D G G';
    const DUEL = 'Em Em C D Em Em Am B Em Em C D Am B Em Em G D Am Em C G B B Am Em C D Em B Em Em';
    const TITLE = 'D C G D Bm G A A D C G D Em G D D G D Em Bm G D A A Bm G D A G A D D';
    const SONGS = {
        road: {bpm: 96, len: 32 * 8, notes: () => [].concat(
            over(ROAD, 8, pick('guitar', 0.13, [0, 2, 3, 4, 2, 3, 4, 2])), over(ROAD, 8, walk('bass', 0.15, [[0, 3, 1], [4, 3, 5]])), beat(32, 8, [[0, 'kick', 0.09], [2, 'brush', 0.1], [4, 'kick', 0.06], [6, 'brush', 0.12], [7, 'hat', 0.05]]),
            line('harp', 0.105, 'A4:3 B4:1 D5:4 | F#5:3 E5:1 D5:4 | B4:3 D5:1 E5:2 D5:2 | A4:6 -:2 | B4:3 D5:1 F#5:4 | G5:2 F#5:2 E5:2 D5:2 | E5:6 C#5:2 | A4:6 -:2 | A4:3 B4:1 D5:4 | F#5:3 G5:1 A5:4 | G5:3 F#5:1 E5:2 D5:2 | B4:4 E5:4 | F#5:3 E5:1 D5:2 B4:2 | A4:3 B4:1 C#5:4 | D5:8 | -:8'),
            line('fiddle', 0.085, 'B4:4 D5:4 | C#5:4 E5:4 | A5:6 F#5:2 | D5:8 | G5:4 F#5:2 E5:2 | F#5:4 D5:4 | E5:3 F#5:1 G5:2 E5:2 | A5:8 | B5:4 A5:2 G5:2 | A5:4 E5:4 | F#5:3 E5:1 D5:4 | B4:6 D5:2 | E5:3 F#5:1 G5:2 E5:2 | C#5:4 E5:4 | D5:8 | -:8', 128))},
        yard: {bpm: 112, len: 24 * 6, notes: () => [].concat(
            over(YARD, 6, (i, T, s) => [[s, 1.6, T[0] - 12, 'bass', 0.17], [s + 2, 1.2, T[1], 'squeeze', 0.045], [s + 2, 1.2, T[2], 'squeeze', 0.045], [s + 4, 1.2, T[1], 'squeeze', 0.04], [s + 4, 1.2, T[2], 'squeeze', 0.04]]), beat(24, 6, [[2, 'brush', 0.06], [4, 'brush', 0.06]]),
            line('whistle', 0.085, 'D5:4 B4:2 | G4:2 A4:2 B4:2 | C5:4 E5:2 | D5:6 | B4:4 E5:2 | C5:2 B4:2 A4:2 | A4:4 F#4:2 | D4:6 | D5:4 B4:2 | G4:2 A4:2 B4:2 | C5:4 E5:2 | G5:6 | E5:2 D5:2 C5:2 | A4:2 B4:2 C5:2 | G4:6 | -:6 | E5:4 G5:2 | E5:2 D5:2 C5:2 | D5:4 G5:2 | D5:2 C5:2 B4:2 | C5:4 A4:2 | F#4:2 A4:2 D5:2 | G4:6 | -:6'))},
        duel: {bpm: 132, len: 32 * 8, notes: () => [].concat(
            over(DUEL, 8, (i, T, s) => [0, 1, 2, 3, 4, 5, 6, 7].map(k => [s + k, 0.8, T[0] - 12 + (k === 3 || k === 6 ? 12 : k === 5 ? 7 : 0), 'bass', k % 4 ? 0.11 : 0.15])), over(DUEL, 8, pick('banjo', 0.06, [3, 4, 5, 4, 3, 5, 4, 5])),
            beat(32, 8, [[0, 'kick', 0.16], [2, 'snare', 0.08], [3, 'snare', 0.04], [4, 'kick', 0.15], [5, 'kick', 0.09], [6, 'snare', 0.1], [1, 'hat', 0.06], [7, 'hat', 0.07]]),
            line('brass', 0.095, 'E4:3 G4:1 B4:4 | E5:3 D5:1 B4:4 | C5:3 B4:1 G4:4 | A4:2 F#4:2 D4:4 | E4:3 G4:1 B4:4 | E5:3 F#5:1 G5:4 | E5:2 C5:2 A4:4 | B4:6 -:2 | E4:3 G4:1 B4:4 | E5:3 D5:1 B4:4 | C5:3 D5:1 E5:4 | F#5:2 E5:2 D5:4 | E5:2 C5:2 A4:2 C5:2 | B4:3 A4:1 F#4:4 | E4:8 | -:8'),
            line('fiddle', 0.09, 'G5:4 D5:4 | F#5:4 A4:4 | C5:2 D5:2 E5:4 | B4:8 | G5:3 E5:1 C5:4 | D5:3 B4:1 G4:4 | F#4:4 A4:4 | B4:8 | C5:3 D5:1 E5:4 | G5:3 F#5:1 E5:4 | E5:2 D5:2 C5:4 | D5:2 E5:2 F#5:4 | G5:4 E5:4 | F#5:3 D#5:1 B4:4 | E5:8 | -:8', 128))},
        title: {bpm: 76, len: 32 * 8, notes: () => [].concat(
            over(TITLE, 8, (i, T, s) => T.map(m => [s, 7.6, m, 'pad', 0.05])), over(TITLE, 8, pick('guitar', 0.1, [0, null, 3, 4, 5, 4, 3, null])), over(TITLE, 8, walk('bass', 0.13, [[0, 7, 1]])),
            line('brass', 0.07, '-:8 | -:8 | -:8 | -:8 | F#4:4 B4:4 | D5:6 B4:2 | A4:8 | -:8 | D5:6 A4:2 | G4:4 E5:4 | D5:6 B4:2 | A4:8 | B4:4 E5:4 | D5:4 B4:2 A4:2 | D5:8 | -:8'),
            line('harp', 0.085, 'B4:3 C#5:1 D5:4 | F#5:6 E5:2 | E5:3 D5:1 B4:4 | D5:8 | G5:4 F#5:2 E5:2 | F#5:6 D5:2 | E5:8 | C#5:6 -:2 | D5:4 F#5:4 | B5:6 A5:2 | A5:4 F#5:4 | E5:8 | G5:3 F#5:1 E5:2 D5:2 | C#5:4 E5:4 | D5:8 | -:8', 128))}
    };
    const cook = s => { if (!s.ready) { s.ready = s.notes().sort((a, b) => a[0] - b[0]); s.e = 30 / s.bpm; } return s; };
    /* Change the tune. It carries on from the top if it's a new one. */
    Snd.music = function (id) {
        want = id;
        if (!ac || !opts().music) return;
        if (now && now.id === id) return;
        const t = ac.currentTime;
        if (now) { now.g.gain.setTargetAtTime(0, t, 0.25); const g = now.g; setTimeout(() => g.disconnect(), 2600); }
        now = null;
        if (!id || !SONGS[id]) return;
        const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1, t + 0.8); g.connect(mus);
        now = {id, s: cook(SONGS[id]), g, i: 0, t0: t + 0.25};
        if (!timer) timer = setInterval(tick, 110);
        tick();
    };
    const tick = function () {
        if (!now || !ac || ac.state !== 'running') return;
        const s = now.s, ahead = ac.currentTime + 0.45;
        for (let k = 0; k < 400; k++) {
            if (now.i >= s.ready.length) { now.i = 0; now.t0 += s.len * s.e; }
            const n = s.ready[now.i], t = now.t0 + n[0] * s.e;
            if (t > ahead) return;
            now.i++;
            // woken up after a nap in a background tab: skip what was missed
            if (t < ac.currentTime - 0.05) continue;
            INST[n[3]](now.g, t + (n[3] === 'guitar' ? Math.random() * 0.012 : 0), n[2], n[1] * s.e, n[4]);
        }
    };

    /* ---------------------------------------------------------------- effects */
    const run = (v, l, g, step, d) => t => l.forEach((m, i) => INST[v](sfx, t + i * step, m, d || step * 1.2, g));
    const S = {
        click: t => V.tone(sfx, t, 900, 500, 0.035, 0.12, 'square'), page: t => { V.noise(sfx, t, 0.12, 0.13, 'bandpass', 2600, 0.8, 5200); V.noise(sfx, t + 0.07, 0.1, 0.08, 'bandpass', 4200, 0.8, 1800); }, door: t => { V.tone(sfx, t, 150, 70, 0.09, 0.32); V.noise(sfx, t, 0.05, 0.14, 'lowpass', 1200); },
        no: t => { V.tone(sfx, t, 170, 150, 0.12, 0.16, 'square'); V.tone(sfx, t + 0.13, 140, 120, 0.16, 0.16, 'square'); }, tile: t => { V.noise(sfx, t, 0.13, 0.1, 'lowpass', 260 + Math.random() * 60); V.tone(sfx, t, 66 + Math.random() * 8, 58, 0.13, 0.16, 'sawtooth'); },
        cash: t => { V.noise(sfx, t, 0.06, 0.16, 'highpass', 5000); [88, 93, 100].forEach((m, i) => INST.bell(sfx, t + 0.04 + i * 0.05, m, 0.4, 0.09)); }, pick: run('bell', [79, 84, 88], 0.09, 0.07), gear: run('bell', [74, 79, 83, 86, 91], 0.09, 0.08),
        level: run('brass', [62, 66, 69, 74, 78, 81], 0.12, 0.09, 0.2), win: t => { [[62, 0], [62, 0.14], [62, 0.28], [67, 0.42], [71, 0.7], [69, 0.84], [71, 0.98], [74, 1.12]].forEach(q => { INST.brass(sfx, t + q[1], q[0], q[1] === 1.12 ? 0.9 : 0.16, 0.14); INST.brass(sfx, t + q[1], q[0] - 5, q[1] === 1.12 ? 0.9 : 0.16, 0.08); }); V.tone(sfx, t + 1.12, 110, 45, 0.4, 0.3); },
        lose: t => [57, 56, 55, 54].forEach((m, i) => INST.brass(sfx, t + i * 0.3, m, i === 3 ? 0.9 : 0.24, 0.14)), week: t => { [67, 71, 74].forEach((m, i) => INST.bell(sfx, t + i * 0.13, m, 0.8, 0.1)); laugh(t + 0.6); }, event: t => { INST.brass(sfx, t, 60, 0.16, 0.1); INST.brass(sfx, t + 0.18, 63, 0.4, 0.12); INST.bell(sfx, t + 0.18, 75, 0.5, 0.08); },
        took: t => { [60, 64, 67, 72].forEach((m, i) => { INST.brass(sfx, t + i * 0.12, m, 0.18, 0.12); }); V.noise(sfx, t + 0.46, 0.3, 0.12, 'bandpass', 2600, 0.5); }, build: t => [0, 0.17, 0.34, 0.6].forEach((d, i) => { V.noise(sfx, t + d, 0.05, 0.26, 'bandpass', 1500 + i * 120, 2); V.tone(sfx, t + d, 620 + i * 40, 300, 0.05, 0.13, 'square'); }), hire: t => { V.tone(sfx, t, 1100, 1900, 0.16, 0.12); V.tone(sfx, t + 0.2, 1900, 1200, 0.26, 0.12); },
        horn: t => [185, 233, 277].forEach(f => { const o = ac.createOscillator(), a = ac.createGain(), b = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; b.type = 'lowpass'; b.frequency.value = 1500; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(0.1, t + 0.03); a.gain.setValueAtTime(0.1, t + 0.5); a.gain.linearRampToValueAtTime(0, t + 0.62); o.connect(b); b.connect(a); a.connect(sfx); o.start(t); o.stop(t + 0.7); }),
        beep: t => { V.tone(sfx, t, 520, 515, 0.11, 0.12, 'square'); V.tone(sfx, t + 0.02, 650, 645, 0.1, 0.09, 'square'); }, hit: t => { V.tone(sfx, t, 130, 45, 0.18, 0.5); V.noise(sfx, t, 0.12, 0.3, 'lowpass', 900); V.noise(sfx, t + 0.03, 0.16, 0.08, 'highpass', 3500); }, big: t => { V.tone(sfx, t, 90, 30, 0.42, 0.65); V.noise(sfx, t, 0.3, 0.36, 'lowpass', 600); V.noise(sfx, t + 0.05, 0.4, 0.1, 'highpass', 3000); },
        gone: t => { V.tone(sfx, t, 90, 210, 0.5, 0.14, 'sawtooth'); V.noise(sfx, t, 0.5, 0.08, 'lowpass', 500, 0.7, 1600); }, move: t => { V.tone(sfx, t, 70, 120, 0.28, 0.13, 'sawtooth'); V.noise(sfx, t, 0.26, 0.07, 'lowpass', 420); }, cast: run('bell', [84, 88, 91, 96], 0.07, 0.05), swoop: t => { warble(t); warble(t + 0.22); }, dog: t => { V.tone(sfx, t, 420, 210, 0.1, 0.24, 'sawtooth'); V.tone(sfx, t + 0.18, 460, 220, 0.12, 0.26, 'sawtooth'); }, sleep: t => INST.whistle(sfx, t, 72, 0.6, 0.08), again: run('bell', [76, 83], 0.1, 0.09), heal: run('bell', [72, 76, 79, 84], 0.08, 0.08),
        ring: t => [0, 0.09, 0.18, 0.27].forEach(d => { INST.bell(sfx, t + d, 86, 0.1, 0.05); INST.bell(sfx, t + d + 0.045, 90, 0.1, 0.05); }), water: t => { V.noise(sfx, t, 0.9, 0.13, 'bandpass', 700, 0.6, 300); V.noise(sfx, t + 0.2, 0.7, 0.08, 'bandpass', 1500, 0.8, 600); }, dig: t => [0, 0.28, 0.56].forEach(d => { V.noise(sfx, t + d, 0.14, 0.22, 'bandpass', 900, 0.7, 400); })
    };
    /* A kookaburra, as far as anyone can tell. */
    const laugh = t => { for (let i = 0; i < 9; i++) { const u = i / 8, f = 620 + Math.sin(u * 3.1) * 430; V.tone(sfx, t + i * 0.085, f, f * 1.32, 0.05, 0.05 + 0.03 * Math.sin(u * 3.1), 'triangle'); V.tone(sfx, t + i * 0.085 + 0.045, f * 1.3, f * 0.95, 0.035, 0.04, 'triangle'); } };
    const warble = t => { V.tone(sfx, t, 1500, 2300, 0.07, 0.09); V.tone(sfx, t + 0.07, 2300, 1300, 0.08, 0.09); V.tone(sfx, t + 0.15, 1700, 2600, 0.05, 0.07); };
    let last = {};
    Snd.play = function (id) { if (!ac || ac.state !== 'running' || !opts().sound || !S[id]) return; const t = ac.currentTime; if (last[id] && t - last[id] < 0.045) return; last[id] = t; S[id](t + 0.004); };

    // browsers only allow noise once somebody has touched something
    const wake = () => { if (start() && want && !now) Snd.music(want); };
    ['pointerdown', 'keydown'].forEach(e => window.addEventListener(e, wake, {passive: true}));
    document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else ac.resume(); });
    Snd.toggle = function () { Snd.levels(); if (!opts().music) { if (now) { const g = now.g; now = null; g.gain.setTargetAtTime(0, ac.currentTime, 0.1); setTimeout(() => g.disconnect(), 800); } } else if (want) { const w = want; Snd.music(w); } };
    Snd.songs = SONGS; Snd.cook = cook; Snd.sfx = S;
})();
