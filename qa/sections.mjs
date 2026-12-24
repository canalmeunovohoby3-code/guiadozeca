import { createRequire } from 'node:module';
import path from 'node:path'; import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url)); const siteRoot = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch { pw = require(path.resolve(siteRoot, '..', 'SAINDO-DO-VERMELHO', 'FONTES', 'node_modules', 'playwright-core')); }
const { chromium } = pw; const outDir = path.join(__dirname, 'screens'); fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--allow-file-access-from-files','--force-color-profile=srgb','--font-render-hinting=none'] });
async function shoot(prefix, viewport){
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(path.join(siteRoot,'index.html')).href, { waitUntil:'load' });
  await page.evaluate(async()=>{ await document.fonts.ready; });
  await page.waitForTimeout(600);
  // activate all reveals + lazy images by scrolling through
  await page.evaluate(async()=>{ const h=document.body.scrollHeight; for(let y=0;y<h;y+=Math.round(innerHeight*0.75)){ window.scrollTo(0,y); await new Promise(r=>setTimeout(r,70)); } await new Promise(r=>setTimeout(r,300)); });
  for (const id of ['inicio','problema','kit','como-funciona','oferta','duvidas']) {
    await page.evaluate((id)=>{ const el=document.getElementById(id); const y=el.getBoundingClientRect().top+window.scrollY-(window.innerWidth>980?96:78); window.scrollTo(0, Math.max(0,y)); }, id);
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(outDir, `${prefix}-${id}.png`) });
    const h = await page.evaluate((id)=>document.getElementById(id).offsetHeight, id);
    if (h > viewport.height + 120) {
      // captura um ponto intermediario e o final da seção
      const total = await page.evaluate(()=>document.body.scrollHeight);
      const top = await page.evaluate((id)=>document.getElementById(id).getBoundingClientRect().top+window.scrollY, id);
      const ys = [Math.round(top + (h-viewport.height)*0.48), Math.round(top + h - viewport.height + (viewport.width>980?20:70))];
      let k=2;
      for (const y of ys) { await page.evaluate((y)=>window.scrollTo(0, y), y); await page.waitForTimeout(650); await page.screenshot({ path: path.join(outDir, `${prefix}-${id}-${k}.png`) }); k++; }
    }
  }
  await page.close();
}
await shoot('d', { width: 1440, height: 1000 });
await shoot('m', { width: 390, height: 844 });
console.log('done');
await browser.close();
