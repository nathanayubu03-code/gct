<?php
/**
 * Page d'accueil.
 * Sections dans l'ordre du cahier des charges (§5). Les sections alimentées
 * par l'admin (témoignages, partenaires) disparaissent quand elles sont vides.
 */
require __DIR__ . '/includes/init.php';
require __DIR__ . '/includes/corridor-map.php';

// --- Données ---
$homeServices = array_values(array_filter(active_services(), fn($s) => (int) $s['show_on_home'] === 1));

$showUnconfirmed = setting('show_unconfirmed_figures', '1') === '1';
$figures = db_all('SELECT * FROM key_figures WHERE is_active = 1' . ($showUnconfirmed ? '' : ' AND is_confirmed = 1') . ' ORDER BY sort_order LIMIT 4');

$sectors = db_all('SELECT * FROM sectors WHERE is_active = 1 ORDER BY sort_order');

$departures = db_all(
    'SELECT * FROM departures WHERE is_published = 1 AND departure_at >= NOW() ORDER BY departure_at LIMIT 3'
);

$posts = db_all(
    "SELECT p.*, c.name_fr AS cat_name_fr, c.name_en AS cat_name_en
       FROM posts p LEFT JOIN post_categories c ON c.id = p.category_id
      WHERE (p.status = 'publie' OR (p.status = 'programme' AND p.published_at <= NOW()))
        AND p.published_at <= NOW()
      ORDER BY p.published_at DESC LIMIT 3"
);
$nextEvent = db_one(
    "SELECT * FROM events WHERE status = 'publie' AND starts_at >= NOW() ORDER BY is_featured DESC, starts_at LIMIT 1"
);
// Trois cartes : l'événement à venir le plus proche prend la place du troisième article
if ($nextEvent) {
    $posts = array_slice($posts, 0, 2);
}

$testimonials = db_all('SELECT * FROM testimonials WHERE is_validated = 1 AND consent = 1 ORDER BY sort_order, id DESC LIMIT 3');
$partners = db_all('SELECT * FROM partners WHERE is_published = 1 AND authorization_obtained = 1 AND logo IS NOT NULL ORDER BY sort_order');

$corridors = load_corridors();

$heroImage = setting('hero_image');
$heroVideo = setting('hero_video');
$quoteModes = ['road', 'air', 'sea', 'lake', 'customs', 'warehouse'];

$PAGE = [
    'title' => '',
    'description' => t('hero_lead'),
    'nav' => 'home',
    'body_class' => 'page-home',
];
require __DIR__ . '/includes/header.php';
?>

<!-- 1. Hero -->
<section class="hero" aria-labelledby="hero-title">
  <?php if ($heroImage || $heroVideo): ?>
  <div class="hero__media" aria-hidden="true">
    <?php if ($heroImage): ?><img src="<?= e(url($heroImage)) ?>" alt="" fetchpriority="high"><?php endif; ?>
    <?php if ($heroVideo): ?><video data-hero-video data-src="<?= e(url($heroVideo)) ?>" muted loop playsinline preload="none" <?= $heroImage ? 'poster="' . e(url($heroImage)) . '"' : '' ?>></video><?php endif; ?>
  </div>
  <?php endif; ?>

  <!-- Motif : trajets en pointillés reliant des points -->
  <svg class="hero__pattern" viewBox="0 0 720 560" aria-hidden="true" focusable="false">
    <g fill="none" stroke="#9ED8F7" stroke-width="2" stroke-linecap="round">
      <path class="route" d="M40 470 C 180 400, 230 300, 360 280 S 560 180, 690 80"/>
      <path class="route" d="M120 540 C 220 450, 330 430, 420 360 S 600 300, 700 330"/>
      <path class="route" d="M360 280 C 380 360, 330 430, 300 520"/>
      <path class="route" d="M200 120 C 280 160, 320 220, 360 280"/>
    </g>
    <g fill="#FFFFFF">
      <circle class="dot" cx="40" cy="470" r="5"/><circle class="dot" cx="360" cy="280" r="8"/>
      <circle class="dot" cx="690" cy="80" r="5"/><circle class="dot" cx="700" cy="330" r="5"/>
      <circle class="dot" cx="300" cy="520" r="5"/><circle class="dot" cx="200" cy="120" r="5"/>
      <circle class="dot" cx="420" cy="360" r="4"/><circle class="dot" cx="120" cy="540" r="4"/>
    </g>
  </svg>

  <div class="wrap">
    <div class="hero__grid">
      <div class="hero__inner hero__text">
        <p class="hero__kicker"><?= e(t('hero_kicker')) ?></p>
        <h1 id="hero-title"><?= e(setting('site_name')) ?></h1>
        <p class="hero__slogan"><?= e(setting('slogan')) ?></p>
        <p class="hero__lead"><?= e(t('hero_lead')) ?></p>
        <div class="hero__actions">
          <a class="btn btn--light" href="<?= e(url('devis.php')) ?>"><?= icon('truck') ?><?= e(t('hero_cta_quote')) ?></a>
          <a class="btn btn--ghost-light" href="<?= e(url('services.php')) ?>"><?= e(t('hero_cta_services')) ?></a>
        </div>
      </div>
      <div class="hero__logo" aria-hidden="true">
        <img src="<?= e(url(setting('logo_path', 'assets/img/logo.svg'))) ?>" alt="" width="360" height="459" fetchpriority="high">
      </div>
    </div>
  </div>
</section>

<!-- 2. Boîte d'action rapide -->
<div class="wrap">
  <div class="quickbox" data-tabs>
    <div class="tabs__list" role="tablist" aria-label="<?= e(t('quick_box')) ?>">
      <button class="tabs__tab" type="button" role="tab" id="tab-track" aria-controls="panel-track" aria-selected="true"><?= icon('search') ?><?= e(t('tab_track')) ?></button>
      <button class="tabs__tab" type="button" role="tab" id="tab-quote" aria-controls="panel-quote" aria-selected="false" tabindex="-1"><?= icon('calculator') ?><?= e(t('tab_quote')) ?></button>
    </div>

    <div class="tabs__panel" role="tabpanel" id="panel-track" aria-labelledby="tab-track">
      <h2 class="quickbox__title sr-only"><?= e(t('tab_track')) ?></h2>
      <form class="inline-form inline-form--track" action="<?= e(url('suivi.php')) ?>" method="get">
        <div class="field">
          <label for="qt-number"><?= e(t('tracking_number')) ?></label>
          <input class="input" id="qt-number" name="n" type="text" inputmode="text" autocomplete="off" autocapitalize="characters"
                 placeholder="<?= e(t('tracking_placeholder')) ?>" pattern="[Gg][Cc][Tt]-?\d{4}-?\d{6}" required aria-describedby="qt-help">
          <span class="hint" id="qt-help"><?= e(t('tracking_help')) ?></span>
        </div>
        <button class="btn btn--primary" type="submit"><?= icon('search') ?><?= e(t('track_button')) ?></button>
      </form>
    </div>

    <div class="tabs__panel" role="tabpanel" id="panel-quote" aria-labelledby="tab-quote" hidden>
      <h2 class="quickbox__title sr-only"><?= e(t('tab_quote')) ?></h2>
      <form class="inline-form inline-form--quote" action="<?= e(url('devis.php')) ?>" method="get">
        <div class="field">
          <label for="qq-mode"><?= e(t('quote_mode')) ?></label>
          <select class="select" id="qq-mode" name="mode">
            <option value=""><?= e(t('choose')) ?></option>
            <?php foreach ($quoteModes as $m): ?>
            <option value="<?= e($m) ?>"><?= e(mode_label($m)) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
        <div class="field">
          <label for="qq-from"><?= e(t('quote_origin')) ?></label>
          <input class="input" id="qq-from" name="from" type="text" autocomplete="off" placeholder="<?= e(t('origin_placeholder')) ?>">
        </div>
        <div class="field">
          <label for="qq-to"><?= e(t('quote_destination')) ?></label>
          <input class="input" id="qq-to" name="to" type="text" autocomplete="off" placeholder="<?= e(t('destination_placeholder')) ?>">
        </div>
        <button class="btn btn--primary" type="submit"><?= e(t('quote_button')) ?><?= icon('arrow-right') ?></button>
      </form>
    </div>
  </div>

  <!-- 3. Points forts -->
  <div class="strengths reveal-stagger" data-reveal>
    <?php foreach ([['pin', 1], ['route', 2], ['customs', 3], ['eye', 4]] as [$ic, $i]): ?>
    <div class="strength">
      <span class="card__icon"><?= icon($ic) ?></span>
      <div><h3><?= e(t("strength_{$i}_title")) ?></h3><p><?= e(t("strength_{$i}_text")) ?></p></div>
    </div>
    <?php endforeach; ?>
  </div>
</div>

<!-- 4. Modes de transport -->
<?php if ($homeServices): ?>
<section class="section" aria-labelledby="modes-title">
  <div class="wrap">
    <div class="section__head reveal" data-reveal>
      <span class="kicker"><?= e(t('nav_services')) ?></span>
      <h2 id="modes-title"><?= e(t('modes_title')) ?></h2>
      <p><?= e(t('modes_lead')) ?></p>
    </div>
    <div class="grid grid--3 reveal-stagger" data-reveal>
      <?php foreach ($homeServices as $s): ?>
      <article class="card card--link">
        <span class="card__icon"><?= icon($s['icon']) ?></span>
        <h3><a class="stretched" href="<?= e(url('service.php', ['slug' => $s['slug']])) ?>"><?= e(tr($s, 'title')) ?></a></h3>
        <p><?= e(tr($s, 'summary')) ?></p>
        <span class="card__link" aria-hidden="true"><?= e(t('learn_more')) ?><?= icon('arrow-right') ?></span>
      </article>
      <?php endforeach; ?>
    </div>
  </div>
</section>
<?php endif; ?>

<!-- 5. Chiffres clés -->
<?php if ($figures): ?>
<section class="section section--blue" aria-labelledby="figures-title">
  <div class="wrap">
    <div class="section__head section__head--center reveal" data-reveal>
      <h2 id="figures-title"><?= e(t('figures_title')) ?></h2>
    </div>
    <div class="figures reveal-stagger" data-reveal>
      <?php foreach ($figures as $f): ?>
      <div class="figure">
        <span class="figure__value"><?= e($f['prefix'] ?? '') ?><span data-count="<?= (int) $f['value'] ?>"><?= number_format((int) $f['value'], 0, ',', ' ') ?></span><?= e($f['suffix'] ?? '') ?></span>
        <span class="figure__label"><?= e(tr($f, 'label')) ?></span>
      </div>
      <?php endforeach; ?>
    </div>
  </div>
</section>
<?php endif; ?>

<!-- 6. Comment ça marche -->
<section class="section section--ice" aria-labelledby="how-title">
  <div class="wrap">
    <div class="section__head section__head--center reveal" data-reveal>
      <h2 id="how-title"><?= e(t('how_title')) ?></h2>
      <p><?= e(t('how_lead')) ?></p>
    </div>
    <ol class="steps reveal-stagger" data-reveal>
      <?php for ($i = 1; $i <= 4; $i++): ?>
      <li class="step"><h3><?= e(t("how_{$i}_title")) ?></h3><p><?= e(t("how_{$i}_text")) ?></p></li>
      <?php endfor; ?>
    </ol>
  </div>
</section>

<!-- 7. Aperçu des corridors -->
<?php if ($corridors): ?>
<section class="section" aria-labelledby="corridors-title">
  <div class="wrap home-corridors">
    <div class="reveal" data-reveal>
      <span class="kicker"><?= e(t('nav_corridors')) ?></span>
      <h2 id="corridors-title"><?= e(t('corridors_title')) ?></h2>
      <p class="muted"><?= e(t('corridors_lead')) ?></p>
      <ul class="corridor-list">
        <?php foreach (array_slice($corridors, 0, 5) as $c): ?>
        <li><?= icon(mode_icon(explode(',', $c['modes'])[0])) ?><span><strong><?= e(tr($c, 'name')) ?></strong><br><small><?= e(tr($c, 'lead_time')) ?></small></span></li>
        <?php endforeach; ?>
      </ul>
      <a class="btn btn--ghost" href="<?= e(url('corridors.php')) ?>"><?= e(t('corridors_cta')) ?><?= icon('arrow-right') ?></a>
    </div>
    <div class="reveal" data-reveal>
      <?php render_corridor_map($corridors); ?>
    </div>
  </div>
</section>
<?php endif; ?>

<!-- 8. Secteurs servis -->
<?php if ($sectors): ?>
<section class="section section--ice" aria-labelledby="sectors-title">
  <div class="wrap">
    <div class="section__head reveal" data-reveal>
      <h2 id="sectors-title"><?= e(t('sectors_title')) ?></h2>
      <p><?= e(t('sectors_lead')) ?></p>
    </div>
    <ul class="chips reveal-stagger" data-reveal>
      <?php foreach ($sectors as $sec): ?>
      <li><a class="chip" href="<?= e(url('secteurs.php')) ?>#<?= e($sec['slug']) ?>"><?= icon($sec['icon']) ?><?= e(tr($sec, 'name')) ?></a></li>
      <?php endforeach; ?>
    </ul>
  </div>
</section>
<?php endif; ?>

<!-- 9. Prochains départs -->
<section class="section" aria-labelledby="departures-title">
  <div class="wrap">
    <div class="flex-between section__head reveal" data-reveal>
      <div>
        <h2 id="departures-title"><?= e(t('departures_title')) ?></h2>
        <p><?= e(t('departures_lead')) ?></p>
      </div>
      <a class="btn btn--ghost btn--sm" href="<?= e(url('departs.php')) ?>"><?= e(t('all_departures')) ?></a>
    </div>
    <?php if ($departures): ?>
    <ul class="departures reveal-stagger" data-reveal>
      <?php foreach ($departures as $d):
          [$day, $mon] = date_badge($d['departure_at']);
          $capClass = ['disponible' => 'ok', 'presque_complet' => 'warn', 'complet' => 'danger'][$d['capacity_status']];
      ?>
      <li class="departure">
        <div class="departure__top">
          <time class="date-badge" datetime="<?= e(date('c', strtotime($d['departure_at']))) ?>"><strong><?= e($day) ?></strong><span><?= e($mon) ?></span></time>
          <div>
            <div class="departure__route"><?= e($d['origin']) ?><?= icon('arrow-right') ?><?= e($d['destination']) ?></div>
            <div class="departure__kind"><?= icon(mode_icon($d['mode'])) ?><?= e(tr($d, 'kind') ?: mode_label($d['mode'])) ?></div>
          </div>
        </div>
        <span class="badge badge--<?= $capClass ?>"><?= e(t('capacity_' . $d['capacity_status'])) ?></span>
        <?php if ($d['cutoff_at']): ?><p class="departure__meta"><?= e(t('departure_cutoff')) ?> <?= e(format_date($d['cutoff_at'], true)) ?></p><?php endif; ?>
        <?php if ($d['capacity_status'] !== 'complet'): ?>
        <a class="btn btn--primary btn--sm" href="<?= e(url('devis.php', ['mode' => $d['mode'], 'from' => $d['origin'], 'to' => $d['destination'], 'depart' => $d['id']])) ?>"><?= e(t('book_place')) ?></a>
        <?php endif; ?>
      </li>
      <?php endforeach; ?>
    </ul>
    <?php else: ?>
    <p class="notice"><?= e(t('departures_none')) ?></p>
    <?php endif; ?>
  </div>
</section>

<!-- 10. Pourquoi nous choisir -->
<section class="section section--ice" aria-labelledby="why-title">
  <div class="wrap">
    <div class="section__head reveal" data-reveal>
      <h2 id="why-title"><?= e(t('why_title')) ?></h2>
    </div>
    <ul class="why reveal-stagger" data-reveal>
      <?php foreach ([['clock', 1], ['shield', 2], ['map', 3], ['users', 4], ['eye', 5]] as [$ic, $i]): ?>
      <li><span class="card__icon"><?= icon($ic) ?></span><div><h3><?= e(t("why_{$i}_title")) ?></h3><p><?= e(t("why_{$i}_text")) ?><?php if ($i === 5): ?> <a href="<?= e(url('mentions-legales.php')) ?>"><?= e(t('nav_legal')) ?></a><?php endif; ?></p></div></li>
      <?php endforeach; ?>
    </ul>
  </div>
</section>

<!-- 11. Actualités et événements -->
<?php if ($posts || $nextEvent): ?>
<section class="section" aria-labelledby="news-title">
  <div class="wrap">
    <div class="flex-between section__head reveal" data-reveal>
      <h2 id="news-title"><?= e(t('news_title')) ?></h2>
      <a class="btn btn--ghost btn--sm" href="<?= e(url('actualites.php')) ?>"><?= e(t('all_news')) ?></a>
    </div>
    <div class="grid grid--3 reveal-stagger" data-reveal>
      <?php foreach ($posts as $p): ?>
      <article class="post-card">
        <div class="post-card__media">
          <?php if ($p['cover_image']): ?>
            <img src="<?= e(url($p['cover_image'])) ?>" alt="<?= e($p['cover_alt'] ?? '') ?>" loading="lazy" width="640" height="360">
          <?php else: ?>
            <div class="placeholder"><?= e(t('photo_to_provide')) ?></div>
          <?php endif; ?>
        </div>
        <div class="post-card__body">
          <div class="post-card__meta">
            <?php if ($p['cat_name_fr']): ?><span class="badge badge--plain"><?= e(tr($p, 'cat_name')) ?></span><?php endif; ?>
            <time datetime="<?= e(date('Y-m-d', strtotime($p['published_at']))) ?>"><?= e(format_date($p['published_at'])) ?></time>
          </div>
          <h3><a href="<?= e(url('actualite.php', ['slug' => $p['slug']])) ?>"><?= e(tr($p, 'title')) ?></a></h3>
          <p><?= e(tr($p, 'excerpt') ?: excerpt(tr($p, 'body'))) ?></p>
        </div>
      </article>
      <?php endforeach; ?>
      <?php if ($nextEvent): [$day, $mon] = date_badge($nextEvent['starts_at']); ?>
      <article class="post-card post-card--event">
        <div class="post-card__media event-media">
          <time class="date-badge date-badge--lg" datetime="<?= e(date('c', strtotime($nextEvent['starts_at']))) ?>"><strong><?= e($day) ?></strong><span><?= e($mon) ?></span></time>
        </div>
        <div class="post-card__body">
          <div class="post-card__meta"><span class="badge badge--plain"><?= icon('calendar') ?><?= e(t('event')) ?></span><?php if ($nextEvent['location']): ?><span><?= e($nextEvent['location']) ?></span><?php endif; ?></div>
          <h3><a href="<?= e(url('evenements.php', ['slug' => $nextEvent['slug']])) ?>"><?= e(tr($nextEvent, 'title')) ?></a></h3>
          <p><?= e(excerpt(tr($nextEvent, 'description'))) ?></p>
        </div>
      </article>
      <?php endif; ?>
    </div>
  </div>
</section>
<?php endif; ?>

<!-- 12. Témoignages (uniquement réels et validés) -->
<?php if ($testimonials): ?>
<section class="section section--ice" aria-labelledby="testi-title">
  <div class="wrap">
    <div class="section__head reveal" data-reveal><h2 id="testi-title"><?= e(t('testimonials_title')) ?></h2></div>
    <div class="grid grid--3 reveal-stagger" data-reveal>
      <?php foreach ($testimonials as $tm): ?>
      <figure class="card testimonial">
        <span class="card__icon"><?= icon('quote') ?></span>
        <blockquote><?= e(tr($tm, 'content')) ?></blockquote>
        <figcaption><strong><?= e($tm['author_name']) ?></strong><?= e(trim(($tm['author_role'] ?? '') . ($tm['organization'] ? ', ' . $tm['organization'] : ''), ', ')) ?></figcaption>
      </figure>
      <?php endforeach; ?>
    </div>
  </div>
</section>
<?php endif; ?>

<!-- 13. Partenaires et clients (avec autorisation uniquement) -->
<?php if ($partners): ?>
<section class="section" aria-labelledby="partners-title">
  <div class="wrap">
    <div class="section__head section__head--center"><h2 id="partners-title"><?= e(t('partners_title')) ?></h2></div>
    <ul class="partners">
      <?php foreach ($partners as $pa): ?>
      <li><?php if ($pa['url']): ?><a href="<?= e($pa['url']) ?>" rel="noopener" target="_blank"><?php endif; ?>
        <img src="<?= e(url($pa['logo'])) ?>" alt="<?= e($pa['name']) ?>" loading="lazy" height="56">
        <?php if ($pa['url']): ?></a><?php endif; ?></li>
      <?php endforeach; ?>
    </ul>
  </div>
</section>
<?php endif; ?>

<!-- 14. Appel à l'action final -->
<section class="section" aria-labelledby="cta-title">
  <div class="wrap">
    <div class="cta-final reveal" data-reveal>
      <h2 id="cta-title"><?= e(t('final_cta_title')) ?></h2>
      <p><?= e(t('final_cta_text')) ?></p>
      <div class="cta-final__actions">
        <a class="btn btn--light" href="<?= e(url('devis.php')) ?>"><?= e(t('nav_quote')) ?></a>
        <a class="btn btn--ghost-light" href="<?= e(tel_href(setting('phone_1'))) ?>"><?= icon('phone') ?><?= e(t('call')) ?> <?= e(phone_display(setting('phone_1'))) ?></a>
        <a class="btn btn--wa" href="<?= e(wa_link(t('whatsapp_default_msg'))) ?>" rel="noopener" target="_blank"><?= icon('whatsapp') ?>WhatsApp</a>
      </div>
    </div>
  </div>
</section>

<?php require __DIR__ . '/includes/footer.php'; ?>
