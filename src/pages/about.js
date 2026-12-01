/**
 * Pages À propos et Secteurs servis.
 */
import { html } from '../lib/html.js';
import { all } from '../lib/db.js';
import { icon } from '../lib/util.js';
import { layout } from '../views/layout.js';
import { pageHead, prose, ctaBlock, photoSlot } from '../views/components.js';

export async function aboutPage(c) {
  const { t, tr } = c;
  const [pages, fleet, team] = await Promise.all([
    all(c.db, "SELECT * FROM pages WHERE slug IN ('a-propos-histoire','a-propos-mission','a-propos-vision','a-propos-valeurs','mot-du-gerant','agrements','engagements')"),
    all(c.db, 'SELECT * FROM fleet ORDER BY sort_order, id'),
    all(c.db, 'SELECT * FROM team_members WHERE is_published = 1 ORDER BY sort_order, id'),
  ]);
  const p = Object.fromEntries(pages.map((r) => [r.slug, r]));
  const block = (slug) => (p[slug] ? prose(tr(p[slug], 'body')) : '');
  const title = (slug, def) => (p[slug] ? tr(p[slug], 'title') : def);

  const body = html`
${pageHead(t('nav_about'), t('about_lead'))}

<section class="section">
  <div class="wrap split">
    <div class="prose reveal" data-reveal>
      <span class="kicker">${setting(c, 'site_short_name')}</span>
      <h2>${title('a-propos-histoire', t('our_story'))}</h2>
      ${block('a-propos-histoire')}
    </div>
    <div class="reveal" data-reveal>${photoSlot(c, p['a-propos-histoire']?.image, '', 'split__media')}</div>
  </div>
</section>

<section class="section section--ice">
  <div class="wrap">
    <div class="grid grid--3 reveal-stagger" data-reveal>
      ${[['a-propos-mission', 'route'], ['a-propos-vision', 'eye'], ['a-propos-valeurs', 'handshake']].map(([slug, ic]) => html`
      <article class="card">
        <span class="card__icon">${icon(ic)}</span>
        <h3>${title(slug, '')}</h3>
        <div class="card__prose">${block(slug)}</div>
      </article>`)}
    </div>
  </div>
</section>

<section class="section" aria-labelledby="manager-title">
  <div class="wrap split split--reverse">
    <div class="reveal" data-reveal>${photoSlot(c, p['mot-du-gerant']?.image, t('manager_photo_alt'), 'split__media split__media--portrait')}</div>
    <div class="prose reveal" data-reveal>
      <h2 id="manager-title">${title('mot-du-gerant', t('manager_word'))}</h2>
      ${block('mot-du-gerant')}
    </div>
  </div>
</section>

${team.length ? html`
<section class="section section--ice" aria-labelledby="team-title">
  <div class="wrap">
    <div class="section__head"><h2 id="team-title">${t('team_title')}</h2></div>
    <div class="grid grid--4 reveal-stagger" data-reveal>
      ${team.map((m) => html`
      <figure class="card team-card">
        ${photoSlot(c, m.photo, m.full_name, 'team-card__photo')}
        <figcaption><strong>${m.full_name}</strong><br><span class="muted">${tr(m, 'position')}</span></figcaption>
      </figure>`)}
    </div>
  </div>
</section>` : ''}

${fleet.length ? html`
<section class="section" aria-labelledby="fleet-title">
  <div class="wrap">
    <div class="section__head"><h2 id="fleet-title">${t('fleet_title')}</h2><p>${t('fleet_lead')}</p></div>
    <div class="grid grid--4 reveal-stagger" data-reveal>
      ${fleet.map((f) => html`
      <article class="card fleet-card">
        ${photoSlot(c, f.image, tr(f, 'type'), 'fleet-card__photo')}
        <h3>${tr(f, 'type')}</h3>
        <p>${f.capacity ? html`${t('capacity')} : <strong>${f.capacity}</strong>` : ''}${f.quantity ? html`<br>${t('quantity')} : <strong>${f.quantity}</strong>` : ''}</p>
      </article>`)}
    </div>
  </div>
</section>` : ''}

<section class="section section--ice">
  <div class="wrap grid grid--2">
    <article class="card prose"><h2>${title('agrements', t('licences_title'))}</h2>${block('agrements')}</article>
    <article class="card prose"><h2>${title('engagements', t('commitments_title'))}</h2>${block('engagements')}</article>
  </div>
</section>

${ctaBlock(c)}`;

  return layout(c, { title: t('nav_about'), description: t('about_lead'), nav: 'about', breadcrumbs: [[t('nav_about'), null]] }, body);
}

export async function sectorsPage(c) {
  const { t, tr } = c;
  const sectors = await all(c.db, 'SELECT * FROM sectors WHERE is_active = 1 ORDER BY sort_order');
  const body = html`
${pageHead(t('sectors_title'), t('sectors_page_lead'))}
<section class="section">
  <div class="wrap grid grid--2 reveal-stagger" data-reveal>
    ${sectors.map((s) => html`
    <article class="card sector-card" id="${s.slug}">
      <span class="card__icon">${icon(s.icon)}</span>
      <h2 class="h3">${tr(s, 'name')}</h2>
      <h3 class="sector-card__label">${t('typical_needs')}</h3>
      <p>${tr(s, 'needs')}</p>
      <h3 class="sector-card__label">${t('our_answer')}</h3>
      <p>${tr(s, 'answer')}</p>
    </article>`)}
  </div>
</section>
${ctaBlock(c)}`;
  return layout(c, { title: t('sectors_title'), description: t('sectors_page_lead'), nav: 'services', breadcrumbs: [[t('sectors_title'), null]] }, body);
}

const setting = (c, k) => c.setting(k);
