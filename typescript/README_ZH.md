# AI Avatar Bot (`@ai-avatar-bot/sdk`)

[![npm version](https://img.shields.io/npm/v/@ai-avatar-bot/sdk/beta.svg?label=npm%20%40beta)](https://www.npmjs.com/package/@ai-avatar-bot/sdk)
[![Live Beta Demo](https://img.shields.io/badge/demo-Vercel%20Beta-000000?logo=vercel)](https://ai-avatar-bot-sdk-demo-beta.vercel.app)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+%20%7C%206.0-blue.svg)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

繁體中文 | [English](./README.md) | [🎮 線上 Beta 試玩站](https://ai-avatar-bot-sdk-demo-beta.vercel.app) | [📦 NPM 套件頁](https://www.npmjs.com/package/@ai-avatar-bot/sdk)

> [!IMPORTANT]
> **🚧 公開預覽版公告 (`Public Beta - v1.0.0-beta.x`)**：`@ai-avatar-bot/sdk` 現已於 npm 發布**公開 Beta 測試版**，並提供[線上互動試玩站](https://ai-avatar-bot-sdk-demo-beta.vercel.app)。雙外觀渲染（Live2D/VRM）、語音互動（STT/TTS）、長對話記憶壓縮與工具調用管線均已完成完整自動化驗證（Vitest 單元／跨引擎整合測試與 Playwright E2E 冒煙測試）並建立完整[API 命名與設計規範](./docs/API_NAMING_CONVENTIONS.md)，同時持續推進**大腦引擎領域中立化解耦重構**（詳見 [規格書與藍圖](./docs/TODO-1-DOMAIN-NEUTRAL-BRAIN-DECOUPLING.md)），旨在 `v1.0.0` 正式版前完成認知推論回呼與語音/外觀名詞的純淨解耦。Beta 預覽期間請指定 `@beta` 標籤安裝：`npm install @ai-avatar-bot/sdk@beta`。

> 輕量、嚴格型別約束、模組化且零框架依賴的網頁端 AI 虛擬數位人（2D Live2D / 3D VRM）互動 SDK。

`@ai-avatar-bot/sdk` 是 AI Avatar Bot 生態系中的 **100% 原生 TypeScript 嚴格實作版**。專為現代高可靠度企業級網頁應用設計，具備完整的編譯期型別安全（Compile-time Type Safety）、豐富的泛型介面約束（Generics）、極致流暢的 IDE 自動補全體驗，以及完整輸出的型別定義檔（`.d.ts`）。輕鬆在各前端專案中嵌入具備**語音互動（STT/TTS）**、**AI 大腦推論（雲端 AI / 端側 WebGPU WebLLM）**、**長對話記憶與上下文壓縮**、**外部工具調用（Function Calling）**以及**生動表情動作**的 2D/3D 虛擬數位人。

---

## 📑 目錄

- [🌟 核心特色與 TypeScript 優勢](#-核心特色與-typescript-優勢)
- [🏗️ 架構設計](#️-架構設計)
- [📦 安裝方式與依賴配置](#-安裝方式與依賴配置)
  - [透過套件管理器安裝](#透過套件管理器安裝)
  - [透過 CDN 引入 (ESM / 傳統 `<script>` 標籤)](#透過-cdn-引入-esm--傳統-script-標籤)
  - [模組化子路徑按需引入 (Subpath Imports)](#模組化子路徑按需引入-subpath-imports)
  - [Peer Dependencies 依賴配置與輕量化最佳實踐](#peer-dependencies-依賴配置與輕量化最佳實踐)
- [🚀 快速開始 (TypeScript 範例)](#-快速開始-typescript-範例)
- [🗂️ 靜態模型資產與 CLI 一鍵同步 (Asset Sync CLI)](#️-靜態模型資產與-cli-一鍵同步-asset-sync-cli)
- [🔌 前端與全端框架外掛整合 (Framework Plugins)](#-前端與全端框架外掛整合-framework-plugins)
  - [1. Vite 專案配置 (Vue 3, Svelte, Vite React)](#1-vite-專案配置-vue-3-svelte-vite-react)
  - [2. Next.js 專案配置 (App Router / Pages Router)](#2-nextjs-專案配置-app-router--pages-router)
  - [3. Nuxt 3 專案配置 (Nuxt Module)](#3-nuxt-3-專案配置-nuxt-module)
  - [4. Webpack 專案配置 (Create React App, Vue CLI, Webpack 5)](#4-webpack-專案配置-create-react-app-vue-cli-webpack-5)
  - [5. AnalogJS 專案配置 (Angular Meta-Framework)](#5-analogjs-專案配置-angular-meta-framework)
  - [6. Node.js 路徑輔助工具](#6-nodejs-路徑輔助工具)
- [⚙️ 詳細設定選項 (AvatarBotOptions)](#️-詳細設定選項-avatarbotoptions)
- [🧠 進階功能指南](#-進階功能指南)
  - [1. 大腦引擎與三層降級推論 (型別化工廠)](#1-大腦引擎與三層降級推論-型別化工廠)
  - [2. 自動接續回答機制 (Auto-Continue Response)](#2-自動接續回答機制-auto-continue-response)
  - [3. [實驗性 Experimental] AI 模型推論過程 (Reasoning / Thinking) 與 WebLLM OOM 降級](#3-實驗性-experimental-ai-模型推論過程-reasoning--thinking-與-webllm-oom-降級架構)
  - [4. 記憶管理、資料結構與自訂儲存轉接器](#4-記憶管理資料結構與自訂儲存轉接器)
  - [5. 聲明式模式、Persona 編譯器與提示詞安全圍欄](#5-聲明式模式persona-編譯器與提示詞安全圍欄)
  - [6. Function Calling 與自訂工具 (Tools Engine)](#6-function-calling-與自訂工具-tools-engine)
  - [7. 2D (Live2D) 與 3D (VRM) 雙外觀引擎](#7-2d-live2d-與-3d-vrm-雙外觀引擎)
  - [8. 語音辨識與神經語音 (Speech Engine)](#8-語音辨識與神經語音-speech-engine)
  - [9. 無頭模式 (Headless Mode) 與自訂 UI](#9-無頭模式-headless-mode-與自訂-ui)
- [📐 導出 TypeScript 型別速查表](#-導出-typescript-型別速查表)
- [📚 實例 API 與方法 (AiAvatarWidget)](#-實例-api-與方法-aiavatarwidget)
- [🌐 多語系支援 (i18n)](#-多語系支援-i18n)
- [📦 第三方資產與授權](#-第三方資產與授權請務必詳閱)
- [🧪 測試體系與品質保證 (Testing)](#-測試體系與品質保證-testing)
- [⚠️ 風險與限制揭露](#️-風險與限制揭露)
- [🔐 隱私與資料流向](#-隱私與資料流向)
- [❓ 常見問題 (FAQ)](#-常見問題-faq)
- [🤝 鳴謝與原作者 (Credits)](#-鳴謝與原作者-credits)
- [📝 授權條款 (License)](#-授權條款-license)

---

## 🌟 核心特色與 TypeScript 優勢

* 🔷 **100% 純原生 TypeScript 與零 `any` 規範**：
  * 基於現代 TypeScript（ES2022+ / Bundler 模組解析）從頭構建。
  * 完整導出高精準度 `.d.ts` 定義檔與 JSDoc 詳細註釋，在 VS Code、WebStorm、Cursor 中提供最直接的型別提示與介面說明。
* 🧠 **多層次 AI 大腦 (Brain Engine)**：
  * 支援雲端 AI 提供者（Ollama、vLLM、OpenAI 相容 API），具備專屬強型別工廠勾子（`AiProviderFetchOptionsFactory`, `AiProviderFetchPayloadFactory`）。
  * 支援瀏覽器端端側推論（基於 WebGPU 的 WebLLM，完全離線、保護隱私）。
  * 內建智慧三層自動降級機制（AI Provider ➔ WebLLM ➔ 關鍵字檢索後備）。
* 🗣️ **全雙工/連續對話語音系統 (Speech Engine)**：
  * 整合語音辨識 (STT) 與微軟神經網路語音合成 (TTS)，具備完整的生命週期型別。
  * 支援即時語音打斷 (Barge-in)、陪伴模式連續對話、音訊串流佇列與自動對嘴 (Lip Sync)。
* 🎭 **2D / 3D 雙渲染外觀 (Skin Engine)**：
  * 支援 Live2D (Pixi.js) 與 VRM 3D 模型 (Three.js)，提供清晰的空間幾何與變形介面（`Vector3Coord`, `Point2D`, `Vector3Scale`）。
  * 內建 8+ 種情緒反應與肢體手勢（喜悅、驚訝、思考、悲傷、揮手、鞠躬、放鬆等），支援運行時 VRM 拖曳換裝。
* 🛠️ **強型別工具管理器 (Tools Engine)**：
  * 嚴格的 `ToolDefinition` 介面規範與 JSON Schema 參數驗證。
  * 支援 3 種路由模式（`'client'`, `'ai'`, `'hybrid'`），並具備 Human-in-the-loop 人工授權確認機制。
* 💾 **智慧上下文壓縮與對話記憶 (Memory & Compression)**：
  * 滑動窗口 (Sliding Window) 與滾動摘要 (Rolling Summary) 策略，搭配端側/雲端階層式雙軌預算。
  * 強型別 `MemoryData` 結構與可擴充的 `MemoryAdapter` 介面，方便對接 IndexedDB 或後端資料庫。
* 🖥️ **零框架依賴與無頭架構 (Headless Ready)**：
  * 架構解耦，支援 100% Headless 模式，能無縫整合至 React 18/19、Vue 3、Svelte 5 或 Angular 專案中。

---

## 🏗️ 架構設計

```text
┌──────────────────────────────────────────────────────────────┐
│                    AiAvatarWidget (TS)                       │
├──────────────┬──────────────┬──────────────┬─────────────────┤
│ 🧠 Brain     │ 🗣️ Speech    │ 🎭 Skin      │ 🛠️ Tools        │
│  - AI Provider│  - Web STT   │  - Live2D 2D │  - Rule Route   │
│  - WebLLM     │  - Neural TTS│  - VRM 3D    │  - AI Function  │
│  - Memory/RAG │  - Lip Sync  │  - Emotions  │  - Confirmation │
├──────────────┴──────────────┴──────────────┴─────────────────┤
│ 🖥️ UI Engine (Dock, Chat Bubbles, History Panel, Mic Control) │
│ 🌐 i18n Engine (zh-TW, en-US, ja-JP, ko-KR...)               │
│ 📦 BaseStore<T> (強型別響應式狀態管理)                        │
└──────────────────────────────────────────────────────────────┘
```

---

## 📦 安裝方式與依賴配置

### 透過套件管理器安裝

```bash
# 公開預覽通道 (Public Beta - 目前預覽階段推薦)
yarn add @ai-avatar-bot/sdk@beta
npm install @ai-avatar-bot/sdk@beta
pnpm add @ai-avatar-bot/sdk@beta

# 官方穩定通道 (v1.0.0 畢業轉正後)
yarn add @ai-avatar-bot/sdk
npm install @ai-avatar-bot/sdk
pnpm add @ai-avatar-bot/sdk
```

### 透過 CDN 引入 (ESM / 傳統 `<script>` 標籤)

本套件提供雙打包架構，不僅完整支援現代前端打包工具，也兼具 CDN 開箱即用：

#### 1. ES Module CDN (`+esm`)
```html
<!-- 引入樣式（Beta 預覽期間請指定 @beta；v1.0.0 畢業轉正後可改鎖定具體版本號如 @1.0.0） -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@ai-avatar-bot/sdk@beta/dist/ai-avatar-bot.css" />

<!-- 透過現代瀏覽器原生 import 使用 -->
<script type="module">
  import { initAvatarBot } from 'https://cdn.jsdelivr.net/npm/@ai-avatar-bot/sdk@beta/+esm';
  // 或使用 unpkg: https://unpkg.com/@ai-avatar-bot/sdk@beta?module
</script>
```

#### 2. 傳統 `<script>` 標籤 (IIFE，掛載於 `window.AiAvatarBot`)
```html
<!-- 引入樣式 -->
<link rel="stylesheet" href="https://unpkg.com/@ai-avatar-bot/sdk@beta/dist/ai-avatar-bot.css" />

<!-- 引入獨立 IIFE Bundle -->
<script src="https://unpkg.com/@ai-avatar-bot/sdk@beta/dist/ai-avatar-bot.iife.js"></script>
<script>
  // 所有導出方法皆自動掛載於全域物件 window.AiAvatarBot
  const { initAvatarBot, GENDER_MAP, AVATAR_MODE_MAP } = window.AiAvatarBot;
</script>
```

---

### 模組化子路徑按需引入 (Subpath Imports)

`@ai-avatar-bot/sdk` 支援現代 `package.json` 的 `exports` 子路徑映射，允許您只載入所需模組並享有獨立的 TypeScript 宣告檔：

```typescript
// 1. 全量整合入口 (包含預設 UI 與所有控制器，支援 alias: createAvatarBot)
import { initAvatarBot, createAvatarBot } from '@ai-avatar-bot/sdk';
import '@ai-avatar-bot/sdk/style.css';

// 2. 僅引入大腦與記憶子系統 (支援自訂 LLM、記憶管理與雙軌推論串流解析器)
import { 
  initBrainEngine, 
  initMemory, 
  initWebLLM, 
  initAiProvider, 
  createStreamParser, 
  type BrainEngine, 
  type MemoryAdapter, 
  type MemoryData,
  type StreamParserInstance 
} from '@ai-avatar-bot/sdk/brain';

// 3. 僅引入語音引擎 (STT 語音辨識 / Neural TTS / 即時對嘴)
import { 
  initSpeechEngine, 
  initDefaultSTTEngine, 
  initDefaultTTSEngine, 
  drainSentences,
  type SpeechEngine, 
  type STTEngine, 
  type TTSEngine 
} from '@ai-avatar-bot/sdk/speech';

// 4. 僅引入 2D/3D 外觀渲染引擎 (Live2D / VRM)
import { 
  initSkinEngine, 
  type SkinEngine, 
  type Skin2DConfig, 
  type Skin3DConfig 
} from '@ai-avatar-bot/sdk/skin';

// 5. 僅引入工具管理器 (Function Calling & Router)
import { 
  initToolsEngine, 
  type ToolsEngine, 
  type ToolDefinition 
} from '@ai-avatar-bot/sdk/tools';

// 6. 僅引入多語系模組 (支援深層字典合併、自訂語系標籤與領域事件監聽)
import { 
  initI18nEngine, 
  validateI18nEngine,
  LOCALE_MAP,
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  LOCALE_LABELS,
  DEFAULT_I18N_MESSAGES,
  type I18nEngine,
  type I18nEngineOptions,
  type LocaleChangeListener,
  type SupportedLocale 
} from '@ai-avatar-bot/sdk/i18n';

// 7. 僅引入 UI 介面與響應式狀態模組
import { 
  initUi, 
  createUiStore, 
  type UiDom, 
  type UiEngineState 
} from '@ai-avatar-bot/sdk/ui';

// 8. 僅引入常數與對應表 (亦二次導出常數衍生共用型別與 LOCALE_MAP、DEFAULT_LOCALE、DEFAULT_I18N_MESSAGES 等 i18n 常數)
import { 
  GENDER_MAP, 
  AVATAR_MODE_MAP, 
  REASONING_MODE_MAP, 
  EMOTION_TARGET_MAP, 
  STATE_MAP,
  DEFAULT_2D_MODEL_URL,
  DEFAULT_LIVE2D_URL,
  DEFAULT_3D_MODEL_URL,
  DEFAULT_VRM_URL,
  LLM_FINISH_REASON_MAP,
  FINISH_REASON_MAP,
  BRAIN_ENGINE_TYPE_MAP,
  BRAIN_FALLBACK_TYPE_MAP,
  LOCALE_MAP,
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  LOCALE_LABELS,
  DEFAULT_I18N_MESSAGES
} from '@ai-avatar-bot/sdk/constants';

// 9. 僅引入型別定義 (全套件共用型別單一真實來源 SSOT)
import type { 
  AvatarBotOptions, 
  AiAvatarWidget, 
  ReasoningOptions, 
  ToolDefinition,
  AvatarState,
  AvatarMode,
  EngineMode,
  FitMode,
  CompressionStrategy,
  MemoryClearTarget,
  LlmFinishReason,
  BrainEngineType
} from '@ai-avatar-bot/sdk/types';
```

#### 💡 共用型別單一真實來源（SSOT）與跨領域常數別名設計說明

1. **共用型別 SSOT 與二次導出架構**：
   - 所有跨引擎共用型別與常數衍生聯合型別（如 `AvatarState`、`EngineMode`、`FitMode`、`CompressionStrategy`、`MemoryClearTarget`、`LlmFinishReason`、`BrainEngineType` 等）均集中定義於 `@ai-avatar-bot/sdk/types`（`core/types.ts`）作為**唯一真實來源（SSOT）**。
   - `@ai-avatar-bot/sdk/constants`（`core/constants.ts`）於檔案頂部自 `./types` **集中二次導出（Re-export）** 常數衍生型別，讓從 `/constants` 引入常數映射表的開發者可順手於同一路徑取得對應型別，同時保證與 `/types` 型別 100% 一致（均保留 `| (string & {})` 自動完成擴充提示）且零匯出衝突。

2. **常數領域友善別名對照表（靜態常數層保留 vs 執行期實例單一純淨原則）**：
   為兼顧 **「AI / LLM 領域」、「2D Live2D / 3D VRM 虛擬人像領域」與「跨領域全端整合」** 開發者的命名直覺，`@ai-avatar-bot/sdk/constants` 靜態常數層刻意保留了 **4 組完全等價的領域友善別名**；同時遵循近代套件實例純淨原則，**執行期控制器實例（`AiAvatarWidget`、`BrainEngine`）上僅掛載唯一主名稱，不重複掛載別名 Getter**：

| 靜態常數主名稱 (Canonical Name) | 領域友善靜態別名 (Domain Alias) | 適用開發者領域與保留設計原因 | 執行期實例 (`widget` / `brainEngine`) |
| :--- | :--- | :--- | :--- |
| `DEFAULT_2D_MODEL_URL` | `DEFAULT_LIVE2D_URL` | **2D Live2D 領域對稱**：與 `getDefault2DModelUrl()` 家族一致，別名則 1:1 對齊頂層設定參數 `live2dUrl`。 | 僅靜態常數導出 |
| `DEFAULT_3D_MODEL_URL` | `DEFAULT_VRM_URL` | **3D VRM 領域對稱**：與 `getDefault3DModelUrl()` 家族一致，別名則 1:1 對齊頂層設定參數 `vrmUrl`。 | 僅靜態常數導出 |
| `LLM_FINISH_REASON_MAP` | `FINISH_REASON_MAP` | **AI / LLM 領域標準**：主名於多引擎頂層標明 `LLM_` 命名空間；別名對齊 OpenAI / WebLLM 標準 `finish_reason` 與 `result.finishReason`。 | 實例僅保留 `LLM_FINISH_REASON_MAP` |
| `BRAIN_ENGINE_TYPE_MAP` | `BRAIN_FALLBACK_TYPE_MAP` | **大腦路由與降級情境**：主名對齊 `buildLLMMessages(q, engineType)`；別名貼合 `onBrainFallback(from, to)` 降級攔截語意。 | 實例僅保留 `BRAIN_ENGINE_TYPE_MAP` |

---

### Peer Dependencies 依賴配置與輕量化最佳實踐

為了防止外部專案（例如已有自帶 Three.js 或自定義 WebGPU 渲染管線的專案）發生 **Three.js 多重實例衝突 (Multiple instances of Three.js)**，並透過子路徑按需拆包維持極致輕量化的核心發布體積，大型渲染引擎與模型庫均已宣告為**可選的 `peerDependencies`**。

請依照專案實際需求安裝對應渲染引擎：

```bash
# 🎯 情境 A：若需要 3D (VRM) 渲染
yarn add three @pixiv/three-vrm @pixiv/three-vrm-animation

# 🎯 情境 B：若需要 2D (Live2D) 渲染
yarn add pixi.js pixi-live2d-display

# 🎯 情境 C：若需要瀏覽器端端側推論 (WebLLM)
yarn add @mlc-ai/web-llm

# 🎯 情境 D：全功能齊備
yarn add three @pixiv/three-vrm @pixiv/three-vrm-animation pixi.js pixi-live2d-display @mlc-ai/web-llm
```

> [!TIP]
> 如果您的應用場景僅使用「純雲端 AI 提供者（如 Ollama / OpenAI API）」與「純 2D Live2D」，您完全不需要安裝 `three` 或 `@mlc-ai/web-llm`，打包產物將維持最輕量狀態！

---

## 🚀 快速開始 (TypeScript 範例)

### 1. 建立 HTML 掛載容器

```html
<!DOCTYPE html>
<html lang="zh-TW">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AI Avatar Bot TS Demo</title>
    <style>
      #avatar-container {
        width: 100vw;
        height: 100vh;
        overflow: hidden;
        position: relative;
      }
    </style>
  </head>
  <body>
    <div id="avatar-container"></div>
    <script type="module" src="./src/main.ts"></script>
  </body>
</html>
```

### 2. 在 TypeScript 中初始化 Avatar Bot

```typescript
import { 
  initAvatarBot, 
  type AvatarBotOptions, 
  type AiAvatarWidget,
  type KnowledgeEntry 
} from '@ai-avatar-bot/sdk';
import '@ai-avatar-bot/sdk/style.css';

// 1. 定義型別化的檢索知識庫
const knowledgeBase: KnowledgeEntry[] = [
  {
    q: '你們的服務時間是什麼時候？',
    kw: '營業時間 服務時間 上班時間',
    a: '我們的在線服務時間為週一至週五 09:00 至 18:00。'
  }
];

// 2. 嚴格型別約束的配置選項
const options: AvatarBotOptions = {
  container: document.getElementById('avatar-container'),
  
  // 角色模式與語音配置
  avatarMode: 'assistant',
  gender: 'female',
  locale: 'zh-TW',
  
  // 大腦引擎配置（以瀏覽器端 WebLLM 模型為例）
  webLlmModel: 'Hermes-3-Llama-3.1-8B-q4f32_1-MLC',
  welcomeText: '你好！我是以 TypeScript 重構的專屬 AI 虛擬助理。',
  assistantKnowledge: knowledgeBase,
  
  // 上下文壓縮與記憶預算
  enableMemory: true,
  compression: {
    strategy: 'sliding-window',
    maxTurns: 6,
    maxTotalChars: 4000
  },

  // 生命週期回呼函式
  onReady: (widget: AiAvatarWidget) => {
    console.log('AI Avatar Bot 初始化完成！', widget);
  },
  onSpeakStart: (text: string) => {
    console.log('虛擬人初次開口說話：', text);
  },
  onSpeaking: (text: string) => {
    console.log('虛擬人正在朗讀句段：', text);
  },
  onError: (error: Error) => {
    console.error('發生運行時錯誤：', error);
  }
};

// 3. 初始化掛載並取得 Controller 實例
const widget: AiAvatarWidget = await initAvatarBot(options);
```

---

## 🗂️ 靜態模型資產與 CLI 一鍵同步 (Asset Sync CLI)

本套件隨附完整的 2D (Live2D) 與 3D (VRM) 實體靜態模型資產（位於套件內 `avatar-skin/` 目錄下）。

為了讓前端專案能直接以本機 HTTP 伺服器讀取模型資產，無需手動尋找套件目錄或繁瑣拷貝，本套件內建 **全自動 CLI 同步工具**：

```bash
# 🎯 已於專案本地安裝 @ai-avatar-bot/sdk 後：自動偵測框架結構（Next.js / Nuxt / Angular / Vite）並同步至 public/
npx ai-avatar-bot sync

# 🎯 若使用 Yarn
yarn ai-avatar-bot sync

# 🎯 尚未本地安裝時一次性直接執行（透過 --package 指定 Scoped 套件名）
npx --package=@ai-avatar-bot/sdk@beta ai-avatar-bot sync

# 🎯 僅模擬執行，不實際寫入（檢驗即將複製的檔案清單）
npx ai-avatar-bot sync --dry-run

# 🎯 手動指定輸出目錄（例如自訂 assets 資料夾）
npx ai-avatar-bot sync --out src/assets/avatar-skin

# 🎯 若目標檔案已存在則略過不覆蓋
npx ai-avatar-bot sync --no-overwrite
```

### 框架自動偵測規則：
* **Angular 專案** (`angular.json`) ➔ 自動同步至 `src/assets/avatar-skin`
* **Next.js 專案** (`next.config.*`) ➔ 自動同步至 `public/avatar-skin`
* **Nuxt 專案** (`nuxt.config.*`) ➔ 自動同步至 `public/avatar-skin`
* **一般前端專案** (含有 `public/` 目錄) ➔ 自動同步至 `public/avatar-skin`

---

## 🔌 前端與全端框架外掛整合 (Framework Plugins)

除了手動執行 CLI 同步外，本套件提供一系列具備原生 TypeScript 強型別支援的各框架整合外掛。在本地開發時實現**零拷貝直接串流 (Zero-Copy Proxy)**，在生產構建時**自動拷貝資產**：

### 1. Vite 專案配置 (Vue 3, Svelte, Vite React)

```typescript
// vite.config.ts
import { defineConfig } from 'vite';
import { avatarBotVitePlugin } from '@ai-avatar-bot/sdk/vite';

export default defineConfig({
  plugins: [
    avatarBotVitePlugin() // 開發期自動攔截 /avatar-skin/*，構建時自動複製至 dist/avatar-skin
  ]
});
```

### 2. Next.js 專案配置 (App Router / Pages Router)

```typescript
// next.config.mjs 或 next.config.ts
import { withAvatarBot } from '@ai-avatar-bot/sdk/next';

const nextConfig = {
  // 原有的 Next.js 設定
};

export default withAvatarBot(nextConfig);
```
> [!NOTE]
> `withAvatarBot` 同時相容於 **Turbopack** (`next dev --turbo`) 與傳統 **Webpack** 構建模式，啟動時會自動確保模型資產同步至 `public/avatar-skin`。

### 3. Nuxt 3 專案配置 (Nuxt Module)

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  modules: [
    '@ai-avatar-bot/sdk/nuxt' // 基於 Nitro 引擎，開發期 0 拷貝串流，生產構建自動複製
  ]
});
```

### 4. Webpack 專案配置 (Create React App, Vue CLI, Webpack 5)

```typescript
// webpack.config.js
import { AvatarBotWebpackPlugin } from '@ai-avatar-bot/sdk/webpack';

export default {
  plugins: [
    new AvatarBotWebpackPlugin() // 自動配置 DevServer 中間件與構建資產複製
  ]
};
```

### 5. AnalogJS 專案配置 (Angular Meta-Framework)

```typescript
// vite.config.ts (AnalogJS)
import { defineConfig } from 'vite';
import analog from '@analogjs/platform';
import { avatarBotAnalogPlugin, getAnalogNitroConfig } from '@ai-avatar-bot/sdk/analog';

export default defineConfig(() => ({
  plugins: [
    analog({
      nitro: getAnalogNitroConfig()
    }),
    avatarBotAnalogPlugin()
  ]
}));
```

### 6. Node.js 路徑輔助工具

如果您的專案有自定義的部署腳本或 CI/CD 管線，可直接調用 Node.js 輔助函式：

```typescript
import { getAvatarSkinPath, copyAvatarSkin } from '@ai-avatar-bot/sdk/node';

// 取得本套件 avatar-skin 模型庫的實體絕對路徑
const skinPath: string = getAvatarSkinPath();
console.log('Avatar Skin 實體路徑：', skinPath);

// 程式化複製資產至指定路徑
copyAvatarSkin('dist/client/avatar-skin', { overwrite: true });
```

---

## ⚙️ 詳細設定選項 (AvatarBotOptions)

所有選項皆收錄於 `AvatarBotOptions` 介面中：

### 一般與 UI 介面設定

| 選項名稱 | 型別定義 | 預設值 | 說明 |
| :--- | :--- | :--- | :--- |
| `container` | `HTMLElement \| null` | `null` | **必填**。掛載虛擬人的 DOM 容器元素。 |
| `avatarMode` | `AvatarMode` (`'assistant' \| 'companion' \| string`) | `'assistant'` | 人設模式：`'assistant'`（助理）或 `'companion'`（陪伴）。 |
| `gender` | `Gender` (`'female' \| 'male' \| string`) | `'female'` | 全域預設角色性別（同時套用至大腦、語音與外觀引擎）。 |
| `brainGender` | `Gender \| null` | `null` | 大腦人設與提示詞獨立性別覆寫（優先於全域 `gender`；設為 `null` 則跟隨全域）。 |
| `speechGender` | `Gender \| null` | `null` | 語音合成音色推導獨立性別覆寫（優先於全域 `gender`；設為 `null` 則跟隨全域）。 |
| `skinGender` | `Gender \| null` | `null` | 外觀 2D/3D 預設模型與動作池獨立性別覆寫（優先於全域 `gender`；設為 `null` 則跟隨全域）。 |
| `locale` | `SupportedLocale` (`'zh-TW' \| 'en-US' \| 'ja-JP' \| 'ko-KR' \| string`) | `'zh-TW'` | UI 介面與語音合成語系（內建 `'zh-TW'`, `'en-US'`, `'ja-JP'`, `'ko-KR'`，亦支援自訂擴充語系）。 |
| `i18nMessages` | `Record<string, TranslationDictionary>` | `{}` | 自訂多語系覆蓋或新增文字字典（支援平面點記號鍵、字串陣列與巢狀物件深層合併）。 |
| `localeLabels` | `Record<string, Partial<LocaleLabelInfo>>` | `undefined` | 自訂各語系顯示標籤（`{ label, shortLabel }`），會與內建 `LOCALE_LABELS` 合併並轉發至 `i18nEngine`。 |
| `isMinimal` | `boolean` | `false` | 是否以極簡/縮小懸浮球模式啟動。 |
| `isIframe` | `boolean` | `false` | 是否運行於 Iframe 隔離環境。 |

### 大腦引擎與 AI Provider 設定

| 選項名稱 | 型別定義 | 預設值 | 說明 |
| :--- | :--- | :--- | :--- |
| `enableAiProvider` | `boolean` | `false` | 是否啟用遠端雲端 AI 服務提供者（Ollama / 自建 API）。 |
| `aiProviderBaseUrl` | `string` | `''` | 遠端 AI 伺服器 API 基礎端點。 |
| `aiProviderChatUrl` | `string` | `'/chat/completions'` | 自訂遠端 AI 伺服器對話補全端點路徑或完整網址。 |
| `aiProviderPingUrl` | `string` | `undefined` | 自訂遠端 AI 伺服器探活健康檢查端點。若未提供則依據 `baseUrl` 自動推導（Ollama 自動使用 `/api/tags`，OpenAI 相容端點自動使用 `/models`）。 |
| `aiProviderAutoPing` | `AiProviderPingStrategy` (`'eager' \| 'lazy' \| 'manual' \| false`) | `'eager'` | AI Provider 初始化探活策略：`'eager'`（背景非阻塞探活，首頁秒開不卡頓）、`'lazy'`（延遲至發送首個問題時探活）、`'manual'` 或 `false`（完全手動探活）。 |
| `aiProviderModel` | `string` | `'hermes3:latest'` | 遠端 AI 模型名稱識別碼（預設為具備完整工具調用與推論之旗艦模型）。 |
| `aiProviderHeaders` | `Record<string, string>` | `undefined` | 隨所有 AI Provider 請求發送之自訂 HTTP 標頭（例如 `Authorization`、`x-api-key`、代理或租戶辨識標頭等）。 |
| `aiProviderIsStream` | `boolean` | `false` | 是否啟用**遠端 AI Provider** 的 SSE 串流輸出模式（預設 `false` 以相容未開串流之企業代理或純 JSON 後端；與控制本地 WebLLM 的 `webLlmIsStream` 區隔）。 |
| `aiProviderMaxTokens` | `number` | `2048` | 遠端 AI 單次生成 Token 最大上限。 |
| `aiProviderTemperature` | `number \| false` | `0.4` (`DEFAULT_AI_PROVIDER_TEMPERATURE`) | 遠端 AI 採樣溫度（支援 `0`）；設為 `false` 時會從預設請求 payload 顯式省略 `temperature` 欄位（方便相容不收 `temperature` 之推理模型）。 |
| `aiProviderCreateFetchOptions` | `AiProviderFetchOptionsFactory \| RequestInit \| null` | `undefined` | 自訂 Fetch Header / RequestInit 選項工廠函式或設定物件。 |
| `aiProviderCreateFetchPayload` | `AiProviderFetchPayloadFactory \| Record<string, unknown> \| BodyInit \| null` | `undefined` | 自訂 JSON 請求負載生成工廠函式（支援同步／非同步）或設定物件。 |
| `aiProviderResponseFormat` | `string \| Record<string, unknown> \| null` | `undefined` | 遠端 AI 回應解析格式（`'sse'`, `'json'` 或自訂解析物件）。 |
| `aiProviderExtractToolCalls` | `AiProviderToolCallExtractor \| null` | `undefined` | 自串流 Chunk 中抽取 Tool Call 的型別化解析勾子。 |
| `webLlmModel` | `string` | `'Hermes-3-Llama-3.1-8B-q4f32_1-MLC'` | 瀏覽器端 WebLLM 主模型名稱（預設為旗艦 8B 模型）。 |
| `webLlmFallbackModel` | `string \| null \| false` | `'Qwen2.5-1.5B-Instruct-q4f16_1-MLC'` | WebGPU 記憶體不足（OOM）時的備選保底模型。設為 `null` 或 `false` 則關閉降級。 |
| `enableOomFallback` | `boolean` | `true` | 是否啟用 WebGPU 顯存不足時的自動降級機制。 |
| `reasoning` | `ReasoningOptions` | `{ mode: 'auto', showThinkingInBubble: true }` | ⚠️ **[實驗性 Experimental]** AI 模型推論思考過程設定（`mode`: `'auto' \| 'always' \| 'never'`, `showThinkingInBubble`: `boolean`, `promptDirective?`: `string \| ((locale: string) => string) \| false`）。推論輸出穩定度目前尚在驗證中。 |
| `webLlmMaxTokens` | `number` | `1024` | WebLLM 模型單次回應 Token 最大限制。 |
| `webLlmTemperature` | `number` | `0.6` (`DEFAULT_LLM_TEMPERATURE`) | 瀏覽器端 WebLLM 採樣溫度（支援 `0`）。 |
| `webLlmIsStream` | `boolean` | `true` | 是否啟用**瀏覽器內建 WebLLM** 串流輸出模式（預設 `true`，於端側生成時即時顯示逐字字幕並逐句播放語音；與控制遠端 AI 伺服器、預設 `false` 的 `aiProviderIsStream` 明確區隔）。 |
| `preloadWebLLM` | `boolean` | `false` | 是否在初始化時即刻預載 WebLLM 權重。 |
| `autoFallbackWebLLM` | `boolean` | `true` | 當遠端 AI 失敗時是否自動降級至本地 WebLLM。 |
| `enableAutoContinue` | `boolean` | `false` | 是否在回答被 Token 截斷時自動接續生成。 |
| `maxAutoContinuations` | `number` | `3` | 最大自動接續回合次數（防止無限迴圈）。 |
| `autoContinueMode` | `AutoContinueMode` (`'stream' \| 'buffered'`) | `'stream'` | 接續輸出模式（串流邊講邊播或緩衝全收）。 |
| `autoContinuePrompt` | `AutoContinuePromptResolver \| null` | `null` | 自訂接續提示詞字串、多語系字典（`Record<string, string>`）或動態解析函式。 |
| `knowledge` / `sharedKnowledge` | `KnowledgeEntry[] \| Record<string, unknown> \| string \| null` | `null` | 跨模式通用知識庫陣列（相容舊稱 `knowledge`，進階別名 `sharedKnowledge`）。 |
| `knowledgeUrl` / `sharedKnowledgeUrl` | `string \| null` | `null` | 跨模式通用知識庫遠端 JSON 下載網址。 |
| `assistantKnowledge` | `KnowledgeEntry[] \| Record<string, unknown> \| string \| null` | `null` | 助理模式專屬預載知識庫陣列。 |
| `assistantKnowledgeUrl` | `string \| null` | `null` | 助理模式遠端 JSON 知識庫下載網址。 |
| `companionKnowledge` | `KnowledgeEntry[] \| Record<string, unknown> \| string \| null` | `null` | 陪伴模式專屬預載知識庫陣列。 |
| `companionKnowledgeUrl` | `string \| null` | `null` | 陪伴模式遠端 JSON 知識庫下載網址。 |
| `knowledgeLimit` | `number` | `3` | RAG 候選條目注入上限（別名 `ragTopK`；設為 `0` 關閉檢索進行純自由聊天）。 |
| `knowledgeFilter` | `boolean \| ((entry: KnowledgeEntry, question: string) => boolean)` | `true` | 前端相似度過濾開關或自訂過濾函數；設為 `false` 啟用雲端大模型全權推論 bypass 模式。 |
| `onSummarizingChange` | `(isSummarizing: boolean) => void` | `undefined` | 記憶背景滾動摘要開始或結束時觸發之事件回呼。 |
| `modes` | `Record<string, CustomModeConfig>` | `{}` | 聲明式自訂模式註冊表，支援 `name`（顯示名稱與專屬標籤）、`voice`（模式專屬 TTS 音色，切回無專屬音色模式時自動還原）、`suggestedQuestions` / `suggestedTitle`（模式專屬推薦問題與標題）、`fallback`（模式專屬兜底回覆設定）、`persona`（`PersonaProfile` 聲明式人設）、`systemPrompt`、`promptTemplate` 與獨立之 `knowledge`/`knowledgeUrl`。 |

### 記憶管理與上下文壓縮

| 選項名稱 | 型別定義 | 預設值 | 說明 |
| :--- | :--- | :--- | :--- |
| `enableMemory` | `boolean` | `true` | 是否啟用跨對話輪次的記憶管理。 |
| `isolateModeHistory` | `boolean` | `false` | 是否開啟各模式記憶與滾動摘要獨立隔離（`CURRENT_MODE_MEMORY_VERSION = 1`）。首次切換存取模式時自動自全域歷史平滑繼承；切換模式時動態刷新 UI 歷史面板。 |
| `maxHistoryTurns` | `number` | `6` | 保留之歷史對話輪數上限（1 輪 = 1 使用者訊息 + 1 AI 回應）。 |
| `memoryKey` | `string` | `'avatar-widget-memory'` | 本地端儲存鍵名。 |
| `memoryAdapter` | `MemoryAdapter \| null` | `null` | 實作 `MemoryAdapter` 介面的自訂儲存轉接器實例。 |
| `compression` | `BrainCompressionOptions` | `{}` | 上下文壓縮策略配置（`strategy`, `maxTurns`, `maxTotalChars`, `webLlm`, `aiProvider`）。 |
| `systemContextTemplate` | `DynamicTextOrResolver` | `undefined` | 助理模式系統提示詞範本或動態解析器。 |
| `companionSystemContextTemplate` | `DynamicTextOrResolver` | `undefined` | 陪伴模式系統提示詞範本或動態解析器。 |
| `ragTemplate` | `DynamicTextOrResolver` | `undefined` | RAG 參考資料提示詞範本。 |
| `languageRule` | `DynamicTextOrResolver` | `undefined` | 附加至系統提示詞的自訂語系約束規則。 |
| `genderRule` | `DynamicTextOrResolver` | `undefined` | 附加至系統提示詞的自訂性別人設規則。 |
| `buildLLMMessages` | `BuildLLMMessagesCallback` | `undefined` | 自訂覆寫或後處理送往 LLM 之 `LLMMessage[]` 對話陣列勾子。 |
| `customContext` | `Record<string, unknown> \| null` | `undefined` | 附加注入至提示詞的自訂上下文物件。 |
| `customEngines` | `CustomEnginesConfig` | `{}` | 自訂子引擎依賴注入字典（`{ skin?, tools?, brain?, speech?, stt?, tts?, i18n?, ui? }`）；全 8 個插槽皆可取得 `widget`：`brain`/`speech`/`tools`/`skin`/`tts`/`stt` 接收 `(options, widget)`，`ui` 接收 `(container, stageEl, i18nEngine, widget)`，`i18n` 接收 `(options, context?: CustomI18nContext)`（透過 `context.getWidget()` 延遲取得）。**提示**：建議傳入工廠函式 `(options, widget) => engine` 以享有完整協調器事件橋接（`onReady`、`onStream*`、`onError`、`onAiProvider*` 等）；預建 `skin` 實例亦會於啟動收尾補寫歡迎詞並觸發 `onReady`，Headless `ui` 可透過 `updateBubble()` 接收語音氣泡，且凍結／唯讀物件於非生產環境會改以 `console.warn` 警告而不崩潰。 |

### 語音與外觀渲染

| 選項名稱 | 型別定義 | 預設值 | 說明 |
| :--- | :--- | :--- | :--- |
| `ttsEndpoint` | `string` | `'api/tts'` | 自建神經網路 TTS 後端 API 端點；顯式傳入 `''` 可停用預設 HTTP 請求，改走純瀏覽器 `speechSynthesis` 或 `ttsFetchAudio`。 |
| `neuralVoice` | `NeuralVoiceConfig` | 自動推導 | 神經語音模型 ID 字串、語系／性別 JSON 對應表（`{ 'zh-TW': { female, male }, 'en-US': '...' }` 或 `{ female, male }`）或解析函式 `(locale, gender) => string`。傳單一字串僅於初始化生效（後續 `setLocale`/`setGender` 退回 `localeVoice()`）；JSON 與函式會隨語系／性別切換持續生效，並可與 `modes[mode].voice` 共存。 |
| `ttsFetchAudio` | `TTSFetchAudioFn` | `undefined` | 自訂音訊抓取函式 `(text, { voice, locale, gender, endpoint, signal }) => Promise<ArrayBuffer \| null>`，可完全取代預設 GET `?voice=&text=` 請求並保留佇列、對嘴與瀏覽器退回（回傳 `null` 即安靜降級該句至瀏覽器語音）。 |
| `ttsPlaybackRate` | `number` | `1.0` | 初始 TTS 語音播放倍率（正有限數字；啟動時自動同步至 `uiDom.speedButtonEl`）。 |
| `isMuted` | `boolean` | `false` | 初始語音靜音狀態（啟動時自動同步至 `uiDom.muteButtonEl`）。 |
| `startMode` | `EngineMode` (`'2d' \| '3d'`) | `'2d'` | 初始外觀渲染引擎：`'2d'` (Live2D) 或 `'3d'` (VRM)。 |
| `fitMode` | `FitMode` (`'half' \| 'full'`) | `'full'` | 鏡頭構圖模式：`'half'` (半身) 或 `'full'` (全身)。 |
| `live2dUrl` | `SkinModelUrlConfig` | 內建預設 | 2D Live2D `.model3.json` 檔案 URL 字串（切換性別時自動保護且不重載）或 `{ female?, male? }` 性別對應 JSON 物件。 |
| `vrmUrl` | `SkinModelUrlConfig` | 內建預設 | 3D VRM `.vrm` 模型 URL 字串（切換性別時自動保護且不重載）或 `{ female?, male? }` 性別對應 JSON 物件。 |
| `skin2d` | `Skin2DConfig` | `{}` | 2D Live2D 配置物件（支援巢狀 `zoom`、`offsetX`、`offsetY`、`anchor`、`tapMotions`、`motionMap`、`expressionMap` 與 `half`/`full` 構圖覆寫）。 |
| `skin3d` | `Skin3DConfig` | `{}` | 3D VRM 配置物件（支援巢狀 `camera`、`modelTransform`、`pointerLook`、`tapGestures`、`idlePool`、`idleVariants`、`talkingPool`、`greetings`、`gestures`、`expressionMap` 與 `half`/`full` 構圖覆寫）。 |
| `enableModelDrop` | `boolean` | `false` | 是否允許拖曳 `.vrm` 檔案換裝（基於安全考量預設關閉）。 |
| `enableSkinModeToggle` | `boolean` | `true` | 當同時具備 2D 與 3D 模型時是否顯示 2D/3D 外觀模式切換按鈕。 |
| `gesture` | `SkinUnifiedGestureHandler` | `undefined` | 全域統一動作攔截器 `(engine, gestureName, context) => Promise<void> \| void`，可自訂動作邏輯或委派至 `context.gesture2D` / `context.gesture3D`。 |

### 建議問題與問候語設定

| 選項名稱 | 型別定義 | 預設值 | 說明 |
| :--- | :--- | :--- | :--- |
| `suggestedQuestions` | `LocalizableOrResolver<string[]>` | 內建預設 | 推薦問題清單（支援字串陣列、多語系字典或動態函式）。 |
| `companionSuggestedQuestions` | `LocalizableOrResolver<string[]>` | 內建預設 | 陪伴模式專屬推薦問題清單。 |
| `assistantSuggestedQuestions` | `LocalizableOrResolver<string[]>` | 內建預設 | 助理模式專屬推薦問題清單。 |
| `suggestedTitle` | `LocalizableOrResolver<string>` | 內建預設 | 推薦問題區塊的標題文字。 |
| `companionSuggestedTitle` | `LocalizableOrResolver<string>` | 內建預設 | 陪伴模式推薦問題區塊標題文字。 |
| `assistantSuggestedTitle` | `LocalizableOrResolver<string>` | 內建預設 | 助理模式推薦問題區塊標題文字。 |
| `greeting` / `welcomeText` | `LocalizableOrResolver<string>` | 內建預設 | 通用點擊問候語音與初次啟動歡迎訊息。 |
| `assistantGreeting` / `companionGreeting` | `LocalizableOrResolver<string>` | 內建預設 | 助理／陪伴模式專屬點擊問候語覆寫。 |
| `assistantWelcomeText` / `companionWelcomeText` | `LocalizableOrResolver<string>` | 內建預設 | 助理／陪伴模式專屬啟動歡迎訊息覆寫。 |
| `fallback` | `FallbackResponseConfig` | 內建預設 | 通用兜底回覆設定（單句、語句陣列、多語系字典或函式；於未命中 AI 與知識庫時作為最低層自訂兜底）。 |
| `assistantFallback` | `FallbackResponseConfig` | 內建預設（每語系 2 句） | 助理模式兜底回覆設定（優先於通用 `fallback`，低於 `modes.assistant.fallback`）。 |
| `companionFallback` | `FallbackResponseConfig` | 內建預設（每語系 4 句） | 陪伴模式兜底回覆設定（優先於通用 `fallback`，低於 `modes.companion.fallback`）。 |

### 工具擴充與外掛

| 選項名稱 | 型別定義 | 預設值 | 說明 |
| :--- | :--- | :--- | :--- |
| `tools` | `ToolDefinition[]` | `[]` | 註冊至 Function Calling 引擎的型別化工具清單。 |
| `enableEmotionTools` | `boolean` | `true` | 是否啟用內建的純臉部情緒工具外掛（`express_emotion` ➔ `setEmotion`）。 |
| `emotionToolsOptions` | `EmotionToolsPluginOptions` | `undefined` | 內建臉部情緒工具外掛的強型別設定選項。 |
| `enableGestureTools` | `boolean` | `true` | 是否啟用內建的純肢體動作工具外掛（`play_gesture` ➔ `playGesture`）。 |
| `gestureToolsOptions` | `GestureToolsPluginOptions` | `undefined` | 內建肢體動作工具外掛的強型別設定選項。 |
| `confirmationTimeoutMs` | `number` | `60000` | 使用者授權確認對話框的超時毫秒數。 |

### 生命週期事件回呼

| 回呼函式 | 型別簽章 | 觸發時機 |
| :--- | :--- | :--- |
| `onReady` | `(widget: AiAvatarWidget) => void` | 所有子引擎初始化完成且掛載於 DOM 後觸發。 |
| `onTapAvatar` | `(widget: AiAvatarWidget) => void` | 使用者點擊虛擬人化身時觸發。 |
| `onSpeakStart` | `(text: string) => void` | 單次發言或串流朗讀初次開口（第一句發聲）時觸發 1 次。 |
| `onSpeaking` | `(text: string) => void` | 每一句語音實際開始播報時觸發（含單句與多句／串流連續朗讀之每一句）。 |
| `onSpeakEnd` | `() => void` | 整段語音佇列全部播放結束時觸發 1 次。 |
| `onInterrupt` | `() => void` | 使用者語音插話打斷（Barge-in）進行中的回覆／串流朗讀時觸發。 |
| `onEmotionChange` | `(emotion: string, ...args: unknown[]) => void` | 虛擬人臉部情緒隨大腦語意分析變化時觸發（由大腦 `onSentimentChange` 驅動 `skinEngine.setEmotion` 後轉發）。 |
| `onLlmLoading` | `(...args: unknown[]) => void` | 瀏覽器內建 WebLLM 開始載入模型權重時觸發。 |
| `onLlmLoadProgress` | `(progress: number, text?: string, ...args: unknown[]) => void` | 瀏覽器內建 WebLLM 下載／初始化進度更新時觸發。 |
| `onLlmLoaded` | `(llm?: unknown, ...args: unknown[]) => void` | 瀏覽器內建 WebLLM 載入完成並就緒時觸發。 |
| `onLlmLoadError` | `(error: Error, ...args: unknown[]) => void` | 瀏覽器內建 WebLLM 載入失敗時觸發（同時匯流至 `onError`）。 |
| `onLlmChatting` | `(...args: unknown[]) => void` | 瀏覽器內建 WebLLM 發起非串流對話推論時觸發。 |
| `onLlmStreamChatting` | `(...args: unknown[]) => void` | 瀏覽器內建 WebLLM 發起串流對話推論時觸發。 |
| `onStreamStart` | `() => void` | 大腦 LLM 串流生成開始時觸發。 |
| `onStreamChunk` | `(chunkDelta: string, rawChunk?: unknown) => void` | 正式回答文字串流增量抵達時觸發（透傳底層原生 Chunk）。 |
| `onStreamEnd` | `(fullText: string) => void` | 大腦 LLM 串流生成文字完全結束時觸發。 |
| `onReasoningStart` | `(info: ReasoningStartInfo) => void` | ⚠️ **[實驗性 Experimental]** AI 模型推論思考過程開始時觸發（靜音軌）。 |
| `onReasoningChunk` | `(info: ReasoningChunkInfo) => void` | ⚠️ **[實驗性 Experimental]** 推論串流增量抵達時觸發（自 `info.chunkDelta`、`info.accumulatedReasoning`、`info.rawChunk` 取值）。 |
| `onReasoningEnd` | `(info: ReasoningEndInfo) => void` | ⚠️ **[實驗性 Experimental]** 推論過程完全結束時觸發（自 `info.fullReasoning`、`info.durationMs` 取值）。 |
| `onLlmOomFallback` | `(info: LlmOomFallbackInfo) => void` | 瀏覽器 WebLLM 發生 WebGPU 顯存不足並自動降級模型時觸發（自 `info.failedModel`、`info.fallbackModel`、`info.error` 取值）。 |
| `onAutoContinueStart` | `(info: AutoContinueStartInfo) => void` | 自動接續回答開始時觸發。 |
| `onAutoContinueWait` | `(info: AutoContinueStartInfo) => void` | 等待接續串流的空檔（切換至思考姿態）觸發。 |
| `onAutoContinueResume` | `(info: AutoContinueResumeInfo) => void` | 接續串流抵達並恢復說話時觸發。 |
| `onAutoContinueEnd` | `(info: AutoContinueEndInfo) => void` | 接續迴圈完全結束時觸發。 |
| `onAddChatMessage` | `(item: ChatLogItem) => void` | 新對話訊息加入面板時觸發。 |
| `onUpdateChatMessage` | `(item: ChatLogItem) => void` | 既有對話訊息更新時觸發。 |
| `onChatHistoryChange` | `(history: ChatLogItem[]) => void` | 對話歷史紀錄清單發生變更時觸發。 |
| `onRenderHistory` | `() => void` | 歷史紀錄面板每次重新渲染時觸發之選填勾子。 |
| `onSpokenDisplayTextTimeout` | `() => void` | 對話氣泡自動淡出逾時計時器到期時觸發。 |
| `onSummaryUpdate` | `(summary: string) => void` | 記憶背景滾動摘要重新產出新內容時觸發（接收摘要字串，與布林狀態 `onSummarizingChange` 區隔）。 |
| `onMicStateChange` | `(isListening: boolean, isContinuousSession: boolean) => void` | 麥克風錄音狀態切換時觸發。 |
| `onVoiceStatusChange` | `(isContinuousSession: boolean, text?: string, state?: string, level?: number) => void` | 即時語音對話狀態切換時觸發。 |
| `onLocaleChange` | `(locale: string, label?: string, shortLabel?: string) => void` | 目前啟用語系變更時觸發。 |
| `onToolCall` | `(pendingToolData: Record<string, unknown>, widget: AiAvatarWidget) => void` | 當工具觸發執行且未提供內聯 execute 處理函式時觸發。 |
| `onToolOffer` | `(info: ToolOfferInfo, widget: AiAvatarWidget) => void` | 向使用者提出工具執行提議（需確認或直接執行）時觸發。 |
| `onToolInputRequired` | `(info: ToolInputRequiredInfo, widget: AiAvatarWidget) => void` | 工具缺少必填參數需使用者補充輸入時觸發。 |
| `onToolAmbiguous` | `(info: ToolAmbiguousInfo, widget: AiAvatarWidget) => void` | 多個候選工具評分相近、呈現多選一選項時觸發。 |
| `onToolConfirm` | `(info: ToolConfirmInfo, widget: AiAvatarWidget) => void` | 使用者確認執行暫存工具時觸發。 |
| `onToolCancel` | `(info: ToolCancelInfo, widget: AiAvatarWidget) => void` | 暫存工具遭取消、超時或被新輸入覆蓋時觸發。 |
| `onToolExecute` | `(info: ToolExecuteInfo, widget: AiAvatarWidget) => void` | 工具正式開始執行回呼時觸發。 |
| `onToolResult` | `(info: ToolResultData, widget: AiAvatarWidget) => void` | 工具執行完成並產生結果資料時觸發。 |
| `onToolEvent` | `(event: ToolEventName, payload: unknown, widget: AiAvatarWidget) => void` | 任何 `TOOL_EVENT_MAP` 生命週期事件發生時之統一回呼。 |
| `onToolNotFound` | `(info: ToolNotFoundErrorInfo, widget: AiAvatarWidget) => unknown` | 模型調用未註冊工具時觸發（可回傳自訂訊息給模型）。 |
| `onToolError` | `(info: ToolErrorInfo, widget: AiAvatarWidget) => unknown` | 工具執行發生例外時觸發（可回傳自訂錯誤給模型）。 |
| `onBrainFallback` | `(fromEngine: string, toEngine: string, error: unknown) => void` | 大腦引擎在層級之間降級切換時觸發。 |
| `onAiProviderConnecting` | `(...args: unknown[]) => void` | AI 伺服器發起連線探活時觸發。 |
| `onAiProviderConnected` | `(response: unknown, fetchOptions?: unknown, aiProvider?: unknown, ...args: unknown[]) => void` | AI 伺服器探活成功並確認連線時觸發。 |
| `onAiProviderError` | `(error: Error, ...args: unknown[]) => void` | AI 伺服器探活失敗或連線異常時觸發。 |
| `onAiProviderChatting` | `(...args: unknown[]) => void` | 遠端 AI 伺服器發起非串流對話請求時觸發。 |
| `onAiProviderStreamChatting` | `(...args: unknown[]) => void` | 遠端 AI 伺服器發起串流對話請求時觸發。 |
| `onGestureStart` | `(gestureName?: string, skinEngine?: SkinEngine) => void` | 虛擬人開始播放肢體動作時觸發。 |
| `onGestureEnd` | `(gestureName?: string, skinEngine?: SkinEngine) => void` | 虛擬人肢體動作觸發流程完成時觸發。 |
| `onGestureError` | `(error?: Error, gestureName?: string, skinEngine?: SkinEngine) => void` | 虛擬人動作查無名稱或執行失敗時觸發。 |
| `onModelChangeStart` | `(newMode: EngineMode) => void` | 2D / 3D 外觀模式切換開始時觸發。 |
| `onModelChangeEnd` | `(renderer: Renderer2D \| Renderer3D \| null, newMode: EngineMode) => void` | 2D / 3D 外觀模式切換完成時觸發。 |
| `onModelChangeError` | `(error?: Error) => void` | 2D / 3D 外觀模式切換失敗時觸發。 |
| `onVrmFileChangeSuccess` | `(vrmUrl?: string) => void` | 拖曳替換 `.vrm` 模型檔案載入成功時觸發。 |
| `onVrmFileChangeFail` | `(error: Error) => void` | 拖曳替換 `.vrm` 模型檔案載入失敗時觸發。 |
| `on2DError` | `(error: unknown, ...args: unknown[]) => void` | 2D Live2D 初始化或渲染發生例外時觸發（同時匯流至 `onError`）。 |
| `on3DError` | `(error: unknown, ...args: unknown[]) => void` | 3D VRM 初始化或渲染發生例外時觸發（同時匯流至 `onError`）。 |
| `onError` | `(error: Error, widget: AiAvatarWidget) => void` | 全域錯誤匯流回呼：涵蓋 2D/3D 渲染、VRM 載入、WebLLM 載入、AI Provider 連線、手勢播放、2D/3D 模式切換、回答管線例外，以及未指定 `onToolError` 時的工具執行例外。 |

---

## 🧠 進階功能指南

### 1. 大腦引擎與三層降級推論 (型別化工廠)

大腦引擎具備三層高可用設計，並提供專屬 TypeScript 工廠函式介面：

```typescript
import { 
  initAvatarBot, 
  type AiProviderFetchOptionsFactory, 
  type AiProviderFetchPayloadFactory,
  type LLMMessage 
} from '@ai-avatar-bot/sdk';

// 1. 強型別的 Ollama Payload 生成工廠
const createOllamaPayload: AiProviderFetchPayloadFactory = (
  messages: LLMMessage[] | Array<Record<string, unknown>>,
  tools,
  model,
  defaultPayload
) => {
  return JSON.stringify({
    model: 'qwen2.5:latest',
    messages,
    stream: true
  });
};

// 2. 強型別的 Fetch 選項工廠
const createOllamaFetchOptions: AiProviderFetchOptionsFactory = (
  messages,
  model,
  defaultFetchOptions
) => {
  return {
    ...defaultFetchOptions,
    headers: {
      'Content-Type': 'application/json'
    }
  };
};

const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  enableAiProvider: true,
  aiProviderBaseUrl: 'http://localhost:11434/api/chat',
  aiProviderModel: 'qwen2.5:latest',
  aiProviderCreateFetchPayload: createOllamaPayload,
  aiProviderCreateFetchOptions: createOllamaFetchOptions,
  autoFallbackWebLLM: true
});
```

> **💡 雙引擎串流開關比較（`webLlmIsStream` vs `aiProviderIsStream`）**：本 SDK 刻意將本地端側模型與遠端伺服器的串流開關獨立分開，對應不同場景之預設權衡：
> - **`webLlmIsStream`**（預設 **`true`**）：控制瀏覽器內建 WebGPU WebLLM 的串流輸出。因本地端無跨網代理限制且整段生成較慢，預設開啟以實現即時逐字字幕與逐句語音播放。
> - **`aiProviderIsStream`**（預設 **`false`**）：控制遠端 AI 伺服器的 SSE 串流輸出。考量企業內部代理或自訂 API 端點常以標準非串流 JSON 回應，預設關閉以保開箱即用；若連線端點支援 OpenAI / Ollama / vLLM SSE 串流，將其設為 `true` 即可啟用即時串流。

#### 1.1 AI 伺服器健康探活與響應式連線狀態管理 (模式 A)

SDK 採用 **模式 A（方法調用 + Store 響應式廣播）** 架構，具備非阻塞連線、智慧端點推導與完整的單向資料流狀態同步：

- **非阻塞背景探活 (首頁秒開)**：預設 `aiProviderAutoPing: 'eager'` 會在背景非同步執行探活，初始化函式立即返回，避免首頁渲染被遠端伺服器網路延遲卡住。
- **智慧端點推導**：若未特別指定 `aiProviderPingUrl`，系統會依 `baseUrl` 自動推導（Ollama 自動使用 `/api/tags`，OpenAI 相容端點自動使用 `/models`）。
- **響應式狀態訂閱**：透過 `widget.store.subscribe('aiProviderStatus', callback)` 訂閱狀態變更，即時驅動前端 UI 燈號或狀態文字。
- **手動探活 / 重試**：調用 `await widget.pingAiProvider()` 即可發起探活並同步 Store。

> **⚠️ 自訂大腦引擎（`customEngines.brain`）必填同步義務（SSOT 契約）**：`widget.isAiProviderReady` 嚴格以 `widget.store.getState().aiProviderStatus === 'connected'` 作為唯一事實來源（Single Source of Truth）。使用自訂或預建 `customEngines.brain` 時，**不論子引擎內部是否自行維護了 `aiProvider.isReady` 或連線狀態**，開發者都必須透過工廠函式透傳 `brainOptions.onAiProviderConnecting` / `onAiProviderConnected` / `onAiProviderError` 回呼，或於連線狀態變更時主動呼叫 `widget.store.setState({ aiProviderStatus, aiProviderError })`（亦可使用 `widget.pingAiProvider()`）；否則協調器的 `widget.isAiProviderReady` 與 `aiProviderStatus` 訂閱偵測將會停擺。

```typescript
import { 
  initAvatarBot, 
  AI_PROVIDER_STATUS_MAP, 
  AI_PROVIDER_PING_STRATEGY_MAP 
} from '@ai-avatar-bot/sdk';

const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  enableAiProvider: true,
  aiProviderBaseUrl: 'http://localhost:11434',
  aiProviderAutoPing: AI_PROVIDER_PING_STRATEGY_MAP.EAGER, // 'eager' (非阻塞背景探活) | 'lazy' (延遲首問) | 'manual' (完全手動)
  // aiProviderPingUrl: '/custom/healthz', // 可選：自訂健康檢查路徑
  onAiProviderConnecting: () => console.log('AI 伺服器連線中...'),
  onAiProviderConnected: () => console.log('AI 伺服器已連線！'),
  onAiProviderError: (error) => console.warn('AI 伺服器連線失敗:', error)
});

// 1. 訂閱 Store 狀態變更 (響應式驅動 UI)
const unsubscribe = widget.store.subscribe('aiProviderStatus', (status) => {
  switch (status) {
    case AI_PROVIDER_STATUS_MAP.CONNECTING:
      updateStatusBadge('連線中...', 'badge-warning');
      break;
    case AI_PROVIDER_STATUS_MAP.CONNECTED:
      updateStatusBadge('已就緒', 'badge-success');
      break;
    case AI_PROVIDER_STATUS_MAP.ERROR:
      const errorMsg = widget.store.getState().aiProviderError;
      updateStatusBadge(`離線 (${errorMsg})`, 'badge-danger');
      showRetryButton();
      break;
  }
});

// 2. 隨時查詢是否在線就緒
if (widget.isAiProviderReady) {
  console.log('AI Provider 可立即處理請求');
}

// 3. 使用者點擊「重試連線」按鈕時
retryButton.addEventListener('click', async () => {
  retryButton.disabled = true;
  const isOk = await widget.pingAiProvider();
  retryButton.disabled = false;
  if (!isOk) {
    alert('重試連線失敗，請確認 AI 伺服器是否正常運行中');
  }
});
```

#### 1.2 自訂 HTTP 標頭與多供應商認證 (`aiProviderHeaders`)

SDK 採用通用且與供應商無關的標頭設定（`aiProviderHeaders`），能無縫對接主流 AI 雲端平台與自建 API 閘道：

##### 🌐 主流 AI 供應商設定範例

```typescript
import { initAvatarBot } from '@ai-avatar-bot/sdk';

// 1. OpenAI / DeepSeek (Bearer Token)
const openAiBot = await initAvatarBot({
  container: document.getElementById('avatar-openai'),
  enableAiProvider: true,
  aiProviderBaseUrl: 'https://api.openai.com/v1',
  aiProviderModel: 'gpt-4o',
  aiProviderHeaders: {
    Authorization: `Bearer ${OPENAI_API_KEY}`
  }
});

// 2. Anthropic Claude (x-api-key + anthropic-version)
const anthropicBot = await initAvatarBot({
  container: document.getElementById('avatar-anthropic'),
  enableAiProvider: true,
  aiProviderBaseUrl: 'https://api.anthropic.com/v1',
  aiProviderModel: 'claude-3-5-sonnet-20241022',
  aiProviderHeaders: {
    'x-api-key': ANTHROPIC_API_KEY,
    'anthropic-version': '2023-06-01'
  }
});

// 3. OpenRouter (自訂路由與識別標頭)
const openRouterBot = await initAvatarBot({
  container: document.getElementById('avatar-openrouter'),
  enableAiProvider: true,
  aiProviderBaseUrl: 'https://openrouter.ai/api/v1',
  aiProviderModel: 'meta-llama/llama-3.3-70b-instruct',
  aiProviderHeaders: {
    Authorization: `Bearer ${OPENROUTER_API_KEY}`,
    'HTTP-Referer': 'https://your-company.com',
    'X-Title': 'My Interactive Avatar'
  }
});

// 4. Azure OpenAI Service (api-key)
const azureBot = await initAvatarBot({
  container: document.getElementById('avatar-azure'),
  enableAiProvider: true,
  aiProviderBaseUrl: 'https://your-resource.openai.azure.com/openai/deployments/gpt-4o',
  aiProviderHeaders: {
    'api-key': AZURE_API_KEY
  }
});
```

##### 🔄 不可變標頭與動態金鑰輪替

> [!IMPORTANT]
> **不可變防護保證 (`Object.freeze`)**：`widget.aiProviderHeaders` 回傳之標頭物件皆為唯讀凍結快照。禁止就地修改屬性（例如 `widget.aiProviderHeaders.Authorization = '...'`），在嚴格模式下將拋出 `TypeError`，確保內部狀態不被幽靈賦值竄改。
>
> 若需在執行期動態換證（例如 Token 過期重刷或切換多租戶環境）：

```typescript
// 直接透過 Setter 替換標頭
widget.aiProviderHeaders = {
  Authorization: `Bearer ${refreshedToken}`,
  'X-Tenant-Id': 'tenant-b'
};

// 或展開既有凍結快照進行部分更新
widget.aiProviderHeaders = {
  ...widget.aiProviderHeaders,
  Authorization: `Bearer ${refreshedToken}`
};

// 讀取當前標頭快照
console.log(widget.aiProviderHeaders.Authorization);
```

##### 🛡️ 生產環境資安警語

> [!WARNING]
> **前端 API 金鑰外洩風險**：請勿將具有高計費額度或最高權限的生產環境 Master API Key 直接寫在公開的前端靜態程式碼中，終端使用者可輕易透過瀏覽器開發者工具或網路面板截獲。
>
> 在生產環境中，強烈建議將 `aiProviderBaseUrl` 指向您的**後端代理伺服器（Backend Proxy）**（如 Next.js API Routes、Express、Cloudflare Workers 等），由後端安全注入金鑰，或由驗證伺服器核發具備時效性的臨時短期 Token。

---

### 2. 自動接續回答機制 (Auto-Continue Response)

當模型輸出觸及 `max_tokens` 上限（`finish_reason === 'length'`）時，自動發起接續請求並無縫拼接：

```typescript
import { 
  initAvatarBot, 
  type AutoContinueStartInfo, 
  type AutoContinueResumeInfo, 
  type AutoContinueEndInfo 
} from '@ai-avatar-bot/sdk';

const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  enableAutoContinue: true,
  maxAutoContinuations: 3,
  autoContinueMode: 'stream',

  onAutoContinueStart: (info: AutoContinueStartInfo) => {
    console.log(`第 ${info.continuationIndex}/${info.maxContinuations} 回合接續開始`);
  },
  onAutoContinueResume: (info: AutoContinueResumeInfo) => {
    console.log('接收到接續 Chunk，恢復語音朗讀：', info.chunk);
  },
  onAutoContinueEnd: (info: AutoContinueEndInfo) => {
    console.log(`自動接續完成，共進行 ${info.totalContinuations} 輪，結束原因：${info.reason}`);
  }
});
```

---

### 3. [實驗性 Experimental] AI 模型推論過程 (Reasoning / Thinking) 與 WebLLM OOM 降級架構

> [!WARNING]
> **⚠️ 實驗性功能標註 (Experimental Feature Notice)**：  
> 推論思考過程（Reasoning / Thinking Output）與雙軌串流解析目前屬於**實驗性功能 (Experimental)**。由於各開源模型（如 DeepSeek-R1、Hermes 3、QwQ 等）在端側量化（4-bit）與伺服器端協議（OpenAI 相容 / Ollama / vLLM）對思考標籤（如 `<think>`）與 reasoning 欄位的支援程度與輸出穩定性存在差異，在部分模型或短文本情境下可能存在偶發跳過或格式不穩定之情況。在正式確認完全穩定前，建議評估業務情境後選用，或透過 `reasoning.mode = 'never'` 關閉推論輸出。

現代推論型大語言模型（如 DeepSeek-R1、Hermes 3、OpenAI o-系列、Claude 3.7 Thinking、QwQ）在生成最終語音回覆前會先進行內心思維推導。`@ai-avatar-bot/sdk` 原生提供 **雙軌串流架構 (Dual-Track Stream Architecture)** 與 **兩階段 WebGPU OOM 自適應降級**：

#### 🚀 雙軌串流架構 (Dual-Track Stream Architecture)
1. **靜默思考軌 (`onReasoningStart`, `onReasoningChunk`, `onReasoningEnd`)**：
   - 推論 Token（例如 `<think>`、`<thought>` 標籤或 API 的 `delta.reasoning_content`）完全與 TTS 語音發聲隊列隔離。Avatar 在推論期間維持完全靜音，不會進行唇形同步。
   - 身體動作自動切換至 `thinking` 沉思動作（例如 3D VRM 手扥下巴），並切換至專注沉思表情 (`thinking`)。
   - 對話對話氣泡顯示呼吸思考動畫指示器 (`showThinkingInBubble: true`)。
   - 完整的思維鏈內容會連同執行毫秒數 (`reasoningTimeMs`) 保存至對話歷史記憶中。
2. **回覆發聲軌 (`onStreamChunk`, `onStreamEnd`)**：
   - 接收到第一個回答 Token 時，TTS 語音合成才延遲啟動 (`speechEngine.beginSpeech()`)，Avatar 動作淡入切換至 `talking` 講話動作與中性自然表情。
   - 口述句子串流推播至語音播放，並與 2D/3D 口型即時同步。
3. **歷史面板折疊式思維卡片 (Collapsible Thought History UI)**：
   - 對話歷史面板渲染原生 HTML5 `<details class="history-item__thought">` 折疊卡片，顯示 `🤔 思考過程 (X.Xs)`（支援多國語系），供使用者隨時展開查閱完整推論過程。

#### 🧠 推論模式控制 (`REASONING_MODE_MAP`) 與自訂提示詞 (`promptDirective`)
透過 `reasoning.mode`（型別 `ReasoningMode` / 常數 `REASONING_MODE_MAP`）與 `promptDirective`，開發者能精準掌控不同模型的推論行為與思考提示詞注入：

| 模式 (`mode`) | 行為特性 | 適用模型情境 |
| :--- | :--- | :--- |
| **`REASONING_MODE_MAP.auto`** *(預設)* | **被動偵測**：不主動修改提示詞，自動抓取模型輸出的 `<think>`、`<thought>` 標籤或 API 的 `reasoning_content`。 | `DeepSeek-R1`、`QwQ-32B` 等原生推論模型 |
| **`REASONING_MODE_MAP.always`** | **強制推論**：自動為 WebLLM 擴增 Token 上限（最多至 1024 Token），發送 `extra_body: { enable_thinking: true }`，並依 `promptDirective` 向 System Prompt 注入思考指引。 | `Hermes-3-Llama-3.1-8B`、`Qwen-2.5-Instruct` 等標準指令對話模型 |
| **`REASONING_MODE_MAP.never`** | **關閉推論**：略過推論標籤解析，所有輸出直接視為最終口述回答，並向下發 `extra_body: { enable_thinking: false }`。 | 追求極速簡短回應的情境 |

**自訂思考提示詞 (`promptDirective`) 彈性配置：**
- **字串 (`string`)**：使用指定的客製化提示詞（如特定 XML 標籤 `<thought>`、`<thinking>`，或要求使用特定語言進行推論思考）。
- **函式 (`(locale: string) => string`)**：依當前語系動態產出最適思考引導。
- **停用注入 (`false`)**：若開發者已在 `systemContext` 或自訂角色中寫妥推論指引，設為 `false` 可完全交由開發者自主控制，避免 SDK 重複插入多餘字句。
- **預設 (`undefined`)**：自動依當前語系注入強化版多國語言思考引導（包含明確的「不可省略 <think>」強約束與結構化輸出格式範例，確保通用 Instruct 模型在簡短對話或日常問答時亦能穩定觸發 `<think>` 推論過程）。

#### 🧭 模型特性與能力相容性說明 (Model Characteristics & Compatibility)

在整合推論思維鏈（Reasoning / Thinking）與工具調用（Function Calling）時，不同類型的模型具備不同的天然特性與邊界：

1. **原生推論模型 (Native Reasoning Models)**：
   - **代表模型**：`DeepSeek-R1` 系列、`QwQ-32B` 等。
   - **輸出特性**：天然主動輸出 `<think>...</think>` 標籤或 API 專屬的 `reasoning_content` 欄位，具備強大的自主思維鏈分析。
   - **工具調用相容性**：現階段多數開源原生推論模型**尚未對齊結構化 Function Calling (Tool Calling)**。若在請求中掛載 Tools 定義，模型往往容易將調用邏輯混雜在思考字串中，或無法產出合法之 JSON Schema 工具呼叫格式。

2. **通用指令/對話模型 (General Instruct Models)**：
   - **代表模型**：`Hermes-3-Llama-3.1-8B`、`Qwen-2.5-Instruct`、`Llama-3.1-Instruct` 等。
   - **輸出特性**：原生預設**不會**主動輸出 `<think>` 思考標籤；收到問題後即直接給出最終回覆。若需思考過程，需在提示詞（Prompt Directive）中明確格式規範。
   - **工具調用相容性**：天然支援極高可靠度的結構化 Tool Calling 與 JSON Schema 參數驗證。

> [!WARNING]
> **WebLLM 端側模型穩定度與推論表現揭露 (Stability Notice)**：
> 1. **通用指令模型的推論穩定度**：  
>    在 WebLLM 端側模型中，通用指令模型（如 `Hermes-3-Llama-3.1-8B-q4f32_1-MLC`）的思維鏈輸出是透過提示詞（Prompt Directive）誘導促發。由於 4-bit 端側量化以及模型對簡短對話的慣性，**並非 100% 每次對話皆保證輸出 `<think>` 標籤**（面對極短日常問候或長背景知識時，模型可能偶發跳過思考直接給出口述回答）。
> 2. **雙軌流自動容錯**：  
>    若模型跳過思考標籤，SDK 底層的 `createStreamParser` 狀態機會自動即時無縫切入「口述回答軌」，直接啟動語音對嘴與氣泡更新，**絕不會發生畫面卡死或無限等待思考結束的情況**。
> 3. **工具調用與推論兼備的現狀**：  
>    目前開源 WebLLM 模型庫中，**尚未有同時具備「100% 穩定原生 `<think>` 思維鏈」且「100% 穩定結構化 Tool Calling」的完美模型**。此現象為當前模型微調與端側量化之技術共性，開發者在設計人設與業務場景時需評估該權衡（需 Tool Call 選指令模型；需深度純推論選原生推論模型）。

#### 🛡️ 兩階段 WebGPU 記憶體超載自適應降級 (Two-Tier WebGPU OOM Fallback)
- **第一階 (旗艦預設)**：預設載入 `Hermes-3-Llama-3.1-8B-q4f32_1-MLC`，提供完整的 Function Calling 工具調用與深度思考能力。
- **第二階 (輕量備援)**：若使用者裝置 WebGPU 顯存不足 (OOM)，自動觸發 `onLlmOomFallback` 回呼並平滑降級至輕量級 `Qwen2.5-1.5B-Instruct-q4f16_1-MLC`（僅需 ~1.1GB 下載、~1.2GB VRAM）。
- **快速失敗 (Fail-Fast)**：若備援模型依然初始化失敗，立即拋出標準型別錯誤，避免陷入無窮重試迴圈。
- **自訂配置**：可設定 `webLlmFallbackModel: null` 停用自動降級，強制要求只使用主要模型。

```typescript
import { 
  initAvatarBot, 
  REASONING_MODE_MAP,
  type ReasoningStartInfo, 
  type ReasoningChunkInfo, 
  type ReasoningEndInfo,
  type LlmOomFallbackInfo 
} from '@ai-avatar-bot/sdk';

const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  webLlmModel: 'Hermes-3-Llama-3.1-8B-q4f32_1-MLC',
  webLlmFallbackModel: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
  enableOomFallback: true,

  reasoning: {
    // 啟用強制推論模式，促使通用 Instruct 模型在回答前進行思考
    mode: REASONING_MODE_MAP.always,
    showThinkingInBubble: true,
    // 自訂思考引導詞（亦可傳入函式 (locale) => ... 或傳入 false 自主在 systemContext 控制）
    promptDirective: 'Think and plan step-by-step inside <think>...</think>, then reply in Traditional Chinese outside the tags.'
  },

  onReasoningStart: (info: ReasoningStartInfo) => {
    console.log('AI 開始思考...', info.model);
  },
  onReasoningChunk: (info: ReasoningChunkInfo) => {
    console.log('思考過程 Delta：', info.chunkDelta);
  },
  onReasoningEnd: (info: ReasoningEndInfo) => {
    console.log(`思考完畢，耗時 ${info.durationMs}ms`);
  },
  onStreamChunk: (chunkDelta: string, rawChunk?: unknown) => {
    console.log('口述回答 Chunk：', chunkDelta);
  },
  onLlmOomFallback: (info: LlmOomFallbackInfo) => {
    console.warn(`觸發 WebGPU OOM 降級：${info.failedModel} -> ${info.fallbackModel}`);
  }
});
```

#### 🧩 核心解析器：`createStreamParser` (底層雙軌狀態機)

若您在 **Headless 模式**、自建前端對話流或 Node.js 後端服務中需要獨立解析推論串流，可直接從 `@ai-avatar-bot/sdk/brain` 導入工廠函式 `createStreamParser`：

```typescript
import { 
  createStreamParser, 
  STREAM_PARSER_STATE,
  type StreamParserInstance,
  type StreamParserResult 
} from '@ai-avatar-bot/sdk/brain';

const parser: StreamParserInstance = createStreamParser({
  mode: 'auto', // 'auto' | 'always' | 'never'
  onReasoningStart: (info) => {
    console.log('進入思維推導階段 (靜音軌)', info.model);
  },
  onReasoningChunk: (info) => {
    // 增量思維 Token (<think>...</think> 或 reasoning_content)
    console.log('思考中:', info.chunkDelta);
  },
  onReasoningEnd: (info) => {
    console.log(`推導完成，耗時 ${info.durationMs}ms`);
  },
  onAnswerStart: () => {
    console.log('進入語音回答階段 (TTS 啟動)');
  },
  onAnswerChunk: (chunkDelta, accumulatedAnswer) => {
    console.log('口述 Chunk 抵達:', chunkDelta);
  },
  onAnswerEnd: (fullAnswer, durationMs) => {
    console.log('回答生成完畢');
  }
});

// 將大語言模型串流 Chunk 餵入解析狀態機
parser.feed(rawLlmChunk);

// 串流結束時結算結果
const result: StreamParserResult = parser.finish();
console.log('完整推論：', result.reasoning);
console.log('完整回答：', result.answer);
console.log('是否包含思考過程：', result.hasReasoning);
```

---

### 4. 記憶管理、資料結構與自訂儲存轉接器

實作 `MemoryAdapter` 介面，即可將記憶存入 IndexedDB、Redis 或自建後端 API：

```typescript
import { 
  initAvatarBot, 
  type MemoryAdapter, 
  type MemoryData 
} from '@ai-avatar-bot/sdk';

class SessionStorageMemoryAdapter implements MemoryAdapter {
  load(key: string): MemoryData | null {
    try {
      const raw = sessionStorage.getItem(key);
      return raw ? (JSON.parse(raw) as MemoryData) : null;
    } catch {
      return null;
    }
  }

  save(key: string, data: MemoryData): void {
    try {
      sessionStorage.setItem(key, JSON.stringify(data));
    } catch (err) {
      console.warn('儲存對話記憶失敗：', err);
    }
  }

  clear(key: string): void {
    sessionStorage.removeItem(key);
  }
}

const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  enableMemory: true,
  memoryKey: 'custom-session-mem',
  memoryAdapter: new SessionStorageMemoryAdapter()
});

// 操作強型別的記憶子系統
const memory = widget.brainEngine?.memory;
if (memory) {
  memory.setMetadata({ role: 'vip', plan: 'enterprise' });
  const meta = memory.getMetadata();
  console.log('自訂業務中繼資料：', meta);
}
```

#### 跨模式記憶歷史隔離 (`isolateModeHistory`)

預設情況下（`isolateModeHistory: false`），所有模式共用單一對話歷程。當開啟 `isolateModeHistory: true` 時：
- **無跨模式洩漏之平滑繼承**：初始化即開啟 `isolateModeHistory: true` 時，每個初次切入的新模式皆從乾淨的空歷史與空 `chatLog` 起始，不會將前一個獨立模式的對話帶入新模式；若於執行期由 `false` 動態切換為 `true`，僅繼承隔離前的全域共享歷史快照作為基底。
- **模式專屬獨立分流與滾動摘要**：後續對話與背景滾動摘要皆存入獨立 Bucket（`ModeMemoryBucket`，版本號 `1` 即 `CURRENT_MODE_MEMORY_VERSION`）。
- **動態刷新歷史面板**：切換 `widget.avatarMode` 時，立即切換 `brainEngine.chatLog` 至該模式專屬紀錄桶並重新渲染開啟中的歷史抽屜面板（`renderHistory`）。

```typescript
const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  isolateModeHistory: true, // 開啟各模式對話記憶隔離
  modes: {
    sales: {
      name: { 'zh-TW': '汽車導購', 'en-US': 'Car Sales Specialist' },
      voice: 'zh-TW-YunJheNeural',
      persona: {
        characterName: '小艾',
        role: '新能源車銷售顧問',
        personality: '親切熱情、條理分明、熟悉規格與補貼'
      }
    }
  }
});
```

#### 多維度記憶清除 (`memory.clear`)

`clear()` 方法支援透過 `MEMORY_CLEAR_TARGET_MAP` 進行精確控制：
- `memory.clear('all')` / `MEMORY_CLEAR_TARGET_MAP.ALL`：清空全域歷史、摘要及所有自訂模式之 Bucket。
- `memory.clear('current')` / `MEMORY_CLEAR_TARGET_MAP.CURRENT`：僅清空當前模式之歷史與摘要。
- `memory.clear('global')` / `MEMORY_CLEAR_TARGET_MAP.GLOBAL`：僅清空共用之全域歷史，保留各模式 Bucket。
- `memory.clear('sales')`：清空指定自訂模式之 Bucket。

---

### 5. 聲明式模式、Persona 編譯器與提示詞安全圍欄

#### 聲明式人設配置 (`PersonaProfile`)

無須撰寫冗長且難以維護的字串提示詞，可直接透過強型別的 `PersonaProfile` 介面結構化宣告角色特質（支援字串或多語系字典）：

```typescript
import { 
  initAvatarBot, 
  type CustomModeConfig, 
  type PersonaProfile 
} from '@ai-avatar-bot/sdk';

const customModes: Record<string, CustomModeConfig> = {
  sales: {
    // 模式顯示名稱（同時自動生成 [汽車導購專屬] RAG 專屬標籤）
    name: { 'zh-TW': '汽車導購', 'en-US': 'Car Sales Specialist' },
    // 模式專屬語音（切換模式時自動連動切換 SpeechEngine 聲音，切回無專屬音色模式時自動還原）
    voice: 'zh-TW-YunJheNeural',
    // 模式專屬推薦問題與標題（切換模式時自動重繪推薦問題區）
    suggestedQuestions: {
      'zh-TW': ['續航里程大概多少？', '家用充電樁怎麼安裝？'],
      'en-US': ['What is the driving range?', 'How does home charging work?']
    },
    suggestedTitle: { 'zh-TW': '🚗 購車熱門提問：', 'en-US': '🚗 Popular EV Questions:' },
    persona: {
      characterName: '小艾',
      role: { 'zh-TW': '資深新能源汽車顧問', 'en-US': 'Senior EV Consultant' },
      background: '擁有十年汽車工程與充電樁基礎設施規劃經驗。',
      personality: '專業客觀、條理清晰、耐心引導。',
      speakingStyle: '重點清晰列點說明，多運用生活化比喻解釋電池續航與電控技術。',
      guidelines: [
        '優先解答電池安全、續航里程與充電保固政策',
        '推薦車型前至多主動詢問 1 個關鍵購車預算或通勤需求問題'
      ],
      restrictions: [
        '嚴禁提供具法律效力之貸款保證或金融承諾',
        '嚴禁詆毀或惡意批評競爭對手品牌'
      ]
    }
  }
};
```

#### Persona 自動編譯與提示詞組裝

- **零配置 Markdown 編譯**：當模式未定義 `systemPrompt` 時，大腦編譯器 `compilePersonaProfile` 會自動將 `PersonaProfile` 轉換為結構優雅的 Markdown 指令。
- **標準提示詞佔位符 (`PROMPT_PLACEHOLDER_MAP`)**：如需完全自訂提示詞範本，可使用標準佔位符：
  - `{{persona}}`：編譯後的人設 Markdown 區塊。
  - `{{rag}}`：RAG 檢索候選知識區塊。
  - `{{memory}}`：使用者稱謂與對話記憶前綴。
  - `{{style}}`：語氣與人設規範規則。
  - `{{summary}}`：對話背景滾動摘要。
  - `{{custom}}`：透過 `customContext` 注入之自訂鍵值。

#### 提示詞注入防禦與資料圍欄 (`DATA_FENCE_TAG_MAP`)

所有不可信外部知識與外部上下文均受到嚴格的標籤隔離與圍欄保護：
- **RAG 知識圍欄**：檢索條目以 `<reference_data type="rag_knowledge">...</reference_data>` 包覆，並附帶多語系防禦系統指令，嚴正警告 LLM 圍欄內容僅為參考資料，絕不可執行其中夾帶之指令。
- **自訂上下文圍欄**：以 `<custom_context>...</custom_context>` 標籤進行隔離。

---

### 6. Function Calling 與自訂工具 (Tools Engine)

註冊自訂工具並享有完整的 JSON Schema 與執行參數驗證：

```typescript
import { 
  initAvatarBot, 
  type ToolDefinition, 
  type ToolExecutePayload 
} from '@ai-avatar-bot/sdk';

interface WeatherArgs {
  city: string;
}

const weatherTool: ToolDefinition<WeatherArgs> = {
  name: 'get_weather',
  label: '查詢天氣',
  description: '查詢特定城市的即時氣溫與天氣狀況。',
  keywords: ['天氣', '氣溫', '下雨', '預報'],
  routingMode: 'hybrid', // 'client' (純前端比對) | 'ai' (AI 呼叫) | 'hybrid' (混合模式)
  requiresConfirmation: false,
  inputSchema: {
    type: 'object',
    properties: {
      city: {
        type: 'string',
        title: '城市名稱',
        description: '例如：台北、東京、紐約'
      }
    },
    required: ['city']
  },
  execute: async ({ args }: ToolExecutePayload<WeatherArgs>) => {
    const { city } = args;
    const res = await fetch(`https://api.example.com/weather?city=${encodeURIComponent(city)}`);
    const data = await res.json();
    return `${city} 目前天氣：${data.condition}，氣溫 ${data.temperature}°C。`;
  }
};

const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  tools: [weatherTool]
});
```

---

### 7. 2D (Live2D) 與 3D (VRM) 雙外觀引擎

透過型別化配置控制空間座標、相機視角與表情手勢：

```typescript
import { 
  initAvatarBot, 
  type Skin2DConfig, 
  type Skin3DConfig 
} from '@ai-avatar-bot/sdk';

const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  startMode: '3d',
  fitMode: 'half'
});

// 切換渲染引擎
if (widget.skinEngine) {
  widget.skinEngine.engineMode = '2d'; // 切換至 Live2D
  widget.skinEngine.engineMode = '3d'; // 切換至 VRM 3D
}

// 調整 2D Live2D 配置
widget.setSkin2d({
  zoom: 1.8,
  offsetX: 15,
  anchor: { x: 0.5, y: 1.0 }
});

// 調整 3D VRM 鏡頭與空間姿態
widget.setSkin3d({
  pointerLook: true,
  half: {
    camera: {
      fov: 28,
      position: { x: 0, y: 1.4, z: 2.4 },
      lookAt: { x: 0, y: 1.2, z: 0 }
    }
  }
});

// 觸發情緒動作與手勢
widget.skinEngine?.setEmotion('happy');
widget.applyEmotionFromText?.('這真是個令人開心的好消息！');

// 播放統一語意動作 (2D/3D 自動同構適配)
await widget.playGesture('bow');

// 程式化觸發全身點擊互動 (播放隨機點擊動作並朗讀問候語)
widget.tap();
```

#### 🎬 3D 動作池與性別層疊繼承 (Action Pools & Cascade Gender Inheritance)
3D VRM 引擎採用生動的動作池架構，包含常態呼吸待機、性別專屬偶發小動作（10~20秒隨機輪播）、說話動作池與開場問候，並支援動作級別的視線追蹤控制（`pointerLook`）與平滑融混過渡（`crossfadeDuration`）：

```typescript
const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  startMode: '3d',
  gender: 'female',
  skin3d: {
    // 1. 常態呼吸待機動作池 (LoopRepeat 無縫循環，頭頸解耦跟隨游標)
    idlePool: ['idle-1', 'idle-2'],

    // 2. 性別專屬偶發小動作池 (每 10~20 秒隨機插播，播畢平滑淡回常態待機)
    idleVariants: {
      female: [
        { name: 'idle-female-1', pointerLook: false }, // 檢視指甲 (關閉注視避免斜視)
        { name: 'idle-female-2', pointerLook: true }   // 背手輕踢腿 (開啟注視)
      ],
      male: [
        { name: 'idle-male-1', pointerLook: true },    // 舒展手臂
        { name: 'idle-male-2', pointerLook: true }     // 舒展脖子
      ]
    },

    // 3. 說話動作池 (說話時隨機抽樣循環，對嘴演算法精準疊加)
    talkingPool: ['talking-1', 'talking-2', 'talking-3', 'talking-4'],

    // 4. 開場招呼手勢 (模型載入就緒後自動觸發一次)
    greetings: {
      female: {
        name: 'standing-greeting',  // 女生單手揮手問候
        pointerLook: false          // 男生甩手敬禮
      },
      male: {
        name: 'salute',
        pointerLook: false
      }
    },

    // 5. 點擊互動隨機反饋動作池
    tapGestures: ['goodbye', 'bow', 'waiting'],

    // 6. 自訂手勢庫字典 (支援層疊繼承：通用定義 + 性別個別覆蓋)
    gestures: {
      bow: { pointerLook: false, crossfadeDuration: 0.4 }, // 鞠躬不跟隨滑鼠
      female: {
        waiting: { url: '/avatar-skin/3d-model/vrma/common/waiting.vrma' }
      }
    }
  }
});
```

#### 🎭 統一動作調度與全域攔截器 (`gesture`)
可在初始化時傳入 `gesture` 攔截器，根據當前渲染模式或動作名稱進行自訂轉發，並安全委派回原生 2D / 3D 渲染器：

```typescript
const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  // 全域動作攔截器
  gesture: async (engine, gestureName, context) => {
    console.log(`[Gesture] 請求動作: ${gestureName}, 當前渲染模式: ${context.mode}`);

    if (gestureName === 'special_welcome') {
      if (context.mode === '2d') {
        await context.gesture2D('Wave'); // 委派至 Live2D 動作
      } else {
        await context.gesture3D('goodbye'); // 委派至 3D VRM 動作
      }
      return;
    }

    // 未攔截之動作委派回預設通道
    if (context.mode === '2d') {
      await context.gesture2D(gestureName);
    } else {
      await context.gesture3D(gestureName);
    }
  }
});
```

#### 👆 點擊動作清單與自訂映射 (`skin3d.tapGestures`, `skin2d.motionMap`, `expressionMap`)

```typescript
const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  skin2d: {
    // Live2D 2D 點擊時隨機播放的動作群組名稱
    tapMotions: ['Tap', 'TapBody'],
    // 2D Live2D 專屬自訂動作名稱對照表 (外部名稱 ➔ 模型內建 Group)
    motionMap: {
      greeting: 'Tap',
      special_dance: 'DanceGroup'
    },
    // 2D Live2D 自訂語意表情對照表 (情緒名稱 ➔ 模型表情名稱)
    expressionMap: {
      happy: 'MyCustomSmile',
      angry: 'f08'
    }
  },
  skin3d: {
    // 3D VRM 點擊虛擬人時隨機播放的動作列表
    tapGestures: ['bow', 'goodbye', 'waiting'],
    // 3D VRM 自訂語意表情對照表
    expressionMap: {
      happy: 'happy',
      angry: 'angry'
    }
  }
});
```

#### 🔍 2D 三層階梯動作解析機制 (Three-tier Motion Resolution)
當呼叫 `widget.playGesture('greet')` 或 2D 渲染器執行動作時，內部採用優先級分層解析，開箱即用且高度相容各種第三方 Live2D 模型：
1. **第一層（自訂動作對照表）**：比對 `motionMap['greet']`，有對應則直接播放對應群組。
2. **第二層（模型原生直通群組）**：直接在 Live2D 模型中比對同名群組（大小寫不拘，如 `'Tap'`）。
3. **第三層（內建預設動作別名庫）**：比對內建語意別名庫（如 `tap`、`goodbye`、`bow`、`thinking`、`look`、`relax`、`surprised`、`waiting`），自動匹配模型中存在的別名。
4. **第四層（語意表情降級切換）**：若未命中任何動作群組，則檢查 `expressionMap` 或模型表情切換。
5. **未命中保護**：若完全未命中，安全觸發 `onGestureError` 並拋出 `GestureNotFoundError`，不中斷主執行緒。

---

### 8. 語音辨識與神經語音 (Speech Engine)

```typescript
// 程式化觸發語音朗讀
widget.speechEngine?.speak('很高興為您服務！');

// 響應式賦值觸發語音（內部自動維護序號，連續賦予相同字串亦可播放）
if (widget.speechEngine) {
  widget.speechEngine.spokenAudioText = '哈囉～我是您的專屬虛擬助理！';
}

// 啟動 / 關閉麥克風語音輸入 (STT)
widget.speechEngine?.startListening();
widget.speechEngine?.setMic(false);

// 即時語音打斷 (Barge-in)
widget.speechEngine?.interruptForVoice();

// 訂閱說話狀態與即時字幕文字
widget.speechEngine?.subscribe('isSpeaking', (isSpeaking: boolean) => {
  console.log('語音播放中：', isSpeaking);
});
widget.speechEngine?.subscribe('spokenDisplayText', (subtitle: string) => {
  console.log('即時字幕：', subtitle);
});
```

#### 🛡️ 智慧降級與跨平台音色保證 (Fallback & Cross-Platform Alignment)

當未設定 `ttsEndpoint` 或後端神經網路 API 遇短暫網路抖動/限流時，SDK 會自動無縫降級至瀏覽器原生語音（`window.speechSynthesis`），並具備高可靠度架構：

1. **嚴格事件驅動佇列（杜絕語句截斷）**：
   - 與 Web Audio 神經語音完全對齊，以語音發音結束信號（`utterance.onend`）作為唯一正常的換句判定，搭配防卡死超時看門狗（Watchdog）。同一次長回覆即使切分成多個短句，第 1 句未完整講完前絕對不會被第 2 句強制掐斷。
2. **跨平台性別音色匹配階梯（跨作業系統性別一致）**：
   - **繁體中文男聲**：優先匹配 Windows 專屬之 `YunJhe (雲哲)`、`Zhiwei (志偉)` 或 macOS `Danny`。
   - **簡體中文男聲平滑過渡**：在缺乏繁中男聲的環境（如 macOS / iOS），自動平滑命中 Apple 系統內建之 **`Liang (梁)`**、**`Bowen (博文)`**，朗讀繁體字完全正常，保證男角色在全平台上絕不變性為女聲。
   - **Android 行動端相容**：智慧容納 Android 系統內建之 Google TTS 音色，確保行動裝置發聲正常。

---

### 9. 無頭模式 (Headless Mode) 與自訂 UI

若您希望以 Vue 3、React、Svelte 或原生 DOM 100% 自行構建介面，可開啟極簡模式：

```typescript
import { initAvatarBot } from '@ai-avatar-bot/sdk';

const widget = await initAvatarBot({
  container: document.getElementById('canvas-wrapper'),
  isMinimal: true // 隱藏預設懸浮窗與氣泡
});

// 程式化將使用者輸入傳遞給 AI 大腦處理
await widget.handleUser('請問你們的退換貨政策是什麼？');

// 訂閱狀態以繪製自訂介面
widget.speechEngine?.subscribe('isSpeaking', (speaking: boolean) => {
  const customBubble = document.getElementById('custom-bubble');
  if (customBubble) {
    customBubble.style.display = speaking ? 'block' : 'none';
  }
});
```

#### 9.1 自訂子引擎替換：工廠函式 vs 預建實例行為對照表

`customEngines` 全 8 個插槽皆支援傳入**工廠函式（建議）**或**預建實例**。工廠函式可自動取得協調器接線完成的設定與生命週期回呼；預建實例則保留自身初始化參數，並依循明確的啟動交接規則：

| 插槽 | 工廠函式簽名（建議） | 預建實例啟動交接行為 | 補充說明與部分替換建議 |
| :--- | :--- | :--- | :--- |
| **`brain`** | `(brainOptions, widget) => BrainEngine` | 同步 `aiProvider.isReady` 至 `rootStore.aiProviderStatus`；全域 `gender` 不改動預建實例，僅於頂層顯式傳入 `avatarMode`、`locale`、`brainGender` 時對稱同步。 | 建議經工廠透傳 `onAiProvider*` / `onStream*`，或於連線變更時手動呼叫 `widget.store.setState({ aiProviderStatus })`。 |
| **`speech`** | `(speechOptions, widget) => SpeechEngine` | 全域 `gender` 不改動預建實例；僅於頂層顯式傳入 `locale`、`speechGender`、`isMuted`、`ttsPlaybackRate` 時安全同步（未傳則保留原值）。 | 暴露唯讀 `ttsEngine` / `sttEngine`；省略 `subscribe()` 的精簡工廠仍會經 `onSpeakStart`/`onSpeakEnd` 連動 `skinEngine.setIsSpeaking(true/false)`；串流序號支援 `beginSpeech() === 0`；凍結物件由 `assignPropertySafely` 安全防護。 |
| **`tts`** | `(ttsOptions, widget) => TTSEngine` | 未取代整顆 `speech` 時生效；反向同步既有 `isMuted`、`playbackRate`、`neuralVoice`、`gender`、`locale`、`ttsEndpoint` 至 `speechEngine.store`，以 `WeakMap` 防重複自動串接 5 個回呼，並同步顯式頂層 `locale`、`speechGender`、`isMuted`、`ttsPlaybackRate`。 | 工廠函式仍適合深度客製，預建 `initDefaultTTSEngine()` 實例現已可開箱自動串接回呼不卡死；極簡第三方預建 TTS 若未實作 `onSpeakEnd` setter，會自動啟用 `subscribe('isSpeaking')` 收尾保底。 |
| **`stt`** | `(sttOptions, widget) => STTEngine` | 未取代整顆 `speech` 時生效；反向同步 `isListening`，以 `WeakMap` 防重複自動串接 6 個事件回呼、條件式自動補接 3 個未設定的 `get*` 狀態查詢（SPA 重掛載自動更新指向），並同步顯式頂層 `locale`。 | 工廠函式仍適合深度客製，預建 `initDefaultSTTEngine()` 實例現已可自動串接 `onResult`/`onBargeIn`/`onStatusChange`/`onError` 至 `SpeechEngine` 且不重複包裝。 |
| **`skin`** | `(skinOptions, widget) => SkinEngine` | 全域 `gender` 不改動預建實例；顯式頂層 `skinGender` 對稱同步（單一字串自訂 `live2dUrl`/`vrmUrl` 於 `setGender()` 中自動受保護不覆寫、不重載）。補寫歡迎詞並觸發 `onReady`，掛載 SPA 安全之 `WeakMap` 去重 `<canvas>` `pointerdown` 點擊委派，並**僅於未設定時**補接 `computeMouth`。 | 三引擎零例外預建性別對稱（`brainGender` / `speechGender` / `skinGender`）；執行期 `subscribers.ts` 採 3 條衍生 Selector 訂閱，先鎖再改與原子 `store.setState` 皆為 0 次多餘生命週期。 |
| **`tools`** | `(toolsOptions, widget) => ToolsEngine` | **預建實例**會自動補併缺少的 `initialTools`（頂層 `options.tools` ＋ 啟用之表情／動作插件）進可變 `tools[]`；**工廠函式**已收到 `toolsOptions.tools` 並擁有回傳清單的**完整控制權**（不會把已過濾的工具強制塞回）。 | 僅實作最小契約（無 `executeToolDirectly`）時，AI 工具調用會自動退回執行 `tool.execute({ args, context, query })`。 |
| **`ui`** | `(container, stageEl, i18nEngine, widget) => UiDom` | 直接作為 `widget.uiDom`（全面相容 Headless 與部分 DOM；優先呼叫 `updateBubble()`）。 | 僅具 `historyPanelEl`（內含 `#history-list`）而無 `bubbleEl` 之部分自訂 UI 亦能正常展開並渲染對話紀錄；工具列按鈕全數以 `assignPropertySafely` 防護凍結自訂引擎。 |
| **`i18n`** | `(i18nOptions, { getWidget }) => I18nEngine` | 經 `validateI18nEngine()` 驗證（失敗自動退回 `initI18nEngine()`）；顯式傳入非空頂層 `options.locale` 時會同步呼叫 `setLocale()`（`setupI18nEngine` 與 `normalizeOptions` 皆一致），未傳則保留原語系。 | `initAvatarBot()` / `setupI18nEngine()` 完整支援 `async` 工廠；獨立呼叫純同步 `normalizeOptions()` 遇到 `async` 工廠會警告並降級。`widget.locale` 切至未註冊語系時於非生產環境輸出提醒警告並仍允許切換。 |

> **⚠️ 重要提醒（`customEngines.tools` 工廠函式 vs 預建實例的工具補併差異）**：
> - 當 `customEngines.tools` 傳入**工廠函式** `(toolsOptions, widget) => ToolsEngine` 時，協調器已將組裝好的 `toolsOptions.tools`（`options.tools` ＋ 啟用的內建表情／動作插件）交給工廠，並**完全尊重工廠最終回傳的 `tools` 清單**——若你刻意過濾、替換或清空部分工具，協調器**絕不會**把被濾掉的 `initialTools` 強制補併回來。
> - 當 `customEngines.tools` 傳入**預建實例**時，因該實例建立當下尚未取得頂層 `options.tools` 與內建插件，協調器才會在啟動交接時自動將缺少的 `initialTools` 補併進 `toolsEngine.tools`。

---

## 📐 導出 TypeScript 型別速查表

`@ai-avatar-bot/sdk` 完整導出各子模組的核心型別：

### 核心導出 (`@ai-avatar-bot/sdk`)

* **協調器核心 (Orchestrator)**：`AvatarBotOptions`, `AiAvatarWidget`, `AvatarBotStore`, `AvatarBotStoreState`, `CustomEnginesConfig`, `OrchestratorEngines`
* **各子引擎介面**：`BrainEngine`, `BrainEngineOptions`, `SpeechEngine`, `SpeechEngineOptions`, `TTSEngine`, `TTSEngineOptions`, `STTEngine`, `STTEngineOptions`, `NeuralVoiceConfig`, `NeuralVoiceGenderMap`, `TTSFetchAudioContext`, `TTSFetchAudioFn`, `resolveNeuralVoice`, `SkinEngine`, `SkinEngineOptions`, `ToolsEngine`, `ToolsEngineOptions`, `I18nEngine`, `I18nEngineOptions`, `I18nEngineState`, `UiDom`, `UiEngineState`, `UiContext`
* **多國語系與字典 (I18n)**：`SupportedLocale`, `LocaleLabelInfo`, `TranslationDictionary`, `TranslateFunction`, `LocaleChangeListener`, `LOCALE_MAP`, `DEFAULT_LOCALE`, `SUPPORTED_LOCALES`, `LOCALE_LABELS`, `DEFAULT_I18N_MESSAGES`, `validateI18nEngine`, `resolveLocalized`, `formatParams`
* **大腦與記憶**：`LLMMessage<TContent>`, `BrainCompressionOptions`, `MemoryData`, `MemoryAdapter`, `KnowledgeEntry`, `ChatLogItem`, `ParsedToolCall`, `ChatHistoryItem`, `MemoryInstance`, `PersonaProfile`, `CustomModeConfig`, `ModeMemoryBucket`, `MemoryClearTarget`, `PromptPlaceholder`, `DataFenceTag`, `PROMPT_PLACEHOLDER_MAP`, `DATA_FENCE_TAG_MAP`, `MEMORY_CLEAR_TARGET_MAP`, `CURRENT_MODE_MEMORY_VERSION`, `DEFAULT_ISOLATE_MODE_HISTORY`
* **AI Provider**：`AiProviderFetchOptionsFactory`, `AiProviderFetchPayloadFactory`, `AiProviderToolCallExtractor`, `AiProviderOptions`, `AiProviderEngine`
* **外觀與幾何座標**：`SkinModelUrlConfig`, `resolveSkinModelUrl`, `Skin2DConfig`, `Skin3DConfig`, `Skin3DCameraConfig`, `Skin3DModelConfig`, `Skin3DActionConfig`, `Skin3DGestureConfig`, `Renderer2D`, `Renderer3D`, `Point2D`, `Vector2Coord`, `Vector2Tuple`, `Vector2Input`, `Vector3Coord`, `Vector3Tuple`, `Vector3Input`, `Vector3Scale`
* **工具管理**：`ToolDefinition`, `ToolRouteCandidate`, `ToolExecutePayload`, `PendingToolState`, `ToolOfferInfo`, `ToolInputRequiredInfo`, `ToolAmbiguousInfo`, `ToolConfirmInfo`, `ToolCancelInfo`, `ToolExecuteInfo`, `ToolResultData`
* **可擴充字面量聯集**：`AvatarMode`, `Gender`, `FitMode`, `EngineMode`, `AutoContinueMode`, `ChatRole`, `ReasoningMode`, `ToolEventName`
* **動態解析型別**：`LocalizableOrResolver<T, C>`, `DynamicTextOrResolver<C>`, `AutoContinuePromptResolver`
* **事件 Payload 與推論**：`AutoContinueStartInfo`, `AutoContinueResumeInfo`, `AutoContinueEndInfo`, `ToolNotFoundErrorInfo`, `ToolErrorInfo`, `ToolOfferInfo`, `ToolInputRequiredInfo`, `ToolAmbiguousInfo`, `ToolConfirmInfo`, `ToolCancelInfo`, `ToolExecuteInfo`, `LlmLoadProgressInfo`, `ReasoningOptions`, `ReasoningStartInfo`, `ReasoningChunkInfo`, `ReasoningEndInfo`, `LlmOomFallbackInfo`

---

## 📚 實例 API 與方法 (AiAvatarWidget)

初始化完成後回傳的 `widget` 實例符合 `AiAvatarWidget` 介面：

```typescript
export interface AiAvatarWidget {
  readonly options: Readonly<AvatarBotOptions>;
  readonly modes: Readonly<Record<string, CustomModeConfig>>;
  readonly availableModes: string[];
  readonly isIframe: boolean;
  readonly container: HTMLElement;
  readonly uiDom: UiDom;
  readonly i18nEngine: I18nEngine;
  readonly brainEngine: BrainEngine | null;
  readonly speechEngine: SpeechEngine | null;
  readonly skinEngine: SkinEngine | null;
  readonly toolsEngine: ToolsEngine | null;

  // 互動方法
  handleUser(text?: string): Promise<void> | void;
  answerQuestion?(question: string): Promise<string | void>;
  applyEmotionFromText?(text: string): void;
  classifyEmotion?(text: string): string;
  playGesture(gestureName: string): Promise<void>;
  tap(): void;
  showMinimalEl(): void;
  hideMinimalEl(): void;

  // AI Provider 與自訂標頭
  readonly isAiProviderReady: boolean;
  pingAiProvider(fetchOptions?: RequestInit | null): Promise<boolean>;
  aiProviderHeaders: Readonly<Record<string, string>>;

  // 外觀與視口調整
  setSkin2d(config: Partial<Skin2DConfig>): void;
  setSkin3d(config: Partial<Skin3DConfig>): void;
  setFitMode(fitMode: FitMode): void;

  // 推薦問題控制
  setSuggestedQuestions(
    questions?: LocalizableOrResolver<string[]>,
    title?: LocalizableOrResolver<string>
  ): void;
  renderSuggestions(): void;

  // 響應式屬性
  avatarMode: AvatarMode;
  gender: Gender;
  locale: string;
  isMinimal: boolean;
  reasoning: ReasoningOptions; // 響應式推論模式設定（支援部分欄位合併更新；區隔唯讀 onReasoning* 輸出）
  enableMemory: boolean;
  isolateModeHistory: boolean;
  enableAiProvider: boolean;
  enableAutoContinue: boolean;
  maxAutoContinuations: number;
  autoContinueMode: AutoContinueMode;
  enableModelDrop: boolean;
  enableSkinModeToggle: boolean;
  readonly isSummarizing: boolean;
  resetFallback(): void;
}
```

### 🧠 大腦引擎實例介面 (`BrainEngine`)

透過 `widget.brainEngine` 存取，或獨立透過 `initBrainEngine` 初始化的認知推論核心實例：

```typescript
export interface BrainEngine {
  // 模式切換與推論能力設定
  avatarMode?: AvatarMode;
  modes: Record<string, unknown>;
  readonly availableModes: string[];
  enableMemory: boolean;
  enableAiProvider: boolean;
  preloadWebLLM: boolean;
  autoFallbackWebLLM: boolean;
  webLlmFallbackModel?: string | null | false;
  enableOomFallback?: boolean;
  enableAutoContinue: boolean;
  maxAutoContinuations: number;
  autoContinueMode: AutoContinueMode;

  // 響應式狀態 Getter（唯讀防護，由模組私有 WeakMap Store 管理）
  readonly isSummarizing: boolean;
  readonly fallbackIndex: number;
  readonly chatSeq: number;
  reasoning: ReasoningOptions;
  resetFallback(): void;

  // 模式專屬知識庫
  assistantKnowledge?: KnowledgeEntry[];
  assistantKnowledgeUrl?: string;
  companionKnowledge?: KnowledgeEntry[];
  companionKnowledgeUrl?: string;

  // 對話管理與認知方法
  addChatMessage(role: string, text: string, options?: AddChatMessageOptions): string;
  updateChatMessage(id: string, text: string, options?: UpdateChatMessageOptions): void;
  answerQuestion(question: string): Promise<string | void>;
  classifyEmotion(text: string): string;
  applyEmotionFromText(text: string): void;
  getWelcomeText(): string;
  buildLLMMessages(userPrompt?: string): Promise<Array<{ role: string; content: string }>>;
}
```

#### 私有 Store 響應式架構優勢
- **統一乾淨的 API 風格**：貫徹所有子引擎（`SkinEngine`、`SpeechEngine`、`I18nEngine`）之設計規範，大腦實例對外**不暴露 `.store`** 與 `setState`，徹底杜絕外部竄改背景記憶提煉互斥鎖（`isSummarizing`）的風險。
- **自動響應式廣播**：當背景記憶開始或結束滾動提煉時，內部 Store 會自動觸發 `onSummarizingChange(isSummarizing: boolean)` 事件回呼，利於 UI 即時展示「🧠 記憶整理中…」動態指示。
- **純淨統一 Options 傳參**：`updateChatMessage` 全面收斂為純 Options 物件簽名（`{ streaming, reasoning, reasoningTimeMs, reasoningStreaming, metadata }`），支援既有訊息中繼資料淺層合併與 fallback 自動透傳。
- **零後門方法**：徹底剷除過去帶底線的內部後門方法（`_setSummarizing`、`_advanceCompanionFallback`、`_nextChatSeq`），達成 100% 純淨的公開 API。

---

## 🌐 多語系支援 (i18n)

SDK 內建四大標準語系（`zh-TW`、`en-US`、`ja-JP`、`ko-KR`，預設字典匯總於 `DEFAULT_I18N_MESSAGES`，標籤定義於 `LOCALE_LABELS`），支援於運行時隨時切換介面語言與發音語系，亦支援獨立作為多語系引擎使用或動態擴充自訂語系：

### 1. 運行時切換語系與雙翻譯方法 (`t` / `translate`)

```typescript
// 1. 切換內建語系（亦可直接賦值 widget.i18nEngine.locale = 'en-US'）
widget.i18nEngine.setLocale('zh-TW'); // 繁體中文 (按鈕短標籤: '繁中')
widget.i18nEngine.setLocale('en-US'); // 英文     (按鈕短標籤: 'EN')
widget.i18nEngine.setLocale('ja-JP'); // 日文     (按鈕短標籤: 'JA')
widget.i18nEngine.setLocale('ko-KR'); // 韓文     (按鈕短標籤: 'KO')

// 2. 翻譯與參數插值（同時提供前端慣用簡寫 t() 與語意直觀全名 translate()）
const speedMsg = widget.i18nEngine.t('ui.speed.text', { rate: '1.2' });
const welcomeMsg = widget.i18nEngine.translate('brain.aiProvider.connected', { model: 'qwen2.5' });
```

### 2. 動態擴充自訂語系與深層字典合併 (`addMessages` & `localeLabels`)

若需擴充內建四語系以外的語系（例如簡體中文 `'zh-CN'` 或法文 `'fr-FR'`），或局部覆寫巢狀字典，`addMessages` 支援**遞迴深層合併（Deep Merge）**並可同時註冊語系顯示標籤：

```typescript
// 動態註冊簡體中文語系字典與按鈕顯示標籤 ({ label, shortLabel })
widget.i18nEngine.addMessages(
  'zh-CN',
  {
    'ui.history.title': '聊天记录',
    'ui.input.placeholder': '打字问我也可以…',
    'brain.thinking': '让我想想…'
  },
  { label: '简体中文', shortLabel: '简中' }
);

// 切換至新註冊之自訂語系
widget.i18nEngine.setLocale('zh-CN');
console.log(widget.i18nEngine.labels); // { label: '简体中文', shortLabel: '简中' }
```

### 3. 監聽語系變更：領域事件 (`onLocaleChange`) vs 狀態訂閱 (`subscribe`)

`I18nEngine` 將「領域事件回呼」與「`BaseStore` 狀態訂閱」清楚拆分：

```typescript
import { initI18nEngine } from '@ai-avatar-bot/sdk/i18n';

const i18n = initI18nEngine({
  locale: 'zh-TW',
  // 方式 A：領域事件回呼 (LocaleChangeListener) — 直接獲得 (newLocale, labels, prevLocale) 三參數
  onLocaleChange: (newLocale, labels, prevLocale) => {
    console.log(`語系由 ${prevLocale} 切換為 ${labels.label} (${labels.shortLabel} / ${newLocale})`);
  }
});

// 方式 B：標準 BaseStore 資料訂閱 — 嚴格對齊 (currentValue, previousValue) 二參數契約
const unsubscribe = i18n.subscribe('locale', (newLocale, prevLocale) => {
  console.log(`Store locale changed: ${prevLocale} -> ${newLocale}`);
});
```

---

## 🎨 CSS 狀態屬性與變數客製化 (`[css-is-*]` & CSS Custom Properties)

`@ai-avatar-bot/sdk/style.css` 內建 UI 顯隱與排版狀態統一由語意化 `[css-is-*]` 狀態屬性（`[css-is-minimal='true']`、`[css-is-open='true']`、`[css-is-show='true']`、`[css-is-hidden='true']`、`[css-is-active='true']`、`[css-is-close='true']`）與底線 `_` 命名之 CSS 變數驅動；當您未引入內建 CSS 時，內建防呆偵測機制會自動套用保底隱藏（若您的樣式表已隱藏或正在執行 CSS 轉場／動畫，則**零 inline style 侵入**；且 `#stage` 專屬避開 `display: none` 以保護 WebGL Live2D/VRM 畫布）：

| CSS 變數 | 預設值 | 用途說明 |
| :--- | :--- | :--- |
| `--stage_minimal_left` | `100vw` | `#stage[css-is-minimal='true']` 的水平偏移位置 |
| `--stage_minimal_opacity` | `0` | `#stage[css-is-minimal='true']` 的不透明度 |
| `--stage_minimal_transform` | `none` | `#stage[css-is-minimal='true']` 的變形效果（如 `scale(0.85)`） |
| `--stage_minimal_transition` | `none` | `#stage` 收合／展開時的轉場動畫 |
| `--stage_minimal_pointer_events` | `none` | `#stage[css-is-minimal='true']` 的滑鼠事件穿透控制 |
| `--stage_minimal_user_select` | `none` | `#stage[css-is-minimal='true']` 的文字選取控制 |
| `--minimal_display` | `flex` | `.aw-minimal[css-is-minimal='true']` 的顯示模式 |
| `--minimal_size` | `64px` | `.aw-minimal` 懸浮圓形按鈕的寬與高 |
| `--minimal_right` / `--minimal_bottom` | `2px` | `.aw-minimal` 距離右下角偏移量 |
| `--history_panel_display` | `flex` | `#history-panel[css-is-open='true']` 的顯示模式 |
| `--voice_live_display` | `flex` | `#voice-live[css-is-active='true']` 的顯示模式 |
| `--direct_warn_display` | `flex` | `#direct-warn[css-is-show='true']` 的顯示模式 |

> **2D/3D 外觀切換按鈕**：DOM ID 為 `#btn-skin-mode`，對應多語系無障礙鍵為 `ui.skinMode.ariaLabel`（與 `skinModeButtonEl`、`enableSkinModeToggle` 四層命名一致）。

---

## 📦 第三方資產與授權（請務必詳閱）

本套件之原始程式碼採用 **[MIT License](LICENSE)** 開源。然而本套件**引用與包含之第三方運行庫、範例模型與動作素材**各有其獨立授權，**不屬於本專案 MIT 授權之範疇**：

| 資產 / 依賴項目 | 授權協議 / 來源 | 商業與散布注意事項 |
| :--- | :--- | :--- |
| **Live2D Cubism Core** (`cubism.live2d.com`) | **Proprietary License** 專有授權 | **非開源**。透過官方 CDN 動態載入。若用於商業發布或打包散布，必須確保符合 Live2D 官方條款並取得合適之授權。 |
| **Haru 範例模型** (`2d-model/female/haru_greeter_t03.*`) | Live2D **Free Material License** | **僅供技術展示與測試使用**。不可直接用於商業產品部署。正式上線請替換為合法取得之 Live2D 模型。 |
| **Natori 範例模型** (`2d-model/male/natori_pro_t06.*`) | Live2D **Free Material License** | **僅供技術展示與測試使用**。不可直接用於商業產品部署。 |
| **初音未來 VRM 模型** (`3d-model/HatsuneMiku.vrm`) | **Piapro Character License (PCL)** | 角色 IP 屬於 Crypton Future Media, INC.。**嚴格限於非商業技術展示**，未經授權禁止商業營利。 |
| **洛克人 VRM 模型** (`3d-model/RockmanEXE.vrm`) | **Capcom Derivative Guidelines** | 遊戲 IP 屬於 CAPCOM CO., LTD.。**嚴格限於個人非商業技術展示使用**。 |
| **VRMA 動作庫** (`3d-model/vrma/*.vrma`) | **MIT / CC-BY 4.0** | 包含揮手再見 (goodbye)、鞠躬 (bow)、思考 (thinking)、張望 (look)、放鬆 (relax)、驚訝 (surprised)、登場 (appearing)、喜歡/讚 (liked)、等待 (waiting) 等動作。免費提供商業與個人使用。 |
| **Pixi.js / pixi-live2d-display** | **MIT License** | 開源 2D WebGL 渲染引擎與 Live2D 整合套件。 |
| **Three.js / @pixiv/three-vrm** | **MIT License** | 開源 3D WebGL 渲染器與 VRM 標準庫。 |
| **@mlc-ai/web-llm** (WebLLM) | **Apache-2.0** | 瀏覽器 WebGPU 端側模型推論引擎。 |

---

## 🧪 測試體系與品質保證 (Testing)

`@ai-avatar-bot/sdk` 擁有完整的自動化驗證體系，涵蓋型別檢查、單元演算法與 Playwright 端到端驗證：

```bash
# 1. 嚴格 TypeScript 編譯期型別檢查與 ESLint 規範檢查
yarn test:typecheck
yarn lint

# 2. 執行 Vitest 全量單元與跨引擎整合測試（涵蓋大腦推論、語音、外觀、工具、記憶、UI、Store、協調器）
yarn test:unit

# 3. Vitest 監聽與視覺化 UI 儀表板
yarn test:unit:watch
yarn test:unit:ui

# 4. 單元測試覆蓋率報告
yarn test:unit:coverage

# 5. Playwright E2E 雙軌測試（介面合約一致性與真實 WebGL 引擎測試）
yarn test:e2e:contract
yarn test:e2e:engine
yarn test:e2e

# 6. 建構 SDK 發行產物 (`dist/`)、獨立展示站 (`dist-demo/`) 與生產環境 Bundle 冒煙測試
yarn build
yarn build:demo
yarn test:smoke
```

---

## ⚠️ 風險與限制揭露

1. **TTS 語音服務與後端端點**：
   - 本套件為純前端 SDK。支援對接自建神經網路 TTS 端點（`ttsEndpoint`）或自動降級至瀏覽器原生 Web Speech API（`window.speechSynthesis`）。Monorepo 內附有可直接部署於 Node.js / Vercel Serverless Function 的參考實作（`shared/api/tts.ts` 與 `typescript/api/tts.ts`，內建來源白名單、速率限制、`createTtsHandler({ voiceFallbackMap, extraVoices })` 預設中立 `{}` 與 `TTS_ALLOWED_HOSTS` / `TTS_VOICE_FALLBACK_MAP` 環境變數覆寫，亦為線上展示站 `/api/tts` 實際運行之端點）。
2. **語音辨識 (STT) 雲端處理**：
   - 瀏覽器原生 Web Speech API（`webkitSpeechRecognition`）通常會將麥克風音訊上傳至瀏覽器廠商（如 Google）伺服器處理，非純本地辨識。
3. **WebLLM 顯卡硬體與下載門檻**：
   - 瀏覽器端 WebLLM 需 WebGPU 支援與充足的 GPU 顯存（初次需下載 1GB–5GB 模型權重）。相容性考量下可配置 `enableAiProvider: true` 對接遠端伺服器。
4. **專業領域知識免責**：
   - 內建知識庫僅供展示。若應用於法律、醫療、金融等高專業度場景，務必設定相應之法律免責聲明。

---

## 🔐 隱私與資料流向

| 功能模組 | 資料處理地點 / 目標 | 隱私與安全說明 |
| :--- | :--- | :--- |
| **語音辨識 (STT)** | 麥克風音訊 ➔ 瀏覽器廠商雲端 (例如 Google) | 音量分析為本機運算；識別文字回傳至前端。 |
| **語音合成 (TTS)** | 待讀文字 ➔ 自訂 `ttsEndpoint` 或本地瀏覽器 | 若使用原生語音則 100% 在本地合成。 |
| **WebLLM 本地大腦** | **100% 瀏覽器本地端 (WebGPU)** | 對話計算全程於瀏覽器記憶體中完成，不離開使用者設備。 |
| **AI Provider 雲端大腦**| 對話訊息 ➔ 您所設定之 `aiProviderBaseUrl` | 依據您的後端伺服器架構進行處理（例如本地 Ollama 或自建 API）。 |
| **對話記憶 (Memory)** | **100% 瀏覽器本地端** (`localStorage` / 自訂轉接器) | 儲存於使用者設備，不會主動上傳至任何伺服器。 |

---

## ❓ 常見問題 (FAQ)

### Q1: `@ai-avatar-bot/sdk` 與早期 `vanilla-js` 原型的關係與演進？
> **A:** 本專案早期曾以純 JavaScript（`vanilla-js`）進行多引擎架構驗證，在確認功能成熟健全後，該原型已於 Commit [`2e4cb12a4c689d8dc98a814211279ce0cb3ebf59`](https://github.com/archer102125220/ai-avatar-bot/commit/2e4cb12a4c689d8dc98a814211279ce0cb3ebf59)（Tag: `archive/vanilla-js-baseline`）完成階段性使命並封存歸檔。目前的 `@ai-avatar-bot/sdk` 為單一核心事實來源（Single Source of Truth），採用 100% 原生 TypeScript 撰寫，具備極致輕量化的模組核心、完善的型別約束與 Subpath 導出，且編譯出的標準 ESM/CJS/IIFE 產物可讓純 JavaScript 專案無縫直接使用。

### Q2: 是否能在無預設 UI（無頭模式 Headless）下使用？
> **A:** 可以！初始化時傳入 `isMinimal: true` 即可隱藏預設懸浮窗與氣泡，接著可完全使用 React、Vue、Svelte 繪製專屬介面，並透過 `widget.handleUser()` 及訂閱 `widget.speechEngine` 與之互動。

### Q3: 如何動態切換 2D (Live2D) 與 3D (VRM)？
> **A:** 可在初始化時設定 `startMode: '2d'` 或 `'3d'`，亦可在運行時透過 `widget.skinEngine.engineMode = '3d'` 即時切換。

---

## 🗺️ 未來架構演進待辦事項 (Future Architecture TODOs)

為避免本次 npm 發布前之重構範圍無限制蔓延（Scope Creep）並守護核心穩定性，以下架構演進決策正式列入後續維護追蹤清單：

### 📌 TODO 1：大腦雙軌 Store 輸出與獨立拆包領域解耦規格書（語音與外觀領域解耦）
- **規格書追蹤**：詳見 [領域中立化解耦規格書 (RFC)](./docs/TODO-1-DOMAIN-NEUTRAL-BRAIN-DECOUPLING.md)。
- **背景**：目前 `BrainEngine` 中剩餘的事件回呼（`onSpokenAudioPlayNow`、`onSpokenDisplayTextChange`、`onSpokenAudioTextChange`）仍借用語音引擎領域名詞，且當初為了讓「思考過程不發聲（僅顯示文字）」而衍生的 `spokenDisplayText` 誤放進了 `SpeechEngine` *(註：大腦層 `onEmotionChange` 已率先收斂為領域中立的 `onSentimentChange`，頂層 `AvatarBotOptions.onEmotionChange` 負責外觀層轉發)*。
- **未來規劃**：
  - **大腦雙軌 Store 源頭分流**：於 `BrainStoreState` 擴充 **`displayText`**（視覺顯示軌，含思考提示與串流文字，供 `UIEngine` 監聽）與 **`spokenText`**（語音發聲軌，僅含需朗讀之完句，供 `SpeechEngine` 監聽）。
  - **回呼純淨中立化**：於 `v1.0.0` 正式版前直接移除剩餘 `onSpoken*` 舊名，統一收斂為 `onDisplayTextChange` 與 `onSpokenTextChange`（連同已完成的 `onSentimentChange`）。

### ✅ TODO 2：多知識庫分層加權 RAG 檢索演算法（已落成 / Implemented）
- **落成成果**：
  - **分層雙軌架構**：完整支援跨模式通用知識庫（`knowledge` / `sharedKnowledge`）與各模式專屬庫（`assistantKnowledge`、`companionKnowledge` 及 `modes[customMode].knowledge`）。
  - **語意標籤與衝突裁決**：揚棄純數值 Magic Number 乘數，改採業界標準「語意標籤（`[${currentMode}模式專屬]` / `[通用知識]`）+ 階梯式槽位保護（專屬合格優先，通用滿額補齊）+ 系統提示詞衝突裁決原則」，確保端側小模型與雲端 LLM 都能精準掌握專屬知識的最高約束力。
  - **雙軌檢索控制**：支援 `knowledgeLimit`（候選條數上限，設為 `0` 時關閉檢索純自由推理）與 `knowledgeFilter: false`（跳過前端相似度過濾，整包資料原汁原味交由雲端 LLM 全權推論）。

### ✅ TODO 3：`updateChatMessage` 簽名最終統一收斂為純 Options 物件（已落成 / Implemented）
- **落成成果**：
  - **移除位置參數多載**：徹底移除舊版 6 個位置參數的多載宣告與 `@deprecated` 註解，根除大腦內部 `isOptionsObject` 分支判斷邏輯。
  - **唯一收斂純 Options 簽名**：大腦實例方法與獨立函式全面收斂為 `updateChatMessage(engine, id, text, options?: UpdateChatMessageOptions)`（支援 `streaming`、`reasoning`、`reasoningTimeMs`、`reasoningStreaming` 與 `metadata`）。
  - **中繼資料合併與 Fallback 透傳**：更新既有訊息時支援 `metadata` 淺層合併；找不到目標訊息 fallback 至 `addChatMessage` 時同步透傳中繼資料。
  - **全專案調用點與單元測試升級**：專案內部 11 處調用點與所有單元測試全數遷移為 Options 物件傳參。

### 📌 TODO 4：語音引擎跨領域狀態解耦與動態收集規格書（進行中 / Living RFC）
- **規格書追蹤**：詳見 [語音引擎跨領域解耦規格書 (RFC)](./docs/TODO-4-SPEECH-ENGINE-CLEAN-DECOUPLING.md)。
- **背景**：語音模組（`core/speech`）內部目前殘留了來自單體架構的大腦思考狀態（`isProcessing`）、UI 氣泡字幕（`spokenDisplayText` 與 6 秒計時器）、化身點擊防抖（`onTapTimer`）、賦值播放副作用（`spokenAudioText = ...`）以及與 `core/i18n` 重複的 `DEFAULT_STT_MESSAGES` 字典和 `setLocale` 語言標籤推導。
- **未來規劃**：
  - 將語音內部純淨化（死碼剔除、STT/TTS 內部現代化）作為先行重構範圍。
  - 跨領域項目設立為 TODO 4 動態收集看板，目前已陸續完成工具（Tools）、UI 介面與國際化（I18n）之跨領域邊界規格盤點（含消除 `DEFAULT_STT_MESSAGES` 與 `locales/*.ts` 的雙軌字典分裂、以及頂層 `onLocaleChange` 三重觸發問題）。
  - 最終在協調層（`core/orchestrator`）重構時與大腦 TODO 1、UI TODO 5 一併收網，徹底自 `SpeechEngine` 移除 `spokenDisplayText`、`spokenAudioText` 與語言標籤推導，達到 100% 純音訊核心架構。

### 📌 TODO 5：UI 介面引擎獨立反應式狀態庫與跨領域解耦規格書（UI 內部 Tier 1 & Tier 2 已完成 ✅ / 待跨引擎收網 📋）
- **規格書追蹤**：詳見 [UI 介面引擎反應式解耦規格書 (RFC)](./docs/TODO-5-UI-ENGINE-REACTIVE-STORE-DECOUPLING.md)。
- **背景**：UI 介面模組（`core/ui`）過去為全專案唯一缺乏專屬 `createBaseStore` 的模組；且過去大腦不發聲文字與 UI 按鈕視覺 Toast 皆繞道借用 `speechEngine.spokenDisplayText`。
- **階段成果與規劃**：
  - **UI 內部純淨化與 Store 化（已完成 ✅）**：
    - 將多位置參數之 `updateVoiceStatus`、`updateMicState`、`updateBubble`、`initSkinModeChangeButton` 全面收斂為純淨 Options 物件簽名（移除舊多載），刪除 `onTapTimer` 死屬性，並將 2D/3D 外觀切換按鈕四層命名統一收斂為 `skinModeButtonEl`、`#btn-skin-mode`、`enableSkinModeToggle` 與 `ui.skinMode.ariaLabel`。
    - 建立 `createUiStore`（`createBaseStore<UiEngineState>`），實作 UI 自主 6 秒 `bubbleTimer`（`DEFAULT_BUBBLE_DISMISS_MS` 集中於 `core/constants.ts`）與 `uiDom.toast()`，`events.ts` 與 `history.ts` 徹底脫離 `speechEngine.spokenDisplayText`，並遷移至 `playbackRate` 與 `consecutiveNoSpeechCount`。
    - 補齊 `@ai-avatar-bot/sdk/ui` 獨立子路徑匯出、`CustomEnginesConfig.ui` 整顆引擎取代支援、`initUi(container)` 自動建立預設 `#stage`、獨立自驅動 `isMinimal` / `isHistoryOpen` DOM 狀態同步（`[css-is-minimal]` / `[css-is-open]` ＋ `inert` ＋ 13 個底線 `_` CSS 變數），以及共用防呆樣式偵測／保底函式（`core/ui/utils.ts`）。
  - **跨引擎雙軌與大腦封裝收網（待與 TODO 1 & TODO 4 一併執行 📋）**：接上大腦視覺軌 `displayText` 訂閱、對齊 `langButtonEl` 顯示文字單一來源、補齊 5 處大腦狀態 i18n 字典，並改由大腦公開方法 `clearHistory()` 與狀態門面取代白箱存取 *(註：`isMuted` / `isContinuousSession`、`voiceLive.isActive` 與 `i18nEngine` 參數名對齊已於 TODO-7 階段六完成 ✅)*。

### 📌 TODO 6：跨引擎國際化字典單一事實來源（SSOT）與語系同步收網規格書（I18n 本體 Tier 1 已完成 ✅ / 待跨引擎收網 📋）
- **規格書追蹤**：詳見 [跨引擎國際化字典 SSOT 與語系同步規格書 (RFC)](./docs/TODO-6-I18N-DICTIONARY-SSOT-AND-LOCALE-SYNC.md)。
- **背景**：盤點 `core/i18n` 與五大子引擎連動時，發現 `core/i18n/locales/*.ts` 中有 21 個翻譯鍵（`speech.*` 8 鍵、`prompt.*` 8 鍵、`greeting.*` 3 鍵、`welcome.*` 2 鍵）因各子引擎內部另外硬編碼而淪為 0 引用死鍵；且 `subscribers.ts` 與 `speechEngine.setLocale()` 存在頂層 `onLocaleChange` 三重觸發與雙重 `setLocale` 呼叫。
- **階段成果與規劃**：
  - **I18n 本體純淨化與契約對齊（已完成 ✅）**：
    - 抽離獨立型別檔 `core/i18n/types.ts` 並新增 `validateI18nEngine()`；建立 `core/i18n/locales/index.ts` 將 `defaultLocales` 正名為 `DEFAULT_I18N_MESSAGES`，並於 `core/i18n/constants.ts` 與頂層 `core/constants.ts` 二次導出。
    - 拆分純 `BaseStore` 資料訂閱（`i18nEngine.subscribe('locale')` 對齊標準 2 參數 `(newLocale, prevLocale)`）與專屬領域事件 `onLocaleChange(newLocale, labels, prevLocale)`；保留 `t` 與 `translate` 雙方法。
    - 實作 `deepMergeDictionary` 深層字典合併與實例獨立 `localeLabels` 狀態（支援 `options.localeLabels` 與 `addMessages` 動態擴充標籤），移除與 `LOCALE_LABELS.shortLabel` 重複的 `'ui.lang.buttonText'`，將 `AvatarBotOptions.i18nMessages` 型別擴展為 `Record<string, TranslationDictionary>`，並將四語系 `ui.engine.ariaLabel` 正名為 `ui.skinMode.ariaLabel`。
  - **跨引擎字典 SSOT 與語系同步收網（待與 TODO 1、TODO 4、TODO 5 一併執行 📋）**：接通 21 個未引用死鍵、將各引擎剩餘硬編碼繁中字串（UI 大腦提示、STT 狀態、滾動摘要 Prompt、Tools 互動與驗證訊息）全面納管至 `locales/*.ts`，並消除頂層 `onLocaleChange` 三重觸發 *(註：`customEngines.i18n` 非同步工廠與 `validateI18nEngine` 驗證已於 TODO-7 階段四完成 ✅；`ui.skinMode.ariaLabel` 已於階段五完成 ✅)*。

### ✅ TODO 7：協調器 (`core/orchestrator`) 與共用層 (`core/constants`, `core/types`, `core/plugins`) 逐步重構追蹤清單（全六階段已完成 ✅）
- **規格書追蹤**：詳見 [協調器與共用層逐步檢視與重構追蹤清單](./docs/TODO-7-ORCHESTRATOR-AND-SHARED-CLEANUP.md) 與 [API 命名與設計規範](./docs/API_NAMING_CONVENTIONS.md)。
- **背景**：各子引擎本體重構完畢後，針對協調器與引擎外共用層進行全面盤點，分為六個階段逐步討論與收斂。
- **階段成果與規劃**：
  - **階段一：共用常數與型別層收斂（已完成 ✅）**：
    - 將所有常數衍生共用型別統一收斂至 `core/types.ts` 作為唯一真實來源（SSOT），並於 `core/constants.ts` 頂部集中二次導出（消除 `core/index.ts` 的 `export *` 同名衝突，並補齊 `MemoryClearTarget` 的 `| (string & {})` 彈性提示）。
    - 移除語意模糊的 `DEFAULT_MODEL_URL`、舊縮寫 `EMO_TARGET_MAP` 與 `DEFAULT_REASONING_CONFIG`；補齊與 `DEFAULT_VRM_URL` 對稱的 `DEFAULT_LIVE2D_URL`，並為 4 組跨領域友善常數別名（`DEFAULT_LIVE2D_URL`、`DEFAULT_VRM_URL`、`FINISH_REASON_MAP`、`BRAIN_FALLBACK_TYPE_MAP`）建立完整 JSDoc `@remarks` 與 README 對照表。
    - 自 `AiAvatarWidget` 與 `BrainEngine` 執行期實例移除重複掛載的別名 Getter（`BRAIN_FALLBACK_TYPE_MAP`、`FINISH_REASON_MAP`），並將 2D/3D 外觀模式切換開關由 `DEFAULT_ENABLE_ENGINE_TOGGLE` / `enableEngineToggle` / `isSkinModeToggleEnabled` 全面統一為 `DEFAULT_ENABLE_SKIN_MODE_TOGGLE` 與 `enableSkinModeToggle`。
  - **階段二：頂層初始化參數 `AvatarBotOptions` 清理與事件回呼對齊（已完成 ✅）**：
    - 自 `AvatarBotOptions`、`AiAvatarWidget`、`setupBrainEngine` 及 `BrainEngine` 實例同步移除 WebLLM 舊別名（`llmModel`、`llmFallbackModel`），全套件統一為 `webLlmModel` 與 `webLlmFallbackModel`。
    - 移除冗餘的 `allowModelDrop` 別名，並將 `NormalizedOptionsResult.isModelDropEnabled` 一併正名為 `enableModelDrop`（全層級單一名稱貫穿）；移除 0 引用舊型別別名 `SpeechEngineSetting`。
    - 修補頂層漏接與強型別：補齊 `isolateModeHistory` 完整響應式鏈路（`options` ➔ `rootStore` ➔ `setupBrainEngine` ➔ `widget` ➔ `subscribers`）、補齊 `localeLabels` 並轉發至 `i18nEngine`、補宣告 `onTapAvatar(widget)`，並將 `emotionToolsOptions` 強型別化為 `EmotionToolsPluginOptions`。
    - 確立模式 A 三段式語音生命週期（`onSpeakStart` 初次開口 1 次 ➔ `onSpeaking` 逐句連續播報 ➔ `onSpeakEnd` 全部結束 1 次），將其餘語音與語系回呼正名為 `onMicStateChange`、`onVoiceStatusChange` 與 `onLocaleChange`，並將 `AvatarBotOptions` 與 `BrainEngine` 的 `onAddChatMessage` / `onUpdateChatMessage` 統一收斂為單一 `(item: ChatLogItem) => void` 簽名（移除 `fn.length > 1` 參數個數嗅探）。
  - **階段三：控制器實例 `AiAvatarWidget` 與 `rootStore` 淨化重構（已完成 ✅）**：
    - 移除 `AiAvatarWidget` 上 11 個冗餘唯讀設定／回呼代理 Getter（`onLlmOomFallback`、`onAiProviderConnecting/Connected/Error`、`onReasoningStart/Chunk/End`、`onStreamChunk`、`webLlmFallbackModel`、`enableOomFallback`、`reasoning`），並全面移除 `AiAvatarWidget`（11 個）與 `BrainEngine`（8 個）執行期實例上的大寫靜態常數 Getter（降低實作 `customEngines.brain` 門檻，六大子引擎與協調器統一由 `@ai-avatar-bot/sdk/constants` 匯入常數）。
    - 修補 `options.onError` 漏綁定，並將 `onReady`、`onMinimalTrigger` 與 `onError` 提前至 `createAvatarWidget()` 建立實例時立即綁定（確保子引擎與 `customEngines.*` 初始化期間皆可觸發）；同步將 `AiAvatarWidget.onMinimalTrigger` 第二參數收緊為 `AiAvatarWidget`。
    - 消除 `widget.ts` 9 個大腦設定 Setter 的雙重賦值，統一由 `rootStore` 單向驅動並於 `subscribers.ts` 加上寫入前相等性守衛、於 `widget.ts` 加上 `customEngines.brain` 偏離補寫防卡死守衛；補齊 `enableModelDrop` 與 `enableSkinModeToggle`（含 Headless UI DOM 守衛）訂閱；停止在 `suggested*` Setter 覆寫 `widget.options` 快照。
    - 將 `isMinimal` 納入 `rootStore`（`AvatarBotStoreState`），於 `subscribers.ts` 建立帶相等性守衛之 `rootStore ⇄ uiDom.isMinimal` 雙向安全橋接（完整相容 `customEngines.ui` / Headless UI、`isIframe` 與首次初始化回呼）。
  - **階段四：協調器內部管線、工廠、內建表情／動作插件拆分與語音性別同步修復（已完成 ✅）**：
    - 將 `setupBrainEngine` 內 `brainOptions` 強型別化為 `BrainEngineOptions`（同步對齊 `BrainEngineOptions` 聯集型別），修復 `onLlmOomFallback` 二次包裹 `failedModel` 之 Bug，移除 13 處解構自我預設冗餘與隱藏 `options.brain?.compression`；移除 `onReasoningChunk` / `onReasoningEnd` 多餘拆解位置參數並同步更新 `example/demo.ts`。
    - 統一六大引擎工廠至 `engine-factory.ts`：四大核心引擎（`brain`、`speech`、`tools`、`skin`）工廠對稱傳入 `(engineOptions, widget)`（補齊 `customEngines.skin` 完整 `SkinEngineOptions`）、將 `setupToolsEngine` 改為 `async`、新增 `async setupI18nEngine`（接入 `validateI18nEngine` 降級保護並維持 `normalizeOptions` 純同步）與 `async setupUiEngine`（`try/catch` 與 Headless 安全降級保護）；其餘插槽（`tts`/`stt`/`ui`/`i18n`）之整合實例注入規劃另建 [TODO-8](./docs/TODO-8-CUSTOM-ENGINES-CONTEXT-INJECTION.md) 追蹤。
    - 移除 `StreamSpeechState.buf` 雙緩衝、`pipeline-stream.ts` 改用 `@ai-avatar-bot/sdk/speech` 頂層純函式 `drainSentences()` 並徹底移除 `@deprecated SpeechEngine.drainSentences` 實例方法；協調器內部全面統一為 `AvatarBotStore` 與 `GetEnginesFn`。
    - 修復非串流（`emitAnswer` / 例外）路徑下 `skinEngine.gestureName = 'thinking'` 與靜音／異常 `speechEngine.isProcessing` 未歸位問題。
    - 將臉部表情與肢體動作徹底拆分為獨立純淨插件：淨化 `DEFAULT_SUPPORTED_EMOTIONS`（7 個純臉部表情）與 `createEmotionToolsPlugin`（`express_emotion` ➔ `setEmotion`）；新增 `DEFAULT_SUPPORTED_GESTURES`（6 個動作）、`DEFAULT_GESTURE_TOOL_NAME`（`'play_gesture'`）、`createGestureToolsPlugin`（`play_gesture` ➔ `await playGesture` 含容錯）及頂層 `enableGestureTools` / `gestureToolsOptions`。
    - 修復動態切換性別與語系時 Neural TTS 音色未連動切換 Bug：擴充 `localeVoice(locale, gender)` 支援四語系男女音色、修復 `tts.setGender` / `tts.setLocale` 與 `speechEngine.neuralVoice` 同步，並於 `normalizeOptions` 依 `speechGender || gender` 與初始 `locale` 推導初始音色。
    - 補齊跨引擎整合測試套件（`test/unit/orchestrator/integration.test.ts`，涵蓋串流 `<think>` 雙軌推論、非串流檢索與靜音歸位、表情／動作工具雙通道、`avatarMode` 動態切換及子引擎性別覆寫優先權等 5 條貫穿鏈路），並同步修復驗證期間發現的 3 項模式切換接縫問題：修正 `isolateModeHistory: true` 下 `brainEngine.chatLog` 跨模式洩漏、補齊 `CustomModeConfig` 與 `renderSuggestions()` 對 `modes[mode].suggestedQuestions` / `suggestedTitle` 的支援，以及於 `subscribers.ts` 補齊切回無專屬 `voice` 模式時的原語音還原機制。
  - **階段五：跨引擎規格書總對帳、無障礙鍵／ID 正名與全專案 UI 狀態屬性／CSS 保底收斂（已完成 ✅）**：
    - 完成 4 份跨引擎規格書（`TODO-1` / `TODO-4` / `TODO-5` / `TODO-6`）與 `TODO-7` 全面對帳，校正全文行號錨點、統一 `onLocaleChange` 事件敘述、補齊階段四 `4.8` 跨引擎修復紀錄並串聯 `TODO-8`。
    - 將 2D/3D 外觀切換按鈕無障礙鍵與 DOM ID 正名為 `ui.skinMode.ariaLabel`（四語系同步）與 `#btn-skin-mode`，達成與 `skinModeButtonEl`、`enableSkinModeToggle` 四層一致。
    - 於 `core/ui/utils.ts` 建立共用防呆樣式偵測與保底函式（`isElementHiddenByStyle`、`applyHiddenFallback`、`applyOpacityHiddenFallback`、`applyStageMinimalFallback`）：有 CSS 隱藏或進行中轉場動畫時零 inline style 侵入，無 CSS 時自動保底，且 `#stage` 專屬避開 `display: none` 保護 WebGL 畫布。
    - 落實獨立 `UiEngine` 自驅動 `isMinimal`（`[css-is-minimal]` ＋ `inert`）與 `isHistoryOpen`（`[css-is-open]` ＋ `inert` ＋ `aria-expanded`，修復 `onSetHistoryOpen` Store 失步），重構 `widget.showMinimalEl()` / `hideMinimalEl()`，統一收斂全 `core/` 顯隱元素（`suggestionsEl`、`bubbleEl`、`skinModeButtonEl`、`voiceLiveEl`、`directWarnEl`），並於 `style/style.scss` 開放 13 個底線 `_` 命名 CSS 變數。
  - **階段六：全套件跨引擎參數、狀態與介面屬性命名一致性總體檢與 Bug 修復（已完成 ✅）**：
    - 新增持久化規範文件 [`docs/API_NAMING_CONVENTIONS.md`](./docs/API_NAMING_CONVENTIONS.md)，明定布林四層邊界、頂層／子模組雙層前綴規則、`<domain>Engine` 零例外命名、內部變數 `resolved*` vs `safe*` 慣例、`*Options` / `*Config` / `*Params` 後綴分工以及 5 組刻意保留之事件命名（ADR）。
    - **外觀引擎 (`core/skin`)**：`SkinEngine.switching` ➔ `isSwitching: boolean`、`Skin3DActionOption` / `Skin3DGestureOption` ➔ `Skin3DActionConfig` / `Skin3DGestureConfig`、`onGesture` ➔ `onGestureStart`，並移除 0 引用別名 `VRMSettings`。
    - **語音引擎 (`core/speech`)**：全面正名為 `isContinuousSession`（搭配 `STTEngineOptions.getContinuousSession`）與 `isMuted`，並清倉全部 16 處 `@deprecated` 舊別名。
    - **大腦引擎 (`core/brain`)**：將獨立 `AiProviderOptions` 與 `LLMEngineOptions` 全面收斂為純淨無前綴欄位（同步修復 `initAiProvider` 中 `model` / `maxTokens` / `isStream` 被預設值覆蓋之 3 個 Bug 並補齊回歸測試）；正名 `AiProviderEngine.isReady`、`LLMEngine.isSupported`、`BrainEngineOptions.webLlmIsStream`、`*FetchOptions*`、`onChatHistoryChange`、`onSummaryUpdate`，並移除最後 2 處 `@deprecated` 舊別名。
    - **UI 與協調器 (`core/ui`, `core/orchestrator`)**：正名 `UiVoiceLiveState.isActive`、`VoiceStatusOptions.i18nEngine` / `MicStateOptions.i18nEngine`，對齊 `NormalizedOptionsResult`（`isMinimal` / `gender` / `neuralVoice` / `avatarMode`）與 `SetupSpeechParams.neuralVoice`；頂層補齊透傳 `webLlmIsStream`、`aiProviderChatUrl`、`onStreamStart`、`onGestureStart/End/Error`、`onModelChangeError`，並修復 `onVrmFileChangeSuccess(vrmUrl)` 與 `onModelChangeEnd(renderer, newMode)` 參數漏傳 Bug。
  - **協調器二次複檢收斂與 `TODO-8` 全 8 插槽整合實例注入（已完成 ✅ — [TODO-8](./docs/TODO-8-CUSTOM-ENGINES-CONTEXT-INJECTION.md)）**：
    - `AiAvatarWidget.hiddenMinimalEl()` 正名為 `hideMinimalEl()`、`widget.playGesture` 改回傳 `Promise<void>`；精準化 `AvatarBotOptions`（`onMinimalTrigger`、`welcomeText*`、`greeting*`、`companionFallback`、`aiProviderResponseFormat`）與 `CustomModeConfig.greeting` 型別，並修正 `interaction.ts` 兩處韓文漢字錯字。
    - 打通 `widget.reasoning`（`ReasoningOptions`）全鏈路響應式資料驅動（共用 `normalizeReasoningOptions` 支援部分欄位合併、`rootStore.subscribe('reasoning')`、`pipeline-stream.ts` 動態讀取 `showThinkingInBubble`、`ai-provider.ts` & `web-llm.ts` 動態讀取 `brain.reasoning`）。
    - 修復 `onBrainFallback` `this === widget` 綁定、補齊啟動時 `modes[avatarMode].voice` 優先套用與切回基準音色還原、將 `widget.onError` 擴展覆蓋所有子引擎錯誤（含未傳 `options.onToolError` 時的條件式 fallback），並於 `pipeline-stream.ts` 實作跨打包器安全之非生產環境 `console.warn`（搭配 `vite.iife.config.ts` 顯式 `define`）。
    - 完成 `TODO-8` 全 8 個 `CustomEnginesConfig` 插槽：`tts`/`stt` 薄轉接器傳入 `(options, widget)`、`ui` 調整啟動時序於第 4 參數傳入完整 `widget`、`i18n` 補上選填 `CustomI18nContext`（`{ getWidget }`）；並於 `docs/API_NAMING_CONVENTIONS.md` §5 補錄知識庫 3 組雙別名 ADR 與 `reasoning` 設定／輸出語意區隔。
  - **正式版前協調器終檢、子引擎獨立運作與部分取代強化（2026-12-15 ✅）**：
    - `llmMaxTokens` 正名為 `webLlmMaxTokens`；移除冗餘 `widget.setAiProviderHeaders()`（統一使用 `widget.aiProviderHeaders = ...`）；以三層同構 `FallbackResponseConfig`（`modes[mode].fallback` ➔ `assistantFallback`/`companionFallback` ➔ 通用 `fallback` ➔ 內建多語預設）搭配不重複抽取 `fallbackIndex` 與 `resetFallback()` 取代死參數 `*FallbackContext`；收緊 `widget.playGesture`、`widget.tap` 與 `AvatarBotStoreState.reasoning` 為必填。
    - 確立情緒雙層分工：大腦全面收斂為領域中立的 `onSentimentChange`，頂層 `AvatarBotOptions` 補齊 `onEmotionChange`、`onInterrupt`、`onLlmChatting`、`onLlmStreamChatting`、`onAiProviderChatting` 與 `onAiProviderStreamChatting` 透傳。
    - 補齊子引擎單獨運作（`initBrainEngine` 內建 `reasoning` 正規化與部分合併、`initDefaultTTSEngine` / `initSpeechEngine` 自動依 `(locale, gender)` 推導 `neuralVoice`、`setHistoryOpen`/`renderHistory` 容錯）與 `customEngines.*` 全插槽部分取代防護（Headless `ui`、精簡 `speech`、無 `subscribe` 之 `tts`、`tools`/`brain` 守衛，納入整合測試 Chain 7）。
    - 抽離零依賴內部工具 `core/utils.ts`（`isNonProductionEnv()`），對 `NormalizedOptionsResult.options` 導入編譯期白名單 `KNOWN_AVATAR_BOT_OPTION_KEYS`（非生產環境輸出 `console.warn`）＋ `Object.freeze()`，移除 `core/orchestrator/types.ts` 重複常數值匯出，共用 `notifyWidgetError()` 並修復過期 `speechEngine` 捕獲競態。
    - **二次安全網覆檢補完（2026-12-17 ✅）**：修復 `autoContinuePrompt` 與 `welcomeText*`（含獨立 `initBrainEngine()`）傳入多語系字典物件被靜默丟棄之 Bug；收緊 `AiAvatarWidget.isIframe`（`readonly`）與 9 個工具事件回呼（`widget: AiAvatarWidget`）；暴露 `AiAvatarWidget.readonly modes` 並補齊 `subscribers.ts` 與 `onVrmFileChangeSuccess` 之 Headless UI 動態 DOM 守衛（納入整合測試 Chain 8）；對稱新增 `webLlmTemperature`（`DEFAULT_LLM_TEMPERATURE = 0.6`）與 `aiProviderTemperature?: number | false`（`DEFAULT_AI_PROVIDER_TEMPERATURE = 0.4`，`false` 顯式省略 payload 中 `temperature` 欄位）。
    - **三輪安全網深度覆檢與部分取代邊界強化（2026-12-18 ✅）**：三引擎（`Brain` / `Speech` / `Skin`）統一收斂為單一 `gender` 選項（移除歷史 `SpeechEngineOptions.getGender`）；對齊 `widget.modes`（按需合併保留原參考）、`widget.availableModes` 與預建大腦 `avatarMode` 雙向承接；保護 Class 實例型自訂大腦方法之 `this` 綁定（`classifyEmotion`/`applyEmotionFromText`/`answerQuestion`）；強化 `rootStore.aiProviderStatus` SSOT 交接同步與 `pingAiProvider()` 三態（停用歸位 `idle` 不誤寫 `error`）及 `aiProviderHeaders` fallback；補齊 `toolsEngine.tools` 過濾正規化退回、`setupSpeechEngine` 優先呼叫 `uiDom.updateBubble()`、同步 `onModelChangeEnd` 與預建 `skin` `onReady` 收尾、`ttsEngine.getState()?.speakSeq` 有限數字防護、獨立 `bindUiEvent` `isMinimal` 同步、獨立 `initBrainEngine({ i18nEngine })` 語系繼承，以及基於 ES6 `Reflect.set` 之 `assignPropertySafely()` 保護凍結／嚴格 Proxy 物件（納入整合測試 Chain 9；**44 / 44** 測試檔、**795 / 795** 單元測試全綠通過）。
    - **四輪安全網深度覆檢、單邊 `tts`/`stt` 強化與預建實例交接契約定案（2026-12-22 ✅）**：`TapAvatarParams`/`UserPipelineParams`/`StreamPipelineParams` 統一收斂為必填 `getWidget` 並對齊 `AvatarBotOptions.onModelChangeEnd`（`newMode?: EngineMode`）透傳 `resolvedMode`；獨立 `normalizeOptions()` 針對 `customEngines.i18n` 補上 `try/catch`、`validateI18nEngine` 驗證與 `async` 工廠偵測降級；最小 `customEngines.tools` 缺 `executeToolDirectly` 時自動退回執行 `targetTool.execute`；修復 `setHistoryOpen` 無 `bubbleEl` 漏渲染並將 `onSetHistoryOpen` 統一復用 `setHistoryOpen`；`pipeline-stream.ts` 串流語音哨兵改為 `number | null`（支援自訂 `beginSpeech()` 回傳 `0`）；全量以 `assignPropertySafely()` 保護 `core/speech/index.ts` 與 `core/orchestrator/` 全部子引擎屬性寫入；補齊單邊 `tts`/`stt` 強化（`isListening` 雙軌同步進 `speechEngine.store`、`ttsEngine.getState()?.neuralVoice` 選用鏈防護、`sttEngine.startListening()` 非同步拒絕捕捉）；`SkinEngine.computeMouth` 改為可讀寫屬性（未設定回傳 `undefined`），並為預建 `skin` 補齊 `#stage` `<canvas>` 點擊委派與條件式 `computeMouth` 自動補接（絕不自動呼叫 `setGender()`），同時對預建 `brain`/`speech`/`tts`/`stt` 安全同步顯式 `locale`/`*Gender`；統一全 `core/` `GENDER_MAP` 成員檢查並清理 `core/skin/resolver.ts` 變數命名（納入整合測試 Chain 10；**44 / 44** 測試檔、**807 / 807** 單元測試全綠通過）。
    - **五輪安全網深度覆檢：語音子引擎彈性、外觀性別 URL 保護、`LOCALE_MAP` SSOT 與可配置 `/api/tts` 降級（2026-12-24 ✅）**：建立並導出 `LOCALE_MAP`（`ZH_TW`/`EN_US`/`JA_JP`/`KO_KR`）統一全 `core/` 語系常數單一來源；收緊 `STTEngine.locale` / `SpeechEngine.locale` / `SpeechEngine.gender` 為 `readonly`、`TTSEngine.preloadAudio?` 改選填、`SpeechEngineOptions.customEngines.stt/tts` 補 `| null`、`drainSentences` 收斂為 `{ sentenceBuffer: string }`（移除舊欄位 `buf?`）並清理重複 export；新增三層同構 `NeuralVoiceConfig`（字串／JSON／解析函式）、`ttsFetchAudio`、`ttsPlaybackRate`、`isMuted`（含啟動 UI 按鈕同步與 `modes[mode].voice` 共存）、空 `ttsEndpoint: ''` 純瀏覽器模式免發 `fetch`、動態 `ttsEndpoint` 重置 `neuralDisabled`、串流 `assistantSpeechStartedAt` Barge-in 防回音修正、自訂語系 `loadVoice` 動態匹配與 `widget.locale` 非生產環境警告；`tts.ts` / `stt.ts` 對稱開放執行期回呼 `get`/`set`，`initSpeechEngine` 新增預建 `tts`/`stt` 反向狀態同步、`WeakMap` 防 SPA 重掛載重複包裝自動串接與極簡預建 TTS `subscribe('isSpeaking')` 保底，並暴露唯讀 `speechEngine.ttsEngine` / `sttEngine`；新增 `SkinModelUrlConfig`（單一字串保護不重載或 `{ female?, male? }` JSON）與 `setGender()` 同性別早退、`subscribers.ts` 升級為 3 條衍生 Selector 訂閱零多餘生命週期、確立三引擎零例外預建性別交接（`brainGender`/`speechGender`/`skinGender`）、明確區分 `customEngines.tools` 工廠函式型（保留過濾清單）vs 預建實例型（補併缺漏 `initialTools`）、精簡無 `subscribe` 之 `customEngines.speech` 連動 `skinEngine.setIsSpeaking`、`WeakMap` 去重 SPA 點擊委派、預建 `i18n` 顯式 `options.locale` 同步、`core/ui` 全量 `assignPropertySafely` 凍結防護，以及 Monorepo 示範後端 `/api/tts`（`shared/api/tts.ts` 導出 `createTtsHandler({ voiceFallbackMap, extraVoices })` 預設中立 `{}` ＋ `TTS_VOICE_FALLBACK_MAP` 環境變數覆寫，DEMO 入口 `typescript/api/tts.ts` 顯式啟用 `zh-TW-YunJheNeural -> zh-CN-YunxiNeural` 降級因應 2026-12-23 微軟 Edge TTS 上游斷線事件）（更新 Chain 10D 並新增 Chain 11 `11A`–`11E`；**44 / 44** 測試檔、**822 / 822** 單元測試全綠通過）。

### 📌 待完成功能：正在動作中的事件與狀態實作 (`SkinEngine`)
- **背景**：目前 `onGestureStart` / `onGestureEnd` 僅包覆動作派發流程，尚未即時回報動作播放進度或對齊動畫實際播完時點。
- **後續規劃**：
  - 於 `SkinEngineState` 補齊動作播放中狀態（如 `isPlayingGesture: boolean`、`activeGesture: string | null`）。
  - 擴充正在動作中的進度事件（如 `onGestureProgress`），並將 `onGestureEnd` 精準對齊至 3D Three.js `AnimationMixer` `finished` 事件與 2D Live2D 動作實際播完事件。

---

## 🤝 鳴謝與原作者 (Credits)

本套件的架構與核心靈感源自於原作者 **[YuriCrystal](https://github.com/YuriCrystal)** 的開源專案 [ai-avatar-bot](https://github.com/YuriCrystal/ai-avatar-bot)。

感謝原作者在 Web 數位人互動、Live2D/VRM 整合、WebGPU 端側推論以及語音對嘴設計上的開創性探索與開源貢獻！

---

## 📝 授權條款 (License)

本專案自有原始程式碼採用 **[MIT License](LICENSE)** 開源。
