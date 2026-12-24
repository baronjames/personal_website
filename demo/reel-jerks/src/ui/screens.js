/* screens.js — everything that isn't the table: home, setup, card library, rulebook, playtest log, print, results.
   Each function returns HTML; main.js puts it on the page and handles the clicks.                              */

const Screens = (() => {
  const { esc } = Dom, { icon, word } = CardUI;
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const jerk = id => Cards.JERKS.find(j => j.id === id);

  const head = (title, sub, playing) => `<header class="top"><a class="logo" href="#home" aria-label="Reel Jerks home">${word('REEL JERKS')}</a>
    <nav>${[['new', 'Play'], ['cards', 'Cards'], ['rules', 'Rules'], ['log', 'Playtests'], ['print', 'Print']].map(([h, l]) => `<a href="#${h}"${App.at === h ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
    ${playing ? '<a class="btn primary slim" href="#play">Back to the game</a>' : ''}</header>
    <div class="title"><h1 aria-label="${esc(title)}">${word(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div>`;

  /* ================================================================= home */
  function home({ saved }) {
    return `<div class="home"><div class="poster" aria-hidden="true"><img src="${CardUI.url('poster', Poster.scene)}" alt=""></div>
      <div class="front"><h1><img src="${CardUI.url('logo', Poster.logo)}" alt="Reel Jerks"></h1><p class="pitch">A card game about fish, rods and being a terrible person. For 2 to 8 jerks.</p>
      <nav class="menu">${saved ? `<a class="btn primary big" href="#play">Carry on<small>${esc(saved)}</small></a><a class="btn big" href="#new">New game</a>` : '<a class="btn primary big" href="#new">Let’s fish</a>'}
      <span class="row"><a class="btn" href="#cards">All the cards</a><a class="btn" href="#rules">How to play</a><a class="btn" href="#log">Playtest log</a><a class="btn" href="#print">Print it</a></span></nav></div></div>`;
  }

  /* ================================================================ setup */
  function field(o, r) {
    const val = r[o.id], id = `opt-${o.id}`;
    if (o.when && !o.when(r)) return '';
    if (o.kind === 'toggle') return `<div class="field"><div><label for="${id}">${o.name}</label><p>${o.blurb}</p></div><button type="button" role="switch" id="${id}" class="switch" aria-checked="${!!val}" data-act="opt" data-arg="${o.id}"><span></span></button></div>`;
    if (o.kind === 'number') {
      const auto = val === 'auto', n = auto ? Rules.targetFor(r, App.draft.players.length) : val;
      return `<div class="field"><div><label id="${id}">${o.name}</label><p>${o.blurb}</p></div><div class="stepper" role="group" aria-labelledby="${id}"><button type="button" data-act="nudge" data-arg="${o.id}:-1" aria-label="Fewer"${n <= o.min ? ' disabled' : ''}>${icon('minus')}</button><output>${n}</output><button type="button" data-act="nudge" data-arg="${o.id}:1" aria-label="More"${n >= o.max ? ' disabled' : ''}>${icon('plus')}</button>${o.auto ? `<button type="button" class="auto" data-act="auto" data-arg="${o.id}" aria-pressed="${auto}">Auto</button>` : ''}</div></div>`;
    }
    const cur = o.choices.find(c => c.v === val);
    return `<div class="field wide"><div><span class="lbl" id="${id}">${o.name}</span><p>${cur.blurb}</p></div><div class="seg" role="radiogroup" aria-labelledby="${id}">${o.choices.map(c => `<button type="button" role="radio" aria-checked="${c.v === val}" data-act="set" data-arg="${o.id}:${c.v}">${c.name}</button>`).join('')}</div></div>`;
  }
  const minutes = (id, n) => { const m = Rules.MINUTES[id]; return m ? m[n] : null; };

  function setup(D, playing) {
    const n = D.players.length, rules = Rules.make(D.preset, D.changes), changed = Rules.diff(rules, D.preset), groups = [...new Set(Rules.OPTIONS.map(o => o.group))];
    return `${head('Who’s fishing?', 'Two to eight jerks around one screen. Click a face to swap characters.', playing)}
    <main class="page setup"><section class="crew" aria-label="Players"><ol>${D.players.map((p, i) => { const j = jerk(p.jerk); return `<li data-key="pl-${p.jerk}" style="--pc:${j.colour}"><button type="button" class="face" data-act="swapface" data-arg="${i}" aria-label="Change character, now ${esc(j.name)}"><img src="${CardUI.face(p.jerk)}" alt=""></button>
        <div><label class="sr" for="name-${i}">Name for player ${i + 1}</label><input id="name-${i}" type="text" maxlength="14" autocomplete="off" spellcheck="false" value="${esc(p.name)}" data-input="name" data-arg="${i}"><p>${rules.perks ? `<b>${j.perk}.</b> ${j.perkText}` : j.bio}</p></div>
        <button type="button" class="x" data-act="drop" data-arg="${i}" aria-label="Remove ${esc(p.name)}"${n <= 2 ? ' disabled' : ''}>${icon('close')}</button></li>`; }).join('')}</ol>
        <div class="crewbar"><button type="button" class="btn" data-act="add"${n >= 8 ? ' disabled' : ''}>${icon('plus')} Add a jerk</button><button type="button" class="btn quiet" data-act="shuffle">${icon('shuffle')} Shuffle seats</button></div>
        <div class="field"><div><label for="opt-poker">Hide hands between turns</label><p>For passing the screen around real people. Leave it off if you’re playing every hand yourself.</p></div><button type="button" role="switch" id="opt-poker" class="switch" aria-checked="${D.poker}" data-act="poker"><span></span></button></div>
        <div class="field"><div><label for="first">Goes first</label><p>Around a real table: whoever has the worst sunburn.</p></div><select id="first" data-input="first"><option value="-1"${D.first < 0 ? ' selected' : ''}>Roll for it</option>${D.players.map((p, i) => `<option value="${i}"${D.first === i ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div></section>
      <section class="rules" aria-label="Ruleset"><h2>Which rules?</h2><div class="presets" role="radiogroup" aria-label="Ruleset">${Rules.PRESETS.map(p => { const m = minutes(p.id, n); return `<button type="button" role="radio" aria-checked="${p.id === D.preset}" class="preset" data-act="preset" data-arg="${p.id}"><b>${p.name}</b><i>${p.tag}</i><span>${p.blurb}</span><em>${m ? `About ${m} minutes with ${n}` : ''}</em></button>`; }).join('')}</div>
        <details class="tinker" ${D.open ? 'open' : ''} data-toggle="tinker"><summary>Tinker with ${esc(Rules.preset(D.preset).name)}${changed.length ? ` <span>${plural(changed.length, 'change')}</span>` : ''}</summary>${groups.map(gr => `<fieldset><legend>${gr}</legend>${Rules.OPTIONS.filter(o => o.group === gr).map(o => field(o, rules)).join('')}</fieldset>`).join('')}${changed.length ? '<button type="button" class="btn quiet" data-act="untinker">Put it back how it was</button>' : ''}</details></section></main>
      <div class="go"><p><b>${plural(n, 'jerk')}</b>, ${esc(Rules.preset(D.preset).name)}${changed.length ? ', tinkered' : ''}, ${rules.end === 'derby' ? `${rules.rounds} rounds` : `first to ${Rules.targetFor(rules, n)} Brags`}</p><button type="button" class="btn primary big" data-act="start">Get fishing</button></div>`;
  }

  /* ========================================================= card library */
  const FILTERS = [['all', 'Everything'], ['river', 'River'], ['sea', 'Sea'], ['rod', 'Rods'], ['gear', 'Gear'], ['item', 'Items'], ['action', 'Actions'], ['attack', 'Attacks'], ['reaction', 'Reactions']];
  const inDeck = (c, f) => f === 'all' || (f === 'river' ? !!c.river : f === 'sea' ? !!c.sea : c.type === f);
  const where = c => (c.type !== 'fish' ? 'Jerk deck' : c.river && c.sea ? 'River and Sea decks' : c.river ? 'River deck' : 'Sea deck');
  function find(L) {
    const q = L.q.trim().toLowerCase();
    const hit = c => !q || [c.name, Cards.plain(c.text), c.flavour, c.tag || '', Cards.TYPES[c.type].name, ...c.keys.map(k => Cards.KEYS[k].name)].join(' ').toLowerCase().includes(q);
    const list = Cards.all.filter(c => inDeck(c, L.filter) && hit(c));
    const by = { name: (a, b) => a.name.localeCompare(b.name), copies: (a, b) => Cards.copies(b) - Cards.copies(a), brags: (a, b) => (b.brags ?? -99) - (a.brags ?? -99), size: (a, b) => (b.cm ?? -1) - (a.cm ?? -1) }[L.sort];
    return by ? list.sort(by) : list;
  }
  function library(L, playing) {
    const list = find(L), total = list.reduce((s, c) => s + Cards.copies(c), 0);
    const blurb = L.filter === 'river' ? 'Green deck. Smaller and easier. Best with a rubbish rod.' : L.filter === 'sea' ? 'Blue deck. Bigger, harder, and more goes wrong. Best with five dice or a boat.' : L.filter === 'all' ? 'Click any card for the full rulings.' : Cards.TYPES[L.filter].blurb;
    return `${head('All the cards', `${Cards.all.length} different cards, ${Cards.all.reduce((s, c) => s + Cards.copies(c), 0)} in the box: ${Cards.build('jerk').length} Jerk, ${Cards.build('river').length} River, ${Cards.build('sea').length} Sea.`, playing)}
    <main class="page library"><div class="filters"><div class="seg" role="radiogroup" aria-label="Show">${FILTERS.map(([v, l]) => `<button type="button" role="radio" aria-checked="${L.filter === v}" data-act="filter" data-arg="${v}">${l}</button>`).join('')}</div>
      <label class="search"><span class="sr">Search cards</span><input id="card-search" type="search" placeholder="Search names, rules, jokes" value="${esc(L.q)}" data-input="search"></label>
      <label class="sort"><span>Sort</span><select id="card-sort" data-input="sort">${[['no', 'By type'], ['name', 'A to Z'], ['copies', 'Most copies'], ['brags', 'Most Brags'], ['size', 'Biggest']].map(([v, l]) => `<option value="${v}"${L.sort === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <p class="count"><b>${plural(list.length, 'card')}</b>, ${plural(total, 'copy').replace('copys', 'copies')}. ${blurb}</p>
      ${list.length ? `<ul class="grid" id="card-list">${list.map(c => `<li data-key="lib-${c.id}"><button type="button" data-act="card" data-arg="${c.id}" data-hash="${c.id}">${CardUI.card(c.id)}</button><span>×${Cards.copies(c)}</span></li>`).join('')}</ul>` : '<p class="none">Nothing on the line. Try another search.</p>'}</main>`;
  }

  /* average turns to land a fish, by dice */
  const choose = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
  const turns = (need, n) => { const T = [0]; for (let m = 1; m <= need; m++) { let s = 1; for (let k = 1; k < m && k <= n; k++) s += choose(n, k) / 2 ** n * T[m - k]; T[m] = s / (1 - 1 / 2 ** n); } return T[need]; };

  /* The pop-up for one card: big picture, rulings, numbers. uid shows it as it is in play. */
  function detail(id, uid, tugs) {
    const c = id === 'starter' ? Cards.STARTER : Cards.byId[id], notes = [...(c.keys || []).map(k => `<b>${Cards.KEYS[k].name}.</b> ${Cards.KEYS[k].text}`), ...(c.fine || []).map(esc)];
    if (c.tag) notes.unshift(`<b>${Cards.TAGS[c.tag].name}.</b> ${Cards.TAGS[c.tag].blurb}`);
    if (c.nasty && !Engine.ONE_TURN.has(c.id)) notes.unshift('<b>Nasty.</b> It stays stuck to you until you land a fish. You can’t have two of the same one.');
    if (c.type === 'rod' && id !== 'starter') notes.push('Playing a new rod puts your old one in the bin.');
    if (c.type === 'gear') notes.push('You can only have one of each piece of gear.');
    const facts = id === 'starter' ? [['Comes with', 'Every player']] : [['In the box', `${plural(Cards.copies(c), 'copy').replace('copys', 'copies')}, ${where(c)}`]];
    if (c.type === 'fish') facts.push(['Tugs', c.tugs], ['Brags', c.brags], ['Size', CardUI.cm(c.cm)]);
    if (c.type === 'rod') facts.push(['Dice', c.river ? `${c.river} River, ${c.dice} Sea` : c.sea ? `${c.sea} Sea, ${c.dice} River` : c.dice], ['Length', CardUI.cm(c.cm)]);
    if (c.brags && c.type !== 'fish') facts.push(['Worth', plural(c.brags, 'Brag')]);
    return `<div class="detail"><div class="big">${CardUI.card(uid || id, { tugs })}</div><div class="info"><h2>${esc(c.name)}</h2><dl>${facts.map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join('')}</dl>
      ${notes.length ? `<ul class="fine">${notes.map(x => `<li>${x}</li>`).join('')}</ul>` : `<p class="fine">${c.type === 'fish' ? 'No tricks. Just a fish.' : 'It does what it says.'}</p>`}
      ${c.type === 'fish' ? `<table class="turns"><caption>Average turns to land it</caption><thead><tr>${[2, 3, 4, 5, 6, 8].map(n => `<th scope="col">${n} dice</th>`).join('')}</tr></thead><tbody><tr>${[2, 3, 4, 5, 6, 8].map(n => `<td>${turns(c.tugs, n).toFixed(1)}</td>`).join('')}</tr></tbody></table>` : ''}</div></div>`;
  }
  function pileView(deck, g) {
    const list = [...g.bins[deck]].reverse();
    return `<div class="pileview"><h2>${{ jerk: 'Jerk', river: 'River', sea: 'Sea' }[deck]} bin</h2>${list.length ? `<ul class="grid small">${list.map(u => `<li>${CardUI.card(u)}</li>`).join('')}</ul>` : '<p>Empty. Give it time.</p>'}</div>`;
  }
  function playerView(g, i, hidden) {
    const P = g.players[i], j = jerk(P.jerk), pool = Engine.dicePool(g, i), cards = (list, t) => (list.length ? `<section><h3>${t}</h3><ul class="grid small">${list.map(x => `<li>${CardUI.card(x.uid || x, { tugs: x.tugs })}</li>`).join('')}</ul></section>` : '');
    return `<div class="pileview" style="--pc:${j.colour}"><h2>${esc(P.name)}</h2><p>${Engine.score(g, i)} Brags. ${pool ? plural(pool.n, 'die').replace('dies', 'dice') : 'No rod'}. ${plural(P.hand.length, 'card')} in hand.${g.rules.perks ? ` <b>${j.perk}:</b> ${j.perkText}` : ''}</p>
      ${cards(P.line, 'On the line')}${cards([...P.rods, ...P.gear], 'Rod and gear')}${cards([...P.buffs, ...P.stuck], 'Stuck to them')}${cards([...P.bucket].reverse(), 'In the bucket, most recent first')}${cards(P.trophies, 'Trophies')}${hidden ? '' : cards(P.hand, 'In hand')}</div>`;
  }

  /* ============================================================= rulebook */
  const face3 = (v, label, text) => `<li class="${v}"><span class="cubes">${{ tug: [4, 5, 6], flop: [2, 3], snap: [1] }[v].map(n => `<b class="flat ${v}">${icon(v)}<i>${n}</i></b>`).join('')}</span><div><b>${label}</b> ${text}</div></li>`;
  function rulebook(playing) {
    const T = Rules.TARGETS;
    const pic = (h, title, card, body) => `<section id="s-${h}" class="pic"><div><h2>${title}</h2>${body}</div><figure><img src="${CardUI.art(card)}" alt="" loading="lazy"></figure></section>`;
    return `${head('How to play', 'Pull more fish out of the water than everyone else. Failing that, ruin it for them.', playing)}
    <main class="page book">
      <nav class="contents scroll" aria-label="Sections">${[['gist', 'The gist'], ['turn', 'Your turn'], ['reel', 'Reeling'], ['again', 'One More Cast'], ['fish', 'Fish'], ['jerkcards', 'Jerk cards'], ['small', 'Small print'], ['win', 'Winning'], ['sets', 'Rulesets'], ['ask', 'Ask a fisherman']].map(([h, l]) => `<button type="button" data-act="jump" data-arg="${h}">${l}</button>`).join('')}</nav>
      ${pic('gist', 'The gist', 'raid', `<p>Hook a fish. Roll dice to reel it in. Land it and it goes in your bucket, worth <b>Brags</b>. First jerk to the target wins: <b>${T[2]} Brags</b> with 2 to 4 players, <b>${T[5]}</b> with 5 or 6, <b>${T[7]}</b> with 7 or 8.</p>
        <p><b>To set up,</b> give everyone a Jerk card and 4 cards from the Jerk deck. Put the River and Sea decks where everyone can reach. Your Jerk card has a <b>Stick &amp; String</b> on it: the rod you use when you haven’t got a rod. It’s worth 2 dice and it can’t break, because it already has.</p>`)}
      <section id="s-turn"><h2>Your turn</h2><ol class="steps"><li><h3>Cast</h3><p>No fish on your line? Take the top card of the <b class="riv">River</b> or the <b class="se">Sea</b> and put it in front of you.</p></li><li><h3>Muck about</h3><p>Play up to 2 cards, or bin the ones you don’t want. Any mix.</p></li><li><h3>Reel it in</h3><p>Roll your dice. Every Tug hauls the fish closer.</p></li><li><h3>Restock</h3><p>Draw back up to 4 cards. Next jerk.</p></li></ol></section>
      <section id="s-reel"><h2>Reeling</h2><p>Your rod says how many dice you roll. Gear, bait, nasties and weather add or take away. You always roll at least 1 and never more than ${Engine.MAX_DICE}.</p>
        <ul class="faces">${face3('tug', 'Tug.', 'Put a Tug on your fish. When it has as many as the number on the card, you’ve landed it. Tugs stay on between turns.')}${face3('flop', 'Flop.', 'Nothing. Unless you’re using a Harpoon or a Bait Box, in which case, uh oh.')}${face3('snap', 'Snap.', 'One is fine. <b>Two or more and something’s gotta give:</b> bin your rod or lose your fish. You pick.')}</ul>
        <p>Count Tugs first. If the roll lands the fish, it’s yours, and only the rod can break. A Stick &amp; String can’t break, so if that’s all you’ve got, you lose the fish.</p></section>
      ${pic('again', 'One More Cast', 'dual', `<p>Didn’t land it? You can shout <b>“One more cast!”</b> and roll the whole lot again. But this time <b>any Snap</b> breaks something, and <b>the jerk on your left picks what</b>.</p><p>It also takes so long that <b>you don’t restock</b> at the end of your turn. Worth it? That’s the game. Once a turn.</p>`)}
      <section id="s-fish"><h2>Fish</h2><div class="example"><div>${CardUI.card('blobfish', { tugs: 2 })}</div><dl><div><dt>Tugs</dt><dd>The number on the left is how many you need to land it.</dd></div><div><dt>Brags</dt><dd>The star is what it’s worth.</dd></div><div><dt>Size</dt><dd>Matters for the Weigh-In, the Fishing Comp and the Fisheries Officer.</dd></div><div><dt>Your bucket</dt><dd>Landed fish go in a pile, newest on top. <b>Only the top fish can be nicked, swapped or confiscated.</b> A bit of seaweed on top of a Kraken is a perfectly good lock.</dd></div></dl></div>
        <p><b class="riv">River</b> fish are small and quick, which suits a rubbish rod. <b class="se">Sea</b> fish pay better once you’re rolling five dice or you’ve got a boat, but the Sea has storms, sharks and mermaids in it.</p>
        <p>When you land a fish, <b>bin every Nasty stuck to you</b>. A good catch fixes everything.</p></section>
      <section id="s-jerkcards"><h2>Jerk cards</h2><ul class="types">${Object.entries(Cards.TYPES).filter(([k]) => k !== 'fish').map(([k, t]) => `<li class="t-${k}"><b>${t.plural}</b><span>${t.blurb}</span></li>`).join('')}</ul>
        <p>Attacks marked <b>Critter</b> or <b>Weather</b> can be stopped by the reaction that says so. <b>Yeah, Nah</b> stops anything played on you. <b>No, You</b> sends it back.</p></section>
      ${pic('small', 'Small print', 'officer', `<ul class="fine" style="margin-top:10px"><li><b>No doubling up.</b> You can’t have two of the same gear or the same Nasty.</li><li><b>One rod at a time.</b> Playing a new one bins the old one, unless you’re dual wielding.</li><li><b>Missing a turn.</b> Turn your Jerk card sideways. When your turn comes round, turn it back instead. You can’t be made to miss another one until you’ve had a proper go.</li><li><b>Reactions are free.</b> Draw a replacement straight away.</li><li><b>Extra dice last all turn,</b> including One More Cast and any extra goes.</li><li><b>Out of cards?</b> Shuffle the bin.</li></ul>`)}
      ${pic('win', 'Winning', 'comp', `<p>The moment somebody has enough Brags, it’s over. They win. Everyone else has to listen to the story.</p>`)}
      <section id="s-sets"><h2>Rulesets to try</h2><p>All of these are on the setup screen, and every switch can be changed.</p><dl class="sets">${Rules.PRESETS.map(p => `<div><dt>${p.name}</dt><dd>${p.blurb}</dd></div>`).join('')}</dl>
        <h3>The weather die</h3><p>Used in Dodgy Forecast and Full Send. Whoever starts the round rolls it.</p><ol class="sky6">${Rules.WEATHER.map((w, i) => `<li><b>${i + 1}</b><span><b>${w.name}.</b> ${w.text}</span></li>`).join('')}</ol></section>
      ${pic('ask', 'Ask a fisherman', 'tacklebox', `<dl class="sets"><div><dt>What is tackle?</dt><dd>All of it. Hooks, lures, line, floats, sinkers. It’s the word for “the stuff”.</dd></div><div><dt>What is a lure?</dt><dd>A fake snack with hooks in it. It wiggles, it’s shiny, and it’s lying.</dd></div><div><dt>Do you use tackle and bait?</dt><dd>Yes. Bait is the food, tackle is everything holding the food.</dd></div><div><dt>What does the reel do?</dt><dd>It’s the winch on the rod. Turn the handle and the fish comes to you, in theory.</dd></div><div><dt>What is a sinker?</dt><dd>A lump of lead that takes your hook down to the deep fish.</dd></div></dl>`)}</main>`;
  }

  /* ========================================================= playtest log */
  const stars = n => `<span class="stars" role="img" aria-label="${n} out of 5">${Array.from({ length: 5 }, (_, i) => `<i${i < n ? ' class="on"' : ''}>${icon('star')}</i>`).join('')}</span>`;
  function log(list, playing) {
    const groups = {};
    list.forEach(e => { (groups[e.label] = groups[e.label] || []).push(e); });
    const avg = (a, f) => { const x = a.map(f).filter(y => y > 0); return x.length ? x.reduce((s, y) => s + y, 0) / x.length : 0; };
    return `${head('Playtest log', 'Every finished game lands here with your score and notes, so you can see which rules are actually fun.', playing)}
    <main class="page log"><section><h2>Your games</h2>${list.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Ruleset</th><th>Games</th><th>Fun</th><th>Minutes</th><th>Rounds</th></tr></thead><tbody>${Object.entries(groups).map(([k, a]) => `<tr><td data-l="Ruleset"><b>${esc(k)}</b></td><td data-l="Games">${a.length}</td><td data-l="Fun">${avg(a, e => e.stars) ? stars(Math.round(avg(a, e => e.stars))) : 'Not rated'}</td><td data-l="Minutes">${Math.round(avg(a, e => e.minutes)) || 'Under 1'}</td><td data-l="Rounds">${avg(a, e => e.rounds).toFixed(1)}</td></tr>`).join('')}</tbody></table></div>
      <ul class="entries">${[...list].reverse().map(e => `<li data-key="e-${e.id}"><header><b>${esc(e.label)}</b><time>${esc(e.when)}</time>${e.stars ? stars(e.stars) : ''}</header><p>${esc(e.winner)} won with ${e.score}. ${plural(e.players, 'jerk')}, ${plural(e.rounds, 'round')}${e.minutes ? `, ${plural(e.minutes, 'minute')}` : ''}.</p>${e.notes ? `<blockquote>${esc(e.notes)}</blockquote>` : ''}<button type="button" class="x" data-act="forget" data-arg="${e.id}" aria-label="Delete this entry">${icon('close')}</button></li>`).join('')}</ul>
      <p><button type="button" class="btn" data-act="copylog">Copy as a spreadsheet</button> <span class="said" aria-live="polite"></span></p>` : '<p class="none">Nothing yet. Finish a game and it’ll show up here.</p><p><a class="btn primary" href="#new">Play one</a></p>'}</section>
      <section><h2>What the test bench says</h2><p>Before any of this reached a table, simple stand-in players ran each ruleset ${Rules.BENCH.games} times with four jerks. They don’t bluff, gloat or hold grudges, so treat this as a guide to length and balance, not fun.</p>
      <div class="scroll"><table class="stack"><thead><tr><th>Ruleset</th><th>Rounds</th><th>Minutes, roughly</th><th>Turns that land a fish</th><th>Turns missed</th><th>Lead changes</th><th>Leader at halfway wins</th></tr></thead><tbody>${Rules.PRESETS.map(p => { const b = Rules.BENCH.rows[p.id]; return `<tr><td data-l="Ruleset"><b>${p.name}</b></td><td data-l="Rounds">${b[0]}</td><td data-l="Minutes">${b[1]}</td><td data-l="Lands a fish">${b[2]}%</td><td data-l="Missed">${b[3]}%</td><td data-l="Lead changes">${b[4]}</td><td data-l="Halfway leader wins">${b[5]}%</td></tr>`; }).join('')}</tbody></table></div></section></main>`;
  }

  /* ================================================================ print */
  const PARTS = [['jerk', 'Jerk deck'], ['river', 'River deck'], ['sea', 'Sea deck'], ['jerks', 'Player cards']];
  function playerCard(j) {
    return `<article class="card pcard" style="--tone:${j.colour}"><div class="c-in"><header class="c-title">${word(j.name)}</header><div class="c-art"><img src="${CardUI.face(j.id)}" alt=""></div>
      <div class="c-stats"><span class="c-dice"><i></i><i></i></span><span class="c-ruler"><span>100 cm</span></span></div><div class="c-panel"><p class="c-type">Stick &amp; String</p><p class="c-turn"><b>1</b> Cast <b>2</b> Play or bin 2 cards<br><b>3</b> Reel it in <b>4</b> Draw back up to 4</p><p class="c-perk"><i>If you’re playing with perks:</i> <b>${j.perk}.</b> ${j.perkText}</p></div></div></article>`;
  }
  function sheets(P) {
    const faces = [];
    for (const d of ['jerk', 'river', 'sea']) if (P.parts[d]) (P.one ? [...new Map(Cards.build(d).map(u => [Cards.idOf(u), u])).values()] : Cards.build(d)).forEach(u => faces.push({ html: CardUI.card(u), back: d }));
    if (P.parts.jerks) Cards.JERKS.forEach(j => faces.push({ html: playerCard(j), back: 'jerk' }));
    const pages = [];
    for (let i = 0; i < faces.length; i += 9) {
      const f = faces.slice(i, i + 9);
      pages.push(f.map(x => x.html));
      /* backs are mirrored left to right so they line up when you flip the sheet */
      if (P.backs) { const rows = [0, 3, 6].flatMap(r => [2, 1, 0].map(c => f[r + c])); pages.push(rows.map(x => (x ? CardUI.back(x.back) : ''))); }
    }
    return { pages, count: faces.length };
  }
  function print(P, playing, can) {
    const { pages, count } = sheets(P), shown = P.all ? pages : pages.slice(0, 4);
    return `${head('Print and play', 'Real cards, poker size (63 × 88 mm), nine to a page. Sleeve them with old playing cards and you’ve got a prototype.', playing)}
    <main class="page printing"><div class="printbar"><fieldset><legend>What to print</legend>${PARTS.map(([k, l]) => `<label><input type="checkbox" data-input="part" data-arg="${k}"${P.parts[k] ? ' checked' : ''}> ${l}</label>`).join('')}</fieldset><fieldset><legend>How</legend><label><input type="checkbox" data-input="backs"${P.backs ? ' checked' : ''}> Card backs, for double-sided</label><label><input type="checkbox" data-input="one"${P.one ? ' checked' : ''}> One of each (${Cards.all.length} cards, for a quick look)</label></fieldset>
      <div class="printgo"><p><b>${plural(count, 'card')}</b> on ${plural(pages.length, 'page')}. A4 or Letter, 100% scale, borders off.</p>${can ? `<button type="button" class="btn primary big" data-act="print"${count ? '' : ' disabled'}>Print</button>` : '<p class="note">This online copy can’t open your printer. Open <b>index.html</b> from the game folder and print from there, or use the ready-made PDF in the <b>print</b> folder.</p>'}</div></div>
      <details class="also"><summary>What else you’ll need</summary><ul class="fine"><li><b>10 dice.</b> Ordinary ones: 4 to 6 is a Tug, 2 and 3 are Flops, 1 is a Snap.</li><li><b>About 40 Tug tokens.</b> Coins, beans, ring pulls.</li><li>Somebody else’s kitchen table.</li></ul></details>
      <div class="sheets">${shown.map((pg, i) => `<div class="sheet" data-key="sh-${i}">${pg.map(c => `<div class="cell">${c}</div>`).join('')}</div>`).join('')}</div>${shown.length < pages.length ? `<p class="more"><button type="button" class="btn" data-act="allpages">Show all ${pages.length} pages</button></p>` : ''}</main>`;
  }

  /* ============================================================== results */
  function awards(g) {
    const P = g.players, best = (f, min = 1) => { const m = Math.max(...P.map(f)); const w = P.filter(p => f(p) === m); return m >= min && w.length === 1 ? [w[0], m] : null; }, out = [];
    const add = (title, r, text) => { if (r) out.push({ p: r[0], title, text: text(r[1], r[0]) }); };
    add('Biggest jerk', best(p => p.stats.attacks, 2), n => `Played ${n} attacks`);
    add('Punching bag', best(p => p.stats.hit, 2), n => `Got hit ${n} times`);
    add('Whopper', best(p => p.stats.biggest, 1), (n, p) => `${Cards.def(p.stats.biggestUid).name}, ${CardUI.cm(n)}`);
    add('Sticky fingers', best(p => p.stats.stolen, 2), n => `Nicked ${n} things`);
    add('One more cast', best(p => p.stats.presses, 2), n => `Said it ${n} times`);
    add('Heavy handed', best(p => p.stats.breaks, 2), n => `Broke something ${n} times`);
    add('Part-timer', best(p => p.stats.missed, 2), n => `Missed ${n} turns`);
    add('Professional', best(p => p.stats.landed, 3), n => `Landed ${n} fish`);
    const seen = {};
    return out.filter(a => (seen[a.p.i] = (seen[a.p.i] || 0) + 1) <= 2).slice(0, 6);
  }
  function results(g, R) {
    const W = g.players[g.winner], j = jerk(W.jerk), max = Math.max(1, ...g.ranking.map(r => r.score));
    return `<div class="results" style="--pc:${j.colour}"><section class="winner"><img src="${CardUI.cutout(W.jerk, 'happy')}" alt=""><div><h1 aria-label="${esc(W.name)} wins">${word(`${W.name} wins`)}</h1><p>${Engine.score(g, g.winner)} Brags in ${plural(g.round, 'round')}. The story gets bigger from here.</p></div></section>
      <main class="page"><section><h2>Final Brags</h2><ol class="table">${g.ranking.map(r => { const P = g.players[r.p]; return `<li style="--pc:${jerk(P.jerk).colour};--w:${Math.max(2, 100 * Math.max(0, r.score) / max)}%"><img src="${CardUI.face(P.jerk, r.p === g.winner ? 'happy' : 'sad')}" alt=""><b>${esc(P.name)}</b><span class="meter"><i></i></span><output>${r.score}</output></li>`; }).join('')}</ol></section>
      <section><h2>How it went</h2><div class="race" id="race"></div></section>
      <section><h2>Awards nobody asked for</h2><ul class="awards">${awards(g).map(a => `<li style="--pc:${jerk(a.p.jerk).colour}"><img src="${CardUI.face(a.p.jerk)}" alt=""><div><b>${a.title}</b><p>${esc(a.p.name)}. ${esc(a.text)}.</p></div></li>`).join('')}</ul></section>
      <section class="rate"><h2>Was that fun?</h2><p>${esc(R.label)}. Goes in the playtest log so you can compare rulesets.</p><div class="stars pick" role="radiogroup" aria-label="Rating">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" aria-checked="${R.stars === n}" class="${n <= R.stars ? 'on' : ''}" data-act="rate" data-arg="${n}" aria-label="${n} out of 5">${icon('star')}</button>`).join('')}</div>
        <label for="notes">What worked, what didn’t?</label><textarea id="notes" rows="3" data-input="notes" placeholder="Too many sharks. Nan is overpowered.">${esc(R.notes)}</textarea></section>
      <div class="after"><button type="button" class="btn primary big" data-act="rematch">Same jerks, go again</button><a class="btn big" href="#new">Change the rules</a><a class="btn" href="#log">Playtest log</a></div></main></div>`;
  }

  /* Brags by round, one line each. Lines end in the player's face, so colour is never the only clue.
     Values are also in the list above, and the pointer reads out every player at that round. */
  function race(el, g) {
    const NS = 'http://www.w3.org/2000/svg', S = g.players.map(P => ({ P, c: jerk(P.jerk).colour, h: P.stats.history })), n = S[0].h.length, end = 128;
    const draw = () => {
      const w = el.clientWidth, h = Math.max(230, Math.min(340, w * 0.42)), L = 34, R = end, T = 14, B = 30, top = Math.max(g.rules.end === 'derby' ? 0 : g.target, ...S.flatMap(s => s.h)), low = Math.min(0, ...S.flatMap(s => s.h));
      if (w < 60) return;
      const X = i => L + (w - L - R) * (n < 2 ? 0 : i / (n - 1)), Y = y => T + (h - T - B) * (1 - (y - low) / (top - low || 1));
      const stepY = top > 24 ? 10 : 5, ticks = []; for (let t = Math.ceil(low / stepY) * stepY; t <= top; t += stepY) ticks.push(t);
      const every = Math.ceil(n / Math.max(3, Math.floor((w - L - R) / 44)));
      const ends = S.map((s, i) => ({ i, y: Y(s.h[n - 1]) })).sort((a, b) => a.y - b.y), gap = Math.min(27, (h - T - 4) / S.length);
      ends.forEach((e, k) => { e.at = Math.max(e.y, k ? ends[k - 1].at + gap : T + 6); });
      for (let k = ends.length - 1; k >= 0; k--) ends[k].at = Math.min(ends[k].at, (k === ends.length - 1 ? h - 14 : ends[k + 1].at - gap));
      el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Brags by round for each player">${ticks.map(t => `<line x1="${L}" x2="${w - R}" y1="${Y(t)}" y2="${Y(t)}" class="grid${t === 0 ? ' zero' : ''}"/><text x="${L - 8}" y="${Y(t) + 4}" text-anchor="end">${t}</text>`).join('')}
        ${g.rules.end !== 'derby' ? `<line x1="${L}" x2="${w - R}" y1="${Y(g.target)}" y2="${Y(g.target)}" class="goal"/><text x="${L + 4}" y="${Y(g.target) + 15}" class="goal">Target ${g.target}</text>` : ''}
        ${S[0].h.map((_, i) => ((i % every === 0 && n - 1 - i >= every * 0.7) || i === n - 1 ? `<text x="${X(i)}" y="${h - 9}" text-anchor="middle">${i === 0 ? 'Start' : i === n - 1 ? 'End' : i}</text>` : '')).join('')}
        ${S.map(s => `<path d="M${s.h.map((y, i) => `${X(i).toFixed(1)} ${Y(y).toFixed(1)}`).join('L')}" class="under"/><path d="M${s.h.map((y, i) => `${X(i).toFixed(1)} ${Y(y).toFixed(1)}`).join('L')}" stroke="${s.c}" class="ln"/>`).join('')}
        ${ends.map(e => `<line x1="${w - R + 1}" y1="${e.y}" x2="${w - R + 14}" y2="${e.at}" stroke="${S[e.i].c}" class="lead"/><image href="${CardUI.face(S[e.i].P.jerk)}" x="${w - R + 14}" y="${e.at - 11}" width="22" height="22"/>`).join('')}
        <line class="cross" y1="${T}" y2="${h - B}" hidden/></svg><div class="tip" hidden></div>`;
      const svg = el.querySelector('svg'), tip = el.querySelector('.tip'), cross = el.querySelector('.cross');
      ends.forEach(e => { const t = document.createElementNS(NS, 'text'); t.setAttribute('x', w - R + 41); t.setAttribute('y', e.at + 5); t.setAttribute('class', 'name'); t.textContent = S[e.i].P.name.slice(0, 11); svg.append(t); });
      svg.onpointermove = ev => {
        const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.round((ev.clientX - r.left - L) / (w - L - R) * (n - 1))));
        cross.removeAttribute('hidden'); cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); tip.hidden = false; tip.textContent = '';
        const b = document.createElement('b'); b.textContent = i === 0 ? 'Start' : i === n - 1 ? 'End of game' : `After round ${i}`; tip.append(b);
        [...S].sort((a, c) => c.h[i] - a.h[i]).forEach(s => { const p = document.createElement('p'), k = document.createElement('i'), val = document.createElement('strong'); k.style.background = s.c; val.textContent = s.h[i]; p.append(k, val, ` ${s.P.name}`); tip.append(p); });
        tip.style.left = `${Math.min(w - 150, Math.max(0, X(i) + (X(i) > w / 2 ? -150 : 14)))}px`;
      };
      svg.onpointerleave = () => { tip.hidden = true; cross.setAttribute('hidden', ''); };
    };
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
  }

  return { home, setup, library, find, where, detail, pileView, playerView, rulebook, log, print, results, race, sheets };
})();
