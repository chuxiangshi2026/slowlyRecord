#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const TAB_DIR = path.join(ROOT, 'src', 'static', 'tabbar');
const UI_DIR = path.join(ROOT, 'src', 'static', 'ui');
const PALETTES = require('../src/data/theme-palettes.json').THEME_PALETTES;

const stroke = (inner) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
const wrap = (inner, viewBox = '0 0 24 24') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${inner}</svg>`;

const ICONS = {
  book: () => stroke(`
    <path d="M12 6.4C9.6 4.9 6.6 4.7 4 5.2v12.4c2.6-.5 5.6-.3 8 1.2 2.4-1.5 5.4-1.7 8-1.2V5.2c-2.6-.5-5.6-.3-8 1.2Z"/>
    <path d="M12 6.4v12.4M6.5 8.3c1.2-.1 2.3.1 3.4.5M14.1 8.8c1.1-.4 2.2-.6 3.4-.5"/>
  `),
  grid: () => stroke(`
    <rect x="4" y="4" width="6.2" height="6.2" rx="1.4"/>
    <rect x="13.8" y="4" width="6.2" height="6.2" rx="1.4"/>
    <rect x="4" y="13.8" width="6.2" height="6.2" rx="1.4"/>
    <rect x="13.8" y="13.8" width="6.2" height="6.2" rx="1.4"/>
  `),
  profile: () => stroke(`
    <circle cx="12" cy="8" r="3.3"/>
    <path d="M5.2 19.5c.7-3.4 3.3-5.3 6.8-5.3s6.1 1.9 6.8 5.3"/>
  `),
  word: () => stroke(`
    <path d="M5 18V7.5M5 7.5h5M5 12.5h4M11 18l2.5-9h4l2.5 9M12.2 14.5h6.6"/>
  `),
  text: () => stroke(`
    <path d="M7 3.5h7l4 4V20.5H7a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 7 3.5Z"/>
    <path d="M13.5 3.5V8h4M9 12h6M9 15.5h6M9 19h3.5"/>
  `),
  number: () => stroke(`
    <path d="M8.5 4 7 20M16.5 4 15 20M4.5 9h15M4.5 15h15"/>
  `),
  palace: () => stroke(`
    <path d="M4 9.5h16M5.5 19.5h13M4 19.5h16M7 9.5v10M12 9.5v10M17 9.5v10M12 3.5 3.5 8.5h17L12 3.5Z"/>
  `),
  add: () => stroke(`
    <circle cx="12" cy="12" r="8.2"/>
    <path d="M12 8.2v7.6M8.2 12h7.6"/>
  `),
  focus: () => stroke(`
    <path d="M9 18.5v-11a1.5 1.5 0 0 1 3 0v11M9 10H7.5a1.5 1.5 0 0 0 0 3H9M12 15.5h1.5a1.5 1.5 0 0 0 0-3H12"/>
    <path d="M5.2 8.5a8.2 8.2 0 0 1 13.6 0M16.5 15.5c-1.5 1.6-3.2 2.5-4.5 2.5"/>
  `),
};

function buildEntries() {
  const entries = [];
  for (const [name, factory] of [['home', ICONS.book], ['grid', ICONS.grid], ['profile', ICONS.profile]]) {
    entries.push({ key: `${name}`, file: path.join(TAB_DIR, `${name}.png`), width: 81, height: 81, svg: factory(), color: '#5C7064', strokeWidth: 1.65 });
    entries.push({ key: `${name}-active`, file: path.join(TAB_DIR, `${name}-active.png`), width: 81, height: 81, svg: factory(), color: PALETTES[0].light.primary, strokeWidth: 1.85 });
    for (const palette of PALETTES) {
      for (const mode of ['light', 'dark']) {
        const dir = mode === 'light' ? palette.id : `${palette.id}-dark`;
        entries.push({
          key: `${palette.id}-${mode}-${name}-active`,
          file: path.join(TAB_DIR, 'themes', dir, `${name}-active.png`),
          width: 81, height: 81, svg: factory(), color: palette[mode].primary, strokeWidth: 1.85,
        });
        if (mode === 'dark') {
          entries.push({
            key: `${palette.id}-${mode}-${name}`,
            file: path.join(TAB_DIR, 'themes', dir, `${name}.png`),
            width: 81, height: 81, svg: factory(), color: palette.dark.tabColor, strokeWidth: 1.65,
          });
        }
      }
    }
  }
  for (const [name, factory] of [['word', ICONS.word], ['text', ICONS.text], ['number', ICONS.number], ['palace', ICONS.palace], ['add', ICONS.add], ['focus', ICONS.focus]]) {
    entries.push({ key: name, file: path.join(UI_DIR, `${name}.png`), width: 48, height: 48, svg: factory(), color: '#52796F', strokeWidth: 1.75 });
  }
  entries.push({
    key: 'memory-path',
    file: path.join(UI_DIR, 'memory-path.png'),
    width: 320,
    height: 160,
    color: '#D8EAE1',
    strokeWidth: 1,
    svg: wrap(stroke(`
      <path d="M18 126 C58 118, 68 62, 114 72 S170 132, 208 88 S262 32, 302 44" opacity=".55"/>
      <path d="M114 72 C138 40, 176 42, 194 58" opacity=".24" stroke-dasharray="3 6"/>
      <circle cx="18" cy="126" r="4" opacity=".65"/><circle cx="68" cy="86" r="2.5" opacity=".4"/>
      <circle cx="114" cy="72" r="6" opacity=".8"/><circle cx="164" cy="106" r="3" opacity=".42"/>
      <circle cx="208" cy="88" r="5.5" opacity=".75"/><circle cx="258" cy="48" r="3.5" opacity=".5"/>
      <circle cx="302" cy="44" r="7" opacity=".8"/><circle cx="194" cy="58" r="2.5" opacity=".32"/>
    `), '0 0 320 160'),
  });
  return entries;
}

async function launchBrowser(puppeteer) {
  const opts = { headless: true, timeout: 180000, args: ['--no-sandbox', '--disable-setuid-sandbox'] };
  if (process.env.PUPPETEER_EXECUTABLE_PATH) {
    return puppeteer.launch({ ...opts, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH });
  }
  try {
    return await puppeteer.launch(opts);
  } catch (error) {
    const cacheDir = path.join(process.env.HOME || '', '.cache', 'ms-playwright');
    const candidates = [];
    if (fs.existsSync(cacheDir)) {
      for (const dir of fs.readdirSync(cacheDir)) {
        candidates.push(path.join(cacheDir, dir, 'chrome-linux64', 'chrome'));
        candidates.push(path.join(cacheDir, dir, 'chrome-linux', 'chrome'));
      }
    }
    for (const executablePath of candidates) {
      if (fs.existsSync(executablePath)) return puppeteer.launch({ ...opts, executablePath });
    }
    throw error;
  }
}


const TOKEN_MAP = {
  bg: '--sr-bg', card: '--sr-card', cardRaised: '--sr-card-raised', card2: '--sr-card-2',
  border: '--sr-border', primary: '--sr-primary', primaryDeep: '--sr-primary-deep',
  primaryBg: '--sr-primary-bg', onPrimary: '--sr-on-primary', text: '--sr-text', text2: '--sr-text-2',
  text3: '--sr-text-3', accent: '--sr-accent', accentBg: '--sr-accent-bg',
  focusBg: '--sr-focus-bg', focusCard: '--sr-focus-card', focusPanel: '--sr-focus-panel',
  focusText: '--sr-focus-text', focusMuted: '--sr-focus-muted', focusAccent: '--sr-focus-accent',
  focusOnAccent: '--sr-focus-on-accent', focusBorder: '--sr-focus-border', focusSoft: '--sr-focus-soft',
  focusOverlay: '--sr-focus-overlay', focusDanger: '--sr-focus-danger',
};

function writeThemeCss() {
  const lines = ['/* 由 theme-palettes.json 经 render-ui-assets.cjs 生成，勿手改 */'];
  for (const palette of PALETTES) {
    for (const mode of ['light', 'dark']) {
      const scheme = palette[mode];
      const selector = mode === 'light' ? `.sr-palette-${palette.id}` : `.sr-palette-${palette.id}.theme-dark`;
      lines.push(`${selector} {`);
      lines.push(`  color-scheme: ${mode};`);
      for (const [key, cssVar] of Object.entries(TOKEN_MAP)) lines.push(`  ${cssVar}: ${scheme[key]};`);
      lines.push(`  --sr-card-glass: ${scheme.card};`);
      lines.push('  --sr-text-strong: ' + scheme.text + ';');
      lines.push('  --sr-primary-2: ' + scheme.primary + ';');
      lines.push('  --sr-header-grad: ' + scheme.card + ';');
      lines.push(`  --sr-shadow: 0 10rpx 30rpx ${mode === 'light' ? 'rgba(36, 56, 46, .065)' : 'rgba(0, 0, 0, .24)'};`);
      lines.push('}');
    }
  }
  fs.writeFileSync(path.join(ROOT, 'src', 'assets', 'theme-palettes.css'), lines.join('\n') + '\n');
}

async function main() {
  writeThemeCss();
  fs.mkdirSync(TAB_DIR, { recursive: true });
  fs.mkdirSync(UI_DIR, { recursive: true });
  for (const palette of PALETTES) for (const suffix of ['', '-dark']) fs.mkdirSync(path.join(TAB_DIR, 'themes', `${palette.id}${suffix}`), { recursive: true });
  const entries = buildEntries().map((entry) => {
    const svg = entry.svg.startsWith('<svg')
      ? entry.svg
      : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${entry.svg}</svg>`;
    return {
      file: entry.file,
      width: entry.width,
      height: entry.height,
      svg: svg.replace('<g fill="none"', `<g stroke="${entry.color}" stroke-width="${entry.strokeWidth}" fill="none"`),
    };
  });
  const puppeteer = require('puppeteer');
  const browser = await launchBrowser(puppeteer);
  try {
    const page = await browser.newPage();
    await page.goto('about:blank');
    const outputs = await page.evaluate(async (list) => {
      const results = [];
      for (const item of list) {
        const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(item.svg)}`;
        const img = new Image();
        img.src = url;
        await img.decode();
        const hi = document.createElement('canvas');
        hi.width = item.width * 4;
        hi.height = item.height * 4;
        hi.getContext('2d').drawImage(img, 0, 0, hi.width, hi.height);
        const out = document.createElement('canvas');
        out.width = item.width;
        out.height = item.height;
        const ctx = out.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(hi, 0, 0, out.width, out.height);
        results.push({ file: item.file, data: out.toDataURL('image/png').split(',')[1] });
      }
      return results;
    }, entries);

    for (const item of outputs) {
      fs.writeFileSync(item.file, Buffer.from(item.data, 'base64'));
      console.log('rendered', path.relative(ROOT, item.file));
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
