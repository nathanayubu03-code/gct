/**
 * Index des services et fiche détaillée (même gabarit pour chaque service).
 */
import { html } from '../lib/html.js';
import { all, one } from '../lib/db.js';
import { icon, lines, excerpt } from '../lib/util.js';
import { layout, activeServices } from '../views/layout.js';
import { pageHead, prose, checkList, accordion, ctaBlock, photoSlot } from '../views/components.js';
import { notFoundPage } from './misc.js';

export async function servicesPage(c) {
  const { t, tr } = c;
  const services = await activeServices(c);
  const body = html`
${pageHead(t('nav_services'), t('services_lead'))}
<section class="section section--ice">
  <div class="wrap grid grid--3 reveal-stagger" data-reveal>
    ${services.map((s) => html`
    <article class="card card--link">
      <span class="card__icon">${icon(s.icon)}</span>
      <h2 class="h3"><a class="stretched" href="/services/${s.slug}">${tr(s, 'title')}</a></h2>
      <p>${tr(s, 'summary')}</p>
      <span class="card__link" aria-hidden="true">${t('learn_more')}${icon('arrow-right')}</span>
    </article>`)}
  </div>
</section>
<section class="section">
  <div class="wrap center">
    <p class="muted">${t('services_other')}</p>
    <p><a class="btn btn--ghost" href="/secteurs">${t('sectors_title')}${icon('arrow-right')}</a></p>
  </div>
</section>
${ctaBlock(c)}`;
  return layout(c, { title: t('nav_services'), description: t('services_lead'), nav: 'services', breadcrumbs: [[t('nav_services'), null]] }, body);
}

export async function serviceDetailPage(c, slug) {
  const { t, tr } = c;
  const s = await one(c.db, 'SELECT * FROM services WHERE slug = ? AND is_active = 1', slug);
  if (!s) return notFoundPage(c);
  const faq = await all(c.db, 'SELECT * FROM service_faq WHERE service_id = ? ORDER BY sort_order, id', s.id);
  const others = (await activeServices(c)).filter((o) => o.id !== s.id).slice(0, 3);
  const steps = lines(tr(s, 'steps'));
  const audience = lines(tr(s, 'audience'));
  const included = lines(tr(s, 'included'));
  const documents = lines(tr(s, 'documents'));
  const leadTime = tr(s, 'lead_time');
  const devisMode = ['road', 'air', 'sea', 'lake', 'customs', 'warehouse'].includes(s.mode) ? s.mode : '';

  const body = html`
${pageHead(tr(s, 'title'), tr(s, 'summary'))}
<section class="section">
  <div class="wrap service-layout">
    <div class="service-main">
      <div class="prose reveal" data-reveal>${prose(tr(s, 'body'))}</div>
      ${s.image ? html`<div class="reveal" data-reveal>${photoSlot(c, s.image, tr(s, 'title'), 'service-photo')}</div>` : ''}

      ${audience.length || included.length ? html`
      <div class="grid grid--2 mt-2">
        ${audience.length ? html`<div class="card"><h2 class="h3">${icon('users')} ${t('for_whom')}</h2>${checkList(audience)}</div>` : ''}
        ${included.length ? html`<div class="card"><h2 class="h3">${icon('check')} ${t('included')}</h2>${checkList(included)}</div>` : ''}
      </div>` : ''}

      ${steps.length ? html`
      <h2 class="mt-3">${t('how_title')}</h2>
      <ol class="steps steps--compact reveal-stagger" data-reveal>
        ${steps.map((st) => html`<li class="step"><p>${st}</p></li>`)}
      </ol>` : ''}

      ${documents.length ? html`
      <h2 class="mt-3">${t('documents_needed')}</h2>
      ${checkList(documents)}
      <p class="muted"><a href="/outils#documents">${t('documents_guide')}</a></p>` : ''}

      ${faq.length ? html`
      <h2 class="mt-3">${t('faq_service')}</h2>
      ${accordion(faq.map((f) => [tr(f, 'question'), html`<p>${tr(f, 'answer')}</p>`]))}` : ''}
    </div>

    <aside class="service-aside">
      <div class="card sticky-card">
        <span class="card__icon">${icon(s.icon)}</span>
        <h2 class="h3">${t('ask_quote_for', { service: tr(s, 'title') })}</h2>
        ${leadTime ? html`<p><strong>${t('indicative_lead_time')} :</strong><br>${leadTime}</p>` : ''}
        <a class="btn btn--primary btn--block" href="/proforma${devisMode ? '?mode=' + devisMode : ''}">${t('nav_quote')}</a>
        <a class="btn btn--ghost btn--block mt-1" href="/contact">${t('nav_contact')}</a>
      </div>
    </aside>
  </div>
</section>

${others.length ? html`
<section class="section section--ice">
  <div class="wrap">
    <h2>${t('other_services')}</h2>
    <div class="grid grid--3">
      ${others.map((o) => html`
      <article class="card card--link">
        <span class="card__icon">${icon(o.icon)}</span>
        <h3><a class="stretched" href="/services/${o.slug}">${tr(o, 'title')}</a></h3>
        <p>${excerpt(tr(o, 'summary'), 110)}</p>
      </article>`)}
    </div>
  </div>
</section>` : ''}`;

  const ld = [{
    '@context': 'https://schema.org', '@type': 'Service', name: tr(s, 'title'), description: tr(s, 'summary'),
    provider: { '@id': c.abs('/#organization') }, areaServed: 'RDC', url: c.abs('/services/' + s.slug),
  }];
  if (faq.length) {
    ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: tr(f, 'question'), acceptedAnswer: { '@type': 'Answer', text: tr(f, 'answer') } })) });
  }
  return layout(c, {
    title: tr(s, 'title'), description: tr(s, 'summary'), nav: 'services', jsonld: ld,
    breadcrumbs: [[t('nav_services'), '/services'], [tr(s, 'title'), null]],
  }, body);
}
