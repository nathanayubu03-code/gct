/**
 * Page d'accueil : sections dans l'ordre du cahier des charges (§5).
 * Les sections alimentées par l'admin (témoignages, partenaires) disparaissent quand elles sont vides.
 */
import { html } from '../lib/html.js';
import { all, one } from '../lib/db.js';
import { icon, excerpt, modeLabel, modeIcon, phoneDisplay, telHref, waLink, isoGoma } from '../lib/util.js';
import { layout, activeServices } from '../views/layout.js';
import { rdcMap } from '../views/rdc-map.js';

/** Logo officiel de l'entreprise : affiché animé en deux calques (aigle et globe). */
export const OFFICIAL_LOGO = '/assets/img/logo-officiel.webp';

const NOW = "datetime('now','+2 hours')";

export async function homePage(c) {
  const { t, tr, setting } = c;
  const showUnconfirmed = setting('show_unconfirmed_figures', '1') === '1';

  const [services, figures, sectors, departures, postsAll, nextEvent, testimonials, partners] = await Promise.all([
    activeServices(c),
    all(c.db, `SELECT * FROM key_figures WHERE is_active = 1 ${showUnconfirmed ? '' : 'AND is_confirmed = 1'} ORDER BY sort_order LIMIT 4`),
    all(c.db, 'SELECT * FROM sectors WHERE is_active = 1 ORDER BY sort_order'),
    all(c.db, `SELECT * FROM departures WHERE is_published = 1 AND departure_at >= ${NOW} ORDER BY departure_at LIMIT 3`),
    all(c.db, `SELECT p.*, pc.name_fr AS cat_name_fr, pc.name_en AS cat_name_en
                 FROM posts p LEFT JOIN post_categories pc ON pc.id = p.category_id
                WHERE p.status IN ('publie','programme') AND p.published_at <= ${NOW}
                ORDER BY p.published_at DESC LIMIT 3`),
    one(c.db, `SELECT * FROM events WHERE status = 'publie' AND starts_at >= ${NOW} ORDER BY is_featured DESC, starts_at LIMIT 1`),
    all(c.db, 'SELECT * FROM testimonials WHERE is_validated = 1 AND consent = 1 ORDER BY sort_order, id DESC LIMIT 3'),
    all(c.db, 'SELECT * FROM partners WHERE is_published = 1 AND authorization_obtained = 1 AND logo IS NOT NULL ORDER BY sort_order'),
  ]);
  const homeServices = services.filter((s) => s.show_on_home === 1);
  // Trois cartes : l'événement à venir le plus proche remplace le troisième article
  const posts = nextEvent ? postsAll.slice(0, 2) : postsAll;
  const heroImage = setting('hero_image');
  const heroVideo = setting('hero_video');
  const logo = '/' + setting('logo_path', 'assets/img/logo-officiel.webp').replace(/^\//, '');
  const quoteModes = ['road', 'air', 'sea', 'lake', 'customs', 'warehouse'];
  const capClass = { disponible: 'ok', presque_complet: 'warn', complet: 'danger' };
  const fmt = (n) => Number(n).toLocaleString('fr-FR').replace(/ | /g, ' ');

  const body = html`
<!-- 1. Hero -->
<section class="hero" aria-labelledby="hero-title">
  ${heroImage || heroVideo ? html`
  <div class="hero__media" aria-hidden="true">
    ${heroImage ? html`<img src="/${heroImage}" alt="" fetchpriority="high">` : ''}
    ${heroVideo ? html`<video data-hero-video data-src="/${heroVideo}" muted loop playsinline preload="none" ${heroImage ? html`poster="/${heroImage}"` : ''}></video>` : ''}
  </div>` : ''}
  <svg class="hero__pattern" viewBox="0 0 720 560" aria-hidden="true" focusable="false">
    <g fill="none" stroke="#9ED8F7" stroke-width="2" stroke-linecap="round">
      <path class="route" d="M40 470 C 180 400, 230 300, 360 280 S 560 180, 690 80"/>
      <path class="route" d="M120 540 C 220 450, 330 430, 420 360 S 600 300, 700 330"/>
      <path class="route" d="M360 280 C 380 360, 330 430, 300 520"/>
      <path class="route" d="M200 120 C 280 160, 320 220, 360 280"/>
    </g>
    <g fill="#FFFFFF">
      <circle class="dot" cx="40" cy="470" r="5"/><circle class="dot" cx="360" cy="280" r="8"/>
      <circle class="dot" cx="690" cy="80" r="5"/><circle class="dot" cx="700" cy="330" r="5"/>
      <circle class="dot" cx="300" cy="520" r="5"/><circle class="dot" cx="200" cy="120" r="5"/>
      <circle class="dot" cx="420" cy="360" r="4"/><circle class="dot" cx="120" cy="540" r="4"/>
    </g>
  </svg>
  <div class="wrap">
    <div class="hero__grid">
      <div class="hero__inner hero__text">
        <p class="hero__kicker">${t('hero_kicker')}</p>
        <h1 id="hero-title">${setting('site_name')}</h1>
        <p class="hero__slogan">${setting('slogan')}</p>
        <p class="hero__lead">${t('hero_lead')}</p>
        <div class="hero__actions">
          <a class="btn btn--light" href="/proforma">${icon('truck')}${t('hero_cta_quote')}</a>
          <a class="btn btn--ghost-light" href="/services">${t('hero_cta_services')}</a>
        </div>
      </div>
      ${logo === OFFICIAL_LOGO ? html`
      <div class="hero__logo logo-anim" aria-hidden="true">
        <img class="logo-anim__globe" src="/assets/img/logo-globe.webp" alt="" width="600" height="733" fetchpriority="high">
        <span class="logo-anim__shine"></span>
        <img class="logo-anim__eagle" src="/assets/img/logo-aigle.webp" alt="" width="600" height="733" fetchpriority="high">
      </div>` : html`
      <div class="hero__logo" aria-hidden="true">
        <img src="${logo}" alt="" width="330" height="421" fetchpriority="high">
      </div>`}
    </div>
  </div>
</section>

<!-- 2. Boîte d'action rapide -->
<div class="wrap">
  <div class="quickbox" data-tabs>
    <div class="tabs__list" role="tablist" aria-label="${t('quick_box')}">
      <button class="tabs__tab" type="button" role="tab" id="tab-track" aria-controls="panel-track" aria-selected="true">${icon('search')}${t('tab_track')}</button>
      <button class="tabs__tab" type="button" role="tab" id="tab-quote" aria-controls="panel-quote" aria-selected="false" tabindex="-1">${icon('calculator')}${t('tab_quote')}</button>
    </div>
    <div class="tabs__panel" role="tabpanel" id="panel-track" aria-labelledby="tab-track">
      <h2 class="quickbox__title sr-only">${t('tab_track')}</h2>
      <form class="inline-form inline-form--track" action="/suivi" method="get">
        <div class="field">
          <label for="qt-number">${t('tracking_number')}</label>
          <input class="input" id="qt-number" name="n" type="text" autocomplete="off" autocapitalize="characters"
                 placeholder="${t('tracking_placeholder')}" pattern="[Gg][Cc][Tt]-?\\d{4}-?\\d{6}" required aria-describedby="qt-help">
          <span class="hint" id="qt-help">${t('tracking_help')}</span>
        </div>
        <button class="btn btn--primary" type="submit">${icon('search')}${t('track_button')}</button>
      </form>
    </div>
    <div class="tabs__panel" role="tabpanel" id="panel-quote" aria-labelledby="tab-quote" hidden>
      <h2 class="quickbox__title sr-only">${t('tab_quote')}</h2>
      <form class="inline-form inline-form--quote" action="/proforma" method="get">
        <div class="field">
          <label for="qq-mode">${t('quote_mode')}</label>
          <select class="select" id="qq-mode" name="mode">
            <option value="">${t('choose')}</option>
            ${quoteModes.map((m) => html`<option value="${m}">${modeLabel(c, m)}</option>`)}
          </select>
        </div>
        <div class="field">
          <label for="qq-from">${t('quote_origin')}</label>
          <input class="input" id="qq-from" name="from" type="text" autocomplete="off" placeholder="${t('origin_placeholder')}">
        </div>
        <div class="field">
          <label for="qq-to">${t('quote_destination')}</label>
          <input class="input" id="qq-to" name="to" type="text" autocomplete="off" placeholder="${t('destination_placeholder')}">
        </div>
        <button class="btn btn--primary" type="submit">${t('quote_button')}${icon('arrow-right')}</button>
      </form>
    </div>
  </div>

  <!-- 3. Points forts -->
  <div class="strengths reveal-stagger" data-reveal>
    ${[['pin', 1], ['route', 2], ['customs', 3], ['eye', 4]].map(([ic, i]) => html`
    <div class="strength">
      <span class="card__icon">${icon(ic)}</span>
      <div><h3>${t(`strength_${i}_title`)}</h3><p>${t(`strength_${i}_text`)}</p></div>
    </div>`)}
  </div>
</div>

<!-- 4. Modes de transport -->
${homeServices.length ? html`
<section class="section" aria-labelledby="modes-title">
  <div class="wrap">
    <div class="section__head reveal" data-reveal>
      <span class="kicker">${t('nav_services')}</span>
      <h2 id="modes-title">${t('modes_title')}</h2>
      <p>${t('modes_lead')}</p>
    </div>
    <div class="grid grid--3 reveal-stagger" data-reveal>
      ${homeServices.map((s) => html`
      <article class="card card--link">
        <span class="card__icon">${icon(s.icon)}</span>
        <h3><a class="stretched" href="/services/${s.slug}">${tr(s, 'title')}</a></h3>
        <p>${tr(s, 'summary')}</p>
        <span class="card__link" aria-hidden="true">${t('learn_more')}${icon('arrow-right')}</span>
      </article>`)}
    </div>
  </div>
</section>` : ''}

<!-- 5. Chiffres clés -->
${figures.length ? html`
<section class="section section--blue" aria-labelledby="figures-title">
  <div class="wrap">
    <div class="section__head section__head--center reveal" data-reveal><h2 id="figures-title">${t('figures_title')}</h2></div>
    <div class="figures reveal-stagger" data-reveal>
      ${figures.map((f) => html`
      <div class="figure">
        <span class="figure__value">${f.prefix || ''}<span data-count="${f.value}">${fmt(f.value)}</span>${f.suffix || ''}</span>
        <span class="figure__label">${tr(f, 'label')}</span>
      </div>`)}
    </div>
  </div>
</section>` : ''}

<!-- 6. Comment ça marche -->
<section class="section section--ice" aria-labelledby="how-title">
  <div class="wrap">
    <div class="section__head section__head--center reveal" data-reveal>
      <h2 id="how-title">${t('how_title')}</h2>
      <p>${t('how_lead')}</p>
    </div>
    <ol class="steps reveal-stagger" data-reveal>
      ${[1, 2, 3, 4].map((i) => html`<li class="step"><h3>${t(`how_${i}_title`)}</h3><p>${t(`how_${i}_text`)}</p></li>`)}
    </ol>
  </div>
</section>

<!-- 7. Partout en RDC : carte du pays et réseau national -->
<section class="section section--rdc" aria-labelledby="rdc-title">
  <div class="wrap home-rdc">
    <div class="reveal" data-reveal>
      <span class="kicker">${t('rdc_kicker')}</span>
      <h2 id="rdc-title">${t('rdc_title')}</h2>
      <p class="muted">${t('rdc_lead')}</p>
      <ul class="corridor-list">
        <li>${icon('truck')}<span><strong>${t('rdc_point_road')}</strong><br><small>${t('rdc_point_road_text')}</small></span></li>
        <li>${icon('boat')}<span><strong>${t('rdc_point_water')}</strong><br><small>${t('rdc_point_water_text')}</small></span></li>
        <li>${icon('plane')}<span><strong>${t('rdc_point_air')}</strong><br><small>${t('rdc_point_air_text')}</small></span></li>
      </ul>
      <div class="btn-row">
        <a class="btn btn--primary" href="/proforma">${t('hero_cta_quote')}${icon('arrow-right')}</a>
        <a class="btn btn--ghost" href="/corridors">${t('rdc_import_routes')}</a>
      </div>
    </div>
    <div class="reveal" data-reveal>${rdcMap(c)}</div>
  </div>
</section>

<!-- 8. Secteurs servis -->
${sectors.length ? html`
<section class="section section--ice" aria-labelledby="sectors-title">
  <div class="wrap">
    <div class="section__head reveal" data-reveal>
      <h2 id="sectors-title">${t('sectors_title')}</h2>
      <p>${t('sectors_lead')}</p>
    </div>
    <ul class="chips reveal-stagger" data-reveal>
      ${sectors.map((s) => html`<li><a class="chip" href="/secteurs#${s.slug}">${icon(s.icon)}${tr(s, 'name')}</a></li>`)}
    </ul>
  </div>
</section>` : ''}

<!-- 9. Prochains départs -->
<section class="section" aria-labelledby="departures-title">
  <div class="wrap">
    <div class="flex-between section__head reveal" data-reveal>
      <div><h2 id="departures-title">${t('departures_title')}</h2><p>${t('departures_lead')}</p></div>
      <a class="btn btn--ghost btn--sm" href="/departs">${t('all_departures')}</a>
    </div>
    ${departures.length ? html`
    <ul class="departures reveal-stagger" data-reveal>
      ${departures.map((d) => {
        const [day, mon] = c.dateBadge(d.departure_at);
        const book = new URLSearchParams({ mode: d.mode, from: d.origin, to: d.destination, depart: d.id });
        return html`
      <li class="departure">
        <div class="departure__top">
          <time class="date-badge" datetime="${isoGoma(d.departure_at)}"><strong>${day}</strong><span>${mon}</span></time>
          <div>
            <div class="departure__route">${d.origin}${icon('arrow-right')}${d.destination}</div>
            <div class="departure__kind">${icon(modeIcon(d.mode))}${tr(d, 'kind') || modeLabel(c, d.mode)}</div>
          </div>
        </div>
        <span class="badge badge--${capClass[d.capacity_status]}">${t('capacity_' + d.capacity_status)}</span>
        ${d.cutoff_at ? html`<p class="departure__meta">${t('departure_cutoff')} ${c.formatDate(d.cutoff_at, true)}</p>` : ''}
        ${d.capacity_status !== 'complet' ? html`<a class="btn btn--primary btn--sm" href="/proforma?${book.toString()}">${t('book_place')}</a>` : ''}
      </li>`;
      })}
    </ul>` : html`<p class="notice">${t('departures_none')}</p>`}
  </div>
</section>

<!-- 10. Pourquoi nous choisir -->
<section class="section section--ice" aria-labelledby="why-title">
  <div class="wrap">
    <div class="section__head reveal" data-reveal><h2 id="why-title">${t('why_title')}</h2></div>
    <ul class="why reveal-stagger" data-reveal>
      ${[['clock', 1], ['shield', 2], ['map', 3], ['users', 4], ['eye', 5]].map(([ic, i]) => html`
      <li><span class="card__icon">${icon(ic)}</span><div><h3>${t(`why_${i}_title`)}</h3><p>${t(`why_${i}_text`)}${i === 5 ? html` <a href="/mentions-legales">${t('nav_legal')}</a>` : ''}</p></div></li>`)}
    </ul>
  </div>
</section>

<!-- 11. Actualités et événements -->
${posts.length || nextEvent ? html`
<section class="section" aria-labelledby="news-title">
  <div class="wrap">
    <div class="flex-between section__head reveal" data-reveal>
      <h2 id="news-title">${t('news_title')}</h2>
      <a class="btn btn--ghost btn--sm" href="/actualites">${t('all_news')}</a>
    </div>
    <div class="grid grid--3 reveal-stagger" data-reveal>
      ${posts.map((p) => html`
      <article class="post-card">
        <div class="post-card__media">
          ${p.cover_image ? html`<img src="/${p.cover_image}" alt="${p.cover_alt || ''}" loading="lazy" width="640" height="360">` : html`<div class="placeholder">${t('photo_to_provide')}</div>`}
        </div>
        <div class="post-card__body">
          <div class="post-card__meta">
            ${p.cat_name_fr ? html`<span class="badge badge--plain">${tr(p, 'cat_name')}</span>` : ''}
            <time datetime="${String(p.published_at).slice(0, 10)}">${c.formatDate(p.published_at)}</time>
          </div>
          <h3><a href="/actualites/${p.slug}">${tr(p, 'title')}</a></h3>
          <p>${tr(p, 'excerpt') || excerpt(tr(p, 'body'))}</p>
        </div>
      </article>`)}
      ${nextEvent ? (() => {
        const [day, mon] = c.dateBadge(nextEvent.starts_at);
        return html`
      <article class="post-card post-card--event">
        <div class="post-card__media event-media">
          <time class="date-badge date-badge--lg" datetime="${isoGoma(nextEvent.starts_at)}"><strong>${day}</strong><span>${mon}</span></time>
        </div>
        <div class="post-card__body">
          <div class="post-card__meta"><span class="badge badge--plain">${icon('calendar')}${t('event')}</span>${nextEvent.location ? html`<span>${nextEvent.location}</span>` : ''}</div>
          <h3><a href="/evenements/${nextEvent.slug}">${tr(nextEvent, 'title')}</a></h3>
          <p>${excerpt(tr(nextEvent, 'description'))}</p>
        </div>
      </article>`;
      })() : ''}
    </div>
  </div>
</section>` : ''}

<!-- 12. Témoignages (uniquement réels et validés) -->
${testimonials.length ? html`
<section class="section section--ice" aria-labelledby="testi-title">
  <div class="wrap">
    <div class="section__head reveal" data-reveal><h2 id="testi-title">${t('testimonials_title')}</h2></div>
    <div class="grid grid--3 reveal-stagger" data-reveal>
      ${testimonials.map((m) => html`
      <figure class="card testimonial">
        <span class="card__icon">${icon('quote')}</span>
        <blockquote>${tr(m, 'content')}</blockquote>
        <figcaption><strong>${m.author_name}</strong>${[m.author_role, m.organization].filter(Boolean).join(', ')}</figcaption>
      </figure>`)}
    </div>
  </div>
</section>` : ''}

<!-- 13. Partenaires et clients (avec autorisation uniquement) -->
${partners.length ? html`
<section class="section" aria-labelledby="partners-title">
  <div class="wrap">
    <div class="section__head section__head--center"><h2 id="partners-title">${t('partners_title')}</h2></div>
    <ul class="partners">
      ${partners.map((p) => {
        const img = html`<img src="/${p.logo}" alt="${p.name}" loading="lazy" height="56">`;
        return html`<li>${p.url ? html`<a href="${p.url}" rel="noopener" target="_blank">${img}</a>` : img}</li>`;
      })}
    </ul>
  </div>
</section>` : ''}

<!-- 14. Appel à l'action final -->
<section class="section" aria-labelledby="cta-title">
  <div class="wrap">
    <div class="cta-final reveal" data-reveal>
      <h2 id="cta-title">${t('final_cta_title')}</h2>
      <p>${t('final_cta_text')}</p>
      <div class="cta-final__actions">
        <a class="btn btn--light" href="/proforma">${t('nav_quote')}</a>
        <a class="btn btn--ghost-light" href="${telHref(setting('phone_1'))}">${icon('phone')}${t('call')} ${phoneDisplay(setting('phone_1'))}</a>
        <a class="btn btn--wa" href="${waLink(c, t('whatsapp_default_msg'))}" rel="noopener" target="_blank">${icon('whatsapp')}WhatsApp</a>
      </div>
    </div>
  </div>
</section>`;

  return layout(c, { nav: 'home', bodyClass: 'page-home' }, body);
}
