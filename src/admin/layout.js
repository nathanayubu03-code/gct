/**
 * Gabarit de l'espace d'administration (français uniquement).
 */
import { html, raw } from '../lib/html.js';
import { icon } from '../lib/util.js';
import { MODULES, can } from './permissions.js';
import { IDLE_MINUTES } from './auth.js';

const head = (c, title) => html`<!doctype html>
<html lang="fr" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${title} | Admin GLOBAL CARGO TRANSPORT</title>
<link rel="icon" href="/assets/img/favicon.png" type="image/png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;700&amp;display=swap">
<link rel="stylesheet" href="${c.asset('assets/css/admin.css')}">
<script nonce="${c.nonce}">document.documentElement.className='js';try{if(localStorage.getItem('gct-admin-nav')==='collapsed')document.documentElement.classList.add('nav-collapsed')}catch(e){}</script>
<script src="${c.asset('assets/js/admin.js')}" defer></script>
<script src="${c.asset('assets/js/admin-forms.js')}" defer></script>
</head>`;

/** Page de l'admin avec barre latérale. */
export function adminLayout(c, page, body) {
  const user = c._user;
  const groups = [];
  for (const m of MODULES) {
    if (!can(user, m[0])) continue;
    let g = groups.find((x) => x.name === m[5]);
    if (!g) groups.push((g = { name: m[5], items: [] }));
    g.items.push(m);
  }
  const active = page.module || '';
  return html`${head(c, page.title)}
<body class="admin" data-idle-minutes="${IDLE_MINUTES}">
<a class="skip-link" href="#main">Aller au contenu</a>
<div class="admin-shell">
  <aside class="sidebar" id="sidebar" aria-label="Menu de l'administration">
    <a class="sidebar__brand" href="/admin">
      <img src="/assets/img/logo-mini.webp" alt="" width="36" height="44">
      <span><span translate="no">GLOBAL CARGO</span><br><small>Administration</small></span>
    </a>
    <nav>
      ${groups.map((g) => html`
      <p class="sidebar__group">${g.name}</p>
      <ul>
        ${g.items.map(([key, label, ic, href]) => html`<li><a href="${href}" ${key === active ? raw('aria-current="page"') : ''} title="${label}">${icon(ic)}<span>${label}</span></a></li>`)}
      </ul>`)}
    </nav>
    <a class="sidebar__site" href="/" target="_blank" rel="noopener">${icon('globe')}<span>Voir le site</span></a>
  </aside>
  <div class="admin-main">
    <header class="admin-top">
      <button class="icon-btn" type="button" data-nav-toggle aria-controls="sidebar" aria-expanded="true" aria-label="Afficher ou masquer le menu">${icon('menu')}</button>
      <div class="admin-top__title">${page.title}</div>
      <div class="admin-user">
        <span class="admin-user__name">${user.full_name}<small>${user.role_name}</small></span>
        <a class="icon-btn" href="/admin/mot-de-passe" title="Changer mon mot de passe" aria-label="Changer mon mot de passe">${icon('lock')}</a>
        <form action="/admin/deconnexion" method="post">
          <input type="hidden" name="_csrf" value="${user.csrf_token}">
          <button class="btn btn--ghost btn--sm" type="submit">Déconnexion</button>
        </form>
      </div>
    </header>
    <main id="main" class="admin-content" tabindex="-1">
      ${page.flash ? html`<div class="notice notice--${page.flash.type || 'ok'}" role="status">${page.flash.text}</div>` : ''}
      ${body}
    </main>
  </div>
</div>
<div class="idle-warning" data-idle-warning hidden role="alertdialog" aria-labelledby="idle-title">
  <div class="idle-warning__box">
    <h2 id="idle-title">Toujours là ?</h2>
    <p>Par sécurité, vous serez déconnecté dans <strong data-idle-count>2:00</strong> faute d'activité.</p>
    <button class="btn btn--primary" type="button" data-idle-stay>Rester connecté</button>
  </div>
</div>
</body></html>`;
}

/** Page simple sans menu (connexion, mot de passe oublié, installation). */
export function authLayout(c, title, body) {
  return html`${head(c, title)}
<body class="auth">
<main class="auth-box" id="main">
  <div class="auth-box__brand">
    <img src="/assets/img/logo-mini.webp" alt="" width="72" height="88">
    <p><strong>GLOBAL CARGO TRANSPORT</strong><br>Espace d'administration</p>
  </div>
  ${body}
  <p class="auth-box__back"><a href="/">← Retour au site</a></p>
</main>
</body></html>`;
}
