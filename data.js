// Loads the approved data files and builds lookup indexes. Data is read-only at run time.

const FILES = ['meta', 'content', 'overview', 'topics', 'paths', 'flashcards', 'questions'];

export async function loadData() {
  const raw = {};
  await Promise.all(FILES.map(async (name) => {
    const res = await fetch(`data/${name}.json`, { cache: 'no-cache', credentials: 'same-origin' });
    if (!res.ok) throw new Error(`Could not load data/${name}.json (HTTP ${res.status})`);
    raw[name] = await res.json();
  }));
  return buildIndex(raw);
}

const TYPE_NAME = { definition: 'Definition', Theorem: 'Theorem', Lemma: 'Lemma', Corollary: 'Corollary', Fact: 'Fact' };
export const TYPES = ['definition', 'Theorem', 'Lemma', 'Corollary', 'Fact'];
export const TYPE_PLURAL = { definition: 'Definitions', Theorem: 'Theorems', Lemma: 'Lemmas', Corollary: 'Corollaries', Fact: 'Facts' };

function buildIndex(raw) {
  const { meta, content, overview, topics, paths, flashcards, questions } = raw;
  const D = {
    meta, overview, topics, paths, cards: flashcards, questions,
    nodes: content.nodes, remarks: content.remarks, primary: content.primary, secondary: content.secondary,
    node: new Map(), remark: new Map(), topic: new Map(), ovNode: new Map(), path: new Map(), card: new Map(),
    cardByDef: new Map(), question: new Map(), anchor: new Map(),
    out: new Map(), in: new Map(), secOf: new Map(), questionsByRef: new Map(),
  };
  for (const n of D.nodes) { D.node.set(n.id, n); D.out.set(n.id, []); D.in.set(n.id, []); D.secOf.set(n.id, []); }
  for (const r of D.remarks) D.remark.set(r.id, r);
  for (const t of topics) D.topic.set(t.id, t);
  for (const o of overview.nodes) D.ovNode.set(o.id, o);
  for (const p of paths) D.path.set(p.id, p);
  for (const c of flashcards) { D.card.set(c.id, c); D.cardByDef.set(c.def_id, c); }
  for (const a of content.anchors) D.anchor.set(a.id, a);
  for (const q of questions) {
    D.question.set(q.id, q);
    for (const r of q.refs) { if (!D.questionsByRef.has(r)) D.questionsByRef.set(r, []); D.questionsByRef.get(r).push(q.id); }
  }
  for (const e of D.primary) { D.out.get(e.src).push(e); D.in.get(e.tgt).push(e); }
  for (const e of D.secondary) { D.secOf.get(e.src).push(e); D.secOf.get(e.tgt).push(e); }
  const byOrder = (a, b) => D.node.get(a).order - D.node.get(b).order;
  for (const list of [...D.out.values()]) list.sort((a, b) => byOrder(a.tgt, b.tgt));
  for (const list of [...D.in.values()]) list.sort((a, b) => byOrder(a.src, b.src));
  D.byOrder = byOrder;
  D.typeName = (n) => TYPE_NAME[n.kind] || n.kind;
  D.labelOf = (id) => (D.node.get(id) ? D.node.get(id).label : id);
  D.fullLabel = (id) => { const n = D.node.get(id); return n ? `${n.label} — ${n.title}` : id; };
  D.topicTitle = (id) => (D.topic.get(id) ? D.topic.get(id).title : id);

  /** All ancestors (prerequisites) or descendants (consequences) of id, up to depth (Infinity = all). */
  D.reach = (id, dir, depth = Infinity) => {
    const seen = new Map([[id, 0]]);
    let frontier = [id];
    for (let d = 1; d <= depth && frontier.length; d += 1) {
      const next = [];
      for (const x of frontier) {
        for (const e of (dir === 'up' ? D.in.get(x) : D.out.get(x))) {
          const y = dir === 'up' ? e.src : e.tgt;
          if (!seen.has(y)) { seen.set(y, d); next.push(y); }
        }
      }
      frontier = next;
    }
    seen.delete(id);
    return seen;
  };
  /** Shortest chain of primary edges from a prerequisite `a` to a dependent `b` (or the reverse). */
  D.shortestPath = (a, b) => {
    const bfs = (s, t) => {
      const prev = new Map([[s, null]]); const q = [s];
      while (q.length) {
        const x = q.shift();
        if (x === t) break;
        for (const e of D.out.get(x)) if (!prev.has(e.tgt)) { prev.set(e.tgt, x); q.push(e.tgt); }
      }
      if (!prev.has(t)) return null;
      const path = []; for (let x = t; x !== null; x = prev.get(x)) path.unshift(x);
      return path;
    };
    return bfs(a, b) || bfs(b, a);
  };
  D.edgeBetween = (a, b) => D.out.get(a).find((e) => e.tgt === b) || null;
  /** Search by course number, title, or keyword in the statement. */
  D.search = (query) => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const num = q.replace(/^(def|definition|thm|theorem|lemma|cor|corollary|fact)\.?\s*/, '');
    const scored = [];
    for (const n of D.nodes) {
      let score = 0;
      if (n.label.toLowerCase() === q || (n.num && n.num === num)) score = 100;
      else if (n.num && n.num.startsWith(num) && /^\d/.test(num)) score = 60;
      else if (n.title.toLowerCase().includes(q)) score = 40;
      else if (n.text.toLowerCase().includes(q)) score = 10;
      if (score) scored.push([score, n]);
    }
    scored.sort((x, y) => y[0] - x[0] || x[1].order - y[1].order);
    return scored.map((s) => s[1]);
  };
  return D;
}
