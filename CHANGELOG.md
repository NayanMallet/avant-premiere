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

### Tests

- **contrat** : Vérifier la conformité du contrat à la table v1.1

### Intégration continue

- Lancer pnpm verify sur chaque PR et sur main
- Publier la documentation du contrat sur GitHub Pages

### Maintenance

- Initialiser le dépôt
- Poser la racine du monorepo pnpm et Turborepo
- **tooling** : Partager les presets TypeScript, ESLint, Prettier et Vitest
- Brancher husky, lint-staged et commitlint
- Ajouter knip, dependency-cruiser, Renovate et git-cliff
- Réunir les vérifications dans pnpm verify
- **deploy** : Poser le docker compose de développement

