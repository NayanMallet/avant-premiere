# 0031. La charge mesurée avec k6, des budgets bloquants en CI

- Statut : accepté
- Date : 2026-12-11
- Décideurs : Nayan

## Contexte et problème

Le brief fixe pour M9 : 500 auditeurs qui envoient des segments en même
temps, p95 < 200 ms. C'est le chemin le plus fréquent de l'API : chaque
lecteur ouvert envoie un segment toutes les 10 secondes. Il faut une mesure
reproductible, et l'assurance qu'une PR ne la dégrade pas sans qu'on le voie.

## Options envisagées

1. autocannon ou wrk : rapides, mais sans scénario (invité, écoute, segments
   numérotés) ni cookies par utilisateur virtuel.
2. Artillery : scénario en YAML, plus lourd à faire tourner en CI.
3. k6 : scénario en JavaScript, un pot à cookies par utilisateur virtuel,
   seuils (`thresholds`) qui font échouer la commande ; un binaire unique.

## Décision

k6 (2.4.0, épinglé et vérifié par SHA-256 en CI) :

- `tests/charge/preparer.mjs` sème de vraies données par l'API (son converti
  par le worker) ; `tests/charge/ecoute.js` joue le lecteur.
- Seuils : segment p95 < 200 ms, ouverture p95 < 300 ms, < 1 % d'erreurs.
- Campagne complète (500 auditeurs) à la main avant une version ; job CI
  `charge` réduit (200 auditeurs, un segment toutes les 2 s, une minute) avec
  les mêmes seuils, bloquant.
- Tous les auditeurs partent d'une seule adresse : l'API tourne avec
  `API_LIMITES_DEBIT=fuzzing` (ADR 0029). La limite de 100 nouveaux invités
  par lien (ADR 0030) reste active : la graine crée 8 liens.
- Statistiques : les GET conditionnels répondent 304 quand l'ETag correspond
  (écart M9a, lignes 51, 52, 75, 76).

## Conséquences

- Positives : la cible du brief est tenue avec une large marge (p95 de 7 ms,
  31 ms à dix fois la cible) ; une régression se voit dans la PR ; la charge
  a révélé deux index manquants sur les écoutes.
- Négatives, et comment on les contient : les mesures locales et en CI
  partagent la machine entre k6, l'API et la base, donc sous-estiment la
  marge d'un vrai serveur ; la campagne sera rejouée sur l'environnement
  déployé (M10). Les statistiques d'un son très écouté coûtent 300 à 400 ms
  pour 80 000 segments : acceptable pour une page ouverte par l'artiste,
  cachée une minute ; pistes notées dans `docs/performance/README.md`.

## Liens

`docs/performance/README.md`, ADR 0018 (statistiques calculées dans le
domaine), ADR 0029 (mode `fuzzing`), ADR 0030 (limite par lien).
