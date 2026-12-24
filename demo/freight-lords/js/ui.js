/* The signwriter's kit: elements, dialogs, tooltips, enamel, and the bits every screen shares. */
(function () {
    'use strict';
    const FL = window.FL, D = FL.D, R = FL.R, Art = FL.Art, U = D.UNITS, UI = FL.UI = {};
    const $ = UI.$ = id => document.getElementById(id);

    /* h('div.plate#x', {onclick, tip, ...}, children) */
    const h = UI.h = function (what, a, ...kids) {
        const m = what.match(/^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i), e = document.createElement(m[1] || 'div');
        (m[2].match(/[.#][\w-]+/g) || []).forEach(q => { if (q[0] === '.') e.classList.add(q.slice(1)); else e.id = q.slice(1); });
        if (e.tagName === 'BUTTON') e.type = 'button';
        if (a !== null && a !== undefined && (a.nodeType || typeof a !== 'object' || Array.isArray(a))) { kids.unshift(a); a = null; }
        for (const k in a || {}) { const v = a[k]; if (v === undefined || v === null || v === false) continue; if (k === 'tip') { e._tip = v; e.dataset.tip = '1'; } else if (k === 'cls') e.className += ' ' + v; else if (k === 'html') e.innerHTML = v; else if (k === 'style') e.style.cssText = v; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v); else if (v === true) e.setAttribute(k, ''); else e.setAttribute(k, v); }
        const put = c => { if (c === null || c === undefined || c === false) return; if (Array.isArray(c)) c.forEach(put); else e.append(c.nodeType ? c : String(c)); };
        kids.forEach(put);
        return e;
    };
    UI.esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
    UI.cap = s => s.charAt(0).toUpperCase() + s.slice(1);
    UI.wks = n => n === 1 ? '1 week' : n + ' weeks';
    /* Nobody clicks on a phone. */
    UI.tap = s => window.matchMedia && matchMedia('(pointer: coarse)').matches || innerWidth < 761 ? s.replace(/Right-click \(or press and hold\)/g, 'Press and hold').replace(/\bClick\b/g, 'Tap').replace(/\bclick\b/g, 'tap') : s;
    UI.opts = {sound: true, music: true, vol: 0.7, speed: 1, askEnd: true, news: true, autosave: true};

    /* ---------------------------------------------------------------- enamel and gold leaf */
    const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), css = c => 'rgb(' + c.map(v => Math.round(v)).join(',') + ')', mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    UI.livery = id => D.LIVERY.find(l => l.id === id) || {id: 'none', name: 'Nobody', c: '#a39c8c', d: '#6b665c', l: '#cbc4b2'};
    UI.skin = function (id) {
        const L = UI.livery(id), S = document.documentElement.style, d = hex(L.d), deep = mix(d, [10, 7, 5], id === 'white' || id === 'grey' ? 0.62 : 0.46);
        S.setProperty('--c', css(mix(hex(L.c), hex(L.d), id === 'white' || id === 'grey' || id === 'yellow' ? 0.5 : 0.08))); S.setProperty('--d', css(mix(d, [0, 0, 0], id === 'white' ? 0.35 : 0.1))); S.setProperty('--l', L.l); S.setProperty('--deep', css(deep));
        // speckled enamel
        const n = 128, t = Art.canvas(n, n), x = t.getContext('2d'), I = x.createImageData(n, n);
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const g = (FL.hash2(i, j) - 0.5) * 9 + (FL.noise(i / 8, j / 8) - 0.5) * 7 + (FL.hash2(i + 500, j) > 0.992 ? 12 : 0), p = (j * n + i) * 4; for (let c = 0; c < 3; c++) I.data[p + c] = deep[c] + g; I.data[p + 3] = 255; }
        x.putImageData(I, 0, 0);
        S.setProperty('--enamel', 'url(' + t.toDataURL() + ')');
        // the frame: gold edges, a stripe of livery, and a curl in each corner
        const w = 84, f = Art.canvas(w, w), g = f.getContext('2d'), gold = g.createLinearGradient(0, 0, w, w);
        gold.addColorStop(0, '#fff0b8'); gold.addColorStop(0.45, '#d9a640'); gold.addColorStop(1, '#8a5c18');
        g.fillStyle = '#0d0805'; g.fillRect(0, 0, w, w);
        g.fillStyle = gold; g.fillRect(2, 2, w - 4, w - 4);
        g.fillStyle = css(mix(hex(L.c), hex(L.d), 0.35)); g.fillRect(6, 6, w - 12, w - 12);
        g.strokeStyle = L.l; g.globalAlpha = 0.8; g.lineWidth = 2; g.strokeRect(12, 12, w - 24, w - 24); g.globalAlpha = 1;
        g.fillStyle = '#0d0805'; g.fillRect(19, 19, w - 38, w - 38); g.fillStyle = gold; g.fillRect(20, 20, w - 40, w - 40); g.fillStyle = '#0d0805'; g.fillRect(24, 24, w - 48, w - 48); g.clearRect(26, 26, w - 52, w - 52);
        [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(q => { g.save(); g.translate(q[0] ? w : 0, q[1] ? w : 0); g.scale(q[0] ? -1 : 1, q[1] ? -1 : 1); g.fillStyle = '#0d0805'; g.fillRect(1, 1, 26, 26); g.fillStyle = gold; g.fillRect(2, 2, 24, 24); g.fillStyle = css(hex(L.d)); g.fillRect(5, 5, 18, 18); g.strokeStyle = '#f3cf72'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.arc(14, 14, 6.4, Math.PI * 0.9, Math.PI * 2.35); g.stroke(); g.beginPath(); g.arc(15.4, 15.4, 2.8, Math.PI * 1.3, Math.PI * 2.8); g.stroke(); g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(8.6, 8.6, 1.5, 0, 7); g.fill(); g.restore(); });
        S.setProperty('--frame', 'url(' + f.toDataURL() + ')');
        const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = css(deep);
    };

    /* ---------------------------------------------------------------- pictures */
    UI.icon = (id, o) => Art.pic('icon', {id, l: o && o.l || 'none'}, Object.assign({w: 30, h: 30}, o));
    UI.face = (id, o) => { const c = Art.pic('face', {id}, Object.assign({w: 58, h: 64}, o)); return c; };
    UI.portrait = (id, k) => h('div.face', UI.face(id, {k}));
    UI.truck = (u, l, o) => Art.pic('card', {u, l: l || 'none'}, Object.assign({w: 62, h: 44, k: Math.max(1, Math.round((window.devicePixelRatio || 1) * 1.3))}, o));
    UI.dot = l => h('span.dotc', {style: 'background:' + UI.livery(l).c});
    UI.smallK = () => Math.max(1, Math.round((window.devicePixelRatio || 1) * 1));

    /* ---------------------------------------------------------------- dialogs */
    const stack = UI.stack = [];
    /* o: title, sub, body, buttons [{label, note, v, main, off, key}], cls, x (can be closed), clear, onclose. Resolves with the button's v. */
    UI.open = function (o) {
        let ok;
        const done = new Promise(r => { ok = r; }), veil = h('div.veil', {cls: o.clear ? 'clear' : ''}), dlg = h('div.dlg', {cls: o.cls || '', role: 'dialog', 'aria-label': o.title || ''}), W = {veil, dlg, done, o, body: h('div.body')};
        if (o.title) dlg.append(h('header', h('h2', o.title), o.sub ? h('span.sub', o.sub) : null));
        W.set = b => { W.body.textContent = ''; W.body.append(...[b].flat(9).filter(x => x !== null && x !== undefined && x !== false)); };
        if (o.body) W.set(typeof o.body === 'function' ? o.body(W) : o.body);
        dlg.append(W.body);
        W.close = v => { const i = stack.indexOf(W); if (i < 0) return; stack.splice(i, 1); veil.remove(); UI.untip(); if (o.onclose) o.onclose(v); ok(v); const t = stack[stack.length - 1]; if (!t && FL.Map) FL.Map.focus(); };
        W.foot = l => { const old = dlg.querySelector('footer'); if (old) old.remove(); if (!l || !l.length) return; dlg.append(h('footer', l.filter(Boolean).map(b => h('button.btn', {cls: (b.main ? 'main ' : '') + (b.cls || ''), disabled: b.off, tip: b.tip, onclick: () => { if (FL.Snd) FL.Snd.play(b.snd || 'click'); if (b.go) b.go(W); else W.close(b.v); }}, b.icon ? UI.icon(b.icon, {w: 24, h: 24, k: UI.smallK()}) : null, h('span', b.label, b.note ? h('small', b.note) : null))))); };
        W.foot(o.buttons);
        if (o.x) dlg.append(h('button.btn.x', {'aria-label': 'Close', onclick: () => { if (FL.Snd) FL.Snd.play('click'); W.close(); }}, '×'));
        veil.append(dlg);
        if (o.x) veil.addEventListener('pointerdown', e => { if (e.target === veil) W.close(); });
        $('modals').append(veil);
        stack.push(W);
        const f = dlg.querySelector('footer .btn.main:not(:disabled)') || dlg.querySelector('footer .btn:not(:disabled)');
        if (f && !o.nofocus) f.focus({preventScroll: true, focusVisible: false});
        return W;
    };
    UI.say = (title, text, o) => UI.open(Object.assign({title, body: text ? [].concat(text).map(t => typeof t === 'string' ? h('p.lead', t) : t) : null, buttons: [{label: 'OK', main: true}], x: true}, o)).done;
    UI.ask = (title, text, buttons, o) => UI.open(Object.assign({title, body: [].concat(text).map(t => typeof t === 'string' ? h('p.lead', t) : t), buttons}, o)).done;
    window.addEventListener('keydown', e => {
        const W = stack[stack.length - 1];
        if (!W) return;
        // whatever is on top gets the key, and nobody behind it does
        e.stopImmediatePropagation();
        const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName) && document.activeElement.type !== 'range';
        if (e.key === 'Escape') { if (W.o.x) { e.preventDefault(); W.close(); } return; }
        if (typing) return;
        if (W.o.onkey && W.o.onkey(e, W)) { e.preventDefault(); return; }
        if (e.key === 'Enter' && !(document.activeElement && document.activeElement.tagName === 'BUTTON' && W.dlg.contains(document.activeElement))) { const m = W.dlg.querySelector('footer .btn.main:not(:disabled)'); if (m) { e.preventDefault(); m.click(); } }
        if (/^[1-9]$/.test(e.key) && W.o.buttons) { const b = W.dlg.querySelectorAll('footer .btn')[e.key - 1]; if (b && !b.disabled) { e.preventDefault(); b.click(); } }
    });

    /* ---------------------------------------------------------------- tooltips: hover, or hold on a touch screen */
    const tip = $('tip');
    let tipFor = null, tipT = 0, holdT = 0, held = false;
    const fill = e => { let v = e._tip; if (typeof v === 'function') v = v(); if (!v) return false; tip.textContent = ''; if (typeof v === 'string') tip.innerHTML = v; else tip.append(...[].concat(v)); return true; };
    const place = (x, y) => { tip.hidden = false; const r = tip.getBoundingClientRect(); tip.style.left = Math.max(6, Math.min(innerWidth - r.width - 6, x + 14)) + 'px'; tip.style.top = Math.max(6, y + 20 + r.height > innerHeight ? y - r.height - 12 : y + 20) + 'px'; };
    UI.untip = () => { clearTimeout(tipT); tipFor = null; tip.hidden = true; };
    /* Show a tip that belongs to the map or a showdown rather than an element. */
    UI.tipAt = (html, x, y) => { tipFor = null; clearTimeout(tipT); if (!html) { tip.hidden = true; return; } tip.innerHTML = ''; if (typeof html === 'string') tip.innerHTML = html; else tip.append(html); place(x, y); };
    document.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const t = e.target.closest && e.target.closest('[data-tip]'); if (t !== tipFor) { if (tipFor || t) UI.untip(); tipFor = t; if (t) tipT = setTimeout(() => { if (tipFor === t && t.isConnected && fill(t)) place(e.clientX, e.clientY); }, 320); } });
    document.addEventListener('pointerdown', e => { UI.untip(); held = false; if (e.pointerType !== 'touch') return; const t = e.target.closest && e.target.closest('[data-tip]'); clearTimeout(holdT); if (t) holdT = setTimeout(() => { if (t.isConnected && fill(t)) { place(e.clientX - 40, e.clientY - 90); held = true; } }, 420); }, true);
    document.addEventListener('pointerup', () => { clearTimeout(holdT); if (held) setTimeout(() => { tip.hidden = true; }, 1600); }, true);
    document.addEventListener('pointercancel', () => clearTimeout(holdT), true);
    document.addEventListener('click', e => { if (held) { held = false; e.stopPropagation(); e.preventDefault(); } }, true);
    document.addEventListener('contextmenu', e => { if (e.target.closest && !e.target.closest('input')) e.preventDefault(); });

    /* ---------------------------------------------------------------- shared words and tables */
    const line = (a, b) => h('div.row', {style: 'justify-content:space-between;gap:12px'}, h('span.mute', a), h('b.num', b));
    UI.line = line;
    UI.unitInfo = function (id, n, extra) {
        const u = U[id];
        return UI.open({title: n ? R.exact(n, id) : u.name, cls: 'pop', x: true, clear: true, body: [
            h('div.row', {style: 'gap:12px;align-items:flex-start'}, h('div.plate', {style: 'padding:4px'}, UI.truck(id, extra && extra.l || 'none')), h('p', h('i', u.text))),
            h('div', {style: 'display:grid;grid-template-columns:1fr 1fr;gap:1px 18px;margin:8px 0'}, line('Hustle', u.a), line('Grit', u.d), line('Pressure', u.lo + '–' + u.hi), line('Nerve', u.hp), line('Speed', u.sp + ' hexes'), line('Horn', u.shots ? u.shots + ' blasts' : 'None'), line('Pallets', u.pal + (u.cold ? ' (cold)' : '')), line('A week', Math.round(u.km / 100) + ' tiles'), line('Upkeep', R.money(u.up)), line('Price', R.costText(u.cost))),
            u.fx.length ? h('div.col', {style: 'gap:3px'}, u.fx.map(f => h('div', h('b.gold', D.FX[f][0] + ': '), D.FX[f][1]))) : null, extra && extra.note ? h('p.mute', {style: 'margin-top:6px'}, extra.note) : null
        ], buttons: extra && extra.buttons});
    };
    UI.unitTip = (id, n) => { const u = U[id]; return '<b>' + (n ? R.exact(n, id) : u.name) + '</b><br>Hustle ' + u.a + ', Grit ' + u.d + ', pressure ' + u.lo + '–' + u.hi + ', nerve ' + u.hp + ', speed ' + u.sp + (u.shots ? ', horn ' + u.shots : '') + '<br>' + u.pal + ' pallets each' + (u.cold ? ', refrigerated' : '') + (u.fx.length ? '<br>' + u.fx.map(f => D.FX[f][0]).join(', ') : ''); };
    UI.gearTip = g => '<b>' + D.GEAR[g].name + '</b><br>' + UI.gearText(g) + '<br><i>' + D.GEAR[g].text + '</i>';
    const FXN = {hustle: 'Hustle', grit: 'Grit', charm: 'Charm', stamina: 'Stamina', morale: 'morale', luck: 'luck', vision: 'tiles of sight', coffee: 'coffee'};
    UI.gearText = function (g) {
        const f = D.GEAR[g].fx, out = [];
        Object.keys(f).forEach(k => { const v = f[k], s = v > 0 ? '+' : '−', a = Math.abs(v), p = Math.round(a * 100) + '%'; if (FXN[k]) out.push(s + a + ' ' + FXN[k]); else if (k === 'km') out.push(s + a / 100 + ' tiles a week'); else if (k === 'resist') out.push(v > 0 ? 'ignores ' + p + ' of enemy tricks' : 'enemy tricks land ' + p + ' more often'); else if (k === 'pay') out.push('+' + p + ' for deliveries'); else if (k === 'xp') out.push('+' + p + ' experience'); else if (k === 'cap') out.push('+' + p + ' pallets'); else if (k === 'fuel') out.push('−' + p + ' fuel'); else if (k === 'ranged') out.push('+' + p + ' horn pressure'); else if (k === 'recover') out.push(p + ' more trucks come back after a win'); else if (k === 'bush') out.push('off-road costs ' + p + ' less'); else if (k === 'cash') out.push('+' + R.money(a) + ' a week'); else if (k === 'cold') out.push('+' + a + ' refrigerated pallets'); else if (k === 'floodproof') out.push('drives through floods'); else if (k === 'refill') out.push('full thermos every Monday'); else if (k === 'favourOff') out.push('exclusive contracts cost a favour less'); });
        return UI.cap(out.join(', ')) + '.';
    };
    UI.trickText = (id, power) => { const t = D.TRICKS[id]; return t.text + (power ? ' About ' + power + '.' : ''); };
    UI.moraleWord = n => n >= 3 ? 'Beaming' : n === 2 ? 'Great' : n === 1 ? 'Good' : n === 0 ? 'Fine' : n === -1 ? 'Flat' : n === -2 ? 'Low' : 'Mutinous';
    UI.strength = function (mine, theirs) { const r = theirs / Math.max(1, mine); return r < 0.25 ? 'You’d barely notice them' : r < 0.55 ? 'You’d win comfortably' : r < 0.82 ? 'You’d probably win' : r < 1.15 ? 'Could go either way' : r < 1.7 ? 'You’d probably lose' : r < 3 ? 'You’d lose' : 'Don’t'; };
    UI.sign = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
    UI.costRow = c => { const P = R.me(FL.G.S); return h('span.row', {style: 'gap:10px;flex-wrap:wrap'}, Object.keys(c).filter(k => c[k]).map(k => h('span.row', {style: 'gap:3px', cls: P.res[k] < c[k] ? 'bad' : ''}, UI.icon(k, {w: 22, h: 22, k: UI.smallK()}), h('b.num', k === 'cash' ? R.money(c[k]) : Math.floor(c[k])))), Object.keys(c).some(k => c[k]) ? null : 'Free'); };

    /* ---------------------------------------------------------------- rows of trucks. Tap one, tap where it goes. Shared by depots and drivers meeting */
    /* rows: [{army, l (livery), keep (must keep one truck), label}] */
    UI.armies = function (rows, change) {
        let sel = null, split = false;
        const holders = rows.map(() => h('div.slots')), tools = h('div.row', {style: 'gap:6px'});
        const total = r => r.army.reduce((n, q) => n + (q ? q.n : 0), 0);
        const act = function (a, i, b, j) {
            const from = rows[a], to = rows[b], x = from.army[i], y = to.army[j];
            if (!x || a === b && i === j) return;
            const last = from.keep && a !== b && total(from) === x.n && !y;
            const move = n => { n = Math.max(1, Math.min(x.n - (last && n >= x.n ? 1 : 0), n)); if (x.n < 1 || n < 1) return; if (y && y.u === x.u) y.n += n; else if (!y) to.army[j] = {u: x.u, n}; else return; x.n -= n; if (!x.n) from.army[i] = null; FL.Snd.play('door'); change(); draw(); };
            if (split && (!y || y.u === x.u) && x.n > 1) { UI.howMany('How many ' + R.low(U[x.u].many) + '?', x.n - 1, Math.floor(x.n / 2)).then(n => { split = false; if (n) move(n); else draw(); }); return; }
            if (y && y.u !== x.u) { if (from.keep && a !== b && !y || false) return; from.army[i] = y; to.army[j] = x; FL.Snd.play('door'); change(); draw(); return; }
            if (last && x.n === 1) { FL.Game.note('Somebody has to drive something.'); return; }
            move(x.n);
        };
        const draw = function () {
            rows.forEach((r, a) => { holders[a].textContent = ''; r.army.forEach((q, i) => { const on = sel && sel[0] === a && sel[1] === i; holders[a].append(h('button.slot', {cls: (on ? 'sel ' : '') + (sel && !on && (!q || rows[sel[0]].army[sel[1]] && q.u === rows[sel[0]].army[sel[1]].u) ? 'ok' : ''), tip: q ? () => UI.unitTip(q.u, q.n) : null, 'aria-label': q ? R.exact(q.n, q.u) : 'Empty', oncontextmenu: e => { e.preventDefault(); if (q) UI.unitInfo(q.u, q.n, {l: r.l}); }, ondblclick: () => { if (q) { sel = null; draw(); UI.unitInfo(q.u, q.n, {l: r.l}); } }, onclick: e => { FL.Snd.play('click'); if (!sel) { if (q) { sel = [a, i]; if (e.shiftKey) split = true; } } else { const s = sel; sel = null; if (s[0] !== a || s[1] !== i) act(s[0], s[1], a, i); } draw(); }}, q ? [UI.truck(q.u, r.l), h('span.n', q.n)] : null)); }); });
            tools.textContent = '';
            const q = sel && rows[sel[0]].army[sel[1]];
            tools.append(h('button.btn.sm', {disabled: !q || q.n < 2, cls: split ? 'on' : '', onclick: () => { split = !split; draw(); }}, 'Split'), h('button.btn.sm', {disabled: !q, onclick: () => UI.unitInfo(q.u, q.n, {l: rows[sel[0]].l})}, 'Details'), h('button.btn.sm', {disabled: !q || rows[sel[0]].keep && total(rows[sel[0]]) === q.n, onclick: async () => { const s = sel, back = Math.round((U[q.u].cost.cash || 0) * q.n * 0.4 / 10) * 10; if (await UI.ask('Sell ' + R.low(R.exact(q.n, q.u)) + '?', 'Trev will give you ' + R.money(back) + '. Trev is not a charity.', [{label: 'Sell', v: true, main: true}, {label: 'Keep them'}], {x: true})) { rows[s[0]].army[s[1]] = null; R.me(FL.G.S).res.cash += back; FL.Snd.play('cash'); sel = null; change(); } draw(); }}, 'Sell'), h('span.small.mute', q ? split ? 'Tap an empty space for the split.' : 'Tap where they should go.' : 'Tap some trucks to move them.'));
        };
        draw();
        return {rows: holders, tools, draw, reset() { sel = null; split = false; draw(); }};
    };
    UI.howMany = function (title, max, start, o) {
        let n = Math.max(1, Math.min(max, start || max));
        const out = h('output', n), r = h('input', {type: 'range', min: 1, max, value: n, 'aria-label': title, oninput: () => { n = +r.value; show(); }}), note = h('p.center'), show = () => { out.textContent = n; r.value = n; if (o && o.note) { note.textContent = ''; note.append(o.note(n)); } };
        show();
        return UI.open({title, x: true, body: [h('div.step', {style: 'justify-content:center'}, h('button.btn', {onclick: () => { n = Math.max(1, n - 1); show(); }}, '−'), out, h('button.btn', {onclick: () => { n = Math.min(max, n + 1); show(); }}, '+')), r, note], buttons: [{label: 'OK', main: true, go: W => W.close(n)}, {label: 'Cancel', v: 0}]}).done;
    };
    /* A short summary of who is in a convoy. known: exact numbers or just an impression. */
    UI.convoy = (army, l, known) => h('div.mini-army', army.filter(Boolean).map(q => h('span', {tip: () => UI.unitTip(q.u, known ? q.n : 0)}, UI.truck(q.u, l, {w: 50, h: 34, k: UI.smallK()}), known ? q.n : UI.cap((D.CROWD.slice().reverse().find(c => q.n >= c[0]) || D.CROWD[0])[1].replace(/^(A|An|The) /, '').replace(/ of( the)?$/, '')))));
    UI.skillChip = (s, r, o) => h('button.skill', Object.assign({tip: () => '<b>' + D.SKILLS[s].name + '</b>, ' + D.RANKS3[r] + '<br>' + UI.skillText(s, r)}, o), UI.icon(M(s), {w: 28, h: 28}), h('div', h('b', D.SKILLS[s].name), h('span', D.RANKS3[r])));
    const M = s => FL.M.iconOf.skill(s);
    UI.skillText = (s, r) => { const k = D.SKILLS[s], v = k.per[r - 1]; return k.text(k.flat ? v : Math.round(v * 100), r); };
    UI.tab = (list, on, go) => h('div.tabs', list.map(t => h('button.btn', {cls: t[0] === on ? 'on' : 'quiet', onclick: () => { FL.Snd.play('click'); go(t[0]); }}, t[1])));
})();
