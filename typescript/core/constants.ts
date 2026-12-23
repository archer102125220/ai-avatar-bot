import type {
  AvatarState,
  AvatarMode,
  Gender,
  FitMode,
  EngineMode,
  AutoContinueMode,
  ChatRole,
  ChatSource,
  CompressionStrategy,
  MemoryClearTarget,
  AiProviderPingStrategy,
  AiProviderStatus,
  PromptPlaceholder,
  DataFenceTag,
  Default2DConfig,
  Default3DCameraConfig,
  ToolRoutingMode,
  ToolResultMode,
  ToolCancelReason,
  LlmFinishReason,
  BrainEngineType,
  ReasoningMode,
  ReasoningOptions
} from './types';

// ============================================================================
// Shared Types Re-export (二次導出：單一真實來源 SSOT 為 ./types)
// ============================================================================
// All constant-derived shared union types and config interfaces are centrally
// defined in `./types` (`@ai-avatar-bot/sdk/types`) as the Single Source of Truth.
// They are re-exported here so developers importing from `@ai-avatar-bot/sdk/constants`
// can conveniently access constant maps and their companion types together,
// while guaranteeing 100% type identity and zero `export *` conflict in `core/index.ts`.
export type {
  AvatarState,
  AvatarMode,
  Gender,
  FitMode,
  EngineMode,
  AutoContinueMode,
  ChatRole,
  ChatSource,
  CompressionStrategy,
  MemoryClearTarget,
  AiProviderPingStrategy,
  AiProviderStatus,
  PromptPlaceholder,
  DataFenceTag,
  Default2DConfig,
  Default3DCameraConfig,
  ToolRoutingMode,
  ToolResultMode,
  ToolCancelReason,
  LlmFinishReason,
  BrainEngineType,
  ReasoningMode
};

/**
 * Avatar lifecycle state mapping enum.
 */
export const STATE_MAP = {
  /** Idle state. */
  IDLE: 'idle',
  /** Loading state. */
  LOADING: 'loading',
  /** Ready state. */
  READY: 'ready',
  /** Error state. */
  ERROR: 'error'
} as const;

/**
 * Avatar personality role mode mapping enum.
 */
export const AVATAR_MODE_MAP = {
  /** Companion mode preset bundle. */
  companion: 'companion',
  /** Assistant mode preset bundle. */
  assistant: 'assistant'
} as const;

/**
 * Default avatar personality role mode.
 */
export const DEFAULT_AVATAR_MODE: AvatarMode = AVATAR_MODE_MAP.assistant;

/**
 * Default flag indicating whether conversation memory module is enabled.
 */
export const DEFAULT_ENABLE_MEMORY = true;

/**
 * Default maximum conversation history turns preserved (1 turn = 1 user message + 1 AI response).
 */
export const DEFAULT_MAX_HISTORY_TURNS = 6;

/**
 * Conversation context compression strategy mapping enum.
 */
export const COMPRESSION_STRATEGY_MAP = {
  /** Sliding window strategy (preserves most recent full dialogue turns within turn and character budget). */
  SLIDING_WINDOW: 'sliding-window',
  /** Rolling summary strategy (automatically summarizes earlier dialogues into system prompts in the background). */
  ROLLING_SUMMARY: 'rolling-summary',
  /** Pass-through mode (no compression, sends entire raw history). */
  NONE: 'none'
} as const;

/**
 * Default conversation context compression strategy.
 */
export const DEFAULT_COMPRESSION_STRATEGY: CompressionStrategy =
  COMPRESSION_STRATEGY_MAP.SLIDING_WINDOW;

/**
 * Default global context total character budget limit.
 */
export const DEFAULT_MAX_TOTAL_CHARS = 4000;

/**
 * Default maximum conversation turns for in-browser WebLLM engine (conserves VRAM).
 */
export const DEFAULT_WEB_LLM_MAX_TURNS = 3;

/**
 * Default character budget limit for in-browser WebLLM engine.
 */
export const DEFAULT_WEB_LLM_MAX_CHARS = 1500;

/**
 * Default maximum conversation turns for cloud AI Provider engine.
 */
export const DEFAULT_AI_PROVIDER_MAX_TURNS = 8;

/**
 * Default character budget limit for cloud AI Provider engine.
 */
export const DEFAULT_AI_PROVIDER_MAX_CHARS = 6000;

/**
 * Default turn threshold to trigger rolling summary updates in the background.
 */
export const DEFAULT_SUMMARY_THRESHOLD_TURNS = 4;

/**
 * Default number of recent full dialogue turns kept intact in rolling summary mode.
 */
export const DEFAULT_SUMMARY_RECENT_TURNS = 2;

/**
 * Default maximum character length limit for generated rolling summary.
 */
export const DEFAULT_SUMMARY_MAX_CHARS = 1000;

/**
 * Default LocalStorage persistence key for conversation memory.
 */
export const DEFAULT_MEMORY_KEY = 'avatar-widget-memory';

/**
 * Current conversation memory schema version.
 */
export const CURRENT_MEMORY_VERSION = 1;

/**
 * Current mode-scoped memory bucket schema version.
 */
export const CURRENT_MODE_MEMORY_VERSION = 1;

/**
 * Default flag indicating whether to isolate memory history per mode.
 */
export const DEFAULT_ISOLATE_MODE_HISTORY = false;

/**
 * 對話記憶清除目標常數映射 (Memory Clear Targets)
 */
export const MEMORY_CLEAR_TARGET_MAP = {
  /** 清除全域歷史、摘要及所有模式獨立記憶 Bucket */
  ALL: 'all',
  /** 清除當前運作模式之歷史與摘要（若未啟用模式隔離則清除全域） */
  CURRENT: 'current',
  /** 僅清除全域歷史與摘要，保留各模式之獨立記憶 */
  GLOBAL: 'global'
} as const;

/**
 * Default in-browser LLM model identifier (WebLLM).
 */
export const DEFAULT_LLM_MODEL = 'Hermes-3-Llama-3.1-8B-q4f32_1-MLC';

/**
 * Fallback in-browser LLM model identifier for memory-constrained devices (WebLLM).
 */
export const DEFAULT_LLM_FALLBACK_MODEL = 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC';

/**
 * Default AI Provider server model identifier (e.g. Ollama).
 */
export const DEFAULT_AI_PROVIDER_MODEL = 'hermes3:latest';

/**
 * AI Provider health-check ping strategy mapping enum.
 */
export const AI_PROVIDER_PING_STRATEGY_MAP = {
  /** Eager: ping immediately in background during initialization (non-blocking). */
  EAGER: 'eager',
  /** Lazy: defer first ping check until first user inference request. */
  LAZY: 'lazy',
  /** Manual: never ping automatically, developer triggers explicitly via widget.pingAiProvider(). */
  MANUAL: 'manual'
} as const;

/**
 * Default AI Provider health-check ping strategy.
 */
export const DEFAULT_AI_PROVIDER_PING_STRATEGY: AiProviderPingStrategy =
  AI_PROVIDER_PING_STRATEGY_MAP.EAGER;

/**
 * AI Provider connection status mapping enum.
 */
export const AI_PROVIDER_STATUS_MAP = {
  /** Idle state before any ping attempt. */
  IDLE: 'idle',
  /** Actively pinging or connecting to AI provider. */
  CONNECTING: 'connecting',
  /** Successfully pinged and connected to AI provider. */
  CONNECTED: 'connected',
  /** Ping or connection failed. */
  ERROR: 'error'
} as const;

/**
 * Default initial AI Provider connection status.
 */
export const DEFAULT_AI_PROVIDER_STATUS: AiProviderStatus =
  AI_PROVIDER_STATUS_MAP.IDLE;

/**
 * Default reasoning start tag.
 * @experimental Reasoning output is currently experimental.
 */
export const REASONING_START_TAG = '<think>';

/**
 * Default reasoning end tag.
 * @experimental Reasoning output is currently experimental.
 */
export const REASONING_END_TAG = '</think>';

/**
 * Fallback / alternative reasoning start tag (used by some models/templates).
 * @experimental Reasoning output is currently experimental.
 */
export const REASONING_ALT_START_TAG = '<thought>';

/**
 * Fallback / alternative reasoning end tag (used by some models/templates).
 * @experimental Reasoning output is currently experimental.
 */
export const REASONING_ALT_END_TAG = '</thought>';

/**
 * AI reasoning / thinking capture and enforcement mode mapping enum.
 * @experimental AI reasoning output is currently experimental.
 */
export const REASONING_MODE_MAP = {
  /** Automatically detect native reasoning tags (<think>, <thought>, reasoning_content). Default mode. */
  auto: 'auto',
  /** Force reasoning by automatically injecting step-by-step thinking instructions into system prompt. */
  always: 'always',
  /** Disables reasoning capture and instructs engine to skip thinking. */
  never: 'never'
} as const;

/**
 * Default configuration options for AI reasoning and thinking process.
 * @experimental AI reasoning output is currently experimental.
 */
export const DEFAULT_REASONING_OPTIONS: ReasoningOptions & {
  mode: ReasoningMode;
  showThinkingInBubble: boolean;
} = {
  mode: REASONING_MODE_MAP.auto,
  showThinkingInBubble: true
};

/**
 * 提示詞範本占位符常數映射 (Prompt Template Placeholders)
 */
export const PROMPT_PLACEHOLDER_MAP = {
  /** 分層 RAG 外部知識庫參考區塊占位符 */
  RAG: '{{rag}}',
  /** 結構化人設編譯區塊占位符 */
  PERSONA: '{{persona}}',
  /** 語言規則與性格語氣占位符 */
  STYLE: '{{style}}',
  /** 訪客記憶稱呼占位符 */
  MEMORY: '{{memory}}',
  /** 長期滾動摘要占位符 */
  SUMMARY: '{{summary}}',
  /** 自訂外部上下文占位符 */
  CUSTOM: '{{custom}}'
} as const;

/**
 * 外部不可信資料圍欄標籤常數映射 (Data Fence Tags)
 */
export const DATA_FENCE_TAG_MAP = {
  /** 知識庫外部資料圍欄標籤 */
  RAG: 'reference_data',
  /** 自訂上下文外部資料圍欄標籤 */
  CUSTOM: 'custom_context'
} as const;

/**
 * Default maximum generated tokens for in-browser WebLLM engine.
 */
export const DEFAULT_LLM_MAX_TOKENS = 1024;

/**
 * Default sampling temperature for in-browser WebLLM engine.
 */
export const DEFAULT_LLM_TEMPERATURE = 0.6;

/**
 * Default maximum generated tokens for cloud AI Provider engine.
 */
export const DEFAULT_AI_PROVIDER_MAX_TOKENS = 2048;

/**
 * Default sampling temperature for cloud AI Provider engine.
 */
export const DEFAULT_AI_PROVIDER_TEMPERATURE = 0.4;

/**
 * Default flag indicating whether auto-continuation is enabled when response is truncated by token limits.
 */
export const DEFAULT_ENABLE_AUTO_CONTINUE = false;

/**
 * Default maximum number of auto-continuation iterations per user turn.
 */
export const DEFAULT_MAX_AUTO_CONTINUATIONS = 3;

/**
 * Auto-continuation output delivery mode mapping enum.
 */
export const AUTO_CONTINUE_MODE_MAP = {
  /** Stream mode: plays TTS and displays text immediately, chaining continuation chunks seamlessly. */
  STREAM: 'stream',
  /** Buffered mode: waits for all continuation segments to complete before rendering audio and text. */
  BUFFERED: 'buffered'
} as const;

/**
 * Default auto-continuation output delivery mode.
 */
export const DEFAULT_AUTO_CONTINUE_MODE: AutoContinueMode =
  AUTO_CONTINUE_MODE_MAP.STREAM;

/**
 * Emotion animation target value mapping enum.
 */
export const EMOTION_TARGET_MAP = {
  /** Target value for happy emotion. */
  happy: 0.65,
  /** Target value for surprised emotion. */
  surprised: 0.6,
  /** Target value for sad emotion. */
  sad: 0.5,
  /** Target value for thinking emotion. */
  thinking: 0.6,
  /** Target value for angry emotion. */
  angry: 0.7,
  /** Target value for relaxed emotion. */
  relaxed: 0.5
} as const;

/**
 * Avatar skin rendering engine mode mapping enum.
 */
export const ENGINE_MODE_MAP = {
  /** 2D Live2D rendering engine mode. */
  twoDimensional: '2d',
  /** 3D VRM rendering engine mode. */
  threeDimensional: '3d'
} as const;

/**
 * Default initial skin rendering engine mode.
 */
export const DEFAULT_START_MODE: EngineMode = ENGINE_MODE_MAP.twoDimensional;

/**
 * Default root URL path for 3D VRMA animation files.
 */
export const DEFAULT_VRMA_ROOT_PATH = '/avatar-skin/3d-model/vrma/';

/**
 * Default 3D animation crossfade transition blending duration in seconds.
 */
export const DEFAULT_3D_CROSSFADE_DURATION = 0.3;

/**
 * Default 3D occasional idle variant random trigger interval range in milliseconds [min, max].
 * Triggers a special idle gesture every 10 ~ 20 seconds.
 */
export const DEFAULT_3D_IDLE_VARIANT_INTERVAL: [number, number] = [
  10000, 20000
];

/**
 * Default 3D built-in standard gesture metadata map (standard sub-path suffix and default pointerLook behavior).
 */
export const DEFAULT_3D_GESTURE_MAP = {
  // Common idle loop motions
  'idle-1': { urlSuffix: 'common/idle-1.vrma', pointerLook: true },
  'idle-2': { urlSuffix: 'common/idle-2.vrma', pointerLook: true },

  // Common interactive / reaction motions
  'look-around': { urlSuffix: 'common/look-around.vrma', pointerLook: true },
  relax: { urlSuffix: 'common/relax.vrma', pointerLook: true },
  surprised: { urlSuffix: 'common/surprised.vrma', pointerLook: true },
  appearing: { urlSuffix: 'common/appearing.vrma', pointerLook: true },
  bow: { urlSuffix: 'common/bow.vrma', pointerLook: false },
  goodbye: { urlSuffix: 'common/goodbye.vrma', pointerLook: true },
  liked: { urlSuffix: 'common/liked.vrma', pointerLook: true },
  waiting: { urlSuffix: 'common/waiting.vrma', pointerLook: true },
  thinking: { urlSuffix: 'common/thinking.vrma', pointerLook: true },
  thankful: { urlSuffix: 'common/thankful.vrma', pointerLook: true },

  // Common talking motions pool
  'talking-1': {
    urlSuffix: 'common/talking/talking-1.vrma',
    pointerLook: true
  },
  'talking-2': {
    urlSuffix: 'common/talking/talking-2.vrma',
    pointerLook: true
  },
  'talking-3': {
    urlSuffix: 'common/talking/talking-3.vrma',
    pointerLook: true
  },
  'talking-4': {
    urlSuffix: 'common/talking/talking-4.vrma',
    pointerLook: true
  },

  // Female-specific idle variants & greetings
  'idle-female-1': {
    urlSuffix: 'female/idle-female-1.vrma',
    pointerLook: false
  },
  'idle-female-2': {
    urlSuffix: 'female/idle-female-2.vrma',
    pointerLook: true
  },
  'standing-greeting': {
    urlSuffix: 'female/standing-greeting.vrma',
    pointerLook: true
  },

  // Male-specific idle variants & greetings
  'idle-male-1': { urlSuffix: 'male/idle-male-1.vrma', pointerLook: true },
  'idle-male-2': { urlSuffix: 'male/idle-male-2.vrma', pointerLook: true },
  salute: { urlSuffix: 'male/salute.vrma', pointerLook: true }
} as const;

/**
 * Default 3D action pools configuration.
 */
export const DEFAULT_3D_POOLS = {
  /** Default base idle loop actions. */
  idlePool: ['idle-1', 'idle-2'],
  /** Default speaking speech motions pool. */
  talkingPool: ['talking-1', 'talking-2', 'talking-3', 'talking-4'],
  /** Default occasional idle variant actions by gender. */
  idleVariants: {
    female: [
      { name: 'idle-female-1', pointerLook: false },
      { name: 'idle-female-2', pointerLook: true }
    ],
    male: [
      { name: 'idle-male-1', pointerLook: true },
      { name: 'idle-male-2', pointerLook: true }
    ]
  },
  /** Default greeting action played after avatar is ready. */
  greetings: {
    female: {
      name: 'standing-greeting',
      pointerLook: false
    },
    male: {
      name: 'salute',
      pointerLook: false
    }
  },
  /** Default tap feedback gesture keys. */
  tapGestures: ['goodbye', 'bow', 'waiting']
} as const;

/**
 * Screen aspect framing fit mode mapping enum.
 */
export const FIT_MODE_MAP = {
  /** Half-body framing mode. */
  HALF: 'half',
  /** Full-body framing mode. */
  FULL: 'full'
} as const;

/**
 * Default screen framing fit mode.
 */
export const DEFAULT_FIT_MODE: FitMode = FIT_MODE_MAP.FULL;

/**
 * Default 2D Live2D zoom scale in half-body mode.
 */
export const DEFAULT_2D_HALF_ZOOM = 1.9;

/**
 * Default 2D Live2D zoom scale in full-body mode.
 */
export const DEFAULT_2D_FULL_ZOOM = 1.0;

/**
 * Default 2D Live2D zoom scale (linked to default fit mode).
 */
export const DEFAULT_2D_ZOOM: number = DEFAULT_2D_FULL_ZOOM;

/**
 * Default 2D Live2D horizontal offset pixels.
 */
export const DEFAULT_2D_OFFSET_X = 0;

/**
 * Default 2D Live2D vertical offset pixels.
 */
export const DEFAULT_2D_OFFSET_Y = 0;

/**
 * Default 2D Live2D model anchor coordinates in half-body mode.
 */
export const DEFAULT_2D_HALF_ANCHOR = Object.freeze({
  x: 0.5,
  y: 1.0
});

/**
 * Default 2D Live2D model anchor coordinates in full-body mode (y=3.0 reserves top dialogue bubble margin).
 */
export const DEFAULT_2D_FULL_ANCHOR = Object.freeze({
  x: 0.5,
  y: 3.0
});

/**
 * Default 2D Live2D model anchor coordinates (linked to default fit mode).
 */
export const DEFAULT_2D_ANCHOR: Readonly<{ x: number; y: number }> =
  DEFAULT_2D_FULL_ANCHOR;

/**
 * Default 3D VRM camera field of view (FOV) in half-body mode.
 */
export const DEFAULT_3D_HALF_CAMERA_FOV = 26;

/**
 * Default 3D VRM camera field of view (FOV) in full-body mode.
 */
export const DEFAULT_3D_FULL_CAMERA_FOV = 30;

/**
 * Default 3D VRM camera field of view (FOV) (linked to default fit mode).
 */
export const DEFAULT_3D_CAMERA_FOV: number = DEFAULT_3D_FULL_CAMERA_FOV;

/**
 * Default 3D VRM camera near clipping plane distance.
 */
export const DEFAULT_3D_CAMERA_NEAR = 0.1;

/**
 * Default 3D VRM camera far clipping plane distance.
 */
export const DEFAULT_3D_CAMERA_FAR = 20;

/**
 * Default 3D VRM camera world position in half-body mode.
 */
export const DEFAULT_3D_HALF_CAMERA_POSITION = Object.freeze({
  x: 0,
  y: 1.4,
  z: 2.5
});

/**
 * Default 3D VRM camera world position in full-body mode.
 */
export const DEFAULT_3D_FULL_CAMERA_POSITION = Object.freeze({
  x: 0,
  y: 1.0,
  z: 3.5
});

/**
 * Default 3D VRM camera world position (linked to default fit mode).
 */
export const DEFAULT_3D_CAMERA_POSITION: Readonly<{
  x: number;
  y: number;
  z: number;
}> = DEFAULT_3D_FULL_CAMERA_POSITION;

/**
 * Default 3D VRM camera target lookAt coordinates in half-body mode.
 */
export const DEFAULT_3D_HALF_CAMERA_LOOK_AT = Object.freeze({
  x: 0,
  y: 1.2,
  z: 0
});

/**
 * Default 3D VRM camera target lookAt coordinates in full-body mode.
 */
export const DEFAULT_3D_FULL_CAMERA_LOOK_AT = Object.freeze({
  x: 0,
  y: 0.9,
  z: 0
});

/**
 * Default 3D VRM camera target lookAt coordinates (linked to default fit mode).
 */
export const DEFAULT_3D_CAMERA_LOOK_AT: Readonly<{
  x: number;
  y: number;
  z: number;
}> = DEFAULT_3D_FULL_CAMERA_LOOK_AT;

/**
 * Default 3D VRM model world position offset.
 */
export const DEFAULT_3D_MODEL_POSITION = Object.freeze({
  x: 0,
  y: 0,
  z: 0
});

/**
 * Default 3D VRM model scale multipliers.
 */
export const DEFAULT_3D_MODEL_SCALE = Object.freeze({
  x: 1,
  y: 1,
  z: 1
});

/**
 * Avatar gender character options mapping enum.
 */
export const GENDER_MAP = {
  /** Female character. */
  female: 'female',
  /** Male character. */
  male: 'male'
} as const;

/**
 * Default character gender.
 */
export const DEFAULT_GENDER: Gender = GENDER_MAP.female;

/**
 * Default 3D male VRM model rotation angles (Euler radians).
 */
export const DEFAULT_3D_MALE_MODEL_ROTATION = Object.freeze({
  x: 0,
  y: 3.1,
  z: 0
});

/**
 * Default 3D VRM female model rotation angles (Euler radians).
 */
export const DEFAULT_3D_FEMALE_MODEL_ROTATION = Object.freeze({
  x: 0,
  y: 0,
  z: 0
});

/**
 * Default 3D VRM model rotation angles (Euler radians, linked to default gender).
 */
export const DEFAULT_3D_MODEL_ROTATION: Readonly<{
  x: number;
  y: number;
  z: number;
}> =
  DEFAULT_GENDER === GENDER_MAP.female
    ? DEFAULT_3D_FEMALE_MODEL_ROTATION
    : DEFAULT_3D_MALE_MODEL_ROTATION;

/**
 * Get default 3D VRM model rotation angles (Euler radians).
 * @param gender - Character gender ('female' | 'male').
 * @returns Default 3D model rotation Euler angles.
 */
export function getDefault3DModelRotation(
  gender: string = DEFAULT_GENDER
):
  | typeof DEFAULT_3D_MALE_MODEL_ROTATION
  | typeof DEFAULT_3D_FEMALE_MODEL_ROTATION {
  return gender === GENDER_MAP.female
    ? DEFAULT_3D_FEMALE_MODEL_ROTATION
    : DEFAULT_3D_MALE_MODEL_ROTATION;
}

/**
 * Default flag indicating whether 3D VRM avatar eyes track the mouse pointer.
 */
export const DEFAULT_3D_POINTER_LOOK = true;

/**
 * Default female 2D Live2D model descriptor URL.
 */
export const DEFAULT_FEMALE_2D_MODEL_URL =
  '/avatar-skin/2d-model/female/haru_greeter_t03.model3.json';

/**
 * Default male 2D Live2D model descriptor URL.
 */
export const DEFAULT_MALE_2D_MODEL_URL =
  '/avatar-skin/2d-model/male/natori_pro_t06.model3.json';

/**
 * Default 2D Live2D model descriptor URL (linked to default gender).
 */
export const DEFAULT_2D_MODEL_URL: string =
  DEFAULT_GENDER === GENDER_MAP.female
    ? DEFAULT_FEMALE_2D_MODEL_URL
    : DEFAULT_MALE_2D_MODEL_URL;

/**
 * Default 2D Live2D model descriptor URL (domain-friendly alias for `DEFAULT_2D_MODEL_URL`).
 *
 * @remarks
 * Intentionally retained as a static constant alias to align 1:1 with the `live2dUrl` configuration option
 * for Live2D / 2D avatar domain developers (symmetric with `DEFAULT_VRM_URL` for `vrmUrl`).
 * Exported only from the static constants module; not duplicated on runtime controller instances.
 */
export const DEFAULT_LIVE2D_URL: string = DEFAULT_2D_MODEL_URL;

/**
 * Default female 3D VRM model URL.
 */
export const DEFAULT_FEMALE_3D_MODEL_URL =
  '/avatar-skin/3d-model/HatsuneMiku.vrm';

/**
 * Default male 3D VRM model URL.
 */
export const DEFAULT_MALE_3D_MODEL_URL = '/avatar-skin/3d-model/RockmanEXE.vrm';

/**
 * Default 3D VRM model URL (linked to default gender).
 */
export const DEFAULT_3D_MODEL_URL: string =
  DEFAULT_GENDER === GENDER_MAP.female
    ? DEFAULT_FEMALE_3D_MODEL_URL
    : DEFAULT_MALE_3D_MODEL_URL;

/**
 * Default 3D VRM model URL (domain-friendly alias for `DEFAULT_3D_MODEL_URL`).
 *
 * @remarks
 * Intentionally retained as a static constant alias to align 1:1 with the `vrmUrl` configuration option
 * for 3D VRM domain developers (symmetric with `DEFAULT_LIVE2D_URL` for `live2dUrl`).
 * Exported only from the static constants module; not duplicated on runtime controller instances.
 */
export const DEFAULT_VRM_URL: string = DEFAULT_3D_MODEL_URL;

/**
 * Default flag indicating whether dragging and dropping 3D VRM files onto canvas is enabled.
 */
export const DEFAULT_ENABLE_MODEL_DROP = false;

/**
 * Default flag indicating whether the 2D/3D skin mode switch button is displayed when both models exist.
 */
export const DEFAULT_ENABLE_SKIN_MODE_TOGGLE = true;

/**
 * Default auto-dismiss duration for dialogue bubble and toast notifications (in milliseconds).
 */
export const DEFAULT_BUBBLE_DISMISS_MS = 6000;

/**
 * Default Text-to-Speech (TTS) API endpoint path.
 */
export const DEFAULT_TTS_ENDPOINT = 'api/tts';

/**
 * Default female neural voice identifier.
 */
export const DEFAULT_FEMALE_NEURAL_VOICE = 'zh-TW-HsiaoChenNeural';

/**
 * Default male neural voice identifier.
 */
export const DEFAULT_MALE_NEURAL_VOICE = 'zh-TW-YunJheNeural';

/**
 * Default neural voice identifier (linked to default gender).
 */
export const DEFAULT_NEURAL_VOICE: string =
  DEFAULT_GENDER === GENDER_MAP.female
    ? DEFAULT_FEMALE_NEURAL_VOICE
    : DEFAULT_MALE_NEURAL_VOICE;

/**
 * Retrieves default neural voice identifier based on gender.
 * @param gender - Character gender ('female' | 'male').
 * @returns Neural voice identifier.
 */
export function getDefaultNeuralVoice(gender: string = DEFAULT_GENDER): string {
  return gender === GENDER_MAP.female
    ? DEFAULT_FEMALE_NEURAL_VOICE
    : DEFAULT_MALE_NEURAL_VOICE;
}

/**
 * Retrieves default 2D Live2D model URL based on gender.
 * @param gender - Character gender ('female' | 'male').
 * @returns 2D model descriptor URL.
 */
export function getDefault2DModelUrl(gender: string = DEFAULT_GENDER): string {
  return gender === GENDER_MAP.female
    ? DEFAULT_FEMALE_2D_MODEL_URL
    : DEFAULT_MALE_2D_MODEL_URL;
}

/**
 * Retrieves default 3D VRM model URL based on gender.
 * @param gender - Character gender ('female' | 'male').
 * @returns 3D model URL.
 */
export function getDefault3DModelUrl(gender: string = DEFAULT_GENDER): string {
  return gender === GENDER_MAP.female
    ? DEFAULT_FEMALE_3D_MODEL_URL
    : DEFAULT_MALE_3D_MODEL_URL;
}

/**
 * Retrieves default model URL based on gender and engine mode.
 * @param gender - Character gender ('female' | 'male').
 * @param engineMode - Engine mode ('2d' | '3d').
 * @returns Model URL.
 */
export function getDefaultModelUrl(
  gender: string = DEFAULT_GENDER,
  engineMode: string = DEFAULT_START_MODE
): string {
  if (engineMode === ENGINE_MODE_MAP.threeDimensional) {
    return getDefault3DModelUrl(gender);
  }
  return getDefault2DModelUrl(gender);
}

/**
 * Retrieves default 2D Live2D transform configuration based on fit mode.
 * @param fitMode - Screen framing fit mode ('half' | 'full').
 * @returns Default 2D transform configuration object.
 */
export function getDefault2DConfig(
  fitMode: string = DEFAULT_FIT_MODE
): Default2DConfig {
  const isHalf = fitMode === FIT_MODE_MAP.HALF;
  return {
    zoom: isHalf === true ? DEFAULT_2D_HALF_ZOOM : DEFAULT_2D_FULL_ZOOM,
    offsetX: DEFAULT_2D_OFFSET_X,
    offsetY: DEFAULT_2D_OFFSET_Y,
    anchor: isHalf === true ? DEFAULT_2D_HALF_ANCHOR : DEFAULT_2D_FULL_ANCHOR
  };
}

/**
 * Retrieves default 3D VRM camera configuration based on fit mode.
 * @param fitMode - Screen framing fit mode ('half' | 'full').
 * @returns Default 3D camera configuration object.
 */
export function getDefault3DCameraConfig(
  fitMode: string = DEFAULT_FIT_MODE
): Default3DCameraConfig {
  const isHalf = fitMode === FIT_MODE_MAP.HALF;
  return {
    fov:
      isHalf === true ? DEFAULT_3D_HALF_CAMERA_FOV : DEFAULT_3D_FULL_CAMERA_FOV,
    near: DEFAULT_3D_CAMERA_NEAR,
    far: DEFAULT_3D_CAMERA_FAR,
    position:
      isHalf === true
        ? DEFAULT_3D_HALF_CAMERA_POSITION
        : DEFAULT_3D_FULL_CAMERA_POSITION,
    lookAt:
      isHalf === true
        ? DEFAULT_3D_HALF_CAMERA_LOOK_AT
        : DEFAULT_3D_FULL_CAMERA_LOOK_AT
  };
}

/**
 * Tool routing decision mode mapping enum.
 */
export const TOOL_ROUTING_MODE_MAP = {
  /** Client-side rule matcher (0 Token overhead, < 1ms response). */
  CLIENT: 'client',
  /** AI LLM semantic decision (via Function Calling). */
  AI: 'ai',
  /** Dual-track hybrid mode (client rules hit high-confidence patterns, falls back to AI). */
  HYBRID: 'hybrid'
} as const;

/**
 * Default tool routing decision mode.
 */
export const DEFAULT_TOOL_ROUTING_MODE: ToolRoutingMode =
  TOOL_ROUTING_MODE_MAP.HYBRID;

/**
 * Tool execution result handling mode mapping enum.
 */
export const TOOL_RESULT_MODE_MAP = {
  /** Sends tool execution result back to LLM for natural language summarization. */
  AI_SUMMARY: 'ai_summary',
  /** Directly outputs and displays tool result message without second LLM call. */
  DIRECT: 'direct'
} as const;

/**
 * Default tool result handling mode.
 */
export const DEFAULT_TOOL_RESULT_MODE: ToolResultMode =
  TOOL_RESULT_MODE_MAP.AI_SUMMARY;

/**
 * Default tool confirmation timeout in milliseconds (60 seconds).
 */
export const DEFAULT_TOOL_CONFIRMATION_TIMEOUT_MS = 60000;

/**
 * Tool cancellation and expiry reason mapping enum.
 */
export const TOOL_CANCEL_REASON_MAP = {
  /** User explicitly cancelled action (via cancel button or voice/text cancel). */
  USER_CANCEL: 'user_cancel',
  /** Confirmation timed out without response. */
  TIMEOUT: 'timeout',
  /** User sent new input message, cancelling previous unconfirmed action. */
  NEW_INPUT: 'new_input',
  /** User declined consent or terms. */
  CONSENT_DECLINED: 'consent_declined'
} as const;

/**
 * Tool lifecycle event names mapping enum.
 */
export const TOOL_EVENT_MAP = {
  /** Tool execution offer event. */
  OFFER: 'tool_offer',
  /** Additional user input required event. */
  INPUT_REQUIRED: 'tool_input_required',
  /** Tool ambiguity resolution event. */
  AMBIGUOUS: 'tool_ambiguous',
  /** Tool execution confirmed event. */
  CONFIRM: 'tool_confirm',
  /** Tool execution cancelled event. */
  CANCEL: 'tool_cancel',
  /** Tool execution started event. */
  EXECUTE: 'tool_execute',
  /** Tool execution result event. */
  RESULT: 'tool_result'
} as const;

/**
 * Tool Schema supported property types mapping enum.
 */
export const TOOL_SCHEMA_TYPE_MAP = {
  STRING: 'string',
  NUMBER: 'number',
  INTEGER: 'integer',
  BOOLEAN: 'boolean',
  OBJECT: 'object'
} as const;

/**
 * Tool Schema supported format validations mapping enum.
 */
export const TOOL_SCHEMA_FORMAT_MAP = {
  EMAIL: 'email',
  URL: 'url',
  PHONE: 'phone',
  CONTACT: 'contact'
} as const;

/**
 * Chat message role mapping enum.
 */
export const CHAT_ROLE_MAP = {
  SYSTEM: 'system',
  USER: 'user',
  ASSISTANT: 'assistant',
  TOOL: 'tool'
} as const;

/**
 * Chat message source mapping enum.
 */
export const CHAT_SOURCE_MAP = {
  TOOL: 'tool',
  AI: 'ai',
  SYSTEM: 'system'
} as const;

/**
 * LLM inference finish reason mapping enum (OpenAI / WebLLM standard).
 */
export const LLM_FINISH_REASON_MAP = {
  /** Normal completion or stop token reached. */
  STOP: 'stop',
  /** Truncated due to max_tokens limit (triggers auto-continuation). */
  LENGTH: 'length',
  /** Triggered external tool/function calling. */
  TOOL_CALLS: 'tool_calls',
  /** Triggered content safety filter. */
  CONTENT_FILTER: 'content_filter'
} as const;

/**
 * LLM inference finish reason mapping enum (domain-friendly alias for `LLM_FINISH_REASON_MAP`).
 *
 * @remarks
 * Intentionally retained as a static constant alias to align with the OpenAI / WebLLM industry-standard
 * `finish_reason` field (and `AiProviderChatResult.finishReason`) for AI / LLM domain developers, while
 * `LLM_FINISH_REASON_MAP` provides multi-engine namespace clarity at the root level.
 * Exported only from the static constants module; not duplicated on runtime controller instances.
 */
export const FINISH_REASON_MAP = LLM_FINISH_REASON_MAP;

/**
 * Brain inference and fallback engine type mapping enum.
 */
export const BRAIN_ENGINE_TYPE_MAP = {
  /** Remote AI server provider (e.g. Ollama, vLLM, OpenAI-compatible API). */
  AI_PROVIDER: 'aiProvider',
  /** In-browser WebLLM engine (WebGPU local inference). */
  WEB_LLM: 'webLLM',
  /** Local knowledge base retrieval fallback (Bigram keyword matching). */
  RETRIEVAL: 'retrieval'
} as const;

/**
 * Brain fallback engine type mapping enum (domain-friendly alias for `BRAIN_ENGINE_TYPE_MAP`).
 *
 * @remarks
 * Intentionally retained as a static constant alias for developers writing `onBrainFallback(fromEngine, toEngine)`
 * fallback handlers, while `BRAIN_ENGINE_TYPE_MAP` aligns with `buildLLMMessages(question, engineType)`.
 * Exported only from the static constants module; not duplicated on runtime controller instances.
 */
export const BRAIN_FALLBACK_TYPE_MAP = BRAIN_ENGINE_TYPE_MAP;

/**
 * Checks whether a given WebLLM model supports native Function Calling (tools).
 * WebLLM officially supports Function Calling primarily on Hermes series models.
 * @param model - Model identifier name.
 * @returns Whether model supports Function Calling.
 */
export function isWebLLMFunctionCallingSupported(model?: string): boolean {
  if (typeof model !== 'string' || model === '') {
    return false;
  }
  return /hermes/i.test(model);
}

/**
 * Checks whether a given model supports native reasoning / thinking output (e.g. DeepSeek-R1, QwQ, Hermes-3, o1/o3).
 * @param model - Model identifier name.
 * @returns Whether model supports reasoning/thinking process.
 */
export function isReasoningSupported(model?: string): boolean {
  if (typeof model !== 'string' || model === '') {
    return false;
  }
  return /deepseek-r1|qwq|hermes-3|hermes3|^o[13]|reasoning|thinking/i.test(
    model
  );
}

/**
 * Default list of supported facial emotion expressions (aligned with EMOTION_TARGET_MAP + 'neutral').
 */
export const DEFAULT_SUPPORTED_EMOTIONS = [
  'happy',
  'surprised',
  'sad',
  'thinking',
  'angry',
  'relaxed',
  'neutral'
] as const;

/**
 * Default emotion dispatcher tool name.
 */
export const DEFAULT_EMOTION_TOOL_NAME = 'express_emotion';

/**
 * Default list of supported body gestures / animations (3D VRMA & 2D motions).
 */
export const DEFAULT_SUPPORTED_GESTURES = [
  'goodbye',
  'bow',
  'relax',
  'appearing',
  'liked',
  'waiting'
] as const;

/**
 * Default gesture dispatcher tool name.
 */
export const DEFAULT_GESTURE_TOOL_NAME = 'play_gesture';

/**
 * Default expression mapping for 2D female Live2D model (Hiyori specification).
 */
export const DEFAULT_2D_FEMALE_EXPRESSION_MAP: Record<string, string> = {
  // f00 微笑眨眼
  // f01 （與f00很像）
  // f02 困惑
  // f03 難過
  // f04 開心
  // f05 驚訝
  // f06 害羞
  // f07 傻眼
  neutral: 'f00',
  happy: 'f04',
  sad: 'f03',
  surprised: 'f05',
  thinking: 'f01',
  angry: 'f02'
};

/**
 * Default expression mapping for 2D male Live2D model (Mao specification).
 */
export const DEFAULT_2D_MALE_EXPRESSION_MAP: Record<string, string> = {
  // Normal 基礎平靜臉
  // Smile 開心微笑
  // Sad 悲傷微皺眉
  // Angry 憤怒皺眉
  // Surprised 睜大眼驚訝
  // Blushing 害羞臉紅
  // exp_01 微笑張嘴說話
  // exp_02 悲傷張嘴說話
  // exp_03 生氣張嘴說話
  // exp_04 輕微疑惑挑眉
  // exp_05 閉眼撇嘴無奈（倒 U 嘴）
  neutral: 'Normal',
  happy: 'Smile',
  sad: 'Sad',
  surprised: 'Surprised',
  thinking: 'Normal',
  angry: 'Sad'
};

/**
 * Default alias mapping for 3D VRM expressions (supporting both VRM 1.0 and VRM 0.x specifications).
 */
export const DEFAULT_3D_EXPRESSION_ALIASES: Record<string, string[]> = {
  neutral: ['neutral', 'relaxed'],
  happy: ['happy', 'joy'],
  sad: ['sad', 'sorrow'],
  surprised: ['surprised', 'joy'],
  angry: ['angry'],
  relaxed: ['relaxed', 'fun', 'neutral']
};

/**
 * Default preset motion group aliases for 2D Live2D models.
 */
export const DEFAULT_2D_MOTION_ALIASES: Record<string, string[]> = {
  tap: ['Tap', 'tap', 'TapBody', 'tap_body', 'Click'],
  goodbye: ['Wave', 'wave', 'Goodbye', 'goodbye', 'Bye', 'bye'],
  bow: ['Bow', 'bow', 'Greeting', 'greeting'],
  thinking: ['Thinking', 'thinking', 'Think', 'think'],
  'look-around': ['Look', 'look', 'LookAround', 'look_around'],
  relax: ['Relax', 'relax', 'Idle', 'idle'],
  surprised: ['Surprised', 'surprised', 'Shock', 'shock'],
  waiting: ['Waiting', 'waiting', 'Idle', 'idle']
};

// ============================================================================
// I18n Constants & Types Re-export (二次導出：單一真實來源為 ./i18n/constants 與 ./i18n/types)
// ============================================================================
export {
  LOCALE_MAP,
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  LOCALE_LABELS,
  DEFAULT_I18N_MESSAGES,
  type LocaleLabelInfo,
  type SupportedLocale
} from './i18n/constants';
