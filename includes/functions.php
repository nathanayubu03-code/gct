<?php
/**
 * Fonctions communes au site public et à l'admin.
 */

// ---------------------------------------------------------------------
// Affichage
// ---------------------------------------------------------------------

/** Échappe une valeur pour l'affichage HTML. À utiliser partout. */
function e($value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/** Paramètre du site (table settings), chargé une seule fois par requête. */
function setting(string $key, string $default = ''): string
{
    static $settings = null;
    if ($settings === null) {
        $settings = [];
        try {
            foreach (db_all('SELECT skey, svalue FROM settings') as $row) {
                $settings[$row['skey']] = (string) $row['svalue'];
            }
        } catch (Throwable $e) {
            // Base indisponible : on garde les valeurs par défaut
        }
    }
    $v = $settings[$key] ?? '';
    return $v !== '' ? $v : $default;
}

/** URL interne : url('suivi.php', ['n' => 'GCT-...']). */
function url(string $path = '', array $params = []): string
{
    $u = BASE_PATH . '/' . ltrim($path, '/');
    if ($params) {
        $u .= '?' . http_build_query($params);
    }
    return $u;
}

/** URL absolue (Open Graph, sitemap, e-mails). */
function absolute_url(string $path = '', array $params = []): string
{
    return rtrim(SITE_URL, '/') . url($path, $params);
}

/** Fichier statique avec numéro de version pour forcer la mise à jour du cache. */
function asset(string $path): string
{
    $file = dirname(__DIR__) . '/' . ltrim($path, '/');
    $v = is_file($file) ? filemtime($file) : 1;
    return url($path) . '?v=' . $v;
}

/** Icône du jeu SVG commun. */
function icon(string $name, string $class = ''): string
{
    return '<svg class="icon ' . e($class) . '" aria-hidden="true" focusable="false"><use href="'
        . e(url('assets/img/icons.svg')) . '#' . e($name) . '"></use></svg>';
}

/** Découpe un champ texte « une ligne = un élément » en tableau. */
function lines(?string $text): array
{
    return array_values(array_filter(array_map('trim', preg_split('/\r\n|\r|\n/', (string) $text))));
}

/** Coupe un texte proprement. */
function excerpt(string $html, int $len = 160): string
{
    $text = trim(preg_replace('/\s+/', ' ', strip_tags($html)));
    return mb_strlen($text) > $len ? rtrim(mb_substr($text, 0, $len - 1)) . '…' : $text;
}

/** Temps de lecture estimé en minutes (200 mots/minute). */
function reading_time(string $html): int
{
    return max(1, (int) ceil(str_word_count(strip_tags($html)) / 200));
}

/** Transforme un titre en adresse : « Fret aérien » → « fret-aerien ». */
function slugify(string $text): string
{
    $text = transliterator_transliterate_safe($text);
    $text = strtolower(preg_replace('/[^A-Za-z0-9]+/', '-', $text));
    return trim($text, '-') ?: 'page';
}

function transliterator_transliterate_safe(string $text): string
{
    if (function_exists('transliterator_transliterate')) {
        $r = transliterator_transliterate('Any-Latin; Latin-ASCII', $text);
        if ($r !== false) {
            return $r;
        }
    }
    $r = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $text);
    return $r !== false ? $r : $text;
}

// ---------------------------------------------------------------------
// Téléphone, WhatsApp, e-mail
// ---------------------------------------------------------------------

/** « +243810750453 » → « +243 810 750 453 ». */
function phone_display(string $phone): string
{
    $d = preg_replace('/\D/', '', $phone);
    if (strlen($d) === 12 && str_starts_with($d, '243')) {
        return '+243 ' . substr($d, 3, 3) . ' ' . substr($d, 6, 3) . ' ' . substr($d, 9, 3);
    }
    return $phone;
}

function tel_href(string $phone): string
{
    return 'tel:+' . preg_replace('/\D/', '', $phone);
}

/** Lien WhatsApp avec message prérempli. */
function wa_link(string $message = '', ?string $number = null): string
{
    $n = preg_replace('/\D/', '', $number ?? setting('whatsapp', setting('phone_1')));
    return 'https://wa.me/' . $n . ($message !== '' ? '?text=' . rawurlencode($message) : '');
}

/**
 * Normalise un numéro RDC : accepte 0810750453, 810750453, +243 810 750 453.
 * Renvoie +243XXXXXXXXX ou le numéro international nettoyé, ou '' si invalide.
 */
function normalize_phone(string $raw): string
{
    $d = preg_replace('/\D/', '', $raw);
    if (preg_match('/^0?([89]\d{8})$/', $d, $m)) {
        return '+243' . $m[1];
    }
    if (preg_match('/^243[89]\d{8}$/', $d)) {
        return '+' . $d;
    }
    if (str_starts_with(trim($raw), '+') && strlen($d) >= 8 && strlen($d) <= 15) {
        return '+' . $d;
    }
    return '';
}

/** Liste des téléphones renseignés dans les paramètres. */
function company_phones(): array
{
    return array_values(array_filter([setting('phone_1'), setting('phone_2'), setting('phone_3')]));
}

/** Réseaux sociaux renseignés (les vides sont masqués). */
function social_links(): array
{
    $out = [];
    foreach (['facebook' => 'Facebook', 'linkedin' => 'LinkedIn', 'instagram' => 'Instagram', 'x' => 'X', 'youtube' => 'YouTube', 'tiktok' => 'TikTok'] as $k => $label) {
        $v = setting('social_' . $k);
        if ($v !== '' && preg_match('#^https://#', $v)) {
            $out[] = ['key' => $k, 'label' => $label, 'url' => $v];
        }
    }
    return $out;
}

// ---------------------------------------------------------------------
// Référentiels : modes, statuts
// ---------------------------------------------------------------------

/** Modes de transport : clé => [icône, clé de traduction]. */
function transport_modes(): array
{
    return [
        'road'      => ['truck', 'mode_road'],
        'air'       => ['plane', 'mode_air'],
        'sea'       => ['ship', 'mode_sea'],
        'lake'      => ['boat', 'mode_lake'],
        'river'     => ['barge', 'mode_river'],
        'rail'      => ['train', 'mode_rail'],
        'customs'   => ['customs', 'mode_customs'],
        'warehouse' => ['warehouse', 'mode_warehouse'],
        'other'     => ['parcel', 'mode_other'],
    ];
}

function mode_label(string $mode): string
{
    return t(transport_modes()[$mode][1] ?? 'mode_other');
}

function mode_icon(string $mode): string
{
    return transport_modes()[$mode][0] ?? 'parcel';
}

/** Statuts de suivi : clé => classe de couleur (delivered, transit, incident, registered). */
function shipment_statuses(): array
{
    return [
        'enregistree'     => 'registered',
        'collectee'       => 'transit',
        'en_entrepot'     => 'transit',
        'en_transit'      => 'transit',
        'arrivee_port'    => 'transit',
        'a_la_frontiere'  => 'transit',
        'en_dedouanement' => 'transit',
        'dedouanee'       => 'transit',
        'en_livraison'    => 'transit',
        'livree'          => 'delivered',
        'incident'        => 'incident',
    ];
}

function status_label(string $status): string
{
    return t('status_' . $status);
}

// ---------------------------------------------------------------------
// Requête, sécurité, IP
// ---------------------------------------------------------------------

/** Plages d'adresses de Cloudflare (https://www.cloudflare.com/ips/), à mettre à jour si elles changent. */
function cloudflare_ranges(): array
{
    return [
        '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18',
        '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17',
        '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
        '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32',
        '2a06:98c0::/29', '2c0f:f248::/32',
    ];
}

/** Vrai si $ip appartient au bloc CIDR (IPv4 ou IPv6). */
function ip_in_cidr(string $ip, string $cidr): bool
{
    [$subnet, $bits] = explode('/', $cidr);
    $ipBin = @inet_pton($ip);
    $subBin = @inet_pton($subnet);
    if ($ipBin === false || $subBin === false || strlen($ipBin) !== strlen($subBin)) {
        return false;
    }
    $bits = (int) $bits;
    $bytes = intdiv($bits, 8);
    if (substr($ipBin, 0, $bytes) !== substr($subBin, 0, $bytes)) {
        return false;
    }
    $rest = $bits % 8;
    if ($rest === 0) {
        return true;
    }
    $mask = chr((0xFF << (8 - $rest)) & 0xFF);
    return (($ipBin[$bytes] & $mask) === ($subBin[$bytes] & $mask));
}

function from_cloudflare(): bool
{
    static $r = null;
    if ($r === null) {
        $r = false;
        $remote = $_SERVER['REMOTE_ADDR'] ?? '';
        if (TRUST_CLOUDFLARE && $remote !== '') {
            foreach (cloudflare_ranges() as $cidr) {
                if (ip_in_cidr($remote, $cidr)) {
                    $r = true;
                    break;
                }
            }
        }
    }
    return $r;
}

/**
 * Adresse IP réelle du visiteur.
 * Derrière Cloudflare, REMOTE_ADDR est l'adresse d'un serveur Cloudflare :
 * sans ce traitement, le blocage anti-force-brute bloquerait tout le monde à la fois.
 * L'en-tête CF-Connecting-IP n'est cru que si la requête vient d'une IP Cloudflare,
 * sinon n'importe qui pourrait le falsifier.
 */
function client_ip(): string
{
    $remote = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    if (from_cloudflare()) {
        $cf = $_SERVER['HTTP_CF_CONNECTING_IP'] ?? '';
        if (filter_var($cf, FILTER_VALIDATE_IP)) {
            return $cf;
        }
    }
    return $remote;
}

/** HTTPS, y compris derrière Cloudflare ou un proxy de l'hébergeur. */
function is_https(): bool
{
    if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
        return true;
    }
    if (($_SERVER['SERVER_PORT'] ?? '') === '443') {
        return true;
    }
    if (from_cloudflare()) {
        $visitor = $_SERVER['HTTP_CF_VISITOR'] ?? '';
        if (str_contains($visitor, '"https"')) {
            return true;
        }
    }
    return strtolower($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
}

/** Nonce de la politique de sécurité du contenu (CSP), unique par requête. */
function csp_nonce(): string
{
    static $n = null;
    return $n ??= base64_encode(random_bytes(16));
}

/** En-têtes de sécurité envoyés avec chaque page. */
function send_security_headers(array $extraSources = []): void
{
    if (headers_sent()) {
        return;
    }
    $n = csp_nonce();
    $img = "'self' data: blob: https://*.tile.openstreetmap.org https://i.ytimg.com";
    $csp = [
        "default-src 'self'",
        "script-src 'self' 'nonce-$n' https://unpkg.com https://static.cloudflareinsights.com",
        "style-src 'self' 'nonce-$n' https://fonts.googleapis.com https://unpkg.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src $img",
        "media-src 'self'",
        "connect-src 'self' https://cloudflareinsights.com",
        "frame-src https://www.youtube-nocookie.com",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
    ];
    if (is_https()) {
        $csp[] = 'upgrade-insecure-requests';
    }
    header('Content-Security-Policy: ' . implode('; ', $csp));
    header('X-Frame-Options: DENY');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()');
    if (is_https()) {
        header('Strict-Transport-Security: max-age=31536000');
    }
}

/** Redirige vers HTTPS si nécessaire. */
function force_https(): void
{
    $host = preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? '');
    if (FORCE_HTTPS && !is_https() && PHP_SAPI !== 'cli' && !in_array($host, ['localhost', '127.0.0.1'], true)) {
        $host = $_SERVER['HTTP_HOST'] ?? parse_url(SITE_URL, PHP_URL_HOST);
        header('Location: https://' . $host . ($_SERVER['REQUEST_URI'] ?? '/'), true, 301);
        exit;
    }
}

/** Démarre une session avec des cookies sûrs (utilisée par l'admin). */
function start_secure_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    session_name('GCTADMIN');
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => (BASE_PATH ?: '') . '/',
        'secure'   => is_https(),
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    session_start();
}

/**
 * Limitation de fréquence : renvoie true si la limite est dépassée.
 * Ex. rate_limited('tracking', 20, 600) : 20 requêtes par 10 minutes et par IP.
 */
function rate_limited(string $bucket, int $max, int $windowSeconds, bool $record = true): bool
{
    $ip = client_ip();
    $count = (int) db_value(
        'SELECT COUNT(*) FROM rate_limits WHERE bucket = ? AND ip = ? AND created_at > (NOW() - INTERVAL ? SECOND)',
        [$bucket, $ip, $windowSeconds]
    );
    if ($count >= $max) {
        return true;
    }
    if ($record) {
        db_exec('INSERT INTO rate_limits (bucket, ip) VALUES (?, ?)', [$bucket, $ip]);
        // Nettoyage occasionnel des vieilles lignes
        if (random_int(1, 50) === 1) {
            db_exec('DELETE FROM rate_limits WHERE created_at < (NOW() - INTERVAL 2 DAY)');
        }
    }
    return false;
}

function redirect(string $to, int $code = 303): void
{
    header('Location: ' . $to, true, $code);
    exit;
}

function is_post(): bool
{
    return ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST';
}

/** Valeur GET en texte simple. */
function get_str(string $key, int $max = 200): string
{
    $v = $_GET[$key] ?? '';
    return is_string($v) ? mb_substr(trim($v), 0, $max) : '';
}

/** Valeur POST en texte simple. */
function post_str(string $key, int $max = 1000): string
{
    $v = $_POST[$key] ?? '';
    return is_string($v) ? mb_substr(trim($v), 0, $max) : '';
}

// ---------------------------------------------------------------------
// Contenus partagés
// ---------------------------------------------------------------------

/** Bandeau d'alerte actif (le plus urgent d'abord). */
function active_alert(): ?array
{
    try {
        return db_one(
            "SELECT * FROM alerts WHERE is_active = 1
               AND (starts_at IS NULL OR starts_at <= NOW())
               AND (ends_at IS NULL OR ends_at >= NOW())
             ORDER BY FIELD(level, 'urgent', 'attention', 'info'), id DESC LIMIT 1"
        );
    } catch (Throwable $e) {
        return null;
    }
}

/** Services actifs, éventuellement groupés pour le méga-menu. */
function active_services(): array
{
    static $list = null;
    if ($list === null) {
        try {
            $list = db_all('SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order, id');
        } catch (Throwable $e) {
            $list = [];
        }
    }
    return $list;
}

/** Nettoie le HTML saisi dans l'admin : balises autorisées, aucun attribut dangereux. */
function clean_html(string $html): string
{
    $allowed = '<p><br><strong><b><em><i><u><h2><h3><h4><ul><ol><li><a><blockquote><img><figure><figcaption><table><thead><tbody><tr><th><td>';
    $html = strip_tags($html, $allowed);
    // Supprime les gestionnaires d'événements et le style en ligne
    $html = preg_replace('/\s(on\w+|style)\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)/i', '', $html);
    // Neutralise les liens javascript: et data:
    $html = preg_replace('/(href|src)\s*=\s*(["\']?)\s*(javascript|data|vbscript):[^"\'>\s]*/i', '$1=$2#', $html);
    return $html;
}

/** Journalise une action de l'admin. */
function log_activity(string $action, ?string $entity = null, ?int $entityId = null, ?string $details = null): void
{
    try {
        db_exec(
            'INSERT INTO activity_log (user_id, action, entity, entity_id, details, ip) VALUES (?, ?, ?, ?, ?, ?)',
            [$_SESSION['user_id'] ?? null, $action, $entity, $entityId, $details ? mb_substr($details, 0, 500) : null, client_ip()]
        );
    } catch (Throwable $e) {
        error_log('Journal impossible : ' . $e->getMessage());
    }
}
