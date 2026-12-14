import './style.css';
import { toolCompress, toolWatermark, toolCollage, toolNineGrid, toolStitch, toolAnnotate, toolExif } from './tools-basic.js';
import { toolQr, toolGif, toolVideoGif, toolCover } from './tools-media.js';
import { toolBgRemove, toolIdPhoto, toolUpscale } from './tools-ai.js';

const TOOLS = [
  ['AI 工具', [
    ['bg', 'AI 去背', toolBgRemove],
    ['idphoto', '證件照換底', toolIdPhoto],
    ['upscale', 'AI 高清放大', toolUpscale],
  ]],
  ['圖片處理', [
    ['compress', '批量壓縮 / 轉格式', toolCompress],
    ['watermark', '加浮水印', toolWatermark],
    ['annotate', '標註 / 打碼', toolAnnotate],
    ['exif', 'EXIF 隱私清除', toolExif],
  ]],
  ['排版拼接', [
    ['collage', '拼圖', toolCollage],
    ['nine', '九宮格切圖', toolNineGrid],
    ['stitch', '長圖拼接', toolStitch],
    ['cover', '社群封面排版', toolCover],
  ]],
  ['動圖與其他', [
    ['gif', 'GIF 動圖製作', toolGif],
    ['videogif', '影片轉 GIF', toolVideoGif],
    ['qr', 'QR 碼生成', toolQr],
  ]],
];

const nav = document.querySelector('#nav');
const main = document.querySelector('#main');
const buttons = {};
for (const [group, tools] of TOOLS) {
  const g = document.createElement('div'); g.className = 'group'; g.textContent = group; nav.append(g);
  for (const [id, label, fn] of tools) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => { location.hash = id; };
    buttons[id] = { b, fn };
    nav.append(b);
  }
}
function render() {
  const id = location.hash.slice(1) || 'compress';
  const tool = buttons[id] || buttons.compress;
  for (const { b } of Object.values(buttons)) b.classList.toggle('active', b === tool.b);
  main.innerHTML = '';
  tool.fn(main);
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', render);
render();
