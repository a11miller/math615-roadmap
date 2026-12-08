// Detail content for an item, an overview node, or a prerequisite stub. Shared by map panels and outline views.
import { el, m, link } from './dom.js';

const h = (level, attrs, ...kids) => el(`h${Math.min(6, level)}`, attrs, ...kids);

export function badges(D, n) {
  const list = [el('span', { class: 'badge type', text: D.typeName(n) })];
  if (n.anchor) {
    const a = D.anchor.get(n.anchor);
    list.push(el('span', { class: 'badge anchor', title: a ? a.title : '' }, '★ Anchor', a ? ` ${a.id}` : ''));
  }
  if (n.status === 'approved') list.push(el('span', { class: 'badge', text: '7C · Section 7C addition' }));
  if (n.status === 'unnumbered') list.push(el('span', { class: 'badge', text: 'U · Not numbered in the notes' }));
  if (n.clarified) list.push(el('span', { class: 'badge', text: 'Clarified from notes' }));
  return el('p', { class: 'badges' }, list);
}

function itemLink(D, id, where = 'expert', extra) {
  const n = D.node.get(id);
  const href = where === 'topic' ? `#/topic/${n.topic}/${id}` : `#/expert/${id}`;
  return el('a', { href, class: 'item-link' }, el('span', { class: 'num', text: n.label }), ' ', m(n.title), extra || null);
}

function edgeList(D, edges, side, where) {
  if (!edges.length) return el('p', { class: 'muted', text: side === 'in' ? 'None: this item starts a chain.' : 'None in the approved content.' });
  return el('ul', { class: 'rel-list' }, edges.map((e) => {
    const other = side === 'in' ? e.src : e.tgt;
    return el('li', {},
      itemLink(D, other, where),
      el('span', { class: 'edge-type' }, ` — ${e.type}`),
      e.why ? el('span', { class: 'why' }, m(e.why)) : null);
  }));
}

/** Full detail for an item. opts: level (heading level), where ('expert'|'topic'), headingId, compact (outline) */
export function itemDetail(D, id, opts = {}) {
  const n = D.node.get(id);
  const L = opts.level || 2;
  const where = opts.where || 'expert';
  const wrap = el('div', { class: 'detail' });
  if (!opts.noHeading) {
    wrap.append(h(L, { id: opts.headingId, tabindex: '-1', class: 'detail-title' }, el('span', { class: 'num', text: n.label }), ' — ', m(n.title)));
  }
  wrap.append(badges(D, n));
  const isDef = n.kind === 'definition';
  wrap.append(el('div', { class: 'statement' }, el('p', { class: 'label', text: isDef ? 'Definition' : 'Statement' }), el('p', { math: n.text })));
  const dl = el('dl', { class: 'facts' });
  const add = (dt, dd) => { if (dd) dl.append(el('dt', { text: dt }), el('dd', { math: dd })); };
  if (isDef) { add('Context', n.context); if (n.notation && n.notation !== '—') add('Notation', n.notation); }
  else { add('Hypotheses', n.hyp); add('Conclusion', n.concl); add('Scalar field', n.field); add('Dimension assumptions', n.dim); }
  if (dl.childNodes.length) wrap.append(dl);
  if (n.appNote) wrap.append(el('p', { class: 'note' }, el('strong', { text: 'Note. ' }), m(n.appNote)));
  if (n.clarified && n.asWritten) {
    wrap.append(el('details', { class: 'as-written' }, el('summary', { text: 'Wording in the lecture notes' }),
      el('p', { math: n.asWritten }),
      el('p', { class: 'muted', text: 'The roadmap uses the clarified wording approved by the instructor.' })));
  }
  // Why it matters: approved overview role and anchor role, plus counts from the approved relationships.
  const why = [];
  const ov = n.overview ? D.ovNode.get(n.overview) : null;
  if (ov) why.push(el('li', {}, 'Part of ', link(`#/overview/${ov.id}`, ov.title), ': ', m(ov.role)));
  if (n.anchor) { const a = D.anchor.get(n.anchor); if (a) why.push(el('li', {}, `Anchor ${a.id}: `, m(a.title), ` — ${a.role}.`)); }
  why.push(el('li', { text: n.uses || n.descendants
    ? `Used directly by ${n.uses} item${n.uses === 1 ? '' : 's'}; ${n.descendants} later item${n.descendants === 1 ? '' : 's'} ultimately depend${n.descendants === 1 ? 's' : ''} on it.`
    : 'No later item in the course depends on it: it is an end point of the roadmap.' }));
  wrap.append(h(L + 1, { text: 'Why it matters' }), el('ul', { class: 'plain-list' }, why));
  if (isDef && n.example) {
    wrap.append(h(L + 1, { text: 'Example' }), el('p', { math: n.example }),
      el('p', { class: 'muted', text: n.exampleSource === 'standard' || (n.exampleSource || '').startsWith('standard') ? 'Standard example (not printed in the notes).' : `Source: ${n.exampleSource}` }));
  }
  if (n.remarks.length) {
    wrap.append(h(L + 1, { text: 'Remarks, examples, and counterexamples' }), el('ul', { class: 'plain-list' }, n.remarks.map((rid) => {
      const r = D.remark.get(rid);
      return el('li', {}, el('strong', { text: `${r.kind}: ` }), m(r.title), '. ', m(r.text), el('span', { class: 'muted', text: ` (${r.source})` }));
    })));
  }
  wrap.append(h(L + 1, { text: 'Direct prerequisites' }), edgeList(D, D.in.get(id), 'in', where));
  wrap.append(h(L + 1, { text: 'Immediate consequences' }), edgeList(D, D.out.get(id), 'out', where));
  if (!isDef && n.defs.length) {
    wrap.append(h(L + 1, { text: 'Related definitions' }), el('ul', { class: 'rel-list compact' }, n.defs.map((d) => el('li', {}, itemLink(D, d, where)))));
  }
  if (isDef && n.related && n.related.length) {
    wrap.append(h(L + 1, { text: 'Related items' }), el('ul', { class: 'rel-list compact' }, n.related.map((d) => el('li', {}, itemLink(D, d, where)))));
  }
  const sec = D.secOf.get(id);
  if (sec.length) {
    wrap.append(h(L + 1, { text: 'Secondary relationships' }),
      el('p', { class: 'muted', text: 'Shown on the maps as dashed lines when “Show secondary relationships” is on.' }),
      el('ul', { class: 'rel-list' }, sec.map((e) => {
        const other = e.src === id ? e.tgt : e.src;
        const phrase = e.src === id ? e.type : `${e.type} (from the other item)`;
        return el('li', {}, itemLink(D, other, where), el('span', { class: 'edge-type' }, ` — ${phrase}`), e.why ? el('span', { class: 'why' }, m(e.why)) : null);
      })));
  }
  const places = [link(`#/topic/${n.topic}/${id}`, `Topic map ${n.topic}: ${D.topicTitle(n.topic)}`)];
  if (where !== 'expert') places.push(link(`#/expert/${id}`, 'Show in the expert map'));
  if (ov) places.push(link(`#/overview/${ov.id}`, `Overview map: ${ov.title}`));
  if (isDef) places.push(link(`#/flashcards?card=${encodeURIComponent(`FC-${id}`)}`, 'Open its flashcard'));
  const qs = D.questionsByRef.get(id) || [];
  if (qs.length) places.push(el('span', {}, 'Practice: ', qs.map((q, k) => [k ? ', ' : '', link(`#/practice/${q}`, q)])));
  wrap.append(h(L + 1, { text: 'Find it elsewhere' }), el('ul', { class: 'plain-list' }, places.map((p) => el('li', {}, p))));
  wrap.append(el('p', { class: 'source muted', text: `Source: ${n.source} · Confidence: ${n.confidence}` }));
  return wrap;
}

export function overviewDetail(D, oid, opts = {}) {
  const o = D.ovNode.get(oid);
  const L = opts.level || 2;
  const wrap = el('div', { class: 'detail' });
  if (!opts.noHeading) wrap.append(h(L, { id: opts.headingId, tabindex: '-1', class: 'detail-title' }, m(o.title)));
  const b = [el('span', { class: 'badge type', text: `Band ${o.band}: ${o.bandName.replace(/ \(.*\)$/, '')}` })];
  if (o.anchor) b.push(el('span', { class: 'badge anchor', text: `★ Anchor ${o.anchor}` }));
  else b.push(el('span', { class: 'badge', text: 'Cluster' }));
  wrap.append(el('p', { class: 'badges' }, b));
  wrap.append(el('p', { math: o.role }));
  if (o.anchorTitle) wrap.append(el('p', { class: 'muted' }, `Anchor ${o.anchor}: `, m(o.anchorTitle), ` — ${o.anchorRole}.`));
  wrap.append(h(L + 1, { text: 'Core items' }), el('ul', { class: 'rel-list compact' }, o.core.map((id) => el('li', {}, itemLink(D, id, 'expert', id === o.focus ? el('span', { class: 'muted', text: ' (focus)' }) : null)))));
  wrap.append(el('ul', { class: 'plain-list' },
    el('li', {}, link(`#/topic/${o.topic}`, `Open topic map ${o.topic}: ${D.topicTitle(o.topic)}`)),
    el('li', {}, link(`#/expert/${o.focus}`, `Show ${D.labelOf(o.focus)} in the expert map`))));
  const inc = D.overview.edges.filter((e) => e.tgt === oid);
  const out = D.overview.edges.filter((e) => e.src === oid);
  const chain = (w) => w.map((id, k) => [k ? ' → ' : '', D.labelOf(id)]).flat().join('');
  const edgeLi = (e, other) => el('li', {}, link(`#/overview/${other.id}`, other.title), el('span', { class: 'why', text: `Through ${chain(e.witness)}` }));
  wrap.append(h(L + 1, { text: 'Builds on' }), inc.length ? el('ul', { class: 'rel-list' }, inc.map((e) => edgeLi(e, D.ovNode.get(e.src)))) : el('p', { class: 'muted', text: 'Nothing: this is where the course begins.' }));
  wrap.append(h(L + 1, { text: 'Leads to' }), out.length ? el('ul', { class: 'rel-list' }, out.map((e) => edgeLi(e, D.ovNode.get(e.tgt)))) : el('p', { class: 'muted', text: 'Nothing later: this is where the course ends.' }));
  const sec = D.overview.secondary.filter((e) => e.src === oid || e.tgt === oid);
  if (sec.length) {
    wrap.append(h(L + 1, { text: 'Secondary relationships' }), el('ul', { class: 'rel-list' }, sec.map((e) => {
      const other = D.ovNode.get(e.src === oid ? e.tgt : e.src);
      return el('li', {}, link(`#/overview/${other.id}`, other.title), el('span', { class: 'edge-type', text: ` — ${e.types.join(', ')}` }));
    })));
  }
  return wrap;
}

export function stubDetail(D, topicId, stub, opts = {}) {
  const L = opts.level || 2;
  const wrap = el('div', { class: 'detail' });
  wrap.append(h(L, { id: opts.headingId, tabindex: '-1', class: 'detail-title', text: `Prerequisites from ${stub.fromTopic}` }));
  wrap.append(el('p', {}, `These items come from `, link(`#/topic/${stub.fromTopic}`, `${stub.fromTopic}: ${D.topicTitle(stub.fromTopic)}`), ` and are used by items in this map.`));
  wrap.append(el('ul', { class: 'rel-list' }, stub.items.map((id) => {
    const users = D.out.get(id).filter((e) => D.node.get(e.tgt).topic === topicId).map((e) => D.labelOf(e.tgt));
    return el('li', {}, itemLink(D, id, 'topic'), el('span', { class: 'why', text: `Used here by ${users.join(', ')}` }));
  })));
  return wrap;
}
