<?php
/**
 * Démarrage commun à toutes les pages.
 * Chaque page commence par : require __DIR__ . '/includes/init.php';
 */

declare(strict_types=1);

// --- Configuration : d'abord hors racine web, sinon dans /includes ---
$configCandidates = [
    dirname(__DIR__, 2) . '/gct-config.php',
    __DIR__ . '/config.php',
];
$configFound = false;
foreach ($configCandidates as $candidate) {
    if (is_file($candidate)) {
        require $candidate;
        $configFound = true;
        break;
    }
}
if (!$configFound) {
    http_response_code(503);
    exit('Site en cours d\'installation : copiez includes/config.example.php en config.php et remplissez-le. Voir install/README-INSTALLATION.md.');
}

date_default_timezone_set(APP_TIMEZONE);
mb_internal_encoding('UTF-8');

if (APP_ENV === 'dev') {
    ini_set('display_errors', '1');
    error_reporting(E_ALL);
} else {
    ini_set('display_errors', '0');
    ini_set('log_errors', '1');
}

require __DIR__ . '/db.php';
require __DIR__ . '/functions.php';
require __DIR__ . '/i18n.php';
require __DIR__ . '/csrf.php';

force_https();

$GLOBALS['APP_LANG'] = detect_lang();

// Les pages publiques ne posent aucun cookie de session : seul l'admin en ouvre une.
if (!defined('IS_ADMIN')) {
    send_security_headers();
    header('Vary: Cookie');

    // Mode maintenance : visible pour tous sauf l'admin
    $isLoggedAdmin = false;
    if (setting('maintenance_mode') === '1' && !empty($_COOKIE['GCTADMIN'])) {
        start_secure_session();
        $isLoggedAdmin = !empty($_SESSION['user_id']);
    }
    if (setting('maintenance_mode') === '1' && !$isLoggedAdmin) {
        http_response_code(503);
        header('Retry-After: 3600');
        require __DIR__ . '/maintenance.php';
        exit;
    }
}
