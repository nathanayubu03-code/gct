/**
 * Carte de la RDC (image fournie par l'entreprise) avec le réseau national de
 * transport reliant les grandes villes du pays, animé en SVG par-dessus l'image.
 *
 * Positions calculées depuis les coordonnées géographiques, calées sur le contour
 * de la carte (viewBox = taille de l'image : 867 × 849).
 * Sans JavaScript ni animation, la carte et la liste des villes restent lisibles.
 */
import { html } from '../lib/html.js';
import { icon } from '../lib/util.js';

// [ville, x, y, décalage x de l'étiquette, décalage y, ancrage]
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

/**
 * Réseau national : liaisons entre villes (routes principales, fleuve Congo, lacs).
 * [ville A, ville B, un point circule sur cette liaison]
 */
const LINKS = [
  ['Matadi', 'Kinshasa', true], ['Kinshasa', 'Kikwit', true], ['Kikwit', 'Kananga', false], ['Kananga', 'Mbuji-Mayi', true],
  ['Mbuji-Mayi', 'Kolwezi', false], ['Kolwezi', 'Lubumbashi', true], ['Lubumbashi', 'Kalemie', true], ['Kalemie', 'Uvira', false],
  ['Uvira', 'Bukavu', false], ['Bukavu', 'Goma', true], ['Goma', 'Butembo', true], ['Butembo', 'Beni', false], ['Beni', 'Bunia', false],
  ['Bunia', 'Isiro', true], ['Isiro', 'Kisangani', false], ['Beni', 'Kisangani', true], ['Kisangani', 'Kindu', true],
  ['Kindu', 'Bukavu', false], ['Kindu', 'Kalemie', false], ['Kisangani', 'Mbandaka', true], ['Mbandaka', 'Kinshasa', true],
  ['Mbandaka', 'Gemena', false], ['Kindu', 'Kananga', false],
];

/** Grandes villes signalées par un cercle animé (aucune n'est mise en avant plus qu'une autre). */
const HUBS = ['Kinshasa', 'Lubumbashi', 'Kisangani', 'Goma'];

const byName = Object.fromEntries(RDC_CITIES.map((c) => [c[0], c]));

/** Liaison légèrement courbe entre deux villes. */
function linkPath(a, b) {
  const [, x1, y1] = byName[a];
  const [, x2, y2] = byName[b];
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const bend = Math.min(40, len * 0.12);
  const cx = Math.round((x1 + x2) / 2 - ((y2 - y1) / len) * bend);
  const cy = Math.round((y1 + y2) / 2 + ((x2 - x1) / len) * bend);
  return `M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}`;
}

export function rdcMap(c) {
  const { t } = c;
  return html`
  <figure class="rdc-map" data-map data-rdc-map>
    <div class="rdc-map__canvas">
      <img src="/assets/img/carte-rdc.webp" alt="${t('rdc_map_alt')}" width="867" height="849" loading="lazy" decoding="async">
      <svg viewBox="0 0 867 849" aria-hidden="true" focusable="false">
        <g class="rdc-map__routes">
          ${LINKS.map(([a, b], i) => html`<path id="rdc-link-${i}" class="rdc-route" d="${linkPath(a, b)}"/>`)}
        </g>
        <g class="rdc-map__movers">
          ${LINKS.map(([, , moving], i) => (moving ? html`
          <circle class="rdc-mover" r="7" visibility="hidden">
            <set attributeName="visibility" to="visible" begin="${(i * 0.3).toFixed(2)}s"/>
            <animateMotion dur="${3 + (i % 3)}s" begin="${(i * 0.3).toFixed(2)}s" repeatCount="indefinite" keyPoints="0;1;0" keyTimes="0;0.5;1" calcMode="linear"><mpath href="#rdc-link-${i}"/></animateMotion>
          </circle>` : ''))}
        </g>
        <g class="rdc-map__cities">
          ${RDC_CITIES.map(([name, x, y, dx, dy, anchor]) => html`
          <g class="rdc-city${HUBS.includes(name) ? ' rdc-city--hub' : ''}">
            ${HUBS.includes(name) ? html`<circle class="rdc-city__pulse" cx="${x}" cy="${y}" r="12"/>` : ''}
            <circle class="rdc-city__dot" cx="${x}" cy="${y}" r="${HUBS.includes(name) ? 10 : 8}"/>
            <text x="${x + dx}" y="${y + dy}" text-anchor="${anchor}">${name}</text>
          </g>`)}
        </g>
      </svg>
    </div>
    <figcaption class="rdc-map__caption">
      <strong>${icon('route')} ${t('rdc_network')}</strong>
      <span>${t('rdc_cities_label')} :</span>
      <ul class="rdc-map__list">${RDC_CITIES.map(([name]) => name).sort((a, b) => a.localeCompare(b, "fr")).map((name) => html`<li>${name}</li>`)}</ul>
    </figcaption>
  </figure>`;
}
