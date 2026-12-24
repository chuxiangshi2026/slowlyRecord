<template>
  <view class="page" :class="themeClass">
    <AppBackground />

    <view class="intro-panel">
      <text class="intro-title">先看桩链，再把故事改成你的话</text>
      <text class="intro-subtitle">左边两位数字对应一个画面，连起来就是整串数字的顺序。</text>
    </view>

    <view v-if="!isEdit" class="example-section">
      <text class="section-caption">从示例开始</text>
      <view class="example-buttons">
        <button v-for="example in examples" :key="example.key" class="example-chip" @click="applyExample(example)">{{ example.title }}</button>
      </view>
    </view>

    <view class="form">
      <view class="form-row">
        <text class="form-label">名称 *</text>
        <input class="form-input" v-model="form.title" placeholder="如：纪念日、门禁密码" maxlength="50" />
      </view>

      <view class="form-row">
        <text class="form-label">要记的数字 *</text>
        <textarea
          class="form-textarea numbers"
          v-model="form.numbers"
          placeholder="如：13912345678"
          auto-height
          maxlength="100"
        />
        <text v-if="form.numbers && !/\d/.test(form.numbers)" class="error-text">请至少输入一位数字</text>
      </view>

      <view v-if="pegLinks.length" class="chain-panel">
        <text class="chain-caption">数字桩拆分（奇数位先取 1 位）</text>
        <view class="chain-grid">
          <view v-for="(link, index) in pegLinks" :key="`${link.number}-${index}`" class="chain-node">
            <text class="node-number">{{ link.number }}</text>
            <text class="node-label">{{ shortLabel(link.description) }}</text>
          </view>
        </view>
        <text class="local-chain-story">本地桩链：{{ localStory }}</text>
      </view>

      <view class="form-row">
        <view class="label-row">
          <text class="form-label">联想故事</text>
          <button class="mini-link-btn" :disabled="!pegLinks.length" @click="fillLocalStory">填入本地骨架</button>
        </view>
        <text v-if="aiStoryGenerated" class="ai-gen-tag">AI生成 · 人工智能生成，仅供参考</text>
        <textarea
          class="form-textarea story-input"
          v-model="form.mnemonic"
          placeholder="把相邻图像写进同一个动作或情节里"
          auto-height
          maxlength="300"
          @input="storyTouched = true"
        />
        <view class="ai-row" v-if="aiStatus.enabled">
          <button
            v-if="aiStatus.customAiReady"
            class="ai-story-btn"
            :disabled="aiBusy || !pegLinks.length"
            @click="generateAiStory"
          >{{ aiBusy ? '正在写故事…' : 'AI 根据数字桩写故事' }}</button>
          <text v-else class="ai-tip">已开启 AI，但未配置自配模型；本地桩链可直接使用</text>
        </view>
        <text v-if="aiError" class="error-text">{{ aiError }}</text>
      </view>

      <view class="form-row">
        <text class="form-label">标签（逗号分隔）</text>
        <input class="form-input" v-model="tagsInput" placeholder="如：家人,常用" />
      </view>

      <view class="form-row">
        <text class="form-label">备注（可选）</text>
        <textarea class="form-textarea" v-model="form.description" placeholder="补充什么时候用、在哪里用…" auto-height />
      </view>
    </view>

    <view class="actions">
      <button class="action-btn secondary" @click="onCancel">取消</button>
      <button v-if="isEdit" class="action-btn danger" @click="onDelete">删除</button>
      <button class="action-btn primary" :disabled="saving" @click="onSubmit">{{ isEdit ? '保存' : '添加' }}</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { useNumberMemory } from '../../../stores/useNumberMemory'
import { pegChainOf, chainToStory, pegNounOf, resolveMobilePegDescription, NUMBER_MEMORY_EXAMPLES } from './peg-chain'
import { getPegSuggestion } from '@/utils/number-memory-preset'
import { DANGER_CONFIRM_COLOR } from '@/utils/ui-colors'
import { generateNumberStory, readNumberStoryAiStatus } from './number-story-ai'

const store = useNumberMemory()
const examples = NUMBER_MEMORY_EXAMPLES
const editingId = ref('')
const isEdit = computed(() => !!editingId.value)
const saving = ref(false)
const storyTouched = ref(false)
const aiBusy = ref(false)
const aiError = ref('')
const aiStoryGenerated = ref(false)
const aiStatus = ref(readNumberStoryAiStatus())

const form = ref({ title: '', numbers: '', description: '', mnemonic: '' })
const tagsInput = ref('')

const pegLinks = computed(() => pegChainOf(form.value.numbers, lookupLabel))
const localStory = computed(() => chainToStory(pegLinks.value))

watch(localStory, (value) => {
  if (!storyTouched.value) form.value.mnemonic = value
})

onLoad((opt: any) => {
  store.load()
  if (opt?.id) {
    editingId.value = decodeURIComponent(opt.id)
    const entry = store.entries.find(item => item._id === editingId.value)
    if (entry) {
      form.value = {
        title: entry.title,
        numbers: entry.numbers,
        description: entry.description || '',
        mnemonic: entry.mnemonic || '',
      }
      storyTouched.value = Boolean(entry.mnemonic)
      tagsInput.value = (entry.tags || []).join(', ')
      uni.setNavigationBarTitle({ title: '编辑数字条目' })
      return
    }
  }
  uni.setNavigationBarTitle({ title: '添加数字条目' })
  const exampleKey = typeof opt?.example === 'string' ? opt.example : ''
  const example = examples.find(item => item.key === exampleKey)
  if (example) applyExample(example)
})

onShow(() => {
  aiStatus.value = readNumberStoryAiStatus()
})

function applyExample(example: typeof examples[number]) {
  storyTouched.value = false
  aiStoryGenerated.value = false
  form.value = {
    title: example.title,
    numbers: example.numbers,
    description: example.description,
    mnemonic: chainToStory(pegChainOf(example.numbers, lookupLabel)),
  }
  tagsInput.value = example.tags.join(', ')
}

function lookupLabel(num: string): string | undefined {
  return resolveMobilePegDescription(num, key => store.getAssociation(key)?.description, getPegSuggestion)
}

function shortLabel(description: string): string {
  return description ? pegNounOf(description) : '待补桩'
}

function fillLocalStory() {
  storyTouched.value = true
  aiStoryGenerated.value = false
  form.value.mnemonic = localStory.value
}

async function generateAiStory() {
  if (aiBusy.value || !pegLinks.value.length) return
  aiBusy.value = true
  aiError.value = ''
  try {
    const chainText = pegLinks.value.map(link => `${link.number}=${shortLabel(link.description)}`).join('，')
    form.value.mnemonic = await generateNumberStory({
      title: form.value.title,
      numbers: form.value.numbers,
      pegChain: chainText,
    })
    storyTouched.value = true
    aiStoryGenerated.value = true
  } catch (error: any) {
    aiError.value = error?.message || 'AI 生成失败，请稍后重试'
  } finally {
    aiBusy.value = false
  }
}

function parseTags(): string[] {
  return tagsInput.value.split(/[,，]/).map(item => item.trim()).filter(Boolean)
}

function onSubmit() {
  if (saving.value) return
  const title = form.value.title.trim()
  const numbers = form.value.numbers.trim()
  if (!title) {
    uni.showToast({ title: '请填写名称', icon: 'none' })
    return
  }
  if (!numbers || !/\d/.test(numbers)) {
    uni.showToast({ title: '请填写要记的数字', icon: 'none' })
    return
  }
  saving.value = true
  const payload = {
    title,
    numbers,
    tags: parseTags(),
    description: form.value.description.trim() || undefined,
    mnemonic: form.value.mnemonic.trim() || localStory.value || undefined,
  }
  const ok = isEdit.value
    ? store.updateEntry(editingId.value, payload)
    : !!store.addEntry(payload) && !store.persistError
  if (!ok || store.persistError) {
    saving.value = false
    uni.showToast({ title: '保存失败，请检查存储空间后重试', icon: 'none' })
    return
  }
  uni.showToast({ title: isEdit.value ? '已保存' : '已添加', icon: 'success' })
  setTimeout(() => uni.navigateBack(), 300)
}

function onDelete() {
  uni.showModal({
    title: '删除条目',
    content: `确定删除「${form.value.title}」吗？`,
    confirmText: '删除',
    confirmColor: DANGER_CONFIRM_COLOR,
    success: (res: any) => {
      if (res.confirm) {
        store.deleteEntry(editingId.value)
        uni.showToast({ title: '已删除', icon: 'success' })
        setTimeout(() => uni.navigateBack(), 300)
      }
    },
  })
}

function onCancel() { uni.navigateBack() }
</script>

<style scoped>
.page { min-height: 100vh; padding: 24rpx 24rpx 200rpx; box-sizing: border-box; }
.intro-panel { padding: 28rpx; margin-bottom: 20rpx; border-radius: 18rpx; background: var(--sr-card); }
.intro-title { display: block; font-size: 30rpx; font-weight: 600; color: var(--sr-text-strong); }
.intro-subtitle { display: block; margin-top: 10rpx; font-size: 24rpx; color: var(--sr-text-2); line-height: 1.6; }
.example-section { padding: 24rpx; margin-bottom: 20rpx; border-radius: 16rpx; background: var(--sr-card); }
.section-caption { display: block; font-size: 24rpx; color: var(--sr-text-2); margin-bottom: 14rpx; }
.example-buttons { display: flex; flex-wrap: wrap; gap: 12rpx; }
.example-chip { margin: 0; padding: 0 20rpx; height: 60rpx; line-height: 60rpx; font-size: 22rpx; border-radius: 30rpx; background: var(--sr-primary-bg); color: var(--sr-primary); }
.form { background: var(--sr-card); border-radius: 18rpx; padding: 28rpx; }
.form-row { margin-bottom: 28rpx; }
.form-label { font-size: 25rpx; font-weight: 500; color: var(--sr-text-2); display: block; margin-bottom: 12rpx; }
.label-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10rpx; }
.label-row .form-label { margin-bottom: 0; }
.form-input { box-sizing: border-box; width: 100%; background: var(--sr-card-2); border-radius: 12rpx; padding: 0 24rpx; height: 80rpx; line-height: 80rpx; font-size: 28rpx; color: var(--sr-text); }
.form-textarea { box-sizing: border-box; width: 100%; background: var(--sr-card-2); border-radius: 12rpx; padding: 20rpx 24rpx; font-size: 28rpx; color: var(--sr-text); min-height: 110rpx; line-height: 1.7; }
.form-textarea.numbers { font-family: 'Courier New', monospace; font-size: 32rpx; letter-spacing: 3rpx; }
.chain-panel { margin: 8rpx 0 28rpx; padding: 20rpx; border-radius: 14rpx; background: var(--sr-primary-bg); }
.chain-caption { display: block; font-size: 22rpx; color: var(--sr-text-2); }
.chain-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12rpx; margin-top: 14rpx; }
.chain-node { padding: 14rpx 8rpx; background: var(--sr-card); border-radius: 12rpx; display: flex; flex-direction: column; align-items: center; }
.node-number { font-size: 32rpx; font-weight: 700; color: var(--sr-primary); font-family: 'Courier New', monospace; }
.node-label { margin-top: 6rpx; font-size: 22rpx; color: var(--sr-text-strong); max-width: 100%; overflow: hidden; white-space: nowrap; }
.local-chain-story { display: block; margin-top: 16rpx; font-size: 22rpx; color: var(--sr-text-2); line-height: 1.6; }
.mini-link-btn { margin: 0; padding: 0 12rpx; height: 48rpx; line-height: 48rpx; background: transparent; color: var(--sr-primary); font-size: 22rpx; }
.mini-link-btn::after { border: none; }
.ai-row { margin-top: 16rpx; }
.ai-story-btn { height: 72rpx; line-height: 72rpx; border-radius: 36rpx; background: var(--sr-primary-bg); color: var(--sr-primary); font-size: 24rpx; }
.ai-story-btn::after { border: none; }
.ai-gen-tag { display: inline-block; margin-bottom: 12rpx; padding: 8rpx 16rpx; border-radius: 10rpx; background: var(--sr-primary-bg); border: 1rpx solid var(--sr-primary); color: var(--sr-primary); font-size: 25rpx; font-weight: 600; line-height: 1.4; }
.ai-tip { font-size: 22rpx; color: var(--sr-text-3); line-height: 1.5; }
.error-text { display: block; margin-top: 10rpx; font-size: 22rpx; color: #d4564e; }
.actions { position: fixed; bottom: 0; left: 0; right: 0; display: flex; gap: 16rpx; padding: 24rpx; background: var(--sr-card); box-shadow: 0 -2rpx 8rpx rgba(0, 0, 0, 0.05); }
.action-btn { flex: 1; height: 88rpx; line-height: 88rpx; border-radius: 44rpx; font-size: 30rpx; border: none; margin: 0; }
.action-btn.primary { background: var(--sr-primary); color: var(--sr-on-primary); }
.action-btn.secondary { background: var(--sr-card-2); color: var(--sr-text-2); }
.action-btn.danger { background: #fee; color: #e64340; flex: 0.7; }
.theme-dark .action-btn.danger { background: rgba(255, 82, 82, 0.15); color: #e57373; }
</style>
