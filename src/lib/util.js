/**
 * Contexte de requête et fonctions communes au site public et à l'admin.
 */
import { raw } from './html.js';
import { all } from './db.js';
import { detectLang, makeT, makeTr, DEFAULT_LANG } from './i18n.js';
import { makeNonce } from './security.js';

// ---------------------------------------------------------------------
// Paramètres du site (table settings), gardés 60 s en mémoire
// ---------------------------------------------------------------------
let settingsCache = { at: 0, data: null };

export async function loadSettings(db, force = false) {
  if (!force && settingsCache.data && Date.now() - settingsCache.at < 60000) return settingsCache.data;
  const rows = await all(db, 'SELECT skey, svalue FROM settings');
  const data = Object.fromEntries(rows.map((r) => [r.skey, r.svalue ?? '']));
  settingsCache = { at: Date.now(), data };
  return data;
}

export function clearSettingsCache() {
  settingsCache = { at: 0, data: null };
}

export function parseCookies(header) {
  const out = {};
  for (const part of (header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

/**
 * Construit le contexte d'une requête : langue, traductions, paramètres,
 * nonce CSP, IP réelle du visiteur, aides d'affichage.
 */
export async function createContext(request, env) {
  const url = new URL(request.url);
  const settings = await loadSettings(env.DB);
  const setting = (k, def = '') => (settings[k] !== undefined && settings[k] !== '' ? settings[k] : def);
  const active = setting('languages_active', 'fr,en,sw').split(',').map((s) => s.trim()).filter(Boolean);
  const cookies = parseCookies(request.headers.get('Cookie'));
  const { lang, setCookie } = detectLang(url, cookies, active);
  const version = env.CF_VERSION_METADATA?.id?.slice(0, 8) || 'dev';

  const c = {
    request, env, url, cookies, settings, setting, lang, langs: active,
    db: env.DB,
    nonce: makeNonce(),
    // Chez Cloudflare, CF-Connecting-IP contient toujours l'IP réelle du visiteur
    ip: request.headers.get('CF-Connecting-IP') || '0.0.0.0',
    isHttps: url.protocol === 'https:',
    t: makeT(lang),
    tr: makeTr(lang),
    setLangCookie: setCookie,
    siteUrl: (env.SITE_URL || url.origin).replace(/\/$/, ''),
    /** Fichier statique avec version (cache vidé à chaque déploiement). */
    asset: (p) => `/${p.replace(/^\//, '')}?v=${version}`,
  };
  c.abs = (p = '/') => c.siteUrl + (p.startsWith('/') ? p : '/' + p);
  /** Adresse de la page courante dans une autre langue. */
  c.langUrl = (code) => {
    const u = new URL(url);
    u.searchParams.set('lang', code);
    return u.pathname + u.search;
  };
  c.formatDate = (d, withTime = false) => formatDate(c, d, withTime);
  c.dateBadge = (d) => dateBadge(c, d);
  return c;
}

// ---------------------------------------------------------------------
// Dates (stockées à l'heure de Goma : « AAAA-MM-JJ HH:MM:SS »)
// ---------------------------------------------------------------------
function parts(d) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(String(d || ''));
  return m ? { y: +m[1], mo: +m[2], d: +m[3], h: m[4] || '00', mi: m[5] || '00' } : null;
}

export function formatDate(c, d, withTime = false) {
  const p = parts(d);
  if (!p) return '';
  const months = c.t('months').split(',');
  let out = `${p.d} ${months[p.mo - 1]} ${p.y}`;
  if (withTime) out += ` ${c.t('at_time')} ${p.h}:${p.mi}`;
  return out;
}

export function dateBadge(c, d) {
  const p = parts(d);
  return p ? [String(p.d), c.t('months_short').split(',')[p.mo - 1]] : ['', ''];
}

/** Date ISO 8601 avec fuseau de Goma, pour l'attribut datetime et les données structurées. */
export function isoGoma(d) {
  const p = parts(d);
  return p ? `${p.y}-${String(p.mo).padStart(2, '0')}-${String(p.d).padStart(2, '0')}T${p.h}:${p.mi}:00+02:00` : '';
}

// ---------------------------------------------------------------------
// Affichage
// ---------------------------------------------------------------------

/** Icône du jeu SVG commun. */
export function icon(name, cls = '') {
  return raw(`<svg class="icon ${cls}" aria-hidden="true" focusable="false"><use href="/assets/img/icons.svg#${String(name).replace(/[^a-z0-9-]/g, '')}"></use></svg>`);
}

/** Champ « une ligne = un élément » → tableau. */
export const lines = (text) => String(text || '').split(/\r\n|\r|\n/).map((s) => s.trim()).filter(Boolean);

export function stripTags(s) {
  return String(s || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

export function excerpt(htmlText, len = 160) {
  const t = stripTags(htmlText);
  return t.length > len ? t.slice(0, len - 1).trimEnd() + '…' : t;
}

export function readingTime(htmlText) {
  return Math.max(1, Math.ceil(stripTags(htmlText).split(' ').length / 200));
}

export function slugify(text) {
  return String(text).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'page';
}

// ---------------------------------------------------------------------
// Téléphone, WhatsApp
// ---------------------------------------------------------------------

/** « +243810750453 » → « +243 810 750 453 ». */
export function phoneDisplay(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('243')) return `+243 ${d.slice(3, 6)} ${d.slice(6, 9)} ${d.slice(9)}`;
  return phone || '';
}

export const telHref = (phone) => 'tel:+' + String(phone || '').replace(/\D/g, '');

export function waLink(c, message = '') {
  const n = c.setting('whatsapp', c.setting('phone_1')).replace(/\D/g, '');
  return `https://wa.me/${n}` + (message ? `?text=${encodeURIComponent(message)}` : '');
}

/**
 * Numéro RDC accepté avec ou sans +243 : 0810750453, 810750453, +243 810 750 453.
 * Renvoie +243XXXXXXXXX, un numéro international nettoyé, ou '' si invalide.
 */
export function normalizePhone(rawPhone) {
  const s = String(rawPhone || '').trim();
  const d = s.replace(/\D/g, '');
  let m = /^0?([89]\d{8})$/.exec(d);
  if (m) return '+243' + m[1];
  if (/^243[89]\d{8}$/.test(d)) return '+' + d;
  if (s.startsWith('+') && d.length >= 8 && d.length <= 15) return '+' + d;
  return '';
}

export const companyPhones = (c) => ['phone_1', 'phone_2', 'phone_3'].map((k) => c.setting(k)).filter(Boolean);

export function socialLinks(c) {
  const names = { facebook: 'Facebook', linkedin: 'LinkedIn', instagram: 'Instagram', x: 'X', youtube: 'YouTube', tiktok: 'TikTok' };
  return Object.entries(names)
    .map(([k, label]) => ({ key: k, label, url: c.setting('social_' + k) }))
    .filter((s) => /^https:\/\//.test(s.url));
}

// ---------------------------------------------------------------------
// Référentiels
// ---------------------------------------------------------------------
export const MODES = {
  road: ['truck', 'mode_road'], air: ['plane', 'mode_air'], sea: ['ship', 'mode_sea'],
  lake: ['boat', 'mode_lake'], river: ['barge', 'mode_river'], rail: ['train', 'mode_rail'],
  customs: ['customs', 'mode_customs'], warehouse: ['warehouse', 'mode_warehouse'], other: ['parcel', 'mode_other'],
};
export const modeLabel = (c, m) => c.t((MODES[m] || MODES.other)[1]);
export const modeIcon = (m) => (MODES[m] || MODES.other)[0];

/** Statuts de suivi → famille de couleur. */
export const SHIPMENT_STATUSES = {
  enregistree: 'registered', collectee: 'transit', en_entrepot: 'transit', en_transit: 'transit',
  arrivee_port: 'transit', a_la_frontiere: 'transit', en_dedouanement: 'transit', dedouanee: 'transit',
  en_livraison: 'transit', livree: 'delivered', incident: 'incident',
};

export { DEFAULT_LANG };
