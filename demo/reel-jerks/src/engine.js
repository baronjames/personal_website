/* engine.js — the rules of Reel Jerks as a deterministic, replayable state machine.

   The whole game is one generator. Whenever a player has to decide something it yields a
   "decision" with a list of legal options; feeding back an option's id carries on from there.
   So a game is completely described by (setup, list of option ids). Save, undo and the tests
   all work by replaying that list.

   State is plain JSON. Cards are uid strings such as "snip.2" (see cards.js).                 */

const Engine = (() => {
  const VERSION = 1;
  const MAX_DICE = 10;
  const { def, idOf, waterOf, byId, STARTER } = Cards;
  const OVER = Symbol('game over');

  /* Attack cards that wear off after one turn. Everything else stuck to you lasts until you land a fish. */
  const ONE_TURN = new Set(['slippery', 'onetoomany', 'beans']);
  const NO_BOUNCE = new Set(['switcheroo', 'tangled', 'squid']);   // bouncing a swap changes nothing

  /* =============================================================== state */
  function create(setup) {
    const n = setup.players.length;
    if (n < 2 || n > 8) throw new Error('Reel Jerks needs 2 to 8 players');
    return {
      v: VERSION,
      rules: { ...setup.rules },
      target: Rules.targetFor(setup.rules, n),
      seed: setup.seed >>> 0,
      turn: 0, round: 1, dir: 1, active: setup.first || 0,
      phase: 'deal',          // deal, start, cast, play, reel, end
      stage: null,            // the Jerk card being resolved right now: { uid, by, target }
      peek: [],               // fish being chosen between
      middle: [],             // Fishing Comp cards waiting for a winner
      weather: null,
      lastCalls: null,        // turns left once someone hits the target ("last casts")
      winner: null, ranking: null,
      decks: { jerk: Cards.build('jerk'), river: Cards.build('river'), sea: Cards.build('sea') },
      bins: { jerk: [], river: [], sea: [] },
      players: setup.players.map((pl, i) => ({
        i, name: pl.name, jerk: pl.jerk,
        hand: [], rods: [], dual: null, gear: [], buffs: [], stuck: [],
        skip: 0, skipBy: null, immune: false,
        line: [],             // [{ uid, tugs }]
        bucket: [],           // [{ uid, tales: [uid] }] — last one is the top fish
        trophies: [],
        plays: 0,
        stats: { rolls: 0, tugs: 0, snaps: 0, breaks: 0, landed: 0, lost: 0, biggest: 0, biggestUid: null,
                 attacks: 0, hit: 0, stolen: 0, robbed: 0, missed: 0, reactions: 0, presses: 0, history: [] },
      })),
    };
  }

  /* ----------------------------------------------------------- randomness */
  function rnd(g) {                                   // mulberry32, state kept in g.seed
    g.seed = (g.seed + 0x6D2B79F5) >>> 0;
    let t = g.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const d6 = g => 1 + Math.floor(rnd(g) * 6);
  const rollDice = (g, n) => Array.from({ length: n }, () => d6(g));
  function shuffle(g, a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd(g) * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* -------------------------------------------------------------- lookups */
  const faces = dice => ({
    tugs: dice.filter(d => d >= 4).length,
    flops: dice.filter(d => d === 2 || d === 3).length,
    snaps: dice.filter(d => d === 1).length,
  });
  const find = (list, id) => list.find(u => idOf(u) === id);
  const has = (list, id) => list.some(u => idOf(u) === id);
  const drop = (list, item) => { const i = list.indexOf(item); if (i >= 0) list.splice(i, 1); return i >= 0; };
  const key = (uid, k) => def(uid).keys.includes(k);

  const count = g => g.players.length;
  const seat = (g, i) => ((i % count(g)) + count(g)) % count(g);
  const nextSeat = (g, p) => seat(g, p + g.dir);
  /* Everybody else, in the order play would reach them. */
  const others = (g, p) => Array.from({ length: count(g) - 1 }, (_, k) => seat(g, p + g.dir * (k + 1)));
  const perk = (g, p, id) => g.rules.perks && g.players[p].jerk === id;

  const taleBrags = f => f.tales.length * byId.tale.brags;
  const brags = f => def(f.uid).brags + taleBrags(f);
  const length = f => def(f.uid).cm + f.tales.length * byId.tale.cm;
  const topFish = P => P.bucket[P.bucket.length - 1] || null;
  const score = (g, p) => {
    const P = g.players[p];
    return P.bucket.reduce((s, f) => s + brags(f), 0) + P.trophies.reduce((s, u) => s + def(u).brags, 0);
  };
  const handSize = (g, p) => g.rules.hand + (has(g.players[p].gear, 'tacklebox') ? 2 : 0) + (perk(g, p, 'shazza') ? 1 : 0);
  const capacity = P => (has(P.rods, 'net') ? 2 : 1);
  const fishingIn = (P, water) => P.line.some(l => waterOf(l.uid) === water);
  const canLose = l => !key(l.uid, 'ninelives');
  /* Dual Wield with one real rod means the other hand is holding the Stick & String. */
  const holdingStick = (g, P) => g.rules.starter && (P.rods.length === 0 || (P.dual && P.rods.length === 1));
  const rodLength = (g, p) => {
    const P = g.players[p];
    return P.rods.reduce((s, u) => s + def(u).cm, 0) + (holdingStick(g, P) ? STARTER.cm : 0)
      + (has(P.gear, 'extension') ? byId.extension.cm : 0);
  };
  const canSkip = P => !P.skip && !P.immune;
  /* Which landed fish are fair game. */
  const stealable = (g, P) => {
    if (has(P.gear, 'padlock')) return [];
    const list = g.rules.steal === 'any' ? P.bucket : P.bucket.slice(-1);
    return list.filter(f => !key(f.uid, 'sticky'));
  };

  /* How many dice, and why. Returns null if there is no rod and no Stick & String.
     opts.water: "what if I were fishing there?"  opts.tired: dice lost to extra casts. */
  function dicePool(g, p, opts = {}) {
    const P = g.players[p];
    const waters = opts.water ? [opts.water] : [...new Set(P.line.map(l => waterOf(l.uid)))];
    const deep = !opts.water && P.line.some(l => key(l.uid, 'deep'));
    const parts = [];
    const add = (label, n, uid) => { if (n) parts.push({ label, n, uid: uid || null }); };

    if (!P.rods.length && !g.rules.starter) return null;
    for (const u of P.rods) {
      const c = def(u);
      add(c.name, Math.max(c.dice, ...waters.map(w => c[w] || 0)), u);
    }
    if (holdingStick(g, P)) add(STARTER.name, STARTER.dice);

    for (const u of P.gear) {
      const id = idOf(u), name = def(u).name;
      if (id === 'hat' || id === 'gumboots' || id === 'extension') add(name, 1, u);
      if (id === 'baitbox') add(name, 2, u);
      if (id === 'tinny' && waters.includes('sea')) add(name, 2, u);
      if (id === 'waders' && waters.includes('river')) add(name, 2, u);
      if (id === 'sinker' && deep) add(name, 2, u);
    }
    for (const u of P.buffs) add(def(u).name, def(u).bonus || 0, u);
    for (const u of P.stuck) {
      const id = idOf(u), name = def(u).name;
      if (id === 'beans') add('Beans smell', -1, u);
      else if (id === 'fairy') { if (waters.includes('river')) add(name, def(u).nasty, u); }
      else add(name, def(u).nasty || 0, u);
    }
    if (deep && !has(P.gear, 'tinny') && !has(P.gear, 'sinker')) add('Deep', -2);

    if (perk(g, p, 'kev') && waters.includes('sea')) add('Sea Legs', 1);
    if (perk(g, p, 'wormy') && waters.includes('river')) add('Pocket Worms', 1);
    if (perk(g, p, 'bazza') && others(g, p).every(o => score(g, o) >= score(g, p))) add('Beer Muscles', 1);

    if (g.weather === 'storm' && waters.includes('sea')) add('Storm brewing', -1);
    if (g.weather === 'flood' && waters.includes('river')) add('River’s up', -1);
    if (g.weather === 'scorcher' && !has(P.gear, 'hat')) add('Scorcher', -1);
    if (g.weather === 'nice') add('Lovely day', 1);
    if (opts.tired) add('Tired arms', -opts.tired);

    const raw = parts.reduce((s, x) => s + x.n, 0);
    const n = Math.min(MAX_DICE, Math.max(1, raw));
    return { n: opts.pressed ? pressDice(g, n) : n, raw, parts };
  }

  /* One More Cast can use a smaller handful than your first roll. */
  const pressDice = (g, n) => (g.rules.handful === 'half' ? Math.ceil(n / 2) : n);

  /* How many Snaps it takes to break something this roll. */
  function snapLimit(g, p, pressed = 0) {
    const P = g.players[p];
    let n = 2;
    if (has(P.gear, 'titanium')) n++;
    if (perk(g, p, 'trev')) n++;
    if (P.line.some(l => key(l.uid, 'snappy'))) n--;
    if (pressed && g.rules.press === 'once') n--;
    return Math.max(1, n);
  }

  /* ========================================================= card movement */
  const emit = (g, type, data = {}) => g.out(type, data);

  function toBin(g, uid) {
    const c = def(uid);
    g.bins[c.type === 'fish' ? waterOf(uid) : 'jerk'].push(uid);
  }
  /* A fish leaving a line un-landed. Legends sneak back into their deck. */
  function release(g, uid) {
    if (!key(uid, 'legend')) return toBin(g, uid);
    const deck = g.decks[waterOf(uid)];
    deck.splice(Math.floor(rnd(g) * (deck.length + 1)), 0, uid);
  }
  function drawFrom(g, name) {
    if (!g.decks[name].length && g.bins[name].length) {
      g.decks[name] = shuffle(g, g.bins[name]);
      g.bins[name] = [];
      emit(g, 'reshuffle', { deck: name });
    }
    return g.decks[name].pop() || null;
  }
  function draw(g, p, n, why) {
    const got = [];
    for (let i = 0; i < n; i++) {
      const uid = drawFrom(g, 'jerk');
      if (!uid) break;
      g.players[p].hand.push(uid);
      got.push(uid);
    }
    if (got.length) emit(g, 'draw', { p, uids: got, why });
    return got;
  }
  /* Take whatever is on the stage and put it somewhere other than the bin. */
  const unstage = g => { const s = g.stage; g.stage = null; return s && s.uid; };

  function loseFish(g, p, l, how, by) {
    const P = g.players[p];
    drop(P.line, l);
    release(g, l.uid);
    P.stats.lost++;
    emit(g, 'escape', { p, uid: l.uid, how, by, tugs: l.tugs });
  }
  function addSkip(g, p, uid, by) {
    const P = g.players[p];
    P.skip = has(P.rods, 'net') ? 2 : 1;
    P.skipBy = uid;
    emit(g, 'grounded', { p, uid, by, turns: P.skip });
  }
  function loseGear(g, p, uid, how) {
    drop(g.players[p].gear, uid);
    toBin(g, uid);
    emit(g, 'losegear', { p, uid, how });
  }
  /* Losing the net can leave you holding one fish too many. */
  function* trimLine(g, p) {
    const P = g.players[p];
    while (P.line.length > capacity(P)) {
      const a = yield { kind: 'letgo', player: p,
        options: P.line.map(l => ({ id: `letgo:${l.uid}`, act: 'letgo', uid: l.uid, tugs: l.tugs })) };
      loseFish(g, p, P.line.find(l => l.uid === a.uid), 'nonet');
    }
  }
  function* loseRod(g, p, uid, how, by) {
    const P = g.players[p];
    drop(P.rods, uid);
    if (P.dual) { toBin(g, P.dual); P.dual = null; }
    if (idOf(uid) === 'trusty' && how === 'snap') P.hand.push(uid);
    else toBin(g, uid);
    emit(g, 'loserod', { p, uid, how, by });
    yield* trimLine(g, p);
  }
  function* equipRod(g, p, uid) {
    const P = g.players[p];
    for (const old of P.rods.splice(0)) toBin(g, old);
    if (P.dual) { toBin(g, P.dual); P.dual = null; }
    P.rods.push(uid);
    emit(g, 'equip', { p, uid });
    yield* trimLine(g, p);
  }
  function equipGear(g, p, uid) {
    const P = g.players[p];
    P.gear.push(uid);
    emit(g, 'equip', { p, uid });
    const cures = { hat: ['sunburn'], gumboots: ['slippery'] }[idOf(uid)] || [];
    for (const id of cures) {
      const s = find(P.stuck, id);
      if (s) { drop(P.stuck, s); toBin(g, s); emit(g, 'unstick', { p, uids: [s], why: idOf(uid) }); }
    }
  }
  function clearStuck(g, p, why, test = () => true) {
    const P = g.players[p];
    const gone = P.stuck.filter(test);
    if (!gone.length) return;
    P.stuck = P.stuck.filter(u => !gone.includes(u));
    gone.forEach(u => toBin(g, u));
    emit(g, 'unstick', { p, uids: gone, why });
  }

  /* =============================================================== winning */
  function rank(g) {
    const big = P => P.bucket.reduce((m, f) => Math.max(m, length(f)), 0);
    return g.players.map(P => ({ p: P.i, score: score(g, P.i), big: big(P) }))
      .sort((a, b) => b.score - a.score || b.big - a.big || a.p - b.p);
  }
  function finish(g, winner) {
    g.ranking = rank(g);
    if (winner !== undefined) g.ranking.sort((a, b) => (b.p === winner) - (a.p === winner));
    g.winner = g.ranking[0].p;
    g.phase = 'over';
    throw OVER;
  }
  function checkWin(g) {
    if (g.rules.end === 'derby') return;
    const there = rank(g).filter(r => r.score >= g.target);
    if (!there.length) return;
    if (g.rules.end === 'instant') {
      /* If a swap tips two people over at once, whoever's turn it is gets the benefit. */
      const mine = there.find(r => r.p === g.active && r.score === there[0].score);
      finish(g, (mine || there[0]).p);
    }
    if (g.lastCalls === null) {
      g.lastCalls = count(g);               // this turn, then one each for everybody else
      emit(g, 'lastcalls', { p: there[0].p });
    }
  }

  /* ============================================================= reactions */
  function reactionsTo(g, t, { uid, group }) {
    const c = def(uid);
    return g.players[t].hand.filter(u => {
      switch (idOf(u)) {
        case 'yeahnah':  return true;
        case 'noyou':    return !group && !NO_BOUNCE.has(c.id);
        case 'stick':    return c.tag === 'critter';
        case 'forecast': return c.tag === 'weather';
        case 'eye':      return c.tag === 'weather';
        default:         return false;
      }
    });
  }
  function playReaction(g, p, uid, vs, by) {
    const P = g.players[p];
    drop(P.hand, uid);
    P.stats.reactions++;
    toBin(g, uid);
    emit(g, 'react', { p, uid, vs, by });
    draw(g, p, 1, 'reaction');
  }
  /* Ask one player whether they want to stop a card. Returns the reaction's id, or null. */
  function* offer(g, ctx) {
    const uids = reactionsTo(g, ctx.target, ctx);
    if (!uids.length && !g.poker) return null;
    const a = yield { kind: 'react', player: ctx.target, by: ctx.by, card: ctx.uid, group: !!ctx.group,
      options: [...uids.map(uid => ({ id: `react:${uid}`, act: 'react', uid })), { id: 'cop', act: 'cop' }] };
    if (a.act === 'cop') return null;
    playReaction(g, ctx.target, a.uid, ctx.uid, ctx.by);
    return idOf(a.uid);
  }
  function* afterDodge(g, r, uid, target, by) {
    if (r === 'forecast' && canSkip(g.players[by])) addSkip(g, by, uid, target);
    if (r === 'eye') yield* freeRoll(g, target);
  }
  /* A card aimed at one player. Returns { by, target } if it still happens (No, You swaps them), else null. */
  function* aim(g, uid, by, target) {
    const attack = def(uid).type === 'attack';
    if (attack) {
      g.players[by].stats.attacks++;
      if (perk(g, target, 'nan') && g.players[by].hand.length) dropRandom(g, by, 1, 'nan');
    }
    const r = yield* offer(g, { uid, by, target });
    if (r === 'noyou') {
      if (HIT[idOf(uid)] && HIT[idOf(uid)](g, target, by)) { emit(g, 'fizzle', { uid, p: by }); return null; }
      if (g.stage) { g.stage.by = target; g.stage.target = by; }
      emit(g, 'bounce', { uid, from: by, by: target });
      return yield* aim(g, uid, target, by);
    }
    if (r) { emit(g, 'cancel', { uid, p: target, with: r }); yield* afterDodge(g, r, uid, target, by); return null; }
    if (attack) g.players[target].stats.hit++;
    return { by, target };
  }
  /* A card that hits several players. Returns whoever is still in trouble. */
  function* sweep(g, uid, by, targets) {
    const left = [];
    if (def(uid).type === 'attack') g.players[by].stats.attacks++;
    for (const t of targets) {
      const r = yield* offer(g, { uid, by, target: t, group: true });
      if (!r) { left.push(t); continue; }
      emit(g, 'cancel', { uid, p: t, with: r, all: r === 'stick' || r === 'forecast' });
      yield* afterDodge(g, r, uid, t, by);
      if (r === 'stick' || r === 'forecast') return [];
    }
    left.forEach(t => g.players[t].stats.hit++);
    return left;
  }

  function dropRandom(g, p, n, why) {
    const P = g.players[p];
    const gone = [];
    for (let i = 0; i < n && P.hand.length; i++) gone.push(P.hand.splice(Math.floor(rnd(g) * P.hand.length), 1)[0]);
    gone.forEach(u => toBin(g, u));
    if (gone.length) emit(g, 'discard', { p, uids: gone, why });
  }

  /* Highest die wins. Ties go again. Returns players still tied for the best score. */
  function* rollOff(g, players, why) {
    let left = players;
    while (left.length > 1) {
      const rolls = left.map(p => ({ p, die: d6(g) }));
      const best = Math.max(...rolls.map(r => r.die));
      left = rolls.filter(r => r.die === best).map(r => r.p);
      emit(g, 'rolloff', { rolls, winner: left.length === 1 ? left[0] : null, why });
    }
    return left[0];
  }

  /* ====================================================== who can be hit
     HIT[id](g, by, target) says why a card can't be played on someone. '' means go for it. */
  const HIT = {
    snip: (g, by, t) => { const T = g.players[t];
      return !T.line.length ? 'No fish on' : has(T.gear, 'titanium') ? 'Titanium Line' : !T.line.some(canLose) ? 'Nine Lives' : ''; },
    finish: (g, by, t) => { const T = g.players[t]; return !T.line.length ? 'No fish on' : !T.line.some(canLose) ? 'Nine Lives' : ''; },
    tangled: (g, by, t) => { const T = g.players[t]; return !T.line.length ? 'No fish on' : !T.line.some(canLose) ? 'Nine Lives' : ''; },
    switcheroo: (g, by, t) => landedWhy(g, t),
    raid: (g, by, t) => landedWhy(g, t),
    squid: (g, by, t) => landedWhy(g, t),
    nicked: (g, by, t) => (!g.players[t].rods.length && !g.players[t].gear.length ? 'Nothing to nick' : !nickable(g, by, t).length ? 'Nothing you can use' : ''),
    tealpeace: (g, by, t) => skipWhy(g, t),
    browntrout: (g, by, t) => skipWhy(g, t),
    heatstroke: (g, by, t) => (has(g.players[t].gear, 'hat') ? 'Wearing a hat' : skipWhy(g, t)),
    gator: (g, by, t) => (!fishingIn(g.players[t], 'river') ? 'Not in the River' : has(g.players[t].gear, 'gumboots') ? 'Wearing Gumboots' : skipWhy(g, t)),
    shark: (g, by, t) => { const T = g.players[t];
      return !fishingIn(T, 'sea') ? 'Not at Sea' : !T.line.some(canLose) && !canSkip(T) ? 'Already missing a turn' : ''; },
    mermaid: (g, by, t) => { const T = g.players[t];
      return !fishingIn(T, 'sea') ? 'Not at Sea' : !T.line.some(l => waterOf(l.uid) === 'sea' && l.tugs) ? 'No Tugs to lose' : ''; },
    sunburn: (g, by, t) => (has(g.players[t].gear, 'hat') ? 'Wearing a hat' : stuckWhy(g, t, 'sunburn')),
    billy: (g, by, t) => stuckWhy(g, t, 'billy'),
    fairy: (g, by, t) => stuckWhy(g, t, 'fairy'),
    slippery: (g, by, t) => (has(g.players[t].gear, 'gumboots') ? 'Wearing Gumboots' : stuckWhy(g, t, 'slippery')),
    onetoomany: (g, by, t) => stuckWhy(g, t, 'onetoomany'),
    officer: (g, by, t) => (!undersize(g, t).length ? 'Nothing under 50 cm' : ''),
    inspector: (g, by, t) => { const T = g.players[t]; return !T.gear.length && !T.hand.length ? 'Nothing to inspect' : ''; },
    seagulls: (g, by, t) => (!g.players[t].hand.length ? 'No cards' : ''),
  };
  const landedWhy = (g, t) => { const T = g.players[t];
    return !T.bucket.length ? 'Empty bucket' : has(T.gear, 'padlock') ? 'Padlocked' : !stealable(g, T).length ? `${def(topFish(T).uid).name} on top` : ''; };
  const skipWhy = (g, t) => { const T = g.players[t]; return T.skip ? 'Already missing a turn' : T.immune ? 'Just missed a turn' : ''; };
  const stuckWhy = (g, t, id) => (has(g.players[t].stuck, id) ? 'Already got one' : '');
  const nickable = (g, by, t) => {
    const mine = g.players[by].gear.map(idOf), T = g.players[t];
    return [...T.rods.filter(u => idOf(u) !== 'trusty'), ...T.gear.filter(u => !mine.includes(idOf(u)))];
  };
  const undersize = (g, t) => {
    const T = g.players[t], out = [];
    T.line.forEach(l => { if (def(l.uid).cm < 50 && !def(l.uid).junk) out.push({ uid: l.uid, where: 'line' }); });
    const top = topFish(T);
    if (top && !has(T.gear, 'padlock') && length(top) < 50 && !def(top.uid).junk) out.push({ uid: top.uid, where: 'bucket' });
    return out;
  };

  /* ==================================================== what each card does */
  const NOTHING = 'Nobody to use it on';

  /* Options for one card in hand. Returns { options, why } — why explains an unplayable card. */
  function optionsFor(g, p, uid) {
    const P = g.players[p], c = def(uid), id = c.id;
    const yes = (extra = {}) => ({ options: [{ id: `play:${uid}`, act: 'play', uid, ...extra }], why: '' });
    const no = why => ({ options: [], why });
    const choose = list => ({ options: list.map(x => ({ id: `play:${uid}>${x.key}`, act: 'play', uid, ...x })), why: '' });

    if (c.type === 'attack' && g.weather === 'fog') return no('Too foggy for attacks this round');
    if (c.type === 'item' && P.line.some(l => key(l.uid, 'noitems'))) return no('The Sturgeon General says no');

    if (HIT[id]) {
      if (id === 'switcheroo' && !stealable(g, P).length && !(has(P.gear, 'padlock') && topFish(P) && !key(topFish(P).uid, 'sticky')))
        return no('You need a top fish you can swap');
      if (id === 'tangled' && !P.line.some(canLose)) return no('You need a fish on your line');
      const reasons = {};
      const targets = others(g, p).filter(t => { const why = HIT[id](g, p, t); if (why) reasons[t] = why; return !why; });
      const out = targets.length ? choose(targets.map(t => ({ key: t, target: t }))) : no(NOTHING);
      out.reasons = reasons;
      return out;
    }
    if (c.type === 'rod') return yes();
    if (c.type === 'gear') return has(P.gear, id) ? no('You’ve already got one') : yes();

    switch (id) {
      case 'breakfast': return P.plays < g.rules.plays ? no('It has to be your only card this turn') : yes();
      case 'frenemy': case 'worms': case 'beans': case 'sushi': case 'dynamite': case 'lure': case 'frenzy':
        return has(P.buffs, id) ? no('One at a time') : yes();
      case 'forecast': return has(P.buffs, id) ? no('One at a time') : yes();
      case 'plenty': return has(P.gear, 'titanium') ? no('Titanium Line won’t let go') : !P.line.length ? no('No fish to dump') : yes();
      case 'dual': {
        if (P.dual) return no('You’ve only got two hands');
        if (!P.rods.length && !g.rules.starter) return no('You need a rod out first');
        const rods = P.hand.filter(u => def(u).type === 'rod');
        return rods.length ? choose(rods.map(u => ({ key: u, with: u }))) : no('You need another rod in your hand');
      }
      case 'swapmeet': return choose([{ key: 'left', dir: 1 }, { key: 'right', dir: -1 }]);
      case 'bindive': return g.bins.jerk.length ? yes() : no('The bin is empty');
      case 'weighin': return g.players.some(x => x.bucket.length) ? yes() : no('Nobody has landed anything');
      case 'storm': return others(g, p).some(t => fishingIn(g.players[t], 'sea') && canSkip(g.players[t])) ? yes() : no('Nobody else is at Sea');
      case 'nessie': return others(g, p).some(t => canSkip(g.players[t])) ? yes() : no(NOTHING);
      case 'ooze': {
        const waters = ['river', 'sea'].filter(w => g.players.some(x => x.line.some(l => waterOf(l.uid) === w && canLose(l))));
        return waters.length ? choose(waters.map(w => ({ key: w, water: w }))) : no('Nobody has a fish on');
      }
      case 'tale': return topFish(P) ? yes() : no('You need a landed fish first');
      case 'yeahnah': case 'noyou': case 'stick': case 'eye': return no('Save it for when it isn’t your turn');
      default: return yes();
    }
  }
  function playOptions(g, p) {
    const options = [], blocked = {}, reasons = {};
    for (const uid of g.players[p].hand) {
      const r = optionsFor(g, p, uid);
      options.push(...r.options);
      if (r.why) blocked[uid] = r.why;
      if (r.reasons) reasons[uid] = r.reasons;
    }
    for (const uid of g.players[p].hand) options.push({ id: `bin:${uid}`, act: 'bin', uid });
    options.push({ id: 'done', act: 'done' });
    return { options, blocked, reasons };
  }

  function* skipCard(g, by, uid, opt) {
    const h = yield* aim(g, uid, by, opt.target);
    if (h) addSkip(g, h.target, uid, h.by);
  }
  function* stickCard(g, by, uid, opt) {
    const h = yield* aim(g, uid, by, opt.target);
    if (!h) return;
    unstage(g);
    g.players[h.target].stuck.push(uid);
    emit(g, 'stick', { p: h.target, uid, by: h.by });
  }
  function* buffCard(g, p, uid) {
    unstage(g);
    g.players[p].buffs.push(uid);
    emit(g, 'buff', { p, uid });
  }

  const PLAY = {
    /* items */
    worms: buffCard, beans: buffCard, sushi: buffCard, lure: buffCard, dynamite: buffCard, frenzy: buffCard, forecast: buffCard,
    *breakfast(g, p, uid) { g.players[p].plays = 0; yield* buffCard(g, p, uid); },
    *frenemy(g, p, uid) { clearStuck(g, p, 'frenemy'); yield* buffCard(g, p, uid); },

    /* actions */
    *plenty(g, p) {
      const P = g.players[p];
      let l = P.line[0];
      if (P.line.length > 1) {
        const a = yield { kind: 'letgo', player: p,
          options: P.line.map(x => ({ id: `letgo:${x.uid}`, act: 'letgo', uid: x.uid, tugs: x.tugs })) };
        l = P.line.find(x => x.uid === a.uid);
      }
      drop(P.line, l);
      release(g, l.uid);
      emit(g, 'dump', { p, uid: l.uid });
      yield* cast(g, p);
    },
    *dual(g, p, uid, opt) {
      const P = g.players[p];
      unstage(g);
      drop(P.hand, opt.with);
      P.dual = uid;
      P.rods.push(opt.with);
      emit(g, 'equip', { p, uid: opt.with, dual: true });
      yield* cast(g, p);
    },
    *swapmeet(g, p, uid, opt) {
      const n = count(g), hands = g.players.map(P => P.hand);
      g.players.forEach(P => { P.hand = hands[seat(g, P.i - opt.dir)]; });
      emit(g, 'swaphands', { p, dir: opt.dir, n });
    },
    *baitshop(g, p) { draw(g, p, 3, 'baitshop'); },
    *bindive(g, p) {
      const seen = new Set();
      const uids = g.bins.jerk.filter(u => !seen.has(idOf(u)) && seen.add(idOf(u)));
      const a = yield { kind: 'bindive', player: p, options: uids.map(u => ({ id: `take:${u}`, act: 'take', uid: u })) };
      drop(g.bins.jerk, a.uid);
      g.players[p].hand.push(a.uid);
      emit(g, 'take', { p, uid: a.uid, from: 'bin' });
    },
    *weighin(g, p, uid) {
      const inIt = [p, ...others(g, p)].filter(i => g.players[i].bucket.length);
      for (const i of inIt) {
        const tale = find(g.players[i].hand, 'tale');
        if (!tale) continue;
        const a = yield { kind: 'react', player: i, by: p, card: uid, contest: true,
          options: [{ id: `react:${tale}`, act: 'react', uid: tale }, { id: 'cop', act: 'cop' }] };
        if (a.act === 'react') tellTale(g, i, tale, true);
      }
      yield* contest(g, uid, inIt.map(i => ({ p: i, cm: length(topFish(g.players[i])), uid: topFish(g.players[i]).uid })));
    },
    *sizematters(g, p, uid) {
      const all = [p, ...others(g, p)];
      for (const i of all) {
        const ext = find(g.players[i].hand, 'extension');
        if (!ext || has(g.players[i].gear, 'extension')) continue;
        const a = yield { kind: 'react', player: i, by: p, card: uid, contest: true,
          options: [{ id: `react:${ext}`, act: 'react', uid: ext }, { id: 'cop', act: 'cop' }] };
        if (a.act === 'react') { drop(g.players[i].hand, ext); equipGear(g, i, ext); }
      }
      yield* contest(g, uid, all.map(i => ({ p: i, cm: rodLength(g, i), uid: g.players[i].rods[0] || null })));
    },
    *comp(g, p, uid) { unstage(g); g.middle.push(uid); emit(g, 'middle', { p, uid }); },
    *nessie(g, p, uid) {
      const left = yield* sweep(g, uid, p, others(g, p).filter(t => canSkip(g.players[t])));
      if (!left.length) return;
      const rolls = left.map(t => { const die = d6(g); return { p: t, die, hit: die <= 3 }; });
      emit(g, 'grouproll', { uid, rolls });
      rolls.filter(r => r.hit).forEach(r => addSkip(g, r.p, uid, p));
    },

    /* attacks */
    tealpeace: skipCard, heatstroke: skipCard, gator: skipCard,
    sunburn: stickCard, billy: stickCard, fairy: stickCard, slippery: stickCard, onetoomany: stickCard,
    *snip(g, p, uid, opt) {
      const h = yield* aim(g, uid, p, opt.target);
      if (h) for (const l of g.players[h.target].line.filter(canLose)) loseFish(g, h.target, l, 'snip', h.by);
    },
    *finish(g, p, uid, opt) {
      const h = yield* aim(g, uid, p, opt.target);
      if (!h) return;
      const T = g.players[h.target], B = g.players[h.by];
      const l = yield* pickLine(g, h.by, T.line.filter(canLose));
      drop(T.line, l);
      while (B.line.length >= capacity(B) && B.line.some(canLose)) loseFish(g, h.by, B.line.find(canLose), 'finish');
      if (B.line.length >= capacity(B)) loseFish(g, h.by, B.line[0], 'finish');
      B.line.push(l);
      T.stats.lost++; B.stats.stolen++;
      emit(g, 'stealline', { from: h.target, to: h.by, uid: l.uid, tugs: l.tugs });
    },
    *tangled(g, p, uid, opt) {
      const h = yield* aim(g, uid, p, opt.target);
      if (!h) return;
      const A = g.players[h.by], T = g.players[h.target];
      const mine = A.line.find(canLose), theirs = T.line.find(canLose);
      const w = yield* rollOff(g, [h.by, h.target], 'tangled');
      const a = yield { kind: 'untangle', player: w, by: h.by, target: h.target,
        options: [mine, theirs].map(l => ({ id: `mine:${l.uid}`, act: 'mine', uid: l.uid, tugs: l.tugs })) };
      const holds = w === h.by ? mine : theirs;
      if (a.uid === holds.uid) { emit(g, 'untangle', { p: w, uid: a.uid, swapped: false }); return; }
      A.line[A.line.indexOf(mine)] = theirs;
      T.line[T.line.indexOf(theirs)] = mine;
      emit(g, 'untangle', { p: w, uid: a.uid, swapped: true, by: h.by, target: h.target });
    },
    *switcheroo(g, p, uid, opt) {
      const h = yield* aim(g, uid, p, opt.target);
      if (h) yield* swapTops(g, h.by, h.target);
    },
    *raid(g, p, uid, opt) {
      const h = yield* aim(g, uid, p, opt.target);
      if (!h) return;
      const w = yield* rollOff(g, [h.by, h.target], 'raid');
      if (w !== h.by) { emit(g, 'raidfail', { p: h.by, target: h.target }); return; }
      const f = yield* pickLanded(g, h.by, h.target);
      drop(g.players[h.target].bucket, f);
      g.players[h.by].bucket.push(f);
      g.players[h.target].stats.robbed++; g.players[h.by].stats.stolen++;
      emit(g, 'stealfish', { from: h.target, to: h.by, uid: f.uid, brags: brags(f) });
    },
    *nicked(g, p, uid, opt) {
      const h = yield* aim(g, uid, p, opt.target);
      if (!h) return;
      const list = nickable(g, h.by, h.target);
      const a = yield { kind: 'nick', player: h.by, target: h.target, options: list.map(u => ({ id: `nick:${u}`, act: 'nick', uid: u })) };
      g.players[h.target].stats.robbed++; g.players[h.by].stats.stolen++;
      emit(g, 'nick', { from: h.target, to: h.by, uid: a.uid });
      if (def(a.uid).type === 'rod') {
        const T = g.players[h.target];
        drop(T.rods, a.uid);
        if (T.dual) { toBin(g, T.dual); T.dual = null; }
        yield* equipRod(g, h.by, a.uid);
        yield* trimLine(g, h.target);
        if (h.by === g.active) yield* cast(g, h.by);
      } else {
        drop(g.players[h.target].gear, a.uid);
        equipGear(g, h.by, a.uid);
      }
    },
    *storm(g, p, uid) {
      const at = others(g, p).filter(t => fishingIn(g.players[t], 'sea') && canSkip(g.players[t]));
      const left = yield* sweep(g, uid, p, at);
      left.forEach(t => addSkip(g, t, uid, p));
    },
    *shark(g, p, uid, opt) {
      const h = yield* aim(g, uid, p, opt.target);
      if (!h) return;
      const T = g.players[h.target];
      const options = [];
      if (T.line.some(canLose)) options.push({ id: 'shark:fish', act: 'fish' });
      if (canSkip(T)) options.push({ id: 'shark:skip', act: 'skip' });
      const a = options.length > 1 ? yield { kind: 'shark', player: h.target, by: h.by, options } : options[0];
      if (a.act === 'fish') { for (const l of T.line.filter(canLose)) loseFish(g, h.target, l, 'shark', h.by); }
      else addSkip(g, h.target, uid, h.by);
    },
    *mermaid(g, p, uid, opt) {
      const h = yield* aim(g, uid, p, opt.target);
      if (!h) return;
      const n = g.players[h.target].line.reduce((s, l) => s + (waterOf(l.uid) === 'sea' ? l.tugs : 0), 0);
      g.players[h.target].line.forEach(l => { if (waterOf(l.uid) === 'sea') l.tugs = 0; });
      emit(g, 'untug', { p: h.target, n, how: 'mermaid', by: h.by });
    },
    *ooze(g, p, uid, opt) {
      const at = g.players.filter(P => P.line.some(l => waterOf(l.uid) === opt.water && canLose(l))).map(P => P.i);
      const left = yield* sweep(g, uid, p, at.filter(t => t !== p));
      emit(g, 'ooze', { water: opt.water, p });
      for (const t of [...(at.includes(p) ? [p] : []), ...left])
        for (const l of g.players[t].line.filter(x => waterOf(x.uid) === opt.water && canLose(x))) loseFish(g, t, l, 'ooze', p);
    },
    *officer(g, p, uid, opt) {
      const h = yield* aim(g, uid, p, opt.target);
      if (!h) return;
      const T = g.players[h.target];
      for (const f of undersize(g, h.target)) {
        if (f.where === 'line') loseFish(g, h.target, T.line.find(l => l.uid === f.uid), 'officer', h.by);
        else {
          const b = T.bucket.pop();
          b.tales.forEach(u => toBin(g, u));
          toBin(g, b.uid);
          T.stats.robbed++;
          emit(g, 'confiscate', { p: h.target, uid: b.uid, by: h.by, brags: brags(b) });
        }
      }
    },
    *inspector(g, p, uid, opt) {
      const h = yield* aim(g, uid, p, opt.target);
      if (!h) return;
      const T = g.players[h.target];
      const options = [];
      if (T.gear.length) options.push({ id: 'inspect:gear', act: 'gear', uids: [...T.gear] });
      if (T.hand.length) options.push({ id: 'inspect:hand', act: 'hand', uids: [...T.hand] });
      if (!options.length) return;
      const a = options.length > 1 ? yield { kind: 'inspect', player: h.target, by: h.by, options } : options[0];
      const gone = a.act === 'gear' ? T.gear.splice(0) : T.hand.splice(0);
      gone.forEach(u => toBin(g, u));
      emit(g, 'discard', { p: h.target, uids: gone, why: a.act === 'gear' ? 'inspectgear' : 'inspecthand', by: h.by });
    },
    *seagulls(g, p, uid, opt) {
      const h = yield* aim(g, uid, p, opt.target);
      if (!h) return;
      const T = g.players[h.target], got = [];
      for (let i = 0; i < 2 && T.hand.length; i++) got.push(T.hand.splice(Math.floor(rnd(g) * T.hand.length), 1)[0]);
      g.players[h.by].hand.push(...got);
      emit(g, 'seagulls', { from: h.target, to: h.by, uids: got });
    },
    *tale(g, p, uid) { tellTale(g, p, uid, false); },
  };

  function tellTale(g, p, uid, asReaction) {
    const P = g.players[p];
    if (asReaction) { drop(P.hand, uid); P.stats.reactions++; } else unstage(g);
    const f = topFish(P);
    f.tales.push(uid);
    emit(g, 'tale', { p, uid, fish: f.uid, cm: length(f) });
    if (asReaction) draw(g, p, 1, 'reaction');
  }
  function* pickLine(g, p, list) {
    if (list.length === 1) return list[0];
    const a = yield { kind: 'pickline', player: p, options: list.map(l => ({ id: `pick:${l.uid}`, act: 'pick', uid: l.uid, tugs: l.tugs })) };
    return list.find(l => l.uid === a.uid);
  }
  function* pickLanded(g, p, t) {
    const list = stealable(g, g.players[t]);
    if (list.length === 1) return list[0];
    const a = yield { kind: 'picklanded', player: p, target: t, options: list.map(f => ({ id: `pick:${f.uid}`, act: 'pick', uid: f.uid })) };
    return list.find(f => f.uid === a.uid);
  }
  function* swapTops(g, a, b) {
    const A = g.players[a], B = g.players[b];
    const mine = topFish(A), theirs = yield* pickLanded(g, a, b);
    A.bucket[A.bucket.indexOf(mine)] = theirs;
    B.bucket[B.bucket.indexOf(theirs)] = mine;
    A.stats.stolen++; B.stats.robbed++;
    emit(g, 'swapfish', { a, b, gave: mine.uid, got: theirs.uid });
  }
  function* contest(g, uid, entries) {
    const best = Math.max(...entries.map(e => e.cm));
    const tied = entries.filter(e => e.cm === best).map(e => e.p);
    emit(g, 'contest', { uid, entries, tied: tied.length > 1 });
    const w = tied.length > 1 ? yield* rollOff(g, tied, idOf(uid)) : tied[0];
    unstage(g);
    g.players[w].trophies.push(uid);
    emit(g, 'trophy', { p: w, uid });
  }

  function* playCard(g, p, opt) {
    const uid = opt.uid, c = def(uid), P = g.players[p];
    drop(P.hand, uid);
    g.stage = { uid, by: p, target: opt.target === undefined ? null : opt.target };
    emit(g, 'play', { p, uid, target: opt.target, water: opt.water, dir: opt.dir });
    if (c.type === 'rod') { unstage(g); yield* equipRod(g, p, uid); yield* cast(g, p); }
    else if (c.type === 'gear') { unstage(g); equipGear(g, p, uid); }
    else yield* PLAY[c.id](g, p, uid, opt);
    if (g.stage) { unstage(g); toBin(g, uid); emit(g, 'binned', { uid }); }
    checkWin(g);
  }

  /* ============================================================== fishing */
  function* cast(g, p) {
    const P = g.players[p];
    while (P.line.length < capacity(P)) {
      const waters = ['river', 'sea'].filter(w => g.decks[w].length + g.bins[w].length);
      if (!waters.length) return;
      const a = yield { kind: 'cast', player: p, options: waters.map(w => {
        const pool = dicePool(g, p, { water: w });
        return { id: `cast:${w}`, act: 'cast', water: w, dice: pool ? pool.n : 0 };
      }) };
      let uid = drawFrom(g, a.water);
      if (has(P.gear, 'finder') || perk(g, p, 'pam')) {
        const second = drawFrom(g, a.water);
        if (second) {
          g.peek = [uid, second];
          emit(g, 'peek', { p, uids: [...g.peek], water: a.water });
          const b = yield { kind: 'keep', player: p, options: g.peek.map(u => ({ id: `keep:${u}`, act: 'keep', uid: u })) };
          const other = b.uid === uid ? second : uid;
          uid = b.uid;
          g.peek = [];
          release(g, other);
        }
      }
      P.line.push({ uid, tugs: 0 });
      emit(g, 'cast', { p, uid, water: a.water });
      if (idOf(uid) === 'dogfish') {
        for (const Q of g.players) for (const l of Q.line.filter(x => idOf(x.uid) === 'catfish')) loseFish(g, Q.i, l, 'dogfish', p);
      }
    }
  }

  const LAND = {
    *spawn(g, p) { g.again = true; },
    *mullet(g, p) { draw(g, p, 1, 'mullet'); },
    *bottle(g, p) { draw(g, p, 3, 'bottle'); },
    *hoki(g, p) { g.dir *= -1; emit(g, 'reverse', { p, dir: g.dir }); },
    *bass(g, p) { for (const t of others(g, p)) dropRandom(g, t, 1, 'bass'); },
    *browntrout(g, p, uid) {
      const ts = others(g, p).filter(t => canSkip(g.players[t]));
      if (!ts.length) return;
      const a = yield { kind: 'lob', player: p, uid, options: ts.map(t => ({ id: `at:${t}`, act: 'at', target: t })) };
      emit(g, 'lob', { p, uid, target: a.target });
      const h = yield* aim(g, uid, p, a.target);
      if (h) addSkip(g, h.target, uid, h.by);
    },
    *crabs(g, p, uid) {
      const a = yield { kind: 'crabs', player: p, uid, options: others(g, p).map(t => ({ id: `at:${t}`, act: 'at', target: t })) };
      const h = yield* aim(g, uid, p, a.target);
      if (!h || h.target === p) { emit(g, 'crabs', { from: p, to: p, uid }); return; }
      const P = g.players[p], f = P.bucket.find(x => x.uid === uid);
      drop(P.bucket, f);
      g.players[a.target].bucket.push(f);
      emit(g, 'crabs', { from: p, to: a.target, uid });
    },
    *squid(g, p, uid) {
      const ts = others(g, p).filter(t => !HIT.squid(g, p, t));
      if (!ts.length) return;
      const a = yield { kind: 'squid', player: p, uid,
        options: [...ts.map(t => ({ id: `at:${t}`, act: 'at', target: t })), { id: 'no', act: 'no' }] };
      if (a.act === 'no') return;
      const h = yield* aim(g, uid, p, a.target);
      if (h) yield* swapTops(g, p, a.target);
    },
    *trolley(g, p) {
      const seen = new Set();
      const uids = g.bins.jerk.filter(u => def(u).type === 'gear' && !seen.has(idOf(u)) && seen.add(idOf(u)));
      if (!uids.length) return;
      const a = yield { kind: 'trolley', player: p, options: [...uids.map(u => ({ id: `take:${u}`, act: 'take', uid: u })), { id: 'no', act: 'no' }] };
      if (a.act === 'no') return;
      drop(g.bins.jerk, a.uid);
      g.players[p].hand.push(a.uid);
      emit(g, 'take', { p, uid: a.uid, from: 'bin' });
    },
    *boot(g, p) {
      const P = g.players[p];
      if (P.bucket.filter(f => idOf(f.uid) === 'boot').length !== 2 || has(P.gear, 'gumboots')) return;
      const from = [];
      for (const t of others(g, p)) if (has(g.players[t].gear, 'gumboots')) from.push({ id: `boots:${t}`, act: 'boots', target: t });
      if (has(g.bins.jerk, 'gumboots')) from.push({ id: 'boots:bin', act: 'boots', zone: 'bin' });
      if (has(g.decks.jerk, 'gumboots')) from.push({ id: 'boots:deck', act: 'boots', zone: 'deck' });
      if (!from.length) return;
      const a = from.length > 1 ? yield { kind: 'boots', player: p, options: from } : from[0];
      const list = a.zone === 'bin' ? g.bins.jerk : a.zone === 'deck' ? g.decks.jerk : g.players[a.target].gear;
      const uid = find(list, 'gumboots');
      drop(list, uid);
      if (a.zone === 'deck') shuffle(g, g.decks.jerk);
      emit(g, 'boots', { p, uid, from: a.target === undefined ? null : a.target, zone: a.zone || null });
      equipGear(g, p, uid);
    },
  };

  function* land(g, p, l) {
    const P = g.players[p], c = def(l.uid);
    drop(P.line, l);
    P.bucket.push({ uid: l.uid, tales: [] });
    P.stats.landed++;
    if (c.cm > P.stats.biggest) { P.stats.biggest = c.cm; P.stats.biggestUid = l.uid; }
    emit(g, 'land', { p, uid: l.uid, brags: c.brags });
    clearStuck(g, p, 'land', u => !ONE_TURN.has(idOf(u)));
    if (c.cm >= 60 && g.middle.length) {
      for (const u of g.middle.splice(0)) { P.trophies.push(u); emit(g, 'trophy', { p, uid: u, fish: l.uid }); }
    }
    if (LAND[c.id]) yield* LAND[c.id](g, p, l.uid);
    checkWin(g);
  }

  function* rerolls(g, p, dice, used) {
    const P = g.players[p];
    const ask = function* (source, options) {
      const a = yield { kind: 'reroll', player: p, source, dice: [...dice], options: [...options, { id: 'rr:none', act: 'keep' }] };
      if (a.act === 'keep') return;
      const idx = dice.map((d, i) => (a.which.includes(d) ? i : -1)).filter(i => i >= 0);
      idx.forEach(i => { dice[i] = d6(g); });
      emit(g, 'reroll', { p, dice: [...dice], idx, source });
      used.add(source);
    };
    let f = faces(dice);
    if (has(P.rods, 'myfirst') && !used.has('myfirst') && f.flops) yield* ask('myfirst', [{ id: 'rr:flops', act: 'reroll', which: [2, 3], n: f.flops }]);
    f = faces(dice);
    if (has(P.buffs, 'lure') && !used.has('lure') && f.flops + f.snaps) {
      const o = [];
      if (f.flops && f.snaps) o.push({ id: 'rr:all', act: 'reroll', which: [1, 2, 3], n: f.flops + f.snaps });
      if (f.snaps) o.push({ id: 'rr:snaps', act: 'reroll', which: [1], n: f.snaps });
      if (f.flops) o.push({ id: 'rr:flops', act: 'reroll', which: [2, 3], n: f.flops });
      yield* ask('lure', o);
    }
  }

  /* Enough Snaps and something has to go. Returns true if anything broke. */
  function* breakage(g, p, snaps, limit, pressed) {
    if (snaps < limit) return false;
    const P = g.players[p];
    const boom = has(P.buffs, 'dynamite');
    if (P.rods.length && P.rods.every(u => idOf(u) === 'stiff') && !boom) { emit(g, 'held', { p, snaps }); return false; }
    P.stats.breaks++;
    emit(g, 'snap', { p, snaps, boom });
    if (boom) {
      const stick = find(P.buffs, 'dynamite');
      drop(P.buffs, stick); toBin(g, stick);
      for (const l of P.line.filter(canLose)) loseFish(g, p, l, 'dynamite');
      for (const u of [...P.rods]) yield* loseRod(g, p, u, 'dynamite');
      for (const u of [...P.gear]) loseGear(g, p, u, 'dynamite');
      return true;
    }
    const rods = P.rods.filter(u => idOf(u) !== 'stiff');
    const fish = P.line.filter(canLose);
    const options = rods.map(u => ({ id: `break:${u}`, act: 'rod', uid: u }));
    if (fish.length) options.push({ id: 'break:fish', act: 'fish', uids: fish.map(l => l.uid) });
    if (!options.length) { emit(g, 'nothingbroke', { p }); return true; }
    /* Greed: snapping on One More Cast can cost more than an ordinary snap. */
    if (pressed && g.rules.greed === 'both') {
      for (const l of fish) loseFish(g, p, l, 'snap');
      for (const u of rods) yield* loseRod(g, p, u, 'snap');
      return true;
    }
    if (pressed && g.rules.greed === 'left' && options.length > 1) {
      const a = yield { kind: 'break', player: seat(g, p + 1), victim: p, snaps, options };
      if (a.act === 'fish') for (const l of fish) loseFish(g, p, l, 'snap', seat(g, p + 1));
      else yield* loseRod(g, p, a.uid, 'snap', seat(g, p + 1));
      return true;
    }
    const rule = g.rules.snap;
    let pick = options[0];
    if (rule === 'fish') pick = options.find(o => o.act === 'fish');
    else if (options.length > 1 && (rule === 'choice' || rods.length > 1)) {
      const list = rule === 'choice' ? options : options.filter(o => o.act === 'rod');
      pick = list.length > 1 ? yield { kind: 'break', player: p, victim: p, snaps, options: list } : list[0];
    }
    if (!pick) { emit(g, 'nothingbroke', { p }); return true; }
    if (pick.act === 'fish') for (const l of fish) loseFish(g, p, l, 'snap');
    else yield* loseRod(g, p, pick.uid, 'snap');
    return true;
  }

  function* flopCheck(g, p, flops) {
    if (flops < 2) return;
    const P = g.players[p];
    const harpoon = find(P.rods, 'harpoon'), box = find(P.gear, 'baitbox');
    if (harpoon) yield* loseRod(g, p, harpoon, 'flops');
    if (box) loseGear(g, p, box, 'flops');
  }

  function* reel(g, p, { free = false } = {}) {
    const P = g.players[p];
    const used = new Set();
    let pressed = 0, snapsSoFar = 0, tired = 0, ready = true;
    for (;;) {
      if (!P.line.length) { if (free) return; yield* cast(g, p); }
      if (!P.line.length) return;                                    // both decks are dry
      const pool = dicePool(g, p, { tired, pressed: pressed && g.rules.press === 'once' });
      if (!pool) { emit(g, 'norod', { p }); return; }
      const limit = snapLimit(g, p, pressed);
      if (ready) yield { kind: 'roll', player: p, pool, limit, free, options: [{ id: 'roll', act: 'roll' }] };

      const dice = rollDice(g, pool.n);
      P.stats.rolls++;
      emit(g, 'roll', { p, dice: [...dice], pool, limit, pressed });
      yield* rerolls(g, p, dice, used);
      const f = faces(dice);
      if (g.weather === 'biting') f.tugs++;
      P.stats.tugs += f.tugs; P.stats.snaps += f.snaps;
      snapsSoFar = g.rules.press === 'endless' ? snapsSoFar + f.snaps : f.snaps;
      emit(g, 'result', { p, dice: [...dice], ...f, snapsSoFar, limit });

      g.again = false;
      const landed = [];
      if (f.tugs) {
        P.line.forEach(l => { l.tugs = Math.min(def(l.uid).tugs, l.tugs + f.tugs); });
        emit(g, 'tug', { p, n: f.tugs });
        for (const l of P.line.filter(x => x.tugs >= def(x.uid).tugs)) { landed.push(l.uid); yield* land(g, p, l); }
      } else {
        for (const l of P.line) if (key(l.uid, 'slips') && l.tugs) { const n = l.tugs; l.tugs = 0; emit(g, 'untug', { p, n, how: 'eel' }); }
      }
      const broke = yield* breakage(g, p, snapsSoFar, limit, pressed);
      yield* flopCheck(g, p, f.flops);

      const again = landed.length && (g.again || has(P.buffs, 'frenzy'));
      delete g.again;
      if (again) { emit(g, 'goagain', { p }); snapsSoFar = 0; tired = 0; ready = true; continue; }
      if (landed.length || broke || free || !P.line.length) return;
      if (g.rules.press === 'off' || (g.rules.press === 'once' && pressed)) return;

      const nextTired = g.rules.press === 'endless' ? tired + 1 : 0;
      const nextPool = dicePool(g, p, { tired: nextTired, pressed: g.rules.press === 'once' });
      if (!nextPool || nextPool.raw < 1) return;
      const a = yield { kind: 'again', player: p, pool: nextPool, snapsSoFar: g.rules.press === 'endless' ? snapsSoFar : 0,
        limit: snapLimit(g, p, pressed + 1), options: [{ id: 'again', act: 'again' }, { id: 'stop', act: 'stop' }] };
      if (a.act === 'stop') return;
      pressed++; tired = nextTired; ready = false; P.stats.presses++; P.pressed = true;
      emit(g, 'press', { p, pressed });
    }
  }
  function* freeRoll(g, p) {
    if (g.players[p].line.length) { emit(g, 'freeroll', { p }); yield* reel(g, p, { free: true }); }
  }

  /* ================================================================ turns */
  function* turn(g, p) {
    const P = g.players[p];
    g.phase = 'start';
    P.plays = 0;
    emit(g, 'turn', { p });
    let cards = true, roll = true;
    if (P.skip) {
      P.skip--;
      P.immune = true;
      P.stats.missed++;
      cards = g.rules.skip === 'soft';
      roll = has(P.gear, 'handsfree');
      emit(g, 'skip', { p, uid: P.skipBy, cards, roll, left: P.skip });
      if (!P.skip) P.skipBy = null;
      if (!cards && !roll) return;
    } else P.immune = false;

    g.phase = 'cast';
    if (g.rules.draw === 'first' && cards) draw(g, p, 1, 'turn');
    yield* cast(g, p);

    if (cards && has(P.stuck, 'onetoomany')) { cards = false; emit(g, 'hammered', { p }); }
    if (cards) {
      g.phase = 'play';
      P.plays = g.rules.plays;
      while (P.plays > 0 && P.hand.length) {
        const a = yield { kind: 'play', player: p, plays: P.plays, ...playOptions(g, p) };
        if (a.act === 'done') break;
        P.plays--;
        if (a.act === 'bin') {
          drop(P.hand, a.uid);
          toBin(g, a.uid);
          emit(g, 'discard', { p, uids: [a.uid], why: 'bin' });
          if (perk(g, p, 'dave')) draw(g, p, 1, 'dave');
        } else yield* playCard(g, p, a);
      }
      P.plays = 0;
    }
    if (roll) {
      g.phase = 'reel';
      yield* reel(g, p);
      if (has(P.buffs, 'sushi')) {
        const die = d6(g), sick = die === 1;
        emit(g, 'sushi', { p, die, sick });
        if (sick && !P.skip) addSkip(g, p, find(P.buffs, 'sushi'), p);
      }
    }
    endTurn(g, p);
  }

  function endTurn(g, p) {
    const P = g.players[p];
    g.phase = 'end';
    clearStuck(g, p, 'turn', u => ONE_TURN.has(idOf(u)));
    const beans = find(P.buffs, 'beans');
    P.buffs.filter(u => u !== beans).forEach(u => toBin(g, u));
    P.buffs = [];
    if (beans) {
      const t = nextSeat(g, p);
      g.players[t].stuck.push(beans);
      emit(g, 'smell', { p: t, uid: beans, by: p });
    }
    /* One More Cast can cost you cards: too busy fishing to restock */
    const short = P.pressed ? { one: 1, all: 99 }[g.rules.toll] || 0 : 0;
    P.pressed = false;
    if (g.rules.draw === 'refill') draw(g, p, handSize(g, p) - P.hand.length - short, 'refill');
    emit(g, 'endturn', { p });
  }

  function* run(g) {
    try {
      for (const d of ['jerk', 'river', 'sea']) shuffle(g, g.decks[d]);
      for (const P of g.players) for (let i = 0; i < g.rules.hand; i++) P.hand.push(drawFrom(g, 'jerk'));
      emit(g, 'deal');
      for (;;) {
        g.round = Math.floor(g.turn / count(g)) + 1;
        if (g.turn % count(g) === 0) {
          if (g.rules.end === 'derby' && g.round > g.rules.rounds) finish(g);
          g.players.forEach(P => P.stats.history.push(score(g, P.i)));
          if (g.rules.weather) { g.weather = Rules.WEATHER[d6(g) - 1].id; emit(g, 'weather', { id: g.weather }); }
          else emit(g, 'round', { round: g.round });
        }
        yield* turn(g, g.active);
        g.turn++;
        if (g.lastCalls !== null && --g.lastCalls <= 0) finish(g);
        g.active = nextSeat(g, g.active);
      }
    } catch (e) {
      if (e !== OVER) throw e;
    }
    g.players.forEach(P => P.stats.history.push(score(g, P.i)));
    emit(g, 'win', { p: g.winner });
  }

  /* ============================================================ the wrapper */
  class Game {
    /* setup: { seed, rules, players: [{ name, jerk }], first, poker }
       poker: also ask players who hold no reaction, so nobody can tell what's in a hand. */
    constructor(setup, history = []) {
      this.setup = setup;
      this.history = [];
      this.events = [];
      this.quiet = false;
      this.g = create(setup);
      Object.defineProperty(this.g, 'out', { enumerable: false, value: (type, data) => this.record(type, data) });
      Object.defineProperty(this.g, 'poker', { enumerable: false, value: !!setup.poker });
      this.quiet = history.length > 0;
      this.flow = run(this.g);
      this.step();
      for (const id of history) this.choose(id);
      this.quiet = false;
    }
    record(type, data) {
      if (!this.quiet) this.events.push({ type, ...data, state: snapshot(this.g) });
    }
    step(answer) {
      const r = this.flow.next(answer);
      this.decision = r.done ? null : r.value;
    }
    choose(id) {
      if (!this.decision) throw new Error('The game is over');
      const opt = this.decision.options.find(o => o.id === id);
      if (!opt) throw new Error(`"${id}" is not an option for ${this.decision.kind}`);
      this.history.push(id);
      this.step(opt);
    }
    takeEvents() { return this.events.splice(0); }
    get over() { return this.decision === null; }
    get state() { return this.g; }
    save() { return { v: VERSION, setup: this.setup, history: [...this.history] }; }
    static load(save) {
      if (!save || save.v !== VERSION) throw new Error('That save is from an older version of the game');
      return new Game(save.setup, save.history);
    }
  }
  const snapshot = g => JSON.parse(JSON.stringify(g));

  return {
    VERSION, MAX_DICE, ONE_TURN, Game, snapshot,
    faces, find, has, score, brags, length, topFish, handSize, capacity, fishingIn, rodLength,
    dicePool, snapLimit, stealable, others, nextSeat, rank, canSkip, holdingStick,
  };
})();
