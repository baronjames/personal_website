/* table.js — the game table. Draws whatever state it is given, asks the current player what they want to do,
   and plays back the engine's events one at a time so everyone can follow what just happened.             */

const Table = (() => {
  const { esc } = Dom, E = Engine, { icon, word, chip } = CardUI;
  const idOf = Cards.idOf, def = Cards.def;
  const plural = (n, w) => `${n} ${n === 1 ? w : w === 'die' ? 'dice' : w + 's'}`;

  let game = null, root = null, busy = false, settled = 0, onOver = () => {}, onSave = () => {};
  const v = { g: null, d: null };                      // what is on screen: state and pending decision
  let ui = {};
  const fresh = () => ({ sel: null, tray: null, moods: {}, caption: null, log: [], logOpen: false, overlay: null, curtain: null, seen: null });

  const jerkOf = P => Cards.JERKS.find(j => j.id === P.jerk);
  const colour = i => jerkOf(v.g.players[i]).colour;
  const name = i => esc(v.g.players[i].name);
  const mood = i => (v.g.players[i].skip ? 'out' : ui.moods[i] || 'idle');

  /* ================================================================ lanes */
  const POLE = { bamboo: '#dcc861', stiff: '#c3ced9', long: '#3b3d52', fly: '#ffd23e', biggame: '#e0453b', trusty: '#a87447', myfirst: '#ff8fc0', net: '#b9814d', harpoon: '#7d88a3' };
  const BUCKET = () => CardUI.url('ui:bucket', () => { Kit.begin('bucket'); return Kit.svg(Kit.form(Kit.poly([[8, 12], [92, 12], [80, 92], [20, 92]]), '#5a8fd0', { sw: 6 }) + Kit.form(Kit.box(4, 4, 92, 14, 6), '#7fb0e8', { sw: 6 }), 100, 98); });

  function targets() {
    /* player index -> option id, for whatever is being aimed right now */
    const d = v.d;
    if (!d || busy) return { map: {}, why: {} };
    if (d.kind === 'play' && ui.sel) return { map: Object.fromEntries(d.options.filter(o => o.uid === ui.sel && o.target !== undefined).map(o => [o.target, o.id])), why: d.reasons[ui.sel] || {} };
    if (['crabs', 'lob', 'squid', 'boots'].includes(d.kind)) return { map: Object.fromEntries(d.options.filter(o => o.target !== undefined).map(o => [o.target, o.id])), why: {} };
    return { map: {}, why: {} };
  }

  function lane(i, deepest, aim) {
    const g = v.g, P = g.players[i], n = E.score(g, i), top = E.topFish(P), water = P.line.length ? Cards.waterOf(P.line[0].uid) : '';
    const sea = P.line.some(l => Cards.waterOf(l.uid) === 'sea'), river = P.line.some(l => Cards.waterOf(l.uid) === 'river');
    const who = v.d ? v.d.player : g.active;
    const poles = P.rods.length ? [...P.rods] : ['starter.0'];
    if (P.dual && P.rods.length === 1) poles.push('starter.0');
    const kit = [...P.rods.map(u => chip(u)), ...(P.dual ? [chip(P.dual)] : []), ...P.gear.map(u => chip(u)), ...P.buffs.map(u => chip(u, { cls: 'brief' })), ...P.stuck.map(u => chip(u, { cls: 'nasty' }))];
    const fish = P.line.map((l, k) => {
      const c = def(l.uid), left = c.tugs - l.tugs, [ax, ay] = FishArt.anchor(c.id);
      return `<div class="hooked${P.line.length > 1 ? ' pair' : ''}" data-key="on-${l.uid}" style="--depth:${(left / deepest).toFixed(3)};--ax:${ax.toFixed(3)};--ay:${ay.toFixed(3)};--k:${k}">
        <i class="string"></i><button type="button" class="catch" data-uid="${l.uid}" data-zoom="${l.uid}" data-act="zoom" data-arg="${l.uid}" aria-label="${esc(c.name)}, ${l.tugs} of ${c.tugs} Tugs"><img src="${CardUI.sprite(c.id)}" alt="" draggable="false"></button></div>`;
    }).join('');
    const tags = P.line.map(l => { const c = def(l.uid); return `<div class="tag"><b>${esc(c.name)}</b><span class="pips${c.tugs > 9 ? ' tiny' : ''}">${Array.from({ length: c.tugs }, (_, k) => `<i${k < l.tugs ? ' class="on"' : ''}></i>`).join('')}</span></div>`; }).join('');
    const target = aim.map[i], why = aim.why[i];
    return `<li class="lane${sea && !river ? ' sea' : river && !sea ? ' river' : sea ? ' both' : ''}${i === g.active ? ' active' : ''}${i === who ? ' deciding' : ''}${target ? ' aimed' : ''}${why ? ' safe' : ''}" data-key="lane-${i}" style="--pc:${colour(i)}">
      <div class="rig">
        <div class="plate"><b>${name(i)}</b><span class="brags" title="${n} Brags">${icon('star')}${n}</span></div>
        <div class="perch">
          ${poles.map((u, k) => `<i class="pole" data-key="pole-${k}" style="--rod:${POLE[idOf(u)] || '#9a6a3a'};--k:${k}"></i>`).join('')}
          <button type="button" class="bucket" data-key="bk" data-zone="bucket-${i}" data-act="bucket" data-arg="${i}" aria-label="${name(i)}’s bucket: ${plural(P.bucket.length, 'fish').replace('fishs', 'fish')}">${top ? `<img class="peek" src="${CardUI.sprite(idOf(top.uid))}" alt="" data-uid="${top.uid}">` : ''}<img src="${BUCKET()}" alt=""><span>${P.bucket.length || ''}</span></button>
          <button type="button" class="me" data-key="me" data-act="player" data-arg="${i}" aria-label="${name(i)}"><img src="${CardUI.cutout(P.jerk, mood(i))}" alt="" draggable="false"></button>
          <span class="held" data-key="held" data-zone="hand-${i}" title="${plural(P.hand.length, 'card')} in hand">${icon('hand')}${P.hand.length}</span>
          ${P.skip ? `<span class="miss">Missing ${P.skip > 1 ? '2 turns' : 'a turn'}</span>` : ''}
        </div>
        <div class="board" data-zone="kit-${i}">${kit.map(k => `<span class="nail">${k}</span>`).join('')}${P.trophies.map(u => `<span class="nail">${chip(u, { cls: 'prize' })}</span>`).join('')}</div>
        <div class="drop" data-zone="line-${i}"><div class="deep">${fish}</div>${tags ? `<div class="tags">${tags}</div>` : ''}</div>
      </div>
      ${target ? `<button type="button" class="aim" data-act="choose" data-arg="${target}"><span>${aimWord()} ${name(i)}</span></button>` : why ? `<span class="why">${esc(why)}</span>` : ''}
    </li>`;
  }
  const aimWord = () => {
    if (v.d.kind !== 'play') return { crabs: 'Give to', lob: 'Splat', squid: 'Swap with', boots: 'Take from' }[v.d.kind];
    return { snip: 'Snip', finish: 'Finish off', tangled: 'Tangle', switcheroo: 'Swap with', raid: 'Raid', nicked: 'Rob', shark: 'Feed', gator: 'Feed', officer: 'Inspect', inspector: 'Inspect', seagulls: 'Rob' }[idOf(ui.sel)] || 'Get';
  };

  /* ================================================================= shelf */
  const pile = (kind, d) => {
    const g = v.g, list = kind === 'deck' ? g.decks[d] : g.bins[d], topCard = kind === 'bin' && list[list.length - 1];
    const label = { jerk: 'Jerk', river: 'River', sea: 'Sea' }[d];
    if (kind === 'deck') return `<div class="pile" data-zone="deck-${d}" title="${label} deck: ${list.length} left">${list.length ? CardUI.back(d) : '<div class="slotless"></div>'}<span>${list.length}</span></div>`;
    return `<button type="button" class="pile bin" data-zone="bin-${d}" data-act="bin" data-arg="${d}" title="${label} bin: ${list.length}" aria-label="${label} bin, ${plural(list.length, 'card')}">${topCard ? CardUI.card(topCard) : '<div class="slotless">Bin</div>'}<span>${list.length}</span></button>`;
  };
  function shelf() {
    const g = v.g, w = g.weather && Rules.WEATHER.find(x => x.id === g.weather);
    return `<aside class="shelf" data-key="shelf"><div class="piles">${['river', 'sea', 'jerk'].map(d => `<div class="pair">${pile('deck', d)}${pile('bin', d)}</div>`).join('')}</div>
      <div class="middle" data-zone="middle">${g.middle.map(u => `<button type="button" class="comp" data-act="zoom" data-arg="${u}" data-zoom="${u}">${icon('star')}<span>Fishing Comp: next 60 cm fish wins 3</span></button>`).join('')}${w ? `<p class="sky"><b>${w.name}</b> ${w.text}</p>` : ''}</div>
      <div class="feed" aria-label="What just happened">${logLines(40)}</div></aside>`;
  }
  const logLines = n => ui.log.slice(-n).reverse().map(l => (l.head ? `<p class="head" data-key="l${l.id}">${l.text}</p>` : `<p class="${l.tone || ''}" data-key="l${l.id}">${l.text}</p>`)).join('');

  /* ============================================================ dice and odds */
  const choose = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
  const atLeast = (n, k, p) => { let s = 0; for (let i = Math.max(0, k); i <= n; i++) s += choose(n, i) * p ** i * (1 - p) ** (n - i); return Math.min(1, s); };
  function odds(p, n, limit) {
    const P = v.g.players[p];
    if (!P.line.length) return '';
    const bonus = v.g.weather === 'biting' ? 1 : 0;
    const need = Math.min(...P.line.map(l => def(l.uid).tugs - l.tugs)) - bonus, land = atLeast(n, need, 0.5), snap = atLeast(n, limit, 1 / 6);
    const stiff = P.rods.length && P.rods.every(u => idOf(u) === 'stiff') && !E.has(P.buffs, 'dynamite');
    return `<span class="odds"><span class="ok">Land it ${Math.round(land * 100)}%</span><span class="no">${stiff ? 'Can’t snap' : `Snap ${Math.round(snap * 100)}%`}</span></span>`;
  }
  /* What the dice pool would be if this card were played now. */
  function preview(p, o) {
    const g = E.snapshot(v.g), P = g.players[p], c = def(o.uid);
    if (c.type === 'rod') { P.rods = [o.uid]; P.dual = null; }
    else if (o.with) { P.rods.push(o.with); P.dual = o.uid; }
    else if (c.type === 'gear') { P.gear.push(o.uid); if (c.id === 'hat') P.stuck = P.stuck.filter(u => idOf(u) !== 'sunburn'); if (c.id === 'gumboots') P.stuck = P.stuck.filter(u => idOf(u) !== 'slippery'); }
    else if (c.type === 'item' || c.id === 'forecast') { if (c.id === 'frenemy') P.stuck = []; P.buffs.push(o.uid); }
    else return null;
    const now = E.dicePool(v.g, p), then = E.dicePool(g, p);
    return then && (!now || then.n !== now.n) ? { now: now ? now.n : 0, then: then.n } : null;
  }
  function poolPanel(p) {
    const P = v.g.players[p], pool = E.dicePool(v.g, p), l = P.line[0];
    return `<div class="pool">${P.line.map(x => `<button type="button" class="mine" data-key="mine-${x.uid}" data-hash="${x.uid}/${x.tugs}" data-act="zoom" data-arg="${x.uid}" data-zoom="${x.uid}">${CardUI.card(x.uid, { tugs: x.tugs })}</button>`).join('')}
      <div class="sum"><p><b>${pool ? plural(pool.n, 'die') : 'No rod, no roll'}</b>${l ? '' : ' before casting'}</p>${pool ? `<ul>${pool.parts.map(x => `<li class="${x.n < 0 ? 'minus' : ''}"><b>${x.n > 0 ? '+' : '−'}${Math.abs(x.n)}</b> ${esc(x.label)}</li>`).join('')}</ul>` : ''}</div></div>`;
  }
  function tray() {
    const t = ui.tray;
    if (t.idle) return `<div class="tray idle" data-key="tray-idle">${Array.from({ length: t.idle }, (_, i) => Stage.dieHTML([4, 2, 6, 1, 5, 3][i % 6], { idle: true })).join('')}</div>`;
    const r = t.result;
    return `<div class="tray${r ? ' done' : ''}" data-key="tray-${t.key}">${t.dice.map(x => Stage.dieHTML(x)).join('')}
      <p class="tally" aria-live="polite">${r ? `<b class="tug">${icon('tug')}${plural(r.tugs, 'Tug')}</b><b class="flop">${icon('flop')}${plural(r.flops, 'Flop')}</b><b class="snap">${icon('snap')}${plural(r.snaps, 'Snap')}</b>` : ''}</p></div>`;
  }

  /* =============================================================== prompts
     Each kind of decision becomes { title, sub, buttons, cards }. */
  const btn = (id, label, cls = '') => `<button type="button" class="btn ${cls}" data-act="choose" data-arg="${esc(id)}">${label}</button>`;
  const act = (a, arg, label, cls = '') => `<button type="button" class="btn ${cls}" data-act="${a}" data-arg="${esc(arg)}">${label}</button>`;
  const whoBtn = (id, label, i) => `<button type="button" class="btn who" style="--pc:${colour(i)}" data-act="choose" data-arg="${esc(id)}">${label}</button>`;
  const cardOption = (o, label) => ({ id: o.id, uid: o.uid, label, tugs: o.tugs });

  function prompt(d) {
    const g = v.g, p = d.player, P = g.players[p], me = name(p), opts = d.options, by = d.by !== undefined ? name(d.by) : '';
    const names = o => whoBtn(o.id, name(o.target), o.target);
    switch (d.kind) {
      case 'cast': return { title: `${me}, where are you casting?`, sub: 'River fish are smaller and easier. The Sea pays better, if you’ve got the dice.',
        buttons: opts.map(o => btn(o.id, `${o.water === 'sea' ? 'Sea' : 'River'}<small>${o.dice ? plural(o.dice, 'die') : 'no rod'}</small>`, `water ${o.water}`)).join('') };
      case 'play': {
        const pool = E.dicePool(g, p);
        const go = act('reel', '', pool ? `Reel it in<small>${plural(pool.n, 'die')}</small>` : 'End turn', ui.sel ? 'quiet' : 'primary');
        if (!ui.sel) return { title: `${me}, play or bin ${d.plays === 1 ? 'one card' : `up to ${d.plays} cards`}`, sub: pool ? odds(p, pool.n, E.snapLimit(g, p)) : 'You need a rod before you can roll.', buttons: go };
        const c = def(ui.sel), mine = opts.filter(o => o.uid === ui.sel && o.act === 'play'), bin = btn(`bin:${ui.sel}`, 'Bin it', 'quiet'), back = act('pick', ui.sel, 'Never mind', 'ghost');
        const look = mine.length && preview(p, mine[0]);
        const sub = `${CardUI.rich(c.text)}${look ? ` <span class="shift">${look.now} → ${plural(look.then, 'die')}</span>` : ''}`;
        if (!mine.length) return { title: esc(c.name), sub: `<span class="cant">${esc(d.blocked[ui.sel])}.</span> ${sub}`, buttons: bin + back };
        if (mine[0].target !== undefined) return { title: `${esc(c.name)}${/[!?]$/.test(c.name) ? ' Who’s' : ': who’s'} getting it?`, sub, buttons: mine.map(names).join('') + bin + back };
        if (mine[0].dir) return { title: esc(c.name), sub, buttons: btn(mine[0].id, 'Pass left', 'primary') + btn(mine[1].id, 'Pass right', 'primary') + bin + back };
        if (mine[0].water) return { title: `${esc(c.name)}: where?`, sub, buttons: mine.map(o => btn(o.id, o.water === 'sea' ? 'Sea' : 'River', `water ${o.water}`)).join('') + bin + back };
        if (mine[0].with) return { title: `${esc(c.name)}: with which rod?`, sub, buttons: mine.map(o => btn(o.id, esc(def(o.with).name), 'primary')).join('') + bin + back };
        const swap = c.type === 'rod' && P.rods.length ? `Swap for ${esc(def(P.rods[0]).name)}` : 'Play it';
        return { title: esc(c.name), sub, buttons: btn(mine[0].id, swap, 'primary') + bin + back };
      }
      case 'roll': return { title: d.free ? `${me}, free roll!` : `${me}, reel it in`, sub: odds(p, d.pool.n, d.limit), buttons: btn('roll', `Reel it in<small>${plural(d.pool.n, 'die')}</small>`, 'primary big'), idle: d.pool.n };
      case 'reroll': return { title: d.source === 'lure' ? 'The lure’s still flirting. Reroll?' : 'Do-over? You are only 47.', sub: 'You keep whatever you roll next.', tray: true,
        buttons: opts.map(o => btn(o.id, o.act === 'keep' ? 'Keep it' : { 'rr:all': 'Reroll Flops and Snaps', 'rr:snaps': `Just the ${o.n === 1 ? 'Snap' : 'Snaps'}`, 'rr:flops': o.n === 1 ? 'Reroll the Flop' : 'Reroll the Flops' }[o.id], o.act === 'keep' ? 'quiet' : 'primary')).join('') };
      case 'again': {
        const left = name((p + 1) % g.players.length), endless = g.rules.press === 'endless', bite = d.limit - d.snapsSoFar;
        const cost = P.rods.length || endless ? (g.rules.greed === 'left' ? `${left} picks what breaks` : g.rules.greed === 'both' ? 'you lose rod and fish' : 'something breaks') : 'the fish is gone';
        const missing = g.rules.draw === 'refill' ? { all: 99, one: 1 }[g.rules.toll] || 0 : 0, lost = Math.min(missing, Math.max(0, E.handSize(g, p) - P.hand.length));
        return { title: 'One more cast?', sub: `Roll ${plural(d.pool.n, 'die')}. ${bite <= 1 ? 'Any Snap' : plural(bite, 'Snap')} and ${cost}.${lost ? ` You also miss out on drawing ${plural(lost, 'card')}.` : ''} ${odds(p, d.pool.n, Math.max(1, bite))}`, tray: true, buttons: btn('again', 'One more cast!', 'primary big') + btn('stop', 'Nah, I’m good', 'quiet') };
      }
      case 'react': {
        const c = def(d.card), rs = opts.filter(o => o.act === 'react');
        if (d.contest) return { title: c.id === 'weighin' ? `${me}, care to exaggerate?` : `${me}, need a bit more length?`, sub: c.id === 'weighin' ? 'Tall Tale adds 100 cm to your top fish, and it’s worth a Brag for good.' : 'Slap your Rod Extension on now, for free: +150 cm.', cards: rs.map(o => cardOption(o, 'Do it')), buttons: btn('cop', 'Play it straight', 'quiet') };
        return { title: `${me}, ${by} is playing ${esc(c.name)}${d.group ? ' on everyone' : ' on you'}`, sub: CardUI.rich(c.text), versus: d.card, cards: rs.map(o => cardOption(o, 'Play it')), buttons: btn('cop', 'Cop it', rs.length ? 'quiet' : 'primary') };
      }
      case 'break': return { title: d.victim === p ? `Something’s gotta give, ${me}` : `${name(d.victim)} got greedy. ${me}, what do they lose?`, sub: d.victim === p ? 'Pick what you’re losing.' : 'Your call. Be fair. Or don’t.', tray: true,
        cards: opts.map(o => (o.act === 'fish' ? { id: o.id, uid: o.uids[0], label: o.uids.length > 1 ? 'Lose both fish' : 'Lose the fish', tugs: g.players[d.victim].line[0].tugs } : cardOption(o, 'Break the rod'))) };
      case 'keep': return { title: `${me}, which one do you want?`, sub: 'The other one goes in the bin.', cards: opts.map(o => cardOption(o, 'Keep this one')) };
      case 'letgo': return { title: `${me}, which fish are you letting go?`, sub: 'One line, one fish.', cards: opts.map(o => cardOption(o, 'Let it go')) };
      case 'pickline': return { title: `${me}, which one are you taking?`, sub: '', cards: opts.map(o => cardOption(o, 'Take it')) };
      case 'picklanded': return { title: `${me}, take your pick`, sub: `Out of ${name(d.target)}’s bucket.`, cards: opts.map(o => cardOption(o, 'This one')) };
      case 'untangle': return { title: `${me} sorts out the lines`, sub: 'Pick the fish you want. Tugs come with it.', cards: opts.map(o => cardOption(o, 'Mine')) };
      case 'nick': return { title: `${me}, what are you nicking off ${name(d.target)}?`, sub: 'It goes straight into play in front of you.', cards: opts.map(o => cardOption(o, 'Nick it')) };
      case 'bindive': return { title: `${me} is in the bin up to the waist`, sub: 'Take any one card into your hand.', cards: opts.map(o => cardOption(o, 'Take it')) };
      case 'trolley': return { title: `${me}, there’s gear in the trolley`, sub: 'Take one from the bin into your hand.', cards: opts.filter(o => o.uid).map(o => cardOption(o, 'Take it')), buttons: btn('no', 'Leave it', 'quiet') };
      case 'shark': return { title: `${me}, the shark wants something`, sub: 'Give it the fish, or miss a turn while it chews on you.', buttons: opts.map(o => btn(o.id, o.act === 'fish' ? 'Give it the fish' : 'Miss a turn', 'primary')).join('') };
      case 'inspect': return { title: `${me}, the inspector is not impressed`, sub: 'Bin all your gear, or your whole hand.', buttons: opts.map(o => btn(o.id, o.act === 'gear' ? `Bin my gear (${o.uids.length})` : `Bin my hand (${o.uids.length})`, 'primary')).join('') };
      case 'crabs': return { title: `${me}, who gets the crabs?`, sub: 'They’re worth −2 Brags. Sharing is caring.', cards: [{ uid: d.uid }], buttons: opts.map(names).join('') };
      case 'lob': return { title: `${me}, who’s getting hit with this?`, sub: 'They miss a turn having a wash.', cards: [{ uid: d.uid }], buttons: opts.map(names).join('') };
      case 'squid': return { title: `${me}, swap your squid for whose top fish?`, sub: 'Quid pro quo. Or don’t.', cards: [{ uid: d.uid }], buttons: opts.filter(o => o.target !== undefined).map(o => whoBtn(o.id, `${name(o.target)}<small>${esc(def(E.topFish(g.players[o.target]).uid).name)}</small>`, o.target)).join('') + btn('no', 'Keep the squid', 'quiet') };
      case 'boots': return { title: `${me} has a matching pair!`, sub: 'Where are your Gumboots coming from?', buttons: opts.map(o => (o.target !== undefined ? whoBtn(o.id, `${name(o.target)}’s feet`, o.target) : btn(o.id, o.zone === 'bin' ? 'The bin' : 'The deck', 'quiet'))).join('') };
      default: return { title: d.kind, sub: '', buttons: opts.map(o => btn(o.id, o.id)).join('') };
    }
  }

  /* ================================================================== dock */
  function hand(p, d) {
    const P = v.g.players[p], playing = d && d.kind === 'play', reacting = d && d.kind === 'react';
    const can = uid => (playing ? d.options.some(o => o.uid === uid && o.act === 'play') : false);
    if (!P.hand.length) return '<p class="empty">No cards left.</p>';
    /* passing the screen around: never show a hand to somebody who hasn't said it's theirs */
    if (game.setup.poker && ui.seen !== p) return `<ul data-key="hand-${p}" class="hand">${P.hand.map(u => `<li class="slot" data-key="b-${u}"><span class="hc">${CardUI.back('jerk')}</span></li>`).join('')}</ul>`;
    return `<ul data-key="hand-${p}" class="hand${playing ? ' live' : ''}">${P.hand.map(u => `<li class="slot${ui.sel === u ? ' sel' : ''}${playing && !can(u) ? ' cant' : ''}" data-key="h-${u}"><button type="button" class="hc" data-uid="${u}" ${playing ? `data-act="pick" data-arg="${u}"` : `data-act="zoom" data-arg="${u}"`} aria-pressed="${ui.sel === u}" ${reacting ? 'tabindex="-1"' : ''}><span data-hash="${u}">${CardUI.card(u)}</span></button></li>`).join('')}</ul>`;
  }
  function dock() {
    const d = busy ? null : v.d, p = d ? d.player : v.g.active, P = v.g.players[p];
    const q = d ? prompt(d) : null;
    const showTray = ui.tray && (busy || (q && (q.tray || q.idle)));
    if (q && q.idle && (!ui.tray || ui.tray.idle)) ui.tray = { idle: q.idle };
    let body;
    if (q && q.cards) body = `${q.versus ? `<div class="versus" data-key="vs-${q.versus}">${CardUI.card(q.versus)}</div><span class="vs" data-key="vs">${word('VS', { w: 10 })}</span>` : ''}<div class="choices" data-key="choices">${q.cards.map(o => `<${o.id ? `button type="button" data-act="choose" data-arg="${esc(o.id)}"` : 'div'} class="pick" data-key="p-${o.uid}">${CardUI.card(o.uid, { tugs: o.tugs })}${o.label ? `<span>${o.label}</span>` : ''}</${o.id ? 'button' : 'div'}>`).join('')}</div>`;
    else if (q && q.versus) body = `<div class="versus" data-key="vs-${q.versus}">${CardUI.card(q.versus)}</div>${hand(p, d)}`;
    else if (showTray || (q && q.idle)) body = tray();
    else body = hand(p, d);
    const cap = ui.caption;
    return `<section class="dock${d ? '' : ' watching'}" data-key="dock" style="--pc:${colour(p)}">
      <div class="ask"><img class="who" src="${CardUI.cutout(P.jerk, mood(p))}" alt=""><div class="say" aria-live="polite">${q ? `<h2>${q.title}</h2><p>${q.sub}</p>` : `<p class="cap ${cap ? cap.tone || '' : ''}">${cap ? cap.text : ''}</p>`}</div><div class="btns">${q ? q.buttons || '' : busy && Stage.speed === 'normal' && game.history.length < 16 ? '<span class="hint">Click the water to hurry up</span>' : ''}</div></div>
      <div class="deal">${poolPanel(p)}<div class="body">${body}</div></div></section>`;
  }

  /* =============================================================== overlays */
  function overlay() {
    const o = ui.overlay, g = v.g;
    if (!o) return '';
    if (o.kind === 'duel') return `<div class="overlay duel" data-key="duel"><h3>${o.title}</h3><ul>${o.rolls.map(r => `<li class="${o.done ? (r.hit === undefined ? (r.p === o.winner ? 'won' : '') : r.hit ? 'lost' : 'won') : ''}" style="--pc:${colour(r.p)}"><img src="${CardUI.cutout(g.players[r.p].jerk, o.done && r.hit ? 'out' : 'idle')}" alt="">${Stage.dieHTML(r.die)}<b>${name(r.p)}</b></li>`).join('')}</ul></div>`;
    const max = Math.max(...o.entries.map(e => e.cm), 1);
    const rods = idOf(o.uid) === 'sizematters';
    return `<div class="overlay contest" data-key="contest"><h3>${rods ? 'Size matters' : 'The weigh-in'}</h3><ul>${o.entries.map(e => `<li class="${o.winner === e.p ? 'won' : ''}" style="--pc:${colour(e.p)};--len:${Math.max(4, 100 * e.cm / max)}%"><b>${name(e.p)}</b><span class="track"><span class="len${rods ? ' rod' : e.cm / max < 0.2 ? ' stub' : ''}" ${rods ? `style="--rod:${POLE[e.uid ? idOf(e.uid) : ''] || '#9a6a3a'}"` : ''}>${rods || !e.uid ? '' : `<img src="${CardUI.sprite(idOf(e.uid))}" alt="">`}</span></span><i>${CardUI.cm(e.cm)}</i></li>`).join('')}</ul></div>`;
  }
  function curtain() {
    if (ui.curtain === null) return '';
    const P = v.g.players[ui.curtain], d = v.d;
    return `<div class="curtain" data-key="curtain" style="--pc:${colour(ui.curtain)}"><img src="${CardUI.face(P.jerk)}" alt=""><h2>Pass it to ${name(ui.curtain)}</h2><p>${d && d.kind === 'react' ? `${name(d.by)} is up to something.` : 'No peeking, jerks.'}</p><button type="button" class="btn primary big" data-act="reveal">I’m ${name(ui.curtain)}</button></div>`;
  }
  function bar() {
    const g = v.g, r = App.rulesetName();
    return `<header class="bar"><button type="button" class="logo" data-act="menu" aria-label="Menu">${word('REEL JERKS')}</button>
      <p class="status"><b>Round ${g.round}${g.rules.end === 'derby' ? ` of ${g.rules.rounds}` : ''}</b><span>${g.lastCalls !== null ? 'Last casts!' : g.rules.end === 'derby' ? 'Most Brags wins' : `First to ${g.target} Brags`}</span><span class="opt">${esc(r)}</span>${g.dir < 0 ? '<span class="opt">Going backwards</span>' : ''}</p>
      <nav class="tools">${tool('undo', 'Undo', 'undo', !game.history.length)}${tool('log', 'What happened', 'log')}${tool('cards', 'All cards', 'cards')}${tool('rules', 'How to play', 'book')}
      <button type="button" class="tool wide" data-act="speed" title="Animation speed">${icon('fast')}<span>${{ normal: 'Normal', fast: 'Fast', instant: 'Instant' }[Stage.speed]}</span></button>${tool('sound', Sfx.on ? 'Sound on' : 'Sound off', Sfx.on ? 'sound' : 'mute')}</nav></header>`;
  }
  const tool = (a, label, ico, off) => `<button type="button" class="tool" data-act="${a}" title="${label}" aria-label="${label}"${off ? ' disabled' : ''}>${icon(ico)}</button>`;

  function html() {
    const g = v.g, aim = targets(), n = g.players.length;
    const deepest = Math.max(6, ...g.players.flatMap(P => P.line.map(l => def(l.uid).tugs - l.tugs)));
    return `<div class="game${busy ? ' busy' : ''}${Object.keys(aim.map).length ? ' aiming' : ''}" style="--n:${n}">${bar()}
      <section class="scene" data-key="scene" ${busy ? 'data-act="hurry"' : ''}><div class="sky" aria-hidden="true"></div><ol class="lanes">${g.players.map((_, i) => lane(i, deepest, aim)).join('')}</ol>
        ${g.stage && busy && !ui.overlay ? `<div class="centre" data-key="st-${g.stage.uid}"><div data-uid="${g.stage.uid}">${CardUI.card(g.stage.uid)}</div></div>` : ''}${overlay()}</section>
      ${shelf()}${dock()}
      ${ui.logOpen ? `<aside class="logbook" data-key="logbook"><header><h2>What happened</h2><button type="button" class="tool" data-act="log" aria-label="Close">${icon('close')}</button></header><div>${logLines(400)}</div></aside>` : ''}
      ${curtain()}<div class="fx" data-key="fx" data-keep="1" aria-hidden="true"></div></div>`;
  }
  const render = () => { if (root && v.g) Dom.render(root, html()); };
  /* On a phone the lanes scroll sideways, so keep whoever matters in view. */
  function reveal(i) {
    const box = document.querySelector('.lanes'), el = document.querySelector(`[data-key="lane-${i}"]`);
    if (box && el && box.scrollWidth > box.clientWidth + 4) box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2, behavior: Stage.still() ? 'auto' : 'smooth' });
  }

  /* ========================================================== event playback */
  const zoneMap = g => {
    const z = new Map(), put = (list, where) => list.forEach(u => z.set(u, where));
    for (const d of ['jerk', 'river', 'sea']) { put(g.decks[d], 'deck-' + d); put(g.bins[d], 'bin-' + d); }
    put(g.peek, 'stage'); put(g.middle, 'middle'); if (g.stage) z.set(g.stage.uid, 'stage');
    g.players.forEach((P, i) => {
      put(P.hand, 'hand-' + i); put([...P.rods, ...P.gear, ...P.buffs, ...P.stuck, ...(P.dual ? [P.dual] : [])], 'kit-' + i);
      put(P.line.map(l => l.uid), 'line-' + i); put(P.bucket.flatMap(f => [f.uid, ...f.tales]), 'bucket-' + i); put(P.trophies, 'kit-' + i);
    });
    return z;
  };
  const els = uid => [...document.querySelectorAll(`.game [data-uid="${uid}"]`)];
  const spot = (uid, where) => {
    const el = els(uid).find(e => Stage.rect(e));
    if (el) return Stage.rect(el);
    return where === 'stage' ? Stage.centre() : Stage.zone(where);
  };
  const laneRect = i => Stage.rect(document.querySelector(`[data-zone="line-${i}"]`));
  const surface = i => { const r = laneRect(i); return r && { left: r.left + r.width * 0.14 - 10, top: r.top - 6, width: 20, height: 12 }; };
  const faceRect = i => Stage.rect(document.querySelector(`[data-key="lane-${i}"] .me`));
  const trayRect = () => Stage.rect(document.querySelector('.tray')) || Stage.rect(document.querySelector('.dock .body'));
  let home = new Map(), logId = 0;

  function note(ev, g) {
    if (ev.type === 'round' || ev.type === 'weather') ui.log.push({ id: ++logId, head: true, text: `Round ${g.round}` });
    const l = Narrate.line(ev, g);
    if (!l) return;
    ui.caption = l;
    if (ev.type !== 'turn') ui.log.push({ id: ++logId, ...l });
  }
  const setMood = (i, m) => { ui.moods[i] = m; };
  const duel = async (title, rolls, winner, ms = 850) => {
    ui.overlay = { kind: 'duel', title, rolls, winner, done: false }; render(); Sfx.play('dice');
    await Stage.tumble('.overlay .die');
    ui.overlay.done = true; render(); await Stage.wait(ms);
    ui.overlay = null;
  };
  const CARD_SOUND = { beans: 'fart', sushi: 'burp', onetoomany: 'burp', storm: 'storm', slippery: 'fart', tealpeace: 'bad', seagulls: 'nope', nessie: 'wow', snip: 'snap', ooze: 'plop' };
  const KEEP_STILL = new Set(['deal', 'reshuffle', 'swaphands', 'cast', 'land', 'escape', 'dump', 'stealline', 'untangle', 'react']);

  /* Things that happen before the new state is drawn, and after. Both are optional. */
  const BEFORE = {
    async turn(ev, g) { ui.tray = null; ui.overlay = null; setMood(ev.p, 'idle'); const P = g.players[ev.p]; Sfx.play('turn'); await Stage.banner(`<img src="${CardUI.cutout(P.jerk)}" alt="">${word(`${P.name.toUpperCase()}`, { col: '#fff6df' })}`, jerkOf(P).colour, 720); },
    async cast(ev) { Sfx.play('card'); if (Stage.still()) return; await Stage.fly(ev.uid, spot(ev.uid, home.get(ev.uid)), Stage.centre(), { asCard: true, ms: 320, down: home.get(ev.uid) !== 'stage' }); await Stage.show(ev.uid, { hold: 620 }); },
    async react(ev, g) { Sfx.play('nope'); await Stage.fly(ev.uid, spot(ev.uid, 'hand-' + ev.p), Stage.centre(), { ms: 260 }); await Stage.show(ev.uid, { hold: 760, tilt: -6, dx: g.stage ? 90 : 0 }); },
    async weather(ev) { const w = Rules.WEATHER.find(x => x.id === ev.id); Sfx.play(ev.id === 'storm' || ev.id === 'flood' ? 'storm' : 'turn'); await Stage.banner(`${word(w.name.toUpperCase(), { col: '#fff6df' })}<p>${w.text}</p>`, '#5d6788', 1500); },
  };
  const AFTER = {
    async cast(ev) { Sfx.play('splash'); await Promise.all([Stage.splash(surface(ev.p)), Stage.wait(420)]); },
    async play(ev) { Sfx.play(CARD_SOUND[idOf(ev.uid)] || 'card'); if (ev.target !== undefined) setMood(ev.target, 'angry'); render(); await Stage.wait(ev.target !== undefined ? 820 : 560); },
    async roll(ev) { ui.tray = { dice: ev.dice, key: ++logId }; render(); Sfx.play('dice'); await Stage.tumble('.tray .die'); await Stage.wait(120); },
    async reroll(ev) { ui.tray = { dice: ev.dice, key: ++logId }; render(); Sfx.play('dice'); await Stage.tumble('.tray .die', ev.idx); await Stage.wait(160); },
    async result(ev) { if (ui.tray) ui.tray.result = ev; render(); await Stage.wait(520); },
    async tug(ev) { for (let i = 0; i < Math.min(4, ev.n); i++) setTimeout(() => Sfx.play('tug'), i * 90 * Stage.factor()); Sfx.play('reel'); const r = surface(ev.p); await Promise.all([Stage.bang(`+${ev.n}`, r && { ...r, top: r.top + 46 }, { plain: true, ms: 700 }), Stage.wait(640)]); },
    async snap(ev) { Sfx.play(ev.boom ? 'boom' : 'snap'); setMood(ev.p, 'angry'); render(); Stage.shake('.game', ev.boom ? 18 : 7); await Stage.bang(ev.boom ? 'BOOM!' : 'SNAP!', ev.boom ? Stage.centre() : trayRect(), { tone: 'bad', ms: ev.boom ? 1200 : 850 }); },
    async held(ev) { await Stage.bang('STILL STIFF', trayRect(), { tone: 'good' }); },
    async press() { Sfx.play('wow'); await Stage.bang('ONE MORE CAST!', Stage.centre(), { ms: 900 }); },
    async goagain(ev) { await Stage.bang('GO AGAIN!', faceRect(ev.p), { tone: 'good' }); },
    async freeroll(ev) { await Stage.bang('FREE ROLL!', faceRect(ev.p), { tone: 'good' }); },
    async skip(ev) { setMood(ev.p, 'out'); render(); Sfx.play('bad'); await Promise.all([Stage.bang('MISS A TURN', faceRect(ev.p), { tone: 'bad', ms: 950 }), Stage.wait(820)]); setMood(ev.p, 'idle'); },
    async grounded(ev) { Sfx.play('nope'); await Stage.bang('MISS A TURN', faceRect(ev.p), { tone: 'bad', ms: 850 }); },
    async cancel(ev) { await Stage.bang(ev.with === 'stick' ? 'STICK!' : ev.with === 'yeahnah' ? 'YEAH, NAH' : 'MISSED!', Stage.centre(), { tone: 'good', ms: 800 }); },
    async bounce(ev) { Sfx.play('wow'); setMood(ev.from, 'angry'); setMood(ev.by, 'happy'); render(); await Stage.bang('NO, YOU!', faceRect(ev.from), { ms: 850 }); },
    async stick(ev) { Sfx.play('bad'); setMood(ev.p, 'sad'); render(); await Stage.wait(420); },
    async untug(ev) { Sfx.play('reel'); setMood(ev.p, 'sad'); render(); await Stage.wait(720); },
    async rolloff(ev) { await duel(ev.winner === null ? 'It’s a tie!' : ({ raid: 'Bucket raid!', tangled: 'Who gets the fish?' }[ev.why] || 'Roll-off'), ev.rolls, ev.winner); },
    async grouproll(ev) { await duel('4 or more to look away', ev.rolls, null, 1100); },
    async sushi(ev) { await duel(ev.sick ? 'Uh oh.' : 'Anything but a 1', [{ p: ev.p, die: ev.die, hit: ev.sick }], null); if (ev.sick) Sfx.play('fart'); },
    async contest(ev) { ui.overlay = { kind: 'contest', uid: ev.uid, entries: ev.entries, winner: null }; render(); Sfx.play('reel'); await Stage.wait(1500); },
    async trophy(ev) { if (ui.overlay && ui.overlay.kind === 'contest') { ui.overlay.winner = ev.p; render(); Sfx.play('brag'); await Stage.wait(1100); ui.overlay = null; } setMood(ev.p, 'happy'); render(); await Stage.bang(`+${def(ev.uid).brags}`, faceRect(ev.p), { tone: 'good' }); },
    async tale(ev) { Sfx.play('brag'); await Stage.bang('+1', Stage.zone('bucket-' + ev.p), { tone: 'good' }); },
    async stealfish(ev) { Sfx.play('brag'); setMood(ev.to, 'happy'); setMood(ev.from, 'angry'); render(); await Stage.bang(`+${ev.brags}`, Stage.zone('bucket-' + ev.to), { tone: 'good' }); },
    async swapfish(ev) { setMood(ev.a, 'happy'); setMood(ev.b, 'angry'); render(); await Stage.wait(300); },
    async crabs(ev) { Sfx.play('nope'); setMood(ev.to, 'sad'); render(); await Stage.bang('−2', Stage.zone('bucket-' + ev.to), { tone: 'bad' }); },
    async nick(ev) { setMood(ev.to, 'happy'); setMood(ev.from, 'angry'); render(); await Stage.wait(200); },
    async confiscate(ev) { Sfx.play('bad'); setMood(ev.p, 'sad'); render(); await Stage.bang('TOO SMALL', Stage.zone('bucket-' + ev.p), { tone: 'bad' }); },
    async discard(ev) { Sfx.play('card'); await Stage.wait(ev.why === 'bin' ? 60 : 320); },
    async draw(ev) { ev.uids.forEach((_, i) => setTimeout(() => Sfx.play('deal'), i * 80 * Stage.factor())); await Stage.wait(120); },
    async equip() { Sfx.play('card'); await Stage.wait(260); }, async buff() { await Stage.wait(320); },
    async loserod(ev) { setMood(ev.p, 'sad'); render(); await Stage.wait(420); }, async losegear(ev) { setMood(ev.p, 'sad'); render(); await Stage.wait(240); },
    async smell(ev) { Sfx.play('fart'); setMood(ev.p, 'sad'); render(); await Stage.wait(520); }, async unstick() { await Stage.wait(260); },
    async reverse() { Sfx.play('wow'); await Stage.bang('TURN AROUND!', Stage.centre()); }, async middle() { await Stage.wait(500); },
    async seagulls() { await Stage.wait(400); }, async raidfail(ev) { setMood(ev.p, 'sad'); render(); await Stage.wait(500); }, async hammered(ev) { Sfx.play('burp'); setMood(ev.p, 'out'); render(); await Stage.wait(800); setMood(ev.p, 'idle'); },
    async fizzle() { await Stage.wait(600); }, async ooze() { Sfx.play('plop'); Stage.shake('.scene', 5); await Stage.wait(500); }, async lob(ev) { Sfx.play('plop'); await Stage.wait(500); }, async norod() { await Stage.wait(900); },
    async nothingbroke() { await Stage.wait(600); }, async lastcalls() { Sfx.play('wow'); await Stage.bang('LAST CASTS!', Stage.centre(), { ms: 1200 }); }, async boots() { await Stage.wait(400); }, async take() { await Stage.wait(300); }, async reshuffle() { Sfx.play('deal'); await Stage.wait(300); },
    async swaphands(ev, g) {
      const n = g.players.length;
      await Promise.all(g.players.map((P, i) => (P.hand[0] ? Stage.fly(P.hand[0], Stage.zone('hand-' + ((i - ev.dir + n) % n)), Stage.zone('hand-' + i), { down: true, ms: 620 }) : null)));
    },
    async win(ev) { setMood(ev.p, 'happy'); render(); Sfx.play('win'); Stage.party(); await Stage.wait(1800); },
  };

  /* Fish have their own way of moving. */
  const SPLASHY = {
    async land(ev, from) {
      Sfx.play('land'); setMood(ev.p, 'happy'); render(); hide(ev.uid);
      Stage.splash(surface(ev.p), 1.3);
      await Stage.fly(ev.uid, from, Stage.zone('bucket-' + ev.p), { ms: 720 });
      unhide(ev.uid);
      await Stage.bang(ev.brags > 0 ? `+${ev.brags}` : ev.brags === 0 ? 'EW' : 'OH NO', Stage.zone('bucket-' + ev.p), { tone: ev.brags > 0 ? 'good' : 'bad', ms: 850 });
    },
    async escape(ev, from) {
      const say = { snip: 'SNIP!', shark: 'CHOMP!', dogfish: 'WOOF!', ooze: 'BLUB', officer: 'TOO SMALL' }[ev.how];
      Sfx.play({ snip: 'snap', shark: 'boom', dynamite: 'boom' }[ev.how] || 'plop'); setMood(ev.p, 'sad'); render();
      const r = laneRect(ev.p);
      await Promise.all([say && Stage.bang(say, from, { tone: 'bad' }), from && r && Stage.fly(ev.uid, from, { left: r.left + r.width * 0.9, top: r.bottom + 60, width: 60, height: 40 }, { ms: 620 }), Stage.wait(560)]);
    },
    async dump(ev, from) { return SPLASHY.escape({ ...ev, how: 'dump' }, from); },
    async stealline(ev, from) { Sfx.play('brag'); setMood(ev.to, 'happy'); setMood(ev.from, 'angry'); render(); hide(ev.uid); await Stage.fly(ev.uid, from, spot(ev.uid, 'line-' + ev.to), { ms: 700 }); unhide(ev.uid); },
    async untangle(ev) { await Stage.wait(500); },
  };
  const hide = uid => els(uid).forEach(e => { e.style.opacity = 0; });
  const unhide = uid => els(uid).forEach(e => { e.style.opacity = ''; });

  async function step(ev) {
    const prev = v.g, next = ev.state;
    note(ev, next);
    if (BEFORE[ev.type]) { render(); await BEFORE[ev.type](ev, next); }
    const was = zoneMap(prev), now = zoneMap(next), moves = [];
    for (const [u, z] of was) home.set(u, z);
    if (!KEEP_STILL.has(ev.type)) for (const [u, z] of now) { const f = was.get(u) || home.get(u); if (f && f !== z) moves.push({ uid: u, from: f, to: z, rect: spot(u, f) }); }
    const fishFrom = SPLASHY[ev.type] && ev.uid ? spot(ev.uid, home.get(ev.uid)) : null;
    v.g = next;
    render();
    const about = ev.target !== undefined && ev.target !== null ? ev.target : ev.p !== undefined ? ev.p : ev.to;
    if (about !== undefined) reveal(about);
    if (SPLASHY[ev.type]) { await SPLASHY[ev.type](ev, fishFrom); return; }
    const flights = moves.slice(0, 14).map(async (m, i) => {
      const to = spot(m.uid, m.to);
      if (Stage.still()) return;
      hide(m.uid);
      await Stage.fly(m.uid, m.rect, to, { delay: i * 70, down: m.from.startsWith('deck-') || (game.setup.poker && m.to.startsWith('hand-') && !m.from.startsWith('bin-')), ms: m.to === 'stage' ? 300 : 400 });
      unhide(m.uid);
    });
    await Promise.all([...flights, AFTER[ev.type] ? AFTER[ev.type](ev, next) : null]);
  }

  async function play(events) {
    busy = true; v.d = null; ui.sel = null;
    for (const ev of events) await step(ev);
    busy = false; Stage.hurry(false);
    settle();
  }
  function settle() {
    v.g = E.snapshot(game.g); v.d = game.decision;
    if (game.over) { onOver(game); return; }
    if (v.d.kind !== 'reroll' && v.d.kind !== 'again' && v.d.kind !== 'break' && v.d.kind !== 'roll') ui.tray = null;
    if (v.d.kind === 'roll') ui.tray = null;
    ui.curtain = game.setup.poker && ui.seen !== v.d.player ? v.d.player : null;
    settled = performance.now();
    render();
    reveal(v.d.player);
  }

  /* ================================================================ actions */
  function choose_(id) {
    if (busy || !v.d || !v.d.options.some(o => o.id === id)) return;
    Sfx.play('click');
    game.choose(id);
    onSave(game);
    return play(game.takeEvents());
  }
  const Act = {
    choose: choose_,
    pick(uid) { if (busy || !v.d || v.d.kind !== 'play') return; ui.sel = ui.sel === uid ? null : uid; Sfx.play('card'); render(); },
    /* one button for "I'm done with cards" and "roll" */
    async reel() {
      if (busy || !v.d) return;
      if (v.d.kind === 'play') { const p = v.d.player; await choose_('done'); if (!game.over && v.d && v.d.kind === 'roll' && v.d.player === p) return choose_('roll'); return; }
      return choose_('roll');
    },
    hurry() { if (busy) Stage.hurry(true); },
    reveal() { ui.seen = ui.curtain; ui.curtain = null; render(); },
    log() { ui.logOpen = !ui.logOpen; render(); },
    speed() { Stage.cycleSpeed(); render(); },
    sound() { Sfx.toggle(); render(); },
    undo() {
      if (busy || !game.history.length) return;
      const h = game.history.slice(0, -1);
      /* the reel button answers two questions at once, so take both back */
      if (h.length && game.history[game.history.length - 1] === 'roll' && h[h.length - 1] === 'done') h.pop();
      game = new E.Game(game.setup, h);
      if (!h.length) game.takeEvents();
      ui = { ...fresh(), seen: ui.seen, log: [...ui.log, { id: ++logId, text: 'Time rewinds a little. Nobody saw anything.' }] };
      onSave(game); settle();
      return game;
    },
  };
  function key(e) {
    if (busy) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); Stage.hurry(true); } return; }
    if (!v.d || ui.curtain !== null || e.target.closest('input, textarea, dialog') || e.ctrlKey || e.metaKey || e.altKey) return;
    const P = v.g.players[v.d.player];
    if (/^[1-9]$/.test(e.key) && v.d.kind === 'play' && P.hand[e.key - 1]) return Act.pick(P.hand[e.key - 1]);
    if (e.key === 'Escape' && (ui.sel || ui.logOpen)) return ui.sel ? Act.pick(ui.sel) : Act.log();
    if (e.key.toLowerCase() === 'b' && ui.sel) return choose_(`bin:${ui.sel}`);
    if (e.key === ' ' && !e.target.closest('button')) { const b = document.querySelector('.dock .btn.primary'); if (b) { e.preventDefault(); b.click(); } }
  }

  /* `log` is only for resuming: the commentary so far isn't saved, just the game. */
  function open(el, g, hooks) {
    root = el; game = g; onOver = hooks.over; onSave = hooks.save;
    ui = fresh(); home = new Map();
    const events = game.takeEvents();
    v.g = events.length ? events[0].state : E.snapshot(game.g);
    v.d = null;
    if (events.length) play(events); else settle();
  }
  /* Leave the table for another screen and come back; a turn that was playing out finishes quietly. */
  const close = () => { root = null; if (busy) Stage.hurry(true); };
  const attach = el => { root = el; render(); };

  return { open, close, attach, render, key, Act, fresh: () => performance.now() - settled < 220, get game() { return game; }, get view() { return v; }, get busy() { return busy; }, BUCKET, POLE };
})();
