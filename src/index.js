/**
 * GLOBAL CARGO TRANSPORT : point d'entrée du site sur Cloudflare Workers.
 *
 * Les fichiers de /public (CSS, JS, images) sont servis directement par Cloudflare.
 * Toutes les autres adresses arrivent ici et sont dirigées vers la bonne page.
 */
import { createContext } from './lib/util.js';
import { securityHeaders } from './lib/security.js';
import { homePage } from './pages/home.js';
import { notFoundPage, maintenancePage, newsletterHandler, robotsTxt } from './pages/misc.js';
import { aboutPage, sectorsPage } from './pages/about.js';
import { servicesPage, serviceDetailPage } from './pages/services.js';
import { corridorsPage, trackingPage } from './pages/corridors.js';
import { newsPage, postPage, eventsPage, eventPage, eventIcs } from './pages/news.js';
import { departuresPage, galleryPage, careersPage, jobPage, applicationSubmit } from './pages/ops.js';
import { faqPage, legalPage, contentPage, toolsPage } from './pages/info.js';
import { contactPage, contactSubmit, sitemapXml } from './pages/contact.js';
import { quotePage, quoteSubmit, quoteThanks } from './pages/quote.js';
import { handleAdmin } from './admin/router.js';
import { currentUser } from './admin/auth.js';

/** Même adresse : affichage en GET, traitement du formulaire en POST. */
const form = (show, submit) => (c, ...args) => (c.request.method === 'POST' ? submit(c, ...args) : show(c, ...args));

/** Routes fixes : chemin → fonction. */
const ROUTES = {
  '/': homePage,
  '/a-propos': aboutPage,
  '/services': servicesPage,
  '/secteurs': sectorsPage,
  '/corridors': corridorsPage,
  '/suivi': trackingPage,
  '/proforma': form(quotePage, quoteSubmit),
  '/proforma/merci': quoteThanks,
  // Anciennes adresses : redirigées vers les nouvelles (liens déjà partagés)
  '/devis': (c) => Response.redirect(c.url.origin + '/proforma' + c.url.search, 301),
  '/devis/merci': (c) => Response.redirect(c.url.origin + '/proforma/merci' + c.url.search, 301),
  '/outils': toolsPage,
  '/actualites': newsPage,
  '/evenements': eventsPage,
  '/departs': departuresPage,
  '/galerie': galleryPage,
  '/carrieres': form(careersPage, applicationSubmit),
  '/faq': faqPage,
  '/contact': form(contactPage, contactSubmit),
  '/mentions-legales': legalPage,
  '/confidentialite': (c) => contentPage(c, 'confidentialite'),
  '/conditions-generales': (c) => contentPage(c, 'conditions-generales'),
  '/newsletter': newsletterHandler,
  '/robots.txt': robotsTxt,
  '/sitemap.xml': sitemapXml,
};

/** Routes avec paramètre : [motif, fonction(c, ...captures)]. */
const SLUG = '([a-z0-9][a-z0-9-]{0,180})';
const PATTERNS = [
  [new RegExp(`^/services/${SLUG}$`), serviceDetailPage],
  [new RegExp(`^/actualites/${SLUG}$`), postPage],
  [new RegExp(`^/evenements/${SLUG}\\.ics$`), eventIcs],
  [new RegExp(`^/evenements/${SLUG}$`), eventPage],
  [new RegExp(`^/carrieres/${SLUG}$`), form(jobPage, applicationSubmit)],
];

/** Adresses qui acceptent un envoi de formulaire (POST). */
const POST_OK = /^\/(proforma|contact|carrieres(\/[a-z0-9-]+)?|newsletter)$/;

async function route(c) {
  if (c.request.method === 'POST' && !POST_OK.test(c.url.pathname)) {
    return new Response('Méthode non autorisée', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const exact = ROUTES[c.url.pathname];
  if (exact) return exact(c);
  for (const [re, fn] of PATTERNS) {
    const m = re.exec(c.url.pathname);
    if (m) return fn(c, ...m.slice(1));
  }
  return null;
}

/** Adresses de l'ancienne version PHP redirigées vers les nouvelles. */
const LEGACY = { '/index.php': '/' };

async function handle(request, env, ctx) {
  const url = new URL(request.url);

  // HTTPS obligatoire (Cloudflare le fait aussi avec « Always Use HTTPS »)
  if (url.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(url.hostname)) {
    url.protocol = 'https:';
    return Response.redirect(url.toString(), 301);
  }
  if (LEGACY[url.pathname]) return Response.redirect(url.origin + LEGACY[url.pathname], 301);

  // Barre finale superflue : /suivi/ → /suivi
  if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
    return Response.redirect(url.origin + url.pathname.replace(/\/+$/, '') + url.search, 301);
  }
  if (!['GET', 'HEAD', 'POST'].includes(request.method)) {
    return new Response('Méthode non autorisée', { status: 405, headers: { Allow: 'GET, HEAD, POST' } });
  }

  // Sans clé secrète, les formulaires ne peuvent pas être signés : on s'arrête avec un message clair
  if (!env.APP_SECRET || env.APP_SECRET.length < 32) {
    return new Response('Configuration incomplète : ajoutez le secret APP_SECRET (64 caractères) dans Cloudflare, Settings > Variables and Secrets. Voir install/README-INSTALLATION.md.', {
      status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  const c = await createContext(request, env);
  c.ctx = ctx;

  // Images et documents publics envoyés depuis la médiathèque (bucket R2, dossier media/)
  const media = /^\/media\/([a-f0-9]{32}\.(?:webp|jpg|png|pdf))$/.exec(url.pathname);
  if (media) {
    const obj = env.FILES ? await env.FILES.get('media/' + media[1]) : null;
    if (!obj) return new Response('Introuvable', { status: 404 });
    const h = new Headers({ 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' });
    obj.writeHttpMetadata(h);
    // Un PDF est toujours téléchargé, jamais affiché dans la page du site
    if (media[1].endsWith('.pdf')) h.set('Content-Disposition', 'attachment');
    h.set('Content-Security-Policy', "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox");
    return new Response(obj.body, { headers: h });
  }

  // Espace d'administration : routage et en-têtes à part
  if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) return handleAdmin(c);

  // Mode maintenance (l'admin, à l'étape 4, pourra continuer à voir le site)
  let status = 200;
  let out;
  // Mode maintenance : un membre de l'équipe connecté à l'admin continue à voir le site
  if (c.setting('maintenance_mode') === '1' && url.pathname !== '/robots.txt' && !(await currentUser(c))) {
    status = 503;
    out = maintenancePage(c);
  } else {
    out = await route(c);
    if (out === null) {
      status = 404;
      out = await notFoundPage(c);
    }
  }
  if (out instanceof Response) return out;
  // Une page qui renvoie la page 404 (slug inconnu) doit répondre avec le code 404
  if (out?.notFound) status = 404;
  if (out?.status) status = out.status;

  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-cache',
    Vary: 'Cookie',
    ...securityHeaders(c.nonce, c.isHttps),
  });
  if (status === 503) headers.set('Retry-After', '3600');
  if (c.setLangCookie) {
    headers.append('Set-Cookie', `lang=${c.lang}; Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly${c.isHttps ? '; Secure' : ''}`);
  }
  return new Response(request.method === 'HEAD' ? null : String(out), { status, headers });
}

export default {
  async fetch(request, env, ctx) {
    try {
      return await handle(request, env, ctx);
    } catch (err) {
      console.error(err && err.stack ? err.stack : err);
      const detail = env.APP_ENV === 'dev' ? `\n\n${err && err.stack}` : '';
      return new Response(`Une erreur est survenue. Réessayez dans un instant ou appelez-nous.${detail}`, {
        status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
  },
};
