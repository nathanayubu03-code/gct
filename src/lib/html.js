/**
 * Gabarits HTML sûrs.
 *
 * html`<p>${valeur}</p>` échappe automatiquement chaque valeur insérée :
 * un texte saisi dans un formulaire ou dans l'admin ne peut jamais injecter
 * de balise ou de script. Seul ce qui passe par raw() est inséré tel quel
 * (HTML produit par le code lui-même ou HTML d'article nettoyé).
 */

export class Raw {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}

/** Marque une chaîne comme HTML de confiance. */
export const raw = (s) => new Raw(String(s ?? ''));

const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Échappe un texte pour l'affichage HTML (contenu ou attribut). */
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => MAP[c]);

function render(v) {
  if (v === null || v === undefined || v === false) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(render).join('');
  return esc(v);
}

export function html(strings, ...values) {
  let out = '';
  strings.forEach((s, i) => {
    out += s;
    if (i < values.length) out += render(values[i]);
  });
  return new Raw(out);
}

/** N'accepte que les liens http(s), mailto:, tel: ou internes. Sinon renvoie '#'. */
export function safeUrl(u) {
  const s = String(u ?? '').trim();
  if (/^(https?:|mailto:|tel:)/i.test(s) || /^\/(?!\/)/.test(s) || s.startsWith('#')) return s;
  return '#';
}

/**
 * Nettoie le HTML saisi dans l'admin : balises autorisées uniquement,
 * aucun attribut d'événement, aucun style, aucun lien javascript:.
 */
export function cleanHtml(input) {
  const allowed = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'a', 'blockquote', 'img', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'th', 'td']);
  const allowedAttrs = { a: ['href', 'title'], img: ['src', 'alt', 'width', 'height'] };
  let s = String(input ?? '').replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|iframe|object|embed)[\s\S]*?<\/\1>/gi, '');
  return s.replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (tag, name, attrs) => {
    name = name.toLowerCase();
    if (!allowed.has(name)) return '';
    if (tag.startsWith('</')) return `</${name}>`;
    const keep = [];
    for (const m of attrs.matchAll(/([a-z-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
      const a = m[1].toLowerCase();
      const val = m[3] ?? m[4] ?? m[5] ?? '';
      if (!(allowedAttrs[name] || []).includes(a)) continue;
      if ((a === 'href' || a === 'src') && safeUrl(val) === '#') continue;
      keep.push(`${a}="${esc(val)}"`);
    }
    if (name === 'a') keep.push('rel="noopener"');
    if (name === 'img') {
      // Une image sans adresse valide n'a rien à afficher : on la retire
      if (!keep.some((k) => k.startsWith('src='))) return '';
      if (!keep.some((k) => k.startsWith('alt='))) keep.push('alt=""');
      keep.push('loading="lazy"');
    }
    return `<${name}${keep.length ? ' ' + keep.join(' ') : ''}>`;
  });
}
