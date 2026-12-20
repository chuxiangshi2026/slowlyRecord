/**
 * Web 构建后处理：把官网首页写入根路径 index.html。
 * Vite 将应用入口输出为 app.html；根路径留给官网首页，/home.html 保留兼容入口。
 *
 * 用法：
 *   node scripts/copy-web-home.cjs [distDir]   # 默认 dist-web
 */
const fs = require('fs')
const path = require('path')

function main() {
  const rootDir = path.resolve(__dirname, '..')
  const distDir = path.resolve(rootDir, process.argv[2] || 'dist-web')
  const appHtml = path.join(distDir, 'app.html')
  const homeHtml = path.join(rootDir, 'public/home.html')
  if (!fs.existsSync(appHtml)) {
    throw new Error(`[copy-web-home] 缺少 Web 应用入口：${appHtml}`)
  }
  if (!fs.existsSync(homeHtml)) {
    throw new Error(`[copy-web-home] 缺少官网首页：${homeHtml}`)
  }
  fs.writeFileSync(path.join(distDir, 'index.html'), fs.readFileSync(homeHtml))
  console.log('[copy-web-home] 官网首页已写入 dist-web/index.html（应用入口 app.html）')
}

try {
  main()
} catch (e) {
  console.error(e.message || e)
  process.exit(1)
}
