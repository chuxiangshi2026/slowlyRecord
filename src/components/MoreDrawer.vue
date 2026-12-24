<template>
  <el-drawer
      v-model="visible"
      direction="btt"
      size="62%"
      :with-header="false"
      class="more-drawer"
  >
    <!-- 导入/导出 二级面板 -->
    <template v-if="ioPanel !== 'none'">
      <div class="drawer-title" @click="ioPanel = 'none'">
        <span class="back-link">‹ 返回</span>
        导入 / 导出
      </div>
      <div :class="['d-item', { disabled: importDisabled }]" @click="onImportCommand('importJson')">
        <span>JSON 导入</span>
        <small v-if="importDisabled">仅「待复习」模式可用</small>
      </div>
      <div :class="['d-item', { disabled: importDisabled }]" @click="onImportCommand('importText')">
        <span>TXT / CSV 导入</span>
        <small v-if="importDisabled">仅「待复习」模式可用</small>
      </div>
      <div :class="['d-item', { disabled: importDisabled }]" @click="onImportCommand('importFromWordBank')">
        <span>从内置词库导入</span>
        <small v-if="importDisabled">仅「待复习」模式可用</small>
      </div>
      <div class="d-item" @click="onExportCommand('exportJson')"><span>导出 JSON</span></div>
      <div class="d-item" @click="onExportCommand('exportText')"><span>导出 TXT</span></div>
      <div class="d-item" @click="onExportCommand('exportAnki')"><span>导出 Anki CSV</span></div>
      <div class="d-item pdf-export-item">
        <span>导出 PDF<small class="pdf-export-sub">当前筛选的单词</small></span>
        <PdfExportButton
            :disabled="wordsStore.count === 0"
            tooltip="导出 PDF 选项"
            @export="onPdfExport"
        />
      </div>
    </template>

    <!-- 主面板 -->
    <template v-else>
      <h4>记忆训练</h4>
      <div class="d-item" @click="go('word', '/word')">
        <span>📝 单词</span>
        <small>{{ wordSummary }}</small>
      </div>
      <div v-for="item in memoryItems" :key="item.key" class="d-item" @click="go(item.key, item.path)">
        <span>{{ item.label }}</span>
        <small>{{ item.summary }}</small>
      </div>

      <h4>工具与评估</h4>
      <div v-if="isElectronEnv" class="d-item" data-testid="open-dictation-window" @click="openDictationWindow">
        <span>🎧 独立听写窗</span>
        <small>置顶悬浮 · 听写练习</small>
      </div>
      <div class="d-item" data-testid="open-ai-assistant-menu" @click="openAiAssistant">
        <span>✨ AI 助手</span>
        <small>{{ aiMenuDescription }}</small>
      </div>
      <div v-for="item in toolItems" :key="item.key" class="d-item" @click="go(item.key, item.path)">
        <span>{{ item.label }}</span>
        <small>{{ item.summary }}</small>
      </div>

      <h4>辅助</h4>
      <div class="d-item" @click="go('letter-memory', '/letter-memory')"><span>🔤 字母映射</span></div>
      <div class="d-item" @click="go('phonetic-memory', '/phonetic-memory')"><span>🎵 音标学习</span></div>
      <div class="d-item" @click="go('shortcut-memory', '/shortcut-memory')"><span>⌨️ 快捷键记忆</span></div>

      <h4>数据</h4>
      <div class="d-item" @click="openImportExportPanel">
        <span>📥 导入 / 📤 导出</span>
        <small v-if="importDisabled">导入仅「待复习」模式可用</small>
      </div>
      <div class="d-item" @click="onSync"><span>☁️ 同步与备份</span></div>
      <div class="d-item" @click="onSettings"><span>⚙️ 设置</span><small>翻译引擎 · API Key · 快捷键</small></div>
    </template>
  </el-drawer>
  <AiAssistantDialog v-model="aiAssistantVisible" @open-settings="openAiModelSettings" />
</template>

<script setup lang="ts">
import {computed, nextTick, onMounted, ref, watch} from 'vue';
import {useRouter, useRoute} from 'vue-router';
import {useNumberMemoryStore} from '@/stores/numberMemory';
import {useTextMemoryStore} from '@/stores/textMemory';
import {useSentencesStore} from '@/stores/sentences';
import {useMemoryStore} from '@/stores/memory';
import {useWordsStore} from '@/stores/words';
import {useUiStore} from '@/stores/ui';
import {getDbStorage} from '@/adapters/db';
import {isElectron} from '@/adapters/platform';
import {WORD_BOOK_ENABLED} from '@/constants';
import AiAssistantDialog from '@/components/AiAssistantDialog.vue';
import PdfExportButton from '@/components/PdfExportButton.vue';

const props = defineProps<{
  modelValue: boolean;
  /** 已复习/已记完模式下禁用导入（与原工具栏导入下拉一致） */
  importDisabled?: boolean;
}>();

function onPdfExport(mode: 'none' | 'footer' | 'full') {
  onExportCommand(`exportPdf:${mode}`);
}

const emit = defineEmits<{
  (e: 'update:modelValue', v: boolean): void;
  (e: 'importCommand', cmd: string): void;
  (e: 'exportCommand', cmd: string): void;
  (e: 'sync'): void;
  (e: 'settings'): void;
}>();

const router = useRouter();
const route = useRoute();
const uiStore = useUiStore();
const ioPanel = ref<'none' | 'io'>('none');

// ===== 「更多」菜单使用频率排序（P2） =====
const USAGE_KEY = 'slowlyrecord_more_usage';
const usageCounts = ref<Record<string, number>>({});

function loadUsage() {
  try {
    const raw = getDbStorage().getItem(USAGE_KEY);
    usageCounts.value = raw && typeof raw === 'object' ? raw : {};
  } catch {
    usageCounts.value = {};
  }
}

function recordUsage(key: string) {
  const next = {...usageCounts.value, [key]: (usageCounts.value[key] || 0) + 1};
  usageCounts.value = next;
  try {
    getDbStorage().setItem(USAGE_KEY, next);
  } catch { /* 忽略：存储不可用不影响跳转 */ }
}

/** 按使用频率降序排序（未用过的保持原顺序） */
function sortByUsage<T extends {key: string}>(list: T[]): T[] {
  return [...list].sort((a, b) => (usageCounts.value[b.key] || 0) - (usageCounts.value[a.key] || 0));
}

const numberMemoryStore = useNumberMemoryStore();
const textMemoryStore = useTextMemoryStore();
const sentencesStore = useSentencesStore();
const memoryStore = useMemoryStore();
const wordsStore = useWordsStore();

const visible = computed({
  get: () => props.modelValue,
  set: (v) => {
    emit('update:modelValue', v);
    if (!v) ioPanel.value = 'none';
  },
});

// B5 修复：抽屉每次打开回到顶部，避免 Element Plus 复用 DOM 导致保留上次滚动位置
watch(visible, async (v) => {
  if (!v) return;
  await nextTick();
  const resetScroll = () => {
    const body = document.querySelector('.more-drawer .el-drawer__body');
    if (body) body.scrollTop = 0;
  };
  resetScroll();
  setTimeout(resetScroll, 380); // 滑入动画结束后再复位一次
});

const close = () => { visible.value = false; };

const go = (key: string, path: string) => {
  recordUsage(key);
  close();
  // 已在目标页时只收起菜单，避免带新 from 参数重复跳转导致弹窗/页面无意义重渲染
  if (route.path === path) return;
  // 单词页依赖 wordsStore.words，若未预载（如从文本页直接跳转）则先加载
  if (path === '/word' && wordsStore.count === 0) {
    wordsStore.initWordBankInfo().then(() => wordsStore.listWords()).catch(() => {});
  }
  // from 只记页面路径（不带 query），防止每次菜单跳转都嵌套一层旧 from 参数无限膨胀
  router.push({ path, query: { from: route.path } });
};

const openImportExportPanel = () => {
  ioPanel.value = 'io';
};

const onImportCommand = (cmd: string) => {
  if (props.importDisabled) return;
  close();
  emit('importCommand', cmd);
};

const onExportCommand = (cmd: string) => {
  close();
  emit('exportCommand', cmd);
};

const onSync = () => {
  close();
  emit('sync');
};

const onSettings = () => {
  close();
  emit('settings');
};

const openAiModelSettings = () => {
  aiAssistantVisible.value = false;
  close();
  uiStore.openSettingsDrawer('apikey');
};

// 状态摘要
const wordSummary = computed(() => {
  const due = wordsStore.forgetCount ?? 0;
  if (due > 0) return `⏰ ${due} 词待复习`;
  const total = wordsStore.count ?? 0;
  return total > 0 ? `共 ${total} 词` : '';
});

const numberMemorySummary = computed(() => {
  const due = numberMemoryStore.dueEntries?.length ?? 0;
  if (due > 0) return `⏰ ${due} 条到期`;
  const count = numberMemoryStore.associationCount ?? 0;
  return count > 0 ? `已配置 ${count} 条映射` : '';
});

const textMemorySummary = computed(() => {
  const total = textMemoryStore.totalArticles ?? 0;
  return total > 0 ? `已收集 ${total} 篇` : '';
});

const sentencesSummary = computed(() => {
  const count = sentencesStore.sentences?.length ?? 0;
  return count > 0 ? `已收集 ${count} 句` : '';
});

const memoryTestSummary = computed(() => {
  const total = memoryStore.totalTests ?? 0;
  return total > 0 ? `已完成 ${total} 次` : '';
});

// 记忆训练菜单固定顺序（单词单独在前面）：
// 词集 → 知识库 → 文本记忆 → 记忆宫殿 → 数字记忆 → 句子库
const memoryItems = computed(() => [
  {key: 'word-book', label: '🗂️ 词集', summary: '', path: '/word-book'},
  {key: 'knowledge-memory', label: '📚 知识库', summary: '', path: '/knowledge-memory'},
  {key: 'text-memory', label: '📜 文本记忆', summary: textMemorySummary.value, path: '/text-memory'},
  {key: 'memory-palace', label: '🏛️ 记忆宫殿', summary: '', path: '/memory-palace'},
  {key: 'number-memory', label: '🔢 数字记忆', summary: numberMemorySummary.value, path: '/number-memory'},
  {key: 'sentences', label: '📖 句子库', summary: sentencesSummary.value, path: '/sentences'},
].filter(item => WORD_BOOK_ENABLED || item.key !== 'word-book'));

const isElectronEnv = isElectron();
const aiMenuDescription = computed(() => {
  if (!wordsStore.aiAssistantProvider) return '先选择模型，再开始对话';
  if (wordsStore.aiAssistantProvider === 'utoolsai') return '宿主 uTools AI 对话与慢记工具';
  return '当前模型对话，支持工具调用时可直接执行慢记工具';
});
const aiAssistantVisible = ref(false);

function openAiAssistant() {
  recordUsage('ai-assistant');
  close();
  aiAssistantVisible.value = true;
}

function openDictationWindow() {
  close();
  router.push({path: '/word', query: {openFocus: '1', focusMode: 'dictation', from: route.fullPath}});
}

const toolItems = computed(() => sortByUsage([
  {key: 'translate', label: '⚡ 快速翻译', summary: '', path: '/translate'},
  {key: 'memory', label: '🧪 记忆力测试', summary: memoryTestSummary.value, path: '/memory'},
  {key: 'physics-lab', label: '🧪 科学实验室', summary: '自由实验与电路闯关', path: '/physics-lab'},
  {key: 'knowledge-quiz', label: '🎯 知识闯关', summary: '五类知识闯关与错题回炉', path: '/knowledge-quiz'},
]));

onMounted(async () => {
  loadUsage();
  // 静默预加载各模块状态，用于抽屉摘要展示
  try {
    numberMemoryStore.loadAssociations();
    await numberMemoryStore.loadEntries();
  } catch (e) { /* ignore */ }
  try {
    await textMemoryStore.loadArticles();
  } catch (e) { /* ignore */ }
  try {
    await sentencesStore.load();
  } catch (e) { /* ignore */ }
  // 单词摘要：words 为空且不在单词页时才预载，避免覆盖单词页自身状态
  if (wordsStore.count === 0 && route.path !== '/word') {
    try {
      await wordsStore.initWordBankInfo();
      await wordsStore.listWords();
    } catch (e) { /* ignore */ }
  }
});
</script>

<style lang="scss">
/* 抽屉内容样式（非 scoped：el-drawer 挂载在 body 下） */
.more-drawer {
  .el-drawer__body {
    padding: 14px 18px 20px;
    background: var(--utools-bg-tertiary);
  }

  h4 {
    font-size: 13px;
    color: var(--utools-text-tertiary);
    margin: 12px 0 6px;
    font-weight: 500;
  }

  .drawer-title {
    font-size: 14px;
    font-weight: 600;
    color: var(--utools-text-primary);
    margin-bottom: 10px;
    cursor: pointer;

    .back-link {
      color: var(--utools-primary);
      margin-right: 10px;
      font-weight: 400;
    }
  }

  .d-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: var(--utools-bg-card);
    border-radius: 10px;
    padding: 12px 14px;
    margin-bottom: 8px;
    font-size: 14px;
    color: var(--utools-text-primary);
    cursor: pointer;

    &:hover {
      background: var(--utools-bg-hover);
    }

    &.disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    small {
      color: var(--utools-text-tertiary);
      font-size: 12px;
    }
  }
}

.pdf-export-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.pdf-export-sub {
  margin-left: 8px;
  color: var(--utools-text-tertiary);
  font-size: 11px;
}
</style>
