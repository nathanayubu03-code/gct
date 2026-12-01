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

/** Table des routes : chemin → fonction. Complétée à chaque étape. */
const ROUTES = {
  '/': homePage,
  '/newsletter': newsletterHandler,
  '/robots.txt': robotsTxt,
};

/** Adresses de l'ancienne version PHP redirigées vers les nouvelles. */
const LEGACY = { '/index.php': '/' };

async function handle(request, env) {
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

  // Mode maintenance (l'admin, à l'étape 4, pourra continuer à voir le site)
  let status = 200;
  let out;
  if (c.setting('maintenance_mode') === '1' && !url.pathname.startsWith('/admin') && url.pathname !== '/robots.txt') {
    status = 503;
    out = maintenancePage(c);
  } else {
    const route = ROUTES[url.pathname];
    if (route) {
      out = await route(c);
    } else {
      status = 404;
      out = await notFoundPage(c);
    }
  }
  if (out instanceof Response) return out;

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
