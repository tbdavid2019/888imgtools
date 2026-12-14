# 888 圖片工具箱（888imgtools）

免費線上圖片工具箱，全部在瀏覽器本地處理、圖片不上傳、免註冊。
支援 JPG / PNG / WebP / AVIF（依瀏覽器解碼能力）。

## 功能與狀態

| 工具 | 狀態 | 說明 |
|---|---|---|
| AI 去背 | ✅ 可用 | MODNet / RMBG-1.4，瀏覽器本地推論 |
| 證件照換底 | ✅ 可用 | 去背 + 純色背景 + 1吋/2吋/身分證尺寸裁切（300dpi） |
| AI 高清放大 2× | ✅ 可用 | Swin2SR lightweight x2，本地推論 |
| 批量壓縮 / 改尺寸 / 轉格式 | ✅ 可用 | JPEG/PNG/WebP/AVIF，可打包 ZIP |
| 加浮水印 | ✅ 可用 | 位置/透明度/平鋪 |
| 拼圖 | ✅ 可用 | 格狀拼圖，cover 裁切 |
| 九宮格切圖 | ✅ 可用 | 3×3 切圖，可打包 ZIP |
| 長圖拼接 | ✅ 可用 | 直向/橫向 |
| 圖片標註 / 打碼 | ✅ 可用 | 馬賽克框選、畫筆、紅框、復原 |
| EXIF 隱私清除 | ✅ 可用 | 重新編碼移除 EXIF/GPS |
| 社群封面排版 | ✅ 可用 | 1080×1440（3:4）標題封面 |
| GIF 動圖製作 | ✅ 可用 | 圖片序列合成（gifenc） |
| 影片轉 GIF | ✅ 可用 | 擷取影格合成，建議 10 秒內 |
| QR 碼生成 | ✅ 可用 | 自訂尺寸與顏色 |

## AI 模型（Hugging Face，瀏覽器本地推論）

透過 [Transformers.js](https://github.com/huggingface/transformers.js)（Apache-2.0）
在瀏覽器以 ONNX Runtime WASM 執行。模型權重首次使用時從 Hugging Face 下載並快取，
圖片本身不上傳。Transformers.js 本體由 CDN 載入（其 wasm 約 26MB，
打包進站台會超過 Cloudflare Pages 25MiB 單檔上限）。

| 用途 | 模型 | 大小 | 授權 |
|---|---|---|---|
| 去背（預設，人像） | [Xenova/modnet](https://huggingface.co/Xenova/modnet)（MODNet） | fp32 約 24.7MB | Apache-2.0 |
| 去背（通用主體） | [briaai/RMBG-1.4](https://huggingface.co/briaai/RMBG-1.4) | 量化版約 42.3MB | BRIA 非商業授權（商用需另取得授權） |
| AI 放大 2× | [Xenova/swin2SR-lightweight-x2-64](https://huggingface.co/Xenova/swin2SR-lightweight-x2-64)（Swin2SR） | fp32 約 7.7MB | Apache-2.0 |

備註：MODNet 在 WebGPU 上曾有輸出破損的報告，本站固定使用 WASM 後端求正確性。

## 本地開發

```bash
npm install
npm run dev     # 開發伺服器
npm run build   # 輸出到 dist/
npm run preview # 預覽 build 結果
```

## 部署（Cloudflare Pages）

純靜態站，build 指令 `npm run build`，輸出目錄 `dist`。
不需要任何後端或環境變數。

## 授權

本站程式碼 MIT。AI 模型授權見上表（尤其 RMBG-1.4 為非商業授權）。
