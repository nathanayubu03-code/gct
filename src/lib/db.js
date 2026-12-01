/**
 * Accès à la base D1. Toujours des requêtes préparées avec paramètres (?).
 */

export const NOW = "datetime('now','+2 hours')"; // heure de Goma (UTC+2, pas d'heure d'été)

export async function all(db, sql, ...params) {
  const r = await db.prepare(sql).bind(...params).all();
  return r.results || [];
}

export async function one(db, sql, ...params) {
  return (await db.prepare(sql).bind(...params).first()) ?? null;
}

export async function value(db, sql, ...params) {
  const row = await one(db, sql, ...params);
  return row ? Object.values(row)[0] : null;
}

export async function run(db, sql, ...params) {
  return db.prepare(sql).bind(...params).run();
}

/**
 * Prochain numéro annuel (GCT-AAAA-NNNNNN, DEV-AAAA-NNNN).
 * Une seule requête atomique : deux demandes simultanées ne reçoivent jamais le même numéro.
 */
export async function nextReference(db, counter, prefix, digits) {
  const year = Number(gomaNow().slice(0, 4));
  const n = await value(db,
    `INSERT INTO counters (name, year, value) VALUES (?, ?, 1)
     ON CONFLICT(name, year) DO UPDATE SET value = value + 1 RETURNING value`, counter, year);
  return `${prefix}-${year}-${String(n).padStart(digits, '0')}`;
}

/** Date et heure de Goma au format « AAAA-MM-JJ HH:MM:SS ». */
export function gomaNow() {
  return new Date(Date.now() + 2 * 3600 * 1000).toISOString().slice(0, 19).replace('T', ' ');
}
