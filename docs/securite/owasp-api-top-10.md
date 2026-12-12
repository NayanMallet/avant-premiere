# Sécurité : OWASP API Security Top 10 (2023)

Revue du jalon M8 (11 décembre 2026). Pour chaque risque : ce qui pourrait
mal tourner dans Avant-première, la mesure prise, et le test automatisé qui la
prouve. Un test cité tourne à chaque PR ; s'il casse, la PR ne fusionne pas.

Les chemins de test sont relatifs au dépôt : `core/…` pour
`packages/core/src/application/…`, `api/…` pour `apps/api/test/…`,
`infra/…` pour `packages/infra/test/integration/…`, `e2e/…` pour `tests/e2e/…`.

## Synthèse

| Risque                                     | Exposition dans le produit                            | État                      |
| ------------------------------------------ | ----------------------------------------------------- | ------------------------- |
| API1 Autorisation au niveau de l'objet     | Sons, versions, liens, projets, avis d'un autre       | Maîtrisé                  |
| API2 Authentification                      | Mots de passe, sessions, liens de connexion, jetons   | Maîtrisé                  |
| API3 Autorisation au niveau des propriétés | Affectation de masse, champs privés dans une réponse  | Maîtrisé                  |
| API4 Consommation de ressources            | Fichiers audio de 200 Mo, listes, exports             | Maîtrisé                  |
| API5 Autorisation au niveau des fonctions  | Auditeur qui importe, proche qui lit les statistiques | Maîtrisé                  |
| API6 Flux métier sensibles                 | Bourrage de votes et d'écoutes                        | Risque résiduel documenté |
| API7 SSRF                                  | Aucune URL fournie n'est appelée                      | Sans objet                |
| API8 Mauvaise configuration                | En-têtes, CORS, erreurs, images Docker                | Maîtrisé (A-014 corrigée) |
| API9 Inventaire                            | V2 documentée, non exposée                            | Maîtrisé                  |
| API10 Consommation non sûre d'API          | ffprobe, stockage S3                                  | Maîtrisé                  |

## API1:2023 Broken Object Level Authorization

| Mesure                                                                                                                                                                                     | Test qui la prouve                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chaque cas d'usage relit la ressource et vérifie qu'elle appartient au demandeur ; les requêtes des dépôts sont bornées au propriétaire (`artiste_id`).                                    | `core/sons/sons.test.ts` « R11 — 404 pour le son d'un autre artiste, jamais 403 » ; `core/projets/projets.test.ts` « le projet d'un autre est introuvable » ; `core/exports/exports.test.ts`       |
| Une ressource d'un autre répond **404, jamais 403** : son existence ne fuit pas (règle R11, écarts § 10). Sans session, une ressource privée sans 401 au contrat répond aussi 404 (A-011). | `api/sons.test.ts`, `api/versions.test.ts`, `api/partages.test.ts`, `api/exports.test.ts`, `core/statistiques/statistiques.test.ts`                                                                |
| Un proche ne voit que la cible de son lien : avis et écoutes cloisonnés par partage (ADR 0016).                                                                                            | `core/ecoutes/ecoutes.test.ts` « R11 — 404 pour un autre son que celui du lien » ; `core/commentaires/commentaires.test.ts` « un proche d'un autre partage ne le voit pas » ; `infra/avis.test.ts` |
| Identifiants non devinables : TypeID (UUIDv7) préfixés ; jetons de partage de 128 bits, de session et d'appareil de 256 bits.                                                              | `core/partages/partages.test.ts`, `infra/depots.test.ts`                                                                                                                                           |

## API2:2023 Broken Authentication

| Mesure                                                                                                                                                                | Test qui la prouve                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mots de passe en argon2id (19 Mio, 2 passes, paramètres OWASP).                                                                                                       | `packages/infra/src/services/services.test.ts` « produit une empreinte argon2id qui ne contient pas le mot de passe »                                    |
| Même réponse et même coût pour une adresse inconnue et un mauvais mot de passe (vérification factice).                                                                | `core/sessions/sessions.test.ts` « … et pour une adresse inconnue, au même coût » ; `api/sessions.test.ts` « 401 identifiants-invalides : même réponse » |
| La base ne garde que l'empreinte SHA-256 des jetons (session, lien, appareil, partage) ; les jetons de partage ont en plus une copie chiffrée AES-256-GCM (ADR 0014). | `core/sessions/sessions.test.ts` « la base ne garde que l'empreinte du jeton »                                                                           |
| Cookie de session `HttpOnly`, `Secure`, `SameSite=Lax` ; nouveau jeton à chaque connexion (pas de fixation).                                                          | `api/sessions.test.ts` « 201 : ouvre la session dans un cookie HttpOnly, Secure, SameSite=Lax », « change le jeton à chaque connexion »                  |
| Liens de connexion et de confirmation : 15 minutes, à usage unique, même sous requêtes simultanées (R18).                                                             | `core/sessions/sessions.test.ts` « R18 — de deux requêtes simultanées, une seule ouvre une session » ; `infra/depots.test.ts`                            |
| Changer de mot de passe ferme les autres sessions ; demander un lien répond 202 que l'adresse existe ou non.                                                          | `api/securite-compte.test.ts`, `api/sessions.test.ts` « 202 : toujours »                                                                                 |
| Limites renforcées : inscription 5/min, connexion 10/min, lien 5/min, mot de passe 10/min, e-mail 5/min.                                                              | `api/http.test.ts` « renforce les limites sur l'inscription, la connexion… »                                                                             |
| Aucun jeton dans les journaux : URL masquées (`/partages/***`, `?jeton=***`), cookies retirés.                                                                        | `api/journal.test.ts`                                                                                                                                    |

## API3:2023 Broken Object Property Level Authorization

| Mesure                                                                                                                                                          | Test qui la prouve                                                                                        |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `additionalProperties: false` sur tous les corps : un champ inconnu répond 422, il n'est jamais ignoré ni affecté.                                              | `api/comptes.test.ts` « un champ hors contrat est refusé, pas ignoré (API3) » ; règle Spectral du contrat |
| Réponses sérialisées par le schéma du contrat : un champ absent du schéma ne sort pas (empreintes, `motDePasseHache`, `jetonChiffre`).                          | `verifierContrat` dans chaque test d'API ; fuzzing (`response_schema_conformance`)                        |
| Champs réservés selon l'appelant : `Version.ecouteUrl` null pour un proche, chiffres du profil réservés à l'artiste, export sur liste blanche (ADR 0023, 0025). | `api/versions.test.ts`, `web/profil.test.ts`, `core/exports/exports.test.ts`                              |

## API4:2023 Unrestricted Resource Consumption

| Mesure                                                                                                             | Test qui la prouve                                                   |
| ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| Corps JSON de 16 Kio au plus ; audio 200 Mo, images 5 Mo, lus en flux.                                             | `api/http.test.ts`, `api/versions.test.ts`                           |
| Pagination bornée par le contrat (`limit` ≤ 50, ≤ 100 pour les commentaires) ; 50 erreurs au plus par 422 (A-012). | Validation du contrat ; `api/comptes.test.ts` « au plus 50 erreurs » |
| Limite globale de 300 requêtes par minute et par IP, `RateLimit-*` et `Retry-After`.                               | `api/http.test.ts` « 429 trop-de-requetes avec Retry-After »         |
| Réception d'une requête bornée à 5 minutes (Fastify n'en fixe aucune).                                             | `api/journal.test.ts` « borne le temps de réception d'une requête »  |
| Export limité à 3 par heure ; conversions audio dans une file à concurrence fixe (`WORKER_CONCURRENCE`).           | `api/http.test.ts` « renforce les limites… »                         |

## API5:2023 Broken Function Level Authorization

| Mesure                                                                                                                            | Test qui la prouve                                                                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rôle vérifié dans chaque cas d'usage (`exigerArtiste`, `exigerCompte`) : un auditeur n'importe pas, ne crée ni projet ni partage. | `core/sons/sons.test.ts` « refuse un auditeur : seul un artiste importe (403, OWASP API5) » ; `core/projets/projets.test.ts` « refuse un auditeur » |
| Un proche ne modifie que ses propres avis ; les statistiques d'un son sont réservées à l'artiste.                                 | `api/avis.test.ts` « 204 pour l'auteur, 403 pour un autre proche » ; `core/statistiques/statistiques.test.ts`                                       |

## API6:2023 Unrestricted Access to Sensitive Business Flows

| Mesure                                                                                                | Test qui la prouve                                                                                                                  |
| ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Un vote par votant, garanti par une contrainte d'unicité en base (ADR 0017).                          | `core/sondages/sondages.test.ts`, `infra/avis.test.ts` (votes simultanés)                                                           |
| Création d'invités : 20 par minute et par IP, **et 100 nouveaux invités par lien et par heure** (M8). | `api/http.test.ts` ; `core/invites/invites.test.ts` « bourrage d'invités » ; `api/invites.test.ts` « 429 » ; `infra/depots.test.ts` |
| `ecoutesMax` par lien, compteur conditionnel en une écriture (ADR 0015).                              | `infra/partages.test.ts` (écoutes simultanées)                                                                                      |
| Commentaires 30 par minute ; demandes de nouveau lien 5 par minute.                                   | `api/http.test.ts`                                                                                                                  |

**Risque résiduel accepté** : un proche qui efface ses cookies redevient un
nouvel invité et peut voter de nouveau. La limite par lien et par heure borne
l'effet ; un vote vraiment unique demanderait un compte, contraire au produit
(écouter sans s'inscrire).

## API7:2023 Server Side Request Forgery

L'API n'appelle jamais une URL fournie par un utilisateur : les liens du
profil (5 au plus) sont stockés et affichés, jamais suivis ; les fichiers sont
envoyés dans le corps, pas par URL. Seules sorties réseau : PostgreSQL, le
stockage S3 et le serveur SMTP, fixés par la configuration. Rien à tester ;
la revue de code de chaque PR vérifie qu'aucun client HTTP n'est ajouté, et
`dependency-cruiser` garde le domaine pur (règle `core-pur`).

## API8:2023 Security Misconfiguration

| Mesure                                                                                                                                     | Test qui la prouve                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| helmet (HSTS, `nosniff`, `frame-ancestors`, etc.) sur l'API ; CSP, `Referrer-Policy: no-referrer` et `X-Frame-Options: DENY` sur le front. | `api/http.test.ts` « pose les en-têtes de sécurité (helmet) »                                          |
| CORS en liste blanche avec cookies ; une écriture depuis une autre origine répond 403 (CSRF).                                              | `api/http.test.ts` « CORS : autorise l'application web… et elle seule », « 403 acces-refuse … (CSRF) » |
| Erreurs en problem details sans pile ni message d'origine.                                                                                 | `api/http.test.ts` « 500 about:blank, sans la pile ni le message d'origine »                           |
| Méthodes et chemins inattendus : 405 avec `Allow` ou 404, jamais 500 ni 414 (A-008, A-010).                                                | `api/http.test.ts` ; fuzzing Schemathesis (job `fuzzing`)                                              |
| Caractère nul et caractères de contrôle : 422 sur le champ, jamais recopiés (A-009, A-013).                                                | `api/comptes.test.ts`, `api/artistes.test.ts`                                                          |
| `API_LIMITES_DEBIT=fuzzing` et la clé de chiffrement de développement sont refusés en production.                                          | `api/config.test.ts`                                                                                   |
| Images Docker non root, `no-new-privileges`, API et worker en lecture seule ; analysées par Trivy.                                         | Job CI `images`                                                                                        |
| CSP de l'image web : l'origine du stockage est autorisée pour images, audio et formes d'onde, rien d'autre (A-014).                        | Revue du modèle `apps/web/nginx.conf.template`                                                         |

## API9:2023 Improper Inventory Management

| Mesure                                                                                                                                              | Test qui la prouve                                                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Préfixe `/v1` ; contrat public (`dist/openapi.yaml`) limité aux 79 opérations V1 ; chaque opération est dans la table du contrat et réciproquement. | `packages/contract/test/conformite-table.test.ts`                                            |
| Les opérations V2 documentées (abonnements, notifications, appareils, téléchargement, soirées) ne sont pas routées.                                 | `api/http.test.ts` « 404 pour les opérations V2 documentées mais non exposées (OWASP API9) » |
| Une seule API déployée, documentation publiée sur GitHub Pages à chaque fusion.                                                                     | Workflow `docs.yml`                                                                          |

## API10:2023 Unsafe Consumption of APIs

| Mesure                                                                                              | Test qui la prouve                                                                                                                                      |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fichiers reconnus par leur signature binaire, pas par leur nom ni leur type annoncé.                | `core/versions/versions.test.ts` « 415 : refuse un fichier dont la signature n'est pas audio » ; `packages/core/src/domain/fichiers/signatures.test.ts` |
| Sortie de ffprobe validée par schéma avant usage ; un fichier qu'il ne sait pas décoder répond 415. | `infra/audio.test.ts` « refuse une sortie de ffprobe inattendue (OWASP API10) »                                                                         |
| Bucket S3 privé, lu seulement par URL signée de 5 minutes.                                          | `infra/stockage.test.ts` « refuse une lecture sans signature »                                                                                          |

## Analyses automatisées

| Outil                                          | Où                | Seuil               |
| ---------------------------------------------- | ----------------- | ------------------- |
| Spectral + `@stoplight/spectral-owasp-ruleset` | Job `verify`      | Bloquant            |
| Schemathesis (79 opérations, ~6 000 cas)       | Job `fuzzing`     | Bloquant (ADR 0029) |
| gitleaks (tout l'historique)                   | Workflow Sécurité | Bloquant            |
| `pnpm audit --prod`                            | Workflow Sécurité | Bloquant            |
| osv-scanner (toutes les dépendances)           | Workflow Sécurité | Rapport             |
| CodeQL `security-extended`                     | Workflow Sécurité | Alertes GitHub      |
| Trivy (images, HIGH et CRITICAL corrigibles)   | Job `images`      | Bloquant            |
| Renovate (npm, actions, images, alertes)       | Chaque semaine    | PR                  |

Résultat au 11 décembre 2026 : aucun secret dans 338 commits ; une
vulnérabilité de production (uuid < 11.1.1, GHSA-w5hq-g745-h8pq, corrigée par
une surcharge) ; six alertes modérées dans des outils de développement jamais
livrés (esbuild sous drizzle-kit, glob et minimatch sous testcontainers et
js-beautify), suivies par Renovate (`vulnerabilityAlerts`).

## Limites connues

- Comptes : l'inscription et le changement d'e-mail répondent 409 pour une
  adresse prise (contrat, lignes 1 et 9) ; cela révèle qu'un compte existe.
  Contenu par la limite de 5 essais par minute ; une inscription par lien
  e-mail supprimerait la fuite (à trancher avec le contrat v1.2).
- Un invité qui efface ses cookies redevient un nouvel invité (API6).
- Pas de double authentification en V1 (prévue en V2, ligne 82).
