#!/usr/bin/env node
/**
 * 小程序专注模式「锁屏封面」预渲染：512×512，供 BackgroundAudioManager.coverImgUrl 使用。
 * 与 focus-bg.jpg 同一套视觉（深绿底 + 玉绿远山/月亮/竹影），但按方形重构图：
 * 锁屏/控制中心的缩略图只有几十像素，元素更少、对比更集中。
 *
 * 输出：mobile/src/static/focus-cover.jpg（2 倍图 1024×1024，q88）
 * 改动图形后重跑：node scripts/render-focus-cover.cjs
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'mobile', 'src', 'static', 'focus-cover.jpg');

const W = 512;
const H = 512;
const SCALE = 2;

const JADE = '#83c5a8';
const MOON = '#d8ecdc';

/** 远山：三层不规则山脊（曲线连峰，峰高与间距不均匀），越近越实 */
function mountains() {
  const layers = [
    {
      d: 'M0,368 Q22,348 44,340 Q66,332 78,344 Q96,318 114,322 Q132,326 146,300 Q158,278 172,290 '
        + 'Q188,308 206,332 Q224,352 242,344 Q266,332 288,348 Q310,364 330,356 Q352,342 370,352 '
        + 'Q388,362 404,340 Q420,316 438,324 Q456,332 470,300 Q482,274 496,288 Q506,300 512,308',
      top: 0.16, bottom: 0.05, blur: 1.6,
    },
    {
      d: 'M0,404 Q20,392 46,388 Q70,384 84,394 Q104,372 122,376 Q140,380 156,358 Q170,340 186,350 '
        + 'Q204,364 222,384 Q240,402 260,394 Q282,384 304,398 Q326,412 348,404 Q372,394 392,402 '
        + 'Q412,410 428,392 Q444,374 462,382 Q480,390 496,368 Q506,352 512,356',
      top: 0.27, bottom: 0.10, blur: 0.7,
    },
    {
      d: 'M0,462 Q24,452 48,448 Q72,444 92,452 Q112,434 132,438 Q152,442 168,428 Q184,414 200,424 '
        + 'Q220,436 242,450 Q264,462 286,454 Q308,446 330,458 Q352,470 374,460 Q396,450 416,458 '
        + 'Q436,466 454,450 Q472,434 490,442 Q502,448 512,446',
      top: 0.40, bottom: 0.22, blur: 0.2,
    },
  ];
  let defs = '<defs>';
  layers.forEach((m, i) => {
    defs += `<linearGradient id="m${i}" x1="0%" y1="0%" x2="0%" y2="100%">`
      + `<stop offset="0%" stop-color="${JADE}" stop-opacity="${m.top}"/>`
      + `<stop offset="100%" stop-color="${JADE}" stop-opacity="${m.bottom}"/>`
      + '</linearGradient>';
    defs += `<filter id="mb${i}" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${m.blur}"/></filter>`;
  });
  defs += '</defs>';
  let s = defs;
  layers.forEach((m, i) => {
    s += `<path d="${m.d} L512,512 L0,512 Z" fill="url(#m${i})" filter="url(#mb${i})"/>`;
  });
  return s;
}

/** 月亮：偏右上，带光晕与一圈细描边 */
function moon() {
  return `
  <defs>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${MOON}" stop-opacity="0.34"/>
      <stop offset="52%" stop-color="${MOON}" stop-opacity="0.10"/>
      <stop offset="100%" stop-color="${MOON}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="356" cy="148" r="176" fill="url(#glow)"/>
  <circle cx="356" cy="148" r="76" fill="${MOON}" fill-opacity="0.32"/>
  <circle cx="356" cy="148" r="76" fill="none" stroke="${MOON}" stroke-opacity="0.26" stroke-width="1.4"/>
  <g stroke="${JADE}" stroke-opacity="0.30" stroke-width="2" stroke-linecap="round" fill="none">
    <path d="M212,196 q8,-8 16,0 q8,-8 16,0"/>
    <path d="M262,224 q6,-6 12,0 q6,-6 12,0"/>
  </g>`;
}

/** 竹影：左侧两竿 + 竹叶，低透明度 */
function bamboo() {
  const stalk = (x, top, bottom, bend) => `
    <path d="M${x},${bottom} C${x + bend},${(bottom + top) / 2} ${x - bend},${top + 90} ${x + bend * 0.6},${top}"
      stroke="${JADE}" stroke-opacity="0.14" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
  let nodes = '';
  [176, 276, 376, 476, 576].forEach((y, i) => {
    nodes += `<path d="M34,${y} q8,3 16,0" stroke="${JADE}" stroke-opacity="0.10" stroke-width="1.6" fill="none"/>`;
    nodes += `<path d="M68,${y + 14} q8,3 16,0" stroke="${JADE}" stroke-opacity="0.10" stroke-width="1.6" fill="none"/>`;
  });
  const leaves = `
    <g stroke="${JADE}" stroke-opacity="0.12" stroke-width="1.6" fill="${JADE}" fill-opacity="0.05">
      <path d="M78,150 q28,-22 58,-16 q-26,18 -58,16z"/>
      <path d="M80,176 q32,-8 62,6 q-30,12 -62,-6z"/>
      <path d="M62,300 q24,-24 52,-22 q-22,20 -52,22z"/>
      <path d="M64,324 q30,-4 56,12 q-28,8 -56,-12z"/>
      <path d="M36,430 q-26,-16 -50,-10 q20,14 50,10z"/>
    </g>`;
  return `<g>
    ${stalk(46, 96, 512, 7)}
    ${stalk(76, 150, 512, -5)}
    ${nodes}
    ${leaves}
  </g>`;
}

/** 细边框 + 四角短线：小而稳的「装帧」感，缩略图下也不糊 */
function frame() {
  const m = 30;
  const len = 26;
  const corners = [
    `M${m},${m + len} L${m},${m} L${m + len},${m}`,
    `M${W - m - len},${m} L${W - m},${m} L${W - m},${m + len}`,
    `M${m},${H - m - len} L${m},${H - m} L${m + len},${H - m}`,
    `M${W - m - len},${H - m} L${W - m},${H - m} L${W - m},${H - m - len}`,
  ].join(' ');
  return `<g fill="none" stroke="${JADE}" stroke-opacity="0.26" stroke-width="2" stroke-linecap="round">
    <rect x="${m}" y="${m}" width="${W - m * 2}" height="${H - m * 2}" stroke-opacity="0.10"/>
    <path d="${corners}"/>
  </g>`;
}

function scene() {
  return `
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="18%" y2="100%">
      <stop offset="0%" stop-color="#183329"/>
      <stop offset="46%" stop-color="#10241e"/>
      <stop offset="100%" stop-color="#0a1813"/>
    </linearGradient>
    <radialGradient id="vignette" cx="50%" cy="36%" r="76%">
      <stop offset="0%" stop-color="${JADE}" stop-opacity="0.05"/>
      <stop offset="72%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.26"/>
    </radialGradient>
    <filter id="grain" x="0%" y="0%" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n"/>
      <feColorMatrix in="n" type="saturate" values="0"/>
      <feComponentTransfer><feFuncA type="linear" slope="0.05"/></feComponentTransfer>
    </filter>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  ${moon()}
  ${bamboo()}
  ${mountains()}
  ${frame()}
  <rect width="${W}" height="${H}" fill="url(#vignette)"/>
  <rect width="${W}" height="${H}" filter="url(#grain)" opacity="0.5"/>`;
}

async function launchBrowser(puppeteer) {
  const opts = { headless: true, timeout: 180000, args: ['--no-sandbox', '--disable-setuid-sandbox'] };
  try {
    return await puppeteer.launch(opts);
  } catch (e) {
    const cacheDir = path.join(process.env.HOME || '', '.cache', 'ms-playwright');
    const candidates = [
      process.env.PUPPETEER_EXECUTABLE_PATH,
      '/mnt/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].filter(Boolean);
    if (fs.existsSync(cacheDir)) {
      for (const dir of fs.readdirSync(cacheDir)) {
        candidates.push(path.join(cacheDir, dir, 'chrome-linux64', 'chrome'));
        candidates.push(path.join(cacheDir, dir, 'chrome-linux', 'chrome'));
      }
    }
    for (const exe of candidates) {
      if (fs.existsSync(exe)) {
        console.log('fallback chromium:', exe);
        return await puppeteer.launch({ ...opts, executablePath: exe });
      }
    }
    throw e;
  }
}

async function main() {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body { margin: 0; }
    #cover { display: inline-block; }
    #cover svg { display: block; }
  </style></head><body><div id="cover"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" color-interpolation="sRGB">${scene()}</svg></div></body></html>`;

  const puppeteer = require('puppeteer');
  const browser = await launchBrowser(puppeteer);
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: W, height: H, deviceScaleFactor: SCALE });
    await page.setContent(html, { waitUntil: 'load' });
    const el = await page.$('#cover');
    if (!el) throw new Error('找不到渲染节点 #cover');
    await el.screenshot({ path: OUT, type: 'jpeg', quality: 88 });
    console.log('rendered focus-cover.jpg', `${W * SCALE}×${H * SCALE}`);
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
