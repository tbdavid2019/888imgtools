import { $, el, loadImage, canvasOf, toBlob, download, baseName, fmtBytes, dropZone, resultCard, zipDownload } from './util.js';

function header(main, title, desc) {
  if (title) main.append(el('h1', null, title), el('div', 'desc', desc));
  const controls = el('div', 'controls'); const results = el('div', 'results');
  const status = el('div', 'status');
  return { controls, results, status, mount() { main.append(controls, status, results); } };
}
const field = (label, input) => { const l = el('label', null, label); l.append(input); return l; };
const num = (v, min, max, step = 1) => Object.assign(el('input'), { type: 'number', value: v, min, max, step });
const sel = (opts, v) => { const s = el('select'); for (const [val, txt] of opts) s.append(Object.assign(el('option', null, txt), { value: val })); s.value = v; return s; };

export function toolCompress(main) {
  header(main, '批量壓縮 / 改尺寸 / 轉格式', '一次處理多張：調整品質、最大寬度、輸出格式。全部本地處理。');
  const dz = dropZone(main);
  const { controls, results, status, mount } = header(main, '', ''); controls.previousSibling?.remove();
  const format = sel([['image/jpeg', 'JPEG'], ['image/png', 'PNG'], ['image/webp', 'WebP'], ['image/avif', 'AVIF（瀏覽器支援時）']], 'image/jpeg');
  const quality = num(82, 1, 100); const maxW = num(0, 0, 20000);
  const run = el('button', 'btn', '開始處理'); const zipBtn = el('button', 'ghost', '全部打包 ZIP');
  controls.append(field('輸出格式', format), field('品質 %（PNG 無效）', quality), field('最大寬度 px（0=不限制）', maxW), run, zipBtn);
  mount(); let files = [], outputs = [];
  dz.onFiles(f => { files = f; status.textContent = `已選 ${f.length} 張，點「開始處理」`; });
  run.onclick = async () => {
    results.innerHTML = ''; outputs = [];
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' }[format.value];
    for (const f of files) {
      const { img } = await loadImage(f);
      const scale = +maxW.value && img.width > +maxW.value ? +maxW.value / img.width : 1;
      const c = canvasOf(Math.round(img.width * scale), Math.round(img.height * scale));
      const ctx = c.getContext('2d');
      if (format.value === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const blob = await toBlob(c, format.value, +quality.value / 100);
      const name = `${baseName(f.name)}.${ext}`;
      outputs.push({ blob, name });
      resultCard(results, c, `${f.name}<br>${img.width}×${img.height} → ${c.width}×${c.height}<br>${fmtBytes(f.size)} → ${fmtBytes(blob.size)}`, name, format.value, +quality.value / 100);
    }
    status.innerHTML = `<span class="ok">完成 ${outputs.length} 張</span>`;
  };
  zipBtn.onclick = () => outputs.length && zipDownload(outputs, 'compressed.zip');
}

export function toolWatermark(main) {
  header(main, '加浮水印', '批量加上文字浮水印，可選位置、透明度、大小或全圖平鋪。');
  const dz = dropZone(main);
  const { controls, results, status, mount } = header(main, '', '');
  const text = Object.assign(el('input'), { value: '© 888', size: 18 });
  const pos = sel([['br', '右下'], ['bl', '左下'], ['tr', '右上'], ['tl', '左上'], ['c', '置中'], ['tile', '全圖平鋪']], 'br');
  const opacity = num(50, 5, 100); const sizePct = num(4, 1, 30);
  const color = Object.assign(el('input'), { type: 'color', value: '#ffffff' });
  const run = el('button', 'btn', '套用浮水印');
  controls.append(field('文字', text), field('位置', pos), field('透明度 %', opacity), field('字體大小 %（相對寬）', sizePct), field('顏色', color), run);
  mount(); let files = [];
  dz.onFiles(f => { files = f; status.textContent = `已選 ${f.length} 張`; });
  run.onclick = async () => {
    results.innerHTML = '';
    for (const f of files) {
      const { img } = await loadImage(f);
      const c = canvasOf(img.width, img.height); const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const fs = Math.max(12, img.width * +sizePct.value / 100);
      ctx.font = `600 ${fs}px sans-serif`; ctx.fillStyle = color.value;
      ctx.globalAlpha = +opacity.value / 100;
      ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = fs / 8;
      const tw = ctx.measureText(text.value).width, pad = fs * .6;
      if (pos.value === 'tile') {
        ctx.save(); ctx.translate(c.width / 2, c.height / 2); ctx.rotate(-Math.PI / 7);
        for (let y = -c.height; y < c.height; y += fs * 4)
          for (let x = -c.width; x < c.width; x += tw + fs * 3) ctx.fillText(text.value, x, y);
        ctx.restore();
      } else {
        const x = pos.value.includes('r') ? c.width - tw - pad : pos.value === 'c' ? (c.width - tw) / 2 : pad;
        const y = pos.value.startsWith('t') ? fs + pad : pos.value === 'c' ? c.height / 2 : c.height - pad;
        ctx.fillText(text.value, x, y);
      }
      resultCard(results, c, f.name, `${baseName(f.name)}-watermark.png`);
    }
    status.innerHTML = '<span class="ok">完成</span>';
  };
}

export function toolCollage(main) {
  header(main, '拼圖', '多張圖片拼成格狀圖，可調欄數、間距、背景色。');
  const dz = dropZone(main);
  const { controls, results, status, mount } = header(main, '', '');
  const cols = num(3, 1, 10); const gap = num(8, 0, 100); const cellW = num(600, 100, 2000);
  const bg = Object.assign(el('input'), { type: 'color', value: '#ffffff' });
  const run = el('button', 'btn', '拼圖');
  controls.append(field('欄數', cols), field('間距 px', gap), field('每格寬 px', cellW), field('背景', bg), run);
  mount(); let files = [];
  dz.onFiles(f => { files = f; status.textContent = `已選 ${f.length} 張`; });
  run.onclick = async () => {
    if (!files.length) return;
    const imgs = await Promise.all(files.map(loadImage));
    const n = +cols.value, g = +gap.value, w = +cellW.value;
    const rows = Math.ceil(imgs.length / n);
    const cellH = Math.round(w * 0.75);
    const c = canvasOf(n * w + (n + 1) * g, rows * cellH + (rows + 1) * g);
    const ctx = c.getContext('2d'); ctx.fillStyle = bg.value; ctx.fillRect(0, 0, c.width, c.height);
    imgs.forEach(({ img }, i) => {
      const x = g + (i % n) * (w + g), y = g + Math.floor(i / n) * (cellH + g);
      const s = Math.max(w / img.width, cellH / img.height);
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, cellH); ctx.clip();
      ctx.drawImage(img, x + (w - img.width * s) / 2, y + (cellH - img.height * s) / 2, img.width * s, img.height * s);
      ctx.restore();
    });
    results.innerHTML = '';
    resultCard(results, c, `${c.width}×${c.height}`, 'collage.png');
    status.innerHTML = '<span class="ok">完成（每格以 cover 方式裁切填滿）</span>';
  };
}

export function toolNineGrid(main) {
  header(main, '九宮格切圖', '把一張圖切成 3×3，適合社群九宮格貼文，可打包下載。');
  const dz = dropZone(main, { multiple: false });
  const { controls, results, status, mount } = header(main, '', '');
  const run = el('button', 'btn', '切圖'); const zipBtn = el('button', 'ghost', '打包 ZIP');
  controls.append(run, zipBtn); mount();
  let file = null, outputs = [];
  dz.onFiles(f => { file = f[0]; status.textContent = file ? `已選 ${file.name}` : ''; });
  run.onclick = async () => {
    if (!file) return;
    const { img } = await loadImage(file);
    const side = Math.min(img.width, img.height), cell = Math.floor(side / 3);
    const ox = (img.width - side) / 2, oy = (img.height - side) / 2;
    results.innerHTML = ''; outputs = [];
    for (let r = 0; r < 3; r++) for (let col = 0; col < 3; col++) {
      const c = canvasOf(cell, cell);
      c.getContext('2d').drawImage(img, ox + col * cell, oy + r * cell, cell, cell, 0, 0, cell, cell);
      const name = `${baseName(file.name)}-${r * 3 + col + 1}.png`;
      outputs.push({ blob: await toBlob(c), name });
      resultCard(results, c, `第 ${r * 3 + col + 1} 格`, name);
    }
    status.innerHTML = '<span class="ok">完成（先置中裁成正方形再切）</span>';
  };
  zipBtn.onclick = () => outputs.length && zipDownload(outputs, 'nine-grid.zip');
}

export function toolStitch(main) {
  header(main, '長圖拼接', '多張圖片直向或橫向接成長圖（依選擇順序）。');
  const dz = dropZone(main);
  const { controls, results, status, mount } = header(main, '', '');
  const dir = sel([['v', '直向'], ['h', '橫向']], 'v'); const gap = num(0, 0, 100);
  const run = el('button', 'btn', '拼接');
  controls.append(field('方向', dir), field('間距 px', gap), run); mount();
  let files = [];
  dz.onFiles(f => { files = f; status.textContent = `已選 ${f.length} 張（依此順序拼接）`; });
  run.onclick = async () => {
    if (!files.length) return;
    const imgs = await Promise.all(files.map(loadImage));
    const g = +gap.value;
    let c;
    if (dir.value === 'v') {
      const w = Math.max(...imgs.map(i => i.img.width));
      const hs = imgs.map(i => Math.round(i.img.height * w / i.img.width));
      c = canvasOf(w, hs.reduce((a, b) => a + b, 0) + g * (imgs.length - 1));
      const ctx = c.getContext('2d'); let y = 0;
      imgs.forEach(({ img }, i) => { ctx.drawImage(img, 0, y, w, hs[i]); y += hs[i] + g; });
    } else {
      const h = Math.max(...imgs.map(i => i.img.height));
      const ws = imgs.map(i => Math.round(i.img.width * h / i.img.height));
      c = canvasOf(ws.reduce((a, b) => a + b, 0) + g * (imgs.length - 1), h);
      const ctx = c.getContext('2d'); let x = 0;
      imgs.forEach(({ img }, i) => { ctx.drawImage(img, x, 0, ws[i], h); x += ws[i] + g; });
    }
    results.innerHTML = '';
    resultCard(results, c, `${c.width}×${c.height}`, 'stitched.png');
    status.innerHTML = '<span class="ok">完成</span>';
  };
}

export function toolAnnotate(main) {
  header(main, '圖片標註 / 打碼', '在圖片上拖曳框選區域打馬賽克，或用畫筆標註。');
  const dz = dropZone(main, { multiple: false });
  const { controls, results, status, mount } = header(main, '', '');
  const mode = sel([['mosaic', '馬賽克框選'], ['pen', '畫筆'], ['rect', '紅框']], 'mosaic');
  const block = num(16, 4, 64); const penW = num(6, 1, 40);
  const undo = el('button', 'ghost', '復原一步'); const save = el('button', 'btn', '下載成品');
  controls.append(field('模式', mode), field('馬賽克大小', block), field('畫筆粗細', penW), undo, save);
  mount();
  let canvas = null, history = [], name = 'annotated.png';
  dz.onFiles(async f => {
    if (!f[0]) return;
    name = `${baseName(f[0].name)}-annotated.png`;
    const { img } = await loadImage(f[0]);
    canvas = canvasOf(img.width, img.height);
    canvas.className = 'stage';
    canvas.getContext('2d').drawImage(img, 0, 0);
    results.innerHTML = ''; results.append(canvas); history = [];
    status.textContent = '在圖上拖曳操作';
    bindDraw();
  });
  function snapshot() { history.push(canvas.toDataURL()); if (history.length > 30) history.shift(); }
  undo.onclick = () => {
    const prev = history.pop(); if (!prev || !canvas) return;
    const img = new Image(); img.onload = () => canvas.getContext('2d').drawImage(img, 0, 0); img.src = prev;
  };
  save.onclick = async () => canvas && download(await toBlob(canvas), name);
  function bindDraw() {
    const ctx = canvas.getContext('2d');
    let start = null;
    const pos = e => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height };
    };
    canvas.onpointerdown = e => { snapshot(); start = pos(e); canvas.setPointerCapture(e.pointerId); };
    canvas.onpointermove = e => {
      if (!start) return;
      const p = pos(e);
      if (mode.value === 'pen') {
        ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = +penW.value; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(start.x, start.y); ctx.lineTo(p.x, p.y); ctx.stroke(); start = p;
      }
    };
    canvas.onpointerup = e => {
      if (!start) return;
      const p = pos(e);
      const x = Math.min(start.x, p.x), y = Math.min(start.y, p.y);
      const w = Math.abs(p.x - start.x), h = Math.abs(p.y - start.y);
      if (w > 4 && h > 4 && mode.value === 'mosaic') {
        const b = +block.value;
        const small = canvasOf(Math.max(1, Math.round(w / b)), Math.max(1, Math.round(h / b)));
        small.getContext('2d').drawImage(canvas, x, y, w, h, 0, 0, small.width, small.height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(small, 0, 0, small.width, small.height, x, y, w, h);
        ctx.imageSmoothingEnabled = true;
      } else if (w > 4 && h > 4 && mode.value === 'rect') {
        ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = Math.max(3, canvas.width / 300);
        ctx.strokeRect(x, y, w, h);
      }
      start = null;
    };
  }
}

export function toolExif(main) {
  header(main, 'EXIF 隱私清除', '重新編碼圖片，移除 EXIF / GPS / 拍攝資訊等中繼資料，畫質不變（PNG 無損輸出）。');
  const dz = dropZone(main);
  const { controls, results, status, mount } = header(main, '', '');
  const run = el('button', 'btn', '清除並輸出'); const zipBtn = el('button', 'ghost', '打包 ZIP');
  controls.append(run, zipBtn); mount();
  let files = [], outputs = [];
  dz.onFiles(f => { files = f; status.textContent = `已選 ${f.length} 張`; });
  run.onclick = async () => {
    results.innerHTML = ''; outputs = [];
    for (const f of files) {
      const { img } = await loadImage(f);
      const c = canvasOf(img.width, img.height);
      c.getContext('2d').drawImage(img, 0, 0);
      const name = `${baseName(f.name)}-clean.png`;
      const blob = await toBlob(c);
      outputs.push({ blob, name });
      resultCard(results, c, `${f.name}<br>${fmtBytes(f.size)} → ${fmtBytes(blob.size)}（已移除中繼資料）`, name);
    }
    status.innerHTML = '<span class="ok">完成：輸出檔不含 EXIF/GPS</span>';
  };
  zipBtn.onclick = () => outputs.length && zipDownload(outputs, 'exif-cleaned.zip');
}
