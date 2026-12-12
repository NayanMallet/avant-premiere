# Anomalies : collecte, consignation et correction

## Processus

1. **Détection.** Sources, de la plus précoce à la plus tardive :
   - un test qui échoue en local ou en CI (unitaires, intégration, parcours e2e, axe) ;
   - une recette manuelle ([cahier de recettes](../recette/cahier-de-recettes.md)) ;
   - les journaux structurés (pino, niveau `error`) et les sondes `/v1/sante/pret` ;
   - le retour d'un utilisateur.
2. **Consignation.** Une fiche par anomalie, dans ce fichier jusqu'à la mise en
   production, puis en issue GitHub (étiquette `anomalie`) : elle doit permettre
   de reproduire le défaut sans son auteur.
3. **Qualification.** Gravité et priorité :

   | Gravité    | Définition                                                          | Délai de correction visé   |
   | ---------- | ------------------------------------------------------------------- | -------------------------- |
   | Bloquante  | Perte ou fuite de données, faille de sécurité, service indisponible | Immédiat (correctif isolé) |
   | Majeure    | Une fonctionnalité du contrat ne marche pas, sans contournement     | Avant la fin du jalon      |
   | Mineure    | Défaut gênant avec contournement, écart d'accessibilité             | Jalon suivant au plus tard |
   | Cosmétique | Texte, alignement                                                   | Lot de finitions           |

4. **Correction.** Toujours dans le circuit d'intégration continue :
   - d'abord un test qui reproduit le défaut et échoue ;
   - puis le correctif, dans un commit `fix(<portée>): …` à part, qui cite la fiche ;
   - la PR ne fusionne que si toute la CI est verte (lint, typage, tests, e2e, axe).
5. **Clôture.** La fiche reçoit le commit, le test de non-régression et la
   version ; le correctif apparaît dans la section « Corrections » du
   [journal des modifications](../../CHANGELOG.md).

## Modèle de fiche

```
### A-<numéro> : <titre court>
- Détectée le / par / où :
- Gravité :
- Environnement : (version, navigateur, système)
- Étapes pour reproduire :
- Résultat attendu / obtenu :
- Analyse (cause) :
- Correctif : (commit, fichier)
- Test de non-régression :
- Statut :
```

## Fiches

### A-001 : nom accessible du bouton « Définir comme principale »

- **Détectée** le 10 décembre 2026 par la passe axe des parcours e2e
  (`tests/e2e/specs/sons.spec.ts`), pendant le jalon M2, avant fusion.
- **Gravité** : mineure (accessibilité, WCAG 2.5.3 « Étiquette dans le nom »).
- **Environnement** : Chromium 1243, écran 9 « Modifier un son », onglet Versions.
- **Étapes** : importer un son ; ajouter une seconde version ; ouvrir l'onglet
  Versions ; lancer axe.
- **Attendu** : 0 violation. **Obtenu** : `label-content-name-mismatch` (grave)
  sur le bouton dont le texte visible est « Définir comme principale ».
- **Analyse** : pour distinguer les boutons de chaque version, le nom accessible
  était « Définir « Mix 2 » comme principale ». Le texte visible n'y figure pas
  d'un seul tenant : une personne qui pilote à la voix en disant « Définir comme
  principale » ne retrouve pas le bouton.
- **Correctif** : le nom accessible commence par le texte visible, suivi du nom
  de la version : « Définir comme principale « Mix 2 » » (commit `158293f`,
  `apps/web/src/features/sons/components/GestionVersions.vue`).
- **Non-régression** : la passe axe du parcours `sons.spec.ts` (job CI `e2e`) et
  le test « définit une autre version comme principale » (`apps/web/test/sons.test.ts`).
- **Statut** : corrigée.

### A-002 : une version pouvait être convertie deux fois en parallèle

- **Détectée** le 10 décembre 2026 par le test d'intégration de la file
  (`packages/infra/test/integration/file.test.ts`), pendant le jalon M2, avant fusion.
- **Gravité** : majeure (travail en double, écritures concurrentes de la même
  copie d'écoute dans le stockage).
- **Environnement** : pg-boss 12.41, PostgreSQL 18 (Testcontainers).
- **Étapes** : publier deux fois la tâche `traiter-audio` pour la même version,
  par exemple quand l'artiste remplace le fichier avant la fin de la conversion.
- **Attendu** : une seule tâche en attente. **Obtenu** : deux tâches.
- **Analyse** : la clé `singletonKey` (identifiant de la version) n'empêche les
  doublons que si la file applique une politique d'unicité ; les files étaient
  créées avec la politique par défaut.
- **Correctif** : files créées avec la politique `stately` (une tâche par clé en
  attente et une en cours), réglage commun `REGLAGES_FILES`
  (`packages/infra/src/services/file-pg-boss.ts`, ADR 0011).
- **Non-régression** : « crée ses files, publie une tâche et n'en garde qu'une
  par version en attente » (`file.test.ts`, job CI `integration`).
- **Statut** : corrigée.

### A-003 : l'import de vrais fichiers WAV renvoie 415

- **Détectée** le 10 décembre 2026 par un utilisateur (retour de recette sur
  poste de développement), après fusion du jalon M2.
- **Gravité** : majeure (l'import, première étape du parcours artiste, échoue
  sans contournement ; le message accuse le fichier à tort).
- **Environnement** : macOS, navigateur Chromium, API lancée par `pnpm dev`.
- **Étapes** : écran 6 « Importer » ; déposer deux WAV de mixage
  (31,9 Mo et 49,0 Mo).
- **Attendu** : 201, son en « traitement ». **Obtenu** : 415 et « Refusé : Envoie
  un fichier WAV, MP3, FLAC ou AIFF. »
- **Analyse** : deux causes possibles, toutes deux corrigées.
  1. `AnalyseurFfprobe` transformait toute erreur de ffprobe en
     `FormatAudioNonSupporte` (415), y compris l'outil absent du PATH (ENOENT) :
     sur un poste sans ffmpeg, chaque fichier était refusé. C'est la cause la plus
     probable : les tests et la CI installent ffmpeg, le poste de l'utilisateur non.
  2. La signature n'acceptait que l'en-tête `RIFF` ; les WAV `RF64` et `BW64`
     écrits par certains logiciels audio étaient refusés.
- **Correctif** : outil introuvable → `OutilAudioIntrouvable` (500, journalisé) ;
  l'API et le worker refusent de démarrer sans ffprobe/ffmpeg, avec la commande
  d'installation dans le message ; signatures RF64 et BW64 acceptées (commits
  `ae4a999`, `5a47137`, `51ef529`, `f505a98`).
- **Non-régression** : « signale ffprobe introuvable au lieu d'accuser le
  fichier » et « refuse le démarrage quand un outil manque »
  (`packages/infra/test/integration/audio.test.ts`) ; cas RF64 et BW64 dans
  `packages/core/src/domain/fichiers/signatures.test.ts`.
- **Leçon** : une erreur d'environnement ne doit jamais se déguiser en erreur
  client ; les prérequis système sont vérifiés au démarrage.
- **Statut** : corrigée et confirmée par l'utilisateur sur son poste (10 décembre).

### A-004 : un paramètre de chemin numérique est refusé par la validation

- **Détectée** le 10 décembre 2026 en développement (jalon M3), par le test
  d'API du parcours d'écoute, avant toute fusion.
- **Gravité** : majeure (aucun segment d'écoute ne pouvait être enregistré :
  les statistiques du jalon M5 auraient été vides).
- **Étapes** : `PUT /v1/ecoutes/{id}/segments/1` avec un corps valide.
- **Attendu** : 201. **Obtenu** : 404, le numéro `"1"` (texte) n'étant pas un
  entier pour le schéma du contrat.
- **Analyse** : le validateur tiré du contrat (ADR 0009) convertissait les
  paramètres de requête (`?page=2`) mais pas ceux du chemin. Aucune route
  avant M3 n'avait de paramètre de chemin numérique : le défaut était latent.
- **Correctif** : coercition appliquée aussi aux paramètres de chemin
  (commit `23638b1`, `apps/api/src/contrat/validateur.ts`).
- **Non-régression** : « ouvre une écoute en invité, la relit, change de
  version et envoie un segment » (`apps/api/test/partages.test.ts`).
- **Leçon** : une règle générique (validation) se teste sur chaque forme
  d'entrée qu'elle couvre, pas seulement sur celles déjà utilisées.
- **Statut** : corrigée.

### A-005 : « La lecture n'a pas pu démarrer » après un changement de version rapide

- **Détectée** le 10 décembre 2026 en développement (jalon M4), par le
  parcours e2e `partage.spec.ts` une fois le choix de version passé en menu.
- **Gravité** : mineure (la nouvelle version joue bien, mais un message
  d'erreur faux s'affiche et inquiète le proche).
- **Étapes** : sur l'écran 1, « Écouter » puis, aussitôt, choisir une autre
  version dans le menu.
- **Attendu** : la lecture continue sur la nouvelle version, sans message.
  **Obtenu** : alerte « La lecture n'a pas pu démarrer. Réessaie. ».
- **Analyse** : le premier `play()` attend encore les données quand le
  changement de version recharge la source ; le navigateur rejette alors la
  promesse en `AbortError`, que le lecteur traitait comme une panne. Avec
  les anciens boutons radio, le clic était assez lent pour que le défaut ne
  se montre pas.
- **Correctif** : un `AbortError` n'est plus signalé (commit `ef231d6`,
  `apps/web/src/features/ecoute/lecteur.ts`).
- **Non-régression** : « ne signale pas une lecture interrompue par un
  changement de source » (`apps/web/test/ecoute.test.ts`) et le parcours e2e.
- **Leçon** : une promesse du navigateur peut échouer pour une raison
  normale ; distinguer l'interruption voulue de la vraie panne.
- **Statut** : corrigée.

### A-006 : bouton d'un commentaire dont le nom ne contient pas le texte visible

- **Détectée** le 10 décembre 2026 (jalon M4) par la passe axe du parcours
  `avis.spec.ts`, règle `label-content-name-mismatch` (WCAG 2.5.3).
- **Gravité** : majeure pour l'accessibilité (un utilisateur de commande
  vocale dit « 1:12 » et le bouton ne répond pas : il s'appelait « Écouter à
  1 min 12 s »).
- **Correctif** : le nom reprend l'heure affichée, « Écouter à 1:12 » (commit
  `0c6a2fc`).
- **Non-régression** : le parcours e2e (axe bloquant) et `apps/web/test/avis.test.ts`.
- **Statut** : corrigée.

### A-007 : connexion au repos coupée par PostgreSQL, erreur non gérée

- **Détectée** le 10 décembre 2026 (jalon M6) par la CI : le job d'intégration
  passe ses 94 tests mais échoue sur une erreur non gérée `57P01`
  (« terminating connection due to administrator command ») à l'arrêt du
  conteneur de `partages.test.ts`.
- **Cause** : le pool `pg` émet `error` quand le serveur coupe une connexion
  au repos ; aucun écouteur n'était posé, donc Node lève une exception non
  gérée. En production, un redémarrage de PostgreSQL aurait arrêté l'API et le
  worker.
- **Gravité** : majeure (arrêt du service sur un incident de base pourtant
  récupérable).
- **Correctif** : le pool écoute `error` ; `pg` écarte la connexion et en
  ouvre une neuve à la requête suivante (commit `a2c597d`).
- **Non-régression** : `packages/infra/test/integration/connexion.test.ts`
  arrête le serveur sous des connexions au repos ; reproduit l'erreur avant le
  correctif, vert après.
- **Statut** : corrigée.

### A-008 : QUERY sans Content-Type répond 500

- **Détectée** le 11 décembre 2026 (jalon M7) par le fuzzing du contrat
  (Schemathesis, contrôle `unsupported_method`).
- **Reproduire** : `curl -X QUERY http://localhost:3000/v1/sante`.
- **Attendu / obtenu** : 405 avec `Allow` ; obtenu 500.
- **Cause** : Fastify exige un Content-Type pour une méthode qui porte un
  corps et lève `FST_ERR_ROUTE_MISSING_CONTENT_TYPE` avant le routage ; le
  gestionnaire d'erreurs n'en faisait rien de particulier.
- **Gravité** : mineure (aucune donnée exposée, mais un 500 hors contrat).
- **Correctif** : cette erreur suit le même chemin qu'une route absente, 405
  ou 404 (commit `1d0c856`).
- **Non-régression** : `apps/api/test/http.test.ts`, campagne de fuzzing.
- **Statut** : corrigée.

### A-009 : caractères de contrôle recopiés dans une erreur 422

- **Détectée** le 11 décembre 2026 (M7) par le fuzzing (`response_schema_conformance`).
- **Reproduire** : `POST /v1/comptes` avec un champ nommé `"a\u0001/b"`, ou
  `GET /v1/artistes/x?%01x=1`.
- **Attendu / obtenu** : un pointeur et un détail conformes au contrat ;
  obtenus le caractère `U+0001` tel quel, et un détail sans limite de longueur.
- **Cause** : le nom du champ envoyé par le client était recopié brut.
- **Gravité** : mineure (risque d'injection dans un journal ou un affichage).
- **Correctif** : pointeur en fragment d'URI (RFC 6901, § 6) coupé à 200
  caractères ; au plus 5 noms cités, 40 caractères chacun (commit `dfe918f`).
- **Non-régression** : `apps/api/test/comptes.test.ts`, `artistes.test.ts`.
- **Statut** : corrigée.

### A-010 : un paramètre de chemin démesuré répond 414

- **Détectée** le 11 décembre 2026 (M7) par le fuzzing (`status_code_conformance`).
- **Reproduire** : `GET /v1/sons/` suivi de 200 caractères.
- **Attendu / obtenu** : 404 (identifiant inconnu) ; obtenu 414, absent du contrat.
- **Cause** : `maxParamLength` de Fastify vaut 100 par défaut.
- **Gravité** : cosmétique.
- **Correctif** : `maxParamLength: 2048`, la validation du contrat juge le
  paramètre comme les autres (commit `5a96261`).
- **Non-régression** : `apps/api/test/http.test.ts`.
- **Statut** : corrigée.

### A-011 : statistiques d'un son sans session : 401 hors contrat

- **Détectée** le 11 décembre 2026 (M7) par le fuzzing (`status_code_conformance`).
- **Reproduire** : `GET /v1/sons/{id}/statistiques` et `/comparaison` sans cookie.
- **Attendu / obtenu** : 404 (lignes 75 et 76 sans 401, règle « 404 jamais
  403 ») ; obtenu 401, qui confirme en plus l'existence de la route privée.
- **Cause** : `exigerArtiste` passait avant la recherche du son.
- **Gravité** : mineure.
- **Correctif** : sans compte, la ressource est introuvable ; la comparaison
  ne vérifie plus que la propriété du son (commit `acdfb17`).
- **Non-régression** : `packages/core/src/application/statistiques/statistiques.test.ts`.
- **Statut** : corrigée.

### A-012 : plus de 50 erreurs de champ dans un 422

- **Détectée** le 11 décembre 2026 (M7) par le fuzzing (`response_schema_conformance`).
- **Reproduire** : `POST /v1/comptes` avec 80 champs inconnus.
- **Attendu / obtenu** : `errors` limité à 50 (`maxItems` du contrat) ; obtenu 80.
- **Gravité** : cosmétique (réponse hors schéma, gonflée par le client).
- **Correctif** : les 50 premières erreurs (commit `40fc5dc`).
- **Non-régression** : `apps/api/test/comptes.test.ts`.
- **Statut** : corrigée.

### A-013 : un texte avec le caractère nul répond 500

- **Détectée** le 11 décembre 2026 (M7) par le fuzzing (`not_a_server_error`).
- **Reproduire** : `POST /v1/sons` avec `"tags": ["a\u0000b"]`.
- **Attendu / obtenu** : 422 sur le champ ; obtenu 500 (`invalid byte
sequence for encoding "UTF8": 0x00`).
- **Cause** : PostgreSQL refuse U+0000 dans un `text`, que JSON et le
  contrat autorisent.
- **Gravité** : majeure (un client peut provoquer des erreurs serveur en
  série sur toutes les écritures de texte).
- **Correctif** : le validateur du contrat refuse U+0000 dans tout corps,
  paramètre ou requête, avec une erreur sur le champ (commit `ce0cc5e`).
- **Non-régression** : `apps/api/test/comptes.test.ts`, campagne de fuzzing.
- **Statut** : corrigée.

### A-014 : l'image web bloque l'audio, les pochettes et les formes d'onde

- **Détectée** le 11 décembre 2026 (M8) à la revue OWASP API8, en relisant la
  CSP de `apps/web/nginx.conf`.
- **Reproduire** : `docker compose --profile app up`, ouvrir un son dans le
  studio : pochette absente, lecture impossible ; la console signale des
  violations de `Content-Security-Policy`.
- **Cause** : `default-src 'self'` et `img-src 'self' data:` ; or pochettes,
  fichiers audio et formes d'onde viennent du stockage, une autre origine,
  par URL signée. Le serveur de développement (Vite) ne pose pas de CSP : les
  parcours e2e ne pouvaient pas le voir.
- **Gravité** : majeure (le profil `app`, base du déploiement, ne lit aucun son).
- **Correctif** : `nginx.conf.template` ; l'image remplace `${S3_URL_PUBLIQUE}`
  au démarrage et l'ajoute à `img-src`, `media-src` et `connect-src`, et à rien
  d'autre (commit `8264681`).
- **Non-régression** : à ajouter au parcours de recette sur le profil `app`
  (M10, déploiement) ; en attendant, revue du modèle à chaque PR.
- **Statut** : corrigée.

### A-015 : un en-tête If-None-Match hors contrat est accepté

- **Détectée** le 12 décembre 2026 (M9) par le job CI `fuzzing` de la PR 24
  (`ST201 Schema-violating request accepted`).
- **Reproduire** : `GET /v1/projets/{id}/classement?critere=global` avec
  `If-None-Match: "a<tabulation>b"` (ou plus de 100 caractères).
- **Attendu / obtenu** : 422 `filtre-invalide` ; obtenu 200.
- **Cause** : l'API validait les paramètres de chemin et de requête tirés
  du contrat, pas ses en-têtes ; `If-None-Match` est le premier en-tête
  décrit (écart M9a).
- **Gravité** : mineure (aucune donnée exposée ; écart au contrat).
- **Correctif** : les en-têtes du contrat sont validés comme les autres
  paramètres, et refusés en 422 `filtre-invalide` (`apps/api/src/contrat/contrat.ts`,
  `apps/api/src/http/problemes.ts`).
- **Non-régression** : `apps/api/test/projets.test.ts`, campagne de fuzzing.
- **Statut** : corrigée.
