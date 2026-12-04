/**
 * Gabarit commun des pages publiques : <head>, barre supérieure, bandeau d'alerte,
 * navigation avec méga-menu, fil d'Ariane, pied de page, boutons flottants.
 */
import { html, raw, safeUrl } from '../lib/html.js';
import { all, one } from '../lib/db.js';
import { icon, phoneDisplay, telHref, waLink, companyPhones, socialLinks } from '../lib/util.js';
import { DEFAULT_LANG } from '../lib/i18n.js';
import { formToken } from '../lib/security.js';
import baseCss from '../styles/base.css';

/** Services actifs (méga-menu, pied de page, accueil). Mis en cache dans le contexte. */
export async function activeServices(c) {
  c._services ??= await all(c.db, 'SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order, id');
  return c._services;
}

async function activeAlert(c) {
  return one(c.db,
    `SELECT * FROM alerts WHERE is_active = 1
       AND (starts_at IS NULL OR starts_at <= datetime('now','+2 hours'))
       AND (ends_at IS NULL OR ends_at >= datetime('now','+2 hours'))
     ORDER BY CASE level WHEN 'urgent' THEN 0 WHEN 'attention' THEN 1 ELSE 2 END, id DESC LIMIT 1`);
}

const jsonLd = (c, data) =>
  raw(`<script type="application/ld+json" nonce="${c.nonce}">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`);

/**
 * Page complète.
 * page = { title, description, nav, breadcrumbs: [[libellé, lien|null]], ogImage, jsonld: [], noindex, bodyClass, scripts: [] }
 */
export async function layout(c, page, body) {
  const { t, tr, setting } = c;
  page = { title: '', description: '', nav: '', breadcrumbs: [], ogImage: '', jsonld: [], noindex: false, bodyClass: '', scripts: [], ogType: 'website', ...page };

  const [services, alert] = await Promise.all([activeServices(c), activeAlert(c)]);
  const siteName = setting('site_name', 'GLOBAL CARGO TRANSPORT SARL');
  const shortName = setting('site_short_name', 'GLOBAL CARGO TRANSPORT');
  const slogan = setting('slogan', 'WE CAN CARRY THE WORLD');
  const logo = '/' + setting('logo_path', 'assets/img/logo-officiel.webp').replace(/^\//, '');
  // Logo officiel : versions allégées pour l'en-tête et le filigrane. Logo envoyé depuis l'admin : utilisé tel quel.
  const official = logo === '/assets/img/logo-officiel.webp';
  const logoSmall = official ? '/assets/img/logo-mini.webp' : logo;
  const logoWatermark = official ? '/assets/img/logo-filigrane.webp' : logo;
  const favicon = '/' + setting('favicon_path', 'assets/img/favicon.png').replace(/^\//, '');
  const fullTitle = page.title ? `${page.title} | ${shortName}` : `${shortName} | ${slogan}`;
  const desc = page.description || t('hero_lead');
  const path = c.url.pathname;
  const canonical = c.abs(path) + (c.lang !== DEFAULT_LANG ? `?lang=${c.lang}` : '');
  const ogImage = c.abs(page.ogImage || setting('og_image', 'assets/img/og-default.jpg'));
  const phone1 = setting('phone_1');

  const orgLd = {
    '@context': 'https://schema.org',
    '@type': ['Organization', 'LocalBusiness'],
    '@id': c.abs('/#organization'),
    name: siteName, slogan, url: c.abs('/'), logo: c.abs(logo), image: ogImage,
    email: setting('email'),
    telephone: companyPhones(c).map(phoneDisplay),
    address: { '@type': 'PostalAddress', streetAddress: '25 Av de Goma, Q/Himbi', addressLocality: 'Goma', addressRegion: 'Nord-Kivu', addressCountry: 'CD' },
    geo: { '@type': 'GeoCoordinates', latitude: setting('map_lat'), longitude: setting('map_lng') },
    areaServed: ['RDC', 'Ouganda', 'Rwanda', 'Kenya', 'Tanzanie', 'Burundi'],
    sameAs: socialLinks(c).map((s) => s.url),
  };
  const crumbsLd = page.breadcrumbs.length ? {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [[t('home'), '/'], ...page.breadcrumbs].map(([name, href], i) => ({
      '@type': 'ListItem', position: i + 1, name, ...(href ? { item: c.abs(href) } : {}),
    })),
  } : null;

  const navItems = [
    ['home', t('home'), '/'], ['about', t('nav_about'), '/a-propos'], ['services', t('nav_services'), '/services'],
    ['corridors', t('nav_corridors'), '/corridors'], ['tracking', t('nav_tracking'), '/suivi'],
    ['news', t('nav_news'), '/actualites'], ['contact', t('nav_contact'), '/contact'],
  ];

  // Services groupés par famille pour le méga-menu
  const groups = {};
  for (const s of services) {
    let g = ['road', 'rail'].includes(s.mode) ? 'road' : ['air', 'sea', 'lake', 'river'].includes(s.mode) ? s.mode : 'other';
    if (['customs', 'warehouse'].includes(s.mode)) g = 'customs';
    (groups[g] ||= []).push(s);
  }
  const groupLabels = { road: t('mode_road'), air: t('mode_air'), sea: t('mode_sea'), lake: t('mode_lake'), river: t('mode_river'), customs: `${t('mode_customs')} / ${t('mode_warehouse')}`, other: t('mode_other') };
  const groupIcons = { road: 'truck', air: 'plane', sea: 'ship', lake: 'boat', river: 'barge', customs: 'customs', other: 'parcel' };

  const nlCode = c.url.searchParams.get('nl');
  const nlMsg = { ok: 'newsletter_ok', already: 'newsletter_already', invalid: 'newsletter_invalid', unsub: 'newsletter_unsubscribed', spam: 'form_error_spam', rate: 'form_error_rate' }[nlCode];
  const nlToken = await formToken(c.env.APP_SECRET, 'newsletter');
  const year = new Date(Date.now() + 7200000).getUTCFullYear();
  const ogLocale = { fr: 'fr_CD', en: 'en_GB', sw: 'sw_CD' }[c.lang];

  return html`<!doctype html>
<html lang="${c.lang}" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${fullTitle}</title>
<meta name="description" content="${desc}">
${page.noindex ? raw('<meta name="robots" content="noindex, follow">') : ''}
<link rel="canonical" href="${canonical}">
${c.langs.map((code) => html`<link rel="alternate" hreflang="${code}" href="${c.abs(path) + (code === DEFAULT_LANG ? '' : '?lang=' + code)}">\n`)}
<link rel="alternate" hreflang="x-default" href="${c.abs(path)}">
<meta name="theme-color" content="#006FB3">
<link rel="icon" href="${favicon}" type="${favicon.endsWith('.svg') ? 'image/svg+xml' : 'image/png'}">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<meta property="og:type" content="${page.ogType}">
<meta property="og:site_name" content="${shortName}">
<meta property="og:title" content="${page.title || shortName}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${ogImage}">
<meta property="og:locale" content="${ogLocale}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;700&amp;display=swap">
<style nonce="${c.nonce}">${raw(baseCss)}</style>
<link rel="stylesheet" href="${c.asset('assets/css/components.css')}">
<link rel="stylesheet" href="${c.asset('assets/css/pages.css')}">
<script nonce="${c.nonce}">document.documentElement.className=document.documentElement.className.replace('no-js','js');</script>
<script src="${c.asset('assets/js/main.js')}" defer></script>
${page.scripts.map((s) => html`<script src="${c.asset(s)}" defer></script>\n`)}
${jsonLd(c, orgLd)}
${crumbsLd ? jsonLd(c, crumbsLd) : ''}
${page.jsonld.map((d) => jsonLd(c, d))}
</head>
<body class="${page.bodyClass}${official ? ' has-watermark' : ''}">
<a class="skip-link" href="#main">${t('skip_to_content')}</a>
${official ? '' : html`<img class="site-watermark" src="${logoWatermark}" alt="" aria-hidden="true" width="620" height="757" decoding="async">`}

<div class="topbar">
  <div class="wrap">
    <div class="topbar__contacts">
      ${phone1 ? html`<a href="${telHref(phone1)}" aria-label="${t('call_us') + ' ' + phoneDisplay(phone1)}">${icon('phone')}<span>${phoneDisplay(phone1)}</span></a>` : ''}
      <a class="topbar__mail" href="mailto:${setting('email')}">${icon('mail')}<span>${setting('email')}</span></a>
      <span class="topbar__hours">${icon('clock')}&nbsp;${setting('hours_' + c.lang, setting('hours_fr'))}</span>
    </div>
    <ul class="lang-switch" aria-label="${t('language')}">
      ${c.langs.map((code) => html`<li><a href="${c.langUrl(code)}" hreflang="${code}" lang="${code}" ${code === c.lang ? raw('aria-current="true"') : ''}>${code.toUpperCase()}</a></li>`)}
    </ul>
  </div>
</div>

${alert ? html`
<div class="alert-bar alert-bar--${alert.level}" role="${alert.level === 'urgent' ? 'alert' : 'status'}">
  <div class="wrap">
    ${icon(alert.level === 'info' ? 'info' : 'alert')}
    <span class="alert-bar__label">${t('alert_' + alert.level)} :</span>
    <span>${tr(alert, 'message')}${alert.link_url ? html` <a href="${safeUrl(alert.link_url)}">${t('learn_more')}</a>` : ''}</span>
  </div>
</div>` : ''}

<header class="site-header" id="site-header">
  <div class="wrap site-header__inner">
    <a class="brand" href="/">
      <img src="${logoSmall}" alt="" width="46" height="56">
      <span class="brand__name" translate="no">GLOBAL CARGO<br>TRANSPORT<small>SARL</small></span>
    </a>
    <button class="nav-toggle" type="button" aria-controls="primary-nav" aria-expanded="false" data-label-open="${t('open_menu')}" data-label-close="${t('close_menu')}">
      ${icon('menu')}<span>${t('menu')}</span>
    </button>
    <nav class="primary-nav" id="primary-nav" aria-label="Navigation principale">
      <ul class="nav-list">
        ${navItems.map(([key, label, href]) => key === 'services' ? html`
        <li class="has-mega">
          <button class="nav-link" type="button" aria-expanded="false" aria-controls="mega-services" ${page.nav === 'services' ? raw('aria-current="page"') : ''}>${label}${icon('chevron-down')}</button>
          <div class="mega" id="mega-services">
            <div class="mega__grid">
              ${Object.entries(groups).map(([g, items]) => html`
              <div class="mega__group">
                <h4>${icon(groupIcons[g] || 'parcel')}${groupLabels[g] || g}</h4>
                <ul>${items.map((s) => html`<li><a href="/services/${s.slug}">${tr(s, 'title')}</a></li>`)}</ul>
              </div>`)}
            </div>
            <div class="mega__footer"><a class="mega__all" href="/services">${t('all_services')}${icon('arrow-right')}</a></div>
          </div>
        </li>` : html`
        <li><a class="nav-link" href="${href}" ${page.nav === key ? raw('aria-current="page"') : ''}>${label}</a></li>`)}
      </ul>
      <div class="nav-cta"><a class="btn btn--primary" href="/proforma">${t('nav_quote')}</a></div>
    </nav>
  </div>
</header>

${page.breadcrumbs.length ? html`
<nav class="breadcrumb" aria-label="${t('breadcrumb')}">
  <div class="wrap"><ol>
    <li><a href="/">${t('home')}</a></li>
    ${page.breadcrumbs.map(([label, href]) => html`<li>${href ? html`<a href="${href}">${label}</a>` : html`<span aria-current="page">${label}</span>`}</li>`)}
  </ol></div>
</nav>` : ''}

<main id="main" tabindex="-1">
${body}
</main>

<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <div class="footer-brand">
        <img src="${logoSmall}" alt="" width="72" height="72" loading="lazy">
        <div><strong>${siteName}</strong><br><span class="footer-slogan">${slogan}</span></div>
      </div>
      <p>${t('footer_about')}</p>
      ${socialLinks(c).length ? html`<ul class="social" aria-label="${t('follow_us')}">
        ${socialLinks(c).map((s) => html`<li><a href="${s.url}" rel="noopener" target="_blank" aria-label="${s.label}">${icon(s.key)}</a></li>`)}
      </ul>` : ''}
    </div>
    <div>
      <h2>${t('quick_links')}</h2>
      <ul class="footer-list">
        ${[['/a-propos', 'nav_about'], ['/suivi', 'nav_tracking'], ['/proforma', 'nav_quote'], ['/outils', 'nav_tools'], ['/actualites', 'nav_news'], ['/carrieres', 'nav_careers'], ['/faq', 'nav_faq']]
          .map(([href, k]) => html`<li><a href="${href}">${t(k)}</a></li>`)}
      </ul>
    </div>
    <div>
      <h2>${t('our_services')}</h2>
      <ul class="footer-list">
        ${services.slice(0, 6).map((s) => html`<li><a href="/services/${s.slug}">${tr(s, 'title')}</a></li>`)}
        <li><a href="/services"><strong>${t('all_services')}</strong></a></li>
      </ul>
    </div>
    <div>
      <h2>${t('contact_us')}</h2>
      <ul class="footer-list footer-contact">
        <li>${icon('pin')}<span>${setting('address')}</span></li>
        ${companyPhones(c).map((p) => html`<li>${icon('phone')}<a href="${telHref(p)}">${phoneDisplay(p)}</a></li>`)}
        <li>${icon('whatsapp')}<a href="${waLink(c, t('whatsapp_default_msg'))}" rel="noopener">WhatsApp</a></li>
        <li>${icon('mail')}<a href="mailto:${setting('email')}">${setting('email')}</a></li>
        ${setting('email_2') ? html`<li>${icon('mail')}<a href="mailto:${setting('email_2')}">${setting('email_2')}</a></li>` : ''}
      </ul>
      <h2 class="mt-2">${t('newsletter_title')}</h2>
      <p>${t('newsletter_text')}</p>
      ${nlMsg ? html`<p role="status"><strong>${t(nlMsg)}</strong></p>` : ''}
      <form class="newsletter" action="/newsletter" method="post">
        <input type="hidden" name="_ft" value="${nlToken}">
        <div class="hp" aria-hidden="true"><label for="hp-nl">Ne pas remplir</label><input type="text" id="hp-nl" name="website" tabindex="-1" autocomplete="off"></div>
        <input type="hidden" name="back" value="${path}">
        <label class="sr-only" for="nl-email">${t('newsletter_email')}</label>
        <input class="input" id="nl-email" type="email" name="email" required autocomplete="email" placeholder="${t('newsletter_email')}">
        <button class="btn" type="submit">${t('newsletter_button')}</button>
      </form>
    </div>
  </div>
  <div class="wrap footer-legal">
    <p>© ${year} ${siteName}. ${t('rights')}<br>
      ${t('rccm')} ${setting('rccm')} · ${t('id_nat')} ${setting('id_nat')} · ${t('tax_number')} ${setting('tax_number')}</p>
    <ul>
      <li><a href="/mentions-legales">${t('nav_legal')}</a></li>
      <li><a href="/confidentialite">${t('nav_privacy')}</a></li>
      <li><a href="/conditions-generales">${t('nav_terms')}</a></li>
    </ul>
  </div>
</footer>

<a class="wa-float" href="${waLink(c, t('whatsapp_default_msg'))}" rel="noopener" target="_blank" aria-label="${t('whatsapp_float')}">${icon('whatsapp')}<span>WhatsApp</span></a>
<button class="to-top" type="button" aria-label="${t('back_to_top')}">${icon('arrow-up')}</button>
</body>
</html>`;
}

/** Champs cachés d'un formulaire public : jeton signé + champ piège invisible. */
export async function formFields(c, form) {
  return html`<input type="hidden" name="_ft" value="${await formToken(c.env.APP_SECRET, form)}">
<div class="hp" aria-hidden="true"><label for="hp-${form}">Ne pas remplir</label><input type="text" id="hp-${form}" name="website" tabindex="-1" autocomplete="off"></div>`;
}
