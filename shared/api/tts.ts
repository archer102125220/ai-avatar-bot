/// <reference types="node" />
import type { IncomingMessage, ServerResponse } from 'http';
import { Buffer } from 'buffer';

/* =====================================================================
 * api/tts.js — Vercel serverless function
 * 用 msedge-tts 取得微軟「神經語音」(曉臻等) 的 MP3，回傳給前端播放。
 * 免帳號免金鑰。失敗時前端會自動退回瀏覽器內建語音(Yating)。
 *
 * ⚠ 風險與防護（詳見 README）：
 *  - msedge-tts 走的是微軟「非官方」端點，可能違反 ToS、隨時可能失效。
 *  - 這支端點是公開的；此處只做「同網域來源檢查 + 輸入長度上限 + voice 白名單」，
 *    不是完整限流。自架者請務必在 Vercel 專案層開用量上限 / Firewall 限流，
 *    避免被當免費 TTS proxy 灌爆帳單。
 * ===================================================================== */
// msedge-tts v2.1.1 支援微軟新版 WebSocket 鑑權與端點 (Sec-MS-GEC v2)
let _mod: typeof import('msedge-tts') | undefined;
async function lib() {
  if (!_mod) _mod = await import('msedge-tts');
  return _mod;
}

const VOICES = new Set([
  'zh-TW-HsiaoChenNeural',
  'zh-TW-HsiaoYuNeural',
  'zh-TW-YunJheNeural',
  'zh-CN-XiaoxiaoNeural',
  'zh-CN-YunxiNeural',
  'en-US-AriaNeural',
  'en-US-JennyNeural',
  'en-US-GuyNeural',
  'ja-JP-NanamiNeural',
  'ja-JP-KeitaNeural',
  'ko-KR-SunHiNeural',
  'ko-KR-InJoonNeural'
]);

/* ---------------------------------------------------------------------
 * 2026-12-23 上游事件紀錄（Microsoft Edge TTS — zh-TW-YunJheNeural）：
 *  - 實測發現微軟非官方 Edge TTS WebSocket 端點對 `zh-TW-YunJheNeural`
 *    會於連線約 3.3 秒後無任何音訊幀且未送出 `turn.end` 直接斷線，導致
 *    `msedge-tts` 拋出 `Stream closed before the synthesis completed (no turn.end received)`
 *    並使 `/api/tts` 固定回傳 HTTP 502。
 *  - 同時間 `zh-TW-HsiaoChenNeural`、`zh-CN-YunxiNeural`、`ja-JP-KeitaNeural`、
 *    `ko-KR-InJoonNeural` 等聲線皆可正常合成回傳 MP3。
 *  - 因此於此處建立自動降級表：當主聲線合成失敗且存在降級聲線時，自動以
 *    降級聲線重試一次（`zh-TW-YunJheNeural` -> `zh-CN-YunxiNeural`），
 *    維持男聲體驗不中斷；待日後微軟上游恢復時，主聲線仍會優先成功。
 * --------------------------------------------------------------------- */
const VOICE_FALLBACK_MAP: Record<string, string> = {
  'zh-TW-YunJheNeural': 'zh-CN-YunxiNeural'
};

async function synthesizeSpeech(voice: string, text: string): Promise<Buffer> {
  const { MsEdgeTTS, OUTPUT_FORMAT } = await lib();
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = await tts.toStream(escapeXml(text)); // escape 防 SSML 注入

    return await new Promise<Buffer>((resolve, reject) => {
      const chunks: Uint8Array[] = [];
      const timer = setTimeout(() => {
        if (typeof audioStream.destroy === 'function') {
          audioStream.destroy();
        }
        reject(new Error('tts timeout'));
      }, 20000);
      audioStream.on('data', (c: Buffer) => chunks.push(c));
      audioStream.on('end', () => {
        clearTimeout(timer);
        const result = Buffer.concat(chunks);
        if (result.length === 0) {
          reject(new Error('empty audio stream'));
          return;
        }
        resolve(result);
      });
      audioStream.on('error', (e: Error) => {
        clearTimeout(timer);
        reject(e);
      });
    });
  } finally {
    tts.close();
  }
}

function escapeXml(s: string) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
function hostOf(u: string) {
  try {
    return new URL(u).host.toLowerCase();
  } catch (_e) {
    return '';
  }
}

// 來源檢查：只允許「與本服務同網域」或環境變數 TTS_ALLOWED_HOSTS 指定的來源；localhost 放行供開發
function isAllowed(req: IncomingMessage) {
  const self = (req.headers.host || '').toLowerCase();
  const extra = String(process.env.TTS_ALLOWED_HOSTS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const allow = new Set([self, ...extra]);
  const ref = req.headers.referer || req.headers.origin || '';
  const h = hostOf(ref);
  if (!h) return false; // 沒有來源（curl/腳本）→ 擋
  if (allow.has(h)) return true;
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(h)) return true;
  return false;
}

// 簡易 in-memory 限流：best-effort（Vercel 每個實例各自計數、冷啟動會重置），擋單一 IP 明顯灌爆。
// 要跨實例的「硬」限流請接 Upstash / Vercel KV；此處不依賴任何外部服務、零設定。
const RL_WINDOW_MS = 60 * 1000,
  RL_MAX = 30;
const _hits = new Map<string, { n: number; reset: number }>(); // ip -> { n, reset }
function clientIp(req: IncomingMessage) {
  return (
    String(req.headers['x-forwarded-for'] || '')
      .split(',')[0]
      .trim() ||
    (req.socket && req.socket.remoteAddress) ||
    'unknown'
  );
}
function rateLimited(req: IncomingMessage) {
  const ip = clientIp(req),
    now = Date.now();
  let e = _hits.get(ip);
  if (!e || now > e.reset) {
    e = { n: 0, reset: now + RL_WINDOW_MS };
    _hits.set(ip, e);
  }
  e.n++;
  if (_hits.size > 5000) {
    for (const [k, v] of _hits) if (now > v.reset) _hits.delete(k);
  } // 防 Map 無限長
  return e.n > RL_MAX;
}

export default async (req: IncomingMessage, res: ServerResponse) => {
  const origin = req.headers.origin || '';
  res.setHeader('Access-Control-Allow-Origin', origin || '*');
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  try {
    if (!isAllowed(req)) {
      res.statusCode = 403;
      res.end('forbidden: bad origin');
      return;
    }
    if (rateLimited(req)) {
      res.statusCode = 429;
      res.setHeader('Retry-After', '60');
      res.end('rate limited');
      return;
    }

    const u = new URL(req.url || '', 'http://localhost');
    const text = (u.searchParams.get('text') || '').slice(0, 600).trim();
    let voice = u.searchParams.get('voice') || 'zh-TW-HsiaoChenNeural';
    if (!VOICES.has(voice)) voice = 'zh-TW-HsiaoChenNeural';
    if (!text) {
      res.statusCode = 400;
      res.end('missing text');
      return;
    }

    let buf: Buffer;
    let activeVoice = voice;
    try {
      buf = await synthesizeSpeech(voice, text);
    } catch (primaryError: unknown) {
      const fallbackVoice = VOICE_FALLBACK_MAP[voice];
      if (
        typeof fallbackVoice === 'string' &&
        fallbackVoice !== '' &&
        VOICES.has(fallbackVoice) === true
      ) {
        console.warn(
          `[api/tts] Voice "${voice}" failed (${primaryError instanceof Error ? primaryError.message : String(primaryError)}); retrying with fallback "${fallbackVoice}".`
        );
        activeVoice = fallbackVoice;
        buf = await synthesizeSpeech(fallbackVoice, text);
      } else {
        throw primaryError;
      }
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400'); // 同句快取一天
    if (activeVoice !== voice) {
      res.setHeader('X-TTS-Fallback-Voice', activeVoice);
    }
    res.end(buf);
  } catch (e: unknown) {
    res.statusCode = 502;
    res.end('tts error: ' + (e instanceof Error ? e.message : String(e)));
  }
};
