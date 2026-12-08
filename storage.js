// Local progress storage. Every key is prefixed "math615-roadmap-v1-". Nothing is ever transmitted.
// If the browser blocks storage (for example, some embedded or private contexts), progress lasts for this visit only.

export const PREFIX = 'math615-roadmap-v1-';
const KEYS = ['flashcards', 'practice', 'paths', 'settings'];
const memory = new Map();
let available = false;
try {
  const probe = `${PREFIX}probe`;
  window.localStorage.setItem(probe, '1');
  window.localStorage.removeItem(probe);
  available = true;
} catch (err) {
  available = false;
}

export const isAvailable = () => available;

export function load(key, fallback) {
  if (!KEYS.includes(key)) throw new Error(`Unknown storage key ${key}`);
  try {
    const raw = available ? window.localStorage.getItem(PREFIX + key) : memory.get(key);
    if (raw === null || raw === undefined) return structuredClone(fallback);
    const value = JSON.parse(raw);
    return value && typeof value === 'object' ? value : structuredClone(fallback);
  } catch (err) {
    return structuredClone(fallback);
  }
}

export function save(key, value) {
  if (!KEYS.includes(key)) throw new Error(`Unknown storage key ${key}`);
  const raw = JSON.stringify(value);
  try {
    if (available) window.localStorage.setItem(PREFIX + key, raw);
    else memory.set(key, raw);
  } catch (err) {
    memory.set(key, raw); // quota or privacy error: keep for this visit
  }
}

export function exportAll() {
  const out = { app: 'math615-roadmap', version: 1, exported: new Date().toISOString(), data: {} };
  for (const k of KEYS) out.data[k] = load(k, {});
  return out;
}

/** Import a previously exported file. Only known keys with object values are accepted. */
export function importAll(obj) {
  if (!obj || obj.app !== 'math615-roadmap' || obj.version !== 1 || typeof obj.data !== 'object') {
    throw new Error('This file is not a Math 615 roadmap progress export.');
  }
  let count = 0;
  for (const k of KEYS) {
    const v = obj.data[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) { save(k, v); count += 1; }
  }
  return count;
}

export function resetAll() {
  for (const k of KEYS) {
    memory.delete(k);
    try { if (available) window.localStorage.removeItem(PREFIX + k); } catch (err) { /* ignore */ }
  }
}

export function getSetting(name, fallback) {
  const s = load('settings', {});
  return Object.prototype.hasOwnProperty.call(s, name) ? s[name] : fallback;
}

export function setSetting(name, value) {
  const s = load('settings', {});
  s[name] = value;
  save('settings', s);
}
