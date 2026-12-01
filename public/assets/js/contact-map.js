/**
 * Carte OpenStreetMap de la page Contact.
 * Leaflet (hébergé avec le site) et les tuiles ne sont chargés qu'au clic
 * sur « Afficher la carte », pour économiser les données mobiles.
 */
(function () {
  'use strict';
  var box = document.querySelector('[data-map-box]');
  if (!box) { return; }
  var btn = box.querySelector('[data-map-load]');
  var load = function (tag, attrs) {
    return new Promise(function (resolve, reject) {
      var el = document.createElement(tag);
      Object.keys(attrs).forEach(function (k) { el[k] = attrs[k]; });
      el.onload = resolve; el.onerror = reject;
      document.head.appendChild(el);
    });
  };
  btn.addEventListener('click', function () {
    btn.disabled = true;
    Promise.all([
      load('link', { rel: 'stylesheet', href: '/assets/vendor/leaflet/leaflet.css' }),
      load('script', { src: '/assets/vendor/leaflet/leaflet.js' })
    ]).then(function () {
      var lat = parseFloat(box.dataset.lat), lng = parseFloat(box.dataset.lng);
      box.innerHTML = '';
      box.classList.add('is-loaded');
      var map = window.L.map(box, { scrollWheelZoom: false }).setView([lat, lng], parseInt(box.dataset.zoom, 10) || 15);
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }).addTo(map);
      window.L.marker([lat, lng]).addTo(map).bindPopup(box.dataset.label).openPopup();
    }).catch(function () { btn.disabled = false; });
  });
})();
