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

function tint(url, book) {
  const img = new Image();
  img.onload = () => {
    const g = document.createElement('canvas').getContext('2d');
    g.drawImage(img, 0, 0, 1, 1);
    const [r, gr, b] = g.getImageData(0, 0, 1, 1).data;
    book.style.setProperty('--c', `rgb(${r * 0.7},${gr * 0.7},${b * 0.7})`);
  };
  img.src = url;
}

async function coverUrl(id) {
  if (!urls.has(id)) {
    const blob = await store.getCover(id).then((c) => c?.blob || c).catch(() => null);
    if (blob instanceof Blob) urls.set(id, URL.createObjectURL(blob));
  }
  return urls.get(id);
}

function draw() {
  const sorted = window.folio?.shelf?.entries?.map((e) => e.meta).filter(Boolean);
  const books = sorted?.length ? sorted : window.folio?.metas || [];
  root.hidden = !books.length || document.body.dataset.mode !== 'shelf';
  if (root.hidden) return;
  const key = view + innerWidth + books.map((b) => [b.id, b.title, b.openedAt, b.atPage, b.done]).join();
  if (key === drawn) return;
  drawn = key;
  root.className = view;
  root.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === view));
  rows.textContent = '';
  const per = view === 'cover' ? 3 : Math.max(1, Math.floor((innerWidth - 20) / 55));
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
      book.style.setProperty('--c', COLORS[n % COLORS.length]);
      book.style.height = 196 + (n % 5) * 9 + 'px';
      book.style.width = 40 + (n % 4) * 4 + 'px';
      // bind the spine in the cover's own colour, darkened so the gold title stays readable
      coverUrl(m.id).then((u) => u && tint(u, book));
      book.append(name);
    }
    const pct = m.done ? 100 : m.atPage && m.pages ? Math.round((100 * m.atPage) / m.pages) : 0;
    const tags = [m === last && ['last', view === 'cover' ? 'শেষ পড়া' : '★'], m.done ? ['done', view === 'cover' ? '✓ পড়া শেষ' : '✓'] : pct && ['pct', pct + '%']].filter(Boolean);
    const host = view === 'cover' ? book.firstChild : book;
    const box = Object.assign(document.createElement('span'), { className: 'bs-tags' });
    tags.forEach(([c, t]) => box.append(Object.assign(document.createElement('b'), { className: c, textContent: t })));
    host.append(box);
    book.title = [m.title, m === last && 'শেষ পড়া', m.done ? 'পড়া শেষ' : pct && pct + '%'].filter(Boolean).join(' · ');
    book.onclick = () => window.folio.openBookById(m.id);
    row.append(book);
  });
}
setInterval(draw, 400);
