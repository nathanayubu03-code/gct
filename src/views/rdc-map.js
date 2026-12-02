/**
 * Carte de la RDC (image fournie par l'entreprise) avec les trajets depuis Goma
 * vers les grandes villes du pays, animés en SVG par-dessus l'image.
 *
 * Positions calculées depuis les coordonnées géographiques, calées sur le contour
 * de la carte (viewBox = taille de l'image : 867 × 849).
 * Sans JavaScript ni animation, la carte et la liste des villes restent lisibles.
 */
import { html } from '../lib/html.js';
import { icon } from '../lib/util.js';

// [ville, x, y, décalage x de l'étiquette, décalage y, ancrage, trajet depuis Goma]
export const RDC_CITIES = [
  ['Goma', 767, 320, -16, 8, 'end', false],
  ['Bukavu', 750, 357, -14, 10, 'end', true],
  ['Uvira', 763, 395, -14, 10, 'end', true],
  ['Butembo', 769, 240, -14, 8, 'end', true],
  ['Beni', 777, 225, 14, -2, 'start', true],
  ['Bunia', 812, 177, -14, -8, 'end', true],
  ['Isiro', 695, 124, 0, -16, 'middle', true],
  ['Kisangani', 587, 223, 0, -16, 'middle', true],
  ['Gemena', 345, 103, 0, -16, 'middle', true],
  ['Mbandaka', 278, 244, 0, -16, 'middle', true],
  ['Kindu', 620, 376, 0, 26, 'middle', true],
  ['Kalemie', 765, 508, -14, 8, 'end', true],
  ['Kinshasa', 147, 437, 14, -10, 'start', true],
  ['Matadi', 64, 503, 0, 28, 'middle', true],
  ['Kikwit', 303, 469, 0, 28, 'middle', true],
  ['Kananga', 463, 507, 0, -16, 'middle', true],
  ['Mbuji-Mayi', 516, 518, 0, 28, 'middle', true],
  ['Kolwezi', 599, 719, -14, 8, 'end', true],
  ['Lubumbashi', 689, 761, 14, 8, 'start', true],
];

/** Trajets sur lesquels un point circule (les plus longs, pour l'effet « partout en RDC »). */
const MOVING = ['Kinshasa', 'Lubumbashi', 'Kisangani', 'Mbandaka', 'Kalemie', 'Bunia', 'Mbuji-Mayi', 'Gemena'];

const GOMA = RDC_CITIES[0];

/** Trajet courbe de Goma vers une ville (courbe de Bézier quadratique). */
function routePath(x, y) {
  const [, gx, gy] = GOMA;
  const mx = (gx + x) / 2;
  const my = (gy + y) / 2;
  const dx = x - gx;
  const dy = y - gy;
  const len = Math.hypot(dx, dy) || 1;
  const bend = Math.min(90, len * 0.18);
  // Point de contrôle décalé perpendiculairement : les trajets s'écartent en éventail
  const cx = Math.round(mx - (dy / len) * bend);
  const cy = Math.round(my + (dx / len) * bend);
  return `M${gx} ${gy} Q${cx} ${cy} ${x} ${y}`;
}

export function rdcMap(c) {
  const { t } = c;
  const routes = RDC_CITIES.filter((r) => r[6]);
  return html`
  <figure class="rdc-map" data-map data-rdc-map>
    <div class="rdc-map__canvas">
      <img src="/assets/img/carte-rdc.webp" alt="${t('rdc_map_alt')}" width="867" height="849" loading="lazy" decoding="async">
      <svg viewBox="0 0 867 849" aria-hidden="true" focusable="false">
        <g class="rdc-map__routes">
          ${routes.map(([name, x, y], i) => html`<path id="rdc-route-${i}" class="rdc-route" d="${routePath(x, y)}" data-city="${name}"/>`)}
        </g>
        <g class="rdc-map__movers">
          ${routes.map(([name], i) => (MOVING.includes(name) ? html`
          <circle class="rdc-mover" r="7" visibility="hidden">
            <set attributeName="visibility" to="visible" begin="${(i * 0.45).toFixed(2)}s"/>
            <animateMotion dur="${4 + (i % 4)}s" begin="${(i * 0.45).toFixed(2)}s" repeatCount="indefinite" rotate="auto"><mpath href="#rdc-route-${i}"/></animateMotion>
          </circle>` : ''))}
        </g>
        <g class="rdc-map__cities">
          ${RDC_CITIES.map(([name, x, y, dx, dy, anchor], i) => html`
          <g class="rdc-city${i === 0 ? ' rdc-city--hub' : ''}">
            ${i === 0 ? html`<circle class="rdc-city__pulse" cx="${x}" cy="${y}" r="16"/>` : ''}
            <circle class="rdc-city__dot" cx="${x}" cy="${y}" r="${i === 0 ? 13 : 8}"/>
            <text x="${x + dx}" y="${y + dy}" text-anchor="${anchor}">${name}</text>
          </g>`)}
        </g>
      </svg>
    </div>
    <figcaption class="rdc-map__caption">
      <strong>${icon('pin')} ${t('rdc_hub')}</strong>
      <span>${t('rdc_cities_label')} :</span>
      <ul class="rdc-map__list">${RDC_CITIES.slice(1).map(([name]) => html`<li>${name}</li>`)}</ul>
    </figcaption>
  </figure>`;
}
