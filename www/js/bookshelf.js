// Home page: a wooden bookshelf over the 3D one, with a cover view and a spine view.
import * as store from './store.js';

const COLORS = ['#7c2d24', '#2f4f5f', '#3f5b34', '#8a6424', '#4b355f', '#23395d', '#6d3b2a'];
const urls = new Map();
const root = Object.assign(document.createElement('div'), { id: 'bs', hidden: true });
root.innerHTML = '<div id="bs-rows"></div><nav aria-label="Shelf view"><button type="button" data-v="cover">Cover view</button><button type="button" data-v="spine">Spine view</button></nav>';
document.body.append(root);
const rows = root.firstChild;
let view = 'cover', drawn = '';
try { view = localStorage.getItem('shelfView') || view; } catch {}

root.querySelectorAll('nav button').forEach((b) => (b.onclick = () => {
  view = b.dataset.v;
  try { localStorage.setItem('shelfView', view); } catch {}
  draw();
}));

// Spine colours come from the cover itself: the commonest shades of its upper and lower half
// for the cloth, its most vivid light shade for the lettering. Kept in memory only.
const palettes = new Map();
function palette(url) {
  if (!palettes.has(url)) palettes.set(url, new Promise((done) => {
    const img = new Image();
    img.onload = () => {
      const g = Object.assign(document.createElement('canvas'), { width: 24, height: 36 }).getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, 24, 36);
      const px = g.getImageData(0, 0, 24, 36).data;
      const common = (from, to) => {
        const bins = new Map();
        for (let i = from * 4; i < to * 4; i += 4) {
          const k = ((px[i] >> 6) << 4) | ((px[i + 1] >> 6) << 2) | (px[i + 2] >> 6);
          const c = bins.get(k) || [0, 0, 0, 0];
          c[0] += px[i]; c[1] += px[i + 1]; c[2] += px[i + 2]; c[3]++;
          bins.set(k, c);
        }
        const [r, gr, bl, n] = [...bins.values()].sort((x, y) => y[3] - x[3])[0];
        return [r / n, gr / n, bl / n];
      };
      let ink = [240, 222, 180], best = 60;
      for (let i = 0; i < px.length; i += 4) {
        const c = [px[i], px[i + 1], px[i + 2]], hi = Math.max(...c), score = hi - Math.min(...c);
        if (hi > 150 && score > best) { best = score; ink = c; }
      }
      // cloth is kept dark enough for the lettering, lettering light enough for the cloth
      const dark = (c) => { const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; return c.map((v) => Math.round(v * Math.min(1, 85 / (l || 1)))); };
      const light = ink.map((v) => Math.round(v + (255 - v) * 0.3));
      done({ '--a': `rgb(${dark(common(0, 432))})`, '--b': `rgb(${dark(common(432, 864))})`, '--ink': `rgb(${light})`, '--art': `url(${url})` });
    };
    img.onerror = () => done(null);
    img.src = url;
  }));
  return palettes.get(url);
}

async function coverUrl(id) {
  if (!urls.has(id)) {
    const blob = await store.getCover(id).then((c) => c?.blob || c).catch(() => null);
    if (blob instanceof Blob) urls.set(id, URL.createObjectURL(blob));
  }
  return urls.get(id);
}

// The hidden 3D shelf only opens a book once it has turned face out. Turn it for this one opening;
// the saved setting is left alone.
let turned = false, left = false;
function openBook(id) {
  const f = window.folio;
  if (!f.shelf.coverView) { f.shelf.coverView = true; turned = true; }
  f.openBookById(id);
}
function turnBack() {
  if (!turned) return;
  if (document.body.dataset.mode !== 'shelf') left = true;
  else if (left && !window.folio.pending) turned = left = window.folio.shelf.coverView = false;
}

function draw() {
  turnBack();
  const sorted = window.folio?.shelf?.rows?.flatMap((r) => r.entries.map((e) => e.meta));
  const books = sorted?.length ? sorted : window.folio?.metas || [];
  root.hidden = !books.length || document.body.dataset.mode !== 'shelf';
  if (root.hidden) return;
  const key = view + innerWidth + 'x' + innerHeight + books.map((b) => [b.id, b.title, b.author, b.pages, b.openedAt, b.atPage, b.done]).join();
  if (key === drawn) return;
  drawn = key;
  root.className = view;
  root.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === view));
  rows.textContent = '';
  const per = view === 'cover'
    ? Math.max(3, Math.floor((innerWidth - 24) / (innerWidth < 600 ? 90 : 150)))
    : Math.max(1, Math.floor((innerWidth - 30) / 49));
  rows.style.setProperty('--per', per);
  let row;
  const last = books.reduce((a, b) => ((b.openedAt || 0) > (a?.openedAt || 0) ? b : a), null);
  books.forEach((m, i) => {
    if (i % per === 0) rows.append((row = Object.assign(document.createElement('div'), { className: 'bs-row' })));
    const book = Object.assign(document.createElement('button'), { type: 'button', className: 'bs-book', title: m.title });
    const name = Object.assign(document.createElement('span'), { className: 'bs-name', textContent: m.title, dir: 'auto' });
    if (view === 'cover') {
      const face = Object.assign(document.createElement('span'), { className: 'bs-face' });
      coverUrl(m.id).then((u) => u && (face.style.backgroundImage = `url(${u})`));
      book.append(face, name);
    } else {
      const n = [...String(m.id)].reduce((a, c) => a + c.charCodeAt(0), 0);
      book.style.setProperty('--h', 204 + (n % 4) * 6 + 'px');
      book.style.setProperty('--w', 40 + (n % 3) * 3 + 'px');
      book.style.setProperty('--a', COLORS[n % COLORS.length]);
      book.classList.add('style' + (n % 3));
      const by = Object.assign(document.createElement('span'), { className: 'bs-by', textContent: m.author || '', dir: 'auto' });
      name.style.fontSize = m.title.length > 34 ? '10px' : m.title.length > 18 ? '11.5px' : '14px';
      book.append(by, name);
      coverUrl(m.id).then((u) => u && palette(u)).then((p) => p && Object.entries(p).forEach(([k, v]) => book.style.setProperty(k, v)));
    }
    const pct = m.done ? 100 : m.atPage && m.pages ? Math.round((100 * m.atPage) / m.pages) : 0;
    const tags = [m === last && ['last', view === 'cover' ? 'শেষ পড়া' : '★'], m.done ? ['done', view === 'cover' ? '✓ পড়া শেষ' : '✓'] : pct && ['pct', pct + '%']].filter(Boolean);
    const host = view === 'cover' ? book.firstChild : book;
    const box = Object.assign(document.createElement('span'), { className: 'bs-tags' });
    tags.forEach(([c, t]) => box.append(Object.assign(document.createElement('b'), { className: c, textContent: t })));
    host.append(box);
    book.title = [m.title, m === last && 'শেষ পড়া', m.done ? 'পড়া শেষ' : pct && pct + '%'].filter(Boolean).join(' · ');
    book.onclick = () => openBook(m.id);
    row.append(book);
  });
  // empty shelves down to the foot of the bookcase
  if (row) for (let n = 0; n < 8 && rows.scrollHeight <= rows.clientHeight && rows.lastChild.offsetTop + rows.lastChild.offsetHeight * 1.6 < rows.offsetTop + rows.clientHeight; n++) {
    rows.append(Object.assign(document.createElement('div'), { className: 'bs-row bs-empty', style: `height:${row.offsetHeight}px` }));
  }
}
setInterval(draw, 400);
