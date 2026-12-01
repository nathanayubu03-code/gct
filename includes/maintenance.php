<!doctype html>
<html lang="<?= e(lang()) ?>">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title><?= e(t('maintenance_title')) ?> | <?= e(setting('site_short_name', 'GLOBAL CARGO TRANSPORT')) ?></title>
<style nonce="<?= e(csp_nonce()) ?>">
body{margin:0;font-family:system-ui,sans-serif;background:#F2F7FB;color:#0F2233;display:grid;place-items:center;min-height:100vh;padding:16px;text-align:center}
main{max-width:520px}h1{color:#006FB3}a{color:#006FB3;font-weight:700}
</style>
</head>
<body>
<main>
  <img src="<?= e(url(setting('logo_path', 'assets/img/logo.svg'))) ?>" alt="" width="96" height="96">
  <h1><?= e(t('maintenance_title')) ?></h1>
  <p><?= e(t('maintenance_text')) ?></p>
  <p><a href="<?= e(tel_href(setting('phone_1'))) ?>"><?= e(phone_display(setting('phone_1'))) ?></a><br>
     <a href="<?= e(wa_link()) ?>">WhatsApp</a></p>
</main>
</body>
</html>
