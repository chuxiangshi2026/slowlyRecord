<template>
  <view class="add-word-container" :class="themeClass">
    <AppBackground />
    <!-- 落点提示：告知词将加入哪个词库，可点击切换 -->
    <view class="bank-tip" @click="goToWordbank">
      <text class="bank-tip-text">添加到：{{ currentBankName }}</text>
      <text class="bank-tip-arrow">切换 ›</text>
    </view>

    <!-- 拍照/相册识别加词：跳翻译页自动拉起 OCR，识别后批量勾选加入 -->
    <view class="bank-tip ocr-entry" @click="goOcrAdd">
      <text class="bank-tip-text">拍照或相册识别加词</text>
      <text class="bank-tip-arrow">›</text>
    </view>

    <!-- 输入单词/词组/句子 -->
    <view class="form-group">
      <text class="form-label">单词/词组/句子</text>
      <view class="input-row">
        <input 
          class="form-input" 
          v-model="newWord.word"
          placeholder="输入英文（如 take care），或中文反查（如：苹果）"
          @confirm="autoTranslate"
        />
        <button class="btn-translate" :loading="translating" @click="autoTranslate">
          {{ translating ? '翻译中' : '翻译' }}
        </button>
      </view>
    </view>

    <!-- 释义 -->
    <view class="form-group">
      <text class="form-label">释义</text>
      <textarea
        class="form-textarea"
        v-model="newWord.meaning"
        placeholder="释义（自动填充或手动输入）"
        :auto-height="true"
        :maxlength="-1"
      />
    </view>

    <!-- 音标 -->
    <view class="form-group">
      <text class="form-label">音标（可选）</text>
      <input 
        class="form-input" 
        v-model="newWord.phonetic"
        placeholder="如 /ˈæp.əl/"
      />
    </view>

    <!-- 例句（仅 AI 引擎可自动填充时显示） -->
    <view v-if="showExampleField" class="form-group">
      <text class="form-label">例句（可选）</text>
      <textarea
        class="form-textarea"
        v-model="newWord.example"
        placeholder="例句（自动填充或手动输入）"
        :auto-height="true"
        :maxlength="-1"
      />
    </view>

    <view class="form-actions">
      <button class="btn-cancel" @click="goBack">取消</button>
      <button class="btn-confirm" @click="addWord">确定添加</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useMobileWords } from '@/stores/useMobileWords'
import { translateText } from '../utils/translation'
import { inferMobileItemType, normalizeMobileItemText } from '@/stores/useUtils/text'
import { getWordKey } from '@/utils/text-utils'
import { containsChinese, resolveZhEntry } from '@/utils/zh-entry'
import { useTheme } from '@/stores/useTheme'

const theme = useTheme()
const wordsStore = useMobileWords()
const translating = ref(false)
const showExampleField = ref(false)
const newWord = ref({ 
  word: '', 
  meaning: '',
  phonetic: '',
  example: ''
})

// 当前词库名（词库切换后返回时通过 onShow 重新加载刷新）
const currentBankName = computed(() => {
  const bank = wordsStore.getBankById(wordsStore.currentBankId)
  return bank?.name || '默认词库'
})

onShow(() => {
  wordsStore.loadWords()
})

// 中文词条反查：英文作主词、中文作释义（或按设置保留中文主词）
const resolveChineseEntry = async (zhText: string): Promise<boolean> => {
  const entry = await resolveZhEntry(zhText, wordsStore.currentLanguage)
  if (!entry) {
    uni.showToast({ title: '未查到对应英文，请检查翻译设置或手动填写', icon: 'none', duration: 2000 })
    return false
  }
  newWord.value.word = entry.word
  newWord.value.meaning = entry.meaning
  return true
}

// 执行翻译并填充释义（调用方已处理覆盖确认）
const doTranslate = async (wordText: string) => {
  translating.value = true
  try {
    // 英语词库输入中文：按全局设置反查（默认英文主词，中文作释义）
    if (wordsStore.currentLanguage === 'en' && containsChinese(wordText)) {
      await resolveChineseEntry(wordText)
      return
    }
    const result = await translateText(wordText, wordsStore.currentLanguage, 'zh')
    if (result.success && result.translatedText && result.translatedText !== newWord.value.word) {
      newWord.value.meaning = result.translatedText
      if (result.phonetic && !newWord.value.phonetic.trim()) {
        newWord.value.phonetic = result.phonetic
      }
      if (result.examples && result.examples.length > 0 && !newWord.value.example.trim()) {
        const ex = result.examples[0]
        newWord.value.example = ex.english + (ex.chinese ? ' — ' + ex.chinese : '')
        showExampleField.value = true
      }
    } else if (!result.success) {
      console.warn('翻译失败:', result.errorMsg, 'platform:', result.platform)
      uni.showToast({ title: result.errorMsg || '翻译失败，请手动输入释义', icon: 'none', duration: 2000 })
    }
  } catch (e: any) {
    console.error('翻译异常:', e)
    uni.showToast({ title: '翻译异常: ' + (e.message || '未知错误'), icon: 'none', duration: 2000 })
  } finally {
    translating.value = false
  }
}

// 自动翻译：释义框已有内容时先确认覆盖，避免静默无反应
const autoTranslate = async () => {
  const wordText = normalizeMobileItemText(newWord.value.word)
  if (!wordText || translating.value) return
  if (newWord.value.meaning.trim()) {
    uni.showModal({
      title: '重新翻译',
      content: '释义框已有内容，重新翻译将覆盖当前释义，是否继续？',
      confirmText: '覆盖',
      confirmColor: theme.primaryColor,
      success: (res) => {
        if (res.confirm) doTranslate(wordText)
      }
    })
    return
  }
  await doTranslate(wordText)
}

const addWord = async () => {
  let wordText = normalizeMobileItemText(newWord.value.word)
  // 英语词库的中文输入：直接点「确定添加」也先自动反查英文
  if (wordsStore.currentLanguage === 'en' && wordText && containsChinese(wordText)) {
    translating.value = true
    try {
      if (!(await resolveChineseEntry(wordText))) return
    } finally {
      translating.value = false
    }
    wordText = normalizeMobileItemText(newWord.value.word)
  }
  if (!wordText || !newWord.value.meaning.trim()) {
    uni.showToast({ title: '请填写单词/词组/句子和释义', icon: 'none' })
    return
  }
  // 查重：同词（忽略大小写与空白差异）已在当前词库时阻止添加
  const language = wordsStore.currentLanguage
  const key = getWordKey(wordText, language)
  if (wordsStore.words.some(w => getWordKey(w.word, language) === key)) {
    uni.showToast({ title: '该词已在词库中', icon: 'none' })
    return
  }
  try {
    await wordsStore.addWord({
      word: wordText,
      itemType: inferMobileItemType(wordText, language),
      meaning: newWord.value.meaning.trim(),
      phonetic: newWord.value.phonetic.trim() || undefined,
      example: newWord.value.example.trim() || undefined,
      addTime: Date.now(),
      reviewCount: 0,
      nextReviewTime: Date.now() + 24 * 60 * 60 * 1000
    })
    uni.showToast({ title: '添加成功', icon: 'success' })
    setTimeout(() => {
      uni.navigateBack()
    }, 500)
  } catch (e: any) {
    console.error('添加单词失败:', e)
    uni.showToast({ title: '添加失败: ' + (e.message || '未知错误'), icon: 'none' })
  }
}

const goToWordbank = () => {
  uni.navigateTo({ url: '/subPackages/pages-data/wordbank/wordbank' })
}

// 跳翻译页并自动拉起拍照/相册识别（识别结果在那边批量加入当前词库）
const goOcrAdd = () => {
  if (wordsStore.currentLanguage !== 'en') {
    uni.showToast({ title: '拍照加词暂仅支持英语词库', icon: 'none' })
    return
  }
  uni.navigateTo({ url: '/subPackages/pages-tools/translate/translate?autoCapture=all' })
}

const goBack = () => {
  uni.navigateBack()
}
</script>

<style scoped>
.add-word-container {
  padding: 30rpx;
  min-height: 100vh;
}

/* 落点提示条 */
.bank-tip {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: var(--sr-card);
  border-radius: 12rpx;
  padding: 22rpx 24rpx;
  margin-bottom: 30rpx;
}

.bank-tip-text {
  font-size: 26rpx;
  color: var(--sr-text);
}

.bank-tip-arrow {
  font-size: 24rpx;
  color: var(--sr-primary);
}

.form-group {
  margin-bottom: 30rpx;
}

.form-label {
  font-size: 28rpx;
  color: var(--sr-text-2);
  margin-bottom: 12rpx;
  display: block;
}

.form-input {
  height: 80rpx;
  background: var(--sr-card);
  color: var(--sr-text);
  border-radius: 12rpx;
  padding: 0 24rpx;
  font-size: 28rpx;
}

.input-row {
  display: flex;
  gap: 16rpx;
  align-items: center;
}

.input-row .form-input {
  flex: 1;
}

.btn-translate {
  width: 140rpx;
  height: 80rpx;
  background: var(--sr-primary-2);
  color: var(--sr-on-primary);
  border-radius: 12rpx;
  font-size: 26rpx;
  border: none;
  padding: 0;
  flex-shrink: 0;
}

.form-textarea {
  width: 100%;
  min-height: 80rpx;
  background: var(--sr-card);
  color: var(--sr-text);
  border-radius: 12rpx;
  padding: 20rpx 24rpx;
  font-size: 28rpx;
  line-height: 1.5;
  box-sizing: border-box;
}

.form-actions {
  display: flex;
  gap: 20rpx;
  margin-top: 40rpx;
}

.btn-cancel, .btn-confirm {
  flex: 1;
  height: 88rpx;
  border-radius: 12rpx;
  font-size: 30rpx;
  border: none;
}

.btn-cancel {
  background: var(--sr-card-2);
  color: var(--sr-text-2);
}

.btn-confirm {
  background: var(--sr-primary);
  color: var(--sr-on-primary);
}


.add-word-container { min-height: 100vh; background: var(--sr-bg); padding: 22rpx 28rpx calc(48rpx + env(safe-area-inset-bottom)); box-sizing: border-box; }
.bank-tip { background: var(--sr-card); border: 1rpx solid var(--sr-border); border-radius: 18rpx; padding: 0 24rpx; min-height: 92rpx; box-sizing: border-box; display: flex; align-items: center; justify-content: space-between; box-shadow: none; margin-bottom: 14rpx; backdrop-filter: none; }
.ocr-entry { background: var(--sr-primary-bg); color: var(--sr-primary); }
.form-group { background: var(--sr-card); border: 1rpx solid var(--sr-border); border-radius: 22rpx; padding: 24rpx; margin: 20rpx 0 0; box-shadow: var(--sr-shadow); }
.form-label { font-size: 26rpx; font-weight: 500; color: var(--sr-text); margin-bottom: 16rpx; }
.form-input, .form-textarea { background: var(--sr-bg); border: 1rpx solid var(--sr-border); border-radius: 14rpx; font-size: 27rpx; color: var(--sr-text); }
.form-input { height: 84rpx; }
.btn-translate { background: var(--sr-primary-bg); color: var(--sr-primary); }
.form-actions { display: flex; gap: 20rpx; margin-top: 30rpx; }
.form-actions button { margin: 0; height: 90rpx; line-height: 90rpx; border-radius: 20rpx; font-size: 28rpx; }
.btn-cancel { background: var(--sr-card); color: var(--sr-text-2); border: 1rpx solid var(--sr-border); }
.btn-confirm { background: var(--sr-primary); color: var(--sr-on-primary); }

</style>