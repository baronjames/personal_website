/* Paper, ink, and things you can press. */
(function () {
    'use strict';
    const VALE = globalThis.VALE, {View, R, Mesh, Props, M} = VALE, UI = VALE.UI = {stack: []};
    const $ = id => document.getElementById(id);

    /* ---------------------------------------------------------------- making elements */
    /* somebody else may end up in the coat. asis(f): f is about another man altogether */
    const HERS = [[/\bHe\b/g, 'She'], [/\bhe\b/g, 'she'], [/\bHis\b/g, 'Her'], [/\bhis\b/g, 'her'], [/\bHim\b/g, 'Her'], [/\bhim\b/g, 'her'], [/\bhimself\b/g, 'herself']]; let raw = 0; UI.she = false; const own = UI.own = s => UI.she && !raw && typeof s === 'string' ? HERS.reduce((t, [a, b]) => t.replace(a, b), s) : s; UI.asis = f => { raw++; try { return f(); } finally { raw--; } };
    const h = UI.h = (tag, at, ...kids) => {
        const [name, ...cls] = tag.split('.'), e = document.createElement(name || 'div'); if (cls.length) e.className = cls.join(' ');
        if (at) for (const k in at) { const v = at[k]; if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (k === 'style') e.style.cssText = v; else if (k in e && k !== 'list' && k !== 'form') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
        const add = c => { if (c === null || c === undefined || c === false) return; if (Array.isArray(c)) c.forEach(add); else e.append(c.nodeType ? c : document.createTextNode(own(c))); }; kids.forEach(add); return e;
    };
    UI.btn = (label, f, o) => h('button.btn' + (o && o.cls ? '.' + o.cls : ''), Object.assign({type: 'button', onclick: e => { VALE.Snd && VALE.Snd.play('page'); f(e); }}, o && o.at), o && o.icon ? UI.icon(o.icon, 30) : null, h('span', null, label), o && o.key ? h('kbd', null, o.key) : null);
    UI.paras = t => t.split('\n').map(s => h('p', null, s));

    /* ---------------------------------------------------------------- little pictures, painted by the same hand as the big one */
    const cache = {}, STILL = {oak: 0};
    UI.pic = (key, make, w, ht, o) => { const k = key + w; if (!cache[k]) { const m = new Mesh(); make(m); const b = m.bounds(), c = [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2, (b[0][2] + b[1][2]) / 2], s = Math.max(b[1][0] - b[0][0], b[1][1] - b[0][1], (b[1][2] - b[0][2]) * 0.86), d = s * (o && o.far || 2.75) + 0.12, solid = R.solid(m); cache[k] = View.snap([{solid}], {w, h: ht || w, eye: [c[0] + d * 0.44, c[1] + d * 0.46, c[2] + d * 0.77], at: c, fov: 0.42}).toDataURL('image/png'); solid.free(); } return cache[k]; };
    UI.icon = (name, size) => { const s = size || 44, make = Props.ITEMS[name]; return h('img.icon', {src: make ? UI.pic('i_' + name, make, 96) : '', width: s, height: s, alt: '', draggable: false}); };
    /* somebody's head and shoulders */
    UI.face = (look, key, size) => { const k = 'f_' + key; if (!cache[k]) { const f = new VALE.Fig.Person(look); f.t = 3; f.quick = 99; f.yaw = 0.42; f.vars.staff = 0; f.tick(1); f.held.on = f.other.on = false; const s = f.size, y = f.head[1] - 0.08 * s; cache[k] = View.snap([{solid: f.solid, bones: f.bones}], {w: 150, eye: [0.12, y + 0.06, 1.75 * s], at: [0.0, y - 0.09 * s, 0], fov: 0.34}).toDataURL('image/png'); f.free(); } return h('img.face', {src: cache[k], width: size || 72, height: size || 72, alt: '', draggable: false}); };
    UI.forget = key => { Object.keys(cache).forEach(k => { if (k.startsWith('f_' + key)) delete cache[k]; }); };

    /* ---------------------------------------------------------------- sheets of paper on top of the picture */
    let lastFocus = null;
    UI.any = () => UI.stack.length > 0;
    UI.open = (el, o) => {
        o = o || {}; const wrap = h('div.sheet' + (o.cls ? '.' + o.cls : ''), {role: 'dialog', 'aria-modal': 'true', 'aria-label': o.label || ''}, el), item = {wrap, o}; if (!UI.stack.length) lastFocus = document.activeElement; $('ui').append(wrap); UI.stack.push(item); VALE.emit('sheet', true); if (o.dim !== false) wrap.classList.add('dim'); wrap.addEventListener('pointerdown', e => { if (e.target === wrap && o.close) o.close(); }); requestAnimationFrame(() => { wrap.classList.add('in'); const f = wrap.querySelector('[autofocus], .btn.main, .btn, button, input, select'); if (f && !o.nofocus) f.focus({preventScroll: true}); });
        item.shut = () => { if (item.gone) return; item.gone = true; UI.stack = UI.stack.filter(s => s !== item); wrap.classList.remove('in'); wrap.classList.add('out'); setTimeout(() => wrap.remove(), 260); if (!UI.stack.length) { VALE.emit('sheet', false); if (lastFocus && lastFocus.focus && document.body.contains(lastFocus)) lastFocus.focus({preventScroll: true}); } if (o.onshut) o.onshut(); }; return item;
    };
    UI.clear = () => { UI.stack.slice().forEach(s => s.shut()); };
    addEventListener('keydown', e => { const top = UI.stack[UI.stack.length - 1]; if (!top) return; if (e.key === 'Escape' && top.o.close) { e.preventDefault(); e.stopPropagation(); top.o.close(); return; } if (e.key === 'Tab') { const f = [...top.wrap.querySelectorAll('button, input, select, a[href], [tabindex="0"]')].filter(x => !x.disabled && x.offsetParent); if (!f.length) return; const a = f[0], b = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus(); } else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); } } if (/^[1-9]$/.test(e.key) && top.o.keys) { const b = top.wrap.querySelectorAll('[data-choice]')[+e.key - 1]; if (b && !b.disabled) { e.preventDefault(); b.click(); } } }, true);

    /* ---------------------------------------------------------------- a thing somebody says or thinks, under the picture */
    let subT = 0, subS = 0; const subs = [];
    UI.say = (text, o) => { if (!text) return; o = o || {}; if (o.now) { subs.length = 0; clearTimeout(subT); clearTimeout(subS); subT = 0; } subs.push([text, o]); if (subs.length > 4) subs.splice(0, subs.length - 4); if (!subT) next(); };
    const next = () => { const el = $('subs'), q = subs.shift(); if (!q) { el.classList.remove('on'); subT = 0; return; } const [t, o] = q; el.classList.remove('on'); clearTimeout(subS); subS = setTimeout(() => { el.className = 'on' + (o.voice ? ' voice' : ''); el.textContent = o.voice || o.asis ? t : own(t); }, o.now ? 0 : 140); subT = setTimeout(() => { el.classList.remove('on'); subT = setTimeout(next, 260); }, o.time || Math.max(2600, 1500 + t.length * 58)); };
    UI.hush = () => { subs.length = 0; clearTimeout(subT); clearTimeout(subS); subT = 0; $('subs').classList.remove('on'); };
    UI.saying = () => !!subT;
    /* a slip of paper in the corner */
    UI.slip = (text, icon, o) => { const e = h('div.slip' + (o && o.bad ? '.bad' : ''), null, icon ? UI.icon(icon, 34) : null, h('span', null, text)); $('slips').append(e); while ($('slips').children.length > 4) $('slips').firstChild.remove(); requestAnimationFrame(() => e.classList.add('in')); setTimeout(() => { e.classList.remove('in'); setTimeout(() => e.remove(), 400); }, o && o.time || 5200); };

    /* ---------------------------------------------------------------- numbers that behave */
    UI.num = n => n >= 1000 ? Math.round(n).toLocaleString('en-AU') : n >= 20 || Number.isInteger(n) ? String(Math.round(n)) : (Math.round(n * 10) / 10).toString();
    UI.stepper = (o) => { const out = h('output', null, String(o.value)), set = v => { v = Math.max(o.min || 0, Math.min(o.max(), v)); if (v === o.value) return; o.value = v; out.textContent = String(v); o.change(v); up(); }, step = o.by || 1, less = h('button', {type: 'button', 'aria-label': `Less ${o.name}`, onclick: e => set(o.value - step * (e.shiftKey ? 5 : 1))}, '−'), more = h('button', {type: 'button', 'aria-label': `More ${o.name}`, onclick: e => set(o.value + step * (e.shiftKey ? 5 : 1))}, '+'), up = () => { less.disabled = o.value <= (o.min || 0); more.disabled = o.value + step > o.max() + 1e-6 && o.value >= o.max() - 1e-6; }; up(); const all = o.all ? h('button.all', {type: 'button', onclick: () => set(o.value >= o.max() ? 0 : o.max())}, 'all') : null, e = h('div.stepper', null, less, out, more, all); let t; [[less, -1], [more, 1]].forEach(([b, d]) => { const stop = () => { clearInterval(t); clearTimeout(t); }; b.addEventListener('pointerdown', () => { stop(); t = setTimeout(() => { t = setInterval(() => set(o.value + d * step), 70); }, 380); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(k => b.addEventListener(k, stop)); }); e.refresh = up; e.set = set; return e; };
    UI.pick = (list, value, f, o) => h('div.choices' + (o && o.cls ? '.' + o.cls : ''), {role: 'radiogroup', 'aria-label': o && o.label || ''}, list.map(([k, name, sub]) => h('button.choice' + (k === value ? '.on' : ''), {type: 'button', role: 'radio', 'aria-checked': k === value ? 'true' : 'false', onclick: e => { const p = e.currentTarget.parentNode; [...p.children].forEach(c => { c.classList.toggle('on', c === e.currentTarget); c.setAttribute('aria-checked', c === e.currentTarget ? 'true' : 'false'); }); VALE.Snd && VALE.Snd.play('tick'); f(k); }}, h('b', null, name), sub ? h('small', null, sub) : null)));

    /* ---------------------------------------------------------------- paper made of nothing */
    UI.dress = () => { const p = VALE.Paint.paper(420, 420), q = VALE.Paint.paper(420, 420, '#dccfb2'); document.documentElement.style.setProperty('--paper', `url(${p.toDataURL('image/jpeg', 0.86)})`); document.documentElement.style.setProperty('--card', `url(${q.toDataURL('image/jpeg', 0.86)})`); }; void STILL; void M;
})();
