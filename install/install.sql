-- =====================================================================
-- GLOBAL CARGO TRANSPORT SARL : structure de la base de données
-- MySQL 5.7+ / MariaDB 10.3+, moteur InnoDB, encodage utf8mb4
-- Import : phpMyAdmin > Importer > install.sql, puis seed.sql
-- =====================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------
-- Utilisateurs, rôles, sécurité
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS roles;
CREATE TABLE roles (
  id          TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug        VARCHAR(40)  NOT NULL,             -- super_admin, operations, commercial, editeur
  name        VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_roles_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS users;
CREATE TABLE users (
  id                   INT UNSIGNED NOT NULL AUTO_INCREMENT,
  role_id              TINYINT UNSIGNED NOT NULL,
  username             VARCHAR(60)  NOT NULL,
  email                VARCHAR(190) NOT NULL,
  full_name            VARCHAR(150) NOT NULL,
  phone                VARCHAR(30)  NULL,
  password_hash        VARCHAR(255) NOT NULL,
  must_change_password TINYINT(1) NOT NULL DEFAULT 1,
  is_active            TINYINT(1) NOT NULL DEFAULT 1,
  reset_token_hash     CHAR(64) NULL,            -- SHA-256 du jeton envoyé par e-mail
  reset_expires_at     DATETIME NULL,
  last_login_at        DATETIME NULL,
  last_login_ip        VARCHAR(45) NULL,
  created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role (role_id),
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles (id) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS login_attempts;
CREATE TABLE login_attempts (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  ip         VARCHAR(45)  NOT NULL,
  username   VARCHAR(190) NULL,
  success    TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_login_ip_date (ip, created_at),
  KEY idx_login_user_date (username, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Limitation de fréquence générique (suivi, formulaires publics)
DROP TABLE IF EXISTS rate_limits;
CREATE TABLE rate_limits (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  bucket     VARCHAR(40) NOT NULL,              -- ex. 'tracking', 'quote', 'contact'
  ip         VARCHAR(45) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_rl (bucket, ip, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS activity_log;
CREATE TABLE activity_log (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED NULL,
  action     VARCHAR(40)  NOT NULL,             -- login, logout, create, update, delete, export...
  entity     VARCHAR(60)  NULL,                 -- quotes, shipments, posts...
  entity_id  INT UNSIGNED NULL,
  details    VARCHAR(500) NULL,
  ip         VARCHAR(45)  NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_log_user (user_id),
  KEY idx_log_date (created_at),
  KEY idx_log_entity (entity, entity_id),
  CONSTRAINT fk_log_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Compteurs annuels pour les numéros GCT-AAAA-NNNNNN et DEV-AAAA-NNNN
DROP TABLE IF EXISTS counters;
CREATE TABLE counters (
  name       VARCHAR(20) NOT NULL,              -- 'shipment', 'quote'
  year       SMALLINT UNSIGNED NOT NULL,
  value      INT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (name, year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Paramètres et contenus éditoriaux
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS settings;
CREATE TABLE settings (
  skey        VARCHAR(80) NOT NULL,
  svalue      TEXT NULL,
  label       VARCHAR(150) NULL,                -- libellé affiché dans l'admin
  group_name  VARCHAR(40) NOT NULL DEFAULT 'general',
  is_secret   TINYINT(1) NOT NULL DEFAULT 0,    -- mot de passe SMTP : jamais réaffiché
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (skey),
  KEY idx_settings_group (group_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS services;
CREATE TABLE services (
  id            SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug          VARCHAR(120) NOT NULL,
  mode          VARCHAR(30)  NOT NULL,          -- road, air, sea, lake, rail, customs, warehouse, other
  icon          VARCHAR(40)  NOT NULL DEFAULT 'truck',
  title_fr      VARCHAR(150) NOT NULL,
  title_en      VARCHAR(150) NULL,
  title_sw      VARCHAR(150) NULL,
  summary_fr    VARCHAR(400) NULL,
  summary_en    VARCHAR(400) NULL,
  summary_sw    VARCHAR(400) NULL,
  body_fr       MEDIUMTEXT NULL,                -- présentation (HTML nettoyé)
  body_en       MEDIUMTEXT NULL,
  audience_fr   TEXT NULL,                      -- pour qui (une ligne = un élément)
  audience_en   TEXT NULL,
  included_fr   TEXT NULL,                      -- ce qui est inclus
  included_en   TEXT NULL,
  steps_fr      TEXT NULL,                      -- comment ça marche
  steps_en      TEXT NULL,
  documents_fr  TEXT NULL,                      -- documents à fournir
  documents_en  TEXT NULL,
  lead_time_fr  VARCHAR(255) NULL,              -- délais indicatifs
  lead_time_en  VARCHAR(255) NULL,
  lead_time_confirmed TINYINT(1) NOT NULL DEFAULT 0,
  image         VARCHAR(255) NULL,
  sort_order    SMALLINT NOT NULL DEFAULT 0,
  is_active     TINYINT(1) NOT NULL DEFAULT 0,
  show_on_home  TINYINT(1) NOT NULL DEFAULT 1,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_services_slug (slug),
  KEY idx_services_active (is_active, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS service_faq;
CREATE TABLE service_faq (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  service_id  SMALLINT UNSIGNED NOT NULL,
  question_fr VARCHAR(300) NOT NULL,
  question_en VARCHAR(300) NULL,
  answer_fr   TEXT NOT NULL,
  answer_en   TEXT NULL,
  sort_order  SMALLINT NOT NULL DEFAULT 0,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_sfaq_service (service_id, sort_order),
  CONSTRAINT fk_sfaq_service FOREIGN KEY (service_id) REFERENCES services (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Pages et blocs de texte éditables (à propos, mot du gérant, juridique...)
DROP TABLE IF EXISTS pages;
CREATE TABLE pages (
  id                 SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug               VARCHAR(120) NOT NULL,
  title_fr           VARCHAR(200) NOT NULL,
  title_en           VARCHAR(200) NULL,
  body_fr            MEDIUMTEXT NULL,
  body_en            MEDIUMTEXT NULL,
  meta_description_fr VARCHAR(300) NULL,
  meta_description_en VARCHAR(300) NULL,
  image              VARCHAR(255) NULL,
  needs_validation   TINYINT(1) NOT NULL DEFAULT 1, -- texte de départ à faire valider
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pages_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS key_figures;
CREATE TABLE key_figures (
  id           TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  label_fr     VARCHAR(120) NOT NULL,
  label_en     VARCHAR(120) NULL,
  label_sw     VARCHAR(120) NULL,
  value        INT UNSIGNED NOT NULL DEFAULT 0,
  prefix       VARCHAR(10) NULL,
  suffix       VARCHAR(10) NULL,
  icon         VARCHAR(40) NULL,
  sort_order   SMALLINT NOT NULL DEFAULT 0,
  is_confirmed TINYINT(1) NOT NULL DEFAULT 0,  -- 0 = valeur de démonstration
  is_active    TINYINT(1) NOT NULL DEFAULT 1,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS sectors;
CREATE TABLE sectors (
  id          TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug        VARCHAR(80) NOT NULL,
  icon        VARCHAR(40) NOT NULL DEFAULT 'parcel',
  name_fr     VARCHAR(120) NOT NULL,
  name_en     VARCHAR(120) NULL,
  needs_fr    TEXT NULL,
  needs_en    TEXT NULL,
  answer_fr   TEXT NULL,
  answer_en   TEXT NULL,
  sort_order  SMALLINT NOT NULL DEFAULT 0,
  is_active   TINYINT(1) NOT NULL DEFAULT 1,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sectors_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS fleet;
CREATE TABLE fleet (
  id           SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  type_fr      VARCHAR(150) NOT NULL,
  type_en      VARCHAR(150) NULL,
  capacity     VARCHAR(100) NULL,
  quantity     SMALLINT UNSIGNED NULL,
  image        VARCHAR(255) NULL,
  sort_order   SMALLINT NOT NULL DEFAULT 0,
  is_confirmed TINYINT(1) NOT NULL DEFAULT 0,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS team_members;
CREATE TABLE team_members (
  id          SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name   VARCHAR(150) NOT NULL,
  position_fr VARCHAR(150) NOT NULL,
  position_en VARCHAR(150) NULL,
  photo       VARCHAR(255) NULL,
  sort_order  SMALLINT NOT NULL DEFAULT 0,
  is_published TINYINT(1) NOT NULL DEFAULT 0,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Corridors
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS corridors;
CREATE TABLE corridors (
  id            SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug          VARCHAR(80) NOT NULL,
  name_fr       VARCHAR(150) NOT NULL,
  name_en       VARCHAR(150) NULL,
  zone          VARCHAR(30) NOT NULL DEFAULT 'interieur', -- nord, central, lacustre, interieur, ouest, sud
  modes         VARCHAR(100) NOT NULL DEFAULT 'road',     -- liste séparée par des virgules
  border_posts  VARCHAR(255) NULL,
  lead_time_fr  VARCHAR(150) NULL,
  lead_time_en  VARCHAR(150) NULL,
  remarks_fr    TEXT NULL,
  remarks_en    TEXT NULL,
  line_style    VARCHAR(10) NOT NULL DEFAULT 'solid',     -- solid, dashed (connexion), water
  sort_order    SMALLINT NOT NULL DEFAULT 0,
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  is_confirmed  TINYINT(1) NOT NULL DEFAULT 0,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_corridors_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Points du tracé, dans l'ordre. x / y : coordonnées sur la carte SVG (viewBox 0 0 800 500)
DROP TABLE IF EXISTS corridor_points;
CREATE TABLE corridor_points (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  corridor_id SMALLINT UNSIGNED NOT NULL,
  name        VARCHAR(100) NOT NULL,
  country     CHAR(2) NOT NULL DEFAULT 'CD',
  x           SMALLINT NOT NULL,
  y           SMALLINT NOT NULL,
  is_border   TINYINT(1) NOT NULL DEFAULT 0,   -- poste frontalier
  is_hub      TINYINT(1) NOT NULL DEFAULT 0,   -- ville principale (étiquette affichée)
  sort_order  SMALLINT NOT NULL DEFAULT 0,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_cp_corridor (corridor_id, sort_order),
  CONSTRAINT fk_cp_corridor FOREIGN KEY (corridor_id) REFERENCES corridors (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Devis
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS quotes;
CREATE TABLE quotes (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  reference       VARCHAR(20) NOT NULL,         -- DEV-AAAA-NNNN
  status          ENUM('nouveau','en_etude','devis_envoye','accepte','refuse','archive') NOT NULL DEFAULT 'nouveau',
  modes           VARCHAR(100) NOT NULL,
  origin_city     VARCHAR(100) NOT NULL,
  origin_country  VARCHAR(80)  NOT NULL,
  dest_city       VARCHAR(100) NOT NULL,
  dest_country    VARCHAR(80)  NOT NULL,
  pickup_date     DATE NULL,
  goods_nature    VARCHAR(255) NOT NULL,
  category        VARCHAR(30)  NOT NULL DEFAULT 'generale',
  packages_count  INT UNSIGNED NULL,
  container_type  VARCHAR(20)  NULL,
  weight_kg       DECIMAL(12,2) NULL,
  volume_m3       DECIMAL(12,3) NULL,
  dimensions      VARCHAR(150) NULL,
  chargeable_kg   DECIMAL(12,2) NULL,
  declared_value  DECIMAL(14,2) NULL,
  declared_currency CHAR(3) NULL DEFAULT 'USD',
  incoterm        CHAR(3) NULL,
  extra_services  VARCHAR(255) NULL,
  contact_name    VARCHAR(150) NOT NULL,
  organization    VARCHAR(150) NULL,
  phone           VARCHAR(30)  NOT NULL,
  email           VARCHAR(190) NULL,
  reply_pref      ENUM('appel','whatsapp','email') NOT NULL DEFAULT 'whatsapp',
  message         TEXT NULL,
  estimate_usd    DECIMAL(12,2) NULL,
  assigned_to     INT UNSIGNED NULL,
  internal_notes  TEXT NULL,
  shipment_id     INT UNSIGNED NULL,
  lang            CHAR(2) NOT NULL DEFAULT 'fr',
  ip              VARCHAR(45) NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_quotes_ref (reference),
  KEY idx_quotes_status (status, created_at),
  KEY idx_quotes_assigned (assigned_to),
  KEY idx_quotes_search (contact_name, phone),
  CONSTRAINT fk_quotes_user FOREIGN KEY (assigned_to) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS quote_files;
CREATE TABLE quote_files (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  quote_id      INT UNSIGNED NOT NULL,
  stored_name   VARCHAR(100) NOT NULL,          -- nom aléatoire dans /uploads/private
  original_name VARCHAR(255) NOT NULL,
  mime          VARCHAR(100) NOT NULL,
  size_bytes    INT UNSIGNED NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_qf_quote (quote_id),
  CONSTRAINT fk_qf_quote FOREIGN KEY (quote_id) REFERENCES quotes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Historique des changements d'un devis (statut, attribution, notes)
DROP TABLE IF EXISTS quote_history;
CREATE TABLE quote_history (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  quote_id   INT UNSIGNED NOT NULL,
  user_id    INT UNSIGNED NULL,
  change_text VARCHAR(500) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_qh_quote (quote_id),
  CONSTRAINT fk_qh_quote FOREIGN KEY (quote_id) REFERENCES quotes (id) ON DELETE CASCADE,
  CONSTRAINT fk_qh_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Expéditions et suivi
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS shipments;
CREATE TABLE shipments (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  tracking_number    VARCHAR(20) NOT NULL,      -- GCT-AAAA-NNNNNN
  quote_id           INT UNSIGNED NULL,
  client_name        VARCHAR(150) NOT NULL,
  client_contact     VARCHAR(150) NULL,
  client_phone       VARCHAR(30)  NULL,
  client_email       VARCHAR(190) NULL,
  mode               VARCHAR(30)  NOT NULL,
  origin             VARCHAR(150) NOT NULL,
  destination        VARCHAR(150) NOT NULL,
  goods_description  VARCHAR(255) NOT NULL,
  packages_count     INT UNSIGNED NULL,
  weight_kg          DECIMAL(12,2) NULL,
  volume_m3          DECIMAL(12,3) NULL,
  current_status     VARCHAR(30) NOT NULL DEFAULT 'enregistree',
  estimated_delivery DATE NULL,
  delivered_at       DATETIME NULL,
  internal_notes     TEXT NULL,
  created_by         INT UNSIGNED NULL,
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_shipments_tracking (tracking_number),
  KEY idx_shipments_status (current_status, estimated_delivery),
  KEY idx_shipments_client (client_name),
  CONSTRAINT fk_shipments_quote FOREIGN KEY (quote_id) REFERENCES quotes (id) ON DELETE SET NULL,
  CONSTRAINT fk_shipments_user FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE quotes ADD CONSTRAINT fk_quotes_shipment FOREIGN KEY (shipment_id) REFERENCES shipments (id) ON DELETE SET NULL;

DROP TABLE IF EXISTS shipment_events;
CREATE TABLE shipment_events (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  shipment_id    INT UNSIGNED NOT NULL,
  status         VARCHAR(30)  NOT NULL,
  event_at       DATETIME NOT NULL,
  location       VARCHAR(150) NULL,
  public_comment VARCHAR(500) NULL,             -- visible par le client
  internal_note  VARCHAR(500) NULL,             -- visible uniquement dans l'admin
  created_by     INT UNSIGNED NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_se_shipment (shipment_id, event_at),
  CONSTRAINT fk_se_shipment FOREIGN KEY (shipment_id) REFERENCES shipments (id) ON DELETE CASCADE,
  CONSTRAINT fk_se_user FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS shipment_files;
CREATE TABLE shipment_files (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  shipment_id   INT UNSIGNED NOT NULL,
  label         VARCHAR(150) NULL,
  stored_name   VARCHAR(100) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  mime          VARCHAR(100) NOT NULL,
  size_bytes    INT UNSIGNED NOT NULL,
  uploaded_by   INT UNSIGNED NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_sf_shipment (shipment_id),
  CONSTRAINT fk_sf_shipment FOREIGN KEY (shipment_id) REFERENCES shipments (id) ON DELETE CASCADE,
  CONSTRAINT fk_sf_user FOREIGN KEY (uploaded_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Départs programmés
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS departures;
CREATE TABLE departures (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  mode             VARCHAR(30)  NOT NULL,
  kind_fr          VARCHAR(100) NULL,           -- ex. « Convoi routier », « Traversée lac Kivu »
  kind_en          VARCHAR(100) NULL,
  origin           VARCHAR(100) NOT NULL,
  destination      VARCHAR(100) NOT NULL,
  departure_at     DATETIME NOT NULL,
  cutoff_at        DATETIME NULL,               -- date limite de dépôt
  capacity_status  ENUM('disponible','presque_complet','complet') NOT NULL DEFAULT 'disponible',
  notes_fr         VARCHAR(300) NULL,
  notes_en         VARCHAR(300) NULL,
  is_published     TINYINT(1) NOT NULL DEFAULT 1,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_dep_date (is_published, departure_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Actualités et événements
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS post_categories;
CREATE TABLE post_categories (
  id         TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug       VARCHAR(80) NOT NULL,
  name_fr    VARCHAR(100) NOT NULL,
  name_en    VARCHAR(100) NULL,
  sort_order SMALLINT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pc_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS posts;
CREATE TABLE posts (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id      TINYINT UNSIGNED NULL,
  slug             VARCHAR(190) NOT NULL,
  title_fr         VARCHAR(220) NOT NULL,
  title_en         VARCHAR(220) NULL,
  excerpt_fr       VARCHAR(400) NULL,
  excerpt_en       VARCHAR(400) NULL,
  body_fr          MEDIUMTEXT NULL,
  body_en          MEDIUMTEXT NULL,
  cover_image      VARCHAR(255) NULL,
  cover_alt        VARCHAR(200) NULL,
  tags             VARCHAR(255) NULL,
  status           ENUM('brouillon','publie','programme') NOT NULL DEFAULT 'brouillon',
  published_at     DATETIME NULL,
  meta_title       VARCHAR(200) NULL,
  meta_description VARCHAR(300) NULL,
  author_id        INT UNSIGNED NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_posts_slug (slug),
  KEY idx_posts_pub (status, published_at),
  KEY idx_posts_cat (category_id),
  CONSTRAINT fk_posts_cat FOREIGN KEY (category_id) REFERENCES post_categories (id) ON DELETE SET NULL,
  CONSTRAINT fk_posts_author FOREIGN KEY (author_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS events;
CREATE TABLE events (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug             VARCHAR(190) NOT NULL,
  title_fr         VARCHAR(220) NOT NULL,
  title_en         VARCHAR(220) NULL,
  description_fr   MEDIUMTEXT NULL,
  description_en   MEDIUMTEXT NULL,
  starts_at        DATETIME NOT NULL,
  ends_at          DATETIME NULL,
  location         VARCHAR(200) NULL,
  lat              DECIMAL(9,6) NULL,
  lng              DECIMAL(9,6) NULL,
  image            VARCHAR(255) NULL,
  registration_url VARCHAR(255) NULL,
  status           ENUM('brouillon','publie','annule') NOT NULL DEFAULT 'brouillon',
  is_featured      TINYINT(1) NOT NULL DEFAULT 0,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_events_slug (slug),
  KEY idx_events_date (status, starts_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Médiathèque et galerie
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS albums;
CREATE TABLE albums (
  id             SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug           VARCHAR(120) NOT NULL,
  title_fr       VARCHAR(150) NOT NULL,
  title_en       VARCHAR(150) NULL,
  description_fr VARCHAR(400) NULL,
  description_en VARCHAR(400) NULL,
  sort_order     SMALLINT NOT NULL DEFAULT 0,
  is_published   TINYINT(1) NOT NULL DEFAULT 1,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_albums_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS media;
CREATE TABLE media (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  album_id      SMALLINT UNSIGNED NULL,
  type          ENUM('image','video','document') NOT NULL DEFAULT 'image',
  usage_tag     VARCHAR(40) NULL,               -- ex. 'download' pour la page Outils
  stored_name   VARCHAR(120) NULL,              -- fichier dans /uploads/media
  original_name VARCHAR(255) NULL,
  mime          VARCHAR(100) NULL,
  size_bytes    INT UNSIGNED NULL,
  width         SMALLINT UNSIGNED NULL,
  height        SMALLINT UNSIGNED NULL,
  video_url     VARCHAR(255) NULL,              -- lien YouTube ou fichier MP4 léger
  title_fr      VARCHAR(200) NULL,
  title_en      VARCHAR(200) NULL,
  alt_fr        VARCHAR(255) NOT NULL DEFAULT '',  -- texte alternatif obligatoire pour les images
  alt_en        VARCHAR(255) NULL,
  sort_order    SMALLINT NOT NULL DEFAULT 0,
  uploaded_by   INT UNSIGNED NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_media_album (album_id, sort_order),
  KEY idx_media_usage (usage_tag),
  CONSTRAINT fk_media_album FOREIGN KEY (album_id) REFERENCES albums (id) ON DELETE SET NULL,
  CONSTRAINT fk_media_user FOREIGN KEY (uploaded_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Carrières
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS jobs;
CREATE TABLE jobs (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug           VARCHAR(190) NOT NULL,
  title_fr       VARCHAR(200) NOT NULL,
  title_en       VARCHAR(200) NULL,
  location       VARCHAR(120) NOT NULL DEFAULT 'Goma',
  contract_type  VARCHAR(60)  NOT NULL DEFAULT 'CDI',
  deadline       DATE NULL,
  description_fr MEDIUMTEXT NULL,
  description_en MEDIUMTEXT NULL,
  is_published   TINYINT(1) NOT NULL DEFAULT 1,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_jobs_slug (slug),
  KEY idx_jobs_pub (is_published, deadline)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS applications;
CREATE TABLE applications (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  job_id           INT UNSIGNED NULL,           -- NULL = candidature spontanée
  full_name        VARCHAR(150) NOT NULL,
  email            VARCHAR(190) NOT NULL,
  phone            VARCHAR(30)  NOT NULL,
  cover_letter     TEXT NULL,
  cv_stored_name   VARCHAR(100) NOT NULL,
  cv_original_name VARCHAR(255) NOT NULL,
  status           ENUM('recue','en_revue','entretien','retenue','non_retenue') NOT NULL DEFAULT 'recue',
  notes            TEXT NULL,
  ip               VARCHAR(45) NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_app_job (job_id),
  KEY idx_app_status (status, created_at),
  CONSTRAINT fk_app_job FOREIGN KEY (job_id) REFERENCES jobs (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Témoignages, partenaires, messages, lettre d'information
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS testimonials;
CREATE TABLE testimonials (
  id            SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  author_name   VARCHAR(150) NOT NULL,
  organization  VARCHAR(150) NULL,
  author_role   VARCHAR(150) NULL,
  content_fr    TEXT NOT NULL,
  content_en    TEXT NULL,
  consent       TINYINT(1) NOT NULL DEFAULT 0,  -- accord écrit de la personne
  is_validated  TINYINT(1) NOT NULL DEFAULT 0,  -- publié uniquement si validé ET consentement
  sort_order    SMALLINT NOT NULL DEFAULT 0,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_testi_pub (is_validated, consent, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS partners;
CREATE TABLE partners (
  id                     SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name                   VARCHAR(150) NOT NULL,
  logo                   VARCHAR(255) NULL,
  url                    VARCHAR(255) NULL,
  kind                   ENUM('client','partenaire') NOT NULL DEFAULT 'partenaire',
  authorization_obtained TINYINT(1) NOT NULL DEFAULT 0,
  is_published           TINYINT(1) NOT NULL DEFAULT 0,
  sort_order             SMALLINT NOT NULL DEFAULT 0,
  created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_partners_pub (is_published, authorization_obtained, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS messages;
CREATE TABLE messages (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name  VARCHAR(150) NOT NULL,
  phone      VARCHAR(30)  NULL,
  email      VARCHAR(190) NULL,
  subject    VARCHAR(200) NOT NULL,
  body       TEXT NOT NULL,
  status     ENUM('non_lu','lu','archive') NOT NULL DEFAULT 'non_lu',
  lang       CHAR(2) NOT NULL DEFAULT 'fr',
  ip         VARCHAR(45) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_messages_status (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS newsletter;
CREATE TABLE newsletter (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email            VARCHAR(190) NOT NULL,
  lang             CHAR(2) NOT NULL DEFAULT 'fr',
  unsubscribe_token CHAR(32) NOT NULL,
  status           ENUM('actif','desinscrit') NOT NULL DEFAULT 'actif',
  ip               VARCHAR(45) NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_newsletter_email (email),
  UNIQUE KEY uq_newsletter_token (unsubscribe_token)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- FAQ, ressources, tarifs, alertes
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS faq;
CREATE TABLE faq (
  id           SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  theme        VARCHAR(30) NOT NULL,            -- devis, delais, douane, assurance, paiement, suivi, litiges
  question_fr  VARCHAR(300) NOT NULL,
  question_en  VARCHAR(300) NULL,
  answer_fr    TEXT NOT NULL,
  answer_en    TEXT NULL,
  sort_order   SMALLINT NOT NULL DEFAULT 0,
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_faq_theme (is_published, theme, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Glossaire et marchandises interdites ou soumises à restriction (page Outils)
DROP TABLE IF EXISTS resources;
CREATE TABLE resources (
  id          SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  kind        ENUM('glossaire','restriction','document_type') NOT NULL,
  title_fr    VARCHAR(200) NOT NULL,
  title_en    VARCHAR(200) NULL,
  body_fr     TEXT NULL,
  body_en     TEXT NULL,
  level       VARCHAR(20) NULL,                 -- interdit / restreint (pour kind = restriction)
  sort_order  SMALLINT NOT NULL DEFAULT 0,
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_res_kind (kind, is_published, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS tariffs;
CREATE TABLE tariffs (
  id             SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  mode           VARCHAR(30)  NOT NULL,
  origin         VARCHAR(100) NOT NULL,
  destination    VARCHAR(100) NOT NULL,
  price_per_kg   DECIMAL(10,3) NULL,
  price_per_m3   DECIMAL(10,2) NULL,
  minimum_charge DECIMAL(10,2) NULL,
  currency       CHAR(3) NOT NULL DEFAULT 'USD',
  is_confirmed   TINYINT(1) NOT NULL DEFAULT 0,
  is_active      TINYINT(1) NOT NULL DEFAULT 1,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_tariffs_route (mode, origin, destination)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS alerts;
CREATE TABLE alerts (
  id         SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  message_fr VARCHAR(300) NOT NULL,
  message_en VARCHAR(300) NULL,
  message_sw VARCHAR(300) NULL,
  link_url   VARCHAR(255) NULL,
  level      ENUM('info','attention','urgent') NOT NULL DEFAULT 'info',
  starts_at  DATETIME NULL,
  ends_at    DATETIME NULL,
  is_active  TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_alerts_active (is_active, starts_at, ends_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
