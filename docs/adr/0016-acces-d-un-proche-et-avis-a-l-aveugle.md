# 0016. L'accès d'un proche aux avis et l'avis à l'aveugle

- Statut : accepté
- Date : 2026-12-10
- Décideurs : Nayan

## Contexte et problème

Les commentaires (lignes 65 et 66) et les votes (lignes 70 et 71) se font
sur `/sons/{id}` et `/sondages/{id}`, sans jeton de partage dans la requête.
Il faut pourtant savoir si un proche a le droit de lire ou d'écrire, ce
qu'il peut voir des autres, et sous quel nom son avis apparaît. R4 demande
de cacher les avis des autres tant qu'il n'a ni commenté ni voté ; R15
demande que l'anonymat suive les réglages du partage.

## Options envisagées

1. Ajouter le jeton de partage à chaque requête d'avis (changement de contrat).
2. Déduire l'accès de l'identité : l'invité (cookie d'appareil, ADR 0007) est
   rattaché à son partage ; un compte connecté l'est aux partages par
   lesquels il a écouté.
3. Rendre les avis publics à quiconque connaît l'identifiant du son.

## Décision

Option 2, sans toucher au contrat.

- Accès au son : le propriétaire ; sinon un partage vivant de l'invité ou du
  compte ; sinon un son public. Un partage expiré ou révoqué donne `404` en
  lecture et `410` en écriture, comme le reste du contrat (R10, R11).
- Visibilité : un proche voit les commentaires de son partage et ceux de
  l'artiste, jamais ceux d'un autre partage ; l'artiste voit tout.
- À l'aveugle (réglage du partage) : liste vide et `visiblesApresTonAvis:
true` tant que le proche n'a ni commenté ce son ni voté au sondage de son
  partage.
- Auteur : prénom ou anonymat figés au moment de l'écriture ; l'anonymat
  n'est retenu que si le partage l'autorise. Le choix n'est jamais
  présélectionné à l'écran (`PATCH /invites/moi` à la première publication).
- Le front ne crée l'invité (`POST /invites`, idempotent) que si le lien
  ouvre commentaires ou sondage.

## Conséquences

- Positives : contrat inchangé ; une seule règle d'accès pour commentaires et
  sondages (`packages/core/src/application/avis/acces.ts`) ; les avis d'un
  cercle de proches ne fuient pas vers un autre.
- Négatives : un invité reste attaché à son premier partage ; un proche qui
  reçoit deux liens du même son garde l'identité du premier (cas rare, noté).

## Liens

- `packages/core/src/application/avis/`, `packages/core/src/application/commentaires/`,
  `apps/web/src/features/avis/`, ADR 0007.
