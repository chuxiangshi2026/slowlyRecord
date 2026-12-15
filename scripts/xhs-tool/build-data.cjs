/**
 * 从小红书小工具的角度裁剪诗词题库：
 * 读取 public/datafile/poetry/*.json，输出 data.js（classic script，挂到 window.POEMS）。
 *
 * 用法：node scripts/xhs-tool/build-data.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const SRC = path.join(ROOT, 'public/datafile/poetry');
const OUT = path.join(__dirname, 'data.js');
const LIMIT = 200;

const FILES = fs
  .readdirSync(SRC)
  .filter((f) => f.endsWith('.json') && f !== 'index.json');

const seen = new Set();
const poems = [];

for (const file of FILES) {
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(path.join(SRC, file), 'utf8'));
  } catch (e) {
    continue;
  }
  for (const p of doc.poems || []) {
    if (p.contentType !== 'poetry') continue;
    if (!p.content || !p.title || !p.author) continue;
    const lines = String(p.content)
      .split(/\n+/)
      .flatMap((row) => row.split(/[，。！？；：、]/))
      .map((s) => s.trim())
      .filter(Boolean);
    if (lines.length < 4 || lines.length > 12) continue;
    if (lines.some((l) => /[A-Za-z0-9]/.test(l))) continue;
    const lens = lines.map((l) => Array.from(l).length);
    const avg = lens.reduce((a, b) => a + b, 0) / lens.length;
    if (avg < 5 || avg > 9) continue;
    const key = lines[0];
    if (seen.has(key)) continue;
    seen.add(key);
    poems.push({ t: p.title, a: p.author, l: lines });
  }
  if (poems.length >= LIMIT) break;
}

const header = '/* 由 scripts/xhs-tool/build-data.js 生成，勿手改 */\n';
const body = 'window.POEMS = ' + JSON.stringify(poems) + ';\n';
fs.writeFileSync(OUT, header + body, 'utf8');
console.log('poems:', poems.length, 'bytes:', (header + body).length);
