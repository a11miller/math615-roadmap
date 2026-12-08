// Home, learning paths, progress, about, and not-found pages.
import { el, m, plain, clear, announce, setTitle, link } from './dom.js';
import { load, save, exportAll, importAll, resetAll, isAvailable, PREFIX } from './storage.js';

export function homeView() {
  return {
    key: () => 'home',
    render(main, { D }) {
      setTitle('');
      const c = D.meta.counts;
      main.append(el('h1', { tabindex: '-1', text: 'Math 615 Linear Algebra Roadmap' }),
        el('p', { class: 'lede', text: 'An interactive guide to how the ideas of the course fit together, from vector-space axioms to the Spectral Theorem and positive operators. Every definition and result uses the numbering in the lecture notes.' }));
      const cards = [
        ['#/overview', 'Course Overview Map', `See the semester at a glance: ${c.overviewNodes} anchors and clusters in 8 bands.`],
        ['#/topics', 'Topic Maps', `${c.topicMaps} maps, one for each part of the course, with every item and how it connects.`],
        ['#/expert', 'Full Expert Map', `All ${c.nodes} definitions and results with search, filters, and prerequisite traces.`],
        ['#/paths', 'Learning Paths', `${c.paths} guided routes, each ending at a central result.`],
        ['#/flashcards', 'Definition Flashcards', `${c.flashcards} cards, one for every definition.`],
        ['#/practice', 'Practice Questions', `${c.questions} statements to classify as Always, Sometimes, or Never True, with hints and full solutions.`],
      ];
      main.append(el('ul', { class: 'card-list home-cards' }, cards.map(([href, title, text]) => el('li', { class: 'card' }, el('h2', {}, link(href, title)), el('p', { text })))));
      main.append(el('section', { 'aria-labelledby': 'how-h' }, el('h2', { id: 'how-h', text: 'How to use the roadmap' }),
        el('ul', {},
          el('li', { text: 'Start with the Overview map to see where the course is going, then open a topic map for detail.' }),
          el('li', { text: 'Every map has an Outline (text) view with exactly the same content, for screen readers, keyboards, and printing.' }),
          el('li', { text: 'Arrows always point from what you need first to what builds on it. Dashed lines are optional “secondary” relationships, hidden until you turn them on.' }),
          el('li', { text: 'Your progress (flashcards, practice answers, completed path steps) is saved only in this browser. See My progress to export or reset it.' }))));
      main.append(el('section', { 'aria-labelledby': 'key-h' }, el('h2', { id: 'key-h', text: 'Map key' }),
        el('ul', { class: 'key-list' },
          el('li', {}, el('strong', { text: 'Def' }), ' rounded box: definition. ', el('strong', { text: 'Thm' }), ' rectangle: theorem. ', el('strong', { text: 'Lemma' }), ' hexagon. ', el('strong', { text: 'Cor' }), ' oval: corollary. ', el('strong', { text: 'Fact' }), ' tag.'),
          el('li', { text: '★ and a double border: anchor result (a hub of the course).' }),
          el('li', { text: 'Badges: “7C” marks the three approved Section 7C additions (7.24–7.26); “U” marks definitions not numbered in the notes; “Clarified” marks wording clarified from the notes.' }))));
    },
  };
}

export function pathsIndexView() {
  return {
    key: () => 'paths',
    render(main, { D }) {
      setTitle('Learning Paths');
      const done = load('paths', {});
      main.append(el('h1', { tabindex: '-1', text: 'Learning Paths' }),
        el('p', { class: 'lede', text: 'Each path is an ordered route through the course that ends at an anchor result. Where two ideas develop independently, the path shows them as parallel branches.' }));
      main.append(el('ol', { class: 'card-list' }, D.paths.map((p) => {
        const d = (done[p.id] || []).length;
        return el('li', { class: 'card' }, el('h2', {}, link(`#/path/${p.id}`, `${p.id} · `, m(p.title))),
          el('p', { math: p.summary }), el('p', { class: 'muted' }, 'Ends at ', m(p.culminates), `. ${p.steps.length} steps; ${d} marked done.`));
      })));
    },
  };
}

export function pathView() {
  return {
    key: (ctx) => `path-${ctx.parts[1]}`,
    render(main, { D, parts }) {
      const p = D.path.get(parts[1]);
      if (!p) { main.append(el('h1', { tabindex: '-1', text: 'Learning path not found' }), link('#/paths', 'All learning paths')); return; }
      setTitle(`${p.id} ${p.title}`);
      const store = load('paths', {});
      const done = new Set(store[p.id] || []);
      const progress = el('p', { class: 'count' });
      const updateCount = () => { progress.textContent = `${done.size} of ${p.steps.length} steps marked done.`; };
      updateCount();
      main.append(el('p', { class: 'crumbs' }, link('#/paths', 'Learning paths'), ` › ${p.id}`),
        el('h1', { tabindex: '-1' }, `${p.id} · `, m(p.title)), el('p', { class: 'lede', math: p.summary }),
        el('p', {}, el('strong', { text: 'Ends at: ' }), m(p.culminates)),
        el('p', {}, link(`#/expert?path=${p.id}`, 'Show this path on the expert map')), progress);
      if (p.background.length) {
        main.append(el('details', { class: 'background' }, el('summary', { text: `Background assumed (${p.background.length} items)` }),
          el('ul', { class: 'rel-list compact' }, p.background.map((id) => el('li', {}, link(`#/expert/${id}`, `${D.labelOf(id)} — `, m(D.node.get(id).title)))))));
      }
      const stepEl = (s, k) => {
        const n = D.node.get(s.node);
        const cbId = `step-${p.id}-${k}`;
        const cb = el('input', { type: 'checkbox', id: cbId, checked: done.has(s.node), onchange: (e) => {
          if (e.target.checked) done.add(s.node); else done.delete(s.node);
          store[p.id] = [...done]; save('paths', store); updateCount(); announce(progress.textContent);
        } });
        return el('li', { class: 'step' },
          el('div', { class: 'step-head' }, el('span', { class: 'step-num', text: `Step ${k + 1}` }),
            link(`#/expert/${s.node}`, el('span', { class: 'num', text: n.label }), ' ', m(n.title))),
          el('p', { math: s.why }),
          el('details', {}, el('summary', { text: n.kind === 'definition' ? 'Definition' : 'Statement' }), el('p', { math: n.text })),
          el('div', { class: 'check' }, cb, el('label', { for: cbId, text: `Mark step ${k + 1} done` })));
      };
      // group consecutive branch steps into parallel blocks
      const blocks = []; let k = 0;
      while (k < p.steps.length) {
        if (!p.steps[k].branch) { blocks.push({ trunk: [[p.steps[k], k]] }); k += 1; continue; }
        const branches = {};
        while (k < p.steps.length && p.steps[k].branch) { (branches[p.steps[k].branch] ||= []).push([p.steps[k], k]); k += 1; }
        blocks.push({ branches });
      }
      const list = el('div', { class: 'path-steps' });
      for (const b of blocks) {
        if (b.trunk) list.append(el('ol', { class: 'steps', start: b.trunk[0][1] + 1 }, b.trunk.map(([s, i]) => stepEl(s, i))));
        else {
          const names = Object.keys(b.branches);
          list.append(el('div', { class: 'branches', role: 'group', 'aria-label': `Parallel branches ${names.join(' and ')}` },
            el('p', { class: 'branch-note', text: `These ${names.length} branches are independent: study them in either order.` }),
            names.map((nm) => el('section', { class: 'branch', 'aria-label': `Branch ${nm}` }, el('h2', { class: 'branch-title', text: `Branch ${nm}` }),
              el('ol', { class: 'steps', start: b.branches[nm][0][1] + 1 }, b.branches[nm].map(([s, i]) => stepEl(s, i)))))));
        }
      }
      main.append(el('h2', { text: 'Steps' }), list);
    },
  };
}

export function progressView() {
  return {
    key: () => 'progress',
    render(main, { D }) {
      setTitle('My Progress');
      main.append(el('h1', { tabindex: '-1', text: 'My Progress' }));
      if (!isAvailable()) main.append(el('p', { class: 'notice', text: 'This browser is not allowing the roadmap to save data (this can happen inside some embedded pages or private windows). Your progress lasts until you close this page. Open the roadmap in its own tab to keep it.' }));
      const fc = load('flashcards', {}); const pr = load('practice', {}); const pa = load('paths', {});
      const known = Object.values(fc).filter((v) => v === 'known').length;
      const learning = Object.values(fc).filter((v) => v === 'learning').length;
      const answered = Object.values(pr).filter((v) => v.solved).length;
      const first = Object.values(pr).filter((v) => v.firstCorrect === true).length;
      main.append(el('h2', { text: 'Summary' }), el('ul', {},
        el('li', { text: `Flashcards: ${known} marked “I know this”, ${learning} marked “Still learning”, out of ${D.cards.length}.` }),
        el('li', { text: `Practice: ${answered} of ${D.questions.length} questions completed; ${first} correct on the first try.` }),
        el('li', { text: `Learning paths: ${Object.values(pa).reduce((a, v) => a + v.length, 0)} steps marked done.` })));
      const table = el('table', {}, el('caption', { text: 'Practice by topic area' }),
        el('thead', {}, el('tr', {}, ['Topic area', 'Questions', 'Completed', 'Correct on first try'].map((t) => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, Object.entries(D.meta.questionTopics).map(([k, name]) => {
          const qs = D.questions.filter((q) => q.topic === k);
          return el('tr', {}, el('th', { scope: 'row', text: name }), el('td', { text: String(qs.length) }),
            el('td', { text: String(qs.filter((q) => pr[q.id] && pr[q.id].solved).length) }),
            el('td', { text: String(qs.filter((q) => pr[q.id] && pr[q.id].firstCorrect === true).length) }));
        })));
      main.append(el('div', { class: 'table-wrap' }, table));
      const msg = el('p', { role: 'status', class: 'count' });
      const fileId = 'import-file';
      const fileInput = el('input', { type: 'file', id: fileId, accept: 'application/json,.json', onchange: async (e) => {
        const f = e.target.files[0]; if (!f) return;
        try { const n = importAll(JSON.parse(await f.text())); msg.textContent = `Imported ${n} progress sections. Reloading the page view.`; setTimeout(() => window.dispatchEvent(new HashChangeEvent('hashchange')), 400); }
        catch (err) { msg.textContent = `Import failed: ${err.message}`; }
      } });
      let confirmArmed = false;
      const resetBtn = el('button', { type: 'button', class: 'danger', text: 'Reset all progress', onclick: () => {
        if (!confirmArmed) { confirmArmed = true; resetBtn.textContent = 'Press again to erase all progress'; msg.textContent = 'Press the button again to confirm. This cannot be undone.'; return; }
        resetAll(); msg.textContent = 'All progress was erased.'; confirmArmed = false; resetBtn.textContent = 'Reset all progress';
        setTimeout(() => window.dispatchEvent(new HashChangeEvent('hashchange')), 400);
      } });
      main.append(el('h2', { text: 'Your data' }),
        el('p', { text: `Progress is stored only in this browser under keys beginning “${PREFIX}”. Nothing is sent anywhere. To move progress to another browser, export it here and import it there.` }),
        el('div', { class: 'btn-row' }, el('button', { type: 'button', text: 'Export progress (download a file)', onclick: () => {
          const blob = new Blob([JSON.stringify(exportAll(), null, 1)], { type: 'application/json' });
          const a = el('a', { href: URL.createObjectURL(blob), download: 'math615-roadmap-progress.json' });
          document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
          msg.textContent = 'Progress file downloaded.';
        } })),
        el('div', { class: 'field' }, el('label', { for: fileId, text: 'Import a progress file' }), fileInput),
        el('div', { class: 'btn-row' }, resetBtn), msg);
    },
  };
}

export function aboutView() {
  return {
    key: () => 'about',
    render(main, { D }) {
      setTitle('About');
      const c = D.meta.counts;
      main.append(el('h1', { tabindex: '-1', text: 'About this roadmap' }),
        el('h2', { text: 'Sources and numbering' }),
        el('ul', {},
          el('li', { text: 'The Math 615 lecture notes are the authority for scope, terminology, numbering, definitions, results, and order. Every item keeps its course number.' }),
          el('li', { text: 'Homework and exams informed which ideas are emphasized and which misconceptions the practice questions target. No exam or answer key is reproduced.' }),
          el('li', { text: 'Axler, Linear Algebra Done Right (4th edition) was used only to verify the mathematics and to supply three approved Section 7C items: Theorem 7.24, Definition 7.25, and Corollary 7.26 (marked 7C). Textbook numbering is never used for course items.' }),
          el('li', { text: 'Items marked “Clarified” use wording the instructor approved; the notes’ original wording appears in each item’s details.' }),
          el('li', { text: `Content: ${c.definitions} definitions, ${c.results} results, ${c.remarks} attached remarks, ${c.primaryEdges} prerequisite relationships, ${c.secondaryEdges} secondary relationships, ${c.flashcards} flashcards, and ${c.questions} practice questions. Data version ${D.meta.dataVersion}, approved ${D.meta.generated}.` })),
        el('h2', { text: 'Privacy' }),
        el('p', { text: 'The roadmap is a static website. It has no accounts, no analytics, no cookies, and no server. It loads only its own files. Progress is kept in your browser’s local storage and never leaves your device.' }),
        el('h2', { text: 'Accessibility' }),
        el('ul', {},
          el('li', { text: 'Every map has an Outline (text) view with the same items and relationships, organized with headings and expandable sections.' }),
          el('li', { text: 'Maps can be used with a keyboard: Tab to the map, use arrow keys to follow relationships, Enter to open details, and plus, minus, or 0 to zoom.' }),
          el('li', { text: 'Item types are shown by shape and by a text badge, anchors by ★ and a double border, and secondary relationships by dashed lines with text labels: color is never the only cue.' }),
          el('li', { text: 'The roadmap follows your system’s light or dark setting and reduced-motion preference.' })),
        el('h2', { text: 'Software' }),
        el('p', { text: 'Built with plain HTML, CSS, and JavaScript. Graphs are drawn with Cytoscape.js 3.35.0 (MIT License), included with the site.' }));
    },
  };
}

export function notFoundView() {
  return {
    key: () => 'notfound',
    render(main) {
      setTitle('Page not found');
      main.append(el('h1', { tabindex: '-1', text: 'Page not found' }), el('p', {}, 'That address does not match a page in the roadmap. ', link('#/', 'Go to the home page'), '.'));
    },
  };
}
