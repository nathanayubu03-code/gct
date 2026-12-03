/**
 * Modules Devis, Messages, Candidatures et Expéditions.
 */
import { html, raw } from '../lib/html.js';
import { all, one, run, value, nextReference } from '../lib/db.js';
import { icon, phoneDisplay, normalizePhone } from '../lib/util.js';
import { checkUpload, storeUpload, filesEnabled } from '../lib/files.js';
import { adminLayout } from './layout.js';
import { csrfOk, logActivity } from './auth.js';
import { handleResource } from './crud.js';
import { snapshot } from './revisions.js';
import { MODE_OPTIONS } from './resources.js';
import { csrfInput, redirectTo, flashFrom, pageTitle, deleteButton, pager, filterBar, table, badge, pageNumber, csvResponse } from './ui.js';

const modeName = (m) => (MODE_OPTIONS.find(([k]) => k === m) || [m, m])[1];
/** « Kinshasa (RDC) → Kisangani », sans parenthèses vides ni départ manquant. */
const place = (city, country) => (city ? `${city}${country ? ` (${country})` : ''}` : 'À préciser');
const route = (q) => (!q.origin_city && !q.dest_city ? 'Écrit par le client (voir sa demande)' : `${place(q.origin_city, q.origin_country)} → ${place(q.dest_city, q.dest_country)}`);
const modesText = (q) => (q.modes ? q.modes.split(',').filter(Boolean).map(modeName).join(', ') : 'À préciser');
const forbidden = () => new Response('Jeton de sécurité invalide. Rechargez la page.', { status: 403 });
const wa = (phone, text) => `https://wa.me/${String(phone || '').replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
const dl = (label, valueHtml) => (valueHtml === null || valueHtml === undefined || valueHtml === '' ? '' : html`<div><dt>${label}</dt><dd>${valueHtml}</dd></div>`);

/** Télécharge un fichier privé depuis R2 (après vérification des droits par l'appelant). */
async function sendPrivateFile(c, key, filename, mime) {
  if (!filesEnabled(c.env)) return new Response('Stockage de fichiers non activé.', { status: 404 });
  const obj = await c.env.FILES.get(key);
  if (!obj) return new Response('Fichier introuvable.', { status: 404 });
  return new Response(obj.body, {
    headers: {
      'Content-Type': mime || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${String(filename || 'fichier').replace(/[^\w.\- ]/g, '_')}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}

// =====================================================================
// Demandes de devis
// =====================================================================
export const QUOTE_STATUS = [['nouveau', 'Nouveau'], ['en_etude', 'En étude'], ['devis_envoye', 'Proforma envoyée'], ['accepte', 'Accepté'], ['refuse', 'Refusé'], ['archive', 'Archivé']];
const statusName = (s) => Object.fromEntries(QUOTE_STATUS)[s] || s;

/** Filtres de la liste des devis. Toutes les colonnes sont préfixées par l'alias « q. ». */
function quoteFilters(c) {
  const q = c.url.searchParams;
  const where = [];
  const params = [];
  const search = (q.get('q') || '').trim().slice(0, 100);
  if (search) {
    where.push('(q.reference LIKE ? OR q.contact_name LIKE ? OR q.phone LIKE ? OR q.organization LIKE ? OR q.email LIKE ?)');
    for (let i = 0; i < 5; i++) params.push(`%${search}%`);
  }
  if (QUOTE_STATUS.some(([k]) => k === q.get('statut'))) { where.push('q.status = ?'); params.push(q.get('statut')); }
  if (MODE_OPTIONS.some(([k]) => k === q.get('mode'))) { where.push("(',' || q.modes || ',') LIKE ?"); params.push(`%,${q.get('mode')},%`); }
  if (/^\d{4}-\d{2}-\d{2}$/.test(q.get('du') || '')) { where.push('q.created_at >= ?'); params.push(q.get('du')); }
  if (/^\d{4}-\d{2}-\d{2}$/.test(q.get('au') || '')) { where.push("q.created_at < date(?, '+1 day')"); params.push(q.get('au')); }
  return { w: where.length ? 'WHERE ' + where.join(' AND ') : '', params };
}

export async function quotesModule(c, rest) {
  if (!rest) return quotesList(c);
  if (rest === 'export.csv') return quotesCsv(c);
  let m = /^fichier\/(\d+)$/.exec(rest);
  if (m) {
    const f = await one(c.db, 'SELECT * FROM quote_files WHERE id = ?', Number(m[1]));
    if (!f) return null;
    await logActivity(c, 'export', 'quote_files', f.id, `Téléchargement de la pièce jointe ${f.original_name}`);
    return sendPrivateFile(c, f.stored_name, f.original_name, f.mime);
  }
  m = /^((?:DEV|PRO)-\d{4}-\d{4,})(?:\/([a-z-]+))?$/.exec(rest);
  if (!m) return null;
  const quote = await one(c.db, 'SELECT * FROM quotes WHERE reference = ?', m[1]);
  if (!quote) return null;
  if (!m[2]) return quoteDetail(c, quote);
  if (c.request.method !== 'POST') return null;
  const data = await c.request.formData();
  if (!csrfOk(c, data)) return forbidden();
  return quoteAction(c, quote, m[2], data);
}

async function quotesList(c) {
  const { w, params } = quoteFilters(c);
  const page = pageNumber(c);
  const per = 25;
  const [total, rows] = await Promise.all([
    value(c.db, `SELECT COUNT(*) FROM quotes q ${w}`, ...params),
    all(c.db, `SELECT q.*, u.full_name AS assignee FROM quotes q LEFT JOIN users u ON u.id = q.assigned_to ${w} ORDER BY q.id DESC LIMIT ? OFFSET ?`, ...params, per, (page - 1) * per),
  ]);
  const exportUrl = '/admin/devis/export.csv' + c.url.search;
  return adminLayout(c, { title: 'Demandes de proforma', module: 'devis', flash: flashFrom(c) }, html`
  ${pageTitle('Demandes de proforma', html`<a class="btn btn--ghost" href="${exportUrl}">${icon('download')}Exporter en CSV</a>`)}
  ${filterBar(c, { search: true, filters: [
    { name: 'statut', label: 'Statut', options: QUOTE_STATUS },
    { name: 'mode', label: 'Mode', options: MODE_OPTIONS.slice(0, 5) },
    { name: 'du', label: 'Reçues depuis le', type: 'date' }, { name: 'au', label: 'Jusqu\'au', type: 'date' },
  ] })}
  ${table(['Référence', 'Client', 'Trajet', 'Mode', 'Reçue le', 'Statut', 'Suivi par'], rows.map((r) => [
    html`<a href="/admin/devis/${r.reference}"><strong>${r.reference}</strong></a>`,
    html`${r.contact_name}${r.organization ? html`<br><small class="muted">${r.organization}</small>` : ''}`,
    html`${route(r)}${r.request_type === 'rapide' ? html` ${badge('Rapide', 'programme')}` : ''}`,
    modesText(r),
    c.formatDate(r.created_at, true),
    badge(statusName(r.status), r.status),
    r.assignee || '—',
  ]), 'Aucune demande ne correspond.')}
  ${pager(c, page, total, per)}`);
}

async function quotesCsv(c) {
  const { w, params } = quoteFilters(c);
  const rows = await all(c.db, `SELECT q.* FROM quotes q ${w} ORDER BY q.id DESC LIMIT 5000`, ...params);
  await logActivity(c, 'export', 'quotes', null, `Export CSV de ${rows.length} demande(s) de proforma`);
  const cols = ['reference', 'request_type', 'created_at', 'status', 'modes', 'origin_city', 'origin_country', 'dest_city', 'dest_country', 'pickup_date', 'goods_nature', 'quantity_text', 'category', 'packages_count', 'container_type', 'weight_kg', 'volume_m3', 'chargeable_kg', 'declared_value', 'declared_currency', 'incoterm', 'extra_services', 'contact_name', 'organization', 'phone', 'email', 'reply_pref', 'estimate_usd', 'message'];
  return csvResponse(`proformas-${new Date().toISOString().slice(0, 10)}.csv`, cols, rows.map((r) => cols.map((k) => r[k])));
}

async function quoteDetail(c, q) {
  const [files, history, staff] = await Promise.all([
    all(c.db, 'SELECT * FROM quote_files WHERE quote_id = ?', q.id),
    all(c.db, 'SELECT h.*, u.full_name FROM quote_history h LEFT JOIN users u ON u.id = h.user_id WHERE quote_id = ? ORDER BY h.id DESC', q.id),
    all(c.db, "SELECT u.id, u.full_name FROM users u JOIN roles r ON r.id = u.role_id WHERE u.is_active = 1 AND r.slug IN ('commercial','super_admin') ORDER BY u.full_name"),
  ]);
  const firstName = q.contact_name.split(' ')[0];
  const replyText = `Bonjour ${firstName},\n\nMerci pour votre demande de proforma ${q.reference} (${route(q)}).\n\n`;
  const sign = `\n\nCordialement,\n${c._user.full_name}\nGLOBAL CARGO TRANSPORT\n${phoneDisplay(c.setting('phone_1'))}`;
  const mailto = q.email ? `mailto:${q.email}?subject=${encodeURIComponent('Votre demande de proforma ' + q.reference)}&body=${encodeURIComponent(replyText + sign)}` : '';
  const extras = { dedouanement: 'Dédouanement', assurance: 'Assurance', entreposage: 'Entreposage', emballage: 'Emballage', livraison: 'Livraison à domicile' };
  const cats = { generale: 'Marchandise générale', perissable: 'Périssable', fragile: 'Fragile', dangereuse: 'Dangereuse', vehicule: 'Véhicule', demenagement: 'Déménagement', conteneur: 'Conteneur complet' };
  const reply = { whatsapp: 'WhatsApp', appel: 'Appel', email: 'E-mail' };

  return adminLayout(c, { title: q.reference, module: 'devis', flash: flashFrom(c) }, html`
  ${pageTitle(html`Proforma ${q.reference} ${badge(statusName(q.status), q.status)}${q.request_type === 'rapide' ? html` ${badge('Demande rapide', 'programme')}` : ''}`, html`<a class="btn btn--ghost" href="/admin/devis">← Liste</a>`)}
  <div class="detail-grid">
    <div>
      <section class="panel">
        <h2>Client</h2>
        <dl class="facts">
          ${dl('Nom', q.contact_name)}${dl('Organisation', q.organization)}
          ${dl('Téléphone', html`<a href="tel:${q.phone}">${phoneDisplay(q.phone)}</a>`)}
          ${dl('E-mail', q.email ? html`<a href="mailto:${q.email}">${q.email}</a>` : '')}
          ${dl('Réponse souhaitée', html`<strong>${reply[q.reply_pref]}</strong>`)}
          ${dl('Reçue le', c.formatDate(q.created_at, true))}${dl('Langue', q.lang.toUpperCase())}
        </dl>
        <div class="btn-row">
          <a class="btn btn--wa" href="${wa(q.phone, replyText + sign)}" target="_blank" rel="noopener">${icon('whatsapp')}Répondre par WhatsApp</a>
          ${mailto ? html`<a class="btn btn--ghost" href="${mailto}">${icon('mail')}Répondre par e-mail</a>` : ''}
          <a class="btn btn--ghost" href="tel:${q.phone}">${icon('phone')}Appeler</a>
        </div>
      </section>
      <section class="panel">
        <h2>Envoi</h2>
        <dl class="facts facts--2">
          ${dl('Mode', modesText(q))}
          ${dl('Trajet', route(q))}
          ${dl('Quantité indiquée', q.quantity_text)}
          ${dl('Enlèvement souhaité', q.pickup_date ? c.formatDate(q.pickup_date) : '')}
          ${q.request_type === 'rapide' ? '' : dl('Marchandise', q.goods_nature)}${dl('Catégorie', cats[q.category] || q.category)}
          ${dl('Colis / conteneurs', q.packages_count)}${dl('Conteneur', q.container_type)}
          ${dl('Poids réel', q.weight_kg ? `${q.weight_kg} kg` : '')}${dl('Dimensions', q.dimensions)}
          ${dl('Volume', q.volume_m3 ? `${q.volume_m3} m³` : '')}${dl('Poids taxable', q.chargeable_kg ? `${q.chargeable_kg} kg` : '')}
          ${dl('Valeur déclarée', q.declared_value ? `${q.declared_value} ${q.declared_currency || ''}` : '')}${dl('Incoterm', q.incoterm)}
          ${dl('Services additionnels', (q.extra_services || '').split(',').filter(Boolean).map((x) => extras[x] || x).join(', '))}
          ${dl('Estimation affichée au client', q.estimate_usd ? `${q.estimate_usd} USD (indicative)` : '')}
        </dl>
        ${q.message ? html`<h3>${q.request_type === 'rapide' ? 'Ce que le client veut transporter' : 'Message'}</h3><p class="pre">${q.message}</p>` : ''}
        ${files.length ? html`<h3>Pièces jointes</h3><ul class="file-list">${files.map((f) => html`<li><a href="/admin/devis/fichier/${f.id}">${icon('download')}${f.original_name}</a> <small class="muted">${Math.ceil(f.size_bytes / 1024)} Ko</small></li>`)}</ul>` : ''}
      </section>
    </div>
    <div>
      <section class="panel">
        <h2>Traitement</h2>
        <form method="post" action="/admin/devis/${q.reference}/traitement" class="stack-form">${csrfInput(c)}
          <div class="field"><label for="st">Statut</label><select class="select" id="st" name="status">${QUOTE_STATUS.map(([k, l]) => html`<option value="${k}" ${q.status === k ? raw('selected') : ''}>${l}</option>`)}</select></div>
          <div class="field"><label for="as">Suivi par</label><select class="select" id="as" name="assigned_to"><option value="">Personne</option>${staff.map((u) => html`<option value="${u.id}" ${q.assigned_to === u.id ? raw('selected') : ''}>${u.full_name}</option>`)}</select></div>
          <button class="btn btn--primary" type="submit">Enregistrer</button>
        </form>
      </section>
      <section class="panel">
        <h2>Notes internes</h2>
        ${q.internal_notes ? html`<p class="pre">${q.internal_notes}</p>` : html`<p class="muted">Aucune note. Les notes ne sont jamais visibles par le client.</p>`}
        <form method="post" action="/admin/devis/${q.reference}/note" class="stack-form">${csrfInput(c)}
          <textarea class="textarea" name="note" rows="3" required maxlength="2000" aria-label="Nouvelle note"></textarea>
          <button class="btn btn--ghost" type="submit">Ajouter la note</button>
        </form>
      </section>
      <section class="panel">
        <h2>Expédition</h2>
        ${q.shipment_id
          ? html`<p>Expédition créée : <a href="/admin/expeditions/${q.shipment_id}">ouvrir la fiche</a></p>`
          : html`<p class="muted">Le client a accepté la proforma ? Créez l'expédition : les informations de la demande sont reprises et un numéro de suivi GCT est attribué.</p>
            <form method="post" action="/admin/devis/${q.reference}/convertir" data-confirm="Créer l'expédition à partir de cette demande ?">${csrfInput(c)}<button class="btn btn--primary" type="submit">${icon('truck')}Convertir en expédition</button></form>`}
      </section>
      <section class="panel">
        <h2>Historique</h2>
        ${history.length ? html`<ul class="mini-list">${history.map((h) => html`<li>${h.change_text}<br><small class="muted">${h.full_name || 'Système'} · ${c.formatDate(h.created_at, true)}</small></li>`)}</ul>` : html`<p class="muted">Aucun changement pour l'instant.</p>`}
      </section>
      ${c._user.role === 'super_admin' ? html`<div class="danger-zone">${deleteButton(c, `/admin/devis/${q.reference}/supprimer`, 'Supprimer la demande', 'Supprimer définitivement cette demande de proforma et ses pièces jointes ?')}</div>` : ''}
    </div>
  </div>`);
}

async function addHistory(c, q, text) {
  await run(c.db, 'INSERT INTO quote_history (quote_id, user_id, change_text) VALUES (?, ?, ?)', q.id, c._user.id, text.slice(0, 500));
  await logActivity(c, 'update', 'quotes', q.id, `${q.reference} : ${text}`);
}

async function quoteAction(c, q, action, data) {
  const back = `/admin/devis/${q.reference}`;
  if (action === 'traitement') {
    const status = String(data.get('status') || '');
    const assigned = parseInt(data.get('assigned_to'), 10) || null;
    const changes = [];
    if (QUOTE_STATUS.some(([k]) => k === status) && status !== q.status) changes.push(`Statut : ${statusName(q.status)} → ${statusName(status)}`);
    if (assigned !== q.assigned_to) {
      const who = assigned ? await value(c.db, 'SELECT full_name FROM users WHERE id = ? AND is_active = 1', assigned) : null;
      if (assigned && !who) return redirectTo(c, `${back}?erreur=${encodeURIComponent('Utilisateur introuvable.')}`);
      changes.push(`Suivi par : ${who || 'personne'}`);
    }
    if (changes.length) {
      await run(c.db, 'UPDATE quotes SET status = ?, assigned_to = ? WHERE id = ?', QUOTE_STATUS.some(([k]) => k === status) ? status : q.status, assigned, q.id);
      await addHistory(c, q, changes.join(' · '));
    }
    return redirectTo(c, `${back}?ok=statut`);
  }
  if (action === 'note') {
    const note = String(data.get('note') || '').trim().slice(0, 2000);
    if (note) {
      const stamp = `[${c.formatDate(new Date(Date.now() + 7200000).toISOString().replace('T', ' '), true)}, ${c._user.full_name}] ${note}`;
      await run(c.db, "UPDATE quotes SET internal_notes = CASE WHEN internal_notes IS NULL OR internal_notes = '' THEN ? ELSE internal_notes || char(10) || char(10) || ? END WHERE id = ?", stamp, stamp, q.id);
      await addHistory(c, q, 'Note interne ajoutée');
    }
    return redirectTo(c, `${back}?ok=note`);
  }
  if (action === 'convertir') {
    if (q.shipment_id) return redirectTo(c, `/admin/expeditions/${q.shipment_id}`);
    const tracking = await nextReference(c.db, 'shipment', 'GCT', 6);
    const mode = q.modes.split(',').filter(Boolean)[0] || 'road';
    const res = await run(c.db,
      `INSERT INTO shipments (tracking_number, quote_id, client_name, client_contact, client_phone, client_email, mode, origin, destination,
         goods_description, packages_count, weight_kg, volume_m3, current_status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'enregistree', ?)`,
      tracking, q.id, q.organization || q.contact_name, q.contact_name, q.phone, q.email, mode,
      place(q.origin_city, q.origin_country), place(q.dest_city, q.dest_country), q.goods_nature, q.packages_count, q.weight_kg, q.volume_m3, c._user.id);
    const sid = res.meta.last_row_id;
    await run(c.db, "INSERT INTO shipment_events (shipment_id, status, event_at, location, public_comment, created_by) VALUES (?, 'enregistree', strftime('%Y-%m-%d %H:%M:00','now','+2 hours'), ?, 'Expédition enregistrée.', ?)", sid, q.origin_city || q.dest_city, c._user.id);
    await run(c.db, "UPDATE quotes SET shipment_id = ?, status = 'accepte' WHERE id = ?", sid, q.id);
    await addHistory(c, q, `Converti en expédition ${tracking}`);
    return redirectTo(c, `/admin/expeditions/${sid}?ok=converti`);
  }
  if (action === 'supprimer' && c._user.role === 'super_admin') {
    const files = await all(c.db, 'SELECT stored_name FROM quote_files WHERE quote_id = ?', q.id);
    if (filesEnabled(c.env)) for (const f of files) await c.env.FILES.delete(f.stored_name);
    await snapshot(c, 'quotes', q, 'delete', { module: 'devis', label: 'Demandes de proforma', title: `${q.reference} · ${q.contact_name}`, viewUrl: `/admin/devis/${q.reference}` });
    await run(c.db, 'DELETE FROM quotes WHERE id = ?', q.id);
    await logActivity(c, 'delete', 'quotes', q.id, `Demande ${q.reference} supprimée`);
    return redirectTo(c, '/admin/devis?ok=supprime');
  }
  return null;
}

// =====================================================================
// Messages de contact
// =====================================================================
const MSG_STATUS = [['non_lu', 'Non lu'], ['lu', 'Lu'], ['archive', 'Archivé']];

export async function messagesModule(c, rest) {
  if (!rest) {
    const st = MSG_STATUS.some(([k]) => k === c.url.searchParams.get('statut')) ? c.url.searchParams.get('statut') : null;
    const page = pageNumber(c);
    const where = st ? 'WHERE status = ?' : "WHERE status <> 'archive'";
    const params = st ? [st] : [];
    const [total, rows] = await Promise.all([
      value(c.db, `SELECT COUNT(*) FROM messages ${where}`, ...params),
      all(c.db, `SELECT * FROM messages ${where} ORDER BY id DESC LIMIT 30 OFFSET ?`, ...params, (page - 1) * 30),
    ]);
    return adminLayout(c, { title: 'Messages', module: 'messages', flash: flashFrom(c) }, html`
    ${pageTitle('Messages de contact')}
    <nav class="tabs-nav"><a href="/admin/messages" ${!st ? raw('aria-current="page"') : ''}>Boîte de réception</a>${MSG_STATUS.map(([k, l]) => html`<a href="/admin/messages?statut=${k}" ${st === k ? raw('aria-current="page"') : ''}>${l}</a>`)}</nav>
    ${table(['De', 'Objet', 'Reçu le', 'Statut'], rows.map((m) => [
      html`<a href="/admin/messages/${m.id}" class="${m.status === 'non_lu' ? 'unread' : ''}">${m.full_name}</a>`,
      m.subject, c.formatDate(m.created_at, true), badge(Object.fromEntries(MSG_STATUS)[m.status], m.status),
    ]), 'Aucun message.')}
    ${pager(c, page, total, 30)}`);
  }
  const m = /^(\d+)(?:\/(statut|supprimer))?$/.exec(rest);
  if (!m) return null;
  const msg = await one(c.db, 'SELECT * FROM messages WHERE id = ?', Number(m[1]));
  if (!msg) return null;
  if (m[2]) {
    if (c.request.method !== 'POST') return null;
    const data = await c.request.formData();
    if (!csrfOk(c, data)) return forbidden();
    if (m[2] === 'supprimer') {
      await snapshot(c, 'messages', msg, 'delete', { module: 'messages', label: 'Messages', title: `${msg.full_name} : ${msg.subject || ''}`, viewUrl: `/admin/messages/${msg.id}` });
      await run(c.db, 'DELETE FROM messages WHERE id = ?', msg.id);
      await logActivity(c, 'delete', 'messages', msg.id, `Message de ${msg.full_name}`);
      return redirectTo(c, '/admin/messages?ok=supprime');
    }
    const st = String(data.get('status'));
    if (MSG_STATUS.some(([k]) => k === st)) {
      await run(c.db, 'UPDATE messages SET status = ? WHERE id = ?', st, msg.id);
      await logActivity(c, 'update', 'messages', msg.id, `Message de ${msg.full_name} : ${st}`);
    }
    return redirectTo(c, st === 'archive' ? '/admin/messages?ok=statut' : `/admin/messages/${msg.id}?ok=statut`);
  }
  // Ouvrir un message non lu le marque comme lu
  if (msg.status === 'non_lu') { await run(c.db, "UPDATE messages SET status = 'lu' WHERE id = ?", msg.id); msg.status = 'lu'; }
  const replyText = `Bonjour ${msg.full_name.split(' ')[0]},\n\n`;
  const statusForm = (st, label) => html`<form method="post" action="/admin/messages/${msg.id}/statut" class="inline-form">${csrfInput(c)}<input type="hidden" name="status" value="${st}"><button class="btn btn--ghost btn--sm" type="submit">${label}</button></form>`;
  return adminLayout(c, { title: 'Message', module: 'messages', flash: flashFrom(c) }, html`
  ${pageTitle(msg.subject, html`<a class="btn btn--ghost" href="/admin/messages">← Boîte de réception</a>`)}
  <section class="panel">
    <dl class="facts facts--2">${dl('De', msg.full_name)}${dl('Téléphone', msg.phone ? html`<a href="tel:${msg.phone}">${phoneDisplay(msg.phone)}</a>` : '')}${dl('E-mail', msg.email)}${dl('Reçu le', c.formatDate(msg.created_at, true))}</dl>
    <p class="pre message-body">${msg.body}</p>
    <div class="btn-row">
      ${msg.phone ? html`<a class="btn btn--wa" href="${wa(msg.phone, replyText)}" target="_blank" rel="noopener">${icon('whatsapp')}Répondre par WhatsApp</a>` : ''}
      ${msg.email ? html`<a class="btn btn--ghost" href="mailto:${msg.email}?subject=${encodeURIComponent('Re : ' + msg.subject)}&amp;body=${encodeURIComponent(replyText)}">${icon('mail')}Répondre par e-mail</a>` : ''}
      ${statusForm('non_lu', 'Marquer non lu')}${statusForm('archive', 'Archiver')}
      ${deleteButton(c, `/admin/messages/${msg.id}/supprimer`)}
    </div>
  </section>`);
}

// =====================================================================
// Candidatures
// =====================================================================
const APP_STATUS = [['recue', 'Reçue'], ['en_revue', 'En revue'], ['entretien', 'Entretien'], ['retenue', 'Retenue'], ['non_retenue', 'Non retenue']];

export async function applicationsModule(c, rest) {
  if (!rest) {
    const jobs = await all(c.db, 'SELECT id, title_fr FROM jobs ORDER BY id DESC');
    const q = c.url.searchParams;
    const where = []; const params = [];
    if (APP_STATUS.some(([k]) => k === q.get('statut'))) { where.push('a.status = ?'); params.push(q.get('statut')); }
    if (q.get('offre') === '0') where.push('a.job_id IS NULL');
    else if (/^\d+$/.test(q.get('offre') || '')) { where.push('a.job_id = ?'); params.push(Number(q.get('offre'))); }
    const rows = await all(c.db, `SELECT a.*, j.title_fr FROM applications a LEFT JOIN jobs j ON j.id = a.job_id ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY a.id DESC LIMIT 200`, ...params);
    return adminLayout(c, { title: 'Candidatures', module: 'carrieres', flash: flashFrom(c) }, html`
    ${pageTitle('Candidatures')}
    ${careersTabs('candidatures')}
    ${filterBar(c, { filters: [{ name: 'statut', label: 'Statut', options: APP_STATUS }, { name: 'offre', label: 'Offre', options: [['0', 'Candidatures spontanées'], ...jobs.map((j) => [j.id, j.title_fr])] }] })}
    ${table(['Candidat', 'Poste', 'Reçue le', 'Statut'], rows.map((a) => [
      html`<a href="/admin/carrieres/candidatures/${a.id}">${a.full_name}</a>`, a.title_fr || 'Spontanée', c.formatDate(a.created_at), badge(Object.fromEntries(APP_STATUS)[a.status], a.status),
    ]), 'Aucune candidature.')}`);
  }
  const m = /^(\d+)(?:\/(cv|enregistrer|supprimer))?$/.exec(rest);
  if (!m) return null;
  const a = await one(c.db, 'SELECT a.*, j.title_fr FROM applications a LEFT JOIN jobs j ON j.id = a.job_id WHERE a.id = ?', Number(m[1]));
  if (!a) return null;
  if (m[2] === 'cv') {
    await logActivity(c, 'export', 'applications', a.id, `Téléchargement du CV de ${a.full_name}`);
    return sendPrivateFile(c, a.cv_stored_name, a.cv_original_name, 'application/pdf');
  }
  if (m[2]) {
    if (c.request.method !== 'POST') return null;
    const data = await c.request.formData();
    if (!csrfOk(c, data)) return forbidden();
    if (m[2] === 'supprimer') {
      if (filesEnabled(c.env)) await c.env.FILES.delete(a.cv_stored_name);
      await run(c.db, 'DELETE FROM applications WHERE id = ?', a.id);
      await logActivity(c, 'delete', 'applications', a.id, `Candidature de ${a.full_name} (CV supprimé)`);
      return redirectTo(c, '/admin/carrieres/candidatures?ok=supprime');
    }
    const st = String(data.get('status'));
    await run(c.db, 'UPDATE applications SET status = ?, notes = ? WHERE id = ?', APP_STATUS.some(([k]) => k === st) ? st : a.status, String(data.get('notes') || '').slice(0, 3000) || null, a.id);
    await logActivity(c, 'update', 'applications', a.id, `Candidature de ${a.full_name} : ${st}`);
    return redirectTo(c, `/admin/carrieres/candidatures/${a.id}?ok=enregistre`);
  }
  return adminLayout(c, { title: 'Candidature', module: 'carrieres', flash: flashFrom(c) }, html`
  ${pageTitle(a.full_name, html`<a class="btn btn--ghost" href="/admin/carrieres/candidatures">← Candidatures</a>`)}
  <div class="detail-grid">
    <section class="panel">
      <dl class="facts">${dl('Poste', a.title_fr || 'Candidature spontanée')}${dl('E-mail', html`<a href="mailto:${a.email}">${a.email}</a>`)}${dl('Téléphone', html`<a href="tel:${a.phone}">${phoneDisplay(a.phone)}</a>`)}${dl('Reçue le', c.formatDate(a.created_at, true))}</dl>
      <a class="btn btn--primary" href="/admin/carrieres/candidatures/${a.id}/cv">${icon('download')}Télécharger le CV (PDF)</a>
      ${a.cover_letter ? html`<h3>Lettre de motivation</h3><p class="pre">${a.cover_letter}</p>` : ''}
    </section>
    <section class="panel">
      <form method="post" action="/admin/carrieres/candidatures/${a.id}/enregistrer" class="stack-form">${csrfInput(c)}
        <div class="field"><label for="st">Statut</label><select class="select" id="st" name="status">${APP_STATUS.map(([k, l]) => html`<option value="${k}" ${a.status === k ? raw('selected') : ''}>${l}</option>`)}</select></div>
        <div class="field"><label for="nt">Notes internes</label><textarea class="textarea" id="nt" name="notes" rows="5">${a.notes || ''}</textarea></div>
        <button class="btn btn--primary" type="submit">Enregistrer</button>
      </form>
      <div class="danger-zone">${deleteButton(c, `/admin/carrieres/candidatures/${a.id}/supprimer`, 'Supprimer la candidature et le CV', 'Supprimer définitivement cette candidature et son CV ?')}</div>
    </section>
  </div>`);
}

export const careersTabs = (active) => html`<nav class="tabs-nav"><a href="/admin/carrieres" ${active === 'offres' ? raw('aria-current="page"') : ''}>Offres d'emploi</a><a href="/admin/carrieres/candidatures" ${active === 'candidatures' ? raw('aria-current="page"') : ''}>Candidatures</a></nav>`;

// =====================================================================
// Expéditions
// =====================================================================
export const SHIP_STATUS = [['enregistree', 'Enregistrée'], ['collectee', 'Collectée'], ['en_entrepot', 'En entrepôt'], ['en_transit', 'En transit'], ['arrivee_port', 'Arrivée au port ou à l\'aéroport'], ['a_la_frontiere', 'À la frontière'], ['en_dedouanement', 'En dédouanement'], ['dedouanee', 'Dédouanée'], ['en_livraison', 'En cours de livraison'], ['livree', 'Livrée'], ['incident', 'Incident ou retard']];
const shipStatus = (s) => Object.fromEntries(SHIP_STATUS)[s] || s;
const tone = (s) => (s === 'livree' ? 'accepte' : s === 'incident' ? 'refuse' : s === 'enregistree' ? 'archive' : 'en_etude');
const DELAYED = "(current_status <> 'livree' AND (current_status = 'incident' OR estimated_delivery < date('now','+2 hours')))";

/** Recalcule le statut courant d'après l'étape la plus récente. */
async function refreshStatus(c, id) {
  const last = await one(c.db, 'SELECT status, event_at FROM shipment_events WHERE shipment_id = ? ORDER BY substr(event_at, 1, 16) DESC, id DESC LIMIT 1', id);
  await run(c.db, 'UPDATE shipments SET current_status = ?, delivered_at = ? WHERE id = ?',
    last ? last.status : 'enregistree', last && last.status === 'livree' ? last.event_at : null, id);
}

const shipments = {
  module: 'expeditions', table: 'shipments', base: '/admin/expeditions', label: 'Expéditions', singular: 'une expédition',
  title: (r) => r.tracking_number || 'Nouvelle expédition',
  publicUrl: (r) => `/suivi?n=${r.tracking_number}`,
  deletable: false,
  list: {
    order: 'id DESC', search: ['tracking_number', 'client_name', 'client_phone', 'origin', 'destination'],
    filters: [
      { name: 'statut', label: 'Statut', options: SHIP_STATUS, where: 'current_status = ?' },
      { name: 'retard', label: 'Retard', options: [['1', 'En retard ou incident']], where: `${DELAYED} AND ? = '1'` },
    ],
    columns: [
      ['Numéro', (r) => html`<strong>${r.tracking_number}</strong>`],
      ['Client', (r) => r.client_name], ['Trajet', (r) => `${r.origin} → ${r.destination}`],
      ['Statut', (r) => badge(shipStatus(r.current_status), tone(r.current_status))],
      ['Livraison estimée', (r, c) => (r.estimated_delivery ? html`${c.formatDate(r.estimated_delivery)}${r.current_status !== 'livree' && r.estimated_delivery < new Date(Date.now() + 7200000).toISOString().slice(0, 10) ? html` ${badge('En retard', 'refuse')}` : ''}` : '—')],
    ],
  },
  defaults: async () => ({ mode: 'road' }),
  fields: [
    { name: 'client_name', label: 'Client (société ou personne)', required: true, max: 150, group: 'Client' },
    { name: 'client_contact', label: 'Personne de contact', max: 150, group: 'Client' },
    { name: 'client_phone', label: 'Téléphone (pour WhatsApp)', max: 30, group: 'Client' },
    { name: 'client_email', label: 'E-mail', type: 'email', max: 190, group: 'Client' },
    { name: 'mode', label: 'Mode', type: 'select', options: MODE_OPTIONS.slice(0, 6), allowEmpty: false, group: 'Envoi' },
    { name: 'origin', label: 'Origine', required: true, max: 150, group: 'Envoi' },
    { name: 'destination', label: 'Destination', required: true, max: 150, group: 'Envoi' },
    { name: 'goods_description', label: 'Nature de la marchandise', required: true, max: 255, group: 'Envoi' },
    { name: 'packages_count', label: 'Nombre de colis', type: 'number', min: 0, step: 1, group: 'Envoi' },
    { name: 'weight_kg', label: 'Poids (kg)', type: 'number', min: 0, group: 'Envoi' },
    { name: 'volume_m3', label: 'Volume (m³)', type: 'number', min: 0, group: 'Envoi' },
    { name: 'estimated_delivery', label: 'Livraison estimée', type: 'date', group: 'Envoi' },
    { name: 'internal_notes', label: 'Notes internes (jamais visibles par le client)', type: 'textarea', rows: 3, group: 'Envoi' },
  ],
  validate: (v) => (v.client_phone && !normalizePhone(v.client_phone) ? { client_phone: 'Numéro invalide.' } : {}),
  transform: async (v, c, row) => {
    if (v.client_phone) v.client_phone = normalizePhone(v.client_phone);
    if (!row) {
      v.tracking_number = await nextReference(c.db, 'shipment', 'GCT', 6);
      v.current_status = 'enregistree';
      v.created_by = c._user.id;
    }
  },
  afterSave: async (c, id, v, isNew) => {
    if (isNew) {
      await run(c.db, "INSERT INTO shipment_events (shipment_id, status, event_at, location, public_comment, created_by) VALUES (?, 'enregistree', strftime('%Y-%m-%d %H:%M:00','now','+2 hours'), ?, 'Expédition enregistrée.', ?)", id, v.origin, c._user.id);
    }
  },
  sections: async (c, r) => {
    const [events, files] = await Promise.all([
      all(c.db, 'SELECT e.*, u.full_name FROM shipment_events e LEFT JOIN users u ON u.id = e.created_by WHERE shipment_id = ? ORDER BY substr(event_at, 1, 16) DESC, e.id DESC', r.id),
      all(c.db, 'SELECT * FROM shipment_files WHERE shipment_id = ? ORDER BY id DESC', r.id),
    ]);
    const link = c.abs(`/suivi?n=${r.tracking_number}`);
    const waText = `Bonjour${r.client_contact ? ' ' + r.client_contact.split(' ')[0] : ''}, votre expédition ${r.tracking_number} (${r.origin} → ${r.destination}) est maintenant : ${shipStatus(r.current_status)}${events[0]?.location ? ' (' + events[0].location + ')' : ''}.\nSuivez-la ici : ${link}\n\nGLOBAL CARGO TRANSPORT`;
    const nowInput = new Date(Date.now() + 7200000).toISOString().slice(0, 16);
    return html`
    <section class="panel mt" id="suivi">
      <div class="panel-head">
        <h2>Suivi : ${badge(shipStatus(r.current_status), tone(r.current_status))}</h2>
        ${r.client_phone ? html`<a class="btn btn--wa" href="${wa(r.client_phone, waText)}" target="_blank" rel="noopener">${icon('whatsapp')}Notifier le client par WhatsApp</a>` : html`<span class="muted">Ajoutez le téléphone du client pour le notifier par WhatsApp.</span>`}
      </div>
      <p class="hint">Lien de suivi à communiquer : <a href="${link}" target="_blank">${link}</a></p>
      <h3>Ajouter une étape</h3>
      <form method="post" action="/admin/expeditions/${r.id}/etape" class="form-grid">${csrfInput(c)}
        <div class="field"><label for="ev-st">Statut</label><select class="select" id="ev-st" name="status" required>${SHIP_STATUS.map(([k, l]) => html`<option value="${k}">${l}</option>`)}</select></div>
        <div class="field"><label for="ev-at">Date et heure</label><input class="input" id="ev-at" name="event_at" type="datetime-local" value="${nowInput}" required></div>
        <div class="field"><label for="ev-loc">Lieu</label><input class="input" id="ev-loc" name="location" maxlength="150"></div>
        <div class="field"><label for="ev-pub">Commentaire visible par le client</label><input class="input" id="ev-pub" name="public_comment" maxlength="500"></div>
        <div class="field field--wide"><label for="ev-int">Note interne (jamais visible par le client)</label><input class="input" id="ev-int" name="internal_note" maxlength="500"></div>
        <div class="form-actions field--wide"><button class="btn btn--primary" type="submit">${icon('check')}Ajouter l'étape</button></div>
      </form>
      <h3>Étapes enregistrées</h3>
      <ol class="admin-timeline">
        ${events.map((e) => html`<li>
          <div><strong>${shipStatus(e.status)}</strong> · ${c.formatDate(e.event_at, true)}${e.location ? ' · ' + e.location : ''}
            ${e.public_comment ? html`<br>${e.public_comment}` : ''}
            ${e.internal_note ? html`<br><small class="internal">${icon('lock')} ${e.internal_note}</small>` : ''}
            <br><small class="muted">${e.full_name || ''}</small></div>
          <form method="post" action="/admin/expeditions/${r.id}/etape-supprimer" data-confirm="Supprimer cette étape ?">${csrfInput(c)}<input type="hidden" name="event_id" value="${e.id}"><button class="icon-btn" type="submit" aria-label="Supprimer l'étape">${icon('close')}</button></form>
        </li>`)}
      </ol>
    </section>
    <section class="panel mt" id="documents">
      <h2>Documents privés</h2>
      <p class="hint">Connaissement, factures, déclarations… Visibles uniquement dans l'admin, jamais sur la page de suivi.</p>
      ${files.length ? html`<ul class="file-list">${files.map((f) => html`<li><a href="/admin/expeditions/fichier/${f.id}">${icon('download')}${f.label || f.original_name}</a> <small class="muted">${Math.ceil(f.size_bytes / 1024)} Ko · ${c.formatDate(f.created_at)}</small>
        <form method="post" action="/admin/expeditions/${r.id}/fichier-supprimer" class="inline-form" data-confirm="Supprimer ce document ?">${csrfInput(c)}<input type="hidden" name="file_id" value="${f.id}"><button class="icon-btn" type="submit" aria-label="Supprimer">${icon('close')}</button></form></li>`)}</ul>` : ''}
      ${filesEnabled(c.env) ? html`
      <form method="post" action="/admin/expeditions/${r.id}/fichier" enctype="multipart/form-data" class="form-grid">${csrfInput(c)}
        <div class="field"><label for="fl">Intitulé</label><input class="input" id="fl" name="label" maxlength="150" placeholder="Ex. Connaissement"></div>
        <div class="field"><label for="ff">Fichier (PDF ou image, 5 Mo max.)</label><input class="input" id="ff" name="file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" required></div>
        <div class="form-actions field--wide"><button class="btn btn--ghost" type="submit">${icon('download')}Envoyer le document</button></div>
      </form>` : html`<p class="hint">Stockage R2 non activé : ajout de documents indisponible.</p>`}
    </section>`;
  },
  actions: {
    async etape(c, r, data) {
      const st = String(data.get('status'));
      const at = String(data.get('event_at') || '');
      if (!SHIP_STATUS.some(([k]) => k === st) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(at)) {
        return redirectTo(c, `/admin/expeditions/${r.id}?erreur=${encodeURIComponent('Statut ou date invalide.')}#suivi`);
      }
      const s = (k, n) => String(data.get(k) || '').trim().slice(0, n) || null;
      await run(c.db, 'INSERT INTO shipment_events (shipment_id, status, event_at, location, public_comment, internal_note, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
        r.id, st, at.slice(0, 16).replace('T', ' ') + ':00', s('location', 150), s('public_comment', 500), s('internal_note', 500), c._user.id);
      await refreshStatus(c, r.id);
      await logActivity(c, 'update', 'shipments', r.id, `${r.tracking_number} : étape « ${shipStatus(st)} »`);
      return redirectTo(c, `/admin/expeditions/${r.id}?ok=ajoute#suivi`);
    },
    async 'etape-supprimer'(c, r, data) {
      await run(c.db, 'DELETE FROM shipment_events WHERE id = ? AND shipment_id = ?', parseInt(data.get('event_id'), 10) || 0, r.id);
      await refreshStatus(c, r.id);
      await logActivity(c, 'delete', 'shipment_events', r.id, `${r.tracking_number} : étape supprimée`);
      return redirectTo(c, `/admin/expeditions/${r.id}?ok=supprime#suivi`);
    },
    async fichier(c, r, data) {
      if (!filesEnabled(c.env)) return redirectTo(c, `/admin/expeditions/${r.id}`);
      const checked = await checkUpload(data.get('file'), ['pdf', 'jpg', 'png', 'webp']);
      if (!checked.ok) return redirectTo(c, `/admin/expeditions/${r.id}?erreur=${encodeURIComponent(checked.error === 'too_big' ? 'Fichier trop lourd (5 Mo maximum).' : 'Format accepté : PDF, JPG, PNG ou WebP.')}#documents`);
      const key = await storeUpload(c.env, `expeditions/${r.tracking_number}`, checked);
      await run(c.db, 'INSERT INTO shipment_files (shipment_id, label, stored_name, original_name, mime, size_bytes, uploaded_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
        r.id, String(data.get('label') || '').trim().slice(0, 150) || null, key, String(checked.file.name || 'document').slice(0, 255), checked.type.mime, checked.file.size, c._user.id);
      await logActivity(c, 'create', 'shipment_files', r.id, `${r.tracking_number} : document ajouté`);
      return redirectTo(c, `/admin/expeditions/${r.id}?ok=envoye#documents`);
    },
    async 'fichier-supprimer'(c, r, data) {
      const f = await one(c.db, 'SELECT * FROM shipment_files WHERE id = ? AND shipment_id = ?', parseInt(data.get('file_id'), 10) || 0, r.id);
      if (f) {
        if (filesEnabled(c.env)) await c.env.FILES.delete(f.stored_name);
        await run(c.db, 'DELETE FROM shipment_files WHERE id = ?', f.id);
        await logActivity(c, 'delete', 'shipment_files', r.id, `${r.tracking_number} : document « ${f.original_name} » supprimé`);
      }
      return redirectTo(c, `/admin/expeditions/${r.id}?ok=supprime#documents`);
    },
  },
};

export async function shipmentsModule(c, rest) {
  const m = /^fichier\/(\d+)$/.exec(rest || '');
  if (m) {
    const f = await one(c.db, 'SELECT * FROM shipment_files WHERE id = ?', Number(m[1]));
    if (!f) return null;
    await logActivity(c, 'export', 'shipment_files', f.shipment_id, `Téléchargement du document ${f.original_name}`);
    return sendPrivateFile(c, f.stored_name, f.original_name, f.mime);
  }
  return handleResource(c, shipments, rest);
}
