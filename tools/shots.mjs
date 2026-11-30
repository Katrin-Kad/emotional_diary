#!/usr/bin/env node
// Скриншоты для проверки задачи: макеты (ref) и живое приложение (app).
// После каждого запуска собирает docs/reports/<Txx>/index.html — макет и приложение рядом.
//
//   node tools/shots.mjs ref T13 01 02        макеты 01-* и 02-* из docs/design/screens
//   node tools/shots.mjs app T13 /diary /     страницы приложения в 1280 и 390 px
//
// Для app: SHOTS_URL (по умолчанию http://localhost), SHOTS_EMAIL и SHOTS_PASSWORD —
// тестовый аккаунт, под которым снимаются закрытые страницы. Не используй свой личный.
// Playwright берётся из frontend/node_modules (npm i -D playwright && npx playwright install chromium).

import { createRequire } from 'node:module';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(ROOT, 'frontend', 'package.json'));
let chromium;
try { ({ chromium } = require('playwright')); }
catch { console.error('Нет playwright. Выполни: cd frontend && npm i -D playwright && npx playwright install chromium'); process.exit(1); }

const [mode, task, ...rest] = process.argv.slice(2);
if (!['ref', 'app'].includes(mode) || !/^T\d{2}$/.test(task || '')) {
  console.error('Использование: node tools/shots.mjs ref|app T13 [01 02 | /diary /analytics]');
  process.exit(1);
}
const OUT = join(ROOT, 'docs', 'reports', task);
mkdirSync(OUT, { recursive: true });
const slug = (s) => (s === '/' ? 'home' : s.replace(/^\//, '').replace(/[^a-z0-9-]+/gi, '_'));

const browser = await chromium.launch();
const saved = [];

if (mode === 'ref') {
  const dir = join(ROOT, 'docs', 'design', 'screens');
  const files = readdirSync(dir).filter((f) => f.endsWith('.html') && (!rest.length || rest.some((p) => f.startsWith(p + '-'))));
  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1 });
  for (const f of files) {
    await page.goto(pathToFileURL(join(dir, f)).href);
    await page.waitForTimeout(400);
    const el = await page.$('body > .desk, body > .screen, .board > :not(h3)');
    const name = `ref-${f.replace('.html', '')}.png`;
    await (el || page).screenshot({ path: join(OUT, name), ...(el ? {} : { fullPage: true }) });
    saved.push(name);
  }
} else {
  const base = process.env.SHOTS_URL || 'http://localhost';
  const routes = rest.length ? rest : ['/'];
  const sizes = [['desk', { width: 1280, height: 900 }, 1], ['mobile', { width: 390, height: 844 }, 2]];
  for (const [label, viewport, dsf] of sizes) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: dsf, locale: 'ru-RU', timezoneId: 'Europe/Moscow', isMobile: label === 'mobile', hasTouch: label === 'mobile' });
    if (process.env.SHOTS_EMAIL) {
      const r = await ctx.request.post(base + '/auth/login', { data: { email: process.env.SHOTS_EMAIL, password: process.env.SHOTS_PASSWORD } });
      if (!r.ok()) console.warn(`Вход тестовым аккаунтом не удался: ${r.status()}`);
    }
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    for (const route of routes) {
      const response = await page.goto(base + route, { waitUntil: 'networkidle' });
      if (!response?.ok()) throw new Error(`Не удалось открыть ${route} (HTTP ${response?.status() ?? '—'})`);
      await page.waitForTimeout(500);
      const name = `app-${slug(route)}-${label}.png`;
      await page.screenshot({ path: join(OUT, name), fullPage: true, scale: 'css' });
      saved.push(name);
    }
    if (errors.length) writeFileSync(join(OUT, `console-errors-${label}.txt`), errors.join('\n'));
    await ctx.close();
  }
}
await browser.close();

// Страница сравнения: всё, что лежит в папке отчёта
const pngs = readdirSync(OUT).filter((f) => f.endsWith('.png')).sort();
const refs = pngs.filter((f) => f.startsWith('ref-'));
const apps = pngs.filter((f) => f.startsWith('app-'));
const errs = readdirSync(OUT).filter((f) => f.startsWith('console-errors'));
const fig = (f) => `<figure><figcaption>${f}</figcaption><a href="${f}"><img src="${f}" loading="lazy" alt="${f}"></a></figure>`;
writeFileSync(join(OUT, 'index.html'), `<!doctype html><meta charset="utf-8"><title>${task} · скриншоты</title>
<style>body{font:15px system-ui;margin:24px;background:#F6F8FD;color:#151A2B}h1{font-size:22px}.cols{display:grid;grid-template-columns:1fr 1fr;gap:24px;align-items:start}
figure{margin:0 0 20px;background:#fff;border:1px solid #E3E6ED;border-radius:12px;padding:10px}figcaption{font-size:12px;color:#646B80;margin-bottom:6px}img{max-width:100%;display:block}</style>
<h1>${task}: макет слева, приложение справа</h1>${errs.length ? `<p style="color:#B23B3B">Есть ошибки в консоли: ${errs.join(', ')}</p>` : ''}
<div class="cols"><div><h2>Макет</h2>${refs.map(fig).join('') || '<p>Нет снимков макета</p>'}</div><div><h2>Приложение</h2>${apps.map(fig).join('') || '<p>Нет снимков приложения</p>'}</div></div>`);
console.log(`Готово: ${saved.length} снимков → docs/reports/${task}/index.html`);
