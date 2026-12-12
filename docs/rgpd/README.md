# RGPD : registre simplifié, durées de conservation, droits

Responsable du traitement : l'éditeur d'Avant-première (projet de Nayan).
Hébergement visé : Union européenne (choix arrêté au déploiement, M10).

## Registre des traitements

| Traitement              | Personnes           | Données                                                                  | Base légale                              | Finalité                               |
| ----------------------- | ------------------- | ------------------------------------------------------------------------ | ---------------------------------------- | -------------------------------------- |
| Comptes et sessions     | Artistes, auditeurs | E-mail, prénom, empreinte du mot de passe, langue, sessions (empreintes) | Contrat (CGU)                            | Se connecter, gérer son compte         |
| Profil public           | Artistes            | Nom de scène, bio, photo, bannière, liens, ville                         | Contrat                                  | Page publique de l'artiste             |
| Sons et versions        | Artistes            | Fichiers audio, pochettes, métadonnées                                   | Contrat                                  | Partager des inédits                   |
| Partages                | Artistes            | Réglages du lien, empreinte et copie chiffrée du jeton                   | Contrat                                  | Ouvrir l'écoute à des proches          |
| Invités                 | Proches sans compte | Empreinte du jeton d'appareil, prénom facultatif ou anonymat             | Intérêt légitime (un vote par personne)  | Reconnaître un proche sur son appareil |
| Écoutes et statistiques | Proches             | Passages écoutés (segments), version, reprise                            | Intérêt légitime de l'artiste            | Statistiques d'écoute de ses inédits   |
| Avis                    | Proches, artistes   | Commentaires horodatés, votes                                            | Consentement (acte volontaire)           | Recueillir l'avis des proches          |
| Exports                 | Comptes             | Archive ZIP de leurs données                                             | Obligation légale (portabilité, art. 20) | Droit à la portabilité                 |
| Journaux techniques     | Tous                | Adresse IP pseudonymisée, méthode, URL sans jeton                        | Intérêt légitime (sécurité)              | Enquêter sur un abus ou une panne      |

Aucune donnée n'est vendue ni transmise à un tiers ; sous-traitants : hébergeur,
stockage S3, envoi d'e-mails (à nommer au déploiement).

Polices : à chaque visite, le navigateur télécharge Clash Display et Satoshi
depuis Fontshare (`api.fontshare.com`, `cdn.fontshare.com`, service d'Indian
Type Foundry). Fontshare reçoit donc l'adresse IP du visiteur et l'en-tête
`User-Agent`, comme pour tout fichier servi par un tiers ; aucune donnée de
compte ni cookie d'Avant-première ne lui est envoyé (`Referrer-Policy:
no-referrer`). Base légale : intérêt légitime (affichage de l'interface). À
mentionner dans la politique de confidentialité. Pour supprimer ce transfert,
les polices peuvent être auto-hébergées sans toucher aux écrans (ADR 0033).

## Minimisation et protection par défaut

- Un invité n'a ni e-mail ni mot de passe ; le prénom est facultatif, l'anonymat
  possible si le lien l'autorise (R15), jamais présélectionné.
- Un partage est privé, sans téléchargement, avec avis à l'aveugle par défaut.
- Les adresses IP ne sont jamais écrites en base : les limites de débit les
  gardent en mémoire une minute ; les journaux les tronquent (IPv4 sans dernier
  octet, IPv6 en /48) et ne contiennent ni jeton, ni cookie, ni valeur SQL.
- Les jetons (session, lien, appareil, partage) sont stockés en empreinte SHA-256.

## Durées de conservation

| Donnée                                   | Durée                                                                    | Mécanisme                                     | Preuve                                                                 |
| ---------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------- | ---------------------------------------------------------------------- |
| Session                                  | 30 jours glissants, puis effacée                                         | Tâche `effacer-jetons-perimes` (3 h 57 UTC)   | `core/sessions/effacer-jetons-perimes.test.ts`, `infra/depots.test.ts` |
| Lien de connexion, confirmation d'e-mail | 15 minutes, puis effacé la nuit suivante                                 | Même tâche                                    | Mêmes tests                                                            |
| Archive d'export                         | 7 jours                                                                  | Tâche `effacer-exports-expires`               | `core/exports/exports.test.ts`                                         |
| Compte supprimé                          | 30 jours annulables, puis effacé avec ses sons, fichiers, partages, avis | Tâche `effacer-comptes-echus` (R17, ADR 0022) | `core/comptes/suppression.test.ts`, `api/securite-compte.test.ts`      |
| Invités, écoutes, avis d'un lien         | Tant que le son ou le compte de l'artiste existe                         | Suppression en cascade                        | `infra/partages.test.ts`                                               |
| Journaux techniques                      | 30 jours au plus                                                         | Rotation des journaux Docker                  | `docs/exploitation/README.md` § 5                                      |
| Sauvegardes (base et stockage)           | 30 jours au plus : une donnée effacée en sort à la rotation              | 7 quotidiennes, 4 hebdomadaires               | `docs/exploitation/README.md` § 7                                      |

Écart au brief : les segments bruts d'écoute ne sont pas agrégés puis effacés ;
les statistiques sont recalculées depuis les passages à chaque lecture
(ADR 0018). Ils ne contiennent ni IP ni donnée d'identité au-delà de l'invité ;
une agrégation après la sortie du son est envisagée en V2.

## Droits des personnes

| Droit               | Comment                                                                             | Ligne du contrat |
| ------------------- | ----------------------------------------------------------------------------------- | ---------------- |
| Accès, portabilité  | Export ZIP depuis Réglages, prêt par e-mail, 7 jours                                | 17, 18           |
| Rectification       | Profil, prénom, e-mail (confirmé par lien), préférences                             | 7, 9, 10, 26     |
| Effacement          | Suppression du compte, effective à J+30, annulable ; les liens sont coupés aussitôt | 19, 20           |
| Opposition (invité) | Effacer ses cookies ; l'artiste peut supprimer un lien et ses accès                 | 87               |
