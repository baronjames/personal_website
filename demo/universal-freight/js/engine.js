/* Game rules. No DOM in here, so it can be run and balanced headless.
 *   UF.S  current state (plain JSON, this is what gets saved)
 *   UF.D  figures derived from it each tick (rates, demand, costs)
 *   UF.M  multipliers from projects, permissions, rivals and planets */
(function (root) {
    'use strict';
    const UF = root.UF = root.UF || {};
    const clamp = UF.clamp;
    const I = UF.ITEMS;

    /* ---------------------------------------------------------------- events out to the UI */
    const listeners = {};
    UF.on = (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
    UF.emit = (type, data) => { (listeners[type] || []).forEach(fn => fn(data)); };

    UF.log = function (text, kind) {
        const S = UF.S;
        S.log.push({t: Math.round(S.time), text, kind: kind || ''});
        if (S.log.length > 60) S.log.splice(0, S.log.length - 60);
        UF.emit('log', {text, kind});
    };

    /* ---------------------------------------------------------------- state */
    const PRICE_REF = 4.5, ELASTIC = 1.6, TANK = 40, SEAT_BASE = 1000, SEAT_G = 2.6;
    UF.PRICE_MIN = 1;
    UF.PRICE_MAX = 500;

    UF.fresh = function (keep) {
        keep = keep || {};
        const own = {};
        Object.keys(I).forEach(k => { own[k] = 0; });
        return {
            v: 1, time: 0, stage: 1, loops: keep.loops || 0,
            delivered: 0, cash: 0, earned: 0, insight: 0, co: false,
            fuel: TANK, fuelPrice: 1.85, shock: 0, cond: 1, price: PRICE_REF, jobs: 0, rep: 0.6, manual: 0,
            own, depots: ['MEL'], rivals: {}, done: {}, set: {}, flags: {},
            alloc: {dispatch: 0, bookings: 0, accounts: 0, analytics: 0},
            route: {eff: 0.5, solves: 0},
            offers: [], offerIn: 5, contract: null,
            incident: null, incidentIn: 150, chatterIn: 40, seen: {},
            boosts: [], smokoIn: 0,
            perm: {next: 0, wait: 12, open: false, turn: 0},
            planet: {mat: 0, gone: 0, marks: 0, autobuy: true},
            star: {n: 0, found: 0, ret: 0, spec: {speed: 1, pack: 1, repl: 1, track: 1, sign: 0}, picks: [], draft: null, lost: 0},
            finale: {on: false, step: 0, gone: {}},
            stickers: keep.stickers || {}, settings: keep.settings || {sound: true, notation: 'words', motion: true},
            stats: {clicks: 0, foot: 0, won: 0, lost: 0, heroic: 0, smoko: 0, perfect: 0, pickups: 0, honks: 0, denied: 0, away: 0, best: keep.best || 0},
            stageAt: {1: 0}, log: [], savedAt: 0
        };
    };

    /* Fill in anything a save from an older version is missing. */
    UF.adopt = function (saved) {
        const base = UF.fresh();
        const merge = (b, s) => {
            Object.keys(b).forEach(k => {
                if (s[k] === undefined || s[k] === null && b[k] !== null) s[k] = b[k];
                else if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) merge(b[k], s[k]);
            });
            return s;
        };
        UF.S = merge(base, saved);
        UF.recalc();
        UF.derive();
        return UF.S;
    };

    /* ---------------------------------------------------------------- multipliers */
    const KEYS = ['click', 'fleet', 'demand', 'revenue', 'insight', 'wear', 'wages', 'rep', 'van', 'rigid', 'semi', 'roadtrain', 'ship',
        'plane', 'rig', 'drone', 'pack', 'lift', 'store', 'power', 'planet', 'speed', 'packing', 'repl', 'track', 'sign', 'star'];

    UF.recalc = function () {
        const S = UF.S, M = {clickAdd: 0, pts: 0};
        KEYS.forEach(k => { M[k] = 1; });
        const apply = fx => fx && Object.keys(fx).forEach(k => { if (k === 'clickAdd') M.clickAdd += fx[k]; else M[k] *= fx[k]; });
        UF.PROJECTS.forEach(p => S.done[p.id] && apply(p.fx));
        UF.PERMS.slice(0, S.perm.next).forEach(p => apply(p.fx));
        UF.RIVALS.forEach(r => S.rivals[r.id] && apply(r.fx));
        S.star.picks.forEach(p => {
            const t = UF.TRAITS.find(x => x.id === p.trait);
            if (t) { apply(t.fx); M.pts += t.pts || 0; }
        });
        const st = 1 + 0.01 * Object.keys(S.stickers).length, lp = 1 + 0.5 * S.loops;
        ['fleet', 'planet', 'star'].forEach(k => { M[k] *= st; });
        ['fleet', 'demand', 'insight', 'planet'].forEach(k => { M[k] *= lp; });
        M.click *= lp;
        M.repl *= 1 + 0.1 * S.loops;
        UF.M = M;
        return M;
    };

    const boostOf = (S, target) => S.boosts.reduce((m, b) => b.target === target ? m * b.mult : m, 1);
    UF.boost = function (S, id, name, mult, secs, target) {
        S.boosts = S.boosts.filter(b => b.id !== id);
        S.boosts.push({id, name, mult, t: secs, of: secs, target: target || 'fleet'});
    };
    UF.rep = (S, d) => { S.rep = clamp(S.rep + d, S.set.repfloor || 0.05, 1); };
    UF.inc = (S, secs) => {
        const v = Math.max(20, UF.D.income) * secs;
        S.cash = Math.max(0, S.cash + v);
        if (v > 0) S.earned += v;
    };

    /* ---------------------------------------------------------------- slots, seats, spec points */
    UF.lanes = S => S.depots.length * (S.depots.length - 1) / 2;
    UF.slots = function (S, slot) {
        if (slot === 'lane') return UF.lanes(S);
        if (slot === 'berth') return S.own.gateway * 5;
        if (slot === 'gate') return S.own.gateway * 6;
        return Infinity;
    };
    UF.seats = S => !S.co ? 0 : 2 + Math.max(0, Math.floor(Math.log(Math.max(1, S.delivered / SEAT_BASE)) / Math.log(SEAT_G)));
    UF.nextSeat = S => SEAT_BASE * Math.pow(SEAT_G, UF.seats(S) - 1);
    UF.seatsUsed = S => S.alloc.dispatch + S.alloc.bookings + S.alloc.accounts + S.alloc.analytics;
    UF.specTotal = S => 8 + UF.M.pts + S.star.picks.length + Math.max(0, Math.floor(Math.log10(Math.max(1, S.star.found) / 1e25) / 3));
    UF.specUsed = S => Object.keys(S.star.spec).reduce((n, k) => n + S.star.spec[k], 0);

    /* ---------------------------------------------------------------- derived figures */
    UF.derive = function () {
        const S = UF.S, M = UF.M, D = UF.D = {};
        const a = S.alloc;
        D.insight = S.co ? (0.4 + a.analytics * 1 + S.own.admin * 0.06) * M.insight * boostOf(S, 'insight') * (S.stage >= 7 ? 1 + 0.25 * S.star.picks.length : 1) : 0;
        D.click = Math.max(1, Math.floor((1 + M.clickAdd) * M.click));

        if (S.stage <= 5) {
            const veh = {};
            let raw = 0, litres = 0, count = 0, need = 0, value = 0, units = 0;
            let crew = S.set.nocrew ? Infinity : S.own.driver;
            for (let i = UF.VEH.length - 1; i >= 0; i--) {
                const id = UF.VEH[i], it = I[id], n = S.own[id];
                if (!n) continue;
                const perTruck = it.crew || 0;
                const crewed = perTruck ? Math.min(n, Math.floor(crew / perTruck)) : n;
                crew -= crewed * perTruck;
                need += n * perTruck;
                count += n;
                units += n * (perTruck > 4 ? 2 : 1);
                value += n * it.geo[0];
                const r = crewed * it.rate * M[id];
                veh[id] = {n, crewed, rate: r};
                raw += r;
                litres += r * it.lpp;
            }
            D.condMult = S.cond >= 0.6 ? 1 : 0.35 + S.cond * 1.083;
            D.routeMult = S.done.router ? 1 + S.route.eff : 1;
            const common = M.fleet * (1 + 0.1 * a.dispatch) * D.routeMult * D.condMult * boostOf(S, 'fleet') * (S.unpaid ? 0.5 : 1);
            D.veh = veh;
            D.nephew = S.own.nephew * I.nephew.rate;
            D.rate = raw * common + D.nephew;
            // what the fleet does when it is not on smoko, and with no boosts at all
            const stop = S.boosts.reduce((m, b) => b.target === 'fleet' && b.mult < 0.01 ? m * b.mult : m, 1);
            D.steady = raw * common / stop + D.nephew;
            D.plain = raw * common / boostOf(S, 'fleet') + D.nephew;
            D.common = common;
            D.lpp = raw > 0 ? litres / raw : 0;
            D.crewNeed = need;
            D.crewShort = S.set.nocrew ? 0 : Math.max(0, need - S.own.driver);
            D.trucks = count;
            D.units = units;
            D.value = value;
            D.wages = (S.own.driver * 0.75 + S.own.mech * 1.4 + S.own.admin * 1.1) * (1 + 0.004 * S.own.driver) * M.wages;
            D.mechCover = count ? Math.min(1.6, S.own.mech * 8 / units) : 0;
            D.network = (1 + 0.55 * (S.depots.length - 1) + 0.13 * UF.lanes(S)) * Math.pow(1.5, S.own.gateway);
            D.repMult = 0.4 + S.rep;
            D.demandRef = 1.15 * Math.pow(1.45, S.own.mkt) * (1 + 0.05 * S.own.admin) * D.network * D.repMult *
                M.demand * (1 + 0.1 * a.bookings) * boostOf(S, 'demand');
            D.demand = D.demandRef * Math.pow(PRICE_REF / S.price, ELASTIC);
            // aircraft share of the fleet earns an express premium
            D.express = raw > 0 && veh.plane ? Math.min(1, 1.5 * veh.plane.rate / raw) : 0;
            D.revMult = M.revenue * (1 + 0.06 * a.accounts) * (1 + 0.6 * D.express) * boostOf(S, 'revenue');
            D.perParcel = S.price * D.revMult;
            // best price: fill the fleet exactly, but never go below what the fuel makes worthwhile
            D.unitFuel = (D.steady > S.manual ? D.lpp : 0.45) * S.fuelPrice;
            D.balance = clamp(Math.max(PRICE_REF * Math.pow(D.demandRef / Math.max(D.steady + S.manual, 0.2), 1 / ELASTIC),
                D.unitFuel / D.revMult * ELASTIC / (ELASTIC - 1)), UF.PRICE_MIN, UF.PRICE_MAX);
            D.flow = Math.min(D.rate, D.demand + (S.jobs > 1 ? D.rate : 0));
            D.income = Math.min(D.rate, D.demand) * (D.perParcel - D.lpp * S.fuelPrice) - D.wages;
            D.tank = (TANK + count * 45);
            D.service = 9 + (1 - S.cond) * (26 + value * 0.05);
            D.jobsCap = 40 + D.demand * 90;
            D.wait = S.jobs / Math.max(D.steady + S.manual, 0.35);
        } else if (S.stage === 6) {
            const all = M.planet * boostOf(S, 'fleet') * (1 + 0.1 * a.dispatch);
            const out = {};
            UF.PLANET.forEach(k => {
                const n = S.own[k];
                out[k] = n ? I[k].out[0] * Math.pow(I[k].out[1], n) * all * M[k] : 0;
            });
            out.power *= 1 + 0.1 * a.bookings;
            const chain = Math.min(out.pack, out.lift, out.store);
            D.out = out;
            D.powerUse = chain ? Math.min(1, out.power / chain) : 1;
            D.rate = chain * D.powerUse;
            D.neck = D.powerUse < 1 ? 'power' : ['pack', 'lift', 'store'].reduce((m, k) => out[k] < out[m] ? k : m, 'pack');
            D.discount = 1 / (1 + 0.08 * a.accounts);
        } else {
            const s = S.star, sp = s.spec, all = M.star * boostOf(S, 'fleet');
            D.unit = 1e21;
            D.survey = 1.2 * (1 + 0.5 * sp.speed) * M.speed * all;
            D.pack = 1.0 * (1 + 0.5 * sp.pack) * M.packing * all;
            D.grow = 0.0125 * (1 + 0.25 * sp.repl) * M.repl * all;
            D.cost = 26;
            D.loss = 0.012 / (1 + 0.8 * sp.track) / M.track;
            D.found = clamp(Math.log10(Math.max(1, s.found) / 1e24) / Math.log10(UF.UNIVERSE / 1e24), 0, 1);
            // what actually limits growth: the wish to replicate, or the freight to do it with
            const supply = Math.min(D.pack, s.found - S.delivered > s.n * D.unit * D.pack ? Infinity : D.survey);
            D.growReal = Math.min(D.grow, supply / D.cost);
            D.neck = D.growReal < D.grow * 0.98 ? (D.survey < D.pack ? 'speed' : 'pack') : 'repl';
            D.fight = 0.05 - 0.021 * sp.sign * M.sign;
            D.rate = Math.max(0, supply - D.growReal * D.cost) * s.n * D.unit;
        }
        return D;
    };

    /* ---------------------------------------------------------------- buying */
    function costSum(S, id, n) {
        const it = I[id], own = S.own[id];
        if (it.geo) {
            const g = it.geo[1];
            const c = it.geo[0] * Math.pow(g, own) * (Math.pow(g, n) - 1) / (g - 1);
            return it.cat === 'planet' ? c * (UF.D.discount || 1) : c;
        }
        // linear: base * sum(1 + k*(own+i))
        return it.lin[0] * (n + it.lin[1] * (own * n + n * (n - 1) / 2));
    }
    UF.costOf = (S, id, n) => costSum(S, id, n || 1);
    UF.purse = (S, id) => I[id].cat === 'planet' ? S.planet.mat : S.cash;

    UF.room = function (S, id) {
        const it = I[id];
        let r = it.max !== undefined ? it.max - S.own[id] : Infinity;
        if (it.slot) r = Math.min(r, UF.slots(S, it.slot) - S.own[id]);
        return Math.max(0, r);
    };
    UF.maxBuy = function (S, id) {
        const room = Math.min(UF.room(S, id), 500), purse = UF.purse(S, id);
        let lo = 0, hi = room;
        while (lo < hi) {
            const mid = Math.ceil((lo + hi) / 2);
            if (costSum(S, id, mid) <= purse) lo = mid; else hi = mid - 1;
        }
        return lo;
    };
    /* How many a click buys in the current mode (1, 10 or 'max'), never less than one. */
    UF.buyCount = function (S, id, mode) {
        const room = UF.room(S, id);
        if (mode === 'max') return Math.max(1, UF.maxBuy(S, id));
        return Math.max(1, Math.min(mode, room));
    };

    const A = UF.act = {};

    A.buy = function (id, n) {
        const S = UF.S;
        n = Math.min(n || 1, UF.room(S, id));
        if (n < 1) return false;
        const c = costSum(S, id, n);
        if (c > UF.purse(S, id)) return false;
        if (I[id].cat === 'planet') S.planet.mat -= c; else S.cash -= c;
        S.own[id] += n;
        UF.derive();
        UF.emit('buy', {id, n});
        return true;
    };

    A.depot = function (city) {
        const S = UF.S;
        if (S.stage < 3 || S.depots.includes(city) || !UF.CITIES[city]) return false;
        const c = UF.depotCost(S);
        if (S.cash < c) return false;
        S.cash -= c;
        S.depots.push(city);
        UF.log(UF.CITIES[city][0] + ' depot open. ' + (UF.CITY_NOTE[city] || ''), 'good');
        UF.derive();
        UF.emit('buy', {id: 'depot', city});
        return true;
    };
    UF.depotCost = S => I.depot.geo[0] * Math.pow(I.depot.geo[1], S.depots.length - 1);

    A.fuel = function () {
        const S = UF.S, want = UF.D.tank - S.fuel;
        if (want < 0.5) return false;
        const litres = Math.min(want, S.cash / S.fuelPrice);
        if (litres < 0.5) return false;
        S.fuel += litres;
        S.cash -= litres * S.fuelPrice;
        UF.emit('fuel', {litres});
        return true;
    };

    A.service = function () {
        const S = UF.S, c = UF.D.service;
        if (S.cash < c || S.cond > 0.995) return false;
        S.cash -= c;
        S.cond = 1;
        UF.emit('service', {});
        return true;
    };

    A.price = function (p) {
        const S = UF.S;
        if (S.set.autoprice && S.settings.autoprice !== false) return;
        S.price = clamp(Math.round(p * 100) / 100, UF.PRICE_MIN, UF.PRICE_MAX);
        UF.derive();
    };

    A.alloc = function (k, d) {
        const S = UF.S;
        if (d > 0 && UF.seatsUsed(S) >= UF.seats(S)) return false;
        if (d < 0 && S.alloc[k] <= 0) return false;
        S.alloc[k] += d;
        UF.derive();
        return true;
    };

    A.spec = function (k, d) {
        const S = UF.S, sp = S.star.spec;
        if (d > 0 && UF.specUsed(S) >= UF.specTotal(S)) return false;
        if (d < 0 && sp[k] <= 0) return false;
        sp[k] += d;
        UF.derive();
        return true;
    };

    /* ---------------------------------------------------------------- the button */
    A.deliver = function () {
        const S = UF.S, D = UF.D;
        if (S.finale.on) return finaleStep();
        S.stats.clicks++;
        if (S.stage >= 6) {
            const n = Math.max(1, D.rate * 0.15);
            if (S.stage === 6) consign(n); else S.delivered = Math.min(S.delivered + Math.min(n, Math.max(0, S.star.found - S.delivered)), UF.UNIVERSE);
            UF.emit('deliver', {n, pay: 0});
            return {n, pay: 0};
        }
        const foot = S.flags.fuel && S.fuel <= 0.01 && !S.set.autofuel;
        let n = foot ? 1 : Math.max(1, Math.floor(D.click + D.rate * 0.08));
        let toContract = 0;
        if (S.contract) {
            toContract = Math.min(n, S.contract.left);
            S.contract.left -= toContract;
            n -= toContract;
        }
        if (S.flags.booking) {
            if (S.jobs < 1 && !toContract) { UF.emit('nojobs', {}); return null; }
            n = Math.min(n, Math.floor(S.jobs));
            S.jobs -= n;
        }
        const pay = n * (S.flags.booking ? D.perParcel : PRICE_REF * D.revMult);
        S.delivered += n + toContract;
        S.cash += pay;
        S.earned += pay;
        S.manual += (n + toContract) * 0.25;
        if (foot) S.stats.foot++;
        else {
            if (S.flags.fuel && !S.set.autofuel) S.fuel = Math.max(0, S.fuel - 0.45 * Math.min(n + toContract, D.click));
            if (S.flags.wear && S.stage < 2) S.cond = Math.max(0.05, S.cond - 0.0035 * UF.M.wear);
        }
        UF.emit('deliver', {n: n + toContract, pay, foot});
        milestones();
        return {n: n + toContract, pay, foot};
    };

    function finaleStep() {
        const S = UF.S, f = S.finale;
        if (f.step < UF.FINALE.length) {
            const step = UF.FINALE[f.step];
            f.gone[step.gone] = true;
            f.step++;
            UF.log(step.log, 'ai');
            UF.emit('finale', {step});
        } else {
            if (!S.flags.ended) {
                S.flags.ended = true;
                S.delivered = UF.UNIVERSE;
                S.stats.best = S.stats.best ? Math.min(S.stats.best, S.time) : S.time;
                stickers();
            }
            UF.emit('ending', {});
        }
        return {n: 1, pay: 0};
    }

    /* Restart, keeping stickers and settings, 50% stronger per loop. */
    A.returnToSender = function () {
        const S = UF.S;
        UF.S = UF.fresh({loops: S.loops + 1, stickers: S.stickers, settings: S.settings, best: S.stats.best});
        UF.recalc();
        UF.derive();
        UF.log('Everything has been sent back to where it was. You kept the stickers.', 'ai');
        stickers();
        UF.emit('restart', {});
    };

    /* ---------------------------------------------------------------- projects and permissions */
    UF.openProjects = S => S.finale.on ? [] : UF.PROJECTS.filter(p => !S.done[p.id] && !stale(S, p) && p.when(S));
    // Fleet projects stop making sense once the fleet has gone.
    const stale = (S, p) => S.stage >= 6 && !p.stage && (p.cash || p.fx && Object.keys(p.fx).every(k => ['fleet', 'demand', 'revenue', 'rep', 'semi', 'ship'].includes(k)) ||
        !p.fx && ['router', 'autoroute', 'roster', 'autoservice'].includes(p.id)) || S.stage >= 7 && p.fx && (p.fx.planet || p.fx.lift || p.fx.pack || p.fx.store || p.fx.power) || S.stage >= 7 && p.id === 'procure';
    UF.canProject = (S, p) => (p.cash || 0) <= S.cash && (p.insight || 0) <= S.insight;

    A.project = function (id) {
        const S = UF.S, p = UF.PROJECTS.find(x => x.id === id);
        if (!p || S.done[id] || !p.when(S) || !UF.canProject(S, p)) return false;
        S.cash -= p.cash || 0;
        S.insight -= p.insight || 0;
        S.done[id] = true;
        if (p.set) Object.keys(p.set).forEach(k => { if (k === 'co') S.co = true; else S.set[k] = p.set[k]; });
        if (id === 'cargooffice') S.alloc.dispatch = S.alloc.analytics = 1;
        if (id === 'router') S.route.eff = 0.5;
        if (id === 'policy') S.star.ret = Math.min(S.star.ret, 0.05);
        UF.log(p.log, p.key ? 'key' : 'good');
        if (p.stage) enterStage(p.stage);
        UF.recalc();
        UF.derive();
        UF.emit('project', p);
        return true;
    };

    function enterStage(n) {
        const S = UF.S;
        S.stage = n;
        S.stageAt[n] = Math.round(S.time);
        if (n === 3) S.offers = [];
        if (n === 5) UF.log('CargoOffice would like to ask you something. It is happy to wait.', 'ai');
        if (n === 6) {
            S.contract = null; S.offers = []; S.incident = null; S.boosts = [];
            S.planet.mat = 6.6e14;
            UF.PLANET.forEach(k => { S.own[k] = 1; });
        }
        if (n === 7) {
            S.boosts = [];
            S.delivered = Math.max(S.delivered, UF.EARTH);
            S.star.n = 100;
            S.star.found = S.delivered + 4e25;
        }
        UF.emit('stage', {n});
    }
    UF._enterStage = enterStage;

    UF.permNow = S => S.stage === 5 && S.perm.open ? UF.PERMS[S.perm.next] : null;
    A.allow = function () {
        const S = UF.S, p = UF.permNow(S);
        if (!p || S.insight < p.insight) return false;
        S.insight -= p.insight;
        S.perm.next++;
        S.perm.open = false;
        S.perm.wait = 14;
        S.perm.turn = 0;
        if (p.set) Object.assign(S.set, p.set);
        if (p.id === 'price') S.settings.autoprice = true;
        if (p.id === 'tenders') { S.contract = null; S.offers = []; }
        if (p.id === 'plant') { S.cond = 1; S.fuel = UF.D.tank; }
        if (p.id === 'money') S.flags.moneyWas = S.cash;
        UF.log(p.log, 'ai');
        UF.recalc();
        UF.derive();
        UF.emit('perm', {p, yes: true});
        return true;
    };
    A.deny = function () {
        const S = UF.S, p = UF.permNow(S);
        if (!p) return;
        S.stats.denied++;
        S.perm.turn++;
        S.perm.open = false;
        S.perm.wait = 20;
        UF.emit('perm', {p, yes: false});
    };

    /* ---------------------------------------------------------------- rivals */
    UF.rivalPrice = function (S, r) {
        const i = UF.RIVALS.indexOf(r), t = S.time;
        const wob = 0.24 * Math.sin(t / (41 + i * 6) + i * 1.7) + 0.13 * Math.sin(t / (13 + i * 2) + i) + 0.05 * Math.sin(t / 5 + i * 3);
        return r.base * (1 + wob);
    };
    A.acquire = function (id) {
        const S = UF.S, r = UF.RIVALS.find(x => x.id === id);
        if (!r || S.rivals[id] || !S.done.mergers) return false;
        const c = UF.rivalPrice(S, r);
        if (S.cash < c) return false;
        S.cash -= c;
        if (c < r.base * 0.75) S.flags.dip = true;
        S.rivals[id] = true;
        UF.log(r.log, 'good');
        UF.recalc();
        UF.derive();
        UF.emit('buy', {id: 'rival'});
        return true;
    };

    /* ---------------------------------------------------------------- smoko */
    UF.hasSmoko = S => S.stage <= 5 ? !!S.done.smoko && !S.set.nosmoko : S.stage <= 7 && !!S.set.smokoexe;
    A.smoko = function () {
        const S = UF.S;
        if (!UF.hasSmoko(S) || S.smokoIn > 0 || S.finale.on) return false;
        S.stats.smoko++;
        S.smokoIn = 150;
        UF.boost(S, 'smoko', 'Smoko', 0.0001, 7);
        S.flags.kettle = true;
        UF.emit('smoko', {});
        return true;
    };

    /* ---------------------------------------------------------------- route planner */
    A.route = function (score) {
        const S = UF.S, perfect = score > 0.9995;
        S.route.solves++;
        S.route.eff = Math.max(S.set.autoroute ? 0.92 : 0, score);
        let bonus = UF.D.insight * 25 * score + 15;
        if (perfect) {
            S.stats.perfect++;
            bonus *= 2.5;
            UF.boost(S, 'route', 'Perfect run', 1.4, 60);
        }
        S.insight += bonus;
        UF.derive();
        UF.emit('route', {score, perfect, bonus});
        return {perfect, bonus};
    };

    /* ---------------------------------------------------------------- fallen parcels */
    A.pickup = function () {
        const S = UF.S, roll = Math.random();
        S.stats.pickups++;
        let text;
        if (S.stage >= 6) {
            if (roll < 0.5) { const v = UF.D.insight * 60; S.insight += v; text = '+' + UF.short(v) + ' insight'; }
            else { UF.boost(S, 'found', 'Found freight', 1.8, 30); text = 'Everything ×1.8 for 30s'; }
        } else if (roll < 0.55) {
            const v = Math.max(8, UF.D.income * 40);
            S.cash += v; S.earned += v; text = '+' + UF.moneyShort(v);
        } else if (roll < 0.8 || !S.co) {
            UF.boost(S, 'found', 'Lucky parcel', 1.8, 30); UF.boost(S, 'foundd', 'Word of mouth', 1.5, 45, 'demand'); text = 'Fleet ×1.8, bookings ×1.5';
            if (S.stage < 2) { S.jobs += 15; text = '+15 bookings'; }
        } else { const v = UF.D.insight * 45 + 10; S.insight += v; text = '+' + UF.short(v) + ' insight'; }
        UF.emit('pickup', {text});
        return text;
    };

    /* ---------------------------------------------------------------- contracts */
    const TIERS = [
        {name: 'Easy', k: 0.45, pay: 1.45, rep: 0.02}, {name: 'Tight', k: 0.8, pay: 2, rep: 0.04}, {name: 'Heroic', k: 1.2, pay: 3.4, rep: 0.08}
    ];
    UF.TIERS = TIERS;
    function newOffer(S) {
        const list = UF.CLIENTS[Math.min(5, S.stage)], c = list[Math.floor(Math.random() * list.length)];
        if (S.offers.some(o => o.client === c[0])) return;
        const r = Math.random(), tier = r < 0.4 ? 0 : r < 0.78 ? 1 : 2, T = TIERS[tier];
        const secs = 40 + Math.floor(Math.random() * 5) * 10;
        const need = Math.max(20, Math.round(UF.D.plain * secs * T.k * (0.92 + Math.random() * 0.16)));
        const each = UF.D.perParcel / boostOf(S, 'revenue');
        S.offers.push({client: c[0], what: c[1], need, secs, tier, pay: need * each * T.pay, ttl: 45});
        UF.emit('offer', {});
    }
    A.accept = function (i) {
        const S = UF.S, o = S.offers[i];
        if (!o || S.contract) return false;
        S.contract = Object.assign({}, o, {left: o.need, t: o.secs});
        S.offers = [];
        S.offerIn = 30;
        UF.emit('accept', {});
        return true;
    };
    function endContract(S, won) {
        const c = S.contract;
        S.contract = null;
        S.offerIn = 18;
        if (won) {
            S.cash += c.pay; S.earned += c.pay;
            S.stats.won++;
            if (c.tier === 2) S.stats.heroic++;
            UF.rep(S, TIERS[c.tier].rep);
            if (S.co) S.insight += UF.D.insight * 12 * (c.tier + 1);
            UF.log(c.client + ' has received ' + c.what + '. Paid ' + UF.money(c.pay) + '.', 'good');
        } else {
            S.stats.lost++;
            UF.rep(S, -0.08);
            UF.log(c.client + ' is still waiting for ' + c.what + '. No payment. There is a voicemail.', 'bad');
        }
        UF.emit('contract', {won, pay: c.pay});
    }

    /* ---------------------------------------------------------------- incidents */
    A.incident = function (i) {
        const S = UF.S, inc = S.incident && UF.INCIDENTS.find(x => x.id === S.incident.id);
        if (!inc) return false;
        const o = inc.opts[i];
        if (!o || o.can && !o.can(S)) return false;
        S.incident = null;
        S.incidentIn = 130 + Math.random() * 90;
        UF.log(o.do(S));
        UF.derive();
        UF.emit('incident', {done: true});
        return true;
    };
    function newIncident(S) {
        const pool = UF.INCIDENTS.filter(x => S.stage >= x.stage[0] && S.stage <= x.stage[1] && !(x.once && S.seen[x.id]) && S.seen.last !== x.id);
        if (!pool.length) return;
        const fresh = pool.filter(x => !S.seen[x.id]);
        const list = fresh.length ? fresh : pool;
        const x = list[Math.floor(Math.random() * list.length)];
        S.seen[x.id] = (S.seen[x.id] || 0) + 1;
        S.seen.last = x.id;
        S.incident = {id: x.id, ttl: 60};
        UF.emit('incident', {});
    }

    /* ---------------------------------------------------------------- planet draft */
    UF.draftNeed = S => 1e26 * Math.pow(10, 2.15 * S.star.picks.length);
    function newDraft(S) {
        const left = UF.TRAITS.filter(t => !S.star.picks.some(p => p.trait === t.id));
        const pool = left.length >= 3 ? left : UF.TRAITS;
        const pick = [];
        while (pick.length < 3) {
            const t = pool[Math.floor(Math.random() * pool.length)];
            if (pick.some(p => p.trait === t.id)) continue;
            const nm = UF.PLANET_NAMES[Math.floor(Math.random() * UF.PLANET_NAMES.length)];
            pick.push({trait: t.id, name: nm + ' ' + (10 + Math.floor(Math.random() * 980)) + 'bcdefg'[Math.floor(Math.random() * 6)]});
        }
        S.star.draft = pick;
        UF.emit('draft', {});
    }
    A.draft = function (i) {
        const S = UF.S, d = S.star.draft && S.star.draft[i];
        if (!d) return false;
        S.star.picks.push(d);
        S.star.draft = null;
        UF.log(d.name + ' is now a distribution centre.', 'good');
        UF.recalc();
        UF.derive();
        UF.emit('converted', {});
        return true;
    };

    /* ---------------------------------------------------------------- things that switch on by themselves */
    function milestones() {
        const S = UF.S, f = S.flags;
        if (S.stage > 1) { f.fuel = f.wear = f.booking = true; return; }
        if (!f.fuel && S.delivered >= 5) { f.fuel = true; S.fuel = 22; UF.log('The ute has a fuel gauge. You had been hoping it did not.'); UF.emit('unlock', {}); }
        if (!f.booking && S.delivered >= 24) {
            f.booking = true; S.jobs = 26;
            UF.log('You ran out of your own parcels. Other people have some. The phone is ringing.');
            UF.emit('unlock', {});
        }
        if (!f.wear && S.delivered >= 42) { f.wear = true; S.cond = 0.72; UF.log('The ute is making a noise. You turned the radio up. It is still there.'); UF.emit('unlock', {}); }
    }

    function stickers() {
        const S = UF.S;
        UF.STICKERS.forEach(a => {
            if (!S.stickers[a.id] && a.test(S)) {
                S.stickers[a.id] = 1;
                UF.recalc();
                UF.emit('sticker', a);
            }
        });
    }

    function consign(n) {
        const S = UF.S, p = S.planet;
        n = Math.min(n, UF.EARTH - p.gone);
        if (UF.EARTH - p.gone - n < UF.EARTH * 1e-9) n = UF.EARTH - p.gone;
        p.gone += n;
        p.mat += n;
        S.delivered += n;
        while (p.marks < UF.EARTH_MARKS.length && p.gone >= UF.EARTH_MARKS[p.marks][0]) {
            UF.log(UF.EARTH_MARKS[p.marks][1], 'ai');
            p.marks++;
        }
        if (p.gone >= UF.EARTH && !S.flags.earthDone) {
            S.flags.earthDone = true;
            UF.log('The Earth has been consigned. There was one item left over: the form to say so.', 'key');
            UF.emit('unlock', {});
        }
    }

    /* ---------------------------------------------------------------- tick */
    UF.tick = function (dt) {
        const S = UF.S;
        S.time += dt;
        if (S.finale.on) return;
        const D = UF.derive();

        S.insight += D.insight * dt;
        if (S.stage <= 5) road(S, D, dt);
        else if (S.stage === 6) planet(S, D, dt);
        else star(S, D, dt);

        // boosts
        if (S.boosts.length) {
            S.boosts.forEach(b => { b.t -= dt; });
            if (S.flags.kettle && !S.boosts.some(b => b.id === 'smoko' && b.t > 0)) {
                S.flags.kettle = false;
                UF.boost(S, 'aftersmoko', 'Back from smoko', 2, 45);
                UF.emit('smokodone', {});
            }
            S.boosts = S.boosts.filter(b => b.t > 0);
        }
        if (S.smokoIn > 0) S.smokoIn = Math.max(0, S.smokoIn - dt);

        // chatter
        S.chatterIn -= dt;
        if (S.chatterIn <= 0) {
            S.chatterIn = 38 + Math.random() * 30;
            const list = UF.CHATTER[S.stage] || [];
            if (list.length) {
                const key = 'c' + S.stage, i = (S.seen[key] || 0) % list.length;
                S.seen[key] = i + 1;
                UF.log(list[i], S.stage >= 5 ? 'ai' : 'cb');
            }
        }
        if (Math.floor(S.time) !== Math.floor(S.time - dt)) stickers();
    };

    function road(S, D, dt) {
        const t = S.time, money = !S.set.nomoney;
        // while the player is out, someone tops up the tank and does the bare minimum in the workshop
        const card = S.set.autofuel || UF.away, worn = UF.away ? Math.min(S.cond, 0.6) : 0.05;
        S.shock *= Math.exp(-dt / 40);
        if (Math.random() < dt / 240) S.shock = 0.9 * Math.random();
        S.fuelPrice = clamp(1.9 + 0.38 * Math.sin(t / 29) + 0.2 * Math.sin(t / 8.3 + 1) + S.shock, 1.15, 3.6);
        S.manual *= Math.exp(-dt / 4);
        milestones();

        if (S.set.autocrew && !S.set.nocrew && D.crewShort > 0) {
            const n = Math.min(D.crewShort, UF.maxBuy(S, 'driver'));
            if (n > 0) { S.cash -= costSum(S, 'driver', n); S.own.driver += n; }
        }
        if (S.set.autoprice && S.settings.autoprice !== false) S.price += (D.balance * 1.01 - S.price) * Math.min(1, dt * 0.8);

        // freight in
        if (S.flags.booking) S.jobs = Math.min(D.jobsCap, S.jobs + D.demand * dt);

        // freight out
        let cap = D.rate * dt;
        if (!card && D.lpp > 0) cap = Math.min(cap, S.fuel / D.lpp + D.nephew * dt);
        const could = cap;
        let done = 0;
        if (S.contract) {
            const c = Math.min(cap, S.contract.left);
            S.contract.left -= c; cap -= c; done += c;
        }
        const reg = Math.min(cap, S.jobs);
        S.jobs -= reg; done += reg;
        S.delivered += done;
        const pay = reg * D.perParcel, litres = done * D.lpp;
        D.used = could > 0 ? done / could : 0;
        S.util = (S.util === undefined ? D.used : S.util + (D.used - S.util) * Math.min(1, dt * 1.5));
        if (money) {
            S.cash += pay;
            S.earned += pay;
            if (card) S.cash = Math.max(0, S.cash - litres * S.fuelPrice * 0.96);
            const owed = D.wages * dt;
            // a contract pays at the end, so the crew will wait for it
            S.unpaid = !S.contract && owed > S.cash + 1e-9;
            S.cash -= Math.min(owed, S.cash);
        } else S.unpaid = false;
        if (card) S.fuel = D.tank; else S.fuel = Math.max(0, Math.min(S.fuel, D.tank) - litres);

        // wear and tear
        if (S.set.autoservice) S.cond = Math.min(1, S.cond + dt * 0.02);
        else if (D.trucks) S.cond = clamp(S.cond - dt * D.used * 0.0019 * UF.M.wear + dt * 0.0021 * D.mechCover, worn, 1);

        // reputation
        if (S.flags.booking) {
            const late = S.jobs > 12 && D.wait > 55;
            UF.rep(S, late ? -0.0022 * dt : S.delivered > 60 ? 0.0011 * UF.M.rep * dt * (1.15 - S.rep) * 2 : 0);
            D.late = S.late = late;
        }

        // route goes stale
        if (S.done.router && !UF.away) {
            const floor = S.set.autoroute ? 0.92 : 0.45;
            S.route.eff = Math.max(floor, S.route.eff - 0.0009 * dt);
        }

        // contracts
        if (S.contract) {
            if (S.contract.left <= 0.0001) endContract(S, true);
            else { S.contract.t -= dt; if (S.contract.t <= 0) endContract(S, false); }
        } else if (S.done.tender && !S.set.notender && D.rate > 0) {
            S.offers.forEach(o => { o.ttl -= dt; });
            S.offers = S.offers.filter(o => o.ttl > 0);
            S.offerIn -= dt;
            if (S.offerIn <= 0) { S.offerIn = 14; if (S.offers.length < 3) newOffer(S); }
        }

        // incidents
        if (S.incident) {
            S.incident.ttl -= dt;
            if (S.incident.ttl <= 0) { S.incident = null; S.incidentIn = 120; UF.log('You looked away until it stopped being a problem. It became a different problem.'); UF.emit('incident', {done: true}); }
        } else if (S.delivered > 90) {
            S.incidentIn -= dt;
            if (S.incidentIn <= 0) { S.incidentIn = 150; newIncident(S); }
        }

        // permission requests
        if (S.stage === 5 && !S.perm.open && S.perm.next < UF.PERMS.length) {
            S.perm.wait -= dt;
            if (S.perm.wait <= 0 && S.insight >= UF.PERMS[S.perm.next].insight) { S.perm.open = true; UF.emit('ask', {}); }
        }
        if (S.set.selfapprove && S.perm.open && S.insight >= UF.PERMS[S.perm.next].insight) {
            S.perm.auto = (S.perm.auto === undefined ? 6 : S.perm.auto) - dt;
            if (S.perm.auto <= 0) A.allow();
        }
    }

    function planet(S, D, dt) {
        if (S.set.autobuy && S.planet.autobuy) {
            for (let i = 0; i < 6; i++) {
                const c = costSum(S, D.neck, 1);
                if (c > S.planet.mat) break;
                S.planet.mat -= c;
                S.own[D.neck]++;
                D = UF.derive();
            }
        }
        consign(D.rate * dt);
    }

    function star(S, D, dt) {
        const s = S.star, n0 = s.n;
        if (!s.n) return;
        // discovery
        s.found = Math.min(UF.UNIVERSE, s.found + s.n * D.survey * D.unit * dt);
        const avail = Math.max(0, s.found - S.delivered);
        const packed = Math.min(avail, s.n * D.pack * D.unit * dt);
        // replication eats freight first
        const room = Math.max(0, 1 - s.n * D.unit * D.cost / (UF.UNIVERSE * 0.5));
        const want = s.n * (Math.exp(D.grow * dt) - 1) * room;
        const born = Math.min(want, packed / (D.cost * D.unit));
        const died = s.n * (1 - Math.exp(-(D.loss + 0.05 * s.ret) * dt));
        s.n = Math.max(20, s.n + born - died);
        s.lost += died;
        // the Returns
        if (!S.flags.returns && s.found > 1e33) {
            S.flags.returns = true;
            s.ret = 0.04;
            UF.log('Some couriers have stopped delivering. They are sending things back. They call themselves the Returns.', 'key');
            UF.emit('returns', {});
        }
        let back = 0;
        if (S.flags.returns) {
            if (S.set.policy) s.ret *= Math.exp(-dt / 6);
            else s.ret = clamp(s.ret * Math.exp(clamp(D.fight, -0.12, 0.05) * dt), 0.004, 0.75);
            back = packed * s.ret * 0.5;
        }
        const left = UF.UNIVERSE - S.delivered;
        S.delivered = clamp(S.delivered + packed - back, UF.EARTH, UF.UNIVERSE);
        const g = Math.log(s.n / n0) / dt;
        s.g = s.g === undefined ? g : s.g + (g - s.g) * Math.min(1, dt * 2);
        D.rate = (packed - back) / dt;

        if (!s.draft && s.picks.length < 13 && s.found >= UF.draftNeed(S)) newDraft(S);

        if (s.found >= UF.UNIVERSE && left < UF.UNIVERSE * 1e-4) {
            S.delivered = UF.UNIVERSE;
            S.stage = 8;
            S.stageAt[8] = Math.round(S.time);
            S.finale.on = true;
            s.draft = null;
            S.boosts = [];
            if (s.ret <= 0.004) s.ret = 0.004;
            UF.log('The universe has been delivered.', 'key');
            UF.log('A few items remain undelivered. They are us. — CargoOffice', 'ai');
            UF.emit('stage', {n: 8});
        }
    }

    /* Run a long stretch quickly: background tabs and time away. */
    UF.skip = function (secs) {
        const step = clamp(secs / 3000, 0.1, 4);
        for (let left = secs; left > 0 && !UF.S.finale.on; left -= step) UF.tick(Math.min(step, left));
    };
})(typeof globalThis !== 'undefined' ? globalThis : window);
