// @vitest-environment jsdom
/**
 * 快捷键设置（ShortcutSection.vue）交互测试：
 * 生效表渲染、总开关停用提示、点击捕获单字母改键、同作用域撞键与危险键拦截、
 * 单项启用/禁用、按作用域与全部恢复默认。
 */
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {nextTick} from 'vue'
import {flushPromises, mount} from '@vue/test-utils'
import {createPinia, setActivePinia} from 'pinia'
import ElementPlus, {ElMessage} from 'element-plus'
import ShortcutSection from './ShortcutSection.vue'
import {useWordsStore} from '@/stores/words'
import {SHORTCUTS_STORAGE_KEY} from '@/utils/shortcuts'

const platformState = vi.hoisted(() => ({ electron: false }))
vi.mock('@/adapters/platform', () => ({
  isUtools: () => false,
  isElectron: () => platformState.electron,
  isWeb: () => !platformState.electron,
}))
vi.mock('@/utils/user-set-db-util.ts', () => ({
  getSetDb: vi.fn(() => ({_id: 'user-set', shortcutEnabled: false})),
  addAndUpdateSetDb: vi.fn(async () => ({ok: true})),
}))
vi.mock('@/utils/wordbank-manager.ts', () => ({
  getAllWordBanks: vi.fn(async () => []),
  getCurrentWordBankId: vi.fn(async () => 'default'),
  setCurrentWordBankId: vi.fn(),
  getWordBank: vi.fn(),
  saveWordBank: vi.fn(),
  updateWordInBankChunk: vi.fn(async () => true),
}))
vi.mock('@/utils/app-bg-db.ts', () => ({
  getAppBgImage: vi.fn(() => ''),
  saveAppBgImage: vi.fn(async () => true),
  removeAppBgImage: vi.fn(),
}))
vi.mock('@/utils/translation-api', () => ({
  translateWithPlatform: vi.fn(),
  translateBatchWithPlatform: vi.fn(),
}))

const collapseStubs = {
  ElCollapse: {template: '<div class="collapse-stub"><slot /></div>'},
  ElCollapseItem: {template: '<div class="collapse-item-stub"><slot /></div>'},
}

function mountSection(initial: {shortcutEnabled?: boolean; shortcutBindings?: Record<string, string>} = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useWordsStore(pinia)
  store.shortcutEnabled = initial.shortcutEnabled ?? true
  store.shortcutBindings = {...(initial.shortcutBindings ?? {})}

  const wrapper = mount(ShortcutSection, {
    attachTo: document.body,
    global: {
      plugins: [pinia, ElementPlus],
      stubs: collapseStubs,
    },
  })
  return {wrapper, store}
}

const groupOf = (wrapper: ReturnType<typeof mount>, title: string) =>
  wrapper.findAll('.shortcut-group').find(g => g.find('.group-title').text() === title)!

const rowOf = (group: ReturnType<typeof groupOf>, label: string) =>
  group.findAll('.shortcut-row:not(.shortcut-row-head)').find(r => r.find('.col-label').text().includes(label))!

const pressCapture = (el: Element, key: string, init: KeyboardEventInit = {}) => {
  el.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true, ...init}))
}

describe('ShortcutSection.vue 快捷键自定义', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as any)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as any)
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('总开关关闭时显示「快捷键当前已停用」提示，开启后隐藏', async () => {
    const {wrapper, store} = mountSection({shortcutEnabled: false})
    const alert = wrapper.find('.shortcut-disabled-alert')
    expect(alert.exists()).toBe(true)
    expect(alert.text()).toContain('快捷键当前已停用')

    store.setShortcutEnabled(true)
    await nextTick()
    expect(wrapper.find('.shortcut-disabled-alert').exists()).toBe(false)
    wrapper.unmount()
  })

  it('自定义入口标题与引导文案清晰，折叠面板默认不展开', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useWordsStore(pinia)
    store.shortcutEnabled = true
    const wrapper = mount(ShortcutSection, {
      attachTo: document.body,
      global: {plugins: [pinia, ElementPlus]},
    })
    await nextTick()

    const header = wrapper.find('.el-collapse-item__header')
    expect(header.text()).toContain('快捷键一览与自定义')
    expect(header.attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('.el-collapse-item__wrap').isVisible()).toBe(false)

    const note = wrapper.find('.scope-note').text()
    expect(note).toContain('专注窗口内的快捷键独立生效，见下方「专注模式」分组')
    expect(note).toContain('展开下方「快捷键一览与自定义」可自定义键位、单独停用某个快捷键')
    expect(note).not.toContain('Shift+R/F/P/T')
    wrapper.unmount()
  })

  it('从生效配置渲染默认键位与用户覆盖（含禁用项）', () => {
    const {wrapper} = mountSection({shortcutBindings: {'list.remember': 'r', 'list.play': ''}})
    const listGroup = groupOf(wrapper, '列表模式')
    expect(rowOf(listGroup, '记得选中单词').find('.binding-button').text()).toBe('R')
    expect(rowOf(listGroup, '选中单词发音').find('.binding-button').text()).toBe('未设置')
    expect(rowOf(listGroup, '忘记选中单词').find('.binding-button').text()).toBe('Shift + F')
    expect(rowOf(listGroup, '记得选中单词').find('.modified-tag').exists()).toBe(true)
    // 单项停用（空字符串覆盖）不显示「已自定义」标签
    expect(rowOf(listGroup, '选中单词发音').find('.modified-tag').exists()).toBe(false)
    wrapper.unmount()
  })

  it('点击键位进入捕获：纯修饰键等待，单字母立即生效并写入 sr-shortcuts', async () => {
    const {wrapper, store} = mountSection()
    const row = rowOf(groupOf(wrapper, '列表模式'), '记得选中单词')

    await row.find('.binding-button').trigger('click')
    await nextTick()
    const capture = row.find('.binding-capture')
    expect(capture.exists()).toBe(true)
    expect(document.activeElement).toBe(capture.element)

    pressCapture(capture.element, 'Shift', {shiftKey: true})
    await nextTick()
    expect(row.find('.binding-capture').exists()).toBe(true)

    pressCapture(capture.element, 'r')
    await nextTick()
    expect(store.shortcutBindings['list.remember']).toBe('r')
    expect(row.find('.binding-button').text()).toBe('R')
    const saved = JSON.parse(localStorage.getItem(SHORTCUTS_STORAGE_KEY)!)
    expect(saved.version).toBe(1)
    expect(saved.bindings['list.remember']).toBe('r')
    wrapper.unmount()
  })

  it('同作用域撞键拒绝并提示占用者；跨作用域同键允许', async () => {
    const {wrapper, store} = mountSection()
    const listGroup = groupOf(wrapper, '列表模式')
    const row = rowOf(listGroup, '记得选中单词')

    await row.find('.binding-button').trigger('click')
    await nextTick()
    pressCapture(row.find('.binding-capture').element, 'F', {shiftKey: true})
    await nextTick()

    expect(ElMessage.warning).toHaveBeenCalledWith(expect.stringContaining('忘记选中单词'))
    expect(store.effectiveShortcutBindings['list.remember']).toBe('shift+r')
    expect(row.find('.binding-capture').exists()).toBe(true)

    // 拼写模式播放发音绑定 Shift+P：与列表模式默认发音同键，但跨作用域不冲突
    const dictationRow = rowOf(groupOf(wrapper, '拼写模式'), '播放发音')
    await dictationRow.find('.binding-button').trigger('click')
    await nextTick()
    pressCapture(dictationRow.find('.binding-capture').element, 'P', {shiftKey: true})
    await nextTick()
    expect(store.effectiveShortcutBindings['dictation.play']).toBe('shift+p')
    wrapper.unmount()
  })

  it('拦截 ctrl+w / f5 等危险绑定', async () => {
    const {wrapper, store} = mountSection()
    const row = rowOf(groupOf(wrapper, '列表模式'), '记得选中单词')

    await row.find('.binding-button').trigger('click')
    await nextTick()
    pressCapture(row.find('.binding-capture').element, 'w', {ctrlKey: true})
    pressCapture(row.find('.binding-capture').element, 'F5')
    await nextTick()

    expect(vi.mocked(ElMessage.warning).mock.calls.length).toBe(2)
    expect(store.effectiveShortcutBindings['list.remember']).toBe('shift+r')
    expect(row.find('.binding-capture').exists()).toBe(true)
    wrapper.unmount()
  })

  it('单项开关禁用写入空字符串，重新启用恢复默认；自定义后停用再启用恢复自定义键位', async () => {
    const {wrapper, store} = mountSection()
    const listGroup = groupOf(wrapper, '列表模式')
    const row = rowOf(listGroup, '记得选中单词')

    await row.find('.el-switch').trigger('click')
    await nextTick()
    expect(store.effectiveShortcutBindings['list.remember']).toBe('')
    expect(row.find('.binding-button').text()).toBe('未设置')

    await row.find('.el-switch').trigger('click')
    await nextTick()
    expect(store.effectiveShortcutBindings['list.remember']).toBe('shift+r')

    store.setShortcutBinding('list.remember', 'r')
    await nextTick()
    await row.find('.el-switch').trigger('click')
    await nextTick()
    expect(store.effectiveShortcutBindings['list.remember']).toBe('')
    await row.find('.el-switch').trigger('click')
    await nextTick()
    expect(store.effectiveShortcutBindings['list.remember']).toBe('r')
    wrapper.unmount()
  })

  it('支持按作用域恢复默认与全部恢复默认', async () => {
    const {wrapper, store} = mountSection({
      shortcutBindings: {'list.remember': 'r', 'dictation.hint': 'h', 'focus.close': 'q'},
    })

    await groupOf(wrapper, '列表模式').find('.group-header .el-button').trigger('click')
    await nextTick()
    expect(store.effectiveShortcutBindings['list.remember']).toBe('shift+r')
    expect(store.effectiveShortcutBindings['dictation.hint']).toBe('h')
    expect(store.effectiveShortcutBindings['focus.close']).toBe('q')

    await wrapper.find('.customize-toolbar .el-button').trigger('click')
    await nextTick()
    expect(store.shortcutBindings).toEqual({})
    expect(store.effectiveShortcutBindings['dictation.hint']).toBe('shift+h')
    expect(store.effectiveShortcutBindings['focus.close']).toBe('escape')
    wrapper.unmount()
  })

  it('取消捕获不修改原键位', async () => {
    const {wrapper, store} = mountSection()
    const row = rowOf(groupOf(wrapper, '列表模式'), '记得选中单词')

    await row.find('.binding-button').trigger('click')
    await nextTick()
    await row.find('.capture-cancel').trigger('click')
    await nextTick()

    expect(row.find('.binding-capture').exists()).toBe(false)
    expect(row.find('.binding-button').text()).toBe('Shift + R')
    expect(store.shortcutBindings).toEqual({})
    wrapper.unmount()
  })

  it('挂载时 flushPromises 无未处理异常', async () => {
    const {wrapper} = mountSection()
    await flushPromises()
    expect(wrapper.findAll('.shortcut-row:not(.shortcut-row-head)')).toHaveLength(20)
    wrapper.unmount()
  })

  describe('Electron 全局快捷键', () => {
    afterEach(() => {
      platformState.electron = false
      delete (window as any).electronAPI
    })

    function mountElectron() {
      platformState.electron = true
      const setGlobalShortcut = vi.fn(async () => ({ok: true, failed: [] as any[]}))
      ;(window as any).electronAPI = {setGlobalShortcut}
      const mounted = mountSection()
      return {...mounted, setGlobalShortcut}
    }

    const globalRow = (wrapper: ReturnType<typeof mountSection>['wrapper'], label: string) =>
      wrapper.find('.global-shortcut-list')
        .findAll('.shortcut-row:not(.shortcut-row-head)')
        .find(r => r.find('.col-label').text().includes(label))!

    it('Electron 渲染 4 个可编辑全局快捷键行，Web 不渲染', () => {
      const {wrapper} = mountSection()
      expect(wrapper.find('.global-shortcut-list').exists()).toBe(false)
      wrapper.unmount()

      const electron = mountElectron()
      const rows = electron.wrapper.findAll('.global-shortcut-list .shortcut-row:not(.shortcut-row-head)')
      expect(rows).toHaveLength(4)
      expect(globalRow(electron.wrapper, '划词翻译').find('.binding-button').text()).toBe('Ctrl + Shift + T')
      expect(electron.wrapper.text()).toContain('必须包含 Ctrl / Alt / Cmd 修饰键')
      electron.wrapper.unmount()
    })

    it('捕获组合键后立即调用主进程并写入 store', async () => {
      const {wrapper, store, setGlobalShortcut} = mountElectron()
      const row = globalRow(wrapper, '划词翻译')

      await row.find('.binding-button').trigger('click')
      await nextTick()
      expect(row.find('.binding-capture').exists()).toBe(true)
      pressCapture(row.find('.binding-capture').element, 'k', {ctrlKey: true, altKey: true})
      await flushPromises()

      expect(store.globalShortcutBindings).toEqual({ 'quick-translate': 'ctrl+alt+k' })
      expect(setGlobalShortcut).toHaveBeenCalledWith(expect.objectContaining({'quick-translate': 'ctrl+alt+k'}))
      expect(row.find('.binding-button').text()).toBe('Ctrl + Alt + K')
      expect(ElMessage.success).toHaveBeenCalled()
      wrapper.unmount()
    })

    it('拦截无修饰键与 ctrl+w，不调用主进程', async () => {
      const {wrapper, store, setGlobalShortcut} = mountElectron()
      const row = globalRow(wrapper, '显示 / 隐藏主窗口')

      await row.find('.binding-button').trigger('click')
      await nextTick()
      pressCapture(row.find('.binding-capture').element, 'w')
      pressCapture(row.find('.binding-capture').element, 'w', {ctrlKey: true})
      await flushPromises()

      expect(vi.mocked(ElMessage.warning).mock.calls.length).toBe(2)
      expect(store.globalShortcutBindings).toEqual({})
      expect(setGlobalShortcut).not.toHaveBeenCalled()
      wrapper.unmount()
    })

    it('主进程注册失败时回滚显示并提示', async () => {
      platformState.electron = true
      const setGlobalShortcut = vi.fn(async () => ({
        ok: false,
        failed: [{action: 'quick-translate', accelerator: 'ctrl+alt+k'}],
      }))
      ;(window as any).electronAPI = {setGlobalShortcut}
      const {wrapper, store} = mountSection()
      const row = globalRow(wrapper, '划词翻译')

      await row.find('.binding-button').trigger('click')
      await nextTick()
      pressCapture(row.find('.binding-capture').element, 'k', {ctrlKey: true, altKey: true})
      await flushPromises()

      expect(store.globalShortcutBindings).toEqual({})
      expect(ElMessage.warning).toHaveBeenCalledWith(expect.stringContaining('已恢复原设置'))
      // 注册失败时保持捕获态便于直接重试，取消后显示回滚后的默认键位
      expect(row.find('.binding-capture').exists()).toBe(true)
      await row.find('.capture-cancel').trigger('click')
      await nextTick()
      expect(row.find('.binding-button').text()).toBe('Ctrl + Shift + T')
      wrapper.unmount()
    })

    it('单项开关停用写入空字符串，重新启用恢复默认键位', async () => {
      const {wrapper, store, setGlobalShortcut} = mountElectron()
      const row = globalRow(wrapper, '截图翻译')

      await row.find('.el-switch').trigger('click')
      await flushPromises()
      expect(store.globalShortcutBindings).toEqual({ 'screen-capture': '' })
      expect(row.find('.binding-button').text()).toBe('未设置')
      expect(row.find('.modified-tag').exists()).toBe(false)
      expect(setGlobalShortcut).toHaveBeenLastCalledWith(expect.objectContaining({'screen-capture': ''}))

      await row.find('.el-switch').trigger('click')
      await flushPromises()
      expect(store.globalShortcutBindings).toEqual({})
      expect(row.find('.binding-button').text()).toBe('Ctrl + Shift + S')
      wrapper.unmount()
    })
  })
})
