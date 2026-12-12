# Répétition de la démonstration

Démonstration de la soutenance (19 mars 2027) : 12 minutes, une seule
machine, aucune dépendance au réseau de la salle. Ce document fixe le
scénario, la préparation et le plan de repli. À répéter trois fois en
conditions réelles, chronomètre en main, la dernière la veille.

## Préparation (J-1)

1. Machine de démonstration : `git pull`, `.env` de démonstration (clé
   `CLE_CHIFFREMENT_JETONS` remplie, `NODE_ENV=production` dans le compose).
2. Repartir d'une base vide :
   ```sh
   docker compose -f deploy/docker-compose.yml --env-file .env --profile app down -v
   docker compose -f deploy/docker-compose.yml --env-file .env --profile app up -d --build
   DEMO_URL=http://localhost:8080/v1 DEMO_ORIGINE=http://localhost:8080 pnpm demo
   ```
   Noter les deux liens écrits à la fin (son et EP).
3. Préparer, hors du dépôt, un vrai morceau WAV de 1 à 2 minutes pour
   l'import en direct.
4. Deux navigateurs : Chrome (artiste, connecté) et une fenêtre privée de
   Firefox (proche). Zoom à 125 %, notifications coupées, onglets inutiles
   fermés.
5. Onglets prêts : Mailpit (`http://localhost:8025`), documentation du
   contrat (`packages/contract/dist/docs/index.html`), le dernier run vert
   de la CI sur GitHub.
6. Vérifier `curl -s http://localhost:8080/v1/sante/pret`.

## Scénario (12 minutes)

| Min.  | Écran | Ce qu'on montre                                                                           |
| ----- | ----- | ----------------------------------------------------------------------------------------- |
| 0-1   | 6     | Studio de l'artiste « Nayan » : six sons, menu, mini-lecteur                              |
| 1-3   | 7-8   | Import en direct du vrai morceau : progression, conversion par le worker, forme d'onde    |
| 3-4   | 4     | Créer un lien pour « Minuit sur la Garonne » avec le sondage Mix 1 / Mix 2, le copier     |
| 4-6   | 1     | Fenêtre privée : ouvrir le lien comme un proche, prénom, écouter, commenter à 0:45, voter |
| 6-8   | 3     | Retour artiste : statistiques (frise des réécoutes, rétention, commentaires, votes)       |
| 8-9   | 2, 5  | EP « Avant l'aube » : tracklist, classement, partage du projet                            |
| 9-10  | 12    | Réglages : export RGPD (e-mail reçu dans Mailpit), suppression annulable                  |
| 10-11 | —     | Contrat OpenAPI (documentation), une réponse d'erreur `problem+json`, la CI verte         |
| 11-12 | 4     | Révoquer le lien ; la fenêtre privée affiche « lien révoqué » au rafraîchissement         |

Phrases clés à placer : « le contrat d'abord » (le front et l'API sont
générés depuis le même OpenAPI), « le jeton n'est jamais stocké en clair »
(ADR 0014), « 500 auditeurs simultanés sous 10 ms » (`docs/performance`).

## Questions probables du jury

| Question                                       | Où est la réponse                                    |
| ---------------------------------------------- | ---------------------------------------------------- |
| Pourquoi une architecture hexagonale ?         | ADR 0002, `dependency-cruiser` dans la CI            |
| Comment testez-vous ?                          | ADR 0029, couverture par paquet, fuzzing             |
| Que se passe-t-il si un lien fuit ?            | ADR 0030, `docs/securite/owasp-api-top-10.md` (API4) |
| Combien d'utilisateurs supportez-vous ?        | `docs/performance/README.md`                         |
| Comment déployez-vous et sauvegardez-vous ?    | `docs/exploitation/README.md`                        |
| Que fait-on des données d'un compte supprimé ? | `docs/rgpd/README.md`                                |

## Plan de repli

| Panne                                      | Repli                                                                       |
| ------------------------------------------ | --------------------------------------------------------------------------- |
| L'import en direct traîne                  | Passer à un son déjà semé, revenir au morceau à la fin                      |
| Le worker ne convertit plus                | `docker compose … restart worker` ; sinon montrer « Minuit sur la Garonne » |
| La machine de démonstration ne démarre pas | Vidéo de secours de 5 minutes enregistrée lors de la dernière répétition    |
| Pas de vidéoprojecteur en 1080p            | Zoom du navigateur à 110 %, écrans prévus pour 1280 px                      |

## Suivi des répétitions

| Date | Durée | Ce qui a coincé | Correctif |
| ---- | ----- | --------------- | --------- |
|      |       |                 |           |
