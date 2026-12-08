// Practice: classify each statement as Always True, Sometimes True, or Never True.
// First wrong answer -> hint and a second try. After a correct answer or a second try -> complete solution.
import { el, m, plain, speakable, clear, announce, setTitle, link, select, nextId } from './dom.js';
import { load, save } from './storage.js';

const CLS = { AT: 'Always True', ST: 'Sometimes True', NT: 'Never True' };
const DIFF = { F: 'Foundational', I: 'Intermediate', S: 'Synthesis' };

export function practiceView() {
  let D; let st; let area; let indexList;
  const records = () => load('practice', {});
  const rec = (id) => records()[id] || { attempts: 0, firstCorrect: null, solved: false, hintUsed: false };
  const putRec = (id, r) => { const all = records(); all[id] = r; save('practice', all); };
  function selection() {
    const all = records();
    return D.questions.filter((q) => (st.topic === 'all' || q.topic === st.topic) && (st.diff === 'all' || q.diff === st.diff)
      && (st.show === 'all' || (st.show === 'open' && !(all[q.id] && all[q.id].solved)) || (st.show === 'missed' && all[q.id] && all[q.id].firstCorrect === false)));
  }
  function statusText(id) {
    const r = records()[id];
    if (!r || !r.attempts) return 'not attempted';
    if (r.solved) return r.firstCorrect ? 'completed, correct on first try' : 'completed';
    return 'in progress';
  }
  function solution(q, r) {
    const right = r.lastAnswer === q.cls;
    const box = el('section', { class: 'solution', 'aria-labelledby': 'sol-h' });
    box.append(el('h3', { id: 'sol-h', tabindex: '-1', text: right ? `Correct: ${CLS[q.cls]}` : `The answer is ${CLS[q.cls]}` }),
      el('p', { class: 'lead', math: q.expl }));
    const sec = (title, text) => [el('h4', { text: title }), el('p', { math: text })];
    if (q.cls === 'AT') box.append(...sec('Proof', q.proof));
    if (q.cls === 'ST') box.append(...sec('Example where it is true', q.true_ex), ...sec('Counterexample (where it is false)', q.false_ex), ...sec('What changes between the two', q.change));
    if (q.cls === 'NT') box.append(...sec('Why it can never be true', q.disproof));
    box.append(el('h4', { text: 'Course results used' }), el('ul', { class: 'rel-list compact' },
      q.refs.map((id) => el('li', {}, link(`#/expert/${id}`, el('span', { class: 'num', text: D.labelOf(id) }), ' ', m(D.node.get(id).title))))));
    box.append(el('p', {}, el('strong', { text: 'Misconception this question targets: ' }), m(q.misc)));
    box.append(el('p', { class: 'muted' }, el('strong', { text: 'Connected course work: ' }), m(q.emph)));
    return box;
  }
  function renderQuestion(focus) {
    const list = selection();
    clear(area);
    if (!list.length) { area.append(el('p', { class: 'notice', text: 'No questions match these settings. Choose “All questions” to see the full bank.' })); return; }
    if (st.id && !list.some((q) => q.id === st.id)) st.id = list[0].id;
    if (!st.id) st.id = list[0].id;
    const k = list.findIndex((q) => q.id === st.id);
    const q = list[k];
    let r = rec(q.id);
    const topicName = D.meta.questionTopics[q.topic];
    const fbId = nextId('fb'); const legendId = nextId('lg');
    const feedback = el('div', { id: fbId, class: 'feedback', role: 'status', 'aria-live': 'polite' });
    const hintBox = el('p', { class: 'hint', hidden: !(r.hintUsed || (r.attempts > 0 && !r.solved)) }, el('strong', { text: 'Hint: ' }), m(q.hint));
    const radios = Object.entries(CLS).map(([v, label]) => {
      const id = nextId('ans');
      return el('div', { class: 'radio' }, el('input', { type: 'radio', name: `ans-${q.id}`, id, value: v, checked: r.lastAnswer === v && r.solved, disabled: r.solved }), el('label', { for: id, text: label }));
    });
    const solHolder = el('div', {});
    const checkBtn = el('button', { type: 'submit', class: 'primary', text: 'Check answer', disabled: r.solved });
    const hintBtn = el('button', { type: 'button', text: 'Show hint', hidden: r.solved || !hintBox.hidden, onclick: () => {
      r = rec(q.id); r.hintUsed = true; putRec(q.id, r); hintBox.hidden = false; hintBtn.hidden = true; announce(`Hint: ${speakable(q.hint)}`);
    } });
    const form = el('form', { class: 'answer-form', novalidate: true, onsubmit: (ev) => {
      ev.preventDefault();
      const chosen = form.querySelector('input[type=radio]:checked');
      if (!chosen) { feedback.textContent = 'Choose Always True, Sometimes True, or Never True first.'; return; }
      r = rec(q.id);
      r.attempts += 1; r.lastAnswer = chosen.value;
      const correct = chosen.value === q.cls;
      if (r.attempts === 1 && !r.retry) r.firstCorrect = correct;
      if (correct || r.attempts >= 2) {
        r.solved = true; putRec(q.id, r);
        feedback.textContent = correct ? (r.attempts === 1 ? 'Correct on the first try.' : 'Correct on the second try.') : `Not quite: you chose ${CLS[chosen.value]}. The full solution is below.`;
        lockAndSolve();
      } else {
        putRec(q.id, r);
        hintBox.hidden = false; hintBtn.hidden = true;
        feedback.textContent = `Not quite: ${CLS[chosen.value]} is not right. Read the hint and try once more.`;
      }
      refreshIndex();
    } },
    el('fieldset', { 'aria-describedby': fbId }, el('legend', { id: legendId, text: 'Is this statement always true, sometimes true, or never true?' }), radios),
    el('div', { class: 'btn-row' }, checkBtn, hintBtn));
    function lockAndSolve(focusSol = true) {
      form.querySelectorAll('input').forEach((i) => { i.disabled = true; });
      checkBtn.disabled = true; hintBtn.hidden = true;
      clear(solHolder).append(solution(q, rec(q.id)),
        el('div', { class: 'btn-row' }, el('button', { type: 'button', text: 'Try this question again', onclick: () => {
          putRec(q.id, { attempts: 0, firstCorrect: rec(q.id).firstCorrect, solved: false, hintUsed: false, retry: true });
          renderQuestion(true); announce('Question reset. Your first-try result is kept.');
        } })));
      if (focusSol) document.getElementById('sol-h').focus();
    }
    area.append(
      el('p', { class: 'count', text: `Question ${k + 1} of ${list.length} in this selection` }),
      el('article', { class: 'question', 'aria-labelledby': 'q-h' },
        el('h2', { id: 'q-h', tabindex: '-1', text: q.id }),
        el('p', { class: 'badges' }, el('span', { class: 'badge', text: topicName }), el('span', { class: 'badge', text: DIFF[q.diff] }),
          q.also && q.also.length ? el('span', { class: 'badge', text: `Also: ${q.also.map((a) => D.meta.questionTopics[a]).join(', ')}` }) : null),
        el('p', { class: 'statement', math: q.stmt }),
        form, hintBox, feedback, solHolder),
      el('div', { class: 'btn-row', role: 'group', 'aria-label': 'Move between questions' },
        el('button', { type: 'button', text: 'Previous question', onclick: () => move(-1) }),
        el('button', { type: 'button', text: 'Next question', onclick: () => move(1) })));
    if (r.solved) lockAndSolve(false);
    history.replaceState(null, '', `#/practice/${q.id}${paramString()}`);
    setTitle(`Practice ${q.id}`);
    if (focus) document.getElementById('q-h').focus();
  }
  function paramString() {
    const p = new URLSearchParams();
    if (st.topic !== 'all') p.set('topic', st.topic);
    if (st.diff !== 'all') p.set('diff', st.diff);
    if (st.show !== 'all') p.set('show', st.show);
    const s = p.toString(); return s ? `?${s}` : '';
  }
  function move(delta) {
    const list = selection(); if (!list.length) return;
    const k = Math.max(0, list.findIndex((q) => q.id === st.id));
    st.id = list[(k + delta + list.length) % list.length].id;
    renderQuestion(true);
  }
  function refreshIndex() {
    if (!indexList) return;
    clear(indexList);
    for (const q of D.questions) indexList.append(el('li', {}, link(`#/practice/${q.id}`, q.id), el('span', { class: 'muted', text: ` — ${D.meta.questionTopics[q.topic]}; ${statusText(q.id)}` })));
  }
  return {
    key: () => 'practice',
    render(main, ctx) {
      D = ctx.D;
      const p = ctx.params;
      st = { id: D.question.has(ctx.parts[1]) ? ctx.parts[1] : null, topic: D.meta.questionTopics[p.get('topic')] ? p.get('topic') : 'all',
        diff: DIFF[p.get('diff')] ? p.get('diff') : 'all', show: ['open', 'missed'].includes(p.get('show')) ? p.get('show') : 'all' };
      setTitle('Practice Questions');
      const all = records();
      const done = D.questions.filter((q) => all[q.id] && all[q.id].solved).length;
      main.append(el('h1', { tabindex: '-1', text: 'Practice Questions' }),
        el('p', { class: 'lede', text: `Decide whether each statement is Always True (for every case allowed by its hypotheses), Sometimes True (true in some allowed cases and false in others), or Never True (false in every allowed case). A wrong first answer earns a hint and a second try; then the complete solution appears. You have completed ${done} of ${D.questions.length}.` }));
      const reset = () => { st.id = null; renderQuestion(false); announce(`${selection().length} questions in this selection`); };
      const t = select(nextId('pt'), 'Topic area', [['all', 'All topic areas'], ...Object.entries(D.meta.questionTopics)], st.topic, (v) => { st.topic = v; reset(); });
      const d = select(nextId('pd'), 'Difficulty', [['all', 'All levels'], ...Object.entries(DIFF)], st.diff, (v) => { st.diff = v; reset(); });
      const s = select(nextId('ps'), 'Show', [['all', 'All questions'], ['open', 'Not yet completed'], ['missed', 'Missed on the first try']], st.show, (v) => { st.show = v; reset(); });
      main.append(el('div', { class: 'toolbar' }, t.wrap, d.wrap, s.wrap));
      area = el('section', { class: 'practice-area', 'aria-label': 'Question' });
      indexList = el('ul', { class: 'q-index' });
      main.append(area, el('details', { class: 'q-index-wrap' }, el('summary', { text: 'All 50 questions and your status' }), indexList));
      refreshIndex();
      renderQuestion(false);
    },
    update(ctx) {
      if (!D.question.has(ctx.parts[1])) return false;
      st.id = ctx.parts[1];
      if (!selection().some((q) => q.id === st.id)) { st.topic = 'all'; st.diff = 'all'; st.show = 'all'; return false; }
      renderQuestion(true); return true;
    },
  };
}
