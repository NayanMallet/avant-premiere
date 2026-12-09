# Contribuer à Avant-première

## Règles de travail

1. **Le contrat d'abord.** Aucun point d'entrée, champ, statut ou type d'erreur
   hors du contrat. Pour le changer : le dire, modifier `packages/contract/openapi/`,
   ajouter une ligne au journal des versions, puis coder
   ([ADR 0003](docs/adr/0003-contrat-d-abord.md)).
2. **Tranches verticales.** Une fonctionnalité se livre de bout en bout : contrat,
   domaine, cas d'usage, adaptateurs, HTTP, front, tests.
3. **Petits pas vérifiés.** `pnpm verify` vert après chaque étape.
4. **Jamais de triche pour passer la CI** : ni `any`, ni `@ts-ignore`, ni
   `eslint-disable` sans commentaire qui le justifie, ni seuil de couverture
   abaissé, ni test supprimé ou ignoré.

## Git

- Branche par sujet depuis `main`, PR obligatoire, toutes les vérifications vertes.
- Commits au format [Conventional Commits](https://www.conventionalcommits.org/fr/),
  description en français, petits et lisibles :
  `feat(sondages): refuser un second vote (R1)`.
  Portées admises : voir `commitlint.config.js`.
- Une étiquette par jalon : `v0.1.0` pour M0, `v0.2.0` pour M1…
- Hooks (husky) : ESLint et Prettier sur les fichiers indexés au commit,
  commitlint sur le message, typage et tests avant de pousser.

## Conventions de code

- Métier en français sans accents, technique en anglais
  ([ADR 0004](docs/adr/0004-vocabulaire-metier-francais.md)).
- Fichiers en kebab-case, types en PascalCase, fonctions en camelCase, constantes
  de domaine nommées : aucun nombre magique.
- Tests : Arrange / Act / Assert, un comportement par test, nom en français qui
  décrit la règle (`it("R1 — refuse un second vote dans le même sondage")`),
  constructeurs de données de test, horloge et identifiants injectés.

## Definition of Done

- [ ] Contrat à jour, Spectral vert, exemples présents ; tout écart noté dans le journal des versions.
- [ ] Règles métier couvertes par des tests unitaires nommés d'après elles.
- [ ] Un test d'intégration par statut et par type d'erreur de la ligne du contrat, réponses validées contre le contrat.
- [ ] Contrôle d'accès testé (un autre utilisateur reçoit 404).
- [ ] Écran conforme à la maquette, avec ses états chargement, vide et erreur, utilisable au clavier et au lecteur d'écran ; 0 violation axe.
- [ ] `pnpm verify` vert, seuils de couverture tenus, aucune règle désactivée sans justification.
- [ ] ADR si une décision structurante a été prise ; README ou docs à jour.
- [ ] Commits en Conventional Commits, petits et lisibles.
