/**
 * Espace d'administration : menu repliable et gestion de l'inactivité.
 * - Le serveur ferme la session après 30 minutes sans requête.
 * - Pendant une saisie longue (article, expédition), ce script prévient le serveur
 *   toutes les 5 minutes que la personne est active, pour ne pas perdre son travail.
 * - Après 28 minutes sans aucune activité, un avertissement s'affiche ; à 30 minutes,
 *   retour à la page de connexion.
 */
(function () {
  'use strict';
  var root = document.documentElement;
  var toggle = document.querySelector('[data-nav-toggle]');
  var desktop = window.matchMedia('(min-width: 1024px)');
  if (toggle) {
    var sync = function () {
      var open = desktop.matches ? !root.classList.contains('nav-collapsed') : root.classList.contains('nav-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    toggle.addEventListener('click', function () {
      if (desktop.matches) {
        root.classList.toggle('nav-collapsed');
        try { localStorage.setItem('gct-admin-nav', root.classList.contains('nav-collapsed') ? 'collapsed' : 'open'); } catch (e) { /* rien */ }
      } else {
        root.classList.toggle('nav-open');
      }
      sync();
    });
    // Un clic hors du menu le referme sur téléphone
    document.addEventListener('click', function (e) {
      if (root.classList.contains('nav-open') && !e.target.closest('#sidebar') && !e.target.closest('[data-nav-toggle]')) {
        root.classList.remove('nav-open'); sync();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && root.classList.contains('nav-open')) { root.classList.remove('nav-open'); sync(); toggle.focus(); }
    });
    sync();
  }

  var idleMinutes = parseInt(document.body.dataset.idleMinutes || '0', 10);
  if (!idleMinutes) { return; }
  var lastActivity = Date.now();
  var lastPing = Date.now();
  var warning = document.querySelector('[data-idle-warning]');
  var count = document.querySelector('[data-idle-count]');
  var ping = function () {
    lastPing = Date.now();
    fetch('/admin/ping', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) {
      if (r.redirected || (r.status !== 204 && r.status !== 200)) { window.location.href = '/admin/connexion?expire=1'; }
    }).catch(function () { /* coupure réseau : on réessaiera */ });
  };
  ['keydown', 'mousedown', 'touchstart', 'input', 'scroll'].forEach(function (ev) {
    document.addEventListener(ev, function () {
      lastActivity = Date.now();
      if (warning && !warning.hidden) { warning.hidden = true; }
    }, { passive: true, capture: true });
  });
  var stay = document.querySelector('[data-idle-stay]');
  if (stay) { stay.addEventListener('click', function () { lastActivity = Date.now(); warning.hidden = true; ping(); }); }

  setInterval(function () {
    var idle = (Date.now() - lastActivity) / 60000;
    if (idle >= idleMinutes) { window.location.href = '/admin/connexion?expire=1'; return; }
    if (idle >= idleMinutes - 2 && warning) {
      var left = Math.max(0, Math.round((idleMinutes * 60000 - (Date.now() - lastActivity)) / 1000));
      count.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
      if (warning.hidden) { warning.hidden = false; stay.focus(); }
    }
    // Activité récente sans requête serveur depuis 5 minutes : on garde la session ouverte
    if (idle < 1 && Date.now() - lastPing > 5 * 60000) { ping(); }
  }, 1000);
})();
