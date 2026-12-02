/**
 * Demande de devis en 5 étapes.
 *
 * Sans JavaScript : toutes les étapes s'affichent l'une sous l'autre, un seul bouton d'envoi.
 * Avec JavaScript (forms.js) : une étape à la fois, barre de progression, validation
 * à chaque étape, sauvegarde automatique dans le navigateur en cas de coupure.
 * Le serveur revalide tout : le navigateur n'est jamais cru sur parole.
 */
import { html, raw } from '../lib/html.js';
import { all, one, run, nextReference } from '../lib/db.js';
import { icon, modeLabel, MODES, normalizePhone, waLink, phoneDisplay, telHref } from '../lib/util.js';
import { verifyForm, rateLimited, sign } from '../lib/security.js';
import { checkUpload, storeUpload, filesEnabled } from '../lib/files.js';
import { sendLater } from '../lib/mail.js';
import { layout, formFields } from '../views/layout.js';
import { pageHead } from '../views/components.js';
import { makeT } from '../lib/i18n.js';

const QUOTE_MODES = ['road', 'air', 'sea', 'lake', 'river'];
const CATEGORIES = ['generale', 'perissable', 'fragile', 'dangereuse', 'vehicule', 'demenagement', 'conteneur'];
const CONTAINERS = ['', '20', '40', '40hc', 'reefer'];
const EXTRAS = ['dedouanement', 'assurance', 'entreposage', 'emballage', 'livraison'];
const REPLY = ['whatsapp', 'appel', 'email'];
const INCOTERMS = ['EXW', 'FCA', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP', 'FAS', 'FOB', 'CFR', 'CIF'];
const COUNTRIES = ['RDC', 'Ouganda', 'Rwanda', 'Kenya', 'Tanzanie', 'Burundi', 'Soudan du Sud', 'Zambie', 'Afrique du Sud', 'Émirats arabes unis', 'Chine', 'Inde', 'Turquie', 'Belgique', 'France'];

const num = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Volume (m³) et poids taxable (kg) selon le premier mode choisi. */
export function computeChargeable(c, v) {
  const qty = Math.max(1, Math.round(num(v.packages_count) || 1));
  const l = num(v.length_cm), w = num(v.width_cm), h = num(v.height_cm);
  let m3 = num(v.volume_m3);
  if (!m3 && l && w && h) m3 = (l * w * h / 1e6) * qty;
  const kg = num(v.weight_kg);
  const mode = (v.modes || [])[0] || 'road';
  const coefAir = num(c.setting('vol_coef_air')) || 6000;
  const coefRoad = num(c.setting('vol_coef_road')) || 333;
  const coefSea = num(c.setting('vol_coef_sea')) || 1000;
  const volKg = m3 ? (mode === 'air' ? m3 * 1e6 / coefAir : mode === 'sea' ? m3 * coefSea : m3 * coefRoad) : 0;
  const chargeable = Math.max(kg || 0, volKg) || null;
  return { m3: m3 ? Math.round(m3 * 1000) / 1000 : null, kg, chargeable: chargeable ? Math.round(chargeable * 100) / 100 : null, mode };
}

/** Estimation indicative en USD si la grille est activée et qu'un tarif correspond au trajet. */
async function estimate(c, v, calc) {
  if (c.setting('tariff_estimate_enabled') !== '1' || !calc.chargeable) return null;
  const tariff = await one(c.db,
    `SELECT * FROM tariffs WHERE is_active = 1 AND mode = ? AND lower(origin) = lower(?) AND lower(destination) = lower(?)`,
    calc.mode, v.origin_city || '', v.dest_city || '');
  if (!tariff) return null;
  const byKg = tariff.price_per_kg ? calc.chargeable * tariff.price_per_kg : 0;
  const byM3 = tariff.price_per_m3 && calc.m3 ? calc.m3 * tariff.price_per_m3 : 0;
  const total = Math.max(byKg, byM3, tariff.minimum_charge || 0);
  return total ? Math.round(total) : null;
}

/** Lit et nettoie les champs envoyés. */
function readValues(data) {
  const s = (k, max = 200) => String(data.get(k) ?? '').trim().slice(0, max);
  return {
    modes: data.getAll('modes').map(String).filter((m) => QUOTE_MODES.includes(m)),
    origin_city: s('origin_city', 100), origin_country: s('origin_country', 80),
    dest_city: s('dest_city', 100), dest_country: s('dest_country', 80),
    pickup_date: s('pickup_date', 10),
    goods_nature: s('goods_nature', 255), category: s('category', 30),
    packages_count: s('packages_count', 10), container_type: s('container_type', 10),
    weight_kg: s('weight_kg', 15), length_cm: s('length_cm', 10), width_cm: s('width_cm', 10), height_cm: s('height_cm', 10),
    volume_m3: s('volume_m3', 15), declared_value: s('declared_value', 20), declared_currency: s('declared_currency', 3) || 'USD',
    incoterm: s('incoterm', 3),
    extras: data.getAll('extras').map(String).filter((x) => EXTRAS.includes(x)),
    contact_name: s('contact_name', 150), organization: s('organization', 150),
    phone: s('phone', 30), email: s('email', 190).toLowerCase(), reply_pref: s('reply_pref', 10),
    message: s('message', 3000), depart: s('depart', 10),
  };
}

/** Validation serveur. Renvoie { champ: clé d'erreur }. */
function validate(v) {
  const e = {};
  if (!v.modes.length) e.modes = 'err_mode';
  for (const k of ['origin_city', 'origin_country', 'dest_city', 'dest_country', 'goods_nature', 'contact_name']) if (!v[k]) e[k] = 'err_required';
  if (!CATEGORIES.includes(v.category)) e.category = 'err_required';
  if (v.pickup_date && !/^\d{4}-\d{2}-\d{2}$/.test(v.pickup_date)) e.pickup_date = 'err_date';
  if (!num(v.weight_kg) && !num(v.volume_m3) && !(num(v.length_cm) && num(v.width_cm) && num(v.height_cm))) e.weight_kg = 'err_size_needed';
  if (!normalizePhone(v.phone)) e.phone = 'err_phone';
  if (v.email && !/^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(v.email)) e.email = 'err_email';
  if (!REPLY.includes(v.reply_pref)) e.reply_pref = 'err_required';
  if (v.reply_pref === 'email' && !v.email) e.email = 'err_email_needed';
  if (v.incoterm && !INCOTERMS.includes(v.incoterm)) e.incoterm = 'err_required';
  if (v.container_type && !CONTAINERS.includes(v.container_type)) e.container_type = 'err_required';
  return e;
}

// ---------------------------------------------------------------------
// Affichage du formulaire
// ---------------------------------------------------------------------

/** Onglets « Demande rapide » / « Demande détaillée » (liens : fonctionnent sans JavaScript). */
function requestChoice(c, active) {
  const { t } = c;
  const keep = new URLSearchParams();
  for (const k of ['mode', 'from', 'to', 'depart']) if (c.url.searchParams.get(k)) keep.set(k, c.url.searchParams.get(k));
  const quickUrl = '/proforma' + (keep.toString() ? '?' + keep.toString() : '');
  keep.set('type', 'detaillee');
  return html`
  <h2 class="h3 request-choice__title">${t('proforma_choice')}</h2>
  <nav class="request-choice" aria-label="${t('proforma_choice')}">
    <a href="${quickUrl}" ${active === 'rapide' ? raw('aria-current="page"') : ''}>
      ${icon('file')}<span><strong>${t('quick_tab')}</strong><small>${t('quick_tab_text')}</small></span>
    </a>
    <a href="/proforma?${keep.toString()}" ${active === 'detaillee' ? raw('aria-current="page"') : ''}>
      ${icon('calculator')}<span><strong>${t('detailed_tab')}</strong><small>${t('detailed_tab_text')}</small></span>
    </a>
  </nav>`;
}

export async function quotePage(c, state = {}) {
  const q = c.url.searchParams;
  // Demande rapide par défaut ; détaillée sur choix, ou après une erreur dans le formulaire détaillé
  const type = state.type || (state.values ? 'detaillee' : q.get('type') === 'detaillee' ? 'detaillee' : 'rapide');
  if (type === 'rapide') return quickPage(c, state);
  const { t } = c;
  const v = state.values || {
    modes: MODES[q.get('mode')] && QUOTE_MODES.includes(q.get('mode')) ? [q.get('mode')] : [],
    origin_city: (q.get('from') || '').slice(0, 100), dest_city: (q.get('to') || '').slice(0, 100),
    dest_country: q.get('to') ? '' : '', depart: /^\d+$/.test(q.get('depart') || '') ? q.get('depart') : '',
    extras: q.get('mode') === 'customs' ? ['dedouanement'] : q.get('mode') === 'warehouse' ? ['entreposage'] : [],
    declared_currency: 'USD', reply_pref: 'whatsapp',
  };
  const err = state.errors || {};
  const departure = v.depart ? await one(c.db, 'SELECT * FROM departures WHERE id = ? AND is_published = 1', v.depart) : null;
  const tariffs = c.setting('tariff_estimate_enabled') === '1'
    ? await all(c.db, 'SELECT mode, origin, destination, price_per_kg, price_per_m3, minimum_charge FROM tariffs WHERE is_active = 1') : [];
  const val = (k) => v[k] ?? '';
  const invalid = (k) => (err[k] ? raw(`aria-invalid="true" aria-describedby="e-${k}"`) : '');
  const errMsg = (k) => (err[k] ? html`<span class="field__error" id="e-${k}">${t(err[k])}</span>` : '');
  const req = html`<span class="req" aria-hidden="true">*</span>`;
  const input = (name, label, attrs = '', required = false, hint = '') => html`
    <div class="field">
      <label for="f-${name}">${label}${required ? req : ''}</label>
      <input class="input" id="f-${name}" name="${name}" value="${val(name)}" ${raw(attrs)} ${required ? raw('required') : ''} ${invalid(name)}>
      ${hint ? html`<span class="hint">${hint}</span>` : ''}${errMsg(name)}
    </div>`;
  const fileOk = filesEnabled(c.env);

  const steps = [
    ['step_mode', 'truck'], ['step_route', 'route'], ['step_goods', 'parcel'], ['step_services', 'shield'], ['step_contact', 'users'],
  ];

  const body = html`
${pageHead(t('nav_quote'), t('quote_lead'))}
<section class="section">
  <div class="wrap quote">
    ${requestChoice(c, 'detaillee')}
    ${Object.keys(err).length ? html`<div class="notice notice--error" role="alert" tabindex="-1" data-focus>${icon('alert')} ${t('form_has_errors')}${state.fileError ? html`<br>${t(state.fileError)}` : ''}</div>` : ''}
    ${state.formError ? html`<div class="notice notice--error" role="alert">${icon('alert')} ${t(state.formError)}</div>` : ''}
    <div class="notice notice--ok draft-notice" data-draft-notice hidden>
      ${icon('check')} ${t('draft_restored')} <button type="button" class="link-btn" data-draft-clear>${t('draft_clear')}</button>
    </div>

    <ol class="stepper" data-stepper aria-label="${t('progress')}">
      ${steps.map(([k, ic], i) => html`<li data-stepper-item="${i}">${icon(ic)}<span>${t(k)}</span></li>`)}
    </ol>
    <div class="progress" aria-hidden="true"><div class="progress__bar" data-progress></div></div>

    <form class="quote-form" action="/proforma" method="post" enctype="multipart/form-data" data-quote-form data-draft-key="gct-devis" novalidate
          data-coef-air="${c.setting('vol_coef_air', '6000')}" data-coef-road="${c.setting('vol_coef_road', '333')}" data-coef-sea="${c.setting('vol_coef_sea', '1000')}" data-usd-cdf="${c.setting('usd_cdf_rate', '0')}">
      ${await formFields(c, 'quote')}
      <input type="hidden" name="request_type" value="detaillee">
      <input type="hidden" name="depart" value="${val('depart')}">

      <!-- Étape 1 : mode -->
      <fieldset class="quote-step" data-step="0" aria-describedby="${err.modes ? 'e-modes' : ''}">
        <legend>${t('step_mode')}</legend>
        <p class="muted">${t('step_mode_help')}</p>
        ${departure ? html`<p class="notice">${icon('calendar')} ${t('booking_for')} <strong>${departure.origin} → ${departure.destination}</strong>, ${c.formatDate(departure.departure_at, true)}</p>` : ''}
        <div class="mode-cards" data-required-group="modes">
          ${QUOTE_MODES.map((m) => html`
          <label class="mode-card">
            <input type="checkbox" name="modes" value="${m}" ${(v.modes || []).includes(m) ? raw('checked') : ''}>
            <span class="mode-card__box">${icon(MODES[m][0])}<span>${modeLabel(c, m)}</span></span>
          </label>`)}
        </div>
        ${errMsg('modes')}
        <span class="field__error" data-error-for="modes" hidden>${t('err_mode')}</span>
      </fieldset>

      <!-- Étape 2 : trajet -->
      <fieldset class="quote-step" data-step="1">
        <legend>${t('step_route')}</legend>
        <datalist id="countries">${COUNTRIES.map((x) => html`<option value="${x}">`)}</datalist>
        <div class="form-grid">
          ${input('origin_city', t('origin_city'), 'type="text" autocomplete="off" maxlength="100"', true)}
          ${input('origin_country', t('origin_country'), 'type="text" list="countries" autocomplete="off" maxlength="80"', true)}
          ${input('dest_city', t('dest_city'), 'type="text" autocomplete="off" maxlength="100"', true)}
          ${input('dest_country', t('dest_country'), 'type="text" list="countries" autocomplete="off" maxlength="80"', true)}
          ${input('pickup_date', t('pickup_date'), `type="date" min="${new Date(Date.now() + 7200000).toISOString().slice(0, 10)}"`)}
        </div>
      </fieldset>

      <!-- Étape 3 : marchandise -->
      <fieldset class="quote-step" data-step="2">
        <legend>${t('step_goods')}</legend>
        <div class="form-grid">
          <div class="field field--wide">
            <label for="f-goods_nature">${t('goods_nature')}${req}</label>
            <input class="input" id="f-goods_nature" name="goods_nature" value="${val('goods_nature')}" type="text" maxlength="255" required placeholder="${t('goods_nature_ph')}" ${invalid('goods_nature')}>
            ${errMsg('goods_nature')}
          </div>
          <div class="field">
            <label for="f-category">${t('category')}${req}</label>
            <select class="select" id="f-category" name="category" required ${invalid('category')}>
              <option value="">${t('choose')}</option>
              ${CATEGORIES.map((k) => html`<option value="${k}" ${val('category') === k ? raw('selected') : ''}>${t('cat_' + k)}</option>`)}
            </select>${errMsg('category')}
          </div>
          ${input('packages_count', t('packages_count'), 'type="number" min="1" step="1" inputmode="numeric"')}
          <div class="field">
            <label for="f-container_type">${t('container_type')}</label>
            <select class="select" id="f-container_type" name="container_type">
              ${CONTAINERS.map((k) => html`<option value="${k}" ${val('container_type') === k ? raw('selected') : ''}>${k ? t('ctn_' + k) : t('ctn_none')}</option>`)}
            </select>
          </div>
          ${input('weight_kg', t('weight_kg'), 'type="number" min="0" step="any" inputmode="decimal"', false, t('weight_hint'))}
        </div>
        <div class="field mt-1">
          <span class="label">${t('dimensions_per_package')}</span>
          <div class="dims">
            <input class="input" name="length_cm" value="${val('length_cm')}" type="number" min="0" step="any" inputmode="decimal" aria-label="${t('length_cm')}" placeholder="L">
            <span aria-hidden="true">×</span>
            <input class="input" name="width_cm" value="${val('width_cm')}" type="number" min="0" step="any" inputmode="decimal" aria-label="${t('width_cm')}" placeholder="l">
            <span aria-hidden="true">×</span>
            <input class="input" name="height_cm" value="${val('height_cm')}" type="number" min="0" step="any" inputmode="decimal" aria-label="${t('height_cm')}" placeholder="H">
            <span>cm</span>
          </div>
        </div>
        <div class="form-grid mt-1">
          ${input('volume_m3', t('volume_m3'), 'type="number" min="0" step="any" inputmode="decimal"', false, t('volume_hint'))}
          <div class="field">
            <label for="f-declared_value">${t('declared_value')}</label>
            <div class="input-group">
              <input class="input" id="f-declared_value" name="declared_value" value="${val('declared_value')}" type="number" min="0" step="any" inputmode="decimal">
              <select class="select" name="declared_currency" aria-label="${t('currency')}">
                ${['USD', 'CDF', 'EUR'].map((cur) => html`<option ${val('declared_currency') === cur ? raw('selected') : ''}>${cur}</option>`)}
              </select>
            </div>
            <span class="hint">${t('optional')}</span>
          </div>
          <div class="field">
            <label for="f-incoterm">Incoterm</label>
            <select class="select" id="f-incoterm" name="incoterm" data-inco-select aria-describedby="inco-help">
              <option value="">${t('inco_unknown')}</option>
              ${INCOTERMS.map((k) => html`<option value="${k}" data-help="${t('inco_help_' + k)}" ${val('incoterm') === k ? raw('selected') : ''}>${k}</option>`)}
            </select>
            <span class="hint" id="inco-help" data-inco-help>${t('inco_help_default')} <a href="/outils#incoterms" target="_blank">${t('inco_guide')}</a></span>
          </div>
        </div>
        ${errMsg('weight_kg')}
        <span class="field__error" data-error-for="size" hidden>${t('err_size_needed')}</span>
        <div class="calc-live" data-calc-live hidden aria-live="polite">
          <div><span>${t('volume')}</span><strong data-live="m3">—</strong></div>
          <div><span>${t('chargeable_weight')}</span><strong data-live="kg">—</strong></div>
          ${tariffs.length ? html`<div data-live-estimate hidden><span>${t('estimate')}</span><strong data-live="usd">—</strong><small data-live="cdf"></small><small>${t('estimate_disclaimer')}</small></div>` : ''}
        </div>
        ${tariffs.length ? raw(`<script type="application/json" id="tariffs-data" nonce="${c.nonce}">${JSON.stringify(tariffs).replace(/</g, '\\u003c')}</script>`) : ''}
      </fieldset>

      <!-- Étape 4 : services additionnels -->
      <fieldset class="quote-step" data-step="3">
        <legend>${t('step_services')}</legend>
        <p class="muted">${t('step_services_help')}</p>
        <div class="check-cards">
          ${EXTRAS.map((x) => html`
          <label class="check-card"><input type="checkbox" name="extras" value="${x}" ${(v.extras || []).includes(x) ? raw('checked') : ''}><span><strong>${t('extra_' + x)}</strong><small>${t('extra_' + x + '_help')}</small></span></label>`)}
        </div>
      </fieldset>

      <!-- Étape 5 : coordonnées -->
      <fieldset class="quote-step" data-step="4">
        <legend>${t('step_contact')}</legend>
        <div class="form-grid">
          ${input('contact_name', t('full_name'), 'type="text" autocomplete="name" maxlength="150"', true)}
          ${input('organization', t('organization'), 'type="text" autocomplete="organization" maxlength="150"')}
          ${input('phone', t('phone'), 'type="tel" autocomplete="tel" inputmode="tel" maxlength="30" placeholder="+243 8XX XXX XXX" data-phone', true, t('phone_hint'))}
          ${input('email', t('email_label'), 'type="email" autocomplete="email" maxlength="190"')}
        </div>
        <fieldset class="radio-row">
          <legend class="label">${t('reply_pref')}${req}</legend>
          ${REPLY.map((r) => html`<label class="radio-pill"><input type="radio" name="reply_pref" value="${r}" ${val('reply_pref') === r ? raw('checked') : ''} required><span>${icon(r === 'whatsapp' ? 'whatsapp' : r === 'appel' ? 'phone' : 'mail')}${t('reply_' + r)}</span></label>`)}
          ${errMsg('reply_pref')}
        </fieldset>
        <div class="field mt-1">
          <label for="f-message">${t('message')}</label>
          <textarea class="textarea" id="f-message" name="message" maxlength="3000" placeholder="${t('message_ph')}">${val('message')}</textarea>
        </div>
        ${fileOk ? html`
        <div class="field mt-1">
          <label for="f-attachment">${t('attachment')}</label>
          <input class="input input--file" id="f-attachment" name="attachment" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" data-max-size="5242880" data-type-error="${t('err_file_type')}" data-size-error="${t('err_file_big')}">
          <span class="hint">${t('attachment_hint')}</span>
          ${state.values ? html`<span class="hint">${t('attachment_reselect')}</span>` : ''}
        </div>` : html`<p class="notice mt-1">${icon('info')} ${t('attachment_by_whatsapp')}</p>`}
        <p class="muted mt-1"><small>${t('privacy_note')} <a href="/confidentialite">${t('nav_privacy')}</a></small></p>
      </fieldset>

      <div class="quote-nav" data-quote-nav>
        <button class="btn btn--ghost" type="button" data-prev hidden>${t('previous')}</button>
        <button class="btn btn--primary" type="button" data-next hidden>${t('next')}${icon('arrow-right')}</button>
        <button class="btn btn--primary" type="submit" data-submit>${icon('check')}${t('send_request')}</button>
      </div>
    </form>
    <p class="muted center mt-2">${t('prefer_direct')} <a href="${waLink(c, t('whatsapp_default_msg'))}" rel="noopener" target="_blank">WhatsApp</a> · <a href="${telHref(c.setting('phone_1'))}">${phoneDisplay(c.setting('phone_1'))}</a></p>
  </div>
</section>`;
  const page = await layout(c, { title: t('nav_quote'), description: t('quote_lead'), breadcrumbs: [[t('nav_quote'), null]], scripts: ['assets/js/forms.js'] }, body);
  if (state.status) page.status = state.status;
  return page;
}

// ---------------------------------------------------------------------
// Traitement de l'envoi
// ---------------------------------------------------------------------

export async function quoteSubmit(c) {
  const { t } = c;
  const data = await c.request.formData();
  if (data.get('request_type') === 'rapide') return quickSubmit(c, data);
  const values = readValues(data);
  const check = await verifyForm(c.env.APP_SECRET, 'quote', data, c.request);
  if (check) return quotePage(c, { values, errors: {}, formError: check === 'expired' ? 'form_error_expired' : 'form_error_spam', status: 400 });
  // Deux compteurs : tentatives (freine les robots) et demandes réellement enregistrées
  if (await rateLimited(c.db, c.ip, 'quote_try', 20, 3600)) return quotePage(c, { values, errors: {}, formError: 'form_error_rate', status: 429 });

  const errors = validate(values);
  let upload = null;
  let fileError = '';
  if (filesEnabled(c.env)) {
    upload = await checkUpload(data.get('attachment'), ['pdf', 'jpg', 'png', 'webp']);
    if (upload.error) fileError = upload.error === 'too_big' ? 'err_file_big' : 'err_file_type';
  }
  if (Object.keys(errors).length || fileError) {
    if (fileError) errors.attachment = fileError;
    return quotePage(c, { values, errors, fileError, status: 422 });
  }

  if (await rateLimited(c.db, c.ip, 'quote', 5, 3600)) return quotePage(c, { values, errors: {}, formError: 'form_error_rate', status: 429 });
  const calc = computeChargeable(c, values);
  const est = await estimate(c, values, calc);
  const phone = normalizePhone(values.phone);
  const dims = [values.length_cm, values.width_cm, values.height_cm].every(num) ? `${values.length_cm} × ${values.width_cm} × ${values.height_cm} cm` : null;
  let message = values.message;
  if (values.depart) {
    const d = await one(c.db, 'SELECT * FROM departures WHERE id = ?', values.depart);
    if (d) message = `[Réservation départ n° ${d.id} : ${d.origin} → ${d.destination}, ${d.departure_at}]\n${message}`.trim();
  }
  const ref = await nextReference(c.db, 'quote', 'PRO', 4);

  const res = await run(c.db,
    `INSERT INTO quotes (reference, modes, origin_city, origin_country, dest_city, dest_country, pickup_date, goods_nature, category,
       packages_count, container_type, weight_kg, volume_m3, dimensions, chargeable_kg, declared_value, declared_currency, incoterm,
       extra_services, contact_name, organization, phone, email, reply_pref, message, estimate_usd, lang, ip)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ref, values.modes.join(','), values.origin_city, values.origin_country, values.dest_city, values.dest_country,
    values.pickup_date || null, values.goods_nature, values.category, num(values.packages_count), values.container_type || null,
    calc.kg, calc.m3, dims, calc.chargeable, num(values.declared_value), values.declared_value ? values.declared_currency : null,
    values.incoterm || null, values.extras.join(',') || null, values.contact_name, values.organization || null, phone,
    values.email || null, values.reply_pref, message || null, est, c.lang, c.ip);
  const quoteId = res.meta.last_row_id;

  if (upload?.ok) {
    const key = await storeUpload(c.env, `devis/${ref}`, upload);
    await run(c.db, 'INSERT INTO quote_files (quote_id, stored_name, original_name, mime, size_bytes) VALUES (?, ?, ?, ?, ?)',
      quoteId, key, String(upload.file.name || 'piece-jointe').slice(0, 255), upload.type.mime, upload.file.size);
  }

  // E-mails en arrière-plan : notification interne + accusé de réception au client
  const summary = quoteSummary(c, ref, values, calc, est, { lang: 'fr' });
  sendLater(c, {
    to: c.setting('mail_to', c.setting('email')),
    subject: `Nouvelle demande de proforma ${ref} : ${values.origin_city} → ${values.dest_city}`,
    text: `${summary}\n\nContact : ${values.contact_name}${values.organization ? ' (' + values.organization + ')' : ''}\nTéléphone : ${phone}\nE-mail : ${values.email || '-'}\nRéponse souhaitée : ${values.reply_pref}\n\nMessage :\n${message || '-'}${upload?.ok ? '\n\nUne pièce jointe est disponible dans l\'admin.' : ''}`,
    replyTo: values.email || undefined,
  });
  if (values.email) {
    sendLater(c, {
      to: values.email,
      subject: `${t('ack_subject')} ${ref}`,
      text: `${t('ack_hello', { name: values.contact_name })}\n\n${t('ack_body', { ref })}\n\n${quoteSummary(c, ref, values, calc, est)}\n\n${t('ack_contact')}\n${phoneDisplay(c.setting('phone_1'))} · WhatsApp ${phoneDisplay(c.setting('whatsapp'))}\n${c.setting('email')}\n\n${t('bank_warning')}\n\n${c.setting('site_name')}`,
    });
  }

  const sig = (await sign(c.env.APP_SECRET, `quote|${ref}`)).slice(0, 24);
  return Response.redirect(`${c.url.origin}/proforma/merci?ref=${ref}&k=${sig}`, 303);
}

/** Résumé texte d'une demande (e-mails, WhatsApp). */
function quoteSummary(c, ref, v, calc, est, opts = {}) {
  const t = opts.lang ? makeT(opts.lang) : c.t;
  if (v.request_type === 'rapide') {
    return [
      `${t('request_number')} : ${ref} (${t('quick_tab')})`,
      v.origin_city ? `${t('quick_from')} : ${v.origin_city}` : '',
      `${t('quick_to')} : ${v.dest_city}`,
      v.quantity_text ? `${t('quick_qty')} : ${v.quantity_text}` : '',
      `${t('quick_what')}\n${v.message || v.goods_nature}`,
    ].filter(Boolean).join('\n');
  }
  const lines = [
    `${t('request_number')} : ${ref}`,
    `${t('quote_mode')} : ${v.modes.map((m) => t(MODES[m][1])).join(', ')}`,
    `${t('route')} : ${v.origin_city} (${v.origin_country}) → ${v.dest_city} (${v.dest_country})`,
    v.pickup_date ? `${t('pickup_date')} : ${v.pickup_date}` : '',
    `${t('goods')} : ${v.goods_nature} (${t('cat_' + v.category)})`,
    v.packages_count ? `${t('packages_count')} : ${v.packages_count}` : '',
    calc.kg ? `${t('weight_kg')} : ${calc.kg}` : '',
    calc.m3 ? `${t('volume')} : ${calc.m3} m³` : '',
    calc.chargeable ? `${t('chargeable_weight')} : ${calc.chargeable} kg` : '',
    v.incoterm ? `Incoterm : ${v.incoterm}` : '',
    v.extras.length ? `${t('step_services')} : ${v.extras.map((x) => t('extra_' + x)).join(', ')}` : '',
    est ? `${t('estimate')} : ${est} USD (${t('estimate_disclaimer')})` : '',
  ];
  return lines.filter(Boolean).join('\n');
}

/** Page de confirmation : protégée par une signature pour qu'on ne puisse pas lire les demandes des autres. */
export async function quoteThanks(c) {
  const { t } = c;
  const ref = c.url.searchParams.get('ref') || '';
  const k = c.url.searchParams.get('k') || '';
  const expected = /^(DEV|PRO)-\d{4}-\d{4,}$/.test(ref) ? (await sign(c.env.APP_SECRET, `quote|${ref}`)).slice(0, 24) : null;
  const quote = expected && expected === k ? await one(c.db, 'SELECT * FROM quotes WHERE reference = ?', ref) : null;
  if (!quote) return Response.redirect(c.url.origin + '/proforma', 303);

  const v = { ...quote, modes: quote.modes.split(','), extras: (quote.extra_services || '').split(',').filter(Boolean) };
  const calc = { kg: quote.weight_kg, m3: quote.volume_m3, chargeable: quote.chargeable_kg };
  const waText = `${t('wa_quote_intro')}\n\n${quoteSummary(c, ref, v, calc, null)}\n\n${quote.contact_name}${quote.organization ? ', ' + quote.organization : ''}\n${quote.phone}`;

  const body = html`
${pageHead(t('quote_thanks_title'), t('quote_thanks_lead'))}
<section class="section">
  <div class="wrap quote-thanks" data-quote-done="gct-devis">
    <div class="card center">
      <span class="card__icon card__icon--ok">${icon('check')}</span>
      <p class="muted">${t('request_number')}</p>
      <p class="ref-number">${ref}</p>
      <p>${t('quote_thanks_text', { channel: t('reply_by_' + quote.reply_pref) })}</p>
      ${quote.estimate_usd ? html`<p class="notice">${t('estimate')} : <strong>${quote.estimate_usd} USD</strong>${Number(c.setting('usd_cdf_rate')) > 0 ? html` (≈ ${Math.round(quote.estimate_usd * Number(c.setting('usd_cdf_rate'))).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ')} CDF)` : ''}<br><small>${t('estimate_disclaimer')}</small></p>` : ''}
      <div class="cta-final__actions">
        <a class="btn btn--wa" href="${waLink(c, waText)}" rel="noopener" target="_blank">${icon('whatsapp')}${t('also_whatsapp')}</a>
        <a class="btn btn--ghost" href="/">${t('back_home')}</a>
      </div>
      <p class="muted mt-2"><small>${t('keep_reference')}</small></p>
    </div>
  </div>
</section>`;
  return layout(c, { title: t('quote_thanks_title'), noindex: true, scripts: ['assets/js/forms.js'] }, body);
}


// ---------------------------------------------------------------------
// Demande rapide : le client écrit librement ce qu'il veut transporter,
// guidé par quelques intitulés (destination, quantité).
// ---------------------------------------------------------------------

async function quickPage(c, state = {}) {
  const { t } = c;
  const q = c.url.searchParams;
  const v = state.values || {
    from: (q.get('from') || '').slice(0, 100), to: (q.get('to') || '').slice(0, 100),
    mode: QUOTE_MODES.includes(q.get('mode')) ? q.get('mode') : '',
    depart: /^\d+$/.test(q.get('depart') || '') ? q.get('depart') : '', reply_pref: 'whatsapp',
  };
  const err = state.errors || {};
  const departure = v.depart ? await one(c.db, 'SELECT * FROM departures WHERE id = ? AND is_published = 1', v.depart) : null;
  const req = html`<span class="req" aria-hidden="true">*</span>`;
  const errMsg = (k) => (err[k] ? html`<span class="field__error" id="qe-${k}">${t(err[k])}</span>` : '');
  const inv = (k) => (err[k] ? raw(`aria-invalid="true" aria-describedby="qe-${k}"`) : '');
  const field = (name, label, attrs, required, hint = '') => html`
    <div class="field">
      <label for="q-${name}">${label}${required ? req : ''}</label>
      <input class="input" id="q-${name}" name="${name}" value="${v[name] || ''}" ${raw(attrs)} ${required ? raw('required') : ''} ${inv(name)}>
      ${hint ? html`<span class="hint">${hint}</span>` : ''}${errMsg(name)}
    </div>`;

  const body = html`
${pageHead(t('nav_quote'), t('quote_lead'))}
<section class="section">
  <div class="wrap quote">
    ${requestChoice(c, 'rapide')}
    ${Object.keys(err).length ? html`<div class="notice notice--error" role="alert" tabindex="-1" data-focus>${icon('alert')} ${t('form_has_errors')}${state.fileError ? html`<br>${t(state.fileError)}` : ''}</div>` : ''}
    ${state.formError ? html`<div class="notice notice--error" role="alert">${icon('alert')} ${t(state.formError)}</div>` : ''}
    ${departure ? html`<p class="notice">${icon('calendar')} ${t('booking_for')} <strong>${departure.origin} → ${departure.destination}</strong>, ${c.formatDate(departure.departure_at, true)}</p>` : ''}
    <form class="card quick-form stack-form" action="/proforma" method="post" enctype="multipart/form-data" data-validate novalidate>
      ${await formFields(c, 'quote_quick')}
      <input type="hidden" name="request_type" value="rapide">
      <input type="hidden" name="mode" value="${v.mode || ''}">
      <input type="hidden" name="depart" value="${v.depart || ''}">
      <div class="field">
        <label for="q-what">${t('quick_what')}${req}</label>
        <textarea class="textarea" id="q-what" name="what" rows="5" maxlength="3000" required placeholder="${t('quick_what_ph')}" ${inv('what')}>${v.what || ''}</textarea>
        <span class="hint">${t('quick_what_hint')}</span>${errMsg('what')}
      </div>
      <div class="form-grid">
        ${field('from', t('quick_from'), `type="text" maxlength="100" autocomplete="off" placeholder="${t('quick_from_ph')}"`, false)}
        ${field('to', t('quick_to'), `type="text" maxlength="100" autocomplete="off" placeholder="${t('quick_to_ph')}"`, true)}
      </div>
      ${field('qty', t('quick_qty'), `type="text" maxlength="200" placeholder="${t('quick_qty_ph')}"`, false)}
      <div class="form-grid">
        ${field('contact_name', t('full_name'), 'type="text" maxlength="150" autocomplete="name"', true)}
        ${field('phone', t('phone'), 'type="tel" maxlength="30" autocomplete="tel" inputmode="tel" data-phone', true, t('phone_hint'))}
      </div>
      ${field('email', t('email_label'), 'type="email" maxlength="190" autocomplete="email"', false)}
      <fieldset class="radio-row">
        <legend class="label">${t('reply_pref')}${req}</legend>
        ${REPLY.map((r) => html`<label class="radio-pill"><input type="radio" name="reply_pref" value="${r}" ${(v.reply_pref || 'whatsapp') === r ? raw('checked') : ''} required><span>${icon(r === 'whatsapp' ? 'whatsapp' : r === 'appel' ? 'phone' : 'mail')}${t('reply_' + r)}</span></label>`)}
        ${errMsg('reply_pref')}
      </fieldset>
      ${filesEnabled(c.env) ? html`
      <div class="field">
        <label for="q-attachment">${t('attachment')}</label>
        <input class="input input--file" id="q-attachment" name="attachment" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" data-max-size="5242880" data-type-error="${t('err_file_type')}" data-size-error="${t('err_file_big')}">
        <span class="hint">${t('attachment_hint')}</span>
      </div>` : ''}
      <p class="muted"><small>${t('privacy_note')} <a href="/confidentialite">${t('nav_privacy')}</a></small></p>
      <button class="btn btn--primary" type="submit">${icon('check')}${t('quick_send')}</button>
    </form>
    <p class="muted center mt-2">${t('prefer_direct')} <a href="${waLink(c, t('whatsapp_default_msg'))}" rel="noopener" target="_blank">WhatsApp</a> · <a href="${telHref(c.setting('phone_1'))}">${phoneDisplay(c.setting('phone_1'))}</a></p>
  </div>
</section>`;
  const page = await layout(c, { title: t('nav_quote'), description: t('quote_lead'), breadcrumbs: [[t('nav_quote'), null]], scripts: ['assets/js/forms.js'] }, body);
  if (state.status) page.status = state.status;
  return page;
}

async function quickSubmit(c, data) {
  const { t } = c;
  const s = (k, max) => String(data.get(k) ?? '').trim().slice(0, max);
  const v = {
    what: s('what', 3000), from: s('from', 100), to: s('to', 100), qty: s('qty', 200),
    contact_name: s('contact_name', 150), phone: s('phone', 30), email: s('email', 190).toLowerCase(),
    reply_pref: s('reply_pref', 10), mode: QUOTE_MODES.includes(s('mode', 10)) ? s('mode', 10) : '', depart: s('depart', 10),
  };
  const again = (state) => quickPage(c, { ...state, type: 'rapide', values: v });
  const check = await verifyForm(c.env.APP_SECRET, 'quote_quick', data, c.request);
  if (check) return again({ formError: check === 'expired' ? 'form_error_expired' : 'form_error_spam', status: 400 });
  if (await rateLimited(c.db, c.ip, 'quote_try', 20, 3600)) return again({ formError: 'form_error_rate', status: 429 });

  const e = {};
  if (v.what.length < 5) e.what = 'err_quick_what';
  if (!v.to) e.to = 'err_required';
  if (!v.contact_name) e.contact_name = 'err_required';
  const phone = normalizePhone(v.phone);
  if (!phone) e.phone = 'err_phone';
  if (v.email && !/^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(v.email)) e.email = 'err_email';
  if (!REPLY.includes(v.reply_pref)) e.reply_pref = 'err_required';
  if (v.reply_pref === 'email' && !v.email) e.email = 'err_email_needed';
  let upload = null;
  let fileError = '';
  if (filesEnabled(c.env)) {
    upload = await checkUpload(data.get('attachment'), ['pdf', 'jpg', 'png', 'webp']);
    if (upload.error) fileError = upload.error === 'too_big' ? 'err_file_big' : 'err_file_type';
  }
  if (Object.keys(e).length || fileError) return again({ errors: e, fileError, status: 422 });
  if (await rateLimited(c.db, c.ip, 'quote', 5, 3600)) return again({ formError: 'form_error_rate', status: 429 });

  let message = v.what;
  if (v.depart) {
    const d = await one(c.db, 'SELECT * FROM departures WHERE id = ?', v.depart);
    if (d) message = `[Réservation départ n° ${d.id} : ${d.origin} → ${d.destination}, ${d.departure_at}]\n${message}`;
  }
  const ref = await nextReference(c.db, 'quote', 'PRO', 4);
  const res = await run(c.db,
    `INSERT INTO quotes (reference, request_type, modes, origin_city, origin_country, dest_city, dest_country, goods_nature, category,
       quantity_text, contact_name, phone, email, reply_pref, message, lang, ip)
     VALUES (?, 'rapide', ?, ?, '', ?, '', ?, 'generale', ?, ?, ?, ?, ?, ?, ?, ?)`,
    ref, v.mode, v.from, v.to, v.what.slice(0, 255), v.qty || null, v.contact_name, phone, v.email || null, v.reply_pref, message, c.lang, c.ip);
  if (upload?.ok) {
    const key = await storeUpload(c.env, `devis/${ref}`, upload);
    await run(c.db, 'INSERT INTO quote_files (quote_id, stored_name, original_name, mime, size_bytes) VALUES (?, ?, ?, ?, ?)',
      res.meta.last_row_id, key, String(upload.file.name || 'piece-jointe').slice(0, 255), upload.type.mime, upload.file.size);
  }
  const row = { request_type: 'rapide', origin_city: v.from, dest_city: v.to, quantity_text: v.qty, message: v.what, goods_nature: v.what };
  sendLater(c, {
    to: c.setting('mail_to', c.setting('email')),
    subject: `Nouvelle demande de proforma (rapide) ${ref} : ${v.to}`,
    text: `${quoteSummary(c, ref, row, {}, null, { lang: 'fr' })}\n\nContact : ${v.contact_name}\nTéléphone : ${phone}\nE-mail : ${v.email || '-'}\nRéponse souhaitée : ${v.reply_pref}${upload?.ok ? "\n\nUne pièce jointe est disponible dans l'admin." : ''}`,
    replyTo: v.email || undefined,
  });
  if (v.email) {
    sendLater(c, {
      to: v.email,
      subject: `${t('ack_subject')} ${ref}`,
      text: `${t('ack_hello', { name: v.contact_name })}\n\n${t('ack_body', { ref })}\n\n${quoteSummary(c, ref, row, {}, null)}\n\n${t('ack_contact')}\n${phoneDisplay(c.setting('phone_1'))} · WhatsApp ${phoneDisplay(c.setting('whatsapp'))}\n${c.setting('email')}\n\n${t('bank_warning')}\n\n${c.setting('site_name')}`,
    });
  }
  const sig = (await sign(c.env.APP_SECRET, `quote|${ref}`)).slice(0, 24);
  return Response.redirect(`${c.url.origin}/proforma/merci?ref=${ref}&k=${sig}`, 303);
}
