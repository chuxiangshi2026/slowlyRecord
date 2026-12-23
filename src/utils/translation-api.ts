import type {TranslationPlatform, TranslationResult, YdParams} from "@/types/words";
import http from "@/utils/http.ts";
import {splitTranslationText} from "@/utils/translation-chunk";
import type {AxiosResponse} from 'axios';
import CryptoJS from "crypto-js";
import {FROM, TO, USAGE_LIMITS, FREE_TRANSLATE_NOTICE_KEY} from "@/constants";
import {AppInfo} from "@/config.ts";
import {useWordsStore} from "@/stores/words.ts";
import {getCurrentUsageCount, hasCustomApiKey, incrementUsageCounter, isOverDailyLimit} from './usage-counter';
import {batchTranslateAndAddWords} from "@/utils/str-util.ts";
import {log} from "@/utils/logger.ts";
import {getTranslationApiKey} from "@/utils/get-api-key.ts";
import {translateWithLocalDictionaryAsync} from "./local-dictionary";
import {getCacheStorage, migrateCacheKeys} from "@/adapters/local-cache";
import {getActiveProfile, getProfile} from "@/utils/language";
import {isWeb} from "@/adapters/platform";
import {isStoreLocalOnly} from "@/adapters/local-bulk-store";
import {engineRequiresKey, getTranslationEngine} from "@/utils/engine-options";
import {buildCustomAiRequest, extractCustomAiContent, normalizeCustomAiProtocol, resolveCustomAiEndpoint} from "@/utils/custom-ai-protocol";

// 发音URL缓存 Map
const pronunciationCache = new Map<string, string>();

export const MODEL_REQUIRED_MSG = '请先在「设置 → 模型与密钥」为翻译选择模型';

// 翻译结果内存缓存（按 platform+query 维度），TTL 7 天
// 避免相同单词在批量添加 / 重复操作时反复打 API
interface TranslationCacheEntry {
    result: TranslationResult;
    ts: number;
}
const translationCache = new Map<string, TranslationCacheEntry>();
const TRANSLATION_CACHE_TTL = 7 * 24 * 3600 * 1000;
const TRANSLATION_CACHE_STORAGE_KEY = 'slowlyrecord_translation_cache_v1';
const TRANSLATION_CACHE_PERSIST_DEBOUNCE_MS = 5000;
// 内存缓存上限远高于持久化上限：命中率优先，持久化仅保留最近最热的一部分
const TRANSLATION_CACHE_MAX = 5000;
const TRANSLATION_CACHE_PERSIST_MAX = 1000;
const AI_BATCH_PLATFORMS = new Set<TranslationPlatform>(['glm', 'deepseek', 'qwen', 'kimi', 'ollama', 'minimax', 'hunyuan', 'qiniu', 'spark', 'utoolsai', 'openai', 'custom'] as TranslationPlatform[]);
const AI_BATCH_SIZE = 20;
// 非 AI 平台的并发限制；批量回退路径必须保留，否则百度免费版 QPS=1 会被立即触发限流（54003）
const NON_AI_CONCURRENCY: Record<string, number> = {
    baidu: 1,
    youdao: 5,
    ali: 10,
    tencent: 10,
    local: 100,
    default: 5,
};
// 百度免费版 QPS=1，单词之间额外加 1000ms 随机延迟
const BAIDU_REQUEST_DELAY_MS = 1000;
let translationCacheLoaded = false;
let translationCachePersistTimer: ReturnType<typeof setTimeout> | null = null;

function ensureTranslationCacheLoaded(): void {
    if (translationCacheLoaded) return;
    translationCacheLoaded = true;
    try {
        // 旧版本缓存写在随账号同步的 dbStorage，首次加载时迁到本地缓存存储（商店审核合规）
        migrateCacheKeys([TRANSLATION_CACHE_STORAGE_KEY]);
        const stored = getCacheStorage().getItem(TRANSLATION_CACHE_STORAGE_KEY);
        const entries = Array.isArray(stored) ? stored : [];
        const now = Date.now();
        entries.forEach(([key, entry]: [string, TranslationCacheEntry]) => {
            if (entry?.result?.success && typeof entry.ts === 'number' && now - entry.ts <= TRANSLATION_CACHE_TTL) {
                translationCache.set(key, entry);
            }
        });
        trimTranslationCache();
    } catch (e) {
        log.w?.('加载翻译缓存失败', e);
    }
}

function schedulePersistTranslationCache(): void {
    if (translationCachePersistTimer) return;
    translationCachePersistTimer = setTimeout(() => {
        translationCachePersistTimer = null;
        persistTranslationCache();
    }, TRANSLATION_CACHE_PERSIST_DEBOUNCE_MS);
}

function persistTranslationCache(): void {
    try {
        // 持久化仅保留最近 TRANSLATION_CACHE_PERSIST_MAX 条，避免每次写入数 MB
        const entries = Array.from(translationCache.entries());
        if (entries.length > TRANSLATION_CACHE_PERSIST_MAX) {
            entries.sort((a, b) => b[1].ts - a[1].ts);
            entries.length = TRANSLATION_CACHE_PERSIST_MAX;
        }
        getCacheStorage().setItem(TRANSLATION_CACHE_STORAGE_KEY, entries);
    } catch (e) {
        log.w?.('保存翻译缓存失败', e);
    }
}

function trimTranslationCache(): void {
    const now = Date.now();
    for (const [key, entry] of translationCache) {
        if (!entry?.result?.success || now - entry.ts > TRANSLATION_CACHE_TTL) {
            translationCache.delete(key);
        }
    }
    while (translationCache.size > TRANSLATION_CACHE_MAX) {
        const key = translationCache.keys().next().value;
        if (key === undefined) break;
        translationCache.delete(key);
    }
}

function translationCacheKey(query: string, platform: string, from: string, to: string): string {
    const config = getTranslationApiKey(platform as TranslationPlatform);
    // custom / openai 的服务地址与自定义协议不参与 getTranslationApiKey 返回，需单独纳入缓存键
    const baseUrl = platform === 'custom' || platform === 'openai'
        ? (useWordsStore().getApiKey(platform)?.baseUrl?.trim() || '')
        : '';
    const protocol = platform === 'custom'
        ? normalizeCustomAiProtocol(useWordsStore().getApiKey('custom')?.protocol)
        : '';
    const configKey = `${config.appkey || ''}:${config.key || ''}${baseUrl ? `@${baseUrl}` : ''}${protocol ? `#${protocol}` : ''}`;
    return `${platform}|${from}|${to}|${configKey}|${query.toLowerCase().trim()}`;
}

function getCachedTranslation(query: string, platform: string, from: string, to: string): TranslationResult | null {
    ensureTranslationCacheLoaded();
    const key = translationCacheKey(query, platform, from, to);
    const hit = translationCache.get(key);
    if (!hit) return null;
    if (Date.now() - hit.ts > TRANSLATION_CACHE_TTL) {
        translationCache.delete(key);
        schedulePersistTranslationCache();
        return null;
    }
    return hit.result;
}

function setCachedTranslation(query: string, platform: string, from: string, to: string, result: TranslationResult): void {
    // 仅缓存成功结果，失败/限流不进缓存以便下次重试
    if (!result || !result.success) return;
    ensureTranslationCacheLoaded();
    trimTranslationCache();
    translationCache.set(translationCacheKey(query, platform, from, to), {
        result,
        ts: Date.now(),
    });
    trimTranslationCache();
    schedulePersistTranslationCache();
}

// TTS 配置
interface TTSConfig {
    name: string;
    url: string;
    priority: number; // 数字越小优先级越高
}

// TTS 源列表（按优先级排序）
const TTS_SOURCES: TTSConfig[] = [
    {
        name: 'edge',
        url: 'https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1',
        priority: 1
    },
    {
        name: 'youdao',
        url: 'https://dict.youdao.com/dictvoice?audio={word}&type=1',
        priority: 2
    }
];

/**
 * 生成 Edge TTS 的请求配置
 * Edge TTS 使用 WebSocket 或特殊的 HTTP 请求
 */
function generateEdgeTTSConfig(word: string, lang?: string) {
    const profile = getActiveProfile();
    if (lang && lang !== profile.code) {
        // 显式指定语言时按指定语言取 profile
        const specified = (window as any).LangCore?.getProfile?.(lang);
        if (specified) {
            return buildEdgeTTSConfig(word, specified);
        }
    }
    return buildEdgeTTSConfig(word, profile);
}

function buildEdgeTTSConfig(word: string, profile: { ttsLang: string; edgeVoice: string }) {
    const voice = profile.edgeVoice; // 按语言选择音色
    const outputFormat = 'audio-24khz-48kbitrate-mono-mp3';

    // SSML 格式
    const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${profile.ttsLang}">
        <voice name="${voice}">
            <prosody rate="0%" pitch="0%">${word}</prosody>
        </voice>
    </speak>`;

    return {
        url: `https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=6A5AA1D4EAFF4E9FB37E23D68491D6F4`,
        headers: {
            'Authority': 'speech.platform.bing.com',
            'Cache-Control': 'max-age=0',
            'Sec-Ch-Ua': '"Not/A)Brand";v="99", "Microsoft Edge";v="115", "Chromium";v="115"',
            'Sec-Ch-Ua-Mobile': '?0',
            'Sec-Ch-Ua-Platform': '"Windows"',
            'Upgrade-Insecure-Requests': '1',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.0',
            'Accept': '*/*',
            'Sec-Fetch-Site': 'none',
            'Sec-Fetch-Mode': 'cors',
            'Sec-Fetch-Dest': 'audio',
            'Accept-Encoding': 'gzip, deflate, br',
            'Accept-Language': `${profile.ttsLang},${profile.ttsLang.split('-')[0]};q=0.9`,
        },
        ssml,
        voice,
        outputFormat
    };
}

/**
 * 获取单词发音URL
 * 优先使用 Edge TTS（音质最好），回退到有道TTS
 * 带缓存机制
 */
async function getPronunciationUrl(word: string, lang?: string): Promise<string> {
    const profile = getActiveProfile();
    // 有道 dictvoice 仅支持英语；其他语言返回空串，由调用方回退到 Edge/Web Speech
    if (profile.youdaoVoiceType === null) return '';
    const cacheKey = `${profile.code}|${word.toLowerCase().trim()}`;

    // 1. 检查缓存
    if (pronunciationCache.has(cacheKey)) {
        return pronunciationCache.get(cacheKey)!;
    }

    // 2. 优先使用 Edge TTS（通过代理或直接使用）
    // 由于浏览器 CORS 限制，这里返回有道 TTS 的 URL
    // 实际的 Edge TTS 调用在 speakWithEdgeTTS 函数中
    const youdaoTtsUrl = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(word)}&type=${profile.youdaoVoiceType}`;
    pronunciationCache.set(cacheKey, youdaoTtsUrl);
    return youdaoTtsUrl;
}

/**
 * 同步获取发音URL（使用有道，稳定可靠）
 */
export function getPronunciationUrlSync(word: string, lang?: string): string {
    const profile = getActiveProfile();
    // 有道 dictvoice 仅支持英语；其他语言返回空串，由调用方回退到 Edge/Web Speech
    if (profile.youdaoVoiceType === null) return '';
    const cacheKey = `${profile.code}|${word.toLowerCase().trim()}`;

    // 检查缓存
    if (pronunciationCache.has(cacheKey)) {
        return pronunciationCache.get(cacheKey)!;
    }

    // 使用有道TTS（最稳定，CORS 友好）
    const youdaoTtsUrl = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(word)}&type=${profile.youdaoVoiceType}`;
    pronunciationCache.set(cacheKey, youdaoTtsUrl);
    return youdaoTtsUrl;
}

/**
 * 等待语音列表加载完成
 */
function waitForVoices(): Promise<SpeechSynthesisVoice[]> {
    return new Promise((resolve) => {
        const voices = window.speechSynthesis.getVoices();
        if (voices.length > 0) {
            resolve(voices);
            return;
        }

        // 语音列表还未加载，等待加载完成
        window.speechSynthesis.onvoiceschanged = () => {
            resolve(window.speechSynthesis.getVoices());
        };

        // 超时处理（2秒）
        setTimeout(() => {
            resolve(window.speechSynthesis.getVoices());
        }, 2000);
    });
}

/**
 * 检测运行环境
 */
function detectEnvironment(): { isUTools: boolean; isEdge: boolean; isChrome: boolean } {
    const ua = navigator.userAgent;
    return {
        isUTools: typeof (window as any).utools !== 'undefined',
        isEdge: ua.includes('Edg'),
        isChrome: ua.includes('Chrome') && !ua.includes('Edg')
    };
}

/**
 * 使用 Edge TTS 播放发音（最佳音质）
 * 适配 uTools/Chromium 环境
 */
export async function speakWithEdgeTTS(word: string, lang?: string): Promise<boolean> {
    try {
        console.log('尝试使用 Edge TTS:', word);

        // 先停掉队列中未播完的语音，避免快速连点时多段叠加
        window.speechSynthesis.cancel();

        const profile = lang ? getProfile(lang) : getActiveProfile();
        const langPrefix = profile.ttsLang.split('-')[0];
        const env = detectEnvironment();
        console.log('运行环境:', env);

        // 等待语音列表加载
        const voices = await waitForVoices();
        console.log('可用语音总数:', voices.length);

        // 打印当前语言可用语音供调试
        const langVoices = voices.filter(v => v.lang.startsWith(langPrefix));
        console.log(`可用${profile.nameZh}语音:`, langVoices.map(v => v.name));

        // uTools/Chromium 环境：优先使用 Google 语音（音质好）
        if (env.isUTools || env.isChrome) {
            const googleVoices = voices.filter(v =>
                v.name.includes('Google') && v.lang.startsWith(langPrefix)
            );

            if (googleVoices.length > 0) {
                const utterance = new SpeechSynthesisUtterance(word);
                utterance.lang = profile.ttsLang;
                utterance.rate = 0.9;
                utterance.pitch = 1;
                utterance.volume = 1;

                // 优先选择与目标语言完全匹配的语音
                const voice = googleVoices.find(v => v.lang === profile.ttsLang) ||
                             googleVoices.find(v => v.name.includes(profile.ttsLang.split('-')[1] || '')) ||
                             googleVoices[0];

                utterance.voice = voice;
                console.log('使用 Google 语音 (uTools):', voice.name);

                return new Promise((resolve) => {
                    utterance.onstart = () => log.d('TTS 开始播放:', word);
                    utterance.onend = () => {
                        console.log('TTS 播放完成');
                        resolve(true);
                    };
                    utterance.onerror = (e) => {
                        console.error('TTS 播放错误:', e);
                        resolve(false);
                    };
                    window.speechSynthesis.speak(utterance);
                });
            }
        }

        // Edge 浏览器环境：优先使用 Microsoft 语音
        if (env.isEdge) {
            const microsoftVoices = voices.filter(v =>
                v.name.includes('Microsoft') && v.lang.startsWith(langPrefix)
            );

            if (microsoftVoices.length > 0) {
                const utterance = new SpeechSynthesisUtterance(word);
                utterance.lang = profile.ttsLang;
                utterance.rate = 1.0;
                utterance.pitch = 1;
                utterance.volume = 1;

                const voice = microsoftVoices.find(v => v.name.includes('Online') && v.name.includes('Aria')) ||
                             microsoftVoices.find(v => v.name.includes('Online')) ||
                             microsoftVoices[0];

                utterance.voice = voice;
                console.log('使用 Microsoft 语音 (Edge):', voice.name);

                return new Promise((resolve) => {
                    utterance.onstart = () => log.d('TTS 开始播放:', word);
                    utterance.onend = () => {
                        console.log('TTS 播放完成');
                        resolve(true);
                    };
                    utterance.onerror = (e) => {
                        console.error('TTS 播放错误:', e);
                        resolve(false);
                    };
                    window.speechSynthesis.speak(utterance);
                });
            }
        }

        // Fallback：使用任意可用的当前语言语音
        if (langVoices.length > 0) {
            const utterance = new SpeechSynthesisUtterance(word);
            utterance.voice = langVoices[0];
            utterance.lang = profile.ttsLang;
            utterance.rate = 0.9;

            console.log('使用默认语音:', langVoices[0].name);

            return new Promise((resolve) => {
                utterance.onend = () => resolve(true);
                utterance.onerror = () => resolve(false);
                window.speechSynthesis.speak(utterance);
            });
        }

        console.log('未找到合适的语音');
        return false;
    } catch (error) {
        console.warn('Edge TTS 失败:', error);
        return false;
    }
}

/**
 * 使用 Web Speech API 播放发音（支持 Microsoft Edge 语音）
 * 在 Edge 浏览器中会自动使用 Microsoft 的高质量语音
 */
export function speakWithWebSpeech(word: string, lang?: string): boolean {
    if (!('speechSynthesis' in window)) {
        console.warn('浏览器不支持 Web Speech API');
        return false;
    }

    const profile = lang ? getProfile(lang) : getActiveProfile();
    const langPrefix = profile.ttsLang.split('-')[0];

    // 取消当前正在播放的语音
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = profile.ttsLang;
    utterance.rate = 0.9;
    utterance.pitch = 1;
    utterance.volume = 1;

    // 优先选择 Microsoft 语音（Edge 浏览器内置，音质最好）
    const voices = window.speechSynthesis.getVoices();

    // Microsoft 语音优先级列表
    const preferredVoices = [
        'Microsoft Aria Online (Natural) - English (United States)',
        'Microsoft Ana Online (Natural) - English (United States)',
        'Microsoft Jenny Online (Natural) - English (United States)',
        'Microsoft Guy Online (Natural) - English (United States)',
        'Microsoft Eric Online (Natural) - English (United States)',
        'Microsoft Steffan Online (Natural) - English (United States)',
        'Microsoft Sonia Online (Natural) - English (United Kingdom)',
        'Microsoft Libby Online (Natural) - English (United Kingdom)',
        'Microsoft Ryan Online (Natural) - English (United Kingdom)',
        'Microsoft Aria - English (United States)',
        'Microsoft Zira - English (United States)',
        'Microsoft David - English (United States)',
        'Microsoft Mark - English (United States)',
    ];

    // 查找最佳语音（preferredVoices 为英语优选列表，其他语言不会命中，自动走下面的通用筛选）
    let selectedVoice = voices.find(v => preferredVoices.includes(v.name));

    // 如果没找到优选语音，找当前语言的其他高质量语音
    if (!selectedVoice) {
        selectedVoice = voices.find(v =>
            v.lang.startsWith(langPrefix) &&
            (v.name.includes('Google') || v.name.includes('Online (Natural)') || v.name.includes('Samantha') || v.name.includes('Daniel'))
        );
    }

    // 最后 fallback 到任意当前语言语音
    if (!selectedVoice) {
        selectedVoice = voices.find(v => v.lang.startsWith(langPrefix));
    }

    if (selectedVoice) {
        utterance.voice = selectedVoice;
        console.log('使用语音:', selectedVoice.name);
    } else {
        console.log('使用默认语音');
    }

    utterance.onstart = () => log.d('Web Speech 开始播放:', word);
    utterance.onend = () => log.d('Web Speech 播放完成');
    utterance.onerror = (e) => console.error('Web Speech 播放错误:', e);

    window.speechSynthesis.speak(utterance);
    return true;
}

/**
 * 获取可用的语音列表（用于调试）
 */
export function getAvailableVoices(): SpeechSynthesisVoice[] {
    if (!('speechSynthesis' in window)) {
        return [];
    }
    return window.speechSynthesis.getVoices();
}

/**
 * 打印所有可用语音（调试用）
 */
export function logAvailableVoices(): void {
    const voices = getAvailableVoices();
    const langPrefix = getActiveProfile().ttsLang.split('-')[0];
    console.log('=== 可用语音列表 ===');
    voices
        .filter(v => v.lang.startsWith(langPrefix))
        .forEach((v, i) => {
            console.log(`${i + 1}. ${v.name} (${v.lang}) ${v.default ? '- 默认' : ''}`);
        });
}

/**
 * 获取当前使用的API密钥 - 优先使用用户设置的，否则使用默认配置
 */

/*function getApiKey(provider: TranslationPlatform) {
    const wordsStore = useWordsStore();
    const userKeys = wordsStore.getApiKey(provider);
    // 如果用户设置了密钥（非空且非纯空格），则使用用户设置的；否则使用默认配置
    const trimmedAppKey = userKeys.appkey?.trim();
    const trimmedKey = userKeys.key?.trim();
    return {
        appkey: (trimmedAppKey && trimmedAppKey.length > 0) ? trimmedAppKey : AppInfo[provider].appkey,
        key: (trimmedKey && trimmedKey.length > 0) ? trimmedKey : AppInfo[provider].key
    };
}*/

/**
 * 生成有道翻译签名所需的 input 字段
 * 有道 v3 签名算法规则：
 *   - 当 q 的字符长度 <= 20 时，input = q
 *   - 当 q 的字符长度 > 20 时，input = q[0:10] + q.length + q[-10:]
 *
 * 注意：这里必须按 UTF-16 code unit 长度处理（与有道服务端一致），
 * 不能直接用 lodash 的 truncate（lodash 是「截断+...」语义，与有道无关）。
 *
 * 历史 bug：之前误用 lodash.truncate，导致 q 长度 > 20 时签名永远算错，
 * 服务端返回 errorCode=202（签名检验失败）。
 */
function youdaoSignInput(q: string): string {
    if (!q) return '';
    if (q.length <= 20) return q;
    return q.substring(0, 10) + q.length + q.substring(q.length - 10);
}

/**
 * 生成有道翻译签名参数
 */
function generateYoudaoParams(query: string, from: string = 'auto', to: string = 'zh'): YdParams {
    const {appkey, key} = getTranslationApiKey('youdao');
    const salt = (new Date).getTime();
    const curtime = Math.round(new Date().getTime() / 1000);
    const str1 = appkey + youdaoSignInput(query) + salt + curtime + key;
    const sign = CryptoJS.SHA256(str1).toString(CryptoJS.enc.Hex);

    return {
        q: query,
        appKey: appkey,
        salt: salt,
        from: from === 'auto' ? 'auto' : from,
        to: to,
        sign: sign,
        signType: "v3",
        curtime: curtime,
        ext: 'mp3'
    };
}

/**
 * 生成百度翻译签名参数
 */
function generateBaiduParams(query: string, from: string = 'auto', to: string = 'zh'): any {
    const {appkey, key: secretKey} = getTranslationApiKey('baidu');
    const appId = appkey;
    const salt = '' + (new Date).getTime();
    const signStr = appId + query + salt + secretKey;
    const sign = CryptoJS.MD5(signStr).toString();
    return {
        q: query,
        from: from === 'auto' ? 'auto' : from,
        to: to,
        appid: appId,
        salt: salt,
        sign: sign
    };
}

/**
 * 生成阿里翻译参数
 */
function generateAliParamsSync(query: string, from: string = 'auto', to: string = 'zh'): any {
    const {appkey, key: accessKeySecret} = getTranslationApiKey('ali');
    const timestamp = new Date().toISOString().replace(/\.\d+Z/, 'Z');

    const params: Record<string, string> = {
        Format: 'JSON',
        Version: '2018-10-12',
        AccessKeyId: appkey,
        SignatureMethod: 'HMAC-SHA1',
        Timestamp: timestamp,
        SignatureVersion: '1.0',
        SignatureNonce: Math.random().toString(36).slice(2, 15),
        Action: 'TranslateGeneral',
        SourceLanguage: from === 'auto' ? 'auto' : from,
        TargetLanguage: to,
        SourceText: String(query),
        FormatType: 'text',
        Scene: 'general',
    };

    // 生成签名
    const signature = buildSignature(params, accessKeySecret);
    params.Signature = signature;

    return params;
}

/**
 * 构建阿里云API签名
 */
function buildSignature(params: any, accessKeySecret: string): string {
    // 参数排序
    const sortedKeys = Object.keys(params).sort();

    // 构建规范化的请求字符串
    let canonicalizedQueryString = '';
    for (const key of sortedKeys) {
        if (key !== 'Signature') { // 排除Signature参数
            canonicalizedQueryString += `&${percentEncode(key)}=${percentEncode(params[key])}`;
        }
    }

    // 移除第一个&
    canonicalizedQueryString = canonicalizedQueryString.substring(1);

    // 构建待签名字符串
    const stringToSign = `GET&${percentEncode('/')}&${percentEncode(canonicalizedQueryString)}`;

    // 使用HMAC-SHA1算法计算签名
    const signature = CryptoJS.HmacSHA1(stringToSign, `${accessKeySecret}&`);
    return CryptoJS.enc.Base64.stringify(signature);
}

/**
 * URL编码函数
 */
function percentEncode(str: string): string {
    // 遵循RFC3986编码规则
    return encodeURIComponent(str)
        .replace(/\!/g, '%21')
        .replace(/\*/g, '%2A')
        .replace(/\'/g, '%27')
        .replace(/\(/g, '%28')
        .replace(/\)/g, '%29');
}

interface BatchAiItem {
    query?: string;
    word?: string;
    text?: string;
    translation?: string;
    meaning?: string;
    phonetic?: string;
    examples?: any[];
    synonyms?: string[];
    antonyms?: string[];
    memoryTip?: string;
    memoryImage?: string;
}

/**
 * 多语言泛化的 AI 单词翻译 prompt（ja/ru/es/fr → zh 等非英中组合）
 * 英→中/中→英分支保持原有 prompt 逐字不变（回归保障），仅其他语言组合走这里。
 * examples 仍要求返回 english/chinese 键（语义=源文/译文），下游解析零迁移。
 */
const AI_LANG_NAME_ZH: Record<string, string> = {
    auto: '自动识别语言', en: '英语', ja: '日语', ko: '韩语', de: '德语', ru: '俄语', es: '西班牙语', fr: '法语', zh: '中文',
};

function aiLangNameZh(lang: string): string {
    return AI_LANG_NAME_ZH[lang] || lang;
}

function buildAiWordPrompt(from: string, to: string): string {
    const sourceName = aiLangNameZh(from);
    const targetName = aiLangNameZh(to);
    return `你是一个专业的${sourceName}${targetName}翻译助手。请将用户输入的${sourceName}单词或短语翻译成${targetName}，并以JSON格式返回以下信息：
{
  "translation": "${targetName}翻译",
  "phonetic": "读音标注（日语用假名读音，俄语用重音标注，西/法语音标；如无则留空）",
  "examples": [
    {"english": "${sourceName}例句1", "chinese": "${targetName}翻译1"},
    {"english": "${sourceName}例句2", "chinese": "${targetName}翻译2"}
  ],
  "synonyms": ["${targetName}近义词1", "${targetName}近义词2"],
  "antonyms": ["${targetName}反义词1", "${targetName}反义词2"],
  "memoryTip": "记忆提示：用中文解释如何记住这个词，可用发音规律、谐音联想、场景联想等方法",
  "memoryImage": "用中文描述一个生动的画面，帮助通过视觉联想记住这个词"
}
注意：
1. 如果是单个单词，请提供读音标注、2-3个例句、近义词和反义词、记忆提示和记忆画面描述
2. 如果是短语或句子，只需提供translation和examples
3. examples 中的 english 键填${sourceName}原文例句，chinese 键填${targetName}翻译（键名仅为固定格式）
4. memoryTip/memoryImage 使用中文，分别 50/80 字以内
5. 必须返回有效的JSON格式，不要添加任何其他文字说明`;
}

/**
 * 单词级 AI 翻译的系统提示词：按语言方向选择（英→中/中→英为专用词表，其余走多语言泛化版）。
 * DeepSeek/Kimi/GLM/B站 Index-Translate 等对话式引擎共用，保证免费引擎与自配密钥引擎返回一致的结构化字段。
 */
function buildWordAiSystemPrompt(from: string, to: string): string {
    const isToEnglish = to === 'en';
    const isEnglishToChinese = (from === 'en' || from === 'auto') && to === 'zh';

    if (isEnglishToChinese) {
        // 英文到中文：提供详细的单词学习信息
        return `你是一个专业的中英文翻译助手。请将用户输入的英文单词或短语翻译成中文，并以JSON格式返回以下信息：
{
  "translation": "中文翻译",
  "phonetic": "音标（如有）",
  "examples": [
    {"english": "英文例句1", "chinese": "中文翻译1"},
    {"english": "英文例句2", "chinese": "中文翻译2"}
  ],
  "synonyms": ["近义词1", "近义词2"],
  "antonyms": ["反义词1", "反义词2"],
  "memoryTip": "记忆提示：用词根词缀、发音规律、谐音联想、场景联想等方法帮助记忆这个单词",
  "memoryImage": "描述一个生动的画面，帮助通过视觉联想记住这个单词的含义"
}
注意：
1. 如果是单个单词，请提供音标、2-3个例句、近义词和反义词、记忆提示和记忆画面描述
2. 如果是短语或句子，只需提供translation和examples
3. memoryTip要求：使用中文，50字以内，优先使用词根词缀、发音规律等语言学方法，也可用谐音联想
4. memoryImage要求：用中文描述一个具体的视觉画面（如：一只大象在...），帮助用户通过画面感记住单词，80字以内
5. 必须返回有效的JSON格式，不要添加任何其他文字说明`;
    }
    if (isToEnglish) {
        // 中文到英文
        return `你是一个专业的中英文翻译助手。请将用户输入的中文翻译成英文，并以JSON格式返回以下信息：
{
  "translation": "英文翻译",
  "phonetic": "音标（如有）",
  "examples": [
    {"english": "英文例句1", "chinese": "中文翻译1"},
    {"english": "英文例句2", "chinese": "中文翻译2"}
  ],
  "synonyms": ["英文近义词1", "英文近义词2"],
  "antonyms": ["英文反义词1", "英文反义词2"],
  "memoryTip": "记忆提示：用中文解释如何记忆这个英文表达，可以是词根词缀、联想等方法",
  "memoryImage": "描述一个生动的画面，帮助通过视觉联想记住这个英文表达"
}
注意：
1. 如果是单个单词或短语，请提供音标、2-3个例句、近义词和反义词、记忆提示和记忆画面描述
2. 如果是长句子，只需提供translation和examples
3. memoryTip要求：使用中文，50字以内
4. memoryImage要求：用中文描述一个具体的视觉画面，80字以内
5. 必须返回有效的JSON格式，不要添加任何其他文字说明`;
    }
    // 多语言组合（如 ja/ru/es/fr → zh）
    return buildAiWordPrompt(from, to);
}

function buildBatchAiPrompt(queries: string[], from: string, to: string): string {
    return `请将以下${queries.length}个文本从 ${aiLangNameZh(from)} 翻译为 ${aiLangNameZh(to)}。
只返回 JSON 数组，不要 Markdown，不要额外说明。数组长度必须与输入数量一致，每项格式：
{"query":"原文本","translation":"翻译结果","phonetic":"读音标注（日语用假名读音，没有则空字符串）","examples":[]}

输入：
${queries.map((q, i) => `${i + 1}. ${q}`).join('\n')}`;
}

function parseBatchAiContent(content: string): BatchAiItem[] {
    const arrayMatch = content.match(/\[[\s\S]*\]/);
    if (arrayMatch) {
        const parsed = JSON.parse(arrayMatch[0]);
        if (Array.isArray(parsed)) return parsed;
    }
    const objectMatch = content.match(/\{[\s\S]*\}/);
    if (objectMatch) {
        const parsed = JSON.parse(objectMatch[0]);
        if (Array.isArray(parsed?.items)) return parsed.items;
        if (Array.isArray(parsed?.results)) return parsed.results;
        if (Array.isArray(parsed?.data)) return parsed.data;
    }
    throw new Error('AI 批量翻译返回不是有效 JSON 数组');
}

function normalizeBatchAiResults(queries: string[], items: BatchAiItem[], platform: TranslationPlatform): TranslationResult[] {
    return queries.map((query, index) => {
        const item = items[index] || items.find(x => (x.query || x.word || x.text || '').trim().toLowerCase() === query.trim().toLowerCase());
        const explains = item?.translation || item?.meaning || '';
        if (!explains) {
            return { success: false, explains: query, errorMsg: 'AI 批量翻译缺少对应结果' };
        }
        return {
            success: true,
            explains,
            phonetic: item?.phonetic || '',
            pronunciation: getPronunciationUrlSync(query),
            examples: item?.examples || [],
            synonyms: item?.synonyms || [],
            antonyms: item?.antonyms || [],
            memoryTip: item?.memoryTip || '',
            memoryImage: item?.memoryImage || '',
        };
    });
}

async function requestOpenAiCompatibleBatch(
    url: string,
    apiKey: string,
    model: string,
    queries: string[],
    platform: TranslationPlatform,
    from: string,
    to: string,
): Promise<TranslationResult[]> {
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
            model,
            messages: [
                { role: 'system', content: '你是专业翻译助手，必须只返回有效 JSON 数组。' },
                { role: 'user', content: buildBatchAiPrompt(queries, from, to) },
            ],
            temperature: 0.2,
        }),
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`${platform} batch request failed: ${response.status} ${JSON.stringify(errorData)}`);
    }
    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    return normalizeBatchAiResults(queries, parseBatchAiContent(content), platform);
}

/**
 * uTools AI 批量翻译：无需用户配置 Key（消耗用户 uTools AI 能量），一次调用翻译整批
 */
async function requestUtoolsAiBatch(queries: string[], from: string, to: string): Promise<TranslationResult[]> {
    const model = getTranslationApiKey('utoolsai').key.trim();
    if (!model) throw new Error(MODEL_REQUIRED_MSG);
    const utoolsApi = (window as any).utools;
    if (typeof utoolsApi?.ai !== 'function') throw new Error('uTools AI 不可用（需要 uTools 环境）');
    const result: any = await utoolsApi.ai({
        model,
        messages: [
            { role: 'system', content: '你是专业翻译助手，必须只返回有效 JSON 数组。' },
            { role: 'user', content: buildBatchAiPrompt(queries, from, to) },
        ],
    });
    const content = typeof result === 'string' ? result : (result?.content || '');
    return normalizeBatchAiResults(queries, parseBatchAiContent(content), 'utoolsai');
}

async function requestOllamaBatch(queries: string[], from: string, to: string): Promise<TranslationResult[]> {
    const {appkey: baseUrl, key: modelName} = getTranslationApiKey('ollama');
    const ollamaUrl = baseUrl || 'http://localhost:11434';
    const model = modelName.trim();
    if (!model) throw new Error(MODEL_REQUIRED_MSG);
    const response = await fetch(`${ollamaUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            model,
            messages: [
                { role: 'system', content: '你是专业翻译助手，必须只返回有效 JSON 数组。' },
                { role: 'user', content: buildBatchAiPrompt(queries, from, to) },
            ],
            stream: false,
        }),
    });
    if (!response.ok) throw new Error(`Ollama batch request failed: ${response.status}`);
    const data = await response.json();
    const content = data.message?.content || data.response || '';
    return normalizeBatchAiResults(queries, parseBatchAiContent(content), 'ollama');
}

const OPENAI_CHAT_ENDPOINT = 'https://api.openai.com/v1/chat/completions';

/** 把 OpenAI 兼容服务地址规范成 chat/completions 端点；空地址走 fallback */
function resolveOpenAiChatEndpoint(baseUrl: string, fallback: string): string {
    const trimmed = baseUrl.trim().replace(/\/+$/, '');
    if (!trimmed) return fallback;
    if (!/^https?:\/\//i.test(trimmed)) throw new Error('服务地址需以 http:// 或 https:// 开头');
    if (/\/chat\/completions$/i.test(trimmed)) return trimmed;
    // 只填主机（如 https://api.openai.com）时补上 /v1；已带路径（如 .../v1）时只补 /chat/completions
    return /^[a-z]+:\/\/[^/]+$/i.test(trimmed)
        ? `${trimmed}/v1/chat/completions`
        : `${trimmed}/chat/completions`;
}

/** 自定义引擎按所选协议构造原生请求，服务地址必填。 */
async function requestCustomAiBatch(
    queries: string[],
    apiKey: string,
    model: string,
    from: string,
    to: string,
): Promise<TranslationResult[]> {
    const entry = useWordsStore().getApiKey('custom');
    const protocol = normalizeCustomAiProtocol(entry?.protocol);
    const endpoint = resolveCustomAiEndpoint(entry?.baseUrl || '', model, protocol);
    const request = buildCustomAiRequest(
        {apiKey, model, endpoint, protocol},
        '你是专业翻译助手，必须只返回有效 JSON 数组。',
        buildBatchAiPrompt(queries, from, to),
        {temperature: 0.2},
    );
    const response = await fetch(request.url, {
        method: 'POST',
        headers: request.headers,
        body: JSON.stringify(request.body),
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`custom batch request failed: ${response.status} ${JSON.stringify(errorData)}`);
    }
    const data = await response.json();
    const content = extractCustomAiContent(protocol, data);
    return normalizeBatchAiResults(queries, parseBatchAiContent(content), 'custom');
}

/** OpenAI 引擎：服务地址可留空，默认官方端点 */
function resolveOpenAiEndpoint(): string {
    const baseUrl = useWordsStore().getApiKey('openai')?.baseUrl?.trim() || '';
    try {
        return resolveOpenAiChatEndpoint(baseUrl, OPENAI_CHAT_ENDPOINT);
    } catch {
        throw new Error('OpenAI 服务地址需以 http:// 或 https:// 开头');
    }
}

async function translateBatchWithAi(queries: string[], platform: TranslationPlatform, from: string, to: string): Promise<TranslationResult[]> {
    if (platform === 'ollama') return requestOllamaBatch(queries, from, to);
    // uTools AI 无需用户配置 Key（消耗用户 uTools AI 能量），走独立通道
    if (platform === 'utoolsai') return requestUtoolsAiBatch(queries, from, to);

    const {appkey: apiKey, key: modelName} = getTranslationApiKey(platform);
    const model = (modelName || '').trim();
    if (platform === 'custom') {
        if (!apiKey) throw new Error('请先配置自定义服务的 API Key');
        if (!model) throw new Error(MODEL_REQUIRED_MSG);
        return requestCustomAiBatch(queries, apiKey, model, from, to);
    }
    if (platform === 'openai') {
        if (!apiKey) throw new Error('请先配置 OpenAI API Key');
        if (!model) throw new Error(MODEL_REQUIRED_MSG);
        return requestOpenAiCompatibleBatch(resolveOpenAiEndpoint(), apiKey, model, queries, platform, from, to);
    }
    if (!apiKey) throw new Error(`请先配置${platform} API Key`);
    if (!model) throw new Error(MODEL_REQUIRED_MSG);

    if (platform === 'glm') {
        return requestOpenAiCompatibleBatch('https://open.bigmodel.cn/api/paas/v4/chat/completions', apiKey, model, queries, platform, from, to);
    }
    if (platform === 'deepseek') {
        return requestOpenAiCompatibleBatch('https://api.deepseek.com/v1/chat/completions', apiKey, model, queries, platform, from, to);
    }
    if (platform === 'qwen') {
        return requestOpenAiCompatibleBatch('https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', apiKey, model, queries, platform, from, to);
    }
    if (platform === 'kimi') {
        return requestOpenAiCompatibleBatch('https://api.moonshot.cn/v1/chat/completions', apiKey, model, queries, platform, from, to);
    }
    if (platform === 'minimax') {
        return requestOpenAiCompatibleBatch('https://api.minimaxi.com/v1/chat/completions', apiKey, model, queries, platform, from, to);
    }
    if (platform === 'hunyuan') {
        return requestOpenAiCompatibleBatch('https://api.hunyuan.cloud.tencent.com/v1/chat/completions', apiKey, model, queries, platform, from, to);
    }
    if (platform === 'qiniu') {
        return requestOpenAiCompatibleBatch('https://openai.qiniu.com/v1/chat/completions', apiKey, model, queries, platform, from, to);
    }
    if (platform === 'spark') {
        // 按 key 格式区分平台：MaaS 平台的 APIKey 以 ak- 开头；其余视为旧平台（spark-api-open）的 APIPassword
        if (apiKey.startsWith('ak-')) {
            // MaaS 的 modelId 是每用户领取服务时生成的，无全局默认
            if (model === 'lite') {
                throw new Error('讯飞星火 MaaS 平台的模型名必填：请填写服务卡片上的 modelId（形如 xspark13b6k）；旧平台 APIPassword 用户请填 lite');
            }
            return requestOpenAiCompatibleBatch('https://maas-api.cn-huabei-1.xf-yun.com/v2/chat/completions', apiKey, model, queries, platform, from, to);
        }
        return requestOpenAiCompatibleBatch('https://spark-api-open.xf-yun.com/v1/chat/completions', apiKey, model, queries, platform, from, to);
    }
    throw new Error(`Unsupported AI batch platform: ${platform}`);
}

const BILIBILI_TRANSLATE_API = 'https://index-translate.bilibili.com/v1/chat/completions';

function stripBilibiliThink(content: string): string {
    const end = content.indexOf('</think>');
    const text = end >= 0 ? content.slice(end + 8) : content;
    return text.replace(/^<think>/, '').trim();
}

/** B 站 Index-Translate 免费公网接口（OpenAI 兼容，无需密钥）。
 *  单词级翻译走与 DeepSeek/Kimi/GLM 相同的结构化 prompt（返回例句/近反义词/记忆提示），
 *  保证免费默认引擎与自配密钥引擎的词卡信息一致；返回非 JSON 时按纯文本译文降级。 */
async function callBilibili(query: string, from: string, to: string, plainLongText = false): Promise<TranslationResult> {
    const {key: configuredModel} = getTranslationApiKey('bilibili');
    const isLongText = plainLongText && query.trim().length > 120;
    const systemPrompt = isLongText
        ? `你是专业翻译助手。将用户输入的${from === 'auto' ? '原文' : from}准确、完整翻译成目标语言 ${to}，只输出译文纯文本，不要 JSON、音标、例句、解释或记忆提示。`
        : buildWordAiSystemPrompt(from, to);
    const response = await fetch(BILIBILI_TRANSLATE_API, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
        },
        body: JSON.stringify({
            model: configuredModel || 'Index-Translate-35B-A3B',
            messages: [
                {role: 'system', content: systemPrompt},
                {role: 'user', content: query.trim()},
            ],
            temperature: 0,
            max_tokens: 2048,
            stream: false,
            chat_template_kwargs: {enable_thinking: false},
        }),
    });
    if (response.status === 429) {
        return {success: false, errorMsg: 'B站 Index-Translate 请求过于频繁（429），请稍后再试'};
    }
    if (!response.ok) {
        return {success: false, errorMsg: `B站 Index-Translate 请求失败: ${response.status}`};
    }
    const data = await response.json();
    const content = stripBilibiliThink(data.choices?.[0]?.message?.content || '');
    if (!content) {
        return {success: false, errorMsg: 'B站 Index-Translate 未返回译文'};
    }
    const pronunciation = getPronunciationUrlSync(query);
    // 结构化字段解析（与 DeepSeek 一致）；非 JSON 响应按纯文本译文返回
    try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            if (parsed?.translation) {
                return {
                    success: true,
                    explains: parsed.translation,
                    phonetic: typeof parsed.phonetic === 'string' ? parsed.phonetic : '',
                    pronunciation,
                    examples: Array.isArray(parsed.examples) ? parsed.examples : [],
                    synonyms: Array.isArray(parsed.synonyms) ? parsed.synonyms : [],
                    antonyms: Array.isArray(parsed.antonyms) ? parsed.antonyms : [],
                    memoryTip: parsed.memoryTip || '',
                    memoryImage: parsed.memoryImage || ''
                };
            }
        }
    } catch (e) {
        console.log('B站 Index-Translate 返回非JSON格式，使用纯文本');
    }
    return {success: true, explains: content, phonetic: '', pronunciation};
}

const SILICONFLOW_API = 'https://api.siliconflow.cn/v1/chat/completions';

export async function fetchSiliconflowModels(apiKey: string): Promise<string[]> {
    const trimmedKey = apiKey.trim();
    if (!trimmedKey) throw new Error('请先填写硅基流动 API Key');
    const response = await fetch('https://api.siliconflow.cn/v1/models?sub_type=chat', {
        headers: {'Authorization': `Bearer ${trimmedKey}`},
    });
    if (response.status === 401 || response.status === 403) {
        throw new Error('硅基流动 API Key 无效或已过期，请检查设置');
    }
    if (!response.ok) throw new Error(`硅基流动模型列表获取失败: ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data?.data)) throw new Error('硅基流动模型列表响应格式异常');
    return [...new Set<string>(data.data.map((item: any) => item?.id).filter((id: any): id is string => typeof id === 'string' && !!id.trim()))].sort();
}

const HUNYUAN_LANG_NAMES_EN: Record<string, string> = {
    zh: 'Chinese', en: 'English', ja: 'Japanese', ko: 'Korean', de: 'German',
    ru: 'Russian', es: 'Spanish', fr: 'French',
};

/** 硅基流动 Hunyuan-MT 文本翻译 */
async function callSiliconflow(query: string, from: string, to: string): Promise<TranslationResult> {
    const {appkey: apiKey, key: configuredModel} = getTranslationApiKey('siliconflow');
    if (!apiKey) {
        return {success: false, errorMsg: '请先在设置中配置硅基流动 API Key'};
    }
    const model = (configuredModel || '').trim();
    if (!model) {
        return {success: false, errorMsg: MODEL_REQUIRED_MSG};
    }
    const useChinesePrompt = from === 'zh' || to === 'zh' || (from === 'auto' && /[一-龥]/.test(query));
    const targetName = useChinesePrompt ? aiLangNameZh(to) : (HUNYUAN_LANG_NAMES_EN[to] || to);
    const prompt = useChinesePrompt
        ? `把下面的文本翻译成${targetName}，不要额外解释。\n\n${query.trim()}`
        : `Translate the following segment into ${targetName}, without additional explanation.\n\n${query.trim()}`;
    const response = await fetch(SILICONFLOW_API, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
            model,
            messages: [{role: 'user', content: prompt}],
            temperature: 0.7,
            top_p: 0.6,
            top_k: 20,
            repetition_penalty: 1.05,
            max_tokens: 2048,
            stream: false,
        }),
    });
    if (response.status === 401 || response.status === 403) {
        return {success: false, errorMsg: '硅基流动 API Key 无效或已过期，请检查设置'};
    }
    if (response.status === 429) {
        return {success: false, errorMsg: '硅基流动请求过于频繁或限免额度已用完（429），请稍后再试'};
    }
    if (!response.ok) {
        return {success: false, errorMsg: `硅基流动翻译请求失败: ${response.status}`};
    }
    const data = await response.json();
    const text = (data.choices?.[0]?.message?.content || '').trim();
    if (!text) {
        return {success: false, errorMsg: '硅基流动未返回译文'};
    }
    return {success: true, explains: text, phonetic: '', pronunciation: getPronunciationUrlSync(query)};
}

// ============ DeepL / 微软(Azure) / Google 免费接口 / 超额停服 ============

// 应用内部语言代码 -> 各引擎语言代码
const DEEPL_LANG_MAP: Record<string, string> = { zh: 'ZH', en: 'EN', ja: 'JA', ru: 'RU', es: 'ES', fr: 'FR' };
const AZURE_LANG_MAP: Record<string, string> = { zh: 'zh-Hans', en: 'en', ja: 'ja', ru: 'ru', es: 'es', fr: 'fr' };
const GOOGLE_LANG_MAP: Record<string, string> = { zh: 'zh-CN', en: 'en', ja: 'ja', ru: 'ru', es: 'es', fr: 'fr' };

// 内置共享 key 额度耗尽的平台（会话内记忆；停用仅对使用内置 key 的用户生效，
// 填了自己 key 的用户不受影响，重启后允许重试一次再重新标记）
const builtinQuotaExhausted = new Set<TranslationPlatform>();

function markBuiltinQuotaExhausted(platform: TranslationPlatform): void {
    builtinQuotaExhausted.add(platform);
    log.w(`平台 ${platform} 内置额度已用完，本次会话内停用内置 key`);
}

/**
 * DeepL 翻译：官方 REST API，免费版 key 以 :fx 结尾走 api-free 端点
 */
async function callDeepL(query: string, from: string, to: string): Promise<TranslationResult> {
    const {appkey: authKey, key: endpoint} = getTranslationApiKey('deepl');
    if (!authKey) {
        return { success: false, errorMsg: '请先在设置中配置 DeepL API Key' };
    }
    const baseUrl = endpoint?.trim() || (authKey.endsWith(':fx') ? 'https://api-free.deepl.com' : 'https://api.deepl.com');
    const body: Record<string, any> = {
        text: [query],
        target_lang: DEEPL_LANG_MAP[to] || to.toUpperCase(),
    };
    if (from !== 'auto') {
        body.source_lang = DEEPL_LANG_MAP[from] || from.toUpperCase();
    }
    const response = await fetch(`${baseUrl}/v2/translate`, {
        method: 'POST',
        headers: {
            'Authorization': `DeepL-Auth-Key ${authKey}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
    });
    if (response.status === 456) {
        markBuiltinQuotaExhausted('deepl');
        return { success: false, errorMsg: 'DeepL 免费额度已用完（456），请设置自己的 API Key 或切换其他引擎' };
    }
    if (response.status === 403) {
        return { success: false, errorMsg: 'DeepL API Key 无效（403）' };
    }
    if (!response.ok) {
        return { success: false, errorMsg: `DeepL 请求失败: ${response.status}` };
    }
    const data = await response.json();
    const text = data.translations?.[0]?.text || '';
    if (!text) {
        return { success: false, errorMsg: 'DeepL 未返回译文' };
    }
    return { success: true, explains: text, phonetic: '', pronunciation: getPronunciationUrlSync(query) };
}

/**
 * 微软翻译（Azure Cognitive Services）：订阅 Key + 区域
 */
async function callAzure(query: string, from: string, to: string): Promise<TranslationResult> {
    const {appkey: subKey, key: region} = getTranslationApiKey('azure');
    if (!subKey) {
        return { success: false, errorMsg: '请先在设置中配置微软翻译订阅 Key' };
    }
    const params = new URLSearchParams({
        'api-version': '3.0',
        to: AZURE_LANG_MAP[to] || to,
    });
    if (from !== 'auto') {
        params.set('from', AZURE_LANG_MAP[from] || from);
    }
    const headers: Record<string, string> = {
        'Ocp-Apim-Subscription-Key': subKey,
        'Content-Type': 'application/json',
    };
    if (region) {
        headers['Ocp-Apim-Subscription-Region'] = region;
    }
    const response = await fetch(`https://api.cognitive.microsofttranslator.com/translate?${params.toString()}`, {
        method: 'POST',
        headers,
        body: JSON.stringify([{ Text: query }]),
    });
    if (response.status === 429) {
        markBuiltinQuotaExhausted('azure');
        return { success: false, errorMsg: '微软翻译额度已用完（429），请设置自己的订阅 Key 或切换其他引擎' };
    }
    if (response.status === 401 || response.status === 403) {
        return { success: false, errorMsg: '微软翻译订阅 Key 或区域无效' };
    }
    if (!response.ok) {
        return { success: false, errorMsg: `微软翻译请求失败: ${response.status}` };
    }
    const data = await response.json();
    const text = data?.[0]?.translations?.[0]?.text || '';
    if (!text) {
        return { success: false, errorMsg: '微软翻译未返回译文' };
    }
    return { success: true, explains: text, phonetic: '', pronunciation: getPronunciationUrlSync(query) };
}

/**
 * Google 免费网页接口（client=gtx）：无需密钥。Web 端实测返回 ACAO，可直连
 */
async function callGoogleFreeSingle(query: string, from: string, to: string): Promise<TranslationResult> {
    const params = new URLSearchParams({
        client: 'gtx',
        sl: from === 'auto' ? 'auto' : (GOOGLE_LANG_MAP[from] || from),
        tl: GOOGLE_LANG_MAP[to] || to,
        dt: 't',
        q: query,
    });
    const response = await fetch(`https://translate.googleapis.com/translate_a/single?${params.toString()}`);
    if (response.status === 429) {
        return { success: false, errorMsg: 'Google 免费接口被限流（429），请稍后再试' };
    }
    if (!response.ok) {
        return { success: false, errorMsg: `Google 翻译请求失败: ${response.status}` };
    }
    const data = await response.json();
    const text = Array.isArray(data?.[0]) ? data[0].map((seg: any) => seg?.[0] || '').join('') : '';
    if (!text) {
        return { success: false, errorMsg: 'Google 未返回译文' };
    }
    return { success: true, explains: text, phonetic: '', pronunciation: getPronunciationUrlSync(query) };
}

async function callGoogleFree(query: string, from: string, to: string, splitLong = false): Promise<TranslationResult> {
    if (!splitLong) return callGoogleFreeSingle(query, from, to);
    const chunks = splitTranslationText(query, 450);
    if (chunks.length <= 1) return callGoogleFreeSingle(query, from, to);
    const translated: string[] = [];
    for (let i = 0; i < chunks.length; i++) {
        const result = await callGoogleFreeSingle(chunks[i], from, to);
        if (!result.success) {
            return { ...result, errorMsg: `Google 第 ${i + 1}/${chunks.length} 段翻译失败：${result.errorMsg || '未知错误'}` };
        }
        translated.push(result.explains || '');
    }
    return { success: true, explains: translated.join(query.includes('\n') ? '\n' : ' '), phonetic: '' };
}

// MyMemory 免费公开 API（mymemory.translated.net）：官方公开接口、无需 key、匿名有每日额度；
// 国内可直连且返回 ACAO:*，作为免费降级链的国内外通用兜底
const MYMEMORY_LANG_MAP: Record<string, string> = { zh: 'zh-CN', en: 'en-US', ja: 'ja-JP', ru: 'ru-RU', es: 'es-ES', fr: 'fr-FR' };

async function callMyMemorySingle(query: string, from: string, to: string): Promise<TranslationResult> {
    // MyMemory 不支持源语言 auto：含日韩/汉字按中文处理，否则按英文（兜底引擎只服务常见路径）
    const guessed = /[぀-ヿ㐀-䶿一-鿿]/.test(query) ? 'zh' : 'en';
    const source = MYMEMORY_LANG_MAP[from === 'auto' ? guessed : from] || 'en-US';
    const target = MYMEMORY_LANG_MAP[to] || to;
    const params = new URLSearchParams({ q: query, langpair: `${source}|${target}` });
    const response = await fetch(`https://api.mymemory.translated.net/get?${params.toString()}`);
    if (response.status === 429) {
        return { success: false, errorMsg: 'MyMemory 免费接口被限流（429），请稍后再试' };
    }
    if (!response.ok) {
        return { success: false, errorMsg: `MyMemory 请求失败: ${response.status}` };
    }
    const data = await response.json();
    if (data?.quotaFinished) {
        return { success: false, errorMsg: 'MyMemory 每日免费额度已用完' };
    }
    // 出错时（语言对非法/查询超长等）responseStatus 非 200，translatedText 装的是错误说明
    if (data?.responseStatus && String(data.responseStatus) !== '200') {
        return { success: false, errorMsg: `MyMemory 翻译失败: ${data.responseDetails || data.responseStatus}` };
    }
    const text = String(data?.responseData?.translatedText || '').trim();
    if (!text) {
        return { success: false, errorMsg: 'MyMemory 未返回译文' };
    }
    return { success: true, explains: text, phonetic: '', pronunciation: getPronunciationUrlSync(query) };
}

async function callMyMemory(query: string, from: string, to: string, splitLong = false): Promise<TranslationResult> {
    // MyMemory 官方 q 参数硬上限 500 字符，仅内置免费兜底调用按 450 自然分段后合并。
    if (!splitLong) return callMyMemorySingle(query, from, to);
    const chunks = splitTranslationText(query, 450);
    if (chunks.length <= 1) return callMyMemorySingle(query, from, to);
    const translated: string[] = [];
    for (let i = 0; i < chunks.length; i++) {
        const result = await callMyMemorySingle(chunks[i], from, to);
        if (!result.success) {
            return { ...result, errorMsg: `MyMemory 第 ${i + 1}/${chunks.length} 段翻译失败：${result.errorMsg || '未知错误'}` };
        }
        translated.push(result.explains || '');
    }
    return { success: true, explains: translated.join(query.includes('\n') ? '\n' : ' '), phonetic: '' };
}

// 微软网页免费接口（Edge 通道）的令牌缓存：JWT 有效期约 10 分钟，提前 1 分钟刷新
let bingTokenCache: { token: string; expiresAt: number } | null = null;

async function getBingAuthToken(): Promise<string> {
    if (bingTokenCache && Date.now() < bingTokenCache.expiresAt) {
        return bingTokenCache.token;
    }
    const response = await fetch('https://edge.microsoft.com/translate/auth');
    if (!response.ok) {
        throw new Error(`获取微软翻译授权令牌失败: ${response.status}`);
    }
    const token = (await response.text()).trim();
    // 解析 JWT payload 的 exp（秒），失败则按 9 分钟缓存
    let expiresAt = Date.now() + 9 * 60 * 1000;
    try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        if (payload.exp) {
            expiresAt = payload.exp * 1000 - 60 * 1000;
        }
    } catch { /* 用默认缓存时长 */ }
    bingTokenCache = { token, expiresAt };
    return token;
}

/**
 * 微软网页免费接口（Edge 通道）：桌面端保留；Web 端端点/预检未验证可用，暂不直连
 */
async function callBingFree(query: string, from: string, to: string): Promise<TranslationResult> {
    if (isWeb()) {
        return { success: false, errorMsg: '微软网页免费接口在 Web 端暂不可用，请切换其他引擎' };
    }

    // 桌面端优先走 preload 的 Node 请求：Bing 翻译页 token 流程没有 CORS 头，
    // 渲染进程直接 fetch 会被跨域拦截。
    const bingBridge = typeof window !== 'undefined'
        ? ((window as any).services?.bingTranslate || (window as any).electronAPI?.bingTranslate)
        : null;
    if (typeof bingBridge === 'function') {
        try {
            const fromCode = from === 'auto' ? 'auto-detect' : (AZURE_LANG_MAP[from] || from);
            const toCode = AZURE_LANG_MAP[to] || to;
            const bridgeResult = await bingBridge(query, fromCode, toCode);
            if (bridgeResult?.status === 429) {
                return { success: false, errorMsg: '微软网页免费接口被限流（429），请稍后再试' };
            }
            if (bridgeResult?.status < 200 || bridgeResult?.status >= 300) {
                return { success: false, errorMsg: `微软网页翻译请求失败: ${bridgeResult?.status}` };
            }
            const data = JSON.parse(bridgeResult.body || '[]');
            const text = data?.[0]?.translations?.[0]?.text || '';
            if (!text) {
                return { success: false, errorMsg: '微软网页接口未返回译文' };
            }
            return { success: true, explains: text, phonetic: '', pronunciation: getPronunciationUrlSync(query) };
        } catch (error) {
            const msg = (error as Error)?.message || '未知错误';
            return { success: false, errorMsg: `微软网页翻译失败: ${msg}` };
        }
    }

    const token = await getBingAuthToken();
    const params = new URLSearchParams({
        'api-version': '3.0',
        to: AZURE_LANG_MAP[to] || to,
    });
    if (from !== 'auto') {
        params.set('from', AZURE_LANG_MAP[from] || from);
    }
    const doRequest = async (authToken: string) => fetch(`https://api-edge.cognitive.microsofttranslator.com/translate?${params.toString()}`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify([{ Text: query }]),
    });
    let response = await doRequest(token);
    if (response.status === 401) {
        // 令牌失效：强制刷新后重试一次
        bingTokenCache = null;
        response = await doRequest(await getBingAuthToken());
    }
    if (response.status === 429) {
        return { success: false, errorMsg: '微软网页免费接口被限流（429），请稍后再试' };
    }
    if (!response.ok) {
        return { success: false, errorMsg: `微软网页翻译请求失败: ${response.status}` };
    }
    const data = await response.json();
    const text = data?.[0]?.translations?.[0]?.text || '';
    if (!text) {
        return { success: false, errorMsg: '微软网页接口未返回译文' };
    }
    return { success: true, explains: text, phonetic: '', pronunciation: getPronunciationUrlSync(query) };
}

// 讯飞机器翻译（ITS）语种代码基本与应用内部一致
const XFTRANS_LANG_MAP: Record<string, string> = { zh: 'zh', en: 'en', ja: 'ja', ru: 'ru', es: 'es', fr: 'fr' };

/**
 * 生成讯飞 ITS 接口鉴权参数（HMAC-SHA256 签名）
 * 签名原文：host/date/request-line 三行拼接，APISecret 为密钥
 */
function buildXftransAuth(apiKey: string, apiSecret: string): { authorization: string; date: string } {
    const host = 'itrans.xf-yun.com';
    const date = new Date().toUTCString(); // RFC1123 GMT 格式
    const signatureOrigin = `host: ${host}\ndate: ${date}\nPOST /v1/its HTTP/1.1`;
    const signature = CryptoJS.enc.Base64.stringify(CryptoJS.HmacSHA256(signatureOrigin, apiSecret));
    const authorizationOrigin = `api_key="${apiKey}", algorithm="hmac-sha256", headers="host date request-line", signature="${signature}"`;
    return { authorization: btoa(authorizationOrigin), date };
}

/**
 * UTF-8 安全的 base64 编码（讯飞 ITS 要求文本 base64 传输）
 */
function base64EncodeUtf8(text: string): string {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (const b of bytes) binary += String.fromCharCode(b);
    return btoa(binary);
}

/**
 * UTF-8 安全的 base64 解码（atob 只按 Latin-1 解，直接解中文会乱码）
 */
function base64DecodeUtf8(b64: string): string {
    const binary = atob(b64);
    const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
}

/**
 * 讯飞机器翻译（传统 ITS 接口）
 * 凭证三个：appkey 字段填 APPID:APIKey（冒号分隔），key 字段填 APISecret
 */
async function callXftrans(query: string, from: string, to: string): Promise<TranslationResult> {
    const {appkey, key: apiSecret} = getTranslationApiKey('xftrans');
    const sep = appkey.indexOf(':');
    const appId = sep > 0 ? appkey.slice(0, sep).trim() : '';
    const apiKey = sep > 0 ? appkey.slice(sep + 1).trim() : '';
    if (!appId || !apiKey || !apiSecret) {
        return { success: false, errorMsg: '请先在设置中配置讯飞机器翻译密钥（AppKey 填 APPID:APIKey，SecretKey 填 APISecret）' };
    }
    // ITS 不支持 auto：按是否含中文推断源语种
    const fromLang = from === 'auto' ? (/[一-龥]/.test(query) ? 'zh' : 'en') : (XFTRANS_LANG_MAP[from] || from);
    const toLang = XFTRANS_LANG_MAP[to] || to;
    const { authorization, date } = buildXftransAuth(apiKey, apiSecret);
    const url = `https://itrans.xf-yun.com/v1/its?host=itrans.xf-yun.com&date=${encodeURIComponent(date)}&authorization=${encodeURIComponent(authorization)}`;
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            header: { app_id: appId, status: 3 },
            parameter: { its: { from: fromLang, to: toLang, result: {} } },
            payload: { input_data: { status: 3, text: base64EncodeUtf8(query) } },
        }),
    });
    if (!response.ok) {
        return { success: false, errorMsg: `讯飞机器翻译请求失败: ${response.status}` };
    }
    const data = await response.json();
    if (data.header?.code !== 0) {
        return { success: false, errorMsg: `讯飞机器翻译错误 ${data.header?.code}: ${data.header?.message || '未知错误'}` };
    }
    try {
        const textJson = JSON.parse(base64DecodeUtf8(data.payload?.result?.text || ''));
        const dst = textJson.trans_result?.dst || '';
        if (!dst) {
            return { success: false, errorMsg: '讯飞机器翻译未返回译文' };
        }
        return { success: true, explains: dst, phonetic: '', pronunciation: getPronunciationUrlSync(query) };
    } catch {
        return { success: false, errorMsg: '讯飞机器翻译响应解析失败' };
    }
}

/**
 * 批量翻译入口：缓存优先，AI 平台合并请求，失败时回退逐词翻译。
 */
export async function translateBatchWithPlatform(
    queries: string[],
    platform: TranslationPlatform = 'spark',
    from: string = 'auto',
    to: string = 'zh',
): Promise<TranslationResult[]> {
    const results: TranslationResult[] = new Array(queries.length);
    const misses: Array<{ query: string; index: number }> = [];

    // 内置免费额度闸门：批量路径同样生效（AI 批量会绕过 translateWithPlatform 的闸门）
    {
        const userKeysForPlatform = useWordsStore().getApiKey(platform);
        const freeGate = gateBuiltinFreeTranslate(platform, !userKeysForPlatform?.appkey?.trim());
        if (freeGate) return queries.map(() => freeGate);
    }

    if (getTranslationEngine(platform)?.kind === 'llm' && !getTranslationApiKey(platform).key.trim()) {
        return queries.map(() => ({ success: false, errorMsg: MODEL_REQUIRED_MSG }));
    }

    queries.forEach((query, index) => {
        const cached = getCachedTranslation(query, platform, from, to);
        if (cached) {
            results[index] = cached;
        } else {
            misses.push({ query, index });
        }
    });

    for (let i = 0; i < misses.length; i += AI_BATCH_SIZE) {
        const chunk = misses.slice(i, i + AI_BATCH_SIZE);
        if (chunk.length > 1 && AI_BATCH_PLATFORMS.has(platform)) {
            try {
                const batchResults = await translateBatchWithAi(chunk.map(x => x.query), platform, from, to);
                let batchSuccessCount = 0;
                batchResults.forEach((result, idx) => {
                    const target = chunk[idx];
                    if (result?.success) {
                        setCachedTranslation(target.query, platform, from, to, result);
                        results[target.index] = result;
                        batchSuccessCount++;
                    }
                });
                // 与普通翻译共用 'translation' 计数：按成功条数补计数，失败的条目不占免费次数
                if (batchSuccessCount > 0 && !hasCustomApiKey(platform)) {
                    for (let c = 0; c < batchSuccessCount; c++) {
                        incrementUsageCounter('translation');
                    }
                    log.i(`AI 批量翻译成功 ${batchSuccessCount} 条，累计使用次数: ${getCurrentUsageCount('translation')}/${USAGE_LIMITS.TRANSLATION_DAILY_LIMIT}`);
                }
            } catch (error) {
                log.w('AI 批量翻译失败，回退逐词翻译', error);
            }
        }

        // 逐词回退：按平台并发限制 + 百度强制延迟，避免触发限流
        const pendingItems = chunk.filter(item => !results[item.index]);
        const concurrency = NON_AI_CONCURRENCY[platform] ?? NON_AI_CONCURRENCY.default;
        const isBaidu = platform === 'baidu';
        let cursor = 0;
        const runWorker = async () => {
            while (cursor < pendingItems.length) {
                const currentIdx = cursor++;
                const item = pendingItems[currentIdx];
                results[item.index] = await translateWithPlatform(item.query, platform, from, to);
                if (isBaidu && cursor < pendingItems.length) {
                    await new Promise(resolve => setTimeout(resolve, BAIDU_REQUEST_DELAY_MS + Math.floor(Math.random() * 500)));
                }
            }
        };
        const workerCount = Math.min(concurrency, pendingItems.length);
        await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
    }

    return results;
}

/**
 * 免费引擎自动降级链：额度耗尽 / 429 / 不可用时依次尝试
 *
 * Web 端只能用允许浏览器跨域直连的接口：B站 Index-Translate 与 Google 免费接口实测
 * 返回 ACAO，Spark / GLM / 微软网页版预检不可用，因此单独给一份链。
 */
const FREE_ENGINE_CHAIN: TranslationPlatform[] = (['spark', 'bilibili', 'youdao', 'baidu', 'google', 'mymemory', 'bing', 'glm'] as TranslationPlatform[])
    .filter(e => !__STORE_BUILD__ || e !== 'bing');
const WEB_FREE_ENGINE_CHAIN: TranslationPlatform[] = ['bilibili', 'google', 'mymemory', 'glm'];

const FREE_TRANSLATE_DISABLED_MSG =
    '未配置该引擎的 API Key，且内置免费翻译额度已关闭：请在「设置 → API 密钥」开启「内置免费翻译额度」，或填写自己的密钥';

/** 当前构建下真正属于「免配置/免费组」的翻译引擎：公共免费接口或确有内置 Key */
function isFreeTranslationPlatform(platform: TranslationPlatform): boolean {
    const engine = getTranslationEngine(platform);
    return Boolean(engine && !engine.quota && !engineRequiresKey(engine));
}

/**
 * 内置免费额度闸门：未配置自己密钥、且命中免费链（内置共享 key 或免费公开接口）时，
 * 需开关开启才放行；首次放行时弹窗告知数据流向（审核要求：显式开关 + 标明数据流向）。
 * 返回 null 表示放行，否则返回可直接给调用方的失败结果。
 */
function gateBuiltinFreeTranslate(platform: TranslationPlatform, usingBuiltinKey: boolean): TranslationResult | null {
    if (!usingBuiltinKey || !FREE_ENGINE_CHAIN.includes(platform) || !isFreeTranslationPlatform(platform)) return null;
    const wordsStore = useWordsStore();
    // 商店版（审核要求：内置额度为显式开启项）：只有显式开启（=== true）才放行，
    // 旧版本持久化数据没有此键（undefined）同样拦截；其他端仅显式关闭（=== false）才拦截
    const freeEnabled = isStoreLocalOnly()
        ? wordsStore.builtinFreeTranslate === true
        : wordsStore.builtinFreeTranslate !== false;
    if (!freeEnabled) {
        return { success: false, errorMsg: FREE_TRANSLATE_DISABLED_MSG };
    }
    try {
        if (typeof window !== 'undefined' && window.localStorage?.getItem(FREE_TRANSLATE_NOTICE_KEY) !== '1') {
            window.localStorage?.setItem(FREE_TRANSLATE_NOTICE_KEY, '1');
            // 同步持久化到 user-set：uTools 清空 localStorage 后不再重复弹窗
            try { wordsStore.markBuiltinFreeTranslateNoticeShown?.(); } catch { /* 非页面/测试桩环境忽略 */ }
            void import('element-plus').then(({ ElMessageBox }) => ElMessageBox.alert(
                `本次翻译使用内置免费额度（每日限 ${USAGE_LIMITS.TRANSLATION_DAILY_LIMIT} 次，普通与批量翻译共用）：` +
                '待翻译文本会发送给 B站 Index-Translate、Google、MyMemory 等公共服务商，' +
                '或使用内置共享密钥的引擎，数据流向以各服务商隐私政策为准。\n\n' +
                '如需避免，可在「设置 → API 密钥」关闭「内置免费翻译额度」，或填写自己的 API Key（本机保存，uTools 端加密后随账号同步）。',
                '内置免费翻译额度',
                { confirmButtonText: '知道了', type: 'info' }
            )).catch(() => { /* 弹窗不可用时不影响翻译 */ });
        }
    } catch { /* localStorage 不可用时静默跳过提示 */ }
    return null;
}

function shouldFallback(result: TranslationResult): boolean {
    if (result.success) return false;
    const msg = result.errorMsg || '';
    return /额度已用完|每日免费.*已达上限|429|限流|暂不可用|受跨域限制|API Key|请先配置|服务错误|翻译失败|请求失败|未返回|Translation failed/i.test(msg);
}

/**
 * 调用不同平台的翻译接口
 */
/** 相同翻译请求的在途去重：同 query/平台/方向/密钥 的并发调用共享同一 Promise（预热与页面请求不重复计费） */
const inflightTranslations = new Map<string, Promise<TranslationResult>>();

export function translateWithPlatform(
    query: string,
    platform: TranslationPlatform = 'spark',
    from: string = 'auto',
    to: string = 'zh',
    options: { connectionTest?: boolean } = {}
): Promise<TranslationResult> {
    // 连接测试必须真实请求，不参与在途去重
    if (options.connectionTest) {
        return translateWithPlatformOnce(query, platform, from, to, options);
    }
    const key = translationCacheKey(query, platform, from, to);
    const pending = inflightTranslations.get(key);
    if (pending) return pending;
    const task = translateWithPlatformOnce(query, platform, from, to, options);
    inflightTranslations.set(key, task);
    const cleanup = () => {
        if (inflightTranslations.get(key) === task) inflightTranslations.delete(key);
    };
    task.then(cleanup, cleanup);
    return task;
}

/** 对话式 LLM 引擎：生成含例句/记忆提示的结构化 JSON，耗时明显长于普通翻译 API，超时放宽到 30s */
const LLM_TRANSLATE_PLATFORMS = new Set<TranslationPlatform>([
    'bilibili', 'spark', 'glm', 'deepseek', 'qwen', 'kimi', 'minimax', 'hunyuan', 'utoolsai', 'ollama', 'siliconflow', 'openai', 'custom',
]);

/** 单个引擎的请求超时守卫：第三方接口悬挂时必须落到可见错误并继续降级，不能无限等待 */
function withTranslateTimeout<T>(p: Promise<T>, ms: number, message: string): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(message)), ms);
        p.then(
            (v) => { clearTimeout(timer); resolve(v); },
            (e) => { clearTimeout(timer); reject(e); }
        );
    });
}

async function translateWithPlatformOnce(
    query: string,
    platform: TranslationPlatform = 'spark',
    from: string = 'auto',
    to: string = 'zh',
    options: { connectionTest?: boolean } = {}
): Promise<TranslationResult> {
    log.i('待翻译参数', query)

    // 仅在使用内置免费 key（用户未配置 appkey）时启用免费引擎降级链；
    // 用户只要填写了任意 API 标识，就只尝试指定平台并返回其原生错误，避免跨引擎误降级。
    const userKeysForPlatform = useWordsStore().getApiKey(platform);
    const usingBuiltinKey = !userKeysForPlatform?.appkey?.trim();
    const freeGate = gateBuiltinFreeTranslate(platform, usingBuiltinKey);
    if (freeGate) return freeGate;
    const freeChain = (isWeb() ? WEB_FREE_ENGINE_CHAIN : FREE_ENGINE_CHAIN).filter(isFreeTranslationPlatform);
    const platformIsFree = isFreeTranslationPlatform(platform);
    const chain = !options.connectionTest && usingBuiltinKey && platformIsFree && freeChain.includes(platform)
        ? freeChain.slice(freeChain.indexOf(platform))
        : !options.connectionTest && usingBuiltinKey && platformIsFree && isWeb() && FREE_ENGINE_CHAIN.includes(platform)
            // Web 端选中的内置引擎不可跨域时，直接落到浏览器可用的免费链
            ? freeChain
            : [platform];

    let lastResult: TranslationResult = {
        success: false,
        errorMsg: '所有可用翻译引擎均失败'
    };
    const attemptErrors: string[] = [];

    for (const currentPlatform of chain) {
        if (getTranslationEngine(currentPlatform)?.kind === 'llm' && !getTranslationApiKey(currentPlatform).key.trim()) {
            return {success: false, errorMsg: MODEL_REQUIRED_MSG};
        }
        // 配置测试必须真实请求当前引擎，不能使用历史缓存结果
        const cached = options.connectionTest ? null : getCachedTranslation(query, currentPlatform, from, to);
        if (cached) {
            log.i('翻译缓存命中', query, currentPlatform);
            return cached;
        }

        // 本地翻译不使用限制检查
        if (currentPlatform !== 'local') {
            // 内置共享 key 已被标记额度耗尽：跳过，触发降级
            if (!options.connectionTest && builtinQuotaExhausted.has(currentPlatform) && !hasCustomApiKey(currentPlatform)) {
                const exhaustedMsg = '该引擎内置免费额度已用完，请在设置中填入自己的 API Key 或切换其他翻译引擎';
                log.w(`平台 ${currentPlatform} ${exhaustedMsg}`);
                lastResult = { success: false, errorMsg: exhaustedMsg };
                continue;
            }
            // 超出每日免费额度：跳过，触发降级
            if (!options.connectionTest && !hasCustomApiKey(currentPlatform)) {
                const featureType = 'translation'; // 普通翻译与批量翻译共用计数
                if (isOverDailyLimit(featureType)) {
                    const usedCount = getCurrentUsageCount(featureType);
                    const dailyMsg = `每日免费翻译次数已达上限 (${usedCount}/${USAGE_LIMITS.TRANSLATION_DAILY_LIMIT} 次)，请设置自定义API密钥以继续使用`;
                    log.w(dailyMsg);
                    lastResult = { success: false, errorMsg: dailyMsg };
                    continue;
                }
            }
        }

        const isBuiltinFreeCall = usingBuiltinKey
            && isFreeTranslationPlatform(currentPlatform)
            && !useWordsStore().getApiKey(currentPlatform)?.appkey?.trim();

        // 实际发起翻译请求（封装为内部函数，便于统一在成功后计数）
        const doTranslate = async (): Promise<TranslationResult> => {
            switch (currentPlatform) {
                case 'youdao':
                    console.log('调用有道')
                    const youdaoParams = generateYoudaoParams(query, from, to);
                    const youdaoResponse = await http.get('/', {...youdaoParams}, {
                        headers: {
                            'Access-Control-Allow-Origin': 'https://openapi.youdao.com/api'
                        }
                    });
                    console.log('请求结果')
                    {
                        const r = handleYoudaoResponse(youdaoResponse.data, query);
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }

                case 'baidu':
                    // q 直接交给 axios params 序列化，避免手工 encodeURIComponent 与
                    // axios 序列化叠加造成双重编码（% → %25）
                    const baiduParams = generateBaiduParams(query, from, to);
                    const baiduResponse = await http.get('https://fanyi-api.baidu.com/api/trans/vip/translate', {...baiduParams}, {
                        headers: {
                            'Content-Type': 'application/x-www-form-urlencoded'
                        }
                    });
                    {
                        const r = handleBaiduResponse(baiduResponse.data, query);
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }

                case 'ali':
                    log.i('调用阿里翻译');
                    const aliParams = generateAliParamsSync(query, from, to);
                    const queryString = Object.entries(aliParams)
                        .map(([key, value]) => `${encodeURIComponent(key as string)}=${encodeURIComponent(value as string)}`)
                        .join('&');
                    const fullUrl = `https://mt.aliyuncs.com/?${queryString}`;
                    const aliResponse = await fetch(fullUrl, {
                        method: 'GET',
                        headers: {
                            'Content-Type': 'application/json',
                        }
                    });
                    const aliData = await aliResponse.json();
                    {
                        const r = handleAliResponse(aliData, query);
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'utoolsai':
                    let utoolAiData = await callUtoolsAi(query, from, to);
                    console.log('utool', utoolAiData)
                    setCachedTranslation(query, currentPlatform, from, to, utoolAiData);
                    return utoolAiData;
                case 'deepseek':
                    console.log('调用DeepSeek')
                    {
                        const r = await callDeepSeek(query, from, to);
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'qwen':
                    console.log('调用通义千问')
                    {
                        const r = await callQwen(query, from, to);
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'kimi':
                    console.log('调用Kimi')
                    {
                        const r = await callKimi(query, from, to);
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'glm':
                    console.log('调用智谱GLM')
                    {
                        const r = await callGlm(query, from, to);
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'ollama':
                    console.log('调用Ollama')
                    {
                        const r = await callOllama(query, from, to);
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'minimax':
                    console.log('调用MiniMax')
                    {
                        // 复用 OpenAI 兼容批量通道处理单词翻译
                        const r = (await translateBatchWithAi([query], currentPlatform, from, to))[0];
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'hunyuan':
                    console.log('调用腾讯混元')
                    {
                        const r = (await translateBatchWithAi([query], currentPlatform, from, to))[0];
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'qiniu':
                    console.log('调用七牛AI')
                    {
                        // 复用 OpenAI 兼容批量通道处理单词翻译
                        const r = (await translateBatchWithAi([query], currentPlatform, from, to))[0];
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'deepl':
                    console.log('调用DeepL')
                    {
                        const r = await callDeepL(query, from, to);
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'azure':
                    console.log('调用微软翻译')
                    {
                        const r = await callAzure(query, from, to);
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'google':
                    console.log('调用Google免费接口')
                    {
                        const r = await callGoogleFree(query, from, to, isBuiltinFreeCall);
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'mymemory':
                    console.log('调用MyMemory免费接口')
                    {
                        const r = await callMyMemory(query, from, to, isBuiltinFreeCall);
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'spark':
                    console.log('调用讯飞星火')
                    {
                        const r = (await translateBatchWithAi([query], currentPlatform, from, to))[0];
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'bilibili':
                    console.log('调用B站Index-Translate')
                    {
                        const r = await callBilibili(query, from, to, isBuiltinFreeCall);
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'siliconflow':
                    console.log('调用硅基流动Hunyuan-MT')
                    {
                        const r = await callSiliconflow(query, from, to);
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'openai':
                    console.log('调用 OpenAI')
                    {
                        const r = (await translateBatchWithAi([query], currentPlatform, from, to))[0];
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'custom':
                    console.log('调用自定义 AI 服务')
                    {
                        const r = (await translateBatchWithAi([query], currentPlatform, from, to))[0];
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'bing':
                    if (__STORE_BUILD__) {
                        // 商店构建已下架该引擎（uTools 审核要求），老用户本地仍存 bing 时给出明确提示
                        return { success: false, errorMsg: 'Bing 网页版翻译已下架，请在设置中切换其他引擎' };
                    }
                    console.log('调用微软网页免费接口')
                    {
                        const r = await callBingFree(query, from, to);
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'xftrans':
                    console.log('调用讯飞机器翻译')
                    {
                        const r = await callXftrans(query, from, to);
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'tencent':
                    console.log('调用腾讯翻译')
                    {
                        const r = await callTencent(query, from, to);
                        setCachedTranslation(query, currentPlatform, from, to, r);
                        return r;
                    }
                case 'local':
                    console.log('调用本地词典翻译, 查询词:', query)
                    const localResult = await translateWithLocalDictionaryAsync(query);
                    console.log('本地翻译结果:', localResult)
                    if (!localResult.success) {
                        console.log('本地词典未收录，直接显示原文:', query)
                        const fallback: TranslationResult = {
                            success: true,
                            explains: query,
                            phonetic: '',
                            pronunciation: ''
                        };
                        setCachedTranslation(query, currentPlatform, from, to, fallback);
                        return fallback;
                    }
                    setCachedTranslation(query, currentPlatform, from, to, localResult);
                    return localResult;

                default:
                    return {
                        success: false,
                        errorMsg: 'Unsupported translation platform'
                    };
            }
        }

        try {
            // 单引擎超时：悬挂请求不能卡死整条降级链（catch 里会被转成「翻译超时」并继续降级）；
            // LLM 引擎要生成结构化 JSON，放宽到 30s
            const isLongBilibili = currentPlatform === 'bilibili' && isBuiltinFreeCall && query.trim().length > 120;
            const engineTimeoutMs = isLongBilibili ? 45000 : LLM_TRANSLATE_PLATFORMS.has(currentPlatform) ? 30000 : 12000;
            const result = await withTranslateTimeout(doTranslate(), engineTimeoutMs, `${currentPlatform} 翻译超时`);
            lastResult = result;

            if (result.success) {
                // 请求成功后才增加使用计数，失败不占用免费次数（本地词典与使用自定义密钥的平台不计数）
                if (!options.connectionTest && currentPlatform !== 'local' && !hasCustomApiKey(currentPlatform)) {
                    const newCount = incrementUsageCounter('translation');
                    log.i(`翻译使用次数: ${newCount}/${USAGE_LIMITS.TRANSLATION_DAILY_LIMIT}`);
                }
                return result;
            }

            // 额度耗尽类错误，标记后降级
            if (!options.connectionTest && (result.errorMsg?.includes('额度已用完') || result.errorMsg?.includes('456'))) {
                markBuiltinQuotaExhausted(currentPlatform);
            }

            attemptErrors.push(`${currentPlatform}: ${(result.errorMsg || '未知错误').slice(0, 90)}`);
            if (options.connectionTest || !shouldFallback(result)) {
                // 配置测试及非可降级错误都直接返回当前引擎结果
                return result;
            }
            log.w(`平台 ${currentPlatform} 翻译失败，尝试降级`, result.errorMsg);
        } catch (error) {
            console.error(`Translation error on ${currentPlatform}:`, error);
            const rawMsg = (error as Error).message || '';
            // 把技术性错误翻译成用户可行动的中文提示
            let friendlyMsg = '翻译失败';
            if (/timeout|超时|ECONNABORTED|ETIMEDOUT/i.test(rawMsg)) {
                friendlyMsg = '翻译超时，请检查网络后重试';
            } else if (/401|403|Unauthorized|Forbidden/i.test(rawMsg)) {
                friendlyMsg = 'API 密钥无效或已过期，请到设置中检查';
            } else if (/429|Too Many Requests|限流/i.test(rawMsg)) {
                friendlyMsg = '请求过于频繁，请稍后再试';
            } else if (/Network Error|Failed to fetch|ECONNREFUSED/i.test(rawMsg)) {
                friendlyMsg = '网络连接失败，请检查网络设置';
            } else {
                friendlyMsg = `翻译失败：${rawMsg}`;
            }
            lastResult = {
                success: false,
                errorMsg: friendlyMsg
            };
            attemptErrors.push(`${currentPlatform}: ${friendlyMsg.slice(0, 90)}`);
        }
    }

    // 链式降级全部失败，返回最后结果（多引擎尝试时附带链信息）
    if (!lastResult.success && chain.length > 1 && !lastResult.errorMsg?.includes('自动降级')) {
        const details = attemptErrors.length ? attemptErrors.join('；') : lastResult.errorMsg;
        lastResult.errorMsg = `[${chain.join(' → ')} 自动降级均失败] ${details}`.slice(0, 900);
    }
    return lastResult;
}

/**
 * 处理有道翻译返回结果
 */
function handleYoudaoResponse(data: any, query: string): TranslationResult {
    if (data.errorCode === '0') {
        const explains = data.translation?.[0] || '';
        const phonetic = data.basic?.phonetic || '';
        // 优先使用有道发音（更可靠）；有道仅支持英语，其他语言返回空串回退 Edge/Web Speech
        const pronunciation = getPronunciationUrlSync(query);

        return {
            success: true,
            explains,
            phonetic,
            pronunciation
        };
    } else {
        return {
            success: false,
            errorMsg: `Youdao API error: ${data.errorCode}`
        };
    }
}

/**
 * 处理百度翻译返回结果
 */
function handleBaiduResponse(data: any, query: string): TranslationResult {
    if (data.error_code === undefined || data.error_code === '52000') {
        const explains = data.trans_result?.[0]?.dst || '';
        // 使用统一的发音获取（优先百度）
        const pronunciation = getPronunciationUrlSync(query);
        return {
            success: true,
            explains,
            pronunciation
        };
    } else {
        return {
            success: false,
            errorMsg: `Baidu API error: ${data.error_code}`
        };
    }
}

/**
 * 处理阿里翻译响应
 */
function handleAliResponse(data: any, query: string): TranslationResult {
    console.log("ali返回结果", data)
    if (data.Code === '200' && data.Data) {
        const explains = data.Data.Translated;
        // 使用统一的发音获取（优先百度，回退有道）
        const pronunciation = getPronunciationUrlSync(query);
        return {
            success: true,
            explains,
            pronunciation
        };
    } else {
        return {
            success: false,
            errorMsg: `Ali API error: ${data.Message || 'Unknown error'}`
        };
    }
}

/**
 * 处理谷歌翻译返回结果
 */
function handleGoogleResponse(data: any): TranslationResult {
    if (data.data) {
        const explains = data.data.translations?.[0]?.translatedText || '';
        return {
            success: true,
            explains
        };
    } else {
        return {
            success: false,
            errorMsg: 'Google API error'
        };
    }
}

/**
 * 调用uTools AI引擎
 */
async function callUtoolsAi(query: string, from: string = 'auto', to: string = 'zh'): Promise<TranslationResult> {
    const model = getTranslationApiKey('utoolsai').key.trim();
    if (!model) return { success: false, errorMsg: MODEL_REQUIRED_MSG };
    try {
        // 根据语言方向确定翻译指令
        const isToEnglish = to === 'en';
        const targetLang = isToEnglish ? '英文' : '中文';
        const sourceLang = aiLangNameZh(from);

        const messages = [
            {
                role: "system" as const,
                content: `你是一个专业翻译专家，请将${sourceLang}翻译成${targetLang}，翻译结果要地道自然。`
            },
            {
                role: 'user' as const,
                content: query,
            }]

        // 尝试调用AI服务，使用类型断言避免编译错误
        const utoolsApi = (window as any).utools;
        if (!utoolsApi?.ai) {
            return { success: false, errorMsg: 'uTools AI 不可用' };
        }
        const result: any = await utoolsApi.ai({model, messages});

        // 获取发音URL
        const pronunciation = getPronunciationUrlSync(query);

        if (result && typeof result === 'object' && 'content' in result) {
            return {
                success: true,
                explains: result.content as string,
                pronunciation
            };
        } else if (typeof result === 'string') {
            return {
                success: true,
                explains: result,
                pronunciation
            };
        } else {
            return {
                success: false,
                errorMsg: 'uTools AI 失败'
            };
        }
    } catch (error) {
        console.error('uTools AI error:', error);
        return {
            success: false,
            errorMsg: 'uTools AI 服务错误: ' + (error as Error).message
        };
    }
}

/**
 * 调用Ollama本地模型
 */
async function callOllama(query: string, from: string = 'auto', to: string = 'zh'): Promise<TranslationResult> {
    try {
        const {appkey: baseUrl, key: modelName} = getTranslationApiKey('ollama');

        // 默认Ollama地址
        const ollamaUrl = baseUrl || 'http://localhost:11434';
        const model = modelName.trim();
        if (!model) return { success: false, errorMsg: MODEL_REQUIRED_MSG };

        // 根据语言方向确定翻译指令
        const isToEnglish = to === 'en';
        const targetLang = isToEnglish ? '英文' : '中文';
        const sourceLang = aiLangNameZh(from);

        const response = await fetch(`${ollamaUrl}/api/generate`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: model,
                prompt: `请将以下${sourceLang}翻译成${targetLang}：${query}`,
                stream: false
            })
        });

        if (!response.ok) {
            throw new Error(`Ollama request failed: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();

        // Ollama API 返回格式处理
        let translationResult = '';
        if (data.response) {
            // 直接返回模式
            translationResult = data.response.trim();
        } else if (data.message && data.message.content) {
            // 聊天模式返回
            translationResult = data.message.content.trim();
        } else if (typeof data === 'string') {
            // 字符串直接返回
            translationResult = data.trim();
        } else {
            // 其他情况尝试获取响应
            translationResult = data.output || data.result || JSON.stringify(data);
        }

        if (!translationResult || translationResult.toLowerCase().includes('error')) {
            throw new Error('Invalid response from Ollama: ' + translationResult);
        }

        // 获取发音URL
        const pronunciation = getPronunciationUrlSync(query);

        return {
            success: true,
            explains: translationResult,
            pronunciation
        };
    } catch (error) {
        console.error('Ollama error:', error);
        return {
            success: false,
            errorMsg: 'Ollama service error: ' + (error as Error).message
        };
    }
}

/**
 * 调用DeepSeek模型
 */
async function callDeepSeek(query: string, from: string = 'auto', to: string = 'zh'): Promise<TranslationResult> {
    try {
        const {appkey: apiKey, key: modelName} = getTranslationApiKey('deepseek');

        if (!apiKey) {
            return {
                success: false,
                errorMsg: '请先配置DeepSeek模型密钥'
            };
        }

        const model = (modelName || '').trim();
        if (!model) return { success: false, errorMsg: MODEL_REQUIRED_MSG };

        // 根据语言方向确定翻译方向和提示词（与 B站/Kimi/GLM 共用单词级 prompt）
        const systemPrompt = buildWordAiSystemPrompt(from, to);

        const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: model,
                messages: [
                    {
                        role: 'system',
                        content: systemPrompt
                    },
                    {
                        role: 'user',
                        content: query
                    }
                ],
                stream: false
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({error: 'Unknown error'}));
            throw new Error(`DeepSeek request failed: ${response.status} - ${JSON.stringify(errorData)}`);
        }

        const data = await response.json();
        const content = data.choices?.[0]?.message?.content;

        if (!content) {
            throw new Error('Invalid response from DeepSeek');
        }

        // 获取发音URL
        const pronunciation = getPronunciationUrlSync(query);

        // 尝试解析JSON响应
        try {
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const parsed = JSON.parse(jsonMatch[0]);
                return {
                    success: true,
                    explains: parsed.translation || content.trim(),
                    phonetic: parsed.phonetic || '',
                    pronunciation,
                    examples: parsed.examples || [],
                    synonyms: parsed.synonyms || [],
                    antonyms: parsed.antonyms || [],
                    memoryTip: parsed.memoryTip || '',
                    memoryImage: parsed.memoryImage || ''
                };
            }
        } catch (e) {
            console.log('DeepSeek 返回非JSON格式，使用纯文本');
        }

        return {
            success: true,
            explains: content,
            pronunciation
        };
    } catch (error) {
        console.error('DeepSeek error:', error);
        return {
            success: false,
            errorMsg: 'DeepSeek service error: ' + (error as Error).message
        };
    }
}

/**
 * 调用通义千问模型
 */
async function callQwen(query: string, from: string = 'auto', to: string = 'zh'): Promise<TranslationResult> {
    try {
        const {appkey: apiKey, key: modelName} = getTranslationApiKey('qwen');

        if (!apiKey) {
            return {
                success: false,
                errorMsg: '请先配置Qwen模型密钥'
            };
        }

        const model = (modelName || '').trim();
        if (!model) return { success: false, errorMsg: MODEL_REQUIRED_MSG };

        // 根据语言方向确定翻译方向和提示词
        const isToEnglish = to === 'en';
        const isEnglishToChinese = (from === 'en' || from === 'auto') && to === 'zh';

        let systemPrompt: string;

        if (isEnglishToChinese) {
            systemPrompt = `你是一个专业的中英文翻译助手。请将用户输入的英文单词或短语翻译成中文，并以JSON格式返回以下信息：
{
  "translation": "中文翻译",
  "phonetic": "音标（如有）",
  "examples": [
    {"english": "英文例句1", "chinese": "中文翻译1"},
    {"english": "英文例句2", "chinese": "中文翻译2"}
  ],
  "synonyms": ["近义词1", "近义词2"],
  "antonyms": ["反义词1", "反义词2"],
  "memoryTip": "记忆提示：用词根词缀、发音规律、谐音联想、场景联想等方法帮助记忆这个单词",
  "memoryImage": "描述一个生动的画面，帮助通过视觉联想记住这个单词的含义"
}
注意：
1. 如果是单个单词，请提供音标、2-3个例句、近义词和反义词、记忆提示和记忆画面描述
2. 如果是短语或句子，只需提供translation和examples
3. memoryTip要求：使用中文，50字以内，优先使用词根词缀、发音规律等语言学方法，也可用谐音联想
4. memoryImage要求：用中文描述一个具体的视觉画面（如：一只大象在...），帮助用户通过画面感记住单词，80字以内
5. 必须返回有效的JSON格式，不要添加任何其他文字说明`;
        } else if (isToEnglish) {
            systemPrompt = `你是一个专业的中英文翻译助手。请将用户输入的中文翻译成英文，并以JSON格式返回以下信息：
{
  "translation": "英文翻译",
  "phonetic": "音标（如有）",
  "examples": [
    {"english": "英文例句1", "chinese": "中文翻译1"},
    {"english": "英文例句2", "chinese": "中文翻译2"}
  ],
  "synonyms": ["英文近义词1", "英文近义词2"],
  "antonyms": ["英文反义词1", "英文反义词2"],
  "memoryTip": "记忆提示：用中文解释如何记忆这个英文表达，可以是词根词缀、联想等方法",
  "memoryImage": "描述一个生动的画面，帮助通过视觉联想记住这个英文表达"
}
注意：
1. 如果是单个单词或短语，请提供音标、2-3个例句、近义词和反义词、记忆提示和记忆画面描述
2. 如果是长句子，只需提供translation和examples
3. memoryTip要求：使用中文，50字以内
4. memoryImage要求：用中文描述一个具体的视觉画面，80字以内
5. 必须返回有效的JSON格式，不要添加任何其他文字说明`;
        } else {
            // 多语言组合（如 ja/ru/es/fr → zh）
            systemPrompt = buildAiWordPrompt(from, to);
        }

        const response = await fetch('https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: model,
                messages: [
                    {
                        role: 'system',
                        content: systemPrompt
                    },
                    {
                        role: 'user',
                        content: query
                    }
                ]
            })
        });
        log.i('Qwen response:', response);
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({error: 'Unknown error'}));
            throw new Error(`Qwen request failed: ${response.status} - ${JSON.stringify(errorData)}`);
        }

        const data = await response.json();
        const content = data.choices?.[0]?.message?.content;

        if (!content) {
            throw new Error('Invalid response from Qwen');
        }

        // 获取发音URL
        const pronunciation = getPronunciationUrlSync(query);

        // 尝试解析JSON响应
        try {
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const parsed = JSON.parse(jsonMatch[0]);
                return {
                    success: true,
                    explains: parsed.translation || content.trim(),
                    phonetic: parsed.phonetic || '',
                    pronunciation,
                    examples: parsed.examples || [],
                    synonyms: parsed.synonyms || [],
                    antonyms: parsed.antonyms || [],
                    memoryTip: parsed.memoryTip || '',
                    memoryImage: parsed.memoryImage || ''
                };
            }
        } catch (e) {
            console.log('Qwen 返回非JSON格式，使用纯文本');
        }

        return {
            success: true,
            explains: content,
            pronunciation
        };
    } catch (error) {
        console.error('Qwen error:', error);
        return {
            success: false,
            errorMsg: 'Qwen service error: ' + (error as Error).message
        };
    }
}

/**
 * 调用Kimi模型
 */
async function callKimi(query: string, from: string = 'auto', to: string = 'zh'): Promise<TranslationResult> {
    try {
        const {appkey: apiKey, key: modelName} = getTranslationApiKey('kimi');

        if (!apiKey) {
            return {
                success: false,
                errorMsg: '请先配置kimi模型密钥'
            };
        }

        const model = (modelName || '').trim();
        if (!model) return { success: false, errorMsg: MODEL_REQUIRED_MSG };

        // 根据语言方向确定翻译方向和提示词
        const isToEnglish = to === 'en';
        const isEnglishToChinese = (from === 'en' || from === 'auto') && to === 'zh';

        let systemPrompt: string;

        if (isEnglishToChinese) {
            systemPrompt = `你是一个专业的中英文翻译助手。请将用户输入的英文单词或短语翻译成中文，并以JSON格式返回以下信息：
{
  "translation": "中文翻译",
  "phonetic": "音标（如有）",
  "examples": [
    {"english": "英文例句1", "chinese": "中文翻译1"},
    {"english": "英文例句2", "chinese": "中文翻译2"}
  ],
  "synonyms": ["近义词1", "近义词2"],
  "antonyms": ["反义词1", "反义词2"],
  "memoryTip": "记忆提示：用词根词缀、发音规律、谐音联想、场景联想等方法帮助记忆这个单词",
  "memoryImage": "描述一个生动的画面，帮助通过视觉联想记住这个单词的含义"
}
注意：
1. 如果是单个单词，请提供音标、2-3个例句、近义词和反义词、记忆提示和记忆画面描述
2. 如果是短语或句子，只需提供translation和examples
3. memoryTip要求：使用中文，50字以内，优先使用词根词缀、发音规律等语言学方法，也可用谐音联想
4. memoryImage要求：用中文描述一个具体的视觉画面（如：一只大象在...），帮助用户通过画面感记住单词，80字以内
5. 必须返回有效的JSON格式，不要添加任何其他文字说明`;
        } else if (isToEnglish) {
            systemPrompt = `你是一个专业的中英文翻译助手。请将用户输入的中文翻译成英文，并以JSON格式返回以下信息：
{
  "translation": "英文翻译",
  "phonetic": "音标（如有）",
  "examples": [
    {"english": "英文例句1", "chinese": "中文翻译1"},
    {"english": "英文例句2", "chinese": "中文翻译2"}
  ],
  "synonyms": ["英文近义词1", "英文近义词2"],
  "antonyms": ["英文反义词1", "英文反义词2"],
  "memoryTip": "记忆提示：用中文解释如何记忆这个英文表达，可以是词根词缀、联想等方法",
  "memoryImage": "描述一个生动的画面，帮助通过视觉联想记住这个英文表达"
}
注意：
1. 如果是单个单词或短语，请提供音标、2-3个例句、近义词和反义词、记忆提示和记忆画面描述
2. 如果是长句子，只需提供translation和examples
3. memoryTip要求：使用中文，50字以内
4. memoryImage要求：用中文描述一个具体的视觉画面，80字以内
5. 必须返回有效的JSON格式，不要添加任何其他文字说明`;
        } else {
            // 多语言组合（如 ja/ru/es/fr → zh）
            systemPrompt = buildAiWordPrompt(from, to);
        }

        // Kimi由月之暗面开发，但目前API可能需要特定接入方式
        // 这里使用Moonshot API作为示例（Kimi的提供商）
        const response = await fetch('https://api.moonshot.cn/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: model,
                messages: [
                    {
                        role: 'system',
                        content: systemPrompt
                    },
                    {
                        role: 'user',
                        content: query
                    }
                ]
            })
        });

        log.i('Kimi/Moonshot response:', response);
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({error: {message: 'Unknown error'}}));

            // 处理账户余额不足的情况
            if (response.status === 429 && errorData.error?.type === 'exceeded_current_quota_error') {
                return {
                    success: false,
                    errorMsg: 'Kimi API账户余额不足，请充值后重试或联系服务商'
                };
            }

            throw new Error(`Kimi/Moonshot request failed: ${response.status} - ${JSON.stringify(errorData)}`);
        }

        const data = await response.json();
        const content = data.choices?.[0]?.message?.content;

        if (!content) {
            throw new Error('Invalid response from Kimi');
        }

        // 获取发音URL
        const pronunciation = getPronunciationUrlSync(query);

        // 尝试解析JSON响应
        try {
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const parsed = JSON.parse(jsonMatch[0]);
                return {
                    success: true,
                    explains: parsed.translation || content.trim(),
                    phonetic: parsed.phonetic || '',
                    pronunciation,
                    examples: parsed.examples || [],
                    synonyms: parsed.synonyms || [],
                    antonyms: parsed.antonyms || [],
                    memoryTip: parsed.memoryTip || '',
                    memoryImage: parsed.memoryImage || ''
                };
            }
        } catch (e) {
            console.log('Kimi 返回非JSON格式，使用纯文本');
        }

        return {
            success: true,
            explains: content,
            pronunciation
        };
    } catch (error) {
        console.error('Kimi error:', error);
        const errorMessage = (error as Error).message;

        // 处理余额不足的特殊情况
        if (errorMessage.includes('insufficient balance')) {
            return {
                success: false,
                errorMsg: 'Kimi API账户余额不足，请充值后重试'
            };
        }

        return {
            success: false,
            errorMsg: 'Kimi service error: ' + errorMessage
        };
    }
}

/**
 * 调用智谱GLM模型
 */
async function callGlm(query: string, from: string = 'auto', to: string = 'zh'): Promise<TranslationResult> {
    try {
        const {appkey: apiKey, key: modelName} = getTranslationApiKey('glm');

        if (!apiKey) {
            return {
                success: false,
                errorMsg: '请先配置智谱GLM模型密钥'
            };
        }

        const model = (modelName || '').trim();
        if (!model) return { success: false, errorMsg: MODEL_REQUIRED_MSG };

        // 根据语言方向确定翻译方向和提示词
        const isToEnglish = to === 'en';
        const isEnglishToChinese = (from === 'en' || from === 'auto') && to === 'zh';

        let systemPrompt: string;

        if (isEnglishToChinese) {
            systemPrompt = `你是一个专业的中英文翻译助手。请将用户输入的英文单词或短语翻译成中文，并以JSON格式返回以下信息：
{
  "translation": "中文翻译",
  "phonetic": "音标（如有）",
  "examples": [
    {"english": "英文例句1", "chinese": "中文翻译1"},
    {"english": "英文例句2", "chinese": "中文翻译2"}
  ],
  "synonyms": ["近义词1", "近义词2"],
  "antonyms": ["反义词1", "反义词2"],
  "memoryTip": "记忆提示：用词根词缀、发音规律、谐音联想、场景联想等方法帮助记忆这个单词",
  "memoryImage": "描述一个生动的画面，帮助通过视觉联想记住这个单词的含义"
}
注意：
1. 如果是单个单词，请提供音标、2-3个例句、近义词和反义词、记忆提示和记忆画面描述
2. 如果是短语或句子，只需提供translation和examples
3. memoryTip要求：使用中文，50字以内，优先使用词根词缀、发音规律等语言学方法，也可用谐音联想
4. memoryImage要求：用中文描述一个具体的视觉画面（如：一只大象在...），帮助用户通过画面感记住单词，80字以内
5. 必须返回有效的JSON格式，不要添加任何其他文字说明`;
        } else if (isToEnglish) {
            systemPrompt = `你是一个专业的中英文翻译助手。请将用户输入的中文翻译成英文，并以JSON格式返回以下信息：
{
  "translation": "英文翻译",
  "phonetic": "音标（如有）",
  "examples": [
    {"english": "英文例句1", "chinese": "中文翻译1"},
    {"english": "英文例句2", "chinese": "中文翻译2"}
  ],
  "synonyms": ["英文近义词1", "英文近义词2"],
  "antonyms": ["英文反义词1", "英文反义词2"],
  "memoryTip": "记忆提示：用中文解释如何记忆这个英文表达，可以是词根词缀、联想等方法",
  "memoryImage": "描述一个生动的画面，帮助通过视觉联想记住这个英文表达"
}
注意：
1. 如果是单个单词或短语，请提供音标、2-3个例句、近义词和反义词、记忆提示和记忆画面描述
2. 如果是长句子，只需提供translation和examples
3. memoryTip要求：使用中文，50字以内
4. memoryImage要求：用中文描述一个具体的视觉画面，80字以内
5. 必须返回有效的JSON格式，不要添加任何其他文字说明`;
        } else {
            // 多语言组合（如 ja/ru/es/fr → zh）
            systemPrompt = buildAiWordPrompt(from, to);
        }

        const response = await fetch('https://open.bigmodel.cn/api/paas/v4/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: model,
                messages: [
                    {
                        role: 'system',
                        content: systemPrompt
                    },
                    {
                        role: 'user',
                        content: query
                    }
                ]
            })
        });

        log.i('GLM response:', response);
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({error: {message: 'Unknown error'}}));
            throw new Error(`GLM request failed: ${response.status} - ${JSON.stringify(errorData)}`);
        }

        const data = await response.json();
        const content = data.choices?.[0]?.message?.content;

        if (!content) {
            throw new Error('Invalid response from GLM');
        }

        // 获取发音URL
        const pronunciation = getPronunciationUrlSync(query);

        // 尝试解析JSON响应
        try {
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const parsed = JSON.parse(jsonMatch[0]);
                return {
                    success: true,
                    explains: parsed.translation || content.trim(),
                    phonetic: parsed.phonetic || '',
                    pronunciation,
                    examples: parsed.examples || [],
                    synonyms: parsed.synonyms || [],
                    antonyms: parsed.antonyms || [],
                    memoryTip: parsed.memoryTip || '',
                    memoryImage: parsed.memoryImage || ''
                };
            }
        } catch (e) {
            console.log('GLM 返回非JSON格式，使用纯文本');
        }

        return {
            success: true,
            explains: content.trim(),
            pronunciation
        };
    } catch (error) {
        console.error('GLM error:', error);
        return {
            success: false,
            errorMsg: 'GLM service error: ' + (error as Error).message
        };
    }
}

/**
 * 调用翻译接口
 */
/**
 * 处理腾讯翻译响应
 */
function handleTencentResponse(data: any, query: string): TranslationResult {
    if (data.Response && data.Response.TargetText) {
        const explains = data.Response.TargetText;
        // 使用统一的发音获取（优先百度，回退有道）
        const pronunciation = getPronunciationUrlSync(query);
        return {
            success: true,
            explains,
            pronunciation
        };
    } else {
        return {
            success: false,
            errorMsg: `Tencent API error: ${data.Response?.Error?.Message || 'Unknown error'}`
        };
    }
}

export async function translation(payload: YdParams): Promise<AxiosResponse> {
    return await http.get('/', {...payload})
}


/**
 * 调用腾讯翻译API
 */
async function callTencent(query: string, from: string = 'auto', to: string = 'zh'): Promise<TranslationResult> {
    try {
        const {appkey: secretId, key: secretKey} = getTranslationApiKey('tencent');

        if (!secretId || !secretKey) {
            return {
                success: false,
                errorMsg: '腾讯翻译API密钥未配置，请在设置中填写SecretId和SecretKey'
            };
        }

        const service = 'tmt';
        const host = 'tmt.tencentcloudapi.com';
        const region = 'ap-beijing';
        const action = 'TextTranslate';
        const version = '2018-03-21';
        const timestamp = Math.floor(Date.now() / 1000);

        // 获取UTC日期 (YYYY-MM-DD)
        const date = new Date(timestamp * 1000).toISOString().slice(0, 10);

        // 请求参数
        const payload = JSON.stringify({
            SourceText: query,
            Source: from === 'auto' ? 'auto' : from,
            Target: to,
            ProjectId: 0
        });

        // ========== 步骤 1: 拼接规范请求串 (CanonicalRequest) ==========
        const httpRequestMethod = 'POST';
        const canonicalUri = '/';
        const canonicalQueryString = '';
        const canonicalHeaders = `content-type:application/json; charset=utf-8\nhost:${host}\nx-tc-action:${action.toLowerCase()}\n`;
        const signedHeaders = 'content-type;host;x-tc-action';
        const hashedRequestPayload = await sha256(payload);

        const canonicalRequest = [
            httpRequestMethod,
            canonicalUri,
            canonicalQueryString,
            canonicalHeaders,
            signedHeaders,
            hashedRequestPayload
        ].join('\n');

        // ========== 步骤 2: 拼接待签名字符串 (StringToSign) ==========
        const algorithm = 'TC3-HMAC-SHA256';
        const credentialScope = `${date}/${service}/tc3_request`;
        const hashedCanonicalRequest = await sha256(canonicalRequest);

        const stringToSign = [
            algorithm,
            timestamp.toString(),
            credentialScope,
            hashedCanonicalRequest
        ].join('\n');

        // ========== 步骤 3: 计算签名 ==========
        // 派生签名密钥
        const secretDate = await hmacSha256(`TC3${secretKey}`, date);
        const secretService = await hmacSha256(secretDate, service);
        const secretSigning = await hmacSha256(secretService, 'tc3_request');
        const signature = await hmacSha256Hex(secretSigning, stringToSign);

        // ========== 步骤 4: 拼接 Authorization ==========
        const authorization = `${algorithm} Credential=${secretId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

        // 发送请求
        const headers = {
            'Content-Type': 'application/json; charset=utf-8',
            'Host': host,
            'X-TC-Action': action,
            'X-TC-Version': version,
            'X-TC-Region': region,
            'X-TC-Timestamp': timestamp.toString(),
            'Authorization': authorization
        };

        const response = await fetch(`https://${host}`, {
            method: 'POST',
            headers: headers,
            body: payload
        });

        const data = await response.json();
        return handleTencentResponse(data, query);
    } catch (error) {
        console.error('Tencent translation error:', error);
        return {
            success: false,
            errorMsg: '腾讯翻译API错误: ' + (error as Error).message
        };
    }
}

// SHA256 哈希函数 (返回小写十六进制字符串)
async function sha256(message: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// HMAC-SHA256 函数 (返回二进制)
async function hmacSha256(key: string | ArrayBuffer, message: string): Promise<ArrayBuffer> {
    const encoder = new TextEncoder();
    const keyData = typeof key === 'string' ? encoder.encode(key) : key;
    const messageData = encoder.encode(message);

    const cryptoKey = await crypto.subtle.importKey(
        'raw',
        keyData,
        {name: 'HMAC', hash: 'SHA-256'},
        false,
        ['sign']
    );

    return await crypto.subtle.sign('HMAC', cryptoKey, messageData);
}

// HMAC-SHA256 函数 (返回小写十六进制字符串)
async function hmacSha256Hex(key: ArrayBuffer, message: string): Promise<string> {
    const result = await hmacSha256(key, message);
    const hashArray = Array.from(new Uint8Array(result));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}


export default {
    translateWithPlatform,
    translation,
};
