# 0029. La stratégie de tests, et le contrat éprouvé par fuzzing

- Statut : accepté
- Date : 2026-12-11
- Décideurs : Nayan

## Contexte et problème

Les jalons M1 à M6 ont chacun leurs tests : domaine en mémoire, routes de
l'API vérifiées contre le contrat (`verifierContrat`), adaptateurs sur un vrai
PostgreSQL et un vrai RustFS, parcours Playwright avec axe. Mais chaque test
part d'un cas que son auteur a imaginé. Le contrat décrit 79 opérations V1 :
personne n'écrit à la main les cas limites de chacune (caractères de contrôle,
champs inconnus par dizaines, méthodes inattendues, chaînes géantes).

Le jalon M7 demande de durcir les tests : seuils de couverture, tests de
contrat, fuzzing.

## Options envisagées

1. Écrire plus de cas limites à la main dans les tests de l'API.
2. Un fuzzer HTTP générique (sans schéma) : il trouve des 500, mais pas un
   écart entre l'API et le contrat.
3. Schemathesis : il lit `dist/openapi.yaml`, génère des requêtes valides et
   invalides pour chaque opération, et vérifie chaque réponse contre le
   contrat (statut documenté, schéma, en-têtes, pas de 500).

## Décision

Option 3, en plus des tests existants. La stratégie complète :

| Niveau             | Outil                        | Ce qui est vérifié                                 | Seuil bloquant |
| ------------------ | ---------------------------- | -------------------------------------------------- | -------------- |
| Domaine            | Vitest, doublures en mémoire | Règles métier R1 à R21, statistiques               | 90 %           |
| API                | Vitest, `inject` de Fastify  | Chaque route contre le contrat (`verifierContrat`) | 80 %           |
| Adaptateurs        | Vitest, Testcontainers       | SQL, S3, pg-boss, ffmpeg réels, concurrence        | 80 %           |
| Front              | Vitest, Vue Test Utils       | Composants et pages                                | 75 %           |
| Worker             | Vitest                       | Tâches de la file                                  | 90 %           |
| Contrat            | Spectral, Redocly, Vitest    | Règles OWASP et maison, conformité à la table CSV  | 90 % (règles)  |
| Fuzzing du contrat | Schemathesis 4.35            | 79 opérations : pas de 500, réponses conformes     | 0 échec        |
| Parcours           | Playwright, axe              | Écrans 1 à 16, 0 violation d'accessibilité         | tous verts     |

Pour le fuzzing (`tests/fuzz`, `pnpm fuzz`, job CI `fuzzing`) :

- L'API tourne avec `API_LIMITES_DEBIT=fuzzing` : la limite globale passe à
  100 000 requêtes par minute et les limites renforcées (inscription,
  connexion) sautent ; sinon la campagne ne verrait que des 429. La
  configuration refuse cette valeur quand `NODE_ENV=production`.
- Le script inscrit un artiste neuf et sème un son, sa version principale et
  un projet ; les opérations sur un identifiant les reçoivent, sauf DELETE,
  pour que la graine survive à la campagne.
- Tous les contrôles de Schemathesis sauf `ignored_auth` : une ressource
  privée répond 404 à un anonyme quand la ligne du contrat n'a pas de 401
  (écarts, § 10), ce que les tests de l'API vérifient déjà.
- Une requête valide pour le schéma peut recevoir 409, 415 (signature
  binaire du fichier) ou 422 (règle métier que le schéma ne dit pas).
- Fermer la session, changer le mot de passe et supprimer le compte sont
  écartés : ils couperaient la campagne ; leurs tests d'API les couvrent.
- Schemathesis est épinglé : un nouveau contrôle ne casse pas la CI sans
  prévenir ; la montée de version se fait dans une PR à part.

## Conséquences

- Positives : la première campagne a trouvé six défauts qu'aucun test ne
  visait (fiches A-008 à A-013) et un écart du contrat (M7h) ; chaque PR
  rejoue désormais environ 6 000 requêtes générées.
- Négatives, et comment on les contient : une trentaine d'opérations (liens,
  écoutes, sondages, commentaires) restent sur des identifiants inconnus, donc
  surtout éprouvées sur leurs 404 ; leurs cas réels sont couverts par les
  tests de l'API et les parcours. Le mode `fuzzing` est un interrupteur de plus
  dans la configuration, refusé en production et testé.

## Liens

Fiches A-008 à A-013 (`docs/maintenance/anomalies.md`), écart M7h, recette
RT-01 à RT-04.
