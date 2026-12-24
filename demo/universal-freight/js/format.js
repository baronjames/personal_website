/* Number, money and time formatting. */
(function (root) {
    'use strict';
    const UF = root.UF = root.UF || {};

    const NAMES = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion', 'sextillion',
        'septillion', 'octillion', 'nonillion', 'decillion', 'undecillion', 'duodecillion', 'tredecillion',
        'quattuordecillion', 'quindecillion', 'sexdecillion', 'septendecillion', 'octodecillion'];
    const SHORT = ['', 'k', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'UDc', 'DDc', 'TDc', 'QaDc', 'QiDc',
        'SxDc', 'SpDc', 'OcDc'];
    const SUP = {'-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹'};

    UF.notation = 'words';

    const commas = n => Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const sup = e => String(e).split('').map(c => SUP[c]).join('');

    function sci(n) {
        let e = Math.floor(Math.log10(n));
        let m = n / Math.pow(10, e);
        if (m >= 9.995) { m = 1; e++; }
        return m.toFixed(2) + '×10' + sup(e);
    }

    function scaled(n, names, sep) {
        let i = Math.min(NAMES.length - 1, Math.floor(Math.log10(n) / 3 + 1e-9));
        let v = n / Math.pow(1000, i);
        if (v >= 999.5 && i < NAMES.length - 1) { v /= 1000; i++; }
        const s = v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2);
        return s + sep + names[i];
    }

    /* Full form: 1,234 / 1.23 million */
    UF.num = function (n) {
        if (!isFinite(n)) return '∞';
        if (n < 0) return '-' + UF.num(-n);
        if (n < 1e6) return commas(n + 1e-9);
        return UF.notation === 'sci' ? sci(n) : scaled(n, NAMES, ' ');
    };

    /* Compact form for tight spaces: 12.3k */
    UF.short = function (n) {
        if (!isFinite(n)) return '∞';
        if (n < 0) return '-' + UF.short(-n);
        if (n < 10) return (Math.round(n * 10) / 10).toString();
        if (n < 10000) return commas(n);
        return UF.notation === 'sci' ? sci(n) : scaled(n, SHORT, '');
    };

    UF.money = function (n) {
        if (n < 0) return '-' + UF.money(-n);
        if (n < 1000) return '$' + n.toFixed(2);
        return '$' + UF.num(n);
    };

    UF.moneyShort = function (n) {
        if (n < 0) return '-' + UF.moneyShort(-n);
        if (n < 100) return '$' + (Number.isInteger(n) ? n : n.toFixed(2));
        return '$' + UF.short(n);
    };

    UF.pct = (n, d) => (n * 100).toFixed(d === undefined ? 0 : d) + '%';

    UF.time = function (s) {
        s = Math.max(0, Math.round(s));
        const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
        if (h) return h + 'h ' + m + 'm';
        if (m) return m + 'm ' + (r < 10 ? '0' : '') + r + 's';
        return r + 's';
    };

    UF.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
})(typeof globalThis !== 'undefined' ? globalThis : window);
