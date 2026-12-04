/**
 * Routage de l'espace d'administration (/admin...).
 * Toute page, sauf connexion et récupération de mot de passe, exige une session valide
 * ET le rôle correspondant au module, vérifié ici côté serveur.
 */
import { securityHeaders } from '../lib/security.js';
import { protectBrand } from '../lib/brand.js';
import { currentUser, cookieName } from './auth.js';
import { can, moduleByKey } from './permissions.js';
import {
  setupPage, loginPage, logoutHandler, changePasswordPage, forgotPage, resetPage, dashboardPage,
} from './pages.js';
import { handleResource } from './crud.js';
import { trashModule } from './revisions.js';
import * as R from './resources.js';
import { quotesModule, messagesModule, applicationsModule, shipmentsModule, careersTabs } from './modules-clients.js';
import {
  mediaModule, mediaTabs, newsletterModule, settingsModule, usersModule, journalModule, backupModule,
  tariffSettingsPanel, saveTariffSettings,
} from './modules-system.js';

const res = (r) => (c, rest) => handleResource(c, r, rest);

/** Module → fonction(c, reste de l'adresse). */
const HANDLERS = {
  devis: quotesModule,
  messages: messagesModule,
  expeditions: shipmentsModule,
  departs: res(R.departs),
  corridors: res(R.corridors),
  tarifs: (c, rest) => (rest === 'reglages' ? saveTariffSettings(c) : handleResource(c, { ...R.tarifs, tabs: tariffSettingsPanel }, rest)),
  alertes: res(R.alertes),
  actualites: res(R.actualites),
  evenements: res(R.evenements),
  services: res(R.services),
  temoignages: res(R.temoignages),
  partenaires: res(R.partenaires),
  pages: (c, rest) => {
    const [sub, ...more] = (rest || '').split('/');
    const r = R.PAGES_SUBS[sub || 'textes'];
    return r ? handleResource(c, r, more.join('/')) : null;
  },
  medias: (c, rest) => {
    if (rest === 'albums' || (rest || '').startsWith('albums/')) {
      return handleResource(c, { ...R.albums, tabs: () => mediaTabs('albums') }, rest.slice(7));
    }
    return mediaModule(c, rest);
  },
  carrieres: (c, rest) => {
    if (rest === 'candidatures' || (rest || '').startsWith('candidatures/')) return applicationsModule(c, rest.slice(13));
    return handleResource(c, { ...R.offres, tabs: () => careersTabs('offres') }, rest);
  },
  newsletter: newsletterModule,
  parametres: settingsModule,
  utilisateurs: usersModule,
  corbeille: trashModule,
  journal: journalModule,
  sauvegarde: backupModule,
};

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
  const res = out instanceof Response ? out : new Response(protectBrand(String(out)), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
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
  const rest = path.split('/').slice(3).join('/');
  const out = await HANDLERS[key](c, rest);
  return out ?? new Response('Page introuvable', { status: 404 });
}
