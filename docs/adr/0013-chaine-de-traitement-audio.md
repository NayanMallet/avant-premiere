# 0013. La chaîne de traitement audio : ffprobe, ffmpeg et une forme d'onde calculée en Node

- Statut : accepté
- Date : 2026-12-10
- Décideurs : Nayan

## Contexte et problème

Un import doit être contrôlé tout de suite (format, durée, règles R5 et R7),
puis converti en copie d'écoute et accompagné d'une forme d'onde pour le
lecteur. Le brief cite `ffprobe`, `ffmpeg` et `audiowaveform`. Ce dernier
n'est pas empaqueté dans Alpine ni dans Debian stable : il faudrait le
compiler dans l'image (Boost, libsndfile, libgd), soit plusieurs minutes de
build et des centaines de Mo de dépendances.

## Options envisagées

1. audiowaveform compilé dans l'image du worker.
2. Le filtre `showwavespic` de ffmpeg (une image, pas des données).
3. ffmpeg décode en PCM 16 bits mono à 8 kHz, et une fonction pure du core
   calcule les pics au format JSON v2 d'audiowaveform.

## Décision

Option 3, en trois temps :

1. **À l'import, dans l'API** : le type de fichier est reconnu par sa
   signature binaire (WAV, AIFF, FLAC, MP3), jamais par l'extension ni le
   `Content-Type` seul ; `ffprobe` lit la durée (15 s au plus) ; R5 compare
   cette durée à celle de la version principale (tolérance 1 s). Un refus
   coûte un seul passage sur le fichier, avant tout dépôt.
2. **Tâche `traiter-audio`, dans le worker** : `ffmpeg` produit une copie
   AAC 256 kb/s en M4A `faststart`, sans normalisation ni traitement du mix ;
   la version passe à `pret`.
3. **Tâche `generer-forme-onde`** : `calculerFormeOnde` (core, sans
   dépendance) donne 50 points par seconde, valeurs min/max sur 8 bits, au
   format lu par peaks.js et wavesurfer.

## Conséquences

- Positives : image du worker légère (ffmpeg seul) ; la forme d'onde est
  testée unitairement, sans binaire ; le format reste celui
  d'audiowaveform, qu'on pourra brancher plus tard sans toucher au front.
- Négatives : décoder un long morceau en PCM tient en mémoire environ
  16 Ko par seconde (moins de 10 Mo pour 10 minutes), acceptable ; la
  précision est moindre qu'audiowaveform à fort zoom.

## Liens

- `packages/core/src/domain/audio/forme-onde.ts`, `packages/core/src/domain/fichiers/signatures.ts`,
  `packages/infra/src/services/audio-ffmpeg.ts`, ADR 0011.
