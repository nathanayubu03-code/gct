-- Historique des modifications et corbeille de l'admin.
-- Avant chaque modification ou suppression, l'ancienne version est copiée ici.
-- On peut alors revenir en arrière (fiche > Historique) ou récupérer un élément supprimé (Corbeille).
CREATE TABLE revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity TEXT NOT NULL,            -- table concernée
  entity_id INTEGER NOT NULL,
  action TEXT NOT NULL,            -- 'update' ou 'delete'
  module TEXT NULL,                -- clé du module (droits d'accès à la restauration)
  label TEXT NULL,                 -- « Actualités », « Services »...
  title TEXT NULL,                 -- titre de l'élément au moment de la copie
  view_url TEXT NULL,              -- fiche admin de l'élément
  snapshot TEXT NOT NULL,          -- ligne complète en JSON
  user_id INTEGER NULL,
  restored_at TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours'))
);
CREATE INDEX idx_revisions_entity ON revisions (entity, entity_id, id);
CREATE INDEX idx_revisions_action ON revisions (action, created_at);
