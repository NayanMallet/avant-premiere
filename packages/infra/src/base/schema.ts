import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date as jour,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

import type { Section } from "@avant-premiere/core";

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

/**
 * Partages, réduits en M1 à ce qui décide de l'accès (R10, R15). Le jalon M3
 * y ajoute le son ou le projet visé, les réglages et la copie chiffrée du jeton.
 */
export const partages = pgTable(
  "partages",
  {
    id: text().primaryKey(),
    artisteId: text()
      .notNull()
      .references(() => comptes.id, { onDelete: "cascade" }),
    empreinteJeton: text().notNull().unique("partages_empreinte_jeton_unique"),
    expireLe: date(),
    revoqueLe: date(),
    ecoutesMax: integer(),
    ecoutesUtilisees: integer().notNull().default(0),
    anonymatAutorise: boolean().notNull().default(false),
    creeLe: date().notNull(),
  },
  (table) => [
    index("partages_artiste_id_index").on(table.artisteId),
    check(
      "partages_ecoutes_bornees",
      sql`${table.ecoutesMax} is null or ${table.ecoutesUtilisees} <= ${table.ecoutesMax}`,
    ),
  ],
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
  (table) => [index("invites_compte_id_index").on(table.compteId)],
);

/** Profil public d'un artiste (écran 11) : créé avec le compte, complété en M6. */
export const artistes = pgTable("artistes", {
  compteId: text()
    .primaryKey()
    .references(() => comptes.id, { onDelete: "cascade" }),
  slug: text().notNull().unique("artistes_slug_unique"),
  nomScene: text().notNull(),
  creeLe: date().notNull(),
});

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

export const schema = {
  comptes,
  sessions,
  liensConnexion,
  partages,
  invites,
  artistes,
  sons,
  versions,
};
