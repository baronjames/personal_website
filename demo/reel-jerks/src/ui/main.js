/* main.js — starts everything, decides which screen is showing, and handles clicks and typing. */

const App = (() => {
  const root = document.getElementById('app'), modal = document.getElementById('modal'), zoom = document.getElementById('zoom');
  /* Published pages run in a frame that blocks printing, so don't offer it there. */
  const canPrint = window.self === window.top;
  const SCREENS = ['home', 'new', 'play', 'cards', 'rules', 'log', 'print', 'over'];

  const defaults = () => ({ players: ['bazza', 'shazza', 'nan', 'dave'].map(id => ({ jerk: id, name: Cards.JERKS.find(j => j.id === id).name })), preset: 'standard', changes: {}, poker: false, first: -1, open: false });
  const S = {
    at: 'home',
    draft: { ...defaults(), ...Store.get('setup', {}) },
    lib: { filter: 'all', q: '', sort: 'no' },
    prt: { parts: { jerk: true, river: true, sea: true, jerks: true }, backs: false, one: true, all: false },
    save: Store.get('save', null), game: null, started: 0, played: 0, result: null, stopRace: null,
  };
  const save = () => Store.set('setup', S.draft);
  const live = () => !!(S.game && !S.game.over);

  /* ------------------------------------------------------------- routing */
  function show(name) {
    const at = SCREENS.includes(name) ? name : 'home';
    if (S.at === 'play' && at !== 'play') Table.close();
    if (S.stopRace) { S.stopRace(); S.stopRace = null; }
    const moved = S.at !== at;
    S.at = at;
    if (at === 'play' && !S.game && !resume()) return go('new');
    if (at === 'over' && !S.result) return go('home');
    document.body.dataset.at = at;
    if (moved) { root.textContent = ''; scrollTo(0, 0); }
    draw();
    if (at === 'play') { if (S.pending) { const f = S.pending; S.pending = null; f(); } else Table.attach(root); }
    if (at === 'over') S.stopRace = Screens.race(document.getElementById('race'), S.result.game.g);
    document.title = { home: 'Reel Jerks', new: 'Reel Jerks: new game', play: 'Reel Jerks', cards: 'Reel Jerks cards', rules: 'Reel Jerks rules', log: 'Reel Jerks playtests', print: 'Print Reel Jerks', over: 'Reel Jerks' }[at];
  }
  function go(name) { if (location.hash === '#' + name) show(name); else location.hash = name; }
  function draw() {
    const p = live();
    const html = {
      home: () => Screens.home({ saved: savedLine() }), new: () => Screens.setup(S.draft, p), cards: () => Screens.library(S.lib, p), rules: () => Screens.rulebook(p),
      log: () => Screens.log(Store.get('log', []), p), print: () => Screens.print(S.prt, p, canPrint), over: () => Screens.results(S.result.game.g, S.result),
    }[S.at];
    if (html) Dom.render(root, html());
  }
  function savedLine() {
    if (live()) return `Round ${S.game.g.round}, ${S.game.setup.players.length} jerks`;
    if (!S.save) return '';
    return `${S.save.setup.players.length} jerks, ${S.save.setup.label || 'saved game'}`;
  }

  /* --------------------------------------------------------------- games */
  const hooks = {
    save(game) { S.game = game; S.save = game.over ? null : game.save(); if (S.save) Store.set('save', { ...S.save, played: elapsed() }); else Store.del('save'); },
    over(game) { S.game = game; finish(game); },
  };
  const elapsed = () => S.played + (Date.now() - S.started);
  const label = D => { const r = Rules.make(D.preset, D.changes); return Rules.preset(D.preset).name + (Rules.diff(r, D.preset).length ? ' (tinkered)' : ''); };
  function start(setup) {
    S.game = new Engine.Game(setup); S.started = Date.now(); S.played = 0; S.result = null;
    hooks.save(S.game);
    S.pending = () => Table.open(root, S.game, hooks);
    if (S.at === 'play') { S.at = ''; show('play'); } else go('play');
  }
  function startDraft() {
    const D = S.draft, n = D.players.length;
    start({ seed: (Math.random() * 2 ** 32) >>> 0, rules: Rules.make(D.preset, D.changes), players: D.players.map((p, i) => ({ name: p.name.trim() || Cards.JERKS.find(j => j.id === p.jerk).name || `Jerk ${i + 1}`, jerk: p.jerk })), first: D.first >= 0 && D.first < n ? D.first : Math.floor(Math.random() * n), poker: D.poker, label: label(D) });
  }
  function resume() {
    if (!S.save) return false;
    try { S.game = Engine.Game.load(S.save); } catch { S.save = null; Store.del('save'); return false; }
    S.started = Date.now(); S.played = S.save.played || 0;
    S.pending = () => Table.open(root, S.game, hooks);
    return true;
  }
  function finish(game) {
    const g = game.g, d = new Date();
    S.save = null; Store.del('save');
    S.result = { game, label: game.setup.label || 'Custom', stars: 0, notes: '', id: `${d.getTime()}` };
    const list = Store.get('log', []);
    list.push({ id: S.result.id, label: S.result.label, when: d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }), players: g.players.length, rounds: g.round, minutes: Math.round(elapsed() / 60000), winner: g.players[g.winner].name, score: Engine.score(g, g.winner), scores: g.players.map(P => `${P.name} ${Engine.score(g, P.i)}`).join(', '), stars: 0, notes: '' });
    Store.set('log', list);
    go('over');
  }
  const annotate = change => { Object.assign(S.result, change); const list = Store.get('log', []), e = list.find(x => x.id === S.result.id); if (e) { Object.assign(e, change); Store.set('log', list); } };

  /* --------------------------------------------------------------- popups */
  function pop(html, cls = '') {
    modal.className = cls;
    modal.innerHTML = `<button type="button" class="x" data-act="shut" aria-label="Close">${CardUI.icon('close')}</button>${html}`;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    hideZoom();
  }
  const uidTugs = uid => { const g = Table.view.g; if (!g) return 0; const l = g.players.flatMap(P => P.line).find(x => x.uid === uid); return l ? l.tugs : 0; };
  let zoomTimer = 0;
  function hideZoom() { clearTimeout(zoomTimer); zoom.classList.remove('on'); }
  function hover(e) {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest && e.target.closest('[data-zoom]');
    if (!el || modal.open) return hideZoom();
    clearTimeout(zoomTimer);
    zoomTimer = setTimeout(() => {
      if (!el.isConnected) return;
      const uid = el.dataset.zoom, r = el.getBoundingClientRect(), W = 250, H = 349;
      zoom.innerHTML = CardUI.card(uid, { tugs: uidTugs(uid) });
      const left = r.right + 14 + W < innerWidth ? r.right + 14 : Math.max(8, r.left - W - 14);
      zoom.style.left = `${left}px`; zoom.style.top = `${Math.max(8, Math.min(innerHeight - H - 8, r.top + r.height / 2 - H / 2))}px`;
      zoom.classList.add('on');
    }, zoom.classList.contains('on') ? 40 : 260);
  }

  /* -------------------------------------------------------------- actions */
  const redraw = f => arg => { f(arg); save(); draw(); };
  const D = () => S.draft;
  const spare = () => Cards.JERKS.filter(j => !D().players.some(p => p.jerk === j.id));
  const isDefaultName = p => p.name === Cards.JERKS.find(j => j.id === p.jerk).name || !p.name.trim();
  const setRule = (k, val) => { const base = Rules.make(D().preset); if (base[k] === val) delete D().changes[k]; else D().changes[k] = val; };
  const nowRule = k => Rules.make(D().preset, D().changes)[k];

  const Act = {
    /* setup */
    add: redraw(() => { const j = spare()[0]; if (j) D().players.push({ jerk: j.id, name: j.name }); }),
    drop: redraw(i => { if (D().players.length > 2) D().players.splice(+i, 1); if (D().first >= D().players.length) D().first = -1; }),
    swapface: redraw(i => {
      const p = D().players[i], order = Cards.JERKS.map(j => j.id), free = spare();
      const plain = isDefaultName(p);
      if (free.length) { const at = order.indexOf(p.jerk); p.jerk = [...order.slice(at + 1), ...order.slice(0, at)].find(id => free.some(j => j.id === id)); if (plain) p.name = Cards.JERKS.find(j => j.id === p.jerk).name; }
      else { const o = D().players[(+i + 1) % D().players.length]; [p.jerk, o.jerk] = [o.jerk, p.jerk]; [p.name, o.name] = [o.name, p.name]; }
    }),
    shuffle: redraw(() => { const a = D().players; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } }),
    poker: redraw(() => { D().poker = !D().poker; }),
    preset: redraw(id => { D().preset = id; D().changes = {}; }),
    untinker: redraw(() => { D().changes = {}; }),
    opt: redraw(k => setRule(k, !nowRule(k))),
    set: redraw(a => { const [k, val] = a.split(':'); setRule(k, val); }),
    auto: redraw(k => setRule(k, nowRule(k) === 'auto' ? Rules.targetFor(Rules.make(D().preset, D().changes), D().players.length) : 'auto')),
    nudge: redraw(a => { const [k, by] = a.split(':'), o = Rules.option(k), r = Rules.make(D().preset, D().changes), cur = r[k] === 'auto' ? Rules.targetFor(r, D().players.length) : r[k]; setRule(k, Math.max(o.min, Math.min(o.max, cur + +by))); }),
    start: startDraft,
    /* library, rulebook, log, print */
    filter: f => { S.lib.filter = f; draw(); },
    card: id => pop(Screens.detail(id)),
    jump: id => document.getElementById('s-' + id).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }),
    forget: id => { Store.set('log', Store.get('log', []).filter(e => e.id !== id)); draw(); },
    copylog() {
      const cell = x => `"${String(x).replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`, rows = Store.get('log', []);
      const csv = [['Date', 'Ruleset', 'Players', 'Rounds', 'Minutes', 'Winner', 'Scores', 'Fun', 'Notes'], ...rows.map(e => [e.when, e.label, e.players, e.rounds, e.minutes, e.winner, e.scores, e.stars || '', e.notes])].map(r => r.map(cell).join('\t')).join('\n');
      const said = root.querySelector('.said');
      navigator.clipboard.writeText(csv).then(() => { said.textContent = 'Copied. Paste it into a spreadsheet.'; }, () => { said.textContent = 'Your browser wouldn’t allow that.'; });
    },
    allpages: () => { S.prt.all = true; draw(); },
    print() { S.prt.all = true; draw(); Promise.all([...root.querySelectorAll('.sheets img')].map(i => i.decode().catch(() => {}))).then(() => window.print()); },
    /* results */
    rate: n => { annotate({ stars: +n }); draw(); }, rematch: () => { const s = S.result.game.setup; start({ ...s, seed: (Math.random() * 2 ** 32) >>> 0, first: (S.result.game.g.winner + 1) % s.players.length }); },
    /* table */
    shut: () => modal.close(), zoom: uid => pop(Screens.detail(Cards.idOf(uid), uid, uidTugs(uid))), bin: d => pop(Screens.pileView(d, Table.view.g), 'roomy'),
    player: i => pop(Screens.playerView(Table.view.g, +i, S.game.setup.poker), 'roomy'), bucket: i => pop(Screens.playerView(Table.view.g, +i, S.game.setup.poker), 'roomy'),
    cards: () => go('cards'), rules: () => go('rules'),
    menu: () => pop(`<div class="menupop"><h2>Taking a break?</h2><p>Your game is saved as you go.</p><p class="keys"><b>Shortcuts.</b> Number keys pick a card, <kbd>B</kbd> bins it, <kbd>Space</kbd> presses the orange button, <kbd>Esc</kbd> changes your mind.</p><button type="button" class="btn primary" data-act="shut">Keep fishing</button><a class="btn" href="#home">Home</a><a class="btn" href="#new">Start a new game</a></div>`, 'slim'),
    undo() { const g = Table.Act.undo(); if (g) S.game = g; },
  };
  for (const k of ['choose', 'pick', 'reel', 'hurry', 'reveal', 'log', 'speed', 'sound']) Act[k] = a => Table.Act[k](a);

  const Input = {
    name: (el, i) => { D().players[i].name = el.value; save(); },
    first: el => { D().first = +el.value; save(); },
    search: el => { S.lib.q = el.value; draw(); }, sort: el => { S.lib.sort = el.value; draw(); },
    part: (el, k) => { S.prt.parts[k] = el.checked; draw(); }, backs: el => { S.prt.backs = el.checked; draw(); }, one: el => { S.prt.one = el.checked; draw(); },
    notes: el => annotate({ notes: el.value }),
  };

  function boot() {
    document.addEventListener('click', e => {
      const el = e.target.closest('[data-act]');
      if (e.target === modal) return modal.close();
      if (modal.open && e.target.closest('a[href^="#"]')) modal.close();
      if (!el || el.disabled || !Act[el.dataset.act]) return;
      /* the second half of a double-click shouldn't answer the next question */
      if (e.isTrusted && S.at === 'play' && ['choose', 'reel'].includes(el.dataset.act) && Table.fresh()) return;
      Act[el.dataset.act](el.dataset.arg, el);
    });
    const typed = e => { const el = e.target.closest('[data-input]'); if (el && Input[el.dataset.input]) Input[el.dataset.input](el, el.dataset.arg); };
    document.addEventListener('input', typed);
    document.addEventListener('toggle', e => { if (e.target.dataset && e.target.dataset.toggle === 'tinker') { S.draft.open = e.target.open; save(); } }, true);
    document.addEventListener('focusout', e => { if (e.target.dataset && e.target.dataset.input === 'name') { const p = D().players[e.target.dataset.arg]; if (p && !p.name.trim()) { p.name = Cards.JERKS.find(j => j.id === p.jerk).name; save(); draw(); } } });
    document.addEventListener('keydown', e => { if (S.at === 'play' && !modal.open) Table.key(e); });
    document.addEventListener('pointerover', hover);
    document.addEventListener('pointerdown', hideZoom);
    window.addEventListener('hashchange', () => show(location.hash.slice(1)));
    window.addEventListener('claude:export', e => { if (S.at === 'cards') e.detail.setRows('#card-list', Cards.all.map(c => ({ Card: c.name, Type: Cards.TYPES[c.type].name, Deck: Screens.where(c), Copies: Cards.copies(c), Tugs: c.tugs || '', Dice: c.dice || '', Brags: c.brags ?? '', Size: c.cm ? CardUI.cm(c.cm) : '', Rules: Cards.plain(c.text), Rulings: c.fine.join(' '), Flavour: c.flavour }))); });
    const style = document.documentElement.style;
    style.setProperty('--backdrop', `url("${CardUI.url('backdrop', Poster.backdrop)}")`);
    style.setProperty('--wave', `url("${CardUI.url('wave', Poster.wave)}")`);
    /* a new version of a published page reloads itself; hand the game over so nobody loses their place */
    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(() => ({ save: S.game && !S.game.over ? { ...S.game.save(), played: elapsed() } : null, draft: S.draft, lib: S.lib }));
    const begin = d => { if (d && d.save) S.save = d.save; if (d && d.draft) S.draft = d.draft; if (d && d.lib) S.lib = d.lib; show(location.hash.slice(1)); };
    if (hot && hot.ready) hot.ready(begin); else begin();
  }

  return { boot, go, Act, state: S, get at() { return S.at; }, get draft() { return S.draft; }, rulesetName: () => (S.game && S.game.setup.label) || '' };
})();

App.boot();
