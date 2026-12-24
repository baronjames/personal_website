/* stage.js — movement. Cards flying between places, splashes, comic bursts and dice.
   Everything here is decoration: the game state is already final before any of it plays. */

const Stage = (() => {
  let hurry = false;
  const SPEEDS = { normal: 1, fast: 0.45, instant: 0 };
  let speed = Store.get('speed', 'normal');
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const factor = () => SPEEDS[speed] * (hurry ? 0.2 : 1);
  const wait = ms => new Promise(r => { const t = ms * factor(); if (t < 4) r(); else setTimeout(r, t); });
  const layer = () => document.querySelector('.fx');
  const rect = el => { if (!el) return null; const r = el.getBoundingClientRect(); return r.width ? r : null; };
  const zone = name => rect(document.querySelector(`[data-zone="${name}"]`));
  const centre = () => { const r = rect(document.querySelector('.scene')) || { left: 0, top: 0, width: innerWidth, height: innerHeight }; return { left: r.left + r.width / 2 - 85, top: r.top + r.height / 2 - 119, width: 170, height: 238 }; };

  const still = () => !layer() || factor() === 0 || reduced();
  function put(html, cls, r) {
    const el = document.createElement('div');
    el.className = cls; el.innerHTML = html;
    if (r) Object.assign(el.style, { left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px` });
    layer().append(el);
    return el;
  }
  /* Animations pause in a background tab, so never wait on one for longer than it should take. */
  const run = (el, frames, ms, o = {}) => {
    const duration = Math.max(1, ms * factor()), delay = (o.delay || 0) * factor();
    const done = el.animate(frames, { duration, fill: 'both', easing: 'cubic-bezier(.3,.7,.3,1)', delay, ...o.with }).finished.catch(() => {});
    return Promise.race([done, new Promise(r => setTimeout(r, duration + delay + 350))]);
  };

  /* Send a card (or a fish) from one rectangle to another. */
  async function fly(uid, from, to, o = {}) {
    if (still() || !from || !to) return;
    const fish = Cards.def(uid).type === 'fish' && !o.asCard;
    const W = fish ? 130 : 150, el = put(o.down ? CardUI.back(CardUI.deckOf(uid)) : fish ? `<img src="${CardUI.sprite(Cards.idOf(uid))}" alt="">` : CardUI.card(uid), fish ? 'fly fish' : 'fly', { left: 0, top: 0, width: 0, height: 0 });
    el.style.width = W + 'px';
    const c = r => [r.left + r.width / 2, r.top + r.height / 2], [x1, y1] = c(from), [x2, y2] = c(to);
    const s1 = Math.max(0.2, Math.min(1.5, from.width / W)), s2 = Math.max(0.2, Math.min(1.5, to.width / W)), lift = Math.min(90, Math.hypot(x2 - x1, y2 - y1) * 0.18);
    const t = (x, y, s, r) => `translate(${x}px,${y}px) translate(-50%,-50%) scale(${s}) rotate(${r}deg)`;
    await run(el, [{ transform: t(x1, y1, s1, 0) }, { transform: t((x1 + x2) / 2, (y1 + y2) / 2 - lift, (s1 + s2) / 2 * 1.08, fish ? -14 : 5), offset: 0.5 }, { transform: t(x2, y2, s2, 0) }], o.ms || 430, { delay: o.delay });
    el.remove();
  }
  /* Hold a card up in the middle so everyone can read it. */
  async function show(uid, o = {}) {
    if (still()) return;
    const c = centre(), el = put(CardUI.card(uid), 'fly show', c);
    el.style.width = '230px';
    if (o.dx) el.style.marginLeft = `${o.dx}px`;
    const p = 'translate(-50%,-50%)';
    await run(el, [{ transform: `${p} scale(.3) rotate(-12deg)`, opacity: 0 }, { transform: `${p} scale(1.06) rotate(${o.tilt || 2}deg)`, opacity: 1, offset: 0.7 }, { transform: `${p} scale(1) rotate(${o.tilt || 0}deg)`, opacity: 1 }], 260);
    await wait(o.hold || 700);
    const r = el.getBoundingClientRect();
    el.remove();
    return r;
  }
  /* A comic-book word over something. */
  async function bang(word, r, o = {}) {
    if (still() || !r) return;
    const col = { bad: '#ff5a3c', good: '#8fd14f', wow: '#ffc93d' }[o.tone || 'wow'];
    const w = Kit.textWidth(word, 26) + 60, h = 96;
    Kit.begin('bang');
    const star = Kit.star(w / 2, h / 2, 48, 36, 14, 8).replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${Kit.r1((x - w / 2) * (w / 100) + w / 2)} ${y}`);
    const el = put(`<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${o.plain ? '' : Kit.form(star, col, { dx: -3, dy: -4 })}${Kit.text(word, w / 2, h / 2, 26, { edge: Kit.INK, col: '#fff6df', w: 6 })}</svg>`, 'bang', r);
    const p = 'translate(-50%,-50%)';
    await run(el, [{ transform: `${p} scale(.2) rotate(-20deg)`, opacity: 0 }, { transform: `${p} scale(1.2) rotate(-6deg)`, opacity: 1, offset: 0.25 }, { transform: `${p} scale(1) rotate(-6deg)`, opacity: 1, offset: 0.75 }, { transform: `${p} scale(1.05) rotate(-6deg)`, opacity: 0 }], o.ms || 900);
    el.remove();
  }
  async function splash(r, big = 1) {
    if (still() || !r) return;
    const el = put('', 'splash', r);
    el.innerHTML = Array.from({ length: 9 }, () => '<i></i>').join('');
    [...el.children].forEach((d, i) => {
      const a = -Math.PI * (0.12 + 0.76 * i / 8), v = (34 + Math.random() * 36) * big, x = Math.cos(a) * v, y = Math.sin(a) * v;
      run(d, [{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${x}px,${y}px) scale(.9)`, opacity: 1, offset: 0.5 }, { transform: `translate(${x * 1.4}px,${y * 0.2 + 26}px) scale(.3)`, opacity: 0 }], 620);
    });
    await wait(640);
    el.remove();
  }
  async function shake(sel = '.game', px = 7) {
    const el = document.querySelector(sel);
    if (!el || still()) return;
    const k = [0, -1, 0.9, -0.7, 0.5, -0.3, 0].map(m => ({ transform: `translate(${m * px}px,${m * px * 0.5}px)` }));
    await run(el, k, 380, { with: { fill: 'none' } });
  }
  /* Turn banner: face, name, off you go. */
  async function banner(html, colour, ms = 780) {
    if (still()) return;
    const r = rect(document.querySelector('.scene')), el = put(html, 'banner', { left: r.left + r.width / 2, top: r.top + r.height * 0.42, width: 0, height: 0 });
    el.style.setProperty('--pc', colour);
    const p = 'translate(-50%,-50%)';
    await run(el, [{ transform: `${p} translateX(-60vw) skewX(-12deg)` }, { transform: `${p} translateX(0) skewX(0)`, offset: 0.28 }, { transform: `${p} translateX(0)`, offset: 0.74 }, { transform: `${p} translateX(70vw) skewX(-12deg)` }], ms);
    el.remove();
  }
  async function party() {
    if (still()) return;
    const cols = ['#ff6b1a', '#ffc93d', '#8fd14f', '#5ab8f0', '#ff5aa5', '#fff6df'];
    for (let i = 0; i < 46; i++) {
      const el = put('', 'confetti', { left: Math.random() * innerWidth, top: -20, width: 0, height: 0 });
      el.style.background = cols[i % cols.length];
      el.animate([{ transform: 'translateY(0) rotate(0)' }, { transform: `translate(${(Math.random() - 0.5) * 200}px,${innerHeight + 60}px) rotate(${600 + Math.random() * 700}deg)` }], { duration: 2200 + Math.random() * 1800, delay: Math.random() * 900, fill: 'both', easing: 'linear' }).finished.then(() => el.remove()).catch(() => {});
    }
  }

  /* ----------------------------------------------------------------- dice */
  const SHOW = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
  const KIND = v => (v >= 4 ? 'tug' : v === 1 ? 'snap' : 'flop');
  const dieHTML = (v, o = {}) => `<span class="die ${o.idle ? 'idle' : KIND(v)}" data-v="${v}" role="img" aria-label="${KIND(v)}"><span class="cube" style="transform:rotateX(${SHOW[v][0] - 9}deg) rotateY(${SHOW[v][1] + 9}deg)">${[1, 2, 3, 4, 5, 6].map(f => `<b class="f${f} ${KIND(f)}">${CardUI.icon(KIND(f))}<i>${f}</i></b>`).join('')}</span></span>`;
  async function tumble(sel, idx) {
    const dice = [...document.querySelectorAll(sel)].filter((_, i) => !idx || idx.includes(i));
    if (still()) return;
    await Promise.all(dice.map((d, i) => {
      const v = +d.dataset.v, [x, y] = SHOW[v], cube = d.firstElementChild, spinX = 360 * (2 + i % 2), spinY = 360 * (1 + (i * 7) % 3), ms = 700 + (i % 4) * 90;
      run(d, [{ transform: `translate(${(i % 2 ? 1 : -1) * (40 + i * 9)}px,-150px)` }, { transform: 'translate(0,0)', offset: 0.55 }, { transform: 'translate(0,-20px)', offset: 0.74 }, { transform: 'translate(0,0)' }], ms, { with: { fill: 'none', easing: 'ease-in-out' } });
      return run(cube, [{ transform: `rotateX(${x - 9 - spinX}deg) rotateY(${y + 9 - spinY}deg)` }, { transform: `rotateX(${x - 9}deg) rotateY(${y + 9}deg)` }], ms, { with: { fill: 'none', easing: 'cubic-bezier(.15,.6,.3,1)' } });
    }));
  }

  return {
    wait, fly, show, bang, splash, shake, banner, party, tumble, dieHTML, zone, rect, centre, still, factor,
    get speed() { return speed; },
    cycleSpeed() { const k = Object.keys(SPEEDS); speed = k[(k.indexOf(speed) + 1) % k.length]; Store.set('speed', speed); return speed; },
    hurry(on) { hurry = on; },
  };
})();
