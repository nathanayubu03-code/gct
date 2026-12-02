/**
 * Composants réutilisés par les pages internes.
 */
import { html, raw, cleanHtml } from '../lib/html.js';
import { icon, waLink } from '../lib/util.js';

/** Bandeau de titre des pages internes. */
export const pageHead = (title, lead = '') => html`
<header class="page-head">
  <div class="wrap">
    <h1>${title}</h1>
    ${lead ? html`<p>${lead}</p>` : ''}
  </div>
</header>`;

/** HTML saisi dans l'admin, toujours nettoyé avant affichage. */
export const prose = (htmlText) => raw(cleanHtml(htmlText));

/** Liste à puces depuis un champ « une ligne = un élément ». */
export const checkList = (items) => items.length ? html`<ul class="check-list">${items.map((i) => html`<li>${icon('check')}<span>${i}</span></li>`)}</ul>` : '';

/** Accordéon accessible, utilisable sans JavaScript (<details>). */
export const accordion = (items) => html`
<div class="accordion">
  ${items.map(([q, a]) => html`
  <details class="accordion__item">
    <summary>${q}${icon('chevron-down')}</summary>
    <div class="accordion__body">${a}</div>
  </details>`)}
</div>`;

/** Pagination simple : ‹ 1 2 3 › */
export function pagination(c, current, total, baseParams = {}) {
  if (total <= 1) return '';
  const link = (p) => '?' + new URLSearchParams({ ...baseParams, page: p }).toString();
  const pages = [];
  for (let p = 1; p <= total; p++) pages.push(p);
  return html`
<nav class="pagination" aria-label="${c.t('pagination')}">
  ${current > 1 ? html`<a href="${link(current - 1)}" rel="prev">‹ ${c.t('previous')}</a>` : ''}
  ${pages.map((p) => p === current ? html`<span aria-current="page">${p}</span>` : html`<a href="${link(p)}">${p}</a>`)}
  ${current < total ? html`<a href="${link(current + 1)}" rel="next">${c.t('next')} ›</a>` : ''}
</nav>`;
}

/** Boutons de partage (WhatsApp, Facebook, LinkedIn, copie du lien). */
export function shareButtons(c, url, title) {
  const u = encodeURIComponent(url);
  return html`
<div class="share">
  <span class="share__label">${icon('share')}${c.t('share')}</span>
  <a class="share__btn" href="https://wa.me/?text=${encodeURIComponent(title + ' ' + url)}" rel="noopener" target="_blank" aria-label="WhatsApp">${icon('whatsapp')}</a>
  <a class="share__btn" href="https://www.facebook.com/sharer/sharer.php?u=${u}" rel="noopener" target="_blank" aria-label="Facebook">${icon('facebook')}</a>
  <a class="share__btn" href="https://www.linkedin.com/sharing/share-offsite/?url=${u}" rel="noopener" target="_blank" aria-label="LinkedIn">${icon('linkedin')}</a>
  <button class="share__btn" type="button" data-copy="${url}" data-copied="${c.t('copied')}" aria-label="${c.t('copy_link')}">${icon('copy')}</button>
</div>`;
}

/** Bloc d'appel à l'action en fin de page. */
export function ctaBlock(c, devisParams = null) {
  const q = devisParams ? '?' + new URLSearchParams(devisParams).toString() : '';
  return html`
<section class="section">
  <div class="wrap">
    <div class="cta-final reveal" data-reveal>
      <h2>${c.t('final_cta_title')}</h2>
      <p>${c.t('final_cta_text')}</p>
      <div class="cta-final__actions">
        <a class="btn btn--light" href="/proforma${q}">${c.t('nav_quote')}</a>
        <a class="btn btn--wa" href="${waLink(c, c.t('whatsapp_default_msg'))}" rel="noopener" target="_blank">${icon('whatsapp')}WhatsApp</a>
      </div>
    </div>
  </div>
</section>`;
}

/** Emplacement photo neutre tant que l'entreprise n'a pas fourni de vraie photo. */
export const photoSlot = (c, src, alt = '', cls = '') => src
  ? html`<img class="${cls}" src="/${src}" alt="${alt}" loading="lazy">`
  : html`<div class="placeholder ${cls}">${c.t('photo_to_provide')}</div>`;
