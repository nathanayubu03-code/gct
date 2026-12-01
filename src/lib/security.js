/**
 * Sécurité : en-têtes, nonce CSP, jetons de formulaire signés, limitation de fréquence.
 */
import { value, run } from './db.js';

/** Nonce aléatoire pour la politique de sécurité du contenu (CSP). */
export function makeNonce() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b));
}

export function securityHeaders(nonce, isHttps) {
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' https://unpkg.com https://static.cloudflareinsights.com`,
    `style-src 'self' 'nonce-${nonce}' https://fonts.googleapis.com https://unpkg.com`,
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://*.tile.openstreetmap.org https://i.ytimg.com",
    "media-src 'self'",
    "connect-src 'self' https://cloudflareinsights.com",
    'frame-src https://www.youtube-nocookie.com',
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  const h = {
    'Content-Security-Policy': csp.join('; '),
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
  if (isHttps) h['Strict-Transport-Security'] = 'max-age=31536000';
  return h;
}

// ---------------------------------------------------------------------
// Jetons des formulaires publics
// Contiennent le nom du formulaire et l'heure d'affichage, signés HMAC.
// Servent à la fois de protection CSRF, de délai minimal anti-robot et d'expiration,
// sans ouvrir de session pour chaque visiteur.
// ---------------------------------------------------------------------
const FORM_MIN_SECONDS = 4;
const FORM_MAX_SECONDS = 86400;

async function hmac(secret, message) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Signature HMAC-SHA256 en hexadécimal (liens de confirmation, jetons). */
export const sign = (secret, message) => hmac(secret, message);

/** Comparaison en temps constant. */
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function formToken(secret, form) {
  const ts = Math.floor(Date.now() / 1000);
  return `${ts}.${await hmac(secret, `${form}|${ts}`)}`;
}

/**
 * Vérifie un formulaire public. Renvoie '' si valide, sinon
 * 'spam' (champ piège rempli), 'invalid', 'too_fast' ou 'expired'.
 */
export async function verifyForm(secret, form, data, request) {
  if (data.get('website')) return 'spam';
  if (!sameOrigin(request)) return 'invalid';
  const m = /^(\d{10})\.([a-f0-9]{64})$/.exec(String(data.get('_ft') || ''));
  if (!m) return 'invalid';
  if (!safeEqual(await hmac(secret, `${form}|${m[1]}`), m[2])) return 'invalid';
  const age = Math.floor(Date.now() / 1000) - Number(m[1]);
  if (age < FORM_MIN_SECONDS) return 'too_fast';
  if (age > FORM_MAX_SECONDS) return 'expired';
  return '';
}

/** La requête POST vient-elle de notre propre site ? */
export function sameOrigin(request) {
  const src = request.headers.get('Origin') || request.headers.get('Referer') || '';
  if (!src || src === 'null') return true;
  try {
    return new URL(src).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

/**
 * Limitation de fréquence par IP. Renvoie true si la limite est dépassée.
 * Ex. rateLimited(db, ip, 'tracking', 20, 600) : 20 requêtes par 10 minutes.
 */
export async function rateLimited(db, ip, bucket, max, windowSeconds) {
  const count = await value(db,
    `SELECT COUNT(*) FROM rate_limits WHERE bucket = ? AND ip = ? AND created_at > datetime('now','+2 hours', ?)`,
    bucket, ip, `-${windowSeconds} seconds`);
  if (count >= max) return true;
  await run(db, 'INSERT INTO rate_limits (bucket, ip) VALUES (?, ?)', bucket, ip);
  if (Math.random() < 0.02) {
    await run(db, "DELETE FROM rate_limits WHERE created_at < datetime('now','+2 hours','-2 days')");
  }
  return false;
}
