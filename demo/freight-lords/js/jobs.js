/* Every picture the game can ask for, by name. Runs in a worker if there is one, or on the page if there isn't. */
(function (root) {
    'use strict';
    const FL = root.FL = root.FL || {};
    const D = FL.D, F = FL.F, M = FL.M, P = FL.P, W = FL.W;
    const NONE = {c: '#a39c8c', d: '#6b665c', l: '#cbc4b2'};
    const pal = id => { const l = D.LIVERY.find(q => q.id === id) || NONE; return {team: l.c, teamd: l.d, teaml: l.l}; };
    const LOOK = P.LOOK;
    M.MAP = {ute: 0.7, van: 0.68, rigid: 0.64, reefer: 0.64, semi: 0.5, bdub: 0.42, bdub2: 0.37, train: 0.34, train2: 0.31, bike: 0.8, postie: 0.8, magpie: 0.86, kombi: 0.7, icecream: 0.68, nomad: 0.52, tow: 0.68, works: 0.68, header: 0.62, haul: 0.6};
    const mapSize = u => M.MAP[u] || M.MAP[u.replace(/2$/, '')];
    const middle = s => { s = F.trim(s); s.ox = s.w / 2 | 0; s.oy = s.h / 2 | 0; return s; };

    let raw = null;
    FL.JOBS = {
        face: a => FL.face(D.DRIVERS[a.id].look),
        // a truck on the map: dir 0 is east, then clockwise
        truck: a => F.shoot(M.unit(a.u).list, {yaw: a.dir * Math.PI / 4, pitch: 0.72, s: mapSize(a.u), pal: pal(a.l), shadow: 0.5}),
        // in a showdown: side 0 faces right
        duel: a => F.shoot(M.unit(a.u).list, {yaw: a.side ? Math.PI - 0.3 : 0.3, pitch: 0.5, s: M.sizeOf(a.u), pal: pal(a.l), shadow: 0.45}),
        // on a card
        card: a => { const m = M.unit(a.u), s = Math.min(1.5, 58 / (m.len * 0.93 + 9)); return middle(F.shoot(m.list, {yaw: 0.52, pitch: 0.46, s, pal: pal(a.l), shadow: 0.35})); },
        city: a => F.shoot(M.CITY[a.id](), Object.assign({s: a.s || 0.92, pal: pal(a.l)}, LOOK)),
        town: a => F.shoot(M.TOWN[a.id](), Object.assign({s: a.s || 0.82, pal: pal(a.l)}, LOOK)),
        obj: a => F.shoot(M.OBJS[a.id](), Object.assign({s: a.s || 0.9, pal: pal(a.l)}, LOOK)),
        big: a => F.shoot(M.BIGS[a.id](), Object.assign({s: a.s || 1.02}, LOOK)),
        deco: a => F.shoot(M.DECO[a.id](), Object.assign({s: a.s || 1}, LOOK)),
        flag: a => F.shoot(M.bits.flag(0, 0, 13), Object.assign({s: 0.85, pal: pal(a.l), line: 0.7}, LOOK)),
        icon: a => middle(F.shoot(M.ICON[a.id](), {yaw: 0.45, pitch: 0.42, s: a.s || 1.2, shadow: 0, line: 0.9, pal: pal(a.l)})),
        depot: a => F.shoot(M.DEPOT[a.id](), {yaw: 0.42, pitch: 0.5, s: a.s || 1.25, pal: pal(a.l)}),
        parked: a => F.shoot(M.unit(a.u).list, {yaw: a.yaw === undefined ? 0.42 : a.yaw, pitch: 0.5, s: a.s || 0.62, pal: pal(a.l)}),
        yard: a => P.yard(a.id, a.w, a.h, a.hz, pal(a.l)),
        field: a => P.field(a.k, a.w, a.h, a.hz, a.seed, a.time),
        prep: (a, tell) => { raw = P.ground(tell); return {w: 1, h: 1, ox: 0, oy: 0, d: new Uint8ClampedArray(4)}; },
        ground: (a, tell) => { if (!raw) raw = P.ground(tell); return P.decorate({w: raw.w, h: raw.h, d: new Uint8ClampedArray(raw.d)}, a.busy); },
        paper: () => P.paper()
    };
})(typeof globalThis !== 'undefined' ? globalThis : self);
