# Installation de GLOBAL CARGO TRANSPORT (version étape 1)

Ce guide sera complété à l'étape 7. Il couvre déjà ce qu'il faut pour mettre en ligne le site public.

## Architecture retenue

Le site tourne en PHP 8.2 + MySQL/MariaDB sur un hébergement mutualisé cPanel. Cloudflare se place devant (DNS, HTTPS, cache, protection). Cloudflare Pages ou Workers ne peuvent pas exécuter ce code PHP : le domaine doit pointer vers l'hébergement cPanel, avec le nuage orange activé dans Cloudflare.

## 1. Base de données

1. cPanel > Bases de données MySQL : créez une base (ex. `compte_gct`) et un utilisateur avec un mot de passe solide, puis donnez-lui tous les privilèges sur la base.
2. cPanel > phpMyAdmin : sélectionnez la base, onglet Importer, importez `install/install.sql`, puis `install/seed.sql`.

## 2. Fichiers

1. Envoyez tout le contenu du dépôt dans `public_html` (Gestionnaire de fichiers ou FTP).
2. Copiez `includes/config.example.php` en `gct-config.php` **à côté** de `public_html` (hors racine web). Si l'hébergeur ne le permet pas, copiez-le en `includes/config.php` : le dossier `includes` est bloqué par `.htaccess`.
3. Remplissez la configuration : identifiants de base, `SITE_URL`, `APP_SECRET` (64 caractères aléatoires).
4. Vérifiez que le dossier `uploads` est inscriptible (droits 755).

## 3. Cloudflare

1. Ajoutez le domaine dans Cloudflare et remplacez les serveurs de noms chez le registraire.
2. Enregistrement DNS `A` (ou `CNAME` pour `www`) vers l'IP de l'hébergement, nuage orange activé.
3. SSL/TLS > Overview : **Full (strict)**. Activez d'abord le certificat AutoSSL dans cPanel. N'utilisez pas « Flexible ».
4. SSL/TLS > Edge Certificates : activez « Always Use HTTPS ».
5. Speed > Optimization : **désactivez Rocket Loader** (il casse les scripts protégés par la CSP). Laissez Brotli activé.
6. Laissez `TRUST_CLOUDFLARE` à `true` dans la configuration : le site lit alors l'IP réelle des visiteurs dans `CF-Connecting-IP`, uniquement quand la requête vient d'une adresse Cloudflare. Sans ça, le blocage des tentatives de connexion bloquerait tous les visiteurs à la fois.

## 4. Logo officiel

Le site utilise par défaut `assets/img/logo.svg`, une reproduction vectorielle animée du logo (aigle sur le globe). Pour utiliser le fichier original :

1. Déposez le fichier en PNG ou WebP avec fond transparent, au moins 800 px de large, dans `assets/img/` (ex. `logo-officiel.png`).
2. Dans la table `settings`, mettez `logo_path` à `assets/img/logo-officiel.png` (à l'étape 5, ce réglage se fera depuis Admin > Paramètres > Logo).

Les animations du hero (apparition, flottement, halo) s'appliquent aussi au fichier original. La rotation du globe et le battement des ailes n'existent que sur la version SVG.
