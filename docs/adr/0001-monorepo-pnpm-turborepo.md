# 0001. Un monorepo pnpm et Turborepo

- Statut : accepté
- Date : 2026-12-09
- Décideurs : Nayan

## Contexte et problème

Avant-première se compose d'une API, d'un worker, d'un front et de code partagé :
le domaine, les adaptateurs, le contrat et ses types. Ces pièces évoluent ensemble :
une règle métier touche le contrat, le domaine, l'API et l'écran dans la même
tranche verticale. Il faut pouvoir les changer dans un seul commit, et les
vérifier ensemble.

## Options envisagées

1. Un dépôt par application, paquets partagés publiés sur un registre.
2. Un monorepo avec les workspaces de pnpm seuls.
3. Un monorepo pnpm + Turborepo.
4. Un monorepo Nx.

## Décision

Option 3. Les workspaces pnpm donnent l'isolation des dépendances : un paquet ne
voit que ce qu'il déclare (`hoistPattern: []`), ce qui rend la règle des
dépendances vérifiable. Turborepo ajoute l'ordre des tâches (`generate` avant
`typecheck`) et leur cache, sans imposer de structure ni de générateurs comme Nx.

## Conséquences

- Positives : une tranche verticale tient dans une PR ; les types du contrat sont
  consommés sans publication ; un seul `pnpm verify` en local et en CI.
- Négatives : la CI vérifie tout le dépôt à chaque PR. Le cache de Turborepo et
  le découpage en tâches limitent ce coût ; on activera le cache distant si les
  temps de CI dépassent 10 minutes.
- Les versions sont figées (`saveExact`) et le gestionnaire de paquets aussi
  (`packageManager`), pour des installations reproductibles.

## Liens

- `pnpm-workspace.yaml`, `turbo.json`, script `verify` du `package.json` racine.
