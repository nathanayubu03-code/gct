<?php
/**
 * Page introuvable.
 */
require __DIR__ . '/includes/init.php';
http_response_code(404);

$PAGE = [
    'title' => t('not_found_title'),
    'description' => t('not_found_text'),
    'noindex' => true,
];
require __DIR__ . '/includes/header.php';
?>
<section class="section">
  <div class="wrap center">
    <p class="kicker">404</p>
    <h1><?= e(t('not_found_title')) ?></h1>
    <p class="muted"><?= e(t('not_found_text')) ?></p>
    <form class="inline-form inline-form--track notfound-search" action="<?= e(url('suivi.php')) ?>" method="get">
      <div class="field">
        <label for="nf-n"><?= e(t('tracking_number')) ?></label>
        <input class="input" id="nf-n" name="n" type="text" placeholder="<?= e(t('tracking_placeholder')) ?>" required>
      </div>
      <button class="btn btn--primary" type="submit"><?= icon('search') ?><?= e(t('track_button')) ?></button>
    </form>
    <ul class="chips notfound-links">
      <li><a class="chip" href="<?= e(url('index.php')) ?>"><?= icon('home') ?><?= e(t('home')) ?></a></li>
      <li><a class="chip" href="<?= e(url('suivi.php')) ?>"><?= icon('search') ?><?= e(t('nav_tracking')) ?></a></li>
      <li><a class="chip" href="<?= e(url('devis.php')) ?>"><?= icon('calculator') ?><?= e(t('nav_quote')) ?></a></li>
      <li><a class="chip" href="<?= e(url('contact.php')) ?>"><?= icon('phone') ?><?= e(t('nav_contact')) ?></a></li>
    </ul>
  </div>
</section>
<?php require __DIR__ . '/includes/footer.php'; ?>
