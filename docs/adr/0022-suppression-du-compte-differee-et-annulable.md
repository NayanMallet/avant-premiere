# 0022. La suppression du compte : différée de 30 jours, annulable, liens coupés tout de suite

- Statut : accepté
- Date : 2026-12-10
- Décideurs : Nayan

## Contexte et problème

R17 et les lignes 19 et 20 : la personne écrit « SUPPRIMER », le compte est
« désactivé tout de suite », effacé à J+30, et elle peut annuler en se
reconnectant. Que veut dire « désactivé », et que rouvre une annulation ?

## Options envisagées

1. Effacer tout de suite : contraire au contrat (annulation impossible).
2. Bloquer la connexion : contraire au contrat (l'annulation passe par la connexion).
3. Garder la connexion, couper aussitôt tous les liens de partage encore
   ouverts avec un motif dédié (`suppression-du-compte`), cacher la page
   publique ; une tâche planifiée efface les comptes échus chaque nuit.
   L'annulation ne rouvre que les liens coupés à l'instant de la demande et
   avec ce motif.

## Décision

Option 3.

- Les proches voient « lien désactivé » (410) dès la demande : plus rien ne
  fuit pendant les 30 jours.
- Le motif et l'instant de révocation distinguent les liens coupés par la
  demande de ceux que l'artiste avait déjà révoqués : l'annulation ne
  ressuscite pas un lien volontairement fermé.
- L'effacement vide d'abord le stockage (sons, pochettes, images du profil,
  archives d'export), puis supprime le compte ; la base efface le reste en
  cascade. La tâche pg-boss (`effacer-comptes-echus`, 3 h 17 UTC) est rejouable.

## Conséquences

- Positives : conforme au contrat ; aucune donnée ne survit au délai ;
  l'annulation est exacte.
- Négatives : si le stockage échoue au milieu, la tâche s'arrête et reprend la
  nuit suivante (le compte n'est effacé qu'une fois ses fichiers partis).

## Liens

- `packages/core/src/application/comptes/supprimer-compte.ts`,
  `packages/core/src/application/taches.ts`, `apps/worker/src/composition.ts`,
  `packages/infra/src/depots/partages.ts` (`revoquerTousDe`, `retablirRevoques`).
