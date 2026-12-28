/* What the wiki knows, and how it knows it. None of the numbers are written down here: they're all read out of the game, so if a card gets stronger on a Tuesday the wiki has heard about it by Tuesday.
 * It reads the diary as well, to see what's been found. It never writes in it. */
(function () {
    'use strict';
    const WL = window.WL, K = window.WIKI = {}, F = K.facts = {}; WL.noSave = true; /* belt and braces: with this on, the game's own way of saving does nothing */
    const mins = F.mins = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'), n1 = F.n1 = v => String(+(+v).toFixed(1)), n2 = F.n2 = v => String(+(+v).toFixed(2)), pc = F.pc = v => Math.round(v * 100) + '%', big = F.big = v => Math.round(v).toLocaleString('en-AU');
    F.list = (a, or) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${or || 'and'} ${a[a.length - 1]}`;
    F.count = n => ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] || String(n); F.cap = t => t ? t[0].toUpperCase() + t.slice(1) : t; F.many = (n, one, lots) => `${big(n)} ${n === 1 ? one : lots || one + 's'}`;

    /* ================================================================ the diary, if there is one. Looked at, never touched */
    F.read = () => { let raw = null; try { raw = localStorage.getItem('wishlight.diary'); } catch (e) { /* no shelf to look on */ } WL.S = WL.fresh(); K.diary = false; if (!raw) return; try { const q = JSON.parse(raw); if (!q || !q.v) return; const blend = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') blend(a[k], b[k]); else if (b[k] !== undefined) a[k] = b[k]; } return a; }; blend(WL.S, q); K.diary = !!(WL.S.runs || WL.S.told.lesson || Object.keys(WL.S.games).length); } catch (e) { WL.S = WL.fresh(); } };
    F.read();

    /* ================================================================ how an afternoon goes. The plan's a list of things to do and when; hand it somebody who only takes notes */
    const plans = {};
    F.plan = id => {
        if (plans[id]) return plans[id]; const events = [], waves = [], SP = WL.Spirits, real = SP.call; let now = 0; const note = (k, o) => events.push(Object.assign({t: now, k}, o)), clerk = {lantern: () => note('lantern'), elite: w => note('crown', {who: w}), parade: () => note('parade', {who: WL.STAGES[id].sweets || 'cupcake', n: 11}), ringOf: (w, n) => note('ring', {who: w, n}), flock: (w, n) => note('flock', {who: w, n})}; SP.call = (r, n, final) => note('card', {n, final: !!final});
        try { WL.STAGES[id].plan().slice().sort((a, b) => a.t - b.t).forEach(e => { now = e.t; if (e.wave) waves.push({t: e.t, rate: e.wave.rate, cap: e.wave.cap, who: e.wave.who.map(q => q.slice())}); if (e.do) e.do(clerk); }); } finally { SP.call = real; } waves.forEach((w, i) => { w.to = waves[i + 1] ? waves[i + 1].t : 600; }); return plans[id] = {events, waves};
    };
    /* who a Fuss keeps company with: everywhere it turns up, when from, and how much of the crowd it is */
    F.places = () => WL.STAGE_IDS;
    F.haunts = kind => F.places().map(id => {
        const p = F.plan(id); let from = null, part = 0, all = 0; const strip = p.waves.map(w => { const s = w.who.reduce((a, q) => a + q[1], 0), me = w.who.filter(q => q[0] === kind).reduce((a, q) => a + q[1], 0), k = me / s, busy = (w.to - w.t) * w.rate; part += k * busy; all += busy; if (k && from === null) from = w.t; return k; });
        const odd = p.events.filter(e => e.who === kind); if (from === null && !odd.length) return null; return {id, from, share: part / all, strip, events: odd, first: Math.min(from === null ? 1e9 : from, ...odd.map(e => e.t))};
    }).filter(Boolean);
    /* how much tougher everybody is by now, on an ordinary day. This is run.js's sum, and the wiki's own tests make sure it still agrees */
    F.tougher = t => { const m = t / 60; return 1 + m * 0.7 + m * m * 0.46; };
    F.bumps = t => 1 + t / 430;
    /* wishdrops to get from this level to the next */
    F.need = lv => Math.floor(5 + (lv - 1) * 5.6 + Math.pow(Math.max(0, lv - 6), 1.6) * 2.3);

    /* ================================================================ the cards */
    F.kin = c => { const q = WL.CARDS[c]; return q.element ? 'Elements' : q.helper ? 'Helpers' : q.lent ? 'Lent out' : 'Spells'; };
    F.KIN = ['Spells', 'Elements', 'Helpers', 'Lent out'];
    F.found = c => { const q = WL.CARDS[c]; return q.start ? null : q.stage || q.late; };
    /* everybody has two friends, so if you keep asking who's next you end up back where you started. rings() is everyone, going round */
    F.rings = () => { const left = new Set(WL.CARD_IDS), out = []; while (left.size) { const r = []; let at = [...left][0], from = null; while (at && left.has(at)) { left.delete(at); r.push(at); const next = WL.friends(at).find(f => f !== from && left.has(f)); from = at; at = next; } out.push(r); } return out.sort((a, b) => b.length - a.length); };
    F.clans = () => { const o = {}; WL.UNION_IDS.forEach(u => { (o[WL.UNIONS[u].clan] = o[WL.UNIONS[u].clan] || []).push(u); }); return o; };
    F.grandsOf = u => WL.GRAND_IDS.filter(g => WL.UNIONS[g].grand.includes(WL.UNIONS[u].clan));
    /* what you get just for carrying a pair about: all that the two of them gave you, and a bit over */
    F.brings = u => {
        const U = WL.UNIONS[u], ids = U.from, g = Object.assign({}, U.gives), out = [], hit = id => ids.includes(id); ids.forEach(id => (WL.CARDS[id].gives || []).forEach(q => { g[q] = (g[q] || 0) + WL.perk(id, q, WL.MAX_CARD, 0); }));
        if (hit('shield')) out.push(`${F.count(WL.CARDS.shield.n.charges[WL.MAX_CARD - 1] + 1)} shields, one more than she had alone`); if (hit('mirror')) out.push('reflections that go on copying your other spells'); if (hit('heart')) out.push('all of The Heart’s mending, and her shield'); if (g.hp) out.push(`${g.hp} more sparkle`); if (g.regen) out.push(`sparkle that comes back, ${n2(g.regen)} a second`); if (g.speed) out.push(`${pc(g.speed)} faster feet`); if (g.twirl) out.push(`twirls ${pc(g.twirl)} sooner`); if (g.spin) out.push(`twirls that hit for ${Math.round(g.spin)} more`); if (g.haste) out.push(`every other spell ${pc(g.haste)} sooner`); if (g.might) out.push(`${pc(g.might)} stronger magic`); if (g.area) out.push(`spells ${pc(g.area)} wider`); if (g.growth) out.push(`${pc(g.growth)} quicker learning`); if (g.luck) out.push(`${pc(g.luck)} more luck`); if (g.crit) out.push(`${pc(g.crit)} more double hits`); return out;
    };

    /* ================================================================ what things cost, and where costumes come from */
    F.sum = a => a.reduce((x, y) => x + y, 0);
    F.gives = c => Object.keys(WL.STICKERS).find(k => WL.STICKERS[k].gives === c); F.wears = w => Object.keys(WL.STICKERS).find(k => WL.STICKERS[k].wear === w);
    F.price = c => WL.PRICE[c][0]; F.after = c => WL.PRICE[c][1] || null; F.costumes = () => Object.keys(WL.PRICE);
    /* which part goes with which costume, so you can say where a hat came from */
    F.partOf = (k, id) => { const P = WL.PARTS[k]; return F.costumes().filter(c => { const C = WL.Wardrobe.COSTUMES[c]; return P.from(C) === id; }); };
    F.charmTotal = () => F.sum(Object.values(WL.CHARMS).map(c => F.sum(c.cost)));

    /* ================================================================ what's been found, for keeping surprises surprising */
    F.has = (kind, id) => { const S = WL.S; switch (kind) {
        case 'card': return !!S.cards[id]; case 'pair': return !!S.unions[id]; case 'keep': return !!S.keeps[id]; case 'set': return !!S.sets[id]; case 'wish': return S.wishes.includes(+id); case 'sticker': return !!S.stickers[id]; case 'dress': return !!S.owned[id]; case 'sulk': return !!S.sulks[id]; case 'dare': return !!(S.sulks[id] && S.sulks[id].star); case 'fuss': return !!S.foes[id]; case 'place': return !!(S.best[id] && S.best[id].won); case 'game': return !!(S.games[id] && S.games[id].n);
        case 'page': { const d = WL.DIARY.find(q => q.id === id); try { return !!(d && (S.diary[id] || d.when(S))); } catch (e) { return false; } } default: return false; } };
})();
