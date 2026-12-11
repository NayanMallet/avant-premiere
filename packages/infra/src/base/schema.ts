import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date as jour,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import type {
  LienExterne,
  Passage,
  Preferences,
  PreferencesNotifications,
  Section,
} from "@avant-premiere/core";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

/** Toutes les dates sont stockées avec fuseau (timestamptz). */
const date = () => timestamp({ withTimezone: true, mode: "date" });

export const comptes = pgTable(
  "comptes",
  {
    id: text().primaryKey(),
    /** Normalisée en minuscules par l'objet valeur Email : l'unicité suffit. */
    email: text().notNull().unique("comptes_email_unique"),
    prenom: text().notNull(),
    role: text({ enum: ["artiste", "auditeur"] }).notNull(),
    langue: text({ enum: ["fr", "en", "es"] }).notNull(),
    motDePasseHache: text(),
    creeLe: date().notNull(),
    suppressionPrevueLe: date(),
  },
  (table) => [
    check("comptes_role_valide", sql`${table.role} in ('artiste', 'auditeur')`),
    check("comptes_langue_valide", sql`${table.langue} in ('fr', 'en', 'es')`),
    check(
      "comptes_mot_de_passe_selon_role",
      sql`(${table.role} = 'artiste') = (${table.motDePasseHache} is not null)`,
    ),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text().primaryKey(),
    compteId: text()
      .notNull()
      .references(() => comptes.id, { onDelete: "cascade" }),
    /** SHA-256 du jeton : le jeton lui-même ne vit que dans le cookie. */
    empreinteJeton: text().notNull().unique("sessions_empreinte_jeton_unique"),
    creeLe: date().notNull(),
    expireLe: date().notNull(),
  },
  (table) => [index("sessions_compte_id_index").on(table.compteId)],
);

export const liensConnexion = pgTable(
  "liens_connexion",
  {
    empreinteJeton: text().primaryKey(),
    compteId: text()
      .notNull()
      .references(() => comptes.id, { onDelete: "cascade" }),
    creeLe: date().notNull(),
    expireLe: date().notNull(),
    utiliseLe: date(),
  },
  (table) => [index("liens_connexion_compte_id_index").on(table.compteId)],
);

/** Lignes 9 et 10 : la nouvelle adresse attend l'ouverture de son lien (R18). */
export const confirmationsEmail = pgTable(
  "confirmations_email",
  {
    empreinteJeton: text().primaryKey(),
    compteId: text()
      .notNull()
      .references(() => comptes.id, { onDelete: "cascade" }),
    nouvelEmail: text().notNull(),
    creeLe: date().notNull(),
    expireLe: date().notNull(),
    utiliseLe: date(),
  },
  (table) => [index("confirmations_email_compte_id_index").on(table.compteId)],
);

const TYPES_CIBLE = ["son", "projet", "sondage"] as const;

/**
 * Partages (lignes 55 à 60). Le jeton n'est jamais stocké en clair : son
 * empreinte SHA-256 sert à le retrouver, sa copie chiffrée (AES-256-GCM) à le
 * remontrer à l'artiste (ADR 0014).
 */
export const partages = pgTable(
  "partages",
  {
    id: text().primaryKey(),
    artisteId: text()
      .notNull()
      .references(() => comptes.id, { onDelete: "cascade" }),
    empreinteJeton: text().notNull().unique("partages_empreinte_jeton_unique"),
    jetonChiffre: text().notNull(),
    cibleType: text({ enum: TYPES_CIBLE }).notNull(),
    /** Supprimer un son supprime ses partages (ligne 33). */
    sonId: text().references(() => sons.id, { onDelete: "cascade" }),
    /** Supprimer un projet supprime ses partages (ligne 47) ; ses sons restent. */
    projetId: text().references((): AnyPgColumn => projets.id, { onDelete: "cascade" }),
    /** Le sondage proposé avec le son (M4) ; le retirer laisse le partage vivant. */
    sondageId: text().references(() => sondages.id, { onDelete: "set null" }),
    expireLe: date(),
    revoqueLe: date(),
    motifRevocation: text(),
    /**
     * Lien retiré de la liste par l'artiste (ligne 87, ADR 0027). Suppression
     * logique : ses écoutes, commentaires et votes restent dans les statistiques.
     */
    masqueLe: date(),
    ecoutesMax: integer(),
    ecoutesUtilisees: integer().notNull().default(0),
    commentairesAutorises: boolean().notNull(),
    anonymatAutorise: boolean().notNull().default(false),
    aveugle: boolean().notNull(),
    creeLe: date().notNull(),
  },
  (table) => [
    index("partages_artiste_id_cree_le_index").on(table.artisteId, table.creeLe),
    index("partages_son_id_index").on(table.sonId),
    index("partages_projet_id_index").on(table.projetId),
    check("partages_cible_type_valide", sql`${table.cibleType} in ('son', 'projet', 'sondage')`),
    check(
      "partages_son_si_cible_son",
      sql`${table.cibleType} <> 'son' or ${table.sonId} is not null`,
    ),
    check(
      "partages_projet_si_cible_projet",
      sql`${table.cibleType} <> 'projet' or ${table.projetId} is not null`,
    ),
    check(
      "partages_ecoutes_bornees",
      sql`${table.ecoutesMax} is null or ${table.ecoutesUtilisees} <= ${table.ecoutesMax}`,
    ),
  ],
);

/** « Demander un nouveau lien » (ligne 59) : supprimées avec leur partage. */
export const demandesLien = pgTable(
  "demandes_lien",
  {
    id: text().primaryKey(),
    partageId: text()
      .notNull()
      .references(() => partages.id, { onDelete: "cascade" }),
    prenom: text().notNull(),
    email: text().notNull(),
    demandeeLe: date().notNull(),
  },
  (table) => [index("demandes_lien_partage_id_index").on(table.partageId, table.demandeeLe)],
);

export const invites = pgTable(
  "invites",
  {
    id: text().primaryKey(),
    empreinteJeton: text().notNull().unique("invites_empreinte_jeton_unique"),
    partageId: text()
      .notNull()
      .references(() => partages.id, { onDelete: "cascade" }),
    prenom: text(),
    anonyme: boolean(),
    compteId: text().references(() => comptes.id, { onDelete: "set null" }),
    creeLe: date().notNull(),
  },
  (table) => [
    index("invites_compte_id_index").on(table.compteId),
    // Nouveaux invités d'un partage sur l'heure écoulée (limite d'OWASP API6).
    index("invites_partage_id_cree_le_index").on(table.partageId, table.creeLe),
  ],
);

/** Profil public d'un artiste (écran 11) : créé avec le compte, complété en M6. */
export const artistes = pgTable("artistes", {
  compteId: text()
    .primaryKey()
    .references(() => comptes.id, { onDelete: "cascade" }),
  slug: text().notNull().unique("artistes_slug_unique"),
  nomScene: text().notNull(),
  creeLe: date().notNull(),
  // Écran 11 (lignes 26 à 28) : complété après l'inscription.
  ville: text(),
  genres: text().array().notNull().default([]),
  bio: text(),
  liens: jsonb().$type<readonly LienExterne[]>().notNull().default([]),
  photoCle: text(),
  banniereCle: text(),
});

/**
 * Préférences d'un compte (lignes 11 à 14), en JSON : elles se lisent et
 * s'écrivent toujours en entier, et le cœur les valide avant. Une colonne
 * vide : valeurs par défaut.
 */
export const preferences = pgTable("preferences", {
  compteId: text()
    .primaryKey()
    .references(() => comptes.id, { onDelete: "cascade" }),
  preferences: jsonb().$type<Preferences>(),
  notifications: jsonb().$type<PreferencesNotifications>(),
});

/**
 * Exports de données (lignes 17 et 18). Un seul export en préparation par
 * compte : l'index unique partiel tranche aussi deux demandes simultanées.
 */
export const exports = pgTable(
  "exports",
  {
    id: text().primaryKey(),
    compteId: text()
      .notNull()
      .references(() => comptes.id, { onDelete: "cascade" }),
    demandeLe: date().notNull(),
    preteLe: date(),
    expireLe: date(),
  },
  (table) => [
    index("exports_compte_id_index").on(table.compteId),
    uniqueIndex("exports_un_en_preparation")
      .on(table.compteId)
      .where(sql`${table.preteLe} is null`),
  ],
);

const VISIBILITES = ["privee", "publique", "programmee"] as const;
const STATUTS = ["attente_audio", "en_traitement", "pret", "echec"] as const;

export const sons = pgTable(
  "sons",
  {
    id: text().primaryKey(),
    artisteId: text()
      .notNull()
      .references(() => comptes.id, { onDelete: "cascade" }),
    titre: text().notNull(),
    visibilite: text({ enum: VISIBILITES }).notNull(),
    publieLe: date(),
    slug: text(),
    genre: text(),
    tags: text()
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    description: text(),
    artistes: text()
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    sections: jsonb().$type<readonly Section[]>().notNull().default([]),
    commentairesAutorises: boolean().notNull(),
    votesAutorises: boolean().notNull(),
    telechargementAutorise: boolean().notNull(),
    tempo: integer(),
    tonalite: text(),
    enregistreLe: jour({ mode: "string" }),
    credits: text(),
    paroles: text(),
    pochetteCle: text(),
    /** Pas de clé étrangère : la version et son son se créent dans la même transaction. */
    versionPrincipaleId: text().notNull(),
    creeLe: date().notNull(),
  },
  (table) => [
    index("sons_artiste_id_cree_le_index").on(table.artisteId, table.creeLe),
    unique("sons_artiste_slug_unique").on(table.artisteId, table.slug),
    check(
      "sons_visibilite_valide",
      sql`${table.visibilite} in ('privee', 'publique', 'programmee')`,
    ),
    check("sons_slug_si_public", sql`${table.slug} is null or ${table.visibilite} <> 'privee'`),
    check(
      "sons_date_si_programme",
      sql`${table.visibilite} <> 'programmee' or ${table.publieLe} is not null`,
    ),
  ],
);

export const versions = pgTable(
  "versions",
  {
    id: text().primaryKey(),
    sonId: text()
      .notNull()
      .references(() => sons.id, { onDelete: "cascade" }),
    libelle: text().notNull(),
    position: integer().notNull(),
    statut: text({ enum: STATUTS }).notNull(),
    dureeMs: integer(),
    cleOriginal: text(),
    cleEcoute: text(),
    cleFormeOnde: text(),
    messageEchec: text(),
    ecouteeLe: date(),
    ajouteeLe: date().notNull(),
  },
  (table) => [
    index("versions_son_id_index").on(table.sonId),
    check(
      "versions_statut_valide",
      sql`${table.statut} in ('attente_audio', 'en_traitement', 'pret', 'echec')`,
    ),
    check("versions_duree_positive", sql`${table.dureeMs} is null or ${table.dureeMs} >= 0`),
  ],
);

/**
 * Écoutes (ligne 61) : ouvertes par un compte ou par un invité, jamais les
 * deux. La version jouée n'a pas de clé étrangère : supprimer une version ne
 * doit pas effacer les écoutes qui l'ont entendue (statistiques, M5).
 */
export const ecoutes = pgTable(
  "ecoutes",
  {
    id: text().primaryKey(),
    sonId: text()
      .notNull()
      .references(() => sons.id, { onDelete: "cascade" }),
    versionId: text().notNull(),
    partageId: text()
      .notNull()
      .references(() => partages.id, { onDelete: "cascade" }),
    compteId: text().references(() => comptes.id, { onDelete: "cascade" }),
    inviteId: text().references(() => invites.id, { onDelete: "cascade" }),
    positionMs: integer().notNull().default(0),
    segmentSuivant: integer().notNull().default(1),
    ouverteLe: date().notNull(),
  },
  (table) => [
    index("ecoutes_son_id_index").on(table.sonId),
    index("ecoutes_partage_id_index").on(table.partageId),
    // Bibliothèque (ligne 16), suivi du proche (écran 16) et effacement en cascade
    // d'un compte ou d'un invité : sans index, un parcours complet des écoutes (M9).
    index("ecoutes_compte_id_index").on(table.compteId),
    index("ecoutes_invite_id_index").on(table.inviteId),
    check("ecoutes_une_identite", sql`num_nonnulls(${table.compteId}, ${table.inviteId}) = 1`),
    check("ecoutes_position_positive", sql`${table.positionMs} >= 0`),
  ],
);

/** Segments d'écoute (ligne 64) : la clé (écoute, numéro) rend le PUT idempotent (R13). */
export const segmentsEcoute = pgTable(
  "segments_ecoute",
  {
    ecouteId: text()
      .notNull()
      .references(() => ecoutes.id, { onDelete: "cascade" }),
    numero: integer().notNull(),
    versionId: text().notNull(),
    passages: jsonb().$type<readonly Passage[]>().notNull(),
    positionMs: integer().notNull(),
    recuLe: date().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.ecouteId, table.numero] }),
    check("segments_ecoute_numero_positif", sql`${table.numero} >= 1`),
  ],
);

const VISIBILITES_RESULTATS = ["artiste", "apres_vote"] as const;

/** Sondages (écran 14) : supprimés avec le compte de l'artiste. */
export const sondages = pgTable(
  "sondages",
  {
    id: text().primaryKey(),
    artisteId: text()
      .notNull()
      .references(() => comptes.id, { onDelete: "cascade" }),
    question: text().notNull(),
    aveugle: boolean().notNull(),
    clotureLe: date(),
    closLe: date(),
    resultatsVisibles: text({ enum: VISIBILITES_RESULTATS }).notNull(),
    creeLe: date().notNull(),
  },
  (table) => [
    index("sondages_artiste_id_cree_le_index").on(table.artisteId, table.creeLe),
    check(
      "sondages_resultats_visibles_valide",
      sql`${table.resultatsVisibles} in ('artiste', 'apres_vote')`,
    ),
  ],
);

/**
 * Options d'un sondage : une version, ou un extrait d'un son. Comme pour les
 * écoutes, pas de clé étrangère vers la version ou le son : un sondage clos
 * garde ses résultats même si un mix est retiré ensuite.
 */
export const optionsSondage = pgTable(
  "options_sondage",
  {
    id: text().primaryKey(),
    sondageId: text()
      .notNull()
      .references(() => sondages.id, { onDelete: "cascade" }),
    position: integer().notNull(),
    libelle: text().notNull(),
    versionId: text(),
    sonId: text(),
    debutMs: integer(),
    finMs: integer(),
  },
  (table) => [
    unique("options_sondage_position_unique").on(table.sondageId, table.position),
    check(
      "options_sondage_cible_valide",
      sql`(${table.versionId} is not null and ${table.sonId} is null)
        or (${table.versionId} is null and ${table.sonId} is not null
          and ${table.debutMs} >= 0 and ${table.finMs} > ${table.debutMs})`,
    ),
  ],
);

/**
 * Votes (R1) : un seul par compte, ou par invité, et par sondage. Deux index
 * uniques partiels plutôt qu'une vérification préalable.
 */
export const votes = pgTable(
  "votes",
  {
    sondageId: text()
      .notNull()
      .references(() => sondages.id, { onDelete: "cascade" }),
    optionId: text()
      .notNull()
      .references(() => optionsSondage.id, { onDelete: "cascade" }),
    compteId: text().references(() => comptes.id, { onDelete: "cascade" }),
    inviteId: text().references(() => invites.id, { onDelete: "cascade" }),
    voteLe: date().notNull(),
  },
  (table) => [
    uniqueIndex("votes_un_par_compte")
      .on(table.sondageId, table.compteId)
      .where(sql`${table.compteId} is not null`),
    uniqueIndex("votes_un_par_invite")
      .on(table.sondageId, table.inviteId)
      .where(sql`${table.inviteId} is not null`),
    check("votes_une_identite", sql`num_nonnulls(${table.compteId}, ${table.inviteId}) = 1`),
  ],
);

/**
 * Commentaires horodatés (ligne 65). L'auteur affiché est figé à l'écriture ;
 * la version n'a pas de clé étrangère, comme pour les écoutes.
 */
export const commentaires = pgTable(
  "commentaires",
  {
    id: text().primaryKey(),
    sonId: text()
      .notNull()
      .references(() => sons.id, { onDelete: "cascade" }),
    versionId: text().notNull(),
    partageId: text().references(() => partages.id, { onDelete: "cascade" }),
    compteId: text().references(() => comptes.id, { onDelete: "cascade" }),
    inviteId: text().references(() => invites.id, { onDelete: "cascade" }),
    auteurPrenom: text(),
    auteurAnonyme: boolean().notNull(),
    positionMs: integer().notNull(),
    texte: text().notNull(),
    creeLe: date().notNull(),
  },
  (table) => [
    index("commentaires_son_id_position_index").on(table.sonId, table.positionMs, table.id),
    check("commentaires_une_identite", sql`num_nonnulls(${table.compteId}, ${table.inviteId}) = 1`),
    check("commentaires_position_positive", sql`${table.positionMs} >= 0`),
    check(
      "commentaires_anonyme_sans_prenom",
      sql`not ${table.auteurAnonyme} or ${table.auteurPrenom} is null`,
    ),
  ],
);

const TYPES_PROJET = ["ep", "album"] as const;
const DECISIONS = ["candidat", "retenu", "ecarte"] as const;

/** Projets (écran 10) : un EP ou un album ; `valide_le` non nul verrouille la tracklist (R8). */
export const projets = pgTable(
  "projets",
  {
    id: text().primaryKey(),
    artisteId: text()
      .notNull()
      .references(() => comptes.id, { onDelete: "cascade" }),
    titre: text().notNull(),
    type: text({ enum: TYPES_PROJET }).notNull(),
    sortiePrevueLe: jour({ mode: "string" }),
    genre: text(),
    description: text(),
    visibilite: text({ enum: VISIBILITES }).notNull(),
    placesVisees: integer(),
    pochetteCle: text(),
    valideLe: date(),
    creeLe: date().notNull(),
  },
  (table) => [
    index("projets_artiste_id_cree_le_index").on(table.artisteId, table.creeLe),
    check("projets_type_valide", sql`${table.type} in ('ep', 'album')`),
    check(
      "projets_visibilite_valide",
      sql`${table.visibilite} in ('privee', 'publique', 'programmee')`,
    ),
    check(
      "projets_date_si_programme",
      sql`${table.visibilite} <> 'programmee' or ${table.sortiePrevueLe} is not null`,
    ),
    check(
      "projets_places_visees",
      sql`${table.placesVisees} is null or ${table.placesVisees} between 1 and 40`,
    ),
  ],
);

/**
 * Les sons d'un projet (relation n–n) : un son peut être dans plusieurs
 * projets. Supprimer le son le retire des projets ; supprimer le projet
 * laisse le son dans la bibliothèque.
 */
export const sonsDuProjet = pgTable(
  "sons_du_projet",
  {
    projetId: text()
      .notNull()
      .references(() => projets.id, { onDelete: "cascade" }),
    sonId: text()
      .notNull()
      .references(() => sons.id, { onDelete: "cascade" }),
    decision: text({ enum: DECISIONS }).notNull(),
    position: integer().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.projetId, table.sonId] }),
    unique("sons_du_projet_position_unique").on(table.projetId, table.position),
    index("sons_du_projet_son_id_index").on(table.sonId),
    check(
      "sons_du_projet_decision_valide",
      sql`${table.decision} in ('candidat', 'retenu', 'ecarte')`,
    ),
    check("sons_du_projet_position_positive", sql`${table.position} >= 1`),
  ],
);

export const schema = {
  comptes,
  sessions,
  liensConnexion,
  partages,
  invites,
  artistes,
  sons,
  versions,
  demandesLien,
  ecoutes,
  segmentsEcoute,
  sondages,
  optionsSondage,
  votes,
  commentaires,
  projets,
  sonsDuProjet,
};
