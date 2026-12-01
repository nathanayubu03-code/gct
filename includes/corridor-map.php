<?php
/**
 * Carte SVG schématique des corridors, générée depuis les tables
 * corridors et corridor_points (coordonnées éditables dans l'admin).
 * Fonctionne sans JavaScript : main.js ajoute seulement le survol et le clic.
 */

/** Charge les corridors actifs avec leurs points ordonnés. */
function load_corridors(): array
{
    $corridors = db_all('SELECT * FROM corridors WHERE is_active = 1 ORDER BY sort_order, id');
    if (!$corridors) {
        return [];
    }
    $points = db_all('SELECT * FROM corridor_points ORDER BY corridor_id, sort_order, id');
    $byId = [];
    foreach ($points as $p) {
        $byId[$p['corridor_id']][] = $p;
    }
    foreach ($corridors as &$c) {
        $c['points'] = $byId[$c['id']] ?? [];
    }
    return $corridors;
}

/** Libellés des modes d'un corridor (« road,sea » → « Routier, Maritime »). */
function corridor_modes_label(string $modes): string
{
    return implode(', ', array_map('mode_label', array_filter(array_map('trim', explode(',', $modes)))));
}

/** Affiche la carte. $withInfo : zone de description sous la carte (mise à jour au survol). */
function render_corridor_map(array $corridors, bool $withInfo = true): void
{
    // Position des étiquettes pour éviter les chevauchements : [dx, dy, ancrage]
    $labelPos = [
        'Goma' => [-14, 6, 'end'], 'Gisenyi/Rubavu' => [8, -12, 'start'], 'Bukavu' => [-12, 6, 'end'],
        'Butembo' => [-12, 6, 'end'], 'Beni' => [-12, 6, 'end'], 'Bunia' => [12, 0, 'start'],
        'Kisangani' => [0, -16, 'middle'], 'Kinshasa' => [0, -16, 'middle'], 'Matadi' => [0, 26, 'middle'],
        'Kampala' => [0, -16, 'middle'], 'Nairobi' => [12, -6, 'start'], 'Mombasa' => [-12, 22, 'end'],
        'Kigali' => [12, 20, 'start'], 'Dar es Salaam' => [-12, 6, 'end'], 'Lubumbashi' => [12, 5, 'start'],
    ];
    $cities = [];
    foreach ($corridors as $c) {
        foreach ($c['points'] as $p) {
            $key = $p['name'];
            if (!isset($cities[$key]) || $p['is_hub']) {
                $cities[$key] = $p;
            }
        }
    }
    ?>
    <figure class="corridor-map" data-map>
      <svg viewBox="0 0 800 500" role="group" aria-labelledby="cmap-title">
        <title id="cmap-title"><?= e(t('map_title')) ?></title>
        <!-- Fond : terres, océans, lacs (schématique) -->
        <rect x="0" y="0" width="800" height="500" fill="#E3F1FA"/>
        <path class="cmap__land" d="M28 40 H760 Q790 120 778 250 Q770 330 795 460 V500 H28 Q40 420 24 340 Q10 300 28 260 Z"/>
        <ellipse class="cmap__lake" cx="478" cy="290" rx="13" ry="36"/>
        <ellipse class="cmap__lake" cx="645" cy="195" rx="38" ry="30"/>
        <ellipse class="cmap__lake" cx="520" cy="405" rx="10" ry="58" transform="rotate(-18 520 405)"/>
        <text class="cmap__country" x="200" y="400">RDC</text>
        <text class="cmap__country" x="575" y="105">OUGANDA</text>
        <text class="cmap__country" x="705" y="130">KENYA</text>
        <text class="cmap__country" x="600" y="372">RWANDA</text>
        <text class="cmap__country" x="650" y="420">TANZANIE</text>
        <?php foreach ($corridors as $c):
            if (count($c['points']) < 2) { continue; }
            $d = '';
            foreach ($c['points'] as $i => $p) {
                $d .= ($i === 0 ? 'M' : ' L') . (int) $p['x'] . ' ' . (int) $p['y'];
            }
            $style = in_array($c['line_style'], ['dashed', 'water'], true) ? ' cmap__line--' . $c['line_style'] : '';
            $info = tr($c, 'name') . ' : ' . tr($c, 'lead_time') . '. ' . corridor_modes_label($c['modes']) . '.'
                . ($c['border_posts'] ? ' ' . $c['border_posts'] . '.' : '');
        ?>
        <g class="cmap__route" tabindex="0" role="button" data-slug="<?= e($c['slug']) ?>"
           data-name="<?= e(tr($c, 'name')) ?>" data-info="<?= e($info) ?>" aria-label="<?= e($info) ?>">
          <path class="cmap__hit" d="<?= e($d) ?>"/>
          <path class="cmap__line<?= $style ?>" d="<?= e($d) ?>"/>
        </g>
        <?php endforeach; ?>
        <?php foreach ($cities as $name => $p):
            [$dx, $dy, $anchor] = $labelPos[$name] ?? [12, 5, 'start'];
            $isGoma = $name === 'Goma';
        ?>
          <?php if ($p['is_border'] && !$p['is_hub']): ?>
            <rect class="cmap__border" x="<?= $p['x'] - 6 ?>" y="<?= $p['y'] - 6 ?>" width="12" height="12" transform="rotate(45 <?= (int) $p['x'] ?> <?= (int) $p['y'] ?>)"><title><?= e($name) ?></title></rect>
          <?php else: ?>
            <circle class="cmap__city<?= $p['is_hub'] ? ' cmap__city--hub' : '' ?><?= $isGoma ? ' cmap__city--goma' : '' ?>" cx="<?= (int) $p['x'] ?>" cy="<?= (int) $p['y'] ?>" r="<?= $isGoma ? 10 : 7 ?>"/>
            <text class="cmap__label<?= $isGoma ? ' cmap__label--goma' : '' ?>" x="<?= $p['x'] + $dx ?>" y="<?= $p['y'] + $dy ?>" text-anchor="<?= $anchor ?>"><?= e($name) ?></text>
          <?php endif; ?>
        <?php endforeach; ?>
      </svg>
      <ul class="cmap-legend">
        <li><svg viewBox="0 0 30 12" aria-hidden="true"><path d="M2 6h26" stroke="#006FB3" stroke-width="4" stroke-linecap="round"/></svg><?= e(t('map_legend_road')) ?></li>
        <li><svg viewBox="0 0 30 12" aria-hidden="true"><path d="M2 6h26" stroke="#0093DD" stroke-width="4" stroke-dasharray="8 5"/></svg><?= e(t('map_legend_water')) ?></li>
        <li><svg viewBox="0 0 30 12" aria-hidden="true"><path d="M2 6h26" stroke="#8A9BAB" stroke-width="3.5" stroke-dasharray="2 7" stroke-linecap="round"/></svg><?= e(t('map_legend_link')) ?></li>
        <li><svg viewBox="0 0 30 12" aria-hidden="true"><rect x="10" y="1" width="9" height="9" fill="#E8890C" transform="rotate(45 15 6)"/></svg><?= e(t('map_legend_border')) ?></li>
      </ul>
      <?php if ($withInfo): ?>
      <figcaption class="cmap-info" aria-live="polite" data-map-info><?= e(t('corridors_lead')) ?></figcaption>
      <?php endif; ?>
    </figure>
    <?php
}
