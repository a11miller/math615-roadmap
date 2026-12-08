// DOM helpers. All text goes through textContent or text nodes; nothing is parsed as HTML.

const SCRIPT = /([\^_])(\{([^{}]*)\}|([^\s{}()[\],.;:!?]))/g;

/** Render course notation: X^{...}, X^⊥, P_U, A_{j,k} become <sup>/<sub>; everything else is plain text. */
export function m(text) {
  const frag = document.createDocumentFragment();
  if (text === null || text === undefined) return frag;
  const s = String(text);
  let last = 0;
  for (const match of s.matchAll(SCRIPT)) {
    if (match.index > last) frag.append(document.createTextNode(s.slice(last, match.index)));
    const tag = match[1] === '^' ? 'sup' : 'sub';
    const node = document.createElement(tag);
    node.textContent = match[3] !== undefined ? match[3] : match[4];
    frag.append(node);
    last = match.index + match[0].length;
  }
  if (last < s.length) frag.append(document.createTextNode(s.slice(last)));
  return frag;
}

/** Plain-text version of course notation (for aria-labels, titles, and graph labels). */
export function plain(text) {
  return String(text ?? '').replace(SCRIPT, (_, op, __, braced, single) => op + (braced !== undefined && braced.length > 1 ? `{${braced}}` : (braced ?? single)));
}

/** Spoken form for screen-reader announcements: "U^⊥" -> "U superscript ⊥", "P_U" -> "P sub U". */
export function speakable(text) {
  return String(text ?? '').replace(SCRIPT, (_, op, __, braced, single) => ` ${op === '^' ? 'superscript' : 'sub'} ${braced ?? single} `).replace(/\s+/g, ' ').trim();
}
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * Create an element. attrs: class, text, math (rendered notation), html is never supported.
 * Keys starting with "on" and holding a function become event listeners. Boolean true sets an empty attribute.
 */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'math') node.append(m(value));
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(value));
  }
  append(node, children);
  return node;
}

export function append(node, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

let announceTimer = null;
/** Polite status message for screen readers (also used for visible "N items match" counts). */
export function announce(message) {
  const region = document.getElementById('status');
  if (!region) return;
  clearTimeout(announceTimer);
  region.textContent = '';
  announceTimer = setTimeout(() => { region.textContent = message; }, 60);
}

export function setTitle(title) {
  document.title = title ? `${plain(title)} · Math 615 Roadmap` : 'Math 615 Linear Algebra Roadmap';
}

export function link(href, ...children) {
  return el('a', { href }, ...children);
}

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A labelled checkbox. Returns { wrap, input }. */
export function checkbox(id, label, checked, onChange) {
  const input = el('input', { type: 'checkbox', id, checked: !!checked, onchange: (e) => onChange(e.target.checked) });
  return { wrap: el('div', { class: 'check' }, input, el('label', { for: id, text: label })), input };
}

/** A labelled select. options: [[value, label], ...] */
export function select(id, label, options, value, onChange) {
  const sel = el('select', { id, onchange: (e) => onChange(e.target.value) },
    options.map(([v, l]) => el('option', { value: v, text: l, selected: v === value })));
  return { wrap: el('div', { class: 'field' }, el('label', { for: id, text: label }), sel), input: sel };
}

let uid = 0;
export const nextId = (prefix = 'id') => `${prefix}-${++uid}`;
