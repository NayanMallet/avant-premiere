# Performance : budgets, campagne de charge, résultats

Jalon M9 (11 décembre 2026). Décisions dans l'[ADR 0031](../adr/0031-charge-et-budgets-de-performance.md).

## Budgets

| Mesure                                            | Budget   | Vérifié par                    |
| ------------------------------------------------- | -------- | ------------------------------ |
| Envoi d'un segment (ligne 64), p95                | < 200 ms | k6, job CI `charge` (bloquant) |
| Ouverture d'une écoute (ligne 61), p95            | < 300 ms | k6, job CI `charge` (bloquant) |
| Erreurs pendant la charge                         | < 1 %    | k6, job CI `charge` (bloquant) |
| Statistiques d'un son (ligne 75), 80 000 segments | < 500 ms | Mesure manuelle (ci-dessous)   |
| Corps JSON reçu                                   | 16 Kio   | `api/http.test.ts`             |
| Réception d'une requête                           | 5 min    | `api/journal.test.ts`          |

## Scénario

`tests/charge/preparer.mjs` crée un artiste, un son de 3 minutes que le
worker convertit vraiment (ffmpeg), et 8 liens sans plafond d'écoutes (un lien
accepte 100 nouveaux invités par heure, ADR 0030). `tests/charge/ecoute.js`
fait monter les auditeurs en une minute ; chacun devient invité, ouvre une
écoute, puis envoie un segment de 10 s toutes les 10 s (± 10 %), comme le
lecteur ; au bout du son, il en rouvre une.

```sh
API_LIMITES_DEBIT=fuzzing pnpm dev        # une seule IP pour tous les auditeurs
pnpm charge                                # 500 auditeurs, palier de 3 minutes
CHARGE_AUDITEURS=200 CHARGE_PALIER=1m CHARGE_PAUSE_S=2 pnpm charge   # version CI
```

## Résultats (poste de développement, 4 cœurs, API et base sur la même machine)

| Campagne                              | Débit     | Segment p95 | Ouverture p95 | Erreurs |
| ------------------------------------- | --------- | ----------- | ------------- | ------- |
| 500 auditeurs, 10 s (cible du brief)  | 47 req/s  | 6,8 ms      | 8,9 ms        | 0 %     |
| 500 auditeurs, 1 s (10 fois la cible) | 420 req/s | 31 ms       | 35 ms         | 0 %     |
| 200 auditeurs, 2 s (job CI)           | 77 req/s  | 7,1 ms      | 10 ms         | 0 %     |

Statistiques d'un son après la campagne de 420 req/s (4 636 écoutes,
79 263 segments) : 300 à 400 ms, dont 48 ms de PostgreSQL (jointure par
index) ; le reste est la lecture des passages et le calcul dans le domaine
(ADR 0018).

## Optimisations faites

- Index `ecoutes (compte_id)` et `ecoutes (invite_id)` (migration 0012) :
  pendant la charge, `pg_stat_user_tables` montrait 473 000 lignes lues en
  parcours séquentiel pour la bibliothèque et le suivi du proche.
- Index `invites (partage_id, cree_le)` pour la limite par lien (migration 0011).
- Cache HTTP des statistiques : `private, max-age=60`, ETag, et 304 sur
  `If-None-Match` (écart M9a) : le navigateur ne retélécharge pas des chiffres
  inchangés.

## Pistes si la charge grandit

- Agréger les segments d'un son par seconde après sa sortie (V2) : les
  statistiques ne reliraient plus chaque passage.
- Mettre le résultat des statistiques en cache côté serveur, invalidé à chaque
  segment reçu pour ce son.
- Lancer la campagne contre l'environnement déployé (M10) plutôt qu'en local.
