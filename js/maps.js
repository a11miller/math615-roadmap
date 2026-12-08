// The three map levels (overview, topic, expert), each with a graphical map and an equivalent accessible outline.
import { el, m, plain, speakable, plural, clear, announce, setTitle, link, checkbox, select, nextId } from './dom.js';
import { createGraph, nodeLabel } from './graph.js';
import { itemDetail, overviewDetail, stubDetail, badges } from './detail.js';
import { TYPES, TYPE_PLURAL } from './data.js';
import { getSetting, setSetting } from './storage.js';

const graphAvailable = () => typeof window.cytoscape === 'function';
const SIZE = { expert: [176, 64], topic: [190, 68], overview: [214, 84] };

function viewMode(ctx, key) {
  if (!graphAvailable()) return 'outline';
  const v = ctx.params.get('view');
  if (v === 'map' || v === 'outline') { setSetting(`view-${key}`, v); return v; }
  return getSetting(`view-${key}`, 'map');
}

function viewSwitch(base, mode) {
  const mk = (v, text) => el('a', { href: `${base}?view=${v}`, class: 'switch-btn', 'aria-current': mode === v ? 'page' : null }, text);
  return el('nav', { class: 'view-switch', 'aria-label': 'Choose a view' }, mk('map', 'Map'), mk('outline', 'Outline (text)'),
    !graphAvailable() ? el('span', { class: 'muted', text: ' The graphical map could not load, so the outline is shown.' }) : null);
}

function keyboardHelp(id) {
  return el('details', { class: 'kbd-help' }, el('summary', { text: 'How to use the map with a keyboard' }),
    el('p', { id, text: 'Tab to the map. Right arrow moves to a consequence and Left arrow to a prerequisite. Up and Down arrows move through the other items in that list, or through the course order. Enter opens the details panel. Escape returns to where you started. Plus and minus zoom; 0 fits the map.' }),
    el('p', { text: 'With a mouse, click an item to see its details, drag the background to pan, and scroll to zoom. Every item and relationship is also in the Outline view.' }));
}

function panelShell(intro) {
  const titleId = nextId('panel-title');
  const body = el('div', { class: 'panel-body' });
  const aside = el('aside', { class: 'panel', 'aria-labelledby': titleId },
    el('h2', { id: titleId, class: 'visually-hidden', text: 'Details' }), body);
  const empty = () => clear(body).append(el('p', { class: 'muted', text: intro }));
  empty();
  return { aside, body, empty };
}

function zoomControls(graphRef) {
  return el('div', { class: 'btn-row', role: 'group', 'aria-label': 'Zoom' },
    el('button', { type: 'button', onclick: () => graphRef().zoomBy(1.25), text: 'Zoom in' }),
    el('button', { type: 'button', onclick: () => graphRef().zoomBy(0.8), text: 'Zoom out' }),
    el('button', { type: 'button', onclick: () => graphRef().fit(), text: 'Fit to screen' }));
}

function describeItem(D, id) {
  const n = D.node.get(id);
  if (!n) return id;
  const label = n.status === 'unnumbered' ? 'Unnumbered definition' : n.label;
  return `${label}, ${speakable(n.title)}. ${n.status === 'unnumbered' ? '' : `${D.typeName(n)}${n.anchor ? ', anchor' : ''}. `}${plural(D.in.get(id).length, 'prerequisite')}, ${plural(D.out.get(id).length, 'consequence')}. Press Enter for details.`;
}

function itemElement(D, n, x, y, size) {
  const classes = ['item'];
  if (n.anchor) classes.push('anchor');
  return { group: 'nodes', data: { id: n.id, label: nodeLabel(n, plain), kind: n.kind, order: n.order, w: size[0], h: size[1] }, position: { x, y }, classes: classes.join(' ') };
}
const edgeElement = (e, extra = '') => ({ group: 'edges', data: { id: e.id, source: e.src, target: e.tgt, label: e.type, directed: e.directed !== false }, classes: extra });

// ====================================================================== Overview
export function overviewView() {
  let graph = null; let panel = null; let ctxD = null; let mode = 'map'; let secondary = false;
  function showNode(oid, how = {}) {
    const D = ctxD;
    if (!D.ovNode.has(oid)) return;
    const hid = nextId('d');
    clear(panel.body).append(overviewDetail(D, oid, { level: 3, headingId: hid }));
    history.replaceState(null, '', `#/overview/${oid}`);
    if (how.focusPanel) document.getElementById(hid).focus();
  }
  return {
    key: () => 'overview',
    render(main, ctx) {
      const D = ctxD = ctx.D;
      mode = viewMode(ctx, 'overview');
      setTitle(`Course Overview Map${mode === 'outline' ? ' (outline)' : ''}`);
      main.append(el('h1', { tabindex: '-1', text: 'Course Overview Map' }),
        el('p', { class: 'lede', text: 'The semester at a glance: 28 anchors and major clusters in 8 bands, read left to right. Each arrow runs from what comes first to what builds on it. Anchors are marked ★ with a double border.' }),
        viewSwitch('#/overview', mode));
      if (mode === 'outline') { main.append(overviewOutline(D, ctx.parts[1])); return; }
      secondary = getSetting('showSecondary', D.meta.defaults.showSecondary);
      const helpId = nextId('kbd');
      const cb = checkbox(nextId('sec'), 'Show secondary relationships (dashed)', secondary, (on) => { secondary = on; setSetting('showSecondary', on); graph.setSecondary(on); graph.applyVisibility(() => false); announce(on ? 'Secondary relationships shown' : 'Secondary relationships hidden'); });
      main.append(el('div', { class: 'map-bar' }, cb.wrap, zoomControls(() => graph)), keyboardHelp(helpId));
      panel = panelShell('Select a node on the map to see its role in the course, its core items, and how it connects. Keyboard: focus the map and use the arrow keys.');
      const gdiv = el('div', { class: 'graph graph-overview' });
      main.append(el('div', { class: 'map-layout stacked' }, el('section', { class: 'map-wrap', 'aria-label': 'Overview map' }, gdiv), panel.aside));
      const els = [];
      const bandTop = {};
      for (const o of D.overview.nodes) bandTop[o.band] = Math.min(bandTop[o.band] ?? Infinity, o.y);
      for (const [b, name] of Object.entries(D.meta.layout.overview.bandNames)) {
        els.push({ group: 'nodes', data: { id: `bandlabel-${b}`, label: `Band ${b}\n${name.replace(/ \(.*\)$/, '')}` }, position: { x: (b - 1) * 250, y: bandTop[b] - 100 }, classes: 'bandlabel small' });
      }
      for (const o of D.overview.nodes) {
        const label = `${o.anchor ? '★ Anchor' : 'Cluster'}\n${plain(o.title)}`;
        els.push({ group: 'nodes', data: { id: o.id, label, kind: 'overview', order: Number(o.id.slice(1)), w: SIZE.overview[0], h: SIZE.overview[1] }, position: { x: o.x, y: o.y }, classes: `item ov${o.anchor ? ' anchor' : ''}` });
      }
      for (const e of D.overview.edges) els.push({ group: 'edges', data: { id: e.id, source: e.src, target: e.tgt, label: 'Leads to' }, classes: `primary${e.long ? ' long' : ''}` });
      for (const e of D.overview.secondary) els.push({ group: 'edges', data: { id: e.id, source: e.src, target: e.tgt, label: e.types.join(', '), directed: false }, classes: 'secondary hidden' });
      graph = createGraph({
        container: gdiv, elements: els, ariaLabel: 'Course overview map, 28 nodes in 8 bands', helpId,
        describe: (id) => { const o = D.ovNode.get(id); const i = D.overview.edges.filter((e) => e.tgt === id).length; const k = D.overview.edges.filter((e) => e.src === id).length; return `${speakable(o.title)}. ${o.anchor ? `Anchor ${o.anchor}` : 'Cluster'}, band ${o.band}. Builds on ${i}, leads to ${k}. Press Enter for details.`; },
        onSelect: (id) => showNode(id), onActivate: (id, how) => showNode(id, { focusPanel: how !== 'pointer' }),
      });
      graph.setSecondary(secondary); graph.applyVisibility(() => false);
      if (ctx.parts[1] && D.ovNode.has(ctx.parts[1])) graph.select(ctx.parts[1], { forceCenter: false, center: false });
    },
    update(ctx) {
      if (mode !== viewMode(ctx, 'overview')) return false;
      if (mode === 'outline') return false;
      if (ctx.parts[1] && graph) { graph.select(ctx.parts[1]); return true; }
      return false;
    },
    destroy() { if (graph) graph.destroy(); graph = null; },
  };
}

function overviewOutline(D, openId) {
  const wrap = el('div', { class: 'outline' });
  const bands = [...new Set(D.overview.nodes.map((o) => o.band))];
  for (const b of bands) {
    const nodes = D.overview.nodes.filter((o) => o.band === b);
    wrap.append(el('h2', { text: `Band ${b}: ${nodes[0].bandName}` }));
    for (const o of nodes) {
      const det = el('details', { id: `o-${o.id}`, class: 'outline-item', open: o.id === openId },
        el('summary', {}, el('span', { class: 'summary-text' }, m(o.title)), o.anchor ? el('span', { class: 'badge anchor', text: `★ Anchor ${o.anchor}` }) : el('span', { class: 'badge', text: 'Cluster' })),
        overviewDetail(D, o.id, { level: 3, noHeading: true }));
      wrap.append(det);
    }
  }
  if (openId) setTimeout(() => { const d = document.getElementById(`o-${openId}`); if (d) { d.scrollIntoView(); d.querySelector('summary').focus(); } }, 0);
  return wrap;
}

// ====================================================================== Topic maps
export function topicView() {
  let graph = null; let panel = null; let D = null; let T = null; let mode = 'map'; let secondary = false; let hideDefs = false;
  function show(id, how = {}) {
    const hid = nextId('d');
    const stub = T.stubs.find((s) => s.id === id);
    clear(panel.body).append(stub ? stubDetail(D, T.id, stub, { level: 3, headingId: hid }) : itemDetail(D, id, { level: 3, headingId: hid, where: 'topic' }));
    if (!stub) history.replaceState(null, '', `#/topic/${T.id}/${id}`);
    if (how.focusPanel) document.getElementById(hid).focus();
  }
  function apply() {
    graph.setSecondary(secondary);
    graph.applyVisibility((id) => hideDefs && D.node.get(id) && D.node.get(id).kind === 'definition');
  }
  return {
    key: (ctx) => `topic-${ctx.parts[1]}`,
    render(main, ctx) {
      D = ctx.D; T = D.topic.get(ctx.parts[1]);
      if (!T) { main.append(el('h1', { tabindex: '-1', text: 'Topic map not found' }), el('p', {}, link('#/topics', 'See all topic maps'))); return; }
      mode = viewMode(ctx, 'topic');
      setTitle(`${T.id} ${T.title}${mode === 'outline' ? ' (outline)' : ''}`);
      const nDefs = T.members.filter((i) => D.node.get(i).kind === 'definition').length;
      main.append(el('p', { class: 'crumbs' }, link('#/topics', 'Topic maps'), ` › ${T.id}`),
        el('h1', { tabindex: '-1' }, `${T.id} · `, m(T.title)),
        el('p', { class: 'lede' }, `${T.scope}. ${T.members.length} items (${nDefs} definitions, ${T.members.length - nDefs} results).`,
          T.anchors.length ? ` Anchors here: ${T.anchors.join(', ')}.` : ''),
        viewSwitch(`#/topic/${T.id}`, mode));
      if (mode === 'outline') { main.append(topicOutline(D, T, ctx.parts[2])); return; }
      secondary = getSetting('showSecondary', D.meta.defaults.showSecondary);
      const helpId = nextId('kbd');
      const sec = checkbox(nextId('sec'), 'Show secondary relationships (dashed)', secondary, (on) => { secondary = on; setSetting('showSecondary', on); apply(); announce(on ? 'Secondary relationships shown' : 'Secondary relationships hidden'); });
      const hd = checkbox(nextId('hd'), 'Hide definition nodes', hideDefs, (on) => { hideDefs = on; apply(); announce(on ? 'Definition nodes hidden' : 'Definition nodes shown'); });
      main.append(el('div', { class: 'map-bar' }, sec.wrap, hd.wrap, zoomControls(() => graph)), keyboardHelp(helpId));
      panel = panelShell('Select an item to see its statement and connections. Dashed boxes on the left gather prerequisites from earlier maps; select one to list them.');
      const gdiv = el('div', { class: 'graph graph-topic' });
      main.append(el('div', { class: 'map-layout' }, el('section', { class: 'map-wrap', 'aria-label': `Topic map ${T.id}` }, gdiv), panel.aside));
      const els = [];
      for (const id of T.members) { const p = T.positions[id]; els.push(itemElement(D, D.node.get(id), p.x, p.y, SIZE.topic)); }
      for (const s of T.stubs) {
        const p = T.positions[s.id];
        els.push({ group: 'nodes', data: { id: s.id, label: `From ${s.fromTopic}\n${s.items.length} prerequisite${s.items.length === 1 ? '' : 's'}`, kind: 'stub', order: -100 + T.stubs.indexOf(s), w: 170, h: 62 }, position: { x: p.x, y: p.y }, classes: 'item stub' });
        for (const t of s.targets) els.push({ group: 'edges', data: { id: `${s.id}>${t}`, source: s.id, target: t, label: 'Prerequisites from another map' }, classes: 'primary stubedge' });
      }
      const pe = new Map(D.primary.map((e) => [e.id, e]));
      const se = new Map(D.secondary.map((e) => [e.id, e]));
      for (const id of T.internalEdges) els.push(edgeElement(pe.get(id), 'primary'));
      for (const id of T.secondaryEdges) els.push(edgeElement(se.get(id), 'secondary hidden'));
      graph = createGraph({
        container: gdiv, elements: els, ariaLabel: `Topic map ${T.id}, ${T.title}, ${T.members.length} items`, helpId,
        describe: (id) => { const s = T.stubs.find((x) => x.id === id); return s ? `Prerequisites from ${s.fromTopic}: ${plural(s.items.length, 'item')}. Press Enter to list them.` : describeItem(D, id); },
        onSelect: (id) => show(id), onActivate: (id, how) => show(id, { focusPanel: how !== 'pointer' }),
      });
      apply();
      if (ctx.parts[2] && D.node.has(ctx.parts[2])) graph.select(ctx.parts[2], { center: true, forceCenter: true, minZoom: 0.8 });
      else graph.readableStart(0.62);
    },
    update(ctx) {
      if (mode !== viewMode(ctx, 'topic') || mode === 'outline' || !graph) return false;
      const id = ctx.parts[2];
      if (id && D.node.has(id) && D.node.get(id).topic === T.id) { graph.select(id, { forceCenter: true }); return true; }
      return false;
    },
    destroy() { if (graph) graph.destroy(); graph = null; },
  };
}

function lazyDetails(D, id, where, open) {
  const n = D.node.get(id);
  const det = el('details', { id: `o-${id}`, class: 'outline-item', dataset: { id } },
    el('summary', {}, el('span', { class: 'num', text: n.label }), ' ', el('span', { class: 'summary-text' }, m(n.title)),
      n.anchor ? el('span', { class: 'badge anchor', text: '★ Anchor' }) : null,
      n.status === 'approved' ? el('span', { class: 'badge', text: '7C' }) : null,
      n.status === 'unnumbered' ? el('span', { class: 'badge', text: 'U' }) : null));
  let filled = false;
  const fill = () => { if (!filled) { filled = true; det.append(itemDetail(D, id, { level: 4, noHeading: true, where })); } };
  det.addEventListener('toggle', () => { if (det.open) fill(); });
  if (open) { fill(); det.open = true; }
  return det;
}

function topicOutline(D, T, openId) {
  const wrap = el('div', { class: 'outline' });
  if (T.stubs.length) {
    wrap.append(el('h2', { text: 'Prerequisites from other maps' }));
    for (const s of T.stubs) {
      wrap.append(el('details', { class: 'outline-item' }, el('summary', {}, `From ${s.fromTopic}: ${D.topicTitle(s.fromTopic)} (${s.items.length})`),
        stubDetail(D, T.id, s, { level: 3 })));
    }
  }
  wrap.append(el('h2', { text: `Items in ${T.id}, in course order` }));
  for (const id of T.members) wrap.append(lazyDetails(D, id, 'topic', id === openId));
  wrap.append(el('h2', { text: 'Leads to later maps' }));
  wrap.append(T.exits.length ? el('ul', { class: 'rel-list' }, T.exits.map((id) => el('li', {}, link(`#/topic/${D.node.get(id).topic}/${id}`, `${D.labelOf(id)} — `, m(D.node.get(id).title)), ` (${D.node.get(id).topic})`)))
    : el('p', { class: 'muted', text: 'Nothing later: this map ends the course.' }));
  if (openId) setTimeout(() => { const d = document.getElementById(`o-${openId}`); if (d) { d.scrollIntoView(); d.querySelector('summary').focus(); } }, 0);
  return wrap;
}

export function topicsIndexView() {
  return {
    key: () => 'topics',
    render(main, { D }) {
      setTitle('Topic Maps');
      main.append(el('h1', { tabindex: '-1', text: 'Topic Maps' }),
        el('p', { class: 'lede', text: 'Ten maps cover every definition and result in the course; each item lives in exactly one map. Each map shows its items and, as dashed boxes, the prerequisites it borrows from earlier maps.' }));
      const list = el('ol', { class: 'card-list' });
      for (const t of D.topics) {
        const defs = t.members.filter((i) => D.node.get(i).kind === 'definition').length;
        list.append(el('li', { class: 'card' }, el('h2', {}, link(`#/topic/${t.id}`, `${t.id} · `, m(t.title))),
          el('p', { text: t.scope }),
          el('p', { class: 'muted', text: `${t.members.length} items: ${defs} definitions, ${t.members.length - defs} results.${t.anchors.length ? ` Anchors ${t.anchors.join(', ')}.` : ''}` }),
          el('p', {}, link(`#/topic/${t.id}?view=outline`, 'Outline (text) view'))));
      }
      main.append(list);
    },
  };
}

// ====================================================================== Expert map
export function expertView() {
  let D = null; let graph = null; let panel = null; let mode = 'map'; let outlineWrap = null; let countEl = null;
  const st = { q: '', topic: 'all', isolate: false, types: new Set(TYPES), hideDefs: false, secondary: false, depth: '2', special: null, path: null };
  function show(id, how = {}) {
    const hid = nextId('d');
    clear(panel.body).append(itemDetail(D, id, { level: 3, headingId: hid, where: 'expert' }));
    const qs = st.path ? `?path=${st.path}` : '';
    history.replaceState(null, '', `#/expert/${id}${qs}`);
    if (how.focusPanel) document.getElementById(hid).focus();
  }
  const matchesFilters = (n) => st.types.has(n.kind) && !(st.hideDefs && n.kind === 'definition') && (st.topic === 'all' || !st.isolate || n.topic === st.topic);
  function apply(say = true) {
    const results = st.q ? D.search(st.q) : null;
    const resultIds = results ? new Set(results.map((n) => n.id)) : null;
    if (mode === 'outline') {
      let shown = 0;
      for (const det of outlineWrap.querySelectorAll('details[data-id]')) {
        const n = D.node.get(det.dataset.id);
        const ok = matchesFilters(n) && (st.topic === 'all' || n.topic === st.topic) && (!resultIds || resultIds.has(n.id));
        det.hidden = !ok; if (ok) shown += 1;
      }
      for (const sec of outlineWrap.querySelectorAll('section[data-topic]')) sec.hidden = !sec.querySelector('details[data-id]:not([hidden])');
      countEl.textContent = `${shown} of ${D.nodes.length} items shown`;
      if (say) announce(`${shown} items match`);
      return;
    }
    graph.setSecondary(st.secondary);
    const keepOnly = st.special && st.special.kind === 'focus' ? st.special.ids : null;
    graph.applyVisibility((id) => { const n = D.node.get(id); return !matchesFilters(n) || (keepOnly && !keepOnly.has(id)); });
    let fade = null;
    if (st.special && st.special.kind !== 'focus') fade = st.special.ids;
    else if (st.topic !== 'all' && !st.isolate) fade = new Set(D.nodes.filter((n) => n.topic === st.topic).map((n) => n.id));
    if (resultIds && !fade) fade = null;
    graph.setFaded(fade);
    graph.setMatches(results ? results.map((n) => n.id) : []);
    graph.setPath(st.special && st.special.pathNodes, st.special && st.special.pathEdges);
    const shown = D.nodes.filter((n) => matchesFilters(n) && (!keepOnly || keepOnly.has(n.id))).length;
    countEl.textContent = `${shown} of ${D.nodes.length} items shown${results ? ` · ${results.length} match the search` : ''}${st.special ? ` · ${st.special.label}` : ''}`;
    if (say) announce(countEl.textContent);
  }
  function setSpecial(kind) {
    const cur = graph && graph.current();
    if (!cur) { announce('Select an item on the map first.'); return; }
    const depth = st.depth === 'all' ? Infinity : Number(st.depth);
    let ids; let label;
    if (kind === 'focus') {
      ids = new Set([cur, ...D.reach(cur, 'up', depth).keys(), ...D.reach(cur, 'down', depth).keys()]);
      label = `Focus on ${D.labelOf(cur)} (${st.depth === 'all' ? 'all levels' : `${depth} level${depth === 1 ? '' : 's'}`})`;
    } else if (kind === 'up') {
      ids = new Set([cur, ...D.reach(cur, 'up').keys()]); label = `Prerequisite trace of ${D.labelOf(cur)}: ${ids.size - 1} items`;
    } else {
      ids = new Set([cur, ...D.reach(cur, 'down').keys()]); label = `Consequence trace of ${D.labelOf(cur)}: ${ids.size - 1} items`;
    }
    st.special = { kind, ids, label }; st.path = null;
    apply();
    graph.fit(graph.cy.nodes('.item').filter((n) => ids.has(n.id()) && n.visible()));
  }
  function showPath(fromText, toText) {
    const resolve = (t) => {
      const exact = D.nodes.find((n) => `${n.label} — ${plain(n.title)}` === t.trim());
      if (exact) return exact.id;
      const r = D.search(t.split(' — ')[0]); return r.length ? r[0].id : null;
    };
    const a = resolve(fromText); const b = resolve(toText);
    if (!a || !b) { announce('Choose two items: type a course number such as 2.8 or Thm 3.15.'); return; }
    const p = D.shortestPath(a, b);
    if (!p) { announce(`No chain of prerequisites connects ${D.labelOf(a)} and ${D.labelOf(b)}.`); st.special = null; apply(false); return; }
    const edges = []; for (let k = 0; k < p.length - 1; k += 1) edges.push(D.edgeBetween(p[k], p[k + 1]).id);
    st.special = { kind: 'path', ids: new Set(p), pathNodes: p, pathEdges: edges, label: `Shortest prerequisite path: ${p.map((x) => D.labelOf(x)).join(' → ')}` };
    st.path = null;
    apply();
    graph.fit(graph.cy.nodes('.item').filter((n) => st.special.ids.has(n.id())));
  }
  function resetAll(sayIt = true) {
    st.q = ''; st.topic = 'all'; st.isolate = false; st.types = new Set(TYPES); st.hideDefs = false; st.special = null; st.path = null;
    document.querySelectorAll('[data-reset]').forEach((x) => { if (x.type === 'checkbox') x.checked = x.dataset.reset === 'on'; else x.value = x.dataset.reset; });
    apply(false); if (graph) graph.fit();
    if (sayIt) announce('Showing the complete map');
  }
  return {
    key: () => 'expert',
    render(main, ctx) {
      D = ctx.D; mode = viewMode(ctx, 'expert');
      st.secondary = getSetting('showSecondary', D.meta.defaults.showSecondary);
      setTitle(`Full Expert Map${mode === 'outline' ? ' (outline)' : ''}`);
      main.append(el('h1', { tabindex: '-1', text: 'Full Expert Map' }),
        el('p', { class: 'lede', text: `Every definition and result in the course: ${D.meta.counts.definitions} definitions and ${D.meta.counts.results} results, with ${D.meta.counts.primaryEdges} prerequisite relationships. Columns run left to right from the axioms; shaded bands group the ten topic maps.` }),
        viewSwitch('#/expert', mode));
      // ---- shared filter controls
      const ids = { q: nextId('q'), topic: nextId('t'), iso: nextId('iso'), hd: nextId('hd'), sec: nextId('sec') };
      const results = el('ul', { class: 'search-results', 'aria-label': 'Search results' });
      const qInput = el('input', { id: ids.q, type: 'search', autocomplete: 'off', 'data-reset': '', placeholder: 'e.g. 3.15, basis, Cauchy',
        oninput: (e) => { st.q = e.target.value; renderResults(); apply(); } });
      function renderResults() {
        clear(results);
        if (!st.q.trim()) return;
        D.search(st.q).slice(0, 8).forEach((n) => results.append(el('li', {}, el('button', { type: 'button', class: 'linklike',
          onclick: () => { if (mode === 'map') { graph.select(n.id, { forceCenter: true, minZoom: 0.8 }); show(n.id, { focusPanel: true }); } else openOutline(n.id); } },
          el('span', { class: 'num', text: n.label }), ' ', m(n.title)))));
      }
      const topicSel = select(ids.topic, 'Topic map', [['all', 'All topic maps'], ...D.topics.map((t) => [t.id, `${t.id} · ${plain(t.title)}`])], 'all', (v) => { st.topic = v; apply(); });
      topicSel.input.dataset.reset = 'all';
      const iso = checkbox(ids.iso, 'Show only this topic map', false, (on) => { st.isolate = on; apply(); }); iso.input.dataset.reset = 'off';
      const typeBoxes = el('fieldset', { class: 'inline-fieldset' }, el('legend', { text: 'Item types' }),
        TYPES.map((t) => { const c = checkbox(nextId('ty'), TYPE_PLURAL[t], true, (on) => { if (on) st.types.add(t); else st.types.delete(t); apply(); }); c.input.dataset.reset = 'on'; return c.wrap; }));
      const hd = checkbox(ids.hd, 'Hide definition nodes', false, (on) => { st.hideDefs = on; apply(); }); hd.input.dataset.reset = 'off';
      countEl = el('p', { class: 'count', 'aria-hidden': 'true' });
      const filters = el('div', { class: 'toolbar' },
        el('div', { class: 'field search-field' }, el('label', { for: ids.q, text: 'Search by number, title, or keyword' }), qInput, results),
        topicSel.wrap, iso.wrap, typeBoxes, hd.wrap);
      main.append(filters);
      if (mode === 'outline') {
        main.append(countEl);
        outlineWrap = el('div', { class: 'outline' });
        for (const t of D.topics) {
          const sec = el('section', { dataset: { topic: t.id }, 'aria-labelledby': `h-${t.id}` }, el('h2', { id: `h-${t.id}` }, `${t.id} · `, m(t.title)));
          for (const id of t.members) sec.append(lazyDetails(D, id, 'expert', false));
          outlineWrap.append(sec);
        }
        main.append(outlineWrap);
        apply(false);
        if (ctx.parts[1]) openOutline(ctx.parts[1]);
        return;
      }
      const sec = checkbox(ids.sec, 'Show secondary relationships (dashed)', st.secondary, (on) => { st.secondary = on; setSetting('showSecondary', on); apply(); });
      const depthSel = select(nextId('depth'), 'Focus depth', [['1', '1 level'], ['2', '2 levels'], ['3', '3 levels'], ['all', 'All levels']], st.depth, (v) => { st.depth = v; });
      const listId = nextId('nodes');
      const datalist = el('datalist', { id: listId }, D.nodes.map((n) => el('option', { value: `${n.label} — ${plain(n.title)}` })));
      const fromId = nextId('from'); const toId = nextId('to');
      const fromIn = el('input', { id: fromId, list: listId, autocomplete: 'off', 'data-reset': '', placeholder: 'e.g. 2.7' });
      const toIn = el('input', { id: toId, list: listId, autocomplete: 'off', 'data-reset': '', placeholder: 'e.g. 3.15' });
      filters.append(sec.wrap);
      const tools = el('details', { class: 'tools' }, el('summary', { text: 'Trace and path tools' }), el('div', { class: 'toolbar' },
        el('fieldset', { class: 'inline-fieldset' }, el('legend', { text: 'Trace from the selected item' }), depthSel.wrap,
          el('div', { class: 'btn-row' },
            el('button', { type: 'button', onclick: () => setSpecial('focus'), text: 'Focus on selected' }),
            el('button', { type: 'button', onclick: () => setSpecial('up'), text: 'Prerequisite trace' }),
            el('button', { type: 'button', onclick: () => setSpecial('down'), text: 'Consequence trace' }))),
        el('fieldset', { class: 'inline-fieldset' }, el('legend', { text: 'Shortest prerequisite path' }),
          el('div', { class: 'field' }, el('label', { for: fromId, text: 'From' }), fromIn),
          el('div', { class: 'field' }, el('label', { for: toId, text: 'To' }), toIn),
          el('button', { type: 'button', onclick: () => showPath(fromIn.value || (graph.current() ? D.labelOf(graph.current()) : ''), toIn.value), text: 'Show path' }), datalist)));
      const bar = el('div', { class: 'map-bar' }, zoomControls(() => graph),
        el('button', { type: 'button', class: 'primary', onclick: () => resetAll(), text: 'Show the complete map' }));
      const helpId = nextId('kbd');
      main.append(tools, keyboardHelp(helpId), bar, countEl);
      panel = panelShell('Select an item to see its statement, hypotheses, prerequisites, and consequences. Use search to jump to an item by number.');
      const gdiv = el('div', { class: 'graph graph-expert' });
      main.append(el('div', { class: 'map-layout' }, el('section', { class: 'map-wrap', 'aria-label': 'Expert map' }, gdiv), panel.aside));
      const els = [];
      D.meta.layout.expert.bands.forEach((b, k) => {
        els.push({ group: 'nodes', data: { id: `band-${b.topic}`, w: b.w, h: b.h }, position: { x: b.x, y: b.y }, classes: `band${k % 2 ? ' band-b' : ''}` });
        els.push({ group: 'nodes', data: { id: `bandlabel-${b.topic}`, label: `${b.topic}\n${plain(D.topicTitle(b.topic))}` }, position: { x: 40, y: b.y }, classes: 'bandlabel' });
      });
      for (const n of D.nodes) els.push(itemElement(D, n, n.x, n.y, SIZE.expert));
      for (const e of D.primary) els.push(edgeElement(e, 'primary'));
      for (const e of D.secondary) els.push(edgeElement(e, 'secondary hidden'));
      graph = createGraph({ container: gdiv, elements: els, ariaLabel: `Full expert map, ${D.nodes.length} items`, helpId,
        describe: (id) => describeItem(D, id), onSelect: (id) => show(id), onActivate: (id, how) => show(id, { focusPanel: how !== 'pointer' }) });
      const lp = ctx.params.get('path');
      if (lp && D.path.has(lp)) applyLearningPath(lp);
      apply(false);
      if (ctx.parts[1] && D.node.has(ctx.parts[1])) graph.select(ctx.parts[1], { forceCenter: true, minZoom: 0.8 });
      else if (!lp) announce('Expert map loaded. Search for an item, or tab into the map and use the arrow keys.');
    },
    update(ctx) {
      if (mode !== viewMode(ctx, 'expert')) return false;
      const id = ctx.parts[1];
      if (mode === 'outline') { if (id) { openOutline(id); return true; } return false; }
      const lp = ctx.params.get('path');
      if (lp && lp !== st.path) return false;
      if (id && D.node.has(id) && graph) { graph.select(id, { forceCenter: true, minZoom: 0.8 }); return true; }
      return false;
    },
    destroy() { if (graph) graph.destroy(); graph = null; },
  };
  function applyLearningPath(lp) {
    const p = D.path.get(lp);
    const nodes = p.steps.map((s) => s.node);
    const edges = [];
    for (const a of nodes) for (const b of nodes) { const e = D.edgeBetween(a, b); if (e) edges.push(e.id); }
    st.path = lp;
    st.special = { kind: 'lp', ids: new Set(nodes), pathNodes: nodes, pathEdges: edges, label: `Learning path ${lp}: ${p.title} (${nodes.length} steps)` };
    setTimeout(() => graph.fit(graph.cy.nodes('.item').filter((n) => st.special && st.special.ids.has(n.id()))), 0);
  }
  function openOutline(id) {
    const det = document.getElementById(`o-${id}`);
    if (!det) return;
    if (det.hidden) { resetAll(false); }
    det.open = true; det.dispatchEvent(new Event('toggle'));
    det.scrollIntoView({ block: 'start' });
    det.querySelector('summary').focus();
  }
}

export { badges };
