# 0009. Les routes, la validation et la sérialisation tirées du contrat

- Statut : accepté
- Date : 2026-12-09
- Décideurs : Nayan

## Contexte et problème

L'ADR 0003 fait du contrat la source de vérité. Il faut encore que l'API ne
puisse pas s'en écarter : un champ de trop dans une réponse est une fuite (OWASP
API3), un champ non validé une faille.

## Options envisagées

1. Réécrire les schémas en zod ou TypeBox à côté des routes.
2. Charger `openapi.yaml` au démarrage et en tirer chaque route.

## Décision

Option 2. Au démarrage, l'API lit le contrat assemblé, résout les `$ref` et
indexe les opérations par `operationId`. `routeDuContrat(operationId, …)` en
déduit la méthode, le chemin, la validation du corps, des paramètres et de la
requête (Ajv 2020-12, formats `int32`, `int64`, `binary`, sans coercition
silencieuse ni propriété supplémentaire) et la sérialisation des réponses 2xx,
qui retire tout champ non déclaré. Les types des gestionnaires viennent des
types générés (`CorpsRequete`, `CorpsReponse`, `ParametresChemin`).

Seules les opérations `x-version: V1` sont servies. Un chemin connu avec une
mauvaise méthode répond 405 avec l'en-tête `Allow`.

Les tests de l'API valident en plus chaque réponse, erreurs comprises, contre le
contrat (`verifierContrat`).

## Conséquences

- Positives : impossible de servir une route, un champ ou un statut hors
  contrat ; aucune double saisie des schémas.
- Négatives : le démarrage dépend du fichier YAML (quelques dizaines de
  millisecondes) ; une erreur de contrat empêche l'API de démarrer, ce qui est
  voulu.

## Liens

- ADR 0003 ; `apps/api/src/contrat/` ; `apps/api/src/http/routes-contrat.ts`.
