import { el, loadImage, canvasOf, toBlob, download, baseName, dropZone, resultCard } from './util.js';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';

function shell(main, title, desc) {
  main.append(el('h1', null, title), el('div', 'desc', desc));
  const controls = el('div', 'controls'); const results = el('div', 'results'); const status = el('div', 'status');
  return { controls, results, status, mount() { main.append(controls, status, results); } };
}
const field = (label, input) => { const l = el('label', null, label); l.append(input); return l; };
const num = (v, min, max, step = 1) => Object.assign(el('input'), { type: 'number', value: v, min, max, step });

async function encodeGif(frames, delayMs, onProgress) {
  const gif = GIFEncoder();
  for (let i = 0; i < frames.length; i++) {
    const c = frames[i];
    const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
    const palette = quantize(data, 256);
    const index = applyPalette(data, palette);
    gif.writeFrame(index, c.width, c.height, { palette, delay: delayMs });
    onProgress?.(`編碼第 ${i + 1}/${frames.length} 幀…`);
    await new Promise(r => setTimeout(r));
  }
  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}

export function toolQr(main) {
  const { controls, results, status, mount } = shell(main, 'QR 碼生成', '輸入文字或網址，生成 QR 碼 PNG。');
  const text = Object.assign(el('input'), { value: 'https://example.com', size: 36 });
  const size = num(512, 128, 2048, 64);
  const fg = Object.assign(el('input'), { type: 'color', value: '#000000' });
  const bg = Object.assign(el('input'), { type: 'color', value: '#ffffff' });
  const run = el('button', 'btn', '生成');
  controls.append(field('內容', text), field('尺寸 px', size), field('前景', fg), field('背景', bg), run);
  mount();
  run.onclick = async () => {
    const QRCode = (await import('qrcode')).default;
    const c = canvasOf(+size.value, +size.value);
    await QRCode.toCanvas(c, text.value || ' ', { width: +size.value, margin: 2, color: { dark: fg.value, light: bg.value } });
    results.innerHTML = '';
    resultCard(results, c, text.value, 'qrcode.png');
    status.innerHTML = '<span class="ok">完成</span>';
  };
}

export function toolGif(main) {
  const dzHolder = el('div'); main.append(dzHolder);
  const { controls, results, status, mount } = shell(main, 'GIF 動圖製作', '多張圖片依順序合成 GIF，可調每幀間隔與寬度。');
  const dz = dropZone(dzHolder);
  const delay = num(200, 20, 5000, 10); const width = num(480, 64, 1600, 16);
  const run = el('button', 'btn', '製作 GIF');
  controls.append(field('每幀間隔 ms', delay), field('寬度 px', width), run);
  mount();
  let files = [];
  dz.onFiles(f => { files = f; status.textContent = `已選 ${f.length} 張（依此順序）`; });
  run.onclick = async () => {
    if (files.length < 2) { status.textContent = '至少需要 2 張圖片'; return; }
    run.disabled = true;
    const imgs = await Promise.all(files.map(loadImage));
    const w = +width.value;
    const h = Math.round(w * imgs[0].img.height / imgs[0].img.width);
    const frames = imgs.map(({ img }) => {
      const c = canvasOf(w, h); const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
      const s = Math.max(w / img.width, h / img.height);
      ctx.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s);
      return c;
    });
    const blob = await encodeGif(frames, +delay.value, m => status.textContent = m);
    results.innerHTML = '';
    const card = el('div', 'card');
    const preview = el('img'); preview.src = URL.createObjectURL(blob);
    const btn = el('button', 'btn', '下載 GIF'); btn.onclick = () => download(blob, 'animation.gif');
    card.append(preview, el('div', 'meta', `${w}×${h}，${frames.length} 幀`), btn);
    results.append(card);
    status.innerHTML = '<span class="ok">完成</span>';
    run.disabled = false;
  };
}

export function toolVideoGif(main) {
  const dzHolder = el('div'); main.append(dzHolder);
  const { controls, results, status, mount } = shell(main, '影片轉 GIF', '擷取影片片段轉成 GIF。建議片段 10 秒內、寬度 480 以下，檔案才不會太大。');
  const dz = dropZone(dzHolder, { multiple: false, accept: 'video/*', label: '拖放影片到這裡，或點擊選擇' });
  const start = num(0, 0, 3600, 0.5); const dur = num(3, 0.5, 30, 0.5);
  const fps = num(10, 1, 30); const width = num(400, 64, 1200, 16);
  const run = el('button', 'btn', '轉換');
  controls.append(field('開始秒數', start), field('長度秒數', dur), field('FPS', fps), field('寬度 px', width), run);
  mount();
  let file = null;
  dz.onFiles(f => { file = f[0]; status.textContent = file ? `已選 ${file.name}` : ''; });
  run.onclick = async () => {
    if (!file) return;
    run.disabled = true;
    const video = document.createElement('video');
    video.muted = true; video.playsInline = true;
    video.src = URL.createObjectURL(file);
    await new Promise((res, rej) => { video.onloadedmetadata = res; video.onerror = rej; });
    const w = +width.value, h = Math.round(w * video.videoHeight / video.videoWidth);
    const count = Math.max(1, Math.round(+dur.value * +fps.value));
    const frames = [];
    for (let i = 0; i < count; i++) {
      video.currentTime = +start.value + i / +fps.value;
      await new Promise(res => { video.onseeked = res; });
      const c = canvasOf(w, h);
      c.getContext('2d').drawImage(video, 0, 0, w, h);
      frames.push(c);
      status.textContent = `擷取影格 ${i + 1}/${count}…`;
    }
    const blob = await encodeGif(frames, Math.round(1000 / +fps.value), m => status.textContent = m);
    results.innerHTML = '';
    const card = el('div', 'card');
    const preview = el('img'); preview.src = URL.createObjectURL(blob);
    const btn = el('button', 'btn', '下載 GIF'); btn.onclick = () => download(blob, `${baseName(file.name)}.gif`);
    card.append(preview, el('div', 'meta', `${w}×${h}，${count} 幀`), btn);
    results.append(card);
    status.innerHTML = '<span class="ok">完成</span>';
    run.disabled = false;
  };
}

export function toolCover(main) {
  const dzHolder = el('div'); main.append(dzHolder);
  const { controls, results, status, mount } = shell(main, '社群封面排版', '3:4 直式封面（1080×1440）：背景圖 + 大標題文字，適合小紅書 / IG 貼文。');
  const dz = dropZone(dzHolder, { multiple: false });
  const title = Object.assign(el('input'), { value: '在這裡輸入標題', size: 24 });
  const sub = Object.assign(el('input'), { value: '副標題文字', size: 24 });
  const color = Object.assign(el('input'), { type: 'color', value: '#ffffff' });
  const dim = num(35, 0, 90);
  const run = el('button', 'btn', '生成封面');
  controls.append(field('標題', title), field('副標題', sub), field('文字顏色', color), field('背景壓暗 %', dim), run);
  mount();
  let file = null;
  dz.onFiles(f => { file = f[0]; status.textContent = file ? `已選 ${file.name}` : ''; });
  run.onclick = async () => {
    const W = 1080, H = 1440;
    const c = canvasOf(W, H); const ctx = c.getContext('2d');
    if (file) {
      const { img } = await loadImage(file);
      const s = Math.max(W / img.width, H / img.height);
      ctx.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s);
    } else { ctx.fillStyle = '#2f6fe4'; ctx.fillRect(0, 0, W, H); }
    ctx.fillStyle = `rgba(0,0,0,${+dim.value / 100})`; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = color.value; ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 18;
    const wrap = (txt, y, font, lh) => {
      ctx.font = font;
      const chars = [...txt]; let line = '', yy = y;
      for (const ch of chars) {
        if (ctx.measureText(line + ch).width > W - 160 && line) { ctx.fillText(line, W / 2, yy); yy += lh; line = ch; }
        else line += ch;
      }
      if (line) ctx.fillText(line, W / 2, yy);
      return yy;
    };
    const endY = wrap(title.value, H * 0.42, '700 96px "Noto Sans TC",sans-serif', 118);
    wrap(sub.value, endY + 110, '400 44px "Noto Sans TC",sans-serif', 58);
    results.innerHTML = '';
    resultCard(results, c, '1080×1440', 'cover.png');
    status.innerHTML = '<span class="ok">完成</span>';
  };
}
