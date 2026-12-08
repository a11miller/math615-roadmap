// Builds Blackboard embed code for the published roadmap. Runs only on embed-code.html.
const $ = (id) => document.getElementById(id);

function siteBase() {
  const { protocol, href } = window.location;
  if (protocol === 'http:' || protocol === 'https:') return href.replace(/[#?].*$/, '').replace(/embed-code\.html$/, '');
  return '';
}

function escapeAttr(s) {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function currentUrl() {
  let base = $('site-url').value.trim();
  if (base && !/\/$/.test(base) && !/\.html$/.test(base)) base += '/';
  return base ? base + ($('start-page').value || '') : '';
}

function build() {
  const url = currentUrl();
  const h = $('frame-height').value;
  if (!url) { $('embed-code').value = 'Type the published roadmap address above to build the code.'; renderPreview(null, h); return; }
  const safe = escapeAttr(url);
  $('embed-code').value =
`<iframe src="${safe}" title="Math 615 Linear Algebra Roadmap" width="100%" height="${h}" style="border:1px solid #6b7682;border-radius:8px;max-width:100%;" loading="lazy"></iframe>
<p><a href="${safe}" target="_blank" rel="noopener">Open the Math 615 Linear Algebra Roadmap in a new tab</a></p>`;
  renderPreview(url, h);
}

function renderPreview(url, h) {
  const box = $('preview');
  while (box.firstChild) box.removeChild(box.firstChild);
  if (!url || !/^https?:\/\//.test(url)) {
    const p = document.createElement('p'); p.className = 'muted';
    p.textContent = 'The preview appears when the address starts with http:// or https://.';
    box.append(p); return;
  }
  const f = document.createElement('iframe');
  f.src = url; f.title = 'Preview: Math 615 Linear Algebra Roadmap'; f.width = '100%'; f.height = h; f.loading = 'lazy';
  f.style.border = '1px solid #6b7682'; f.style.borderRadius = '8px';
  box.append(f);
}

async function copy(text, label) {
  const status = $('copy-status');
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = `${label} copied to the clipboard.`;
  } catch (err) {
    $('embed-code').focus(); $('embed-code').select();
    status.textContent = 'Your browser blocked automatic copying. The code is selected: press Ctrl+C (or Command+C) to copy it.';
  }
}

$('site-url').value = siteBase();
['site-url', 'start-page', 'frame-height'].forEach((id) => $(id).addEventListener('input', build));
$('start-page').addEventListener('change', build);
$('frame-height').addEventListener('change', build);
$('copy-code').addEventListener('click', () => copy($('embed-code').value, 'Embed code'));
$('copy-link').addEventListener('click', () => copy(currentUrl(), 'Link'));
document.querySelector('.skip-link').addEventListener('click', (e) => { e.preventDefault(); $('main').focus(); });
build();
