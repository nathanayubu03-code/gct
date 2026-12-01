/**
 * Authentification de l'espace d'administration.
 *
 * - Mots de passe : PBKDF2-SHA256, 100 000 itérations (maximum accepté par Cloudflare
 *   Workers), sel aléatoire de 16 octets par compte.
 * - Sessions : jeton aléatoire de 32 octets dans un cookie HttpOnly, Secure, SameSite=Strict ;
 *   seule son empreinte SHA-256 est en base. Nouveau jeton à chaque connexion.
 * - Déconnexion automatique après 30 minutes d'inactivité, durée maximale 12 heures.
 * - Blocage après 5 échecs en 15 minutes (par adresse IP et par identifiant).
 */
import { one, all, run, value } from '../lib/db.js';

const ITERATIONS = 100000;
export const IDLE_MINUTES = 30;
const MAX_HOURS = 12;
const LOCK_FAILURES = 5;
const LOCK_MINUTES = 15;

const enc = new TextEncoder();
const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (hex) => new Uint8Array(hex.match(/.{2}/g).map((h) => parseInt(h, 16)));
export const randomHex = (bytes = 32) => toHex(crypto.getRandomValues(new Uint8Array(bytes)));
export const sha256 = async (text) => toHex(await crypto.subtle.digest('SHA-256', enc.encode(text)));

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

async function pbkdf2(password, saltHex, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(saltHex), iterations }, key, 256);
  return toHex(bits);
}

/** Format stocké : pbkdf2$sha256$100000$sel$empreinte */
export async function hashPassword(password) {
  const salt = randomHex(16);
  return `pbkdf2$sha256$${ITERATIONS}$${salt}$${await pbkdf2(password, salt, ITERATIONS)}`;
}

export async function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 5 || parts[0] !== 'pbkdf2') return false;
  return safeEqual(await pbkdf2(password, parts[3], Number(parts[2])), parts[4]);
}

/** Empreinte factice : on calcule toujours un PBKDF2, même pour un identifiant inconnu (pas d'indice par le temps de réponse). */
const DUMMY = 'pbkdf2$sha256$100000$00000000000000000000000000000000$0000000000000000000000000000000000000000000000000000000000000000';

/**
 * Règles du mot de passe. Renvoie '' si valide, sinon une clé d'erreur en français.
 */
export function passwordProblem(password, username = '') {
  if (password.length < 10) return 'Le mot de passe doit contenir au moins 10 caractères.';
  if (password.length > 200) return 'Le mot de passe est trop long.';
  if (username && password.toLowerCase().includes(username.toLowerCase())) return 'Le mot de passe ne doit pas contenir l\'identifiant.';
  const common = ['motdepasse', 'password', '1234567890', 'azertyuiop', 'qwertyuiop', 'globalcargo', 'goma2026', 'admin12345'];
  if (common.some((w) => password.toLowerCase().includes(w))) return 'Ce mot de passe est trop courant. Choisissez une phrase plus personnelle.';
  if (new Set(password).size < 5) return 'Le mot de passe est trop répétitif.';
  return '';
}

// ---------------------------------------------------------------------
// Blocage après échecs répétés
// ---------------------------------------------------------------------

/** L'adresse IP ou l'identifiant ont-ils trop d'échecs récents ? Renvoie les minutes restantes, ou 0. */
export async function lockedFor(db, ip, username) {
  const window = `-${LOCK_MINUTES} minutes`;
  const row = await one(db,
    `SELECT
       (SELECT COUNT(*) FROM login_attempts WHERE success = 0 AND ip = ? AND created_at > datetime('now','+2 hours', ?)) AS by_ip,
       (SELECT COUNT(*) FROM login_attempts WHERE success = 0 AND username = ? AND created_at > datetime('now','+2 hours', ?)) AS by_user,
       (SELECT MIN(created_at) FROM (SELECT created_at FROM login_attempts WHERE success = 0 AND (ip = ? OR username = ?)
          AND created_at > datetime('now','+2 hours', ?) ORDER BY created_at DESC LIMIT ?)) AS oldest`,
    ip, window, username, window, ip, username, window, LOCK_FAILURES);
  if (row.by_ip < LOCK_FAILURES && row.by_user < LOCK_FAILURES) return 0;
  const oldest = new Date(row.oldest.replace(' ', 'T') + '+02:00').getTime();
  return Math.max(1, Math.ceil((oldest + LOCK_MINUTES * 60000 - Date.now()) / 60000));
}

export async function recordAttempt(db, ip, username, success) {
  await run(db, 'INSERT INTO login_attempts (ip, username, success) VALUES (?, ?, ?)', ip, username.slice(0, 190), success ? 1 : 0);
  if (success) {
    // Une connexion réussie efface les échecs précédents de ce compte
    await run(db, 'DELETE FROM login_attempts WHERE username = ? AND success = 0', username);
  }
  if (Math.random() < 0.05) await run(db, "DELETE FROM login_attempts WHERE created_at < datetime('now','+2 hours','-30 days')");
}

/**
 * Vérifie identifiant (ou e-mail) et mot de passe.
 * Renvoie { user } ou { error, locked }.
 */
export async function authenticate(c, login, password) {
  const username = login.trim().toLowerCase();
  const locked = await lockedFor(c.db, c.ip, username);
  if (locked) return { error: `Trop de tentatives. Réessayez dans ${locked} minute${locked > 1 ? 's' : ''}.`, locked: true };
  const user = await one(c.db,
    `SELECT u.*, r.slug AS role FROM users u JOIN roles r ON r.id = u.role_id
      WHERE lower(u.username) = ? OR lower(u.email) = ?`, username, username);
  const ok = await verifyPassword(password, user ? user.password_hash : DUMMY);
  if (!user || !ok || !user.is_active) {
    await recordAttempt(c.db, c.ip, username, false);
    // Message identique dans tous les cas : on ne révèle pas si le compte existe
    return { error: 'Identifiant ou mot de passe incorrect.' };
  }
  await recordAttempt(c.db, c.ip, username, true);
  return { user };
}

// ---------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------

export const cookieName = (c) => (c.isHttps ? '__Host-gct_admin' : 'gct_admin');

function cookie(c, value, maxAge) {
  return `${cookieName(c)}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${c.isHttps ? '; Secure' : ''}`;
}

/** Ouvre une session neuve (l'ancienne éventuelle est supprimée). Renvoie l'en-tête Set-Cookie. */
export async function createSession(c, user) {
  await destroySession(c);
  const token = randomHex(32);
  await run(c.db,
    `INSERT INTO sessions (token_hash, user_id, csrf_token, ip, user_agent, expires_at)
     VALUES (?, ?, ?, ?, ?, datetime('now','+2 hours', ?))`,
    await sha256(token), user.id, randomHex(32), c.ip, (c.request.headers.get('User-Agent') || '').slice(0, 250), `+${MAX_HOURS} hours`);
  await run(c.db, "UPDATE users SET last_login_at = datetime('now','+2 hours'), last_login_ip = ? WHERE id = ?", c.ip, user.id);
  if (Math.random() < 0.1) await run(c.db, "DELETE FROM sessions WHERE expires_at < datetime('now','+2 hours')");
  return cookie(c, token, MAX_HOURS * 3600);
}

/**
 * Charge l'utilisateur connecté, ou null.
 * Expire la session après 30 minutes d'inactivité.
 */
export async function currentUser(c) {
  if (c._user !== undefined) return c._user;
  c._user = null;
  const token = c.cookies[cookieName(c)];
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const s = await one(c.db,
    `SELECT s.id AS session_id, s.csrf_token, s.last_seen_at, u.*, r.slug AS role, r.name AS role_name
       FROM sessions s JOIN users u ON u.id = s.user_id JOIN roles r ON r.id = u.role_id
      WHERE s.token_hash = ? AND s.expires_at > datetime('now','+2 hours')
        AND s.last_seen_at > datetime('now','+2 hours', ?) AND u.is_active = 1`,
    await sha256(token), `-${IDLE_MINUTES} minutes`);
  if (!s) return null;
  // Mise à jour de l'activité au plus une fois par minute (économise les écritures)
  const last = new Date(s.last_seen_at.replace(' ', 'T') + '+02:00').getTime();
  if (Date.now() - last > 60000) {
    await run(c.db, "UPDATE sessions SET last_seen_at = datetime('now','+2 hours') WHERE id = ?", s.session_id);
  }
  c._user = s;
  return s;
}

/** Supprime la session courante. Renvoie l'en-tête Set-Cookie qui efface le cookie. */
export async function destroySession(c) {
  const token = c.cookies[cookieName(c)];
  if (token && /^[a-f0-9]{64}$/.test(token)) {
    await run(c.db, 'DELETE FROM sessions WHERE token_hash = ?', await sha256(token));
  }
  return cookie(c, '', 0);
}

export async function destroyAllSessions(db, userId) {
  await run(db, 'DELETE FROM sessions WHERE user_id = ?', userId);
}

// ---------------------------------------------------------------------
// Jeton CSRF lié à la session
// ---------------------------------------------------------------------

export function csrfOk(c, data) {
  const user = c._user;
  const sent = String(data.get('_csrf') || '');
  if (!user || !safeEqual(sent, user.csrf_token)) return false;
  const origin = c.request.headers.get('Origin') || c.request.headers.get('Referer') || '';
  if (!origin || origin === 'null') return true;
  try { return new URL(origin).host === c.url.host; } catch { return false; }
}

// ---------------------------------------------------------------------
// Journal d'activité
// ---------------------------------------------------------------------

export async function logActivity(c, action, entity = null, entityId = null, details = null) {
  try {
    await run(c.db,
      'INSERT INTO activity_log (user_id, action, entity, entity_id, details, ip) VALUES (?, ?, ?, ?, ?, ?)',
      c._user?.id ?? null, action, entity, entityId, details ? String(details).slice(0, 500) : null, c.ip);
  } catch (err) {
    console.error('Journal impossible :', err);
  }
}

export const userCount = (db) => value(db, 'SELECT COUNT(*) FROM users');
export const roles = (db) => all(db, 'SELECT * FROM roles ORDER BY id');
