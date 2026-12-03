/**
 * Moteur commun des modules simples : liste, création, modification, suppression.
 *
 * Un module se décrit par un objet « ressource » :
 *   table, base (adresse), label, singular, list { columns, order, search, filters, perPage },
 *   fields [ { name, label, type, required, langs, options, hint, max, group, ... } ],
 *   validate(values, c, row), afterSave(c, id, values, isNew), sections(c, row), actions { nom: fn }
 *
 * Toutes les écritures passent par des requêtes préparées. Les noms de colonnes
 * viennent uniquement des descriptions ci-dessous, jamais de la requête du visiteur.
 */
import { html, raw, cleanHtml } from '../lib/html.js';
import { all, one, run, value } from '../lib/db.js';
import { icon, slugify } from '../lib/util.js';
import { checkUpload, storeUpload, filesEnabled } from '../lib/files.js';
import { adminLayout } from './layout.js';
import { csrfOk, logActivity } from './auth.js';
import { snapshot, historySection, restoreVersion } from './revisions.js';
import { csrfInput, redirectTo, flashFrom, pageTitle, deleteButton, pager, filterBar, table, pageNumber } from './ui.js';

export const LANG_LABEL = { fr: 'FR', en: 'EN', sw: 'SW' };

/** Liste des colonnes réelles d'un champ (titre → title_fr, title_en). */
const columnsOf = (f) => (f.langs ? f.langs.map((l) => `${f.name}_${l}`) : [f.name]);

async function resolveFields(res, c, row) {
  return typeof res.fields === 'function' ? res.fields(c, row) : res.fields;
}

// ---------------------------------------------------------------------
// Rendu d'un champ
// ---------------------------------------------------------------------
function fieldHtml(c, f, row, errors, lang = null) {
  const col = lang ? `${f.name}_${lang}` : f.name;
  const id = `f-${col}`;
  const v = row?.[col] ?? (f.default ?? '');
  const required = f.required && (!lang || lang === 'fr');
  const label = html`${f.label}${lang ? html` <span class="lang-tag">${LANG_LABEL[lang]}</span>` : ''}${required ? html`<span class="req">*</span>` : ''}${lang && lang !== 'fr' ? html` <small class="muted">facultatif, sinon le français s'affiche</small>` : ''}`;
  const err = errors?.[col] ? html`<span class="field__error">${errors[col]}</span>` : '';
  const hint = f.hint && (!lang || lang === 'fr') ? html`<span class="hint">${f.hint}</span>` : '';
  const req = required ? raw('required') : '';
  const inv = errors?.[col] ? raw('aria-invalid="true"') : '';
  const max = f.max ? raw(`maxlength="${f.max}"`) : '';
  const wide = ['textarea', 'richtext', 'lines', 'image'].includes(f.type) || f.wide ? ' field--wide' : '';

  switch (f.type) {
    case 'textarea':
    case 'lines':
      return html`<div class="field${wide}"><label for="${id}">${label}</label><textarea class="textarea" id="${id}" name="${col}" rows="${f.rows || 4}" ${req} ${inv} ${max}>${v}</textarea>${f.type === 'lines' && !f.hint ? html`<span class="hint">Un élément par ligne.</span>` : hint}${err}</div>`;
    case 'richtext':
      return html`<div class="field${wide}"><label for="${id}">${label}</label>
        <textarea class="textarea" id="${id}" name="${col}" rows="12" data-richtext ${req} ${inv}>${v}</textarea>${hint}${err}</div>`;
    case 'select':
      return html`<div class="field"><label for="${id}">${label}</label><select class="select" id="${id}" name="${col}" ${req} ${inv}>
        ${f.allowEmpty !== false ? html`<option value="">${f.emptyLabel || '—'}</option>` : ''}
        ${f.options.map(([ov, ol]) => html`<option value="${ov}" ${String(v) === String(ov) ? raw('selected') : ''}>${ol}</option>`)}
      </select>${hint}${err}</div>`;
    case 'checkbox':
      return html`<div class="field field--check"><label class="check"><input type="checkbox" name="${col}" value="1" ${Number(v) === 1 ? raw('checked') : ''}> ${f.label}</label>${hint}${err}</div>`;
    case 'datetime':
      return html`<div class="field"><label for="${id}">${label}</label><input class="input" id="${id}" name="${col}" type="datetime-local" value="${v ? String(v).slice(0, 16).replace(' ', 'T') : ''}" ${req} ${inv}>${hint}${err}</div>`;
    case 'image':
      return html`<div class="field${wide}"><span class="label">${label}</span>
        ${v ? html`<div class="image-preview"><img src="/${v}" alt="" loading="lazy"><label class="check"><input type="checkbox" name="${col}__remove" value="1"> Retirer l'image</label></div>` : ''}
        ${filesEnabled(c.env)
          ? html`<input class="input input--file" name="${col}__file" type="file" aria-label="${f.label} : choisir un fichier" accept="image/jpeg,image/png,image/webp" data-resize="${f.maxWidth || 1600}" ${f.crop ? raw(`data-crop="${f.crop}"`) : ''}>
            <span class="hint">${f.crop ? `Recadrée au format ${f.crop}, ` : ''}réduite à ${f.maxWidth || 1600} px de large et convertie en WebP avant l'envoi.</span>`
          : html`<p class="hint">Stockage R2 non activé : envoi d'images indisponible (voir le guide d'installation).</p>`}
        ${err}</div>`;
    case 'slug':
      return html`<div class="field"><label for="${id}">${label}</label><input class="input" id="${id}" name="${col}" value="${v}" pattern="[a-z0-9\\-]+" data-slug-from="${f.from}" ${inv} maxlength="180"><span class="hint">Adresse de la page. Remplie automatiquement depuis le titre, modifiable. Lettres minuscules, chiffres et tirets.</span>${err}</div>`;
    default: {
      const type = { number: 'number', date: 'date', email: 'email', url: 'url', color: 'color' }[f.type] || 'text';
      return html`<div class="field${wide}"><label for="${id}">${label}</label><input class="input" id="${id}" name="${col}" type="${type}" value="${v}" ${f.step ? raw(`step="${f.step}"`) : type === 'number' ? raw('step="any"') : ''} ${req} ${inv} ${max}>${hint}${err}</div>`;
    }
  }
}

export function renderFields(c, fields, row, errors) {
  // Regroupement par blocs (group) pour des formulaires lisibles
  const groups = [];
  for (const f of fields) {
    let g = groups.find((x) => x.name === (f.group || ''));
    if (!g) groups.push((g = { name: f.group || '', items: [] }));
    g.items.push(f);
  }
  return groups.map((g) => html`
  <fieldset class="form-block">
    ${g.name ? html`<legend>${g.name}</legend>` : ''}
    <div class="form-grid">
      ${g.items.map((f) => (f.langs ? f.langs.map((l) => fieldHtml(c, f, row, errors, l)) : fieldHtml(c, f, row, errors)))}
    </div>
  </fieldset>`);
}

// ---------------------------------------------------------------------
// Lecture et contrôle des valeurs envoyées
// ---------------------------------------------------------------------
export async function readFields(c, fields, data, row) {
  const values = {};
  const errors = {};
  for (const f of fields) {
    if (f.readonly) continue;
    for (const col of columnsOf(f)) {
      const lang = f.langs ? col.slice(f.name.length + 1) : null;
      const required = f.required && (!lang || lang === 'fr');
      if (f.type === 'checkbox') { values[col] = data.get(col) ? 1 : 0; continue; }
      if (f.type === 'image') {
        const file = data.get(`${col}__file`);
        if (file && typeof file !== 'string' && file.size) {
          if (!filesEnabled(c.env)) { errors[col] = 'Stockage de fichiers non activé.'; continue; }
          const checked = await checkUpload(file, ['jpg', 'png', 'webp']);
          if (!checked.ok) { errors[col] = checked.error === 'too_big' ? 'Image trop lourde (5 Mo maximum).' : 'Format accepté : JPG, PNG ou WebP.'; continue; }
          values[col] = await storeUpload(c.env, 'media', checked, { inline: true });
        } else if (data.get(`${col}__remove`)) {
          values[col] = null;
        } else if (required && !row?.[col]) {
          errors[col] = 'Image obligatoire.';
        }
        continue;
      }
      let v = String(data.get(col) ?? '').trim();
      if (f.max) v = v.slice(0, f.max);
      if (f.type === 'richtext') v = cleanHtml(v);
      if (f.type === 'slug') v = slugify(v || String(data.get(f.from) || '')).slice(0, 180);
      if (!v) {
        if (required) errors[col] = 'Champ obligatoire.';
        values[col] = f.type === 'slug' ? v : null;
        continue;
      }
      if (f.type === 'number') {
        const n = Number(v.replace(',', '.'));
        if (!Number.isFinite(n)) { errors[col] = 'Nombre invalide.'; continue; }
        if (f.min !== undefined && n < f.min) { errors[col] = `Minimum : ${f.min}.`; continue; }
        values[col] = n;
      } else if (f.type === 'date') {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) { errors[col] = 'Date invalide.'; continue; }
        values[col] = v;
      } else if (f.type === 'datetime') {
        if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) { errors[col] = 'Date et heure invalides.'; continue; }
        values[col] = v.slice(0, 16).replace('T', ' ') + ':00';
      } else if (f.type === 'email') {
        if (!/^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(v)) { errors[col] = 'Adresse e-mail invalide.'; continue; }
        values[col] = v.toLowerCase();
      } else if (f.type === 'url') {
        if (!/^https?:\/\/[^\s<>"]+$/i.test(v)) { errors[col] = 'Adresse web invalide (elle doit commencer par https://).'; continue; }
        values[col] = v;
      } else if (f.type === 'select') {
        if (!f.options.some(([ov]) => String(ov) === v)) { errors[col] = 'Choix invalide.'; continue; }
        values[col] = v;
      } else {
        values[col] = v;
      }
    }
  }
  return { values, errors };
}

// ---------------------------------------------------------------------
// Pages du module
// ---------------------------------------------------------------------

async function listPage(c, res) {
  const L = res.list;
  const q = c.url.searchParams;
  const where = [];
  const params = [];
  const search = (q.get('q') || '').trim().slice(0, 100);
  if (search && L.search) {
    where.push('(' + L.search.map((col) => `${col} LIKE ?`).join(' OR ') + ')');
    L.search.forEach(() => params.push(`%${search}%`));
  }
  for (const f of L.filters || []) {
    const v = q.get(f.name);
    if (v && (f.type === 'date' || f.options.some(([ov]) => String(ov) === v))) {
      where.push(f.where);
      params.push(v);
    }
  }
  if (res.scope) where.push(res.scope);
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const perPage = L.perPage || 25;
  const page = pageNumber(c);
  const [total, rows] = await Promise.all([
    value(c.db, `SELECT COUNT(*) FROM ${res.table} ${w}`, ...params),
    all(c.db, `SELECT * FROM ${res.table} ${w} ORDER BY ${L.order || 'id DESC'} LIMIT ? OFFSET ?`, ...params, perPage, (page - 1) * perPage),
  ]);
  const editLink = (r, inner) => html`<a href="${res.base}/${r.id}">${inner}</a>`;
  return adminLayout(c, { title: res.label, module: res.module, flash: flashFrom(c) }, html`
  ${pageTitle(res.label, html`${res.listActions ? res.listActions(c) : ''}${res.noCreate ? '' : html`<a class="btn btn--primary" href="${res.base}/nouveau">${icon('arrow-right')}Ajouter ${res.singular}</a>`}`)}
  ${res.intro ? html`<p class="intro">${res.intro}</p>` : ''}
  ${res.tabs ? res.tabs(c) : ''}
  ${L.search || L.filters?.length ? filterBar(c, { search: Boolean(L.search), filters: L.filters || [] }) : ''}
  ${table(L.columns.map(([h]) => h), rows.map((r) => L.columns.map(([, fn], i) => (i === 0 ? editLink(r, fn(r, c)) : fn(r, c)))), res.empty || 'Aucun élément pour le moment.')}
  ${pager(c, page, total, perPage)}`);
}

async function editPage(c, res, row, errors = {}, posted = null) {
  const fields = await resolveFields(res, c, row);
  const isNew = !row?.id;
  const shown = posted ? { ...row, ...posted } : row || {};
  const title = isNew ? `Ajouter ${res.singular}` : (res.title ? res.title(row) : `Modifier ${res.singular}`);
  const page = await adminLayout(c, { title: res.label, module: res.module, flash: Object.keys(errors).length ? { type: 'error', text: 'Certains champs sont à corriger.' } : flashFrom(c) }, html`
  ${pageTitle(title, html`<a class="btn btn--ghost" href="${res.base}">← Retour à la liste</a>${!isNew && res.publicUrl ? html`<a class="btn btn--ghost" href="${res.publicUrl(row)}" target="_blank" rel="noopener">${icon('eye')}Voir sur le site</a>` : ''}`)}
  ${res.help ? html`<p class="intro">${res.help}</p>` : ''}
  <form method="post" action="${isNew ? res.base + '/nouveau' : res.base + '/' + row.id}" enctype="multipart/form-data" class="edit-form" data-unsaved>
    ${csrfInput(c)}
    ${renderFields(c, fields, shown, errors)}
    <div class="form-actions">
      <button class="btn btn--primary" type="submit">${icon('check')}${isNew ? 'Créer' : 'Enregistrer'}</button>
      <a class="btn btn--ghost" href="${res.base}">Annuler</a>
    </div>
  </form>
  ${!isNew && res.rowActions ? html`<div class="row-actions">${res.rowActions(c, row)}</div>` : ''}
  ${!isNew && res.sections ? await res.sections(c, row) : ''}
  ${!isNew ? await historySection(c, res.table, row.id, `${res.base}/${row.id}/restaurer`) : ''}
  ${!isNew && res.deletable !== false ? html`<div class="danger-zone"><h2>Zone de suppression</h2>${deleteButton(c, `${res.base}/${row.id}/supprimer`, `Supprimer ${res.singular}`)}</div>` : ''}
  `);
  if (Object.keys(errors).length) page.status = 422;
  return page;
}

async function save(c, res, row) {
  const data = await c.request.formData();
  if (!csrfOk(c, data)) return new Response('Jeton de sécurité invalide. Rechargez la page.', { status: 403 });
  const fields = await resolveFields(res, c, row);
  const { values, errors } = await readFields(c, fields, data, row);
  // Adresse (slug) unique dans la table
  for (const f of fields.filter((x) => x.type === 'slug')) {
    if (!values[f.name] && !errors[f.name]) errors[f.name] = 'Adresse obligatoire.';
    else if (values[f.name]) {
      const clash = await value(c.db, `SELECT id FROM ${res.table} WHERE ${f.name} = ? AND id <> ?`, values[f.name], row?.id || 0);
      if (clash) errors[f.name] = 'Cette adresse est déjà utilisée. Modifiez-la.';
    }
  }
  if (res.validate) Object.assign(errors, await res.validate(values, c, row, data) || {});
  if (Object.keys(errors).length) return editPage(c, res, row, errors, values);
  if (res.transform) await res.transform(values, c, row, data);

  const cols = Object.keys(values);
  let id = row?.id;
  if (id) {
    await snapshot(c, res.table, row, 'update', { ...meta(res, row), next: values });
    if (cols.length) await run(c.db, `UPDATE ${res.table} SET ${cols.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...cols.map((k) => values[k]), id);
  } else {
    const r = await run(c.db, `INSERT INTO ${res.table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`, ...cols.map((k) => values[k]));
    id = r.meta.last_row_id;
  }
  const label = res.title ? res.title({ ...row, ...values }) : `#${id}`;
  await logActivity(c, row?.id ? 'update' : 'create', res.table, id, `${res.label} : ${label}`);
  if (res.afterSave) await res.afterSave(c, id, values, !row?.id);
  return redirectTo(c, `${res.base}/${id}?ok=${row?.id ? 'enregistre' : 'cree'}`);
}

/** Informations gardées avec chaque copie (historique et corbeille). */
const meta = (res, row) => ({
  module: res.module, label: res.label, viewUrl: `${res.base}/${row.id}`,
  title: res.title ? res.title(row) : `#${row.id}`,
});

async function remove(c, res, row) {
  const data = await c.request.formData();
  if (!csrfOk(c, data)) return new Response('Jeton de sécurité invalide.', { status: 403 });
  if (res.beforeDelete) {
    const problem = await res.beforeDelete(c, row);
    if (problem) return redirectTo(c, `${res.base}/${row.id}?erreur=${encodeURIComponent(problem)}`);
  }
  await snapshot(c, res.table, row, 'delete', meta(res, row));
  await run(c.db, `DELETE FROM ${res.table} WHERE id = ?`, row.id);
  await logActivity(c, 'delete', res.table, row.id, `${res.label} : ${res.title ? res.title(row) : '#' + row.id}`);
  return redirectTo(c, `${res.base}?ok=supprime`);
}

/**
 * Routage d'une ressource. rest = partie de l'adresse après la base (« », « nouveau », « 12 », « 12/supprimer »).
 */
export async function handleResource(c, res, rest) {
  const post = c.request.method === 'POST';
  if (!rest) return listPage(c, res);
  if (rest === 'nouveau') return post ? save(c, res, null) : editPage(c, res, res.defaults ? await res.defaults(c) : null);
  const m = /^(\d+)(?:\/([a-z-]+))?$/.exec(rest);
  if (!m) return null;
  const row = await one(c.db, `SELECT * FROM ${res.table} WHERE id = ?${res.scope ? ' AND ' + res.scope : ''}`, Number(m[1]));
  if (!row) return null;
  if (!m[2]) return post ? save(c, res, row) : editPage(c, res, row);
  if (!post) return null;
  if (m[2] === 'supprimer' && res.deletable !== false) return remove(c, res, row);
  if (m[2] === 'restaurer') {
    const data = await c.request.formData();
    if (!csrfOk(c, data)) return new Response('Jeton de sécurité invalide.', { status: 403 });
    const r = await restoreVersion(c, res.table, row, data, meta(res, row));
    return redirectTo(c, `${res.base}/${row.id}` + (r.ok ? '?ok=restaure' : '?erreur=' + encodeURIComponent(r.error)));
  }
  const action = res.actions?.[m[2]];
  if (action) {
    const data = await c.request.formData();
    if (!csrfOk(c, data)) return new Response('Jeton de sécurité invalide.', { status: 403 });
    return action(c, row, data);
  }
  return null;
}
