-- GLOBAL CARGO TRANSPORT : structure de la base D1 (SQLite chez Cloudflare)
-- Toutes les dates sont stockées à l'heure de Goma (UTC+2).

CREATE TABLE roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT  NOT NULL,  -- super_admin, operations, commercial, editeur
  name TEXT NOT NULL,
  description TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  UNIQUE (slug)
);

CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role_id INTEGER NOT NULL,
  username TEXT  NOT NULL,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT  NULL,
  password_hash TEXT NOT NULL,
  must_change_password INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  reset_token_hash TEXT NULL,  -- SHA-256 du jeton envoyé par e-mail
  reset_expires_at TEXT NULL,
  last_login_at TEXT NULL,
  last_login_ip TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  UNIQUE (username),
  UNIQUE (email),
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles (id)
);

CREATE TABLE login_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip TEXT  NOT NULL,
  username TEXT NULL,
  success INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours'))
);

CREATE TABLE rate_limits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bucket TEXT NOT NULL,  -- ex. 'tracking', 'quote', 'contact'
  ip TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours'))
);

CREATE TABLE activity_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NULL,
  action TEXT  NOT NULL,  -- login, logout, create, update, delete, export...
  entity TEXT  NULL,  -- quotes, shipments, posts...
  entity_id INTEGER NULL,
  details TEXT NULL,
  ip TEXT  NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  CONSTRAINT fk_log_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE counters (
  name TEXT NOT NULL,  -- 'shipment', 'quote'
  year INTEGER NOT NULL,
  value INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  PRIMARY KEY (name, year)
);

CREATE TABLE settings (
  skey TEXT NOT NULL,
  svalue TEXT NULL,
  label TEXT NULL,  -- libellé affiché dans l'admin
  group_name TEXT NOT NULL DEFAULT 'general',
  is_secret INTEGER NOT NULL DEFAULT 0,  -- mot de passe SMTP : jamais réaffiché
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  PRIMARY KEY (skey)
);

CREATE TABLE services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  mode TEXT  NOT NULL,  -- road, air, sea, lake, rail, customs, warehouse, other
  icon TEXT  NOT NULL DEFAULT 'truck',
  title_fr TEXT NOT NULL,
  title_en TEXT NULL,
  title_sw TEXT NULL,
  summary_fr TEXT NULL,
  summary_en TEXT NULL,
  summary_sw TEXT NULL,
  body_fr TEXT NULL,  -- présentation (HTML nettoyé)
  body_en TEXT NULL,
  audience_fr TEXT NULL,  -- pour qui (une ligne = un élément)
  audience_en TEXT NULL,
  included_fr TEXT NULL,  -- ce qui est inclus
  included_en TEXT NULL,
  steps_fr TEXT NULL,  -- comment ça marche
  steps_en TEXT NULL,
  documents_fr TEXT NULL,  -- documents à fournir
  documents_en TEXT NULL,
  lead_time_fr TEXT NULL,  -- délais indicatifs
  lead_time_en TEXT NULL,
  lead_time_confirmed INTEGER NOT NULL DEFAULT 0,
  image TEXT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 0,
  show_on_home INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  UNIQUE (slug)
);

CREATE TABLE service_faq (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  service_id INTEGER NOT NULL,
  question_fr TEXT NOT NULL,
  question_en TEXT NULL,
  answer_fr TEXT NOT NULL,
  answer_en TEXT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  CONSTRAINT fk_sfaq_service FOREIGN KEY (service_id) REFERENCES services (id) ON DELETE CASCADE
);

CREATE TABLE pages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  title_fr TEXT NOT NULL,
  title_en TEXT NULL,
  body_fr TEXT NULL,
  body_en TEXT NULL,
  meta_description_fr TEXT NULL,
  meta_description_en TEXT NULL,
  image TEXT NULL,
  needs_validation INTEGER NOT NULL DEFAULT 1,  -- texte de départ à faire valider
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  UNIQUE (slug)
);

CREATE TABLE key_figures (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label_fr TEXT NOT NULL,
  label_en TEXT NULL,
  label_sw TEXT NULL,
  value INTEGER NOT NULL DEFAULT 0,
  prefix TEXT NULL,
  suffix TEXT NULL,
  icon TEXT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_confirmed INTEGER NOT NULL DEFAULT 0,  -- 0 = valeur de démonstration
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours'))
);

CREATE TABLE sectors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'parcel',
  name_fr TEXT NOT NULL,
  name_en TEXT NULL,
  needs_fr TEXT NULL,
  needs_en TEXT NULL,
  answer_fr TEXT NULL,
  answer_en TEXT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  UNIQUE (slug)
);

CREATE TABLE fleet (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type_fr TEXT NOT NULL,
  type_en TEXT NULL,
  capacity TEXT NULL,
  quantity INTEGER NULL,
  image TEXT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_confirmed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours'))
);

CREATE TABLE team_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  position_fr TEXT NOT NULL,
  position_en TEXT NULL,
  photo TEXT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours'))
);

CREATE TABLE corridors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  name_fr TEXT NOT NULL,
  name_en TEXT NULL,
  zone TEXT NOT NULL DEFAULT 'interieur',  -- nord, central, lacustre, interieur, ouest, sud
  modes TEXT NOT NULL DEFAULT 'road',  -- liste séparée par des virgules
  border_posts TEXT NULL,
  lead_time_fr TEXT NULL,
  lead_time_en TEXT NULL,
  remarks_fr TEXT NULL,
  remarks_en TEXT NULL,
  line_style TEXT NOT NULL DEFAULT 'solid',  -- solid, dashed (connexion), water
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  is_confirmed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  UNIQUE (slug)
);

CREATE TABLE corridor_points (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  corridor_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'CD',
  x INTEGER NOT NULL,
  y INTEGER NOT NULL,
  is_border INTEGER NOT NULL DEFAULT 0,  -- poste frontalier
  is_hub INTEGER NOT NULL DEFAULT 0,  -- ville principale (étiquette affichée)
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  CONSTRAINT fk_cp_corridor FOREIGN KEY (corridor_id) REFERENCES corridors (id) ON DELETE CASCADE
);

CREATE TABLE quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL,  -- DEV-AAAA-NNNN
  status TEXT NOT NULL DEFAULT 'nouveau' CHECK (status IN ('nouveau','en_etude','devis_envoye','accepte','refuse','archive')),
  modes TEXT NOT NULL,
  origin_city TEXT NOT NULL,
  origin_country TEXT  NOT NULL,
  dest_city TEXT NOT NULL,
  dest_country TEXT  NOT NULL,
  pickup_date TEXT NULL,
  goods_nature TEXT NOT NULL,
  category TEXT  NOT NULL DEFAULT 'generale',
  packages_count INTEGER NULL,
  container_type TEXT  NULL,
  weight_kg REAL NULL,
  volume_m3 REAL NULL,
  dimensions TEXT NULL,
  chargeable_kg REAL NULL,
  declared_value REAL NULL,
  declared_currency TEXT NULL DEFAULT 'USD',
  incoterm TEXT NULL,
  extra_services TEXT NULL,
  contact_name TEXT NOT NULL,
  organization TEXT NULL,
  phone TEXT  NOT NULL,
  email TEXT NULL,
  reply_pref TEXT NOT NULL DEFAULT 'whatsapp' CHECK (reply_pref IN ('appel','whatsapp','email')),
  message TEXT NULL,
  estimate_usd REAL NULL,
  assigned_to INTEGER NULL,
  internal_notes TEXT NULL,
  shipment_id INTEGER NULL,
  lang TEXT NOT NULL DEFAULT 'fr',
  ip TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  UNIQUE (reference),
  CONSTRAINT fk_quotes_user FOREIGN KEY (assigned_to) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT fk_quotes_shipment FOREIGN KEY (shipment_id) REFERENCES shipments (id) ON DELETE SET NULL
);

CREATE TABLE quote_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quote_id INTEGER NOT NULL,
  stored_name TEXT NOT NULL,  -- nom aléatoire dans /uploads/private
  original_name TEXT NOT NULL,
  mime TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  CONSTRAINT fk_qf_quote FOREIGN KEY (quote_id) REFERENCES quotes (id) ON DELETE CASCADE
);

CREATE TABLE quote_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quote_id INTEGER NOT NULL,
  user_id INTEGER NULL,
  change_text TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  CONSTRAINT fk_qh_quote FOREIGN KEY (quote_id) REFERENCES quotes (id) ON DELETE CASCADE,
  CONSTRAINT fk_qh_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE shipments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tracking_number TEXT NOT NULL,  -- GCT-AAAA-NNNNNN
  quote_id INTEGER NULL,
  client_name TEXT NOT NULL,
  client_contact TEXT NULL,
  client_phone TEXT  NULL,
  client_email TEXT NULL,
  mode TEXT  NOT NULL,
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  goods_description TEXT NOT NULL,
  packages_count INTEGER NULL,
  weight_kg REAL NULL,
  volume_m3 REAL NULL,
  current_status TEXT NOT NULL DEFAULT 'enregistree',
  estimated_delivery TEXT NULL,
  delivered_at TEXT NULL,
  internal_notes TEXT NULL,
  created_by INTEGER NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  UNIQUE (tracking_number),
  CONSTRAINT fk_shipments_quote FOREIGN KEY (quote_id) REFERENCES quotes (id) ON DELETE SET NULL,
  CONSTRAINT fk_shipments_user FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE shipment_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shipment_id INTEGER NOT NULL,
  status TEXT  NOT NULL,
  event_at TEXT NOT NULL,
  location TEXT NULL,
  public_comment TEXT NULL,  -- visible par le client
  internal_note TEXT NULL,  -- visible uniquement dans l'admin
  created_by INTEGER NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  CONSTRAINT fk_se_shipment FOREIGN KEY (shipment_id) REFERENCES shipments (id) ON DELETE CASCADE,
  CONSTRAINT fk_se_user FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE shipment_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shipment_id INTEGER NOT NULL,
  label TEXT NULL,
  stored_name TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  uploaded_by INTEGER NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  CONSTRAINT fk_sf_shipment FOREIGN KEY (shipment_id) REFERENCES shipments (id) ON DELETE CASCADE,
  CONSTRAINT fk_sf_user FOREIGN KEY (uploaded_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE departures (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mode TEXT  NOT NULL,
  kind_fr TEXT NULL,  -- ex. « Convoi routier », « Traversée lac Kivu »
  kind_en TEXT NULL,
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  departure_at TEXT NOT NULL,
  cutoff_at TEXT NULL,  -- date limite de dépôt
  capacity_status TEXT NOT NULL DEFAULT 'disponible' CHECK (capacity_status IN ('disponible','presque_complet','complet')),
  notes_fr TEXT NULL,
  notes_en TEXT NULL,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours'))
);

CREATE TABLE post_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  name_fr TEXT NOT NULL,
  name_en TEXT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  UNIQUE (slug)
);

CREATE TABLE posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NULL,
  slug TEXT NOT NULL,
  title_fr TEXT NOT NULL,
  title_en TEXT NULL,
  excerpt_fr TEXT NULL,
  excerpt_en TEXT NULL,
  body_fr TEXT NULL,
  body_en TEXT NULL,
  cover_image TEXT NULL,
  cover_alt TEXT NULL,
  tags TEXT NULL,
  status TEXT NOT NULL DEFAULT 'brouillon' CHECK (status IN ('brouillon','publie','programme')),
  published_at TEXT NULL,
  meta_title TEXT NULL,
  meta_description TEXT NULL,
  author_id INTEGER NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  UNIQUE (slug),
  CONSTRAINT fk_posts_cat FOREIGN KEY (category_id) REFERENCES post_categories (id) ON DELETE SET NULL,
  CONSTRAINT fk_posts_author FOREIGN KEY (author_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  title_fr TEXT NOT NULL,
  title_en TEXT NULL,
  description_fr TEXT NULL,
  description_en TEXT NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT NULL,
  location TEXT NULL,
  lat REAL NULL,
  lng REAL NULL,
  image TEXT NULL,
  registration_url TEXT NULL,
  status TEXT NOT NULL DEFAULT 'brouillon' CHECK (status IN ('brouillon','publie','annule')),
  is_featured INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  UNIQUE (slug)
);

CREATE TABLE albums (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  title_fr TEXT NOT NULL,
  title_en TEXT NULL,
  description_fr TEXT NULL,
  description_en TEXT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  UNIQUE (slug)
);

CREATE TABLE media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  album_id INTEGER NULL,
  type TEXT NOT NULL DEFAULT 'image' CHECK (type IN ('image','video','document')),
  usage_tag TEXT NULL,  -- ex. 'download' pour la page Outils
  stored_name TEXT NULL,  -- fichier dans /uploads/media
  original_name TEXT NULL,
  mime TEXT NULL,
  size_bytes INTEGER NULL,
  width INTEGER NULL,
  height INTEGER NULL,
  video_url TEXT NULL,  -- lien YouTube ou fichier MP4 léger
  title_fr TEXT NULL,
  title_en TEXT NULL,
  alt_fr TEXT NOT NULL DEFAULT '',  -- texte alternatif obligatoire pour les images
  alt_en TEXT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  uploaded_by INTEGER NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  CONSTRAINT fk_media_album FOREIGN KEY (album_id) REFERENCES albums (id) ON DELETE SET NULL,
  CONSTRAINT fk_media_user FOREIGN KEY (uploaded_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  title_fr TEXT NOT NULL,
  title_en TEXT NULL,
  location TEXT NOT NULL DEFAULT 'Goma',
  contract_type TEXT  NOT NULL DEFAULT 'CDI',
  deadline TEXT NULL,
  description_fr TEXT NULL,
  description_en TEXT NULL,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  UNIQUE (slug)
);

CREATE TABLE applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id INTEGER NULL,  -- NULL = candidature spontanée
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT  NOT NULL,
  cover_letter TEXT NULL,
  cv_stored_name TEXT NOT NULL,
  cv_original_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'recue' CHECK (status IN ('recue','en_revue','entretien','retenue','non_retenue')),
  notes TEXT NULL,
  ip TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  CONSTRAINT fk_app_job FOREIGN KEY (job_id) REFERENCES jobs (id) ON DELETE SET NULL
);

CREATE TABLE testimonials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author_name TEXT NOT NULL,
  organization TEXT NULL,
  author_role TEXT NULL,
  content_fr TEXT NOT NULL,
  content_en TEXT NULL,
  consent INTEGER NOT NULL DEFAULT 0,  -- accord écrit de la personne
  is_validated INTEGER NOT NULL DEFAULT 0,  -- publié uniquement si validé ET consentement
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours'))
);

CREATE TABLE partners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  logo TEXT NULL,
  url TEXT NULL,
  kind TEXT NOT NULL DEFAULT 'partenaire' CHECK (kind IN ('client','partenaire')),
  authorization_obtained INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours'))
);

CREATE TABLE messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  phone TEXT  NULL,
  email TEXT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'non_lu' CHECK (status IN ('non_lu','lu','archive')),
  lang TEXT NOT NULL DEFAULT 'fr',
  ip TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours'))
);

CREATE TABLE newsletter (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'fr',
  unsubscribe_token TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'actif' CHECK (status IN ('actif','desinscrit')),
  ip TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  UNIQUE (email),
  UNIQUE (unsubscribe_token)
);

CREATE TABLE faq (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  theme TEXT NOT NULL,  -- devis, delais, douane, assurance, paiement, suivi, litiges
  question_fr TEXT NOT NULL,
  question_en TEXT NULL,
  answer_fr TEXT NOT NULL,
  answer_en TEXT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours'))
);

CREATE TABLE resources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('glossaire','restriction','document_type')),
  title_fr TEXT NOT NULL,
  title_en TEXT NULL,
  body_fr TEXT NULL,
  body_en TEXT NULL,
  level TEXT NULL,  -- interdit / restreint (pour kind = restriction)
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours'))
);

CREATE TABLE tariffs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mode TEXT  NOT NULL,
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  price_per_kg REAL NULL,
  price_per_m3 REAL NULL,
  minimum_charge REAL NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  is_confirmed INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours'))
);

CREATE TABLE alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  message_fr TEXT NOT NULL,
  message_en TEXT NULL,
  message_sw TEXT NULL,
  link_url TEXT NULL,
  level TEXT NOT NULL DEFAULT 'info' CHECK (level IN ('info','attention','urgent')),
  starts_at TEXT NULL,
  ends_at TEXT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+2 hours'))
);

CREATE INDEX idx_users_role ON users (role_id);
CREATE INDEX idx_login_ip_date ON login_attempts (ip, created_at);
CREATE INDEX idx_login_user_date ON login_attempts (username, created_at);
CREATE INDEX idx_rl ON rate_limits (bucket, ip, created_at);
CREATE INDEX idx_log_user ON activity_log (user_id);
CREATE INDEX idx_log_date ON activity_log (created_at);
CREATE INDEX idx_log_entity ON activity_log (entity, entity_id);
CREATE INDEX idx_settings_group ON settings (group_name);
CREATE INDEX idx_services_active ON services (is_active, sort_order);
CREATE INDEX idx_sfaq_service ON service_faq (service_id, sort_order);
CREATE INDEX idx_cp_corridor ON corridor_points (corridor_id, sort_order);
CREATE INDEX idx_quotes_status ON quotes (status, created_at);
CREATE INDEX idx_quotes_assigned ON quotes (assigned_to);
CREATE INDEX idx_quotes_search ON quotes (contact_name, phone);
CREATE INDEX idx_qf_quote ON quote_files (quote_id);
CREATE INDEX idx_qh_quote ON quote_history (quote_id);
CREATE INDEX idx_shipments_status ON shipments (current_status, estimated_delivery);
CREATE INDEX idx_shipments_client ON shipments (client_name);
CREATE INDEX idx_se_shipment ON shipment_events (shipment_id, event_at);
CREATE INDEX idx_sf_shipment ON shipment_files (shipment_id);
CREATE INDEX idx_dep_date ON departures (is_published, departure_at);
CREATE INDEX idx_posts_pub ON posts (status, published_at);
CREATE INDEX idx_posts_cat ON posts (category_id);
CREATE INDEX idx_events_date ON events (status, starts_at);
CREATE INDEX idx_media_album ON media (album_id, sort_order);
CREATE INDEX idx_media_usage ON media (usage_tag);
CREATE INDEX idx_jobs_pub ON jobs (is_published, deadline);
CREATE INDEX idx_app_job ON applications (job_id);
CREATE INDEX idx_app_status ON applications (status, created_at);
CREATE INDEX idx_testi_pub ON testimonials (is_validated, consent, sort_order);
CREATE INDEX idx_partners_pub ON partners (is_published, authorization_obtained, sort_order);
CREATE INDEX idx_messages_status ON messages (status, created_at);
CREATE INDEX idx_faq_theme ON faq (is_published, theme, sort_order);
CREATE INDEX idx_res_kind ON resources (kind, is_published, sort_order);
CREATE INDEX idx_tariffs_route ON tariffs (mode, origin, destination);
CREATE INDEX idx_alerts_active ON alerts (is_active, starts_at, ends_at);

-- Mise à jour automatique de updated_at
CREATE TRIGGER trg_roles_updated AFTER UPDATE ON roles FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE roles SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_users_updated AFTER UPDATE ON users FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE users SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_login_attempts_updated AFTER UPDATE ON login_attempts FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE login_attempts SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_rate_limits_updated AFTER UPDATE ON rate_limits FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE rate_limits SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_activity_log_updated AFTER UPDATE ON activity_log FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE activity_log SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_counters_updated AFTER UPDATE ON counters FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE counters SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_settings_updated AFTER UPDATE ON settings FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE settings SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_services_updated AFTER UPDATE ON services FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE services SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_service_faq_updated AFTER UPDATE ON service_faq FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE service_faq SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_pages_updated AFTER UPDATE ON pages FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE pages SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_key_figures_updated AFTER UPDATE ON key_figures FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE key_figures SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_sectors_updated AFTER UPDATE ON sectors FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE sectors SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_fleet_updated AFTER UPDATE ON fleet FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE fleet SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_team_members_updated AFTER UPDATE ON team_members FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE team_members SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_corridors_updated AFTER UPDATE ON corridors FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE corridors SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_corridor_points_updated AFTER UPDATE ON corridor_points FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE corridor_points SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_quotes_updated AFTER UPDATE ON quotes FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE quotes SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_quote_files_updated AFTER UPDATE ON quote_files FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE quote_files SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_quote_history_updated AFTER UPDATE ON quote_history FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE quote_history SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_shipments_updated AFTER UPDATE ON shipments FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE shipments SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_shipment_events_updated AFTER UPDATE ON shipment_events FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE shipment_events SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_shipment_files_updated AFTER UPDATE ON shipment_files FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE shipment_files SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_departures_updated AFTER UPDATE ON departures FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE departures SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_post_categories_updated AFTER UPDATE ON post_categories FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE post_categories SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_posts_updated AFTER UPDATE ON posts FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE posts SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_events_updated AFTER UPDATE ON events FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE events SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_albums_updated AFTER UPDATE ON albums FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE albums SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_media_updated AFTER UPDATE ON media FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE media SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_jobs_updated AFTER UPDATE ON jobs FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE jobs SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_applications_updated AFTER UPDATE ON applications FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE applications SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_testimonials_updated AFTER UPDATE ON testimonials FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE testimonials SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_partners_updated AFTER UPDATE ON partners FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE partners SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_messages_updated AFTER UPDATE ON messages FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE messages SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_newsletter_updated AFTER UPDATE ON newsletter FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE newsletter SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_faq_updated AFTER UPDATE ON faq FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE faq SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_resources_updated AFTER UPDATE ON resources FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE resources SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_tariffs_updated AFTER UPDATE ON tariffs FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE tariffs SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
CREATE TRIGGER trg_alerts_updated AFTER UPDATE ON alerts FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE alerts SET updated_at = datetime('now','+2 hours') WHERE rowid = NEW.rowid; END;
