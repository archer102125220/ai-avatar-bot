# AI Avatar Bot

[![npm @beta](https://img.shields.io/npm/v/@ai-avatar-bot/sdk/beta.svg?label=npm%20%40beta)](https://www.npmjs.com/package/@ai-avatar-bot/sdk)
[![Beta Live Demo](https://img.shields.io/badge/demo-SDK%20Beta%20(Vercel)-000000?logo=vercel)](https://ai-avatar-bot-sdk-demo-beta.vercel.app)
[![Classic Demo](https://img.shields.io/badge/demo-Classic%20Iframe-000000?logo=vercel)](https://ai-avatar-bot-iframe-demo.vercel.app)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

繁體中文 | [English](./README.md)

> [!IMPORTANT]
> **🚧 公開預覽版公告 (`@ai-avatar-bot/sdk@beta`)**：旗艦原生 TypeScript SDK 現已於 npm 發布**公開 Beta 測試版** (`v1.0.0-beta.x`)，並持續推進 `v1.0.0` 正式版前的[大腦領域中立化解耦重構](./typescript/docs/TODO-1-DOMAIN-NEUTRAL-BRAIN-DECOUPLING.md)。關於五階分支治理、CI/CD 路徑過濾與正式版畢業 SOP，請參閱 [CONTRIBUTING.md](./CONTRIBUTING.md) 與 [NPM 與 Vercel 部署實戰教學手冊](./docs/NPM_AND_VERCEL_DEPLOYMENT_GUIDE.md)。

> 輕量、模組化、可擴充的網頁端 AI 虛擬數位人（2D Live2D / 3D VRM）互動 SDK 專案生態系。

本專案源自於 [YuriCrystal/ai-avatar-bot](https://github.com/YuriCrystal/ai-avatar-bot) 的開源探索，經大規模模組化拆分、架構重構與工程化規範，旨在打造一套可發布至 npm 的現代化 Web AI 虛擬人套件生態。

---

## 📑 目錄

- [📦 套件矩陣與版本導覽](#-套件矩陣與版本導覽)
- [📜 歷史演進與封存說明 (History & Archive)](#-歷史演進與封存說明-history--archive)
- [🌟 核心架構與多引擎設計](#-核心架構與多引擎設計)
- [🚀 快速開始](#-快速開始)
- [🛠️ Monorepo 開發指令](#️-monorepo-開發指令)
- [🗺️ 開發藍圖 (Roadmap)](#️-開發藍圖-roadmap)
- [🤝 鳴謝與原作者 (Credits)](#-鳴謝與原作者-credits)
- [📦 第三方資產與授權 (License)](#-第三方資產與授權-license)

---

## 📦 套件矩陣與版本導覽

本 Monorepo 依據不同使用場景與技術棧，規劃並拆分為多個獨立的子專案包。核心 SDK 採用 **100% 原生 TypeScript** 打造（發布產物涵蓋 ESM、CJS 與 IIFE，同時完美支援 TypeScript 與純 JavaScript 專案）：

| 套件目錄 | NPM 套件名稱 | CI/CD 與發布策略 | 線上展示站 (Vercel Demo) | 定位與特點說明 | 快速連結 |
| :--- | :--- | :---: | :--- | :--- | :---: |
| [`/typescript`](./typescript) | **`@ai-avatar-bot/sdk`** | ✅ 全量 CI + 自動 CD (`@beta` / `@latest`) | [Beta 試玩站 (Live)](https://ai-avatar-bot-sdk-demo-beta.vercel.app)<br>[正式站 (`main`)](https://ai-avatar-bot-sdk-demo.vercel.app) | **100% 原生 TypeScript 旗艦核心 SDK**。支援 Subpath 按需導出 (`/brain`, `/skin` 等)、ESM/IIFE 雙 CDN 構建、可選 Peer 依賴極致輕量化核心、Serverless Edge 神經語音 `/api/tts` 展示整合、CLI 資產同步工具與 6+ 框架外掛。 | [📄 詳細文件](./typescript/README_ZH.md) |
| [`/iframe`](./iframe) | ❌ **不發布 NPM** | ❌ **不跑 CI/CD**（純 Demo） | [經典展示站](https://ai-avatar-bot-iframe-demo.vercel.app) | **經典純 Demo 靜態與 Serverless 部署**。保留原作者經典 Iframe 與 `embed.js` 一行腳本嵌入設計，作為歷史演進與極致 DOM/CSS 隔離展示。 | [📄 詳細文件](./iframe/README.md) |
| [`/vue`](./vue) | **`@ai-avatar-bot/vue`** | 🚧 進行中 | `ai-avatar-bot-vue-demo` | 針對 **Vue 3** 封裝的專屬元件庫。提供 `<AiAvatarBot />` 元件與 `useAvatar` 組合式函式 (Composables)。 | [📁 原始碼](./vue) |
| [`/react`](./react) | **`@ai-avatar-bot/react`** | 🚧 進行中 | `ai-avatar-bot-react-demo` | 針對 **React 18 / 19** 封裝的專屬元件庫。提供 `<AiAvatarBot />` 元件與 `useAvatar` Hooks。 | [📁 原始碼](./react) |

---

## 📜 歷史演進與封存說明 (History & Archive)

本專案早期以 JavaScript 原型進行模組化驗證（目錄 `/vanilla-js`），在完成多引擎架構、記憶壓縮、Tool Call 與跨框架構建驗證後，已全面重構並升級為原生 TypeScript 核心（`/typescript`）。

- **原 Vanilla JS 原型封存基準點**：
  - **Git Commit ID**：[`2e4cb12a4c689d8dc98a814211279ce0cb3ebf59`](https://github.com/archer102125220/ai-avatar-bot/commit/2e4cb12a4c689d8dc98a814211279ce0cb3ebf59)
  - **Git Tag**：`archive/vanilla-js-baseline`
- **現行維護政策**：
  - 原 `package/vanilla-js` 目錄已正式封存並從工作區移除，由 `/typescript` 承接為單一事實來源 (Single Source of Truth)。
  - 純 JavaScript 專案請直接引用由 TypeScript 編譯出的 ESM / CJS / IIFE 產物，或參考 [`examples/vanilla-js`](./examples/vanilla-js) 範例。

---

## 🌟 核心架構與多引擎設計

整個 SDK 採用高度解耦的「多引擎驅動架構」，支援自訂替換底層實作或透過無頭模式（Headless Mode）接管介面：

```text
┌──────────────────────────────────────────────────────────────┐
│                       AiAvatarWidget                         │
├──────────────┬──────────────┬──────────────┬─────────────────┤
│ 🧠 Brain     │ 🗣️ Speech    │ 🎭 Skin      │ 🛠️ Tools        │
│  - AI Provider│  - Web STT   │  - Live2D 2D │  - Rule Route   │
│  - WebLLM     │  - Neural TTS│  - VRM 3D    │  - AI Function  │
│  - Memory/RAG │  - Lip Sync  │  - Emotions  │  - Confirmation │
├──────────────┴──────────────┴──────────────┴─────────────────┤
│ 🖥️ UI Engine (Dock, Chat Bubbles, History Panel, Mic Control) │
│ 🌐 i18n Engine (zh-TW, en-US, ja-JP, ko-KR...)               │
│ 📦 BaseStore (Reactive State Management)                     │
└──────────────────────────────────────────────────────────────┘
```

### 主要引擎職責：

1. 🧠 **大腦引擎 (Brain Engine)**：
   * **三層自動降級機制**：遠端 AI Provider (Ollama / OpenAI API) ➔ 本地 WebLLM (瀏覽器 WebGPU 端側模型) ➔ Bigram 關鍵字快速檢索。
   * **思維鏈推論與雙軌串流 (`createStreamParser`)**：支援 DeepSeek-R1 / Hermes 3 推論思考過程分離，思考時靜音沉思，口述回答時延遲啟動語音對嘴。
   * **智慧兩階段 WebGPU OOM 降級**：顯存不足時自動切換至輕量保底模型。
   * **智慧上下文壓縮 (Context Compression)**：滑動窗口與滾動摘要策略，雙軌預算保護 WebGPU 顯存與 Token 上限。
   * **自動接續回答 (Auto-Continue)**：突破單次輸出 Token 限制，無縫接續長篇回覆。
   * **聲明式 Persona 編譯器與跨模式記憶隔離**：支援 `PersonaProfile` 聲明式人設編譯、`<reference_data>` 提示詞注入防禦、切換模式自動連動切換神經語音，以及模式專屬對話記憶隔離（`isolateModeHistory`）與平滑繼承。
   * **私有響應式狀態 Store**：背景記憶滾動提煉互斥鎖（`isSummarizing`）與對話序號/游標（`chatSeq`, `fallbackIndex`）透過 WeakMap 私有 Store 集中響應式管理，自動連動 `onSummarizingChange` 生命週期事件。
2. 🗣️ **語音引擎 (Speech Engine)**：
   * 整合瀏覽器語音辨識 (STT) 與微軟神經網路語音合成 (TTS)。
   * 支援語音即時打斷 (Barge-in)、陪伴模式連續對話、音訊串流佇列與即時對嘴 (Lip Sync)。
3. 🎭 **外觀引擎 (Skin Engine)**：
   * 同時支援 2D (Live2D via Pixi.js) 與 3D (VRM via Three.js)。
   * 內建 8+ 種情緒手勢反應（喜悅、驚訝、思考、揮手、鞠躬等），並支援自訂模型載入、眼神追蹤配置與安全的拖曳換裝。
4. 🛠️ **工具管理器 (Tools Engine)**：
   * 標準化 Function Calling，支援「純前端規則秒配」、「AI 語意調用」與「雙軌混合模式」。
   * 具備 Human-in-the-loop 人工授權確認機制與 JSON Schema 參數驗證。
5. 🖥️ **介面引擎 (UI Engine)**：
   * 內建開箱即用的現代化懸浮視窗、對話氣泡、折疊式思維卡片歷史面板與設定抽屜。
   * 支援 **Headless 模式**，允許開發者隱藏預設 UI，100% 自行以 Vue/React 刻劃介面。
6. 🌐 **多語系引擎 (I18n Engine)**：
   * 內建繁中 (`zh-TW`)、英文 (`en-US`)、日文 (`ja-JP`)、韓文 (`ko-KR`) 四大標準語系介面與提示詞字典（`DEFAULT_I18N_MESSAGES`），並支援深層字典合併與動態擴充自訂語系（如簡中 `zh-CN`）。

---

## 🚀 快速開始

### 1. 安裝套件

```bash
# 公開預覽通道 (Public Beta - 目前預覽階段推薦)
yarn add @ai-avatar-bot/sdk@beta
npm install @ai-avatar-bot/sdk@beta

# 官方穩定通道 (v1.0.0 畢業轉正後)
yarn add @ai-avatar-bot/sdk
npm install @ai-avatar-bot/sdk
```

### 2. TypeScript / 現代前端專案引入

```typescript
import { 
  initAvatarBot, 
  type AvatarBotOptions, 
  type AiAvatarWidget 
} from '@ai-avatar-bot/sdk';
import '@ai-avatar-bot/sdk/style.css';

const options: AvatarBotOptions = {
  container: document.getElementById('avatar-container'),
  avatarMode: 'assistant',
  gender: 'female',
  webLlmModel: 'Hermes-3-Llama-3.1-8B-q4f32_1-MLC',
  welcomeText: '你好！我是你的專屬 AI 虛擬助理。'
};

const widget: AiAvatarWidget = await initAvatarBot(options);
```

### 3. 純 JavaScript (ESM / Bundler) 引入

本套件完全編譯為標準 ESM 與 CJS，即使在純 JavaScript 專案中亦可直接導入：

```javascript
import { initAvatarBot } from '@ai-avatar-bot/sdk';
import '@ai-avatar-bot/sdk/style.css';

const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  avatarMode: 'assistant',
  gender: 'female',
  welcomeText: '你好！我是你的專屬 AI 虛擬助理。'
});
```

> 📖 **完整參數設定、外掛與指南**：請參閱 [TypeScript 詳細說明文件](./typescript/README_ZH.md)。

---

## 🛠️ Monorepo 開發指令

本專案採用 Yarn Workspaces 管理多套件：

```bash
# 啟動核心 TypeScript 版本開發伺服器
yarn dev:ts

# 啟動 Vue 3 版本開發伺服器
yarn dev:vue

# 啟動 React 版本開發伺服器
yarn dev:react

# 啟動 Iframe 經典版開發伺服器
yarn dev:iframe

# 啟動各前端框架直連範例 (Vanilla TS / JS / React / Vue / Next / Nuxt / Angular / Analog)
yarn dev:example:ts
yarn dev:example:js
yarn dev:example:react
yarn dev:example:vue
yarn dev:example:next
yarn dev:example:nuxt
yarn dev:example:angular
yarn dev:example:analog

# 執行 TypeScript 版本完整檢驗 (分支與 SemVer 防呆、型別檢查、單元測試、冒煙測試、代碼風格)
yarn verify:version
yarn typecheck:ts
yarn test:ts
yarn test:ts:smoke
yarn lint:ts

# 執行跨框架端到端建構與相容性矩陣檢驗
yarn test:matrix:all

# 建構核心 SDK 套件庫 (`typescript/dist`)、獨立 Vercel SPA 展示站 (`typescript/dist-demo`) 或所有工作區產物
yarn build:ts
yarn build:ts:demo
yarn build
```

### 自架 Serverless `/api/tts` 語音代理設定

本 Monorepo 於 [`shared/api/tts.ts`](./shared/api/tts.ts) 提供可複用的 Node.js / Vercel Serverless 神經語音代理範本（本機 `yarn dev` 透過 [`shared/vite-api-plugin.ts`](./shared/vite-api-plugin.ts) 載入，線上 Vercel 透過 [`typescript/api/tts.ts`](./typescript/api/tts.ts) 部署；不會打包進 `@ai-avatar-bot/sdk` NPM 套件）：

- **通用範本中立預設與工廠函式**：`shared/api/tts.ts` 導出 `createTtsHandler({ voiceFallbackMap?, extraVoices? })`，預設 `voiceFallbackMap` 為 `{}`（不主動跨區替換聲線，上游失敗時回傳 HTTP `502` 交由前端平滑降級至瀏覽器原生 `window.speechSynthesis`）。
- **線上與本機 DEMO 入口（`typescript/api/tts.ts`）**：為因應微軟 Edge TTS 上游對 `zh-TW-YunJheNeural` 的斷線異常，DEMO 入口顯式配置 `voiceFallbackMap: { 'zh-TW-YunJheNeural': 'zh-CN-YunxiNeural' }`（降級成功時附帶 `X-TTS-Fallback-Voice` 標頭）；`shared/vite-api-plugin.ts` 會優先載入子專案自身的 `api/*.ts` 再退回 `shared/api/*.ts`，確保本機 `yarn dev` 與線上 Vercel 行為 100% 一致。
- **自架者環境變數**：
  - `TTS_ALLOWED_HOSTS`：以逗號分隔的額外允許來源網域（預設僅放行同網域與 `localhost`，例：`demo.example.com,app.example.com`）。
  - `TTS_VOICE_FALLBACK_MAP`：選填之執行期 JSON 對應表，可免重新部署即時覆寫或關閉程式碼層級的 `voiceFallbackMap`（例：`{"zh-TW-YunJheNeural":"zh-HK-WanLungNeural"}`，或設空字串 `{"zh-TW-YunJheNeural":""}` 停用降級）。

---

## 🗺️ 開發藍圖 (Roadmap)

- [x] **階段一：Vanilla JS 核心重構與功能完備**
  - 多引擎模組化拆分（Brain, Speech, Skin, Tools, UI, i18n）
  - Live2D + VRM 雙外觀引擎整合
  - WebLLM + 雲端 AI Provider 智慧降級與自動接續
  - 記憶管理、安全 Tool Call 修剪與上下文壓縮管線
  - Vite / Webpack 零配置離線資產插件
  - *(已達成並封存於 commit `2e4cb12a4c689d8dc98a814211279ce0cb3ebf59`)*
- [x] **階段二：TypeScript 嚴格型別化與 npm 發布健全化 (`/typescript`)**
  - 將完整邏輯遷移至 100% 原生 TS，建立全型別定義檔
  - 支援模組化子路徑導出 (`/brain`, `/skin`, `/speech`, `/tools`, `/i18n`, `/ui`, `/constants`, `/types`, `/plugins`)
  - 支援雙構建 CDN 生態（ESM `+esm` 與傳統 `<script>` IIFE `window.AiAvatarBot`）
  - 大型依賴外部化與可選 Peer 依賴，實現極致輕量化模組核心
  - AI 思維鏈推論過程 (Reasoning / Thinking) 與 `createStreamParser` 雙軌架構
  - 兩階段 WebGPU OOM 自適應平滑降級機制
  - 內建靜態資產同步 CLI (`sync`) 與 6+ 主流前端/全端框架整合外掛 (Vite, Next, Nuxt, Webpack...)
  - 跨平台自動化測試（完整 Vitest 單元與跨引擎整合測試、TypeScript 編譯檢查、Playwright E2E 冒煙測試，100% 通過）
- [ ] **階段三：Vue 3 & React 官方封裝元件庫 (`/vue`, `/react`)**
  - 開發 `<AiAvatarBot />` 元件與響應式 Hooks / Composables
- [ ] **階段四：npm 公開發布與多套件生態維護**
  - [x] 發布 `@ai-avatar-bot/sdk` 公開預覽版 (`@beta`) 至 npm，建置五階分支 GitHub Actions CI/CD、Husky SemVer 分支防呆檢查，並上線公開 Vercel 展示站（整合 Serverless Edge 神經語音 `/api/tts`）
  - [ ] 完成大腦領域中立化解耦後畢業轉正 `@ai-avatar-bot/sdk` 至 `v1.0.0` (`@latest`)，並陸續發布 `@ai-avatar-bot/vue` 與 `@ai-avatar-bot/react`

---

## 🤝 鳴謝與原作者 (Credits)

本套件的架構與核心靈感源自於原作者 **[YuriCrystal](https://github.com/YuriCrystal)** 的開源專案 [ai-avatar-bot](https://github.com/YuriCrystal/ai-avatar-bot)。

感謝原作者在 Web 數位人互動、Live2D/VRM 整合、WebGPU 端側推論以及語音對嘴設計上的開創性探索與開源貢獻！

---

## 📦 第三方資產與授權 (License)

本專案自有原始程式碼採用 **[MIT License](LICENSE)** 開源。

> ⚠️ **重要提醒**：本專案引用之第三方運行時核心與模型資產（Live2D Cubism Core 專有授權、Haru/Natori 範例模型、初音未來/洛克人 VRM 角色模型等）各有其原作者與版權方之授權條款，**不包含於本專案 MIT 授權範圍內**。商業用途或公開散布前請務必詳閱 [第三方資產與授權條款說明](./typescript/README_ZH.md#-第三方資產與授權請務必詳閱)。
