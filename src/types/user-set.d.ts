import type {CustomAiProtocol, MemoryFirmnessType} from "./words";

/*
* 加入单词后退出插件
* */
export interface ExitSwitchType {
    pluginStatus: boolean
}

/*
* 快捷键开关
* */
export interface ShortcutsSwitchType {
    shortcutEnabled: boolean
}

// 密钥
export type KeyType = Record<TranslationPlatform, {
    appkey: string;
    key: string;
    /** 自定义引擎（custom）的服务地址；其余平台不使用 */
    baseUrl?: string;
    /** 自定义 AI 协议；缺省为 OpenAI Chat Completions */
    protocol?: CustomAiProtocol;
}>;
export type OcrKeyType = Record<OcrPlatform, {
    appkey: string;
    key: string;
}>;

/**
 * 专注模式待处理动作
 */
export interface FocusModePendingAction {
    type: 'openWordList' | 'openDictation' | 'openTextMemory' | 'setAlwaysOnTop' | 'setEdgeStickEnabled' | 'restoreFromEdge' | 'expandFromEdge' | 'collapseToEdge' | 'setLocked' | 'focusLockWindow' | 'wordChanged' | string;
    payload?: any;
    at: number;
    /** 动作来源：'word'=单词专注模式，'text'=文本专注模式，用于父窗口区分处理 */
    source?: 'word' | 'text';
}

/**
 * 专注模式设置（存储窗口相关配置）
 */
export interface FocusModeSettings {
    alwaysOnTop: boolean;
    opacity: number; // 窗口透明度 0.3-1.0
    edgeStickEnabled: boolean; // 是否启用贴边隐藏
    fontColor: string; // 字体颜色，空值表示跟随主题
    fontSize: number; // 单词字号，单位 px
    explainFontSize: number; // 释义字号，单位 px
    backgroundImage: string; // 背景图片 data URL / URL，空值表示无背景
    backgroundImageOpacity: number; // 背景图片透明度 0-1
    backgroundImageBlur?: number; // 背景图模糊半径 px（亚克力效果，0=关闭；静态图层整体模糊，性能开销可忽略）
    whiteNoise?: boolean; // 专注窗口白噪音（程序生成，无音频文件）
    whiteNoiseVolume?: number; // 白噪音音量 0-1
    locked?: boolean; // 锁定后内容区鼠标穿透
    autoNext?: boolean; // 发音结束后自动切换到下一个单词（标准模式）
    repeatCount?: number; // 每个单词自动发音遍数（1/2/3/5/10/20，拼写模式表示每个词发音几遍）
    pendingAction?: FocusModePendingAction;
}

/**
 * 输入法悬浮键盘设置
 */
export interface InputMethodHelperSettings {
    alwaysOnTop?: boolean;   // 是否置顶
    opacity?: number;        // 透明度 0.3-1.0
    locked?: boolean;        // 锁定后键盘区鼠标穿透（默认 true）
    pendingAction?: {
        type: 'setAlwaysOnTop' | 'setLocked' | 'closeHelper' | string;
        payload?: any;
        at: number;
        source?: 'input-method-helper';
    };
}



/**
 * 用户设置类型
 */
export type UserSetType = DbDoc<{
    pluginStatus: boolean;
    shortcutEnabled: boolean;
    /** 页内快捷键用户覆盖表：key 为动作 id（如 list.remember），'' 表示禁用该项，未列出的动作使用默认键位 */
    shortcutBindings?: Record<string, string>;
    /** Electron 应用级全局快捷键覆盖表：key 为动作 id（如 toggle-window），'' 表示停用该项 */
    globalShortcutBindings?: Record<string, string>;
    translationPlatform: TranslationPlatform;
    ocrPlatform: OcrPlatform;
    /** AI 助手独立选择的对话 provider；空串表示未选择（不调用模型） */
    aiProvider?: TranslationPlatform | '';
    /** AI 助手独立选择的模型 ID；必选，空串表示未选择、不调用模型 */
    aiModel?: string;
    /** 翻译用途选择的模型 ID（仅对 LLM 引擎生效，必选；传统引擎 SecretKey 不受影响） */
    translationModel?: string;
    /** OCR 用途选择的模型 ID（仅对视觉大模型生效，必选；传统 OCR SecretKey 不受影响） */
    ocrModel?: string;
    memoryFirmness: MemoryFirmnessType;
    keys: KeyType;
    ocrKeys: OcrKeyType;
    focusMode: FocusModeSettings;
    /** 输入法悬浮键盘设置 */
    inputMethodHelper?: InputMethodHelperSettings;
    /** 主窗口透明度 (0.3 - 1.0)，仅 Electron 有效 */
    mainWindowOpacity: number;
    /** 选中单词时自动发音 */
    autoSpeak: boolean;
    /** 护眼模式（浅绿背景基底），默认开启 */
    eyeCare?: boolean;
/** 使用统计已关闭（opt-out 口径：true=关闭；false/缺省=默认开启的最小合规集） */
    statsExcluded?: boolean;
    /** 遗留字段：旧版默认关闭口径的正向同意标记，新读侧只认 statsExcluded；写侧仍同步写以兼容旧版本 */
    statsOptedIn?: boolean;
    /** 遗留字段：来源归因功能已移除，旧文档可能仍带此字段，代码不再读写 */
    attributionEnabled?: boolean;
    /** 遗留字段：首启统计告知弹窗已移除，旧文档可能仍带此字段，代码不再读写 */
    statsNoticeShown?: boolean;
    /** 新词加入目标词库：current=当前词库（缺省），default=默认词库 */
    addWordTarget?: 'current' | 'default';
    /** 内置免费翻译额度显式开关（未配置密钥时是否允许使用内置免费引擎/共享额度）；缺省按关闭处理 */
    builtinFreeTranslate?: boolean;
    /** 首次使用内置免费额度的数据流向告知是否已展示（持久化到 user-set，避免 localStorage 被清空后重复弹窗） */
    builtinFreeTranslateNoticeShown?: boolean;
    /**
     * 主界面背景（三端页内生效）：
     * preset='' 无背景 / 'custom' 自定义图（图片本体存 app-bg-image 独立文档，不随 user-set 同步）/ 预设标识（对应 public/bg/<preset>.svg）；
     * scrim=遮罩浓度 0~1（护眼绿罩住背景的程度，越高越接近纯色底）；
     * acrylic=毛玻璃总开关；acrylicBlur=背景图片层模糊半径 px（默认 18，整体磨砂）；
     * cardBlur=卡片/列表叠加模糊半径 px（默认 12，列表区域比背景更糊一层；0 或 acrylic=off 时不挂）；
     * headerEffect/footerEffect=透明与亚克力是否作用于页头/底栏（默认 true，false 时对应区域回落实底色）；
     * brightness=整体明亮度 0.5~1.5（默认 1，独立于背景图生效）
     */
    appBg?: { preset?: string; scrim?: number; acrylic?: boolean; acrylicBlur?: number; cardBlur?: number; headerEffect?: boolean; footerEffect?: boolean; brightness?: number; cardAlpha?: number; headerAlpha?: number; footerAlpha?: number };
    /**
     * 定时任务（uTools 8.0+，低版本自动降级不显示）：
     * review=定时复习提醒，signin=防断签提醒，sync=WebDAV 定时自动备份（默认关，依赖 WebDAV 配置）；
     * reviewTimes=复习提醒时间点（缺省 ['09:00','21:00']），signinTimes=防断签时间点（缺省 ['05:30','06:30','08:30','09:30','22:30']，signinTime 为旧版单时间点字段仅作读取兜底）；
     * reviewRequested/signinRequested/syncRequested=对应任务已发起过系统创建请求（用户拒绝后不再重复弹窗骚扰）
     */
    scheduleReminder?: {
        /** 合并后的每日提醒（复习 + 防断签） */
        daily?: boolean;
        dailyTimes?: string[];
        dailyRequested?: boolean;
        sync?: boolean;
        syncRequested?: boolean;
        /** 旧字段：仅用于迁移读取 */
        review?: boolean;
        signin?: boolean;
        reviewTimes?: string[];
        signinTimes?: string[];
        signinTime?: string;
        reviewRequested?: boolean;
        signinRequested?: boolean;
    };
}>;



