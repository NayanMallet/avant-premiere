# 0010. Des formulaires validés par zod, sans vee-validate

- Statut : accepté
- Date : 2026-12-09
- Décideurs : Nayan

## Contexte et problème

Le brief cite vee-validate et zod pour les formulaires du front. En
décembre 2026, `@vee-validate/zod` ne prend en charge que zod 3, alors que le
dépôt utilise zod 4 (API et front partagent la même version).

## Options envisagées

1. Rester sur zod 3 dans le front pour garder vee-validate.
2. vee-validate avec un adaptateur Standard Schema écrit à la main.
3. Un petit composable maison, `useFormulaire`, validé par zod 4.

## Décision

Option 3. `useFormulaire(schema, valeurs)` (`apps/web/src/shared/lib/formulaire.ts`)
fournit des valeurs réactives, les erreurs par champ, une erreur générale,
`valider()` et `appliquerProbleme()`, qui place les erreurs `errors` d'une
réponse 422 de l'API sur les mêmes champs. Le composant `ChampFormulaire` relie
étiquette, contrôle et message (`aria-describedby`, `aria-invalid`) ; le premier
champ en erreur reçoit le focus et le nombre d'erreurs est annoncé.

## Conséquences

- Positives : une seule version de zod ; une soixantaine de lignes testées,
  sans dépendance ; le lien avec les problem details de l'API est direct.
- Négatives : pas de validation au fil de la frappe ni de champs dynamiques.
  À revoir si un formulaire complexe arrive (M4 : partage) ou si vee-validate
  prend zod 4 en charge.

## Liens

- `apps/web/src/shared/lib/formulaire.ts`, `apps/web/src/shared/ui/ChampFormulaire.vue` ;
  ADR 0008.
