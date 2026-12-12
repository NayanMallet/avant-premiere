# Préparation de l'audit croisé (journées 5 et 6)

Un pair audite Avant-première ; Nayan audite son projet. Ce document donne à
l'auditeur de quoi travailler en une demi-journée sans aide.

## Lancer le projet

```sh
cp .env.example .env
docker compose -f deploy/docker-compose.yml --env-file .env --profile app up --build
# application : http://localhost:8080 ; e-mails : http://localhost:8025
```

Comptes de démonstration : créés par le script de données de démo (M10) ; en
attendant, s'inscrire comme artiste, importer un son, créer un lien et
l'ouvrir dans une fenêtre privée (le proche).

## Périmètre

- Les 79 opérations V1 de `packages/contract/dist/openapi.yaml` (documentation
  HTML : `pnpm --filter @avant-premiere/contract build`).
- L'application web servie par l'image nginx (CSP, cookies).
- Hors périmètre : RustFS, PostgreSQL et Mailpit eux-mêmes ; les opérations V2.

## Ce qui est déjà fait (ne pas refaire)

- Revue OWASP API Top 10 2023 : [owasp-api-top-10.md](owasp-api-top-10.md).
- Fuzzing du contrat à chaque PR : `pnpm fuzz` (ADR 0029).
- Analyses : gitleaks, pnpm audit, osv-scanner, CodeQL, Trivy (workflow Sécurité).

## Pistes que l'auditeur peut creuser

1. BOLA entre deux artistes : créer A et B, tenter de lire ou modifier les
   sons, versions, liens, projets et sondages de A avec la session de B.
2. Un proche du lien 1 tente de lire les commentaires ou les écoutes du lien 2
   d'un même son.
3. Rejouer un lien de connexion, une confirmation d'e-mail, un vote.
4. Contourner la limite de nouveaux invités par lien (100 par heure).
5. Envoyer un fichier audio forgé (signature valide, contenu malveillant) :
   ffprobe et ffmpeg tournent dans le worker, sans réseau sortant.
6. CSRF : une écriture depuis une autre origine avec les cookies de la victime.

## Grille de restitution

Pour chaque constat : titre, risque OWASP, étapes pour reproduire, gravité
(échelle de [anomalies.md](../maintenance/anomalies.md)), preuve (requête et
réponse). Chaque constat devient une fiche A-xxx, corrigée avec un test qui
le reproduit, puis listée dans la section « Corrections » du CHANGELOG.
