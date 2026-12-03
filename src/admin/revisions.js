/**
 * Historique des versions et corbeille.
 * Avant chaque modification ou suppression faite dans l'admin, la ligne complète est
 * copiée dans « revisions ». On peut ensuite revenir à une version ou récupérer un
 * élément supprimé. Les tables restaurables sont celles déclarées par les modules.
 */
import { html } from '../lib/html.js';
import { all, one, run, value } from '../lib/db.js';
import { icon } from '../lib/util.js';
import { adminLayout } from './layout.js';
import { csrfOk, logActivity } from './auth.js';
import { can } from './permissions.js';
import { csrfInput, redirectTo, flashFrom, pageTitle, table, pager, pageNumber } from './ui.js';

const KEEP_VERSIONS = 30;   // versions gardées par élément
const KEEP_DAYS = 180;      // durée de conservation dans la corbeille
const SKIP = new Set(['id', 'created_at', 'updated_at']);

/** Les deux lignes ont-elles le même contenu (hors dates techniques) ? */
const same = (a, b) => Object.keys(b).every((k) => SKIP.has(k) || String(a[k] ?? '') === String(b[k] ?? ''));

/**
 * Copie la ligne avant modification ou suppression. Ne bloque jamais l'action :
 * une erreur ici est seulement notée dans les journaux.
 * meta = { module, label, title, viewUrl, next } (next = valeurs qui vont être écrites)
 */
export async function snapshot(c, entity, row, action, meta = {}) {
  if (!row?.id) return;
  if (action === 'update' && meta.next && same(row, meta.next)) return; // rien ne change
  try {
    await run(c.db,
      `INSERT INTO revisions (entity, entity_id, action, module, label, title, view_url, snapshot, user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      entity, row.id, action, meta.module || null, meta.label || null, String(meta.title || '').slice(0, 200) || null,
      meta.viewUrl || null, JSON.stringify(row), c._user?.id ?? null);
    // Ménage : on garde les dernières versions de chaque élément, et la corbeille 6 mois
    await run(c.db,
      `DELETE FROM revisions WHERE entity = ? AND entity_id = ? AND action = 'update' AND id NOT IN
         (SELECT id FROM revisions WHERE entity = ? AND entity_id = ? AND action = 'update' ORDER BY id DESC LIMIT ${KEEP_VERSIONS})`,
      entity, row.id, entity, row.id);
    await run(c.db, `DELETE FROM revisions WHERE created_at < datetime('now','+2 hours','-${KEEP_DAYS} days')`);
  } catch (err) {
    console.error('Copie de sauvegarde impossible :', err);
  }
}

/** Colonnes réelles de la table (une version ancienne peut contenir une colonne supprimée depuis). */
async function columnsOf(c, table) {
  if (!/^[a-z_]+$/.test(table)) return [];
  return (await all(c.db, `PRAGMA table_info(${table})`)).map((r) => r.name);
}

/** Bloc « Historique » affiché sous le formulaire d'une fiche. */
export async function historySection(c, entity, id, action) {
  const rows = await all(c.db,
    `SELECT r.id, r.created_at, r.title, u.full_name FROM revisions r LEFT JOIN users u ON u.id = r.user_id
     WHERE r.entity = ? AND r.entity_id = ? AND r.action = 'update' ORDER BY r.id DESC LIMIT 10`, entity, id);
  return html`
  <section class="panel history" aria-labelledby="hist-title">
    <h2 id="hist-title">${icon('clock')} Historique des modifications</h2>
    ${rows.length ? html`
    <p class="hint">Une erreur ? Revenez à la version d'avant. La version actuelle est elle-même gardée : vous pouvez annuler le retour.</p>
    <ul class="history__list">
      ${rows.map((r) => html`<li>
        <span>Version remplacée le <strong>${c.formatDate(r.created_at, true)}</strong>${r.full_name ? html` par ${r.full_name}` : ''}</span>
        <form method="post" action="${action}" class="inline-form" data-confirm="Revenir à la version remplacée le ${c.formatDate(r.created_at, true)} ?">
          ${csrfInput(c)}<input type="hidden" name="rev" value="${r.id}">
          <button class="btn btn--ghost btn--sm" type="submit">${icon('arrow-right')}Revenir à cette version</button>
        </form>
      </li>`)}
    </ul>` : html`<p class="hint">Aucune modification pour l'instant. Après chaque enregistrement, la version précédente sera gardée ici.</p>`}
  </section>`;
}

/** Retour à une version (POST, jeton CSRF déjà vérifié par l'appelant). */
export async function restoreVersion(c, entity, row, data, meta) {
  const rev = await one(c.db, `SELECT * FROM revisions WHERE id = ? AND entity = ? AND entity_id = ? AND action = 'update'`,
    Number(data.get('rev')) || 0, entity, row.id);
  if (!rev) return { error: 'Version introuvable.' };
  const old = JSON.parse(rev.snapshot);
  const cols = (await columnsOf(c, entity)).filter((k) => !SKIP.has(k) && k in old);
  await snapshot(c, entity, row, 'update', meta); // la version actuelle reste récupérable
  try {
    await run(c.db, `UPDATE ${entity} SET ${cols.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...cols.map((k) => old[k]), row.id);
  } catch (err) {
    return { error: 'Impossible de revenir à cette version (une autre fiche utilise peut-être la même adresse).' };
  }
  await logActivity(c, 'restore', entity, row.id, `${meta.label || entity} : retour à la version du ${rev.created_at}`);
  return { ok: true };
}

// ---------------------------------------------------------------------
// Corbeille (/admin/corbeille)
// ---------------------------------------------------------------------

export async function trashModule(c, rest) {
  const m = /^(\d+)\/(restaurer|oublier)$/.exec(rest || '');
  if (m && c.request.method === 'POST') return trashAction(c, Number(m[1]), m[2]);
  if (rest) return null;
  const page = pageNumber(c);
  const per = 25;
  const [total, rows] = await Promise.all([
    value(c.db, "SELECT COUNT(*) FROM revisions WHERE action = 'delete' AND restored_at IS NULL"),
    all(c.db,
      `SELECT r.id, r.label, r.title, r.module, r.created_at, u.full_name FROM revisions r LEFT JOIN users u ON u.id = r.user_id
       WHERE r.action = 'delete' AND r.restored_at IS NULL ORDER BY r.id DESC LIMIT ? OFFSET ?`, per, (page - 1) * per),
  ]);
  const btn = (r, act, label, cls, confirm) => html`
    <form method="post" action="/admin/corbeille/${r.id}/${act}" class="inline-form" data-confirm="${confirm}">
      ${csrfInput(c)}<button class="btn ${cls} btn--sm" type="submit">${label}</button>
    </form>`;
  return adminLayout(c, { title: 'Corbeille', module: 'corbeille', flash: flashFrom(c) }, html`
  ${pageTitle('Corbeille')}
  <p class="intro">Les éléments supprimés dans l'admin restent ici ${KEEP_DAYS / 30} mois. « Récupérer » les remet exactement comme avant la suppression.</p>
  ${table(['Élément', 'Rubrique', 'Supprimé le', 'Par', ''], rows.map((r) => [
    r.title || '(sans titre)', r.label || '', c.formatDate(r.created_at, true), r.full_name || '',
    can(c._user, r.module) ? html`<div class="btn-row">${btn(r, 'restaurer', 'Récupérer', 'btn--primary', 'Récupérer cet élément ?')}${btn(r, 'oublier', 'Effacer', 'btn--ghost', 'Effacer définitivement de la corbeille ?')}</div>` : '',
  ]), 'La corbeille est vide.')}
  ${pager(c, page, total, per)}`);
}

async function trashAction(c, id, act) {
  const data = await c.request.formData();
  if (!csrfOk(c, data)) return new Response('Jeton de sécurité invalide.', { status: 403 });
  const rev = await one(c.db, "SELECT * FROM revisions WHERE id = ? AND action = 'delete' AND restored_at IS NULL", id);
  if (!rev) return redirectTo(c, '/admin/corbeille?erreur=' + encodeURIComponent('Élément introuvable.'));
  if (!can(c._user, rev.module)) return new Response('Accès refusé.', { status: 403 });
  if (act === 'oublier') {
    await run(c.db, 'DELETE FROM revisions WHERE id = ?', id);
    await logActivity(c, 'delete', 'revisions', id, `Corbeille : « ${rev.title || ''} » effacé définitivement`);
    return redirectTo(c, '/admin/corbeille?ok=supprime');
  }
  const old = JSON.parse(rev.snapshot);
  const cols = (await columnsOf(c, rev.entity)).filter((k) => k in old);
  if (!cols.length) return redirectTo(c, '/admin/corbeille?erreur=' + encodeURIComponent('Cette rubrique n\'existe plus.'));
  try {
    await run(c.db, `INSERT INTO ${rev.entity} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`, ...cols.map((k) => old[k]));
  } catch (err) {
    console.error(err);
    return redirectTo(c, '/admin/corbeille?erreur=' + encodeURIComponent('Récupération impossible : un élément avec la même adresse existe déjà. Renommez-le puis réessayez.'));
  }
  await run(c.db, `UPDATE revisions SET restored_at = datetime('now','+2 hours') WHERE id = ?`, id);
  await logActivity(c, 'restore', rev.entity, rev.entity_id, `${rev.label || rev.entity} : « ${rev.title || ''} » récupéré de la corbeille`);
  return redirectTo(c, (rev.view_url || '/admin/corbeille') + '?ok=recupere');
}
