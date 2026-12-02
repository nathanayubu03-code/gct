/**
 * Formulaires : devis en plusieurs étapes, validation, sauvegarde automatique.
 * Sans ce script, les formulaires restent complets et le serveur valide tout.
 */
(function () {
  'use strict';

  var lang = document.documentElement.lang || 'fr';
  var num = function (v) { var n = parseFloat(String(v || '').replace(',', '.')); return isFinite(n) && n > 0 ? n : 0; };
  var fmt = function (n, d) { return n.toLocaleString(lang, { maximumFractionDigits: d === undefined ? 2 : d }); };
  var storage = (function () {
    // Le navigateur peut refuser le stockage (navigation privée) : le formulaire marche quand même
    try { var k = '__t'; localStorage.setItem(k, k); localStorage.removeItem(k); return localStorage; } catch (e) { return null; }
  })();

  // Un message d'erreur ou de succès reçoit le focus, pour les lecteurs d'écran
  var focusMe = document.querySelector('[data-focus]');
  if (focusMe) { focusMe.focus(); }

  // La demande vient d'être envoyée : on efface le brouillon
  var done = document.querySelector('[data-quote-done]');
  if (done && storage) { storage.removeItem(done.dataset.quoteDone); }

  /* ------------------------------------------------------------------
     Contrôle d'un champ (règles HTML + fichiers + téléphone)
     ------------------------------------------------------------------ */
  var phoneOk = function (v) {
    var d = String(v).replace(/\D/g, '');
    return /^0?[89]\d{8}$/.test(d) || /^243[89]\d{8}$/.test(d) || (String(v).trim().charAt(0) === '+' && d.length >= 8 && d.length <= 15);
  };
  var setError = function (input, msg) {
    var field = input.closest('.field') || input.parentNode;
    var el = field.querySelector('.field__error[data-js]');
    if (msg) {
      if (!el) {
        el = document.createElement('span');
        el.className = 'field__error'; el.setAttribute('data-js', '');
        el.id = 'je-' + (input.id || input.name);
        field.appendChild(el);
      }
      el.textContent = msg;
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', el.id);
    } else {
      if (el) { el.remove(); }
      input.removeAttribute('aria-invalid');
    }
  };
  var messages = {
    fr: { required: 'Ce champ est obligatoire.', email: 'Adresse e-mail invalide.', phone: 'Numéro invalide. Exemple : 0810 750 453 ou +243 810 750 453.' },
    en: { required: 'This field is required.', email: 'Invalid email address.', phone: 'Invalid number. Example: +243 810 750 453.' },
    sw: { required: 'Sehemu hii ni lazima.', email: 'Barua pepe si sahihi.', phone: 'Namba si sahihi. Mfano : +243 810 750 453.' }
  }[lang] || {};
  var checkInput = function (input) {
    if (input.type === 'hidden' || input.disabled || input.closest('.hp')) { return true; }
    var v = input.value.trim();
    var msg = '';
    if (input.required && !v && input.type !== 'radio') { msg = messages.required; }
    else if (v && input.type === 'email' && !/^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(v)) { msg = messages.email; }
    else if (v && input.hasAttribute('data-phone') && !phoneOk(v)) { msg = messages.phone; }
    else if (input.type === 'file' && input.files && input.files[0]) {
      var f = input.files[0];
      var accept = (input.accept || '').split(',');
      if (num(input.dataset.maxSize) && f.size > num(input.dataset.maxSize)) { msg = input.dataset.sizeError; }
      else if (accept.length && accept[0] && accept.indexOf(f.type) === -1) { msg = input.dataset.typeError; }
    } else if (input.type === 'file' && input.required && !(input.files && input.files[0])) { msg = messages.required; }
    setError(input, msg);
    return !msg;
  };
  var checkScope = function (scope) {
    var ok = true, first = null;
    scope.querySelectorAll('input, select, textarea').forEach(function (i) {
      if (!checkInput(i)) { ok = false; first = first || i; }
    });
    // Groupe de cases dont au moins une doit être cochée (modes de transport)
    scope.querySelectorAll('[data-required-group]').forEach(function (g) {
      var any = g.querySelector('input:checked');
      var err = scope.querySelector('[data-error-for="' + g.dataset.requiredGroup + '"]');
      if (err) { err.hidden = !!any; }
      if (!any) { ok = false; first = first || g.querySelector('input'); }
    });
    // Bouton radio obligatoire
    scope.querySelectorAll('input[type="radio"][required]').forEach(function (r) {
      if (!scope.querySelector('input[name="' + r.name + '"]:checked')) { ok = false; first = first || r; }
    });
    if (first) { first.focus(); }
    return ok;
  };

  // Un champ en erreur est revérifié pendant la saisie : le message disparaît avant
  // que la personne touche le bouton d'envoi (sinon la page bouge sous son doigt).
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (el.matches && el.matches('[aria-invalid="true"]')) { checkInput(el); }
  });

  // Formulaires simples (contact, candidature, demande rapide)
  document.querySelectorAll('form[data-validate]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      if (!checkScope(form)) { e.preventDefault(); return; }
      var btn = form.querySelector('[type="submit"]');
      if (btn) { btn.disabled = true; btn.classList.add('is-loading'); }
    });
    form.addEventListener('change', function (e) { if (e.target.matches('input, select, textarea')) { checkInput(e.target); } });
  });

  /* ------------------------------------------------------------------
     Devis en plusieurs étapes
     ------------------------------------------------------------------ */
  var form = document.querySelector('[data-quote-form]');
  if (!form) { return; }
  var steps = Array.prototype.slice.call(form.querySelectorAll('[data-step]'));
  var items = document.querySelectorAll('[data-stepper-item]');
  var bar = document.querySelector('[data-progress]');
  var prev = form.querySelector('[data-prev]');
  var next = form.querySelector('[data-next]');
  var submit = form.querySelector('[data-submit]');
  var current = 0;
  form.classList.add('is-stepped');

  var show = function (i, focus) {
    current = Math.max(0, Math.min(i, steps.length - 1));
    steps.forEach(function (s, k) { s.hidden = k !== current; });
    items.forEach(function (it, k) {
      it.classList.toggle('is-done', k < current);
      it.classList.toggle('is-current', k === current);
      if (k === current) { it.setAttribute('aria-current', 'step'); } else { it.removeAttribute('aria-current'); }
    });
    if (bar) { bar.style.width = ((current + 1) / steps.length * 100) + '%'; }
    prev.hidden = current === 0;
    next.hidden = current === steps.length - 1;
    submit.hidden = current !== steps.length - 1;
    if (focus) {
      var legend = steps[current].querySelector('legend');
      legend.setAttribute('tabindex', '-1');
      legend.focus();
      steps[current].scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  };

  // Étape 3 : poids, volume ou dimensions, au moins un des trois
  var sizeOk = function () {
    var f = form.elements;
    var ok = num(f.weight_kg.value) || num(f.volume_m3.value) || (num(f.length_cm.value) && num(f.width_cm.value) && num(f.height_cm.value));
    var err = form.querySelector('[data-error-for="size"]');
    if (err) { err.hidden = !!ok; }
    return !!ok;
  };
  var stepValid = function (i) {
    var ok = checkScope(steps[i]);
    if (i === 2 && !sizeOk()) { ok = false; if (ok === false) { form.elements.weight_kg.focus(); } }
    if (i === 4 && form.elements.reply_pref.value === 'email' && !form.elements.email.value.trim()) {
      setError(form.elements.email, messages.required); form.elements.email.focus(); ok = false;
    }
    return ok;
  };

  next.addEventListener('click', function () { if (stepValid(current)) { show(current + 1, true); } });
  prev.addEventListener('click', function () { show(current - 1, true); });
  // Entrée dans un champ : passe à l'étape suivante au lieu d'envoyer
  form.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT' && current < steps.length - 1) { e.preventDefault(); next.click(); }
  });
  form.addEventListener('submit', function (e) {
    for (var i = 0; i < steps.length; i++) {
      if (!stepValid(i)) { e.preventDefault(); show(i, false); stepValid(i); return; }
    }
    submit.disabled = true; submit.classList.add('is-loading');
  });

  // Après une erreur serveur, on ouvre l'étape qui contient le premier champ fautif
  var firstErr = form.querySelector('[aria-invalid="true"], .field__error:not([hidden])');
  var startStep = 0;
  if (firstErr) { steps.forEach(function (s, k) { if (s.contains(firstErr) && !startStep) { startStep = k; } }); }

  /* ------------------------------------------------------------------
     Sauvegarde automatique du brouillon dans le navigateur
     ------------------------------------------------------------------ */
  var key = form.dataset.draftKey;
  var notice = document.querySelector('[data-draft-notice]');
  var skip = ['_ft', 'website', 'attachment', 'depart'];
  var save = function () {
    if (!storage) { return; }
    var data = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || skip.indexOf(el.name) !== -1 || el.type === 'file') { return; }
      if (el.type === 'checkbox') { data[el.name] = data[el.name] || []; if (el.checked) { data[el.name].push(el.value); } }
      else if (el.type === 'radio') { if (el.checked) { data[el.name] = el.value; } }
      else { data[el.name] = el.value; }
    });
    data._step = current;
    try { storage.setItem(key, JSON.stringify(data)); } catch (e) { /* stockage plein */ }
  };
  var restore = function () {
    if (!storage) { return false; }
    var data;
    try { data = JSON.parse(storage.getItem(key) || 'null'); } catch (e) { data = null; }
    if (!data) { return false; }
    var restored = false;
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || !(el.name in data) || skip.indexOf(el.name) !== -1 || el.type === 'file') { return; }
      var val = data[el.name];
      if (el.type === 'checkbox') {
        // Ne remplace pas un choix déjà prérempli depuis l'accueil
        if (val.length) { el.checked = val.indexOf(el.value) !== -1; restored = true; }
      } else if (el.type === 'radio') { el.checked = el.value === val; }
      else if (!el.value && val) { el.value = val; restored = true; }
    });
    return restored;
  };
  // Les erreurs serveur renvoient les valeurs saisies : on ne restaure alors pas le brouillon
  if (!firstErr && restore() && notice) { notice.hidden = false; }
  var timer;
  form.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(save, 400); });
  form.addEventListener('change', save);
  var clear = document.querySelector('[data-draft-clear]');
  if (clear) {
    clear.addEventListener('click', function () {
      if (storage) { storage.removeItem(key); }
      form.reset(); notice.hidden = true; show(0, true); updateCalc();
    });
  }

  /* ------------------------------------------------------------------
     Calcul en direct : volume, poids taxable, estimation indicative
     ------------------------------------------------------------------ */
  var live = form.querySelector('[data-calc-live]');
  var tariffs = [];
  var tEl = document.getElementById('tariffs-data');
  if (tEl) { try { tariffs = JSON.parse(tEl.textContent); } catch (e) { tariffs = []; } }
  var updateCalc = function () {
    if (!live) { return; }
    var f = form.elements;
    var qty = Math.max(1, Math.round(num(f.packages_count.value)) || 1);
    var m3 = num(f.volume_m3.value);
    if (!m3 && num(f.length_cm.value) && num(f.width_cm.value) && num(f.height_cm.value)) {
      m3 = num(f.length_cm.value) * num(f.width_cm.value) * num(f.height_cm.value) / 1e6 * qty;
    }
    var kg = num(f.weight_kg.value);
    var checked = form.querySelector('input[name="modes"]:checked');
    var mode = checked ? checked.value : 'road';
    var vol = m3 ? (mode === 'air' ? m3 * 1e6 / (num(form.dataset.coefAir) || 6000) : mode === 'sea' ? m3 * (num(form.dataset.coefSea) || 1000) : m3 * (num(form.dataset.coefRoad) || 333)) : 0;
    var chargeable = Math.max(kg, vol);
    live.hidden = !(m3 || kg);
    live.querySelector('[data-live="m3"]').textContent = m3 ? fmt(m3, 3) + ' m³' : '—';
    live.querySelector('[data-live="kg"]').textContent = chargeable ? fmt(chargeable) + ' kg' : '—';
    var estBox = live.querySelector('[data-live-estimate]');
    if (estBox) {
      var o = (f.origin_city.value || '').trim().toLowerCase(), d = (f.dest_city.value || '').trim().toLowerCase();
      var tr = tariffs.filter(function (x) { return x.mode === mode && x.origin.toLowerCase() === o && x.destination.toLowerCase() === d; })[0];
      var usd = 0;
      if (tr && chargeable) {
        usd = Math.max(tr.price_per_kg ? chargeable * tr.price_per_kg : 0, tr.price_per_m3 && m3 ? m3 * tr.price_per_m3 : 0, tr.minimum_charge || 0);
      }
      estBox.hidden = !usd;
      estBox.querySelector('[data-live="usd"]').textContent = usd ? '≈ ' + fmt(Math.round(usd), 0) + ' USD' : '—';
      // Équivalent en francs congolais au taux réglé dans l'admin
      var rate = num(form.dataset.usdCdf);
      estBox.querySelector('[data-live="cdf"]').textContent = usd && rate ? '≈ ' + fmt(Math.round(usd * rate / 100) * 100, 0) + ' CDF' : '';
    }
  };
  form.addEventListener('input', updateCalc);
  form.addEventListener('change', updateCalc);

  // Aide sur l'Incoterm choisi
  var inco = form.querySelector('[data-inco-select]');
  var incoHelp = form.querySelector('[data-inco-help]');
  if (inco && incoHelp) {
    var defaultHelp = incoHelp.innerHTML;
    var upd = function () {
      var opt = inco.options[inco.selectedIndex];
      if (opt && opt.dataset.help) { incoHelp.textContent = opt.dataset.help; } else { incoHelp.innerHTML = defaultHelp; }
    };
    inco.addEventListener('change', upd); upd();
  }

  // Le bouton WhatsApp flottant ne doit pas recouvrir « Envoyer » sur téléphone
  var wa = document.querySelector('.wa-float');
  var navBar = form.querySelector('[data-quote-nav]');
  if (wa && navBar && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      wa.classList.toggle('is-hidden', entries[0].isIntersecting);
    }).observe(navBar);
  }

  show(startStep, false);
  updateCalc();
})();
