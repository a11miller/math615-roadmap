// Entry point: load data, then route on the URL hash. Routes:
// #/  #/overview[/O09]  #/topics  #/topic/TM03[/R-3.15]  #/expert[/R-3.15][?path=LP2]  #/paths  #/path/LP2
// #/flashcards[?deck=TM03&card=FC-D-2.5]  #/practice[/Q12]  #/progress  #/about     (?view=map|outline on map pages)
import { el, clear, announce } from './dom.js';
import { loadData } from './data.js';
import { overviewView, topicView, topicsIndexView, expertView } from './maps.js';
import { homeView, pathsIndexView, pathView, progressView, aboutView, notFoundView } from './pages.js';
import { flashcardsView } from './flashcards.js';
import { practiceView } from './practice.js';

const ROUTES = {
  '': homeView, overview: overviewView, topics: topicsIndexView, topic: topicView, expert: expertView,
  paths: pathsIndexView, path: pathView, flashcards: flashcardsView, practice: practiceView,
  progress: progressView, about: aboutView,
};
const NAV_FOR = { topic: 'topics', path: 'paths', '': 'home' };

let D = null;
let current = null; // { name, key, view }
const main = document.getElementById('main');

function parseHash() {
  const raw = decodeURIComponent(window.location.hash.replace(/^#\/?/, ''));
  const [pathPart, query = ''] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  return { parts: parts.length ? parts : [''], params: new URLSearchParams(query) };
}

function setNav(name) {
  const active = NAV_FOR[name] || name || 'home';
  document.querySelectorAll('#primary-nav a').forEach((a) => {
    if (a.dataset.route === active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

function route() {
  if (!D) return;
  const { parts, params } = parseHash();
  const name = ROUTES[parts[0]] ? parts[0] : 'notfound';
  const ctx = { D, parts, params };
  const factory = name === 'notfound' ? notFoundView : ROUTES[name];
  // Same page, new selection: let the view update in place (keeps map zoom and keyboard focus).
  if (current && current.name === name && current.view.update) {
    const key = current.view.key(ctx);
    if (key === current.key && current.view.update(ctx)) return;
  }
  if (current && current.view.destroy) current.view.destroy();
  clear(main);
  const view = factory();
  current = { name, view, key: view.key(ctx) };
  setNav(name);
  closeMenu();
  try {
    view.render(main, ctx);
  } catch (err) {
    clear(main).append(el('h1', { tabindex: '-1', text: 'Something went wrong' }), el('p', { text: `This page could not be displayed (${err.message}). Try the Outline view, or return to the home page.` }));
    console.error(err); // eslint-disable-line no-console
  }
  const h1 = main.querySelector('h1');
  if (h1 && route.started) { h1.focus({ preventScroll: true }); window.scrollTo(0, 0); }
  route.started = true;
}

function closeMenu() {
  const btn = document.getElementById('menu-toggle');
  if (btn && btn.getAttribute('aria-expanded') === 'true') { btn.setAttribute('aria-expanded', 'false'); document.getElementById('primary-nav').classList.remove('open'); }
}

function setupChrome() {
  const btn = document.getElementById('menu-toggle');
  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    document.getElementById('primary-nav').classList.toggle('open', open);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  // When embedded (for example in Blackboard), offer a link that opens the roadmap in its own tab.
  let framed = false;
  try { framed = window.self !== window.top; } catch (err) { framed = true; }
  if (framed) {
    document.documentElement.classList.add('is-framed');
    const a = document.getElementById('open-full');
    a.hidden = false;
    a.addEventListener('click', () => { a.href = `index.html${window.location.hash}`; });
  }
  // Skip link: move focus to main without changing the route hash.
  document.querySelector('.skip-link').addEventListener('click', (e) => { e.preventDefault(); main.focus(); });
}

async function start() {
  setupChrome();
  try {
    D = await loadData();
  } catch (err) {
    clear(main).append(el('h1', { tabindex: '-1', text: 'The roadmap data could not be loaded' }),
      el('p', { text: `${err.message}.` }),
      el('p', { text: 'If you opened index.html directly from your computer, your browser blocks it from reading the data files. Use the published web address, or run a local web server in the site folder (for example: python3 -m http.server) and open http://localhost:8000.' }));
    return;
  }
  document.documentElement.dataset.ready = 'true';
  window.addEventListener('hashchange', route);
  route();
  announce('Roadmap loaded.');
}

start();
