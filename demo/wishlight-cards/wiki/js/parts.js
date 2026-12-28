/* What the pages are made of: words with links in, pictures, tables, seals, maps, and a slider for luck. pages.js decides what goes where. */
(function () {
    'use strict';
    const WL = window.WL, K = window.WIKI, {facts: F, notes: N} = K, UI = WL.UI, h = K.h = UI.h, add = UI.add, {mins, pc, n1, n2, big, list, count, cap} = F, PLAIN = '#a48aa0';

    /* ================================================================ things the wiki remembers for itself, which isn't much. The diary's none of its business */
    const KEY = 'wishlight.wiki', mem = K.mem = {all: false, peeled: {}, lamp: 'auto'}; try { Object.assign(mem, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* a clean slate, then */ } K.keep = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* it'll have to remember by itself */ } };
    K.open = (kind, id) => !!(mem.all || mem.peeled[kind + ':' + id] || F.has(kind, id));

    /* ================================================================ words */
    const code = t => h('code', t), INK = /(\[\[[^\]]+\]\]|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/;
    K.broken = []; /* links that don't go anywhere. There shouldn't be any */
    K.link = (to, ...kids) => { const [id] = to.split('~'), p = K.page(id); if (!p) { K.broken.push(to); return h('span', kids); } return h('a', {href: '#' + to}, kids.length ? kids : K.title(p)); };
    /* [[somewhere|words]], *leaning*, **standing up straight** and `code` */
    K.text = t => t instanceof Node ? t : String(t).split(INK).map(s => { if (!s) return null; if (s.startsWith('[[')) { const [to, w] = s.slice(2, -2).split('|'); return K.link(to, ...(w ? K.text(w) : [])); } if (s.startsWith('**')) return h('strong', K.text(s.slice(2, -2))); if (s.length > 2 && s[0] === '*' && s.endsWith('*')) return h('em', K.text(s.slice(1, -1))); if (s.length > 2 && s[0] === '`') return code(s.slice(1, -1)); return s; });
    const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    /* a page, from a list of bits. See guides.js for what they can be */
    K.write = bits => bits.flat(3).map(b => {
        if (!b) return null; if (b instanceof Node) return b; if (typeof b === 'string') return h('p', K.text(b)); if (b.h) return h('h2', {id: 's-' + (b.id || slug(b.h)), 'data-short': b.short || null}, K.text(b.h)); if (b.h3) return h('h3', K.text(b.h3)); if (b.ul || b.ol) return h(b.ul ? 'ul' : 'ol', (b.ul || b.ol).filter(Boolean).map(q => h('li', K.text(q))));
        if (b.dl) return h('dl.words', b.dl.map(q => [h('dt', K.text(q[0])), h('dd', K.text(q[1]))])); if (b.table) return K.table(b.table, b.rows, b); if (b.mallow) return K.margin(b.mallow); if (b.say) return h('blockquote', K.text(b.say)); if (b.el) return b.el(); return null;
    });
    /* somebody's written in the margin */
    K.margin = t => h('aside.margin', h('img', {src: 'img/mallow/0.webp', width: 64, height: 64, alt: 'Mallow', loading: 'lazy'}), h('p', K.text(t)));

    /* ================================================================ pictures */
    const SIZE = {cards: [384, 629], pairs: [384, 629], things: [220, 360], fusses: [248, 248], sulks: [288, 288], mallow: [320, 320], wear: [216, 216], ground: [160, 160], parts: [156, 168], maps: [620, 620], shots: [960, 540]};
    /* if it hasn't been drawn yet, its icon will do */
    K.pic = (kind, id, alt, o) => { o = o || {}; const s = SIZE[kind] || [], im = h('img', {src: `img/${kind === 'wear' ? 'mallow/wear' : kind}/${id}.webp`, alt: alt || '', loading: o.now ? 'eager' : 'lazy', decoding: 'async'}); if (s[0]) { im.width = s[0]; im.height = s[1]; } if (o.cls) im.className = o.cls; im.onerror = () => { K.lost = (K.lost || []).concat(im.getAttribute('src')); if (o.icon) im.replaceWith(h('span.stand', {role: alt ? 'img' : null, 'aria-label': alt || null}, K.mark(o.icon, o.col))); else im.remove(); }; return im; };
    /* the game's own icons. If somebody asks for one there isn't, they get a question mark */ const ink = f => (name, col) => { try { return f(name, col || PLAIN); } catch (e) { K.broken.push('icon ' + name); return f('query', col || PLAIN); } }, inked = ink(UI.mark), bare = ink(UI.icon); K.mark = (name, col, o) => h('i.mark', Object.assign({'aria-hidden': 'true', style: {backgroundImage: inked(name, col)}}, o)); K.icon = (name, col) => h('i.mark', {'aria-hidden': 'true', style: {backgroundImage: bare(name, col)}});
    K.candy = n => h('span.candy', K.icon('candy', '#ff8fbe'), h('span.vh', 'Star candy: '), big(n));
    /* three little numbers everybody's got */
    const GOOD = [['Attack', 'burst', '#f0607f'], ['Guard', 'ward', '#6f8ff0'], ['Help', 'clover', '#6fbf5a']];
    K.good = id => h('div.good', GOOD.map((g, i) => { const n = WL.CARDS[id].good[i]; return h('div', K.mark(g[1], g[2]), h('span', g[0]), h('span.dots', {role: 'img', 'aria-label': `${n} out of 5`}, [1, 2, 3, 4, 5].map(j => h('i', {style: j <= n ? {background: g[2]} : null})))); }));

    /* ================================================================ tables. On a phone a wide one is dealt out as a pile of small ones instead, so nothing ever has to be dragged sideways */
    const cell = (c, boxed) => { const t = Array.isArray(c) ? c : c === null || c === undefined || c === '' ? null : K.text(c); return t && boxed ? h('div', t) : t; };
    K.table = (heads, rows, o) => { o = o || {}; const wide = !o.tight && heads.length > 2; return h('table' + (wide ? '.wide' : '') + (o.cls ? '.' + o.cls : ''), o.cap ? h('caption', K.text(o.cap)) : null, heads.some(Boolean) ? h('thead', h('tr', heads.map(t => h(t ? 'th' : 'td', t ? {scope: 'col'} : null, K.text(t))))) : null, h('tbody', rows.map(r => h('tr', r.map((c, i) => h(i ? 'td' : 'th', i ? {'data-l': typeof heads[i] === 'string' ? heads[i].replace(/[*[\]]/g, '') : ''} : {scope: 'row'}, cell(c, wide && i))))))); };
    /* one that can be put in order. cols: {name, get(row) for sorting, show(row)} */
    K.sorted = (cols, rows, o) => {
        let by = o && o.by || 0, down = !!(o && o.down); const body = h('tbody'), heads = cols.map((c, i) => h('th', {scope: 'col'}, c.get ? h('button.sort', {onclick: () => { if (by === i) down = !down; else { by = i; down = typeof c.get(rows[0]) === 'number'; } deal(); }}, c.name) : c.name)), deal = () => { const g = cols[by].get, l = rows.slice().sort((a, b) => { const x = g(a), y = g(b); return (x < y ? -1 : x > y ? 1 : 0) * (down ? -1 : 1); }); heads.forEach((t, i) => { if (i === by) t.setAttribute('aria-sort', down ? 'descending' : 'ascending'); else t.removeAttribute('aria-sort'); }); body.textContent = ''; add(body, l.map(r => h('tr', cols.map((c, i) => h(i ? 'td' : 'th', i ? {'data-l': c.name} : {scope: 'row'}, i ? c.show(r) : h('span.whom', c.show(r))))))); };
        deal(); return h('table.sorts' + (o && o.cls ? '.' + o.cls : ''), h('thead', h('tr', heads)), body);
    };

    /* ================================================================ the box in the corner that says who somebody is */
    K.box = o => h('aside.box', {'aria-label': `${o.name}, at a glance`, style: {'--c': o.col || '#e2aa48', '--cp': o.pale || '#fff0e0'}}, o.pic ? h('div.portrait' + (o.tall ? '.tall' : ''), o.pic) : null, o.under || null, h('dl', o.rows.filter(r => r && r[1] !== null && r[1] !== undefined && r[1] !== false).map(r => h('div', h('dt', r[0]), h('dd', Array.isArray(r[1]) || r[1] instanceof Node ? r[1] : K.text(r[1]))))));
    /* a picture with a name under it, that goes somewhere */
    K.tile = o => h('a.tile' + (o.cls ? '.' + o.cls : ''), {href: '#' + o.to, style: o.pale ? {'--cp': o.pale, '--c': o.col} : null}, h('span.im', o.pic), h('b', o.name), o.small ? h('small', o.small) : null, o.got ? h('span.got', {title: o.got}, h('span.vh', o.got)) : null);
    K.tiles = (l, cls) => h('div.tiles' + (cls ? '.' + cls : ''), l);

    /* ================================================================ seals. A hint on the outside, and the answer underneath for anybody who'd rather */
    K.seal = (kind, id, o, make) => {
        if (K.open(kind, id)) return h('div.opened', make()); const el = h('div.seal' + (o.big ? '.big' : ''), h('i.wax', {'aria-hidden': 'true'}), h('div', o.title ? h('b', o.title) : null, h('p', K.text(o.hint))), h('button.btn.soft.small', {'aria-label': `${o.button || 'Peel it open'}${o.title ? ': ' + o.title : ''}`, onclick: () => { mem.peeled[kind + ':' + id] = 1; K.keep(); const got = h('div.opened.fresh', {tabindex: -1}, make()); el.replaceWith(got); got.focus({preventScroll: true}); if (o.then) o.then(); }}, o.button || 'Peel it open')); return el;
    };
    /* the switch for people who like to know how it ends */
    K.sealer = o => { const b = h('button.switch', {role: 'switch', 'aria-checked': String(!!mem.all), onclick: () => { mem.all = !mem.all; K.keep(); K.turn({stay: true}); }}, h('i')); return h('div.sealer', h('div', h('b', 'Show me everything'), h('small', mem.all ? 'No seals anywhere. You asked.' : o && o.why || 'Some surprises are sealed until you’ve found them yourself.')), h('label', h('span.vh', 'Show me everything'), b)); };

    /* ================================================================ an afternoon, from beginning to end */
    const lots = id => N.plural[id] || WL.Foes.KINDS[id].name + 's', kindOf = id => K.link('fusses/' + id, WL.Foes.KINDS[id].name), lotsOf = id => K.link('fusses/' + id, lots(id)); K.lots = lots;
    const NTH = ['The first', 'The second', 'The last'], HAPPENS = {
        lantern: () => ['twinkle', '#f0a52a', [K.link('start/ground~lanterns', 'A wish gets stuck in a lantern'), '. Follow the arrow.']], parade: (e, st) => ['candy', '#ff7fb0', st ? [cap(count(e.n)) + ' ', lotsOf(e.who), ' come through in a line, trying not to be noticed.'] : ['A parade: ', count(e.n), ' runaways in a line, with sweets in their pockets.']], crown: (e, st) => ['crown', '#e0982a', st ? ['A ', K.link('start/words', 'crowned'), ' ', kindOf(e.who), '. It’s got a present.'] : ['Somebody ', K.link('start/words', 'crowned'), ' turns up, with a present.']],
        ring: (e, st) => ['swirl', '#8f6fe0', st ? [`${cap(count(e.n))} `, lotsOf(e.who), ' make a circle round you.'] : [`${e.n} Fusses make a circle round you, and start walking in.`]], flock: (e, st) => ['wind', '#4aa88c', st ? [`${cap(count(e.n))} `, lotsOf(e.who), ' arrive from one side, all at once.'] : [`${e.n} arrive from one side, all at once.`]],
        card: (e, st) => { const S = st && WL.STAGES[st], who = !S ? null : e.final ? S.spirits[S.spirits.length - 1] : S.guests ? null : S.spirits[e.n]; return ['heart', '#e8568c', [h('strong', `${NTH[e.n]} card turns up`), !st ? '.' : who ? [': ', K.link('cards/' + who, WL.CARDS[who].name), '.'] : ['. It’s somebody you know, in a hat, come round for the evening.'], e.final ? ' Seal her and everybody’s calm.' : '']]; }
    };
    K.timeline = st => h('ol.line', F.plan(st || 'park').events.map(e => { const [ic, col, words] = HAPPENS[e.k](e, st); return h('li' + (e.k === 'card' ? '.card' : ''), h('time', mins(e.t)), K.mark(ic, col), h('span', words)); }));
    /* who's about, and when. Darker is more of them */
    K.crowd = id => {
        const st = WL.STAGES[id], p = F.plan(id), l = st.foes.concat(p.waves.flatMap(w => w.who.map(q => q[0]))).filter((k, i, a) => a.indexOf(k) === i).map(k => ({k, w: F.haunts(k).find(q => q.id === id)})).filter(q => q.w).sort((a, b) => a.w.first - b.w.first), top = Math.max(...l.map(q => Math.max(...q.w.strip)));
        return h('div.crowd', h('div.row.when', {'aria-hidden': 'true'}, h('span'), h('span.strip', [0, 5, 10].map(m => h('em', m + ':00')))), l.map(q => { const K1 = WL.Foes.KINDS[q.k], w = q.w; return h('div.row', h('a', {href: '#fusses/' + q.k}, K.pic('fusses', q.k, '', {icon: 'puff'}), K1.name), h('span.strip', {role: 'img', 'aria-label': w.from === null ? `Only at ${list(w.events.map(e => mins(e.t)))}` : `From ${mins(w.from)}`}, p.waves.map((v, i) => { const s = w.strip[i]; return h('i', {title: `${mins(v.t)} to ${mins(v.to)}: ${s ? s > 0.99 ? 'everybody' : `about 1 in ${Math.round(1 / s)}` : 'not about'}`, style: {flexGrow: v.to - v.t, '--k': s ? (0.16 + 0.84 * s / top).toFixed(2) : 0}}); }), w.events.map(e => h('b', {title: `${mins(e.t)}`, style: {left: e.t / 6 + '%'}})))); }), h('p.key', h('i', {role: 'img', 'aria-label': 'Pale pink'}), ' is a few of them, ', h('i.full', {role: 'img', 'aria-label': 'Dark pink'}), ' is a lot of them, and ', h('b', {role: 'img', 'aria-label': 'A gold diamond'}), ' is a special appearance.'));
    };

    /* ================================================================ quality, and what luck does to it */
    K.grades = () => h('div.grades', WL.GRADES.map((g, i) => h('div', {style: {'--c': g.col, '--cp': g.pale}}, h('b', g.name), h('span', `${Math.round(WL.odds(1)[i] * 100)} in 100`), h('p', g.kind))));
    K.luck = () => {
        const bars = WL.GRADES.map(g => h('div', {style: {'--c': g.col}}, h('span', g.name), h('i', h('u')), h('b'))), say = h('output'), four = h('p'), set = v => { const o = WL.odds(v); bars.forEach((b, i) => { b.children[1].firstChild.style.width = (o[i] * 100).toFixed(1) + '%'; b.children[2].textContent = o[i] < 0.1 ? (o[i] * 100).toFixed(1) + '%' : pc(o[i]); }); say.textContent = v > 1.001 ? `${pc(v - 1)} more luck` : 'Ordinary luck'; const f = Math.min(1, (v - 1) * 0.5); four.textContent = `Epic or better: ${pc(o[2] + o[3])} of what you’re offered. ${f > 0.001 ? `Four to choose from: ${pc(f)} of the time.` : 'Always three to choose from.'}`; }, r = h('input', {type: 'range', min: '1', max: '3', step: '0.05', 'aria-label': 'How lucky are you?', oninput: () => set(+r.value)}); r.value = '1'; set(1);
        return h('div.luck', h('div.top', h('label', 'How lucky are you?'), say), r, h('div.bars', bars), four);
    };

    /* ================================================================ what's lying about */
    const FROM = {drop: 'Everybody you soothe leaves one.', magnet: 'One turns up every minute or so if there’s enough lying about. Now and then somebody drops one.', heart: 'Jars, doorsteps, friends round the edge, and the occasional Fuss.', gift: 'Crowned ones and lanterns.', candy: 'All over the place. Anybody running away has three.', jar: 'They just turn up.', letter: 'Lanterns, now and then a jar, and the stepping stones.', bomb: 'Jars, and once in a very long while a Fuss.', tea: 'Once in a very long while, a Fuss.'};
    K.ground = () => h('div.finds', Object.keys(WL.THINGS).map(k => h('div', K.pic('ground', k, '', {icon: 'gem'}), h('div', h('b', WL.THINGS[k].name), h('p', WL.THINGS[k].kind), h('small', FROM[k])))));

    /* ================================================================ maps. The picture was taken from straight above; the pins go on afterwards */
    K.map = id => {
        const st = WL.STAGES[id], M = N.marks[id] || {}, R = st.half + 2.6, spot = (x, z) => ({left: (50 + x / R * 50).toFixed(2) + '%', top: (50 + z / R * 50).toFixed(2) + '%'}), see = (N.places[id] || {}).see || [], pins = [], rows = [], say = h('p.said', {'aria-live': 'polite'}, 'Press a pin to see what it is.');
        let on = null; const show = (k, name, text) => { on = on === k ? null : k; pins.concat(rows).forEach(p => p.classList.toggle('on', p.dataset.k === on)); say.textContent = on ? `${name}. ${text}` : 'Press a pin to see what it is.'; };
        const pin = (k, cls, x, z, inside, name, text) => { const b = h('button.pin.' + cls, {'data-k': k, 'aria-label': name, style: spot(x, z), onclick: () => show(k, name, text)}, inside); pins.push(b); return b; };
        const sights = see.map((q, i) => pin('s' + i, 'sight', q[1], q[2], String(i + 1), q[0], q[3])), sulks = WL.SULK_IDS.filter(k => WL.SULKS[k].stage === id).map(k => { const q = WL.SULKS[k]; return pin('b' + k, 'sulk', q.at[0], q.at[1], K.pic('sulks', k, '', {icon: 'zzz', col: q.col}), q.name, `Asleep ${q.where}.`); });
        const more = []; (M.doors || []).forEach((q, i) => more.push(pin('d' + i, q[2] ? 'spot.grand' : 'spot', q[0], q[1], K.icon('door', q[2] ? '#8a5fd0' : '#f0842a'), q[2] ? 'The big house' : 'A porch light', q[2] ? 'Won’t answer until you’ve done the other eight.' : 'Stand on the mat to knock.'))); (M.rings || []).forEach((q, i) => more.push(pin('r' + i, 'spot', q[0], q[1], K.icon('fairyring', '#c94fb0'), 'A fairy ring', 'In one, out of another.'))); (M.pads || []).forEach((q, i) => more.push(pin('t' + i, 'spot.tiny', q[0], q[1], K.icon('toadstool', '#e0505a'), 'A red toadstool', 'It bounces.'))); if (M.stones) more.push(pin('n', 'spot', M.stones[0], M.stones[1], K.icon('note', '#4a9be0'), 'The stepping stones', 'Play them from the lowest note to the highest.')); if (M.track) more.push(pin('tr', 'spot', M.track, 0, K.icon('train', '#d9304c'), 'The railway', 'Stand on the line and the train will pick you up.'));
        see.forEach((q, i) => rows.push(h('li', {'data-k': 's' + i}, h('b', q[0]), ' ', q[3])));
        return h('div.map', h('div.plan', K.pic('maps', id, `${st.name} from above`, {now: 1}), more, sights, sulks), say, rows.length ? h('ol.sights', rows) : null);
    };

    /* ================================================================ who holds hands with whom. Everybody has two friends, so if you follow it round you end up where you started */
    K.ring = () => {
        const R = F.rings(), out = h('div.rings'), mid = h('div.mid', {'aria-live': 'polite'}), C = WL.CARDS; let who = null;
        const tell = id => { who = id; mid.textContent = ''; const c = C[id]; add(mid, K.pic('cards', id, '', {icon: c.icon, col: c.col, now: 1}), h('b', K.link('cards/' + id, c.name)), h('ul', WL.pairs(id).map(u => h('li', 'With ', K.link('cards/' + WL.mate(u, id), C[WL.mate(u, id)].short), ': ', K.link('pairs/' + u, WL.UNIONS[u].name))))); out.querySelectorAll('.bead').forEach(b => { const f = b.dataset.id; b.classList.toggle('on', f === id); b.classList.toggle('pal', WL.friends(id).includes(f)); b.setAttribute('aria-pressed', String(f === id)); }); };
        R.forEach((ids, r) => { const n = ids.length, el = h('div.ring' + (r ? '.little' : '')), at = i => { const a = i / n * Math.PI * 2 - Math.PI / 2; return [50 + 44 * Math.cos(a), 50 + 44 * Math.sin(a)]; }, NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('aria-hidden', 'true'); ids.forEach((id, i) => { const u = WL.unionOf(id, ids[(i + 1) % n]); if (!u) return; const [a, b] = [at(i), at((i + 1) % n)], l = document.createElementNS(NS, 'line'); Object.entries({x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: WL.UNIONS[u].col, 'stroke-width': r ? 3 : 1.5, 'stroke-linecap': 'round'}).forEach(q => l.setAttribute(...q)); svg.appendChild(l); }); el.appendChild(svg); ids.forEach((id, i) => { const [x, y] = at(i); el.appendChild(h('button.bead', {'data-id': id, 'aria-label': C[id].name, title: C[id].name, style: {left: x + '%', top: y + '%', '--c': C[id].col, '--cp': C[id].pale}, onclick: () => tell(id)}, K.icon(C[id].icon, C[id].deep))); }); if (!r) el.appendChild(mid); out.appendChild(el); });
        tell('blossom'); return out;
    };
})();
