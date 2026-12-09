# 0008. Toutes les erreurs en problem details (RFC 9457)

- Statut : accepté
- Date : 2026-12-09
- Décideurs : Nayan

## Contexte et problème

L'onglet Erreurs du contrat liste des slugs (`identifiants-invalides`,
`partage-expire`…) que le front doit distinguer, et le brief demande des
messages en français. Fastify, Ajv et le code métier produisent chacun leurs
propres erreurs.

## Options envisagées

1. Un format maison `{ code, message }`.
2. Problem details (RFC 9457), servis en `application/problem+json`.

## Décision

Option 2. Le domaine lève des `ErreurMetier` qui portent un slug, sans rien
savoir de HTTP. Un seul gestionnaire Fastify (`gererErreur`) traduit chaque
erreur, qu'elle vienne du domaine, d'Ajv ou de Fastify, à l'aide d'un catalogue
repris de l'onglet Erreurs du contrat : `type`
(`https://api.avant-premiere.example/problemes/<slug>`), `title`, `status`,
`detail` en français, `instance`. Une erreur 422 ajoute `errors`, un élément par
champ avec son pointeur JSON. Une erreur inconnue devient une 500 sans détail
technique, journalisée côté serveur.

Une ressource privée inaccessible répond 404, jamais 403 : sa simple existence
ne fuit pas.

## Conséquences

- Positives : un format unique pour le front (`ProblemeApi`), qui place les
  erreurs `errors` sur les champs du formulaire ; un slug stable à tester.
- Négatives : un catalogue à tenir synchronisé avec le contrat. Un test vérifie
  qu'il reste identique à `packages/contract/table/erreurs.csv`.

## Liens

- RFC 9457 ; contrat, onglet Erreurs ; `apps/api/src/http/problemes.ts` ;
  `apps/web/src/shared/api/probleme.ts`.
