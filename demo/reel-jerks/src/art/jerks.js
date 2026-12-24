/* jerks.js — the eight players. Heads are drawn around 0,0 (about 84 wide), shoulders below.
   mood: 'idle' | 'happy' | 'sad' | 'angry' | 'out' (missing a turn) | 'asleep'               */

const JerkArt = (() => {
  const K = Kit, { INK, form, blob, curve, poly, oval, box, line, fill, tube, at, eye, dark, lite, text } = K;

  /* ------------------------------------------------------ faces by mood */
  const LOOK = { idle: [0.15, 0.1], happy: [0, -0.2], sad: [0, 0.6], angry: [0.1, 0.2], out: [0, 0.3] };
  function eyes(mood, o) {
    const { l, r, s = 9, lid = '#c98', white, lash } = o;
    const look = o.look || LOOK[mood];
    if (mood === 'out') return [l, r].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${s}" fill="#fff" stroke="${INK}" stroke-width="3.5"/>` + line(`M${x - s * 0.5} ${y - s * 0.5}l${s} ${s}M${x + s * 0.5} ${y - s * 0.5}l${-s} ${s}`, 3.2)).join('');
    if (mood === 'asleep') return [l, r].map(([x, y]) => line(`M${x - s} ${y}q${s} ${s * 0.9} ${s * 2} 0`, 3.8)).join('');
    const base = { look, lidCol: lid, white, lash };
    const m = { idle: { lid: o.idleLid }, happy: { low: 0.22 }, sad: { lid: 0.3 }, angry: { lid: 0.3 } }[mood];
    const tilt = mood === 'sad' ? -16 : mood === 'angry' ? 16 : 0;
    return eye(l[0], l[1], s, { ...base, ...m, tilt }) + eye(r[0], r[1], s, { ...base, ...m, tilt: -tilt });
  }
  function brows(mood, l, r, col, w = 5, len = 18) {
    const up = { idle: 0, happy: -4, sad: 0, angry: 3, out: -2 }[mood] || 0, t = { idle: 0, happy: -6, sad: -16, angry: 18, out: -10 }[mood] || 0;
    return [[l, 1], [r, -1]].map(([[x, y], s]) => line(`M${-len / 2} 0q${len / 2} ${-3} ${len} 0`, w, col, `transform="translate(${x} ${y + up}) rotate(${t * s})"`)).join('');
  }
  const nose = (x, y, s, col) => form(blob([[-10, 4], [-6, -7], [4, -9], [11, -1], [9, 9], [-2, 11]].map(([a, b]) => [x + a * s, y + b * s])), col, { sw: 3.5, dx: -2, dy: -3, sh: dark(col, 0.24) }) + K.gloss(`M${x - 4 * s} ${y - 3 * s}q${2 * s} ${-3 * s} ${5 * s} ${-2 * s}`, 2.6, 0.6);
  function mouth(mood, x, y, w, o = {}) {
    const gap = o.gap ? fill(box(x + o.gap, y + 1, w * 0.16, w * 0.2, 0.5), INK) : '';
    const gold = o.gold ? fill(box(x + o.gold, y + 1, w * 0.16, w * 0.2, 0.5), '#ffd23e') : '';
    if (mood === 'happy') return form(`M${x - w / 2} ${y}Q${x} ${y + 3} ${x + w / 2} ${y}Q${x + w * 0.42} ${y + w * 0.62} ${x} ${y + w * 0.6}Q${x - w * 0.42} ${y + w * 0.62} ${x - w / 2} ${y}Z`, '#5a1326', { sw: 3.5, dx: 0, dy: 0, in: fill(box(x - w / 2, y - 3, w, w * 0.24, 1), '#ffffff') + gap + gold + fill(oval(x + 2, y + w * 0.62, w * 0.24, w * 0.18), '#f27a86') });
    if (mood === 'sad') return line(`M${x - w * 0.36} ${y + w * 0.3}Q${x} ${y - 2} ${x + w * 0.36} ${y + w * 0.3}`, 4);
    if (mood === 'angry') return form(box(x - w * 0.4, y, w * 0.8, w * 0.36, 4), '#ffffff', { sw: 3.5, dx: 0, dy: 0, in: line(`M${x - w * 0.4} ${y + w * 0.18}h${w}M${x - w * 0.2} ${y}v20M${x} ${y}v20M${x + w * 0.2} ${y}v20`, 2.2) });
    if (mood === 'out') return line(`M${x - w * 0.36} ${y + w * 0.16}q${w * 0.12} ${-w * 0.16} ${w * 0.24} 0t${w * 0.24} 0t${w * 0.24} 0`, 3.8);
    return o.idle || line(`M${x - w * 0.4} ${y + 2}Q${x} ${y + w * 0.34} ${x + w * 0.42} ${y - 2}`, 4);
  }
  const ears = (col, x = 36, y = 2) => form(oval(-x, y, 7, 10), col, { sw: 3.5, dx: -2, dy: -2 }) + form(oval(x, y, 7, 10), col, { sw: 3.5, dx: -2, dy: -2 });
  const stubble = (pts, col = '#5a4636') => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="${col}"/>`).join('');
  const shoulders = (col, o = {}) => form(blob([[-52, 104], [-54, 74], [-40, 54], [-16, 44], [16, 44], [40, 54], [54, 74], [52, 104]], 0.45), col, { in: o.in });
  const neck = col => form(box(-14, 26, 28, 28, 6), col, { sw: 3.5, dy: 4, sh: dark(col, 0.3) });

  /* -------------------------------------------------------------- the cast */
  const C = {};
  C.bazza = m => { const skin = '#eda47e', hair = '#b8772d'; return {
    back: form(blob([[-40, -20], [-46, 14], [-44, 44], [-30, 60], [-18, 44], [18, 44], [32, 60], [46, 44], [46, 12], [40, -20]]), hair, { in: line('M-36 10v40M-28 20v34M36 10v40M28 20v34', 2.6, dark(hair)) }),
    body: neck(skin) + shoulders(skin, { in: fill(blob([[-32, 110], [-34, 70], [-24, 48], [-16, 48], [-10, 70], [10, 70], [16, 48], [24, 48], [34, 70], [32, 110]], 0.4), '#28406e') + line('M-5 62q4 4 1 8M4 60q-3 5 1 9M-1 66q3 3 0 6', 2.2, hair) }),
    head: ears(skin) + form(blob([[-34, -10], [-26, -34], [0, -42], [26, -34], [34, -8], [32, 18], [16, 38], [-14, 38], [-32, 18]]), skin, { in: fill(oval(0, 6, 40, 8), '#e2795f', 0.55) })
      + form(blob([[-38, -8], [-40, -30], [-22, -48], [4, -52], [28, -46], [40, -28], [38, -8], [30, -20], [10, -28], [-12, -28], [-30, -20]]), hair, { in: line('M-20 -44q6 10 2 18M0 -48v20M20 -44q-6 10 -2 18', 2.6, dark(hair)) })
      + form(blob([[-34, -30], [0, -40], [34, -30], [32, -20], [14, -22], [4, -28], [-4, -28], [-14, -22], [-32, -20]], 0.35), '#24243a', { sw: 3 }) + K.gloss('M-24 -29l6 5M10 -31l6 5', 3, 0.7)
      + eyes(m, { l: [-14, -6], r: [14, -6], lid: '#d98a66', idleLid: 0.3 }) + nose(0, 6, 1.05, '#e8836a') + mouth(m, 0, 24, 26)
      + form(blob([[0, 14], [14, 14], [26, 20], [32, 34], [24, 32], [14, 24], [0, 22], [-14, 24], [-24, 32], [-32, 34], [-26, 20], [-14, 14]], 0.42), hair, { sw: 3.2 }) }; };

  C.shazza = m => { const skin = '#f2b088', hair = '#ffdf6e'; return {
    back: form(blob([[-30, -40], [-56, -22], [-52, 6], [-60, 30], [-44, 54], [-20, 58], [20, 58], [44, 54], [60, 30], [52, 6], [56, -22], [30, -40]]), hair, { sh: '#d99a2b', in: line('M-44 -10q-8 20 2 50M44 -10q8 20 -2 50M-34 20q-6 14 0 30M34 20q6 14 0 30', 2.8, '#d99a2b') }),
    body: neck(skin) + shoulders('#e8a13c', { in: [[-38, 70], [-24, 84], [-8, 72], [8, 88], [22, 72], [36, 84], [-40, 92], [44, 66], [-10, 96], [30, 98], [-22, 62]].map(([x, y]) => fill(oval(x, y, 6, 4.5), '#4a2b1c') + fill(oval(x, y, 3, 2), '#c97a22')).join('') + fill(blob([[-18, 40], [18, 40], [8, 66], [-8, 66]]), skin) }),
    head: form(blob([[-32, -12], [-24, -34], [0, -40], [24, -34], [32, -12], [28, 14], [12, 36], [-12, 36], [-28, 14]]), skin, { in: fill(oval(-22, 12, 9, 6), '#f27a86', 0.5) + fill(oval(22, 12, 9, 6), '#f27a86', 0.5) })
      + fill(oval(-13, -8, 13, 11), '#5ab8d6') + fill(oval(13, -8, 13, 11), '#5ab8d6') + eyes(m, { l: [-13, -6], r: [13, -6], lid: '#5ab8d6', idleLid: 0.34, lash: 1 })
      + nose(0, 6, 0.72, '#f0a07c') + (m === 'idle' ? form(blob([[-14, 22], [-5, 17], [0, 19], [5, 17], [15, 20], [6, 28], [-6, 28]]), '#e8304a', { sw: 3 }) + line('M-12 22q12 4 25 -1', 2.4) : mouth(m, 0, 18, 26))
      + form(blob([[-40, -10], [-46, -34], [-24, -58], [6, -62], [34, -52], [46, -32], [40, -10], [30, -26], [10, -34], [-14, -32], [-30, -22]]), hair, { sh: '#d99a2b', in: line('M-24 -50q4 10 -4 22M4 -56q-2 12 -2 22M28 -48q-4 10 0 22', 2.8, '#d99a2b') + fill(poly([[-8, -64], [12, -64], [4, -34], [-2, -34]]), '#7a4a24', 0.6) })
      + form(blob([[-40, -28], [-20, -42], [20, -42], [40, -28], [50, -14], [20, -24], [-20, -24], [-50, -14]], 0.4), '#ff4f9a', { sw: 3.5 })
      + [[-36, 22], [36, 22]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="none" stroke="${INK}" stroke-width="6"/><circle cx="${x}" cy="${y}" r="9" fill="none" stroke="#ffd23e" stroke-width="2.8"/>`).join('') }; };

  C.kev = m => { const skin = '#f0a98c', white = '#f4f1e6'; return {
    back: '',
    body: neck(skin) + shoulders('#24386b', { in: line('M0 50V110', 3) + fill(poly([[-18, 44], [18, 44], [0, 70]]), '#ffffff') }) + [[-9, 78], [9, 78], [-9, 94], [9, 94]].map(([x, y]) => form(oval(x, y, 4), '#ffd23e', { sw: 2.6, dx: -1, dy: -1 })).join('') + line('M-52 72l18 -8M34 64l18 8', 6, '#ffd23e'),
    head: ears(skin, 37, -2) + form(blob([[-35, -14], [-24, -36], [0, -40], [24, -36], [35, -14], [32, 16], [0, 34], [-32, 16]]), skin, { in: fill(oval(-22, 6, 10, 7), '#e8655a', 0.6) + fill(oval(22, 6, 10, 7), '#e8655a', 0.6) })
      + form(blob([[-38, -8], [-28, 8], [-12, 8], [0, 12], [12, 8], [28, 8], [38, -8], [44, 20], [34, 46], [14, 62], [0, 66], [-14, 62], [-34, 46], [-44, 20]]), white, { sh: '#c3c6d6', in: line('M-26 24q4 14 0 24M-10 34q2 14 -2 24M10 34q-2 14 2 24M26 24q-4 14 0 24', 2.8, '#aab0c4') })
      + (m === 'idle' ? line('M-9 24q9 5 18 0', 4) : mouth(m, 0, 22, 22)) + form(blob([[0, 14], [16, 12], [28, 20], [16, 26], [0, 20], [-16, 26], [-28, 20], [-16, 12]]), white, { sw: 3, sh: '#c3c6d6' })
      + eyes(m, { l: [-13, -8], r: [13, -8], s: 8, lid: '#dc8f74' }) + brows(m, [-14, -21], [14, -21], white, 7) + nose(0, 6, 1.2, '#e8604f')
      + form(blob([[-40, -28], [-44, -50], [-22, -66], [22, -66], [44, -50], [40, -28]]), '#ffffff', { sh: '#c3c6d6' }) + form(blob([[-40, -34], [0, -42], [40, -34], [38, -24], [0, -30], [-38, -24]], 0.4), '#24386b', { sw: 3.5 }) + form(blob([[-34, -26], [0, -34], [34, -26], [20, -18], [-20, -18]], 0.45), '#16203f', { sw: 3 })
      + line('M0 -60v14M-6 -56h12M-8 -50q8 8 16 0', 5) + line('M0 -60v14M-6 -56h12M-8 -50q8 8 16 0', 2.4, '#ffd23e') }; };

  C.nan = m => { const skin = '#f6c9b0', hair = '#b9a5d8'; return {
    back: form(oval(0, -10, 46, 42), hair),
    body: neck(skin) + shoulders('#7fb08a', { in: line('M0 50V110', 3) + line('M-46 80l14 4M-44 92l14 2M46 80l-14 4M44 92l-14 2', 3, '#5d8c68') }) + [-24, -14, -4, 6, 16, 25].map((x, i) => form(oval(x, 54 + 7 - Math.abs(i - 2.5) * 2.4, 5), '#fffaf0', { sw: 2.4, dx: -1, dy: -1 })).join(''),
    head: ears(skin, 32, 4) + form(blob([[-30, -8], [-22, -30], [0, -36], [22, -30], [30, -8], [28, 14], [12, 34], [-12, 34], [-28, 14]]), skin, { in: line('M-26 14q6 3 8 8M26 14q-6 3 -8 8M-10 -24q10 -4 20 0', 2.4, '#d99a86') })
      + [[-34, -26, 14], [-20, -42, 15], [0, -48, 16], [20, -42, 15], [34, -26, 14]].map(([x, y, r]) => form(oval(x, y, r), hair, { in: line(`M${x - 6} ${y + 3}q0 -8 7 -7q6 2 2 8`, 2.4, dark(hair)) })).join('')
      + [[-14, -52, -14], [14, -52, 14]].map(([x, y, r]) => at(x, y, form(box(-10, -6, 20, 12, 4), '#ff7fa8', { sw: 3 }) + line('M-4 -5v10M3 -5v10', 2), 1, r)).join('')
      + eyes(m, { l: [-14, -4], r: [14, -4], s: 11, lid: '#e2a890', idleLid: 0.22 }) + [-14, 14].map(x => `<circle cx="${x}" cy="-4" r="15" fill="#cfeaf5" opacity=".25"/><circle cx="${x}" cy="-4" r="15" fill="none" stroke="${INK}" stroke-width="7"/><circle cx="${x}" cy="-4" r="15" fill="none" stroke="#c0392b" stroke-width="3"/>`).join('') + line('M-2 -5q2 -3 4 0', 5)
      + brows(m, [-14, -24], [14, -24], '#8a76ad', 4, 14) + nose(0, 9, 0.66, '#f0ad97') + (m === 'idle' ? line('M-10 24q10 -5 20 1M-12 21l-3 -2M13 22l3 -2', 3.6) : mouth(m, 0, 20, 20, { gap: -2 })) }; };

  C.dave = m => { const skin = '#d9a273'; return {
    back: '',
    body: neck(skin) + shoulders('#6b4a2f', { in: fill(poly([[-16, 44], [16, 44], [6, 110], [-6, 110]]), '#e8e2d0') + line('M-16 46L-30 70L-14 78M16 46L30 70L14 78', 3.5) }) + line('M-12 54q12 18 24 0', 6) + line('M-12 54q12 18 24 0', 2.8, '#ffd23e'),
    head: ears(skin, 33, 0) + form(blob([[-30, -12], [-24, -34], [0, -40], [24, -34], [31, -12], [30, 12], [18, 38], [0, 42], [-16, 38], [-30, 12]]), skin, { in: fill(blob([[-32, 14], [-10, 12], [0, 18], [10, 12], [34, 14], [26, 46], [-26, 46]]), '#a87b58', 0.55) })
      + stubble([[-18, 28], [-12, 34], [-4, 36], [6, 35], [14, 31], [20, 24], [-22, 20], [22, 17], [0, 30], [-8, 29], [9, 28]])
      + eyes(m, { l: [-12, -8], r: [13, -8], s: 8.5, lid: '#b8825a', idleLid: 0.42, look: m === 'idle' ? [0.9, 0.1] : undefined }) + brows(m, [-13, -20], [13, -20], '#3b2a20', 6, 20) + line('M22 -26l5 9', 2.6, '#f0c9a0')
      + nose(2, 4, 1.05, '#cf8a63') + (m === 'idle' ? form('M-13 21Q2 27 17 18Q14 33 0 33Q-10 32 -13 21Z', '#5a1326', { sw: 3.2, dx: 0, dy: 0, in: fill(box(-14, 17, 32, 9, 1), '#fff4d6') + fill(box(-3, 17, 5, 9, 0), INK) + fill(box(5, 17, 5, 9, 0), '#ffd23e') }) : mouth(m, 1, 20, 30, { gap: -4, gold: 5 }))
      + form(blob([[-36, -18], [-38, -42], [-18, -60], [12, -62], [34, -46], [37, -18]]), '#5f7a42', { in: line('M-20 -58v36M-6 -62v40M8 -62v40M22 -56v34', 2.6, '#41562c') }) + form(box(-39, -28, 78, 15, 6), '#6f8d4e', { in: line('M-28 -28v16M-14 -28v16M0 -28v16M14 -28v16M28 -28v16', 2.6, '#41562c') }) }; };

  C.trev = m => { const skin = '#a96f47'; return {
    back: '',
    body: form(blob([[-60, 106], [-60, 66], [-46, 40], [-20, 28], [20, 28], [46, 40], [60, 66], [60, 106]], 0.45), '#e8553a', { in: [[-40, 62], [-14, 82], [20, 66], [42, 88], [-34, 96], [6, 100]].map(([x, y]) => [0, 72, 144, 216, 288].map(a => `<ellipse cx="${x}" cy="${y - 6}" rx="4" ry="6" fill="#ffe08a" transform="rotate(${a} ${x} ${y})"/>`).join('') + `<circle cx="${x}" cy="${y}" r="3" fill="#e8304a"/>`).join('') + fill(blob([[-22, 24], [22, 24], [10, 60], [-10, 60]]), skin) }),
    head: ears(skin, 43, 0) + form(blob([[-36, -20], [-22, -36], [0, -40], [22, -36], [36, -20], [44, 10], [42, 36], [20, 50], [-20, 50], [-42, 36], [-44, 10]]), skin, { in: fill(blob([[-46, 16], [-24, 14], [-14, 22], [14, 22], [24, 14], [46, 16], [40, 54], [-40, 54]]), '#3a2418') })
      + (m === 'idle' ? line('M-13 30q13 8 26 0', 4.5, '#f6d2b0') : mouth(m, 0, 26, 28)) + eyes(m, { l: [-14, -6], r: [14, -6], s: 7.5, lid: '#8a5633', idleLid: 0.2 }) + brows(m, [-15, -18], [15, -18], '#2b1a12', 7, 20) + nose(0, 8, 1.25, '#9c6038')
      + form(blob([[-24, -34], [-20, -54], [0, -60], [20, -54], [24, -34]]), '#e6d9a8', { in: fill('M-30 -44H30V-36H-30Z', '#4c7a3a') }) + form(blob([[-32, -34], [0, -42], [32, -34], [36, -26], [0, -32], [-36, -26]], 0.4), '#e6d9a8', { sw: 3.5 }) }; };

  C.wormy = m => { const skin = '#f7c9a2', hair = '#e8682c'; const worm = (x, y, s, r) => at(x, y, tube('M0 0q8 -10 0 -18q-6 -8 2 -16', 7, '#f291a0', { sw: 5 }) + eye(-1, -36, 3.6, { sw: 2, look: [0, 0] }) + eye(6, -36, 3.6, { sw: 2, look: [0, 0] }), s, r); return {
    back: form(blob([[-30, -30], [-42, -10], [-36, 16], [-26, 8], [26, 8], [36, 16], [42, -10], [30, -30]]), hair),
    body: form(box(-9, 26, 18, 30, 5), skin, { sw: 3.5, dy: 4 }) + form(blob([[-42, 106], [-44, 80], [-32, 62], [-12, 52], [12, 52], [32, 62], [44, 80], [42, 106]], 0.45), '#4fa3a0', { in: line('M-50 74H50M-50 88H50M-50 102H50', 7, '#f3e9c8') }) + worm(30, 66, 0.9, 14),
    head: ears(skin, 30, 0) + form(blob([[-27, -14], [-20, -34], [0, -38], [20, -34], [27, -14], [26, 10], [12, 38], [0, 42], [-12, 38], [-26, 10]]), skin)
      + [[-20, 6], [-15, 11], [-22, 13], [18, 6], [14, 12], [22, 12]].map(([x, y]) => fill(oval(x, y, 1.9), '#d9834a')).join('')
      + eyes(m, { l: [-11, -7], r: [12, -7], s: 10, lid: '#e2a878' }) + nose(1, 7, 0.8, '#f0a884') + mouth(m, 0, 20, 22, { idle: line('M-11 20q11 9 23 -2', 4) }) + (m === 'happy' || m === 'idle' ? form(box(-7, m === 'happy' ? 19 : 22, 7, 11, 1.5), '#ffffff', { sw: 2.8, dx: 0, dy: 0 }) + form(box(1, m === 'happy' ? 19 : 22, 7, 11, 1.5), '#ffffff', { sw: 2.8, dx: 0, dy: 0 }) : '')
      + form(blob([[-31, -20], [-30, -44], [-10, -56], [14, -54], [30, -40], [31, -20], [0, -26]]), '#3c6fb5', { in: line('M0 -56v32', 3) }) + form(blob([[22, -34], [52, -34], [60, -24], [46, -20], [24, -20]]), '#e0453b', { sw: 3.5 }) + worm(-14, -46, 0.75, -16) }; };

  C.pam = m => { const skin = '#8d5a3b', hair = '#2c2430'; return {
    back: form(oval(0, -56, 24, 20), hair) + form(blob([[-38, -30], [-46, -4], [-38, 20], [38, 20], [46, -4], [38, -30]]), hair),
    body: neck(skin) + shoulders('#f3f6f8', { sh: '#bcc7d6', in: fill(poly([[-15, 42], [15, 42], [8, 110], [-8, 110]]), '#1f9e96') + line('M-15 46L-28 72L-10 84M15 46L28 72L10 84', 3.2) }) + form(box(20, 76, 20, 26, 3), '#ffffff', { sw: 3, in: fill(box(20, 76, 20, 8, 0), '#e0453b') }) + line('M26 90h9M26 95h7', 2.2),
    head: ears(skin, 33, 0) + form(blob([[-31, -14], [-24, -34], [0, -40], [24, -34], [31, -14], [28, 14], [12, 36], [-12, 36], [-28, 14]]), skin)
      + form(blob([[-35, -14], [-38, -34], [-18, -50], [18, -50], [38, -34], [35, -14], [22, -28], [-22, -28]]), hair, { in: [[-26, -36], [-10, -42], [8, -42], [24, -36]].map(([x, y]) => line(`M${x} ${y}q5 -6 8 1`, 2.4, '#5d4c63')).join('') })
      + form(box(-28, -46, 56, 22, 9), '#ffd23e', { sw: 3.5 }) + form(box(-22, -42, 20, 14, 5), '#bfe9f2', { sw: 2.8 }) + form(box(2, -42, 20, 14, 5), '#bfe9f2', { sw: 2.8 }) + K.gloss('M-17 -38l5 5M7 -38l5 5', 2.6)
      + eyes(m, { l: [-13, -5], r: [13, -5], s: 9, lid: '#74462b', idleLid: 0.24, lash: 0 }) + (m === 'idle' ? line('M-22 -17q9 -3 17 1', 4.5, hair) + line('M5 -20q9 -7 18 -2', 4.5, hair) : brows(m, [-13, -18], [13, -18], hair, 4.5)) + nose(0, 7, 0.85, '#7c4b2f') + mouth(m, 0, 20, 24, { idle: line('M-8 24q10 4 19 -4', 4) }) }; };

  const bust = (id, mood = 'idle') => { const c = C[id](mood); return c.back + c.body + c.head; };
  const headOnly = (id, mood = 'idle') => { const c = C[id](mood); return c.back + c.head; };
  const HEIGHT = { bazza: 74, shazza: 78, kev: 82, nan: 74, dave: 78, trev: 74, wormy: 72, pam: 84 };

  /* Portrait: 140 x 140 with an optional flat background. */
  function portrait(id, mood = 'idle', bg = Cards.JERKS.find(j => j.id === id).colour) {
    K.begin(`j-${id}-${mood}`);
    const back = bg ? `<rect width="140" height="140" fill="${lite(bg, 0.45)}"/>` + `<g opacity=".5">${K.rays(70, 74, bg, 12)}</g>` : '';
    const extra = mood === 'out' ? '' : '';
    return K.svg(back + at(70, HEIGHT[id], bust(id, mood), 0.94) + extra, 140, 140);
  }
  return { ids: Object.keys(C), bust, headOnly, portrait, HEIGHT, parts: { eyes, brows, nose, mouth, ears, neck, shoulders, stubble } };
})();
