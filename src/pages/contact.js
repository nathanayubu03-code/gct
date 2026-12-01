/**
 * Contact, demande de devis (version provisoire de l'étape 2), plan du site XML.
 */
import { html } from '../lib/html.js';
import { all } from '../lib/db.js';
import { icon, phoneDisplay, telHref, waLink, companyPhones, modeLabel, MODES } from '../lib/util.js';
import { layout } from '../views/layout.js';
import { pageHead } from '../views/components.js';

export async function contactPage(c) {
  const { t, setting } = c;
  const lat = setting('map_lat', '-1.672');
  const lng = setting('map_lng', '29.215');
  const body = html`
${pageHead(t('nav_contact'), t('contact_lead'))}
<section class="section">
  <div class="wrap contact-layout">
    <div class="contact-cards">
      <article class="card">
        <span class="card__icon">${icon('phone')}</span>
        <h2 class="h3">${t('call_us')}</h2>
        <ul class="plain-list">${companyPhones(c).map((p) => html`<li><a class="big-link" href="${telHref(p)}">${phoneDisplay(p)}</a></li>`)}</ul>
      </article>
      <article class="card">
        <span class="card__icon">${icon('whatsapp')}</span>
        <h2 class="h3">WhatsApp</h2>
        <p>${t('whatsapp_lead')}</p>
        <a class="btn btn--wa" href="${waLink(c, t('whatsapp_default_msg'))}" rel="noopener" target="_blank">${icon('whatsapp')}${t('write_whatsapp')}</a>
      </article>
      <article class="card">
        <span class="card__icon">${icon('mail')}</span>
        <h2 class="h3">${t('write_us')}</h2>
        <a class="big-link" href="mailto:${setting('email')}">${setting('email')}</a>
      </article>
      <article class="card">
        <span class="card__icon">${icon('clock')}</span>
        <h2 class="h3">${t('opening_hours')}</h2>
        <p>${setting('hours_' + c.lang, setting('hours_fr'))}</p>
      </article>
    </div>
    <div>
      <article class="card">
        <span class="card__icon">${icon('pin')}</span>
        <h2 class="h3">${t('address')}</h2>
        <p>${setting('address')}</p>
        <div class="map-box" data-map-box data-lat="${lat}" data-lng="${lng}" data-zoom="${setting('map_zoom', '15')}" data-label="${setting('site_short_name')}">
          <p>${t('map_data_note')}</p>
          <button class="btn btn--primary" type="button" data-map-load>${icon('map')}${t('show_map')}</button>
          <a class="map-box__link" href="https://www.openstreetmap.org/?mlat=${lat}&amp;mlon=${lng}#map=17/${lat}/${lng}" rel="noopener" target="_blank">${t('open_osm')}</a>
        </div>
      </article>
      <p class="notice mt-2">${t('contact_form_soon')} <a href="/devis">${t('nav_quote')}</a></p>
    </div>
  </div>
</section>`;
  const ld = { '@context': 'https://schema.org', '@type': 'ContactPage', url: c.abs('/contact'), about: { '@id': c.abs('/#organization') } };
  return layout(c, { title: t('nav_contact'), description: t('contact_lead'), nav: 'contact', jsonld: [ld], scripts: ['assets/js/contact-map.js'], breadcrumbs: [[t('nav_contact'), null]] }, body);
}

/**
 * Demande de devis : version provisoire.
 * Elle reprend le mode et le trajet choisis sur l'accueil et prépare un message
 * WhatsApp ou e-mail. Le formulaire complet en plusieurs étapes arrive à l'étape 3.
 */
export async function quotePage(c) {
  const { t } = c;
  const q = c.url.searchParams;
  const mode = MODES[q.get('mode')] ? q.get('mode') : '';
  const from = (q.get('from') || '').slice(0, 80);
  const to = (q.get('to') || '').slice(0, 80);
  const summary = [
    t('whatsapp_default_msg').replace(/\.\.\.$/, '').trim(),
    mode ? `${t('quote_mode')} : ${modeLabel(c, mode)}` : '',
    from ? `${t('quote_origin')} : ${from}` : '',
    to ? `${t('quote_destination')} : ${to}` : '',
    `${t('goods')} : `,
    `${t('weight_volume')} : `,
  ].filter(Boolean).join('\n');

  const body = html`
${pageHead(t('nav_quote'), t('quote_lead'))}
<section class="section">
  <div class="wrap quote-temp">
    ${mode || from || to ? html`
    <div class="card">
      <h2 class="h3">${t('your_request')}</h2>
      <dl class="facts facts--grid">
        ${mode ? html`<div><dt>${t('quote_mode')}</dt><dd>${icon(MODES[mode][0])} ${modeLabel(c, mode)}</dd></div>` : ''}
        ${from ? html`<div><dt>${t('quote_origin')}</dt><dd>${from}</dd></div>` : ''}
        ${to ? html`<div><dt>${t('quote_destination')}</dt><dd>${to}</dd></div>` : ''}
      </dl>
    </div>` : ''}
    <div class="grid grid--3 mt-2">
      <article class="card">
        <span class="card__icon">${icon('whatsapp')}</span>
        <h2 class="h3">WhatsApp</h2>
        <p>${t('quote_by_whatsapp')}</p>
        <a class="btn btn--wa btn--block" href="${waLink(c, summary)}" rel="noopener" target="_blank">${icon('whatsapp')}${t('write_whatsapp')}</a>
      </article>
      <article class="card">
        <span class="card__icon">${icon('phone')}</span>
        <h2 class="h3">${t('call_us')}</h2>
        <p>${t('quote_by_phone')}</p>
        <a class="btn btn--primary btn--block" href="${telHref(c.setting('phone_1'))}">${phoneDisplay(c.setting('phone_1'))}</a>
      </article>
      <article class="card">
        <span class="card__icon">${icon('mail')}</span>
        <h2 class="h3">${t('write_us')}</h2>
        <p>${t('quote_by_email')}</p>
        <a class="btn btn--ghost btn--block" href="mailto:${c.setting('email')}?subject=${encodeURIComponent(t('nav_quote'))}&amp;body=${encodeURIComponent(summary)}">${icon('mail')}${t('send_email')}</a>
      </article>
    </div>
    <p class="muted mt-2">${icon('info')} ${t('quote_info_needed')}</p>
  </div>
</section>`;
  return layout(c, { title: t('nav_quote'), description: t('quote_lead'), breadcrumbs: [[t('nav_quote'), null]] }, body);
}

/** Plan du site pour les moteurs de recherche (généré automatiquement). */
export async function sitemapXml(c) {
  const NOW = "datetime('now','+2 hours')";
  const [services, posts, events, jobs] = await Promise.all([
    all(c.db, 'SELECT slug, updated_at FROM services WHERE is_active = 1'),
    all(c.db, `SELECT slug, updated_at FROM posts WHERE status IN ('publie','programme') AND published_at <= ${NOW}`),
    all(c.db, "SELECT slug, updated_at FROM events WHERE status = 'publie'"),
    all(c.db, "SELECT slug, updated_at FROM jobs WHERE is_published = 1 AND (deadline IS NULL OR deadline >= date('now','+2 hours'))"),
  ]);
  const staticPaths = ['/', '/a-propos', '/services', '/corridors', '/suivi', '/devis', '/outils', '/secteurs', '/actualites', '/evenements', '/departs', '/galerie', '/carrieres', '/faq', '/contact', '/mentions-legales', '/confidentialite', '/conditions-generales'];
  const entries = [
    ...staticPaths.map((p) => [p, null]),
    ...services.map((r) => ['/services/' + r.slug, r.updated_at]),
    ...posts.map((r) => ['/actualites/' + r.slug, r.updated_at]),
    ...events.map((r) => ['/evenements/' + r.slug, r.updated_at]),
    ...jobs.map((r) => ['/carrieres/' + r.slug, r.updated_at]),
  ];
  const xmlEsc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const urls = entries.map(([p, d]) => {
    const loc = c.abs(p);
    const alts = c.langs.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${xmlEsc(loc + (l === 'fr' ? '' : '?lang=' + l))}"/>`).join('');
    return `<url><loc>${xmlEsc(loc)}</loc>${d ? `<lastmod>${d.slice(0, 10)}</lastmod>` : ''}${alts}</url>`;
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
