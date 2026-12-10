# 0006. Des sessions en base plutôt que des JWT

- Statut : accepté
- Date : 2026-12-09
- Décideurs : Nayan

## Contexte et problème

Le contrat (lignes 2 à 6) prévoit l'ouverture et la fermeture d'une session,
un lien de connexion par e-mail et un compte courant. Une déconnexion doit
couper l'accès tout de suite, et une suppression de compte (R18) doit fermer
toutes ses sessions. Le front et l'API partagent une seule origine.

## Options envisagées

1. JWT signé, porté dans l'en-tête `Authorization` ou dans un cookie.
2. Session en base : un jeton aléatoire opaque dans un cookie, son empreinte en base.

## Décision

Option 2. Un jeton de 256 bits (`OCTETS_JETON_SESSION`) est posé dans le cookie
`session` (`HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`). La base ne garde que
son empreinte SHA-256 : une fuite de la table ne donne aucun jeton utilisable.
La session dure 30 jours et glisse au plus une fois par jour, ce qui évite une
écriture à chaque requête. La fermeture supprime la ligne : la révocation est
immédiate. Le lien de connexion suit le même schéma : 256 bits, 15 minutes,
usage unique.

Contre la CSRF, `SameSite=Lax` s'ajoute à la vérification de l'en-tête `Origin`
sur toute requête qui modifie des données (403 `acces-refuse` si l'origine
n'est pas dans `API_ORIGINES_AUTORISEES`).

## Conséquences

- Positives : révocation immédiate ; aucun secret de signature à faire tourner ;
  le JavaScript de la page ne voit jamais le jeton (XSS moins grave).
- Négatives : une lecture en base par requête authentifiée. Index unique sur
  l'empreinte ; un cache viendra si les mesures le demandent.
- Le front ne peut pas savoir seul s'il est connecté : il demande
  `GET /comptes/moi` (401 sinon), ce que fait la garde du routeur.

## Liens

- Contrat, lignes 2 à 6 ; `packages/core/src/domain/sessions/` ;
  `apps/api/src/http/cookies.ts`, `apps/api/src/http/securite.ts`.
- OWASP ASVS 5.0, chapitre V7 (gestion des sessions).
