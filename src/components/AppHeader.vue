<template>
  <div class="app-header">
    <span class="page-name">{{ pageTitle }}</span>

    <!-- 更多：模块导航抽屉，所有页面可达 -->
    <span class="header-action" title="更多功能" @click="openMoreDrawer()">☰</span>

    <!-- 非单词页：当前模块的一句话状态摘要 -->
    <span v-if="!isWordPage && pageSummary" class="page-summary">{{ pageSummary }}</span>

    <span class="spacer"></span>

    <!-- 同步异常状态点：正常不显示；同步失败/有未同步改动时红色，同步中灰色 -->
    <span
        v-if="syncDotVisible"
        class="sync-dot"
        :class="{ busy: isSyncing, unsynced: syncUnsynced && !isSyncing }"
        :title="syncDotTitle"
        @click="uiStore.openSyncDialog()"
    ></span>

    <!-- 设置：任意页面可达；从其他页面点击会先回单词页再打开设置抽屉 -->
    <span class="header-action" title="设置" @click="openSettings">⋯</span>

    <!-- 每日目标：chip 是原生 button（Tab 可达，Enter/Space 原生激活），点击 dropdown 查看/修改，无需先完成一次复习；
         aria-expanded 初值随模板给出，展开状态由 el-dropdown 在触发元素上自行维护 -->
    <el-dropdown
        trigger="click"
        popper-class="goal-popper"
        @command="(g: number) => goalStore.setDailyGoal(g)"
    >
      <button
          type="button"
          class="goal-chip"
          :class="{ done: goalStore.reached, bumped: goalBumped }"
          aria-expanded="false"
          aria-haspopup="menu"
          aria-label="每日目标，点击修改"
      >🎯 {{ goalStore.todayCount }}/{{ goalStore.dailyGoal }}</button>
      <template #dropdown>
        <div class="goal-dropdown-body">
          <div class="goal-popover-title">每日目标 · 今日 {{ goalStore.todayCount }}/{{ goalStore.dailyGoal }}</div>
          <el-dropdown-menu>
            <el-dropdown-item
                v-for="g in GOAL_OPTIONS"
                :key="g"
                :command="g"
                :class="{ 'is-active': g === goalStore.dailyGoal }"
            >{{ g }} 词</el-dropdown-item>
          </el-dropdown-menu>
        </div>
      </template>
    </el-dropdown>

    <!-- 打卡 streak：点击进入打卡页 -->
    <span class="streak" :class="{ bumped: streakBumped }" title="连续打卡，点击查看打卡页" @click="goSign">
      🔥 {{ signinStore.streakDays }} 天
    </span>

    <!-- 非主页：返回（优先回来源页面） -->
    <span v-if="!isWordPage" class="back" @click="goBack">← 返回</span>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref, watch} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {useWordsStore} from '@/stores/words';
import {useSigninStore} from '@/stores/signin';
import {useGoalStore, GOAL_OPTIONS} from '@/stores/goal';
import {useSyncStore} from '@/stores/sync';
import {useUiStore} from '@/stores/ui';
import {useNumberMemoryStore} from '@/stores/numberMemory';
import {useTextMemoryStore} from '@/stores/textMemory';
import {useSentencesStore} from '@/stores/sentences';
import {useMemoryStore} from '@/stores/memory';
import {useKnowledgeMemoryStore} from '@/stores/knowledgeMemory';
import {refreshSyncDirty, syncDirty, daysSinceLastSync} from '@/utils/sync-dirty';
import {ElMessage} from 'element-plus';

const route = useRoute();
const router = useRouter();
const wordsStore = useWordsStore();
const signinStore = useSigninStore();
const goalStore = useGoalStore();
const syncStore = useSyncStore();
const uiStore = useUiStore();

// 同步状态点：同步中灰色常显；失败/有未同步改动/从未备份且词库有数据 时提示，点击打开同步弹窗
const isSyncing = computed(() => syncStore.status === 'uploading' || syncStore.status === 'downloading');
const syncFailed = computed(() => /失败/.test(syncStore.resultMessage || ''));
const syncUnsynced = computed(() => syncDirty.value);
const neverSynced = computed(() => daysSinceLastSync() === -1 && wordsStore.count > 0);
const syncDotVisible = computed(() => isSyncing.value || syncFailed.value || syncUnsynced.value || neverSynced.value);
const syncDotTitle = computed(() => {
  if (syncFailed.value) return `同步异常：${syncStore.resultMessage}`;
  if (neverSynced.value) return '还没有备份过数据，点击同步备份';
  if (syncUnsynced.value) return '有未同步改动，点击同步';
  return '正在同步…';
});

// 非单词页顶部状态摘要：按当前路由懒取对应 store，避免首页提前初始化各模块数据
const pageSummary = computed(() => {
  switch (route.name) {
    case 'numberMemory': {
      const s = useNumberMemoryStore();
      const due = s.dueEntries.length;
      return due > 0 ? `⏰ ${due} 条到期` : '';
    }
    case 'textMemory': {
      const s = useTextMemoryStore();
      if (s.currentArticle) {
        const remaining = s.getCurrentArticleRemainingSegments();
        return remaining > 0
          ? `《${s.currentArticle.title}》还剩 ${remaining} 段`
          : `《${s.currentArticle.title}》已练完 🎉`;
      }
      return s.totalArticles > 0 ? `已收集 ${s.totalArticles} 篇` : '';
    }
    case 'sentences': {
      const s = useSentencesStore();
      return s.sentences.length > 0 ? `已收集 ${s.sentences.length} 句` : '';
    }
    case 'memory': {
      const s = useMemoryStore();
      return s.totalTests > 0 ? `已完成 ${s.totalTests} 次` : '';
    }
    case 'knowledgeMemory': {
      const s = useKnowledgeMemoryStore();
      const imported = s.importedIds.length;
      const due = s.importedIds.reduce((sum, id) => sum + s.getDueCount(id), 0);
      if (imported === 0) return '';
      return due > 0 ? `${imported} 个包 · 待复习 ${due} 条` : `${imported} 个包`;
    }
    case 'dictation':
      return wordsStore.forgetCount > 0 ? `待复习 ${wordsStore.forgetCount}` : '今日复习已完成 🎉';
    case 'sign': {
      const now = new Date();
      const monthDays = signinStore.monthSignDays(now.getFullYear(), now.getMonth());
      return `连续 ${signinStore.streakDays} 天 · 本月 ${monthDays} 天`;
    }
    default:
      return '';
  }
});

const isWordPage = computed(() => route.name === 'word');

// 左上角品牌 + 当前页面：慢记单词 / 慢记词集 / 慢记打卡…
const pageTitle = computed(() => {
  const t = (route.meta?.title as string) || '单词';
  return t.startsWith('慢记') ? t : `慢记${t}`;
});

const goSign = () => router.push('/sign');
const goWord = () => router.push('/word');

// 词集子页统一返回模块内上一页；从外部直接进入时先回词集首页。
const goBack = () => {
  if (String(route.name).startsWith('wordBook')) {
    const previous = window.history.state?.back;
    if (route.name === 'wordBookBooks') {
      goWord();
    } else if (typeof previous === 'string' && previous.startsWith('/word-book')) {
      router.back();
    } else {
      router.push('/word-book');
    }
    return;
  }
  const from = route.query.from as string;
  if (from) {
    router.push(from);
    return;
  }
  if (route.query.entry === 'textMemory') {
    router.push('/text-memory');
    return;
  }
  goWord();
};

// 设置入口：任意页面直接打开全局设置抽屉（挂在 Home 层，不再先回单词页）
const openSettings = () => uiStore.openSettingsDrawer();

const openMoreDrawer = () => uiStore.openMoreDrawer();

// 今日首次复习/添加后，轻提示连续打卡天数并触发头部动画
const congratsShown = ref(false);
const streakBumped = ref(false);
const headerMounted = ref(false);

// 每日目标首次达标：一次性鼓励并联动连续打卡天数。
// 同一轮作答里签到先于计数入队，streak watch 先执行、发现目标将达标时跳过（见 streak watch），
// 由这里弹含连续天数的合并消息，保证一天只弹一次；单独达标时再弹一条目标达成。
const goalBumped = ref(false);
const goalCongratsDate = ref('');
watch(
  () => goalStore.reached,
  (reached) => {
    if (!headerMounted.value || !reached) return;
    const today = signinStore.todayStr;
    if (goalCongratsDate.value === today) return;
    goalCongratsDate.value = today;
    goalBumped.value = true;
    setTimeout(() => {
      goalBumped.value = false;
    }, 1200);
    if (!congratsShown.value) {
      congratsShown.value = true;
      ElMessage.success(`🎯 今日目标达成（${goalStore.dailyGoal}/${goalStore.dailyGoal}），已连续打卡 ${signinStore.streakDays} 天`);
    } else {
      ElMessage.success(`🎯 今日目标达成（${goalStore.dailyGoal}/${goalStore.dailyGoal}）`);
    }
  }
);

watch(
  () => signinStore.hasSignedToday,
  (hasSigned) => {
    // 仅在应用启动并完成初始化后，由 false -> true 的第一次变化触发
    if (headerMounted.value && hasSigned && !congratsShown.value) {
      // 同一轮作答里目标也首次达标时，打卡消息并入 goal watch 的合并鼓励（含连续天数），
      // 这里跳过：两者按变更入队顺序 flush（签到先于计数），goal watch 随后执行
      if (goalStore.reached && goalCongratsDate.value !== signinStore.todayStr) return
      congratsShown.value = true;
      streakBumped.value = true;
      ElMessage.success(`已连续打卡 ${signinStore.streakDays} 天`);
      setTimeout(() => {
        streakBumped.value = false;
      }, 1200);
    }
  }
);

onMounted(() => {
  signinStore.loadRecords();
  refreshSyncDirty();
  // 避免应用在已打卡状态下重新打开时重复提示
  setTimeout(() => {
    headerMounted.value = true;
  }, 300);
});
</script>

<style scoped lang="scss">
.app-header {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  font-size: 13px;
  color: var(--utools-text-secondary);
  background: var(--utools-bg-primary);
  border-bottom: 1px solid var(--utools-border-divider);
  user-select: none;

  .page-name {
    font-size: 14px;
    font-weight: 600;
    color: var(--utools-primary);
    margin-right: 10px;
  }

  .page-summary {
    font-size: 12px;
    color: var(--utools-text-tertiary);
  }

  .spacer {
    flex: 1;
  }

  .sync-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #e6a23c;
    margin-right: 6px;
    cursor: pointer;
    flex: none;

    &.busy {
      background: var(--utools-text-tertiary);
      animation: sync-pulse 1.2s ease-in-out infinite;
    }

    &.unsynced {
      background: var(--el-color-warning);
    }
  }

  @keyframes sync-pulse {
    0%, 100% { opacity: 0.35; }
    50% { opacity: 1; }
  }

  .header-action {
    cursor: pointer;
    padding: 0 6px;
    border-radius: 6px;
    font-size: 16px;
    line-height: 1;
    color: var(--utools-text-tertiary);

    &:hover {
      background: var(--utools-bg-hover);
      color: var(--utools-text-primary);
    }
  }

  .goal-chip {
    appearance: none;
    background: none;
    border: none;
    padding: 2px 8px;
    border-radius: 6px;
    font-size: 13px;
    font-family: inherit;
    color: var(--utools-text-secondary);
    cursor: pointer;
    transition: transform 0.2s;

    &:hover {
      background: var(--utools-bg-hover);
    }

    /* 键盘可达性： focus-visible 由 UA 判定（Enter/Space 原生激活弹层），这里只给视觉 */
    &:focus-visible {
      outline: 2px solid var(--utools-primary);
      outline-offset: 1px;
    }

    &.done {
      color: var(--utools-primary);
      font-weight: 600;
    }

    &.bumped {
      animation: streak-bump 1.2s ease;
    }
  }

  .streak {
    cursor: pointer;
    padding: 2px 8px;
    border-radius: 6px;
    color: #b07503;
    transition: transform 0.2s;

    &:hover {
      background: var(--utools-bg-hover);
    }

    &.bumped {
      animation: streak-bump 1.2s ease;
    }
  }

  @keyframes streak-bump {
    0%, 100% { transform: scale(1); }
    25% { transform: scale(1.25); }
    50% { transform: scale(0.95); }
    75% { transform: scale(1.1); }
  }

  .back {
    cursor: pointer;
    padding: 2px 8px;
    border-radius: 6px;
    color: var(--utools-primary);
    white-space: nowrap;
    max-width: 120px;
    overflow: hidden;
    text-overflow: ellipsis;

    &:hover {
      background: var(--utools-bg-hover);
    }
  }
}
</style>

<!-- el-dropdown 弹层 teleport 到 body，需全局样式（限定在 .goal-popper 作用域内） -->
<style lang="scss">
.goal-popper {
  .goal-dropdown-body {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 6px 0 2px;
  }

  .goal-popover-title {
    font-size: 12px;
    color: var(--utools-text-secondary);
    padding: 0 16px 4px;
  }

  /* 当前档位高亮（菜单项为 EP 渲染，选中态只作视觉提示） */
  .el-dropdown-menu__item.is-active {
    color: var(--utools-primary);
    font-weight: 600;

    &::after {
      content: '✓';
      margin-left: 6px;
    }
  }
}
</style>
