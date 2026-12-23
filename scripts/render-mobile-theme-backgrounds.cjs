#!/usr/bin/env node
/**
 * 玉绿纸感已停用古风页面壁纸，仅保留实色卡片变量并清理旧生成图。
 * 重跑：node scripts/render-mobile-theme-backgrounds.cjs
 */
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const cssFile = path.join(root, 'mobile', 'src', 'assets', 'theme-glass.css')
const legacyDir = path.join(root, 'mobile', 'src', 'static', 'theme-bg')

fs.writeFileSync(cssFile, 'page {\n  --sr-card-glass: #fcfEFB;\n}\n.theme-dark {\n  --sr-card-glass: #1e2522;\n}\n')
for (const file of ['landscape-light.jpg', 'landscape-dark.jpg', 'bamboo-light.jpg', 'bamboo-dark.jpg', 'clouds-light.jpg', 'clouds-dark.jpg']) {
  fs.rmSync(path.join(legacyDir, file), { force: true })
}
console.log('已更新实色卡片变量并清理旧古风壁纸')
