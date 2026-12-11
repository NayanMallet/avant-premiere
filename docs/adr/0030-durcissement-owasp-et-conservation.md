# 0030. Durcissement après la revue OWASP : limite par lien, journaux pseudonymisés, purge des jetons

- Statut : accepté
- Date : 2026-12-11
- Décideurs : Nayan

## Contexte et problème

La revue OWASP API Top 10 2023 du jalon M8
(`docs/securite/owasp-api-top-10.md`) et la relecture RGPD ont relevé quatre
manques :

1. Bourrage de votes (API6) : un lien bornait les invités par adresse IP
   (20 par minute), pas au total. Depuis plusieurs adresses, on pouvait créer
   des centaines d'invités et autant de votes.
2. Journaux (RGPD, écart M1h) : pino écrivait l'adresse IP complète, l'URL avec
   le jeton du partage, et une erreur SQL de Drizzle recopiait les valeurs de
   la requête (e-mails, titres).
3. Durées de conservation : une session expirée n'était effacée que si son
   cookie revenait ; liens de connexion et confirmations restaient en base.
4. Consommation (API4) : Fastify ne borne pas le temps de réception d'une
   requête.

## Options envisagées

Pour le bourrage : un captcha à l'arrivée (friction pour un proche, service
tiers) ; un compte obligatoire pour voter (contraire au produit) ; une limite
de nouveaux invités par lien sur une heure glissante.

Pour les journaux : ne plus journaliser les requêtes (on perd l'enquête sur un
abus) ; hacher l'IP (réversible par force brute sur IPv4) ; la tronquer.

## Décision

- **100 nouveaux invités par lien et par heure glissante** ; au-delà, 429
  `trop-de-requetes` avec `Retry-After: 900`. Un appareil déjà reconnu revient
  toujours. Index `(partage_id, cree_le)` (migration 0011). Cent personnes en
  une heure couvrent une famille ou une salle ; un bourrage plus lent reste
  visible dans les statistiques de l'artiste.
- **Journaux pseudonymisés** : IPv4 sans son dernier octet, IPv6 réduite au
  /48 ; jetons masqués dans les chemins (`/partages/***`, `/sessions/liens/***`,
  `/confirmations-email/***`) et dans `?jeton=` ; valeurs SQL retirées des
  erreurs, dans l'API comme dans le worker ; plus d'en-têtes journalisés.
- **Tâche de nuit `effacer-jetons-perimes`** : sessions, liens de connexion
  et confirmations expirés.
- **5 minutes** au plus pour recevoir une requête : un fichier de 200 Mo
  passe à 6 Mbit/s.

## Conséquences

- Positives : les quatre manques sont fermés et testés ; le registre RGPD
  (`docs/rgpd/README.md`) peut annoncer des durées réelles.
- Négatives, et comment on les contient : un événement qui partage un même
  lien à plus de 100 personnes en une heure verra des 429 ; l'artiste peut
  créer plusieurs liens. Une IP tronquée ne distingue plus deux voisins d'un
  même /24 : suffisant pour repérer un abus, pas pour l'attribuer.

## Liens

OWASP API6 et API4, écart M1h, fiches A-014 ; recette RS-01 à RS-06.
