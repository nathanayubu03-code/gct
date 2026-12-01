<?php
/**
 * Protection des formulaires.
 *
 * Deux mécanismes :
 *  - Admin : jeton CSRF lié à la session (csrf_field / csrf_verify).
 *  - Formulaires publics : jeton signé HMAC (form_token_field / form_token_verify).
 *    Il contient le nom du formulaire et l'heure d'affichage. Il sert à la fois
 *    de protection CSRF, de contrôle anti-robot (délai minimal de remplissage)
 *    et d'expiration. Il évite d'ouvrir une session pour chaque visiteur, ce qui
 *    garde les pages publiques légères et compatibles avec le cache Cloudflare.
 *    Il est complété par un champ piège invisible et un contrôle de l'en-tête Origin.
 */

// ---------------------------------------------------------------------
// Admin : jeton de session
// ---------------------------------------------------------------------

function csrf_token(): string
{
    if (session_status() !== PHP_SESSION_ACTIVE) {
        start_secure_session();
    }
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function csrf_field(): string
{
    return '<input type="hidden" name="_csrf" value="' . e(csrf_token()) . '">';
}

/** Vérifie le jeton ; arrête la requête en cas d'échec. */
function csrf_verify(): void
{
    $sent = $_POST['_csrf'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!is_string($sent) || empty($_SESSION['csrf']) || !hash_equals($_SESSION['csrf'], $sent) || !same_origin()) {
        http_response_code(403);
        exit('Requête refusée : jeton de sécurité invalide. Rechargez la page et réessayez.');
    }
}

// ---------------------------------------------------------------------
// Public : jeton signé + piège anti-robot
// ---------------------------------------------------------------------

const FORM_MIN_SECONDS = 4;        // un humain met plus de 4 s à remplir un formulaire
const FORM_MAX_SECONDS = 86400;    // le jeton expire au bout de 24 h

function form_token(string $form): string
{
    $ts = (string) time();
    $sig = hash_hmac('sha256', $form . '|' . $ts, APP_SECRET);
    return $ts . '.' . $sig;
}

/** Champs cachés à placer dans chaque formulaire public. */
function form_token_field(string $form): string
{
    // Le champ « website » est invisible pour les humains : un robot le remplit.
    return '<input type="hidden" name="_ft" value="' . e(form_token($form)) . '">'
        . '<div class="hp" aria-hidden="true"><label for="hp-' . e($form) . '">Ne pas remplir</label>'
        . '<input type="text" id="hp-' . e($form) . '" name="website" tabindex="-1" autocomplete="off"></div>';
}

/**
 * Renvoie '' si le formulaire est valide, sinon un code d'erreur :
 * 'expired', 'too_fast', 'spam', 'invalid'.
 */
function form_token_verify(string $form): string
{
    if (!empty($_POST['website'])) {
        return 'spam';
    }
    if (!same_origin()) {
        return 'invalid';
    }
    $token = $_POST['_ft'] ?? '';
    if (!is_string($token) || !preg_match('/^(\d{10})\.([a-f0-9]{64})$/', $token, $m)) {
        return 'invalid';
    }
    $expected = hash_hmac('sha256', $form . '|' . $m[1], APP_SECRET);
    if (!hash_equals($expected, $m[2])) {
        return 'invalid';
    }
    $age = time() - (int) $m[1];
    if ($age < FORM_MIN_SECONDS) {
        return 'too_fast';
    }
    if ($age > FORM_MAX_SECONDS) {
        return 'expired';
    }
    return '';
}

/**
 * Vérifie que la requête POST vient bien de notre site (en-tête Origin ou Referer).
 * Si aucun des deux n'est envoyé (vieux navigateurs), on accepte : le jeton suffit.
 */
function same_origin(): bool
{
    $source = $_SERVER['HTTP_ORIGIN'] ?? $_SERVER['HTTP_REFERER'] ?? '';
    if ($source === '' || $source === 'null') {
        return true;
    }
    $host = parse_url($source, PHP_URL_HOST);
    $own = preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? '');
    return is_string($host) && strcasecmp($host, $own) === 0;
}
