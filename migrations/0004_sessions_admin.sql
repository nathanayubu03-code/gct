-- =====================================================================
-- Sessions de l'espace d'administration.
-- Le jeton du cookie n'est jamais stocké en clair : seule son empreinte
-- SHA-256 est en base. Une fuite de la base ne permet donc pas d'ouvrir une session.
-- =====================================================================
CREATE TABLE sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  csrf_token TEXT NOT NULL,
  ip TEXT NULL,
  user_agent TEXT NULL,
  last_seen_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  UNIQUE (token_hash),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_sessions_user ON sessions (user_id);
CREATE INDEX idx_sessions_expires ON sessions (expires_at);
