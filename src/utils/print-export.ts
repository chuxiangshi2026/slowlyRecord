export type PrintWatermarkMode = 'none' | 'footer' | 'full'

export interface PrintDocumentOptions {
  title: string
  bodyHtml: string
  /**
   * 水印模式：
   * - footer：每页低透明度页脚标识（个人导出默认）
   * - full：每页平铺低透明度水印（内置示例/分享/公开内容强制）
   * - none：无标识
   * 兼容 boolean：true=full，false=none。
   */
  watermark?: PrintWatermarkMode | boolean
  watermarkText?: string
  /** 页脚标识文案；默认自动生成「慢记 SlowRecap · 导出日期 YYYY-MM-DD」 */
  footerText?: string
  /** 便于测试固定导出日期 */
  exportDate?: string
  extraCss?: string
  landscape?: boolean
}

export function escapePrintHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function watermarkDataUri(text: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="280" height="180">`
    + `<text x="50%" y="50%" fill="#52796f" fill-opacity="0.09" font-size="16" font-family="sans-serif" text-anchor="middle" dominant-baseline="middle" transform="rotate(-28 140 90)">${escapeXml(text)}</text>`
    + `</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

const BASE_PRINT_CSS = `
* { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  color: #1f2937;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  font-size: 12pt;
  line-height: 1.55;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
h1 { margin: 0 0 8px; font-size: 20pt; }
h2 { margin: 18px 0 8px; font-size: 15pt; }
h3 { margin: 14px 0 6px; font-size: 13pt; }
p { margin: 4px 0; }
.sr-meta { color: #6b7280; font-size: 10pt; }
.sr-table { width: 100%; border-collapse: collapse; margin-top: 10px; }
.sr-table th, .sr-table td { border: 1px solid #d1d5db; padding: 6px 8px; text-align: left; vertical-align: top; font-size: 10.5pt; }
.sr-table th { background: #eef4ef; font-weight: 600; }
.watermark-layer {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 9999;
  background-image: var(--sr-watermark);
  background-repeat: repeat;
  background-size: 280px 180px;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.print-footer-mark {
  position: fixed;
  right: 0;
  bottom: 0;
  z-index: 9999;
  font-size: 8pt;
  color: #52796f;
  opacity: 0.45;
  letter-spacing: 0.02em;
  pointer-events: none;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
@media print {
  .watermark-layer,
  .print-footer-mark { display: block; }
}
`

function resolveWatermarkMode(value: PrintDocumentOptions['watermark']): PrintWatermarkMode {
  if (value === undefined) return 'footer'
  if (typeof value === 'boolean') return value ? 'full' : 'none'
  return value
}

function formatExportDate(input?: string): string {
  if (input && input.trim()) return input.trim()
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function buildPrintDocumentHtml(options: PrintDocumentOptions): string {
  const mode = resolveWatermarkMode(options.watermark)
  const watermarkText = (options.watermarkText || '慢记 SlowRecap').trim() || '慢记 SlowRecap'
  const footerText = (options.footerText || `慢记 SlowRecap · ${formatExportDate(options.exportDate)}`).trim()
  const pageSize = options.landscape ? 'A4 landscape' : 'A4'
  const watermarkStyle = mode === 'full'
    ? `.watermark-layer { --sr-watermark: url("${watermarkDataUri(watermarkText)}"); }`
    : ''
  return [
    '<!DOCTYPE html>',
    '<html lang="zh-CN">',
    '<head>',
    '<meta charset="utf-8">',
    `<title>${escapePrintHtml(options.title)}</title>`,
    '<style>',
    `@page { size: ${pageSize}; margin: 14mm; }`,
    BASE_PRINT_CSS,
    watermarkStyle,
    options.extraCss || '',
    '</style>',
    '</head>',
    '<body>',
    mode === 'full' ? '<div class="watermark-layer" aria-hidden="true"></div>' : '',
    mode === 'footer' ? `<div class="print-footer-mark" aria-hidden="true">${escapePrintHtml(footerText)}</div>` : '',
    options.bodyHtml || '',
    '</body>',
    '</html>',
  ].join('\n')
}

/**
 * 通过隐藏 iframe 打开系统打印：用户可选择「另存为 PDF」。
 * 不依赖额外 PDF 库，Web / Electron / uTools 通用。
 */
export function printHtmlDocument(options: PrintDocumentOptions): Promise<void> {
  if (typeof document === 'undefined') return Promise.reject(new Error('当前环境不支持打印导出'))
  const html = buildPrintDocumentHtml(options)
  return new Promise<void>((resolve, reject) => {
    const iframe = document.createElement('iframe')
    iframe.setAttribute('aria-hidden', 'true')
    iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
    let settled = false
    const finish = (error?: Error) => {
      if (settled) return
      settled = true
      setTimeout(() => iframe.remove(), 1000)
      if (error) reject(error)
      else resolve()
    }
    iframe.onload = () => {
      try {
        const win = iframe.contentWindow
        if (!win) {
          finish(new Error('无法创建打印窗口'))
          return
        }
        win.focus()
        win.print()
        finish()
      } catch (error) {
        finish(error instanceof Error ? error : new Error('打印失败'))
      }
    }
    iframe.onerror = () => finish(new Error('打印文档加载失败'))
    iframe.srcdoc = html
    document.body.appendChild(iframe)
  })
}
