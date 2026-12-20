import type {OcrPlatform, TranslationPlatform} from "@/types/words";
import {useWordsStore} from "@/stores/words.ts";
import {AppInfo, OcrKeyInfo} from "@/config.ts";
import {
    getDefaultPlatformModel,
    hasBuiltinAppkey,
    isModelEditablePlatform,
    isSharedCredentialPlatform,
    shouldApplyModelOverride,
} from "@/utils/model-credentials";

/**
 * 获取当前使用的API密钥 - 优先使用用户设置的，否则使用默认配置
 */
export function getTranslationApiKey(provider: TranslationPlatform) {
    // 本地翻译不需要API密钥，提前短路避免无谓的 store 访问
    if (provider === 'local') {
        return { appkey: '', key: '' };
    }

    const wordsStore = useWordsStore();
    const userKeys = wordsStore.getApiKey(provider);
    const selectedProvider = wordsStore.currentTranslationPlatform || '';
    const modelOverride = wordsStore.translationModel || '';
    const builtinAppkey = hasBuiltinAppkey(provider);
    const defaultAppkey = AppInfo[provider]?.appkey ?? '';
    const defaultKey = AppInfo[provider]?.key ?? '';

    const trimmedAppKey = userKeys?.appkey?.trim() || '';
    const trimmedLegacyKey = userKeys?.key?.trim() || '';
    const usingBuiltinKey = !trimmedAppKey;
    const baseAppkey = usingBuiltinKey ? defaultAppkey : trimmedAppKey;

    if (!isModelEditablePlatform(provider, 'translation')) {
        // 传统引擎第二个字段是 SecretKey，保持原有用户/默认回退逻辑
        const baseKey = usingBuiltinKey ? defaultKey : (trimmedLegacyKey || defaultKey);
        return { appkey: baseAppkey, key: baseKey };
    }

    // 免费公开引擎固定使用内部免费模型
    if (provider === 'bilibili') {
        return { appkey: baseAppkey, key: defaultKey };
    }

    const applyOverride = shouldApplyModelOverride({
        provider,
        selectedProvider,
        purpose: 'translation',
        override: modelOverride,
        ownAppkey: !usingBuiltinKey,
        hasBuiltinAppkey: builtinAppkey,
    });
    if (applyOverride) {
        return { appkey: baseAppkey, key: modelOverride.trim() };
    }
    // 未自配 appkey 时仅内置共享 Key/免费模型可用；自配 appkey 后必须显式选择模型，
    // 不再回退旧密钥槽中的模型名或代码默认模型。
    return { appkey: baseAppkey, key: usingBuiltinKey ? defaultKey : '' };
}


export function getOcrApiKey(provider: OcrPlatform) {
    const wordsStore = useWordsStore();
    const legacyKeys = wordsStore.getOcrApiKey(provider);

    const ocrDefault = OcrKeyInfo[provider];
    const translationDefault = (AppInfo as Record<string, { appkey?: string; key?: string } | undefined>)[provider];
    const modelEditable = isModelEditablePlatform(provider, 'ocr');
    const selectedOcrProvider = wordsStore.currentOcrPlatform || '';
    const ocrModelOverride = wordsStore.ocrModel || '';
    const sharedPlatform = isSharedCredentialPlatform(provider);
    const defaultAppkey = sharedPlatform
        ? (ocrDefault?.appkey?.trim() || translationDefault?.appkey?.trim() || '')
        : (ocrDefault?.appkey?.trim() || '');
    const defaultKey = modelEditable
        ? (getDefaultPlatformModel(provider, 'ocr') || ocrDefault?.key?.trim() || '')
        : (ocrDefault?.key?.trim() || '');

    let appkey = '';
    let ownAppkey = false;
    let sharedSecretKey = '';
    let legacySecretKey = '';

    if (sharedPlatform) {
        const shared = wordsStore.getApiKey(provider as TranslationPlatform);
        const sharedAppkey = shared?.appkey?.trim() || '';
        const sharedKey = shared?.key?.trim() || '';

        if (sharedAppkey) {
            // 共享 appkey 明确存在时优先共用；模型绝不读取翻译槽的 key 字段
            appkey = sharedAppkey;
            ownAppkey = true;
            sharedSecretKey = sharedKey;
        } else {
            // 共用槽只有 key 没有 appkey 时不能遮蔽旧 OCR/内置 appkey，
            // 同时保留旧 OCR 槽的 appkey 兼容读取，不把翻译模型当作 OCR 模型
            const legacyAppkey = legacyKeys?.appkey?.trim() || '';
            const legacyKey = legacyKeys?.key?.trim() || '';
            appkey = legacyAppkey || defaultAppkey;
            ownAppkey = Boolean(legacyAppkey);
            legacySecretKey = legacyKey;
        }
    } else {
        // 非共用 provider（如腾讯 OCR）保持原有 OCR 密钥槽逻辑
        const legacyAppkey = legacyKeys?.appkey?.trim() || '';
        const legacyKey = legacyKeys?.key?.trim() || '';
        appkey = legacyAppkey || defaultAppkey;
        ownAppkey = Boolean(legacyAppkey);
        legacySecretKey = legacyKey;
    }

    if (!modelEditable) {
        // 传统 OCR 第二个字段是 SecretKey，保持原有回退规则
        const baseKey = sharedPlatform && ownAppkey && sharedSecretKey
            ? (sharedSecretKey || defaultKey)
            : (legacySecretKey || defaultKey);
        return { appkey, key: baseKey };
    }

    // 免费公开视觉引擎固定使用内部免费模型
    if (provider === 'bilibili') {
        return { appkey, key: defaultKey };
    }

    const applyOverride = shouldApplyModelOverride({
        provider,
        selectedProvider: selectedOcrProvider,
        purpose: 'ocr',
        override: ocrModelOverride,
        ownAppkey,
        hasBuiltinAppkey: hasBuiltinAppkey(provider),
    });
    if (applyOverride) {
        return { appkey, key: ocrModelOverride.trim() };
    }
    // 内置共享 appkey/免费默认模型在未自配时可继续开箱即用；自配 OCR appkey 后必须显式选模型
    return { appkey, key: ownAppkey ? '' : defaultKey };
}
