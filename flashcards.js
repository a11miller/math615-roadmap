// Definition flashcards: one card per approved definition.
import { el, m, plain, speakable, clear, announce, setTitle, link, select, nextId } from './dom.js';
import { load, save } from './storage.js';

export function flashcardsView() {
  let D; let state; let area; let deckSel;
  const marks = () => load('flashcards', {});
  function deckCards() {
    const mk = marks();
    let cards = D.cards.filter((c) => state.deck === 'all' || c.topic === state.deck || `U${c.unit}` === state.deck);
    if (state.filter === 'learning') cards = cards.filter((c) => mk[c.id] !== 'known');
    if (state.order === 'shuffled') {
      let t = state.seed >>> 0; // mulberry32 seeded shuffle, so the order stays stable while you study
      const rand = () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
      cards = cards.slice();
      for (let i = cards.length - 1; i > 0; i -= 1) { const j = Math.floor(rand() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
    }
    return cards;
  }
  function renderCard(focusFront) {
    const cards = deckCards();
    clear(area);
    if (!cards.length) { area.append(el('p', { class: 'notice', text: 'No cards left in this selection. Choose another deck or show all cards.' })); return; }
    state.index = Math.max(0, Math.min(state.index, cards.length - 1));
    const c = cards[state.index];
    const n = D.node.get(c.def_id);
    const mk = marks();
    const backId = nextId('back');
    const back = el('div', { id: backId, class: 'card-back', hidden: !state.flipped },
      el('h3', { text: 'Definition' }), el('p', { class: 'definition', math: c.definition }),
      el('dl', { class: 'facts' },
        el('dt', { text: 'Context' }), el('dd', { math: c.context }),
        c.notation && c.notation !== '—' ? [el('dt', { text: 'Notation' }), el('dd', { math: c.notation })] : null,
        c.related.length ? [el('dt', { text: 'Related' }), el('dd', {}, c.related.map((r, k) => [k ? '; ' : '', link(`#/expert/${r}`, D.labelOf(r), ' ', m(D.node.get(r).title))]))] : null),
      c.example ? el('div', { class: 'example' }, el('h3', { text: 'Example' }), el('p', { math: c.example }),
        el('p', { class: 'muted', text: c.exampleSource === 'standard' || (c.exampleSource || '').startsWith('standard') ? 'Standard example (not printed in the notes).' : `Source: ${c.exampleSource}` })) : null,
      el('p', { class: 'muted', text: `Source: ${c.source}` }),
      el('p', {}, link(`#/expert/${c.def_id}`, 'See where this definition is used')));
    const flip = el('button', { type: 'button', class: 'primary', 'aria-expanded': String(state.flipped), 'aria-controls': backId,
      text: state.flipped ? 'Hide definition' : 'Show definition', onclick: () => {
        state.flipped = !state.flipped; back.hidden = !state.flipped;
        flip.setAttribute('aria-expanded', String(state.flipped)); flip.textContent = state.flipped ? 'Hide definition' : 'Show definition';
        if (state.flipped) announce('Definition shown below the term.');
      } });
    const markBtn = (value, text) => el('button', { type: 'button', 'aria-pressed': String(mk[c.id] === value), text, onclick: () => {
      const all = marks(); all[c.id] = value; save('flashcards', all);
      announce(value === 'known' ? `${speakable(c.term)} marked as known.` : `${speakable(c.term)} marked as still learning.`);
      go(1);
    } });
    const status = mk[c.id] === 'known' ? 'You marked this card “I know this”.' : mk[c.id] === 'learning' ? 'You marked this card “Still learning”.' : 'Not yet marked.';
    area.append(
      el('p', { class: 'count', text: `Card ${state.index + 1} of ${cards.length}` }),
      el('article', { class: 'flashcard', 'aria-labelledby': 'fc-term' },
        el('div', { class: 'card-front' },
          el('p', { class: 'card-meta' }, el('span', { class: 'badge', text: c.courseLabel }), ' ', el('span', { class: 'badge', text: `${c.topic} · ${plain(D.topicTitle(c.topic))}` }),
            n.clarified ? el('span', { class: 'badge', text: 'Clarified from notes' }) : null),
          el('h2', { id: 'fc-term', tabindex: '-1', math: c.term })),
        flip, back),
      el('p', { class: 'muted', text: status }),
      el('div', { class: 'btn-row', role: 'group', 'aria-label': 'Rate this card' }, markBtn('known', 'I know this'), markBtn('learning', 'Still learning')),
      el('div', { class: 'btn-row', role: 'group', 'aria-label': 'Move between cards' },
        el('button', { type: 'button', text: 'Previous card', onclick: () => go(-1) }),
        el('button', { type: 'button', text: 'Next card', onclick: () => go(1) })));
    history.replaceState(null, '', `#/flashcards?deck=${encodeURIComponent(state.deck)}&card=${encodeURIComponent(c.id)}`);
    if (focusFront) document.getElementById('fc-term').focus();
  }
  function go(delta) {
    const cards = deckCards();
    if (!cards.length) return renderCard(true);
    state.index = (state.index + delta + cards.length) % cards.length;
    state.flipped = false;
    renderCard(true);
    announce(`Card ${state.index + 1} of ${cards.length}: ${speakable(cards[state.index].term)}`);
  }
  return {
    key: () => 'flashcards',
    render(main, ctx) {
      D = ctx.D;
      setTitle('Definition Flashcards');
      const deck = ctx.params.get('deck') || 'all';
      state = { deck: D.topic.has(deck) || /^U[1-7]$/.test(deck) ? deck : 'all', filter: 'all', order: 'course', seed: 1, index: 0, flipped: false };
      const want = ctx.params.get('card');
      if (want) {
        const c = D.card.get(want);
        if (c && state.deck !== 'all' && c.topic !== state.deck && `U${c.unit}` !== state.deck) state.deck = 'all';
        const k = deckCards().findIndex((x) => x.id === want); if (k >= 0) state.index = k;
      }
      main.append(el('h1', { tabindex: '-1', text: 'Definition Flashcards' }),
        el('p', { class: 'lede', text: `One card for each of the ${D.cards.length} definitions. Read the term, recall the definition, then reveal it and rate yourself. Ratings are saved only in this browser.` }));
      const opts = [['all', `All definitions (${D.cards.length})`],
        ...D.topics.map((t) => [t.id, `${t.id} · ${plain(t.title)} (${D.cards.filter((c) => c.topic === t.id).length})`]),
        ...Object.entries(D.meta.units).map(([u, name]) => [`U${u}`, `Unit ${u}: ${name} (${D.cards.filter((c) => String(c.unit) === u).length})`])];
      deckSel = select(nextId('deck'), 'Deck', opts, state.deck, (v) => { state.deck = v; state.index = 0; state.flipped = false; renderCard(false); announce(`${deckCards().length} cards in this deck`); });
      const filt = select(nextId('filt'), 'Show', [['all', 'All cards'], ['learning', 'Cards not yet marked “I know this”']], 'all', (v) => { state.filter = v; state.index = 0; state.flipped = false; renderCard(false); announce(`${deckCards().length} cards`); });
      const ord = select(nextId('ord'), 'Order', [['course', 'Course order'], ['shuffled', 'Shuffled']], 'course', (v) => { state.order = v; state.seed = (Date.now() % 1000) + 1; state.index = 0; state.flipped = false; renderCard(false); announce(v === 'shuffled' ? 'Cards shuffled' : 'Cards in course order'); });
      main.append(el('div', { class: 'toolbar' }, deckSel.wrap, filt.wrap, ord.wrap));
      area = el('section', { class: 'flashcard-area', 'aria-label': 'Flashcard' });
      main.append(area);
      renderCard(false);
    },
  };
}
