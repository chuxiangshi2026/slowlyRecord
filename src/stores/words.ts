import {computed, nextTick, type Ref, ref, watch} from "vue";
import type {CustomAiProtocol, MemoryFirmnessType, OcrPlatform, TranslationPlatform, TranslationResult, Word} from "@/types/words";
import {defineStore} from "pinia";
// import {parse, stringify} from 'zipson'
// import { serializer } from '@/utils/jsonSerializeUtil';
import {log} from "@/utils/logger.ts"
import {cleanDbWord} from "@/utils/db-util.ts";
import {cleanupLegacyPerWordDocs} from "@/utils/db-util-cleanup";
import {
  getAllWordBanks,
  getCurrentWordBankId,
  setCurrentWordBankId,
  getWordBank,
  saveWordBank,
  updateWordInBankChunk,
  type WordBank
} from "@/utils/wordbank-manager.ts";
import {DB_KEY_USER_SET, DEFAULT_INTERVALS, FREE_TRANSLATE_NOTICE_KEY} from "@/constants";
import {syncElectronTitleBar} from "@/utils/electron-titlebar";
import {getActiveLanguage, setActiveLanguage} from "@/utils/language";
import {isSharedCredentialPlatform} from "@/utils/model-credentials";

// import {downloadAndStoreAudio} from "@/utils/audio-util.ts";
// 导入翻译服务 abandon
import {translateWithPlatform as externalTranslateWithPlatform, translateBatchWithPlatform as externalTranslateBatchWithPlatform} from "@/utils/translation-api";
import {addAndUpdateSetDb, getSetDb, upsertSetDbFields} from "@/utils/user-set-db-util.ts";
import {normalizeFocusBgPayload} from "@/utils/focus-bg-store";
import {getAppBgImage} from "@/utils/app-bg-db.ts";
import type {UserSetType, FocusModeSettings} from "@/types/user-set";
import {isUtools} from "@/adapters/platform";
import {normalizeItemText, getItemKey} from "@/utils/text-utils";
import {useSigninStore} from "@/stores/signin";
import {recordTombstone} from "@/utils/sync-tombstone";
import {clampLevel, isDue, isWordMastered} from "@/utils/srs";
import {
  getShortcutAction,
  mergeShortcutBindings,
  sanitizeShortcutOverrides,
  validateShortcutBinding,
  writeEffectiveShortcutBindings,
  type ShortcutScope,
} from "@/utils/shortcuts.ts";
import {
  formatGlobalShortcutFailureMessage,
  getGlobalShortcutAction,
  mergeGlobalShortcutBindings,
  sanitizeGlobalShortcutOverrides,
  validateGlobalShortcutBinding,
  type GlobalShortcutFailure,
} from "@/utils/global-shortcuts.ts";

type UserSetWithShortcuts = UserSetType & {
    shortcutBindings?: Record<string, string>;
    globalShortcutBindings?: Record<string, string>;
};

// 默认专注模式设置
const defaultFocusMode: FocusModeSettings = {
    alwaysOnTop: true,
    opacity: 1.0, // 默认不透明
    edgeStickEnabled: true,
    fontColor: '',
    fontSize: 20,
    explainFontSize: 11,
    backgroundImage: '',
    backgroundImageOpacity: 0.35,
    backgroundImageBlur: 0,
    whiteNoise: false,
    whiteNoiseVolume: 0.3,
};

export const useWordsStore =
    defineStore('words',
        () => {
            const words = ref<Word[]>([])

            // 当前词库ID
            const currentWordBankId = ref<string>('')
            // 当前词库信息
            const currentWordBank = ref<WordBank | null>(null)
            // 当前词库语言（缺省 'en'），供组件响应式使用
            const currentLanguage = computed(() => currentWordBank.value?.language || 'en')

            // 初始化词库信息
            async function initWordBankInfo() {
                try {
                    const resolvedId = await getCurrentWordBankId()
                    currentWordBankId.value = resolvedId
                    currentWordBank.value = await getWordBank(resolvedId)
                    // 持久化的 currentWordBankId 可能指向已不存在的词库（换端/清库/同步残留）；
                    // getCurrentWordBankId 已回退到默认库，这里把纠正结果写回 localStorage，避免下次再踩
                    if (resolvedId) setCurrentWordBankId(resolvedId)
                } catch (e) {
                    console.error('初始化词库信息失败,回退默认词库:', e)
                    currentWordBankId.value = 'default'
                    currentWordBank.value = null
                }
                setActiveLanguage(currentWordBank.value?.language)
            }

            const lastAddedWordText = ref('')    //记录最新添加的单词
            const pendingLocateWordText = ref('')    //一次性当前词定位请求（按词文本匹配，Word.vue 消费后清空）

            // 新用户默认使用免 Key 的大模型引擎；已有持久化设置仍按原值恢复
            const defaultTranslationPlatform: TranslationPlatform = 'bilibili'
            const defaultOcrPlatform: OcrPlatform = 'bilibili'
            const currentTranslationPlatform = ref<TranslationPlatform>(defaultTranslationPlatform);
            const currentOcrPlatform = ref<OcrPlatform>(defaultOcrPlatform);
            // 模型中心：AI 助手独立选择 provider（空串=未选择、不调用模型）与用途级模型覆盖
            const aiAssistantProvider = ref<TranslationPlatform | ''>('');
            const aiAssistantModel = ref('');
            const translationModel = ref('');
            const ocrModel = ref('');
            const memoryFirmness = ref<MemoryFirmnessType>('正常');
            // 用户翻译api密钥（工厂函数：初始化与持久化恢复后的补齐共用同一份平台清单）
            const createUserApiKeys = (): Record<TranslationPlatform, { appkey: string, key: string, baseUrl?: string, protocol?: CustomAiProtocol }> => ({
                glm: {appkey: '', key: ''},
                tencent: {appkey: '', key: ''},
                ali: {appkey: '', key: ''},
                youdao: {appkey: '', key: ''},
                baidu: {appkey: '', key: ''},
                utoolsai: {appkey: '', key: ''},
                ollama: {appkey: '', key: ''},
                openai: {appkey: '', key: '', baseUrl: ''},
                deepseek: {appkey: '', key: ''},
                qwen: {appkey: '', key: ''},
                kimi: {appkey: '', key: ''},
                minimax: {appkey: '', key: ''},
                hunyuan: {appkey: '', key: ''},
                deepl: {appkey: '', key: ''},
                azure: {appkey: '', key: ''},
                qiniu: {appkey: '', key: ''},
                google: {appkey: '', key: ''},
                spark: {appkey: '', key: ''},
                bing: {appkey: '', key: ''},
                xftrans: {appkey: '', key: ''},
                bilibili: {appkey: '', key: ''},
                mymemory: {appkey: '', key: ''},
                siliconflow: {appkey: '', key: ''},
                local: {appkey: '', key: ''},
                custom: {appkey: '', key: '', baseUrl: ''},
            })
            const userApiKeys: Ref<Record<TranslationPlatform, { appkey: string, key: string, baseUrl?: string, protocol?: CustomAiProtocol }>> = ref(createUserApiKeys());
            // 内置免费翻译额度开关：默认关闭，由用户在设置里显式开启（内置额度消耗作者的共享密钥，
            // 涉及第三方服务条款与生成式 AI 合规，不应默认替用户发起请求）；首次开启时会弹窗告知数据流向
            const builtinFreeTranslate = ref(false);
            const createUserOcrApiKeys = (): Record<OcrPlatform, { appkey: string, key: string }> => ({
                tencent: {appkey: '', key: ''},
                ali: {appkey: '', key: ''},
                youdao: {appkey: '', key: ''},
                baidu: {appkey: '', key: ''},
                deepseek: {appkey: '', key: ''},
                glm: {appkey: '', key: ''},
                utoolsai: {appkey: '', key: ''},
                bilibili: {appkey: '', key: ''},
                siliconflow: {appkey: '', key: ''},
                local: {appkey: '', key: ''},
            })
            const userOcrApiKeys: Ref<Record<OcrPlatform, { appkey: string, key: string }>> = ref(createUserOcrApiKeys());
            // 旧版本持久化的 userApiKeys/userOcrApiKeys 缺少后新增平台键时，恢复会整体覆盖默认值，
            // 使该平台条目缺失，后续读取/赋值命中 undefined（升级后设置页崩溃）；恢复后统一补齐
            function normalizeUserApiKeys() {
                const defaults = createUserApiKeys();
                (Object.keys(defaults) as TranslationPlatform[]).forEach((p) => {
                    userApiKeys.value[p] ??= { ...defaults[p] };
                });
                const ocrDefaults = createUserOcrApiKeys();
                (Object.keys(ocrDefaults) as OcrPlatform[]).forEach((p) => {
                    userOcrApiKeys.value[p] ??= { ...ocrDefaults[p] };
                });
            }
            // 持久化恢复后统一兜底：补齐缺失的平台密钥键，并为 focusMode 补齐后新增字段
            function restoreDefaultsAfterHydrate() {
                normalizeUserApiKeys();
                focusMode.value = {...defaultFocusMode, ...focusMode.value};
                // 旧版本持久化的背景图 dataURL 迁到本地缓存，store 里只留引用标记
                focusMode.value = normalizeFocusBgPayload(focusMode.value);
                // 旧的 review/signin 两套提醒意向先收敛成 daily，再合并默认值补齐缺失字段
                const rawReminder = scheduleReminder.value as any;
                if (typeof rawReminder?.daily !== 'boolean') {
                    const legacyDaily = !!rawReminder?.review || !!rawReminder?.signin;
                    scheduleReminder.value = {
                        ...rawReminder,
                        daily: legacyDaily,
                        dailyTimes: rawReminder?.reviewTimes?.length
                            ? rawReminder.reviewTimes
                            : rawReminder?.signinTimes?.length
                                ? rawReminder.signinTimes
                                : rawReminder?.signinTime
                                    ? [rawReminder.signinTime]
                                    : undefined,
                        // 老用户只要发起过任一请求就视为已授权，升级后不再弹框
                        dailyRequested: !!(rawReminder?.reviewRequested || rawReminder?.signinRequested),
                    } as any;
                }
                scheduleReminder.value = {...defaultScheduleReminder(), ...scheduleReminder.value};
                // 同理补齐 appBg（旧数据无此字段）
                appBg.value = {...defaultAppBg(), ...appBg.value};
                // 启动时按水合后的覆盖表重写一次 sr-shortcuts（uTools 下同步从 user-set 补齐）
                syncShortcutBindingsFromUserSet();
                // Electron 全局快捷键覆盖表同样以 user-set 为准回填；注册由 App.vue 挂载后统一推送
                syncGlobalShortcutsFromUserSet();
                // 内置免费翻译额度开关以 user-set 为准回填（uTools 清空 localStorage 后恢复用户显式开启）
                syncBuiltinFreeTranslateFromUserSet();
            }
            // 添加单词后自动退出插件
            const pluginStatus = ref(false);
            // 默认关闭快捷键
            const shortcutEnabled = ref(false);
            // 页内快捷键用户覆盖表：key 为动作 id（如 list.remember），'' 表示禁用该项，未列出的动作使用默认键位
            const shortcutBindings = ref<Record<string, string>>({});
            // 合并默认键位后的生效表，整体写入 localStorage['sr-shortcuts'] 供专注窗读取
            const effectiveShortcutBindings = computed(() => mergeShortcutBindings(shortcutBindings.value));
            // Electron 应用级全局快捷键覆盖表：key 为动作 id（toggle-window 等），'' 表示停用该项；
            // uTools/Web 无全局热键能力，字段仍随同步/备份走，换到 Electron 端才生效
            const globalShortcutBindings = ref<Record<string, string>>({});
            const effectiveGlobalShortcutBindings = computed(() => mergeGlobalShortcutBindings(globalShortcutBindings.value));
            // 主窗口透明度 (0.3 - 1.0)，仅 Electron 有效
            const mainWindowOpacity = ref(1.0);
            // 选中单词时自动发音
            const autoSpeak = ref(false);
            // 护眼模式（浅绿背景基底），默认开启
            const eyeCare = ref(true);
            // 新词加入目标词库：current=当前词库（缺省），default=默认词库
            const addWordTarget = ref<'current' | 'default'>('current');
            // 主界面背景：preset='' 无 / 'custom' 自定义图 / 预设标识；scrim=遮罩浓度；acrylic=毛玻璃总开关；
            // acrylicBlur=背景图片层模糊半径 px（整体磨砂）；cardBlur=卡片/列表叠加模糊半径 px（比背景更糊一层）；
            // headerEffect/footerEffect=透明与亚克力是否作用于页头/底栏（默认开，关闭后对应区域回落实底色）；
            // brightness=整体明亮度（0.5-1.5，默认 1），独立于背景图生效。
            // 图片本体存 app-bg-image 独立文档（app-bg-db.ts），不进 user-set、不参与同步
            // scrim 默认 0.6：亮/暗两个主题下背景都能明显透出（0.85 在暗色主题下近似全黑）
            const defaultAppBg = () => ({ preset: '', scrim: 0.6, acrylic: true, acrylicBlur: 18, cardBlur: 12, headerEffect: true, footerEffect: true, brightness: 1, cardAlpha: 0.6, headerAlpha: 0.75, footerAlpha: 0.6 });
            const appBg = ref<{ preset: string; scrim: number; acrylic: boolean; acrylicBlur: number; cardBlur: number; headerEffect: boolean; footerEffect: boolean; brightness: number; cardAlpha: number; headerAlpha: number; footerAlpha: number }>(defaultAppBg());
            // 定时任务（uTools 8.0+；低版本/其他平台不生效，仅作意向持久化）
            // daily 默认开（首次进入弹一次系统授权）；sync 依赖 WebDAV 配置，默认关
            type ScheduleReminderState = { daily: boolean; dailyTimes?: string[]; dailyRequested?: boolean; sync?: boolean; syncRequested?: boolean; review?: boolean; signin?: boolean; reviewTimes?: string[]; signinTimes?: string[]; signinTime?: string; reviewRequested?: boolean; signinRequested?: boolean };
            const defaultScheduleReminder = (): ScheduleReminderState => ({ daily: true, dailyTimes: ['09:00', '21:00'], sync: false });
            const scheduleReminder = ref<ScheduleReminderState>(defaultScheduleReminder());
            // 专注模式设置
            const focusMode = ref<FocusModeSettings>({...defaultFocusMode});

            // 当前操作释义的单词
            const hiddenExplain = ref('');
            // const hiddenExplain = ref('');

            // 最后访问的页面路径（用于插件重新打开时恢复状态）
            const lastVisitedPage = ref<string>('');

            // 总单词数
            const count = computed(() => {
                return words.value.length;
            });

            /**
             * 计算属性,
             * 待复习的单词数  (显示的数)
             */
            const forgetCount = computed(() => {
                return words.value.filter((word: Word) => word.isReview && !isWordMastered(word)).length
            })

            /**
             *计算属性,统计已复习的单词数 (不需要复习的 - 已记住数)
             */
            const reviewCount = computed(() => {
                return words.value.filter((word: Word) => !word.isReview && !isWordMastered(word)).length
            })
            /**
             * 永久记住的单词数
             */
            const rememberCount = computed(() => {
                return words.value.filter(isWordMastered).length
            })

            /** 列表模式：0 待复习 1 已复习 2 已记完 3 全部（单词页与统一头部共享） */
            const listMode = ref(0);

            // actions 用普通函数
            function setLastAddedWordText(text: string) {
                console.log('更新定位单词', text)
                lastAddedWordText.value = text
            }

            // 设置添加单词后插件状态
            function setClosePlugin(status: boolean) {
                console.log('更新插件状态', status)
                pluginStatus.value = status

                let userSet = getSetDb()
                if (userSet) {
                    userSet.pluginStatus = status
                } else {
                    userSet = initUserSet();
                    userSet.pluginStatus = status;
                }
                addAndUpdateSetDb(userSet);
            }


            /**
             * 设置当前翻译平台
             */
            function setTranslationPlatform(platform: TranslationPlatform) {
                const changed = currentTranslationPlatform.value !== platform;
                currentTranslationPlatform.value = platform;
                if (changed) translationModel.value = '';

                let userSet = getSetDb()
                if (userSet) {
                    userSet.translationPlatform = platform
                    userSet.translationModel = translationModel.value;
                } else {
                    userSet = initUserSet();
                    userSet.translationPlatform = platform;
                    userSet.translationModel = translationModel.value;
                }
                addAndUpdateSetDb(userSet);
            }

            /** 翻译用途模型覆盖（仅 LLM 生效，传统引擎 SecretKey 不受影响） */
            function setTranslationModel(model: string) {
                translationModel.value = model || '';
                let userSet = getSetDb()
                if (!userSet) userSet = initUserSet();
                userSet.translationModel = translationModel.value;
                addAndUpdateSetDb(userSet);
            }

            /** OCR 用途模型覆盖（仅视觉大模型生效） */
            function setOcrModel(model: string) {
                ocrModel.value = model || '';
                let userSet = getSetDb()
                if (!userSet) userSet = initUserSet();
                userSet.ocrModel = ocrModel.value;
                addAndUpdateSetDb(userSet);
            }

            /** AI 助手独立选择 provider 与模型；provider 为空时清空模型，不调用模型 */
            function setAiAssistantModel(provider: TranslationPlatform | '', model: string = '') {
                aiAssistantProvider.value = provider;
                aiAssistantModel.value = provider ? (model || '') : '';
                let userSet = getSetDb()
                if (!userSet) userSet = initUserSet();
                userSet.aiProvider = aiAssistantProvider.value;
                userSet.aiModel = aiAssistantModel.value;
                addAndUpdateSetDb(userSet);
            }

            // 腾讯机器翻译已于 2026-09-30 停服：任何来源（localStorage/DB/同步导入）写入 tencent 一律回退默认引擎
            watch(currentTranslationPlatform, (platform) => {
                if (platform === 'tencent') setTranslationPlatform(defaultTranslationPlatform);
            }, {flush: 'sync'})

            // 桌面端腾讯截图翻译实为 TMT 图片翻译（ImageTranslate），已停售进入退市周期，存量 tencent 回退默认引擎
            watch(currentOcrPlatform, (platform) => {
                if (platform === 'tencent') setOcrPlatform(defaultOcrPlatform);
            }, {flush: 'sync'})

            /**
             * 获取当前orc识别平台
             */
            function setOcrPlatform(platform: OcrPlatform) {
                log.i('更新当前orc识别平台', platform)
                const changed = currentOcrPlatform.value !== platform;
                currentOcrPlatform.value = platform;
                if (changed) ocrModel.value = '';

                let userSet = getSetDb()
                if (userSet) {
                    userSet.ocrPlatform = platform
                    userSet.ocrModel = ocrModel.value;
                } else {
                    userSet = initUserSet();
                    userSet.ocrPlatform = platform;
                    userSet.ocrModel = ocrModel.value;
                }
                addAndUpdateSetDb(userSet);
            }

            /**
             * 设置记忆牢固度
             */
            function setMemoryFirmness(firmness: MemoryFirmnessType) {
                log.i('更新记忆牢固度', firmness)
                memoryFirmness.value = firmness;

                let userSet = getSetDb()
                if (userSet) {
                    userSet.memoryFirmness = firmness
                } else {
                    userSet = initUserSet();
                    userSet.memoryFirmness = firmness;
                }
                addAndUpdateSetDb(userSet);
            }

            function setUserApiKeys(userKeys: Record<TranslationPlatform, { appkey: string, key: string, baseUrl?: string, protocol?: CustomAiProtocol }>) {
                userApiKeys.value = userKeys;
                normalizeUserApiKeys();
            }


            /*
            * 初始化设置
            * */
            function initUserSet() {
                let userSet: UserSetType = {
                    // 固定 _id：历史版本用 user-set<uuid>，并发首写会生成多份设置文档，
                    // 而 getSetDb 用 allDocs[0] 随机选取，表现为密钥/设置随机回退（脑裂）
                    "_id": DB_KEY_USER_SET,
                    "pluginStatus": false,
                    "shortcutEnabled": false,
                    "translationPlatform": defaultTranslationPlatform,
                    "ocrPlatform": defaultOcrPlatform,
                    "aiProvider": '',
                    "aiModel": '',
                    "translationModel": '',
                    "ocrModel": '',
                    "memoryFirmness": '正常',
                    "keys": {},
                    "ocrKeys": {},
                    "focusMode": {...defaultFocusMode},
                    "mainWindowOpacity": 1.0,
                    "autoSpeak": false,
                    "eyeCare": true,
                    "addWordTarget": 'current',
                    "scheduleReminder": { review: true, signin: true, sync: false },
                };
                return userSet;
            }

            /**
             * 设置专注模式
             */
            function setFocusMode(settings: Partial<FocusModeSettings>) {
                // 背景图 dataURL 落本地缓存、设置里只留引用标记（不进随账号同步的 user-set）
                const next = normalizeFocusBgPayload({ ...focusMode.value, ...settings });
                log.i('更新专注模式设置', next);
                focusMode.value = next;

                // 同步到 localStorage，供专注窗口（同源）实时监听应用
                try {
                    localStorage.setItem('slowly-record-focus-style', JSON.stringify(focusMode.value));
                } catch (e) {
                    // 忽略 localStorage 写入异常
                }

                let userSet = getSetDb();
                if (!userSet) {
                    userSet = initUserSet();
                }
                userSet.focusMode = { ...userSet.focusMode, ...focusMode.value };
                addAndUpdateSetDb(userSet);
            }

            /**
             * 设置最后访问的页面路径
             */
            function setLastVisitedPage(path: string) {
                lastVisitedPage.value = path;
            }

            // 设置快捷键开关
            function setShortcutEnabled(enabled: boolean) {
                shortcutEnabled.value = enabled;

                let userSet = getSetDb()
                if (userSet) {
                    userSet.shortcutEnabled = enabled
                } else {
                    userSet = initUserSet();
                    userSet.shortcutEnabled = enabled;
                }
                addAndUpdateSetDb(userSet);
            }

            // 本地刚改过快捷键且 user-set 异步落库尚未完成时，不用库内旧值覆盖内存
            let shortcutLocalDirty = false;

            function persistShortcutBindingsToLocal() {
                writeEffectiveShortcutBindings(effectiveShortcutBindings.value);
            }

            function saveShortcutBindingsToUserSet(): Promise<unknown> {
                try {
                    let userSet = getSetDb() as UserSetWithShortcuts | null;
                    if (!userSet) {
                        userSet = initUserSet() as UserSetWithShortcuts;
                    }
                    userSet.shortcutBindings = {...shortcutBindings.value};
                    shortcutLocalDirty = true;
                    return addAndUpdateSetDb(userSet)
                        .catch((e) => {
                            log.e('保存快捷键配置到数据库失败', e);
                            return false;
                        })
                        .finally(() => {
                            shortcutLocalDirty = false;
                        });
                } catch (e) {
                    shortcutLocalDirty = false;
                    log.e('保存快捷键配置失败', e);
                    return Promise.resolve(false);
                }
            }

            function applyShortcutOverrides(next: Record<string, string>) {
                shortcutBindings.value = next;
                persistShortcutBindingsToLocal();
                void saveShortcutBindingsToUserSet();
            }

            /**
             * 从 user-set 回填快捷键覆盖（uTools 更新可能清空 localStorage；完整备份恢复后也经此生效），
             * 并整体重写 localStorage['sr-shortcuts'] 供专注窗读取
             */
            function syncShortcutBindingsFromUserSet() {
                if (shortcutLocalDirty) return;
                try {
                    const userSet = getSetDb() as UserSetWithShortcuts | null;
                    if (userSet?.shortcutBindings && typeof userSet.shortcutBindings === 'object') {
                        const next = sanitizeShortcutOverrides(userSet.shortcutBindings);
                        if (JSON.stringify(next) !== JSON.stringify(shortcutBindings.value)) {
                            shortcutBindings.value = next;
                        }
                    }
                } catch {
                    // DB 适配器未就绪时沿用 localStorage 水合结果
                }
                persistShortcutBindingsToLocal();
            }

            /**
             * 设置单个页内快捷键；binding 为 '' 表示禁用该动作，设回默认键位时自动清除覆盖
             */
            function setShortcutBinding(actionId: string, binding: string): { ok: boolean; message?: string } {
                const def = getShortcutAction(actionId);
                if (!def) return {ok: false, message: '未知的快捷键动作'};
                const next = {...shortcutBindings.value};
                if (binding === '') {
                    next[actionId] = '';
                } else {
                    const check = validateShortcutBinding(binding);
                    if (!check.valid) return {ok: false, message: check.reason};
                    if (check.binding === def.defaultBinding) {
                        delete next[actionId];
                    } else {
                        next[actionId] = check.binding;
                    }
                }
                applyShortcutOverrides(next);
                return {ok: true};
            }

            /** 批量导入快捷键覆盖（仅保留已知动作的合法键位与 '' 禁用项） */
            function setShortcutBindings(overrides: Record<string, unknown>) {
                applyShortcutOverrides(sanitizeShortcutOverrides(overrides));
            }

            let builtinPendingWrites = 0;
            let noticeWritePromise: Promise<boolean> | null = null;

            /**
             * 设置内置免费翻译额度开关并写入 user-set（字段级合并 + 冲突重试队列）。
             * 用户显式开启/关闭的选择不能只留在 localStorage：uTools 更新/长期闲置可能清空它。
             */
            function setBuiltinFreeTranslate(enabled: boolean): Promise<boolean> {
                builtinFreeTranslate.value = enabled;
                builtinPendingWrites++;
                const task = Promise.resolve(upsertSetDbFields({ builtinFreeTranslate: enabled }))
                    .then(ok => {
                        if (!ok) log.e('保存内置免费翻译额度开关失败');
                        return ok;
                    })
                    .catch(e => {
                        log.e('保存内置免费翻译额度开关失败', e);
                        return false;
                    })
                    .finally(() => { builtinPendingWrites = Math.max(0, builtinPendingWrites - 1); });
                return task;
            }

            function syncBuiltinFreeTranslateFromUserSet() {
                if (builtinPendingWrites > 0) return;
                try {
                    const userSet = getSetDb();
                    if (typeof userSet?.builtinFreeTranslate === 'boolean') {
                        if (builtinFreeTranslate.value !== userSet.builtinFreeTranslate) {
                            builtinFreeTranslate.value = userSet.builtinFreeTranslate;
                        }
                    } else if (builtinFreeTranslate.value === true) {
                        void upsertSetDbFields({ builtinFreeTranslate: true }).catch(e => log.e('迁移内置免费翻译额度开关失败', e));
                    }
                    if (typeof localStorage === 'undefined') return;
                    if (userSet?.builtinFreeTranslateNoticeShown === true) {
                        try { localStorage.setItem(FREE_TRANSLATE_NOTICE_KEY, '1'); } catch { /* ignore */ }
                    } else {
                        try {
                            if (localStorage.getItem(FREE_TRANSLATE_NOTICE_KEY) === '1') void markBuiltinFreeTranslateNoticeShown();
                        } catch { /* ignore */ }
                    }
                } catch {
                    // DB 适配器未就绪时沿用 localStorage 水合结果
                }
            }

            /** 首次数据流向告知已展示：写 user-set，uTools 清空 localStorage 后不再重复提示 */
            function markBuiltinFreeTranslateNoticeShown(): Promise<boolean> {
                if (typeof localStorage !== 'undefined') {
                    try { localStorage.setItem(FREE_TRANSLATE_NOTICE_KEY, '1'); } catch { /* ignore */ }
                }
                if (!noticeWritePromise) {
                    noticeWritePromise = Promise.resolve(upsertSetDbFields({ builtinFreeTranslateNoticeShown: true }))
                        .catch(e => {
                            log.e('保存内置免费额度告知标记失败', e);
                            return false;
                        })
                        .finally(() => { noticeWritePromise = null; });
                }
                return noticeWritePromise;
            }

            /** 恢复默认：传 scope 仅恢复该作用域，缺省恢复全部 */
            function resetShortcutBindings(scope?: ShortcutScope) {
                const next = {...shortcutBindings.value};
                for (const key of Object.keys(next)) {
                    if (!scope || key.startsWith(`${scope}.`)) delete next[key];
                }
                applyShortcutOverrides(next);
            }

            // ==================== Electron 全局快捷键 ====================

            function saveGlobalShortcutBindingsToUserSet(): Promise<unknown> {
                try {
                    let userSet = getSetDb() as UserSetWithShortcuts | null;
                    if (!userSet) {
                        userSet = initUserSet() as UserSetWithShortcuts;
                    }
                    userSet.globalShortcutBindings = {...globalShortcutBindings.value};
                    return addAndUpdateSetDb(userSet)
                        .catch((e) => {
                            log.e('保存全局快捷键配置到数据库失败', e);
                            return false;
                        });
                } catch (e) {
                    log.e('保存全局快捷键配置失败', e);
                    return Promise.resolve(false);
                }
            }

            /** 从 user-set 回填全局快捷键覆盖（同步恢复/换机后不必等用户重新改键） */
            function syncGlobalShortcutsFromUserSet() {
                try {
                    const userSet = getSetDb() as UserSetWithShortcuts | null;
                    if (userSet?.globalShortcutBindings && typeof userSet.globalShortcutBindings === 'object') {
                        const next = sanitizeGlobalShortcutOverrides(userSet.globalShortcutBindings);
                        if (JSON.stringify(next) !== JSON.stringify(globalShortcutBindings.value)) {
                            globalShortcutBindings.value = next;
                        }
                    }
                } catch {
                    // DB 适配器未就绪时沿用 localStorage 水合结果
                }
            }

            /**
             * 把当前生效表推给 Electron 主进程注册；uTools/Web 无此能力时静默跳过。
             * 失败时主进程已回滚到上一组键位，这里只返回失败项供调用方提示/回滚界面状态。
             */
            async function syncGlobalShortcutsToMain(): Promise<{ ok: boolean; message?: string; failed?: GlobalShortcutFailure[] }> {
                const api = typeof window !== 'undefined' ? window.electronAPI : undefined;
                if (!api?.setGlobalShortcut) return {ok: true};
                try {
                    const result = await api.setGlobalShortcut({...effectiveGlobalShortcutBindings.value});
                    if (result?.ok) return {ok: true};
                    return {
                        ok: false,
                        failed: result?.failed || [],
                        message: formatGlobalShortcutFailureMessage(result?.failed, false),
                    };
                } catch (e) {
                    log.e('应用全局快捷键失败', e);
                    return {ok: false, message: '全局快捷键注册失败，请稍后重试'};
                }
            }

            /**
             * 应用一组全局快捷键覆盖：先注册、成功后才落库；注册失败回滚内存/界面状态。
             * 配置落库延迟到注册成功之后，避免主进程回滚后数据库里留下未生效的键位。
             */
            async function applyGlobalShortcutOverrides(
                next: Record<string, string>,
                previous: Record<string, string>,
            ): Promise<{ ok: boolean; message?: string }> {
                globalShortcutBindings.value = next;
                const result = await syncGlobalShortcutsToMain();
                if (result.ok) {
                    void saveGlobalShortcutBindingsToUserSet();
                    return {ok: true};
                }
                globalShortcutBindings.value = previous;
                const message = result.failed?.length
                    ? formatGlobalShortcutFailureMessage(result.failed, true)
                    : (result.message || '全局快捷键注册失败，已恢复原设置');
                return {ok: false, message};
            }

            /** 设置单个全局快捷键；binding 为 '' 表示停用该项，设回默认键位时自动清除覆盖 */
            async function setGlobalShortcutBinding(actionId: string, binding: string): Promise<{ ok: boolean; message?: string }> {
                const def = getGlobalShortcutAction(actionId);
                if (!def) return {ok: false, message: '未知的全局快捷键动作'};
                const previous = {...globalShortcutBindings.value};
                const next = {...previous};
                if (binding === '') {
                    next[actionId] = '';
                } else {
                    const check = validateGlobalShortcutBinding(binding);
                    if (!check.valid) return {ok: false, message: check.reason};
                    if (check.binding === def.defaultBinding) {
                        delete next[actionId];
                    } else {
                        next[actionId] = check.binding;
                    }
                }
                return applyGlobalShortcutOverrides(next, previous);
            }

            /** 批量导入全局快捷键覆盖（配置导入/同步恢复用），失败时保持原配置 */
            async function setGlobalShortcutBindings(overrides: Record<string, unknown>): Promise<{ ok: boolean; message?: string }> {
                const previous = {...globalShortcutBindings.value};
                return applyGlobalShortcutOverrides(sanitizeGlobalShortcutOverrides(overrides), previous);
            }

            /** 全部恢复默认全局快捷键 */
            async function resetGlobalShortcutBindings(): Promise<{ ok: boolean; message?: string }> {
                const previous = {...globalShortcutBindings.value};
                return applyGlobalShortcutOverrides({}, previous);
            }

            /**
             * 设置主窗口透明度
             * - Electron：原生窗口 API（窗口级透明）
             * - Web：rgba 背景透明（body/#app 透明，内容可读）
             * - uTools：iframe 背景无法通过 CSS 修改，仅保存值
             * @param opacity 透明度值 (0.3 - 1.0)
             */
            async function setMainWindowOpacity(opacity: number) {
                const validOpacity = Math.max(0.3, Math.min(1.0, opacity));
                mainWindowOpacity.value = validOpacity;

                // Electron 环境：调用主进程设置原生窗口透明度
                if (typeof window !== 'undefined' && window.electronAPI) {
                    console.log('[透明度] 调用 electronAPI.setWindowOpacity:', validOpacity);
                    try {
                        const result = await window.electronAPI.setWindowOpacity(validOpacity);
                        console.log('[透明度] Electron 窗口透明度已设置为:', result);
                    } catch (e: any) {
                        console.error('[透明度] 设置窗口透明度失败:', e);
                    }
                } else if (typeof document !== 'undefined' && !isUtools()) {
                    // Web 环境：rgba 背景方案
                    applyRgbaOpacity(validOpacity);
                }
                // uTools 端：主窗口 iframe 背景不受内部 CSS 控制，跳过 applyRgbaOpacity

                // 持久化保存
                try {
                    let userSet = getSetDb();
                    if (userSet) {
                        userSet.mainWindowOpacity = validOpacity;
                    } else {
                        userSet = initUserSet();
                        userSet.mainWindowOpacity = validOpacity;
                    }
                    const result = await addAndUpdateSetDb(userSet);
                    if (result.ok) {
                        console.log('[透明度] 保存设置成功:', validOpacity);
                    } else {
                        console.error('[透明度] 保存设置失败:', result.message);
                    }
                } catch (e) {
                    console.error('[透明度] 保存设置到数据库失败:', e);
                }
            }

            /**
             * 通过 rgba 背景实现透明效果（uTools/Web 端）
             * html/body 设为 transparent，#app 用 rgba 保留内容可读性
             */
            function applyRgbaOpacity(opacity: number) {
                try {
                    const validOpacity = Math.max(0.3, Math.min(1.0, parseFloat(String(opacity))));

                    // html/body 背景透明，让 uTools 容器背景透上来
                    // 使用 !important 确保覆盖 reset.scss 等外部样式
                    document.documentElement.style.setProperty('background', 'transparent', 'important');
                    document.body.style.setProperty('background', 'transparent', 'important');
                    document.body.style.setProperty('background-color', 'transparent', 'important');

                    // 检测暗色主题（uTools 可能加到 body 或 html 上）
                    const isDark = document.body.classList.contains('utools-dark') ||
                        document.documentElement.classList.contains('utools-dark') ||
                        document.documentElement.classList.contains('dark');

                    // #app 使用 rgba 背景，内容保持清晰
                    const appEl = document.getElementById('app');
                    if (appEl) {
                        if (validOpacity >= 1.0) {
                            // 完全不透明时恢复默认背景
                            appEl.style.removeProperty('background');
                            appEl.style.removeProperty('background-color');
                        } else {
                            const r = isDark ? 30 : 255;
                            const g = isDark ? 30 : 255;
                            const b = isDark ? 30 : 255;
                            const bg = `rgba(${r}, ${g}, ${b}, ${validOpacity})`;
                            appEl.style.setProperty('background', bg, 'important');
                            appEl.style.setProperty('background-color', bg, 'important');
                        }
                    }
                    console.log('[透明度] rgba 背景方案已应用:', validOpacity, '暗色:', isDark, 'app存在:', !!appEl);
                } catch (e) {
                    console.error('[透明度] rgba 背景应用失败:', e);
                }
            }

            // 应用序号：连点切换预设/自定义时丢弃过期的解码结果，避免旧背景盖掉新背景
            let appBgApplySeq = 0;

            /**
             * 应用整体明亮度与界面背景到 DOM：根节点 filter 覆盖主页面及 body 下的弹层；
             * 背景写 CSS 变量（--app-bg-image/--app-bg-scrim）与 body class，样式规则见 theme.scss。
             * custom 预设的图片从 app-bg-image 文档同步读取；图丢失（如换机未同步）时回退为无背景。
             * 首屏挂载推迟到列表首次就绪后（解码并行），避免「先出图片、后出列表」的空窗
             */
            async function applyAppBg() {
                if (typeof document === 'undefined' || !document.body) return;
                const seq = ++appBgApplySeq;
                const {preset, scrim, acrylic, acrylicBlur, cardBlur, headerEffect, footerEffect, brightness, cardAlpha, headerAlpha, footerAlpha} = appBg.value;
                let url = '';
                if (preset === 'custom') {
                    url = getAppBgImage();
                    if (!url) appBg.value.preset = ''; // 自定义图丢失，回退无背景
                } else if (preset) {
                    // 转成绝对 URL：CSS 变量里的相对 url() 会被浏览器按「样式表」所在目录解析
                    // （main.css 在 assets/ 下，会错拼成 assets/bg/），按页面地址解析才稳
                    url = new URL(`bg/${preset}.svg`, window.location.href).href;
                }
                const root = document.documentElement;
                const body = document.body;
                root.style.filter = `brightness(${Math.max(0.5, Math.min(1.5, brightness ?? 1))})`;
                if (!url) {
                    body.classList.remove('has-app-bg', 'app-bg-acrylic', 'app-bg-card-blur', 'app-bg-header-off', 'app-bg-footer-off');
                    root.style.removeProperty('--app-bg-image');
                    root.style.removeProperty('--app-bg-scrim');
                    root.style.removeProperty('--app-bg-scrim-header');
                    root.style.removeProperty('--app-bg-acrylic-blur');
                    root.style.removeProperty('--app-bg-card-blur');
                    root.style.removeProperty('--app-bg-card-alpha');
                    root.style.removeProperty('--app-bg-header-alpha');
                    root.style.removeProperty('--app-bg-footer-alpha');
                    syncElectronTitleBar(false);
                    return;
                }
                // 解码与首屏并行：等「列表首次就绪」（超时兜底 1.5s）且图片解码完成后再挂载背景。
                // 列表渲染爆发期不背全屏图片层的合成开销，也让列表先出来，避免「先出图片、后出列表」；
                // 非首屏的后续调用信号早已 resolve，零延迟
                const decoding = (async () => {
                    try {
                        const img = new Image();
                        img.src = url;
                        await img.decode();
                    } catch { /* 解码失败也照常应用，交给浏览器兜底 */ }
                })();
                await Promise.race([_firstListReady, new Promise(r => setTimeout(r, 1500))]);
                await nextTick(); // 等列表 DOM 提交
                if (seq !== appBgApplySeq) return; // 已有更新的应用请求，丢弃过期结果
                await decoding;
                if (seq !== appBgApplySeq) return;
                root.style.setProperty('--app-bg-image', `url("${url}")`);
                root.style.setProperty('--app-bg-scrim', String(Math.max(0, Math.min(1, scrim))));
                // 页头遮罩设可读性下限：页头文字少、字号小，用户把整体透明度拉高（scrim 低）时
                // 页头会透出背景图亮带导致文字对比度不足（bug-list B3），页头单独不低于 0.75
                root.style.setProperty('--app-bg-scrim-header', String(Math.max(0.75, Math.min(1, scrim))));
                // 用 ?? 而非 ||：滑杆拉到 0 是合法值（关闭该层模糊），不能被默认值吞掉
                root.style.setProperty('--app-bg-acrylic-blur', `${Math.max(0, Math.min(60, acrylicBlur ?? 18))}px`);
                const cardBlurPx = Math.max(0, Math.min(60, cardBlur ?? 12));
                root.style.setProperty('--app-bg-card-blur', `${cardBlurPx}px`);
                // 分区域透明度：卡片 / 页头 / 页脚各自独立（缺省回退到整体遮罩浓度，
                // 页头保留 0.75 可读性下限的旧行为）
                const clampAlpha = (v: number | undefined, fallback: number) => String(Math.max(0.1, Math.min(1, v ?? fallback)));
                root.style.setProperty('--app-bg-card-alpha', clampAlpha(cardAlpha, scrim));
                root.style.setProperty('--app-bg-header-alpha', clampAlpha(headerAlpha, Math.max(0.75, scrim)));
                root.style.setProperty('--app-bg-footer-alpha', clampAlpha(footerAlpha, scrim));
                body.classList.add('has-app-bg');
                body.classList.toggle('app-bg-acrylic', acrylic);
                // 卡片叠加模糊是动态 backdrop-filter（滚动时每帧采样），为 0 时不挂类，零开销
                body.classList.toggle('app-bg-card-blur', acrylic && cardBlurPx > 0);
                // 页头/底栏效果开关：关闭时挂 off 类，theme.scss 对应区域回落实底色
                body.classList.toggle('app-bg-header-off', !headerEffect);
                body.classList.toggle('app-bg-footer-off', !footerEffect);
                // Electron 无边框窗口：亚克力开启时窗口按钮区同步透明
                syncElectronTitleBar(acrylic);
            }

            /**
             * 设置整体明亮度/界面背景（部分更新）：应用到 DOM 并把轻量标志位持久化到 user-set
             * （图片本体不在此，见 app-bg-db.ts）
             */
            async function setAppBg(partial: Partial<{ preset: string; scrim: number; acrylic: boolean; acrylicBlur: number; cardBlur: number; headerEffect: boolean; footerEffect: boolean; brightness: number; cardAlpha: number; headerAlpha: number; footerAlpha: number }>) {
                appBg.value = {...appBg.value, ...partial};
                applyAppBg();
                try {
                    let userSet = getSetDb();
                    if (userSet) {
                        userSet.appBg = {...appBg.value};
                    } else {
                        userSet = initUserSet();
                        userSet.appBg = {...appBg.value};
                    }
                    await addAndUpdateSetDb(userSet);
                } catch (e) {
                    console.error('[背景图] 保存设置失败:', e);
                }
            }

            /**
             * 设置自动发音开关
             */
            function setAutoSpeak(enabled: boolean) {
                autoSpeak.value = enabled;

                let userSet = getSetDb()
                if (userSet) {
                    userSet.autoSpeak = enabled;
                } else {
                    userSet = initUserSet();
                    userSet.autoSpeak = enabled;
                }
                addAndUpdateSetDb(userSet);
            }

            /**
             * 应用护眼模式类名（关闭时给根元素加 no-eye-care）
             */
            function applyEyeCareTheme(enabled: boolean) {
                if (typeof document === 'undefined') return;
                document.documentElement.classList.toggle('no-eye-care', !enabled);
            }

            /**
             * 设置护眼模式开关
             */
            function setEyeCare(enabled: boolean) {
                eyeCare.value = enabled;
                applyEyeCareTheme(enabled);

                let userSet = getSetDb()
                if (userSet) {
                    userSet.eyeCare = enabled;
                } else {
                    userSet = initUserSet();
                    userSet.eyeCare = enabled;
                }
                addAndUpdateSetDb(userSet);
            }

            /**
             * 设置新词加入目标词库（current=当前词库 / default=默认词库）
             */
            function setAddWordTarget(target: 'current' | 'default') {
                addWordTarget.value = target;

                let userSet = getSetDb()
                if (userSet) {
                    userSet.addWordTarget = target;
                } else {
                    userSet = initUserSet();
                    userSet.addWordTarget = target;
                }
                addAndUpdateSetDb(userSet);
            }

            /**
             * 更新定时任务设置（部分字段合并；任务的实际创建/删除由 schedule-reminder 模块负责）
             */
            function setScheduleReminder(patch: Partial<ScheduleReminderState>) {
                scheduleReminder.value = { ...scheduleReminder.value, ...patch };

                let userSet = getSetDb()
                if (!userSet) {
                    userSet = initUserSet();
                }
                userSet.scheduleReminder = { ...scheduleReminder.value };
                addAndUpdateSetDb(userSet);
            }
            function setApiKey(provider: TranslationPlatform, appkey: string, key: string, baseUrl?: string, protocol?: CustomAiProtocol) {
                userApiKeys.value[provider] ??= { appkey: '', key: '' };
                userApiKeys.value[provider].appkey = appkey;
                userApiKeys.value[provider].key = key;
                // custom / openai 平台使用服务地址；其他平台传入 undefined 时保留原值
                if (baseUrl !== undefined) userApiKeys.value[provider].baseUrl = baseUrl;
                if (protocol !== undefined) userApiKeys.value[provider].protocol = protocol;

                let userSet = getSetDb()
                if (userSet) {
                    if (!userSet.keys) {
                        userSet.keys = {};
                    }
                    userSet.keys[provider] ??= {appkey: '', key: ''};
                    userSet.keys[provider].appkey = userApiKeys.value[provider].appkey;
                    userSet.keys[provider].key = userApiKeys.value[provider].key;
                    if (baseUrl !== undefined) userSet.keys[provider].baseUrl = baseUrl;
                    if (protocol !== undefined) userSet.keys[provider].protocol = protocol;
                } else {
                    userSet = initUserSet();
                    userSet.keys = userApiKeys.value;
                }
                // 与翻译共用凭据的 provider 同步旧 OCR 槽，避免旧读取路径/历史字段只剩翻译侧值
                if (isSharedCredentialPlatform(provider)) {
                    const ocrSlot = userOcrApiKeys.value[provider as OcrPlatform] ??= {appkey: '', key: ''};
                    ocrSlot.appkey = appkey;
                    ocrSlot.key = key;
                    if (!userSet.ocrKeys) userSet.ocrKeys = {};
                    userSet.ocrKeys[provider as OcrPlatform] ??= {appkey: '', key: ''};
                    userSet.ocrKeys[provider as OcrPlatform].appkey = appkey;
                    userSet.ocrKeys[provider as OcrPlatform].key = key;
                }
                addAndUpdateSetDb(userSet);
                // 保存到本地存储
            }

            function setOcrApiKey(provider: OcrPlatform, appkey: string, key: string) {
                userOcrApiKeys.value[provider] ??= { appkey: '', key: '' };
                userOcrApiKeys.value[provider].appkey = appkey;
                userOcrApiKeys.value[provider].key = key;

                let userSet = getSetDb()
                if (userSet) {
                    if (!userSet.ocrKeys) {
                        userSet.ocrKeys = {};
                    }
                    userSet.ocrKeys[provider] ??= {appkey: '', key: ''};
                    userSet.ocrKeys[provider].appkey = userOcrApiKeys.value[provider].appkey;
                    userSet.ocrKeys[provider].key = userOcrApiKeys.value[provider].key;
                    log.i('OCR密钥已更新', provider, Boolean(appkey), Boolean(key))
                } else {
                    userSet = initUserSet();
                    userSet.ocrKeys = userOcrApiKeys.value;
                    log.i('OCR密钥初次保存', provider, Boolean(appkey), Boolean(key))
                }
                addAndUpdateSetDb(userSet);
                // 保存到本地存储
            }

            /**
             * 获取API密钥
             */
            function getApiKey(provider: TranslationPlatform) {
                return userApiKeys.value[provider];
            }

            function getOcrApiKey(provider: OcrPlatform) {
                return userOcrApiKeys.value[provider];
            }


            /**
             * 更新状态
             */
            function setWords(payload: Word[]) {
                words.value = payload
                log.i(payload, '更新单词');
            }

            /**
             * 切换当前词库
             */
            async function switchWordBank(bankId: string): Promise<boolean> {
                const bank = await getWordBank(bankId)
                if (!bank) return false

                currentWordBankId.value = bankId
                currentWordBank.value = bank
                setCurrentWordBankId(bankId)
                setActiveLanguage(bank.language)

                // 重新加载新词库的单词
                words.value = []
                pushWords(bank.words)
                await upReview()

                return true
            }

            let _listWordsPromise: Promise<Word[]> | null = null;

            // 首屏列表就绪信号：背景图等列表出来后再挂载（见 applyAppBg），成败都要 resolve 兜底
            let _resolveFirstList: (() => void) | null = null;
            const _firstListReady = new Promise<void>(r => { _resolveFirstList = r; });
            const _markFirstListReady = () => { _resolveFirstList?.(); _resolveFirstList = null; };

            /**
             *获取全部单词
             * 并发去重：入口 updateReview 与页面 onMounted 常同时触发，
             * 共享进行中的 Promise，避免重复读库与 upReview 计算
             */
            async function listWords(): Promise<Word[]> {
                if (_listWordsPromise) return _listWordsPromise;
                _listWordsPromise = (async (): Promise<Word[]> => {
                  try {
                    // 进入页面/插件重新进入时从 user-set 对齐快捷键覆盖并重写 sr-shortcuts
                    syncShortcutBindingsFromUserSet()
                    // 内置免费翻译额度开关同样以 user-set 为准回填
                    syncBuiltinFreeTranslateFromUserSet()
                    // 确保词库信息已初始化
                    if (!currentWordBankId.value) {
                        await initWordBankInfo()
                    }

                    // 持久化的词库 id 可能已不存在（换端、清库、同步残留）：
                    // 先按 id 读取，读不到再走 initWordBankInfo 回退默认库并写回 localStorage
                    let bankIdAtStart = currentWordBankId.value
                    let bank = await getWordBank(bankIdAtStart)
                    if (!bank && bankIdAtStart) {
                        await initWordBankInfo()
                        bankIdAtStart = currentWordBankId.value
                        bank = await getWordBank(bankIdAtStart)
                    }

                    // 竞态守卫：await 期间用户可能已切换词库，记录起始词库ID，写回前校验
                    if (currentWordBankId.value !== bankIdAtStart) {
                        // 词库已切换，放弃本次结果，避免旧词库覆盖新词库列表
                        return words.value
                    }
                    currentWordBank.value = bank
                    setActiveLanguage(bank?.language)

                    if (bank) {
                        words.value = []
                        pushWords(bank.words)
                    }

                    // 加载单词后重新计算待复习状态
                    await upReview()

                    console.info(`[启动耗时] 单词列表就绪: ${performance.now().toFixed(0)}ms（${words.value.length} 词）`)
                    _markFirstListReady();

                    // 后台清理旧的逐词遗留文档（不阻塞加载）
                    cleanupLegacyPerWordDocs().catch(e => log.e('清理遗留文档失败', e))

                    return words.value
                  } catch (e) {
                    // 调用方（App.vue / Word.vue 多处）未接 catch，这里兜底返回现状
                    log.e('加载单词列表失败', e)
                    _markFirstListReady();
                    return words.value
                  }
                })();
                try {
                    return await _listWordsPromise;
                } finally {
                    _listWordsPromise = null;
                }
            }


            /**
             * 批量添加单词
             */
            function pushWords(payload: Word[]) {
                log.i("批量去重添加单词", payload)
                // 规范化文本：保留词组空格，只折叠多余空白
                const cleanedPayload = payload.map(w => ({ ...w, text: normalizeItemText(w.text) }))
                // 先对 payload 自身按规范化小写 key 去重，防止同一批数据大小写/空白差异重复
                const payloadMap = new Map<string, Word>();
                for (const w of cleanedPayload) {
                    payloadMap.set(getItemKey(w.text), w);
                }
                const dedupedPayload = Array.from(payloadMap.values());
                const existingKeys = new Set(words.value.map(existingWord => getItemKey(existingWord.text)));
                const uniquePayload = dedupedPayload.filter(newWord =>
                    !existingKeys.has(getItemKey(newWord.text))
                );
                words.value.push(...uniquePayload);
                log.i(payload, '批量添加去重后的单词', uniquePayload);
            }

            /**
             * 重新计算需要复习的单词
             * 只有到了复习时间的单词才显示在待复习列表中
             */
            async function upReview() {
                log.i('upReview 开始计算，单词总数:', words.value.length)

                const changedWords: Word[] = [];

                words.value.forEach((item) => {
                    // 满级或显式记完统一退出复习队列，同时修复旧数据残留的冲突标记
                    if (isWordMastered(item)) {
                        let normalized = false;
                        if (item.remember !== true) {
                            item.remember = true;
                            normalized = true;
                        }
                        if (item.isReview) {
                            item.isReview = false;
                            normalized = true;
                        }
                        if (normalized) changedWords.push(item);
                        return;
                    }

                    // 确保 learnDate 和 ctime 是 Date 对象
                    let learnDate = item.learnDate instanceof Date ? item.learnDate : new Date(item.learnDate);
                    let ctime = item.ctime instanceof Date ? item.ctime : new Date(item.ctime);
                    // learnDate 非法时兜底，避免 getTime() 返回 NaN 导致单词永远不进入待复习
                    if (isNaN(learnDate.getTime())) {
                        learnDate = item.ctime ? new Date(item.ctime) : new Date();
                        item.learnDate = learnDate;
                    }

                    // 与共享 SRS 一致：等级封顶 12，恰好到期即计入复习
                    const now = Date.now();
                    const level = Number(item.level) || 0;
                    const shouldReview = isDue(learnDate, level, now);
                    const reviewTime = learnDate.getTime() + DEFAULT_INTERVALS[clampLevel(level)] * 60 * 1000;

                    // 判断单词是否是新添加的（从未被复习过）
                    // 如果 learnDate 和 ctime 相同或非常接近（5秒内），说明是新建单词，从未被复习过
                    const isNewWord = Math.abs(learnDate.getTime() - ctime.getTime()) < 5000;

                    // 到了复习时间，设为待复习
                    if (shouldReview && !item.isReview) {
                        item.isReview = true;
                        changedWords.push(item);
                        log.i('单词设为待复习:', item.text);
                    }
                    // 还没到复习时间且不是新添加的，取消待复习
                    // 新添加的单词（isNewWord=true）不应该被自动取消待复习状态
                    else if (!shouldReview && item.isReview && !isNewWord && (now - learnDate.getTime() > 60000)) {
                        item.isReview = false;
                        changedWords.push(item);
                        log.i('单词取消待复习（时间未到）:', item.text, '下次复习:', new Date(reviewTime).toLocaleString());
                    }
                });

                if (changedWords.length === 0) {
                    return;
                }

                const changedMap = new Map(changedWords.map(w => [w._id, w]));

                try {
                    let bank = currentWordBank.value && currentWordBank.value.id === currentWordBankId.value
                        ? currentWordBank.value
                        : await getWordBank(currentWordBankId.value);

                    if (bank) {
                        bank.words = bank.words.map(w => {
                            const changed = changedMap.get(w._id);
                            return changed ? {...w, ...changed} : w;
                        });
                        await saveWordBank(bank);
                        currentWordBank.value = bank;
                    }
                } catch (error) {
                    log.e('保存复习状态到当前词库失败', error);
                }
            }


            /**
             *查找单词
             */
            function findWord(wordText: string): Word | undefined {
                // 与去重逻辑保持一致：按规范化 + 小写键比较（大小写不敏感）
                const key = getItemKey(wordText);
                const word = words.value.find(item => getItemKey(item.text) === key);
                if (word) {
                    log.i('找到了单词');
                }
                return word;
            }


            /**
             * 清空状态
             */
            function clearWords(): void {
                setWords([])
            }

            async function removeWords(): Promise<void> {
                clearWords()
                await cleanDbWord()
            }

            async function deleteWord(index: number): Promise<void> {
                // 防御性检查
                if (index < 0 || index >= words.value.length) {
                    log.e('删除单词失败：索引越界', index, words.value.length);
                    return;
                }
                const word = words.value[index];
                if (!word) {
                    log.e('删除单词失败：单词不存在', word);
                    return;
                }

                // 同步墓碑：主 ID 与跨端别名一起埋点，防止不同设备 ID 导致删除复活
                if (word._id) recordTombstone(word._id);
                for (const alias of word.aliases || []) recordTombstone(alias);

                // 从当前词库删除 - 直接使用 currentWordBank.value 避免重新加载导致数据不一致
                if (currentWordBank.value && currentWordBank.value.id === currentWordBankId.value) {
                // 同时清理词库中的历史脏数据，规范化文本
                    currentWordBank.value.words.forEach(w => { w.text = normalizeItemText(w.text) })
                    const bankIndex = currentWordBank.value.words.findIndex(w => w._id === word._id)
                    if (bankIndex !== -1) {
                        currentWordBank.value.words.splice(bankIndex, 1)
                        await saveWordBank(currentWordBank.value)
                    }
                } else {
                    // 如果 currentWordBank.value 不匹配，重新加载
                    const bank = await getWordBank(currentWordBankId.value)
                    if (bank) {
                        // 同时清理词库中的历史脏数据
                        bank.words.forEach(w => { w.text = normalizeItemText(w.text) })
                        const bankIndex = bank.words.findIndex(w => w._id === word._id)
                        if (bankIndex !== -1) {
                            bank.words.splice(bankIndex, 1)
                            await saveWordBank(bank)
                        }
                        currentWordBank.value = bank
                    }
                }

                // 删除index索引下的数值,删除长度为1
                words.value.splice(index, 1)
            }

            /**
             * 批量把当前词库的单词移动到其他词库。
             * 目标库已有同文本条目时跳过（按 getItemKey 去重），保留原 _id 并同步内存列表。
             * 移动不是删除：不记墓碑，跨端同步按「源库移除 + 目标库新增」合并。
             */
            async function moveWordsToBank(ids: string[], targetBankId: string): Promise<{ moved: number; skipped: number }> {
                if (!ids.length) return { moved: 0, skipped: 0 }
                if (!targetBankId || targetBankId === currentWordBankId.value) return { moved: 0, skipped: ids.length }
                const source = currentWordBank.value
                const target = await getWordBank(targetBankId)
                if (!source || !target) return { moved: 0, skipped: ids.length }
                const idSet = new Set(ids)
                const moving = source.words.filter(w => idSet.has(w._id))
                if (!moving.length) return { moved: 0, skipped: ids.length }
                const targetKeys = new Set(target.words.map(w => getItemKey(w.text)))
                const accepted = moving.filter(w => !targetKeys.has(getItemKey(w.text)))
                if (!accepted.length) return { moved: 0, skipped: ids.length }
                const acceptedIds = new Set(accepted.map(w => w._id))
                source.words = source.words.filter(w => !acceptedIds.has(w._id))
                target.words.push(...accepted)
                await saveWordBank(source)
                await saveWordBank(target)
                words.value = words.value.filter(w => !acceptedIds.has(w._id))
                currentWordBank.value = source
                return { moved: accepted.length, skipped: ids.length - accepted.length }
            }

            /**
             * 同步更新当前词库
             * @param payload
             */
            async function addAndUpdateWords(payload: Word[]): Promise<boolean> {
                try {
                    const now = Date.now()
                    // 规范化文本：保留词组空格，只折叠多余空白
                    const cleanedPayload = payload.map(w => ({ ...w, text: normalizeItemText(w.text), updatedAt: w.updatedAt ?? now }))
                    // 新词落库目标按设置解析（默认词库 id 固定为 'default'，见 wordbank-manager.createDefaultWordBank）
                    const targetBankId = addWordTarget.value === 'default' ? 'default' : currentWordBankId.value
                    const isCurrentBank = targetBankId === currentWordBankId.value
                    // 保存到目标词库
                    const bank = await getWordBank(targetBankId)
                    if (bank) {
                        // 规范化词库中的文本，防止去重不匹配
                        bank.words.forEach(w => { w.text = normalizeItemText(w.text) })
                        const indexById = new Map(bank.words.map((w, idx) => [w._id, idx]))
                        const existingKeys = new Set(bank.words.map(w => getItemKey(w.text)))

                        for (const word of cleanedPayload) {
                            const existingIndex = indexById.get(word._id)
                            if (existingIndex !== undefined) {
                                bank.words.splice(existingIndex, 1, word)
                            } else if (!existingKeys.has(getItemKey(word.text))) {
                                bank.words.push(word)
                                existingKeys.add(getItemKey(word.text))
                            }
                        }
                        await saveWordBank(bank)
                        if (isCurrentBank) {
                            currentWordBank.value = bank
                        }
                    }

                    // 更新内存列表（内存列表始终是当前词库的视图；写入其他词库时不污染当前视图）
                    if (isCurrentBank) {
                        const memoryNewWords: Word[] = []
                        cleanedPayload.forEach(word => {
                            const index = words.value.findIndex(w => w._id === word._id)
                            if (index !== -1) {
                                words.value.splice(index, 1, word)
                            } else {
                                memoryNewWords.push(word)
                            }
                        })
                        if (memoryNewWords.length > 0) {
                            pushWords(memoryNewWords)
                        }
                    }

                    log.i('批量更新成功');
                    return true;
                } catch (error) {
                    log.e("更新词库异常", error);
                    return false;
                }
            }


            /**
             * 明确写入指定词库，忽略全局 addWordTarget 设置；目标为当前词库时同步刷新视图。
             */
            async function addAndUpdateWordsToBank(targetBankId: string, payload: Word[]): Promise<boolean> {
                try {
                    if (!targetBankId) return false
                    const bank = await getWordBank(targetBankId)
                    if (!bank) return false
                    const now = Date.now()
                    const cleanedPayload = payload.map(w => ({ ...w, text: normalizeItemText(w.text), updatedAt: w.updatedAt ?? now }))
                    bank.words.forEach(w => { w.text = normalizeItemText(w.text) })
                    const indexById = new Map(bank.words.map((w, idx) => [w._id, idx]))
                    const existingKeys = new Set(bank.words.map(w => getItemKey(w.text)))

                    for (const word of cleanedPayload) {
                        const existingIndex = indexById.get(word._id)
                        if (existingIndex !== undefined) {
                            bank.words.splice(existingIndex, 1, word)
                        } else if (!existingKeys.has(getItemKey(word.text))) {
                            bank.words.push(word)
                            existingKeys.add(getItemKey(word.text))
                            indexById.set(word._id, bank.words.length - 1)
                        }
                    }
                    const saved = await saveWordBank(bank)
                    if (!saved) return false
                    if (targetBankId === currentWordBankId.value) {
                        currentWordBank.value = bank
                        words.value = [...bank.words]
                    }
                    return true
                } catch (error) {
                    log.e('按目标词库更新单词失败', error)
                    return false
                }
            }

            /**
             * 更新 单个单词
             * @param word
             */
            async function addAndUpdateWord(word: Word): Promise<void> {
              try {
                // 单词状态变更（remember/forget、level 升降等复习动作）均视为学习行为，自动完成今日打卡
                // 先幂等加载打卡记录再签到，避免覆盖本地已有记录（signin.ts 不依赖本 store，无循环引用）
                const signinStore = useSigninStore();
                signinStore.loadRecords();
                signinStore.signToday();
                // 规范化文本：保留词组空格，只折叠多余空白
                const cleanedWord = { ...word, text: normalizeItemText(word.text), updatedAt: Date.now() }
                // 使用 _id 查找索引，避免脏数据中的换行符导致 text 不匹配
                const index = words.value.findIndex(w => w._id === cleanedWord._id);
                if (index !== -1) {
                    // 使用 splice 替换而非 Object.assign，确保 Vue 响应式系统和 RecycleScroller 正确追踪数组变更
                    // Object.assign 只修改对象属性，不触发数组变更检测，导致 RecycleScroller 在列表项减少时出现空白占位
                    words.value.splice(index, 1, cleanedWord);
                } else {
                    pushWords([cleanedWord])
                }

                // 保存到当前词库 - 直接使用 currentWordBank.value 避免重新加载导致数据不一致
                if (currentWordBank.value && currentWordBank.value.id === currentWordBankId.value) {
                    // 同时清理词库中的历史脏数据，规范化文本
                    currentWordBank.value.words.forEach(w => { w.text = normalizeItemText(w.text) })
                    const wordIndex = currentWordBank.value.words.findIndex(w => w._id === cleanedWord._id)
                    const wordKey = getItemKey(cleanedWord.text)
                    // 词是否已存在（_id 优先、规范化文本兜底）：已存在走分片 merge 写（复习热路径只写 1 个分片，
                    // 双窗口并发写同一词库时不会回退对方刚写的其他单词进度）；新词保持现有整库路径
                    const wordExists = wordIndex !== -1 || currentWordBank.value.words.some(w => getItemKey(w.text) === wordKey)
                    if (wordIndex !== -1) {
                        Object.assign(currentWordBank.value.words[wordIndex], cleanedWord)
                    } else {
                        currentWordBank.value.words.push(cleanedWord)
                    }
                    if (wordExists) {
                        await updateWordInBankChunk(currentWordBankId.value, cleanedWord)
                    } else {
                        await saveWordBank(currentWordBank.value)
                    }
                } else {
                    // 如果 currentWordBank.value 不匹配，重新加载
                    const bank = await getWordBank(currentWordBankId.value)
                    if (bank) {
                        // 同时清理词库中的历史脏数据，规范化文本
                        bank.words.forEach(w => { w.text = normalizeItemText(w.text) })
                        const wordIndex = bank.words.findIndex(w => w._id === cleanedWord._id)
                        const wordKey = getItemKey(cleanedWord.text)
                        const wordExists = wordIndex !== -1 || bank.words.some(w => getItemKey(w.text) === wordKey)
                        if (wordIndex !== -1) {
                            Object.assign(bank.words[wordIndex], cleanedWord)
                        } else {
                            bank.words.push(cleanedWord)
                        }
                        if (wordExists) {
                            await updateWordInBankChunk(currentWordBankId.value, cleanedWord)
                        } else {
                            await saveWordBank(bank)
                        }
                        currentWordBank.value = bank
                    }
                }
              } catch (e) {
                // 调用方（含专注模式同步）普遍未接 catch，这里吞掉异常只记日志，避免未处理的 Promise 拒绝
                log.e('更新单词失败', e)
              }
            }


            /**
             * 调用翻译接口
             */
            // async function translation(payload: YdParams): Promise<AxiosResponse> {
            //     return await http.get('/', {...payload})
            // }

            return {
                words,
                lastAddedWordText,
                currentTranslationPlatform,
                currentOcrPlatform,
                aiAssistantProvider,
                aiAssistantModel,
                translationModel,
                ocrModel,
                memoryFirmness,
                pendingLocateWordText,
                hiddenExplain,
                lastVisitedPage,
                count,
                pluginStatus,
                rememberCount,
                reviewCount,
                forgetCount,
                listMode,
                shortcutEnabled,
                shortcutBindings,
                effectiveShortcutBindings,
                globalShortcutBindings,
                effectiveGlobalShortcutBindings,
                mainWindowOpacity,
                autoSpeak,
                eyeCare,
                addWordTarget,
                appBg,
                scheduleReminder,
                focusMode,
                currentWordBankId,
                currentWordBank,
                currentLanguage,
                userApiKeys, // 导出用户API密钥
                userOcrApiKeys,
                builtinFreeTranslate,
                setLastAddedWordText,
                setClosePlugin,
                setTranslationPlatform,
                setTranslationModel,
                setOcrPlatform,
                setOcrModel,
                setAiAssistantModel,
                setMemoryFirmness,
                setUserApiKeys,
                setShortcutEnabled,
                setShortcutBinding,
                setShortcutBindings,
                resetShortcutBindings,
                syncShortcutBindingsFromUserSet,
                setBuiltinFreeTranslate,
                syncBuiltinFreeTranslateFromUserSet,
                markBuiltinFreeTranslateNoticeShown,
                setGlobalShortcutBinding,
                setGlobalShortcutBindings,
                resetGlobalShortcutBindings,
                syncGlobalShortcutsFromUserSet,
                syncGlobalShortcutsToMain,
                setMainWindowOpacity,
                applyRgbaOpacity,
                setAutoSpeak,
                setEyeCare,
                setAddWordTarget,
                setAppBg,
                applyAppBg,
                setScheduleReminder,
                applyEyeCareTheme,
                setApiKey, // 导出设置API密钥方法
                setOcrApiKey,
                getApiKey, // 导出获取API密钥方法
                getOcrApiKey, // 导出获取API密钥方法
                setFocusMode,
                setLastVisitedPage,
                findWord,
                addAndUpdateWord,
                addAndUpdateWords,
                addAndUpdateWordsToBank,
                initWordBankInfo,
                translateWithPlatform: async (query: string) => {
                    log.i('store翻译调用, 当前平台:', currentTranslationPlatform.value, '查询词:', query)
                    return await externalTranslateWithPlatform(query, currentTranslationPlatform.value, getActiveLanguage());
                },
                translateBatchWithPlatform: async (queries: string[]) => {
                    log.i('store批量翻译调用, 当前平台:', currentTranslationPlatform.value, '数量:', queries.length)
                    return await externalTranslateBatchWithPlatform(queries, currentTranslationPlatform.value, getActiveLanguage());
                },
                removeWords,
                deleteWord,
                moveWordsToBank,
                listWords,
                upReview,
                switchWordBank,
                // persist.afterHydrate 定义在 setup 作用域外，恢复逻辑经 store 实例转发
                restoreDefaultsAfterHydrate
            }
        }, {
            persist: {
                key: 'words-store',
                storage: localStorage,
                pick: [
                    'currentWordBankId',
                    // 'lastAddedWordText', // 不持久化：避免重新进入页面时触发旧滚动定位
                    'currentTranslationPlatform',
                    'currentOcrPlatform',
                    'aiAssistantProvider',
                    'aiAssistantModel',
                    'translationModel',
                    'ocrModel',
                    'memoryFirmness',
                    'pluginStatus',
                    'shortcutEnabled',
                    'shortcutBindings',
                    'globalShortcutBindings',
                    'mainWindowOpacity',
                    'autoSpeak',
                    'eyeCare',
                    'addWordTarget',
                    'appBg',
                    'scheduleReminder',
                    'focusMode',
                    // 密钥不写 localStorage：启动时从加密 user-set 文档解密加载
                    'builtinFreeTranslate',
                    'lastVisitedPage',
                    'hiddenExplain'
                ] // 不持久化 words 数组，因为单词数据存储在词库中
                ,
                // 持久化恢复后补齐旧版本数据缺失的字段（新增平台键、focusMode 新增项），
                // 否则旧 localStorage 数据会整体覆盖带新键的默认值
                afterHydrate: (ctx) => {
                    (ctx.store as { restoreDefaultsAfterHydrate?: () => void }).restoreDefaultsAfterHydrate?.();
                }
            },
        }
    )
