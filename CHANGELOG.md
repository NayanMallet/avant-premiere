# Journal des modifications

Toutes les évolutions notables d'Avant-première, générées depuis l'historique Git.

## Non publié

### Fonctionnalités

- **contrat** : Poser les composants communs et le catalogue des erreurs
- **contrat** : Décrire les comptes, les invités et les artistes
- **contrat** : Décrire les sons, les versions et les projets
- **contrat** : Décrire les partages, les écoutes, les commentaires et les sondages
- **contrat** : Décrire les statistiques, la supervision et la V2
- **contrat** : Assembler le contrat OpenAPI 3.1 avec Redocly
- **contrat** : Linter le contrat avec Spectral, OWASP et des règles maison
- **contrat** : Générer les types TypeScript et la documentation HTML
- **core** : Poser le cœur métier, ses erreurs et ses objets valeur
- **comptes** : Modéliser le compte, la session et le lien de connexion (R18)
- **invites** : Modéliser l'invité et l'accès à un partage (R10)
- **core** : Décrire les ports et l'identité de la requête
- **comptes** : S'inscrire, se connecter et devenir invité
- **infra** : Décrire le schéma PostgreSQL et sa première migration
- **infra** : Implémenter les dépôts Drizzle et l'unité de travail
- **infra** : Hacher en argon2id, tirer jetons et TypeID, envoyer les e-mails
- **core** : Signaler la prolongation d'une session
- **api** : Tirer la validation et la sérialisation du contrat
- **api** : Traduire chaque erreur en problem details (RFC 9457)
- **api** : Servir les comptes, les sessions, les liens et les invités
- **api** : Configurer, composer et démarrer l'API
- **web** : Poser l'application Vue 3, Tailwind v4 et les jetons de la maquette
- **web** : Poser les composants de base et le thème
- **web** : Appeler l'API par un client typé par le contrat
- **comptes** : Ouvrir les écrans de connexion et d'inscription (15, 15 bis)
- **deploy** : Construire l'image de l'API
- **deploy** : Servir le front par nginx, qui relaie /v1 vers l'API
- **deploy** : Lancer migrations, API et web dans le compose (profil app)
- **tooling** : Lancer l'API et le web d'une commande (pnpm dev, pnpm migrer)
- **sons** : Modéliser le son, ses versions et leurs règles (R5, R7)
- **core** : Reconnaître l'audio et les images par leur signature binaire
- **core** : Calculer la forme d'onde au format audiowaveform
- **sons** : Importer un son, ses versions et leur audio en flux
- **infra** : Ranger les profils d'artistes, les sons et les versions en base
- **infra** : Recevoir les fichiers en flux sur le disque
- **infra** : Lire la durée et convertir l'audio avec ffprobe et ffmpeg
- **infra** : Ranger les fichiers dans un stockage S3 privé, lus par URL signée
- **infra** : Confier la conversion et la forme d'onde à une file pg-boss
- **api** : Valider les paramètres de requête d'après le contrat
- **sons** : Servir les sons, les versions et l'import audio en flux
- **worker** : Consommer la file pg-boss pour convertir l'audio et calculer la forme d'onde
- **deploy** : Lancer le worker dans le compose et ouvrir le bucket au front
- **sons** : Appeler l'API des sons, des versions et des fichiers depuis le front
- **sons** : Lister, importer et compléter les sons (écrans 6, 7 et 8)
- **versions** : Modifier un son et gérer ses versions (écran 9)
- **web** : Ouvrir les écrans des sons dans un cadre de studio commun
- **core** : Ajouter les erreurs et l'identifiant du jalon M3
- **partages** : Créer, lister, ouvrir et révoquer un lien de partage
- **ecoutes** : Ouvrir une écoute, changer de version et envoyer les segments
- **infra** : Chiffrer les jetons de partage en AES-256-GCM
- **infra** : Migrer les tables des partages, demandes, écoutes et segments
- **infra** : Dépôts des partages, des demandes, des écoutes et des segments
- **api** : Lire la clé de chiffrement des jetons de partage
- **api** : Routes des partages et des écoutes
- **deploy** : Transmettre la clé de chiffrement des jetons à l'API
- **partages** : Onglet Partages de l'écran 4 dans la fiche d'un son
- **ecoutes** : Lecteur d'un lien partagé et écran 13
- **core** : Domaine des commentaires et des sondages, accès d'un proche
- **commentaires** : Commenter un instant, lister et retirer
- **sondages** : Créer, voter, changer son vote, résultats et clôture
- **infra** : Migrer les tables des commentaires, sondages, options et votes
- **infra** : Dépôts des commentaires, des sondages et des votes
- **sondages** : Donner le statut et la visibilité des résultats aux routes
- **api** : Routes des commentaires et des sondages
- **web** : Ouvrir sous le lecteur une place pour les avis
- **web** : Ton avis, commentaires horodatés et sondage sur l'écran 1
- **web** : Écran 14, les sondages de l'artiste
- **partages** : Joindre un sondage ouvert à un lien
- **web** : Rapprocher le lecteur de l'écran 1 de la maquette
- **web** : Ajouter le chevron du menu des versions
- **web** : Icônes, pochette et interrupteur de la maquette
- **web** : Navigation du studio au plus près de la maquette
- **sons** : Cartes de l'écran 6 avec pochette et pastilles
- **sons** : En-tête, onglets et infos de l'écran 9 comme la maquette
- **partages** : Écran 4 en carte avec pastilles, compteur et interrupteurs
- **projets** : Modéliser le projet, sa tracklist et son verrou (R8)
- **statistiques** : Calculer écoute complète, réécoutes, rétention et pic (R21)
- **projets** : Cas d'usage des projets, de la tracklist et des statistiques
- **infra** : Tables des projets et de leurs sons (migration 0004)
- **infra** : Dépôts Drizzle des projets et des statistiques
- **projets** : Rendre la décision du son dans chacun de ses projets
- **api** : Découper les paramètres de requête en liste « a,b »
- **api** : Routes des projets, de la tracklist et des statistiques
- **statistiques** : Écran 3, statistiques d'un son et comparaison des versions
- **projets** : Écrans 10 et 2, créer un projet et piloter sa tracklist
- **projets** : Supprimer un projet depuis son écran de modification
- **partages** : Partager un projet entier à ses proches
- **infra** : Rattacher un partage à son projet (migration 0005)
- **api** : Présenter un projet partagé à l'ouverture du lien
- **partages** : Partager un projet depuis son tableau de bord
- **ecoutes** : Écran 5, écouter un projet partagé dans l'ordre
- **versions** : Ouvrir aux proches la forme d'onde d'une version prête
- **ecoutes** : La frise du lecteur suit la vraie forme d'onde
- **comptes** : Préférences de l'artiste, valeurs par défaut des sons et des liens
- **infra** : Table des préférences et son dépôt
- **api** : Routes des préférences et des préférences de notification
- **web** : Écran 12, réglages des nouveaux sons, des liens et des notifications
- **comptes** : Changer de mot de passe et d'adresse e-mail
- **infra** : Confirmations d'adresse, fermeture des autres sessions, e-mail de confirmation
- **api** : Routes du mot de passe, du changement d'adresse et de sa confirmation
- **web** : Compte dans les réglages, confirmation de la nouvelle adresse
- **comptes** : Jauge de stockage mesurée dans le stockage objet
- **infra** : Mesure d'un dossier S3, identifiants des sons et projets d'un artiste
- **api** : Route de la jauge de stockage
- **web** : Jauge de stockage dans les réglages
- **ecoutes** : Bibliothèque de l'auditeur, un son par ligne avec sa reprise
- **infra** : Requête de la bibliothèque (DISTINCT ON par son)
- **api** : Route de la bibliothèque
- **comptes** : Suppression du compte à J+30, annulable (R17)
- **infra** : Comptes échus, coupure et réouverture des liens, planification nocturne
- **worker** : Tâche planifiée d'effacement des comptes échus
- **api** : Demander et annuler la suppression du compte
- **comptes** : Exporter mes données dans une archive préparée par le worker
- **infra** : Table des exports, archive ZIP et file de préparation
- **worker** : Préparer les exports et effacer les archives expirées
- **api** : Demander et suivre l'export de mes données
- **web** : Exporter mes données et supprimer mon compte (écran 12)
- **contrat** : Le compte donne l'adresse de la page de l'artiste
- **artistes** : Page publique de l'artiste et modification du profil
- **infra** : Profil d'artiste complet, sons et projets publics
- **api** : Page publique de l'artiste, profil, photo et bannière
- **web** : Page d'artiste publique et mon profil (écran 11)

### Corrections

- **ci** : Versionner le dossier apps pour dependency-cruiser
- **tooling** : Laisser les tests du cœur importer ses doublures
- **versions** : Garder le texte visible dans le nom du bouton « Définir comme principale »
- **core** : Accepte les WAV à en-tête RF64 et BW64
- **infra** : Distingue un ffprobe absent d'un fichier illisible
- **api** : Refuse de démarrer sans ffprobe
- **worker** : Refuse de démarrer sans ffmpeg ni ffprobe
- **api** : Convertir les paramètres de chemin numériques
- **web** : Ne pas signaler une lecture interrompue par un changement de version
- **web** : Corriger les écarts d'accessibilité relevés par axe sur les avis
- **web** : Relire votes et commentaires à chaque ouverture
- **web** : La navigation du studio occupe toute la hauteur de l'écran
- **contrat** : Accepter l'identifiant d'un projet comme cible de partage
- **comptes** : Suivre un export sans session répond 404

### Remaniements

- **api** : Sortir le contexte des routes pour casser un cycle de types
- Retirer les exports et la dépendance que knip signale inutilisés
- **web** : Partager le format des positions entre fonctionnalités
- **core** : Garder interne la recherche des partages d'un proche
- **web** : Garder les tracés d'icônes privés au composant
- **web** : Partager les libellés de visibilité et de genre

### Documentation

- **contrat** : Versionner la table du contrat v1.1 en CSV
- **adr** : Décider un monorepo pnpm et Turborepo (0001)
- **adr** : Décider une architecture hexagonale vérifiée en CI (0002)
- **adr** : Décider le contrat d'abord (0003)
- **adr** : Décider le métier en français, la technique en anglais (0004)
- **adr** : Décider les versions de l'outillage (0005)
- Décrire le contexte et les conteneurs de l'architecture (C4)
- Consigner le plan des jalons et les écarts du contrat v1.1
- Écrire le guide de contribution et le modèle de PR
- Présenter le projet et son démarrage dans le README
- Générer le CHANGELOG depuis l'historique
- **adr** : Décider des sessions en base plutôt que des JWT (0006)
- **adr** : Décider de reconnaître les invités par un jeton d'appareil (0007)
- **adr** : Décider de toutes les erreurs en problem details (0008)
- **adr** : Décider de tirer routes, validation et sérialisation du contrat (0009)
- **adr** : Décider des formulaires validés par zod, sans vee-validate (0010)
- Consigner les choix de M1 face à la maquette et au contrat
- Expliquer le démarrage de l'API et du web
- Mettre à jour le journal des modifications pour M1
- **adr** : Choisir pg-boss plutôt que Redis pour les tâches
- **adr** : Ranger les fichiers dans un S3 privé lu par URL signées
- **adr** : Décrire la chaîne audio et la forme d'onde calculée en Node
- Présenter le jalon M2 et consigner ses choix face à la maquette
- Mettre à jour le journal des modifications pour M2
- Ouvrir le cahier de recettes des comptes et des sons
- Décrire le traitement des anomalies et consigner les deux premières
- Relier les compétences RNCP39583 aux preuves du dépôt
- Consigner l'anomalie A-003 (WAV refusés en 415)
- **adr** : Jetons de partage chiffrés, écoutes et segments idempotents
- Écarts tranchés et scénarios de recette du jalon M3
- Fiche d'anomalie A-004 et confirmation de A-003
- Matrice des compétences et README à jour pour M3
- Mettre à jour le journal des modifications pour M3
- **adr** : Accès d'un proche aux avis et votes uniques (0016, 0017)
- Écarts M4, question Q10 et recette des avis
- Matrice des compétences et fiches d'anomalie à la fin de M4
- État du dépôt au jalon M4
- Journal des versions du jalon M4
- **adr** : 0018 statistiques et 0019 projets et verrou de tracklist
- Écarts M5a à M5h et recette des projets et statistiques
- Matrice des compétences à la fin de M5
- Journal des versions du jalon M5
- **adr** : 0020 ce qu'ouvre un lien de projet
- Écarts M5i à M5k, recette du projet partagé et matrice
- Journal des versions, partage de projet
- Écart M5k résolu et recette de la forme d'onde
- Journal des versions, forme d'onde des proches
- **adr** : Jauge de stockage, suppression différée, export ZIP (0021-0023)
- Écarts M6a à M6l et question Q11 (bibliothèque)
- Recette RC-01 à RC-13 (M6)
- Matrice des compétences à la fin de M6

### Tests

- **contrat** : Vérifier la conformité du contrat à la table v1.1
- **web** : Parcourir la connexion, l'inscription et le lien de connexion
- **web** : Parcourir le compte et les sons dans Chromium avec une passe axe
- **ecoutes** : Parcours e2e du partage par lien, avec axe
- **sondages** : Parcours e2e des commentaires et des sondages, avec axe
- **infra** : Couvrir la portée publique des commentaires et les votes d'un compte
- **projets** : Parcours e2e projet, tracklist et statistiques avec axe
- **statistiques** : Écran 3, chiffres, filtre par version et R21
- **projets** : Un proche écoute le projet partagé, avec axe
- **partages** : La forme d'onde arrive au proche par son URL signée
- **comptes** : Parcours des réglages avec vérification axe
- **comptes** : Changement d'adresse par Mailpit, puis de mot de passe
- **comptes** : Export par l'e-mail reçu, suppression puis annulation
- **artistes** : L'artiste complète sa page, un visiteur la voit

### Intégration continue

- Lancer pnpm verify sur chaque PR et sur main
- Publier la documentation du contrat sur GitHub Pages
- Lancer les tests d'intégration et construire les images
- Tester la chaîne audio avec ffmpeg et construire l'image du worker
- Lancer les parcours Playwright et la passe d'accessibilité

### Maintenance

- Initialiser le dépôt
- Poser la racine du monorepo pnpm et Turborepo
- **tooling** : Partager les presets TypeScript, ESLint, Prettier et Vitest
- Brancher husky, lint-staged et commitlint
- Ajouter knip, dependency-cruiser, Renovate et git-cliff
- Réunir les vérifications dans pnpm verify
- **deploy** : Poser le docker compose de développement
- **deploy** : SMTP et adresse web pour le worker

