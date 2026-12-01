<?php
/**
 * Multilingue : français par défaut, anglais, swahili.
 * - Textes d'interface : fichiers /lang/fr.php, en.php, sw.php
 * - Contenus en base : colonnes title_fr, title_en, title_sw...
 * Une traduction manquante retombe toujours sur le français.
 */

const DEFAULT_LANG = 'fr';
const SUPPORTED_LANGS = ['fr', 'en', 'sw'];

/** Langues activées dans les paramètres. */
function active_langs(): array
{
    $list = array_map('trim', explode(',', setting('languages_active', 'fr,en,sw')));
    $list = array_values(array_intersect(SUPPORTED_LANGS, $list));
    return $list ?: [DEFAULT_LANG];
}

/**
 * Détermine la langue : ?lang=xx (mémorisé 1 an dans un cookie), sinon cookie,
 * sinon français. On ne devine pas d'après le navigateur : un lien partagé
 * doit s'ouvrir dans la langue attendue.
 */
function detect_lang(): string
{
    $langs = active_langs();
    $q = $_GET['lang'] ?? null;
    if (is_string($q) && in_array($q, $langs, true)) {
        if (($_COOKIE['lang'] ?? '') !== $q && !headers_sent()) {
            setcookie('lang', $q, [
                'expires'  => time() + 31536000,
                'path'     => (BASE_PATH ?: '') . '/',
                'secure'   => is_https(),
                'httponly' => true,
                'samesite' => 'Lax',
            ]);
        }
        return $q;
    }
    $c = $_COOKIE['lang'] ?? null;
    if (is_string($c) && in_array($c, $langs, true)) {
        return $c;
    }
    return DEFAULT_LANG;
}

function lang(): string
{
    return $GLOBALS['APP_LANG'] ?? DEFAULT_LANG;
}

/** Charge un fichier de langue (mis en cache). */
function lang_strings(string $code): array
{
    static $cache = [];
    if (!isset($cache[$code])) {
        $file = dirname(__DIR__) . '/lang/' . $code . '.php';
        $cache[$code] = is_file($file) ? (require $file) : [];
    }
    return $cache[$code];
}

/**
 * Traduit une clé d'interface. Remplace {nom} par $vars['nom'].
 * Ordre de repli : langue courante, puis français, puis la clé elle-même.
 */
function t(string $key, array $vars = []): string
{
    $s = lang_strings(lang())[$key] ?? lang_strings(DEFAULT_LANG)[$key] ?? $key;
    foreach ($vars as $k => $v) {
        $s = str_replace('{' . $k . '}', (string) $v, $s);
    }
    return $s;
}

/**
 * Champ traduit d'une ligne de base : tr($row, 'title') lit title_en en anglais,
 * puis title_fr si la traduction est vide.
 */
function tr(array $row, string $field): string
{
    $v = $row[$field . '_' . lang()] ?? null;
    if ($v === null || trim((string) $v) === '') {
        $v = $row[$field . '_' . DEFAULT_LANG] ?? '';
    }
    return (string) $v;
}

/** Date lisible dans la langue courante, ex. « 12 mars 2026 » / « 12 March 2026 ». */
function format_date(?string $datetime, bool $withTime = false): string
{
    if (!$datetime) {
        return '';
    }
    $ts = strtotime($datetime);
    if ($ts === false) {
        return '';
    }
    $months = explode(',', t('months'));
    $m = $months[(int) date('n', $ts) - 1] ?? date('m', $ts);
    $out = date('j', $ts) . ' ' . $m . ' ' . date('Y', $ts);
    if ($withTime) {
        $out .= ' ' . t('at_time') . ' ' . date('H:i', $ts);
    }
    return $out;
}

/** Jour et mois courts pour les pastilles de date (« 12 » / « MARS »). */
function date_badge(string $datetime): array
{
    $ts = strtotime($datetime);
    $months = explode(',', t('months_short'));
    return [date('j', $ts), $months[(int) date('n', $ts) - 1] ?? ''];
}

/** URL de la page courante dans une autre langue (balises hreflang, sélecteur). */
function lang_url(string $code): string
{
    $params = $_GET;
    $params['lang'] = $code;
    $path = strtok($_SERVER['REQUEST_URI'] ?? '/', '?');
    return $path . '?' . http_build_query($params);
}
