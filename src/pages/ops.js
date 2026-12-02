/**
 * Départs programmés, galerie, carrières.
 */
import { html, raw } from '../lib/html.js';
import { all, one, run } from '../lib/db.js';
import { icon, modeIcon, modeLabel, isoGoma, excerpt, normalizePhone } from '../lib/util.js';
import { verifyForm, rateLimited } from '../lib/security.js';
import { checkUpload, storeUpload, filesEnabled } from '../lib/files.js';
import { sendLater } from '../lib/mail.js';
import { layout, formFields } from '../views/layout.js';
import { pageHead, prose, ctaBlock, shareButtons } from '../views/components.js';
import { notFoundPage } from './misc.js';

const NOW = "datetime('now','+2 hours')";
const CAP = { disponible: 'ok', presque_complet: 'warn', complet: 'danger' };

export async function departuresPage(c) {
  const { t, tr } = c;
  const mode = c.url.searchParams.get('mode') || '';
  const modes = (await all(c.db, `SELECT DISTINCT mode FROM departures WHERE is_published = 1 AND departure_at >= ${NOW}`)).map((r) => r.mode);
  const deps = await all(c.db,
    `SELECT * FROM departures WHERE is_published = 1 AND departure_at >= ${NOW} ${modes.includes(mode) ? 'AND mode = ?' : ''} ORDER BY departure_at`,
    ...(modes.includes(mode) ? [mode] : []));

  const body = html`
${pageHead(t('nav_departures'), t('departures_lead'))}
<section class="section">
  <div class="wrap">
    ${modes.length > 1 ? html`
    <nav class="filters" aria-label="${t('quote_mode')}">
      <a href="/departs" ${!mode ? html`aria-current="page"` : ''}>${t('all')}</a>
      ${modes.map((m) => html`<a href="/departs?mode=${m}" ${mode === m ? html`aria-current="page"` : ''}>${icon(modeIcon(m))}${modeLabel(c, m)}</a>`)}
    </nav>` : ''}
    ${deps.length ? html`
    <div class="table-wrap" tabindex="0" role="region" aria-label="${t('scroll_table')}">
      <table class="table table--cards">
        <caption class="sr-only">${t('nav_departures')}</caption>
        <thead><tr><th scope="col">${t('date')}</th><th scope="col">${t('route')}</th><th scope="col">${t('quote_mode')}</th><th scope="col">${t('cutoff')}</th><th scope="col">${t('capacity')}</th><th scope="col"><span class="sr-only">${t('book_place')}</span></th></tr></thead>
        <tbody>
          ${deps.map((d) => html`
          <tr>
            <td data-label="${t('date')}"><time datetime="${isoGoma(d.departure_at)}"><strong>${c.formatDate(d.departure_at, true)}</strong></time></td>
            <td data-label="${t('route')}"><strong>${d.origin} → ${d.destination}</strong>${tr(d, 'notes') ? html`<br><small class="muted">${tr(d, 'notes')}</small>` : ''}</td>
            <td data-label="${t('quote_mode')}">${icon(modeIcon(d.mode))} ${tr(d, 'kind') || modeLabel(c, d.mode)}</td>
            <td data-label="${t('cutoff')}">${d.cutoff_at ? c.formatDate(d.cutoff_at, true) : '—'}</td>
            <td data-label="${t('capacity')}"><span class="badge badge--${CAP[d.capacity_status]}">${t('capacity_' + d.capacity_status)}</span></td>
            <td>${d.capacity_status !== 'complet'
              ? html`<a class="btn btn--primary btn--sm" href="/proforma?${new URLSearchParams({ mode: d.mode, from: d.origin, to: d.destination, depart: d.id }).toString()}">${t('book_place')}</a>`
              : html`<span class="muted">${t('capacity_complet')}</span>`}</td>
          </tr>`)}
        </tbody>
      </table>
    </div>` : html`<p class="notice">${t('departures_none')}</p>`}
    <p class="muted mt-2">${icon('info')} ${t('departures_note')}</p>
  </div>
</section>
${ctaBlock(c)}`;
  return layout(c, { title: t('nav_departures'), description: t('departures_lead'), nav: 'services', breadcrumbs: [[t('nav_departures'), null]] }, body);
}

export async function galleryPage(c) {
  const { t, tr } = c;
  const [albums, media] = await Promise.all([
    all(c.db, 'SELECT * FROM albums WHERE is_published = 1 ORDER BY sort_order, id'),
    all(c.db, "SELECT * FROM media WHERE album_id IS NOT NULL AND type IN ('image','video') ORDER BY sort_order, id"),
  ]);
  const body = html`
${pageHead(t('nav_gallery'), t('gallery_lead'))}
<section class="section">
  <div class="wrap">
    ${albums.map((a) => {
      const items = media.filter((m) => m.album_id === a.id);
      return html`
    <section class="album" aria-labelledby="album-${a.slug}">
      <h2 id="album-${a.slug}">${tr(a, 'title')}</h2>
      ${tr(a, 'description') ? html`<p class="muted">${tr(a, 'description')}</p>` : ''}
      <ul class="gallery" data-lightbox>
        ${items.length ? items.map((m) => m.type === 'image' ? html`
        <li><a href="/media/${m.stored_name}" data-full="/media/${m.stored_name}" data-caption="${tr(m, 'title') || tr(m, 'alt')}">
          <img src="/media/${m.stored_name}" alt="${tr(m, 'alt')}" loading="lazy" width="${m.width || 400}" height="${m.height || 300}"></a></li>` : html`
        <li><a class="gallery__video" href="${m.video_url}" rel="noopener" target="_blank">${icon('youtube')}<span>${tr(m, 'title') || t('video')}</span></a></li>`)
        : [1, 2, 3].map(() => html`<li><div class="placeholder">${t('photo_to_provide')}</div></li>`)}
      </ul>
    </section>`;
    })}
  </div>
</section>`;
  return layout(c, { title: t('nav_gallery'), description: t('gallery_lead'), nav: 'about', breadcrumbs: [[t('nav_gallery'), null]] }, body);
}

// ---------------------------------------------------------------------
// Carrières : les offres expirées sont masquées automatiquement
// ---------------------------------------------------------------------
const OPEN_JOBS = "is_published = 1 AND (deadline IS NULL OR deadline >= date('now','+2 hours'))";

export async function careersPage(c, state = {}) {
  const { t, tr } = c;
  const jobs = await all(c.db, `SELECT * FROM jobs WHERE ${OPEN_JOBS} ORDER BY deadline IS NULL, deadline`);
  const body = html`
${pageHead(t('nav_careers'), t('careers_lead'))}
<section class="section">
  <div class="wrap">
    <h2>${t('open_positions')}</h2>
    ${jobs.length ? html`<div class="event-list">${jobs.map((j) => html`
      <article class="card job-card">
        <div class="job-card__meta"><span class="badge badge--plain">${j.contract_type}</span><span>${icon('pin')} ${j.location}</span>${j.deadline ? html`<span>${icon('clock')} ${t('deadline')} : ${c.formatDate(j.deadline)}</span>` : ''}</div>
        <h3><a href="/carrieres/${j.slug}">${tr(j, 'title')}</a></h3>
        <p>${excerpt(tr(j, 'description'), 200)}</p>
        <a class="card__link" href="/carrieres/${j.slug}">${t('see_offer')}${icon('arrow-right')}</a>
      </article>`)}</div>` : html`<p class="notice">${t('no_jobs')}</p>`}
    <div class="card mt-3" id="candidature">
      <h2 class="h3">${t('spontaneous_title')}</h2>
      <p>${t('spontaneous_text')}</p>
      ${await applicationForm(c, null, state)}
    </div>
  </div>
</section>`;
  const page = await layout(c, { title: t('nav_careers'), description: t('careers_lead'), nav: 'about', scripts: ['assets/js/forms.js'], breadcrumbs: [[t('nav_careers'), null]] }, body);
  if (state.status) page.status = state.status;
  return page;
}

export async function jobPage(c, slug, state = {}) {
  const { t, tr } = c;
  const j = await one(c.db, `SELECT * FROM jobs WHERE slug = ? AND ${OPEN_JOBS}`, slug);
  if (!j) return notFoundPage(c);
  const title = tr(j, 'title');
  const body = html`
${pageHead(title, `${j.contract_type} · ${j.location}`)}
<section class="section">
  <div class="wrap service-layout">
    <div class="service-main">
      <div class="prose">${prose(tr(j, 'description'))}</div>
      ${shareButtons(c, c.abs('/carrieres/' + j.slug), title)}
      <div class="card mt-3" id="candidature">
        <h2 class="h3">${t('apply_for_this')}</h2>
        ${await applicationForm(c, j, state)}
      </div>
    </div>
    <aside class="service-aside">
      <div class="card sticky-card">
        <dl class="facts">
          <div><dt>${t('contract')}</dt><dd>${j.contract_type}</dd></div>
          <div><dt>${t('location')}</dt><dd>${j.location}</dd></div>
          ${j.deadline ? html`<div><dt>${t('deadline')}</dt><dd>${c.formatDate(j.deadline)}</dd></div>` : ''}
        </dl>
        <a class="btn btn--primary btn--block" href="#candidature">${icon('arrow-right')}${t('apply')}</a>
      </div>
    </aside>
  </div>
</section>`;
  const ld = {
    '@context': 'https://schema.org', '@type': 'JobPosting', title, description: tr(j, 'description'),
    datePosted: String(j.created_at).slice(0, 10), ...(j.deadline ? { validThrough: j.deadline + 'T23:59:59+02:00' } : {}),
    employmentType: j.contract_type, hiringOrganization: { '@id': c.abs('/#organization'), name: c.setting('site_name') },
    jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: j.location, addressCountry: 'CD' } },
  };
  const page = await layout(c, { title, description: excerpt(tr(j, 'description')), nav: 'about', jsonld: [ld], scripts: ['assets/js/forms.js'], breadcrumbs: [[t('nav_careers'), '/carrieres'], [title, null]] }, body);
  if (state.status) page.status = state.status;
  return page;
}

/** Formulaire de candidature (offre précise ou spontanée). Sans stockage de fichiers : envoi par e-mail. */
async function applicationForm(c, job, state) {
  const { t } = c;
  const v = state.values || {};
  const err = state.errors || {};
  const subject = job ? `${t('application_for')} ${c.tr(job, 'title')}` : t('spontaneous_title');
  if (c.url.searchParams.get('envoye') === '1') {
    return html`<div class="notice notice--ok" role="status" tabindex="-1" data-focus>${icon('check')} ${t('application_sent')}</div>`;
  }
  if (!filesEnabled(c.env)) {
    return html`<p>${t('apply_by_email')}</p>
      <a class="btn btn--primary" href="mailto:${c.setting('email')}?subject=${encodeURIComponent(subject)}">${icon('mail')}${t('send_application')}</a>`;
  }
  const f = (name, label, attrs) => html`
    <div class="field">
      <label for="a-${name}">${label}<span class="req" aria-hidden="true">*</span></label>
      <input class="input" id="a-${name}" name="${name}" value="${v[name] || ''}" ${raw(attrs)} required ${err[name] ? raw('aria-invalid="true"') : ''}>
      ${err[name] ? html`<span class="field__error">${t(err[name])}</span>` : ''}
    </div>`;
  return html`
  ${state.formError ? html`<div class="notice notice--error" role="alert">${t(state.formError)}</div>` : ''}
  ${Object.keys(err).length ? html`<div class="notice notice--error" role="alert" tabindex="-1" data-focus>${t('form_has_errors')}</div>` : ''}
  <form class="stack-form" action="${job ? '/carrieres/' + job.slug : '/carrieres'}#candidature" method="post" enctype="multipart/form-data" data-validate novalidate>
    ${await formFields(c, 'application')}
    ${f('full_name', t('full_name'), 'type="text" autocomplete="name" maxlength="150"')}
    <div class="form-grid">
      ${f('email', t('email_label'), 'type="email" autocomplete="email" maxlength="190"')}
      ${f('phone', t('phone'), 'type="tel" autocomplete="tel" inputmode="tel" maxlength="30" data-phone')}
    </div>
    <div class="field">
      <label for="a-letter">${t('cover_letter')}</label>
      <textarea class="textarea" id="a-letter" name="cover_letter" maxlength="5000">${v.cover_letter || ''}</textarea>
    </div>
    <div class="field">
      <label for="a-cv">${t('cv_pdf')}<span class="req" aria-hidden="true">*</span></label>
      <input class="input input--file" id="a-cv" name="cv" type="file" accept="application/pdf" required data-max-size="5242880" data-type-error="${t('err_cv_type')}" data-size-error="${t('err_file_big')}" ${err.cv ? raw('aria-invalid="true"') : ''}>
      <span class="hint">${t('cv_hint')}</span>
      ${err.cv ? html`<span class="field__error">${t(err.cv)}</span>` : ''}
    </div>
    <p class="muted"><small>${t('privacy_note')} <a href="/confidentialite">${t('nav_privacy')}</a></small></p>
    <button class="btn btn--primary" type="submit">${icon('arrow-right')}${t('send_application')}</button>
  </form>`;
}

/** Traitement d'une candidature (POST sur /carrieres ou /carrieres/:slug). */
export async function applicationSubmit(c, slug = null) {
  const job = slug ? await one(c.db, `SELECT * FROM jobs WHERE slug = ? AND ${OPEN_JOBS}`, slug) : null;
  if (slug && !job) return null;
  const again = (state) => (job ? jobPage(c, slug, state) : careersPage(c, state));
  if (!filesEnabled(c.env)) return again({});
  const data = await c.request.formData();
  const s = (k, max) => String(data.get(k) ?? '').trim().slice(0, max);
  const v = { full_name: s('full_name', 150), email: s('email', 190).toLowerCase(), phone: s('phone', 30), cover_letter: s('cover_letter', 5000) };
  const check = await verifyForm(c.env.APP_SECRET, 'application', data, c.request);
  if (check) return again({ values: v, formError: check === 'expired' ? 'form_error_expired' : 'form_error_spam', status: 400 });
  if (await rateLimited(c.db, c.ip, 'application_try', 15, 3600)) return again({ values: v, formError: 'form_error_rate', status: 429 });

  const e = {};
  if (!v.full_name) e.full_name = 'err_required';
  if (!/^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(v.email)) e.email = 'err_email';
  const phone = normalizePhone(v.phone);
  if (!phone) e.phone = 'err_phone';
  const cv = await checkUpload(data.get('cv'), ['pdf']);
  if (!cv.ok) e.cv = cv.error === 'too_big' ? 'err_file_big' : cv.error === 'bad_type' ? 'err_cv_type' : 'err_cv_required';
  if (Object.keys(e).length) return again({ values: v, errors: e, status: 422 });

  if (await rateLimited(c.db, c.ip, 'application', 3, 3600)) return again({ values: v, formError: 'form_error_rate', status: 429 });
  const key = await storeUpload(c.env, 'cv', cv);
  await run(c.db,
    'INSERT INTO applications (job_id, full_name, email, phone, cover_letter, cv_stored_name, cv_original_name, ip) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    job?.id ?? null, v.full_name, v.email, phone, v.cover_letter || null, key, String(cv.file.name || 'cv.pdf').slice(0, 255), c.ip);
  sendLater(c, {
    to: c.setting('mail_to', c.setting('email')),
    subject: `Candidature : ${job ? job.title_fr : 'spontanée'} (${v.full_name})`,
    text: `${v.full_name}\n${phone}\n${v.email}\n\nPoste : ${job ? job.title_fr : 'Candidature spontanée'}\n\n${v.cover_letter || '-'}\n\nLe CV est disponible dans l'admin.`,
    replyTo: v.email,
  });
  return Response.redirect(`${c.url.origin}${job ? '/carrieres/' + job.slug : '/carrieres'}?envoye=1#candidature`, 303);
}
