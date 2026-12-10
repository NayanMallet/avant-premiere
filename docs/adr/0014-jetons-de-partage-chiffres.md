# 0014. Les jetons de partage : une empreinte pour retrouver, une copie chiffrée pour réafficher

- Statut : accepté
- Date : 2026-12-10
- Décideurs : Nayan

## Contexte et problème

Un lien de partage (`/p/{jeton}`) donne accès à un son inédit sans compte :
le jeton est un secret au même titre qu'un mot de passe. Pourtant l'artiste
doit pouvoir recopier ses liens depuis la liste de l'écran 4 (ligne 56 du
contrat), longtemps après leur création. Une fuite de la base ne doit pas
suffire à écouter les sons.

## Options envisagées

1. Le jeton en clair en base.
2. Seulement son empreinte SHA-256 : retrouvé, mais jamais réaffiché.
3. L'empreinte pour retrouver le partage, plus une copie chiffrée en
   AES-256-GCM avec une clé hors de la base, pour la réafficher.

## Décision

Option 3.

- Le jeton : 16 octets aléatoires (`crypto.randomBytes`), en base64url,
  22 caractères, soit 128 bits d'entropie.
- `empreinte_jeton` : SHA-256 du jeton, index unique. Chaque requête
  `/partages/{jeton}` cherche par empreinte, jamais par le jeton.
- `jeton_chiffre` : `v1.nonce.tag.chiffre` en base64url, nonce de 12 octets
  tiré à chaque chiffrement. La clé de 32 octets vient de
  `CLE_CHIFFREMENT_JETONS`. Le préfixe `v1` laisse la place à une rotation.
- En production, l'API refuse de démarrer sans cette clé. En développement
  et en test, une clé publique fixe est prise par défaut : aucune
  configuration n'est demandée pour lancer le projet.
- Le port `ChiffreurJetons` garde le core indépendant de `node:crypto`.

## Conséquences

- Positives : une copie de la base ne donne ni les liens ni l'accès ;
  l'artiste retrouve tous ses liens ; GCM détecte toute altération.
- Négatives : une clé de plus à garder et à sauvegarder ; perdue, les liens
  restent valides mais ne peuvent plus être réaffichés.

## Liens

- `packages/core/src/domain/partages/partage.ts`,
  `packages/infra/src/services/chiffreur-jetons.ts`, `apps/api/src/config.ts`,
  ADR 0007 (même principe d'empreinte pour les jetons d'invité).
