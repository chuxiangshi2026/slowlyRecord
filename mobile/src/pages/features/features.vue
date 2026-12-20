<template>
  <view class="features-container" :class="themeClass">
    <AppBackground />
    <view class="section-title">全部功能</view>
    <view class="menu-list">
      <view class="menu-item" v-for="item in features" :key="item.text" @click="item.action">
        <view class="menu-icon" :class="item.cls">{{ item.icon }}</view>
        <view class="menu-info">
          <text class="menu-text">{{ item.text }}</text>
          <text class="menu-desc">{{ item.desc }}</text>
          <text v-if="item.text === '记忆测试' && testBestText" class="menu-best">{{ testBestText }}</text>
        </view>
        <text class="menu-arrow">›</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { getMemoryTestBest } from '@/utils/memory-test-best'
import { WORD_BOOK_ENABLED, QUIZ_ENABLED, PHYSICS_LAB_ENABLED } from '@/utils/feature-flags'

// 「全部功能」列表页：收纳首页宫格收敛后移除的入口，路由保持不变
const navigate = (url: string) => {
  uni.navigateTo({ url })
}

// 记忆测评历史最佳（等级优先展示，两个模式取更高者）
const testBestText = computed(() => {
  const color = getMemoryTestBest('color')
  const sequence = getMemoryTestBest('sequence')
  let best = color
  if (sequence && (!best || sequence.level > best.level || (sequence.level === best.level && sequence.score > best.score))) {
    best = sequence
  }
  return best ? `最佳：Lv ${best.level} · ${best.score} 分` : ''
})

const allFeatures = [
  {
    icon: '➕',
    cls: 'add',
    text: '添加单词',
    desc: '手动添加或拍照取词',
    action: () => navigate('/subPackages/pages-tools/add-word/add-word'),
  },
  {
    icon: '📚',
    cls: 'bank',
    text: '词库管理',
    desc: '切换 / 导入 / 管理词库',
    action: () => navigate('/subPackages/pages-data/wordbank/wordbank'),
  },
  {
    icon: '🔤',
    cls: 'phonetic',
    text: '音标学习',
    desc: '音标识别 / 辨音练习',
    action: () => navigate('/subPackages/pages-memory/phonetic-memory/phonetic-memory'),
  },
  {
    icon: '🧩',
    cls: 'phonetic',
    text: '自然拼读',
    desc: '拼读练习 / 听音选词',
    action: () => navigate('/subPackages/pages-memory/phonics/phonics'),
  },
  {
    icon: '🔡',
    cls: 'phonetic',
    text: '字母映射',
    desc: '字母图像联想 / 编码成故事',
    action: () => navigate('/subPackages/pages-memory/letter-memory/letter-memory'),
  },
  {
    icon: '🤖',
    cls: 'ai',
    text: 'AI 记忆助手',
    desc: '搜索 / 建宫殿 / 挂载 / 助记',
    action: () => navigate('/subPackages/pages-tools/ai-assistant/ai-assistant'),
  },
  {
    icon: '🧠',
    cls: 'test',
    text: '记忆测试',
    desc: '测评当前记忆水平',
    action: () => navigate('/subPackages/pages-memory/memory-test/memory-test'),
  },
  {
    icon: '📖',
    cls: 'knowledge',
    text: '知识库',
    desc: '内置知识包学习',
    action: () => navigate('/subPackages/pages-knowledge/knowledge-list'),
  },
  {
    icon: '🏛️',
    cls: 'palace',
    text: '记忆宫殿',
    desc: '查看宫殿 / 按桩过一遍',
    action: () => navigate('/subPackages/pages-memory/memory-palace/list'),
  },
  {
    icon: '🗺️',
    cls: 'palace',
    text: '词集',
    desc: '筛选建页 / 思维导图 / 章节练习',
    action: () => navigate('/subPackages/pages-memory/word-book/list'),
  },
  {
    icon: '💬',
    cls: 'sentences',
    text: '句子收藏',
    desc: '收藏的句子与译文',
    action: () => navigate('/subPackages/pages-memory/sentences/sentences'),
  },
  {
    icon: '🗣️',
    cls: 'speak',
    text: '口语翻译',
    desc: '地道英文口语翻译 / 回复并朗读',
    action: () => navigate('/subPackages/pages-tools/speak/speak'),
  },
  {
    icon: '🌙',
    cls: 'focus',
    text: '专注模式',
    desc: '沉浸式学习 / 连播听词（防熄屏）',
    action: () => navigate('/subPackages/pages-tools/focus/focus'),
  },
  {
    icon: '📈',
    cls: 'graph',
    text: '函数图像',
    desc: '公式 / 函数可视化动态展示',
    action: () => navigate('/subPackages/pages-tools/function-graph/function-graph'),
  },
  {
    icon: '🎯',
    cls: 'quiz',
    text: '知识闯关',
    desc: '五类知识闯关与错题回炉',
    action: () => navigate('/subPackages/pages-quiz/quiz-home'),
  },
  {
    icon: '⚗️',
    cls: 'graph',
    text: '物理实验室',
    desc: '电学 / 光学 / 电磁交互演示',
    action: () => navigate('/subPackages/pages-knowledge/physics-lab'),
  },
]

// 功能入口按开关控制
const features = computed(() => allFeatures.filter(item =>
  (WORD_BOOK_ENABLED || item.text !== '词集')
    && (QUIZ_ENABLED || item.text !== '知识闯关')
    && (PHYSICS_LAB_ENABLED || item.text !== '物理实验室'),
))
</script>

<style scoped>
.features-container {
  min-height: 100vh;
  padding: 20rpx;
}

.section-title {
  font-size: 32rpx;
  font-weight: bold;
  color: var(--sr-text);
  padding: 20rpx 10rpx;
}

.menu-list {
  background: var(--sr-card-glass);
  backdrop-filter: blur(16rpx);
  -webkit-backdrop-filter: blur(16rpx);
  border-radius: 16rpx;
  overflow: hidden;
  box-shadow: var(--sr-shadow);
}

.menu-item {
  display: flex;
  align-items: center;
  padding: 30rpx;
  border-bottom: 1rpx solid var(--sr-border);
}

.menu-item:last-child {
  border-bottom: none;
}

.menu-icon {
  width: 72rpx;
  height: 72rpx;
  border-radius: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32rpx;
  color: #fff;
  margin-right: 24rpx;
}

/* 主色 #52796f 系列的低饱和同族色 */
.menu-icon.add { background: #74937d; }
.menu-icon.bank { background: #52796f; }
.menu-icon.phonetic { background: #6f9a8d; }
.menu-icon.test { background: #3d5a52; }
.menu-icon.ai { background: #4f7a6e; }
.menu-icon.knowledge { background: #83a89a; }
.menu-icon.palace { background: #4a6b62; }
.menu-icon.sentences { background: #8ba89c; }
.menu-icon.speak { background: #5f8577; }
.menu-icon.focus { background: #5c7a6b; }
.menu-icon.graph { background: #6b8f7f; }
.menu-icon.quiz { background: #6b8f7f; }

.menu-info {
  flex: 1;
}

.menu-text {
  font-size: 30rpx;
  color: var(--sr-text);
  display: block;
}

.menu-desc {
  font-size: 24rpx;
  color: var(--sr-text-3);
  margin-top: 6rpx;
  display: block;
}

.menu-best {
  display: inline-block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: var(--sr-primary);
  background: rgba(82, 121, 111, 0.12);
  padding: 2rpx 14rpx;
  border-radius: 18rpx;
}

.menu-arrow {
  font-size: 36rpx;
  color: var(--sr-text-3);
}
</style>
