# 0027. Supprimer un lien de partage le masque, sans effacer ses écoutes

- Statut : accepté
- Date : 2026-12-11
- Décideurs : Nayan

## Contexte et problème

Un lien désactivé (ligne 58), expiré ou épuisé reste dans la page Partages et
dans l'onglet Partages de son son, sans rien que l'artiste puisse en faire :
la liste s'allonge de liens morts. Nayan demande de pouvoir les supprimer. Le
contrat v1.1 n'a aucune opération pour cela.

Or chaque écoute, segment, commentaire et vote garde l'identifiant du partage
par lequel il est arrivé : les statistiques (écran 3), le classement du projet
(écran 2) et le retour du proche (écran 16) en dépendent. Et le proche qui
rouvre un vieux lien doit toujours lire « Nayan a désactivé ce lien » (410),
pas un 404 qui ferait croire à une erreur de saisie.

## Options envisagées

1. Effacer la ligne (`DELETE` physique, en cascade) : les écoutes et avis
   passés par le lien disparaissent des statistiques, et le lien répond 404.
2. Effacer la ligne mais détacher les écoutes (`partage_id` à null) : les
   chiffres restent, mais on perd l'origine des écoutes, le suivi de l'écran 16
   et le 410 du proche.
3. Suppression logique : une colonne `masque_le`, la ligne reste ; la liste de
   l'artiste l'écarte.
4. Un filtre « masquer les inactifs » côté écran, sans rien changer à l'API.

## Décision

Option 3, exposée par `DELETE /partages/{jeton}` (ligne 87, ajout v1.2) :

- seul un lien qui ne donne plus accès se supprime ; un lien valide répond
  `409 partage-encore-valide` (type déjà au catalogue) et se désactive d'abord,
  pour qu'une suppression ne coupe jamais l'accès d'un proche par surprise ;
- `204` ; ensuite le lien sort de `GET /partages` et répond
  `404 partage-inconnu` à son artiste (révocation, demandes), comme un jeton
  inconnu ;
- le proche qui l'ouvre reçoit le même 410 qu'avant ;
- le masquage est une écriture conditionnelle (`masque_le is null`) : deux
  suppressions simultanées n'en font qu'une ;
- l'export RGPD (ligne 17) garde les liens supprimés : ce sont encore des
  données de la personne.

L'option 4 aurait suffi à l'écran mais laisse la liste de l'API grossir sans
fin et ne répond pas à « supprimer ». Les options 1 et 2 cassent des chiffres
déjà montrés à l'artiste.

## Conséquences

- Positives : liste propre ; aucune statistique ne change après une
  suppression ; le proche garde un message clair ; un seul nouveau point
  d'entrée, sans nouveau type d'erreur.
- Négatives, et comment on les contient : la ligne reste en base (pas
  d'économie de place ; elle part avec le son, le projet ou le compte, par les
  cascades existantes) ; pas de corbeille pour annuler une suppression en V1 ;
  la table du contrat passe en v1.2 (ligne 87, écart M7e), à reporter dans la
  feuille.

## Liens

Lignes 56, 57, 58 et 87, écart M7e, ADR 0014, recette RM-15 et RM-16.
