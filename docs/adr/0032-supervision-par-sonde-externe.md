# 0032. La supervision par une sonde externe qui ouvre des incidents

- Statut : accepté
- Date : 2026-12-11
- Décideurs : Nayan

## Contexte et problème

Une fois déployée, l'instance doit prévenir quand elle ne répond plus, sans
attendre qu'un artiste s'en plaigne (C4.1.2). L'API expose déjà
`/v1/sante/pret`, qui vérifie la base, le stockage et la file de tâches. Le
projet n'a qu'une personne pour l'exploiter, pas d'astreinte, et aucun
budget pour un service de supervision.

## Options envisagées

1. Prometheus, Grafana et Alertmanager à côté de l'application : complet,
   mais trois services de plus à faire tourner, sauvegarder et mettre à jour
   sur une petite machine, et qui tombent avec elle.
2. Un service de disponibilité hébergé (UptimeRobot, Better Stack) : simple,
   mais un compte tiers de plus, hors du dépôt, invisible pour le jury.
3. Un workflow GitHub Actions planifié qui interroge la sonde de l'extérieur
   et ouvre une issue « incident », fermée au retour à la normale.

## Décision

Option 3 : `.github/workflows/supervision.yml`.

- Toutes les 10 minutes, deux essais à 30 s d'écart ; l'alerte part si les
  deux échouent (statut autre que 200, ou plus de 2 s).
- L'alerte est une issue étiquetée `incident` : GitHub l'envoie par e-mail,
  et elle sert de main courante (commentaires à chaque nouvel échec,
  fermeture automatique avec l'heure du rétablissement).
- L'adresse vient de la variable de dépôt `SUPERVISION_URL` ; sans elle, le
  job ne fait rien (dépôt sans déploiement, forks).
- Les métriques fines (latences par route, file pg-boss) restent dans les
  journaux JSON et dans les mesures k6 (ADR 0031).

## Conséquences

- Positives : aucun service de plus ; la sonde tourne hors de la machine
  supervisée ; l'historique des incidents est versionné avec le code et relié
  aux fiches d'anomalie.
- Négatives : GitHub peut retarder une exécution planifiée de quelques
  minutes : détection en 10 à 20 minutes, pas en temps réel ; pas de
  tableau de bord de métriques. Prometheus reste la suite logique si
  l'application grandit.

## Liens

- `.github/workflows/supervision.yml`, `docs/exploitation/supervision.md`,
  `apps/api/src/routes/supervision.ts`, ADR 0030, ADR 0031.
