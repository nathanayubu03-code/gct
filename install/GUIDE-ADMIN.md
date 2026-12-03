# Guide de l'espace d'administration

Ce guide s'adresse à l'équipe de GLOBAL CARGO TRANSPORT. Aucune connaissance technique n'est nécessaire. Tout se fait depuis un téléphone ou un ordinateur, dans le navigateur.

## Se connecter

1. Ouvrez l'adresse du site suivie de `/admin` (par exemple `https://www.votresite.com/admin`).
2. Saisissez votre identifiant (ou votre e-mail) et votre mot de passe.
3. À la toute première connexion, le site vous demande de choisir votre propre mot de passe. Choisissez une phrase d'au moins 10 caractères, facile à retenir pour vous, par exemple « Le convoi part de Goma à 6h ».

À savoir :

- Après 5 mots de passe erronés, la connexion est bloquée 15 minutes. Attendez, ou demandez au super administrateur.
- Sans activité pendant 30 minutes, vous êtes déconnecté. Un message vous prévient 2 minutes avant : cliquez sur « Rester connecté ».
- Mot de passe oublié : lien « Mot de passe oublié ? » sous le formulaire, ou demandez au super administrateur un mot de passe provisoire.
- Ne partagez jamais votre compte : chaque action est inscrite au journal à votre nom.

Le menu de gauche ne montre que les modules de votre rôle. Sur téléphone, il s'ouvre avec le bouton ☰ en haut à gauche.

---

## 1. Publier une actualité

1. Menu **Actualités**, puis **Ajouter une actualité**.
2. **Titre** en français. Le titre anglais est facultatif : s'il est vide, la version anglaise du site affiche le français.
3. L'**adresse** se remplit seule à partir du titre. Ne la changez plus une fois l'article publié et partagé.
4. Choisissez la **catégorie** et écrivez un **extrait** de deux phrases : c'est ce qui apparaît sur l'accueil et dans le partage WhatsApp.
5. Rédigez le **texte**. La barre au-dessus sert à mettre en gras (G), en italique (I), à créer un titre (T2), une liste (•), un lien ou une citation. Un texte collé depuis Word perd sa mise en forme : c'est voulu, pour garder un site propre.
6. **Image à la une** : choisissez une photo. Elle est recadrée au format paysage et allégée automatiquement avant l'envoi (une photo de 4 Mo devient environ 150 Ko). Remplissez la **description de l'image** : par exemple « Camion porte-conteneurs au poste de Bunagana ».
7. **Statut** :
   - **Brouillon** : invisible sur le site ;
   - **Publié** : visible tout de suite ;
   - **Programmé** : apparaît automatiquement à la date de publication choisie.
8. Cliquez **Créer**, puis **Voir sur le site** pour vérifier.

Pour insérer une photo au milieu du texte : envoyez-la d'abord dans **Médiathèque**, copiez son adresse (`/media/…`), puis bouton **Image** de l'éditeur.

## 2. Créer un événement

1. Menu **Événements**, puis **Ajouter un événement**.
2. Titre, description, **date et heure de début** (obligatoires), date de fin, lieu.
3. Facultatif : latitude et longitude pour afficher un lien vers la carte, lien d'inscription, image.
4. **Statut Publié** pour l'afficher. Cochez **Mettre en avant sur l'accueil** pour qu'il apparaisse dans la section Actualités et événements de l'accueil.
5. Sur le site, les visiteurs peuvent l'ajouter à leur agenda en un clic. Un événement passé passe tout seul dans « Événements passés ».

Si l'événement est annulé, choisissez le statut **Annulé** plutôt que de le supprimer : les personnes qui avaient le lien voient l'annonce de l'annulation.

## 3. Enregistrer une expédition et ajouter une étape

### Créer l'expédition

Deux façons :

- depuis une demande de proforma acceptée : bouton **Convertir en expédition** (les informations sont reprises automatiquement) ;
- directement : menu **Expéditions**, puis **Ajouter une expédition**.

Remplissez le client, le **téléphone** (indispensable pour prévenir le client par WhatsApp), l'origine, la destination, la marchandise et la date de livraison estimée. À l'enregistrement, le site attribue un **numéro de suivi** du type `GCT-2026-000123` et crée la première étape « Enregistrée ».

### Ajouter une étape

Sur la fiche de l'expédition, bloc **Suivi** :

1. Choisissez le **statut** (Collectée, En transit, À la frontière, En dédouanement, Livrée…).
2. Vérifiez la **date et l'heure** (l'heure actuelle est préremplie).
3. Indiquez le **lieu** (ex. Bunagana).
4. **Commentaire visible par le client** : une phrase simple, par exemple « Passage de la frontière en cours ».
5. **Note interne** : réservée à l'équipe, jamais montrée au client (nom du chauffeur, numéro de plaque…).
6. **Ajouter l'étape**. Le statut de l'expédition se met à jour tout seul.

Puis cliquez **Notifier le client par WhatsApp** : WhatsApp s'ouvre avec un message prêt, qui contient le statut et le lien de suivi. Il ne reste qu'à l'envoyer.

Une étape saisie par erreur se supprime avec la croix à droite. Les documents (connaissement, factures…) se déposent dans le bloc **Documents privés** : ils ne sont jamais visibles sur la page de suivi.

Une expédition apparaît **en retard** quand sa date de livraison estimée est dépassée sans être livrée, ou quand elle a une étape « Incident ». Le tableau de bord les compte, et le filtre « Retard » de la liste les affiche.

## 4. Traiter une demande de proforma

1. Le tableau de bord affiche le nombre de **nouvelles demandes**. Menu **Demandes de proforma**.
2. Ouvrez la demande (référence `DEV-2026-0001`). Vous voyez le client, le trajet, la marchandise, le poids taxable calculé, les services demandés et la pièce jointe éventuelle (bouton de téléchargement).
3. Regardez **Réponse souhaitée** : le client a choisi WhatsApp, appel ou e-mail. Répondez par ce moyen avec les boutons **Répondre par WhatsApp**, **Répondre par e-mail** ou **Appeler** : le message est déjà commencé.
4. Dans **Traitement**, changez le **statut** (En étude, puis Proforma envoyée…) et choisissez qui **suit** le dossier.
5. Ajoutez une **note interne** à chaque échange (« Rappelé le 3/12, attend le prix pour 2 camions »). Le client ne la voit jamais.
6. Si le client accepte : **Convertir en expédition**.
7. L'**historique** garde la trace de chaque changement, avec le nom de la personne.

Le bouton **Exporter en CSV** produit un fichier lisible dans Excel, avec les filtres en cours (par exemple toutes les demandes acceptées du mois).

---

## 5. Annuler une erreur ou récupérer un élément supprimé

Chaque fiche (actualité, page, service, événement, témoignage…) garde ses 30 dernières versions. En bas de la fiche, le bloc **Historique des modifications** liste les versions remplacées : cliquez sur **Revenir à cette version**. La version que vous remplacez reste elle aussi dans l'historique, donc un retour en arrière peut toujours être annulé.

Un élément supprimé, une demande de proforma ou un message compris, va dans la **Corbeille** (menu Administration) pendant 6 mois. **Récupérer** le remet exactement comme avant. Les pièces jointes d'une demande supprimée ne reviennent pas.

Pour une erreur plus grave (beaucoup de données touchées), Cloudflare garde aussi l'état complet de la base des derniers jours : Storage & Databases > D1 > gct-db > Time Travel. Demandez de l'aide avant de l'utiliser, car tout revient à l'heure choisie.

## Les autres modules en bref

| Module | À quoi il sert |
|---|---|
| Messages | Messages du formulaire de contact. Ouvrir un message le marque comme lu. |
| Départs programmés | Convois, traversées et groupages affichés sur le site. **Dupliquer** crée le départ suivant d'un départ récurrent (non publié tant que vous ne l'avez pas vérifié). |
| Corridors | Axes affichés sur la carte, délais, postes frontaliers, points du tracé. |
| Grille tarifaire | Tarifs indicatifs. L'estimation n'apparaît dans le formulaire de proforma que si vous l'activez dans **Réglages de l'estimation**. |
| Bandeau d'alerte | Message en haut de toutes les pages (fermeture de frontière, nouveau départ), avec dates de début et de fin. |
| Services | Textes des services. **Désactivez** un service plutôt que de le supprimer. |
| Pages et contenus | À propos, mot du gérant, chiffres clés, flotte, équipe, secteurs, FAQ, glossaire, textes juridiques. |
| Médiathèque | Photos (avec texte alternatif obligatoire), documents PDF pour la page Outils, vidéos YouTube, albums de la galerie. |
| Carrières | Offres d'emploi (masquées après la date limite) et candidatures avec téléchargement du CV. |
| Témoignages | Publiés seulement s'ils sont validés **et** que la personne a donné son accord. |
| Partenaires | Logos publiés seulement avec l'autorisation écrite de l'organisation. |
| Lettre d'information | Liste des inscrits et export CSV pour votre outil d'envoi. |
| Paramètres | Coordonnées, horaires, logo, réseaux sociaux, comptes bancaires, mode maintenance. |
| Utilisateurs | Création des comptes. Un mot de passe provisoire s'affiche **une seule fois** : notez-le et transmettez-le de vive voix. |
| Journal d'activité | Qui a fait quoi, quand, depuis quelle adresse. |
| Sauvegarde | Export complet de la base. À faire chaque semaine et à ranger en lieu sûr (jamais par e-mail ou WhatsApp). |

## Les marques « Démo »

Une étiquette orange **Démo** signale une valeur de démonstration encore affichée sur le site : chiffres clés, délais, tarifs, corridors. Remplacez-les par les vraies valeurs, puis cochez « confirmé ». Le tableau de bord liste ce qui reste à confirmer.
