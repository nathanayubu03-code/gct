/**
 * Le nom de l'entreprise et son slogan ne doivent jamais être traduits par le
 * navigateur (Chrome traduisait « GLOBAL CARGO TRANSPORT » en « Transport mondial
 * de fret »). On les entoure de translate="no", seulement dans le texte visible :
 * jamais dans les attributs, les scripts, les styles, le titre ou les champs.
 */
const BRAND = /(GLOBAL CARGO TRANSPORT(?: SARL)?|Global Cargo Transport(?: SARL)?|WE CAN CARRY THE WORLD|We can carry the world)/g;
const BRAND_ONE = new RegExp(BRAND.source);
const SKIP_BLOCK = /<(script|style|title|textarea|option)\b[\s\S]*?<\/\1>/gi;
export function protectBrand(page) {
  const parts = [];
  let last = 0;
  for (const m of page.matchAll(SKIP_BLOCK)) {
    parts.push([page.slice(last, m.index), true], [m[0], false]);
    last = m.index + m[0].length;
  }
  parts.push([page.slice(last), true]);
  return parts.map(([chunk, edit]) => (edit
    ? chunk.replace(/>([^<]+)</g, (all, text) => (BRAND_ONE.test(text)
      ? '>' + text.replace(BRAND, '<span translate="no">$1</span>') + '<'
      : all))
    : chunk)).join('');
}
