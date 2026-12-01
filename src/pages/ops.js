/**
 * Départs programmés, galerie, carrières.
 */
import { html } from '../lib/html.js';
import { all, one } from '../lib/db.js';
import { icon, modeIcon, modeLabel, isoGoma, excerpt } from '../lib/util.js';
import { layout } from '../views/layout.js';
import { pageHead, prose, ctaBlock, shareButtons } from '../views/components.js';
import { notFoundPage } from './misc.js';

const NOW = "datetime('now','+2 hours')";
const CAP = { disponible: 'ok', presque_complet: 'warn', complet: 'danger' };

export async function departuresPage(c) {
  const { t, tr } = c;
  const mode = c.url.searchParams.get('mode') || '';
  const modes = (await all(c.db, `SELECT DISTINCT mode FROM departures WHERE is_published = 1 AND departure_at >= ${NOW}`)).map((r) => r.mode);
  const deps = await all(c.db,
    `SELECT * FROM departures WHERE is_published = 1 AND departure_at >= ${NOW} ${modes.includes(mode) ? 'AND mode = ?' : ''} ORDER BY departure_at`,
    ...(modes.includes(mode) ? [mode] : []));

  const body = html`
${pageHead(t('nav_departures'), t('departures_lead'))}
<section class="section">
  <div class="wrap">
    ${modes.length > 1 ? html`
    <nav class="filters" aria-label="${t('quote_mode')}">
      <a href="/departs" ${!mode ? html`aria-current="page"` : ''}>${t('all')}</a>
      ${modes.map((m) => html`<a href="/departs?mode=${m}" ${mode === m ? html`aria-current="page"` : ''}>${icon(modeIcon(m))}${modeLabel(c, m)}</a>`)}
    </nav>` : ''}
    ${deps.length ? html`
    <div class="table-wrap">
      <table class="table table--cards">
        <caption class="sr-only">${t('nav_departures')}</caption>
        <thead><tr><th scope="col">${t('date')}</th><th scope="col">${t('route')}</th><th scope="col">${t('quote_mode')}</th><th scope="col">${t('cutoff')}</th><th scope="col">${t('capacity')}</th><th scope="col"><span class="sr-only">${t('book_place')}</span></th></tr></thead>
        <tbody>
          ${deps.map((d) => html`
          <tr>
            <td data-label="${t('date')}"><time datetime="${isoGoma(d.departure_at)}"><strong>${c.formatDate(d.departure_at, true)}</strong></time></td>
            <td data-label="${t('route')}"><strong>${d.origin} → ${d.destination}</strong>${tr(d, 'notes') ? html`<br><small class="muted">${tr(d, 'notes')}</small>` : ''}</td>
            <td data-label="${t('quote_mode')}">${icon(modeIcon(d.mode))} ${tr(d, 'kind') || modeLabel(c, d.mode)}</td>
            <td data-label="${t('cutoff')}">${d.cutoff_at ? c.formatDate(d.cutoff_at, true) : '—'}</td>
            <td data-label="${t('capacity')}"><span class="badge badge--${CAP[d.capacity_status]}">${t('capacity_' + d.capacity_status)}</span></td>
            <td>${d.capacity_status !== 'complet'
              ? html`<a class="btn btn--primary btn--sm" href="/devis?${new URLSearchParams({ mode: d.mode, from: d.origin, to: d.destination, depart: d.id }).toString()}">${t('book_place')}</a>`
              : html`<span class="muted">${t('capacity_complet')}</span>`}</td>
          </tr>`)}
        </tbody>
      </table>
    </div>` : html`<p class="notice">${t('departures_none')}</p>`}
    <p class="muted mt-2">${icon('info')} ${t('departures_note')}</p>
  </div>
</section>
${ctaBlock(c)}`;
  return layout(c, { title: t('nav_departures'), description: t('departures_lead'), nav: 'services', breadcrumbs: [[t('nav_departures'), null]] }, body);
}

export async function galleryPage(c) {
  const { t, tr } = c;
  const [albums, media] = await Promise.all([
    all(c.db, 'SELECT * FROM albums WHERE is_published = 1 ORDER BY sort_order, id'),
    all(c.db, "SELECT * FROM media WHERE album_id IS NOT NULL AND type IN ('image','video') ORDER BY sort_order, id"),
  ]);
  const body = html`
${pageHead(t('nav_gallery'), t('gallery_lead'))}
<section class="section">
  <div class="wrap">
    ${albums.map((a) => {
      const items = media.filter((m) => m.album_id === a.id);
      return html`
    <section class="album" aria-labelledby="album-${a.slug}">
      <h2 id="album-${a.slug}">${tr(a, 'title')}</h2>
      ${tr(a, 'description') ? html`<p class="muted">${tr(a, 'description')}</p>` : ''}
      <ul class="gallery" data-lightbox>
        ${items.length ? items.map((m) => m.type === 'image' ? html`
        <li><a href="/media/${m.stored_name}" data-full="/media/${m.stored_name}" data-caption="${tr(m, 'title') || tr(m, 'alt')}">
          <img src="/media/${m.stored_name}" alt="${tr(m, 'alt')}" loading="lazy" width="${m.width || 400}" height="${m.height || 300}"></a></li>` : html`
        <li><a class="gallery__video" href="${m.video_url}" rel="noopener" target="_blank">${icon('youtube')}<span>${tr(m, 'title') || t('video')}</span></a></li>`)
        : [1, 2, 3].map(() => html`<li><div class="placeholder">${t('photo_to_provide')}</div></li>`)}
      </ul>
    </section>`;
    })}
  </div>
</section>`;
  return layout(c, { title: t('nav_gallery'), description: t('gallery_lead'), nav: 'about', breadcrumbs: [[t('nav_gallery'), null]] }, body);
}

// ---------------------------------------------------------------------
// Carrières : les offres expirées sont masquées automatiquement
// ---------------------------------------------------------------------
const OPEN_JOBS = "is_published = 1 AND (deadline IS NULL OR deadline >= date('now','+2 hours'))";

export async function careersPage(c) {
  const { t, tr } = c;
  const jobs = await all(c.db, `SELECT * FROM jobs WHERE ${OPEN_JOBS} ORDER BY deadline IS NULL, deadline`);
  const email = c.setting('email');
  const body = html`
${pageHead(t('nav_careers'), t('careers_lead'))}
<section class="section">
  <div class="wrap">
    <h2>${t('open_positions')}</h2>
    ${jobs.length ? html`<div class="event-list">${jobs.map((j) => html`
      <article class="card job-card">
        <div class="job-card__meta"><span class="badge badge--plain">${j.contract_type}</span><span>${icon('pin')} ${j.location}</span>${j.deadline ? html`<span>${icon('clock')} ${t('deadline')} : ${c.formatDate(j.deadline)}</span>` : ''}</div>
        <h3><a href="/carrieres/${j.slug}">${tr(j, 'title')}</a></h3>
        <p>${excerpt(tr(j, 'description'), 200)}</p>
        <a class="card__link" href="/carrieres/${j.slug}">${t('see_offer')}${icon('arrow-right')}</a>
      </article>`)}</div>` : html`<p class="notice">${t('no_jobs')}</p>`}
    <div class="card mt-3">
      <h2 class="h3">${t('spontaneous_title')}</h2>
      <p>${t('spontaneous_text')}</p>
      <a class="btn btn--ghost" href="mailto:${email}?subject=${encodeURIComponent(t('spontaneous_title'))}">${icon('mail')}${t('send_application')}</a>
    </div>
  </div>
</section>`;
  return layout(c, { title: t('nav_careers'), description: t('careers_lead'), nav: 'about', breadcrumbs: [[t('nav_careers'), null]] }, body);
}

export async function jobPage(c, slug) {
  const { t, tr } = c;
  const j = await one(c.db, `SELECT * FROM jobs WHERE slug = ? AND ${OPEN_JOBS}`, slug);
  if (!j) return notFoundPage(c);
  const title = tr(j, 'title');
  const body = html`
${pageHead(title, `${j.contract_type} · ${j.location}`)}
<section class="section">
  <div class="wrap service-layout">
    <div class="service-main">
      <div class="prose">${prose(tr(j, 'description'))}</div>
      ${shareButtons(c, c.abs('/carrieres/' + j.slug), title)}
    </div>
    <aside class="service-aside">
      <div class="card sticky-card">
        <dl class="facts">
          <div><dt>${t('contract')}</dt><dd>${j.contract_type}</dd></div>
          <div><dt>${t('location')}</dt><dd>${j.location}</dd></div>
          ${j.deadline ? html`<div><dt>${t('deadline')}</dt><dd>${c.formatDate(j.deadline)}</dd></div>` : ''}
        </dl>
        <a class="btn btn--primary btn--block" href="mailto:${c.setting('email')}?subject=${encodeURIComponent(t('application_for') + ' ' + title)}">${icon('mail')}${t('apply')}</a>
      </div>
    </aside>
  </div>
</section>`;
  const ld = {
    '@context': 'https://schema.org', '@type': 'JobPosting', title, description: tr(j, 'description'),
    datePosted: String(j.created_at).slice(0, 10), ...(j.deadline ? { validThrough: j.deadline + 'T23:59:59+02:00' } : {}),
    employmentType: j.contract_type, hiringOrganization: { '@id': c.abs('/#organization'), name: c.setting('site_name') },
    jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: j.location, addressCountry: 'CD' } },
  };
  return layout(c, { title, description: excerpt(tr(j, 'description')), nav: 'about', jsonld: [ld], breadcrumbs: [[t('nav_careers'), '/carrieres'], [title, null]] }, body);
}
