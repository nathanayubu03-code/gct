/**
 * Description des modules simples gérés par le moteur commun (crud.js).
 */
import { html, raw } from '../lib/html.js';
import { all, run, value } from '../lib/db.js';
import { icon } from '../lib/util.js';
import { csrfOk, logActivity } from './auth.js';
import { csrfInput, redirectTo, badge, demoTag } from './ui.js';

const L2 = ['fr', 'en'];
const L3 = ['fr', 'en', 'sw'];
const yes = (v) => (Number(v) === 1 ? badge('Oui', 'accepte') : badge('Non', 'archive'));
const dt = (c, d) => (d ? c.formatDate(d, true) : '—');
const short = (s, n = 70) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

export const MODE_OPTIONS = [['road', 'Routier'], ['air', 'Aérien'], ['sea', 'Maritime'], ['lake', 'Lacustre'], ['river', 'Fluvial'], ['rail', 'Ferroviaire'], ['customs', 'Dédouanement'], ['warehouse', 'Entreposage'], ['other', 'Autre']];
const modeName = (m) => (MODE_OPTIONS.find(([k]) => k === m) || [m, m])[1];
const ICONS = ['truck', 'plane', 'ship', 'boat', 'barge', 'train', 'warehouse', 'customs', 'parcel', 'container', 'shield', 'moving', 'car', 'route', 'store', 'pickaxe', 'leaf', 'helmet', 'heart', 'medical', 'home', 'users', 'clock', 'globe', 'calendar', 'map', 'eye', 'handshake'];
const ICON_OPTIONS = ICONS.map((i) => [i, i]);
const nowLocal = () => new Date(Date.now() + 7200000).toISOString().slice(0, 16).replace('T', ' ') + ':00';

/** Les dates de fin ne peuvent pas précéder les dates de début. */
const orderCheck = (a, b, msg) => (v) => (v[a] && v[b] && v[b] < v[a] ? { [b]: msg } : {});

// ---------------------------------------------------------------------
// Opérations
// ---------------------------------------------------------------------
export const departs = {
  module: 'departs', table: 'departures', base: '/admin/departs', label: 'Départs programmés', singular: 'un départ',
  intro: 'Les départs publiés et à venir s\'affichent sur l\'accueil (les 3 prochains) et sur la page Départs. Un départ passé disparaît du site tout seul.',
  title: (r) => `${r.origin} → ${r.destination}`,
  list: {
    order: 'departure_at DESC', search: ['origin', 'destination'],
    filters: [{ name: 'mode', label: 'Mode', options: MODE_OPTIONS.slice(0, 6), where: 'mode = ?' },
      { name: 'capacite', label: 'Capacité', options: [['disponible', 'Disponible'], ['presque_complet', 'Presque complet'], ['complet', 'Complet']], where: 'capacity_status = ?' }],
    columns: [
      ['Trajet', (r) => `${r.origin} → ${r.destination}`],
      ['Départ', (r, c) => dt(c, r.departure_at)],
      ['Mode', (r) => modeName(r.mode)],
      ['Capacité', (r) => badge({ disponible: 'Disponible', presque_complet: 'Presque complet', complet: 'Complet' }[r.capacity_status], r.capacity_status)],
      ['Publié', (r) => yes(r.is_published)],
    ],
  },
  defaults: async () => ({ is_published: 1, capacity_status: 'disponible', mode: 'road' }),
  fields: [
    { name: 'mode', label: 'Mode', type: 'select', options: MODE_OPTIONS.slice(0, 6), required: true, allowEmpty: false, group: 'Trajet' },
    { name: 'kind', label: 'Type de départ', langs: L2, max: 100, hint: 'Ex. « Convoi groupage », « Traversée lac Kivu ».', group: 'Trajet' },
    { name: 'origin', label: 'Origine', required: true, max: 100, group: 'Trajet' },
    { name: 'destination', label: 'Destination', required: true, max: 100, group: 'Trajet' },
    { name: 'departure_at', label: 'Date et heure de départ', type: 'datetime', required: true, group: 'Dates' },
    { name: 'cutoff_at', label: 'Date limite de dépôt', type: 'datetime', group: 'Dates' },
    { name: 'capacity_status', label: 'Capacité restante', type: 'select', options: [['disponible', 'Places disponibles'], ['presque_complet', 'Presque complet'], ['complet', 'Complet']], allowEmpty: false, group: 'Dates' },
    { name: 'notes', label: 'Remarque publique', langs: L2, max: 300, group: 'Publication' },
    { name: 'is_published', label: 'Publié sur le site', type: 'checkbox', group: 'Publication' },
  ],
  validate: orderCheck('cutoff_at', 'departure_at', 'Le départ doit être après la date limite de dépôt.'),
  rowActions: (c, r) => html`<form method="post" action="/admin/departs/${r.id}/dupliquer" class="inline-form">${csrfInput(c)}
    <label class="inline-field">Dupliquer avec un décalage de <input class="input input--xs" type="number" name="jours" value="7" min="1" max="365"> jours</label>
    <button class="btn btn--ghost btn--sm" type="submit">${icon('copy')}Dupliquer</button></form>`,
  actions: {
    // Départ récurrent : copie avec les dates décalées, non publiée tant qu'elle n'est pas vérifiée
    async dupliquer(c, r, data) {
      const days = Math.min(365, Math.max(1, parseInt(data.get('jours'), 10) || 7));
      const shift = `+${days} days`;
      const res = await run(c.db,
        `INSERT INTO departures (mode, kind_fr, kind_en, origin, destination, departure_at, cutoff_at, capacity_status, notes_fr, notes_en, is_published)
         SELECT mode, kind_fr, kind_en, origin, destination, datetime(departure_at, ?), CASE WHEN cutoff_at IS NULL THEN NULL ELSE datetime(cutoff_at, ?) END,
                'disponible', notes_fr, notes_en, 0 FROM departures WHERE id = ?`, shift, shift, r.id);
      await logActivity(c, 'create', 'departures', res.meta.last_row_id, `Départ dupliqué depuis #${r.id} (+${days} j)`);
      return redirectTo(c, `/admin/departs/${res.meta.last_row_id}?ok=duplique`);
    },
  },
};

export const alertes = {
  module: 'alertes', table: 'alerts', base: '/admin/alertes', label: 'Bandeau d\'alerte', singular: 'une alerte',
  intro: 'Le bandeau s\'affiche en haut de toutes les pages du site entre les dates choisies. Si plusieurs alertes sont actives, la plus urgente passe en premier.',
  title: (r) => short(r.message_fr, 60),
  list: {
    order: 'id DESC',
    columns: [
      ['Message', (r) => short(r.message_fr)],
      ['Niveau', (r) => badge({ info: 'Info', attention: 'Attention', urgent: 'Urgent' }[r.level], r.level)],
      ['Du', (r, c) => dt(c, r.starts_at)], ['Au', (r, c) => dt(c, r.ends_at)], ['Active', (r) => yes(r.is_active)],
    ],
  },
  defaults: async () => ({ level: 'info', is_active: 1, starts_at: nowLocal() }),
  fields: [
    { name: 'message', label: 'Message', langs: L3, required: true, max: 300, type: 'textarea', rows: 2 },
    { name: 'link_url', label: 'Lien « En savoir plus » (facultatif)', max: 255, hint: 'Ex. /departs ou https://…' },
    { name: 'level', label: 'Niveau', type: 'select', options: [['info', 'Information (bleu)'], ['attention', 'Attention (orange)'], ['urgent', 'Urgent (rouge)']], allowEmpty: false },
    { name: 'starts_at', label: 'Début d\'affichage', type: 'datetime' },
    { name: 'ends_at', label: 'Fin d\'affichage', type: 'datetime' },
    { name: 'is_active', label: 'Active', type: 'checkbox' },
  ],
  validate: (v) => ({
    ...orderCheck('starts_at', 'ends_at', 'La fin doit être après le début.')(v),
    ...(v.link_url && !/^(\/(?!\/)|https?:\/\/)/.test(v.link_url) ? { link_url: 'Le lien doit commencer par / ou https://' } : {}),
  }),
};

export const tarifs = {
  module: 'tarifs', table: 'tariffs', base: '/admin/tarifs', label: 'Grille tarifaire', singular: 'un tarif',
  title: (r) => `${modeName(r.mode)} ${r.origin} → ${r.destination}`,
  list: {
    order: 'mode, origin, destination', search: ['origin', 'destination'],
    filters: [{ name: 'mode', label: 'Mode', options: MODE_OPTIONS.slice(0, 6), where: 'mode = ?' }],
    columns: [
      ['Trajet', (r) => html`${r.origin} → ${r.destination} ${demoTag(r.is_confirmed)}`],
      ['Mode', (r) => modeName(r.mode)],
      ['USD / kg', (r) => r.price_per_kg ?? '—'], ['USD / m³', (r) => r.price_per_m3 ?? '—'], ['Minimum', (r) => r.minimum_charge ?? '—'],
      ['Actif', (r) => yes(r.is_active)],
    ],
  },
  defaults: async () => ({ mode: 'road', currency: 'USD', is_active: 1 }),
  fields: [
    { name: 'mode', label: 'Mode', type: 'select', options: MODE_OPTIONS.slice(0, 6), allowEmpty: false, required: true },
    { name: 'origin', label: 'Ville d\'origine', required: true, max: 100, hint: 'Écrite comme le client la tapera (ex. Kampala).' },
    { name: 'destination', label: 'Ville de destination', required: true, max: 100 },
    { name: 'price_per_kg', label: 'Prix par kg taxable (USD)', type: 'number', min: 0 },
    { name: 'price_per_m3', label: 'Prix par m³ (USD)', type: 'number', min: 0 },
    { name: 'minimum_charge', label: 'Minimum de facturation (USD)', type: 'number', min: 0 },
    { name: 'is_confirmed', label: 'Tarif confirmé par l\'entreprise (sinon marqué « démo »)', type: 'checkbox' },
    { name: 'is_active', label: 'Actif', type: 'checkbox' },
  ],
  validate: (v) => (!v.price_per_kg && !v.price_per_m3 ? { price_per_kg: 'Indiquez au moins un prix au kg ou au m³.' } : {}),
};

// ---------------------------------------------------------------------
// Contenus
// ---------------------------------------------------------------------
const POST_STATUS = [['brouillon', 'Brouillon'], ['publie', 'Publié'], ['programme', 'Programmé']];

export const actualites = {
  module: 'actualites', table: 'posts', base: '/admin/actualites', label: 'Actualités', singular: 'une actualité',
  title: (r) => r.title_fr,
  publicUrl: (r) => `/actualites/${r.slug}`,
  list: {
    order: 'COALESCE(published_at, created_at) DESC', search: ['title_fr', 'title_en', 'tags'],
    filters: [{ name: 'statut', label: 'Statut', options: POST_STATUS, where: 'status = ?' }],
    columns: [
      ['Titre', (r) => r.title_fr],
      ['Statut', (r) => badge(Object.fromEntries(POST_STATUS)[r.status], r.status)],
      ['Publication', (r, c) => dt(c, r.published_at)],
      ['Anglais', (r) => (r.title_en ? '✓' : '—')],
    ],
  },
  defaults: async () => ({ status: 'brouillon', published_at: nowLocal() }),
  fields: async (c) => {
    const cats = await all(c.db, 'SELECT id, name_fr FROM post_categories ORDER BY sort_order');
    return [
      { name: 'title', label: 'Titre', langs: L2, required: true, max: 220, group: 'Article' },
      { name: 'slug', label: 'Adresse', type: 'slug', from: 'title_fr', group: 'Article' },
      { name: 'category_id', label: 'Catégorie', type: 'select', options: cats.map((k) => [k.id, k.name_fr]), group: 'Article' },
      { name: 'tags', label: 'Étiquettes', max: 255, hint: 'Séparées par des virgules.', group: 'Article' },
      { name: 'excerpt', label: 'Extrait', langs: L2, type: 'textarea', rows: 2, max: 400, hint: 'Deux phrases qui donnent envie de lire. Affiché sur les cartes et dans le partage WhatsApp.', group: 'Article' },
      { name: 'body', label: 'Texte', langs: L2, type: 'richtext', required: true, group: 'Article' },
      { name: 'cover_image', label: 'Image à la une', type: 'image', crop: '16:9', group: 'Image' },
      { name: 'cover_alt', label: 'Description de l\'image (texte alternatif)', max: 200, hint: 'Décrivez ce que montre la photo, pour les personnes malvoyantes et le référencement.', group: 'Image' },
      { name: 'status', label: 'Statut', type: 'select', options: POST_STATUS, allowEmpty: false, group: 'Publication' },
      { name: 'published_at', label: 'Date de publication', type: 'datetime', hint: 'Pour « Programmé », l\'article apparaît automatiquement à cette date.', group: 'Publication' },
      { name: 'meta_title', label: 'Titre pour Google (facultatif)', max: 200, group: 'Référencement' },
      { name: 'meta_description', label: 'Description pour Google (facultatif)', type: 'textarea', rows: 2, max: 300, group: 'Référencement' },
    ];
  },
  validate: (v) => {
    const e = {};
    if (v.cover_image && !v.cover_alt) e.cover_alt = 'Le texte alternatif est obligatoire avec une image.';
    if (v.status === 'programme' && !v.published_at) e.published_at = 'Indiquez la date de publication.';
    return e;
  },
  transform: async (v, c, row) => {
    if (v.status === 'publie' && !v.published_at) v.published_at = nowLocal();
    if (!row) v.author_id = c._user.id;
  },
};

const EVENT_STATUS = [['brouillon', 'Brouillon'], ['publie', 'Publié'], ['annule', 'Annulé']];
export const evenements = {
  module: 'evenements', table: 'events', base: '/admin/evenements', label: 'Événements', singular: 'un événement',
  title: (r) => r.title_fr,
  publicUrl: (r) => `/evenements/${r.slug}`,
  list: {
    order: 'starts_at DESC', search: ['title_fr', 'location'],
    filters: [{ name: 'statut', label: 'Statut', options: EVENT_STATUS, where: 'status = ?' }],
    columns: [
      ['Titre', (r) => r.title_fr], ['Début', (r, c) => dt(c, r.starts_at)], ['Lieu', (r) => r.location || '—'],
      ['Statut', (r) => badge(Object.fromEntries(EVENT_STATUS)[r.status], r.status)], ['À la une', (r) => yes(r.is_featured)],
    ],
  },
  defaults: async () => ({ status: 'brouillon' }),
  fields: [
    { name: 'title', label: 'Titre', langs: L2, required: true, max: 220, group: 'Événement' },
    { name: 'slug', label: 'Adresse', type: 'slug', from: 'title_fr', group: 'Événement' },
    { name: 'description', label: 'Description', langs: L2, type: 'richtext', group: 'Événement' },
    { name: 'starts_at', label: 'Début', type: 'datetime', required: true, group: 'Date et lieu' },
    { name: 'ends_at', label: 'Fin', type: 'datetime', group: 'Date et lieu' },
    { name: 'location', label: 'Lieu', max: 200, group: 'Date et lieu' },
    { name: 'lat', label: 'Latitude (carte, facultatif)', type: 'number', group: 'Date et lieu' },
    { name: 'lng', label: 'Longitude (carte, facultatif)', type: 'number', group: 'Date et lieu' },
    { name: 'image', label: 'Image', type: 'image', crop: '16:9', group: 'Publication' },
    { name: 'registration_url', label: 'Lien d\'inscription', type: 'url', max: 255, group: 'Publication' },
    { name: 'status', label: 'Statut', type: 'select', options: EVENT_STATUS, allowEmpty: false, group: 'Publication' },
    { name: 'is_featured', label: 'Mettre en avant sur l\'accueil', type: 'checkbox', group: 'Publication' },
  ],
  validate: orderCheck('starts_at', 'ends_at', 'La fin doit être après le début.'),
};

export const services = {
  module: 'services', table: 'services', base: '/admin/services', label: 'Services', singular: 'un service',
  intro: 'Un service désactivé disparaît du site sans être supprimé : réactivez-le dès que l\'entreprise le propose.',
  title: (r) => r.title_fr,
  publicUrl: (r) => `/services/${r.slug}`,
  deletable: false,
  list: {
    order: 'sort_order, id', perPage: 50,
    columns: [
      ['Service', (r) => html`${icon(r.icon)} ${r.title_fr}`], ['Ordre', (r) => r.sort_order],
      ['Actif', (r) => yes(r.is_active)], ['Sur l\'accueil', (r) => yes(r.show_on_home)],
      ['Délai', (r) => (r.lead_time_fr ? html`${short(r.lead_time_fr, 40)} ${demoTag(r.lead_time_confirmed)}` : '—')],
    ],
  },
  defaults: async () => ({ mode: 'road', icon: 'truck', sort_order: 200, is_active: 0, show_on_home: 1 }),
  fields: [
    { name: 'title', label: 'Nom du service', langs: L3, required: true, max: 150, group: 'Présentation' },
    { name: 'slug', label: 'Adresse', type: 'slug', from: 'title_fr', group: 'Présentation' },
    { name: 'mode', label: 'Famille (méga-menu, proforma)', type: 'select', options: MODE_OPTIONS, allowEmpty: false, group: 'Présentation' },
    { name: 'icon', label: 'Icône', type: 'select', options: ICON_OPTIONS, allowEmpty: false, group: 'Présentation' },
    { name: 'summary', label: 'Résumé', langs: L2, type: 'textarea', rows: 2, max: 400, group: 'Présentation' },
    { name: 'body', label: 'Présentation', langs: L2, type: 'richtext', group: 'Présentation' },
    { name: 'audience', label: 'Pour qui', langs: L2, type: 'lines', group: 'Détails' },
    { name: 'included', label: 'Ce qui est inclus', langs: L2, type: 'lines', group: 'Détails' },
    { name: 'steps', label: 'Comment ça marche (étapes)', langs: L2, type: 'lines', group: 'Détails' },
    { name: 'documents', label: 'Documents à fournir', langs: L2, type: 'lines', group: 'Détails' },
    { name: 'lead_time', label: 'Délais indicatifs', langs: L2, max: 255, group: 'Détails' },
    { name: 'lead_time_confirmed', label: 'Délais confirmés par l\'entreprise', type: 'checkbox', group: 'Détails' },
    { name: 'image', label: 'Image', type: 'image', crop: '16:9', group: 'Affichage' },
    { name: 'sort_order', label: 'Ordre d\'affichage', type: 'number', step: 1, group: 'Affichage' },
    { name: 'is_active', label: 'Service actif (visible sur le site)', type: 'checkbox', group: 'Affichage' },
    { name: 'show_on_home', label: 'Afficher sur l\'accueil', type: 'checkbox', group: 'Affichage' },
  ],
  // Questions fréquentes propres au service
  sections: async (c, r) => {
    const faq = await all(c.db, 'SELECT * FROM service_faq WHERE service_id = ? ORDER BY sort_order, id', r.id);
    const faqForm = (f) => html`
      <form method="post" action="/admin/services/${r.id}/faq" class="faq-item">${csrfInput(c)}
        <input type="hidden" name="faq_id" value="${f?.id || ''}">
        <div class="form-grid">
          <div class="field"><label>Question FR</label><input class="input" name="question_fr" value="${f?.question_fr || ''}" required maxlength="300"></div>
          <div class="field"><label>Question EN</label><input class="input" name="question_en" value="${f?.question_en || ''}" maxlength="300"></div>
          <div class="field"><label>Réponse FR</label><textarea class="textarea" name="answer_fr" rows="3" required>${f?.answer_fr || ''}</textarea></div>
          <div class="field"><label>Réponse EN</label><textarea class="textarea" name="answer_en" rows="3">${f?.answer_en || ''}</textarea></div>
        </div>
        <div class="form-actions">
          <button class="btn btn--primary btn--sm" type="submit" name="op" value="save">${f ? 'Enregistrer' : 'Ajouter la question'}</button>
          ${f ? html`<button class="btn btn--danger btn--sm" type="submit" name="op" value="delete" formnovalidate data-confirm-click="Supprimer cette question ?">Supprimer</button>` : ''}
        </div>
      </form>`;
    return html`<section class="panel mt"><h2>Questions fréquentes du service</h2>${faq.map(faqForm)}<h3>Nouvelle question</h3>${faqForm(null)}</section>`;
  },
  actions: {
    async faq(c, r, data) {
      const id = parseInt(data.get('faq_id'), 10) || 0;
      if (data.get('op') === 'delete' && id) {
        await run(c.db, 'DELETE FROM service_faq WHERE id = ? AND service_id = ?', id, r.id);
      } else {
        const v = ['question_fr', 'question_en', 'answer_fr', 'answer_en'].map((k) => String(data.get(k) || '').trim().slice(0, 3000) || null);
        if (!v[0] || !v[2]) return redirectTo(c, `/admin/services/${r.id}?erreur=${encodeURIComponent('Question et réponse en français obligatoires.')}`);
        if (id) await run(c.db, 'UPDATE service_faq SET question_fr = ?, question_en = ?, answer_fr = ?, answer_en = ? WHERE id = ? AND service_id = ?', ...v, id, r.id);
        else await run(c.db, 'INSERT INTO service_faq (service_id, question_fr, question_en, answer_fr, answer_en, sort_order) VALUES (?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM service_faq WHERE service_id = ?))', r.id, ...v, r.id);
      }
      await logActivity(c, 'update', 'service_faq', r.id, `FAQ du service ${r.title_fr}`);
      return redirectTo(c, `/admin/services/${r.id}?ok=enregistre#faq`);
    },
  },
};

export const temoignages = {
  module: 'temoignages', table: 'testimonials', base: '/admin/temoignages', label: 'Témoignages', singular: 'un témoignage',
  intro: 'Uniquement des témoignages réels. Un témoignage n\'apparaît sur le site que s\'il est validé ET que la personne a donné son accord.',
  title: (r) => r.author_name,
  list: {
    order: 'sort_order, id DESC',
    columns: [
      ['Auteur', (r) => r.author_name], ['Organisation', (r) => r.organization || '—'], ['Extrait', (r) => short(r.content_fr, 60)],
      ['Accord', (r) => yes(r.consent)], ['Publié', (r) => (r.consent && r.is_validated ? badge('En ligne', 'accepte') : badge('Hors ligne', 'archive'))],
    ],
  },
  defaults: async () => ({ sort_order: 0 }),
  fields: [
    { name: 'author_name', label: 'Nom de la personne', required: true, max: 150 },
    { name: 'author_role', label: 'Fonction', max: 150 },
    { name: 'organization', label: 'Organisation', max: 150 },
    { name: 'content', label: 'Témoignage', langs: L2, type: 'textarea', required: true, rows: 4 },
    { name: 'consent', label: 'La personne a donné son accord écrit pour la publication de son nom et de son organisation', type: 'checkbox', wide: true },
    { name: 'is_validated', label: 'Témoignage validé (publié)', type: 'checkbox' },
    { name: 'sort_order', label: 'Ordre', type: 'number', step: 1 },
  ],
  validate: (v) => (v.is_validated && !v.consent ? { is_validated: 'Impossible de publier sans l\'accord de la personne.' } : {}),
};

export const partenaires = {
  module: 'partenaires', table: 'partners', base: '/admin/partenaires', label: 'Partenaires et clients', singular: 'un partenaire',
  intro: 'Aucun logo ne s\'affiche sans l\'autorisation écrite de l\'organisation concernée.',
  title: (r) => r.name,
  list: {
    order: 'sort_order, name',
    columns: [
      ['Nom', (r) => r.name], ['Type', (r) => (r.kind === 'client' ? 'Client' : 'Partenaire')],
      ['Logo', (r) => (r.logo ? html`<img class="thumb" src="/${r.logo}" alt="">` : '—')],
      ['Autorisation', (r) => yes(r.authorization_obtained)], ['Publié', (r) => yes(r.is_published)],
    ],
  },
  defaults: async () => ({ kind: 'partenaire', sort_order: 0 }),
  fields: [
    { name: 'name', label: 'Nom', required: true, max: 150 },
    { name: 'kind', label: 'Type', type: 'select', options: [['partenaire', 'Partenaire'], ['client', 'Client']], allowEmpty: false },
    { name: 'url', label: 'Site web', type: 'url', max: 255 },
    { name: 'logo', label: 'Logo', type: 'image', maxWidth: 600 },
    { name: 'authorization_obtained', label: 'Autorisation écrite obtenue', type: 'checkbox' },
    { name: 'is_published', label: 'Publié', type: 'checkbox' },
    { name: 'sort_order', label: 'Ordre', type: 'number', step: 1 },
  ],
  validate: (v, c, row) => {
    if (!v.is_published) return {};
    if (!v.authorization_obtained) return { is_published: 'Cochez d\'abord « Autorisation écrite obtenue ».' };
    if (!v.logo && !row?.logo) return { logo: 'Ajoutez le logo avant de publier.' };
    return {};
  },
};

export const albums = {
  module: 'medias', table: 'albums', base: '/admin/medias/albums', label: 'Albums de la galerie', singular: 'un album',
  title: (r) => r.title_fr,
  list: { order: 'sort_order, id', columns: [['Album', (r) => r.title_fr], ['Ordre', (r) => r.sort_order], ['Publié', (r) => yes(r.is_published)]] },
  defaults: async () => ({ is_published: 1, sort_order: 0 }),
  fields: [
    { name: 'title', label: 'Titre', langs: L2, required: true, max: 150 },
    { name: 'slug', label: 'Adresse', type: 'slug', from: 'title_fr' },
    { name: 'description', label: 'Description', langs: L2, type: 'textarea', rows: 2, max: 400 },
    { name: 'sort_order', label: 'Ordre', type: 'number', step: 1 },
    { name: 'is_published', label: 'Publié', type: 'checkbox' },
  ],
  beforeDelete: async (c, r) => ((await value(c.db, 'SELECT COUNT(*) FROM media WHERE album_id = ?', r.id)) ? 'Cet album contient des médias : déplacez-les ou supprimez-les d\'abord.' : ''),
};

export const offres = {
  module: 'carrieres', table: 'jobs', base: '/admin/carrieres', label: 'Offres d\'emploi', singular: 'une offre',
  title: (r) => r.title_fr,
  publicUrl: (r) => `/carrieres/${r.slug}`,
  list: {
    order: 'id DESC',
    columns: [
      ['Poste', (r) => r.title_fr], ['Lieu', (r) => r.location], ['Contrat', (r) => r.contract_type],
      ['Date limite', (r, c) => (r.deadline ? c.formatDate(r.deadline) : '—')],
      ['En ligne', (r) => (r.is_published && (!r.deadline || r.deadline >= new Date(Date.now() + 7200000).toISOString().slice(0, 10)) ? badge('Oui', 'accepte') : badge('Non', 'archive'))],
    ],
  },
  defaults: async () => ({ location: 'Goma', contract_type: 'CDI', is_published: 1 }),
  fields: [
    { name: 'title', label: 'Intitulé du poste', langs: L2, required: true, max: 200 },
    { name: 'slug', label: 'Adresse', type: 'slug', from: 'title_fr' },
    { name: 'location', label: 'Lieu', required: true, max: 120 },
    { name: 'contract_type', label: 'Type de contrat', required: true, max: 60, hint: 'CDI, CDD, stage, consultance…' },
    { name: 'deadline', label: 'Date limite de candidature', type: 'date', hint: 'L\'offre disparaît du site le lendemain.' },
    { name: 'description', label: 'Description', langs: L2, type: 'richtext', required: true },
    { name: 'is_published', label: 'Publiée', type: 'checkbox' },
  ],
  beforeDelete: async (c, r) => ((await value(c.db, 'SELECT COUNT(*) FROM applications WHERE job_id = ?', r.id)) ? 'Des candidatures sont liées à cette offre : dépubliez-la plutôt que de la supprimer.' : ''),
};

// ---------------------------------------------------------------------
// Pages et contenus (onglets)
// ---------------------------------------------------------------------
const pagesTabs = (active) => () => html`
<nav class="tabs-nav" aria-label="Sections">
  ${[['textes', 'Textes des pages'], ['chiffres', 'Chiffres clés'], ['flotte', 'Flotte'], ['equipe', 'Équipe'], ['secteurs', 'Secteurs'], ['faq', 'FAQ'], ['ressources', 'Glossaire et restrictions']]
    .map(([k, l]) => html`<a href="/admin/pages/${k}" ${k === active ? raw('aria-current="page"') : ''}>${l}</a>`)}
</nav>`;

export const pagesTextes = {
  module: 'pages', table: 'pages', base: '/admin/pages/textes', label: 'Pages et contenus', singular: 'une page',
  tabs: pagesTabs('textes'),
  intro: 'Textes de la page À propos, mot du gérant, agréments et pages juridiques. Les textes marqués « À valider » sont des textes de départ.',
  title: (r) => r.title_fr,
  noCreate: false,
  list: {
    order: 'slug', perPage: 50,
    columns: [['Page', (r) => r.title_fr], ['Code', (r) => html`<code>${r.slug}</code>`], ['Validation', (r) => (r.needs_validation ? badge('À valider', 'demo') : badge('Validé', 'accepte'))], ['Mise à jour', (r, c) => dt(c, r.updated_at)]],
  },
  fields: [
    { name: 'title', label: 'Titre', langs: L2, required: true, max: 200 },
    { name: 'slug', label: 'Code', type: 'slug', from: 'title_fr', hint: 'Ne modifiez pas le code des pages existantes : le site les retrouve par ce code.' },
    { name: 'body', label: 'Texte', langs: L2, type: 'richtext' },
    { name: 'image', label: 'Photo', type: 'image' },
    { name: 'meta_description', label: 'Description pour Google', langs: L2, type: 'textarea', rows: 2, max: 300 },
    { name: 'needs_validation', label: 'Texte encore à valider (juriste ou direction)', type: 'checkbox' },
  ],
  beforeDelete: async (c, r) => (['confidentialite', 'conditions-generales', 'mot-du-gerant'].includes(r.slug) || r.slug.startsWith('a-propos') ? 'Cette page est utilisée par le site : modifiez-la plutôt que de la supprimer.' : ''),
};

export const pagesChiffres = {
  module: 'pages', table: 'key_figures', base: '/admin/pages/chiffres', label: 'Pages et contenus', singular: 'un chiffre clé',
  tabs: pagesTabs('chiffres'),
  intro: 'Les 4 premiers chiffres actifs s\'affichent sur l\'accueil, animés au défilement. Tant qu\'un chiffre n\'est pas confirmé, il est marqué « Démo » ici.',
  title: (r) => r.label_fr,
  list: { order: 'sort_order', columns: [['Libellé', (r) => html`${r.label_fr} ${demoTag(r.is_confirmed)}`], ['Valeur', (r) => `${r.prefix || ''}${r.value}${r.suffix || ''}`], ['Actif', (r) => yes(r.is_active)]] },
  defaults: async () => ({ is_active: 1, sort_order: 10 }),
  fields: [
    { name: 'label', label: 'Libellé', langs: L3, required: true, max: 120 },
    { name: 'value', label: 'Valeur', type: 'number', min: 0, step: 1, required: true },
    { name: 'prefix', label: 'Avant le nombre', max: 10 }, { name: 'suffix', label: 'Après le nombre (ex. +)', max: 10 },
    { name: 'icon', label: 'Icône', type: 'select', options: ICON_OPTIONS },
    { name: 'sort_order', label: 'Ordre', type: 'number', step: 1 },
    { name: 'is_confirmed', label: 'Valeur confirmée par l\'entreprise', type: 'checkbox' },
    { name: 'is_active', label: 'Affiché', type: 'checkbox' },
  ],
};

export const pagesFlotte = {
  module: 'pages', table: 'fleet', base: '/admin/pages/flotte', label: 'Pages et contenus', singular: 'un type de véhicule',
  tabs: pagesTabs('flotte'), title: (r) => r.type_fr,
  list: { order: 'sort_order', columns: [['Type', (r) => html`${r.type_fr} ${demoTag(r.is_confirmed)}`], ['Capacité', (r) => r.capacity || '—'], ['Nombre', (r) => r.quantity ?? '—']] },
  fields: [
    { name: 'type', label: 'Type de véhicule ou d\'équipement', langs: L2, required: true, max: 150 },
    { name: 'capacity', label: 'Capacité', max: 100 }, { name: 'quantity', label: 'Nombre', type: 'number', step: 1, min: 0 },
    { name: 'image', label: 'Photo réelle', type: 'image', crop: '4:3' },
    { name: 'sort_order', label: 'Ordre', type: 'number', step: 1 },
    { name: 'is_confirmed', label: 'Informations confirmées', type: 'checkbox' },
  ],
};

export const pagesEquipe = {
  module: 'pages', table: 'team_members', base: '/admin/pages/equipe', label: 'Pages et contenus', singular: 'un membre',
  tabs: pagesTabs('equipe'), title: (r) => r.full_name,
  intro: 'Section facultative de la page À propos : elle reste masquée tant qu\'aucun membre n\'est publié.',
  list: { order: 'sort_order', columns: [['Nom', (r) => r.full_name], ['Poste', (r) => r.position_fr], ['Publié', (r) => yes(r.is_published)]] },
  fields: [
    { name: 'full_name', label: 'Nom', required: true, max: 150 }, { name: 'position', label: 'Poste', langs: L2, required: true, max: 150 },
    { name: 'photo', label: 'Photo', type: 'image', crop: '1:1', maxWidth: 600 },
    { name: 'sort_order', label: 'Ordre', type: 'number', step: 1 }, { name: 'is_published', label: 'Publié (avec l\'accord de la personne)', type: 'checkbox' },
  ],
};

export const pagesSecteurs = {
  module: 'pages', table: 'sectors', base: '/admin/pages/secteurs', label: 'Pages et contenus', singular: 'un secteur',
  tabs: pagesTabs('secteurs'), title: (r) => r.name_fr,
  list: { order: 'sort_order', columns: [['Secteur', (r) => html`${icon(r.icon)} ${r.name_fr}`], ['Actif', (r) => yes(r.is_active)]] },
  defaults: async () => ({ is_active: 1, icon: 'parcel' }),
  fields: [
    { name: 'name', label: 'Nom', langs: L2, required: true, max: 120 }, { name: 'slug', label: 'Adresse', type: 'slug', from: 'name_fr' },
    { name: 'icon', label: 'Icône', type: 'select', options: ICON_OPTIONS, allowEmpty: false },
    { name: 'needs', label: 'Besoins typiques', langs: L2, type: 'textarea', rows: 2 }, { name: 'answer', label: 'Notre réponse', langs: L2, type: 'textarea', rows: 2 },
    { name: 'sort_order', label: 'Ordre', type: 'number', step: 1 }, { name: 'is_active', label: 'Affiché', type: 'checkbox' },
  ],
};

const FAQ_THEMES = [['devis', 'Devis et tarifs'], ['delais', 'Délais'], ['douane', 'Douane'], ['assurance', 'Assurance'], ['paiement', 'Paiement'], ['suivi', 'Suivi'], ['litiges', 'Litiges']];
export const pagesFaq = {
  module: 'pages', table: 'faq', base: '/admin/pages/faq', label: 'Pages et contenus', singular: 'une question',
  tabs: pagesTabs('faq'), title: (r) => short(r.question_fr, 60),
  list: { order: 'theme, sort_order', perPage: 50, filters: [{ name: 'theme', label: 'Thème', options: FAQ_THEMES, where: 'theme = ?' }],
    columns: [['Question', (r) => short(r.question_fr)], ['Thème', (r) => Object.fromEntries(FAQ_THEMES)[r.theme]], ['Publié', (r) => yes(r.is_published)]] },
  defaults: async () => ({ is_published: 1, theme: 'devis' }),
  fields: [
    { name: 'theme', label: 'Thème', type: 'select', options: FAQ_THEMES, allowEmpty: false },
    { name: 'question', label: 'Question', langs: L2, required: true, max: 300 }, { name: 'answer', label: 'Réponse', langs: L2, type: 'textarea', required: true, rows: 3 },
    { name: 'sort_order', label: 'Ordre', type: 'number', step: 1 }, { name: 'is_published', label: 'Publiée', type: 'checkbox' },
  ],
};

const RES_KINDS = [['glossaire', 'Glossaire'], ['restriction', 'Marchandise interdite ou restreinte'], ['document_type', 'Document d\'import / export']];
export const pagesRessources = {
  module: 'pages', table: 'resources', base: '/admin/pages/ressources', label: 'Pages et contenus', singular: 'une ressource',
  tabs: pagesTabs('ressources'), title: (r) => r.title_fr,
  intro: 'Contenus de la page Outils. La liste des marchandises interdites est indicative : faites-la valider avant de la considérer comme définitive.',
  list: { order: 'kind, sort_order, title_fr', perPage: 50, filters: [{ name: 'type', label: 'Type', options: RES_KINDS, where: 'kind = ?' }],
    columns: [['Titre', (r) => r.title_fr], ['Type', (r) => Object.fromEntries(RES_KINDS)[r.kind]], ['Niveau', (r) => r.level || '—'], ['Publié', (r) => yes(r.is_published)]] },
  defaults: async () => ({ is_published: 1, kind: 'glossaire' }),
  fields: [
    { name: 'kind', label: 'Type', type: 'select', options: RES_KINDS, allowEmpty: false },
    { name: 'title', label: 'Titre ou terme', langs: L2, required: true, max: 200 }, { name: 'body', label: 'Explication', langs: L2, type: 'textarea', rows: 3 },
    { name: 'level', label: 'Niveau (restrictions)', type: 'select', options: [['interdit', 'Interdit'], ['restreint', 'Sous conditions']] },
    { name: 'sort_order', label: 'Ordre', type: 'number', step: 1 }, { name: 'is_published', label: 'Publié', type: 'checkbox' },
  ],
};

export const PAGES_SUBS = { textes: pagesTextes, chiffres: pagesChiffres, flotte: pagesFlotte, equipe: pagesEquipe, secteurs: pagesSecteurs, faq: pagesFaq, ressources: pagesRessources };

// ---------------------------------------------------------------------
// Corridors (avec les points du tracé)
// ---------------------------------------------------------------------
export const corridors = {
  module: 'corridors', table: 'corridors', base: '/admin/corridors', label: 'Corridors', singular: 'un corridor',
  intro: 'Chaque corridor apparaît sur la carte de l\'accueil et de la page Corridors. Les délais non confirmés sont marqués « Démo ».',
  title: (r) => r.name_fr,
  publicUrl: () => '/corridors',
  list: { order: 'sort_order', columns: [['Corridor', (r) => html`${r.name_fr} ${demoTag(r.is_confirmed)}`], ['Zone', (r) => r.zone], ['Délai', (r) => r.lead_time_fr || '—'], ['Actif', (r) => yes(r.is_active)]] },
  defaults: async () => ({ is_active: 1, line_style: 'solid', zone: 'interieur', modes: 'road' }),
  fields: [
    { name: 'name', label: 'Nom', langs: L2, required: true, max: 150 }, { name: 'slug', label: 'Code', type: 'slug', from: 'name_fr' },
    { name: 'zone', label: 'Zone', type: 'select', options: [['nord', 'Nord'], ['central', 'Central'], ['lacustre', 'Lacustre'], ['interieur', 'Intérieur'], ['ouest', 'Ouest'], ['sud', 'Sud']], allowEmpty: false },
    { name: 'modes', label: 'Modes (codes séparés par des virgules)', max: 100, hint: 'road, air, sea, lake, river, rail', required: true },
    { name: 'border_posts', label: 'Postes frontaliers', max: 255 },
    { name: 'lead_time', label: 'Délai indicatif', langs: L2, max: 150 },
    { name: 'remarks', label: 'Remarques', langs: L2, type: 'textarea', rows: 2 },
    { name: 'line_style', label: 'Tracé sur la carte', type: 'select', options: [['solid', 'Route (trait plein)'], ['water', 'Lac (tirets bleus)'], ['dashed', 'Connexion (pointillés gris)']], allowEmpty: false },
    { name: 'sort_order', label: 'Ordre', type: 'number', step: 1 },
    { name: 'is_confirmed', label: 'Informations confirmées par l\'entreprise', type: 'checkbox' },
    { name: 'is_active', label: 'Affiché', type: 'checkbox' },
  ],
  validate: (v) => (v.modes && !v.modes.split(',').every((m) => MODE_OPTIONS.some(([k]) => k === m.trim())) ? { modes: 'Codes acceptés : road, air, sea, lake, river, rail.' } : {}),
  sections: async (c, r) => {
    const pts = await all(c.db, 'SELECT * FROM corridor_points WHERE corridor_id = ? ORDER BY sort_order, id', r.id);
    const text = pts.map((p) => [p.name, p.country, p.x, p.y, p.is_border, p.is_hub].join(' ; ')).join('\n');
    return html`<section class="panel mt" id="points">
      <h2>Points du tracé</h2>
      <p class="hint">Une ligne par point, dans l'ordre du trajet : <code>Nom ; pays (2 lettres) ; x ; y ; poste frontalier (1/0) ; ville principale (1/0)</code>.
        Repères sur la carte (0 à 800 en largeur, 0 à 500 en hauteur) : Goma 480 ; 250, Kampala 600 ; 150, Mombasa 770 ; 280, Kinshasa 100 ; 305.</p>
      <form method="post" action="/admin/corridors/${r.id}/points">${csrfInput(c)}
        <textarea class="textarea textarea--code" name="points" rows="${Math.max(4, pts.length + 1)}">${text}</textarea>
        <div class="form-actions"><button class="btn btn--primary btn--sm" type="submit">Enregistrer les points</button><a class="btn btn--ghost btn--sm" href="/corridors" target="_blank">Voir la carte</a></div>
      </form></section>`;
  },
  actions: {
    async points(c, r, data) {
      const rows = [];
      for (const [i, line] of String(data.get('points') || '').split(/\r?\n/).entries()) {
        if (!line.trim()) continue;
        const p = line.split(';').map((s) => s.trim());
        const [name, country, x, y] = p;
        if (!name || !/^[A-Za-z]{2}$/.test(country || '') || !/^\d{1,3}$/.test(x || '') || !/^\d{1,3}$/.test(y || '') || +x > 800 || +y > 500) {
          return redirectTo(c, `/admin/corridors/${r.id}?erreur=${encodeURIComponent(`Ligne ${i + 1} invalide : « ${line.slice(0, 60)} ».`)}`);
        }
        rows.push([name.slice(0, 100), country.toUpperCase(), +x, +y, p[4] === '1' ? 1 : 0, p[5] === '1' ? 1 : 0, rows.length + 1]);
      }
      if (rows.length < 2) return redirectTo(c, `/admin/corridors/${r.id}?erreur=${encodeURIComponent('Un tracé a besoin d\'au moins 2 points.')}`);
      await c.db.batch([
        c.db.prepare('DELETE FROM corridor_points WHERE corridor_id = ?').bind(r.id),
        ...rows.map((p) => c.db.prepare('INSERT INTO corridor_points (corridor_id, name, country, x, y, is_border, is_hub, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(r.id, ...p)),
      ]);
      await logActivity(c, 'update', 'corridor_points', r.id, `Tracé du corridor ${r.name_fr} (${rows.length} points)`);
      return redirectTo(c, `/admin/corridors/${r.id}?ok=enregistre#points`);
    },
  },
};
