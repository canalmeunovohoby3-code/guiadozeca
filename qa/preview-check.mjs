import { createRequire } from 'node:module'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url)); const siteRoot = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright-core'); } catch { pw = require(path.resolve(siteRoot,'..','SAINDO-DO-VERMELHO','FONTES','node_modules','playwright-core')); }
const { chromium } = pw; const browser = await chromium.launch({ executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe', headless:true, args:['--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport:{ width:1280, height:900 } });
const failed=[]; page.on('requestfailed', r=>failed.push(r.url()));
await page.goto(pathToFileURL(path.join(siteRoot,'preview','index.html')).href,{waitUntil:'load'});
await page.evaluate(async()=>{Array.from(document.images).forEach(i=>{ i.loading='eager'; }); await new Promise(r=>setTimeout(r,800));});
const res = await page.evaluate(()=>({ title:document.title, imgs:Array.from(document.images).map(i=>({src:i.getAttribute('src'), ok:i.complete&&i.naturalWidth>0})), links:Array.from(document.querySelectorAll('a')).map(a=>a.getAttribute('href')), sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth }));
console.log('preview title:',res.title,'| images ok:',res.imgs.filter(i=>i.ok).length+'/'+res.imgs.length,'| overflow:',res.sw>res.cw,'| failed:',failed.length);
console.log('links:',[...new Set(res.links)].join(', '));
await browser.close();
