<template>
  <view class="speak-page" :class="themeClass">
    <AppBackground />
    <view class="intro">
      <text class="intro-title">🗣️ 口语翻译</text>
      <text class="intro-desc">输入中文想说的话，翻译成英文口语并朗读，照着说即可。</text>
    </view>

    <view class="input-card">
      <textarea
        v-model="input"
        class="input-area"
        placeholder="例如：这家餐厅的菜真不错"
        :maxlength="200"
        auto-height
      />
      <view class="example-chips">
        <view
          v-for="ex in examples"
          :key="ex"
          class="ex-chip"
          @click="input = ex"
        >
          <text>{{ ex }}</text>
        </view>
      </view>
      <button class="btn-generate" :disabled="generating" @click="generate">
        {{ generating ? '翻译中…' : '翻译成英文' }}
      </button>
    </view>

    <view v-if="replyEn" class="reply-card">
      <text class="reply-label">英文口语参考</text>
      <text class="reply-en" @click="speakReply">{{ replyEn }}</text>
      <text v-if="replyZh" class="reply-zh">{{ replyZh }}</text>
      <view class="reply-actions">
        <view class="action-chip" @click="speakReply"><text>🔊 再读一遍</text></view>
        <view class="action-chip" @click="copyReply"><text>📋 复制</text></view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onUnload } from '@dcloudio/uni-app'
import { translateText } from '../utils/translation'
import { speakWord, stopSpeaking } from '@/utils/word-audio'

const examples = ['这家餐厅的菜真不错', '我迷路了，能帮我一下吗', '价格能便宜一点吗']

const input = ref('')
const generating = ref(false)
const replyEn = ref('')
const replyZh = ref('')

onUnload(() => stopSpeaking())

async function generate() {
  const text = input.value.trim()
  if (!text) {
    uni.showToast({ title: '先输入想说的话', icon: 'none' })
    return
  }
  if (generating.value) return
  generating.value = true
  try {
    const res = await translateText(text, 'zh', 'en')
    const translated = String(res.translatedText || res.explains || '').trim()
    if (!res.success || !translated) {
      uni.showModal({ title: '翻译失败', content: res.errorMsg || '翻译服务暂不可用，请稍后再试', showCancel: false })
      return
    }
    replyEn.value = translated
    replyZh.value = text
    speakReply()
  } finally {
    generating.value = false
  }
}

function speakReply() {
  if (!replyEn.value) return
  speakWord(replyEn.value, { language: 'en', userInitiated: true })
}

function copyReply() {
  uni.setClipboardData({
    data: replyEn.value,
    success: () => uni.showToast({ title: '已复制', icon: 'none' }),
  })
}
</script>

<style scoped>
.speak-page {
  min-height: 100vh;
  padding: 24rpx;
}
.intro {
  padding: 16rpx 8rpx 20rpx;
}
.intro-title {
  font-size: 36rpx;
  font-weight: bold;
  color: var(--sr-text);
  display: block;
}
.intro-desc {
  font-size: 24rpx;
  color: var(--sr-text-3);
  margin-top: 10rpx;
  display: block;
  line-height: 1.6;
}
.input-card {
  background: var(--sr-card);
  border-radius: 20rpx;
  padding: 24rpx;
  box-shadow: var(--sr-shadow);
}
.input-area {
  width: 100%;
  min-height: 120rpx;
  font-size: 30rpx;
  color: var(--sr-text);
  background: var(--sr-card-2);
  border-radius: 12rpx;
  padding: 20rpx;
  box-sizing: border-box;
}
.example-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 16rpx;
}
.ex-chip {
  font-size: 22rpx;
  color: var(--sr-text-2);
  background: var(--sr-card-2);
  border: 1rpx solid var(--sr-border);
  border-radius: 24rpx;
  padding: 6rpx 18rpx;
}
.btn-generate {
  margin-top: 24rpx;
  height: 88rpx;
  line-height: 88rpx;
  border-radius: 44rpx;
  background: var(--sr-primary);
  color: var(--sr-on-primary);
  font-size: 30rpx;
  border: none;
}
.btn-generate[disabled] {
  opacity: 0.6;
}
.reply-card {
  margin-top: 24rpx;
  background: var(--sr-card);
  border-radius: 20rpx;
  padding: 32rpx 28rpx;
  box-shadow: var(--sr-shadow);
  border-left: 6rpx solid var(--sr-primary);
}
.reply-label {
  font-size: 24rpx;
  color: var(--sr-primary);
  display: block;
  margin-bottom: 12rpx;
}
.reply-en {
  font-size: 38rpx;
  font-weight: bold;
  color: var(--sr-text);
  line-height: 1.5;
  display: block;
}
.reply-zh {
  font-size: 26rpx;
  color: var(--sr-text-3);
  margin-top: 14rpx;
  display: block;
  line-height: 1.6;
}
.reply-actions {
  display: flex;
  gap: 16rpx;
  margin-top: 28rpx;
}
.action-chip {
  font-size: 24rpx;
  color: var(--sr-primary);
  background: var(--sr-primary-bg);
  border-radius: 28rpx;
  padding: 10rpx 24rpx;
}
</style>
