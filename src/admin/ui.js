/**
 * Éléments d'interface communs aux modules de l'admin.
 */
import { html, raw } from '../lib/html.js';
import { icon } from '../lib/util.js';

export const csrfInput = (c) => html`<input type="hidden" name="_csrf" value="${c._user.csrf_token}">`;

export const redirectTo = (c, path) => new Response(null, { status: 303, headers: { Location: c.url.origin + path } });

/** Messages après une action (?ok=...). */
const FLASH = {
  enregistre: 'Modifications enregistrées.', cree: 'Élément créé.', supprime: 'Élément supprimé.', duplique: 'Copie créée : vérifiez les dates.',
  envoye: 'Fichier envoyé.', ajoute: 'Ajouté.', statut: 'Statut mis à jour.', note: 'Note ajoutée.', converti: 'Expédition créée à partir de la demande de proforma.',
  mdp: 'Mot de passe provisoire créé. Transmettez-le à la personne par un moyen sûr.', sauvegarde: 'Sauvegarde exportée.',
  restaure: 'Version précédente rétablie. La version remplacée reste dans l\'historique.', recupere: 'Élément récupéré de la corbeille.',
};
export function flashFrom(c) {
  const ok = c.url.searchParams.get('ok');
  const err = c.url.searchParams.get('erreur');
  if (ok && FLASH[ok]) return { text: FLASH[ok] };
  if (err) return { type: 'error', text: err.slice(0, 200) };
  return null;
}

/** En-tête de page : titre + boutons. */
export const pageTitle = (title, actions = '') => html`
<div class="page-title">
  <h1>${title}</h1>
  ${actions ? html`<div class="page-title__actions">${actions}</div>` : ''}
</div>`;

/** Bouton de suppression avec confirmation (POST + jeton CSRF). */
export const deleteButton = (c, action, label = 'Supprimer', confirmText = 'Supprimer définitivement cet élément ?') => html`
<form method="post" action="${action}" class="inline-form" data-confirm="${confirmText}">
  ${csrfInput(c)}
  <button class="btn btn--danger btn--sm" type="submit">${icon('close')}${label}</button>
</form>`;

/** Pagination des listes. */
export function pager(c, page, total, perPage) {
  const pages = Math.ceil(total / perPage);
  if (pages <= 1) return '';
  const link = (p) => {
    const u = new URL(c.url);
    u.searchParams.set('page', p);
    u.searchParams.delete('ok');
    return u.pathname + u.search;
  };
  return html`<nav class="pager" aria-label="Pagination">
    ${page > 1 ? html`<a href="${link(page - 1)}">‹ Précédent</a>` : ''}
    <span>Page ${page} / ${pages} · ${total} élément${total > 1 ? 's' : ''}</span>
    ${page < pages ? html`<a href="${link(page + 1)}">Suivant ›</a>` : ''}
  </nav>`;
}

/** Barre de recherche et de filtres (formulaire GET). */
export function filterBar(c, { search = false, filters = [] }) {
  const q = c.url.searchParams;
  return html`
<form class="filter-bar" method="get">
  ${search ? html`<div class="field"><label for="f-q">Rechercher</label><input class="input" id="f-q" name="q" value="${q.get('q') || ''}" type="search"></div>` : ''}
  ${filters.map((f) => html`
  <div class="field">
    <label for="f-${f.name}">${f.label}</label>
    ${f.type === 'date'
      ? html`<input class="input" id="f-${f.name}" name="${f.name}" type="date" value="${q.get(f.name) || ''}">`
      : html`<select class="select" id="f-${f.name}" name="${f.name}">
      <option value="">Tous</option>
      ${f.options.map(([v, l]) => html`<option value="${v}" ${q.get(f.name) === String(v) ? raw('selected') : ''}>${l}</option>`)}
    </select>`}
  </div>`)}
  <button class="btn btn--ghost" type="submit">${icon('search')}Filtrer</button>
  ${[...q.keys()].some((k) => k !== 'page' && k !== 'ok') ? html`<a class="btn btn--ghost" href="${c.url.pathname}">Effacer</a>` : ''}
</form>`;
}

/** Tableau responsive (cartes sur mobile). */
export const table = (headers, rows, empty = 'Aucun élément.') => rows.length ? html`
<div class="table-wrap">
  <table class="table">
    <thead><tr>${headers.map((h) => html`<th scope="col">${h}</th>`)}</tr></thead>
    <tbody>${rows.map((cells) => html`<tr>${cells.map((cell, i) => html`<td data-label="${headers[i]}">${cell}</td>`)}</tr>`)}</tbody>
  </table>
</div>` : html`<p class="empty">${empty}</p>`;

export const badge = (text, tone = '') => html`<span class="tag ${tone ? 'tag--' + tone : ''}">${text}</span>`;

/** Valeur non confirmée par l'entreprise. */
export const demoTag = (confirmed) => (confirmed ? '' : html`<span class="tag tag--demo" title="Valeur à confirmer par l'entreprise">Démo</span>`);

/** Lit un nombre entier positif dans l'adresse. */
export const pageNumber = (c) => Math.max(1, parseInt(c.url.searchParams.get('page') || '1', 10) || 1);

/** Échappe une valeur pour un fichier CSV (Excel, LibreOffice). Neutralise les formules. */
export function csvCell(v) {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function csvResponse(filename, headers, rows) {
  const lines = [headers.map(csvCell).join(';'), ...rows.map((r) => r.map(csvCell).join(';'))];
  // BOM UTF-8 : Excel affiche correctement les accents
  return new Response('﻿' + lines.join('\r\n'), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${filename}"` },
  });
}
