/* The mouse pointer. A plain white arrow on a pale pink path is no use to anybody, so here's one with an outline, a halo and a star on.
 * Drawn once at the start and handed to the browser as proper cursors, so they're as quick as the ordinary kind. */
(function () {
    'use strict';
    const WL = window.WL, P = WL.Pointer = {}, PLUM = '#4a1f5c';
    /* everything below is drawn in a box 32 across */
    const star = (g, x, y, r, k, a) => { g.beginPath(); for (let i = 0; i < 10; i++) { const q = a + i * Math.PI / 5, d = i % 2 ? r * k : r; g.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d); } g.closePath(); };
    const edge = (g, path, fill, w) => { g.lineJoin = g.lineCap = 'round'; path(); g.lineWidth = (w || 3) + 2.4; g.strokeStyle = 'rgba(255, 255, 255, .96)'; g.stroke(); path(); g.lineWidth = w || 3; g.strokeStyle = PLUM; g.stroke(); if (fill) { path(); g.fillStyle = fill; g.fill(); } };
    const wand = lit => g => {
        const stick = () => { g.beginPath(); g.moveTo(12.5, 12.5); g.lineTo(27.4, 27.4); }; g.lineCap = 'round'; [[8.4, 'rgba(255, 255, 255, .96)'], [6.2, PLUM], [3.4, '#ff7fb6']].forEach(q => { stick(); g.lineWidth = q[0]; g.strokeStyle = q[1]; g.stroke(); }); g.beginPath(); g.moveTo(14.6, 13.4); g.lineTo(26.2, 25); g.lineWidth = 1.1; g.strokeStyle = 'rgba(255, 255, 255, .85)'; g.stroke();
        const body = () => star(g, 10.4, 10.4, lit ? 10 : 9.2, 0.52, -Math.PI * 0.75), q = g.createLinearGradient(3, 3, 17, 17); q.addColorStop(0, lit ? '#ffffff' : '#fff6c4'); q.addColorStop(0.5, lit ? '#ffef9a' : '#ffd84f'); q.addColorStop(1, lit ? '#ffb347' : '#ff9f3a'); edge(g, body, q, 2.8); g.beginPath(); g.arc(8.7, 8.2, 1.5, 0, 7); g.fillStyle = 'rgba(255, 255, 255, .95)'; g.fill();
        if (lit) [[22.6, 7.4, 3.4], [7.2, 23, 3], [27.2, 15.2, 2.2]].forEach(s => { edge(g, () => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? s[2] * 0.36 : s[2]; g.lineTo(s[0] + Math.cos(a) * d, s[1] + Math.sin(a) * d); } g.closePath(); }, '#ff5c9c', 1.2); });
    };
    /* where the spells should go, or where Miri should. on: the button's held down */
    const target = on => g => {
        const R = on ? 8.6 : 10.4, ring = () => { g.beginPath(); g.arc(16, 16, R, 0, 7); }; [[6.4, 'rgba(255, 255, 255, .96)'], [4.4, PLUM], [2.1, on ? '#ff5c9c' : '#ffe27a']].forEach(q => { ring(); g.lineWidth = q[0]; g.strokeStyle = q[1]; g.stroke(); });
        for (let i = 0; i < 4; i++) { g.save(); g.translate(16, 16); g.rotate(i * Math.PI / 2); edge(g, () => { g.beginPath(); g.moveTo(-2.3, -R - 3.3); g.lineTo(2.3, -R - 3.3); g.lineTo(0, -R + 2.6); g.closePath(); }, on ? '#fff' : '#ff7fb6', 1.7); g.restore(); } edge(g, () => star(g, 16, 16.1, 3.5, 0.5, -Math.PI / 2), '#fff', 1.7);
    };
    /* somebody who can be turned round. on: got hold of them */
    const turn = on => g => { [1, -1].forEach(s => edge(g, () => { g.beginPath(); g.moveTo(16 + s * (on ? 12 : 13.6), 16); g.lineTo(16 + s * 6.8, 9.8); g.lineTo(16 + s * 6.8, 22.2); g.closePath(); }, on ? '#ff5c9c' : '#ff9cc4', 2.6)); edge(g, () => star(g, 16, 16.2, 5.6, 0.52, -Math.PI / 2), on ? '#fff' : '#ffe27a', 2); };
    const css = (draw, size, x, y, then) => { const at = k => { const c = document.createElement('canvas'), n = Math.round(size * k); c.width = c.height = n; const g = c.getContext('2d'); g.scale(n / 32, n / 32); draw(g); return `url(${c.toDataURL('image/png')})`; }, hot = `${Math.round(x * size / 32)} ${Math.round(y * size / 32)}, ${then}`, set = `image-set(${at(1)} 1x, ${at(2)} 2x) ${hot}`; return window.CSS && CSS.supports && CSS.supports('cursor', set) ? set : `${at(1)} ${hot}`; };
    P.set = kind => { const S = document.documentElement.style, L = {cur: [wand(false), 1.6, 1.6, 'auto'], 'cur-on': [wand(true), 1.4, 1.4, 'pointer'], 'cur-aim': [target(false), 16, 16, 'crosshair'], 'cur-walk': [target(true), 16, 16, 'crosshair'], 'cur-turn': [turn(false), 16, 16, 'grab'], 'cur-grip': [turn(true), 16, 16, 'grabbing']}; for (const k in L) { if (kind === 'plain') S.removeProperty('--' + k); else { const q = L[k]; S.setProperty('--' + k, css(q[0], kind === 'big' ? 56 : 34, q[1], q[2], q[3])); } } P.kind = kind; };
    P.drawings = {wand: wand(false), lit: wand(true), aim: target(false), walk: target(true), turn: turn(false), grip: turn(true)};
})();
