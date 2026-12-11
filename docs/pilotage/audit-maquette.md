# Audit maquette ou application (11 décembre 2026)

Chaque écran de la maquette a été rendu et comparé à l'application, avec un
jeu de données de démonstration : un artiste, six sons, un EP, un sondage, cinq
proches qui ont écouté et commenté. Ce document liste les écarts et leur
traitement. Il complète `ecarts-contrat-maquette.md`, qui consigne les choix
de contrat.

État : ✅ corrigé · 🟡 en cours · ⬜ à faire.

## Signalé par Nayan

| Écart                                                                             | État |
| --------------------------------------------------------------------------------- | ---- |
| La pochette n'apparaît que sur la page de modification d'un son                   | ✅   |
| La page d'écoute d'un lien (écran 1) et le projet partagé (écran 5) sans pochette | ✅   |
| Pas d'image pour un projet                                                        | ✅   |
| Pas de recadrage ni de zoom à l'import d'une image                                | ✅   |
| Écran Bibliothèque absent (Q11)                                                   | ✅   |
| Statistiques loin de la maquette                                                  | ✅   |
| Les liens désactivés ou expirés restent dans la liste (ligne 87, ADR 0027)        | ✅   |
| Page Sons : pas de forme d’onde sur les cartes de son                             | ✅   |
| Bloc profil du menu coupé en deux, sans la photo du profil                        | ✅   |
| Lien avant-premiere/a/… plus petit que les autres liens du profil                 | ✅   |
| Nom de l’artiste cliquable dans un partage, vers sa page publique (M7g)           | ✅   |

## Cadre commun du studio (tous les écrans ordinateur)

| Maquette                                                          | Application                                                | État |
| ----------------------------------------------------------------- | ---------------------------------------------------------- | ---- |
| Menu : Projets, Sons, Partages, Sondages, Statistiques            | menu de la maquette, entrées Partages et Statistiques      | ✅   |
| « Projets récents » sous le menu, avec pochette                   | deux derniers projets avec pochette                        | ✅   |
| Carte compte compacte (nom, Mon profil, réglages, thème)          | initiale, Mon profil, réglages, thème                      | ✅   |
| Menu latéral sur toute la hauteur                                 | toute la hauteur                                           | ✅   |
| Mini-lecteur en bas de page (son en cours, version, forme d'onde) | lecteur du studio (version, frise, ±10 s)                  | ✅   |
| Écran « Partages » : tous les liens de l'artiste                  | page Partages et « Créer un partage »                      | ✅   |
| Arrivée sur le tableau de bord du projet (pas d'accueil vide)     | /studio ouvre le dernier projet ; sinon trois premiers pas | ✅   |

## Par écran

| Écran                         | Écarts principaux                                                                                                                                                                                                                                                                                | État |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---- |
| 1 · Écoute invité             | pochette réelle ; nom du projet sous l'artiste ; description des versions                                                                                                                                                                                                                        | 🟡   |
| 2 · Tableau de bord du projet | boutons Importer, Nouveau sondage, Partager ✅ ; pochettes et lecture dans le classement ✅ ; barres d'écoute complète ✅ ; pastilles de décision ✅ ; tracklist ordonnable ✅ ; suggestion ✅ ; tendance sur 7 jours et sondages en cours dans les tuiles (non fait : pas de donnée au contrat) | ✅   |
| 3 · Statistiques du son       | pochette ; chiffres dans l'en-tête ; vraie forme d'onde colorée par réécoutes ; avatars des commentaires sur la frise ; sections ; courbe de rétention avec axes ; carte du pic avec « Écouter » ; liste des commentaires ; comparaison des versions avec lecture                                | ✅   |
| 5 · Projet partagé            | pochettes ✅ ; bandeau d’anonymat « Changer » ✅ ; nombre de commentaires par son ✅ ; carte du sondage ✅ ; mini-lecteur flottant ✅                                                                                                                                                            | ✅   |
| 6 · Sons                      | pochettes ✅ ; EP et albums dans la liste avec leurs sons ; regroupement par mois ; forme d'onde et pic ; chiffres (écoutes, commentaires, écoute complète) ; filtres Tout, Sons, EP, Albums                                                                                                     | ✅   |
| 9 · Modifier un son           | écran plein sans menu, barre du haut ✅ ; onglet Versions : écoute comparée, chiffres par version, principale en étoile ✅                                                                                                                                                                       | ✅   |
| 10 · Créer un EP              | pochette ✅ ; écran plein, bibliothèque à droite avec pochettes, recherche, filtres et lecture ✅ ; visibilité en cartes ✅ ; barre d’enregistrement en bas ✅                                                                                                                                   | ✅   |
| 11 · Profil                   | chiffres réservés à l’artiste ✅ ; « Partagé avec tes proches » ✅ ; vue « Léa, invitée » : « Partagé avec toi » ✅ ; sons publics écoutables ✅ (M7g)                                                                                                                                           | ✅   |
| 12 · Réglages                 | sommaire à gauche ; jauge de stockage en couleurs ; section « Bientôt »                                                                                                                                                                                                                          | ✅   |
| 14 · Sondages                 | son concerné et « résultats après le vote » ✅ ; date de clôture ; bouton Statistiques ✅                                                                                                                                                                                                        | 🟡   |
| 16 · Invité qui revient       | branché sur l'ouverture du lien (`suivi`, écart M7a) : bon retour, reprendre, garde tes sons, tes écoutes, voir tout le projet                                                                                                                                                                   | ✅   |

Les écrans 4, 7, 8, 13, 15 et 15 bis sont alignés depuis la PR 9.
