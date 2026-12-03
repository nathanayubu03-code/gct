/**
 * FAQ, mentions légales, pages juridiques, outils et ressources.
 */
import { html } from '../lib/html.js';
import { all, one } from '../lib/db.js';
import { icon, excerpt } from '../lib/util.js';
import { layout } from '../views/layout.js';
import { pageHead, prose, accordion, ctaBlock } from '../views/components.js';
import { notFoundPage } from './misc.js';

const FAQ_THEMES = ['devis', 'delais', 'douane', 'assurance', 'paiement', 'suivi', 'litiges'];

export async function faqPage(c) {
  const { t, tr } = c;
  const rows = await all(c.db, 'SELECT * FROM faq WHERE is_published = 1 ORDER BY sort_order, id');
  const themes = FAQ_THEMES.filter((th) => rows.some((r) => r.theme === th));
  const body = html`
${pageHead(t('nav_faq'), t('faq_lead'))}
<section class="section">
  <div class="wrap faq-layout">
    <nav class="faq-nav" aria-label="${t('faq_themes')}">
      <ul>${themes.map((th) => html`<li><a href="#theme-${th}">${t('faq_theme_' + th)}</a></li>`)}</ul>
    </nav>
    <div>
      ${themes.map((th) => html`
      <section id="theme-${th}" class="faq-group" aria-labelledby="h-${th}">
        <h2 id="h-${th}" class="h3">${t('faq_theme_' + th)}</h2>
        ${accordion(rows.filter((r) => r.theme === th).map((r) => [tr(r, 'question'), html`<p>${tr(r, 'answer')}</p>`]))}
      </section>`)}
      <div class="notice mt-2">${t('faq_more')} <a href="/contact">${t('nav_contact')}</a></div>
    </div>
  </div>
</section>`;
  const ld = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: rows.map((r) => ({ '@type': 'Question', name: tr(r, 'question'), acceptedAnswer: { '@type': 'Answer', text: tr(r, 'answer') } })),
  };
  return layout(c, { title: t('nav_faq'), description: t('faq_lead'), jsonld: [ld], breadcrumbs: [[t('nav_faq'), null]] }, body);
}

export async function legalPage(c) {
  const { t, setting } = c;
  const copyRow = (label, val) => html`
  <div class="copy-row">
    <dt>${label}</dt>
    <dd><code>${val}</code><button class="btn btn--ghost btn--sm" type="button" data-copy="${val}" data-copied="${t('copied')}">${icon('copy')}<span>${t('copy')}</span></button></dd>
  </div>`;
  const body = html`
${pageHead(t('nav_legal'), t('legal_lead'))}
<section class="section">
  <div class="wrap grid grid--2">
    <article class="card">
      <span class="card__icon">${icon('customs')}</span>
      <h2 class="h3">${t('legal_identity')}</h2>
      <dl class="copy-list">
        <div class="copy-row"><dt>${t('company_name')}</dt><dd><strong>${setting('site_name')}</strong></dd></div>
        <div class="copy-row"><dt>${t('address')}</dt><dd>${setting('address')}</dd></div>
        ${copyRow(t('rccm'), setting('rccm'))}
        ${copyRow(t('id_nat'), setting('id_nat'))}
        ${copyRow(t('tax_number'), setting('tax_number'))}
        <div class="copy-row"><dt>${t('email_label')}</dt><dd><a href="mailto:${setting('email')}">${setting('email')}</a>${setting('email_2') ? html`<br><a href="mailto:${setting('email_2')}">${setting('email_2')}</a>` : ''}</dd></div>
      </dl>
    </article>
    <article class="card">
      <span class="card__icon">${icon('lock')}</span>
      <h2 class="h3">${t('bank_accounts')}</h2>
      <dl class="copy-list">
        ${[1, 2].filter((i) => setting(`bank_${i}_account`)).map((i) => copyRow(setting(`bank_${i}_name`), setting(`bank_${i}_account`)))}
      </dl>
      <p class="notice notice--warn" role="note">${icon('alert')} ${t('bank_warning')}</p>
    </article>
  </div>
  <div class="wrap mt-2">
    <article class="card prose">
      <h2 class="h3">${t('publication')}</h2>
      <p>${t('publication_director')} : ${t('manager')}, ${setting('site_name')}.</p>
      <p>${t('hosting')} : ${setting('host_info', 'Cloudflare, Inc.')}</p>
      <p>${t('ip_rights')}</p>
    </article>
  </div>
</section>`;
  return layout(c, { title: t('nav_legal'), description: t('legal_lead'), breadcrumbs: [[t('nav_legal'), null]] }, body);
}

/** Pages juridiques stockées dans la table pages (confidentialité, conditions générales). */
export async function contentPage(c, slug) {
  const { tr } = c;
  const p = await one(c.db, 'SELECT * FROM pages WHERE slug = ?', slug);
  if (!p) return notFoundPage(c);
  const title = tr(p, 'title');
  const body = html`
${pageHead(title)}
<section class="section"><div class="wrap"><div class="prose">${prose(tr(p, 'body'))}</div>
<p class="muted mt-2">${c.t('last_update')} : ${c.formatDate(p.updated_at)}</p></div></section>`;
  return layout(c, { title, description: tr(p, 'meta_description') || excerpt(tr(p, 'body')), breadcrumbs: [[title, null]] }, body);
}

// ---------------------------------------------------------------------
// Outils et ressources
// ---------------------------------------------------------------------

/** Incoterms 2020 : [code, nom, modes, transfert du risque, transport principal payé par, assurance, dédouanement export, import]. */
const INCOTERMS = [
  ['EXW', 'Ex Works', 'all', 'risk_exw', 'buyer', 'none', 'buyer', 'buyer'],
  ['FCA', 'Free Carrier', 'all', 'risk_fca', 'buyer', 'none', 'seller', 'buyer'],
  ['CPT', 'Carriage Paid To', 'all', 'risk_fca', 'seller', 'none', 'seller', 'buyer'],
  ['CIP', 'Carriage and Insurance Paid To', 'all', 'risk_fca', 'seller', 'seller_a', 'seller', 'buyer'],
  ['DAP', 'Delivered at Place', 'all', 'risk_dap', 'seller', 'none', 'seller', 'buyer'],
  ['DPU', 'Delivered at Place Unloaded', 'all', 'risk_dpu', 'seller', 'none', 'seller', 'buyer'],
  ['DDP', 'Delivered Duty Paid', 'all', 'risk_dap', 'seller', 'none', 'seller', 'seller'],
  ['FAS', 'Free Alongside Ship', 'sea', 'risk_fas', 'buyer', 'none', 'seller', 'buyer'],
  ['FOB', 'Free On Board', 'sea', 'risk_fob', 'buyer', 'none', 'seller', 'buyer'],
  ['CFR', 'Cost and Freight', 'sea', 'risk_fob', 'seller', 'none', 'seller', 'buyer'],
  ['CIF', 'Cost, Insurance and Freight', 'sea', 'risk_fob', 'seller', 'seller_c', 'seller', 'buyer'],
];

/** Conteneurs : dimensions intérieures moyennes (varient selon le propriétaire). */
const CONTAINERS = [
  ["20' standard", '5,90 × 2,35 × 2,39 m', '33 m³', '≈ 28 t'],
  ["40' standard", '12,03 × 2,35 × 2,39 m', '67 m³', '≈ 26,5 t'],
  ["40' High Cube", '12,03 × 2,35 × 2,69 m', '76 m³', '≈ 26,5 t'],
  ["20' reefer", '5,44 × 2,29 × 2,27 m', '28 m³', '≈ 27 t'],
  ["40' HC reefer", '11,58 × 2,29 × 2,50 m', '67 m³', '≈ 29 t'],
];

export async function toolsPage(c) {
  const { t, tr, setting } = c;
  const [docs, restrictions, glossary, downloads] = await Promise.all([
    all(c.db, "SELECT * FROM resources WHERE kind = 'document_type' AND is_published = 1 ORDER BY sort_order"),
    all(c.db, "SELECT * FROM resources WHERE kind = 'restriction' AND is_published = 1 ORDER BY level, sort_order"),
    all(c.db, "SELECT * FROM resources WHERE kind = 'glossaire' AND is_published = 1 ORDER BY title_fr"),
    all(c.db, "SELECT * FROM media WHERE usage_tag = 'download' ORDER BY sort_order, id"),
  ]);
  const party = (p) => (p === 'none' ? '—' : t('party_' + p));
  const coefAir = Number(setting('vol_coef_air', '6000'));
  const coefRoad = Number(setting('vol_coef_road', '333'));
  const coefSea = Number(setting('vol_coef_sea', '1000'));

  const body = html`
${pageHead(t('nav_tools'), t('tools_lead'))}
<nav class="wrap toc" aria-label="${t('on_this_page')}">
  <ul>
    <li><a href="#calculateur">${t('calc_title')}</a></li>
    <li><a href="#convertisseur">${t('converter_title')}</a></li>
    <li><a href="#incoterms">Incoterms 2020</a></li>
    <li><a href="#conteneurs">${t('containers_title')}</a></li>
    <li><a href="#documents">${t('documents_title')}</a></li>
    <li><a href="#restrictions">${t('restrictions_title')}</a></li>
    <li><a href="#glossaire">${t('glossary_title')}</a></li>
  </ul>
</nav>

<section class="section" id="calculateur" aria-labelledby="calc-h">
  <div class="wrap">
    <h2 id="calc-h">${t('calc_title')}</h2>
    <p class="muted">${t('calc_lead')}</p>
    <form class="card calc" data-calc data-coef-air="${coefAir}" data-coef-road="${coefRoad}" data-coef-sea="${coefSea}" novalidate>
      <div class="calc__inputs">
        <div class="field"><label for="cl">${t('length_cm')}</label><input class="input" id="cl" name="l" type="number" min="0" step="any" inputmode="decimal"></div>
        <div class="field"><label for="cw">${t('width_cm')}</label><input class="input" id="cw" name="w" type="number" min="0" step="any" inputmode="decimal"></div>
        <div class="field"><label for="ch">${t('height_cm')}</label><input class="input" id="ch" name="h" type="number" min="0" step="any" inputmode="decimal"></div>
        <div class="field"><label for="cq">${t('quantity')}</label><input class="input" id="cq" name="q" type="number" min="1" step="1" value="1" inputmode="numeric"></div>
        <div class="field"><label for="ck">${t('real_weight_kg')}</label><input class="input" id="ck" name="kg" type="number" min="0" step="any" inputmode="decimal"></div>
      </div>
      <output class="calc__results" for="cl cw ch cq ck" aria-live="polite">
        <div><span>${t('volume')}</span><strong data-out="m3">—</strong></div>
        <div><span>${icon('plane')} ${t('mode_air')}</span><strong data-out="air">—</strong><small>${t('calc_air_rule', { n: coefAir })}</small></div>
        <div><span>${icon('truck')} ${t('mode_road')}</span><strong data-out="road">—</strong><small>${t('calc_road_rule', { n: coefRoad })}</small></div>
        <div><span>${icon('ship')} ${t('mode_sea')}</span><strong data-out="sea">—</strong><small>${t('calc_sea_rule')}</small></div>
      </output>
      <noscript><p class="notice">${t('calc_noscript')}</p></noscript>
    </form>
  </div>
</section>

<section class="section section--ice" id="convertisseur" aria-labelledby="conv-h">
  <div class="wrap">
    <h2 id="conv-h">${t('converter_title')}</h2>
    <form class="card converter" data-converter novalidate>
      ${[['kg', 'lb', 2.20462], ['m3', 'ft3', 35.3147], ['cm', 'in', 0.393701]].map(([a, b, f]) => html`
      <div class="converter__row" data-factor="${f}">
        <div class="field"><label for="cv-${a}">${t('unit_' + a)}</label><input class="input" id="cv-${a}" data-side="a" type="number" step="any" inputmode="decimal"></div>
        <span aria-hidden="true">⇄</span>
        <div class="field"><label for="cv-${b}">${t('unit_' + b)}</label><input class="input" id="cv-${b}" data-side="b" type="number" step="any" inputmode="decimal"></div>
      </div>`)}
    </form>
  </div>
</section>

<section class="section" id="incoterms" aria-labelledby="inco-h">
  <div class="wrap">
    <h2 id="inco-h">${t('incoterms_title')}</h2>
    <p class="muted">${t('incoterms_lead')}</p>
    <div class="table-wrap" tabindex="0" role="region" aria-label="${t('scroll_table')}">
      <table class="table table--sticky">
        <thead><tr>
          <th scope="col">Incoterm</th><th scope="col">${t('inco_modes')}</th><th scope="col">${t('inco_risk')}</th>
          <th scope="col">${t('inco_freight')}</th><th scope="col">${t('inco_insurance')}</th><th scope="col">${t('inco_export')}</th><th scope="col">${t('inco_import')}</th>
        </tr></thead>
        <tbody>
          ${INCOTERMS.map(([code, name, modes, risk, freight, ins, exp, imp]) => html`
          <tr>
            <th scope="row"><abbr title="${name}">${code}</abbr><br><small class="muted">${name}</small></th>
            <td>${modes === 'all' ? t('inco_all_modes') : t('inco_sea_only')}</td>
            <td>${t('inco_' + risk)}</td>
            <td>${party(freight)}</td>
            <td>${ins === 'none' ? t('inco_no_obligation') : ins === 'seller_a' ? t('inco_seller_a') : t('inco_seller_c')}</td>
            <td>${party(exp)}</td>
            <td>${party(imp)}</td>
          </tr>`)}
        </tbody>
      </table>
    </div>
  </div>
</section>

<section class="section section--ice" id="conteneurs" aria-labelledby="ct-h">
  <div class="wrap">
    <h2 id="ct-h">${t('containers_title')}</h2>
    <div class="table-wrap" tabindex="0" role="region" aria-label="${t('scroll_table')}">
      <table class="table">
        <thead><tr><th scope="col">${t('type')}</th><th scope="col">${t('inner_dims')}</th><th scope="col">${t('volume')}</th><th scope="col">${t('max_payload')}</th></tr></thead>
        <tbody>${CONTAINERS.map(([a, b, v, p]) => html`<tr><th scope="row">${a}</th><td>${b}</td><td>${v}</td><td>${p}</td></tr>`)}</tbody>
      </table>
    </div>
    <p class="muted">${t('containers_note')}</p>
  </div>
</section>

<section class="section" id="documents" aria-labelledby="doc-h">
  <div class="wrap">
    <h2 id="doc-h">${t('documents_title')}</h2>
    <div class="grid grid--2">
      ${docs.map((d) => html`<article class="card"><span class="card__icon">${icon('file')}</span><h3>${tr(d, 'title')}</h3><p>${tr(d, 'body')}</p></article>`)}
    </div>
  </div>
</section>

<section class="section section--ice" id="restrictions" aria-labelledby="rs-h">
  <div class="wrap">
    <h2 id="rs-h">${t('restrictions_title')}</h2>
    <p class="muted">${t('restrictions_lead')}</p>
    <ul class="restrictions">
      ${restrictions.map((r) => html`<li><span class="badge badge--${r.level === 'interdit' ? 'danger' : 'warn'}">${t('level_' + r.level)}</span><div><strong>${tr(r, 'title')}</strong><br><span class="muted">${tr(r, 'body')}</span></div></li>`)}
    </ul>
  </div>
</section>

<section class="section" id="glossaire" aria-labelledby="gl-h">
  <div class="wrap">
    <h2 id="gl-h">${t('glossary_title')}</h2>
    <dl class="glossary">${glossary.map((g) => html`<div><dt>${tr(g, 'title')}</dt><dd>${tr(g, 'body')}</dd></div>`)}</dl>
  </div>
</section>

${downloads.length ? html`
<section class="section section--ice" id="telechargements" aria-labelledby="dl-h">
  <div class="wrap">
    <h2 id="dl-h">${t('downloads_title')}</h2>
    <ul class="downloads">${downloads.map((d) => html`<li><a href="/media/${d.stored_name}" download>${icon('download')}${tr(d, 'title') || d.original_name}</a></li>`)}</ul>
  </div>
</section>` : ''}

${ctaBlock(c)}`;
  return layout(c, { title: t('nav_tools'), description: t('tools_lead'), scripts: ['assets/js/calculators.js'], breadcrumbs: [[t('nav_tools'), null]] }, body);
}
