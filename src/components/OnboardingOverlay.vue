<template>
  <transition name="fade">
    <div v-if="visible" class="onboarding-overlay" @click.self="close()">
      <div class="onboarding-card">
        <!-- 关闭按钮 -->
        <div class="close-btn" @click="close()">×</div>

        <!-- 第一屏：欢迎 + 导入词库（导入是唯一主路径） -->
        <div v-if="currentScreen === 0" class="screen">
          <div class="hero">🧠</div>
          <h2>欢迎使用慢记</h2>
          <p class="slogan">基于艾宾浩斯遗忘曲线的记忆训练</p>
          <p class="slogan-sub">在快要忘记的时候提醒你复习</p>

          <!-- 主推：轻量体验词库，第一天就能完成第一次复习 -->
          <div class="starter-card" :class="{ disabled: importing !== '' }">
            <span class="bank-emoji">🚀</span>
            <div class="bank-info">
              <div class="bank-name">{{ STARTER_BANK_NAME }}</div>
              <div class="bank-desc">取自四级词库前 50 词 · 点卡片上的「认识 / 不认识」就能开始</div>
            </div>
          </div>
          <el-button
              class="starter-btn"
              type="primary"
              size="large"
              :loading="importing === STARTER_BANK_ID"
              :disabled="importing !== '' && importing !== STARTER_BANK_ID"
              @click="importStarter()"
          >{{ importing === STARTER_BANK_ID ? '导入中…' : '导入并开始复习' }}</el-button>

          <!-- 次级：完整词库全量导入 -->
          <div class="bank-section">
            <p class="section-title">或导入完整词库：</p>
            <div class="bank-list">
              <div
                v-for="bank in recommendedBanks"
                :key="bank.id"
                class="bank-item"
                :class="{ disabled: importing !== '' }"
                @click="importBank(bank.id)"
              >
                <span class="bank-emoji">{{ bank.emoji }}</span>
                <div class="bank-info">
                  <div class="bank-name">{{ bank.name }}</div>
                  <div class="bank-desc">{{ bank.desc }} · {{ bank.wordCount }} 词</div>
                </div>
                <span class="bank-action">{{ importing === bank.id ? '导入中…' : '导入' }}</span>
              </div>
            </div>
          </div>

          <div class="screen-footer">
            <el-button text size="small" @click="skip">跳过，随便看看</el-button>
          </div>
        </div>

        <!-- 第二屏：核心功能 -->
        <div v-else-if="currentScreen === 1" class="screen">
          <h2>核心功能</h2>
          <div class="feature-list">
            <div class="feature-item">
              <span class="feature-emoji">📅</span>
              <div class="feature-info">
                <div class="feature-name">复习</div>
                <div class="feature-desc">到点提醒，卡片过一遍就能记住</div>
              </div>
            </div>
            <div class="feature-item">
              <span class="feature-emoji">✏️</span>
              <div class="feature-info">
                <div class="feature-name">拼写</div>
                <div class="feature-desc">看释义默写单词，专治拼不对</div>
              </div>
            </div>
            <div class="feature-item">
              <span class="feature-emoji">📸</span>
              <div class="feature-info">
                <div class="feature-name">{{ captureFeatureName }}</div>
                <div class="feature-desc">{{ captureFeatureDesc }}</div>
              </div>
            </div>
          </div>

          <div class="screen-footer">
            <el-button text @click="prevScreen">← 上一步</el-button>
            <el-button text @click="nextScreen">下一步 →</el-button>
          </div>
        </div>

        <!-- 第三屏：开始使用 -->
        <div v-else class="screen">
          <div class="hero">🎉</div>
          <h2>准备好了</h2>
          <p class="slogan">开始你的记忆之旅吧</p>

          <div class="tips">
            <p>💡 提示：{{ usageTip }}</p>
            <p class="privacy-tip">
              <a href="#" @click.prevent="privacyVisible = true">查看隐私说明</a>
            </p>
          </div>

          <div class="screen-footer">
            <el-button type="primary" size="large" @click="close()">开始使用</el-button>
          </div>
        </div>

        <!-- 进度指示 -->
        <div class="dots">
          <span
            v-for="i in 3"
            :key="i"
            class="dot"
            :class="{ active: i - 1 === currentScreen }"
            @click="goToScreen(i - 1)"
          ></span>
        </div>
      </div>
    </div>
  </transition>
  <PrivacyDialog v-model="privacyVisible"/>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { importFromBuiltinWordBank } from '@/utils/wordbank-manager'
import { importStarterWords, STARTER_BANK_ID, STARTER_BANK_NAME } from '@/utils/starter-wordbank'
import { useWordsStore } from '@/stores/words'
import { isWeb } from '@/adapters/platform'
import { collectHint } from '@/utils/platform-hints'
import { trackEvent } from '@/utils/stats'
import PrivacyDialog from '@/components/PrivacyDialog.vue'

const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', v: boolean): void
  // finish 附带导入结果：导入成功关闭时 imported=true，宿主据此给出首次复习引导
  (e: 'finish', payload?: { imported?: boolean }): void
}>()

const wordsStore = useWordsStore()
const currentScreen = ref(0)
const importing = ref('')
const privacyVisible = ref(false)

const isWebEnv = isWeb()

const captureFeatureName = computed(() => (isWebEnv ? '翻译加词' : '截图取词'))
const captureFeatureDesc = computed(() =>
  isWebEnv
    ? '手动输入或导入单词，自动翻译后加入词库'
    : '划词/截图自动翻译收集'
)
const usageTip = computed(() => {
  if (isWebEnv) {
    return '学习进度保存在当前浏览器；换设备时用「同步」生成同步码即可带走数据'
  }
  return collectHint()
})

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

watch(visible, (value) => {
  if (value) trackEvent('onboarding', 'view')
}, { immediate: true })

// 推荐词库（与小程序端一致：四级/六级/考研）
const recommendedBanks = [
  { id: 'cet4', name: '四级词汇', emoji: '📘', desc: '大学英语四级核心词汇', wordCount: 3739 },
  { id: 'cet6', name: '六级词汇', emoji: '📗', desc: '大学英语六级核心词汇', wordCount: 2078 },
  { id: 'kaoyan', name: '考研词汇', emoji: '📙', desc: '研究生入学考试核心词汇', wordCount: 4533 },
]

const close = (payload?: { imported?: boolean }) => {
  // 导入进行中禁止关闭：浮层若被关掉，本次导入成功后还会补发一次 finish
  if (importing.value) return
  visible.value = false
  emit('finish', payload)
}

const skip = () => {
  close()
}

const nextScreen = () => {
  if (currentScreen.value < 2) {
    currentScreen.value++
  }
}

const prevScreen = () => {
  if (currentScreen.value > 0) {
    currentScreen.value--
  }
}

const goToScreen = (index: number) => {
  currentScreen.value = index
}

// 导入完整词库（次级操作）
async function importBank(bankId: string) {
  await runImport(bankId, bankId, (targetBankId) => importFromBuiltinWordBank(targetBankId, bankId))
}

// 导入体验词库（前 50 词主路径，埋点以 starter50 区分全量导入）
async function importStarter() {
  await runImport(STARTER_BANK_ID, STARTER_BANK_ID, (targetBankId) => importStarterWords(targetBankId))
}

// 导入词库共用流程：确保词库 → 执行导入 → 刷新列表 → 埋点 → 关闭并通知宿主
async function runImport(
  importingKey: string,
  trackLabel: string,
  importer: (targetBankId: string) => Promise<{ success: boolean; count: number; error?: string }>
) {
  if (importing.value) return
  importing.value = importingKey

  try {
    // 确保有当前词库
    await wordsStore.listWords()
    const currentBankId = wordsStore.currentWordBankId
    if (!currentBankId) {
      ElMessage.error('未找到当前词库，请先在设置中创建词库')
      return
    }

    const result = await importer(currentBankId)
    if (result.success) {
      // 导入直接写 DB，Store 内的 words 仍是导入前的快照；不刷新会显示“已导入”但总数仍为 0
      await wordsStore.listWords()
      trackEvent('onboarding', 'bank_import', trackLabel, result.count)
      // 成功提示统一由宿主（Word.vue 导入后引导）给出，浮层不再弹 toast，避免双 toast；
      // 失败分支仍在这里给出可见错误
      // 先结束导入态再关闭：close() 在导入期间会被拦截，内部关闭必须放行
      importing.value = ''
      close({ imported: true })
    } else {
      ElMessage.error(result.error || '导入失败，请重试')
    }
  } catch (e: any) {
    console.error('导入词库失败:', e)
    ElMessage.error(e?.message || '导入失败，请重试')
  } finally {
    // 成功分支已在 close 前清空；这里只兜底失败/异常/提前 return 路径
    if (importing.value === importingKey) importing.value = ''
  }
}
</script>

<style scoped lang="scss">
.onboarding-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}

.onboarding-card {
  background: var(--utools-bg-primary);
  border-radius: 12px;
  width: 90%;
  max-width: 500px;
  max-height: 80vh;
  overflow-y: auto;
  padding: 30px;
  position: relative;
  box-shadow: 0 12px 48px rgba(0, 0, 0, 0.15);
}

.close-btn {
  position: absolute;
  top: 12px;
  right: 16px;
  font-size: 28px;
  color: var(--utools-text-tertiary);
  cursor: pointer;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  transition: all 0.2s;

  &:hover {
    background: var(--utools-bg-hover);
    color: var(--utools-text-primary);
  }
}

.screen {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.hero {
  font-size: 64px;
  margin-bottom: 16px;
}

h2 {
  font-size: 24px;
  font-weight: 600;
  color: var(--utools-text-primary);
  margin-bottom: 8px;
}

.slogan {
  font-size: 15px;
  color: var(--utools-text-secondary);
  margin-bottom: 4px;
}

.slogan-sub {
  font-size: 13px;
  color: var(--utools-text-tertiary);
  margin-bottom: 24px;
}

.bank-section {
  width: 100%;
  margin-bottom: 20px;
}

.section-title {
  font-size: 14px;
  color: var(--utools-text-secondary);
  margin-bottom: 12px;
  text-align: left;
}

.bank-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* 主推体验词库卡片：主色描边高亮，与大号主按钮组成唯一主路径 */
.starter-card {
  display: flex;
  align-items: center;
  width: 100%;
  box-sizing: border-box;
  background: var(--utools-bg-card);
  border: 1px solid var(--utools-primary);
  border-radius: 10px;
  padding: 14px 16px;
  margin-bottom: 12px;
  text-align: left;

  &.disabled {
    opacity: 0.6;
  }
}

.starter-btn {
  width: 100%;
  margin-bottom: 20px;
  font-size: 15px;
}

.bank-item {
  display: flex;
  align-items: center;
  background: var(--utools-bg-card);
  border-radius: 10px;
  padding: 14px 16px;
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid transparent;

  &:hover {
    border-color: var(--utools-primary);
    background: var(--utools-bg-hover);
  }

  &.disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
}

.bank-emoji {
  font-size: 32px;
  margin-right: 12px;
}

.bank-info {
  flex: 1;
  text-align: left;
}

.bank-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--utools-text-primary);
}

.bank-desc {
  font-size: 12px;
  color: var(--utools-text-tertiary);
  margin-top: 2px;
}

/* 完整词库导入为次级操作：描边样式让位于主按钮 */
.bank-action {
  font-size: 13px;
  color: var(--utools-primary);
  border: 1px solid var(--utools-primary);
  border-radius: 16px;
  padding: 5px 15px;
  white-space: nowrap;
}

.feature-list {
  width: 100%;
  margin-bottom: 20px;
}

.feature-item {
  display: flex;
  align-items: center;
  background: var(--utools-bg-card);
  border-radius: 10px;
  padding: 16px;
  margin-bottom: 12px;
  text-align: left;
}

.feature-emoji {
  font-size: 32px;
  margin-right: 14px;
}

.feature-info {
  flex: 1;
}

.feature-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--utools-text-primary);
}

.feature-desc {
  font-size: 13px;
  color: var(--utools-text-tertiary);
  margin-top: 4px;
}

.tips {
  background: var(--utools-bg-secondary);
  border-radius: 8px;
  padding: 12px 16px;
  margin-bottom: 20px;

  p {
    font-size: 13px;
    color: var(--utools-text-secondary);
    line-height: 1.6;
    margin: 0;
  }

  .privacy-tip {
    margin-top: 6px;

    a {
      color: var(--utools-primary);
      font-size: 12px;
      text-decoration: underline;
      text-underline-offset: 2px;
    }
  }
}

.screen-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  margin-top: 10px;
}

.dots {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-top: 20px;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--utools-border-divider);
  cursor: pointer;
  transition: all 0.2s;

  &.active {
    background: var(--utools-primary);
    width: 24px;
    border-radius: 4px;
  }
}

.fade-enter-active, .fade-leave-active {
  transition: opacity 0.3s;
}

.fade-enter-from, .fade-leave-to {
  opacity: 0;
}
</style>
