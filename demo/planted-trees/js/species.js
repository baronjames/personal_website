/* Everything the man knows about trees, and a certain amount he had to find out. */
(function () {
    'use strict';
    const VALE = globalThis.VALE, {smooth, clamp} = VALE;

    /* need: how damp it likes things. soil: centimetres before it's happy. shade: 0 sulks, 1 doesn't mind. windy, frosty: what it can stand and what hurts it.
     * grow: metres in a good year. bite: how nice it tastes. burn: how well it catches. fruit: years until it seeds. how: who carries the seed. */
    const S = {
        oak: {seedy: 1.5, name: 'Oak', full: 'European oak', seed: 'acorn', seeds: 'acorns', need: 0.33, soil: 42, shade: 0.45, wind: 0.75, frost: 0.12, grow: 0.5, max: 22, bite: 0.8, burn: 0.3, fruit: 15, how: 'jay', life: 420, wide: 0.48, up: 0.66, price: 0.12,
            light: '#8d9a50', dark: '#36452a', aLight: '#b98a3e', aDark: '#7c5226', twig: '#74675a', bark: '#675d51', out: [104, 138], turn: [276, 312], fall: [300, 345], say: 'Slow to start and hard to stop. Jays plant more of them than anyone.'},
        holm: {seedy: 0.8, name: 'Holm oak', full: 'Holm oak', seed: 'holm acorn', seeds: 'holm acorns', need: 0.17, soil: 20, shade: 0.55, wind: 0.85, frost: 0.36, grow: 0.3, max: 14, bite: 0.55, burn: 0.55, fruit: 13, how: 'jay', life: 380, wide: 0.45, up: 0.5, price: 0.16,
            light: '#7f8b68', dark: '#2c382a', twig: '#6b6055', bark: '#544e47', green: 1, say: 'Keeps its leaves and asks for almost nothing. Grows as if it has all century, which it has.'},
        beech: {seedy: 1.2, name: 'Beech', full: 'Beech', seed: 'beechnut', seeds: 'beech mast', need: 0.55, soil: 44, shade: 0.95, wind: 0.5, frost: 0.2, grow: 0.46, max: 26, bite: 0.6, burn: 0.15, fruit: 21, how: 'jay', life: 280, wide: 0.4, up: 0.72, price: 0.2,
            light: '#90ab58', dark: '#3d562b', aLight: '#c67831', aDark: '#8a4722', twig: '#7f6c5e', bark: '#8b8982', out: [102, 126], turn: [274, 306], fall: [304, 345], say: 'Wants shade over its head when it’s young. Plant it under something.'},
        birch: {seedy: 1.3, name: 'Birch', full: 'Silver birch', seed: 'birch catkin', seeds: 'birch seed', need: 0.42, soil: 18, shade: 0.12, wind: 0.6, frost: 0, grow: 0.8, max: 16, bite: 0.5, burn: 0.35, fruit: 7, how: 'wind', life: 75, wide: 0.25, up: 0.95, price: 0.06,
            light: '#a4b768', dark: '#566d34', aLight: '#ddb84e', aDark: '#ab8330', twig: '#7d6570', bark: '#d8d3c7', out: [94, 118], turn: [262, 292], fall: [284, 318], say: 'First in and first out. Lives fast on poor ground, so long as its feet are damp.'},
        pine: {seedy: 1.3, name: 'Pine', full: 'Black pine', seed: 'pine seed', seeds: 'pine seed', need: 0.14, soil: 12, shade: 0.12, wind: 1, frost: 0.03, grow: 0.62, max: 19, bite: 0.22, burn: 1, fruit: 10, how: 'wind', life: 190, wide: 0.32, up: 0.86, price: 0.08,
            light: '#738858', dark: '#28392b', twig: '#74675a', bark: '#8b654b', green: 1, say: 'Stands in the wind so that other things needn’t. Burns like a letter.'},
        chestnut: {seedy: 1, name: 'Chestnut', full: 'Sweet chestnut', seed: 'chestnut', seeds: 'chestnuts', need: 0.4, soil: 50, shade: 0.4, wind: 0.5, frost: 0.28, grow: 0.54, max: 21, bite: 0.7, burn: 0.3, fruit: 11, how: 'jay', life: 450, wide: 0.46, up: 0.7, price: 0.3, food: 26, crop: 'chestnuts',
            light: '#93a656', dark: '#3f562b', aLight: '#caa045', aDark: '#8f642a', twig: '#76685b', bark: '#6d6050', out: [108, 136], turn: [272, 306], fall: [300, 336], blossom: [166, 180, 194], petal: '#d9cf98', say: 'Bread that grows on trees. Needs a good depth of soil to do it.'},
        walnut: {seedy: 0.5, name: 'Walnut', full: 'Walnut', seed: 'walnut', seeds: 'walnuts', need: 0.42, soil: 68, shade: 0.15, wind: 0.32, frost: 0.5, grow: 0.5, max: 18, bite: 0.35, burn: 0.3, fruit: 9, how: 'jay', life: 220, wide: 0.48, up: 0.62, price: 0.4, food: 14, crop: 'nuts',
            light: '#9bab5e', dark: '#4a5f33', aLight: '#c3a347', aDark: '#8b6d30', twig: '#80766b', bark: '#847b6f', out: [118, 144], turn: [262, 292], fall: [284, 312], say: 'Plant it for someone you haven’t met. Hates wind, hates late frost, forgives nothing.'},
        almond: {seedy: 0.15, name: 'Almond', full: 'Almond', seed: 'almond', seeds: 'almonds', need: 0.18, soil: 28, shade: 0.08, wind: 0.42, frost: 0.45, grow: 0.4, max: 6.5, bite: 0.6, burn: 0.35, fruit: 4, how: 'bird', life: 70, wide: 0.52, up: 0.4, price: 0.3, food: 8, crop: 'nuts',
            light: '#a8b181', dark: '#5b6b47', aLight: '#d0a553', aDark: '#9b7038', twig: '#5d5450', bark: '#4a4440', out: [88, 112], turn: [268, 296], fall: [288, 318], blossom: [44, 60, 78], petal: '#f1d9d9', say: 'Flowers in February, which is brave, or stupid. The bees don’t care which.'},
        pear: {seedy: 0.22, name: 'Pear', full: 'Old pear', seed: 'pear graft', seeds: 'pear grafts', need: 0.33, soil: 42, shade: 0.25, wind: 0.42, frost: 0.32, grow: 0.4, max: 9.5, bite: 0.75, burn: 0.3, fruit: 5, how: 'bird', life: 140, wide: 0.36, up: 0.6, price: 0.6, food: 20, crop: 'pears',
            light: '#91a162', dark: '#3f5130', aLight: '#bf703b', aDark: '#8c442b', twig: '#665a51', bark: '#5a5048', out: [98, 122], turn: [276, 306], fall: [298, 330], blossom: [92, 104, 118], petal: '#f3efe4', say: 'Somebody carried this variety up here in a wet cloth. Nobody remembers its name.'},
        hazel: {seedy: 0.5, name: 'Hazel', full: 'Hazel', seed: 'hazelnut', seeds: 'hazelnuts', need: 0.35, soil: 26, shade: 0.8, wind: 0.55, frost: 0.08, grow: 0.62, max: 5.5, bite: 0.6, burn: 0.25, fruit: 4, how: 'jay', life: 90, wide: 0.5, up: 0.4, price: 0.1, food: 5, crop: 'nuts',
            light: '#9fae62', dark: '#4b6433', aLight: '#d4b352', aDark: '#997832', twig: '#8a7561', bark: '#88745f', out: [84, 112], turn: [272, 302], fall: [296, 330], say: 'Cut it and it comes back with friends. Hurdles, baskets, nuts, and shade for something slower.'},
        hawthorn: {seedy: 0.2, name: 'Hawthorn', full: 'Hawthorn', seed: 'haw', seeds: 'haws', need: 0.24, soil: 18, shade: 0.4, wind: 0.9, frost: 0, grow: 0.38, max: 6.5, bite: 0.08, burn: 0.3, fruit: 5, how: 'bird', life: 160, wide: 0.5, up: 0.4, price: 0.06,
            light: '#889953', dark: '#38492a', aLight: '#a65d36', aDark: '#6e3826', twig: '#70645a', bark: '#696056', out: [82, 108], turn: [270, 302], fall: [296, 330], blossom: [124, 138, 152], petal: '#f4f0e6', say: 'Goats think twice. Anything that comes up in the middle of one gets left alone.'},
        willow: {seedy: 0.6, name: 'Willow', full: 'White willow', seed: 'willow cutting', seeds: 'willow cuttings', need: 0.66, soil: 16, shade: 0.2, wind: 0.6, frost: 0.03, grow: 1.05, max: 14, bite: 0.6, burn: 0.15, fruit: 6, how: 'wind', life: 65, wide: 0.46, up: 0.56, price: 0.08,
            light: '#b4bc90', dark: '#677653', aLight: '#cebd65', aDark: '#9c8a40', twig: '#b18d50', bark: '#736a57', out: [80, 104], turn: [282, 312], fall: [306, 340], say: 'Push a stick in wet ground and stand back.'},
        lime: {seedy: 0.9, name: 'Lime', full: 'Small-leaved lime', seed: 'lime seed', seeds: 'lime seed', need: 0.42, soil: 46, shade: 0.65, wind: 0.6, frost: 0.12, grow: 0.5, max: 24, bite: 0.8, burn: 0.15, fruit: 15, how: 'wind', life: 500, wide: 0.42, up: 0.72, price: 0.2,
            light: '#a1b25f', dark: '#4b6632', aLight: '#ddc158', aDark: '#a68936', twig: '#86604f', bark: '#6b655b', out: [100, 124], turn: [268, 298], fall: [292, 324], blossom: [168, 180, 192], petal: '#dcd49a', say: 'In June you can hear one before you see it. Every bee in the valley will be in there.'},
        juniper: {seedy: 0.05, name: 'Juniper', full: 'Juniper', seed: 'juniper berry', seeds: 'juniper berries', need: 0.08, soil: 6, shade: 0.12, wind: 1, frost: 0, grow: 0.16, max: 5, bite: 0.03, burn: 0.8, fruit: 12, how: 'bird', life: 200, wide: 0.24, up: 0.5, wild: 1, price: 0,
            light: '#75846c', dark: '#324039', twig: '#6b6055', bark: '#6d5a4a', green: 1, say: 'Was here before you and has no plans to leave.'},
        /* the scrubby understorey: not planted, not counted, always there */
        broom: {name: 'Broom', shrub: 1, form: 'bush', wide: 0.6, light: '#8f9a58', dark: '#445330', twig: '#6f7350', bark: '#5c5c45', green: 1, blossom: [128, 148, 172], petal: '#dfb83c'},
        box: {name: 'Box', shrub: 1, form: 'bush', wide: 0.6, light: '#7d8a58', dark: '#33402a', twig: '#6b6055', bark: '#6b6055', green: 1},
        bramble: {name: 'Bramble', shrub: 1, form: 'bush', wide: 0.6, light: '#85904f', dark: '#3c482a', aLight: '#a0683d', aDark: '#683826', twig: '#7a5a50', bark: '#6d5046', out: [70, 104], turn: [285, 325], fall: [330, 358]},
        lavender: {name: 'Lavender', shrub: 1, form: 'tussock', wide: 0.6, light: '#96a081', dark: '#5a664e', twig: '#8b8670', bark: '#8b8670', green: 1, blossom: [168, 194, 222], petal: '#8f83b8'}
    };
    VALE.SPECIES = S; VALE.KINDS = Object.keys(S); VALE.KINDS.forEach((k, i) => { S[k].id = i; S[k].key = k; S[k].form = S[k].form || k; }); VALE.PLANTABLE = VALE.KINDS.filter(k => !S[k].shrub && !S[k].wild); VALE.spOf = i => S[VALE.KINDS[i]];

    /* 24 numbers saying what a species looks like on day d of a 360-day year (d = 0 is the first of January) */
    const lin = c => [1, 3, 5].map(i => Math.pow(parseInt(c.slice(i, i + 2), 16) / 255, 2.2)), cache = {};
    VALE.looks = (k, d, chill) => {
        const s = S[k], c = cache[k] = cache[k] || {l: lin(s.light), d: lin(s.dark), al: lin(s.aLight || s.light), ad: lin(s.aDark || s.dark), t: lin(s.twig), p: lin(s.petal || '#ffffff')}, late = chill || 0;
        let open = 1, turn = 0, fall = 0, bl = 0; if (!s.green) { open = d > 200 ? 1 : smooth(s.out[0] + late, s.out[1] + late, d); turn = smooth(s.turn[0], s.turn[1], d); fall = d < s.out[0] - 10 ? 1 : smooth(s.fall[0], s.fall[1], d); if (d < 200) { turn = 0; fall = 0; } }
        if (s.blossom) bl = smooth(s.blossom[0] + late, s.blossom[1] + late, d) * (1 - smooth(s.blossom[1] + late, s.blossom[2] + late, d)) * (k === 'almond' || k === 'pear' || k === 'hawthorn' ? 0.9 : k === 'broom' ? 0.7 : k === 'lavender' ? 0.95 : 0.3);
        const fresh = s.green ? 0.12 : (1 - smooth(s.out[1], s.out[1] + 50, d)) * open, dust = smooth(170, 235, d) * (1 - turn), L = [0, 1, 2].map(i => c.l[i] * (1 + [0.12, 0.34, -0.1][i] * fresh) * (1 - [0, 0.12, 0.05][i] * dust) + [0.03, 0.008, 0][i] * dust), D = [0, 1, 2].map(i => c.d[i] * (1 + [0.5, 0.8, 0.1][i] * fresh));
        return [...L, s.green ? 1 : 0, ...D, open, ...c.al, turn, ...c.ad, fall, ...c.t, bl, ...c.p, s.green ? 0.12 : 0.42];
    };

    /* How it will do in a given spot, each 0 to 1. The same sum runs the seasons and colours the wash when you're choosing where to plant. */
    VALE.suits = (s, soil, damp, sun, windy, shade) => {
        const deep = clamp(soil / s.soil, 0, 1.15), wet = clamp(1 - (s.need - damp) * 2.6, 0, 1), soggy = s.key === 'willow' || s.key === 'birch' ? 0 : clamp((damp - 0.8) * 3, 0, 0.6), blown = clamp((windy - s.wind * 0.82) * 1.4, 0, 0.75), dark = clamp((shade - s.shade) * 1.5, 0, 0.95), glare = s.key === 'beech' ? clamp((0.35 - shade) * 0.8, 0, 0.3) : 0;
        return {deep: Math.pow(deep, 0.8), wet, soggy, blown, dark, all: clamp(Math.pow(deep, 0.8) * wet * (1 - soggy) * (1 - blown) * (1 - dark) * (1 - glare), 0, 1.1)};
    };
})();
