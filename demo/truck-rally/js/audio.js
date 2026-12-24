/* A pretend SID chip: pulse waves, fast arpeggios, noise drums. Nothing is loaded; it is all worked out here. */
(function () {
    'use strict';
    const A = R.audio = {music: true, sfx: true};
    let ctx = null, out, mus, fx, noiseBuf, waves = {}, song = null, bar = 0, step = 0, nextAt = 0, timer = 0, eng = null, greens = 0;

    A.wake = function () {
        if (!ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return false;
            try { ctx = new AC(); } catch (e) { return false; }
            out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination);
            mus = ctx.createGain(); mus.gain.value = 0.34; mus.connect(out);
            fx = ctx.createGain(); fx.gain.value = 0.7; fx.connect(out);
            noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
            const d = noiseBuf.getChannelData(0);
            let v = 0;
            for (let i = 0; i < d.length; i++) { if (i % 3 === 0) v = Math.random() * 2 - 1; d[i] = v; }
            [0.5, 0.25, 0.12].forEach(q => { const n = 40, re = new Float32Array(n), im = new Float32Array(n); for (let i = 1; i < n; i++) { re[i] = 2 / (i * Math.PI) * Math.sin(2 * Math.PI * i * q); im[i] = 2 / (i * Math.PI) * (1 - Math.cos(2 * Math.PI * i * q)); } waves[q] = ctx.createPeriodicWave(re, im); });
        }
        if (ctx.state === 'suspended') ctx.resume();
        return true;
    };
    const on = () => A.sfx && ctx && ctx.state === 'running';
    const SEMI = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};
    const hz = s => { const m = /^([A-G])(#?)(\d)$/.exec(s); return m ? 440 * Math.pow(2, (SEMI[m[1]] + (m[2] ? 1 : 0) + (m[3] - 4) * 12 - 9) / 12) : 0; };

    function osc(type, f, t, len, vol, to, dest, atk) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        if (waves[type]) o.setPeriodicWave(waves[type]); else o.type = type;
        o.frequency.setValueAtTime(f, t);
        if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + (atk || 0.006));
        g.gain.setValueAtTime(vol, t + Math.max(0.007, len * 0.55));
        g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g).connect(dest || fx);
        o.start(t); o.stop(t + len + 0.02);
        return o;
    }
    function hiss(t, len, freq, vol, type, dest, to) {
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        s.buffer = noiseBuf; s.loop = true;
        f.type = type || 'lowpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = 1.2;
        if (to) f.frequency.exponentialRampToValueAtTime(to, t + len);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        s.connect(f).connect(g).connect(dest || fx);
        s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
    }

    /* ---------------------------------------------------------------- tunes: sixteen steps to a bar */
    const CH = {Am: ['A4', 'C5', 'E5'], F: ['F4', 'A4', 'C5'], G: ['G4', 'B4', 'D5'], C: ['C5', 'E5', 'G5'], Dm: ['D5', 'F5', 'A5'], E: ['E4', 'G#4', 'B4'], Em: ['E4', 'G4', 'B4'], D: ['D4', 'F#4', 'A4'], B: ['B4', 'D#5', 'F#5'], A: ['A4', 'C#5', 'E5']};
    const oct = (r, o) => `${r}${o} . ${r}${o + 1} . ${r}${o} . ${r}${o + 1} ${r}${o} . ${r}${o} ${r}${o + 1} . ${r}${o} . ${r}${o + 1} .`;
    const run = (r, o) => `${r}${o} ${r}${o} ${r}${o + 1} ${r}${o} ${r}${o} ${r}${o} ${r}${o + 1} ${r}${o} ${r}${o} ${r}${o} ${r}${o + 1} ${r}${o} ${r}${o} ${r}${o + 1} ${r}${o} ${r}${o + 1}`;
    const boom = (a, b) => `${a} . . . - . . . ${b} . . . - . . .`;
    const SONGS = {
        title: {bpm: 128, arpPat: 'x.x.xx.xx.x.xx.x', chords: ['Am', 'Am', 'F', 'G', 'Am', 'C', 'Dm', 'E'],
            bass: [oct('A', 1), oct('A', 1), oct('F', 1), oct('G', 1), oct('A', 1), oct('C', 2), oct('D', 2), oct('E', 1)],
            lead: ['A4 . . C5 . . E5 . D5 . C5 . B4 . G4 .', 'A4 . . . E4 . . . A4 . B4 . C5 . D5 .', 'C5 . . A4 . . F4 . A4 . C5 . D5 . C5 .', 'B4 . . G4 . . D4 . G4 . B4 . D5 . B4 .',
                'E5 . . C5 . . A4 . C5 . E5 . G5 . E5 .', 'G5 . . E5 . . C5 . E5 . D5 . C5 . D5 .', 'F5 . . D5 . . A4 . D5 . F5 . E5 . D5 .', 'E5 . . B4 . . G#4 . B4 . E5 . . . - .'],
            drum: ['K.H.S.H.K.K.S.H.', 'K.H.S.H.K.K.S.HS']},
        race: {bpm: 152, arpPat: 'x..x..x.x..x..x.', chords: ['Em', 'Em', 'C', 'D', 'Em', 'G', 'A', 'B'],
            bass: [run('E', 1), run('E', 1), run('C', 2), run('D', 2), run('E', 1), run('G', 1), run('A', 1), run('B', 1)],
            lead: ['E4 . . G4 . . A4 . B4 . . . A4 . G4 .', 'E4 . . . - . . . D4 . E4 . G4 . A4 .', 'G4 . . E4 . . C4 . E4 . G4 . A4 . G4 .', 'F#4 . . D4 . . A4 . F#4 . . . - . . .',
                'B4 . . E5 . . D5 . B4 . . . A4 . B4 .', 'D5 . . B4 . . G4 . B4 . D5 . E5 . D5 .', 'C#5 . . A4 . . E4 . A4 . C#5 . E5 . C#5 .', 'B4 . . . D#5 . . . F#5 . . . - . . .'],
            drum: ['K.HHS.H.K.KHS.HH']},
        yard: {bpm: 104, arpPat: '....x.x.....x.x.', chords: ['C', 'C', 'F', 'C', 'G', 'G', 'C', 'G'],
            bass: [boom('C2', 'G1'), boom('C2', 'E2'), boom('F1', 'C2'), boom('C2', 'G1'), boom('G1', 'D2'), boom('G1', 'B1'), boom('C2', 'G1'), boom('G1', 'D2')],
            lead: ['E4 . . G4 . . C5 . . . B4 . A4 . G4 .', 'E4 . . . . . - . . . D4 . E4 . . .', 'F4 . . A4 . . C5 . . . A4 . F4 . . .', 'E4 . . G4 . . . . - . . . . . . .',
                'D4 . . G4 . . B4 . . . A4 . G4 . . .', 'F4 . . D4 . . . . - . . . D4 . F4 .', 'E4 . . C4 . . G4 . . . E4 . C4 . . .', 'D4 . . . B3 . . . - . . . . . . .'],
            drum: ['K...H...K.K.H...']}
    };
    Object.values(SONGS).forEach(s => { ['bass', 'lead'].forEach(k => { s[k] = s[k].map(b => b.split(' ')); }); });

    function schedule() {
        if (!song || !ctx) return;
        const s = SONGS[song], dt = 60 / s.bpm / 4;
        if (nextAt < ctx.currentTime - 0.3) nextAt = ctx.currentTime + 0.05;
        while (nextAt < ctx.currentTime + 0.18) {
            const n = s.chords.length, b = bar % n, t = nextAt;
            const len = a => { let k = 1; while (step + k < 16 && a[step + k] === '.') k++; return k * dt; };
            const bn = s.bass[b][step], ln = s.lead[b][step];
            if (hz(bn)) osc(0.25, hz(bn), t, Math.min(len(s.bass[b]), dt * 1.8), 0.34, 0, mus);
            // the lead sits out every other time round, so it doesn't wear thin
            if (hz(ln) && (bar / n | 0) % 3 !== 1) { const L = len(s.lead[b]) * 0.96, o = osc(0.5, hz(ln), t, L, 0.2, 0, mus); if (L > 0.3) { const f = hz(ln); for (let q = 0.18; q < L; q += 0.05) o.frequency.setValueAtTime(f * (1 + 0.006 * Math.sin(q * 38)), t + q); } }
            if (s.arpPat[step] === 'x') { const c = CH[s.chords[b]].map(hz), o = osc(0.12, c[0], t, dt * 1.9, 0.13, 0, mus); for (let q = 0, i = 0; q < dt * 1.9; q += 0.02, i++) o.frequency.setValueAtTime(c[i % 3], t + q); }
            const d = s.drum[b % s.drum.length][step];
            if (d === 'K') osc('triangle', 170, t, 0.13, 0.7, 42, mus); else if (d === 'S') { hiss(t, 0.13, 2600, 0.34, 'bandpass', mus); osc('triangle', 220, t, 0.07, 0.3, 110, mus); } else if (d === 'H') hiss(t, 0.035, 7000, 0.16, 'highpass', mus);
            step++; nextAt += dt;
            if (step > 15) { step = 0; bar++; }
        }
    }
    A.play = function (name) {
        A.want = name;
        if (!A.music || !ctx) name = null;
        if (song === name) return;
        song = name; bar = step = 0;
        if (ctx) nextAt = ctx.currentTime + 0.08;
        clearInterval(timer);
        if (song) timer = setInterval(schedule, 40);
    };
    A.sync = function () { const w = A.want; if (A.music) { song = null; A.play(w); } else { clearInterval(timer); song = null; } };
    A.duck = v => { if (mus) mus.gain.setTargetAtTime(v ? 0.2 : 0.34, ctx.currentTime, 0.2); };

    /* ---------------------------------------------------------------- the truck you are sitting in */
    A.engine = function (go) {
        if (!go || !ctx) { if (eng) { try { eng.stop(); } catch (e) { /* already stopped */ } eng = null; } return; }
        if (eng) return;
        const a = ctx.createOscillator(), b = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), n = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain();
        a.type = 'sawtooth'; b.setPeriodicWave(waves[0.25]); f.type = 'lowpass'; f.frequency.value = 320; g.gain.value = 0;
        a.connect(f); b.connect(f); f.connect(g).connect(fx);
        n.buffer = noiseBuf; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 1500; nf.Q.value = 3; ng.gain.value = 0; n.connect(nf).connect(ng).connect(fx);
        a.start(); b.start(); n.start();
        eng = {a, b, f, g, nf, ng, stop() { a.stop(); b.stop(); n.stop(); g.disconnect(); ng.disconnect(); }, beep: 0};
    };
    A.rev = function (v, gas, quiet) {
        if (!eng || !ctx) return;
        const t = ctx.currentTime, f = 30 + v.rpm * 58 + (v.boost > 0 ? 14 : 0), mute = !A.sfx || quiet;
        eng.a.frequency.setTargetAtTime(f, t, 0.04); eng.b.frequency.setTargetAtTime(f * 2.01, t, 0.04);
        eng.f.frequency.setTargetAtTime(220 + v.rpm * 520 + (gas ? 260 : 0), t, 0.06);
        eng.g.gain.setTargetAtTime(mute ? 0 : 0.13 + (gas ? 0.1 : 0), t, 0.06);
        const loose = !!v.dust, slip = v.slide > 12 || v.braking && Math.abs(v.vf) > 90;
        eng.nf.frequency.setTargetAtTime(loose ? 420 : 1700, t, 0.05);
        eng.ng.gain.setTargetAtTime(mute ? 0 : loose ? 0.1 : slip ? Math.min(0.2, 0.07 + v.slide * 0.003) : 0, t, 0.05);
        if (v.rev && !mute && t > eng.beep) { eng.beep = t + 0.9; osc(0.5, 1180, t, 0.42, 0.1); }          // it's a truck; it beeps
    };

    /* ---------------------------------------------------------------- one-off noises */
    const now = () => ctx.currentTime;
    const N = {
        blip() { osc(0.5, 620, now(), 0.05, 0.16); }, pick() { osc(0.5, 520, now(), 0.05, 0.18); osc(0.5, 780, now() + 0.05, 0.07, 0.18); }, no() { osc(0.25, 160, now(), 0.16, 0.24, 90); },
        cash() { [988, 1319].forEach((f, i) => osc(0.5, f, now() + i * 0.07, 0.16 + i * 0.12, 0.18)); },
        count() { osc(0.5, 440, now(), 0.22, 0.3); }, go() { osc(0.5, 880, now(), 0.6, 0.32); }, lap() { [659, 784, 988].forEach((f, i) => osc(0.25, f, now() + i * 0.07, 0.13, 0.22)); },
        crash(k) { const v = Math.min(0.9, 0.25 + k / 160); hiss(now(), 0.16 + v * 0.18, 1500, v, 'lowpass', fx, 240); osc('triangle', 120, now(), 0.16, v * 0.8, 40); },
        shift() { hiss(now(), 0.11, 4200, 0.1, 'highpass'); }, cone() { osc('triangle', 300, now(), 0.07, 0.3, 160); }, splash() { hiss(now(), 0.7, 900, 0.6, 'lowpass', fx, 200); }, fall() { osc(0.5, 700, now(), 0.8, 0.25, 70); },
        boost() { hiss(now(), 0.4, 700, 0.35, 'bandpass', fx, 3600); [330, 440, 660].forEach((f, i) => osc(0.25, f, now() + i * 0.05, 0.09, 0.2)); },
        horn() { [311, 370, 466].forEach(f => osc('sawtooth', f / 2, now(), 0.55, 0.16, 0, fx, 0.03)); },
        toll() { osc(0.5, 1400, now(), 0.09, 0.2); osc(0.5, 1400, now() + 0.14, 0.09, 0.2); },
        bang() { for (let i = 0; i < 9; i++) { const t = now() + i * 0.13 + Math.random() * 0.1; osc('sine', 500 + Math.random() * 500, t, 0.22, 0.12, 1900); hiss(t + 0.2, 0.5, 2600, 0.5, 'lowpass', fx, 200); } },
        win() { ['C5', 'E5', 'G5', 'C5', 'E5', 'G5', 'E5', 'G5'].forEach((n, i) => osc(0.25, hz(n) * (i > 5 ? 2 : 1), now() + i * 0.11, i > 6 ? 0.8 : 0.12, 0.26)); },
        lose() { ['G4', 'F#4', 'F4', 'E4'].forEach((n, i) => osc(0.25, hz(n), now() + i * 0.24, i > 2 ? 0.9 : 0.22, 0.24)); },
        magnet() { [784, 1047, 1319, 1568].forEach((f, i) => osc(0.5, f, now() + i * 0.06, 0.12, 0.18)); },
        smash() { hiss(now(), 0.3, 3200, 0.6, 'lowpass', fx, 300); for (let i = 0; i < 4; i++) osc(0.25, 500 + Math.random() * 1400, now() + i * 0.03, 0.07, 0.14); },
        note() { const s = ['C4', 'D#4', 'F#4', 'A4', 'C5', 'D5']; osc('triangle', hz(s[Math.random() * 6 | 0]), now(), 0.6, 0.4); },
        beast(k) { const t = now(); ({roo: () => osc(0.25, 260, t, 0.12, 0.3, 160), emu: () => osc('triangle', 90, t, 0.3, 0.6, 70), sheep: () => { const o = osc(0.25, 420, t, 0.5, 0.22); for (let q = 0; q < 0.5; q += 0.03) o.frequency.setValueAtTime(q * 100 % 2 < 1 ? 420 : 380, t + q); }, camel: () => osc('sawtooth', 130, t, 0.6, 0.25, 80), croc: () => hiss(t, 0.5, 500, 0.5, 'bandpass'), devil: () => osc('sawtooth', 900, t, 0.4, 0.2, 1700)}[k] || (() => {}))(); },
        chime() { if (now() < greens) return; greens = now() + 6; [['A4', 1], ['C5', 2], ['D5', 1], ['E5', 1.5], ['F#5', 0.5], ['E5', 1], ['D5', 2], ['B4', 1], ['G4', 1.5], ['A4', 0.5], ['B4', 1], ['C5', 2]].reduce((t, n) => { osc(0.5, hz(n[0]) * 2, t, n[1] * 0.24, 0.16); return t + n[1] * 0.26; }, now()); },
        broke(id, n) {
            const t = now(), k = Math.min(6, n + 1);
            if (['tiles', 'ice'].includes(id)) for (let i = 0; i < k * 2; i++) osc('triangle', 1800 + Math.random() * 3200, t + Math.random() * 0.16, 0.09, 0.2);
            else if (id === 'cattle') osc('sawtooth', 170, t, 0.75, 0.3, 105, fx, 0.1);
            else if (id === 'pianos') for (let i = 0; i < k; i++) osc('triangle', hz(['C3', 'C#3', 'F#3', 'G4', 'G#4', 'B4'][i]), t + i * 0.02, 0.9, 0.24);
            else if (id === 'bees') { const o = osc('sawtooth', 210, t, 0.9, 0.16); for (let q = 0; q < 0.9; q += 0.03) o.frequency.setValueAtTime(200 + Math.random() * 60, t + q); }
            else if (['cake', 'loos', 'prawns', 'milk'].includes(id)) hiss(t, 0.22, 700, 0.6, 'lowpass', fx, 180);
            else if (id === 'fireworks') { osc('sine', 700, t, 0.3, 0.2, 2400); hiss(t + 0.28, 0.2, 2400, 0.4, 'lowpass'); }
            else { osc(0.12, 240 + Math.random() * 120, t, 0.12, 0.3, 90); hiss(t, 0.1, 1800, 0.3, 'lowpass'); }
        }
    };
    A.sound = function (name, a, b) { if (!on()) return; try { N[name](a, b); } catch (e) { /* a missed noise is not worth a crash */ } };
})();
