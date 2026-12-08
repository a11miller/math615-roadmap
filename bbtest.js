// Automatic checks for the roadmap embedded in an iframe (as Blackboard does). Runs only on blackboard-paste-test.html.
const $ = (id) => document.getElementById(id);
const frame = $('frame');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];

function report() {
  const list = $('results');
  while (list.firstChild) list.removeChild(list.firstChild);
  for (const r of results) {
    const li = document.createElement('li');
    const strong = document.createElement('strong');
    strong.textContent = `${r.status}: `;
    li.className = `result-${r.status.toLowerCase()}`;
    li.append(strong, document.createTextNode(`${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
    list.append(li);
  }
  const fails = results.filter((r) => r.status === 'Fail').length;
  const warns = results.filter((r) => r.status === 'Warning').length;
  $('summary').textContent = results.length
    ? `${results.length} checks: ${results.length - fails - warns} passed, ${warns} warning${warns === 1 ? '' : 's'}, ${fails} failed.${fails ? '' : ' The roadmap works in an embedded frame.'}`
    : 'Running checks…';
  document.documentElement.dataset.testsDone = 'true';
  document.documentElement.dataset.testsFailed = String(fails);
}
const add = (name, status, detail = '') => { results.push({ name, status, detail }); };

async function waitFor(fn, ms = 10000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try { const v = fn(); if (v) return v; } catch (err) { /* frame not ready yet */ }
    await sleep(100);
  }
  return null;
}

async function run() {
  results.length = 0;
  document.documentElement.dataset.testsDone = 'false';
  $('summary').textContent = 'Running checks…';
  frame.src = 'index.html#/overview';
  const doc = () => frame.contentDocument;
  const win = () => frame.contentWindow;
  const ready = await waitFor(() => doc() && doc().documentElement.dataset.ready === 'true');
  add('The roadmap loads inside the frame and reads its data', ready ? 'Pass' : 'Fail', ready ? '' : 'the data did not load within 10 seconds');
  if (!ready) return report();
  const errors = [];
  win().addEventListener('error', (e) => errors.push(e.message));
  add('The frame has an accessible title', frame.title ? 'Pass' : 'Fail', frame.title);
  const framed = doc().documentElement.classList.contains('is-framed') && !doc().getElementById('open-full').hidden;
  add('The roadmap detects the frame and offers “Open in a new tab”', framed ? 'Pass' : 'Fail');
  const graphOk = await waitFor(() => doc().querySelector('.graph canvas') || doc().querySelector('.outline'));
  add('The Course Overview Map draws inside the frame', graphOk ? 'Pass' : 'Fail');
  const g = doc().querySelector('.graph');
  add('The map can be reached with the keyboard', g && g.getAttribute('tabindex') === '0' ? 'Pass' : 'Fail');
  add('The skip link is present', doc().querySelector('.skip-link') ? 'Pass' : 'Fail');
  win().location.hash = '#/practice/Q01';
  const nav = await waitFor(() => { const h = doc().querySelector('h1'); return h && h.textContent.includes('Practice'); }, 5000);
  add('Navigation works inside the frame (Practice page opened)', nav ? 'Pass' : 'Fail');
  let storage = 'Pass'; let detail = '';
  try {
    const k = 'math615-roadmap-v1-frame-test';
    win().localStorage.setItem(k, '1');
    if (win().localStorage.getItem(k) !== '1') throw new Error('value not kept');
    win().localStorage.removeItem(k);
  } catch (err) {
    storage = 'Warning'; detail = 'this browser blocks storage in embedded pages, so progress lasts only for the visit; students can use “Open in a new tab”';
  }
  add('Progress can be saved inside the frame', storage, detail);
  await sleep(300);
  const overflow = doc().documentElement.scrollWidth - doc().documentElement.clientWidth;
  add(`No sideways scrolling at the current width (${frame.clientWidth} px)`, overflow <= 1 ? 'Pass' : 'Fail', overflow > 1 ? `content is ${overflow} px wider than the frame` : '');
  const broken = doc().querySelector('h1') && /went wrong|could not be loaded/i.test(doc().querySelector('h1').textContent);
  add('No page reported an error', !broken && !errors.length ? 'Pass' : 'Fail', errors.join('; '));
  win().location.hash = '#/overview';
  report();
}

for (const b of document.querySelectorAll('[data-width]')) {
  b.addEventListener('click', () => {
    document.querySelectorAll('[data-width]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    $('bb-column').style.maxWidth = b.dataset.width === 'full' ? 'none' : `${b.dataset.width}px`;
    run();
  });
}
$('run').addEventListener('click', run);
document.querySelector('.skip-link').addEventListener('click', (e) => { e.preventDefault(); $('main').focus(); });
$('bb-column').style.maxWidth = '1000px';
run();
