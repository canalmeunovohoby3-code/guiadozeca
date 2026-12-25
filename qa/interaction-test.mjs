import { createRequire } from 'node:module';
import path from 'node:path'; import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url)); const siteRoot = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch { pw = require(path.resolve(siteRoot, '..', 'SAINDO-DO-VERMELHO', 'FONTES', 'node_modules', 'playwright-core')); }
const { chromium } = pw;
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--allow-file-access-from-files'] });
// Stub do fbq para os testes: evita chamadas reais à Meta e registra os eventos disparados.
const fbqStub = () => {
  window.__fbqEvents = [];
  window.fbq = function () {
    var args = Array.prototype.slice.call(arguments);
    window.__fbqEvents.push(args);
    try { console.log('__FBQ__' + JSON.stringify(args)); } catch (e) {}
  };
};
const __origNewPage = browser.newPage.bind(browser);
browser.newPage = async function (options) {
  const page = await __origNewPage(options);
  await page.addInitScript(fbqStub);
  // GoatCounter simulado nos testes (sem chamadas reais): count.js vazio e TOTAL.json válido.
  await page.route(/gc\.zgo\.at\/count\.js/, route => route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
  await page.route('https://juroqueaprendi.goatcounter.com/counter/**', route => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"count":"1.234"}' }));
  return page;
};
const url = pathToFileURL(path.join(siteRoot, 'index.html')).href;
const results = []; let failures = 0;
function check(name, cond, detail='') { results.push({ name, ok: !!cond, detail: String(detail) }); if (!cond) { failures++; console.log('  FAIL:', name, detail); } }

// ---------- 1) Overflow, imagens e touch em vários tamanhos ----------
console.log('\n[1] Responsividade, imagens e botões');
for (const width of [320, 360, 390, 414, 480, 768, 820, 900, 1024, 1280, 1440, 1920]) {
  const height = width <= 480 ? 844 : 900;
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(async () => { await document.fonts.ready; });
  await page.waitForTimeout(250);
  const info = await page.evaluate(() => {
    const de = document.documentElement;
    const headerCta = document.querySelector('.header-cta').getBoundingClientRect();
    const brand = document.querySelector('.site-header .brand').getBoundingClientRect();
    const stage = document.querySelector('.hero-stage').getBoundingClientRect();
    return { sw: de.scrollWidth, cw: de.clientWidth, iw: innerWidth, hdrRight: Math.round(headerCta.right), hdrLeft: Math.round(headerCta.left), brandRight: Math.round(brand.right), stageLeft: Math.round(stage.left), stageRight: Math.round(stage.right) };
  });
  check(`${width}px sem rolagem horizontal`, info.sw <= info.cw + 1, JSON.stringify(info));
  check(`${width}px header CTA dentro da tela`, info.hdrRight <= width + 1 && info.hdrLeft >= 0, JSON.stringify(info));
  check(`${width}px header sem sobreposição`, info.brandRight <= info.hdrLeft + 1, `brandRight=${info.brandRight} ctaLeft=${info.hdrLeft}`);
  check(`${width}px palco do hero dentro da tela`, info.stageLeft >= -1 && info.stageRight <= width + 1, JSON.stringify(info));
  // rola para carregar lazy images
  await page.evaluate(async () => { document.querySelectorAll('img[loading="lazy"]').forEach(i => { i.loading = 'eager'; }); for (let y = 0; y < document.body.scrollHeight; y += Math.round(innerHeight * 0.6)) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } const imgs = Array.from(document.images).filter(i => i.offsetWidth > 0 || i.offsetHeight > 0); await Promise.all(imgs.map(i => new Promise(resolve => { if (i.complete && i.naturalWidth > 0) return resolve(); const done = () => { if (i.decode) { i.decode().catch(() => {}).then(resolve); } else { resolve(); } }; i.addEventListener('load', done, { once: true }); i.addEventListener('error', resolve, { once: true }); setTimeout(resolve, 4000); }))); await new Promise(r => setTimeout(r, 250)); });
  const imgs = await page.evaluate(() => Array.from(document.images).filter(i => i.offsetWidth > 0 || i.offsetHeight > 0).map(i => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 })));
  check(`${width}px imagens visíveis carregadas`, imgs.every(i => i.ok), imgs.filter(i => !i.ok).map(i => i.src).join(', '));
  if (width <= 480) {
    const sizes = await page.evaluate(() => Array.from(document.querySelectorAll('.header-cta, .hero-actions .btn, .mobile-cta .btn')).filter(el => el.offsetWidth > 0).map(el => ({ cls: el.className, w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height) })));
    check(`${width}px botões com alvo >= 44px`, sizes.every(s => s.h >= 44), JSON.stringify(sizes));
  }
  await page.close();
}

// ---------- 2) FAQ interativo e links internos ----------
console.log('\n[2] FAQ, links internos e navegação');
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(400);
  const faqCount = await page.locator('.faq-item').count();
  check('FAQ tem 8 perguntas', faqCount === 8, faqCount);
  const initial = await page.evaluate(() => Array.from(document.querySelectorAll('.faq-item')).map(it => ({ open: it.classList.contains('is-open'), exp: it.querySelector('.faq-q').getAttribute('aria-expanded'), hidden: it.querySelector('.faq-a').getAttribute('aria-hidden'), h: it.querySelector('.faq-a').getBoundingClientRect().height })));
  check('FAQ: primeira aberta e demais fechadas', initial[0].open && initial[0].exp === 'true' && initial[0].hidden === 'false' && initial[0].h > 20 && initial.slice(1).every(i => !i.open && i.exp === 'false' && i.hidden === 'true' && i.h < 2), JSON.stringify(initial.map(i => [i.open, Math.round(i.h)])));
  await page.locator('.faq-q').nth(2).click(); await page.waitForTimeout(550);
  const afterOpen = await page.evaluate(() => Array.from(document.querySelectorAll('.faq-item')).map(it => ({ open: it.classList.contains('is-open'), exp: it.querySelector('.faq-q').getAttribute('aria-expanded'), hidden: it.querySelector('.faq-a').getAttribute('aria-hidden'), h: it.querySelector('.faq-a').getBoundingClientRect().height })));
  check('FAQ: abrir a 3ª fecha a 1ª', !afterOpen[0].open && afterOpen[0].exp === 'false' && afterOpen[2].open && afterOpen[2].exp === 'true' && afterOpen[2].hidden === 'false' && afterOpen[2].h > 30, JSON.stringify(afterOpen.map(i => [i.open, Math.round(i.h)])));
  await page.locator('.faq-q').nth(2).click(); await page.waitForTimeout(500);
  const afterClose = await page.evaluate(() => Array.from(document.querySelectorAll('.faq-item')).filter(it => it.classList.contains('is-open')).length);
  check('FAQ: clicar de novo fecha', afterClose === 0, afterClose);
  await page.locator('.faq-q').nth(3).focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  check('FAQ: funciona com teclado (Enter)', await page.locator('.faq-item').nth(3).evaluate(it => it.classList.contains('is-open') && it.querySelector('.faq-q').getAttribute('aria-expanded') === 'true'));
  // links internos
  const anchors = await page.evaluate(() => ({
    internal: Array.from(document.querySelectorAll('a[href^="#"]')).filter(a => !a.hasAttribute('data-checkout')).map(a => ({ href: a.getAttribute('href'), target: !!document.querySelector(a.getAttribute('href')) })),
    checkoutCount: document.querySelectorAll('[data-checkout]').length
  }));
  check('Todos os links internos têm destino', anchors.internal.every(a => a.target), JSON.stringify(anchors.internal.filter(a => !a.target)));
  check('Existem 6 CTAs de checkout', anchors.checkoutCount === 6, anchors.checkoutCount);
  // navegação suave
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(200);
  await page.locator('.nav a[href="#kit"]').click(); await page.waitForTimeout(1500);
  const nav = await page.evaluate(() => { const r = document.getElementById('kit').getBoundingClientRect(); const h = document.getElementById('header').getBoundingClientRect(); return { top: Math.round(r.top), headerH: Math.round(h.height), hash: location.hash }; });
  check('Navegação interna posiciona a seção abaixo do header', nav.hash === '#kit' && nav.top >= nav.headerH - 2 && nav.top <= nav.headerH + 40, JSON.stringify(nav));
  check('Sem erros de JS/console', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ---------- 2b) Configuração real do checkout ----------
console.log('\n[2b] Configuração real do checkout (js/config.js)');
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(300);
  const cfg = await page.evaluate(() => ({ url: window.LP_CONFIG && window.LP_CONFIG.CHECKOUT_URL, price: window.LP_CONFIG && window.LP_CONFIG.PRICE_LABEL, hrefs: Array.from(document.querySelectorAll('[data-checkout]')).map(a => a.getAttribute('href')), prices: Array.from(document.querySelectorAll('[data-price]')).map(el => el.textContent.trim()), fbqEvents: window.__fbqEvents || [], headHasPixel: document.head.innerHTML.indexOf("fbq('init', '457010072156951')") !== -1, headHasNoscript: document.head.innerHTML.indexOf('facebook.com/tr?id=457010072156951&ev=PageView&noscript=1') !== -1 }));
  check('Config real: CHECKOUT_URL é uma URL https da Kiwify', /^https:\/\/pay\.kiwify\.com\.br\/[A-Za-z0-9_-]+$/.test(String(cfg.url || '')), cfg.url);
  check('Config real: os 6 CTAs usam o link configurado', cfg.hrefs.length === 6 && cfg.hrefs.every(h => h === cfg.url), JSON.stringify(cfg.hrefs));
  check('Config real: preço exibido é R$ 27,90 em todos os pontos', cfg.price === 'R$ 27,90' && cfg.prices.length >= 4 && cfg.prices.every(p => p === 'R$ 27,90'), JSON.stringify(cfg.prices));
  const pv = cfg.fbqEvents.find(e => e[0] === 'track' && e[1] === 'PageView');
  const init = cfg.fbqEvents.find(e => e[0] === 'init' && e[1] === '457010072156951');
  check('Pixel: código base no <head> com ID 457010072156951', cfg.headHasPixel && cfg.headHasNoscript, JSON.stringify({ headHasPixel: cfg.headHasPixel, headHasNoscript: cfg.headHasNoscript }));
  check('Pixel: init + PageView disparados no carregamento', !!init && !!pv, JSON.stringify(cfg.fbqEvents));

  const extra = await page.evaluate(() => {
    const q = s => document.querySelector(s);
    const r = el => el.getBoundingClientRect();
    const hb = q('.hero-buy'), hp = q('.hero-price'), hg = q('.hero-guarantee');
    const ob = q('.offer-btn'), og = q('.offer-guarantee'), fb = q('.final-cta-action .btn'), fg = q('.final-guarantee');
    const gs = q('#garantia'), faq = q('#duvidas');
    return {
      buyText: hb ? hb.textContent.trim().replace(/\s+/g, ' ') : null,
      buyHref: hb ? hb.getAttribute('href') : null,
      buyIsCheckout: hb ? hb.hasAttribute('data-checkout') : false,
      priceBottom: hp ? r(hp).bottom : null,
      buyTop: hb ? r(hb).top : null,
      buyBottom: hb ? r(hb).bottom : null,
      buyHeight: hb ? r(hb).height : null,
      heroGuaranteeTop: hg ? r(hg).top : null,
      offerGuaranteeBelowBtn: !!(ob && og && r(og).top >= r(ob).bottom),
      finalGuaranteeBelowBtn: !!(fb && fg && r(fg).top >= r(fb).bottom),
      guaranteeLines: Array.from(document.querySelectorAll('.guarantee-line')).map(e => e.textContent.trim()),
      guaranteeHeading: gs && gs.querySelector('h2') ? gs.querySelector('h2').textContent.trim() : null,
      guaranteeText: gs && gs.querySelector('p') ? gs.querySelector('p').textContent.trim() : null,
      guaranteeBeforeFaq: !!(gs && faq && (gs.compareDocumentPosition(faq) & Node.DOCUMENT_POSITION_FOLLOWING)),
      innerHeight: window.innerHeight
    };
  });
  const gLine = '🛡️ Garantia de 7 dias: se não for pra você, devolvemos seu dinheiro.';
  check('Novo CTA do hero: texto, checkout e abaixo do preço', extra.buyText === 'QUERO MEU KIT COMPLETO' && extra.buyHref === cfg.url && extra.buyIsCheckout && extra.buyTop >= extra.priceBottom && (extra.buyTop - extra.priceBottom) < 60, JSON.stringify(extra));
  check('Novo CTA do hero: grande e visível na primeira dobra (1280x900)', extra.buyHeight >= 56 && extra.buyBottom <= extra.innerHeight, JSON.stringify({ h: extra.buyHeight, bottom: extra.buyBottom, vh: extra.innerHeight }));
  check('Garantia: linha abaixo dos botões de compra (hero, oferta, CTA final)', extra.heroGuaranteeTop >= extra.buyBottom && extra.offerGuaranteeBelowBtn && extra.finalGuaranteeBelowBtn && extra.guaranteeLines.length === 3 && extra.guaranteeLines.every(t => t === gLine), JSON.stringify(extra.guaranteeLines));
  check('Garantia: seção curta antes do FAQ com o texto exato', extra.guaranteeBeforeFaq && extra.guaranteeHeading === 'Garantia incondicional de 7 dias' && extra.guaranteeText === 'Você tem 7 dias de garantia incondicional. Comprou, abriu, achou que não serve pra você? É só pedir reembolso dentro de 7 dias que devolvemos 100% do valor, sem perguntas.', JSON.stringify({ before: extra.guaranteeBeforeFaq, heading: extra.guaranteeHeading, text: extra.guaranteeText }));
  await page.close();
  }

// ---------- 2c) Pixel também na página de prévia ----------
console.log('\n[2c] Pixel na página de prévia (preview/index.html)');
{
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  await page.goto(pathToFileURL(path.join(siteRoot, 'preview', 'index.html')).href, { waitUntil: 'load' }); await page.waitForTimeout(250);
  const pv = await page.evaluate(() => ({ events: window.__fbqEvents || [], headHasPixel: document.head.innerHTML.indexOf("fbq('init', '457010072156951')") !== -1 }));
  check('Preview: código base presente e PageView disparado', pv.headHasPixel && pv.events.some(e => e[0] === 'track' && e[1] === 'PageView'), JSON.stringify(pv.events));
  await page.close();
}

// ---------- 2d) Contador público de visitas (GoatCounter) ----------
console.log('\n[2d] Contador de visitas GoatCounter (simulado)');
{
  // Caso válido (mock padrão: 1.234)
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(500);
  const valid = await page.evaluate(() => {
    const counter = document.getElementById('visitCounter');
    const script = document.querySelector('script[data-goatcounter]');
    const svg = counter ? counter.querySelector('svg') : null;
    return {
      hidden: counter ? counter.hidden : null,
      text: counter ? counter.textContent.trim().replace(/\s+/g, ' ') : null,
      count: document.getElementById('visitCount') ? document.getElementById('visitCount').textContent : null,
      label: document.getElementById('visitLabel') ? document.getElementById('visitLabel').textContent : null,
      display: counter ? getComputedStyle(counter).display : null,
      scriptSrc: script ? script.getAttribute('src') : null,
      scriptData: script ? script.getAttribute('data-goatcounter') : null,
      scriptAsync: script ? script.hasAttribute('async') : null,
      hasEyeSvg: !!(svg && svg.querySelector('path') && svg.querySelector('circle')),
      footer: !!(counter && counter.closest('footer'))
    };
  });
  check('GoatCounter: script global exato no <head>', valid.scriptSrc === '//gc.zgo.at/count.js' && valid.scriptData === 'https://juroqueaprendi.goatcounter.com/count' && valid.scriptAsync, JSON.stringify(valid));
  check('GoatCounter: contador aparece no rodapé com número real do endpoint', valid.hidden === false && valid.count === '1.234' && valid.label === 'visitas' && valid.display !== 'none' && valid.footer && /1\.234 visitas/.test(valid.text), JSON.stringify(valid));
  check('GoatCounter: ícone de olho presente no contador', valid.hasEyeSvg, JSON.stringify(valid));
  await page.close();

  // Singular
  const p1 = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  await p1.route('https://juroqueaprendi.goatcounter.com/counter/**', route => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"count":"1"}' }));
  await p1.goto(url, { waitUntil: 'load' }); await p1.waitForTimeout(500);
  const one = await p1.evaluate(() => ({ hidden: document.getElementById('visitCounter').hidden, text: document.getElementById('visitCounter').textContent.trim().replace(/\s+/g, ' ') }));
  check('GoatCounter: singular “1 visita”', one.hidden === false && one.text === '1 visita', JSON.stringify(one));
  await p1.close();

  // Resposta inválida: não pode mostrar número fictício
  const p2 = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  await p2.route('https://juroqueaprendi.goatcounter.com/counter/**', route => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"count":"abc"}' }));
  await p2.goto(url, { waitUntil: 'load' }); await p2.waitForTimeout(500);
  const invalid = await p2.evaluate(() => ({ hidden: document.getElementById('visitCounter').hidden, display: getComputedStyle(document.getElementById('visitCounter')).display }));
  check('GoatCounter: resposta inválida mantém contador oculto', invalid.hidden === true && invalid.display === 'none', JSON.stringify(invalid));
  await p2.close();

  // Campo ausente
  const p3 = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  await p3.route('https://juroqueaprendi.goatcounter.com/counter/**', route => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{}' }));
  await p3.goto(url, { waitUntil: 'load' }); await p3.waitForTimeout(500);
  const missing = await p3.evaluate(() => ({ hidden: document.getElementById('visitCounter').hidden }));
  check('GoatCounter: resposta sem “count” mantém contador oculto', missing.hidden === true, JSON.stringify(missing));
  await p3.close();

  // Erro HTTP 403 (como acontece enquanto o contador público não está habilitado)
  const p4 = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  await p4.route('https://juroqueaprendi.goatcounter.com/counter/**', route => route.fulfill({ status: 403, contentType: 'text/plain', headers: { 'Access-Control-Allow-Origin': '*' }, body: 'Forbidden' }));
  await p4.goto(url, { waitUntil: 'load' }); await p4.waitForTimeout(500);
  const forb = await p4.evaluate(() => ({ hidden: document.getElementById('visitCounter').hidden, display: getComputedStyle(document.getElementById('visitCounter')).display }));
  check('GoatCounter: erro HTTP mantém contador oculto', forb.hidden === true && forb.display === 'none', JSON.stringify(forb));
  await p4.close();
}

// ---------- 3) Checkout não configurado (placeholder) ----------
console.log('\n[3] Checkout em modo de prévia (sem link configurado)');
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'LP_CONFIG', {
      configurable: true,
      set(value) {
        const placeholder = Object.assign({}, value, { CHECKOUT_URL: 'COLOQUE_AQUI_O_LINK_DO_CHECKOUT_KIWIFY' });
        Object.defineProperty(window, 'LP_CONFIG', { value: placeholder, writable: true, configurable: true });
      },
      get() { return undefined; }
    });
  });
  await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(300);
  const before = page.url();
  const hrefs = await page.evaluate(() => Array.from(document.querySelectorAll('[data-checkout]')).map(a => a.getAttribute('href')));
  check('Placeholder: CTAs apontam para #oferta', hrefs.every(h => h === '#oferta'), JSON.stringify(hrefs));
  await page.locator('.hero-actions [data-checkout]').click(); await page.waitForTimeout(350);
  const toast = await page.evaluate(() => ({ visible: document.getElementById('toast').classList.contains('is-visible'), text: document.getElementById('toast').textContent, url: location.href, events: window.__fbqEvents || [] }));
  check('Placeholder: clique exibe aviso e não navega', toast.visible && /checkout/i.test(toast.text) && toast.url === before, JSON.stringify(toast));
  check('Placeholder: não dispara InitiateCheckout sem checkout real', !toast.events.some(e => e[0] === 'track' && e[1] === 'InitiateCheckout'), JSON.stringify(toast.events));
  await page.close();
}

// ---------- 4) Checkout configurado (simulação de produção) ----------
console.log('\n[4] Checkout configurado (URL de teste interceptada)');
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const fbqLog = [];
  page.on('console', m => { const t = m.text(); if (t.indexOf('__FBQ__') === 0) { try { fbqLog.push(JSON.parse(t.slice(7))); } catch (e) {} } });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'LP_CONFIG', {
      configurable: true,
      set(value) {
        const configured = Object.assign({}, value, { CHECKOUT_URL: 'https://checkout.example.test/kiwify' });
        Object.defineProperty(window, 'LP_CONFIG', { value: configured, writable: true, configurable: true });
      },
      get() { return undefined; }
    });
  });
  await page.route('https://checkout.example.test/**', route => route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="pt-BR"><body><h1 id="ck">Checkout de teste</h1></body></html>' }));
  await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(300);
  const links = await page.evaluate(() => Array.from(document.querySelectorAll('[data-checkout]')).map(a => ({ href: a.getAttribute('href'), target: a.getAttribute('target') })));
  check('Configurado: todos os CTAs usam a URL do config', links.every(l => l.href === 'https://checkout.example.test/kiwify'), JSON.stringify(links));
  check('Configurado: mesma aba por padrão', links.every(l => l.target === null));
  await page.locator('.hero-buy').click();
  await page.waitForLoadState('domcontentloaded').catch(() => {});
  await page.waitForTimeout(400);
  check('Configurado: clique no novo CTA do hero abre o checkout', page.url() === 'https://checkout.example.test/kiwify', page.url());
  const ic = fbqLog.find(e => e[0] === 'track' && e[1] === 'InitiateCheckout');
  check('Pixel: InitiateCheckout disparado no clique do CTA', !!ic && ic[2] && ic[2].value === 27.9 && ic[2].currency === 'BRL' && ic[2].content_name === 'Saindo do Vermelho com o Zeca', JSON.stringify(ic || fbqLog));
  await page.close();
}

// ---------- 5) CTA fixo no celular ----------
console.log('\n[5] CTA fixo no celular');
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(500);
  const state = async () => page.evaluate(() => {
    const b = document.getElementById('mobileCta');
    const cs = getComputedStyle(b);
    const btn = b.querySelector('a');
    const rect = b.getBoundingClientRect();
    return {
      display: cs.display, visibility: cs.visibility, opacity: cs.opacity,
      text: b.textContent.trim().replace(/\s+/g, ' '),
      btnText: btn.textContent.trim().replace(/\s+/g, ' '),
      href: btn.getAttribute('href'), isCheckout: btn.hasAttribute('data-checkout'),
      top: Math.round(rect.top), bottom: Math.round(rect.bottom), left: Math.round(rect.left), right: Math.round(rect.right),
      vw: window.innerWidth, vh: window.innerHeight
    };
  });
  let s = await state();
  check('Mobile CTA sempre visível já no topo', s.display === 'flex' && s.visibility === 'visible' && s.opacity === '1' && s.left >= 0 && s.right <= s.vw && s.bottom <= s.vh && s.top > s.vh - 140, JSON.stringify(s));
  check('Mobile CTA: texto de preço e botão corretos', s.text === 'Kit completo por R$ 27,90 QUERO O MEU' && s.btnText === 'QUERO O MEU' && s.href === 'https://pay.kiwify.com.br/gn9k50E' && s.isCheckout, JSON.stringify(s));
  const spots = [['#kit', 240], ['#oferta', 0], ['.final-cta', -160], ['.site-footer', 0]];
  for (const [sel, off] of spots) {
    await page.evaluate(([sel, off]) => { const el = document.querySelector(sel); window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + scrollY + off)); }, [sel, off]);
    await page.waitForTimeout(350);
    s = await state();
    check('Mobile CTA sempre visível durante a rolagem (' + sel + ')', s.display === 'flex' && s.visibility === 'visible' && s.opacity === '1' && s.left >= 0 && s.right <= s.vw && s.bottom <= s.vh && s.top > s.vh - 140, JSON.stringify(s));
  }
  await page.close();
}
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(300);
  const display = await page.evaluate(() => getComputedStyle(document.getElementById('mobileCta')).display);
  check('Mobile CTA não aparece no desktop', display === 'none', display);
  await page.close();
}

fs.writeFileSync(path.join(__dirname, 'interaction-report.json'), JSON.stringify({ ok: failures === 0, failures, total: results.length, results }, null, 2));
console.log(`\n${failures === 0 ? 'TODOS OS TESTES PASSARAM' : 'FALHAS: ' + failures} (${results.length - failures}/${results.length})`);
await browser.close();
process.exit(failures === 0 ? 0 : 1);
