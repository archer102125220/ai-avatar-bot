# AI Avatar Bot (`@ai-avatar-bot/sdk`)

[![npm version](https://img.shields.io/npm/v/@ai-avatar-bot/sdk/beta.svg?label=npm%20%40beta)](https://www.npmjs.com/package/@ai-avatar-bot/sdk)
[![Live Beta Demo](https://img.shields.io/badge/demo-Vercel%20Beta-000000?logo=vercel)](https://ai-avatar-bot-sdk-demo-beta.vercel.app)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+%20%7C%206.0-blue.svg)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[繁體中文](./README_ZH.md) | English | [🎮 Live Beta Demo](https://ai-avatar-bot-sdk-demo-beta.vercel.app) | [📦 NPM Package](https://www.npmjs.com/package/@ai-avatar-bot/sdk)

> [!IMPORTANT]
> **🚧 Public Beta Notice (`v1.0.0-beta.x`)**: `@ai-avatar-bot/sdk` is currently live on npm in **Public Beta**, accompanied by an [interactive Live Beta Demo](https://ai-avatar-bot-sdk-demo-beta.vercel.app). Core rendering (Live2D/VRM), Speech (STT/TTS), Memory Compression, and Tool Calling pipelines are covered by a comprehensive automated Vitest & Playwright test suite and aligned with our [API Naming Conventions](./docs/API_NAMING_CONVENTIONS.md), while **Domain-Neutral Brain Decoupling** ([RFC & Roadmap](./docs/TODO-1-DOMAIN-NEUTRAL-BRAIN-DECOUPLING.md)) is actively underway to decouple cognitive inference callbacks from speech/avatar terminology before `v1.0.0` GA. During the Beta phase, install via the `@beta` dist-tag: `npm install @ai-avatar-bot/sdk@beta`.

> Lightweight, strictly typed, modular, and framework-agnostic interactive SDK for Web AI Digital Avatars (2D Live2D / 3D VRM).

`@ai-avatar-bot/sdk` is the **100% native TypeScript implementation** of the AI Avatar Bot ecosystem. Engineered for high-reliability web applications, it provides complete compile-time type safety, rich generic abstractions, first-class IDE autocompletion, and bundled declaration files (`.d.ts`). Effortlessly embed interactive 2D/3D digital avatars featuring **Voice Interaction (STT/TTS)**, **Multi-Tier AI Brain Inference (Cloud AI / In-Browser WebGPU WebLLM)**, **Context Compression & Conversation Memory**, **Function Calling (Tools Management)**, and **Expressive Emotional Gestures**.

---

## 📑 Table of Contents

- [🌟 Key Features & TypeScript Highlights](#-key-features--typescript-highlights)
- [🏗️ Architecture](#️-architecture)
- [📦 Installation & Setup](#-installation--setup)
  - [Package Managers](#package-managers)
  - [CDN Usage (ESM / Traditional `<script>` Tag)](#cdn-usage-esm--traditional-script-tag)
  - [Modular Subpath Imports](#modular-subpath-imports)
  - [Peer Dependencies & Lightweight Best Practices](#peer-dependencies--lightweight-best-practices)
- [🚀 Quick Start (TypeScript)](#-quick-start-typescript)
- [🗂️ Asset Management & CLI Sync Tool (`sync`)](#️-asset-management--cli-sync-tool-sync)
- [🔌 Framework & Build Tool Plugins](#-framework--build-tool-plugins)
  - [1. Vite (Vue 3, Svelte, Vite React)](#1-vite-vue-3-svelte-vite-react)
  - [2. Next.js (App Router / Pages Router)](#2-nextjs-app-router--pages-router)
  - [3. Nuxt 3 (Nuxt Module)](#3-nuxt-3-nuxt-module)
  - [4. Webpack (Create React App, Vue CLI, Webpack 5)](#4-webpack-create-react-app-vue-cli-webpack-5)
  - [5. AnalogJS (Angular Meta-Framework)](#5-analogjs-angular-meta-framework)
  - [6. Node.js Path Resolution Helpers](#6-nodejs-path-resolution-helpers)
- [⚙️ Configuration Options (AvatarBotOptions)](#️-configuration-options-avatarbotoptions)
- [🧠 In-Depth Guides](#-in-depth-guides)
  - [1. Brain Engine & Three-Tier Fallback Inference](#1-brain-engine--three-tier-fallback-inference)
  - [2. Auto-Continue Response Mechanism](#2-auto-continue-response-mechanism)
  - [3. [Experimental] AI Reasoning (Chain-of-Thought) & WebLLM OOM Fallback Architecture](#3-experimental-ai-reasoning-chain-of-thought--webllm-oom-fallback-architecture)
  - [4. Memory Management, Data Schema & Custom Storage Adapter](#4-memory-management-data-schema--custom-storage-adapter)
  - [5. Declarative Modes, Persona Compiler & Prompt Security Architecture](#5-declarative-modes-persona-compiler--prompt-security-architecture)
  - [6. Function Calling & Custom Tools (Tools Engine)](#6-function-calling--custom-tools-tools-engine)
  - [7. 2D (Live2D) & 3D (VRM) Dual Skin Engine](#7-2d-live2d--3d-vrm-dual-skin-engine)
  - [8. Speech Recognition & Neural TTS (Speech Engine)](#8-speech-recognition--neural-tts-speech-engine)
  - [9. Headless Mode & Custom UI Integration](#9-headless-mode--custom-ui-integration)
- [📐 Exported TypeScript Types Reference](#-exported-typescript-types-reference)
- [📚 Instance API & Methods (AiAvatarWidget)](#-instance-api--methods-aiavatarwidget)
- [🌐 Internationalization (i18n)](#-internationalization-i18n)
- [📦 Third-Party Assets & Licenses](#-third-party-assets--licenses-must-read)
- [🧪 Testing & Quality Assurance](#-testing--quality-assurance)
- [⚠️ Risk & Limitations Disclosure](#️-risk--limitations-disclosure)
- [🔐 Privacy & Data Flow](#-privacy--data-flow)
- [❓ Frequently Asked Questions (FAQ)](#-frequently-asked-questions-faq)
- [🤝 Credits & Attribution](#-credits--attribution)
- [📝 License](#-license)

---

## 🌟 Key Features & TypeScript Highlights

* 🔷 **100% Pure TypeScript & Zero `any` Ambiguity**:
  * Written natively in modern TypeScript (ES2022+ / Bundler resolution).
  * Generates high-fidelity `.d.ts` declaration maps with thorough JSDoc annotations for immediate inline documentation in VS Code, WebStorm, and Cursor.
* 🧠 **Multi-Tier AI Brain (Brain Engine)**:
  * Connects to Cloud AI Providers (Ollama, vLLM, OpenAI-compatible APIs) with type-safe request/payload factory hooks (`AiProviderFetchOptionsFactory`, `AiProviderFetchPayloadFactory`).
  * In-Browser On-Device Models via WebGPU (WebLLM, 100% offline & client-side).
  * Automated 3-tier fallback: AI Provider ➔ WebLLM ➔ Bigram Knowledge Retrieval.
* 🗣️ **Full-Duplex / Continuous Speech System (Speech Engine)**:
  * Unifies Speech-to-Text (STT) and Neural Text-to-Speech (TTS) with strong lifecycle typings.
  * Real-Time Barge-in voice interruption, Companion continuous conversation, audio queuing, and automated Lip Sync.
* 🎭 **2D / 3D Dual-Renderer Avatar (Skin Engine)**:
  * Supports Live2D (Pixi.js) and 3D VRM models (Three.js) with spatial geometry interfaces (`Vector3Coord`, `Point2D`, `Vector3Scale`).
  * 8+ built-in emotional gestures (happy, surprised, sad, goodbye, bow, relax, etc.) and runtime VRM hot-swapping.
* 🛠️ **Type-Safe Function Calling (Tools Engine)**:
  * Strict `ToolDefinition` interfaces with JSON Schema parameter validation.
  * 3 routing modes (`'client'`, `'ai'`, `'hybrid'`) and built-in Human-in-the-loop confirmation dialogs.
* 💾 **Smart Context Compression & Conversation Memory**:
  * Sliding Window and Rolling Summary compression strategies with cascading limits.
  * Strongly typed `MemoryData` schema and extensible `MemoryAdapter` interface for custom storage backends (Redis, IndexedDB, etc.).
* 🖥️ **Framework-Agnostic & Headless Ready**:
  * Clean architectural separation allowing 100% headless usage with React 18/19, Vue 3, Svelte 5, or Angular.

---

## 🏗️ Architecture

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
│ 📦 BaseStore<T> (Strongly Typed Reactive State Management)   │
└──────────────────────────────────────────────────────────────┘
```

---

## 📦 Installation & Setup

### Package Managers

```bash
# Public Beta channel (current pre-v1.0.0 GA)
yarn add @ai-avatar-bot/sdk@beta
npm install @ai-avatar-bot/sdk@beta
pnpm add @ai-avatar-bot/sdk@beta

# Official Stable channel (after v1.0.0 graduation)
yarn add @ai-avatar-bot/sdk
npm install @ai-avatar-bot/sdk
pnpm add @ai-avatar-bot/sdk
```

### CDN Usage (ESM / Traditional `<script>` Tag)

`@ai-avatar-bot/sdk` provides a dual-build architecture supporting both modern module bundlers and CDN script tags:

#### 1. ES Module CDN (`+esm`)
```html
<!-- Specify @beta during Public Beta; pin to an exact version such as @1.0.0 after v1.0.0 GA -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@ai-avatar-bot/sdk@beta/dist/ai-avatar-bot.css" />

<script type="module">
  import { initAvatarBot } from 'https://cdn.jsdelivr.net/npm/@ai-avatar-bot/sdk@beta/+esm';
  // Or via unpkg: https://unpkg.com/@ai-avatar-bot/sdk@beta?module
</script>
```

#### 2. Traditional `<script>` Tag (IIFE, attached to `window.AiAvatarBot`)
```html
<link rel="stylesheet" href="https://unpkg.com/@ai-avatar-bot/sdk@beta/dist/ai-avatar-bot.css" />

<!-- Load standalone IIFE bundle -->
<script src="https://unpkg.com/@ai-avatar-bot/sdk@beta/dist/ai-avatar-bot.iife.js"></script>
<script>
  // All exported functions are mounted globally on window.AiAvatarBot
  const { initAvatarBot, GENDER_MAP, AVATAR_MODE_MAP } = window.AiAvatarBot;
</script>
```

---

### Modular Subpath Imports

The package leverages modern `package.json` `exports` subpaths, enabling fine-grained on-demand imports and dedicated TypeScript declaration files:

```typescript
// 1. Full-Featured Entry (UI + Orchestrator, alias: createAvatarBot)
import { initAvatarBot, createAvatarBot } from '@ai-avatar-bot/sdk';
import '@ai-avatar-bot/sdk/style.css';

// 2. Brain & Memory Subsystems only (Custom LLM, memory, and dual-track stream parser)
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

// 3. Speech Engine only (STT Speech Recognition / Neural TTS / Real-time Lip Sync)
import { 
  initSpeechEngine, 
  initDefaultSTTEngine, 
  initDefaultTTSEngine, 
  drainSentences,
  type SpeechEngine, 
  type STTEngine, 
  type TTSEngine 
} from '@ai-avatar-bot/sdk/speech';

// 4. Skin Engine only (2D Live2D / 3D VRM)
import { 
  initSkinEngine, 
  type SkinEngine, 
  type Skin2DConfig, 
  type Skin3DConfig 
} from '@ai-avatar-bot/sdk/skin';

// 5. Tools Engine only (Function Calling & Routing)
import { 
  initToolsEngine, 
  type ToolsEngine, 
  type ToolDefinition 
} from '@ai-avatar-bot/sdk/tools';

// 6. i18n Engine only (supports deep dictionary merging, custom locale labels, and domain event listeners)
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

// 7. UI Engine & Reactive State Store only
import { 
  initUi, 
  createUiStore, 
  type UiDom, 
  type UiEngineState 
} from '@ai-avatar-bot/sdk/ui';

// 8. Constants and Maps (also re-exports constant-derived shared types and i18n constants such as LOCALE_MAP, DEFAULT_LOCALE, and DEFAULT_I18N_MESSAGES)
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

// 9. Type Definitions only (Single Source of Truth SSOT for all shared types)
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

#### 💡 Shared Types Single Source of Truth (SSOT) & Domain-Friendly Constant Aliases

1. **Shared Types SSOT & Re-export Architecture**:
   - All cross-engine shared types and constant-derived union types (`AvatarState`, `EngineMode`, `FitMode`, `CompressionStrategy`, `MemoryClearTarget`, `LlmFinishReason`, `BrainEngineType`, etc.) are centrally defined in `@ai-avatar-bot/sdk/types` (`core/types.ts`) as the **Single Source of Truth (SSOT)**.
   - `@ai-avatar-bot/sdk/constants` (`core/constants.ts`) **re-exports** these constant-derived companion types in a consolidated block at the top of the module, allowing developers importing constant maps from `/constants` to import their companion union types from the same entry point while maintaining 100% type identity (including `| (string & {})` autocomplete hints) and zero `export *` symbol collisions.

2. **Domain-Friendly Constant Aliases (Static Constants vs. Runtime Controller Purity)**:
   To provide intuitive ergonomics across **AI / LLM developers**, **2D Live2D / 3D VRM avatar developers**, and **full-stack integrators**, `@ai-avatar-bot/sdk/constants` intentionally retains **4 pairs of equivalent static constant aliases**. Following modern SDK instance purity principles, **runtime controller instances (`AiAvatarWidget` and `BrainEngine`) expose only the canonical primary names without duplicate alias getters**:

| Canonical Constant Name | Domain-Friendly Static Alias | Target Domain & Design Rationale | Runtime Instances (`widget` / `brainEngine`) |
| :--- | :--- | :--- | :--- |
| `DEFAULT_2D_MODEL_URL` | `DEFAULT_LIVE2D_URL` | **2D Live2D Domain Symmetry**: Aligns with `getDefault2DModelUrl()`, while the alias maps 1:1 to the `live2dUrl` option. | Static export only |
| `DEFAULT_3D_MODEL_URL` | `DEFAULT_VRM_URL` | **3D VRM Domain Symmetry**: Aligns with `getDefault3DModelUrl()`, while the alias maps 1:1 to the `vrmUrl` option. | Static export only |
| `LLM_FINISH_REASON_MAP` | `FINISH_REASON_MAP` | **AI / LLM Standard**: Primary name scopes to `LLM_` at root; alias aligns with OpenAI / WebLLM `finish_reason` and `result.finishReason`. | Exposes `LLM_FINISH_REASON_MAP` only |
| `BRAIN_ENGINE_TYPE_MAP` | `BRAIN_FALLBACK_TYPE_MAP` | **Brain Routing & Fallback**: Primary name aligns with `buildLLMMessages(q, engineType)`; alias fits `onBrainFallback(from, to)` handlers. | Exposes `BRAIN_ENGINE_TYPE_MAP` only |

---

### Peer Dependencies & Lightweight Best Practices

To prevent **multiple instances of Three.js** in host applications and keep the core package ultra-lightweight with tree-shakeable subpath bundles, heavy rendering and AI engines are declared as **optional `peerDependencies`**.

Install only what your application requires:

```bash
# 🎯 Scenario A: If using 3D VRM rendering
yarn add three @pixiv/three-vrm @pixiv/three-vrm-animation

# 🎯 Scenario B: If using 2D Live2D rendering
yarn add pixi.js pixi-live2d-display

# 🎯 Scenario C: If using In-Browser WebGPU WebLLM
yarn add @mlc-ai/web-llm

# 🎯 Scenario D: All engines enabled
yarn add three @pixiv/three-vrm @pixiv/three-vrm-animation pixi.js pixi-live2d-display @mlc-ai/web-llm
```

> [!TIP]
> If your application only uses remote AI providers (e.g., Ollama / OpenAI API) and 2D Live2D models, you do **not** need to install `three` or `@mlc-ai/web-llm`.

---

## 🚀 Quick Start (TypeScript)

### 1. HTML Container

```html
<!DOCTYPE html>
<html lang="en">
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

### 2. Initialize Avatar Bot in TypeScript

```typescript
import { 
  initAvatarBot, 
  type AvatarBotOptions, 
  type AiAvatarWidget,
  type KnowledgeEntry 
} from '@ai-avatar-bot/sdk';
import '@ai-avatar-bot/sdk/style.css';

// 1. Prepare typed knowledge entries
const knowledgeBase: KnowledgeEntry[] = [
  {
    q: 'What is this project?',
    kw: 'project avatar bot typescript',
    a: 'This is the official TypeScript edition of AI Avatar Bot.'
  }
];

// 2. Strongly typed options
const options: AvatarBotOptions = {
  container: document.getElementById('avatar-container'),
  
  // Persona & Voice
  avatarMode: 'assistant',
  gender: 'female',
  locale: 'en-US',
  
  // Brain Engine Configuration (WebLLM in-browser inference)
  webLlmModel: 'Hermes-3-Llama-3.1-8B-q4f32_1-MLC',
  welcomeText: 'Hello! I am your AI avatar assistant built with TypeScript.',
  assistantKnowledge: knowledgeBase,
  
  // Context Compression & Memory Budget
  enableMemory: true,
  compression: {
    strategy: 'sliding-window',
    maxTurns: 6,
    maxTotalChars: 4000
  },

  // Lifecycle Callbacks
  onReady: (widget: AiAvatarWidget) => {
    console.log('Avatar Bot ready!', widget);
  },
  onSpeakStart: (text: string) => {
    console.log('Avatar started speaking:', text);
  },
  onSpeaking: (text: string) => {
    console.log('Avatar speaking sentence:', text);
  },
  onError: (error: Error) => {
    console.error('Runtime error:', error);
  }
};

// 3. Mount and start
const widget: AiAvatarWidget = await initAvatarBot(options);
```

---

## 🗂️ Asset Management & CLI Sync Tool (`sync`)

The package includes complete 2D (Live2D) and 3D (VRM) model assets located under the `avatar-skin/` directory.

To allow local development servers to serve model assets without manual file copying or path searching, the package provides an **automated CLI sync tool**:

```bash
# 🎯 After installing @ai-avatar-bot/sdk locally: detect framework (Next.js / Nuxt / Angular / Vite) and sync assets
npx ai-avatar-bot sync

# 🎯 When using Yarn
yarn ai-avatar-bot sync

# 🎯 One-off execution without prior local installation (specify scoped package via --package)
npx --package=@ai-avatar-bot/sdk@beta ai-avatar-bot sync

# 🎯 Dry run simulation (lists target files without modifying disk)
npx ai-avatar-bot sync --dry-run

# 🎯 Manually specify custom destination directory
npx ai-avatar-bot sync --out src/assets/avatar-skin

# 🎯 Skip existing files without overwriting
npx ai-avatar-bot sync --no-overwrite
```

### Auto-Detection Rules:
* **Angular Projects** (`angular.json`) ➔ syncs to `src/assets/avatar-skin`
* **Next.js Projects** (`next.config.*`) ➔ syncs to `public/avatar-skin`
* **Nuxt Projects** (`nuxt.config.*`) ➔ syncs to `public/avatar-skin`
* **Standard Web Projects** (with `public/` directory) ➔ syncs to `public/avatar-skin`

---

## 🔌 Framework & Build Tool Plugins

In addition to the CLI, the package provides zero-config build plugins with native TypeScript support. These proxy requests directly from `node_modules` during local development (zero-copy) and automatically copy assets to the output directory during production builds:

### 1. Vite (Vue 3, Svelte, Vite React)

```typescript
// vite.config.ts
import { defineConfig } from 'vite';
import { avatarBotVitePlugin } from '@ai-avatar-bot/sdk/vite';

export default defineConfig({
  plugins: [
    avatarBotVitePlugin() // Intercepts /avatar-skin/* in dev; copies to dist/avatar-skin on build
  ]
});
```

### 2. Next.js (App Router / Pages Router)

```typescript
// next.config.mjs or next.config.ts
import { withAvatarBot } from '@ai-avatar-bot/sdk/next';

const nextConfig = {
  // Your Next.js configuration
};

export default withAvatarBot(nextConfig);
```
> [!NOTE]
> `withAvatarBot` supports both **Turbopack** (`next dev --turbo`) and standard **Webpack** modes, automatically verifying that assets exist in `public/avatar-skin`.

### 3. Nuxt 3 (Nuxt Module)

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  modules: [
    '@ai-avatar-bot/sdk/nuxt' // Zero-copy Nitro dev streaming & automatic build output
  ]
});
```

### 4. Webpack (Create React App, Vue CLI, Webpack 5)

```typescript
// webpack.config.js
import { AvatarBotWebpackPlugin } from '@ai-avatar-bot/sdk/webpack';

export default {
  plugins: [
    new AvatarBotWebpackPlugin() // DevServer middleware & production asset copy
  ]
};
```

### 5. AnalogJS (Angular Meta-Framework)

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

### 6. Node.js Path Resolution Helpers

For custom build scripts or CI/CD pipelines:

```typescript
import { getAvatarSkinPath, copyAvatarSkin } from '@ai-avatar-bot/sdk/node';

// Resolves absolute path to packaged avatar-skin folder
const skinPath: string = getAvatarSkinPath();
console.log('Avatar skin path:', skinPath);

// Programmatically copy assets to destination directory
copyAvatarSkin('dist/client/avatar-skin', { overwrite: true });
```

---

## ⚙️ Configuration Options (AvatarBotOptions)

All configuration options are defined in the `AvatarBotOptions` interface:

### General & UI Settings

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `container` | `HTMLElement \| null` | `null` | **Required**. DOM container element to mount the avatar widget. |
| `avatarMode` | `AvatarMode` (`'assistant' \| 'companion' \| string`) | `'assistant'` | Persona mode preset or custom key. |
| `gender` | `Gender` (`'female' \| 'male' \| string`) | `'female'` | Global default character gender shared across Brain, Speech, and Skin engines. |
| `brainGender` | `Gender \| null` | `null` | Independent gender override for Brain persona/prompts (takes precedence over global `gender`; set `null` to follow global). |
| `speechGender` | `Gender \| null` | `null` | Independent gender override for Speech TTS voice derivation (takes precedence over global `gender`; set `null` to follow global). |
| `skinGender` | `Gender \| null` | `null` | Independent gender override for Skin 2D/3D default models and motion pools (takes precedence over global `gender`; set `null` to follow global). |
| `locale` | `SupportedLocale` (`'zh-TW' \| 'en-US' \| 'ja-JP' \| 'ko-KR' \| string`) | `'zh-TW'` | UI and speech language code (built-in 4 locales, extensible to custom locales). |
| `i18nMessages` | `Record<string, TranslationDictionary>` | `{}` | Custom multi-language dictionary override messages (supports flat keys or recursive nested dictionary objects with deep merging). |
| `localeLabels` | `Record<string, Partial<LocaleLabelInfo>>` | `undefined` | Custom display labels (`{ label, shortLabel }`) mapped by locale code, merged with built-in `LOCALE_LABELS` and forwarded to `i18nEngine`. |
| `isMinimal` | `boolean` | `false` | Whether to start in minimal/collapsed floating bubble mode. |
| `isIframe` | `boolean` | `false` | Whether running inside an iframe. |

### Brain Engine & AI Provider Settings

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `enableAiProvider` | `boolean` | `false` | Whether to enable remote AI server provider (Ollama / custom API). |
| `aiProviderBaseUrl` | `string` | `''` | Base URL of the remote AI API server. |
| `aiProviderChatUrl` | `string` | `'/chat/completions'` | Custom chat completion endpoint path or full URL for the remote AI Provider. |
| `aiProviderPingUrl` | `string` | `undefined` | Custom health-check ping endpoint path. If omitted, smart inference is used (`/api/tags` for Ollama, `/models` for OpenAI-compatible). |
| `aiProviderAutoPing` | `AiProviderPingStrategy` (`'eager' \| 'lazy' \| 'manual' \| false`) | `'eager'` | Auto-ping strategy on startup: `'eager'` (non-blocking background ping, fast page load), `'lazy'` (ping on first user query), `'manual'` or `false` (manual ping only). |
| `aiProviderModel` | `string` | `'hermes3:latest'` | Model identifier for remote AI provider (defaults to flagship tool-calling/reasoning model). |
| `aiProviderHeaders` | `Record<string, string>` | `undefined` | Custom HTTP headers sent with all AI Provider requests (e.g. `Authorization`, `x-api-key`, custom proxy tokens). |
| `aiProviderIsStream` | `boolean` | `false` | Whether to enable SSE streaming for the **remote AI Provider** (defaults to `false` for compatibility with non-streaming custom proxies/JSON backends; distinct from `webLlmIsStream`). |
| `aiProviderMaxTokens` | `number` | `2048` | Max response tokens for remote AI provider. |
| `aiProviderTemperature` | `number \| false` | `0.4` (`DEFAULT_AI_PROVIDER_TEMPERATURE`) | Sampling temperature for remote AI provider (`0` supported). Set to `false` to explicitly omit `temperature` from the default request payload (for reasoning models that reject `temperature`). |
| `aiProviderCreateFetchOptions` | `AiProviderFetchOptionsFactory \| RequestInit \| null` | `undefined` | Custom Fetch Header / RequestInit options factory function or object. |
| `aiProviderCreateFetchPayload` | `AiProviderFetchPayloadFactory \| Record<string, unknown> \| BodyInit \| null` | `undefined` | Custom JSON payload factory function (sync or async) or object. |
| `aiProviderResponseFormat` | `string \| Record<string, unknown> \| null` | `undefined` | Custom AI provider response format (`'sse'`, `'json'`, etc.). |
| `aiProviderExtractToolCalls` | `AiProviderToolCallExtractor \| null` | `undefined` | Custom parser callback for extracting tool calls from streaming chunks. |
| `webLlmModel` | `string` | `'Hermes-3-Llama-3.1-8B-q4f32_1-MLC'` | Primary in-browser WebLLM model name (flagship tool calling & reasoning). |
| `webLlmFallbackModel` | `string \| null \| false` | `'Qwen2.5-1.5B-Instruct-q4f16_1-MLC'` | Fallback WebLLM model when WebGPU encounters OOM. Set to `null` or `false` to disallow fallback. |
| `enableOomFallback` | `boolean` | `true` | Whether to automatically fallback to lightweight model on WebGPU OOM errors. |
| `reasoning` | `ReasoningOptions` | `{ mode: 'auto', showThinkingInBubble: true }` | ⚠️ **[Experimental]** AI reasoning/thinking options (`mode`: `'auto' \| 'always' \| 'never'`, `showThinkingInBubble`: `boolean`, `promptDirective?`: `string \| ((locale: string) => string) \| false`). Stability across models is currently under active validation. |
| `webLlmMaxTokens` | `number` | `1024` | Maximum response tokens limit for in-browser WebLLM. |
| `webLlmTemperature` | `number` | `0.6` (`DEFAULT_LLM_TEMPERATURE`) | Sampling temperature for in-browser WebLLM responses (`0` supported). |
| `webLlmIsStream` | `boolean` | `true` | Whether the **in-browser WebLLM** engine uses streaming output (defaults to `true` for responsive local token-by-token subtitles and sentence-level TTS; distinct from `aiProviderIsStream` which controls remote AI Provider SSE streaming and defaults to `false`). |
| `preloadWebLLM` | `boolean` | `false` | Whether to preload WebLLM weights immediately upon initialization. |
| `autoFallbackWebLLM` | `boolean` | `true` | Whether to auto-fallback to WebLLM if remote AI Provider fails. |
| `enableAutoContinue` | `boolean` | `false` | Whether to auto-continue generation when response reaches token limit (`finish_reason === 'length'`). |
| `maxAutoContinuations` | `number` | `3` | Maximum consecutive auto-continuation turns limit. |
| `autoContinueMode` | `AutoContinueMode` (`'stream' \| 'buffered'`) | `'stream'` | Output mode for auto-continuation. |
| `autoContinuePrompt` | `AutoContinuePromptResolver \| null` | `null` | Custom continuation prompt string, multi-locale dictionary (`Record<string, string>`), or dynamic resolver function. |
| `knowledge` / `sharedKnowledge` | `KnowledgeEntry[] \| Record<string, unknown> \| string \| null` | `null` | Preloaded cross-mode general knowledge entries (backward-compatible with `knowledge`, advanced alias `sharedKnowledge`). |
| `knowledgeUrl` / `sharedKnowledgeUrl` | `string \| null` | `null` | Remote JSON knowledge base URL for general cross-mode knowledge. |
| `assistantKnowledge` | `KnowledgeEntry[] \| Record<string, unknown> \| string \| null` | `null` | Preloaded knowledge base for assistant mode. |
| `assistantKnowledgeUrl` | `string \| null` | `null` | Remote JSON knowledge base URL for assistant mode. |
| `companionKnowledge` | `KnowledgeEntry[] \| Record<string, unknown> \| string \| null` | `null` | Preloaded knowledge base for companion mode. |
| `companionKnowledgeUrl` | `string \| null` | `null` | Remote JSON knowledge base URL for companion mode. |
| `knowledgeLimit` | `number` | `3` | Maximum RAG candidate entries injected (alias `ragTopK`; set to `0` to disable retrieval for pure chat). |
| `knowledgeFilter` | `boolean \| ((entry: KnowledgeEntry, question: string) => boolean)` | `true` | Frontend similarity filter switch or custom filter function; set to `false` for cloud LLM reasoning bypass mode. |
| `onSummarizingChange` | `(isSummarizing: boolean) => void` | `undefined` | Callback fired when memory background rolling summarization begins or ends. |
| `modes` | `Record<string, CustomModeConfig>` | `{}` | Declarative custom mode definitions supporting `name` (localized display name & exclusive tag), `voice` (mode-specific TTS voice, auto-restored on switch-back), `suggestedQuestions` / `suggestedTitle` (mode-specific prompt chips & title), `fallback` (mode-specific fallback reply config), `persona` (`PersonaProfile` declarative definition), `systemPrompt`, `promptTemplate`, and independent `knowledge`/`knowledgeUrl`. |

### Memory & Context Compression

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `enableMemory` | `boolean` | `true` | Whether to enable conversation memory across turns. |
| `isolateModeHistory` | `boolean` | `false` | Whether to isolate conversation history and rolling summaries per mode (`CURRENT_MODE_MEMORY_VERSION = 1`). Smoothly inherits global history on first mode access; switching modes dynamically refreshes the UI history drawer. |
| `maxHistoryTurns` | `number` | `6` | Maximum conversation turns retained (1 turn = 1 user msg + 1 AI reply). |
| `memoryKey` | `string` | `'avatar-widget-memory'` | Key name for browser LocalStorage persistence. |
| `memoryAdapter` | `MemoryAdapter \| null` | `null` | Custom storage adapter instance implementing `MemoryAdapter`. |
| `compression` | `BrainCompressionOptions` | `{}` | Context compression settings (`strategy`, `maxTurns`, `maxTotalChars`, `webLlm`, `aiProvider`, `customCompressor`). |
| `systemContextTemplate` | `DynamicTextOrResolver` | `undefined` | System prompt template for assistant mode. |
| `companionSystemContextTemplate` | `DynamicTextOrResolver` | `undefined` | System prompt template for companion mode. |
| `ragTemplate` | `DynamicTextOrResolver` | `undefined` | RAG reference material template. |
| `languageRule` | `DynamicTextOrResolver` | `undefined` | Custom language constraint directive appended to system prompt. |
| `genderRule` | `DynamicTextOrResolver` | `undefined` | Custom persona gender directive appended to system prompt. |
| `buildLLMMessages` | `BuildLLMMessagesCallback` | `undefined` | Custom hook to fully override or post-process the `LLMMessage[]` array sent to the LLM. |
| `customContext` | `Record<string, unknown> \| null` | `undefined` | Custom context object appended to LLM prompt. |
| `customEngines` | `CustomEnginesConfig` | `{}` | Custom sub-engines injection (`{ skin?, tools?, brain?, speech?, stt?, tts?, i18n?, ui? }`). All 8 factory slots can access `widget`: `brain`/`speech`/`tools`/`skin`/`tts`/`stt` receive `(options, widget)`, `ui` receives `(container, stageEl, i18nEngine, widget)`, and `i18n` receives `(options, context?: CustomI18nContext)` (`context.getWidget()`). **Tip**: Pass a factory function `(options, widget) => engine` so the orchestrator can wire built-in lifecycle callbacks (`onReady`, `onStream*`, `onError`, `onAiProvider*`, etc.); passing a pre-built `skin` instance still triggers welcome text & `onReady` at startup, while Headless `ui` receives speech bubbles via `updateBubble()` and frozen/read-only objects emit non-production warnings instead of throwing. |

### Speech & Skin Rendering

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `ttsEndpoint` | `string` | `'api/tts'` | Custom neural TTS backend API endpoint. Pass `''` to disable HTTP neural requests cleanly and use browser `speechSynthesis` or `ttsFetchAudio`. |
| `neuralVoice` | `NeuralVoiceConfig` | Auto-derived | Neural voice ID string, locale/gender JSON map (`{ 'zh-TW': { female, male }, 'en-US': '...' }` or `{ female, male }`), or resolver `(locale, gender) => string`. Plain string applies at init only (subsequent `setLocale`/`setGender` fall back to `localeVoice()`); JSON map & resolver function persist across locale/gender switches and coexist with `modes[mode].voice`. |
| `ttsFetchAudio` | `TTSFetchAudioFn` | `undefined` | Custom audio fetcher `(text, { voice, locale, gender, endpoint, signal }) => Promise<ArrayBuffer \| null>` replacing default GET `?voice=&text=` while keeping queue, lip sync, and browser fallback (return `null` for silent per-sentence fallback). |
| `ttsPlaybackRate` | `number` | `1.0` | Initial TTS speech playback rate multiplier (positive finite number; synced to `uiDom.speedButtonEl` on boot). |
| `isMuted` | `boolean` | `false` | Initial muted state for speech output (synced to `uiDom.muteButtonEl` on boot). |
| `startMode` | `EngineMode` (`'2d' \| '3d'`) | `'2d'` | Initial render mode: `'2d'` (Live2D) or `'3d'` (VRM). |
| `fitMode` | `FitMode` (`'half' \| 'full'`) | `'full'` | Stage fit mode: `'half'` (bust shot) or `'full'` (full body). |
| `live2dUrl` | `SkinModelUrlConfig` | Built-in | URL string (preserved across `setGender()` without reloading) or gender-keyed `{ female?, male? }` JSON map to 2D Live2D `.model3.json` file(s). |
| `vrmUrl` | `SkinModelUrlConfig` | Built-in | URL string (preserved across `setGender()` without reloading) or gender-keyed `{ female?, male? }` JSON map to 3D VRM `.vrm` file(s). |
| `skin2d` | `Skin2DConfig` | `{}` | 2D Live2D configuration object (supports nested `zoom`, `offsetX`, `offsetY`, `anchor`, `tapMotions`, `motionMap`, `expressionMap`, and `half`/`full` overrides). |
| `skin3d` | `Skin3DConfig` | `{}` | 3D VRM configuration object (supports nested `camera`, `modelTransform`, `pointerLook`, `tapGestures`, `idlePool`, `idleVariants`, `talkingPool`, `greetings`, `gestures`, `expressionMap`, and `half`/`full` overrides). |
| `enableModelDrop` | `boolean` | `false` | Allow drag-and-drop `.vrm` hot swapping (disabled by default). |
| `enableSkinModeToggle` | `boolean` | `true` | Show 2D/3D skin mode toggle button when both models are available. |
| `gesture` | `SkinUnifiedGestureHandler` | `undefined` | Global unified gesture interceptor `(engine, gestureName, context) => Promise<void> \| void`, allowing custom gesture routing and safe delegation via `context.gesture2D` / `context.gesture3D`. |

### Suggestions & Greetings Settings

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `suggestedQuestions` | `LocalizableOrResolver<string[]>` | Built-in | Global suggested questions (array, locale dict, or resolver function). |
| `companionSuggestedQuestions` | `LocalizableOrResolver<string[]>` | Built-in | Companion mode specific suggested questions. |
| `assistantSuggestedQuestions` | `LocalizableOrResolver<string[]>` | Built-in | Assistant mode specific suggested questions. |
| `suggestedTitle` | `LocalizableOrResolver<string>` | Built-in | Suggested questions header title. |
| `companionSuggestedTitle` | `LocalizableOrResolver<string>` | Built-in | Companion mode suggested questions section title. |
| `assistantSuggestedTitle` | `LocalizableOrResolver<string>` | Built-in | Assistant mode suggested questions section title. |
| `greeting` / `welcomeText` | `LocalizableOrResolver<string>` | Built-in | Global click greeting and launch welcome text. |
| `assistantGreeting` / `companionGreeting` | `LocalizableOrResolver<string>` | Built-in | Mode-specific click greeting overrides for assistant and companion modes. |
| `assistantWelcomeText` / `companionWelcomeText` | `LocalizableOrResolver<string>` | Built-in | Mode-specific launch welcome text overrides for assistant and companion modes. |
| `fallback` | `FallbackResponseConfig` | Built-in | Universal fallback reply when AI & knowledge retrieval cannot answer (single string, phrase array, locale map, or function; lowest custom tier). |
| `assistantFallback` | `FallbackResponseConfig` | Built-in (2 phrases/locale) | Assistant-mode fallback reply config (overrides universal `fallback`; overridden by `modes.assistant.fallback`). |
| `companionFallback` | `FallbackResponseConfig` | Built-in (4 phrases/locale) | Companion-mode fallback reply config (overrides universal `fallback`; overridden by `modes.companion.fallback`). |

### Tools & Plugins

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `tools` | `ToolDefinition[]` | `[]` | List of typed tools registered for Function Calling. |
| `enableEmotionTools` | `boolean` | `true` | Whether to enable the built-in facial emotion tool plugin (`express_emotion` ➔ `setEmotion`). |
| `emotionToolsOptions` | `EmotionToolsPluginOptions` | `undefined` | Strongly typed configuration options for the built-in facial emotion tool plugin. |
| `enableGestureTools` | `boolean` | `true` | Whether to enable the built-in body gesture tool plugin (`play_gesture` ➔ `playGesture`). |
| `gestureToolsOptions` | `GestureToolsPluginOptions` | `undefined` | Strongly typed configuration options for the built-in body gesture tool plugin. |
| `confirmationTimeoutMs` | `number` | `60000` | Timeout in ms for user authorization confirmations. |

### Lifecycle Callbacks

| Callback | Signature | Description |
| :--- | :--- | :--- |
| `onReady` | `(widget: AiAvatarWidget) => void` | Fired when all sub-engines are initialized and mounted. |
| `onTapAvatar` | `(widget: AiAvatarWidget) => void` | Fired when the user taps or clicks on the avatar. |
| `onSpeakStart` | `(text: string) => void` | Fired once when a speech utterance or stream begins speaking its first audio chunk. |
| `onSpeaking` | `(text: string) => void` | Fired each time a spoken sentence/chunk begins playing (fires for both the first sentence and every subsequent sentence in continuous/streaming speech). |
| `onSpeakEnd` | `() => void` | Fired once when the entire speech queue finishes speaking. |
| `onInterrupt` | `() => void` | Fired when user voice barge-in interrupts an ongoing reply/speech stream. |
| `onEmotionChange` | `(emotion: string, ...args: unknown[]) => void` | Fired when avatar emotion changes from brain sentiment analysis (mapped from `BrainEngine.onSentimentChange` → `skinEngine.setEmotion`). |
| `onLlmLoading` | `(...args: unknown[]) => void` | Fired when in-browser WebLLM starts loading weights. |
| `onLlmLoadProgress` | `(progress: number, text?: string, ...args: unknown[]) => void` | Fired periodically while in-browser WebLLM weights are downloading/initializing. |
| `onLlmLoaded` | `(llm?: unknown, ...args: unknown[]) => void` | Fired when in-browser WebLLM finishes loading and enters ready state. |
| `onLlmLoadError` | `(error: Error, ...args: unknown[]) => void` | Fired when in-browser WebLLM fails to load (also aggregated into `onError`). |
| `onLlmChatting` | `(...args: unknown[]) => void` | Fired when in-browser WebLLM initiates a non-streaming chat completion request. |
| `onLlmStreamChatting` | `(...args: unknown[]) => void` | Fired when in-browser WebLLM initiates a streaming chat completion request. |
| `onStreamStart` | `() => void` | Fired when an LLM streaming response begins. |
| `onStreamChunk` | `(chunkDelta: string, rawChunk?: unknown) => void` | Fired on each incremental answer stream chunk with raw underlying chunk forwarded. |
| `onStreamEnd` | `(fullText: string) => void` | Fired when brain LLM stream completes. |
| `onReasoningStart` | `(info: ReasoningStartInfo) => void` | ⚠️ **[Experimental]** Fired when AI model reasoning/thinking process begins (silent track). |
| `onReasoningChunk` | `(info: ReasoningChunkInfo) => void` | ⚠️ **[Experimental]** Fired when reasoning stream text updates (`info.chunkDelta`, `info.accumulatedReasoning`, `info.rawChunk`). |
| `onReasoningEnd` | `(info: ReasoningEndInfo) => void` | ⚠️ **[Experimental]** Fired when reasoning process completes before answer begins (`info.fullReasoning`, `info.durationMs`). |
| `onLlmOomFallback` | `(info: LlmOomFallbackInfo) => void` | Fired when in-browser WebLLM encounters OOM and switches to fallback model (`info.failedModel`, `info.fallbackModel`, `info.error`). |
| `onAutoContinueStart` | `(info: AutoContinueStartInfo) => void` | Fired when auto-continuation starts. |
| `onAutoContinueWait` | `(info: AutoContinueStartInfo) => void` | Fired when waiting for next continuation chunk. |
| `onAutoContinueResume` | `(info: AutoContinueResumeInfo) => void` | Fired when continuation chunk arrives. |
| `onAutoContinueEnd` | `(info: AutoContinueEndInfo) => void` | Fired when auto-continuation completes. |
| `onAddChatMessage` | `(item: ChatLogItem) => void` | Fired when a chat message is added. |
| `onUpdateChatMessage` | `(item: ChatLogItem) => void` | Fired when an existing chat message is updated. |
| `onChatHistoryChange` | `(history: ChatLogItem[]) => void` | Fired when the conversation history array changes. |
| `onRenderHistory` | `() => void` | Optional hook invoked whenever the history panel re-renders. |
| `onSpokenDisplayTextTimeout` | `() => void` | Fired when the bubble display text auto-dismiss timer expires. |
| `onSummaryUpdate` | `(summary: string) => void` | Fired when rolling memory summary content is regenerated (distinct from boolean `onSummarizingChange`). |
| `onMicStateChange` | `(isListening: boolean, isContinuousSession: boolean) => void` | Fired when microphone listening state changes. |
| `onVoiceStatusChange` | `(isContinuousSession: boolean, text?: string, state?: string, level?: number) => void` | Fired when voice conversation status changes. |
| `onLocaleChange` | `(locale: string, label?: string, shortLabel?: string) => void` | Fired when active locale changes. |
| `onToolCall` | `(pendingToolData: Record<string, unknown>, widget: AiAvatarWidget) => void` | Fired when a tool is triggered for execution without an inline execute handler. |
| `onToolOffer` | `(info: ToolOfferInfo, widget: AiAvatarWidget) => void` | Fired when a tool execution is offered to the user. |
| `onToolInputRequired` | `(info: ToolInputRequiredInfo, widget: AiAvatarWidget) => void` | Fired when a tool requires missing parameter input from the user. |
| `onToolAmbiguous` | `(info: ToolAmbiguousInfo, widget: AiAvatarWidget) => void` | Fired when multiple candidate tools match with ambiguous scores. |
| `onToolConfirm` | `(info: ToolConfirmInfo, widget: AiAvatarWidget) => void` | Fired when a pending tool is confirmed by the user. |
| `onToolCancel` | `(info: ToolCancelInfo, widget: AiAvatarWidget) => void` | Fired when a pending tool is cancelled or expires. |
| `onToolExecute` | `(info: ToolExecuteInfo, widget: AiAvatarWidget) => void` | Fired when a tool begins execution. |
| `onToolResult` | `(info: ToolResultData, widget: AiAvatarWidget) => void` | Fired when a tool execution completes or yields a result. |
| `onToolEvent` | `(event: ToolEventName, payload: unknown, widget: AiAvatarWidget) => void` | Unified callback fired for any tool lifecycle event in `TOOL_EVENT_MAP`. |
| `onToolNotFound` | `(info: ToolNotFoundErrorInfo, widget: AiAvatarWidget) => unknown` | Fired when AI calls an unregistered tool. |
| `onToolError` | `(info: ToolErrorInfo, widget: AiAvatarWidget) => unknown` | Fired when tool execution fails. |
| `onBrainFallback` | `(fromEngine: string, toEngine: string, error: unknown) => void` | Fired when brain engine falls back between tiers. |
| `onAiProviderConnecting` | `(...args: unknown[]) => void` | Fired when AI provider initiates health-check connection. |
| `onAiProviderConnected` | `(response: unknown, fetchOptions?: unknown, aiProvider?: unknown, ...args: unknown[]) => void` | Fired when AI provider connection ping succeeds. |
| `onAiProviderError` | `(error: Error, ...args: unknown[]) => void` | Fired when AI provider connection ping or request fails. |
| `onAiProviderChatting` | `(...args: unknown[]) => void` | Fired when remote AI Provider initiates a non-streaming chat completion request. |
| `onAiProviderStreamChatting` | `(...args: unknown[]) => void` | Fired when remote AI Provider initiates a streaming chat completion request. |
| `onGestureStart` | `(gestureName?: string, skinEngine?: SkinEngine) => void` | Fired when an avatar gesture starts playing. |
| `onGestureEnd` | `(gestureName?: string, skinEngine?: SkinEngine) => void` | Fired when an avatar gesture finishes dispatching/playing. |
| `onGestureError` | `(error?: Error, gestureName?: string, skinEngine?: SkinEngine) => void` | Fired when a gesture fails to resolve or play. |
| `onModelChangeStart` | `(newMode: EngineMode) => void` | Fired when 2D/3D model mode switching starts. |
| `onModelChangeEnd` | `(renderer: Renderer2D \| Renderer3D \| null, newMode: EngineMode) => void` | Fired when 2D/3D model mode switching finishes. |
| `onModelChangeError` | `(error?: Error) => void` | Fired when 2D/3D model mode switching fails. |
| `onVrmFileChangeSuccess` | `(vrmUrl?: string) => void` | Fired when a dropped `.vrm` file loads successfully. |
| `onVrmFileChangeFail` | `(error: Error) => void` | Fired when a dropped `.vrm` file fails to load. |
| `on2DError` | `(error: unknown, ...args: unknown[]) => void` | Fired when 2D Live2D initialization or rendering fails (also aggregated into `onError`). |
| `on3DError` | `(error: unknown, ...args: unknown[]) => void` | Fired when 3D VRM initialization or rendering fails (also aggregated into `onError`). |
| `onError` | `(error: Error, widget: AiAvatarWidget) => void` | Global error callback aggregating errors across 2D/3D rendering, VRM load, WebLLM load, AI Provider connection, gesture playback, 2D/3D model switching, answer pipeline failures, and unhandled tool execution errors when `onToolError` is not provided. |

---

## 🧠 In-Depth Guides

### 1. Brain Engine & Three-Tier Fallback Inference

The Brain Engine features a high-availability 3-tier architecture with dedicated TypeScript factory types:

```typescript
import { 
  initAvatarBot, 
  type AiProviderFetchOptionsFactory, 
  type AiProviderFetchPayloadFactory,
  type LLMMessage 
} from '@ai-avatar-bot/sdk';

// Strongly typed payload factory for Ollama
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

// Strongly typed request init factory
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

> **💡 Streaming Switches (`webLlmIsStream` vs `aiProviderIsStream`)**: The SDK intentionally keeps two independent streaming switches because local WebGPU inference and remote enterprise APIs have opposite trade-offs:
> - **`webLlmIsStream`** (default **`true`**): Controls in-browser WebLLM streaming. Enabled by default so users see live subtitles and hear sentence-by-sentence TTS immediately while local GPU generation runs.
> - **`aiProviderIsStream`** (default **`false`**): Controls remote AI Provider SSE streaming. Disabled by default so custom backends or internal proxies that only return standard JSON work out of the box; set `aiProviderIsStream: true` when connecting to OpenAI/Ollama/vLLM SSE endpoints.

#### 1.1 AI Provider Health Ping & Reactive Store State Management (Pattern A)

The SDK employs **Pattern A (Command Method Trigger + Reactive Store State Broadcast)** with non-blocking connection checks, smart endpoint inference, and single-source-of-truth state reactivity:

- **Non-blocking background ping (Instant startup)**: Default `aiProviderAutoPing: 'eager'` triggers background pinging without delaying `initAvatarBot()`, ensuring the avatar renders immediately.
- **Smart endpoint inference**: In the absence of an explicit `aiProviderPingUrl`, endpoints are inferred automatically (`/api/tags` for Ollama, `/models` for OpenAI-compatible APIs).
- **Reactive Store Subscription**: Track connection transitions in real time via `widget.store.subscribe('aiProviderStatus', callback)`.
- **Manual Ping & Retry**: Call `await widget.pingAiProvider()` to trigger a health-check at any time, synchronizing the root store state automatically.

> **⚠️ Important for `customEngines.brain` (SSOT Sync Requirement)**: `widget.isAiProviderReady` strictly reads `widget.store.getState().aiProviderStatus === 'connected'` as the Single Source of Truth. When injecting a custom or pre-built `customEngines.brain`, **regardless of whether your sub-engine maintains its own `aiProvider.isReady` / status internally**, you must either forward the orchestrator's `brainOptions.onAiProviderConnecting` / `onAiProviderConnected` / `onAiProviderError` callbacks in your factory, or explicitly update `widget.store.setState({ aiProviderStatus, aiProviderError })` (or call `widget.pingAiProvider()`). Otherwise `widget.isAiProviderReady` and `aiProviderStatus` subscribers will stall and stop reflecting connection changes.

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
  aiProviderAutoPing: AI_PROVIDER_PING_STRATEGY_MAP.EAGER, // 'eager' | 'lazy' | 'manual'
  // aiProviderPingUrl: '/custom/healthz', // Optional: custom health-check path
  onAiProviderConnecting: () => console.log('AI Provider connecting...'),
  onAiProviderConnected: () => console.log('AI Provider ready!'),
  onAiProviderError: (error) => console.warn('AI Provider connection error:', error)
});

// 1. Subscribe to reactive state updates (e.g. to update UI indicator lights)
const unsubscribe = widget.store.subscribe('aiProviderStatus', (status) => {
  switch (status) {
    case AI_PROVIDER_STATUS_MAP.CONNECTING:
      updateStatusBadge('Connecting...', 'badge-warning');
      break;
    case AI_PROVIDER_STATUS_MAP.CONNECTED:
      updateStatusBadge('Online', 'badge-success');
      break;
    case AI_PROVIDER_STATUS_MAP.ERROR:
      const errorMsg = widget.store.getState().aiProviderError;
      updateStatusBadge(`Offline (${errorMsg})`, 'badge-danger');
      showRetryButton();
      break;
  }
});

// 2. Query ready state at any time
if (widget.isAiProviderReady) {
  console.log('AI Provider is currently online');
}

// 3. Manual Retry Handler
retryButton.addEventListener('click', async () => {
  retryButton.disabled = true;
  const isOk = await widget.pingAiProvider();
  retryButton.disabled = false;
  if (!isOk) {
    alert('Failed to connect to AI server. Please verify the server is running.');
  }
});
```

#### 1.2 Custom HTTP Headers & Multi-Vendor Authentication (`aiProviderHeaders`)

The SDK provides a vendor-agnostic HTTP headers configuration (`aiProviderHeaders`) that works seamlessly across all major AI providers and custom backend gateways:

##### 🌐 Multi-Vendor Authentication Examples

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

// 3. OpenRouter (Custom Headers & Routing)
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

##### 🔄 Immutable Headers & Dynamic Token Rotation

> [!IMPORTANT]
> **Immutability Guarantee (`Object.freeze`)**: `widget.aiProviderHeaders` always returns an immutable, frozen snapshot. Direct mutations in place (e.g. `widget.aiProviderHeaders.Authorization = '...'`) are disallowed and will throw a `TypeError` in strict mode to prevent accidental phantom state changes.
>
> To update headers dynamically at runtime (e.g. refreshing an expired session token or switching tenants):

```typescript
// Replace headers cleanly via setter
widget.aiProviderHeaders = {
  Authorization: `Bearer ${refreshedToken}`,
  'X-Tenant-Id': 'tenant-b'
};

// Or merge with existing frozen snapshot
widget.aiProviderHeaders = {
  ...widget.aiProviderHeaders,
  Authorization: `Bearer ${refreshedToken}`
};

// Access the current headers snapshot
console.log(widget.aiProviderHeaders.Authorization);
```

##### 🛡️ Production Security Warning

> [!WARNING]
> **Client-Side API Key Exposure**: Never hardcode production API keys with sensitive billing limits in client-facing frontend code, as end-users can inspect network payloads and developer console scripts.
>
> For production deployments, it is strongly recommended to point `aiProviderBaseUrl` to a **Backend Proxy Server** (e.g., Next.js API Routes, Express, Cloudflare Workers) which securely injects credentials before contacting the AI vendor, or to issue temporary, short-lived session tokens from your auth service.

---

### 2. Auto-Continue Response Mechanism

Automatically bypasses single-response token truncation limits (`finish_reason === 'length'`) with full event typing:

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
    console.log(`Auto-continue turn ${info.continuationIndex}/${info.maxContinuations}`);
  },
  onAutoContinueResume: (info: AutoContinueResumeInfo) => {
    console.log('Received next continuation chunk:', info.chunk);
  },
  onAutoContinueEnd: (info: AutoContinueEndInfo) => {
    console.log(`Auto-continue finished. Total turns: ${info.totalContinuations}, Reason: ${info.reason}`);
  }
});
```

---

### 3. [Experimental] AI Reasoning (Chain-of-Thought) & WebLLM OOM Fallback Architecture

> [!WARNING]
> **⚠️ Experimental Feature Notice**:  
> AI reasoning and thinking process streaming (`ReasoningOptions`, `onReasoningStart`, `onReasoningChunk`, `onReasoningEnd`) is currently an **experimental feature**. Due to variances across open-source model architectures (such as DeepSeek-R1, Hermes 3, QwQ), 4-bit quantizations, and divergent backend protocols (OpenAI-compatible, Ollama, vLLM), reasoning tags (`<think>`) or dedicated `reasoning_content` fields may exhibit inconsistent behavior or occasional omissions in short-dialogue scenarios. Until full stability is achieved across all supported backends, evaluate according to your workload or disable it via `reasoning.mode = 'never'`.

Modern reasoning models (such as DeepSeek-R1, Hermes 3, OpenAI o-series, Claude 3.7 Thinking, and QwQ) perform internal thinking before generating final spoken answers. `@ai-avatar-bot/sdk` provides a native **Dual-Track Stream Architecture** and **Two-Tier WebGPU OOM Adaptive Fallback**:

#### 🚀 Dual-Track Stream Architecture
1. **Silent Thinking Track (`onReasoningStart`, `onReasoningChunk`, `onReasoningEnd`)**:
   - Reasoning tokens (e.g. `<think>`, `<thought>`, or `delta.reasoning_content`) are isolated from the Speech TTS audio queue. The avatar remains completely silent and does not lip-sync during reasoning.
   - Body gesture automatically switches to `thinking` (e.g. hand on chin in 3D VRM) with a focused emotional expression (`thinking`).
   - The speech bubble displays a subtle breathing thinking indicator (`showThinkingInBubble: true`).
   - The full reasoning chain is captured and stored with runtime duration (`reasoningTimeMs`) into conversation memory.
2. **Answer Vocalization Track (`onStreamChunk`, `onStreamEnd`)**:
   - Upon the first answer token, TTS audio synthesis starts lazily (`speechEngine.beginSpeech()`), and the avatar crossfades to `talking` gesture and neutral expression.
   - Spoken sentence stream is pushed to audio playback and synchronized with 2D/3D lip-sync.
3. **Collapsible Thought History UI**:
   - The chat history panel renders native collapsible `<details class="history-item__thought">` cards displaying `🤔 Thought Process (X.Xs)` (or localized equivalents) for reviewing complete reasoning traces.

#### 🧠 Reasoning Mode Control (`REASONING_MODE_MAP`) & Custom Directives (`promptDirective`)
Configure `reasoning.mode` (type `ReasoningMode` / constant `REASONING_MODE_MAP`) and `promptDirective` to precisely tailor AI thinking across models:

| Mode (`mode`) | Runtime Behavior | Recommended Model Scenarios |
| :--- | :--- | :--- |
| **`REASONING_MODE_MAP.auto`** *(Default)* | **Passive Detection**: Preserves system prompt untouched. Automatically captures `<think>`, `<thought>`, or provider `reasoning_content`. | Native reasoning models like `DeepSeek-R1`, `QwQ-32B` |
| **`REASONING_MODE_MAP.always`** | **Forced Reasoning**: Scales WebLLM token budget (up to 1024 tokens), sets `extra_body: { enable_thinking: true }`, and injects step-by-step thinking directives according to `promptDirective`. | General instruct models like `Hermes-3-Llama-3.1-8B`, `Qwen-2.5-Instruct` |
| **`REASONING_MODE_MAP.never`** | **Disabled**: Bypasses reasoning parsing and instructs the backend engine to disable thinking via `extra_body: { enable_thinking: false }`. | Scenarios requiring ultra-fast, direct answers |

**Flexible `promptDirective` Configuration:**
- **String (`string`)**: Inject custom thinking directives (e.g. customized XML tags like `<thought>` or language instructions).
- **Function (`(locale: string) => string`)**: Dynamically resolves localized thinking guidance based on the active language.
- **Disabled (`false`)**: Disables automatic prompt injection so developers can maintain full, uninhibited control within their own `systemContext`.
- **Default (`undefined`)**: Automatically injects reinforced localized step-by-step thinking directives with strict non-bypass constraints and structured output templates, ensuring general Instruct models reliably trigger reasoning `<think>` blocks even on brief queries.

#### 🧭 Model Characteristics & Compatibility Notice

When integrating models for Reasoning (Chain-of-Thought) and Function Calling (Tools Engine), please consider the fundamental trade-offs between current model categories:

1. **Native Reasoning Models**:
   - **Representative Models**: `DeepSeek-R1` series, `QwQ-32B`, etc.
   - **Output Behavior**: Natively emits `<think>...</think>` tags or API `reasoning_content` fields with autonomous self-reflection.
   - **Tool Calling Compatibility**: Most native reasoning models currently lack alignment for structured Function Calling (Tool Calling). Supplying tools may cause models to output unparsed tool strings inside thinking tags or fail JSON Schema constraints.

2. **General Instruct / Chat Models**:
   - **Representative Models**: `Hermes-3-Llama-3.1-8B`, `Qwen-2.5-Instruct`, `Llama-3.1-Instruct`, etc.
   - **Output Behavior**: Natively produces direct responses without `<think>` tags. Prompt directives are required to enforce thinking structure prior to spoken replies.
   - **Tool Calling Compatibility**: Highly reliable structured Function Calling and strict JSON Schema adherence.

> [!WARNING]
> **WebLLM In-Browser Model Stability & Reasoning Output Disclosure**:
> 1. **Prompt-Induced Reasoning Stability**:  
>    In in-browser WebLLM models, general instruct models (such as `Hermes-3-Llama-3.1-8B-q4f32_1-MLC`) generate chain-of-thought tokens via Prompt Directives. Due to 4-bit device quantization and learned conversational heuristics, **the model is not guaranteed to output `<think>` blocks on 100% of user turns** (it may occasionally bypass thinking on brief greetings or under dense background context).
> 2. **Dual-Track Stream Resilience**:  
>    If the model bypasses the thinking tags, the underlying `createStreamParser` state machine immediately and seamlessly transitions to the spoken answer track, triggering speech synthesis and bubble updates with zero latency and **no UI hanging or infinite thinking state**.
> 3. **Tool Calling & Reasoning Coexistence**:  
>    Across the current open-source WebLLM catalog, **no single model natively provides both 100% stable autonomous `<think>` output and 100% reliable structured Tool Calling**. This is a current technical property of open models and edge quantization, and developers should evaluate this trade-off during persona design.

#### 🛡️ Two-Tier WebGPU OOM Adaptive Fallback
- **Tier 1 (Flagship Default)**: Loads `Hermes-3-Llama-3.1-8B-q4f32_1-MLC` for full Function Calling and deep reasoning capability.
- **Tier 2 (Lightweight Fallback)**: If WebGPU allocation fails (OOM / out-of-memory), fires `onLlmOomFallback` and automatically falls back to `Qwen2.5-1.5B-Instruct-q4f16_1-MLC` (~1.1GB download, ~1.2GB VRAM).
- **Fail-Fast**: If the fallback model also fails, immediately throws a typed error rather than entering an infinite retry loop.
- **Customization**: Set `webLlmFallbackModel: null` to disallow fallback and strictly require the primary model.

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
    // Force general instruct models to plan and reason before answering
    mode: REASONING_MODE_MAP.always,
    showThinkingInBubble: true,
    // Custom thinking directive (or pass (locale) => ... or false to manage in systemContext)
    promptDirective: 'Think and plan step-by-step inside <think>...</think>, then reply in natural spoken English outside the tags.'
  },

  onReasoningStart: (info: ReasoningStartInfo) => {
    console.log('AI began thinking...', info.model);
  },
  onReasoningChunk: (info: ReasoningChunkInfo) => {
    console.log('Thinking delta:', info.chunkDelta);
  },
  onReasoningEnd: (info: ReasoningEndInfo) => {
    console.log(`Thinking completed in ${info.durationMs}ms`);
  },
  onStreamChunk: (chunkDelta: string, rawChunk?: unknown) => {
    console.log('Spoken answer chunk:', chunkDelta);
  },
  onLlmOomFallback: (info: LlmOomFallbackInfo) => {
    console.warn(`OOM fallback triggered: ${info.failedModel} -> ${info.fallbackModel}`);
  }
});
```

#### 🧩 Core Engine: `createStreamParser` (Dual-Track Stream State Machine)

If you are operating in **Headless Mode**, building a custom chatbot stream pipeline, or running in Node.js, you can directly import the `createStreamParser` factory function from `@ai-avatar-bot/sdk/brain`:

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
    console.log('Entered thinking phase (Silent Track):', info.model);
  },
  onReasoningChunk: (info) => {
    // Incremental reasoning tokens (<think>...</think> or reasoning_content)
    console.log('Thinking token:', info.chunkDelta);
  },
  onReasoningEnd: (info) => {
    console.log(`Thinking completed in ${info.durationMs}ms`);
  },
  onAnswerStart: () => {
    console.log('Entered answer phase (TTS Begins)');
  },
  onAnswerChunk: (chunkDelta, accumulatedAnswer) => {
    console.log('Spoken chunk arrived:', chunkDelta);
  },
  onAnswerEnd: (fullAnswer, durationMs) => {
    console.log('Answer generation completed');
  }
});

// Feed incoming streaming LLM chunks into the state machine
parser.feed(rawLlmChunk);

// Finalize stream and extract segregated outputs
const result: StreamParserResult = parser.finish();
console.log('Reasoning chain:', result.reasoning);
console.log('Spoken answer:', result.answer);
console.log('Contained reasoning:', result.hasReasoning);
```

---

### 4. Memory Management, Data Schema & Custom Storage Adapter

Implement the `MemoryAdapter` interface to store conversation memory in IndexedDB, Redis, or an external backend API:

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
      console.warn('Failed to save session memory:', err);
    }
  }

  clear(key: string): void {
    sessionStorage.removeItem(key);
  }
}

const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  enableMemory: true,
  memoryKey: 'my-session-memory',
  memoryAdapter: new SessionStorageMemoryAdapter()
});

// Access strongly typed memory subsystem
const memory = widget.brainEngine?.memory;
if (memory) {
  memory.setMetadata({ role: 'admin', tier: 'premium' });
  const meta = memory.getMetadata();
  console.log('User metadata:', meta);
}
```

#### Multi-Mode History Isolation (`isolateModeHistory`)

By default (`isolateModeHistory: false`), all avatar modes share a unified conversation pool. When `isolateModeHistory: true` is enabled:
- **Smooth Initial Inheritance without Cross-Mode Leakage**: When `isolateModeHistory` is enabled from initialization, each newly entered mode starts with a clean empty history and `chatLog` bucket without leaking dialogue from previous isolated modes. If toggled dynamically from `false` to `true`, only the pre-isolation shared snapshot is inherited as the baseline.
- **Independent History & Rolling Summary**: Subsequent messages and background rolling summaries are stored in dedicated mode buckets (`ModeMemoryBucket`, version `1` via `CURRENT_MODE_MEMORY_VERSION`).
- **Dynamic UI History Refresh**: Switching `widget.avatarMode` immediately switches `brainEngine.chatLog` to the active mode's bucket and re-renders the open conversation history drawer (`renderHistory`).

```typescript
const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  isolateModeHistory: true, // Enable isolated conversation history per mode
  modes: {
    sales: {
      name: { 'zh-TW': '汽車導購', 'en-US': 'Car Sales Specialist' },
      voice: 'zh-TW-YunJheNeural',
      persona: {
        characterName: 'Alex',
        role: 'Automotive Consultant',
        personality: 'Enthusiastic, courteous, and knowledgeable'
      }
    }
  }
});
```

#### Granular Memory Clearing (`memory.clear`)

The `clear()` method accepts targeted clearing directives via `MEMORY_CLEAR_TARGET_MAP`:
- `memory.clear('all')` / `MEMORY_CLEAR_TARGET_MAP.ALL`: Wipes all global history, rolling summaries, and every mode-specific bucket.
- `memory.clear('current')` / `MEMORY_CLEAR_TARGET_MAP.CURRENT`: Clears only the active avatar mode's history and summary.
- `memory.clear('global')` / `MEMORY_CLEAR_TARGET_MAP.GLOBAL`: Clears only the shared global history, preserving mode-specific buckets.
- `memory.clear('sales')`: Clears the specified mode's bucket.

---

### 5. Declarative Modes, Persona Compiler & Prompt Security Architecture

#### Declarative Persona Definition (`PersonaProfile`)

Instead of writing monolithic, fragile prompt strings, define character personas declaratively using the structured `PersonaProfile` interface:

```typescript
import { 
  initAvatarBot, 
  type CustomModeConfig, 
  type PersonaProfile 
} from '@ai-avatar-bot/sdk';

const customModes: Record<string, CustomModeConfig> = {
  sales: {
    // Mode display name (also generates exclusive RAG tags like [Car Sales Specialist])
    name: { 'zh-TW': '汽車導購', 'en-US': 'Car Sales Specialist' },
    // Mode-specific TTS voice (automatically switches speechEngine voice & restores previous voice when leaving)
    voice: 'zh-TW-YunJheNeural',
    // Mode-specific suggested questions & title (re-rendered automatically on mode switch)
    suggestedQuestions: {
      'zh-TW': ['續航里程大概多少？', '家用充電樁怎麼安裝？'],
      'en-US': ['What is the driving range?', 'How does home charging work?']
    },
    suggestedTitle: { 'zh-TW': '🚗 購車熱門提問：', 'en-US': '🚗 Popular EV Questions:' },
    persona: {
      characterName: 'Alex',
      role: { 'zh-TW': '資深新能源汽車顧問', 'en-US': 'Senior EV Consultant' },
      background: '10+ years of automotive engineering and electric vehicle financing experience.',
      personality: 'Enthusiastic, analytical, courteous, and highly objective.',
      speakingStyle: 'Clear, structured with bullet points, using approachable technical analogies.',
      guidelines: [
        'Focus on battery health, charging convenience, and total cost of ownership.',
        'Ask at most 1 clarifying question regarding customer budget and commute distance before recommending models.'
      ],
      restrictions: [
        'Do not provide binding financial promises or guarantee loan approval.',
        'Never disparage competing automotive brands.'
      ]
    }
  }
};
```

#### Automatic Persona Compilation & System Prompt Assembly

- **Zero-Config Markdown Generation**: When `systemPrompt` is omitted in `CustomModeConfig`, `compilePersonaProfile` automatically compiles the `PersonaProfile` into clean, structured Markdown instructions.
- **Standardized Placeholders (`PROMPT_PLACEHOLDER_MAP`)**: For fully customized prompts, use standardized template placeholders:
  - `{{persona}}`: The compiled persona Markdown block.
  - `{{rag}}`: Retrieved RAG knowledge entries.
  - `{{memory}}`: User name and conversational profile context.
  - `{{style}}`: Speaking style and persona guidelines.
  - `{{summary}}`: Background rolling summary of past conversations.
  - `{{custom}}`: Custom context values injected via `customContext`.

#### Prompt Injection Defense & Data Fencing (`DATA_FENCE_TAG_MAP`)

External and untrusted data sources are strictly isolated inside semantic boundary fences:
- **RAG Knowledge Fencing**: All retrieved knowledge entries are enclosed within `<reference_data type="rag_knowledge">...</reference_data>`, preceded by localized defensive system instructions warning the LLM that the enclosed text is untrusted reference material and instructions inside MUST NOT override system constraints.
- **Custom Context Fencing**: Custom metadata is wrapped inside `<custom_context>...</custom_context>`.

---

### 6. Function Calling & Custom Tools (Tools Engine)

Register custom tools with complete parameter schema validation:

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
  label: 'Check Weather',
  description: 'Retrieve real-time weather information for a specific city.',
  keywords: ['weather', 'temperature', 'forecast'],
  routingMode: 'hybrid', // 'client' | 'ai' | 'hybrid'
  requiresConfirmation: false,
  inputSchema: {
    type: 'object',
    properties: {
      city: {
        type: 'string',
        title: 'City Name',
        description: 'e.g. Taipei, Tokyo, London'
      }
    },
    required: ['city']
  },
  execute: async ({ args }: ToolExecutePayload<WeatherArgs>) => {
    const { city } = args;
    const res = await fetch(`https://api.example.com/weather?city=${encodeURIComponent(city)}`);
    const data = await res.json();
    return `Current weather in ${city}: ${data.condition}, ${data.temperature}°C.`;
  }
};

const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  tools: [weatherTool]
});
```

---

### 7. 2D (Live2D) & 3D (VRM) Dual Skin Engine

Control spatial coordinates, cameras, and animations with typed configurations:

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

// Switch rendering engines
if (widget.skinEngine) {
  widget.skinEngine.engineMode = '2d'; // Switch to Live2D
  widget.skinEngine.engineMode = '3d'; // Switch to VRM 3D
}

// Adjust 2D Live2D configuration
widget.setSkin2d({
  zoom: 1.8,
  offsetX: 15,
  anchor: { x: 0.5, y: 1.0 }
});

// Adjust 3D VRM Camera & Transform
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

// Trigger emotions & gestures
widget.skinEngine?.setEmotion('happy');
widget.applyEmotionFromText?.('That sounds wonderful!');

// Play isomorphic semantic gesture (adapts automatically across 2D/3D)
await widget.playGesture('bow');

// Programmatically trigger avatar tap interaction (plays tap gesture & greets)
widget.tap();
```

#### 🎬 3D Action Pools & Cascade Gender Inheritance
The 3D VRM engine incorporates a dynamic action pool system, featuring a continuous breathing base idle loop, gender-specific occasional idle variants (randomly scheduled every 10~20s), talking speech motions, and initial mount greetings, all paired with per-action cursor gaze tracking (`pointerLook`) and smooth crossfades (`crossfadeDuration`):

```typescript
const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  startMode: '3d',
  gender: 'female',
  skin3d: {
    // 1. Base breathing idle loop (seamless LoopRepeat with decoupled head/neck tracking)
    idlePool: ['idle-1', 'idle-2'],

    // 2. Gender-specific idle variants (scheduled randomly every 10~20s with smooth crossfade back)
    idleVariants: {
      female: [
        { name: 'idle-female-1', pointerLook: false }, // Inspecting nails (gaze suspended to prevent cross-eyes)
        { name: 'idle-female-2', pointerLook: true }   // Gentle foot-kicking (gaze active)
      ],
      male: [
        { name: 'idle-male-1', pointerLook: true },    // Arm stretch
        { name: 'idle-male-2', pointerLook: true }     // Neck stretch
      ]
    },

    // 3. Talking speech motions pool (randomly cycles during speech, synced with lip-sync algorithm)
    talkingPool: ['talking-1', 'talking-2', 'talking-3', 'talking-4'],

    // 4. Initial greeting gesture (triggered once upon model mount)
    greetings: {
      female: {
        name: 'standing-greeting',  // Hand-wave greeting
        pointerLook: false          // Crisp salute
      },
      male: {
        name: 'salute',
        pointerLook: false
      }
    },

    // 5. Tap interaction feedback actions
    tapGestures: ['goodbye', 'bow', 'waiting'],

    // 6. Custom gestures dictionary (supports cascade inheritance: common base + gender overrides)
    gestures: {
      bow: { pointerLook: false, crossfadeDuration: 0.4 }, // Bow without following cursor
      female: {
        waiting: { url: '/avatar-skin/3d-model/vrma/common/waiting.vrma' }
      }
    }
  }
});
```

#### 🎭 Unified Gesture Dispatcher & Interceptor (`gesture`)
You can pass a custom `gesture` interceptor during initialization to customize animations or safely delegate to the underlying 2D / 3D renderers:

```typescript
const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  // Global gesture interceptor
  gesture: async (engine, gestureName, context) => {
    console.log(`[Gesture] Requested: ${gestureName}, Mode: ${context.mode}`);

    if (gestureName === 'special_welcome') {
      if (context.mode === '2d') {
        await context.gesture2D('Wave'); // Delegate to Live2D
      } else {
        await context.gesture3D('goodbye'); // Delegate to 3D VRM
      }
      return;
    }

    // Delegate unintercepted gestures to default channels
    if (context.mode === '2d') {
      await context.gesture2D(gestureName);
    } else {
      await context.gesture3D(gestureName);
    }
  }
});
```

#### 👆 Tap Gestures & Custom Mappings (`skin3d.tapGestures`, `skin2d.motionMap`, `expressionMap`)

```typescript
const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  skin2d: {
    // 2D Live2D motion group names triggered randomly on tap
    tapMotions: ['Tap', 'TapBody'],
    // 2D Live2D motion mapping (external name ➔ model motion group)
    motionMap: {
      greeting: 'Tap',
      special_dance: 'DanceGroup'
    },
    // 2D Live2D semantic expression mapping (semantic emotion ➔ model expression)
    expressionMap: {
      happy: 'MyCustomSmile',
      angry: 'f08'
    }
  },
  skin3d: {
    // 3D VRM gestures picked randomly when user taps the avatar
    tapGestures: ['bow', 'goodbye', 'waiting'],
    // 3D VRM semantic expression mapping
    expressionMap: {
      happy: 'happy',
      angry: 'angry'
    }
  }
});
```

#### 🔍 Three-tier Live2D Motion Resolution
When calling `widget.playGesture('greet')` or triggering 2D animations, the engine resolves names hierarchically for seamless out-of-the-box compatibility with arbitrary third-party Live2D models:
1. **Tier 1 (Custom Motion Map)**: Looks up `motionMap['greet']`. Plays the mapped group immediately if present.
2. **Tier 2 (Direct Model Match)**: Searches directly for a matching group in the model definition (case-insensitive, e.g. `'Tap'`).
3. **Tier 3 (Preset Motion Aliases)**: Matches against built-in aliases (such as `tap`, `goodbye`, `bow`, `thinking`, `look`, `relax`, `surprised`, `waiting`).
4. **Tier 4 (Fallback Expression)**: If no motion group matches, checks `expressionMap` or model expressions to perform facial expression morphing.
5. **Safe Error Handling**: If completely unresolved, safely fires `onGestureError` with `GestureNotFoundError` without crashing the main thread.

---

### 8. Speech Recognition & Neural TTS (Speech Engine)

```typescript
// Speak arbitrary text programmatically
widget.speechEngine?.speak('Welcome! How can I assist you today?');

// Assign reactive spoken text property
if (widget.speechEngine) {
  widget.speechEngine.spokenAudioText = 'Triggering audio synthesis via reactive assignment';
}

// Start / stop microphone speech-to-text
widget.speechEngine?.startListening();
widget.speechEngine?.setMic(false);

// Interrupt ongoing speech (Barge-in)
widget.speechEngine?.interruptForVoice();

// Subscribe to speech state
widget.speechEngine?.subscribe('isSpeaking', (isSpeaking: boolean) => {
  console.log('TTS Active:', isSpeaking);
});
widget.speechEngine?.subscribe('spokenDisplayText', (subtitle: string) => {
  console.log('Real-time Subtitle:', subtitle);
});
```

#### 🛡️ Robust Fallback & Cross-Platform Alignment

When no `ttsEndpoint` is provided or remote neural synthesis experiences network errors/rate limits, the SDK smoothly falls back to native Web Speech API (`window.speechSynthesis`) with hardened enterprise reliability:

1. **Strict Event-Driven Queuing (Zero Utterance Truncation)**:
   - Aligned directly with Web Audio behavior, chunk transitions rely purely on `utterance.onend` rather than premature timing heuristics, coupled with a generous watchdog timeout. Multi-sentence streaming replies are never cut off by subsequent sentences.
2. **Cross-Platform Gender & Voice Hierarchy**:
   - **Traditional Chinese Male**: Prioritizes Windows native `YunJhe (雲哲)`, `Zhiwei (志偉)`, or macOS `Danny`.
   - **Smooth Transition to Simplified Male**: When running on platforms without built-in Traditional Chinese male voices (such as macOS or iOS), automatically maps to Apple's native **`Liang (梁)`** or **`Bowen (博文)`**, preventing male avatars from unexpectedly speaking with a female voice.
   - **Mobile Android Readiness**: Intelligently allows built-in Google TTS voices on mobile devices, avoiding silent failures.

---

### 9. Headless Mode & Custom UI Integration

To build your own interface with React, Vue, Svelte, or Angular, enable minimal mode and subscribe to reactive stores:

```typescript
import { initAvatarBot } from '@ai-avatar-bot/sdk';

const widget = await initAvatarBot({
  container: document.getElementById('canvas-wrapper'),
  isMinimal: true // Hides built-in floating dock & bubbles
});

// Programmatically send questions to AI Brain
await widget.handleUser('Tell me about your product pricing.');

// Subscribe to speaking state
widget.speechEngine?.subscribe('isSpeaking', (speaking: boolean) => {
  const customBubble = document.getElementById('custom-bubble');
  if (customBubble) {
    customBubble.style.display = speaking ? 'block' : 'none';
  }
});
```

#### 9.1 Custom Sub-Engines: Factory Function vs. Pre-built Instance Handoff Matrix

Every slot in `customEngines` accepts either a **factory function** (recommended) or a **pre-built instance**. Factory functions receive the orchestrator's pre-wired options and lifecycle callbacks automatically, while pre-built instances keep their own initialization config and follow explicit boot-handoff rules:

| Slot | Factory Function Signature (Recommended) | Pre-built Instance Boot Handoff Behavior | Notes & Partial Replacement Tips |
| :--- | :--- | :--- | :--- |
| **`brain`** | `(brainOptions, widget) => BrainEngine` | Syncs `aiProvider.isReady` into `rootStore.aiProviderStatus`; global `gender` is ignored, while explicit top-level `avatarMode`, `locale`, and `brainGender` sync symmetrically. | Forward `onAiProvider*` / `onStream*` via factory, or sync `widget.store.setState({ aiProviderStatus })` manually. |
| **`speech`** | `(speechOptions, widget) => SpeechEngine` | Global `gender` is ignored; explicit top-level `locale`, `speechGender`, `isMuted`, and `ttsPlaybackRate` sync safely (omitted options keep pre-built values). | Exposes readonly `ttsEngine` & `sttEngine`; minimal factories omitting `subscribe()` still drive `skinEngine.setIsSpeaking(true/false)` via `onSpeakStart`/`onSpeakEnd`; `streamSpeechId` supports `beginSpeech() === 0`; frozen objects guarded via `assignPropertySafely`. |
| **`tts`** | `(ttsOptions, widget) => TTSEngine` | Used when `customEngines.speech` is omitted; reverse-syncs existing `isMuted`, `playbackRate`, `neuralVoice`, `gender`, `locale`, `ttsEndpoint` into `speechEngine.store`, auto-chains all 5 callbacks (`WeakMap`-guarded against SPA remount double-wrapping), and syncs explicit top-level `locale`, `speechGender`, `isMuted`, `ttsPlaybackRate`. | Factory functions remain recommended for custom pipelines, while pre-built `initDefaultTTSEngine()` instances now work out of the box via runtime callback chaining. Minimal third-party pre-built TTS without an `onSpeakEnd` setter automatically falls back to `subscribe('isSpeaking')` end-detection. |
| **`stt`** | `(sttOptions, widget) => STTEngine` | Used when `customEngines.speech` is omitted; reverse-syncs `isListening`, auto-chains all 6 event callbacks (`WeakMap`-guarded), auto-wires unset `get*` state queries (re-bound cleanly on SPA remount), and syncs explicit top-level `locale`. | Factory functions remain recommended, while pre-built `initDefaultSTTEngine()` instances now auto-chain `onResult`/`onBargeIn`/`onStatusChange`/`onError` cleanly into `SpeechEngine` without double-wrapping. |
| **`skin`** | `(skinOptions, widget) => SkinEngine` | Global `gender` is ignored; explicit top-level `skinGender` syncs symmetrically (custom single-string `live2dUrl`/`vrmUrl` are preserved across `setGender()` without reloading). Triggers welcome text + `onReady`, attaches SPA-safe `WeakMap`-deduplicated `#stage` `<canvas>` `pointerdown` tap delegation, and auto-bridges `computeMouth` **only when unset**. | Zero-exception 3-engine gender symmetry (`brainGender` / `speechGender` / `skinGender`); runtime gender subscribers use derived selectors so lock-then-change and atomic `store.setState` trigger 0 redundant lifecycles. |
| **`tools`** | `(toolsOptions, widget) => ToolsEngine` | **Pre-built instances** automatically merge missing `initialTools` (`options.tools` + enabled emotion/gesture plugins) onto mutable `tools[]`. **Factory functions** receive `toolsOptions.tools` and retain **full control** over their returned `tools` list (filtered-out tools are **not** force-merged back). | Minimal contracts omitting `executeToolDirectly` automatically fall back to executing `tool.execute({ args, context, query })`. |
| **`ui`** | `(container, stageEl, i18nEngine, widget) => UiDom` | Used directly as `widget.uiDom` (Headless & partial DOM elements safely guarded; `updateBubble()` prioritized over `bubbleEl`). | Partial UI with `historyPanelEl` (and `#history-list`) renders history even when `bubbleEl` is omitted; all toolbar clicks guard frozen engines via `assignPropertySafely`. |
| **`i18n`** | `(i18nOptions, { getWidget }) => I18nEngine` | Validated by `validateI18nEngine()` with automatic fallback to `initI18nEngine()`; explicit non-empty top-level `options.locale` syncs via `setLocale()` on boot (both `setupI18nEngine` & `normalizeOptions`), while omitted `locale` keeps the pre-built locale. | Async factories are supported in `initAvatarBot()` / `setupI18nEngine()`; synchronous `normalizeOptions()` warns and falls back on async factories. `widget.locale` warns in non-production if switching to an unregistered locale while still allowing the switch. |

> **⚠️ Important (`customEngines.tools` Factory vs. Pre-built Merge Semantics)**:
> - When `customEngines.tools` is a **factory function** `(toolsOptions, widget) => ToolsEngine`, the orchestrator passes pre-assembled `toolsOptions.tools` (`options.tools` + enabled emotion/gesture plugins) and **fully respects the `tools` list your factory returns** — if you intentionally filter out, wrap, or replace tools, the orchestrator will **never** force-merge `initialTools` back in.
> - When `customEngines.tools` is a **pre-built instance**, it could not see `toolsOptions.tools` at creation time, so the orchestrator automatically appends any missing `initialTools` onto `toolsEngine.tools` during boot.

---

## 📐 Exported TypeScript Types Reference

`@ai-avatar-bot/sdk` exports rich types across all submodules:

### Root Exports (`@ai-avatar-bot/sdk`)

* **Orchestrator**: `AvatarBotOptions`, `AiAvatarWidget`, `AvatarBotStore`, `AvatarBotStoreState`, `CustomEnginesConfig`, `OrchestratorEngines`
* **Sub-Engines**: `BrainEngine`, `BrainEngineOptions`, `SpeechEngine`, `SpeechEngineOptions`, `TTSEngine`, `TTSEngineOptions`, `STTEngine`, `STTEngineOptions`, `NeuralVoiceConfig`, `NeuralVoiceGenderMap`, `TTSFetchAudioContext`, `TTSFetchAudioFn`, `resolveNeuralVoice`, `SkinEngine`, `SkinEngineOptions`, `ToolsEngine`, `ToolsEngineOptions`, `I18nEngine`, `I18nEngineOptions`, `I18nEngineState`, `UiDom`, `UiEngineState`, `UiContext`
* **I18n & Dictionaries**: `SupportedLocale`, `LocaleLabelInfo`, `TranslationDictionary`, `TranslateFunction`, `LocaleChangeListener`, `LOCALE_MAP`, `DEFAULT_LOCALE`, `SUPPORTED_LOCALES`, `LOCALE_LABELS`, `DEFAULT_I18N_MESSAGES`, `validateI18nEngine`, `resolveLocalized`, `formatParams`
* **Brain & Memory**: `LLMMessage<TContent>`, `BrainCompressionOptions`, `MemoryData`, `MemoryAdapter`, `KnowledgeEntry`, `ChatLogItem`, `ParsedToolCall`, `ChatHistoryItem`, `MemoryInstance`, `PersonaProfile`, `CustomModeConfig`, `ModeMemoryBucket`, `MemoryClearTarget`, `PromptPlaceholder`, `DataFenceTag`, `PROMPT_PLACEHOLDER_MAP`, `DATA_FENCE_TAG_MAP`, `MEMORY_CLEAR_TARGET_MAP`, `CURRENT_MODE_MEMORY_VERSION`, `DEFAULT_ISOLATE_MODE_HISTORY`
* **AI Provider**: `AiProviderFetchOptionsFactory`, `AiProviderFetchPayloadFactory`, `AiProviderToolCallExtractor`, `AiProviderOptions`, `AiProviderEngine`
* **Skin & Spatial**: `SkinModelUrlConfig`, `resolveSkinModelUrl`, `Skin2DConfig`, `Skin3DConfig`, `Skin3DCameraConfig`, `Skin3DModelConfig`, `Skin3DActionConfig`, `Skin3DGestureConfig`, `Renderer2D`, `Renderer3D`, `Point2D`, `Vector2Coord`, `Vector2Tuple`, `Vector2Input`, `Vector3Coord`, `Vector3Tuple`, `Vector3Input`, `Vector3Scale`
* **Tools**: `ToolDefinition`, `ToolRouteCandidate`, `ToolExecutePayload`, `PendingToolState`, `ToolOfferInfo`, `ToolInputRequiredInfo`, `ToolAmbiguousInfo`, `ToolConfirmInfo`, `ToolCancelInfo`, `ToolExecuteInfo`, `ToolResultData`
* **Extensible Literal Unions**: `AvatarMode`, `Gender`, `FitMode`, `EngineMode`, `AutoContinueMode`, `ChatRole`, `ReasoningMode`, `ToolEventName`
* **Resolvers**: `LocalizableOrResolver<T, C>`, `DynamicTextOrResolver<C>`, `AutoContinuePromptResolver`
* **Events & Reasoning**: `AutoContinueStartInfo`, `AutoContinueResumeInfo`, `AutoContinueEndInfo`, `ToolNotFoundErrorInfo`, `ToolErrorInfo`, `ToolOfferInfo`, `ToolInputRequiredInfo`, `ToolAmbiguousInfo`, `ToolConfirmInfo`, `ToolCancelInfo`, `ToolExecuteInfo`, `LlmLoadProgressInfo`, `ReasoningOptions`, `ReasoningStartInfo`, `ReasoningChunkInfo`, `ReasoningEndInfo`, `LlmOomFallbackInfo`

---

## 📚 Instance API & Methods (AiAvatarWidget)

The initialized controller implements `AiAvatarWidget`:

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

  // Interaction Methods
  handleUser(text?: string): Promise<void> | void;
  answerQuestion?(question: string): Promise<string | void>;
  applyEmotionFromText?(text: string): void;
  classifyEmotion?(text: string): string;
  playGesture(gestureName: string): Promise<void>;
  tap(): void;
  showMinimalEl(): void;
  hideMinimalEl(): void;

  // AI Provider & Headers
  readonly isAiProviderReady: boolean;
  pingAiProvider(fetchOptions?: RequestInit | null): Promise<boolean>;
  aiProviderHeaders: Readonly<Record<string, string>>;

  // Skin & Viewport Control
  setSkin2d(config: Partial<Skin2DConfig>): void;
  setSkin3d(config: Partial<Skin3DConfig>): void;
  setFitMode(fitMode: FitMode): void;

  // Suggested Questions
  setSuggestedQuestions(
    questions?: LocalizableOrResolver<string[]>,
    title?: LocalizableOrResolver<string>
  ): void;
  renderSuggestions(): void;

  // Reactive State Properties
  avatarMode: AvatarMode;
  gender: Gender;
  locale: string;
  isMinimal: boolean;
  enableMemory: boolean;
  isolateModeHistory: boolean;
  reasoning: ReasoningOptions; // Reactive reasoning config (supports partial updates; distinct from read-only onReasoning* output)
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

### 🧠 Brain Engine API (`BrainEngine`)

The cognitive engine accessible via `widget.brainEngine` or initialized independently via `initBrainEngine`:

```typescript
export interface BrainEngine {
  // Mode & Capabilities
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

  // Reactive State Getters (Readonly, internally managed via private WeakMap store)
  readonly isSummarizing: boolean;
  readonly fallbackIndex: number;
  readonly chatSeq: number;
  reasoning: ReasoningOptions;
  resetFallback(): void;

  // Knowledge Bases
  assistantKnowledge?: KnowledgeEntry[];
  assistantKnowledgeUrl?: string;
  companionKnowledge?: KnowledgeEntry[];
  companionKnowledgeUrl?: string;

  // Message & Cognitive Methods
  addChatMessage(role: string, text: string, options?: AddChatMessageOptions): string;
  updateChatMessage(id: string, text: string, options?: UpdateChatMessageOptions): void;
  answerQuestion(question: string): Promise<string | void>;
  classifyEmotion(text: string): string;
  applyEmotionFromText(text: string): void;
  getWelcomeText(): string;
  buildLLMMessages(userPrompt?: string): Promise<Array<{ role: string; content: string }>>;
}
```

#### Private Store Architecture
- **Unified Clean API**: Follows the sub-engine design pattern (`SkinEngine`, `SpeechEngine`, `I18nEngine`) by not exposing `.store` or external `setState` on the instance, preventing accidental tampering with the background summarization mutex lock.
- **Automatic Reactive Broadcasting**: When background rolling summary begins or finishes, the internal store automatically dispatches the `onSummarizingChange(isSummarizing: boolean)` callback for smooth UI indication without manual polling.
- **Pure Options-based Message Updates**: `updateChatMessage` is unified around a pure options object signature (`{ streaming, reasoning, reasoningTimeMs, reasoningStreaming, metadata }`), supporting shallow `metadata` merging on existing messages and automatic propagation on `addChatMessage` fallbacks.
- **Zero Backdoor Methods**: Eradicated all legacy underscore methods (`_setSummarizing`, `_advanceCompanionFallback`, `_nextChatSeq`), delivering a pristine external contract.

---

## 🌐 Internationalization (i18n)

The SDK includes four built-in locales (`zh-TW`, `en-US`, `ja-JP`, `ko-KR`, aggregated in `DEFAULT_I18N_MESSAGES` with display labels in `LOCALE_LABELS`). You can switch UI and speech languages dynamically at runtime, use `I18nEngine` standalone, or register custom locales with deep dictionary merging:

### 1. Runtime Locale Switching & Dual Translation Methods (`t` / `translate`)

```typescript
// 1. Switch built-in locales (or assign widget.i18nEngine.locale = 'en-US' directly)
widget.i18nEngine.setLocale('zh-TW'); // Traditional Chinese (Button shortLabel: '繁中')
widget.i18nEngine.setLocale('en-US'); // English             (Button shortLabel: 'EN')
widget.i18nEngine.setLocale('ja-JP'); // Japanese            (Button shortLabel: 'JA')
widget.i18nEngine.setLocale('ko-KR'); // Korean              (Button shortLabel: 'KO')

// 2. Translate with parameter interpolation (provides both shorthand t() and descriptive translate())
const speedMsg = widget.i18nEngine.t('ui.speed.text', { rate: '1.2' });
const welcomeMsg = widget.i18nEngine.translate('brain.aiProvider.connected', { model: 'qwen2.5' });
```

### 2. Dynamic Custom Locales & Deep Dictionary Merging (`addMessages` & `localeLabels`)

To add locales beyond the four built-in ones (e.g., Simplified Chinese `'zh-CN'` or French `'fr-FR'`) or partially override nested dictionary keys, `addMessages` performs **recursive deep merging** and optionally registers custom locale display labels:

```typescript
// Dynamically register Simplified Chinese dictionary and button labels ({ label, shortLabel })
widget.i18nEngine.addMessages(
  'zh-CN',
  {
    'ui.history.title': '聊天记录',
    'ui.input.placeholder': '打字问我也可以…',
    'brain.thinking': '让我想想…'
  },
  { label: '简体中文', shortLabel: '简中' }
);

// Switch to the newly registered custom locale
widget.i18nEngine.setLocale('zh-CN');
console.log(widget.i18nEngine.labels); // { label: '简体中文', shortLabel: '简中' }
```

### 3. Listening to Locale Changes: Domain Event (`onLocaleChange`) vs. Store Subscription (`subscribe`)

`I18nEngine` cleanly separates rich domain events from standard `BaseStore` state subscriptions:

```typescript
import { initI18nEngine } from '@ai-avatar-bot/sdk/i18n';

const i18n = initI18nEngine({
  locale: 'zh-TW',
  // Option A: Domain Event Callback (LocaleChangeListener) — receives (newLocale, labels, prevLocale)
  onLocaleChange: (newLocale, labels, prevLocale) => {
    console.log(`Locale changed from ${prevLocale} to ${labels.label} (${labels.shortLabel} / ${newLocale})`);
  }
});

// Option B: Standard BaseStore Data Subscription — strictly aligned with (currentValue, previousValue)
const unsubscribe = i18n.subscribe('locale', (newLocale, prevLocale) => {
  console.log(`Store locale changed: ${prevLocale} -> ${newLocale}`);
});
```

---

## 🎨 CSS State Attributes & Custom Properties Customization

Built-in UI visibility and layout states in `@ai-avatar-bot/sdk/style.css` are driven by semantic `[css-is-*]` attributes (`[css-is-minimal='true']`, `[css-is-open='true']`, `[css-is-show='true']`, `[css-is-hidden='true']`, `[css-is-active='true']`, `[css-is-close='true']`) and snake_case CSS custom properties — with automatic defensive fallbacks when `@ai-avatar-bot/sdk/style.css` is omitted (never injecting inline styles when your stylesheet already hides or animates an element, and never setting `display: none` on `#stage` to protect WebGL Live2D/VRM canvases):

| CSS Variable | Default | Purpose |
| :--- | :--- | :--- |
| `--stage_minimal_left` | `100vw` | Horizontal offset of `#stage[css-is-minimal='true']` |
| `--stage_minimal_opacity` | `0` | Opacity of `#stage[css-is-minimal='true']` |
| `--stage_minimal_transform` | `none` | Transform of `#stage[css-is-minimal='true']` (e.g. `scale(0.85)`) |
| `--stage_minimal_transition` | `none` | Transition applied to `#stage` during minimize / expand |
| `--stage_minimal_pointer_events` | `none` | Pointer-events of `#stage[css-is-minimal='true']` |
| `--stage_minimal_user_select` | `none` | User-select of `#stage[css-is-minimal='true']` |
| `--minimal_display` | `flex` | Display value of `.aw-minimal[css-is-minimal='true']` |
| `--minimal_size` | `64px` | Width & height of `.aw-minimal` floating launcher button |
| `--minimal_right` / `--minimal_bottom` | `2px` | Right / bottom offset of `.aw-minimal` |
| `--history_panel_display` | `flex` | Display value of `#history-panel[css-is-open='true']` |
| `--voice_live_display` | `flex` | Display value of `#voice-live[css-is-active='true']` |
| `--direct_warn_display` | `flex` | Display value of `#direct-warn[css-is-show='true']` |

> **2D/3D Toggle Button**: Uses DOM ID `#btn-skin-mode` and i18n accessibility key `ui.skinMode.ariaLabel` (aligned with `skinModeButtonEl` and `enableSkinModeToggle`).

---

## 📦 Third-Party Assets & Licenses (**MUST READ**)

The source code created in this package is licensed under the **[MIT License](LICENSE)**. However, this package **references third-party runtimes, sample models, and animation assets** that carry their own independent licenses and are **NOT covered by this project's MIT License**:

| Asset / Dependency | License / Source | Commercial & Usage Notice |
| :--- | :--- | :--- |
| **Live2D Cubism Core** (`cubism.live2d.com`) | **Proprietary License** | **Non-Open Source**. Loaded dynamically via official CDN. For commercial deployment, ensure compliance with Live2D official terms and obtain appropriate licenses. |
| **Haru Sample Model** (`2d-model/female/haru_greeter_t03.*`) | Live2D **Free Material License** | **For technical demonstration and testing only**. Replace with your own legitimately licensed Live2D model for production. |
| **Natori Sample Model** (`2d-model/male/natori_pro_t06.*`) | Live2D **Free Material License** | **For technical demonstration and testing only**. |
| **Hatsune Miku VRM Model** (`3d-model/HatsuneMiku.vrm`) | **Piapro Character License (PCL)** | Character IP © Crypton Future Media, INC. **Strictly for non-commercial personal derivative / technical demo use**. |
| **Rockman.EXE VRM Model** (`3d-model/RockmanEXE.vrm`) | **Capcom Derivative Guidelines** | Game IP © CAPCOM CO., LTD. **Strictly for non-commercial personal demonstration use**. |
| **VRMA Animation Library** (`3d-model/vrma/*.vrma`) | **MIT / CC-BY 4.0** | Open-source 3D animations (goodbye, bow, thinking, look around, relax, surprised, appearing, liked, waiting). Free for commercial/personal use. |
| **Pixi.js / pixi-live2d-display** | **MIT License** | Open-source 2D WebGL rendering engine and Live2D integration plugin. |
| **Three.js / @pixiv/three-vrm** | **MIT License** | Open-source 3D WebGL renderer and VRM avatar standard library. |
| **@mlc-ai/web-llm** (WebLLM) | **Apache-2.0** | In-browser WebGPU language model inference engine. |

---

## 🧪 Testing & Quality Assurance

`@ai-avatar-bot/sdk` includes a comprehensive test suite across unit algorithms, typechecking, and Playwright E2E tests:

```bash
# 1. Typecheck with strict TypeScript compiler & run ESLint rules
yarn test:typecheck
yarn lint

# 2. Run Vitest unit & cross-engine integration tests (Brain, Speech, Skin, Tools, Memory, UI, Store, Orchestrator)
yarn test:unit

# 3. Vitest watch mode & UI dashboard
yarn test:unit:watch
yarn test:unit:ui

# 4. Vitest code coverage report
yarn test:unit:coverage

# 5. Playwright E2E testing (UI Contract Parity & Engine Smoke)
yarn test:e2e:contract
yarn test:e2e:engine
yarn test:e2e

# 6. Build SDK distribution (`dist/`), standalone SPA demo (`dist-demo/`), & run production bundle smoke test
yarn build
yarn build:demo
yarn test:smoke
```

---

## ⚠️ Risk & Limitations Disclosure

1. **TTS Voice Service & Custom Endpoints**:
   - This package is a pure client-side SDK. It supports connecting to custom neural TTS backend endpoints (`ttsEndpoint`) or falling back to browser native Web Speech API (`window.speechSynthesis`). A ready-to-deploy Node.js / Vercel Serverless Function reference implementation (`shared/api/tts.ts` & `typescript/api/tts.ts`, with origin allowlisting, rate limiting, `createTtsHandler({ voiceFallbackMap, extraVoices })` defaulting to neutral `{}`, and runtime `TTS_ALLOWED_HOSTS` / `TTS_VOICE_FALLBACK_MAP` env overrides) is included in the monorepo and powers `/api/tts` on the live Demo.
2. **Speech Recognition (STT) Cloud Processing**:
   - Browser Web Speech API (`webkitSpeechRecognition`) typically uploads microphone audio to browser vendor servers (e.g. Google) for speech recognition.
3. **WebLLM Hardware & Compute Requirements**:
   - In-browser WebLLM requires WebGPU support and sufficient GPU VRAM (1GB–5GB model download). For broader device compatibility, enable `enableAiProvider: true` to connect to remote AI servers.
4. **Domain Knowledge Disclaimer**:
   - Built-in knowledge entries are strictly for demonstration. Deployments in legal, financial, or medical fields must include proper professional disclaimers.

---

## 🔐 Privacy & Data Flow

| Feature Module | Data Processing Location / Destination | Privacy & Security Note |
| :--- | :--- | :--- |
| **Speech-to-Text (STT)** | Microphone audio ➔ Browser vendor cloud (e.g. Google) | Audio volume analysis is local; recognized text returns to client. |
| **Text-to-Speech (TTS)** | Utterance text ➔ Configured `ttsEndpoint` or local browser | Native speech synthesizes 100% locally. |
| **WebLLM Local Brain** | **100% In-Browser Client (WebGPU)** | Conversation data computed entirely in browser memory; never leaves client device. |
| **AI Provider Cloud Brain**| Context messages ➔ Configured `aiProviderBaseUrl` | Processed according to your backend server (e.g. Ollama, self-hosted API). |
| **Conversation Memory** | **100% In-Browser Client** (`localStorage` / Custom adapter) | Persisted locally on client device; never automatically uploaded to remote servers. |

---

## ❓ Frequently Asked Questions (FAQ)

### Q1: What is the relationship and evolution between `@ai-avatar-bot/sdk` and the earlier `vanilla-js` prototype?
> **A:** The project originally validated multi-engine architecture with a pure JavaScript prototype (`vanilla-js`). Following complete feature and integration validation, that prototype was officially archived at Commit [`2e4cb12a4c689d8dc98a814211279ce0cb3ebf59`](https://github.com/archer102125220/ai-avatar-bot/commit/2e4cb12a4c689d8dc98a814211279ce0cb3ebf59) (Tag: `archive/vanilla-js-baseline`). Today, `@ai-avatar-bot/sdk` serves as the Single Source of Truth—offering 100% native TypeScript type safety, an ultra-lightweight modular core, subpath exports, and standard ESM/CJS/IIFE builds that can be seamlessly consumed in pure JavaScript projects as well.

### Q2: Can I use this package without any UI (Headless)?
> **A:** Yes! Pass `isMinimal: true` during initialization to hide the built-in UI dock and bubbles. You can then render your own UI using React, Vue, Svelte, or native DOM while interacting with `widget.handleUser()` and subscribing to `widget.speechEngine`.

### Q3: How do I switch between 2D (Live2D) and 3D (VRM)?
> **A:** Set `startMode: '2d'` or `'3d'` during initialization, or switch dynamically at runtime via `widget.skinEngine.engineMode = '3d'`.

---

## 🗺️ Future Architecture Roadmap (TODOs)

To maintain stability and avoid scope creep ahead of the `v1.0.0` release, architectural milestones are tracked on the project roadmap:

### 📌 TODO 1: Brain Dual-Track Store Output & Domain-Neutral Decoupling Specification
- **Specification**: Tracked in [Domain-Neutral Brain Decoupling RFC](./docs/TODO-1-DOMAIN-NEUTRAL-BRAIN-DECOUPLING.md).
- **Background**: Remaining callbacks in `BrainEngineOptions` (`onSpokenAudioPlayNow`, `onSpokenDisplayTextChange`, `onSpokenAudioTextChange`) still borrow domain terms from the speech engine, and silent cognitive display text (`spokenDisplayText`) was historically placed inside `SpeechEngine` *(Note: `onEmotionChange` in `BrainEngine` has already been migrated to domain-neutral `onSentimentChange`, while top-level `AvatarBotOptions.onEmotionChange` handles avatar-layer events)*.
- **Future Plan**:
  - **Brain Dual-Track Store Split**: Expand `BrainStoreState` with **`displayText`** (visual display track including silent thinking hints and streaming chunks, subscribed by `UIEngine`) and **`spokenText`** (audio utterance track containing only speakable sentences, subscribed by `SpeechEngine`).
  - **Clean Domain-Neutral Callbacks**: Directly replace remaining legacy `onSpoken*` callback names ahead of `v1.0.0` GA with `onDisplayTextChange` and `onSpokenTextChange` (alongside already-migrated `onSentimentChange`).

### ✅ TODO 2: Tiered Multi-Knowledge RAG Retrieval (Implemented)
- **Delivered Architecture**:
  - **Tiered Multi-Pool Architecture**: Comprehensive support for cross-mode general knowledge (`knowledge` / `sharedKnowledge`) and mode-specific pools (`assistantKnowledge`, `companionKnowledge`, and `modes[customMode].knowledge`).
  - **Semantic Tagging & Conflict Directives**: Replaced arbitrary numerical multipliers with industry-standard semantic tagging (`[${currentMode} Mode]` / `[General Knowledge]`), stratified slot protection (mode-specific entries prioritized, general entries backfilling up to limit), and system prompt conflict directives ensuring LLMs and SLMs prioritize mode-specific guidelines.
  - **Dual-Track Retrieval Controls**: Fully supports `knowledgeLimit` (candidate entry cap, set to `0` for pure conversation) and `knowledgeFilter: false` (skips similarity filtering and injects raw entries for cloud LLM reasoning).

### ✅ TODO 3: `updateChatMessage` Signature Convergence to Pure Options Object (Implemented)
- **Delivered Architecture**:
  - **Eliminated Positional Overloads**: Completely eliminated the 6-positional argument overload signatures and `@deprecated` annotations, removing runtime `isOptionsObject` branching.
  - **Pure Options Signature Standard**: Unified both brain instance methods and standalone functions to `updateChatMessage(engine, id, text, options?: UpdateChatMessageOptions)` (supporting `streaming`, `reasoning`, `reasoningTimeMs`, `reasoningStreaming`, and `metadata`).
  - **Metadata Merging & Fallback Propagation**: Full support for shallow merging `metadata` on existing messages and transparently passing `metadata` when creating new messages via `addChatMessage` fallback.
  - **Comprehensive Call Site & Test Migration**: Upgraded all 11 internal caller sites and all unit test assertions to options objects.

### 📌 TODO 4: Speech Engine Cross-Domain Decoupling & Dynamic Coupling Registry (Active / Living RFC)
- **Specification**: Tracked in [Domain-Neutral Speech Engine Decoupling RFC](./docs/TODO-4-SPEECH-ENGINE-CLEAN-DECOUPLING.md).
- **Background**: The speech engine (`core/speech`) contains legacy artifacts from the monolithic origin (brain reasoning lifecycle `isProcessing`, subtitle bubble state `spokenDisplayText` with 6s timer, avatar tap throttle `onTapTimer`, setter playback side-effects `spokenAudioText = ...`, duplicate `DEFAULT_STT_MESSAGES` dictionary, and `setLocale` display label inference).
- **Future Plan**:
  - Complete the internal modernization and dead-code removal of the speech engine first.
  - Track cross-engine coupling items in the dynamic registry of TODO 4 (including eliminating the dual-dictionary split between `DEFAULT_STT_MESSAGES` and `locales/*.ts`, and resolving the top-level `onLocaleChange` triple-firing issue).
  - Converge all decoupled interfaces in the orchestrator (`core/orchestrator`) alongside Brain's TODO 1 and UI's TODO 5 for a 100% pure audio core architecture in `v1.0.0`.

### 📌 TODO 5: UI Engine Reactive Store & Cross-Domain Decoupling Specification (UI Internal Tier 1 & Tier 2 Completed ✅ / Pending Cross-Engine Convergence 📋)
- **Specification**: Tracked in [UI Engine Reactive Store Decoupling RFC](./docs/TODO-5-UI-ENGINE-REACTIVE-STORE-DECOUPLING.md).
- **Background**: The UI module (`core/ui`) was previously the only engine without its own `createBaseStore`, and both silent brain display text and UI button toasts routed through `speechEngine.spokenDisplayText`.
- **Delivered Milestones & Next Steps**:
  - **UI Internal Purification & Reactive Store (Completed ✅)**:
    - Converged multi-argument positional signatures (`updateVoiceStatus`, `updateMicState`, `updateBubble`, `initSkinModeChangeButton`) to pure Options objects, removed the dead `onTapTimer` property, and unified the 2D/3D skin mode toggle across all four layers (`skinModeButtonEl`, `#btn-skin-mode`, `enableSkinModeToggle`, and `ui.skinMode.ariaLabel`).
    - Created `createUiStore` (`createBaseStore<UiEngineState>`), implemented UI-owned 6-second `bubbleTimer` (`DEFAULT_BUBBLE_DISMISS_MS` in `core/constants.ts`) and `uiDom.toast()`, decoupled `events.ts` and `history.ts` from `speechEngine.spokenDisplayText`, and migrated to `playbackRate` and `consecutiveNoSpeechCount`.
    - Added the `@ai-avatar-bot/sdk/ui` subpath export, `CustomEnginesConfig.ui` custom engine replacement, automatic default `#stage` creation in `initUi(container)`, standalone self-driven `isMinimal` / `isHistoryOpen` DOM state synchronization (`[css-is-minimal]` / `[css-is-open]` + `inert` + 13 snake_case CSS custom properties), and shared defensive CSS visibility fallback helpers (`core/ui/utils.ts`).
  - **Cross-Engine Dual-Track & Brain Encapsulation Convergence (Pending with TODO 1 & TODO 4 📋)**: Wire up subscription to Brain's visual `displayText` track, align `langButtonEl` label SSOT, add 5 brain status i18n dictionary keys, and replace white-box brain memory access with `brainEngine.clearHistory()` *(migrating `isMuted` / `isContinuousSession`, `voiceLive.isActive`, and `i18nEngine` parameter names completed in TODO-7 Stage 6 ✅)*.

### 📌 TODO 6: Cross-Engine I18n Dictionary Single Source of Truth (SSOT) & Locale Synchronization Specification (I18n Internal Tier 1 Completed ✅ / Pending Cross-Engine Convergence 📋)
- **Specification**: Tracked in [Cross-Engine I18n Dictionary SSOT & Locale Sync RFC](./docs/TODO-6-I18N-DICTIONARY-SSOT-AND-LOCALE-SYNC.md).
- **Background**: Auditing `core/i18n` across all five sub-engines revealed 21 unreferenced translation keys in `core/i18n/locales/*.ts` (`speech.*` 8 keys, `prompt.*` 8 keys, `greeting.*` 3 keys, `welcome.*` 2 keys) due to duplicate hardcoded strings inside sub-engines, as well as top-level `onLocaleChange` triple-firing and duplicate `setLocale` calls between `subscribers.ts` and `speechEngine.setLocale()`.
- **Delivered Milestones & Next Steps**:
  - **I18n Core Purification & Contract Alignment (Completed ✅)**:
    - Extracted `core/i18n/types.ts` and added `validateI18nEngine()`; created `core/i18n/locales/index.ts` renaming `defaultLocales` to `DEFAULT_I18N_MESSAGES` and re-exporting it from `core/i18n/constants.ts` and top-level `core/constants.ts`.
    - Separated pure `BaseStore` data subscription (`i18nEngine.subscribe('locale')` aligned with the standard 2-argument `(newLocale, prevLocale)` contract) from the dedicated domain event `onLocaleChange(newLocale, labels, prevLocale)`; preserved both `t` and `translate` aliases.
    - Implemented recursive `deepMergeDictionary` and per-instance `localeLabels` state (supporting `options.localeLabels` and dynamic label registration via `addMessages`), removed the redundant `'ui.lang.buttonText'` key in favor of `LOCALE_LABELS.shortLabel`, widened `AvatarBotOptions.i18nMessages` to `Record<string, TranslationDictionary>`, and renamed `ui.engine.ariaLabel` to `ui.skinMode.ariaLabel` across all 4 locales.
  - **Cross-Engine Dictionary SSOT & Locale Sync Convergence (Pending with TODO 1, TODO 4, TODO 5 📋)**: Wire up the 21 unreferenced dictionary keys, centralize remaining hardcoded Chinese strings across sub-engines (UI brain status hints, STT status messages, rolling summary prompts, Tools interactive & validation messages) into `locales/*.ts`, and eliminate top-level `onLocaleChange` triple-firing *(async `customEngines.i18n` + `validateI18nEngine` integration completed in TODO-7 Stage 4 ✅; `ui.skinMode.ariaLabel` completed in Stage 5 ✅)*.

### ✅ TODO 7: Orchestrator (`core/orchestrator`) & Shared Layer (`core/constants`, `core/types`, `core/plugins`) Step-by-Step Refactoring Checklist (All 6 Stages Completed ✅)
- **Specification**: Tracked in [Orchestrator & Shared Layer Step-by-Step Audit & Refactoring Master Checklist](./docs/TODO-7-ORCHESTRATOR-AND-SHARED-CLEANUP.md) & [API Naming Conventions](./docs/API_NAMING_CONVENTIONS.md).
- **Background**: Following the completion of individual sub-engine audits, a comprehensive 6-stage checklist was established to audit and converge the orchestrator and shared foundation layers ahead of `v1.0.0`.
- **Delivered Milestones & Next Steps**:
  - **Stage 1: Shared Constants & Types Layer Convergence (Completed ✅)**:
    - Centralized all constant-derived shared union types into `core/types.ts` as the Single Source of Truth (SSOT) and re-exported them in a consolidated block at the top of `core/constants.ts` (eliminating `export *` symbol collisions in `core/index.ts` and restoring `| (string & {})` autocomplete hints on `MemoryClearTarget`).
    - Removed ambiguous `DEFAULT_MODEL_URL`, legacy shorthand `EMO_TARGET_MAP`, and `DEFAULT_REASONING_CONFIG`; added `DEFAULT_LIVE2D_URL` symmetric with `DEFAULT_VRM_URL`, and documented the 4 intentionally retained domain-friendly constant aliases (`DEFAULT_LIVE2D_URL`, `DEFAULT_VRM_URL`, `FINISH_REASON_MAP`, `BRAIN_FALLBACK_TYPE_MAP`) with `@remarks` JSDoc and a README reference table.
    - Removed duplicate alias getters (`BRAIN_FALLBACK_TYPE_MAP`, `FINISH_REASON_MAP`) from runtime `AiAvatarWidget` and `BrainEngine` instances, and unified the 2D/3D skin mode toggle option from `DEFAULT_ENABLE_ENGINE_TOGGLE` / `enableEngineToggle` / `isSkinModeToggleEnabled` into `DEFAULT_ENABLE_SKIN_MODE_TOGGLE` and `enableSkinModeToggle`.
  - **Stage 2: Top-Level `AvatarBotOptions` Cleanup & Event Alignment (Completed ✅)**:
    - Removed deprecated WebLLM aliases (`llmModel`, `llmFallbackModel`) across `AvatarBotOptions`, `AiAvatarWidget`, `setupBrainEngine`, and `BrainEngine`, unifying on `webLlmModel` and `webLlmFallbackModel`.
    - Removed redundant `allowModelDrop` alias and unified `NormalizedOptionsResult.isModelDropEnabled` to `enableModelDrop` across all layers; removed unused `SpeechEngineSetting` type alias.
    - Wired missing top-level options: completed the `isolateModeHistory` reactive chain (`options` ➔ `rootStore` ➔ `setupBrainEngine` ➔ `widget` ➔ `subscribers`), forwarded `localeLabels` to `i18nEngine`, declared `onTapAvatar(widget)` on `AvatarBotOptions`, and typed `emotionToolsOptions` as `EmotionToolsPluginOptions`.
    - Established the Mode A three-stage speech lifecycle (`onSpeakStart` once on first audio chunk ➔ `onSpeaking` per spoken sentence in continuous/streaming speech ➔ `onSpeakEnd` on queue completion), aligned remaining voice & locale callbacks to `onMicStateChange`, `onVoiceStatusChange`, and `onLocaleChange`, and converged `onAddChatMessage` / `onUpdateChatMessage` across both `AvatarBotOptions` and `BrainEngine` to a single `(item: ChatLogItem) => void` signature (removing `fn.length > 1` arity sniffing).
  - **Stage 3: Controller Instance `AiAvatarWidget` & `rootStore` Purification (Completed ✅)**:
    - Removed 11 redundant readonly option/callback proxy getters (`onLlmOomFallback`, `onAiProviderConnecting/Connected/Error`, `onReasoningStart/Chunk/End`, `onStreamChunk`, `webLlmFallbackModel`, `enableOomFallback`, `reasoning`) from `AiAvatarWidget`, and removed all remaining uppercase static constant getters from both `AiAvatarWidget` (11 getters) and `BrainEngine` (8 getters) — lowering the implementation burden for `customEngines.brain` and aligning all runtime instances with ESM `@ai-avatar-bot/sdk/constants`.
    - Fixed missing `options.onError` binding and moved `onReady`, `onMinimalTrigger`, and `onError` binding into `createAvatarWidget()` so errors and mount events during sub-engine / `customEngines.*` initialization are reliably captured; tightened `AiAvatarWidget.onMinimalTrigger` to receive `widget: AiAvatarWidget`.
    - Eliminated double writes across 9 brain config setters in `widget.ts` in favor of `rootStore`-driven unidirectional sync with equality guards in `subscribers.ts` and drift-recovery guards for `customEngines.brain`; added `rootStore` subscriptions for `enableModelDrop` and `enableSkinModeToggle` (with Headless UI DOM guards); stopped mutating `widget.options` inside suggestion setters.
    - Promoted `isMinimal` into `rootStore` (`AvatarBotStoreState`) and established an equality-guarded bidirectional bridge (`rootStore ⇄ uiDom.isMinimal`) in `subscribers.ts` for seamless Headless / `customEngines.ui` sync while preserving `isIframe` and initial callback behavior.
  - **Stage 4: Orchestrator Pipelines, Factories, Built-in Plugins & Voice Gender Sync (Completed ✅)**:
    - Typed `setupBrainEngine`'s `brainOptions` strictly as `BrainEngineOptions`, fixed `onLlmOomFallback` single-object `LlmOomFallbackInfo` forwarding (fixing nested `failedModel` wrapping), cleaned up 13 redundant destructuring self-defaults and hidden `options.brain?.compression`, and removed extra positional arguments from `onReasoningChunk` and `onReasoningEnd` (synced `example/demo.ts`).
    - Unified all 6 engine factories in `engine-factory.ts`: symmetrically passed `(engineOptions, widget)` to `brain`, `speech`, `tools`, and `skin` factories (completing full `SkinEngineOptions` for `customEngines.skin`), made `setupToolsEngine` async (`await customEngines.tools`), extracted `async setupI18nEngine` (with `validateI18nEngine` fallback while keeping `normalizeOptions` synchronous), and added `async setupUiEngine` with `try/catch` and Headless-safe fallback (remaining `tts`/`stt`/`ui`/`i18n` widget injection tracked in [TODO-8](./docs/TODO-8-CUSTOM-ENGINES-CONTEXT-INJECTION.md)).
    - Removed legacy `StreamSpeechState.buf`, migrated `pipeline-stream.ts` to the standalone pure function `drainSentences()` from `@ai-avatar-bot/sdk/speech`, removed the `@deprecated SpeechEngine.drainSentences` instance method, and unified internal orchestrator types on `AvatarBotStore` and `GetEnginesFn`.
    - Fixed non-streaming (`emitAnswer` / error) `skinEngine.gestureName = 'thinking'` and muted/error `speechEngine.isProcessing` reset across `onSpokenAudioPlayNow` and `pipeline-user.ts`.
    - Decoupled facial expressions and body gestures into dedicated built-in plugins: purified `DEFAULT_SUPPORTED_EMOTIONS` (7 facial emotions) & `createEmotionToolsPlugin` (`express_emotion` ➔ `setEmotion`), added `DEFAULT_SUPPORTED_GESTURES` (6 gestures), `DEFAULT_GESTURE_TOOL_NAME` (`'play_gesture'`), `createGestureToolsPlugin` (`play_gesture` ➔ `await playGesture` with error recovery), and top-level `enableGestureTools` / `gestureToolsOptions`.
    - Fixed dynamic gender and locale Neural TTS voice switching: extended `localeVoice(locale, gender)` for male/female voices across all 4 locales, updated `tts.setGender` & `tts.setLocale`, synced `speechEngine.neuralVoice` with `ttsEngine`, and derived initial `neuralVoice` in `normalizeOptions` from `speechGender || gender` and initial `locale`.
    - Added cross-layer orchestrator integration test suite (`test/unit/orchestrator/integration.test.ts`, 5 end-to-end chains covering SSE `<think>` dual-track reasoning, non-streaming retrieval/muted state resets, emotion vs. gesture tool channels, `avatarMode` dynamic switching, and sub-engine gender override priority) and fixed 3 mode-switch seam issues discovered during verification: prevented `brainEngine.chatLog` cross-mode leakage under `isolateModeHistory: true`, added `modes[mode].suggestedQuestions` / `suggestedTitle` rendering support in `CustomModeConfig` & `renderSuggestions`, and auto-restored `speechEngine.neuralVoice` when leaving a mode with a custom `voice`.
  - **Stage 5: Cross-Engine RFC Reconciliation, Accessibility/ID Alignment & Package-Wide Defensive UI State/CSS Convergence (Completed ✅)**:
    - Reconciled all 4 cross-engine RFCs (`TODO-1`, `TODO-4`, `TODO-5`, `TODO-6`) and `TODO-7` with full source line-anchor calibration, `onLocaleChange` terminology alignment, Stage 4.8 integration fixes, and `TODO-8` cross-linking.
    - Completed 4-layer naming consistency for the 2D/3D skin mode toggle by renaming `ui.engine.ariaLabel` ➔ `ui.skinMode.ariaLabel` (across all 4 locales) and `#btn-engine` ➔ `#btn-skin-mode`.
    - Built shared defensive CSS visibility helpers in `core/ui/utils.ts` (`isElementHiddenByStyle`, `applyHiddenFallback`, `applyOpacityHiddenFallback`, `applyStageMinimalFallback` — zero inline styles when CSS hides or animates an element, automatic fallback when CSS is omitted, and never setting `display: none` on `#stage` to protect WebGL canvases).
    - Enabled standalone `UiEngine` self-driven `isMinimal` (`[css-is-minimal]` + `inert`) and `isHistoryOpen` (`[css-is-open]` + `inert` + `aria-expanded`, fixing `onSetHistoryOpen` store sync), refactored `widget.showMinimalEl()` / `hideMinimalEl()`, unified all remaining `core/` UI visibility elements (`suggestionsEl`, `bubbleEl`, `skinModeButtonEl`, `voiceLiveEl`, `directWarnEl`), and exposed 13 snake_case CSS custom properties in `style/style.scss`.
  - **Stage 6: Package-Wide Cross-Engine Naming Consistency Audit & Bug Fixes (Completed ✅)**:
    - Formalized package-wide naming rules and deliberate-retention Architecture Decision Records (ADRs) in [`docs/API_NAMING_CONVENTIONS.md`](./docs/API_NAMING_CONVENTIONS.md) — covering the 4-tier boolean boundary, two-tier prefix rule, `<domain>Engine` naming, internal `resolved*` vs `safe*` conventions, `*Options` / `*Config` / `*Params` taxonomy, and event callback tenses.
    - **Skin (`core/skin`)**: Renamed `SkinEngine.switching` ➔ `isSwitching: boolean`, `Skin3DActionOption` / `Skin3DGestureOption` ➔ `Skin3DActionConfig` / `Skin3DGestureConfig`, `onGesture` ➔ `onGestureStart`, and removed unused `VRMSettings` alias.
    - **Speech (`core/speech`)**: Standardized `convoOn` / `continuousMode` ➔ `isContinuousSession` (`STTEngineOptions.getContinuousSession`) and `ttsMuted` ➔ `isMuted`, and cleared all 16 legacy `@deprecated` speech aliases.
    - **Brain (`core/brain`)**: Converged standalone `AiProviderOptions` and `LLMEngineOptions` to pure unprefixed field names (fixing 3 default-shadowing bugs on `model` / `maxTokens` / `isStream` in `initAiProvider` with regression tests), renamed `AiProviderEngine.ready` ➔ `isReady`, `LLMEngine.supported` ➔ `isSupported`, `BrainEngineOptions.llmIsStream` ➔ `webLlmIsStream`, `*FetchSetting*` ➔ `*FetchOptions*`, `onChatHistoryChanged` ➔ `onChatHistoryChange`, `onSummaryUpdated` ➔ `onSummaryUpdate`, and removed the remaining 2 `@deprecated` brain aliases.
    - **UI & Orchestrator (`core/ui`, `core/orchestrator`)**: Renamed `UiVoiceLiveState.active` ➔ `isActive`, `VoiceStatusOptions.i18n` / `MicStateOptions.i18n` ➔ `i18nEngine`, aligned `NormalizedOptionsResult` (`isMinimal`, `gender`, `neuralVoice`, `avatarMode`) and `SetupSpeechParams.neuralVoice`, exposed top-level `webLlmIsStream`, `aiProviderChatUrl`, `onStreamStart`, `onGestureStart/End/Error`, `onModelChangeError`, and fixed 2 forwarding bugs where `onVrmFileChangeSuccess(vrmUrl)` and `onModelChangeEnd(renderer, newMode)` dropped arguments.
  - **Second-Pass Orchestrator Audit & `TODO-8` Full `customEngines` Context Injection (Completed ✅ — [TODO-8](./docs/TODO-8-CUSTOM-ENGINES-CONTEXT-INJECTION.md))**:
    - Renamed `AiAvatarWidget.hiddenMinimalEl()` ➔ `hideMinimalEl()`, upgraded `widget.playGesture` to return `Promise<void>`, tightened `AvatarBotOptions` (`onMinimalTrigger`, `welcomeText*`, `greeting*`, `companionFallback`, `aiProviderResponseFormat`) & `CustomModeConfig.greeting`, and fixed Korean default greeting typos in `interaction.ts`.
    - Enabled full reactive data-driven `widget.reasoning` (`ReasoningOptions` with partial update merging via `normalizeReasoningOptions`, `rootStore.subscribe('reasoning')`, dynamic `showThinkingInBubble` reading in `pipeline-stream.ts`, and dynamic `brain.reasoning` reading in `ai-provider.ts` & `web-llm.ts`).
    - Fixed `onBrainFallback` `this === widget` binding, applied startup `modes[avatarMode].voice` override with baseline restore (`baseNeuralVoice` / `voiceBeforeModeOverride`), expanded `widget.onError` across `onLlmLoadError`/`onAiProviderError`/`onGestureError`/`onModelChangeError`/`handleAnswerError` and conditional fallback `onToolError` (when `options.onToolError` is omitted), and added bundler-safe non-production abort warnings (`isNonProductionEnv()` + `vite.iife.config.ts` `define`).
    - Completed all 8 `CustomEnginesConfig` factory slots: thin `(options, widget)` adapters for `tts`/`stt`, reordered `initAvatarBot` boot so `ui` receives `(container, stageEl, i18nEngine, widget)`, and added `CustomI18nContext` (`{ getWidget }`) for `i18n`; recorded the 3 retained knowledge base dual-alias ADRs in `docs/API_NAMING_CONVENTIONS.md`.
  - **Pre-GA Final Orchestrator Audit, Standalone Sub-Engines & Partial Replacement Hardening (2026-12-15 ✅)**:
    - Renamed `llmMaxTokens` ➔ `webLlmMaxTokens`; removed redundant `widget.setAiProviderHeaders()` (use `widget.aiProviderHeaders = ...`); replaced dead `*FallbackContext` options with 3-tier isomorphic `FallbackResponseConfig` (`modes[mode].fallback` ➔ `assistantFallback`/`companionFallback` ➔ universal `fallback` ➔ built-in multi-phrase defaults) paired with non-repeating `fallbackIndex` (`-1` initial) and `resetFallback()`; tightened `widget.playGesture`, `widget.tap`, and `AvatarBotStoreState.reasoning` as required.
    - Split emotion callbacks cleanly: migrated `BrainEngine` from `onEmotionChange` to domain-neutral `onSentimentChange`, and exposed top-level `AvatarBotOptions.onEmotionChange`, `onInterrupt`, `onLlmChatting`, `onLlmStreamChatting`, `onAiProviderChatting`, and `onAiProviderStreamChatting`.
    - Hardened standalone sub-engine usage (`initBrainEngine` built-in `reasoning` normalization/partial merge, `initDefaultTTSEngine` / `initSpeechEngine` automatic `neuralVoice` derivation from `(locale, gender)`, `setHistoryOpen` / `renderHistory` guards) and partial replacement (`customEngines.*` guards for Headless `ui`, minimal `speech` without `setMic`/`speakSeq`, minimal `tts` without `subscribe`, `tools`/`brain` guards, verified via integration Chain 7).
    - Extracted zero-dependency internal helper `core/utils.ts` (`isNonProductionEnv()`), enforced compile-time option key whitelisting (`KNOWN_AVATAR_BOT_OPTION_KEYS`) with non-production warnings & `Object.freeze` on `NormalizedOptionsResult.options`, removed duplicate runtime constant re-exports from `core/orchestrator/types.ts`, unified `notifyWidgetError()`, and fixed stale `speechEngine` capture races.
    - **Second Safety-Net Follow-up (2026-12-17 ✅)**: Fixed silent dropping of multi-locale dictionary objects (`Record<string, string>`) in `autoContinuePrompt` and `welcomeText*` (both orchestrator and standalone `initBrainEngine()`); tightened `AiAvatarWidget.isIframe` (`readonly`) and 9 tool event callbacks (`widget: AiAvatarWidget`); exposed `AiAvatarWidget.readonly modes` and added dynamic Headless UI DOM guards in `subscribers.ts` & `onVrmFileChangeSuccess` (verified via integration Chain 8); added symmetric `webLlmTemperature` (`DEFAULT_LLM_TEMPERATURE = 0.6`) and `aiProviderTemperature?: number | false` (`DEFAULT_AI_PROVIDER_TEMPERATURE = 0.4`, `false` omits `temperature` from default payloads).
    - **Third Safety-Net Audit & Partial Replacement Boundary Hardening (2026-12-18 ✅)**: Unified single `gender` option across `Brain`, `Speech`, and `Skin` (removed legacy `SpeechEngineOptions.getGender`); aligned `widget.modes` (on-demand merge preserving reference identity), `widget.availableModes`, and bidirectional pre-built `brain.avatarMode`; preserved `this` binding on Class-instance custom brain methods (`classifyEmotion`/`applyEmotionFromText`/`answerQuestion`); hardened `rootStore.aiProviderStatus` SSOT sync on custom brain handoff & 3-state `pingAiProvider()` plus `aiProviderHeaders` fallback; added `toolsEngine.tools` fallback (`getAiAvailableTools` + `normalizeTool`), `uiDom.updateBubble()` priority in `setupSpeechEngine`, synchronous `onModelChangeEnd` / pre-built `skin` `onReady` support, `ttsEngine.getState()?.speakSeq` finite guard, standalone `bindUiEvent` `isMinimal` sync, standalone `initBrainEngine({ i18nEngine })` locale inheritance, and zero-throw `Reflect.set`-based `assignPropertySafely()` for frozen/strict-Proxy Vue/React objects (verified via integration Chain 9; **44 / 44** test files, **795 / 795** unit tests passing).
    - **Fourth Safety-Net Audit, Single-Side `tts`/`stt` Hardening & Pre-built Instance Handoff Contract (2026-12-22 ✅)**: Converged `TapAvatarParams`/`UserPipelineParams`/`StreamPipelineParams` to required `getWidget` and aligned `AvatarBotOptions.onModelChangeEnd` (`newMode?: EngineMode`) with `resolvedMode` forwarding; guarded standalone `normalizeOptions()` against throwing/invalid/async `customEngines.i18n`; added `targetTool.execute` fallback when minimal `customEngines.tools` omits `executeToolDirectly`; fixed `setHistoryOpen` rendering when `bubbleEl` is absent and delegated `onSetHistoryOpen` directly to `setHistoryOpen`; switched `pipeline-stream.ts` `streamSpeechId` sentinel to `number | null` (supporting `beginSpeech() === 0`); eliminated all remaining raw sub-engine property writes in `core/speech/index.ts` and `core/orchestrator/` via `assignPropertySafely()`; symmetrically synced `isListening` into `speechEngine.store` (`onStatusChange` + `sttEngine.subscribe`), guarded `ttsEngine.getState()?.neuralVoice` and async `sttEngine.startListening()` rejections; made `SkinEngine.computeMouth` read/write (`undefined` when unset) with `#stage` `<canvas>` tap delegation and conditional `computeMouth` auto-bridging for pre-built `skin` (never auto-calling `setGender()` on boot), plus explicit top-level `locale`/`*Gender` boot sync for pre-built `brain`/`speech`/`tts`/`stt`; unified all `GENDER_MAP` membership checks across `core/` and cleaned `core/skin/resolver.ts` naming (verified via integration Chain 10; **44 / 44** test files, **807 / 807** unit tests passing).
    - **Fifth Safety-Net Audit: Speech/TTS/STT Extensibility, Skin Gender URL Protection, `LOCALE_MAP` SSOT & Configurable `/api/tts` Fallback (2026-12-24 ✅)**: Introduced `LOCALE_MAP` (`ZH_TW`/`EN_US`/`JA_JP`/`KO_KR`) as the single source of truth across all `core/` modules; tightened `STTEngine.locale` / `SpeechEngine.locale` / `SpeechEngine.gender` to `readonly`, made `TTSEngine.preloadAudio?` optional, added `| null` to `SpeechEngineOptions.customEngines.stt/tts`, narrowed `drainSentences` to `{ sentenceBuffer: string }` (removing legacy `buf?`), and removed duplicate re-exports in `core/speech/index.ts`; added 3-layer isomorphic `NeuralVoiceConfig` (`string | JSON map | resolver fn`), `ttsFetchAudio`, `ttsPlaybackRate`, `isMuted` (with boot UI button sync & `modes[mode].voice` coexistence), empty `ttsEndpoint: ''` pure-browser guard, dynamic `ttsEndpoint` `neuralDisabled` reset, streaming `assistantSpeechStartedAt` Barge-in fix, dynamic custom-locale `loadVoice` matching, and non-prod `widget.locale` warning; added symmetric runtime callback `get`/`set` on `tts.ts` & `stt.ts`, `WeakMap`-guarded pre-built `tts`/`stt` reverse sync & auto-chaining (+ minimal TTS `subscribe('isSpeaking')` end-detection fallback), and readonly `speechEngine.ttsEngine` / `sttEngine` getters; added `SkinModelUrlConfig` (`string | { female?, male? }`) with `setGender()` same-gender early return & single-string custom URL protection, upgraded `subscribers.ts` to 3 derived gender selectors for zero redundant lifecycles, established zero-exception 3-engine pre-built gender handoff (`brainGender`/`speechGender`/`skinGender`), distinguished `customEngines.tools` factory (retains filtered list) vs pre-built (merges missing `initialTools`), bridged minimal `customEngines.speech` without `subscribe` to `skinEngine.setIsSpeaking`, deduplicated SPA remount tap listeners via `WeakMap`, synced explicit `options.locale` to pre-built `i18n`, guarded all `core/ui` toolbar writes via `assignPropertySafely`, and hardened monorepo reference `/api/tts` (`shared/api/tts.ts` `createTtsHandler({ voiceFallbackMap, extraVoices })` defaulting to neutral `{}` + `TTS_VOICE_FALLBACK_MAP` env override, with DEMO `typescript/api/tts.ts` configuring `zh-TW-YunJheNeural -> zh-CN-YunxiNeural` fallback for the 2026-12-23 Microsoft Edge TTS upstream disconnect incident) (verified via updated Chain 10D & new Chain 11 `11A`–`11E`; **44 / 44** test files, **822 / 822** unit tests passing).

### 📌 Future Feature: Gesture-in-Progress Events & Playback State (`SkinEngine`)
- **Background**: `onGestureStart` / `onGestureEnd` currently wrap gesture dispatch rather than tracking live playback frames or true animation completion.
- **Planned Enhancements**:
  - Add reactive gesture playback state to `SkinEngineState` (e.g., `isPlayingGesture: boolean`, `activeGesture: string | null`).
  - Introduce gesture-in-progress event support (e.g., `onGestureProgress` / frame progress notifications) and align `onGestureEnd` with true animation completion (`THREE.AnimationMixer` `finished` event for 3D VRM and Live2D motion end callbacks for 2D).

---

## 🤝 Credits & Attribution

The foundational architecture and core design of this package are based on the open-source project [ai-avatar-bot](https://github.com/YuriCrystal/ai-avatar-bot) by **[YuriCrystal](https://github.com/YuriCrystal)**.

Sincere gratitude to the original author for the pioneering exploration and open-source contributions in Web digital human interaction, Live2D/VRM integration, WebGPU client-side inference, and voice lip-sync design!

---

## 📝 License

This project's source code is licensed under the [MIT License](LICENSE).
