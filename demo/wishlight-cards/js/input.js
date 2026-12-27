/* Keyboard, mouse, controller, thumbs. Whoever moved last is in charge. */
(function () {
    'use strict';
    const WL = window.WL, I = WL.Input = {device: 'keys', aim: null}, down = new Set(), tapped = new Set(), clamp = WL.clamp;
    const MOVE = {KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0]}, TWIRL = ['Space', 'ShiftLeft', 'ShiftRight', 'KeyJ'], WISH = ['KeyE', 'KeyQ', 'KeyK'];
    let mouse = null, stick = null, pad = {x: 0, y: 0, b: []}, held = 0, padTap = new Set(), playing = false;
    const use = d => { if (I.device === d) return; I.device = d; document.body.classList.toggle('touch', d === 'touch'); document.body.classList.toggle('pad', d === 'pad'); WL.emit('device', d); };
    let moved = 0; I.playing = on => { playing = on; moved = performance.now(); document.body.classList.toggle('playing', on); if (!on) { mouse = null; stick = null; show(); down.clear(); tapped.clear(); } };
    const el = document.getElementById('stick'), show = () => { if (!el) return; el.hidden = !stick; if (stick) { el.style.transform = `translate(${stick.x0}px, ${stick.y0}px)`; el.firstElementChild.style.transform = `translate(${stick.dx * 44}px, ${stick.dy * 44}px)`; } };

    addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code; if (c === 'Tab') { use('keys'); return; } use('keys'); if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName) && c !== 'Escape') return;
        if (c === 'Escape' || c === 'KeyP') { if (!e.repeat) WL.emit('back', c); e.preventDefault(); return; }
        if (c === 'KeyM') { if (!e.repeat) WL.emit('map'); return; }
        if (playing) { if (MOVE[c] || TWIRL.includes(c) || WISH.includes(c)) { if (!e.repeat) tapped.add(c); down.add(c); e.preventDefault(); } return; }
        if (c === 'KeyQ' || c === 'KeyE') { WL.emit('turn', c === 'KeyQ' ? -0.785 : 0.785); return; }
        if (MOVE[c]) { const m = MOVE[c]; WL.emit('nav', m); e.preventDefault(); } else if (/^(Digit|Numpad)[1-9]$/.test(c)) WL.emit('digit', +c.slice(-1)); else if (c === 'Space' || c === 'Enter') { if (document.activeElement === document.body || !document.activeElement) { WL.emit('nav', [0, 0]); e.preventDefault(); } }
    });
    addEventListener('keyup', e => down.delete(e.code)); addEventListener('blur', () => { down.clear(); mouse = null; stick = null; show(); WL.emit('blur'); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) WL.emit('blur'); });

    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') use('touch'); }, true);
    const view = document.getElementById('view');
    if (view) {
        view.addEventListener('contextmenu', e => e.preventDefault()); /* a tap on the room mustn't go on to press something on the page it opens */ view.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, {passive: false});
        view.addEventListener('pointerdown', e => {
            if (e.pointerType === 'touch') { use('touch'); if (playing && !stick) { stick = {id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0}; show(); } } else { use('keys'); if (playing) { if (e.button === 2) tapped.add('Space'); else mouse = {x: e.clientX, y: e.clientY}; } } if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); WL.emit('poke', e);
        });
        addEventListener('pointermove', e => { moved = performance.now(); document.body.classList.remove('resting'); I.mx = e.clientX / innerWidth * 2 - 1; I.my = 1 - e.clientY / innerHeight * 2; I.px = e.clientX; I.py = e.clientY; if (stick && e.pointerId === stick.id) { let dx = (e.clientX - stick.x0) / 52, dy = (e.clientY - stick.y0) / 52; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; if (l > 1.5) { stick.x0 += (e.clientX - stick.x0) * 0.12; stick.y0 += (e.clientY - stick.y0) * 0.12; } } stick.dx = dx; stick.dy = dy; show(); } else if (mouse && e.pointerType !== 'touch') { mouse.x = e.clientX; mouse.y = e.clientY; } });
        const up = e => { if (stick && e.pointerId === stick.id) { stick = null; show(); } else if (e.pointerType !== 'touch') mouse = null; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
        view.addEventListener('wheel', e => { if (playing) { const o = WL.S.opts; o.zoom = clamp(o.zoom + Math.sign(e.deltaY) * 0.06, 0.72, 1.45); } }, {passive: true});
    }
    /* is anything being held down? Anywhere on the glass counts, for the games with only the one button */
    I.holding = () => !!(mouse || stick || pad.b[0] || I.device === 'pad' && Math.hypot(pad.x, pad.y) > 0.5 || [...down].some(c => MOVE[c] || TWIRL.includes(c)));
    /* left or right, off the keys or a stick. Fingers and mice know where they are already */
    I.side = () => { let x = 0; down.forEach(c => { if (MOVE[c]) x += MOVE[c][0]; }); if (I.device === 'pad') x += pad.x; return clamp(x, -1, 1); };
    /* buttons on the glass */
    I.press = k => tapped.add(k === 'wish' ? 'KeyE' : 'Space');

    /* once a frame, whatever is going on */
    I.poll = dt => {
        /* walking about on the keys with the mouse left alone: put the pointer away till it's wanted, unless it's doing the aiming */
        if (playing && !mouse && WL.S && WL.S.opts.aim && performance.now() - moved > 4000 && !document.body.classList.contains('resting')) document.body.classList.add('resting');
        const L = navigator.getGamepads ? navigator.getGamepads() : []; let g = null; for (const p of L) if (p && p.connected && p.axes.length > 1) { g = p; break; } if (!g) return; const dz = v => Math.abs(v) < 0.2 ? 0 : (v - Math.sign(v) * 0.2) / 0.8, b = g.buttons.map(q => q.pressed || q.value > 0.4); let x = dz(g.axes[0]), y = dz(g.axes[1]); if (b[14]) x = -1; if (b[15]) x = 1; if (b[12]) y = -1; if (b[13]) y = 1; const was = pad.b, hit = i => b[i] && !was[i]; if (x || y || b.some((v, i) => v && !was[i])) use('pad'); I.rx = dz(g.axes[2] || 0); I.ry = dz(g.axes[3] || 0);
        if (hit(8)) WL.emit('map'); if (hit(9)) WL.emit('back', 'pad'); if (playing) { if (hit(0) || hit(7) || hit(5)) padTap.add('twirl'); if (hit(2) || hit(3) || hit(6) || hit(4)) padTap.add('wish'); } else { if (hit(0)) { const a = document.activeElement; if (a && a !== document.body && a.click) a.click(); else WL.emit('nav', [0, 0]); } if (hit(1)) WL.emit('back', 'pad'); if (hit(2)) WL.emit('padx'); held -= dt; if (Math.abs(x) > 0.5 || Math.abs(y) > 0.5) { if (held <= 0) { held = pad.on ? 0.14 : 0.34; pad.on = true; WL.emit('nav', Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)]); } } else { held = 0; pad.on = false; } } pad.x = x; pad.y = y; pad.b = b;
    };
    /* what does she want to do? */
    I.read = run => {
        let x = 0, z = 0; down.forEach(c => { const m = MOVE[c]; if (m) { x += m[0]; z += m[1]; } }); if (I.device === 'pad') { x += pad.x; z += pad.y; } if (stick) { const l = Math.hypot(stick.dx, stick.dy); if (l > 0.14) { x = stick.dx; z = stick.dy; } }
        const at = run && run.screenAt; if (mouse && !x && !z && at) { const dx = mouse.x - at[0], dy = (mouse.y - at[1]) * 1.25, l = Math.hypot(dx, dy); if (l > 26) { const k = Math.min(1, (l - 20) / 60); x = dx / l * k; z = dy / l * k; } }
        I.aim = null; if (WL.S && !WL.S.opts.aim) { if (I.device === 'pad' && Math.hypot(I.rx, I.ry) > 0.3) I.aim = Math.atan2(I.rx, I.ry); else if (I.device === 'keys' && at && I.px !== undefined) I.aim = Math.atan2(I.px - at[0], (I.py - at[1]) * 1.25); } if (run) run.aim = I.aim;
        const o = {x, z, twirl: TWIRL.some(k => tapped.has(k)) || padTap.has('twirl'), wish: WISH.some(k => tapped.has(k)) || padTap.has('wish')}; tapped.clear(); padTap.clear(); return o;
    };
})();
