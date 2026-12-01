/**
 * Formulaires de l'admin.
 * - Éditeur de texte riche léger (gras, italique, titres, listes, liens, images, citations).
 *   Le HTML produit est toujours nettoyé par le serveur avant enregistrement.
 * - Adresse (slug) remplie automatiquement depuis le titre.
 * - Images : recadrage éventuel, réduction à 1600 px et conversion WebP AVANT l'envoi
 *   (Cloudflare n'a pas de bibliothèque d'images : le navigateur fait le travail).
 * - Confirmation avant suppression, alerte si on quitte une page modifiée sans enregistrer.
 */
(function () {
  'use strict';

  /* ---------------- Confirmations ---------------- */
  document.addEventListener('submit', function (e) {
    var f = e.target;
    var submitter = e.submitter;
    var msg = (submitter && submitter.dataset.confirmClick) || f.dataset.confirm;
    if (msg && !window.confirm(msg)) { e.preventDefault(); }
  });

  /* ---------------- Sélection d'un champ en un clic ---------------- */
  document.querySelectorAll('[data-select-all]').forEach(function (el) {
    el.addEventListener('focus', function () { if (el.select) { el.select(); } });
    el.addEventListener('click', function () {
      if (el.select) { el.select(); return; }
      var r = document.createRange(); r.selectNodeContents(el);
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    });
  });

  /* ---------------- Modifications non enregistrées ---------------- */
  document.querySelectorAll('form[data-unsaved]').forEach(function (form) {
    var dirty = false;
    form.addEventListener('input', function () { dirty = true; });
    form.addEventListener('change', function () { dirty = true; });
    form.addEventListener('submit', function () { dirty = false; });
    window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  });

  /* ---------------- Adresse automatique ---------------- */
  var slugify = function (s) {
    return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 180);
  };
  document.querySelectorAll('[data-slug-from]').forEach(function (slug) {
    var src = document.querySelector('[name="' + slug.dataset.slugFrom + '"]');
    if (!src) { return; }
    var manual = slug.value !== '' && slug.value !== slugify(src.value);
    slug.addEventListener('input', function () { manual = slug.value !== ''; });
    src.addEventListener('input', function () { if (!manual) { slug.value = slugify(src.value); } });
  });

  /* ---------------- Images : recadrage, réduction, WebP ---------------- */
  var canWebp = (function () {
    try { return document.createElement('canvas').toDataURL('image/webp').indexOf('data:image/webp') === 0; } catch (e) { return false; }
  })();
  document.querySelectorAll('input[type="file"][data-resize]').forEach(function (input) {
    var info = document.createElement('span');
    info.className = 'hint'; info.setAttribute('aria-live', 'polite');
    input.insertAdjacentElement('afterend', info);
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      if (!file || !/^image\//.test(file.type) || !window.DataTransfer) { return; }
      var maxW = parseInt(input.dataset.resize, 10) || 1600;
      var ratio = input.dataset.crop ? input.dataset.crop.split(':').map(Number) : null;
      info.textContent = 'Préparation de l\'image…';
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        var sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
        if (ratio && ratio[0] && ratio[1]) {
          // Recadrage centré au format demandé
          var target = ratio[0] / ratio[1];
          if (sw / sh > target) { var nw = Math.round(sh * target); sx = Math.round((sw - nw) / 2); sw = nw; }
          else { var nh = Math.round(sw / target); sy = Math.round((sh - nh) / 2); sh = nh; }
        }
        var scale = Math.min(1, maxW / sw);
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(sw * scale); canvas.height = Math.round(sh * scale);
        canvas.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        var type = canWebp ? 'image/webp' : 'image/jpeg';
        canvas.toBlob(function (blob) {
          if (!blob) { info.textContent = ''; return; }
          var name = file.name.replace(/\.[^.]+$/, '') + (canWebp ? '.webp' : '.jpg');
          var dt = new DataTransfer();
          dt.items.add(new File([blob], name, { type: type }));
          input.files = dt.files;
          // Dimensions transmises au serveur (galerie)
          ['width', 'height'].forEach(function (k) {
            var h = input.form.querySelector('input[type="hidden"][name="' + k + '"]');
            if (!h) { h = document.createElement('input'); h.type = 'hidden'; h.name = k; input.form.appendChild(h); }
            h.value = k === 'width' ? canvas.width : canvas.height;
          });
          info.textContent = 'Image prête : ' + canvas.width + ' × ' + canvas.height + ' px, ' + Math.round(blob.size / 1024) + ' Ko (au lieu de ' + Math.round(file.size / 1024) + ' Ko).';
        }, type, 0.82);
      };
      img.onerror = function () { info.textContent = 'Image illisible.'; URL.revokeObjectURL(url); };
      img.src = url;
    });
  });

  /* ---------------- Éditeur de texte riche ---------------- */
  var TOOLS = [
    ['bold', 'G', 'Gras'], ['italic', 'I', 'Italique'], ['h2', 'T2', 'Titre'], ['h3', 'T3', 'Sous-titre'],
    ['insertUnorderedList', '•', 'Liste à puces'], ['insertOrderedList', '1.', 'Liste numérotée'],
    ['blockquote', '“', 'Citation'], ['link', 'Lien', 'Insérer un lien'], ['image', 'Image', 'Insérer une image de la médiathèque'],
    ['removeFormat', '⌫', 'Effacer la mise en forme'], ['source', '</>', 'Voir le code HTML']
  ];
  document.querySelectorAll('textarea[data-richtext]').forEach(function (ta) {
    var wrap = document.createElement('div'); wrap.className = 'rte';
    var bar = document.createElement('div'); bar.className = 'rte__bar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Mise en forme');
    var ed = document.createElement('div'); ed.className = 'rte__area'; ed.contentEditable = 'true';
    ed.setAttribute('role', 'textbox'); ed.setAttribute('aria-multiline', 'true');
    var label = document.querySelector('label[for="' + ta.id + '"]');
    if (label) { ed.setAttribute('aria-label', label.textContent.trim()); }
    ed.innerHTML = ta.value;
    // Entrée crée un vrai paragraphe <p> plutôt qu'un <div>
    try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) { /* ancien navigateur */ }
    TOOLS.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = t[1]; b.title = t[2]; b.setAttribute('aria-label', t[1] + ' ' + t[2]);
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () {
        if (t[0] === 'source') {
          var src = wrap.classList.toggle('is-source');
          if (src) { ta.value = ed.innerHTML; } else { ed.innerHTML = ta.value; }
          return;
        }
        ed.focus();
        if (t[0] === 'h2' || t[0] === 'h3' || t[0] === 'blockquote') {
          var current = document.queryCommandValue('formatBlock').toLowerCase();
          document.execCommand('formatBlock', false, current === t[0] ? 'p' : t[0]);
        } else if (t[0] === 'link') {
          var url = window.prompt('Adresse du lien (https://… ou /page) :', 'https://');
          if (url && /^(https?:\/\/|\/|mailto:|tel:)/.test(url)) { document.execCommand('createLink', false, url); }
        } else if (t[0] === 'image') {
          var img = window.prompt('Adresse de l\'image (copiez-la depuis la Médiathèque, ex. /media/abc….webp) :', '/media/');
          if (img && /^\/media\/[a-f0-9]{32}\.(webp|jpg|png)$/.test(img)) {
            var alt = window.prompt('Texte alternatif (ce que montre l\'image) :', '') || '';
            document.execCommand('insertHTML', false, '<img src="' + img + '" alt="' + alt.replace(/"/g, '&quot;') + '">');
          } else if (img) { window.alert('Utilisez une image de la Médiathèque (adresse /media/…).'); }
        } else {
          document.execCommand(t[0], false, null);
        }
        sync();
      });
      bar.appendChild(b);
    });
    var sync = function () { if (!wrap.classList.contains('is-source')) { ta.value = ed.innerHTML; } };
    ed.addEventListener('input', sync);
    // Collage : texte brut uniquement (évite d'importer les styles de Word)
    ed.addEventListener('paste', function (e) {
      e.preventDefault();
      var text = (e.clipboardData || window.clipboardData).getData('text/plain');
      document.execCommand('insertText', false, text);
    });
    // Le champ caché ne peut pas porter « required » (le navigateur ne saurait pas où pointer) : le serveur vérifie
    ta.removeAttribute('required');
    ta.classList.add('rte__source');
    ta.parentNode.insertBefore(wrap, ta);
    wrap.appendChild(bar); wrap.appendChild(ed); wrap.appendChild(ta);
    if (ta.form) { ta.form.addEventListener('submit', sync); }
  });
})();
