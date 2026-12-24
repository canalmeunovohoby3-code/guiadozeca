/* ============================================================
   Página de vendas · Saindo do Vermelho com o Zeca
   Interações: checkout configurável, FAQ, animações, CTA mobile.
   ============================================================ */
(function () {
  'use strict';

  var cfg = window.LP_CONFIG || {};
  var PLACEHOLDER_RE = /(COLOQUE_AQUI|SEU[-_]?LINK|SEU[-_]?CODIGO|KIWIFY_AQUI|exemplo)/i;

  function getCheckoutUrl() {
    return String((window.LP_CONFIG && window.LP_CONFIG.CHECKOUT_URL) || '').trim();
  }

  function isPlaceholder(url) {
    return !url || PLACEHOLDER_RE.test(url) || !/^https?:\/\//i.test(url);
  }

  /* ---------- Toast ---------- */
  var toastEl = document.getElementById('toast');
  var toastTimer = null;
  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toastEl.classList.remove('is-visible');
    }, 4200);
  }

  /* ---------- Preço e checkout (fonte única: js/config.js) ---------- */
  function applyPrice() {
    var price = String(cfg.PRICE_LABEL || 'R$ 27,90').trim();
    document.querySelectorAll('[data-price]').forEach(function (el) {
      el.textContent = price;
    });
  }

  function getPriceValue() {
    var raw = String((window.LP_CONFIG && window.LP_CONFIG.PRICE_LABEL) || 'R$ 27,90').replace(/[^\d,.]/g, '');
    if (raw.indexOf(',') !== -1) raw = raw.replace(/\./g, '').replace(',', '.');
    var value = parseFloat(raw);
    return isFinite(value) ? value : 27.9;
  }

  function trackInitiateCheckout() {
    if (typeof window.fbq !== 'function') return;
    window.fbq('track', 'InitiateCheckout', {
      content_name: 'Saindo do Vermelho com o Zeca',
      content_category: 'Kit digital',
      content_type: 'product',
      value: getPriceValue(),
      currency: 'BRL'
    });
  }

  function setupCheckoutLinks() {
    var url = getCheckoutUrl();
    var placeholder = isPlaceholder(url);
    var newTab = Boolean(cfg.OPEN_IN_NEW_TAB);

    document.querySelectorAll('[data-checkout]').forEach(function (link) {
      link.setAttribute('href', placeholder ? '#oferta' : url);
      if (!placeholder && newTab) {
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
      } else {
        link.removeAttribute('target');
        link.removeAttribute('rel');
      }

      link.addEventListener('click', function (event) {
        var current = getCheckoutUrl();
        if (isPlaceholder(current)) {
          event.preventDefault();
          showToast('O link do checkout ainda não foi configurado. Edite o arquivo js/config.js e cole o link da Kiwify.');
          return;
        }
        // Meta Pixel: dispara InitiateCheckout somente quando o clique leva ao checkout real.
        trackInitiateCheckout();
        // Se a configuração mudou depois do carregamento, garante o destino correto.
        if (link.getAttribute('href') !== current) {
          event.preventDefault();
          if (window.LP_CONFIG && window.LP_CONFIG.OPEN_IN_NEW_TAB) {
            window.open(current, '_blank', 'noopener,noreferrer');
          } else {
            window.location.href = current;
          }
        }
      });
    });
  }

  /* ---------- Header com fundo ao rolar ---------- */
  function setupHeader() {
    var header = document.getElementById('header');
    if (!header) return;
    var ticking = false;
    function update() {
      header.classList.toggle('scrolled', window.scrollY > 18);
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    }, { passive: true });
    update();
  }

  /* ---------- Ano do rodapé ---------- */
  function setupYear() {
    var yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  }

  /* ---------- Contador público de visitas (GoatCounter) ---------- */
  function setupVisitCounter() {
    var counter = document.getElementById('visitCounter');
    var countEl = document.getElementById('visitCount');
    var labelEl = document.getElementById('visitLabel');
    if (!counter || !countEl || typeof window.fetch !== 'function') return;

    var COUNTER_URL = 'https://juroqueaprendi.goatcounter.com/counter/TOTAL.json';

    function showCount(data) {
      if (!data || data.count === undefined || data.count === null) return;
      var raw = String(data.count).trim();
      if (!/^[\d\s.,\u00A0\u202F\u2009]+$/.test(raw)) return;
      var digits = raw.replace(/\D/g, '');
      if (!digits) return;
      var value = parseInt(digits, 10);
      if (!isFinite(value) || value < 0) return;
      countEl.textContent = raw;
      if (labelEl) labelEl.textContent = value === 1 ? 'visita' : 'visitas';
      counter.hidden = false;
    }

    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = window.setTimeout(function () { if (controller) controller.abort(); }, 8000);

    window.fetch(COUNTER_URL, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      signal: controller ? controller.signal : undefined
    })
      .then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
      })
      .then(showCount)
      .catch(function () {
        counter.hidden = true;
      })
      .then(function () {
        window.clearTimeout(timer);
      });
  }

  /* ---------- Animações de entrada ---------- */
  function setupReveal() {
    var items = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
    if (!items.length) return;

    if (!('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });

    items.forEach(function (el) { observer.observe(el); });
  }

  /* ---------- FAQ (acordeão acessível) ---------- */
  function setupFaq() {
    var items = Array.prototype.slice.call(document.querySelectorAll('.faq-item'));
    if (!items.length) return;

    function setState(item, open) {
      var button = item.querySelector('.faq-q');
      var answer = item.querySelector('.faq-a');
      item.classList.toggle('is-open', open);
      if (button) button.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (answer) answer.setAttribute('aria-hidden', open ? 'false' : 'true');
    }

    items.forEach(function (item) {
      var button = item.querySelector('.faq-q');
      setState(item, item.classList.contains('is-open'));
      if (!button) return;
      button.addEventListener('click', function () {
        var willOpen = !item.classList.contains('is-open');
        items.forEach(function (other) { setState(other, false); });
        if (willOpen) setState(item, true);
      });
    });
  }

  /* ---------- CTA fixo no celular ---------- */
  function setupMobileCta() {
    var bar = document.getElementById('mobileCta');
    var hero = document.getElementById('inicio');
    if (!bar || !hero) return;

    var link = bar.querySelector('a');
    var hide = { offer: false, final: false, footer: false };

    function update() {
      var pastHero = window.scrollY > (hero.offsetTop + hero.offsetHeight * 0.58);
      var narrow = window.innerWidth <= 900;
      var show = narrow && pastHero && !hide.offer && !hide.final && !hide.footer;
      bar.classList.toggle('is-visible', show);
      bar.setAttribute('aria-hidden', show ? 'false' : 'true');
      if (link) link.setAttribute('tabindex', show ? '0' : '-1');
    }

    if ('IntersectionObserver' in window) {
      var footer = document.querySelector('.site-footer');
      var watched = [
        { el: document.getElementById('oferta'), key: 'offer' },
        { el: document.querySelector('.final-cta'), key: 'final' },
        { el: footer, key: 'footer' }
      ].filter(function (w) { return w.el; });

      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          for (var i = 0; i < watched.length; i++) {
            if (watched[i].el === entry.target) hide[watched[i].key] = entry.isIntersecting;
          }
        });
        update();
      }, { threshold: 0.06 });

      watched.forEach(function (w) { observer.observe(w.el); });
    }

    var ticking = false;
    function requestUpdate() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () { update(); ticking = false; });
    }
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);
    update();
  }

  /* ---------- Inicialização ---------- */
  function init() {
    applyPrice();
    setupCheckoutLinks();
    setupHeader();
    setupYear();
    setupVisitCounter();
    setupReveal();
    setupFaq();
    setupMobileCta();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
