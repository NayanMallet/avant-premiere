# 0003. Le contrat d'abord : OpenAPI 3.1 comme source de vérité

- Statut : accepté
- Date : 2026-12-09
- Décideurs : Nayan

## Contexte et problème

La table des points d'entrée (v1.1) est validée avec le cours. Le code, le front
et les tests doivent la respecter exactement : aucun champ, statut ou type
d'erreur hors du contrat. Sans source unique, la table, le code et la
documentation divergent dès la première semaine.

## Options envisagées

1. Code d'abord : décorateurs ou schémas zod dans les routes, OpenAPI généré.
2. Contrat d'abord : OpenAPI écrit à la main, le code s'y conforme.

## Décision

Option 2. Le contrat OpenAPI 3.1 est écrit avant le code, découpé par domaine
dans `packages/contract/openapi/`, assemblé par Redocly CLI en
`packages/contract/openapi.yaml`. Tout le reste en découle :

- **validation** des requêtes et **sérialisation** des réponses de l'API depuis
  les schémas du contrat (à partir de M1) : un champ non déclaré ne sort jamais ;
- **types TypeScript** générés par openapi-typescript, utilisés par le client
  `openapi-fetch` du front ;
- **documentation** HTML générée (Redoc), publiée sur GitHub Pages ;
- **lint** par Spectral : règles OpenAPI, OWASP API Security Top 10 2023 et
  règles maison (chemins au pluriel sans verbe, problem details, exemples,
  Location sur les 201…) ;
- **test de conformité** : chaque ligne de la table (CSV dans `table/`) existe
  dans le contrat avec ses statuts et ses erreurs.

Un changement de contrat suit toujours le même ordre : on le dit, on modifie
`openapi/`, on ajoute une ligne au journal des versions, puis on code.

## Conséquences

- Positives : le contrat est relisible et évaluable seul (J2) ; front et back
  avancent en parallèle sur des types communs ; les écarts sont visibles en revue.
- Négatives : du YAML verbeux. Contenu par le découpage en fichiers, les
  composants réutilisables (erreurs, en-têtes, paramètres) et le lint.
- Extensions propres au projet, vérifiées par le lint : `x-version` (V1 ou V2),
  `x-ligne-contrat`, `x-regles-metier`, `x-problemes`, `x-acces-public`,
  `x-sans-location`.

## Liens

- `packages/contract/`, `packages/contract/table/README.md`.
