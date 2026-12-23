<template>
  <div class="number-memory-page">
    <header class="page-header">
      <div>
        <h1>数字记忆</h1>
        <p>把数字拆成图像桩，串成故事，再主动回忆。</p>
      </div>
      <div class="header-actions">
        <el-button text @click="showGuide = true">使用帮助</el-button>
        <el-button text @click="showHistory = true">训练记录</el-button>
      </div>
    </header>

    <section class="today-bar" aria-label="今日学习概况">
      <div class="today-stats">
        <span><strong>{{ dueCount }}</strong> 条待复习</span>
        <span class="stat-divider"></span>
        <span><strong>{{ store.rememberedCount || 0 }}</strong> 条已掌握</span>
        <span class="stat-divider"></span>
        <span><strong>{{ store.associations.length }}</strong> 个已配置桩</span>
      </div>
      <el-button type="primary" :disabled="!store.entries.length" @click="startPrimaryRecall">
        {{ dueCount ? `开始复习（${dueCount}）` : '练习全部条目' }}
      </el-button>
    </section>

    <el-alert v-if="unfinishedProgress" class="progress-alert" type="warning" :closable="false" show-icon>
      <template #title>
        有未完成的训练：{{ unfinishedProgressTitle }}
        <el-button link type="primary" @click="continueTraining">继续</el-button>
        <el-button link @click="abandonProgress">放弃</el-button>
      </template>
    </el-alert>

    <section class="workbench" aria-labelledby="workbench-title">
      <form class="composer-panel" aria-labelledby="workbench-title" @submit.prevent="saveDraft(false)">
        <div class="section-heading">
          <h2 id="workbench-title">记一串数字</h2>
          <span>随时可改，故事由你决定</span>
        </div>

        <div class="example-row" aria-label="载入示例">
          <span>试试示例</span>
          <button
            v-for="example in examples"
            :key="example.key"
            type="button"
            class="example-chip"
            :class="{ active: activeExampleKey === example.key }"
            @click="loadExample(example)"
          >{{ example.title }}</button>
        </div>

        <label class="field-label" for="number-entry-title">名称（不填则自动命名）</label>
        <input id="number-entry-title" v-model="draft.title" class="native-input" type="text" maxlength="50" placeholder="例如：门禁临时密码、纪念日" />

        <div class="field-grid">
          <div class="number-field">
            <label class="field-label" for="number-entry-value">要记的数字</label>
            <input ref="numbersInput" id="number-entry-value" v-model="draft.numbers" class="native-input number-input" type="text" inputmode="numeric" maxlength="100" placeholder="输入手机号、日期或其他数字串" />
          </div>
          <div class="kind-field">
            <label class="field-label" for="number-entry-kind">类型</label>
            <select id="number-entry-kind" v-model="draft.kind" class="native-input">
              <option v-for="(label, key) in kindLabels" :key="key" :value="key">{{ label }}</option>
            </select>
          </div>
        </div>
        <p v-if="validationTip" class="validation-tip">{{ validationTip }}</p>

        <div class="composer-actions">
          <el-button type="primary" native-type="submit" :disabled="!canSaveDraft || savingDraft">保存条目</el-button>
          <el-button :disabled="!canSaveDraft || savingDraft" @click="saveDraft(true)">保存并回忆</el-button>
        </div>
        <div v-if="lastSavedEntry" class="saved-note" role="status">
          <span>已保存「{{ lastSavedEntry.title }}」</span>
          <el-button link type="primary" @click="router.push({ path: '/number-memory/recall', query: { entryId: lastSavedEntry._id } })">开始回忆</el-button>
        </div>
      </form>

      <section class="association-panel" aria-labelledby="association-title">
        <div class="section-heading">
          <h2 id="association-title">数字桩联想</h2>
          <span>你的桩优先，未配置用推荐桩</span>
        </div>
        <template v-if="draftChain.length">
          <div class="preview-number">{{ draft.numbers }}</div>
          <div data-testid="workspace-peg-chain">
            <NumberPegChain :chain="draftChain" />
          </div>
          <div class="story-header">
            <label class="field-label" for="number-story">联想故事</label>
            <AiInlineAction
              v-if="aiAssistantEnabled"
              label="AI 编成故事"
              :loading="generatingAiStory"
              data-testid="home-number-ai"
              @click="generateAiStory"
            />
          </div>
          <textarea id="number-story" v-model="draft.mnemonic" class="story-textarea" rows="3" maxlength="300" placeholder="按桩的顺序写一句画面感故事" @input="storyTouched = true"></textarea>
          <p class="story-hint">提示：让相邻图像发生动作或碰撞，比孤立背名字更牢。</p>
        </template>
        <div v-else class="chain-empty">
          <div class="empty-pair"><span>12</span><i></i><span>34</span></div>
          <p>输入数字后，这里会实时显示分段、图像桩和故事骨架。</p>
          <button type="button" class="text-link" @click="loadExample(examples[0])">先看圆周率示例</button>
        </div>
      </section>
    </section>

    <section class="learning-section" aria-labelledby="learning-path-title">
      <div class="section-heading">
        <h2 id="learning-path-title">按四步练熟</h2>
        <span>先熟悉桩，再记真正的数字</span>
      </div>
      <div class="path-steps">
        <button type="button" class="path-step" @click="startPegTraining('numberToImage')">
          <span class="step-index">01</span>
          <strong>认桩</strong>
          <p>看数字选出对应图像</p>
          <span class="step-action">开始 →</span>
        </button>
        <button type="button" class="path-step" @click="startPegTraining('imageToNumber')">
          <span class="step-index">02</span>
          <strong>背桩</strong>
          <p>看到图像反推数字</p>
          <span class="step-action">开始 →</span>
        </button>
        <button type="button" class="path-step featured" @click="startEntryRecall">
          <span class="step-index">03</span>
          <strong>整串回忆</strong>
          <p>看名称默写完整数字，错漏自动进入复习</p>
          <span class="step-action">去回忆 →</span>
        </button>
        <button type="button" class="path-step" @click="router.push({ path: '/number-memory/training', query: { mode: 'randomSequence' } })">
          <span class="step-index">04</span>
          <strong>随机挑战</strong>
          <p>用数字桩逐级挑战更长串</p>
          <span class="step-action">挑战 →</span>
        </button>
      </div>
    </section>

    <section class="library-section" aria-labelledby="library-title">
      <div class="section-heading">
        <h2 id="library-title">我的数字条目</h2>
        <div class="library-links">
          <el-button text @click="router.push('/number-memory/entries')">全部条目</el-button>
          <el-button text @click="router.push('/number-memory/mapping')">数字桩管理（{{ store.associations.length }}）</el-button>
        </div>
      </div>
      <div v-if="store.associations.length < 4" class="peg-setup-tip">
        <span>认桩和背桩需要至少 4 个已保存的数字桩；你的条目联想已经可以直接使用推荐桩。</span>
        <el-button size="small" plain @click="fillBasicPegs">填充 0–9 推荐桩</el-button>
      </div>
      <div v-if="recentEntries.length" class="recent-list">
        <div v-for="entry in recentEntries" :key="entry._id" class="recent-item">
          <div class="recent-info">
            <strong>{{ entry.title }}</strong>
            <span class="recent-numbers">{{ entry.numbers }}</span>
            <span v-if="entry.mnemonic" class="recent-story">{{ entry.mnemonic }}</span>
          </div>
          <el-button type="primary" plain @click="router.push({ path: '/number-memory/recall', query: { entryId: entry._id } })">回忆</el-button>
        </div>
      </div>
      <p v-else class="library-empty">还没有自己的条目。上面保存一个真实号码或纪念日，之后就能在这里复习。</p>
    </section>

    <TrainingHistory
      v-model="showHistory"
      :history="trainingHistory"
      :progress="unfinishedProgress"
      @clear="clearTrainingHistory"
      @continue="continueTraining"
      @abandon="abandonProgress"
    />
    <QuickStartGuide v-model="showGuide" @finish="showGuide = false" @use-example="handleGuideExample" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useNumberMemoryStore } from '@/stores/numberMemory'
import { useWordsStore } from '@/stores/words'
import type { NumberMemoryEntry, NumberMemoryKind, TrainingResult } from '@/types/number-memory'
import { KIND_LABELS, validateNumber } from '@/utils/number-memory-format'
import {
  NUMBER_MEMORY_EXAMPLES,
  buildNumberPegChain,
  buildPegMnemonicPrompt,
  pegStoryText,
} from '@/utils/number-memory-peg'
import { clearAllTrainingResults, getTrainingProgress, clearTrainingProgress } from '@/utils/number-memory-db'
import { useAiAssistantEnabled } from '@/utils/use-ai-assistant-enabled'
import { generateMnemonicText } from '@/utils/ai-assist'
import { getAiAccessStatus } from '@/utils/ai-access'
import TrainingHistory from './components/TrainingHistory.vue'
import QuickStartGuide from './components/QuickStartGuide.vue'
import NumberPegChain from './components/NumberPegChain.vue'
import AiInlineAction from '@/components/AiInlineAction.vue'

const router = useRouter()
const route = useRoute()
const store = useNumberMemoryStore()
const wordsStore = useWordsStore()
const examples = NUMBER_MEMORY_EXAMPLES
const kindLabels = KIND_LABELS
const aiAssistantEnabled = useAiAssistantEnabled()

const showHistory = ref(false)
const showGuide = ref(false)
const trainingHistory = ref<TrainingResult[]>([])
const unfinishedProgress = ref<{ mode: string; current: number; total: number } | null>(null)
const activeExampleKey = ref('')
const storyTouched = ref(false)
const generatingAiStory = ref(false)
const numbersInput = ref<HTMLInputElement | null>(null)
const lastSavedEntry = ref<NumberMemoryEntry | null>(null)

const draft = ref({
  title: '',
  numbers: '',
  kind: 'custom' as NumberMemoryKind,
  tags: [] as string[],
  description: '',
  mnemonic: '',
})

const draftChain = computed(() => buildNumberPegChain(draft.value.numbers, store.associations || []))
const canSaveDraft = computed(() => draft.value.numbers.trim().length > 0 && /\d/.test(draft.value.numbers))
const dueCount = computed(() => store.dueEntries?.length || 0)
const recentEntries = computed(() => (store.sortedEntries || store.entries || []).slice(0, 4))

const validationTip = computed(() => {
  if (!draft.value.numbers.trim()) return ''
  const result = validateNumber(draft.value.numbers.trim(), draft.value.kind)
  return result.valid ? '' : result.message || ''
})

watch(draftChain, (chain) => {
  if (!storyTouched.value) draft.value.mnemonic = pegStoryText(chain)
}, { immediate: true })

function loadExample(example: typeof examples[number]) {
  activeExampleKey.value = example.key
  storyTouched.value = false
  lastSavedEntry.value = null
  draft.value = {
    title: example.title,
    numbers: example.numbers,
    kind: example.kind,
    tags: [...example.tags],
    description: example.description,
    mnemonic: pegStoryText(buildNumberPegChain(example.numbers, store.associations || [])),
  }
}

function applyNumbersQuery(raw: unknown): boolean {
  if (typeof raw !== 'string' || !raw.trim()) return false
  const preset = raw.replace(/[^\d.]/g, '')
  if (!/\d/.test(preset)) return false
  activeExampleKey.value = ''
  storyTouched.value = false
  lastSavedEntry.value = null
  draft.value = {
    title: '',
    numbers: preset,
    kind: 'custom',
    tags: [],
    description: '',
    mnemonic: pegStoryText(buildNumberPegChain(preset, store.associations || [])),
  }
  void router.replace({ query: { ...route.query, numbers: undefined } })
  return true
}

watch(() => route.query.numbers, (value) => {
  if (typeof value === 'string') applyNumbersQuery(value)
})

function handleGuideExample(example: typeof examples[number]) {
  showGuide.value = false
  loadExample(example)
  ElMessage.success('示例已放入工作台，可以直接保存并开始回忆')
}

const savingDraft = ref(false)

async function saveDraft(startRecall: boolean) {
  if (savingDraft.value) return
  if (!canSaveDraft.value) {
    ElMessage.warning('请先输入要记的数字')
    return
  }
  savingDraft.value = true
  try {
    const title = draft.value.title.trim() || `数字条目 ${draft.value.numbers.trim().slice(0, 8)}`
    const result = await store.addEntry(
      title,
      draft.value.numbers.trim(),
      draft.value.tags.length ? draft.value.tags : [KIND_LABELS[draft.value.kind]],
      draft.value.description || undefined,
      draft.value.kind,
      draft.value.mnemonic?.trim() || pegStoryText(draftChain.value),
    )
    if (!result.ok) {
      ElMessage.error('保存失败，请稍后重试')
      return
    }
    lastSavedEntry.value = result.doc || store.entries.find(item => item.title === title && item.numbers === draft.value.numbers.trim()) || null
    ElMessage.success('已保存到数字条目')
    if (startRecall && lastSavedEntry.value) {
      router.push({ path: '/number-memory/recall', query: { entryId: lastSavedEntry.value._id } })
    }
  } catch {
    ElMessage.error('保存异常，请重试')
  } finally {
    savingDraft.value = false
  }
}

async function generateAiStory() {
  if (!draftChain.value.length || generatingAiStory.value) return
  generatingAiStory.value = true
  try {
    if (getAiAccessStatus().customAiReady) {
      draft.value.mnemonic = await generateMnemonicText(
        buildPegMnemonicPrompt(draft.value.title, draft.value.numbers, draftChain.value),
      )
    } else {
      draft.value.mnemonic = pegStoryText(draftChain.value)
      ElMessage.info('已按当前数字桩更新故事；配置自配模型后可生成连贯情节')
    }
    storyTouched.value = false
  } catch (error) {
    ElMessage.error((error as Error)?.message || 'AI 助记生成失败，原有故事已保留')
  } finally {
    generatingAiStory.value = false
  }
}

function startPegTraining(mode: 'numberToImage' | 'imageToNumber') {
  if (store.associations.length < 4) {
    ElMessage.warning('认桩和背桩需要至少 4 个已保存的数字桩，可在数字桩管理中一键导入')
    router.push('/number-memory/mapping')
    return
  }
  router.push({ path: '/number-memory/training', query: { mode } })
}

function startPrimaryRecall() {
  router.push(dueCount.value ? { path: '/number-memory/recall', query: { due: '1' } } : '/number-memory/recall')
}

function startEntryRecall() {
  if (!store.entries.length) {
    ElMessage.info('先保存一个数字条目，再开始整串回忆')
    numbersInput.value?.focus()
    return
  }
  startPrimaryRecall()
}

async function fillBasicPegs() {
  let count = 0
  for (let i = 0; i <= 9; i++) {
    const number = String(i)
    if (store.associations.some(item => item.number === number)) continue
    const preset = store.getRecommendations(number)[0]
    if (!preset) continue
    const result = await store.addAssociation(number, preset.url, 'preset', preset.description)
    if (result.ok) count++
  }
  ElMessage.success(count ? `已添加 ${count} 个推荐数字桩` : '推荐桩已存在')
}

const unfinishedProgressTitle = computed(() => {
  if (!unfinishedProgress.value) return ''
  const modeText = unfinishedProgress.value.mode === 'imageToNumber' ? '图片→数字' : '数字→图片'
  return `${modeText}（第 ${unfinishedProgress.value.current}/${unfinishedProgress.value.total} 题）`
})

function continueTraining() { router.push('/number-memory/training') }
function abandonProgress() {
  clearTrainingProgress()
  unfinishedProgress.value = null
  ElMessage.info('已放弃训练进度')
}
async function clearTrainingHistory() {
  clearAllTrainingResults()
  trainingHistory.value = []
  showHistory.value = false
  ElMessage.success('训练历史已清空')
}

function loadTrainingState() {
  trainingHistory.value = store.getTrainingHistory()
  const progress = getTrainingProgress()
  unfinishedProgress.value = progress?.questions?.length
    ? { mode: progress.mode, current: progress.currentQuestionIndex + 1, total: progress.questions.length }
    : null
}

onMounted(() => {
  wordsStore.setLastVisitedPage('/number-memory')
  store.loadAssociations()
  void Promise.resolve(store.loadEntries()).then(() => loadTrainingState())
  loadTrainingState()
  const hasPresetNumbers = applyNumbersQuery(route.query.numbers)
  try {
    if (!hasPresetNumbers && !localStorage.getItem('numberMemoryGuideShown')) showGuide.value = true
  } catch {
    showGuide.value = false
  }
})
</script>

<style scoped lang="scss">
.number-memory-page {
  box-sizing: border-box;
  width: 100%;
  flex: 1;
  min-height: 100%;
  padding: 24px clamp(16px, 3vw, 32px) 36px;
  overflow-y: auto;
  background: var(--utools-bg-primary);
  color: var(--utools-text-primary);

  > * { max-width: 1120px; margin-left: auto; margin-right: auto; }
}

.page-header {
  display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 18px;
  h1 { margin: 0 0 6px; font-size: 26px; letter-spacing: 0.02em; }
  p { margin: 0; color: var(--utools-text-secondary); font-size: 14px; }
  .header-actions { display: flex; gap: 4px; flex-shrink: 0; }
}

.today-bar {
  display: flex; justify-content: space-between; align-items: center; gap: 16px;
  padding: 14px 18px; margin-bottom: 18px;
  background: var(--utools-primary-light); border: 1px solid var(--utools-border-divider); border-radius: 12px;
  .today-stats { display: flex; align-items: center; flex-wrap: wrap; gap: 14px; color: var(--utools-text-secondary); font-size: 13px; }
  strong { color: var(--utools-primary); font-size: 20px; font-variant-numeric: tabular-nums; }
  .stat-divider { width: 1px; height: 18px; background: var(--utools-border-primary); }
}
.progress-alert { margin-bottom: 16px; }

.workbench {
  display: grid; grid-template-columns: minmax(300px, 0.92fr) minmax(340px, 1.08fr);
  border: 1px solid var(--utools-border-divider); border-radius: 16px; overflow: hidden;
  background: var(--utools-bg-card); box-shadow: var(--utools-shadow-sm);
}
.composer-panel, .association-panel { padding: 24px; min-width: 0; }
.association-panel { border-left: 1px solid var(--utools-border-divider); background: var(--utools-bg-card); }

.section-heading {
  display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 16px;
  h2 { margin: 0; font-size: 18px; font-weight: 650; }
  span { font-size: 12px; color: var(--utools-text-tertiary); }
}

.example-row { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; margin-bottom: 20px;
  > span { font-size: 12px; color: var(--utools-text-secondary); margin-right: 2px; }
}
.example-chip {
  padding: 5px 10px; border: 1px solid var(--utools-border-divider); border-radius: 16px;
  background: var(--utools-bg-tertiary); color: var(--utools-text-secondary); font-size: 12px; cursor: pointer;
  &:hover, &.active { border-color: var(--utools-primary); color: var(--utools-primary); background: var(--utools-primary-light); }
  &:focus-visible { outline: 2px solid var(--utools-primary); outline-offset: 2px; }
}

.field-label { display: block; margin: 14px 0 7px; color: var(--utools-text-secondary); font-size: 13px; font-weight: 500; }
.native-input {
  box-sizing: border-box; width: 100%; height: 40px; padding: 0 12px;
  border: 1px solid var(--utools-border-primary); border-radius: 8px;
  background: var(--utools-bg-input); color: var(--utools-text-primary); font: inherit; font-size: 14px;
  &:focus { outline: 2px solid var(--utools-primary-light); border-color: var(--utools-primary); }
}
.number-input { font-family: ui-monospace, 'SFMono-Regular', Consolas, monospace; font-variant-numeric: tabular-nums; letter-spacing: 0.04em; }
.field-grid { display: grid; grid-template-columns: minmax(0, 1fr) 112px; gap: 12px; }
.validation-tip { margin: 8px 0 0; color: var(--utools-warning); font-size: 12px; }
.composer-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 20px; }
.saved-note { margin-top: 12px; display: flex; justify-content: space-between; align-items: center; color: var(--utools-text-secondary); font-size: 12px; }

.preview-number {
  margin: 4px 0 14px; text-align: center; color: var(--utools-primary);
  font-size: clamp(24px, 3.2vw, 36px); font-weight: 700; letter-spacing: 0.1em; font-variant-numeric: tabular-nums; word-break: break-all;
}
.story-header { display: flex; justify-content: space-between; align-items: center; margin-top: 8px; .field-label { margin: 0; } }
.story-textarea {
  box-sizing: border-box; width: 100%; margin-top: 8px; padding: 10px 12px; resize: vertical;
  border: 1px solid var(--utools-border-primary); border-radius: 8px; background: var(--utools-bg-input);
  color: var(--utools-text-primary); font: inherit; font-size: 14px; line-height: 1.6;
  &:focus { outline: 2px solid var(--utools-primary-light); border-color: var(--utools-primary); }
}
.story-hint { margin: 8px 0 0; color: var(--utools-text-tertiary); font-size: 12px; }
.chain-empty { min-height: 310px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; color: var(--utools-text-secondary); p { max-width: 320px; line-height: 1.7; } }
.empty-pair { display: flex; align-items: center; gap: 16px; font-size: 28px; font-weight: 700; color: var(--utools-primary); i { width: 28px; height: 1px; background: var(--utools-primary); } }
.text-link { border: 0; background: transparent; color: var(--utools-primary); cursor: pointer; font-size: 13px; text-decoration: underline; }

.learning-section, .library-section { margin-top: 22px; }
.path-steps { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.path-step {
  position: relative; box-sizing: border-box; min-height: 152px; padding: 18px; text-align: left;
  border: 1px solid var(--utools-border-divider); border-radius: 12px; background: var(--utools-bg-card);
  color: var(--utools-text-primary); cursor: pointer; transition: border-color 0.15s, transform 0.15s;
  &:hover { border-color: var(--utools-primary); transform: translateY(-1px); }
  &:focus-visible { outline: 2px solid var(--utools-primary); outline-offset: 2px; }
  &.featured { border-color: var(--utools-primary); background: var(--utools-primary-light); }
  strong { display: block; font-size: 18px; margin-bottom: 8px; }
  p { margin: 0; color: var(--utools-text-secondary); font-size: 13px; line-height: 1.55; }
}
.step-index { display: block; color: var(--utools-text-tertiary); font-size: 12px; margin-bottom: 10px; font-variant-numeric: tabular-nums; }
.step-action { position: absolute; left: 18px; bottom: 14px; color: var(--utools-primary); font-size: 12px; font-weight: 600; }

.library-links { display: flex; gap: 4px; }
.peg-setup-tip { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 14px; margin-bottom: 10px; border-radius: 8px; background: var(--utools-bg-secondary); color: var(--utools-text-secondary); font-size: 12px; }
.recent-list { display: grid; gap: 8px; }
.recent-item { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 14px 16px; border-radius: 10px; background: var(--utools-bg-card); border: 1px solid var(--utools-border-divider); }
.recent-info { display: flex; flex-direction: column; min-width: 0; gap: 5px; strong { font-size: 14px; } }
.recent-numbers { font-family: ui-monospace, Consolas, monospace; color: var(--utools-primary); font-size: 18px; letter-spacing: 0.05em; word-break: break-all; }
.recent-story { color: var(--utools-text-secondary); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.library-empty { margin: 0; padding: 20px; text-align: center; color: var(--utools-text-secondary); background: var(--utools-bg-card); border: 1px dashed var(--utools-border-primary); border-radius: 10px; font-size: 13px; }

@media (max-width: 960px) {
  .path-steps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 780px) {
  .workbench { grid-template-columns: 1fr; }
  .association-panel { border-left: 0; border-top: 1px solid var(--utools-border-divider); }
}
@media (max-width: 560px) {
  .number-memory-page { padding: 16px 12px 28px; }
  .page-header h1 { font-size: 23px; }
  .today-bar { align-items: flex-start; flex-direction: column; }
  .composer-panel, .association-panel { padding: 18px 16px; }
  .field-grid, .path-steps { grid-template-columns: 1fr; }
  .path-step { min-height: 128px; }
}
@media (prefers-reduced-motion: reduce) {
  .path-step { transition: none; &:hover { transform: none; } }
}
</style>
