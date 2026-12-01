/**
 * Corridors (carte interactive + fiches lisibles sans JavaScript)
 * et suivi d'expédition (sans compte, limité par IP contre l'énumération).
 */
import { html, raw } from '../lib/html.js';
import { all, one } from '../lib/db.js';
import { icon, modeIcon, modeLabel, SHIPMENT_STATUSES } from '../lib/util.js';
import { rateLimited } from '../lib/security.js';
import { layout } from '../views/layout.js';
import { pageHead, ctaBlock, shareButtons } from '../views/components.js';
import { loadCorridors, corridorMap, corridorModes } from '../views/corridor-map.js';

export async function corridorsPage(c) {
  const { t, tr } = c;
  const corridors = await loadCorridors(c);
  const body = html`
${pageHead(t('corridors_title'), t('corridors_lead'))}
<section class="section">
  <div class="wrap">
    <p class="muted">${t('corridors_map_help')}</p>
    ${corridorMap(c, corridors)}
  </div>
</section>
<section class="section section--ice" aria-labelledby="axes-title">
  <div class="wrap">
    <h2 id="axes-title">${t('corridors_list_title')}</h2>
    <div class="grid grid--2">
      ${corridors.map((co) => html`
      <article class="card corridor-card" id="corridor-${co.slug}">
        <div class="corridor-card__modes">${co.modes.split(',').map((m) => html`<span class="badge badge--plain">${icon(modeIcon(m.trim()))}${modeLabel(c, m.trim())}</span>`)}</div>
        <h3>${tr(co, 'name')}</h3>
        <p class="corridor-card__route">${co.points.map((p) => p.name).join(' → ')}</p>
        <dl class="facts">
          ${tr(co, 'lead_time') ? html`<div><dt>${t('indicative_lead_time')}</dt><dd>${tr(co, 'lead_time')}</dd></div>` : ''}
          ${co.border_posts ? html`<div><dt>${t('border_posts')}</dt><dd>${co.border_posts}</dd></div>` : ''}
          <div><dt>${t('modes')}</dt><dd>${corridorModes(c, co.modes)}</dd></div>
        </dl>
        ${tr(co, 'remarks') ? html`<p class="muted">${tr(co, 'remarks')}</p>` : ''}
      </article>`)}
    </div>
    <p class="notice notice--warn mt-2">${icon('info')} ${t('lead_time_disclaimer')}</p>
  </div>
</section>
${ctaBlock(c)}`;
  return layout(c, { title: t('nav_corridors'), description: t('corridors_lead'), nav: 'corridors', breadcrumbs: [[t('nav_corridors'), null]] }, body);
}

/** « gct 2026 123 » → « GCT-2026-000123 » ; '' si le format est impossible. */
export function normalizeTracking(input) {
  const s = String(input || '').toUpperCase().replace(/\s+/g, '');
  const m = /^GCT-?(\d{4})-?(\d{1,6})$/.exec(s) || /^(\d{4})-?(\d{6})$/.exec(s);
  return m ? `GCT-${m[1]}-${m[2].padStart(6, '0')}` : '';
}

export async function trackingPage(c) {
  const { t } = c;
  const input = (c.url.searchParams.get('n') || '').slice(0, 30);
  const number = normalizeTracking(input);
  let shipment = null;
  let events = [];
  let error = '';

  if (input) {
    // 20 recherches par 10 minutes et par adresse IP : empêche de deviner les numéros en série
    if (await rateLimited(c.db, c.ip, 'tracking', 20, 600)) {
      error = t('form_error_rate');
    } else if (!number) {
      error = t('tracking_bad_format');
    } else {
      // Seules les colonnes publiques sont lues : ni valeur, ni documents, ni notes internes
      shipment = await one(c.db,
        `SELECT id, tracking_number, mode, origin, destination, current_status, estimated_delivery, delivered_at
           FROM shipments WHERE tracking_number = ?`, number);
      if (shipment) {
        events = await all(c.db,
          'SELECT status, event_at, location, public_comment FROM shipment_events WHERE shipment_id = ? ORDER BY substr(event_at, 1, 16) DESC, id DESC', shipment.id);
      } else {
        error = t('tracking_not_found');
      }
    }
  }

  const family = shipment ? SHIPMENT_STATUSES[shipment.current_status] || 'transit' : '';
  const shareUrl = shipment ? c.abs('/suivi?n=' + shipment.tracking_number) : '';

  const body = html`
${pageHead(t('tracking_title'), t('tracking_lead'))}
<section class="section">
  <div class="wrap tracking">
    <form class="card inline-form inline-form--track" action="/suivi" method="get" role="search">
      <div class="field">
        <label for="tr-n">${t('tracking_number')}</label>
        <input class="input" id="tr-n" name="n" type="text" value="${input}" autocomplete="off" autocapitalize="characters"
               placeholder="${t('tracking_placeholder')}" required aria-describedby="tr-help" ${error ? raw('aria-invalid="true"') : ''}>
        <span class="hint" id="tr-help">${t('tracking_help')}</span>
      </div>
      <button class="btn btn--primary" type="submit">${icon('search')}${t('track_button')}</button>
    </form>

    ${error ? html`<div class="notice notice--error mt-2" role="alert">${icon('alert')} ${error}
      <br><a href="/contact">${t('tracking_contact')}</a></div>` : ''}

    ${shipment ? html`
    <article class="shipment mt-2" aria-labelledby="sh-title">
      <div class="shipment__status shipment__status--${family}">
        <span class="shipment__icon">${icon(family === 'delivered' ? 'check' : family === 'incident' ? 'alert' : modeIcon(shipment.mode))}</span>
        <div>
          <p class="shipment__number" id="sh-title">${shipment.tracking_number}</p>
          <p class="shipment__label">${t('status_' + shipment.current_status)}</p>
        </div>
      </div>
      <dl class="facts facts--grid">
        <div><dt>${t('quote_mode')}</dt><dd>${icon(modeIcon(shipment.mode))} ${modeLabel(c, shipment.mode)}</dd></div>
        <div><dt>${t('quote_origin')}</dt><dd>${shipment.origin}</dd></div>
        <div><dt>${t('quote_destination')}</dt><dd>${shipment.destination}</dd></div>
        <div><dt>${shipment.delivered_at ? t('delivered_on') : t('estimated_delivery')}</dt>
            <dd>${shipment.delivered_at ? c.formatDate(shipment.delivered_at) : shipment.estimated_delivery ? c.formatDate(shipment.estimated_delivery) : t('to_be_confirmed')}</dd></div>
      </dl>

      <h2 class="h3">${t('tracking_history')}</h2>
      <ol class="timeline">
        ${events.map((ev, i) => html`
        <li class="timeline__item timeline__item--${SHIPMENT_STATUSES[ev.status] || 'transit'}${i === 0 ? ' is-current' : ''}">
          <span class="timeline__dot" aria-hidden="true"></span>
          <div>
            <p class="timeline__status">${t('status_' + ev.status)}</p>
            <p class="timeline__meta"><time>${c.formatDate(ev.event_at, true)}</time>${ev.location ? html` · ${ev.location}` : ''}</p>
            ${ev.public_comment ? html`<p class="timeline__comment">${ev.public_comment}</p>` : ''}
          </div>
        </li>`)}
      </ol>
      ${shareButtons(c, shareUrl, `${t('tracking_number')} ${shipment.tracking_number}`)}
    </article>` : ''}

    ${!input ? html`<p class="muted mt-2">${t('tracking_where')}</p>` : ''}
  </div>
</section>`;

  return layout(c, {
    title: shipment ? `${t('nav_tracking')} ${shipment.tracking_number}` : t('tracking_title'),
    description: t('tracking_lead'), nav: 'tracking', noindex: Boolean(input),
    breadcrumbs: [[t('nav_tracking'), null]],
  }, body);
}
