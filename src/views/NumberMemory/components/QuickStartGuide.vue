<template>
  <el-dialog
    v-model="visible"
    title="用 3 分钟学会数字记忆"
    width="680px"
    class="quick-start-dialog"
    :close-on-click-modal="true"
    :show-close="true"
    @close="handleClose"
  >
    <div class="guide-progress" aria-label="引导进度">
      <span v-for="(label, index) in stepLabels" :key="label" :class="{ active: currentStep === index, done: currentStep > index }">
        {{ index + 1 }}. {{ label }}
      </span>
    </div>

    <div class="guide-content">
      <template v-if="currentStep === 0">
        <h3>把长数字切成两位一组</h3>
        <p>奇数位号码的第一段只取一位，例如 {{ demoExample.numbers }} 会切成：</p>
        <div class="demo-split">{{ splitPreview }}</div>
        <p class="muted">每一小段对应一个容易想出画面的「数字桩」。下面先用推荐桩演示，之后都可以换成你自己的桩。</p>
        <NumberPegChain :chain="demoChain" />
      </template>

      <template v-else-if="currentStep === 1">
        <h3>把图像串成一条有情节的故事</h3>
        <p>按顺序把图像放进同一个场景，夸张、动作和碰撞越多越好记。下面这句可以直接修改：</p>
        <label class="story-edit-label" for="guide-story">你的联想故事</label>
        <el-input id="guide-story" v-model="demoStory" type="textarea" :rows="3" maxlength="200" />
        <div class="story-order" aria-label="图像对应顺序">
          <span v-for="(item, index) in demoChain" :key="index">{{ item.number }} · {{ item.label }}</span>
        </div>
      </template>

      <template v-else>
        <h3>现在隐藏数字，试着回忆一次</h3>
        <p>回忆「{{ demoExample.title }}」。凭刚才的图像顺序输入完整数字：</p>
        <form class="practice-box" @submit.prevent="checkDemo">
          <label for="guide-answer">试着输入刚才的数字</label>
          <el-input id="guide-answer" v-model="demoAnswer" size="large" placeholder="输入 11 位示例数字" />
          <div class="practice-buttons">
            <el-button @click="resetPractice">重置</el-button>
            <el-button type="primary" native-type="submit" :disabled="!demoAnswer.trim()">核对一下</el-button>
          </div>
        </form>
        <div v-if="checked" class="demo-feedback" :class="{ correct: demoCorrect }" role="status">
          <strong>{{ demoCorrect ? '完全正确，你已经会用了！' : '没关系，对照图像链再试一次。' }}</strong>
          <p>正确数字：{{ demoExample.numbers }}</p>
          <NumberPegChain :chain="demoChain" />
        </div>
      </template>
    </div>

    <template #footer>
      <el-button v-if="currentStep > 0" @click="currentStep--">上一步</el-button>
      <el-button text @click="closeWithoutExample">先自己看看</el-button>
      <el-button v-if="currentStep < 2" type="primary" @click="currentStep++">下一步</el-button>
      <el-button v-else type="primary" @click="useDemo">用这个示例开始</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import NumberPegChain from './NumberPegChain.vue'
import { NUMBER_MEMORY_EXAMPLES, buildNumberPegChain, pegStoryText } from '@/utils/number-memory-peg'
import { isRecallAnswerCorrect } from '@/utils/number-memory-peg'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'finish'): void
  (e: 'useExample', example: typeof NUMBER_MEMORY_EXAMPLES[number]): void
}>()

const stepLabels = ['拆分数字', '串成故事', '主动回忆']
const currentStep = ref(0)
const visible = ref(props.modelValue)
const demoExample = { ...NUMBER_MEMORY_EXAMPLES[1], numbers: '13912345678' }
const demoChain = buildNumberPegChain(demoExample.numbers, [])
const demoStory = ref(pegStoryText(demoChain))
const demoAnswer = ref('')
const checked = ref(false)
const demoCorrect = ref(false)
const splitPreview = demoChain.map(item => item.number).join('  |  ')

watch(() => props.modelValue, (value) => {
  visible.value = value
  if (value) {
    currentStep.value = 0
    demoAnswer.value = ''
    checked.value = false
  }
})
watch(visible, value => emit('update:modelValue', value))

function rememberShown() {
  try { localStorage.setItem('numberMemoryGuideShown', 'true') } catch { /* 忽略本地存储异常 */ }
}

function checkDemo() {
  demoCorrect.value = isRecallAnswerCorrect(demoExample.numbers, demoAnswer.value, 'phone')
  checked.value = true
}

function resetPractice() {
  demoAnswer.value = ''
  checked.value = false
}

function closeWithoutExample() {
  rememberShown()
  visible.value = false
  emit('finish')
}

function useDemo() {
  rememberShown()
  visible.value = false
  emit('useExample', demoExample)
  emit('finish')
}

function handleClose() {
  rememberShown()
  emit('finish')
}
</script>

<style scoped lang="scss">
.guide-progress {
  display: flex; gap: 10px; margin-bottom: 20px;
  span {
    flex: 1; padding: 8px 10px; border-radius: 8px; text-align: center;
    background: var(--utools-bg-secondary); color: var(--utools-text-secondary); font-size: 13px;
    &.active { background: var(--utools-primary-light); color: var(--utools-primary); font-weight: 600; }
    &.done { color: var(--utools-primary); }
  }
}
.guide-content {
  h3 { margin: 0 0 10px; color: var(--utools-text-primary); font-size: 19px; }
  p { color: var(--utools-text-secondary); line-height: 1.65; }
  .muted { font-size: 13px; }
}
.demo-split {
  padding: 16px; border-radius: 10px; background: var(--utools-bg-secondary);
  color: var(--utools-primary); font-size: 24px; font-weight: 700; letter-spacing: 0.06em; text-align: center;
  font-variant-numeric: tabular-nums; word-break: break-word;
}
.story-edit-label, .practice-box label { display: block; margin: 14px 0 8px; font-weight: 600; font-size: 14px; }
.story-order { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; span { font-size: 12px; color: var(--utools-text-secondary); background: var(--utools-bg-secondary); padding: 4px 8px; border-radius: 6px; } }
.practice-buttons { display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px; }
.demo-feedback { margin-top: 16px; padding: 14px 16px; border-radius: 10px; background: var(--utools-bg-secondary); border-left: 4px solid var(--utools-warning); &.correct { border-left-color: var(--utools-primary); } p { margin: 8px 0 0; color: var(--utools-text-primary); font-weight: 600; } }

@media (max-width: 640px) {
  .guide-progress { gap: 4px; span { padding: 6px 4px; font-size: 12px; } }
}
</style>
