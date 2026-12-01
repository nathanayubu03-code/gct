/**
 * Multilingue : français par défaut, anglais, swahili.
 * Une traduction manquante retombe toujours sur le français.
 */
import fr from '../lang/fr.js';
import en from '../lang/en.js';
import sw from '../lang/sw.js';

export const DEFAULT_LANG = 'fr';
export const SUPPORTED = ['fr', 'en', 'sw'];
const STRINGS = { fr, en, sw };

/** Langue : ?lang=xx (mémorisée par cookie), sinon cookie, sinon français. */
export function detectLang(url, cookies, active) {
  const q = url.searchParams.get('lang');
  if (q && active.includes(q)) return { lang: q, setCookie: cookies.lang !== q };
  if (cookies.lang && active.includes(cookies.lang)) return { lang: cookies.lang, setCookie: false };
  return { lang: DEFAULT_LANG, setCookie: false };
}

export function makeT(lang) {
  return (key, vars = {}) => {
    let s = STRINGS[lang]?.[key] ?? STRINGS.fr[key] ?? key;
    for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  };
}

/** Champ traduit d'une ligne de base : tr(row, 'title') → title_en, sinon title_fr. */
export function makeTr(lang) {
  return (row, field) => {
    const v = row?.[`${field}_${lang}`];
    return v !== null && v !== undefined && String(v).trim() !== '' ? String(v) : String(row?.[`${field}_fr`] ?? '');
  };
}
