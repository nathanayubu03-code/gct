/**
 * Routage de l'espace d'administration (/admin...).
 * Toute page, sauf connexion et récupération de mot de passe, exige une session valide
 * ET le rôle correspondant au module, vérifié ici côté serveur.
 */
import { securityHeaders } from '../lib/security.js';
import { currentUser, cookieName } from './auth.js';
import { can, moduleByKey } from './permissions.js';
import {
  setupPage, loginPage, logoutHandler, changePasswordPage, forgotPage, resetPage, dashboardPage, placeholderPage,
} from './pages.js';

const PUBLIC = {
  '/admin/installation': setupPage,
  '/admin/connexion': loginPage,
  '/admin/deconnexion': logoutHandler,
  '/admin/mot-de-passe-oublie': forgotPage,
  '/admin/reinitialiser': resetPage,
};

/** Adresse de module → clé de module (/admin/devis/DEV-2026-0001 → devis). */
const SLUG_TO_MODULE = Object.fromEntries(Object.values(moduleByKey).map((m) => [m[3].replace('/admin/', ''), m[0]]));

export async function handleAdmin(c) {
  const out = await route(c);
  const res = out instanceof Response ? out : new Response(String(out), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  // Pages privées : jamais en cache, jamais indexées
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(securityHeaders(c.nonce, c.isHttps))) headers.set(k, v);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  return new Response(res.body, { status: res.status, headers });
}

async function route(c) {
  const path = c.url.pathname.replace(/\/+$/, '') || '/admin';
  if (PUBLIC[path]) return PUBLIC[path](c);

  const user = await currentUser(c);
  if (!user) {
    const expired = Boolean(c.cookies[cookieName(c)]);
    const next = encodeURIComponent(path + c.url.search);
    return Response.redirect(`${c.url.origin}/admin/connexion?next=${next}${expired ? '&expire=1' : ''}`, 303);
  }
  // Petite requête envoyée par admin.js pour garder la session active pendant une saisie longue
  if (path === '/admin/ping') return new Response(null, { status: 204 });

  if (user.must_change_password && path !== '/admin/mot-de-passe') {
    return Response.redirect(`${c.url.origin}/admin/mot-de-passe`, 303);
  }
  if (path === '/admin/mot-de-passe') return changePasswordPage(c);
  if (path === '/admin') return dashboardPage(c);

  const slug = path.split('/')[2];
  const key = SLUG_TO_MODULE[slug];
  if (!key) return new Response('Page introuvable', { status: 404 });
  if (!can(user, key)) {
    // Contrôle serveur du rôle : accès refusé même si l'adresse est tapée à la main
    return new Response(null, { status: 303, headers: { Location: `${c.url.origin}/admin?interdit=1` } });
  }
  return placeholderPage(c, key);
}
