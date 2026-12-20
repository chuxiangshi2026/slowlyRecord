<template>
  <div class="memory-palace-page">
    <el-alert
      v-if="route.query.articleId || route.query.entryId"
      title="请选择一座宫殿，继续完成内容挂载"
      type="info"
      :closable="false"
      show-icon
    />
    <!-- 筛选排序条（仿 WordFilter chip 风格） -->
    <div class="palace-filter-bar">
      <div class="filter-input-wrap">
        <el-icon class="filter-search-icon"><Search /></el-icon>
        <input
          v-model="searchKeyword"
          class="filter-input"
          placeholder="搜索宫殿名称..."
        />
        <el-icon v-if="searchKeyword" class="filter-clear-icon" @click="searchKeyword = ''"><CircleClose /></el-icon>
      </div>

      <div class="filter-divider"></div>

      <div class="sort-chips">
        <span
          v-for="opt in sortOptions"
          :key="opt.key"
          :class="['schip', { on: sortBy === opt.key }]"
          @click="toggleSort(opt.key)"
        >
          {{ opt.label }}<template v-if="sortBy === opt.key">{{ sortAsc ? '↑' : '↓' }}</template>
        </span>
      </div>

      <span class="match-count">{{ filteredPalaces.length }} 座</span>
    </div>

    <section v-if="!searchKeyword.trim()" class="palace-examples">
      <div class="examples-heading">
        <div>
          <h2>跟着图解案例，建第一座宫殿</h2>
          <p>选一个熟悉场景，一桩挂一项；画面越夸张，回忆越清楚。</p>
        </div>
        <el-button text size="small" @click="examplesExpanded = !examplesExpanded">
          {{ examplesExpanded ? '收起案例' : '查看案例' }}
        </el-button>
      </div>
      <div v-show="examplesExpanded">
        <div class="example-steps">
          <span><b>1</b> 按顺序熟悉位置</span>
          <span><b>2</b> 把内容放进夸张画面</span>
          <span><b>3</b> 沿原路线取回内容</span>
        </div>
        <div class="example-grid">
          <article v-for="example in PALACE_EXAMPLES" :key="example.id" class="example-card">
            <img class="example-image" :src="exampleImage(example.image)" :alt="`${example.title}示意图`" />
            <div class="example-content">
              <h3>{{ example.title }}</h3>
              <p class="example-description">{{ example.description }}</p>
              <p class="example-usage">{{ example.usage }}</p>
              <el-button
                type="primary"
                plain
                size="small"
                :loading="creatingExample === example.id"
                :disabled="!!creatingExample"
                @click="useExample(example)"
              >用这个案例</el-button>
            </div>
          </article>
        </div>
      </div>
    </section>

    <!-- 宫殿卡片列表 -->
    <div class="palace-list-wrapper" v-loading="store.loading">
      <el-empty v-if="filteredPalaces.length === 0">
        <template #description>
          <p class="palace-empty-concept">记忆宫殿：把要记的内容「挂」到一组熟悉的空间位置（桩）上，回忆时按路线过一遍取回</p>
          <p>暂无记忆宫殿，可直接使用上方案例，或点击右下角新建</p>
        </template>
      </el-empty>

      <div
        v-for="palace in filteredPalaces"
        :key="palace._id"
        class="list-item palace-card"
        @click="goDetail(palace._id)"
      >
        <p class="palace-title-line">
          <span class="palace-name" :title="palace.name">{{ palace.name }}</span>
          <span class="palace-badges">
            <el-tag v-if="palace.sourcePackId" size="small" type="success">内置桩库</el-tag>
            <el-tag size="small" type="info">{{ palace.loci.length }} 桩</el-tag>
          </span>
        </p>

        <div class="palace-stats-line">
          已挂载 {{ mountedCounts[palace._id] || 0 }} / {{ palace.loci.length }}
        </div>

        <div class="palace-loci-preview" :title="lociPreview(palace)">
          {{ lociPreview(palace) }}
        </div>

        <div class="operate" @click.stop>
          <div class="operate-group">
            <el-tooltip effect="dark" content="过一遍复习" placement="top" popper-class="small-tooltip">
              <el-icon class="iconHover" :size="20" @click="goReview(palace._id)"><View /></el-icon>
            </el-tooltip>
          </div>
          <div class="operate-group">
            <el-tooltip effect="dark" content="编辑" placement="top" popper-class="small-tooltip">
              <el-icon class="iconHover" :size="20" @click="goEdit(palace._id)"><Edit /></el-icon>
            </el-tooltip>
            <el-tooltip effect="dark" content="删除" placement="top" popper-class="small-tooltip">
              <el-icon class="iconHover" :size="20" @click="handleDelete(palace)"><Delete /></el-icon>
            </el-tooltip>
          </div>
        </div>
      </div>
    </div>

    <!-- 底部工具行（内联布局而非固定底栏） -->
    <div class="palace-toolbar">
      <span class="toolbar-stat">共 {{ store.palaces.length }} 座宫殿</span>
      <div class="toolbar-actions">
        <el-tooltip effect="dark" content="导入内置桩库" placement="top" popper-class="small-tooltip">
          <el-icon :size="20" class="toolbar-icon" @click="showPegImport = true"><Download /></el-icon>
        </el-tooltip>
        <el-tooltip effect="dark" content="新建宫殿" placement="top" popper-class="small-tooltip">
          <el-icon :size="20" class="toolbar-icon" @click="goEdit('')"><Plus /></el-icon>
        </el-tooltip>
      </div>
    </div>

    <!-- 桩库导入：复用统一「添加/导入」对话框，直达宫殿桩库 tab；v-if 保证首次点击才真正加载对话框 chunk -->
    <TextImportDialog v-if="showPegImport" v-model="showPegImport" initial-lib-tab="pegPacks" />
  </div>
</template>

<script setup lang="ts">
import {computed, defineAsyncComponent, onMounted, ref} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {ElMessage, ElMessageBox} from 'element-plus';
import {CircleClose, Delete, Download, Edit, Plus, Search, View} from '@element-plus/icons-vue';
import {useMemoryPalaceStore} from '@/stores/memoryPalace';
import type {Palace} from '@/types/memory-palace';
import {PALACE_EXAMPLES, type PalaceExample} from './palace-examples';

// 导入对话框体量大（含诗词/知识库等子模块），按需加载，首次点击导入时才拉取
const TextImportDialog = defineAsyncComponent(() => import('@/views/TextMemory/components/TextImportDialog.vue'));

const router = useRouter();
const route = useRoute();
const store = useMemoryPalaceStore();

// 桩库导入对话框可见性（组件内自弹，不依赖宿主页面）
const showPegImport = ref(false);
const examplesExpanded = ref(true);
const creatingExample = ref('');

const searchKeyword = ref('');
const sortBy = ref<'time' | 'name' | 'loci'>('time');
const sortAsc = ref(false);
const sortOptions = [
  {key: 'time' as const, label: '创建时间'},
  {key: 'name' as const, label: '名称'},
  {key: 'loci' as const, label: '桩数'},
];

// 各宫殿已挂载数量缓存
const mountedCounts = ref<Record<string, number>>({});

const filteredPalaces = computed(() => {
  let result = [...store.palaces];

  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    result = result.filter(p => p.name.toLowerCase().includes(keyword));
  }

  result.sort((a, b) => {
    let compare = 0;
    switch (sortBy.value) {
      case 'time':
        compare = a.ctime - b.ctime;
        break;
      case 'name':
        compare = a.name.localeCompare(b.name, 'zh-CN');
        break;
      case 'loci':
        compare = a.loci.length - b.loci.length;
        break;
    }
    return sortAsc.value ? compare : -compare;
  });

  return result;
});

onMounted(async () => {
  await store.loadPalaces();
  refreshMountedCounts();
});

// 刷新各宫殿挂载数
function refreshMountedCounts() {
  const counts: Record<string, number> = {};
  for (const p of store.palaces) {
    counts[p._id] = store.mountedCount(p._id);
  }
  mountedCounts.value = counts;
}

function toggleSort(key: 'time' | 'name' | 'loci') {
  if (sortBy.value === key) {
    sortAsc.value = !sortAsc.value;
  } else {
    sortBy.value = key;
    sortAsc.value = key === 'name';
  }
}

// 桩名称预览（前几个）
function lociPreview(palace: Palace): string {
  const names = palace.loci.slice(0, 6).map(l => l.name);
  const suffix = palace.loci.length > 6 ? '…' : '';
  return names.join(' → ') + suffix;
}

function exampleImage(path: string): string {
  return import.meta.env.BASE_URL + path;
}

async function useExample(example: PalaceExample) {
  if (creatingExample.value) return;
  creatingExample.value = example.id;
  try {
    const {result, palace} = await store.importPackAsPalace(example.packId);
    if (!result.ok) {
      ElMessage.error(result.message || '案例创建失败，请重试');
      return;
    }
    refreshMountedCounts();
    ElMessage.success(`已创建「${palace.name}」，点击桩即可挂载要记的内容`);
    router.push({path: `/memory-palace/${palace._id}`, query: route.query});
  } catch {
    ElMessage.error('案例创建失败，请重试');
  } finally {
    creatingExample.value = '';
  }
}

function goDetail(id: string) {
  router.push({path: `/memory-palace/${id}`, query: route.query});
}

function goReview(id: string) {
  router.push({path: `/memory-palace/${id}/review`, query: route.query});
}

function goEdit(id: string) {
  router.push({path: id ? `/memory-palace/edit/${id}` : '/memory-palace/edit', query: route.query});
}

// 删除宫殿
async function handleDelete(palace: Palace) {
  try {
    await ElMessageBox.confirm(
      `确定要删除宫殿「${palace.name}」吗？桩上的挂载会一并删除，但不会删除引用的文章。`,
      '确认删除',
      {confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning'},
    );
    const result = await store.deletePalace(palace._id);
    if (result.ok) {
      ElMessage.success('删除成功');
      // 清理被删宫殿的挂载数缓存，避免残留过期 key
      delete mountedCounts.value[palace._id];
    } else {
      ElMessage.error('删除失败');
    }
  } catch {
    // 用户取消
  }
}
</script>

<style scoped lang="scss">
.memory-palace-page {
  width: 100%;
  background-color: var(--utools-bg-secondary);
  box-sizing: border-box;
}

.palace-examples {
  width: 100%;
  padding: 12px 4% 0;
  box-sizing: border-box;

  .examples-heading {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;

    h2 {
      margin: 0;
      color: var(--utools-text-primary);
      font-size: 15px;
    }

    p {
      margin: 4px 0 0;
      color: var(--utools-text-tertiary);
      font-size: 12px;
      line-height: 1.5;
    }
  }

  .example-steps {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 18px;
    margin: 10px 0;
    color: var(--utools-text-secondary);
    font-size: 12px;

    span {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }

    b {
      color: var(--utools-primary);
      font-size: 13px;
    }
  }

  .example-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(220px, 1fr));
    gap: 10px;
    overflow-x: auto;
    padding-bottom: 4px;
  }

  .example-card {
    min-width: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    background: var(--utools-bg-card);
    border: 1px solid var(--utools-border-divider);
    border-radius: 8px;
  }

  .example-image {
    display: block;
    width: 100%;
    aspect-ratio: 2;
    object-fit: contain;
    background: var(--utools-bg-tertiary);
  }

  .example-content {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    padding: 10px 12px 12px;

    h3 {
      margin: 0;
      color: var(--utools-text-primary);
      font-size: 15px;
    }

    .example-description,
    .example-usage {
      margin: 6px 0;
      font-size: 12px;
      line-height: 1.6;
    }

    .example-description {
      color: var(--utools-text-secondary);
    }

    .example-usage {
      flex: 1;
      color: var(--utools-text-tertiary);
    }
  }
}

// ---- 筛选排序条（chip 风格，与 NumberMemoryEntries 一致） ----
.palace-filter-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 10px;
  background: var(--utools-bg-card);
  border-bottom: 1px solid var(--utools-border-divider);
  font-size: 12px;
}

.filter-input-wrap {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 120px;
  max-width: 260px;
  height: 24px;
  background: var(--utools-bg-tertiary);
  border-radius: 4px;
  border: 1px solid var(--utools-border-divider);
  padding: 0 6px;

  &:focus-within {
    border-color: var(--utools-primary);
  }

  .filter-search-icon,
  .filter-clear-icon {
    font-size: 13px;
    color: var(--utools-text-tertiary);
    flex-shrink: 0;
  }

  .filter-clear-icon {
    cursor: pointer;
    &:hover { color: var(--utools-text-secondary); }
  }

  .filter-input {
    flex: 1;
    border: none;
    outline: none;
    background: transparent;
    font-size: 12px;
    color: var(--utools-text-primary);
    padding: 0 4px;
    height: 100%;
    min-width: 0;

    &::placeholder {
      color: var(--utools-text-tertiary);
    }
  }
}

.filter-divider {
  width: 1px;
  height: 16px;
  background: var(--utools-border-divider);
  flex-shrink: 0;
}

.sort-chips {
  display: flex;
  align-items: center;
  gap: 3px;
  flex-shrink: 0;
}

.schip {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 7px;
  border-radius: 3px;
  cursor: pointer;
  color: var(--utools-text-tertiary);
  user-select: none;
  white-space: nowrap;
  transition: all 0.15s;

  &:hover {
    color: var(--utools-text-primary);
    background: var(--utools-bg-hover);
  }

  &.on {
    color: var(--utools-primary);
    font-weight: 500;
  }
}

.match-count {
  margin-left: auto;
  font-size: 11px;
  color: var(--utools-text-tertiary);
  flex-shrink: 0;
}

.palace-empty-concept {
  font-size: 12px;
  line-height: 1.6;
  color: var(--utools-text-tertiary);
  margin: 0 0 8px;
}

// ---- 列表区域 ----
.palace-list-wrapper {
  width: 100%;
  min-height: 200px;
  padding: 10px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.palace-card {
  width: 92%;
  min-height: auto;
  max-height: none;
  padding: 12px;
  margin-bottom: 8px;
  cursor: pointer;

  .palace-title-line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 16px;
    font-weight: 600;
    margin: 0 0 8px 0;
    color: var(--utools-text-primary);

    .palace-name {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .palace-badges {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }
  }

  .palace-stats-line {
    font-size: 13px;
    color: var(--utools-text-secondary);
    margin-bottom: 6px;
  }

  .palace-loci-preview {
    font-size: 12px;
    color: var(--utools-text-tertiary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    margin-bottom: 8px;
  }

  .operate {
    margin-top: 4px;

    .operate-group {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    .iconHover {
      font-size: 20px;
      padding: 6px;
      border-radius: 6px;
      transition: all 0.2s;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;

      &:hover {
        background-color: var(--utools-bg-hover);
        transform: scale(1.1);
      }
    }
  }
}

// ---- 底部工具行（内联，嵌入宿主页面使用） ----
.palace-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background-color: var(--utools-bg-card);
  height: 40px;
  border-top: 1px solid var(--utools-border-divider);
  padding: 0 12px;
  box-sizing: border-box;
  color: var(--utools-text-primary);

  .toolbar-stat {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 13px;
    color: var(--utools-text-secondary);
  }

  .toolbar-actions {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .toolbar-icon {
    font-size: 20px;
    cursor: pointer;
    padding: 6px;
    border-radius: 6px;
    color: var(--utools-text-primary);
    transition: all 0.2s;

    &:hover {
      background-color: var(--utools-bg-hover);
    }
  }
}
</style>
