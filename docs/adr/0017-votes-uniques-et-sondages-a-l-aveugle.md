# 0017. Un vote par personne, garanti par la base, et des sondages à l'aveugle

- Statut : accepté
- Date : 2026-12-10
- Décideurs : Nayan

## Contexte et problème

R1 : un auditeur ne vote qu'une fois par sondage, mais peut changer son
vote. R2 : un sondage clos n'accepte plus rien. Deux clics rapprochés, ou
deux onglets, ne doivent pas créer deux votes. Un sondage « à l'aveugle »
ne doit pas orienter le vote par le nom des versions ni par leur ordre.

## Options envisagées

1. Vérifier dans le code qu'aucun vote n'existe, puis l'insérer.
2. Des index uniques partiels en base : `(sondage_id, compte_id)` et
   `(sondage_id, invite_id)`, une contrainte qui impose une seule identité par
   vote ; la violation devient `409 deja-vote`.
3. Pour l'aveugle : masquer seulement les libellés.
4. Pour l'aveugle : lettres « Option A… » et ordre mélangé propre à chaque
   votant, stable d'une visite à l'autre.

## Décision

Options 2 et 4.

- `POST /sondages/{id}/votes` crée, `PUT /sondages/{id}/votes/moi` remplace :
  changer de vote n'ajoute jamais de ligne. Un vote de l'artiste sur son
  propre sondage est refusé (`403`).
- La clôture est effective à `clotureLe` ou par `POST /sondages/{id}/cloture` ;
  le statut est calculé à la lecture, aucune tâche planifiée n'est nécessaire.
- Résultats : toujours pour l'artiste ; pour un proche seulement si
  `resultatsVisibles` vaut `apres_vote` et qu'il a voté.
- Aveugle : libellés remplacés par des lettres, ordre tiré d'un hachage
  FNV-1a de (sondage, votant). L'identifiant de version reste envoyé : il faut
  bien jouer l'option.

## Conséquences

- Positives : l'unicité tient sous concurrence, sans verrou ; le mélange est
  reproductible et testable ; pas de planificateur pour clore.
- Négatives : le contrat ne dit pas pour quelle option on a voté (seul le lien
  `changerVote` signale un vote) : le front s'en souvient pour la visite (Q10).

## Liens

- `packages/core/src/domain/sondages/`, `packages/infra/drizzle/0003_ajouter-commentaires-sondages.sql`,
  `apps/web/src/features/sondages/`, ADR 0016.
