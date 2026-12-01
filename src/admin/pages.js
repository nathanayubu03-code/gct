/**
 * Pages de l'admin : installation, connexion, mots de passe, tableau de bord.
 */
import { html, raw } from '../lib/html.js';
import { all, one, run, value } from '../lib/db.js';
import { icon } from '../lib/util.js';
import { sendMail, mailConfigured } from '../lib/mail.js';
import { adminLayout, authLayout } from './layout.js';
import { can, moduleByKey } from './permissions.js';
import {
  authenticate, createSession, destroySession, destroyAllSessions, currentUser, csrfOk, logActivity,
  hashPassword, verifyPassword, passwordProblem, userCount, randomHex, sha256,
} from './auth.js';
import { rateLimited } from '../lib/security.js';

const NOW = "datetime('now','+2 hours')";
const redirect = (c, path, headers = {}) => new Response(null, { status: 303, headers: { Location: c.url.origin + path, ...headers } });

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

/** Accepte seulement un retour vers une page de l'admin. */
const safeNext = (n) => (/^\/admin(\/[a-z0-9/-]*)?(\?[a-zA-Z0-9=&_-]*)?$/.test(n || '') ? n : '/admin');

const passwordFields = (withCurrent) => html`
  ${withCurrent ? html`<div class="field"><label for="cur">Mot de passe actuel</label><input class="input" id="cur" name="current" type="password" autocomplete="current-password" required></div>` : ''}
  <div class="field"><label for="pw1">Nouveau mot de passe</label><input class="input" id="pw1" name="password" type="password" autocomplete="new-password" minlength="10" required aria-describedby="pw-help">
    <span class="hint" id="pw-help">Au moins 10 caractères. Une phrase facile à retenir est plus solide qu'un mot compliqué, par exemple « Le camion part de Goma à 6h ».</span></div>
  <div class="field"><label for="pw2">Confirmer le mot de passe</label><input class="input" id="pw2" name="password2" type="password" autocomplete="new-password" minlength="10" required></div>`;

// ---------------------------------------------------------------------
// Installation : création du premier super administrateur
// ---------------------------------------------------------------------
export async function setupPage(c) {
  if ((await userCount(c.db)) > 0) return redirect(c, '/admin/connexion');
  let error = '';
  const v = {};
  if (c.request.method === 'POST') {
    const data = await c.request.formData();
    for (const k of ['code', 'full_name', 'username', 'email', 'password', 'password2']) v[k] = String(data.get(k) || '').trim();
    // Le code d'installation est la valeur du secret APP_SECRET : seule la personne qui a configuré Cloudflare la connaît
    if (!safeEqual(v.code, c.env.APP_SECRET)) error = 'Code d\'installation incorrect.';
    else if (!v.full_name || !/^[a-z0-9._-]{3,40}$/i.test(v.username)) error = 'Identifiant : 3 à 40 caractères (lettres, chiffres, point, tiret).';
    else if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v.email)) error = 'Adresse e-mail invalide.';
    else if (v.password !== v.password2) error = 'Les deux mots de passe ne sont pas identiques.';
    else error = passwordProblem(v.password, v.username);
    if (!error && (await userCount(c.db)) === 0) {
      const res = await run(c.db,
        'INSERT INTO users (role_id, username, email, full_name, password_hash, must_change_password) VALUES ((SELECT id FROM roles WHERE slug = ?), ?, ?, ?, ?, 0)',
        'super_admin', v.username.toLowerCase(), v.email.toLowerCase(), v.full_name, await hashPassword(v.password));
      c._user = { id: res.meta.last_row_id };
      await logActivity(c, 'create', 'users', res.meta.last_row_id, 'Création du premier super administrateur');
      return redirect(c, '/admin/connexion?installe=1');
    }
  }
  return authLayout(c, 'Installation', html`
  <h1>Créer le premier compte administrateur</h1>
  <p class="muted">Cette page ne fonctionne qu'une fois, tant qu'aucun compte n'existe.</p>
  ${error ? html`<div class="notice notice--error" role="alert">${error}</div>` : ''}
  <form method="post" class="stack-form">
    <div class="field"><label for="code">Code d'installation</label><input class="input" id="code" name="code" type="password" required autocomplete="off" aria-describedby="code-help">
      <span class="hint" id="code-help">C'est la valeur du secret APP_SECRET que vous avez saisie dans Cloudflare.</span></div>
    <div class="field"><label for="fn">Nom complet</label><input class="input" id="fn" name="full_name" value="${v.full_name || ''}" required autocomplete="name"></div>
    <div class="field"><label for="un">Identifiant de connexion</label><input class="input" id="un" name="username" value="${v.username || ''}" required autocomplete="username" pattern="[A-Za-z0-9._\-]{3,40}"></div>
    <div class="field"><label for="em">E-mail</label><input class="input" id="em" name="email" type="email" value="${v.email || ''}" required autocomplete="email"></div>
    ${passwordFields(false)}
    <button class="btn btn--primary btn--block" type="submit">Créer le compte</button>
  </form>`);
}

// ---------------------------------------------------------------------
// Connexion, déconnexion
// ---------------------------------------------------------------------
export async function loginPage(c) {
  if ((await userCount(c.db)) === 0) return redirect(c, '/admin/installation');
  if (await currentUser(c)) return redirect(c, '/admin');
  const q = c.url.searchParams;
  let error = '';
  let login = '';
  if (c.request.method === 'POST') {
    const data = await c.request.formData();
    login = String(data.get('login') || '').trim().slice(0, 190);
    const password = String(data.get('password') || '').slice(0, 200);
    const origin = c.request.headers.get('Origin');
    if (origin && origin !== 'null' && new URL(origin).host !== c.url.host) {
      error = 'Requête refusée.';
    } else if (!login || !password) {
      error = 'Saisissez votre identifiant et votre mot de passe.';
    } else {
      const res = await authenticate(c, login, password);
      if (res.user) {
        const setCookie = await createSession(c, res.user);
        c._user = res.user;
        await logActivity(c, 'login', 'users', res.user.id, 'Connexion');
        const next = res.user.must_change_password ? '/admin/mot-de-passe' : safeNext(String(data.get('next') || ''));
        return redirect(c, next, { 'Set-Cookie': setCookie });
      }
      error = res.error;
    }
  }
  const info = q.get('installe') ? 'Compte créé. Connectez-vous.'
    : q.get('expire') ? 'Votre session a expiré après 30 minutes d\'inactivité. Reconnectez-vous.'
      : q.get('deconnecte') ? 'Vous êtes déconnecté.'
        : q.get('reinitialise') ? 'Mot de passe modifié. Connectez-vous avec le nouveau.' : '';
  return authLayout(c, 'Connexion', html`
  <h1>Connexion</h1>
  ${info ? html`<div class="notice notice--ok" role="status">${info}</div>` : ''}
  ${error ? html`<div class="notice notice--error" role="alert">${error}</div>` : ''}
  <form method="post" class="stack-form">
    <input type="hidden" name="next" value="${safeNext(q.get('next'))}">
    <div class="field"><label for="login">Identifiant ou e-mail</label><input class="input" id="login" name="login" value="${login}" required autocomplete="username" autocapitalize="none" autofocus></div>
    <div class="field"><label for="password">Mot de passe</label><input class="input" id="password" name="password" type="password" required autocomplete="current-password"></div>
    <button class="btn btn--primary btn--block" type="submit">Se connecter</button>
  </form>
  <p class="center"><a href="/admin/mot-de-passe-oublie">Mot de passe oublié ?</a></p>`);
}

export async function logoutHandler(c) {
  if (c.request.method === 'POST') {
    const user = await currentUser(c);
    const data = await c.request.formData();
    if (user && csrfOk(c, data)) await logActivity(c, 'logout', 'users', user.id, 'Déconnexion');
    else if (user) return redirect(c, '/admin');
  }
  return redirect(c, '/admin/connexion?deconnecte=1', { 'Set-Cookie': await destroySession(c) });
}

// ---------------------------------------------------------------------
// Changement de mot de passe (obligatoire à la première connexion)
// ---------------------------------------------------------------------
export async function changePasswordPage(c) {
  const user = c._user;
  let error = '';
  if (c.request.method === 'POST') {
    const data = await c.request.formData();
    if (!csrfOk(c, data)) return new Response('Jeton de sécurité invalide. Rechargez la page.', { status: 403 });
    const cur = String(data.get('current') || '');
    const pw = String(data.get('password') || '');
    if (!(await verifyPassword(cur, user.password_hash))) error = 'Mot de passe actuel incorrect.';
    else if (pw !== String(data.get('password2') || '')) error = 'Les deux mots de passe ne sont pas identiques.';
    else if (pw === cur) error = 'Le nouveau mot de passe doit être différent de l\'ancien.';
    else error = passwordProblem(pw, user.username);
    if (!error) {
      await run(c.db, 'UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?', await hashPassword(pw), user.id);
      // Les autres sessions ouvertes (autre téléphone, autre ordinateur) sont fermées
      await run(c.db, 'DELETE FROM sessions WHERE user_id = ? AND id <> ?', user.id, user.session_id);
      await logActivity(c, 'update', 'users', user.id, 'Changement de mot de passe');
      return redirect(c, '/admin?mdp=1');
    }
  }
  const forced = Boolean(user.must_change_password);
  return adminLayout(c, { title: 'Mot de passe' }, html`
  <div class="panel narrow">
    <h1>Changer mon mot de passe</h1>
    ${forced ? html`<div class="notice notice--warn" role="status">Première connexion : choisissez votre propre mot de passe avant de continuer.</div>` : ''}
    ${error ? html`<div class="notice notice--error" role="alert">${error}</div>` : ''}
    <form method="post" class="stack-form">
      <input type="hidden" name="_csrf" value="${user.csrf_token}">
      ${passwordFields(true)}
      <button class="btn btn--primary" type="submit">Enregistrer</button>
    </form>
  </div>`);
}

// ---------------------------------------------------------------------
// Mot de passe oublié : lien valable 1 heure envoyé par e-mail
// ---------------------------------------------------------------------
export async function forgotPage(c) {
  let sent = false;
  if (c.request.method === 'POST') {
    const data = await c.request.formData();
    const email = String(data.get('email') || '').trim().toLowerCase().slice(0, 190);
    if (!(await rateLimited(c.db, c.ip, 'pw_reset', 5, 3600))) {
      const user = await one(c.db, 'SELECT * FROM users WHERE lower(email) = ? AND is_active = 1', email);
      if (user) {
        const token = randomHex(32);
        await run(c.db, "UPDATE users SET reset_token_hash = ?, reset_expires_at = datetime('now','+2 hours','+1 hour') WHERE id = ?", await sha256(token), user.id);
        const link = `${c.url.origin}/admin/reinitialiser?jeton=${token}`;
        const p = sendMail(c.env, {
          to: user.email,
          subject: 'Réinitialisation de votre mot de passe',
          text: `Bonjour ${user.full_name},\n\nPour choisir un nouveau mot de passe, ouvrez ce lien (valable 1 heure) :\n${link}\n\nSi vous n'avez rien demandé, ignorez cet e-mail : votre mot de passe actuel reste valable.\n\nGLOBAL CARGO TRANSPORT`,
        });
        c.ctx?.waitUntil?.(p);
        c._user = user;
        await logActivity(c, 'reset_request', 'users', user.id, 'Demande de réinitialisation du mot de passe');
        c._user = null;
      }
    }
    // Même réponse que le compte existe ou non
    sent = true;
  }
  return authLayout(c, 'Mot de passe oublié', html`
  <h1>Mot de passe oublié</h1>
  ${sent ? html`<div class="notice notice--ok" role="status">Si cette adresse correspond à un compte, un lien de réinitialisation vient d'être envoyé. Il est valable 1 heure.</div>` : ''}
  ${!mailConfigured(c.env) ? html`<div class="notice notice--warn">L'envoi d'e-mails n'est pas encore configuré sur ce site. Demandez au super administrateur de réinitialiser votre mot de passe depuis le module Utilisateurs.</div>` : ''}
  <form method="post" class="stack-form">
    <div class="field"><label for="em">Adresse e-mail du compte</label><input class="input" id="em" name="email" type="email" required autocomplete="email"></div>
    <button class="btn btn--primary btn--block" type="submit">Recevoir un lien</button>
  </form>
  <p class="center"><a href="/admin/connexion">Retour à la connexion</a></p>`);
}

export async function resetPage(c) {
  const token = c.request.method === 'POST' ? null : c.url.searchParams.get('jeton') || '';
  let data = null;
  let tok = token;
  if (c.request.method === 'POST') {
    data = await c.request.formData();
    tok = String(data.get('jeton') || '');
  }
  const user = /^[a-f0-9]{64}$/.test(tok || '')
    ? await one(c.db, `SELECT * FROM users WHERE reset_token_hash = ? AND reset_expires_at > ${NOW} AND is_active = 1`, await sha256(tok))
    : null;
  if (!user) {
    return authLayout(c, 'Lien invalide', html`<h1>Lien invalide ou expiré</h1>
      <p>Ce lien a déjà servi ou date de plus d'une heure.</p><p><a class="btn btn--primary" href="/admin/mot-de-passe-oublie">Demander un nouveau lien</a></p>`);
  }
  let error = '';
  if (data) {
    const pw = String(data.get('password') || '');
    if (pw !== String(data.get('password2') || '')) error = 'Les deux mots de passe ne sont pas identiques.';
    else error = passwordProblem(pw, user.username);
    if (!error) {
      await run(c.db, 'UPDATE users SET password_hash = ?, must_change_password = 0, reset_token_hash = NULL, reset_expires_at = NULL WHERE id = ?', await hashPassword(pw), user.id);
      await destroyAllSessions(c.db, user.id);
      c._user = user;
      await logActivity(c, 'update', 'users', user.id, 'Réinitialisation du mot de passe par e-mail');
      return redirect(c, '/admin/connexion?reinitialise=1');
    }
  }
  return authLayout(c, 'Nouveau mot de passe', html`
  <h1>Choisir un nouveau mot de passe</h1>
  ${error ? html`<div class="notice notice--error" role="alert">${error}</div>` : ''}
  <form method="post" class="stack-form">
    <input type="hidden" name="jeton" value="${tok}">
    ${passwordFields(false)}
    <button class="btn btn--primary btn--block" type="submit">Enregistrer</button>
  </form>`);
}

// ---------------------------------------------------------------------
// Tableau de bord
// ---------------------------------------------------------------------
const ACTION_LABELS = { login: 'Connexion', logout: 'Déconnexion', create: 'Création', update: 'Modification', delete: 'Suppression', export: 'Export', reset_request: 'Mot de passe oublié' };

export async function dashboardPage(c) {
  const user = c._user;
  const q = (sql) => value(c.db, sql);
  const counters = [];
  if (can(user, 'devis')) counters.push(['devis', 'Nouvelles demandes de devis', await q("SELECT COUNT(*) FROM quotes WHERE status = 'nouveau'"), 'calculator', '/admin/devis?statut=nouveau', 'blue']);
  if (can(user, 'expeditions')) {
    counters.push(['expeditions', 'Expéditions en cours', await q("SELECT COUNT(*) FROM shipments WHERE current_status <> 'livree'"), 'truck', '/admin/expeditions', 'blue']);
    counters.push(['expeditions', 'Expéditions en retard', await q(`SELECT COUNT(*) FROM shipments WHERE current_status <> 'livree' AND (current_status = 'incident' OR estimated_delivery < date('now','+2 hours'))`), 'alert', '/admin/expeditions?retard=1', 'danger']);
  }
  if (can(user, 'messages')) counters.push(['messages', 'Messages non lus', await q("SELECT COUNT(*) FROM messages WHERE status = 'non_lu'"), 'mail', '/admin/messages', 'blue']);
  if (can(user, 'carrieres')) counters.push(['carrieres', 'Candidatures reçues', await q("SELECT COUNT(*) FROM applications WHERE status = 'recue'"), 'users', '/admin/carrieres', 'blue']);
  if (can(user, 'departs')) counters.push(['departs', 'Départs dans les 30 jours', await q(`SELECT COUNT(*) FROM departures WHERE is_published = 1 AND departure_at BETWEEN ${NOW} AND datetime('now','+2 hours','+30 days')`), 'calendar', '/admin/departs', 'blue']);

  // Devis par mois sur 12 mois (graphique SVG)
  let chart = '';
  if (can(user, 'devis')) {
    const rows = await all(c.db, `SELECT substr(created_at, 1, 7) AS m, COUNT(*) AS n FROM quotes
      WHERE created_at >= date('now','+2 hours','start of month','-11 months') GROUP BY m`);
    const byMonth = Object.fromEntries(rows.map((r) => [r.m, r.n]));
    const months = [];
    const now = new Date(Date.now() + 7200000);
    for (let i = 11; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const key = d.toISOString().slice(0, 7);
      months.push([key, byMonth[key] || 0]);
    }
    chart = quotesChart(months);
  }

  const recentQuotes = can(user, 'devis') ? await all(c.db, 'SELECT reference, contact_name, origin_city, dest_city, status, created_at FROM quotes ORDER BY id DESC LIMIT 5') : [];
  const log = user.role === 'super_admin'
    ? await all(c.db, 'SELECT l.*, u.full_name FROM activity_log l LEFT JOIN users u ON u.id = l.user_id ORDER BY l.id DESC LIMIT 10')
    : await all(c.db, 'SELECT l.*, u.full_name FROM activity_log l LEFT JOIN users u ON u.id = l.user_id WHERE l.user_id = ? ORDER BY l.id DESC LIMIT 10', user.id);

  const shortcuts = [
    ['actualites', 'Nouvelle actualité', '/admin/actualites/nouveau', 'file'],
    ['evenements', 'Nouvel événement', '/admin/evenements/nouveau', 'calendar'],
    ['expeditions', 'Nouvelle expédition', '/admin/expeditions/nouveau', 'truck'],
    ['departs', 'Nouveau départ', '/admin/departs/nouveau', 'route'],
  ].filter(([k]) => can(user, k));

  // Valeurs de démonstration encore à confirmer
  let demo = null;
  if (user.role === 'super_admin' || user.role === 'editeur') {
    demo = await one(c.db, `SELECT
      (SELECT COUNT(*) FROM key_figures WHERE is_confirmed = 0 AND is_active = 1) AS figures,
      (SELECT COUNT(*) FROM tariffs WHERE is_confirmed = 0) AS tariffs,
      (SELECT COUNT(*) FROM corridors WHERE is_confirmed = 0) AS corridors,
      (SELECT COUNT(*) FROM services WHERE is_active = 1 AND lead_time_confirmed = 0 AND lead_time_fr IS NOT NULL) AS lead_times,
      (SELECT COUNT(*) FROM pages WHERE needs_validation = 1) AS pages`);
  }
  // Rappel de sauvegarde (plus de 7 jours)
  let backupWarning = false;
  if (user.role === 'super_admin') {
    const last = c.setting('last_backup_at');
    backupWarning = !last || Date.now() - new Date(last.replace(' ', 'T') + '+02:00').getTime() > 7 * 86400000;
  }
  const statusLabel = { nouveau: 'Nouveau', en_etude: 'En étude', devis_envoye: 'Devis envoyé', accepte: 'Accepté', refuse: 'Refusé', archive: 'Archivé' };

  return adminLayout(c, {
    title: 'Tableau de bord', module: 'dashboard',
    flash: c.url.searchParams.get('mdp') ? { text: 'Mot de passe enregistré.' } : c.url.searchParams.get('interdit') ? { type: 'error', text: 'Vous n\'avez pas accès à ce module.' } : null,
  }, html`
  <h1 class="admin-h1">Bonjour ${user.full_name.split(' ')[0]}</h1>

  ${backupWarning ? html`<div class="notice notice--warn">${icon('alert')} Aucune sauvegarde exportée depuis plus de 7 jours. <a href="/admin/sauvegarde">Exporter une sauvegarde</a>. Cloudflare garde aussi 30 jours d'historique de la base (Time Travel).</div>` : ''}

  ${shortcuts.length ? html`<div class="shortcuts">${shortcuts.map(([, label, href, ic]) => html`<a class="btn btn--primary" href="${href}">${icon(ic)}${label}</a>`)}</div>` : ''}

  ${counters.length ? html`
  <div class="counters">
    ${counters.map(([, label, n, ic, href, tone]) => html`
    <a class="counter counter--${tone}${n > 0 ? ' has-value' : ''}" href="${href}">
      <span class="counter__icon">${icon(ic)}</span>
      <span class="counter__value">${n}</span>
      <span class="counter__label">${label}</span>
    </a>`)}
  </div>` : ''}

  <div class="dash-grid">
    ${chart ? html`<section class="panel"><h2>Demandes de devis par mois</h2>${chart}</section>` : ''}
    ${recentQuotes.length ? html`
    <section class="panel">
      <h2>Dernières demandes de devis</h2>
      <ul class="mini-list">
        ${recentQuotes.map((r) => html`<li><a href="/admin/devis/${r.reference}"><strong>${r.reference}</strong> · ${r.contact_name}</a><br><small>${r.origin_city} → ${r.dest_city} · ${c.formatDate(r.created_at, true)}</small> <span class="tag tag--${r.status}">${statusLabel[r.status]}</span></li>`)}
      </ul>
    </section>` : ''}
    ${demo && (demo.figures || demo.tariffs || demo.corridors || demo.pages) ? html`
    <section class="panel panel--warn">
      <h2>${icon('alert')} Valeurs de démonstration à confirmer</h2>
      <p>Ces contenus sont visibles sur le site mais n'ont pas encore été validés par l'entreprise :</p>
      <ul>
        ${demo.figures ? html`<li>${demo.figures} chiffre(s) clé(s) de l'accueil</li>` : ''}
        ${demo.lead_times ? html`<li>${demo.lead_times} délai(s) indicatif(s) de services</li>` : ''}
        ${demo.corridors ? html`<li>${demo.corridors} corridor(s) (délais, postes frontaliers)</li>` : ''}
        ${demo.tariffs ? html`<li>${demo.tariffs} tarif(s) de la grille indicative</li>` : ''}
        ${demo.pages ? html`<li>${demo.pages} texte(s) de page à faire valider (à propos, juridique)</li>` : ''}
      </ul>
    </section>` : ''}
    <section class="panel">
      <h2>${user.role === 'super_admin' ? '10 dernières actions' : 'Mes dernières actions'}</h2>
      ${log.length ? html`<ul class="mini-list">${log.map((l) => html`<li><strong>${ACTION_LABELS[l.action] || l.action}</strong>${l.details ? ' : ' + l.details : ''}<br><small>${l.full_name || 'Système'} · ${c.formatDate(l.created_at, true)} · ${l.ip || ''}</small></li>`)}</ul>` : html`<p class="muted">Aucune action enregistrée.</p>`}
      ${can(user, 'journal') ? html`<a href="/admin/journal">Voir tout le journal</a>` : ''}
    </section>
  </div>`);
}

/** Histogramme SVG accessible (avec tableau de données équivalent pour les lecteurs d'écran). */
function quotesChart(months) {
  const W = 600, H = 220, pad = 28, max = Math.max(4, ...months.map(([, n]) => n));
  const bw = (W - pad * 2) / months.length;
  const monthNames = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const label = (k) => monthNames[Number(k.slice(5, 7)) - 1];
  return html`
  <figure class="chart">
    <svg viewBox="0 0 ${W} ${H + 30}" role="img" aria-label="Histogramme des demandes de devis sur 12 mois">
      ${[0, 0.5, 1].map((f) => html`<line x1="${pad}" x2="${W - pad}" y1="${H - f * (H - 20)}" y2="${H - f * (H - 20)}" class="chart__grid"/><text x="${pad - 6}" y="${H - f * (H - 20) + 4}" class="chart__axis" text-anchor="end">${Math.round(max * f)}</text>`)}
      ${months.map(([k, n], i) => {
        const h = (n / max) * (H - 20);
        const x = pad + i * bw + bw * 0.18;
        return html`<g><rect class="chart__bar" x="${x.toFixed(1)}" y="${(H - h).toFixed(1)}" width="${(bw * 0.64).toFixed(1)}" height="${Math.max(h, n ? 2 : 0).toFixed(1)}" rx="3"><title>${label(k)} ${k.slice(0, 4)} : ${n}</title></rect>
          ${n ? html`<text x="${(x + bw * 0.32).toFixed(1)}" y="${(H - h - 5).toFixed(1)}" class="chart__val" text-anchor="middle">${n}</text>` : ''}
          <text x="${(x + bw * 0.32).toFixed(1)}" y="${H + 18}" class="chart__axis" text-anchor="middle">${label(k)}</text></g>`;
      })}
    </svg>
    <table class="sr-only"><caption>Demandes de devis par mois</caption><tbody>${months.map(([k, n]) => html`<tr><th>${k}</th><td>${n}</td></tr>`)}</tbody></table>
  </figure>`;
}

/** Module pas encore construit (étape 5). */
export function placeholderPage(c, key) {
  const m = moduleByKey[key];
  return adminLayout(c, { title: m[1], module: key }, html`
  <div class="panel">
    <h1>${m[1]}</h1>
    <p>Ce module sera disponible à la prochaine mise à jour de l'espace d'administration.</p>
    <p><a href="/admin">Retour au tableau de bord</a></p>
  </div>`);
}
