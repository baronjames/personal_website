/* card.js — how a card looks, at any size. Everything is sized in cqw (percent of the card's own width),
   so the same markup works as a thumbnail, in your hand, blown up, and on a print sheet.              */

const CardUI = (() => {
  const { esc } = Dom;
  const K = Kit;

  /* Pictures are turned into blob URLs once and reused, so the browser only draws each one once. */
  const urls = new Map();
  const url = (key, make) => {
    if (!urls.has(key)) urls.set(key, URL.createObjectURL(new Blob([make()], { type: 'image/svg+xml' })));
    return urls.get(key);
  };
  const artist = id => (FishArt.F[id] ? FishArt : ThingArt.ids.includes(id) ? ThingArt : SceneArt);
  const art = id => url('art:' + id, () => artist(id).scene(id));
  const sprite = id => url('sprite:' + id, () => FishArt.sprite(id));
  const face = (jerk, mood = 'idle') => url(`face:${jerk}:${mood}`, () => JerkArt.portrait(jerk, mood));
  const cutout = (jerk, mood = 'idle') => url(`cut:${jerk}:${mood}`, () => JerkArt.portrait(jerk, mood, null));
  const backArt = deck => url('back:' + deck, () => SceneArt.back(deck));

  const word = (str, o) => K.lettering(str, { edge: K.INK, ...o });
  const rich = text => esc(text).replace(/\*([^*]+)\*/g, '<b>$1</b>');

  const ICONS = {
    tug: '<path d="M12 3v9a5 5 0 1 0 10 0V9" transform="translate(-4 1)"/><path d="M15 12l3-4 3 4" transform="translate(0 -1)"/><circle cx="8" cy="3" r="1.4"/>',
    flop: '<path d="M3 13c3-5 9-5 12 0-3 5-9 5-12 0zM15 13l6-4v8z"/><path d="M6.4 11.6l1.8 1.8M8.2 11.6l-1.8 1.8"/>',
    snap: '<path d="M4 20L10 13M20 4l-6 7M9 8l1 3 3-1M15 16l-1-3-3 1M5 5l3 2M19 19l-3-2"/>',
    star: '<path d="M12 2.6l2.8 6 6.5.8-4.8 4.5 1.3 6.5L12 17.2l-5.8 3.2 1.3-6.5L2.7 9.4l6.5-.8z"/>',
    die: '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="12" cy="12" r="1.2"/>',
    critter: '<circle cx="6" cy="10" r="2"/><circle cx="10" cy="6" r="2"/><circle cx="14.4" cy="6" r="2"/><circle cx="18" cy="10" r="2"/><path d="M12 11c3 0 5.4 3 5.4 5.600S14.600 20 12 20s-5.400-.800-5.400-3.400S9 11 12 11z"/>',
    weather: '<path d="M7 15a4 4 0 0 1 .6-8 5.400 5.400 0 0 1 10.200 1.400A3.400 3.400 0 0 1 17.400 15z"/><path d="M12.600 13l-3 5h4l-2.400 4"/>',
  };
  Object.assign(ICONS, {
    undo: '<path d="M4 9h10a6 6 0 0 1 0 12h-3M4 9l5-5M4 9l5 5"/>', log: '<path d="M5 4h14v16H5zM8.500 9h7M8.500 13h7M8.500 17h4"/>', cards: '<rect x="3" y="6" width="11" height="15" rx="2" transform="rotate(-8 8 13)"/><rect x="10" y="4" width="11" height="15" rx="2" transform="rotate(8 15 11)"/>',
    book: '<path d="M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14"/>', sound: '<path d="M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>', mute: '<path d="M4 9v6h4l5 4V5L8 9zM17 9.500l5 5M22 9.500l-5 5"/>',
    fast: '<path d="M4 6l7 6-7 6zM12 6l7 6-7 6z"/>', home: '<path d="M4 11l8-7 8 7M6 10v10h12V10"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', hand: '<rect x="4" y="7" width="9" height="13" rx="1.600" transform="rotate(-12 8 13)"/><rect x="11" y="6" width="9" height="13" rx="1.600" transform="rotate(10 15 12)"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', swap: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>', print: '<path d="M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z"/>', chart: '<path d="M4 20V4M4 20h16M8 16v-5M13 16V7M18 16v-8"/>', shuffle: '<path d="M3 6h4l10 12h4M3 18h4l3-3.600M14 9.600L17 6h4M18 3l3 3-3 3M18 15l3 3-3 3"/>',
  });
  const icon = (name, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;

  const waterOf = (c, uid) => (uid ? Cards.waterOf(uid) : c.river ? 'river' : 'sea');
  const tone = (c, uid) => (c.type === 'fish' ? waterOf(c, uid) : c.type);

  function typeLine(c, uid) {
    if (c.type === 'fish') return c.junk ? 'Not a fish' : waterOf(c, uid) === 'river' ? 'River fish' : 'Sea fish';
    return Cards.TYPES[c.type].name + (c.tag ? ` <i>·</i> ${icon(c.tag)}${Cards.TAGS[c.tag].name}` : '');
  }
  const cm = n => (n >= 1000 ? `${n / 100} m` : `${n} cm`);
  const ruler = n => `<span class="c-ruler"><span>${cm(n)}</span></span>`;

  /* c: a card definition. o.uid picks river/sea for boots. o.tugs fills in the track. */
  function face_(c, o = {}) {
    const t = tone(c, o.uid);
    const brag = c.brags !== undefined ? `<span class="c-brag${c.brags < 0 ? ' neg' : ''}">${icon('star')}${word(String(c.brags).replace('-', '−'), { w: 11 })}</span>` : '';
    let stats = '';
    if (c.type === 'fish') stats = `<div class="c-stats"><span class="c-need">${word(String(c.tugs), { w: 11 })}</span><span class="c-track${c.tugs > 10 ? ' two-rows' : c.tugs > 8 ? ' small' : ''}">${Array.from({ length: c.tugs }, (_, i) => `<i${i < (o.tugs || 0) ? ' class="on"' : ''}></i>`).join('')}</span>${ruler(c.cm)}</div>`;
    if (c.type === 'rod') {
      const best = Math.max(c.dice, c.river || 0, c.sea || 0);
      stats = `<div class="c-stats"><span class="c-dice">${Array.from({ length: best }, (_, i) => `<i${i >= c.dice ? ' class="maybe"' : ''}></i>`).join('')}</span>${ruler(c.cm)}</div>`;
    }
    const need = c.type === 'fish' ? `${c.tugs} Tugs to land, worth ${c.brags} Brags, ${cm(c.cm)}. ` : '';
    return `<article class="card t-${t}${c.text ? '' : ' plain'}${c.text && Cards.plain(c.text).length > (stats ? 78 : 104) ? ' wordy' : ''}" aria-label="${esc(c.name)}. ${need}${esc(Cards.plain(c.text || ''))}"><div class="c-in">
      <header class="c-title">${word(c.name)}</header>
      <div class="c-art"><img src="${art(c.id)}" alt="" draggable="false">${brag}</div>${stats}
      <div class="c-panel"><p class="c-type">${typeLine(c, o.uid)}</p>${c.text ? `<p class="c-text">${rich(c.text)}</p>` : ''}<p class="c-flavour">${esc(c.flavour)}</p></div>
      <footer class="c-foot">${c.no ? `RJ ${String(c.no).padStart(3, '0')}` : 'RJ 000'}</footer></div></article>`;
  }
  const card = (uidOrId, o = {}) => {
    const uid = uidOrId.includes('.') ? uidOrId : null;
    const c = uidOrId === 'starter' ? Cards.STARTER : Cards.byId[uid ? Cards.idOf(uid) : uidOrId];
    return face_(c, { uid, ...o });
  };
  const back = deck => `<article class="card back b-${deck}" aria-label="${deck} card, face down"><div class="c-in"><img src="${backArt(deck)}" alt="" draggable="false"></div></article>`;
  const deckOf = uid => (Cards.def(uid).type === 'fish' ? Cards.waterOf(uid) : 'jerk');

  /* A round token for things in play: gear hanging on the jetty, the top fish in a bucket. */
  const chip = (uid, o = {}) => {
    const c = Cards.def(uid);
    return `<button type="button" class="chip t-${tone(c, uid)} ${o.cls || ''}" data-key="chip-${uid}" data-uid="${uid}" data-zoom="${uid}" data-act="zoom" data-arg="${uid}" title="${esc(c.name)}"><img src="${c.type === 'fish' ? sprite(c.id) : art(c.id)}" alt="${esc(c.name)}" draggable="false"></button>`;
  };

  return { art, sprite, face, cutout, backArt, word, rich, icon, card, back, chip, deckOf, tone, cm, url };
})();
