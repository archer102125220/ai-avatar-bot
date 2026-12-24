# AI Avatar Bot

[![npm @beta](https://img.shields.io/npm/v/@ai-avatar-bot/sdk/beta.svg?label=npm%20%40beta)](https://www.npmjs.com/package/@ai-avatar-bot/sdk)
[![Beta Live Demo](https://img.shields.io/badge/demo-SDK%20Beta%20(Vercel)-000000?logo=vercel)](https://ai-avatar-bot-sdk-demo-beta.vercel.app)
[![Classic Demo](https://img.shields.io/badge/demo-Classic%20Iframe-000000?logo=vercel)](https://ai-avatar-bot-iframe-demo.vercel.app)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[繁體中文](./README_ZH.md) | English

> [!IMPORTANT]
> **🚧 Public Beta Notice (`@ai-avatar-bot/sdk@beta`)**: The flagship TypeScript SDK is currently in **Public Beta** (`v1.0.0-beta.x`) on npm while [Domain-Neutral Brain Decoupling](./typescript/docs/TODO-1-DOMAIN-NEUTRAL-BRAIN-DECOUPLING.md) is being finalized ahead of `v1.0.0` GA. For 5-stage branch governance, CI/CD pipelines, and release graduation SOPs, see [CONTRIBUTING.md](./CONTRIBUTING.md) and the [NPM & Vercel Deployment Playbook](./docs/NPM_AND_VERCEL_DEPLOYMENT_GUIDE.md).

> A lightweight, modular, and extensible Web AI Avatar (2D Live2D / 3D VRM) SDK ecosystem.

This project originated from the open-source exploration by [YuriCrystal/ai-avatar-bot](https://github.com/YuriCrystal/ai-avatar-bot), and has undergone extensive modular decomposition, architectural refactoring, and engineering standardization to form a modern Web AI Avatar package ecosystem ready for npm distribution.

---

## 📑 Table of Contents

- [📦 Package Matrix & Navigation](#-package-matrix--navigation)
- [📜 History & Archive Notice](#-history--archive-notice)
- [🌟 Core Architecture & Multi-Engine Design](#-core-architecture--multi-engine-design)
- [🚀 Quick Start](#-quick-start)
- [🛠️ Monorepo Development Commands](#️-monorepo-development-commands)
- [🗺️ Roadmap](#️-roadmap)
- [🤝 Credits & Attribution](#-credits--attribution)
- [📦 Third-Party Assets & License](#-third-party-assets--license)

---

## 📦 Package Matrix & Navigation

This Monorepo is organized into dedicated sub-packages for various usage scenarios and frontend technology stacks. The core SDK is crafted in **100% Native TypeScript** (compiled bundles cover ESM, CJS, and IIFE, seamlessly supporting both TypeScript and pure JavaScript projects):

| Package Directory | NPM Package | CI/CD & Release | Live Demo (Vercel) | Role & Characteristics | Quick Link |
| :--- | :--- | :---: | :--- | :--- | :---: |
| [`/typescript`](./typescript) | **`@ai-avatar-bot/sdk`** | ✅ Full CI + Auto CD (`@beta` / `@latest`) | [Beta Demo (Live)](https://ai-avatar-bot-sdk-demo-beta.vercel.app)<br>[Stable Demo (`main`)](https://ai-avatar-bot-sdk-demo.vercel.app) | **100% native TypeScript flagship SDK**. Modular subpath exports (`/brain`, `/skin`, etc.), dual ESM/IIFE CDN builds, ultra-lightweight core via optional peer dependencies, Serverless Edge Neural `/api/tts` demo integration, CLI asset sync tool, and 6+ framework plugins. | [📄 Docs](./typescript/README.md) |
| [`/iframe`](./iframe) | ❌ **Not Published** | ❌ **No CI/CD** (Demo Only) | [Classic Demo](https://ai-avatar-bot-iframe-demo.vercel.app) | **Classic standalone demo deployment**. Preserves the original iframe and `embed.js` one-line script embedding design for maximum DOM/CSS isolation and historical showcase. | [📄 Docs](./iframe/README.en.md) |
| [`/vue`](./vue) | **`@ai-avatar-bot/vue`** | 🚧 In Progress | `ai-avatar-bot-vue-demo` | Dedicated component library for **Vue 3**. Provides `<AiAvatarBot />` components and `useAvatar` composables. | [📁 Source](./vue) |
| [`/react`](./react) | **`@ai-avatar-bot/react`** | 🚧 In Progress | `ai-avatar-bot-react-demo` | Dedicated component library for **React 18 / 19**. Provides `<AiAvatarBot />` components and `useAvatar` hooks. | [📁 Source](./react) |

---

## 📜 History & Archive Notice

In the early stages, this project utilized a JavaScript prototype (`/vanilla-js`) to validate modular architecture, memory compression, tool calls, and cross-framework builds. After achieving complete feature validation and production standards, it has been fully ported and superseded by the native TypeScript core (`/typescript`).

- **Original Vanilla JS Prototype Baseline Archive**:
  - **Git Commit ID**: [`2e4cb12a4c689d8dc98a814211279ce0cb3ebf59`](https://github.com/archer102125220/ai-avatar-bot/commit/2e4cb12a4c689d8dc98a814211279ce0cb3ebf59)
  - **Git Tag**: `archive/vanilla-js-baseline`
- **Maintenance Policy**:
  - The `package/vanilla-js` directory has been officially archived and removed from active workspaces, with `/typescript` serving as the Single Source of Truth.
  - Pure JavaScript projects can directly consume the compiled ESM / CJS / IIFE distributions, or check the [`examples/vanilla-js`](./examples/vanilla-js) demo.

---

## 🌟 Core Architecture & Multi-Engine Design

The entire SDK adopts a highly decoupled "Multi-Engine Architecture", allowing developers to swap underlying implementations or completely take over the UI via Headless Mode:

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

### Core Engine Responsibilities:

1. 🧠 **Brain Engine**:
   * **Three-tier Auto-Fallback**: Remote AI Provider (Ollama / OpenAI API) ➔ Client-side WebLLM (browser WebGPU models) ➔ Bigram keyword instant retrieval.
   * **Reasoning Chain-of-Thought & Dual-Track Streaming (`createStreamParser`)**: Full support for DeepSeek-R1 / Hermes 3 thinking process separation (silent thinking during reasoning, deferred speech playback on spoken answer arrival).
   * **Two-Tier WebGPU OOM Fallback**: Gracefully and automatically switches to lightweight backup models when WebGPU memory overflows.
   * **Intelligent Context Compression**: Sliding window and rolling summary strategies with cascading dual-track budgets to prevent WebGPU VRAM overflow and token limits.
   * **Auto-Continue Responses**: Automatically bypasses single-response token truncation to produce seamless long answers.
   * **Declarative Persona Compiler & Isolated Mode Memory**: Declarative `PersonaProfile` compilation, prompt injection defense (`<reference_data>`), automated Neural Voice switching, and per-mode isolated conversation memory (`isolateModeHistory`) with smooth initial inheritance.
   * **Private Reactive State Store**: Mutex lock for background memory summarization (`isSummarizing`) and conversation sequencing (`chatSeq`, `fallbackIndex`) internally encapsulated via WeakMap reactive store, automatically triggering `onSummarizingChange` lifecycle events.
2. 🗣️ **Speech Engine**:
   * Integrates browser Speech Recognition (STT) and Microsoft Neural TTS.
   * Supports real-time voice barge-in, companion continuous dialogue, audio streaming queue, and real-time lip sync.
3. 🎭 **Skin Engine**:
   * Dual rendering support for 2D (Live2D via Pixi.js) and 3D (VRM via Three.js).
   * Built-in 8+ emotional gestures (happy, surprised, thinking, wave, bow, relax, etc.), custom model loading, pointer look tracking configuration, and secure drag-and-drop outfit swapping.
4. 🛠️ **Tools Engine**:
   * Standardized Function Calling supporting client rule matching, AI semantic invocation, and hybrid routing.
   * Built-in Human-in-the-loop authorization dialogs and JSON Schema parameter validation.
5. 🖥️ **UI Engine**:
   * Modern out-of-the-box floating dock, chat bubbles, collapsible thought history panels, and settings drawers.
   * Supports **Headless Mode**, allowing developers to completely hide the default UI and build custom interfaces with Vue or React.
6. 🌐 **I18n Engine**:
   * Built-in locale dictionaries (`DEFAULT_I18N_MESSAGES`) for Traditional Chinese (`zh-TW`), English (`en-US`), Japanese (`ja-JP`), and Korean (`ko-KR`), with recursive deep merging and dynamic custom locale registration (e.g., Simplified Chinese `zh-CN`).

---

## 🚀 Quick Start

### 1. Installation

```bash
# Public Beta channel (current pre-v1.0.0 GA)
yarn add @ai-avatar-bot/sdk@beta
npm install @ai-avatar-bot/sdk@beta

# Official Stable channel (after v1.0.0 graduation)
yarn add @ai-avatar-bot/sdk
npm install @ai-avatar-bot/sdk
```

### 2. TypeScript / Modern Frontend Project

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
  welcomeText: 'Hello! I am your AI Avatar assistant.'
};

const widget: AiAvatarWidget = await initAvatarBot(options);
```

### 3. Pure JavaScript (ESM / Bundler)

This package compiles to standard ESM and CJS bundles, ready to be used directly in pure JavaScript projects:

```javascript
import { initAvatarBot } from '@ai-avatar-bot/sdk';
import '@ai-avatar-bot/sdk/style.css';

const widget = await initAvatarBot({
  container: document.getElementById('avatar-container'),
  avatarMode: 'assistant',
  gender: 'female',
  welcomeText: 'Hello! I am your AI Avatar assistant.'
});
```

> 📖 **Full Options & Guides**: See [TypeScript Documentation](./typescript/README.md).

---

## 🛠️ Monorepo Development Commands

This project uses Yarn Workspaces to manage sub-packages:

```bash
# Start core TypeScript development server
yarn dev:ts

# Start Vue 3 development server
yarn dev:vue

# Start React development server
yarn dev:react

# Start Iframe classic version development server
yarn dev:iframe

# Start framework direct integration examples (Vanilla TS / JS / React / Vue / Next / Nuxt / Angular / Analog)
yarn dev:example:ts
yarn dev:example:js
yarn dev:example:react
yarn dev:example:vue
yarn dev:example:next
yarn dev:example:nuxt
yarn dev:example:angular
yarn dev:example:analog

# Run full TypeScript package verification (branch/SemVer guard, typecheck, unit tests, smoke test, lint)
yarn verify:version
yarn typecheck:ts
yarn test:ts
yarn test:ts:smoke
yarn lint:ts

# Run cross-framework end-to-end build & verification matrix
yarn test:matrix:all

# Build core SDK library (`typescript/dist`), standalone Vercel SPA demo (`typescript/dist-demo`), or all workspaces
yarn build:ts
yarn build:ts:demo
yarn build
```

### Self-Hosted Serverless `/api/tts` Proxy Configuration

The monorepo includes a reusable Node.js / Vercel Serverless neural TTS proxy at [`shared/api/tts.ts`](./shared/api/tts.ts) (used by local `yarn dev` via [`shared/vite-api-plugin.ts`](./shared/vite-api-plugin.ts) and deployed to Vercel via [`typescript/api/tts.ts`](./typescript/api/tts.ts); never bundled into `@ai-avatar-bot/sdk`).

- **Neutral Default & Programmatic Factory**: `shared/api/tts.ts` exports `createTtsHandler({ voiceFallbackMap?, extraVoices? })` with `voiceFallbackMap` defaulting to `{}` (no cross-region voice substitution — synthesis failures return HTTP `502` and the frontend smoothly falls back to browser `window.speechSynthesis`).
- **Demo Entry (`typescript/api/tts.ts`)**: Explicitly configures `voiceFallbackMap: { 'zh-TW-YunJheNeural': 'zh-CN-YunxiNeural' }` (and attaches `X-TTS-Fallback-Voice` on fallback) to mitigate the upstream Microsoft Edge TTS disconnect observed on `zh-TW-YunJheNeural`. `shared/vite-api-plugin.ts` prioritizes the sub-package's own `api/*.ts` before falling back to `shared/api/*.ts`, keeping local `yarn dev` and Vercel production behavior identical.
- **Environment Variables for Self-Hosters**:
  - `TTS_ALLOWED_HOSTS`: Comma-separated extra allowed origins/hosts beyond same-origin and `localhost` (e.g. `demo.example.com,app.example.com`).
  - `TTS_VOICE_FALLBACK_MAP`: Optional runtime JSON map overriding code-level `voiceFallbackMap` without redeploying (e.g. `{"zh-TW-YunJheNeural":"zh-HK-WanLungNeural"}`, or `{"zh-TW-YunJheNeural":""}` to disable a fallback).

---

## 🗺️ Roadmap

- [x] **Phase 1: Vanilla JS Core Refactoring & Feature Completeness**
  - Multi-engine modularization (Brain, Speech, Skin, Tools, UI, i18n)
  - Live2D + VRM dual rendering engine integration
  - WebLLM + Cloud AI Provider fallback and Auto-Continue
  - Memory management, safe Tool Call pruning, and context compression pipeline
  - Vite / Webpack zero-config offline asset plugins
  - *(Completed and archived at commit `2e4cb12a4c689d8dc98a814211279ce0cb3ebf59`)*
- [x] **Phase 2: TypeScript Strict Porting & npm Release Hardening (`/typescript`)**
  - Complete 100% native TS porting with full declaration files
  - Modular subpath exports (`/brain`, `/skin`, `/speech`, `/tools`, `/i18n`, `/ui`, `/constants`, `/types`, `/plugins`)
  - Dual-build CDN ecosystem (ESM `+esm` and traditional `<script>` IIFE `window.AiAvatarBot`)
  - Externalized heavy dependencies & optional peerDependencies for an ultra-lightweight modular core
  - AI Reasoning (Chain-of-Thought) and `createStreamParser` dual-track architecture
  - Two-tier WebGPU OOM adaptive fallback mechanism
  - Built-in static asset sync CLI (`sync`) and 6+ framework plugins (Vite, Next, Nuxt, Webpack...)
  - Cross-platform automated test suite (comprehensive Vitest unit & cross-engine integration suites, TypeScript compile-time checks, Playwright E2E smoke test, 100% pass rate)
- [ ] **Phase 3: Vue 3 & React Official Wrapper Component Libraries (`/vue`, `/react`)**
  - Develop `<AiAvatarBot />` components and reactive Hooks / Composables
- [ ] **Phase 4: Public npm Release & Multi-Package Maintenance**
  - [x] Publish `@ai-avatar-bot/sdk` Public Beta (`@beta`) to npm with 5-stage GitHub Actions CI/CD, Husky SemVer branch guards, and live Vercel Demo deployments (with Serverless Edge Neural `/api/tts`)
  - [ ] Graduate `@ai-avatar-bot/sdk` to `v1.0.0` (`@latest`) after Domain-Neutral Brain Decoupling, followed by `@ai-avatar-bot/vue` and `@ai-avatar-bot/react` releases

---

## 🤝 Credits & Attribution

The architecture and core inspiration of this project originate from **[YuriCrystal](https://github.com/YuriCrystal)** and the open-source repository [ai-avatar-bot](https://github.com/YuriCrystal/ai-avatar-bot).

Sincere gratitude to the original author for the pioneering exploration and open-source contributions in Web digital human interaction, Live2D/VRM integration, WebGPU client-side inference, and voice lip-sync design!

---

## 📦 Third-Party Assets & License

The original source code created in this project is licensed under the **[MIT License](LICENSE)**.

> ⚠️ **Important Notice**: Third-party runtimes and model assets referenced in this project (Live2D Cubism Core proprietary license, Haru/Natori sample models, Hatsune Miku/Rockman VRM character models, etc.) are governed by their respective authors' licenses and **are NOT covered by this project's MIT License**. Please review the [Third-Party Assets & License Disclaimers](./typescript/README.md#-third-party-assets--licenses-must-read) before commercial use or distribution.
