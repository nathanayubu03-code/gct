<?php
/**
 * Inscription et désinscription à la lettre d'information.
 * POST : inscription depuis le pied de page. GET ?unsub=jeton : désinscription.
 */
require __DIR__ . '/includes/init.php';

/** Revient sur la page d'origine avec un code de message. */
function back_with(string $code): void
{
    $back = $_POST['back'] ?? '/';
    // Seuls les chemins internes sont acceptés (pas de redirection ouverte)
    if (!is_string($back) || !preg_match('#^/[A-Za-z0-9/_.\-]*$#', $back) || str_starts_with($back, '//')) {
        $back = url('index.php');
    }
    redirect($back . '?nl=' . $code . '#nl-email');
}

// Désinscription par lien
$unsub = get_str('unsub', 64);
if ($unsub !== '') {
    if (preg_match('/^[a-f0-9]{32}$/', $unsub)) {
        db_exec("UPDATE newsletter SET status = 'desinscrit' WHERE unsubscribe_token = ?", [$unsub]);
    }
    redirect(url('index.php', ['nl' => 'unsub']));
}

if (!is_post()) {
    redirect(url('index.php'));
}

$check = form_token_verify('newsletter');
if ($check !== '') {
    back_with('spam');
}
if (rate_limited('newsletter', 5, 3600)) {
    back_with('rate');
}

$email = mb_strtolower(post_str('email', 190));
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    back_with('invalid');
}

$existing = db_one('SELECT id, status FROM newsletter WHERE email = ?', [$email]);
if ($existing && $existing['status'] === 'actif') {
    back_with('already');
}
if ($existing) {
    db_exec("UPDATE newsletter SET status = 'actif', lang = ? WHERE id = ?", [lang(), $existing['id']]);
} else {
    db_exec(
        'INSERT INTO newsletter (email, lang, unsubscribe_token, ip) VALUES (?, ?, ?, ?)',
        [$email, lang(), bin2hex(random_bytes(16)), client_ip()]
    );
}
back_with('ok');
