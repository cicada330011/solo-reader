// Bangla EPUB/TXT: the typesetter has no Bangla font, so pages are drawn with the phone's own font
// (which joins the letters correctly) and kept as a picture PDF. No text search or copy in these books.
import { unzip } from './zip.js';
import { PDFDocument } from '../vendor/pdf-lib/pdf-lib.esm.min.js';

async function paragraphs(file) {
  if (!/\.epub$/i.test(file.name)) return (await file.text()).split(/\n+/);
  const files = await unzip(file);
  const xml = async (n) => new DOMParser().parseFromString(await files.get(n).text(), 'application/xml');
  const opf = (await xml('META-INF/container.xml')).querySelector('rootfile').getAttribute('full-path');
  const doc = await xml(opf);
  const href = new Map([...doc.querySelectorAll('manifest > item')].map((i) => [i.getAttribute('id'), i.getAttribute('href')]));
  const out = [];
  for (const ref of doc.querySelectorAll('spine > itemref')) {
    const name = decodeURIComponent(new URL(href.get(ref.getAttribute('idref')), 'http://x/' + opf).pathname.slice(1));
    if (!files.has(name)) continue;
    const html = new DOMParser().parseFromString(await files.get(name).text(), 'text/html');
    html.querySelectorAll('br').forEach((b) => b.replaceWith('\n'));
    html.querySelectorAll('p,div,h1,h2,h3,h4,li,blockquote,tr').forEach((el) => el.append('\n'));
    out.push(...html.body.textContent.split(/\n+/), '\f');
  }
  return out;
}

/** A Bangla text or EPUB comes back as a PDF file; anything else comes back as it was. */
export async function banglaPdf(file) {
  if (!/\.(epub|txt|md)$/i.test(file.name)) return file;
  let paras;
  try { paras = await paragraphs(file); } catch { return file; }
  const all = paras.join('');
  if ((all.match(/[\u0980-\u09ff]/g)?.length || 0) < all.length * 0.2) return file;
  const W = 1050, H = 1485, M = 95, LH = 66;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = canvas.getContext('2d');
  const pdf = await PDFDocument.create();
  let y = M, used = false;
  const clear = () => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#111'; g.font = '40px "Noto Serif Bengali","Noto Sans Bengali",serif'; y = M; used = false; };
  const flush = async () => {
    if (!used) return;
    const img = await pdf.embedJpg(canvas.toDataURL('image/jpeg', 0.75));
    pdf.addPage([420, 594]).drawImage(img, { x: 0, y: 0, width: 420, height: 594 });
    clear();
  };
  const put = async (line) => {
    if (y + LH > H - M) await flush();
    y += LH; used = true;
    g.fillText(line, M, y);
  };
  clear();
  for (const p of paras) {
    if (p === '\f') { await flush(); continue; }
    let line = '';
    for (const word of p.trim().split(/\s+/).filter(Boolean)) {
      const next = line ? line + ' ' + word : word;
      if (line && g.measureText(next).width > W - 2 * M) { await put(line); line = word; } else line = next;
    }
    if (line) { await put(line); y += LH / 3; }
  }
  await flush();
  if (!pdf.getPageCount()) return file;
  const title = file.name.replace(/\.[^.]+$/, '');
  pdf.setTitle(title);
  return new File([await pdf.save()], title + '.pdf', { type: 'application/pdf' });
}
