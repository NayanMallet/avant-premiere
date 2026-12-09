# Plan des jalons (ajusté le 9 décembre 2026)

Rendu le 18 mars 2027, soutenance le 19 mars 2027.

| Jalon | Échéance      | Contenu                                                                                     |
| ----- | ------------- | ------------------------------------------------------------------------------------------- |
| M0    | jeu. 10 déc.  | Dépôt, outillage qualité, contrat OpenAPI 3.1 complet, documentation, CI, compose squelette |
| M1    | ven. 11 déc.  | Comptes, sessions, liens de connexion, invités, garde d'accès, limites de débit             |
| M2    | ven. 18 déc.  | Sons, versions, import audio en flux, worker, stockage S3                                   |
| M3    | ven. 8 janv.  | Partages, révocation, demandes, écoutes, segments, lecteur audio (écrans 1, 13)             |
| M4    | ven. 22 janv. | Commentaires, avis à l'aveugle, sondages, votes (R1), changement de vote (écrans 1, 5, 14)  |
| M5    | ven. 5 févr.  | Statistiques, comparaison, projets, décisions, verrou, classement (écrans 2, 3, 10)         |
| M6    | ven. 19 févr. | Profil, réglages, préférences, bibliothèque, export et suppression RGPD (écrans 11, 12, 16) |
| M7-M9 | selon J4 à J7 | Durcissement des tests, revue OWASP et audit croisé, charge et performance                  |
| M10   | ven. 12 mars  | Données de démo, cahier de recettes, docs finales, déploiement, répétition                  |

Si le temps manque, on sacrifie le P2 puis le P1, jamais le P0.

## Risques

1. **Périmètre** : 78 opérations et 17 écrans, seul. Le noyau P0 passe avant tout.
2. **Lecteur** : deux pistes calées sur iOS Safari (lecture automatique, Web
   Audio, arrière-plan). Prototype au début de M3.
3. **Chaîne audio** : import en flux, ffprobe, ffmpeg et audiowaveform dans
   Docker, tâches idempotentes.
4. **Outillage récent** : voir l'[ADR 0005](../adr/0005-versions-de-l-outillage.md).
