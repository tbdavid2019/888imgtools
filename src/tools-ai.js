import { el, canvasOf, baseName, dropZone, resultCard } from './util.js';
import { BG_MODELS, removeBackground, upscale2x } from './ai.js';

function shell(main, title, desc) {
  main.append(el('h1', null, title), el('div', 'desc', desc));
  const controls = el('div', 'controls'); const results = el('div', 'results'); const status = el('div', 'status');
  return { controls, results, status, mount() { main.append(controls, status, results); } };
}
const field = (label, input) => { const l = el('label', null, label); l.append(input); return l; };
const num = (v, min, max, step = 1) => Object.assign(el('input'), { type: 'number', value: v, min, max, step });

function modelSelect() {
  const s = el('select');
  for (const [k, m] of Object.entries(BG_MODELS)) s.append(Object.assign(el('option', null, m.label), { value: k }));
  return s;
}

export function toolBgRemove(main) {
  const dzHolder = el('div'); main.append(dzHolder);
  const { controls, results, status, mount } = shell(main, 'AI 去背',
    'AI 模型在你的瀏覽器本地推論，圖片不上傳。首次使用需下載模型（之後快取）。MODNet 適合人像；RMBG-1.4 通用效果最好，但為非商業授權。');
  const dz = dropZone(dzHolder, { multiple: false });
  const model = modelSelect();
  const run = el('button', 'btn', '開始去背');
  controls.append(field('模型', model), run);
  mount();
  let file = null;
  dz.onFiles(f => { file = f[0]; status.textContent = file ? `已選 ${file.name}` : ''; });
  run.onclick = async () => {
    if (!file) return;
    run.disabled = true;
    try {
      const c = await removeBackground(file, model.value, m => status.textContent = m);
      results.innerHTML = '';
      resultCard(results, c, `${file.name}<br>${c.width}×${c.height}，透明背景 PNG`, `${baseName(file.name)}-nobg.png`);
      status.innerHTML = '<span class="ok">完成</span>';
    } catch (e) {
      status.innerHTML = `<span class="warn">失敗：${e.message}</span>`;
    } finally { run.disabled = false; }
  };
}

const ID_SIZES = [
  ['1吋（2.5×3.5cm）', 295, 413],
  ['2吋（3.5×4.5cm）', 413, 531],
  ['身分證 / 護照（3.5×4.5cm）', 413, 531],
  ['大頭照 600×800', 600, 800],
];
export function toolIdPhoto(main) {
  const dzHolder = el('div'); main.append(dzHolder);
  const { controls, results, status, mount } = shell(main, '證件照換底',
    'AI 去背後合成純色背景，並裁切成常用證件尺寸（300dpi）。可用縮放與上下位移微調構圖。');
  const dz = dropZone(dzHolder, { multiple: false });
  const model = modelSelect();
  const sizeSel = el('select');
  ID_SIZES.forEach(([label, w, h], i) => sizeSel.append(Object.assign(el('option', null, `${label} ${w}×${h}`), { value: i })));
  sizeSel.value = '1';
  const bg = Object.assign(el('input'), { type: 'color', value: '#ffffff' });
  const bgPreset = el('select');
  [['#ffffff', '白底'], ['#438edb', '藍底'], ['#d32f2f', '紅底'], ['#e8e8e8', '淺灰']].forEach(([v, t]) =>
    bgPreset.append(Object.assign(el('option', null, t), { value: v })));
  bgPreset.onchange = () => bg.value = bgPreset.value;
  const scale = num(100, 40, 250); const offsetY = num(0, -50, 50);
  const run = el('button', 'btn', '生成證件照');
  controls.append(field('模型', model), field('尺寸', sizeSel), field('背景預設', bgPreset), field('背景色', bg),
    field('人物縮放 %', scale), field('上下位移 %', offsetY), run);
  mount();
  let file = null, cutout = null;
  dz.onFiles(f => { file = f[0]; cutout = null; status.textContent = file ? `已選 ${file.name}` : ''; });
  run.onclick = async () => {
    if (!file) return;
    run.disabled = true;
    try {
      cutout ??= await removeBackground(file, model.value, m => status.textContent = m);
      const [, W, H] = ID_SIZES[+sizeSel.value];
      const c = canvasOf(W, H); const ctx = c.getContext('2d');
      ctx.fillStyle = bg.value; ctx.fillRect(0, 0, W, H);
      const s = Math.max(W / cutout.width, H / cutout.height) * (+scale.value / 100);
      const dw = cutout.width * s, dh = cutout.height * s;
      ctx.drawImage(cutout, (W - dw) / 2, (H - dh) / 2 + H * (+offsetY.value / 100), dw, dh);
      results.innerHTML = '';
      resultCard(results, c, `${W}×${H}px（300dpi）`, 'id-photo.jpg', 'image/jpeg', 0.95);
      status.innerHTML = '<span class="ok">完成，調整縮放/位移後可再按一次生成（不需重新去背）</span>';
    } catch (e) {
      status.innerHTML = `<span class="warn">失敗：${e.message}</span>`;
    } finally { run.disabled = false; }
  };
}

export function toolUpscale(main) {
  const dzHolder = el('div'); main.append(dzHolder);
  const { controls, results, status, mount } = shell(main, 'AI 高清放大（2×）',
    'Swin2SR 輕量模型（Apache-2.0，約 7.7MB）在瀏覽器本地推論，放大 2 倍。原圖越大越久，建議先裁切或縮到 1024px 內再放大。');
  const dz = dropZone(dzHolder, { multiple: false });
  const run = el('button', 'btn', '開始放大');
  controls.append(run);
  mount();
  let file = null;
  dz.onFiles(f => { file = f[0]; status.textContent = file ? `已選 ${file.name}` : ''; });
  run.onclick = async () => {
    if (!file) return;
    run.disabled = true;
    try {
      const c = await upscale2x(file, m => status.textContent = m);
      results.innerHTML = '';
      resultCard(results, c, `${file.name} → ${c.width}×${c.height}`, `${baseName(file.name)}-2x.png`);
      status.innerHTML = '<span class="ok">完成</span>';
    } catch (e) {
      status.innerHTML = `<span class="warn">失敗：${e.message}</span>`;
    } finally { run.disabled = false; }
  };
}
