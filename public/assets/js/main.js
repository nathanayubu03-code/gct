/**
 * GLOBAL CARGO TRANSPORT : comportements communs.
 * JavaScript vanilla, chargé en defer. Le site reste utilisable sans lui :
 * chaque fonction ne fait qu'améliorer un contenu déjà présent dans le HTML.
 */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------
     Menu mobile (burger)
     ------------------------------------------------------------------ */
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('primary-nav');
  if (toggle && nav) {
    var setOpen = function (open) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? toggle.dataset.labelClose : toggle.dataset.labelOpen);
      toggle.querySelector('use').setAttribute('href', toggle.querySelector('use').getAttribute('href').replace(/#.*$/, open ? '#close' : '#menu'));
      // Le panneau commence sous l'en-tête, quelle que soit la position de défilement
      var h = document.getElementById('site-header');
      if (open && h) { nav.style.top = Math.max(0, h.getBoundingClientRect().bottom) + 'px'; }
      nav.classList.toggle('is-open', open);
      document.body.style.overflow = open ? 'hidden' : '';
    };
    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        setOpen(false);
        toggle.focus();
      }
    });
    // Repasse en mode bureau : on referme le menu mobile
    window.matchMedia('(min-width: 1100px)').addEventListener('change', function (mq) {
      if (mq.matches) { setOpen(false); }
    });
  }

  /* ------------------------------------------------------------------
     Méga-menu Services
     ------------------------------------------------------------------ */
  document.querySelectorAll('.has-mega > .nav-link').forEach(function (btn) {
    var panel = document.getElementById(btn.getAttribute('aria-controls'));
    if (!panel) { return; }
    var close = function () { btn.setAttribute('aria-expanded', 'false'); panel.classList.remove('is-open'); };
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      panel.classList.toggle('is-open', open);
    });
    document.addEventListener('click', function (e) {
      if (!panel.contains(e.target) && window.innerWidth >= 1100) { close(); }
    });
    panel.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { close(); btn.focus(); }
    });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { close(); }
    });
  });

  /* ------------------------------------------------------------------
     En-tête : ombre au défilement, bouton retour en haut
     ------------------------------------------------------------------ */
  var header = document.getElementById('site-header');
  var toTop = document.querySelector('.to-top');
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) { return; }
    ticking = true;
    requestAnimationFrame(function () {
      var y = window.scrollY;
      if (header) { header.classList.toggle('is-scrolled', y > 8); }
      if (toTop) { toTop.classList.toggle('is-visible', y > 600); }
      ticking = false;
    });
  }, { passive: true });
  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      var main = document.getElementById('main');
      if (main) { main.focus({ preventScroll: true }); }
    });
  }

  /* ------------------------------------------------------------------
     Onglets accessibles (boîte d'action rapide)
     ------------------------------------------------------------------ */
  document.querySelectorAll('[data-tabs]').forEach(function (box) {
    var tabs = Array.prototype.slice.call(box.querySelectorAll('[role="tab"]'));
    var select = function (tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) { tab.focus(); }
    };
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(tab, false); });
      tab.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowRight') { next = tabs[(i + 1) % tabs.length]; }
        if (e.key === 'ArrowLeft') { next = tabs[(i - 1 + tabs.length) % tabs.length]; }
        if (e.key === 'Home') { next = tabs[0]; }
        if (e.key === 'End') { next = tabs[tabs.length - 1]; }
        if (next) { e.preventDefault(); select(next, true); }
      });
    });
  });

  /* ------------------------------------------------------------------
     Numéro de suivi : mise en forme automatique GCT-AAAA-NNNNNN
     ------------------------------------------------------------------ */
  document.querySelectorAll('input[name="n"]').forEach(function (input) {
    input.addEventListener('blur', function () {
      var d = input.value.toUpperCase().replace(/[^0-9]/g, '');
      if (d.length === 10) { input.value = 'GCT-' + d.slice(0, 4) + '-' + d.slice(4); }
      else { input.value = input.value.toUpperCase().trim(); }
    });
  });

  /* ------------------------------------------------------------------
     Compteur animé des chiffres clés
     ------------------------------------------------------------------ */
  var formatNumber = function (n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  };
  var animateCount = function (el) {
    var target = parseInt(el.getAttribute('data-count'), 10) || 0;
    if (reduceMotion || target === 0) { el.textContent = formatNumber(target); return; }
    var start = null;
    var duration = 1600;
    var step = function (ts) {
      if (!start) { start = ts; }
      var p = Math.min((ts - start) / duration, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = formatNumber(Math.round(target * eased));
      if (p < 1) { requestAnimationFrame(step); }
    };
    el.textContent = '0';
    requestAnimationFrame(step);
  };

  /* ------------------------------------------------------------------
     Apparition des sections au défilement
     ------------------------------------------------------------------ */
  var revealables = document.querySelectorAll('[data-reveal], [data-map]');
  var reveal = function (el) {
    el.classList.add('is-in');
    el.querySelectorAll('[data-count]').forEach(animateCount);
  };
  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          reveal(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    revealables.forEach(function (el) { io.observe(el); });
  } else {
    revealables.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ------------------------------------------------------------------
     Carte des corridors : survol, clic, clavier
     ------------------------------------------------------------------ */
  document.querySelectorAll('[data-map]').forEach(function (map) {
    var info = map.querySelector('[data-map-info]');
    var defaultText = info ? info.textContent : '';
    var routes = map.querySelectorAll('.cmap__route');
    var show = function (route) {
      routes.forEach(function (r) { r.classList.toggle('is-active', r === route); });
      if (info) {
        info.innerHTML = '';
        var strong = document.createElement('strong');
        strong.textContent = route.dataset.name;
        info.appendChild(strong);
        info.appendChild(document.createTextNode(' : ' + route.dataset.info.replace(route.dataset.name + ' : ', '')));
      }
      // Sur la page Corridors, met en évidence la fiche correspondante
      var card = document.getElementById('corridor-' + route.dataset.slug);
      if (card) {
        document.querySelectorAll('.corridor-card.is-active').forEach(function (c) { c.classList.remove('is-active'); });
        card.classList.add('is-active');
      }
    };
    routes.forEach(function (route) {
      route.addEventListener('mouseenter', function () { show(route); });
      route.addEventListener('focus', function () { show(route); });
      route.addEventListener('click', function () {
        show(route);
        var card = document.getElementById('corridor-' + route.dataset.slug);
        if (card) { card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' }); }
      });
      route.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); route.click(); }
      });
    });
    map.addEventListener('mouseleave', function () {
      routes.forEach(function (r) { r.classList.remove('is-active'); });
      if (info) { info.textContent = defaultText; }
    });
  });

  /* ------------------------------------------------------------------
     Vidéo du hero : seulement sur grand écran, bonne connexion,
     sans économiseur de données ni demande de mouvement réduit
     ------------------------------------------------------------------ */
  var video = document.querySelector('[data-hero-video]');
  if (video) {
    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    var slow = conn && (conn.saveData || /(^|-)2g$|^3g$/.test(conn.effectiveType || ''));
    if (window.innerWidth >= 1024 && !slow && !reduceMotion) {
      video.src = video.dataset.src;
      video.play().catch(function () { /* lecture automatique refusée : l'image reste */ });
    }
  }
})();
