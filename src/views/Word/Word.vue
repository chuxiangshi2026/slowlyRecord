    <template>

  <div v-if="!listViewReady" class="word-list-loading" data-testid="word-list-loading" role="status">正在加载单词…</div>
  <!-- 空白态 / 今日复习完成态 -->
  <div v-else-if="showWords" class="empty-state">
    <!-- 词库为空：引导式空白态（三条主收集路径卡片化） -->
    <template v-if="wordsStore.count === 0">
      <p class="empty-tip">还没有单词，从下面任意一种方式开始收集 👇</p>
      <div class="guide-cards">
        <!-- 先用 50 词轻量体验：原生 button（键盘可达），导入中 disabled + aria-busy 防重 -->
        <button
            type="button"
            class="guide-card guide-card-primary"
            :disabled="starterImporting"
            :aria-busy="starterImporting"
            @click="tryImportStarter"
        >
          <span class="g-icon">🚀</span>
          <div>
            <div class="g-title">{{ starterImporting ? '导入中…' : '先用 50 词轻量体验' }}</div>
            <div class="g-desc">取自四级词库前 50 词，导入即可复习</div>
          </div>
          <span class="g-cta">{{ starterImporting ? '导入中…' : '免费开始 →' }}</span>
        </button>
        <template v-if="isWebEnv">
          <button type="button" class="guide-card" @click="emptyAddVisible = true">
            <span class="g-icon">✍️</span>
            <div>
              <div class="g-title">输入或粘贴单词</div>
              <div class="g-desc">自动翻译并加入词库，可一次粘贴多个</div>
            </div>
            <span class="g-cta">手动添加 →</span>
          </button>
          <button type="button" class="guide-card" @click="openImportFromWordBank()">
            <span class="g-icon">📚</span>
            <div>
              <div class="g-title">导入内置词库</div>
              <div class="g-desc">30+ 主题词表，即刻开始复习</div>
            </div>
            <span class="g-cta">选择词库 →</span>
          </button>
        </template>
        <template v-else>
          <button type="button" class="guide-card" @click="showCollectTip('划词添加', '在任意应用选中文字后呼出 uTools，选择「划词添加」即可收入词库')">
            <span class="g-icon">✍️</span>
            <div>
              <div class="g-title">划词添加</div>
              <div class="g-desc">任意界面选中文字，呼出 uTools 一键收入词库</div>
            </div>
            <span class="g-cta">查看 →</span>
          </button>
          <button type="button" class="guide-card" @click="showCollectTip('截图添加', '截图或复制图片后呼出 uTools，选择「截图添加」，OCR 识别批量收入词库')">
            <span class="g-icon">📷</span>
            <div>
              <div class="g-title">截图添加</div>
              <div class="g-desc">截图后呼出 uTools「截图添加」，OCR 批量收入</div>
            </div>
            <span class="g-cta">查看 →</span>
          </button>
          <button type="button" class="guide-card" @click="openImportFromWordBank()">
            <span class="g-icon">📚</span>
            <div>
              <div class="g-title">导入内置词库</div>
              <div class="g-desc">30+ 主题词表，即刻开始复习</div>
            </div>
            <span class="g-cta">选择词库 →</span>
          </button>
        </template>
      </div>
      <div class="empty-actions">
        <el-button size="small" @click="emptyAddVisible = !emptyAddVisible">手动添加</el-button>
      </div>
      <!-- 手动加词输入框 -->
      <div v-if="emptyAddVisible" class="empty-add">
        <el-input
            v-model="emptyAddText"
            size="small"
            placeholder="输入单词或句子：回车加入单词列表，或点「收藏句子」"
            @keyup.enter="handleEmptyAdd"
        />
        <el-button type="primary" size="small" @click="handleEmptyAdd">加入单词列表</el-button>
        <el-button size="small" @click="collectEmptySentence">收藏句子</el-button>
      </div>
    </template>
    <!-- 今日复习完成态 -->
    <template v-else>
      <p class="empty-tip">今日复习已完成 🎉 词库共 {{ wordsStore.count }} 词</p>
      <!-- 明日预告：复用 SRS 到期时间估算；无到期词时给坚持口径 -->
      <p v-if="tomorrowDueCount > 0" class="empty-tip-secondary">明天预计还有 {{ tomorrowDueCount }} 词到期</p>
      <p v-else class="empty-tip-secondary">明天继续，保持连续打卡 🔥</p>
      <!-- 每日目标：入口放在复习完成态，不新增顶层页面 -->
      <div class="goal-setting">
        <span class="goal-label">每日目标</span>
        <el-select v-model="dailyGoalModel" size="small" class="goal-select">
          <el-option v-for="g in GOAL_OPTIONS" :key="g" :label="`${g} 词`" :value="g"/>
        </el-select>
        <span class="goal-progress-text" :class="{ 'goal-reached': goalStore.reached }">今日 {{ goalStore.todayCount }}/{{ goalStore.dailyGoal }}</span>
      </div>
      <el-button text type="primary" size="small" @click="showAll">查看全部单词</el-button>
      <!-- 跨功能引导：完成复习后提示专注模式（可关闭，关闭后不再提示） -->
      <div v-if="showFocusTip" class="cross-tip">
        <span>复习完成！试试专注模式，悬浮窗随时记 →</span>
        <el-button text size="small" type="primary" @click="goFocusMode">去体验</el-button>
        <el-icon class="tip-close" @click="dismissFocusTip"><Close/></el-icon>
      </div>
    </template>
  </div>
  <div v-else class="words-page">
    <!-- 筛选排序面板 -->
    <WordFilter
        ref="wordFilterRef"
        :visible="filterPanelVisible"
        :match-count="showFilteredWords.length"
        :total-count="wordsStore.count"
        @change="onFilterChange"
        @reset="onFilterReset"
        @create-book="openWordBookCreate"
    />
    <div class="words-cards-wrapper" ref="scrollContainer">
      <!--      虚拟滚动,只加载真实dom-->
      <!--      使用 currentWordBankId + 列数 作为 key：切换词库或列数变化时强制重渲染 -->
      <DynamicScroller
          ref="scrollerRef"
          :key="`${wordsStore.currentWordBankId}-${gridItems}`"
          class="scroller"
          :items="wordRows"
          key-field="id"
          :min-item-size="151"
          v-slot="{ item: row, index: rowIndex, active }"
      >
        <DynamicScrollerItem
            :item="row"
            :active="active"
            :size-dependencies="row.sizes"
        >
          <div class="word-row" :style="{ '--cols': Math.max(1, gridItems) }">
            <div v-for="(item, colIndex) in row.words"
                 :key="item._id"
                 class="batch-item-wrap"
                 :class="{ 'batch-selecting': batchMode }">
              <MyListItem
                  :word="item"
                  :disable-actions="batchMode ? 1 : listMode"
                  v-model="wordsStore.words[getIndexInOriginalList(item)]"
                  @delete="deleteWord(getIndexInOriginalList(item))"
                  @toggle-explained="showExplained = -1"
                  @answered="onItemAnswered"
                  @activate="onItemActivate"
                  @ai-tutor="openAiTutor"
                  :showExplained="showExplained"
                  :is-current="wordsStore.shortcutEnabled && item._id === currentWordId"
                  :word-index="rowIndex * gridItems + colIndex"
              />
              <!-- 批量模式：整卡覆盖点击层，避免误触卡片内动作 -->
              <div v-if="batchMode" class="batch-hit" @click.stop="toggleSelectWord(item._id)">
                <span class="batch-check" :class="{ checked: selectedWordIds.has(item._id) }">
                  {{ selectedWordIds.has(item._id) ? '✓' : '' }}
                </span>
              </div>
            </div>
          </div>
        </DynamicScrollerItem>
      </DynamicScroller>

      <!--      <MyListItem v-for="(item,index) in wordsStore.words"
                        :key="index"
                        :word="item"
                        :style="(showOnlyRemembered ? item.remember : item.isReview) ? '': 'display:none' "
                        :disable-actions="showOnlyRemembered"
                        v-model="wordsStore.words[index]"
                        @delete="deleteWord(index)"
                        :ref="(el) => setItemRef(el, index)"
            >
            </MyListItem>-->
    </div>
  </div>

  <div>
    <!-- 抽屉组件化   -->
    <DetailDrawer v-model="drawerVisible" :title="title" :detail-id="currentId"/>
  </div>

  <AiAssistantDialog v-model="wordAiDialogVisible" :word="activeAiWord" @open-settings="openAiModelSettings" />

  <AiWordListDialog
      v-if="aiWordDialogVisible"
      v-model="aiWordDialogVisible"
      :mode="aiWordMode"
      :bank-name="aiWordBankName || wordsStore.currentWordBank?.name"
      :language-name="aiWordLanguageName"
      :existing-words="aiWordExistingWords"
      :scope-words="aiWordScopeWords"
      :scope-label="aiWordScopeLabel"
      @apply="onAiWordListApply"
  />

  <WordBookCreateDialog
      v-model="wordBookCreateVisible"
      :words="showFilteredWords"
      :filter="currentFilter"
      :bank-id="wordsStore.currentWordBankId"
      :bank-name="wordsStore.currentWordBank?.name"
      :language="wordsStore.currentLanguage"
      :locked-book-id="wordBookTargetBookId"
      :locked-chapter-id="wordBookTargetChapterId"
      @created="onWordBookCreated"
  />

  <!-- 截图翻译结果预览对话框 -->
  <el-dialog
      v-model="ocrDialogVisible"
      title="截图识别结果"
      width="500px"
      :close-on-click-modal="false"
  >
    <div v-if="ocrLoading" class="ocr-loading">
      <el-icon class="is-loading">
        <Loading/>
      </el-icon>
      <span>正在识别...</span>
    </div>
    <div v-else-if="ocrError" class="ocr-error">
      <el-icon>
        <Warning/>
      </el-icon>
      <span>{{ ocrError }}</span>
    </div>
    <div v-else class="ocr-content">
      <!-- 识别到的原文 -->
      <div class="ocr-section" v-if="ocrOriginalText">
        <div class="section-title">识别内容：</div>
        <div class="ocr-text">{{ ocrOriginalText }}</div>
      </div>

      <!-- 提取的单词列表 -->
      <div class="ocr-section" v-if="ocrWords.length > 0">
        <div class="section-title">
          提取的单词 ({{ ocrSelectedWords.length }}/{{ ocrWords.length }}):
          <el-checkbox v-model="selectAllWords" @change="handleSelectAll">全选</el-checkbox>
        </div>
        <div class="word-list">
          <el-checkbox-group v-model="ocrSelectedWords">
            <el-checkbox
                v-for="word in ocrWords"
                :key="word"
                :label="word"
                :value="word"
                border
                size="small"
            >
              {{ word }}
            </el-checkbox>
          </el-checkbox-group>
        </div>
      </div>

      <div v-else-if="!ocrError" class="ocr-empty">
        <el-icon>
          <InfoFilled/>
        </el-icon>
        <span>未识别到有效的英文单词</span>
      </div>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <el-button @click="ocrDialogVisible = false">取消</el-button>
        <el-button
            type="primary"
            @click="confirmAddOcrWords"
            :disabled="ocrSelectedWords.length === 0 || ocrLoading"
        >
          添加选中单词 ({{ ocrSelectedWords.length }})
        </el-button>
      </div>
    </template>
  </el-dialog>

  <!-- 词库选择对话框 -->
  <el-dialog
      v-model="wordBankSelectVisible"
      :title="`导入到「${importTargetBankName}」`"
      width="400px"
      :close-on-click-modal="false"
  >
    <div class="wordbank-select-content">
      <el-select v-model="importLang" class="wordbank-lang-select" placeholder="选择语言">
        <el-option
            v-for="lang in languageOptions"
            :key="lang.code"
            :label="lang.nameZh + '（' + lang.name + '）'"
            :value="lang.code"
        />
      </el-select>
      <el-radio-group v-model="selectedImportBank" class="wordbank-radio-group">
        <el-radio
            v-for="bank in filteredImportBankOptions"
            :key="bank.value"
            :label="bank.value"
            border
            class="wordbank-radio"
        >
          {{ bank.label }}（{{ bank.wordCount }}词）
          <span v-if="isWordBankCached(bank.value as WordBankType)" class="cached-tag" title="词库已下载到本地，导入秒完成；未缓存的需先下载">已缓存</span>
        </el-radio>
      </el-radio-group>
      <div v-if="selectedImportBank && EXAMPLES_VARIANT_BANKS.has(selectedImportBank as any)" class="examples-option">
        <el-checkbox v-model="importWithExamples">
          下载带例句版（体积较大，需联网；例句为自编原创/公有领域）
        </el-checkbox>
      </div>
      <div v-if="aiAssistantEnabled" class="import-ai-tools" data-testid="word-import-ai-tools">
        <div class="import-ai-copy">
          <strong>AI 辅助词库</strong>
          <span>不用内置词表也能按描述生成；也可修正当前导入目标词库中的问题词条。</span>
        </div>
        <div class="import-ai-actions">
          <el-button size="small" plain type="primary" data-testid="word-import-ai-generate" @click="openWordAiForBank(importTargetBankId || wordsStore.currentWordBankId, 'generate')">
            AI 生成词表
          </el-button>
          <el-button size="small" plain type="primary" data-testid="word-import-ai-fix" @click="openWordAiForBank(importTargetBankId || wordsStore.currentWordBankId, 'fix')">
            AI 检查修正目标词库
          </el-button>
        </div>
      </div>
    </div>
    <template #footer>
      <div class="dialog-footer">
        <el-button @click="wordBankSelectVisible = false">取消</el-button>
        <el-button type="primary" @click="confirmImportFromBank" :disabled="!selectedImportBank">
          确认导入
        </el-button>
      </div>
    </template>
  </el-dialog>

  <!-- 词库管理对话框 -->
  <el-dialog
      v-model="wordBankManagerVisible"
      title="词库管理"
      width="500px"
      :close-on-click-modal="false"
  >
    <div class="wordbank-manager-content">
      <div class="wordbank-list">
        <div
            v-for="bank in customWordBanks"
            :key="bank.id"
            :class="['wordbank-item', { active: wordsStore.currentWordBankId === bank.id }]"
        >
          <div class="wordbank-info" @click="switchToWordBank(bank.id)">
            <span class="wordbank-name">{{ bank.name }}</span>
            <span class="wordbank-count">{{ bank.words.length }} 词</span>
            <el-tag v-if="bank.isDefault" size="small" type="success">默认</el-tag>
          </div>
          <div class="wordbank-actions">
            <el-button type="primary" link size="small" @click.stop="openImportFromWordBank(bank.id)">导入</el-button>
            <template v-if="aiAssistantEnabled">
              <el-button type="primary" link size="small" @click.stop="openWordAiForBank(bank.id, 'generate')">AI 生成</el-button>
              <el-button type="primary" link size="small" @click.stop="openWordAiForBank(bank.id, 'fix')">AI 修改</el-button>
            </template>
            <el-button
                v-if="!bank.isDefault"
                type="danger"
                link
                size="small"
                @click="confirmDeleteWordBank(bank)"
            >
              <el-icon>
                <Delete/>
              </el-icon>
            </el-button>
          </div>
        </div>
      </div>
      <el-divider/>
      <div class="wordbank-actions-footer">
        <el-button type="primary" @click="showCreateWordBankDialog">
          <el-icon>
            <Plus/>
          </el-icon>
          新建词库
        </el-button>
      </div>
    </div>
  </el-dialog>

  <!-- 新建词库对话框 -->
  <el-dialog
      v-model="createWordBankVisible"
      title="新建词库"
      width="400px"
      :close-on-click-modal="false"
  >
    <div class="create-wordbank-content">
      <el-form :model="newWordBankForm" label-width="80px">
        <el-form-item label="词库名称">
          <el-input
              v-model="newWordBankForm.name"
              placeholder="请输入词库名称"
              maxlength="20"
              show-word-limit
          />
        </el-form-item>
        <el-form-item label="学习语言">
          <el-select v-model="newWordBankForm.language" style="width: 100%">
            <el-option
                v-for="lang in languageOptions"
                :key="lang.code"
                :label="lang.nameZh + '（' + lang.name + '）'"
                :value="lang.code"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="初始内容">
          <el-radio-group v-model="newWordBankForm.initType">
            <el-radio label="empty">空词库</el-radio>
            <el-radio label="import">从系统词库导入</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="newWordBankForm.initType === 'import'" label="选择词库">
          <el-select v-model="newWordBankForm.importBank" placeholder="请选择要导入的词库" style="width: 100%"
                     popper-class="wordbank-import-dropdown">
            <el-option
                v-for="bank in filteredCreateBankOptions"
                :key="bank.value"
                :label="bank.label + '（' + bank.wordCount + '词）'"
                :value="bank.value"
            />
          </el-select>
        </el-form-item>
      </el-form>
    </div>
    <template #footer>
      <div class="dialog-footer">
        <el-button @click="createWordBankVisible = false">取消</el-button>
        <el-button type="primary" @click="confirmCreateWordBank" :disabled="!newWordBankForm.name.trim()">
          创建
        </el-button>
      </div>
    </template>
  </el-dialog>

  <!--     旧版本的写法 @forget="(childValue)=>forget(item,childValue)"-->

  <!-- 批量操作栏（批量模式下显示于底栏上方） -->
  <div v-if="batchMode" class="batch-bar">
    <div class="batch-info">
      <span class="batch-mode-label">批量选择</span>
      <span class="batch-count">已选 {{ selectedWordIds.size }} / {{ showFilteredWords.length }}</span>
    </div>
    <div class="batch-actions">
      <el-button size="small" text @click="toggleSelectAllWords">{{ allVisibleWordsSelected ? '取消全选' : '全选' }}</el-button>
      <el-button size="small" text @click="clearWordSelection">清空</el-button>
      <el-select v-model="batchTargetBankId" size="small" placeholder="移动到词库" class="batch-bank-select">
        <el-option v-for="bank in batchTargetBanks" :key="bank.id" :label="bank.name" :value="bank.id"/>
      </el-select>
      <el-button size="small" type="primary" :disabled="!selectedWordIds.size || !batchTargetBankId" @click="batchMoveWords">移动</el-button>
      <el-button size="small" type="danger" :disabled="!selectedWordIds.size" @click="batchDeleteWords">删除</el-button>
      <el-button size="small" text @click="toggleBatchMode">退出</el-button>
    </div>
  </div>

  <div class="home_footer">
    <div>
      <!-- 当前词库名称显示 -->
      <el-tooltip class="box-item" effect="dark" content="切换 / 管理词库" placement="top" popper-class="small-tooltip">
        <span class="current-bank-name" @click="openWordBankManager">
          <i class="iconfont icon-library"></i>
          {{ wordsStore.currentWordBank?.name || '默认词库' }} ▾
        </span>
      </el-tooltip>
      <el-divider direction="vertical"/>
      <el-tooltip class="box-item" effect="dark" content="到了复习时间、需要现在复习" placement="top" popper-class="small-tooltip">
        <span :class="{ 'remembered-highlight': wordsStore.listMode==0 }" @click="showOnlyForget"> 待复习: {{ wordsStore.forgetCount }} </span>
      </el-tooltip>
      <el-tooltip class="box-item" effect="dark" content="已学过但还没到下次复习时间" placement="top" popper-class="small-tooltip">
        <span :class="{ 'remembered-highlight': wordsStore.listMode==1 }" @click="showOnlyReview"> 已复习: {{ wordsStore.reviewCount }} </span>
      </el-tooltip>
      <el-tooltip class="box-item" effect="dark" content="记忆等级已满，无需再复习" placement="top" popper-class="small-tooltip">
        <span :class="{ 'remembered-highlight': wordsStore.listMode==2 }" @click="showOnlyRemembered"> 已记完: {{ wordsStore.rememberCount }} </span>
      </el-tooltip>
      <el-tooltip class="box-item" effect="dark" content="当前词库全部条目" placement="top" popper-class="small-tooltip">
        <span :class="{ 'remembered-highlight': wordsStore.listMode==3 }" @click="showAll"> 总数: {{ wordsStore.count }} </span>
      </el-tooltip>
    </div>
    <div>

      <!-- 快速添加：任意列表状态下都能直接输入单词/句子；AI 生成为二级选项 -->
      <el-popover v-model:visible="quickAddVisible" placement="top" :width="360" trigger="click" popper-class="quick-add-popper">
        <template #reference>
          <el-icon class="footer-icon" :size="18" title="快速添加单词"><Plus /></el-icon>
        </template>
        <div class="quick-add-body">
          <el-input
              v-model="emptyAddText"
              size="small"
              placeholder="输入单词或句子：回车加入单词列表，或点「收藏句子」"
              @keyup.enter="handleEmptyAdd"
          />
          <el-button type="primary" size="small" @click="handleEmptyAdd">加入单词列表</el-button>
          <el-button size="small" @click="collectEmptySentence">收藏句子</el-button>
        </div>
        <div v-if="aiAssistantEnabled" class="quick-add-ai">
          <span class="quick-add-ai-label">AI 工具</span>
          <el-button link type="primary" size="small" data-testid="word-quick-ai-generate" @click="openWordAiFromQuickAdd('generate')">
            <el-icon><MagicStick /></el-icon>
            生成 / 扩展词库
          </el-button>
          <el-button link type="primary" size="small" data-testid="word-quick-ai-fix" @click="openWordAiFromQuickAdd('fix')">
            <el-icon><MagicStick /></el-icon>
            检查缺失与错误
          </el-button>
        </div>
      </el-popover>

      <!-- 置顶/置底合并：按滚动位置智能切换 -->
      <el-tooltip class="box-item" effect="dark" content="置顶/置底" placement="top" popper-class="small-tooltip">
        <el-icon class="footer-icon" :size="18" @click="scrollTopOrBottom"><Sort /></el-icon>
      </el-tooltip>

      <!-- 显示/隐藏释义合并为一个开关 -->
      <el-tooltip class="box-item" effect="dark" :content="showExplained===1 ? '隐藏释义' : '显示释义'" placement="top" popper-class="small-tooltip">
        <el-icon class="footer-icon" :class="{ 'filter-active': showExplained===1 }" :size="18" @click="toggleExplained"><View /></el-icon>
      </el-tooltip>

      <el-tooltip class="box-item" effect="dark" content="筛选排序" placement="top" popper-class="small-tooltip">
        <el-icon class="footer-icon" :class="{ 'filter-active': filterPanelVisible }" :size="18" @click="toggleFilterPanel"><FilterListIcon /></el-icon>
      </el-tooltip>

      <el-tooltip class="box-item" effect="dark" :content="batchMode ? '退出批量选择' : '批量选择（移动/删除）'" placement="top" popper-class="small-tooltip">
        <el-icon class="footer-icon" :class="{ 'filter-active': batchMode }" :size="18" @click="toggleBatchMode"><CircleCheck /></el-icon>
      </el-tooltip>

      <el-tooltip class="box-item" effect="dark" content="拼写练习" placement="top" popper-class="small-tooltip">
        <el-icon class="footer-icon" :size="18" @click="goToDictation"><EditPen /></el-icon>
      </el-tooltip>
      <el-tooltip v-if="!isWebEnv" class="box-item" effect="dark" content="专注模式（悬浮小窗记单词）" placement="top" popper-class="small-tooltip">
        <el-icon class="footer-icon" :size="18" @click="() => openFocusMode()"><PipIcon /></el-icon>
      </el-tooltip>
      <!-- 「更多」已上移到统一头部 ☰（全局抽屉），此处不再重复 -->
      <!--      </el-tooltip>
                  <a href="#/home/list" style="margin-left: 16px;">
                    &lt;!&ndash;        <i class="iconfont icon-list active"></i>&ndash;&gt;
                  </a>-->
      <!--      <a href="#/home/typing" style="margin-left: 16px;">-->
      <!--        <i class="iconfont icon-card "></i>-->
      <!--      </a>-->
    </div>
  </div>

  <!-- 首次启动引导浮层 -->
  <OnboardingOverlay v-model="showOnboarding" @finish="onOnboardingFinish"/>
</template>

<script setup lang="ts">


import {ElMessage, ElLoading, ElMessageBox} from "element-plus";
import type {Word} from "@/types/words";

import {useWordsStore} from "@/stores/words.ts";
import {isWordMastered} from "@/utils/srs";
import DetailDrawer from "@/views/Word/components/DetailDrawer.vue";
import MyListItem from "@/views/Word/components/MyListItem.vue";
import AiAssistantDialog from "@/components/AiAssistantDialog.vue";
import WordFilter from "@/views/Word/components/WordFilter.vue";
import type { FilterState } from "@/views/Word/components/WordFilter.vue";
import WordBookCreateDialog from '@/views/WordBook/WordBookCreateDialog.vue';
import OnboardingOverlay from "@/components/OnboardingOverlay.vue";
import {useUiStore} from "@/stores/ui";
import {computed, nextTick, onMounted, onUnmounted, ref, watch, shallowRef} from "vue";
import {
  filterWordsForJsonExport,
  filterWordsForTextExport,
  filterWordsForAnkiCsv,
  parseFileContent,
  validateImportedWords
} from "@/utils/word-util.ts";

import {log} from "@/utils/logger.ts";
import {analyzeWord} from "@/utils/word-analysis.ts";
import {isPhrase, getWordCount} from "@/utils/text-utils";
import {DynamicScroller, DynamicScrollerItem} from 'vue-virtual-scroller'
import {addWord, batchAddWords, batchTranslateAndAddWords, getInitWord} from "@/utils/str-util.ts";
import { useAiAssistantEnabled } from '@/utils/use-ai-assistant-enabled';
import { escapePrintHtml, printHtmlDocument } from '@/utils/print-export';
import type { PrintWatermarkMode } from '@/utils/print-export';
import AiWordListDialog, { type AiWordListApplyPayload, type AiWordListMode } from '@/views/Word/components/AiWordListDialog.vue';
import {resolveCurrentWordId} from '@/utils/current-word';
import {getShortcutActionName, hasVisibleBlockingOverlay, matchAction} from '@/utils/shortcuts';
import {applyForget, applyRemember, applyRemembered, playWordPronunciation} from '@/views/Word/components/word-item-actions';
import {ocrTranslateMultiPlatform} from "@/utils/pic-translate.ts";
import {useSentencesStore} from "@/stores/sentences";
import {
  Loading,
  Warning,
  InfoFilled,
  VideoPlay,
  CircleCheck,
  CircleClose,
  Trophy,
  Delete,
  Plus,
  Sort,
  View,
  EditPen,
  Close,
  MagicStick,
} from '@element-plus/icons-vue';
import FilterListIcon from '@/components/icons/FilterListIcon.vue';
import PipIcon from '@/components/icons/PipIcon.vue';
import {useRouter, useRoute} from 'vue-router';
import {getSetDb, updateSetDbWithRetry} from '@/utils/user-set-db-util.ts';
import {trackEvent, FeatureEvents} from '@/utils/stats';
import {runStarterImport, STARTER_BANK_ID} from '@/utils/starter-wordbank';
import {markFirstReviewComplete, countDueNextDay} from '@/utils/first-review';
import {useGoalStore, GOAL_OPTIONS} from '@/stores/goal';
import {getDbAdapter, getDbStorage} from '@/adapters/db';
import {isUtools, isElectron, isWeb} from '@/adapters/platform';
import {createElectronWindowProxy, getCursorPointCandidates, applyChildWindowAlwaysOnTop, persistChildDbPut, hideMainWindow, showMainWindow, withMainWindowRestore} from '@/adapters/window';
import {mergeFocusModeSettings, shouldIgnoreMouseInLockedFocusWindow, canOpenFocusWindow, focusWindowOpened, focusWindowClosed, getOpenFocusWindowCount, resyncFocusWindowCount, getWordFocusWindow, setWordFocusWindow} from '@/utils/focus-lock';
import {normalizeFocusBgPayload, resolveFocusBgImage} from '@/utils/focus-bg-store';
import {
  WORDBANK_LIST,
  type WordBankType,
  isWordBankCached
} from '@/utils/wordbank-service';
import {isSpeechAudioBank} from '@/utils/speech-audio';
import {
  getAllWordBanks,
  getWordBank,
  createWordBank as createNewWordBank,
  deleteWordBank as removeWordBank,
  type WordBank,
  importFromBuiltinWordBank,
  getCurrentWordBankId
} from '@/utils/wordbank-manager';
import { EXAMPLES_VARIANT_BANKS } from '@/utils/wordbank-service';
import { listLanguages, getActiveProfile, tokenize } from '@/utils/language';
import type { LanguageCode } from '@/utils/language';

const FOCUS_MODE_ACTION_STORAGE_KEY = 'slowly-record-focus-mode-action';
const FOCUS_MODE_DB_ACTION_TTL = 15000;
const EDGE_RESTORE_OFFSET = 12;
const EDGE_RESTORE_COOLDOWN = 800;
const EDGE_STICK_THRESHOLD = 25;
const EDGE_VISIBLE_SIZE = 36;
const EDGE_DRAG_OUT_THRESHOLD = 24;


const word = ref('')
const wordsStore = useWordsStore();
const uiStore = useUiStore();
const router = useRouter();
const route = useRoute();
const isWebEnv = isWeb();

// 如果 URL 携带 openFocus=1 参数（从听写等其他页面跳转过来），自动打开专注模式
const focusModeParam = ref(route.query.focusMode as string || '');
const openFocusFromQuery = () => {
  if (route.query.openFocus !== '1') return;
  focusModeParam.value = route.query.focusMode as string || '';
  // 延迟确保单词列表加载完毕
  nextTick(() => {
    setTimeout(() => {
      openFocusMode(focusModeParam.value);
      // 清理 query 参数，防止重复触发（解构剔除，避免残留 undefined key）
      const { openFocus, focusMode, ...rest } = route.query;
      router.replace({ query: rest });
    }, 300);
  });
};
openFocusFromQuery();
watch(() => route.query.openFocus, openFocusFromQuery);

// 切换词库选项（从注册表派生，支持按语言筛选）
const wordBankOptions = WORDBANK_LIST.map(wb => ({
  label: wb.name,
  value: wb.id as WordBankType,
  language: wb.language,
  wordCount: wb.wordCount,
}))

// 导入词库对话框的语言筛选（默认跟随目标词库语言）
const importLang = ref<LanguageCode>((wordsStore.currentWordBank?.language as LanguageCode) || 'en')
// 导入对话框中按语言过滤后的词库选项
const filteredImportBankOptions = computed(() =>
  wordBankOptions.filter(b => b.language === importLang.value)
)
// 新建词库对话框中按所选学习语言过滤后的词库选项
const filteredCreateBankOptions = computed(() =>
  wordBankOptions.filter(b => b.language === newWordBankForm.value.language)
)
// 切换语言时清空不匹配的待导入词库（深链会先设语言再预选，同语言时保留）
watch(importLang, (lang) => {
  const selected = WORDBANK_LIST.find(wb => wb.id === selectedImportBank.value)
  if (selected && selected.language !== lang) selectedImportBank.value = ''
})

const drawerVisible = ref(false)

/**
 * 静态词库页 CTA：/#/word?builtin=cet4&from=seo
 * 只打开导入预览并预选词库，必须由用户点「确认导入」，不能访问链接就写库。
 */
const applyBuiltinDeepLink = (): boolean => {
  const raw = Array.isArray(route.query.builtin) ? route.query.builtin[0] : route.query.builtin
  if (!raw) return false
  const info = WORDBANK_LIST.find(wb => wb.id === raw)
  if (!info) return false
  openImportFromWordBank()
  importLang.value = info.language
  selectedImportBank.value = info.id as WordBankType
  const { builtin: _builtin, ...rest } = route.query
  void router.replace({ query: rest })
  return true
}
watch(() => route.query.builtin, () => applyBuiltinDeepLink())

// 全局「更多」抽屉（头部 ☰）发出的导入/导出指令在此执行
watch(() => uiStore.pendingImportCommand, (req) => {
  if (!req) return;
  uiStore.pendingImportCommand = null;
  handleImportCommand(req.cmd);
});
watch(() => uiStore.pendingExportCommand, (req) => {
  if (!req) return;
  uiStore.pendingExportCommand = null;
  handleExportCommand(req.cmd);
});

const title = ref('设置')
const currentId = ref<string | number | undefined>(undefined)

// ========== 词库管理功能 ==========
const wordBankManagerVisible = ref(false)
const createWordBankVisible = ref(false)
const customWordBanks = ref<WordBank[]>([])
const importTargetBankId = ref('')
const importTargetBankName = computed(() => {
  const target = customWordBanks.value.find(bank => bank.id === importTargetBankId.value)
  if (target) return target.name
  return importTargetBankId.value === wordsStore.currentWordBankId
    ? wordsStore.currentWordBank?.name || '默认词库'
    : '目标词库'
})

// 新建词库表单
const newWordBankForm = ref({
  name: '',
  language: 'en' as LanguageCode,
  initType: 'empty' as 'empty' | 'import',
  importBank: '' as WordBankType | ''
})
// 可选语言列表（词库级语言）
const languageOptions = listLanguages()
// 切换学习语言时清空已选的内置词库，避免跨语言残留
watch(() => newWordBankForm.value.language, () => { newWordBankForm.value.importBank = '' })

// 加载自定义词库列表
const loadCustomWordBanks = async () => {
  customWordBanks.value = await getAllWordBanks()
}

// 打开词库管理器
const openWordBankManager = () => {
  loadCustomWordBanks()
  wordBankManagerVisible.value = true
}

// ========== 批量选择 / 移动 / 删除 ==========
const batchMode = ref(false)
const selectedWordIds = ref<Set<string>>(new Set())
const batchTargetBankId = ref('')

const batchTargetBanks = computed(() =>
  customWordBanks.value.filter(bank => bank.id !== wordsStore.currentWordBankId)
)
const allVisibleWordsSelected = computed(() =>
  showFilteredWords.value.length > 0 && selectedWordIds.value.size >= showFilteredWords.value.length
)

const toggleBatchMode = () => {
  if (!batchMode.value) loadCustomWordBanks()
  batchMode.value = !batchMode.value
  if (!batchMode.value) {
    selectedWordIds.value = new Set()
    batchTargetBankId.value = ''
  }
}

const toggleSelectWord = (id: string) => {
  const next = new Set(selectedWordIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  selectedWordIds.value = next
}

const toggleSelectAllWords = () => {
  selectedWordIds.value = allVisibleWordsSelected.value
    ? new Set()
    : new Set(showFilteredWords.value.map(w => w._id).filter(Boolean) as string[])
}

const clearWordSelection = () => {
  selectedWordIds.value = new Set()
}

const batchMoveWords = async () => {
  const ids = [...selectedWordIds.value]
  if (!ids.length || !batchTargetBankId.value) return
  const result = await wordsStore.moveWordsToBank(ids, batchTargetBankId.value)
  if (result.moved > 0) {
    const targetName = batchTargetBanks.value.find(b => b.id === batchTargetBankId.value)?.name || '目标词库'
    ElMessage.success(`已移动 ${result.moved} 词到「${targetName}」${result.skipped ? `，${result.skipped} 词因重复跳过` : ''}`)
  } else {
    ElMessage.warning(result.skipped ? '所选单词在目标词库中已存在，未移动' : '移动失败')
  }
  clearWordSelection()
  loadCustomWordBanks()
}

const batchDeleteWords = async () => {
  const ids = [...selectedWordIds.value]
  if (!ids.length) return
  try {
    await ElMessageBox.confirm(`确定删除所选的 ${ids.length} 个单词？此操作不可恢复。`, '批量删除', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  // 从后往前按索引删除，避免位移
  const idSet = new Set(ids)
  const indices = wordsStore.words
    .map((word, index) => (idSet.has(word._id) ? index : -1))
    .filter(index => index >= 0)
    .sort((a, b) => b - a)
  for (const index of indices) {
    await wordsStore.deleteWord(index)
  }
  ElMessage.success(`已删除 ${indices.length} 个单词`)
  clearWordSelection()
}

// 监听词库管理器可见性变化，当打开时刷新数据
watch(() => wordBankManagerVisible.value, (visible) => {
  if (visible) {
    loadCustomWordBanks()
  }
})

// 监听当前词库的单词数量变化，如果词库管理器打开则刷新
watch(() => wordsStore.currentWordBank?.words.length, () => {
  if (wordBankManagerVisible.value) {
    loadCustomWordBanks()
  }
})

// 切换到指定词库
const switchToWordBank = async (bankId: string) => {
  const success = await wordsStore.switchWordBank(bankId)
  if (success) {
    ElMessage.success(`已切换到: ${wordsStore.currentWordBank?.name}`)
    wordBankManagerVisible.value = false
  } else {
    ElMessage.error('切换词库失败')
  }
}

// 确认删除词库
const confirmDeleteWordBank = (bank: WordBank) => {
  if (bank.isDefault) {
    ElMessage.warning('默认词库不能删除')
    return
  }
  if (bank.words.length > 0) {
    ElMessageBox.confirm(
        `词库 "${bank.name}" 包含 ${bank.words.length} 个单词，确定要删除吗？`,
        '删除确认',
        {
          confirmButtonText: '删除',
          cancelButtonText: '取消',
          type: 'warning',
        }
    ).then(() => {
      doDeleteWordBank(bank.id)
    }).catch(() => {
      // 取消删除
    })
  } else {
    doDeleteWordBank(bank.id)
  }
}

// 执行删除词库
const doDeleteWordBank = async (bankId: string) => {
  const success = await removeWordBank(bankId)
  if (success) {
    ElMessage.success('词库已删除')
    loadCustomWordBanks()
    // 如果删除的是当前词库，切换到默认词库并刷新
    if (wordsStore.currentWordBankId === bankId) {
      // 获取新的当前词库ID（已切换到默认词库）
      const newCurrentId = await getCurrentWordBankId()
      wordsStore.currentWordBankId = newCurrentId
      await wordsStore.listWords()
    }
  } else {
    ElMessage.error('删除失败')
  }
}

// 显示创建词库对话框
const showCreateWordBankDialog = () => {
  newWordBankForm.value = {
    name: '',
    language: 'en',
    initType: 'empty',
    importBank: ''
  }
  createWordBankVisible.value = true
}

// 确认创建词库
const confirmCreateWordBank = async () => {
  const name = newWordBankForm.value.name.trim()
  if (!name) {
    ElMessage.warning('请输入词库名称')
    return
  }

  // 检查名称是否重复
  const existing = customWordBanks.value.find(b => b.name === name)
  if (existing) {
    ElMessage.warning('词库名称已存在')
    return
  }

  // 创建词库
  const newBank = await createNewWordBank(name, [], newWordBankForm.value.language)

  // 如果从系统词库导入
  if (newWordBankForm.value.initType === 'import' && newWordBankForm.value.importBank) {
    const loading = ElLoading.service({
      lock: true,
      text: '正在导入词库...',
      background: 'rgba(0, 0, 0, 0.7)',
    })

    try {
      const result = await importFromBuiltinWordBank(newBank.id, newWordBankForm.value.importBank)
      loading.close()

      if (result.success && result.count > 0) {
        ElMessage.success(`成功创建词库 "${name}"，导入 ${result.count} 个单词`)
      } else if (result.success && result.count === 0) {
        ElMessage.warning(`词库 "${name}" 创建成功，但没有新单词可导入（可能已存在）`)
      } else {
        ElMessage.error(`词库 "${name}" 创建成功，但导入失败: ${result.error || '未知错误'}`)
      }
    } catch (error) {
      loading.close()
      console.error('导入失败:', error)
      ElMessage.error('导入失败')
    }
  } else {
    ElMessage.success(`成功创建空词库 "${name}"`)
  }

  createWordBankVisible.value = false
  loadCustomWordBanks()

  // 切换到新创建的词库
  switchToWordBank(newBank.id)
}

// 专注模式窗口实例（模块级持有，路由切换后返回 Word 仍复用同一窗口）
let focusWindow: any = getWordFocusWindow();
const updateFocusWindowRef = (win: any) => {
  focusWindow = win;
  setWordFocusWindow(win);
};
let focusModeSyncTimer: any = null;
let currentFocusMode = '';  // 当前专注模式（'dictation'=听写，''=标准）
let lastSyncedAlwaysOnTop: boolean | null = null;
let lastSyncedEdgeStickEnabled: boolean | null = null;
let lastSyncedLocked: boolean | null = null;
let lastHandledFocusModeActionAt = 0;
let ignoreMousePollTimer: any = null;
let lastPolledIgnoreMouse: boolean | null = null;
let warnedMissingIgnoreMouseApi = false;
let warnedIgnoreMouseError = false;

// 处理子窗口状态保存
let focusWindowState = {
  currentIndex: 0,
  showExplains: false,
  opacity: 1.0,
  edgeStickEnabled: true,
};


const applyFocusWindowAlwaysOnTop = (targetWindow: any, alwaysOnTop: boolean, source: string) => {
  const applied = applyChildWindowAlwaysOnTop(targetWindow, alwaysOnTop, source);
  if (applied) {
    console.log(`[${source}] 专注窗口置顶状态已应用:`, alwaysOnTop);
  }
  return applied;
};


const clearFocusModeSync = () => {
  if (focusModeSyncTimer) {
    clearTimeout(focusModeSyncTimer);
    focusModeSyncTimer = null;
  }
  stopIgnoreMousePoll();
};

// ========== Electron 分支：子窗口代理 + ipc 通信 ==========
// createElectronWindowProxy 统一在 @/adapters/window

// 收集单词分片 + user-set，供子窗口 utools shim 同步读取
function collectFocusDocsForChild(bankId: string): Record<string, any> {
  const docs: Record<string, any> = {};
  try {
    const adapter: any = getDbAdapter();
    if (bankId) {
      const chunkPrefix = `slowly-record-wordbank-chunk-v2:${bankId}`;
      const manifest = adapter.get(`${chunkPrefix}:manifest`);
      if (manifest?._id) docs[manifest._id] = manifest;
      if (manifest?.activeGeneration) {
        const total = Math.max(1, manifest.totalChunks || 1);
        for (let i = 0; i < total; i++) {
          const docId = `${chunkPrefix}:g:${manifest.activeGeneration}:${i}`;
          const doc = adapter.get(docId);
          if (doc) docs[docId] = doc;
        }
      } else {
        for (let i = 0; i < 100; i++) {
          const docId = `${chunkPrefix}:${i}`;
          const doc = adapter.get(docId);
          if (doc) docs[docId] = doc; else break;
        }
      }
    }
    const userSetDocs = adapter.allDocs('user-set') as any[];
    for (const d of userSetDocs) if (d && d._id) docs[d._id] = d;
  } catch (e) {
    console.error('[openFocusMode] 收集 docs 失败:', e);
  }
  return docs;
}

// 子窗口 db.put 转发 -> 父持久化（冲突时读最新 _rev 重试一次）
async function handleFocusChildDbPut(doc: any) {
  await persistChildDbPut(doc, 'focusMode');
}

// getCursorPointCandidates 统一在 @/adapters/window（uTools 同步 + DIP / Electron IPC）

const setFocusWindowMouseIgnore = (shouldIgnore: boolean) => {
  if (!focusWindow || focusWindow.isDestroyed?.()) {
    return;
  }

  if (typeof focusWindow.setIgnoreMouseEvents !== 'function') {
    if (!warnedMissingIgnoreMouseApi) {
      console.warn('[focusLock] focusWindow 未暴露 setIgnoreMouseEvents API，无法穿透');
      warnedMissingIgnoreMouseApi = true;
    }
    return;
  }

  if (shouldIgnore === lastPolledIgnoreMouse) {
    return;
  }

  try {
    if (shouldIgnore) {
      focusWindow.setIgnoreMouseEvents(true, { forward: true });
    } else {
      focusWindow.setIgnoreMouseEvents(false);
      if (typeof focusWindow.focus === 'function') {
        focusWindow.focus();
      }
    }
    lastPolledIgnoreMouse = shouldIgnore;
  } catch (e) {
    if (!warnedIgnoreMouseError) {
      console.error('[focusLock] 切换鼠标穿透失败:', e);
      warnedIgnoreMouseError = true;
    }
  }
};

const startIgnoreMousePoll = () => {
  if (ignoreMousePollTimer) {
    clearTimeout(ignoreMousePollTimer);
    ignoreMousePollTimer = null;
  }
  lastPolledIgnoreMouse = null;
  setFocusWindowMouseIgnore(true);

  const poll = async () => {
    if (!focusWindow || focusWindow.isDestroyed?.() || !lastSyncedLocked) {
      ignoreMousePollTimer = null;
      return;
    }
    try {
      const bounds = await focusWindow.getBounds?.();
      const cursorCandidates = await getCursorPointCandidates();
      if (!focusWindow || focusWindow.isDestroyed?.()) {
        ignoreMousePollTimer = null;
        return;
      }

      setFocusWindowMouseIgnore(
        shouldIgnoreMouseInLockedFocusWindow(bounds, cursorCandidates),
      );
    } catch (e) {
      // ignore
    }
    if (focusWindow && !focusWindow.isDestroyed?.() && lastSyncedLocked) {
      ignoreMousePollTimer = setTimeout(poll, 50);
    } else {
      ignoreMousePollTimer = null;
    }
  };
  poll();
};

const stopIgnoreMousePoll = () => {
  if (ignoreMousePollTimer) {
    clearTimeout(ignoreMousePollTimer);
    ignoreMousePollTimer = null;
  }
  setFocusWindowMouseIgnore(false);
  lastPolledIgnoreMouse = null;
};

const updateFocusModeDoc = (updater: (focusMode: any) => void) => {
  void updateSetDbWithRetry((userSetDoc) => {
    const nextFocusMode = mergeFocusModeSettings(wordsStore.focusMode, userSetDoc.focusMode);
    updater(nextFocusMode);
    if (nextFocusMode.pendingAction == null) delete nextFocusMode.pendingAction;
    userSetDoc.focusMode = nextFocusMode;
  }).then((ok) => {
    if (!ok) console.error('[focusModeDoc] 更新专注模式文档失败');
  });
};

const saveFocusModePendingAction = (type: string, payload?: any, at = Date.now()) => {
  updateFocusModeDoc((focusMode) => {
    focusMode.pendingAction = {
      type,
      payload,
      at,
    };
  });
};


const clearFocusModePendingAction = () => {
  updateFocusModeDoc((focusMode) => {
    delete focusMode.pendingAction;
  });
};

const consumeLatestFocusModePendingAction = (source = 'db') => {
  try {
    const focusMode = getSetDb(true)?.focusMode;
    const pendingAction = focusMode?.pendingAction;
    const pendingActionAt = Number(pendingAction?.at || 0);

    if (!pendingAction) {
      return false;
    }

    // 文本专注模式动作由 text-focus-window 控制器处理：这里直接跳过，
    // 且不占用时间戳（否则抢步会让后续路径误判"已处理"）
    if (pendingAction.source === 'text') {
      return false;
    }

    if (pendingActionAt && pendingActionAt <= lastHandledFocusModeActionAt) {
      return false;
    }

    if (pendingActionAt && Date.now() - pendingActionAt > FOCUS_MODE_DB_ACTION_TTL) {
      clearFocusModePendingAction();
      return false;
    }

    lastHandledFocusModeActionAt = pendingActionAt || Date.now();
    return processFocusModePendingAction(pendingAction, source);
  } catch (e) {
    console.error(`[focusModeAction] 读取待处理动作失败(${source}):`, e);
    return false;
  }
};

const handleSetAlwaysOnTop = (state: any) => {

  const newAlwaysOnTop = state?.alwaysOnTop ?? true;
  const newEdgeStickEnabled = state?.edgeStickEnabled ?? wordsStore.focusMode?.edgeStickEnabled ?? true;
  lastSyncedAlwaysOnTop = newAlwaysOnTop;
  lastSyncedEdgeStickEnabled = newEdgeStickEnabled;
  console.log('[handleSetAlwaysOnTop] 开始处理，目标状态:', newAlwaysOnTop, '当前窗口:', focusWindow);

  if (state) {
    focusWindowState = {
      currentIndex: state.currentIndex || 0,
      showExplains: state.showExplains || false,
      opacity: state.opacity || 1.0,
      edgeStickEnabled: newEdgeStickEnabled,
    };
  }

  if (wordsStore.focusMode) {
    wordsStore.focusMode.alwaysOnTop = newAlwaysOnTop;
    wordsStore.focusMode.edgeStickEnabled = newEdgeStickEnabled;
  }


  if (!focusWindow || focusWindow.isDestroyed?.()) {
    console.log('[handleSetAlwaysOnTop] 当前窗口不可用，回退为重建窗口');
    handleRecreateWindow(state);
    return;
  }

  if (typeof focusWindow.show === 'function') {
    focusWindow.show();
  }
  if (typeof focusWindow.focus === 'function') {
    focusWindow.focus();
  }

  const applied = applyFocusWindowAlwaysOnTop(focusWindow, newAlwaysOnTop, 'handleSetAlwaysOnTop');
  if (!newAlwaysOnTop) {
    return;
  }

  if (!applied) {
    console.log('[handleSetAlwaysOnTop] 首次直接置顶未生效，等待重试校验');
  }

  [80, 220].forEach((delay) => {
    setTimeout(() => {
      if (!focusWindow || focusWindow.isDestroyed?.()) {
        return;
      }
      const retryResult = applyFocusWindowAlwaysOnTop(focusWindow, true, `handleSetAlwaysOnTop:retry:${delay}`);
      if (!retryResult && delay === 220) {
        console.log('[handleSetAlwaysOnTop] 最终校验仍未置顶，回退为重建窗口');
        handleRecreateWindow(state);
      }
    }, delay);
  });
};


// 处理重新创建窗口请求（用于切换置顶状态）
const handleRecreateWindow = (state: any) => {


  console.log('[handleRecreateWindow] 开始处理，当前 focusWindow:', focusWindow, '状态:', state);

  // 保存状态
  const newEdgeStickEnabled = state?.edgeStickEnabled ?? wordsStore.focusMode?.edgeStickEnabled ?? true;
  if (state) {
    focusWindowState = {
      currentIndex: state.currentIndex || 0,
      showExplains: state.showExplains || false,
      opacity: state.opacity || 1.0,
      edgeStickEnabled: newEdgeStickEnabled,
    };
  }

  const newAlwaysOnTop = state?.alwaysOnTop ?? true;
  lastSyncedAlwaysOnTop = newAlwaysOnTop;
  lastSyncedEdgeStickEnabled = newEdgeStickEnabled;
  // 更新 store 状态以保证同一次启动内重新打开时不会闪烁
  if (wordsStore.focusMode) {
    wordsStore.focusMode.alwaysOnTop = newAlwaysOnTop;
    wordsStore.focusMode.edgeStickEnabled = newEdgeStickEnabled;
  }
  console.log('[handleRecreateWindow] 新的置顶状态:', newAlwaysOnTop, '贴边隐藏:', newEdgeStickEnabled);


  // 关闭旧窗口
  if (focusWindow) {
    console.log('[handleRecreateWindow] 准备关闭旧窗口');
    try {
      // 检查窗口是否已销毁
      const isDestroyed = focusWindow.isDestroyed?.();
      console.log('[handleRecreateWindow] 窗口是否已销毁:', isDestroyed);

      if (!isDestroyed) {
        console.log('[handleRecreateWindow] 调用 close()');
        focusWindow.close();
        console.log('[handleRecreateWindow] close() 已调用');
      }
    } catch (e) {
      console.error('[handleRecreateWindow] 关闭旧窗口失败:', e);
    }
  } else {
    console.log('[handleRecreateWindow] focusWindow 为空，无需关闭');
  }

  // 强制清空引用
  updateFocusWindowRef(null);
  focusWindowClosed('word');
  console.log('[handleRecreateWindow] focusWindow 已置为 null');

  // 清理贴边相关
  clearEdgeStickResources();
  isEdgeHidden = false;
  savedBounds = null;
  edgeHiddenSide = null;
  edgeRestoreSuspendedUntil = 0;
  isExpandedFromEdge = false;


  // 获取当前主题
  const isDark = document.body.classList.contains('utools-dark') ||
      document.documentElement.classList.contains('utools-dark') ||
      document.documentElement.classList.contains('dark');
  const themeParam = isDark ? 'dark' : 'light';

  // 延迟创建新窗口，确保旧窗口已关闭
  setTimeout(() => {
    console.log('[handleRecreateWindow] 延迟后创建新窗口');
    try {
      // @ts-ignore
      const currentBankId = encodeURIComponent(wordsStore.currentWordBankId || '');
      const filterPattern = encodeURIComponent(currentFilter.value.pattern || '');
      const filterMinLen = currentFilter.value.minLength > 0 ? currentFilter.value.minLength : '';
      const filterMaxLen = currentFilter.value.maxLength > 0 ? currentFilter.value.maxLength : '';
      const filterSortBy = encodeURIComponent(currentFilter.value.sortBy || '');
      const filterSortAsc = currentFilter.value.sortAsc ? '1' : '0';
      const recreateModeParam = currentFocusMode ? `&mode=${currentFocusMode}` : '';
      const speechAudioParam = isSpeechAudioBank(wordsStore.currentWordBankId) ? '&speechAudio=1' : '';
      focusWindow = (window as any).utools?.createBrowserWindow(`focus.html?theme=${themeParam}&index=${focusWindowState.currentIndex}&showExplains=${focusWindowState.showExplains}&opacity=${focusWindowState.opacity}&alwaysOnTop=${newAlwaysOnTop}&edgeStickEnabled=${newEdgeStickEnabled}&bankId=${currentBankId}&listMode=${listMode.value}&pattern=${filterPattern}&minLen=${filterMinLen}&maxLen=${filterMaxLen}&sortBy=${filterSortBy}&sortAsc=${filterSortAsc}&autoSpeak=${wordsStore.autoSpeak ? '1' : '0'}&autoNext=${wordsStore.focusMode?.autoNext ? '1' : '0'}&repeat=${wordsStore.focusMode?.repeatCount ?? 1}${recreateModeParam}${speechAudioParam}`, {

        width: 320,
        height: 100,
        minWidth: 200,
        minHeight: 80,
        maxWidth: 560,
        maxHeight: 320,
        alwaysOnTop: newAlwaysOnTop,
        frame: false,
        transparent: true,
        backgroundColor: '#00000000',
        resizable: true,
        modal: false,
        closable: true,
        // 创建时不显示，回调里再 show，避免页面未加载完先闪空白窗
        show: false,
        // 挂件不进任务栏、透明窗不带系统阴影
        skipTaskbar: true,
        hasShadow: false,
        // 子窗口注入插件 preload（window.services）：专注背景图经缓存文件读写，不进同步库
        webPreferences: { preload: 'preload/services.js' },
      }, () => {
        console.log('[handleRecreateWindow] 新专注窗口已创建，置顶状态:', newAlwaysOnTop);
        applyFocusWindowAlwaysOnTop(focusWindow, newAlwaysOnTop, 'handleRecreateWindow');
        focusWindowOpened('word');
        if (focusWindow && typeof focusWindow.show === 'function') {
          focusWindow.show();
        }
        // 重建后推送专注样式（子窗口脚本就绪后）
        setTimeout(pushFocusStyleToChild, 500);
      });
      setWordFocusWindow(focusWindow);


      // 注意：uTools 子窗口不支持实例事件监听（原 on('closed') 从未生效，已移除）；
      // 关闭清理由子窗口消息与 pendingAction 兜底通道完成

      startFocusModeSync(newAlwaysOnTop, newEdgeStickEnabled);

      // 延迟启动贴边检测
      setTimeout(() => {
        setupEdgeStick();
      }, 500);

      // 重新设置消息监听
      setupMessageListener();

    } catch (e) {
      console.error('[handleRecreateWindow] 重新创建窗口失败:', e);
    }
  }, 200); // 延迟 200ms 确保旧窗口关闭
};

// 贴边隐藏相关
let edgeStickTimer: any = null;
let edgeStickCleanup: (() => void) | null = null;
let isEdgeHidden = false;
let savedBounds: any = null;
let edgeHiddenSide: 'left' | 'right' | null = null;
let edgeRestoreSuspendedUntil = 0;
let isExpandedFromEdge = false;
let edgeExpandCollapseTimer: any = null;

const clearEdgeExpandCollapseTimer = () => {
  if (edgeExpandCollapseTimer) {
    clearTimeout(edgeExpandCollapseTimer);
    edgeExpandCollapseTimer = null;
  }
};

const getFocusWindowScreenBounds = (referenceBounds?: any) => {
  // 优先官方 API：取窗口所在显示器的真实工作区（多显示器下准确，uTools 专属）
  const utoolsApi: any = (window as any).utools;
  if (isUtools() && typeof utoolsApi?.getDisplayMatching === 'function') {
    try {
      const ref = referenceBounds ?? focusWindow?.getBounds?.();
      const wa = ref ? utoolsApi.getDisplayMatching(ref)?.workArea : null;
      if (wa && Number(wa.width) > 0 && Number(wa.height) > 0) {
        const left = Number(wa.x) || 0;
        const top = Number(wa.y) || 0;
        const width = Number(wa.width) || 0;
        const height = Number(wa.height) || 0;
        return { left, top, width, height, right: left + width, bottom: top + height };
      }
    } catch { /* 失败走下方降级链 */ }
  }
  const windowScreen: any = focusWindow?.screen || {};
  const browserScreen: any = typeof screen !== 'undefined' ? screen : {};

  const left = Number(windowScreen.workAreaX ?? windowScreen.x ?? windowScreen.left ?? browserScreen.availLeft ?? 0) || 0;
  const top = Number(windowScreen.workAreaY ?? windowScreen.y ?? windowScreen.top ?? browserScreen.availTop ?? 0) || 0;
  const width = Number(windowScreen.workAreaWidth ?? windowScreen.availWidth ?? windowScreen.width ?? browserScreen.availWidth ?? browserScreen.width ?? referenceBounds?.width ?? 0) || 0;
  const height = Number(windowScreen.workAreaHeight ?? windowScreen.availHeight ?? windowScreen.height ?? browserScreen.availHeight ?? browserScreen.height ?? referenceBounds?.height ?? 0) || 0;
  const right = left + Math.max(0, width);
  const bottom = top + Math.max(0, height);

  return {
    left,
    top,
    width: Math.max(0, width),
    height: Math.max(0, height),
    right,
    bottom,
  };
};

const getHiddenEdgeX = (side: 'left' | 'right', width: number, screenBounds = getFocusWindowScreenBounds()) => {
  return side === 'left'
      ? screenBounds.left - width + EDGE_VISIBLE_SIZE
      : screenBounds.right - EDGE_VISIBLE_SIZE;
};

const getExpandedEdgeBounds = (
    bounds: any,
    side: 'left' | 'right',
    screenBounds = getFocusWindowScreenBounds(bounds),
) => {
  const minX = screenBounds.left;
  const maxX = Math.max(minX, screenBounds.right - bounds.width);
  const minY = screenBounds.top;
  const maxY = Math.max(minY, screenBounds.bottom - bounds.height);
  const nextBounds = {...bounds};

  nextBounds.x = side === 'left'
      ? Math.min(maxX, Math.max(minX + EDGE_RESTORE_OFFSET, bounds.x))
      : Math.max(minX, Math.min(maxX - EDGE_RESTORE_OFFSET, bounds.x));
  nextBounds.y = Math.max(minY, Math.min(maxY, bounds.y));

  return nextBounds;
};


const resetEdgeHiddenState = (source = 'unknown') => {
  if (isEdgeHidden || isExpandedFromEdge || savedBounds || edgeHiddenSide) {
    console.log(`[resetEdgeHiddenState] 重置贴边状态，来源: ${source}`);
  }
  isEdgeHidden = false;
  savedBounds = null;
  edgeHiddenSide = null;
  isExpandedFromEdge = false;
  notifyChildEdgeState(false);
};

const clearEdgeStickResources = () => {
  if (edgeStickTimer) {
    clearInterval(edgeStickTimer);
    edgeStickTimer = null;
  }
  if (edgeStickCleanup) {
    edgeStickCleanup();
    edgeStickCleanup = null;
  }
  clearEdgeExpandCollapseTimer();
}

// 通知子窗口贴边状态变化
function notifyChildEdgeState(isStuck: boolean, side?: 'left' | 'right', expanded = false) {
  if (!focusWindow) return;
  try {
    if (focusWindow.webContents && focusWindow.webContents.executeJavaScript) {
      const sideValue = JSON.stringify(side || '');
      focusWindow.webContents.executeJavaScript(`
        if (typeof updateEdgeStuckState === 'function') {
          updateEdgeStuckState(${isStuck}, ${sideValue}, ${expanded});
        }
      `).catch(() => {
      });
    }
  } catch (e) {
    console.error('通知子窗口贴边状态失败:', e);
  }
}

// 把专注样式直接推送给子窗口（与 updateEdgeStuckState 同机制，最可靠）
// 注入自包含应用逻辑，不依赖子窗口预定义函数
function pushFocusStyleToChild() {
  if (!focusWindow || focusWindow.isDestroyed?.()) return;
  if (!focusWindow.webContents?.executeJavaScript) return;

  const fm = wordsStore.focusMode || {};
  const payload = JSON.stringify({
    fontColor: fm.fontColor || '',
    fontSize: fm.fontSize,
    explainFontSize: fm.explainFontSize,
    // 引用标记在父窗口解析成图片本体再推送（子窗口经 preload 缓存/localStorage 也能自行解析，双通道兜底）
    backgroundImage: resolveFocusBgImage(fm.backgroundImage),
    backgroundImageOpacity: fm.backgroundImageOpacity,
    backgroundImageBlur: fm.backgroundImageBlur ?? 0,
  });

  focusWindow.webContents.executeJavaScript(
    `if (typeof applyFocusStyleSettings === 'function') { applyFocusStyleSettings(${payload}); }`
  ).catch(() => {});
}

// 专注样式变化时实时推送给已打开的专注窗口
watch(() => wordsStore.focusMode, () => {
  pushFocusStyleToChild();
}, { deep: true });

const finalizeExpandedFromEdge = (bounds: any, source = 'dragOut') => {
  if (!bounds) {
    return false;
  }

  console.log('[finalizeExpandedFromEdge] 贴边预览已被拖出，转为正常显示:', source, bounds);
  resetEdgeHiddenState(`finalize:${source}`);
  edgeRestoreSuspendedUntil = Date.now() + EDGE_RESTORE_COOLDOWN;
  return true;
};

function restoreFromEdge(source = 'unknown') {
  console.log(`[restoreFromEdge] 收到恢复请求，来源: ${source}，当前状态:`, {
    isEdgeHidden,
    edgeHiddenSide,
    hasSavedBounds: !!savedBounds,
    isExpandedFromEdge
  });

  if (!focusWindow || focusWindow.isDestroyed?.()) {
    console.log('[restoreFromEdge] 窗口不存在');
    return false;
  }

  clearEdgeExpandCollapseTimer();

  if (!isEdgeHidden || !savedBounds || !edgeHiddenSide) {
    console.log('[restoreFromEdge] 当前不在贴边隐藏状态，直接重置本地状态');
    resetEdgeHiddenState(`restore:no-op:${source}`);
    edgeRestoreSuspendedUntil = Date.now() + EDGE_RESTORE_COOLDOWN;
    return false;
  }

  try {
    const screenBounds = getFocusWindowScreenBounds(savedBounds);
    const nextBounds = getExpandedEdgeBounds(savedBounds, edgeHiddenSide, screenBounds);

    console.log('[restoreFromEdge] 恢复窗口位置:', nextBounds);
    focusWindow.setBounds(nextBounds);

    resetEdgeHiddenState(`restore:${source}`);
    edgeRestoreSuspendedUntil = Date.now() + EDGE_RESTORE_COOLDOWN;
    console.log(`[${source}] 已从贴边隐藏恢复窗口`);
    return true;
  } catch (e) {
    console.error('恢复窗口失败:', e);
    return false;
  }
}

function expandFromEdge(source = 'hover') {
  console.log(`[expandFromEdge] 请求展开，来源: ${source}`);

  if (!focusWindow || focusWindow.isDestroyed?.()) {
    console.log('[expandFromEdge] 窗口不存在');
    return false;
  }

  if (!isEdgeHidden || !savedBounds || !edgeHiddenSide) {
    console.log('[expandFromEdge] 窗口未贴边，无需展开');
    return false;
  }

  try {
    const screenBounds = getFocusWindowScreenBounds(savedBounds);
    const expandedBounds = getExpandedEdgeBounds(savedBounds, edgeHiddenSide, screenBounds);

    focusWindow.setBounds(expandedBounds);

    isExpandedFromEdge = true;
    notifyChildEdgeState(true, edgeHiddenSide, true);
    console.log('[expandFromEdge] 窗口已展开到:', expandedBounds);

    return true;
  } catch (e) {
    console.error('[expandFromEdge] 展开失败:', e);
    return false;
  }
}

function collapseToEdge(source = 'mouseleave') {
  console.log(`[collapseToEdge] 请求恢复贴边，来源: ${source}`);

  if (!focusWindow || focusWindow.isDestroyed?.()) {
    console.log('[collapseToEdge] 窗口不存在');
    return false;
  }

  if (!isEdgeHidden || !savedBounds || !edgeHiddenSide) {
    console.log('[collapseToEdge] 当前不在贴边状态');
    return false;
  }

  if (!isExpandedFromEdge) {
    console.log('[collapseToEdge] 窗口已处于贴边隐藏状态');
    return true;
  }

  try {
    const screenBounds = getFocusWindowScreenBounds(savedBounds);
    const collapseX = getHiddenEdgeX(edgeHiddenSide, savedBounds.width, screenBounds);


    focusWindow.setBounds({
      x: collapseX,
      y: savedBounds.y,
      width: savedBounds.width,
      height: savedBounds.height,
    });

    isExpandedFromEdge = false;
    notifyChildEdgeState(true, edgeHiddenSide, false);
    console.log('[collapseToEdge] 窗口已恢复贴边隐藏');
    return true;
  } catch (e) {
    console.error('[collapseToEdge] 恢复贴边失败:', e);
    return false;
  }
}

const setupEdgeStick = () => {
  if (!focusWindow) return;

  clearEdgeStickResources();

  const edgeStickEnabled = wordsStore.focusMode?.edgeStickEnabled ?? true;
  if (!edgeStickEnabled) {
    if (isEdgeHidden) {
      restoreFromEdge('setupEdgeStick:disabled');
    }
    return;
  }

  let lastBounds: any = null;

  edgeStickTimer = setInterval(async () => {
    if (!focusWindow || focusWindow.isDestroyed?.()) {
      clearInterval(edgeStickTimer);
      return;
    }

    try {
      const bounds = await focusWindow.getBounds?.();
      if (!bounds) return;

      if (Date.now() < edgeRestoreSuspendedUntil && !isEdgeHidden) {
        lastBounds = {...bounds};
        return;
      }

      const screenBounds = getFocusWindowScreenBounds(bounds);

      if (isEdgeHidden && savedBounds && edgeHiddenSide) {
        if (isExpandedFromEdge) {
          const expandedBounds = getExpandedEdgeBounds(savedBounds, edgeHiddenSide, screenBounds);
          const draggedOut = Math.abs(bounds.x - expandedBounds.x) > EDGE_DRAG_OUT_THRESHOLD
              || Math.abs(bounds.y - expandedBounds.y) > EDGE_DRAG_OUT_THRESHOLD;


          if (draggedOut) {
            finalizeExpandedFromEdge(bounds, 'expandedDragOut');
          }
          return;
        }

        const hiddenX = getHiddenEdgeX(edgeHiddenSide, savedBounds.width, screenBounds);

        const hiddenStillValid = Math.abs(bounds.x - hiddenX) <= EDGE_VISIBLE_SIZE;

        if (!hiddenStillValid) {
          console.log('[setupEdgeStick] 隐藏窗口位置发生变化，退出贴边状态');
          resetEdgeHiddenState('hiddenPositionChanged');
          edgeRestoreSuspendedUntil = Date.now() + EDGE_RESTORE_COOLDOWN;
        }
        return;
      }

      if (lastBounds) {
        const moved = Math.abs(lastBounds.x - bounds.x) > 1 || Math.abs(lastBounds.y - bounds.y) > 1;
        if (moved) {
          lastBounds = {...bounds};
          return;
        }
      }
      lastBounds = {...bounds};

      if (bounds.x <= screenBounds.left + EDGE_STICK_THRESHOLD) {
        console.log('[setupEdgeStick] 检测到左边缘贴边:', bounds.x, '屏幕左边界:', screenBounds.left, '屏幕信息:', screenBounds);

        isEdgeHidden = true;
        isExpandedFromEdge = false;
        edgeHiddenSide = 'left';
        savedBounds = {...bounds};
        focusWindow.setBounds({
          x: getHiddenEdgeX('left', bounds.width, screenBounds),
          y: bounds.y,
          width: bounds.width,
          height: bounds.height,
        });

        notifyChildEdgeState(true, 'left', false);
        console.log('[setupEdgeStick] 窗口已贴边隐藏到左侧');
        return;
      }

      if (bounds.x + bounds.width >= screenBounds.right - EDGE_STICK_THRESHOLD) {
        console.log('[setupEdgeStick] 检测到右边缘贴边:', bounds.x + bounds.width, '屏幕右边界:', screenBounds.right, '屏幕信息:', screenBounds);

        isEdgeHidden = true;
        isExpandedFromEdge = false;
        edgeHiddenSide = 'right';
        savedBounds = {...bounds};
        focusWindow.setBounds({
          x: getHiddenEdgeX('right', bounds.width, screenBounds),
          y: bounds.y,
          width: bounds.width,
          height: bounds.height,
        });

        notifyChildEdgeState(true, 'right', false);
        console.log('[setupEdgeStick] 窗口已贴边隐藏到右侧');
      }
    } catch (e) {
      console.error('[setupEdgeStick] 错误:', e);
    }
  }, 150);
};

function applyEdgeStickEnabled(enabled: boolean, source: string) {
  lastSyncedEdgeStickEnabled = enabled;
  console.log(`[${source}] 更新贴边隐藏状态:`, enabled);

  if (wordsStore.focusMode) {
    wordsStore.focusMode.edgeStickEnabled = enabled;
  }

  focusWindowState = {
    ...focusWindowState,
    edgeStickEnabled: enabled,
  };

  if (!enabled) {
    if (isEdgeHidden) {
      restoreFromEdge('applyEdgeStickEnabled:disable');
    }
    clearEdgeStickResources();
    resetEdgeHiddenState('applyEdgeStickEnabled:disable');
    edgeRestoreSuspendedUntil = 0;
    return;
  }

  if (!focusWindow || focusWindow.isDestroyed?.()) {
    return;
  }

  setTimeout(() => {
    if (!focusWindow || focusWindow.isDestroyed?.()) {
      return;
    }
    setupEdgeStick();
  }, 80);
}


const FOCUS_MODE_SYNC_INTERVAL = 1500;
const FOCUS_MODE_LOCKED_SYNC_INTERVAL = 800;

const startFocusModeSync = (initialAlwaysOnTop: boolean, initialEdgeStickEnabled: boolean) => {
  clearFocusModeSync();
  lastSyncedAlwaysOnTop = initialAlwaysOnTop;
  lastSyncedEdgeStickEnabled = initialEdgeStickEnabled;

  const tick = () => {
    consumeLatestFocusModePendingAction('db');

    if (!focusWindow || focusWindow.isDestroyed?.()) {
      clearFocusModeSync();
      return;
    }

    try {
      const focusMode = getSetDb(true)?.focusMode;
      const latestAlwaysOnTop = typeof focusMode?.alwaysOnTop === 'boolean'
          ? focusMode.alwaysOnTop
          : initialAlwaysOnTop;
      const latestEdgeStickEnabled = typeof focusMode?.edgeStickEnabled === 'boolean'
          ? focusMode.edgeStickEnabled
          : initialEdgeStickEnabled;

      if (latestAlwaysOnTop !== lastSyncedAlwaysOnTop) {
        handleSetAlwaysOnTop({
          currentIndex: focusWindowState.currentIndex,
          showExplains: focusWindowState.showExplains,
          opacity: focusWindowState.opacity,
          edgeStickEnabled: latestEdgeStickEnabled,
          alwaysOnTop: latestAlwaysOnTop,
        });
        scheduleNextTick();
        return;
      }

      if (latestEdgeStickEnabled !== lastSyncedEdgeStickEnabled) {
        applyEdgeStickEnabled(latestEdgeStickEnabled, 'focusModeSync');
      }

      // 检测锁定状态变化（来自 focus.html 的持久化动作）
      const latestLocked = typeof focusMode?.locked === 'boolean' ? focusMode.locked : false;
      if (latestLocked !== lastSyncedLocked) {
        lastSyncedLocked = latestLocked;
        if (wordsStore.focusMode) {
          wordsStore.focusMode.locked = latestLocked;
        }
        if (focusWindow && !focusWindow.isDestroyed?.()) {
          try {
            if (latestLocked) {
              if (typeof focusWindow.focus === 'function') {
                focusWindow.focus();
              }
              startIgnoreMousePoll();
            } else {
              stopIgnoreMousePoll();
            }
          } catch (e) {
            console.error('[focusModeSync] 设置鼠标穿透失败:', e);
          }
        }
      }

      if (latestLocked && !ignoreMousePollTimer) {
        lastSyncedLocked = true;
        startIgnoreMousePoll();
      }
    } catch (e) {
      console.error('[focusModeSync] 同步专注模式设置失败:', e);
    }

    scheduleNextTick();
  };

  const scheduleNextTick = () => {
    if (!focusWindow || focusWindow.isDestroyed?.()) {
      clearFocusModeSync();
      return;
    }
    const delay = lastSyncedLocked ? FOCUS_MODE_LOCKED_SYNC_INTERVAL : FOCUS_MODE_SYNC_INTERVAL;
    focusModeSyncTimer = setTimeout(tick, delay);
  };

  scheduleNextTick();
};


// 处理打开单词列表请求
const handleOpenWordList = async () => {
  console.log('父窗口处理打开列表请求');
  clearFocusModePendingAction();

  // 刷新单词列表数据 - 从数据库重新加载
  try {
    console.log('刷新单词列表数据...');
    await wordsStore.listWords();
  } catch (e) {
    console.error('刷新单词列表失败:', e);
  }

  // 先关闭专注窗口
  if (focusWindow && !focusWindow.isDestroyed?.()) {
    try {
      focusWindow.close();
    } catch (e) {
      console.error('关闭专注窗口失败:', e);
    }
    updateFocusWindowRef(null);
    focusWindowClosed('word');
  }

  // 清理贴边相关
  clearFocusModeSync();
  clearEdgeStickResources();
  isEdgeHidden = false;
  savedBounds = null;
  edgeHiddenSide = null;
  edgeRestoreSuspendedUntil = 0;
  isExpandedFromEdge = false;

  listMode.value = 0;
  router.replace('/word').catch(() => {
  });
  if (window.location.hash !== '#/word') {
    window.location.hash = '#/word';
  }

  // 显示主窗口并刷新
  if (isUtools()) {
    const ok = showMainWindow();
    console.log('[专注模式-单词] showMainWindow 返回:', ok, '可见性:', document.visibilityState);
    // 临时诊断：与文本模式对照主窗口显示/隐藏时序
    const onVisChange = () => console.log('[专注模式-单词] visibilitychange =>', document.visibilityState);
    document.addEventListener('visibilitychange', onVisChange);
    setTimeout(() => document.removeEventListener('visibilitychange', onVisChange), 3500);
  }

  setTimeout(async () => {
    listMode.value = 0;
    await wordsStore.listWords();
    if (isUtools()) {
      showMainWindow();
    }
  }, 120);
};


/**
 * 处理专注模式中的单词变更通知
 * 专注模式修改了单词状态（记住/忘记/等级变化/释义切换），主窗口同步更新
 */
const handleWordChanged = async (payload: any) => {
  if (!payload || !payload.word) {
    console.log('[handleWordChanged] payload 无效:', payload);
    return;
  }

  const changedWord: Word = payload.word;
  console.log('[handleWordChanged] 专注模式单词变更:', changedWord.text, 'level:', changedWord.level, 'isReview:', changedWord.isReview);

  // 通过 store 同步更新单词（自动更新词库 + 旧数据库）
  await wordsStore.addAndUpdateWord(changedWord);

  // 重新计算待复习状态
  await wordsStore.upReview();

  console.log('[handleWordChanged] 单词状态已同步:', changedWord.text);
};


/**
 * 处理从专注模式跳转到拼写练习的请求
 */
const handleOpenDictation = async () => {
  console.log('专注模式请求跳转到拼写练习');
  clearFocusModePendingAction();

  // 刷新单词列表数据
  try {
    await wordsStore.listWords();
  } catch (e) {
    console.error('刷新单词列表失败:', e);
  }

  // 先关闭专注窗口
  if (focusWindow && !focusWindow.isDestroyed?.()) {
    try {
      focusWindow.close();
    } catch (e) {
      console.error('关闭专注窗口失败:', e);
    }
    updateFocusWindowRef(null);
    focusWindowClosed('word');
  }

  // 清理相关资源
  clearFocusModeSync();
  clearEdgeStickResources();
  isEdgeHidden = false;
  savedBounds = null;
  edgeHiddenSide = null;
  edgeRestoreSuspendedUntil = 0;
  isExpandedFromEdge = false;

  // 跳转到听写页面
  router.push('/dictation');

  // 显示主窗口
  if (isUtools()) {
    showMainWindow();
  }

  // 延迟再次刷新，确保数据加载完毕
  setTimeout(async () => {
    await wordsStore.listWords();
    if (isUtools()) {
      showMainWindow();
    }
  }, 120);
};

const processFocusModePendingAction = (action: any, source = 'unknown') => {
  if (!action || typeof action !== 'object') {
    return false;
  }

  // 文本专注模式发出的动作（source='text'）由 text-focus-window 控制器处理，
  // 单词页忽略，避免误把文本窗口动作当成单词窗口动作（如重建单词窗口）。
  if (action.source === 'text') {
    return false;
  }

  const type = typeof action.type === 'string'
      ? action.type
      : (typeof action.channel === 'string' ? action.channel : '');
  const payload = action.payload ?? action.args?.[0] ?? action.params?.[0] ?? action.data;

  if (!type) {
    return false;
  }

  console.log('[focusModeAction] 处理动作:', type, '来源:', source, 'payload:', payload);

  if (source === 'db') {
    clearFocusModePendingAction();
  }

  if (type === 'openWordList') {
    handleOpenWordList();
    return true;
  }

  handleChildMessage({channel: type, payload});
  return true;
};

const handleFocusModeStorageAction = (rawValue: string | null) => {
  if (!rawValue) {
    return;
  }

  try {
    const action = JSON.parse(rawValue);
    if (!action || typeof action !== 'object') {
      return;
    }

    // 文本专注模式动作不占用本页时间戳（由 text-focus-window 控制器处理）
    if (action.source === 'text') {
      return;
    }

    const actionAt = Number(action.at || 0);
    if (actionAt && actionAt <= lastHandledFocusModeActionAt) {
      return;
    }
    lastHandledFocusModeActionAt = actionAt || Date.now();

    processFocusModePendingAction(action, 'storage');
  } catch (e) {
    console.error('[focusModeStorage] 处理本地动作失败:', e);
  }
};


const handleFocusModeStorageEvent = (event: StorageEvent) => {
  if (event.key !== FOCUS_MODE_ACTION_STORAGE_KEY) {
    return;
  }
  handleFocusModeStorageAction(event.newValue);
};

const unlockFocusWindowFromParent = () => {
  lastSyncedLocked = false;
  updateFocusModeDoc((focusMode) => {
    focusMode.locked = false;
  });
  stopIgnoreMousePoll();

  if (focusWindow && !focusWindow.isDestroyed?.()) {
    try {
      focusWindow.webContents?.executeJavaScript?.(`
        if (typeof setLocked === 'function') {
          setLocked(false);
        }
      `);
      if (typeof focusWindow.focus === 'function') {
        focusWindow.focus();
      }
    } catch (e) {
      console.error('[focusLock] 父窗口解锁失败:', e);
    }
  }
};

const handleFocusModeUnlockShortcut = (event: KeyboardEvent) => {
  if (event.ctrlKey && (event.key === 'l' || event.key === 'L') && lastSyncedLocked) {
    event.preventDefault();
    unlockFocusWindowFromParent();
  }
};

window.addEventListener('storage', handleFocusModeStorageEvent);
window.addEventListener('keydown', handleFocusModeUnlockShortcut);
onUnmounted(() => {
  window.removeEventListener('storage', handleFocusModeStorageEvent);
  window.removeEventListener('keydown', handleFocusModeUnlockShortcut);
  clearFocusModeSync();
  // 专注窗口跨路由存活（如打开翻译页时不关闭），引用由 focus-lock 模块级持有，
  // 返回 Word 后可继续复用；这里只清理父窗口侧资源。
  // 同时清空消息委托，避免子窗口动作落到已卸载的组件实例上。
  (window as any).__wordChildMessageDelegate = null;
  clearEdgeStickResources();
  isEdgeHidden = false;
  savedBounds = null;
  edgeHiddenSide = null;
  edgeRestoreSuspendedUntil = 0;
  isExpandedFromEdge = false;
});


// 处理子窗口消息的通用函数
const handleChildMessage = (message: any) => {
  console.log('[handleChildMessage] 收到消息:', message);
  if (!message) {
    console.log('[handleChildMessage] 消息为空，忽略');
    return;
  }

  const channel = typeof message === 'string' ? message : (message.channel || message.type);
  const payload = typeof message === 'string'
      ? undefined
      : (message.payload ?? message.args?.[0] ?? message.params?.[0] ?? message.data);
  // 其他来源子窗口的动作（source='text'/'ime'）由各自控制器处理，单词页只接管 word
  const src = typeof message === 'object' ? (message.source ?? payload?.source) : undefined;
  if (src && src !== 'word') return;

  // at 去重：同一动作可能经 IPC + DB 轮询两条通道各到一次
  const actionAt = Number(message.at || 0);
  if (actionAt && actionAt <= lastHandledFocusModeActionAt) {
    console.log('[handleChildMessage] 动作已处理过(at 去重):', actionAt);
    return;
  }
  if (actionAt) {
    lastHandledFocusModeActionAt = actionAt;
  }

  console.log('[handleChildMessage] 消息通道:', channel, 'payload:', payload);

  if (channel === 'openWordList') {
    console.log('[handleChildMessage] 处理 openWordList');
    handleOpenWordList();
  } else if (channel === 'restoreFromEdge') {
    console.log('[handleChildMessage] 处理 restoreFromEdge, payload:', payload);
    restoreFromEdge(payload?.reason || 'childRequest');
  } else if (channel === 'expandFromEdge') {
    console.log('[handleChildMessage] 处理 expandFromEdge');
    clearTimeout(edgeExpandCollapseTimer);
    expandFromEdge(payload?.reason || 'hover');
  } else if (channel === 'collapseToEdge') {
    console.log('[handleChildMessage] 处理 collapseToEdge');
    clearTimeout(edgeExpandCollapseTimer);
    edgeExpandCollapseTimer = setTimeout(() => {
      collapseToEdge(payload?.reason || 'mouseleave');
    }, 100);
  } else if (channel === 'setAlwaysOnTop') {
    console.log('[handleChildMessage] 处理 setAlwaysOnTop，payload:', payload);
    handleSetAlwaysOnTop(payload);
  } else if (channel === 'setEdgeStickEnabled') {
    console.log('[handleChildMessage] 处理 setEdgeStickEnabled，payload:', payload);
    applyEdgeStickEnabled(payload?.edgeStickEnabled ?? true, 'handleChildMessage');
  } else if (channel === 'recreateWindow') {
    console.log('[handleChildMessage] 处理 recreateWindow，payload:', payload);
    handleRecreateWindow(payload);
  } else if (channel === 'wordChanged') {
    console.log('[handleChildMessage] 处理 wordChanged，payload:', payload);
    handleWordChanged(payload);
  } else if (channel === 'openDictation') {
    console.log('[handleChildMessage] 处理 openDictation');
    handleOpenDictation();
  } else if (channel === 'setLocked') {
    console.log('[handleChildMessage] 处理 setLocked，payload:', payload);
    const locked = payload?.locked === true;
    if (wordsStore.focusMode) {
      wordsStore.focusMode.locked = locked;
    }
    updateFocusModeDoc((focusMode) => {
      focusMode.locked = locked;
    });
    if (focusWindow && !focusWindow.isDestroyed?.()) {
      try {
        lastSyncedLocked = locked;
        if (locked) {
          setFocusWindowMouseIgnore(true);
          startIgnoreMousePoll();
        } else {
          stopIgnoreMousePoll();
        }
        return;
      } catch (e) {
        console.error('[handleChildMessage] 设置鼠标穿透失败:', e);
      }
    }
  } else if (channel === 'setMouseIgnore') {
    // 子窗口 mousemove 在进出顶部按钮区时主动通知；主窗口隐藏导致轮询节流后解锁仍可点
    if (lastSyncedLocked) {
      setFocusWindowMouseIgnore(payload?.ignore !== false);
    }
  } else if (channel === 'focusLockWindow') {
    console.log('[handleChildMessage] 处理 focusLockWindow');
    if (focusWindow && !focusWindow.isDestroyed?.()) {
      try {
        if (typeof focusWindow.focus === 'function') {
          focusWindow.focus();
        }
      } catch (e) {
        console.error('[handleChildMessage] 聚焦专注窗口失败:', e);
      }
    }
  } else if (channel === 'settingsChanged') {
    console.log('[handleChildMessage] 处理 settingsChanged，payload:', payload);
    // 子窗口请求更新 user-set.focusMode 设置，由父窗口统一写入避免 _rev 冲突
    if (payload && typeof payload === 'object') {
      // 背景图 dataURL 落本地缓存、只留引用标记（不进随账号同步的 user-set）
      const normalized = normalizeFocusBgPayload(payload);
      updateFocusModeDoc((focusMode) => {
        Object.entries(normalized).forEach(([k, v]) => {
          (focusMode as any)[k] = v;
        });
      });
      if (wordsStore.focusMode) {
        Object.entries(normalized).forEach(([k, v]) => {
          (wordsStore.focusMode as any)[k] = v;
        });
      }
      // 子窗口 setLocked 与 settingsChanged 共用 DB pendingAction 单槽，后者会覆盖前者；
      // 携带 locked 时在此直接联动锁定（鼠标穿透），否则 uTools 下锁定不生效
      if ('locked' in normalized) {
        const locked = (normalized as any).locked === true;
        lastSyncedLocked = locked;
        if (focusWindow && !focusWindow.isDestroyed?.()) {
          try {
            if (locked) {
              if (typeof focusWindow.focus === 'function') {
                focusWindow.focus();
              }
              setFocusWindowMouseIgnore(true);
              startIgnoreMousePoll();
            } else {
              stopIgnoreMousePoll();
            }
          } catch (e) {
            console.error('[handleChildMessage] 设置鼠标穿透失败:', e);
          }
        }
      }
    }
  } else {
    console.log('[handleChildMessage] 未知通道:', channel);
  }
};



// Electron 子窗口 ipc 监听：幂等绑定（页面重挂载/重复开窗不叠加监听器），
// 事件按当前专注窗口 _winId 路由；childDbPut 持久化所有子窗口写入
function bindElectronFocusListenersOnce() {
  if ((window as any).__wordElectronFocusBound) return;
  (window as any).__wordElectronFocusBound = true;
  const api = (window as any).electronAPI;
  api.onFocusWindowEvent(({ winId: id, event }: { winId: number; event: string }) => {
    // 从模块级引用取窗口：页面重挂载后监听闭包仍是旧实例，不能只看局部变量
    const win: any = getWordFocusWindow();
    if (!win || win._winId !== id) return;
    if (event === 'closed') {
      win._destroyed = true;
      consumeLatestFocusModePendingAction('closed');
      updateFocusWindowRef(null);
      focusWindowClosed('word');
      clearFocusModeSync();
      clearEdgeStickResources();
      isEdgeHidden = false;
      savedBounds = null;
      edgeHiddenSide = null;
      edgeRestoreSuspendedUntil = 0;
      isExpandedFromEdge = false;
    } else if (event === 'focus') {
      win._focused = true;
    } else if (event === 'blur') {
      win._focused = false;
    }
  });
  api.onChildDbPut((doc: any) => { handleFocusChildDbPut(doc); });
  api.onFocusChildAction((data: any) => {
    // 只接管单词专注窗口（source='word' 或旧格式无 source）的动作；
    // text（文本专注）/ime（输入法键盘）子窗口交给各自控制器，避免误分发。
    // 走 window 级委托，页面重挂载后由当前实例处理，避免落到旧闭包。
    if (data?.source && data.source !== 'word') return;
    (window as any).__wordChildMessageDelegate?.(data);
  });
}

// 全局设置 uTools 消息监听
// @ts-ignore
function setupMessageListener() {
  // uTools onMessage 无退订能力：window 级只绑定一次，实际处理转发给
  // 当前挂载实例的 handleChildMessage，避免页面重挂载后旧闭包仍重复处理消息
  const w = window as any;
  w.__wordChildMessageDelegate = (message: any) => {
    handleChildMessage(message);
  };
  // uTools 主窗口 preload 收到子窗口 sendToParent 后派发的窗口事件（官方 IPC 通道）
  if (!w.__wordUtoolsIpcBound) {
    w.__wordUtoolsIpcBound = true;
    window.addEventListener('slowlyrecord-focus-child-action', (event: any) => {
      const detail = event?.detail;
      if (!detail?.channel) return;
      w.__wordChildMessageDelegate?.(detail);
    });
  }
  if (w.__wordUtoolsMessageBound) {
    return;
  }
  // @ts-ignore
  if (isUtools() && w.utools?.onMessage) {
    w.__wordUtoolsMessageBound = true;
    w.utools.onMessage((message: any) => {
      console.log('【全局】父窗口 utools.onMessage 收到:', message);
      w.__wordChildMessageDelegate?.(message);
    });
    console.log('【全局】父窗口 utools.onMessage 监听已设置');
  } else {
    console.log('【全局】utools.onMessage 不可用');
  }
}


// 立即设置监听
setupMessageListener();

// 打开专注模式 - 创建独立子窗口
const openFocusMode = async (mode = '') => {
  currentFocusMode = mode;
  // 如果没有待复习单词，提示用户
  if (wordsStore.forgetCount === 0) {
    ElMessage.info('暂无待复习单词');
    return;
  }

  // 如果窗口已存在，聚焦它
  if (focusWindow && !focusWindow.isDestroyed?.()) {
    focusWindow.focus?.();
    return;
  }
  // 本页窗口引用已失效：重算本来源存活窗口数（文本来源的计数由文本入口自行维护，不受影响）
  if (!focusWindow || focusWindow.isDestroyed?.()) {
    resyncFocusWindowCount('word', 0);
  }

  // 并发上限：最多同时 2 个专注窗口（共享渲染进程，太多会卡）
  if (!canOpenFocusWindow()) {
    ElMessage.warning(`最多同时打开 ${getOpenFocusWindowCount()} 个专注窗口，请先关闭一个`);
    return;
  }

  // 获取当前主题
  const isDark = document.body.classList.contains('utools-dark') ||
      document.documentElement.classList.contains('utools-dark') ||
      document.documentElement.classList.contains('dark');
  console.log('创建专注窗口，当前主题:', isDark ? '暗黑' : '亮色');

  // 从 store 获取用户设置
  clearFocusModePendingAction();
  isEdgeHidden = false;
  savedBounds = null;
  edgeHiddenSide = null;
  edgeRestoreSuspendedUntil = 0;

  const initAlwaysOnTop = wordsStore.focusMode?.alwaysOnTop ?? true;
  const initEdgeStickEnabled = wordsStore.focusMode?.edgeStickEnabled ?? true;
  focusWindowState = {

    ...focusWindowState,
    edgeStickEnabled: initEdgeStickEnabled,
  };
  console.log('[openFocusMode] 初始置顶状态:', initAlwaysOnTop, '贴边隐藏:', initEdgeStickEnabled);


  // 创建独立窗口
  console.log('[openFocusMode] 开始创建窗口');
  try {
    // @ts-ignore
    if (isElectron() && (window as any).electronAPI?.createBrowserWindow) {
      // Electron 分支：IPC 创建子窗口 + 代理 + preload-child utools shim，对齐 uTools 浮窗
      const api = (window as any).electronAPI;
      const themeParam = isDark ? 'dark' : 'light';
      const currentBankId = encodeURIComponent(wordsStore.currentWordBankId || '');
      const filterPattern = encodeURIComponent(currentFilter.value.pattern || '');
      const filterMinLen = currentFilter.value.minLength > 0 ? currentFilter.value.minLength : '';
      const filterMaxLen = currentFilter.value.maxLength > 0 ? currentFilter.value.maxLength : '';
      const filterSortBy = encodeURIComponent(currentFilter.value.sortBy || '');
      const filterSortAsc = currentFilter.value.sortAsc ? '1' : '0';
      const modeParam = mode ? `&mode=${mode}` : '';
      const speechAudioParam = isSpeechAudioBank(wordsStore.currentWordBankId) ? '&speechAudio=1' : '';
      const eUrl = `focus.html?theme=${themeParam}&alwaysOnTop=${initAlwaysOnTop}&edgeStickEnabled=${initEdgeStickEnabled}&bankId=${currentBankId}&listMode=${listMode.value}&pattern=${filterPattern}&minLen=${filterMinLen}&maxLen=${filterMaxLen}&sortBy=${filterSortBy}&sortAsc=${filterSortAsc}&autoSpeak=${wordsStore.autoSpeak ? '1' : '0'}&autoNext=${wordsStore.focusMode?.autoNext ? '1' : '0'}&repeat=${wordsStore.focusMode?.repeatCount ?? 1}${modeParam}${speechAudioParam}`;
      const winId = await api.createBrowserWindow(eUrl, {
        width: 320, height: 100, minWidth: 200, minHeight: 80, maxWidth: 560, maxHeight: 320,
        alwaysOnTop: initAlwaysOnTop, frame: false, transparent: true, backgroundColor: '#00000000',
        resizable: true, modal: false, closable: true,
        // 创建时不显示（数据推送后统一 show），挂件不进任务栏、透明窗不带系统阴影
        show: false, skipTaskbar: true, hasShadow: false,
      });
      updateFocusWindowRef(createElectronWindowProxy(winId, initAlwaysOnTop));
      focusWindowOpened('word');
      bindElectronFocusListenersOnce();
      startFocusModeSync(initAlwaysOnTop, initEdgeStickEnabled);
      setTimeout(() => { setupEdgeStick(); }, 500);
      setupMessageListener();
      // 创建 IPC 在页面加载完成后才返回，可直接推送单词分片 + user-set 快照
      try {
        if (!focusWindow || focusWindow.isDestroyed?.()) return;
        const docs = collectFocusDocsForChild(wordsStore.currentWordBankId || '');
        await api.focusWindowExecuteJS(winId, `window.electronAPI && window.electronAPI.initFocusData(${JSON.stringify({ docs })})`);
        await api.focusWindowExecuteJS(winId, 'window.__reloadFocusData && window.__reloadFocusData()');
        applyFocusWindowAlwaysOnTop(focusWindow, initAlwaysOnTop, 'openFocusMode');
        await api.focusWindowInvoke(winId, 'show', []);
        FeatureEvents.focusOpen(mode);
        setTimeout(pushFocusStyleToChild, 500);
      } catch (e) {
        console.warn('[openFocusMode] 子窗口初始化推送失败', e);
      }
      return;
    }
    if (isUtools() && (window as any).utools?.createBrowserWindow) {
      // 通过 URL 参数传递主题和设置
      const themeParam = isDark ? 'dark' : 'light';
      console.log('[openFocusMode] 调用 createBrowserWindow');
      // @ts-ignore
      const currentBankId = encodeURIComponent(wordsStore.currentWordBankId || '');
      // 传递当前筛选状态，使专注模式与单词列表筛选一致
      const filterPattern = encodeURIComponent(currentFilter.value.pattern || '');
      const filterMinLen = currentFilter.value.minLength > 0 ? currentFilter.value.minLength : '';
      const filterMaxLen = currentFilter.value.maxLength > 0 ? currentFilter.value.maxLength : '';
      const filterSortBy = encodeURIComponent(currentFilter.value.sortBy || '');
      const filterSortAsc = currentFilter.value.sortAsc ? '1' : '0';
      const modeParam = mode ? `&mode=${mode}` : '';
      const speechAudioParam = isSpeechAudioBank(wordsStore.currentWordBankId) ? '&speechAudio=1' : '';
      focusWindow = (window as any).utools.createBrowserWindow(`focus.html?theme=${themeParam}&alwaysOnTop=${initAlwaysOnTop}&edgeStickEnabled=${initEdgeStickEnabled}&bankId=${currentBankId}&listMode=${listMode.value}&pattern=${filterPattern}&minLen=${filterMinLen}&maxLen=${filterMaxLen}&sortBy=${filterSortBy}&sortAsc=${filterSortAsc}&autoSpeak=${wordsStore.autoSpeak ? '1' : '0'}&autoNext=${wordsStore.focusMode?.autoNext ? '1' : '0'}&repeat=${wordsStore.focusMode?.repeatCount ?? 1}${modeParam}${speechAudioParam}`, {

        width: 320,
        height: 100,
        minWidth: 200,
        minHeight: 80,
        maxWidth: 560,
        maxHeight: 320,
        alwaysOnTop: initAlwaysOnTop,
        frame: false,
        transparent: true,
        // 透明背景色，确保正确接收透明效果
        backgroundColor: '#00000000',
        resizable: true,
        modal: false,
        // 允许关闭窗口
        closable: true,
        // 创建时不显示，回调里再 show，避免页面未加载完先闪空白窗
        show: false,
        // 挂件不进任务栏、透明窗不带系统阴影
        skipTaskbar: true,
        hasShadow: false,
        // 子窗口注入插件 preload（window.services）：专注背景图经缓存文件读写，不进同步库
        webPreferences: { preload: 'preload/services.js' },
      }, () => {
        console.log('[openFocusMode] 窗口创建回调执行，focusWindow:', focusWindow, '主题:', themeParam);
        applyFocusWindowAlwaysOnTop(focusWindow, initAlwaysOnTop, 'openFocusMode');
        focusWindowOpened('word');
        // 显示窗口
        if (focusWindow && typeof focusWindow.show === 'function') {
          focusWindow.show();
        }
        FeatureEvents.focusOpen(mode);
        // 子窗口脚本就绪后推送当前专注样式
        setTimeout(pushFocusStyleToChild, 500);
      });
      setWordFocusWindow(focusWindow);


      // 注意：uTools 子窗口不支持实例事件监听（原 on('closed') 从未生效，已移除）；
      // 关闭清理由子窗口消息与 pendingAction 兜底通道完成

      startFocusModeSync(initAlwaysOnTop, initEdgeStickEnabled);

      // 设置贴边隐藏检测（延迟一点确保窗口稳定）
      setTimeout(() => {
        setupEdgeStick();
      }, 500);

      // 重新设置消息监听（确保能收到子窗口消息）
      setupMessageListener();

    } else {
      // Web 端无法创建独立浮窗，提示仅桌面端可用
      ElMessage.warning('专注模式仅在 uTools / Electron 桌面端可用');
    }
  } catch (e) {
    console.log('创建专注模式窗口失败:', e);
    ElMessage.error('打开专注模式失败');
  }
}

// 截图翻译相关状态
const ocrDialogVisible = ref(false)
const ocrLoading = ref(false)
const ocrError = ref('')
const ocrOriginalText = ref('')
const ocrWords = ref<string[]>([])
const ocrSelectedWords = ref<string[]>([])
const selectAllWords = ref(false)
/*const handleView = (id) => {
  currentId.value = id
  drawerVisible.value = true
}*/

/**
 * 显示添加单词
 */
const showWords = computed(() => {
  // 如果 待复习单词为0  且 状态为0 为true
  log.i('列表状态', listMode.value == 0);
  return wordsStore.forgetCount <= 0 && listMode.value == 0
})
const listViewReady = ref(wordsStore.words.length > 0)

// 空白态手动加词相关状态
const emptyAddVisible = ref(false)
const emptyAddText = ref('')

// 跨功能引导：复习完成后提示专注模式（可关闭，关闭后不再提示）
const FOCUS_TIP_KEY = 'slowlyrecord_tip_focus_mode'
const focusTipDismissed = ref(false)
try {
  focusTipDismissed.value = getDbStorage().getItem(FOCUS_TIP_KEY) === true
} catch { /* 忽略 */ }
const showFocusTip = computed(() => !focusTipDismissed.value)
function dismissFocusTip() {
  focusTipDismissed.value = true
  try {
    getDbStorage().setItem(FOCUS_TIP_KEY, true)
  } catch { /* 忽略 */ }
}
function goFocusMode() {
  dismissFocusTip()
  openFocusMode()
}

/**
 * 手动添加单词（空白态输入框，复用 addWord 主流程）
 */
/**
 * 空态引导卡点击提示
 */
const showCollectTip = (title: string, tip: string) => {
  ElMessage.info(`${title}：${tip}`)
}

const handleEmptyAdd = async () => {
  const text = emptyAddText.value.trim()
  if (!text) {
    ElMessage.warning('请输入要添加的单词')
    return
  }
  const result = await addWord(text)
  if (result.success) {
    // 部分分支（如补充释义）addWord 内部已有成功提示，这里仅清空输入
    emptyAddText.value = ''
    if (result.message === '更新成功') return
    ElMessage.success(`已加入 ${wordsStore.addWordTarget === 'default' ? '默认词库' : (wordsStore.currentWordBank?.name || '默认词库')} · 今日待复习 +1`)
  } else if (result.needConfig) {
    // 配置类失败：addWord 内部已打开设置抽屉，这里给出与翻译页一致的可见提示
    ElMessage.warning('翻译引擎未就绪，已打开设置，请开启免费额度或配置 API 密钥')
  } else if (result.message && result.message.includes('已存在')) {
    ElMessage.info('单词已存在')
  } else {
    ElMessage.error(result.message || '添加失败')
  }
}

/** 手动添加框：收录句子到句子库（保留原句、不翻译，供摘抄收藏） */
const collectEmptySentence = async () => {
  const text = emptyAddText.value.trim()
  if (!text) {
    ElMessage.warning('请输入要收藏的句子')
    return
  }
  const res = await useSentencesStore().add(text)
  if (res.success) {
    emptyAddText.value = ''
    ElMessage.success('已收藏到句子库')
  } else {
    ElMessage.warning(res.message || '收藏失败')
  }
}


// 控制是否只显示已记住的单词 0 待复习(正在显示)  1 已复习(暂时不需要复习的) 2 已记住
// 已上移到 words store，与统一头部 AppHeader 共享
const listMode = computed({
  get: () => wordsStore.listMode,
  set: (v) => { wordsStore.listMode = v }
});

// ===== 每日目标与激活引导（依赖 listMode，必须在其定义之后注册 watch）=====

// 每日目标 store：复习作答累计今日完成数，持久化于 localStorage
const goalStore = useGoalStore()
const dailyGoalModel = computed({
  get: () => goalStore.dailyGoal,
  set: (v: number) => goalStore.setDailyGoal(v),
})

// 明日预告：统计 SRS 下次到期时间落在明天（本地 0 点到 24 点）的非满级词数（纯函数见 first-review.ts）
const tomorrowDueCount = computed(() => countDueNextDay(wordsStore.words, new Date()))

// 空词库页：先用 50 词轻量体验（与首启引导共用导入函数，取自四级词库前 50 词）
const starterImporting = ref(false)
async function tryImportStarter() {
  const result = await runStarterImport(starterImporting, async () => {
    // 导入直接写 DB，先刷新快照并确保有当前词库
    await wordsStore.listWords()
    return wordsStore.currentWordBankId || null
  })
  if (!result) return // 已有导入在进行，本次点击被忽略
  if (result.ok) {
    // 刷新列表后回到待复习列表（listMode 0 即显示到期词）
    await wordsStore.listWords()
    trackEvent('onboarding', 'bank_import', STARTER_BANK_ID, result.count)
    listMode.value = 0
    ElMessage.success(`已导入 ${result.count} 词，点击卡片上的「认识 / 不认识」即可开始`)
  } else {
    ElMessage.error(result.error)
  }
}

// 本机首次完成一次复习：进入「今日复习完成」态（当次待复习队列清零）时一次性上报
watch(showWords, (completed) => {
  if (!completed || wordsStore.count === 0) return
  if (markFirstReviewComplete()) {
    trackEvent('review', 'first_complete')
  }
})

const showOnlyForget = () => {
  listMode.value = 0;
}

const showOnlyReview = () => {
  listMode.value = listMode.value != 1 ? 1 : 0;
}

// 切换只显示已记住的单词
const showOnlyRemembered = () => {
  listMode.value = listMode.value != 2 ? 2 : 0;
}

const showAll = () => {
  listMode.value = listMode.value != 3 ? 3 : 0;
}

// ========== 筛选排序功能 ==========
const filterPanelVisible = ref(false)
const wordFilterRef = ref<InstanceType<typeof WordFilter> | null>(null)
const currentFilter = shallowRef<FilterState>({
  minLength: 0,
  maxLength: 0,
  pattern: '',
  affixType: '',
  affixText: '',
  phonetic: '',
  itemType: 'all',
  sortBy: '',
  sortAsc: true
})

const wordBookCreateVisible = ref(false)
// 从「章」里的「＋ 添加页」跳过来时，书与章在生成弹窗里锁定
const wordBookTargetBookId = ref('')
const wordBookTargetChapterId = ref('')

function onWordBookCreated(payload: { bookId: string; chapterId: string }) {
  // 生成完清掉锁定上下文：下次从筛选面板直接生成时回到自由选择
  wordBookTargetBookId.value = ''
  wordBookTargetChapterId.value = ''
  router.push(`/word-book/${payload.bookId}/${payload.chapterId}`)
}

/** 从筛选面板直接生成：不锁定书/章 */
function openWordBookCreate() {
  wordBookTargetBookId.value = ''
  wordBookTargetChapterId.value = ''
  wordBookCreateVisible.value = true
}

/** 词图页跳转过来：自动打开筛选面板，并把书/章上下文带进生成弹窗 */
const openFilterFromQuery = () => {
  if (route.query.filter !== '1') return
  filterPanelVisible.value = true
  wordBookTargetBookId.value = String(route.query.bookId || '')
  wordBookTargetChapterId.value = String(route.query.chapterId || '')
  const { filter: _filter, bookId: _bookId, chapterId: _chapterId, ...rest } = route.query
  if (_filter || _bookId || _chapterId) void router.replace({ query: rest })
}
openFilterFromQuery()
watch(() => route.query.filter, openFilterFromQuery)

const toggleFilterPanel = () => {
  filterPanelVisible.value = !filterPanelVisible.value
}

const onFilterChange = (state: FilterState) => {
  currentFilter.value = { ...state }
}

const onFilterReset = () => {
  currentFilter.value = {
    minLength: 0,
    maxLength: 0,
    pattern: '',
    affixType: '',
    affixText: '',
    phonetic: '',
    itemType: 'all',
    sortBy: '',
    sortAsc: true
  }
}

/** 将通配符模式转为正则
 * 无通配符 tion → /tion/i (包含匹配)
 * 有通配符 a*b → /^a.*b$/i, *tion → /^.*tion$/i
 */
const patternToRegex = (pattern: string): RegExp | null => {
  if (!pattern.trim()) return null
  const trimmed = pattern.trim()
  try {
    if (trimmed.includes('*')) {
      const escaped = trimmed.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
      return new RegExp(`^${escaped}$`, 'i')
    }
    // 无通配符：包含匹配
    const escaped = trimmed.replace(/[.+^${}()|[\]\\]/g, '\\$&')
    return new RegExp(escaped, 'i')
  } catch {
    return null
  }
}

/** 检查单词是否包含指定词根/词缀
 * 逻辑：
 * - 仅选类型无文本：筛选含该类型成分的单词（前缀→有前缀的词，后缀→有后缀的词，词根→有词根的词）
 * - 仅输入文本无类型：在整个词的所有成分中搜索匹配
 * - 类型+文本：在对应类型的成分中搜索匹配
 * - 都无：不过滤
 */
const matchesAffix = (wordText: string, affixType: string, affixText: string): boolean => {
  const hasType = !!affixType
  const hasText = !!affixText.trim()
  if (!hasType && !hasText) return true
  const lower = affixText.toLowerCase().trim()
  const components = analyzeWord(wordText)

  if (hasType && !hasText) {
    // 仅选类型：筛选包含该类型成分的单词
    return components.some(c => c.type === affixType)
  }

  if (!hasType && hasText) {
    // 仅输入文本：在整个词的所有成分中搜索
    return components.some(c => c.text.toLowerCase().includes(lower))
  }

  // 类型+文本：在对应类型的成分中搜索
  return components.some(c => c.type === affixType && c.text.toLowerCase().includes(lower))
}

// 计算过滤后的单词列表
const showFilteredWords = computed(() => {
  let list: Word[]
  if (listMode.value == 2) {
    list = wordsStore.words.filter(isWordMastered)
  } else if (listMode.value == 1) {
    list = wordsStore.words.filter(item => !item.isReview && !isWordMastered(item))
  } else if (listMode.value == 3) {
    list = [...wordsStore.words]
  } else {
    list = wordsStore.words.filter(item => item.isReview && !isWordMastered(item))
  }

  const f = currentFilter.value

  // 筛选：类型（单词/词组）
  if (f.itemType !== 'all') {
    list = list.filter(item => {
      if (f.itemType === 'phrase') return isPhrase(item)
      return !isPhrase(item)
    })
  }

  // 筛选：单词长度（词组按单词数计算）
  if (f.minLength > 0 || f.maxLength > 0) {
    list = list.filter(item => {
      const len = isPhrase(item) ? getWordCount(item.text) : item.text.length
      if (f.minLength > 0 && len < f.minLength) return false
      if (f.maxLength > 0 && len > f.maxLength) return false
      return true
    })
  }

  // 筛选：字母组合通配符（词组保留空格）
  const patternRegex = patternToRegex(f.pattern)
  if (patternRegex) {
    list = list.filter(item => {
      const searchText = isPhrase(item) ? item.text : item.text.replace(/\s+/g, '')
      return patternRegex.test(searchText)
    })
  }

  // 筛选：词根词缀（跳过词组）
  if (f.affixType || f.affixText.trim()) {
    list = list.filter(item => isPhrase(item) ? false : matchesAffix(item.text, f.affixType, f.affixText))
  }

  // 筛选：音标
  if (f.phonetic.trim()) {
    const ph = f.phonetic.trim().toLowerCase()
    list = list.filter(item => item.phonetic && item.phonetic.toLowerCase().includes(ph))
  }

  // 排序
  if (f.sortBy) {
    const dir = f.sortAsc ? 1 : -1
    list = [...list].sort((a, b) => {
      switch (f.sortBy) {
        case 'alpha':
          return dir * a.text.localeCompare(b.text, getActiveProfile().sortLocale)
        case 'length':
          const lenA = isPhrase(a) ? getWordCount(a.text) : a.text.length
          const lenB = isPhrase(b) ? getWordCount(b.text) : b.text.length
          return dir * (lenA - lenB)
        case 'time':
          return dir * (new Date(a.ctime).getTime() - new Date(b.ctime).getTime())
        case 'level':
          return dir * (a.level - b.level)
        case 'freq': {
          // 内置词库预置的词频排名，越小越常见；没有数据的词无论升降序都排最后
          const fa = typeof a.freq === 'number' ? a.freq : null
          const fb = typeof b.freq === 'number' ? b.freq : null
          if (fa === null && fb === null) return 0
          if (fa === null) return 1
          if (fb === null) return -1
          return dir * (fa - fb)
        }
        default:
          return 0
      }
    })
  }

  return list
})

// 获取在原始列表中的索引
const getIndexInOriginalList = (item: Word) => {
  const index = wordsStore.words.findIndex(word => word._id === item._id);
  if (index === -1) {
    console.error('找不到单词索引:', item._id, item.text);
  }
  return index;
}

/*
  单词滚动模块
 */
const scrollContainer = ref<HTMLElement | null>(null)
const scrollerRef = ref<any>(null)

// 列表列数随容器宽度自适应：保持卡片宽度 360-430px 之间铺满窗口
// （列数变化时 wordRows 重新分块，DynamicScroller 随之重排）
const scrollerWidth = ref(0)
const gridItems = computed(() => {
  const w = scrollerWidth.value
  if (!w) return 2
  // 宽屏（≥620px）至少两列；真窄屏（手机）才允许单列——两列时每张卡不足 280px，
  // 而词根/前缀/后缀是按段渲染的 flex 项（ability → abil|ity），卡太窄会从词中间
  // 换行、音标溢出卡片。按 360px 一格算列数，最宽 5 列
  return Math.min(5, Math.max(w >= 620 ? 2 : 1, Math.floor(w / 360)))
})
// 每个虚拟项是一行（1~gridItems 张卡）：DynamicScroller 自己测量每行实际高度，
// 行内卡片 flex 拉伸等高；有例句的行高、无例句的行矮，两列时同排一起变高，不会互相压盖
const wordRows = computed(() => {
  const cols = Math.max(1, gridItems.value)
  const rows: { id: string; words: any[]; sizes: number[] }[] = []
  for (let i = 0; i < showFilteredWords.value.length; i += cols) {
    const chunk = showFilteredWords.value.slice(i, i + cols)
    rows.push({
      id: `${chunk[0]._id}:${chunk.length}`,
      words: chunk,
      sizes: chunk.map((w: any) => (w.examples?.length || 0) + (w.explainedHidden ? 1 : 0)),
    })
  }
  return rows
})

let gridResizeObserver: ResizeObserver | null = null
function attachGridObserver() {
  const el = scrollContainer.value
  if (!el || typeof ResizeObserver === 'undefined') return
  scrollerWidth.value = el.clientWidth
  gridResizeObserver?.disconnect()
  gridResizeObserver = new ResizeObserver((entries) => {
    const w = entries[0]?.contentRect.width
    if (w) scrollerWidth.value = w
  })
  gridResizeObserver.observe(el)
}

// 列表容器在 v-if 分支里：首次挂载时可能还没渲染（词库未加载完），
// 必须等元素出现后再挂观察器，否则列数永远停留在默认值
watch(scrollContainer, (el) => { if (el) attachGridObserver() }, { flush: 'post' })
onMounted(attachGridObserver)
onUnmounted(() => {
  gridResizeObserver?.disconnect()
  gridResizeObserver = null
})

// 列数变化后行分块随之变化（wordRows 重新计算），强制重排一次
watch(gridItems, () => {
  nextTick(() => {
    scrollerRef.value?.forceUpdate?.()
  })
}, { flush: 'post' })

// 滚动到指定索引的单词
const scrollToWord = (index: number) => {
  if (index < 0 || !showFilteredWords.value || showFilteredWords.value.length === 0) {
    console.log("索引无效或单词列表为空，不执行滚动:", index);
    return;
  }

  nextTick(() => {
    const rowIndex = Math.floor(index / Math.max(1, gridItems.value))
    if (scrollerRef.value?.scrollToItem) {
      scrollerRef.value.scrollToItem(rowIndex);
    } else {
      const scroller = document.querySelector('.scroller');
      if (scroller) scroller.scrollTop = Math.max(0, rowIndex * 185 - 50);
    }
    setTimeout(() => {
      wordsStore.setLastAddedWordText('');
    }, 100);
  });
};


// 置顶/置底合并为一个智能按钮：已在底部时回顶部，否则滚到底部
const scrollTopOrBottom = () => {
  const scroller = document.querySelector('.scroller') as HTMLElement | null;
  const el: HTMLElement | null = scroller || scrollContainer.value;
  if (!el) {
    window.scrollTo({top: 0, behavior: 'smooth'});
    return;
  }
  const nearBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 10;
  if (nearBottom) {
    // 回顶部：优先用 DynamicScroller 原生方法
    if (scrollerRef.value?.scrollToItem) scrollerRef.value.scrollToItem(0);
    else el.scrollTo({top: 0, behavior: 'smooth'});
  } else {
    // 到底：DynamicScroller 懒测量，用原生 scrollToBottom 才能到真正底部
    if (scrollerRef.value?.scrollToBottom) scrollerRef.value.scrollToBottom();
    else el.scrollTo({top: el.scrollHeight, behavior: 'smooth'});
  }
}

// 滚动到底部
const scrollToBottom = () => {
  if (scrollerRef.value?.scrollToBottom) {
    scrollerRef.value.scrollToBottom();
    return;
  }
  const scroller = document.querySelector('.scroller');
  if (scroller) {
    scroller.scrollTop = scroller.scrollHeight;
  } else if (scrollContainer.value) {
    scrollContainer.value.scrollTop = scrollContainer.value.scrollHeight;
  } else {
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'smooth'
    });
  }

  /*if (scrollContainer.value) {
    scrollContainer.value.scrollTop = scrollContainer.value.scrollHeight
  } else {
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'smooth'
    })
  }*/
}

/**
 * 滚动到指定单词处
 */
const scrollToWordByText = (wordText: string) => {
  console.log("---------", wordText, wordsStore.lastAddedWordText)
  // const index = wordsStore.words.findIndex(word => word.text === wordText)
  let index = showFilteredWords.value.findIndex(word => word.text === wordText)
  if (index !== -1) {
    scrollToWord(index)
    // DynamicScroller 懒测量，scrollToItem 后目标卡可能未完全进入视口（尤其末尾几行），
    // 延迟微调 scrollTop 确保目标卡完整可见
    setTimeout(() => {
      const scroller = document.querySelector('.scroller') as HTMLElement | null
      if (!scroller) return
      const target = scroller.querySelector(`[data-word="${CSS.escape(wordText)}"]`) as HTMLElement | null
      if (!target) return
      const sb = target.getBoundingClientRect()
      const sc = scroller.getBoundingClientRect()
      if (sb.bottom > sc.bottom) {
        scroller.scrollTop += Math.ceil(sb.bottom - sc.bottom) + 8
      } else if (sb.top < sc.top) {
        scroller.scrollTop -= Math.ceil(sc.top - sb.top) + 8
      }
    }, 350)
  } else {
    // 在当前过滤视图中未找到，检查是否存在于完整列表中
    const fullIndex = wordsStore.words.findIndex(word => word.text === wordText)
    if (fullIndex !== -1) {
      // 单词存在但被当前 listMode 过滤了，切换到"全部"模式使其可见
      console.log('单词存在但被过滤，切换到全部模式:', wordText, '当前模式:', listMode.value)
      listMode.value = 3
      // 等待视图更新后再滚动（DynamicScroller 需要更长时间完成渲染）
      nextTick(() => {
        setTimeout(() => {
          const newIndex = showFilteredWords.value.findIndex(word => word.text === wordText)
          if (newIndex !== -1) {
            scrollToWord(newIndex)
          }
        }, 200)
      })
    } else {
      // 完全未找到，延迟重试（等待异步数据更新）
      setTimeout(() => {
        const retryIndex = showFilteredWords.value.findIndex(word => word.text === wordText)
        if (retryIndex !== -1) {
          scrollToWord(retryIndex)
        }
      }, 500)
      log.i('未找到此单词，无法定位')
    }
  }
}


// ========== 当前词（状态驱动） ==========
// 快捷键只认 currentWordId，绝不读 document.activeElement；DOM 焦点仅保留给无障碍与输入态判断
const currentWordId = ref('')
// 幂等签名：currentWordId 未切走前，改 SRS 的同一动作直接忽略（防止连发把等级连升/连降；发音/释义不参与）
let lastActionSig = ''

const currentWord = computed(() => showFilteredWords.value.find(w => w._id === currentWordId.value) ?? null)
const currentIndex = computed(() => showFilteredWords.value.findIndex(w => w._id === currentWordId.value))

// 维护当前词：筛选/排序/切换 listMode/词库刷新/作答移除，都按定位规则推导，绝不查询 DOM
watch(showFilteredWords, (list, prevList) => {
  const prevId = currentWordId.value
  const pendingText = wordsStore.pendingLocateWordText
  const removedIndex = prevList ? prevList.findIndex(w => w._id === prevId) : -1
  const nextId = resolveCurrentWordId({prevId, removedIndex, list, pendingText})
  // 一次性定位请求命中后消费掉；未命中时保留，由 locatePendingWord 处理（切「全部」模式/延迟重试）
  if (pendingText && list.some(w => w.text === pendingText)) {
    wordsStore.pendingLocateWordText = ''
  }
  if (nextId !== prevId) {
    lastActionSig = ''
  }
  currentWordId.value = nextId
}, {immediate: true})

// 当前词滚回可视区（DynamicScroller 按行渲染，行号 = 索引 / 列数）
const scrollCurrentIntoView = () => {
  const index = currentIndex.value
  if (index < 0) return
  const rowIndex = Math.floor(index / Math.max(1, gridItems.value))
  scrollerRef.value?.scrollToItem?.(rowIndex)
}

// 消费一次性定位请求（新加词定位）：命中当前视图则设为当前词并滚回可视区；
// 词存在但被当前 listMode 过滤时切「全部」模式兜底（与滚动定位逻辑一致）
const locatePendingWord = () => {
  const text = wordsStore.pendingLocateWordText
  if (!text) return
  const index = showFilteredWords.value.findIndex(w => w.text === text)
  if (index !== -1) {
    currentWordId.value = showFilteredWords.value[index]._id
    lastActionSig = ''
    scrollCurrentIntoView()
    wordsStore.pendingLocateWordText = ''
    return
  }
  const fullIndex = wordsStore.words.findIndex(w => w.text === text)
  if (fullIndex !== -1 && listMode.value !== 3) {
    listMode.value = 3
  }
}

watch(() => wordsStore.pendingLocateWordText, (text) => {
  if (!text) return
  nextTick(() => locatePendingWord())
  // 词库数据异步落库：延迟重试一次；仍找不到则放弃，避免定位请求悬挂
  setTimeout(() => {
    locatePendingWord()
    if (wordsStore.pendingLocateWordText) {
      log.i('未找到待定位单词，放弃定位:', wordsStore.pendingLocateWordText)
      wordsStore.pendingLocateWordText = ''
    }
  }, 500)
})

// 子组件作答完成（SRS 已由子组件更新）：当前词的推进/保持由上方 watch 按定位规则统一处理，
// 这里只负责把新的当前词滚回可视区
const onItemAnswered = (payload: { id: string; index: number; action: string }) => {
  log.i('作答完成', payload.action, payload.id)
  nextTick(() => scrollCurrentIntoView())
}

// 点击条目：由 Word.vue 设为当前词（不再操作 DOM 焦点）
const onItemActivate = (id: string) => {
  if (currentWordId.value !== id) {
    lastActionSig = ''
  }
  currentWordId.value = id
}

// 页面级快捷键守卫：抽屉/对话框打开时不触发列表快捷键
const isBlockingOverlayOpen = () => {
  if (drawerVisible.value || filterPanelVisible.value || wordBookCreateVisible.value ||
      ocrDialogVisible.value || wordBankSelectVisible.value || wordBankManagerVisible.value ||
      createWordBankVisible.value || showOnboarding.value || wordAiDialogVisible.value) {
    return true
  }
  // Element Plus 的 el-dialog/el-drawer 关闭后仍残留 display:none 的 .el-overlay，只拦截可见遮罩
  return hasVisibleBlockingOverlay()
}

// 输入态判断：input/textarea/contenteditable 内的按键不触发复习快捷键
const isEditableEventTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target.isContentEditable
}

type CurrentWordAction = 'remember' | 'forget' | 'remembered' | 'play' | 'translation'

// 只有会改 SRS 等级的动作参与幂等（防止连发把等级连升/连降）；
// 发音（重听）与释义（开关）允许对同一词连续触发，不参与签名写入与检查
const IDEMPOTENT_ACTIONS: ReadonlySet<CurrentWordAction> = new Set(['remember', 'forget', 'remembered'])

// 动作 → 当前词分发：与列表图标同一套共享动作实现，SRS 行为完全一致
const dispatchCurrentWordAction = async (action: CurrentWordAction, word: Word) => {
  // 与列表图标置灰规则一致：批量(1)/拼写练习(3)拦截 forget，非待复习列表(≠0)拦截 remember/已记完
  const disableActions = batchMode.value ? 1 : listMode.value
  const sig = `${action}:${word._id}`
  switch (action) {
    case 'remember':
      if (disableActions !== 0) return
      if (applyRemember(word)) {
        lastActionSig = sig
        trackEvent('review', 'answer', 'remember')
        goalStore.recordReviewAnswer(word._id)
      }
      break
    case 'forget':
      if (disableActions === 1 || disableActions === 3) return
      if (applyForget(word)) {
        lastActionSig = sig
        trackEvent('review', 'answer', 'forget')
        goalStore.recordReviewAnswer(word._id)
      }
      break
    case 'remembered':
      if (disableActions !== 0) return
      if (await applyRemembered(word)) {
        lastActionSig = sig
      }
      break
    case 'play':
      await playWordPronunciation(word)
      break
    case 'translation':
      word.explainedHidden = !word.explainedHidden
      showExplained.value = -1
      break
  }
  // 记住/已记完会把词移出列表：等列表刷新推进 currentWordId 后，把新的当前词滚回可视区
  nextTick(() => scrollCurrentIntoView())
}

// 页面级快捷键：只作用于当前词，不读取 DOM 焦点
const handleCurrentWordKeydown = (event: KeyboardEvent) => {
  if (!wordsStore.shortcutEnabled) return // 快捷键开关
  if (batchMode.value) return // 非批量模式
  if (isBlockingOverlayOpen()) return // 无抽屉/对话框打开
  if (isEditableEventTarget(event.target)) return // 非输入态（input/textarea/contenteditable）
  if (event.isComposing) return // 非 IME 拼音/日文组合期
  if (event.repeat) return // 非长按连发（连发会把 SRS 等级连续改变）

  const matched = matchAction(wordsStore.effectiveShortcutBindings, 'list', event)
  if (!matched) return
  const action = getShortcutActionName(matched) as CurrentWordAction

  // 幂等：currentWordId 未切走前，改 SRS 的同一动作直接忽略（发音/释义不参与）
  const word = currentWord.value
  if (!word) return
  if (IDEMPOTENT_ACTIONS.has(action) && `${action}:${word._id}` === lastActionSig) return

  event.preventDefault()
  void dispatchCurrentWordAction(action, word)
}

window.addEventListener('keydown', handleCurrentWordKeydown)
onUnmounted(() => {
  window.removeEventListener('keydown', handleCurrentWordKeydown)
})


/**
 * 处理导入命令
 */
const handleImportCommand = (command: string) => {
  switch (command) {
    case 'importJson':
      importWords();
      break;
    case 'importText':
      importTextWords();
      break;
    case 'importFromWordBank':
      openImportFromWordBank();
      break;
  }
};

// 打开内置词库导入选择对话框；从列表进入时固定目标，不在选择期间切换当前词库
const openImportFromWordBank = (bankId = wordsStore.currentWordBankId) => {
  const target = customWordBanks.value.find(bank => bank.id === bankId)
    || (bankId === wordsStore.currentWordBankId ? wordsStore.currentWordBank : null);
  importTargetBankId.value = bankId;
  importLang.value = (target?.language as LanguageCode) || 'en';
  selectedImportBank.value = '';
  wordBankManagerVisible.value = false;
  wordBankSelectVisible.value = true;
};

// 词库选择对话框
const wordBankSelectVisible = ref(false);
const selectedImportBank = ref<WordBankType | ''>('');
// 大词库按需下载带例句版（CDN 变体），默认关闭
const importWithExamples = ref(false);

/**
 * 确认从选中词库导入
 */
const confirmImportFromBank = async () => {
  const bankType = selectedImportBank.value;
  if (!bankType) {
    ElMessage.warning('请选择一个词库');
    return;
  }
  const targetBankId = importTargetBankId.value || wordsStore.currentWordBankId;
  const bankName = WORDBANK_LIST.find(bank => bank.id === bankType)?.name || bankType;
  const withExamples = importWithExamples.value && EXAMPLES_VARIANT_BANKS.has(bankType as any);
  wordBankSelectVisible.value = false;
  selectedImportBank.value = '';
  importWithExamples.value = false;
  const loading = ElLoading.service({
    lock: true,
    text: `正在加载${bankName}${withExamples ? '（带例句）' : ''}...`,
    background: 'rgba(0, 0, 0, 0.7)',
  });
  try {
    const result = await importFromBuiltinWordBank(targetBankId, bankType, {
      variant: withExamples ? 'examples' : undefined,
    });
    if (!result.success) {
      ElMessage.error(result.error || '词库导入失败');
      return;
    }
    if (result.count > 0) {
      ElMessage.success(`成功从${bankName}导入${result.count}个单词到「${importTargetBankName.value}」`);
    } else {
      ElMessage.warning('没有新单词需要导入');
    }
    await switchToWordBank(targetBankId);
  } catch (error) {
    console.error('从词库导入失败:', error);
    ElMessage.error('词库导入失败');
  } finally {
    loading.close();
  }
};

/**
 * 处理导出命令
 */
const handleExportCommand = (command: string) => {
  if (command.startsWith('exportPdf:')) {
    exportWordPdf(command.slice('exportPdf:'.length) as PrintWatermarkMode);
    return;
  }
  switch (command) {
    case 'exportJson':
      exportWords();
      break;
    case 'exportText':
      exportTextWords();
      break;
    case 'exportAnki':
      exportAnkiWords();
      break;
  }
};

const exportWordPdf = async (mode: PrintWatermarkMode = 'none') => {
  if (wordsStore.count === 0) {
    ElMessage.warning('没有单词可导出');
    return;
  }
  const list = showFilteredWords.value;
  if (!list.length) {
    ElMessage.warning('当前筛选结果没有单词');
    return;
  }
  const rows = list.map(word => `
    <tr>
      <td>${escapePrintHtml(word.text)}</td>
      <td>${escapePrintHtml(word.phonetic || '')}</td>
      <td>${escapePrintHtml(word.explains || '')}</td>
    </tr>`).join('');
  const bodyHtml = `
    <h1>${escapePrintHtml(wordsStore.currentWordBank?.name || '单词列表')}</h1>
    <p class="sr-meta">共 ${list.length} 词 · 慢记</p>
    <table class="sr-table">
      <thead><tr><th>单词</th><th>音标</th><th>释义</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
  try {
    await printHtmlDocument({
      title: `${wordsStore.currentWordBank?.name || '单词列表'} - 慢记`,
      bodyHtml,
      watermark: mode,
      watermarkText: '慢记 SlowRecap',
    });
  } catch (error) {
    ElMessage.error((error as Error)?.message || '导出 PDF 失败');
  }
};


/**
 * 删除单词（二次确认，删除后记忆等级一并清除不可恢复）
 */
const deleteWord = async (index: number) => {
  if (index < 0) {
    console.error('删除单词失败：无效的索引', index);
    return;
  }
  const text = wordsStore.words[index]?.text || '';
  try {
    await ElMessageBox.confirm(
      `确定删除「${text}」吗？其记忆等级将一并清除。`,
      '删除确认',
      {confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning'}
    );
  } catch {
    return; // 用户取消
  }
  await wordsStore.deleteWord(index)
}

/**
 * 导出单词到json文件
 */
const exportWords = () => {
  if (wordsStore.count === 0) {
    ElMessage.warning('没有单词可导出');
    return;
  }
  // wordsStore.words
  // 过滤为指定属性
  const filteredWords = filterWordsForJsonExport(showFilteredWords.value);


  // 将单词列表转换为JSON字符串
  const content = JSON.stringify(filteredWords, null, 2); // 格式化JSON

  // 创建Blob对象
  const blob = new Blob([content], {type: 'application/json;charset=utf-8'});


  // 创建下载链接
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  // link.download = 'words_export.txt'; // 文件名
  link.download = 'words_export.json'; // 文件名
  link.style.display = 'none';

  // 触发下载
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  ElMessage.success('导出成功');
}


/**
 * 批量导入单词（JSON格式，校验格式并补全属性）
 */
/**
 * 文件导入前询问目标词库（R13）：'current' 导入当前词库；返回新建的 WordBank 时
 * 由调用方切换后导入；null 表示放弃导入
 */
const askImportTarget = async (count: number): Promise<'current' | WordBank | null> => {
  const currentName = wordsStore.currentWordBank?.name || '默认词库'
  const action = await ElMessageBox.confirm(
    `即将导入 ${count} 个单词，请选择导入位置`,
    '导入单词',
    {
      confirmButtonText: `导入到「${currentName}」`,
      cancelButtonText: '新建词库导入',
      distinguishCancelAndClose: true,
      type: 'info',
    }
  ).then(() => 'confirm' as const).catch((a: string) => a)
  if (action === 'confirm') return 'current'
  if (action !== 'cancel') return null

  const name = await ElMessageBox.prompt('请输入新词库名称', '新建词库', {
    confirmButtonText: '创建并导入',
    cancelButtonText: '取消',
    inputPlaceholder: '例如：我的生词本',
    inputValidator: (v: string) => {
      const n = (v || '').trim()
      if (!n) return '请输入词库名称'
      if (customWordBanks.value.some(b => b.name === n)) return '词库名称已存在'
      return true
    },
  }).then(({value}) => value.trim()).catch(() => null)
  if (!name) return null

  const bank = await createNewWordBank(name, [], (wordsStore.currentWordBank?.language as LanguageCode) || 'en')
  loadCustomWordBanks()
  return bank
}

/** 按 askImportTarget 的结果切换词库；返回 false 表示应中断导入 */
const switchToImportTarget = async (target: 'current' | WordBank): Promise<boolean> => {
  if (target === 'current') return true
  const success = await wordsStore.switchWordBank(target.id)
  if (!success) ElMessage.error('切换词库失败，已中断导入')
  return success
}

const importWords = () => {
  // 创建文件输入元素
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.json'; // 限制文件类型为JSON
  fileInput.onchange = (event) => {
    showMainWindow();
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const content = e.target?.result as string;
        try {
          // 解析JSON文件内容
          const importedWords: any[] = JSON.parse(content);

          // 校验数据格式并补全属性
          const validatedWords = validateImportedWords(importedWords);


          // 去重：基于word.text属性
          const uniqueWords = validatedWords.filter((importedWord) => {
            return !wordsStore.words.some((existingWord) => existingWord.text === importedWord.text);
          });

          if (uniqueWords.length > 0) {
            const target = await askImportTarget(uniqueWords.length)
            if (!target || !await switchToImportTarget(target)) return

            // 检查是否有需要翻译的单词（没有释义的）
            const wordsNeedingTranslation = uniqueWords.filter(word => !word.explains);
            const wordsWithExplains = uniqueWords.filter(word => !!word.explains);

            if (wordsNeedingTranslation.length > 0) {
              ElMessage.info(`检测到${wordsNeedingTranslation.length}个单词需要翻译，正在翻译中...`);

              // 先添加已有释义的单词
              if (wordsWithExplains.length > 0) {
                wordsStore.addAndUpdateWords(wordsWithExplains).then(() => {
                  scrollToBottom();
                });
              }

              // 使用公共的批量翻译和添加方法
              const wordsToTranslate = wordsNeedingTranslation.map(word => word.text);
              batchTranslateAndAddWords(wordsToTranslate, (processedCount, totalCount) => {
                if (totalCount > 0) {
                  ElMessage.info(`正在翻译: ${processedCount}/${totalCount}`);
                }
              });
            } else {
              // 所有单词都有释义，直接导入
              wordsStore.addAndUpdateWords(uniqueWords).then(() => {
                scrollToBottom()
                ElMessage.success(`成功导入${uniqueWords.length}个单词`);
              });
            }
          } else {
            ElMessage.warning('没有新单词需要导入');
          }
        } catch (error) {
          console.error(error);
          ElMessage.error('导入失败，请检查文件格式');
        }
      };
      reader.readAsText(file); // 读取文件内容
    }
  };
  fileInput.click(); // 触发文件选择
};


/**
 * 通过txt批量导入单词
 */
const importTextWords = () => {
// 创建文件输入元素
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.txt,.csv'; // 限制文件类型
  fileInput.onchange = async (event) => {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (e) => {
        showMainWindow();
        try {
          const content = e.target?.result as string;
          const wordList = parseFileContent(content); // 解析文件内容

          if (wordList.length > 0) {
            // 校验导入的单词数据
            const validatedWords = wordList.filter(word => {
              // 校验必填字段
              return typeof word.text === 'string' && word.text.trim() !== '';
            });

            if (validatedWords.length === 0) {
              ElMessage.warning('文件中没有有效的单词');
              return;
            }

            // 去重：基于word.text属性
            const uniqueWords = validatedWords.filter((importedWord) => {
              return !wordsStore.words.some((existingWord) => existingWord.text === importedWord.text);
            });

            if (uniqueWords.length === 0) {
              ElMessage.warning('没有新单词需要导入');
              return;
            }

            const target = await askImportTarget(uniqueWords.length)
            if (!target || !await switchToImportTarget(target)) return

            // 检查是否有需要翻译的单词（没有释义或发音的）
            const wordsNeedingTranslation = uniqueWords.filter(word => !word.explains || !word.pronunciation);
            const wordsWithExplains = uniqueWords.filter(word => !!word.explains && !!word.pronunciation);

            if (wordsNeedingTranslation.length > 0) {
              ElMessage.info(`检测到${wordsNeedingTranslation.length}个单词需要翻译，正在翻译中...`);

              // 先添加已有释义的单词
              if (wordsWithExplains.length > 0) {
                wordsStore.addAndUpdateWords(wordsWithExplains).then(() => {
                  scrollToBottom();
                });
              }

              // 使用公共的批量翻译和添加方法
              const wordsToTranslate = wordsNeedingTranslation.map(word => word.text);
              batchTranslateAndAddWords(wordsToTranslate, (processedCount, totalCount) => {
                if (totalCount > 0) {
                  ElMessage.info(`正在翻译: ${processedCount}/${totalCount}`);
                }
              });
            } else {
              // 所有单词都有释义和发音，直接导入
              wordsStore.addAndUpdateWords(uniqueWords).then(() => {
                scrollToBottom();
                ElMessage.success(`成功导入${uniqueWords.length}个单词`);
              });
            }
          } else {
            ElMessage.warning('文件内容为空或格式不正确');
          }
        } catch (error) {
          console.error(error);
          ElMessage.error('导入失败，请检查文件格式');
        }
      };
      reader.readAsText(file); // 读取文件内容
    }
  };
  fileInput.click(); // 触发文件选择
}


/**
 * 导出单词到txt文件
 */
const exportTextWords = () => {
  if (wordsStore.count === 0) {
    ElMessage.warning('没有单词可导出');
    return;
  }


  // 过滤为指定属性
  // 将单词列表转换为字符串 (单词,释义 格式)
  // , ${word.pronunciation} 发音地址,先不对外导出了,key泄露了
  const content = filterWordsForTextExport(showFilteredWords.value);


  // 创建Blob对象
  const blob = new Blob([content], {type: 'text/plain;charset=utf-8'});

  // 创建下载链接
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'words_export.txt'; // 文件名
  link.style.display = 'none';

  // 触发下载
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  ElMessage.success('导出成功');
}


/**
 * 导出为 Anki 可导入的两列 CSV（Front / Back）
 */
const exportAnkiWords = () => {
  if (wordsStore.count === 0) {
    ElMessage.warning('没有单词可导出');
    return;
  }

  const content = filterWordsForAnkiCsv(showFilteredWords.value);
  const blob = new Blob([content], {type: 'text/csv;charset=utf-8'});

  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'words_anki.csv';
  link.style.display = 'none';

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  ElMessage.success('已导出，可在 Anki 中按 Front / Back 两列导入');
}


// 是否直接显示或隐藏全部释义（-1 原状态/单卡控制，1显示全部，0 隐藏全部）
const showExplained = ref(-1)
// 单独控制当前的卡片释义
// const hiddenExplain = ref('')
/**
 * 显示/隐藏全部释义合并开关：1 显示全部 ↔ 0 隐藏全部（-1 为单卡控制态，点击后归入显示全部）
 */
const toggleExplained = () => {
  showExplained.value = showExplained.value === 1 ? 0 : 1
}

/**
 * 截图翻译 - 快速识别图片中的文字并添加
 */
const startScreenCapture = async () => withMainWindowRestore(async () => {
  console.log('[截图添加] 开始截图识别流程');
  try {
    // 先隐藏弹窗（如果之前打开过），确保截图时界面干净
    ocrDialogVisible.value = false

    // 隐藏主窗口，确保截图时不会截到插件界面
    hideMainWindow();

    // 调用截图翻译
    const result = await ocrTranslateMultiPlatform();

    // 截图完成后，显示弹窗并更新状态
    // 重置状态
    ocrLoading.value = false
    ocrError.value = ''
    ocrOriginalText.value = ''
    ocrWords.value = []
    ocrSelectedWords.value = []
    selectAllWords.value = false

    console.log('[截图添加] OCR识别结果:', result);

    if (result.errorCode !== '0') {
      // 显示具体的错误信息（如果有）
      if (result.errorMessage) {
        ocrError.value = result.errorMessage;
      } else {
        ocrError.value = '识别失败，请检查OCR配置或重试';
      }
      ocrDialogVisible.value = true
      return;
    }

    if (!result.resRegions || result.resRegions.length === 0) {
      ocrError.value = '未能识别到文字，请重试'
      ocrDialogVisible.value = true
      return;
    }

    // 提取所有识别到的文本
    const profile = getActiveProfile();
    const allTexts: string[] = [];
    const allWords: string[] = [];

    result.resRegions.forEach((region: any) => {
      const text = region.context || '';
      if (text.trim()) {
        allTexts.push(text.trim());
      }
      // 按当前词库语言提取候选词（拉丁/西里尔走 Unicode 正则，日语走分词器）
      const words = tokenize(text, getActiveProfile());
      words.forEach((word: string) => {
        // 过滤合理长度的单词，且必须包含至少一个字母/假名/西里尔字母
        if (word.length >= 2 && word.length <= 25 && /[\p{L}]/u.test(word)) {
          allWords.push(profile.caseInsensitive ? word.toLowerCase() : word);
        }
      });
    });

    // 去重并保持顺序
    const uniqueWords = [...new Set(allWords)];

    ocrOriginalText.value = allTexts.join('\n');
    ocrWords.value = uniqueWords;

    // 默认全选
    if (uniqueWords.length > 0) {
      ocrSelectedWords.value = [...uniqueWords];
      selectAllWords.value = true;
    }

    // 显示弹窗
    ocrDialogVisible.value = true

  } catch (error: any) {
    console.error('截图翻译失败:', error);
    ocrLoading.value = false;
    if (error.message && error.message.includes('每日免费')) {
      ocrError.value = error.message;
    } else {
      ocrError.value = '截图翻译失败: ' + (error.message || '未知错误');
    }
    ocrDialogVisible.value = true
  }
})

/**
 * 处理全选/取消全选
 */
const handleSelectAll = (val: boolean) => {
  if (val) {
    ocrSelectedWords.value = [...ocrWords.value];
  } else {
    ocrSelectedWords.value = [];
  }
}

/**
 * 确认添加选中的单词
 */
const confirmAddOcrWords = async () => {
  if (ocrSelectedWords.value.length === 0) {
    ElMessage.warning('请至少选择一个单词');
    return;
  }

  ocrDialogVisible.value = false;

  // 批量添加单词
  let addedCount = 0;
  let existCount = 0;
  let failCount = 0;

  for (const word of ocrSelectedWords.value) {
    const result = await addWord(word);
    if (result.success) {
      addedCount++;
    } else if (result.message && result.message.includes('已存在')) {
      existCount++;
    } else {
      failCount++;
    }
  }

  // 显示添加结果
  if (addedCount > 0) {
    ElMessage.success(`已加入 ${wordsStore.currentWordBank?.name || '默认词库'} · 今日待复习 +${addedCount}`);
  }
  if (existCount > 0) {
    ElMessage.info(`${existCount} 个单词已存在`);
  }
  if (failCount > 0) {
    ElMessage.warning(`${failCount} 个单词添加失败`);
  }
}

// ========== 拼写练习功能 ==========

/**
 * 跳转到拼写练习页面（携带筛选参数同步）
 */
function goToDictation() {
  const filterPattern = encodeURIComponent(currentFilter.value.pattern || '');
  const filterMinLen = currentFilter.value.minLength > 0 ? currentFilter.value.minLength : '';
  const filterMaxLen = currentFilter.value.maxLength > 0 ? currentFilter.value.maxLength : '';
  const filterSortBy = encodeURIComponent(currentFilter.value.sortBy || '');
  const filterSortAsc = currentFilter.value.sortAsc ? '1' : '0';
  router.push(`/dictation?listMode=${listMode.value}&pattern=${filterPattern}&minLen=${filterMinLen}&maxLen=${filterMaxLen}&sortBy=${filterSortBy}&sortAsc=${filterSortAsc}`);
}

const wordAiDialogVisible = ref(false)
const activeAiWord = ref<Word>()
const aiAssistantEnabled = useAiAssistantEnabled()
const quickAddVisible = ref(false)
const aiWordDialogVisible = ref(false)
const aiWordMode = ref<AiWordListMode>('generate')
const aiWordExistingWords = ref<string[]>([])
const aiWordScopeWords = ref<Word[]>([])
const aiWordScopeLabel = ref('')
const aiWordExplicitBankId = ref('')
const aiWordBankName = ref('')
const aiWordLanguageName = ref('英语')

function languageNameOf(code?: string): string {
  return languageOptions.find(lang => lang.code === (code || 'en'))?.nameZh || '英语'
}

function openWordAiFromQuickAdd(mode: AiWordListMode) {
  quickAddVisible.value = false
  aiWordExplicitBankId.value = ''
  aiWordBankName.value = wordsStore.currentWordBank?.name || ''
  aiWordLanguageName.value = languageNameOf(wordsStore.currentLanguage)
  openWordAiDialog(mode)
}

async function openWordAiForBank(bankId: string, mode: AiWordListMode) {
  const targetId = bankId || wordsStore.currentWordBankId
  const storedBank = await getWordBank(targetId)
  const bank = storedBank || (targetId === wordsStore.currentWordBankId && wordsStore.currentWordBank
    ? wordsStore.currentWordBank
    : null)
  if (!bank) {
    ElMessage.error('目标词库不存在，请先选择词库')
    return
  }
  aiWordExplicitBankId.value = targetId
  aiWordBankName.value = bank.name
  aiWordLanguageName.value = languageNameOf(bank.language)
  aiWordMode.value = mode
  aiWordExistingWords.value = bank.words.slice(0, 200).map(word => word.text)
  aiWordScopeWords.value = mode === 'fix' ? bank.words : []
  aiWordScopeLabel.value = `目标词库「${bank.name}」${bank.words.length} 词`
  wordBankSelectVisible.value = false
  wordBankManagerVisible.value = false
  aiWordDialogVisible.value = true
}

function openWordAiDialog(mode: AiWordListMode) {
  aiWordMode.value = mode
  if (mode === 'generate') {
    aiWordExistingWords.value = wordsStore.words.slice(0, 200).map(word => word.text)
    aiWordScopeWords.value = []
    aiWordScopeLabel.value = ''
  } else {
    const selected = wordsStore.words.filter(word => selectedWordIds.value.has(word._id))
    const scope = selected.length ? selected : showFilteredWords.value
    aiWordScopeWords.value = scope
    aiWordScopeLabel.value = selected.length
      ? `已选 ${selected.length} 词`
      : `当前筛选/列表 ${scope.length} 词`
  }
  aiWordDialogVisible.value = true
}

async function onAiWordListApply(payload: AiWordListApplyPayload) {
  const explicitBankId = aiWordExplicitBankId.value
  if (payload.mode === 'generate' && payload.entries?.length) {
    const newWords: Word[] = []
    let skipped = 0
    const targetBank = explicitBankId ? await getWordBank(explicitBankId) : null
    const targetTexts = new Set((targetBank?.words || []).map(word => word.text.trim().toLowerCase()))
    for (const entry of payload.entries) {
      const key = entry.text.trim().toLowerCase()
      const duplicate = explicitBankId ? targetTexts.has(key) : Boolean(wordsStore.findWord(entry.text))
      if (duplicate) {
        skipped++
        continue
      }
      targetTexts.add(key)
      newWords.push(getInitWord(entry.text, entry.explains, '', '', entry.phonetic || '', entry.examples))
    }
    if (!newWords.length) {
      ElMessage.info(skipped ? '生成的单词都已在目标词库中' : '没有可添加的单词')
      return
    }
    const saved = explicitBankId
      ? await wordsStore.addAndUpdateWordsToBank(explicitBankId, newWords)
      : await wordsStore.addAndUpdateWords(newWords)
    if (!saved) {
      ElMessage.error('保存失败，请重试')
      return
    }
    if (!explicitBankId) wordsStore.setLastAddedWordText(newWords[newWords.length - 1].text)
    const addedBankName = targetBank?.name || aiWordBankName.value
    aiWordExplicitBankId.value = ''
    if (explicitBankId) void loadCustomWordBanks()
    ElMessage.success(explicitBankId
      ? `已添加 ${newWords.length} 个词条到「${addedBankName}」${skipped ? `，跳过 ${skipped} 个已存在` : ''}`
      : `已添加 ${newWords.length} 个 AI 单词${skipped ? `，跳过 ${skipped} 个已存在` : ''}`)
    return
  }
  if (payload.mode === 'fix' && payload.fixed?.length) {
    const byId = new Map(aiWordScopeWords.value.map(word => [word._id, word]))
    const updated: Word[] = []
    for (const entry of payload.fixed) {
      const original = entry._id ? byId.get(entry._id) : undefined
      if (!original) continue
      const next: Word = {
        ...original,
        text: entry.text || original.text,
        explains: entry.explains || original.explains,
        phonetic: entry.phonetic ?? original.phonetic,
        ...(entry.examples?.length ? { examples: entry.examples } : {}),
      }
      const changed = next.text !== original.text
        || next.explains !== original.explains
        || String(next.phonetic || '') !== String(original.phonetic || '')
        || JSON.stringify(next.examples || []) !== JSON.stringify(original.examples || [])
      if (changed) updated.push(next)
    }
    if (!updated.length) {
      ElMessage.info('没有需要修正的词条')
      return
    }
    const saved = explicitBankId
      ? await wordsStore.addAndUpdateWordsToBank(explicitBankId, updated)
      : await wordsStore.addAndUpdateWords(updated)
    if (!saved) {
      ElMessage.error('保存失败，请重试')
      return
    }
    aiWordExplicitBankId.value = ''
    if (explicitBankId) void loadCustomWordBanks()
    ElMessage.success(`已修正 ${updated.length} 个词条`)
  }
}

function openAiTutor(wordId: string) {
  const target = wordsStore.words.find(item => item._id === wordId)
  if (!target) return
  activeAiWord.value = target
  wordAiDialogVisible.value = true
  showMainWindow()
  focusWindow?.blur?.()
}

function openAiModelSettings() {
  wordAiDialogVisible.value = false
  uiStore.openSettingsDrawer('apikey')
}

// 当新数据更新时 自动滚动到单词处  放到最后
// 监听 Store 中的 lastAddedWordText 状态
watch(() => wordsStore.lastAddedWordText, (wordText) => {
  if (wordText) {
    log.i("数据更新，滚动到此单词处:", wordText);
    nextTick(() => {  // 等待 DOM 更新
      // 添加延时确保虚拟滚动器已渲染完成
      setTimeout(() => {
        scrollToWordByText(wordText)  // 调用组件内的滚动方法
        // 清空状态，避免重复触发
        // 延迟清空状态，确保滚动执行完成
        setTimeout(() => {
          wordsStore.setLastAddedWordText('')
        }, 100)
      }, 150) // 添加150ms延时，确保 DynamicScroller 完成内部布局计算
    })
  }
  log.i("清空滚动更新单词", wordText);
}, {immediate: true})

// ========== 首次启动引导浮层 ==========
const ONBOARDED_KEY = 'slowlyrecord-onboarded'
const showOnboarding = ref(false)

onMounted(async () => {
  // 从其它路由返回：接管仍存活的专注窗口，恢复父窗口侧的锁定/贴边同步；
  // 窗口已在别处关闭时清掉残留引用与计数
  if (focusWindow) {
    if (focusWindow.isDestroyed?.()) {
      updateFocusWindowRef(null);
      resyncFocusWindowCount('word', 0);
    } else {
      startFocusModeSync(wordsStore.focusMode?.alwaysOnTop ?? true, wordsStore.focusMode?.edgeStickEnabled ?? true);
      setTimeout(() => setupEdgeStick(), 300);
    }
  }

  // 首屏 listWords 完成前不把初始 count/forgetCount=0 当成空词库或复习完成
  try {
    if (wordsStore.words.length === 0) await wordsStore.listWords()
  } finally {
    listViewReady.value = true
  }

  // 静态词库页深链：直接展示导入预览并预选词库，不显示首启引导
  if (applyBuiltinDeepLink()) return

  // 已引导过或词库已有数据 → 不再显示引导
  let onboarded = false
  try {
    onboarded = localStorage.getItem(ONBOARDED_KEY) === '1'
  } catch { /* ignore */ }

  if (!onboarded) {
    if (wordsStore.count === 0) {
      showOnboarding.value = true
      return
    }
    // 老用户（标记上线前就有词库数据）：补写标记，切到空词库或换端同步未完成的瞬间不再误弹
    try {
      localStorage.setItem(ONBOARDED_KEY, '1')
    } catch { /* ignore */ }
  }
})

function onOnboardingFinish(payload?: { imported?: boolean }) {
  try {
    localStorage.setItem(ONBOARDED_KEY, '1')
  } catch { /* ignore */ }
  showOnboarding.value = false
  // 导入成功：回到待复习列表，并给一次性轻提示引导第一次复习（认识/不认识即完成一次复习）
  if (payload?.imported) {
    listMode.value = 0
    ElMessage.success('点击单词卡片上的「认识 / 不认识」即可开始，先来 5 个')
  }
}
</script>

<style lang="scss">
.word-list-loading {
  min-height: 160px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--utools-text-secondary);
  font-size: 14px;
}
// 词库导入下拉菜单高度限制 - 全局样式
.wordbank-import-dropdown {
  max-height: 140px !important;

  .el-select-dropdown__wrap {
    max-height: 140px !important;
  }

  .el-select-dropdown__list {
    max-height: 140px !important;
  }
}

/* 底部「快速添加」气泡：内容 teleport 到 body，需用全局样式 */
.quick-add-body {
  display: flex;
  gap: 8px;
}

.quick-add-ai {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--utools-border-divider);
}

.quick-add-ai-label {
  font-size: 11px;
  color: var(--utools-text-tertiary);
  margin-right: 2px;
}
</style>

<style scoped lang="scss">

/* 空白态 / 今日复习完成态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 48px 16px;
  color: var(--utools-text-secondary);

  .empty-tip {
    margin: 0;
    font-size: 14px;
  }

  .empty-tip-secondary {
    font-size: 12px;
    color: var(--utools-text-tertiary);
  }

  /* 每日目标设置（复习完成态入口） */
  .goal-setting {
    display: flex;
    align-items: center;
    gap: 8px;

    .goal-label {
      font-size: 13px;
      color: var(--utools-text-secondary);
    }

    .goal-select {
      width: 92px;
    }

    .goal-progress-text {
      font-size: 12px;
      color: var(--utools-text-tertiary);

      &.goal-reached {
        color: var(--utools-primary);
        font-weight: 600;
      }
    }
  }

  /* 空态收集路径卡片：体验词库为主入口，其余为次级路径 */
  .guide-cards {
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 420px;
    max-width: 92%;
  }

  .guide-card {
    display: flex;
    align-items: center;
    gap: 12px;
    background: var(--utools-bg-card);
    border: 1px solid var(--utools-border-divider);
    border-radius: 10px;
    padding: 14px 16px;
    cursor: pointer;
    text-align: left;
    transition: border-color 0.2s, background 0.2s;

    &:hover {
      border-color: var(--utools-primary);
      background: var(--utools-bg-hover);
    }

    .g-icon {
      font-size: 26px;
      flex: none;
    }

    .g-title {
      font-size: 14px;
      font-weight: 600;
      color: var(--utools-text-primary);
    }

    .g-desc {
      font-size: 12px;
      color: var(--utools-text-tertiary);
      margin-top: 2px;
    }
  }

  /* 空态主推卡：整卡主色填充，与次级入口形成明显层级 */
  .guide-card.guide-card-primary {
    border-color: var(--utools-primary);
    background: var(--utools-primary);
    color: var(--utools-text-inverse);
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.14);

    .g-title { color: var(--utools-text-inverse); }
    .g-desc { color: var(--utools-text-inverse); opacity: 0.82; }

    &:hover {
      border-color: var(--utools-primary-hover);
      background: var(--utools-primary-hover);
    }
  }

  .guide-card .g-cta {
    flex: none;
    margin-left: auto;
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--utools-primary-light);
    color: var(--utools-primary);
    font-size: 12px;
    font-weight: 700;
    white-space: nowrap;
  }

  .guide-card.guide-card-primary .g-cta {
    background: rgba(255, 255, 255, 0.18);
    color: var(--utools-text-inverse);
  }

  /* 体验卡是原生 button：重置 UA 样式保持卡片视觉，导入中禁用并给出反馈 */
  button.guide-card {
    appearance: none;
    font-family: inherit;
    font-size: inherit;
    text-align: left;
    width: 100%;

    &:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
  }

  .empty-actions {
    display: flex;
    gap: 8px;
  }

  .empty-add {
    display: flex;
    gap: 8px;
    width: 340px;
    max-width: 90%;
  }
}

.input-above-button {
  position: absolute;
  top: 0;
  right: 84%;
  width: 200px;
}


.home_footer {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background-color: var(--utools-bg-card);
  border-radius: 0;
  height: 55px;
  border-top: 1px solid var(--utools-border-divider);
  padding: 0 12px;
  box-sizing: border-box;
  color: var(--utools-text-primary);

  /* 左侧区域 */
  > div:first-child {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  /* 右侧图标区域 */
  > div:last-child {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .iconfont {
    font-size: 20px;
    padding: 6px;
    border-radius: 6px;
    transition: background-color 0.2s, color 0.2s;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    vertical-align: middle;

    &:hover {
      background-color: var(--utools-bg-hover);
    }
  }

  /* 底部右侧功能图标（el-icon），与 .iconfont 风格一致、统一尺寸对齐 */
  .footer-icon {
    padding: 6px;
    border-radius: 6px;
    transition: background-color 0.2s, color 0.2s;
    cursor: pointer;

    &:hover {
      background-color: var(--utools-bg-hover);
    }
  }

  .filter-active {
    color: var(--utools-primary);
    background-color: var(--utools-bg-hover);
    border-radius: 6px;
  }

  .remembered-highlight {
    color: var(--utools-danger);
    cursor: pointer;
  }

  .focus-mode-active {
    color: var(--utools-primary);
    font-weight: bold;
  }

  .disabled {
    opacity: 0.5;
    pointer-events: none;

    i {
      color: var(--utools-text-disabled);
    }
  }
}

// 截图翻译对话框样式
.ocr-loading,
.ocr-error,
.ocr-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 40px 20px;
  color: var(--utools-text-secondary);
  font-size: 14px;

  .el-icon {
    font-size: 20px;
  }
}

.ocr-error {
  color: var(--utools-danger);
}

.ocr-empty {
  color: var(--utools-text-tertiary);
}

.ocr-content {
  max-height: 400px;
  overflow-y: auto;
}

.ocr-section {
  margin-bottom: 16px;

  .section-title {
    font-weight: bold;
    margin-bottom: 8px;
    color: var(--utools-text-primary);
    display: flex;
    align-items: center;
    justify-content: space-between;

    .el-checkbox {
      font-weight: normal;
    }
  }

  .ocr-text {
    background-color: var(--utools-bg-tertiary);
    padding: 12px;
    border-radius: 4px;
    font-size: 14px;
    line-height: 1.6;
    color: var(--utools-text-secondary);
    max-height: 120px;
    overflow-y: auto;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .word-list {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;

    .el-checkbox-group {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .el-checkbox {
      margin: 0;
    }
  }
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

// 单词页根节点成 flex 容器，让 .words-cards-wrapper 的 flex:1 高度链成立（否则内容撑高、外层出现滚动条）
.words-page {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.words-cards-wrapper {
  width: 100%;
  /* 默认 content-box 时 width:100% + 左右 4px padding 会向右溢出 8px，导致左侧留白比右侧大 */
  box-sizing: border-box;
  /* 不用 100vh：页面缩放(zoom>1)时视口单位不随缩放补偿会导致高度溢出，改用 flex 填满 el-main 剩余空间 */
  flex: 1;
  min-height: 0;
  /* 底部让位 fixed 的 home_footer（55px + 1px 边框）：不透明时最后一行会被实底盖住 */
  padding: 4px 4px 60px;
  background-color: var(--utools-bg-secondary);
  border-radius: 0;
  overflow: hidden;

  .scroller {
    width: 100% !important;
    height: 100% !important;
    padding: 0;
    margin: 0;
  }

  /* 一个虚拟项 = 一行卡片；行内 flex 拉伸等高，行高由 DynamicScroller 实测 */
  .word-row {
    display: flex;
    align-items: stretch;
    gap: 8px;
    /* 下内边距当行间距：padding 计入行高，测量时不会把下一行叠上来 */
    padding: 0 4px 10px;
    box-sizing: border-box;

    .batch-item-wrap {
      flex: 0 0 calc((100% - (var(--cols) - 1) * 8px) / var(--cols));
      min-width: 0;
      display: flex;
    }

    .list-item {
      width: 100%;
      flex: 1;
      margin: 0;
      /* 全局 .list-item 有 max-height:175px（其他页面共用），这里放开让例句撑开高度 */
      max-height: none;
    }
  }
}

/* 隐藏滚动条 */
.scroller::-webkit-scrollbar {
  width: 0;
  height: 0;
}

.scroller {
  scrollbar-width: none;
  -ms-overflow-style: none;
}

// 词库选择对话框样式
.import-ai-tools {
  margin-top: 14px;
  padding: 12px;
  border: 1px solid var(--utools-border-primary);
  border-radius: 8px;
  background: var(--utools-bg-card);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.import-ai-copy { display: flex; flex-direction: column; gap: 4px; }
.import-ai-copy strong { color: var(--utools-text-primary); font-size: 13px; }
.import-ai-copy span { color: var(--utools-text-secondary); font-size: 12px; line-height: 1.5; }
.import-ai-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.import-ai-actions .el-button + .el-button { margin-left: 0; }

.wordbank-select-content {
  padding: 10px 0;

  .wordbank-lang-select {
    width: 100%;
    margin-bottom: 14px;
  }

  .wordbank-radio-group {
    display: flex;
    flex-direction: column;
    flex-wrap: nowrap; // el-radio-group 默认 wrap，限高后会把选项挤成多列
    gap: 12px;
    width: 100%;
    // 内置词库多（英文 30+ 个）时列表会把「确认导入」顶出可视区，限高内滚动
    max-height: 320px;
    overflow-y: auto;
    padding-right: 4px;

    .wordbank-radio {
      flex-shrink: 0; // 限高滚动后不被 flex 压扁
      margin: 0;
      padding: 12px 16px;
      border-radius: 8px;

      :deep(.el-radio__label) {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 14px;
      }

      .cached-tag {
        font-size: 12px;
        color: var(--utools-success);
        background: var(--utools-success-light);
        padding: 2px 6px;
        border-radius: 4px;
      }
    }

    .examples-option {
      margin-top: 14px;
      padding: 10px 12px;
      border: 1px solid var(--utools-border);
      border-radius: 6px;
      font-size: 13px;
      color: var(--utools-text-secondary);
    }
  }
}

// 缓存状态小圆点
.cached-dot-inline {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--utools-success);
  margin-left: 4px;
}

// 当前词库名称样式
.current-bank-name {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  color: var(--utools-primary);
  font-weight: 500;
  padding: 2px 8px;
  border-radius: 4px;
  transition: all 0.2s;

  &:hover {
    background: var(--utools-primary-light);
  }

  i {
    font-size: 14px;
  }
}

// 词库管理对话框样式
.wordbank-manager-content {
  .wordbank-list {
    max-height: 300px;
    overflow-y: auto;

    .wordbank-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 16px;
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.2s;
      margin-bottom: 8px;

      &:hover {
        background: var(--utools-bg-secondary);
      }

      &.active {
        background: var(--utools-primary-light);
        border-left: 3px solid var(--utools-primary);

        .wordbank-name {
          color: var(--utools-primary);
          font-weight: 500;
        }
      }

      .wordbank-info {
        display: flex;
        align-items: center;
        gap: 12px;
        flex: 1;

        .wordbank-name {
          font-size: 15px;
        }

        .wordbank-count {
          font-size: 13px;
          color: var(--utools-text-secondary);
        }
      }

      .wordbank-actions {
        display: flex;
        align-items: center;
        flex-shrink: 0;
      }
    }
  }

  .wordbank-actions-footer {
    display: flex;
    justify-content: center;
    padding-top: 10px;
  }
}

// 新建词库对话框样式
.create-wordbank-content {
  padding: 10px 0;
}

// 跨功能引导提示条
.cross-tip {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--utools-bg-card);
  border: 1px solid var(--utools-border-divider);
  font-size: 13px;
  color: var(--utools-text-secondary);

  .tip-close {
    margin-left: auto;
    cursor: pointer;
    color: var(--utools-text-tertiary);
    &:hover {
      color: var(--utools-text-primary);
    }
  }
}

/* ========== 批量选择 / 移动 / 删除 ========== */
.batch-item-wrap {
  position: relative;
}

.batch-hit {
  position: absolute;
  inset: 0;
  z-index: 5;
  border-radius: inherit;
  cursor: pointer;
  background: transparent;
}

.batch-check {
  position: absolute;
  top: 10px;
  right: 10px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px solid var(--utools-border-divider);
  background: var(--utools-bg-card);
  color: #fff;
  font-size: 13px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;

  &.checked {
    background: var(--utools-primary);
    border-color: var(--utools-primary);
  }
}

.batch-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 55px;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 12px;
  background: var(--utools-bg-card);
  border-top: 1px solid var(--utools-border-divider);
  box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.06);
  color: var(--utools-text-primary);
  box-sizing: border-box;

  .batch-info {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    white-space: nowrap;
  }

  .batch-mode-label {
    font-weight: 600;
  }

  .batch-count {
    color: var(--utools-text-secondary);
  }

  .batch-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .batch-bank-select {
    width: 140px;
  }
}
</style>
