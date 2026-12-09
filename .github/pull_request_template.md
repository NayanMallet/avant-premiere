## Ce que fait cette PR

<!-- En deux ou trois phrases : la fonctionnalité ou le correctif, et le jalon. -->

## Lignes du contrat et règles métier concernées

<!-- Ex. : lignes 71 et 72 (votes), R1, R2. -->

## Comment vérifier

<!-- Commandes, parcours à suivre, captures si un écran change. -->

## Definition of Done

- [ ] Contrat à jour, Spectral vert, exemples présents ; tout écart noté dans le journal des versions.
- [ ] Règles métier couvertes par des tests unitaires nommés d'après elles.
- [ ] Un test d'intégration par statut et par type d'erreur de la ligne du contrat, réponses validées contre le contrat.
- [ ] Contrôle d'accès testé (un autre utilisateur reçoit 404).
- [ ] Écran conforme à la maquette (chargement, vide, erreur), clavier et lecteur d'écran ; 0 violation axe.
- [ ] `pnpm verify` vert, seuils de couverture tenus, aucune règle désactivée sans justification.
- [ ] ADR si une décision structurante a été prise ; README ou docs à jour.
- [ ] Commits en Conventional Commits, petits et lisibles.
