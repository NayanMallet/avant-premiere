# 0028. La page d'un artiste vue par un invité, et ses sons publics écoutables

- Statut : accepté
- Date : 2026-12-11
- Décideurs : Nayan

## Contexte et problème

Nayan veut qu'un proche qui reçoit un lien puisse cliquer sur le nom de
l'artiste et ouvrir sa page publique (écran 11), comme sur une plateforme
d'écoute, pour y écouter les sons déjà publiés. La maquette prévoit aussi une
vue « Léa, invitée » de cette page : un bloc « Partagé avec toi » qui ramène
au lien.

Le contrat v1.1 accepte `?jeton=` sur la ligne 23 (« voir comme un invité »)
mais ne dit pas ce que la réponse contient ; en V1 le paramètre était sans
effet (écart M6i). Et `SonPublic` (ligne 24) n'a aucune URL audio : un son
public se voit sur la page, mais ne s'écoute pas.

## Options envisagées

1. Lier le nom de l'artiste à sa page sans rien changer au contrat : la page
   reste celle d'un visiteur, les sons publics restent muets.
2. Garder côté navigateur la liste des liens ouverts et la montrer sur la page
   de l'artiste : rien à changer à l'API, mais la liste vit dans un seul
   navigateur et ne sait pas si un lien a été coupé.
3. Donner un sens à `?jeton=` : la réponse porte `partageAvecToi` (titre,
   pochette, dates du lien), seulement si ce jeton est un lien de cet artiste
   encore ouvert. Ajouter `ecouteUrl` (URL signée de la version principale) à
   chaque son public.

## Décision

Option 3 (écart M7g, table v1.2) :

- `Artiste.partageAvecToi` est facultatif : absent sans jeton ; `null` quand le
  jeton est inconnu, d'un autre artiste, désactivé, expiré ou épuisé, sans dire
  lequel (un jeton ne révèle rien d'un autre artiste) ; sinon le son ou le
  projet que le lien ouvre. La réponse passe alors en `private, no-store`.
- Le jeton voyage de la page du partage à celle de l'artiste dans l'état de
  l'historique du navigateur, jamais dans l'adresse : elle peut fuir par
  l'en-tête Referer ou une copie.
- `SonPublic.ecouteUrl` est obligatoire et nullable : URL signée de 5 minutes
  du fichier d'écoute de la version principale. Un son public s'écoute depuis
  la page sans écoute comptée : il est public, les statistiques ne mesurent
  que les inédits partagés.

L'option 1 ne répond pas à « écouter les sons publics ». L'option 2 montre des
liens coupés depuis.

## Conséquences

- Positives : le proche passe du lien à l'artiste et revient en un clic ; la
  page publique devient une vraie vitrine ; aucun nouveau point d'entrée.
- Négatives, et comment on les contient : une lecture de la page avec jeton
  coûte une recherche par empreinte et une lecture du son ou du projet
  (indexées) ; les écoutes de sons publics ne sont pas comptées (à revoir si
  l'artiste veut des statistiques publiques) ; la vue invitée se perd au
  rechargement de la page (l'état de l'historique est gardé par le navigateur,
  mais pas une adresse partagée).

## Liens

Lignes 23 et 24, écarts M6i et M7g, ADR 0014, recette RM-18 à RM-20.
