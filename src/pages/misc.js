/**
 * Pages simples : 404, maintenance, lettre d'information, robots.txt.
 */
import { html } from '../lib/html.js';
import { one, run } from '../lib/db.js';
import { icon, phoneDisplay, telHref, waLink } from '../lib/util.js';
import { verifyForm, rateLimited } from '../lib/security.js';
import { layout } from '../views/layout.js';

export async function notFoundPage(c) {
  const { t } = c;
  const page = await layout(c, { title: t('not_found_title'), description: t('not_found_text'), noindex: true }, html`
<section class="section">
  <div class="wrap center">
    <p class="kicker">404</p>
    <h1>${t('not_found_title')}</h1>
    <p class="muted">${t('not_found_text')}</p>
    <form class="inline-form inline-form--track notfound-search" action="/suivi" method="get">
      <div class="field">
        <label for="nf-n">${t('tracking_number')}</label>
        <input class="input" id="nf-n" name="n" type="text" placeholder="${t('tracking_placeholder')}" required>
      </div>
      <button class="btn btn--primary" type="submit">${icon('search')}${t('track_button')}</button>
    </form>
    <ul class="chips notfound-links">
      <li><a class="chip" href="/">${icon('home')}${t('home')}</a></li>
      <li><a class="chip" href="/suivi">${icon('search')}${t('nav_tracking')}</a></li>
      <li><a class="chip" href="/proforma">${icon('calculator')}${t('nav_quote')}</a></li>
      <li><a class="chip" href="/contact">${icon('phone')}${t('nav_contact')}</a></li>
    </ul>
  </div>
</section>`);
  page.notFound = true; // le routeur renverra le code HTTP 404
  return page;
}

export function maintenancePage(c) {
  const { t, setting } = c;
  return html`<!doctype html>
<html lang="${c.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${t('maintenance_title')} | ${setting('site_short_name', 'GLOBAL CARGO TRANSPORT')}</title>
<style nonce="${c.nonce}">body{margin:0;font-family:system-ui,sans-serif;background:#F2F7FB;color:#0F2233;display:grid;place-items:center;min-height:100vh;padding:16px;text-align:center}main{max-width:520px}h1{color:#006FB3}a{color:#006FB3;font-weight:700}img{width:160px;height:auto}</style>
</head><body><main>
<img src="/${setting('logo_path', 'assets/img/logo-officiel.webp')}" alt="">
<h1>${t('maintenance_title')}</h1><p>${t('maintenance_text')}</p>
<p><a href="${telHref(setting('phone_1'))}">${phoneDisplay(setting('phone_1'))}</a><br><a href="${waLink(c)}">WhatsApp</a></p>
</main></body></html>`;
}

/** Inscription (POST) et désinscription (GET ?unsub=jeton) à la lettre d'information. */
export async function newsletterHandler(c) {
  const back = (code, path) => {
    // Seuls les chemins internes sont acceptés : pas de redirection vers un autre site
    const p = /^\/(?!\/)[A-Za-z0-9/_.-]*$/.test(path || '') ? path : '/';
    return Response.redirect(`${c.url.origin}${p}?nl=${code}#nl-email`, 303);
  };
  const unsub = c.url.searchParams.get('unsub');
  if (unsub) {
    if (/^[a-f0-9]{32}$/.test(unsub)) await run(c.db, "UPDATE newsletter SET status = 'desinscrit' WHERE unsubscribe_token = ?", unsub);
    return back('unsub', '/');
  }
  if (c.request.method !== 'POST') return Response.redirect(c.url.origin + '/', 303);

  const data = await c.request.formData();
  const path = String(data.get('back') || '/');
  if (await verifyForm(c.env.APP_SECRET, 'newsletter', data, c.request)) return back('spam', path);
  if (await rateLimited(c.db, c.ip, 'newsletter', 5, 3600)) return back('rate', path);

  const email = String(data.get('email') || '').trim().toLowerCase().slice(0, 190);
  if (!/^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(email)) return back('invalid', path);

  const existing = await one(c.db, 'SELECT id, status FROM newsletter WHERE email = ?', email);
  if (existing?.status === 'actif') return back('already', path);
  if (existing) {
    await run(c.db, "UPDATE newsletter SET status = 'actif', lang = ? WHERE id = ?", c.lang, existing.id);
  } else {
    const tok = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
    await run(c.db, 'INSERT INTO newsletter (email, lang, unsubscribe_token, ip) VALUES (?, ?, ?, ?)', email, c.lang, tok, c.ip);
  }
  return back('ok', path);
}

export function robotsTxt(c) {
  return new Response(`User-agent: *\nDisallow: /admin/\nDisallow: /newsletter\n\nSitemap: ${c.abs('/sitemap.xml')}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' },
  });
}
