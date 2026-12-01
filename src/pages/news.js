/**
 * Actualités et événements.
 */
import { html } from '../lib/html.js';
import { all, one, value } from '../lib/db.js';
import { icon, excerpt, readingTime, isoGoma, stripTags } from '../lib/util.js';
import { layout } from '../views/layout.js';
import { pageHead, prose, pagination, shareButtons, photoSlot } from '../views/components.js';
import { notFoundPage } from './misc.js';

const NOW = "datetime('now','+2 hours')";
const PUBLISHED = `p.status IN ('publie','programme') AND p.published_at <= ${NOW}`;
const PER_PAGE = 9;

const postCard = (c, p) => html`
<article class="post-card">
  <div class="post-card__media">${p.cover_image ? html`<img src="/${p.cover_image}" alt="${p.cover_alt || ''}" loading="lazy" width="640" height="360">` : html`<div class="placeholder">${c.t('photo_to_provide')}</div>`}</div>
  <div class="post-card__body">
    <div class="post-card__meta">
      ${p.cat_name_fr ? html`<span class="badge badge--plain">${c.tr(p, 'cat_name')}</span>` : ''}
      <time datetime="${String(p.published_at).slice(0, 10)}">${c.formatDate(p.published_at)}</time>
    </div>
    <h3><a href="/actualites/${p.slug}">${c.tr(p, 'title')}</a></h3>
    <p>${c.tr(p, 'excerpt') || excerpt(c.tr(p, 'body'))}</p>
  </div>
</article>`;

const POST_SELECT = `SELECT p.*, pc.slug AS cat_slug, pc.name_fr AS cat_name_fr, pc.name_en AS cat_name_en
  FROM posts p LEFT JOIN post_categories pc ON pc.id = p.category_id`;

export async function newsPage(c) {
  const { t, tr } = c;
  const cat = (c.url.searchParams.get('cat') || '').slice(0, 80);
  const page = Math.max(1, parseInt(c.url.searchParams.get('page') || '1', 10) || 1);
  const where = `${PUBLISHED}${cat ? ' AND pc.slug = ?' : ''}`;
  const params = cat ? [cat] : [];
  const [categories, total, posts] = await Promise.all([
    all(c.db, 'SELECT * FROM post_categories ORDER BY sort_order'),
    value(c.db, `SELECT COUNT(*) FROM posts p LEFT JOIN post_categories pc ON pc.id = p.category_id WHERE ${where}`, ...params),
    all(c.db, `${POST_SELECT} WHERE ${where} ORDER BY p.published_at DESC LIMIT ? OFFSET ?`, ...params, PER_PAGE, (page - 1) * PER_PAGE),
  ]);
  const pages = Math.ceil(total / PER_PAGE);

  const body = html`
${pageHead(t('nav_news'), t('news_lead'))}
<section class="section">
  <div class="wrap">
    <nav class="filters" aria-label="${t('filter_by_category')}">
      <a href="/actualites" ${!cat ? html`aria-current="page"` : ''}>${t('all')}</a>
      ${categories.map((k) => html`<a href="/actualites?cat=${k.slug}" ${cat === k.slug ? html`aria-current="page"` : ''}>${tr(k, 'name')}</a>`)}
    </nav>
    ${posts.length ? html`<div class="grid grid--3">${posts.map((p) => postCard(c, p))}</div>` : html`<p class="notice">${t('no_posts')}</p>`}
    ${pagination(c, page, pages, cat ? { cat } : {})}
    <p class="center mt-2"><a class="btn btn--ghost" href="/evenements">${icon('calendar')}${t('nav_events')}</a></p>
  </div>
</section>`;
  return layout(c, { title: t('nav_news'), description: t('news_lead'), nav: 'news', breadcrumbs: [[t('nav_news'), null]], noindex: page > 1 }, body);
}

export async function postPage(c, slug) {
  const { t, tr } = c;
  const p = await one(c.db, `${POST_SELECT} WHERE p.slug = ? AND ${PUBLISHED}`, slug);
  if (!p) return notFoundPage(c);
  const related = await all(c.db, `${POST_SELECT} WHERE ${PUBLISHED} AND p.id <> ? ORDER BY (p.category_id = ?) DESC, p.published_at DESC LIMIT 3`, p.id, p.category_id);
  const title = tr(p, 'title');
  const bodyHtml = tr(p, 'body');
  const url = c.abs('/actualites/' + p.slug);

  const body = html`
<article class="article">
  <header class="page-head page-head--article">
    <div class="wrap">
      <div class="post-card__meta post-card__meta--light">
        ${p.cat_name_fr ? html`<a class="badge badge--plain" href="/actualites?cat=${p.cat_slug}">${tr(p, 'cat_name')}</a>` : ''}
        <time datetime="${isoGoma(p.published_at)}">${c.formatDate(p.published_at)}</time>
        <span>${t('min_read', { n: readingTime(bodyHtml) })}</span>
      </div>
      <h1>${title}</h1>
      ${tr(p, 'excerpt') ? html`<p>${tr(p, 'excerpt')}</p>` : ''}
    </div>
  </header>
  <div class="section">
    <div class="wrap article__wrap">
      ${p.cover_image ? html`<figure class="article__cover">${photoSlot(c, p.cover_image, p.cover_alt || '')}</figure>` : ''}
      <div class="prose">${prose(bodyHtml)}</div>
      ${shareButtons(c, url, title)}
    </div>
  </div>
</article>
${related.length ? html`
<section class="section section--ice" aria-labelledby="related-title">
  <div class="wrap">
    <h2 id="related-title">${t('related_posts')}</h2>
    <div class="grid grid--3">${related.map((r) => postCard(c, r))}</div>
  </div>
</section>` : ''}`;

  const ld = {
    '@context': 'https://schema.org', '@type': 'NewsArticle', headline: title,
    description: tr(p, 'excerpt') || excerpt(bodyHtml), datePublished: isoGoma(p.published_at), dateModified: isoGoma(p.updated_at),
    image: c.abs(p.cover_image || c.setting('og_image', 'assets/img/og-default.jpg')),
    author: { '@id': c.abs('/#organization') }, publisher: { '@id': c.abs('/#organization') }, mainEntityOfPage: url,
  };
  return layout(c, {
    title: p.meta_title || title, description: p.meta_description || tr(p, 'excerpt') || excerpt(bodyHtml),
    nav: 'news', ogType: 'article', ogImage: p.cover_image || '', jsonld: [ld],
    breadcrumbs: [[t('nav_news'), '/actualites'], [title, null]],
  }, body);
}

// ---------------------------------------------------------------------
// Événements
// ---------------------------------------------------------------------

const eventCard = (c, ev) => {
  const [day, mon] = c.dateBadge(ev.starts_at);
  return html`
<article class="event-row">
  <time class="date-badge" datetime="${isoGoma(ev.starts_at)}"><strong>${day}</strong><span>${mon}</span></time>
  <div>
    <h3><a href="/evenements/${ev.slug}">${c.tr(ev, 'title')}</a></h3>
    <p class="muted">${icon('clock')} ${c.formatDate(ev.starts_at, true)}${ev.location ? html` · ${icon('pin')} ${ev.location}` : ''}</p>
    <p>${excerpt(c.tr(ev, 'description'), 180)}</p>
  </div>
</article>`;
};

export async function eventsPage(c) {
  const { t } = c;
  const view = c.url.searchParams.get('vue') === 'calendrier' ? 'calendar' : 'list';
  const today = new Date(Date.now() + 7200000).toISOString().slice(0, 7);
  const monthParam = /^\d{4}-\d{2}$/.test(c.url.searchParams.get('mois') || '') ? c.url.searchParams.get('mois') : today;

  let content;
  if (view === 'calendar') {
    const [y, m] = monthParam.split('-').map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1));
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const offset = (first.getUTCDay() + 6) % 7; // lundi = premier jour
    const events = await all(c.db, "SELECT * FROM events WHERE status = 'publie' AND substr(starts_at, 1, 7) = ? ORDER BY starts_at", monthParam);
    const byDay = {};
    for (const ev of events) (byDay[Number(ev.starts_at.slice(8, 10))] ||= []).push(ev);
    const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
    const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
    const cells = [];
    for (let i = 0; i < offset; i++) cells.push(html`<div class="cal__cell cal__cell--empty"></div>`);
    for (let d = 1; d <= daysInMonth; d++) {
      const evs = byDay[d] || [];
      cells.push(html`<div class="cal__cell${evs.length ? ' has-event' : ''}"><span class="cal__day">${d}</span>${evs.map((ev) => html`<a href="/evenements/${ev.slug}">${c.tr(ev, 'title')}</a>`)}</div>`);
    }
    content = html`
<div class="cal">
  <div class="cal__nav">
    <a class="btn btn--ghost btn--sm" href="?vue=calendrier&amp;mois=${prev}" aria-label="${t('previous')}">‹</a>
    <h2 class="h3">${t('months').split(',')[m - 1]} ${y}</h2>
    <a class="btn btn--ghost btn--sm" href="?vue=calendrier&amp;mois=${next}" aria-label="${t('next')}">›</a>
  </div>
  <div class="cal__grid">
    ${t('weekdays_short').split(',').map((w) => html`<div class="cal__head" aria-hidden="true">${w}</div>`)}
    ${cells}
  </div>
  ${events.length ? html`<div class="event-list cal__list">${events.map((ev) => eventCard(c, ev))}</div>` : html`<p class="muted mt-1">${t('no_events_month')}</p>`}
</div>`;
  } else {
    const [upcoming, past] = await Promise.all([
      all(c.db, `SELECT * FROM events WHERE status = 'publie' AND COALESCE(ends_at, starts_at) >= ${NOW} ORDER BY starts_at`),
      all(c.db, `SELECT * FROM events WHERE status = 'publie' AND COALESCE(ends_at, starts_at) < ${NOW} ORDER BY starts_at DESC LIMIT 12`),
    ]);
    content = html`
<h2>${t('upcoming_events')}</h2>
${upcoming.length ? html`<div class="event-list">${upcoming.map((ev) => eventCard(c, ev))}</div>` : html`<p class="notice">${t('no_upcoming_events')}</p>`}
${past.length ? html`<h2 class="mt-3">${t('past_events')}</h2><div class="event-list event-list--past">${past.map((ev) => eventCard(c, ev))}</div>` : ''}`;
  }

  const body = html`
${pageHead(t('nav_events'), t('events_lead'))}
<section class="section">
  <div class="wrap">
    <nav class="filters" aria-label="${t('display')}">
      <a href="/evenements" ${view === 'list' ? html`aria-current="page"` : ''}>${icon('menu')}${t('view_list')}</a>
      <a href="/evenements?vue=calendrier" ${view === 'calendar' ? html`aria-current="page"` : ''}>${icon('calendar')}${t('view_calendar')}</a>
    </nav>
    ${content}
  </div>
</section>`;
  return layout(c, { title: t('nav_events'), description: t('events_lead'), nav: 'news', breadcrumbs: [[t('nav_news'), '/actualites'], [t('nav_events'), null]] }, body);
}

export async function eventPage(c, slug) {
  const { t, tr } = c;
  const ev = await one(c.db, "SELECT * FROM events WHERE slug = ? AND status IN ('publie','annule')", slug);
  if (!ev) return notFoundPage(c);
  const title = tr(ev, 'title');
  const isPast = (ev.ends_at || ev.starts_at) < new Date(Date.now() + 7200000).toISOString().replace('T', ' ');
  const body = html`
${pageHead(title, `${c.formatDate(ev.starts_at, true)}${ev.location ? ' · ' + ev.location : ''}`)}
<section class="section">
  <div class="wrap service-layout">
    <div class="service-main">
      ${ev.status === 'annule' ? html`<p class="notice notice--error">${t('event_cancelled')}</p>` : ''}
      ${ev.image ? photoSlot(c, ev.image, title, 'article__cover') : ''}
      <div class="prose">${prose(tr(ev, 'description'))}</div>
      ${shareButtons(c, c.abs('/evenements/' + ev.slug), title)}
    </div>
    <aside class="service-aside">
      <div class="card sticky-card">
        <dl class="facts">
          <div><dt>${t('starts')}</dt><dd>${c.formatDate(ev.starts_at, true)}</dd></div>
          ${ev.ends_at ? html`<div><dt>${t('ends')}</dt><dd>${c.formatDate(ev.ends_at, true)}</dd></div>` : ''}
          ${ev.location ? html`<div><dt>${t('location')}</dt><dd>${ev.location}</dd></div>` : ''}
        </dl>
        ${!isPast && ev.status === 'publie' ? html`
          <a class="btn btn--primary btn--block" href="/evenements/${ev.slug}.ics">${icon('calendar')}${t('add_to_calendar')}</a>
          ${ev.registration_url ? html`<a class="btn btn--ghost btn--block mt-1" href="${ev.registration_url}" rel="noopener" target="_blank">${t('register')}</a>` : ''}` : html`<p class="muted">${t('event_past')}</p>`}
        ${ev.lat && ev.lng ? html`<a class="btn btn--ghost btn--block mt-1" href="https://www.openstreetmap.org/?mlat=${ev.lat}&amp;mlon=${ev.lng}#map=17/${ev.lat}/${ev.lng}" rel="noopener" target="_blank">${icon('map')}${t('see_map')}</a>` : ''}
      </div>
    </aside>
  </div>
</section>`;
  const ld = {
    '@context': 'https://schema.org', '@type': 'Event', name: title, startDate: isoGoma(ev.starts_at),
    ...(ev.ends_at ? { endDate: isoGoma(ev.ends_at) } : {}),
    eventStatus: ev.status === 'annule' ? 'https://schema.org/EventCancelled' : 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place', name: ev.location || 'Goma', address: ev.location || 'Goma, RDC' },
    description: excerpt(tr(ev, 'description'), 300), organizer: { '@id': c.abs('/#organization') },
  };
  const evDesc = excerpt(tr(ev, 'description')) || `${title} : ${c.formatDate(ev.starts_at, true)}${ev.location ? ', ' + ev.location : ''}. ${c.setting('site_short_name')}.`;
  return layout(c, { title, description: evDesc, nav: 'news', jsonld: [ld], breadcrumbs: [[t('nav_events'), '/evenements'], [title, null]] }, body);
}

/** Fichier .ics « Ajouter à mon agenda » (heure de Goma = UTC+2). */
export async function eventIcs(c, slug) {
  const ev = await one(c.db, "SELECT * FROM events WHERE slug = ? AND status = 'publie'", slug);
  if (!ev) return new Response('Introuvable', { status: 404 });
  const toUtc = (d) => {
    const dt = new Date(d.replace(' ', 'T') + '+02:00');
    return dt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  };
  const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const end = ev.ends_at || new Date(new Date(ev.starts_at.replace(' ', 'T') + '+02:00').getTime() + 7200000 + 7200000).toISOString().slice(0, 19).replace('T', ' ');
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GLOBAL CARGO TRANSPORT//Evenements//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:event-${ev.id}@${c.url.hostname}`, `DTSTAMP:${toUtc(new Date(Date.now() + 7200000).toISOString().slice(0, 19).replace('T', ' '))}`,
    `DTSTART:${toUtc(ev.starts_at)}`, `DTEND:${toUtc(end)}`,
    `SUMMARY:${esc(c.tr(ev, 'title'))}`, `DESCRIPTION:${esc(stripTags(c.tr(ev, 'description')))}`,
    `LOCATION:${esc(ev.location)}`, `URL:${c.abs('/evenements/' + ev.slug)}`, 'END:VEVENT', 'END:VCALENDAR',
  ];
  return new Response(lines.join('\r\n') + '\r\n', {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `attachment; filename="${ev.slug}.ics"` },
  });
}
