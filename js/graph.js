// Thin wrapper around Cytoscape.js 3.35.0 (vendored). Positions are always precomputed ("preset"); no force layout.
// Meaning is never carried by color alone: shapes, text badges, dashed lines, and text edge labels carry it too.

import { prefersReducedMotion } from './dom.js';

export const SHAPE = { definition: 'round-rectangle', Theorem: 'rectangle', Lemma: 'hexagon', Corollary: 'ellipse', Fact: 'tag' };
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function sheet() {
  const c = {
    text: css('--text'), bg: css('--bg'), node: css('--map-node-bg'), def: css('--map-def-bg'), border: css('--map-border'),
    edge: css('--map-edge'), edgeLong: css('--map-edge-long'), sec: css('--map-secondary'), current: css('--map-current'),
    match: css('--map-match'), path: css('--map-path'), stub: css('--map-stub-bg'), bandText: css('--map-band-text'),
    bandA: css('--map-band-a'), bandB: css('--map-band-b'),
  };
  const font = css('--font-sans') || 'system-ui, sans-serif';
  return [
    { selector: 'node', style: { 'font-family': font, color: c.text, 'z-index-compare': 'manual' } },
    { selector: 'node.item', style: {
      shape: (n) => SHAPE[n.data('kind')] || 'round-rectangle', 'background-color': (n) => (n.data('kind') === 'definition' ? c.def : c.node),
      'border-width': 1.5, 'border-color': c.border, label: 'data(label)', 'font-size': 12, 'text-wrap': 'wrap',
      'text-max-width': (n) => (['Lemma', 'Corollary', 'Fact'].includes(n.data('kind')) ? n.data('w') - 44 : n.data('w') - 16),
      'text-valign': 'center', 'text-halign': 'center', width: 'data(w)', height: 'data(h)', 'min-zoomed-font-size': 6,
      'z-index': 10 } },
    { selector: 'node.anchor', style: { 'border-width': 6, 'border-style': 'double', 'font-weight': 'bold' } },
    { selector: 'node.stub', style: { 'border-style': 'dashed', 'border-width': 2, 'background-color': c.stub, shape: 'round-rectangle' } },
    { selector: 'node.ov', style: { shape: 'round-rectangle', 'background-color': c.node, 'font-size': 15 } },
    { selector: 'node.match', style: { 'border-color': c.match, 'border-width': 4, 'border-style': 'solid' } },
    { selector: 'node.onpath', style: { 'border-color': c.path, 'border-width': 5, 'border-style': 'solid' } },
    { selector: 'node.current', style: { 'border-color': c.current, 'border-width': 7, 'border-style': 'solid', 'z-index': 20,
      'overlay-color': c.current, 'overlay-opacity': 0.08, 'overlay-padding': 6 } },
    { selector: 'node.band', style: { shape: 'rectangle', width: 'data(w)', height: 'data(h)', 'background-color': c.bandA,
      'border-width': 0, label: '', events: 'no', 'z-index': 0 } },
    { selector: 'node.band-b', style: { 'background-color': c.bandB } },
    { selector: 'node.bandlabel', style: { 'background-opacity': 0, 'border-width': 0, width: 10, height: 10, label: 'data(label)',
      'font-size': 34, 'font-weight': 'bold', color: c.bandText, 'text-wrap': 'wrap', 'text-max-width': 280, 'text-halign': 'center',
      'text-valign': 'center', events: 'no', 'min-zoomed-font-size': 0, 'z-index': 1 } },
    { selector: 'node.bandlabel.small', style: { 'font-size': 20, 'text-max-width': 220 } },
    { selector: 'edge', style: { 'curve-style': 'bezier', width: 1.4, 'line-color': c.edge, 'target-arrow-color': c.edge,
      'target-arrow-shape': 'triangle', 'arrow-scale': 0.9, 'z-index': 5, 'z-index-compare': 'manual' } },
    { selector: 'edge.long', style: { 'line-color': c.edgeLong, 'target-arrow-color': c.edgeLong, 'curve-style': 'unbundled-bezier',
      'control-point-distances': 60, 'control-point-weights': 0.5, width: 1.2 } },
    { selector: 'edge.secondary', style: { 'line-style': 'dashed', 'line-dash-pattern': [7, 5], 'line-color': c.sec,
      'target-arrow-color': c.sec, 'target-arrow-shape': (e) => (e.data('directed') ? 'vee' : 'none'), width: 1.8 } },
    { selector: 'edge.stubedge', style: { 'line-style': 'dotted', width: 1.6 } },
    { selector: 'edge.labelled', style: { label: 'data(label)', 'font-size': 11, color: c.text, 'text-background-color': c.bg,
      'text-background-opacity': 0.92, 'text-background-padding': 2, 'text-rotation': 'autorotate', 'font-family': font, 'z-index': 30 } },
    { selector: 'edge.incident', style: { width: 3, 'z-index': 25 } },
    { selector: 'edge.onpath', style: { width: 4.5, 'line-color': c.path, 'target-arrow-color': c.path, 'z-index': 26 } },
    { selector: 'edge.dim', style: { opacity: 0.35 } },
    { selector: '.faded', style: { opacity: 0.14 } },
    { selector: '.hidden', style: { display: 'none' } },
  ];
}

/**
 * Create an interactive graph.
 * opts: container, elements, ariaLabel, helpId, describe(id) -> string, onSelect(id, how), onActivate(id), padding
 */
export function createGraph(opts) {
  const { container, elements, ariaLabel, helpId, describe, onSelect, onActivate } = opts;
  container.setAttribute('tabindex', '0');
  container.setAttribute('role', 'application');
  container.setAttribute('aria-roledescription', 'interactive map');
  container.setAttribute('aria-label', ariaLabel);
  if (helpId) container.setAttribute('aria-describedby', helpId);

  const cy = window.cytoscape({
    container, elements, style: sheet(), layout: { name: 'preset', fit: true, padding: opts.padding ?? 30 },
    minZoom: 0.06, maxZoom: 2.5, autoungrabify: true, autounselectify: true, boxSelectionEnabled: false,
  });
  const reduce = prefersReducedMotion();
  let current = null;
  let nav = null; // { origin, list, idx, dir }

  const items = () => cy.nodes('.item').filter((n) => n.visible());
  const byOrder = (a, b) => a.data('order') - b.data('order');
  const visibleNeighbours = (node, dir) => {
    const edges = dir === 'out' ? node.outgoers('edge.primary') : node.incomers('edge.primary');
    const nodes = (dir === 'out' ? edges.targets() : edges.sources()).filter((n) => n.hasClass('item') && n.visible() && !n.hasClass('faded'));
    return nodes.toArray().sort(byOrder);
  };

  function markIncident(node) {
    cy.batch(() => {
      cy.edges('.incident').removeClass('incident labelled');
      cy.edges().toggleClass('dim', !!node); // when an item is selected, other relationships recede so its own stand out
      if (node) node.connectedEdges().filter((e) => e.visible()).removeClass('dim').addClass('incident labelled');
    });
  }

  function select(id, how = {}) {
    const node = cy.getElementById(id);
    if (!node || node.empty()) return false;
    cy.nodes('.current').removeClass('current');
    node.addClass('current');
    current = id;
    markIncident(node);
    if (how.center !== false) {
      const bb = cy.extent();
      const p = node.position();
      const inside = p.x > bb.x1 + 40 && p.x < bb.x2 - 40 && p.y > bb.y1 + 30 && p.y < bb.y2 - 30;
      if (!inside || how.forceCenter) {
        const z = Math.max(cy.zoom(), how.minZoom ?? 0.55);
        if (reduce) { cy.zoom(z); cy.center(node); } else cy.animate({ zoom: z, center: { eles: node } }, { duration: 250 });
      }
    }
    if (onSelect) onSelect(id, how);
    return true;
  }

  function say(id, prefix) {
    const live = document.getElementById('status');
    if (live && describe) {
      live.textContent = '';
      setTimeout(() => { live.textContent = (prefix ? `${prefix} ` : '') + describe(id); }, 40);
    }
  }

  function step(dir) {
    const node = current ? cy.getElementById(current) : null;
    if (!node || node.empty() || !node.visible()) {
      const first = items().toArray().sort(byOrder)[0];
      if (first) { select(first.id(), { how: 'keyboard' }); say(first.id()); }
      return;
    }
    if (dir === 'out' || dir === 'in') {
      const list = visibleNeighbours(node, dir);
      if (!list.length) { say(current, dir === 'out' ? 'No consequences shown for' : 'No prerequisites shown for'); return; }
      nav = { origin: current, list: list.map((n) => n.id()), idx: 0, dir };
      select(nav.list[0], { how: 'keyboard' });
      say(nav.list[0], `${dir === 'out' ? 'Consequence' : 'Prerequisite'} 1 of ${list.length}:`);
      return;
    }
    if (dir === 'next' || dir === 'prev') {
      if (nav && nav.list.includes(current)) {
        nav.idx = (nav.idx + (dir === 'next' ? 1 : -1) + nav.list.length) % nav.list.length;
        select(nav.list[nav.idx], { how: 'keyboard' });
        say(nav.list[nav.idx], `${nav.dir === 'out' ? 'Consequence' : 'Prerequisite'} ${nav.idx + 1} of ${nav.list.length}:`);
      } else {
        const all = items().toArray().sort(byOrder);
        const k = all.findIndex((n) => n.id() === current);
        const t = all[(k + (dir === 'next' ? 1 : -1) + all.length) % all.length];
        select(t.id(), { how: 'keyboard' }); say(t.id());
      }
    }
  }

  function onKey(ev) {
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const k = ev.key;
    const handled = ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Enter', ' ', 'Escape', 'Home', 'End', '+', '=', '-', '0'];
    if (!handled.includes(k)) return;
    ev.preventDefault();
    if (k === 'ArrowRight') step('out');
    else if (k === 'ArrowLeft') step('in');
    else if (k === 'ArrowDown') step('next');
    else if (k === 'ArrowUp') step('prev');
    else if (k === 'Home' || k === 'End') {
      const all = items().toArray().sort(byOrder);
      const t = k === 'Home' ? all[0] : all[all.length - 1];
      if (t) { nav = null; select(t.id(), { how: 'keyboard' }); say(t.id()); }
    } else if (k === 'Enter' || k === ' ') { if (current && onActivate) onActivate(current); }
    else if (k === 'Escape') {
      if (nav && nav.origin) { const o = nav.origin; nav = null; select(o, { how: 'keyboard' }); say(o, 'Back to'); }
    } else if (k === '+' || k === '=') zoomBy(1.25);
    else if (k === '-') zoomBy(0.8);
    else if (k === '0') fit();
  }
  container.addEventListener('keydown', onKey);
  container.addEventListener('focus', () => {
    if (!current) { const first = items().toArray().sort(byOrder)[0]; if (first) { select(first.id(), { how: 'keyboard', center: false }); } }
    if (current) say(current, 'Map focused. Current item:');
  });

  cy.on('tap', 'node.item', (ev) => { nav = null; select(ev.target.id(), { how: 'pointer', center: false }); if (onActivate) onActivate(ev.target.id(), 'pointer'); });
  cy.on('mouseover', 'edge', (ev) => ev.target.addClass('labelled'));
  cy.on('mouseout', 'edge', (ev) => { if (!ev.target.hasClass('incident')) ev.target.removeClass('labelled'); });
  cy.on('mouseover', 'node.item', () => { container.style.cursor = 'pointer'; });
  cy.on('mouseout', 'node.item', () => { container.style.cursor = ''; });

  function zoomBy(f) {
    const z = Math.min(cy.maxZoom(), Math.max(cy.minZoom(), cy.zoom() * f));
    const center = { x: cy.width() / 2, y: cy.height() / 2 };
    if (reduce) cy.zoom({ level: z, renderedPosition: center });
    else cy.animate({ zoom: { level: z, renderedPosition: center } }, { duration: 150 });
  }
  function fit(eles) {
    const target = eles && eles.length ? eles : cy.elements().filter((e) => e.visible() && !e.hasClass('band') && !e.hasClass('bandlabel'));
    if (reduce) cy.fit(target, 30); else cy.animate({ fit: { eles: target, padding: 30 } }, { duration: 250 });
  }

  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const restyle = () => cy.style(sheet());
  media.addEventListener('change', restyle);

  return {
    cy, select, fit, zoomBy, restyle,
    current: () => current,
    /** If fitting everything would make labels unreadable, start at a readable zoom showing the first columns instead. */
    readableStart(minZoom) {
      if (cy.zoom() >= minZoom) return;
      const bb = cy.nodes('.item').filter((n) => n.visible()).boundingBox();
      cy.zoom(minZoom);
      cy.pan({ x: 24 - bb.x1 * minZoom, y: cy.height() / 2 - ((bb.y1 + bb.y2) / 2) * minZoom });
    },
    clearSelection() { cy.nodes('.current').removeClass('current'); markIncident(null); current = null; nav = null; },
    reset() { cy.elements().removeClass('faded hidden match onpath'); fit(); },
    /** Apply visibility: hide(id) -> true hides the node (edges follow). */
    applyVisibility(hideNode) {
      cy.batch(() => {
        cy.nodes('.item').forEach((n) => n.toggleClass('hidden', !!hideNode(n.id(), n)));
        cy.edges().forEach((e) => {
          const hiddenEnd = e.source().hasClass('hidden') || e.target().hasClass('hidden');
          e.toggleClass('hidden', hiddenEnd || (e.hasClass('secondary') && !this._showSecondary));
        });
      });
      if (current && cy.getElementById(current).hasClass('hidden')) this.clearSelection();
      else if (current) markIncident(cy.getElementById(current));
      // State mirrored as data attributes so the automated QA tests can confirm what is drawn.
      container.dataset.secondaryShown = String(this._showSecondary);
      container.dataset.visibleItems = String(cy.nodes('.item').filter((n) => !n.hasClass('hidden')).length);
      container.dataset.visibleSecondary = String(cy.edges('.secondary').filter((e) => !e.hasClass('hidden')).length);
    },
    _showSecondary: false,
    setSecondary(on) { this._showSecondary = !!on; },
    setFaded(keep) { // keep: Set of node ids to keep at full strength, or null to clear
      cy.batch(() => {
        if (!keep) { cy.elements().removeClass('faded'); return; }
        cy.nodes('.item').forEach((n) => n.toggleClass('faded', !keep.has(n.id())));
        cy.edges().forEach((e) => e.toggleClass('faded', !(keep.has(e.source().id()) && keep.has(e.target().id()))));
      });
    },
    setMatches(ids) { cy.batch(() => { cy.nodes('.match').removeClass('match'); (ids || []).forEach((id) => cy.getElementById(id).addClass('match')); }); },
    setPath(nodeIds, edgeIds) {
      cy.batch(() => {
        cy.elements('.onpath').removeClass('onpath');
        (nodeIds || []).forEach((id) => cy.getElementById(id).addClass('onpath'));
        (edgeIds || []).forEach((id) => cy.getElementById(id).addClass('onpath labelled'));
      });
    },
    destroy() { media.removeEventListener('change', restyle); container.removeEventListener('keydown', onKey); cy.destroy(); },
  };
}

/** Graph label text: course number line plus a concise title (full title stays in the panel and outline). */
export function nodeLabel(n, plainFn) {
  const badges = [];
  if (n.status === 'approved') badges.push('7C');
  if (n.status === 'unnumbered') badges.push('U');
  if (n.clarified) badges.push('Clarified');
  const shown = badges.filter((b) => b !== 'U');
  const head = `${n.anchor ? '★ ' : ''}${n.label}${shown.length ? ` · ${shown.join(' · ')}` : ''}`;
  let title = plainFn(n.title);
  if (title.length > 52) title = `${title.slice(0, 50).trimEnd()}…`;
  return `${head}\n${title}`;
}
