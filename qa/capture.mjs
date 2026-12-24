import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright-core'); }
catch (e) { pw = require(path.resolve(siteRoot, '..', 'SAINDO-DO-VERMELHO', 'FONTES', 'node_modules', 'playwright-core')); }
const { chromium } = pw;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const outDir = path.join(__dirname, 'screens'); fs.mkdirSync(outDir, { recursive: true });
const url = pathToFileURL(path.join(siteRoot, 'index.html')).href;
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--allow-file-access-from-files', '--force-color-profile=srgb', '--font-render-hinting=none'] });
const results = [];
async function capture(name, viewport, full = true) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors = [], failed = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('requestfailed', r => failed.push(r.url() + ' :: ' + (r.failure()?.errorText || '')));
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(async () => { await document.fonts.ready; });
  await page.waitForTimeout(300);
  // rola a página para carregar imagens com lazy loading e disparar as animações
  await page.evaluate(async () => {
    const step = Math.round(window.innerHeight * 0.7);
    for (let y = 0; y < document.body.scrollHeight; y += step) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 80)); }
    window.scrollTo(0, document.body.scrollHeight); await new Promise(r => setTimeout(r, 220));
  });
  await page.evaluate(async () => {
    await Promise.all(Array.from(document.images).map(img => img.complete ? Promise.resolve() : new Promise(resolve => { img.onload = resolve; img.onerror = resolve; setTimeout(resolve, 1500); })));
  });
  await page.evaluate(() => { document.querySelectorAll('.reveal').forEach(el => el.classList.add('is-visible')); window.scrollTo(0, 0); });
  await page.waitForTimeout(700);
  await page.waitForTimeout(500);
  // viewport top
  await page.screenshot({ path: path.join(outDir, `${name}-hero.png`), fullPage: false });
  await page.evaluate(() => { const m = document.getElementById('mobileCta'); if (m) m.style.display = 'none'; });
  await page.waitForTimeout(120);
  if (full) await page.screenshot({ path: path.join(outDir, `${name}-full.png`), fullPage: true });
  await page.evaluate(() => { const m = document.getElementById('mobileCta'); if (m) m.style.display = ''; });
  const metrics = await page.evaluate(() => {
    const imgs = Array.from(document.images).filter(i => i.offsetWidth > 0 || i.offsetHeight > 0).map(i => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0, w: i.naturalWidth, h: i.naturalHeight }));
    const h1 = document.querySelector('h1');
    const sections = Array.from(document.querySelectorAll('main > section')).map(s => ({ id: s.id, top: Math.round(s.getBoundingClientRect().top + window.scrollY), height: Math.round(s.getBoundingClientRect().height) }));
    const ctas = Array.from(document.querySelectorAll('[data-checkout]')).map(a => ({ text: a.textContent.trim().replace(/\s+/g, ' '), href: a.getAttribute('href'), visible: !!(a.offsetWidth || a.offsetHeight) }));
    return {
      title: document.title, lang: document.documentElement.lang,
      scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, innerWidth: window.innerWidth,
      scrollHeight: document.documentElement.scrollHeight,
      h1: h1 ? h1.textContent.trim().replace(/\s+/g, ' ') : null,
      h1Size: h1 ? getComputedStyle(h1).fontSize : null,
      sections, ctas, images: imgs, brokenImages: imgs.filter(i => !i.ok),
      bodyFont: getComputedStyle(document.body).fontFamily, bodyBg: getComputedStyle(document.body).backgroundColor,
      revealHidden: Array.from(document.querySelectorAll('.reveal')).filter(el => !el.classList.contains('is-visible')).length
    };
  });
  results.push({ name, viewport, errors, failed, metrics });
  await page.close();
}
await capture('desktop', { width: 1440, height: 1000 });
await capture('laptop', { width: 1180, height: 800 });
await capture('tablet', { width: 820, height: 1100 });
await capture('mobile', { width: 390, height: 844 });
await capture('small', { width: 320, height: 720 });
fs.writeFileSync(path.join(__dirname, 'visual-report.json'), JSON.stringify(results, null, 2));
for (const r of results) {
  const m = r.metrics;
  console.log(`\n[${r.name}] ${r.viewport.width}x${r.viewport.height} | scrollW ${m.scrollWidth}/${m.clientWidth} | height ${m.scrollHeight} | H1 ${m.h1Size} | broken ${m.brokenImages.length} | revealHidden ${m.revealHidden} | errors ${r.errors.length} | failed ${r.failed.length}`);
  console.log(' sections:', m.sections.map(s => `${s.id}:${s.height}`).join(' '));
  console.log(' ctas:', m.ctas.map(c => `${c.text.slice(0, 22)} -> ${c.href}`).join(' | '));
  if (r.errors.length) console.log(' errors:', r.errors);
  if (r.failed.length) console.log(' failed:', r.failed);
  if (m.brokenImages.length) console.log(' broken:', m.brokenImages.map(b => b.src));
}
await browser.close();
