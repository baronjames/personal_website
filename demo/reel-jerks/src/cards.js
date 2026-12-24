/* cards.js — every card in the box.
   This is the single source of truth: the game, the card library, the rulebook, the
   print sheets and the CSV export all read from here.

   text    what the card does. Keep it under ~120 characters so it fits a real card.
           *asterisks* make bold.
   flavour the joke.
   fine    rulings, shown in the card library.
   n       copies in the Jerk deck. Fish use river / sea instead.                        */

const Cards = (() => {
  const TYPES = {
    rod:      { name: 'Rod',      plural: 'Rods',      blurb: 'Decides how many dice you roll. One at a time, unless you are showing off.' },
    gear:     { name: 'Gear',     plural: 'Gear',      blurb: 'Stays in front of you and keeps working until somebody ruins it.' },
    item:     { name: 'Item',     plural: 'Items',     blurb: 'One use. Usually extra dice for this turn, then it goes in the bin.' },
    action:   { name: 'Action',   plural: 'Actions',   blurb: 'Does its thing once. Some start a contest and are worth Brags to the winner.' },
    attack:   { name: 'Attack',   plural: 'Attacks',   blurb: 'Ruins somebody’s day. The reason this game exists.' },
    reaction: { name: 'Reaction', plural: 'Reactions', blurb: 'Play it when it is not your turn. Draw a replacement straight away.' },
    fish:     { name: 'Fish',     plural: 'Fish',      blurb: 'Get enough Tugs on it and it is yours. For now.' },
  };

  const TAGS = {
    critter: { name: 'Critter', blurb: 'Stopped by It’s Just a Stick.' },
    weather: { name: 'Weather', blurb: 'Stopped by Forecast: Clear and Eye of the Storm.' },
  };

  /* ---------------------------------------------------------------- rods */
  const rods = [
    { id: 'bamboo', name: 'Bamboo Rod', n: 5, dice: 3, cm: 240,
      text: 'Roll *3 dice*.',
      flavour: 'Organic. Sustainable. Goes limp under pressure.' },
    { id: 'stiff', name: 'Stiff Rod', n: 2, dice: 3, cm: 180,
      text: 'Roll *3 dice*. It never breaks: *ignore Snaps*.',
      flavour: 'If it lasts more than four hours, call a doctor.',
      fine: ['Nothing of yours breaks from a roll, so you keep the fish as well.',
             'If you are dual wielding, the other rod can still break.',
             'It will not save you from Dynamite.'] },
    { id: 'long', name: 'The Overcompensator', n: 3, dice: 4, cm: 460,
      text: 'Roll *4 dice*.',
      flavour: 'Nobody asked. He told us anyway.',
      fine: ['The longest rod in the box, which is the whole point when somebody plays Size Matters.'] },
    { id: 'fly', name: 'Fly Rod', n: 2, dice: 2, river: 5, cm: 270,
      text: 'Roll *5 dice in the River*, but only 2 at Sea.',
      flavour: 'Psst. Your fly’s undone.' },
    { id: 'biggame', name: 'Big Game Rod', n: 2, dice: 2, sea: 5, cm: 210,
      text: 'Roll *5 dice at Sea*, but only 2 in the River.',
      flavour: 'Comes with a chair, a harness and a divorce.' },
    { id: 'trusty', name: 'Old Trusty', n: 2, dice: 3, cm: 150,
      text: 'Roll *3 dice*. Can’t be nicked. If it breaks, take it *back into your hand*.',
      flavour: '90% tape. 10% denial.' },
    { id: 'myfirst', name: 'My First Rod', n: 1, dice: 3, cm: 60,
      text: 'Roll *3 dice*. Once a turn you may *reroll all your Flops*.',
      flavour: 'For ages 3 to 6. You are 47.' },
    { id: 'net', name: 'Dodgy Net', n: 1, dice: 2, cm: 0,
      text: 'Roll *2 dice*. Fish *two at once*: every Tug counts on both. Missed turns count double.',
      flavour: 'Twice the fish. Half the legality.',
      fine: ['Cast a second fish the moment you set it up. You can mix River and Sea.',
             'If a card makes you miss a turn while you’re using the net, you miss two.',
             'If you lose the net while holding two fish, you pick which one gets away.',
             'Anything that loses “your fish” loses both.',
             'It has no length. Do not bring it to Size Matters.'] },
    { id: 'harpoon', name: 'Harpoon', n: 2, dice: 6, cm: 130,
      text: 'Roll *6 dice*. If you roll *2 or more Flops*, it’s gone.',
      flavour: 'Subtle.',
      fine: ['Count Flops after any rerolls. Tugs from that roll still count.'] },
  ];

  /* ---------------------------------------------------------------- gear */
  const gear = [
    { id: 'hat', name: 'Lucky Hat', n: 3,
      text: '*+1 die*. Sunburn and Heatstroke can’t touch you.',
      flavour: 'Unwashed since 1994. That’s where the luck is.' },
    { id: 'gumboots', name: 'Gumboots', n: 2,
      text: '*+1 die*. Slippery When Wet and Later, Alligator can’t touch you.',
      flavour: 'Waterproof. Works both ways, sadly.',
      fine: ['Land two Soggy Boots and you get these for free, wherever they are.'] },
    { id: 'tinny', name: 'The Tinny', n: 2,
      text: '*+2 dice at Sea*. Ignore *Deep*.',
      flavour: 'Floats. Usually. Bring a bucket.' },
    { id: 'waders', name: 'Waders', n: 2,
      text: '*+2 dice in the River*.',
      flavour: 'Rubber trousers up to the nipples. Phwoar.' },
    { id: 'sinker', name: 'Lead Sinker', n: 2,
      text: 'Ignore *Deep*, and roll *+2 dice* against Deep fish.',
      flavour: 'Goes down faster than your last relationship.' },
    { id: 'titanium', name: 'Titanium Line', n: 2,
      text: 'It takes *one more Snap* to break anything. Can’t be Snipped. You can’t play Plenty More Fish.',
      flavour: 'Strong enough to hold your marriage together.' },
    { id: 'tacklebox', name: 'Tackle Box', n: 2,
      text: 'Hold *2 more cards*.',
      flavour: 'Full of tackle. Nobody knows what tackle is.',
      fine: ['If you lose it you don’t bin the extra cards. You just stop refilling to the bigger hand.'] },
    { id: 'extension', name: 'Rod Extension', n: 2, cm: 150,
      text: '*+1 die* and *+150 cm*. When rods get compared, slap it down for free.',
      flavour: 'You replied to one of those emails.' },
    { id: 'handsfree', name: 'Hands-Free Kit', n: 2,
      text: 'When you *miss a turn*, you still get to cast and roll. Just no cards.',
      flavour: 'It’s a forked stick. That’ll be eighty bucks.' },
    { id: 'baitbox', name: 'Bottomless Bait Box', n: 2,
      text: '*+2 dice*. Roll *2 or more Flops* and they crawl off: bin it.',
      flavour: 'The bottom fell out. Hence the name.' },
    { id: 'finder', name: 'Fish Finder', n: 1,
      text: 'When you cast, *draw 2 fish and keep 1*.',
      flavour: 'Beeps at fish. Beeps at rocks. Beeps at you.',
      fine: ['Both come from the same water. The one you don’t want goes in the bin.'] },
    { id: 'padlock', name: 'Padlocked Bucket', n: 1,
      text: 'Nobody can nick, swap or confiscate your *landed fish*.',
      flavour: 'The code is 1234.',
      fine: ['You can still swap your own top fish if you want to.'] },
  ];

  /* --------------------------------------------------------------- items */
  const items = [
    { id: 'worms', name: 'Can of Worms', n: 4, bonus: 2,
      text: '*+2 dice* this turn.',
      flavour: 'Well, you’ve opened it now.' },
    { id: 'beans', name: 'Cold Baked Beans', n: 2, bonus: 2,
      text: '*+2 dice* this turn. Then pass it on: the next player gets *−1 die*. They’ll know why.',
      flavour: 'Silent. Violent. Downwind.' },
    { id: 'breakfast', name: 'Hearty Breakfast', n: 2, bonus: 4,
      text: '*+4 dice* this turn, but it has to be the *only card* you play.',
      flavour: 'Eggs, bacon, snags, beans, chips, defibrillator.' },
    { id: 'sushi', name: 'Petrol Station Sushi', n: 2, bonus: 3,
      text: '*+3 dice* this turn. After you roll, roll one more die: on a *1*, miss your next turn.',
      flavour: 'Best before Tuesday. Which Tuesday? Exactly.' },
    { id: 'frenemy', name: 'Fisherman’s Frenemy', n: 3, bonus: 1,
      text: '*Bin everything stuck to you*, and get *+1 die* this turn.',
      flavour: 'So minty you can hear colours.' },
    { id: 'lure', name: 'Flirty Lure', n: 3,
      text: 'This turn, *reroll* any Flops and Snaps you like, once.',
      flavour: 'She’s out of your league. You’re a trout.' },
    { id: 'dynamite', name: 'Dynamite', n: 2, bonus: 5,
      text: '*+5 dice* this turn. If it *breaks*, you lose your fish, your rod and all your gear.',
      flavour: 'Technically a lure.',
      fine: ['“Breaks” means enough Snaps to break something, usually two.',
             'If the same roll lands the fish, you keep the fish. The rest still goes up.'] },
  ];

  /* ------------------------------------------------------------- actions */
  const actions = [
    { id: 'plenty', name: 'Plenty More Fish', n: 3,
      text: 'Dump the fish on your line and *cast again*.',
      flavour: 'It’s not you. It’s the smell.' },
    { id: 'frenzy', name: 'Fishing Frenzy', n: 2,
      text: 'Land a fish this turn? *Cast and roll again.* Keep going until you don’t.',
      flavour: 'They’re jumping in the boat. One of them bit Kev.' },
    { id: 'dual', name: 'Dual Wield', n: 2,
      text: 'Play it with a rod from your hand. Now you’ve got *two rods*. Roll them both.',
      flavour: 'Two rods. Zero coordination.',
      fine: ['Costs one play for the pair.',
             'If you lose either rod, this card goes in the bin and you’re back to one.'] },
    { id: 'swapmeet', name: 'Swap Meet', n: 1,
      text: 'Everyone passes their *whole hand* left or right. Your call.',
      flavour: 'One careful owner. Smells like him.' },
    { id: 'baitshop', name: 'Bait Shop Run', n: 2,
      text: '*Draw 3 cards.*',
      flavour: 'In for worms. Out with a kayak.' },
    { id: 'bindive', name: 'Bin Diving', n: 1,
      text: 'Take *any card* you like from the Jerk discard pile.',
      flavour: 'One jerk’s trash is another jerk’s trash.' },
    { id: 'weighin', name: 'The Weigh-In', n: 2, brags: 2,
      text: 'Everyone holds up their *top fish*. Biggest one wins this card.',
      flavour: 'Stop putting rocks in it, Dave.',
      fine: ['Compare centimetres, not Brags. Ties roll off.', 'You need at least one landed fish to enter.'] },
    { id: 'sizematters', name: 'Size Matters', n: 2, brags: 2,
      text: 'Everyone whips out their *rod*. Longest one wins this card.',
      flavour: 'It’s cold out here, alright?',
      fine: ['Stick & String is 100 cm. Dual wielders add both rods together. Ties roll off.'] },
    { id: 'comp', name: 'Fishing Comp', n: 2, brags: 3,
      text: 'Leave this in the middle. The next fish of *60 cm or more* that anyone lands wins it.',
      flavour: 'First prize: a hat. Second prize: two hats.' },
    { id: 'nessie', name: 'Nessie Sighting', n: 2, tag: 'critter',
      text: 'Everyone else rolls a die. On *1 to 3* they’re busy filming it: miss a turn.',
      flavour: 'Blurry photo to follow.' },
  ];

  /* ------------------------------------------------------------- attacks */
  const attacks = [
    { id: 'snip', name: 'Snip!', n: 3,
      text: 'Cut a player’s line. *Their fish gets away.*',
      flavour: 'Whoops. Slipped. Eleven times.' },
    { id: 'finish', name: 'Finish ’Em Off', n: 2,
      text: '*Steal the fish* on a player’s line, Tugs and all. Yours gets away.',
      flavour: 'They did the hard yards. You got the happy ending.',
      fine: ['If they’re using a Dodgy Net you pick one of the two.'] },
    { id: 'tangled', name: 'Tangled Lines', n: 2,
      text: 'You and a player with a fish on each roll a die. Winner *picks which fish* is theirs, Tugs and all.',
      flavour: 'This isn’t what it looks like.' },
    { id: 'switcheroo', name: 'The Old Switcheroo', n: 2,
      text: '*Swap your top fish* with another player’s top fish.',
      flavour: 'Look! Over there! Some water!' },
    { id: 'raid', name: 'Bucket Raid', n: 2,
      text: 'Roll off against a player. Win, and you *nick the top fish* out of their bucket.',
      flavour: 'Finders keepers. Also, thieves keepers.',
      fine: ['A die each, highest wins, ties roll again. Lose and you just look silly.'] },
    { id: 'nicked', name: 'Nicked!', n: 3,
      text: 'Steal a *rod or piece of gear* from a player and use it straight away.',
      flavour: 'Fell off the back of a boat.',
      fine: ['Nick a rod and your old one goes in the bin.', 'You can’t nick gear you already have.'] },
    { id: 'tealpeace', name: 'Teal Peace', n: 2,
      text: 'A player *misses their next turn*.',
      flavour: 'The good ship ROYGBIV Warrior has parked on your spot.' },
    { id: 'storm', name: 'Storm’s Coming', n: 2, tag: 'weather',
      text: 'Everyone else *fishing the Sea* misses their next turn.',
      flavour: 'Red sky at night, you’re alright. This isn’t that.' },
    { id: 'sunburn', name: 'Sunburn', n: 2, tag: 'weather', nasty: -1,
      text: '*Nasty.* A player with no hat gets *−1 die*.',
      flavour: 'Medium rare.' },
    { id: 'heatstroke', name: 'Heatstroke', n: 1, tag: 'weather',
      text: 'A player with no hat *misses their next turn*.',
      flavour: 'He’s been arguing with the bucket for an hour.' },
    { id: 'shark', name: 'Shark!', n: 2, tag: 'critter',
      text: 'On a player *fishing the Sea*. They lose their fish or miss a turn. Their pick.',
      flavour: 'He only wanted a nibble. Of everything.' },
    { id: 'gator', name: 'Later, Alligator', n: 2, tag: 'critter',
      text: 'On a player *fishing the River*. They miss their next turn.',
      flavour: 'In a while... no, hang on, he’s got Trev.' },
    { id: 'billy', name: 'Free Billy', n: 2, tag: 'critter', nasty: -1,
      text: '*Nasty.* He’s a bit of a jerk, actually. A player gets *−1 die*.',
      flavour: 'They didn’t free him. They evicted him.' },
    { id: 'fairy', name: 'River Fairy', n: 2, tag: 'critter', nasty: -2,
      text: '*Nasty.* A player gets *−2 dice in the River*.',
      flavour: 'Beard. Tutu. No further questions.' },
    { id: 'mermaid', name: 'Mermaid (Probably)', n: 1, tag: 'critter',
      text: 'On a player *fishing the Sea*. They stop to chat: take *every Tug* off their fish.',
      flavour: 'Gary. That’s a manatee, Gary.' },
    { id: 'ooze', name: 'Toxic Ooze', n: 1,
      text: 'Pick River or Sea. *Every fish on a line there* goes belly up. Yes, yours too.',
      flavour: 'Council says it’s “probably fine”.' },
    { id: 'officer', name: 'Fisheries Officer', n: 2,
      text: 'Check a player’s line and top fish. Anything *under 50 cm* is confiscated.',
      flavour: 'Sir, this is a sardine.' },
    { id: 'inspector', name: 'Gear Inspector', n: 1,
      text: 'A player bins *all their gear* or *their whole hand*. Their pick.',
      flavour: 'That’s not a life jacket. That’s a cushion.',
      fine: ['Rods aren’t gear. They’re safe from this one.'] },
    { id: 'slippery', name: 'Slippery When Wet', n: 2, tag: 'weather', nasty: -2,
      text: 'A player gets *−2 dice* on their next turn.',
      flavour: 'That’s what the sign said.' },
    { id: 'onetoomany', name: 'One Too Many', n: 1,
      text: 'On their next turn, a player *can’t play any cards*. They can still roll. Sort of.',
      flavour: '“I love you guys. No, I LOVE you guys.”' },
    { id: 'seagulls', name: 'Thieving Seagulls', n: 1, tag: 'critter',
      text: 'Take *2 random cards* from a player’s hand.',
      flavour: 'They were never after the chips.' },
  ];

  /* ----------------------------------------------------------- reactions */
  const reactions = [
    { id: 'yeahnah', name: 'Yeah, Nah', n: 3,
      text: '*Cancel* a card somebody just played on you.',
      flavour: 'The full legal defence.',
      fine: ['On a card that hits everybody, it only saves you.'] },
    { id: 'noyou', name: 'No, You', n: 2,
      text: '*Bounce* a card back at the jerk who played it on you.',
      flavour: 'Primary school rules apply.',
      fine: ['Swap places: it is now as if you played it on them.',
             'If it can’t work on them, it just fizzles.',
             'Yes, they can No, You your No, You.'] },
    { id: 'stick', name: 'It’s Just a Stick', n: 2,
      text: '*Cancel any Critter card*, for everybody.',
      flavour: 'Shark? Stick. Gator? Stick. Nessie? Big stick.' },
    { id: 'forecast', name: 'Forecast: Clear', n: 2, bonus: 2,
      text: '*Cancel any Weather card*. Whoever played it misses a turn. Or play it on your turn for *+2 dice*.',
      flavour: 'Forty percent chance of shut up.' },
    { id: 'eye', name: 'Eye of the Storm', n: 1,
      text: 'A *Weather card* misses you, and you get a *free roll* right now.',
      flavour: 'Eerily calm. Great time for a wee.',
      fine: ['No fish on? Then you just get missed.'] },
    { id: 'tale', name: 'Tall Tale', n: 2, brags: 1, cm: 100,
      text: 'Stick it to your *top fish*: *+1 Brag* and *+100 cm*. Play it on your turn, or when fish get compared.',
      flavour: 'It was THIS big.',
      fine: ['It stays with the fish. If the fish gets nicked, so does the story.'] },
  ];

  /* ---------------------------------------------------------------- fish */
  const fish = [
    /* river */
    { id: 'tiddler', name: 'Tiddler', river: 3, tugs: 1, brags: 1, cm: 6,
      text: '', flavour: 'Technically a fish.' },
    { id: 'spawn', name: 'Salmon Spawn', river: 2, tugs: 1, brags: 1, cm: 2,
      text: 'Land it: *go again*. Cast and roll.',
      flavour: 'Nine thousand kids. No child support.' },
    { id: 'browntrout', name: 'Brown Trout', river: 1, tugs: 2, brags: 0, cm: 18, junk: true,
      text: 'Land it: *lob it at someone*. They miss a turn having a wash.',
      flavour: 'That’s... not a trout.',
      fine: ['Yeah, Nah dodges it. No, You catches it and throws it back.', 'It stays in your bucket afterwards. Sorry.'] },
    { id: 'carp', name: 'Carp Diem', river: 5, tugs: 2, brags: 2, cm: 45,
      text: '', flavour: 'Seize the carp.' },
    { id: 'catfish', name: 'Catfish', river: 4, tugs: 4, brags: 4, cm: 70, keys: ['ninelives'],
      text: '*Nine Lives*: nothing can take it off your line except a Dogfish.',
      flavour: 'Looked different in the photos.',
      fine: ['If a roll breaks something, it has to be your rod.', 'You can still dump it yourself with Plenty More Fish.', 'Once it’s landed it is a normal fish and can be nicked.'] },
    { id: 'mullet', name: 'Mullet', river: 4, tugs: 4, brags: 3, cm: 40,
      text: 'Land it: *draw a card*.',
      flavour: 'Business up front. Party out the back.' },
    { id: 'dogfish', name: 'Dogfish', river: 2, tugs: 4, brags: 4, cm: 65,
      text: 'When you cast it, *every Catfish* on anyone’s line bolts.',
      flavour: 'Who’s a good fish? Who’s a good fish?' },
    { id: 'goldfish', name: 'Flushed Goldfish', river: 1, tugs: 4, brags: 5, cm: 35,
      text: '', flavour: 'You flushed him in 2009. He remembers.' },
    { id: 'eel', name: 'Eel', river: 2, tugs: 5, brags: 5, cm: 90, keys: ['slips'],
      text: '*Slippery*: roll no Tugs and it slides all the way back down.',
      flavour: 'Wet, wriggly and up your sleeve.' },
    { id: 'trolley', name: 'Shopping Trolley', river: 1, tugs: 5, brags: 1, cm: 100, junk: true,
      text: 'Land it: take any *Gear* from the discard pile.',
      flavour: 'One wobbly wheel. Catch of the day.' },
    { id: 'trout', name: 'Trout Pout', river: 2, tugs: 6, brags: 7, cm: 62,
      text: '', flavour: 'She’s had work done.' },
    { id: 'sturgeon', name: 'Sturgeon General', river: 1, tugs: 8, brags: 9, cm: 190, keys: ['noitems'],
      text: 'You can’t use *Items* while he’s on your line.',
      flavour: 'Warning: fishing may cause sitting.' },
    { id: 'gotaway', name: 'The One That Got Away', river: 1, tugs: 10, brags: 12, cm: 300, keys: ['legend'],
      text: '*Legend*: if it gets away, shuffle it back into the River deck.',
      flavour: 'Nobody will ever believe you.' },

    /* both */
    { id: 'boot', name: 'Soggy Boot', river: 1, sea: 2, tugs: 4, brags: 1, cm: 30, junk: true, keys: ['sticky'],
      text: 'Can’t be nicked. Land *two* and take Gumboots, even off someone’s feet.',
      flavour: 'There’s something in the toe.',
      fine: ['Take the Gumboots from the Jerk deck, the bin or another player. Shuffle the deck if you went through it.',
             'Neither boot can be nicked, swapped or confiscated, so they protect whatever is under them.'] },

    /* sea */
    { id: 'prawn', name: 'Raw Prawn', sea: 2, tugs: 1, brags: 1, cm: 9,
      text: '', flavour: 'Don’t come it with me.' },
    { id: 'seaweed', name: 'Seaweed', sea: 2, tugs: 1, brags: 1, cm: 120, junk: true, keys: ['sticky'],
      text: 'Can’t be nicked or swapped.',
      flavour: 'Nature’s wet sock.',
      fine: ['Only your top fish can be nicked, so seaweed on top keeps the good stuff underneath safe.'] },
    { id: 'crabs', name: 'A Bad Case of Crabs', sea: 2, tugs: 2, brags: -2, cm: 14,
      text: 'Land it: *give it to someone else*. They have crabs now.',
      flavour: 'There’s a cream for that.',
      fine: ['Yeah, Nah means you keep them. So does No, You.', 'Crabs in your bucket can be nicked. Good luck finding a volunteer.'] },
    { id: 'bottle', name: 'Message in a Bottle', sea: 1, tugs: 3, brags: 1, cm: 28, junk: true,
      text: 'Land it: *draw 3 cards*.',
      flavour: '“We’ve been trying to reach you about your boat’s warranty.”' },
    { id: 'clownfish', name: 'Clownfish', sea: 1, tugs: 3, brags: 3, cm: 11,
      text: '', flavour: 'Does kids’ parties. Cries in the van.' },
    { id: 'hoki', name: 'Hoki Pokey', sea: 3, tugs: 4, brags: 4, cm: 75,
      text: 'Land it: *turn around*. Play now goes the other way.',
      flavour: 'That’s what it’s all about.' },
    { id: 'squid', name: 'Squid Pro Quo', sea: 2, tugs: 4, brags: 2, cm: 110,
      text: 'Land it: you may *swap it* for another player’s top fish.',
      flavour: 'You scratch my back, I’ll ink yours.' },
    { id: 'blobfish', name: 'Blobfish', sea: 2, tugs: 4, brags: 6, cm: 30, keys: ['deep'],
      text: '*Deep*: −2 dice.',
      flavour: 'Looks like your uncle. Has your uncle’s legs.' },
    { id: 'bass', name: 'Drop Bass', sea: 3, tugs: 5, brags: 5, cm: 60,
      text: 'Land it: everyone else *drops a random card*.',
      flavour: 'Wub wub wub.' },
    { id: 'salmon', name: 'Smoked Salmon', sea: 3, tugs: 5, brags: 6, cm: 80,
      text: '', flavour: 'Forty a day since he was a fry.' },
    { id: 'snapper', name: 'Angry Snapper', sea: 2, tugs: 5, brags: 7, cm: 55, keys: ['snappy'],
      text: '*Snappy*: it takes one fewer Snap to break something.',
      flavour: 'Woke up on the wrong side of the reef.' },
    { id: 'angler', name: 'Anglerfish', sea: 1, tugs: 6, brags: 9, cm: 50, keys: ['deep'],
      text: '*Deep*: −2 dice.',
      flavour: 'She’s fishing for you.' },
    { id: 'lobster', name: 'Posh Lobster', sea: 1, tugs: 6, brags: 8, cm: 45,
      text: '', flavour: 'Costs more than your boat.' },
    { id: 'tuna', name: 'Piano Tuna', sea: 2, tugs: 8, brags: 10, cm: 210,
      text: '', flavour: 'You can tune a piano, but you can’t... oh.' },
    { id: 'kraken', name: 'Kraken a Cold One', sea: 1, tugs: 13, brags: 15, cm: 1300, keys: ['legend'],
      text: '*Legend*: if it gets away, shuffle it back into the Sea deck.',
      flavour: 'Eight arms. Eight beers. No regrets.' },
  ];

  const KEYS = {
    deep:      { name: 'Deep',       text: 'Roll 2 fewer dice, unless you have The Tinny or a Lead Sinker.' },
    ninelives: { name: 'Nine Lives', text: 'Nothing can take it off your line except a Dogfish.' },
    slips:     { name: 'Slippery',   text: 'If a roll has no Tugs, take every Tug off it.' },
    snappy:    { name: 'Snappy',     text: 'It takes one fewer Snap to break something.' },
    legend:    { name: 'Legend',     text: 'If it gets away it is shuffled back into its deck, not binned.' },
    sticky:    { name: 'Can’t be nicked', text: 'Once landed it can’t be nicked, swapped or confiscated.' },
    noitems:   { name: 'Doctor’s orders', text: 'You can’t play Items while it is on your line.' },
  };

  /* The rod you always have. Printed on your Jerk card, so it can’t be lost, nicked or broken. */
  const STARTER = { id: 'starter', name: 'Stick & String', type: 'rod', dice: 2, cm: 100,
    text: 'Roll *2 dice*. Can’t break. Already has.', flavour: 'It’s a stick. With string.' };

  /* ---------------------------------------------------------- characters
     Colours identify players all over the table, so this set is checked: neighbours stay distinguishable
     with every common kind of colour blindness. If you change one, check it against the others. */
  const JERKS = [
    { id: 'bazza',  name: 'Bazza',       colour: '#d3411d', bio: 'Peaked in 1989. The hair stayed.',
      perk: 'Beer Muscles',         perkText: '+1 die whenever nobody has fewer Brags than you.' },
    { id: 'shazza', name: 'Shazza',      colour: '#e046a4', bio: 'Will fight you for a car park.',
      perk: 'Big Handbag',          perkText: 'Hold 1 more card.' },
    { id: 'kev',    name: 'Cap’n Kev',   colour: '#1f90de', bio: 'Bought the hat online. Never been on a boat.',
      perk: 'Sea Legs',             perkText: '+1 die at Sea.' },
    { id: 'nan',    name: 'Nan',         colour: '#8146bf', bio: 'Four foot ten of pure spite.',
      perk: 'Hits Back',            perkText: 'Whoever plays an attack on you drops a random card.' },
    { id: 'dave',   name: 'Dodgy Dave',  colour: '#b48d1b', bio: 'Knows a bloke. Is the bloke.',
      perk: 'Knows a Bloke',        perkText: 'When you bin a card, draw another one straight away.' },
    { id: 'trev',   name: 'Big Trev',    colour: '#3b7b47', bio: 'No neck. No worries.',
      perk: 'Absolute Unit',        perkText: 'It takes one more Snap to break your stuff.' },
    { id: 'wormy',  name: 'Wormy',       colour: '#ef731a', bio: 'Do not look in his pockets.',
      perk: 'Pocket Worms',         perkText: '+1 die in the River.' },
    { id: 'pam',    name: 'Dr Pam',      colour: '#199890', bio: 'Marine biologist. Should know better.',
      perk: 'Actual Qualifications', perkText: 'When you cast, draw 2 fish and keep 1.' },
  ];

  /* ------------------------------------------------------------- indexes */
  const all = [];
  const add = (type, list) => list.forEach(c => { c.type = type; c.fine = c.fine || []; c.keys = c.keys || []; all.push(c); });
  add('rod', rods); add('gear', gear); add('item', items); add('action', actions);
  add('attack', attacks); add('reaction', reactions); add('fish', fish);
  all.forEach((c, i) => { c.no = i + 1; });
  const byId = Object.fromEntries(all.map(c => [c.id, c]));

  const idOf = uid => uid.slice(0, uid.indexOf('.'));
  const def = uid => byId[idOf(uid)];
  /* A fish’s water lives in its uid ("boot.s1"), because boots swim everywhere. */
  const waterOf = uid => (uid[uid.indexOf('.') + 1] === 's' ? 'sea' : 'river');

  /* Physical card list, e.g. ["snip.1", "snip.2", ...]. Decks: jerk, river, sea. */
  const build = deck => all.flatMap(c => {
    if (deck === 'jerk') return c.type === 'fish' ? [] : Array.from({ length: c.n }, (_, i) => `${c.id}.${i + 1}`);
    if (c.type !== 'fish') return [];
    return Array.from({ length: c[deck] || 0 }, (_, i) => `${c.id}.${deck[0]}${i + 1}`);
  });
  const copies = c => (c.type === 'fish' ? (c.river || 0) + (c.sea || 0) : c.n);
  const plain = text => text.replace(/\*/g, '');

  return { TYPES, TAGS, KEYS, STARTER, JERKS, all, byId, idOf, def, waterOf, build, copies, plain };
})();
