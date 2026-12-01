<?php
/**
 * Pied de page commun des pages publiques.
 */
$shortName = setting('site_short_name', 'GLOBAL CARGO TRANSPORT');
$footerServices = array_slice(active_services(), 0, 6);
$newsletterMsg = ['ok' => 'newsletter_ok', 'already' => 'newsletter_already', 'invalid' => 'newsletter_invalid', 'unsub' => 'newsletter_unsubscribed', 'spam' => 'form_error_spam', 'rate' => 'form_error_rate'][get_str('nl', 10)] ?? null;
?>
</main>

<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <div class="footer-brand">
        <img src="<?= e(url(setting('logo_path', 'assets/img/logo.svg'))) ?>" alt="" width="64" height="64" loading="lazy">
        <div><strong><?= e(setting('site_name')) ?></strong><br><span class="footer-slogan"><?= e(setting('slogan')) ?></span></div>
      </div>
      <p><?= e(t('footer_about')) ?></p>
      <?php if ($socials = social_links()): ?>
      <ul class="social" aria-label="<?= e(t('follow_us')) ?>">
        <?php foreach ($socials as $s): ?>
        <li><a href="<?= e($s['url']) ?>" rel="noopener" target="_blank" aria-label="<?= e($s['label']) ?>"><?= icon($s['key']) ?></a></li>
        <?php endforeach; ?>
      </ul>
      <?php endif; ?>
    </div>

    <div>
      <h2><?= e(t('quick_links')) ?></h2>
      <ul class="footer-list">
        <li><a href="<?= e(url('a-propos.php')) ?>"><?= e(t('nav_about')) ?></a></li>
        <li><a href="<?= e(url('suivi.php')) ?>"><?= e(t('nav_tracking')) ?></a></li>
        <li><a href="<?= e(url('devis.php')) ?>"><?= e(t('nav_quote')) ?></a></li>
        <li><a href="<?= e(url('departs.php')) ?>"><?= e(t('nav_departures')) ?></a></li>
        <li><a href="<?= e(url('outils.php')) ?>"><?= e(t('nav_tools')) ?></a></li>
        <li><a href="<?= e(url('actualites.php')) ?>"><?= e(t('nav_news')) ?></a></li>
        <li><a href="<?= e(url('carrieres.php')) ?>"><?= e(t('nav_careers')) ?></a></li>
        <li><a href="<?= e(url('faq.php')) ?>"><?= e(t('nav_faq')) ?></a></li>
      </ul>
    </div>

    <div>
      <h2><?= e(t('our_services')) ?></h2>
      <ul class="footer-list">
        <?php foreach ($footerServices as $s): ?>
        <li><a href="<?= e(url('service.php', ['slug' => $s['slug']])) ?>"><?= e(tr($s, 'title')) ?></a></li>
        <?php endforeach; ?>
        <li><a href="<?= e(url('services.php')) ?>"><strong><?= e(t('all_services')) ?></strong></a></li>
      </ul>
    </div>

    <div>
      <h2><?= e(t('contact_us')) ?></h2>
      <ul class="footer-list footer-contact">
        <li><?= icon('pin') ?><span><?= e(setting('address')) ?></span></li>
        <?php foreach (company_phones() as $p): ?>
        <li><?= icon('phone') ?><a href="<?= e(tel_href($p)) ?>"><?= e(phone_display($p)) ?></a></li>
        <?php endforeach; ?>
        <li><?= icon('whatsapp') ?><a href="<?= e(wa_link(t('whatsapp_default_msg'))) ?>" rel="noopener">WhatsApp</a></li>
        <li><?= icon('mail') ?><a href="mailto:<?= e(setting('email')) ?>"><?= e(setting('email')) ?></a></li>
      </ul>

      <h2 class="mt-2"><?= e(t('newsletter_title')) ?></h2>
      <p><?= e(t('newsletter_text')) ?></p>
      <?php if ($newsletterMsg): ?><p role="status"><strong><?= e(t($newsletterMsg)) ?></strong></p><?php endif; ?>
      <form class="newsletter" action="<?= e(url('newsletter.php')) ?>" method="post">
        <?= form_token_field('newsletter') ?>
        <input type="hidden" name="back" value="<?= e(strtok($_SERVER['REQUEST_URI'] ?? '/', '?')) ?>">
        <label class="sr-only" for="nl-email"><?= e(t('newsletter_email')) ?></label>
        <input class="input" id="nl-email" type="email" name="email" required autocomplete="email" placeholder="<?= e(t('newsletter_email')) ?>">
        <button class="btn" type="submit"><?= e(t('newsletter_button')) ?></button>
      </form>
    </div>
  </div>

  <div class="wrap footer-legal">
    <p>© <?= date('Y') ?> <?= e(setting('site_name')) ?>. <?= e(t('rights')) ?><br>
      <?= e(t('rccm')) ?> <?= e(setting('rccm')) ?> · <?= e(t('id_nat')) ?> <?= e(setting('id_nat')) ?> · <?= e(t('tax_number')) ?> <?= e(setting('tax_number')) ?></p>
    <ul>
      <li><a href="<?= e(url('mentions-legales.php')) ?>"><?= e(t('nav_legal')) ?></a></li>
      <li><a href="<?= e(url('confidentialite.php')) ?>"><?= e(t('nav_privacy')) ?></a></li>
      <li><a href="<?= e(url('conditions-generales.php')) ?>"><?= e(t('nav_terms')) ?></a></li>
    </ul>
  </div>
</footer>

<a class="wa-float" href="<?= e(wa_link(t('whatsapp_default_msg'))) ?>" rel="noopener" target="_blank" aria-label="<?= e(t('whatsapp_float')) ?>">
  <?= icon('whatsapp') ?><span>WhatsApp</span>
</a>
<button class="to-top" type="button" aria-label="<?= e(t('back_to_top')) ?>"><?= icon('arrow-up') ?></button>
</body>
</html>
