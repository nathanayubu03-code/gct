/**
 * Calculateurs de la page Outils : poids volumétrique et convertisseur d'unités.
 * Les coefficients viennent des paramètres de l'admin (attributs data-coef-*).
 */
(function () {
  'use strict';
  var num = function (v) { var n = parseFloat(String(v).replace(',', '.')); return isFinite(n) && n > 0 ? n : 0; };
  var fmt = function (n, d) { return n.toLocaleString(document.documentElement.lang || 'fr', { maximumFractionDigits: d === undefined ? 2 : d }); };

  document.querySelectorAll('[data-calc]').forEach(function (form) {
    var coefAir = num(form.dataset.coefAir) || 6000;
    var coefRoad = num(form.dataset.coefRoad) || 333;
    var coefSea = num(form.dataset.coefSea) || 1000;
    var out = function (k, v) { form.querySelector('[data-out="' + k + '"]').textContent = v; };
    var update = function () {
      var l = num(form.l.value), w = num(form.w.value), h = num(form.h.value);
      var q = Math.max(1, Math.round(num(form.q.value)) || 1), kg = num(form.kg.value);
      if (!(l && w && h)) { ['m3', 'air', 'road', 'sea'].forEach(function (k) { out(k, '—'); }); return; }
      var m3 = (l * w * h / 1e6) * q;
      var air = (l * w * h / coefAir) * q;           // poids volumétrique aérien
      var road = m3 * coefRoad;                       // 1 m³ = 333 kg par défaut
      var seaUnits = Math.max(kg / coefSea, m3);      // unité payante : le plus grand entre tonnes et m³
      var taxable = function (vol) { return kg ? Math.max(kg, vol) : vol; };
      out('m3', fmt(m3, 3) + ' m³');
      out('air', fmt(taxable(air)) + ' kg');
      out('road', fmt(taxable(road)) + ' kg');
      out('sea', fmt(seaUnits, 3) + ' UP');
    };
    form.addEventListener('input', update);
    update();
  });

  document.querySelectorAll('[data-converter] .converter__row').forEach(function (row) {
    var f = num(row.dataset.factor);
    var a = row.querySelector('[data-side="a"]'), b = row.querySelector('[data-side="b"]');
    a.addEventListener('input', function () { b.value = a.value === '' ? '' : +(num(a.value) * f).toFixed(4); });
    b.addEventListener('input', function () { a.value = b.value === '' ? '' : +(num(b.value) / f).toFixed(4); });
  });
})();
