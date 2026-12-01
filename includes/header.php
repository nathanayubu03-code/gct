<?php
/**
 * En-tête commun des pages publiques.
 *
 * Avant l'inclusion, la page définit $PAGE :
 *   'title'       => titre unique de la page (sans le nom du site)
 *   'description' => description unique (150 caractères environ)
 *   'nav'         => clé du menu actif (home, about, services, corridors, tracking, news, contact)
 *   'breadcrumbs' => [['Libellé', 'url'], ['Page courante', null]]
 *   'og_image'    => image de partage (chemin relatif)
 *   'jsonld'      => tableau de données structurées supplémentaires
 *   'noindex'     => true pour exclure des moteurs
 */
$PAGE = ($PAGE ?? []) + [
    'title' => '', 'description' => '', 'nav' => '', 'breadcrumbs' => [],
    'og_image' => '', 'jsonld' => [], 'noindex' => false, 'og_type' => 'website',
];

$siteName  = setting('site_name', 'GLOBAL CARGO TRANSPORT SARL');
$shortName = setting('site_short_name', 'GLOBAL CARGO TRANSPORT');
$slogan    = setting('slogan', 'WE CAN CARRY THE WORLD');
$logo      = setting('logo_path', 'assets/img/logo.svg');
$fullTitle = $PAGE['title'] !== '' ? $PAGE['title'] . ' | ' . $shortName : $shortName . ' | ' . $slogan;
$desc      = $PAGE['description'] !== '' ? $PAGE['description'] : t('hero_lead');
$path      = strtok($_SERVER['REQUEST_URI'] ?? '/', '?');
$canonical = rtrim(SITE_URL, '/') . $path . (lang() !== DEFAULT_LANG ? '?lang=' . lang() : '');
$ogImage   = absolute_url($PAGE['og_image'] ?: setting('og_image', 'assets/img/og-default.png'));
$phone1    = setting('phone_1');
$nonce     = csp_nonce();

// Données structurées de l'entreprise, présentes sur toutes les pages
$orgLd = [
    '@context' => 'https://schema.org',
    '@type' => ['Organization', 'LocalBusiness'],
    '@id' => rtrim(SITE_URL, '/') . '/#organization',
    'name' => $siteName,
    'slogan' => $slogan,
    'url' => rtrim(SITE_URL, '/') . '/',
    'logo' => absolute_url($logo),
    'image' => $ogImage,
    'email' => setting('email'),
    'telephone' => array_map('phone_display', company_phones()),
    'address' => [
        '@type' => 'PostalAddress',
        'streetAddress' => '25 Av de Goma, Q/Himbi',
        'addressLocality' => 'Goma',
        'addressRegion' => 'Nord-Kivu',
        'addressCountry' => 'CD',
    ],
    'geo' => ['@type' => 'GeoCoordinates', 'latitude' => setting('map_lat'), 'longitude' => setting('map_lng')],
    'areaServed' => ['RDC', 'Ouganda', 'Rwanda', 'Kenya', 'Tanzanie', 'Burundi'],
    'sameAs' => array_column(social_links(), 'url'),
];

$navItems = [
    'home'      => [t('home'), 'index.php'],
    'about'     => [t('nav_about'), 'a-propos.php'],
    'services'  => [t('nav_services'), 'services.php'],
    'corridors' => [t('nav_corridors'), 'corridors.php'],
    'tracking'  => [t('nav_tracking'), 'suivi.php'],
    'news'      => [t('nav_news'), 'actualites.php'],
    'contact'   => [t('nav_contact'), 'contact.php'],
];

// Services actifs groupés par famille pour le méga-menu
$megaGroups = [];
foreach (active_services() as $s) {
    $group = in_array($s['mode'], ['road', 'rail'], true) ? 'road'
        : (in_array($s['mode'], ['air', 'sea', 'lake', 'river'], true) ? $s['mode'] : 'other');
    if (in_array($s['mode'], ['customs', 'warehouse'], true)) {
        $group = 'customs';
    }
    $megaGroups[$group][] = $s;
}
$groupLabels = ['road' => t('mode_road'), 'air' => t('mode_air'), 'sea' => t('mode_sea'), 'lake' => t('mode_lake'), 'river' => t('mode_river'), 'customs' => t('mode_customs') . ' / ' . t('mode_warehouse'), 'other' => t('mode_other')];
$groupIcons  = ['road' => 'truck', 'air' => 'plane', 'sea' => 'ship', 'lake' => 'boat', 'river' => 'barge', 'customs' => 'customs', 'other' => 'parcel'];
$alert = active_alert();
?>
<!doctype html>
<html lang="<?= e(lang()) ?>" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= e($fullTitle) ?></title>
<meta name="description" content="<?= e($desc) ?>">
<?php if ($PAGE['noindex']): ?><meta name="robots" content="noindex, follow"><?php endif; ?>
<link rel="canonical" href="<?= e($canonical) ?>">
<?php foreach (active_langs() as $code): ?>
<link rel="alternate" hreflang="<?= e($code) ?>" href="<?= e(rtrim(SITE_URL, '/') . $path . ($code === DEFAULT_LANG ? '' : '?lang=' . $code)) ?>">
<?php endforeach; ?>
<link rel="alternate" hreflang="x-default" href="<?= e(rtrim(SITE_URL, '/') . $path) ?>">
<meta name="theme-color" content="#006FB3">
<link rel="icon" href="<?= e(url(setting('favicon_path', 'assets/img/favicon.svg'))) ?>" type="image/svg+xml">

<!-- Partage WhatsApp, Facebook, LinkedIn -->
<meta property="og:type" content="<?= e($PAGE['og_type']) ?>">
<meta property="og:site_name" content="<?= e($shortName) ?>">
<meta property="og:title" content="<?= e($PAGE['title'] ?: $shortName) ?>">
<meta property="og:description" content="<?= e($desc) ?>">
<meta property="og:url" content="<?= e($canonical) ?>">
<meta property="og:image" content="<?= e($ogImage) ?>">
<meta property="og:locale" content="<?= e(['fr' => 'fr_CD', 'en' => 'en_GB', 'sw' => 'sw_CD'][lang()]) ?>">
<meta name="twitter:card" content="summary_large_image">

<!-- Police : deux graisses seulement, affichage immédiat avec la police système -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;700&amp;display=swap">

<!-- CSS critique en ligne, le reste en fichiers mis en cache -->
<style nonce="<?= e($nonce) ?>"><?= file_get_contents(dirname(__DIR__) . '/assets/css/base.css') ?></style>
<link rel="stylesheet" href="<?= e(asset('assets/css/components.css')) ?>">
<link rel="stylesheet" href="<?= e(asset('assets/css/pages.css')) ?>">
<script nonce="<?= e($nonce) ?>">document.documentElement.className=document.documentElement.className.replace('no-js','js');</script>
<script src="<?= e(asset('assets/js/main.js')) ?>" defer></script>
<?php foreach ($PAGE['scripts'] ?? [] as $js): ?>
<script src="<?= e(asset($js)) ?>" defer></script>
<?php endforeach; ?>
<script type="application/ld+json" nonce="<?= e($nonce) ?>"><?= json_encode($orgLd, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) ?></script>
<?php foreach ($PAGE['jsonld'] as $ld): ?>
<script type="application/ld+json" nonce="<?= e($nonce) ?>"><?= json_encode($ld, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) ?></script>
<?php endforeach; ?>
</head>
<body class="<?= e($PAGE['body_class'] ?? '') ?>">
<a class="skip-link" href="#main"><?= e(t('skip_to_content')) ?></a>
<img class="site-watermark" src="<?= e(url($logo)) ?>" alt="" aria-hidden="true" width="620" height="790" loading="lazy" decoding="async">

<div class="topbar">
  <div class="wrap">
    <div class="topbar__contacts">
      <?php if ($phone1): ?>
      <a href="<?= e(tel_href($phone1)) ?>" aria-label="<?= e(t('call_us') . ' ' . phone_display($phone1)) ?>"><?= icon('phone') ?><span><?= e(phone_display($phone1)) ?></span></a>
      <?php endif; ?>
      <a class="topbar__mail" href="mailto:<?= e(setting('email')) ?>"><?= icon('mail') ?><span><?= e(setting('email')) ?></span></a>
      <span class="topbar__hours"><?= icon('clock') ?>&nbsp;<?= e(setting('hours_' . lang(), setting('hours_fr'))) ?></span>
    </div>
    <ul class="lang-switch" aria-label="<?= e(t('language')) ?>">
      <?php foreach (active_langs() as $code): ?>
      <li><a href="<?= e(lang_url($code)) ?>" hreflang="<?= e($code) ?>" lang="<?= e($code) ?>" <?= $code === lang() ? 'aria-current="true"' : '' ?>><?= strtoupper(e($code)) ?></a></li>
      <?php endforeach; ?>
    </ul>
  </div>
</div>

<?php if ($alert): ?>
<div class="alert-bar alert-bar--<?= e($alert['level']) ?>" role="<?= $alert['level'] === 'urgent' ? 'alert' : 'status' ?>">
  <div class="wrap">
    <?= icon($alert['level'] === 'info' ? 'info' : 'alert') ?>
    <span class="alert-bar__label"><?= e(t('alert_' . $alert['level'])) ?> :</span>
    <span><?= e(tr($alert, 'message')) ?>
      <?php if ($alert['link_url']): ?> <a href="<?= e($alert['link_url']) ?>"><?= e(t('learn_more')) ?></a><?php endif; ?>
    </span>
  </div>
</div>
<?php endif; ?>

<header class="site-header" id="site-header">
  <div class="wrap site-header__inner">
    <a class="brand" href="<?= e(url('index.php')) ?>" aria-label="<?= e($shortName . ', ' . t('home')) ?>">
      <img src="<?= e(url($logo)) ?>" alt="" width="46" height="58">
      <span class="brand__name">GLOBAL CARGO<br>TRANSPORT<small>SARL</small></span>
    </a>

    <button class="nav-toggle" type="button" aria-controls="primary-nav" aria-expanded="false" data-label-open="<?= e(t('open_menu')) ?>" data-label-close="<?= e(t('close_menu')) ?>">
      <?= icon('menu') ?><span><?= e(t('menu')) ?></span>
    </button>

    <nav class="primary-nav" id="primary-nav" aria-label="Navigation principale">
      <ul class="nav-list">
        <?php foreach ($navItems as $key => [$label, $href]): ?>
          <?php if ($key === 'services'): ?>
          <li class="has-mega">
            <button class="nav-link" type="button" aria-expanded="false" aria-controls="mega-services" <?= $PAGE['nav'] === 'services' ? 'aria-current="page"' : '' ?>>
              <?= e($label) ?><?= icon('chevron-down') ?>
            </button>
            <div class="mega" id="mega-services">
              <div class="mega__grid">
                <?php foreach ($megaGroups as $g => $items): ?>
                <div class="mega__group">
                  <h4><?= icon($groupIcons[$g] ?? 'parcel') ?><?= e($groupLabels[$g] ?? $g) ?></h4>
                  <ul>
                    <?php foreach ($items as $s): ?>
                    <li><a href="<?= e(url('service.php', ['slug' => $s['slug']])) ?>"><?= e(tr($s, 'title')) ?></a></li>
                    <?php endforeach; ?>
                  </ul>
                </div>
                <?php endforeach; ?>
              </div>
              <div class="mega__footer">
                <a class="mega__all" href="<?= e(url('services.php')) ?>"><?= e(t('all_services')) ?><?= icon('arrow-right') ?></a>
              </div>
            </div>
          </li>
          <?php else: ?>
          <li><a class="nav-link" href="<?= e(url($href)) ?>" <?= $PAGE['nav'] === $key ? 'aria-current="page"' : '' ?>><?= e($label) ?></a></li>
          <?php endif; ?>
        <?php endforeach; ?>
      </ul>
      <div class="nav-cta">
        <a class="btn btn--primary" href="<?= e(url('devis.php')) ?>"><?= e(t('nav_quote')) ?></a>
      </div>
    </nav>
  </div>
</header>

<?php if ($PAGE['breadcrumbs']): ?>
<nav class="breadcrumb" aria-label="<?= e(t('breadcrumb')) ?>">
  <div class="wrap">
    <ol>
      <li><a href="<?= e(url('index.php')) ?>"><?= e(t('home')) ?></a></li>
      <?php foreach ($PAGE['breadcrumbs'] as [$label, $href]): ?>
      <li><?php if ($href): ?><a href="<?= e($href) ?>"><?= e($label) ?></a><?php else: ?><span aria-current="page"><?= e($label) ?></span><?php endif; ?></li>
      <?php endforeach; ?>
    </ol>
  </div>
</nav>
<?php endif; ?>

<main id="main" tabindex="-1">
