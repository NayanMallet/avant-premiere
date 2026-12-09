# Architecture

Schémas C4 en Mermaid, rendus directement par GitHub. Ils évolueront avec les
jalons ; les composants de l'API et du worker arrivent à partir de M1.

## Niveau 1 · Contexte

```mermaid
flowchart LR
  artiste["Artiste<br/>(ordinateur)"]
  proche["Proche : invité ou auditeur<br/>(mobile)"]
  ap["Avant-première<br/>partage privé, écoutes,<br/>commentaires, votes, statistiques"]
  mail["Service d'e-mail<br/>(SMTP)"]
  artiste -- "importe, partage, décide" --> ap
  proche -- "écoute, commente, vote<br/>par lien privé" --> ap
  ap -- "liens de connexion,<br/>demandes de lien" --> mail
  mail -- "e-mails" --> artiste
  mail -- "e-mails" --> proche
```

## Niveau 2 · Conteneurs

```mermaid
flowchart TB
  navigateur["Navigateur"]
  subgraph ap["Avant-première"]
    web["Web<br/>Vue 3, Vite<br/>(apps/web)"]
    api["API REST<br/>Fastify, contrat OpenAPI 3.1<br/>(apps/api)"]
    worker["Worker<br/>pg-boss, ffmpeg, audiowaveform<br/>(apps/worker)"]
    pg[("PostgreSQL<br/>données + file de tâches")]
    s3[("Stockage objet S3<br/>bucket privé")]
  end
  smtp["SMTP<br/>(Mailpit en local)"]
  navigateur -- "HTTPS" --> web
  navigateur -- "HTTPS, JSON, cookies httpOnly" --> api
  navigateur -- "URL signées (5 min)" --> s3
  api -- "SQL (Drizzle)" --> pg
  api -- "dépôt audio en flux" --> s3
  api -- "tâches" --> pg
  worker -- "tâches, agrégats" --> pg
  worker -- "conversion, forme d'onde" --> s3
  api -- "e-mails" --> smtp
```

## Règle des dépendances

Décrite dans l'[ADR 0002](../adr/0002-architecture-hexagonale.md) et vérifiée
par dependency-cruiser (`pnpm archi`). `pnpm archi:graphe` régénère le graphe
des dépendances réelles dans `dependances.mmd`.
