/* dom.js — small helpers: turning HTML strings into DOM without losing focus or running animations,
   settings and saves, and sound effects made from scratch (no audio files). */

const Dom = (() => {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* Make `root` look like `html`, reusing existing nodes. Give list items a data-key so they are matched up
     when they move, and a data-hash if the whole subtree can be skipped when nothing changed. */
  function render(root, html) {
    const t = document.createElement('template');
    t.innerHTML = html;
    kids(root, t.content);
  }
  const keyOf = n => (n.nodeType === 1 ? n.getAttribute('data-key') : null);
  function kids(a, b) {
    const keyed = new Map();
    for (const n of a.childNodes) { const k = keyOf(n); if (k) keyed.set(k, n); }
    let cur = a.firstChild;
    for (const want of [...b.childNodes]) {
      const k = keyOf(want);
      let match = null;
      if (k) match = keyed.get(k) || null;
      else if (cur && !keyOf(cur) && cur.nodeType === want.nodeType && cur.nodeName === want.nodeName) match = cur;
      if (!match || match.nodeName !== want.nodeName) { a.insertBefore(want, cur); continue; }
      if (match === cur) cur = cur.nextSibling; else a.insertBefore(match, cur);
      patch(match, want);
    }
    while (cur) { const next = cur.nextSibling; cur.remove(); cur = next; }
  }
  function patch(a, b) {
    if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
    const hash = b.getAttribute('data-hash');
    const same = hash && a.getAttribute('data-hash') === hash;
    for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
    for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
    if (same || a.hasAttribute('data-keep')) return;
    if (a.nodeName === 'INPUT' || a.nodeName === 'TEXTAREA' || a.nodeName === 'SELECT') {
      if (a.nodeName !== 'SELECT' && document.activeElement !== a && a.value !== (b.getAttribute('value') ?? b.value)) a.value = b.getAttribute('value') ?? b.value;
      if (a.type === 'checkbox' || a.type === 'radio') a.checked = b.hasAttribute('checked');
      if (a.nodeName !== 'SELECT') return;
    }
    kids(a, b);
  }
  return { esc, render };
})();

/* Everything is kept in this browser. Each call copes with storage being missing or full. */
const Store = (() => {
  const PRE = 'reel-jerks:';
  const get = (k, fallback) => { try { const v = localStorage.getItem(PRE + k); return v === null ? fallback : JSON.parse(v); } catch { return fallback; } };
  const set = (k, v) => { try { localStorage.setItem(PRE + k, JSON.stringify(v)); return true; } catch { return false; } };
  const del = k => { try { localStorage.removeItem(PRE + k); } catch { /* nothing to do */ } };
  return { get, set, del };
})();

const Sfx = (() => {
  let ctx = null, on = Store.get('sound', true), noiseBuf = null;
  const wake = () => {
    if (!on) return null;
    try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch { ctx = null; }
    return ctx;
  };
  const env = (t, a, d, v) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(ctx.destination); return g; };
  function tone(f1, f2, dur, { type = 'sine', v = 0.18, at = 0, a = 0.008 } = {}) {
    const t = ctx.currentTime + at, o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    o.connect(env(t, a, dur, v)); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  function noise(dur, { f = 1200, f2 = f, q = 0.8, v = 0.2, at = 0, type = 'bandpass', a = 0.005 } = {}) {
    if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter();
    s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(40, f2), t + dur);
    s.connect(b); b.connect(env(t, a, dur, v)); s.start(t); s.stop(t + dur + 0.05);
  }
  /* a wobbly low sawtooth: the noble art of the fart (and, pitched up, the burp) */
  function raspberry(f, dur, v = 0.16, wob = 26, at = 0) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(), b = ctx.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 0.62, t + dur * 0.7); o.frequency.linearRampToValueAtTime(f * 0.95, t + dur);
    l.type = 'square'; l.frequency.setValueAtTime(wob, t); l.frequency.linearRampToValueAtTime(wob * 0.6, t + dur); lg.gain.value = f * 0.35; l.connect(lg); lg.connect(o.frequency);
    b.type = 'lowpass'; b.frequency.value = 620; o.connect(b); b.connect(env(t, 0.02, dur, v)); o.start(t); l.start(t); o.stop(t + dur + 0.1); l.stop(t + dur + 0.1);
  }
  const FX = {
    click: () => tone(520, 380, 0.05, { type: 'triangle', v: 0.09 }),
    card: () => noise(0.09, { f: 2600, f2: 900, v: 0.1, q: 0.7 }),
    deal: () => noise(0.06, { f: 3400, f2: 1600, v: 0.07 }),
    splash: () => { noise(0.42, { f: 900, f2: 2600, v: 0.2, q: 0.5, a: 0.02 }); tone(260, 90, 0.2, { v: 0.12 }); },
    plop: () => { tone(420, 900, 0.09, { v: 0.16 }); tone(300, 120, 0.12, { v: 0.1, at: 0.05 }); },
    dice: () => { for (let i = 0; i < 9; i++) noise(0.03, { f: 1800 + Math.random() * 1600, v: 0.14, q: 2, at: i * 0.07 + Math.random() * 0.03 }); },
    reel: () => { for (let i = 0; i < 9; i++) noise(0.018, { f: 3600, v: 0.1, q: 5, at: i * 0.045 }); },
    tug: () => tone(180, 330, 0.12, { type: 'triangle', v: 0.16 }),
    land: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.16, { type: 'triangle', v: 0.14, at: i * 0.08 })); noise(0.3, { f: 1000, f2: 3000, v: 0.12 }); },
    snap: () => { noise(0.07, { f: 3000, f2: 500, v: 0.34, q: 0.6 }); tone(900, 60, 0.24, { type: 'square', v: 0.09 }); },
    boom: () => { noise(0.9, { f: 500, f2: 60, v: 0.5, q: 0.4, type: 'lowpass' }); tone(110, 28, 0.7, { v: 0.4 }); },
    bad: () => { tone(300, 200, 0.2, { type: 'sawtooth', v: 0.08 }); tone(210, 120, 0.34, { type: 'sawtooth', v: 0.08, at: 0.18 }); },
    nope: () => { tone(392, 392, 0.09, { type: 'square', v: 0.07 }); tone(262, 262, 0.2, { type: 'square', v: 0.07, at: 0.11 }); },
    brag: () => { tone(988, 988, 0.07, { type: 'square', v: 0.06 }); tone(1319, 1319, 0.24, { type: 'square', v: 0.06, at: 0.07 }); },
    wow: () => { tone(330, 880, 0.22, { type: 'triangle', v: 0.15 }); tone(660, 1320, 0.2, { type: 'triangle', v: 0.08, at: 0.1 }); },
    fart: () => raspberry(92, 0.62),
    burp: () => raspberry(150, 0.5, 0.15, 34),
    storm: () => { noise(1.1, { f: 200, f2: 90, v: 0.4, q: 0.4, type: 'lowpass' }); noise(0.1, { f: 4000, f2: 900, v: 0.2 }); },
    turn: () => { tone(440, 440, 0.08, { type: 'triangle', v: 0.1 }); tone(587, 587, 0.14, { type: 'triangle', v: 0.1, at: 0.09 }); },
    win: () => { [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, f, i === 7 ? 0.6 : 0.13, { type: 'square', v: 0.07, at: [0, 0.12, 0.24, 0.36, 0.54, 0.72, 0.84, 0.98][i] })); },
  };
  return {
    play(name) { if (FX[name] && wake()) { try { FX[name](); } catch { /* sound is a nicety */ } } },
    get on() { return on; },
    toggle() { on = !on; Store.set('sound', on); if (on) this.play('fart'); return on; },
  };
})();
