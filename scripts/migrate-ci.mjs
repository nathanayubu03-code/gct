/**
 * Étape automatique avant chaque déploiement (section [build] de wrangler.toml).
 *
 * Sur les serveurs de construction de Cloudflare (Workers Builds), applique les
 * migrations de la base D1 « gct-db » qui ne l'ont pas encore été : création des
 * tables au premier déploiement, puis seulement les nouvelles migrations.
 * Wrangler tient la liste des migrations appliquées : rien n'est jamais rejoué,
 * aucune donnée saisie dans l'admin n'est effacée.
 *
 * Sur un ordinateur (npm run dev), ce script ne fait rien : la base locale se
 * prépare avec « npm run dev », qui applique les migrations en local.
 */
import { execSync } from 'node:child_process';

const onCloudflareBuild = process.env.WORKERS_CI === '1' || process.env.WORKERS_CI === 'true';

if (!onCloudflareBuild) {
  console.log('[migrations] Hors des serveurs Cloudflare : rien à faire.');
  process.exit(0);
}

console.log('[migrations] Application des migrations de la base gct-db…');
try {
  execSync('npx wrangler d1 migrations apply gct-db --remote', { stdio: 'inherit', env: { ...process.env, CI: 'true' } });
  console.log('[migrations] Base à jour.');
} catch (err) {
  console.error('[migrations] ÉCHEC : la base n\'a pas pu être mise à jour. Le déploiement est arrêté pour éviter un site cassé.');
  console.error('[migrations] Cause la plus fréquente : le jeton de construction n\'a pas la permission « D1 : Modifier ».');
  process.exit(1);
}
