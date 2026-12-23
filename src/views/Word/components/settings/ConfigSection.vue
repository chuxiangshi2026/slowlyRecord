<template>
  <div class="content">
    <div class="config-buttons">
      <el-button type="primary" @click="exportConfig" :icon="Download">导出配置</el-button>
      <el-button type="success" @click="triggerImport" :icon="Upload">导入配置</el-button>
      <input
        type="file"
        ref="fileInput"
        style="display: none"
        accept=".json"
        @change="handleFileImport"
      />
    </div>
    <p class="config-hint">导出配置保存翻译、OCR、AI 模型选择等个人设置，不含 API 密钥；密钥在本机以加密形式存储。</p>

    <el-divider class="backup-divider">完整备份（换机迁移）</el-divider>
    <div class="config-buttons">
      <el-button type="primary" @click="exportBackup" :icon="Download" :loading="exportingBackup">导出完整备份</el-button>
      <el-button type="success" @click="triggerBackupImport" :icon="Upload" :loading="importingBackup">导入完整备份</el-button>
      <input
        type="file"
        ref="backupFileInput"
        style="display: none"
        accept=".json"
        @change="handleBackupImport"
      />
    </div>
    <p class="config-hint">
      包含全部学习数据{{ storeLocalOnly ? '与本机图片/外置词典' : '' }}：词库与复习进度、句子、记忆宫殿、数字/字母映射、设置等，可用于换机原样迁移
    </p>
  </div>
</template>

<script setup lang="ts">
import {ref} from 'vue'
import {useWordsStore} from "@/stores/words.ts";
import type {OcrPlatform, TranslationPlatform} from "@/types/words";
import {getSetDb} from "@/utils/user-set-db-util.ts";
import {isStoreLocalOnly} from "@/adapters/local-bulk-store";
import {exportLocalBackupToFile, parseLocalBackup, applyLocalBackup} from "@/utils/local-backup";
import {trackEvent} from "@/utils/stats";
import {Download, Upload} from '@element-plus/icons-vue'
import {ElMessage, ElMessageBox} from 'element-plus'

const wordsStore = useWordsStore();
const storeLocalOnly = isStoreLocalOnly();

// 配置文件导入导出
const fileInput = ref<HTMLInputElement | null>(null)

// 导出配置
const exportConfig = () => {
  const userSet = getSetDb()
  if (!userSet) {
    ElMessage.warning('暂无配置可导出')
    return
  }

  const configData = {
    version: '1.0',
    exportTime: new Date().toISOString(),
    settings: {
      pluginStatus: userSet.pluginStatus,
      shortcutEnabled: userSet.shortcutEnabled,
      shortcutBindings: (userSet as { shortcutBindings?: Record<string, string> }).shortcutBindings ?? {},
      globalShortcutBindings: (userSet as { globalShortcutBindings?: Record<string, string> }).globalShortcutBindings ?? {},
      builtinFreeTranslate: userSet.builtinFreeTranslate ?? wordsStore.builtinFreeTranslate,
      translationPlatform: userSet.translationPlatform,
      ocrPlatform: userSet.ocrPlatform,
      aiProvider: userSet.aiProvider ?? '',
      aiModel: userSet.aiModel ?? '',
      translationModel: userSet.translationModel ?? '',
      ocrModel: userSet.ocrModel ?? '',
      memoryFirmness: userSet.memoryFirmness,
      mainWindowOpacity: userSet.mainWindowOpacity ?? 1.0,
      autoSpeak: userSet.autoSpeak ?? false,
      focusMode: userSet.focusMode || {},
      // 配置导出永不带密钥；密钥只经加密 user-set 文档或用户显式完整备份迁移
      keys: {},
      ocrKeys: {}
    }
  }

  const blob = new Blob([JSON.stringify(configData, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `slowlyRecord-config-${new Date().toISOString().split('T')[0]}.json`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)

  trackEvent('export', 'success', 'config');
  ElMessage.success('配置已导出')
}

// 触发文件选择
const triggerImport = () => {
  fileInput.value?.click()
}

// 处理文件导入
const handleFileImport = (event: Event) => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]

  if (!file) {
    return
  }

  const reader = new FileReader()
  reader.onload = (e) => {
    try {
      const content = e.target?.result as string
      const configData = JSON.parse(content)

      // 验证配置文件格式
      if (!configData.settings) {
        throw new Error('配置文件格式错误')
      }

      ElMessageBox.confirm(
        '导入配置将覆盖当前的非密钥设置；旧版配置文件中的密钥也会导入，是否继续？',
        '确认导入',
        {
          confirmButtonText: '确认导入',
          cancelButtonText: '取消',
          type: 'warning'
        }
      ).then(async () => {
        // 应用配置
        const settings = configData.settings
        let globalShortcutImportFailed = false

        // 更新 store
        if (settings.pluginStatus !== undefined) {
          wordsStore.setClosePlugin(settings.pluginStatus)
        }
        if (settings.shortcutEnabled !== undefined) {
          wordsStore.setShortcutEnabled(settings.shortcutEnabled)
        }
        if (settings.shortcutBindings !== undefined) {
          wordsStore.setShortcutBindings(settings.shortcutBindings)
        }
        if (settings.builtinFreeTranslate !== undefined) {
          wordsStore.setBuiltinFreeTranslate(Boolean(settings.builtinFreeTranslate))
        }
        if (settings.globalShortcutBindings !== undefined) {
          const result = await wordsStore.setGlobalShortcutBindings(settings.globalShortcutBindings)
          if (!result.ok) {
            globalShortcutImportFailed = true
            ElMessage.warning(result.message || '全局快捷键注册失败，已保留原配置')
          }
        }
        if (settings.translationPlatform) {
          wordsStore.setTranslationPlatform(settings.translationPlatform)
        }
        if (settings.ocrPlatform) {
          wordsStore.setOcrPlatform(settings.ocrPlatform)
        }
        if (settings.aiProvider !== undefined || settings.aiModel !== undefined) {
          wordsStore.setAiAssistantModel(settings.aiProvider || '', settings.aiModel || '')
        }
        if (settings.translationModel !== undefined) {
          wordsStore.setTranslationModel(settings.translationModel || '')
        }
        if (settings.ocrModel !== undefined) {
          wordsStore.setOcrModel(settings.ocrModel || '')
        }
        if (settings.memoryFirmness) {
          wordsStore.setMemoryFirmness(settings.memoryFirmness)
        }
        if (settings.mainWindowOpacity !== undefined) {
          wordsStore.setMainWindowOpacity(settings.mainWindowOpacity)
        }
        if (settings.autoSpeak !== undefined) {
          wordsStore.setAutoSpeak(settings.autoSpeak)
        }
        if (settings.focusMode) {
          wordsStore.setFocusMode(settings.focusMode)
        }

        // 更新 API Keys
        if (settings.keys) {
          Object.entries(settings.keys).forEach(([platform, keys]: [string, any]) => {
            if (keys.appkey !== undefined && keys.key !== undefined) {
              wordsStore.setApiKey(platform as TranslationPlatform, keys.appkey, keys.key, keys.baseUrl)
            }
          })
        }

        // 更新 OCR Keys
        if (settings.ocrKeys) {
          Object.entries(settings.ocrKeys).forEach(([platform, keys]: [string, any]) => {
            if (keys.appkey !== undefined && keys.key !== undefined) {
              wordsStore.setOcrApiKey(platform as OcrPlatform, keys.appkey, keys.key)
            }
          })
        }

        ElMessage.success(globalShortcutImportFailed ? '配置导入成功（全局快捷键注册失败，已保留原键位）' : '配置导入成功')
      }).catch(() => {
        // 用户取消
      })
    } catch (error) {
      ElMessage.error('配置文件解析失败，请检查文件格式')
      console.error('导入配置错误:', error)
    }

    // 清空 input 值，允许重复导入同一文件
    target.value = ''
  }

  reader.readAsText(file)
}

// ==================== 完整备份（全量数据换机迁移） ====================
const backupFileInput = ref<HTMLInputElement | null>(null)
const exportingBackup = ref(false)
const importingBackup = ref(false)

const exportBackup = async () => {
  if (exportingBackup.value) return
  exportingBackup.value = true
  try {
    const res = await exportLocalBackupToFile()
    trackEvent('export', 'success', 'backup');
    ElMessage.success(`备份已导出（${res.docs} 个文档${res.bulk ? `、${res.bulk} 项本机数据` : ''}）`)
  } catch (e) {
    console.error('导出完整备份失败:', e)
    ElMessage.error('导出完整备份失败，请重试')
  } finally {
    exportingBackup.value = false
  }
}

const triggerBackupImport = () => {
  backupFileInput.value?.click()
}

const handleBackupImport = (event: Event) => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  // 清空 input 值，允许重复选择同一文件
  target.value = ''
  if (!file) return

  const reader = new FileReader()
  reader.onload = async (e) => {
    let backup
    try {
      backup = parseLocalBackup(e.target?.result as string)
    } catch (err: any) {
      ElMessage.error(err?.message || '备份文件解析失败，请检查文件')
      return
    }

    try {
      await ElMessageBox.confirm(
        '导入将用备份覆盖本机同 ID 数据（备份之外的数据保留），完成后自动刷新页面，是否继续？',
        '确认导入完整备份',
        { confirmButtonText: '确认导入', cancelButtonText: '取消', type: 'warning' }
      )
    } catch {
      return
    }

    if (importingBackup.value) return
    importingBackup.value = true
    try {
      const res = await applyLocalBackup(backup)
      if (res.failedDocs > 0 || res.failedBulk > 0) {
        await ElMessageBox.alert(
          `已恢复 ${res.docs} 个文档，但有 ${res.failedDocs} 个文档、${res.failedBulk} 项本机图片/数据写入失败。请检查存储空间后重新导入备份。点击「确定」后刷新页面加载已恢复数据。`,
          '部分数据恢复失败',
          { confirmButtonText: '确定并刷新', type: 'error' }
        ).catch(() => {}).finally(() => location.reload())
        return
      }
      ElMessage.success(`已恢复 ${res.docs} 个文档${res.bulk ? `、${res.bulk} 项本机数据` : ''}，即将刷新页面`)
      setTimeout(() => location.reload(), 1000)
    } catch (err) {
      console.error('导入完整备份失败:', err)
      ElMessage.error('导入完整备份失败，请重试')
      importingBackup.value = false
    }
  }
  reader.readAsText(file)
}
</script>

<style scoped lang="scss">
.content {
  padding: 0 20px;
  color: var(--utools-text-secondary);
  font-size: 12px;
}

.config-buttons {
  display: flex;
  justify-content: center;
  gap: 16px;
  padding: 16px 0;

  :deep(.el-button--primary) {
    background-color: var(--utools-primary);
    border-color: var(--utools-primary);
    color: #fff;

    &:hover {
      background-color: var(--utools-primary-hover, var(--utools-primary));
      border-color: var(--utools-primary-hover, var(--utools-primary));
    }
  }

  :deep(.el-button--success) {
    background-color: var(--utools-success, #67c23a);
    border-color: var(--utools-success, #67c23a);
    color: #fff;

    &:hover {
      background-color: var(--utools-success-hover, #85ce61);
      border-color: var(--utools-success-hover, #85ce61);
    }
  }

  :deep(.el-button .el-icon) {
    color: inherit;
  }
}

.config-hint {
  text-align: center;
  color: var(--utools-text-tertiary);
  font-size: 12px;
  margin: 8px 0 0 0;
}

.backup-divider {
  margin: 20px 0 4px;

  :deep(.el-divider__text) {
    font-size: 12px;
    color: var(--utools-text-secondary);
  }
}
</style>
