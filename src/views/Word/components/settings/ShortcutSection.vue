<template>
  <div>
    <!-- 主窗口快捷键总开关：只作用于主窗口单词列表与听写练习；专注窗口内快捷键独立生效，不受此开关控制 -->
    <div class="setting-item" style="margin-bottom: 4px;">
      <div class="content">主窗口列表/听写快捷键</div>
      <el-switch class="shorcut-desc"
                 v-model="wordsStore.shortcutEnabled"
                 inline-prompt
                 size="large"
                 active-text="开"
                 inactive-text="关"
                 @change="persistShortcut"
      />
    </div>
    <p class="scope-note">
      关闭后仅停用主窗口与听写的快捷键；专注窗口内的快捷键独立生效，见下方「专注模式」分组。展开下方「快捷键一览与自定义」可自定义键位、单独停用某个快捷键。
    </p>
    <el-alert
      v-if="!wordsStore.shortcutEnabled"
      class="shortcut-disabled-alert"
      title="快捷键当前已停用"
      description="主窗口列表与拼写模式的快捷键当前不会响应；专注窗口内的快捷键独立生效。"
      type="warning"
      :closable="false"
      show-icon
    />

    <!-- 全局唤起快捷键：uTools 走宿主设置；Electron 为应用内固定热键；Web 无全局能力 -->
    <template v-if="isUtoolsPlatform">
      <div class="titles">
        <div class="setting-item">
          <el-button type="info" @click="kuaijiejian(1)">划词快捷键</el-button>
          <el-button type="info" @click="kuaijiejian(3)">截图快捷键</el-button>
        </div>
      </div>
      <p class="scope-note">为 uTools 全局功能「划词添加 / 截图添加」设置唤起快捷键（在 uTools 设置中自定义）。</p>
    </template>
    <template v-else-if="isElectronPlatform">
      <h5 style="text-align:center; margin-top: 12px;">应用全局快捷键</h5>
      <div class="global-shortcut-list">
        <div class="shortcut-row shortcut-row-head">
          <span class="col-label">功能说明</span>
          <span class="col-binding">快捷键</span>
          <span class="col-switch">启用</span>
        </div>
        <div
          v-for="item in GLOBAL_SHORTCUT_ACTIONS"
          :key="`global.${item.id}`"
          class="shortcut-row"
          :class="{ 'is-disabled': !wordsStore.effectiveGlobalShortcutBindings[item.id] }"
        >
          <span class="col-label">
            <span>{{ item.label }}</span>
            <el-tag v-if="isGlobalModified(item.id)" size="small" type="info" effect="plain" class="modified-tag">
              已自定义
            </el-tag>
          </span>

          <div class="col-binding">
            <div
              v-if="capturingGlobalId === item.id"
              :ref="setCaptureRef"
              class="binding-capture"
              tabindex="0"
              role="button"
              aria-label="请按下新的全局快捷键"
              @keydown="onGlobalCaptureKeydown($event, item)"
              @blur="cancelGlobalCapture"
            >
              <span class="capture-text">请按键…</span>
              <span class="capture-cancel" @mousedown.prevent @click.stop="cancelGlobalCapture">取消</span>
            </div>
            <button
              v-else
              type="button"
              class="binding-button"
              :class="{ 'is-empty': !wordsStore.effectiveGlobalShortcutBindings[item.id] }"
              :title="`点击修改「${item.label}」全局快捷键`"
              @click="startGlobalCapture(item.id)"
            >
              {{ formatBinding(wordsStore.effectiveGlobalShortcutBindings[item.id]) }}
            </button>
          </div>

          <div class="col-switch">
            <el-switch
              :model-value="!!wordsStore.effectiveGlobalShortcutBindings[item.id]"
              size="small"
              :loading="globalShortcutBusyId === item.id"
              :aria-label="`启用/停用${item.label}`"
              @change="(val: string | number | boolean) => toggleGlobalAction(item, Boolean(val))"
            />
          </div>
        </div>
        <div class="customize-toolbar global-toolbar">
          <span class="customize-hint">必须包含 Ctrl / Alt / Cmd 修饰键；右侧开关可单独停用</span>
          <el-button size="small" text type="primary" @click="resetGlobalAll">全部恢复默认</el-button>
        </div>
      </div>
      <p class="scope-note">在任意程序中生效；修改后立即生效，注册失败会自动恢复原键位并提示。关闭主窗口会最小化到托盘，托盘菜单可退出应用。</p>
    </template>
    <p v-else class="scope-note">网页版仅在页面内使用快捷键；安装桌面版可使用全局唤醒、划词与截图快捷键。</p>

    <!-- 快捷键一览与自定义：从生效配置渲染，改键/禁用后立即反映 -->
    <el-collapse v-model="activeCollapse" class="shortcut-collapse">
      <el-collapse-item title="快捷键一览与自定义" name="shortcutList">
        <div class="content">
          <div class="customize-toolbar">
            <span class="customize-hint">点击键位后按下新快捷键（支持无修饰单字母键），右侧开关可单独停用</span>
            <el-button size="small" text type="primary" @click="resetAll">全部恢复默认</el-button>
          </div>

          <section v-for="group in shortcutGroups" :key="group.scope" class="shortcut-group">
            <div class="group-header">
              <div class="group-title-wrap">
                <h5 class="group-title">{{ group.title }}</h5>
                <span class="group-desc">{{ group.desc }}</span>
              </div>
              <el-button size="small" text @click="resetScope(group.scope)">恢复默认</el-button>
            </div>

            <div class="shortcut-row shortcut-row-head">
              <span class="col-label">功能说明</span>
              <span class="col-binding">快捷键</span>
              <span class="col-switch">启用</span>
            </div>

            <div
              v-for="item in group.actions"
              :key="item.id"
              class="shortcut-row"
              :class="{ 'is-disabled': !wordsStore.effectiveShortcutBindings[item.id] }"
            >
              <span class="col-label">
                <span>{{ item.label }}</span>
                <el-tag v-if="isModified(item.id)" size="small" type="info" effect="plain" class="modified-tag">
                  已自定义
                </el-tag>
              </span>

              <div class="col-binding">
                <div
                  v-if="capturingId === item.id"
                  :ref="setCaptureRef"
                  class="binding-capture"
                  tabindex="0"
                  role="button"
                  aria-label="请按下新快捷键"
                  @keydown="onCaptureKeydown($event, item)"
                  @blur="cancelCapture"
                >
                  <span class="capture-text">请按键…</span>
                  <span class="capture-cancel" @mousedown.prevent @click.stop="cancelCapture">取消</span>
                </div>
                <button
                  v-else
                  type="button"
                  class="binding-button"
                  :class="{ 'is-empty': !wordsStore.effectiveShortcutBindings[item.id] }"
                  :title="`点击修改「${item.label}」快捷键`"
                  @click="startCapture(item.id)"
                >
                  {{ formatBinding(wordsStore.effectiveShortcutBindings[item.id]) }}
                </button>
              </div>

              <div class="col-switch">
                <el-switch
                  :model-value="!!wordsStore.effectiveShortcutBindings[item.id]"
                  size="small"
                  :aria-label="`启用/禁用${item.label}`"
                  @change="(val: string | number | boolean) => toggleAction(item, Boolean(val))"
                />
              </div>
            </div>

            <p v-if="group.scope === 'list'" class="group-footnote">编辑释义时仍可按 Ctrl + Enter 保存。</p>
            <p v-else-if="group.scope === 'focus'" class="group-footnote">专注窗口独立读取此配置，不受上方主窗口总开关影响。</p>
          </section>
        </div>
      </el-collapse-item>
    </el-collapse>
  </div>
</template>

<script setup lang="ts">
import {nextTick, ref} from "vue";
import {ElMessage} from "element-plus";
import {isUtools, isElectron} from "@/adapters/platform";
import {useWordsStore} from "@/stores/words.ts";
import {
  SHORTCUT_ACTIONS,
  findShortcutConflict,
  formatBinding,
  normalizeBinding,
  validateShortcutBinding,
  type ShortcutActionDefinition,
  type ShortcutScope,
} from "@/utils/shortcuts";
import {
  GLOBAL_SHORTCUT_ACTIONS,
  findGlobalShortcutConflict,
  normalizeGlobalShortcutEvent,
  validateGlobalShortcutBinding,
  type GlobalShortcutActionDefinition,
} from "@/utils/global-shortcuts";

const wordsStore = useWordsStore();

const isUtoolsPlatform = isUtools();
const isElectronPlatform = isElectron();

const activeCollapse = ref<string[]>([]);
const capturingId = ref('');
const capturingGlobalId = ref('');
const globalShortcutBusyId = ref('');
const captureEl = ref<HTMLElement | null>(null);
// 单项停用后重新启用时，优先恢复本次会话内停用前的自定义键位
const lastActiveBindings = new Map<string, string>();
const lastActiveGlobalBindings = new Map<string, string>();

const shortcutGroups: Array<{ scope: ShortcutScope; title: string; desc: string; actions: ShortcutActionDefinition[] }> = [
  {
    scope: 'list',
    title: '列表模式',
    desc: '作用于单词列表当前词，输入态与弹窗打开时不触发',
    actions: SHORTCUT_ACTIONS.filter(item => item.scope === 'list'),
  },
  {
    scope: 'dictation',
    title: '拼写模式',
    desc: '作用于听写练习页，拼写输入框内无修饰键的普通按键优先用于打字',
    actions: SHORTCUT_ACTIONS.filter(item => item.scope === 'dictation'),
  },
  {
    scope: 'focus',
    title: '专注模式',
    desc: '作用于专注悬浮窗，独立生效',
    actions: SHORTCUT_ACTIONS.filter(item => item.scope === 'focus'),
  },
];

const persistShortcut = () => {
  wordsStore.setShortcutEnabled(wordsStore.shortcutEnabled)
}

const kuaijiejian = (type: number) => {
  const utoolsApi = (window as any).utools;
  if (!isUtools() || !utoolsApi?.redirectHotKeySetting) return;
  if (type == 1) {
    utoolsApi.redirectHotKeySetting("划词添加", true);
  }
  if (type == 3) {
    utoolsApi.redirectHotKeySetting("截图添加", true)
  }
}

const isModified = (actionId: string) => {
  const binding = wordsStore.shortcutBindings[actionId];
  return Object.prototype.hasOwnProperty.call(wordsStore.shortcutBindings, actionId) && binding !== '';
};

const setCaptureRef = (el: Element | any) => {
  captureEl.value = (el as HTMLElement | null) ?? null;
};

const startCapture = async (actionId: string) => {
  capturingGlobalId.value = '';
  capturingId.value = actionId;
  await nextTick();
  captureEl.value?.focus();
};

const cancelCapture = () => {
  capturingId.value = '';
  captureEl.value = null;
};

const startGlobalCapture = async (actionId: string) => {
  capturingId.value = '';
  capturingGlobalId.value = actionId;
  await nextTick();
  captureEl.value?.focus();
};

const cancelGlobalCapture = () => {
  capturingGlobalId.value = '';
  captureEl.value = null;
};

const isGlobalModified = (actionId: string) => {
  const binding = wordsStore.globalShortcutBindings[actionId];
  return Object.prototype.hasOwnProperty.call(wordsStore.globalShortcutBindings, actionId) && binding !== '';
};

const onGlobalCaptureKeydown = async (event: KeyboardEvent, item: GlobalShortcutActionDefinition) => {
  if (event.key === 'Tab') return;
  event.preventDefault();
  event.stopPropagation();
  if (event.isComposing) return;

  const binding = normalizeGlobalShortcutEvent(event);
  if (!binding) return;

  const check = validateGlobalShortcutBinding(binding);
  if (!check.valid) {
    ElMessage.warning(check.reason);
    return;
  }

  const conflict = findGlobalShortcutConflict(wordsStore.effectiveGlobalShortcutBindings, check.binding, item.id);
  if (conflict) {
    ElMessage.warning(`「${formatBinding(check.binding)}」已被全局功能「${conflict.label}」占用，请换一个键位`);
    return;
  }

  globalShortcutBusyId.value = item.id;
  try {
    const result = await wordsStore.setGlobalShortcutBinding(item.id, check.binding);
    if (!result.ok) {
      ElMessage.warning(result.message || '全局快捷键设置失败');
      return;
    }
    lastActiveGlobalBindings.set(item.id, check.binding);
    ElMessage.success(`「${item.label}」全局快捷键已设为 ${formatBinding(check.binding)}`);
    cancelGlobalCapture();
  } finally {
    globalShortcutBusyId.value = '';
  }
};

const toggleGlobalAction = async (item: GlobalShortcutActionDefinition, enabled: boolean) => {
  const current = wordsStore.effectiveGlobalShortcutBindings[item.id];
  const target = enabled
    ? (lastActiveGlobalBindings.get(item.id) || item.defaultBinding)
    : '';
  if (!enabled && current) lastActiveGlobalBindings.set(item.id, current);

  globalShortcutBusyId.value = item.id;
  try {
    const result = await wordsStore.setGlobalShortcutBinding(item.id, target);
    if (!result.ok) {
      ElMessage.warning(result.message || (enabled ? '启用失败' : '停用失败'));
    }
  } finally {
    globalShortcutBusyId.value = '';
  }
};

const resetGlobalAll = async () => {
  globalShortcutBusyId.value = 'all';
  try {
    const result = await wordsStore.resetGlobalShortcutBindings();
    if (!result.ok) {
      ElMessage.warning(result.message || '恢复默认全局快捷键失败');
      return;
    }
    lastActiveGlobalBindings.clear();
    ElMessage.success('已恢复全部默认全局快捷键');
  } finally {
    globalShortcutBusyId.value = '';
  }
};

const onCaptureKeydown = (event: KeyboardEvent, item: ShortcutActionDefinition) => {
  // Tab 用于移出焦点（blur 自动取消捕获），不劫持键盘导航
  if (event.key === 'Tab') return;
  event.preventDefault();
  event.stopPropagation();
  if (event.isComposing) return;

  const binding = normalizeBinding(event);
  // 仅按下修饰键时继续等待主键
  if (!binding) return;

  const check = validateShortcutBinding(binding);
  if (!check.valid) {
    ElMessage.warning(check.reason);
    return;
  }

  const conflict = findShortcutConflict(wordsStore.effectiveShortcutBindings, item.scope, check.binding, item.id);
  if (conflict) {
    ElMessage.warning(`「${formatBinding(check.binding)}」已被同作用域的「${conflict.label}」占用，请换一个键位`);
    return;
  }

  const result = wordsStore.setShortcutBinding(item.id, check.binding);
  if (!result.ok) {
    ElMessage.warning(result.message || '快捷键设置失败');
    return;
  }
  lastActiveBindings.set(item.id, check.binding);
  ElMessage.success(`「${item.label}」已设为 ${formatBinding(check.binding)}`);
  cancelCapture();
};

const toggleAction = (item: ShortcutActionDefinition, enabled: boolean) => {
  const current = wordsStore.effectiveShortcutBindings[item.id];
  if (!enabled) {
    if (current) lastActiveBindings.set(item.id, current);
    wordsStore.setShortcutBinding(item.id, '');
    return;
  }
  const target = lastActiveBindings.get(item.id) || item.defaultBinding;
  const result = wordsStore.setShortcutBinding(item.id, target);
  if (!result.ok) {
    ElMessage.warning(result.message || '启用失败');
  }
};

const resetScope = (scope: ShortcutScope) => {
  wordsStore.resetShortcutBindings(scope);
  ElMessage.success(`已恢复「${shortcutGroups.find(g => g.scope === scope)?.title}」默认快捷键`);
};

const resetAll = () => {
  wordsStore.resetShortcutBindings();
  ElMessage.success('已恢复全部默认快捷键');
};
</script>

<style scoped lang="scss">
.scope-note {
  margin: 0 20px 10px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--utools-text-tertiary);
}

.shortcut-disabled-alert {
  margin: 0 20px 12px;
  width: auto;

  :deep(.el-alert__title) {
    font-size: 13px;
  }

  :deep(.el-alert__description) {
    font-size: 12px;
  }
}

/* 总开关行：不在 .titles 内，需独立的两端对齐布局（.titles 内的按钮组保持原有居中样式） */
.setting-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 0 20px;
  box-sizing: border-box;

  .content {
    padding: 0;
  }
}

.titles {
  .setting-item {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 0 20px;
    box-sizing: border-box;
  }
}

.content {
  padding: 0 20px;
  color: var(--utools-text-secondary);
  font-size: 12px;

  .titles {
    display: flex;
    justify-content: space-between;
    font-weight: bold;
    color: var(--utools-text-primary);
  }

  .shorcut-desc {
    margin-top: 10px;
    font-size: 12px;
    font-weight: 400;
    color: var(--utools-text-secondary);
  }
}

.shortcut-collapse {
  border-top: none;

  :deep(.el-collapse-item__header) {
    box-sizing: border-box;
    padding: 0 10px;
    color: var(--utools-text-primary);
  }

  :deep(.el-collapse-item__content) {
    padding-bottom: 12px;
  }
}

.customize-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;

  .customize-hint {
    font-size: 12px;
    line-height: 1.5;
    color: var(--utools-text-tertiary);
  }
}

/* Electron 全局快捷键：与折叠区内的页内快捷键行共用视觉样式，仅补水平留白 */
.global-shortcut-list {
  margin: 0 20px;
}

.global-toolbar {
  margin: 6px 0 0;
}

.shortcut-group {
  margin-top: 14px;

  .group-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 4px;

    .group-title-wrap {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .group-title {
      margin: 0;
      font-size: 13px;
      font-weight: 600;
      color: var(--utools-text-primary);
    }

    .group-desc {
      font-size: 11px;
      color: var(--utools-text-tertiary);
    }
  }

  .group-footnote {
    margin: 6px 0 0;
    font-size: 11px;
    color: var(--utools-text-tertiary);
  }
}

.shortcut-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 132px 44px;
  align-items: center;
  gap: 10px;
  padding: 5px 0;
  border-bottom: 1px dashed var(--utools-border-divider);

  &:last-of-type {
    border-bottom: none;
  }

  &.is-disabled .col-label {
    color: var(--utools-text-tertiary);
  }

  .col-label {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
    font-size: 12px;
    color: var(--utools-text-secondary);

    .modified-tag {
      transform: scale(0.9);
      transform-origin: left center;
    }
  }

  .col-binding {
    display: flex;
    justify-content: flex-end;
  }

  .col-switch {
    display: flex;
    justify-content: flex-end;
  }
}

.shortcut-row-head {
  padding: 4px 0;
  border-bottom: 1px solid var(--utools-border-primary);
  font-weight: 600;
  color: var(--utools-text-primary);

  .col-binding,
  .col-switch {
    justify-content: flex-end;
    font-size: 12px;
  }
}

.binding-button,
.binding-capture {
  box-sizing: border-box;
  width: 100%;
  min-height: 26px;
  padding: 2px 8px;
  border: 1px solid var(--utools-border-primary);
  border-radius: 4px;
  background: var(--utools-bg-input);
  color: var(--utools-text-primary);
  font-size: 12px;
  line-height: 1.4;
  text-align: center;
  cursor: pointer;
  transition: border-color 0.15s, background-color 0.15s;

  &:hover,
  &:focus-visible {
    border-color: var(--utools-primary);
    outline: none;
  }

  &.is-empty {
    color: var(--utools-text-tertiary);
    background: var(--utools-bg-tertiary);
  }
}

.binding-capture {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  border-color: var(--utools-primary);
  background: var(--utools-primary-light);
  cursor: default;

  .capture-text {
    flex: 1;
    color: var(--utools-primary);
    font-weight: 500;
  }

  .capture-cancel {
    color: var(--utools-text-tertiary);
    cursor: pointer;

    &:hover {
      color: var(--utools-primary);
    }
  }
}
</style>
