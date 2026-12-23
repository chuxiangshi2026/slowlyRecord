import {useWordsStore} from '@/stores/words.ts';
import {USAGE_LIMITS} from '@/constants';
import {AppInfo} from "@/config.ts";

/**
 * 获取今日日期字符串（格式：YYYY-MM-DD）
 */
function getTodayDateString(): string {
    return new Date().toISOString().split('T')[0];
}

/**
 * 检查是否超出每日使用限制
 * @param feature 功能名称（如 'ocr', 'translation', 'batch_translation'）
 * @returns 是否超出限制
 */
export function isOverDailyLimit(feature: string): boolean {
    const storeKey = `usage_${feature}_counter`;
    const storedData = localStorage.getItem(storeKey);

    if (!storedData) {
        return false; // 没有记录，说明还没开始使用
    }

    try {
        const data = JSON.parse(storedData);
        const lastUsedDate = data.date;
        const count = data.count || 0;

        // 检查是否是今天
        const today = getTodayDateString();

        if (lastUsedDate !== today) {
            // 不是今天，重置计数
            return false;
        }

        // 是今天，检查是否超过限制
        // 根据功能类型确定限制值
        let limit: number;
        if (feature === 'ocr') {
            limit = USAGE_LIMITS.OCR_DAILY_LIMIT;
        } else if (feature === 'tencent_ocr') {
            limit = USAGE_LIMITS.TENCENT_OCR_DAILY_LIMIT;
        } else {
            limit = USAGE_LIMITS.TRANSLATION_DAILY_LIMIT;
        }
        return count >= limit;
    } catch (error) {
        console.error('解析使用计数数据失败:', error);
        return false; // 解析失败，允许使用
    }
}

/**
 * 增加使用计数
 * @param feature 功能名称（如 'ocr', 'translation', 'batch_translation'）
 * @returns 当前计数值
 */
export function incrementUsageCounter(feature: string): number {
    const storeKey = `usage_${feature}_counter`;
    const today = getTodayDateString();

    const storedData = localStorage.getItem(storeKey);
    let count = 0;

    if (storedData) {
        try {
            const data = JSON.parse(storedData);
            if (data.date === today) {
                count = data.count || 0;
            }
        } catch (error) {
            console.error('解析使用计数数据失败:', error);
        }
    }

    // 增加计数
    count++;

    // 保存新的计数值和日期
    localStorage.setItem(storeKey, JSON.stringify({
        date: today,
        count: count
    }));

    return count;
}

/**
 * 获取当前使用计数
 * @param feature 功能名称（如 'ocr', 'translation', 'batch_translation'）
 * @returns 当前计数值
 */
export function getCurrentUsageCount(feature: string): number {
    const storeKey = `usage_${feature}_counter`;
    const storedData = localStorage.getItem(storeKey);

    if (!storedData) {
        return 0;
    }

    try {
        const data = JSON.parse(storedData);
        const lastUsedDate = data.date;
        const count = data.count || 0;

        // 检查是否是今天
        const today = getTodayDateString();

        if (lastUsedDate !== today) {
            // 不是今天，计数应为0（因为计数已重置）
            return 0;
        }

        return count;
    } catch (error) {
        console.error('解析使用计数数据失败:', error);
        return 0;
    }
}

/**
 * 检查用户是否设置了自定义API密钥
 * @param platform 平台名称
 * @returns 用户是否设置了自定义密钥
 */
import type {TranslationPlatform} from '@/types/words';

// 对话类 LLM 平台只需 appkey 即视为使用自有额度（模型在用途卡片单独必选）；
// 传统翻译引擎（youdao/baidu/ali 等）仍按 appkey + key 双字段判定。
const APPKEY_ONLY_PLATFORMS = new Set<string>([
  'openai', 'custom', 'deepseek', 'qwen', 'kimi', 'glm',
  'minimax', 'hunyuan', 'qiniu', 'spark',
]);

function isAppKeyOnlyPlatform(platform: string): boolean {
  return APPKEY_ONLY_PLATFORMS.has(platform);
}

export function hasCustomApiKey(platform: TranslationPlatform): boolean {
    // 本地平台、免费接口及仅支持用户自配 Key 的平台不占用内置共享额度；
    // uTools AI 消耗的是用户自己的 uTools AI 能量（uTools 官方自行计费/限量），插件不做额外限制；
    // Ollama 是用户自建本地服务，同样不产生插件侧额度消耗
    if (platform === 'local' || platform === 'google' || platform === 'bing' || platform === 'bilibili' || platform === 'siliconflow' || platform === 'utoolsai' || platform === 'ollama') {
        return true;
    }

    const wordsStore = useWordsStore();
    const userKeys = wordsStore.getApiKey(platform);

    // 测试桩或未初始化 store 时按无自定义密钥处理
    if (!userKeys) {
        return false;
    }

    if (isAppKeyOnlyPlatform(platform)) {
        return !!userKeys.appkey?.trim();
    }

    // 检查用户是否设置了密钥（非空且非默认值）
    if (!userKeys.appkey || !userKeys.key) {
        return false;
    }

    // 从配置文件中获取默认值进行比较
    if (platform === 'youdao' || platform === 'baidu' || platform === 'ali') {
      const defaultConfig = AppInfo[platform];
      if (defaultConfig) {
        return !(userKeys.appkey === defaultConfig.appkey && userKeys.key === defaultConfig.key);
      }
    }

    return true;
}

/**
 * OCR 截图/图片识别是否占用每日免费计次。
 * 本地识别与免配置公共接口（B站 Index 视觉）不计次；其余平台在「翻译」或「OCR」
 * 任一密钥槽配置了该平台密钥后即视为自有额度，不再计次（只填 OCR 密钥也应解除限制）。
 * 对话类 LLM 平台与翻译侧一致只要求 appkey；传统 OCR 引擎仍要求 appkey + key。
 */
export function isFreeOcrPlatform(platform: string): boolean {
    if (hasCustomApiKey(platform as TranslationPlatform)) return false;
    const wordsStore = useWordsStore();
    const ocrKeys = wordsStore.getOcrApiKey?.(platform as never);
    if (!ocrKeys) return true;
    if (isAppKeyOnlyPlatform(platform)) return !ocrKeys.appkey?.trim();
    return !ocrKeys.appkey?.trim() || !ocrKeys.key?.trim();
}

