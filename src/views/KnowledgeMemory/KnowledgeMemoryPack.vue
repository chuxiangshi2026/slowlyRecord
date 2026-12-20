<template>
  <div class="knowledge-pack-page">
    <!-- 顶部：标题 + 预留按钮（返回已由统一头部承载） -->
    <div class="pack-header">
      <div class="left"></div>
      <div class="center">
        <h2>{{ pack?.name || '知识包练习' }}</h2>
        <span v-if="pack" class="subtitle">{{ pack.items.length }} 条 · 已掌握 {{ masteredCount }}</span>
      </div>
      <div class="right">
        <el-button text :loading="creatingPalace" @click="handleCreatePalace">用记忆宫殿</el-button>
        <el-tooltip effect="dark" content="打印完整表 / 填空自测表" placement="bottom">
          <el-button text :icon="Printer" @click="handlePrint">打印</el-button>
        </el-tooltip>
        <el-tooltip effect="dark" content="保存为图片（完整表 / 填空自测表）" placement="bottom">
          <el-button text :icon="Picture" @click="handleSaveImage">存图</el-button>
        </el-tooltip>
      </div>
    </div>

    <!-- 主体 -->
    <div v-if="!pack" class="pack-empty" v-loading="store.loading">
      <el-empty description="知识包加载中或不存在" />
    </div>

    <template v-else>
      <!-- 视图切换：预览（整表） / 练习 -->
      <div class="view-switch">
        <span :class="['view-chip', {on: viewMode === 'preview'}]" @click="viewMode = 'preview'">预览</span>
        <span :class="['view-chip', {on: viewMode === 'practice'}]" @click="viewMode = 'practice'">练习</span>
      </div>

      <!-- 预览视图：整表展示 -->
      <div v-if="viewMode === 'preview'" class="preview-area">
        <div class="preview-actions">
          <div class="left">
            <!-- math-formulas：可绘制函数汇总入口 -->
            <el-button v-if="plotItems.length" text :icon="TrendCharts" @click="plotListDialogVisible = true">
              函数图像
            </el-button>
          </div>
          <div class="right">
            <el-button type="primary" :icon="VideoPlay" @click="viewMode = 'practice'">开始练习</el-button>
          </div>
        </div>

        <!-- 记忆口诀：有口诀的包在表格上方展示，供对照背诵（超过 4 行默认折叠） -->
        <div v-if="mnemonics.length" class="mnemonics-block">
          <div class="mnemonics-header">
            <el-icon :size="14"><Memo /></el-icon>
            <span>记忆口诀</span>
            <el-button
              v-if="mnemonicRows.length > 4"
              text
              size="small"
              type="primary"
              @click="mnemonicExpanded = !mnemonicExpanded"
            >{{ mnemonicExpanded ? '收起' : `展开全部 ${mnemonicRows.length} 行` }}</el-button>
          </div>
          <div class="mnemonics-lines" :style="{'--koujue-min': (mnemonicSegWidth + 0.6) + 'em'}">
            <div v-for="(row, idx) in visibleMnemonicRows" :key="idx" class="mnemonic-row">
              <span v-for="(seg, si) in row" :key="si" class="koujue">{{ seg }}</span>
            </div>
          </div>
        </div>

        <!-- 乘法表：方正方阵（首行/首列为乘数表头，交叉格为积） -->
        <div v-if="multiplicationGrid" class="mult-grid-wrap">
          <table class="mult-grid">
            <thead>
              <tr>
                <th class="corner">×</th>
                <th v-for="n in multColNumbers" :key="n">{{ n }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, ri) in multiplicationGrid.cells" :key="ri">
                <th>{{ multiplicationGrid.start + ri }}</th>
                <td v-for="(cell, ci) in row" :key="ci">{{ cell?.answer ?? '' }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- 元素周期表：标准 18 列周期律排布（第 6/7 周期第 3 列为镧锕系占位，折行展示在末两行） -->
        <div v-else-if="periodicGrid" class="periodic-table">
          <template v-for="(row, ri) in periodicGrid" :key="ri">
            <div v-if="ri >= F_BLOCK_ROW_START" class="f-row-label">
              {{ ri === F_BLOCK_ROW_START ? '镧系' : '锕系' }}
            </div>
            <!-- f 区行：行首 2 个空位由「镧系/锕系」标签顶替（label span 2 + 16 格 = 18 列），
                 否则 18 格 + 标签会溢出换行，把行末元素（Lu 71 / Lr 103）挤到下一行 -->
            <div
              v-for="(cell, ci) in ri >= F_BLOCK_ROW_START ? row.slice(2) : row"
              :key="ci"
              :class="['element-cell', {empty: !cell}]"
            >
              <template v-if="cell">
                <div class="num">{{ cell.atomicNumber }}</div>
                <div class="symbol">{{ cell.symbol }}</div>
                <div class="name">{{ cell.name }}</div>
              </template>
            </div>
          </template>
        </div>

        <!-- 常用计量单位包：内置换算器（与下方通用表格并存） -->
        <UnitConverter v-if="packId === 'common-units'" />

        <!-- 其余包：通用表格（题 + 答 + extras 附加列 + 函数图像/动画/推导图入口） -->
        <div v-if="!multiplicationGrid && !periodicGrid" class="generic-table-wrap">
          <table class="preview-table">
            <thead>
              <tr>
                <th>题目</th>
                <th>答案</th>
                <th v-for="key in extraKeys" :key="key">{{ key }}</th>
                <th v-if="hasAnyPlot || hasAnyScene || hasAnyImage || hasAnySimulation" class="plot-col">图像/动画</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in sortedItems" :key="item.id">
                <td><span class="item-emoji" v-if="item.imageUrl">{{ item.imageUrl }}</span>{{ item.question }}</td>
                <td>{{ item.answer }}</td>
                <td v-for="key in extraKeys" :key="key">{{ item.extras?.[key] ?? '' }}</td>
                <td v-if="hasAnyPlot || hasAnyScene || hasAnyImage || hasAnySimulation" class="plot-col">
                  <el-button
                    v-if="getMathFormulaPlot(item.id)"
                    text
                    size="small"
                    :icon="TrendCharts"
                    title="查看函数图像"
                    @click="openPlotFor(item)"
                  />
                  <el-button
                    v-if="isSimulationId(item.simulationId)"
                    text
                    size="small"
                    :icon="VideoPlay"
                    title="打开可交互物理实验"
                    @click="openSimulation(item)"
                  >做实验</el-button>
                  <el-button
                    v-if="getSceneAnimation(item.id)"
                    text
                    size="small"
                    :icon="VideoPlay"
                    :title="getSceneAnimation(item.id)?.textOnly ? '查看分步演示' : '查看现象动画'"
                    @click="openSceneFor(item)"
                  />
                  <el-button
                    v-if="item.image"
                    text
                    size="small"
                    :icon="Picture"
                    title="查看推导图"
                    @click="openImageFor(item)"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- 练习视图 -->
      <template v-else>
      <!-- 进度统计 -->
      <div class="progress-row">
        <div class="progress-stat">
          <div class="stat-num">{{ masteredCount }}<span class="stat-total">/{{ totalCount }}</span></div>
          <div class="stat-label">已掌握</div>
        </div>
        <div class="progress-stat">
          <div class="stat-num" :class="{ active: dueCount > 0 }">{{ dueCount }}</div>
          <div class="stat-label">待复习</div>
        </div>
        <div class="progress-stat">
          <div class="stat-num">{{ currentIndex + 1 }}<span class="stat-total">/{{ sessionItems.length }}</span></div>
          <div class="stat-label">当前进度</div>
        </div>
      </div>

      <!-- 模式选择 -->
      <div class="mode-chips">
        <span
          v-for="m in availableModes"
          :key="m.key"
          :class="['mode-chip', { on: currentMode === m.key }]"
          @click="switchMode(m.key)"
        >{{ m.label }}</span>
      </div>

      <!-- 练习卡片 -->
      <div class="practice-area">
        <!-- 已完成 -->
        <div v-if="sessionFinished" class="session-summary">
          <el-result
            :icon="summaryCorrect >= summaryWrong ? 'success' : 'warning'"
            :title="`本轮完成 ${sessionItems.length} 题`"
            :sub-title="`正确 ${summaryCorrect} · 错误 ${summaryWrong}`"
          />
          <div class="summary-actions">
            <el-button type="primary" @click="restartSession">再来一轮</el-button>
            <el-button @click="goBack">返回列表</el-button>
          </div>
        </div>

        <template v-else-if="currentItem">
          <!-- Q→A / A→Q 翻卡 -->
          <div v-if="currentMode === 'q2a' || currentMode === 'a2q'" class="flip-card">
            <div class="prompt-row">
              <div class="prompt-label">{{ currentMode === 'q2a' ? '问题' : '答案' }}</div>
              <el-button v-if="currentPlot" text size="small" :icon="TrendCharts" @click="openPlot">函数图像</el-button>
              <el-button v-if="currentScene" text size="small" :icon="VideoPlay" @click="openScene">{{ currentScene?.textOnly ? '分步演示' : '现象动画' }}</el-button>
              <el-button v-if="isSimulationId(currentItem?.simulationId)" text size="small" type="primary" :icon="VideoPlay" @click="openSimulation(currentItem!)">做实验</el-button>
            </div>
            <div class="prompt-main"><span class="item-emoji" v-if="currentItem.imageUrl">{{ currentItem.imageUrl }}</span>{{ currentMode === 'q2a' ? currentItem.question : currentItem.answer }}</div>

            <div v-if="showAnswer" class="answer-section">
              <div class="answer-label">{{ currentMode === 'q2a' ? '答案' : '问题' }}</div>
              <div class="answer-main">{{ currentMode === 'q2a' ? currentItem.answer : currentItem.question }}</div>
              <img
                v-if="currentMode === 'q2a' && currentItem.image"
                class="formula-img"
                :src="assetUrl(currentItem.image)"
                :alt="currentItem.question"
                title="点击查看推导图"
                @click="openImageFor(currentItem)"
              />
              <div v-if="currentItem.extras && Object.keys(currentItem.extras).length" class="extras-row">
                <el-tag v-for="(value, key) in currentItem.extras" :key="key" size="small" type="info">{{ key }}: {{ value }}</el-tag>
              </div>

              <div class="self-assess">
                <el-button type="success" :icon="CircleCheck" @click="handleSelfAssess(true)">记住了</el-button>
                <el-button type="danger" :icon="CircleClose" @click="handleSelfAssess(false)">没记住</el-button>
              </div>
            </div>

            <div v-else class="flip-actions">
              <el-button type="primary" :icon="View" @click="showAnswer = true">显示答案</el-button>
            </div>
          </div>

          <!-- 四选一 -->
          <div v-else-if="currentMode === 'choice'" class="choice-card">
            <div class="prompt-row">
              <div class="prompt-label">问题</div>
              <el-button v-if="currentPlot" text size="small" :icon="TrendCharts" @click="openPlot">函数图像</el-button>
              <el-button v-if="currentScene" text size="small" :icon="VideoPlay" @click="openScene">{{ currentScene?.textOnly ? '分步演示' : '现象动画' }}</el-button>
              <el-button v-if="isSimulationId(currentItem?.simulationId)" text size="small" type="primary" :icon="VideoPlay" @click="openSimulation(currentItem!)">做实验</el-button>
            </div>
            <div class="prompt-main"><span class="item-emoji" v-if="currentItem.imageUrl">{{ currentItem.imageUrl }}</span>{{ currentItem.question }}</div>
            <div v-if="currentItem.extras && Object.keys(currentItem.extras).length" class="extras-row">
              <el-tag v-for="(value, key) in currentItem.extras" :key="key" size="small" type="info">{{ key }}: {{ value }}</el-tag>
            </div>
            <div class="options-grid">
              <el-button
                v-for="(opt, idx) in options"
                :key="idx"
                :class="['option-btn', { correct: feedback.show && isCorrectOption(opt), wrong: feedback.show && selectedOption === opt && !feedback.correct }]"
                :disabled="feedback.show"
                @click="handleChoice(opt)"
              >{{ opt }}</el-button>
            </div>
          </div>

          <!-- 顺序回忆 -->
          <div v-else-if="currentMode === 'ordered'" class="input-card">
            <div class="prompt-row">
              <div class="prompt-label">
                顺序回忆
                <template v-if="currentItem.order"> · 第 {{ currentItem.order }} 项</template>
              </div>
              <el-button v-if="currentPlot" text size="small" :icon="TrendCharts" @click="openPlot">函数图像</el-button>
              <el-button v-if="currentScene" text size="small" :icon="VideoPlay" @click="openScene">{{ currentScene?.textOnly ? '分步演示' : '现象动画' }}</el-button>
              <el-button v-if="isSimulationId(currentItem?.simulationId)" text size="small" type="primary" :icon="VideoPlay" @click="openSimulation(currentItem!)">做实验</el-button>
            </div>
            <div v-if="previousItem" class="ordered-prompt">
              前一项是 <strong>{{ previousItem.question }}</strong>，下一项是？
            </div>
            <div v-else class="ordered-prompt">
              这是第一项，请回答：
            </div>
            <div class="prompt-main"><span class="item-emoji" v-if="currentItem.imageUrl">{{ currentItem.imageUrl }}</span>{{ currentItem.question }}</div>

            <el-input
              v-model="inputAnswer"
              class="answer-input"
              placeholder="输入下一项的答案..."
              clearable
              @keyup.enter="handleInputSubmit"
            />
            <el-button type="primary" :disabled="!inputAnswer.trim() || feedback.show" @click="handleInputSubmit">提交</el-button>
          </div>

          <!-- 输入模式 -->
          <div v-else-if="currentMode === 'input'" class="input-card">
            <div class="prompt-row">
              <div class="prompt-label">问题</div>
              <el-button v-if="currentPlot" text size="small" :icon="TrendCharts" @click="openPlot">函数图像</el-button>
              <el-button v-if="currentScene" text size="small" :icon="VideoPlay" @click="openScene">{{ currentScene?.textOnly ? '分步演示' : '现象动画' }}</el-button>
              <el-button v-if="isSimulationId(currentItem?.simulationId)" text size="small" type="primary" :icon="VideoPlay" @click="openSimulation(currentItem!)">做实验</el-button>
            </div>
            <div class="prompt-main"><span class="item-emoji" v-if="currentItem.imageUrl">{{ currentItem.imageUrl }}</span>{{ currentItem.question }}</div>
            <div v-if="currentItem.extras && Object.keys(currentItem.extras).length" class="extras-row">
              <el-tag v-for="(value, key) in currentItem.extras" :key="key" size="small" type="info">{{ key }}: {{ value }}</el-tag>
            </div>
            <el-input
              v-model="inputAnswer"
              class="answer-input"
              placeholder="输入答案..."
              clearable
              @keyup.enter="handleInputSubmit"
            />
            <el-button type="primary" :disabled="!inputAnswer.trim() || feedback.show" @click="handleInputSubmit">提交</el-button>
          </div>

          <!-- 反馈条 -->
          <div v-if="feedback.show" class="feedback-bar" :class="feedback.correct ? 'is-correct' : 'is-wrong'">
            <el-icon :size="18"><component :is="feedback.correct ? CircleCheck : CircleClose" /></el-icon>
            <span>{{ feedback.message }}</span>
          </div>
        </template>
      </div>
      </template>
    </template>

    <!-- 底部工具栏 -->
    <div v-if="pack" class="home_footer">
      <div>
        <span class="footer-stat">{{ pack.name }}</span>
      </div>
      <div>
        <el-tooltip effect="dark" content="重置本包进度" placement="top" popper-class="small-tooltip">
          <el-icon :size="20" class="footer-icon" @click="handleResetProgress"><RefreshRight /></el-icon>
        </el-tooltip>
        <el-tooltip effect="dark" content="重新开始" placement="top" popper-class="small-tooltip">
          <el-icon :size="20" class="footer-icon" @click="restartSession"><RefreshRight /></el-icon>
        </el-tooltip>
      </div>
    </div>

    <!-- 函数图像对话框（math-formulas 包可绘制条目） -->
    <el-dialog v-model="plotDialogVisible" title="函数图像" width="640px" append-to-body>
      <FunctionPlot v-if="plotFn" :fn="plotFn" :fn2="plotFn2" :title="plotTitle" :notes="plotNotes" :initial-range="plotRange" :x-label="plotXLabel" :geometry="plotGeometry" :no-area="plotNoArea" />
    </el-dialog>

    <!-- 现象动画对话框（化学方程式等有宏观现象的条目） -->
    <el-dialog v-model="sceneDialogVisible" :title="sceneConfig?.textOnly ? '分步演示' : '现象动画'" width="420px" append-to-body>
      <SceneAnimation v-if="sceneConfig" :config="sceneConfig" />
    </el-dialog>

    <!-- 推导图查看对话框（如圆面积推导示意） -->
    <el-dialog v-model="imageDialogVisible" :title="imageTitle" width="640px" append-to-body>
      <img :src="imageSrc" style="max-width: 100%; display: block; margin: 0 auto" />
    </el-dialog>

    <!-- 函数图像汇总入口：列出本包全部可绘制函数，点击进入绘图 -->
    <el-dialog v-model="plotListDialogVisible" title="函数图像" width="480px" append-to-body>
      <div class="plot-list">
        <div
          v-for="item in plotItems"
          :key="item.id"
          class="plot-list-item"
          @click="openPlotFor(item); plotListDialogVisible = false"
        >
          <span class="q">{{ item.question }}</span>
          <span class="a">{{ item.answer }}</span>
        </div>
      </div>
    </el-dialog>

    <!-- 打印专用容器：屏幕隐藏，打印时仅输出此区域（完整表 / 填空自测表） -->
    <div v-if="pack" class="print-area" :class="printMode">
      <div class="print-title">{{ pack.name }}</div>
      <div class="print-date">{{ printDate }}</div>

      <table class="print-table table-full">
        <thead>
          <tr><th>题目</th><th>答案</th></tr>
        </thead>
        <tbody>
          <tr v-for="item in sortedItems" :key="item.id">
            <td>{{ item.question }}</td>
            <td>{{ item.answer }}</td>
          </tr>
        </tbody>
      </table>

      <table class="print-table table-blank">
        <thead>
          <tr><th>题目</th><th>答案</th></tr>
        </thead>
        <tbody>
          <tr v-for="item in sortedItems" :key="item.id">
            <td>{{ item.question }}</td>
            <td><span class="blank-line"></span></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  Printer,
  Picture,
  View,
  CircleCheck,
  CircleClose,
  RefreshRight,
  TrendCharts,
  VideoPlay,
  Memo,
} from '@element-plus/icons-vue';
import { useKnowledgeMemoryStore } from '@/stores/knowledgeMemory';
import { useMemoryPalaceStore } from '@/stores/memoryPalace';
import type {KnowledgeItem, KnowledgePracticeMode} from '@/types/knowledge-memory';
import { exportTableAsImage } from '@/utils/table-image-export';
import type {TableImageData} from '@/utils/table-image-export';
import FunctionPlot from './components/FunctionPlot.vue';
import UnitConverter from './components/UnitConverter.vue';
import {getMathFormulaPlot} from './function-maps';
import type {ViewRange} from '@/utils/function-plot-util';
import SceneAnimation from './components/SceneAnimation.vue';
import {getSceneAnimation} from './scene-maps';
import {isSimulationId} from '@/utils/physics/simulation-registry';
import type {SceneConfig} from './scene-maps';
import {buildMultiplicationGrid, buildPeriodicTable, F_BLOCK_ROW_START} from './preview-layout';

/** 打印/存图的表格形态 */
type TableForm = 'full' | 'blank';

const route = useRoute();
const router = useRouter();
const store = useKnowledgeMemoryStore();
const palaceStore = useMemoryPalaceStore();
const creatingPalace = ref(false);

const packId = computed<string>(() => {
  const id = route.params.id;
  return Array.isArray(id) ? id[0] : id;
});

const pack = computed(() => store.getPack(packId.value));
/** 记忆口诀（包级可选，每个元素一句/一行；有口诀时预览视图在表格上方展示） */
const mnemonics = computed<string[]>(() => pack.value?.mnemonics ?? []);
/** 口诀每行按全角空格拆成段，段内不再断行，保证列对齐 */
const mnemonicRows = computed<string[][]>(() =>
  mnemonics.value.map(line => line.split(/　+/).filter(seg => seg !== '')),
);
/** 所有口诀段的最大字符数，用于统一每段最小宽度（阶梯形列对齐） */
const mnemonicSegWidth = computed(() =>
  mnemonicRows.value.reduce((max, row) => Math.max(max, ...row.map(seg => seg.length)), 0),
);
/** 口诀超过 4 行时默认折叠 */
const mnemonicExpanded = ref(false);
// 口诀过长（>4 行）时默认整卡折叠，只留标题栏与展开按钮
const visibleMnemonicRows = computed(() =>
  mnemonicRows.value.length > 4 && !mnemonicExpanded.value
    ? []
    : mnemonicRows.value,
);
const masteredCount = computed(() => store.getMasteredCount(packId.value));
const dueCount = computed(() => store.getDueCount(packId.value));
const totalCount = computed(() => store.getTotalCount(packId.value));

/** 打印区域当前形态（完整表 / 填空自测表） */
const printMode = ref<TableForm>('full');
/** 打印表格顶部的日期 */
const printDate = ref('');

/** 页面视图：preview = 整表预览（默认），practice = 练习 */
const viewMode = ref<'preview' | 'practice'>('preview');

/** 按顺序排列的条目（有序包按 order 排序，保证打印顺序正确） */
const sortedItems = computed<KnowledgeItem[]>(() => {
  const p = pack.value;
  if (!p) return [];
  if (p.ordered) {
    return [...p.items].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }
  return p.items;
});

/** 乘法表方阵（仅当条目完整构成 a×b 方阵时非 null） */
const multiplicationGrid = computed(() => (pack.value ? buildMultiplicationGrid(pack.value.items) : null));
/** 方阵列乘数（首行表头） */
const multColNumbers = computed(() => {
  const g = multiplicationGrid.value;
  if (!g) return [];
  return Array.from({length: g.end - g.start + 1}, (_, i) => g.start + i);
});

/** 元素周期表排布（仅 elements 包且序数齐全时非 null；口诀等非元素条目不参与排布） */
const periodicGrid = computed(() => {
  if (packId.value !== 'elements' || !pack.value) return null;
  return buildPeriodicTable(pack.value.items.filter(i => {
    const n = Number.parseInt(String(i.extras?.['序数'] ?? ''), 10);
    return Number.isInteger(n) && n > 0;
  }));
});

/** 通用表格的 extras 附加列（全包出现过的 extras 键，保持出现顺序） */
const extraKeys = computed<string[]>(() => {
  const keys: string[] = [];
  for (const item of sortedItems.value) {
    for (const key of Object.keys(item.extras ?? {})) {
      if (!keys.includes(key)) keys.push(key);
    }
  }
  return keys;
});

/** 本包中可绘制函数图像的条目（math-formulas，按包内顺序） */
const plotItems = computed<KnowledgeItem[]>(() =>
    pack.value ? pack.value.items.filter(i => getMathFormulaPlot(i.id) !== null) : [],
);
const hasAnyPlot = computed(() => plotItems.value.length > 0);

const currentMode = ref<KnowledgePracticeMode>('q2a');
const sessionItems = ref<KnowledgeItem[]>([]);
const currentIndex = ref(0);
const showAnswer = ref(false);
const options = ref<string[]>([]);
const inputAnswer = ref('');
const selectedOption = ref('');
const feedback = ref({show: false, correct: false, message: ''});
const sessionFinished = ref(false);
const summaryCorrect = ref(0);
const summaryWrong = ref(0);

const currentItem = computed<KnowledgeItem | undefined>(() => sessionItems.value[currentIndex.value]);
const previousItem = computed<KnowledgeItem | undefined>(() =>
    currentItem.value ? store.getPreviousOrderedItem(packId.value, currentItem.value) : undefined,
);

/** 函数图像对话框状态 */
const plotDialogVisible = ref(false);
const plotFn = ref<((x: number) => number) | null>(null);
const plotTitle = ref('');
const plotNotes = ref<string[]>([]);
const plotRange = ref<ViewRange | undefined>(undefined);
const plotXLabel = ref<string | undefined>(undefined);
const plotGeometry = ref<'circle' | 'square' | undefined>(undefined);
const plotFn2 = ref<((x: number) => number) | undefined>(undefined);
const plotNoArea = ref(false);
/** 函数图像汇总列表对话框状态 */
const plotListDialogVisible = ref(false);
/** 现象动画对话框状态 */
const sceneDialogVisible = ref(false);
const sceneConfig = ref<SceneConfig | null>(null);
/** 本包中有现象动画的条目 */
const hasAnyScene = computed(() =>
    pack.value ? pack.value.items.some(i => getSceneAnimation(i.id) !== null) : false,
);
/** 当前练习条目的现象动画，无则 null */
const currentScene = computed(() =>
    currentItem.value ? getSceneAnimation(currentItem.value.id) : null,
);

/** 本包中有推导图（image 字段）的条目 */
const hasAnyImage = computed(() => sortedItems.value.some(i => !!i.image));
const hasAnySimulation = computed(() => sortedItems.value.some(i => isSimulationId(i.simulationId)));
/** 推导图查看对话框状态 */
const imageDialogVisible = ref(false);
const imageSrc = ref('');
const imageTitle = ref('');

/** 打开指定条目的推导图查看对话框 */
function openImageFor(item: KnowledgeItem) {
  if (!item.image) return;
  imageSrc.value = assetUrl(item.image);
  imageTitle.value = item.question;
  imageDialogVisible.value = true;
}

/** 任意知识包都能作为宫殿桩位，创建后进入真实挂载/复习页面 */
async function handleCreatePalace() {
  if (!pack.value || creatingPalace.value) return;
  creatingPalace.value = true;
  try {
    const {result, palace} = await palaceStore.importPackAsPalace(packId.value);
    if (!result.ok) {
      ElMessage.error(result.message || '宫殿创建失败');
      return;
    }
    ElMessage.success(`已创建「${palace.name}」，可继续挂载内容或过一遍`);
    await router.push(`/memory-palace/${palace._id}`);
  } catch {
    ElMessage.error('宫殿创建失败，请重试');
  } finally {
    creatingPalace.value = false;
  }
}

/** 打开指定条目的现象动画对话框 */
function openSimulation(item: KnowledgeItem) {
  if (!isSimulationId(item.simulationId)) return;
  router.push({path: '/physics-lab', query: {preset: item.simulationId}});
}

function openSceneFor(item: KnowledgeItem) {
  const scene = getSceneAnimation(item.id);
  if (!scene) return;
  sceneConfig.value = scene;
  sceneDialogVisible.value = true;
}

/** 打开当前练习条目的现象动画对话框 */
function openScene() {
  if (!currentItem.value) return;
  openSceneFor(currentItem.value);
}
/** 当前条目可绘制的函数（条目有映射即可，不限具体包），不可绘制时为 null */
const currentPlot = computed(() =>
    currentItem.value ? getMathFormulaPlot(currentItem.value.id) : null,
);

/** 打开指定条目的函数图像对话框 */
function openPlotFor(item: KnowledgeItem) {
  const plot = getMathFormulaPlot(item.id);
  if (!plot) return;
  plotFn.value = plot.fn;
  plotTitle.value = item.question;
  plotNotes.value = plot.notes ?? [];
  plotRange.value = plot.initialRange;
  plotXLabel.value = plot.xLabel;
  plotGeometry.value = plot.geometry;
  plotFn2.value = plot.fn2;
  plotNoArea.value = plot.noArea ?? false;
  plotDialogVisible.value = true;
}

/** 打开当前练习条目的函数图像对话框 */
function openPlot() {
  if (!currentPlot.value || !currentItem.value) return;
  openPlotFor(currentItem.value);
}

const availableModes = computed(() => {
  const base = [
    {key: 'q2a' as KnowledgePracticeMode, label: 'Q→A 翻卡'},
    {key: 'a2q' as KnowledgePracticeMode, label: 'A→Q 反向'},
    {key: 'choice' as KnowledgePracticeMode, label: '四选一'},
    {key: 'input' as KnowledgePracticeMode, label: '输入模式'},
  ];
  if (pack.value?.ordered) {
    base.push({key: 'ordered' as KnowledgePracticeMode, label: '顺序回忆'});
  }
  return base;
});

onMounted(async () => {
  if (!store.isPackLoaded(packId.value)) {
    await store.loadPack(packId.value).catch((e: unknown) => {
      ElMessage.error(e instanceof Error ? e.message : '知识包加载失败');
    });
  }
  if (pack.value) {
    startSession('q2a');
  }
});

watch(pack, (val) => {
  if (val && sessionItems.value.length === 0) {
    startSession('q2a');
  }
});

function switchMode(mode: KnowledgePracticeMode) {
  if (currentMode.value === mode) return;
  startSession(mode);
}

function startSession(mode: KnowledgePracticeMode) {
  currentMode.value = mode;
  currentIndex.value = 0;
  showAnswer.value = false;
  inputAnswer.value = '';
  selectedOption.value = '';
  feedback.value = {show: false, correct: false, message: ''};
  sessionFinished.value = false;
  summaryCorrect.value = 0;
  summaryWrong.value = 0;

  const p = pack.value;
  if (!p) return;

  if (mode === 'ordered' && p.ordered) {
    sessionItems.value = [...p.items]
      .filter(i => typeof i.order === 'number')
      .sort((a, b) => (a.order! - b.order!));
  } else {
    sessionItems.value = store.pickItemsForSession(packId.value, 10);
  }

  if (mode === 'choice') {
    generateCurrentOptions();
  }
}

function restartSession() {
  startSession(currentMode.value);
}

function generateCurrentOptions() {
  const item = currentItem.value;
  if (!item) return;
  options.value = store.generateChoices(packId.value, item, 'q2a', 4);
}

function goBack() {
  // 统一回到知识库主页（不带 from，否则主页头部「返回」又会跳回本包造成回环）
  router.push('/knowledge-memory');
}

function isCorrectOption(opt: string): boolean {
  const item = currentItem.value;
  if (!item) return false;
  return opt === item.answer;
}

async function handleSelfAssess(isCorrect: boolean) {
  const item = currentItem.value;
  if (!item) return;
  await store.markItem(packId.value, item.id, isCorrect);
  if (isCorrect) summaryCorrect.value++;
  else summaryWrong.value++;
  nextItem();
}

async function handleChoice(opt: string) {
  const item = currentItem.value;
  if (!item || feedback.value.show) return;
  selectedOption.value = opt;
  const isCorrect = store.judgeAnswer(packId.value, item, opt, 'choice');
  await store.markItem(packId.value, item.id, isCorrect);
  showFeedback(isCorrect, isCorrect ? '回答正确' : `正确答案是：${item.answer}`);
  if (isCorrect) summaryCorrect.value++;
  else summaryWrong.value++;
  scheduleNextItem();
}

async function handleInputSubmit() {
  const item = currentItem.value;
  if (!item || feedback.value.show) return;
  const isCorrect = store.judgeAnswer(packId.value, item, inputAnswer.value, currentMode.value);
  await store.markItem(packId.value, item.id, isCorrect);
  const correctText = currentMode.value === 'ordered' && previousItem.value
    ? `${item.question}（${item.answer}）`
    : item.answer;
  showFeedback(isCorrect, isCorrect ? '回答正确' : `正确答案是：${correctText}`);
  if (isCorrect) summaryCorrect.value++;
  else summaryWrong.value++;
  scheduleNextItem();
}

function showFeedback(correct: boolean, message: string) {
  feedback.value = {show: true, correct, message};
}

// 答题后延迟推进定时器：离开页面时清除，避免卸载后继续改状态
let nextItemTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleNextItem() {
  if (nextItemTimer) clearTimeout(nextItemTimer);
  nextItemTimer = setTimeout(() => {
    nextItemTimer = null;
    nextItem();
  }, 1200);
}
onBeforeUnmount(() => {
  if (nextItemTimer) {
    clearTimeout(nextItemTimer);
    nextItemTimer = null;
  }
});

function nextItem() {
  feedback.value = {show: false, correct: false, message: ''};
  showAnswer.value = false;
  inputAnswer.value = '';
  selectedOption.value = '';

  if (currentIndex.value >= sessionItems.value.length - 1) {
    sessionFinished.value = true;
    return;
  }
  currentIndex.value++;
  if (currentMode.value === 'choice') {
    generateCurrentOptions();
  }
}

/** 弹出「完整表 / 填空自测表」选择框，返回所选形态；用户关闭对话框返回 null */
function askTableForm(title: string): Promise<TableForm | null> {
  return ElMessageBox.confirm('「完整表」含答案；「填空自测表」答案留空，供孩子纸笔作答。', title, {
    confirmButtonText: '完整表',
    cancelButtonText: '填空自测表',
    distinguishCancelAndClose: true,
    type: 'info',
  })
    .then(() => 'full' as const)
    .catch((action: string | 'cancel' | 'close') => (action === 'cancel' ? ('blank' as const) : null));
}

/** 构建表格数据：完整表含答案，填空表答案留空 */
function buildTableData(form: TableForm): TableImageData | null {
  const p = pack.value;
  if (!p || p.items.length === 0) return null;
  return {
    title: p.name,
    columns: [
      {header: '题目', values: sortedItems.value.map(i => i.question)},
      {header: '答案', values: sortedItems.value.map(i => (form === 'full' ? i.answer : ''))},
    ],
  };
}

/** 静态资源相对路径 → 完整 URL（知识包 image 字段用） */
function assetUrl(p: string): string {
  return import.meta.env.BASE_URL + p;
}

/** 当前日期，如「2026年9月2日」 */
function formatDate(d: Date = new Date()): string {
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

/** 打印：选择形态后渲染打印容器并调用系统打印 */
async function handlePrint() {
  if (!pack.value?.items.length) return;
  const form = await askTableForm('打印知识包');
  if (!form) return;
  printMode.value = form;
  printDate.value = formatDate();
  // 等 DOM 应用完打印样式后再触发打印
  await nextTick();
  window.print();
}

/** 保存图片：选择形态后用 Canvas 绘制表格并下载 PNG */
async function handleSaveImage() {
  if (!pack.value?.items.length) return;
  const form = await askTableForm('保存图片');
  if (!form) return;
  const data = buildTableData(form);
  if (!data) return;
  try {
    exportTableAsImage(data, {filename: pack.value.name});
    ElMessage.success('图片已保存');
  } catch {
    ElMessage.error('导出失败');
  }
}

async function handleResetProgress() {
  try {
    await ElMessageBox.confirm('确定要清空本知识包的学习进度吗？', '确认重置', {
      confirmButtonText: '重置',
      cancelButtonText: '取消',
      type: 'warning',
    });
    await store.resetPackProgress(packId.value);
    ElMessage.success('进度已重置');
    restartSession();
  } catch {
    // 取消
  }
}
</script>

<style scoped lang="scss">
// 复杂公式预渲染 PNG（与移动端共用 public/knowledgebanks/images/ 产物）
.formula-img {
  display: block;
  max-width: 280px;
  margin-top: 8px;
  background: #fff;
  border-radius: 4px;
  cursor: zoom-in;
}

// 条目配图：emoji 字符大字渲染（知识包 JSON 里 imageUrl 存 emoji）
.item-emoji {
  font-size: 1.5em;
  margin-right: 0.3em;
  vertical-align: middle;
  line-height: 1;
}

.knowledge-pack-page {
  width: 100%;
  min-height: 100vh;
  // 父容器 .home-main 是 column flex 滚动容器，默认 flex-shrink:1 会在内容超高时
  // 把页根钳在 100vh，导致 padding-bottom 失效、末行被固定底栏遮住
  flex-shrink: 0;
  background-color: var(--utools-bg-secondary);
  padding-bottom: 55px;
  box-sizing: border-box;
}

.pack-header {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--utools-border-divider);
  background: var(--utools-bg-card);

  .left, .right {
    flex: 1;
    display: flex;
    align-items: center;
  }

  .right {
    justify-content: flex-end;
    gap: 6px;
  }

  .center {
    text-align: center;
    flex: 2;
    min-width: 0;

    h2 {
      margin: 0;
      font-size: 17px;
      color: var(--utools-text-primary);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .subtitle {
      font-size: 12px;
      color: var(--utools-text-tertiary);
    }
  }
}

.pack-empty {
  padding: 40px 0;
}

.progress-row {
  display: flex;
  gap: 12px;
  padding: 14px 16px;
}

.progress-stat {
  flex: 1;
  background: var(--utools-bg-card);
  border: 1px solid var(--utools-border-primary);
  border-radius: 10px;
  padding: 12px 14px;
  display: flex;
  align-items: baseline;
  gap: 8px;

  .stat-num {
    font-size: 22px;
    font-weight: 700;
    color: var(--utools-text-primary);

    &.active {
      color: var(--utools-primary);
    }
  }

  .stat-total {
    font-size: 13px;
    color: var(--utools-text-tertiary);
    font-weight: 400;
  }

  .stat-label {
    font-size: 12px;
    color: var(--utools-text-tertiary);
  }
}

.mode-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 0 16px 14px;
}

.mode-chip {
  display: inline-flex;
  align-items: center;
  height: 28px;
  padding: 0 12px;
  border-radius: 14px;
  cursor: pointer;
  border: 1px solid var(--utools-border-divider);
  background: var(--utools-bg-card);
  color: var(--utools-text-secondary);
  font-size: 13px;
  transition: all 0.15s;

  &:hover {
    border-color: var(--utools-primary);
    color: var(--utools-primary);
  }

  &.on {
    background: var(--utools-primary);
    color: #fff;
    border-color: var(--utools-primary);
  }
}

.practice-area {
  padding: 0 16px 20px;
}

/* 视图切换（预览 / 练习） */
.view-switch {
  display: flex;
  justify-content: center;
  gap: 8px;
  padding: 12px 16px 4px;
}

.view-chip {
  display: inline-flex;
  align-items: center;
  height: 30px;
  padding: 0 20px;
  border-radius: 15px;
  cursor: pointer;
  border: 1px solid var(--utools-border-divider);
  background: var(--utools-bg-card);
  color: var(--utools-text-secondary);
  font-size: 13px;
  transition: all 0.15s;

  &:hover {
    border-color: var(--utools-primary);
    color: var(--utools-primary);
  }

  &.on {
    background: var(--utools-primary);
    color: #fff;
    border-color: var(--utools-primary);
  }
}

/* 预览视图 */
.preview-area {
  padding: 8px 16px 20px;
}

.preview-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;

  .left, .right {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}

/* 记忆口诀：包级可选助记文本，位于预览表格上方 */
.mnemonics-block {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
  margin-bottom: 14px;
  padding: 8px 14px;
  border: 1px dashed var(--utools-border-primary);
  border-radius: 8px;
  background: var(--utools-bg-card);

  .mnemonics-header {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 12px;
    font-weight: 600;
    color: var(--utools-primary);
    white-space: nowrap;

    .el-button {
      margin-left: auto;
    }
  }

  .mnemonics-lines {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;

    .mnemonic-row {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 2px 6px;
    }

    .koujue {
      display: inline-block;
      min-width: var(--koujue-min);
      text-align: center;
      font-size: 16px;
      font-weight: 600;
      line-height: 1.6;
      color: var(--utools-text-primary);
      letter-spacing: 1px;
      word-break: keep-all;
    }
  }
}

/* 乘法方阵：方正格子，首行/首列为乘数表头 */
.mult-grid-wrap {
  overflow-x: auto;
}

.mult-grid {
  border-collapse: collapse;
  margin: 0 auto;

  th, td {
    border: 1px solid var(--utools-border-primary);
    min-width: 38px;
    height: 38px;
    padding: 0 6px;
    text-align: center;
    font-size: 13px;
  }

  th {
    background: var(--utools-bg-secondary);
    color: var(--utools-text-secondary);
    font-weight: 600;

    &.corner {
      color: var(--utools-text-tertiary);
    }
  }

  td {
    background: var(--utools-bg-card);
    color: var(--utools-text-primary);
  }
}

/* 元素周期表：18 列网格（末两行为镧系/锕系折行，前 2 列放行标签） */
.periodic-table {
  display: grid;
  grid-template-columns: repeat(18, 1fr);
  gap: 4px;
}

.f-row-label {
  grid-column: span 2;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  color: var(--utools-text-tertiary);
  border: 1px dashed var(--utools-border-primary);
  border-radius: 6px;
}

.element-cell {
  border: 1px solid var(--utools-border-primary);
  border-radius: 6px;
  background: var(--utools-bg-card);
  text-align: center;
  padding: 4px 2px;
  min-width: 0;

  &.empty {
    visibility: hidden;
  }

  .num {
    font-size: 10px;
    color: var(--utools-text-tertiary);
  }

  .symbol {
    font-size: 14px;
    font-weight: 700;
    color: var(--utools-primary);
  }

  .name {
    font-size: 11px;
    color: var(--utools-text-secondary);
  }
}

/* 通用预览表格 */
.generic-table-wrap {
  overflow-x: auto;
}

.preview-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;

  th, td {
    border: 1px solid var(--utools-border-primary);
    padding: 6px 10px;
    text-align: center;
  }

  th {
    background: var(--utools-bg-secondary);
    color: var(--utools-text-secondary);
    font-weight: 600;
  }

  td {
    background: var(--utools-bg-card);
    color: var(--utools-text-primary);
  }

  .plot-col {
    width: 48px;
  }
}

/* 函数图像汇总列表 */
.plot-list {
  display: flex;
  flex-direction: column;
  gap: 8px;

  .plot-list-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 12px;
    border: 1px solid var(--utools-border-primary);
    border-radius: 8px;
    background: var(--utools-bg-card);
    cursor: pointer;
    transition: all 0.15s;

    &:hover {
      border-color: var(--utools-primary);
    }

    .q {
      font-size: 14px;
      font-weight: 600;
      color: var(--utools-text-primary);
    }

    .a {
      font-size: 13px;
      color: var(--utools-text-secondary);
      word-break: break-all;
    }
  }
}

.flip-card,
.choice-card,
.input-card {
  background: var(--utools-bg-card);
  border: 1px solid var(--utools-border-primary);
  border-radius: 12px;
  padding: 24px 20px;
  text-align: center;
}

.prompt-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;

  .prompt-label {
    margin-bottom: 0;
  }
}

.prompt-label {
  font-size: 12px;
  color: var(--utools-text-tertiary);
  margin-bottom: 10px;
  letter-spacing: 0.5px;
}

.prompt-main {
  font-size: 32px;
  font-weight: 700;
  color: var(--utools-text-primary);
  margin-bottom: 16px;
  word-break: break-all;
  line-height: 1.3;
}

.extras-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  margin-bottom: 20px;
}

.answer-section {
  border-top: 1px dashed var(--utools-border-divider);
  padding-top: 20px;
  margin-top: 10px;

  .answer-label {
    font-size: 12px;
    color: var(--utools-text-tertiary);
    margin-bottom: 8px;
  }

  .answer-main {
    font-size: 24px;
    font-weight: 600;
    color: var(--utools-primary);
    margin-bottom: 16px;
    word-break: break-all;
  }
}

.flip-actions,
.self-assess {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-top: 10px;
}

.options-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-top: 10px;

  .option-btn {
    height: auto;
    min-height: 44px;
    white-space: normal;
    line-height: 1.3;

    &.correct {
      background: var(--utools-success);
      color: #fff;
      border-color: var(--utools-success);
    }

    &.wrong {
      background: var(--utools-danger);
      color: #fff;
      border-color: var(--utools-danger);
    }
  }
}

.ordered-prompt {
  font-size: 14px;
  color: var(--utools-text-secondary);
  margin-bottom: 12px;

  strong {
    color: var(--utools-primary);
  }
}

.answer-input {
  max-width: 360px;
  margin: 0 auto 16px;
  display: block;
}

.feedback-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 16px;
  padding: 10px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;

  &.is-correct {
    background: rgba(103, 194, 58, 0.12);
    color: var(--utools-success);
  }

  &.is-wrong {
    background: rgba(245, 108, 108, 0.12);
    color: var(--utools-danger);
  }
}

.session-summary {
  background: var(--utools-bg-card);
  border: 1px solid var(--utools-border-primary);
  border-radius: 12px;
  padding: 24px;

  .summary-actions {
    display: flex;
    justify-content: center;
    gap: 12px;
    margin-top: 16px;
  }
}

.home_footer {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background-color: var(--utools-bg-card);
  height: 55px;
  border-top: 1px solid var(--utools-border-divider);
  padding: 0 12px;
  box-sizing: border-box;
  color: var(--utools-text-primary);
  z-index: 20;

  > div:first-child {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  > div:last-child {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .footer-stat {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 13px;
    color: var(--utools-text-secondary);
    cursor: pointer;
    transition: all 0.2s;

    &:hover {
      color: var(--utools-primary);
    }
  }

  .footer-icon {
    font-size: 20px;
    padding: 6px;
    border-radius: 6px;
    transition: all 0.2s;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--utools-text-primary);

    &:hover {
      background-color: var(--utools-bg-hover);
      transform: scale(1.1);
    }
  }
}
</style>

<!-- 打印样式（非 scoped，需覆盖全局布局）：
     屏幕隐藏打印容器，打印时隐藏页面其余内容、仅输出表格区域 -->
<style lang="scss">
.print-area {
  display: none;
}

@media print {
  body {
    background: #fff !important;
  }

  .knowledge-pack-page {
    background: #fff !important;
    min-height: 0 !important;
    padding-bottom: 0 !important;
  }

  /* 只保留打印容器，其余（返回栏、统计、模式、练习区、底部栏）全部隐藏 */
  .knowledge-pack-page > *:not(.print-area) {
    display: none !important;
  }

  .print-area {
    display: block;
    color: #000;

    .print-title {
      font-size: 20px;
      font-weight: 700;
      text-align: center;
      margin-bottom: 6px;
    }

    .print-date {
      font-size: 12px;
      color: #555;
      text-align: center;
      margin-bottom: 14px;
    }

    .print-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
      color: #000;

      th, td {
        border: 1px solid #000;
        padding: 5px 10px;
        text-align: center;
      }

      th {
        background: #eee;
        font-weight: 700;
      }

      .blank-line {
        display: inline-block;
        width: 64px;
        height: 1.5px;
        border-bottom: 1.5px solid #000;
        vertical-align: middle;
      }
    }

    /* 两种表格默认隐藏，只显示当前选中的形态对应的表格 */
    .print-table.table-full,
    .print-table.table-blank {
      display: none;
    }

    &.full .table-full {
      display: table;
    }

    &.blank .table-blank {
      display: table;
    }
  }
}
</style>
