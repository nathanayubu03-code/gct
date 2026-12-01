<?php
/**
 * Configuration de GLOBAL CARGO TRANSPORT.
 *
 * 1. Copiez ce fichier sous le nom config.php.
 * 2. Idéalement, placez-le HORS de la racine web, à côté de public_html,
 *    sous le nom gct-config.php (ex. /home/compte/gct-config.php).
 *    Le site le cherche d'abord là, puis dans /includes/config.php.
 * 3. Remplissez les valeurs ci-dessous.
 *
 * Ne publiez jamais ce fichier une fois rempli (il est exclu du dépôt Git).
 */

// --- Base de données (cPanel > Bases de données MySQL) ---
define('DB_HOST', 'localhost');
define('DB_NAME', 'compte_gct');
define('DB_USER', 'compte_gct');
define('DB_PASS', 'mot-de-passe-solide');

// --- Adresse du site ---
// URL publique sans barre finale, ex. https://www.globalcargotransport.com
define('SITE_URL', 'https://www.exemple.com');
// Sous-dossier éventuel (ex. '/site'). Laisser vide si le site est à la racine.
define('BASE_PATH', '');

// --- Environnement ---
// 'production' : erreurs masquées. 'dev' : erreurs affichées (jamais en ligne).
define('APP_ENV', 'production');

// Clé secrète aléatoire (64 caractères). Générez-la une fois, ne la changez plus.
// Exemple : php -r "echo bin2hex(random_bytes(32));"
define('APP_SECRET', 'remplacez-moi-par-64-caracteres-aleatoires');

// --- HTTPS et Cloudflare ---
define('FORCE_HTTPS', true);
// true si le domaine passe par Cloudflare (nuage orange dans l'onglet DNS).
// L'IP réelle du visiteur est alors lue dans l'en-tête CF-Connecting-IP,
// uniquement quand la requête vient bien d'une adresse Cloudflare.
define('TRUST_CLOUDFLARE', true);

// --- Fuseau horaire (Goma = UTC+2) ---
define('APP_TIMEZONE', 'Africa/Lubumbashi');

// --- Dossier des fichiers privés (pièces jointes de devis, CV, documents d'expédition) ---
// Idéalement hors de la racine web. Par défaut : /uploads/private, protégé par .htaccess.
define('PRIVATE_UPLOAD_DIR', dirname(__DIR__) . '/uploads/private');
