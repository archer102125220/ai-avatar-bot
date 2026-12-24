/**
 * @file Vercel Serverless Function 入口 (`/api/tts`)
 *
 * 【設計說明】：
 * 1. 本地開發 (`yarn dev`) 時由 `vite.config.ts` 掛載的 `shared/vite-api-plugin.ts` 優先載入本檔案攔截 `/api/tts`。
 * 2. 線上部署至 Vercel (`ai-avatar-bot-sdk-demo`) 時，Vercel 會自動將本檔案編譯為 Node.js Serverless Function，
 *    透過 `createTtsHandler()` 複用 `package/shared/api/tts.ts` 的微軟 Edge 神經語音合成、同網域來源檢查與簡易限流邏輯。
 * 3. `package/shared/api/tts.ts` 通用範本預設不主動跨區替換聲線（`voiceFallbackMap: {}`）；
 *    本 DEMO 入口顯式啟用 `{ 'zh-TW-YunJheNeural': 'zh-CN-YunxiNeural' }` 降級對應以因應 2026-12-23
 *    微軟 Edge TTS 上游對 `zh-TW-YunJheNeural` 斷線異常，亦可透過 Vercel 環境變數 `TTS_VOICE_FALLBACK_MAP` 隨時覆寫或停用。
 * 4. 因 `typescript/package.json` 已透過 `"files": ["dist", "avatar-skin"]` 限定發布白名單，
 *    本目錄僅供線上 Demo 部署使用，不會被打包進 `@ai-avatar-bot/sdk` NPM 套件中。
 */

import { createTtsHandler } from '../../shared/api/tts.js';

export default createTtsHandler({
  voiceFallbackMap: {
    'zh-TW-YunJheNeural': 'zh-CN-YunxiNeural'
  }
});
