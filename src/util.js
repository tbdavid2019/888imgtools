export const $ = (s, el = document) => el.querySelector(s);
export const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
};
export const fmtBytes = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB';

export function loadImage(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => res({ img, url, name: file.name, size: file.size });
    img.onerror = rej;
    img.src = url;
  });
}
export const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const toBlob = (canvas, type = 'image/png', q) => new Promise(r => canvas.toBlob(r, type, q));
export function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export const baseName = n => n.replace(/\.[^.]+$/, '');

/** 拖放上傳區，回傳 {root, onFiles} */
export function dropZone(main, { multiple = true, accept = 'image/*', label = '拖放圖片到這裡，或點擊選擇' } = {}) {
  const root = el('label', 'drop', `${label}<input type="file" accept="${accept}" ${multiple ? 'multiple' : ''}>`);
  const input = root.querySelector('input');
  let cb = () => {};
  input.onchange = () => cb([...input.files]);
  root.ondragover = e => { e.preventDefault(); root.classList.add('over'); };
  root.ondragleave = () => root.classList.remove('over');
  root.ondrop = e => { e.preventDefault(); root.classList.remove('over'); cb([...e.dataTransfer.files]); };
  main.append(root);
  return { root, onFiles: f => { cb = f; } };
}

export function resultCard(results, canvas, meta, filename, type = 'image/png', q) {
  const card = el('div', 'card');
  const preview = el('img'); preview.className = type === 'image/png' ? 'checker' : '';
  canvas.toBlob(b => { preview.src = URL.createObjectURL(b); }, type, q);
  const m = el('div', 'meta', meta);
  const btn = el('button', 'btn', '下載');
  btn.onclick = async () => download(await toBlob(canvas, type, q), filename);
  card.append(preview, m, btn);
  results.append(card);
  return card;
}

export async function zipDownload(items, zipName) {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (const { blob, name } of items) zip.file(name, blob);
  download(await zip.generateAsync({ type: 'blob' }), zipName);
}
