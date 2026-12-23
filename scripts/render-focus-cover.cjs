#!/usr/bin/env node
/**
 * 专注听词锁屏封面：按四套主题配色生成干净的纯色品牌几何卡（无山水/竹影/印章）。
 * 输出 mobile/src/static/focus-covers/<palette>.png，并覆盖默认 /static/focus-cover.jpg。
 * 重跑：node scripts/render-focus-cover.cjs
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'mobile', 'src', 'static', 'focus-covers');
const PALETTES = require(path.join(ROOT, 'mobile/src/data/theme-palettes.json')).THEME_PALETTES;

function coverSvg(item) {
  const c = item.dark;
  const accent = item.light.accent;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <rect width="512" height="512" fill="${item.light.primary}"/>
    <circle cx="430" cy="88" r="150" fill="${accent}" opacity="0.28"/>
    <circle cx="60" cy="470" r="120" fill="${item.light.primaryBg}" opacity="0.12"/>
    <g fill="none" stroke="#ffffff" stroke-linecap="round" opacity="0.72">
      <path d="M108 168 C158 128 214 142 256 112 S344 86 398 112" stroke-width="3" opacity="0.45"/>
      <circle cx="108" cy="168" r="8" fill="#ffffff" stroke="none"/>
      <circle cx="256" cy="112" r="11" fill="#ffffff" stroke="none"/>
      <circle cx="398" cy="112" r="8" fill="#ffffff" stroke="none"/>
    </g>
    <text x="256" y="286" text-anchor="middle" font-family="sans-serif" font-size="104" font-weight="700" fill="#ffffff" letter-spacing="10">慢记</text>
    <rect x="156" y="342" width="200" height="58" rx="29" fill="${item.light.card}"/>
    <text x="256" y="380" text-anchor="middle" font-family="sans-serif" font-size="26" font-weight="600" fill="${item.light.primary}">专注记忆</text>
  </svg>`;
}

async function launchBrowser(puppeteer) {
  const opts = { headless: true, timeout: 180000, args: ['--no-sandbox', '--disable-setuid-sandbox'] };
  try { return await puppeteer.launch(opts); } catch (error) {
    const cacheDir = path.join(process.env.HOME || '', '.cache', 'ms-playwright');
    if (fs.existsSync(cacheDir)) {
      for (const dir of fs.readdirSync(cacheDir)) {
        for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
          const executablePath = path.join(cacheDir, dir, sub);
          if (fs.existsSync(executablePath)) return puppeteer.launch({ ...opts, executablePath });
        }
      }
    }
    throw error;
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const puppeteer = require('puppeteer');
  const browser = await launchBrowser(puppeteer);
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 512, height: 512, deviceScaleFactor: 2 });
    for (const item of PALETTES) {
      await page.setContent(`<html><body style="margin:0;background:transparent">${coverSvg(item)}</body></html>`);
      await page.screenshot({ path: path.join(OUT_DIR, `${item.id}.png`), type: 'png', omitBackground: true });
      if (item.id === 'jade') {
        await page.screenshot({ path: path.join(ROOT, 'mobile/src/static/focus-cover.jpg'), type: 'jpeg', quality: 90 });
      }
      console.log('rendered cover', item.id);
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => { console.error(error); process.exit(1); });
