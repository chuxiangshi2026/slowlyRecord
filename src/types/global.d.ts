/// <reference types="utools-api-types" />
// 引入 utools-api 与 element
// 全局window对象声明
interface Window {
    // 把utoolsApits声明加入到全局对象,否则无法正常提示
    utools: UToolsApi
    posthog: any
    /** Electron preload 暴露的 API */
    electronAPI?: {
        showOpenDialog: (options: any) => Promise<any>
        showSaveDialog: (options: any) => Promise<any>
        readFile: (filePath: string) => Promise<string>
        writeFile: (filePath: string, content: string) => Promise<boolean>
        getPath: (name: string) => Promise<string>
        clipboardReadText: () => Promise<string>
        clipboardWriteText: (text: string) => Promise<void>
        platform: string
        onGlobalShortcut: (callback: (action: string, text?: string) => void) => void
        /** 读取当前全局快捷键生效表与最近一次注册失败项 */
        getGlobalShortcuts?: () => Promise<{
            bindings: Record<string, string>
            failed: Array<{ action: string; accelerator?: string }>
        }>
        /** 应用新的全局快捷键；失败时主进程已回滚到上一组键位 */
        setGlobalShortcut?: (bindings: Record<string, string>) => Promise<{
            ok: boolean
            failed: Array<{ action: string; accelerator?: string }>
            bindings?: Record<string, string>
        }>
        /** 启动时全局快捷键注册失败的提示（监听注册前的通知会补发） */
        onGlobalShortcutError?: (callback: (payload: {
            failed: Array<{ action: string; accelerator?: string }>
        }) => void) => void
        setWindowOpacity: (opacity: number) => Promise<void>
        getWindowOpacity: () => Promise<number>
        getCursorScreenPoint?: () => Promise<{ x: number; y: number } | null>
    }
    services: {
        constanst: {
            audioBaseUrl: string
            tableName: ''
        }
        getAppVerson: () => string;
        wordModel: {
            // 添加词
            // addVocabulary: (text?:string) => Promise<Word>
            // deleteWrodObj: (text: string) => Promise<DbReturn>
            // getAllWords: () => Word[]
            // getNeedLearnList: () => Word[]
            // getAllAndNeedList: () => {allWords: Word[], needLearnWords: Word[], doneList:Word[]}
            // addWordToNextLevel: (text: string) => void
            // addWordToPreviousLevel: (text: string) => void
            // importWordList: (list:Word[]) => void
            // minimizeDbSize: Function
            // getUtoolsSetting: () => UtoolState
            // setUtoolsSetting: (setting: Partial<UtoolState>) => void
            // getAppVersionFromDb: () => {version:string}
            // setAppVerson: (verson:string) => void
            // updateWordTranslate: (word:string, explain: string[]) => void

        }

    }
}

/**
 * 平台标识（由 Vite define 注入）
 * 可选值: 'utools' | 'electron' | 'web' | 'mp-weixin' | 'app-android' | 'app-ios'
 */
declare const __PLATFORM__: string

/**
 * 商店构建标识（由 Vite define 注入，仅 build:store 时为 true）
 * true 时：剥离内置密钥、下架 Bing 网页版翻译（uTools 商店审核合规要求）
 */
declare const __STORE_BUILD__: boolean



