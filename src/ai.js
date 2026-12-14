// AI 模型全部在瀏覽器本地推論，圖片不上傳。
// transformers.js 從 CDN 載入（其 ONNX Runtime wasm 約 26MB，
// 若打包進站台會超過 Cloudflare Pages 25MiB 單檔上限）。
// 模型權重首次使用時從 Hugging Face 下載，之後由瀏覽器快取。
import { canvasOf } from './util.js';

const CDN = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
let tfPromise = null;
export function loadTransformers() {
  tfPromise ??= import(/* @vite-ignore */ CDN).then(t => {
    t.env.allowLocalModels = false;
    t.env.useBrowserCache = true;
    return t;
  });
  return tfPromise;
}

export const BG_MODELS = {
  modnet: {
    id: 'Xenova/modnet', label: 'MODNet（人像，Apache-2.0，約 25MB）',
    note: '人像去背，髮絲邊緣佳；一般物品效果普通。',
  },
  rmbg: {
    id: 'briaai/RMBG-1.4', label: 'RMBG-1.4（通用，約 42MB 量化版）',
    note: '通用主體去背效果最好；授權為 BRIA 非商業授權，商用需另取得授權。',
  },
};

const modelCache = {};
async function getBgModel(key, onProgress) {
  if (modelCache[key]) return modelCache[key];
  const t = await loadTransformers();
  const id = BG_MODELS[key].id;
  const progress_callback = p => {
    if (p.status === 'progress' && p.total) onProgress?.(`下載模型 ${p.file} ${(p.loaded / 1048576).toFixed(1)}/${(p.total / 1048576).toFixed(1)} MB`);
  };
  // MODNet 在 WebGPU 上曾有輸出破損報告，固定用 WASM 求正確；
  // RMBG 量化版同樣走 WASM，避免 fp32 記憶體爆掉。
  const model = await t.AutoModel.from_pretrained(id, { dtype: key === 'rmbg' ? 'q8' : 'fp32', device: 'wasm', progress_callback });
  const processor = await t.AutoProcessor.from_pretrained(id, { progress_callback });
  modelCache[key] = { t, model, processor };
  return modelCache[key];
}

/** 回傳去背後（透明背景）的 canvas */
export async function removeBackground(file, modelKey = 'modnet', onProgress) {
  const { t, model, processor } = await getBgModel(modelKey, onProgress);
  onProgress?.('推論中…');
  const url = URL.createObjectURL(file);
  try {
    const image = await t.RawImage.fromURL(url);
    const { pixel_values } = await processor(image);
    const { output } = await model({ input: pixel_values });
    const mask = await t.RawImage.fromTensor(output[0].mul(255).to('uint8')).resize(image.width, image.height);
    const canvas = canvasOf(image.width, image.height);
    const ctx = canvas.getContext('2d');
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < mask.data.length; i++) data.data[i * 4 + 3] = mask.data[i];
    ctx.putImageData(data, 0, 0);
    return canvas;
  } finally { URL.revokeObjectURL(url); }
}

let upscaler = null;
/** Swin2SR lightweight x2（Apache-2.0，fp32 約 7.7MB），回傳放大 2 倍 canvas */
export async function upscale2x(file, onProgress) {
  const t = await loadTransformers();
  if (!upscaler) {
    onProgress?.('下載放大模型 Xenova/swin2SR-lightweight-x2-64…');
    upscaler = await t.pipeline('image-to-image', 'Xenova/swin2SR-lightweight-x2-64', {
      dtype: 'fp32', device: 'wasm',
      progress_callback: p => {
        if (p.status === 'progress' && p.total) onProgress?.(`下載模型 ${p.file} ${(p.loaded / 1048576).toFixed(1)}/${(p.total / 1048576).toFixed(1)} MB`);
      },
    });
  }
  onProgress?.('推論中（大圖會比較久）…');
  const url = URL.createObjectURL(file);
  try {
    const out = await upscaler(url);
    const canvas = canvasOf(out.width, out.height);
    const ctx = canvas.getContext('2d');
    const rgba = out.channels === 4 ? out.data : (() => {
      const d = new Uint8ClampedArray(out.width * out.height * 4);
      for (let i = 0; i < out.width * out.height; i++) {
        d[i * 4] = out.data[i * out.channels]; d[i * 4 + 1] = out.data[i * out.channels + 1];
        d[i * 4 + 2] = out.data[i * out.channels + 2]; d[i * 4 + 3] = 255;
      }
      return d;
    })();
    ctx.putImageData(new ImageData(new Uint8ClampedArray(rgba), out.width, out.height), 0, 0);
    return canvas;
  } finally { URL.revokeObjectURL(url); }
}
