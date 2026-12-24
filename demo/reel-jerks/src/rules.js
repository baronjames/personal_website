/* rules.js — the switches, and the rulesets built out of them.
   Every option here can be changed on the setup screen, so a ruleset is just a bundle of settings.
   `target: 'auto'` picks a sensible finish line for the number of players (see TARGETS).         */

const Rules = (() => {
  /* Brags needed to win, by player count. More jerks means fewer turns each, so a shorter race. */
  const TARGETS = { 2: 30, 3: 30, 4: 30, 5: 25, 6: 25, 7: 20, 8: 20 };

  const OPTIONS = [
    { id: 'target', name: 'Brags to win', kind: 'number', min: 8, max: 50, auto: true, group: 'Winning',
      blurb: 'Lower is quicker. Auto shortens the race as more players join.' },
    { id: 'end', name: 'How it ends', kind: 'choice', group: 'Winning', choices: [
      { v: 'instant', name: 'First to the target', blurb: 'Hit the target and you win on the spot.' },
      { v: 'lastcasts', name: 'Last casts', blurb: 'Once someone hits the target, everyone else gets one more turn. Most Brags wins.' },
      { v: 'derby', name: 'Derby', blurb: 'Play a set number of rounds. Most Brags wins.' } ] },
    { id: 'rounds', name: 'Derby rounds', kind: 'number', min: 4, max: 20, group: 'Winning', when: r => r.end === 'derby',
      blurb: 'How many rounds before the whistle.' },

    { id: 'hand', name: 'Hand size', kind: 'number', min: 3, max: 8, group: 'Cards',
      blurb: 'How many Jerk cards you refill to.' },
    { id: 'plays', name: 'Cards per turn', kind: 'number', min: 1, max: 5, group: 'Cards',
      blurb: 'How many you can play or bin each turn.' },
    { id: 'draw', name: 'Drawing', kind: 'choice', group: 'Cards', choices: [
      { v: 'refill', name: 'Refill at the end', blurb: 'Finish your turn by drawing back up to your hand size.' },
      { v: 'first', name: 'Draw one first', blurb: 'Draw a single card at the start of your turn. No refill.' } ] },
    { id: 'steal', name: 'Nicking landed fish', kind: 'choice', group: 'Cards', choices: [
      { v: 'top', name: 'Top fish only', blurb: 'Only the most recent catch is fair game.' },
      { v: 'any', name: 'Anything in the bucket', blurb: 'Nothing is safe. Expect tears.' } ] },

    { id: 'starter', name: 'Stick & String', kind: 'toggle', group: 'Fishing',
      blurb: 'With no rod you still roll 2 dice. Turn it off and no rod means no roll.' },
    { id: 'snap', name: 'When it snaps', kind: 'choice', group: 'Fishing', choices: [
      { v: 'choice', name: 'Something’s gotta give', blurb: 'You choose: bin the rod or lose the fish.' },
      { v: 'rod', name: 'Rod breaks', blurb: 'The rod always goes. No rod to break? The fish goes.' },
      { v: 'fish', name: 'Line breaks', blurb: 'The fish always gets away. Rods last forever.' } ] },
    { id: 'press', name: 'One More Cast', kind: 'choice', group: 'Fishing', choices: [
      { v: 'off', name: 'Off', blurb: 'One roll a turn. That’s your lot.' },
      { v: 'once', name: 'One more', blurb: 'Didn’t land it? You may roll once more, but it takes one fewer Snap to break something.' },
      { v: 'endless', name: 'Just one more...', blurb: 'Keep rolling as long as you dare. Snaps add up, and you lose a die each time.' } ] },
    { id: 'handful', name: 'One More Cast dice', kind: 'choice', group: 'Fishing', when: r => r.press === 'once', choices: [
      { v: 'all', name: 'The whole handful', blurb: 'Roll the lot again.' },
      { v: 'half', name: 'Half your dice', blurb: 'Round up. Safer, but it does less.' } ] },
    { id: 'toll', name: 'What One More Cast costs', kind: 'choice', group: 'Fishing', when: r => r.press !== 'off' && r.draw === 'refill', choices: [
      { v: 'all', name: 'No restock', blurb: 'Too busy fishing to draw cards. You start your next turn with whatever’s left in your hand.' },
      { v: 'one', name: 'One card short', blurb: 'Draw one fewer card than usual.' },
      { v: 'none', name: 'Nothing', blurb: 'So good you’d be daft not to do it every time.' } ] },
    { id: 'greed', name: 'If One More Cast snaps', kind: 'choice', group: 'Fishing', when: r => r.press !== 'off', choices: [
      { v: 'left', name: 'Jerk on your left picks', blurb: 'The player on your left decides what you lose.' },
      { v: 'you', name: 'You pick', blurb: 'Same as any other snap. Friendlier.' },
      { v: 'both', name: 'Lose the lot', blurb: 'Rod and fish both go. Greed is bad.' } ] },

    { id: 'weather', name: 'Weather die', kind: 'toggle', group: 'Extras',
      blurb: 'Roll for the weather at the start of every round. It affects everyone.' },
    { id: 'skip', name: 'Missing a turn', kind: 'choice', group: 'Extras', choices: [
      { v: 'full', name: 'Miss the lot', blurb: 'No cards, no roll. Go and get a drink.' },
      { v: 'soft', name: 'Just the roll', blurb: 'You still play cards, you just don’t get to fish.' } ] },
    { id: 'perks', name: 'Jerk perks', kind: 'toggle', group: 'Extras',
      blurb: 'Every character gets their own special power.' },
  ];

  const BASE = {
    target: 'auto', end: 'instant', rounds: 8,
    hand: 4, plays: 2, draw: 'refill', steal: 'top',
    starter: true, snap: 'choice', press: 'once', handful: 'all', toll: 'all', greed: 'left',
    weather: false, skip: 'full', perks: false,
  };

  const PRESETS = [
    { id: 'standard', name: 'Standard Jerk', tag: 'Start here',
      blurb: 'Four cards, play two, draw two. When it snaps, you pick what breaks. Miss the fish and you can gamble on One More Cast.',
      rules: {} },
    { id: 'oldschool', name: 'Old School', tag: 'Closest to the lumber game',
      blurb: 'First to 21. Draw one, play one. No rod, no roll. Two Snaps and your rod is firewood.',
      rules: { target: 21, hand: 5, plays: 1, draw: 'first', starter: false, snap: 'rod', press: 'off' } },
    { id: 'justonemore', name: 'Just One More', tag: 'Push your luck',
      blurb: 'Keep rolling until you land it, lose it or lose your nerve. Snaps add up.',
      rules: { press: 'endless' } },
    { id: 'forecast', name: 'Dodgy Forecast', tag: 'Weather die',
      blurb: 'Roll the weather every round. Sometimes it helps. Usually it helps someone else.',
      rules: { weather: true } },
    { id: 'quickdip', name: 'Quick Dip', tag: 'Short game',
      blurb: 'Three cards a turn and a short race. Good for a lunch break or a first go.',
      rules: { hand: 5, plays: 3, target: 15 } },
    { id: 'fullsend', name: 'Full Send', tag: 'Chaos',
      blurb: 'Bigger hands, weather, perks, and nothing in your bucket is safe.',
      rules: { hand: 6, plays: 3, steal: 'any', weather: true, perks: true, press: 'endless' } },
  ];

  /* The weather die: 1 to 6. Printed on a reference card for the physical game. */
  const WEATHER = [
    { id: 'storm',    name: 'Storm brewing',   text: '−1 die at Sea.' },
    { id: 'flood',    name: 'River’s up',      text: '−1 die in the River.' },
    { id: 'scorcher', name: 'Scorcher',        text: '−1 die unless you’ve got a Lucky Hat.' },
    { id: 'fog',      name: 'Pea-soup fog',    text: 'Nobody can see anybody. No Attack cards this round.' },
    { id: 'nice',     name: 'Lovely day',      text: '+1 die for everyone.' },
    { id: 'biting',   name: 'They’re biting',  text: 'Every roll gets a free Tug.' },
  ];

  /* Measured with tools/bench.js: stand-in players, a real-life pace of about 40 seconds a turn.
     MINUTES[preset][players]. BENCH rows are for 4 players: rounds, minutes, % of turns that land a fish,
     % of turns missed, lead changes, % of games won by whoever led at halfway. Re-run after changing cards. */
  const MINUTES = {
    standard:    { 2: 15, 3: 20, 4: 25, 5: 30, 6: 35, 7: 30, 8: 35 },
    oldschool:   { 2: 15, 3: 25, 4: 30, 5: 40, 6: 45, 7: 55, 8: 60 },
    justonemore: { 2: 15, 3: 20, 4: 25, 5: 30, 6: 35, 7: 30, 8: 35 },
    forecast:    { 2: 15, 3: 20, 4: 25, 5: 25, 6: 30, 7: 30, 8: 30 },
    quickdip:    { 2: 7, 3: 9, 4: 12, 5: 15, 6: 15, 7: 20, 8: 20 },
    fullsend:    { 2: 10, 3: 15, 4: 20, 5: 20, 6: 25, 7: 20, 8: 25 },
  };
  const BENCH = { games: 720, rows: {
    standard: [12, 27, 56, 11, 5, 47], oldschool: [13, 31, 29, 8, 3.7, 55], justonemore: [11, 27, 56, 12, 4.9, 49],
    forecast: [11, 26, 58, 10, 5, 49], quickdip: [5, 12, 56, 14, 2.9, 47], fullsend: [9, 20, 69, 14, 4.5, 48],
  } };

  const preset = id => PRESETS.find(p => p.id === id) || PRESETS[0];
  const make = (id, changes = {}) => ({ ...BASE, ...preset(id).rules, ...changes });
  const targetFor = (rules, players) => (rules.target === 'auto' ? TARGETS[players] : rules.target);
  const option = id => OPTIONS.find(o => o.id === id);

  /* Which settings differ from a preset. Used to label a tinkered ruleset. */
  const diff = (rules, id) => {
    const from = make(id);
    return OPTIONS.filter(o => rules[o.id] !== from[o.id] && (!o.when || o.when(rules)));
  };
  const describe = (o, v) => {
    if (o.kind === 'toggle') return v ? 'On' : 'Off';
    if (o.kind === 'choice') return o.choices.find(c => c.v === v).name;
    return v === 'auto' ? 'Auto' : String(v);
  };

  return { TARGETS, OPTIONS, PRESETS, WEATHER, BASE, MINUTES, BENCH, preset, make, targetFor, option, diff, describe };
})();
