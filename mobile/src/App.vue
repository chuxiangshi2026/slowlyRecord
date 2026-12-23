<template>
  <view class="app-container">
    <slot />
  </view>
</template>

<script setup lang="ts">
import { onLaunch, onShow, onHide } from '@dcloudio/uni-app'
import { useMobileWords } from './stores/useMobileWords'
import { useTheme } from './stores/useTheme'
import { log } from './utils/logger'
import { initStats } from './utils/stats'

const theme = useTheme()

/** 同步系统主题并重放原生配色（导航栏/tabBar/窗口背景） */
const syncAndApplyTheme = () => {
  theme.syncSystemTheme()
  theme.apply()
}

// 截屏引导：小程序拿不到截图内容，监听到截屏后引导用户从相册选刚截的图做 OCR 加词
let lastShotPromptAt = 0
const onUserCaptureScreen = () => {
  const now = Date.now()
  // 连截多张时只提示一次
  if (now - lastShotPromptAt < 5000) return
  lastShotPromptAt = now
  uni.showModal({
    title: '检测到截图',
    content: '是否识别截图中的单词并加入词库？',
    confirmText: '识别单词',
    confirmColor: theme.primaryColor,
    success: (res) => {
      if (!res.confirm) return
      const pages = getCurrentPages()
      const current = pages[pages.length - 1]?.route || ''
      // 已在翻译页时直接触发识别，避免重复 navigateTo 同一页面报错
      if (current === 'subPackages/pages-tools/translate/translate') {
        uni.$emit('translate:autoCapture', 'album')
      } else {
        uni.navigateTo({ url: '/subPackages/pages-tools/translate/translate?autoCapture=album' })
      }
    },
  })
}

onLaunch(() => {
  log.i('App Launch')
  syncAndApplyTheme()
  initStats()

  // 跟随系统主题变化
  // #ifdef MP-WEIXIN || MP-TOUTIAO
  uni.onThemeChange?.(syncAndApplyTheme)
  // #endif
  // #ifdef APP-PLUS || H5
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', syncAndApplyTheme)
  // #endif

  // 截屏加词引导（仅小程序支持截屏事件）
  // #ifdef MP-WEIXIN || MP-TOUTIAO
  uni.onUserCaptureScreen?.(onUserCaptureScreen)
  // #endif
})

onShow(() => {
  log.i('App Show')
  syncAndApplyTheme()
})

onHide(() => {
  log.i('App Hide')
  useMobileWords().flushDirtyBanks().catch((err) => {
    log.e('App Hide 持久化单词失败:', err)
  })
})
</script>

<style>
@import './assets/theme-glass.css';
@import './assets/theme-palettes.css';

page {
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Segoe UI', 'Microsoft YaHei', sans-serif;
  --sr-bg: #edf3ee;
  --sr-card: #fcfefb;
  --sr-card-raised: #ffffff;
  --sr-card-2: #e5efe7;
  --sr-border: #c9dccf;
  --sr-primary: #3b705f;
  --sr-primary-deep: #285448;
  --sr-primary-bg: #ddece1;
  --sr-on-primary: #ffffff;
  --sr-text: #1e2f27;
  --sr-text-2: #50665a;
  --sr-text-3: #5c7064;
  --sr-accent: #b87b2e;
  --sr-accent-bg: #f5e9d4;
  --sr-focus-bg: #d5e8da;
  --sr-focus-card: #fbfefa;
  --sr-focus-panel: #eaf3eb;
  --sr-focus-text: #1e2f27;
  --sr-focus-muted: #50675b;
  --sr-focus-accent: #3b705f;
  --sr-focus-on-accent: #ffffff;
  --sr-focus-border: #afcdb7;
  --sr-focus-soft: #e2efe5;
  --sr-focus-overlay: rgba(20,42,33,.58);
  --sr-focus-danger: #b34f47;
  --sr-card-glass: #fcfefb;
  --sr-primary-2: #3b705f;
  --sr-text-strong: #1e2f27;
  --sr-danger: #b4554b;
  --sr-danger-bg: #fff0f0;
  --sr-warning: #c07a2b;
  --sr-text-secondary: var(--sr-text-2);
  --sr-header-grad: var(--sr-card);
  --sr-mask: rgba(24, 38, 31, 0.42);
  --sr-shadow: 0 10rpx 30rpx rgba(36, 56, 46, 0.065);
  --sr-radius: 24rpx;
  color-scheme: light dark;
  background-color: var(--sr-bg);
  color: var(--sr-text);
}

.theme-light {
  color-scheme: light;
}

page > view {
  position: relative;
  z-index: 0;
  /* 根节点背景兜底：page 元素上的 --sr-* 变量恒为浅色（主题/配色包类挂在根 view 上），
     根节点没设背景的页面在深色模式下会漏出 page 的浅色底。此处用根 view 上的变量兜底，
     类选择器（.sr-page 等）特异性更高，已自带背景的页面不受影响。 */
  min-height: 100vh;
  background: var(--sr-bg);
  color: var(--sr-text);
}

.theme-dark {
  --sr-bg: #141c18;
  --sr-card: #1d2823;
  --sr-card-raised: #24312a;
  --sr-card-2: #27362e;
  --sr-border: #354a3f;
  --sr-primary: #85c9aa;
  --sr-primary-deep: #3c6955;
  --sr-primary-bg: #253b31;
  --sr-on-primary: #10241c;
  --sr-text: #e8f0eb;
  --sr-text-2: #b3c4ba;
  --sr-text-3: #9db1a5;
  --sr-accent: #e5b86b;
  --sr-accent-bg: #3a3022;
  --sr-focus-bg: #1d3b31;
  --sr-focus-card: #274b3e;
  --sr-focus-panel: #315a4a;
  --sr-focus-text: #f2f8f4;
  --sr-focus-muted: #c2dccf;
  --sr-focus-accent: #85c9aa;
  --sr-focus-on-accent: #122b21;
  --sr-focus-border: #4b7a66;
  --sr-focus-soft: #3a6b56;
  --sr-focus-overlay: rgba(7,18,14,.78);
  --sr-focus-danger: #f0a39b;
  --sr-card-glass: #1d2823;
  --sr-primary-2: #85c9aa;
  --sr-text-strong: #e8f0eb;
  --sr-danger: #f0a39b;
  --sr-danger-bg: rgba(240, 163, 155, 0.12);
  --sr-warning: #e5b86b;
  --sr-text-secondary: var(--sr-text-2);
  --sr-header-grad: var(--sr-card);
  --sr-mask: rgba(7, 18, 14, 0.62);
  --sr-shadow: 0 10rpx 30rpx rgba(0, 0, 0, 0.24);
}

.sr-page {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 24rpx 28rpx calc(40rpx + env(safe-area-inset-bottom));
  background: var(--sr-bg);
  color: var(--sr-text);
}
.sr-surface {
  background: var(--sr-card);
  border: 1rpx solid var(--sr-border);
  border-radius: var(--sr-radius);
  box-shadow: var(--sr-shadow);
}
.sr-section-title {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
  line-height: 1.4;
  color: var(--sr-text);
}
.sr-list {
  overflow: hidden;
}
.sr-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 96rpx;
  box-sizing: border-box;
  padding: 24rpx 28rpx;
  border-bottom: 1rpx solid var(--sr-border);
}
.sr-row:last-child {
  border-bottom: 0;
}
.sr-row-hover {
  background: var(--sr-card-2);
}
.sr-btn-primary,
.sr-btn-secondary {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 88rpx;
  border-radius: 20rpx;
  font-size: 29rpx;
  font-weight: 500;
  line-height: 1.2;
}
.sr-btn-primary {
  background: var(--sr-primary);
  color: var(--sr-on-primary);
}
.sr-btn-secondary {
  background: var(--sr-card-2);
  color: var(--sr-text);
}

.app-container {
  min-height: 100vh;
  padding-bottom: env(safe-area-inset-bottom);
  padding-left: env(safe-area-inset-left);
  padding-right: env(safe-area-inset-right);
}
</style>
