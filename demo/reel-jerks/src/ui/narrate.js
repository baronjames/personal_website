/* narrate.js — turns game events into commentary. Returns { text, tone } or null for things not worth saying.
   tone colours the caption: good, bad, wow, or nothing.                                                      */

const Narrate = (() => {
  const { esc } = Dom;
  const colour = P => Cards.JERKS.find(j => j.id === P.jerk).colour;
  let turnOf = 0;                                                          // rotates between alternative lines
  const pick = (...lines) => lines[turnOf++ % lines.length];
  const an = n => (/^(the|a|an|drop|posh)\b/i.test(n) ? '' : /^[aeiou]/i.test(n) ? 'an ' : 'a ');
  const s = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  const WHY = {
    tealpeace: 'stuck behind a protest boat', storm: 'bailing out the boat', heatstroke: 'arguing with a bucket', gator: 'being chewed',
    shark: 'being chewed', nessie: 'filming a stick', browntrout: 'having a very long wash', sushi: 'in the toilet. Still', forecast: 'apologising to the weather',
  };

  function line(ev, g) {
    const N = i => `<b class="pn" style="--pc:${colour(g.players[i])}">${esc(g.players[i].name)}</b>`;
    const C = uid => `<b>${esc(Cards.def(uid).name)}</b>`;
    const list = uids => uids.map(C).join(uids.length === 2 ? ' and ' : ', ');
    const id = ev.uid && ev.uid.includes('.') ? Cards.idOf(ev.uid) : '';
    const water = w => (w === 'sea' ? 'the Sea' : 'the River');
    const T = (text, tone) => ({ text, tone });

    switch (ev.type) {
      case 'deal': return T('The cards are dealt. Friendships are suspended.');
      case 'weather': { const w = Rules.WEATHER.find(x => x.id === ev.id); return T(`<b>${w.name}.</b> ${w.text}`); }
      case 'reshuffle': return T(ev.deck === 'jerk' ? 'The bin gets tipped back into the Jerk deck. Some of it is still wet.' : `${ev.deck === 'sea' ? 'The Sea' : 'The River'} restocks itself.`);
      case 'turn': return T(`${N(ev.p)}’s turn.`);
      case 'skip': return T(`${N(ev.p)} ${ev.cards ? 'can’t roll this turn' : 'misses a turn'}: ${WHY[ev.uid ? Cards.idOf(ev.uid) : ''] || 'busy'}.${ev.roll ? ' But the rod’s on a forked stick, so it’s still fishing.' : ''}`, 'bad');
      case 'hammered': return T(`${N(ev.p)} can’t focus on the cards. Or the horizon.`, 'bad');
      case 'draw': return { baitshop: T(`${N(ev.p)} comes back with ${s(ev.uids.length, 'card')} and a kayak.`), mullet: T(`Party out the back. ${N(ev.p)} draws a card.`), bottle: T(`${N(ev.p)} shakes ${s(ev.uids.length, 'card')} out of the bottle.`), dave: null }[ev.why] || null;
      case 'peek': return T(`Beep. ${N(ev.p)} has two to choose from.`);
      case 'cast': { const c = Cards.def(ev.uid); return T(`${N(ev.p)} casts into ${water(ev.water)} and hooks ${an(c.name)}${C(ev.uid)}.`, c.keys.includes('legend') ? 'wow' : ''); }
      case 'play': return T(ev.target !== undefined ? `${N(ev.p)} plays ${C(ev.uid)} on ${N(ev.target)}.` : `${N(ev.p)} plays ${C(ev.uid)}.`);
      case 'equip': return T(ev.dual ? `${N(ev.p)} is holding two rods. Nobody feels safe.` : Cards.def(ev.uid).type === 'rod' ? `${N(ev.p)} picks up ${an(Cards.def(ev.uid).name)}${C(ev.uid)}.` : `${N(ev.p)} is now the proud owner of ${C(ev.uid)}.`);
      case 'buff': return T({ frenzy: `${N(ev.p)} can smell a frenzy.`, lure: `${N(ev.p)} lets the lure do the flirting.`, dynamite: `${N(ev.p)} lights the fuse. Everyone else takes a step back.`, beans: `${N(ev.p)} finishes the tin. Stand upwind.`, breakfast: `${N(ev.p)} eats all of it. All of it.`, sushi: `${N(ev.p)} eats the sushi. Brave.` }[id] || `+${s(Cards.def(ev.uid).bonus, 'die').replace('dies', 'dice')} for ${N(ev.p)} this turn.`);
      case 'discard': return T({ bin: `${N(ev.p)} bins ${list(ev.uids)}.`, bass: `The bass drops. So does ${N(ev.p)}’s ${list(ev.uids)}.`, nan: `Nan hits back. ${N(ev.p)} drops ${list(ev.uids)}.`, inspectgear: `${N(ev.p)} hands over the lot: ${list(ev.uids)}.`, inspecthand: `${N(ev.p)} throws away the evidence. ${s(ev.uids.length, 'card')} gone.` }[ev.why], ev.why === 'bin' ? '' : 'bad');
      case 'react': return T(`${N(ev.p)}: “${esc(Cards.def(ev.uid).name)}.”`, 'wow');
      case 'cancel': return T({ yeahnah: `${N(ev.p)} isn’t having it. ${C(ev.uid)} does nothing.`, stick: 'It was a stick. It was always a stick.', forecast: 'Not a cloud in the sky. Cancelled.', eye: `It misses ${N(ev.p)} completely.` }[ev.with], 'good');
      case 'bounce': return T(`Right back at you, ${N(ev.from)}!`, 'wow');
      case 'fizzle': return T(`${C(ev.uid)} fizzles. Nothing there to hit.`);
      case 'escape': return T({
        snip: `Snip. ${N(ev.p)}’s ${C(ev.uid)} swims off laughing.`, snap: `The line goes. ${C(ev.uid)} gets away from ${N(ev.p)}.`, shark: `The shark eats ${N(ev.p)}’s ${C(ev.uid)}. Rude.`,
        dogfish: `Woof. ${N(ev.p)}’s ${C(ev.uid)} bolts.`, ooze: `${N(ev.p)}’s ${C(ev.uid)} goes belly up.`, officer: `${N(ev.p)}’s ${C(ev.uid)} is undersize. Confiscated.`,
        finish: `${N(ev.p)} lets ${C(ev.uid)} go to make room.`, dynamite: `${N(ev.p)}’s ${C(ev.uid)} is now mostly mist.`, nonet: `No net, no second fish. ${C(ev.uid)} is off.`,
      }[ev.how], 'bad');
      case 'dump': return T(pick(`${N(ev.p)} throws ${C(ev.uid)} back. It’s not you.`, `${N(ev.p)} and ${C(ev.uid)} are seeing other people.`));
      case 'grounded': return T(`${N(ev.p)} will miss ${ev.turns > 1 ? 'two turns' : 'a turn'}.`, 'bad');
      case 'stick': return T({ sunburn: `${N(ev.p)} is medium rare.`, billy: `Billy moves in next to ${N(ev.p)}.`, fairy: `${N(ev.p)} is covered in glitter. It’s not coming off.`, slippery: `${N(ev.p)} is standing in something.`, onetoomany: `${N(ev.p)} loves you. ${N(ev.p)} loves everyone.` }[id], 'bad');
      case 'unstick': return ev.why === 'turn' ? null : T(ev.why === 'land' ? `A good catch fixes everything. ${N(ev.p)} shakes off ${list(ev.uids)}.` : ev.why === 'frenemy' ? `So minty. ${N(ev.p)} is cured of ${list(ev.uids)}.` : `${N(ev.p)} is over the ${list(ev.uids)}.`, 'good');
      case 'smell': return T(`Something drifts downwind. ${N(ev.p)} gets −1 die.`, 'bad');
      case 'snap': return ev.boom ? T('<b>BOOM.</b>', 'bad') : T(`<b>SNAP!</b> ${N(ev.p)} hears something give.`, 'bad');
      case 'held': return T(`${s(ev.snaps, 'Snap')}, and the Stiff Rod doesn’t even flinch.`, 'good');
      case 'nothingbroke': return T(`Something snapped, but ${N(ev.p)} had nothing left to lose.`);
      case 'loserod': return T({ snap: id === 'trusty' ? `${C(ev.uid)} breaks. ${N(ev.p)} reaches for the tape.` : `${N(ev.p)}’s ${C(ev.uid)} is firewood.`, flops: `The ${C(ev.uid)} goes over the side.`, dynamite: `${N(ev.p)}’s ${C(ev.uid)} lands three towns over.` }[ev.how], 'bad');
      case 'losegear': return T(ev.how === 'flops' ? `The worms have left ${N(ev.p)}. They took luggage.` : `There goes ${N(ev.p)}’s ${C(ev.uid)}.`, 'bad');
      case 'result': { const bits = []; if (ev.tugs) bits.push(s(ev.tugs, 'Tug')); if (ev.flops) bits.push(s(ev.flops, 'Flop')); if (ev.snaps) bits.push(s(ev.snaps, 'Snap')); return T(`${N(ev.p)} rolls ${bits.join(', ')}.${ev.tugs ? '' : ' Pathetic.'}`, ev.tugs ? '' : 'bad'); }
      case 'reroll': return T(`${N(ev.p)} has another go at ${s(ev.idx.length, 'die').replace('dies', 'dice')}.`);
      case 'untug': return T(ev.how === 'eel' ? 'The Eel slides all the way back down.' : `${N(ev.p)} is deep in conversation. ${s(ev.n, 'Tug')} gone.`, 'bad');
      case 'land': return T(`${N(ev.p)} lands ${an(Cards.def(ev.uid).name)}${C(ev.uid)}! ${ev.brags > 0 ? `+${s(ev.brags, 'Brag')}.` : ev.brags < 0 ? 'Oh no.' : 'Worth nothing at all.'}`, 'good');
      case 'goagain': return T(`${N(ev.p)} goes again!`, 'wow');
      case 'press': return T(`${N(ev.p)}: “One more cast!”`, 'wow');
      case 'freeroll': return T(`${N(ev.p)} gets a free roll while everyone else is bailing.`, 'wow');
      case 'norod': return T(`${N(ev.p)} has no rod, so there’s no roll. Just staring at water.`, 'bad');
      case 'rolloff': return ev.winner === null ? T('A tie. Roll again.') : T(`${N(ev.winner)} wins the roll.`);
      case 'raidfail': return T(`Caught with a hand in the bucket. ${N(ev.p)} gets nothing.`, 'bad');
      case 'stealfish': return T(`${N(ev.to)} nicks ${C(ev.uid)} out of ${N(ev.from)}’s bucket. ${s(ev.brags, 'Brag')} walks out the door.`, 'wow');
      case 'swapfish': return T(`${N(ev.a)} gives ${N(ev.b)} ${C(ev.gave)} and walks off with ${C(ev.got)}.`, 'wow');
      case 'stealline': return T(`${N(ev.to)} finishes the job: ${C(ev.uid)}, straight off ${N(ev.from)}’s line.`, 'wow');
      case 'untangle': return T(ev.swapped ? `${N(ev.p)} sorts out the lines. Everyone’s got a different fish now.` : `${N(ev.p)} sorts out the lines and keeps ${C(ev.uid)}.`);
      case 'nick': return T(`${N(ev.to)} nicks ${N(ev.from)}’s ${C(ev.uid)}. Fell off a boat.`, 'wow');
      case 'confiscate': return T(`${C(ev.uid)} is under 50 cm. Confiscated from ${N(ev.p)}’s bucket.`, 'bad');
      case 'ooze': return T(`Toxic ooze spills into ${water(ev.water)}. It’s probably fine.`, 'bad');
      case 'seagulls': return T(`The gulls lift ${s(ev.uids.length, 'card')} off ${N(ev.from)}.`, 'bad');
      case 'swaphands': return T(`Everyone passes their hand to the ${ev.dir === 1 ? 'left' : 'right'}.`);
      case 'take': return T(`${N(ev.p)} pulls ${C(ev.uid)} out of the bin and wipes it on their shorts.`);
      case 'tale': return T(`${N(ev.p)}’s ${C(ev.fish)} was <b>THIS</b> big. +1 Brag.`, 'good');
      case 'contest': return T(Cards.idOf(ev.uid) === 'weighin' ? 'Fish on the scales, everyone.' : 'Rods out, everyone.');
      case 'trophy': return T(`${N(ev.p)} wins ${C(ev.uid)}. +${s(Cards.def(ev.uid).brags, 'Brag')}.`, 'good');
      case 'middle': return T('The next fish of 60 cm or more wins the Fishing Comp.');
      case 'grouproll': return T('Is that... no. Is it?');
      case 'sushi': return ev.sick ? T(`${N(ev.p)}’s stomach makes a noise like a bath emptying.`, 'bad') : T(`${N(ev.p)} gets away with the sushi. This time.`);
      case 'reverse': return T('And turn around. Play goes the other way.');
      case 'crabs': return ev.to === ev.from ? T(`${N(ev.from)} has crabs. Awkward.`, 'bad') : T(`${N(ev.from)} gives ${N(ev.to)} crabs.`, 'bad');
      case 'lob': return T(`${N(ev.p)} picks up the ${C(ev.uid)} and lobs it at ${N(ev.target)}.`);
      case 'boots': return T(ev.from !== null ? `A matching pair! ${N(ev.p)} takes the Gumboots right off ${N(ev.from)}’s feet.` : `A matching pair! ${N(ev.p)} gets Gumboots.`, 'good');
      case 'lastcalls': return T(`${N(ev.p)} has hit the target. Everybody else gets one last cast.`, 'wow');
      case 'win': return T(`${N(ev.p)} wins!`, 'wow');
      default: return null;
    }
  }
  return { line, colour };
})();
