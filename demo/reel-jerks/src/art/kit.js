/* kit.js — the drawing kit every illustration is built from.
   Everything returns an SVG string. Shapes get flat colour, one shadow plane and a fat ink line,
   lit from the top left, so ninety-odd cards look like the same person drew them.             */

const Kit = (() => {
  const INK = '#1c1b2b';
  let prefix = 'k', serial = 0;
  const begin = id => { prefix = id; serial = 0; };
  const nextId = () => `${prefix}-${++serial}`;
  const r1 = n => Math.round(n * 10) / 10;

  /* ------------------------------------------------------------- colour */
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * t)); };
  const dark = (c, t = 0.3) => mix(c, '#2a1a4e', t);
  const lite = (c, t = 0.35) => mix(c, '#fff8e0', t);

  /* -------------------------------------------------------------- paths */
  /* Smooth closed shape through points. Third value 1 makes that point a sharp corner. */
  function smooth(pts, closed, k = 0.5) {
    const n = pts.length, at = i => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
    let d = `M${r1(pts[0][0])} ${r1(pts[0][1])}`;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2), s = k / 3 * 2;
      const c1 = p1[2] ? p1 : [p1[0] + (p2[0] - p0[0]) * s / 2, p1[1] + (p2[1] - p0[1]) * s / 2];
      const c2 = p2[2] ? p2 : [p2[0] - (p3[0] - p1[0]) * s / 2, p2[1] - (p3[1] - p1[1]) * s / 2];
      d += `C${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${r1(p2[0])} ${r1(p2[1])}`;
    }
    return d + (closed ? 'Z' : '');
  }
  const blob = (pts, k) => smooth(pts, true, k);
  const curve = (pts, k) => smooth(pts, false, k);
  const poly = pts => 'M' + pts.map(p => p.join(' ')).join('L') + 'Z';
  const oval = (x, y, rx, ry = rx) => `M${r1(x - rx)} ${r1(y)}A${rx} ${ry} 0 1 0 ${r1(x + rx)} ${r1(y)}A${rx} ${ry} 0 1 0 ${r1(x - rx)} ${r1(y)}Z`;
  const box = (x, y, w, h, r = 3) => { r = Math.min(r, w / 2, h / 2); return `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`; };

  /* -------------------------------------------------------------- paint */
  /* A shaded, inked shape. o: sw line width, sh shadow colour, dx/dy light offset, in: art clipped inside */
  function form(d, col, o = {}) {
    const id = nextId(), sw = o.sw === undefined ? 4 : o.sw;
    return `<g><clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${o.sh || dark(col)}"/>`
      + `<g clip-path="url(#${id})"><path d="${d}" fill="${col}" transform="translate(${o.dx === undefined ? -5 : o.dx} ${o.dy === undefined ? -6 : o.dy})"/>${o.in || ''}</g>`
      + (sw ? `<path d="${d}" fill="none" stroke="${o.ink || INK}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>` : '') + '</g>';
  }
  const fill = (d, col, op) => `<path d="${d}" fill="${col}"${op ? ` opacity="${op}"` : ''}/>`;
  const line = (d, w = 4, col = INK, extra = '') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  /* A tube with an ink outline: arms, worms, ropes, tentacles, rods. */
  const tube = (d, w, col, o = {}) => line(d, w + (o.sw || 7), INK) + line(d, w, o.sh || dark(col)) + `<g transform="translate(${-w * 0.1} ${-w * 0.12})">${line(d, w * 0.72, col)}</g>` + (o.dash ? line(d, w * 0.72, o.dash, `stroke-dasharray="${o.gap || '3 12'}"`) : '');
  const at = (x, y, art, s = 1, rot = 0, flip) => `<g transform="translate(${x} ${y})${rot ? ` rotate(${rot})` : ''}${s !== 1 || flip ? ` scale(${flip ? -s : s} ${s})` : ''}">${art}</g>`;
  const gloss = (d, w = 4, op = 0.75) => line(d, w, '#ffffff', `opacity="${op}"`);
  function gradient(stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) {
    const id = nextId();
    return { def: `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a !== undefined ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`, ref: `url(#${id})` };
  }
  function glow(x, y, r, col, op = 0.8) {
    const id = nextId();
    return `<radialGradient id="${id}"><stop offset="0" stop-color="${col}" stop-opacity="${op}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/>`;
  }

  /* --------------------------------------------------------- little props */
  /* look: where the pupil sits, -1..1. lid: 0 open to 1 shut. brow: tilt in degrees, negative is angry (left-facing). */
  function eye(x, y, r, o = {}) {
    const [lx, ly] = o.look || [-0.3, 0.1], p = o.p || 0.46, id = nextId();
    let s = `<clipPath id="${id}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath><circle cx="${x}" cy="${y}" r="${r}" fill="${o.white || '#ffffff'}"/><g clip-path="url(#${id})">`
      + `<circle cx="${r1(x + lx * r * 0.5)}" cy="${r1(y + ly * r * 0.5)}" r="${r1(r * p)}" fill="${INK}"/><circle cx="${r1(x + lx * r * 0.5 - r * 0.16)}" cy="${r1(y + ly * r * 0.5 - r * 0.18)}" r="${r1(r * 0.14)}" fill="#fff"/>`;
    if (o.lid) s += `<rect x="${x - r - 2}" y="${y - r - 2}" width="${2 * r + 4}" height="${r1(2 * r * o.lid + 2)}" fill="${o.lidCol || '#c98'}" transform="rotate(${o.tilt || 0} ${x} ${y})"/><path d="M${x - r - 2} ${r1(y - r + 2 * r * o.lid)}H${x + r + 2}" stroke="${INK}" stroke-width="${Math.max(2, r * 0.2)}" transform="rotate(${o.tilt || 0} ${x} ${y})"/>`;
    if (o.low) s += `<rect x="${x - r - 2}" y="${r1(y + r - 2 * r * o.low)}" width="${2 * r + 4}" height="${2 * r}" fill="${o.lidCol || '#c98'}"/><path d="M${x - r - 2} ${r1(y + r - 2 * r * o.low)}H${x + r + 2}" stroke="${INK}" stroke-width="${Math.max(1.5, r * 0.14)}"/>`;
    s += `</g><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${INK}" stroke-width="${o.sw || 3.5}"/>`;
    if (o.brow !== undefined) s += line(`M${x - r * 1.1} ${y - r * (o.up || 1.35)}h${r * 2.2}`, o.bw || 5, o.browCol || INK, `transform="rotate(${o.brow} ${x} ${y - r * 1.3})"`);
    if (o.lash) s += [-1, -0.35, 0.35].map(t => line(`M${r1(x + t * r)} ${r1(y - r * Math.sqrt(1 - t * t * 0.8))}l${r1(t * r * 0.5 - 2)} ${r1(-r * 0.55)}`, 3)).join('');
    return s;
  }
  const bubble = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".28"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#fff" stroke-width="${Math.max(1.4, r * 0.2)}" opacity=".85"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.18}" fill="#fff"/>`;
  const bubbles = list => list.map(b => bubble(...b)).join('');
  function star(x, y, r, r2 = r * 0.45, n = 5, rot = -90) {
    return poly(Array.from({ length: n * 2 }, (_, i) => { const a = (rot + i * 180 / n) * Math.PI / 180, q = i % 2 ? r2 : r; return [r1(x + Math.cos(a) * q), r1(y + Math.sin(a) * q)]; }));
  }
  const pow = (x, y, r, col, o = {}) => form(star(x, y, r, r * (o.in || 0.68), o.n || 11, o.rot || 8), col, { sw: o.sw || 4, dx: -3, dy: -4 });
  const puff = (x, y, s, col = '#ffffff', o = {}) => at(x, y, form(blob([[-30, 10], [-34, -6], [-18, -14], [-8, -28], [12, -26], [20, -14], [34, -10], [34, 8], [18, 16], [0, 13], [-16, 17]]), col, { sw: o.sw === undefined ? 4 : o.sw, dx: -3, dy: -6 }), s, o.rot || 0);
  const spark = (x, y, r, col = '#fff') => fill(star(x, y, r, r * 0.22, 4, 0), col);
  const drop = (x, y, r, col = '#8fd8ee', sw = 3) => form(`M${x} ${y - r * 1.7}C${x + r * 0.5} ${y - r * 0.7} ${x + r} ${y - r * 0.3} ${x + r} ${y + r * 0.2}A${r} ${r} 0 1 1 ${x - r} ${y + r * 0.2}C${x - r} ${y - r * 0.3} ${x - r * 0.5} ${y - r * 0.7} ${x} ${y - r * 1.7}Z`, col, { sw, dx: -2, dy: -2 });
  const zap = (x, y, s, col = '#ffd23e') => at(x, y, form(poly([[4, -30], [-16, 4], [-2, 4], [-8, 32], [18, -8], [3, -8], [14, -30]]), col, { dx: -3, dy: -2 }), s);
  const stink = (x, y, h = 26, col = '#8aa63a', n = 3, gap = 14) => Array.from({ length: n }, (_, i) => line(curve([[x + i * gap, y], [x + i * gap + 6, y - h * 0.3], [x + i * gap - 4, y - h * 0.62], [x + i * gap + 3, y - h]]), 4, col)).join('');
  const housefly = (x, y, s = 1) => at(x, y, `<ellipse cx="-5" cy="-5" rx="6" ry="4" fill="#dff" stroke="${INK}" stroke-width="1.6" transform="rotate(30 -5 -5)"/><ellipse cx="5" cy="-5" rx="6" ry="4" fill="#dff" stroke="${INK}" stroke-width="1.6" transform="rotate(-30 5 -5)"/><ellipse cx="0" cy="0" rx="5" ry="4" fill="${INK}"/>`, s);
  const hook = (x, y, s = 1, rot = 0, col = '#c9d2dc') => at(x, y, line('M0 0V24A10 10 0 0 0 20 24V16', 8) + line('M0 0V24A10 10 0 0 0 20 24V16', 3.6, col) + `<circle r="4" cy="-3" fill="none" stroke="${INK}" stroke-width="3"/>` + fill('M20 9L26 20H16Z', INK), s, rot);
  const teeth = (x, y, w, n, h = 8, up) => Array.from({ length: n }, (_, i) => `<path d="M${r1(x + i * w / n)} ${y}l${r1(w / n / 2)} ${up ? -h : h}l${r1(w / n / 2)} ${up ? h : -h}Z" fill="#fff" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`).join('');
  /* a rod from the butt (x1,y1) to the tip (x2,y2), bending by `bend`, with a reel and rings */
  function rod(x1, y1, x2, y2, o = {}) {
    const mx = (x1 + x2) / 2 + (o.bx || 0), my = (y1 + y2) / 2 + (o.bend || 0), col = o.col || '#d98b3a', w = o.w || 5;
    const q = t => [(1 - t) ** 2 * x1 + 2 * t * (1 - t) * mx + t * t * x2, (1 - t) ** 2 * y1 + 2 * t * (1 - t) * my + t * t * y2];
    const d = `M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}`, g = q(0.2), re = q(0.27);
    let s = line(d, w + 6) + line(d, w, col);
    s += line(`M${x1} ${y1}L${r1(g[0])} ${r1(g[1])}`, w + 11) + line(`M${x1} ${y1}L${r1(g[0])} ${r1(g[1])}`, w + 4.5, o.grip || '#5a4636');
    if (o.reel !== 0) s += form(oval(r1(re[0]), r1(re[1] + 8), 9), o.reel || '#9fb0bd', { sw: 3.5, dx: -2, dy: -2 }) + `<circle cx="${r1(re[0])}" cy="${r1(re[1] + 8)}" r="2.6" fill="${INK}"/>`;
    for (const t of [0.5, 0.75, 0.97]) { const p = q(t); s += `<circle cx="${r1(p[0])}" cy="${r1(p[1] + 4)}" r="3" fill="none" stroke="${INK}" stroke-width="2.4"/>`; }
    return s;
  }
  const string = (d, col = '#ffffff', w = 1.8) => line(d, w + 2.4, INK, 'opacity=".55"') + line(d, w, col);
  /* A simple gripping fist, thumb on top. */
  const fist = (x, y, s = 1, rot = 0, skin = '#f2b48c') => at(x, y, form(blob([[-13, -11], [4, -14], [15, -8], [16, 8], [4, 14], [-12, 12], [-16, 0]]), skin, { sw: 3.5, dx: -2, dy: -3 }) + line('M3 -5h11M3 1.5h12M3 8h10', 2.6), s, rot);
  const pointing = (x, y, s = 1, rot = 0, skin = '#f2b48c') => at(x, y, form(blob([[-20, -14], [2, -16], [10, -11], [44, -13], [50, -7], [44, -1], [14, 0], [14, 12], [2, 17], [-20, 14]], 0.42), skin, { sw: 4, dx: -3, dy: -4 }) + line('M2 0h12M0 7h13', 3) + line('M-2 -16c8 3 12 8 12 16', 3), s, rot);

  /* -------------------------------------------------- hand-painted lettering */
  const oh = 'M3 0C1 0 0 1.8 0 4S1 8 3 8S6 6.2 6 4S5 0 3 0Z';
  const GLYPHS = {
    A: ['M0 8L3 0L6 8M1.1 5.4H4.9', 6], B: ['M0 8V0H3A1.9 1.9 0 0 1 3 3.8H0M3 3.8H3.4A2.1 2.1 0 0 1 3.4 8H0', 5.4], C: ['M5.4 1.3C4.6 .3 3.9 0 3 0C1 0 0 1.8 0 4S1 8 3 8C3.9 8 4.7 7.7 5.5 6.6', 5.5],
    D: ['M.5 0V8M-.5 0H2.3C4.7 0 5.7 1.7 5.7 4S4.7 8 2.3 8H-.5', 5.7], E: ['M4.6 0H0V8H4.7M0 3.9H3.8', 4.7], F: ['M4.6 0H0V8M0 4H3.8', 4.6], G: ['M5.5 1.4C4.8 .4 4 0 3 0C1 0 0 1.8 0 4S1 8 3 8C5 8 5.7 6.6 5.7 4.4H3.4', 5.7],
    H: ['M0 0V8M5.2 0V8M0 4H5.2', 5.2], I: ['M.4 0V8', 0.8], J: ['M3.8 0V5.7C3.8 7.3 3 8 1.9 8S0 7.3 0 6.2', 3.8], K: ['M0 0V8M4.8 0L0 4.8M1.7 3.2L5.1 8', 5.1], L: ['M0 0V8H4.3', 4.3],
    M: ['M0 8V0L3.2 5L6.4 0V8', 6.4], N: ['M0 8V0L5.2 8V0', 5.2], O: [oh, 6], P: ['M0 8V0H2.9A2.2 2.2 0 0 1 2.9 4.5H0', 5], Q: [oh + 'M3.6 5.4L6 8.4', 6], R: ['M0 8V0H2.9A2.2 2.2 0 0 1 2.9 4.4H0M2.5 4.4L5.1 8', 5.1],
    S: ['M4.8 1.3C4.3 .4 3.5 0 2.6 0C1.2 0 .3 .8 .3 2C.3 4.8 5 3.2 5 6C5 7.2 4 8 2.6 8C1.4 8 .5 7.6 0 6.6', 5], T: ['M0 0H5.4M2.7 0V8', 5.4], U: ['M0 0V5C0 7 1 8 2.6 8S5.2 7 5.2 5V0', 5.2],
    V: ['M0 0L2.8 8L5.6 0', 5.6], W: ['M0 0L1.8 8L3.9 2.2L6 8L7.8 0', 7.8], X: ['M0 0L5.2 8M5.2 0L0 8', 5.2], Y: ['M0 0L2.7 4.2L5.4 0M2.7 4.2V8', 5.4], Z: ['M0 0H5L0 8H5.2', 5.2],
    0: [oh, 6], 1: ['M0 1.7L1.9 0V8', 1.9], 2: ['M.2 1.9C.4 .7 1.3 0 2.5 0C3.8 0 4.7 .9 4.7 2.1C4.7 4 1.6 5.3 0 8H5', 5], 3: ['M.2 0H4.6L2.2 3.1C3.8 3.1 4.9 4 4.9 5.5C4.9 7 3.8 8 2.3 8C1.2 8 .4 7.6 0 6.8', 4.9],
    4: ['M3.7 8V0L0 5.6H5', 5], 5: ['M4.6 0H.8L.4 3.5C1 3.1 1.6 2.9 2.4 2.9C3.9 2.9 4.9 3.9 4.9 5.4S3.8 8 2.3 8C1.3 8 .5 7.6 0 6.9', 4.9], 6: ['M4 .2C1.6 .9 0 2.9 0 5.3C0 7 1 8 2.5 8S5 6.9 5 5.4S4 2.9 2.6 2.9C1.4 2.9 .4 3.7 .1 4.8', 5],
    7: ['M0 0H4.8L1.6 8', 4.8], 8: ['M2.5 3.7C1.3 3.7 .5 3 .5 1.9S1.3 0 2.5 0S4.5 .8 4.5 1.9S3.7 3.7 2.5 3.7C1 3.7 0 4.6 0 5.9S1 8 2.5 8S5 7.2 5 5.9S4 3.7 2.5 3.7Z', 5], 9: ['M4.9 3.2C4.6 4.3 3.7 5.1 2.4 5.1C1 5.1 0 4.1 0 2.6S1 0 2.5 0S5 1 5 2.7C5 5.1 3.4 7.1 1 7.8', 5],
    '!': ['M.4 0V5M.4 7.7V8', 0.8], '?': ['M0 2C0 .8 .9 0 2.2 0S4.4 .8 4.4 2C4.4 3.8 2.3 3.6 2.3 5.4M2.3 7.7V8', 4.4], '$': ['M4.8 1.6C4.3 .9 3.5 .6 2.6 .6C1.2 .6 .3 1.2 .3 2.2C.3 4.8 5 3.4 5 5.9C5 6.9 4 7.5 2.6 7.5C1.4 7.5 .5 7.1 0 6.3M2.6 -.8V8.8', 5],
    '.': ['M.3 7.7V8', 0.6], ',': ['M.6 7.4L0 9', 0.8], '-': ['M0 4.4H3', 3], '+': ['M0 4.2H4M2 2.2V6.2', 4], "'": ['M.3 0V1.8', 0.6], '%': ['M5 0L0 8M1 .8V1.2M4 6.8V7.2', 5], ':': ['M.3 2.4V2.8M.3 7.2V7.6', 0.6], ' ': ['', 2.4],
    '(': ['M1.8 -.6C.2 1.6 .2 6.4 1.8 8.6', 1.8], ')': ['M0 -.6C1.6 1.6 1.6 6.4 0 8.6', 1.8], '&': ['M5.4 8L1.2 2.6C.2 1.2 1 0 2.3 0S4.2 1.2 3.4 2.4C2.6 3.6 .2 4 .2 6C.2 7.2 1.1 8 2.4 8C4 8 5 6.6 5.2 4.8', 5.4], '/': ['M0 8L3.4 0', 3.4],
  };
  const tidy = str => str.toUpperCase().replace(/[\u2018\u2019]/g, "'").replace(/\u2212/g, '-');
  const textWidth = (str, size, gap = 2.15) => [...tidy(str)].reduce((s, c) => s + (GLYPHS[c] ? GLYPHS[c][1] : 3) + gap, -gap) * size / 8;
  /* size is cap height. o: col, w stroke, rot, align -1 left 0 centre 1 right, edge: outline colour */
  function text(str, x, y, size, o = {}) {
    const k = size / 8, w = (o.w || size * 0.2) / k, gap = o.gap || 2.15, total = textWidth(str, size, gap) / k;
    let cx = o.align === -1 ? 0 : o.align === 1 ? -total : -total / 2, d = '';
    const parts = [...tidy(str)].map(c => { const g = GLYPHS[c] || GLYPHS['-']; const s = g[0] ? `<path d="${g[0]}" transform="translate(${r1(cx)} -4)"/>` : ''; cx += g[1] + gap; return s; }).join('');
    d = parts;
    const layer = (col, ww) => `<g fill="none" stroke="${col}" stroke-width="${r1(ww)}" stroke-linecap="round" stroke-linejoin="round">${d}</g>`;
    return `<g transform="translate(${x} ${y})${o.rot ? ` rotate(${o.rot})` : ''} scale(${r1(k * 100) / 100})">${o.edge ? layer(o.edge, w + (o.ew || 2.6)) : ''}${layer(o.col || INK, w)}</g>`;
  }
  const sign = (x, y, w, h, str, size, o = {}) => at(x, y, form(box(-w / 2, -h / 2, w, h, o.r || 4), o.bg || '#ffe9b0', { sw: o.sw || 4, dx: -2, dy: -3 }) + str.split('|').map((l, i, a) => text(l, 0, (i - (a.length - 1) / 2) * size * 1.5, size, { col: o.col, w: o.w })).join(''), 1, o.rot || 0);
  const bubbleSay = (x, y, w, h, tail) => form(`M${x + 10} ${y}H${x + w - 10}Q${x + w} ${y} ${x + w} ${y + 10}V${y + h - 10}Q${x + w} ${y + h} ${x + w - 10} ${y + h}H${tail[0] + 9}L${tail[1]} ${tail[2]}L${tail[0] - 7} ${y + h}H${x + 10}Q${x} ${y + h} ${x} ${y + h - 10}V${y + 10}Q${x} ${y} ${x + 10} ${y}Z`, '#fffdf4', { dx: -2, dy: -3, sh: '#e6dcc0' });

  /* -------------------------------------------------------- backgrounds (240 x 170) */
  const W = 240, H = 170;
  const flat = (a, b) => { const g = gradient([[0, a], [1, b]]); return `${g.def}<rect width="${W}" height="${H}" fill="${g.ref}"/>`; };
  function rays(cx, cy, col, n = 14, op = 1, rot = 0) {
    let d = '';
    for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI + rot, b = a + Math.PI / n; d += `M${cx} ${cy}L${r1(cx + 320 * Math.cos(a))} ${r1(cy + 320 * Math.sin(a))}L${r1(cx + 320 * Math.cos(b))} ${r1(cy + 320 * Math.sin(b))}Z`; }
    return fill(d, col, op);
  }
  function dots(col, op = 0.25, size = 9, r = 1.9) {
    const id = nextId();
    return `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="${col}"/></pattern><rect width="${W}" height="${H}" fill="url(#${id})" opacity="${op}"/>`;
  }
  const burst = (a, b, cx = 120, cy = 90, n = 14) => `<rect width="${W}" height="${H}" fill="${a}"/>` + rays(cx, cy, b, n);
  /* underwater */
  const sea = (o = {}) => flat(o.top || '#3fb6cf', o.low || '#14568a')
    + (o.beams === 0 ? '' : fill('M20 0L-20 170H40L62 0ZM100 0L88 170H150L138 0ZM190 0L214 170H262L222 0Z', '#ffffff', 0.09))
    + (o.floor === 0 ? '' : fill(blob([[-10, 152], [40, 142], [90, 152], [140, 145], [200, 153], [250, 144], [250, 180], [-10, 180]]), o.floorCol || '#e2b96a') + line(curve([[-10, 152], [40, 142], [90, 152], [140, 145], [200, 153], [250, 144]]), 3.5));
  const deep = () => flat('#1b3f6e', '#0b1230') + fill(blob([[-10, 150], [30, 138], [70, 154], [120, 146], [180, 156], [250, 140], [250, 180], [-10, 180]]), '#191a3c');
  const weed = (x, y, h, col = '#2f7d4a', lean = 6) => tube(curve([[x, y], [x + lean, y - h * 0.3], [x - lean, y - h * 0.62], [x + lean * 0.6, y - h]]), 6, col, { sw: 5 });
  const river = (o = {}) => flat(o.top || '#93c86f', o.low || '#2c6b4c')
    + fill('M30 0L4 170H54L70 0ZM150 0L150 170H206L186 0Z', '#ffffff', 0.1)
    + (o.floor === 0 ? '' : fill(blob([[-10, 150], [50, 142], [110, 152], [170, 143], [250, 150], [250, 180], [-10, 180]]), '#8a6a45') + line(curve([[-10, 150], [50, 142], [110, 152], [170, 143], [250, 150]]), 3.5)
      + [[34, 155, 9, 6], [92, 160, 12, 7], [176, 156, 10, 6], [212, 160, 7, 5]].map(([x, y, a, b]) => form(oval(x, y, a, b), '#b9ab93', { sw: 3, dx: -2, dy: -3 })).join(''));
  /* above water: sky, then a wavy waterline at y */
  const waves = (y, col, o = {}) => { const n = o.n || 6, a = o.a || 7, w = 260 / n; let d = `M-10 ${y}`; for (let i = 0; i < n; i++) d += `q${r1(w / 4)} ${-a} ${r1(w / 2)} 0t${r1(w / 2)} 0`; return fill(d + 'V180H-10Z', col) + line(d, o.sw || 4, o.line || INK) + (o.foam === 0 ? '' : line(`M14 ${y + 16}h22M150 ${y + 14}h30M70 ${y + 30}h18M196 ${y + 34}h24M100 ${y + 48}h26`, 3.5, '#ffffff', 'opacity=".55"')); };
  const sky = (a = '#ffd66b', b = '#ff9e5e') => flat(a, b);
  const sun = (x, y, r, col = '#fff0a8') => glow(x, y, r * 2.4, col, 0.7) + form(oval(x, y, r), col, { sw: 4, sh: '#ffc94d' });
  const hills = (y, col, seed = 0) => fill(blob([[-20, y + 14], [20 + seed, y - 14], [70, y + 2], [120 - seed, y - 18], [170, y], [215 + seed, y - 12], [262, y + 8], [262, 190], [-20, 190]]), col);
  const planks = (y, col = '#b9814d', h = 200) => `<rect x="-5" y="${y}" width="250" height="${h}" fill="${col}"/>` + line(`M-5 ${y}H245`, 4.5) + line(`M36 ${y}V180M88 ${y}V180M140 ${y}V180M194 ${y}V180`, 3) + line(`M10 ${y + 9}h12M54 ${y + 12}h20M104 ${y + 8}h14M160 ${y + 12}h20M206 ${y + 8}h16`, 2.4, dark(col, 0.35));
  const room = (wall, floor, y = 118) => `<rect width="240" height="170" fill="${wall}"/>` + `<rect y="${y}" width="240" height="60" fill="${floor}"/>` + line(`M-5 ${y}H245`, 4);

  const svg = (content, w = W, h = H, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" ${extra}>${content}</svg>`;

  /* Lettering on its own, sized to fit: a tight SVG for titles, logos and big numbers. */
  function lettering(str, o = {}) {
    const size = 40, w = o.w || size * 0.22, ew = o.ew === undefined ? 2.6 : o.ew, pad = (w + (o.edge ? ew * size / 8 : 0)) / 2 + 1.5, tw = textWidth(str, size);
    const W2 = r1(tw + pad * 2), H2 = r1(size + pad * 2 + (/[(),$Q]/.test(str) ? 4 : 0));
    return `<svg class="${o.cls || 'ltr'}" viewBox="0 0 ${W2} ${H2}" style="aspect-ratio:${W2}/${H2}" aria-hidden="true" focusable="false">${text(str, W2 / 2, pad + size / 2, size, { col: o.col || '#fff6df', edge: o.edge, w, ew })}</svg>`;
  }

  return { INK, lettering, begin, mix, dark, lite, blob, curve, poly, oval, box, form, fill, line, tube, at, gloss, gradient, glow,
    eye, bubble, bubbles, star, pow, puff, spark, drop, zap, stink, housefly, hook, teeth, rod, string, fist, pointing,
    text, textWidth, sign, bubbleSay, flat, rays, dots, burst, sea, deep, weed, river, waves, sky, sun, hills, planks, room, svg, r1 };
})();
