/* poster.js — the logo, the home screen picture, and the backdrop behind the table. */

const Poster = (() => {
  const K = Kit, { INK, form, blob, curve, oval, box, line, fill, at, text } = K;

  /* The J is a hook. */
  function logo() {
    K.begin('logo');
    const word = (str, x, y, size, o) => text(str, x, y, size, { align: -1, gap: 2.5, ...o });
    const layers = (str, x, y, size, col) => word(str, x, y, size, { col: INK, w: size * 0.27 + 30 }) + word(str, x, y, size, { col: '#fff6df', w: size * 0.27 + 17 }) + word(str, x, y, size, { col: INK, w: size * 0.27 + 9 }) + word(str, x, y, size, { col, w: size * 0.27 });
    const top = layers('REEL', 196, 78, 92, '#ffc93d'), low = layers('ERKS', 186, 218, 116, '#ff6b1a');
    const hook = 'M126 92V240C126 266 112 278 92 278S58 264 58 242V230';
    const barb = 'M58 226L42 250H74Z';
    const j = (w, c) => line(hook, w, c) + `<path d="${barb}" fill="${c}" stroke="${c}" stroke-width="${w - 26}" stroke-linejoin="round"/>`;
    return K.svg(`<g transform="rotate(-4 310 160)">${line('M126 76C124 30 70 30 62 -40', 7)}${line('M126 76C124 30 70 30 62 -40', 3, '#fff6df')}${top}${low}`
      + line(hook, 61, INK) + `<path d="${barb}" fill="${INK}" stroke="${INK}" stroke-width="36" stroke-linejoin="round"/>` + line(hook, 48, '#fff6df') + `<path d="${barb}" fill="#fff6df" stroke="#fff6df" stroke-width="23" stroke-linejoin="round"/>`
      + line(hook, 40, INK) + `<path d="${barb}" fill="${INK}" stroke="${INK}" stroke-width="15" stroke-linejoin="round"/>` + line(hook, 31, '#ff6b1a') + `<path d="${barb}" fill="#ff6b1a" stroke="#ff6b1a" stroke-width="6" stroke-linejoin="round"/>`
      + `<circle cx="126" cy="76" r="18" fill="none" stroke="${INK}" stroke-width="24"/><circle cx="126" cy="76" r="18" fill="none" stroke="#ff6b1a" stroke-width="13"/></g>`, 620, 326);
  }

  const wide = (y, col, o = {}) => { let d = `M-20 ${y}`; for (let i = 0; i < 16; i++) d += `q20 ${-(o.a || 9)} 40 0t40 0`; return fill(d + 'V760H-20Z', col) + (o.line === 0 ? '' : line(d, o.sw || 5, INK)); };

  /* 1200 x 720. Everybody on the jetty, everything under it. */
  function scene() {
    K.begin('poster');
    const sky = K.gradient([[0, '#ffc93d'], [0.62, '#ff9e5e'], [1, '#ff8f6e']]), deep = K.gradient([[0, '#2fa3b5'], [0.45, '#17697f'], [1, '#0a3a4a']]);
    const cast = ['wormy', 'nan', 'trev', 'shazza', 'bazza', 'kev', 'pam', 'dave'], moods = ['idle', 'angry', 'idle', 'happy', 'idle', 'happy', 'idle', 'happy'];
    const below = ['crabs', 'tuna', 'catfish', 'tiddler', 'boot', 'lobster', 'kraken', 'snapper'], depth = [606, 520, 640, 466, 462, 462, 560, 505], size = [0.62, 0.96, 0.64, 0.7, 0.46, 0.66, 1.02, 0.74];
    let s = sky.def + deep.def + `<rect width="1200" height="720" fill="${sky.ref}"/>` + K.glow(890, 250, 330, '#fff3b0', 0.8) + form(oval(890, 250, 66), '#fff0a8', { sh: '#ffd23e', sw: 5 });
    s += fill(blob([[-40, 330], [80, 262], [210, 320], [330, 250], [470, 318], [620, 268], [760, 326], [930, 274], [1080, 318], [1240, 260], [1240, 460], [-40, 460]]), '#d86f5c') + fill(blob([[-40, 360], [120, 312], [300, 356], [480, 306], [700, 358], [900, 316], [1100, 356], [1240, 318], [1240, 470], [-40, 470]]), '#a94d5a');
    s += [[150, 120, 1.7], [520, 70, 1.1], [1060, 110, 1.5]].map(([x, y, k]) => K.puff(x, y, k, '#fff3dc', { sw: 3.2 })).join('');
    s += wide(396, deep.ref, { a: 10 }) + `<path d="M120 400L40 720H190L230 400ZM470 400L450 720H620L570 400ZM830 400L890 720H1010L930 400Z" fill="#fff" opacity=".06"/>`;
    s += fill(blob([[-40, 690], [160, 664], [380, 694], [600, 668], [840, 696], [1040, 668], [1240, 690], [1240, 760], [-40, 760]]), '#0a2f3c');
    s += [[60, 700, 120], [330, 704, 90], [760, 706, 110], [1150, 700, 140]].map(([x, y, h], i) => K.weed(x, y, h, i % 2 ? '#1f7a63' : '#2a8f7a', 10)).join('') + K.bubbles([[250, 610, 9], [268, 580, 6], [700, 480, 8], [716, 452, 5], [1010, 640, 10], [1030, 606, 6], [440, 660, 7]]);
    s += [40, 240, 440, 640, 840, 1040, 1180].map(x => form(box(x, 380, 26, 150, 4), '#6d5040', { sw: 5 })).join('');
    /* lines and fish */
    cast.forEach((id, i) => {
      const x = 84 + i * 148;
      const y = depth[i], k = size[i], [ax, ay] = FishArt.F[below[i]].mouth;
      s += K.string(`M${x - 62} 236V${y}`, '#fff6df', 2) + `<g transform="translate(${x - 62} ${y}) rotate(${below[i] === 'kraken' || below[i] === 'lobster' ? 0 : 18}) scale(${k}) translate(${-ax} ${-ay})">${FishArt.F[below[i]].draw()}</g>`;
    });
    /* the jetty */
    s += form(box(-20, 366, 1240, 34, 3), '#c48b55', { sw: 5, in: line(Array.from({ length: 21 }, (_, i) => `M${i * 60 + 20} 360V410`).join(''), 3.4, '#8a5a30') });
    cast.forEach((id, i) => {
      const x = 84 + i * 148;
      s += `<clipPath id="pc${i}"><rect x="${x - 100}" y="0" width="200" height="368"/></clipPath><g clip-path="url(#pc${i})">${at(x + 8, 290, JerkArt.bust(id, moods[i]), 1.02)}</g>`;
      s += K.rod(x + 26, 372, x - 62, 230, { bend: -16, bx: -8, col: ['#ff8fc0', '#e0453b', '#dcc861', '#ffd23e', '#9a6a3a', '#c3ced9', '#6fb54a', '#2b2b3a'][i], grip: '#3b2a20', w: 5 });
    });
    return K.svg(s, 1200, 720, 'preserveAspectRatio="xMidYMid slice"');
  }

  /* The strip of sky behind the jetty during play. */
  function backdrop() {
    K.begin('backdrop');
    const sky = K.gradient([[0, '#ffc93d'], [1, '#ff9e5e']]);
    return K.svg(sky.def + `<rect width="1200" height="260" fill="${sky.ref}"/>` + K.glow(930, 150, 240, '#fff3b0', 0.8) + form(oval(930, 150, 44), '#fff0a8', { sh: '#ffd23e', sw: 4 })
      + [[140, 66, 1.1], [540, 50, 0.8], [1090, 60, 1]].map(([x, y, k]) => K.puff(x, y, k, '#fff3dc', { sw: 3 })).join('')
      + fill(blob([[-40, 210], [80, 150], [210, 200], [330, 142], [470, 200], [620, 152], [760, 206], [930, 160], [1080, 200], [1240, 146], [1240, 300], [-40, 300]]), '#e98363') + fill(blob([[-40, 232], [120, 194], [300, 230], [480, 186], [700, 232], [900, 194], [1100, 230], [1240, 198], [1240, 300], [-40, 300]]), '#cf6455'), 1200, 260, 'preserveAspectRatio="xMidYMax slice"');
  }
  const wave = () => K.svg(`<path d="M0 9q10 -9 20 0t20 0V20H0Z" fill="#fff" opacity=".35"/><path d="M0 9q10 -9 20 0t20 0" fill="none" stroke="${INK}" stroke-width="3"/>`, 40, 20);
  return { logo, scene, backdrop, wave };
})();
