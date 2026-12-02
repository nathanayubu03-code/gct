# GLOBAL CARGO TRANSPORT SARL : site web et espace d'administration

Site du transporteur et transitaire multimodal GLOBAL CARGO TRANSPORT SARL (Goma, Nord-Kivu, RDC), « WE CAN CARRY THE WORLD ».

- **Site public** : présentation, services, corridors, suivi d'expédition, demande de proforma, départs programmés, actualités, événements, carrières, outils (calculateurs, Incoterms), en français, anglais et swahili.
- **Espace d'administration** (`/admin`) : l'équipe gère les demandes de proforma, expéditions, contenus, médias, utilisateurs et paramètres sans toucher au code.

## Documentation

| Document | Pour qui |
|---|---|
| [install/README-INSTALLATION.md](install/README-INSTALLATION.md) | Mise en ligne sur Cloudflare, pas à pas, sans terminal |
| [install/GUIDE-ADMIN.md](install/GUIDE-ADMIN.md) | L'équipe : publier une actualité, créer un événement, suivre une expédition, traiter une demande de proforma |
| [install/ELEMENTS-A-FOURNIR.md](install/ELEMENTS-A-FOURNIR.md) | La direction : logo, photos, textes, tarifs et validations à fournir |

## Architecture

Le site tourne entièrement chez Cloudflare, sans serveur à louer :

| Élément | Technologie |
|---|---|
| Code serveur | Cloudflare Workers, JavaScript sans framework ni dépendance d'exécution (`src/`) |
| Base de données | Cloudflare D1 (SQLite), migrations dans `migrations/` |
| Fichiers envoyés | Cloudflare R2, bucket privé (facultatif) |
| Fichiers statiques | `public/` (CSS, JavaScript, images, Leaflet hébergé localement) |
| E-mails | Resend (facultatif) |
| Front-end | HTML sémantique, CSS (variables, Grid, Flexbox), JavaScript vanilla |

```
src/
  index.js            routage du site public
  lib/                base de données, gabarits HTML sûrs, sécurité, langues, e-mails, fichiers
  lang/               textes d'interface FR, EN, SW
  pages/              pages publiques
  views/              gabarit commun, carte des corridors, composants
  admin/              espace d'administration (authentification, rôles, moteur commun, modules)
  styles/base.css     CSS critique, intégré dans chaque page
public/assets/        CSS, JS, images, icônes, logo animé
migrations/           structure de la base et données de départ
install/              documentation
```

## Développement local

```bash
npm install
cp .dev.vars.example .dev.vars
npm run dev
```

`.dev.vars` doit contenir une clé `APP_SECRET` de 64 caractères. Le site local répond sur http://127.0.0.1:8787 ; la première visite de `/admin` propose de créer le compte super administrateur (code d'installation : la valeur de `APP_SECRET`).

Déploiement : `npm run deploy`, ou automatiquement à chaque envoi sur GitHub une fois le dépôt relié à Cloudflare (voir le guide d'installation).

## Sécurité, en résumé

- Requêtes SQL préparées partout ; gabarits HTML à échappement automatique ; HTML des articles nettoyé.
- Politique de sécurité du contenu (CSP) avec nonce par requête, `X-Frame-Options`, `Referrer-Policy`, HSTS.
- Formulaires publics : jeton signé HMAC, champ piège, délai minimal, contrôle de l'origine, limites par IP.
- Admin : mots de passe PBKDF2-SHA256 (100 000 itérations), sessions à jeton haché en base, cookies HttpOnly, Secure et SameSite=Strict, blocage après 5 échecs, déconnexion après 30 minutes d'inactivité, rôles vérifiés côté serveur, jeton CSRF, journal d'activité.
- Fichiers : type réel lu dans le contenu, 5 Mo maximum, nom aléatoire, stockage privé, jamais exécutés.
- Suivi d'expédition limité à 20 recherches par 10 minutes et par IP, sans aucune donnée sensible.

## Écarts assumés par rapport au cahier des charges initial

| Demandé | Réalisé | Raison |
|---|---|---|
| PHP 8.2, MySQL, cPanel | Cloudflare Workers, D1, R2 | Hébergement entièrement chez Cloudflare, à la demande de l'entreprise |
| Mots de passe Argon2id ou bcrypt | PBKDF2-SHA256, 100 000 itérations | Seul algorithme de hachage de mots de passe intégré à Cloudflare Workers |
| Redimensionnement des images avec GD | Redimensionnement et conversion WebP dans le navigateur avant l'envoi | Pas de bibliothèque d'images chez Cloudflare ; en prime, envois bien plus légers |
| Réglages SMTP dans l'admin | Envoi par l'API Resend, clé dans les secrets Cloudflare | Cloudflare Workers ne fait pas de SMTP ; la clé n'est jamais stockée en base |
| Leaflet chargé depuis un CDN | Leaflet hébergé avec le site | Aucune dépendance à un serveur tiers, politique de sécurité plus stricte |

## Résultats des contrôles

- Lighthouse (téléphone, 4G lente simulée), page d'accueil : 100 en performance, accessibilité, bonnes pratiques et référencement ; 65 Ko transférés.
- axe-core, WCAG 2.1 A et AA : aucune violation sur 25 pages publiques et 10 écrans d'administration.
- Tests de sécurité : injections de script dans tous les formulaires, injections SQL, accès aux fichiers privés, redirections ouvertes, falsification de requêtes : aucune faille trouvée.
