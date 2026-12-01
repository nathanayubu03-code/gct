/**
 * Carte SVG schématique des corridors, générée depuis les tables corridors
 * et corridor_points (coordonnées éditables dans l'admin, viewBox 0 0 800 500).
 * Lisible sans JavaScript : main.js ajoute seulement le survol et le clic.
 */
import { html } from '../lib/html.js';
import { all } from '../lib/db.js';
import { modeLabel } from '../lib/util.js';

export async function loadCorridors(c) {
  const [corridors, points] = await Promise.all([
    all(c.db, 'SELECT * FROM corridors WHERE is_active = 1 ORDER BY sort_order, id'),
    all(c.db, 'SELECT * FROM corridor_points ORDER BY corridor_id, sort_order, id'),
  ]);
  return corridors.map((co) => ({ ...co, points: points.filter((p) => p.corridor_id === co.id) }));
}

export const corridorModes = (c, modes) =>
  String(modes || '').split(',').map((m) => m.trim()).filter(Boolean).map((m) => modeLabel(c, m)).join(', ');

// Position des étiquettes pour éviter les chevauchements : [dx, dy, ancrage]
const LABEL_POS = {
  Goma: [-14, 6, 'end'], 'Gisenyi/Rubavu': [8, -12, 'start'], Bukavu: [-12, 6, 'end'],
  Butembo: [-12, 6, 'end'], Beni: [-12, 6, 'end'], Bunia: [12, 0, 'start'],
  Kisangani: [0, -16, 'middle'], Kinshasa: [0, -16, 'middle'], Matadi: [0, 26, 'middle'],
  Kampala: [0, -16, 'middle'], Nairobi: [12, -6, 'start'], Mombasa: [-12, 22, 'end'],
  Kigali: [12, 20, 'start'], 'Dar es Salaam': [-12, 6, 'end'], Lubumbashi: [12, 5, 'start'],
};

export function corridorMap(c, corridors, withInfo = true) {
  const { t, tr } = c;
  const cities = new Map();
  for (const co of corridors) {
    for (const p of co.points) {
      if (!cities.has(p.name) || p.is_hub) cities.set(p.name, p);
    }
  }
  const routes = corridors.filter((co) => co.points.length >= 2).map((co) => {
    const d = co.points.map((p, i) => `${i ? ' L' : 'M'}${p.x} ${p.y}`).join('');
    const style = ['dashed', 'water'].includes(co.line_style) ? ` cmap__line--${co.line_style}` : '';
    const info = `${tr(co, 'name')} : ${tr(co, 'lead_time')}. ${corridorModes(c, co.modes)}.` + (co.border_posts ? ` ${co.border_posts}.` : '');
    return html`
      <g class="cmap__route" tabindex="0" role="button" data-slug="${co.slug}" data-name="${tr(co, 'name')}" data-info="${info}" aria-label="${info}">
        <path class="cmap__hit" d="${d}"/>
        <path class="cmap__line${style}" d="${d}"/>
      </g>`;
  });
  const points = [...cities.entries()].map(([name, p]) => {
    const [dx, dy, anchor] = LABEL_POS[name] || [12, 5, 'start'];
    const goma = name === 'Goma';
    if (p.is_border && !p.is_hub) {
      return html`<rect class="cmap__border" x="${p.x - 6}" y="${p.y - 6}" width="12" height="12" transform="rotate(45 ${p.x} ${p.y})"><title>${name}</title></rect>`;
    }
    return html`<circle class="cmap__city${p.is_hub ? ' cmap__city--hub' : ''}${goma ? ' cmap__city--goma' : ''}" cx="${p.x}" cy="${p.y}" r="${goma ? 10 : 7}"/>
      <text class="cmap__label${goma ? ' cmap__label--goma' : ''}" x="${p.x + dx}" y="${p.y + dy}" text-anchor="${anchor}">${name}</text>`;
  });

  return html`
  <figure class="corridor-map" data-map>
    <svg viewBox="0 0 800 500" role="group" aria-labelledby="cmap-title">
      <title id="cmap-title">${t('map_title')}</title>
      <rect x="0" y="0" width="800" height="500" fill="#E3F1FA"/>
      <path class="cmap__land" d="M28 40 H760 Q790 120 778 250 Q770 330 795 460 V500 H28 Q40 420 24 340 Q10 300 28 260 Z"/>
      <ellipse class="cmap__lake" cx="478" cy="290" rx="13" ry="36"/>
      <ellipse class="cmap__lake" cx="645" cy="195" rx="38" ry="30"/>
      <ellipse class="cmap__lake" cx="520" cy="405" rx="10" ry="58" transform="rotate(-18 520 405)"/>
      <text class="cmap__country" x="200" y="400">RDC</text>
      <text class="cmap__country" x="575" y="105">OUGANDA</text>
      <text class="cmap__country" x="705" y="130">KENYA</text>
      <text class="cmap__country" x="600" y="372">RWANDA</text>
      <text class="cmap__country" x="650" y="420">TANZANIE</text>
      ${routes}
      ${points}
    </svg>
    <ul class="cmap-legend">
      <li><svg viewBox="0 0 30 12" aria-hidden="true"><path d="M2 6h26" stroke="#006FB3" stroke-width="4" stroke-linecap="round"/></svg>${t('map_legend_road')}</li>
      <li><svg viewBox="0 0 30 12" aria-hidden="true"><path d="M2 6h26" stroke="#0093DD" stroke-width="4" stroke-dasharray="8 5"/></svg>${t('map_legend_water')}</li>
      <li><svg viewBox="0 0 30 12" aria-hidden="true"><path d="M2 6h26" stroke="#8A9BAB" stroke-width="3.5" stroke-dasharray="2 7" stroke-linecap="round"/></svg>${t('map_legend_link')}</li>
      <li><svg viewBox="0 0 30 12" aria-hidden="true"><rect x="10" y="1" width="9" height="9" fill="#E8890C" transform="rotate(45 15 6)"/></svg>${t('map_legend_border')}</li>
    </ul>
    ${withInfo ? html`<figcaption class="cmap-info" aria-live="polite" data-map-info>${t('corridors_lead')}</figcaption>` : ''}
  </figure>`;
}
