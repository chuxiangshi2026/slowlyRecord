<template>
  <div v-if="visible" class="debug-panel">
    <div class="debug-header" @click="toggleExpand">
      <span>调试日志 {{ logs.length }} 条</span>
      <div class="debug-actions">
        <button @click.stop="copyLogs" class="debug-btn">复制</button>
        <button @click.stop="clearLogs" class="debug-btn">清空</button>
        <button @click.stop="$emit('close')" class="debug-btn">关闭</button>
      </div>
    </div>
    <div v-if="expanded" class="debug-content">
      <div v-for="(log, index) in logs" :key="index" class="debug-line">
        <span class="debug-time">{{ log.time }}</span>
        <span class="debug-message">{{ log.message }}</span>
      </div>
    </div>
  </div>
  <!-- 调试入口已隐藏，可通过快捷键 Ctrl+Shift+D 打开 -->
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { getLocalErrors } from '@/utils/stats';

interface LogEntry {
  time: string;
  message: string;
}

const props = defineProps<{
  visible: boolean;
}>();

defineEmits<{
  open: [];
  close: [];
}>();

const expanded = ref(true);
const logs = ref<LogEntry[]>([]);

// 添加日志
function addLog(message: string) {
  const now = new Date();
  const time = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}.${now.getMilliseconds().toString().padStart(3, '0')}`;
  logs.value.unshift({ time, message });
  // 限制日志数量
  if (logs.value.length > 100) {
    logs.value = logs.value.slice(0, 100);
  }
}

// 清空日志
function clearLogs() {
  logs.value = [];
}

// 复制日志
function copyLogs() {
  const text = logs.value.map(l => `[${l.time}] ${l.message}`).join('\n');
  navigator.clipboard.writeText(text).then(() => {
    alert('日志已复制到剪贴板');
  });
}

// 切换展开
function toggleExpand() {
  expanded.value = !expanded.value;
}

// 暴露方法给父组件
defineExpose({
  addLog,
  clearLogs
});

// 捕获控制台日志
if (typeof window !== 'undefined') {
  // 注入本地错误日志（stats.ts 持久化环形缓冲，跨会话）：旧错误排在实时日志下方，新在前
  logs.value = logs.value.concat(
    getLocalErrors().map(e => ({
      time: new Date(e.ts).toLocaleString('zh-CN', { hour12: false }),
      message: `[错误:${e.source}] [${e.errorHash}] ${e.message}`,
    }))
  );

  const originalLog = console.log;
  const originalError = console.error;
  const originalWarn = console.warn;
  const originalInfo = console.info;

  // 白名单：任一前缀命中即记录
  const LOG_PREFIX_WHITELIST = ['[本地OCR]', '[启动耗时]'];

  // 安全序列化：对象可能含循环引用（如组件 vnode），不能让日志面板自身抛异常
  const safeStringify = (a: any): string => {
    if (typeof a !== 'object' || a === null) return String(a);
    try {
      return JSON.stringify(a);
    } catch {
      return Object.prototype.toString.call(a);
    }
  };

  const shouldCapture = (message: string): boolean =>
    LOG_PREFIX_WHITELIST.some(prefix => message.includes(prefix));

  console.log = function(...args: any[]) {
    originalLog.apply(console, args);
    const message = args.map(safeStringify).join(' ');
    if (shouldCapture(message)) {
      addLog(message);
    }
  };

  console.error = function(...args: any[]) {
    originalError.apply(console, args);
    const message = args.map(safeStringify).join(' ');
    if (shouldCapture(message)) {
      addLog('[ERROR] ' + message);
    }
  };

  console.warn = function(...args: any[]) {
    originalWarn.apply(console, args);
    const message = args.map(safeStringify).join(' ');
    if (shouldCapture(message)) {
      addLog('[WARN] ' + message);
    }
  };

  console.info = function(...args: any[]) {
    originalInfo.apply(console, args);
    const message = args.map(safeStringify).join(' ');
    if (shouldCapture(message)) {
      addLog(message);
    }
  };
}
</script>

<style scoped>
.debug-panel {
  position: fixed;
  bottom: 10px;
  right: 10px;
  width: 500px;
  max-height: 400px;
  background: rgba(0, 0, 0, 0.9);
  color: #0f0;
  font-family: 'Courier New', monospace;
  font-size: 12px;
  border-radius: 4px;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--utools-border-primary, #333);
}

.debug-header {
  padding: 8px 12px;
  background: rgba(0, 100, 0, 0.8);
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  user-select: none;
  color: #fff;
}

.debug-actions {
  display: flex;
  gap: 8px;
}

.debug-btn {
  background: rgba(255, 255, 255, 0.2);
  border: none;
  color: #fff;
  padding: 2px 8px;
  border-radius: 2px;
  cursor: pointer;
  font-size: 11px;
}

.debug-btn:hover {
  background: rgba(255, 255, 255, 0.3);
}

.debug-content {
  overflow-y: auto;
  padding: 8px;
  max-height: 350px;
}

.debug-line {
  margin-bottom: 4px;
  word-break: break-all;
}

.debug-time {
  color: #888;
  margin-right: 8px;
}

.debug-message {
  color: #0f0;
}

.debug-toggle {
  position: fixed;
  bottom: 10px;
  right: 10px;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: rgba(0, 100, 0, 0.8);
  border: none;
  color: white;
  font-size: 20px;
  cursor: pointer;
  z-index: 9999;
}

.debug-toggle:hover {
  background: rgba(0, 150, 0, 0.9);
}
</style>
