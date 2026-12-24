<template>

  <!--ref="root"-->
  <div class="list-item" :class="[{ 'shortcut-enabled': wordsStore.shortcutEnabled, 'is-current': isCurrent }, densityClass]"
       ref="itemRef" :data-word="cleanWordText" tabindex="0" @click="onClick">

    <p class="word">
      <!-- 彩色词根词缀显示，词组保留原始空格；悬停看全文/词根详情（原生 title 字号不可调，改用 el-tooltip） -->
      <el-tooltip effect="dark" placement="top" popper-class="word-title-tip"
                  :disabled="!wordTitleTip" :content="wordTitleTip">
        <span v-if="isPhraseWord" class="word-components">{{ word.text }}</span>
        <span v-else class="word-components">
          <span
              v-for="(comp, index) in wordComponents"
              :key="index"
              :class="getComponentClass(comp.type)"
          >
            {{ comp.text }}
          </span>
        </span>
      </el-tooltip>
      <span class="phonetic">{{ displayPhonetic }}</span>
      <el-tooltip v-if="aiAssistantEnabled" class="box-item" effect="dark" content="AI 学这个词" placement="top" popper-class="small-tooltip">
        <el-icon class="letter-memory-action iconHover" @click.stop="openAiTutor"><MagicStick /></el-icon>
      </el-tooltip>
      <span v-if="word.freq" class="word-freq" :title="`词频排名 ${word.freq}（数字越小越常用）`">#{{ word.freq }}</span>
    </p>
    <div class="level">
      <el-tooltip class="box-item" effect="dark" :content="levelTooltip" placement="top" popper-class="small-tooltip">
        <i :class="`iconfont icon-level-${word.level}`"></i>
      </el-tooltip>
    </div>
    <div class="operate">
      <div class="operate-group">
        <el-tooltip class="box-item" effect="dark" content="播放" placement="top" popper-class="small-tooltip">
          <i class="iconfont icon-player iconHover" @click.stop="play"/>
        </el-tooltip>
        <el-tooltip class="box-item" effect="dark" content="释义" placement="top" popper-class="small-tooltip">
          <i class="iconfont icon-translate iconHover" @click="translation()"/>
        </el-tooltip>
      </div>
      <div class="operate-group">
        <el-tooltip class="box-item" effect="dark" content="认识（答对，按记忆牢固度升级）" placement="top" popper-class="small-tooltip">
          <i class="iconfont icon-check iconHover" @click="remember" :class="{ disabled: disableActions!=0 }"></i>
        </el-tooltip>
        <el-tooltip class="box-item" effect="dark" content="忘记（答错，等级降 4 级，最低 1 级）" placement="top" popper-class="small-tooltip">
          <i class="iconfont icon-close iconHover" @click="forget"
             :class="{ disabled: disableActions==1||disableActions==3}"></i>
        </el-tooltip>
        <el-tooltip class="box-item" effect="dark" content="已记完（直接标记为记住，不再参与复习）" placement="top" popper-class="small-tooltip">
          <i class="iconfont icon-lock iconHover" @click="remembered" :class="{ disabled: disableActions!=0 }"></i>
        </el-tooltip>
        <el-tooltip class="box-item" effect="dark" content="删除"
                    placement="top" popper-class="small-tooltip">
          <i class="iconfont icon-delete iconHover" @click="deleteWord" :class="{ disabled: disableActions==1 }"></i>
        </el-tooltip>
      </div>
    </div>
    <div>
      <div class="translation" :hidden="(showExplained===-1?!word.explainedHidden:showExplained) == 0">
        <!--             @keydown.ctrl.enter="saveExplanation"-->
        <div class="translate-editable" contenteditable="true"
             @blur="saveExplanation"
             @keydown="handleKeydown"
             ref="explanationRef"
        >{{ word.explains }}
        </div>
        <!--        <div class="edit-tip"></div>-->
        <!--&lt;!&ndash;        按 Ctrl+Enter 保存编辑&ndash;&gt;-->
      </div>
      <!-- 例句：AI 翻译加词时存储，旧数据/内置词库无例句时不占位；跟随释义显隐（隐藏释义复习时不泄底） -->
      <div v-if="word.examples?.length" class="word-examples" :hidden="(showExplained===-1?!word.explainedHidden:showExplained) == 0">
        <p v-for="(example, index) in word.examples.slice(0, 2)" :key="index" class="example-line">
          <button type="button" class="example-speak-btn" title="朗读例句" :aria-label="'朗读例句：' + example.english"
                  data-testid="card-speak-example"
                  @click.stop="speakExample(example.english)">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>
          </button>
          <span class="example-en">{{ example.english }}</span>
          <span class="example-zh">{{ example.chinese }}</span>
        </p>
      </div>
      <div class="sentence_wrapper achieve"></div>
    </div>
  </div>


</template>

<script setup lang="ts">
import type {Word} from "@/types/words";
import { analyzeWord, getComponentClass, generateDetailedTooltip, type WordComponent } from "@/utils/word-analysis";
import { isPhrase, isMultiWordText } from "@/utils/text-utils";

const itemRef = ref<HTMLElement | null>(null);


defineExpose({
  $el: itemRef
});

// 接收word传参，并传递给子组件
const props = withDefaults(defineProps<{
  word: Word,
  disableActions?: number  //0 待复习  1已复习  2 已记完 3 全部
  showExplained?: number  //-1 显示原逻辑， 1显示全部 0 隐藏全部
  isCurrent?: boolean  // 是否为当前词（Word.vue 状态驱动，快捷键只作用于当前词）
  wordIndex?: number  // 在过滤后列表中的索引
}>(), {
  disableActions: 0,
  showExplained: -1,
  isCurrent: false,
  wordIndex: -1,
});
const wordModel = defineModel<Word>({required: true})

const emit = defineEmits(['translation', 'remember', 'forget', 'delete', 'toggle-explained', 'answered', 'activate', 'ai-tutor'])

// 删除锁，防止连续点击
const isDeleting = ref(false)


import {DEFAULT_INTERVALS} from "@/constants";
import {clampLevel} from "@/utils/srs";
// import {useUsersStore} from "@/stores/users.ts";
import {useWordsStore} from "@/stores/words.ts";
import {useGoalStore} from '@/stores/goal';
import {trackEvent} from "@/utils/stats";
import {computed, ref} from "vue";
import {applyForget, applyRemember, applyRemembered, playWordPronunciation} from "./word-item-actions";
import {getTtsAdapter} from "@/adapters/tts";
import {MagicStick} from '@element-plus/icons-vue';
import {useAiAssistantEnabled} from '@/utils/use-ai-assistant-enabled';

const aiAssistantEnabled = useAiAssistantEnabled();

const wordsStore = useWordsStore();
import {useUiStore} from "@/stores/ui.ts";
const uiStore = useUiStore();
// 每日目标：复习作答（认识/不认识）累计今日完成数
const goalStore = useGoalStore();

// 字号档位驱动的列表密度：小字号=紧凑（隐藏音标、释义截一行），大字号=宽松（音标常驻、释义最多三行）
const densityClass = computed(() => {
  if (uiStore.uiZoom <= 0.95) return 'density-compact';
  if (uiStore.uiZoom >= 1.1) return 'density-comfort';
  return '';
});

// 显示音标（过滤掉URL，防止发音链接显示为音标）
const displayPhonetic = computed(() => {
  const phonetic = props.word.phonetic || '';
  // 如果音标字段包含URL（http/https），则不显示
  if (phonetic.match(/^https?:\/\//i)) {
    return '';
  }
  return phonetic;
});

// 将分钟数换算为人类可读的复习间隔
const formatInterval = (minutes: number): string => {
  if (minutes < 60) {
    return `${minutes} 分钟`;
  }
  if (minutes < 24 * 60) {
    return `${Math.round(minutes / 60)} 小时`;
  }
  return `${Math.round(minutes / (24 * 60))} 天`;
};

// 等级图标提示：等级与下次复习间隔
const levelTooltip = computed(() => {
  const level = Number(props.word.level) || 0;
  const minutes = DEFAULT_INTERVALS[clampLevel(level)];
  return `等级 ${level}/12 · 下次复习约 ${formatInterval(minutes)}后`;
});

// 旧数据/自定义卡片可能误标 itemType=word；实际含空格时也按词组原文显示，避免解析时删空格
const isPhraseWord = computed(() => isPhrase(props.word) || isMultiWordText(props.word.text));

// 清理单词文本中的空白字符（换行、回车、空格等），仅用于单词词根词缀解析
const cleanWordText = computed(() => props.word.text.replace(/\s+/g, ''));

// 解析单词成分（词根、前缀、后缀等）
const wordComponents = computed<WordComponent[]>(() => {
  if (isPhraseWord.value) return [];
  return analyzeWord(cleanWordText.value);
});

// 词根词缀详细提示文本
const wordComponentsTooltip = computed(() => {
  return generateDetailedTooltip(wordComponents.value);
});

// 悬停提示内容：长句/词组显示全文；普通单词显示词根词缀详情（无详情则不出提示）
const wordTitleTip = computed(() => {
  if (isPhraseWord.value) return props.word.text;
  return wordComponentsTooltip.value;
});
/*
   编辑释义+快捷键保存
 */
const explanationRef = ref<HTMLElement | null>(null);
// 处理键盘事件
const handleKeydown = (event: KeyboardEvent) => {
  // 检查快捷键是否启用
  /*if (!wordsStore.shortcutEnabled) {
    return;
  }*/
  // 检查是否按下了 Ctrl+Enter
  if (event.ctrlKey && event.key === 'Enter') {
    saveExplanation(event);
    // 保存后失去焦点
    if (explanationRef.value) {
      explanationRef.value.blur();
    }
    // 阻止默认行为
    event.preventDefault();
  }
};

// 检查快捷键是否启用
// const isShortcutEnabled = () => {
//   wordsStore.shortcutEnabled
//   const savedStatus = localStorage.getItem('shortcutEnabled');
//   return savedStatus !== null ? savedStatus === 'true' : true; // 默认启用
// };

// 点击事件处理 - 设当前词（由 Word.vue 统一推进，不再操作 DOM 焦点）
const onClick = () => {
  emit('activate', props.word._id);
  // 自动发音：选中单词时自动播放
  if (wordsStore.autoSpeak) {
    play();
  }
};


// 保存释义
const saveExplanation = (event: Event) => {
  const target = event.target as HTMLElement;
  const newExplanation = target.innerText.trim();

  // 通过 _id 直接定位 wordsStore.words 中的真实对象
  const realWord = wordsStore.words.find(w => w._id === props.word._id);
  if (!realWord) return;

  // 只有当内容发生变化时才更新
  if (newExplanation !== realWord.explains) {
    realWord.explains = newExplanation;
    // 同步回 wordModel
    if (wordModel.value && wordModel.value._id === realWord._id) {
      Object.assign(wordModel.value, realWord);
    }
    wordsStore.addAndUpdateWord(realWord);
  }
}


// 翻译
const translation = () => {
  wordModel.value.explainedHidden = !wordModel.value.explainedHidden;
  emit('toggle-explained');
}


const openAiTutor = () => {
  emit('ai-tutor', props.word._id);
}


// 播放音频（实现共享自 word-item-actions，图标点击与页面快捷键行为一致）
const play = () => {
  playWordPronunciation(props.word);
};

const speakExample = (text: string) => {
  if (!text?.trim()) return;
  getTtsAdapter().speak(text, { lang: 'en' });
};


/**
 * 认识
 *
 * upReview 已保证只有到了复习时间的词才出现在待复习列表中，
 * 因此能点"认识"就说明是有效复习——直接升级并更新 learnDate。
 */
const remember = () => {

  // 如果disableActions为true，则不执行操作
  if (props.disableActions) return;

  // 通过 _id 直接定位 wordsStore.words 中的真实对象，避免 RecycleScroller 复用导致 wordModel 指向错误引用
  const targetWord = wordsStore.words.find(w => w._id === props.word._id);
  if (!targetWord) {
    console.error('remember: 在 wordsStore.words 中找不到单词', props.word._id, props.word.text);
    return;
  }

  // SRS 更新由共享动作完成（与页面快捷键路径一致）
  applyRemember(targetWord);

  // 同步回 wordModel，保持 v-model 一致
  if (wordModel.value && wordModel.value._id === targetWord._id) {
    Object.assign(wordModel.value, wordsStore.words.find(w => w._id === targetWord._id) || targetWord);
  }

  trackEvent('review', 'answer', 'remember')
  // 计入每日目标完成数（同一单词当日只计一次；达标鼓励与 goal.complete 埋点在 goal store / AppHeader 处理）
  goalStore.recordReviewAnswer(targetWord._id)
  // 由 Word.vue 统一推进当前词（记住后该词移出列表 → 落到同索引的后一个词）
  emit('answered', {id: targetWord._id, index: props.wordIndex, action: 'remember'});
}

/**
 * 已记完,不再复习
 */
const remembered = async () => {

  if (props.disableActions) return;

  // 通过 _id 直接定位 wordsStore.words 中的真实对象
  const targetWord = wordsStore.words.find(w => w._id === props.word._id);
  if (!targetWord) {
    console.error('remembered: 在 wordsStore.words 中找不到单词', props.word._id, props.word.text);
    return;
  }

  // SRS 更新由共享动作完成（含二次确认弹窗）
  const applied = await applyRemembered(targetWord);
  if (!applied) return;

  // 同步回 wordModel
  if (wordModel.value && wordModel.value._id === targetWord._id) {
    Object.assign(wordModel.value, wordsStore.words.find(w => w._id === targetWord._id) || targetWord);
  }

  // 由 Word.vue 统一推进当前词
  emit('answered', {id: targetWord._id, index: props.wordIndex, action: 'remembered'});
}

// 忘记
const forget = () => {
  // 与模板置灰规则一致：批量选择(1)与拼写练习(3)下要在此拦截；disableActions=2（已记完列表）既有行为不变
  if (props.disableActions === 1 || props.disableActions === 3) return;

  // 通过 _id 直接定位 wordsStore.words 中的真实对象
  const targetWord = wordsStore.words.find(w => w._id === props.word._id);
  if (!targetWord) {
    console.error('forget: 在 wordsStore.words 中找不到单词', props.word._id, props.word.text);
    return;
  }

  // SRS 更新由共享动作完成（与页面快捷键路径一致）
  applyForget(targetWord);

  // 同步回 wordModel
  if (wordModel.value && wordModel.value._id === targetWord._id) {
    Object.assign(wordModel.value, wordsStore.words.find(w => w._id === targetWord._id) || targetWord);
  }

  trackEvent('review', 'answer', 'forget')
  // 计入每日目标完成数（同一单词当日只计一次；达标鼓励与 goal.complete 埋点在 goal store / AppHeader 处理）
  goalStore.recordReviewAnswer(targetWord._id)
  // 忘记后词仍在列表中 → Word.vue 保持当前词不变
  emit('answered', {id: targetWord._id, index: props.wordIndex, action: 'forget'});
}
// 删除单词
const deleteWord = () => {
  if (isDeleting.value) return;
  isDeleting.value = true;
  emit('delete');
  // 延迟重置锁，防止连续点击
  setTimeout(() => {
    isDeleting.value = false;
  }, 300);
}

</script>

<style scoped lang="scss">

.disabled {
  opacity: 0.5;
  pointer-events: none;
  color: var(--utools-text-disabled);
}

/* 操作按钮组样式 */
.operate-group {
  display: flex;
  align-items: center;
  gap: 4px;
}

/* 词根词缀样式 */
.word-components {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0;
  cursor: help;
  /* 确保 title 提示能够正常工作 */
  pointer-events: auto;
}

/* 词根 - 红色加粗 */
.word-root {
  color: var(--utools-danger);
  font-weight: bold;
}

/* 前缀 - 主题绿 */
.word-prefix {
  color: var(--utools-primary);
}

/* 后缀 - 绿色 */
.word-suffix {
  color: var(--utools-success);
}

/* 合成词 - 橙色 */
.word-compound {
  color: var(--utools-warning);
  font-weight: 600;
}

/* 子单词 - 默认色 */
.word-subword {
  color: var(--utools-text);
}

/* 完整单词 - 默认色 */
.word-whole {
  color: var(--utools-text);
}

/* 为获得焦点的元素添加视觉反馈 */
.list-item:focus {
  outline: 1px solid var(--utools-primary);
  border-radius: 2px;
}

/* 只有在快捷键启用时才显示聚焦效果 */
.list-item.shortcut-enabled:focus {
  outline: 1px solid var(--utools-primary);
  border-radius: 2px;
  box-shadow: 0 0 0 2px var(--utools-primary-light);
}

/* 快捷键关闭时不显示聚焦效果 */
.list-item:not(.shortcut-enabled):focus {
  outline: none;
}

/* 当前词高亮：沿用原 .shortcut-enabled:focus 的焦点环样式
   （is-current 类由 Word.vue 在快捷键启用且该词为当前词时挂上） */
.list-item.is-current {
  outline: 1px solid var(--utools-primary);
  border-radius: 2px;
  box-shadow: 0 0 0 2px var(--utools-primary-light);
}

/* AI 学词是次要入口：放标题区小图标，不挤占底部复习操作排 */
.word .letter-memory-action {
  margin-left: 8px;
  font-size: 16px;
  color: var(--utools-text-tertiary);
  cursor: pointer;
  flex-shrink: 0;

  &:hover {
    color: var(--utools-primary);
  }
}

/* 词频排名标记：内置词库才有，弱化展示 */
.word-freq {
  margin-left: 6px;
  font-size: 11px;
  color: var(--utools-text-tertiary);
  cursor: help;
}

/* 单词/句子原文：长句在 30px 大字下会撑很多行，限 3 行省略，全文悬停 tooltip 查看 */
.word .word-components {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
  word-break: break-word;
}

/* 原文/词根详情 tooltip：原生 title 字号不可调，这里放大到 15px 方便看长句全文 */
:global(.el-popper.word-title-tip) {
  font-size: 15px;
  line-height: 1.6;
  max-width: 560px;
  white-space: pre-line;
  word-break: break-word;
}

/* 暗黑模式下 el-tooltip 的 dark 效果会变成浅灰底（--el-text-color-primary 在深色主题里是浅色），这里固定回深色底 */
:global(.utools-dark .el-popper.word-title-tip) {
  background: #1e1e1e;
  color: #e6e6e6;
}

:global(.utools-dark .el-popper.word-title-tip .el-popper__arrow::before) {
  background: #1e1e1e;
  border-color: #1e1e1e;
}

/* 例句：AI 翻译加词才有（旧数据/内置词库不占位）。英文最多 3 行换行、中文单行截断；
   卡片高度不限（Word 列表内 .word-row .list-item 已放开 max-height），由 DynamicScroller 按行实测 */
.word-examples {
  margin-top: 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;

  .example-line {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
    line-height: 1.5;

    .example-en {
      color: var(--utools-text-secondary);
      font-size: 13px;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 3;
      overflow: hidden;
      word-break: break-word;
    }

    .example-zh {
      color: var(--utools-text-tertiary);
      font-size: 12px;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
  }
}

/* ===== 字号档位密度适配 ===== */
/* 小字号档：紧凑模式——隐藏音标、释义截单行，同屏显示更多单词 */
.density-compact {
  .phonetic {
    display: none;
  }

  .translation .translate-editable {
    max-height: 1.4em;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;

    /* 点击编辑时解除截断，保证长释义可编辑 */
    &:focus {
      max-height: none;
      overflow: visible;
      white-space: normal;
    }
  }

  /* 当前词展开完整释义（原 :focus 展开规则迁移，仅快捷键启用时 is-current 才生效） */
  .list-item.is-current .translation .translate-editable {
    max-height: none;
    overflow: visible;
    white-space: normal;
  }
}

/* 大字号档：宽松模式——音标常驻、释义最多三行，减少同屏条数 */
.density-comfort {
  .translation .translate-editable {
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;

    /* 点击编辑时解除行数限制 */
    &:focus {
      display: block;
      -webkit-line-clamp: unset;
      overflow: visible;
    }
  }

  /* 当前词展开完整释义（原 :focus 展开规则迁移，仅快捷键启用时 is-current 才生效） */
  .list-item.is-current .translation .translate-editable {
    display: block;
    -webkit-line-clamp: unset;
    overflow: visible;
  }
}

.word-examples .example-speak-btn {
  vertical-align: -2px; margin-right: 4px; padding: 2px; border: none; background: transparent;
  color: var(--utools-primary); cursor: pointer; border-radius: 50%; display: inline-flex;
}
.word-examples .example-speak-btn:hover { background: var(--utools-primary-light); }
</style>
