/**
 * Contact (coordonnées, carte, formulaire) et plan du site XML.
 */
import { html, raw } from '../lib/html.js';
import { all, run } from '../lib/db.js';
import { icon, phoneDisplay, telHref, waLink, companyPhones, normalizePhone } from '../lib/util.js';
import { verifyForm, rateLimited } from '../lib/security.js';
import { sendLater } from '../lib/mail.js';
import { layout, formFields } from '../views/layout.js';
import { pageHead } from '../views/components.js';

export async function contactPage(c, state = {}) {
  const { t, setting } = c;
  const v = state.values || {};
  const err = state.errors || {};
  const sent = c.url.searchParams.get('envoye') === '1';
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
        ${setting('email_2') ? html`<a class="big-link" href="mailto:${setting('email_2')}">${setting('email_2')}</a>` : ''}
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
      <article class="card mt-2" id="formulaire">
        <h2 class="h3">${icon('mail')} ${t('contact_form_title')}</h2>
        ${sent ? html`<div class="notice notice--ok" role="status" tabindex="-1" data-focus>${icon('check')} ${t('contact_sent')}</div>` : ''}
        ${state.formError ? html`<div class="notice notice--error" role="alert">${t(state.formError)}</div>` : ''}
        ${Object.keys(err).length ? html`<div class="notice notice--error" role="alert" tabindex="-1" data-focus>${t('form_has_errors')}</div>` : ''}
        <p class="muted"><small>${t('contact_form_help')} <a href="/proforma">${t('nav_quote')}</a></small></p>
        <form action="/contact#formulaire" method="post" class="stack-form" data-validate novalidate>
          ${await formFields(c, 'contact')}
          ${field(c, 'full_name', t('full_name'), v, err, 'type="text" autocomplete="name" maxlength="150" required')}
          <div class="form-grid">
            ${field(c, 'phone', t('phone'), v, err, 'type="tel" autocomplete="tel" inputmode="tel" maxlength="30" data-phone')}
            ${field(c, 'email', t('email_label'), v, err, 'type="email" autocomplete="email" maxlength="190"')}
          </div>
          <span class="hint">${t('phone_or_email')}</span>
          ${field(c, 'subject', t('subject'), v, err, 'type="text" maxlength="200" required')}
          <div class="field">
            <label for="c-body">${t('message')}<span class="req" aria-hidden="true">*</span></label>
            <textarea class="textarea" id="c-body" name="body" maxlength="5000" required ${err.body ? raw('aria-invalid="true"') : ''}>${v.body || ''}</textarea>
            ${err.body ? html`<span class="field__error">${t(err.body)}</span>` : ''}
          </div>
          <button class="btn btn--primary" type="submit">${icon('arrow-right')}${t('send_message')}</button>
        </form>
      </article>
    </div>
  </div>
</section>`;
  const ld = { '@context': 'https://schema.org', '@type': 'ContactPage', url: c.abs('/contact'), about: { '@id': c.abs('/#organization') } };
  const page = await layout(c, { title: t('nav_contact'), description: t('contact_lead'), nav: 'contact', jsonld: [ld], scripts: ['assets/js/contact-map.js', 'assets/js/forms.js'], breadcrumbs: [[t('nav_contact'), null]] }, body);
  if (state.status) page.status = state.status;
  return page;
}

/** Champ de formulaire simple avec message d'erreur. */
function field(c, name, label, v, err, attrs) {
  const required = /\brequired\b/.test(attrs);
  return html`
  <div class="field">
    <label for="c-${name}">${label}${required ? html`<span class="req" aria-hidden="true">*</span>` : ''}</label>
    <input class="input" id="c-${name}" name="${name}" value="${v[name] || ''}" ${raw(attrs)} ${err[name] ? raw(`aria-invalid="true" aria-describedby="ce-${name}"`) : ''}>
    ${err[name] ? html`<span class="field__error" id="ce-${name}">${c.t(err[name])}</span>` : ''}
  </div>`;
}

export async function contactSubmit(c) {
  const data = await c.request.formData();
  const s = (k, max) => String(data.get(k) ?? '').trim().slice(0, max);
  const v = { full_name: s('full_name', 150), phone: s('phone', 30), email: s('email', 190).toLowerCase(), subject: s('subject', 200), body: s('body', 5000) };
  const check = await verifyForm(c.env.APP_SECRET, 'contact', data, c.request);
  if (check) return contactPage(c, { values: v, formError: check === 'expired' ? 'form_error_expired' : 'form_error_spam', status: 400 });
  if (await rateLimited(c.db, c.ip, 'contact_try', 20, 3600)) return contactPage(c, { values: v, formError: 'form_error_rate', status: 429 });

  const e = {};
  if (!v.full_name) e.full_name = 'err_required';
  if (!v.subject) e.subject = 'err_required';
  if (v.body.length < 5) e.body = 'err_required';
  const phone = v.phone ? normalizePhone(v.phone) : '';
  if (v.phone && !phone) e.phone = 'err_phone';
  if (v.email && !/^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(v.email)) e.email = 'err_email';
  if (!v.phone && !v.email) e.phone = 'err_phone_or_email';
  if (Object.keys(e).length) return contactPage(c, { values: v, errors: e, status: 422 });

  if (await rateLimited(c.db, c.ip, 'contact', 5, 3600)) return contactPage(c, { values: v, formError: 'form_error_rate', status: 429 });
  await run(c.db, 'INSERT INTO messages (full_name, phone, email, subject, body, lang, ip) VALUES (?, ?, ?, ?, ?, ?, ?)',
    v.full_name, phone || null, v.email || null, v.subject, v.body, c.lang, c.ip);
  sendLater(c, {
    to: c.setting('mail_to', c.setting('email')),
    subject: `Message du site : ${v.subject}`,
    text: `De : ${v.full_name}\nTéléphone : ${phone || '-'}\nE-mail : ${v.email || '-'}\n\n${v.body}`,
    replyTo: v.email || undefined,
  });
  return Response.redirect(`${c.url.origin}/contact?envoye=1#formulaire`, 303);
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
  const staticPaths = ['/', '/a-propos', '/services', '/corridors', '/suivi', '/proforma', '/outils', '/secteurs', '/actualites', '/evenements', '/galerie', '/carrieres', '/faq', '/contact', '/mentions-legales', '/confidentialite', '/conditions-generales'];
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
