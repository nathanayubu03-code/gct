/**
 * Modules Médiathèque, Lettre d'information, Paramètres, Utilisateurs, Journal, Sauvegarde,
 * et réglages de la grille tarifaire.
 */
import { html, raw } from '../lib/html.js';
import { all, one, run, value } from '../lib/db.js';
import { icon, normalizePhone } from '../lib/util.js';
import { clearSettingsCache } from '../lib/util.js';
import { checkUpload, storeUpload, filesEnabled } from '../lib/files.js';
import { adminLayout } from './layout.js';
import { csrfOk, logActivity, hashPassword, destroyAllSessions, randomHex } from './auth.js';
import { csrfInput, redirectTo, flashFrom, pageTitle, deleteButton, pager, filterBar, table, badge, pageNumber, csvResponse } from './ui.js';

const forbidden = () => new Response('Jeton de sécurité invalide. Rechargez la page.', { status: 403 });
async function postData(c) {
  if (c.request.method !== 'POST') return null;
  const data = await c.request.formData();
  return csrfOk(c, data) ? data : false;
}
const noR2 = html`<div class="notice notice--warn">${icon('alert')} Le stockage de fichiers (R2) n'est pas encore activé : l'envoi d'images et de documents est indisponible. Suivez l'étape 7 du guide d'installation.</div>`;

// =====================================================================
// Médiathèque
// =====================================================================
const mediaTabs = (active) => html`<nav class="tabs-nav"><a href="/admin/medias" ${active === 'medias' ? raw('aria-current="page"') : ''}>Images et documents</a><a href="/admin/medias/albums" ${active === 'albums' ? raw('aria-current="page"') : ''}>Albums de la galerie</a></nav>`;
export { mediaTabs };

export async function mediaModule(c, rest) {
  const albums = await all(c.db, 'SELECT id, title_fr FROM albums ORDER BY sort_order, id');
  const albumSelect = (sel) => html`<select class="select" name="album_id" id="m-album"><option value="">Aucun (image du site)</option>${albums.map((a) => html`<option value="${a.id}" ${Number(sel) === a.id ? raw('selected') : ''}>${a.title_fr}</option>`)}</select>`;

  if (!rest) {
    const q = c.url.searchParams;
    const where = []; const params = [];
    if (/^\d+$/.test(q.get('album') || '')) { where.push('album_id = ?'); params.push(Number(q.get('album'))); }
    if (['image', 'video', 'document'].includes(q.get('type'))) { where.push('type = ?'); params.push(q.get('type')); }
    const page = pageNumber(c);
    const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const [total, items] = await Promise.all([
      value(c.db, `SELECT COUNT(*) FROM media ${w}`, ...params),
      all(c.db, `SELECT * FROM media ${w} ORDER BY id DESC LIMIT 48 OFFSET ?`, ...params, (page - 1) * 48),
    ]);
    return adminLayout(c, { title: 'Médiathèque', module: 'medias', flash: flashFrom(c) }, html`
    ${pageTitle('Médiathèque')}
    ${mediaTabs('medias')}
    ${!filesEnabled(c.env) ? noR2 : html`
    <details class="panel upload-box" open>
      <summary><strong>${icon('download')} Ajouter un média</strong></summary>
      <div class="upload-grid">
        <form method="post" action="/admin/medias/image" enctype="multipart/form-data" class="stack-form">${csrfInput(c)}
          <h3>Photo</h3>
          <div class="field"><label for="m-file">Image (JPG, PNG ou WebP)</label><input class="input input--file" id="m-file" name="file" type="file" accept="image/jpeg,image/png,image/webp" required data-resize="1600">
            <span class="hint">Réduite à 1600 px de large et convertie en WebP dans votre navigateur avant l'envoi.</span></div>
          <div class="field"><label for="m-alt">Texte alternatif (obligatoire)</label><input class="input" id="m-alt" name="alt_fr" required maxlength="255" placeholder="Ex. Camion porte-conteneurs chargé au port de Mombasa"></div>
          <div class="field"><label for="m-alt-en">Texte alternatif EN</label><input class="input" id="m-alt-en" name="alt_en" maxlength="255"></div>
          <div class="field"><label for="m-title">Légende</label><input class="input" id="m-title" name="title_fr" maxlength="200"></div>
          <div class="field"><label for="m-album">Album de la galerie</label>${albumSelect(null)}</div>
          <button class="btn btn--primary" type="submit">Envoyer la photo</button>
        </form>
        <form method="post" action="/admin/medias/document" enctype="multipart/form-data" class="stack-form">${csrfInput(c)}
          <h3>Document à télécharger (page Outils)</h3>
          <div class="field"><label for="d-file">PDF (5 Mo max.)</label><input class="input input--file" id="d-file" name="file" type="file" accept="application/pdf" required></div>
          <div class="field"><label for="d-title">Titre affiché</label><input class="input" id="d-title" name="title_fr" required maxlength="200" placeholder="Ex. Plaquette commerciale 2026"></div>
          <div class="field"><label for="d-title-en">Titre EN</label><input class="input" id="d-title-en" name="title_en" maxlength="200"></div>
          <button class="btn btn--primary" type="submit">Envoyer le document</button>
        </form>
        <form method="post" action="/admin/medias/video" class="stack-form">${csrfInput(c)}
          <h3>Vidéo (lien YouTube)</h3>
          <p class="hint">Les vidéos restent hébergées sur YouTube : la galerie affiche un lien, sans charger de vidéo lourde.</p>
          <div class="field"><label for="v-url">Lien YouTube</label><input class="input" id="v-url" name="video_url" type="url" required pattern="https://(www\\.)?(youtube\\.com|youtu\\.be)/.+"></div>
          <div class="field"><label for="v-title">Titre</label><input class="input" id="v-title" name="title_fr" required maxlength="200"></div>
          <div class="field"><label for="v-album">Album</label>${albumSelect(null)}</div>
          <button class="btn btn--primary" type="submit">Ajouter la vidéo</button>
        </form>
      </div>
    </details>`}
    ${filterBar(c, { filters: [{ name: 'album', label: 'Album', options: albums.map((a) => [a.id, a.title_fr]) }, { name: 'type', label: 'Type', options: [['image', 'Images'], ['video', 'Vidéos'], ['document', 'Documents']] }] })}
    ${items.length ? html`<ul class="media-grid">${items.map((m) => html`
      <li><a href="/admin/medias/${m.id}">
        ${m.type === 'image' ? html`<img src="/media/${m.stored_name}" alt="${m.alt_fr}" loading="lazy">` : html`<span class="media-grid__doc">${icon(m.type === 'video' ? 'youtube' : 'file')}</span>`}
        <span>${m.title_fr || m.alt_fr || m.original_name || 'Sans titre'}</span></a></li>`)}</ul>` : html`<p class="empty">Aucun média pour le moment. Ajoutez les vraies photos de la flotte et des opérations.</p>`}
    ${pager(c, page, total, 48)}`);
  }

  // Envois
  if (['image', 'document', 'video'].includes(rest)) {
    const data = await postData(c);
    if (data === null) return null;
    if (data === false) return forbidden();
    const s = (k, n) => String(data.get(k) || '').trim().slice(0, n) || null;
    const album = albums.some((a) => a.id === Number(data.get('album_id'))) ? Number(data.get('album_id')) : null;
    let res;
    if (rest === 'video') {
      const url = s('video_url', 255);
      if (!url || !/^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(url) || !s('title_fr', 200)) return redirectTo(c, '/admin/medias?erreur=' + encodeURIComponent('Lien YouTube et titre obligatoires.'));
      res = await run(c.db, "INSERT INTO media (album_id, type, video_url, title_fr, alt_fr, uploaded_by) VALUES (?, 'video', ?, ?, ?, ?)", album, url, s('title_fr', 200), s('title_fr', 200), c._user.id);
    } else {
      if (!filesEnabled(c.env)) return redirectTo(c, '/admin/medias');
      const isImage = rest === 'image';
      const checked = await checkUpload(data.get('file'), isImage ? ['jpg', 'png', 'webp'] : ['pdf']);
      if (!checked.ok) return redirectTo(c, '/admin/medias?erreur=' + encodeURIComponent(checked.error === 'too_big' ? 'Fichier trop lourd (5 Mo maximum).' : isImage ? 'Format accepté : JPG, PNG ou WebP.' : 'Le document doit être un PDF.'));
      if (isImage && !s('alt_fr', 255)) return redirectTo(c, '/admin/medias?erreur=' + encodeURIComponent('Le texte alternatif est obligatoire.'));
      if (!isImage && !s('title_fr', 200)) return redirectTo(c, '/admin/medias?erreur=' + encodeURIComponent('Le titre est obligatoire.'));
      const key = await storeUpload(c.env, 'media', checked, { inline: isImage });
      const w = parseInt(data.get('width'), 10) || null;
      const h = parseInt(data.get('height'), 10) || null;
      res = await run(c.db,
        'INSERT INTO media (album_id, type, usage_tag, stored_name, original_name, mime, size_bytes, width, height, title_fr, title_en, alt_fr, alt_en, uploaded_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        isImage ? album : null, isImage ? 'image' : 'document', isImage ? null : 'download', key.replace(/^media\//, ''), String(checked.file.name || '').slice(0, 255),
        checked.type.mime, checked.file.size, w, h, s('title_fr', 200), s('title_en', 200), s('alt_fr', 255) || s('title_fr', 200) || '', s('alt_en', 255), c._user.id);
    }
    await logActivity(c, 'create', 'media', res.meta.last_row_id, `Média ajouté (${rest})`);
    return redirectTo(c, `/admin/medias/${res.meta.last_row_id}?ok=envoye`);
  }

  const m = /^(\d+)(?:\/(supprimer))?$/.exec(rest);
  if (!m) return null;
  const item = await one(c.db, 'SELECT * FROM media WHERE id = ?', Number(m[1]));
  if (!item) return null;
  if (c.request.method === 'POST') {
    const data = await postData(c);
    if (data === false) return forbidden();
    if (m[2] === 'supprimer') {
      // Un média utilisé ailleurs (article, logo…) ne doit pas disparaître sans prévenir
      const path = 'media/' + item.stored_name;
      const used = item.stored_name ? await value(c.db,
        `SELECT (SELECT COUNT(*) FROM posts WHERE cover_image = ? OR body_fr LIKE ? OR body_en LIKE ?) + (SELECT COUNT(*) FROM events WHERE image = ?)
          + (SELECT COUNT(*) FROM settings WHERE svalue = ?) + (SELECT COUNT(*) FROM partners WHERE logo = ?) + (SELECT COUNT(*) FROM services WHERE image = ?)`,
        path, `%${path}%`, `%${path}%`, path, path, path, path) : 0;
      if (used && !data.get('force')) return redirectTo(c, `/admin/medias/${item.id}?erreur=${encodeURIComponent('Ce média est utilisé sur le site (article, logo, service…). Remplacez-le d\'abord à cet endroit.')}`);
      if (item.stored_name && filesEnabled(c.env)) await c.env.FILES.delete(path);
      await run(c.db, 'DELETE FROM media WHERE id = ?', item.id);
      await logActivity(c, 'delete', 'media', item.id, `Média « ${item.title_fr || item.alt_fr || item.original_name} »`);
      return redirectTo(c, '/admin/medias?ok=supprime');
    }
    const s = (k, n) => String(data.get(k) || '').trim().slice(0, n) || null;
    if (item.type === 'image' && !s('alt_fr', 255)) return redirectTo(c, `/admin/medias/${item.id}?erreur=${encodeURIComponent('Le texte alternatif est obligatoire.')}`);
    const album = albums.some((a) => a.id === Number(data.get('album_id'))) ? Number(data.get('album_id')) : null;
    await run(c.db, 'UPDATE media SET title_fr = ?, title_en = ?, alt_fr = ?, alt_en = ?, album_id = ?, sort_order = ? WHERE id = ?',
      s('title_fr', 200), s('title_en', 200), s('alt_fr', 255) || '', s('alt_en', 255), item.type === 'document' ? null : album, parseInt(data.get('sort_order'), 10) || 0, item.id);
    await logActivity(c, 'update', 'media', item.id, `Média « ${s('title_fr', 200) || s('alt_fr', 255) || item.id} »`);
    return redirectTo(c, `/admin/medias/${item.id}?ok=enregistre`);
  }
  const publicUrl = item.type === 'video' ? item.video_url : `/media/${item.stored_name}`;
  return adminLayout(c, { title: 'Médiathèque', module: 'medias', flash: flashFrom(c) }, html`
  ${pageTitle(item.title_fr || item.alt_fr || 'Média', html`<a class="btn btn--ghost" href="/admin/medias">← Médiathèque</a>`)}
  <div class="detail-grid">
    <section class="panel">
      ${item.type === 'image' ? html`<img class="media-preview" src="${publicUrl}" alt="${item.alt_fr}">` : html`<p><a href="${publicUrl}" target="_blank" rel="noopener">${icon(item.type === 'video' ? 'youtube' : 'file')} Ouvrir</a></p>`}
      ${item.stored_name ? html`<div class="field"><label for="url">Adresse à utiliser dans un article</label><input class="input" id="url" value="${publicUrl}" readonly data-select-all></div>` : ''}
      <p class="hint">${item.width ? `${item.width} × ${item.height} px · ` : ''}${item.size_bytes ? `${Math.ceil(item.size_bytes / 1024)} Ko · ` : ''}ajouté le ${c.formatDate(item.created_at)}</p>
    </section>
    <section class="panel">
      <form method="post" class="stack-form">${csrfInput(c)}
        ${item.type === 'image' ? html`
        <div class="field"><label for="e-alt">Texte alternatif FR (obligatoire)</label><input class="input" id="e-alt" name="alt_fr" value="${item.alt_fr}" required maxlength="255"></div>
        <div class="field"><label for="e-alt-en">Texte alternatif EN</label><input class="input" id="e-alt-en" name="alt_en" value="${item.alt_en || ''}" maxlength="255"></div>` : ''}
        <div class="field"><label for="e-t">${item.type === 'image' ? 'Légende' : 'Titre'} FR</label><input class="input" id="e-t" name="title_fr" value="${item.title_fr || ''}" maxlength="200"></div>
        <div class="field"><label for="e-ten">${item.type === 'image' ? 'Légende' : 'Titre'} EN</label><input class="input" id="e-ten" name="title_en" value="${item.title_en || ''}" maxlength="200"></div>
        ${item.type !== 'document' ? html`<div class="field"><label for="m-album">Album</label>${albumSelect(item.album_id)}</div>` : ''}
        <div class="field"><label for="e-o">Ordre dans l'album</label><input class="input" id="e-o" name="sort_order" type="number" step="1" value="${item.sort_order}"></div>
        <button class="btn btn--primary" type="submit">Enregistrer</button>
      </form>
      <div class="danger-zone">${deleteButton(c, `/admin/medias/${item.id}/supprimer`, 'Supprimer le média')}</div>
    </section>
  </div>`);
}

// =====================================================================
// Lettre d'information
// =====================================================================
export async function newsletterModule(c, rest) {
  if (rest === 'export.csv') {
    const rows = await all(c.db, "SELECT email, lang, created_at FROM newsletter WHERE status = 'actif' ORDER BY id");
    await logActivity(c, 'export', 'newsletter', null, `Export CSV de ${rows.length} inscrit(s)`);
    return csvResponse(`inscrits-${new Date().toISOString().slice(0, 10)}.csv`, ['email', 'langue', 'inscrit_le'], rows.map((r) => [r.email, r.lang, r.created_at]));
  }
  const m = /^(\d+)\/(statut|supprimer)$/.exec(rest || '');
  if (m) {
    const data = await postData(c);
    if (!data) return data === false ? forbidden() : null;
    const row = await one(c.db, 'SELECT * FROM newsletter WHERE id = ?', Number(m[1]));
    if (!row) return null;
    if (m[2] === 'supprimer') await run(c.db, 'DELETE FROM newsletter WHERE id = ?', row.id);
    else await run(c.db, 'UPDATE newsletter SET status = ? WHERE id = ?', row.status === 'actif' ? 'desinscrit' : 'actif', row.id);
    await logActivity(c, m[2] === 'supprimer' ? 'delete' : 'update', 'newsletter', row.id, `${row.email} : ${m[2] === 'supprimer' ? 'supprimé' : row.status === 'actif' ? 'désinscrit' : 'réinscrit'}`);
    return redirectTo(c, `/admin/newsletter?ok=${m[2] === 'supprimer' ? 'supprime' : 'statut'}`);
  }
  if (rest) return null;
  const q = c.url.searchParams;
  const where = []; const params = [];
  if (q.get('q')) { where.push('email LIKE ?'); params.push(`%${q.get('q').slice(0, 100)}%`); }
  if (['actif', 'desinscrit'].includes(q.get('statut'))) { where.push('status = ?'); params.push(q.get('statut')); }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const page = pageNumber(c);
  const [total, active, rows] = await Promise.all([
    value(c.db, `SELECT COUNT(*) FROM newsletter ${w}`, ...params),
    value(c.db, "SELECT COUNT(*) FROM newsletter WHERE status = 'actif'"),
    all(c.db, `SELECT * FROM newsletter ${w} ORDER BY id DESC LIMIT 50 OFFSET ?`, ...params, (page - 1) * 50),
  ]);
  const act = (r, op, label, cls = 'btn--ghost') => html`<form method="post" action="/admin/newsletter/${r.id}/${op}" class="inline-form" ${op === 'supprimer' ? raw('data-confirm="Supprimer cette adresse ?"') : ''}>${csrfInput(c)}<button class="btn ${cls} btn--sm" type="submit">${label}</button></form>`;
  return adminLayout(c, { title: 'Lettre d\'information', module: 'newsletter', flash: flashFrom(c) }, html`
  ${pageTitle(`Lettre d'information : ${active} inscrit${active > 1 ? 's' : ''} actif${active > 1 ? 's' : ''}`, html`<a class="btn btn--ghost" href="/admin/newsletter/export.csv">${icon('download')}Exporter les inscrits (CSV)</a>`)}
  <p class="intro">Exportez la liste pour l'importer dans votre outil d'envoi (Brevo, Mailchimp…). Chaque inscrit peut se désinscrire seul ; respectez toujours sa demande.</p>
  ${filterBar(c, { search: true, filters: [{ name: 'statut', label: 'Statut', options: [['actif', 'Actif'], ['desinscrit', 'Désinscrit']] }] })}
  ${table(['E-mail', 'Langue', 'Inscrit le', 'Statut', 'Actions'], rows.map((r) => [
    r.email, r.lang.toUpperCase(), c.formatDate(r.created_at), badge(r.status === 'actif' ? 'Actif' : 'Désinscrit', r.status === 'actif' ? 'accepte' : 'archive'),
    html`<div class="btn-row">${act(r, 'statut', r.status === 'actif' ? 'Désinscrire' : 'Réinscrire')}${act(r, 'supprimer', 'Supprimer', 'btn--danger')}</div>`,
  ]), 'Aucun inscrit.')}
  ${pager(c, page, total, 50)}`);
}

// =====================================================================
// Paramètres
// =====================================================================
const GROUPS = [['identite', 'Identité'], ['contact', 'Coordonnées'], ['legal', 'Mentions légales'], ['banque', 'Comptes bancaires'], ['reseaux', 'Réseaux sociaux'], ['carte', 'Carte de la page Contact'], ['email', 'E-mails'], ['accueil', 'Page d\'accueil'], ['general', 'Général']];
const BOOL_KEYS = ['maintenance_mode', 'show_unconfirmed_figures', 'hours_confirmed', 'resend_enabled'];
const IMAGE_KEYS = ['logo_path', 'og_image', 'hero_image'];
const HIDDEN_KEYS = ['favicon_path', 'last_backup_at', 'hero_video', 'tariff_estimate_enabled', 'usd_cdf_rate', 'vol_coef_air', 'vol_coef_road', 'vol_coef_sea'];
const PHONE_KEYS = ['phone_1', 'phone_2', 'phone_3', 'whatsapp'];

export async function settingsModule(c, rest) {
  if (rest) return null;
  const rows = (await all(c.db, 'SELECT * FROM settings ORDER BY group_name, rowid')).filter((r) => !HIDDEN_KEYS.includes(r.skey) && !r.is_secret);
  let errors = {};
  if (c.request.method === 'POST') {
    const data = await postData(c);
    if (!data) return forbidden();
    const updates = [];
    for (const r of rows) {
      if (IMAGE_KEYS.includes(r.skey)) {
        const file = data.get(`${r.skey}__file`);
        if (file && typeof file !== 'string' && file.size && filesEnabled(c.env)) {
          const checked = await checkUpload(file, ['png', 'webp', 'jpg']);
          if (!checked.ok) { errors[r.skey] = 'Image PNG, WebP ou JPG, 5 Mo maximum.'; continue; }
          updates.push([r.skey, await storeUpload(c.env, 'media', checked, { inline: true })]);
        } else if (data.get(`${r.skey}__reset`)) {
          updates.push([r.skey, { logo_path: 'assets/img/logo-officiel.webp', og_image: 'assets/img/og-default.jpg', hero_image: '' }[r.skey]]);
        }
        continue;
      }
      let v = BOOL_KEYS.includes(r.skey) ? (data.get(r.skey) ? '1' : '0') : String(data.get(r.skey) ?? '').trim().slice(0, 500);
      if (PHONE_KEYS.includes(r.skey) && v) {
        const n = normalizePhone(v);
        if (!n) { errors[r.skey] = 'Numéro invalide.'; continue; }
        v = n;
      }
      if (r.skey.startsWith('social_') && v && !/^https:\/\/[^\s<>"]+$/.test(v)) { errors[r.skey] = 'Le lien doit commencer par https://'; continue; }
      if (['email', 'email_2', 'mail_from', 'mail_to'].includes(r.skey) && v && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v)) { errors[r.skey] = 'Adresse e-mail invalide.'; continue; }
      if (['map_lat', 'map_lng', 'map_zoom'].includes(r.skey) && v && !Number.isFinite(Number(v))) { errors[r.skey] = 'Nombre attendu.'; continue; }
      if (r.skey === 'languages_active') v = v.split(',').map((x) => x.trim()).filter((x) => ['fr', 'en', 'sw'].includes(x)).join(',') || 'fr';
      if (['site_name', 'email', 'phone_1'].includes(r.skey) && !v) { errors[r.skey] = 'Champ obligatoire.'; continue; }
      if (v !== (r.svalue ?? '')) updates.push([r.skey, v]);
    }
    if (!Object.keys(errors).length) {
      if (updates.length) {
        await c.db.batch(updates.map(([k, v]) => c.db.prepare('UPDATE settings SET svalue = ? WHERE skey = ?').bind(v, k)));
        await logActivity(c, 'update', 'settings', null, `Paramètres modifiés : ${updates.map(([k]) => k).join(', ')}`.slice(0, 500));
      }
      clearSettingsCache();
      return redirectTo(c, '/admin/parametres?ok=enregistre');
    }
  }
  const val = (r) => r.svalue ?? '';
  const field = (r) => {
    const err = errors[r.skey] ? html`<span class="field__error">${errors[r.skey]}</span>` : '';
    if (BOOL_KEYS.includes(r.skey)) return html`<div class="field field--check"><label class="check"><input type="checkbox" name="${r.skey}" value="1" ${val(r) === '1' ? raw('checked') : ''}> ${r.label}</label>${r.skey === 'maintenance_mode' ? html`<span class="hint">Les visiteurs voient une page « Site en maintenance ». Les membres connectés à l'admin voient le site normalement.</span>` : ''}</div>`;
    if (IMAGE_KEYS.includes(r.skey)) {
      return html`<div class="field field--wide"><span class="label">${r.label}</span>
        ${val(r) ? html`<div class="image-preview image-preview--contain"><img src="/${val(r)}" alt=""></div>` : html`<p class="hint">Aucune image.</p>`}
        ${filesEnabled(c.env) ? html`<input class="input input--file" name="${r.skey}__file" type="file" aria-label="${r.label} : choisir un fichier" accept="image/png,image/webp,image/jpeg" ${r.skey === 'logo_path' ? raw('data-resize="800" data-keep-format') : raw('data-resize="1600"')}>` : html`<p class="hint">Activez R2 pour envoyer une image.</p>`}
        ${r.skey === 'logo_path' ? html`<span class="hint">Le logo officiel de l'entreprise est déjà installé et animé sur l'accueil. Pour le remplacer, envoyez un PNG ou WebP à fond transparent ; « Revenir à l'image par défaut » réinstalle le logo officiel animé.</span>` : ''}
        <label class="check"><input type="checkbox" name="${r.skey}__reset" value="1"> Revenir à l'image par défaut</label>${err}</div>`;
    }
    const long = ['address', 'hours_fr', 'hours_en', 'hours_sw', 'host_info'].includes(r.skey);
    return html`<div class="field${long ? ' field--wide' : ''}"><label for="s-${r.skey}">${r.label || r.skey}</label><input class="input" id="s-${r.skey}" name="${r.skey}" value="${val(r)}" ${errors[r.skey] ? raw('aria-invalid="true"') : ''}>${err}</div>`;
  };
  return adminLayout(c, { title: 'Paramètres', module: 'parametres', flash: Object.keys(errors).length ? { type: 'error', text: 'Certains champs sont à corriger.' } : flashFrom(c) }, html`
  ${pageTitle('Paramètres du site')}
  <p class="intro">Ces informations s'affichent partout sur le site (en-tête, pied de page, mentions légales, contact). Toute modification est inscrite au journal.</p>
  <form method="post" enctype="multipart/form-data" class="edit-form" data-unsaved>${csrfInput(c)}
    ${GROUPS.map(([g, label]) => {
      const items = rows.filter((r) => r.group_name === g);
      return items.length ? html`<fieldset class="form-block"><legend>${label}</legend><div class="form-grid">${items.map(field)}</div>
        ${g === 'banque' ? html`<p class="hint">${icon('alert')} Tout changement de compte bancaire doit être annoncé aux clients par téléphone : la page Mentions légales rappelle que l'entreprise ne change jamais de compte par simple e-mail.</p>` : ''}
        ${g === 'email' ? html`<p class="hint">L'envoi passe par Resend (clé RESEND_API_KEY et expéditeur MAIL_FROM à régler dans Cloudflare). « Destinataire des notifications » reçoit les nouvelles demandes.</p>` : ''}</fieldset>` : '';
    })}
    <div class="form-actions sticky-actions"><button class="btn btn--primary" type="submit">${icon('check')}Enregistrer les paramètres</button></div>
  </form>`);
}

// =====================================================================
// Réglages de la grille tarifaire (estimation affichée dans la demande de proforma)
// =====================================================================
export function tariffSettingsPanel(c) {
  const s = c.settings;
  return html`<details class="panel" ${c.url.searchParams.get('reglages') ? raw('open') : ''}>
    <summary><strong>${icon('customs')} Réglages de l'estimation</strong> : ${s.tariff_estimate_enabled === '1' ? badge('Estimation affichée sur le site', 'accepte') : badge('Estimation masquée', 'archive')}</summary>
    <form method="post" action="/admin/tarifs/reglages" class="form-grid mt">${csrfInput(c)}
      <div class="field field--check field--wide"><label class="check"><input type="checkbox" name="tariff_estimate_enabled" value="1" ${s.tariff_estimate_enabled === '1' ? raw('checked') : ''}> Afficher l'estimation indicative dans le formulaire de proforma détaillée</label>
        <span class="hint">Seuls les trajets présents dans la grille donnent une estimation, toujours accompagnée de « Estimation non contractuelle ». N'activez qu'après avoir confirmé les tarifs.</span></div>
      <div class="field"><label for="t-rate">Taux de change : 1 USD = … CDF</label><input class="input" id="t-rate" name="usd_cdf_rate" type="number" step="any" min="1" value="${s.usd_cdf_rate}"></div>
      <div class="field"><label for="t-air">Diviseur volumétrique aérien (cm³ par kg)</label><input class="input" id="t-air" name="vol_coef_air" type="number" step="1" min="1000" value="${s.vol_coef_air}"></div>
      <div class="field"><label for="t-road">Équivalence routière (kg par m³)</label><input class="input" id="t-road" name="vol_coef_road" type="number" step="1" min="50" value="${s.vol_coef_road}"></div>
      <div class="field"><label for="t-sea">Équivalence maritime (kg par m³)</label><input class="input" id="t-sea" name="vol_coef_sea" type="number" step="1" min="100" value="${s.vol_coef_sea}"></div>
      <div class="form-actions field--wide"><button class="btn btn--primary" type="submit">Enregistrer les réglages</button></div>
    </form></details>`;
}

export async function saveTariffSettings(c) {
  const data = await postData(c);
  if (!data) return forbidden();
  const num = (k, min) => { const n = Number(String(data.get(k) || '').replace(',', '.')); return Number.isFinite(n) && n >= min ? String(n) : null; };
  const vals = { tariff_estimate_enabled: data.get('tariff_estimate_enabled') ? '1' : '0', usd_cdf_rate: num('usd_cdf_rate', 1), vol_coef_air: num('vol_coef_air', 1000), vol_coef_road: num('vol_coef_road', 50), vol_coef_sea: num('vol_coef_sea', 100) };
  if (Object.values(vals).some((v) => v === null)) return redirectTo(c, '/admin/tarifs?reglages=1&erreur=' + encodeURIComponent('Valeurs invalides.'));
  await c.db.batch(Object.entries(vals).map(([k, v]) => c.db.prepare('UPDATE settings SET svalue = ? WHERE skey = ?').bind(v, k)));
  clearSettingsCache();
  await logActivity(c, 'update', 'settings', null, `Réglages tarifaires : estimation ${vals.tariff_estimate_enabled === '1' ? 'affichée' : 'masquée'}, coefficients ${vals.vol_coef_air}/${vals.vol_coef_road}/${vals.vol_coef_sea}`);
  return redirectTo(c, '/admin/tarifs?reglages=1&ok=enregistre');
}

// =====================================================================
// Utilisateurs
// =====================================================================
/** Mot de passe provisoire lisible (sans 0/O ni 1/l). */
function tempPassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = crypto.getRandomValues(new Uint8Array(14));
  const s = [...b].map((x) => chars[x % chars.length]).join('');
  return `${s.slice(0, 4)}-${s.slice(4, 9)}-${s.slice(9)}`;
}

export async function usersModule(c, rest) {
  const roles = await all(c.db, 'SELECT * FROM roles ORDER BY id');
  const superCount = () => value(c.db, "SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id WHERE r.slug = 'super_admin' AND u.is_active = 1");
  const showPassword = (user, pw, isNew) => adminLayout(c, { title: 'Utilisateurs', module: 'utilisateurs' }, html`
    ${pageTitle(isNew ? 'Compte créé' : 'Mot de passe réinitialisé')}
    <section class="panel narrow">
      <p>Mot de passe provisoire de <strong>${user.full_name}</strong> (identifiant <code>${user.username}</code>) :</p>
      <p class="temp-password" data-select-all>${pw}</p>
      <div class="notice notice--warn">Notez-le maintenant : il ne sera plus jamais affiché. Transmettez-le de vive voix ou par un message séparé de l'identifiant. La personne devra choisir son propre mot de passe à sa première connexion.</div>
      <a class="btn btn--primary" href="/admin/utilisateurs/${user.id}">Continuer</a>
    </section>`);

  const form = (u, errors = {}) => html`
    <form method="post" action="${u?.id ? `/admin/utilisateurs/${u.id}` : '/admin/utilisateurs/nouveau'}" class="stack-form">${csrfInput(c)}
      <div class="form-grid">
        <div class="field"><label for="u-fn">Nom complet</label><input class="input" id="u-fn" name="full_name" value="${u?.full_name || ''}" required maxlength="150">${errors.full_name ? html`<span class="field__error">${errors.full_name}</span>` : ''}</div>
        <div class="field"><label for="u-un">Identifiant</label><input class="input" id="u-un" name="username" value="${u?.username || ''}" required pattern="[A-Za-z0-9._\\-]{3,40}" ${u?.id ? raw('readonly') : ''}>${errors.username ? html`<span class="field__error">${errors.username}</span>` : ''}</div>
        <div class="field"><label for="u-em">E-mail</label><input class="input" id="u-em" name="email" type="email" value="${u?.email || ''}" required maxlength="190">${errors.email ? html`<span class="field__error">${errors.email}</span>` : ''}</div>
        <div class="field"><label for="u-ph">Téléphone</label><input class="input" id="u-ph" name="phone" value="${u?.phone || ''}" maxlength="30"></div>
        <div class="field"><label for="u-ro">Rôle</label><select class="select" id="u-ro" name="role_id">${roles.map((r) => html`<option value="${r.id}" ${u?.role_id === r.id ? raw('selected') : ''}>${r.name} : ${r.description}</option>`)}</select>${errors.role_id ? html`<span class="field__error">${errors.role_id}</span>` : ''}</div>
        ${u?.id ? html`<div class="field field--check"><label class="check"><input type="checkbox" name="is_active" value="1" ${u.is_active ? raw('checked') : ''}> Compte actif</label>${errors.is_active ? html`<span class="field__error">${errors.is_active}</span>` : html`<span class="hint">Un compte désactivé ne peut plus se connecter ; ses sessions sont fermées.</span>`}</div>` : ''}
      </div>
      <div class="form-actions"><button class="btn btn--primary" type="submit">${u?.id ? 'Enregistrer' : 'Créer le compte'}</button><a class="btn btn--ghost" href="/admin/utilisateurs">Annuler</a></div>
    </form>`;

  async function readUser(data, existing) {
    const v = {
      full_name: String(data.get('full_name') || '').trim().slice(0, 150),
      username: existing ? existing.username : String(data.get('username') || '').trim().toLowerCase(),
      email: String(data.get('email') || '').trim().toLowerCase().slice(0, 190),
      phone: String(data.get('phone') || '').trim().slice(0, 30) || null,
      role_id: Number(data.get('role_id')),
      is_active: existing ? (data.get('is_active') ? 1 : 0) : 1,
    };
    const e = {};
    if (!v.full_name) e.full_name = 'Champ obligatoire.';
    if (!/^[a-z0-9._-]{3,40}$/.test(v.username)) e.username = '3 à 40 caractères : lettres, chiffres, point, tiret.';
    else if (await value(c.db, 'SELECT id FROM users WHERE lower(username) = ? AND id <> ?', v.username, existing?.id || 0)) e.username = 'Identifiant déjà utilisé.';
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v.email)) e.email = 'Adresse e-mail invalide.';
    else if (await value(c.db, 'SELECT id FROM users WHERE lower(email) = ? AND id <> ?', v.email, existing?.id || 0)) e.email = 'Adresse déjà utilisée par un autre compte.';
    if (!roles.some((r) => r.id === v.role_id)) e.role_id = 'Rôle invalide.';
    // Garde-fous : on ne se retire pas ses propres droits, et il reste toujours un super administrateur actif
    if (existing) {
      const wasSuper = roles.find((r) => r.id === existing.role_id)?.slug === 'super_admin';
      const staysSuper = roles.find((r) => r.id === v.role_id)?.slug === 'super_admin' && v.is_active;
      if (existing.id === c._user.id && (!v.is_active || !staysSuper)) e.is_active = 'Vous ne pouvez pas désactiver votre propre compte ni retirer vos droits.';
      else if (wasSuper && existing.is_active && !staysSuper && (await superCount()) <= 1) e.role_id = 'Il doit rester au moins un super administrateur actif.';
    }
    return { v, e };
  }

  if (!rest) {
    const users = await all(c.db, 'SELECT u.*, r.name AS role_name FROM users u JOIN roles r ON r.id = u.role_id ORDER BY u.is_active DESC, u.full_name');
    return adminLayout(c, { title: 'Utilisateurs', module: 'utilisateurs', flash: flashFrom(c) }, html`
    ${pageTitle('Utilisateurs', html`<a class="btn btn--primary" href="/admin/utilisateurs/nouveau">${icon('users')}Ajouter un utilisateur</a>`)}
    ${table(['Nom', 'Identifiant', 'Rôle', 'Dernière connexion', 'État'], users.map((u) => [
      html`<a href="/admin/utilisateurs/${u.id}">${u.full_name}</a>`, html`<code>${u.username}</code>`, u.role_name,
      u.last_login_at ? c.formatDate(u.last_login_at, true) : 'Jamais',
      u.is_active ? (u.must_change_password ? badge('Mot de passe à changer', 'en_etude') : badge('Actif', 'accepte')) : badge('Désactivé', 'archive'),
    ]))}`);
  }
  if (rest === 'nouveau') {
    if (c.request.method === 'POST') {
      const data = await postData(c);
      if (!data) return forbidden();
      const { v, e } = await readUser(data, null);
      if (Object.keys(e).length) return adminLayout(c, { title: 'Utilisateurs', module: 'utilisateurs', flash: { type: 'error', text: 'Certains champs sont à corriger.' } }, html`${pageTitle('Ajouter un utilisateur')}<section class="panel">${form(v, e)}</section>`);
      const pw = tempPassword();
      const res = await run(c.db, 'INSERT INTO users (role_id, username, email, full_name, phone, password_hash, must_change_password) VALUES (?, ?, ?, ?, ?, ?, 1)',
        v.role_id, v.username, v.email, v.full_name, v.phone, await hashPassword(pw));
      await logActivity(c, 'create', 'users', res.meta.last_row_id, `Compte ${v.username} (${roles.find((r) => r.id === v.role_id).name})`);
      return showPassword({ ...v, id: res.meta.last_row_id }, pw, true);
    }
    return adminLayout(c, { title: 'Utilisateurs', module: 'utilisateurs' }, html`${pageTitle('Ajouter un utilisateur')}<section class="panel"><p class="intro">Un mot de passe provisoire est créé et affiché une seule fois. La personne le changera à sa première connexion.</p>${form(null)}</section>`);
  }
  const m = /^(\d+)(?:\/(mot-de-passe))?$/.exec(rest);
  if (!m) return null;
  const u = await one(c.db, 'SELECT * FROM users WHERE id = ?', Number(m[1]));
  if (!u) return null;
  if (c.request.method === 'POST') {
    const data = await postData(c);
    if (!data) return forbidden();
    if (m[2] === 'mot-de-passe') {
      const pw = tempPassword();
      await run(c.db, 'UPDATE users SET password_hash = ?, must_change_password = 1, reset_token_hash = NULL WHERE id = ?', await hashPassword(pw), u.id);
      if (u.id !== c._user.id) await destroyAllSessions(c.db, u.id);
      await logActivity(c, 'update', 'users', u.id, `Mot de passe provisoire créé pour ${u.username}`);
      return showPassword(u, pw, false);
    }
    const { v, e } = await readUser(data, u);
    if (Object.keys(e).length) return adminLayout(c, { title: 'Utilisateurs', module: 'utilisateurs', flash: { type: 'error', text: 'Certains champs sont à corriger.' } }, html`${pageTitle(u.full_name)}<section class="panel">${form({ ...u, ...v }, e)}</section>`);
    await run(c.db, 'UPDATE users SET full_name = ?, email = ?, phone = ?, role_id = ?, is_active = ? WHERE id = ?', v.full_name, v.email, v.phone, v.role_id, v.is_active, u.id);
    // Changement de rôle ou désactivation : les sessions ouvertes sont fermées
    if (!v.is_active || v.role_id !== u.role_id) await destroyAllSessions(c.db, u.id);
    await logActivity(c, 'update', 'users', u.id, `Compte ${u.username}${v.role_id !== u.role_id ? ' : rôle modifié' : ''}${!v.is_active && u.is_active ? ' : désactivé' : ''}`);
    return redirectTo(c, `/admin/utilisateurs/${u.id}?ok=enregistre`);
  }
  return adminLayout(c, { title: 'Utilisateurs', module: 'utilisateurs', flash: flashFrom(c) }, html`
  ${pageTitle(u.full_name, html`<a class="btn btn--ghost" href="/admin/utilisateurs">← Utilisateurs</a>`)}
  <section class="panel">${form(u)}</section>
  <section class="panel mt">
    <h2>Mot de passe</h2>
    <p class="hint">Dernière connexion : ${u.last_login_at ? `${c.formatDate(u.last_login_at, true)} (${u.last_login_ip})` : 'jamais'}. Un mot de passe oublié ? Créez un mot de passe provisoire : les sessions ouvertes de la personne seront fermées.</p>
    <form method="post" action="/admin/utilisateurs/${u.id}/mot-de-passe" data-confirm="Créer un mot de passe provisoire pour ${u.full_name} ?">${csrfInput(c)}<button class="btn btn--ghost" type="submit">${icon('lock')}Créer un mot de passe provisoire</button></form>
  </section>`);
}

// =====================================================================
// Journal d'activité
// =====================================================================
const ACTIONS = [['login', 'Connexion'], ['logout', 'Déconnexion'], ['create', 'Création'], ['update', 'Modification'], ['delete', 'Suppression'], ['export', 'Export / téléchargement'], ['reset_request', 'Mot de passe oublié']];

export async function journalModule(c, rest) {
  if (rest) return null;
  const users = await all(c.db, 'SELECT id, full_name FROM users ORDER BY full_name');
  const q = c.url.searchParams;
  const where = []; const params = [];
  if (/^\d+$/.test(q.get('utilisateur') || '')) { where.push('l.user_id = ?'); params.push(Number(q.get('utilisateur'))); }
  if (ACTIONS.some(([k]) => k === q.get('action'))) { where.push('l.action = ?'); params.push(q.get('action')); }
  if (q.get('q')) { where.push('(l.details LIKE ? OR l.entity LIKE ? OR l.ip LIKE ?)'); const s = `%${q.get('q').slice(0, 100)}%`; params.push(s, s, s); }
  if (/^\d{4}-\d{2}-\d{2}$/.test(q.get('du') || '')) { where.push('l.created_at >= ?'); params.push(q.get('du')); }
  if (/^\d{4}-\d{2}-\d{2}$/.test(q.get('au') || '')) { where.push("l.created_at < date(?, '+1 day')"); params.push(q.get('au')); }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const page = pageNumber(c);
  const [total, rows] = await Promise.all([
    value(c.db, `SELECT COUNT(*) FROM activity_log l ${w}`, ...params),
    all(c.db, `SELECT l.*, u.full_name FROM activity_log l LEFT JOIN users u ON u.id = l.user_id ${w} ORDER BY l.id DESC LIMIT 50 OFFSET ?`, ...params, (page - 1) * 50),
  ]);
  return adminLayout(c, { title: 'Journal d\'activité', module: 'journal' }, html`
  ${pageTitle('Journal d\'activité')}
  <p class="intro">Toutes les connexions et modifications, avec l'utilisateur, la date et l'adresse IP. Le journal ne peut pas être modifié depuis l'admin.</p>
  ${filterBar(c, { search: true, filters: [
    { name: 'utilisateur', label: 'Utilisateur', options: users.map((u) => [u.id, u.full_name]) },
    { name: 'action', label: 'Action', options: ACTIONS },
    { name: 'du', label: 'Du', type: 'date' }, { name: 'au', label: 'Au', type: 'date' },
  ] })}
  ${table(['Date', 'Utilisateur', 'Action', 'Détail', 'Adresse IP'], rows.map((l) => [
    c.formatDate(l.created_at, true), l.full_name || 'Système', badge(Object.fromEntries(ACTIONS)[l.action] || l.action, l.action === 'delete' ? 'refuse' : l.action === 'create' ? 'accepte' : ''),
    l.details || `${l.entity || ''} ${l.entity_id || ''}`, html`<code>${l.ip || ''}</code>`,
  ]), 'Aucune action ne correspond.')}
  ${pager(c, page, total, 50)}`);
}

// =====================================================================
// Sauvegarde : export SQL de la base
// =====================================================================
const SKIP_TABLES = ['sessions', 'rate_limits', 'sqlite_sequence', 'd1_migrations', '_cf_KV', '_cf_METADATA'];

function sqlValue(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  return `'${String(v).replace(/'/g, "''")}'`;
}

export async function backupModule(c, rest) {
  if (rest === 'exporter' && c.request.method === 'POST') {
    const data = await postData(c);
    if (!data) return forbidden();
    const tables = (await all(c.db, "SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name"))
      .filter((t) => !SKIP_TABLES.includes(t.name));
    const stamp = new Date(Date.now() + 7200000).toISOString().slice(0, 19).replace('T', ' ');
    const out = [`-- Sauvegarde GLOBAL CARGO TRANSPORT du ${stamp} (heure de Goma)`, '-- Contient des données personnelles et les empreintes des mots de passe : à conserver en lieu sûr.', 'PRAGMA foreign_keys = OFF;', ''];
    let rowsCount = 0;
    for (const t of tables) {
      out.push(`DROP TABLE IF EXISTS ${t.name};`, `${t.sql};`);
      const rows = await all(c.db, `SELECT * FROM ${t.name}`);
      rowsCount += rows.length;
      for (const r of rows) out.push(`INSERT INTO ${t.name} (${Object.keys(r).join(', ')}) VALUES (${Object.values(r).map(sqlValue).join(', ')});`);
      out.push('');
    }
    const extras = await all(c.db, "SELECT sql FROM sqlite_master WHERE type IN ('index','trigger') AND sql IS NOT NULL AND tbl_name NOT IN ('sessions','rate_limits') AND name NOT LIKE 'sqlite_%'");
    out.push(...extras.map((x) => `${x.sql};`), '', 'PRAGMA foreign_keys = ON;');
    await run(c.db, "UPDATE settings SET svalue = datetime('now','+2 hours') WHERE skey = 'last_backup_at'");
    clearSettingsCache();
    await logActivity(c, 'export', 'backup', null, `Sauvegarde SQL : ${tables.length} tables, ${rowsCount} lignes`);
    return new Response(out.join('\n'), {
      headers: { 'Content-Type': 'application/sql; charset=utf-8', 'Content-Disposition': `attachment; filename="gct-sauvegarde-${stamp.slice(0, 10)}.sql"`, 'Cache-Control': 'no-store' },
    });
  }
  if (rest) return null;
  const last = c.setting('last_backup_at');
  const old = !last || Date.now() - new Date(last.replace(' ', 'T') + '+02:00').getTime() > 7 * 86400000;
  return adminLayout(c, { title: 'Sauvegarde', module: 'sauvegarde' }, html`
  ${pageTitle('Sauvegarde')}
  <section class="panel narrow">
    <p>Dernière sauvegarde exportée : <strong>${last ? c.formatDate(last, true) : 'jamais'}</strong></p>
    ${old ? html`<div class="notice notice--warn">${icon('alert')} Plus de 7 jours sans sauvegarde exportée. Exportez-en une maintenant.</div>` : ''}
    <form method="post" action="/admin/sauvegarde/exporter">${csrfInput(c)}<button class="btn btn--primary" type="submit">${icon('download')}Exporter la base (fichier SQL)</button></form>
    <h2 class="mt">Bon à savoir</h2>
    <ul>
      <li>Le fichier contient toutes les données (demandes, expéditions, contenus, comptes avec mots de passe hachés). Rangez-le sur un support protégé, jamais dans un e-mail ou un groupe WhatsApp.</li>
      <li>Les fichiers envoyés (photos, pièces jointes, CV) sont dans R2 et ne sont pas dans ce fichier.</li>
      <li>Cloudflare garde en plus 30 jours d'historique de la base (« Time Travel ») : en cas d'erreur, on peut revenir à l'état de n'importe quelle minute du dernier mois depuis le tableau de bord Cloudflare.</li>
      <li>Pour restaurer : Cloudflare > D1 > gct-db > Console, ou <code>npx wrangler d1 execute gct-db --remote --file=sauvegarde.sql</code>.</li>
    </ul>
  </section>`);
}
