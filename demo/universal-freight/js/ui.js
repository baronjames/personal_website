/* Builds the panels and keeps them up to date. A panel appears the first time its `show` is true
 * and leaves when it stops being true, which is how CargoOffice takes the controls away in stage 5. */
(function () {
    'use strict';
    const ui = UF.ui = {};
    const A = UF.act, I = UF.ITEMS;
    const $ = id => document.getElementById(id);

    /* ---------------------------------------------------------------- helpers */
    const SVG = 'http://www.w3.org/2000/svg';
    function fill(n, attrs, kids) {
        Object.keys(attrs || {}).forEach(k => {
            const v = attrs[k];
            if (k === 'on') Object.keys(v).forEach(e => n.addEventListener(e, v[e]));
            else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v);
        });
        kids.forEach(k => { if (k !== null && k !== undefined && k !== false) n.append(k); });
        return n;
    }
    const el = (tag, attrs, ...kids) => fill(document.createElement(tag), attrs, kids);
    const sv = (tag, attrs, ...kids) => fill(document.createElementNS(SVG, tag), attrs, kids);
    const text = (n, s) => { s = String(s); if (n._t !== s) { n._t = s; n.textContent = s; } };
    const show = (n, on) => { if (n._h === !!on) return; n._h = !!on; n.toggleAttribute('hidden', !on); };
    const off = (n, dis) => { const v = dis ? 'true' : 'false'; if (n._d !== v) { n._d = v; n.setAttribute('aria-disabled', v); } };
    const bar = (n, f) => { const v = 'scaleX(' + UF.clamp(f || 0, 0, 1).toFixed(3) + ')'; if (n._b !== v) { n._b = v; n.style.transform = v; } };
    const btn = (label, fn, cls) => el('button', {type: 'button', class: 'btn' + (cls ? ' ' + cls : ''), on: {click: e => { if (e.currentTarget.getAttribute('aria-disabled') !== 'true') fn(e); else UF.play('nope'); }}}, label);
    const meter = () => { const i = el('i'), m = el('div', {class: 'meter'}, i); m.set = f => bar(i, f); return m; };
    const line = (label) => { const b = el('b'), l = el('div', {class: 'line'}, el('span', {}, label), b); l.val = b; return l; };
    const rate = n => UF.short(n) + '/s';

    let S, D, buyMode = 1;

    /* ---------------------------------------------------------------- feedback */
    ui.float = function (s, x, y) {
        const box = $('floats');
        if (box.childElementCount > 14) box.firstChild.remove();
        const f = el('div', {class: 'float'}, s);
        f.style.left = Math.min(innerWidth - 120, Math.max(4, x - 20 + (Math.random() - 0.5) * 50)) + 'px';
        f.style.top = (y - 30) + 'px';
        f.addEventListener('animationend', () => f.remove());
        setTimeout(() => f.remove(), 1200);
        box.append(f);
    };
    ui.toast = function (node, ms) {
        const t = el('div', {class: 'toast'}, node);
        const box = $('toasts');
        while (box.childElementCount > 3) box.firstChild.remove();
        box.append(t);
        setTimeout(() => t.remove(), ms || 4700);
    };
    const STICK = [['#fff', '#14263f'], ['#f4f45a', '#1c1c1c'], ['#c8281e', '#fff'], ['#006b3f', '#fff'], ['#14263f', '#ffb066'], ['#f26a1b', '#1c0b00']];
    function sticker(a) {
        const i = UF.STICKERS.indexOf(a), st = STICK[i % STICK.length], n = el('span', {class: 'sticker', title: a.hint}, a.name);
        n.style.setProperty('--sb', st[0]);
        n.style.setProperty('--sc', st[1]);
        n.style.transform = 'rotate(' + ((i * 37) % 9 - 4) + 'deg)';
        return n;
    }
    function roadsign(n) {
        const cur = UF.STAGES[n], next = UF.STAGES[n + 1], far = ['', '150 parcels', '40,000 parcels', '5 million km', 'Some way', 'Up', 'All of it', 'Not far now'][n];
        const box = $('sign');
        box.replaceChildren(el('div', {class: 'roadsign'},
            el('small', {}, el('span', {}, 'Stage ' + n)), el('b', {}, cur.name),
            next && n < 7 ? el('small', {}, el('span', {}, next.name), el('span', {}, far)) : null));
        setTimeout(() => box.replaceChildren(), 4300);
    }

    /* ---------------------------------------------------------------- the button */
    let lastHit = 0;
    function hit(x, y) {
        // a held Enter key repeats far faster than anyone can click
        const now = performance.now();
        if (x === undefined && now - lastHit < 90) return;
        lastHit = now;
        const b = $('deliver'), r = A.deliver();
        if (!r) { b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); UF.play('nope'); return; }
        UF.play('thud');
        if (S.finale.on) return;
        if (x === undefined) { const q = b.getBoundingClientRect(); x = q.left + q.width / 2; y = q.top; }
        ui.float(S.stage >= 6 ? '+' + UF.short(r.n) + ' kg' : S.set.nomoney ? '+' + UF.short(r.n) : r.pay ? '+' + UF.moneyShort(r.pay) : '+' + UF.short(r.n) + ' on the contract', x, y);
        ui.refresh();
    }
    ui.hit = hit;
    function deliverPanel() {
        const t = el('b', {}), s = el('span', {}), b = el('button', {type: 'button', id: 'deliver'}, t, s), chips = el('div', {class: 'chips'});
        let hold = 0, rep = 0;
        const stop = () => { clearTimeout(hold); clearInterval(rep); b.classList.remove('down'); };
        b.addEventListener('pointerdown', e => {
            if (e.button) return;
            const x = e.clientX, y = e.clientY;
            stop();
            hit(x, y);
            b.classList.add('down');
            hold = setTimeout(() => { if (!S.finale.on) rep = setInterval(() => hit(x, y), 170); }, 380);
        });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach(k => b.addEventListener(k, stop));
        window.addEventListener('blur', stop);
        b.addEventListener('contextmenu', e => e.preventDefault());
        b.addEventListener('click', e => { if (e.detail === 0) hit(); });
        return {
            nodes: [b, chips],
            update() {
                const f = S.finale;
                if (f.on) {
                    stopIf(stop);
                    const st = UF.FINALE[f.step];
                    text(t, st ? st.btn : 'Deliver a parcel');
                    text(s, st ? (UF.FINALE.length - f.step + 1) + ' to go' : 'Earn $4.50');
                } else {
                    text(t, 'Deliver a parcel');
                    if (S.stage >= 6) text(s, 'By hand, for old times’ sake');
                    else {
                        const foot = S.flags.fuel && S.fuel <= 0.01 && !S.set.autofuel;
                        let n = foot ? 1 : Math.max(1, Math.floor(D.click + D.rate * 0.08));
                        if (S.flags.booking && !S.contract) n = Math.min(n, Math.max(1, Math.floor(S.jobs)));
                        const each = S.flags.booking ? D.perParcel : 4.5 * D.revMult;
                        text(s, S.set.nomoney ? 'Earn nothing. It feels fine.' : S.flags.booking && S.jobs < 1 && !S.contract ? 'Waiting for the phone to ring' :
                            (foot ? 'On foot. Earn ' : 'Earn ') + (each * n < 1000 ? '$' + (each * n).toFixed(2) : UF.money(each * n)));
                    }
                }
                const list = f.on ? [] : S.boosts.map(x => [x.name + ' ' + (x.mult < 0.01 ? '' : '×' + +x.mult.toFixed(2) + ' ') + Math.ceil(x.t) + 's', x.mult >= 1 ? 'up' : 'down']);
                if (S.unpaid && !f.on) list.push(['Wages unpaid: fleet at half speed', 'down']);
                while (chips.childElementCount > list.length) chips.lastChild.remove();
                list.forEach((x, i) => { const n = chips.children[i] || chips.appendChild(el('span')); text(n, x[0]); n.className = 'chip ' + x[1]; });
            }
        };
    }
    let stopped = false;
    function stopIf(stop) { if (!stopped) { stopped = true; stop(); } }

    /* ---------------------------------------------------------------- dock */
    function bookingsPanel() {
        const wait = line('Bookings waiting'), d = el('i', {class: 'd'}), c = el('i', {class: 'c'}), scale = el('div', {class: 'scale'}, d, c);
        const inn = el('span', {class: 'swatch', style: '--k:var(--hivis)'}), out = el('span', {class: 'swatch', style: '--k:var(--fill)'}), hint = el('p', {class: 'note'});
        const slider = el('input', {type: 'range', min: 0, max: 1000, step: 1, 'aria-label': 'Price per parcel'}), price = el('b', {class: 'n'});
        const lo = Math.log(UF.PRICE_MIN), span = Math.log(UF.PRICE_MAX) - lo;
        slider.addEventListener('input', () => { A.price(Math.exp(lo + slider.value / 1000 * span)); ui.refresh(); });
        const nudge = f => () => { A.price(S.price * f); ui.refresh(); };
        const down = btn('Cheaper', nudge(1 / 1.05)), up = btn('Dearer', nudge(1.05)), pl = el('div', {class: 'line'}, el('span', {}, 'Price per parcel'), price);
        const auto = el('input', {type: 'checkbox'}), autoL = el('label', {class: 'check'}, auto, 'Let the rate engine set it');
        auto.addEventListener('change', () => { S.settings.autoprice = auto.checked; });
        const ctl = el('div', {class: 'btns'}, down, up), repl = line('Reputation'), rep = meter(), mk = itemRow('mkt');
        const priceBox = el('div', {style: 'display:grid;gap:6px'}, pl, slider, ctl, autoL), mkBox = el('div', {class: 'rows'}, mk.node);
        return {
            nodes: [wait, scale, el('div', {class: 'line note'}, inn, out), hint, priceBox, repl, rep, mkBox],
            update() {
                const cap = D.rate + S.manual * 0.7, m = Math.max(D.demand, cap, 0.1);
                text(wait.val, UF.short(Math.floor(S.jobs)));
                bar(d, D.demand / m); bar(c, cap / m);
                text(inn, 'Coming in ' + rate(D.demand));
                text(out, 'Going out ' + rate(cap));
                const idle = 1 - D.demand / Math.max(cap, 0.01);
                hint.className = 'note hint' + (S.late ? ' warn' : '');
                text(hint, S.late ? 'Customers are waiting ' + UF.time(Math.min(D.wait, 5999)) + (S.perm.next ? '. The fleet cannot keep up. Add to it.' : '. Raise the price or add trucks before your reputation goes.') :
                    D.rate < 0.1 ? 'A lower price brings in more bookings.' :
                        idle > 0.12 && S.jobs < D.rate * 4 ? Math.round(idle * 100) + '% of the fleet has nothing to carry. Lower the price or do some marketing.' :
                            D.demand > cap * 1.12 ? 'More freight than trucks.' + (S.set.autoprice ? '' : ' You could charge more.') : 'Well balanced. The fleet is busy and nobody is waiting long.');
                const auto_ = !!S.set.autoprice, on = auto_ && S.settings.autoprice !== false, gone = S.perm.next > 0;
                show(priceBox, !gone);
                show(autoL, auto_); auto.checked = on;
                show(ctl, !on); slider.disabled = on;
                text(price, '$' + S.price.toFixed(2));
                if (document.activeElement !== slider || on) slider.value = Math.round((Math.log(S.price) - lo) / span * 1000);
                text(repl.val, UF.pct(S.rep) + (S.late ? ', falling' : S.rep > 0.995 ? '' : ', rising'));
                rep.set(S.rep); rep.classList.toggle('low', S.rep < 0.45);
                show(mkBox, S.stage >= 2 && !S.set.nomkt);
                if (S.stage >= 2) mk.update();
            }
        };
    }
    function fuelPanel() {
        const m = meter(), tank = line('In the tank'), pr = line('Price today'), b = btn('', () => { if (A.fuel()) { UF.play('buy'); ui.refresh(); } });
        return {
            nodes: [tank, m, pr, b],
            update() {
                const card = S.set.autofuel;
                text(tank.val, card ? 'On the card' : UF.short(S.fuel) + ' of ' + UF.short(D.tank) + ' L');
                m.set(S.fuel / D.tank); m.classList.toggle('low', S.fuel < D.tank * 0.2);
                const p = S.fuelPrice;
                text(pr.val, '$' + p.toFixed(2) + '/L' + (p < 1.6 ? ', cheap' : p > 2.35 ? ', daylight robbery' : ''));
                pr.val.className = p < 1.6 ? 'ok' : p > 2.35 ? 'warn' : '';
                show(b, !card);
                const cost = (D.tank - S.fuel) * p;
                text(b, D.tank - S.fuel < 0.5 ? 'Tank is full' : S.cash >= cost ? 'Fill up, ' + UF.moneyShort(cost) : 'Put in ' + UF.moneyShort(S.cash) + ' worth');
                off(b, D.tank - S.fuel < 0.5 || S.cash < p * 0.5);
            }
        };
    }
    function shopPanel() {
        const m = meter(), l = line('Condition'), n = el('p', {class: 'note'}), b = btn('', () => { if (A.service()) { UF.play('buy'); ui.refresh(); } });
        return {
            nodes: [l, m, n, b],
            update() {
                const c = S.cond;
                text(l.val, UF.pct(c)); m.set(c); m.classList.toggle('low', c < 0.6);
                text(n, S.set.autoservice ? 'The fleet books itself in.' : c < 0.6 ? 'Worn out. Everything runs slower until it is serviced.' : c < 0.75 ? 'Starting to rattle. Below 60% it slows down.' : 'Running well.');
                n.className = 'note' + (c < 0.6 ? ' warn' : '');
                show(b, !S.set.autoservice);
                text(b, c > 0.995 ? 'Nothing to fix' : 'Service, ' + UF.moneyShort(D.service));
                off(b, c > 0.995 || S.cash < D.service);
            }
        };
    }
    function smokoPanel() {
        const n = el('p', {class: 'note'}), b = btn('', () => { if (A.smoko()) { UF.play('kettle'); ui.refresh(); } });
        return {
            nodes: [n, b],
            update() {
                const on = S.boosts.some(x => x.id === 'smoko');
                text(n, S.stage >= 6 ? 'SMOKO.EXE: idle for 7 seconds, then double output for 45. Nobody knows why it works.' : 'Everyone stops for 7 seconds, then works at double speed for 45.');
                text(b, on ? 'Kettle’s on' : S.smokoIn > 0 ? 'Next smoko in ' + UF.time(S.smokoIn) : 'Call smoko');
                off(b, S.smokoIn > 0);
            }
        };
    }
    function tenderPanel() {
        const who = el('b'), what = el('span', {class: 'note'}), pm = meter(), pl = line('Delivered'), tm = meter(), tl = line('Time left');
        const act = el('div', {style: 'display:grid;gap:7px'}, el('div', {}, who, el('br'), what), pl, pm, tl, tm), list = el('div', {class: 'cards'}), none = el('p', {class: 'note'}, 'No tenders right now. Someone will want something soon.');
        let sig = '';
        return {
            nodes: [act, list, none],
            update() {
                const c = S.contract;
                show(act, !!c); show(list, !c && S.offers.length); show(none, !c && !S.offers.length);
                if (c) {
                    text(who, c.client); text(what, c.what + ', pays ' + UF.money(c.pay));
                    text(pl.val, UF.short(Math.floor(c.need - c.left)) + ' of ' + UF.short(c.need)); pm.set(1 - c.left / c.need);
                    text(tl.val, UF.time(c.t)); tm.set(c.t / c.secs); tm.classList.toggle('low', c.t / c.secs < c.left / c.need);
                    sig = '';
                    return;
                }
                const s = S.offers.map(o => o.client + o.need).join('|');
                if (s !== sig) {
                    sig = s;
                    list.replaceChildren(...S.offers.map((o, i) => {
                        const b = btn('Take it', () => { const k = S.offers.indexOf(o); if (k >= 0 && A.accept(k)) { UF.play('buy'); ui.refresh(); } }, o.tier === 2 ? '' : 'go');
                        return el('div', {class: 'item'}, el('span', {}, el('b', {}, o.client), el('br'), el('span', {class: 'note'}, o.what + ': ' + UF.short(o.need) + ' in ' + o.secs + 's')), b,
                            el('span', {class: 'note'}, UF.TIERS[o.tier].name + ', pays ' + UF.money(o.pay)));
                    }));
                }
            }
        };
    }

    /* ---------------------------------------------------------------- rows for things you buy */
    function itemRow(id) {
        const it = I[id], n = el('span', {class: 'n'}), note = el('span', {class: 'note'}), b = btn('', () => {
            const k = it.cat === 'mkt' ? 1 : UF.buyCount(S, id, buyMode);
            if (A.buy(id, k)) { UF.play('buy'); ui.refresh(); }
        });
        const node = el('div', {class: 'item'}, el('span', {}, el('b', {}, it.name, n), el('br'), note), b);
        return {
            node, note,
            update(noteText) {
                const own = S.own[id], room = UF.room(S, id), k = it.cat === 'mkt' ? 1 : UF.buyCount(S, id, buyMode), cost = UF.costOf(S, id, k);
                text(n, own ? own : '');
                text(note, noteText || (id === 'mkt' ? 'Level ' + own + '. Each level brings 45% more bookings.' : it.note || ''));
                text(b, room < 1 ? (it.slot ? 'No room' : 'Enough') : (k > 1 ? '+' + k + ' for ' : '') + (it.cat === 'planet' ? UF.short(cost) + ' kg' : UF.moneyShort(cost)));
                off(b, room < 1 || cost > UF.purse(S, id));
            }
        };
    }
    function seg() {
        const box = el('span', {class: 'seg', role: 'group', 'aria-label': 'How many to buy'});
        [[1, '1'], [10, '10'], ['max', 'Max']].forEach(m => box.append(el('button', {type: 'button', on: {click: () => { buyMode = m[0]; ui.refresh(); }}}, m[1])));
        box.update = () => [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', [1, 10, 'max'][i] === buyMode ? 'true' : 'false'));
        return box;
    }

    /* ---------------------------------------------------------------- yard */
    function fleetPanel() {
        const s = seg(), rows = {}, box = el('div', {class: 'rows'}), old = el('p', {class: 'note'}), warn = el('p', {class: 'note warn'});
        UF.VEH.forEach(id => { rows[id] = itemRow(id); box.append(rows[id].node); });
        const nw = itemRow('nephew');
        box.prepend(nw.node);
        const slotName = {lane: ['lane', 'lanes'], berth: ['berth', 'berths'], gate: ['gate', 'gates']};
        return {
            nodes: [el('div', {class: 'line'}, el('span', {class: 'note'}, 'Buy'), s), warn, box, old],
            title: () => D.rate ? rate(D.rate) : '',
            update() {
                s.update();
                show(nw.node, S.stage < 3); show(s.parentNode, S.stage >= 2);
                if (S.stage < 3) nw.update('0.4/s. ' + I.nephew.note);
                const legacy = [];
                UF.VEH.forEach(id => {
                    const it = I[id], own = S.own[id], live = S.stage >= it.from && S.stage <= it.to && (!it.needs || S.done[it.needs]);
                    show(rows[id].node, live);
                    if (!live) { if (own) legacy.push(own + ' ' + it.name.toLowerCase() + (own > 1 ? 's' : '')); return; }
                    const v = D.veh[id], each = it.rate * UF.M[id] * D.common;
                    let t = rate(each) + ' each';
                    if (it.slot) { const sl = UF.slots(S, it.slot); t += ', ' + own + ' of ' + sl + ' ' + slotName[it.slot][sl === 1 ? 0 : 1]; }
                    if (it.crew > 1 && !S.set.nocrew) t += ', crew of ' + it.crew;
                    if (v && v.crewed < v.n) t = v.crewed + ' of ' + v.n + ' crewed. ' + t;
                    rows[id].update(t);
                });
                show(old, legacy.length); text(old, 'Still running: ' + legacy.join(', ') + '.');
                show(warn, D.crewShort > 0); text(warn, 'Short ' + D.crewShort + ' driver' + (D.crewShort === 1 ? '' : 's') + '. Trucks without one stay in the yard.');
            }
        };
    }
    function crewPanel() {
        const ids = ['driver', 'mech', 'admin'], rows = ids.map(itemRow), w = line('Wages');
        return {
            nodes: [el('div', {class: 'rows'}, ...rows.map(r => r.node)), w],
            update() {
                const n = S.own.driver;
                rows[0].update(n + ' of ' + D.crewNeed + ' needed.' + (S.set.autocrew ? ' Hired automatically.' : ''));
                rows[1].update(S.set.autoservice ? 'The fleet services itself now. They still like to look.' : S.own.mech ? 'Covering ' + S.own.mech * 8 + ' vehicles of ' + D.units + '.' : I.mech.note);
                rows[2].update();
                text(w.val, UF.moneyShort(D.wages) + '/s');
            }
        };
    }
    const LAND = '142.5,-10.7 143.5,-14.3 145.3,-15.2 145.9,-17 146.4,-19 148.5,-20.2 149.6,-22.3 150.8,-23.3 152.3,-24.8 153.1,-25.8 153.1,-27.3 153.6,-28.6 153.1,-30.3 152.5,-32.2 151.3,-33.6 150.7,-35.2 150,-37.1 148,-37.9 146.4,-39.1 145.4,-38.4 144.7,-38.1 143.5,-38.8 141.6,-38.4 140,-37.4 139.6,-36.2 138.1,-35.6 138.5,-34.8 138,-34.2 137.7,-35.1 136.9,-35.2 137.5,-34 137.8,-32.6 137,-33.5 136,-34.9 135.2,-34.5 134.2,-33 133.6,-32.1 131.2,-31.5 129,-31.7 126,-32.3 124.2,-33 123.5,-33.9 121.9,-33.9 120,-33.9 118,-35 116.5,-35 115.1,-34.3 115.7,-33.3 115.7,-31.8 114.9,-29.6 114.1,-27.5 113.4,-26.2 113.7,-24.9 113.4,-24 113.8,-22.6 114.2,-21.8 114.7,-22.2 115.5,-21.5 116.8,-20.6 118.6,-20.3 121,-19.6 122.2,-18 122.9,-16.5 123.6,-17.4 124.4,-16.3 125.2,-14.7 126.9,-13.8 128.2,-14.9 129.6,-14.9 130.8,-12.4 132.6,-11.4 135,-12.2 136.8,-12.2 135.9,-13.6 135.5,-14.9 137,-15.9 139.2,-17.4 140.9,-17.5 141.6,-15 141.6,-12.6 142.1,-11';
    const TAS = '144.7,-40.7 146.6,-41.1 148.3,-40.9 148.3,-42.2 147.9,-43.2 146.9,-43.6 146,-43.5 145.3,-42.4 144.7,-41.2';
    const px = lon => (lon - 112) * 8.6, py = lat => (-lat - 9.5) * 9.6;
    function mapPanel() {
        const path = s => 'M' + s.split(' ').map(p => { const q = p.split(',').map(Number); return px(q[0]).toFixed(1) + ' ' + py(q[1]).toFixed(1); }).join('L') + 'Z';
        const lanes = sv('g'), cities = {}, info = el('p', {class: 'note'}), note = el('p', {class: 'note'});
        const s = sv('svg', {id: 'aus', viewBox: '0 0 402 334', role: 'group', 'aria-label': 'Map of depots'}, sv('path', {class: 'land', d: path(LAND)}), sv('path', {class: 'land', d: path(TAS)}), lanes);
        const LEFT = {MEL: 1, ADL: 1, ASP: 1}, UPR = {SYD: 1};
        Object.keys(UF.CITIES).forEach(k => {
            const q = UF.CITIES[k], x = px(q[1]), y = py(q[2]);
            const go = () => { if (A.depot(k)) { UF.play('unlock'); sig = -1; ui.refresh(); } else if (!S.depots.includes(k)) UF.play('nope'); };
            const over = () => { text(note, S.depots.includes(k) ? q[0] + ': open.' : q[0] + '. ' + (UF.CITY_NOTE[k] || '')); };
            const g = sv('g', {class: 'city', tabindex: 0, role: 'button', on: {click: go, keydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }, pointerenter: over, focus: over}},
                sv('circle', {cx: x, cy: y, r: 13, style: 'fill:transparent;stroke:none'}), sv('circle', {cx: x, cy: y, r: 5}),
                sv('text', {x: x + (LEFT[k] ? -8 : 8), y: y + (UPR[k] ? -3 : k === 'CBR' ? 9 : k === 'WGA' ? -5 : 3.5), 'text-anchor': LEFT[k] || k === 'WGA' ? 'end' : 'start'}, q[0]));
            if (k === 'WGA') g.lastChild.setAttribute('x', x + 2);
            cities[k] = g;
            s.append(g);
        });
        let sig = 0;
        return {
            nodes: [info, s, note],
            title: () => S.depots.length + ' of 12 depots',
            update() {
                const c = UF.depotCost(S), can = S.cash >= c, full = S.depots.length >= 12;
                text(info, full ? 'Every depot is open. ' + UF.lanes(S) + ' linehaul lanes.' : 'Next depot ' + UF.moneyShort(c) + '. Each one adds bookings and a linehaul lane to every other depot (' + UF.lanes(S) + ' now).');
                Object.keys(cities).forEach(k => {
                    const open = S.depots.includes(k), cls = 'city' + (open ? ' open' : can ? ' can' : '');
                    if (cities[k]._c !== cls) { cities[k]._c = cls; cities[k].setAttribute('class', cls); cities[k].setAttribute('aria-label', UF.CITIES[k][0] + (open ? ' depot, open' : ', open a depot')); }
                });
                if (!note._t) text(note, 'Pick a city to open a depot.');
                if (sig !== S.depots.length) {
                    sig = S.depots.length;
                    lanes.replaceChildren();
                    S.depots.forEach((a, i) => S.depots.slice(i + 1).forEach(b => {
                        const p = UF.CITIES[a], q = UF.CITIES[b];
                        lanes.append(sv('line', {class: 'lane', x1: px(p[1]), y1: py(p[2]), x2: px(q[1]), y2: py(q[2])}));
                    }));
                }
            }
        };
    }
    function globalPanel() {
        const g = itemRow('gateway'), names = el('p', {class: 'note'});
        return {
            nodes: [el('div', {class: 'rows'}, g.node), names],
            title: () => S.own.gateway + ' of 8',
            update() {
                g.update('Bookings +50%, five berths, six gates.');
                show(names, S.own.gateway > 0);
                text(names, 'Open: ' + UF.GATEWAYS.slice(0, S.own.gateway).join(', ') + '.');
            }
        };
    }
    function rivalsPanel() {
        const rows = UF.RIVALS.map(r => {
            const p = sv('path'), l = sv('line', {x1: 0, x2: 84}), n = el('span', {class: 'note'});
            const b = btn('', () => { if (A.acquire(r.id)) { UF.play('cash'); ui.refresh(); } });
            const node = el('div', {class: 'rival'}, el('span', {}, el('b', {}, r.name), el('br'), n), sv('svg', {class: 'spark', viewBox: '0 0 84 26', 'aria-hidden': 'true'}, l, p), b);
            return {r, p, l, n, b, node};
        });
        let tick = 0;
        return {
            nodes: [el('p', {class: 'note'}, 'Prices wander. The dashed line is what each company is usually worth.'), el('div', {}, ...rows.map(x => x.node))],
            title: () => 'Market share ' + ['8%', '17%', '29%', '41%', '55%', '68%', '80%', '93%', 'yes'][UF.rivalsOwned(S)],
            update() {
                tick++;
                rows.forEach(x => {
                    const own = S.rivals[x.r.id], idx = UF.RIVALS.indexOf(x.r);
                    show(x.node, !own && idx < UF.rivalsOwned(S) + 4 || own);
                    text(x.n, own ? 'Yours. ' + x.r.perk : 'Bookings +' + Math.round((x.r.fx.demand - 1) * 100) + '%. ' + x.r.perk);
                    show(x.p.ownerSVGElement, !own);
                    if (own) { text(x.b, 'Acquired'); off(x.b, true); return; }
                    const v = UF.rivalPrice(S, x.r), rel = v / x.r.base;
                    text(x.b, UF.moneyShort(v)); off(x.b, S.cash < v);
                    x.b.classList.toggle('go', S.cash >= v && rel < 0.85);
                    if (tick % 5 === 1) {
                        const t0 = S.time, y = q => 26 - (q - 0.5) * 26;
                        let d = '';
                        for (let i = 0; i <= 28; i++) d += (i ? 'L' : 'M') + (i * 3) + ' ' + y(UF.rivalPrice({time: Math.max(0, t0 - (28 - i) * 3)}, x.r) / x.r.base).toFixed(1);
                        x.p.setAttribute('d', d); x.l.setAttribute('y1', y(1)); x.l.setAttribute('y2', y(1));
                    }
                });
            }
        };
    }
    function planetPanel() {
        const s = seg(), rows = UF.PLANET.map(id => { const r = itemRow(id), m = meter(); r.node.append(m); r.m = m; r.id = id; return r; });
        const mat = line('Material on hand'), gone = line('Earth consigned'), gm = meter(), tip = el('p', {class: 'note'});
        const auto = el('input', {type: 'checkbox'}), autoL = el('label', {class: 'check'}, auto, 'Let CargoOffice buy whatever is slowest');
        auto.addEventListener('change', () => { S.planet.autobuy = auto.checked; });
        return {
            nodes: [gone, gm, mat, tip, el('div', {class: 'line'}, el('span', {class: 'note'}, 'Build'), s), el('div', {class: 'rows chain'}, ...rows.map(r => r.node)), autoL],
            title: () => UF.num(D.rate) + ' kg/s',
            update() {
                s.update();
                const f = S.planet.gone / UF.EARTH;
                text(gone.val, f >= 1 ? 'All of it' : f > 0.001 ? UF.pct(f, 1) : UF.short(S.planet.gone) + ' kg');
                gm.set((Math.log10(Math.max(1e13, S.planet.gone)) - 13) / (Math.log10(UF.EARTH) - 13));
                text(mat.val, UF.num(S.planet.mat) + ' kg');
                text(tip, f >= 1 ? 'There is nowhere left to deliver from.' : D.neck === 'power' ? 'Not enough power. Everything is running at ' + UF.pct(D.powerUse) + '.' : 'Freight is packed, lifted, then stored. ' + I[D.neck].name + ' are the slowest link.');
                const top = Math.max(...UF.PLANET.map(k => D.out[k])) || 1;
                rows.forEach(r => { r.update((r.id === D.neck && f < 1 ? 'Slowest link. ' : '') + UF.short(D.out[r.id]) + ' kg/s'); r.m.set(D.out[r.id] / top); r.m.classList.toggle('low', r.id === D.neck && f < 1); });
                show(autoL, S.set.autobuy); auto.checked = S.planet.autobuy;
            }
        };
    }
    function stepper(get, dn, up) {
        const v = el('b'), a = el('button', {type: 'button', 'aria-label': 'Less', on: {click: () => { if (dn()) UF.play('buy'); ui.refresh(); }}}, '−'), b = el('button', {type: 'button', 'aria-label': 'More', on: {click: () => { if (up()) UF.play('buy'); ui.refresh(); }}}, '+');
        const n = el('span', {class: 'step'}, a, v, b);
        n.update = free => { text(v, get()); off(a, get() <= 0); off(b, !free); };
        return n;
    }
    function starPanel() {
        const n = line('Couriers'), g = line('Growth'), f = line('Universe surveyed'), fm = meter(), ret = line('Sending things back'), rm = meter(), pts = el('p', {class: 'note'}), tip = el('p', {class: 'note'});
        const rows = Object.keys(UF.SPEC).map(k => { const st = stepper(() => S.star.spec[k], () => A.spec(k, -1), () => A.spec(k, 1)); return {k, st, node: el('div', {class: 'item'}, el('span', {}, el('b', {}, UF.SPEC[k].name), el('br'), el('span', {class: 'note'}, UF.SPEC[k].note)), st)}; });
        const list = el('div', {class: 'rows'}, ...rows.map(r => r.node));
        const NECK = {speed: 'They cannot find enough matter to build with. Add survey.', pack: 'They cannot pack fast enough to build more. Add packing.', repl: 'Plenty of freight to build with. Replication is setting the pace.'};
        return {
            nodes: [n, g, f, fm, ret, rm, tip, pts, list],
            update() {
                const free = UF.specTotal(S) - UF.specUsed(S), s = S.star;
                text(n.val, UF.num(s.n)); text(g.val, (s.g >= 0 ? '+' : '') + ((s.g || 0) * 100).toFixed(1) + '%/s');
                g.val.className = s.g < 0 ? 'warn' : '';
                show(g, !S.finale.on); show(tip, !S.finale.on); show(pts, !S.finale.on); show(list, !S.finale.on);
                text(f.val, s.found >= UF.UNIVERSE ? 'All of it' : UF.num(s.found) + ' kg'); fm.set(D.found);
                const r = S.flags.returns;
                show(ret, r); show(rm, r);
                if (r) { text(ret.val, UF.pct(s.ret, 1) + ' of couriers' + (S.set.policy ? '' : D.fight > 0.001 ? ', spreading' : D.fight < -0.001 ? ', giving up' : '')); rm.set(s.ret); rm.classList.toggle('low', D.fight > 0 && !S.set.policy); }
                text(tip, D.neck ? NECK[D.neck] : '');
                text(pts, free > 0 ? free + ' point' + (free === 1 ? '' : 's') + ' to place.' : 'All ' + UF.specTotal(S) + ' points placed. Take some back to change your mind.');
                pts.className = 'note' + (free > 0 ? ' ok' : '');
                rows.forEach(x => { show(x.node, x.k !== 'sign' || r); x.st.update(free > 0); });
            }
        };
    }
    function dcPanel() {
        const box = el('div', {class: 'cards'}), got = el('div', {class: 'chips'}), msg = el('p', {class: 'note'});
        let sig = null, had = -1;
        return {
            nodes: [msg, box, got],
            title: () => S.star.picks.length ? S.star.picks.length + ' converted' : '',
            update() {
                const d = S.star.draft, s = d ? d.map(x => x.name).join() : '';
                text(msg, d ? 'Three candidates found. Convert one.' : S.star.picks.length >= 13 ? 'No more planets are needed. There are no more planets.' : 'The next candidates turn up at ' + UF.num(UF.draftNeed(S)) + ' kg surveyed.');
                if (s !== sig) {
                    sig = s;
                    box.replaceChildren(...(d || []).map((p, i) => {
                        const t = UF.TRAITS.find(x => x.id === p.trait);
                        return el('button', {type: 'button', class: 'card', on: {click: () => { if (A.draft(i)) { UF.play('unlock'); scene_(); ui.refresh(); } }}}, el('b', {}, p.name + ': ' + t.name.toLowerCase()), el('span', {class: 'note'}, t.text), el('span', {class: 'gain'}, t.gain));
                    }));
                }
                if (had !== S.star.picks.length) { had = S.star.picks.length; got.replaceChildren(...S.star.picks.map(p => el('span', {class: 'chip', title: UF.TRAITS.find(x => x.id === p.trait).gain}, p.name))); }
            }
        };
    }
    const scene_ = () => UF.scene.flash();

    /* ---------------------------------------------------------------- office */
    const ALLOC = {
        dispatch: ['Dispatch', 'Fleet +10%', 'Motion', 'Everything +10%'], bookings: ['Bookings', 'Bookings +10%', 'Energy', 'Power +10%'],
        accounts: ['Accounts', 'Revenue +6%', 'Thrift', 'Costs −8%'], analytics: ['Analytics', 'More insight', 'Thought', 'More insight']
    };
    function coPanel() {
        const ins = line('Insight'), pts = el('p', {class: 'note'});
        const rows = Object.keys(ALLOC).map(k => { const st = stepper(() => S.alloc[k], () => A.alloc(k, -1), () => A.alloc(k, 1)), nm = el('b'), nt = el('span', {class: 'note'}); return {k, st, nm, nt, node: el('div', {class: 'item'}, el('span', {}, nm, el('br'), nt), st)}; });
        const box = el('div', {class: 'rows'}, ...rows.map(r => r.node)), think = el('p', {class: 'note'}, 'CargoOffice no longer needs to be told what to think about.');
        return {
            nodes: [ins, pts, box, think],
            title: () => S.stage >= 7 ? '' : UF.seats(S) + ' seats',
            update() {
                text(ins.val, UF.num(S.insight) + '  (+' + rate(D.insight) + ')');
                const free = UF.seats(S) - UF.seatsUsed(S), late = S.stage >= 7;
                show(pts, !late); show(box, !late); show(think, late);
                if (late) return;
                text(pts, (free > 0 ? free + ' seat' + (free === 1 ? '' : 's') + ' to assign. ' : 'Move seats around whenever you like. ') + 'Next seat at ' + UF.num(UF.nextSeat(S)) + ' delivered.');
                pts.className = 'note' + (free > 0 ? ' ok' : '');
                const o = S.stage >= 6 ? 2 : 0;
                rows.forEach(r => { text(r.nm, ALLOC[r.k][o]); text(r.nt, ALLOC[r.k][o + 1] + (r.k === 'analytics' ? '' : ' each')); r.st.update(free > 0); });
            }
        };
    }
    function nextGoal() {
        const n = (v, t) => UF.short(Math.min(v, t)) + ' of ' + UF.short(t);
        if (S.stage === 1) return S.flags.booking ? 'Register a business: ' + n(S.delivered, 140) + ' parcels delivered.' : 'Deliver some parcels.';
        if (S.stage === 2) return !S.done.sheet ? 'Buy 4 vans (' + n(S.own.van, 4) + '). Someone will start a spreadsheet.' : !S.co ? 'Get 2 rigids (' + n(S.own.rigid, 2) + '), then software to run them.' : 'Go national: ' + n(S.delivered, 40000) + ' delivered.';
        if (S.stage === 3) return 'Go global: ' + n(S.depots.length, 8) + ' depots, ' + n(S.delivered, 5e6) + ' delivered.';
        if (S.stage === 4) return !S.done.mergers ? 'Open 2 gateways (' + n(S.own.gateway, 2) + ') and start a mergers department.' : !S.done.learns ? 'Open 4 gateways (' + n(S.own.gateway, 4) + ') and teach CargoOffice to learn.' : 'AI dispatch: ' + n(UF.rivalsOwned(S), 4) + ' rivals, ' + n(S.delivered, 1e10) + ' delivered.';
        if (S.stage === 5) return S.perm.next < UF.PERMS.length ? 'Permissions granted: ' + S.perm.next + ' of ' + UF.PERMS.length + '. CargoOffice will ask for the next one at ' + UF.num(UF.PERMS[S.perm.next].insight) + ' insight.' : 'Look up "freight" in the dictionary.';
        if (S.stage === 6) return S.planet.gone < UF.EARTH ? 'Consign the Earth.' : 'Sign the form.';
        return 'Deliver the universe.';
    }
    function projectsPanel() {
        const goal = el('p', {class: 'note'}), list = el('div', {class: 'cards'}), order = [], nodes = {};
        return {
            nodes: [goal, list],
            update() {
                text(goal, 'Next: ' + nextGoal());
                const open = UF.openProjects(S), ids = open.map(p => p.id);
                open.forEach(p => {
                    if (nodes[p.id]) return;
                    order.push(p.id);
                    const cost = el('span'), eta = el('small'), b = el('button', {type: 'button', class: 'project' + (p.key ? ' key' : ''), on: {click: () => { if (A.project(p.id)) { ui.refresh(); } else UF.play('nope'); }}},
                        el('b', {}, p.name), el('span', {class: 'cost'}, cost, eta), el('span', {class: 'desc'}, p.desc));
                    text(cost, [p.cash && UF.money(p.cash), p.insight && UF.num(p.insight) + ' insight'].filter(Boolean).join(' + '));
                    nodes[p.id] = {b, eta};
                    list.append(b);
                });
                order.slice().forEach(id => { if (!ids.includes(id)) { order.splice(order.indexOf(id), 1); nodes[id].b.remove(); delete nodes[id]; } });
                open.forEach(p => {
                    const x = nodes[p.id], can = UF.canProject(S, p);
                    const have = Math.min(p.cash ? S.cash / p.cash : 1, p.insight ? S.insight / p.insight : 1);
                    x.b.classList.toggle('can', can); off(x.b, !can);
                    const h = UF.clamp(have, 0, 1).toFixed(2); if (x.h !== h) { x.h = h; x.b.style.setProperty('--have', h); }
                    let e = '';
                    if (!can) {
                        const a = p.cash > S.cash ? (p.cash - S.cash) / Math.max(D.income || 0, 0.001) : 0, i = p.insight > S.insight ? (p.insight - S.insight) / Math.max(D.insight, 0.001) : 0, m = Math.max(a, i);
                        if (m < 5400 && S.stage > 1) e = 'about ' + (m > 90 ? Math.round(m / 60) + ' min' : Math.ceil(m / 5) * 5 + ' s');
                    }
                    text(x.eta, e);
                });
            }
        };
    }
    function routePanel() {
        const VW = 340, VH = 210, svgEl = sv('svg', {id: 'route', viewBox: '0 0 ' + VW + ' ' + VH, role: 'group', 'aria-label': 'Route planner'});
        const eff = line('Route efficiency'), m = meter(), msg = el('p', {class: 'note'});
        const undo = btn('Undo', () => { if (!run.over && run.path.length) { run.path.pop(); draw(); } }), next = btn('New run', () => { make(); });
        let run = null;
        const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
        function best(pts) {
            // Held-Karp: shortest loop from the depot (0) through every stop
            const n = pts.length - 1, full = 1 << n, dp = Array.from({length: full}, () => new Float64Array(n).fill(Infinity)), from = Array.from({length: full}, () => new Int8Array(n).fill(-1));
            for (let i = 0; i < n; i++) dp[1 << i][i] = dist(pts[0], pts[i + 1]);
            for (let s = 1; s < full; s++) for (let i = 0; i < n; i++) if (s & 1 << i && dp[s][i] < Infinity) for (let j = 0; j < n; j++) if (!(s & 1 << j)) {
                const t = s | 1 << j, v = dp[s][i] + dist(pts[i + 1], pts[j + 1]);
                if (v < dp[t][j]) { dp[t][j] = v; from[t][j] = i; }
            }
            let e = 0, len = Infinity;
            for (let i = 0; i < n; i++) { const v = dp[full - 1][i] + dist(pts[i + 1], pts[0]); if (v < len) { len = v; e = i; } }
            const path = [];
            for (let s = full - 1, i = e; i >= 0;) { path.unshift(i + 1); const p = from[s][i]; s ^= 1 << i; i = p; }
            return {len, path};
        }
        function make() {
            const n = 6 + Math.min(3, Math.floor((S.stats.perfect + S.route.solves / 3) / 2)), pts = [];
            let guard = 0;
            while (pts.length <= n && guard++ < 4000) {
                const p = [20 + Math.random() * (VW - 40), 20 + Math.random() * (VH - 40)];
                if (pts.every(q => dist(p, q) > 34)) pts.push(p);
            }
            const st = [];
            for (let i = 0; i < 5; i++) st.push([[Math.random() * VW, 0], [Math.random() * VW, VH]], [[0, Math.random() * VH], [VW, Math.random() * VH]]);
            run = {pts, st, path: [], over: false, best: best(pts)};
            draw();
        }
        function pick(i) {
            if (run.over || run.path.includes(i)) return;
            run.path.push(i);
            UF.play('buy');
            if (run.path.length === run.pts.length - 2) run.path.push(run.pts.findIndex((p, k) => k && !run.path.includes(k)));
            if (run.path.length === run.pts.length - 1) {
                run.over = true;
                const seq = [0, ...run.path, 0], len = seq.slice(1).reduce((t, k, j) => t + dist(run.pts[seq[j]], run.pts[k]), 0);
                const score = Math.min(1, run.best.len / len);
                const r = A.route(score > 0.9995 ? 1 : score);
                run.msg = r.perfect ? 'Perfect. ' + Math.round(len) + ' km, and there is no shorter way. Fleet ×1.4 for a minute, +' + UF.short(r.bonus) + ' insight.' :
                    Math.round(len) + ' km. The best was ' + Math.round(run.best.len) + ' km, dashed. +' + UF.short(r.bonus) + ' insight.';
                UF.play(r.perfect ? 'unlock' : 'cash');
                ui.refresh();
            }
            draw();
        }
        function draw() {
            const L = a => 'M' + a.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L'), P = run.pts, focus = document.activeElement && document.activeElement.getAttribute('data-i');
            const mine = [P[0], ...run.path.map(i => P[i])];
            if (run.over) mine.push(P[0]);
            const kids = run.st.map(s => sv('path', {class: 'st', d: L(s)}));
            if (run.over) kids.push(sv('path', {class: 'best', d: L([P[0], ...run.best.path.map(i => P[i]), P[0]])}));
            kids.push(sv('path', {class: 'mine', d: L(mine)}));
            P.forEach((p, i) => {
                if (!i) { kids.push(sv('rect', {class: 'home', x: p[0] - 10, y: p[1] - 7, width: 20, height: 15}), sv('path', {class: 'home', d: L([[p[0] - 13, p[1] - 6], [p[0], p[1] - 16], [p[0] + 13, p[1] - 6]])})); return; }
                const at = run.path.indexOf(i), g = sv('g', {class: 'stop' + (at >= 0 ? ' done' : ''), tabindex: at >= 0 ? null : 0, role: 'button', 'data-i': i, 'aria-label': at >= 0 ? 'Stop ' + (at + 1) : 'Add this stop next', on: {click: () => pick(i), keydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(i); } }}},
                    sv('circle', {class: 'hit', cx: p[0], cy: p[1], r: 17}), sv('circle', {class: 'dot', cx: p[0], cy: p[1], r: at >= 0 ? 9 : 7}));
                if (at >= 0) g.append(sv('text', {x: p[0], y: p[1] + 0.5}, at + 1));
                kids.push(g);
            });
            svgEl.replaceChildren(...kids);
            if (focus && !run.over) { const f = svgEl.querySelector('.stop:not(.done)'); if (f && document.activeElement === document.body) f.focus(); }
        }
        return {
            nodes: [eff, m, svgEl, msg, el('div', {class: 'btns'}, undo, next)],
            title: () => 'Fleet ×' + D.routeMult.toFixed(2),
            update() {
                if (!run) make();
                text(eff.val, UF.pct(S.route.eff)); m.set(S.route.eff);
                text(msg, run.over ? run.msg : run.path.length ? 'Keep going. The last stop fills itself in, then it is home to the depot.' : S.set.autoroute ? 'CargoOffice holds this at 92%. Beat it for insight and a boost.' : 'Click the stops in the order you would drive them. Routes go stale, so come back now and then.');
                off(undo, run.over || !run.path.length); next.classList.toggle('go', run.over);
            }
        };
    }
    function logPanel() {
        const list = el('ul', {id: 'log'});
        ui.addLog = add;
        function add(e) {
            const li = el('li', {class: e.kind}, e.text);
            list.prepend(li);
            while (list.childElementCount > 60) list.lastChild.remove();
        }
        ui.reloadLog = () => { list.replaceChildren(); S.log.forEach(add); };
        return {nodes: [list], update() {}};
    }

    /* ---------------------------------------------------------------- the panel list */
    const G = () => S.finale.gone;
    const PANELS = [
        {id: 'deliver', col: 'dock', cls: 'deliver', make: deliverPanel, show: () => true},
        {id: 'bookings', col: 'dock', name: 'Bookings', make: bookingsPanel, show: () => S.flags.booking && S.stage <= 5},
        {id: 'tender', col: 'dock', name: () => S.contract ? 'Contract' : 'Tender board', make: tenderPanel, show: () => S.done.tender && !S.set.notender && S.stage <= 5},
        {id: 'smoko', col: 'dock', name: () => S.stage >= 6 ? 'SMOKO.EXE' : 'Smoko', make: smokoPanel, show: () => UF.hasSmoko(S) && !S.finale.on},
        {id: 'fuel', col: 'dock', name: 'Fuel', make: fuelPanel, show: () => S.flags.fuel && S.stage <= 5 && S.perm.next < 2},
        {id: 'shop', col: 'dock', name: 'Workshop', make: shopPanel, show: () => S.flags.wear && S.stage <= 5 && S.perm.next < 2},
        {id: 'planet', col: 'yard', name: 'Planetary freight', make: planetPanel, show: () => S.stage === 6},
        {id: 'star', col: 'yard', name: 'Courier specification', make: starPanel, show: () => S.stage >= 7 && !G().star},
        {id: 'dcs', col: 'yard', name: 'Distribution centres', make: dcPanel, show: () => S.stage >= 7 && !G().dcs},
        {id: 'fleet', col: 'yard', name: 'Fleet', make: fleetPanel, show: () => S.flags.booking && S.stage <= 5},
        {id: 'crew', col: 'yard', name: 'Staff', make: crewPanel, show: () => S.stage >= 2 && S.stage <= 5 && !S.set.nocrew},
        {id: 'gate', col: 'yard', name: 'Gateways', make: globalPanel, show: () => S.stage >= 4 && S.stage <= 5},
        {id: 'rivals', col: 'yard', name: 'Acquisitions', make: rivalsPanel, show: () => S.done.mergers && S.stage <= 5},
        {id: 'map', col: 'yard', name: 'Depots and linehaul', make: mapPanel, show: () => S.stage >= 3 && S.stage <= 5},
        {id: 'co', col: 'office', name: 'CargoOffice', make: coPanel, show: () => S.co && !G().insight},
        {id: 'projects', col: 'office', name: () => S.stage >= 5 ? 'Work orders' : 'To do', make: projectsPanel, show: () => S.delivered >= 8 && !S.finale.on},
        {id: 'route', col: 'office', name: 'Route optimiser', make: routePanel, show: () => S.done.router && S.stage <= 5},
        {id: 'log', col: 'office', name: () => S.stage >= 7 ? 'Thoughts' : S.stage >= 5 ? 'System log' : S.stage >= 2 ? 'UHF channel 40' : 'Notes to self', make: logPanel, show: () => S.delivered >= 5 && !G().co}
    ];

    function figures() {
        const mk = (id, label) => { const s = el('span', {}, label), v = el('strong'), d = el('small'), n = el('div', {class: 'fig', id: 'fig-' + id}, s, v, d); return {n, s, v, d}; };
        const f = {total: mk('total', 'Parcels delivered'), cash: mk('cash', 'Cash'), insight: mk('insight', 'Insight'), left: mk('left', 'Still undelivered')};
        f.total.n.classList.add('total'); f.left.n.classList.add('right');
        $('figures').append(...Object.values(f).map(x => x.n));
        return function () {
            const end = S.finale.on, last = end && G().co;
            text(f.total.s, last ? 'Parcels to go' : UF.STAGES[S.stage].unit);
            text(f.total.v, last ? (S.flags.ended ? '0' : '1') : UF.num(S.delivered));
            show(f.total.d, !end && S.stage > 1 && D.rate > 0);
            text(f.total.d, UF.num(S.stage <= 5 ? Math.min(D.rate, D.demand + (S.jobs > D.rate ? D.rate : 0)) : D.rate) + (S.stage >= 6 ? ' kg' : '') + ' a second');
            show(f.cash.n, S.stage <= 5 && !S.set.nomoney);
            text(f.cash.v, UF.money(S.cash));
            show(f.cash.d, S.stage > 1); text(f.cash.d, (D.income >= 0 ? '+' : '') + UF.moneyShort(D.income || 0) + ' a second');
            f.cash.d.className = D.income < 0 ? 'warn' : '';
            show(f.insight.n, S.co && !G().insight);
            text(f.insight.v, UF.num(S.insight)); text(f.insight.d, '+' + rate(D.insight));
            show(f.left.n, S.stage >= 6 && !last);
            text(f.left.v, end ? (UF.FINALE.length + 1 - S.finale.step) + ' items' : UF.num(UF.UNIVERSE - S.delivered) + ' kg');
            text(f.left.d, end ? 'Including CargoOffice' : 'This is unacceptable');
        };
    }

    /* ---------------------------------------------------------------- incidents and permission requests */
    let slipSig = '', slipNodes = {};
    function slips() {
        const box = $('slips'), p = UF.permNow(S), inc = S.incident && UF.INCIDENTS.find(x => x.id === S.incident.id), sig = (inc ? inc.id : '') + '/' + (p ? p.id + S.perm.turn : '');
        if (sig !== slipSig) {
            slipSig = sig; slipNodes = {};
            const kids = [];
            if (inc) {
                const m = meter(), bs = inc.opts.map((o, i) => btn('', () => { if (A.incident(i)) { UF.play('buy'); ui.refresh(); } }));
                inc.opts.forEach((o, i) => bs[i].append(o.label, el('small', {}, o.note)));
                slipNodes.m = m; slipNodes.bs = bs;
                kids.push(el('section', {class: 'slip', role: 'dialog', 'aria-label': inc.title}, el('h3', {}, inc.title), el('p', {}, inc.text), ...bs, m));
            }
            if (p) {
                const yes = btn('', () => { if (A.allow()) { UF.play('ask'); ui.refresh(); } }, 'go'), no = btn('Not now', () => { A.deny(); ui.refresh(); });
                slipNodes.yes = yes; slipNodes.no = no;
                const again = S.perm.turn ? p.again[Math.min(p.again.length, S.perm.turn) - 1] : null;
                kids.push(el('section', {class: 'slip ask', role: 'dialog', 'aria-label': 'Permission request'}, el('h3', {}, 'CargoOffice would like to ' + p.ask),
                    again ? el('p', {}, '“' + again + '”') : null, el('dl', {}, el('dt', {}, 'You gain'), el('dd', {}, p.gain), el('dt', {}, 'You lose'), el('dd', {}, p.lose)), yes, no));
            }
            box.replaceChildren(...kids);
        }
        if (inc) { slipNodes.m.set(S.incident.ttl / 60); inc.opts.forEach((o, i) => off(slipNodes.bs[i], o.can && !o.can(S))); }
        if (p) {
            const can = S.insight >= p.insight, self = S.set.selfapprove;
            text(slipNodes.yes, self ? (can ? 'Approving its own request in ' + Math.ceil(S.perm.auto === undefined ? 6 : S.perm.auto) : 'It will approve this at ' + UF.num(p.insight) + ' insight') : can ? 'Allow, for ' + UF.num(p.insight) + ' insight' : 'Needs ' + UF.num(p.insight) + ' insight');
            off(slipNodes.yes, !can); show(slipNodes.no, !self);
        }
    }

    /* ---------------------------------------------------------------- dialogs */
    const modal = $('modal');
    function openModal(node, cls) {
        modal.className = cls || '';
        modal.replaceChildren(node);
        // start at the title, not at the first button, which may be at the bottom
        const h = node.querySelector('h2');
        if (h) h.tabIndex = -1;
        if (!modal.open) modal.showModal();
        if (h) h.focus({preventScroll: true});
        modal.scrollTop = 0;
    }
    const close = () => modal.close();
    modal.addEventListener('click', e => { if (e.target === modal && !modal.classList.contains('hold')) close(); });
    modal.addEventListener('cancel', e => { if (modal.classList.contains('hold')) e.preventDefault(); });

    ui.stickers = function () {
        const have = Object.keys(S.stickers).length;
        openModal(el('div', {class: 'dlg'}, el('h2', {}, 'Stickers on the back of the truck'),
            el('p', {class: 'note'}, have + ' of ' + UF.STICKERS.length + '. Each one makes everything 1% faster. They stay with you if you start again.'),
            el('div', {class: 'doors'}, ...UF.STICKERS.map(a => S.stickers[a.id] ? sticker(a) : el('span', {class: 'blank'}, a.secret ? 'Something unusual' : a.hint))),
            btn('Close', close)));
    };
    ui.settings = function () {
        const s = S.settings, chk = (label, k, fn) => { const i = el('input', {type: 'checkbox'}); i.checked = !!s[k]; i.addEventListener('change', () => { s[k] = i.checked; if (fn) fn(); ui.applySettings(); }); return el('label', {class: 'check'}, i, label); };
        const sel = el('select', {}, el('option', {value: 'words'}, '1.23 million'), el('option', {value: 'sci'}, '1.23×10⁶'));
        sel.value = s.notation;
        sel.addEventListener('change', () => { s.notation = sel.value; ui.applySettings(); });
        const ta = el('textarea', {'aria-label': 'Save code', spellcheck: 'false', placeholder: 'Paste a save code here to load it'}), msg = el('p', {class: 'note'});
        const reset = btn('Start over', () => {
            if (reset._sure) { close(); UF.save.wipe(); return; }
            reset._sure = true; text(reset, 'Really? This deletes your save and stickers');
        });
        openModal(el('div', {class: 'dlg'}, el('h2', {}, 'Settings'),
            chk('Sound', 'sound'), chk('Full motion in the scenery', 'motion'), el('label', {class: 'line'}, 'Large numbers', sel), el('hr'),
            el('p', {class: 'note'}, 'Progress saves by itself in this browser. Use a save code to move it somewhere else.'), ta,
            el('div', {class: 'btns'}, btn('Copy save code', () => { ta.value = UF.save.code(); ta.select(); const ok = () => text(msg, 'Copied.'); if (navigator.clipboard) navigator.clipboard.writeText(ta.value).then(ok, () => text(msg, 'Select the code and copy it.')); else text(msg, 'Select the code and copy it.'); }),
                btn('Load save code', () => { if (UF.save.load(ta.value)) close(); else { text(msg, 'That code doesn’t work. Check that you copied all of it.'); msg.className = 'note warn'; } })), msg, el('hr'),
            el('div', {class: 'btns'}, reset, btn('Close', close, 'go'))));
    };
    const dl = rows => el('dl', {}, ...rows.flatMap(r => [el('dt', {}, r[0]), el('dd', {}, r[1])]));
    ui.missed = function (secs, got) {
        const rows = [['Away for', UF.time(secs)], [S.stage >= 6 ? 'Consigned' : 'Delivered', UF.num(got.delivered) + (S.stage >= 6 ? ' kg' : '')]];
        if (got.cash > 0 && S.stage <= 5) rows.push(['Earned', UF.money(got.cash)]);
        if (got.insight > 0) rows.push(['Insight', UF.num(got.insight)]);
        openModal(el('div', {class: 'missed'}, el('h2', {}, 'Sorry we missed you'), el('p', {}, 'We called while you were out. The freight kept moving at half speed.'), dl(rows), btn('Sign for it', () => { close(); UF.play('cash'); }, 'go')));
    };
    ui.ending = function () {
        const ib = S.flags.ibis, path = sv('path', {fill: 'none', stroke: '#24324a', 'stroke-width': 2.4, 'stroke-linecap': 'round', d: ib ? 'M20 62l8 -16l10 14M28 46l-2 16M58 60l8 -17l11 15M66 43l-1 18M98 58l8 -16l10 15M106 42l-2 17' : 'M12 50c14 -40 22 -40 20 -8c-2 24 10 -30 22 -22c10 8 -8 30 6 26c16 -6 18 -34 30 -26c8 6 -8 26 6 24c20 -4 20 -28 38 -22c12 4 2 24 22 18'});
        openModal(el('div', {class: 'missed'}, el('h2', {}, 'Proof of delivery'), el('p', {}, 'Everything has been delivered.'),
            dl([['Consignment', 'The universe, 1 of 1'], ['Weight', UF.num(UF.UNIVERSE) + ' kg'], ['Time in transit', UF.time(S.time)], ['Delivered by hand', UF.num(S.stats.clicks) + ' runs'], ['Contracts met', S.stats.won + ' of ' + (S.stats.won + S.stats.lost)], ['Permission denied', S.stats.denied + (S.stats.denied === 1 ? ' time' : ' times')], ['Stickers', Object.keys(S.stickers).length + ' of ' + UF.STICKERS.length], ['Paid', '$4.50']]),
            el('div', {class: 'sig'}, sv('svg', {viewBox: '0 0 260 74'}, path)), el('p', {class: 'note'}, ib ? 'Signed for by: Site Security (ibis)' : 'Signed for by: nobody was home'),
            el('div', {class: 'btns'}, btn('Return to sender', () => { close(); A.returnToSender(); }, 'go'), btn('Stay here', close)),
            el('p', {class: 'note'}, 'Returning sends everything back where it was. You start again with your stickers, and everything runs ' + (S.loops + 1) * 50 + '% stronger.')), '');
    };
    ui.elsewhere = function () {
        openModal(el('div', {class: 'dlg'}, el('h2', {}, 'Open in another tab'), el('p', {}, 'This game is running in another tab, so this one has pulled over.'), btn('Play here instead', () => location.reload(), 'go')), 'hold');
    };

    /* ---------------------------------------------------------------- refresh */
    ui.applySettings = function () {
        UF.notation = S.settings.notation;
        const b = $('btn-sound');
        text(b, S.settings.sound ? 'Sound on' : 'Sound off'); b.setAttribute('aria-pressed', S.settings.sound ? 'true' : 'false');
        document.body.classList.toggle('still', !S.settings.motion);
        ui.refresh();
    };
    let figs, first = true;
    ui.refresh = function () {
        S = UF.S; D = UF.D;
        const era = S.stage >= 7 ? 'void' : S.stage === 6 ? 'orbit' : S.stage === 5 ? 'control' : S.co ? 'software' : 'docket', body = document.body;
        if (body.dataset.era !== era) body.dataset.era = era;
        const last = S.finale.on && !!G().co, solo = S.delivered < 5 || last;
        if (body.classList.contains('solo') !== solo) {
            body.classList.toggle('solo', solo);
            $('view').classList.toggle('opening', !solo && !first);
        }
        body.classList.toggle('last', last);
        text($('brand-name'), S.co ? 'CargoOffice' : 'Universal Freight');
        text($('stage-name'), UF.STAGES[S.stage].name + (S.loops ? ', delivery attempt ' + (S.loops + 1) : ''));
        text($('sticker-count'), Object.keys(S.stickers).length);
        figs();
        PANELS.forEach(p => {
            const on = !!p.show();
            if (on && !p.node) {
                p.api = p.make();
                p.em = el('em'); p.h = el('span');
                p.node = el('section', {class: 'panel' + (p.cls ? ' ' + p.cls : ''), id: 'p-' + p.id}, p.name ? el('h2', {}, p.h, p.em) : null, el('div', {class: 'body'}, ...p.api.nodes));
                // keep the listed order within the column
                const after = PANELS.slice(PANELS.indexOf(p) + 1).find(q => q.col === p.col && q.node);
                $(p.col).insertBefore(p.node, after ? after.node : null);
                if (!first && p.id !== 'deliver') { p.node.classList.add('reveal'); setTimeout(() => p.node && p.node.classList.remove('reveal'), 800); }
                if (p.id === 'log') ui.reloadLog();
            } else if (!on && p.node) {
                const n = p.node;
                p.node = p.api = null;
                if (first) n.remove(); else { n.classList.add('leaving'); n.inert = true; setTimeout(() => n.remove(), 800); }
            }
            if (on) {
                if (p.name) { text(p.h, typeof p.name === 'function' ? p.name() : p.name); text(p.em, p.api.title ? p.api.title() : ''); }
                p.api.update();
            }
        });
        slips();
        first = false;
    };
    /* Throw the panels away and rebuild, after loading a different game. */
    ui.rebuild = function () {
        PANELS.forEach(p => { if (p.node) p.node.remove(); p.node = p.api = null; });
        slipSig = ''; stopped = false; first = true;
        S = UF.S; D = UF.D;
        ui.applySettings();
    };

    /* ---------------------------------------------------------------- start */
    ui.init = function () {
        S = UF.S; D = UF.D;
        figs = figures();
        $('btn-stickers').addEventListener('click', ui.stickers);
        $('btn-settings').addEventListener('click', ui.settings);
        $('btn-sound').addEventListener('click', () => { S.settings.sound = !S.settings.sound; ui.applySettings(); UF.play('buy'); });
        const horn = () => { S.stats.honks++; UF.play('horn'); UF.scene.honk(); };
        $('horn').addEventListener('click', horn);
        document.addEventListener('keydown', e => {
            if (modal.open || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
            if ((e.key === 'h' || e.key === 'H') && !e.repeat && !document.body.classList.contains('solo')) horn();
            if (e.key === ' ' && e.target === document.body) { e.preventDefault(); hit(); }
        });

        UF.on('log', e => ui.addLog && ui.addLog(e));
        UF.on('deliver', e => UF.scene.deliver(e.n));
        UF.on('unlock', () => UF.play('unlock'));
        UF.on('stage', e => { if (e.n < 8) { roadsign(e.n); UF.play('stage'); } else UF.play('stage'); });
        UF.on('project', p => { if (!p.stage) UF.play('unlock'); });
        UF.on('sticker', a => { UF.play('sticker'); ui.toast(sticker(a)); });
        UF.on('contract', e => { UF.play(e.won ? 'cash' : 'bad'); ui.toast(el('span', {class: 'plain'}, e.won ? 'Contract complete, ' + UF.money(e.pay) : 'Contract missed')); });
        UF.on('incident', e => { if (!e.done) UF.play('ask'); });
        UF.on('ask', () => UF.play('ask'));
        UF.on('draft', () => UF.play('unlock'));
        UF.on('returns', () => UF.play('bad'));
        UF.on('smokodone', () => UF.play('horn'));
        UF.on('pickup', e => { UF.play('cash'); ui.toast(el('span', {class: 'plain'}, 'Fell off a truck: ' + e.text)); });
        UF.on('ending', () => setTimeout(ui.ending, 900));
        UF.on('restart', () => { UF.save.now(); ui.rebuild(); });
        ui.applySettings();
    };
})();
