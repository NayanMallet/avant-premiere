# 0007. Les invités reconnus par un jeton d'appareil

- Statut : accepté
- Date : 2026-12-09
- Décideurs : Nayan

## Contexte et problème

Un proche écoute sans compte, depuis un lien de partage (R10). Il faut pourtant
compter ses écoutes, garder ses commentaires et vérifier « un vote par
personne ». Lui demander un e-mail ferait fuir la moitié des proches.

## Options envisagées

1. Identifier l'invité par son adresse IP ou une empreinte du navigateur.
2. Créer un invité et lui confier un jeton d'appareil aléatoire, en cookie.
3. Exiger un compte pour écouter.

## Décision

Option 2. `POST /invites` (ligne 21) crée un invité rattaché au partage par
lequel il arrive, et pose le cookie `invite` : 256 bits d'aléa, `HttpOnly`,
`Secure`, `SameSite=Lax`, un an. La base garde l'empreinte SHA-256. Un appareil
déjà reconnu garde son invité au lieu d'en créer un autre. Le prénom et le choix
de l'anonymat sont demandés, jamais présélectionnés ; l'anonymat n'est accepté
que si le partage l'autorise (422 sinon).

Le `jetonInvite` du corps de la ligne 1 désigne l'identifiant de l'invité
(`i_…`) et n'est pris en compte que s'il correspond au cookie présenté (Q8).

## Conséquences

- Positives : aucune donnée personnelle obligatoire ; « un vote par personne »
  devient vérifiable par appareil ; l'invité peut rattacher son historique à un
  compte plus tard.
- Négatives : un proche qui change d'appareil ou vide ses cookies devient un
  nouvel invité. Assumé : c'est la limite de tout accès sans compte.
- La création d'invités est limitée à 20 par minute et par adresse (OWASP API6).

## Liens

- Contrat, lignes 1, 21 et 22 ; règle R10 ; `packages/core/src/domain/invites/`.
