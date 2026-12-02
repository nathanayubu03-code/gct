# Mettre le site en ligne sur Cloudflare

Le site tourne entièrement chez Cloudflare :

- **Cloudflare Workers** exécute le code (dossier `src/`) ;
- **Cloudflare D1** contient la base de données (dossier `migrations/`) ;
- les images, le CSS et le JavaScript (dossier `public/`) sont servis par le réseau Cloudflare.

Pas de serveur à louer. L'offre gratuite suffit pour démarrer : 100 000 visites de pages par jour et 5 Go de base de données.

Tout se fait depuis le navigateur, sans terminal. Comptez 20 minutes.

Voir aussi : [GUIDE-ADMIN.md](GUIDE-ADMIN.md) pour l'utilisation quotidienne, et [ELEMENTS-A-FOURNIR.md](ELEMENTS-A-FOURNIR.md) pour les contenus à préparer.

---

## Étape 1 : créer le compte Cloudflare

1. Allez sur dash.cloudflare.com et créez un compte gratuit avec l'adresse e-mail de l'entreprise.
2. Confirmez l'adresse e-mail (lien reçu par e-mail).

## Étape 2 : créer la base de données

1. Dans le menu de gauche : **Storage & Databases > D1 SQL Database**.
2. Cliquez **Create Database**.
3. Nom : `gct-db` (exactement ce nom). Emplacement : laissez le choix automatique, ou choisissez Europe.
4. Cliquez **Create**.
5. Sur la page de la base, copiez le **Database ID**, de la forme `a1b2c3d4-...`.
6. Collez cet identifiant dans le fichier `wrangler.toml`, à la ligne `database_id = "..."`, à la place des zéros. Vous pouvez le faire directement sur GitHub : ouvrez le fichier, cliquez sur le crayon « Edit », modifiez, puis « Commit changes ».

Cet identifiant n'est pas un secret : il ne donne accès à rien sans votre compte Cloudflare.

## Étape 3 : relier le dépôt GitHub

1. Menu de gauche : **Compute (Workers) > Workers & Pages**, puis **Create**.
2. Choisissez **Import a repository**, puis connectez votre compte GitHub et autorisez l'accès au dépôt `gct`.
3. Sélectionnez le dépôt `gct`.
4. Réglages du projet :
   - **Project name** : `global-cargo-transport`
   - **Build command** : laissez vide
   - **Deploy command** : laissez `npx wrangler deploy` (valeur par défaut). Les tables de la base sont créées automatiquement avant chaque déploiement (section `[build]` de `wrangler.toml`).
   - **Production branch** : la branche qui contient le site (aujourd'hui `claude/gallant-pascal-mr0bee`, plus tard `main`)
5. Cliquez **Create and deploy**.

Le premier déploiement crée les tables et y place les données de départ. Il prend une à deux minutes. Ensuite, chaque modification envoyée sur GitHub met le site à jour automatiquement.

Si le déploiement échoue avec la ligne « [migrations] ÉCHEC », ouvrez **Settings > Builds > API token** et donnez au jeton la permission **D1 : Edit**, puis relancez le déploiement.

## Étape 4 : ajouter la clé secrète

Le site signe ses formulaires avec une clé secrète. Sans elle, il affiche « Configuration incomplète ».

1. Ouvrez le Worker `global-cargo-transport`, onglet **Settings > Variables and Secrets**.
2. Cliquez **Add**. Type : **Secret**. Nom : `APP_SECRET`.
3. Valeur : 64 caractères aléatoires (lettres et chiffres). Utilisez un générateur de mots de passe, avec la longueur réglée sur 64.
4. Cliquez **Deploy**. Ne changez plus cette clé ensuite : les formulaires ouverts au moment du changement seraient refusés.

## Étape 5 : vérifier

1. Sur la page du Worker, cliquez sur l'adresse `...workers.dev` affichée en haut.
2. La page d'accueil doit s'afficher avec le logo animé, les départs et les actualités de démonstration.
3. Inscrivez une adresse e-mail à la lettre d'information en bas de page : le message « Merci, votre inscription est enregistrée » doit apparaître.

## Étape 5 bis : créer le premier compte administrateur

1. Ouvrez `https://votre-adresse/admin`. Tant qu'aucun compte n'existe, le site affiche la page **Créer le premier compte administrateur**.
2. **Code d'installation** : collez la valeur du secret `APP_SECRET` saisie à l'étape 4. Seule la personne qui a configuré Cloudflare la connaît : un inconnu qui tomberait sur cette page ne peut pas créer de compte.
3. Remplissez nom, identifiant, e-mail et mot de passe (au moins 10 caractères ; une phrase comme « Le camion part de Goma à 6h » est solide et facile à retenir).
4. La page d'installation se ferme définitivement dès que le compte existe. Les autres comptes seront créés depuis le module **Utilisateurs**.

Sécurité de l'espace d'administration :

- blocage pendant 15 minutes après 5 mots de passe erronés (par appareil et par compte) ;
- déconnexion automatique après 30 minutes sans activité (un avertissement s'affiche 2 minutes avant) ; une saisie longue en cours garde la session ouverte ;
- nouveau mot de passe obligatoire à la première connexion d'un compte créé par un administrateur ;
- chaque connexion, modification ou suppression est inscrite au journal d'activité avec la date et l'adresse IP ;
- les droits de chaque rôle sont vérifiés par le serveur à chaque page, pas seulement dans le menu.

| Rôle | Accès |
|---|---|
| Super administrateur | Tout, y compris paramètres, utilisateurs, journal et sauvegarde |
| Responsable des opérations | Expéditions, départs, corridors, bandeau d'alerte |
| Commercial | Demandes de proforma, messages, grille tarifaire, lettre d'information |
| Éditeur | Actualités, événements, services, pages, médias, carrières, témoignages, partenaires, bandeau d'alerte, lettre d'information |

## Étape 6 : brancher le nom de domaine

1. Si vous n'avez pas encore de domaine, achetez-le dans **Domain Registration > Register Domains**. Cloudflare vend au prix coûtant, autour de 10 USD par an pour un `.com`. Pour un `.cd`, passez par un registraire congolais, puis ajoutez le domaine à Cloudflare avec **Add a domain**.
2. Ouvrez le Worker, onglet **Settings > Domains & Routes > Add > Custom domain**, puis entrez `www.votredomaine.com`. Recommencez avec `votredomaine.com`.
3. Le certificat HTTPS est créé automatiquement en quelques minutes.
4. Dans `wrangler.toml`, mettez `SITE_URL = "https://www.votredomaine.com"` : cette adresse sert pour le partage WhatsApp et Facebook et pour le référencement. Enregistrez (« Commit ») sur GitHub, le site se met à jour tout seul.

## Étape 7 (facultative) : activer les pièces jointes et les CV

Sans cette étape, le site fonctionne : le champ « pièce jointe » de la demande de proforma est masqué et les candidatures se font par e-mail.

1. Menu de gauche : **R2 Object Storage**. Cloudflare demande d'enregistrer une carte bancaire pour activer R2, même si l'usage reste gratuit jusqu'à 10 Go.
2. **Create bucket**, nom : `gct-fichiers`. Laissez-le **privé** (ne pas activer l'accès public).
3. Sur GitHub, dans `wrangler.toml`, retirez les `#` devant les trois lignes `[[r2_buckets]]`, `binding = "FILES"` et `bucket_name = "gct-fichiers"`, puis « Commit changes ».

Les fichiers reçoivent un nom aléatoire et ne sont jamais accessibles depuis le site public : seul l'espace d'administration pourra les télécharger.

## Étape 8 (facultative) : activer les e-mails

Sans cette étape, aucune demande n'est perdue : tout est enregistré dans la base et visible dans l'admin, et le client repart avec son numéro de demande et un bouton WhatsApp. Avec elle, l'entreprise reçoit un e-mail à chaque demande, et le client reçoit un accusé de réception.

1. Créez un compte gratuit sur resend.com (3 000 e-mails par mois).
2. Dans Resend, **Domains > Add domain** : entrez votre nom de domaine. Resend affiche des enregistrements DNS. Ajoutez-les dans Cloudflare, onglet **DNS** de votre domaine. La vérification prend quelques minutes.
3. Dans Resend, **API Keys > Create API key** (permission « Sending access »). Copiez la clé.
4. Dans Cloudflare, ouvrez le Worker, **Settings > Variables and Secrets > Add** : type **Secret**, nom `RESEND_API_KEY`, collez la clé.
5. Dans `wrangler.toml`, remplissez `MAIL_FROM`, par exemple `MAIL_FROM = "GLOBAL CARGO TRANSPORT <contact@votredomaine.com>"`, puis « Commit changes ».
6. Les notifications arrivent à l'adresse du paramètre `mail_to` (par défaut globalcargotransport@gmail.com).

Pour vérifier : envoyez une demande de proforma avec votre propre adresse e-mail. Vous devez recevoir l'accusé de réception, et l'adresse de l'entreprise la notification. Si rien n'arrive, regardez **Workers > gct > Logs** : un refus de Resend y est noté.

## Mises à jour du site

Chaque modification envoyée sur la branche de production de GitHub redéploie le site automatiquement. Les changements de structure de la base (fichiers du dossier `migrations/`) s'appliquent tout seuls pendant le déploiement, dans l'ordre, une seule fois chacun. Ils n'effacent jamais les données saisies dans l'admin.

## Mettre le site en pause

Dans **D1 > gct-db > Console**, exécutez :

```sql
UPDATE settings SET svalue = '1' WHERE skey = 'maintenance_mode';
```

Tous les visiteurs voient une page « Site en maintenance » avec le téléphone et WhatsApp. Pour rouvrir le site, remettez `'0'`. Les paramètres sont gardés en mémoire jusqu'à une minute.

## Sauvegardes

D1 garde automatiquement 30 jours d'historique (Time Travel) : on peut revenir à l'état de n'importe quelle minute du dernier mois. L'export manuel depuis l'admin arrivera à l'étape 5.

## Logo officiel

Le logo officiel de l'entreprise (aigle sur le globe, « We can carry the world ») est installé : `public/assets/img/logo-officiel.webp`.

- Sur l'accueil, il est animé en deux calques : l'aigle se pose sur le globe à l'ouverture de la page, puis se balance doucement ; un reflet passe sur le globe (`logo-aigle.webp` et `logo-globe.webp`).
- En-tête, pied de page et admin utilisent une version allégée (`logo-mini.webp`) ; le fond du site, une version en filigrane très discrète.
- Pour le remplacer plus tard : Admin > Paramètres > Logo (PNG ou WebP à fond transparent). « Revenir à l'image par défaut » réinstalle le logo officiel animé.

## Limites à connaître

- **Calcul :** l'offre gratuite limite le temps de calcul à 10 ms par requête. Les pages publiques restent en dessous. La vérification d'un mot de passe (PBKDF2, 100 000 itérations) demande environ 20 ms : la connexion à l'admin peut donc échouer de temps en temps avec l'erreur 1102 sur l'offre gratuite. Le plan **Workers Paid** (5 USD par mois, Settings > Plans) supprime ce risque. C'est le réglage recommandé dès que l'équipe utilise l'admin.
- **Limites anti-abus :** par adresse IP et par heure, 5 demandes de proforma, 5 messages de contact et 3 candidatures, plus un plafond de tentatives. Un client bloqué par erreur peut toujours appeler ou écrire sur WhatsApp.

## Travailler sur le site en local (développeurs)

```bash
npm install
cp .dev.vars.example .dev.vars   # puis mettre une clé APP_SECRET de 64 caractères
npm run dev                      # http://127.0.0.1:8787
```
